/**
 * 手牌区渲染。
 *
 * 职责：
 * - 座位 0（下方，本家）手牌横排：牌与牌之间留 2~3px 间隙，选中的牌抬起并高亮。
 * - 本家刚摸到的那张牌（`PlayerState.drawnTile`）从手牌行里拆出来，单独画在手牌行右侧，
 *   与手牌之间留出明显间隙 + 金色描边，一眼能看出是刚抓的牌。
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

/**
 * 刚摸到的那张牌与手牌行之间的间隙（基准单位）。
 * 取 TILE_W 的 1.5 倍（51 个基准单位），远大于「至少 20 个基准单位」的要求，一眼能分开。
 */
const DRAWN_GAP = TILE_W * 1.5;

/** 刚摸到的那张牌比普通手牌大一点点的比例（只放大一点点，不喧宾夺主） */
const DRAWN_SCALE = 1.15;

/** `tile.ts` 中 `drawMeld` 内部的牌间距 */
const TILE_MELD_GAP = 2;

/** `tile.ts` 中 `drawMeld` 内部的缩放 */
const TILE_MELD_SCALE = 0.8;

/** 敲牌立牌动画时长（毫秒） */
export const KNOCK_ANIM_MS = 520;

/** 立起来的牌最终倾斜角（弧度）：约 11.5 度 */
const STAND_TILT = 0.2;

/** 立起来的牌最终抬起的高度（CSS 像素） */
const STAND_LIFT = 18;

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
  /**
   * 本家刚摸到的牌（`PlayerState.drawnTile`）。
   * 有值时这张牌会从手牌行里拆出来，单独画在手牌行右侧（带间隙 + 金色描边）；
   * 没有值时按普通手牌排布（行为与原来完全一致）。
   */
  drawnTile?: Tile;
  /** 是否绘制其他三家的手牌，默认 true */
  showOpponentHands?: boolean;
  /** 是否绘制本家副露区，默认 true */
  showMelds?: boolean;
  /** 是否绘制本家弃牌区，默认 true */
  showOwnDiscards?: boolean;
}

/** 一张手牌在画布上的矩形（CSS 像素），命中测试直接用它 */
export interface TileRect {
  /** 手牌行里的排布序号（第几张） */
  index: number;
  /**
   * 在 `p.hand` 里的真实下标。
   * 摸牌被拆出去单独显示后，显示序号与 `p.hand` 下标不再一一对应，
   * 所以绘制与命中测试一律用这个字段，保证回传的下标始终是 `p.hand` 的下标。
   */
  handIndex: number;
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
  /** 是否是单独显示的「刚摸到的那张牌」 */
  drawn?: boolean;
}

/** 手牌拆分结果：手牌行 + 单独显示的摸牌 */
export interface HandSplit {
  /** 手牌行显示的张数（不含单独显示的摸牌） */
  count: number;
  /** 摸牌在 `p.hand` 里的真实下标（-1 = 没有单独显示的摸牌） */
  drawnIndex: number;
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

/**
 * 敲牌立牌动画进度：0 = 刚敲完（牌还平躺），1 = 动画结束（牌完全立起）。
 *
 * - `knockAt` 为 undefined（或不是有限数值）→ 返回 1（已经完成，牌是立着的）
 * - 否则 `elapsed = now - knockAt`，`t = clamp(elapsed / KNOCK_ANIM_MS, 0, 1)`，
 *   用缓出曲线 `1 - (1 - t) ** 3`（前快后慢）后返回
 * - `now` 省略时用 `Date.now()`
 */
export function knockAnimProgress(knockAt?: number, now?: number): number {
  if (!finite(knockAt)) return 1;
  const cur = finite(now) ? now : Date.now();
  const elapsed = cur - knockAt;
  const t = Math.min(1, Math.max(0, elapsed / KNOCK_ANIM_MS));
  return 1 - (1 - t) ** 3;
}

/**
 * 本家（或指定座位）敲牌立牌动画是否还没播完。
 * 条件：玩家已敲牌、`knockAt` 有值，且 `now - knockAt < KNOCK_ANIM_MS`。
 */
export function knockAnimActive(state: GameState, humanSeat: number, now?: number): boolean {
  const player = playerOf(state, humanSeat);
  if (!player || player.knocked !== true) return false;
  const knockAt = player.knockAt;
  if (!finite(knockAt)) return false;
  const cur = finite(now) ? now : Date.now();
  return cur - knockAt < KNOCK_ANIM_MS;
}

let cssSizeOverride: { w: number; h: number } | null = null;

/** 小程序端注入真实 CSS 尺寸（浏览器端不调用，逻辑不受影响） */
export function setCanvasCssSizeOverride(w: number, h: number): void {
  cssSizeOverride = w > 0 && h > 0 ? { w, h } : null;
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
  if (cssSizeOverride) return { w: cssSizeOverride.w, h: cssSizeOverride.h };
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

/**
 * 把本家手牌拆成「手牌行」与「刚摸到的那张」。
 *
 * - 摸牌在 `hand` 里的位置不固定（每次 `sortTiles` 后都会变），所以按**值相等**查找下标，不能写死。
 * - 摸牌不存在（还没摸牌 / 已经打出去）或不在手牌里时，返回原样的手牌（`drawnIndex = -1`），
 *   调用方退回普通手牌排布，行为与原来完全一致。
 */
export function splitHand(hand: Tile[], drawnTile?: Tile): HandSplit {
  const tiles = Array.isArray(hand) ? hand : [];
  if (!drawnTile) return { count: tiles.length, drawnIndex: -1 };
  const drawnIndex = tiles.indexOf(drawnTile);
  if (drawnIndex < 0) return { count: tiles.length, drawnIndex: -1 };
  return { count: tiles.length - 1, drawnIndex };
}

/** 手牌行显示的张数（刚摸到的那张单独显示，不计入手牌行） */
export function displayHandCount(hand: Tile[], drawnTile?: Tile): number {
  return splitHand(hand, drawnTile).count;
}

/**
 * 计算本家手牌排布参数
 *
 * @param count  手牌行显示的张数（不含单独显示的摸牌）
 * @param hand   本家手牌数组：用来判断有没有单独显示的摸牌（决定整组是否居中）
 */
export function handMetrics(
  ui: HandUi,
  count: number,
  canvasW: number,
  canvasH: number,
  hand?: Tile[],
): HandMetrics {
  const scale = canvasW > 0 ? canvasW / BASE_W : 1;
  const tileW = num(ui?.handTileW, 0) > 0 ? num(ui.handTileW, TILE_W * scale) : TILE_W * scale;
  const tileH = num(ui?.handTileH, 0) > 0 ? num(ui.handTileH, TILE_H * scale) : TILE_H * scale;
  const gap = num(ui?.gap, HAND_GAP);
  const n = Math.max(0, Math.trunc(num(count, 0)));
  const total = n > 0 ? n * tileW + (n - 1) * gap : 0;
  // 有单独显示的摸牌时，「手牌行 + 间隙 + 摸牌」整组一起居中
  const hasDrawn = splitHand(hand ?? [], ui?.drawnTile).drawnIndex >= 0;
  const extra = hasDrawn ? DRAWN_GAP * scale + TILE_W * DRAWN_SCALE : 0;
  const startX = finite(ui?.originX) ? ui.originX : (canvasW - total - extra) / 2;
  const rowY = finite(ui?.originY) ? ui.originY : canvasH - tileH - HAND_BOTTOM * scale;
  return { tileW, tileH, gap, scale, startX, rowY, count: n };
}

/**
 * 计算本家每张手牌的位置（CSS 像素）。
 * 绘制（`drawHand`）与鼠标命中测试（`src/ui/input.ts`）共用这一份几何数据，避免坐标漂移。
 *
 * 手牌被拆成两部分：
 * - 手牌行：`hand` 里除摸牌以外的那几张，保持原顺序；
 * - 刚摸到的那张：单独排在手牌行右侧，中间留出明显间隙。
 *
 * @param count  手牌行显示的张数；传了 `hand` 时以 `hand` 的拆分结果为准（绘制与命中测试同源）
 * @param hand   本家手牌数组（`p.hand`）：用于把摸牌映射回它在 `hand` 里的真实下标
 */
export function layoutHand(
  ui: HandUi,
  count: number,
  canvasW: number,
  canvasH: number,
  hand?: Tile[],
): TileRect[] {
  const tiles = Array.isArray(hand) ? hand : [];
  const split = splitHand(tiles, ui?.drawnTile);
  // 有 hand 时以 hand 的拆分为准（绘制与命中测试用的是同一个值），否则退回调用方给的张数
  const n = tiles.length > 0 ? split.count : Math.max(0, Math.trunc(num(count, 0)));
  const m = handMetrics(ui, n, canvasW, canvasH, tiles);
  const rects: TileRect[] = [];
  const selected = num(ui?.selectedIndex, -1);

  // 1）手牌行：hand 里除摸牌以外的那几张（保持 hand 的原顺序）
  let hi = 0;
  for (let slot = 0; slot < n; slot++) {
    let handIndex = slot;
    if (tiles.length > 0) {
      while (hi < tiles.length && hi === split.drawnIndex) hi++; // 跳过摸牌那张
      if (hi >= tiles.length) break;
      handIndex = hi;
      hi++;
    }
    const lift = selected === handIndex ? SELECT_LIFT : 0;
    rects.push({
      index: slot,
      handIndex,
      x: m.startX + slot * (m.tileW + m.gap),
      y: m.rowY - lift,
      w: m.tileW,
      h: m.tileH,
      lift,
    });
  }

  // 2）刚摸到的那张：单独排在手牌行右侧，与手牌行之间留出明显间隙
  if (split.drawnIndex >= 0) {
    const dw = TILE_W * DRAWN_SCALE;
    const dh = TILE_H * DRAWN_SCALE;
    const lift = selected === split.drawnIndex ? SELECT_LIFT : 0;
    // 手牌行最后一张的实际右边缘（牌面按 TILE_W 绘制），保证留出的空隙看得见
    const rowRight = n > 0 ? m.startX + (n - 1) * (m.tileW + m.gap) + TILE_W : m.startX;
    rects.push({
      index: n,
      handIndex: split.drawnIndex,
      x: rowRight + DRAWN_GAP * m.scale,
      y: m.rowY - lift - (dh - TILE_H) / 2,
      w: dw,
      h: dh,
      lift,
      drawn: true,
    });
  }
  return rects;
}

/** 圆角矩形路径（`tile.ts` 里的是私有的，这里只为摸牌的金色描边复用一份） */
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

/**
 * 绘制刚摸到的那张牌（单独显示在手牌行右侧）：
 * 比普通手牌大一点点 + 金色描边高亮，不加任何文字，保持画面干净。
 */
function drawDrawnTile(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  rect: TileRect,
  dimmed: boolean,
): void {
  ctx.save();
  ctx.translate(rect.x, rect.y);
  ctx.scale(DRAWN_SCALE, DRAWN_SCALE);
  drawTile(ctx, tile, 0, 0, { dimmed });
  ctx.restore();

  // 金色高亮边框：一眼看出是刚摸到的牌
  ctx.save();
  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 2;
  ctx.shadowColor = THEME.gold;
  ctx.shadowBlur = 8;
  roundRectPath(ctx, rect.x - 1.5, rect.y - 1.5, rect.w + 3, rect.h + 3, 5);
  ctx.stroke();
  ctx.restore();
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
  const hand = tilesOf(playerOf(state, humanSeat)?.hand);
  const m = handMetrics(ui, displayHandCount(hand, ui?.drawnTile), cw, ch, hand);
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
  const hand = tilesOf(playerOf(state, humanSeat)?.hand);
  const m = handMetrics(ui, displayHandCount(hand, ui?.drawnTile), cw, ch, hand);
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
  const count = displayHandCount(hand, ui?.drawnTile);
  const m = handMetrics(ui, count, cw, ch, hand);
  const rects = layoutHand(ui, count, cw, ch, hand);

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
    // 敲牌时「立起来」的那张牌：只在手牌里找到它时才单独画（没敲牌 → -1，整段逻辑不生效）
    const standing = player?.knockStandingTile;
    const standingHandIndex = standing ? hand.indexOf(standing) : -1;
    // 4a）手牌行：用 handIndex 取牌（显示序号与 hand 下标不再一一对应）
    for (const rect of rects) {
      if (rect.drawn) continue;
      // 立起来的那张牌单独画（见 4c），这里跳过，避免重影
      if (standingHandIndex >= 0 && rect.handIndex === standingHandIndex) continue;
      const tile = hand[rect.handIndex];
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
    // 4b）刚摸到的那张：最后画，盖在手牌行之上
    for (const rect of rects) {
      if (!rect.drawn) continue;
      const tile = hand[rect.handIndex];
      if (tile === undefined) continue;
      const isLocked = knocked && locked.has(tile);
      drawDrawnTile(ctx, tile, rect, knocked && !isLocked);
      if (isLocked) drawLockBadge(ctx, rect.x, rect.y, rect.w);
    }
    // 4c）敲牌时「立起来」的那张牌：抬起 + 绕底边中心旋转 + 金色光晕（只是视觉，命中区域不变）
    if (standingHandIndex >= 0) {
      const rect = rects.find((r) => !r.drawn && r.handIndex === standingHandIndex);
      const tile = hand[standingHandIndex];
      if (rect && tile !== undefined) {
        const progress = knockAnimProgress(player?.knockAt);
        const isLocked = knocked && locked.has(tile);
        ctx.save();
        // 支点 = 牌底边中心；整体抬起 STAND_LIFT * progress，再逆时针倾斜 STAND_TILT * progress
        ctx.translate(rect.x + rect.w / 2, rect.y + rect.h - STAND_LIFT * progress);
        ctx.rotate(-STAND_TILT * progress);
        ctx.translate(-rect.w / 2, -rect.h);
        // 被宣告的牌：不暗、不抬起选中态
        drawTile(ctx, tile, 0, 0, { selected: false, dimmed: false });
        // 金色光晕描边：强度随进度增强
        ctx.save();
        ctx.strokeStyle = THEME.gold;
        ctx.shadowColor = THEME.gold;
        ctx.shadowBlur = 4 + 10 * progress;
        ctx.lineWidth = 2;
        roundRectPath(ctx, -1.5, -1.5, TILE_W + 3, TILE_H + 3, 5);
        ctx.stroke();
        ctx.restore();
        // 敲牌锁定的牌都该有锁
        if (isLocked) drawLockBadge(ctx, 0, 0, TILE_W);
        ctx.restore();
      }
    }
  } finally {
    ctx.restore();
  }
}
