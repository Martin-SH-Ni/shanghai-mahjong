# 任务书 S7-F：新增回归测试 tests/round-wall.test.ts（只新建这一个文件）

项目：`/home/agentuser/projects/shanghai-mahjong`

## 白名单（超出即违规）

- 只允许**新建**：`tests/round-wall.test.ts`

其它任何文件一律不许改（`src/**` `scripts/**` `docs/**` `package.json` `README.md`）。
**禁止执行任何 git 命令。禁止安装任何 npm 包。**

## 背景

`src/game/engine.ts` 的 `nextRound()` 已修复，之前每局牌墙完全相同。
`src/game/state.ts` 提供 `createGame(rules, seed)`。
`src/rules/ruleset.ts` 提供 `DEFAULT_RULES`。
`src/game/engine.ts` 导出 `Game` 类，构造 `new Game(rules, seed)`，
`game.start()` 发第一局，`game.nextRound()` 推进下一局，`game.state.wall` 是牌墙数组，
`game.state.players[i].knocked` / `.lockedTiles` / `.score` 是玩家状态。

## 必须写的测试用例（Vitest，`import { describe, it, expect } from 'vitest'`）

1. **牌墙互不相同**
   - 用 `new Game(DEFAULT_RULES, 20261229)`，连跑 4 局（start → 记录 wall → nextRound），
     断言 4 个牌墙两两不相等（用 `wall.join(',')` 字符串比较）。
2. **seed 可复现**
   - 两个同 seed 的 Game 实例，各自跑 3 局，断言第 1、2、3 局牌墙分别相等。
3. **敲牌状态不残留**
   - 手动设 `game.state.players[0].knocked = true`、
     `game.state.players[0].lockedTiles = ['m1']`，调用 `nextRound()` 后，
     断言 `knocked === false` 且 `lockedTiles.length === 0`。
4. **分数跨局累计**
   - 手动设 `game.state.players[0].score = 42`（以及其它三家 0），调用 `nextRound()` 后，
     断言 `game.state.players[0].score === 42`（分数必须保留）。
5. **庄家轮转**
   - `new Game(DEFAULT_RULES, 1)`，`start()` 记下 `game.state.dealer`，
     连续 `nextRound()` 4 次，记录每次的 dealer，断言依次是
     `(d0+1)%4, (d0+2)%4, (d0+3)%4, d0`（因为 `dealerRepeat` 初始为 false）。
   - 如果发现 `dealerRepeat` 逻辑导致不轮转，改用 `game.state.dealerRepeat = false`
     显式设置后再 `nextRound()`。

## 实现约束

- 只用 vitest + 项目已有的 import（`../src/game/engine`、`../src/rules/ruleset`）。
- 不引入任何第三方包。
- 每个 `it()` 都要有中文描述。
- 不要 `try/catch` 吞异常。
- 文件顶部加中文注释说明这些测试在防什么回归。

## 自检（完成前必须跑过）

```bash
cd /home/agentuser/projects/shanghai-mahjong
npx tsc --noEmit          # 必须零错误
npx vitest run tests/round-wall.test.ts   # 必须全绿
npx vitest run            # 全量必须仍然全绿（原来 77 项 + 新增）
```

## 交付

最终总结里必须包含：
1. `npx vitest run` 的完整输出（测试文件数 + 测试数 + 是否全绿）
2. 你实际创建的文件清单（必须只有 `tests/round-wall.test.ts`）
