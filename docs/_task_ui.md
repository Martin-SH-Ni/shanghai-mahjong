你是一个资深 TypeScript 前端游戏工程师。请在 /home/agentuser/projects/shanghai-mahjong 实现**阶段 5C：交互外壳 + 入口 main.ts**，让游戏真正能玩。**禁止引入任何新 npm 依赖**，只能用原生 Canvas 2D + DOM。

## 先读这些文件（了解已有接口，不要改它们的签名）
- `src/game/engine.ts` — `Game` 类：`state`、`on(fn)`、`emit()`、`start()`、`legalDiscards(seat)`、`legalCalls(seat)`、`legalSelfActions(seat)`、`perform(seat, action)`、`currentSeat`、`awaitingCalls`
- `src/game/state.ts` — `GameState` / `PlayerState` / `Action` / `Phase`
- `src/game/actions.ts` — `canKnock` / `executeKnock` / `isReadyHand`
- `src/render/index.ts` — `Renderer` 类（`new Renderer(canvas)`、`render(state, ui)`）、`TableUi` 接口
- `src/render/table.ts` — `drawTable(ctx, w, h, state, ui)`，注意它内部已经画了座位/手牌/弃牌池/副露/分数/消息
- `src/render/tile.ts` — `TILE_W` / `TILE_H` / `drawTile`
- `src/rules/ruleset.ts` — `DEFAULT_RULES`

## 交付物（只新建这些，不要改 src/render/ 下已有文件）
1. `src/ui/hitmap.ts` — 把 Canvas 坐标映射到手牌索引
   - 导出 `export interface HandHit { seat: number; index: number; tile: string }`
   - 导出 `export function hitTestHand(state, ui, canvasW, canvasH, mouseX, mouseY): HandHit | null`
   - 关键：**必须复用 `src/render/table.ts` 里算手牌位置的同一套几何逻辑**（先读 table.ts，看它怎么排手牌：横排居中、间距 TILE_W-2、选中抬起 6px、整体按 canvasW/1280 缩放）。不要另写一套会漂移的坐标公式——最好把 table.ts 里的布局计算抽成可复用函数，**但如果你要改 table.ts，必须保持它对外导出不变**（`drawTable`、`TableUi`）。
   - 人类座位 `ui.humanSeat`（默认 0，在下方）。只对人类座位做命中测试。
2. `src/ui/controls.ts` — 底部操作按钮条
   - 导出 `export interface ControlButton { id: string; label: string; enabled: boolean; }`
   - 导出 `export function buildControls(state, seat, actions: Action[]): ControlButton[]`
   - 按钮集合按当前状态动态给出，id 用：`'discard'`（出牌，恒有）、`'chi'`、`'pon'`、`'kan'`、`'ron'`、`'knock'`、`'pass'`。
   - 规则：`chi/pon/kan/ron/knock` 只有在对应动作存在于 `actions` 时才出现；`pass` 只在有可响应动作时出现。
   - 导出 `export function hitTestControl(buttons: ControlButton[], mouseX, mouseY, canvasW, canvasH): string | null`（返回命中的按钮 id）
3. `src/ui/gameapp.ts` — 主应用类，把引擎和渲染粘起来
   - `export class GameApp`
   - 构造：`new GameApp(canvas: HTMLCanvasElement, rules?: RuleSet)`
   - 内部：`game = new Game(rules)`、`renderer = new Renderer(canvas)`、`ui: TableUi`
   - 行为：
     - `start()`：开局，`game.start()`，注册 `game.on(() => this.draw())` 监听
     - `draw()`：调 `renderer.render(game.state, this.ui)`，并把当前可点按钮画到 canvas 上（按钮用 `controls.ts` 的布局自己画：圆角矩形 + 文字，禁用态灰化）
     - **鼠标点击**：分两类——(a) 点操作按钮 → 执行对应动作（pass / ron / pon / chi / kan / knock）；(b) 点自己手牌 → 第一下选中（`ui.selectedTile`），第二下点同一张 → 执行 `discard`。
     - 选牌时 `ui.selectedTile` 高亮，`draw()` 重绘。
     - **点击别人的弃牌牌河时不触发任何动作**（本版本只支持按钮操作吃碰杠胡）。
     - 每完成一次动作后清空 `ui.selectedTile`，更新 `ui.message`。
     - `ui.message` 要给出人类可读提示：轮到谁、有什么可做的、结算结果。
   - **回合推进**：本版本做成**人机对战**：座位 0 是人类，其余三家由 AI 自动行动。
     - 实现方式：每次 `game.emit()` 之后检查 `game.state.phase` 与 `game.state.turn`：
       - 若当前回合座位不是 0 且 phase 是 `'draw'` 或 `'discard'`，用 `setTimeout(..., 350)` 让 AI 走一步（AI 用 `src/ai/player.ts` 的 `aiTurn`）。
       - 若 phase 是 `'meldCall'` 且有待响应的牌，人类座位 0 有可响应动作 → 暂停等人类点按钮；否则让 AI 依次响应（AI 的响应逻辑参考 `src/game/auto.ts` 的 `playAutoRound` 里 meldCall 分支的写法）。
       - **不要自己重写 AI 选牌逻辑**，直接调 `aiTurn(state, seat, actions)`。
     - **必须防止无限循环**：用一个 `busy` 标志 + 定时器 id，AI 行动之间用 setTimeout 串行化；同一时刻只允许一个 pending 定时器；重复调用 `scheduleAi()` 时先 clearTimeout。
     - 结算（RoundResult 出现）→ 在 `ui.message` 显示结果（和牌者、番数、各家分数变化），并 `setTimeout(..., 2500)` 后自动开下一局 `game.start()`。
   - 结束一局后 `game.start()` 必须是安全的（已修好重复发牌 bug）。
4. `src/main.ts` — 入口
   - `const canvas = document.getElementById('game') as HTMLCanvasElement;`
   - `const app = new GameApp(canvas); app.start();`
   - 挂 `window.addEventListener('resize', ...)` 让 Renderer 自适应。
   - 顶层用 `try/catch` 包住，失败时把错误写到页面上（不要静默）。
5. 改 `index.html`（唯一允许改的已有文件）：
   - canvas 的 width/height 从 `508x240` 改成 `1280x800`（渲染层是按 1280×800 基准设计的）。
   - 保持 `<script type="module" src="/src/main.ts">`。
   - 给 body 加 `cursor: default` 之类无所谓，但 canvas 要 `display:block`。

## 硬性要求
1. `npx tsc --noEmit` 必须零错误。
2. `npx vitest run` 通过数 **不得低于 77**（当前基线 77）。
3. `npx vite build` 必须成功（当前是失败的，因为 src/main.ts 不存在）。
4. 代码里不要有 `console.log`（main.ts 的错误输出用 DOM 文本展示，不算 console.log）。
5. **不要修改 `src/game/`、`src/rules/`、`src/tiles/` 下任何文件的逻辑**（渲染层如果需要可以在 src/render/table.ts 里加导出辅助函数，但必须保持现有导出不变）。
6. **不要引入新 npm 包**。
7. 完成后 `git add -A && git commit -m "feat(ui): 交互外壳与 main.ts 入口，人机对战可玩"`。

## 自检（必须做，并把结果贴进总结）
- `npx tsc --noEmit`
- `npx vitest run`
- `npx vite build`（跑法：`timeout 300 npx vite build > /tmp/vb.log 2>&1; tail -20 /tmp/vb.log`）
- `npx tsx scripts/simulate.ts 50`（确认引擎仍正常，和牌 > 45）

现在开始，直接写代码，不要先问我问题。
