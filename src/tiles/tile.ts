/**
 * 牌的基础建模。
 *
 * 上海敲麻用 136 张牌：
 *   - 数牌：万/筒/条 各 1-9 各 4 张 = 108 张
 *   - 字牌：东南西北中发白 各 4 张 = 28 张
 *
 * 花牌（上海敲麻通常用 8 门花：梅兰竹菊 + 春夏秋冬）各家规则不同，
 * 本期默认**不带花**，见 docs/RULES.md 的歧义点 A1。
 */

/** 数牌花色：0=万 1=筒 2=条 */
export enum Suit {
  Characters = 0, // 万
  Dots = 1, // 筒
  Bams = 2, // 条
  Winds = 3, // 风牌：东南西北
  Dragons = 4, // 箭牌：中发白
}

/** 单张牌的唯一标识。 */
export type Tile =
  | { readonly kind: 'number'; readonly suit: Suit; readonly rank: number } // rank 1..9
  | { readonly kind: 'honor'; readonly suit: Suit; readonly rank: number }; // rank 1..4

export const NUMERIC_SUITS: readonly Suit[] = [Suit.Characters, Suit.Dots, Suit.Bams];

export const HONOR_SUITS: readonly Suit[] = [Suit.Winds, Suit.Dragons];

/** 字牌在 Wind / Dragon 内的序号：东=1 南=2 西=3 北=4；中=1 发=2 白=3 */
export const HONOR_RANK: Readonly<Record<number, number>> = {
  [Suit.Winds]: 4,
  [Suit.Dragons]: 3,
};

export const SUIT_LABEL: Readonly<Record<Suit, string>> = {
  [Suit.Characters]: '万',
  [Suit.Dots]: '筒',
  [Suit.Bams]: '条',
  [Suit.Winds]: '风',
  [Suit.Dragons]: '箭',
};

export const HONOR_LABEL: Readonly<Record<number, string>> = {
  1: '东',
  2: '南',
  3: '西',
  4: '北',
  5: '中',
  6: '发',
  7: '白',
};

export function isNumberTile(tile: Tile): tile is { kind: 'number'; suit: Suit; rank: number } {
  return tile.kind === 'number';
}

export function isHonorTile(tile: Tile): tile is { kind: 'honor'; suit: Suit; rank: number } {
  return tile.kind === 'honor';
}

/** 该花色是否为数牌（万/筒/条）。 */
export function isNumeric(tile: Tile): boolean {
  return NUMERIC_SUITS.includes(tile.suit);
}

/**
 * 生成完整的 136 张牌一副。
 * 数牌：万筒条 各 rank 1..9 各 4 张。
 * 字牌：风牌 4 种 × 4 张 + 箭牌 3 种 × 4 张。
 */
export function createFullTileSet(): Tile[] {
  const tiles: Tile[] = [];

  for (const suit of NUMERIC_SUITS) {
    for (let rank = 1; rank <= 9; rank++) {
      for (let copy = 0; copy < 4; copy++) {
        tiles.push({ kind: 'number', suit, rank });
      }
    }
  }

  for (const suit of HONOR_SUITS) {
    const kinds = HONOR_RANK[suit];
    for (let rank = 1; rank <= kinds; rank++) {
      for (let copy = 0; copy < 4; copy++) {
        tiles.push({ kind: 'honor', suit, rank });
      }
    }
  }

  return tiles;
}

/** 牌的稳定字符串键，用于 Map/Set 与序列化。 */
export function tileKey(tile: Tile): string {
  return `${tile.suit}-${tile.rank}`;
}

export function parseTileKey(key: string): Tile {
  const [suitText, rankText] = key.split('-');
  const suit = Number(suitText) as Suit;
  const rank = Number(rankText);
  if (!Number.isInteger(suit) || !Number.isInteger(rank)) {
    throw new Error(`非法牌键: ${key}`);
  }
  return tile.kind === 'number' ? { kind: 'number', suit, rank } : { kind: 'honor', suit, rank };
}

/** 人类可读名称，例如 "3万" / "东" / "中"。 */
export function tileName(tile: Tile): string {
  if (isNumberTile(tile)) {
    return `${tile.rank}${SUIT_LABEL[tile.suit]}`;
  }
  return HONOR_LABEL[tile.suit === Suit.Winds ? tile.rank : tile.rank + 4];
}

/** 排序用：数牌按 花色×10+rank，字牌排在数牌之后。 */
export function tileSortValue(tile: Tile): number {
  if (isNumberTile(tile)) {
    return tile.suit * 10 + tile.rank;
  }
  return 100 + (tile.suit === Suit.Winds ? tile.rank : tile.rank + 4);
}

export function compareTiles(a: Tile, b: Tile): number {
  return tileSortValue(a) - tileSortValue(b);
}
