import { Game } from '../src/game/engine';
import { playAutoRound } from '../src/game/auto';
import { DEFAULT_RULES } from '../src/rules/ruleset';

const g = new Game(DEFAULT_RULES, 20261227);
g.start();
try {
  const r = playAutoRound(g);
  console.log('result =', r ? `win fan=${r.totalFan}` : 'null');
} catch (e: any) {
  console.log('CRASH:', e.message);
  const st = g.state;
  console.log('wallIndex', st.wallIndex, 'wallEnd', st.wallEnd, 'wall.len', st.wall.length);
  for (const p of st.players) {
    console.log('seat', p.seat, 'hand', p.hand.length, 'bad:', p.hand.filter((t: any) => !t).length,
      'melds', p.melds.length);
  }
  console.log('last events:');
  for (const e of st.events.slice(-15)) console.log('  ', e.type, e.message);
}
