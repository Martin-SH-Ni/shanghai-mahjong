/** 规则集：全部可变项集中配置，引擎只读配置。 */
export type RonMode = 'one' | 'two' | 'all';

export interface RuleSet {
  id: string;
  name: string;
  /** 有吃/碰是否强制（严档） */
  mustMeld: boolean;
  /** 最低和牌番数，0 = 平胡可和 */
  minFanToWin: number;
  /** 番数封顶，99 = 不封顶 */
  maxFan: number;
  allowSelfDraw: boolean;
  allowRon: boolean;
  /** one=一炮一吃(点炮者赔双倍) / two=一炮两吃 / all=点炮包三家 */
  ronMode: RonMode;
  specialTiles: { redDragon: 'chi' | 'pon' | 'none' };
  meldBonus: { chi: number; pon: number; kan: number; concealedKan: number };
  scoring: { base: number; cap: number; dealerMultiplier: number };
  /** 番型 -> 番数 */
  yakuFan: Record<string, number>;
  /** 庄家连庄（黄庄）最低番数 */
  dealerRepeatMinFan: number;
  /** 庄家赔付是否加倍 */
  dealerBonusEnabled: boolean;
  /** 放弃吃碰后，相关牌锁定不可打出（严档） */
  lockAfterPass: boolean;
  /** 是否启用敲牌机制（敲麻核心玩法） */
  allowKnock: boolean;
  /** 是否要求「已听牌」才能敲 */
  knockRequiresReadyHand: boolean;
  /** 敲牌番数 */
  knockFan: number;
}

export const DEFAULT_YAKU_FAN: Record<string, number> = {
  pinghu: 0,
  qiaopai: 1,
  qidui: 1,
  shisanyao: 8,
  quanbukao: 1,
  pengpenghu: 2,
  qingyise: 4,
  hunyise: 2,
  duanyaojiu: 1,
  quandaoyao: 2,
  sancesabugao: 3,
  yisesanbugao: 6,
  huntuolou: 2,
  ziyise: 8,
  qixingguiwei: 8,
  zimo: 1,
  gangshangkaihua: 1,
  qiangganghu: 1,
  haidilaoyue: 1,
  miaoshouhuichun: 1,
};

export const YAKU_NAMES: Record<string, string> = {
  pinghu: '平胡',
  qiaopai: '敲牌',
  qidui: '七对子',
  shisanyao: '十三幺',
  quanbukao: '全不靠',
  pengpenghu: '碰碰胡',
  qingyise: '清一色',
  hunyise: '混一色',
  duanyaojiu: '断幺九',
  quandaoyao: '全带幺',
  sancesabugao: '三色三步高',
  yisesanbugao: '一色三步高',
  huntuolou: '混老头',
  ziyise: '字一色',
  qixingguiwei: '七星归位',
  zimo: '自摸',
  gangshangkaihua: '杠上开花',
  qiangganghu: '抢杠胡',
  haidilaoyue: '海底捞月',
  miaoshouhuichun: '妙手回春',
};

export const DEFAULT_RULES: RuleSet = {
  id: 'default',
  name: '默认档',
  mustMeld: false,
  minFanToWin: 0,
  maxFan: 99,
  allowSelfDraw: true,
  allowRon: true,
  ronMode: 'two',
  specialTiles: { redDragon: 'pon' },
  meldBonus: { chi: 0, pon: 0, kan: 1, concealedKan: 2 },
  scoring: { base: 1, cap: 8, dealerMultiplier: 2 },
  yakuFan: { ...DEFAULT_YAKU_FAN },
  dealerRepeatMinFan: 0,
  dealerBonusEnabled: false,
  lockAfterPass: true,
  allowKnock: true,
  knockRequiresReadyHand: true,
  knockFan: 1,
};

export const RELAXED_RULES: RuleSet = {
  ...DEFAULT_RULES,
  id: 'relaxed',
  name: '宽松档',
  ronMode: 'one',
  minFanToWin: 0,
};

export const STRICT_RULES: RuleSet = {
  ...DEFAULT_RULES,
  id: 'strict',
  name: '严档',
  mustMeld: true,
  minFanToWin: 1,
  maxFan: 8,
  ronMode: 'all',
  dealerBonusEnabled: true,
  yakuFan: { ...DEFAULT_YAKU_FAN, pinghu: 1 },
};

export const RULE_PRESETS: RuleSet[] = [RELAXED_RULES, DEFAULT_RULES, STRICT_RULES];
