/**
 * Mecânicas do Mundo 10 (Reino Doce). Módulo puro (testado).
 *
 * - Gelatina: quem cai em cima quica sozinho; segurando o pulo, quica bem mais alto.
 * - Algodão-doce: afunda devagar enquanto alguém está em cima e volta a subir quando sai.
 */

/** Velocidade (px/s, para cima) do quique na gelatina. */
export const JELLY_BOUNCE = 400;
export const JELLY_BOUNCE_HIGH = 520;

export function jellyBounce(jumpHeld: boolean): number {
  return jumpHeld ? JELLY_BOUNCE_HIGH : JELLY_BOUNCE;
}

/** Algodão-doce: velocidades (px/s) e quanto afunda no máximo (px). */
export const COTTON_SINK_SPEED = 26;
export const COTTON_RISE_SPEED = 40;
export const COTTON_MAX_SINK = 48;

/** Quanto o algodão-doce está afundado depois de `dtMs`, dado se tem alguém em cima. */
export function cottonSink(current: number, occupied: boolean, dtMs: number, max = COTTON_MAX_SINK): number {
  const dt = Math.max(0, dtMs) / 1000;
  const next = occupied ? current + COTTON_SINK_SPEED * dt : current - COTTON_RISE_SPEED * dt;
  return Math.min(max, Math.max(0, next));
}
