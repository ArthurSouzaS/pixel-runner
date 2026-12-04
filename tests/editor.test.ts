import { describe, expect, it } from 'vitest';
import {
  EDITOR_HEIGHT,
  EDITOR_MAX_WIDTH,
  EDITOR_MIN_WIDTH,
  EDITOR_STORAGE_KEY,
  EDITOR_TOOLS,
  countChar,
  createCustomLevel,
  deserializeCustomLevel,
  getCell,
  hasWater,
  normalizeWater,
  decodeShareCode,
  encodeShareCode,
  levelWidth,
  loadEditorSlots,
  resizeLevel,
  saveEditorSlot,
  serializeCustomLevel,
  setCell,
  toLevelData,
  validateCustomLevel,
} from '../src/logic/editor';
import { parseLevel } from '../src/logic/levelParser';
import type { StorageLike } from '../src/logic/save';

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

describe('editor: criação e edição', () => {
  it('cria uma fase jogável com chão, início e chegada', () => {
    const level = createCustomLevel(40);
    expect(level.map).toHaveLength(EDITOR_HEIGHT);
    expect(levelWidth(level)).toBe(40);
    expect(countChar(level, 'P')).toBe(1);
    expect(countChar(level, 'G')).toBe(1);
    expect(validateCustomLevel(level)).toEqual({ valid: true, errors: [] });
  });

  it('limita a largura', () => {
    expect(levelWidth(createCustomLevel(5))).toBe(EDITOR_MIN_WIDTH);
    expect(levelWidth(createCustomLevel(999))).toBe(EDITOR_MAX_WIDTH);
  });

  it('coloca e apaga elementos sem alterar o original', () => {
    const level = createCustomLevel(40);
    const edited = setCell(level, 10, 12, 'o');
    expect(getCell(edited, 10, 12)).toBe('o');
    expect(getCell(level, 10, 12)).toBe('.');
    expect(getCell(setCell(edited, 10, 12, '.'), 10, 12)).toBe('.');
  });

  it('ignora coordenadas fora do mapa e caracteres inválidos', () => {
    const level = createCustomLevel(40);
    expect(setCell(level, -1, 0, '#')).toBe(level);
    expect(setCell(level, 40, 0, '#')).toBe(level);
    expect(setCell(level, 1, 1, '%')).toBe(level);
    expect(setCell(level, 1, 1, 'B')).toBe(level);
  });

  it('mantém início e chegada únicos', () => {
    let level = createCustomLevel(40);
    level = setCell(level, 8, 14, 'P');
    level = setCell(level, 20, 14, 'G');
    expect(countChar(level, 'P')).toBe(1);
    expect(countChar(level, 'G')).toBe(1);
    expect(getCell(level, 8, 14)).toBe('P');
  });

  it('redimensiona estendendo o chão e recolocando a chegada', () => {
    const level = createCustomLevel(60);
    const bigger = resizeLevel(level, 80);
    expect(levelWidth(bigger)).toBe(80);
    expect(bigger.map[EDITOR_HEIGHT - 1].endsWith('#'.repeat(20))).toBe(true);
    const smaller = resizeLevel(level, 30);
    expect(levelWidth(smaller)).toBe(30);
    expect(countChar(smaller, 'G')).toBe(1);
    expect(validateCustomLevel(smaller).valid).toBe(true);
  });

  it('todas as ferramentas viram algo que a fase entende', () => {
    const chars = EDITOR_TOOLS.map((t) => t.char).filter((c) => c !== '.' && c !== 'P' && c !== 'G');
    let level = createCustomLevel(60);
    chars.forEach((ch, i) => (level = setCell(level, 5 + i, 8, ch)));
    level = setCell(level, 50, 8, '@');
    expect(validateCustomLevel(level).valid).toBe(true);
    const data = toLevelData(level);
    // Só caracteres do parser sobram no mapa jogado.
    expect(data.map.join('')).not.toMatch(/[~RJN=COE><UM!*@W]/);
    const parsed = parseLevel(data.map);
    expect(parsed.coins.length).toBe(1);
    expect(parsed.springs.length).toBe(1);
    expect(parsed.enemies.length).toBe(10);
    expect(parsed.lava.length).toBe(1);
    expect(parsed.flippers.length).toBe(1);
    expect(parsed.stalactites.length).toBe(1);
    for (const key of ['water', 'quicksand', 'jellies', 'mistBlocks', 'winds', 'movers', 'crystals', 'switchBlocks', 'conveyors', 'geysers', 'crushers', 'lasers', 'asteroids', 'portals'] as const) {
      expect(data[key], key).toBeDefined();
    }
    expect(data.switchBlocks?.map((b) => b.phase)).toEqual([0, 1]);
    expect(data.conveyors?.map((c) => Math.sign(c.speed))).toEqual([1, -1]);
  });

  it('água é uma camada por baixo: dá para pôr inimigos e moedas dentro dela', () => {
    let level = createCustomLevel(40);
    for (let x = 10; x < 14; x++) for (let y = 12; y < 15; y++) level = setCell(level, x, y, '~');
    level = setCell(level, 11, 13, 'f');
    level = setCell(level, 12, 13, 'o');
    expect(hasWater(level, 11, 13)).toBe(true);
    expect(getCell(level, 11, 13)).toBe('f');
    // Apagar tira primeiro a peça e, na célula já vazia, a água.
    level = setCell(level, 12, 13, '.');
    expect(getCell(level, 12, 13)).toBe('.');
    expect(hasWater(level, 12, 13)).toBe(true);
    const data = toLevelData(level);
    expect(data.water).toEqual([{ x: 10, y: 12, w: 4, h: 3 }]);
    expect(parseLevel(data.map).enemies).toEqual([{ kind: 'fish', x: 11, y: 13 }]);
    expect(setCell(level, 13, 14, '.').water?.[14][13]).toBe('.');
    // Código e JSON levam a água junto.
    const code = decodeShareCode(encodeShareCode(level));
    expect(code.ok && code.level.water).toEqual(level.water);
    const json = deserializeCustomLevel(serializeCustomLevel(level));
    expect(json.ok && json.level.water).toEqual(level.water);
    // Largura muda a camada junto.
    expect(resizeLevel(level, 50).water?.[12]).toHaveLength(50);
  });

  it('fases antigas com água escrita no mapa passam para a camada de água', () => {
    const old = createCustomLevel(40);
    const map = old.map.map((row, y) => (y === 13 ? row.slice(0, 5) + '~~~' + row.slice(8) : row));
    const level = normalizeWater({ ...old, map });
    expect(level.map[13]).not.toContain('~');
    expect([5, 6, 7].every((x) => hasWater(level, x, 13))).toBe(true);
    expect(normalizeWater(old).water).toBeUndefined();
    // Código antigo (sem a parte da água) continua abrindo.
    expect(decodeShareCode(encodeShareCode(old)).ok).toBe(true);
  });

  it('mecânicas do editor: faixas, retângulos, alturas e portais', () => {
    let level = createCustomLevel(40);
    for (let x = 10; x < 14; x++) for (let y = 12; y < 15; y++) level = setCell(level, x, y, '~');
    for (let x = 20; x < 23; x++) level = setCell(level, x, 9, '=');
    level = setCell(level, 25, 2, 'M');
    level = setCell(level, 26, 2, 'M');
    level = setCell(level, 30, 3, '!');
    level = setCell(level, 5, 14, '@');
    expect(validateCustomLevel(level).valid).toBe(false);
    level = setCell(level, 33, 14, '@');
    expect(validateCustomLevel(level).valid).toBe(true);
    const data = toLevelData(level);
    expect(data.water).toEqual([{ x: 10, y: 12, w: 4, h: 3 }]);
    expect(data.movers).toEqual([{ x: 20, y: 9, width: 3, dx: 3, dy: 0, period: 4 }]);
    // Chão nas linhas 15 e 16: a prensa de cima (linha 2) desce até encostar nele.
    expect(data.crushers?.[0]).toMatchObject({ x: 25, y: 2, width: 2, drop: 12 });
    expect(data.lasers?.[0]).toMatchObject({ x: 30, y: 3, length: 12, vertical: true });
    expect(data.portals).toEqual([{ ax: 5, ay: 14, bx: 33, by: 14 }]);
  });
});

describe('editor: validação', () => {
  it('aponta início e chegada ausentes', () => {
    let level = createCustomLevel(40);
    level = setCell(level, 2, 14, '.');
    const result = validateCustomLevel(level);
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toContain('início');
  });

  it('exige chão sob o início e chegada à direita', () => {
    let level = createCustomLevel(40);
    level = setCell(level, 10, 3, 'P');
    expect(validateCustomLevel(level).errors).toContain('O início precisa ter chão logo abaixo.');
    level = setCell(createCustomLevel(40), 1, 14, 'G');
    expect(validateCustomLevel(level).errors).toContain('A chegada deve ficar à direita do início.');
  });

  it('valida nome, linhas e caracteres', () => {
    const base = createCustomLevel(40);
    expect(validateCustomLevel({ ...base, name: '  ' }).valid).toBe(false);
    expect(validateCustomLevel({ ...base, name: 'x'.repeat(40) }).valid).toBe(false);
    expect(validateCustomLevel({ ...base, map: base.map.slice(1) }).valid).toBe(false);
    expect(validateCustomLevel({ ...base, map: base.map.map((r, i) => (i === 3 ? r.replace('.', '@') : r)) }).valid).toBe(false);
    expect(validateCustomLevel({ ...base, map: base.map.map((r, i) => (i === 3 ? r + '.' : r)) }).valid).toBe(false);
  });

  it('gera dados de fase jogáveis', () => {
    const data = toLevelData({ ...createCustomLevel(50), theme: 'reef' });
    expect(data.theme.key).toBe('reef');
    expect(data.map).toHaveLength(EDITOR_HEIGHT);
    expect(data.par).toBeGreaterThanOrEqual(30);
  });
});

describe('editor: JSON', () => {
  it('exporta e importa sem perder nada', () => {
    let level = createCustomLevel(45, 'Teste', 'cave');
    level = setCell(level, 10, 12, 'w');
    const json = serializeCustomLevel(level);
    expect(JSON.parse(json).format).toBe('pixel-runner-level');
    const back = deserializeCustomLevel(json);
    expect(back).toEqual({ ok: true, level });
  });

  it('rejeita arquivos inválidos com mensagens claras', () => {
    expect(deserializeCustomLevel('{oops')).toEqual({ ok: false, error: 'O arquivo não é um JSON válido.' });
    expect(deserializeCustomLevel('{"format":"outro","map":[]}').ok).toBe(false);
    expect(deserializeCustomLevel('{"map":"abc"}').ok).toBe(false);
    const level = createCustomLevel(40);
    const noStart = { ...level, map: level.map.map((r) => r.replace('P', '.')) };
    const result = deserializeCustomLevel(JSON.stringify(noStart));
    expect(result.ok).toBe(false);
  });

  it('usa tema padrão quando o tema é desconhecido', () => {
    const level = createCustomLevel(40);
    const result = deserializeCustomLevel(JSON.stringify({ ...level, theme: 'lua' }));
    expect(result.ok && result.level.theme).toBe('grass');
  });
});

describe('editor: slots no localStorage', () => {
  it('começa vazio e salva em um slot', () => {
    const storage = new MemoryStorage();
    let slots = loadEditorSlots(storage);
    expect(slots).toEqual([null, null, null]);
    const level = createCustomLevel(40, 'Slot 2');
    slots = saveEditorSlot(storage, slots, 1, level);
    expect(loadEditorSlots(storage)).toEqual([null, level, null]);
  });

  it('ignora slots inválidos e dados corrompidos', () => {
    const storage = new MemoryStorage();
    storage.setItem(EDITOR_STORAGE_KEY, JSON.stringify([{ map: ['x'] }, 'lixo', createCustomLevel(40)]));
    const slots = loadEditorSlots(storage);
    expect(slots[0]).toBeNull();
    expect(slots[1]).toBeNull();
    expect(slots[2]?.name).toBe('Minha fase');
    storage.setItem(EDITOR_STORAGE_KEY, '{quebrado');
    expect(loadEditorSlots(storage)).toEqual([null, null, null]);
  });

  it('ignora índice de slot inválido', () => {
    const slots = loadEditorSlots(null);
    expect(saveEditorSlot(null, slots, 5, createCustomLevel())).toBe(slots);
  });
});

describe('código de compartilhamento', async () => {
  const { createCustomLevel, setCell, encodeShareCode, decodeShareCode, rleEncode, rleDecode, EDITOR_MAX_WIDTH } = await import('../src/logic/editor');
  it('compressão ida e volta', () => {
    expect(rleEncode('....##.o')).toBe('4.2#.o');
    expect(rleDecode('4.2#.o')).toBe('....##.o');
    expect(rleDecode('5')).toBeNull();
  });
  it('a fase volta igual pelo código, e o código é curto', () => {
    let level = createCustomLevel(60, 'Minha fase', 'ice');
    level = setCell(level, 10, 12, 'o');
    level = setCell(level, 20, 13, 'w');
    const code = encodeShareCode(level);
    expect(code.startsWith('PR1-')).toBe(true);
    expect(code.length).toBeLessThan(400);
    const back = decodeShareCode(`  ${code}\n`);
    expect(back.ok && back.level).toEqual(level);
  });
  it('recusa código cortado ou alterado', () => {
    const code = encodeShareCode(createCustomLevel(EDITOR_MAX_WIDTH, 'Grande'));
    expect(decodeShareCode(code.slice(0, -3)).ok).toBe(false);
    expect(decodeShareCode(code.replace('PR1-', 'PR2-')).ok).toBe(false);
    expect(decodeShareCode('qualquer coisa').ok).toBe(false);
    expect(decodeShareCode(code).ok).toBe(true);
  });
});
