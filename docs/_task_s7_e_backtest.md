# 任务书 S7-E：新建回测脚本 scripts/backtest.ts（只新建这一个文件）

项目：`/home/agentuser/projects/shanghai-mahjong`

## 白名单（超出即违规）

- 只允许**新建**：`scripts/backtest.ts`

其它任何文件一律不许改（`src/**` `tests/**` `docs/**` `package.json` `README.md`
其它 `scripts/**`）。**禁止修改 `src/game/engine.ts`**（S7-D 正在并行改它，你只读不改）。

**禁止执行任何 git 命令。禁止安装任何 npm 包。**

## 目标

做一个**单文件、无依赖（只用项目已有模块）、可复现**的批量回测脚本，
输出每局结果 + 座位收益统计 + 番型分布 + 番型/和牌率对比。

## 背景（必须先读源码再写）

- `src/game/engine.ts`：`Game` 类。
  - `new Game(rules, seed)` → 构造一个对局（`state.seed` 存种子）
  - `game.start()` → 重置并发第一局（牌墙由 `mulberry32(seed + starts*7919)` 派生）
  - `game.nextRound()` → 推进到下一局（会轮转庄家、保留 score、清空副露/敲牌状态）
  - `game.state.players[i].score` → 该座位累计得分（**跨局累加**）
  - `game.state.dealer` → 当前庄家座位
- `src/game/auto.ts`：`playAutoRound(game, maxSteps?)` → 让 AI 打完一局，返回
  `RoundResult | null`（null = 流局）。
- `RoundResult` 结构：`{ winners: number[], selfDraw: boolean, scores: ScoreResult,
  yakuNames: string[], totalFan: number, dealerRepeat: boolean }`
- `ScoreResult` 结构：`{ entries: ScoreEntry[], tai, cappedTai, totalDelta }`，
  `ScoreEntry = { seat: number, delta: number }`
- `src/rules/ruleset.ts`：`RULE_PRESETS`（宽松档 / 默认档 / 严档）、`DEFAULT_RULES`、
  `YAKU_NAMES`（番型 key → 中文名）
- `src/rules/ruleset.ts` 的 `RuleSet` 接口里可调的关键参数：
  `mustMeld` `minFanToWin` `maxFan` `ronMode` `scoring.base` `scoring.cap`
  `scoring.dealerMultiplier` `allowKnock` `knockRequiresReadyHand` `knockFan`
  `lockAfterPass` `dealerBonusEnabled` `dealerRepeatMinFan` `yakuFan`
- `src/tiles/tiles.ts`：牌型是字符串 `'m1'..'z7'`，`Tile` 类型从 `../src/tiles/tiles` 导入。

## 命令行接口

```bash
npx tsx scripts/backtest.ts [局数] [种子] [--preset=宽松档|默认档|严档] [--rules=<json路径>] [--quiet]
```

- `局数`：默认 200（正整数）
- `种子`：默认 20261229（正整数；同种子必须跑出完全一样的结果）
- `--preset=`：跑哪个规则档，默认 `默认档`。支持 `宽松档` / `默认档` / `严档`。
  如果 `--rules=` 也给了，`--rules` 优先（用 JSON 文件里的规则）。
- `--rules=<path>`：读一个 JSON 文件作为规则集（结构 = `RuleSet` 的字段，缺省字段用
  `DEFAULT_RULES` 的值补齐）。JSON 里可以改任何 `RuleSet` 字段。
- `--quiet`：只打最后的汇总统计，不逐局打。

## 必须实现的统计项

跑完 N 局后输出：

### A. 总体
```
===== 规则档：默认档 =====
局数 200，流局 3，和牌率 98.5%
平均番数 2.31
```

### B. 座位收益表（**关键**）

四个座位的最终累计得分（`game.state.players[i].score`），以及每局平均：

```
===== 座位收益 =====
座位   总分      每局均值   和牌率   庄家局数
0号位  -1234     -6.17      22.5%    50
1号位   +820     +4.10      26.5%    50
2号位   +311     +1.56      24.0%    50
3号位   +103     +0.52      25.5%    50
```

要求：
- **每局结束后必须调用 `game.nextRound()`**（不能只 `game.start()`），这样庄家才会轮转。
- 统计每个座位做了多少局庄家（`game.state.dealer` 在该局开始时的值）。
- 统计每个座位的和牌局数 / 和牌率。
- 校验：**四家总分之和必须等于 0**（结算守恒）。不等就打印警告
  `⚠️ 分数不守恒：sum = X`，但仍然继续输出（不要 throw）。
- 打印**庄家 vs 闲家**的每局均值对比（庄家平均分、闲家平均分），
  用来判断庄家优势是否真实存在。

### C. 番型分布

统计每个番型出现次数 + 占比，按次数降序：

```
===== 番型分布 =====
番型        次数   占比
平胡        152    76.0%
碰碰胡      18     9.0%
自摸        15     7.5%
...
```

用 `YAKU_NAMES[key] ?? key` 作为显示名。

### D. 和牌方式
- 自摸局数 / 荣和局数
- 点炮统计：每座位被点炮次数 + 每座位点炮次数

### E. 结算参数一致性检查（**必做**）

脚本启动时打印实际生效的结算参数，方便确认跑的是哪套规则：
```
===== 生效规则 =====
档位: 默认档
mustMeld=false  minFanToWin=0  maxFan=99  ronMode=two
scoring: base=1 cap=8 dealerMultiplier=2  dealerBonusEnabled=false
allowKnock=true  knockRequiresReadyHand=true  knockFan=1  lockAfterPass=true
```

### F. 结尾
最后一行固定输出 `BACKTEST_DONE`（和现有 `scripts/simulate.ts` 的 `SIM_DONE` 风格一致），
用于自动化流程判断完成。

## 实现约束

1. **只用项目已有的 import**：`../src/game/engine`、`../src/game/auto`、
   `../src/rules/ruleset`、`../src/tiles/tiles`。允许用 Node 内置 `fs`（读 JSON 规则文件）。
   不要引入任何第三方包。
2. **必须用 `game.nextRound()` 推进**，不能只用 `game.start()`。
3. 每局之间要重置/保留正确的状态。**注意**：`nextRound()` 内部 `createGame(st.rules, st.seed)`
   会新建 state，`score` 是靠 `players.map(p => ({...p}))` 复制的 —— 如果发现 score 没累加，
   **不要改 engine.ts**，而是在脚本里自己维护一份 `seatScores: number[]`，
   每局把 `res.scores.entries[].delta` 累加进去（**用脚本自己维护的这份作为最终输出**，
   engine 里的 score 只做交叉校验，两边不一致时打印警告）。
   → 这样做更稳，也避免和 S7-D 的并行改动冲突。
4. 流局（`playAutoRound` 返回 null）也算一局，照常推进 `nextRound()`。
5. **不要 try/catch 吞掉异常**。如果某局 `playAutoRound` 抛异常，让它抛出并让脚本失败退出，
   同时在 catch 里打印是第几局、当时的 `game.state.dealer` 和 `game.state.phase`。
6. 数字格式化：百分比保留 1 位小数，分数用整数（可能带负号）。
7. 脚本顶部用中文注释写清用法。
8. **每局不要打印**（除非不是 `--quiet`），逐局日志只在非 quiet 模式下打一行简短的：
   `第 N 局 庄家=X 和牌=[Y] 番数=Z 流局=false`。

## 自检（完成前必须跑过）

```bash
cd /home/agentuser/projects/shanghai-mahjong
npx tsc --noEmit                          # 必须零错误
npx tsx scripts/backtest.ts 50            # 必须跑通且末尾输出 BACKTEST_DONE
npx tsx scripts/backtest.ts 50 20261229   # 必须跑通
npx tsx scripts/backtest.ts 50 --preset=严档   # 必须跑通
```

再自己验一次**可复现性**（同种子两次跑，分数必须完全一致）：
```bash
npx tsx scripts/backtest.ts 30 12345 | grep -A6 '座位收益'
npx tsx scripts/backtest.ts 30 12345 | grep -A6 '座位收益'
```
两次输出必须一模一样。

## 交付

最终总结里必须包含：
1. `npx tsc --noEmit` 输出（零错误）
2. `npx tsx scripts/backtest.ts 50` 的**完整输出**（贴出来，这是主人要看的回测结果）
3. 两次同种子运行的「座位收益」段输出，证明可复现
4. 你实际创建/修改的文件清单（必须只有 `scripts/backtest.ts`）
