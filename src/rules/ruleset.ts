import { TILE_KINDS } from './tilemap';

export interface MeldBonus {
  chi: number;
  pon: number;
  kan: number;
  concealedKan: number;
}

export interface Scoring {
  /** 底分 */
  base: number;
  /** 番数封顶 */
  cap: number;
  /** 连庄每圈额外倍数 */
  dealerMultiplier: number;
}

export interface RuleSet {
  /** 是否必须吃碰（敲麻为 true） */
  mustMeld: boolean;
  /** 允许自摸 */
  allowSelfDraw: boolean;
  /** 允许荣和（点炮） */
  allowRon: boolean;
  /** 和牌最低番数 */
  minFanToWin: number;
  /** 番数封顶 */
  maxFan: number;
  /** 只能吃上家 */
  chiFromUpperOnly: boolean;
  /** 红中能否吃 */
  canChiRedDragon: boolean;
  /** 红中能否碰 */
  canPonRedDragon: boolean;
  /** 允许七对子 */
  allowSevenPairs: boolean;
  /** 允许十三幺 */
  allowThirteenOrphans: boolean;
  /** 允许抢杠 */
  allowKanRob: boolean;
  /** 允许杠上开花 */
  allowKanFlower: boolean;
  meldBonus: MeldBonus;
  scoring: Scoring;
  /** 红中特殊处理 */
  specialTiles: { redDragon: 'chi' | 'pon' | 'none' };
}

export const DEFAULT_RULESET: RuleSet = {
  mustMeld: true,
  allowSelfDraw: true,
  allowRon: true,
  minFanToWin: 1,
  maxFan: 16,
  chiFromUpperOnly: true,
  canChiRedDragon: false,
  canPonRedDragon: true,
  allowSevenPairs: true,
  allowThirteenOrphans: true,
  allowKanRob: true,
  allowKanFlower: true,
  meldBonus: { chi: 0, pon: 0, kan: 1, concealedKan: 2 },
  scoring: { base: 2, cap: 16, dealerMultiplier: 1 },
  specialTiles: { redDragon: 'pon' },
};

/** 十三幺需要的 13 种幺九牌索引 */
export const ORPHAN_INDICES: number[] = [
  0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33,
];

export { TILE_KINDS };
