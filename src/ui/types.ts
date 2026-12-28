/**
 * UI 层共享类型（状态栏 / 操作条 / 结算面板）。
 */

/** 顶部状态栏数据 */
export interface HudStatus {
  /** 当前回合玩家（显示名，例如「东风」「南家」） */
  turn: string;
  /** 四家分数（按座位顺序） */
  scores: number[];
  /** 四家番数（按座位顺序） */
  fan: number[];
  /** 剩余牌墙张数 */
  wallLeft: number;
  /** 圈风（东/南/西/北） */
  roundWind: string;
  /** 可选：四家玩家名（缺省用「N号位」） */
  names?: string[];
  /** 可选：局数 */
  round?: number;
}

/** 操作条选项（吃 / 碰 / 杠 / 胡 / 过） */
export interface HudOption {
  /** 按钮文字，例如「碰」「吃 1」 */
  label: string;
  /** 动作类别，例如 'chi' / 'pon' / 'kan' / 'hu' / 'pass'，用于配色 */
  kind: string;
}

/** 结算面板的一行（番型名 + 番数） */
export interface HudResultRow {
  /** 番型名，例如「平胡」 */
  name: string;
  /** 番数 */
  fan: number;
}
