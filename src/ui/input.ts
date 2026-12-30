/**
 * 交互层：把鼠标点击 / 键盘输入翻译成语义事件。
 *
 * - 鼠标：点击手牌 → `onTileClick(index)`（第一次选中、再点同一张取消选中由调用方实现）。
 * - 键盘：`空格` = 确认（有选中牌时 = 打出选中牌）、`1`/`2`/`3` = 选操作条选项、`Esc` = 取消选择。
 *
 * 命中测试直接复用 `src/render/hand.ts` 的 `layoutHand()`，
 * 保证「点到的位置」和「画出来的牌」永远是同一套坐标。
 */
import type { GameState } from '../game/state';
import type { Tile } from '../tiles/tiles';
import { canvasCssSize, displayHandCount, layoutHand, type HandUi, type TileRect } from '../render/hand';

export type { HandUi } from '../render/hand';

export interface InputHandlers {
  /** 点击手牌：第一次选中，再点同一张取消选中（index 始终是 `p.hand` 的下标） */
  onTileClick(tileIndex: number): void;
  /** 确认打出（空格且已选中手牌时触发；index 始终是 `p.hand` 的下标） */
  onDiscard(index: number): void;
  /** 选择操作条选项（吃/碰/杠/胡/过），键盘 1/2/3 或点击按钮 */
  onOption(index: number): void;
  /** Esc：取消选择 */
  onCancel(): void;
  /** 空格：确认（当前没有选中牌时的兜底确认） */
  onConfirm(): void;
}

const OPTION_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export class InputController {
  private readonly canvas: HTMLCanvasElement;
  private hand: HandUi;
  private readonly handlers: InputHandlers;
  private state: GameState | null = null;
  private rects: TileRect[] = [];
  private destroyed = false;

  private readonly onCanvasClick: (e: MouseEvent) => void;
  private readonly onCanvasPointerDown: (e: PointerEvent) => void;
  private readonly onWindowKeyDown: (e: KeyboardEvent) => void;

  /** 最近一次 pointerdown 处理的时刻（用于抑制紧随其后的 click 重复触发） */
  private lastPointerAt = 0;

  /**
   * @param canvas  画布（用于命中测试与事件源）
   * @param hand    手牌交互状态（与渲染层共享同一个对象，选中下标写在 `selectedIndex` 上）
   * @param handlers 语义回调
   * @param state   当前对局状态（可选，用于算出本家手牌张数；也可用 `hand.handCount` 代替）
   */
  constructor(
    canvas: HTMLCanvasElement,
    hand: HandUi,
    handlers: InputHandlers,
    state?: GameState,
  ) {
    this.canvas = canvas;
    this.hand = hand;
    this.handlers = handlers;
    this.state = state ?? null;

    this.onCanvasClick = (e: MouseEvent) => {
      // pointerdown 已经处理过这次点击（移动端会同时触发 pointerdown + click），跳过避免重复
      if (Date.now() - this.lastPointerAt < 700) return;
      const idx = this.hitTestAt(e.clientX, e.clientY);
      if (idx >= 0) this.handlers.onTileClick(idx);
    };

    // 指针按下即响应（鼠标 / 触摸 / 触控笔统一）：移动端没有 300ms 点击延迟
    this.onCanvasPointerDown = (e: PointerEvent) => {
      // 只处理主键按下；避免右键/多指同时触发
      if (e.button !== undefined && e.button !== 0) return;
      if (e.isPrimary === false) return;
      const idx = this.hitTestAt(e.clientX, e.clientY);
      if (idx >= 0) {
        e.preventDefault();
        this.lastPointerAt = Date.now();
        this.handlers.onTileClick(idx);
      }
    };

    this.onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = (target.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable) return;
      }
      const key = e.key;
      if (key === ' ' || key === 'Spacebar' || key === 'Space') {
        e.preventDefault();
        this.confirm();
        return;
      }
      if (key === 'Escape' || key === 'Esc') {
        e.preventDefault();
        this.handlers.onCancel();
        return;
      }
      const opt = OPTION_KEYS.indexOf(key);
      if (opt >= 0) {
        e.preventDefault();
        this.handlers.onOption(opt);
        return;
      }
    };

    if (typeof canvas?.addEventListener === 'function') {
      canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
      canvas.addEventListener('click', this.onCanvasClick);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onWindowKeyDown);
    }

    this.layout();
  }

  /** 更新对局状态（手牌张数变化后调用） */
  setState(state: GameState): void {
    this.state = state ?? null;
    this.layout();
  }

  /** 更新手牌交互状态（选中下标变化后调用） */
  setHand(hand: HandUi): void {
    this.hand = hand;
    this.layout();
  }

  /** 重新计算命中区域（牌位置） */
  layout(): void {
    const { w, h } = canvasCssSize(this.canvas);
    // 与绘制用的是同一份几何：layoutHand 内部按 hand + drawnTile 拆分手牌行与摸牌
    this.rects = layoutHand(this.hand, this.handCount(), w, h, this.handTiles());
  }

  /**
   * 坐标 → 手牌在 `p.hand` 里的下标，未命中返回 -1。
   * 坐标为画布内的 CSS 像素坐标（与 `getBoundingClientRect` 相对）。
   *
   * 注意：摸牌被单独显示在手牌行右侧后，显示序号与 `p.hand` 下标不再一一对应，
   * 所以这里回传的是 `TileRect.handIndex`（`p.hand` 的真实下标）。
   */
  hitTest(x: number, y: number): number {
    if (this.rects.length === 0) this.layout();
    // 倒序遍历：抬起的牌（选中的牌）与单独显示的摸牌优先命中
    for (let i = this.rects.length - 1; i >= 0; i--) {
      const r = this.rects[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.handIndex;
    }
    return -1;
  }

  /** 空格：确认（选中牌则打出，否则走通用确认） */
  confirm(): void {
    const sel = this.hand?.selectedIndex;
    if (typeof sel === 'number' && sel >= 0) this.handlers.onDiscard(sel);
    else this.handlers.onConfirm();
  }

  /** 解绑所有监听器 */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (typeof this.canvas?.removeEventListener === 'function') {
      this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
      this.canvas.removeEventListener('click', this.onCanvasClick);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onWindowKeyDown);
    }
  }

  /** 本家手牌数组（`p.hand`） */
  private handTiles(): Tile[] {
    const seat = typeof this.hand?.humanSeat === 'number' ? this.hand.humanSeat : 0;
    const players = Array.isArray(this.state?.players) ? this.state.players : [];
    const p = players[seat] ?? players[0];
    return Array.isArray(p?.hand) ? p.hand : [];
  }

  /** 本家手牌张数（刚摸到的那张单独显示，所以手牌行要少一张） */
  private handCount(): number {
    if (typeof this.hand?.handCount === 'number' && Number.isFinite(this.hand.handCount)) {
      return Math.max(0, Math.trunc(this.hand.handCount));
    }
    return displayHandCount(this.handTiles(), this.hand?.drawnTile);
  }

  /** 鼠标事件坐标 → 画布内 CSS 像素坐标 */
  private hitTestAt(clientX: number, clientY: number): number {
    let left = 0;
    let top = 0;
    try {
      const rect = typeof this.canvas.getBoundingClientRect === 'function'
        ? this.canvas.getBoundingClientRect()
        : null;
      if (rect) {
        left = rect.left;
        top = rect.top;
      } else {
        left = this.canvas.offsetLeft ?? 0;
        top = this.canvas.offsetTop ?? 0;
      }
    } catch {
      left = 0;
      top = 0;
    }
    return this.hitTest(clientX - left, clientY - top);
  }
}
