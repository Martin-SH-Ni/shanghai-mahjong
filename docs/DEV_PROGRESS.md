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
- [~] 阶段7：交付物（README.md + run.sh + package.json scripts）+ 顶部 HUD 压牌修复 —— **正在执行**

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

**当前阶段7 进行中（OC 任务 `docs/_task_stage7b.md` 正在跑）。**

### 情况 A：阶段7b 完成（`README.md` + `run.sh` 存在且 `vite build` 成功）
1. 四连验：
   ```bash
   cd /home/agentuser/projects/shanghai-mahjong
   npx tsc --noEmit          # 零错误
   npx vitest run            # >= 77 全绿
   npx tsx scripts/simulate.ts 50   # 三档跑完，末尾 SIM_DONE，和牌率 >= 95%
   npx vite build            # 必须成功
   ```
2. 无头浏览器复验：顶部 HUD 不再压住上家暗牌、点击命中 100%、无 console error。
3. 提交 + 回写本文件 → **项目完工**，可关掉巡回 cron（`hermes cron pause 3b1e215e34d9`）与系统 crontab 看护。

### 情况 B：阶段7b 未完成或失败
1. 先 `git log --oneline -5` + `git status --short` 看实际状态，**不要凭记忆判断**。
2. 跑 `python3 scripts/watchdog_state.py` 采集事实。
3. 写新任务书，白名单收紧到具体文件。
4. 委托 OC：`timeout 280 opencode run '按 docs/xxx.md 执行' --model minimax-cn-coding-plan/MiniMax-M4 --pure -f <文件>`
5. 验 → 提交 → 回写本文件。

### 情况 C：遗留可选增强（完工后再说）
- 「幺鸡 = 1筒/9筒」概念未进实现（`src/rules/` 现按 `isTerminal`/`isSimple` 处理）
- 九莲宝灯 / 四暗刻 / 三杠 / 混全顺子 / 一条龙 / 豪华七对 尚未实现
- 顶部状态栏仍横向铺满整幅宽度，视觉上偏挤（不影响功能）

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
