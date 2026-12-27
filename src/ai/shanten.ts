import type { Tile } from '../tiles/tiles';
import { tileId, ID_COUNT } from '../tiles/ids';
import { enumerateDecompositions } from '../rules/decompose';

const memo = new Map<string, number>();

function f(counts: number[]): number {
  const key = counts.join(',');
  const hit = memo.get(key);
  if (hit !== undefined) return hit;

  let id = -1;
  for (let i = 0; i < ID_COUNT; i++) {
    if (counts[i] > 0) { id = i; break; }
  }
  if (id < 0) { memo.set(key, 0); return 0; }

  let best = 0;
  const rank = (id % 9) + 1;
  const suited = id < 27;

  if (counts[id] >= 3) {
    counts[id] -= 3;
    best = Math.max(best, 2 + f(counts));
    counts[id] += 3;
  }
  if (suited && rank <= 7 && counts[id + 1] > 0 && counts[id + 2] > 0) {
    counts[id]--; counts[id + 1]--; counts[id + 2]--;
    best = Math.max(best, 2 + f(counts));
    counts[id]++; counts[id + 1]++; counts[id + 2]++;
  }
  if (counts[id] >= 2) {
    counts[id] -= 2;
    best = Math.max(best, 1 + f(counts));
    counts[id] += 2;
  }
  if (suited && rank <= 7 && counts[id + 2] > 0) {
    counts[id]--; counts[id + 2]--;
    best = Math.max(best, 1 + f(counts));
    counts[id]++; counts[id + 2]++;
  }
  if (suited && rank <= 8 && counts[id + 1] > 0) {
    counts[id]--; counts[id + 1]--;
    best = Math.max(best, 1 + f(counts));
    counts[id]++; counts[id + 1]++;
  }
  counts[id]--;
  best = Math.max(best, f(counts));
  counts[id]++;

  memo.set(key, best);
  return best;
}

function blocksOf(tiles: Tile[]): number {
  const counts = new Array<number>(ID_COUNT).fill(0);
  for (const t of tiles) counts[tileId(t)]++;
  return f(counts);
}

export function shanten(tiles: Tile[]): number {
  if (tiles.length === 14) {
    if (isWinningShape(tiles)) return -1;
    let best = 8;
    for (const t of Array.from(new Set(tiles))) {
      const s = shanten13(tiles.filter((x) => x !== t));
      if (s < best) best = s;
    }
    return best;
  }
  if (tiles.length === 0) return 8;
  return 8 - blocksOf(tiles);
}

function shanten13(tiles: Tile[]): number {
  return 8 - blocksOf(tiles);
}

export function isWinningShape(tiles: Tile[]): boolean {
  if (tiles.length !== 14) return false;
  return enumerateDecompositions(tiles, 0).length > 0;
}

export function waits(tiles: Tile[]): Tile[] {
  const out: Tile[] = [];
  const counts = new Array<number>(ID_COUNT).fill(0);
  for (const t of tiles) counts[tileId(t)]++;
  for (let i = 0; i < ID_COUNT; i++) {
    if (counts[i] >= 4) continue;
    const t = idToTileLocal(i);
    if (isWinningShape(tiles.concat([t]))) out.push(t);
  }
  return out;
}

function idToTileLocal(id: number): Tile {
  if (id < 9) return 'm' + (id + 1);
  if (id < 18) return 'p' + (id - 8);
  if (id < 27) return 's' + (id - 17);
  return 'z' + (id - 26);
}
