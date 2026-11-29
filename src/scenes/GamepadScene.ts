import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { gamepads } from '../input/gamepad';
import { type PadStatus, padStatus } from '../logic/padStatus';
import { PixelButton, drawPanel } from '../ui/Button';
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
  private glow!: Phaser.GameObjects.Arc;
  private floatTween: Phaser.Tweens.Tween | null = null;
  private badge!: Phaser.GameObjects.Graphics;
  private badgeX = 0;
  private status!: Phaser.GameObjects.Text;
  private detail!: Phaser.GameObjects.Text;
  private pressed!: Phaser.GameObjects.Text;
  private holdBar!: Phaser.GameObjects.Rectangle;
  private rumbleBtn!: PixelButton;
  private openedAt = 0;
  private lastConnectAt = -Infinity;
  private lastDisconnectAt = -Infinity;
  private holdMs = 0;
  private lastStatus: PadStatus | null = null;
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
    // Brilho atrás do controle: pulsa enquanto espera, fica verde quando conecta.
    this.glow = this.add.circle(left + 98, 108, 56, COLORS.yellow, 0.08);
    this.tweens.add({ targets: this.glow, scale: 1.15, alpha: 0.03, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.padBox = this.add.container(left + 98, 108);
    this.pad = this.add.graphics();
    this.padBox.add(this.pad);
    // Letras dos botões (criadas uma vez; o desenho embaixo é refeito a cada quadro).
    const label = (x: number, y: number, text: string, color: number = COLORS.ink): void => {
      this.padBox.add(pixelText(this, x, y, text, { size: 8, color, strokeThickness: 0 }).setOrigin(0.5).setScale(0.75));
    };
    for (const [i, ox, oy] of FACE) label(46 + ox, -8 + oy, BUTTON_NAMES[i]);
    label(-45, -44, 'LT', COLORS.white);
    label(45, -44, 'RT', COLORS.white);
    // Flutua devagar enquanto não há controle.
    this.floatTween = this.tweens.add({ targets: this.padBox, y: 104, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.pressed = pixelText(this, left + 98, 172, '', { size: 8, color: COLORS.cyan, align: 'center' }).setOrigin(0.5);

    this.badge = this.add.graphics();
    this.status = pixelText(this, left + 236, 66, '', { size: 8, wrap: 206 }).setOrigin(0, 0.5);
    this.detail = pixelText(this, left + 216, 82, '', { size: 8, wrap: 226 }).setLineSpacing(4);
    this.badgeX = left + 222;

    // Botões de baixo.
    new PixelButton(this, cx - 112, 210, t('common.back'), () => this.leave(), { anchor: [0.5, 0.5], minWidth: 96 });
    this.rumbleBtn = new PixelButton(this, cx, 210, t('padscreen.rumble'), () => {
      gamepads.rumble(0.8, 400);
      sfx.play('clank');
    }, { variant: 'accent', minWidth: 96 });
    new PixelButton(this, cx + 112, 210, t('padscreen.remap'), () => this.scene.start('Remap'), { minWidth: 96 });
    pixelText(this, cx, GAME_HEIGHT - 24, t('padscreen.hint'), { size: 8, color: COLORS.gray, align: 'center' }).setOrigin(0.5);
    this.holdBar = this.add.rectangle(cx - 60, GAME_HEIGHT - 12, 120, 3, COLORS.yellow).setOrigin(0, 0.5).setScale(0, 1);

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
    else if (st === 'connected' || st === 'nonstandard') this.listPads(list, st);
    this.rumbleBtn.setEnabled(list.length > 0);

    const gp = list[0];
    this.drawPad(gp);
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
    const on = st === 'connected' || st === 'nonstandard';
    this.glow.setFillStyle(on ? COLORS.lightGreen : color, on ? 0.12 : 0.08);
    // Conectado: para de flutuar e "pousa"; sem controle volta a flutuar apagado.
    if (on) {
      this.floatTween?.pause();
      this.tweens.add({ targets: this.padBox, y: 108, scale: { from: 1.08, to: 1 }, duration: 250, ease: 'Back.easeOut' });
      this.padBox.setAlpha(1);
    } else {
      this.floatTween?.resume();
      this.padBox.setAlpha(0.6);
    }
    if (st === 'connected' || st === 'nonstandard') this.listPads(list, st);
    else this.detail.setText(t(`padscreen.detail.${st}`)).setColor(hex(COLORS.white));
    this.fitDetail();
  }

  /** O texto nunca passa da borda do painel: aperta o espaço entre linhas se precisar. */
  private fitDetail(): void {
    for (const gap of [4, 2, 0]) {
      this.detail.setLineSpacing(gap);
      if (this.detail.getBounds().bottom <= 180) return;
    }
  }

  private listPads(list: Gamepad[], st: PadStatus): void {
    const names = list.slice(0, 2).map((gp, i) => `${t('padscreen.player', { n: i + 1 })}: ${shortName(gp.id)}`);
    this.detail.setText([...names, '', t(st === 'nonstandard' ? 'padscreen.detail.nonstandard' : 'padscreen.detail.connected')].join('\n')).setColor(hex(COLORS.white));
    this.fitDetail();
  }

  /** Selo do estado: check verde, reticências amarelas, "!" laranja ou X vermelho. */
  private drawBadge(st: PadStatus, color: number): void {
    const g = this.badge.clear();
    const x = this.badgeX;
    const y = 66;
    g.fillStyle(COLORS.ink).fillCircle(x, y, 9);
    g.fillStyle(color).fillCircle(x, y, 8);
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

  /** Controle desenhado com volume (luz em cima, sombra embaixo); cada botão acende quando apertado. */
  private drawPad(gp: Gamepad | undefined): void {
    const g = this.pad.clear();
    const on = (i: number): boolean => !!gp?.buttons[i]?.pressed;
    const lit = (i: number, base: number): number => (on(i) ? COLORS.yellow : base);
    const INK = COLORS.ink;
    // Sombra no "chão".
    g.fillStyle(0x000000, 0.3).fillEllipse(0, 52, 150, 10);
    // Gatilhos (LT/RT) e ombros (LB/RB).
    for (const [sx, trig, bump] of [[-1, 6, 4], [1, 7, 5]] as const) {
      g.fillStyle(INK).fillRoundedRect(sx * 45 - 15, -50, 30, 12, 4);
      g.fillStyle(lit(trig, 0x333c57)).fillRoundedRect(sx * 45 - 14, -49, 28, 10, 3);
      g.fillStyle(INK).fillRect(sx * 44 - 18, -38, 36, 9);
      g.fillStyle(lit(bump, 0x566c86)).fillRect(sx * 44 - 17, -37, 34, 7);
      g.fillStyle(0xf4f4f4, 0.25).fillRect(sx * 44 - 16, -37, 32, 1);
    }
    // Corpo com as duas alças: contorno, face, luz em cima e sombra embaixo.
    g.fillStyle(INK).fillRoundedRect(-74, -32, 148, 56, 15).fillCircle(-50, 26, 23).fillCircle(50, 26, 23);
    g.fillStyle(0x566c86).fillRoundedRect(-72, -30, 144, 52, 13).fillCircle(-50, 26, 21).fillCircle(50, 26, 21);
    g.fillStyle(0x94b0c2).fillRoundedRect(-72, -30, 144, 46, 13).fillCircle(-50, 22, 19).fillCircle(50, 22, 19);
    g.fillStyle(0xc2d3df).fillRect(-58, -29, 116, 2);
    // Direcional.
    const dx = -46;
    const dy = -8;
    g.fillStyle(0x566c86).fillCircle(dx, dy, 15);
    g.fillStyle(INK).fillRect(dx - 5, dy - 14, 10, 28).fillRect(dx - 14, dy - 5, 28, 10);
    g.fillStyle(0x333c57).fillRect(dx - 4, dy - 13, 8, 26).fillRect(dx - 13, dy - 4, 26, 8);
    g.fillStyle(COLORS.yellow);
    if (on(12)) g.fillRect(dx - 3, dy - 12, 6, 8);
    if (on(13)) g.fillRect(dx - 3, dy + 4, 6, 8);
    if (on(14)) g.fillRect(dx - 12, dy - 3, 8, 6);
    if (on(15)) g.fillRect(dx + 4, dy - 3, 8, 6);
    // A B X Y com as cores clássicas; apertado fica branco e "afunda".
    const bx = 46;
    const by = -8;
    g.fillStyle(0x566c86).fillCircle(bx, by, 17);
    for (const [i, ox, oy, c] of FACE) {
      const down = on(i) ? 1 : 0;
      g.fillStyle(INK).fillCircle(bx + ox, by + oy + 1, 6);
      g.fillStyle(on(i) ? COLORS.white : c).fillCircle(bx + ox, by + oy + down, 5);
      if (!on(i)) g.fillStyle(0xf4f4f4, 0.45).fillRect(bx + ox - 2, by + oy - 3, 2, 1);
    }
    // Select / Start e o botão central.
    g.fillStyle(INK).fillRoundedRect(-17, -16, 12, 6, 2).fillRoundedRect(5, -16, 12, 6, 2);
    g.fillStyle(lit(8, 0x333c57)).fillRoundedRect(-16, -15, 10, 4, 2);
    g.fillStyle(lit(9, 0x333c57)).fillRoundedRect(6, -15, 10, 4, 2);
    g.fillStyle(INK).fillCircle(0, -24, 5);
    g.fillStyle(gp ? COLORS.lightGreen : 0x333c57).fillCircle(0, -24, 4);
    // Analógicos: a bolinha acompanha o eixo.
    for (const [sx, ax, press] of [[-22, 0, 10], [22, 2, 11]] as const) {
      const ox = (gp?.axes[ax] ?? 0) * 5;
      const oy = (gp?.axes[ax + 1] ?? 0) * 5;
      g.fillStyle(INK).fillCircle(sx, 12, 11);
      g.fillStyle(0x333c57).fillCircle(sx, 12, 10);
      g.fillStyle(INK).fillCircle(sx + ox, 12 + oy + 1, 7);
      g.fillStyle(lit(press, 0x566c86)).fillCircle(sx + ox, 12 + oy, 6);
      g.fillStyle(0xf4f4f4, 0.3).fillRect(sx + ox - 3, 12 + oy - 4, 3, 1);
    }
    const names = gp ? gp.buttons.map((b, i) => (b.pressed ? BUTTON_NAMES[i] ?? `#${i}` : null)).filter(Boolean) : [];
    this.pressed.setText(gp ? (names.length ? names.join(' ') : t('padscreen.press')) : '');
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
