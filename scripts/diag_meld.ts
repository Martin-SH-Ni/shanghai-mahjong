import { Game } from '../src/game/engine';
import { generateCalls, mustMeldNow } from '../src/game/actions';
import { aiTurn } from '../src/ai/player';
import { STRICT_RULES, DEFAULT_RULES } from '../src/rules/ruleset';
import type { GameState } from '../src/game/state';

function audit(rules: typeof DEFAULT_RULES, seed: number, rounds: number) {
  const g = new Game(rules, seed);
  g.start();
  let mustTrue = 0;      // mustMeldNow 为 true
  let aiPass = 0;        // 其中 AI 选了 pass
  let aiMeld = 0;        // 其中 AI 选了鸣牌
  let blocked = 0;       // AI pass 且被引擎阻断（pass 无效，机会丢失）
  let totalCallOpps = 0; // 有合法 call 机会的座位次数

  for (let r = 0; r < rounds; r++) {
    const st: GameState = g.state;
    let steps = 0;
    while (steps++ < 3000) {
      if (st.phase === 'roundEnd' || st.phase === 'gameEnd') break;
      if (st.phase === 'meldCall' && st.pendingDiscard) {
        const discarder = st.pendingDiscard.from;
        for (let s = 0; s < 4; s++) {
          const seat = (discarder + 1 + s) % 4;
          if (seat === discarder) continue;
          const calls = g.legalCalls(seat);
          if (calls.length > 0) totalCallOpps++;
          const must = mustMeldNow(st, calls);
          if (must) {
            mustTrue++;
            const act = aiTurn(st, seat, calls);
            if (!act || act.type === 'pass') { aiPass++; blocked++; }
            else aiMeld++;
          }
          break; // 每张弃牌只看第一个响应者，简化统计
        }
        // 继续推进这一张弃牌的响应流程
        let responded = false;
        for (let s = 0; s < 4; s++) {
          const seat = (discarder + 1 + s) % 4;
          if (seat === discarder) continue;
          const calls = g.legalCalls(seat);
          const call = aiTurn(st, seat, calls);
          if (call && call.type !== 'pass') {
            const res = g.perform(seat, call);
            if (res) { responded = true; break; }
            responded = true; break;
          }
        }
        if (!responded) {
          const next = (discarder + 1) % 4;
          st.pendingDiscard = undefined;
          st.phase = 'draw';
          st.turn = next;
          g.drawFor(next);
        }
        continue;
      }
      if (st.phase === 'draw') { g.drawFor(st.turn); continue; }
      if (st.phase === 'discard') {
        const seat = st.turn;
        const selfActions = g.legalSelfActions(seat);
        if (selfActions.some((a) => a.type === 'zimo')) { const res = g.checkWin(seat, true); if (res) break; }
        const kanAction = selfActions.find((a) => a.type === 'ankan' || a.type === 'bu' || a.type === 'shouminkan');
        if (kanAction) { g.perform(seat, kanAction); continue; }
        const choice = aiTurn(st, seat, []);
        if (choice && choice.type === 'discard') g.perform(seat, choice);
        else g.perform(seat, { type: 'discard', seat, tile: st.players[seat].hand[0] });
        continue;
      }
    }
    g.nextRound();
  }
  console.log(`rules=${rules.name} 有call机会座位次=${totalCallOpps} mustMeldNow为真=${mustTrue} 其中AI选鸣牌=${aiMeld} AI选pass(被阻断)=${aiPass}`);
}

audit(DEFAULT_RULES, 20261229, 300);
audit(STRICT_RULES, 20261229, 300);
