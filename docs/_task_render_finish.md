# 任务：完成上海敲麻渲染层收尾（手牌区 / UI 交互层 / 音效 / main.ts 入口）

项目：`/home/agentuser/projects/shanghai-mahjong`

## 现状（已核实，不要重新排查）
- `src/render/theme.ts`、`src/render/tile.ts`、`src/render/table.ts`、`src/render/index.ts` 已存在并已 commit。
- `src/render/index.ts` 已导出 `Renderer` 类，画布基准尺寸 1280×800，**已经实现 devicePixelRatio 适配与 resize 保护**。
- `src/ui/` 目录为空。`src/audio/` 目录为空。
- `src/main.ts` **不存在**（`src/game/auto.ts` 也可能不存在，请先 `ls src/game src/ai` 确认）。
- `index.html` 存在但只有 17 行，需要改写。
- 逻辑层（`src/rules/` `src/tiles/` `src/game/` `src/ai/`）已全部完成，**77 项测试全绿，tsc 零错误**。
- 规则文档：`docs/RULES.md`；敲牌机制：`docs/KNOCK_RULE.md`。

## 硬性约束
1. **禁止新增任何 npm 依赖**。只用原生 Canvas 2D + 原生 WebAudio + 原生 DOM。
2. **绝对不要修改** `src/rules/` `src/tiles/` `src/game/` `src/ai/` 下已有文件的接口（可以读）。若发现确定 bug，**不要擅自改**，在总结里列出。
3. TypeScript strict，`npx tsc --noEmit` 必须零错误。
4. 全部注释与 UI 文案用中文。
5. 牌面美术必须程序化绘制，禁止引用外部图片/字体文件。

## 交付内容

### A. `src/render/hand.ts`（新建）
- 手牌区渲染：当前玩家（下方）手牌横排、可选中的牌抬起高亮、已打出的牌缩小淡出显示在弃牌池。
- 副露（吃/碰/杠）区渲染。
- 函数签名建议：`drawHand(ctx, state, ui: HandUi)`，复用 `src/render/tile.ts` 已有的单牌绘制函数（先读它，别重复实现）。

### B. `src/ui/`（新建，至少 2 个文件）
- `input.ts`：鼠标点击选中手牌（再次点击打出），`空格`=打出选中牌/确认，`1/2/3`=选吃/碰/杠选项，`Esc`=取消选择。坐标→牌索引的命中测试。
- `hud.ts`：顶部状态栏（当前回合玩家、各家分数/番数、剩余牌墙张数、圈风）、操作提示条（底部一行）、吃碰杠胡操作条（手牌上方弹出按钮，支持多选吃 1/2/3 副）、结算面板（胡牌时番型明细表：番型名+番数+合计，得分明细，下一局按钮）。
- 结算面板建议用 DOM 覆盖层实现（`<div>` 覆盖在 canvas 上），不要用 Canvas 画文字表格。

### C. `src/audio/sound.ts`（新建）
- 原生 WebAudio 合成音效，不加载任何音频文件：摸牌、出牌、碰/杠、吃、胡牌、错误提示。
- 提供 `class Sound { unlock(); play('draw'|'discard'|'pong'|'kan'|'chi'|'win'|'error') }`。

### D. `src/main.ts` + `index.html`（新建/改写）
- 组装：引擎 + AI + 渲染 + 交互 + 音效。
- AI 玩家自动行动（先读 `src/game/` 下已有的自动流程接口；没有就自己写一个自动回合推进函数）。
- 人类玩家可点牌出牌。
- 开局流程：圈风递增、庄家连庄逻辑（参考 `src/game/engine.ts`）。
- **硬性验收：打开页面就能看到桌面、4 家手牌、AI 会自动出牌、人类玩家能点牌出牌，不报任何控制台错误。**
- `index.html` 里引入 `<script type="module" src="/src/main.ts">`，canvas 挂 `<canvas id="game">`，背景深色，无外部资源。

## 验收步骤（必须做，按顺序）
1. `npx tsc --noEmit` → 零错误。
2. `npx vitest run` → 通过数**不得少于 77**。
3. `npx vite build` → 必须构建成功。
4. 用无头浏览器实际打开构建产物（可用 `npx vite preview` + 本地 playwright/puppeteer 若已安装；**若没装浏览器自动化工具，不要新装 npm 包**，改为：在总结里说明并给出人工验收步骤）。至少验证：页面加载无 console error、canvas 有非空画面（可截图/取像素判断）、点击手牌能选中。
5. `git add -A && git commit -m "feat(render): 手牌区/UI交互层/音效合成与可玩前端入口"`

## 输出
简短总结：新增/修改文件清单、每个模块实现了什么、tsc/vitest/vite build 实际输出、验收第 4 步做到哪一步、commit hash、遗留问题清单。

现在开始，直接写代码，不要先问我问题。
