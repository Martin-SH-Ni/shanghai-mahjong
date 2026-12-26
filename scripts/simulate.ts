import { Game } from '../src/game/engine';
import { playAutoRound } from '../src/game/auto';
import { DEFAULT_RULES, RULE_PRESETS } from '../src/rules/ruleset';
import { YAKU_NAMES } from '../src/rules/ruleset';

const N = parseInt(process.argv[2] || '20', 10);

for (const rules of RULE_PRESETS) {
  console.log(`\n===== 规则档：${rules.name} =====`);
  let wins = 0, rounds = 0, flow = 0;
  const yakuCount = new Map<string, number>();
  let totalFan = 0;
  const g = new Game(rules, 20261226);
  for (let i = 0; i < N; i++) {
    g.start();
    const res = playAutoRound(g);
    rounds++;
    if (res) {
      wins++;
      totalFan += res.totalFan;
      for (const y of res.yakuNames) {
        yakuCount.set(y, (yakuCount.get(y) || 0) + 1);
      }
    } else {
      flow++;
    }
  }
  console.log(`局数 ${rounds}，和牌 ${wins}，流局 ${flow}，平均番数 ${wins ? (totalFan / wins).toFixed(2) : 'N/A'}`);
  const sorted = Array.from(yakuCount.entries()).sort((a, b) => b[1] - a[1]);
  for (const [k, v] of sorted) console.log(`  ${YAKU_NAMES[k] || k}: ${v}`);
}
console.log('\nSIM_DONE');
