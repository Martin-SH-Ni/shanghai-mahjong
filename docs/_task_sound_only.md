# 任务：只写一个文件 `src/audio/sound.ts`

项目：`/home/agentuser/projects/shanghai-mahjong`

## 范围
**只允许新建 `src/audio/sound.ts` 一个文件。** 其他文件只读。禁止 git 命令。禁止新增依赖。不要读其他任何文件（任务书已给全部信息，你不需要读项目文件）。

## 代码要求（严格按此写，不要自由发挥）

```ts
/** 音效名称 */
export type SoundName = 'draw' | 'discard' | 'pong' | 'kan' | 'chi' | 'win' | 'error';

/**
 * 原生 WebAudio 合成音效。不加载任何外部音频文件。
 */
export class Sound {
  constructor(): void;
  /** 首次用户交互时调用，resume AudioContext */
  unlock(): void;
  /** 播放一个音效 */
  play(name: SoundName): void;
  /** 开关音效 */
  setEnabled(on: boolean): void;
}
```

实现要点：
1. `private ctx: AudioContext | null = null;` 懒创建，`unlock()` 里创建并 `resume()`。
2. 内部辅助 `private tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number): void`
   - 用 `this.ctx.currentTime + start` 作为开始时间，`osc.frequency.setValueAtTime(freq, t)`，
     `gainNode.gain.setValueAtTime(0, t)` → `linearRampToValueAtTime(gain, t + 0.01)` → `exponentialRampToValueAtTime(0.0001, t + dur)`，
     `osc.connect(gainNode).connect(this.ctx.destination)`，`osc.start(t)`、`osc.stop(t + dur + 0.02)`。
3. 各音效配方：
   - `draw`（摸牌）：freq 320，方波，dur 0.06，gain 0.15
   - `discard`（出牌）：freq 480，正弦，dur 0.08，gain 0.15
   - `chi`（吃）：两段 440 → 620，各 dur 0.06，间隔 0.07，gain 0.14
   - `pong`（碰）：两段 520 → 780，dur 0.07，gain 0.16
   - `kan`（杠）：三段 440 → 660 → 880，dur 0.06，gain 0.16
   - `win`（胡牌）：三音和弦 523/659/784 同时起，dur 0.5，gain 0.12
   - `error`（错误）：freq 160，方波，dur 0.18，gain 0.12
4. `enabled` 字段默认 true，`setEnabled(false)` 后 `play()` 直接 return。
5. `ctx` 为 null（未解锁）时 `play()` 直接 return，不报错。
6. 全部注释用中文。

## 验收
1. `npx tsc --noEmit` → 零错误。
2. 禁止 git 操作。

## 输出
一句话说明文件已创建 + tsc 输出即可。

直接写代码，不要先问问题，不要读项目其它文件。
