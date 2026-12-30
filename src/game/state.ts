import type { Tile } from '../tiles/tiles';
import { fullDeck, shuffle, sortTiles, mulberry32 } from '../tiles/tiles';
import type { MeldSet } from '../rules/decompose';
import type { RuleSet } from '../rules/ruleset';
import { DEFAULT_RULES } from '../rules/ruleset';

export type ActionType = 'chi' | 'pon' | 'kan' | 'ankan' | 'shouminkan' | 'bu' | 'ron' | 'zimo' | 'discard' | 'pass';

export interface Action {
  type: ActionType;
  /** 副露用到的牌（被吃/碰/杠的那张来自他人手牌） */
  tile?: Tile;
  /** 吃时选用的组合 */
  combo?: Tile[];
  /** 副露后手中的暗牌 */
  fromHand?: Tile[];
  seat: number;
}

export interface Meld {
  type: 'chi' | 'pon' | 'kan';
  tiles: Tile[];
  /** 暗杠标记 */
  concealed?: boolean;
  /** 补杠（加杠）标记 */
  added?: boolean;
  from: number;
}

export interface PlayerState {
  seat: number;
  hand: Tile[];
  melds: Meld[];
  /** 手牌中被杠走的牌（记录用） */
  discarded: Tile[];
  score: number;
  isDealer: boolean;
  /** 是否已敲牌（锁定手牌） */
  knocked: boolean;
  /** 敲牌后被锁定的牌集合 */
  lockedTiles: Tile[];
  knockedTiles?: Tile[];
  knockDrawnTile?: Tile;
  /** 敲牌时「立起来」的那张牌（视觉标记用）：锁定手牌里代表敲牌状态的一张 */
  knockStandingTile?: Tile;
  /** 敲牌动作发生的时刻（毫秒时间戳），供渲染层做立牌动画的起始时间 */
  knockAt?: number;
  /** 当前摸到的牌 */
  drawnTile?: Tile;
}

export type Phase =
  | 'dealing' | 'draw' | 'discard' | 'meldCall' | 'kanRob' | 'win'
  | 'roundEnd' | 'gameEnd';

export interface GameEvent {
  type: string;
  seat?: number;
  tile?: Tile;
  data?: any;
  message: string;
}

export interface GameState {
  rules: RuleSet;
  players: PlayerState[];
  wall: Tile[];
  wallIndex: number;
  wallEnd: number;
  phase: Phase;
  turn: number;
  dealer: number;
  roundWind: number;
  /** 当前待处理的牌（他人打出的牌） */
  pendingDiscard?: { tile: Tile; from: number };
  /** 本轮可响应吃/碰/杠/胡的玩家及动作 */
  calls: Map<number, Action[]>;
  /** 已经放弃（pass）过本轮的牌 → 严档锁定 */
  passed: Map<number, Set<Tile>>;
  lastDrawTile?: Tile;
  afterKan: boolean;
  robKanCandidate?: { seat: number; tile: Tile };
  events: GameEvent[];
  roundNumber: number;
  dealerRepeat: boolean;
  seed?: number;
  /** 敲牌窗口：摸牌前、轮到的玩家可选择宣告敲牌 */
  knockWindow?: boolean;
  /** 本局是否为流局（牌墙摸完） */
  exhaustive?: boolean;
}

export function createGame(rules: RuleSet = DEFAULT_RULES, seed?: number): GameState {
  const rng = seed !== undefined ? mulberry32(seed) : Math.random;
  const wall = shuffle(fullDeck(), rng);
  const players: PlayerState[] = [0, 1, 2, 3].map((seat) => ({
    seat,
    hand: [],
    melds: [],
    discarded: [],
    score: 0,
    isDealer: seat === 0,
    knocked: false,
    lockedTiles: [],
  }));
  const state: GameState = {
    rules,
    players,
    wall,
    wallIndex: 0,
    wallEnd: wall.length,
    phase: 'dealing',
    turn: 0,
    dealer: 0,
    roundWind: 0,
    calls: new Map(),
    passed: new Map(),
    events: [],
    roundNumber: 1,
    dealerRepeat: false,
    afterKan: false,
    exhaustive: false,
    seed,
  };
  return state;
}

export function deal(state: GameState): void {
  for (let i = 0; i < 13; i++) {
    for (let round = 0; round < 4; round++) {
      const seat = (state.dealer + round) % 4;
      const t = state.wall[state.wallIndex++];
      state.players[seat].hand.push(t);
    }
  }
  // 庄家 14 张
  state.players[state.dealer].hand.push(state.wall[state.wallIndex++]);
  for (const p of state.players) p.hand = sortTiles(p.hand);
  // 庄家发到 14 张，可直接出牌；其他三家 13 张，需先摸牌
  state.phase = 'discard';
  state.turn = state.dealer;
  logEvent(state, 'deal', { data: { dealer: state.dealer }, message: `发牌完成，庄家：${state.dealer}号位` });
}

export function logEvent(state: GameState, type: string, opts: { seat?: number; tile?: Tile; data?: any; message: string }): void {
  state.events.push({ type, seat: opts.seat, tile: opts.tile, data: opts.data, message: opts.message });
}

export function drawTile(state: GameState, seat: number): Tile | undefined {
  if (state.wallIndex >= state.wallEnd) return undefined;
  // 先取牌（不改动指针），牌墙取不到牌时直接返回，绝不把 undefined 推进手牌
  const idx = state.afterKan ? state.wallEnd - 1 : state.wallIndex;
  const t = state.wall[idx];
  if (t === undefined) return undefined;
  if (state.afterKan) state.wallEnd--; else state.wallIndex++;
  const p = state.players[seat];
  p.hand.push(t);
  p.hand = sortTiles(p.hand);
  state.lastDrawTile = t;
  p.drawnTile = t;
  state.turn = seat;
  state.phase = 'discard';
  return t;
}

export function discardTile(state: GameState, seat: number, tile: Tile): boolean {
  const p = state.players[seat];
  // 严档：pass 过该牌则锁定不可打
  const locked = state.passed.get(seat);
  if (state.rules.lockAfterPass && locked && locked.has(tile)) return false;
  const idx = p.hand.indexOf(tile);
  if (idx < 0) return false;
  p.hand.splice(idx, 1);
  p.hand = sortTiles(p.hand);
  p.discarded.push(tile);
  p.drawnTile = undefined;
  state.pendingDiscard = { tile, from: seat };
  state.calls = new Map();
  state.afterKan = false;
  state.phase = 'meldCall';
  logEvent(state, 'discard', { seat, tile, message: `${seat}号位打出 ${tile}` });
  return true;
}
