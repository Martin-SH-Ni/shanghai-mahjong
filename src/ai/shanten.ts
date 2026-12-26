import type { Tile } from '../tiles/tiles';
import { countTiles, isHonor, rankOf, suitOf } from '../tiles/tiles';
import { tileId, ID_COUNT } from '../tiles/ids';

/** 向听数（0 = 听牌，-1 = 已和） */
export function shanten(tiles: Tile[]): number {
  if (tiles.length === 14) {
    // 已和牌
    if (isWinningShape(tiles)) return -1;
    tiles = tiles.slice(0, 13);
  }
  const counts = new Array<number>(ID_COUNT).fill(0);
  for (const t of tiles) counts[tileId(t)]++;

  let best = 8;
  for (let pair = 0; pair < ID_COUNT; pair++) {
    if (counts[pair] < 2) continue;
    counts[pair] -= 2;
    const rest = counts.slice();
    const sets = countSets(rest, 4);
    counts[pair] += 2;
    const val = 8 - 2 * sets - Math.min(4, 3 - sets) - 1;
    if (val < best) best = val;
  }
  if (best === 8) {
    const sets = countSets(counts.slice(), 4);
    best = 8 - 2 * sets - Math.min(4, 3 - sets) - 1;
  }
  return best;
}

function countSets(counts: number[], need: number): number {
  if (need === 0) return 0;
  let id = -1;
  for (let i = 0; i < ID_COUNT; i++) { if (counts[i] > 0) { id = i; break; } }
  if (id < 0) return 0;
  let best = 0;
  const rank = (id % 9) + 1;
  if (counts[id] >= 3) {
    counts[id] -= 3;
    best = Math.max(best, 1 + countSets(counts, need - 1));
    counts[id] += 3;
  }
  if (id < 27 && rank <= 7 && counts[id + 1] > 0 && counts[id + 2] > 0) {
    counts[id]--; counts[id + 1]--; counts[id + 2]--;
    best = Math.max(best, 1 + countSets(counts, need - 1));
    counts[id]++; counts[id + 1]++; counts[id + 2]++;
  }
  return best;
}

export function isWinningShape(tiles: Tile[]): boolean {
  const counts = new Array<number>(ID_COUNT).fill(0);
  for (const t of tiles) counts[tileId(t)]++;
  for (let p = 0; p < ID_COUNT; p++) {
    if (counts[p] < 2) continue;
    counts[p] -= 2;
    const n = countSets(counts.slice(), 4);
    counts[p] += 2;
    if (n === 4) return true;
  }
  return false;
}

/** 听牌张数 */
export function waits(tiles: Tile[]): Tile[] {
  const out: Tile[] = [];
  const counts = new Array<number>(ID_COUNT).fill(0);
  for (const t of tiles) counts[tileId(t)]++;
  for (let i = 0; i < ID_COUNT; i++) {
    if (counts[i] >= 4) continue;
    counts[i]++;
    if (isWinningShape(tiles.concat([idToTileLocal(i)]))) out.push(idToTileLocal(i));
    counts[i]--;
  }
  return out;
}

function idToTileLocal(id: number): Tile {
  if (id < 9) return 'm' + (id + 1);
  if (id < 18) return 'p' + (id - 8);
  if (id < 27) return 's' + (id - 17);
  return 'z' + (id - 26);
}
