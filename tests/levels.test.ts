import { describe, expect, it } from 'vitest';
import { LEVELS, TOTAL_LEVELS } from '../src/levels';
import { TileIndex, parseLevel, tileCenter, validateLevel } from '../src/logic/levelParser';

describe('parseLevel', () => {
  const sample = ['..o..', 'P.w.G', '##-##'];

  it('mede o mapa e encontra os elementos', () => {
    const level = parseLevel(sample);
    expect(level.width).toBe(5);
    expect(level.height).toBe(3);
    expect(level.start).toEqual({ x: 0, y: 1 });
    expect(level.goal).toEqual({ x: 4, y: 1 });
    expect(level.coins).toEqual([{ x: 2, y: 0 }]);
    expect(level.enemies).toEqual([{ kind: 'walker', x: 2, y: 1 }]);
  });

  it('usa tile de topo apenas na superfície do chão', () => {
    const level = parseLevel(['#', '#', '#']);
    expect(level.tiles.map((row) => row[0])).toEqual([TileIndex.Top, TileIndex.Fill, TileIndex.Fill]);
  });

  it('completa linhas curtas com vazio', () => {
    const level = parseLevel(['P..', '#']);
    expect(level.tiles[1]).toEqual([TileIndex.Top, TileIndex.Empty, TileIndex.Empty]);
  });

  it('valida problemas comuns', () => {
    expect(validateLevel(parseLevel(sample))).toEqual([]);
    expect(validateLevel(parseLevel(['....', '####']))).toContain('fase sem ponto de início (P)');
    expect(validateLevel(parseLevel(['G..P', '####']))).toContain('chegada antes do início');
    expect(validateLevel(parseLevel(['P.|G', '####']))).toContain('portão sem chefe');
  });

  it('converte tile para pixels', () => {
    expect(tileCenter({ x: 2, y: 3 })).toEqual({ x: 40, y: 56 });
  });
});

describe('fases do jogo', () => {
  it('possui 55 fases (11 mundos) com ids sequenciais', () => {
    expect(TOTAL_LEVELS).toBe(55);
    expect(LEVELS.map((l) => l.id)).toEqual(Array.from({ length: 55 }, (_, i) => i + 1));
    expect(LEVELS.map((l) => l.world)).toEqual(Array.from({ length: 55 }, (_, i) => Math.floor(i / 5) + 1));
  });

  it.each(LEVELS.map((l) => [l.name, l] as const))('%s é válida', (_name, data) => {
    const level = parseLevel(data.map);
    expect(validateLevel(level)).toEqual([]);
    expect(level.height).toBe(17);
    expect(data.map.every((row) => row.length === level.width)).toBe(true);
    expect(level.coins.length).toBeGreaterThan(10);
    expect(level.enemies.length).toBeGreaterThan(0);
    expect(level.checkpoints.length).toBeGreaterThan(0);
    for (const mover of data.movers ?? []) {
      expect(mover.x + mover.width + Math.max(0, mover.dx)).toBeLessThanOrEqual(level.width);
      expect(mover.period).toBeGreaterThan(0);
    }
  });

  it('dificuldade cresce: mais inimigos e fases maiores', () => {
    const parsed = LEVELS.slice(0, 4).map((l) => parseLevel(l.map));
    for (let i = 1; i < parsed.length; i++) {
      expect(parsed[i].enemies.length).toBeGreaterThanOrEqual(parsed[i - 1].enemies.length);
      expect(parsed[i].width).toBeGreaterThanOrEqual(parsed[i - 1].width);
    }
    // O Mundo 2 é mais difícil: o tempo de referência médio é maior que o do Mundo 1.
    const avgPar = (w: number) => LEVELS.filter((l) => l.world === w).reduce((a, l) => a + l.par, 0) / 5;
    expect(avgPar(2)).toBeGreaterThan(avgPar(1));
  });

  it('em todos os mundos menos o 4, só a última fase tem chefe e portão (o Mundo 4 termina com a fuga da lava)', () => {
    const bosses = LEVELS.map((l) => parseLevel(l.map).boss !== null);
    expect(bosses).toEqual(LEVELS.map((_, i) => i % 5 === 4 && i !== 19));
    expect(LEVELS.filter((l) => l.boss).map((l) => l.boss)).toEqual(['core', 'storm', 'eclipse', 'colossus', 'tree', 'titan', 'scarab', 'baron', 'pudding', 'sentinel']);
    for (const i of [4, 9, 14, 24, 29, 34, 39, 44, 49, 54]) expect(parseLevel(LEVELS[i].map).gate.length).toBeGreaterThan(0);
  });

  it('o Mundo 11 apresenta o pisão, a pedra rachada e a névoa', () => {
    const w11 = LEVELS.filter((l) => l.world === 11);
    expect(w11.map((l) => l.theme.key)).toEqual(['mistshore', 'menhir', 'fogwood', 'echo', 'summit']);
    expect(w11[0].ability).toBe('pound');
    for (const l of w11) {
      const parsed = parseLevel(l.map);
      // Todas têm pedra rachada (o caminho passa por baixo de paredes até o céu).
      expect(parsed.tiles.flat().filter((t) => t === TileIndex.Heavy).length, l.name).toBeGreaterThan(3);
      // Névoa só em espaço vazio.
      for (const m of l.mistBlocks ?? []) for (let x = m.x; x < m.x + m.w; x++) for (let y = m.y; y < m.y + m.h; y++) expect(parsed.tiles[y][x], `${l.name} ${x},${y}`).toBeLessThan(0);
      // Nada de pedra rachada na última linha (cair por ela seria cair para fora do mapa).
      expect(parsed.tiles[parsed.height - 1].includes(TileIndex.Heavy), l.name).toBe(false);
    }
    expect(w11.slice(1).every((l) => (l.mistBlocks?.length ?? 0) > 0)).toBe(true);
    expect(w11[3].darkness).toBeGreaterThan(60);
    expect(w11[4].boss).toBe('sentinel');
  });

  it('o Mundo 10 apresenta a gelatina e o algodão-doce', () => {
    const w10 = LEVELS.filter((l) => l.world === 10);
    expect(w10.map((l) => l.theme.key)).toEqual(['sweets', 'cocoa', 'jelly', 'caramel', 'palace']);
    for (const l of w10) {
      expect(l.jellies?.length, l.name).toBeGreaterThan(0);
      expect(l.cottons?.length, l.name).toBeGreaterThan(0);
      const parsed = parseLevel(l.map);
      // Gelatina e algodão-doce não ficam em cima de blocos fixos do mapa.
      for (const j of l.jellies ?? []) for (let x = j.x; x < j.x + j.w; x++) for (let y = j.y; y < j.y + j.h; y++) expect(parsed.tiles[y][x], `${l.name} ${x},${y}`).toBeLessThan(0);
      for (const c of l.cottons ?? []) for (let x = c.x; x < c.x + c.width; x++) expect(parsed.tiles[c.y][x], `${l.name} ${x},${c.y}`).toBeLessThan(0);
    }
    expect(w10[1].water?.length).toBeGreaterThan(1);
    expect(w10[3].darkness).toBeGreaterThan(60);
    expect(w10[4].bossAssist?.spots.length).toBe(3);
  });

  it('o Mundo 9 apresenta os blocos que trocam e os fantasminhas', () => {
    const w9 = LEVELS.filter((l) => l.world === 9);
    expect(w9.map((l) => l.theme.key)).toEqual(['graveyard', 'manor', 'marsh', 'catacomb', 'belfry']);
    // Blocos que trocam em todas, das duas cores; fantasminhas em todas; escuridão na quarta.
    for (const l of w9) {
      expect(l.switchBlocks?.some((b) => b.phase === 0), l.name).toBe(true);
      expect(l.switchBlocks?.some((b) => b.phase === 1), l.name).toBe(true);
      expect(parseLevel(l.map).enemies.some((e) => e.kind === 'wisp'), l.name).toBe(true);
      const parsed = parseLevel(l.map);
      // Os blocos que trocam não ficam em cima de blocos fixos do mapa (senão nunca "somem").
      for (const b of l.switchBlocks ?? []) for (let x = b.x; x < b.x + b.width; x++) for (let y = b.y; y < b.y + (b.height ?? 1); y++) expect(parsed.tiles[y][x], `${l.name} ${x},${y}`).toBeLessThan(0);
    }
    expect(w9[2].water?.length).toBeGreaterThan(1);
    expect(w9[3].darkness).toBeGreaterThan(60);
    expect(w9[4].bossAssist?.spots.length).toBe(3);
  });

  it('o Mundo 8 apresenta as mecânicas do deserto', () => {
    const w8 = LEVELS.filter((l) => l.world === 8);
    expect(w8.map((l) => l.theme.key)).toEqual(['dunes', 'oasis', 'pyramid', 'tomb', 'sanctum']);
    // Areia movediça já na primeira, tempestade de areia na segunda e na terceira, escuridão na quarta.
    expect(w8[0].quicksand?.length).toBeGreaterThan(4);
    expect(w8[1].sandstorm).toBeDefined();
    expect(w8[2].sandstorm).toBeDefined();
    expect(w8[3].darkness).toBeGreaterThan(60);
    expect(w8[4].bossAssist?.spots.length).toBe(3);
    for (const l of w8) {
      const parsed = parseLevel(l.map);
      // A areia movediça fica num buraco do chão (sem bloco embaixo), senão não dá para afundar.
      for (const q of l.quicksand ?? []) for (let x = q.x; x < q.x + q.w; x++) expect(parsed.tiles[15][x]).toBeLessThan(0);
    }
  });

  it('o Mundo 7 apresenta as mecânicas da fortaleza', () => {
    const w7 = LEVELS.filter((l) => l.world === 7);
    expect(w7.map((l) => l.theme.key)).toEqual(['gearworks', 'pipeline', 'assembly', 'circuit', 'bastion']);
    // Serras e esteiras na primeira, prensas na segunda, tudo junto na terceira, piso elétrico na quarta.
    expect(w7[0].asteroids?.every((a) => a.saw)).toBe(true);
    expect(w7[0].conveyors?.length).toBeGreaterThan(2);
    expect(w7[1].crushers?.length).toBeGreaterThan(8);
    expect(w7[2].crushers?.length).toBeGreaterThan(3);
    expect(w7[3].lasers?.length).toBeGreaterThan(5);
    expect(w7[4].bossAssist?.spots.length).toBe(3);
    for (const l of w7) {
      const parsed = parseLevel(l.map);
      // Prensas ficam embaixo de um teto e não descem além do chão.
      for (const c of l.crushers ?? []) {
        expect(l.map[c.y - 1]?.[c.x]).toBe('X');
        expect(c.y + c.drop).toBeLessThanOrEqual(parsed.height - 2);
      }
    }
  });

  it('o Mundo 6 apresenta as mecânicas da floresta', () => {
    const w6 = LEVELS.filter((l) => l.world === 6);
    expect(w6.map((l) => l.theme.key)).toEqual(['forest', 'swamp', 'canopy', 'hollow', 'grove']);
    // Flores e cogumelos já na primeira, plantas na segunda, vento na terceira, escuridão na quarta.
    expect(w6[0].blooms?.length).toBeGreaterThan(5);
    expect(parseLevel(w6[0].map).springs.length).toBeGreaterThan(2);
    expect(parseLevel(w6[1].map).enemies.filter((e) => e.kind === 'plant').length).toBeGreaterThan(5);
    expect(w6[2].winds?.length).toBeGreaterThan(2);
    expect(w6[3].darkness).toBeGreaterThan(60);
    expect(w6[4].bossAssist?.spots.length).toBe(3);
    for (const l of w6) for (const b of l.blooms ?? []) expect(b.x + b.width).toBeLessThanOrEqual(parseLevel(l.map).width);
  });

  it('o Mundo 5 apresenta as mecânicas de cristal', () => {
    const w5 = LEVELS.filter((l) => l.world === 5);
    expect(w5.map((l) => l.theme.key)).toEqual(['geode', 'lake', 'mine', 'prism', 'abyss']);
    // Cristais que piscam já na primeira fase, correnteza na segunda, estalactites na terceira, escuridão na quarta.
    expect(w5[0].crystals?.length).toBeGreaterThan(5);
    expect(w5[1].water?.length).toBeGreaterThan(0);
    expect(w5[1].winds?.length).toBeGreaterThan(0);
    expect(parseLevel(w5[2].map).stalactites.length).toBeGreaterThan(10);
    expect(w5[3].darkness).toBeGreaterThan(60);
    expect(w5[4].bossAssist?.spots.length).toBe(3);
    for (const l of w5) {
      const parsed = parseLevel(l.map);
      for (const c of l.crystals ?? []) {
        expect(c.x + c.width).toBeLessThanOrEqual(parsed.width);
        expect(c.period).toBeGreaterThan(1500);
      }
      // Estalactites ficam presas embaixo de um teto.
      for (const s of parsed.stalactites) expect(l.map[s.y - 1]?.[s.x]).toBe('X');
    }
  });

  it('usa vários tipos de inimigo ao longo do jogo', () => {
    const kinds = new Set(LEVELS.flatMap((l) => parseLevel(l.map).enemies.map((e) => e.kind)));
    expect([...kinds].sort()).toEqual(['armored', 'bat', 'drone', 'ember', 'fish', 'hopper', 'plant', 'turret', 'walker', 'wisp']);
  });

  it('o Mundo 4 apresenta as mecânicas vulcânicas', () => {
    const w4 = LEVELS.filter((l) => l.world === 4);
    expect(w4).toHaveLength(5);
    expect(w4.every((l) => parseLevel(l.map).lava.length > 0 || l.lavaTide)).toBe(true);
    expect(w4.some((l) => (l.geysers ?? []).length > 0)).toBe(true);
    expect(w4.some((l) => (l.conveyors ?? []).length > 0)).toBe(true);
    expect(w4.some((l) => parseLevel(l.map).enemies.some((e) => e.kind === 'ember'))).toBe(true);
    expect(w4.filter((l) => l.lavaTide).map((l) => l.id)).toEqual([19]);
    expect(w4.filter((l) => l.lavaChase).map((l) => l.id)).toEqual([20]);
  });

  it('gêiseres, esteiras e brasas ficam em lugares coerentes', () => {
    for (const l of LEVELS.filter((x) => x.world === 4)) {
      const map = l.map;
      for (const g of l.geysers ?? []) {
        // Bico apoiado no chão, sem nada sólido no caminho do fogo.
        expect(map[g.y + 1][g.x], `${l.name} gêiser ${g.x}`).toMatch(/[#X]/);
        for (let y = g.y - g.height + 1; y <= g.y; y++) expect(map[y][g.x], `${l.name} gêiser ${g.x},${y}`).not.toMatch(/[#XI]/);
      }
      for (const c of l.conveyors ?? []) {
        for (let x = c.x; x < c.x + c.width; x++) expect(map[c.y - 1][x], `${l.name} esteira ${x}`).not.toMatch(/[#XI]/);
        expect(Math.abs(c.speed)).toBeLessThan(140);
      }
      const p = parseLevel(map);
      for (const e of p.enemies.filter((x) => x.kind === 'ember')) expect(map[e.y + 1][e.x], `${l.name} brasa ${e.x}`).toBe('L');
      if (l.lavaChase) expect(l.lavaChase.speed).toBeLessThan(100);
    }
  });

  it('o Mundo 3 apresenta as mecânicas espaciais', () => {
    const w3 = LEVELS.filter((l) => l.world === 3);
    expect(w3.every((l) => (l.gravity ?? 1) < 1)).toBe(true);
    expect(w3.some((l) => parseLevel(l.map).flippers.length > 0)).toBe(true);
    expect(w3.some((l) => (l.portals ?? []).length > 0)).toBe(true);
    expect(w3.some((l) => (l.asteroids ?? []).length > 0)).toBe(true);
    expect(w3.some((l) => (l.lasers ?? []).length > 0)).toBe(true);
  });

  it('portais, asteroides e lasers ficam dentro do mapa', () => {
    for (const l of LEVELS) {
      const p = parseLevel(l.map);
      const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < p.width && y < p.height;
      for (const pt of l.portals ?? []) expect(inside(pt.ax, pt.ay) && inside(pt.bx, pt.by)).toBe(true);
      for (const a of l.asteroids ?? []) expect(inside(a.x, a.y) && inside(a.x + a.dx, a.y + a.dy)).toBe(true);
      for (const lz of l.lasers ?? []) {
        expect(inside(lz.x, lz.y)).toBe(true);
        expect(lz.vertical ? lz.y + lz.length : lz.x + lz.length).toBeLessThanOrEqual(lz.vertical ? p.height : p.width);
        expect(lz.on).toBeGreaterThan(0);
        expect(lz.off).toBeGreaterThan(500);
      }
    }
  });

  it('cada inversor de gravidade no chão tem um par no teto da mesma fase', () => {
    for (const l of LEVELS) {
      const flippers = parseLevel(l.map).flippers;
      const low = flippers.filter((f) => f.y > 8).length;
      const high = flippers.filter((f) => f.y <= 8).length;
      expect(high).toBe(low);
    }
  });

  it('o Mundo 2 apresenta as mecânicas novas', () => {
    const w2 = LEVELS.filter((l) => l.world === 2);
    const parsed = w2.map((l) => parseLevel(l.map));
    expect(parsed.some((p) => p.tiles.some((row) => row.includes(TileIndex.Ice)))).toBe(true);
    expect(parsed.some((p) => p.springs.length > 0)).toBe(true);
    expect(parsed.some((p) => p.fallers.length > 0)).toBe(true);
    expect(w2.some((l) => (l.water ?? []).length > 0)).toBe(true);
    expect(w2.some((l) => (l.winds ?? []).some((w) => w.vx !== 0))).toBe(true);
    expect(w2.some((l) => (l.winds ?? []).some((w) => w.vy < 0))).toBe(true);
  });

  it('regiões de água e vento ficam dentro do mapa', () => {
    for (const l of LEVELS) {
      const p = parseLevel(l.map);
      for (const r of [...(l.water ?? []), ...(l.winds ?? [])]) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(p.width);
        expect(r.y + r.h).toBeLessThanOrEqual(p.height);
      }
    }
  });

  it('reconhece gelo, molas, plataformas que caem e peixes', () => {
    const level = parseLevel(['P.S.F.f', 'IIIIIII']);
    expect(level.springs).toEqual([{ x: 2, y: 0 }]);
    expect(level.fallers).toEqual([{ x: 4, y: 0 }]);
    expect(level.enemies).toEqual([{ kind: 'fish', x: 6, y: 0 }]);
    expect(level.tiles[1].every((t) => t === TileIndex.Ice)).toBe(true);
  });
});

describe('saídas secretas e fases bônus', () => {
  it('cada saída secreta fica dentro de uma caixa de pedra rachada e abre uma fase bônus válida', async () => {
    const { BONUS_LEVELS } = await import('../src/story/bonusLevels');
    for (const bonus of BONUS_LEVELS) {
      const from = LEVELS[bonus.fromLevel];
      expect(from.secretExit?.bonus).toBe(bonus.id);
      const parsed = parseLevel(from.map);
      const { x, y } = from.secretExit!;
      expect(parsed.tiles[y][x]).toBe(TileIndex.Empty);
      expect(parsed.tiles[y - 2][x]).toBe(TileIndex.Heavy);
      expect(parsed.tiles[y][x - 1]).toBe(TileIndex.Heavy);
      expect(parsed.tiles[y][x + 1]).toBe(TileIndex.Heavy);
      expect(validateLevel(parseLevel(bonus.level.map))).toEqual([]);
    }
  });
});
