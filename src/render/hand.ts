/**
 * 手牌区渲染。
 *
 * 职责：
 * - 座位 0（下方，本家）手牌横排：牌与牌之间留 2~3px 间隙，选中的牌抬起并高亮。
 * - 本家副露区（吃/碰/杠）横排显示在手牌上方，杠牌能看出是 4 张叠放。
 * - 本家已打出的牌（小号 + 半透明）显示在手牌上方另一侧。
 * - 其他三家的手牌：与 `table.ts` 保持一致（对面横排、左右两侧竖排）。
 *
 * 约定：
 * - 牌面绘制一律复用 `src/render/tile.ts` 里已有的 `drawTile` / `drawMeld`，本文件不重复实现牌面。
 * - 所有坐标都是 **CSS 像素**（即 Renderer 里 dpr 变换之后的坐标系），与鼠标事件的坐标同一套。
 * - `layoutHand()` 是绘制与命中测试共用的唯一几何来源（`src/ui/input.ts` 直接调用它）。
 */
import type { GameState, PlayerState } from '../game/state';
import type { Tile } from '../tiles/tiles';
import { THEME } from './theme';
import { TILE_H, TILE_W, drawMeld, drawTile } from './tile';

/** 渲染基准宽度，与 `table.ts` 保持一致（坐标按 canvasW / BASE_W 缩放） */
export const BASE_W = 1280;

/** 手牌牌与牌之间的间隙（CSS 像素），规格要求 2~3px */
export const HAND_GAP = 3;

/** 选中的牌抬起的高度（CSS 像素），规格要求 6~8px */
export const SELECT_LIFT = 8;

/** `tile.ts` 中 `selected: true` 自带的抬起高度 */
const TILE_BUILTIN_LIFT = 6;

/** 本家手牌距底边的留白（基准单位，与 `table.ts` 的 HAND_BOTTOM 对齐） */
const HAND_BOTTOM = 40;

/** 桌面上边距（基准单位，与 `table.ts` 的 MARGIN 对齐） */
const MARGIN = 14;

/** `table.ts` 中其他三家手牌的间距（牌互相压 2px） */
const SIDE_HAND_GAP = TILE_W - 2;

/** 副露区相对本家牌面尺寸的缩放 */
const MELD_SCALE = 0.62;

/** 弃牌区相对本家牌面尺寸的缩放 */
const DISCARD_SCALE = 0.55;

/** 副露块之间的间距（基准单位） */
const MELD_SPACING = 8;

/** `tile.ts` 中 `drawMeld` 内部的牌间距 */
const TILE_MELD_GAP = 2;

/** `tile.ts` 中 `drawMeld` 内部的缩放 */
const TILE_MELD_SCALE = 0.8;

export interface HandUi {
  /** 当前选中的手牌下标（null = 未选中） */
  selectedIndex: number | null;
  /** 本家手牌单张宽度（CSS 像素），<= 0 时按画布宽度自动换算 */
  handTileW: number;
  /** 本家手牌单张高度（CSS 像素），<= 0 时按画布宽度自动换算 */
  handTileH: number;
  /** 人类座位，默认 0（下方本家） */
  humanSeat?: number;
  /** 手牌行左上角 x（CSS 像素），缺省按画布居中自动计算 */
  originX?: number;
  /** 手牌行左上角 y（CSS 像素），缺省按画布底部自动计算 */
  originY?: number;
  /** 牌与牌之间的间隙（CSS 像素），缺省 `HAND_GAP` */
  gap?: number;
  /** 手牌张数（没有 GameState 时由调用方提供，供命中测试使用） */
  handCount?: number;
  /** 是否绘制其他三家的手牌，默认 true */
  showOpponentHands?: boolean;
  /** 是否绘制本家副露区，默认 true */
  showMelds?: boolean;
  /** 是否绘制本家弃牌区，默认 true */
  showOwnDiscards?: boolean;
}

/** 一张手牌在画布上的矩形（CSS 像素），命中测试直接用它 */
export interface TileRect {
  /** 手牌下标 */
  index: number;
  /** 左上角 x */
  x: number;
  /** 左上角 y（已包含选中抬起量） */
  y: number;
  /** 宽度 */
  w: number;
  /** 高度 */
  h: number;
  /** 抬起量（0 表示未抬起） */
  lift: number;
}

/** 手牌排布参数 */
export interface HandMetrics {
  /** 单张牌宽（CSS 像素） */
  tileW: number;
  /** 单张牌高（CSS 像素） */
  tileH: number;
  /** 牌间距（CSS 像素） */
  gap: number;
  /** 画布缩放系数（canvasW / BASE_W） */
  scale: number;
  /** 手牌行起始 x */
  startX: number;
  /** 手牌行起始 y（未抬起时的牌顶） */
  rowY: number;
  /** 手牌张数 */
  count: number;
}

function finite(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function num(v: unknown, fallback: number): number {
  return finite(v) ? v : fallback;
}

function tilesOf(v: unknown): Tile[] {
  return Array.isArray(v) ? (v as Tile[]) : [];
}

function playerOf(state: GameState, seat: number): PlayerState | undefined {
  const players = Array.isArray(state?.players) ? state.players : [];
  return players[seat];
}

function clampSeat(seat: unknown): number {
  const s = Math.trunc(num(seat, 0));
  if (s < 0 || s > 3) return 0;
  return s;
}

function getCanvas(ctx: CanvasRenderingContext2D): HTMLCanvasElement | null {
  const c = (ctx as unknown as { canvas?: HTMLCanvasElement }).canvas;
  return c ?? null;
}

/**
 * 取画布的 CSS 尺寸（与 `Renderer` 内部使用的 cssW/cssH 同一套）。
 * 非浏览器环境或尺寸为 0 时回退到基准尺寸。
 */
export function canvasCssSize(
  canvas: HTMLCanvasElement | null | undefined,
  fallbackW: number = BASE_W,
  fallbackH: number = 800,
): { w: number; h: number } {
  if (!canvas) return { w: fallbackW, h: fallbackH };
  try {
    const rect = typeof canvas.getBoundingClientRect === 'function' ? canvas.getBoundingClientRect() : null;
    const w = rect && rect.width > 0 ? rect.width : num(canvas.clientWidth, 0);
    const h = rect && rect.height > 0 ? rect.height : num(canvas.clientHeight, 0);
    if (w > 0 && h > 0) return { w, h };
    const cw = num(canvas.width, 0);
    const ch = num(canvas.height, 0);
    if (cw > 0 && ch > 0) return { w: cw, h: ch };
  } catch {
    /* 非浏览器环境：忽略 */
  }
  return { w: fallbackW, h: fallbackH };
}

/** 计算本家手牌排布参数 */
export function handMetrics(
  ui: HandUi,
  count: number,
  canvasW: number,
  canvasH: number,
): HandMetrics {
  const scale = canvasW > 0 ? canvasW / BASE_W : 1;
  const tileW = num(ui?.handTileW, 0) > 0 ? num(ui.handTileW, TILE_W * scale) : TILE_W * scale;
  const tileH = num(ui?.handTileH, 0) > 0 ? num(ui.handTileH, TILE_H * scale) : TILE_H * scale;
  const gap = num(ui?.gap, HAND_GAP);
  const n = Math.max(0, Math.trunc(num(count, 0)));
  const total = n > 0 ? n * tileW + (n - 1) * gap : 0;
  const startX = finite(ui?.originX) ? ui.originX : (canvasW - total) / 2;
  const rowY = finite(ui?.originY) ? ui.originY : canvasH - tileH - HAND_BOTTOM * scale;
  return { tileW, tileH, gap, scale, startX, rowY, count: n };
}

/**
 * 计算本家每张手牌的位置（CSS 像素）。
 * 绘制（`drawHand`）与鼠标命中测试（`src/ui/input.ts`）共用这一份几何数据，避免坐标漂移。
 */
export function layoutHand(
  ui: HandUi,
  count: number,
  canvasW: number,
  canvasH: number,
): TileRect[] {
  const m = handMetrics(ui, count, canvasW, canvasH);
  const rects: TileRect[] = [];
  const selected = num(ui?.selectedIndex, -1);
  for (let i = 0; i < m.count; i++) {
    const lift = selected === i ? SELECT_LIFT : 0;
    rects.push({
      index: i,
      x: m.startX + i * (m.tileW + m.gap),
      y: m.rowY - lift,
      w: m.tileW,
      h: m.tileH,
      lift,
    });
  }
  return rects;
}

/** 锁张（敲牌）标记：金色小挂锁 */
function drawLockBadge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  const s = Math.max(6, w * 0.24);
  const cx = x + w - s * 0.85;
  const cy = y + s * 0.95;
  ctx.save();
  ctx.strokeStyle = THEME.gold;
  ctx.fillStyle = THEME.gold;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.18, s * 0.26, Math.PI, 0);
  ctx.stroke();
  ctx.fillRect(cx - s * 0.3, cy - s * 0.12, s * 0.6, s * 0.46);
  ctx.restore();
}

/**
 * 绘制其他三家的手牌：与 `table.ts` 的布局完全一致
 * （2 号位顶部横排、1 号位右侧竖排、3 号位左侧竖排，牌背朝上）。
 */
function drawOpponentHands(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  humanSeat: number,
  scale: number,
  canvasH: number,
): void {
  const baseH = canvasH / (scale > 0 ? scale : 1);
  ctx.save();
  ctx.scale(scale, scale);
  for (const seat of [1, 2, 3]) {
    if (seat === humanSeat) continue;
    const hand = tilesOf(playerOf(state, seat)?.hand);
    if (hand.length === 0) continue;
    if (seat === 2) {
      // 对面（顶部）：横排
      const total = (hand.length - 1) * SIDE_HAND_GAP + TILE_W;
      const startX = (BASE_W - total) / 2;
      for (let i = 0; i < hand.length; i++) {
        drawTile(ctx, hand[i], startX + i * SIDE_HAND_GAP, MARGIN, { faceDown: true });
      }
    } else {
      // 左右两侧：竖排（牌旋转 90°）
      const cx = seat === 1 ? BASE_W - MARGIN - TILE_H / 2 : MARGIN + TILE_H / 2;
      const total = (hand.length - 1) * SIDE_HAND_GAP + TILE_W;
      const firstCy = (baseH - total) / 2 + TILE_W / 2;
      for (let i = 0; i < hand.length; i++) {
        drawTile(ctx, hand[i], cx - TILE_W / 2, firstCy + i * SIDE_HAND_GAP - TILE_H / 2, {
          faceDown: true,
          rotated: 90,
        });
      }
    }
  }
  ctx.restore();
}

/** 副露块里的牌数（暗杠按 1 张算） */
function meldTileCount(meld: { tiles?: Tile[]; concealed?: boolean } | undefined): number {
  if (!meld) return 0;
  if (meld.concealed) return 1;
  return tilesOf(meld.tiles).length;
}

/**
 * 绘制副露区（吃/碰/杠）。
 * 内部用 `tile.ts` 的 `drawMeld`：吃横排、碰/杠向上叠放，杠是 4 张叠放能一眼看出。
 */
export function drawMelds(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  ui: HandUi,
): void {
  const humanSeat = clampSeat(ui?.humanSeat ?? 0);
  const melds = playerOf(state, humanSeat)?.melds;
  if (!Array.isArray(melds) || melds.length === 0) return;

  const { w: cw, h: ch } = canvasCssSize(getCanvas(ctx));
  const m = handMetrics(ui, tilesOf(playerOf(state, humanSeat)?.hand).length, cw, ch);
  const f = MELD_SCALE * (m.tileW / TILE_W);
  const unit = (TILE_W * TILE_MELD_SCALE + TILE_MELD_GAP) * f;
  const spacing = MELD_SPACING * f;
  const blockH = TILE_H * TILE_MELD_SCALE * f;

  const counts: number[] = [];
  let total = 0;
  for (const meld of melds) {
    const n = meldTileCount(meld as { tiles?: Tile[]; concealed?: boolean });
    counts.push(n);
    if (n <= 0) continue;
    total += n * unit + spacing;
  }
  total -= spacing;
  if (total <= 0) return;

  const handRight = m.startX + (m.count > 0 ? m.count * m.tileW + (m.count - 1) * m.gap : 0);
  const bottomY = m.rowY - 10;
  let x = handRight - total;

  for (let i = 0; i < melds.length; i++) {
    const n = counts[i];
    if (n <= 0) continue;
    const meld = melds[i] as { type?: string; tiles?: Tile[]; concealed?: boolean };
    ctx.save();
    ctx.translate(x, bottomY - blockH);
    ctx.scale(f, f);
    drawMeld(
      ctx,
      { type: meld.type ?? 'pon', tiles: tilesOf(meld.tiles), concealed: meld.concealed },
      0,
      0,
      0,
    );
    ctx.restore();
    x += n * unit + spacing;
  }
}

/**
 * 绘制本家已打出的牌（小号 + 半透明），横向排在手牌上方一侧。
 */
export function drawDiscards(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  ui: HandUi,
): void {
  const humanSeat = clampSeat(ui?.humanSeat ?? 0);
  const discarded = tilesOf(playerOf(state, humanSeat)?.discarded);
  if (discarded.length === 0) return;

  const { w: cw, h: ch } = canvasCssSize(getCanvas(ctx));
  const m = handMetrics(ui, tilesOf(playerOf(state, humanSeat)?.hand).length, cw, ch);
  const f = DISCARD_SCALE * (m.tileW / TILE_W);
  const unit = (TILE_W + 2) * f;
  const tileH = TILE_H * f;

  // 弃牌带在副露区上方，靠左排布（与副露区留 12px 间隙）
  const meldBlockH = TILE_H * TILE_MELD_SCALE * (MELD_SCALE * (m.tileW / TILE_W));
  const topY = m.rowY - 10 - meldBlockH - 12 - tileH;
  const maxWidth = Math.max(0, cw * 0.6);
  const maxCount = Math.max(1, Math.floor((maxWidth + 2 * f) / unit));
  const shown = discarded.slice(Math.max(0, discarded.length - maxCount));

  let x = m.startX;
  for (const tile of shown) {
    ctx.save();
    ctx.translate(x, topY);
    ctx.scale(f, f);
    drawTile(ctx, tile, 0, 0, { dimmed: true });
    ctx.restore();
    x += unit;
  }
}

/**
 * 绘制本家手牌区（手牌 + 副露 + 弃牌 + 其他三家手牌）。
 *
 * @param ctx  2D 上下文（坐标系为 CSS 像素）
 * @param state 当前对局状态
 * @param ui    手牌交互状态（选中下标、牌尺寸等）
 */
export function drawHand(ctx: CanvasRenderingContext2D, state: GameState, ui: HandUi): void {
  if (!ctx) return;
  const players = Array.isArray(state?.players) ? state.players : [];
  if (players.length === 0) return;

  const humanSeat = clampSeat(ui?.humanSeat ?? 0);
  const player = playerOf(state, humanSeat);
  const hand = tilesOf(player?.hand);

  const { w: cw, h: ch } = canvasCssSize(getCanvas(ctx));
  const m = handMetrics(ui, hand.length, cw, ch);
  const rects = layoutHand(ui, hand.length, cw, ch);

  ctx.save();
  try {
    // 1）其他三家的手牌
    if (ui?.showOpponentHands !== false) {
      drawOpponentHands(ctx, state, humanSeat, m.scale, ch);
    }

    // 2）副露区（手牌上方右侧）
    if (ui?.showMelds !== false) {
      drawMelds(ctx, state, ui);
    }

    // 3）本家弃牌区（手牌上方左侧，小号半透明）
    if (ui?.showOwnDiscards !== false) {
      drawDiscards(ctx, state, ui);
    }

    // 4）本家手牌（最后画，保证盖在副露/弃牌之上）
    const knocked = !!player?.knocked;
    const locked = new Set<string>(tilesOf(player?.lockedTiles));
    for (const rect of rects) {
      const tile = hand[rect.index];
      if (tile === undefined) continue;
      const selected = rect.lift > 0;
      // tile.ts 自带 6px 抬起，这里再补足到 SELECT_LIFT
      const drawY = rect.y + (selected ? TILE_BUILTIN_LIFT : 0);
      const isLocked = knocked && locked.has(tile);
      drawTile(ctx, tile, rect.x, drawY, {
        selected,
        dimmed: knocked && !isLocked,
      });
      if (isLocked) drawLockBadge(ctx, rect.x, rect.y, rect.w);
    }
  } finally {
    ctx.restore();
  }
}
