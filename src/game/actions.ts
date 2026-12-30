import type { Tile } from '../tiles/tiles';
import { countTiles, rankOf, suitOf, isHonor, isRedDragon } from '../tiles/tiles';
import type { Action, GameState, PlayerState } from './state';
import { enumerateDecompositions, tileFromId } from '../rules/decompose';

/** 生成某玩家对「上家打出的牌」可执行的所有动作 */
export function generateCalls(state: GameState, seat: number): Action[] {
  const out: Action[] = [];
  const pend = state.pendingDiscard;
  if (!pend) return out;
  const p = state.players[seat];
  const t = pend.tile;

  // 已敲牌：手牌已锁定，不再鸣牌（吃/碰/明杠），也不能重复敲牌，只保留荣和。
  // （knock 动作由 engine.legalCalls 通过 canKnock 生成，canKnock 内部已排除已敲牌者）
  const knocked = p.knocked;

  // 吃：只能吃上家
  if (!knocked && pend.from === (seat + 3) % 4 && !isHonor(t)) {
    const r = rankOf(t);
    const s = suitOf(t);
    if (s !== 'z' && r >= 2 && r <= 8) {
      const combos: Tile[][] = [];
      if (r >= 3) combos.push([tileOf(s, r - 2), tileOf(s, r - 1), t]);
      combos.push([tileOf(s, r - 1), t, tileOf(s, r + 1)]);
      if (r <= 7) combos.push([t, tileOf(s, r + 1), tileOf(s, r + 2)]);
      for (const combo of combos) {
        const need = combo.filter((x) => x !== t);
        if (hasAll(p.hand, need)) {
          out.push({ type: 'chi', tile: t, combo, seat });
        }
      }
    }
  }

  // 碰 / 明杠：任意家
  const c = countTiles(p.hand);
  const n = c.get(t) || 0;
  const canPon = !isRedDragon(t) || state.rules.specialTiles.redDragon !== 'none';
  if (!knocked && n >= 2 && canPon) {
    out.push({ type: 'pon', tile: t, seat });
    if (n >= 3) {
      out.push({ type: 'shouminkan', tile: t, seat });
    }
  }

  // 荣和
  if (state.rules.allowRon) {
    out.push({ type: 'ron', tile: t, seat });
  }
  return out;
}

/** 生成该玩家在自己回合（已摸牌）可执行的动作 */
export function generateSelfActions(state: GameState, seat: number): Action[] {
  const out: Action[] = [];
  const p = state.players[seat];
  if (p.knocked) {
    if (state.rules.allowSelfDraw) out.push({ type: 'zimo', seat });
    return out;
  }
  const c = countTiles(p.hand);
  // 暗杠
  for (const [t, n] of c) {
    if (n === 4) out.push({ type: 'ankan', tile: t, seat });
  }
  // 补杠：已有碰的刻子 + 手中第 4 张
  for (const m of p.melds) {
    if (m.type === 'pon' && m.tiles.length === 3) {
      const t = m.tiles[0];
      if ((c.get(t) || 0) >= 1) out.push({ type: 'bu', tile: t, seat });
    }
  }
  // 自摸
  if (state.rules.allowSelfDraw) {
    out.push({ type: 'zimo', seat });
  }
  return out;
}

function tileOf(s: 'm' | 'p' | 's', r: number): Tile {
  return s + String(r);
}

export function hasAll(hand: Tile[], need: Tile[]): boolean {
  const c = countTiles(hand);
  const tmp = new Map(c);
  for (const t of need) {
    const n = tmp.get(t) || 0;
    if (n <= 0) return false;
    tmp.set(t, n - 1);
  }
  return true;
}

/** 严档：该玩家是否曾对本轮牌 pass（用于锁定） */
export function isLocked(state: GameState, seat: number, tile: Tile): boolean {
  if (!state.rules.lockAfterPass) return false;
  const s = state.passed.get(seat);
  return !!s && s.has(tile);
}

/** 已敲牌的玩家只能打出锁定集合里的牌 */
export function isKnockLockedOut(state: GameState, seat: number, tile: Tile): boolean {
  const p = state.players[seat];
  if (!p.knocked) return false;
  return p.knockDrawnTile !== tile;
}

/** 敲麻核心：mustMeld 档下只要存在吃/碰/杠选项就必须鸣牌 */
export function mustMeldNow(state: GameState, actions: Action[]): boolean {
  if (!state.rules.mustMeld) return false;
  return actions.some((a) => a.type === 'chi' || a.type === 'pon' || a.type === 'shouminkan');
}

/** 计算某玩家的合法弃牌列表（考虑严档锁定 + 敲牌锁定） */
export function legalDiscards(state: GameState, seat: number): Tile[] {
  const p = state.players[seat];
  if (p.knocked) {
    const d = p.knockDrawnTile;
    if (d === undefined) return [];
    return p.hand.includes(d) ? [d] : [];
  }
  const seen = new Set<Tile>();
  const all: Tile[] = [];
  const out: Tile[] = [];
  for (const t of p.hand) {
    if (seen.has(t)) continue;
    seen.add(t);
    all.push(t);
    if (isLocked(state, seat, t)) continue;
    out.push(t);
  }
  return out.length > 0 ? out : all;
}

export function playerHandSize(p: PlayerState): number {
  return p.hand.length + p.melds.length * 3;
}

/** 全部 34 种牌型（枚举「补一张」的候选牌用） */
const ALL_TILE_TYPES: Tile[] = Array.from({ length: 34 }, (_, i) => tileFromId(i));

/**
 * 敲牌（Knock）判定：
 * - 必须启用敲牌机制
 * - 必须尚未敲过
 * - 手牌必须是 13 张（尚未摸牌）
 * - 若 knockRequiresReadyHand 为 true，必须已经听牌
 *
 * 听牌判定：13 张手牌 + 任意一张牌能凑成成型手牌。
 * 注意：这里用 13 张去凑 14 张（补 1 张后必须用完 14 张且四面子一雀头），
 * 所以判据是「存在某张牌使得 14 张能被 decompose 分解」。
 *
 * 敲牌的最终语义：
 * - 触发时机：手牌 13 张（还没摸牌）且已听牌。
 * - 效果：宣告听牌并锁定手牌组合，lockedTiles = 敲牌瞬间的 13 张手牌。
 * - 敲牌时被打出的这张牌本轮不再被吃碰杠荣和响应。
 * - 敲牌后回到正常流程：轮到自己照常摸牌（摸到的牌加入 lockedTiles），
 *   但只能打出 lockedTiles 里的牌。
 * - 和牌时若该玩家已敲牌，番型加 qiaopai（+1 番）。
 */
export function canKnock(state: GameState, seat: number): boolean {
  if (!state.rules.allowKnock) return false;
  const p = state.players[seat];
  if (p.knocked) return false;
  if (p.hand.length !== 13) return false;
  if (!state.rules.knockRequiresReadyHand) return true;
  return isReadyHand(p.hand, p.melds.length);
}

/** 手牌是否处于听牌状态（13 张暗牌 + 副露，能在补一张后成型） */
export function isReadyHand(hand: Tile[], meldCount: number): boolean {
  // 副露占用的面子数越多，需要的暗牌越少
  const need = 4 - meldCount;
  if (need < 0) return false;
  // 暗牌数应为 need*3 + 1（13 - 3*副露数）
  const expectLen = need * 3 + 1;
  if (hand.length !== expectLen) return false;
  // 枚举「补一张」的候选牌：补完共 need*3+2 张，必须能拆成 need 个面子 + 一个雀头
  const counts = countTiles(hand);
  for (const t of ALL_TILE_TYPES) {
    if ((counts.get(t) || 0) >= 4) continue; // 已有 4 张的牌不可能再摸到
    if (enumerateDecompositions(hand.concat([t]), meldCount).length > 0) return true;
  }
  return false;
}

/** 同点数时的花色优先级：万 > 筒 > 条 */
const SUIT_PRIORITY: Record<string, number> = { m: 3, p: 2, s: 1 };

function suitPriority(t: Tile): number {
  const p = SUIT_PRIORITY[suitOf(t)];
  return p === undefined ? 0 : p;
}

/**
 * 挑出敲牌时要「立起来」的那张牌。完全确定性、无随机数，与传入手牌的顺序无关：
 * 1. 优先字牌（z1..z7）；有多张字牌时取点数最大的一张（z7 > z6 > ... > z1）
 * 2. 没有字牌时取数牌里点数最大的一张；点数相同按花色 万 > 筒 > 条（m9 > p9 > s9）
 * 3. 兜底：手牌第一张；手牌为空返回 undefined
 */
export function pickStandingTile(hand: Tile[]): Tile | undefined {
  if (hand.length === 0) return undefined;
  let bestHonor: Tile | undefined;
  let bestSuited: Tile | undefined;
  for (const t of hand) {
    const r = rankOf(t);
    if (isHonor(t)) {
      if (bestHonor === undefined || r > rankOf(bestHonor)) bestHonor = t;
      continue;
    }
    if (bestSuited === undefined) {
      bestSuited = t;
      continue;
    }
    const br = rankOf(bestSuited);
    if (r > br || (r === br && suitPriority(t) > suitPriority(bestSuited))) bestSuited = t;
  }
  return bestHonor ?? bestSuited ?? hand[0];
}

/** 执行敲牌：锁定当前手牌快照 */
export function executeKnock(state: GameState, seat: number): boolean {
  if (!canKnock(state, seat)) return false;
  const p = state.players[seat];
  p.knocked = true;
  p.lockedTiles = p.hand.slice();
  p.knockedTiles = p.hand.slice();
  p.knockDrawnTile = undefined;
  p.knockStandingTile = pickStandingTile(p.hand);
  p.knockAt = Date.now();
  return true;
}

/**
 * 听牌时的「待牌列表」：13 张手牌（已听牌）补上哪几张牌能和牌。
 *
 * 与 `src/ai/shanten.ts` 的 `waits()` 不同：`waits()` 只处理 14 张手牌，
 * 对 13 张听牌手牌会返回空数组，所以人类 UI 的听牌提示必须用本函数。
 *
 * @param hand       本家暗牌（13 张，已听牌）
 * @param meldCount  已副露的面子数
 * @returns 能和牌的牌型列表（已按牌序排列）；不是听牌则返回空数组
 */
export function readyWaits(hand: Tile[], meldCount: number): Tile[] {
  const out: Tile[] = [];
  const counts = countTiles(hand);
  for (const t of ALL_TILE_TYPES) {
    if ((counts.get(t) || 0) >= 4) continue; // 已有 4 张的牌不可能再摸到
    if (enumerateDecompositions(hand.concat([t]), meldCount).length > 0) out.push(t);
  }
  return out;
}
