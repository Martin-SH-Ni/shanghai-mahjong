import type { GameState } from '../game/state';
import { drawTable, type TableUi } from './table';
import { drawHand, type HandUi } from './hand';

export { drawTable } from './table';
export type { TableUi } from './table';
export { drawHand, layoutHand, handMetrics, canvasCssSize } from './hand';
export type { HandUi, TileRect, HandMetrics } from './hand';

const BASE_W = 1280;
const BASE_H = 800;

function readDpr(): number {
  const d = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
  return typeof d === 'number' && Number.isFinite(d) && d > 0 ? d : 1;
}

/**
 * 取 canvas 的 CSS 尺寸。
 * 没有 CSS 尺寸（布局尺寸完全由 width/height 属性决定）时把尺寸锁进 style，
 * 否则 canvas.width = cssW * dpr 会让布局尺寸跟着放大，resize 时反复滚雪球。
 */
function measureCanvas(
  canvas: HTMLCanvasElement,
  fallbackW: number,
  fallbackH: number,
): { w: number; h: number } {
  const attrW = canvas.width;
  const attrH = canvas.height;
  const rect = typeof canvas.getBoundingClientRect === 'function' ? canvas.getBoundingClientRect() : null;
  let w = rect ? rect.width : canvas.clientWidth;
  let h = rect ? rect.height : canvas.clientHeight;

  const unstyled =
    canvas.style.width === '' &&
    canvas.style.height === '' &&
    Math.abs(w - attrW) < 1 &&
    Math.abs(h - attrH) < 1;
  if (unstyled) {
    canvas.style.width = `${attrW}px`;
    canvas.style.height = `${attrH}px`;
    w = attrW;
    h = attrH;
  }

  if (!(w > 0)) w = fallbackW;
  if (!(h > 0)) h = fallbackH;
  return { w, h };
}

export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private cssW = BASE_W;
  private cssH = BASE_H;
  private dpr = 1;
  private lastState: GameState | null = null;
  private lastUi: TableUi | null = null;
  private lastHand: HandUi | null = null;
  private readonly handleResize: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Renderer: 无法获取 Canvas 2D 上下文');
    this.ctx = ctx;

    this.resize();

    this.handleResize = () => {
      this.resize();
      if (this.lastState && this.lastUi) this.render(this.lastState, this.lastUi, this.lastHand ?? undefined);
    };
    if (typeof window !== 'undefined') window.addEventListener('resize', this.handleResize);
  }

  /**
   * 绘制一帧：牌桌（table.ts）+ 可选的手牌区（hand.ts）。
   * @param state 当前对局状态
   * @param ui    牌桌交互状态
   * @param hand  手牌区交互状态（缺省则只画牌桌）
   */
  render(state: GameState, ui: TableUi, hand?: HandUi): void {
    this.lastState = state;
    this.lastUi = ui;
    this.lastHand = hand ?? null;
    this.sync();

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssW, this.cssH);
    drawTable(ctx, this.cssW, this.cssH, state, ui);
    if (hand) drawHand(ctx, state, hand);
  }

  /** 尺寸或 devicePixelRatio 变化时重设画布（resize 事件之外的兜底） */
  private sync(): void {
    const dpr = readDpr();
    const rect = typeof this.canvas.getBoundingClientRect === 'function' ? this.canvas.getBoundingClientRect() : null;
    const w = rect && rect.width > 0 ? rect.width : this.cssW;
    const h = rect && rect.height > 0 ? rect.height : this.cssH;
    if (Math.abs(w - this.cssW) > 0.5 || Math.abs(h - this.cssH) > 0.5 || dpr !== this.dpr) {
      this.resize();
    }
  }

  private resize(): void {
    const dpr = readDpr();
    const { w, h } = measureCanvas(this.canvas, this.cssW, this.cssH);
    this.cssW = w;
    this.cssH = h;
    this.dpr = dpr;

    const targetW = Math.max(1, Math.round(w * dpr));
    const targetH = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== targetW) this.canvas.width = targetW;
    if (this.canvas.height !== targetH) this.canvas.height = targetH;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  dispose(): void {
    if (typeof window !== 'undefined') window.removeEventListener('resize', this.handleResize);
    this.lastState = null;
    this.lastUi = null;
    this.lastHand = null;
  }
}
