import { Game } from './src/game/engine';
import { playAutoRound } from './src/game/auto';
import { DEFAULT_RULES } from './src/rules/ruleset';

const g = new Game(DEFAULT_RULES, 20261226);
g.start();
const origEmit = (g as any).emit.bind(g);
let n = 0;
(g as any).emit = () => { n++; origEmit(); };
const res = playAutoRound(g);
console.log('res', res);
console.log('events', g.state.events.length);
console.log(g.state.events.slice(-25).map(e=>e.message).join('\n'));
console.log('wallIndex', g.state.wallIndex, 'phase', g.state.phase);
console.log('hands', g.state.players.map(p=>p.hand.length));
