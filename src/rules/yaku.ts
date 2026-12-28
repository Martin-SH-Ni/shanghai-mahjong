import type { Tile } from '../tiles/tiles';
import { isHonor, isTerminal, rankOf, suitOf, countTiles, HONOR_TILES } from '../tiles/tiles';
import { enumerateDecompositions, type MeldSet, type Decomposition } from './decompose';
import type { RuleSet } from './ruleset';
import { YAKU_NAMES } from './ruleset';

export interface WinContext {
  selfDraw: boolean;
  afterKan: boolean;
  robKan: boolean;
  lastTile: boolean;
  lastDiscard?: boolean;
  /** 该玩家是否已敲牌（敲牌番 qiaopai） */
  knocked?: boolean;
}

export interface YakuResult {
  key: string;
  name: string;
  fan: number;
}

export interface WinResult {
  win: boolean;
  yaku: YakuResult[];
  totalFan: number;
  special: '' | 'qidui' | 'shisanyao' | 'quanbukao';
  decomposition: Decomposition | null;
}

const YAOYU_TILES = new Set<string>(['m1', 'm9', 'p1', 'p9', 's1', 's9', ...HONOR_TILES]);

export function isShisanyaoShape(tiles: Tile[]): boolean {
  if (tiles.length !== 14) return false;
  const c = countTiles(tiles);
  if (c.size !== 13) return false;
  let pairs = 0;
  for (const [t, n] of c) {
    if (!YAOYU_TILES.has(t)) return false;
    if (n === 2) pairs++;
    else if (n !== 1) return false;
  }
  return pairs === 1 && c.size === 13;
}

export function isQiduiShape(tiles: Tile[]): boolean {
  if (tiles.length !== 14) return false;
  const c = countTiles(tiles);
  // 必须是 7 种不同牌各成对：出现 4 张的牌既不是对子也不构成七对子
  if (c.size !== 7) return false;
  for (const [, n] of c) if (n !== 2) return false;
  return true;
}

/**
 * 全不靠：4 组刻子 + 1 对，且同门内任意两张牌的点数不相连（无顺子）。
 */
export function isQuanbukaoShape(tiles: Tile[]): boolean {
  if (tiles.length !== 14) return false;
  const c = countTiles(tiles);
  const triples: Tile[] = [];
  let pairTile: Tile | null = null;
  for (const [t, n] of c) {
    if (n === 3) triples.push(t);
    else if (n === 2) {
      if (pairTile) return false;
      pairTile = t;
    } else return false;
  }
  if (!pairTile || triples.length !== 4) return false;
  const all = triples.concat([pairTile]);
  // 收集每门的点数
  const bySuit: Record<string, number[]> = { m: [], p: [], s: [] };
  for (const t of all) {
    const s = suitOf(t);
    if (s === 'z') return false;
    bySuit[s].push(rankOf(t));
  }
  for (const s of ['m', 'p', 's']) {
    const ranks = bySuit[s].slice().sort((a, b) => a - b);
    for (let i = 1; i < ranks.length; i++) {
      if (ranks[i] - ranks[i - 1] === 1) return false;
    }
  }
  return true;
}

function setSuit(set: MeldSet): 'm' | 'p' | 's' | 'z' {
  return suitOf(set.tiles[0]);
}

function isSequence(set: MeldSet): boolean { return set.type === 'chi'; }

function setHasTerminalOrHonor(set: MeldSet): boolean {
  return set.tiles.some((t) => isTerminal(t) || isHonor(t));
}

/** 三色三步高 / 一色三步高 */
function stepGao(sets: MeldSet[]): { sancesa: boolean; yise: boolean } {
  const bySuit: Record<string, number[]> = { m: [], p: [], s: [] };
  for (const s of sets) {
    if (!isSequence(s)) continue;
    const st = setSuit(s);
    if (st === 'z') continue;
    const start = Math.min(...s.tiles.map(rankOf));
    bySuit[st].push(start);
  }
  let yise = false;
  for (const st of ['m', 'p', 's']) {
    const arr = bySuit[st];
    if (arr.length < 3) continue;
    for (let i = 0; i < arr.length; i++)
      for (let j = 0; j < arr.length; j++)
        for (let k = 0; k < arr.length; k++) {
          if (i === j || j === k || i === k) continue;
          const sorted = [arr[i], arr[j], arr[k]].sort((p, q) => p - q);
          if (sorted[1] === sorted[0] + 1 && sorted[2] === sorted[1] + 1) yise = true;
        }
  }
  let sancesa = false;
  if (!yise) {
    const suits = ['m', 'p', 's'];
    for (const a of suits) for (const b of suits) for (const c of suits) {
      if (a === b || b === c || a === c) continue;
      for (const x of bySuit[a]) for (const y of bySuit[b]) for (const z of bySuit[c]) {
        if (y === x + 1 && z === y + 1) sancesa = true;
      }
    }
  }
  return { sancesa, yise };
}

function add(y: YakuResult[], key: string, rules: RuleSet): void {
  const fan = rules.yakuFan[key];
  if (fan === undefined) return;
  y.push({ key, name: YAKU_NAMES[key] ?? '', fan });
}

export function evaluateWin(
  concealed: Tile[],
  melds: MeldSet[],
  ctx: WinContext,
  rules: RuleSet,
): WinResult {
  const yaku: YakuResult[] = [];
  let special: WinResult['special'] = '';
  let decomposition: Decomposition | null = null;

  const allTiles = concealed.concat(melds.flatMap((m) => m.tiles));

  const allHonorHand = melds.length === 0 && allTiles.length === 14 && allTiles.every((t) => isHonor(t));

  if (isShisanyaoShape(allTiles)) {
    special = 'shisanyao';
    add(yaku, 'shisanyao', rules);
  } else if (allHonorHand) {
    // 字一色优先于七对子
    add(yaku, 'ziyise', rules);
  } else if (isQiduiShape(allTiles) && melds.length === 0) {
    special = 'qidui';
    add(yaku, 'qidui', rules);
  } else if (isQuanbukaoShape(allTiles) && melds.length === 0) {
    special = 'quanbukao';
    add(yaku, 'quanbukao', rules);
  } else {
    const decs = enumerateDecompositions(concealed, melds.length);
    if (decs.length === 0) {
      return { win: false, yaku: [], totalFan: 0, special: '', decomposition: null };
    }
    decomposition = decs[0];
    const sets = decomposition.sets.concat(melds);

    // 碰碰胡
    if (sets.every((s) => !isSequence(s))) add(yaku, 'pengpenghu', rules);

    // 花色
    const hasHonor = allTiles.some((t) => isHonor(t));
    const suitedSets = sets.filter((s) => setSuit(s) !== 'z');
    const allSameSuit = suitedSets.length > 0 &&
      suitedSets.every((s) => setSuit(s) === setSuit(suitedSets[0]));
    const onlyHonor = suitedSets.length === 0;
    if (onlyHonor) {
      add(yaku, 'ziyise', rules);
    } else if (!hasHonor && allSameSuit) {
      add(yaku, 'qingyise', rules);
    } else if (hasHonor && allSameSuit) {
      add(yaku, 'hunyise', rules);
    }

    // 断幺九
    if (!allTiles.some((t) => isTerminal(t) || isHonor(t))) add(yaku, 'duanyaojiu', rules);

    // 全带幺
    if (hasHonor && sets.every((s) => setHasTerminalOrHonor(s))) add(yaku, 'quandaoyao', rules);

    // 混老头：全为 1/9 的刻子，无字牌
    if (!hasHonor && sets.every((s) => s.tiles.every((t) => isTerminal(t)))) {
      add(yaku, 'huntuolou', rules);
    }

    // 三步高
    const g = stepGao(sets);
    if (g.yise) add(yaku, 'yisesanbugao', rules);
    else if (g.sancesa) add(yaku, 'sancesabugao', rules);

    // 七星归位：七种字牌各恰好一张
    const honorCounts = countTiles(allTiles.filter((t) => isHonor(t)));
    if (honorCounts.size === 7) {
      let allOne = true;
      for (const [, n] of honorCounts) if (n !== 1) { allOne = false; break; }
      if (allOne) add(yaku, 'qixingguiwei', rules);
    }

    add(yaku, 'pinghu', rules);
  }

  // 场合番
  if (ctx.selfDraw) {
    add(yaku, 'zimo', rules);
    if (ctx.afterKan) add(yaku, 'gangshangkaihua', rules);
    if (ctx.lastTile) add(yaku, 'haidilaoyue', rules);
  } else {
    if (ctx.robKan) add(yaku, 'qiangganghu', rules);
    if (ctx.lastDiscard) add(yaku, 'miaoshouhuichun', rules);
  }

  // 敲牌番：和牌时该玩家已敲牌
  if (ctx.knocked) add(yaku, 'qiaopai', rules);

  let totalFan = yaku.reduce((a, b) => a + b.fan, 0);
  if (rules.maxFan < 99) totalFan = Math.min(totalFan, rules.maxFan);

  return { win: true, yaku, totalFan, special, decomposition };
}
