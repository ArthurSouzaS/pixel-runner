/**
 * Dica rápida mostrada ao abrir o jogo: no computador, jogar em tela cheia; no celular,
 * instalar o atalho na tela inicial. Módulo puro (testado).
 */
export type DeviceKind = 'ios' | 'android' | 'mobile' | 'desktop';
export type StartTip = 'fullscreen' | 'install' | null;

/** Tipo de aparelho a partir do user agent (iPad novo se apresenta como Mac com toque). */
export function deviceKindFrom(userAgent: string, platform: string, maxTouchPoints: number): DeviceKind {
  if (/iPhone|iPad|iPod/i.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  if (/Mobile|Tablet|Silk|Kindle/i.test(userAgent)) return 'mobile';
  return 'desktop';
}

/** Qual dica mostrar (ou nenhuma, se o jogador já está em tela cheia / com o app instalado). */
export function startTipFor(kind: DeviceKind, standalone: boolean, fullscreen: boolean): StartTip {
  if (kind === 'desktop') return fullscreen || standalone ? null : 'fullscreen';
  return standalone ? null : 'install';
}

/** Quanto tempo a dica fica na tela antes de seguir sozinha (ms). */
export function startTipDuration(tip: StartTip): number {
  return tip === 'install' ? 6000 : 4500;
}

/** Chave do texto com o passo a passo de instalação para o aparelho. */
export function installStepsKey(kind: DeviceKind, canPrompt: boolean): string {
  if (canPrompt) return 'tip.install.prompt';
  return kind === 'ios' ? 'tip.install.ios' : 'tip.install.android';
}
