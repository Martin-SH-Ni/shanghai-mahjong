import { Game } from '../src/game/engine';
import { playAutoRound } from '../src/game/auto';
import { DEFAULT_RULES } from '../src/rules/ruleset';
import { shanten, isWinningShape } from '../src/ai/shanten';
import { evaluateWin } from '../src/rules/yaku';

const g = new Game(DEFAULT_RULES, 12345);
g.start();
const st = g.state;
console.log('--- 发牌后手牌张数 ---');
for (const p of st.players) console.log(p.seat, p.hand.length);

// 造一个确定能自摸的手牌
const winHand: string[] = ['m1','m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p1','p2','p3'];
console.log('\n--- shanten/判定自检 ---');
console.log('isWinningShape(14张成型手) =', isWinningShape(winHand));
console.log('shanten(14张成型手) =', shanten(winHand));
const r = evaluateWin(winHand, [], { selfDraw: true, afterKan: false, robKan: false, lastTile: false }, DEFAULT_RULES);
console.log('evaluateWin.win =', r.win, 'fan =', r.totalFan, r.yaku.map(y=>y.name).join(','));

// 造一个听牌手牌，测 waits
const tenpai: string[] = ['m1','m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p1','p2'];
console.log('shanten(13张听牌) =', shanten(tenpai));

console.log('\n--- 跑 1 局看结束状态 ---');
const g2 = new Game(DEFAULT_RULES, 999);
g2.start();
const res = playAutoRound(g2);
const st2 = g2.state;
console.log('result =', res ? `win seat=${res.winners} fan=${res.totalFan}` : 'null');
console.log('phase =', st2.phase, 'wallIndex =', st2.wallIndex, '/', st2.wallEnd);
console.log('手牌张数', st2.players.map(p=>p.hand.length).join(','));
console.log('副露数', st2.players.map(p=>p.melds.length).join(','));
console.log('事件类型统计', JSON.stringify(st2.events.reduce((a:any,e)=>{a[e.type]=(a[e.type]||0)+1;return a;},{})));
console.log('最后 12 事件:');
for (const e of st2.events.slice(-12)) console.log('  ', e.type, e.message);
