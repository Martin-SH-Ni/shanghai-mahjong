import { rankOf, suitOf } from '../tiles/tiles';
import type { Tile } from '../tiles/tiles';
import { THEME } from './theme';

export const TILE_W = 34;
export const TILE_H = 46;

export interface TileOpts {
  faceDown?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  rotated?: 0 | 90 | 180 | 270;
}

export interface Meld {
  type: string;
  tiles: Tile[];
  concealed?: boolean;
}

/* ---------------- 配色 ---------------- */
const RED = THEME.red;
const RED_DEEP = '#8f1616';
const BLUE = '#1f5fbf';
const BLUE_DEEP = '#123f7d';
const GREEN = THEME.bamboo;
const GREEN_DEEP = '#1b6b41';
const GREEN_INK = '#0c3a21';
const INK = THEME.ink;

/** 更白的牌面（对比度优先） */
const FACE_COLOR = '#fffdf7';
/** 牌面外框的深色描边 */
const BORDER_DARK = '#7a5a10';
/** 筒子圆点的白色描边 */
const PIN_EDGE = '#ffffff';

const HONOR_GLYPHS = ['東', '南', '西', '北', '中', '發', '白'];
const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

const MAN_FONT = 'bold 23px sans-serif';
/** 「萬」字字号：约为牌面高度的 30% */
const MAN_SUIT_SIZE = Math.round(TILE_H * 0.3);
const MAN_SUIT_FONT = `bold ${MAN_SUIT_SIZE}px sans-serif`;
/** 「萬」字用深蓝，和红色数字拉开对比 */
const MAN_SUIT_BLUE = '#1B4FA0';
const HONOR_FONT = 'bold 25px sans-serif';

const MELD_SCALE = 0.8;
const MELD_GAP = 2;
const MELD_STACK_STEP = 3;
const CORNER_R = 4;
const SIDE_OFFSET = 3;

/** 牌面内容区（避开边框） */
const PAD_X = 3;
const PAD_TOP = 3;
const PAD_BOTTOM = 3;
const BOX_W = TILE_W - PAD_X * 2;
const BOX_H = TILE_H - PAD_TOP - PAD_BOTTOM;

type Pt = [number, number];

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function diamondPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size, cy);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size, cy);
  ctx.closePath();
}

/* ---------------- 筒子排布（实心圆点，红蓝相间） ---------------- */
const PIN_LAYOUTS: Record<number, Pt[]> = {
  2: [
    [0.5, 0.25],
    [0.5, 0.75],
  ],
  3: [
    [0.5, 0.17],
    [0.18, 0.79],
    [0.82, 0.79],
  ],
  4: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ],
  5: [
    [0.22, 0.18],
    [0.78, 0.18],
    [0.22, 0.82],
    [0.78, 0.82],
    [0.5, 0.5],
  ],
  6: [
    [0.25, 0.1667],
    [0.75, 0.1667],
    [0.25, 0.5],
    [0.75, 0.5],
    [0.25, 0.8333],
    [0.75, 0.8333],
  ],
  7: [
    [0.2, 0.22],
    [0.5, 0.14],
    [0.8, 0.22],
    [0.27, 0.56],
    [0.73, 0.56],
    [0.27, 0.84],
    [0.73, 0.84],
  ],
  8: [
    [0.27, 0.125],
    [0.73, 0.125],
    [0.27, 0.375],
    [0.73, 0.375],
    [0.27, 0.625],
    [0.73, 0.625],
    [0.27, 0.875],
    [0.73, 0.875],
  ],
  9: [
    [0.1667, 0.1667],
    [0.5, 0.1667],
    [0.8333, 0.1667],
    [0.1667, 0.5],
    [0.5, 0.5],
    [0.8333, 0.5],
    [0.1667, 0.8333],
    [0.5, 0.8333],
    [0.8333, 0.8333],
  ],
};

const PIN_RADIUS: Record<number, number> = {
  2: 8.6,
  3: 6.1,
  4: 6.1,
  5: 6.0,
  6: 5.5,
  7: 3.9,
  8: 3.9,
  9: 3.7,
};

/* ---------------- 条子排布（小竹管） ---------------- */
const SOU_LAYOUTS: Record<number, Pt[]> = {
  2: [
    [0.5, 0.26],
    [0.5, 0.74],
  ],
  3: [
    [0.5, 0.18],
    [0.5, 0.5],
    [0.5, 0.82],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.22, 0.18],
    [0.78, 0.18],
    [0.22, 0.82],
    [0.78, 0.82],
    [0.5, 0.5],
  ],
  6: [
    [0.27, 0.17],
    [0.73, 0.17],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.83],
    [0.73, 0.83],
  ],
  7: [
    [0.2, 0.2],
    [0.5, 0.13],
    [0.8, 0.2],
    [0.27, 0.56],
    [0.73, 0.56],
    [0.27, 0.85],
    [0.73, 0.85],
  ],
  8: [
    [0.27, 0.125],
    [0.73, 0.125],
    [0.27, 0.375],
    [0.73, 0.375],
    [0.27, 0.625],
    [0.73, 0.625],
    [0.27, 0.875],
    [0.73, 0.875],
  ],
  9: [
    [0.17, 0.17],
    [0.5, 0.17],
    [0.83, 0.17],
    [0.17, 0.5],
    [0.5, 0.5],
    [0.83, 0.5],
    [0.17, 0.83],
    [0.5, 0.83],
    [0.83, 0.83],
  ],
};

/** 每种条子的小竹管宽高 */
const SOU_BARS: Record<number, [number, number]> = {
  2: [8, 12],
  3: [7, 10],
  4: [7, 12],
  5: [6.5, 11],
  6: [7, 9],
  7: [5.5, 9],
  8: [6, 8],
  9: [5, 8.5],
};

function drawFaceBase(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = THEME.tileSide;
  roundRectPath(ctx, x, y + SIDE_OFFSET, TILE_W, TILE_H, CORNER_R);
  ctx.fill();

  ctx.fillStyle = FACE_COLOR;
  roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
  ctx.fill();

  ctx.lineWidth = 1;
  ctx.strokeStyle = BORDER_DARK;
  roundRectPath(ctx, x + 0.5, y + 0.5, TILE_W - 1, TILE_H - 1, CORNER_R - 0.5);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.strokeStyle = THEME.gold;
  roundRectPath(ctx, x + 1.6, y + 1.6, TILE_W - 3.2, TILE_H - 3.2, CORNER_R - 1.6);
  ctx.stroke();
}

function drawBack(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = THEME.tileSide;
  roundRectPath(ctx, x, y + SIDE_OFFSET, TILE_W, TILE_H, CORNER_R);
  ctx.fill();

  ctx.fillStyle = THEME.tileBack;
  roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
  ctx.fill();

  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 1;
  roundRectPath(ctx, x + 3.5, y + 3.5, TILE_W - 7, TILE_H - 7, 3);
  ctx.stroke();
  roundRectPath(ctx, x + 6.5, y + 6.5, TILE_W - 13, TILE_H - 13, 2);
  ctx.stroke();

  const cx = x + TILE_W / 2;
  const cy = y + TILE_H / 2;
  const size = Math.min(TILE_W, TILE_H) * 0.2;
  ctx.fillStyle = THEME.gold;
  diamondPath(ctx, cx, cy, size);
  ctx.fill();
  ctx.fillStyle = THEME.tileBack;
  diamondPath(ctx, cx, cy, size * 0.5);
  ctx.fill();
  ctx.fillStyle = THEME.gold;
  diamondPath(ctx, cx, cy, size * 0.22);
  ctx.fill();
}

/** 万子：上半部红色大数字，下半部大号蓝色「萬」 */
function drawMan(ctx: CanvasRenderingContext2D, rank: number, x: number, y: number): void {
  const glyph = NUMERALS[rank - 1] ?? String(rank);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = MAN_FONT;
  ctx.fillStyle = RED;
  ctx.fillText(glyph, x + TILE_W / 2, y + 13);

  ctx.font = MAN_SUIT_FONT;
  ctx.fillStyle = MAN_SUIT_BLUE;
  ctx.fillText('萬', x + TILE_W / 2, y + TILE_H * 0.74);
}

/** 筒子：实心圆点，红蓝交替，白色描边 */
function drawPinDot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  edge: string,
): void {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = Math.max(0.8, r * 0.16);
  ctx.strokeStyle = edge;
  ctx.stroke();
}

function drawPin(ctx: CanvasRenderingContext2D, rank: number, x: number, y: number): void {
  const cx = x + TILE_W / 2;
  const cy = y + TILE_H / 2;

  if (rank === 1) {
    const r = TILE_W * 0.36;
    drawPinDot(ctx, cx, cy, r, RED, PIN_EDGE);
    drawPinDot(ctx, cx, cy, r * 0.5, BLUE, PIN_EDGE);
    return;
  }

  const pts = PIN_LAYOUTS[rank];
  if (!pts) return;
  const r = PIN_RADIUS[rank] ?? 5;

  for (let i = 0; i < pts.length; i++) {
    const px = x + PAD_X + BOX_W * pts[i][0];
    const py = y + PAD_TOP + BOX_H * pts[i][1];
    const red = i % 2 === 0;
    drawPinDot(ctx, px, py, r, red ? RED : BLUE, PIN_EDGE);
  }
}

/**
 * 条子：竖直竹节 —— 绿色竹身 + 节环
 * @param ring 节环颜色（红环表示红中）
 */
function drawBamboo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  base: string,
  dark: string,
  deep: string,
  ring: string,
  rings = 1,
): void {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const r = Math.min(w / 2, h * 0.24);

  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = base;
  ctx.fill();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  // 上下两端的竹帽
  ctx.fillStyle = dark;
  ctx.fillRect(x, y, w, h * 0.18);
  ctx.fillRect(x, y + h * 0.82, w, h * 0.18);
  // 节环
  const ringH = Math.max(1.6, h * 0.22);
  for (let i = 0; i < rings; i++) {
    const t = rings === 1 ? 0.5 : 0.5 + (i - (rings - 1) / 2) * 0.3;
    const ry = y + h * t - ringH / 2;
    ctx.fillStyle = ring;
    ctx.fillRect(x, ry, w, ringH);
    ctx.fillStyle = deep;
    ctx.fillRect(x, ry, w, Math.max(0.6, ringH * 0.22));
  }
  ctx.restore();

  ctx.lineWidth = Math.max(0.6, w * 0.14);
  ctx.strokeStyle = deep;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();
}

function drawSou(ctx: CanvasRenderingContext2D, rank: number, x: number, y: number): void {
  if (rank === 1) {
    drawBamboo(ctx, x + TILE_W / 2, y + TILE_H / 2, 15, 35, GREEN, GREEN_DEEP, GREEN_INK, GREEN_DEEP, 3);
    return;
  }

  const pts = SOU_LAYOUTS[rank];
  if (!pts) return;
  const bar = SOU_BARS[rank] ?? [6, 9];

  for (let i = 0; i < pts.length; i++) {
    const px = x + PAD_X + BOX_W * pts[i][0];
    const py = y + PAD_TOP + BOX_H * pts[i][1];
    const isRed = rank === 5 && i === 4;
    drawBamboo(
      ctx,
      px,
      py,
      bar[0],
      bar[1],
      GREEN,
      GREEN_DEEP,
      GREEN_INK,
      isRed ? RED : GREEN_DEEP,
    );
  }
}

/** 字牌：東南西北黑字；中=红框红字、發=绿框绿字、白=蓝框蓝字 */
const HONOR_FRAME_COLOR: Record<number, string> = {
  5: RED,
  6: THEME.green,
  7: BLUE,
};

function drawHonor(ctx: CanvasRenderingContext2D, tile: Tile, x: number, y: number): void {
  const rank = rankOf(tile);

  if (rank >= 5) {
    const color = HONOR_FRAME_COLOR[rank] ?? BLUE;

    // 框内白底
    ctx.fillStyle = FACE_COLOR;
    roundRectPath(ctx, x + 3, y + 3, TILE_W - 6, TILE_H - 6, 2.5);
    ctx.fill();

    // 彩框（外粗线 + 内细线）
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = color;
    roundRectPath(ctx, x + 3.5, y + 3.5, TILE_W - 7, TILE_H - 7, 2);
    ctx.stroke();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = color;
    roundRectPath(ctx, x + 6.5, y + 6.5, TILE_W - 13, TILE_H - 13, 1.5);
    ctx.stroke();

    const glyph = HONOR_GLYPHS[rank - 1] ?? '?';
    ctx.font = HONOR_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(glyph, x + TILE_W / 2, y + TILE_H * 0.52);
    return;
  }

  const glyph = HONOR_GLYPHS[rank - 1] ?? '?';
  ctx.font = HONOR_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.fillText(glyph, x + TILE_W / 2, y + TILE_H * 0.48);
}

function drawContent(ctx: CanvasRenderingContext2D, tile: Tile, x: number, y: number): void {
  if (typeof tile !== 'string' || tile.length < 2) return;
  const suit = suitOf(tile);
  const rank = rankOf(tile);
  if (!Number.isFinite(rank) || rank < 1) return;

  if (suit === 'm') drawMan(ctx, rank, x, y);
  else if (suit === 'p') drawPin(ctx, rank, x, y);
  else if (suit === 's') drawSou(ctx, rank, x, y);
  else if (suit === 'z') drawHonor(ctx, tile, x, y);
}

export function drawTile(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  x: number,
  y: number,
  opts: TileOpts = {},
): void {
  const { faceDown = false, selected = false, dimmed = false, rotated = 0 } = opts;

  ctx.save();

  if (dimmed) ctx.globalAlpha = 0.45;

  if (rotated) {
    const cx = x + TILE_W / 2;
    const cy = y + TILE_H / 2;
    ctx.translate(cx, cy);
    ctx.rotate((rotated * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  if (selected) ctx.translate(0, -6);

  if (faceDown) {
    drawBack(ctx, x, y);
  } else {
    drawFaceBase(ctx, x, y);
    drawContent(ctx, tile, x, y);
  }

  if (selected) {
    ctx.save();
    ctx.shadowBlur = 8;
    ctx.shadowColor = THEME.gold;
    ctx.strokeStyle = THEME.gold;
    ctx.lineWidth = 2;
    roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawScaledTile(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tile: Tile,
  opts: TileOpts,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(MELD_SCALE, MELD_SCALE);
  ctx.translate(-TILE_W / 2, -TILE_H / 2);
  drawTile(ctx, tile, 0, 0, opts);
  ctx.restore();
}

export function drawMeld(
  ctx: CanvasRenderingContext2D,
  meld: Meld,
  x: number,
  y: number,
  rotated: 0 | 90 = 0,
): void {
  const w = TILE_W * MELD_SCALE;
  const h = TILE_H * MELD_SCALE;

  if (meld.concealed) {
    if (rotated === 90) {
      drawScaledTile(ctx, x + h / 2, y + w / 2, meld.tiles?.[0] ?? '', { faceDown: true, rotated: 90 });
    } else {
      drawScaledTile(ctx, x + w / 2, y + h / 2, meld.tiles?.[0] ?? '', { faceDown: true });
    }
    return;
  }

  const tiles = Array.isArray(meld.tiles) ? meld.tiles : [];
  const stacked = meld.type !== 'chi';

  for (let i = 0; i < tiles.length; i++) {
    const lift = stacked && i > 0 ? MELD_STACK_STEP * i : 0;
    if (rotated === 90) {
      const cx = x - lift + h / 2;
      const cy = y + i * (w + MELD_GAP) + w / 2;
      drawScaledTile(ctx, cx, cy, tiles[i], { rotated: 90 });
    } else {
      const cx = x + i * (w + MELD_GAP) + w / 2;
      const cy = y - lift + h / 2;
      drawScaledTile(ctx, cx, cy, tiles[i], {});
    }
  }
}
