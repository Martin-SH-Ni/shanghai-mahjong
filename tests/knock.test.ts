import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/engine';
import { playAutoRound } from '../src/game/auto';
import {
  canKnock,
  executeKnock,
  generateCalls,
  isKnockLockedOut,
  isReadyHand,
  legalDiscards,
} from '../src/game/actions';
import { chooseDiscard } from '../src/ai/discard';
import { evaluateWin } from '../src/rules/yaku';
import { DEFAULT_RULES } from '../src/rules/ruleset';
import type { Tile } from '../src/tiles/tiles';

/**
 * 敲牌（Knock）专项回归测试：
 * 1. canKnock 基础判定
 * 2. 敲牌后不能鸣牌（只保留荣和）
 * 3. 敲牌后只能打 knockDrawnTile（AI 弃牌也必须遵守）
 * 4. 敲牌后照常摸牌
 * 5. 敲牌番 qiaopai 生效
 * 6. 自动对局端到端：AI 会敲牌且不会原地打转
 */

/** 13 张听牌手牌：m123 m456 m789 p123 + s1（补 s1 成对即和） */
const READY_HAND: Tile[] = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'p1', 'p2', 'p3', 's1'];
/** 13 张未听牌手牌（向听数 1） */
const NOT_READY_HAND: Tile[] = ['m1', 'm1', 'm2', 'm2', 'm3', 'm3', 'p1', 'p1', 'p2', 'p2', 's1', 's1', 'z1'];
/** 13 张听牌手牌，且含 p5 对子与 s1s2（用于验证敲牌后不再吃/碰）：补 s3 即和 */
const PAIR_READY_HAND: Tile[] = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'p5', 'p5', 's1', 's2'];
/** 14 张和牌手牌（READY_HAND 补 s1） */
const WIN_HAND: Tile[] = READY_HAND.concat(['s1']);

const ALL_TILES: Tile[] = [
  'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9',
  'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9',
  's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9',
  'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7',
];

describe('敲牌：canKnock 基础判定', () => {
  it('13 张且已听牌 → 可以敲牌', () => {
    const g = new Game(DEFAULT_RULES, 7001);
    g.start();
    const st = g.state;
    st.players[1].hand = READY_HAND.slice();
    expect(isReadyHand(st.players[1].hand, 0)).toBe(true);
    expect(canKnock(st, 1)).toBe(true);
  });

  it('13 张但未听牌 → 不能敲牌', () => {
    const g = new Game(DEFAULT_RULES, 7002);
    g.start();
    const st = g.state;
    st.players[1].hand = NOT_READY_HAND.slice();
    expect(isReadyHand(st.players[1].hand, 0)).toBe(false);
    expect(canKnock(st, 1)).toBe(false);
  });

  it('14 张手牌 → 不能敲牌', () => {
    const g = new Game(DEFAULT_RULES, 7003);
    g.start();
    const st = g.state;
    st.players[1].hand = WIN_HAND.slice();
    expect(st.players[1].hand.length).toBe(14);
    expect(canKnock(st, 1)).toBe(false);
  });

  it('rules.allowKnock === false → 不能敲牌', () => {
    const g = new Game({ ...DEFAULT_RULES, allowKnock: false }, 7004);
    g.start();
    const st = g.state;
    st.players[1].hand = READY_HAND.slice();
    expect(isReadyHand(st.players[1].hand, 0)).toBe(true);
    expect(canKnock(st, 1)).toBe(false);
  });
});

describe('敲牌后不能鸣牌', () => {
  it('敲牌前可吃/碰，敲牌后只保留 ron', () => {
    const g = new Game(DEFAULT_RULES, 7005);
    g.start();
    const st = g.state;
    st.players[1].hand = PAIR_READY_HAND.slice();

    // 敲牌前：上家（0 号位）打 s3 → 1 号位可以吃
    st.pendingDiscard = { tile: 's3', from: 0 };
    expect(generateCalls(st, 1).map((a) => a.type)).toContain('chi');
    // 敲牌前：2 号位打 p5 → 1 号位可以碰
    st.pendingDiscard = { tile: 'p5', from: 2 };
    expect(generateCalls(st, 1).map((a) => a.type)).toContain('pon');

    expect(executeKnock(st, 1)).toBe(true);

    // 敲牌后：同样的弃牌不再产生吃/碰/明杠
    st.pendingDiscard = { tile: 's3', from: 0 };
    const afterChi = generateCalls(st, 1);
    for (const a of afterChi) {
      expect(['chi', 'pon', 'shouminkan']).not.toContain(a.type);
    }
    expect(afterChi.every((a) => a.type === 'ron')).toBe(true);

    st.pendingDiscard = { tile: 'p5', from: 2 };
    const afterPon = generateCalls(st, 1);
    for (const a of afterPon) {
      expect(['chi', 'pon', 'shouminkan']).not.toContain(a.type);
    }
    expect(afterPon.every((a) => a.type === 'ron')).toBe(true);
  });
});

describe('敲牌后只能打锁定集合里的牌', () => {
  it('isKnockLockedOut：敲牌后只有 knockDrawnTile 能打，其它牌全部 locked', () => {
    const g = new Game(DEFAULT_RULES, 7006);
    g.start();
    const st = g.state;
    const seat = 2;
    st.players[seat].hand = READY_HAND.slice();
    expect(executeKnock(st, seat)).toBe(true);
    const p = st.players[seat];

    // 敲牌后（尚未摸牌）：knockDrawnTile 未定 → 所有牌都被锁
    for (const t of ALL_TILES) {
      expect(isKnockLockedOut(st, seat, t)).toBe(true);
    }

    // 敲牌后照常摸牌：只有摸到的那张（knockDrawnTile）能打
    st.phase = 'draw';
    st.turn = seat;
    g.drawFor(seat);
    expect(p.knockDrawnTile).toBeDefined();
    for (const t of ALL_TILES) {
      expect(isKnockLockedOut(st, seat, t)).toBe(t !== p.knockDrawnTile);
    }
  });

  it('legalDiscards 返回的每一张牌 === knockDrawnTile，且 AI 弃牌不越界', () => {
    const g = new Game(DEFAULT_RULES, 7007);
    g.start();
    const st = g.state;
    const seat = 2;
    st.players[seat].hand = READY_HAND.slice();
    expect(executeKnock(st, seat)).toBe(true);
    st.phase = 'draw';
    st.turn = seat;
    g.drawFor(seat);
    const p = st.players[seat];

    const legal = legalDiscards(st, seat);
    expect(legal.length).toBeGreaterThan(0);
    for (const t of legal) expect(t).toBe(p.knockDrawnTile);

    // K7 回归：AI 必须走 legalDiscards，不能选出锁定集合外的牌
    const choice = chooseDiscard(st, seat);
    expect(choice.tile).toBe(p.knockDrawnTile);
    expect(isKnockLockedOut(st, seat, choice.tile)).toBe(false);
  });
});

describe('敲牌后照常摸牌', () => {
  it('手牌 13 → 14，knockDrawnTile === lastDrawTile，phase = discard，lockedTiles 仍为 13', () => {
    const g = new Game(DEFAULT_RULES, 7008);
    g.start();
    const st = g.state;
    const seat = 3;
    st.players[seat].hand = READY_HAND.slice();
    expect(executeKnock(st, seat)).toBe(true);
    const p = st.players[seat];
    expect(p.hand.length).toBe(13);
    expect(p.lockedTiles.length).toBe(13);

    st.phase = 'draw';
    st.turn = seat;
    g.drawFor(seat);

    expect(p.hand.length).toBe(14);
    expect(p.lockedTiles.length).toBe(13);
    expect(p.knockDrawnTile).toBe(st.lastDrawTile);
    expect(st.phase).toBe('discard');
  });
});

describe('敲牌番型生效', () => {
  it('knocked: true → yaku 含 qiaopai；knocked: false → 不含', () => {
    const ctx = { selfDraw: true, afterKan: false, robKan: false, lastTile: false };
    const withKnock = evaluateWin(WIN_HAND, [], { ...ctx, knocked: true }, DEFAULT_RULES);
    expect(withKnock.win).toBe(true);
    expect(withKnock.yaku.map((y) => y.key)).toContain('qiaopai');

    const withoutKnock = evaluateWin(WIN_HAND, [], { ...ctx, knocked: false }, DEFAULT_RULES);
    expect(withoutKnock.win).toBe(true);
    expect(withoutKnock.yaku.map((y) => y.key)).not.toContain('qiaopai');
  });
});

describe('自动对局端到端：AI 会敲牌', () => {
  it('200 局：全部正常结束、至少一局出现敲牌，且没有原地打转', () => {
    let knockEvents = 0;
    let qiaopaiWins = 0;
    let stalled = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = new Game(DEFAULT_RULES, seed);
      g.start();
      const res = playAutoRound(g);
      if (g.state.events.some((e) => e.type === 'knock')) knockEvents++;
      if (res && res.yakuNames.includes('qiaopai')) qiaopaiWins++;
      // 正常结束 = 和牌（返回结果）或流局（phase=roundEnd）；
      // 若 maxSteps 耗尽原地打转，phase 仍停在 draw/discard/meldCall
      if (!res && g.state.phase !== 'roundEnd') stalled++;
    }
    expect(stalled).toBe(0);
    expect(knockEvents).toBeGreaterThan(0);
    expect(knockEvents + qiaopaiWins).toBeGreaterThan(0);
  }, 60000);
});
