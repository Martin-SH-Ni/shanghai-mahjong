# 任务书 S7-B：写 README.md（只新建 README.md）

项目：`/home/agentuser/projects/shanghai-mahjong`

## 白名单（超出即违规）

- 只允许**新建**：`README.md`

**其它任何文件一律不许改**（`src/**`、`tests/**`、`docs/**`、`scripts/**`、
`package.json`、`index.html`、`vite.config.ts` 全部禁止写入）。
**不许执行任何 git 命令**。
**不许新增任何 npm 依赖**。
**不许安装任何东西**。

---

## 要求

写一份**中文** README.md，内容必须**从实际代码读出来**，不许凭想象编。

### 必须先读这些文件（只读）

- `src/rules/ruleset.ts` —— 番型表 `DEFAULT_YAKU_FAN` / `YAKU_NAMES`、三档预设、`DEFAULT_RULES` 各字段
- `src/rules/yaku.ts` —— 番型判定实际实现
- `src/game/actions.ts` / `src/game/engine.ts` —— 敲牌语义
- `src/ui/input.ts` —— 操作键位
- `src/rules/scoring.ts` —— 分数计算口径
- `docs/RULES.md`、`docs/KNOCK_RULE.md` —— 规则口径文档
- `src/tiles/tiles.ts` —— 牌型命名

### 必须包含的小节

1. **项目简介** —— 一句话：上海敲麻离线单机麻将，Mac 本地运行，无服务器、无联机、无外部资源。
2. **环境要求** —— Node.js ≥ 18（写 `node -v` 查法）、npm。
3. **快速开始** —— `npm install` / `npm run dev` / `./run.sh`。
4. **构建** —— `npm run build` → `dist/`；用 `npx vite preview` 或任意静态服务器打开；
   必须说明 `dist/` 是纯静态文件，**双击 index.html 可能因 ES module 的 CORS 限制打不开，建议用静态服务器**。
5. **测试** —— `npm test`（Vitest 全量）；`npm run simulate`（自动对局 50 局，输出和牌率）。
6. **玩法规则**（分两小节）
   - **基础规则** —— 必须以 `docs/RULES.md` / `docs/KNOCK_RULE.md` 和 `src/rules/ruleset.ts` 实际值为准。
     **注意实际是 136 张牌（无花牌、无补花流程），不是 144 张。**
     番数封顶按 `DEFAULT_RULES` 的实际值写（`scoring.cap` / `maxFan`），
     一炮几家按 `ronMode` 的实际值写，庄家赔付按 `scoring.dealerMultiplier` 写，
     是否必须吃碰按 `mustMeld` 写，红中能不能碰按 `specialTiles.redDragon` 写。
   - **敲牌机制**（单独小节）—— 13 张听牌时可宣告敲牌并锁定这 13 张；
     该弃牌本轮不再被吃碰杠响应；敲牌后照常摸牌，新摸的牌自动进锁定集合；
     敲牌玩家只能打锁定集合里的牌；敲牌后不再鸣牌（吃碰杠禁用，只保留荣和）；和牌时敲牌番 +1。
   - **番型表** —— markdown 表格（列：番型名 / 番数 / 说明），
     **必须从 `src/rules/ruleset.ts` 的 `DEFAULT_YAKU_FAN` + `YAKU_NAMES` 逐条读出来**。
     在报告里说明一共读出几个番型。
7. **操作说明** —— 以 `src/ui/input.ts` 实际实现为准：鼠标点手牌选中、再点打出；
   空格 = 确认/打出；1/2/3 = 选择吃/碰/杠选项；Esc = 取消选择。
8. **项目结构** —— 目录树，列出 `src/tiles` `src/rules` `src/game` `src/ai` `src/render` `src/ui` `src/audio` 各自职责。
9. **已知限制** —— 单机 1 人 vs 3 AI、无联机、无存档持久化、
   规则按网上流传版本实现且可通过 `RuleSet` 配置化。

### 表格格式要求

- 全部用 markdown 表格（不要大段文字罗列）
- 表格列数 3~5 列，单元格 ≤ 60 字
- README 整体结构清晰，标题层级用 `##` / `###`

---

## 验收

1. `wc -l README.md` → 必须非空（预计 150 行以上）
2. `node -e "const s=require('fs').readFileSync('README.md','utf8'); console.log(/136/.test(s)?'HAS_136':'MISS_136')"`
   → 必须输出 `HAS_136`
3. `node -e "const s=require('fs').readFileSync('README.md','utf8'); const m=s.match(/\|/g); console.log('table cells:', m?m.length:0)"`
   → 表格必须存在
4. `npx tsc --noEmit` → 零错误（README 不影响，但确认没误改代码）

---

## 输出

简短总结：
- README 总行数
- 番型表读出几个番型（列出名字）
- 上面 4 条验收的真实输出
- 遗留问题

现在开始，直接写文件，不要先问问题。
