/**
 * 多种子回测驱动器（敲牌改造后）
 * 修正统计口径：pinghu 是每局必带的 0 番标记，不计入特殊番型分布。
 *
 * 用法: npx tsx tools/multiseed.ts <preset> <groups> <gamesPerGroup>
 */
import { spawnSync } from 'node:child_process';
import { Game } from '../src/game/engine';
import { playAutoRound } from '../src/game/auto';
import { DEFAULT_RULES, RELAXED_RULES, STRICT_RULES } from '../src/rules/ruleset';

const preset = process.argv[2] ?? '默认档';
const GROUPS = parseInt(process.argv[3] ?? '20', 10);
const PER = parseInt(process.argv[4] ?? '500', 10);

const PRESET_MAP: Record<string, typeof DEFAULT_RULES> = {
  宽松档: RELAXED_RULES,
  默认档: DEFAULT_RULES,
  严档: STRICT_RULES,
};
const RULES = PRESET_MAP[preset] ?? DEFAULT_RULES;

interface GroupStat {
  dealer: number;
  idle: number;
  diff: number;
  wins: number;
  knockRounds: number;
  knockWins: number;
  yaku: Map<string, number>;
  totalFan: number;
  winRounds: number;
  flowRounds: number;
}

const groups: GroupStat[] = [];

for (let gi = 0; gi < GROUPS; gi++) {
  const seed = 900000 + gi * 7919;
  const game = new Game(RULES, seed);
  game.start();

  const gs: GroupStat = {
    dealer: 0, idle: 0, diff: 0, wins: 0,
    knockRounds: 0, knockWins: 0,
    yaku: new Map(), totalFan: 0, winRounds: 0, flowRounds: 0,
  };

  for (let r = 0; r < PER; r++) {
    const dealer = game.state.dealer;
    let res = null;
    try {
      res = playAutoRound(game);
    } catch (e) {
      console.log(`✗ 组${gi} 局${r} 异常: ${(e as Error).message}`);
      throw e;
    }
    if (res) {
      gs.winRounds++;
      gs.totalFan += res.totalFan;
      gs.wins += res.winners.length;
      for (const e of res.scores.entries) {
        if (e.seat === dealer) gs.dealer += e.delta;
        else gs.idle += e.delta;
      }
      // 排除 0 番 pinghu
      for (const key of res.yakuNames) {
        if (key === 'pinghu') continue;
        gs.yaku.set(key, (gs.yaku.get(key) ?? 0) + 1);
      }
      if (res.yakuNames.includes('knock') || res.yakuNames.includes('qiaopai')) {
        gs.knockRounds++;
        gs.knockWins++;
      }
    } else {
      gs.flowRounds++;
    }
    game.nextRound();
  }
  gs.diff = gs.dealer - gs.idle;
  groups.push(gs);
  process.stdout.write(
    `组 ${gi + 1}/${GROUPS} seed=${seed} 庄每局=${(gs.dealer / PER).toFixed(3)} ` +
    `闲每局=${(gs.idle / PER).toFixed(3)} 差=${(gs.diff / PER).toFixed(3)} ` +
    `和牌率=${((gs.winRounds / PER) * 100).toFixed(1)}% 敲=${gs.knockRounds}\n`,
  );
}

// ---- 汇总
const totalRounds = GROUPS * PER;
const dealerSum = groups.reduce((a, g) => a + g.dealer, 0);
const idleSum = groups.reduce((a, g) => a + g.idle, 0);
const winRounds = groups.reduce((a, g) => a + g.winRounds, 0);
const flowRounds = groups.reduce((a, g) => a + g.flowRounds, 0);
const totalFan = groups.reduce((a, g) => a + g.totalFan, 0);
const knockRounds = groups.reduce((a, g) => a + g.knockRounds, 0);
const dealerWins = groups.filter((g) => g.diff > 0).length;

// 组间 Z 值：庄闲差值的组均值 / 标准误
const diffs = groups.map((g) => g.diff / PER);
const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
const variance = diffs.reduce((a, b) => a + (b - mean) ** 2, 0) / (diffs.length - 1);
const se = Math.sqrt(variance / diffs.length);
const z = se > 0 ? mean / se : 0;

// 番型分布
const yakuTotal = new Map<string, number>();
for (const g of groups) g.yaku.forEach((v, k) => yakuTotal.set(k, (yakuTotal.get(k) ?? 0) + v));

console.log('\n===== 汇总 =====');
console.log(`档位: ${preset}`);
console.log(`局数: ${totalRounds} (${GROUPS}组 × ${PER})`);
console.log(`和牌率: ${((winRounds / totalRounds) * 100).toFixed(1)}%  流局率: ${((flowRounds / totalRounds) * 100).toFixed(1)}%`);
console.log(`平均番数: ${(totalFan / Math.max(1, winRounds)).toFixed(2)}`);
console.log(`庄家每局: ${(dealerSum / totalRounds).toFixed(3)}`);
console.log(`闲家每局: ${(idleSum / totalRounds).toFixed(3)}`);
console.log(`庄闲差值: ${((dealerSum - idleSum) / totalRounds).toFixed(3)}`);
console.log(`庄家占优组数: ${dealerWins}/${GROUPS}`);
console.log(`Z值: ${z.toFixed(2)}`);
console.log(`敲牌局数: ${knockRounds} (占和牌局 ${((knockRounds / Math.max(1, winRounds)) * 100).toFixed(1)}%)`);
console.log('\n----- 番型分布(已排除pinghu) -----');
const sorted: [string, number][] = [];
yakuTotal.forEach((v, k) => { sorted.push([k, v]); });
sorted.sort((a, b) => b[1] - a[1]);
for (const [k, v] of sorted) {
  console.log(`${k}: ${v} (${((v / Math.max(1, winRounds)) * 100).toFixed(1)}%)`);
}
