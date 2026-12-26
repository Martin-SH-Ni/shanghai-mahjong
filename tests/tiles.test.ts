import { describe, it, expect } from 'vitest';
import {
  fullDeck,
  suitOf,
  rankOf,
  isHonor,
  isTerminal,
  isSimple,
  isSuited,
  tileLabel,
  tileKey,
  sortTiles,
  countTiles,
  countMap,
  tileCount,
  isRedDragon,
  countsByIndex,
  tileFromIndex,
  HONOR_TILES,
  mulberry32,
  shuffle,
} from '../src/tiles/tiles';
import { tileId, idToTile, ID_COUNT } from '../src/tiles/ids';
import { createSeededRng } from '../src/tiles/rng';

describe('牌模型', () => {
  it('整副牌 136 张，34 种各 4 张', () => {
    const deck = fullDeck();
    expect(deck.length).toBe(136);
    const c = countTiles(deck);
    expect(c.size).toBe(34);
    for (const [, n] of c) expect(n).toBe(4);
  });

  it('字牌恰好 7 种各 4 张', () => {
    const c = countTiles(fullDeck().filter(isHonor));
    expect(c.size).toBe(7);
    for (const [, n] of c) expect(n).toBe(4);
    expect(HONOR_TILES.length).toBe(7);
  });

  it('花色与点数判定正确', () => {
    expect(suitOf('m5')).toBe('m');
    expect(suitOf('p5')).toBe('p');
    expect(suitOf('s5')).toBe('s');
    expect(suitOf('z3')).toBe('z');
    expect(rankOf('m9')).toBe(9);
    expect(rankOf('z7')).toBe(7);
    expect(isHonor('z1')).toBe(true);
    expect(isHonor('m1')).toBe(false);
    expect(isTerminal('m1')).toBe(true);
    expect(isTerminal('m9')).toBe(true);
    expect(isTerminal('m5')).toBe(false);
    expect(isTerminal('z1')).toBe(false);
    expect(isSimple('m2')).toBe(true);
    expect(isSimple('m8')).toBe(true);
    expect(isSimple('m1')).toBe(false);
    expect(isSimple('z1')).toBe(false);
    expect(isSuited('m1')).toBe(true);
    expect(isSuited('z1')).toBe(false);
  });

  it('展示名正确', () => {
    expect(tileLabel('m1')).toBe('1万');
    expect(tileLabel('p5')).toBe('5筒');
    expect(tileLabel('s9')).toBe('9条');
    expect(tileLabel('z1')).toBe('东');
    expect(tileLabel('z5')).toBe('中');
    expect(tileLabel('z7')).toBe('白');
  });

  it('红中判定', () => {
    expect(isRedDragon('z5')).toBe(true);
    expect(isRedDragon('z1')).toBe(false);
    expect(isRedDragon('m5')).toBe(false);
  });

  it('排序：万→筒→条→字牌，且不修改原数组', () => {
    const input = ['z5', 'm3', 'p1', 's9', 'm1', 'z1'];
    const sorted = sortTiles(input);
    expect(sorted).toEqual(['m1', 'm3', 'p1', 's9', 'z1', 'z5']);
    expect(input[0]).toBe('z5');
  });

  it('tileKey 单调：万<筒<条<字', () => {
    expect(tileKey('m1')).toBeLessThan(tileKey('m2'));
    expect(tileKey('m9')).toBeLessThan(tileKey('p1'));
    expect(tileKey('p9')).toBeLessThan(tileKey('s1'));
    expect(tileKey('s9')).toBeLessThan(tileKey('z1'));
    expect(tileKey('z1')).toBeLessThan(tileKey('z2'));
  });

  it('countTiles / countMap / tileCount 统计正确', () => {
    const tiles = ['m1', 'm1', 'm2', 'p1'];
    const c = countTiles(tiles);
    expect(c.get('m1')).toBe(2);
    expect(c.get('m2')).toBe(1);
    expect(c.get('p9')).toBeUndefined();
    expect(countTiles([]).size).toBe(0);
    expect(countMap(tiles).get('m1')).toBe(2);
    expect(tileCount('m1', tiles)).toBe(2);
    expect(tileCount('m9', tiles)).toBe(0);
  });

  it('索引规则与 ids.ts 一致，34 个索引往返无损', () => {
    expect(ID_COUNT).toBe(34);
    for (let i = 0; i < 34; i++) {
      const t = idToTile(i);
      expect(tileId(t)).toBe(i);
      expect(tileFromIndex(i)).toBe(t);
    }
    // countsByIndex 与 countTiles 一致
    const tiles = ['m1', 'm1', 'p3', 'z5'];
    const byIdx = countsByIndex(tiles);
    expect(byIdx.length).toBe(34);
    expect(byIdx[tileId('m1')]).toBe(2);
    expect(byIdx[tileId('p3')]).toBe(1);
    expect(byIdx[tileId('z5')]).toBe(1);
  });
});

describe('随机源', () => {
  it('同 seed 序列相同，异 seed 序列不同，输出在 [0,1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const c = mulberry32(43);
    const sa: number[] = [];
    const sb: number[] = [];
    const sc: number[] = [];
    for (let i = 0; i < 50; i++) {
      sa.push(a());
      sb.push(b());
      sc.push(c());
    }
    expect(sa).toEqual(sb);
    expect(sa).not.toEqual(sc);
    for (const v of sa) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('createSeededRng 同 seed 可复现', () => {
    const r1 = createSeededRng(7);
    const r2 = createSeededRng(7);
    const s1: number[] = [];
    const s2: number[] = [];
    for (let i = 0; i < 20; i++) {
      s1.push(r1());
      s2.push(r2());
    }
    expect(s1).toEqual(s2);
  });

  it('shuffle 不改入参、长度与集合不变', () => {
    const input = fullDeck();
    const copy = input.slice();
    const out = shuffle(input, mulberry32(9));
    expect(out.length).toBe(136);
    expect(input).toEqual(copy);
    expect(sortTiles(out)).toEqual(sortTiles(input));
  });

  it('同 seed 洗牌结果一致', () => {
    const a = shuffle(fullDeck(), mulberry32(11));
    const b = shuffle(fullDeck(), mulberry32(11));
    expect(a).toEqual(b);
    const c = shuffle(fullDeck(), mulberry32(12));
    expect(a).not.toEqual(c);
  });
});
