# 任务：上海敲麻 收尾 —— 音效 + main.ts 入口 + index.html + 构建验收

项目：`/home/agentuser/projects/shanghai-mahjong`

## 现状（已核实）
- 已存在并可用（只读）：
  - `src/render/theme.ts`、`src/render/tile.ts`、`src/render/table.ts`、`src/render/index.ts`（`Renderer` 类）
  - `src/render/hand.ts`（刚完成，导出 `layoutHand` / `drawHand` / `drawDiscards` / `drawMelds` / `handMetrics` / `HandUi` 等）
  - `src/ui/input.ts`（`InputController`）、`src/ui/hud.ts`（`Hud`）、`src/ui/types.ts`
  - 逻辑层 `src/game/*` `src/rules/*` `src/tiles/*` `src/ai/*` 已完工，77 测试全绿
- `src/main.ts` 不存在；`src/audio/` 为空；`index.html` 只有 17 行需要改写。

## 允许修改/新建的文件（白名单）
- `src/audio/sound.ts`（新建）
- `src/main.ts`（新建）
- `index.html`（改写）

其他文件**只读**。禁止 git 命令（不 add/commit）。禁止新增 npm 依赖。禁止访问白名单外文件（可读）。

## 必读
`src/render/index.ts`（Renderer 怎么用）、`src/render/hand.ts`（HandUi/layoutHand）、`src/ui/input.ts`、`src/ui/hud.ts`、`src/ui/types.ts`、`src/game/state.ts`、`src/game/engine.ts`、`src/game/actions.ts`、`src/ai/*`、`docs/RULES.md`、`docs/KNOCK_RULE.md`。

## A. `src/audio/sound.ts`
原生 WebAudio 合成音效，不加载任何音频文件。
```ts
export type SoundName = 'draw' | 'discard' | 'pong' | 'kan' | 'chi' | 'win' | 'error';
export class Sound {
  constructor(): void;
  unlock(): void;                       // 首次用户交互时调用，resume AudioContext
  play(name: SoundName): void;
  setEnabled(on: boolean): void;
}
```
用振荡器 + 增益包络合成：摸牌=短促木质点击（低频方波快衰减）、出牌=中频短促、吃/碰=两段上行音、杠=三段、 胡牌=和弦上行、错误=低沉蜂鸣。音量要小（0.1~0.25），不要刺耳。

## B. `src/main.ts`
组装引擎 + AI + 渲染 + 交互 + 音效：

1. 创建 canvas（`document.getElementById('game')`）、`Renderer`、`Hud`、`InputController`、`Sound`。
2. 开局：`Game`/`engine` 的 start（先读 `src/game/engine.ts` 的真实 API，不要猜）。
3. 游戏循环：用 `requestAnimationFrame` 驱动渲染。AI 座位自动行动（AI 出牌有延迟，节奏 300~600ms，别一帧出完）。
4. 人类玩家（座位 0）：
   - 点击手牌选中（抬起高亮），再点同一张取消。
   - 确认后打出该牌（引擎调用 `actions.ts` 里的 discard 之类接口，先确认真实函数名与签名）。
   - 若引擎返回有可吃/碰/杠/胡的选项 → 调 `hud.showOptions()` 弹出操作条；选择后调用引擎对应接口；「过」= pass。
   - 敲牌：如果引擎支持敲牌（`canKnock`），在玩家可敲时给出提示/按钮（可用操作条里的一个按钮，或提示「按 K 敲牌」）。
5. 状态栏：每帧或每次状态变化调 `hud.setStatus({turn, scores, fan, wallLeft, roundWind})`。
6. 底部提示：`hud.setHint('...')`，文字要具体（例：轮到你出牌 / 其他家思考中 / 你可以吃碰杠 / 胡牌了）。
7. 胡牌/流局 → `hud.showResult(rows, deltas)`（番型明细 + 得分），「下一局」按钮回调里重开一局。
8. 键盘：空格=打出选中牌/确认，`1/2/3`=选操作选项，`Esc`=取消选择。
9. **必须保证：打开页面就能看到桌面、4 家手牌、AI 会自动出牌、人类玩家能点牌出牌，控制台无错误。**

## C. `index.html`
- `<canvas id="game"></canvas>`，深色底，无外部资源/字体/CDN。
- `<script type="module" src="/src/main.ts"></script>`
- 标题「上海敲麻」。
- 页面 CSS 内联（body 居中、canvas 缩放适配窗口、不要滚动条、背景深色）。

## 验收（按顺序，必须实际跑）
1. `npx tsc --noEmit` → 零错误。
2. `npx vitest run` → 通过数**不得少于 77**。
3. `npx vite build` → 必须成功，`dist/` 产出。
4. 启动预览（`npx vite preview --port 5200`，或用 `npx vite --port 5200`），用已装的 chromium 做无头检查：
   ```bash
   /usr/bin/chromium-browser --headless=new --disable-gpu --no-sandbox --virtual-time-budget=8000 --dump-dom http://127.0.0.1:5200/ 2>/tmp/chrome_err.log | head -50
   ```
   并抓 console 错误（`--enable-logging=stderr --v=1` 里 grep ERROR）。**不要新装 npm 包。**
   若能截图更好（`--screenshot=/tmp/mj.png --window-size=1280,800`），主助手会用 vision 验收画面。
5. 禁止 git 操作。

## 输出
简短总结：三个文件实现了什么、tsc/vitest/build 实际输出、headless 检查结果（含 console 错误原文）、遗留问题。

直接写代码，不要先问问题。
