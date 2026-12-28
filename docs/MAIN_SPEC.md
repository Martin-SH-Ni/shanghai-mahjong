# 可玩外壳（交互层）规格

已有：
- `src/render/index.ts` 导出 `class Renderer { constructor(canvas); render(state, ui) }`
- `src/render/table.ts` 导出 `interface TableUi { humanSeat; selectedTile; lastDiscard; message }`
- `src/game/engine.ts` 导出 `class Game`：`state`、`on(fn)`、`emit()`、`start()`、`nextRound()`、`perform(seat, action)`、`legalCalls(seat)`、`legalSelfActions(seat)`、`legalDiscards(seat)`、`canWin(seat, selfDraw)`
- `src/game/actions.ts` 导出 `generateCalls` 等；`src/game/auto.ts` 有 AI 自动行动（自己看导出什么）
- `src/game/state.ts`：`GameState.phase`（'dealing'|'draw'|'discard'|'meldCall'|'roundEnd' 等）、`turn`、`pendingDiscard`、`passed`
- `src/ai/`：AI 决策（`src/ai/player.ts`、`src/ai/discard.ts`、`src/ai/shanten.ts`）
- `src/rules/ruleset.ts`：`DEFAULT_RULES`
- `src/game/actions.ts`：`canKnock(state, seat)`、`executeKnock(state, seat)`（自己确认签名）

`index.html` 已经写好，内含 `<canvas id="game" width="508" height="240">` 和 `<script type="module" src="/src/main.ts">`。
**注意**：canvas 原始尺寸是 508×240（《电子基盘》街机分辨率），但当前渲染按 1280 基准等比缩放 —— 所以要在 main.ts 里把 canvas 的 CSS 尺寸设大（如 1280×800 或按窗口自适应），让画面清晰。

## 新建 src/main.ts（唯一要新建的文件，可另建 src/ui/interaction.ts）

### 要求
1. **组装游戏**：
   - `const game = new Game(DEFAULT_RULES)`（可带随机 seed）
   - `game.start()`
   - `const renderer = new Renderer(canvas)`
   - `game.on(() => scheduleRender())` 状态变化时重绘
2. **AI 行动**：每次状态更新后，若当前回合玩家不是人类（seat !== humanSeat），用 setTimeout(约 400ms) 让 AI 走一步。AI 决策：
   - 先看 `game.legalSelfActions(seat)`：若有 zimo（自摸），优先执行
   - 否则看 `game.legalCalls(seat)`（吃碰杠胡），按一定概率或启发式选择（吃/碰优先，胡必选）
   - 否则从 `game.legalDiscards(seat)` 选一张打出
   - 用 `src/ai/discard.ts` 里现成的函数优先（自己看导出了什么，比如 chooseDiscard）
   - **必须防止死循环**：加一个最大步数保护和 `setTimeout` 节流
3. **人类交互**：
   - 鼠标点击下方手牌：选中该牌（再点一次同一张也保持选中；点别的牌切换选中）。用 canvas 坐标 + 命中检测（自己算手牌矩形区域，与 table.ts 的布局一致；建议从 table.ts 导出一个 `hitTestHand(state, ui, x, y): Tile | null` 辅助函数——**可以改 table.ts 增加这个导出**）
   - 点击「出牌」按钮或按空格：打出选中的牌
   - 若有可吃/碰/杠/胡选项：在画面上方或底部画一排按钮（可用 canvas 绘制 + 鼠标命中检测，或用 HTML 按钮叠加在 canvas 上——**推荐用 HTML 按钮**，简单可靠）。用 DOM 元素 `#actions` 容器放在 canvas 上方
   - 「过」按钮：执行 pass
   - 「敲」按钮：若 `canKnock` 为真则执行敲牌
4. **结算面板**：phase === 'roundEnd' 时显示结算浮层（HTML 覆盖层），列出胡牌番型、番数、各家分数变化，并给「下一局」按钮（调 `game.nextRound()`）。
5. **状态栏**（HTML）：局数/圈风、剩余牌数、当前回合、分数。可用简单的 HTML 元素。
6. **键盘**：`空格`=打出选中牌，`1/2/3`=选吃/碰/杠选项，`Esc`=取消选择。
7. **循环与连庄**：一局结束后 human 可以点「下一局」；若庄家连庄由引擎 `dealerRepeat` 处理。

### index.html 可小幅修改
允许改 `index.html`：把 canvas 的 width/height 改成 1280×800，或加一个 `#ui` 容器放状态栏和按钮。但**不要引入任何依赖**，不要用 React 等框架。

### 关键正确性要求
- 人类出牌必须调用 `game.perform(humanSeat, { type: 'discard', tile })`
- 人类响应吃碰杠必须调用 `game.perform(humanSeat, action)`，其中 action 从 `game.legalCalls(humanSeat)` 里选
- 每一步之后引擎会 emit → 重绘
- **绝对不能出现无限循环**（AI 连续行动卡死页面）。加步数上限（如 200 步/局），超限则强制结束该局。
- 人类如果不选牌，AI 回合照常推进

## 硬性要求
- 新建 src/main.ts（以及 src/ui/interaction.ts 可选）；可改 index.html
- **不要改 src/game/、src/rules/、src/tiles/、src/ai/ 下的已有文件**（除非是加导出函数，且要最小改动）
- `npx tsc --noEmit` 无错误
- `npx vitest run` 通过数 >= 77
- `npx vite build` 成功
- 完成后 `git add -A && git commit -m "feat(ui): 可玩外壳与交互层（出牌/吃碰杠/敲牌/结算）"`

## 自检（必须做）
写一个临时脚本（用 mock ctx 或直接 build）验证：
- `npx vite build` 产物存在 dist/index.html
- main.ts 的模块能被加载不报错（可用 `npx tsx` 试 import 但 DOM 依赖要 stub —— 简单点就只做 build 验证）

## 输出
简短总结：交互怎么实现的、build 是否成功、测试通过数、commit hash。

直接写代码，不要问问题。
