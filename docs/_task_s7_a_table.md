# 任务书 S7-A：修顶部状态栏压住上家暗牌（只改 src/render/table.ts）

项目：`/home/agentuser/projects/shanghai-mahjong`

## 白名单（超出即违规）

- 只允许修改：`src/render/table.ts`

**其它任何文件一律不许改**（`src/main.ts`、`src/ui/**`、`src/render/hand.ts`、`src/render/index.ts`、
`src/render/tile.ts`、`src/render/theme.ts`、`src/game/**`、`src/rules/**`、`src/ai/**`、
`src/tiles/**`、`src/audio/**`、`tests/**`、`docs/**`、`index.html`、`package.json` 禁止写入）。

**不许执行任何 git 命令**（不 commit/add/checkout/reset/status）。
**不许新增任何 npm 依赖**。
**不许安装任何东西**（包括 playwright）。

---

## 问题

`src/ui/hud.ts` 的顶部状态栏（`.mh-top`）是 DOM 覆盖层，`position:absolute; top:6px`，
内边距 4px 10px、字号 13px、边框 1px → 实际高度约 30px，bottom 约在 36~38px（CSS 像素）。

canvas 基准尺寸 1280×800。上家（seat 2）的暗牌由 `src/render/table.ts` 绘制，
当前 `makeGeom()` 里：

```ts
const topHandY = MARGIN;   // MARGIN = 14
```

牌高 `TILE_H = 46`（见 `src/render/tile.ts`），所以上家暗牌占据 canvas 顶部 **y ∈ [14, 60]**，
被顶部状态栏（y ∈ [6, ~37]）压住上半部分。

对家（seat 2）的弃牌池由同一文件计算：

```ts
pool2Y: topHandY + TILE_H + 8,
```

即 y = 14 + 46 + 8 = 68。

---

## 修法（唯一方案，不许换）

把上家暗牌整体下移，让开顶部状态栏：

1. 在 `src/render/table.ts` 顶部常量区（`MARGIN` 附近）新增一个常量：

```ts
/** 上家暗牌行的起始 y：给顶部 DOM 状态栏留出空间，避免压牌 */
const TOP_HAND_MARGIN = 52;
```

2. 把 `makeGeom()` 里的 `const topHandY = MARGIN;` 改为 `const topHandY = TOP_HAND_MARGIN;`

3. `pool2Y` 保持 `topHandY + TILE_H + 8`（会自动变成 106），**不要**再单独改 pool2Y 的数值。

4. **不要**改 `src/ui/hud.ts`（HUD 位置保持不动）。
5. **不要**改 `MARGIN` 本身（它同时用于左右两家的竖排手牌，改了会牵连全桌布局）。
6. **不要**改其它任何常量和函数。

### 布局自检（改完在脑子里过一遍，并在报告里说明）

- 上家暗牌：y ∈ [52, 98]
- 对家弃牌池首行：y ∈ [106, 152]
- 本家弃牌池首行：`pool0Y = meldY - TILE_H - 6`，
  `handY = H - TILE_H - HAND_BOTTOM = 800 - 46 - 40 = 714`，
  `meldY = handY - MELD_BLOCK_H - 8`，`MELD_BLOCK_H = TILE_H*0.8 + 3*3 = 36.8 + 9 = 45.8`
  → `meldY = 660.2`，`pool0Y = 608.2`
- 中心面板：`cy = H/2 - PANEL_SHIFT = 350`，`PANEL_H = 130` → y ∈ [285, 415]
- 结论：对家弃牌池底 152 < 中心面板顶 285，本家弃牌池顶 608 > 中心面板底 415 → **不重叠**
- 上家暗牌底 98 < 顶部状态栏 bottom（约 37）？**否，是 98 > 37**，
  → 准确表述应为：**状态栏 bottom（≈37）≤ 上家暗牌 top（52）**，两者不相交。

---

## 验收（必须实测并报告真实数字）

用 Playwright（已装，**绝对不要**在项目里安装 playwright，临时脚本只写 `/tmp/`）：

```js
import { chromium } from '/home/agentuser/.hermes/hermes-agent/node_modules/playwright/index.mjs';
```

步骤：

1. 起 dev server（**用 node 直接调用 vite，不要用 `npx vite`**，`npx vite` 在本机常超时）：
   ```bash
   cd /home/agentuser/projects/shanghai-mahjong && node ./node_modules/vite/bin/vite.js --port 8899 --strictPort --host 127.0.0.1 &
   ```
   等待 http=200 后再跑 playwright。
2. Playwright 视口 `1280×800`，`page.goto('http://127.0.0.1:8899/')`，
   `waitUntil: 'networkidle'`，再 `waitForTimeout(2000)`。
3. 收集 console error 和 pageerror。
4. 截图 `/tmp/hud_check.png`。
5. 读取状态栏位置：
   ```js
   const r = await page.evaluate(() => {
     const t = document.querySelector('.mh-top');
     const b = t ? t.getBoundingClientRect() : null;
     const c = document.getElementById('game');
     const cb = c ? c.getBoundingClientRect() : null;
     return { top: b ? {bottom: b.bottom, top: b.top, height: b.height} : null,
              canvas: cb ? {top: cb.top, left: cb.left, w: cb.width, h: cb.height} : null };
   });
   ```
6. 读取上家手牌张数，确认有牌：
   ```js
   await page.evaluate(() => {
     const g = window.__mahjong;
     return g && g.game && g.game.state ? g.game.state.players[2].hand.length : -1;
   })
   ```
   如果 `window.__mahjong` 不存在，改为在页面里通过 canvas 的宽高 + 代码常量推导上家暗牌 y 区间
   （上家暗牌 y = 52，牌高 46），并在报告里说明用的是推导值而不是实测 DOM 值。

### 报告必须回答这 4 条

1. `.mh-top` 的 `getBoundingClientRect().bottom` 实测值是多少？
2. 上家暗牌行的 y 范围是多少（top / bottom）？
3. 两者是否**完全不相交**（状态栏 bottom ≤ 暗牌 top）？给出不等式。
4. 控制台是否有 error / pageerror？截图路径是什么？

---

## 输出

简短总结：
- 改动前后的 `topHandY` 值
- 上面 4 条验收问题的真实答案
- `npx tsc --noEmit` 的真实输出（必须零错误）
- 遗留问题
