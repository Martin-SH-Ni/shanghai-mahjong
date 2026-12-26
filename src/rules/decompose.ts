import type { Tile } from '../tiles/tiles';
import { tileId, ID_COUNT } from '../tiles/ids';

export type SetType = 'chi' | 'pon' | 'kan';
export interface MeldSet {
  type: SetType;
  tiles: Tile[];
}
export interface Decomposition {
  sets: MeldSet[];
  pair: Tile;
}

export function countsOf(tiles: Tile[]): number[] {
  const c = new Array<number>(ID_COUNT).fill(0);
  for (const t of tiles) c[tileId(t)]++;
  return c;
}

export function tileFromId(id: number): Tile {
  if (id < 9) return 'm' + (id + 1);
  if (id < 18) return 'p' + (id - 8);
  if (id < 27) return 's' + (id - 17);
  return 'z' + (id - 26);
}

/**
 * 枚举 concealed 部分（不含雀头）的所有「组」拆法。
 * 标准递归：最小牌只能自组（刻/杠）或作为顺子的起点。
 * 注意：杠占 4 张物理牌但只算 1 个面子，所以不做「总张数 == need*3+2」的预校验，
 * 由递归末尾「必须全部用完」的判定来保证正确性。
 */
function decomposeSets(counts: number[], need: number, acc: MeldSet[]): MeldSet[][] {
  if (need === 0) {
    return counts.every((v) => v === 0) ? [acc.slice()] : [];
  }
  let id = -1;
  for (let i = 0; i < ID_COUNT; i++) { if (counts[i] > 0) { id = i; break; } }
  if (id < 0) return [];
  const out: MeldSet[][] = [];
  const rank = (id % 9) + 1;
  const suited = id < 27;

  // 刻子
  if (counts[id] >= 3) {
    counts[id] -= 3;
    const t = tileFromId(id);
    out.push(...decomposeSets(counts, need - 1, acc.concat([{ type: 'pon', tiles: [t, t, t] }])));
    counts[id] += 3;
  }
  // 杠
  if (counts[id] >= 4) {
    counts[id] -= 4;
    const t = tileFromId(id);
    out.push(...decomposeSets(counts, need - 1, acc.concat([{ type: 'kan', tiles: [t, t, t, t] }])));
    counts[id] += 4;
  }
  // 顺子（仅限同一门、rank 1..7）
  if (suited && rank <= 7 && counts[id + 1] > 0 && counts[id + 2] > 0) {
    counts[id]--; counts[id + 1]--; counts[id + 2]--;
    const t0 = tileFromId(id), t1 = tileFromId(id + 1), t2 = tileFromId(id + 2);
    out.push(...decomposeSets(counts, need - 1, acc.concat([{ type: 'chi', tiles: [t0, t1, t2] }])));
    counts[id]++; counts[id + 1]++; counts[id + 2]++;
  }
  return out;
}

/** 枚举全部「四面子一雀头」拆法（含副露占用的面子数） */
export function enumerateDecompositions(concealed: Tile[], meldCount: number): Decomposition[] {
  const need = 4 - meldCount;
  if (need < 0) return [];
  const counts = countsOf(concealed);
  const results: Decomposition[] = [];
  for (let p = 0; p < ID_COUNT; p++) {
    if (counts[p] < 2) continue;
    counts[p] -= 2;
    const t = tileFromId(p);
    for (const sets of decomposeSets(counts, need, [])) {
      results.push({ sets, pair: t });
    }
    counts[p] += 2;
  }
  return results;
}
