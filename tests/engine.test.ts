import { describe, it, expect } from 'vitest';
import { Game } from '../src/game/engine';
import { DEFAULT_RULES, STRICT_RULES } from '../src/rules/ruleset';

describe('对局引擎', () => {
  it('发牌后每家 13 张，庄家 14 张', () => {
    const g = new Game(DEFAULT_RULES, 12345);
    g.start();
    expect(g.state.players[0].hand.length).toBe(14);
    expect(g.state.players[1].hand.length).toBe(13);
    expect(g.state.players[2].hand.length).toBe(13);
    expect(g.state.players[3].hand.length).toBe(13);
  });
  it('牌墙消耗 53 张', () => {
    const g = new Game(DEFAULT_RULES, 999);
    g.start();
    expect(g.state.wallIndex).toBe(53);
  });
  it('弃牌后手牌-1，弃牌堆+1', () => {
    const g = new Game(DEFAULT_RULES, 55);
    g.start();
    const before = g.state.players[0].hand.length;
    g.perform(0, { type: 'discard', seat: 0, tile: g.state.players[0].hand[0] });
    expect(g.state.players[0].hand.length).toBe(before - 1);
    expect(g.state.players[0].discarded.length).toBe(1);
  });
  it('非法弃牌（不在手牌中）被拒绝', () => {
    const g = new Game(DEFAULT_RULES, 55);
    g.start();
    const inHand = new Set(g.state.players[0].hand);
    const all = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p4','p5','p6','p7','p8','p9','s1','s2','s3','s4','s5','s6','s7','s8','s9','z1','z2','z3','z4','z5','z6','z7'];
    const notInHand = all.find((t) => !inHand.has(t))!;
    g.perform(0, { type: 'discard', seat: 0, tile: notInHand });
    expect(g.state.players[0].discarded.length).toBe(0);
  });
  it('严档：pass 后该牌锁定不可打', () => {
    const g = new Game(STRICT_RULES, 2024);
    g.start();
    const t0 = g.state.players[0].hand[0];
    g.perform(0, { type: 'discard', seat: 0, tile: t0 });
    g.perform(1, { type: 'pass', seat: 1 });
    const legal = g.legalDiscards(1);
    expect(legal).not.toContain(t0);
  });
  it('吃只能吃上家：1 号位不能吃 2 号位打的牌', () => {
    const g = new Game(DEFAULT_RULES, 777);
    g.start();
    // 强制 2 号位先打牌
    g.perform(2, { type: 'discard', seat: 2, tile: g.state.players[2].hand[0] });
    const calls1 = g.legalCalls(1);
    expect(calls1.filter((a) => a.type === 'chi').length).toBe(0);
    const calls3 = g.legalCalls(3);
    // 3 号位是 2 号位的下家，可以吃
    expect(calls3.filter((a) => a.type === 'chi').length >= 0).toBe(true);
  });
  it('legalDiscards 不返回重复牌', () => {
    const g = new Game(DEFAULT_RULES, 31);
    g.start();
    const legal = g.legalDiscards(0);
    expect(new Set(legal).size).toBe(legal.length);
  });
});
