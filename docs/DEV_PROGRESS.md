# 上海敲麻 开发进度追踪

> 用途：5 小时巡回 cron 任务读取本文件判断「上次做到哪、下一步做什么」。
> 每次巡回任务必须**先读本文件**，再按「下一步」执行，结束后**回写本文件**。
> 格式：每条阶段一行，`[x]` 完成 / `[~]` 进行中 / `[ ]` 未开始。

## 阶段总览

- [x] 阶段1：项目骨架（TypeScript + Vite + Vitest），目录 `/home/agentuser/projects/shanghai-mahjong`
- [x] 阶段2：规则引擎 / 牌型建模 / 和牌拆解 / 番型计算（tsc 零错 + vitest 全绿）
- [x] 阶段3：状态机完整对局，修复 4 个致命 bug（向听数、荣和、庄家发牌、副露重复 push）
- [x] 阶段4：AI 独立打完一局，含敲牌机制完整语义（77 测试全绿，和牌率 98%）
- [x] 阶段5：Canvas 渲染层 —— theme/tile/table/index/hand 全部完成
- [x] 阶段6：UI 层（输入 / HUD / WebAudio 音效 / `src/main.ts` 主入口）完成，
      无头浏览器实测：1280×800 / 1280×720 / 1920×1080 / 1024×768 四种视口均无 console error，
      点击命中 100%，AI 自动出牌正常，和牌结算面板正常
- [x] 阶段7：交付物（README.md + run.sh + package.json scripts）+ 顶部 HUD 压牌修复 —— **全部完成**
- [x] 阶段8：回测统计 —— 修复 nextRound 牌墙重复/敲牌状态残留 + `scripts/backtest.ts` + 5 项回归测试（commit `ed53482`）
- [x] 阶段9-17：打包交付（单文件 HTML / macOS .app / GitHub Release v1.2–v1.5）+ 牌面美术重做
      + 敲牌语义重做 + v1.4 产品化（设置/帮助/统计/快捷键/移动端）+ v1.5 敲牌窗口修复
- [x] 阶段18：微信小程序 demo（`miniprogram/`，Canvas 2D 复用引擎+渲染，WXML 覆盖层），
      commit `1094fde` 已推送；demo 包已邮件发到 139 邮箱

## 阶段8 已完成清单（commit `ed53482`）

- [x] `src/game/engine.ts` `nextRound()` 牌墙种子派生（原 `st.seed` 原值不变 → 每局牌墙完全相同 → 回测统计失真）
- [x] `src/game/engine.ts` `nextRound()` 清零 `knocked` / `lockedTiles`（原先被展开运算符跨局复制）
- [x] `scripts/backtest.ts` 回测脚本（座位收益表 / 番型分布 / 和牌方式 / 点炮统计 / 庄闲对比 / 敲牌率 / 生效规则）
- [x] `tests/round-wall.test.ts` 5 项回归测试（牌墙互异 / 可复现 / 敲牌清零 / 分数保留 / 庄家轮转）

**回测用法**：`npx tsx scripts/backtest.ts 500`（局数可调），末尾输出 `BACKTEST_DONE`。
**回测基线（500 局默认档）**：和牌率 98.6%（流局 7）/ 平均番数 1.04 / 庄家每局均值 +0.21 vs 闲家 -0.07 /
平胡 99.8% / 敲牌率 10.1% / 四家总分守恒为 0 / 同种子两次运行输出完全一致。


## 阶段5/6 已完成清单（全部已提交）

- [x] `src/render/theme.ts`（配色/尺寸常量）
- [x] `src/render/tile.ts`（街机风格程序化牌面绘制，万/筒/条/字牌）
- [x] `src/render/table.ts`（牌桌布局：4 家手牌区 + 中央弃牌/牌墙区）
- [x] `src/render/index.ts`（`Renderer` 类，1280×800 基准，devicePixelRatio 适配）
- [x] `src/render/hand.ts`（当前玩家手牌横排、选中抬起高亮、弃牌池、副露区）
- [x] `src/ui/input.ts`（鼠标点选/空格确认/1-2-3 选项/Esc 取消、命中测试）
- [x] `src/ui/hud.ts`（顶部状态栏、底部提示条、吃碰杠操作条、结算面板 DOM 覆盖层）
- [x] `src/audio/sound.ts`（原生 WebAudio 合成音效，无音频文件）
- [x] `src/main.ts` + `index.html`（组装引擎+AI+渲染+交互+音效，AI 自动出牌，人类可点牌）
- [x] `npx vite build` 通过 + 无头浏览器验证无 console error

## 下一步（巡回任务执行入口）

**阶段 8 完成。下一步建议做「规则档对比分析」：**
用 `scripts/backtest.ts` 的三档输出做横向对比表，量化 `mustMeld` / `minFanToWin` / `ronMode` /
`scoring.dealerMultiplier` / `knockFan` 各自对「庄家优势 / 和牌率 / 平均番数」的影响，
找出哪些开关是真正有区分度的、哪些改了等于没改。
建议新建 `scripts/backtest_matrix.ts`：遍历 RuleSet 关键开关的组合（每个开关单独变，其余固定），
输出对比表（开关 / 和牌率 / 平均番数 / 庄家每局均值 / 闲家每局均值 / 敲牌率）。

**其余待办（可选）**：
- 回测脚本逐局日志太吵 → 加 `--quiet` 开关（只在汇总时打印）
- 番型统计可加「番数直方图」（1番/2番/3-5番/6-8番/9+）
- 「幺鸡 = 1筒/9筒」概念仍未进实现（`isTerminal`/`isSimple` 工具函数已存在，但无对应番型）

完工核验记录（2026-12-29）：
- `npx tsc --noEmit` → TSC_OK
- `npx vitest run` → 8 files / 77 tests 全绿
- `npx tsx scripts/simulate.ts 50` → 三档跑完，末尾 SIM_DONE，严档 50 局和牌 49（98%）
- `npx vite build` → 通过，dist/assets/index-*.js 约 54KB
- 无头浏览器（Playwright + Chromium）：
  - 视口 1920×1080 / 1280×800 / 1280×720 / 1024×768 / 1440×900 五档
  - 顶部状态栏 `.mh-top` 底边 38px，上家暗牌顶边 14~19px 起 —— **不再压牌**
  - 底部提示条 `.mh-hint` 底边 = 画布底 - 6px，本家手牌行底边 = 画布底 - 40*scale —— **不重叠**
  - 人类点牌出牌 → AI 响应 → 四家弃牌池出现，全链路 console error = 0

**交付物清单（完工判定必须逐项查文件，不能只看 vite build 通过）：**
- `README.md`（256 行：规则说明 + 操作 + 番型表 + 架构 + 启动方式）
- `run.sh`（Mac/Linux 一键启动：检查依赖 → vite dev → 自动开浏览器 → Ctrl-C 清理子进程）
- `package.json` scripts：`dev` / `build` / `preview` / `test` / `test:watch` / `sim` / `simulate` / `start`
- `src/render/table.ts`：`TOP_HAND_MARGIN = 52`（原 `MARGIN = 14`），上家暗牌下移让开 HUD

## 硬约束（历次踩坑）

- **禁止 OpenCode 自行执行 git 命令**、禁止 `--auto` 无保护运行；每次改动前先 `git status` 确认干净。
- **禁止 OpenCode 写入白名单之外的文件**。
- OpenCode 命令超时 ≠ 没有产物，超时后先 `git diff` 确认产物是否已写入，不要盲目重试。
- **绝不并发跑多个 `opencode run`**（机器内存约 3.7GB）。派发前
  `ps -eo pid,args | grep "[o]pencode run"` 确认为 0。
- 杀残留进程**不能用** `pkill -f "opencode run"`（会杀掉执行命令的 shell 自己）：
  ```bash
  for p in $(ps -eo pid,args | grep "[o]pencode run" | awk '{print $1}'); do kill -9 $p 2>/dev/null; done
  ```
- **不装任何新 npm 包**（磁盘紧、网络不稳）：只用原生 Canvas 2D + 原生 WebAudio + 原生 DOM。
- 牌型必须用字符串 `'m1'..'z7'`，不要引入第二套牌型模型。
- `state.passed = new Map()` 这一行不能删（pass 锁牌机制）。
- `drawTile()` 绝不能把 `undefined` 推进手牌。
- 已敲牌玩家只能打 `lockedTiles` 里的牌，AI 弃牌必须走 `legalDiscards`。
- 任何「引擎会拒绝的动作」约束，都必须同步收紧 AI 候选集，否则静默变成流局。
- `src/rules/` `src/tiles/` `src/game/` `src/ai/` 逻辑层已完工，**只读不改**，除非发现确定 bug。

## 已提交的修复要点（防止重复踩坑）

- `d681091`：`Game.start()` 重复发牌未重置牌墙指针 → `drawTile` 返回 undefined → `suitOf(undefined)` 崩溃。
- `0f2ed9a`：敲牌完整语义（锁张约束弃牌 / AI 不越界 / 敲牌番型生效）。
- `9b23565`：吃/碰副露重复 push → 副露数虚高 → 牌墙摸不完（88% 流局）。
- `8b91257`：向听数算法重写为标准 blocks 模型。
- `1c2495d`：回归测试固化 4 个致命 bug。
- `023ebd4` / `1c6abc0`：街机风格牌面绘制 / 桌面布局渲染。
- `f79958a`：5 小时巡回看护（Hermes cron + 系统 crontab 双保险）。
- `33ebedb`：`src/main.ts` 主入口接线完成，vite build 通过。
- `df74a8b`：**去掉 `stage.style.transform` 缩放，改用真实 CSS 宽高** ——
  CSS `transform: scale()` 不改变布局盒尺寸，导致 HUD（`position:absolute; inset:0`）
  覆盖 1280×800 的盒子而画面只有 1152×720，HUD 整体偏移、点击命中错位。
  **教训：需要等比缩放时，必须同时设置元素的真实 CSS 尺寸，不能只靠 transform。**

## 巡回机制说明

- Hermes cron 任务 ID `3b1e215e34d9`「上海敲麻-5小时巡回开发」，schedule `every 300m`，
  prompt 内容即 `docs/PATROL_PROMPT.md`，附带 skill `shanghai-mahjong`。
- 系统 crontab 另有 `scripts/oc_watchdog.sh`（每小时）——**只监控不派活**，
  派活职责统一归 Hermes cron，避免每个 5 小时窗口烧双份 MiniMax 配额。
- 另有 `/home/agentuser/.hermes/logs/gw_watchdog.sh`（每 10 分钟）守护 Hermes Gateway，
  因为 Gateway 死了所有 cron 会静默失灵（silent miss）。
