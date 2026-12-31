/**
 * DOM 版 HUD：顶部状态栏、底部提示、吃碰杠胡操作条、结算面板、短暂提示（toast）。
 *
 * 全部用原生 DOM 元素实现（不往 canvas 上画文字），样式内联在本文件里并以
 * `<style>` 注入（不新建 .css 文件）。覆盖层默认 `pointer-events: none`，
 * 只有按钮与结算面板会接收鼠标事件，不影响 canvas 的点击。
 *
 * 提示分两条独立通道：
 * - `setHint`：写底部提示区，长期显示「当前该做什么」等关键信息。
 * - `showToast`：右上角短暂浮现一条反馈（如「音效已关」），到期自动消失，
 *   不会覆盖 `setHint` 的内容。
 */
import type { HudOption, HudResultRow, HudStatus } from './types';

export type { HudOption, HudResultRow, HudStatus } from './types';

const STYLE_ID = 'mh-hud-style';

/** toast 默认显示时长（毫秒） */
const TOAST_DEFAULT_MS = 1600;

const CSS = `
.mh-hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 10;
  font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  color: #f7f2e2;
  user-select: none;
  -webkit-user-select: none;
}
.mh-top {
  position: absolute;
  top: 6px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  font-size: 13px;
  white-space: nowrap;
  background: rgba(4, 16, 13, 0.74);
  border: 1px solid rgba(201, 162, 39, 0.55);
  border-radius: 8px;
}
.mh-chip {
  padding: 2px 7px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.06);
}
.mh-chip b { color: #f0c040; }
.mh-turn { color: #f0c040; }
.mh-turn b { color: #ffe9a8; }
.mh-up { color: #7fe0a0; }
.mh-down { color: #f08a8a; }
.mh-flat { color: #f7f2e2; }
.mh-hint {
  position: absolute;
  left: 50%;
  bottom: 10px;
  transform: translateX(-50%);
  max-width: 80%;
  padding: 3px 14px;
  font-size: 13px;
  color: #f0c040;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: #04100C;
  border: 1px solid rgba(201, 162, 39, 0.38);
  border-radius: 6px;
  box-shadow: 0 0 0 3px #04100C;
}
.mh-toast {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 30;
  max-width: 46%;
  padding: 6px 14px;
  font-size: 13px;
  line-height: 1.4;
  color: #f7f2e2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: rgba(4, 16, 13, 0.86);
  border: 1px solid rgba(201, 162, 39, 0.5);
  border-radius: 8px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
  pointer-events: none;
  display: none;
  opacity: 0;
  transition: opacity 160ms ease;
}
.mh-toast.mh-show {
  display: block;
  opacity: 1;
}
.mh-opts {
  position: absolute;
  left: 50%;
  bottom: 212px;
  transform: translateX(-50%);
  display: none;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  background: rgba(10, 26, 22, 0.94);
  border: 1.5px solid #f0c040;
  border-radius: 10px;
  box-shadow: 0 0 0 2px rgba(240, 192, 64, 0.55), 0 6px 22px rgba(0, 0, 0, 0.65);
}
.mh-opts.mh-show { display: flex; }
.mh-opt {
  pointer-events: auto;
  cursor: pointer;
  min-width: 74px;
  padding: 10px 18px;
  font-size: 20px;
  font-weight: 700;
  font-family: inherit;
  color: #f7f2e2;
  background: rgba(4, 16, 13, 0.9);
  border: 1px solid #f0c040;
  border-radius: 8px;
  transition: transform .08s ease, background .12s ease;
}
.mh-opt:hover { background: rgba(240, 192, 64, 0.35); transform: translateY(-1px); }
@keyframes mh-hu-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(240, 192, 64, 0.85); }
  50% { box-shadow: 0 0 0 8px rgba(240, 192, 64, 0); }
}
.mh-opt.mh-kind-hu {
  background: #f0c040;
  color: #0d2b23;
  border-color: #fff2c0;
  font-size: 22px;
  animation: mh-hu-pulse 1.1s ease-out infinite;
}
.mh-opt.mh-kind-pass {
  background: rgba(255, 255, 255, 0.08);
  color: #d8d8d8;
  border-color: rgba(255, 255, 255, 0.35);
}
.mh-opt .mh-key {
  display: inline-block;
  min-width: 13px;
  margin-right: 5px;
  padding: 0 3px;
  font-size: 13px;
  text-align: center;
  color: #0d2b23;
  background: #f0c040;
  border-radius: 3px;
}
.mh-opt.mh-kind-knock {
  background: #7fe0a0;
  color: #06321c;
  border-color: #d9ffe8;
  font-weight: 700;
}
.mh-opt.mh-kind-knock:hover { background: rgba(127, 224, 160, 0.24); }
.mh-mask {
  position: absolute;
  inset: 0;
  display: none;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  background: rgba(0, 0, 0, 0.58);
}
.mh-mask.mh-show { display: flex; }
.mh-panel {
  min-width: 320px;
  max-width: 78%;
  padding: 16px 20px 18px;
  background: #0d2b23;
  border: 1px solid #c9a227;
  border-radius: 10px;
  box-shadow: 0 10px 34px rgba(0, 0, 0, 0.65);
}
.mh-panel h2 {
  margin: 0 0 10px;
  font-size: 18px;
  text-align: center;
  color: #f0c040;
}
.mh-panel table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
.mh-panel th, .mh-panel td {
  padding: 4px 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
  text-align: left;
}
.mh-panel th.mh-num, .mh-panel td.mh-num { text-align: right; }
.mh-panel tfoot td { border-bottom: none; font-weight: bold; color: #f0c040; }
.mh-sub {
  margin: 12px 0 4px;
  font-size: 13px;
  color: #c9a227;
}
.mh-delta {
  display: flex;
  justify-content: space-between;
  padding: 2px 4px;
  font-size: 13px;
}
.mh-next {
  margin-top: 14px;
  width: 100%;
  padding: 8px;
  font-size: 15px;
  font-family: inherit;
  color: #0d2b23;
  background: #f0c040;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}
.mh-next:hover { background: #ffd76a; }
`;

function ensureStyle(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  const head = document.head || document.getElementsByTagName('head')[0];
  if (head) head.appendChild(style);
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export class Hud {
  private readonly root: HTMLElement;
  private layer: HTMLDivElement | null = null;
  private topBar: HTMLDivElement | null = null;
  private hintBar: HTMLDivElement | null = null;
  private optionBar: HTMLDivElement | null = null;
  /** 右上角短暂提示容器 */
  private toast: HTMLDivElement | null = null;
  /** toast 自动隐藏的定时器 */
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  /** 结算面板里的统计摘要行 */
  private statsLine: HTMLDivElement | null = null;
  private mask: HTMLDivElement | null = null;
  private panel: HTMLDivElement | null = null;

  private optionCbs: Array<(i: number) => void> = [];
  private nextCbs: Array<() => void> = [];
  private names: string[] = [];

  constructor(root: HTMLElement) {
    this.root = root;
    if (typeof document === 'undefined' || !root) return;
    ensureStyle();

    // 让覆盖层相对 root 定位
    if (!root.style || root.style.position === '' || root.style.position === 'static') {
      root.style.position = 'relative';
    }

    const layer = el('div', 'mh-hud');
    layer.style.position = 'absolute';
    layer.style.inset = '0';

    // 顶部状态栏
    const top = el('div', 'mh-top');
    top.style.position = 'absolute';
    top.style.top = '6px';
    top.style.left = '50%';
    top.style.transform = 'translateX(-50%)';

    // 底部提示
    const hint = el('div', 'mh-hint');
    hint.style.position = 'absolute';
    hint.style.bottom = '10px';
    hint.style.left = '50%';
    hint.style.transform = 'translateX(-50%)';
    hint.style.background = '#04100C';

    // 操作条（吃/碰/杠/胡/过）
    const opts = el('div', 'mh-opts');
    opts.style.position = 'absolute';
    opts.style.left = '50%';
    opts.style.bottom = '212px';
    opts.style.transform = 'translateX(-50%)';

    // 结算面板（遮罩 + 面板）
    const mask = el('div', 'mh-mask');
    mask.style.position = 'absolute';
    mask.style.inset = '0';
    const panel = el('div', 'mh-panel');
    mask.appendChild(panel);

    // 统计摘要（显示在顶部状态栏下方）
    const statsLine = el('div', 'mh-stats');
    statsLine.style.position = 'absolute';
    statsLine.style.top = '40px';
    statsLine.style.left = '50%';
    statsLine.style.transform = 'translateX(-50%)';
    statsLine.style.padding = '2px 10px';
    statsLine.style.fontSize = '12px';
    statsLine.style.color = '#c9a227';
    statsLine.style.whiteSpace = 'nowrap';
    statsLine.style.background = 'rgba(4, 16, 13, 0.7)';
    statsLine.style.border = '1px solid rgba(201, 162, 39, 0.4)';
    statsLine.style.borderRadius = '6px';
    statsLine.style.display = 'none';

    // 短暂提示（toast）：右上角，不覆盖底部提示区，也不挡手牌与操作按钮
    const toast = el('div', 'mh-toast');
    toast.style.position = 'absolute';
    toast.style.top = '8px';
    toast.style.right = '8px';
    toast.style.zIndex = '30';
    toast.style.pointerEvents = 'none';

    layer.appendChild(top);
    layer.appendChild(statsLine);
    layer.appendChild(opts);
    layer.appendChild(hint);
    layer.appendChild(mask);
    root.appendChild(layer);

    // toast 直接挂在 HUD 根节点上：z-index 高于设置/说明等覆盖层，
    // 保证设置面板打开时也能看清「音效已关」这类反馈。
    root.appendChild(toast);

    this.layer = layer;
    this.topBar = top;
    this.hintBar = hint;
    this.optionBar = opts;
    this.statsLine = statsLine;
    this.mask = mask;
    this.panel = panel;
    this.toast = toast;
  }

  /** 更新顶部状态栏：当前回合玩家 / 四家分数与番数 / 剩余牌墙 / 圈风 */
  setStatus(info: HudStatus): void {
    if (!this.topBar) return;
    const scores = Array.isArray(info?.scores) ? info.scores : [];
    const fans = Array.isArray(info?.fan) ? info.fan : [];
    const names = Array.isArray(info?.names) ? info.names.slice() : [];
    this.names = names;

    const bar = this.topBar;
    bar.textContent = '';

    bar.appendChild(this.chip('当前', String(info?.turn ?? '—'), 'mh-turn'));
    bar.appendChild(this.chip('圈风', String(info?.roundWind ?? '东')));
    bar.appendChild(this.chip('余牌', `${Math.max(0, Math.trunc(Number(info?.wallLeft ?? 0)))} 张`));
    if (typeof info?.round === 'number') {
      bar.appendChild(this.chip('局数', `第 ${info.round} 局`));
    }

    for (let seat = 0; seat < 4; seat++) {
      const name = names[seat] && names[seat].trim() ? names[seat] : `${seat}号位`;
      const score = Math.trunc(Number(scores[seat] ?? 0));
      const fan = Math.trunc(Number(fans[seat] ?? 0));
      const chip = el('span', 'mh-chip');
      chip.appendChild(document.createTextNode(`${name} `));
      const b = el('b', undefined, String(score));
      chip.appendChild(b);
      chip.appendChild(document.createTextNode(` · ${fan}番`));
      bar.appendChild(chip);
    }
  }

  /** 更新底部提示（当前该做什么） */
  setHint(text: string): void {
    if (!this.hintBar) return;
    this.hintBar.textContent = typeof text === 'string' ? text : '';
    this.hintBar.style.display = text ? 'block' : 'none';
  }

  /**
   * 短暂提示（toast）：在右上角弹出一条反馈，到期自动隐藏。
   *
   * 与 `setHint` 是两条独立通道：**不会覆盖底部提示区**的内容，
   * 所以切换设置（音效 / 动画 / 规则档）时用它来提示，既不丢失
   * 「已听牌…可以敲」这类关键提示，也不会挡住手牌和操作按钮。
   *
   * @param text 提示文字（空字符串等于立即收起 toast）
   * @param ms   显示时长，默认 1600 毫秒
   */
  showToast(text: string, ms?: number): void {
    const toast = this.toast;
    if (!toast) return; // 没有可见容器（例如非浏览器环境）时静默忽略

    const msg = typeof text === 'string' ? text : '';

    // 新的 toast 会顶掉上一个未结束的提示
    this.clearToastTimer();

    toast.textContent = msg;

    if (!msg) {
      toast.classList.remove('mh-show');
      return;
    }

    toast.classList.add('mh-show');

    const duration =
      typeof ms === 'number' && Number.isFinite(ms) && ms > 0 ? Math.trunc(ms) : TOAST_DEFAULT_MS;
    this.toastTimer = setTimeout(() => {
      this.toastTimer = null;
      const node = this.toast;
      if (node) node.classList.remove('mh-show');
    }, duration);
  }

  /** 清掉 toast 的自动隐藏定时器 */
  private clearToastTimer(): void {
    if (this.toastTimer === null) return;
    clearTimeout(this.toastTimer);
    this.toastTimer = null;
  }

  /** 更新统计摘要行（空字符串则隐藏） */
  setStatsLine(text: string): void {
    if (!this.statsLine) return;
    this.statsLine.textContent = typeof text === 'string' ? text : '';
    this.statsLine.style.display = text ? 'block' : 'none';
  }

  /** 显示操作条（吃/碰/杠/胡/过），支持多选吃（调用方传多个「吃 1」「吃 2」选项） */
  showOptions(options: HudOption[]): void {
    const bar = this.optionBar;
    if (!bar) return;
    bar.textContent = '';
    const list = Array.isArray(options) ? options : [];
    if (list.length === 0) {
      bar.classList.remove('mh-show');
      return;
    }
    list.forEach((opt, i) => {
      const btn = el('button', 'mh-opt mh-kind-' + String(opt?.kind ?? ''));
      btn.type = 'button';
      if (i < 9) {
        const key = el('span', 'mh-key', String(i + 1));
        btn.appendChild(key);
      }
      btn.appendChild(document.createTextNode(String(opt?.label ?? '')));
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.fireOption(i);
      });
      bar.appendChild(btn);
    });
    bar.classList.add('mh-show');
  }

  /** 隐藏操作条 */
  hideOptions(): void {
    if (!this.optionBar) return;
    this.optionBar.classList.remove('mh-show');
    this.optionBar.textContent = '';
  }

  /**
   * 显示结算面板：番型名 + 番数 + 合计，下面是得分明细和「下一局」按钮。
   * @param rows   番型明细
   * @param deltas 四家分数变化（按座位顺序）
   */
  showResult(rows: HudResultRow[], deltas: number[], title?: string): void {
    const panel = this.panel;
    if (!panel) return;
    panel.textContent = '';

    const list = Array.isArray(rows) ? rows : [];
    const heading = title ?? (list.length > 0 ? '和牌结算' : '本局结算');
    panel.appendChild(el('h2', undefined, heading));

    if (list.length > 0) {
      const table = el('table');
      const thead = el('thead');
      const hr = el('tr');
      hr.appendChild(el('th', undefined, '番型'));
      hr.appendChild(el('th', 'mh-num', '番数'));
      thead.appendChild(hr);
      table.appendChild(thead);

      const tbody = el('tbody');
      let total = 0;
      for (const row of list) {
        const fan = Math.trunc(Number(row?.fan ?? 0));
        total += fan;
        const tr = el('tr');
        tr.appendChild(el('td', undefined, String(row?.name ?? '')));
        tr.appendChild(el('td', 'mh-num', String(fan)));
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);

      const tfoot = el('tfoot');
      const fr = el('tr');
      fr.appendChild(el('td', undefined, '合计'));
      fr.appendChild(el('td', 'mh-num', String(total)));
      tfoot.appendChild(fr);
      table.appendChild(tfoot);
      panel.appendChild(table);
    }

    panel.appendChild(el('div', 'mh-sub', '得分明细'));
    const deltaList = Array.isArray(deltas) ? deltas : [];
    for (let seat = 0; seat < deltaList.length; seat++) {
      const name = this.names[seat] && this.names[seat].trim() ? this.names[seat] : `${seat}号位`;
      const d = Math.trunc(Number(deltaList[seat] ?? 0));
      const row = el('div', 'mh-delta');
      row.appendChild(el('span', undefined, name));
      row.appendChild(el('span', d > 0 ? 'mh-up' : d < 0 ? 'mh-down' : 'mh-flat', d > 0 ? `+${d}` : String(d)));
      panel.appendChild(row);
    }

    const next = el('button', 'mh-next', '下一局');
    next.type = 'button';
    next.addEventListener('click', (e) => {
      e.preventDefault();
      this.fireNext();
    });
    panel.appendChild(next);

    this.mask?.classList.add('mh-show');
  }

  /** 隐藏结算面板 */
  hideResult(): void {
    if (!this.mask) return;
    this.mask.classList.remove('mh-show');
    if (this.panel) this.panel.textContent = '';
  }

  /** 注册操作条点击回调（可注册多个） */
  onOption(cb: (i: number) => void): void {
    if (typeof cb === 'function') this.optionCbs.push(cb);
  }

  /** 注册「下一局」回调（可注册多个） */
  onNext(cb: () => void): void {
    if (typeof cb === 'function') this.nextCbs.push(cb);
  }

  /** 移除 DOM 覆盖层 */
  destroy(): void {
    this.optionCbs = [];
    this.nextCbs = [];
    this.clearToastTimer();
    if (this.layer && this.layer.parentNode) this.layer.parentNode.removeChild(this.layer);
    if (this.toast && this.toast.parentNode) this.toast.parentNode.removeChild(this.toast);
    this.layer = null;
    this.topBar = null;
    this.hintBar = null;
    this.optionBar = null;
    this.mask = null;
    this.panel = null;
    this.toast = null;
  }

  private chip(label: string, value: string, extra?: string): HTMLSpanElement {
    const chip = el('span', extra ? `mh-chip ${extra}` : 'mh-chip');
    chip.appendChild(document.createTextNode(`${label} `));
    chip.appendChild(el('b', undefined, value));
    return chip;
  }

  private fireOption(i: number): void {
    for (const cb of this.optionCbs) cb(i);
  }

  private fireNext(): void {
    for (const cb of this.nextCbs) cb();
  }
}
