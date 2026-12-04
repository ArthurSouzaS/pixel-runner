import { sfx } from '../audio/Sfx';
import { LEVELS, TOTAL_LEVELS } from '../levels';
import type { AbilityId } from '../logic/abilities';
import { type Achievement, type AchievementContext, findAchievement, newlyUnlocked } from '../logic/achievements';
import { PETS, buy, deposit, dropUnowned, equip, grantItem, isOwned, type ShopCategory, type ShopState, withAllItems } from '../logic/shop';
import { type WorldStatKey, addWorldStat } from '../logic/worldStats';
import { addHardClear, hardComplete } from '../logic/hardMode';
import { offerRushTime } from '../logic/bossRush';
import { buyDecor, placeDecor } from '../logic/decor';
import { ACTIVE_SLOT_KEY, SLOT_COUNT, type SlotSummary, freshSave, readActiveSlot, slotKey, summarizeSlot } from '../logic/saveSlots';
import { reloadTo } from './performance';
import { type QuestPeriod, type QuestState, claimQuest, rollQuests } from '../logic/quests';
import { STAR_CLEAR, STAR_REWARDS, STAR_TIME, type StarReward, addStars, dueRewards, totalStars } from '../logic/stars';
import { type Mission, type MissionEvent, accept, applyEvent, claim } from '../logic/missions';
import { type InfiniteEntry, addInfiniteEntry } from '../logic/powerups';
import { addAttempt, addDailyEntry, rollDaily, todayString } from '../logic/daily';
import { finishRun, recordSegments } from '../logic/speedrun';
import type { AccessSettings } from '../logic/accessibility';
import { type Lang, setLang } from '../i18n';
import { setFontForLang } from '../ui/text';
import { type StatKey, addStat, maxStat } from '../logic/stats';
import { type VolumeChannel, stepVolume } from '../logic/audioSettings';
import { type SaveData, type StorageLike, loadSave, recordLevelClear, saveWithAbility, submitScore, writeSave } from '../logic/save';

function getStorage(): StorageLike | null {
  try {
    const storage = window.localStorage;
    const probe = '__pixel-runner-probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

/** Ponte entre a lógica pura de save e o localStorage do navegador. */
class SaveManager {
  private storage = getStorage();
  /** Espaço de save em uso (1 a 3 na tela; 0 a 2 aqui) e a chave dele no armazenamento. */
  private slot = readActiveSlot(this.storage);
  private key = slotKey(this.slot);
  private data: SaveData = loadSave(this.storage, TOTAL_LEVELS, this.key);
  private dirty = false;
  private listeners = new Set<(achievement: Achievement) => void>();
  private missionListeners = new Set<(mission: Mission) => void>();
  private accessListeners = new Set<(a: AccessSettings) => void>();

  constructor() {
    sfx.setMuted(this.data.muted);
    sfx.setVolumes(this.data.volumes);
    this.migrateExtras();
  }

  /**
   * Saves de antes das estrelas e dos bichinhos: fases já concluídas ganham a estrela de
   * concluir (e a de tempo, se o melhor tempo bate o alvo); quem já venceu um chefe secreto
   * ganha o bichinho dele (sem equipar).
   */
  private migrateExtras(): void {
    let data = this.data;
    for (const [key, best] of Object.entries(data.bestTimes)) {
      const i = Number(key);
      const par = LEVELS[i]?.par ?? 0;
      data = { ...data, stars: addStars(data.stars, i, STAR_CLEAR | (par > 0 && best <= par ? STAR_TIME : 0)).state };
    }
    for (const pet of PETS) {
      if (pet.boss && data.storySeen.includes(`secret-cleared:${pet.boss}`) && !isOwned(data, 'pet', pet.id)) data = { ...data, ownedPets: [...data.ownedPets, pet.id] };
    }
    if (data !== this.data) this.data = data;
  }

  // -------------------------------------------------------------------------
  // Espaços de save
  // -------------------------------------------------------------------------

  get activeSlot(): number {
    return this.slot;
  }

  slotSummaries(): SlotSummary[] {
    this.flush();
    return Array.from({ length: SLOT_COUNT }, (_, i) => {
      let text: string | null = null;
      try {
        text = this.storage?.getItem(slotKey(i)) ?? null;
      } catch {
        text = null;
      }
      // O espaço em uso nunca aparece vazio (mesmo antes da primeira gravação).
      if (i === this.slot && !text) text = JSON.stringify(this.data);
      return summarizeSlot(text, TOTAL_LEVELS);
    });
  }

  /** Save guardado num espaço (para mandar a outro aparelho), ou null se estiver vazio. */
  slotData(i: number): SaveData | null {
    if (i === this.slot) {
      this.flush();
      return this.data;
    }
    return summarizeSlot(this.storage?.getItem(slotKey(i)) ?? null, TOTAL_LEVELS).empty ? null : loadSave(this.storage, TOTAL_LEVELS, slotKey(i));
  }

  /** Troca o save em uso (recarrega o jogo com o outro save). */
  switchSlot(i: number): void {
    if (i < 0 || i >= SLOT_COUNT) return;
    this.flush();
    try {
      this.storage?.setItem(ACTIVE_SLOT_KEY, String(i));
    } catch {
      return;
    }
    reloadTo('SaveSlots');
  }

  /** Começa um jogo novo no espaço (apaga o que houver nele) e passa a usá-lo. */
  startNewGame(i: number): void {
    if (i < 0 || i >= SLOT_COUNT) return;
    this.flush();
    writeSave(this.storage, freshSave(this.data), slotKey(i));
    this.switchSlot(i);
  }

  /** Apaga um espaço que não está em uso. */
  deleteSlot(i: number): boolean {
    if (i === this.slot || i < 0 || i >= SLOT_COUNT) return false;
    try {
      const storage = this.storage as (StorageLike & { removeItem?: (key: string) => void }) | null;
      storage?.removeItem?.(slotKey(i));
      return true;
    } catch {
      return false;
    }
  }

  /** Grava um save recebido de outro aparelho no espaço (recarrega se for o espaço em uso). */
  importToSlot(i: number, save: SaveData): boolean {
    if (i < 0 || i >= SLOT_COUNT) return false;
    if (!writeSave(this.storage, save, slotKey(i))) return false;
    if (i === this.slot) {
      this.data = save;
      reloadTo('SaveSlots');
    }
    return true;
  }

  /** Missões diárias/semanais em dia (sorteia as novas se o dia ou a semana mudou). */
  quests(): QuestState {
    const next = rollQuests(this.data.quests, this.data.stats, todayString());
    if (next !== this.data.quests) this.commit({ ...this.data, quests: next });
    return this.data.quests;
  }

  /** Pega o prêmio de uma missão diária/semanal concluída. Devolve as moedas. */
  claimQuest(period: QuestPeriod, index: number): number {
    const { state, coins } = claimQuest(this.data.quests, period, index, this.data.stats);
    if (!coins) return 0;
    this.commit(deposit({ ...this.data, quests: state }, coins));
    return coins;
  }

  /** Compra um enfeite do quarto. */
  buyDecor(id: string): 'ok' | 'owned' | 'funds' | 'unknown' {
    const r = buyDecor(this.data.decor, this.data.wallet, id);
    if (!r.ok) return r.reason;
    this.commit({ ...this.data, decor: r.state, wallet: r.wallet, stats: addStat(this.data.stats, 'purchases') });
    return 'ok';
  }

  /** Coloca (ou tira, com null) um enfeite num lugar do quarto. */
  placeDecor(slot: string, id: string | null): void {
    this.commit({ ...this.data, decor: placeDecor(this.data.decor, slot, id) });
  }

  /** Arena dos Chefes concluída: guarda o recorde e marca o feito. Devolve se foi recorde. */
  rushFinished(count: number, seconds: number): boolean {
    const { records, isPb } = offerRushTime(this.data.bossRush, count, seconds);
    const mark = !this.data.storySeen.includes('rush-cleared');
    if (!isPb && !mark) return false;
    this.commit({ ...this.data, bossRush: records, storySeen: mark ? [...this.data.storySeen, 'rush-cleared'] : this.data.storySeen });
    return isPb;
  }

  /** Liga/desliga o modo difícil (no mapa). */
  setHard(on: boolean): void {
    this.commit({ ...this.data, hard: { ...this.data.hard, on } });
  }

  /**
   * Fase concluída no modo difícil. Devolve true quando isso completa todas as fases
   * (marca o feito e dá a Coroa, já equipada).
   */
  hardCleared(levelIndex: number): boolean {
    const hard = addHardClear(this.data.hard, levelIndex);
    if (hard === this.data.hard) return false;
    let data: SaveData = { ...this.data, hard };
    if (!data.storySeen.includes('hard-first')) data = { ...data, storySeen: [...data.storySeen, 'hard-first'] };
    const done = hardComplete(hard, TOTAL_LEVELS) && !data.storySeen.includes('hard-complete');
    if (done) data = grantItem({ ...data, storySeen: [...data.storySeen, 'hard-complete'] }, 'hat', 'crown');
    this.commit(data);
    return done;
  }

  /** Junta as estrelas da conclusão; devolve os bits novos. */
  recordStars(levelIndex: number, mask: number): number {
    const { state, gained } = addStars(this.data.stars, levelIndex, mask);
    if (!gained) return 0;
    // Marcas para conquistas/troféu de estrelas.
    const total = totalStars(state);
    const marks = [total >= 75 ? 'stars-75' : '', total >= TOTAL_LEVELS * 3 ? 'stars-all' : ''].filter((m) => m && !this.data.storySeen.includes(m));
    this.commit({ ...this.data, stars: state, storySeen: marks.length ? [...this.data.storySeen, ...marks] : this.data.storySeen });
    return gained;
  }

  /** Entrega os prêmios de estrelas alcançados (moedas na carteira, itens equipados). */
  claimStarRewards(): StarReward[] {
    const due = dueRewards(this.data.stars);
    if (due.length === 0) return [];
    let data: SaveData = { ...this.data, stars: { ...this.data.stars, claimed: Math.min(STAR_REWARDS.length, this.data.stars.claimed + due.length) } };
    for (const r of due) data = 'coins' in r ? deposit(data, r.coins) : grantItem(data, r.item.category, r.item.id);
    this.commit(data);
    return due;
  }

  /** Muda um canal de volume em um passo (e aplica na hora). */
  changeVolume(channel: VolumeChannel, direction: 1 | -1): void {
    const volumes = stepVolume(this.data.volumes, channel, direction);
    sfx.setVolumes(volumes);
    this.commit({ ...this.data, volumes });
  }

  get(): Readonly<SaveData> {
    return this.data;
  }

  private commit(next: SaveData): void {
    this.data = next;
    this.dirty = false;
    writeSave(this.storage, next, this.key);
    this.checkAchievements();
  }

  /** Grava alterações pendentes (estatísticas são acumuladas em memória). */
  flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    writeSave(this.storage, this.data, this.key);
  }

  /** Soma uma estatística. Use `check = false` para valores muito frequentes (tempo). */
  stat(key: StatKey, amount = 1, check = true): void {
    this.data = { ...this.data, stats: addStat(this.data.stats, key, amount) };
    this.dirty = true;
    if (check) this.checkAchievements();
  }

  /** Soma uma estatística do mundo (gravada junto com as outras, no próximo `flush`). */
  worldStat(world: number, key: WorldStatKey, amount = 1): void {
    this.data = { ...this.data, worldStats: addWorldStat(this.data.worldStats, world, key, amount) };
    this.dirty = true;
  }

  statMax(key: StatKey, value: number): void {
    const stats = maxStat(this.data.stats, key, value);
    if (stats === this.data.stats) return;
    this.data = { ...this.data, stats };
    this.dirty = true;
    this.checkAchievements();
  }

  onAchievement(listener: (achievement: Achievement) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private context(): AchievementContext {
    const d = this.data;
    return { stats: d.stats, unlockedLevels: d.unlockedLevels, abilities: d.abilities, ownedSkins: d.ownedSkins, ownedTrails: d.ownedTrails, storySeen: d.storySeen };
  }

  private checkAchievements(): void {
    // Modo desenvolvedor: nada de conquistas (os testes não contam como feitos).
    if (this.devMode) return;
    const fresh = newlyUnlocked(this.context(), this.data.achievements);
    if (fresh.length === 0) return;
    this.data = { ...this.data, achievements: [...this.data.achievements, ...fresh] };
    writeSave(this.storage, this.data, this.key);
    this.dirty = false;
    for (const id of fresh) {
      const achievement = findAchievement(id);
      if (achievement) this.listeners.forEach((fn) => fn(achievement));
    }
  }

  /** Registra a pontuação; retorna true se for um novo recorde. */
  submitScore(score: number): boolean {
    const result = submitScore(this.data, score);
    if (result.isNewRecord) this.commit(result.save);
    return result.isNewRecord;
  }

  levelCleared(levelIndex: number, seconds: number): boolean {
    const result = recordLevelClear(this.data, levelIndex, seconds, TOTAL_LEVELS);
    this.commit(result.save);
    return result.isBestTime;
  }

  /** Guarda na carteira as moedas coletadas. */
  depositCoins(coins: number): void {
    if (coins > 0) this.commit(deposit(this.data, coins));
  }

  /** Gasta moedas da carteira (itens antes da fase). Falso se não tiver o bastante. */
  spendCoins(amount: number): boolean {
    const n = Math.floor(amount);
    if (n <= 0) return true;
    if (this.data.wallet < n) return false;
    this.commit({ ...this.data, wallet: this.data.wallet - n });
    return true;
  }

  /** Compra (e equipa) um item da loja. */
  buyItem(category: ShopCategory, id: string): 'ok' | 'owned' | 'funds' | 'unknown' | 'exclusive' {
    const result = buy(this.data, category, id);
    if (!result.ok) return result.reason;
    this.data = { ...result.state, stats: addStat(result.state.stats, 'purchases') };
    this.commit(this.data);
    return 'ok';
  }

  equipItem(category: ShopCategory, id: string): void {
    // No modo desenvolvedor dá para equipar qualquer item (só o que está equipado é gravado).
    const view = equip(this.shopView(), category, id);
    const picked = { equippedSkin: view.equippedSkin, equippedTrail: view.equippedTrail, equippedHat: view.equippedHat, equippedEffect: view.equippedEffect, equippedPet: view.equippedPet };
    this.commit({ ...this.data, ...picked });
  }

  /** Modo desenvolvedor ligado: todos os itens da loja e nenhuma conquista nova. */
  private devMode = false;

  setDevMode(on: boolean): void {
    if (this.devMode === on) return;
    this.devMode = on;
    // Saiu do modo: o que estava equipado sem ser comprado volta para o padrão.
    if (!on) this.commit(dropUnowned(this.data));
  }

  /** A loja como o jogador a vê (com tudo liberado no modo desenvolvedor). */
  shopView(): ShopState {
    return this.devMode ? withAllItems(this.data) : this.data;
  }

  onMissionComplete(listener: (mission: Mission) => void): () => void {
    this.missionListeners.add(listener);
    return () => this.missionListeners.delete(listener);
  }

  acceptMission(id: string): void {
    this.commit({ ...this.data, missions: accept(this.data.missions, id) });
  }

  /** Entrega a recompensa de uma missão concluída. */
  claimMission(id: string): Mission['reward'] | null {
    const result = claim(this.data.missions, id);
    if (!result.reward) return null;
    let next: SaveData = { ...this.data, missions: result.state };
    next = deposit(next, result.reward.coins);
    if (result.reward.skin) next = grantItem(next, 'skin', result.reward.skin);
    this.commit(next);
    return result.reward;
  }

  /** Repassa um acontecimento do jogo para as missões (moedas, itens, fase concluída). */
  missionEvent(event: MissionEvent): void {
    const hasActive = Object.values(this.data.missions.missions).some((m) => m.status === 'active');
    if (!hasActive) return;
    const result = applyEvent(this.data.missions, event);
    if (result.state === this.data.missions) return;
    this.data = { ...this.data, missions: result.state };
    this.dirty = true;
    if (result.completed.length > 0) {
      this.flush();
      result.completed.forEach((m) => this.missionListeners.forEach((fn) => fn(m)));
    }
  }

  /** Registra uma corrida do Infinito. Retorna a posição no placar (0 = melhor) ou -1. */
  recordInfinite(entry: InfiniteEntry): number {
    const board = addInfiniteEntry(this.data.infinite, entry);
    this.commit({ ...this.data, infinite: board });
    return board.indexOf(entry);
  }

  /** Estado do desafio do dia (arquiva o de ontem se a data mudou). */
  dailyToday(date = todayString()): SaveData['daily'] {
    return rollDaily(this.data.daily, date);
  }

  dailyAttempt(date: string): void {
    this.commit({ ...this.data, daily: addAttempt(this.data.daily, date) });
  }

  /** Registra um tempo no placar do dia. Retorna a posição (0 = melhor) ou -1. */
  dailyResult(date: string, time: number, coins: number): number {
    const result = addDailyEntry(this.data.daily, date, { name: this.data.playerName, time, coins });
    this.commit({ ...this.data, daily: result.state });
    return result.rank;
  }

  setPlayerName(name: string): void {
    const clean = name.trim().slice(0, 8).toUpperCase();
    if (clean) this.commit({ ...this.data, playerName: clean });
  }

  /** Fim de uma corrida de speedrun completa. Retorna true se for recorde pessoal. */
  speedrunFinish(category: string, segments: number[]): boolean {
    const result = finishRun(this.data.speedrun[category], segments);
    this.commit({ ...this.data, speedrun: { ...this.data.speedrun, [category]: result.best } });
    return result.isPb;
  }

  /** Corrida interrompida: guarda só os melhores trechos. */
  speedrunSegments(category: string, segments: number[]): void {
    if (segments.length === 0) return;
    this.commit({ ...this.data, speedrun: { ...this.data.speedrun, [category]: recordSegments(this.data.speedrun[category], segments) } });
  }

  /** Atualiza opções de acessibilidade e avisa quem estiver ouvindo. */
  setAccess(change: Partial<AccessSettings>): void {
    this.commit({ ...this.data, access: { ...this.data.access, ...change } });
    this.accessListeners.forEach((fn) => fn(this.data.access));
  }

  onAccessChange(listener: (a: AccessSettings) => void): () => void {
    this.accessListeners.add(listener);
    return () => this.accessListeners.delete(listener);
  }

  setLang(lang: Lang): void {
    setFontForLang(lang);
    setLang(lang);
    this.commit({ ...this.data, lang });
  }

  /** Marca uma cena de história como vista. */
  /** Dá uma skin de presente (chefes secretos) e já equipa. */
  grantSkin(id: string): void {
    this.grantItem('skin', id);
  }

  /** Dá um item de presente (chefes secretos, estrelas, modo difícil) e já equipa. */
  grantItem(category: ShopCategory, id: string): void {
    this.commit(grantItem(this.data, category, id));
  }

  markStory(id: string): void {
    if (this.data.storySeen.includes(id)) return;
    this.commit({ ...this.data, storySeen: [...this.data.storySeen, id] });
  }

  grantAbility(id: AbilityId): void {
    this.commit(saveWithAbility(this.data, id));
  }

  toggleMute(): boolean {
    const muted = !this.data.muted;
    this.commit({ ...this.data, muted });
    sfx.setMuted(muted);
    return muted;
  }
}

export const saveManager = new SaveManager();
