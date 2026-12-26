import type { Tile } from './tiles';
import { fullDeck, shuffle } from './tiles';

/** 牌墙状态（不可变数据，推进牌墙通过返回新对象实现）。 */
export interface Wall {
  /** 待摸区的牌，从数组末尾开始摸。 */
  readonly tiles: readonly Tile[];
  /** 牌河/王牌：保留在牌墙一端、不参与摸取的牌（海底捞月等特殊和牌用）。 */
  readonly deadWall: readonly Tile[];
  /** 已经摸出的牌，按摸出先后排列。 */
  readonly drawn: readonly Tile[];
}

/** 每位玩家起手牌数（不含庄家多摸的一张）。 */
const BASE_HAND_SIZE = 13;

/** 创建牌墙。传入的牌数组不会被修改。 */
export function createWall(tiles: Tile[]): Wall {
  return { tiles: [...tiles], deadWall: [], drawn: [] };
}

/** 洗牌并构建牌墙。 */
export function buildWall(rng: () => number = Math.random): Wall {
  return createWall(shuffle(fullDeck(), rng));
}

/** 发牌：每人 13 张，庄家（hands[0]）多 1 张共 14 张。轮转发牌。 */
export function dealInitial(wall: Wall, seats: number): { wall: Wall; hands: Tile[][] } {
  if (!Number.isInteger(seats) || seats < 2 || seats > 4) {
    throw new Error(`非法人数: ${seats}`);
  }

  const remaining = [...wall.tiles];
  const drawn = [...wall.drawn];
  const hands: Tile[][] = [];
  for (let seat = 0; seat < seats; seat++) hands.push([]);

  const take = (): Tile | null => {
    const tile = remaining.pop();
    if (tile === undefined) return null;
    drawn.push(tile);
    return tile;
  };

  for (let round = 0; round < BASE_HAND_SIZE; round++) {
    for (let seat = 0; seat < seats; seat++) {
      const tile = take();
      if (tile === null) throw new Error('牌墙牌数不足，无法完成发牌');
      hands[seat].push(tile);
    }
  }

  const extra = take();
  if (extra === null) throw new Error('牌墙牌数不足，无法完成发牌');
  hands[0].push(extra);

  return { wall: { tiles: remaining, deadWall: [...wall.deadWall], drawn }, hands };
}

/** 摸一张牌。牌墙为空时返回 tile = null。 */
export function drawTile(wall: Wall): { wall: Wall; tile: Tile | null } {
  if (wall.tiles.length === 0) return { wall, tile: null };
  const remaining = [...wall.tiles];
  const tile = remaining.pop();
  if (tile === undefined) return { wall, tile: null };
  return {
    wall: { tiles: remaining, deadWall: wall.deadWall, drawn: [...wall.drawn, tile] },
    tile,
  };
}

/** 连续摸多张牌（例如暗杠补牌）。牌墙不足时返回实际摸到的牌，不抛错。 */
export function drawTiles(wall: Wall, n: number): { wall: Wall; tiles: Tile[] } {
  if (!Number.isInteger(n) || n < 0) throw new Error(`非法摸牌张数: ${n}`);
  const remaining = [...wall.tiles];
  const drawn = [...wall.drawn];
  const taken: Tile[] = [];
  for (let i = 0; i < n && remaining.length > 0; i++) {
    const tile = remaining.pop();
    if (tile === undefined) break;
    taken.push(tile);
    drawn.push(tile);
  }
  return { wall: { tiles: remaining, deadWall: wall.deadWall, drawn }, tiles: taken };
}

/** 保留王牌：把牌墙另一端（数组前端）的 count 张牌移入牌河，不再参与摸牌。 */
export function reserveDeadWall(wall: Wall, count: number): Wall {
  if (!Number.isInteger(count) || count < 0) throw new Error(`非法王牌张数: ${count}`);
  const keep = Math.min(count, wall.tiles.length);
  const deadWall = [...wall.deadWall, ...wall.tiles.slice(0, keep)];
  return { tiles: wall.tiles.slice(keep), deadWall, drawn: wall.drawn };
}
