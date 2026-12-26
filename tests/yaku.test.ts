import { describe, it, expect } from 'vitest';
import { evaluateWin } from '../src/rules/yaku';
import { DEFAULT_RULES } from '../src/rules/ruleset';

const ctx = { selfDraw: false, afterKan: false, robKan: false, lastTile: false };

describe('番型判定', () => {
  it('平胡：0 番', () => {
    const t = ['m1','m2','m3','p4','p5','p6','s7','s8','s9','m5','m6','m7','z1','z1'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.win).toBe(true);
    expect(r.totalFan).toBe(0);
  });
  it('自摸加 1 番', () => {
    const t = ['m1','m2','m3','p4','p5','p6','s7','s8','s9','m5','m6','m7','z1','z1'];
    const r = evaluateWin(t, [], { ...ctx, selfDraw: true }, DEFAULT_RULES);
    expect(r.totalFan).toBe(1);
  });
  it('碰碰胡 2 番', () => {
    const t = ['m1','m1','m1','p4','p4','p4','s7','s7','s7','m5','m5','m5','z1','z1'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.yaku.map((y) => y.key)).toContain('pengpenghu');
    expect(r.totalFan).toBe(2);
  });
  it('清一色 4 番', () => {
    const t = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','m4','m4'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.yaku.map((y) => y.key)).toContain('qingyise');
    expect(r.totalFan).toBeGreaterThanOrEqual(4);
  });
  it('混一色 2 番', () => {
    const t = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','z1','z1'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.yaku.map((y) => y.key)).toContain('hunyise');
  });
  it('断幺九 1 番', () => {
    const t = ['m2','m3','m4','p4','p5','p6','s6','s7','s8','m5','m6','m7','m8','m8'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.yaku.map((y) => y.key)).toContain('duanyaojiu');
  });
  it('十三幺 8 番', () => {
    const t = ['m1','m9','p1','p9','s1','s9','z1','z2','z3','z4','z5','z6','z7','m1'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.special).toBe('shisanyao');
    expect(r.totalFan).toBe(8);
  });
  it('七对子 1 番', () => {
    const t = ['m1','m1','m2','m2','p3','p3','p4','p4','s5','s5','s6','s6','z1','z1'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.special).toBe('qidui');
    expect(r.totalFan).toBe(1);
  });
  it('全不靠 1 番', () => {
    const t = ['m1','m1','m1','m4','m4','m4','m7','m7','m7','m9','m9','m9','s1','s1'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.special).toBe('quanbukao');
    expect(r.totalFan).toBe(1);
  });
  it('字一色 8 番（优先于七对子）', () => {
    const t = ['z1','z1','z2','z2','z3','z3','z4','z4','z5','z5','z6','z6','z7','z7'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.yaku.map((y) => y.key)).toContain('ziyise');
    expect(r.totalFan).toBe(8);
  });
  it('副露后仍可判和', () => {
    const melds = [{ type: 'pon' as const, tiles: ['p1','p1','p1'] }];
    const t = ['m1','m2','m3','s7','s8','s9','m5','m6','m7','z1','z1'];
    const r = evaluateWin(t, melds, ctx, DEFAULT_RULES);
    expect(r.win).toBe(true);
  });
  it('非和牌型返回 win=false', () => {
    const t = ['m1','m2','m4','m5','m7','m8','m9','p1','p2','p3','s1','s2','s3','z1'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.win).toBe(false);
  });
  it('一色三步高 6 番', () => {
    const t = ['m3','m4','m5','m4','m5','m6','m5','m6','m7','m1','m1','m2','m2','m2'];
    const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
    expect(r.yaku.map((y) => y.key)).toContain('yisesanbugao');
  });
});
