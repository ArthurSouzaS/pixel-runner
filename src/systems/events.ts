import type Phaser from 'phaser';
import { t } from '../i18n';
import { EVENT_HAT, type EventId, activeEvent, isEventId } from '../logic/events';
import { saveManager } from './saveManager';

const OVERRIDE_KEY = 'pixel-runner:event';

/** Escolha do modo desenvolvedor: 'auto' (pela data), 'off' ou um evento para pré-visualizar. */
export function eventOverride(): 'auto' | 'off' | EventId {
  try {
    const v = localStorage.getItem(OVERRIDE_KEY);
    return v === 'off' || isEventId(v) ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function setEventOverride(v: 'auto' | 'off' | EventId): void {
  try {
    if (v === 'auto') localStorage.removeItem(OVERRIDE_KEY);
    else localStorage.setItem(OVERRIDE_KEY, v);
  } catch {
    // Sem armazenamento: só nesta sessão não muda.
  }
}

/** Evento acontecendo agora (pela data do aparelho ou pela escolha do modo dev). */
export function currentEvent(now = new Date()): EventId | null {
  const o = eventOverride();
  if (o === 'off') return null;
  if (o !== 'auto') return o;
  return activeEvent(now)?.id ?? null;
}

/** Dá o chapéu de presente do evento (uma vez) e avisa. */
export function claimEventGift(scene: Phaser.Scene): void {
  const ev = currentEvent();
  if (!ev) return;
  const hat = EVENT_HAT[ev];
  if (saveManager.get().ownedHats.includes(hat)) return;
  saveManager.grantItem('hat', hat);
  const toast = scene.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
  toast?.notify?.(t(`event.${ev}.title`), t('event.gift', { name: t(`hat.${hat}`) }), 'star');
}
