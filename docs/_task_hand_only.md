# 任务：只写一个文件 `src/render/hand.ts`

项目：`/home/agentuser/projects/shanghai-mahjong`

## 范围
**只允许新建 `src/render/hand.ts` 这一个文件。** 其他任何文件都只读，不许改。禁止 git 命令。禁止新增 npm 依赖。

## 先读这三个文件了解接口
1. `src/render/tile.ts` —— 里面已有单张牌的绘制函数，**必须复用它，禁止重复实现牌面绘制**。看清它导出了什么函数名、参数是什么。
2. `src/render/theme.ts` —— 配色/尺寸常量，复用里面的常量。
3. `src/game/state.ts` —— `GameState` / `PlayerState` 字段（手牌 hand、弃牌 discards、副露 melds、座位 seat）。

## 要写的内容
导出：

```ts
import type { GameState } from '../game/state';

export interface HandUi {
  selectedIndex: number | null;
  /** 手牌区左上角 x */
  originX: number;
  /** 手牌区左上角 y */
  originY: number;
  handTileW: number;
  handTileH: number;
  gap: number;
}

/** 计算座位 0（下方，本家）手牌每张牌的位置，供绘制与命中测试共用 */
export function layoutHand(state: GameState, ui: HandUi): { x: number; y: number }[];

/** 绘制本家手牌 */
export function drawHand(ctx: CanvasRenderingContext2D, state: GameState, ui: HandUi): void;

/** 绘制弃牌池（按四家分区域） */
export function drawDiscards(ctx: CanvasRenderingContext2D, state: GameState, ui: HandUi): void;

/** 绘制副露区（吃/碰/杠） */
export function drawMelds(ctx: CanvasRenderingContext2D, state: GameState, ui: HandUi): void;
```

## 要求
- 本家手牌横排，牌间留 2~3px 间隙。
- 选中的牌（`selectedIndex`）上移抬起 6~8px，加高亮描边 + 阴影。
- 弃牌池用更小尺寸 + 降低透明度渲染；四家分区域（自己家在上方中间、右手家在右侧竖排、左手家在左侧竖排、对家在下方中间）。
- 副露：吃/碰 = 3 张小牌横排，杠 = 4 张（叠放效果：后两张偏移 2px，能看出是 4 张）。
- 牌面一律调用 `src/render/tile.ts` 已有的绘制函数，**不要自己画万/筒/条/字**。
- 注释用中文。

## 验收
1. `npx tsc --noEmit` → 零错误。
2. `npx vitest run` → 通过数不得少于 77。
3. 禁止 git 操作。

## 输出
简短总结：文件实现了什么、复用了 tile.ts 里哪个函数、tsc 输出、vitest 通过数。

直接写代码，不要先问问题。
