import { type DeviceKind, deviceKindFrom } from '../logic/startTip';

/** Evento de instalação do PWA (Chrome/Edge/Android). */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const installPrompt: { event: BeforeInstallPromptEvent | null } = { event: null };

/** Mostra o convite de instalação, se o navegador ofereceu um. */
export async function promptInstall(): Promise<boolean> {
  const e = installPrompt.event;
  if (!e) return false;
  installPrompt.event = null;
  await e.prompt();
  return (await e.userChoice).outcome === 'accepted';
}

/** Já está rodando como app instalado? */
export function isStandalone(): boolean {
  return !!(window.matchMedia?.('(display-mode: standalone)').matches || window.matchMedia?.('(display-mode: fullscreen)').matches || (navigator as Navigator & { standalone?: boolean }).standalone);
}

/** Tipo de aparelho deste navegador. */
export function deviceKind(): DeviceKind {
  if (typeof navigator === 'undefined') return 'desktop';
  return deviceKindFrom(navigator.userAgent, navigator.platform, navigator.maxTouchPoints ?? 0);
}

/** O navegador já está em tela cheia (API ou F11)? */
export function isFullscreen(): boolean {
  return !!document.fullscreenElement || (window.innerHeight >= screen.height - 2 && window.innerWidth >= screen.width - 2);
}
