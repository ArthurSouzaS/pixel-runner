import Phaser from 'phaser';
import type { PlayerInput } from '../objects/Player';
import { resetAllTouch, touchState, touchStates } from './touchState';

export type GameMode = 'single' | 'coop' | 'race';

/** Teclas (KeyboardEvent.code) de cada ação. */
export interface KeyBinding {
  left: string[];
  right: string[];
  jump: string[];
  dash: string[];
  charge: string[];
  /** Pisão (saves antigos de teclas remapeadas não têm: usam o padrão). */
  pound?: string[];
}

/** Um jogador: todas as teclas clássicas. */
export const SINGLE_BINDING: KeyBinding = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['Space', 'ArrowUp', 'KeyW', 'KeyZ'],
  dash: ['ShiftLeft', 'ShiftRight', 'KeyX', 'KeyK'],
  charge: ['KeyC', 'KeyL'],
  pound: ['KeyV', 'KeyJ'],
};

/** Dois jogadores no mesmo teclado: P1 à esquerda, P2 nas setas. */
export const P1_BINDING: KeyBinding = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW', 'Space'],
  dash: ['KeyS'],
  charge: ['KeyE'],
  pound: ['KeyQ'],
};

export const P2_BINDING: KeyBinding = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  dash: ['ArrowDown'],
  charge: ['Enter', 'NumpadEnter', 'Numpad0'],
  pound: ['ShiftRight', 'Slash'],
};

export const PAUSE_CODES = ['Escape', 'KeyP'];

export function bindingsFor(mode: GameMode): KeyBinding[] {
  return mode === 'single' ? [SINGLE_BINDING] : [P1_BINDING, P2_BINDING];
}

/** Uma fonte extra de entrada (ex.: gamepad) para um jogador. */
export interface InputSource {
  read(playerIndex: number): Partial<PlayerInput> | null;
}

/**
 * Junta teclado, toque (jogador 1) e fontes extras numa entrada por jogador.
 * Pressionamentos ficam numa fila, então nem um toque muito rápido se perde.
 */
export class InputHub {
  private held = new Set<string>();
  private queued: { jump: boolean; dash: boolean; pound: boolean }[];
  private pauseQueued = false;
  private readonly bindings: KeyBinding[];
  extraSources: InputSource[] = [];

  private readonly pauseCodes: string[];

  /** `custom`: teclas remapeadas pelo jogador (valem no modo de um jogador). */
  constructor(scene: Phaser.Scene, mode: GameMode, custom?: KeyBinding & { pause: string[] }) {
    this.bindings = mode === 'single' && custom ? [custom] : bindingsFor(mode);
    this.pauseCodes = mode === 'single' && custom ? custom.pause : PAUSE_CODES;
    this.queued = this.bindings.map(() => ({ jump: false, dash: false, pound: false }));
    const kb = scene.input.keyboard;
    if (!kb) return;
    const K = Phaser.Input.Keyboard.KeyCodes;
    kb.addCapture([K.SPACE, K.UP, K.DOWN, K.LEFT, K.RIGHT]);
    kb.on('keydown', (event: KeyboardEvent) => {
      this.held.add(event.code);
      if (event.repeat) return;
      if (this.pauseCodes.includes(event.code)) this.pauseQueued = true;
      this.bindings.forEach((b, i) => {
        if (b.jump.includes(event.code)) this.queued[i].jump = true;
        if (b.dash.includes(event.code)) this.queued[i].dash = true;
        if ((b.pound ?? SINGLE_BINDING.pound!).includes(event.code)) this.queued[i].pound = true;
      });
    });
    kb.on('keyup', (event: KeyboardEvent) => this.held.delete(event.code));
  }

  get playerCount(): number {
    return this.bindings.length;
  }

  /** Esquece teclas seguradas (ex.: ao voltar da pausa). */
  reset(): void {
    this.held.clear();
    this.queued.forEach((q) => {
      q.jump = q.dash = q.pound = false;
    });
    this.pauseQueued = false;
    resetAllTouch();
  }

  /** Enfileira ações vindas de fora (gamepad). */
  queue(playerIndex: number, action: 'jump' | 'dash' | 'pause'): void {
    if (action === 'pause') this.pauseQueued = true;
    else if (this.queued[playerIndex]) this.queued[playerIndex][action] = true;
  }

  consumePause(): boolean {
    const value = this.pauseQueued || touchState.consume('pauseQueued') || this.extraPause();
    this.pauseQueued = false;
    return value;
  }

  /** Verificação extra de pausa (Start do gamepad). */
  extraPause: () => boolean = () => false;

  private any(codes: string[]): boolean {
    return codes.some((c) => this.held.has(c));
  }

  read(index: number): PlayerInput {
    const b = this.bindings[index];
    const q = this.queued[index];
    const input: PlayerInput = {
      left: this.any(b.left),
      right: this.any(b.right),
      jumpHeld: this.any(b.jump),
      jumpPressed: q.jump,
      dashPressed: q.dash,
      chargeHeld: this.any(b.charge),
      poundPressed: q.pound,
    };
    q.jump = q.dash = q.pound = false;
    // Toque: cada jogador lê os próprios controles na tela.
    const touch = touchStates[index];
    if (touch && (index === 0 || this.bindings.length > 1)) {
      input.left ||= touch.left;
      input.right ||= touch.right;
      input.jumpHeld ||= touch.jump;
      input.chargeHeld ||= touch.charge;
      input.jumpPressed ||= touch.consume('jumpQueued');
      input.dashPressed ||= touch.consume('dashQueued');
      input.poundPressed ||= touch.consume('poundQueued');
    }
    for (const source of this.extraSources) {
      const extra = source.read(index);
      if (!extra) continue;
      input.left ||= !!extra.left;
      input.right ||= !!extra.right;
      input.jumpHeld ||= !!extra.jumpHeld;
      input.chargeHeld ||= !!extra.chargeHeld;
      input.jumpPressed ||= !!extra.jumpPressed;
      input.dashPressed ||= !!extra.dashPressed;
      input.poundPressed ||= !!extra.poundPressed;
    }
    return input;
  }

  /** Se o pulo está seguro agora (para o quique mais alto ao pisar). */
  jumpHeld(index: number): boolean {
    return this.any(this.bindings[index].jump) || (index === 0 && touchState.jump);
  }
}
