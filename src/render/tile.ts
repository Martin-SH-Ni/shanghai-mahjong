import { HONOR_NAMES, rankOf, suitOf } from '../tiles/tiles';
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

const BLUE = '#1f5fbf';
const FONT = `bold ${Math.round(TILE_H * 0.34)}px sans-serif`;
const HONOR_FONT = `bold ${Math.round(TILE_H * 0.46)}px sans-serif`;
const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const MELD_SCALE = 0.8;
const MELD_GAP = 2;
const MELD_STACK_STEP = 3;
const CORNER_R = 4;
const SIDE_OFFSET = 3;

const PAD_X = 5;
const PAD_TOP = 5;
const PAD_BOTTOM = 8;
const BOX_W = TILE_W - PAD_X * 2;
const BOX_H = TILE_H - PAD_TOP - PAD_BOTTOM;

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

function gridPoints(cols: number, rows: number, rowStart = 0): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let j = rowStart; j < rows; j++) {
    for (let i = 0; i < cols; i++) pts.push([(i + 0.5) / cols, (j + 0.5) / rows]);
  }
  return pts;
}

interface Layout {
  cols: number;
  rows: number;
  pts: Array<[number, number]>;
}

function pinLayout(rank: number): Layout {
  switch (rank) {
    case 1:
      return { cols: 1, rows: 1, pts: [[0.5, 0.5]] };
    case 2:
      return { cols: 1, rows: 2, pts: gridPoints(1, 2) };
    case 3:
      return { cols: 2, rows: 2, pts: [[0.5, 0.2], [0.2, 0.78], [0.8, 0.78]] };
    case 4:
      return { cols: 2, rows: 2, pts: gridPoints(2, 2) };
    case 5:
      return { cols: 2, rows: 2, pts: [...gridPoints(2, 2), [0.5, 0.5]] };
    case 6:
      return { cols: 2, rows: 3, pts: gridPoints(2, 3) };
    case 7:
      return { cols: 2, rows: 4, pts: [[0.5, 0.125], ...gridPoints(2, 4, 1)] };
    case 8:
      return { cols: 3, rows: 3, pts: gridPoints(3, 3) };
    default:
      return { cols: 3, rows: 3, pts: gridPoints(3, 3) };
  }
}

function souLayout(rank: number): Layout {
  switch (rank) {
    case 1:
      return { cols: 1, rows: 1, pts: [[0.5, 0.5]] };
    case 2:
      return { cols: 1, rows: 2, pts: gridPoints(1, 2) };
    case 3:
      return { cols: 2, rows: 2, pts: [[0.5, 0.2], [0.2, 0.78], [0.8, 0.78]] };
    case 4:
      return { cols: 2, rows: 2, pts: gridPoints(2, 2) };
    case 5:
      return { cols: 2, rows: 2, pts: [...gridPoints(2, 2), [0.5, 0.5]] };
    case 6:
      return { cols: 3, rows: 2, pts: gridPoints(3, 2) };
    case 7:
      return { cols: 2, rows: 4, pts: [[0.5, 0.125], ...gridPoints(2, 4, 1)] };
    case 8:
      return { cols: 2, rows: 4, pts: gridPoints(2, 4) };
    default:
      return { cols: 3, rows: 3, pts: gridPoints(3, 3) };
  }
}

function drawFaceBase(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = THEME.tileSide;
  roundRectPath(ctx, x, y + SIDE_OFFSET, TILE_W, TILE_H, CORNER_R);
  ctx.fill();

  ctx.fillStyle = THEME.tileFace;
  roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
  ctx.fill();

  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 1;
  roundRectPath(ctx, x + 0.5, y + 0.5, TILE_W - 1, TILE_H - 1, CORNER_R);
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

function drawMan(ctx: CanvasRenderingContext2D, rank: number, x: number, y: number): void {
  const label = NUMERALS[rank - 1] ?? String(rank);
  ctx.font = FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = THEME.red;
  ctx.fillText(label, x + TILE_W / 2, y + TILE_H * 0.34);

  ctx.fillStyle = THEME.red;
  diamondPath(ctx, x + TILE_W / 2, y + TILE_H * 0.7, Math.min(TILE_W, TILE_H) * 0.2);
  ctx.fill();
}

function drawPin(ctx: CanvasRenderingContext2D, rank: number, x: number, y: number): void {
  const { cols, rows, pts } = pinLayout(rank);
  const boxX = x + PAD_X;
  const boxY = y + PAD_TOP;
  const r = Math.min(BOX_W / cols, BOX_H / rows) * 0.42;

  ctx.lineWidth = Math.max(1, r * 0.42);
  ctx.strokeStyle = THEME.red;

  for (let i = 0; i < pts.length; i++) {
    const px = boxX + BOX_W * pts[i][0];
    const py = boxY + BOX_H * pts[i][1];
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.stroke();

    if (rank === 1) {
      ctx.beginPath();
      ctx.arc(px, py, r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = BLUE;
      ctx.fill();
    } else if (rank === 9) {
      ctx.beginPath();
      ctx.arc(px, py, r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = THEME.red;
      ctx.fill();
    }
  }
}

function drawBar(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  w: number,
  h: number,
  allRed: boolean,
): void {
  const bx = px - w / 2;
  const by = py - h / 2;
  ctx.fillStyle = allRed ? THEME.red : THEME.bamboo;
  roundRectPath(ctx, bx, by, w, h, Math.min(w / 2, 2));
  ctx.fill();

  if (!allRed) {
    const segH = h * 0.34;
    ctx.fillStyle = THEME.red;
    ctx.fillRect(bx, py - segH / 2, w, segH);
  }
}

function drawSou(ctx: CanvasRenderingContext2D, rank: number, x: number, y: number): void {
  const { cols, rows, pts } = souLayout(rank);
  const boxX = x + PAD_X;
  const boxY = y + PAD_TOP;
  const barW = Math.max(2.5, Math.min(6, (BOX_W / cols) * 0.5));
  const barH = Math.max(4, Math.min(BOX_H / rows, 14) * (rank === 1 ? 1.7 : 0.78));

  for (let i = 0; i < pts.length; i++) {
    const px = boxX + BOX_W * pts[i][0];
    const py = boxY + BOX_H * pts[i][1];
    const allRed = rank === 1 || (rank === 5 && i === pts.length - 1);
    drawBar(ctx, px, py, barW, barH, allRed);
  }
}

function drawHonor(ctx: CanvasRenderingContext2D, tile: Tile, x: number, y: number): void {
  const name = HONOR_NAMES[rankOf(tile) - 1] ?? '?';
  const isRed = tile === 'z5' || tile === 'z6';
  ctx.font = HONOR_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isRed ? THEME.red : THEME.ink;
  ctx.fillText(name, x + TILE_W / 2, y + (TILE_H - SIDE_OFFSET) / 2 + 1);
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
