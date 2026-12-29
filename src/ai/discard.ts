import type { Tile } from '../tiles/tiles';
import { countTiles, rankOf, suitOf, isHonor, isTerminal } from '../tiles/tiles';
import { shanten, waits } from './shanten';
import type { GameState, Action } from '../game/state';
import { legalDiscards } from '../game/actions';

export interface DiscardChoice {
  tile: Tile;
  /** 打出后的向听数 */
  shanten: number;
  /** 保留的听牌张数 */
  waits: number;
  /** 危险度 0~100，越低越安全 */
  danger: number;
  score: number;
}

/** 评估某张牌被其他家打出的危险度（基于各家副露情况与现物计数） */
export function dangerScore(state: GameState, seat: number, tile: Tile): number {
  const others = state.players.filter((p) => p.seat !== seat);
  let danger = 10;
  const c = countTiles(tile ? [tile] : []);
  const visible = state.players
    .filter((p) => p.seat !== seat)
    .flatMap((p) => p.hand.concat(p.melds.flatMap((m) => m.tiles)));
  const seen = countTiles(visible);
  const total = seen.get(tile) || 0;
  // 剩余可见张数越多越安全
  danger += (4 - total) * 8;
  // 中张比幺张安全
  if (!isHonor(tile)) {
    const r = rankOf(tile);
    if (r >= 3 && r <= 7) danger -= 6;
    if (isTerminal(tile)) danger += 6;
  } else {
    danger += 2;
  }
  // 有人已副露（鸣牌）则该门危险
  const suit = suitOf(tile);
  for (const p of others) {
    const meldSuits = p.melds.map((m) => suitOf(m.tiles[0]));
    if (meldSuits.includes(suit)) danger += 20;
    if (p.melds.length >= 2) danger += 10;
  }
  void c;
  return Math.max(0, Math.min(100, danger));
}

/** 选择最优弃牌 */
export function chooseDiscard(state: GameState, seat: number): DiscardChoice {
  const p = state.players[seat];
  const hand = p.hand.slice();
  // 候选牌必须是合法弃牌（严档 pass 锁定 + 敲牌锁定）
  const legal = legalDiscards(state, seat);
  const unique = legal.length > 0 ? legal.slice() : Array.from(new Set(hand));
  const currentShanten = shanten(hand);

  const candidates: DiscardChoice[] = [];
  for (const t of unique) {
    const rest = hand.filter((x) => x !== t);
    const s = shanten(rest);
    const w = s === 0 ? waits(rest).length : 0;
    const danger = dangerScore(state, seat, t);
    // 打牌得分：向听越小越好，听牌张数越多越好，危险越低越好
    const score = (-s) * 40 + w * 12 - danger * 0.35;
    candidates.push({ tile: t, shanten: s, waits: w, danger, score });
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0] ?? { tile: hand[0], shanten: currentShanten, waits: 0, danger: 0, score: 0 };
  return best;
}

/** 副露决策：是否吃/碰/杠 */
export function chooseCall(state: GameState, seat: number, actions: Action[]): Action | null {
  if (actions.length === 0) return null;
  const p = state.players[seat];
  const hand = p.hand.slice();

  const ron = actions.find((a) => a.type === 'ron');
  if (ron) {
    // 能胡就胡（除非是低番且严格档）
    return ron;
  }

  // 敲牌：宣告听牌并锁定手牌。仅在已听牌时考虑，且听牌张数越多越值得敲
  const knock = actions.find((a) => (a as { type: string }).type === 'knock');
  if (knock) {
    if (shanten(hand) === 0) {
      const w = waits(hand).length;
      // 听牌张数 >= 2 才敲；只有 1 张听牌时不敲（太容易被打）
      if (w >= 2) return knock as Action;
    }
  }

  const pon = actions.find((a) => a.type === 'pon');
  const chi = actions.find((a) => a.type === 'chi');
  const kan = actions.find((a) => a.type === 'shouminkan');
  const tile = actions[0].tile!;

  // 有杠优先（除非会破坏听牌）
  if (kan) {
    const rest = hand.filter((x) => x !== tile);
    if (shanten(rest) <= 1) return kan;
  }

  // 碰：碰后向听数不增加才碰
  if (pon) {
    const rest = hand.filter((x) => x !== tile).concat([tile, tile]);
    const s = shanten(rest);
    const before = shanten(hand);
    if (s <= before) return pon;
  }

  // 吃：仅当上家打出的牌能大幅改善牌型时
  if (chi) {
    const combo = chi.combo!;
    const need = combo.filter((x) => x !== tile);
    const rest = hand.filter((x) => x !== need[0]).filter((x) => x !== need[1]);
    const s = shanten(rest);
    const before = shanten(hand);
    if (s < before) return chi;
  }

  // 敲麻核心规则：严档(mustMeld)下有吃/碰/杠就必须鸣牌，不能 pass
  if (state.rules.mustMeld) {
    if (pon) return pon;                     // 有碰先碰
    if (chi) return chi;                     // 再吃
    if (kan) return kan as Action;           // 最后杠
  }

  return null;
}
