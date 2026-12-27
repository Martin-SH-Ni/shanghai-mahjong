import type { Tile } from '../tiles/tiles';
import { sortTiles, countTiles } from '../tiles/tiles';
import type { GameState, Action, Meld } from './state';
import { createGame, deal, drawTile, discardTile, logEvent } from './state';
import { generateCalls, generateSelfActions, legalDiscards, mustMeldNow } from './actions';
import { evaluateWin } from '../rules/yaku';
import { settle, type ScoreResult } from '../rules/scoring';
import type { MeldSet } from '../rules/decompose';

export interface RoundResult {
  winners: number[];
  selfDraw: boolean;
  scores: ScoreResult;
  yakuNames: string[];
  totalFan: number;
  dealerRepeat: boolean;
}

export type GameListener = (state: GameState) => void;

export class Game {
  state: GameState;
  listeners: GameListener[] = [];

  constructor(rules?: GameState['rules'], seed?: number) {
    this.state = createGame(rules, seed);
  }

  on(fn: GameListener): void { this.listeners.push(fn); }
  emit(): void { for (const l of this.listeners) l(this.state); }

  start(): void { deal(this.state); this.emit(); }

  /** 当前是否处于等待他人响应（吃碰杠胡）的状态 */
  get awaitingCalls(): boolean { return this.state.phase === 'meldCall'; }

  /** 当前可行动玩家 */
  get currentSeat(): number { return this.state.turn; }

  legalCalls(seat: number): Action[] {
    const calls = generateCalls(this.state, seat);
    // 只有真正能和牌时才提供 ron / 自摸动作
    return calls.filter((a) => {
      if (a.type !== 'ron') return true;
      return this.canWin(seat, false);
    });
  }

  /** 敲麻：mustMeld 档下该座位此刻是否有必须响应的吃/碰/杠 */
  mustMeld(seat: number): boolean {
    return mustMeldNow(this.state, generateCalls(this.state, seat));
  }

  /** 非破坏性和牌判定：不写日志、不改状态 */
  canWin(seat: number, selfDraw: boolean): boolean {
    const st = this.state;
    const p = st.players[seat];
    const melds: MeldSet[] = p.melds.map((m) => ({
      type: m.type === 'chi' ? 'chi' : m.type === 'pon' ? 'pon' : 'kan',
      tiles: m.tiles,
    }));
    const isLast = st.wallIndex >= st.wallEnd;
    // 荣和时把「被胡的那张牌」加入手牌
    const hand = selfDraw ? p.hand : p.hand.concat(st.pendingDiscard ? [st.pendingDiscard.tile] : []);
    const res = evaluateWin(hand, melds, {
      selfDraw,
      afterKan: selfDraw && st.afterKan,
      robKan: !selfDraw && st.robKanCandidate !== undefined,
      lastTile: selfDraw && isLast,
      lastDiscard: !selfDraw && isLast,
    }, st.rules);
    return res.win && res.totalFan >= st.rules.minFanToWin;
  }

  legalSelfActions(seat: number): Action[] {
    return generateSelfActions(this.state, seat).filter((a) => {
      if (a.type !== 'zimo') return true;
      return this.canWin(seat, true);
    });
  }

  legalDiscards(seat: number): Tile[] { return legalDiscards(this.state, seat); }

  /** 执行一个动作。返回 null 表示还在等其他人响应；返回 RoundResult 表示本局结束 */
  perform(seat: number, action: Action): RoundResult | null {
    const st = this.state;
    switch (action.type) {
      case 'discard': {
        if (!action.tile) return null;
        discardTile(st, seat, action.tile);
        this.emit();
        return null;
      }
      case 'chi': case 'pon': case 'shouminkan': case 'ankan': case 'bu': {
        this.applyMeld(seat, action);
        this.emit();
        return null;
      }
      case 'zimo': {
        const res = this.checkWin(seat, true, action.tile);
        if (res) { this.emit(); return res; }
        return null;
      }
      case 'ron': {
        const res = this.checkWin(seat, false, action.tile);
        if (res) { this.emit(); return res; }
        return null;
      }
      case 'pass': {
        if (this.mustMeld(seat)) return null;
        const pend = st.pendingDiscard;
        if (pend) {
          if (!st.passed.has(seat)) st.passed.set(seat, new Set());
          st.passed.get(seat)!.add(pend.tile);
        }
        this.emit();
        return null;
      }
    }
    return null;
  }

  applyMeld(seat: number, action: Action): void {
    const st = this.state;
    const p = st.players[seat];
    const pend = st.pendingDiscard!;
    const t = action.tile!;
    let meld: Meld | null = null;

    if (action.type === 'chi') {
      const combo = action.combo!;
      const need = combo.filter((x) => x !== t);
      for (const x of need) p.hand.splice(p.hand.indexOf(x), 1);
      meld = { type: 'chi', tiles: combo.slice(), from: pend.from };
      p.hand = sortTiles(p.hand);
      p.melds.push(meld);
      logEvent(st, 'chi', { seat, tile: t, message: `${seat}号位吃 ${t}` });
    } else if (action.type === 'pon') {
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      meld = { type: 'pon', tiles: [t, t, t], from: pend.from };
      p.hand = sortTiles(p.hand);
      p.melds.push(meld);
      logEvent(st, 'pon', { seat, tile: t, message: `${seat}号位碰 ${t}` });
    } else if (action.type === 'shouminkan') {
      // 手中 3 张 + 他人打的第 4 张 → 明杠（无补张）
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      meld = { type: 'kan', tiles: [t, t, t, t], from: pend.from };
      p.hand = sortTiles(p.hand);
      p.melds.push(meld);
      logEvent(st, 'kan', { seat, tile: t, message: `${seat}号位明杠 ${t}` });
      this.afterMeld(seat);
      return;
    } else if (action.type === 'ankan') {
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      meld = { type: 'kan', tiles: [t, t, t, t], concealed: true, from: seat };
      p.hand = sortTiles(p.hand);
      p.melds.push(meld);
      logEvent(st, 'ankan', { seat, tile: t, message: `${seat}号位暗杠 ${t}` });
      this.afterMeld(seat);
      return;
    } else if (action.type === 'bu') {
      // 补杠：从手中移除 1 张，加入已有碰的刻子
      p.hand.splice(p.hand.indexOf(t), 1);
      const m = p.melds.find((x) => x.type === 'pon' && x.tiles[0] === t);
      if (m) { m.tiles.push(t); m.type = 'kan'; m.added = true; }
      p.hand = sortTiles(p.hand);
      logEvent(st, 'bu', { seat, tile: t, message: `${seat}号位补杠 ${t}` });
      this.afterMeld(seat);
      return;
    }
    if (meld) {
      p.melds.push(meld);
    }
    // 吃完碰杠后轮到自己摸牌
    st.pendingDiscard = undefined;
    st.phase = 'draw';
    st.turn = seat;
    this.drawFor(seat);
  }

  afterMeld(seat: number): void {
    const st = this.state;
    st.pendingDiscard = undefined;
    st.phase = 'draw';
    st.turn = seat;
    st.afterKan = true;
    this.drawFor(seat);
  }

  drawFor(seat: number): void {
    const st = this.state;
    const t = drawTile(st, seat);
    if (!t) {
      st.phase = 'roundEnd';
      logEvent(st, 'wall_exhausted', { message: '牌墙摸完，流局' });
      this.emit();
      return;
    }
    logEvent(st, 'draw', { seat, tile: t, message: `${seat}号位摸牌` });
  }

  checkWin(seat: number, selfDraw: boolean, tile?: Tile): RoundResult | null {
    const st = this.state;
    const p = st.players[seat];
    const melds: MeldSet[] = p.melds.map((m) => ({
      type: m.type === 'chi' ? 'chi' : m.type === 'pon' ? 'pon' : 'kan',
      tiles: m.tiles,
    }));
    const isLast = st.wallIndex >= st.wallEnd;
    // 荣和时把「被胡的那张牌」加入手牌
    const winTile = tile ?? (st.pendingDiscard ? st.pendingDiscard.tile : undefined);
    const hand = selfDraw ? p.hand : p.hand.concat(winTile ? [winTile] : []);
    const res = evaluateWin(hand, melds, {
      selfDraw,
      afterKan: selfDraw && st.afterKan,
      robKan: !selfDraw && st.robKanCandidate !== undefined,
      lastTile: selfDraw && isLast,
      lastDiscard: !selfDraw && isLast,
    }, st.rules);
    if (!res.win) return null;
    if (res.totalFan < st.rules.minFanToWin) return null;

    const winners = [seat];
    const discarder = selfDraw ? -1 : (st.pendingDiscard ? st.pendingDiscard.from : seat);
    const scores = settle(winners, discarder, st.dealer, selfDraw, res, st.rules);
    for (const e of scores.entries) st.players[e.seat].score += e.delta;

    const dealerRepeat = seat === st.dealer && res.totalFan >= st.rules.dealerRepeatMinFan;
    const out: RoundResult = {
      winners,
      selfDraw,
      scores,
      yakuNames: res.yaku.map((y) => y.key),
      totalFan: res.totalFan,
      dealerRepeat,
    };
    st.phase = 'roundEnd';
    logEvent(st, 'win', { seat, tile, data: { fan: res.totalFan }, message: `${seat}号位和牌，${res.totalFan}番` });
    return out;
  }

  nextRound(): void {
    const st = this.state;
    const dealer = st.dealerRepeat ? st.dealer : (st.dealer + 1) % 4;
    const next: GameState = createGame(st.rules, st.seed);
    next.dealer = dealer;
    next.roundNumber = st.roundNumber + 1;
    next.players = st.players.map((p, i) => ({ ...p, hand: [], melds: [], discarded: [], isDealer: i === dealer }));
    next.dealerRepeat = st.dealerRepeat;
    this.state = next;
    deal(next);
    this.emit();
  }
}
