/**
 * 批量回测脚本：让 4 个 AI 自动打若干局，统计收益/番型/点炮分布。
 *
 * 用法：
 *   npx tsx scripts/backtest.ts [局数=200] [种子=20261229] [--preset=宽松档|默认档|严档] [--rules=<json路径>] [--quiet]
 *
 * 参数说明：
 *   局数            位置参数 1，回测局数，默认 200（流局也算一局）
 *   种子            位置参数 2，随机种子，默认 20261229（同种子结果完全可复现）
 *   --preset=       规则档位：宽松档 / 默认档 / 严档，默认 默认档
 *   --rules=<路径>  从 JSON 文件加载规则（未给出的字段用 DEFAULT_RULES 补齐），优先于 --preset
 *   --quiet         不打印每局明细，只打印四段统计
 *
 * 输出四段（均带 ===== 分隔）：
 *   1) 生效规则  2) 总体  3) 座位收益  4) 番型分布（含点炮/被点炮统计）
 *
 * 约定：
 *   - 每局必须调用 game.nextRound() 推进，保证庄家轮转、牌墙不同。
 *   - 分数以脚本自己累加的 seatScores 为准；engine 的 players[i].score 只做交叉校验，
 *     不一致时打印警告但不影响输出。
 *   - 点炮次数 = 本座位打出的牌被他人荣和（放铳）；被点炮次数 = 本座位荣和（接炮）。
 *   - 任何一局 playAutoRound 抛异常都会打印局号/庄家/phase 后原样抛出，不吞异常。
 */
import { readFileSync } from 'fs';
import { Game, type RoundResult } from '../src/game/engine';
import { playAutoRound } from '../src/game/auto';
import {
  DEFAULT_RULES,
  RELAXED_RULES,
  STRICT_RULES,
  YAKU_NAMES,
  type RuleSet,
} from '../src/rules/ruleset';

// ---------------------------------------------------------------- 参数解析

const argv = process.argv.slice(2);
const positional: string[] = [];
let presetArg: string | null = null;
let rulesPath: string | null = null;
let quiet = false;

for (const a of argv) {
  if (a === '--quiet') {
    quiet = true;
  } else if (a.startsWith('--preset=')) {
    presetArg = a.slice('--preset='.length);
  } else if (a.startsWith('--rules=')) {
    rulesPath = a.slice('--rules='.length);
  } else if (a.startsWith('--')) {
    throw new Error(`未知参数：${a}`);
  } else {
    positional.push(a);
  }
}

function parseIntArg(raw: string | undefined, fallback: number, label: string): number {
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error(`${label} 必须是整数，收到：${raw}`);
  }
  return n;
}

const ROUNDS = parseIntArg(positional[0], 200, '局数');
const SEED = parseIntArg(positional[1], 20261229, '种子');
if (ROUNDS <= 0) throw new Error(`局数必须为正整数，收到：${ROUNDS}`);

const PRESETS: Record<string, RuleSet> = {
  宽松档: RELAXED_RULES,
  默认档: DEFAULT_RULES,
  严档: STRICT_RULES,
};

function loadRules(): { rules: RuleSet; label: string } {
  if (rulesPath) {
    const json = JSON.parse(readFileSync(rulesPath, 'utf8')) as Partial<RuleSet>;
    const rules: RuleSet = {
      ...DEFAULT_RULES,
      ...json,
      specialTiles: { ...DEFAULT_RULES.specialTiles, ...(json.specialTiles ?? {}) },
      meldBonus: { ...DEFAULT_RULES.meldBonus, ...(json.meldBonus ?? {}) },
      scoring: { ...DEFAULT_RULES.scoring, ...(json.scoring ?? {}) },
      yakuFan: { ...DEFAULT_RULES.yakuFan, ...(json.yakuFan ?? {}) },
    };
    return { rules, label: rules.name || rulesPath };
  }
  const key = presetArg ?? '默认档';
  const rules = PRESETS[key];
  if (!rules) {
    throw new Error(`未知档位：${key}（可选：宽松档 / 默认档 / 严档）`);
  }
  return { rules, label: rules.name };
}

const { rules: RULES, label: RULES_LABEL } = loadRules();

// ---------------------------------------------------------------- 格式化工具

function dispWidth(s: string): number {
  let w = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0;
    const wide =
      (c >= 0x1100 && c <= 0x115f) ||
      (c >= 0x2e80 && c <= 0xa4cf) ||
      (c >= 0xac00 && c <= 0xd7a3) ||
      (c >= 0xf900 && c <= 0xfaff) ||
      (c >= 0xfe30 && c <= 0xfe6f) ||
      (c >= 0xff00 && c <= 0xff60) ||
      (c >= 0xffe0 && c <= 0xffe6);
    w += wide ? 2 : 1;
  }
  return w;
}

function padEndW(s: string, width: number): string {
  return s + ' '.repeat(Math.max(0, width - dispWidth(s)));
}

function padStartW(s: string, width: number): string {
  return ' '.repeat(Math.max(0, width - dispWidth(s))) + s;
}

/** 分数：整数可带负号；万一出现小数则保留 2 位，避免掩盖异常 */
function fmtScore(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(2);
}

function fmtAvg(v: number): string {
  return (Object.is(v, -0) ? 0 : v).toFixed(2);
}

function fmtPct(numerator: number, denominator: number): string {
  if (denominator === 0) return '0.0%';
  return ((numerator / denominator) * 100).toFixed(1) + '%';
}

function fmtBool(v: boolean): string {
  return v ? 'true' : 'false';
}

// ---------------------------------------------------------------- 回测主循环

const game = new Game(RULES, SEED);
game.start();

/** 脚本自己维护的分数（输出以此为准） */
const seatScores: number[] = [0, 0, 0, 0];
const winCount: number[] = [0, 0, 0, 0];
const dealerRounds: number[] = [0, 0, 0, 0];
/** 点炮次数（本座位放铳） */
const dealInCount: number[] = [0, 0, 0, 0];
/** 被点炮次数（本座位荣和/接炮） */
const dealtIntoCount: number[] = [0, 0, 0, 0];

const yakuCount = new Map<string, number>();

let flowRounds = 0;
let winRounds = 0;
let zimoRounds = 0;
let ronRounds = 0;
let totalFan = 0;
let dealerScoreSum = 0;
let idleScoreSum = 0;
let crossCheckWarnings = 0;

for (let round = 1; round <= ROUNDS; round++) {
  const dealer = game.state.dealer;
  dealerRounds[dealer]++;

  let res: RoundResult | null;
  try {
    res = playAutoRound(game);
  } catch (err) {
    console.log(
      `✗ 第 ${round} 局 playAutoRound 抛异常：dealer=${game.state.dealer} phase=${game.state.phase}`,
    );
    throw err;
  }

  if (res) {
    winRounds++;
    totalFan += res.totalFan;
    for (const e of res.scores.entries) {
      seatScores[e.seat] += e.delta;
      if (e.seat === dealer) dealerScoreSum += e.delta;
      else idleScoreSum += e.delta;
    }
    for (const w of res.winners) winCount[w]++;
    for (const key of res.yakuNames) {
      yakuCount.set(key, (yakuCount.get(key) ?? 0) + 1);
    }
    if (res.selfDraw) {
      zimoRounds++;
    } else {
      ronRounds++;
      const from = game.state.pendingDiscard ? game.state.pendingDiscard.from : undefined;
      if (from === undefined) {
        console.log(`⚠️ 第 ${round} 局荣和但找不到点炮者（pendingDiscard 为空），点炮统计跳过`);
      } else {
        dealInCount[from]++;
      }
      for (const w of res.winners) dealtIntoCount[w]++;
    }
  } else {
    flowRounds++;
  }

  // 交叉校验：engine 内部累加的分数应与脚本累加一致
  for (let s = 0; s < 4; s++) {
    const engineScore = game.state.players[s].score;
    if (engineScore !== seatScores[s]) {
      crossCheckWarnings++;
      console.log(
        `⚠️ 第 ${round} 局分数交叉校验不一致：座位=${s} 脚本=${seatScores[s]} 引擎=${engineScore}`,
      );
    }
  }

  if (!quiet) {
    const winners = res ? res.winners : [];
    console.log(
      `第 ${round} 局 庄家=${dealer} 和牌=[${winners.join(',')}] 番数=${res ? res.totalFan : 0} 流局=${fmtBool(res === null)}`,
    );
  }

  // 每局结束（含流局）都推进：庄家轮转、牌墙不同
  game.nextRound();
}

// ---------------------------------------------------------------- 输出

// 1) 生效规则
console.log('===== 生效规则 =====');
console.log(`档位：${RULES_LABEL}（id=${RULES.id}）`);
console.log(
  `mustMeld=${fmtBool(RULES.mustMeld)} minFanToWin=${RULES.minFanToWin} maxFan=${RULES.maxFan} ronMode=${RULES.ronMode}`,
);
console.log(
  `scoring.base=${RULES.scoring.base} cap=${RULES.scoring.cap} dealerMultiplier=${RULES.scoring.dealerMultiplier} dealerBonusEnabled=${fmtBool(RULES.dealerBonusEnabled)}`,
);
console.log(
  `allowKnock=${fmtBool(RULES.allowKnock)} knockRequiresReadyHand=${fmtBool(RULES.knockRequiresReadyHand)} knockFan=${RULES.knockFan} lockAfterPass=${fmtBool(RULES.lockAfterPass)}`,
);
console.log(`局数=${ROUNDS} 种子=${SEED}`);

// 2) 总体
console.log('===== 总体 =====');
console.log(`局数：${ROUNDS}`);
console.log(`流局数：${flowRounds}`);
console.log(`和牌率：${fmtPct(winRounds, ROUNDS)}`);
console.log(`平均番数：${winRounds === 0 ? '0.00' : (totalFan / winRounds).toFixed(2)}`);
console.log(`自摸局数：${zimoRounds}`);
console.log(`荣和局数：${ronRounds}`);

// 3) 座位收益
console.log('===== 座位收益 =====');
const cols = [
  { title: '座位', width: 6, align: 'end' as const },
  { title: '总分', width: 10, align: 'end' as const },
  { title: '每局均值', width: 12, align: 'end' as const },
  { title: '和牌率', width: 10, align: 'end' as const },
  { title: '庄家局数', width: 12, align: 'end' as const },
];
const renderRow = (cells: string[]): string =>
  cells
    .map((c, i) => (cols[i].align === 'end' ? padStartW(c, cols[i].width) : padEndW(c, cols[i].width)))
    .join(' ');
console.log(renderRow(cols.map((c) => c.title)));
console.log(cols.map((c) => '-'.repeat(c.width)).join(' '));
for (let s = 0; s < 4; s++) {
  console.log(
    renderRow([
      String(s),
      fmtScore(seatScores[s]),
      fmtAvg(seatScores[s] / ROUNDS),
      fmtPct(winCount[s], ROUNDS),
      String(dealerRounds[s]),
    ]),
  );
}
const idleSeatRounds = ROUNDS * 3;
console.log(`庄家每局平均分：${fmtAvg(ROUNDS === 0 ? 0 : dealerScoreSum / ROUNDS)}（庄家局数 ${ROUNDS}）`);
console.log(`闲家每局平均分：${fmtAvg(idleSeatRounds === 0 ? 0 : idleScoreSum / idleSeatRounds)}（闲家座位局数 ${idleSeatRounds}）`);
const totalSum = seatScores.reduce((a, b) => a + b, 0);
console.log(`四家总分之和：${fmtScore(totalSum)}`);
if (totalSum !== 0) {
  console.log(`⚠️ 分数不守恒：sum = ${fmtScore(totalSum)}`);
}
if (crossCheckWarnings > 0) {
  console.log(`⚠️ 引擎分数交叉校验不一致 ${crossCheckWarnings} 次（详见上方警告）`);
} else {
  console.log('引擎分数交叉校验：一致');
}

// 4) 番型分布
console.log('===== 番型分布 =====');
const sortedYaku = Array.from(yakuCount.entries()).sort(
  (a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0),
);
if (sortedYaku.length === 0) {
  console.log('（本批次没有任何番型）');
} else {
  const nameWidth = Math.max(
    dispWidth('番型'),
    ...sortedYaku.map(([k]) => dispWidth(YAKU_NAMES[k] ?? k)),
  );
  console.log(
    `${padEndW('番型', nameWidth)}  ${padStartW('次数', 8)}  ${padStartW('占比(占和牌局)', 16)}`,
  );
  console.log(`${'-'.repeat(nameWidth)}  ${'-'.repeat(8)}  ${'-'.repeat(16)}`);
  for (const [key, n] of sortedYaku) {
    const name = YAKU_NAMES[key] ?? key;
    console.log(`${padEndW(name, nameWidth)}  ${padStartW(String(n), 8)}  ${padStartW(fmtPct(n, winRounds), 16)}`);
  }
}
console.log('--- 点炮统计 ---');
console.log(
  `${padEndW('座位', 6)}  ${padStartW('点炮次数(放铳)', 18)}  ${padStartW('被点炮次数(接炮荣和)', 24)}`,
);
console.log(`${'-'.repeat(6)}  ${'-'.repeat(18)}  ${'-'.repeat(24)}`);
for (let s = 0; s < 4; s++) {
  console.log(
    `${padEndW(String(s), 6)}  ${padStartW(String(dealInCount[s]), 18)}  ${padStartW(String(dealtIntoCount[s]), 24)}`,
  );
}

console.log('BACKTEST_DONE');
