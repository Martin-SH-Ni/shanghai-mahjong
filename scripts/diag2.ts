import { Game } from '../src/game/engine';
import { playAutoRound } from '../src/game/auto';
import { DEFAULT_RULES } from '../src/rules/ruleset';
import { shanten, isWinningShape, waits } from '../src/ai/shanten';
import { evaluateWin } from '../src/rules/yaku';

// 合法成型手：123 456 789 123 55
const winHand: string[] = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','p5','p5'];
// 13 张听牌：123 456 789 123 + 5（等 5）
const tenpai13: string[] = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','p5'];

console.log('--- 1. 成型手判定 ---');
console.log('isWinningShape(14) =', isWinningShape(winHand), '(期望 true)');
const r = evaluateWin(winHand, [], { selfDraw: true, afterKan: false, robKan: false, lastTile: false }, DEFAULT_RULES);
console.log('evaluateWin.win =', r.win, 'fan =', r.totalFan, '|', r.yaku.map(y=>y.name).join(','));
console.log('shanten(14成型) =', shanten(winHand), '(期望 -1)');
console.log('shanten(13听牌) =', shanten(tenpai13), '(期望 0)');
console.log('waits(13听牌) =', waits(tenpai13).join(','), '(期望 p5)');

console.log('\n--- 2. 庄家是否多摸一张 ---');
const g = new Game(DEFAULT_RULES, 12345);
g.start();
console.log('发牌后手牌 =', g.state.players.map(p=>p.hand.length).join(','), ' phase =', g.state.phase);
console.log('→ auto 循环遇到 phase=draw 会再摸一次 → 庄家 15 张');

console.log('\n--- 3. ron 是否能成立 ---');
// 构造：seat0 手牌 13 张听 p5，seat1 打出 p5
const g2 = new Game(DEFAULT_RULES, 777);
g2.start();
const p0 = g2.state.players[0];
p0.hand = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','m1','m2','m3','p5'];
p0.hand.sort();
g2.state.players[1].hand = ['p5','s1','s2','s3','s4','s5','s6','s7','s8','s9','z1','z2','z3'];
g2.perform(1, { type: 'discard', seat: 1, tile: 'p5' });
console.log('seat0 canWin(ron) =', g2.canWin(0, false), '(期望 true)');
console.log('seat0 legalCalls 含 ron =', g2.legalCalls(0).some(a=>a.type==='ron'), '(期望 true)');
const res = g2.perform(0, { type: 'ron', seat: 0, tile: 'p5' });
console.log('perform(ron) =', res ? `OK fan=${res.totalFan}` : 'null', '(期望 OK)');
console.log('→ checkWin 未把「被胡的那张牌」加进手牌 → ron 永远不成立');

console.log('\n--- 4. auto 一局详细 ---');
const g3 = new Game(DEFAULT_RULES, 999);
g3.start();
const r3 = playAutoRound(g3);
console.log('result =', r3 ? `win fan=${r3.totalFan}` : 'null');
console.log('手牌 =', g3.state.players.map(p=>p.hand.length).join(','), ' 副露 =', g3.state.players.map(p=>p.melds.length).join(','));
console.log('wall =', g3.state.wallIndex, '/', g3.state.wallEnd);
