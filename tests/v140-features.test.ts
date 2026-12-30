import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/engine';
import { readyWaits, isReadyHand } from '../src/game/actions';
import { loadSettings, saveSettings, DEFAULT_SETTINGS, findPreset } from '../src/ui/settings';
import { emptyStats, applyRound, statsSummary } from '../src/ui/stats';

describe('v1.4.0 新功能：流局处理', () => {
  it('牌墙摸完时标记 exhaustive 并让庄家连庄', () => {
    const game = new Game(undefined, 12345);
    game.start();
    const st = game.state;
    // 把牌墙指针推到末尾
    st.wallIndex = st.wallEnd;
    st.wallEnd = st.wallIndex;
    game.drawFor(1);
    expect(st.phase).toBe('roundEnd');
    expect(st.exhaustive).toBe(true);
    expect(st.dealerRepeat).toBe(true);
  });

  it('新一局开始后 exhaustive 被重置', () => {
    const game = new Game(undefined, 999);
    game.start();
    game.state.exhaustive = true;
    game.start();
    expect(game.state.exhaustive).toBe(false);
  });
});

describe('v1.4.0 新功能：听牌待牌列表', () => {
  it('13 张听牌手牌能列出待牌', () => {
    // 111 333 444 777 99 等待 5万
    const hand = ['m1', 'm1', 'm1', 'p4', 'p4', 'p4', 's7', 's7', 's7', 'z1', 'z1', 'z1', 'z5'];
    expect(isReadyHand(hand, 0)).toBe(true);
    const w = readyWaits(hand, 0);
    expect(w.length).toBeGreaterThan(0);
    expect(w).toContain('z5');
  });

  it('不是听牌时返回空数组', () => {
    const hand = ['m1', 'm2', 'm3', 'p4', 'p5', 'p6', 's7', 's8', 's9', 'z1', 'z2', 'z3', 'z5'];
    expect(isReadyHand(hand, 0)).toBe(false);
    expect(readyWaits(hand, 0).length).toBe(0);
  });

  it('已有 4 张的牌不会出现在待牌里', () => {
    const hand = ['m1', 'm1', 'm1', 'm1', 'p4', 'p4', 'p4', 's7', 's7', 's7', 'z1', 'z1', 'z5'];
    const w = readyWaits(hand, 0);
    expect(w).not.toContain('m1');
  });
});

describe('v1.4.0 新功能：设置与统计（无 localStorage 环境降级）', () => {
  it('找不到的规则档 id 返回 null', () => {
    expect(findPreset('default')).not.toBeNull();
    expect(findPreset('nope')).toBeNull();
  });

  it('统计累加正确', () => {
    const s = emptyStats();
    applyRound(s, { win: true, selfDraw: true, draw: false, deal: false, fan: 3, yakuKeys: ['qiaopai'], knocked: true });
    expect(s.rounds).toBe(1);
    expect(s.wins).toBe(1);
    expect(s.selfDraws).toBe(1);
    expect(s.fanTotal).toBe(3);
    expect(s.knocks).toBe(1);
    expect(s.yaku.qiaopai).toBe(1);
    expect(statsSummary(s)).toContain('共 1 局');
  });

  it('流局只涨局数与流局数', () => {
    const s = emptyStats();
    applyRound(s, { win: false, selfDraw: false, draw: true, deal: false, fan: 0, yakuKeys: [], knocked: false });
    expect(s.rounds).toBe(1);
    expect(s.draws).toBe(1);
    expect(s.wins).toBe(0);
  });

  it('设置默认值可用', () => {
    expect(DEFAULT_SETTINGS.rulesId).toBe('default');
    expect(loadSettings().rulesId).toBe('default');
    expect(() => saveSettings(DEFAULT_SETTINGS)).not.toThrow();
  });
});
