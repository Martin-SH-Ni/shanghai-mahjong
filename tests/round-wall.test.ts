/**
 * 跨局（nextRound）回归测试，防两类回归：
 * 1. 牌墙重复：同一个 Game 实例连续开多局时，nextRound 必须用派生种子重新洗牌，
 *    历史上出现过「每局牌墙完全相同」的 bug（玩家每局起手牌一模一样）。
 *    这里锁死：连续四局牌墙互不相同，且同种子多局可复现（不能退化成随机）。
 * 2. 敲牌状态残留：上一局敲过牌的玩家（knocked / lockedTiles）不能带进下一局，
 *    否则新一局一开局就处于「已敲牌、只能打锁定集合」的错误状态。
 * 同时确认跨局必须保留/轮转的东西：分数累计不清零、庄家逐局轮转。
 */
import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/engine';
import { DEFAULT_RULES } from '../src/rules/ruleset';

describe('跨局：牌墙与敲牌状态', () => {
  it('连续四局牌墙互不相同', () => {
    const g = new Game(DEFAULT_RULES, 20261229);
    const walls: string[] = [];
    g.start();
    walls.push(g.state.wall.join(','));
    for (let i = 0; i < 3; i++) {
      g.nextRound();
      walls.push(g.state.wall.join(','));
    }
    expect(new Set(walls).size).toBe(4);
    expect(walls[0]).not.toBe(walls[1]);
    expect(walls[1]).not.toBe(walls[2]);
    expect(walls[2]).not.toBe(walls[3]);
  });

  it('同种子多局牌墙可复现', () => {
    const runThreeRounds = (seed: number): string[] => {
      const g = new Game(DEFAULT_RULES, seed);
      const out: string[] = [];
      g.start();
      out.push(g.state.wall.join(','));
      for (let i = 0; i < 2; i++) {
        g.nextRound();
        out.push(g.state.wall.join(','));
      }
      return out;
    };
    const a = runThreeRounds(777);
    const b = runThreeRounds(777);
    expect(a.length).toBe(3);
    expect(b.length).toBe(3);
    for (let i = 0; i < a.length; i++) {
      expect(a[i]).toBe(b[i]);
    }
  });

  it('敲牌状态不跨局残留', () => {
    const g = new Game(DEFAULT_RULES, 20261229);
    g.start();
    g.state.players[0].knocked = true;
    g.state.players[0].lockedTiles = ['m1'];
    g.nextRound();
    expect(g.state.players[0].knocked).toBe(false);
    expect(g.state.players[0].lockedTiles.length).toBe(0);
  });

  it('分数跨局累计保留', () => {
    const g = new Game(DEFAULT_RULES, 20261229);
    g.start();
    g.state.players[0].score = 42;
    g.nextRound();
    expect(g.state.players[0].score).toBe(42);
  });

  it('庄家逐局轮转', () => {
    const g = new Game(DEFAULT_RULES, 1);
    g.start();
    const d0 = g.state.dealer;
    g.state.dealerRepeat = false;
    const seen: number[] = [];
    for (let i = 0; i < 4; i++) {
      g.nextRound();
      g.state.dealerRepeat = false;
      seen.push(g.state.dealer);
    }
    expect(seen).toEqual([(d0 + 1) % 4, (d0 + 2) % 4, (d0 + 3) % 4, d0]);
  });
});
