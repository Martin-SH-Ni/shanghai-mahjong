你是一个资深 TypeScript 游戏工程师。请在 /home/agentuser/projects/shanghai-mahjong 实现**敲牌（Knock / 锁张）机制** —— 这是「上海敲麻」区别于普通麻将的核心玩法。

## 唯一依据
/home/agentuser/projects/shanghai-mahjong/docs/KNOCK_RULE.md —— **先完整读这个文件**，它定义了全部语义和实现要点。

## 前置理解
先读这些文件了解现有结构：
- src/game/state.ts（PlayerState / GameState 定义、drawTile / discardTile）
- src/game/actions.ts（generateCalls / legalDiscards / isLocked）
- src/game/engine.ts（回合流转）
- src/rules/ruleset.ts（RuleSet 定义与预设）
- src/rules/yaku.ts（番型计算 evaluateWin）
- src/rules/decompose.ts（和牌分解）

## 要实现的清单（KNOCK_RULE.md §6）
1. `src/game/state.ts`：PlayerState 增加 `knocked: boolean`（默认 false）与 `lockedTiles: Tile[]`（默认 []）。
2. `src/rules/ruleset.ts`：RuleSet 增加
   - `allowKnock: boolean`（默认 true）
   - `knockRequiresReadyHand: boolean`（默认 true）
   - `knockFan: number`（默认 1）
   并把 `qiaopai: 1` 加入 `DEFAULT_YAKU_FAN` 和 `YAKU_NAMES`（名称「敲牌」）。
   注意：RELAXED/DEFAULT/STRICT 三档预设都要有这些字段。
3. `src/rules/yaku.ts`：`evaluateWin` 的 WinContext 增加 `knocked?: boolean`；当为 true 时加 `qiaopai` 番。
4. `src/game/actions.ts`：
   - 新增 `canKnock(state, seat): boolean` —— 手牌 13 张 + （若 knockRequiresReadyHand）已听牌 + 未敲过 + allowKnock。
     听牌判定请复用 src/rules/decompose.ts 与 src/ai/shanten.ts 的现成函数（自己看它们导出了什么），不要重写。
   - 新增 `executeKnock(state, seat): boolean` —— 设置 knocked=true，lockedTiles = 当前手牌快照。
   - `executeChi` / `executePon` / `executeKan`（在 engine 或 actions 里 wherever they live）之后：若玩家已敲牌，把新副露的牌加入其 lockedTiles。
   - `legalDiscards`（或等价函数）：若玩家已敲牌，只能从 lockedTiles 中选。
5. `src/game/engine.ts`：
   - 新回合开始、玩家摸牌前，若 `canKnock` 为真则该玩家可以执行 knock 动作（引擎层不自动执行，留给 UI/AI 决定）。
   - knock 动作不影响回合流转（不换人、不结束回合），玩家照常打牌。
   - 摸牌后 `knock` 不可用（已 14 张）。
6. `src/ai/`：
   - AI 决策时若能敲牌，有一定概率或按启发式选择敲（简单策略：能敲且当前听牌质量好则敲）。至少不要因此崩溃。
   - AI 被打牌时只能从 lockedTiles 里选（由 legalDiscards 保证即可）。
7. **渲染层不要动**（阶段5还没做）。

## 测试（必须新增）
在 tests/ 新建 `knock.test.ts`，至少覆盖：
- 13 张听牌时 canKnock 为 true；14 张时为 false
- 未听牌时（knockRequiresReadyHand=true）为 false
- executeKnock 后 lockedTiles 长度 == 手牌长度
- 敲牌后 legalDiscards 只返回锁定集合内的牌
- 敲牌后吃/碰，新副露的牌被加入 lockedTiles
- 敲牌后和牌，番型里包含「敲牌」+1 番
- allowKnock=false 时 canKnock 恒为 false

## 硬性要求
1. 先跑 `npx vitest run` 记录基线通过数（当前应为 53）。
2. 每改一个文件跑 `npx tsc --noEmit`。
3. 结束时 `npx vitest run` 必须**全绿且通过数 = 基线 + 新增测试数**。
4. 用最小化 patch 修改，不要重写整个文件。
5. 完成后 `git add -A && git commit -m "feat(knock): 实现敲牌锁张机制"`。

## 输出
简短总结：改了哪些文件、新增哪些测试、测试通过数、commit hash。

现在开始，直接写代码，不要先问我问题。
