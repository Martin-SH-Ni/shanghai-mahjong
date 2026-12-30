import type { Tile } from '../tiles/tiles';
import { sortTiles, countTiles, shuffle, fullDeck, mulberry32 } from '../tiles/tiles';
import type { GameState, Action, Meld } from './state';
import { createGame, deal, drawTile, discardTile, logEvent } from './state';
import { generateCalls, generateSelfActions, legalDiscards, mustMeldNow, canKnock, executeKnock, isKnockLockedOut } from './actions';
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
  /** start() 已调用次数：同一实例连续多局时用来生成不同的牌墙 */
  private starts = 0;

  constructor(rules?: GameState['rules'], seed?: number) {
    this.state = createGame(rules, seed);
  }

  on(fn: GameListener): void { this.listeners.push(fn); }
  emit(): void { for (const l of this.listeners) l(this.state); }

  /** 重置并重新发一局：同一个 Game 实例可以连续跑多局（牌墙指针/手牌/副露/事件全部清零） */
  start(): void {
    const st = this.state;
    // 第一局与 createGame 使用同一个种子，后续每局换一个派生种子，避免每局牌墙完全相同
    const rng = st.seed !== undefined ? mulberry32((st.seed + this.starts * 7919) >>> 0) : Math.random;
    this.starts++;
    st.wall = shuffle(fullDeck(), rng);
    st.wallIndex = 0;
    st.wallEnd = st.wall.length;
    for (const p of st.players) {
      p.hand = [];
      p.melds = [];
      p.discarded = [];
      p.knocked = false;
      p.lockedTiles = [];
      p.knockStandingTile = undefined;
      p.knockAt = undefined;
      p.isDealer = p.seat === st.dealer;
    }
    st.pendingDiscard = undefined;
    st.afterKan = false;
    // 流局标记必须每局重置（否则上一局的流局会带进下一局）
    st.exhaustive = false;
    st.lastDrawTile = undefined;
    st.robKanCandidate = undefined;
    st.calls = new Map();
    st.passed = new Map();
    st.events = [];
    st.dealerRepeat = false;
    deal(st);
    this.emit();
  }

  /** 当前是否处于等待他人响应（吃碰杠胡）的状态 */
  get awaitingCalls(): boolean { return this.state.phase === 'meldCall'; }

  /** 当前可行动玩家 */
  get currentSeat(): number { return this.state.turn; }

  legalCalls(seat: number): Action[] {
    const calls = generateCalls(this.state, seat);
    // 只有真正能和牌时才提供 ron / 自摸动作
    const actions = calls.filter((a) => {
      if (a.type !== 'ron') return true;
      return this.canWin(seat, false);
    });
    // 敲牌：自己回合摸牌前、已听牌且手牌 13 张时可以宣告敲牌
    if (this.state.phase === 'draw' && this.state.turn === seat && canKnock(this.state, seat)) {
      actions.push({ type: 'knock', seat } as unknown as Action);
    }
    return actions;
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
      knocked: p.knocked,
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
    // 敲牌窗口关闭
    st.knockWindow = false;
    // 敲牌：'knock' 不在 ActionType 联合类型内（不修改 state.ts），用宽松比较处理
    if ((action as { type: string }).type === 'knock') {
      if (!executeKnock(st, seat)) {
        throw new Error('非法敲牌');
      }
      // 敲牌 = 宣告「我已听，别碰」：锁定原 13 张，只能打出本回合新摸到的那张。
      // 敲牌后回到宣告者自己的回合，进入「摸牌前」窗口。
      st.pendingDiscard = undefined;
      st.phase = 'draw';
      st.turn = seat;
      // 敲牌后进入「摸牌前」窗口：轮到的玩家可选择宣告敲牌
      st.knockWindow = true;
      logEvent(st, 'knock', { seat, message: `${seat}号位敲牌` });
      this.emit();
      return null;
    }
    switch (action.type) {
      case 'discard': {
        if (!action.tile) return null;
        // 已敲牌：只能打出锁定集合里的牌
        if (isKnockLockedOut(st, seat, action.tile)) return null;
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
      logEvent(st, 'chi', { seat, tile: t, message: `${seat}号位吃 ${t}` });
    } else if (action.type === 'pon') {
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      meld = { type: 'pon', tiles: [t, t, t], from: pend.from };
      p.hand = sortTiles(p.hand);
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
    // 吃完碰杠后手牌张数已正确，直接进入出牌阶段（不补牌）
    st.pendingDiscard = undefined;
    st.phase = 'discard';
    st.turn = seat;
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
      // 流局（荒庄）：本局不计分，庄家连庄
      st.exhaustive = true;
      st.dealerRepeat = true;
      logEvent(st, 'wall_exhausted', { message: '牌墙摸完，流局' });
      this.emit();
      return;
    }
    // 已敲牌的玩家：摸到的牌是唯一允许打出的牌，记到 knockDrawnTile
    if (st.players[seat].knocked) {
      st.players[seat].knockDrawnTile = t;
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
      knocked: p.knocked,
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
    this.starts++;
    const dealer = st.dealerRepeat ? st.dealer : (st.dealer + 1) % 4;
    const nextSeed = st.seed !== undefined ? ((st.seed + this.starts * 7919 + 104729) >>> 0) : undefined;
    const next: GameState = createGame(st.rules, nextSeed);
    next.dealer = dealer;
    next.roundNumber = st.roundNumber + 1;
    next.players = st.players.map((p, i) => ({ ...p, hand: [], melds: [], discarded: [], knocked: false, lockedTiles: [], knockStandingTile: undefined, knockAt: undefined, isDealer: i === dealer }));
    next.dealerRepeat = st.dealerRepeat;
    this.state = next;
    deal(next);
    this.emit();
  }
}
