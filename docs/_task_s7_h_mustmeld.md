# 任务书 S7-H：实现 mustMeld（敲麻"必须鸣牌"规则）——只改 src/ai/discard.ts + 新增 tests/must-meld.test.ts

项目：`/home/agentuser/projects/shanghai-mahjong`

## 白名单（超出即违规）

- 只允许**修改**：`src/ai/discard.ts`
- 只允许**新建**：`tests/must-meld.test.ts`

其它任何文件一律不许改（`src/game/**` `src/rules/**` 其它 `src/ai/**` `scripts/**`
`docs/**` `package.json` `README.md`）。**禁止执行任何 git 命令。禁止安装任何 npm 包。**

## 已确认的 bug（不要重新调查，直接修）

用 `scripts/backtest.ts` 跑宽松档/默认档/严档，三档结果几乎完全一样（平均番数
0.94 / 0.94 / 1.94，座位收益逐位相同）。根因已定位：

`src/game/engine.ts` 的 `perform()` 在 `case 'pass'` 时有：
```ts
if (this.mustMeld(seat)) return null;   // 阻断 pass
```
也就是说引擎层面**已经**在严档下禁止 pass。但 AI 的 `chooseCall()`（`src/ai/discard.ts`）
在"碰会破坏牌效"或"吃不划算"时返回 `null`，`aiTurn()` 于是返回 `{type:'pass'}`，
`src/game/auto.ts` 里看到 pass 就跳过这个座位继续问下一个。

结果：严档的"必须鸣牌"实际上等于"**可以当��不鸣**"，规则形同虚设。

实测数据（300 局审计）：
- 默认档：`mustMeldNow` 为真的次数 = 0（本来就不要求）
- 严档：`mustMeldNow` 为真 2530 次，其中 AI 选了 pass 的 **1873 次（74%）**，
  只有 657 次真的鸣牌。

## 修复要求

在 `src/ai/discard.ts` 的 `chooseCall()` 里实现：**当 `state.rules.mustMeld` 为 true
且该座位存在吃/碰/杠选项时，必须返回一个鸣牌动作，绝不返回 null / pass。**

具体做法（保持现有逻辑不变，只在末尾兜底）：

1. 现有逻辑（能胡就胡 / 敲牌 / 有杠优先 / 碰后向听不增加才碰 / 吃能改善才吃）
   **完全保留**，命中就直接 return。
2. 在函数**最后**（现有 `return null;` 之前）加兜底分支：
   ```ts
   // 敲麻核心规则：严档(mustMeld)下有吃/碰/杠就必须鸣牌，不能 pass
   if (state.rules.mustMeld) {
     if (pon) return pon;                     // 有碰先碰
     if (chi) return chi;                     // 再吃
     if (kan) return kan as Action;           // 最后杠
   }
   ```
   注意优先级：杠在现有逻辑里要求"不破坏听牌"（shanten(rest) <= 1），
   但在 mustMeld 兜底时**只要能杠就必须杠**。
   注意 `knock` 动作**不算**鸣牌（敲牌是宣告听牌，不是吃碰杠），不要因为 knock 存在
   就跳过 mustMeld 兜底。
3. 注意：现有逻辑里 `if (ron) return ron;` 在最前面，**能胡必须胡**，
   mustMeld 兜底不能抢在荣和前面。

## 边界与陷阱

- `state.rules.mustMeld` 为 false（宽松档/默认档）时，行为必须**完全不变**。
  这是回归红线：默认档的回测数字不能变。
- `actions` 里可能同时有 `ron`、`pon`、`chi`、`kan`。
- `kan` 的类型是 `'shouminkan'`，在 `chooseCall` 里已被取成变量 `kan`。
  `return kan as Action` 中的 `as Action` 是必要的，因为 `Action` 联合类型
  可能没包含 `'shouminkan'` 的完整信息 —— 请照抄现有代码里对 `kan` 的处理方式，
  不要自己发明类型写法。
- 不要修改 `src/game/engine.ts`、`src/game/auto.ts`。

## 测试要求（tests/must-meld.test.ts）

用 Vitest。`import { describe, it, expect } from 'vitest'`，
`import { Game } from '../src/game/engine'`，
`import { STRICT_RULES, DEFAULT_RULES } from '../src/rules/ruleset'`，
`import { chooseCall } from '../src/ai/discard'`。

必须包含：

1. **默认档不强制鸣牌**：
   构造一个默认档的 `Game`，`start()` 后跑一段流程直到某个座位在 `meldCall`
   阶段有合法 call 选项且 AI 会 pass —— 断言 `chooseCall` 返回 null 或非鸣牌动作。
   （如果构造太麻烦，可以用 `mustMeldNow` 为 false 的场景断言
   `chooseCall` 在"吃碰都亏"时返回 null。）
2. **严档有碰必碰**：
   用 `new Game(STRICT_RULES, seed)`，`start()`，
   直接手工构造一个 meldCall 场景：给座位 0 塞进两张相同牌、设置
   `state.pendingDiscard = { from: 1, tile: 'm1' }`、`state.phase = 'meldCall'`，
   然后调 `chooseCall(state, 0, actions)`，断言返回的动作类型是 `'pon'`
   （而不是 null）。`actions` 用 `g.legalCalls(0)` 取。
   注意：手牌里要有足够牌数且 `state.players[0].hand` 的内容要合法。
3. **严档有吃必吃**：
   类似，给座位 0 塞进能吃的组合牌，`pendingDiscard` 来自上家，
   断言返回 `'chi'`。
4. **严档能荣和时优先荣和**：
   断言 `chooseCall` 在 actions 含 `ron` 时返回 `'ron'`。
5. **默认档回归**：断言同样的"有碰但碰会亏"场景在默认档下 `chooseCall` 返回 null
   （即默认档仍然允许 pass）。

每个 `it()` 都要有中文描述，文件顶部加中文注释说明本测试在防什么回归。

## 自检（完成前必须跑过）

```bash
cd /home/agentuser/projects/shanghai-mahjong
npx tsc --noEmit
npx vitest run tests/must-meld.test.ts
npx vitest run
```

**关键回归校验**（必须做，且必须贴出结果）：修改前后，默认档的回测数字**必须完全不变**。
```bash
npx tsx scripts/backtest.ts 200 20261229 --quiet
```
修改前请先自己跑一遍记下数字（默认档的平均番数、座位收益表、四家总分之和），
修改后再跑一次对比。如果默认档数字变了，说明改错了。

严档数字**应该会变**（这是本次修复的目的），不需要保持不变。

## 交付

最终总结必须包含：
1. `npx tsc --noEmit` 输出（零错误）
2. `npx vitest run` 完整输出（文件数、测试数、是否全绿）
3. 默认档回测数字的修改前/修改后对比（必须一致）
4. 严档回测数字的修改前/修改后对比（应变化，说明 mustMeld 生效了）
5. 修改/创建的文件清单（必须只有 `src/ai/discard.ts` 和 `tests/must-meld.test.ts`）
