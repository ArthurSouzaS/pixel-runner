import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { gamepads } from '../input/gamepad';
import { type PadStatus, padStatus } from '../logic/padStatus';
import { PixelButton, addBackButton, drawPanel } from '../ui/Button';
import { pixelText } from '../ui/text';
import { createMenuBackdrop } from './menuBackdrop';

interface GamepadData {
  back?: string;
}

/** Nomes dos botões no layout padrão (índices da Gamepad API). */
/** Botões A B X Y: índice, deslocamento e cor clássica. */
const FACE: [number, number, number, number][] = [[0, 0, 9, 0x38b764], [1, 9, 0, 0xb13e53], [2, -9, 0, 0x3b5dc9], [3, 0, -9, 0xffcd75]];

const BUTTON_NAMES: Record<number, string> = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'Select', 9: 'Start', 10: 'L3', 11: 'R3', 12: '↑', 13: '↓', 14: '←', 15: '→' };

/** Quanto tempo segurar B (ou Start) para sair, já que na tela de teste os botões não navegam. */
const HOLD_TO_EXIT = 1000;

/**
 * Conexão do controle: mostra se o navegador lê controles, espera a conexão (com passo a passo),
 * avisa quando conecta, desconecta ou falha, lista os controles (Jogador 1/2) e testa ao vivo
 * cada botão e o analógico num controle desenhado, além de testar a vibração.
 */
export class GamepadScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private back = 'Options';
  private pad!: Phaser.GameObjects.Graphics;
  private padBox!: Phaser.GameObjects.Container;
  private padLabels: Phaser.GameObjects.Text[] = [];
  private stage!: Phaser.GameObjects.Graphics;
  private waves!: Phaser.GameObjects.Graphics;
  private floatTween: Phaser.Tweens.Tween | null = null;
  private badge!: Phaser.GameObjects.Graphics;
  private badgeX = 0;
  private status!: Phaser.GameObjects.Text;
  private detail!: Phaser.GameObjects.Text;
  private chips!: Phaser.GameObjects.Container;
  private chipsKey = '';
  private slotBox!: Phaser.GameObjects.Container;
  private slotGfx!: Phaser.GameObjects.Graphics;
  private slotTexts: { label: Phaser.GameObjects.Text; name: Phaser.GameObjects.Text }[] = [];
  private slotsKey = '';
  private holdBar!: Phaser.GameObjects.Rectangle;
  private rumbleBtn!: PixelButton;
  private openedAt = 0;
  private lastConnectAt = -Infinity;
  private lastDisconnectAt = -Infinity;
  private holdMs = 0;
  private lastStatus: PadStatus | null = null;
  private active = false;
  private readonly onConnect = (): void => {
    this.lastConnectAt = this.time.now;
    sfx.play('confirm');
  };
  private readonly onDisconnect = (): void => {
    this.lastDisconnectAt = this.time.now;
    sfx.play('hurt');
  };

  constructor() {
    super('Gamepad');
  }

  create(data: GamepadData = {}): void {
    this.back = data.back ?? 'Options';
    this.tick = createMenuBackdrop(this, 0);
    this.openedAt = this.time.now;
    this.lastConnectAt = this.lastDisconnectAt = -Infinity;
    this.holdMs = 0;
    this.lastStatus = null;
    this.active = false;
    this.chipsKey = this.slotsKey = '';
    this.padLabels = [];
    this.slotTexts = [];
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.65).setOrigin(0);
    const cx = GAME_WIDTH / 2;
    pixelText(this, cx, 18, t('padscreen.title'), { size: 14, color: COLORS.yellow }).setOrigin(0.5);

    // Controle desenhado (à esquerda) e painel de estado (à direita), centrados na tela.
    const left = cx - 226;
    const panels = this.add.graphics();
    for (const [x, w, title] of [[left, 196, t('padscreen.testTitle')], [left + 204, 248, t('padscreen.statusTitle')]] as const) {
      // Sombra, moldura amarela e faixa de título no mesmo estilo dos outros painéis.
      panels.fillStyle(0x000000, 0.35).fillRect(x + 2, 38, w, 150);
      drawPanel(panels, x, 36, w, 150, COLORS.ink, 0.92, COLORS.yellow, 2);
      panels.fillStyle(0x333c57).fillRect(x + 2, 38, w - 4, 14);
      panels.fillStyle(COLORS.yellow, 0.35).fillRect(x + 2, 52, w - 4, 1);
      pixelText(this, x + w / 2, 45, title, { size: 8, color: COLORS.gray }).setOrigin(0.5);
    }
    // Palco do controle: grade de pontos e um holofote no chão (no lugar do disco que cortava o painel).
    this.stage = this.add.graphics();
    this.drawStage(left);
    this.waves = this.add.graphics();
    this.padBox = this.add.container(left + 98, 106);
    this.pad = this.add.graphics();
    this.padBox.add(this.pad);
    // Letras dos botões (criadas uma vez; o desenho embaixo é refeito a cada quadro).
    const label = (x: number, y: number, text: string, color: number = COLORS.ink): void => {
      const txt = pixelText(this, x, y, text, { size: 8, color, strokeThickness: 0 }).setOrigin(0.5).setScale(0.75);
      this.padLabels.push(txt);
      this.padBox.add(txt);
    };
    for (const [i, ox, oy] of FACE) label(46 + ox, -8 + oy, BUTTON_NAMES[i]);
    label(-45, -44, 'LT', COLORS.white);
    label(45, -44, 'RT', COLORS.white);
    // Flutua devagar enquanto não há controle.
    this.floatTween = this.tweens.add({ targets: this.padBox, y: 102, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.chips = this.add.container(left + 98, 174);

    // Estado: selo + título, vagas dos jogadores (com controle) ou passo a passo (sem).
    this.badge = this.add.graphics();
    this.badgeX = left + 222;
    this.status = pixelText(this, left + 236, 66, '', { size: 8, wrap: 206 }).setOrigin(0, 0.5);
    this.detail = pixelText(this, left + 216, 82, '', { size: 8, wrap: 226 }).setLineSpacing(4);
    this.slotBox = this.add.container(left + 212, 78);
    this.slotGfx = this.add.graphics();
    this.slotBox.add(this.slotGfx);
    for (let i = 0; i < 2; i++) {
      const y = i * 30;
      const lbl = pixelText(this, 30, y + 8, t('padscreen.player', { n: i + 1 }), { size: 8, strokeThickness: 0, color: COLORS.yellow }).setOrigin(0, 0.5).setScale(0.75);
      const name = pixelText(this, 30, y + 18, '', { size: 8, strokeThickness: 2 }).setOrigin(0, 0.5);
      this.slotBox.add([lbl, name]);
      this.slotTexts.push({ label: lbl, name });
    }
    this.slotBox.setVisible(false);

    // Botões de baixo.
    addBackButton(this, () => this.leave());
    this.rumbleBtn = new PixelButton(this, cx - 56, 208, t('padscreen.rumble'), () => {
      gamepads.rumble(0.8, 400);
      sfx.play('clank');
      this.tweens.add({ targets: this.padBox, x: { from: this.padBox.x - 2, to: this.padBox.x }, duration: 40, repeat: 5, yoyo: true });
    }, { variant: 'accent', minWidth: 96 });
    new PixelButton(this, cx + 56, 208, t('padscreen.remap'), () => this.scene.start('Remap'), { minWidth: 96 });
    pixelText(this, cx, GAME_HEIGHT - 26, t('padscreen.hint'), { size: 8, color: COLORS.gray, align: 'center' }).setOrigin(0.5);
    // Barra de "segure para sair": trilho visível e enchimento amarelo.
    const track = this.add.graphics();
    drawPanel(track, cx - 62, GAME_HEIGHT - 15, 124, 6, 0x262b44, 1, 0x566c86, 1);
    this.holdBar = this.add.rectangle(cx - 61, GAME_HEIGHT - 12, 122, 4, COLORS.yellow).setOrigin(0, 0.5).setScale(0, 1);

    gamepads.testMode = true;
    window.addEventListener('gamepadconnected', this.onConnect);
    window.addEventListener('gamepaddisconnected', this.onDisconnect);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gamepads.testMode = false;
      window.removeEventListener('gamepadconnected', this.onConnect);
      window.removeEventListener('gamepaddisconnected', this.onDisconnect);
    });
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
  }

  update(_time: number, delta: number): void {
    this.tick();
    const supported = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';
    const list = supported ? [...navigator.getGamepads()].filter((gp): gp is Gamepad => !!gp && gp.connected) : [];
    const now = this.time.now;
    const st = padStatus({
      supported,
      connected: list.length,
      sinceOpen: now - this.openedAt,
      sinceConnectEvent: now - this.lastConnectAt,
      sinceDisconnect: now - this.lastDisconnectAt,
      standard: list.every((gp) => gp.mapping === 'standard'),
    });
    if (st !== this.lastStatus) this.showStatus(st, list);
    else if (this.active) this.listPads(list, st);
    this.rumbleBtn.setEnabled(list.length > 0);

    const gp = list[0];
    this.drawPad(gp);
    this.drawWaves(now);
    // Segurar B ou Start sai da tela (os botões não navegam aqui, para dar para testar todos).
    const holding = list.some((p) => p.buttons[1]?.pressed || p.buttons[9]?.pressed);
    this.holdMs = holding ? this.holdMs + delta : 0;
    this.holdBar.setScale(Math.min(1, this.holdMs / HOLD_TO_EXIT), 1);
    if (this.holdMs >= HOLD_TO_EXIT) this.leave();
  }

  private showStatus(st: PadStatus, list: Gamepad[]): void {
    this.lastStatus = st;
    const color = { unsupported: COLORS.red, waiting: COLORS.yellow, help: COLORS.orange, failed: COLORS.red, disconnected: COLORS.red, connected: COLORS.lightGreen, nonstandard: COLORS.orange }[st];
    this.status.setText(t(`padscreen.status.${st}`)).setColor(hex(color));
    this.drawBadge(st, color);
    this.tweens.add({ targets: [this.status, this.badge], alpha: { from: 0, to: 1 }, duration: 200 });
    const on = st === 'connected' || st === 'nonstandard';
    const wasOn = this.active;
    this.active = on;
    // Conectado: para de flutuar e "pousa" com um anel verde; sem controle volta a flutuar apagado.
    if (on) {
      this.floatTween?.pause();
      this.tweens.add({ targets: this.padBox, y: 106, scale: { from: 1.08, to: 1 }, duration: 250, ease: 'Back.easeOut' });
      if (!wasOn) this.burst();
    } else {
      this.floatTween?.resume();
    }
    for (const l of this.padLabels) l.setAlpha(on ? 1 : 0.6);
    this.drawStage(this.padBox.x - 98);
    this.slotBox.setVisible(on);
    if (on) {
      this.slotsKey = '';
      this.listPads(list, st);
      if (!wasOn) this.tweens.add({ targets: this.slotBox, x: { from: this.slotBox.x + 12, to: this.slotBox.x }, alpha: { from: 0, to: 1 }, duration: 220, ease: 'Quad.easeOut' });
    } else {
      this.detail.setPosition(this.detail.x, 82).setText(t(`padscreen.detail.${st}`)).setColor(hex(COLORS.white));
      this.fitDetail();
    }
  }

  /** O texto nunca passa da borda do painel: aperta o espaço entre linhas se precisar. */
  private fitDetail(): void {
    for (const gap of [4, 2, 0]) {
      this.detail.setLineSpacing(gap);
      if (this.detail.getBounds().bottom <= 180) return;
    }
  }

  /** Vagas de Jogador 1 e 2: nome do controle (verde) ou "Livre" (tracejado). */
  private listPads(list: Gamepad[], st: PadStatus): void {
    const names = [0, 1].map((i) => (list[i] ? shortName(list[i].id) : ''));
    const key = `${names.join('|')}|${st}`;
    if (key === this.slotsKey) return;
    this.slotsKey = key;
    const g = this.slotGfx.clear();
    const w = 232;
    names.forEach((name, i) => {
      const y = i * 30;
      const used = name !== '';
      const tone = st === 'nonstandard' ? COLORS.orange : COLORS.lightGreen;
      g.fillStyle(used ? 0x1d3a3a : 0x1f2236).fillRect(0, y, w, 26);
      if (used) {
        g.fillStyle(tone).fillRect(0, y, w, 1).fillRect(0, y + 25, w, 1).fillRect(0, y, 1, 26).fillRect(w - 1, y, 1, 26);
        g.fillStyle(tone).fillRect(1, y + 1, 3, 24);
      } else {
        g.fillStyle(0x566c86);
        for (let x = 0; x < w; x += 6) g.fillRect(x, y, 3, 1).fillRect(x, y + 25, 3, 1);
        for (let yy = y; yy < y + 26; yy += 6) g.fillRect(0, yy, 1, 3).fillRect(w - 1, yy, 1, 3);
      }
      // Mini controle.
      const ix = 15;
      const iy = y + 13;
      const body = used ? 0x94b0c2 : 0x333c57;
      g.fillStyle(COLORS.ink).fillRoundedRect(ix - 9, iy - 5, 18, 10, 3);
      g.fillStyle(body).fillRoundedRect(ix - 8, iy - 4, 16, 8, 2);
      g.fillStyle(used ? COLORS.ink : 0x262b44).fillRect(ix - 6, iy - 1, 4, 2).fillRect(ix - 5, iy - 2, 2, 4);
      g.fillStyle(used ? COLORS.red : 0x262b44).fillRect(ix + 3, iy - 2, 2, 2);
      g.fillStyle(used ? 0x38b764 : 0x262b44).fillRect(ix + 5, iy, 2, 2);
      const tx = this.slotTexts[i];
      tx.label.setColor(hex(used ? COLORS.yellow : COLORS.gray));
      tx.name.setText(used ? name : t('padscreen.slotFree')).setColor(hex(used ? COLORS.white : 0x566c86));
    });
    this.detail.setPosition(this.detail.x, 140).setText(t(st === 'nonstandard' ? 'padscreen.detail.nonstandard' : 'padscreen.detail.connected')).setColor(hex(COLORS.cyan));
    this.fitDetail();
  }

  /** Grade de pontos e holofote no chão do painel do controle (acende verde quando conecta). */
  private drawStage(left: number): void {
    const g = this.stage.clear();
    const on = this.active;
    g.fillStyle(0x333c57, 0.6);
    for (let y = 60; y < 182; y += 8) for (let x = left + 8; x < left + 190; x += 8) g.fillRect(x, y, 1, 1);
    const tone = on ? COLORS.lightGreen : COLORS.yellow;
    g.fillStyle(tone, on ? 0.16 : 0.07).fillEllipse(left + 98, 160, 170, 18);
    g.fillStyle(tone, on ? 0.12 : 0.05).fillEllipse(left + 98, 160, 120, 11);
  }

  /** Ondas de sinal sobre o controle enquanto espera a conexão. */
  private drawWaves(now: number): void {
    const g = this.waves.clear();
    if (this.active) return;
    const x = this.padBox.x;
    const y = this.padBox.y - 38;
    for (let k = 0; k < 3; k++) {
      const phase = (now / 450 - k * 0.6) % 3;
      const a = phase < 1 ? phase : phase < 1.6 ? 1 : 0;
      if (a <= 0) continue;
      g.lineStyle(2, COLORS.yellow, 0.25 + 0.6 * a);
      g.beginPath();
      g.arc(x, y, 5 + k * 5, Phaser.Math.DegToRad(225), Phaser.Math.DegToRad(315));
      g.strokePath();
    }
  }

  /** Anel verde que sai do controle quando ele conecta. */
  private burst(): void {
    const ring = this.add.circle(this.padBox.x, this.padBox.y, 30).setStrokeStyle(3, COLORS.lightGreen).setFillStyle(COLORS.lightGreen, 0.15);
    this.tweens.add({ targets: ring, scale: 2.6, alpha: 0, duration: 500, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    this.cameras.main.flash(120, 56, 183, 100, false);
  }

  /** Selo do estado: check verde, reticências amarelas, "!" laranja ou X vermelho. */
  private drawBadge(st: PadStatus, color: number): void {
    const g = this.badge.clear();
    const x = this.badgeX;
    const y = 66;
    g.fillStyle(COLORS.ink).fillCircle(x, y, 9);
    g.fillStyle(color).fillCircle(x, y, 8);
    g.fillStyle(0xffffff, 0.35).fillRect(x - 4, y - 6, 4, 1);
    g.fillStyle(COLORS.ink);
    if (st === 'connected') {
      // Check
      g.fillRect(x - 5, y, 2, 2).fillRect(x - 3, y + 2, 2, 2).fillRect(x - 1, y, 2, 2).fillRect(x + 1, y - 2, 2, 2).fillRect(x + 3, y - 4, 2, 2);
    } else if (st === 'waiting') {
      g.fillRect(x - 5, y - 1, 2, 2).fillRect(x - 1, y - 1, 2, 2).fillRect(x + 3, y - 1, 2, 2);
    } else if (st === 'help' || st === 'nonstandard') {
      g.fillRect(x - 1, y - 5, 2, 6).fillRect(x - 1, y + 3, 2, 2);
    } else {
      for (let k = -4; k <= 3; k++) g.fillRect(x + k, y + k, 2, 2).fillRect(x - k - 1, y + k, 2, 2);
    }
  }

  /**
   * Controle desenhado com volume (luz em cima, sombra embaixo); cada botão acende quando apertado.
   * Sem controle ele fica em tons apagados (sem transparência, que mostrava as peças umas por cima das outras).
   */
  private drawPad(gp: Gamepad | undefined): void {
    const g = this.pad.clear();
    const on = (i: number): boolean => !!gp?.buttons[i]?.pressed;
    const lit = (i: number, base: number): number => (on(i) ? COLORS.yellow : base);
    const INK = COLORS.ink;
    const dim = !this.active;
    const P = dim
      ? { dark: 0x262b44, mid: 0x333c57, body: 0x3b4a66, light: 0x4a5a78, shine: 0x56688a }
      : { dark: 0x333c57, mid: 0x566c86, body: 0x94b0c2, light: 0xc2d3df, shine: 0xc2d3df };
    // Gatilhos (LT/RT) e ombros (LB/RB).
    for (const [sx, trig, bump] of [[-1, 6, 4], [1, 7, 5]] as const) {
      g.fillStyle(INK).fillRoundedRect(sx * 45 - 15, -50, 30, 12, 4);
      g.fillStyle(lit(trig, P.dark)).fillRoundedRect(sx * 45 - 14, -49, 28, 10, 3);
      g.fillStyle(INK).fillRect(sx * 44 - 18, -38, 36, 9);
      g.fillStyle(lit(bump, P.mid)).fillRect(sx * 44 - 17, -37, 34, 7);
      g.fillStyle(0xf4f4f4, dim ? 0.1 : 0.25).fillRect(sx * 44 - 16, -37, 32, 1);
    }
    // Corpo com as duas alças: contorno, face, luz em cima e sombra embaixo.
    g.fillStyle(INK).fillRoundedRect(-74, -32, 148, 56, 15).fillCircle(-50, 26, 23).fillCircle(50, 26, 23);
    g.fillStyle(P.mid).fillRoundedRect(-72, -30, 144, 52, 13).fillCircle(-50, 26, 21).fillCircle(50, 26, 21);
    g.fillStyle(P.body).fillRoundedRect(-72, -30, 144, 46, 13).fillCircle(-50, 22, 19).fillCircle(50, 22, 19);
    g.fillStyle(P.shine).fillRect(-58, -29, 116, 2);
    // Direcional.
    const dx = -46;
    const dy = -8;
    g.fillStyle(P.mid).fillCircle(dx, dy, 15);
    g.fillStyle(INK).fillRect(dx - 5, dy - 14, 10, 28).fillRect(dx - 14, dy - 5, 28, 10);
    g.fillStyle(P.dark).fillRect(dx - 4, dy - 13, 8, 26).fillRect(dx - 13, dy - 4, 26, 8);
    g.fillStyle(COLORS.yellow);
    if (on(12)) g.fillRect(dx - 3, dy - 12, 6, 8);
    if (on(13)) g.fillRect(dx - 3, dy + 4, 6, 8);
    if (on(14)) g.fillRect(dx - 12, dy - 3, 8, 6);
    if (on(15)) g.fillRect(dx + 4, dy - 3, 8, 6);
    // A B X Y com as cores clássicas; apertado fica branco e "afunda".
    const bx = 46;
    const by = -8;
    g.fillStyle(P.mid).fillCircle(bx, by, 17);
    for (const [i, ox, oy, c] of FACE) {
      const down = on(i) ? 1 : 0;
      g.fillStyle(INK).fillCircle(bx + ox, by + oy + 1, 6);
      g.fillStyle(on(i) ? COLORS.white : dim ? Phaser.Display.Color.ValueToColor(c).darken(45).color : c).fillCircle(bx + ox, by + oy + down, 5);
      if (!on(i)) g.fillStyle(0xf4f4f4, dim ? 0.15 : 0.45).fillRect(bx + ox - 2, by + oy - 3, 2, 1);
      if (on(i)) {
        g.lineStyle(1, COLORS.yellow, 0.9).strokeCircle(bx + ox, by + oy + down, 7);
      }
    }
    // Select / Start e o botão central (luz verde com controle; amarela piscando esperando).
    g.fillStyle(INK).fillRoundedRect(-17, -16, 12, 6, 2).fillRoundedRect(5, -16, 12, 6, 2);
    g.fillStyle(lit(8, P.dark)).fillRoundedRect(-16, -15, 10, 4, 2);
    g.fillStyle(lit(9, P.dark)).fillRoundedRect(6, -15, 10, 4, 2);
    g.fillStyle(INK).fillCircle(0, -24, 5);
    const blink = Math.floor(this.time.now / 500) % 2 === 0;
    g.fillStyle(gp ? COLORS.lightGreen : blink ? 0x8a7a3a : P.dark).fillCircle(0, -24, 4);
    if (gp) g.fillStyle(COLORS.lightGreen, 0.25).fillCircle(0, -24, 7);
    // Analógicos: a bolinha acompanha o eixo.
    for (const [sx, ax, press] of [[-22, 0, 10], [22, 2, 11]] as const) {
      const ox = (gp?.axes[ax] ?? 0) * 5;
      const oy = (gp?.axes[ax + 1] ?? 0) * 5;
      g.fillStyle(INK).fillCircle(sx, 12, 11);
      g.fillStyle(P.dark).fillCircle(sx, 12, 10);
      if (Math.hypot(ox, oy) > 1) g.fillStyle(COLORS.yellow, 0.35).fillCircle(sx, 12, 9);
      g.fillStyle(INK).fillCircle(sx + ox, 12 + oy + 1, 7);
      g.fillStyle(lit(press, P.mid)).fillCircle(sx + ox, 12 + oy, 6);
      g.fillStyle(0xf4f4f4, dim ? 0.1 : 0.3).fillRect(sx + ox - 3, 12 + oy - 4, 3, 1);
    }
    this.drawChips(gp);
  }

  /** Botões apertados como teclinhas embaixo do controle (ou o convite "aperte os botões"). */
  private drawChips(gp: Gamepad | undefined): void {
    const names = gp ? gp.buttons.map((b, i) => (b.pressed ? (BUTTON_NAMES[i] ?? `#${i}`) : null)).filter((n): n is string => !!n) : [];
    const key = gp ? names.join(' ') || '-' : '';
    if (key === this.chipsKey) return;
    this.chipsKey = key;
    this.chips.removeAll(true);
    if (!gp) return;
    if (names.length === 0) {
      this.chips.add(pixelText(this, 0, 0, t('padscreen.press'), { size: 8, color: COLORS.gray, align: 'center' }).setOrigin(0.5));
      return;
    }
    const shown = names.slice(0, 6);
    const widths = shown.map((n) => Math.max(14, n.length * 6 + 8));
    let x = -(widths.reduce((a, b) => a + b, 0) + (shown.length - 1) * 3) / 2;
    shown.forEach((n, i) => {
      const w = widths[i];
      const g = this.add.graphics();
      g.fillStyle(COLORS.ink).fillRoundedRect(x, -7, w, 14, 3);
      g.fillStyle(0x8a6a2a).fillRoundedRect(x + 1, -5, w - 2, 11, 2);
      g.fillStyle(COLORS.yellow).fillRoundedRect(x + 1, -6, w - 2, 10, 2);
      const txt = pixelText(this, x + w / 2, -1, n, { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5).setScale(0.75);
      this.chips.add([g, txt]);
      x += w + 3;
    });
    this.tweens.add({ targets: this.chips, scale: { from: 1.15, to: 1 }, duration: 120, ease: 'Quad.easeOut' });
  }

  private leave(): void {
    gamepads.testMode = false;
    this.scene.start(this.back);
  }
}

/** Nome do controle sem o sufixo técnico (fabricante/produto). */
function shortName(id: string): string {
  const name = id.replace(/\s*\(.*\)\s*$/, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || id;
  return name.length > 24 ? `${name.slice(0, 23)}…` : name;
}
