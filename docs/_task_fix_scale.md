# 任务书：修复舞台缩放导致 HUD / Canvas 错位

## 允许修改的文件（只许改这两个）

- `index.html`
- `src/main.ts`

**其它任何文件一律不许改**（`src/render/**`、`src/ui/**`、`src/game/**`、`src/rules/**`、`src/ai/**`、
`src/audio/**`、`tests/**`、`docs/**` 都禁止写入）。
**不许执行任何 git 命令**（不许 commit / add / checkout / reset）。
**不许新增任何 npm 依赖**。
**不许重写已有引擎逻辑**，只做布局尺寸相关改动。

## 背景（已实测确认的 bug）

当前 `index.html` 里 `#stage` 固定 `width:1280px; height:800px`，canvas 也固定 `width:1280px; height:800px`，
`src/main.ts` 的 `fit()` 用 `stage.style.transform = scale(k)` 缩放整个 stage。

问题：CSS `transform: scale()` **不会改变元素的布局盒尺寸**，只改变渲染。
于是 `#stage` 的布局宽度仍是 1280px，而 canvas 的 `getBoundingClientRect().width` 变成 1152px（0.9 倍）。
后果：

1. `Hud` 是 `position:absolute; inset:0` 挂在 `#stage` 内 → HUD 覆盖的是 1280×800 的盒子，
   而画面只有 1152×720 → HUD 整体相对画面右偏/上偏，顶部 HUD 直接压住上家的手牌。
2. 桌面背景四周露出一条黑边（canvas 没铺满 stage）。

已实测确认（1280×720 窗口）：
- `canvas.getBoundingClientRect()` = {left:64, top:0, width:1152, height:720}
- `#stage.getBoundingClientRect()` = {left:64, top:0, width:1152, height:720}  ← 注意 stage 的 rect 也是 1152，
  但 stage 的**布局盒**（offsetWidth）仍是 1280，HUD 用的是布局盒定位，所以偏了。

## 要求改成「用真实 CSS 尺寸缩放，不使用 transform」

在 `fit()` 里：

1. 计算 `k = Math.min(window.innerWidth / BASE_W, window.innerHeight / BASE_H)`（BASE_W=1280, BASE_H=800 已存在）。
2. **不要**再设置 `stage.style.transform`。
3. 把 canvas 的 CSS 显示尺寸设为 `BASE_W*k` × `BASE_H*k`（四舍五入到整数像素）：
   ```ts
   canvas.style.width = `${Math.round(BASE_W * k)}px`;
   canvas.style.height = `${Math.round(BASE_H * k)}px`;
   ```
4. 把 `#stage` 的**布局尺寸**也设成与 canvas 相同（这样 `position:absolute; inset:0` 的 HUD 正好覆盖画面）：
   ```ts
   stage.style.width = `${Math.round(BASE_W * k)}px`;
   stage.style.height = `${Math.round(BASE_H * k)}px`;
   ```
5. `#app` 保持 `display:flex; align-items:center; justify-content:center` 居中即可。

## 关键约束（改错会导致点击错位或画面变形）

- `Renderer.resize()`（`src/render/index.ts`，**只读不要改**）用 `canvas.getBoundingClientRect()` 取 CSS 尺寸，
  再 `canvas.width = cssW * dpr`。因此**canvas 的 CSS 尺寸必须与它的 backing store 尺寸一致**，
  否则画布会被拉伸变形。
- `src/render/hand.ts` 的 `handMetrics()` 用 `canvasW / BASE_W` 作为缩放系数，
  `src/render/table.ts` 用 `cw / BASE_W` 作为 scale、`ch / scale` 还原基准高度。
  → 只要 canvas 的 CSS 宽高比保持 1280:800，缩放后画面仍是等比正确的，不需要改渲染层。
- `src/ui/input.ts` 的命中测试用 `canvas.getBoundingClientRect()` 减 `offsetLeft/offsetTop`，
  再和 `layoutHand()`（同样是 CSS 像素坐标）比对。
  → 只要**不再有 transform**，`getBoundingClientRect()` 的坐标就是真实屏幕 CSS 像素，命中测试自动正确。

## 自检项（必须在最终报告里逐条回答，并附上实测数字）

1. 1280×720 窗口下：`canvas.getBoundingClientRect()` 的 width/height 是多少？
   `#stage` 的 `offsetWidth/offsetHeight` 是多少？两者必须**相等**。
2. `stage.style.transform` 是否为空字符串？（必须为空）
3. 画布宽高比是否仍是 1280:800（即 `rect.width / rect.height` ≈ 1.6）？
4. 顶部 HUD 的 `getBoundingClientRect()` 是否与 canvas 的 rect **重合**（left/top/width/height 一致）？
5. 点击命中测试：调用页面里已有的调试钩子 `window.__mahjong.tilePoint(i)`
   （返回第 i 张手牌的页面坐标），在那个坐标上派发一次 click，
   然后读 `window.__mahjong.selectedIndex()`，必须等于 `i`。
   （`__mahjong` 钩子已存在，不要删。）
6. `npx tsc --noEmit` 零错误。

## 不要做的事

- 不要改 `src/render/**`、`src/ui/**`。
- 不要改 `index.html` 之外的任何 html/css 资源。
- 不要新增依赖、不要装包。
- 不要执行 git 命令。
