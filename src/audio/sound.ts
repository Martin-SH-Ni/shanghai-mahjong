/** 音效名称 */
export type SoundName = 'draw' | 'discard' | 'pong' | 'kan' | 'chi' | 'win' | 'error';

/**
 * 原生 WebAudio 合成音效。不加载任何外部音频文件。
 */
export class Sound {
  /** 音频上下文，懒创建，未解锁时为 null */
  private ctx: AudioContext | null = null;

  /** 是否启用音效 */
  private enabled = true;

  constructor() {
    // 构造函数中不做任何事情，音频上下文在首次用户交互时创建
  }

  /** 首次用户交互时调用，resume AudioContext */
  unlock(): void {
    // 不支持 WebAudio 的环境直接忽略
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') {
      return;
    }
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    // 浏览器自动播放策略下，resume 可能被拒绝，忽略异常
    const resuming = this.ctx.resume();
    if (resuming && typeof resuming.catch === 'function') {
      resuming.catch(() => {
        // 忽略无法恢复的情况
      });
    }
  }

  /** 播放一个音效 */
  play(name: SoundName): void {
    // 未启用或尚未解锁时不播放
    if (!this.enabled || !this.ctx) {
      return;
    }
    switch (name) {
      case 'draw':
        // 摸牌：短促方波
        this.tone(320, 0, 0.06, 'square', 0.15);
        break;
      case 'discard':
        // 出牌：平滑正弦
        this.tone(480, 0, 0.08, 'sine', 0.15);
        break;
      case 'pong':
        // 碰：两段上行
        this.tone(520, 0, 0.07, 'triangle', 0.16);
        this.tone(780, 0.07, 0.07, 'triangle', 0.16);
        break;
      case 'kan':
        // 杠：三段上行
        this.tone(440, 0, 0.06, 'triangle', 0.16);
        this.tone(660, 0.07, 0.06, 'triangle', 0.16);
        this.tone(880, 0.14, 0.06, 'triangle', 0.16);
        break;
      case 'chi':
        // 吃：两段上行
        this.tone(440, 0, 0.06, 'sine', 0.14);
        this.tone(620, 0.07, 0.06, 'sine', 0.14);
        break;
      case 'win':
        // 胡牌：三音和弦同时响起
        this.tone(523, 0, 0.5, 'sine', 0.12);
        this.tone(659, 0, 0.5, 'sine', 0.12);
        this.tone(784, 0, 0.5, 'sine', 0.12);
        break;
      case 'error':
        // 错误：低沉方波
        this.tone(160, 0, 0.18, 'square', 0.12);
        break;
    }
  }

  /** 开关音效 */
  setEnabled(on: boolean): void {
    this.enabled = on;
  }

  /**
   * 内部辅助：合成一段单音
   * @param freq 频率
   * @param start 相对当前时间的延迟（秒）
   * @param dur 持续时长（秒）
   * @param type 波形
   * @param gain 峰值音量
   */
  private tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number): void {
    const ctx = this.ctx;
    if (!ctx) {
      return;
    }
    // 起始时间基于当前时间
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    // 淡入后指数衰减到静音
    gainNode.gain.setValueAtTime(0, t);
    gainNode.gain.linearRampToValueAtTime(gain, t + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gainNode).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}
