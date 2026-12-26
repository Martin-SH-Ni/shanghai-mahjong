import { Game, type RoundResult } from './engine';
import type { Action, GameState } from './state';
import { aiTurn } from '../ai/player';
import { evaluateWin } from '../rules/yaku';

/**
 * 自动推进一局：所有座位都由 AI 驱动。
 * 返回本局结果（若流局则 winners 为空）。
 */
export function playAutoRound(game: Game, maxSteps = 2000): RoundResult | null {
  const g = game;
  let steps = 0;
  let pendingCalls: Action[] = [];
  let callSeat = -1;

  while (steps++ < maxSteps) {
    const st = g.state;

    if (st.phase === 'roundEnd' || st.phase === 'gameEnd') return null;

    // 等待吃碰杠胡响应
    if (st.phase === 'meldCall' && st.pendingDiscard) {
      const discarder = st.pendingDiscard.from;
      let responded = false;
      for (let s = 0; s < 4; s++) {
        const seat = (discarder + 1 + s) % 4;
        if (seat === discarder) continue;
        const calls = g.legalCalls(seat);
        if (calls.some((a) => a.type === 'ron')) {
          const win = tryRon(g, seat);
          if (win) return win;
        }
        const call = aiTurn(st, seat, calls);
        if (call && call.type !== 'pass') {
          const res = g.perform(seat, call);
          if (res) return res;
          responded = true;
          break;
        }
      }
      if (!responded) {
        // 无人响应 → 下家摸牌
        const next = (discarder + 1) % 4;
        st.pendingDiscard = undefined;
        st.phase = 'draw';
        st.turn = next;
        g.drawFor(next);
      }
      continue;
    }

    if (st.phase === 'draw') {
      g.drawFor(st.turn);
      continue;
    }

    if (st.phase === 'discard') {
      const seat = st.turn;
      // 先看能否自摸
      const selfActions = g.legalSelfActions(seat);
      if (selfActions.some((a) => a.type === 'zimo')) {
        const res = g.checkWin(seat, true);
        if (res) return res;
      }
      // 杠
      const kanAction = selfActions.find((a) => a.type === 'ankan' || a.type === 'bu' || a.type === 'shouminkan');
      if (kanAction) {
        g.perform(seat, kanAction);
        continue;
      }
      const choice = aiTurn(st, seat, []);
      if (choice && choice.type === 'discard') {
        g.perform(seat, choice);
      } else {
        g.perform(seat, { type: 'discard', seat, tile: st.players[seat].hand[0] });
      }
      continue;
    }
  }
  return null;
}

function tryRon(g: Game, seat: number): RoundResult | null {
  const res = g.checkWin(seat, false);
  return res;
}
