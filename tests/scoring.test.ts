import { describe, it, expect } from 'vitest';
import { settle } from '../src/rules/scoring';
import { DEFAULT_RULES } from '../src/rules/ruleset';

const win = { win: true, yaku: [], totalFan: 3, special: '' as const, decomposition: null };

describe('结算', () => {
  it('自摸：三家各付 3 台（3 番=3 台），胡牌者收 9 台', () => {
    const r = settle([0], -1, 0, true, win, DEFAULT_RULES);
    expect(r.tai).toBe(3);
    expect(r.entries[0].delta).toBe(9);
    expect(r.entries[1].delta).toBe(-3);
    expect(r.entries[2].delta).toBe(-3);
    expect(r.entries[3].delta).toBe(-3);
    expect(r.totalDelta).toBe(0);
  });
  it('自摸 0 番按 1 台计', () => {
    const r = settle([0], -1, 0, true, { ...win, totalFan: 0 }, DEFAULT_RULES);
    expect(r.tai).toBe(1);
    expect(r.entries[0].delta).toBe(3);
    expect(r.entries[1].delta).toBe(-1);
  });
  it('自摸高番按番数放大', () => {
    const r = settle([0], -1, 0, true, { ...win, totalFan: 5 }, DEFAULT_RULES);
    expect(r.entries[0].delta).toBe(15);
    expect(r.entries[1].delta).toBe(-5);
  });
  it('荣和一炮两吃：两家各收 3 台，点炮者赔两份', () => {
    const r = settle([0, 1], 2, 2, false, win, DEFAULT_RULES);
    expect(r.entries[0].delta).toBe(3);
    expect(r.entries[1].delta).toBe(3);
    expect(r.entries[2].delta).toBe(-6);
    expect(r.totalDelta).toBe(0);
  });
  it('荣和一炮一吃：点炮者赔双倍', () => {
    const rules = { ...DEFAULT_RULES, ronMode: 'one' as const };
    const r = settle([0], 2, 2, false, win, rules);
    expect(r.entries[0].delta).toBe(6);
    expect(r.entries[2].delta).toBe(-6);
    expect(r.totalDelta).toBe(0);
  });
  it('台数封顶 8', () => {
    const r = settle([0], -1, 0, true, { ...win, totalFan: 20 }, DEFAULT_RULES);
    expect(r.cappedTai).toBe(8);
    expect(r.entries[0].delta).toBe(24);
  });
  it('和差为 0（守恒）', () => {
    for (const mode of ['one', 'two', 'all'] as const) {
      const rules = { ...DEFAULT_RULES, ronMode: mode };
      const r = settle([0], 2, 1, false, win, rules);
      expect(r.totalDelta).toBe(0);
    }
  });
});
