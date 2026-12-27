修复 /home/agentuser/projects/shanghai-mahjong 中一个致命的引擎 bug。**只改 src/game/engine.ts 和 src/game/state.ts，最多再加测试文件。不要碰其他文件。**

## Bug 1（致命）：副露被 push 两次
文件：src/game/engine.ts，`applyMeld` 方法。

现状：chi 分支和 pon 分支内部各自执行了 `p.melds.push(meld);`，
然后方法末尾第 175-177 行还有：
```
if (meld) {
  p.melds.push(meld);
}
```
导致每次吃/碰都往 melds 里塞 2 个副露。

后果（已实测）：
- 一局打到牌墙摸完，某家 melds.length = 10（物理上限是 4 副）
- 因为 `enumerateDecompositions` 里 `need = 4 - meldCount`，meldCount > 4 时 need 为负，
  导致**整局永远没有人能和牌**（诊断：playAutoRound 跑完整局 result = null，牌墙摸完流局）

修复方式：删掉末尾那个重复的 `if (meld) { p.melds.push(meld); }`，
或者删掉分支内的 push —— 二选一，保证每个副露**只 push 一次**。

## Bug 2（回归）：pass 锁牌集合未重置
文件：src/game/state.ts，`discardTile` 函数。

上一轮改动把原来的 `state.passed = new Map();` 删掉了，换成了 `state.afterKan = false;`。
但 `passed` 用来实现「放弃吃碰后该牌锁定不可再打」（RuleSet.lockAfterPass）。
不重置的话，某张牌被 A 家 pass 之后，之后任何一轮 B/C/D 家 pass 别的牌，
A 家的 passed 集合会一直累积，导致 A 家的合法弃牌被永久锁死，最后打不出牌。

修复：恢复 `state.passed = new Map();`（保留 `state.afterKan = false;` 也可以，两者不冲突）。

## 验证要求（必须做完）
1. `npx tsc --noEmit` 无错误。
2. `npx vitest run` —— 53 个基线测试必须全绿，通过数不少于 53。
3. **新增一个回归测试文件 `tests/engine-meld.test.ts`**，必须包含：
   - 断言一局自动对战结束后，任何玩家的 `melds.length` 不超过 4
   - 断言自动对战能在合理局数内出现和牌（跑至少 200 局不同 seed，
     统计至少要有若干局出现 winner，即 `result !== null`）
   - 断言具体副露计数正确：构造场景确认吃一次后 melds.length 增加 1（不是 2）
4. 跑完 `npx vitest run` 输出通过数。

## 完成后
`git add -A && git commit -m "fix(engine): 修复副露重复入队导致永远无法和牌的致命 bug，恢复 pass 锁牌重置"`

## 输出
简短总结：改了什么、回归测试结果（特别是 200 局里有多少局和牌）、测试通过数、commit hash。

现在直接改，不要问我问题。
