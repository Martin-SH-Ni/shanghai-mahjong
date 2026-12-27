你是一个资深 TypeScript 游戏工程师。请在 /home/agentuser/projects/shanghai-mahjong 修复三个已知缺陷。**禁止引入任何新 npm 依赖**，禁止改动 `src/tiles/`、`src/rules/yaku.ts`、`src/rules/scoring.ts`、`src/rules/decompose.ts` 的对外接口。

先读这些文件了解现状（可以读，可以小改，但不要大改结构）：
- src/game/state.ts（createGame / deal / drawTile / discardTile / PlayerState）
- src/game/engine.ts（Game 类，start() / perform() / applyMeld() / drawFor()）
- src/game/actions.ts（legalDiscards / canKnock / executeKnock / isReadyHand / isLocked）
- src/ai/player.ts、src/ai/discard.ts（AI 选牌与叫牌）
- tests/regression.test.ts（现有 67 个测试，基线不得低于 67）

## 缺陷 1（致命）：`Game.start()` 重复发牌导致状态污染

现象：`npx tsx scripts/simulate.ts 20` 直接崩：
```
TypeError: Cannot read properties of undefined (reading 'charAt')
    at suitOf (src/tiles/tiles.ts:18:50)
    at tileId (src/tiles/ids.ts:6:13)
    at countsOf (src/rules/decompose.ts:16:28)
    at enumerateDecompositions (src/rules/decompose.ts:72:18)
    at evaluateWin (src/rules/yaku.ts:164:18)
    at Game.canWin (src/game/engine.ts:70:17)
    at Game.legalSelfActions (src/game/engine.ts:81:50)
```
根因：`Game.start()` 只调 `deal(this.state)`，但 `deal()` 是 `hand.push(...)` 累加，**不重置** 手牌 / 弃牌 / 副露 / 牌墙指针 / 敲牌状态。第 2 局开始时每家手里已经 13 张旧牌，再 push 就超过 14 张，数组出现空洞（undefined），`suitOf(undefined)` 崩溃。

修法要求：
- 在 `Game.start()` 里，**重新创建一份全新的 GameState**（复用 `createGame(this.state.rules, seed)`），再对该新 state 调用 `deal()`。seed 需可复现：构造函数接收的 seed 要能保留（若构造时没给 seed，则每局用一个新的随机 seed 并存回 `this.state.seed`）。
- `deal()` 本身保持"只做发牌"，不要在里面塞重置逻辑，重置职责放在 `Game.start()`。
- 修完后 `npx tsx scripts/simulate.ts 20` 必须能跑完三档规则并输出 `局数 20，和牌 XX，流局 YY`（和牌数 > 0）。

## 缺陷 2：敲牌后的锁张约束未接入弃牌校验

现状：`PlayerState.knocked` / `lockedTiles` 已存在，`executeKnock` 会 `lockedTiles = hand.slice()`，但 `legalDiscards()` 只过滤 `isLocked(state, seat, t)`（那是严档 pass 锁牌），**完全没有考虑 knocked 状态**——已敲牌玩家仍能打出 lockedTiles 之外的牌。

修法要求：
- 在 `legalDiscards(state, seat)` 中：若 `state.players[seat].knocked` 为 true，合法弃牌集合必须收窄为「手牌中属于 lockedTiles 的牌（按出现次数匹配）」。若收窄后为空，则退化为「lockedTiles 中仍在手里的牌」。
- 在 `src/game/engine.ts` 的 `perform()` 的 `'discard'` 分支里，**再校验一次**（防御式）：若该玩家已敲牌而打出的牌不在 lockedTiles 内，**拒绝这次弃牌**（不改变任何状态，返回 null）。引擎层校验是必须的，因为外部可能绕过 legalDiscards。
- AI 侧（`src/ai/`）在已敲牌时也只能从 lockedTiles 里选牌——检查 `aiTurn` / discard 选择逻辑，必要时按上面的收窄集合过滤。

## 缺陷 3：吃/碰/杠后副露的牌未自动加入 lockedTiles

需求来源：docs/KNOCK_RULE.md —— 敲麻的"敲牌"是**整局锁定**，吃碰杠副露出去的牌同样属于已宣告的手牌，必须一并锁定，否则敲牌玩家可以通过副露把牌"换掉"，破坏敲牌语义。

修法要求：
- 在 `src/game/engine.ts` 的 `applyMeld()` 里，chi / pon / shouminkan / ankan / bu 五个分支中，**副露出去的每一张牌都要加入该玩家的 `lockedTiles`**（用 `p.lockedTiles.push(tile)` 或等价方式，注意 `lockedTiles` 是牌型数组，允许重复张数）。
- 补杠 `bu` 分支只移除 1 张，也要加入 1 张。
- 注意：`applyMeld` 里 chi/pon 分支内部已经 push 过 meld，方法末尾还有一段 `if (meld) { p.melds.push(meld); }`——**这是历史重复 push bug（已修过一次）**，你改这块时必须确认 meld 只被 push 一次，不要重新引入重复。

## 附带要求

4. 新建 `tests/knock.test.ts`，覆盖：
   - `canKnock` 在 13 张听牌手牌上返回 true，非听牌手牌返回 false
   - `executeKnock` 之后 `lockedTiles` 长度 = 13 且内容等于手牌
   - 已敲牌玩家的 `legalDiscards` 只返回 lockedTiles 内的牌
   - 引擎层 `perform('discard', 非 lockedTiles 的牌)` 被拒绝，状态不变
   - 吃/碰后副露的牌出现在 `lockedTiles` 里
   测试文件用 vitest，风格与 `tests/regression.test.ts` 保持一致。
5. 修完后跑三连验并把输出贴进最终总结：
   - `npx tsc --noEmit` → 必须零错误（**注意：先删除 scripts/dbg.ts、scripts/dbg2.ts、scripts/dbg3.ts 这三个临时诊断脚本**）
   - `npx vitest run` → 通过数必须 ≥ 67（你新增测试后应更高）
   - `npx tsx scripts/simulate.ts 200` → 三档规则每档都要输出 `局数 200，和牌 XXX，流局 YYY`，和牌数必须 > 150
6. 完成后 `git add -A && git commit -m "fix(game): 重置对局状态/敲牌锁张约束/副露锁牌 + 敲牌专测"`。
7. 代码里不要有 console.log（脚本 diagnostics 除外）。

现在开始，直接写代码，不要先问我问题。
