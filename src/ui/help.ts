/**
 * 规则说明 / 新手引导面板。
 *
 * 用 DOM 覆盖层实现（与 `src/ui/hud.ts`、`src/ui/settings.ts` 同一套思路）：
 * 样式内联注入 `<style>`，`pointer-events` 默认关闭，只有面板接收事件。
 */
const STYLE_ID = 'mh-help-style';

const CSS = `
.mh-help-mask {
  position: absolute;
  inset: 0;
  display: none;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  background: rgba(0, 0, 0, 0.68);
  z-index: 25;
}
.mh-help-mask.mh-show { display: flex; }
.mh-help-panel {
  display: flex;
  flex-direction: column;
  width: min(720px, 88%);
  max-height: 84%;
  overflow: hidden;
  padding: 0;
  box-sizing: border-box;
  color: #f7f2e2;
  font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  font-size: 13px;
  line-height: 1.75;
  background: #0d2b23;
  border: 1px solid #c9a227;
  border-radius: 10px;
  box-shadow: 0 10px 34px rgba(0, 0, 0, 0.65);
}
.mh-help-body {
  overflow-y: auto;
  flex: 1 1 auto;
  min-height: 0;
  padding: 18px 24px 4px;
  /* 滚动条可见：让用户知道下面还有内容 */
  scrollbar-width: thin;
  scrollbar-color: #c9a227 rgba(0, 0, 0, 0.25);
}
.mh-help-body::-webkit-scrollbar { width: 8px; }
.mh-help-body::-webkit-scrollbar-track { background: rgba(0, 0, 0, 0.25); border-radius: 4px; }
.mh-help-body::-webkit-scrollbar-thumb {
  background: #c9a227;
  border-radius: 4px;
}
.mh-help-body::-webkit-scrollbar-thumb:hover { background: #f0c040; }
.mh-help-foot {
  flex: 0 0 auto;
  padding: 0 24px 18px;
}
.mh-help-panel h2 {
  margin: 0 0 4px;
  font-size: 19px;
  text-align: center;
  color: #f0c040;
}
.mh-help-panel h3 {
  margin: 14px 0 4px;
  font-size: 14px;
  color: #c9a227;
}
.mh-help-panel p { margin: 4px 0; }
.mh-help-panel ul { margin: 4px 0 4px 18px; padding: 0; }
.mh-help-panel li { margin: 2px 0; }
.mh-help-panel b { color: #ffe9a8; }
.mh-help-close {
  flex: 0 0 auto;
  margin: 0;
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
.mh-help-close:hover { background: #ffd76a; }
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

/** 规则说明面板 */
export class HelpPanel {
  private readonly root: HTMLElement;
  private mask: HTMLDivElement | null = null;
  private panel: HTMLDivElement | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    if (typeof document === 'undefined' || !root) return;
    ensureStyle();
    if (!root.style || root.style.position === '' || root.style.position === 'static') {
      root.style.position = 'relative';
    }

    const mask = document.createElement('div');
    mask.className = 'mh-help-mask';
    const panel = document.createElement('div');
    panel.className = 'mh-help-panel';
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

    const body = document.createElement('div');
    body.className = 'mh-help-body';

    const h = document.createElement('h2');
    h.textContent = '上海敲麻 · 规则说明';
    body.appendChild(h);

    body.appendChild(this.sec('敲牌（本作核心）', [
      '自己回合、<b>摸牌之前</b>，手牌正好 13 张且已经听牌时，可以宣告「敲」。',
      '敲牌后：原来的 13 张<b>全部锁定</b>，不能再动，只能打出本回合<b>新摸到的那一张</b>。',
      '敲牌期间<b>禁止吃、碰、杠</b>，但仍然可以<b>荣和</b>（别人打出的牌还能胡）与<b>自摸</b>。',
      '敲牌算「敲牌番」+1 番。立起来的那张牌会亮金色光晕。',
    ]));

    body.appendChild(this.sec('基本流程', [
      '东家起手 14 张，其余三家各 13 张。摸牌、出牌，轮流出牌。',
      '你有三种操作：<b>点手牌</b>选中 → 再点一次（或按空格）打出；用操作条吃 / 碰 / 杠 / 胡 / 过。',
      '操作条上的数字是<b>快捷键</b>：按 1~9 直接选对应按钮。',
      '牌墙摸完 = <b>流局（荒庄）</b>，本局不计分，庄家连庄。',
    ]));

    body.appendChild(this.sec('番型', [
      '<b>平胡</b> 0 番（每局必带，不计特殊番）、<b>敲牌</b> +1、<b>自摸</b> +1、<b>杠上开花</b> +1、<b>抢杠胡</b> +1、<b>海底捞月</b> +1、<b>妙手回春</b> +1。',
      '数番：<b>七对子</b> +1、<b>全不靠</b> +1、<b>断幺九</b> +1、<b>碰碰胡</b> +2、<b>混一色</b> +2、<b>全带幺</b> +2、<b>混老头</b> +2、<b>三色三步高</b> +3。',
      '大番：<b>一色三步高</b> +6、<b>清一色</b> +4、<b>字一色</b> +8、<b>十三幺</b> +8、<b>七星归位</b> +8。',
    ]));

    body.appendChild(this.sec('规则档（按 S 打开设置切换）', [
      '<b>宽松档</b>：一炮一吃（点炮者赔双倍），平胡可和。',
      '<b>默认档</b>：一炮两吃（两家分摊），平胡可和。',
      '<b>严档</b>：有吃碰必须鸣牌；点炮包三家；番数封顶 8 番；平胡算 1 番；庄家赔付加倍。',
    ]));

    body.appendChild(this.sec('快捷键', [
      '<b>1 ~ 9</b>：选择操作条对应选项',
      '<b>空格</b>：打出选中的手牌',
      '<b>Esc</b>：取消选中',
      '<b>S</b>：设置面板（规则档 / 音效 / 敲牌立牌动画）',
      '<b>H</b>：本规则说明',
    ]));

    panel.appendChild(body);

    const foot = document.createElement('div');
    foot.className = 'mh-help-foot';

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'mh-help-close';
    close.textContent = '知道了';
    close.addEventListener('click', (e) => {
      e.preventDefault();
      this.hide();
    });
    foot.appendChild(close);
    panel.appendChild(foot);
  }

  /** 一个小节：标题 + 若干行 */
  private sec(title: string, lines: string[]): HTMLElement {
    const wrap = document.createElement('div');
    const h = document.createElement('h3');
    h.textContent = title;
    wrap.appendChild(h);
    const ul = document.createElement('ul');
    for (const line of lines) {
      const li = document.createElement('li');
      li.innerHTML = line;
      ul.appendChild(li);
    }
    wrap.appendChild(ul);
    return wrap;
  }

  show(): void {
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
