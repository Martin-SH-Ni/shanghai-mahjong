import type { GameState, Action } from '../game/state';
import { chooseDiscard, chooseCall } from './discard';

/** AI 决策：返回一个动作或在需要等待时返回 null */
export function aiDecide(state: GameState, seat: number): Action | null {
  return aiTurn(state, seat, []);
}

/** 简易 AI 玩家：给定状态返回该座位应执行的动作 */
export function aiTurn(state: GameState, seat: number, legalCalls: Action[]): Action | null {
  // 敲牌窗口（自己回合、摸牌前）：只可能宣告敲牌；不敲则返回 null，由调用方继续摸牌
  const hasKnock = legalCalls.some((a) => (a as { type: string }).type === 'knock');
  if (hasKnock) {
    const call = chooseCall(state, seat, legalCalls);
    return call && (call as { type: string }).type === 'knock' ? call : null;
  }
  if (state.phase === 'meldCall') {
    const call = chooseCall(state, seat, legalCalls);
    if (call) return call;
    return { type: 'pass', seat };
  }
  const choice = chooseDiscard(state, seat);
  return { type: 'discard', seat, tile: choice.tile };
}
