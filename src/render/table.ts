import type { GameState, PlayerState } from '../game/state';
import type { Tile } from '../tiles/tiles';
import { THEME, drawTableBackground } from './theme';
import { TILE_H, TILE_W, drawMeld, drawTile, type TileOpts } from './tile';

export interface TableUi {
  humanSeat: number;
  selectedTile: Tile | null;
  lastDiscard: { tile: Tile; from: number } | null;
  message: string;
  /**
   * 为 true 时不绘制本家手牌行与本家副露（改由 `render/hand.ts` 的 `drawHand` 绘制）。
   * 手牌区的几何与 `ui/input.ts` 的命中测试共用一份数据，交给 hand.ts 画才不会点不准。
   */
  skipHumanHand?: boolean;
}

/** 布局基准宽度：所有坐标按 canvasW / BASE_W 等比缩放 */
const BASE_W = 1280;
const MARGIN = 14;
const TOP_HAND_MARGIN = 52;
const HAND_GAP = TILE_W - 2;
const POOL_GAP = TILE_W - 2;
const POOL_PER_ROW = 6;
const ROW_STEP = TILE_H + 1;
const COL_STEP = TILE_H + 1;
const SIDE_GAP = 8;
/** 手牌区距底边留白（给底部提示文字让位） */
const HAND_BOTTOM = 40;
const MELD_SCALE = 0.8;
const MELD_TILE_W = TILE_W * MELD_SCALE;
const MELD_TILE_H = TILE_H * MELD_SCALE;
const MELD_GAP = 2;
const MELD_STACK_STEP = 3;
/** 副露块高度：牌面高 + 碰/杠向上堆叠的最大偏移 */
const MELD_BLOCK_H = MELD_TILE_H + MELD_STACK_STEP * 3;
const MELD_SPACING = 8;
const PANEL_W = 320;
/** 面板内容高度（含内边距）；可用空间不足时整体等比缩小 */
const PANEL_H = 200;
/** 面板中心相对画面中心的偏移 */
const PANEL_SHIFT = 50;
/** 面板顶部下限：不得压住对家（上方）手牌行 */
const PANEL_TOP_LIMIT = TOP_HAND_MARGIN + TILE_H + 10;
/** 面板底部与本家手牌行顶部之间的最小间距（底部提示文字在更下方） */
const PANEL_BOTTOM_GAP = TILE_H + HAND_BOTTOM + 10;
/** 牌墙缩略图：小牌背的缩放比例（0.26 → 约 9×12 像素） */
const WALL_TILE_SCALE = 0.26;
/** 牌墙缩略图每行的小牌背数量 */
const WALL_PER_ROW = 10;
/** 牌墙缩略图最多画几行（20 张代表「很多」，配合大号数字表达真实余牌数） */
const WALL_MAX_ROWS = 2;
/** 相对本家的座次称呼：0=本家，1=下家，2=对家，3=上家 */
const SEAT_LABELS = ['你', '下家', '对家', '上家'];
const FONT = 'sans-serif';
const TEXT = THEME.tileFace;
/** 面板底色：不透明深色 */
const PANEL_BG = '#04100d';
const WIND_BY_KEY: Record<string, string> = { E: '东', S: '南', W: '西', N: '北' };
const WIND_BY_INDEX = ['东', '南', '西', '北'];

interface Slot {
  cx: number;
  cy: number;
  rotated: 0 | 90;
}

interface Geom {
  W: number;
  H: number;
  handY: number;
  topHandY: number;
  meldY: number;
  poolStartX: number;
  pool0Y: number;
  pool2Y: number;
  leftHandCx: number;
  rightHandCx: number;
  leftPoolCx: number;
  rightPoolCx: number;
  sidePoolFirstCy: number;
}

function roundRect(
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

function tilesOf(v: unknown): Tile[] {
  return Array.isArray(v) ? (v as Tile[]) : [];
}

function nameOf(p: PlayerState | undefined, seat: number): string {
  const raw = (p as unknown as { name?: unknown } | undefined)?.name;
  if (typeof raw === 'string' && raw.trim().length > 0) return raw.trim();
  return `${seat}号位`;
}

function scoreOf(p: PlayerState | undefined): number {
  const s = p?.score;
  return typeof s === 'number' && Number.isFinite(s) ? s : 0;
}

function scoreColor(score: number): string {
  if (score > 0) return THEME.green;
  if (score < 0) return THEME.red;
  return TEXT;
}

/** roundWind 可能是 'E'|'S'|'W'|'N' 或数字（0=东） */
function windLabel(wind: unknown): string {
  if (typeof wind === 'number' && Number.isFinite(wind)) {
    return WIND_BY_INDEX[((Math.trunc(wind) % 4) + 4) % 4];
  }
  if (typeof wind === 'string') {
    const key = wind.trim().toUpperCase();
    if (WIND_BY_KEY[key]) return WIND_BY_KEY[key];
    const n = Number(key);
    if (key.length > 0 && Number.isFinite(n)) {
      return WIND_BY_INDEX[((Math.trunc(n) % 4) + 4) % 4];
    }
    if (key.length > 0) return key.charAt(0);
  }
  return WIND_BY_INDEX[0];
}

function makeGeom(W: number, H: number): Geom {
  const handY = H - TILE_H - HAND_BOTTOM;
  const meldY = handY - MELD_BLOCK_H - 8;
  const pool0Y = meldY - TILE_H - 6;
  const poolRowW = (POOL_PER_ROW - 1) * POOL_GAP + TILE_W;
  const topHandY = TOP_HAND_MARGIN;
  const leftHandCx = MARGIN + TILE_H / 2;
  const rightHandCx = W - MARGIN - TILE_H / 2;
  const sideColH = (POOL_PER_ROW - 1) * POOL_GAP + TILE_W;
  return {
    W,
    H,
    handY,
    topHandY,
    meldY,
    poolStartX: (W - poolRowW) / 2,
    pool0Y,
    pool2Y: topHandY + TILE_H + 8,
    leftHandCx,
    rightHandCx,
    leftPoolCx: leftHandCx + TILE_H / 2 + SIDE_GAP + TILE_H / 2,
    rightPoolCx: rightHandCx - TILE_H / 2 - SIDE_GAP - TILE_H / 2,
    sidePoolFirstCy: (H - sideColH) / 2 + TILE_W / 2,
  };
}

/** 一横排手牌占用的宽度（牌互相压 2px） */
function handRowWidth(count: number): number {
  return count > 0 ? (count - 1) * HAND_GAP + TILE_W : 0;
}

function handRowStartX(W: number, count: number): number {
  if (count <= 0) return W / 2;
  return (W - handRowWidth(count)) / 2;
}

/** 横排手牌（对家）右端的 x */
function handRowEndX(W: number, count: number): number {
  return handRowStartX(W, count) + handRowWidth(count);
}

/** 竖排手牌（左右两侧）上边缘的 y：整列在画面高度上居中 */
function handColumnTopY(H: number, count: number): number {
  return (H - handRowWidth(count)) / 2;
}

/** `hand.ts` 画本家手牌行时牌与牌的间隙（换算到本文件的基准坐标） */
function handTsGap(canvasW: number): number {
  const scale = canvasW > 0 ? canvasW / BASE_W : 1;
  return scale > 0 ? 3 / scale : 3;
}

/** 本家手牌行的右端 x：取 table.ts 与 hand.ts 两种布局里更靠右的一个 */
function humanHandEndX(W: number, count: number, gap: number): number {
  const tableEnd = handRowEndX(W, count);
  const tsTotal = count * TILE_W + Math.max(0, count - 1) * gap;
  const tsEnd = (W - tsTotal) / 2 + tsTotal;
  return Math.max(tableEnd, tsEnd);
}

/**
 * 一家玩家手上的牌数：手牌张数 + 副露张数。
 * 每个副露按 3 张计（与 `game/actions.ts` 的 playerHandSize 口径一致）。
 */
function remainingTiles(p: PlayerState | undefined): number {
  const hand = tilesOf(p?.hand).length;
  const melds = Array.isArray(p?.melds) ? p.melds.length : 0;
  return hand + melds * 3;
}

function drawTileCentered(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  cx: number,
  cy: number,
  opts: TileOpts,
): void {
  drawTile(ctx, tile, cx - TILE_W / 2, cy - TILE_H / 2, opts);
}

/** 弃牌池第 i 张牌的位置：seat0/2 横向每行 6 张并堆叠行，seat1/3 竖排并向中央堆叠列 */
function poolSlot(g: Geom, seat: number, i: number): Slot {
  const row = Math.floor(i / POOL_PER_ROW);
  const k = i % POOL_PER_ROW;
  if (seat === 0) {
    return { cx: g.poolStartX + k * POOL_GAP + TILE_W / 2, cy: g.pool0Y - row * ROW_STEP + TILE_H / 2, rotated: 0 };
  }
  if (seat === 2) {
    return { cx: g.poolStartX + k * POOL_GAP + TILE_W / 2, cy: g.pool2Y + row * ROW_STEP + TILE_H / 2, rotated: 0 };
  }
  if (seat === 1) {
    return { cx: g.rightPoolCx - row * COL_STEP, cy: g.sidePoolFirstCy + k * POOL_GAP, rotated: 90 };
  }
  return { cx: g.leftPoolCx + row * COL_STEP, cy: g.sidePoolFirstCy + k * POOL_GAP, rotated: 90 };
}

function drawPool(ctx: CanvasRenderingContext2D, g: Geom, seat: number, tiles: Tile[]): Slot[] {
  const slots: Slot[] = [];
  for (let i = 0; i < tiles.length; i++) {
    const slot = poolSlot(g, seat, i);
    slots.push(slot);
    drawTileCentered(ctx, tiles[i], slot.cx, slot.cy, { rotated: slot.rotated });
  }
  return slots;
}

function drawHandRow(
  ctx: CanvasRenderingContext2D,
  tiles: Tile[],
  faceUp: boolean,
  selected: Tile | null,
  startX: number,
  y: number,
): void {
  const selIdx = faceUp && selected ? tiles.indexOf(selected) : -1;
  for (let i = 0; i < tiles.length; i++) {
    drawTile(ctx, tiles[i], startX + i * HAND_GAP, y, {
      faceDown: !faceUp,
      selected: i === selIdx,
    });
  }
}

function drawHandColumn(
  ctx: CanvasRenderingContext2D,
  tiles: Tile[],
  faceUp: boolean,
  selected: Tile | null,
  cx: number,
  H: number,
): void {
  const n = tiles.length;
  if (n === 0) return;
  const total = (n - 1) * HAND_GAP + TILE_W;
  const firstCy = (H - total) / 2 + TILE_W / 2;
  const selIdx = faceUp && selected ? tiles.indexOf(selected) : -1;
  for (let i = 0; i < n; i++) {
    drawTileCentered(ctx, tiles[i], cx, firstCy + i * HAND_GAP, {
      faceDown: !faceUp,
      rotated: 90,
      selected: i === selIdx,
    });
  }
}

function drawMelds(ctx: CanvasRenderingContext2D, melds: unknown, startX: number, y: number): void {
  if (!Array.isArray(melds)) return;
  let x = startX;
  for (const raw of melds as Array<{ type?: string; tiles?: Tile[]; concealed?: boolean }>) {
    const tiles = tilesOf(raw?.tiles);
    const count = raw?.concealed ? 1 : tiles.length;
    if (count <= 0) continue;
    drawMeld(ctx, { type: raw?.type ?? 'pon', tiles, concealed: raw?.concealed }, x, y, 0);
    x += count * (MELD_TILE_W + MELD_GAP) + MELD_SPACING;
  }
}

/** 手牌旁的张数标签（横排）：「N 张」，张数少于 13 用金色 */
function drawCountTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  n: number,
  align: CanvasTextAlign = 'left',
): void {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = n < 13 ? THEME.gold : TEXT;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${n} 张`, x, y);
  ctx.restore();
}

/** 手牌旁的张数标签（竖排）：数字在上、「张」在下，底边贴着 bottomY */
function drawVerticalCountTag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  n: number,
): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 4;
  ctx.fillStyle = n < 13 ? THEME.gold : TEXT;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(String(n), cx, bottomY - 24);
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('张', cx, bottomY - 8);
  ctx.restore();
}

function drawCenterPanel(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  players: PlayerState[],
  g: Geom,
  humanSeat: number,
): void {
  const cx = g.W / 2;
  const cy = g.H / 2 - PANEL_SHIFT;

  // 面板高度自适应：既不能压住上方手牌行，也不能盖住本家手牌与底部提示文字
  const rows0 = Math.max(1, Math.ceil(tilesOf(players[0]?.discarded).length / POOL_PER_ROW));
  const rows2 = Math.max(1, Math.ceil(tilesOf(players[2]?.discarded).length / POOL_PER_ROW));
  const pool0Top = g.pool0Y - (rows0 - 1) * ROW_STEP;
  const pool2Bottom = g.pool2Y + (rows2 - 1) * ROW_STEP + TILE_H;
  const topLimit = Math.max(PANEL_TOP_LIMIT, pool2Bottom + 8);
  const bottomLimit = Math.min(g.H - PANEL_BOTTOM_GAP, pool0Top - 8);
  const panelH = Math.max(72, Math.min(PANEL_H, 2 * Math.min(cy - topLimit, bottomLimit - cy)));

  const x = cx - PANEL_W / 2;
  const y = cy - panelH / 2;

  ctx.save();

  ctx.fillStyle = PANEL_BG;
  roundRect(ctx, x, y, PANEL_W, panelH, 10);
  ctx.fill();
  ctx.strokeStyle = THEME.tableEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, PANEL_W, panelH, 10);
  ctx.stroke();

  // 内容整体等比缩小（空间不足时也不会溢出面板）
  ctx.translate(x, y);
  ctx.scale(Math.min(1, panelH / PANEL_H), Math.min(1, panelH / PANEL_H));

  const remaining = Math.max(0, (state?.wallEnd ?? 0) - (state?.wallIndex ?? 0));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = THEME.gold;
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`余 ${remaining} 张`, PANEL_W / 2, 30);

  // 牌墙缩略图：用小牌背横排，剩余不足 20 张时按实际张数画
  drawWallThumb(ctx, remaining, PANEL_W / 2, 52);

  ctx.fillStyle = TEXT;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(`${windLabel(state?.roundWind)}风 第${state?.roundNumber ?? 1}局`, PANEL_W / 2, 92);

  const chipW = (PANEL_W - 24 - 8) / 2;
  const chipH = 24;
  const turn = typeof state?.turn === 'number' ? state.turn : -1;

  for (let seat = 0; seat < 4; seat++) {
    const p = players[seat];
    if (!p) continue;
    const chipX = 12 + (seat % 2) * (chipW + 8);
    const chipY = 106 + Math.floor(seat / 2) * (chipH + 4);
    const isTurn = seat === turn;

    ctx.save();
    if (isTurn) {
      ctx.shadowColor = THEME.gold;
      ctx.shadowBlur = 8;
    }
    ctx.fillStyle = isTurn ? 'rgba(240, 192, 64, 0.18)' : 'rgba(255, 255, 255, 0.06)';
    roundRect(ctx, chipX, chipY, chipW, chipH, 5);
    ctx.fill();
    ctx.strokeStyle = isTurn ? THEME.gold : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = isTurn ? 2 : 1;
    roundRect(ctx, chipX, chipY, chipW, chipH, 5);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = isTurn ? THEME.gold : TEXT;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(
      `${p.isDealer ? '庄' : ''}${nameOf(p, seat)} ${scoreOf(p)}`,
      chipX + 8,
      chipY + chipH / 2 + 1,
    );

    // 右侧标注「手牌 N / 已打 M」，让四家张数一眼可见
    const disc = tilesOf(p?.discarded).length;
    ctx.textAlign = 'right';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = 'rgba(247, 242, 226, 0.85)';
    ctx.fillText(`手${remainingTiles(p)} 打${disc}`, chipX + chipW - 8, chipY + chipH / 2 + 1);
  }

  // 四家剩余手牌数（手牌 + 副露）：座次相对本家排列
  const countChipH = 22;
  const countGap = 6;
  const countChipW = (PANEL_W - 24 - countGap * 3) / 4;
  for (let i = 0; i < 4; i++) {
    const seat = (humanSeat + i) % 4;
    const n = remainingTiles(players[seat]);
    const chipX = 12 + i * (countChipW + countGap);
    const chipY = 166;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    roundRect(ctx, chipX, chipY, countChipW, countChipH, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    roundRect(ctx, chipX, chipY, countChipW, countChipH, 5);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = n < 13 ? THEME.gold : TEXT;
    ctx.fillText(`${SEAT_LABELS[i]} ${n} 张`, chipX + countChipW / 2, chipY + countChipH / 2 + 1);
  }

  ctx.restore();
}

/**
 * 牌墙缩略图：在中央面板里用一排小牌背表达「牌墙还有多厚」。
 * 真实余牌数由上方的大号数字表达，缩略图最多画 20 张（2 行 × 10 张），
 * 剩余不足 20 张时按实际张数画，少画而不是画满再涂掉。
 */
function drawWallThumb(ctx: CanvasRenderingContext2D, remaining: number, cx: number, topY: number): void {
  const tw = TILE_W * WALL_TILE_SCALE;
  const th = TILE_H * WALL_TILE_SCALE;
  const gap = 1;
  const shown = Math.min(remaining, WALL_PER_ROW * WALL_MAX_ROWS);
  if (shown <= 0) return;

  const rows = Math.ceil(shown / WALL_PER_ROW);
  const rowWidth = WALL_PER_ROW * tw + (WALL_PER_ROW - 1) * gap;
  const startX = cx - rowWidth / 2;

  for (let i = 0; i < shown; i++) {
    const row = Math.floor(i / WALL_PER_ROW);
    const k = i % WALL_PER_ROW;
    const x = startX + k * (tw + gap);
    const y = topY + row * (th + gap);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(WALL_TILE_SCALE, WALL_TILE_SCALE);
    // 牌背：暗红底 + 金色描边
    ctx.fillStyle = THEME.tileBack;
    ctx.fillRect(0, 0, TILE_W, TILE_H);
    ctx.strokeStyle = 'rgba(201, 162, 39, 0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, TILE_W - 2, TILE_H - 2);
    ctx.restore();
  }
}

function drawScoreList(
  ctx: CanvasRenderingContext2D,
  players: PlayerState[],
  x: number,
  bottomY: number,
): void {
  const rows = Math.min(4, players.length);
  if (rows <= 0) return;
  const lineH = 22;
  const boxW = 150;
  const top = bottomY - rows * lineH;

  ctx.save();
  ctx.fillStyle = 'rgba(4, 16, 13, 0.6)';
  roundRect(ctx, x - 8, top - 8, boxW, rows * lineH + 16, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 162, 39, 0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, x - 8, top - 8, boxW, rows * lineH + 16, 8);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = `bold 14px ${FONT}`;
  for (let i = 0; i < rows; i++) {
    const p = players[i];
    const ty = top + i * lineH + lineH / 2;
    const score = scoreOf(p);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEXT;
    ctx.fillText(`${p?.isDealer ? '庄' : ''}${nameOf(p, i)}`, x, ty);
    ctx.textAlign = 'right';
    ctx.fillStyle = scoreColor(score);
    ctx.fillText(String(score), x + boxW - 24, ty);
  }
  ctx.restore();
}

function drawMessage(ctx: CanvasRenderingContext2D, message: string, cx: number, cy: number): void {
  if (!message) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 16px ${FONT}`;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 4;
  ctx.fillStyle = THEME.gold;
  ctx.fillText(message, cx, cy);
  ctx.restore();
}

/** 金色圆角描边框：标记最近打出的牌 */
function strokeHighlight(ctx: CanvasRenderingContext2D, slot: Slot): void {
  const w = slot.rotated === 90 ? TILE_H : TILE_W;
  const h = slot.rotated === 90 ? TILE_W : TILE_H;
  ctx.save();
  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 3;
  ctx.shadowColor = THEME.gold;
  ctx.shadowBlur = 10;
  roundRect(ctx, slot.cx - w / 2 - 2, slot.cy - h / 2 - 2, w + 4, h + 4, 6);
  ctx.stroke();
  ctx.restore();
}

export function drawTable(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  state: GameState,
  ui: TableUi,
): void {
  const cw = Math.max(1, canvasW);
  const ch = Math.max(1, canvasH);

  drawTableBackground(ctx, cw, ch);

  const scale = cw / BASE_W;
  const g = makeGeom(BASE_W, Math.max(1, ch / scale));

  const players = Array.isArray(state?.players) ? state.players : [];
  const humanSeat = typeof ui?.humanSeat === 'number' ? ui.humanSeat : 0;
  const selected = ui?.selectedTile ?? null;
  const lastDiscard = ui?.lastDiscard ?? null;
  const message = typeof ui?.message === 'string' ? ui.message : '';

  ctx.save();
  ctx.scale(scale, scale);

  const poolSlots: Array<Slot[] | undefined> = [];

  for (let seat = 0; seat < 4; seat++) {
    const p = players[seat];
    const hand = tilesOf(p?.hand);
    const faceUp = seat === humanSeat;
    const rest = remainingTiles(p);

    if (seat === 0) {
      const startX = handRowStartX(g.W, hand.length);
      // 手牌区交给 hand.ts 时，本家手牌行与副露都不在这里画，避免两套布局叠在一起
      if (!ui?.skipHumanHand) {
        drawMelds(ctx, p?.melds, startX, g.meldY);
        drawHandRow(ctx, hand, faceUp, selected, startX, g.handY);
      }
      // 张数标在本家手牌行右侧（取两种布局里更靠右的右端，保证不压住牌面）
      if (hand.length > 0) {
        const endX = Math.max(
          handRowEndX(g.W, hand.length),
          humanHandEndX(g.W, hand.length, handTsGap(cw)),
        );
        drawCountTag(ctx, endX + 12, g.handY + TILE_H / 2, rest, 'left');
      }
    } else if (seat === 2) {
      drawHandRow(ctx, hand, faceUp, null, handRowStartX(g.W, hand.length), g.topHandY);
      // 对家（上方横排）手牌行右侧标张数
      if (hand.length > 0) {
        drawCountTag(ctx, handRowEndX(g.W, hand.length) + 12, g.topHandY + TILE_H / 2, rest, 'left');
      }
    } else if (seat === 1) {
      drawHandColumn(ctx, hand, faceUp, null, g.rightHandCx, g.H);
      // 下家（右侧竖排）手牌列上方竖排标张数
      if (hand.length > 0) {
        drawVerticalCountTag(ctx, g.rightHandCx, handColumnTopY(g.H, hand.length) - 6, rest);
      }
    } else {
      drawHandColumn(ctx, hand, faceUp, null, g.leftHandCx, g.H);
      // 上家（左侧竖排）手牌列上方竖排标张数
      if (hand.length > 0) {
        drawVerticalCountTag(ctx, g.leftHandCx, handColumnTopY(g.H, hand.length) - 6, rest);
      }
    }

    poolSlots[seat] = drawPool(ctx, g, seat, tilesOf(p?.discarded));
  }

  drawCenterPanel(ctx, state, players, g, humanSeat);
  drawScoreList(ctx, players, 24, g.H - 20);
  drawMessage(ctx, message, g.W / 2, g.H - 20);

  if (lastDiscard) {
    const pool = tilesOf(players[lastDiscard.from]?.discarded);
    const idx = pool.lastIndexOf(lastDiscard.tile);
    const slot = poolSlots[lastDiscard.from]?.[idx];
    if (slot) strokeHighlight(ctx, slot);
  }

  ctx.restore();
}
