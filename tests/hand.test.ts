import { describe, it, expect } from 'vitest';
import { isWinningHand, isSevenPairs, isRun, isTriplet } from '../src/rules/hand';

// 万1-9=0..8 筒1-9=9..17 条1-9=18..26 字牌=27..33
const W = (n: number) => n - 1;
const T = (n: number) => 9 + (n - 1);
const S = (n: number) => 18 + (n - 1);

describe('和牌判定器', () => {
  it('识别顺子与刻子', () => {
    expect(isRun([W(1), W(2), W(3)])).toBe(true);
    expect(isRun([W(1), W(2), W(4)])).toBe(false);
    expect(isRun([27, 28, 29])).toBe(false);
    expect(isTriplet([W(5), W(5), W(5)])).toBe(true);
    expect(isTriplet([W(5), W(5), W(6)])).toBe(false);
  });

  it('标准型和牌：123万 456万 789万 123筒 + 55条', () => {
    const hand = [
      W(1), W(2), W(3), W(4), W(5), W(6), W(7), W(8), W(9),
      T(1), T(2), T(3), S(5), S(5),
    ];
    const r = isWinningHand(hand, []);
    expect(r.win).toBe(true);
    expect(r.decomposition).not.toBeNull();
    expect(r.decomposition!.sets.length).toBe(4);
    expect(r.decomposition!.pair.length).toBe(2);
  });

  it('标准型和牌：字牌将', () => {
    const hand = [
      W(1), W(2), W(3), W(4), W(5), W(6), W(7), W(8), W(9),
      T(1), T(2), T(3), 27, 27,
    ];
    expect(isWinningHand(hand, []).win).toBe(true);
  });

  it('非和牌', () => {
    const hand = [W(1), W(2), W(3), W(4), W(5), W(6), W(7), W(8), W(9), T(1), T(2), T(3), T(4), T(6)];
    expect(isWinningHand(hand, []).win).toBe(false);
  });

  it('带副露的和牌：碰一个刻子 + 3 面子 + 对子', () => {
    const hand = [W(1), W(2), W(3), W(4), W(5), W(6), W(7), W(8), W(9), T(5), T(5)];
    const melds = [{ type: 'pon' as const, tiles: [S(5), S(5), S(5)] }];
    const r = isWinningHand(hand, melds);
    expect(r.win).toBe(true);
    expect(r.decomposition!.sets.length).toBe(3);
  });

  it('带杠的和牌（杠算 4 张但仍算 1 副露）', () => {
    const hand = [W(1), W(2), W(3), W(4), W(5), W(6), W(7), W(8), W(9), T(5), T(5)];
    const melds = [{ type: 'kan' as const, tiles: [S(5), S(5), S(5), S(5)] }];
    expect(isWinningHand(hand, melds).win).toBe(true);
  });

  it('十三幺', () => {
    const hand = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33, 33];
    const r = isWinningHand(hand, []);
    expect(r.win).toBe(true);
  });

  it('十三幺缺一张不算', () => {
    const hand = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 5, 33];
    expect(isWinningHand(hand, []).win).toBe(false);
  });

  it('七对子', () => {
    const hand = [0, 0, 8, 8, 9, 9, 17, 17, 18, 18, 26, 26, 27, 27];
    expect(isSevenPairs(hand, [])).toBe(true);
    expect(isSevenPairs([0, 0, 8, 8], [])).toBe(false);
  });

  it('长度不对直接判否', () => {
    expect(isWinningHand([0, 1, 2], []).win).toBe(false);
  });
});
