import { type DevSettings, defaultDev, isDevOnlyLevel, playableLevels, sanitizeDev } from '../logic/devMode';
import { TOTAL_LEVELS } from '../levels';
import { saveManager } from './saveManager';

const DEV_KEY = 'pixel-runner:dev';

function read(): DevSettings {
  try {
    const text = localStorage.getItem(DEV_KEY);
    return text ? sanitizeDev(JSON.parse(text)) : defaultDev();
  } catch {
    return defaultDev();
  }
}

let settings: DevSettings = read();
saveManager.setDevMode(settings.enabled);

export function devSettings(): Readonly<DevSettings> {
  return settings;
}

export function setDev(patch: Partial<DevSettings>): void {
  settings = sanitizeDev({ ...settings, ...patch });
  saveManager.setDevMode(settings.enabled);
  try {
    localStorage.setItem(DEV_KEY, JSON.stringify(settings));
  } catch {
    // Sem armazenamento: vale só até fechar o jogo.
  }
}

/** Quantas fases o mapa deixa abrir (todas no modo dev). */
export function playableCount(): number {
  return playableLevels(saveManager.get().unlockedLevels, settings, TOTAL_LEVELS);
}

/** Fase aberta só pelo modo dev: não salva progresso ao concluir. */
export function devOnlyLevel(levelIndex: number): boolean {
  return isDevOnlyLevel(levelIndex, saveManager.get().unlockedLevels, settings);
}
