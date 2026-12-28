# 任务：阶段7 打包与交付

项目：`/home/agentuser/projects/shanghai-mahjong`

## 前置条件（开工前必须逐条确认，不满足就先修）
1. `npx tsc --noEmit` → 零错误
2. `npx vitest run` → 通过数 ≥ 77
3. `npx vite build` → 构建成功，`dist/` 产出
4. `git status --short` → 干净（除本次要新增的文件）

任何一条不满足：**不要硬着头皮往下写交付物**，先把问题列出来并尝试修复；修不好就在总结里说明卡在哪。

## 硬性约束
1. **禁止新增任何 npm 依赖**。不装新包。
2. **不要修改** `src/rules/` `src/tiles/` `src/game/` `src/ai/` `src/render/` `src/ui/` `src/audio/` `src/main.ts` 的逻辑。只允许改：
   - `package.json`（只加 scripts）
   - `README.md`（新建）
   - `run.sh`（新建）
   - `vite.config.ts`（仅当 build 需要调 base）
   - `index.html`（仅当需要改 title/favicon，不改结构）
3. TypeScript strict，`npx tsc --noEmit` 必须零错误。
4. 全部注释与文档用中文。
5. **禁止自行执行 git 命令**（不 add / 不 commit / 不 checkout / 不 reset）。commit 由主助手做。
6. **禁止访问本文件白名单之外的任何文件**（可以读）。
7. 禁止删除或覆盖已有源码。

## 交付内容

### A. `package.json` scripts 补全
确保有（已存在的不要重复添加、保持语义正确）：
```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "simulate": "tsx scripts/simulate.ts 50",
    "start": "./run.sh"
  }
}
```
说明：`npm run build` 加上 `tsc --noEmit` 前置，保证类型错误不会进产物。
如果 `tsx` 不在 devDependencies，**不要新增依赖**——改成 `"simulate": "npx tsx scripts/simulate.ts 50"` 或在 README 里写明用 `npx tsx`。

### B. `run.sh`（新建，可执行）
Mac 一键启动脚本，要求：
- `#!/bin/bash`，`set -e`
- 切到脚本自身所在目录：`cd "$(dirname "$0")"`
- 检查 `node_modules` 是否存在，缺失则提示 `npm install` 并退出
- 启动 vite dev server（`npx vite --port 5173 --host 127.0.0.1`），等 3 秒后用 `open` 打开 `http://127.0.0.1:5173`（Mac 自带 `open`；非 Mac 用 `xdg-open` 兜底，检测失败就只打印 URL）
- 用 `trap` 清理子进程，Ctrl-C 时正常退出
- 脚本里所有输出用中文
- 文件末尾加注释说明用途
- 记得 `chmod +x run.sh`（这个允许执行 chmod，不是 git 操作）

### C. `README.md`（新建，中文）
必须包含这些小节：

1. **项目简介**：一句话说明这是「上海敲麻」离线单机麻将游戏，Mac 本地运行，无服务器、无联机、无外部资源。
2. **环境要求**：Node.js ≥ 18（写清怎么查 `node -v`）、npm。
3. **快速开始**：
   ```bash
   npm install
   npm run dev        # 开发
   ./run.sh           # 一键启动（会开浏览器）
   ```
4. **构建**：`npm run build` → 产物在 `dist/`；说明可以用 `npx vite preview` 或任意静态服务器打开；说明 `dist/` 是纯静态文件，**双击 index.html 可能因 ES module 的 CORS 限制无法直接打开，建议用静态服务器**。
5. **测试**：`npm test`（Vitest 全量）；`npm run simulate`（自动对局 50 局，输出和牌率）。
6. **玩法规则**：分两节
   - **基础规则**：144 张牌、4 人、每家 13 张、庄家 14 张起手、可吃碰杠（可亮）、一炮多响等。**必须先读 `docs/RULES.md` 和 `docs/KNOCK_RULE.md`，把里面的实际实现口径写进来**，不要凭想象写。
   - **敲牌（敲/清）机制**：单独小节，重点讲清楚：13 张听牌时可宣告敲牌并锁定这 13 张；该弃牌本轮不再被吃碰杠响应；敲牌后照常摸牌，新摸的牌自动进锁定集合；敲牌玩家只能打锁定集合里的牌；敲牌后不再鸣牌（吃碰杠禁用，只保留荣和）；和牌时敲牌番 +1。
   - **番型表**：用 markdown 表格，列出番型名 / 倍数 / 说明。**从 `src/rules/yaku.ts` 实际代码里读出来**，不要猜。
7. **操作说明**：鼠标点击手牌选中、再点打出；空格=确认/打出；`1`/`2`/`3` = 选择吃/碰/杠选项；`Esc` = 取消选择。（以 `src/ui/input.ts` 实际实现为准，读了再写）
8. **项目结构**：目录树，列出 `src/tiles` `src/rules` `src/game` `src/ai` `src/render` `src/ui` `src/audio` 各自职责。
9. **已知限制**：至少写清楚——单机 1 人 vs 3 AI，无联机、无存档持久化（如果确实没有就写），规则按网上流传版本实现且可通过 `RuleSet` 配置化。

### D. `vite.config.ts` 检查
- 确认 `build.outDir` 是 `dist`
- 如果需要 `base: './'` 以便相对路径部署，可以加；加了要说明

## 验收步骤（必须做，按顺序执行并记录真实输出）
1. `npx tsc --noEmit` → 零错误
2. `npx vitest run` → ≥ 77 通过
3. `npx vite build` → 成功
4. `ls -la dist/` → 列出产物
5. `bash -n run.sh` → 语法检查通过（不真正启动 dev server，避免端口占用）
6. `node -e "const p=require('./package.json'); console.log(Object.keys(p.scripts))"` → 打印出脚本列表
7. `wc -l README.md` → 确认非空

## 输出
简短总结：
- 新增/修改文件清单
- `package.json` 最终 scripts
- `README.md` 里番型表的条目数（说明从 yaku.ts 读出了几个番型）
- 验收 1–7 步的**真实输出**
- 遗留问题清单

现在开始，直接写文件，不要先问我问题。
