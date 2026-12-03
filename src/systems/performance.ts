import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { setRenderScale } from '../gfx/renderScale';
import { type DeviceInfo, LIGHT_PARTICLES, type PerfMode, isRunningSlow, perfProfile } from '../logic/performance';

/**
 * Desempenho em tempo de execução: aplica o perfil (resolução + modo leve), reduz partículas
 * e tremidas no modo leve e, no automático, alivia o jogo se ele travar numa fase.
 */
const AUTO_LOW_KEY = 'pixel-runner:perf-low';

const state = { mode: 'auto' as PerfMode, light: false, scale: 2 as 1 | 2 };
let fpsSamples: number[] = [];

function deviceInfo(): DeviceInfo {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
  let autoLow = false;
  try {
    autoLow = localStorage.getItem(AUTO_LOW_KEY) === '1';
  } catch {
    // Sem armazenamento: segue sem a memória do aparelho.
  }
  const ua = nav?.userAgent ?? '';
  return {
    cores: nav?.hardwareConcurrency ?? 8,
    memory: typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : null,
    mobile: /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua) || (nav?.platform === 'MacIntel' && (nav?.maxTouchPoints ?? 0) > 1),
    autoLow,
  };
}

export function isLightMode(): boolean {
  return state.light;
}

export function perfMode(): PerfMode {
  return state.mode;
}

function setLight(light: boolean): void {
  state.light = light;
  sfx.setLight(light);
}

/** Antes de criar o jogo: escolhe a resolução e liga os ajustes do modo leve. */
export function initPerformance(mode: PerfMode): void {
  state.mode = mode;
  const profile = perfProfile(mode, deviceInfo());
  state.scale = profile.scale;
  setRenderScale(profile.scale);
  setLight(profile.light);
  installLightHooks();
}

/** O jogador trocou a opção de desempenho: aplica na hora. */
export function setPerfMode(game: Phaser.Game, mode: PerfMode): void {
  state.mode = mode;
  if (mode !== 'auto') clearAutoLow();
  const profile = perfProfile(mode, deviceInfo());
  setLight(profile.light);
  if (profile.scale !== state.scale) {
    // A resolução do canvas só muda de forma segura recriando o jogo: recarrega a página
    // e volta direto para as Opções (sem a dica nem a abertura de novo).
    try {
      sessionStorage.setItem(RESUME_KEY, 'Options');
    } catch {
      // ignora
    }
    void game;
    window.location.reload();
  }
}

const RESUME_KEY = 'pixel-runner:resume';

/** Recarrega o jogo e abre direto a cena dada (troca de save, de resolução...). */
export function reloadTo(scene: string): void {
  try {
    sessionStorage.setItem(RESUME_KEY, scene);
  } catch {
    // ignora
  }
  window.location.reload();
}

/** Depois de recarregar pela troca de resolução: a cena onde o jogador estava (uma vez só). */
export function takeResumeScene(): string | null {
  try {
    const scene = sessionStorage.getItem(RESUME_KEY);
    sessionStorage.removeItem(RESUME_KEY);
    return scene;
  } catch {
    return null;
  }
}

function clearAutoLow(): void {
  try {
    localStorage.removeItem(AUTO_LOW_KEY);
  } catch {
    // ignora
  }
}

/** Começo de uma fase: zera a medição de quadros por segundo. */
export function resetFpsWatch(): void {
  fpsSamples = [];
}

/**
 * Uma amostra por segundo durante a fase. No automático, se o jogo estiver travando,
 * liga o modo leve na hora e lembra disso no aparelho (a próxima abertura já vem leve,
 * com a resolução menor). Devolve true quando acabou de aliviar.
 */
export function reportFps(fps: number): boolean {
  if (state.mode !== 'auto' || state.light) return false;
  fpsSamples.push(fps);
  if (!isRunningSlow(fpsSamples)) return false;
  setLight(true);
  try {
    localStorage.setItem(AUTO_LOW_KEY, '1');
  } catch {
    // ignora
  }
  return true;
}

let hooked = false;

/** Modo leve: menos partículas (sorteando quais saem) e tremidas de tela mais curtas. */
function installLightHooks(): void {
  if (hooked) return;
  hooked = true;
  const Emitter = Phaser.GameObjects.Particles.ParticleEmitter.prototype as unknown as {
    emitParticle: (count?: number, x?: number, y?: number) => unknown;
  };
  const emit = Emitter.emitParticle;
  Emitter.emitParticle = function (this: unknown, count?: number, x?: number, y?: number) {
    if (state.light) {
      const n = count ?? 1;
      const kept = Math.floor(n * LIGHT_PARTICLES + Math.random());
      if (kept <= 0) return undefined;
      return emit.call(this, kept, x, y);
    }
    return emit.call(this, count, x, y);
  };
  const Cam = Phaser.Cameras.Scene2D.Camera.prototype as unknown as { shake: (duration?: number, ...rest: unknown[]) => unknown };
  const shake = Cam.shake;
  Cam.shake = function (this: unknown, duration?: number, ...rest: unknown[]) {
    return shake.call(this, state.light && duration !== undefined ? duration * 0.6 : duration, ...rest);
  };
}
