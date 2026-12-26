import { isQiduiShape, isShisanyaoShape, isQuanbukaoShape } from '../src/rules/yaku';

describe('牌型判定的边界正确性', () => {
  it('4 张相同牌 + 5 组对子 不应被判为七对子', () => {
    // m1 4 张 + m2m3m4m5m6 各 2 张 = 4 + 10 = 14 张
    const hand = ['m1', 'm1', 'm1', 'm1', 'm2', 'm2', 'm3', 'm3', 'm4', 'm4', 'm5', 'm5', 'm6', 'm6'];
    expect(isQiduiShape(hand)).toBe(false);
  });

  it('真正的七对子应被判为七对子', () => {
    const hand = ['m1', 'm1', 'm2', 'm2', 'm3', 'm3', 'p1', 'p1', 'p2', 'p2', 's1', 's1', 'z1', 'z1'];
    expect(isQiduiShape(hand)).toBe(true);
  });

  it('4 张相同牌 + 4 组对子 + 1 张单 不应被判为七对子', () => {
    const hand = ['m1', 'm1', 'm1', 'm1', 'm2', 'm2', 'm3', 'm3', 'p1', 'p1', 'p2', 'p2', 's1', 'z1'];
    expect(isQiduiShape(hand)).toBe(false);
  });

  it('十三幺：13 种幺九各一 + 其中一种成对', () => {
    const hand = ['m1', 'm9', 'p1', 'p9', 's1', 's9', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z7'];
    expect(isShisanyaoShape(hand)).toBe(true);
  });

  it('十三幺缺一种应为否', () => {
    const hand = ['m1', 'm9', 'p1', 'p9', 's1', 's9', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'm5', 'z7'];
    expect(isShisanyaoShape(hand)).toBe(false);
  });

  it('全不靠：4 刻 + 1 对，同门不连续', () => {
    const hand = ['m1', 'm1', 'm1', 'm3', 'm3', 'm3', 'm5', 'm5', 'm5', 'p1', 'p1', 'p1', 'p4', 'p4'];
    expect(isQuanbukaoShape(hand)).toBe(true);
  });

  it('全不靠：同门连续点数应为否', () => {
    const hand = ['m1', 'm1', 'm1', 'm2', 'm2', 'm2', 'm5', 'm5', 'm5', 'p1', 'p1', 'p1', 'p4', 'p4'];
    expect(isQuanbukaoShape(hand)).toBe(false);
  });
});
