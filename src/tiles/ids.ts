import type { Tile } from './tiles';
import { rankOf, suitOf } from './tiles';

/** 0..8 = m1..m9, 9..17 = p1..p9, 18..26 = s1..s9, 27..33 = z1..z7 */
export function tileId(t: Tile): number {
  const s = suitOf(t);
  const r = rankOf(t);
  if (s === 'm') return r - 1;
  if (s === 'p') return 9 + r - 1;
  if (s === 's') return 18 + r - 1;
  return 27 + r - 1;
}

export const ID_COUNT = 34;

export function idToTile(id: number): Tile {
  if (id < 9) return 'm' + (id + 1);
  if (id < 18) return 'p' + (id - 9 + 1);
  if (id < 27) return 's' + (id - 18 + 1);
  return 'z' + (id - 27 + 1);
}

export function idRank(id: number): number {
  return (id % 9) + 1;
}

export function idSuit(id: number): 'm' | 'p' | 's' | 'z' {
  if (id < 9) return 'm';
  if (id < 18) return 'p';
  if (id < 27) return 's';
  return 'z';
}

export function isHonorId(id: number): boolean { return id >= 27; }
export function isTerminalId(id: number): boolean { return id < 27 && (id % 9 === 0 || id % 9 === 8); }
export function idToLabel(id: number): string {
  const t = idToTile(id);
  return t;
}
