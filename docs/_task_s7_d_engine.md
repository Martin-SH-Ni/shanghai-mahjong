# 任务书 S7-D：修 nextRound 牌墙重复 + 副露状态残留（只改 src/game/engine.ts + 新增 1 个测试文件）

项目：`/home/agentuser/projects/shanghai-mahjong`

## 白名单（超出即违规）

- 只允许修改：`src/game/engine.ts`
- 只允许**新建**：`tests/round-wall.test.ts`

其它任何文件一律不许改（`src/rules/**` `src/game/state.ts` `src/game/auto.ts` `src/ai/**`
`src/render/**` `src/ui/**` `src/main.ts` `scripts/**` `package.json` `README.md` `docs/**`）。

**禁止执行任何 git 命令**（不许 commit / add / checkout / stash / reset）。
**禁止安装任何 npm 包。**

## 背景

`Game.nextRound()` 目前这样建下一局：

```ts
const next: GameState = createGame(st.rules, st.seed);
```

`createGame(rules, seed)` 内部是 `shuffle(fullDeck(), mulberry32(seed))`，
**同一个 seed 洗牌结果完全相同** → 连打 N 局，每局牌墙一模一样，回测结果毫无统计意义。

同时 `next.players = st.players.map((p, i) => ({ ...p, hand: [], melds: [], discarded: [], isDealer: i === dealer }))`
用展开运算符把上一局的 `knocked` / `lockedTiles` / `score` 一起复制过来了：
- `knocked`（已敲牌）和 `lockedTiles`（锁张）**必须每局清空**，否则第二局开始该玩家永远只能打上一局锁定的牌。
- `score`（累计得分）**必须保留**，这是回测统计的基础。

`Game.start()` 里已经有正确的派生种子写法：
```ts
const rng = st.seed !== undefined ? mulberry32((st.seed + this.starts * 7919) >>> 0) : Math.random;
```
`nextRound()` 要用同样的思路，且必须和 `start()` 用**不同的偏移**，否则第 1 局和第 2 局牌墙会撞。

## 要求

### 1. `src/game/engine.ts` —— `nextRound()`

改成：

a) **牌墙种子派生**：用一个每局递增的计数器（可以复用 `this.starts`，也可以新增私有字段
   `private roundSeq = 0;`）派生新种子，确保：
   - 第 N 局的牌墙和第 1 局**不同**
   - 相邻两局的牌墙**不同**
   - 同一个 seed 构造的 Game，连打多局序列**可复现**（同 seed 同结果）
   - 种子派生方式与 `start()` 的 `(seed + starts * 7919)` **不冲突**（第 N 局不能和
     `start()` 的第 N 局撞同一副牌墙）

b) **副露/敲牌状态清零**：每个玩家的 `knocked` 置 `false`、`lockedTiles` 置 `[]`。

c) **score 保留**：`score` 字段必须沿用上一局的累计值。

d) **庄家轮转保持不变**：现有逻辑 `const dealer = st.dealerRepeat ? st.dealer : (st.dealer + 1) % 4;`
   保留不动。（`dealerRepeat` 在 `checkWin()` 里赋值，语义是庄家连庄。）

e) `createGame()` 调用时用派生后的新 seed，不是 `st.seed` 原值。

### 2. 新建 `tests/round-wall.test.ts`

用 vitest（与现有测试文件同风格：`import { describe, it, expect } from 'vitest';`）覆盖：

- **牌墙不重复**：同一个 `Game` 连打 3 局（用 `start()` + `nextRound()`），断言第 1/2/3 局的
  `state.wall` 数组内容**两两不相等**（直接比较 join 后的字符串即可）。
- **可复现**：两个同 seed 构造的 `Game`，各自连打 3 局，断言第 3 局的牌墙字符串**相等**。
- **敲牌状态清零**：构造一个 `Game`，手动把 `players[0].knocked = true`、
  `players[0].lockedTiles = [某张牌]`，调 `nextRound()`，断言 `knocked === false`
  且 `lockedTiles.length === 0`。
- **score 保留**：手动给 `players[0].score = 42`，调 `nextRound()`，断言新状态
  `players[0].score === 42`。
- **庄家轮转**：连续调 `nextRound()` 两次，断言庄家从 seat 0 → 1 → 2（前提是
  `dealerRepeat` 为 false，即没有和牌触发连庄）。如果实现里 dealerRepeat 逻辑复杂导致不好断言，
  允许直接断言 `next.state.dealer !== prev.state.dealer` 或 `=== (prev+1)%4`。

不要 mock 引擎内部，直接用真实 `Game` 实例。

### 3. 自检（必须在完成前跑过）

```bash
cd /home/agentuser/projects/shanghai-mahjong
npx tsc --noEmit          # 必须零错误
npx vitest run            # 必须全绿（原有 77 个 + 新增的都不能挂）
```

如果 `npx vitest run` 因为原有测试挂了导致无法判断，把原有失败的测试名和原因写进最终总结，
但**不许修改原有测试文件**。

## 交付

最终总结里必须包含：
1. `nextRound()` 现在的种子派生代码（贴出来）
2. `npx tsc --noEmit` 与 `npx vitest run` 的实际输出末尾几行（Tests N passed / failed 数）
3. 新增测试文件的测试用例名称列表
4. 明确列出你实际改动的文件清单（必须只有 `src/game/engine.ts` + `tests/round-wall.test.ts`）
