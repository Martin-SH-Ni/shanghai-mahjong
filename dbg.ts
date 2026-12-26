
import { evaluateWin } from './src/rules/yaku';
import { DEFAULT_RULES } from './src/rules/ruleset';
const ctx = { selfDraw: false, afterKan: false, robKan: false, lastTile: false };
const t = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','m4','m4'];
const r = evaluateWin(t, [], ctx, DEFAULT_RULES);
console.log(JSON.stringify(r.yaku));
const r2 = evaluateWin(['m1','m1','m1','p4','p4','p4','s7','s7','s7','m5','m5','m5','z1','z1'], [], ctx, DEFAULT_RULES);
console.log(JSON.stringify(r2.yaku));
