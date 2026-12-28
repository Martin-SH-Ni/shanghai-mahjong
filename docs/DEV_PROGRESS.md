# 上海敲麻 开发进度追踪

> 用途：5 小时巡回 cron 任务读取本文件判断「上次做到哪、下一步做什么」。
> 每次巡回任务必须**先读本文件**，再按「下一步」执行，结束后**回写本文件**。
> 格式：每条阶段一行，`[x]` 完成 / `[~]` 进行中 / `[ ]` 未开始。

## 阶段总览

- [x] 阶段1：项目骨架（TypeScript + Vite + Vitest），目录 `/home/agentuser/projects/shanghai-mahjong`
- [x] 阶段2：规则引擎 / 牌型建模 / 和牌拆解 / 番型计算（tsc 零错 + vitest 全绿）
- [x] 阶段3：状态机完整对局，修复 4 个致命 bug（向听数、荣和、庄家发牌、副露重复 push）
- [x] 阶段4：AI 独立打完一局，含敲牌机制完整语义（77 测试全绿，和牌率 98%）
- [~] 阶段5：Canvas 渲染层（牌桌 / 牌面 / 小屏适配）+ 街机风格背景
- [ ] 阶段6：UI 层（输入 / 主应用 / WebAudio 音效）
- [ ] 阶段7：`npm run build` + 一键启动脚本 + README

## 阶段5 细分（当前进行中）

- [ ] `src/render/` 目录与渲染入口骨架
- [ ] 牌面绘制（万/筒/条/字牌，字牌用汉字）
- [ ] 牌桌布局：4 家手牌区 + 中央弃牌/牌墙区
- [ ] 响应式布局：小屏（<768px）自适应
- [ ] 街机风格背景（渐变/纹理/暗角）

## 下一步（巡回任务执行入口）

**当前处于阶段5，尚未开始写代码。**

阶段5 任务书模板：
1. 先 `cd /home/agentuser/projects/shanghai-mahjong && git log --oneline -5 && git status --short` 确认工作树干净。
2. 读 `docs/RULES.md` 与 `docs/KNOCK_RULE.md` 了解规则（尤其敲牌锁定语义，渲染层要显示锁定视觉）。
3. 读 `src/game/state.ts` 与 `src/game/engine.ts` 了解状态字段：
   - `players[].hand` / `melds` / `discarded` / `knocked` / `lockedTiles`
   - `state.phase`（dealing/draw/discard/meldCall/kanRob/win/roundEnd/gameEnd）
   - `state.turn` / `state.dealer` / `state.pendingDiscard` / `state.wall` / `state.wallIndex`
4. 写 `.tasks/render_stage5.md` 任务书，**限定 OpenCode 只碰 `src/render/` 目录**，禁止子代理、禁止目录外访问、禁止自行执行 git 命令。
5. 委托 OpenCode 实现（`opencode run '...' --model minimax-cn-coding-plan/MiniMax-M4 --pure -f <files>`），超时先 `git diff` 确认产物是否已写入，不要盲目重试。
6. 验收：`npx tsc --noEmit` 零错 + `npx vitest run` 全绿 + `npx tsx scripts/simulate.ts 50` 打印 SIM_DONE。
7. 通过后提交，回写本文件把阶段5各项打勾。

## 硬约束（历次踩坑）

- **禁止 OpenCode 自行执行 git 命令**、禁止 `--auto` 无保护运行；每次改动前先 `git status` 确认干净。
- **禁止 OpenCode 访问 `src/render/` 之外的目录**写入。
- OpenCode 命令超时 ≠ 没有产物，超时后先看 `git diff`。
- 机器内存约 3.7GB，OpenCode 普通运行会被 OOM kill，用 `--pure` + 串行 + 及时提交。
- 回测/策略验证统一用 SimTradeLab，不自写本地回测脚本（此项目是游戏，不涉及）。
- 邮件/IMAP 凭据一律 `[REDACTED]`，不得写入任何文件或输出。

## 已提交的修复要点（防止重复踩坑）

- `d681091`：`Game.start()` 重复发牌未重置牌墙指针 → `drawTile` 返回 undefined → `suitOf(undefined)` 崩溃。修法：start() 重置全部状态；drawTile 取不到牌直接 return。
- `0f2ed9a`：敲牌完整语义（锁张约束弃牌 / AI 不越界 / 敲牌番型生效）。
- `9b23565`：吃/碰副露重复 push → 副露数虚高 → 牌墙摸不完（88% 流局）。
- `8b91257`：向听数算法重写为标准 blocks 模型。
- `1c2495d`：回归测试固化 4 个致命 bug。
