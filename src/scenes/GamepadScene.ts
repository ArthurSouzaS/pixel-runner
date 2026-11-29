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
    drawPanel(panels, left, 36, 196, 150, COLORS.ink, 0.85, 0x566c86);
    drawPanel(panels, left + 204, 36, 248, 150, COLORS.ink, 0.85, 0x566c86);
    this.pad = this.add.graphics();
    this.pressed = pixelText(this, left + 98, 172, '', { size: 8, color: COLORS.cyan, align: 'center' }).setOrigin(0.5);

    this.status = pixelText(this, left + 216, 46, '', { size: 10 });
    this.detail = pixelText(this, left + 216, 66, '', { size: 8, wrap: 226 }).setLineSpacing(4);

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
    if (st === 'connected' || st === 'nonstandard') this.listPads(list, st);
    else this.detail.setText(t(`padscreen.detail.${st}`)).setColor(hex(COLORS.white));
  }

  private listPads(list: Gamepad[], st: PadStatus): void {
    const names = list.slice(0, 2).map((gp, i) => `${t('padscreen.player', { n: i + 1 })}: ${shortName(gp.id)}`);
    this.detail.setText([...names, '', t(st === 'nonstandard' ? 'padscreen.detail.nonstandard' : 'padscreen.detail.connected')].join('\n')).setColor(hex(COLORS.white));
  }

  /** Controle desenhado; cada botão acende quando apertado. */
  private drawPad(gp: Gamepad | undefined): void {
    const g = this.pad.clear();
    const x = GAME_WIDTH / 2 - 128;
    const y = 104;
    const on = (i: number): boolean => !!gp?.buttons[i]?.pressed;
    const lit = (i: number, base: number): number => (on(i) ? COLORS.yellow : base);
    // Gatilhos e ombros.
    g.fillStyle(lit(6, 0x333c57)).fillRect(x - 58, y - 44, 26, 8);
    g.fillStyle(lit(7, 0x333c57)).fillRect(x + 32, y - 44, 26, 8);
    g.fillStyle(lit(4, 0x566c86)).fillRect(x - 60, y - 34, 32, 7);
    g.fillStyle(lit(5, 0x566c86)).fillRect(x + 28, y - 34, 32, 7);
    // Corpo com as duas "alças".
    g.fillStyle(COLORS.ink).fillRoundedRect(x - 72, y - 30, 144, 52, 14).fillCircle(x - 50, y + 26, 22).fillCircle(x + 50, y + 26, 22);
    g.fillStyle(0x94b0c2).fillRoundedRect(x - 70, y - 28, 140, 48, 12).fillCircle(x - 50, y + 26, 20).fillCircle(x + 50, y + 26, 20);
    // Direcional.
    const dx = x - 46;
    const dy = y - 8;
    g.fillStyle(0x333c57).fillRect(dx - 4, dy - 13, 8, 26).fillRect(dx - 13, dy - 4, 26, 8);
    g.fillStyle(COLORS.yellow);
    if (on(12)) g.fillRect(dx - 3, dy - 12, 6, 8);
    if (on(13)) g.fillRect(dx - 3, dy + 4, 6, 8);
    if (on(14)) g.fillRect(dx - 12, dy - 3, 8, 6);
    if (on(15)) g.fillRect(dx + 4, dy - 3, 8, 6);
    // A B X Y com as cores clássicas.
    const bx = x + 46;
    const by = y - 8;
    const face: [number, number, number, number][] = [[0, 0, 9, 0x38b764], [1, 9, 0, 0xb13e53], [2, -9, 0, 0x3b5dc9], [3, 0, -9, 0xffcd75]];
    for (const [i, ox, oy, c] of face) {
      g.fillStyle(COLORS.ink).fillCircle(bx + ox, by + oy, 5);
      g.fillStyle(on(i) ? COLORS.white : c).fillCircle(bx + ox, by + oy, 4);
    }
    // Select / Start.
    g.fillStyle(lit(8, 0x333c57)).fillRect(x - 14, y - 14, 10, 4);
    g.fillStyle(lit(9, 0x333c57)).fillRect(x + 4, y - 14, 10, 4);
    // Analógicos: a bolinha acompanha o eixo.
    for (const [sx, ax, press] of [[x - 22, 0, 10], [x + 22, 2, 11]] as const) {
      const ox = (gp?.axes[ax] ?? 0) * 5;
      const oy = (gp?.axes[ax + 1] ?? 0) * 5;
      g.fillStyle(0x333c57).fillCircle(sx, y + 12, 9);
      g.fillStyle(lit(press, 0x566c86)).fillCircle(sx + ox, y + 12 + oy, 6);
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
