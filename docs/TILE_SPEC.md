# 牌面绘制规格

参考已有 `src/tiles/tiles.ts`：
- `Tile = string`，'m1'-'m9' 万, 'p1'-'p9' 筒, 's1'-'s9' 条, 'z1'-'z7' 东南西北中发白
- `suitOf(t)` `rankOf(t)` `isHonor(t)` `HONOR_NAMES`
- 万子数字用汉字：一二三四五六七八九

## theme.ts
```ts
export const THEME = {
  tableBg: '#0d2b23', tableEdge: '#c9a227', gold: '#f0c040',
  tileFace: '#f7f2e2', tileBack: '#8e1b1b', tileSide: '#c9bfa8',
  ink: '#1a1a1a', red: '#c02020', green: '#1a7a3a', bamboo: '#2e8b57',
};
export function drawTableBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void
```
drawTableBackground：径向渐变深绿桌布 + 金色内边框 + 四角暗角。

## tile.ts
```ts
export const TILE_W = 34;
export const TILE_H = 46;
export interface TileOpts { faceDown?: boolean; selected?: boolean; dimmed?: boolean; rotated?: 0|90|180|270; }
export function drawTile(ctx: CanvasRenderingContext2D, tile: Tile, x: number, y: number, opts?: TileOpts): void
export function drawMeld(ctx: CanvasRenderingContext2D, meld: { type: string; tiles: Tile[]; concealed?: boolean }, x: number, y: number, rotated?: 0|90): void
```

drawTile 要求：
1. ctx.save() → rotated 时绕牌中心旋转 → 画 → ctx.restore()
2. 牌面：先画 y+3 偏移矩形填 tileSide（厚度感），再画正面矩形填 tileFace，rx=4，金色细描边
3. 内容：
   - 万(m)：汉字数字用红色，下方一个红色菱形方块
   - 筒(p)：红色描边圆圈。1筒=1大圆(红圈蓝心), 2=2个, 3=3个三角, 4=2x2, 5=2x2+1, 6=3x2, 7=3x2+1, 8=3x3, 9=3x3
   - 条(s)：绿色小竖条(圆角矩形)，中段红。1索=单根居中全红, 5索=4绿1红, 9索=3x3
   - 字(z)：单个大号汉字居中，红(中/发)黑(东南西北白)
4. 字号 `bold ${Math.round(TILE_H*0.34)}px` sans-serif
5. 牌背：深红底 + 内层金色双线框 + 中央金色菱形花纹
6. selected：整牌 y 减 6 + 金色发光描边(shadowBlur=8, shadowColor=gold)
7. dimmed：globalAlpha = 0.45

drawMeld 要求：
- 横排：牌宽 TILE_W*0.8，间距2，第2张起 y 偏移递减3px（叠放）
- 竖排(rotated=90)：改竖排，牌旋转90°
- concealed(暗杠)：只画1张牌背
- pon 3张叠放, kan 4张叠放, chi 3张平铺
