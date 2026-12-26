import { describe, it, expect } from 'vitest';
import { enumerateDecompositions } from '../src/rules/decompose';

describe('和牌拆解', () => {
  it('四顺子一雀头可拆', () => {
    const tiles = ['m1','m2','m3','p4','p5','p6','s7','s8','s9','m5','m6','m7','z1','z1'];
    const d = enumerateDecompositions(tiles, 0);
    expect(d.length).toBeGreaterThan(0);
  });
  it('无法和的牌型拆不出', () => {
    const tiles = ['m1','m2','m4','m5','m7','m8','m9','p1','p2','p3','s1','s2','s3','z1'];
    expect(enumerateDecompositions(tiles, 0).length).toBe(0);
  });
  it('副露 1 组时只需 3 面子（11 张暗牌）', () => {
    const tiles = ['m1','m2','m3','p4','p5','p6','s7','s8','s9','m8','m8'];
    const d = enumerateDecompositions(tiles, 1);
    expect(d.length).toBeGreaterThan(0);
  });
  it('杠按一个面子计算（15 张：4 面子含 1 杠 + 雀头）', () => {
    const tiles = ['m1','m1','m1','m1','p4','p5','p6','s7','s8','s9','m5','m6','m7','z1','z1'];
    const d = enumerateDecompositions(tiles, 0);
    expect(d.length).toBeGreaterThan(0);
  });
  it('纯字牌刻子型可拆（3 刻 + 1 雀头）', () => {
    const tiles = ['z1','z1','z1','z2','z2','z2','z3','z3','z3','z4','z4','z4','z5','z5'];
    const d = enumerateDecompositions(tiles, 0);
    expect(d.length).toBeGreaterThan(0);
  });
  it('7 对字牌不能拆成 4 面子（只能走七对子特殊型）', () => {
    const tiles = ['z1','z1','z2','z2','z3','z3','z4','z4','z5','z5','z6','z6','z7','z7'];
    expect(enumerateDecompositions(tiles, 0).length).toBe(0);
  });
});
