import { describe, expect, it } from 'vitest';
import { padStatus } from '../src/logic/padStatus';

const base = { supported: true, connected: 0, sinceOpen: 0, sinceConnectEvent: Infinity, sinceDisconnect: Infinity, standard: true };

describe('tela de conexão do controle', () => {
  it('sem suporte no navegador', () => expect(padStatus({ ...base, supported: false })).toBe('unsupported'));
  it('esperando e, depois de um tempo, dicas', () => {
    expect(padStatus(base)).toBe('waiting');
    expect(padStatus({ ...base, sinceOpen: 13000 })).toBe('help');
  });
  it('conectado, padrão ou não', () => {
    expect(padStatus({ ...base, connected: 1 })).toBe('connected');
    expect(padStatus({ ...base, connected: 1, standard: false })).toBe('nonstandard');
  });
  it('acabou de desconectar', () => expect(padStatus({ ...base, sinceDisconnect: 500 })).toBe('disconnected'));
  it('falha: o navegador avisou da conexão mas não lê o controle', () => {
    expect(padStatus({ ...base, sinceConnectEvent: 300 })).toBe('waiting');
    expect(padStatus({ ...base, sinceConnectEvent: 2000 })).toBe('failed');
  });
});
