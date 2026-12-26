/**
 * 和牌判定器（纯函数）
 *
 * 牌的规范编码：0..33
 *   万 1..9 = 0..8 / 筒 1..9 = 9..17 / 条 1..9 = 18..26 / 字牌（东南西北中发白）= 27..33
 *
 * 入参既可以是编码数字（number），也可以是 src/tiles/tiles 中的 Tile 对象；
 * 内部统一折算成编码进行判定，分解结果按原样返回调用方传入的牌。
 */

/** 形如 src/tiles/tiles 中 Tile 的结构（宽松匹配，便于直接传入） */
export type TileObject =
  | { type: 'suit'; suit: 'm' | 'p' | 's'; rank: number; id?: number }
  | { type: 'honor'; honor: string; id?: number };

/** 手牌：0..33 编码，或 Tile 对象 */
export type Tile = number | TileObject;

const HONOR_ORDER: readonly string[] = ['E', 'S', 'W', 'N', 'C', 'F', 'P'];

/** 牌的规范编码 0..33 */
export function tileCode(t: Tile): number {
  if (typeof t === 'number') return t;
  if (t.type === 'suit') {
    const suit = t.suit === 'm' ? 0 : t.suit === 'p' ? 1 : 2;
    return suit * 9 + (t.rank - 1);
  }
  const i = HONOR_ORDER.indexOf(t.honor);
  return 27 + (i < 0 ? 0 : i);
}

/** 花色：0 万 / 1 筒 / 2 条 / 3 字牌 */
export function tileSuit(t: Tile): number {
  const c = tileCode(t);
  if (c < 9) return 0;
  if (c < 18) return 1;
  if (c < 27) return 2;
  return 3;
}

/** 数牌返回 1..9，字牌返回 1..7 */
export function tileRank(t: Tile): number {
  const c = tileCode(t);
  if (c < 27) return (c % 9) + 1;
  return c - 27 + 1;
}

/** 是否字牌 */
export function isHonor(t: Tile): boolean {
  return tileCode(t) >= 27;
}

export interface Meld {
  /** 'chi' 顺子 | 'pon' 刻子 | 'kan' 明杠/暗杠/补杠 */
  type: 'chi' | 'pon' | 'kan';
  /** 组成该副露的牌（刻子/杠为 3 或 4 张相同牌；顺子为 3 张递增） */
  tiles: Tile[];
  /** true = 暗杠 */
  concealed?: boolean;
}

export interface WinResult {
  win: boolean;
  /** 和牌的分组：4 面子 + 1 将；十三幺为 null */
  decomposition: { sets: Tile[][]; pair: Tile[] } | null;
}

/** 内部用：按编码统计张数 */
function countTiles(tiles: Tile[]): number[] {
  const c = new Array<number>(34).fill(0);
  for (const t of tiles) {
    const code = tileCode(t);
    if (code >= 0 && code < 34) c[code] += 1;
  }
  return c;
}

/** 是否为合法的顺子（同一花色、连续 1-9，不含字牌） */
export function isRun(tiles: Tile[]): boolean {
  if (tiles.length !== 3) return false;
  const codes = tiles.map(tileCode);
  if (isHonor(codes[0])) return false;
  const s = tileSuit(codes[0]);
  for (const c of codes) if (tileSuit(c) !== s) return false;
  const ranks = codes.map(tileRank).sort((a, b) => a - b);
  return ranks[0] === ranks[1] - 1 && ranks[1] === ranks[2] - 1;
}

/** 是否为刻子/对子（所有牌相同） */
export function isTriplet(tiles: Tile[]): boolean {
  if (tiles.length < 2) return false;
  const codes = tiles.map(tileCode);
  return codes.every((c) => c === codes[0]);
}

/** 内部用：分解结果（编码） */
interface CodeDecomposition {
  sets: number[][];
  pair: number[];
}

/**
 * 递归拆解：把手牌（已剔除副露后的 concealed tiles）拆成 nSets 个面子 + 1 对子。
 * 返回第一个成功解，无解返回 null。
 * pairTile 非 null 表示对子已确定（counts 中已不含这两张）。
 */
export function decomposeHand(
  counts: number[],
  meldCount: number,
  pairTile: number | null,
): { sets: Tile[][]; pair: Tile[] } | null {
  const res = decomposeCodes(counts, meldCount, pairTile);
  if (!res) return null;
  return { sets: res.sets, pair: res.pair };
}

/** 枚举「哪张牌作为将」，再把剩余牌拆成面子 */
function decomposeCodes(
  counts: number[],
  meldCount: number,
  pairTile: number | null,
): CodeDecomposition | null {
  const need = 4 - meldCount;
  if (need < 0) return null;

  // 已选了对子的情况，直接拆面子
  if (pairTile !== null) {
    const sets = trySets(counts, need, []);
    if (sets) return { sets, pair: [pairTile, pairTile] };
    return null;
  }

  // 标准递归：枚举「哪张牌作为将」，再拆面子
  for (let p = 0; p < 34; p++) {
    if (counts[p] < 2) continue;
    const c2 = counts.slice();
    c2[p] -= 2;
    const sets = trySets(c2, need, []);
    if (sets) return { sets, pair: [p, p] };
  }
  return null;
}

/** 把 counts 拆成 count 个面子（顺子/刻子）。counts 允许残留对子牌（由调用方保证总量正确） */
function trySets(counts: number[], count: number, acc: number[][]): number[][] | null {
  if (count === 0) {
    // 必须全部用完
    for (let t = 0; t < 34; t++) if (counts[t] !== 0) return null;
    return acc;
  }
  let first = -1;
  for (let t = 0; t < 34; t++) {
    if (counts[t] > 0) {
      first = t;
      break;
    }
  }
  if (first === -1) return null;

  // 尝试刻子（三张相同）
  if (counts[first] >= 3) {
    const c = counts.slice();
    c[first] -= 3;
    const res = trySets(c, count - 1, [...acc, [first, first, first]]);
    if (res) return res;
  }
  // 尝试顺子（数牌，同花色连续）
  const suit = tileSuit(first);
  if (suit !== 3) {
    const r = tileRank(first);
    // 顺子可从 r-2, r-1, r 三个起点尝试（first 必须是顺子中最小或中间那张）
    for (const start of [r - 2, r - 1, r]) {
      if (start < 1 || start + 2 > 9) continue;
      const base = suit * 9 + (start - 1);
      const trio = [base, base + 1, base + 2];
      // trio 中每张都要存在，且 first 必须在 trio 里
      if (!trio.includes(first)) continue;
      const c = counts.slice();
      let ok = true;
      for (const t of trio) {
        if (c[t] === 0) {
          ok = false;
          break;
        }
        c[t] -= 1;
      }
      if (!ok) continue;
      const res = trySets(c, count - 1, [...acc, trio]);
      if (res) return res;
    }
  }
  return null;
}

/** 把编码形式的分解结果还原成调用方传入的牌 */
function restoreOriginals(decomp: CodeDecomposition, concealed: Tile[]): { sets: Tile[][]; pair: Tile[] } {
  const pools = new Map<number, Tile[]>();
  for (const t of concealed) {
    const code = tileCode(t);
    const pool = pools.get(code);
    if (pool) pool.push(t);
    else pools.set(code, [t]);
  }
  const used = new Map<number, number>();
  const take = (code: number): Tile => {
    const pool = pools.get(code);
    if (!pool) return code;
    const i = used.get(code) ?? 0;
    used.set(code, i + 1);
    return pool.length > i ? pool[i] : code;
  };
  return {
    sets: decomp.sets.map((s) => s.map(take)),
    pair: decomp.pair.map(take),
  };
}

/**
 * 主判定：给定手牌 + 副露，判断是否和牌。
 * concealed 必须是 3*(4-meldCount)+2 张。
 */
export function isWinningHand(
  concealed: Tile[],
  melds: Meld[],
): WinResult {
  // 十三幺判定：13 种幺九牌各至少 1 张（1/9/东东南西北中发白），共 13 种
  const orphans = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const c = countTiles(concealed);
  const hasAllOrphans = orphans.every((t) => c[t] >= 1);
  const orphanExtra = orphans.reduce((s, t) => s + Math.max(0, c[t] - 1), 0);
  if (hasAllOrphans && melds.length === 0 && concealed.length === 14 && orphanExtra === 1) {
    const pairOrphan = orphans.find((t) => c[t] >= 2);
    if (pairOrphan !== undefined) {
      return { win: true, decomposition: null };
    }
  }

  const meldCount = melds.length;
  // 长度校验：concealed 应为 3*(4-meldCount)+2
  const expectedConcealed = 3 * (4 - meldCount) + 2;
  if (concealed.length !== expectedConcealed) {
    return { win: false, decomposition: null };
  }

  const res = decomposeCodes(c, meldCount, null);
  if (!res) return { win: false, decomposition: null };
  return { win: true, decomposition: restoreOriginals(res, concealed) };
}

/** 七对子判定：14 张全部成对，且无副露 */
export function isSevenPairs(concealed: Tile[], melds: Meld[]): boolean {
  if (melds.length !== 0) return false;
  if (concealed.length !== 14) return false;
  const c = countTiles(concealed);
  let pairs = 0;
  for (let t = 0; t < 34; t++) {
    if (c[t] === 0) continue;
    if (c[t] !== 2) return false;
    pairs += 1;
  }
  return pairs === 7;
}
