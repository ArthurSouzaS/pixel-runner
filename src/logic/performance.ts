/**
 * Desempenho: escolhe a resolução de desenho e o "modo leve" (menos partículas, música
 * mais simples) conforme a opção do jogador e o aparelho. Módulo puro (testado).
 */
export type PerfMode = 'auto' | 'light' | 'pretty';
export const PERF_MODES: readonly PerfMode[] = ['auto', 'light', 'pretty'];

export interface DeviceInfo {
  /** Núcleos do processador (navigator.hardwareConcurrency). */
  cores: number;
  /** Memória em GB (navigator.deviceMemory; só alguns navegadores informam). */
  memory: number | null;
  mobile: boolean;
  /** O modo automático já viu o jogo travar neste aparelho. */
  autoLow: boolean;
}

export interface PerfProfile {
  /** Resolução de desenho (2 = textos nítidos, 1 = quatro vezes menos pixels). */
  scale: 1 | 2;
  /** Efeitos reduzidos: partículas, música e tremidas. */
  light: boolean;
}

/** Aparelho provavelmente fraco: celular com poucos núcleos ou pouca memória. */
export function isWeakDevice(d: DeviceInfo): boolean {
  if (!d.mobile) return false;
  return d.cores <= 4 || (d.memory !== null && d.memory <= 3);
}

export function perfProfile(mode: PerfMode, device: DeviceInfo): PerfProfile {
  if (mode === 'pretty') return { scale: 2, light: false };
  if (mode === 'light') return { scale: 1, light: true };
  return device.autoLow || isWeakDevice(device) ? { scale: 1, light: true } : { scale: 2, light: false };
}

/** Quanto das partículas fica no modo leve (o resto é sorteado para não sair). */
export const LIGHT_PARTICLES = 0.4;

/** Quadros por segundo abaixo dos quais o modo automático alivia o jogo. */
export const LOW_FPS = 45;
export const FPS_SAMPLES = 5;

/**
 * Média dos últimos segundos de jogo abaixo do limite: o jogo está travando.
 * Precisa de amostras suficientes (o começo da fase pesa mais por gerar texturas).
 */
export function isRunningSlow(samples: readonly number[]): boolean {
  if (samples.length < FPS_SAMPLES) return false;
  const recent = samples.slice(-FPS_SAMPLES);
  return recent.reduce((a, b) => a + b, 0) / recent.length < LOW_FPS;
}

export function sanitizePerfMode(raw: unknown): PerfMode {
  return PERF_MODES.includes(raw as PerfMode) ? (raw as PerfMode) : 'auto';
}
