import type { Tile } from '../tiles/tiles';
import { countTiles, rankOf, suitOf, isHonor, isRedDragon } from '../tiles/tiles';
import type { Action, GameState, PlayerState } from './state';

/** 生成某玩家对「上家打出的牌」可执行的所有动作 */
export function generateCalls(state: GameState, seat: number): Action[] {
  const out: Action[] = [];
  const pend = state.pendingDiscard;
  if (!pend) return out;
  const p = state.players[seat];
  const t = pend.tile;

  // 吃：只能吃上家
  if (pend.from === (seat + 3) % 4 && !isHonor(t)) {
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
  if (n >= 2 && canPon) {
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

/** 敲麻核心：mustMeld 档下只要存在吃/碰/杠选项就必须鸣牌 */
export function mustMeldNow(state: GameState, actions: Action[]): boolean {
  if (!state.rules.mustMeld) return false;
  return actions.some((a) => a.type === 'chi' || a.type === 'pon' || a.type === 'shouminkan');
}

/** 计算某玩家的合法弃牌列表（考虑严档锁定） */
export function legalDiscards(state: GameState, seat: number): Tile[] {
  const p = state.players[seat];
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
