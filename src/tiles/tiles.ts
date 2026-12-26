/** 牌型定义：136 张（万筒条各 1-9 各 4 张 + 字牌 7 种各 4 张） */
export type Suit = 'm' | 'p' | 's' | 'z';
export type Tile = string;

export const SUIT_ORDER: Suit[] = ['m', 'p', 's', 'z'];
export const HONOR_NAMES = ['东', '南', '西', '北', '中', '发', '白'];
export const SUIT_LABEL: Record<Suit, string> = { m: '万', p: '筒', s: '条', z: '字' };

export function fullDeck(): Tile[] {
  const deck: Tile[] = [];
  for (const s of ['m', 'p', 's'] as Suit[]) {
    for (let r = 1; r <= 9; r++) for (let k = 0; k < 4; k++) deck.push(s + String(r));
  }
  for (let r = 1; r <= 7; r++) for (let k = 0; k < 4; k++) deck.push('z' + String(r));
  return deck;
}

export function suitOf(t: Tile): Suit { return t.charAt(0) as Suit; }
export function rankOf(t: Tile): number { return parseInt(t.slice(1), 10); }
export function isHonor(t: Tile): boolean { return t.charAt(0) === 'z'; }
export function isTerminal(t: Tile): boolean { return !isHonor(t) && (rankOf(t) === 1 || rankOf(t) === 9); }
export function isSimple(t: Tile): boolean { return !isHonor(t) && rankOf(t) >= 2 && rankOf(t) <= 8; }
export function isSuited(t: Tile): boolean { return !isHonor(t); }

export function tileLabel(t: Tile): string {
  if (isHonor(t)) return HONOR_NAMES[rankOf(t) - 1];
  return String(rankOf(t)) + SUIT_LABEL[suitOf(t)];
}

export function tileKey(t: Tile): number {
  return SUIT_ORDER.indexOf(suitOf(t)) * 10 + rankOf(t);
}

export function sortTiles(tiles: Tile[]): Tile[] {
  return tiles.slice().sort((a, b) => tileKey(a) - tileKey(b));
}

export function countTiles(tiles: Tile[]): Map<Tile, number> {
  const m = new Map<Tile, number>();
  for (const t of tiles) m.set(t, (m.get(t) || 0) + 1);
  return m;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

/** 字牌 index 0..6 -> 东南西北中发白 */
export const HONOR_TILES: Tile[] = ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];

/** 牌型索引：m1..m9=0..8, p1..p9=9..17, s1..s9=18..26, z1..z7=27..33（与 ids.ts 的 tileId 一致） */
export function countsByIndex(tiles: Tile[]): number[] {
  const counts = new Array<number>(34).fill(0);
  for (const t of tiles) {
    const s = suitOf(t);
    const r = rankOf(t);
    const idx = s === 'm' ? r - 1 : s === 'p' ? 9 + r - 1 : s === 's' ? 18 + r - 1 : 27 + r - 1;
    counts[idx] += 1;
  }
  return counts;
}

/** 按索引取回牌型字符串（与 countsByIndex 的索引规则一致） */
export function tileFromIndex(idx: number): Tile {
  if (idx < 9) return 'm' + (idx + 1);
  if (idx < 18) return 'p' + (idx - 9 + 1);
  if (idx < 27) return 's' + (idx - 18 + 1);
  return 'z' + (idx - 27 + 1);
}

/** 红中（z5）标识 */
export function isRedDragon(t: Tile): boolean {
  return t === 'z5';
}

/** 统计某张牌在数组中的出现次数 */
export function tileCount(tile: Tile, tiles: Tile[]): number {
  let n = 0;
  for (const t of tiles) if (t === tile) n += 1;
  return n;
}

/** 返回牌型 -> 张数的 Map */
export function countMap(tiles: Tile[]): Map<Tile, number> {
  const m = new Map<Tile, number>();
  for (const t of tiles) m.set(t, (m.get(t) || 0) + 1);
  return m;
}
