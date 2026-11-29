/**
 * Estado mostrado na tela de conexão do controle. Módulo puro (testado).
 *
 * - unsupported: o navegador não lê controles;
 * - waiting: ainda nenhum controle (com o passo a passo);
 * - help: esperando há muito tempo, mostra dicas para resolver;
 * - failed: o navegador avisou que um controle conectou, mas não consegue lê-lo;
 * - disconnected: um controle acabou de desconectar;
 * - connected: pelo menos um controle funcionando;
 * - nonstandard: conectado, mas com botões fora do padrão (pode precisar remapear).
 */
export type PadStatus = 'unsupported' | 'waiting' | 'help' | 'failed' | 'disconnected' | 'connected' | 'nonstandard';

export interface PadStatusInput {
  supported: boolean;
  connected: number;
  /** ms desde que a tela abriu. */
  sinceOpen: number;
  /** ms desde o último aviso de "controle conectado" do navegador. */
  sinceConnectEvent: number;
  /** ms desde o último aviso de "controle desconectado". */
  sinceDisconnect: number;
  /** Todos os controles usam o mapeamento padrão do navegador. */
  standard: boolean;
}

export const HELP_AFTER_MS = 12000;
export const FAIL_AFTER_MS = 1500;
export const DISCONNECT_SHOW_MS = 3000;

export function padStatus(s: PadStatusInput): PadStatus {
  if (!s.supported) return 'unsupported';
  if (s.connected > 0) return s.standard ? 'connected' : 'nonstandard';
  if (s.sinceDisconnect < DISCONNECT_SHOW_MS) return 'disconnected';
  if (s.sinceConnectEvent >= FAIL_AFTER_MS && s.sinceConnectEvent < 10000) return 'failed';
  return s.sinceOpen >= HELP_AFTER_MS ? 'help' : 'waiting';
}
