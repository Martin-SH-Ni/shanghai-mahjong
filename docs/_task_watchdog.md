巡回看护：上海敲麻项目开发进度巡检 + 必要时续派 OC。

先运行状态脚本获取事实（不要凭记忆判断）：

```
cd /home/agentuser/projects/shanghai-mahjong && python3 scripts/watchdog_state.py
```

然后按以下决策树执行：

**决策规则**
1. 若脚本输出 `OC 正在运行: N>0` → 本轮**只监控不派活**。检查已有 OC 进程是否在推进（看 git log 是否有新提交、文件是否有新改动）。若 30 分钟内无任何提交/文件变动且进程卡死，则 kill 掉僵死进程并重新派发该任务。
2. 若 `OC 正在运行: 0` → 判断项目是否已完工：
   - 完工判定：`src/render/` 至少有 palette/theme/tile/table/hand 五个模块、`src/ui/` 有 input/hud、`src/audio/` 有 sound、`src/main.ts` 存在、`npx vite build` 成功、`npx vitest run` 全绿。
   - 未完工 → **重新派发剩余任务**给 OpenCode（用 `opencode run`，model 用 `minimax-cn-coding-plan/MiniMax-M4`），任务书用 `docs/_task_render_finish.md`（渲染层收尾）或 `docs/MAIN_SPEC.md`（main.ts 外壳）。每个任务都要求：先读现有代码、`npx tsc --noEmit` 零错误、`npx vitest run` 通过数不得下降、`npx vite build` 成功、完成后 `git add -A && git commit`。
3. 无论是否派活，最后必须输出一段简短中文结论，包含：
   - 当前测试通过数 / tsc 错误数
   - `src/render`、`src/ui`、`src/audio`、`src/main.ts` 各自的文件清单
   - OC 进程数与本轮是否派活
   - 若已完工：跑一次 `npx vite build` 并用无头浏览器（若 playwright/puppeteer 已装）打开页面截图，确认无 console error，输出截图路径
   - 若未完工：明确列出还差哪些模块，下一轮该派什么

**约束**
- 不要重写已有逻辑层（src/rules、src/tiles、src/game、src/ai）。
- 不要新增 npm 依赖。
- 巡检本身只做「检测 + 续派」，不要代替 OC 写渲染/UI 代码。
- 汇报简洁，不要长篇技术过程。
