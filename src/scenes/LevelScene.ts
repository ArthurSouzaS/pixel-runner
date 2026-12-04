import Phaser from 'phaser';
import { seededRandom } from '../gfx/pixelArt';
import { isLightMode } from '../systems/performance';
import { renderScale } from '../gfx/renderScale';
import { type Intensity, bossIntensity, bossTempo } from '../audio/arranger';
import { sfx } from '../audio/Sfx';
import { type PreItemId, starsWithItems } from '../logic/preItems';
import { SHIELD_DROP_LIFETIME_MS, ShieldDropSchedule, shieldDropsEnabled } from '../logic/bossShieldDrop';
import { reportFps, resetFpsWatch } from '../systems/performance';
import { COLORS } from '../gfx/palette';
import { ensurePixSkin, ensurePlayer2Skin } from '../gfx/skins';
import { PETS, findSkin, findTrail } from '../logic/shop';
import { starsFor } from '../logic/stars';
import { storyDifficulty } from '../logic/difficulty';
import { TUTORIAL_STEPS, Tutorial, type TutorialEvent } from '../logic/tutorial';
import { BossArmor, HARD, hardUnlocked } from '../logic/hardMode';
import { devOnlyLevel } from '../systems/devMode';
import type { WorldStatKey } from '../logic/worldStats';
import { announceStarRewards } from '../systems/starRewards';
import { TrailFx } from '../gfx/trails';
import { Cosmetics, equippedCosmetics } from '../gfx/cosmetics';
import { createBackgroundTextures, createMoverTexture, createTileset, GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { InputHub, type GameMode } from '../input/controls';
import { GamepadSource, gamepads } from '../input/gamepad';
import { usingTouch } from '../input/touchState';
import { LEVELS, MAIN_LEVELS, TOTAL_LEVELS, worldOfLevel, type LevelData } from '../levels';
import { ABILITIES, POUND_RADIUS, type AbilityId } from '../logic/abilities';
import { SOLID_TILES, TILE_SIZE, TileIndex, parseLevel, tileCenter, type ParsedLevel } from '../logic/levelParser';
import { nextLevelIndex } from '../logic/progress';
import {
  POINTS,
  addPoints,
  collectCoin,
  createRun,
  clampLives,
  enemyPoints,
  formatTime,
  formatTimePrecise,
  levelClearBonus,
  perfectReward,
  loseLife,
  createCoopRun,
  livesOf,
  reviveOutPlayers,
  type RunState,
} from '../logic/score';
import { Boss, BOSS_MAX_HP, type BossHooks, type BossLike } from '../objects/Boss';
import { createEnemy, Fish, type Enemy, type EnemyContext } from '../objects/enemies';
import { FallingPlatform } from '../objects/FallingPlatform';
import { MovingPlatform } from '../objects/MovingPlatform';
import { Player } from '../objects/Player';
import { Spring } from '../objects/Spring';
import { StormBoss } from '../objects/StormBoss';
import { EclipseBoss } from '../objects/EclipseBoss';
import { OrelhaBoss } from '../objects/OrelhaBoss';
import { VultoBoss } from '../objects/VultoBoss';
import { MagmaBoss } from '../objects/MagmaBoss';
import { DialogueBox } from '../ui/DialogueBox';
import { SECRET_BOSSES, VOLCANO_BOSS } from '../story/secretBosses';
import { bonusCleared, bonusOpen, findBonus } from '../story/bonusLevels';
import type { DialogueLine } from '../story/story';
import { Asteroid, Laser } from '../objects/spaceHazards';
import { BASE_GRAVITY } from '../gfx/textures';
import { saveManager } from '../systems/saveManager';
import type { LevelLoadData } from './LevelLoadScene';
import { type Clip, clipRecorder, saveClip, shareClip } from '../systems/clip';
import { REFLEXO_COLORS, cutsceneAfterLevel } from '../story/story';
import { itemsToSpawn, type MissionItem } from '../logic/missions';
import { type BossAssistSpot, BossAssistSchedule } from '../logic/bossAssist';
import { chaseWallX, tideSurfaceY } from '../logic/volcano';
import { worldSongKey } from '../audio/songs';
import { Conveyor, Geyser } from '../objects/volcanoHazards';
import { CrystalPlatform, Stalactite } from '../objects/crystalHazards';
import { SwitchBlocks } from '../objects/hauntedHazards';
import { CottonPlatform, JellyBlock } from '../objects/sweetHazards';
import { jellyBounce } from '../logic/sweets';
import { switchState } from '../logic/haunted';
import { ColossusBoss } from '../objects/ColossusBoss';
import { AncientTreeBoss } from '../objects/AncientTreeBoss';
import { TitanBoss } from '../objects/TitanBoss';
import { ScarabBoss } from '../objects/ScarabBoss';
import { BaronBoss } from '../objects/BaronBoss';
import { PuddingBoss } from '../objects/PuddingBoss';
import { ReflexoBoss } from '../objects/ReflexoBoss';
import { SentinelBoss } from '../objects/SentinelBoss';
import { MistBlocks } from '../objects/mistHazards';
import { MIST_SOLID_MS } from '../logic/mist';
import { Crusher } from '../objects/fortressHazards';
import { sandstormAt } from '../logic/desert';
import { generateDaily, generateRoom } from '../logic/procgen';
import { type PowerUpId, powerUpEffects } from '../logic/powerups';
import { todayString } from '../logic/daily';
import { GhostPlayback, GhostRecorder } from '../logic/ghost';
import { categoryFor, splitDelta } from '../logic/speedrun';
import { ghostStore } from '../systems/ghostStore';
import { t, tOr } from '../i18n';
import { hintText, hintTouchText, levelName, levelSubtitle, shopItemName, skinName } from '../i18n/data';
import { pixelText } from '../ui/text';

/** Estrelas mostradas no painel de fim de fase. */
export interface PanelStars {
  /** Ganhas nesta conclusão. */
  mask: number;
  /** Todas que a fase já tem. */
  best: number;
  /** Novas (a fase não tinha). */
  gained: number;
  par: number;
}

export interface RushRunData {
  /** Índices das fases de chefe, em ordem. */
  order: number[];
  position: number;
  /** Tempo de cada luta já vencida. */
  segments: number[];
}

export interface LevelSceneData {
  levelIndex: number;
  run?: RunState;
  /** 'single' (padrão), 'coop' ou 'race'. */
  mode?: GameMode;
  /** Fase criada no editor (substitui `levelIndex`). */
  custom?: LevelData;
  /** Modo Infinito / Desafio diário: sala gerada por seed. */
  infinite?: InfiniteRunData;
  /** Modo speedrun. */
  speedrun?: SpeedrunRunData;
  /** Arena dos Chefes: fases de chefe em sequência. */
  rush?: RushRunData;
  /**
   * Luta de um portal do planeta secreto (id do portal). A fase vem em `custom`;
   * ao terminar, perder ou sair, volta para o planeta em vez do editor.
   */
  secret?: string;
  /** Itens comprados no mapa para esta tentativa (escudo, ímã, vida extra). */
  items?: PreItemId[];
}

export interface SpeedrunRunData {
  category: string;
  /** Posição da fase atual dentro da categoria. */
  position: number;
  /** Tempos das fases já concluídas nesta corrida. */
  segments: number[];
  ghost: boolean;
}

export interface InfiniteRunData {
  seed: string;
  /** Sala atual (0, 1, 2...). */
  room: number;
  powerup: PowerUpId | null;
  /** Data do Desafio diário (AAAA-MM-DD), se for o caso. */
  daily?: string;
}

export interface HudState {
  mode: GameMode;
  levelNumber: number;
  levelName: string;
  lives: number;
  /** Cooperativo: vidas do jogador 2 (null nos outros modos). */
  lives2: number | null;
  score: number;
  coins: number;
  coinsTotal: number;
  time: number;
  bossHp: number;
  bossMax: number;
  bossVisible: boolean;
  bossName: string;
  /** Speedrun: tempo total da corrida e atraso em relação ao recorde. */
  speedrun: { total: number; delta: number | null } | null;
  /** Corrida: progresso (0..1) e moedas de cada jogador. */
  raceProgress: number[];
  raceCoins: number[];
}

const NO_NUMBERS: number[] = [];

/** Fase do chefe final da história (o Eclipse): ao vencer, vem a cena final. */
/** Fase do Eclipse: depois dela vem a cena do vulcão acordando (o jogo continua no Mundo 4). */
const STORY_FINAL_LEVEL = 14;
/** Peças que não se escalam: plataformas finas e blocos destrutíveis. */
const NON_CLIMBABLE: readonly number[] = [TileIndex.Platform, TileIndex.Breakable, TileIndex.Heavy];

/** Invencibilidade depois que o escudo do chefe quebra (ms). */
const BOSS_SHIELD_PROTECT_MS = 2500;

/** Depois de pisar no chefe, encostar nele por este tempo (ms) não machuca. */
const BOSS_STOMP_GRACE_MS = 300;

/** Zoom mínimo da câmera quando os dois jogadores se afastam. */
const MIN_ZOOM = 0.6;

/** Cena "Fase": monta o mapa a partir dos dados e roda o jogo (1 ou 2 jogadores). */
export class LevelScene extends Phaser.Scene {
  private levelIndex = 0;
  private level!: LevelData;
  private parsed!: ParsedLevel;
  private run!: RunState;
  private runAtStart!: RunState;
  private mode: GameMode = 'single';
  private custom: LevelData | null = null;
  private secret: string | null = null;
  private infinite: InfiniteRunData | null = null;
  private speedrun: SpeedrunRunData | null = null;
  private rush: RushRunData | null = null;
  /** Tutorial interativo (fase 1, primeira vez). */
  private tutorial: Tutorial | null = null;
  /** Fase aberta só pelo modo desenvolvedor: jogável, mas não salva progresso. */
  private devOnly = false;
  /** Clipe do fim da fase (a gravação para um pouco depois do painel aparecer). */
  private clipPromise: Promise<Clip | null> | null = null;
  /** Salvando ou compartilhando o clipe: a saída da fase espera terminar. */
  private clipBusy = false;
  private pendingFade: (() => void) | null = null;
  /** Fase vencida (o painel é de vitória, não de fim de jogo). */
  private cleared = false;
  /** Arena em que a câmera trava durante a luta (Salamandra), ou null. */
  private lockArena: { minX: number; maxX: number } | null = null;
  private arenaLocked = false;
  /** Painel de vitória aberto: a fase só sai quando o jogador mandar continuar. */
  private waitContinue = false;
  /** A saída já está pronta (o botão Continuar apareceu). */
  private continueReady = false;
  /** Fase vencida que dá para ver no mapa (o Pix anda dela até a próxima). */
  private mapAfterClear: number | null = null;
  private tutorialStartX = 0;
  private recorder: GhostRecorder | null = null;
  private ghost: Player | null = null;
  private ghostPlayback: GhostPlayback | null = null;
  private ghostClock = 0;
  private speed = 1;
  private shield = false;
  private magnet = false;
  /** Comprou itens no mapa para esta tentativa (sem estrela de tempo). */
  private usedItems = false;
  private items: PreItemId[] = [];
  private enemyScale = 1;
  /** Modo difícil nesta fase (ligado no mapa, só nas fases da história). */
  private hard = false;
  private armor = new BossArmor();
  private armorCooldownUntil = 0;

  private players: Player[] = [];
  private respawnPoints: { x: number; y: number }[] = [];
  private raceCoins: number[] = [];
  private inputs!: InputHub;
  private focus!: Phaser.GameObjects.Zone;

  private layer!: Phaser.Tilemaps.TilemapLayer;
  private enemies: Enemy[] = [];
  private movers: MovingPlatform[] = [];
  private coins!: Phaser.Physics.Arcade.Group;
  private bullets!: Phaser.Physics.Arcade.Group;
  private spikes!: Phaser.Physics.Arcade.StaticGroup;
  private checkpoints!: Phaser.Physics.Arcade.StaticGroup;
  private goal!: Phaser.Physics.Arcade.Sprite;
  private boss: BossLike | null = null;
  private dialogue: DialogueBox | null = null;
  private talking = false;
  private springs: Spring[] = [];
  private abilityOrb: Phaser.Physics.Arcade.Sprite | null = null;
  private fallers: FallingPlatform[] = [];
  private waterRects: Phaser.Geom.Rectangle[] = [];
  private windZones: { rect: Phaser.Geom.Rectangle; vx: number; vy: number }[] = [];
  private flippers: Phaser.Physics.Arcade.Sprite[] = [];
  private missionSprites: Phaser.Physics.Arcade.Sprite[] = [];
  private portals: { a: Phaser.GameObjects.Sprite; b: Phaser.GameObjects.Sprite }[] = [];
  private asteroids: Asteroid[] = [];
  private lasers: Laser[] = [];
  // Mundo 4: Vale Vulcânico
  private geysers: Geyser[] = [];
  private conveyors: Conveyor[] = [];
  private lavaZones: Phaser.Geom.Rectangle[] = [];
  private lavaStrips: Phaser.GameObjects.TileSprite[] = [];
  private tide: Phaser.GameObjects.TileSprite | null = null;
  private tideY = Number.POSITIVE_INFINITY;
  private chase: { wall: Phaser.GameObjects.Container; startX: number; since: number; x: number } | null = null;
  // Mundo 5: Abismo de Cristal
  private crystals: CrystalPlatform[] = [];
  /** Blocos que trocam a cada pulo (Mundo 9) e quantos pulos já foram dados. */
  private switchBlocks: SwitchBlocks[] = [];
  /** Plataformas de névoa (Mundo 11) e o instante do último pisão. */
  private mistBlocks: MistBlocks[] = [];
  private lastPoundAt: number | null = null;
  private secretExit: Phaser.Physics.Arcade.Sprite | null = null;
  private switchJumps = 0;
  /** Gelatina e algodão-doce (Mundo 10). */
  private jellies: JellyBlock[] = [];
  private cottons: CottonPlatform[] = [];
  private stalactites: Stalactite[] = [];
  private darkness: Phaser.GameObjects.Image | null = null;
  // Mundo 7: Fortaleza Mecânica
  private crushers: Crusher[] = [];
  // Mundo 8: Areias Douradas
  private sandRects: Phaser.Geom.Rectangle[] = [];
  private sandStrips: Phaser.GameObjects.TileSprite[] = [];
  private stormWind = 0;
  private stormFx: { dust: Phaser.GameObjects.Particles.ParticleEmitter; tint: Phaser.GameObjects.Rectangle } | null = null;
  private stormPhase = 'calm';
  /** Varreduras de laser do chefe final. */
  private beams: { rect: Phaser.Geom.Rectangle; gfx: Phaser.GameObjects.Rectangle; warnUntil: number; until: number }[] = [];
  /** Relógio da fase em ms (para lasers), que para na pausa. */
  private clockMs = 0;
  private bossDefeated = false;
  /** Música dinâmica: tempo parado (para o clima "calmo") e checagem a cada 200 ms. */
  private idleMs = 0;
  private moodMs = 0;
  /** Medição de quadros por segundo (modo automático de desempenho). */
  private fpsMs = 0;
  private bossStage = 0;
  /** Orbes de energia da luta contra o chefe (se a fase tiver). */
  private bossAssist: BossAssistSchedule | null = null;
  private assistOrb: Phaser.GameObjects.Container | null = null;
  private assistShots: { sprite: Phaser.GameObjects.Image; age: number }[] = [];
  private assistHintShown = false;
  /** Seta na borda da tela apontando para o orbe quando ele está fora da vista. */
  private assistPointer: Phaser.GameObjects.Container | null = null;
  private gateClosed = false;

  private elapsed = 0;
  private moverClock = 0;
  /** Escudos da luta contra o chefe (bolha azul), um por jogador. */
  private bossShields = new Map<Player, Phaser.GameObjects.Container>();
  /** Escudos extras que aparecem no chão da arena (chefes secretos e a partir do Mundo 4). */
  private shieldDrop: ShieldDropSchedule | null = null;
  private shieldDropSpots: { x: number; y: number }[] = [];
  private shieldPickup: Phaser.GameObjects.Container | null = null;
  /** Inimigos da fase no começo (para a "fase perfeita"). */
  private enemiesTotal = 0;
  private coinsCollected = 0;
  private finished = false;
  private deposited = false;
  private deathsThisLevel = 0;
  private playTime = 0;
  private envEmitters: { emitter: Phaser.GameObjects.Particles.ParticleEmitter; rect: Phaser.Geom.Rectangle }[] = [];
  private frame = 0;
  private trail: TrailFx | null = null;
  private cosmetics: Cosmetics | null = null;
  private bossHud = { hp: BOSS_MAX_HP, max: BOSS_MAX_HP, visible: false, name: '' };

  private bg!: {
    root: Phaser.GameObjects.Container;
    far: Phaser.GameObjects.TileSprite;
    near: Phaser.GameObjects.TileSprite;
    clouds: Phaser.GameObjects.Image[];
  };
  private fx!: {
    dust: Phaser.GameObjects.Particles.ParticleEmitter;
    sparkle: Phaser.GameObjects.Particles.ParticleEmitter;
    pop: Phaser.GameObjects.Particles.ParticleEmitter;
    splash: Phaser.GameObjects.Particles.ParticleEmitter;
    confetti: Phaser.GameObjects.Particles.ParticleEmitter;
  };

  constructor() {
    super('Level');
  }

  /** Jogador 1 (sempre existe). */
  get player(): Player {
    return this.players[0];
  }

  init(data: LevelSceneData): void {
    this.levelIndex = Phaser.Math.Clamp(data.levelIndex ?? 0, 0, TOTAL_LEVELS - 1);
    this.custom = data.custom ?? null;
    this.secret = data.secret ?? null;
    this.infinite = data.infinite ?? null;
    this.speedrun = data.speedrun ?? null;
    this.rush = data.rush ?? null;
    this.devOnly = !data.custom && !data.infinite && !data.speedrun && !data.rush && devOnlyLevel(this.levelIndex);
    this.recorder = this.speedrun ? new GhostRecorder() : null;
    this.ghost = null;
    this.ghostPlayback = null;
    this.ghostClock = 0;
    this.level =
      this.custom ??
      (this.infinite
        ? this.infinite.daily
          ? generateDaily(this.infinite.daily).level
          : generateRoom(this.infinite.seed, this.infinite.room).level
        : LEVELS[this.levelIndex]);
    const fx = powerUpEffects(this.infinite?.powerup ?? null);
    this.shield = fx.shield;
    this.magnet = fx.magnet;
    this.enemyScale = fx.enemyScale;
    this.mode = data.mode ?? 'single';
    const save = saveManager.get();
    this.hard = save.hard.on && hardUnlocked(save.bestTimes, MAIN_LEVELS) && !this.custom && !this.infinite && !this.speedrun && !this.rush && !this.devOnly && this.mode !== 'race';
    if (this.hard) this.enemyScale *= HARD.enemyScale;
    this.armor = new BossArmor();
    this.armorCooldownUntil = 0;
    this.run = data.run ? { ...data.run, levelIndex: this.levelIndex } : createRun(this.levelIndex, this.hard ? HARD.startLives : undefined);
    if (this.mode === 'coop') {
      // Cooperativo: vidas separadas. Quem terminou a fase anterior sem vidas volta com uma.
      if (this.run.lives2 === undefined) this.run = data.run ? { ...this.run, lives2: this.run.lives } : createCoopRun(this.levelIndex);
      this.run = reviveOutPlayers(this.run).run;
      if (this.hard && !data.run) this.run = { ...this.run, lives: HARD.startLives, lives2: HARD.startLives };
    }
    this.runAtStart = { ...this.run };
    // Itens de antes da fase (já pagos no mapa): valem só nesta tentativa, nunca no difícil.
    const items = !this.hard && !this.custom && !this.infinite && !this.speedrun && !this.rush ? (data.items ?? []) : [];
    this.usedItems = items.length > 0;
    this.items = items;
    if (items.includes('shield')) this.shield = true;
    if (items.includes('magnet')) this.magnet = true;
    if (items.includes('life')) this.run = { ...this.run, lives: clampLives(this.run.lives + 1) };
    this.players = [];
    this.respawnPoints = [];
    this.raceCoins = [];
    this.enemies = [];
    this.movers = [];
    this.boss = null;
    this.dialogue = null;
    this.talking = false;
    this.bossDefeated = false;
    this.bossAssist = null;
    this.assistOrb = null;
    this.assistShots = [];
    this.assistHintShown = false;
    this.assistPointer = null;
    this.gateClosed = false;
    this.elapsed = 0;
    this.moverClock = 0;
    this.bossShields = new Map();
    this.coinsCollected = 0;
    this.finished = false;
    this.cleared = false;
    this.lockArena = null;
    this.arenaLocked = false;
    this.mapAfterClear = null;
    this.waitContinue = false;
    this.continueReady = false;
    this.deposited = false;
    this.deathsThisLevel = 0;
    this.playTime = 0;
    this.envEmitters = [];
    this.frame = 0;
    this.trail = null;
    this.cosmetics = null;
    this.bossHud = { hp: BOSS_MAX_HP, max: BOSS_MAX_HP, visible: false, name: '' };
    this.springs = [];
    this.abilityOrb = null;
    this.fallers = [];
    this.waterRects = [];
    this.windZones = [];
    this.flippers = [];
    this.missionSprites = [];
    this.portals = [];
    this.asteroids = [];
    this.lasers = [];
    this.geysers = [];
    this.conveyors = [];
    this.lavaZones = [];
    this.lavaStrips = [];
    this.tide = null;
    this.tideY = Number.POSITIVE_INFINITY;
    this.chase = null;
    this.crystals = [];
    this.switchBlocks = [];
    this.mistBlocks = [];
    this.lastPoundAt = null;
    this.secretExit = null;
    this.switchJumps = 0;
    this.jellies = [];
    this.cottons = [];
    this.stalactites = [];
    this.darkness = null;
    this.crushers = [];
    this.sandRects = [];
    this.sandStrips = [];
    this.stormWind = 0;
    this.stormFx = null;
    this.stormPhase = 'calm';
    this.beams = [];
    this.clockMs = 0;
  }

  create(): void {
    this.parsed = parseLevel(this.level.map);
    if (this.rush) this.trimToArena();
    const worldW = this.parsed.width * TILE_SIZE;
    const worldH = this.parsed.height * TILE_SIZE;
    if (this.infinite?.daily) saveManager.dailyAttempt(this.infinite.daily);
    const access = saveManager.get().access;
    this.inputs = new InputHub(this, this.mode, { ...access.keys });
    // Velocidade do jogo (acessibilidade). Speedrun e desafio diário rodam sempre a 100% para serem justos.
    this.speed = this.speedrun || this.infinite?.daily ? 1 : access.speed;
    this.time.timeScale = this.speed;
    this.tweens.timeScale = this.speed;
    this.physics.world.timeScale = 1 / this.speed;
    this.anims.globalTimeScale = this.speed;
    this.inputs.extraSources.push(new GamepadSource(this.mode));
    this.inputs.extraPause = () => gamepads.consumePause();
    this.inputs.reset();

    this.createBackground();
    this.createMap();
    this.createFx();
    this.createObjects();
    this.createEnvironment();
    // Peixes não saem da água em que nasceram.
    for (const e of this.enemies) {
      if (!(e instanceof Fish)) continue;
      const pool = this.waterRects.find((r) => r.contains(e.homeX, e.homeY));
      if (pool) e.limitTo(pool.left, pool.right);
    }
    // Fase 1 ainda não concluída: tutorial passo a passo no lugar das placas de dica.
    const firstTime = this.levelIndex === 0 && !this.custom && !this.infinite && !this.speedrun && !this.rush && this.mode === 'single' && saveManager.get().bestTimes[0] === undefined;
    this.tutorial = firstTime ? new Tutorial() : null;
    this.tutorialStartX = this.player.x;
    if (!this.tutorial) this.createHints();
    else this.time.delayedCall(2800, () => this.emitTutorial());

    // Gravidade da fase (o Mundo 3 tem gravidade baixa). Com inversores, cair "para cima" também é queda.
    this.physics.world.gravity.y = BASE_GRAVITY * (this.level.gravity ?? 1);
    const canFlip = this.parsed.flippers.length > 0 || this.level.boss === 'eclipse';
    this.physics.world.setBounds(0, -64, worldW, worldH + 64, true, true, !canFlip, false);
    const cam = this.cameras.main;
    // Tela mais alta que a fase (tablets): a fase fica alinhada embaixo e o céu ocupa o resto.
    cam.setBounds(0, Math.min(0, worldH - GAME_HEIGHT), worldW, Math.max(worldH, GAME_HEIGHT));
    this.focus = this.add.zone(this.player.x, this.player.y, 1, 1);
    if (this.mode === 'single') {
      cam.startFollow(this.player, true, 0.15, 0.12);
      cam.setDeadzone(24, 40);
    } else {
      cam.startFollow(this.focus, true, 0.12, 0.1);
    }
    cam.fadeIn(350, 26, 28, 44);

    this.createColliders();
    sfx.playMusic(this.levelMusic);

    this.scene.launch('HUD', { level: this });
    // Grava a fase para o clipe do fim (só o final dela fica guardado).
    this.clipPromise = null;
    this.clipBusy = false;
    this.pendingFade = null;
    clipRecorder.start(this.game.canvas);
    this.game.events.on(Phaser.Core.Events.BLUR, this.autoPause, this);
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.autoPause, this);
    // Os eventos da cena sobrevivem a reinícios: tudo que é registrado aqui é removido no shutdown.
    this.events.on(Phaser.Scenes.Events.RESUME, this.onResume, this);
    // Guarda a referência: no shutdown o plugin de física já pode ter desmontado o mundo.
    const world = this.physics.world;
    world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.onWorldStep, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      world.off(Phaser.Physics.Arcade.Events.WORLD_STEP, this.onWorldStep, this);
      this.anims.globalTimeScale = 1;
      this.game.events.off(Phaser.Core.Events.BLUR, this.autoPause, this);
      this.game.events.off(Phaser.Core.Events.HIDDEN, this.autoPause, this);
      this.events.off(Phaser.Scenes.Events.RESUME, this.onResume, this);
      this.commitPlayTime();
      saveManager.flush();
      clipRecorder.discard();
      this.scene.stop('HUD');
    });
  }

  private onResume(): void {
    this.inputs.reset();
    clipRecorder.resume();
  }

  /** Soma o tempo de jogo acumulado nas estatísticas (evita mexer no save a cada quadro). */
  /** Estatística do mundo desta fase (só nas fases da história). */
  private worldStat(key: WorldStatKey, amount = 1): void {
    if (this.custom || this.infinite || this.secret || this.rush || this.devOnly) return;
    saveManager.worldStat(worldOfLevel(this.levelIndex).id, key, amount);
  }

  private commitPlayTime(): void {
    if (this.playTime <= 0) return;
    saveManager.stat('playSeconds', this.playTime, false);
    this.worldStat('time', this.playTime);
    this.playTime = 0;
  }

  // -------------------------------------------------------------------------
  // Montagem da fase
  // -------------------------------------------------------------------------

  private createBackground(): void {
    const theme = this.level.theme;
    const keys = createBackgroundTextures(this, theme);
    // Tudo do fundo fica num contêiner fixo na tela, que é reescalado quando a câmera dá zoom.
    const root = this.add.container(0, 0).setScrollFactor(0).setDepth(-30);
    root.add(this.add.image(0, 0, keys.sky).setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT));

    const clouds: Phaser.GameObjects.Image[] = [];
    if (['grass', 'ice', 'factory', 'frost', 'sky', 'reef', 'ruins'].includes(theme.key)) {
      for (let i = 0; i < 6; i++) {
        const cloud = this.add
          .image(i * 110 + Phaser.Math.Between(0, 60), Phaser.Math.Between(20, 90), 'cloud')
          .setAlpha(theme.key === 'factory' || theme.key === 'ruins' ? 0.3 : 0.9);
        clouds.push(cloud);
        root.add(cloud);
      }
    } else {
      // Cristais/estrelas cintilando ao fundo.
      for (let i = 0; i < 40; i++) {
        const star = this.add
          .image(Phaser.Math.Between(0, GAME_WIDTH), Phaser.Math.Between(10, 160), 'px')
          .setTint(theme.key === 'cave' ? COLORS.cyan : COLORS.yellow);
        root.add(star);
        this.tweens.add({ targets: star, alpha: 0.1, duration: Phaser.Math.Between(600, 1800), yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 1500) });
      }
    }

    const far = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, keys.far).setOrigin(0);
    const near = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, keys.near).setOrigin(0);
    root.add([far, near, this.add.image(0, GAME_HEIGHT - 40, 'void').setOrigin(0).setDisplaySize(GAME_WIDTH, 40)]);
    this.bg = { root, far, near, clouds };
  }

  private createMap(): void {
    const tilesetKey = createTileset(this, this.level.theme.key);
    const map = this.make.tilemap({ data: this.parsed.tiles, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
    const tileset = map.addTilesetImage(tilesetKey, tilesetKey, TILE_SIZE, TILE_SIZE, 0, 0);
    if (!tileset) throw new Error('Falha ao criar tileset');
    const layer = map.createLayer(0, tileset, 0, 0);
    if (!layer) throw new Error('Falha ao criar camada do mapa');
    this.layer = layer;
    layer.setCollision([...SOLID_TILES]);
    // Plataformas finas só colidem por cima.
    layer.forEachTile((tile) => {
      if (tile.index === TileIndex.Platform) tile.setCollision(false, false, true, false);
    });
  }

  private createFx(): void {
    const base = { emitting: false, lifespan: 400 };
    this.fx = {
      dust: this.add.particles(0, 0, 'px', { ...base, speed: { min: 15, max: 60 }, angle: { min: 200, max: 340 }, gravityY: 200, scale: { start: 1.2, end: 0 }, tint: [0xf4f4f4, 0x94b0c2] }).setDepth(11),
      sparkle: this.add.particles(0, 0, 'px', { ...base, speed: { min: 30, max: 90 }, scale: { start: 1, end: 0 }, tint: [0xffcd75, 0xf4f4f4, 0xef7d57] }).setDepth(11),
      pop: this.add.particles(0, 0, 'px4', { ...base, lifespan: 500, speed: { min: 60, max: 160 }, gravityY: 400, scale: { start: 1, end: 0.2 }, tint: [0xb13e53, 0xf4f4f4, 0xef7d57, 0x5d275d] }).setDepth(11),
      splash: this.add.particles(0, 0, 'px', { ...base, lifespan: 500, speed: { min: 40, max: 120 }, angle: { min: 220, max: 320 }, gravityY: 500, tint: [0x73eff7, 0xf4f4f4, 0x41a6f6] }).setDepth(13),
      confetti: this.add.particles(0, 0, 'px4', { ...base, lifespan: 1400, speed: { min: 80, max: 220 }, angle: { min: 220, max: 320 }, gravityY: 260, rotate: { min: 0, max: 360 }, tint: [0xffcd75, 0x38b764, 0x41a6f6, 0xb13e53, 0xf4f4f4] }).setDepth(20),
    };
  }

  private createPlayer(index: number, x: number, y: number): Player {
    const skin = findSkin(saveManager.get().equippedSkin);
    const texture = index === 0 ? ensurePixSkin(this, skin.id, skin.colors) : ensurePlayer2Skin(this, skin.colors);
    const player = new Player(this, x, y, texture, index);
    for (const a of saveManager.get().abilities) player.abilities.add(a);
    // Modo desenvolvedor: as habilidades das fases anteriores valem (sem ficar no save).
    if (this.devOnly) LEVELS.forEach((l, i) => l.ability && i < this.levelIndex && player.abilities.add(l.ability));
    player.isWallAt = (wx, wy) => {
      const tile = this.layer.getTileAtWorldXY(wx, wy);
      // Blocos que quebram (rachados) não servem de parede: senão dava para escalar e pular a mecânica.
      return !!tile && tile.collides && !NON_CLIMBABLE.includes(tile.index);
    };
    player.onLand = () => this.fx.dust.explode(6, player.x, player.body.bottom);
    player.onJump = (double) => {
      this.fx.dust.explode(double ? 10 : 5, player.x, player.body.bottom);
      saveManager.stat(double ? 'doubleJumps' : 'jumps');
      this.tutorialEvent(double ? 'doubleJump' : 'jump');
      // Blocos do Mundo 9: cada pulo (fora da água) troca quais estão sólidos.
      if (this.switchBlocks.length > 0 && !player.env.inWater) {
        this.switchJumps++;
        sfx.play('clank');
      }
    };
    player.onDash = () => {
      this.fx.dust.explode(8, player.x, player.y);
      this.cameras.main.shake(60, 0.002);
      saveManager.stat('dashes');
      this.tutorialEvent('dash');
    };
    player.onRush = () => {
      this.fx.dust.explode(12, player.x, player.y);
      saveManager.stat('rushes');
    };
    player.onPound = () => this.poundImpact(player);
    if (index === 0) {
      this.trail = new TrailFx(this, findTrail(saveManager.get().equippedTrail), player, 9);
      this.cosmetics = new Cosmetics(this, equippedCosmetics(saveManager.get()), player, 9);
    }
    if (this.mode !== 'single') {
      const tag = pixelText(this, x, y - 16, `P${index + 1}`, { size: 8, color: index === 0 ? COLORS.lightGreen : COLORS.cyan }).setOrigin(0.5).setDepth(31);
      player.setData('tag', tag);
    }
    return player;
  }

  private createObjects(): void {
    const p = this.parsed;
    const theme = this.level.theme.key;

    // Espinhos
    this.spikes = this.physics.add.staticGroup();
    for (const s of p.spikes) {
      const c = tileCenter(s);
      // No deserto os espinhos viram cactos (com a caixa de colisão do tamanho do cacto).
      const cactus = this.level.world === 8;
      const spike = this.spikes.create(c.x, c.y, cactus ? 'cactus' : 'spike') as Phaser.Physics.Arcade.Sprite;
      if (cactus) (spike.body as Phaser.Physics.Arcade.StaticBody).setSize(8, 12).setOffset(4, 3);
      else (spike.body as Phaser.Physics.Arcade.StaticBody).setSize(12, 6).setOffset(2, 10);
    }

    // Moedas
    this.coins = this.physics.add.group({ allowGravity: false, immovable: true });
    // Itens de missão ocupam o lugar de algumas moedas (só com a missão ativa).
    const missionItems = this.custom || this.infinite || this.speedrun || this.mode === 'race' ? [] : itemsToSpawn(saveManager.get().missions, this.levelIndex);
    p.coins.forEach((coin, index) => {
      const c = tileCenter(coin);
      const item = missionItems.find((i) => i.coin === index);
      if (item) {
        const sprite = this.physics.add.staticSprite(c.x, c.y, `item-${item.item}`).setDepth(5);
        this.tweens.add({ targets: sprite, y: c.y - 3, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        // Pulsa (sem girar: a engrenagem girando parecia uma serra).
        this.tweens.add({ targets: sprite, scale: 1.2, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        sprite.setData('mission', item);
        this.missionSprites.push(sprite);
        return;
      }
      const sprite = this.coins.create(c.x, c.y, 'coin') as Phaser.Physics.Arcade.Sprite;
      sprite.play({ key: 'coin-spin', startFrame: (coin.x + coin.y) % 4 });
      this.tweens.add({ targets: sprite, y: c.y - 2, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: (coin.x % 5) * 80 });
    });

    // Checkpoints
    this.checkpoints = this.physics.add.staticGroup();
    for (const cp of p.checkpoints) {
      const c = tileCenter(cp);
      const flag = this.checkpoints.create(c.x + 4, c.y, 'checkpoint', 0) as Phaser.Physics.Arcade.Sprite;
      flag.setDepth(3).setData('active', false);
      (flag.body as Phaser.Physics.Arcade.StaticBody).setSize(10, 16).setOffset(0, 0);
    }

    // Chegada (portal)
    const g = p.goal ?? { x: p.width - 3, y: p.height - 3 };
    const gc = tileCenter(g);
    this.goal = this.physics.add.staticSprite(gc.x, gc.y - 8, 'portal', 0).setDepth(3);
    this.goal.play('portal-glow');
    if (p.boss) this.goal.setVisible(false).disableBody(false, false);

    // Plataformas móveis
    for (const m of this.level.movers ?? []) {
      this.movers.push(new MovingPlatform(this, m, createMoverTexture(this, theme, m.width)));
    }

    // Jogadores
    const start = tileCenter(p.start ?? { x: 2, y: p.height - 3 });
    const powerFx = powerUpEffects(this.infinite?.powerup ?? null);
    for (let i = 0; i < this.inputs.playerCount; i++) {
      const x = start.x + i * 14;
      const pl = this.createPlayer(i, x, start.y);
      pl.jumpScale = powerFx.jumpScale;
      pl.speedScale = powerFx.speedScale;
      this.players.push(pl);
      this.respawnPoints.push({ x, y: start.y });
      this.raceCoins.push(0);
    }

    // Fantasma do speedrun: reproduz os comandos gravados na melhor corrida desta fase.
    const ghostData = this.speedrun?.ghost ? ghostStore.get(this.levelIndex) : null;
    if (ghostData) {
      const ghost = new Player(this, start.x, start.y, 'pix', 9);
      ghost.silent = true;
      ghost.setTint(0x73eff7).setAlpha(0.4).setDepth(9);
      for (const a of saveManager.get().abilities) ghost.abilities.add(a);
      ghost.isWallAt = this.players[0].isWallAt;
      this.ghost = ghost;
      this.ghostPlayback = new GhostPlayback(ghostData);
    }

    // Orbe de habilidade (só aparece se ainda não foi conquistada)
    const abilityId = this.level.ability;
    if (p.ability && abilityId && !this.player.abilities.has(abilityId)) {
      const c = tileCenter(p.ability);
      const orb = this.physics.add.staticSprite(c.x, c.y, 'orb').setTint(ABILITIES[abilityId].color).setDepth(6);
      this.tweens.add({ targets: orb, y: c.y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: orb, scale: 1.15, duration: 350, yoyo: true, repeat: -1 });
      this.abilityOrb = orb;
    }

    // Inimigos
    for (const e of p.enemies) {
      const c = tileCenter(e);
      this.enemies.push(createEnemy(this, e.kind, c.x, c.y));
    }
    this.enemiesTotal = this.enemies.length;
    this.fpsMs = 0;
    resetFpsWatch();

    // Projéteis
    this.bullets = this.physics.add.group({ allowGravity: false });

    // Molas e plataformas que caem
    for (const sp of p.springs) {
      const c = tileCenter(sp);
      // Na floresta a mola vira um cogumelo saltitante.
      this.springs.push(new Spring(this, c.x, c.y, this.level.world === 6 ? 'mushroom' : 'spring'));
    }
    for (const f of p.fallers) {
      const c = tileCenter(f);
      this.fallers.push(new FallingPlatform(this, c.x, c.y - 4));
    }

    // Chefe
    if (p.boss) {
      const c = tileCenter(p.boss);
      const hooks: BossHooks = {
        fireBullet: (x, y, vx, vy, texture) => this.fireBullet(x, y, vx, vy, texture),
        shake: (d, i) => this.cameras.main.shake(d, i),
        dust: (x, y, n) => this.fx.pop.explode(n, x, y),
        onHealthChange: (hp, max) => {
          this.bossHud.hp = hp;
          this.bossHud.max = max;
        },
        onDefeated: (x, y) => this.onBossDefeated(x, y),
        talk: (lines, done) => this.bossTalk(lines, done),
      };
      const gateTile = p.gate.length > 0 ? p.gate[0].x : 0;
      const arena = { minX: (gateTile + 1) * TILE_SIZE, maxX: (p.width - 1) * TILE_SIZE, groundY: (p.height - 2) * TILE_SIZE };
      // Lugares dos escudos extras: dois no chão da arena e as plataformas dos orbes.
      this.shieldDrop = null;
      this.shieldPickup = null;
      // Modo difícil: sem escudo extra nas lutas.
      // O Eclipse (fase 15) também ganha escudo extra, para aliviar a luta mais difícil do Mundo 3.
      if (!this.hard && (shieldDropsEnabled(worldOfLevel(this.levelIndex).id, !!this.secret) || this.level.boss === 'eclipse')) {
        const span = arena.maxX - arena.minX;
        this.shieldDropSpots = [
          { x: arena.minX + span * 0.22, y: arena.groundY - 10 },
          { x: arena.minX + span * 0.78, y: arena.groundY - 10 },
          ...(this.level.bossAssist?.spots ?? []).map((sp) => ({ x: sp.x * TILE_SIZE + 8, y: sp.y * TILE_SIZE + 4 })),
        ];
        this.shieldDrop = new ShieldDropSchedule(this.shieldDropSpots.length);
      }
      this.decorateArena(arena);
      if (this.level.boss === 'eclipse') {
        const gateX = p.gate.length > 0 ? p.gate[0].x : 0;
        const eclipseHooks = {
          ...hooks,
          beam: (y: number, warnMs: number, onMs: number) => this.bossBeam(y, warnMs, onMs, (gateX + 1) * TILE_SIZE, (p.width - 1) * TILE_SIZE),
          setGravity: (dir: 1 | -1) => this.players.forEach((pl) => !pl.dead && pl.setGravityDir(dir)),
          gravity: () => this.player.gravityDir,
        };
        this.boss = new EclipseBoss(this, c.x, c.y, { minX: (gateX + 1) * TILE_SIZE, maxX: (p.width - 1) * TILE_SIZE, groundY: (p.height - 2) * TILE_SIZE, ceilY: TILE_SIZE }, eclipseHooks);
      } else if (this.level.boss === 'scarab') {
        this.boss = new ScarabBoss(this, c.x, c.y, arena, hooks);
      } else if (this.level.boss === 'baron') {
        this.boss = new BaronBoss(this, c.x, c.y, arena, hooks);
      } else if (this.level.boss === 'pudding') {
        this.boss = new PuddingBoss(this, c.x, c.y, arena, hooks);
      } else if (this.level.boss === 'sentinel') {
        this.boss = new SentinelBoss(this, c.x, c.y, arena, { ...hooks, hurt: (pl) => !pl.dead && !pl.isInvulnerable && this.killPlayer(pl) });
      } else if (this.level.boss === 'titan') {
        this.boss = new TitanBoss(this, c.x, c.y, arena, { ...hooks, beam: (y: number, warnMs: number, onMs: number) => this.bossBeam(y, warnMs, onMs, arena.minX, arena.maxX) });
      } else if (this.level.boss === 'tree') {
        this.boss = new AncientTreeBoss(this, c.x, c.y, arena, hooks);
      } else if (this.level.boss === 'colossus') {
        this.boss = new ColossusBoss(this, c.x, c.y, { ...arena, ceilY: TILE_SIZE }, hooks);
      } else if (this.level.boss === 'orelha') {
        this.boss = new OrelhaBoss(this, c.x, c.y, arena, hooks);
      } else if (this.level.boss === 'reflexo') {
        // Cópia sombria do Pix: mesma folha de desenhos, com cores de espelho escuro.
        this.boss = new ReflexoBoss(this, c.x, c.y, ensurePixSkin(this, 'reflexo', REFLEXO_COLORS), arena, hooks);
      } else if (this.level.boss === 'vulto') {
        // Quatro tubulações espalhadas pela arena.
        const span = arena.maxX - arena.minX;
        const vents = [0.14, 0.38, 0.62, 0.86].map((f) => Math.round((arena.minX + span * f) / 8) * 8);
        this.boss = new VultoBoss(this, c.x, c.y, { ...arena, vents }, hooks);
      } else if (this.level.boss === 'magma') {
        // Maré de lava própria da luta: a salamandra decide a altura; quem fica abaixo dela morre.
        this.tide = this.add.tileSprite(0, p.height * TILE_SIZE, p.width * TILE_SIZE, p.height * TILE_SIZE + 64, 'lava-tide').setOrigin(0).setDepth(13).setAlpha(0.95).setVisible(false);
        const magmaHooks = {
          ...hooks,
          setTide: (y: number | null) => this.setBossTide(y),
          // Avisos centralizados na tela (perto da parede o texto saía cortado).
          say: (_x: number, _y: number, text: string, color: number) => {
            const view = this.cameras.main.worldView;
            this.floatingText(view.centerX, view.y + view.height * 0.32, text, color, 1800);
          },
        };
        // A maré para logo abaixo das plataformas baixas (linha 12 da arena); os vãos de 3+
        // blocos entre elas são onde a salamandra encalha ou cai do teto.
        const refugeRow = 12;
        const row = this.level.map[refugeRow] ?? '';
        const gaps: number[] = [];
        let runStart = -1;
        for (let col = gateTile + 1; col < p.width - 1; col++) {
          const open = row[col] !== '-';
          if (open && runStart < 0) runStart = col;
          if (!open && runStart >= 0) {
            if (col - runStart >= 3 && row[runStart - 1] === '-') gaps.push(((runStart + col) / 2) * TILE_SIZE);
            runStart = -1;
          }
        }
        // A arena inteira cabe na tela: durante a luta a câmera fica parada nela (senão a
        // salamandra esfriava fora da tela, justo na hora de pisar).
        this.lockArena = arena;
        this.boss = new MagmaBoss(this, c.x, c.y, { ...arena, ceilY: TILE_SIZE, tideHighY: (refugeRow + 1) * TILE_SIZE + 2, gaps }, magmaHooks);
      } else if (this.level.boss === 'storm') {
        const gateX = p.gate.length > 0 ? p.gate[0].x : 0;
        this.boss = new StormBoss(this, c.x, c.y, { minX: (gateX + 1) * TILE_SIZE, maxX: (p.width - 1) * TILE_SIZE, groundY: (p.height - 2) * TILE_SIZE }, hooks);
      } else {
        this.boss = new Boss(this, c.x, c.y - 8, hooks);
      }
      this.bossHud.name = this.boss.displayName;
      this.bossHud.hp = this.bossHud.max = this.boss.maxHp;
    }
  }

  /** Elementos do Mundo 3: inversores, portais, asteroides e lasers. */
  private createSpace(): void {
    for (const f of this.parsed.flippers) {
      const c = tileCenter(f);
      const flipper = this.physics.add.staticSprite(c.x, c.y, 'flipper', 0).setDepth(4);
      flipper.play('flipper-pulse');
      (flipper.body as Phaser.Physics.Arcade.StaticBody).setSize(12, 12);
      this.flippers.push(flipper);
    }
    for (const pd of this.level.portals ?? []) {
      const a = this.add.sprite(pd.ax * TILE_SIZE + 8, pd.ay * TILE_SIZE, 'warp').setDepth(3).play('warp-spin');
      const b = this.add.sprite(pd.bx * TILE_SIZE + 8, pd.by * TILE_SIZE, 'warp').setDepth(3).play('warp-spin');
      this.portals.push({ a, b });
    }
    for (const ad of this.level.asteroids ?? []) this.asteroids.push(new Asteroid(this, ad));
    for (const ld of this.level.lasers ?? []) this.lasers.push(new Laser(this, ld));
    this.createVolcano();
    this.createCrystalWorld();
  }

  // ---------------------------------------------------------------------------
  // Mundo 4: lava, gêiseres, esteiras, maré e parede de lava
  // ---------------------------------------------------------------------------

  private createVolcano(): void {
    // Lava do mapa: faixas horizontais contínuas, animadas, que matam ao encostar.
    // Com lava em cima, a faixa é lava funda (sem a borda ondulada), e o poço vira um bloco só.
    const cells = new Set(this.parsed.lava.map((c) => `${c.x},${c.y}`));
    const deep = (x: number, y: number): boolean => cells.has(`${x},${y - 1}`);
    for (const c of this.parsed.lava) {
      const d = deep(c.x, c.y);
      if (cells.has(`${c.x - 1},${c.y}`) && deep(c.x - 1, c.y) === d) continue;
      let w = 1;
      while (cells.has(`${c.x + w},${c.y}`) && deep(c.x + w, c.y) === d) w++;
      const strip = this.add.tileSprite(c.x * TILE_SIZE, c.y * TILE_SIZE, w * TILE_SIZE, TILE_SIZE, d ? 'lava-deep' : 'lava').setOrigin(0).setDepth(5);
      // Mesmo deslocamento para a borda e o miolo: a faixa de baixo anda junto com a de cima.
      strip.tilePositionX = c.x * TILE_SIZE;
      this.lavaStrips.push(strip);
      // Margem de 4 px no topo: encostar na borda ondulada não mata.
      const top = d ? 0 : 4;
      this.lavaZones.push(new Phaser.Geom.Rectangle(c.x * TILE_SIZE, c.y * TILE_SIZE + top, w * TILE_SIZE, TILE_SIZE - top));
    }
    for (const gd of this.level.geysers ?? []) this.geysers.push(new Geyser(this, gd));
    for (const cd of this.level.conveyors ?? []) this.conveyors.push(new Conveyor(this, cd));
    const worldW = this.parsed.width * TILE_SIZE;
    const worldH = this.parsed.height * TILE_SIZE;
    if (this.level.lavaTide) {
      this.tide = this.add.tileSprite(0, worldH, worldW, worldH + 64, 'lava-tide').setOrigin(0).setDepth(13).setAlpha(0.95);
    }
    if (this.level.lavaChase) {
      const wall = this.add.container(0, 0).setDepth(14);
      wall.add(this.add.rectangle(-worldW, 0, worldW, worldH, 0xb13e53).setOrigin(0));
      const edge = this.add.tileSprite(-16, 0, 16, worldH, 'lava-deep').setOrigin(0).setAngle(0);
      wall.add(edge);
      wall.add(this.add.rectangle(0, 0, 3, worldH, 0xffcd75).setOrigin(0));
      const startX = (this.respawnPoints[0]?.x ?? 0) - this.level.lavaChase.gap * TILE_SIZE;
      this.chase = { wall, startX, since: 0, x: startX };
      wall.setX(startX);
    }
  }

  private updateVolcano(dt: number): void {
    const t = this.clockMs;
    for (const s of this.lavaStrips) s.tilePositionX += dt * 0.012;
    for (const g of this.geysers) g.update(t);
    for (const c of this.conveyors) c.update(dt);
    if (this.tide && this.level.lavaTide) {
      this.tideY = tideSurfaceY(this.level.lavaTide, t / 1000, TILE_SIZE);
      this.tide.setY(this.tideY);
      this.tide.tilePositionX += dt * 0.02;
    }
    if (this.chase && this.level.lavaChase && !this.finished) {
      this.chase.since += dt / 1000;
      this.chase.x = chaseWallX(this.level.lavaChase, this.chase.startX, this.chase.since);
      this.chase.wall.setX(this.chase.x);
      // Tremida leve de vez em quando para lembrar que a lava está vindo.
      if (this.frame % 90 === 0) this.cameras.main.shake(200, 0.002);
    }
    for (const player of this.players) {
      if (player.dead) continue;
      const b = player.body;
      const box = new Phaser.Geom.Rectangle(b.x + 1, b.y + 1, b.width - 2, b.height - 2);
      const inLava = this.lavaZones.some((z) => Phaser.Geom.Rectangle.Overlaps(z, box)) || b.bottom > this.tideY + 6 || (this.chase !== null && b.left < this.chase.x);
      if (inLava) {
        // Lava é como cair: não há escudo que salve.
        this.fx.pop.explode(16, player.x, player.y);
        this.killPlayer(player, true);
        continue;
      }
      if (!player.isInvulnerable && this.geysers.some((g) => g.hits(b))) this.killPlayer(player);
    }
    this.updateCrystalWorld(dt);
  }

  // ---------------------------------------------------------------------------
  // Mundo 5: plataformas de cristal, estalactites e escuridão
  // ---------------------------------------------------------------------------

  private createCrystalWorld(): void {
    (this.level.crystals ?? []).forEach((c, i) => this.crystals.push(new CrystalPlatform(this, c, i)));
    (this.level.blooms ?? []).forEach((c, i) => this.crystals.push(new CrystalPlatform(this, c, i, 'bloom-platform')));
    (this.level.switchBlocks ?? []).forEach((d) => this.switchBlocks.push(new SwitchBlocks(this, d)));
    (this.level.mistBlocks ?? []).forEach((d) => this.mistBlocks.push(new MistBlocks(this, d)));
    // Saída secreta (só na campanha): portal dourado dentro da caixa de pedra rachada.
    const exit = this.level.secretExit;
    if (exit && !this.custom && !this.infinite && !this.rush && findBonus(exit.bonus)) {
      const found = bonusOpen(saveManager.get().storySeen, exit.bonus);
      this.secretExit = this.physics.add.staticSprite(exit.x * TILE_SIZE + 8, exit.y * TILE_SIZE + 8, 'warp').setDepth(2).setTint(0xffcd75).setAlpha(found ? 0.6 : 1).play('warp-spin');
      (this.secretExit.body as Phaser.Physics.Arcade.StaticBody).setSize(10, 14);
    }
    (this.level.jellies ?? []).forEach((d) => this.jellies.push(new JellyBlock(this, d)));
    (this.level.cottons ?? []).forEach((d) => this.cottons.push(new CottonPlatform(this, d)));
    // Areia movediça: faixa animada por cima (o Pix some dentro dela ao afundar).
    for (const q of this.level.quicksand ?? []) {
      const rect = new Phaser.Geom.Rectangle(q.x * TILE_SIZE, q.y * TILE_SIZE, q.w * TILE_SIZE, q.h * TILE_SIZE);
      this.sandRects.push(rect);
      this.sandStrips.push(this.add.tileSprite(rect.x, rect.y + 3, rect.width, rect.height + 8, 'quicksand').setOrigin(0).setDepth(13).setAlpha(0.95));
    }
    if (this.level.sandstorm) {
      // Areia voando pela tela e um véu alaranjado enquanto a tempestade sopra.
      const tint = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0xef7d57, 0).setOrigin(0).setScrollFactor(0).setDepth(59);
      const dir = Math.sign(this.level.sandstorm.strength) || 1;
      const dust = this.add
        .particles(0, 0, 'px', {
          x: dir > 0 ? { min: -20, max: 0 } : { min: GAME_WIDTH, max: GAME_WIDTH + 20 },
          y: { min: 10, max: GAME_HEIGHT },
          lifespan: 1600,
          speedX: { min: dir * 180, max: dir * 320 },
          speedY: { min: -10, max: 20 },
          scale: { min: 1, max: 2 },
          tint: [0xffcd75, 0xe8b07a, 0xef7d57],
          frequency: 25,
          emitting: false,
        })
        .setScrollFactor(0)
        .setDepth(59);
      this.stormFx = { dust, tint };
    }
    for (const cd of this.level.crushers ?? []) {
      this.crushers.push(
        new Crusher(this, cd, (x, y) => {
          // Só treme a tela se a prensa estiver por perto.
          if (Math.abs(x - this.player.x) < GAME_WIDTH) {
            this.cameras.main.shake(120, 0.006);
            this.fx.dust.explode(8, x, y);
            sfx.play('bossLand');
          }
        }),
      );
    }
    if (this.level.darkness && this.level.world === 6) {
      // Vaga-lumes: pontinhos de luz que brilham acima da escuridão.
      const worldW = this.parsed.width * TILE_SIZE;
      this.add
        .particles(0, 0, 'px', {
          x: { min: 0, max: worldW },
          y: { min: 20, max: (this.parsed.height - 2) * TILE_SIZE },
          lifespan: 2600,
          speedX: { min: -10, max: 10 },
          speedY: { min: -8, max: 8 },
          alpha: { start: 1, end: 0 },
          scale: { min: 1.5, max: 2.5 },
          tint: [0xa7f070, 0xffcd75],
          frequency: 12,
          blendMode: Phaser.BlendModes.ADD,
        })
        .setDepth(62);
    }
    const solidAt = (x: number, y: number): boolean => !!this.layer.getTileAtWorldXY(x, y)?.collides;
    const shatter = (x: number, y: number): void => {
      this.fx.sparkle.explode(14, x, y);
      sfx.play('clank');
    };
    for (const s of this.parsed.stalactites) this.stalactites.push(new Stalactite(this, s.x, s.y, solidAt, shatter));
    if (this.level.darkness) {
      // Escuridão: uma textura preta com um furo de luz suave, que acompanha o Pix na tela.
      const r = this.level.darkness;
      const w = GAME_WIDTH * 2 + r * 2;
      const h = GAME_HEIGHT * 2 + r * 2;
      const key = `darkness-${r}-${w}`;
      if (!this.textures.exists(key)) {
        const tex = this.textures.createCanvas(key, w, h)!;
        const ctx = tex.getContext();
        ctx.fillStyle = 'rgba(10, 8, 20, 0.94)';
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'destination-out';
        const grad = ctx.createRadialGradient(w / 2, h / 2, r * 0.45, w / 2, h / 2, r);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        tex.refresh();
      }
      this.darkness = this.add.image(0, 0, key).setScrollFactor(0).setDepth(60);
    }
  }

  private updateCrystalWorld(dt: number): void {
    for (const c of this.crystals) c.update(this.clockMs);
    if (this.cottons.length > 0) {
      const alive = this.alivePlayers();
      for (const c of this.cottons) c.update(alive.some((p) => c.carries(p.body)), this.game.loop.delta);
    }
    if (this.switchBlocks.length > 0) {
      const state = switchState(this.switchJumps);
      const bodies = this.alivePlayers().map((p) => new Phaser.Geom.Rectangle(p.body.x, p.body.y, p.body.width, p.body.height));
      for (const s of this.switchBlocks) s.update(state, (r) => bodies.some((b) => Phaser.Geom.Rectangle.Overlaps(r, b)));
    }
    if (this.mistBlocks.length > 0) {
      const since = this.lastPoundAt === null ? null : this.clockMs - this.lastPoundAt;
      const bodies = this.alivePlayers().map((p) => new Phaser.Geom.Rectangle(p.body.x, p.body.y, p.body.width, p.body.height));
      for (const m of this.mistBlocks) m.update(since, (r) => bodies.some((b) => Phaser.Geom.Rectangle.Overlaps(r, b)));
      if (since !== null && since > MIST_SOLID_MS) this.lastPoundAt = null;
    }
    for (const s of this.sandStrips) s.tilePositionX += dt * 0.006;
    if (this.level.sandstorm && this.stormFx) {
      const st = sandstormAt(this.level.sandstorm, this.clockMs);
      this.stormWind = st.wind;
      if (st.phase !== this.stormPhase) {
        this.stormPhase = st.phase;
        this.stormFx.dust.emitting = st.phase !== 'calm';
        this.stormFx.dust.frequency = st.phase === 'blowing' ? 12 : 70;
        this.tweens.add({ targets: this.stormFx.tint, alpha: st.phase === 'blowing' ? 0.18 : st.phase === 'warning' ? 0.06 : 0, duration: 400 });
        if (st.phase === 'warning' && !this.finished) this.floatingText(this.player.x, this.player.y - 30, t('level.sandstormWarn'), COLORS.yellow, 1200);
      }
    }
    for (const cr of this.crushers) {
      cr.update(this.clockMs);
      if (!cr.dangerous) continue;
      for (const p of this.players) {
        if (p.dead || p.isInvulnerable) continue;
        const b = p.body;
        if (Phaser.Geom.Rectangle.Overlaps(cr.rect, new Phaser.Geom.Rectangle(b.x + 1, b.y + 1, b.width - 2, b.height - 2))) this.killPlayer(p);
      }
    }
    for (const s of this.stalactites) {
      s.update(dt, this.players);
      if (!s.dangerous) continue;
      for (const p of this.players) {
        if (!p.dead && !p.isInvulnerable && Phaser.Geom.Intersects.RectangleToRectangle(p.body.getBounds(new Phaser.Geom.Rectangle()) as Phaser.Geom.Rectangle, (s.sprite.body as Phaser.Physics.Arcade.Body).getBounds(new Phaser.Geom.Rectangle()) as Phaser.Geom.Rectangle)) this.killPlayer(p);
      }
    }
    if (this.darkness) {
      // No cooperativo a luz fica entre os dois e cresce.
      const alive = this.alivePlayers();
      const ref = alive.length > 0 ? alive : this.players;
      const cx = ref.reduce((a, p) => a + p.x, 0) / ref.length;
      const cy = ref.reduce((a, p) => a + p.y, 0) / ref.length;
      const cam = this.cameras.main;
      this.darkness.setPosition(cx - cam.worldView.x, cy - cam.worldView.y);
      this.darkness.setScale(this.mode === 'single' ? 1 : 1.5);
    }
  }

  /** Varredura de laser horizontal do chefe final. */
  private bossBeam(y: number, warnMs: number, onMs: number, minX: number, maxX: number): void {
    const rect = new Phaser.Geom.Rectangle(minX, y - 3, maxX - minX, 6);
    const gfx = this.add.rectangle(rect.centerX, rect.centerY, rect.width, 2, 0xb13e53, 0.8).setDepth(7);
    this.beams.push({ rect, gfx, warnUntil: this.clockMs + warnMs, until: this.clockMs + warnMs + onMs });
    sfx.play('shoot');
  }

  private updateSpace(dt: number): void {
    this.clockMs += dt;
    this.updateVolcano(dt);
    for (const a of this.asteroids) a.spinStep(dt);
    for (const l of this.lasers) l.update(this.clockMs);
    this.beams = this.beams.filter((b) => {
      if (this.clockMs >= b.until) {
        b.gfx.destroy();
        return false;
      }
      const on = this.clockMs >= b.warnUntil;
      b.gfx.setFillStyle(on ? 0xf4f4f4 : 0xb13e53, on ? 1 : Math.floor(this.clockMs / 80) % 2 ? 0.9 : 0.3).setSize(b.rect.width, on ? 6 : 2);
      b.gfx.setData('on', on);
      return true;
    });
    for (const player of this.players) {
      if (player.dead || player.isInvulnerable) continue;
      const box = player.body;
      if (this.lasers.some((l) => l.hits(box)) || this.beams.some((b) => b.gfx.getData('on') && Phaser.Geom.Rectangle.Overlaps(b.rect, new Phaser.Geom.Rectangle(box.x, box.y, box.width, box.height)))) {
        this.killPlayer(player);
      }
    }
    // Portais: entra num, sai no outro (com um tempinho de recarga).
    for (const player of this.players) {
      if (player.dead || this.clockMs < ((player.getData('warpCd') as number) ?? 0)) continue;
      for (const pair of this.portals) {
        const from = [pair.a, pair.b].find((s) => Math.abs(s.x - player.x) < 9 && Math.abs(s.y - player.y) < 18);
        if (!from) continue;
        const to = from === pair.a ? pair.b : pair.a;
        this.fx.sparkle.explode(14, player.x, player.y);
        player.body.reset(to.x, to.y + 2);
        player.setData('warpCd', this.clockMs + 700);
        this.fx.sparkle.explode(14, to.x, to.y);
        sfx.play('ability');
        saveManager.stat('portals');
        break;
      }
    }
  }

  private touchFlipper(player: Player, flipper: Phaser.Physics.Arcade.Sprite): void {
    if (player.dead || this.clockMs < ((player.getData('flipCd') as number) ?? 0)) return;
    player.setData('flipCd', this.clockMs + 450);
    player.setGravityDir(player.gravityDir === 1 ? -1 : 1);
    saveManager.stat('gravityFlips');
    sfx.play('spring');
    this.fx.sparkle.explode(10, flipper.x, flipper.y);
  }

  /** Reproduz os comandos gravados, corrigindo a posição com os quadros-chave. */
  private updateGhost(dt: number): void {
    const ghost = this.ghost!;
    const playback = this.ghostPlayback!;
    if (this.finished || playback.finished) {
      if (ghost.visible) this.tweens.add({ targets: ghost, alpha: 0, duration: 300, onComplete: () => ghost.setVisible(false) });
      return;
    }
    this.ghostClock += dt;
    for (const step of playback.advance(this.ghostClock)) ghost.update(step.input, step.ms);
    const pos = playback.positionAt(this.ghostClock);
    if (pos && Phaser.Math.Distance.Between(pos.x, pos.y, ghost.x, ghost.y) > 4) ghost.body.reset(pos.x, pos.y);
    ghost.setAlpha(0.4);
  }

  /** Ímã do modo Infinito: moedas próximas vão até o jogador. */
  private attractCoins(dt: number): void {
    const p = this.player;
    if (p.dead) return;
    for (const coin of this.coins.getChildren() as Phaser.Physics.Arcade.Sprite[]) {
      const d = Phaser.Math.Distance.Between(coin.x, coin.y, p.x, p.y);
      if (d < 90 && d > 1) {
        this.tweens.killTweensOf(coin);
        const k = Math.min(1, (dt / 1000) * 6);
        coin.setPosition(coin.x + (p.x - coin.x) * k, coin.y + (p.y - coin.y) * k);
        (coin.body as Phaser.Physics.Arcade.Body).reset(coin.x, coin.y);
      }
    }
  }

  /** Pisão que respeita a direção da gravidade do jogador. */
  /**
   * Pisão: o jogador desce em relação ao alvo e, no passo anterior, estava acima dele.
   * Usa as posições do passo anterior e a velocidade relativa, para contar mesmo quando
   * o alvo sobe rápido de encontro ao jogador (ex.: chefe pulando) — antes isso virava dano.
   */
  private isStomp(player: Player, target: Phaser.Physics.Arcade.Body, tolerance: number): boolean {
    const pb = player.body;
    if (player.gravityDir > 0) {
      const descending = pb.velocity.y > 0 || pb.velocity.y > target.velocity.y;
      const wasAbove = Math.min(pb.bottom, pb.prev.y + pb.height) <= Math.max(target.top, target.prev.y) + tolerance;
      return descending && wasAbove;
    }
    const descending = pb.velocity.y < 0 || pb.velocity.y < target.velocity.y;
    const wasAbove = Math.max(pb.top, pb.prev.y) >= Math.min(target.bottom, target.prev.y + target.height) - tolerance;
    return descending && wasAbove;
  }

  /** Água e vento (regiões definidas nos dados da fase). */
  private createEnvironment(): void {
    this.createSpace();
    for (const w of this.level.water ?? []) {
      const rect = new Phaser.Geom.Rectangle(w.x * TILE_SIZE, w.y * TILE_SIZE, w.w * TILE_SIZE, w.h * TILE_SIZE);
      this.waterRects.push(rect);
      this.add.rectangle(rect.x, rect.y, rect.width, rect.height, COLORS.blue, 0.42).setOrigin(0).setDepth(12);
      const surface = this.add.tileSprite(rect.x, rect.y - 2, rect.width, 4, 'px').setOrigin(0).setDepth(12).setTint(COLORS.cyan).setAlpha(0.7);
      this.tweens.add({ targets: surface, y: rect.y - 1, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const bubbles = this.add.particles(0, 0, 'px', {
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(rect.x, rect.y + 8, rect.width, rect.height - 8), quantity: 1 } as Phaser.Types.GameObjects.Particles.EmitZoneData,
        frequency: 380,
        lifespan: 1400,
        speedY: { min: -30, max: -12 },
        alpha: { start: 0.8, end: 0 },
        tint: 0xf4f4f4,
      }).setDepth(12);
      this.envEmitters.push({ emitter: bubbles, rect });
    }
    for (const z of this.level.winds ?? []) {
      const rect = new Phaser.Geom.Rectangle(z.x * TILE_SIZE, z.y * TILE_SIZE, z.w * TILE_SIZE, z.h * TILE_SIZE);
      this.windZones.push({ rect, vx: z.vx, vy: z.vy });
      const updraft = z.vy < 0;
      const streaks = this.add.particles(0, 0, 'px', {
        emitZone: { type: 'random', source: rect, quantity: 1 } as Phaser.Types.GameObjects.Particles.EmitZoneData,
        frequency: updraft ? 70 : 90,
        lifespan: 700,
        speedX: updraft ? { min: -5, max: 5 } : { min: z.vx * 1.6, max: z.vx * 2.4 },
        speedY: updraft ? { min: -260, max: -160 } : { min: -6, max: 6 },
        scaleX: updraft ? 0.5 : 3,
        scaleY: updraft ? 3 : 0.5,
        alpha: { start: 0.6, end: 0 },
        tint: this.level.theme.key === 'sky' || this.level.theme.key === 'frost' ? 0x3b5dc9 : 0xf4f4f4,
      }).setDepth(1);
      this.envEmitters.push({ emitter: streaks, rect });
    }
  }

  /** Atualiza gelo, água e vento para um jogador. */
  private updateEnvironment(p: Player): void {
    const env = p.env;
    const under = p.onGround ? this.layer.getTileAtWorldXY(p.x, p.body.bottom + 2) : null;
    env.onIce = under?.index === TileIndex.Ice;
    const wasInWater = env.inWater;
    env.inWater = this.waterRects.some((r) => r.contains(p.x, p.y));
    if (env.inWater !== wasInWater && !p.dead) {
      sfx.play('splash');
      this.fx.splash.explode(10, p.x, p.y);
    }
    env.windX = 0;
    env.windY = 0;
    // Esteira: empurra quem está em cima (como um vento no chão).
    for (const c of this.conveyors) if (c.carries(p.body)) env.windX += c.speed;
    env.inSand = this.sandRects.some((r) => r.contains(p.x, p.body.bottom - 2));
    // Tempestade de areia: empurra todo mundo (menos quem está dando dash).
    if (this.stormWind !== 0 && !p.isDashing) env.windX += this.stormWind;
    for (const z of this.windZones) {
      if (z.rect.contains(p.x, p.y)) {
        env.windX += z.vx;
        env.windY += z.vy;
      }
    }
  }

  private createHints(): void {
    const touch = usingTouch();
    // Com joystick (opção ou multiplayer no celular), dicas que falam das setas da tela mudam.
    const stick = touch && (saveManager.get().access.touchStick || this.mode !== 'single');
    (this.level.hints ?? []).forEach((hint, index) => {
      const stickLabel = stick ? tOr(`level.${this.level.id}.hintStick.${index}`, '') : '';
      const label = stickLabel || (touch && hint.touchText ? hintTouchText(this.level, index, hint.touchText) : hintText(this.level, index, hint.text));
      const text = pixelText(this, hint.x * TILE_SIZE, hint.y * TILE_SIZE, label, {
        size: 8,
        scalable: true,
        align: 'center',
        // Largura limitada: dicas vizinhas (9 tiles = 144 px) não se encostam.
        wrap: 128,
        color: COLORS.white,
      })
        .setOrigin(0.5)
        .setDepth(2);
      this.tweens.add({ targets: text, y: text.y - 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
  }

  private createColliders(): void {
    const solidEnemies = this.enemies.filter((e) => e.solid);
    this.physics.add.collider(solidEnemies, this.layer);
    for (const s of this.switchBlocks) this.physics.add.collider(solidEnemies, s.sprite);
    for (const m of this.mistBlocks) this.physics.add.collider(solidEnemies, m.sprite);
    for (const j of this.jellies) this.physics.add.collider(solidEnemies, j.sprite);
    for (const c of this.cottons) this.physics.add.collider(solidEnemies, c.sprite);
    this.physics.add.collider(this.bullets, this.layer, (bullet) => this.popBullet(bullet as Phaser.Physics.Arcade.Image));
    // O Barão Espectral flutua: atravessa o cenário (senão pousava nas plataformas da arena).
    // Os chefes de chão também atravessam as plataformas da arena (são para o jogador alcançar
    // os orbes): pousando nelas, o Escaravelho cavava "no ar" e o rastro saía no chão lá embaixo.
    if (this.boss && this.level.boss !== 'baron') {
      this.physics.add.collider(this.boss, this.layer, undefined, (_b, tile) => (tile as Phaser.Tilemaps.Tile).index !== TileIndex.Platform);
    }

    if (this.ghost) {
      this.physics.add.collider(this.ghost, this.layer);
      this.physics.add.collider(this.ghost, this.movers);
    }
    for (const player of this.players) {
      this.physics.add.collider(player, this.layer);
      for (const c of this.conveyors) this.physics.add.collider(player, c.sprite);
      for (const c of this.crystals) this.physics.add.collider(player, c.sprite);
      for (const s of this.switchBlocks) this.physics.add.collider(player, s.sprite);
      for (const m of this.mistBlocks) this.physics.add.collider(player, m.sprite);
      // Mãos do Sentinela presas no chão viram plataforma.
      for (const solid of (this.boss as { solids?: Phaser.Physics.Arcade.Image[] } | null)?.solids ?? []) this.physics.add.collider(player, solid);
      for (const c of this.cottons) this.physics.add.collider(player, c.sprite);
      // Gelatina: quem cai em cima quica (mais alto segurando o pulo).
      for (const j of this.jellies)
        this.physics.add.collider(player, j.sprite, () => {
          const pb = player.body;
          if (player.dead || player.gravityDir < 0 || !pb.touching.down || pb.bottom > j.sprite.y + 4) return;
          player.launch(jellyBounce(player.holdingJump));
          j.wobble();
          sfx.play('spring');
          this.fx.dust.explode(6, player.x, pb.bottom);
        });
      this.physics.add.collider(player, this.movers);
      this.physics.add.collider(player, this.fallers, (_p, f) => {
        const faller = f as FallingPlatform;
        if (faller.body.touching.up) {
          if (faller.visible) sfx.play('crumble');
          faller.trigger();
        }
      });
      this.physics.add.overlap(player, this.springs, (_p, s) => this.touchSpring(player, s as Spring));
      this.physics.add.overlap(player, this.missionSprites, (_p, item) => this.collectMissionItem(player, item as Phaser.Physics.Arcade.Sprite));
      this.physics.add.overlap(player, this.flippers, (_p, f) => this.touchFlipper(player, f as Phaser.Physics.Arcade.Sprite));
      this.physics.add.overlap(player, this.asteroids, () => {
        if (!player.isInvulnerable) this.killPlayer(player);
      });
      this.physics.add.overlap(player, this.coins, (_p, coin) => this.collectCoin(player, coin as Phaser.Physics.Arcade.Sprite));
      this.physics.add.overlap(player, this.spikes, () => {
        if (!player.isInvulnerable) this.killPlayer(player);
      });
      this.physics.add.overlap(player, this.checkpoints, (_p, flag) => this.activateCheckpoint(player, flag as Phaser.Physics.Arcade.Sprite));
      this.physics.add.overlap(player, this.enemies, (_p, enemy) => this.touchEnemy(player, enemy as Enemy));
      this.physics.add.overlap(player, this.bullets, (_p, bullet) => this.touchBullet(player, bullet as Phaser.Physics.Arcade.Image));
      this.physics.add.overlap(player, this.goal, () => this.reachGoal(player));
      if (this.secretExit) this.physics.add.overlap(player, this.secretExit, () => this.findSecretExit());
      if (this.abilityOrb) this.physics.add.overlap(player, this.abilityOrb, () => this.collectAbility(player));
      if (this.boss) this.physics.add.overlap(player, this.boss, () => this.touchBoss(player));
    }
  }

  // -------------------------------------------------------------------------
  // Loop principal
  // -------------------------------------------------------------------------

  private alivePlayers(): Player[] {
    return this.players.filter((p) => !p.dead);
  }

  private nearestPlayer(x: number): Player {
    const alive = this.alivePlayers();
    const list = alive.length > 0 ? alive : this.players;
    return list.reduce((best, p) => (Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best), list[0]);
  }

  /**
   * A cada passo fixo da física (h em segundos): move o que segue trajetória
   * (plataformas, asteroides, morcegos e peixes). Os passos têm sempre a mesma
   * duração, então a velocidade calculada leva o corpo exatamente ao ponto certo,
   * em qualquer taxa de quadros (60, 90, 120, 144 Hz) e mesmo após travadas.
   */
  private onWorldStep(h: number): void {
    if (h <= 0) return;
    this.moverClock += h;
    for (const mover of this.movers) mover.physicsStep(this.moverClock, h);
    for (const a of this.asteroids) a.physicsStep(this.moverClock, h);
    for (const enemy of this.enemies) {
      if (enemy.active && !enemy.dead && Math.abs(enemy.x - this.player.x) < GAME_WIDTH) enemy.physicsStep(h);
    }
  }

  update(_time: number, delta: number): void {
    // Limita o delta para evitar "teletransportes" após travadas (e aplica a velocidade do jogo).
    const dt = Math.min(delta, 50) * this.speed;
    this.updateCamera();
    this.updateBackground(dt);
    // A cada 10 quadros, liga só os efeitos de água/vento visíveis na câmera.
    if (this.frame++ % 10 === 0 && this.envEmitters.length > 0) {
      const view = this.cameras.main.worldView;
      for (const e of this.envEmitters) e.emitter.emitting = Phaser.Geom.Rectangle.Overlaps(view, e.rect);
    }

    if (this.inputs.consumePause()) {
      this.openPause();
      return;
    }
    // Painel de vitória pronto: pular (ou A no controle) continua.
    if (this.continueReady && this.waitContinue && this.players.some((p) => this.inputs.read(p.index).jumpPressed)) this.continueFromPanel();

    this.updateSpace(dt);
    const worldBottom = this.parsed.height * TILE_SIZE;
    for (const f of this.fallers) f.step(dt, worldBottom);

    if (!this.finished && this.alivePlayers().length > 0) {
      this.elapsed += dt / 1000;
      this.playTime += dt / 1000;
    }
    if (this.magnet) this.attractCoins(dt);
    if (this.ghost) this.updateGhost(dt);
    if (this.trail) {
      const p = this.player;
      const b = p.body;
      const body = { x: p.x, y: p.y, visible: p.visible, dead: p.dead, onFloor: p.onGround, vx: b.velocity.x, vy: b.velocity.y * p.gravityDir, dashing: p.isDashing };
      this.trail.update(body);
      this.cosmetics?.update(body, dt);
    }
    this.updateMusicMood(dt);
    if (this.tutorial && !this.tutorial.finished && this.player.x - this.tutorialStartX > 56) this.tutorialEvent('move');
    this.watchFps(delta);
    this.updateShieldDrop();
    if (this.talking && this.dialogue) {
      // Gamepad e botão A da tela também avançam a conversa.
      if (this.players.some((p) => this.inputs.read(p.index).jumpPressed)) this.dialogue.advance();
    }
    for (const player of this.players) {
      this.updateEnvironment(player);
      if (player.isRushing) this.breakBlocksAhead(player);
      const input = this.inputs.read(player.index);
      player.update(input, dt);
      if (player.index === 0 && this.recorder && !this.finished && !player.dead) {
        this.recorder.push(input, dt, player.x, player.y, Number(player.frame.name) || 0, player.flipX);
      }
      const shield = this.bossShields.get(player);
      shield?.setPosition(player.x, player.y).setVisible(player.visible);
      const tag = player.getData('tag') as Phaser.GameObjects.Text | undefined;
      // Com os dois juntos, a etiqueta do P2 sobe para não ficar em cima da do P1.
      const other = this.players[1 - player.index];
      const stacked = player.index === 1 && other && !other.dead && Math.abs(other.x - player.x) < 18 && Math.abs(other.y - player.y) < 12;
      tag?.setPosition(player.x, player.y - (stacked ? 26 : 16)).setVisible(player.visible && !player.dead);
      // Sair por cima só mata com a gravidade invertida ("caindo" para o vazio). Com a gravidade
      // normal existe um teto invisível acima da tela, e um pulo alto não pode matar.
      const fellOff = player.y > worldBottom + 16 || (player.gravityDir < 0 && player.y < -24);
      if (!player.dead && fellOff) this.killPlayer(player, true);
    }

    const ctx: EnemyContext = {
      player: this.player,
      layer: this.layer,
      difficulty: (this.infinite ? 1 + Math.min(this.infinite.room, 12) * 0.06 : this.custom ? 1 : storyDifficulty(this.levelIndex)) * this.enemyScale,
      fireBullet: (x, y, vx, vy) => this.fireBullet(x, y, vx, vy),
    };
    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      ctx.player = this.nearestPlayer(enemy.x);
      // Só "pensa" quem está perto de algum jogador, para economizar e ser justo.
      if (Math.abs(enemy.x - ctx.player.x) < GAME_WIDTH) enemy.think(ctx, dt);
      else if (enemy.solid) enemy.body.setVelocityX(0);
      else enemy.body.setVelocity(0, 0);
      if (enemy.y > worldBottom + 32) enemy.destroy();
    }

    for (const bullet of this.bullets.getChildren() as Phaser.Physics.Arcade.Image[]) {
      const age = (bullet.getData('age') as number) + dt;
      bullet.setData('age', age);
      if (age > 4000) bullet.destroy();
    }

    this.updateBossAssist(dt);
    if (this.boss?.active) {
      this.boss.think(this.nearestPlayer(this.boss.x), dt);
      if (!this.gateClosed && !this.bossDefeated && this.parsed.gate.length > 0) {
        const triggerX = (this.parsed.gate[0].x + 4) * TILE_SIZE;
        if (this.alivePlayers().some((p) => p.x > triggerX)) this.startBossFight();
      }
    }
  }

  /** Com 2 jogadores, a câmera mira o ponto médio e se afasta para mostrar os dois. */
  private updateCamera(): void {
    const cam = this.cameras.main;
    if (this.updateArenaLock(cam)) return;
    if (this.mode === 'single' || this.finished) {
      if (this.finished && cam.zoom !== renderScale()) cam.setZoom(Phaser.Math.Linear(cam.zoom / renderScale(), 1, 0.1) * renderScale());
      return;
    }
    const alive = this.alivePlayers().filter((p) => p.visible);
    if (alive.length === 0) return;
    const xs = alive.map((p) => p.x);
    const ys = alive.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    this.focus.setPosition((minX + maxX) / 2, (minY + maxY) / 2);
    const target = Phaser.Math.Clamp(Math.min(GAME_WIDTH / (maxX - minX + 140), GAME_HEIGHT / (maxY - minY + 110)), MIN_ZOOM, 1);
    // O zoom do código é "lógico" (1 = tela normal); a câmera tem a resolução de desenho a mais.
    cam.setZoom(Phaser.Math.Linear(cam.zoom / renderScale(), target, 0.08) * renderScale());
    // Com zoom, a fase (baixa) fica alinhada à base da tela e o céu ocupa o espaço de cima.
    const worldW = this.parsed.width * TILE_SIZE;
    const worldH = this.parsed.height * TILE_SIZE;
    const viewH = (GAME_HEIGHT * renderScale()) / cam.zoom;
    cam.setBounds(0, Math.min(0, worldH - viewH), worldW, Math.max(worldH, viewH));

    // Se um jogador ficar para trás além do zoom mínimo, ele é puxado para perto do outro.
    const limit = GAME_WIDTH / MIN_ZOOM - 70;
    if (alive.length === 2 && maxX - minX > limit) {
      const [behind, ahead] = alive[0].x < alive[1].x ? alive : [alive[1], alive[0]];
      this.fx.sparkle.explode(12, behind.x, behind.y);
      behind.respawn(ahead.x - 10, ahead.y - 8);
      if (this.mode === 'race') behind.stun(900);
      this.fx.sparkle.explode(12, behind.x, behind.y);
    }
  }

  /** Luta da Salamandra (sozinho): a câmera centraliza a arena em vez de seguir o Pix. */
  private updateArenaLock(cam: Phaser.Cameras.Scene2D.Camera): boolean {
    const a = this.lockArena;
    const on = !!a && this.mode === 'single' && !!this.boss?.isActive && !this.talking;
    if (!on) {
      if (this.arenaLocked) {
        this.arenaLocked = false;
        cam.startFollow(this.player, true, 0.15, 0.12);
      }
      return false;
    }
    if (!this.arenaLocked) {
      this.arenaLocked = true;
      cam.stopFollow();
    }
    const cx = (a.minX + a.maxX) / 2;
    // A câmera tem origem no canto: scroll é o canto esquerdo da vista (em pixels do mundo).
    const viewW = cam.width / cam.zoom;
    const tx = Phaser.Math.Clamp(cx - viewW / 2, 0, Math.max(0, this.parsed.width * TILE_SIZE - viewW));
    // Com pixels arredondados, passos pequenos não andam: perto do alvo, encaixa nele.
    const d = tx - cam.scrollX;
    cam.setScroll(Math.abs(d) <= 2 ? tx : cam.scrollX + Math.sign(d) * Math.max(2, Math.abs(d) * 0.08), cam.scrollY);
    return true;
  }

  private updateBackground(dt: number): void {
    const cam = this.cameras.main;
    // Mantém o fundo cobrindo a tela mesmo com zoom diferente de 1 (câmera com origem no canto).
    this.bg.root.setScale(renderScale() / cam.zoom).setPosition(0, 0);
    this.bg.far.tilePositionX = cam.scrollX * 0.15;
    this.bg.near.tilePositionX = cam.scrollX * 0.35;
    for (const [i, cloud] of this.bg.clouds.entries()) {
      cloud.x -= dt * 0.004 * (1 + (i % 3));
      if (cloud.x < -40) cloud.x = GAME_WIDTH + 40;
    }
  }

  // -------------------------------------------------------------------------
  // Interações
  // -------------------------------------------------------------------------

  /** Maré de lava controlada pelo chefe (Salamandra de Magma); `null` esconde. */
  private setBossTide(y: number | null): void {
    this.tideY = y ?? Number.POSITIVE_INFINITY;
    if (!this.tide) return;
    this.tide.setVisible(y !== null).setY(y ?? this.parsed.height * TILE_SIZE);
    this.tide.tilePositionX += 0.4;
  }

  private floatingText(x: number, y: number, text: string, color: number = COLORS.white, duration = 800): void {
    const t = pixelText(this, x, y, text, { size: 8, color, align: 'center' }).setOrigin(0.5).setDepth(30);
    if (duration <= 800) {
      this.tweens.add({ targets: t, y: y - 22, alpha: 0, duration, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
      return;
    }
    // Avisos importantes: sobem pouco e ficam legíveis antes de sumir.
    this.tweens.add({ targets: t, y: y - 8, duration, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: duration * 0.7, duration: duration * 0.3, onComplete: () => t.destroy() });
  }

  private collectCoin(player: Player, coin: Phaser.Physics.Arcade.Sprite): void {
    if (!coin.active || player.dead) return;
    this.fx.sparkle.explode(8, coin.x, coin.y);
    coin.destroy();
    this.coinsCollected++;
    this.raceCoins[player.index]++;
    saveManager.stat('coins');
    if (!this.devOnly) saveManager.missionEvent({ type: 'coin' });
    const result = collectCoin(this.run, this.mode === 'coop' ? player.index : 0);
    this.run = result.run;
    sfx.play('coin');
    if (result.extraLife && this.mode !== 'race') {
      sfx.play('extraLife');
      this.floatingText(player.x, player.y - 14, t('level.extraLife'), COLORS.lightGreen);
    }
  }

  private activateCheckpoint(player: Player, flag: Phaser.Physics.Arcade.Sprite): void {
    if (player.dead) return;
    const point = { x: flag.x, y: flag.y };
    if (this.mode === 'race') {
      // Na corrida, cada jogador tem o próprio checkpoint.
      const current = this.respawnPoints[player.index];
      if (current.x >= point.x) return;
      this.respawnPoints[player.index] = point;
    } else {
      if (flag.getData('active')) return;
      this.respawnPoints = this.respawnPoints.map(() => ({ ...point }));
      // Cooperativo: quem estava sem vidas volta no checkpoint com uma vida.
      if (this.mode === 'coop') {
        const { run, revived } = reviveOutPlayers(this.run);
        this.run = run;
        for (const i of revived) {
          const out = this.players[i];
          if (out?.dead) {
            this.respawn(out, { x: point.x, y: point.y - 8 }, false);
            this.floatingText(point.x, point.y - 34, t('level.playerBack', { p: i + 1 }), COLORS.lightGreen, 2000);
          }
        }
      }
      this.run = addPoints(this.run, POINTS.checkpoint);
      this.floatingText(flag.x, flag.y - 20, t('level.checkpoint'), COLORS.lightGreen);
    }
    if (!flag.getData('active')) {
      flag.setData('active', true);
      flag.play('checkpoint-wave');
    }
    sfx.play('checkpoint');
    this.fx.confetti.explode(16, flag.x, flag.y - 8);
    this.tutorialEvent('checkpoint');
  }

  private touchEnemy(player: Player, enemy: Enemy): void {
    if (enemy.dead || enemy.hidden || player.dead || this.finished) return;
    if (enemy.fiery || enemy.biting) {
      // Brasa: só a investida apaga; pisar ou encostar queima.
      if (player.isRushing) {
        enemy.kill();
        this.fx.pop.explode(12, enemy.x, enemy.y);
        sfx.play('stomp');
        saveManager.stat('enemies');
      } else if (!player.isInvulnerable) {
        this.killPlayer(player);
      }
      return;
    }
    const stomp = this.isStomp(player, enemy.body, 10);
    if (enemy.armored && !player.isRushing && !player.isPounding) {
      // Blindado: pisão e dash só ricocheteiam. Encostar de lado machuca.
      if (stomp || player.isDashing) {
        sfx.play('clank');
        this.fx.sparkle.explode(6, enemy.x, enemy.body.top);
        if (stomp) player.bounce(false, this.inputs.jumpHeld(player.index));
        else player.setVelocityX(player.x < enemy.x ? -160 : 160);
      } else if (!player.isInvulnerable) {
        this.killPlayer(player);
      }
      return;
    }
    if (stomp || player.isDashing || player.isRushing || player.isPounding) {
      if (stomp || player.isPounding) {
        player.combo++;
        player.bounce(false, this.inputs.jumpHeld(player.index));
      }
      const points = enemyPoints(Math.max(1, player.combo));
      this.run = addPoints(this.run, points);
      this.floatingText(enemy.x, enemy.y - 10, String(points), player.combo > 1 ? COLORS.yellow : COLORS.white);
      this.fx.pop.explode(12, enemy.x, enemy.y);
      this.cameras.main.shake(90, 0.004);
      sfx.play('stomp');
      enemy.kill();
      saveManager.stat('enemies');
      this.tutorialEvent('stomp');
      saveManager.statMax('maxCombo', player.combo);
    } else if (!player.isInvulnerable) {
      this.killPlayer(player);
    }
  }

  /**
   * Pisão chegou ao chão: quebra pedra rachada (ou bloco rachado) logo abaixo e
   * deixa o Pix seguir caindo; senão, a onda de choque derrota os inimigos em volta.
   */
  private poundImpact(p: Player): boolean {
    const g = p.gravityDir;
    const footY = g > 0 ? p.body.bottom + 4 : p.body.top - 4;
    let broke = 0;
    for (const x of [p.body.left + 1, p.body.center.x, p.body.right - 1]) {
      const tile = this.layer.getTileAtWorldXY(x, footY);
      if (tile && (tile.index === TileIndex.Heavy || tile.index === TileIndex.Breakable)) {
        this.layer.removeTileAt(tile.x, tile.y);
        this.fx.pop.explode(12, tile.getCenterX(), tile.getCenterY());
        broke++;
      }
    }
    if (broke > 0) {
      sfx.play('break');
      this.cameras.main.shake(120, 0.008);
      saveManager.stat('blocksBroken', broke);
      return true;
    }
    // A névoa condensa: as plataformas de névoa viram pedra por alguns segundos.
    if (this.mistBlocks.length > 0) this.lastPoundAt = this.clockMs;
    // Sentinela: pisão em cima de uma mão presa a racha; perto da cabeça tonta, fere.
    (this.boss as { onPound?: (pl: Player) => boolean } | null)?.onPound?.(p);
    // Onda de choque: anel que se abre no chão.
    const ring = this.add.ellipse(p.x, g > 0 ? p.body.bottom : p.body.top, 12, 5).setStrokeStyle(2, COLORS.yellow).setDepth(11);
    this.tweens.add({ targets: ring, scaleX: (POUND_RADIUS * 2) / 12, scaleY: 2, alpha: 0, duration: 260, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    this.fx.dust.explode(14, p.x, g > 0 ? p.body.bottom : p.body.top);
    sfx.play('stomp');
    for (const enemy of this.enemies) {
      if (enemy.dead || enemy.hidden || !enemy.active) continue;
      if (Math.abs(enemy.x - p.x) > POUND_RADIUS || Math.abs(enemy.body.bottom - (g > 0 ? p.body.bottom : p.body.top)) > 20) continue;
      // Brasas e plantas mordedoras continuam perigosas: o tremor só as ignora.
      if (enemy.fiery || enemy.biting) continue;
      const points = enemyPoints(1);
      this.run = addPoints(this.run, points);
      this.floatingText(enemy.x, enemy.y - 10, String(points), COLORS.yellow);
      this.fx.pop.explode(12, enemy.x, enemy.y);
      enemy.kill();
      saveManager.stat('enemies');
    }
    return false;
  }

  /** Encostou no portal da saída secreta: a fase bônus aparece no mapa (uma vez). */
  private findSecretExit(): void {
    const exit = this.level.secretExit;
    if (!exit || !this.secretExit || bonusOpen(saveManager.get().storySeen, exit.bonus)) return;
    saveManager.markStory(`bonus-open:${exit.bonus}`);
    sfx.play('extraLife');
    this.cameras.main.flash(250, 255, 205, 117);
    this.fx.confetti.explode(24, this.secretExit.x, this.secretExit.y);
    this.secretExit.setAlpha(0.6);
    this.floatingText(this.secretExit.x, this.secretExit.y - 24, t('bonus.found'), COLORS.yellow, 2000);
    const toast = this.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
    toast?.notify?.(t('bonus.found'), t('bonus.foundText'));
  }

  /** Investida: quebra blocos rachados à frente do jogador. */
  private breakBlocksAhead(p: Player): void {
    let broke = 0;
    // Abre uma passagem de dois blocos de altura à frente.
    for (const dx of [10, 20]) {
      for (const y of [p.body.top - 10, p.body.center.y, p.body.bottom - 2]) {
        const tile = this.layer.getTileAtWorldXY(p.x + p.facingRush * dx, y);
        if (tile?.index === TileIndex.Breakable) {
          this.layer.removeTileAt(tile.x, tile.y);
          this.fx.pop.explode(10, tile.getCenterX(), tile.getCenterY());
          broke++;
        }
      }
    }
    if (broke > 0) {
      sfx.play('break');
      this.cameras.main.shake(100, 0.006);
      saveManager.stat('blocksBroken', broke);
    }
  }

  private collectAbility(player: Player): void {
    const orb = this.abilityOrb;
    const id = this.level.ability;
    if (!orb || !id || !orb.active || player.dead) return;
    orb.destroy();
    this.abilityOrb = null;
    if (!this.devOnly) saveManager.grantAbility(id);
    for (const p of this.players) p.abilities.add(id);
    sfx.play('ability');
    this.fx.confetti.explode(40, player.x, player.y);
    this.cameras.main.flash(250, 255, 255, 255);
    this.inputs.reset();
    this.scene.pause();
    this.scene.launch('Tutorial', { ability: id });
    this.scene.bringToTop('Tutorial');
  }

  hasAbility(id: AbilityId): boolean {
    return this.players[0]?.abilities.has(id) ?? false;
  }

  private touchSpring(player: Player, spring: Spring): void {
    const pb = player.body;
    if (player.dead || player.gravityDir < 0 || pb.velocity.y < 0 || pb.bottom > spring.body.top + 8) return;
    player.launch(Spring.LAUNCH_VELOCITY);
    spring.boing();
    sfx.play('spring');
    saveManager.stat('springs');
    this.fx.dust.explode(8, spring.x, spring.y);
  }

  private fireBullet(x: number, y: number, vx: number, vy: number, texture = 'bullet'): Phaser.Physics.Arcade.Image {
    const bullet = this.bullets.create(x, y, texture) as Phaser.Physics.Arcade.Image;
    bullet.setDepth(7).setData('age', 0);
    bullet.setVelocity(vx, vy);
    // Caixa de colisão pequena e centralizada (projéteis grandes como ossos e facas incluídos).
    const size = bullet.width >= 8 ? 5 : 4;
    (bullet.body as Phaser.Physics.Arcade.Body).setSize(size, size).setOffset((bullet.width - size) / 2, (bullet.height - size) / 2);
    return bullet;
  }

  private popBullet(bullet: Phaser.Physics.Arcade.Image): void {
    this.fx.sparkle.explode(4, bullet.x, bullet.y);
    bullet.destroy();
  }

  private touchBullet(player: Player, bullet: Phaser.Physics.Arcade.Image): void {
    if (player.dead || player.isDashing || player.isRushing || player.isInvulnerable) return;
    this.popBullet(bullet);
    this.killPlayer(player);
  }

  /**
   * Arena dos Chefes: começa já dentro da arena (2 tiles depois do portão, a luta começa
   * ao andar mais 2) e tira o que vinha antes dela (inimigos, moedas, checkpoints).
   */
  private trimToArena(): void {
    const p = this.parsed;
    if (p.gate.length === 0) return;
    const gx = p.gate[0].x;
    p.start = { x: gx + 2, y: p.height - 3 };
    p.enemies = p.enemies.filter((e) => e.x > gx);
    p.coins = p.coins.filter((c) => c.x > gx);
    p.checkpoints = p.checkpoints.filter((c) => c.x > gx);
  }

  /** Algo que o tutorial pede foi feito: marca e atualiza o painel. */
  private tutorialEvent(event: TutorialEvent): void {
    if (!this.tutorial || this.tutorial.finished) return;
    this.tutorial.record(event);
    this.emitTutorial();
  }

  private emitTutorial(): void {
    const tut = this.tutorial;
    if (!tut) return;
    const completed = tut.advance();
    this.events.emit('tutorial', { step: tut.current, index: tut.index, total: TUTORIAL_STEPS.length, completed: completed.length });
  }

  /** Luta da Arena dos Chefes vencida: próxima luta ou resultado final. */
  private clearRushFight(fightTime: number): void {
    const rush = this.rush!;
    this.finished = true;
    for (const p of this.players) p.frozen = true;
    const segments = [...rush.segments, fightTime];
    const total = segments.reduce((a, b) => a + b, 0);
    const last = rush.position + 1 >= rush.order.length;
    const isPb = last ? saveManager.rushFinished(rush.order.length, total) : false;
    saveManager.flush();
    this.showPanel(
      last ? (isPb ? t('rush.newPb') : t('rush.done')) : t('rush.fightWon', { n: rush.position + 1, total: rush.order.length }),
      [t('rush.fight', { time: formatTimePrecise(fightTime) }), t('rush.total', { time: formatTimePrecise(total) })],
      last ? '' : t('rush.next'),
      last && isPb ? COLORS.lightGreen : COLORS.yellow,
    );
    this.time.delayedCall(last ? 3000 : 2200, () =>
      this.fadeTo(() => {
        if (last) this.scene.start('BossRush', { result: { cleared: true, total, count: rush.order.length, isPb } });
        else this.scene.restart({ levelIndex: rush.order[rush.position + 1], run: { ...this.run, levelIndex: rush.order[rush.position + 1] }, mode: 'single', rush: { ...rush, position: rush.position + 1, segments } } satisfies LevelSceneData);
      }),
    );
  }

  private hitBoss(boss: BossLike): void {
    // Chefe escondido/sumido nunca é atingido (nem pelo orbe de energia): acertar no meio de
    // um sumiço deixava alguns presos escondidos, parados para sempre.
    if (!boss.visible || !boss.body.enable) return;
    // Modo difícil: a cada três pisões, o primeiro só quebra a armadura.
    if (this.hard && boss.isVulnerable && boss.hp > 0) {
      if (this.time.now < this.armorCooldownUntil) return;
      if (this.armor.up) {
        this.armor.stomp();
        this.armorCooldownUntil = this.time.now + 500;
        this.fx.sparkle.explode(14, boss.x, boss.y - 8);
        boss.setTintFill(0x94b0c2);
        this.time.delayedCall(120, () => boss.active && boss.clearTint());
        sfx.play('stomp');
        this.rumble(0.25, 80);
        this.floatingText(boss.x, boss.y - 30, t('hard.armor'), COLORS.gray, 900);
        return;
      }
      this.armor.stomp();
    }
    if (!boss.hit()) return;
    this.rumble(0.4, 120);
    // Golpe final: some com os tiros para ninguém morrer durante a explosão do chefe.
    if (boss.hp <= 0) this.bullets.clear(true, true);
    this.run = addPoints(this.run, POINTS.bossHit);
    this.floatingText(boss.x, boss.y - 24, String(POINTS.bossHit), COLORS.yellow);
  }

  private touchBoss(player: Player): void {
    const boss = this.boss;
    // Chefe escondido (embaixo da areia, sumido) não machuca nem é ferido por contato.
    if (!boss || !boss.active || !boss.visible || player.dead) return;
    const pb = player.body;
    const stomp = this.isStomp(player, boss.body, 12);
    if (player.isRushing) {
      // A investida também fere os chefes, mas ricocheteia o jogador.
      this.hitBoss(boss);
      player.stopRush(true);
    } else if (stomp && (boss as { burnsOnStomp?: boolean }).burnsOnStomp) {
      // Salamandra de Magma quente: pisar nela queima, como encostar.
      if (!player.isInvulnerable) {
        this.fx.pop.explode(10, player.x, pb.bottom);
        this.killPlayer(player);
      } else player.bounce(true);
    } else if (stomp) {
      this.hitBoss(boss);
      this.fx.pop.explode(16, player.x, pb.bottom);
      player.bounce(true);
      // Joga o jogador para o lado: não dá para ficar "morando" em cima do chefe.
      const away = player.x === boss.x ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(player.x - boss.x);
      player.knockback(away * 200, 320);
      player.setData('bossStompAt', this.time.now);
    } else if (this.time.now - ((player.getData('bossStompAt') as number | undefined) ?? -1e9) < BOSS_STOMP_GRACE_MS) {
      // Logo depois do pisão o jogador ainda encosta no chefe enquanto sobe: não é golpe.
    } else if (boss.isActive && !player.isInvulnerable) {
      this.killPlayer(player);
    }
  }

  private setGate(closed: boolean): void {
    this.gateClosed = closed;
    for (const g of this.parsed.gate) {
      if (closed) this.layer.putTileAt(TileIndex.Block, g.x, g.y);
      else this.layer.removeTileAt(g.x, g.y);
    }
  }

  /** Nome do chefe em letras grandes no início da luta. */
  private showBossBanner(name: string): void {
    const cx = GAME_WIDTH / 2;
    const tag = this.secret === VOLCANO_BOSS.id ? t('boss.banner.optional') : this.secret ? t('boss.banner.secret') : t('boss.banner');
    const band = this.add.rectangle(cx, 92, GAME_WIDTH, 46, COLORS.ink, 0.8).setScrollFactor(0).setDepth(190);
    const small = pixelText(this, cx, 80, tag, { size: 8, color: COLORS.red }).setOrigin(0.5).setScrollFactor(0).setDepth(191);
    const big = pixelText(this, cx, 98, name, { size: 16, color: COLORS.yellow, strokeThickness: 4 }).setOrigin(0.5).setScrollFactor(0).setDepth(191);
    if (big.width > GAME_WIDTH - 20) big.setFontSize(12);
    const parts = [band, small, big];
    band.setScale(1, 0);
    this.tweens.add({ targets: band, scaleY: 1, duration: 180, ease: 'Quad.easeOut' });
    big.setX(cx + GAME_WIDTH);
    this.tweens.add({ targets: big, x: cx, duration: 350, ease: 'Back.easeOut' });
    this.time.delayedCall(2200, () => this.tweens.add({ targets: parts, alpha: 0, duration: 400, onComplete: () => parts.forEach((o) => o.destroy()) }));
  }

  /** Conversa no fim de uma luta: congela todo mundo até o diálogo acabar. */
  private bossTalk(lines: DialogueLine[], done: () => void): void {
    // Arena dos Chefes: sem conversa, direto ao ponto.
    if (this.rush) {
      this.time.delayedCall(0, done);
      return;
    }
    this.talking = true;
    this.bossHud.visible = false;
    for (const p of this.players) {
      p.frozen = true;
      p.setVelocityX(0);
    }
    this.dialogue ??= new DialogueBox(this);
    // A câmera enquadra o Pix e o chefe durante a conversa.
    const cam = this.cameras.main;
    if (this.boss) {
      cam.stopFollow();
      // Enquadramento calculado aqui: o pan/centerOn do Phaser não considera o zoom da
      // resolução 2x (com a origem da câmera no canto) e jogava o ponto para fora da tela —
      // o chefe ficava fora do quadro durante a conversa. Centra entre os dois, mas sempre
      // com o chefe (quem fala) à vista.
      const viewW = cam.width / cam.zoom;
      const viewH = cam.height / cam.zoom;
      const margin = 48;
      // Longe demais para os dois caberem na tela: o Pix anda até perto do chefe.
      const pl = this.player;
      const far = Math.abs(pl.x - this.boss.x) - (viewW - margin * 2 - 40);
      if (far > 0 && !pl.dead) {
        const dir = Math.sign(this.boss.x - pl.x);
        const tx = pl.x + dir * far;
        pl.setFlipX(dir < 0);
        pl.anims.play(`${pl.texture.key}-run`, true);
        this.tweens.add({
          targets: pl,
          x: tx,
          duration: Math.min(900, far * 4),
          onUpdate: () => pl.body.reset(pl.x, pl.y),
          onComplete: () => pl.anims.play(`${pl.texture.key}-idle`, true),
        });
      }
      let cx = ((far > 0 ? pl.x + Math.sign(this.boss.x - pl.x) * far : pl.x) + this.boss.x) / 2;
      cx = Phaser.Math.Clamp(cx, this.boss.x - viewW / 2 + margin, this.boss.x + viewW / 2 - margin);
      const cy = Math.max(pl.y, this.boss.y) - 20;
      const b = cam.getBounds();
      const sx = Phaser.Math.Clamp(cx - viewW / 2, b.x, Math.max(b.x, b.right - viewW));
      const sy = Phaser.Math.Clamp(cy - viewH / 2, b.y, Math.max(b.y, b.bottom - viewH));
      this.tweens.add({ targets: cam, scrollX: sx, scrollY: sy, duration: 600, ease: 'Sine.easeInOut' });
    }
    this.dialogue.play(lines, () => {
      if (this.mode === 'single') cam.startFollow(this.player, true, 0.15, 0.12);
      else cam.startFollow(this.focus, true, 0.12, 0.1);
      this.talking = false;
      for (const p of this.players) p.frozen = false;
      done();
    });
  }

  /**
   * Caverna da Salamandra: parede de basalto ao fundo (a fase toda fica sob o teto), veios
   * de lava pulsando na rocha, duas cascatas de lava, estalactites com a ponta acesa, pedras
   * brilhando no chão e brasas subindo.
   */
  private decorateMagmaCave(arena: { minX: number; maxX: number; groundY: number }): void {
    const worldW = this.parsed.width * TILE_SIZE;
    const top = TILE_SIZE;
    const gy = arena.groundY;
    const rnd = seededRandom(71);
    const wall = this.add.graphics().setDepth(-3);
    // Parede: faixas de basalto, mais escuras em cima, com borda irregular de pedras.
    const bands = [0x1a1c2c, 0x22223a, 0x2b2840, 0x332c44];
    bands.forEach((c, i) => {
      const y0 = top + ((gy - top) * i) / bands.length;
      wall.fillStyle(c, 0.96).fillRect(0, y0, worldW, (gy - top) / bands.length + 1);
    });
    // Blocos de rocha (pedras maiores com brilho em cima) e pontinhos de textura.
    for (let i = 0; i < worldW / 9; i++) {
      const x = Math.floor(rnd() * worldW);
      const y = top + 8 + Math.floor(rnd() * (gy - top - 16));
      const w = 6 + Math.floor(rnd() * 14);
      const h = 4 + Math.floor(rnd() * 6);
      wall.fillStyle(0x1a1c2c, 0.55).fillRect(x, y + 1, w, h);
      wall.fillStyle(0x3d3550, 0.7).fillRect(x, y, w, h);
      wall.fillStyle(0x566c86, 0.35).fillRect(x + 1, y, w - 2, 1);
    }
    // Brilho quente vindo do chão (lava logo abaixo da caverna).
    for (let k = 0; k < 6; k++) wall.fillStyle(0xb13e53, 0.05 + k * 0.025).fillRect(0, gy - 42 + k * 7, worldW, 7);
    // Veios de lava na rocha: linhas tortas que se ramificam e pulsam devagar.
    for (let x = arena.minX + 36; x < arena.maxX - 20; x += 104) {
      const vein = this.add.graphics().setDepth(-2);
      let vx = x;
      let vy = top + 22 + Math.floor(rnd() * 20);
      const pts: [number, number][] = [[vx, vy]];
      while (vy < gy - 30) {
        vx += Math.floor(rnd() * 15) - 7;
        vy += 10 + Math.floor(rnd() * 10);
        pts.push([vx, vy]);
      }
      const stroke = (w: number, c: number, a: number): void => {
        vein.lineStyle(w, c, a).beginPath().moveTo(pts[0][0], pts[0][1]);
        for (const [px, py] of pts.slice(1)) vein.lineTo(px, py);
        vein.strokePath();
      };
      stroke(4, 0xb13e53, 0.35);
      stroke(2, 0xef7d57, 0.9);
      stroke(1, 0xffcd75, 0.9);
      // Galho saindo do meio.
      const [bx, by] = pts[Math.floor(pts.length / 2)];
      vein.lineStyle(1, 0xef7d57, 0.8).beginPath().moveTo(bx, by).lineTo(bx + 10, by + 6).lineTo(bx + 14, by + 14).strokePath();
      this.tweens.add({ targets: vein, alpha: 0.45, duration: 1100 + (x % 500), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // Cascatas de lava ao fundo, caindo do teto até o chão, com brilho e respingos embaixo.
    for (const fx of [arena.minX + (arena.maxX - arena.minX) * 0.27, arena.minX + (arena.maxX - arena.minX) * 0.73]) {
      const x = Math.round(fx / 2) * 2;
      const glow = this.add.rectangle(x, (top + gy) / 2, 26, gy - top, 0xef7d57, 0.16).setDepth(-2);
      const fall = this.add.tileSprite(x, top, 12, gy - top, 'lava-deep').setOrigin(0.5, 0).setDepth(-2).setAlpha(0.9);
      const edgeL = this.add.rectangle(x - 6, (top + gy) / 2, 1, gy - top, 0xffcd75, 0.8).setDepth(-2);
      const edgeR = this.add.rectangle(x + 6, (top + gy) / 2, 1, gy - top, 0x5d275d, 0.8).setDepth(-2);
      this.tweens.addCounter({ from: 0, to: 64, duration: 1400, repeat: -1, onUpdate: (tw) => (fall.tilePositionY = -(tw.getValue() ?? 0)) });
      this.tweens.add({ targets: glow, alpha: 0.32, duration: 700, yoyo: true, repeat: -1 });
      const pool = this.add.ellipse(x, gy - 1, 34, 8, 0xffcd75, 0.55).setDepth(-2);
      this.tweens.add({ targets: pool, scaleX: 1.2, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
      void edgeL;
      void edgeR;
    }
    // Estalactites (de toda a caverna) com a ponta acesa pingando de leve.
    const g = this.add.graphics().setDepth(-1);
    for (let x = 10; x < worldW; x += 22 + Math.floor(rnd() * 14)) {
      const h = 10 + Math.floor(rnd() * 14);
      g.fillStyle(0x1a1c2c).fillTriangle(x - 7, top, x + 7, top, x, top + h + 2);
      g.fillStyle(0x333c57).fillTriangle(x - 5, top, x + 5, top, x, top + h);
      g.fillStyle(0x566c86).fillTriangle(x - 4, top, x - 1, top, x - 1, top + h * 0.6);
      if (x > arena.minX && rnd() < 0.45) {
        const tip = this.add.rectangle(x, top + h - 1, 2, 2, 0xffcd75).setDepth(-1);
        this.tweens.add({ targets: tip, alpha: 0.2, duration: 600 + Math.floor(rnd() * 600), yoyo: true, repeat: -1 });
      }
    }
    // Pedras de obsidiana no pé da parede, com rachaduras acesas.
    for (let x = 6; x < worldW; x += 30 + Math.floor(rnd() * 30)) {
      const w = 8 + Math.floor(rnd() * 10);
      const h = 4 + Math.floor(rnd() * 5);
      // Pedra arredondada: base larga, topo mais estreito, brilho de um lado e sombra do outro.
      g.fillStyle(0x1a1c2c).fillRect(x - 1, gy - h + 1, w + 2, h - 1).fillRect(x + 1, gy - h - 1, w - 2, 2);
      g.fillStyle(0x333c57).fillRect(x, gy - h + 1, w, h - 1).fillRect(x + 2, gy - h, w - 4, 1);
      g.fillStyle(0x566c86).fillRect(x + 2, gy - h, Math.max(1, Math.floor(w / 3)), 1).fillRect(x + 1, gy - h + 1, 1, 2);
      g.fillStyle(0x1a1c2c, 0.5).fillRect(x + w - 2, gy - h + 2, 2, h - 2);
      if (rnd() < 0.6) g.fillStyle(0xef7d57).fillRect(x + Math.floor(w / 2), gy - h + 2, 1, h - 2);
    }
    // Brasas subindo pela caverna (poucas no modo leve).
    const embers = this.add.particles(0, 0, 'px', {
      x: { min: arena.minX, max: arena.maxX },
      y: gy,
      lifespan: 3200,
      speedY: { min: -40, max: -18 },
      speedX: { min: -8, max: 8 },
      alpha: { start: 0.9, end: 0 },
      scale: { start: 1, end: 0.5 },
      tint: [0xffcd75, 0xef7d57, 0xb13e53],
      frequency: isLightMode() ? 420 : 160,
    });
    embers.setDepth(-1);
  }

  /** Cenário das arenas secretas: casinha e cerca no quintal, canos e luzes na nave. */
  private decorateArena(arena: { minX: number; maxX: number; groundY: number }): void {
    const g = this.add.graphics().setDepth(-1);
    if (this.level.theme.key === 'yard') {
      // Cerca de madeira ao fundo.
      for (let x = arena.minX; x < arena.maxX; x += 12) {
        g.fillStyle(0xa8714a).fillRect(x, arena.groundY - 30, 8, 30);
        g.fillStyle(0xffcd75, 0.5).fillRect(x, arena.groundY - 30, 8, 2);
      }
      g.fillStyle(0x8b5a3c).fillRect(arena.minX, arena.groundY - 22, arena.maxX - arena.minX, 4).fillRect(arena.minX, arena.groundY - 10, arena.maxX - arena.minX, 4);
      // Casinha do Orelha, perto da parede da direita.
      const hx = arena.maxX - 70;
      const gy = arena.groundY;
      g.fillStyle(0x1a1c2c).fillRect(hx - 30, gy - 44, 60, 44);
      g.fillStyle(0xa8714a).fillRect(hx - 28, gy - 42, 56, 42);
      g.fillStyle(0x5e3a28).fillRect(hx - 12, gy - 26, 24, 26);
      g.fillStyle(0xb13e53).fillTriangle(hx - 36, gy - 42, hx + 36, gy - 42, hx, gy - 66);
      g.fillStyle(0xffcd75).fillRect(hx - 10, gy - 38, 20, 6);
      pixelText(this, hx, gy - 35, t('secret.doghouse'), { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5).setDepth(-1).setScale(0.5);
    } else if (this.level.boss === 'magma') {
      this.decorateMagmaCave(arena);
    } else if (this.level.theme.key === 'ship') {
      // Canos na parede e luzes de alerta piscando.
      for (let x = arena.minX + 20; x < arena.maxX; x += 64) {
        g.fillStyle(0x333c57).fillRect(x, 16, 10, arena.groundY - 16);
        g.fillStyle(0x566c86).fillRect(x + 2, 16, 2, arena.groundY - 16);
        const light = this.add.circle(x + 5, 40, 4, 0xb13e53).setDepth(-1);
        this.tweens.add({ targets: light, alpha: 0.2, duration: 500, yoyo: true, repeat: -1, delay: (x * 7) % 500 });
      }
      g.fillStyle(0x29366f).fillRect(arena.minX, 70, arena.maxX - arena.minX, 6);
    }
  }

  private startBossFight(): void {
    if (!this.boss) return;
    // Quem ficou do lado de fora da arena é trazido para dentro.
    const gateX = this.parsed.gate[0].x * TILE_SIZE;
    const inside = this.players.find((p) => p.x > gateX && !p.dead);
    for (const p of this.players) {
      if (inside && p !== inside && p.x <= gateX + 8 && !p.dead) p.respawn(inside.x - 12, inside.y - 8);
    }
    this.setGate(true);
    sfx.play('gate');
    sfx.playMusic(this.bossMusic);
    this.cameras.main.shake(400, 0.01);
    this.bossHud.visible = true;
    this.boss.wake();
    this.showBossBanner(this.boss.displayName);
    // Orbes de energia: começam a aparecer nas plataformas da arena.
    if (this.level.bossAssist) {
      this.bossAssist ??= new BossAssistSchedule(this.level.bossAssist);
      this.bossAssist.start(this.time.now);
    }
    // Cada jogador vivo ganha um escudo que aguenta um golpe, só durante a luta.
    for (const p of this.players) if (!p.dead) this.giveBossShield(p);
  }

  // ---------------------------------------------------------------------------
  // Orbes de energia (lutas de chefe)
  // ---------------------------------------------------------------------------

  private updateBossAssist(dt: number): void {
    const boss = this.boss;
    if (!this.bossAssist?.isRunning || !boss?.active || this.bossDefeated) return;
    const spot = this.bossAssist.update(this.time.now);
    if (spot) this.spawnAssistOrb(spot);

    // Pegar o orbe: basta encostar.
    const orb = this.assistOrb;
    this.updateAssistPointer();
    if (orb) {
      const taker = this.alivePlayers().find((p) => Phaser.Math.Distance.Between(p.x, p.y, orb.x, orb.y) < 16);
      if (taker) this.collectAssistOrb(taker);
    }

    // Orbes lançados: perseguem o chefe e acertam quando ele pode levar dano.
    const target = boss.body.center;
    this.assistShots = this.assistShots.filter((shot) => {
      shot.age += dt;
      const s = shot.sprite;
      const dist = Phaser.Math.Distance.Between(s.x, s.y, target.x, target.y);
      // Sentinela: enquanto a cabeça flutua, o orbe racha uma das mãos.
      if (dist < 14 && !boss.isVulnerable && (boss as { assistHit?: () => boolean }).assistHit?.()) {
        this.fx.sparkle.explode(24, s.x, s.y);
        s.destroy();
        return false;
      }
      if (dist < 14 && (boss.isVulnerable || shot.age > 4000)) {
        this.fx.sparkle.explode(24, s.x, s.y);
        this.cameras.main.shake(140, 0.008);
        if (boss.isVulnerable) this.hitBoss(boss);
        s.destroy();
        return false;
      }
      if (dist < 30 && !boss.isVulnerable) {
        // Enquanto o chefe está invencível (piscando), o orbe gira em volta dele esperando.
        const around = Phaser.Math.Angle.Between(target.x, target.y, s.x, s.y) + (dt / 1000) * 6;
        s.setPosition(target.x + Math.cos(around) * 24, target.y + Math.sin(around) * 24);
      } else {
        const toward = Phaser.Math.Angle.Between(s.x, s.y, target.x, target.y);
        const step = Math.min(dist, (380 * dt) / 1000);
        s.setPosition(s.x + Math.cos(toward) * step, s.y + Math.sin(toward) * step);
      }
      s.rotation += dt / 80;
      if (Math.random() < 0.5) this.fx.sparkle.explode(1, s.x, s.y);
      return true;
    });
  }

  private spawnAssistOrb(spot: BossAssistSpot): void {
    const x = spot.x * TILE_SIZE + 8;
    const y = spot.y * TILE_SIZE + 6;
    const orb = this.add.container(x, y).setDepth(8);
    const glow = this.add.circle(0, 0, 11, 0x73eff7, 0.25);
    orb.add([glow, this.add.image(0, 0, 'boss-orb').setScale(2)]);
    orb.setScale(0);
    this.tweens.add({ targets: orb, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: orb, y: y - 4, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: glow, scale: 1.5, alpha: 0, duration: 900, repeat: -1 });
    this.fx.sparkle.explode(12, x, y);
    sfx.play('checkpoint');
    this.assistOrb = orb;
    if (!this.assistHintShown) {
      // O aviso vai no centro da tela: o orbe pode nascer fora da vista (arena larga).
      this.assistHintShown = true;
      const view = this.cameras.main.worldView;
      this.floatingText(view.centerX, view.y + view.height * 0.3, t('level.orbHint'), COLORS.cyan, 2500);
    }
  }

  private updateAssistPointer(): void {
    const orb = this.assistOrb;
    const view = this.cameras.main.worldView;
    const offscreen = !!orb && !Phaser.Geom.Rectangle.Contains(view, orb.x, orb.y);
    if (!offscreen) {
      this.assistPointer?.setVisible(false);
      return;
    }
    if (!this.assistPointer) {
      const arrow = this.add.triangle(0, 0, 0, -5, 8, 0, 0, 5, 0x73eff7).setOrigin(0, 0.5);
      this.assistPointer = this.add.container(0, 0, [this.add.image(-8, 0, 'boss-orb'), arrow]).setDepth(40);
      this.tweens.add({ targets: this.assistPointer, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });
    }
    // Fica na borda da vista, na direção do orbe.
    const margin = 18;
    const px = Phaser.Math.Clamp(orb!.x, view.x + margin, view.right - margin);
    const py = Phaser.Math.Clamp(orb!.y, view.y + margin + 20, view.bottom - margin);
    const angle = Phaser.Math.Angle.Between(px, py, orb!.x, orb!.y);
    this.assistPointer.setVisible(true).setPosition(px, py);
    (this.assistPointer.list[1] as Phaser.GameObjects.Triangle).setRotation(angle).setPosition(Math.cos(angle) * 4, Math.sin(angle) * 4);
  }

  private collectAssistOrb(player: Player): void {
    const orb = this.assistOrb;
    if (!orb) return;
    this.assistOrb = null;
    this.bossAssist?.collected(this.time.now);
    this.tweens.killTweensOf([orb, ...orb.list]);
    orb.destroy();
    const shot = this.add.image(player.x, player.y - 4, 'boss-orb').setScale(2).setDepth(12);
    this.assistShots.push({ sprite: shot, age: 0 });
    this.fx.sparkle.explode(16, player.x, player.y);
    sfx.play('dash');
    this.rumble(0.3, 100);
  }

  /** Escudo extra no chão: aparece um tempo depois de alguém perder o escudo; basta encostar. */
  private updateShieldDrop(): void {
    const drop = this.shieldDrop;
    if (!drop || !this.boss?.active || !this.gateClosed || this.bossDefeated) return;
    const alive = this.alivePlayers();
    const needed = alive.some((pl) => !this.bossShields.has(pl));
    const ev = drop.update(this.time.now, needed);
    if (ev?.type === 'spawn') this.spawnShieldPickup(this.shieldDropSpots[ev.spot]);
    else if (ev?.type === 'expire') this.removeShieldPickup(true);
    const pick = this.shieldPickup;
    if (!pick) return;
    // Piscando nos últimos segundos antes de sumir.
    const taker = alive.find((pl) => !this.bossShields.has(pl) && Phaser.Math.Distance.Between(pl.x, pl.y, pick.x, pick.y) < 16);
    if (taker) {
      drop.collected();
      this.removeShieldPickup(false);
      this.giveBossShield(taker);
      this.floatingText(taker.x, taker.y - 24, t('level.shieldPicked'), COLORS.cyan, 1200);
    }
  }

  private spawnShieldPickup(spot: { x: number; y: number }): void {
    this.removeShieldPickup(false);
    // Não aparece em cima do orbe de energia.
    const orb = this.assistOrb;
    const pos = orb && Phaser.Math.Distance.Between(orb.x, orb.y, spot.x, spot.y) < 24 ? this.shieldDropSpots[0] : spot;
    const c = this.add.container(pos.x, pos.y).setDepth(8);
    const bubble = this.add.circle(0, 0, 9, 0x41a6f6, 0.45).setStrokeStyle(2, 0x73eff7, 1);
    const shine = this.add.circle(-3, -4, 2, 0xf4f4f4, 0.85);
    const plus = pixelText(this, 0, 0, '+', { size: 8, color: COLORS.white }).setOrigin(0.5);
    c.add([bubble, shine, plus]);
    c.setScale(0);
    this.tweens.add({ targets: c, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, y: pos.y - 3, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // Pisca antes de sumir.
    this.time.delayedCall(SHIELD_DROP_LIFETIME_MS - 2500, () => {
      if (this.shieldPickup === c) this.tweens.add({ targets: c, alpha: 0.25, duration: 160, yoyo: true, repeat: -1 });
    });
    this.fx.sparkle.explode(12, pos.x, pos.y);
    sfx.play('shieldUp');
    this.floatingText(pos.x, pos.y - 18, t('level.shieldDrop'), COLORS.cyan, 1400);
    this.shieldPickup = c;
  }

  private removeShieldPickup(fade: boolean): void {
    const c = this.shieldPickup;
    if (!c) return;
    this.shieldPickup = null;
    this.tweens.killTweensOf(c);
    if (fade) this.tweens.add({ targets: c, alpha: 0, scale: 0.4, duration: 250, onComplete: () => c.destroy() });
    else c.destroy();
  }

  private clearShieldDrop(): void {
    this.shieldDrop?.reset();
    this.removeShieldPickup(false);
  }

  private clearBossAssist(): void {
    this.bossAssist?.stop();
    if (this.assistOrb) {
      this.tweens.killTweensOf([this.assistOrb, ...this.assistOrb.list]);
      this.assistOrb.destroy();
      this.assistOrb = null;
    }
    this.assistShots.forEach((s) => s.sprite.destroy());
    this.assistShots = [];
    this.assistPointer?.setVisible(false);
  }

  /** Vibração do controle (se ligada nas opções de acessibilidade). */
  private rumble(strength: number, ms: number): void {
    if (saveManager.get().access.rumble) gamepads.rumble(strength, ms);
  }

  /** Bolha azul que protege o jogador de um golpe durante a luta contra o chefe. */
  private giveBossShield(player: Player): void {
    if (this.bossShields.has(player)) return;
    const bubble = this.add.container(player.x, player.y).setDepth(11);
    const glow = this.add.circle(0, 0, 15, 0x41a6f6, 0.35).setStrokeStyle(2, 0x73eff7, 1);
    const shine = this.add.circle(-5, -6, 3, 0xf4f4f4, 0.7);
    bubble.add([glow, shine]);
    bubble.setScale(0);
    this.tweens.add({ targets: bubble, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: glow, alpha: 0.65, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.bossShields.set(player, bubble);
    sfx.play('shieldUp');
  }

  /** O escudo absorve o golpe, estoura e deixa o jogador invencível por alguns segundos. */
  private breakBossShield(player: Player): void {
    const bubble = this.bossShields.get(player);
    if (!bubble) return;
    this.bossShields.delete(player);
    this.tweens.killTweensOf(bubble.list);
    this.tweens.add({ targets: bubble, scale: 1.8, alpha: 0, duration: 250, ease: 'Quad.easeOut', onComplete: () => bubble.destroy() });
    this.fx.sparkle.explode(24, player.x, player.y);
    sfx.play('shieldBreak');
    this.rumble(0.6, 200);
    this.cameras.main.shake(120, 0.006);
    player.protect(BOSS_SHIELD_PROTECT_MS);
    this.floatingText(player.x, player.y - 24, t('level.shieldBroken'), COLORS.cyan, 1500);
    this.shieldDrop?.shieldLost(this.time.now);
  }

  private removeBossShield(player: Player): void {
    const bubble = this.bossShields.get(player);
    if (!bubble) return;
    this.bossShields.delete(player);
    this.tweens.killTweensOf([bubble, ...bubble.list]);
    bubble.destroy();
  }

  private clearBossShields(): void {
    for (const player of [...this.bossShields.keys()]) this.removeBossShield(player);
  }

  /**
   * Desempenho automático: uma amostra de quadros por segundo a cada segundo de fase (depois
   * dos 3 primeiros, quando as texturas já foram criadas). Se o jogo travar, liga o modo leve
   * na hora e avisa o jogador.
   */
  private watchFps(delta: number): void {
    this.fpsMs += delta;
    if (this.fpsMs < 4000 || this.finished) return;
    if (Math.floor(this.fpsMs / 1000) === Math.floor((this.fpsMs - delta) / 1000)) return;
    if (reportFps(this.game.loop.actualFps)) {
      const toast = this.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
      toast?.notify?.(t('perf.auto.title'), t('perf.auto.text'), 'star');
    }
  }

  /**
   * Faz a música reagir ao jogo: calma com o Pix parado, normal correndo, mais cheia com
   * inimigos perto ou tempestade, no máximo na fuga da lava e no último terço do chefe
   * (que também acelera a música). Com uma vida só entra a batida de coração e, dentro
   * d'água, a música fica abafada.
   */
  private updateMusicMood(dt: number): void {
    const p = this.player;
    const b = p.body;
    if (p.onGround && Math.abs(b.velocity.x) < 8 && !p.dead) this.idleMs += dt;
    else this.idleMs = 0;
    this.moodMs -= dt;
    if (this.moodMs > 0) return;
    this.moodMs = 200;
    const alive = this.alivePlayers();
    const bossFight = !!this.boss && this.gateClosed && !this.bossDefeated && this.bossHud.max > 0;
    let intensity: Intensity = 1;
    if (bossFight) {
      const ratio = this.bossHud.hp / this.bossHud.max;
      intensity = bossIntensity(ratio);
      const tempo = bossTempo(ratio);
      const stage = tempo > 1.05 ? 2 : tempo > 1 ? 1 : 0;
      if (stage > this.bossStage) sfx.musicStinger();
      this.bossStage = stage;
      sfx.setMusicTempo(tempo);
    } else {
      this.bossStage = 0;
      sfx.setMusicTempo(1);
      const near = (x: number, y: number, r: number) => alive.some((pl) => Math.abs(pl.x - x) < r && Math.abs(pl.y - y) < r * 0.7);
      const threat = this.enemies.some((e) => !e.dead && e.active && near(e.x, e.y, 150));
      const storm = !!this.level.sandstorm && sandstormAt(this.level.sandstorm, this.clockMs).phase !== 'calm';
      if (this.chase && !this.finished && this.chase.x > this.chase.startX + 1) intensity = 3;
      else if (threat || storm) intensity = 2;
      else if (this.idleMs > 2500) intensity = 0;
    }
    const lives = this.mode === 'coop' ? Math.min(livesOf(this.run, 0), livesOf(this.run, 1)) : livesOf(this.run, 0);
    const danger = !this.speedrun && this.mode !== 'race' && !this.infinite && lives <= 1;
    sfx.setMusicMood({ intensity, danger });
    sfx.setMusicMuffled(alive.length > 0 && alive.every((pl) => pl.env.inWater));
  }

  private onBossDefeated(x: number, y: number): void {
    this.bossDefeated = true;
    this.clearBossShields();
    this.clearBossAssist();
    this.clearShieldDrop();
    this.bossHud.visible = false;
    sfx.playMusic(this.levelMusic);
    const stat = ({ core: 'bossCore', storm: 'bossStorm', eclipse: 'bossEclipse' } as const)[this.level.boss as 'core' | 'storm' | 'eclipse'];
    if (stat) saveManager.stat(stat);
    this.run = addPoints(this.run, POINTS.boss);
    this.floatingText(x, y - 20, `+${POINTS.boss}`, COLORS.yellow);
    this.fx.confetti.explode(60, x, y);
    this.bullets.clear(true, true);
    if (this.rush) {
      // O tempo da luta para no golpe final (a pausa até a próxima não conta).
      const fightTime = this.elapsed;
      this.time.delayedCall(1400, () => this.clearRushFight(fightTime));
      return;
    }
    this.goal.setVisible(true).enableBody(false, 0, 0, true, true).setScale(0);
    this.tweens.add({ targets: this.goal, scale: 1, duration: 600, ease: 'Back.easeOut' });
    this.cameras.main.flash(300, 255, 255, 255);
  }

  private killPlayer(player: Player, fell = false): void {
    if (player.dead || this.finished) return;
    if (this.bossShields.has(player)) {
      if (!fell) {
        this.breakBossShield(player);
        return;
      }
      // Cair no buraco não é "golpe": o escudo some junto com o jogador.
      this.removeBossShield(player);
    }
    if (this.shield && !fell) {
      // Escudo do modo Infinito: absorve um golpe.
      this.shield = false;
      player.protect(1500);
      sfx.play('clank');
      this.fx.sparkle.explode(20, player.x, player.y);
      this.floatingText(player.x, player.y - 16, t('power.shield.used'), COLORS.cyan);
      return;
    }
    player.die();
    if (this.alivePlayers().length === 0) sfx.duckMusic(true);
    this.rumble(0.9, 300);
    this.deathsThisLevel++;
    saveManager.stat('deaths');
    this.worldStat('deaths');
    saveManager.flush();
    if (fell) player.setVisible(false).setVelocity(0, 0);
    sfx.play('hurt');
    this.cameras.main.shake(260, 0.012);
    if (this.mode === 'single') this.cameras.main.flash(120, 177, 62, 83);
    this.fx.pop.explode(14, player.x, Math.min(player.y, this.parsed.height * TILE_SIZE));

    this.time.delayedCall(this.mode === 'race' ? 900 : 1100, () => {
      if (this.finished) return;
      // Na corrida e no speedrun as vidas são infinitas.
      if (this.mode === 'race' || this.speedrun) {
        this.respawn(player, this.respawnPoints[player.index]);
        return;
      }
      const result = loseLife(this.run, this.mode === 'coop' ? player.index : 0);
      this.run = result.run;
      if (result.gameOver) {
        this.gameOver();
        return;
      }
      if (result.out) {
        // Cooperativo: sem vidas, fica fora até o parceiro chegar ao próximo checkpoint.
        player.setVisible(false).setVelocity(0, 0);
        // Aviso no centro da tela (perto do parceiro ele podia sair cortado na borda).
        const view = this.cameras.main.worldView;
        this.floatingText(view.centerX, view.y + view.height * 0.3, t('level.playerOut', { p: player.index + 1 }), COLORS.red, 3000);
        return;
      }
      // Cooperativo: renasce ao lado do parceiro, se ele estiver vivo.
      const partner = this.players.find((p) => p !== player && !p.dead && p.visible);
      if (partner && !partner.env.inWater) this.respawn(player, { x: partner.x, y: partner.y - 8 }, false);
      else this.respawn(player, this.respawnPoints[player.index], true);
    });
  }

  private respawn(player: Player, point: { x: number; y: number }, resetBoss = true): void {
    if (resetBoss && this.mode !== 'race' && this.alivePlayers().length === 0) {
      this.bullets.clear(true, true);
      // Só reinicia um chefe em luta (portão fechado): durante a explosão final ele já foi vencido.
      // Não depende do estado do chefe: o Capitão Vulto escondido num cano não conta como "ativo".
      if (this.boss?.active && this.gateClosed && !this.bossDefeated) {
        this.boss.reset();
        this.armor.reset();
        this.clearBossShields();
        this.clearBossAssist();
        this.clearShieldDrop();
        this.bossHud.visible = false;
        this.setGate(false);
        sfx.playMusic(this.levelMusic);
      }
    }
    // Parede de lava: volta para trás do ponto de renascimento e espera de novo.
    if (this.chase && this.level.lavaChase && this.alivePlayers().length === 0) {
      this.chase.startX = point.x - this.level.lavaChase.gap * TILE_SIZE;
      this.chase.since = 0;
      this.chase.x = this.chase.startX;
      this.chase.wall.setX(this.chase.x);
    }
    sfx.duckMusic(false);
    // Os blocos que trocam voltam ao começo (como estavam ao chegar no checkpoint).
    if (this.alivePlayers().length === 0) this.switchJumps = 0;
    player.setVisible(true);
    player.revive();
    player.respawn(point.x, point.y);
    this.fx.sparkle.explode(16, point.x, point.y);
  }

  /** Guarda as moedas coletadas na carteira da loja (uma vez por fase). */
  private depositCoins(): void {
    if (this.deposited || (this.custom && !findBonus(this.secret)) || this.speedrun || this.devOnly) return;
    this.deposited = true;
    saveManager.depositCoins(this.coinsCollected);
    this.worldStat('coins', this.coinsCollected);
  }

  private gameOver(): void {
    this.finished = true;
    this.depositCoins();
    saveManager.flush();
    sfx.stopMusic();
    sfx.play('gameOver');
    if (this.infinite) {
      this.finishInfinite();
      return;
    }
    if (this.rush) {
      const rush = this.rush;
      this.showPanel(t('level.gameOver'), [t('rush.reached', { n: rush.position + 1, total: rush.order.length })], '', COLORS.red);
      this.time.delayedCall(2500, () => this.fadeTo(() => this.scene.start('BossRush', { result: { cleared: false, reached: rush.position, count: rush.order.length } })));
      return;
    }
    if (this.custom) {
      this.showPanel(t('level.gameOver'), this.secret ? [t('level.noLives')] : [t('level.noLives'), t('level.fixLevel')], '', COLORS.red);
      this.time.delayedCall(2500, () => this.fadeTo(() => this.scene.start(this.customReturn)));
      return;
    }
    const isNewRecord = this.devOnly ? false : saveManager.submitScore(this.run.score);
    this.cameras.main.fadeOut(600, 26, 28, 44);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('GameOver', { victory: false, score: this.run.score, levelIndex: this.levelIndex, isNewRecord, mode: this.mode });
    });
  }

  private showPanel(title: string, lines: string[], footer: string, color: number = COLORS.yellow, stars?: PanelStars): void {
    // Fase vencida: o painel oferece salvar/compartilhar o clipe (a gravação pega o painel abrindo).
    const clip = this.cleared && clipRecorder.active && !this.clipPromise;
    // Vitória: o painel fica até o jogador apertar Continuar (dá tempo de salvar o clipe).
    // Nas parciais do speedrun segue sozinho, para não atrapalhar a corrida.
    const wait = this.cleared && !(this.speedrun && this.speedrun.position + 1 < (categoryFor(this.speedrun.category)?.levels.length ?? 0));
    this.waitContinue = wait;
    if (clip) this.time.delayedCall(2600, () => (this.clipPromise ??= clipRecorder.finish()));
    // O painel vai para o HUD (que não sofre zoom da câmera).
    this.events.emit('panel', { title, lines, footer, color, stars, clip, wait, map: wait && this.mapAfterClear !== null });
  }

  /** Botão Continuar do painel de vitória (ou pulo/Enter): segue para a próxima tela. */
  continueFromPanel(): void {
    if (!this.continueReady || !this.waitContinue) return;
    this.waitContinue = false;
    sfx.play('select');
    this.events.emit('continueGone');
    const next = this.pendingFade;
    this.pendingFade = null;
    if (next && !this.clipBusy) this.fadeTo(next);
    else if (next) this.pendingFade = next;
  }

  /** Botão Mapa do painel de vitória: vai ao mapa, com o Pix andando até a próxima fase. */
  continueToMap(): void {
    if (!this.continueReady || !this.waitContinue || this.mapAfterClear === null) return;
    const from = this.mapAfterClear;
    this.pendingFade = () => this.scene.start('WorldMap', { walkFrom: from });
    this.continueFromPanel();
  }

  /** Botões do painel: salva ou compartilha o clipe; a saída da fase espera terminar. */
  clipAction(kind: 'save' | 'share'): void {
    if (this.clipBusy) return;
    this.clipBusy = true;
    const toast = (text: string): void => {
      const tt = this.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
      tt?.notify?.(t('clip.title'), text, 'star');
    };
    const info = this.getLevelInfo();
    const label = this.custom ? info.name : t('clip.file', { n: this.level.id });
    const feat = this.custom || this.infinite ? t('share.feat.clipCustom', { name: info.name, time: formatTime(this.elapsed) }) : t('share.feat.clip', { n: this.level.id, time: formatTime(this.elapsed) });
    (this.clipPromise ??= clipRecorder.finish())
      .then(async (clip) => {
        if (!clip) {
          toast(t('clip.fail'));
          return;
        }
        if (kind === 'save') {
          saveClip(clip, label);
          toast(t('clip.saved'));
          return;
        }
        const r = await shareClip(clip, label, feat);
        if (r === 'downloaded') toast(t('clip.savedShare'));
      })
      .catch(() => toast(t('clip.fail')))
      .finally(() => {
        this.clipBusy = false;
        const next = this.pendingFade;
        this.pendingFade = null;
        if (next) this.time.delayedCall(500, () => this.fadeTo(next));
      });
  }

  /**
   * Comemoração ao vencer: o Pix dá dois pulinhos (o segundo com cambalhota), solta
   * brilhos, faz pose e entra girando no portal.
   */
  private celebrate(player: Player): void {
    const g = player.gravityDir;
    const body = player.body;
    body.setAllowGravity(false);
    body.setVelocity(0, 0);
    player.setFlipX(this.goal.x < player.x);
    const baseY = player.y;
    const sparkle = (): void => {
      this.fx.confetti.explode(8, player.x, player.y - 6 * g);
      sfx.play('coin');
    };
    this.tweens.chain({
      targets: player,
      tweens: [
        { y: baseY - 14 * g, duration: 170, ease: 'Quad.easeOut', yoyo: true, onStart: sparkle },
        { y: baseY - 26 * g, angle: 360 * (player.flipX ? -1 : 1), duration: 260, ease: 'Quad.easeOut', yoyo: true, onStart: sparkle },
        { scaleX: 1.25, scaleY: 0.8, duration: 90, yoyo: true, angle: 0 },
        { x: this.goal.x, y: this.goal.y, alpha: 0, scale: 0.3, angle: 540, duration: 520, ease: 'Quad.easeIn', delay: 180 },
      ],
    });
  }

  private reachGoal(player: Player): void {
    if (this.finished || player.dead || !this.goal.visible) return;
    this.finished = true;
    this.cleared = true;
    this.depositCoins();
    for (const p of this.players) p.frozen = true;
    sfx.stopMusic();
    sfx.play(this.mode === 'race' ? 'victory' : 'levelClear');
    this.fx.confetti.explode(40, this.goal.x, this.goal.y - 10);
    this.celebrate(player);

    if (this.custom) {
      // Arenas sem moedas (chefes secretos) não mostram a linha de moedas no relatório.
      const lines = [t('level.time', { time: formatTime(this.elapsed) })];
      if (this.parsed.coins.length > 0) lines.push(t('level.coins', { n: this.coinsCollected, total: this.parsed.coins.length }));
      else if (this.boss) lines.push(t('level.bossBeaten', { name: this.boss.displayName }));
      const bonus = findBonus(this.secret);
      if (bonus && !bonusCleared(saveManager.get().storySeen, bonus.id)) {
        // Primeira vitória na fase bônus: prêmio em moedas.
        saveManager.depositCoins(bonus.reward);
        lines.push(t('bonus.reward', { n: bonus.reward }));
      }
      this.showPanel(t('level.clear'), lines, this.secret === VOLCANO_BOSS.id || findBonus(this.secret) ? t('optional.back') : this.secret ? t('secret.back') : t('level.backEditor'));
      if (this.secret) {
        saveManager.markStory(`secret-cleared:${this.secret}`);
        // Skin exclusiva do chefe secreto.
        const reward = [...SECRET_BOSSES, VOLCANO_BOSS].find((s) => s.id === this.secret)?.skin;
        if (reward && !saveManager.get().ownedSkins.includes(reward)) {
          saveManager.grantSkin(reward);
          const toast = this.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
          toast?.notify?.(t('secret.newSkin.title'), t('secret.newSkin', { name: skinName(reward, findSkin(reward).name) }));
        }
        // Bichinho exclusivo do chefe secreto (ex.: Mini Orelha).
        const pet = PETS.find((p) => p.boss === this.secret);
        if (pet && !saveManager.get().ownedPets.includes(pet.id)) {
          saveManager.grantItem('pet', pet.id);
          const toast = this.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
          toast?.notify?.(t('secret.newPet.title'), t('secret.newPet', { name: shopItemName('pet', pet.id, pet.name) }));
        }
      }
      this.time.delayedCall(3000, () => this.fadeTo(() => this.scene.start(this.customReturn)));
      return;
    }
    if (this.speedrun) {
      this.clearSpeedrunLevel(player);
      return;
    }
    if (this.devOnly) {
      // Modo desenvolvedor: só o tempo; nada é salvo e volta para o mapa.
      this.showPanel(t('level.clear'), [t('level.time', { time: formatTime(this.elapsed) })], t('dev.noProgress'));
      this.time.delayedCall(2600, () => this.fadeTo(() => this.scene.start('WorldMap', { world: worldOfLevel(this.levelIndex).id - 1 })));
      return;
    }
    this.recordClearStats();
    this.commitPlayTime();
    saveManager.flush();
    if (this.infinite) {
      this.clearInfiniteRoom();
      return;
    }
    if (this.mode === 'race') {
      const winner = player.index + 1;
      this.showPanel(t('level.winner', { n: winner }), [t('level.time', { time: formatTime(this.elapsed) }), t('level.raceCoins', { a: this.raceCoins[0], b: this.raceCoins[1] })], t('level.goodRace'), winner === 1 ? COLORS.lightGreen : COLORS.cyan);
      this.time.delayedCall(3400, () => this.fadeTo(() => this.scene.start('GameOver', { victory: true, score: 0, levelIndex: this.levelIndex, isNewRecord: false, mode: 'race', winner, winnerTexture: player.texture.key })));
      return;
    }

    const bonus = levelClearBonus({
      seconds: this.elapsed,
      parSeconds: this.level.par,
      coinsCollected: this.coinsCollected,
      coinsTotal: this.parsed.coins.length,
    });
    this.run = addPoints(this.run, bonus.total);
    // Fase perfeita (todas as moedas ou todos os inimigos): +1 vida para continuar.
    const perfect = perfectReward(
      this.run,
      { coinsTotal: this.parsed.coins.length, coinsCollected: this.coinsCollected, enemiesTotal: this.enemiesTotal, enemiesDefeated: this.enemies.filter((e) => e.dead).length },
      this.mode === 'coop' ? 2 : 1,
    );
    this.run = perfect.run;
    if (perfect.kind) {
      // A estrela "Perfeita" do painel já mostra a fase perfeita; a vida ganha vira uma linha dele.
      this.time.delayedCall(450, () => sfx.play('extraLife'));
      const cam = this.cameras.main;
      this.fx.confetti.explode(30, cam.worldView.centerX, cam.worldView.bottom - 50);
    }
    const bestTime = saveManager.levelCleared(this.levelIndex, this.elapsed);
    const isNewRecord = saveManager.submitScore(this.run.score);
    // Estrelas: concluir, perfeita e dentro do tempo-alvo (as que a fase já tinha continuam).
    const starMask = starsFor({
      coinsTotal: this.parsed.coins.length,
      coinsCollected: this.coinsCollected,
      enemiesTotal: this.enemiesTotal,
      enemiesDefeated: this.enemies.filter((e) => e.dead).length,
      deaths: this.deathsThisLevel,
      seconds: this.elapsed,
      parSeconds: this.level.par,
    });
    // Com itens comprados, a estrela de tempo não vem.
    const starGained = saveManager.recordStars(this.levelIndex, starsWithItems(starMask, this.usedItems));
    if (this.hard && saveManager.hardCleared(this.levelIndex)) {
      const toast = this.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
      toast?.notify?.(t('hard.complete.title'), t('hard.complete'), 'star');
    }
    const stars: PanelStars = { mask: starsWithItems(starMask, this.usedItems), best: saveManager.get().stars.levels[this.levelIndex] ?? starMask, gained: starGained, par: this.level.par };
    announceStarRewards(this);

    const next = nextLevelIndex(this.levelIndex, TOTAL_LEVELS);
    const worldClear = next === null || worldOfLevel(next).id !== worldOfLevel(this.levelIndex).id;
    const extra = [bestTime ? t('level.bestTime') : '', isNewRecord ? t('level.newRecord') : ''].filter(Boolean).join('  ');
    // Sozinho e sem trocar de mundo: o painel também oferece ir ao mapa (o Pix anda até a próxima fase).
    this.mapAfterClear = !worldClear && this.mode === 'single' && next !== null ? this.levelIndex : null;
    this.showPanel(
      worldClear ? t('level.worldClear') : t('level.clear'),
      [t('level.bonusClear', { n: bonus.clear }), t('level.bonusTime', { time: formatTime(this.elapsed).padStart(5, ' '), n: bonus.time }), ...(this.parsed.coins.length > 0 ? [t('level.bonusCoins', { n: bonus.coins })] : []), ...(perfect.lifeGained ? [t('level.perfect.line')] : [])],
      extra,
      COLORS.yellow,
      stars,
    );

    this.time.delayedCall(3400, () =>
      this.fadeTo(() => {
        const cutscene = cutsceneAfterLevel(this.levelIndex) ?? (this.levelIndex === STORY_FINAL_LEVEL ? 'world3' : null);
        if (next === null) {
          // Fim do Mundo 4: cena com a pista do planeta secreto; depois a vila (ou a vitória no cooperativo).
          const after =
            this.mode === 'coop'
              ? { scene: 'GameOver', data: { victory: true, score: this.run.score, levelIndex: this.levelIndex, isNewRecord, mode: this.mode } }
              : { scene: 'Hub' };
          this.scene.start('Cutscene', { id: cutscene ?? 'world4', next: after });
        } else if (cutscene) {
          // Fim de mundo: cena de história. No modo solo volta para a vila; no cooperativo segue jogando.
          const after =
            this.mode === 'coop'
              ? { scene: 'Level', data: { levelIndex: next, run: { ...this.run, levelIndex: next }, mode: this.mode } }
              : { scene: 'Hub' };
          this.scene.start('Cutscene', { id: cutscene, next: after });
        } else {
          // Próxima fase do mesmo mundo: tela de carregamento com a trilha do mundo.
          this.scene.start('LevelLoad', { from: this.levelIndex, next: { levelIndex: next, run: { ...this.run, levelIndex: next }, mode: this.mode } } satisfies LevelLoadData);
        }
      }),
    );
  }

  private collectMissionItem(player: Player, sprite: Phaser.Physics.Arcade.Sprite): void {
    if (!sprite.active || player.dead) return;
    const item = sprite.getData('mission') as { item: MissionItem; key: string };
    this.fx.confetti.explode(16, sprite.x, sprite.y);
    this.floatingText(sprite.x, sprite.y - 12, `+1 ${t(`item.${item.item}`)}`, COLORS.cyan);
    sprite.destroy();
    sfx.play('extraLife');
    if (!this.devOnly) saveManager.missionEvent({ type: 'item', item: item.item, key: item.key });
  }

  /** Speedrun: registra o split, guarda o fantasma e segue para a próxima fase da categoria. */
  private clearSpeedrunLevel(player: Player): void {
    const sr = this.speedrun!;
    const category = categoryFor(sr.category)!;
    const segments = [...sr.segments, this.elapsed];
    const total = segments.reduce((a, b) => a + b, 0);
    const newGhost = this.recorder ? ghostStore.offer(this.levelIndex, this.recorder.finish(this.elapsed, player.x, player.y, 0, player.flipX)) : false;
    const delta = splitDelta(saveManager.get().speedrun[sr.category], sr.position, total);
    const deltaText = delta === null ? t('speedrun.firstRun') : `${delta <= 0 ? '-' : '+'}${formatTimePrecise(Math.abs(delta))}`;
    const last = sr.position + 1 >= category.levels.length;
    const isPb = last ? saveManager.speedrunFinish(sr.category, segments) : false;
    this.showPanel(
      last ? (isPb ? t('speedrun.newPb') : t('speedrun.finished')) : t('speedrun.split'),
      [t('speedrun.level', { time: formatTimePrecise(this.elapsed) }), t('speedrun.total', { time: formatTimePrecise(total) }), t('speedrun.delta', { delta: deltaText })],
      newGhost ? t('speedrun.newGhost') : '',
      delta !== null && delta <= 0 ? COLORS.lightGreen : COLORS.yellow,
    );
    this.time.delayedCall(last ? 3000 : 1800, () =>
      this.fadeTo(() => {
        if (last) this.scene.start('Speedrun', { result: { category: sr.category, total, isPb } });
        else this.scene.restart({ levelIndex: category.levels[sr.position + 1], mode: 'single', speedrun: { ...sr, position: sr.position + 1, segments } } satisfies LevelSceneData);
      }),
    );
  }

  /** Sala do Infinito concluída: bônus e escolha de power-up para a próxima. */
  private clearInfiniteRoom(): void {
    const inf = this.infinite!;
    const bonus = levelClearBonus({ seconds: this.elapsed, parSeconds: this.level.par, coinsCollected: this.coinsCollected, coinsTotal: this.parsed.coins.length });
    const roomBonus = 200 + inf.room * 100;
    this.run = addPoints(this.run, bonus.time + bonus.coins + roomBonus);
    saveManager.stat('levelsCleared');
    if (inf.daily) {
      this.finishDaily();
      return;
    }
    this.showPanel(t('infinite.roomClear', { n: inf.room + 1 }), [t('infinite.bonus', { points: roomBonus + bonus.time + bonus.coins }), t('infinite.seed', { seed: inf.seed })], t('infinite.next'));
    this.time.delayedCall(2600, () =>
      this.fadeTo(() => this.scene.start('PowerUp', { seed: inf.seed, room: inf.room + 1, run: this.run })),
    );
  }

  /** Fim da corrida do Infinito (vidas acabaram ou o jogador saiu). */
  private finishInfinite(goToResult = true): void {
    const inf = this.infinite!;
    const entry = { seed: inf.seed, rooms: inf.room, score: this.run.score, date: todayString() };
    if (inf.daily) {
      this.finishDaily(false);
      return;
    }
    const rank = saveManager.recordInfinite(entry);
    if (!goToResult) return;
    this.cameras.main.fadeOut(600, 26, 28, 44);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('GameOver', { victory: false, score: this.run.score, levelIndex: 0, isNewRecord: rank === 0, mode: 'single', infinite: { ...entry, rank } });
    });
  }

  /** Desafio diário: registra o tempo (se concluiu) e mostra o placar do dia. */
  private finishDaily(cleared = true): void {
    const date = this.infinite!.daily!;
    const rank = cleared ? saveManager.dailyResult(date, this.elapsed, this.coinsCollected) : -1;
    if (cleared) this.showPanel(t('daily.done'), [t('daily.time', { time: formatTimePrecise(this.elapsed) }), t('daily.coins', { n: this.coinsCollected })], rank >= 0 ? t('daily.rank', { n: rank + 1 }) : '');
    this.time.delayedCall(cleared ? 2800 : 1200, () =>
      this.fadeTo(() => this.scene.start('Daily', { result: { cleared, time: this.elapsed, rank } })),
    );
  }

  private recordClearStats(): void {
    if (this.custom || this.infinite || this.speedrun) return;
    if (this.mode === 'race') {
      saveManager.stat('raceFinishes');
      return;
    }
    saveManager.missionEvent({ type: 'levelClear', level: this.levelIndex, seconds: this.elapsed, deaths: this.deathsThisLevel });
    saveManager.stat('levelsCleared');
    this.worldStat('clears');
    if (this.parsed.coins.length > 0 && this.coinsCollected >= this.parsed.coins.length) saveManager.stat('perfectLevels');
    if (this.deathsThisLevel === 0) saveManager.stat('flawlessLevels');
    if (this.elapsed <= this.level.par / 2) saveManager.stat('fastClears');
    if (this.mode === 'coop') saveManager.stat('coopClears');
    if (nextLevelIndex(this.levelIndex, TOTAL_LEVELS) === null) saveManager.stat('gameCompleted');
  }

  private fadeTo(next: () => void): void {
    // Salvando/compartilhando o clipe, ou esperando o Continuar: sai da fase depois.
    if (this.clipBusy || this.waitContinue) {
      this.pendingFade = next;
      if (this.waitContinue && !this.continueReady) {
        this.continueReady = true;
        this.events.emit('continueReady');
      }
      return;
    }
    this.cameras.main.fadeOut(400, 26, 28, 44);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, next);
  }

  // -------------------------------------------------------------------------
  // Pausa e API para o HUD/pausa
  // -------------------------------------------------------------------------

  private autoPause(): void {
    if (this.scene.isActive()) this.openPause();
  }

  openPause(): void {
    if (this.finished || this.alivePlayers().length === 0 || !this.scene.isActive()) return;
    sfx.play('pause');
    this.commitPlayTime();
    saveManager.flush();
    this.inputs.reset();
    this.scene.pause();
    clipRecorder.pause();
    sfx.setMusicMuffled(true);
    this.scene.launch('Pause', { levelIndex: this.levelIndex });
    this.scene.bringToTop('Pause');
  }

  /** Reinicia a fase atual com o estado da partida do início da fase. */
  restartLevel(): void {
    this.depositCoins();
    this.scene.restart({
      levelIndex: this.levelIndex,
      run: this.runAtStart,
      mode: this.mode,
      custom: this.custom ?? undefined,
      secret: this.secret ?? undefined,
      infinite: this.infinite ?? undefined,
      speedrun: this.speedrun ?? undefined,
      rush: this.rush ?? undefined,
    } satisfies LevelSceneData);
  }

  /**
   * Música da fase: as oficiais tocam a trilha do seu mundo (uma por mundo); fases do editor,
   * do Infinito e do desafio diário usam a música do tema visual.
   */
  private get levelMusic(): string {
    const official = !this.custom && !this.infinite && LEVELS[this.levelIndex] === this.level;
    return official ? worldSongKey(this.level.world) : this.level.theme.key;
  }

  /** Música da luta: cada chefe tem a sua; os chefes do planeta secreto usam a dos guardiões. */
  private get bossMusic(): string {
    if (this.level.boss === 'colossus') return 'boss5';
    if (this.level.boss === 'tree') return 'boss6';
    if (this.level.boss === 'titan') return 'boss7';
    if (this.level.boss === 'scarab') return 'boss8';
    if (this.level.boss === 'baron') return 'boss9';
    if (this.level.boss === 'pudding') return 'boss10';
    if (this.level.boss === 'sentinel') return 'boss11';
    if (this.level.boss === 'orelha') return 'bossOrelha';
    if (this.level.boss === 'vulto') return 'bossVulto';
    if (this.level.boss === 'reflexo') return 'bossReflexo';
    if (this.level.boss === 'magma') return 'bossSecret';
    if (this.secret) return 'bossSecret';
    return this.level.boss === 'eclipse' ? 'boss3' : this.level.boss === 'storm' ? 'boss2' : 'boss1';
  }

  /** Para onde vai uma fase avulsa ao terminar: o planeta secreto ou o editor. */
  private get customReturn(): string {
    if (this.secret === VOLCANO_BOSS.id || findBonus(this.secret)) return 'WorldMap';
    return this.secret ? 'SecretPlanet' : 'Editor';
  }

  /** A pausa pode voltar ao mapa dos mundos (fases da aventura, solo ou cooperativo). */
  canQuitToMap(): boolean {
    return !this.custom && !this.infinite && !this.speedrun && !this.rush && this.mode !== 'race';
  }

  /** Sai para o mapa, no mundo desta fase, registrando a pontuação alcançada. */
  quitToMap(): void {
    this.depositCoins();
    saveManager.submitScore(this.run.score);
    saveManager.flush();
    sfx.stopMusic();
    this.scene.start('WorldMap', { world: worldOfLevel(this.levelIndex).id - 1 });
  }

  /** Sai para o menu, registrando a pontuação alcançada. */
  quitToMenu(): void {
    this.depositCoins();
    saveManager.flush();
    sfx.stopMusic();
    if (this.custom) {
      this.scene.start(this.customReturn);
      return;
    }
    if (this.infinite) {
      this.finishInfinite(false);
      this.scene.start('Menu');
      return;
    }
    if (this.speedrun) {
      saveManager.speedrunSegments(this.speedrun.category, this.speedrun.segments);
      this.scene.start('Speedrun');
      return;
    }
    if (this.rush) {
      this.scene.start('BossRush');
      return;
    }
    if (this.mode !== 'race') saveManager.submitScore(this.run.score);
    this.scene.start('Menu');
  }

  getHudState(): HudState {
    const width = this.parsed.width * TILE_SIZE;
    return {
      mode: this.mode,
      levelNumber: this.level.id,
      levelName: levelName(this.level),
      lives: livesOf(this.run, 0),
      lives2: this.mode === 'coop' ? livesOf(this.run, 1) : null,
      score: this.run.score,
      coins: this.coinsCollected,
      coinsTotal: this.parsed.coins.length,
      time: this.elapsed,
      bossHp: this.bossHud.hp,
      bossMax: this.bossHud.max,
      bossVisible: this.bossHud.visible,
      bossName: this.bossHud.name,
      raceProgress: this.mode === 'race' ? this.players.map((p) => Phaser.Math.Clamp(p.x / width, 0, 1)) : NO_NUMBERS,
      raceCoins: this.mode === 'race' ? this.raceCoins : NO_NUMBERS,
      speedrun: this.speedrun ? this.speedrunHud() : null,
    };
  }

  private speedrunHud(): { total: number; delta: number | null } {
    const sr = this.speedrun!;
    const total = sr.segments.reduce((a, b) => a + b, 0) + this.elapsed;
    const pb = saveManager.get().speedrun[sr.category];
    // Compara com o split do recorde no mesmo ponto (só depois de passar dele).
    const ref = pb?.splits[sr.position];
    return { total, delta: ref !== undefined && total > ref ? total - ref : null };
  }

  /** Textura de cada jogador (o HUD usa nos marcadores da corrida). */
  playerTextures(): string[] {
    return this.players.map((p) => p.texture.key);
  }

  getLevelInfo(): { number: number; name: string; subtitle: string; mode: GameMode; custom: boolean; label: string; powerup: PowerUpId | null; hard: boolean; items: PreItemId[] } {
    const inf = this.infinite;
    const label = this.rush ? t('rush.label', { n: this.rush.position + 1, total: this.rush.order.length }) : this.speedrun ? 'SPEEDRUN' : this.secret === VOLCANO_BOSS.id ? t('hud.optional') : findBonus(this.secret) ? t('hud.bonus') : this.secret ? t('hud.secret') : this.custom ? t('hud.test') : inf ? (inf.daily ? t('daily.label') : t('infinite.label', { n: inf.room + 1 })) : t('hud.level', { n: this.level.id });
    return {
      number: this.level.id,
      name: inf ? (inf.daily ? t('daily.title') : t('infinite.title')) : levelName(this.level),
      subtitle: inf ? t('infinite.seed', { seed: inf.seed }) : levelSubtitle(this.level),
      mode: this.mode,
      // Arenas secretas mostram "CHEFE SECRETO" em vez de "FASE CRIADA".
      custom: this.custom !== null && !this.secret,
      label,
      powerup: inf?.powerup ?? null,
      hard: this.hard,
      items: this.items,
    };
  }
}
