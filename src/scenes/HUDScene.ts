import Phaser from 'phaser';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { isTouchDevice, touchState, usingTouch } from '../input/touchState';
import { formatScore, formatTime, formatTimePrecise } from '../logic/score';
import { pixelText, upperText } from '../ui/text';
import { TouchControls } from '../ui/TouchControls';
import { POWERUPS } from '../logic/powerups';
import { t } from '../i18n';
import type { LevelScene, PanelStars } from './LevelScene';
import { STAR_BITS } from '../logic/stars';
import type { TutorialEvent } from '../logic/tutorial';
import { PixelButton, drawPanel } from '../ui/Button';
import { gamepads } from '../input/gamepad';
import { saveManager } from '../systems/saveManager';
import { sfx } from '../audio/Sfx';

/** HUD: vidas, moedas, tempo, placar, barra do chefe e controles de toque. */
export class HUDScene extends Phaser.Scene {
  private level!: LevelScene;
  private livesText!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  /** Cooperativo: vidas de cada jogador e o ícone de moeda que acompanha o contador. */
  private coopLives: Phaser.GameObjects.Text[] = [];
  private coinIcon!: Phaser.GameObjects.Image;
  private timeText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private bossBar!: Phaser.GameObjects.Container;
  private bossFill!: Phaser.GameObjects.Rectangle;
  private bossLabel!: Phaser.GameObjects.Text;
  private touch: TouchControls | null = null;
  private speedText: Phaser.GameObjects.Text | null = null;
  private last = { lives: -1, score: -1, coins: -1, time: -1 };
  private raceMarkers: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('HUD');
  }

  init(data: { level: LevelScene }): void {
    this.level = data.level;
    this.touch = null;
    this.speedText = null;
    this.last = { lives: -1, score: -1, coins: -1, time: -1 };
  }

  create(): void {
    this.tutorialBox = null;
    this.add.rectangle(0, 0, GAME_WIDTH, 20, COLORS.ink, 0.55).setOrigin(0);

    const info = this.level.getLevelInfo();
    const race = info.mode === 'race';
    const coop = info.mode === 'coop';
    this.coopLives = [];
    if (coop) {
      // Cooperativo: "P1 ♥ 5   P2 ♥ 5" à esquerda, nas cores das etiquetas dos jogadores.
      this.livesText = pixelText(this, 0, 0, '', { size: 8 }).setVisible(false);
      [COLORS.lightGreen, COLORS.cyan].forEach((color, i) => {
        const x0 = 8 + i * 62;
        pixelText(this, x0, 6, `P${i + 1}`, { size: 8, color });
        this.heartIcon(x0 + 27);
        this.coopLives.push(pixelText(this, x0 + 38, 6, '', { size: 8 }).setOrigin(0, 0));
      });
      // Moedas à esquerda do nome da fase, espelhando o tempo do outro lado.
      this.coinsText = pixelText(this, GAME_WIDTH / 2 - 46, 6, '0/0', { size: 8, color: COLORS.yellow }).setOrigin(1, 0);
      this.coinIcon = this.add.image(0, 10, 'coin', 0);
    } else {
      if (race) this.add.image(10, 10, 'star');
      else this.heartIcon(10);
      this.livesText = pixelText(this, 18, 6, race ? t('hud.race') : '', { size: 8, color: race ? COLORS.yellow : COLORS.white });
      this.coinIcon = this.add.image(race ? 100 : 58, 10, 'coin', 0);
      this.coinsText = pixelText(this, race ? 108 : 66, 6, '0/0', { size: 8, color: COLORS.yellow });
    }
    pixelText(this, GAME_WIDTH / 2, 6, info.label, { size: 8, color: COLORS.cyan }).setOrigin(0.5, 0);
    if (info.powerup) {
      const pu = POWERUPS.find((p) => p.id === info.powerup)!;
      this.add.circle(GAME_WIDTH / 2 - 72, 10, 6, pu.color).setStrokeStyle(1, COLORS.white);
      pixelText(this, GAME_WIDTH / 2 - 72, 26, t(`power.${pu.id}.name`), { size: 8, color: COLORS.white }).setOrigin(0.5, 0).setAlpha(0.8);
    }
    // Itens comprados no mapa para esta fase (escudo, ímã, vida extra).
    (info.items ?? []).forEach((id, k) => {
      const x = GAME_WIDTH / 2 - 52 - k * 15;
      this.add.image(x, 10, `preitem-${id}`);
    });
    this.timeText = pixelText(this, GAME_WIDTH / 2 + 46, 6, '0:00', { size: 8 });

    this.scoreText = pixelText(this, GAME_WIDTH - 30, 6, '0000000', { size: 8 }).setOrigin(1, 0);

    // Botão de pausa (funciona com mouse e toque)
    const pause = this.add.container(GAME_WIDTH - 12, 10);
    pause.add(this.add.rectangle(0, 0, 16, 14, COLORS.white, 0.15).setStrokeStyle(1, COLORS.white, 0.6));
    pause.add(this.add.rectangle(-3, 0, 3, 8, COLORS.white));
    pause.add(this.add.rectangle(3, 0, 3, 8, COLORS.white));
    // Área de toque maior que o desenho (canto da tela, fácil de errar no celular).
    pause.setSize(30, 24).setInteractive({ useHandCursor: true });
    pause.on('pointerdown', () => {
      touchState.pauseQueued = true;
    });

    this.createBossBar();
    if (race) this.createRaceBar();
    else if (info.mode === 'coop') pixelText(this, GAME_WIDTH / 2, 24, t('hud.coop'), { size: 8, color: COLORS.lightGreen }).setOrigin(0.5, 0).setAlpha(0.8);
    // À esquerda, sob vidas e moedas (o canto direito é dos avisos de conquista).
    if (info.hard) pixelText(this, 8, 24, t('hud.hard'), { size: 8, color: COLORS.red }).setAlpha(0.9);
    this.level.events.on('panel', this.showPanel, this);
    this.level.events.on('tutorial', this.showTutorial, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.level.events.off('tutorial', this.showTutorial, this));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.level.events.off('panel', this.showPanel, this));
    this.showLevelCard(info.custom ? t('hud.custom') : info.label, info.name, info.subtitle);

    // Dois jogadores no celular: cada um com joystick e botões no seu lado da tela.
    if (isTouchDevice() || usingTouch()) this.touch = new TouchControls(this, {}, info.mode === 'single' ? 1 : 2);
  }

  /**
   * Coração das vidas. O desenho ocupa só 7x7 da textura 8x8 (sobra embaixo e à direita),
   * então a origem vai para o centro do desenho e ele desce até a linha média dos textos.
   */
  private heartIcon(x: number): void {
    this.add.image(x, 11, 'heart').setOrigin(3.5 / 8, 3.5 / 8);
  }

  private createBossBar(): void {
    const w = 200;
    this.bossBar = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT - 14).setVisible(false);
    const label = pixelText(this, 0, -10, '', { size: 8, color: COLORS.orange }).setOrigin(0.5);
    this.bossLabel = label;
    const bg = this.add.rectangle(0, 2, w + 4, 8, COLORS.ink).setStrokeStyle(1, COLORS.white);
    this.bossFill = this.add.rectangle(-w / 2, 2, w, 4, COLORS.red).setOrigin(0, 0.5);
    this.bossBar.add([label, bg, this.bossFill]);
  }

  private createRaceBar(): void {
    const y = GAME_HEIGHT - 8;
    const x0 = 120;
    const w = GAME_WIDTH - 240;
    this.add.rectangle(x0, y, w, 4, COLORS.ink, 0.7).setOrigin(0, 0.5).setStrokeStyle(1, COLORS.white, 0.6);
    this.add.image(x0 + w + 8, y - 4, 'goal-icon');
    const [t1, t2] = this.level.playerTextures();
    const p1 = this.add.image(x0, y - 9, t1 ?? 'pix', 0);
    const p2 = this.add.image(x0, y - 9, t2 ?? 'pix', 0);
    this.raceMarkers = [p1, p2];
    this.raceMarkers.forEach((m) => m.setData('x0', x0).setData('w', w));
  }

  /** Painel central (fim de fase / resultado da corrida). */
  private tutorialBox: Phaser.GameObjects.Container | null = null;

  private showPanel(data: { title: string; lines: string[]; footer: string; color: number; stars?: PanelStars; clip?: boolean; wait?: boolean; map?: boolean }): void {
    const cx = GAME_WIDTH / 2;
    const c = this.add.container(cx, 0).setDepth(50);
    // Layout de cima para baixo (título, estrelas, linhas, rodapé); a altura do painel acompanha.
    const title = pixelText(this, 0, 18, data.title, { size: 14, color: data.color }).setOrigin(0.5);
    let y = 34;
    const starsTop = y + 12;
    if (data.stars) y += 46;
    const lines = pixelText(this, 0, y + 4, data.lines.join('\n'), { size: 8, scalable: true, align: 'center' }).setOrigin(0.5, 0).setLineSpacing(6);
    y = lines.y + lines.height;
    const footer = pixelText(this, 0, y + 12, data.footer, { size: 8, color: COLORS.lightGreen }).setOrigin(0.5, 0);
    const footerEnd = footer.y + (data.footer ? footer.height : 0);
    // Clipe da fase: "Salvar clipe" e "Compartilhar" embaixo do rodapé.
    const clipY = footerEnd + 16;
    // Vitória: botão Continuar embaixo (aparece quando a fase pode sair).
    const contY = clipY + (data.clip ? 26 : 0);
    const h = Math.max(150, footerEnd + 14 + (data.clip ? 26 : 0) + (data.wait ? 26 : 0));
    // Abaixo dos avisos de conquista (canto de cima) quando a tela tem altura para isso.
    const top = GAME_HEIGHT - 62 - 6 >= h ? Math.max(62, Math.round((GAME_HEIGHT - h) / 2)) : Math.round((GAME_HEIGHT - h) / 2);
    c.setY(top);
    // Todos os botões do painel com a mesma largura (a do maior texto), em duas colunas.
    const labels = [
      ...(data.clip ? [t('clip.save'), t('clip.share')] : []),
      ...(data.wait ? [`${t('pause.continue')}  >`, ...(data.map ? [t('over.map')] : [])] : []),
    ];
    const measure = (s: string): number => {
      const tmp = pixelText(this, 0, 0, s, { size: 8 });
      const w = tmp.width;
      tmp.destroy();
      return w;
    };
    const bw = Math.max(136, ...labels.map((s) => Math.ceil(measure(s)) + 20));
    const panelW = Math.max(300, bw * 2 + 28);
    c.add(this.add.rectangle(0, h / 2, panelW, h, COLORS.ink, 0.88).setStrokeStyle(2, data.color));
    c.add([title, lines, footer]);
    if (data.stars) this.addStars(c, data.stars, starsTop);
    if (data.clip) {
      const save = new PixelButton(this, -4, clipY, t('clip.save'), () => this.level.clipAction('save'), { anchor: [1, 0.5], padY: 3, minWidth: bw });
      const share = new PixelButton(this, 4, clipY, t('clip.share'), () => this.level.clipAction('share'), { anchor: [0, 0.5], padY: 3, minWidth: bw, variant: 'accent' });
      c.add([save, share]);
    }
    if (data.wait) {
      const cont = new PixelButton(this, data.map ? 4 : 0, contY, `${t('pause.continue')}  >`, () => this.level.continueFromPanel(), { padY: 3, minWidth: bw, variant: 'primary', anchor: data.map ? [0, 0.5] : [0.5, 0.5] });
      // Mapa: o Pix anda da fase vencida até a próxima (só quando não troca de mundo).
      const map = data.map ? new PixelButton(this, -4, contY, t('over.map'), () => this.level.continueToMap(), { padY: 3, minWidth: bw, anchor: [1, 0.5] }) : null;
      const btns = map ? [map, cont] : [cont];
      for (const b of btns) b.setVisible(false);
      c.add(btns);
      const onEnter = (): void => this.level.continueFromPanel();
      const onMap = (): void => this.level.continueToMap();
      const show = (): void => {
        if (!cont.active) return;
        for (const b of btns) {
          b.setVisible(true).setScale(0.6);
          this.tweens.add({ targets: b, scale: 1, duration: 260, ease: 'Back.easeOut' });
        }
        this.tweens.add({ targets: cont, alpha: 0.65, duration: 520, yoyo: true, repeat: -1, delay: 300 });
        this.input.keyboard?.on('keydown-ENTER', onEnter);
        if (map) this.input.keyboard?.on('keydown-M', onMap);
      };
      this.level.events.once('continueReady', show);
      const gone = (): void => {
        for (const b of btns) if (b.active) b.disableInteractive();
      };
      this.level.events.once('continueGone', gone);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.level.events.off('continueReady', show);
        this.level.events.off('continueGone', gone);
        this.input.keyboard?.off('keydown-ENTER', onEnter);
        this.input.keyboard?.off('keydown-M', onMap);
      });
    }
    c.setAlpha(0);
    // Na vitória o painel espera a comemoração do Pix aparecer.
    this.tweens.add({ targets: c, alpha: 1, duration: 300, delay: data.wait ? 1100 : 300 });
    this.touch?.setVisible(false);
  }

  /** Três estrelas: concluir, perfeita, tempo-alvo. Ganhas agora aparecem uma a uma. */
  private addStars(c: Phaser.GameObjects.Container, stars: PanelStars, y: number): void {
    const captions = [t('stars.clear'), t('stars.perfect'), t('stars.time', { time: formatTime(stars.par) })];
    STAR_BITS.forEach((bit, i) => {
      const x = (i - 1) * 88;
      const now = (stars.mask & bit) !== 0;
      const before = (stars.best & bit) !== 0;
      const isNew = (stars.gained & bit) !== 0;
      c.add(this.add.image(x, y, 'star-big', 1).setScale(2));
      // Estrela nova: legenda verde com "NOVA!" no lugar da legenda, depois que ela aparece.
      const caption = pixelText(this, x, y + 19, captions[i], { size: 8, color: now ? COLORS.white : COLORS.gray }).setOrigin(0.5);
      c.add(caption);
      if (!now && !before) return;
      const star = this.add.image(x, y, 'star-big', 0).setScale(now ? 0 : 2).setAlpha(now ? 1 : 0.45);
      c.add(star);
      if (!now) return;
      this.tweens.add({ targets: star, scale: 2, delay: 650 + i * 260, duration: 320, ease: 'Back.easeOut', onStart: () => sfx.play('coin') });
      if (isNew) {
        this.time.delayedCall(950 + i * 260, () => {
          if (!caption.active) return;
          caption.setText(t('stars.new')).setColor('#a7f070');
          this.tweens.add({ targets: caption, scale: 1.25, duration: 160, yoyo: true });
        });
        this.time.delayedCall(2100 + i * 260, () => caption.active && caption.setText(captions[i]).setColor('#a7f070'));
      }
    });
  }

  /** Painel do tutorial (embaixo, no meio): a tarefa da vez, e "OK!" ao concluir. */
  private showTutorial(data: { step: TutorialEvent | null; index: number; total: number; completed: number }): void {
    const build = (): void => {
      this.tutorialBox?.destroy();
      const touch = usingTouch();
      const pad = !touch && gamepads.connectedCount > 0;
      const stick = touch && saveManager.get().access.touchStick;
      const w = Math.min(300, GAME_WIDTH - 40);
      const c = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT - 34).setDepth(40);
      const variant = (step: string): string => (stick && step === 'move' ? `tut.${step}.stick` : touch ? `tut.${step}.touch` : pad ? `tut.${step}.pad` : `tut.${step}.key`);
      const body = data.step ? t(variant(data.step)) : t('tut.done');
      const text = pixelText(this, 0, 6, body, { size: 8, scalable: true, align: 'center', wrap: w - 16 }).setOrigin(0.5);
      const h = Math.max(32, text.height + 22);
      const g = this.add.graphics();
      drawPanel(g, -w / 2, -h / 2, w, h, COLORS.ink, 0.88, data.step ? COLORS.cyan : COLORS.lightGreen, 2);
      const label = pixelText(this, 0, -h / 2 + 7, data.step ? t('tut.label', { n: data.index + 1, total: data.total }) : t('tut.label.done'), { size: 8, color: data.step ? COLORS.cyan : COLORS.lightGreen }).setOrigin(0.5);
      text.setY(label.y + 8 + text.height / 2);
      c.add([g, label, text]);
      c.setAlpha(0).setY(c.y + 8);
      this.tweens.add({ targets: c, alpha: 1, y: GAME_HEIGHT - 34, duration: 220, ease: 'Quad.easeOut' });
      this.tutorialBox = c;
      if (!data.step) this.tweens.add({ targets: c, alpha: 0, delay: 4500, duration: 400, onComplete: () => c.destroy() });
    };
    if (data.completed > 0 && this.tutorialBox) {
      // Tarefa feita: "OK!" verde por um instante, depois a próxima.
      const box = this.tutorialBox;
      const ok = pixelText(this, 0, 0, t('tut.ok'), { size: 12, color: COLORS.lightGreen }).setOrigin(0.5);
      box.add(ok);
      box.list.forEach((o) => o !== ok && 'setAlpha' in o && (o as unknown as Phaser.GameObjects.Components.Alpha).setAlpha(0.25));
      sfx.play('confirm');
      this.tweens.add({ targets: ok, scale: { from: 0.4, to: 1.2 }, duration: 200, yoyo: true, hold: 220, onComplete: build });
      return;
    }
    build();
  }

  private showLevelCard(n: string, name: string, subtitle: string): void {
    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 30);
    card.add(this.add.rectangle(0, 0, 320, 56, COLORS.ink, 0.8).setStrokeStyle(2, COLORS.yellow));
    card.add(pixelText(this, 0, -14, n, { size: 8, color: COLORS.cyan }).setOrigin(0.5));
    card.add(pixelText(this, 0, 2, upperText(name), { size: 12, color: COLORS.yellow }).setOrigin(0.5));
    card.add(pixelText(this, 0, 18, subtitle, { size: 8, scalable: true }).setOrigin(0.5));
    card.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: card, alpha: 0, y: card.y - 20, delay: 2200, duration: 400, onComplete: () => card.destroy() });
  }

  update(): void {
    // O botão da investida aparece assim que a habilidade é conquistada.
    if (this.touch && !this.touch.has('charge') && this.level.hasAbility('charge')) {
      this.touch.add('charge');
    }
    if (this.touch && !this.touch.has('pound') && this.level.hasAbility('pound')) {
      this.touch.add('pound');
    }
    this.touch?.update();
    const s = this.level.getHudState();
    const livesKey = s.lives2 === null ? s.lives : s.lives * 100 + s.lives2;
    if (s.mode !== 'race' && livesKey !== this.last.lives) {
      if (s.lives2 !== null && this.coopLives.length === 2) {
        [s.lives, s.lives2].forEach((lives, i) => {
          const text = this.coopLives[i];
          if (text.text === String(lives)) return;
          if (this.last.lives !== -1) this.tweens.add({ targets: text, scale: 1.4, duration: 120, yoyo: true });
          text.setText(String(lives)).setColor(lives === 0 ? '#b13e53' : '#f4f4f4');
        });
      } else {
        if (this.last.lives !== -1) this.tweens.add({ targets: this.livesText, scale: 1.4, duration: 120, yoyo: true });
        this.livesText.setText(`x${s.lives}`);
      }
    }
    if (s.mode === 'race') {
      this.coinsText.setText(`P1 ${s.raceCoins[0]}  P2 ${s.raceCoins[1]}`);
      this.raceMarkers.forEach((m, i) => m.setX((m.getData('x0') as number) + (m.getData('w') as number) * (s.raceProgress[i] ?? 0)));
    } else if (s.coins !== this.last.coins) {
      this.coinsText.setText(`${s.coins}/${s.coinsTotal}`);
      // Arenas sem moedas (chefes secretos): esconde o contador.
      this.coinsText.setVisible(s.coinsTotal > 0);
      this.coinIcon.setVisible(s.coinsTotal > 0);
      // No cooperativo o texto cresce para a esquerda: o ícone acompanha.
      if (this.coopLives.length > 0) this.coinIcon.setX(this.coinsText.x - this.coinsText.width - 8);
    }
    if (s.score !== this.last.score) this.scoreText.setText(formatScore(s.score));
    if (s.speedrun) {
      this.timeText.setText(formatTimePrecise(s.time));
      this.speedText ??= pixelText(this, GAME_WIDTH / 2, 24, '', { size: 8 }).setOrigin(0.5, 0);
      const delta = s.speedrun.delta;
      this.speedText.setText(`TOTAL ${formatTimePrecise(s.speedrun.total)}${delta !== null ? `  +${formatTimePrecise(delta)}` : ''}`);
      // setColor redesenha o texto; só chama quando a cor muda.
      const color = delta !== null ? '#b13e53' : '#73eff7';
      if (this.speedText.style.color !== color) this.speedText.setColor(color);
    }
    const t = Math.floor(s.time);
    if (t !== this.last.time && !s.speedrun) this.timeText.setText(formatTime(t));
    this.last = { lives: livesKey, score: s.score, coins: s.coins, time: t };

    this.bossBar.setVisible(s.bossVisible);
    if (s.bossVisible) {
      if (this.bossLabel.text !== s.bossName) this.bossLabel.setText(s.bossName);
      const target = Math.max(0, s.bossHp / s.bossMax);
      this.bossFill.scaleX += (target - this.bossFill.scaleX) * 0.2;
    }
  }
}
