# 任务书：修复顶部状态栏压住上家暗牌 + 阶段7交付物

项目：`/home/agentuser/projects/shanghai-mahjong`

## 允许修改的文件（白名单，超出即违规）

- `src/ui/hud.ts`
- `src/render/table.ts`
- `package.json`（只加/改 scripts）
- `README.md`（新建）
- `run.sh`（新建）
- `vite.config.ts`（仅在 build 需要时）

**其它任何文件一律不许改**（`src/main.ts`、`src/render/index.ts`、`src/render/hand.ts`、
`src/game/**`、`src/rules/**`、`src/ai/**`、`src/tiles/**`、`src/audio/**`、`tests/**`、`docs/**` 禁止写入）。
**不许执行任何 git 命令**（不 commit/add/checkout/reset）。
**不许新增任何 npm 依赖**。

---

## 任务 A：顶部状态栏压住上家暗牌

### 问题（已实测）
`src/ui/hud.ts` 的顶部状态栏（`.mh-top`）是 `position:absolute; top:0` 的 DOM 覆盖层，
直接盖在 canvas 顶部的上家暗牌行上（canvas 基准 1280×800，上家暗牌在 `table.ts` 的
`topHandY = MARGIN = 14` 一带，即 canvas 顶部 14~60px）。

实测截图（1280×800）确认：顶部状态栏横跨整幅宽度，压住了上家约 13 张暗牌的上半部分。

### 修法（二选一，优先方案 1）

**方案 1（推荐）：把上家暗牌下移，让开状态栏**
- 在 `src/render/table.ts` 的 `makeGeom()` 里，把 `topHandY` 从 `MARGIN` 改成
  `TOP_HAND_MARGIN`（新常量，建议 52），给顶部 HUD 留出空间。
- 同时确认 `pool2Y = topHandY + TILE_H + 8` 随之上移不会与对家手牌冲突；
  若冲突，把上家暗牌与对家弃牌池整体下移。
- 改完 **不要** 动 `src/ui/hud.ts` 的位置（保持 HUD 顶部不动）。

**方案 2（备选）：把状态栏改窄并上浮**
- 在 `src/ui/hud.ts` 里把 `.mh-top` 的高度调小（例如 28px），并给 canvas 顶部留白。
- 若采用方案 2，**不要**同时改 `table.ts`。

**只允许选一个方案，不要两个都改。**

### 验收（必须实测并报告数字）
用 Playwright（已装，路径 `/home/agentuser/.hermes/hermes-agent/node_modules/playwright/index.mjs`）
在 1280×800 视口打开 `http://127.0.0.1:8899/`，截图 `/tmp/hud_check.png`，
然后回答：
1. 状态栏的 `getBoundingClientRect()` 的 bottom 是多少？
2. 上家暗牌行的 y 范围是多少？（用 `window.__mahjong.game.state.players[2].hand.length` 确认有牌）
3. 两者是否**完全不相交**（状态栏 bottom ≤ 暗牌 top）？
4. 控制台是否有 error？

注意：不要在项目里装 playwright，也不要往项目里写测试脚本；
临时脚本写 `/tmp/` 下即可。

---

## 任务 B：阶段 7 交付物

### B1. `package.json` scripts
确保包含（已存在的不要重复添加）：
```json
{
  "dev": "vite",
  "build": "tsc --noEmit && vite build",
  "preview": "vite preview",
  "test": "vitest run",
  "simulate": "npx tsx scripts/simulate.ts 50",
  "start": "./run.sh"
}
```
`tsx` 若不在 devDependencies，**不要新增依赖**，用 `npx tsx` 形式即可。

### B2. `run.sh`（新建，可执行）
- `#!/bin/bash` + `set -e`
- `cd "$(dirname "$0")"`
- 检查 `node_modules`，缺失则提示 `npm install` 并退出
- 起 vite dev server（`npx vite --port 5173 --host 127.0.0.1`），等 3 秒后用 `open` 打开
  `http://127.0.0.1:5173`；非 Mac 用 `xdg-open` 兜底；都失败就只打印 URL
- `trap` 清理子进程，Ctrl-C 正常退出
- 输出全中文，末尾注释说明用途
- `chmod +x run.sh`（允许 chmod，不算 git 操作）

### B3. `README.md`（新建，中文）
必须包含小节：
1. **项目简介**：一句话——上海敲麻离线单机麻将，Mac 本地运行，无服务器、无联机、无外部资源。
2. **环境要求**：Node.js ≥ 18（写 `node -v` 查法）、npm。
3. **快速开始**：`npm install` / `npm run dev` / `./run.sh`。
4. **构建**：`npm run build` → `dist/`；用 `npx vite preview` 或任意静态服务器打开；
   说明 `dist/` 是纯静态文件，**双击 index.html 可能因 ES module 的 CORS 限制打不开，建议用静态服务器**。
5. **测试**：`npm test`（Vitest 全量）；`npm run simulate`（自动对局 50 局，输出和牌率）。
6. **玩法规则**（分两节）：
   - **基础规则**：**必须先读 `docs/RULES.md` 和 `docs/KNOCK_RULE.md`**，把里面的实际实现口径写进来，
     不要凭想象写。注意实际是 **136 张牌（无花牌）**，不是 144 张。
   - **敲牌机制**（单独小节）：13 张听牌时可宣告敲牌并锁定这 13 张；该弃牌本轮不再被吃碰杠响应；
     敲牌后照常摸牌，新摸的牌自动进锁定集合；敲牌玩家只能打锁定集合里的牌；
     敲牌后不再鸣牌（吃碰杠禁用，只保留荣和）；和牌时敲牌番 +1。
   - **番型表**：markdown 表格（番型名/番数/说明），**从 `src/rules/yaku.ts` 实际代码读出来**，
     不要猜。在报告里说明读出了几个番型。
7. **操作说明**：以 `src/ui/input.ts` 实际实现为准（读代码再写）——鼠标点手牌选中、再点打出；
   空格=确认/打出；1/2/3 = 选择吃/碰/杠选项；Esc = 取消选择。
8. **项目结构**：目录树，列出 `src/tiles` `src/rules` `src/game` `src/ai` `src/render` `src/ui` `src/audio` 职责。
9. **已知限制**：单机 1 人 vs 3 AI、无联机、无存档持久化、规则按网上流传版本实现且可通过 `RuleSet` 配置化。

### B4. `vite.config.ts`
确认 `build.outDir` 是 `dist`；需要相对路径部署可加 `base: './'`。

---

## 验收步骤（按顺序执行，记录真实输出）
1. `npx tsc --noEmit` → 零错误
2. `npx vitest run` → ≥ 77 全绿
3. `npx vite build` → 成功
4. `ls -la dist/` → 列出产物
5. `bash -n run.sh` → 语法通过（不真正启动 dev server）
6. `node -e "const p=require('./package.json'); console.log(Object.keys(p.scripts))"` → 打印脚本列表
7. `wc -l README.md` → 非空
8. 任务 A 的 4 条实测答案

## 输出
简短总结：
- 新增/修改文件清单
- `package.json` 最终 scripts
- README 番型表条目数
- 验收 1–8 步的真实输出
- 遗留问题

现在开始，直接写文件，不要先问问题。
