import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/engine';
import { playAutoRound } from '../src/game/auto';
import { DEFAULT_RULES } from '../src/rules/ruleset';
import { shanten, isWinningShape, waits } from '../src/ai/shanten';

/**
 * 回归测试：固化 2026-12-27 修复的四个致命 bug
 * 1. 向听数算法错误 → 听牌判不出来
 * 2. 荣和判定漏掉「被胡的那张牌」→ ron 永远不成立
 * 3. 庄家发牌后多摸一张 → 15 张手牌
 * 4. 吃/碰副露重复 push → 副露数虚高，牌墙永远摸不完
 */

describe('向听数（标准 blocks 模型）', () => {
  it('成型手牌向听数为 -1', () => {
    const win = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','p5','p5'];
    expect(isWinningShape(win)).toBe(true);
    expect(shanten(win)).toBe(-1);
  });

  it('13 张听牌手牌向听数为 0', () => {
    const tenpai = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','p5'];
    expect(shanten(tenpai)).toBe(0);
  });

  it('听牌张数正确识别', () => {
    const tenpai = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','p5'];
    expect(waits(tenpai)).toEqual(['p5']);
  });

  it('14 张非成型牌向听数在合法范围内', () => {
    const bad = ['m1','m1','m2','m2','m3','m3','p1','p1','p2','p2','s1','s1','z1','z5'];
    const s = shanten(bad);
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(8);
  });
});

describe('荣和（ron）', () => {
  it('13 张听牌 + 别人打出该牌 → 可以荣和', () => {
    const g = new Game(DEFAULT_RULES, 777);
    g.start();
    g.state.players[0].hand = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','p5'];
    g.state.players[1].hand = ['p5','s1','s2','s3','s4','s5','s6','s7','s8','s9','z1','z2','z3'];
    g.perform(1, { type: 'discard', seat: 1, tile: 'p5' });
    expect(g.canWin(0, false)).toBe(true);
    expect(g.legalCalls(0).some((a) => a.type === 'ron')).toBe(true);
    const res = g.perform(0, { type: 'ron', seat: 0, tile: 'p5' });
    expect(res).not.toBeNull();
    expect(g.state.phase).toBe('roundEnd');
  });

  it('不能荣和的牌不提供 ron 动作', () => {
    const g = new Game(DEFAULT_RULES, 778);
    g.start();
    g.state.players[0].hand = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','p9'];
    g.state.players[1].hand = ['p5','s1','s2','s3','s4','s5','s6','s7','s8','s9','z1','z2','z3'];
    g.perform(1, { type: 'discard', seat: 1, tile: 'p5' });
    expect(g.canWin(0, false)).toBe(false);
    expect(g.legalCalls(0).some((a) => a.type === 'ron')).toBe(false);
  });
});

describe('发牌与回合流转', () => {
  it('庄家发牌后直接进入出牌阶段（不额外摸牌）', () => {
    const g = new Game(DEFAULT_RULES, 12345);
    g.start();
    expect(g.state.phase).toBe('discard');
    expect(g.state.turn).toBe(g.state.dealer);
    expect(g.state.players[g.state.dealer].hand.length).toBe(14);
  });

  it('非庄家为 13 张', () => {
    const g = new Game(DEFAULT_RULES, 12345);
    g.start();
    for (const p of g.state.players) {
      if (p.seat !== g.state.dealer) expect(p.hand.length).toBe(13);
    }
  });
});

describe('副露（回归）', () => {
  it('吃/碰后副露数不重复累加，且不超过 4 组', () => {
    const g = new Game(DEFAULT_RULES, 20261227);
    g.start();
    const res = playAutoRound(g);
    void res;
    for (const p of g.state.players) {
      expect(p.melds.length).toBeLessThanOrEqual(4);
    }
  });

  it('副露张数与手牌张数守恒：暗牌 + 3×副露组数 落在合法区间', () => {
    const g = new Game(DEFAULT_RULES, 4242);
    g.start();
    playAutoRound(g);
    for (const p of g.state.players) {
      const effective = p.hand.length + p.melds.length * 3;
      // 11 = 副露后待出牌；13 = 尚未摸牌（含流局时牌墙耗尽）；14 = 已摸牌
      expect([11, 13, 14]).toContain(effective);
    }
  });
});

describe('自动对局端到端', () => {
  it('100 局中至少 80 局能正常结束（和牌或流局），且不崩溃', () => {
    let finished = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const g = new Game(DEFAULT_RULES, seed);
      g.start();
      const r = playAutoRound(g);
      if (r || g.state.phase === 'roundEnd') finished++;
    }
    expect(finished).toBeGreaterThanOrEqual(80);
  });

  it('100 局中至少 70 局有人和牌（不再是 0 和牌）', () => {
    let wins = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const g = new Game(DEFAULT_RULES, seed);
      g.start();
      if (playAutoRound(g)) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(70);
  });

  it('和牌时番型不为空', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const g = new Game(DEFAULT_RULES, seed);
      g.start();
      const r = playAutoRound(g);
      if (r) expect(r.yakuNames.length).toBeGreaterThan(0);
    }
  });

  it('结算总分守恒（各家 delta 之和为 0）', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const g = new Game(DEFAULT_RULES, seed);
      g.start();
      const r = playAutoRound(g);
      if (r) expect(r.scores.totalDelta).toBeCloseTo(0, 6);
    }
  });
});
