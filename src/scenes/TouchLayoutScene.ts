import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import {
  TOUCH_SCALE_STEP,
  TOUCH_TOP_LIMIT,
  type TouchButtonId,
  type TouchLayout,
  defaultTouchLayout,
  moveTouchButton,
  resizeTouchButton,
  touchRadius,
  visibleTouchIds,
} from '../logic/touchLayout';
import { usingTouch } from '../input/touchState';
import { anchorX, unanchorX } from '../logic/viewport';
import { saveManager } from '../systems/saveManager';
import { drawTouchButton } from '../ui/TouchControls';
import { pixelText } from '../ui/text';
import { createMenuBackdrop } from './menuBackdrop';

/**
 * Editor dos botões de toque: arraste para mudar o lugar, "−" e "+" para o tamanho.
 * Funciona também com mouse e teclado (Tab escolhe, setas movem, Q/E mudam o tamanho).
 */
export class TouchLayoutScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private layout!: TouchLayout;
  private selected: TouchButtonId = 'jump';
  private gfx = new Map<TouchButtonId, Phaser.GameObjects.Container>();
  private ring!: Phaser.GameObjects.Arc;
  private sizeText!: Phaser.GameObjects.Text;
  private drag: { id: TouchButtonId; dx: number; dy: number } | null = null;
  /** Botões do modo atual (com joystick, ele entra no lugar de esquerda/direita). */
  private ids: TouchButtonId[] = [];
  private stickMode = false;
  private modeButton!: Phaser.GameObjects.Text;

  constructor() {
    super('TouchLayout');
  }

  create(): void {
    this.tick = createMenuBackdrop(this, 1);
    this.layout = saveManager.get().access.touch;
    this.selected = 'jump';
    this.drag = null;
    this.gfx = new Map();
    this.stickMode = saveManager.get().access.touchStick;
    this.ids = visibleTouchIds(this.stickMode);

    // Barra do HUD (os botões não podem ficar em cima dela).
    this.add.rectangle(0, 0, GAME_WIDTH, TOUCH_TOP_LIMIT, COLORS.ink, 0.7).setOrigin(0);
    pixelText(this, GAME_WIDTH / 2, 6, t('touch.title'), { size: 8, color: COLORS.yellow }).setOrigin(0.5, 0);

    // Barra de ferramentas.
    const y = 38;
    const button = (x: number, label: string, onClick: () => void, color: number = COLORS.white) => {
      const txt = pixelText(this, x, y, label, { size: 8, color }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      txt.setPadding(4, 3, 4, 3).setBackgroundColor('#333c57');
      txt.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        onClick();
      });
      return txt;
    };
    const cx = GAME_WIDTH / 2;
    button(cx - 214, '-', () => this.resize(-TOUCH_SCALE_STEP));
    this.sizeText = pixelText(this, cx - 148, y, '', { size: 8 }).setOrigin(0.5);
    button(cx - 82, '+', () => this.resize(TOUCH_SCALE_STEP));
    button(cx + 4, t('touch.reset'), () => this.reset());
    button(cx + 90, t('touch.cancel'), () => this.leave(false), COLORS.gray);
    button(cx + 170, t('touch.done'), () => this.leave(true), COLORS.lightGreen);
    // Movimento: botões de esquerda/direita ou joystick (antes ficava na tela de remapear o teclado).
    this.modeButton = pixelText(this, GAME_WIDTH / 2, 60, '', { size: 8, color: COLORS.yellow }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.modeButton.setPadding(6, 4, 6, 4).setBackgroundColor('#333c57');
    this.modeButton.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.toggleMode();
    });
    pixelText(this, GAME_WIDTH / 2, 80, t('touch.hint'), { size: 8, color: COLORS.cyan, align: 'center' }).setOrigin(0.5);
    // Atalhos de teclado: só aparecem para quem está no teclado.
    if (!usingTouch()) pixelText(this, GAME_WIDTH / 2, 94, t('touch.keys'), { size: 8, color: COLORS.gray, align: 'center' }).setOrigin(0.5);

    this.ring = this.add.circle(0, 0, 10).setStrokeStyle(2, COLORS.yellow).setDepth(5);
    this.tweens.add({ targets: this.ring, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });
    for (const id of this.ids) this.redraw(id);
    this.refresh();

    // Arrastar com o dedo ou o mouse.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const hit = [...this.ids].reverse().find((id) => Phaser.Math.Distance.Between(p.x, p.y, this.sx(id), this.layout[id].y) <= touchRadius(id, this.layout) * 1.2);
      if (!hit) return;
      this.selected = hit;
      this.drag = { id: hit, dx: this.sx(hit) - p.x, dy: this.layout[hit].y - p.y };
      sfx.play('select');
      this.refresh();
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.drag || !p.isDown) return;
      this.move(this.drag.id, p.x + this.drag.dx, p.y + this.drag.dy);
    });
    this.input.on('pointerup', () => (this.drag = null));

    const kb = this.input.keyboard;
    const nudge = (dx: number, dy: number) => () => this.move(this.selected, this.sx(this.selected) + dx, this.layout[this.selected].y + dy);
    kb?.on('keydown-LEFT', nudge(-4, 0));
    kb?.on('keydown-RIGHT', nudge(4, 0));
    kb?.on('keydown-UP', nudge(0, -4));
    kb?.on('keydown-DOWN', nudge(0, 4));
    kb?.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.selected = this.ids[(this.ids.indexOf(this.selected) + 1) % this.ids.length];
      sfx.play('select');
      this.refresh();
    });
    kb?.on('keydown-Q', () => this.resize(-TOUCH_SCALE_STEP));
    kb?.on('keydown-E', () => this.resize(TOUCH_SCALE_STEP));
    kb?.on('keydown-R', () => this.reset());
    kb?.on('keydown-M', () => this.toggleMode());
    kb?.on('keydown-ENTER', () => this.leave(true));
    kb?.on('keydown-ESC', () => this.leave(false));
  }

  private redraw(id: TouchButtonId): void {
    this.gfx.get(id)?.destroy();
    const b = this.layout[id];
    const c = drawTouchButton(this, id, this.sx(id), b.y, touchRadius(id, this.layout)).setDepth(4).setAlpha(0.9);
    this.gfx.set(id, c);
  }

  /** Posição do botão na tela (o layout é guardado numa tela de referência de 480). */
  private sx(id: TouchButtonId): number {
    return anchorX(this.layout[id].x, GAME_WIDTH);
  }

  /** `x` em coordenadas da tela. */
  private move(id: TouchButtonId, x: number, y: number): void {
    this.layout = moveTouchButton(this.layout, id, unanchorX(x, GAME_WIDTH), y);
    this.gfx.get(id)?.setPosition(this.sx(id), this.layout[id].y);
    this.refresh();
  }

  private resize(delta: number): void {
    this.layout = resizeTouchButton(this.layout, this.selected, delta);
    this.redraw(this.selected);
    sfx.play('select');
    this.refresh();
  }

  private reset(): void {
    this.layout = defaultTouchLayout();
    for (const id of this.ids) this.redraw(id);
    sfx.play('confirm');
    this.refresh();
  }

  private refresh(): void {
    const b = this.layout[this.selected];
    this.ring.setPosition(this.sx(this.selected), b.y).setRadius(touchRadius(this.selected, this.layout) + 4);
    this.sizeText.setText(t('touch.size', { n: Math.round(b.scale * 100) }));
    for (const [id, c] of this.gfx) c.setAlpha(id === this.selected ? 1 : 0.7);
    this.sizeText.setColor(hex(COLORS.white));
    this.modeButton.setText(t('touch.mode', { mode: this.stickMode ? t('remap.stick') : t('remap.buttons') }));
  }

  /** Troca entre botões de esquerda/direita e joystick, mantendo o que já foi ajustado. */
  private toggleMode(): void {
    this.stickMode = !this.stickMode;
    for (const id of this.ids) this.gfx.get(id)?.destroy();
    this.gfx.clear();
    this.ids = visibleTouchIds(this.stickMode);
    if (!this.ids.includes(this.selected)) this.selected = this.ids[0];
    for (const id of this.ids) this.redraw(id);
    sfx.play('select');
    this.refresh();
  }

  private leave(save: boolean): void {
    if (save) {
      saveManager.setAccess({ touch: this.layout, touchStick: this.stickMode });
      sfx.play('confirm');
    }
    this.scene.start('Accessibility');
  }

  update(): void {
    this.tick();
  }
}
