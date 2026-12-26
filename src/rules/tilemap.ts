import { Tile, tileKey, isRedDragon } from '../tiles/tiles';

/** 牌型索引 0..33：万1-9=0-8, 筒1-9=9-17, 条1-9=18-26, 东南西北中发白=27-33 */
export const TILE_KINDS = 34;

const KEY_TO_INDEX: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  const suits = ['m', 'p', 's'] as const;
  for (let s = 0; s < 3; s++) {
    for (let r = 1; r <= 9; r++) map[`${suits[s]}${r}`] = s * 9 + (r - 1);
  }
  const honors = ['E', 'S', 'W', 'N', 'C', 'F', 'P'] as const;
  for (let h = 0; h < 7; h++) map[honors[h]] = 27 + h;
  return map;
})();

const INDEX_TO_KEY: string[] = (() => {
  const arr: string[] = new Array(34);
  for (const k in KEY_TO_INDEX) arr[KEY_TO_INDEX[k]] = k;
  return arr;
})();

/** Tile 对象 → 牌型索引 0..33 */
export function toIndex(t: Tile): number {
  return KEY_TO_INDEX[tileKey(t)];
}

/** 牌型索引 → 规范牌名，如 "m1" "C" */
export function indexKey(i: number): string {
  return INDEX_TO_KEY[i];
}

/** 牌型索引 → 花色：0=万 1=筒 2=条 3=字牌 */
export function indexSuit(i: number): 0 | 1 | 2 | 3 {
  return i < 27 ? (Math.floor(i / 9) as 0 | 1 | 2) : 3;
}

/** 牌型索引 → 点数 1..9；字牌返回 0 */
export function indexRank(i: number): number {
  return i < 27 ? (i % 9) + 1 : 0;
}

/** 是否字牌 */
export function isHonorIndex(i: number): boolean {
  return i >= 27;
}

/** 是否幺九牌（1/9/字牌） */
export function isTerminal(i: number): boolean {
  if (isHonorIndex(i)) return true;
  const r = indexRank(i);
  return r === 1 || r === 9;
}

/** 是否老头牌（1-3 / 7-9 数牌，不含字牌） */
export function isTerminalNumeral(i: number): boolean {
  if (isHonorIndex(i)) return false;
  const r = indexRank(i);
  return r <= 3 || r >= 7;
}

/** 是否中张（2-8 数牌） */
export function isSimple(i: number): boolean {
  if (isHonorIndex(i)) return false;
  const r = indexRank(i);
  return r >= 2 && r <= 8;
}

/** Tile[] → 34 长度的张数数组 */
export function toCounts(tiles: Tile[]): number[] {
  const c = new Array<number>(34).fill(0);
  for (const t of tiles) c[toIndex(t)] += 1;
  return c;
}

/** 34 长度的张数数组 → Tile[]（按索引升序重建，用于展示） */
export function countsToTiles(counts: number[], tileLookup: (i: number) => Tile): Tile[] {
  const out: Tile[] = [];
  for (let i = 0; i < 34; i++) for (let k = 0; k < counts[i]; k++) out.push(tileLookup(i));
  return out;
}

/** 牌型索引 → 展示名："1万" "东" "中" */
export function indexLabel(i: number): string {
  if (i < 27) {
    const suit = ['万', '筒', '条'][indexSuit(i)];
    return `${indexRank(i)}${suit}`;
  }
  return ['东', '南', '西', '北', '中', '发', '白'][i - 27];
}

/** 手牌中是否含红中 */
export function hasRedDragon(tiles: Tile[]): boolean {
  return tiles.some(isRedDragon);
}
