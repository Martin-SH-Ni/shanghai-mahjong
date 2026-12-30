/**
 * 设置面板：规则档切换 + 音效开关 + 动画开关。
 *
 * - 用 DOM 覆盖层实现，和 `src/ui/hud.ts` 同一套思路（样式内联注入 `<style>`）。
 * - 设置持久化到 localStorage（键名 `shmj_settings_v1`），读不到就用默认值。
 * - 规则档用 `src/rules/ruleset.ts` 的 `RULE_PRESETS`（宽松档 / 默认档 / 严档）。
 */
import { RULE_PRESETS, type RuleSet } from '../rules/ruleset';

const STYLE_ID = 'mh-settings-style';
const STORE_KEY = 'shmj_settings_v1';

export interface Settings {
  /** 规则档 id，对应 RULE_PRESETS 里的 id */
  rulesId: string;
  /** 音效开关 */
  soundOn: boolean;
  /** 敲牌立牌动画开关 */
  animOn: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  rulesId: 'default',
  soundOn: true,
  animOn: true,
};

/** 按 id 找规则档；找不到返回 null */
export function findPreset(id: string): RuleSet | null {
  for (const r of RULE_PRESETS) {
    if (r.id === id) return r;
  }
  return null;
}

/** 读取设置（localStorage 不可用时返回默认值） */
export function loadSettings(): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  try {
    if (typeof localStorage === 'undefined') return out;
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return out;
    const obj = JSON.parse(raw) as Partial<Settings>;
    if (typeof obj.rulesId === 'string' && findPreset(obj.rulesId)) out.rulesId = obj.rulesId;
    if (typeof obj.soundOn === 'boolean') out.soundOn = obj.soundOn;
    if (typeof obj.animOn === 'boolean') out.animOn = obj.animOn;
  } catch {
    // 读失败就用默认值
  }
  return out;
}

/** 保存设置（localStorage 不可用时静默忽略） */
export function saveSettings(s: Settings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    // 写失败就忽略（隐私模式等）
  }
}

const CSS = `
.mh-set-mask {
  position: absolute;
  inset: 0;
  display: none;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  background: rgba(0, 0, 0, 0.58);
  z-index: 20;
}
.mh-set-mask.mh-show { display: flex; }
.mh-set-panel {
  min-width: 300px;
  max-width: 78%;
  padding: 16px 20px 18px;
  color: #f7f2e2;
  font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  background: #0d2b23;
  border: 1px solid #c9a227;
  border-radius: 10px;
  box-shadow: 0 10px 34px rgba(0, 0, 0, 0.65);
}
.mh-set-panel h2 {
  margin: 0 0 12px;
  font-size: 18px;
  text-align: center;
  color: #f0c040;
}
.mh-set-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 0;
  font-size: 14px;
}
.mh-set-btns { display: flex; gap: 6px; }
.mh-set-btn {
  cursor: pointer;
  padding: 5px 10px;
  font-size: 13px;
  font-family: inherit;
  color: #f7f2e2;
  background: rgba(4, 16, 13, 0.9);
  border: 1px solid rgba(240, 192, 64, 0.5);
  border-radius: 6px;
}
.mh-set-btn.mh-on { border-color: #f0c040; color: #0d2b23; background: #f0c040; }
.mh-set-switch {
  cursor: pointer;
  min-width: 54px;
  padding: 5px 10px;
  font-size: 13px;
  font-family: inherit;
  color: #d8d8d8;
  background: rgba(4, 16, 13, 0.9);
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 6px;
}
.mh-set-switch.mh-on { border-color: #7fe0a0; color: #0d2b23; background: #7fe0a0; }
.mh-set-close {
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

export interface SettingsHandlers {
  /** 规则档变化 */
  onRules(rules: RuleSet): void;
  /** 音效开关变化 */
  onSound(on: boolean): void;
  /** 动画开关变化 */
  onAnim(on: boolean): void;
}

/**
 * 设置面板。
 *
 * 通过 `show()` 打开、`hide()` 关闭；`toggle()` 切换。
 */
export class SettingsPanel {
  private readonly root: HTMLElement;
  private readonly settings: Settings;
  private readonly handlers: SettingsHandlers;
  private mask: HTMLDivElement | null = null;
  private panel: HTMLDivElement | null = null;
  private rulesBtns: HTMLButtonElement[] = [];
  private soundBtn: HTMLButtonElement | null = null;
  private animBtn: HTMLButtonElement | null = null;

  constructor(root: HTMLElement, settings: Settings, handlers: SettingsHandlers) {
    this.root = root;
    this.settings = settings;
    this.handlers = handlers;
    if (typeof document === 'undefined' || !root) return;
    ensureStyle();
    if (!root.style || root.style.position === '' || root.style.position === 'static') {
      root.style.position = 'relative';
    }

    const mask = document.createElement('div');
    mask.className = 'mh-set-mask';
    const panel = document.createElement('div');
    panel.className = 'mh-set-panel';
    mask.appendChild(panel);
    root.appendChild(mask);
    this.mask = mask;
    this.panel = panel;
    this.build();
  }

  /** 是否已打开 */
  get visible(): boolean {
    return !!this.mask && this.mask.classList.contains('mh-show');
  }

  private build(): void {
    const panel = this.panel;
    if (!panel) return;
    panel.textContent = '';

    const h = document.createElement('h2');
    h.textContent = '设置';
    panel.appendChild(h);

    // 规则档
    const ruleRow = document.createElement('div');
    ruleRow.className = 'mh-set-row';
    const ruleLabel = document.createElement('span');
    ruleLabel.textContent = '规则档';
    const ruleBtns = document.createElement('div');
    ruleBtns.className = 'mh-set-btns';
    this.rulesBtns = [];
    for (const r of RULE_PRESETS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mh-set-btn';
      b.textContent = r.name;
      b.addEventListener('click', (e) => {
        e.preventDefault();
        this.settings.rulesId = r.id;
        saveSettings(this.settings);
        this.refresh();
        this.handlers.onRules(r);
      });
      ruleBtns.appendChild(b);
      this.rulesBtns.push(b);
    }
    ruleRow.appendChild(ruleLabel);
    ruleRow.appendChild(ruleBtns);
    panel.appendChild(ruleRow);

    // 音效开关
    const soundRow = document.createElement('div');
    soundRow.className = 'mh-set-row';
    const soundLabel = document.createElement('span');
    soundLabel.textContent = '音效';
    const soundBtn = document.createElement('button');
    soundBtn.type = 'button';
    soundBtn.className = 'mh-set-switch';
    soundBtn.addEventListener('click', (e) => {
      e.preventDefault();
      this.settings.soundOn = !this.settings.soundOn;
      saveSettings(this.settings);
      this.refresh();
      this.handlers.onSound(this.settings.soundOn);
    });
    soundRow.appendChild(soundLabel);
    soundRow.appendChild(soundBtn);
    panel.appendChild(soundRow);
    this.soundBtn = soundBtn;

    // 动画开关
    const animRow = document.createElement('div');
    animRow.className = 'mh-set-row';
    const animLabel = document.createElement('span');
    animLabel.textContent = '敲牌立牌动画';
    const animBtn = document.createElement('button');
    animBtn.type = 'button';
    animBtn.className = 'mh-set-switch';
    animBtn.addEventListener('click', (e) => {
      e.preventDefault();
      this.settings.animOn = !this.settings.animOn;
      saveSettings(this.settings);
      this.refresh();
      this.handlers.onAnim(this.settings.animOn);
    });
    animRow.appendChild(animLabel);
    animRow.appendChild(animBtn);
    panel.appendChild(animRow);
    this.animBtn = animBtn;

    // 关闭
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'mh-set-close';
    close.textContent = '关闭';
    close.addEventListener('click', (e) => {
      e.preventDefault();
      this.hide();
    });
    panel.appendChild(close);

    this.refresh();
  }

  /** 刷新按钮的选中态 */
  refresh(): void {
    for (let i = 0; i < this.rulesBtns.length; i++) {
      const r = RULE_PRESETS[i];
      this.rulesBtns[i].classList.toggle('mh-on', r.id === this.settings.rulesId);
    }
    if (this.soundBtn) {
      this.soundBtn.textContent = this.settings.soundOn ? '开' : '关';
      this.soundBtn.classList.toggle('mh-on', this.settings.soundOn);
    }
    if (this.animBtn) {
      this.animBtn.textContent = this.settings.animOn ? '开' : '关';
      this.animBtn.classList.toggle('mh-on', this.settings.animOn);
    }
  }

  show(): void {
    this.refresh();
    this.mask?.classList.add('mh-show');
  }

  hide(): void {
    this.mask?.classList.remove('mh-show');
  }

  toggle(): void {
    if (this.visible) this.hide();
    else this.show();
  }
}
