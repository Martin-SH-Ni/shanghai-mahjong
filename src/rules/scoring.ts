import type { RuleSet } from './ruleset';
import type { WinResult } from './yaku';

export interface ScoreEntry {
  seat: number;
  delta: number;
}

export interface ScoreResult {
  entries: ScoreEntry[];
  tai: number;
  cappedTai: number;
  totalDelta: number;
}

export function fanToTai(fan: number): number {
  return Math.max(1, fan);
}

/**
 * 结算：
 *  自摸：三家各付 tai*base，胡牌者收 3 倍
 *  荣和一炮两吃：两家胡牌者各收 1 倍，点炮者赔两份
 *  荣和一炮一吃：点炮者赔双倍
 *  点炮包三家：三家各付 1 倍给胡牌者
 */
export function settle(
  winSeats: number[],
  discarder: number,
  dealerSeat: number,
  selfDraw: boolean,
  win: WinResult,
  rules: RuleSet,
  seats: number = 4,
): ScoreResult {
  const tai = fanToTai(win.totalFan);
  const cap = rules.scoring.cap;
  const cappedTai = cap > 0 ? Math.min(tai, cap) : tai;
  const base = rules.scoring.base;
  const unit = cappedTai * base;
  const entries: ScoreEntry[] = [];
  for (let s = 0; s < seats; s++) entries.push({ seat: s, delta: 0 });

  if (selfDraw) {
    const dealerBonus = rules.dealerBonusEnabled && winSeats.includes(dealerSeat);
    const mult = dealerBonus ? rules.scoring.dealerMultiplier : 1;
    for (let s = 0; s < seats; s++) {
      if (winSeats.includes(s)) continue;
      entries[s].delta -= unit * mult;
    }
    const total = entries.filter((e) => e.delta < 0).reduce((a, b) => a + b.delta, 0);
    for (const w of winSeats) entries[w].delta += -total / winSeats.length;
  } else {
    if (rules.ronMode === 'all') {
      for (let s = 0; s < seats; s++) {
        if (winSeats.includes(s)) continue;
        entries[s].delta -= unit;
      }
      const owed = -entries.filter((e) => e.delta < 0).reduce((a, b) => a + b.delta, 0);
      for (const w of winSeats) entries[w].delta += owed / winSeats.length;
    } else if (rules.ronMode === 'two' && winSeats.length >= 2) {
      for (const w of winSeats) entries[w].delta += unit;
      entries[discarder].delta -= unit * winSeats.length;
    } else {
      const w = winSeats[0];
      entries[w].delta += unit * 2;
      entries[discarder].delta -= unit * 2;
    }
  }

  const totalDelta = entries.reduce((a, b) => a + b.delta, 0);
  return { entries, tai, cappedTai, totalDelta };
}
