# 任务书：修复 HUD 顶部条/底部提示条压住牌桌的布局 bug

## 允许修改的文件（只许改这三个）

- `index.html`
- `src/main.ts`
- `src/ui/hud.ts`

**其它任何文件一律不许改**（`src/render/**`、`src/game/**`、`src/rules/**`、`src/ai/**`、
`src/audio/**`、`tests/**`、`docs/**` 都禁止写入）。
**不许执行任何 git 命令**（不许 commit / add / checkout / reset）。
**不许新增任何 npm 依赖**（磁盘紧，网络不稳）。

## Bug 现象（已实测）

`src/ui/hud.ts` 的 `.mh-top`（顶部信息条）和 `.mh-hint`（底部提示条）是
`position:absolute` 挂在 `#stage` 内的 `.mh-hud`（`inset:0`）覆盖层上，
所以它们直接画在画布上面，把牌挡住了：

- 1280×720 窗口实测：`.mh-top` rect = `{left:313, top:6, width:654, height:32}`
- 对家（顶部）手牌在基准 1280×800 坐标系里占 y ∈ [14, 60]（`MARGIN=14`, `TILE_H=46`），
  缩放到 0.9 后是 CSS y ∈ [12.6, 54] → **顶部信息条盖住对家手牌上半张**
- 本家（底部）手牌占基准 y ∈ [714, 760]，缩放后 CSS y ∈ [642, 684]
- `.mh-hint` rect = `{left:469, top:688, width:342, height:26}` → 紧贴本家手牌下沿

## 解决方案：把两条 HUD 挪到「窗口边框条带」里，画布在中间

思路：让 HUD 两条成为**浏览器窗口的最上条 / 最下条**（`position: fixed`），
画布在窗口**剩余的中间区域**居中显示，两边互不重叠。

### 1) `index.html`

给 `#app` 加上下内边距，给 HUD 两条各留一条固定高度（单位 px，写死）：

```css
#app {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 34px 0 30px;   /* 上 34 给 .mh-top，下 30 给 .mh-hint */
  box-sizing: border-box;
}
```

`#stage` 保持 `position: relative; width:1280px; height:800px;`（它现在由 JS 改写实际尺寸）。
不要动 `#game` 的 `width/height: 1280px/800px`（那是初始值，JS 会覆盖）。

### 2) `src/main.ts` 的 `fit()`

当前：
```ts
const k = Math.min(window.innerWidth / BASE_W, window.innerHeight / BASE_H);
```
改成把 HUD 预留带从可用高度里扣掉：

```ts
const HUD_TOP = 34;   // 与 index.html 的 padding-top 一致
const HUD_BOT = 30;   // 与 index.html 的 padding-bottom 一致
const k = Math.min(window.innerWidth / BASE_W, (window.innerHeight - HUD_TOP - HUD_BOT) / BASE_H);
```

其余逻辑（把 `canvas.style.width/height` 和 `stage.style.width/height` 设为 `BASE_* * k`）保持不变。

⚠️ 约束：`Renderer.resize()`（`src/render/index.ts`，**只读不要改**）用
`canvas.getBoundingClientRect()` 取 CSS 尺寸再 `canvas.width = cssW * dpr`，
所以 canvas 的 CSS 宽高比必须保持 1280:800，否则画面变形。
`src/render/table.ts` 用 `cw / BASE_W` 作 scale、`ch / scale` 还原基准高度 —— 同样依赖这个比例。

### 3) `src/ui/hud.ts`

- `.mh-top`：从 `.mh-hud`（覆盖层）里**移出来**，作为独立元素挂到 `document.body`，
  改用 `position: fixed; top: 0; left: 0; right: 0; height: 34px;`
  → 它画在窗口顶部条带里，**不覆盖画布**。
- `.mh-hint`：同样移出，改为 `position: fixed; bottom: 0; left: 0; right: 0; height: 30px;`
  → 画在窗口底部条带里。
- 两条都是**固定像素尺寸**，不随画布缩放（这是有意的：它们在窗口边框上，不是画布内元素）。
- `.mh-hud`（`inset:0` 覆盖层）**继续保留**，用于：
  `.mh-opts`（吃碰杠操作条）、`.mh-mask`（结算面板遮罩）、以及任何**确实需要盖在牌桌上**的元素。
- 现有 CSS 里 `.mh-top` / `.mh-hint` 的 `position: absolute; top: 6px` / `bottom` 之类
  定位规则要相应改成 `fixed` + 对应 `top`/`bottom`，并删掉会让它们跑到画布中间的偏移量。
- 现有 JS 里创建这两个元素并 append 到 `layer` 的代码要改成 append 到 `document.body`
  （或 `root.parentElement ?? document.body`），并在 `destroy()` 里移除它们。
- 其它 HUD 元素（操作条、结算面板）的行为**保持不变**，不要顺手重构。

## 自检项（最终报告必须逐条回答，附实测数字）

用已装好的 playwright/puppeteer 写临时脚本（放 `/tmp`，**不要留在项目里**）：
启动 `npx vite --port 5199`，在 **1280×720 / 1024×768 / 1920×1080** 三种视口下实测并打印：

1. `canvas.getBoundingClientRect()` 的 `top / bottom`
2. `.mh-top` 的 rect（必须满足 `top === 0` 且 `bottom <= 34`）
3. `.mh-hint` 的 rect（必须满足 `top >= innerHeight - 30`）
4. **不重叠判定**：
   - `.mh-top.bottom <= canvas.top` （顶部条完全在画布上方）
   - `.mh-hint.top >= canvas.bottom` （底部条完全在画布下方）
   两种视口下都必须为 `true`
5. 画布宽高比 `rect.width / rect.height` ≈ 1.6（误差 < 0.01）
6. `page.on('console')` 收集的 error 数 = 0，`page.on('pageerror')` 数 = 0
7. 点击命中测试：用页面已有的调试钩子 `window.__mahjong.tilePoint(i)`
   在该坐标派发 click，读 `window.__mahjong.selectedIndex()`，必须等于 i
   （注意：只有轮到人类玩家（`state.turn === 0` 且 `state.phase === 'discard'`）时才会选中，
   否则只能报告"当前非人类回合，未选中"并说明原因）
8. `npx tsc --noEmit` 零错误
9. `npx vitest run` 仍 ≥ 77 全绿

## 不要做的事

- 不要改 `src/render/**`、`src/game/**`、`src/rules/**`、`src/ai/**`、`src/audio/**`、`tests/**`。
- 不要新增依赖、不要装包。
- 不要执行 git 命令。
- 不要留下临时验证脚本在项目目录（放 `/tmp`）。
