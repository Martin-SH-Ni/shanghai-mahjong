/**
 * 对局统计：胜局 / 胡牌率 / 番型分布 / 敲牌次数，持久化到 localStorage。
 *
 * 键名 `shmj_stats_v1`。读不到就用空统计。
 */
const STORE_KEY = 'shmj_stats_v1';

export interface Stats {
  /** 总局数 */
  rounds: number;
  /** 本家胡牌局数 */
  wins: number;
  /** 本家放铳局数（点数炮给别家） */
  deals: number;
  /** 本家自摸局数 */
  selfDraws: number;
  /** 流局局数 */
  draws: number;
  /** 累计番数 */
  fanTotal: number;
  /** 敲牌宣告总次数 */
  knocks: number;
  /** 番型 -> 出现次数 */
  yaku: Record<string, number>;
  /** 最近一局的番型名列表 */
  lastYaku: string[];
}

export const EMPTY_STATS: Stats = {
  rounds: 0,
  wins: 0,
  deals: 0,
  selfDraws: 0,
  draws: 0,
  fanTotal: 0,
  knocks: 0,
  yaku: {},
  lastYaku: [],
};

/** 深拷贝空统计（避免共享引用） */
export function emptyStats(): Stats {
  return {
    rounds: 0,
    wins: 0,
    deals: 0,
    selfDraws: 0,
    draws: 0,
    fanTotal: 0,
    knocks: 0,
    yaku: {},
    lastYaku: [],
  };
}

/** 读取统计（localStorage 不可用或数据损坏时返回空统计） */
export function loadStats(): Stats {
  const out = emptyStats();
  try {
    if (typeof localStorage === 'undefined') return out;
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return out;
    const obj = JSON.parse(raw) as Partial<Stats>;
    const num = (v: unknown): number => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.trunc(n) : 0;
    };
    out.rounds = num(obj.rounds);
    out.wins = num(obj.wins);
    out.deals = num(obj.deals);
    out.selfDraws = num(obj.selfDraws);
    out.draws = num(obj.draws);
    out.fanTotal = num(obj.fanTotal);
    out.knocks = num(obj.knocks);
    if (obj.yaku && typeof obj.yaku === 'object') {
      for (const [k, v] of Object.entries(obj.yaku)) {
        const n = num(v);
        if (n > 0) out.yaku[k] = n;
      }
    }
    if (Array.isArray(obj.lastYaku)) {
      out.lastYaku = obj.lastYaku.filter((x): x is string => typeof x === 'string').slice(0, 12);
    }
  } catch {
    // 数据损坏就用空统计
  }
  return out;
}

/** 保存统计（localStorage 不可用时静默忽略） */
export function saveStats(s: Stats): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    // 写失败就忽略
  }
}

/** 记录一局结果 */
export interface RoundRecord {
  /** 是否本家胡牌 */
  win: boolean;
  /** 是否自摸 */
  selfDraw: boolean;
  /** 是否流局 */
  draw: boolean;
  /** 是否点数炮给别家 */
  deal: boolean;
  /** 本局番数（未和牌为 0） */
  fan: number;
  /** 本局番型 key 列表 */
  yakuKeys: string[];
  /** 本局是否敲过牌 */
  knocked: boolean;
}

/** 把一局结果累加进统计 */
export function applyRound(s: Stats, r: RoundRecord): Stats {
  s.rounds += 1;
  if (r.draw) {
    s.draws += 1;
  } else if (r.win) {
    s.wins += 1;
    if (r.selfDraw) s.selfDraws += 1;
    s.fanTotal += r.fan;
    for (const k of r.yakuKeys) {
      s.yaku[k] = (s.yaku[k] || 0) + 1;
    }
    s.lastYaku = r.yakuKeys.slice(0, 12);
  } else if (r.deal) {
    s.deals += 1;
  }
  if (r.knocked) s.knocks += 1;
  return s;
}

/** 统计摘要文字（一行，用于状态栏或设置面板） */
export function statsSummary(s: Stats): string {
  if (s.rounds === 0) return '还没有对局记录';
  const winRate = Math.round((s.wins / s.rounds) * 100);
  const avgFan = s.wins > 0 ? (s.fanTotal / s.wins).toFixed(1) : '0.0';
  return `共 ${s.rounds} 局 · 胡牌 ${s.wins}（${winRate}%）· 自摸 ${s.selfDraws} · 放铳 ${s.deals} · 流局 ${s.draws} · 平均 ${avgFan} 番 · 敲牌 ${s.knocks} 次`;
}
