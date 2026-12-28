# 桌面布局渲染规格

前一步已完成 `src/render/theme.ts` 和 `src/render/tile.ts`，**先读它们的实际导出**（THEME 各键名、drawTableBackground、drawTile、drawMeld、TILE_W、TILE_H、TileOpts）。

## 现有数据结构（自己再读一遍确认）
`src/game/state.ts`：GameState 含 `players: PlayerState[]`（seat/name/hand: Tile[]/melds/discarded/score/isDealer）、`wall: Tile[]`、`wallIndex`、`wallEnd`、`phase`、`turn`、`dealer`、`roundNumber`、`roundWind`、`pendingDiscard`、`rules`。

`src/tiles/tiles.ts`：`Tile = string`、`tileLabel(t)`。

## 新建 src/render/table.ts
```ts
export interface TableUi {
  humanSeat: number;
  selectedTile: Tile | null;
  lastDiscard: { tile: Tile; from: number } | null;
  message: string;
}
export function drawTable(ctx: CanvasRenderingContext2D, canvasW: number, canvasH: number, state: GameState, ui: TableUi): void
```

### 布局（基准 1280×800，按 canvasW/1280 等比缩放；座位 seat 0=下(人类), 1=右, 2=上, 3=左）
1. 背景调 `drawTableBackground(ctx, w, h)`。
2. **下方(seat0)**：手牌横排居中（间距 TILE_W-2），选中的牌 `selected:true`；手牌上方画副露区（drawMeld）；再上方是该家弃牌池（横向，每行最多 6 张，竖向堆叠行）。
3. **上方(seat2)**：一排牌背（数量 = 手牌张数）；下方紧贴该家弃牌池（横向）。
4. **左(seat3)/右(seat1)**：牌背竖排（rotated 90），旁边该家弃牌池竖排。
5. **中央**：
   - 剩余牌墙张数（大字「余 52」）
   - 圈风局数：中文「东风 第3局」。roundWind 可能是 'E'|'S'|'W'|'N' 或 数字，用中文映射 E=东 S=南 W=西 N=北
   - 四家座位名 + 分数（当前回合玩家金色高亮边框；庄家名前加「庄」）
6. **左下角**：四家分数列表，正数绿负数红。
7. **底部中央**：ui.message。
8. ui.lastDiscard 的牌用金色圆角描边框高亮。

## 新建 src/render/index.ts
```ts
export class Renderer {
  constructor(canvas: HTMLCanvasElement);
  render(state: GameState, ui: TableUi): void;
}
```
内部处理 devicePixelRatio（canvas.width = cssW*dpr，ctx.setTransform(dpr,0,0,dpr,0,0)），每次 render 前 clearRect，监听 resize 重设。

## 硬性要求
- **只新建 src/render/table.ts 和 src/render/index.ts**，不改任何已有文件
- `npx tsc --noEmit` 无错误
- `npx vitest run` 通过数 >= 77
- `git add src/render && git commit -m "feat(render): 桌面布局渲染与 Renderer 类"`
