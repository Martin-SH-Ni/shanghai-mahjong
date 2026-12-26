# 任务：修复引擎「永远无法和牌」的三个致命 bug

项目：`/home/agentuser/projects/shanghai-mahjong`

## 现状（已实测）
`npx tsx scripts/simulate.ts 200` 输出：**3 个规则档全部「局数 200，和牌 0，流局 200」**。
引擎根本打不出一局和牌。单元测试全绿但没覆盖这个路径（测试都是构造手牌直接调 `evaluateWin`，绕过了发牌/回合流转）。

## 根因（已定位，不要重新排查，直接按此修）

### Bug 1：庄家手牌多一张（15 张）——`src/game/state.ts` 的 `deal()`
```ts
export function deal(state: GameState): void {
  for (let i = 0; i < 13; i++) {
    for (let round = 0; round < 4; round++) {
      const seat = (state.dealer + round) % 4;
      const t = state.wall[state.wallIndex++];
      state.players[seat].hand.push(t);
    }
  }
  // 庄家 14 张
  state.players[state.dealer].hand.push(state.wall[state.wallIndex++]);  // ← 这里庄家已是 13+1=14
  ...
  state.phase = 'draw';
  state.turn = state.dealer;
}
```
发完牌后 `phase='draw'`、`turn=庄家`，随后 `auto.ts` 的 `if (st.phase === 'draw') { g.drawFor(st.turn); }` 会**再给庄家摸一张 → 15 张**。
非庄家是 13 张摸成 14 张（正确），庄家却成了 15 张。

**修法**：保留「庄家 14 张」的发牌方式，但让庄家**不额外摸牌**。推荐做法：在 `deal()` 末尾把 `phase` 直接设为 `'discard'`、`turn = 庄家`（庄家 14 张已经齐了，直接进入出牌阶段），而 `auto.ts` 里 `phase==='draw'` 分支只在非庄家回合走到时生效。
> 更稳妥的替代方案：庄家仍走 `draw` 阶段，但 `drawFor` 里判断「若该座位手牌已达 14 张则跳过摸牌直接转 discard」。**你选一种实现，但必须保证：任何时刻每家手牌张数满足「非庄家 13 张待摸、庄家 14 张待打」，且轮到庄家第一回合时他的手牌正好 14 张。**

### Bug 2：荣和（ron）判定时缺了「和的那张牌」——`src/game/engine.ts` 的 `checkWin()`
荣和时，`p.hand` 只有 13 张（对方打出的那张牌**不在**手牌里），而 `evaluateWin` 需要 14 张才能拆出「四面子一雀头」。

当前代码：
```ts
checkWin(seat: number, selfDraw: boolean, tile?: Tile): RoundResult | null {
  const p = st.players[seat];
  ...
  const res = evaluateWin(p.hand, melds, {...}, st.rules);
```
`perform(..., {type:'ron', tile})` 里 `action.tile` 是被和的那张牌（`pendingDiscard.tile`），但 `checkWin` **没有把它加进手牌**。

**修法**：`checkWin` 在 `selfDraw === false` 时，必须把 `tile`（荣和的牌）加入手牌副本后再判定：
```ts
const hand = selfDraw ? p.hand.slice() : p.hand.concat([tile ?? st.pendingDiscard!.tile]);
```
自摸时手牌本来就已含刚摸的那张（`drawTile` 已 push 进手牌），**不要重复加**。
> 注意：`checkWin` 是非破坏性判定，**绝不能修改 `p.hand` 本身**，必须用副本。
> 另外 `canWin(seat, false)` 也有同样问题（它用于过滤 ron 动作是否合法），必须同步修复。

### Bug 3：庄家先手却按「摸牌后」流程走，导致第一轮庄家也是 14 张——与 Bug 1 同源
`auto.ts` 的 `phase==='draw'` 分支无条件 `g.drawFor(st.turn)`，没有区分庄家首回合。

## 附加修复（顺手做掉）

### Bug 4：`legalSelfActions` 总是返回 `zimo` 动作
`src/game/actions.ts` 的 `generateSelfActions` 里：
```ts
if (state.rules.allowSelfDraw) {
  out.push({ type: 'zimo', seat });
}
```
**无条件**加 zimo。`auto.ts` 里靠 `selfActions.some(a => a.type === 'zimo')` 来判断能否自摸——但它没调用 `checkWin`，而是直接调 `g.checkWin(seat, true)`（这个是对的）。但 `legalSelfActions` 语义上应该只返回**真正可执行**的动作。

**修法**：`generateSelfActions` 只在**确实能和牌**时才加 `zimo`（用 `isWinningShape` 或 `evaluateWin` 判定 concealed 部分能否拆成 4 面子 + 雀头，注意此时手牌是 14 张）。
> 如果改这里会影响 `auto.ts` 的自摸流程，请确保 `auto.ts` 改为：`if (selfActions.some(a=>a.type==='zimo')) { const res = g.checkWin(seat, true); if (res) return res; }` 这段逻辑仍然正确（它本来就正确，checkWin 内部会再判一次）。

### Bug 5：`GameEvent.data?: any` 违反禁 any
`src/game/state.ts` 的 `GameEvent.data?: any` → 改成 `unknown`。
`logEvent` 的 `opts.data?: any` → 改成 `unknown`。
若因此有编译错误，在使用处加类型收窄。

### Bug 6：`createGame` 里 `isDealer: seat === 0` 硬编码
`createGame` 里 `dealer` 字段默认是 0，恰好和 `seat===0` 一致，所以现在没暴露问题。但 `nextRound()` 会改庄家，此时 `isDealer` 字段就与 `state.dealer` 不一致了（`nextRound` 里已经手动重设了 `isDealer`，所以实际是对的）。请核对 `nextRound` 的实现是否正确维护 `isDealer`，如无问题加注释说明即可。

## 必须新增的回归测试（关键，防止再退化）

在 `tests/engine.test.ts`（或新建 `tests/round.test.ts`）中加入**端到端对局测试**，而不是只测 `evaluateWin`：

1. **手牌张数不变式**：跑 50 局全自动，每局每个关键节点检查：每家手牌张数 ∈ {13, 14}（暗牌部分），副露张数正确（每副露吃/碰扣 2 张牌进副露、杠扣 3 张）。
2. **必然出现和牌**：跑 500 局全自动（用固定 seed 保证可复现），断言**至少有几局和牌**（期望和牌率 > 60%，流局率 < 40%）。这是最重要的回归测试。
3. **分数守恒**：每局结束时四个座位的分数变化之和 == 0（`scoring.settle` 已保证，测试要验证整条链路没破坏它）。
4. **自摸与荣和都能触发**：统计 500 局里自摸次数 > 0 且荣和次数 > 0（若某项为 0，说明该路径还有 bug）。

## 验收标准（全部必须通过）
```
cd /home/agentuser/projects/shanghai-mahjong
npx tsc --noEmit          # 零错误
npx vitest run            # 全部通过，且包含新增的端到端测试
npx tsx scripts/simulate.ts 500   # 必须出现和牌！输出形如：
#   局数 500，和牌 XXX，流局 XX，平均番数 X.XX
#   且三档规则都如此
npm run build             # 成功
```

**`npx tsx scripts/simulate.ts 500` 的输出必须出现 `和牌 XXX` 且 XXX > 0**，否则视为未完成。

## 约束
- 只改本项目内文件。
- 不要删除现有测试；不要把失败的断言改成「以实现为准」来掩盖问题。
- 所有注释用中文。
- 修完跑一遍完整验收，把四条命令的**真实输出**贴在最终回复里。

## 输出
最后一行打印 `ENGINE_FIX_DONE`（若有未通过项打印 `ENGINE_FIX_FAILED: <原因>`）。
