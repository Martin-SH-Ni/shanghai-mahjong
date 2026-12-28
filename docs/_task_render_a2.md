# 任务：渲染层收尾 A —— 手牌区 + UI 交互层

项目：`/home/agentuser/projects/shanghai-mahjong`

## 只允许创建/修改的文件（白名单，超出即失败）
- `src/render/hand.ts`（新建）
- `src/ui/input.ts`（新建）
- `src/ui/hud.ts`（新建）
- `src/ui/types.ts`（新建，可选）

**禁止修改任何已有文件**（`src/render/theme.ts`、`src/render/tile.ts`、`src/render/table.ts`、`src/render/index.ts`、`src/game/*`、`src/rules/*`、`src/tiles/*`、`src/ai/*`、`index.html`、`src/main.ts`、`package.json`、`tsconfig.json` 全部只读）。
**禁止执行任何 git 命令**（不 add / 不 commit / 不 checkout）。commit 由主助手做。
**禁止新增 npm 依赖**（磁盘紧、网络不稳）。禁止访问白名单外文件。

## 必读（先读，不要猜接口）
1. `src/render/tile.ts` —— 已有的单牌绘制函数，**必须复用，禁止重复实现牌面绘制**。
2. `src/render/table.ts` —— 已有桌面布局。
3. `src/render/index.ts` —— 已有 `Renderer` 类，它调用了 `drawTable`；你要新增 `drawHand`，并把 `drawHand` 的调用挂到 index.ts…… **注意：index.ts 在只读名单里**。
   → 因此：**你只交付 `src/render/hand.ts`、`src/ui/input.ts`、`src/ui/hud.ts` 三个文件**，不要去改 index.ts。主助手来接线。
4. `src/game/state.ts` —— `GameState` / `PlayerState` 的真实字段（手牌、弃牌、副露、分数、圈风、当前回合）。
5. `docs/RULES.md`、`docs/KNOCK_RULE.md` —— 玩法（敲牌：已敲牌玩家只能打锁定的牌）。

## 交付规格

### A. `src/render/hand.ts`
导出：
```ts
export interface HandUi {
  selectedIndex: number | null;      // 当前选中的手牌下标
  handTileW: number; handTileH: number;
}
export function drawHand(ctx: CanvasRenderingContext2D, state: GameState, ui: HandUi): void;
```
要求：
- 当前玩家（座位 0，下方）手牌横排，牌与牌之间留 2~3px 间隙。
- 选中的那张牌**上移抬起 6~8px** 并画高亮描边 + 阴影。
- 已打出的牌（弃牌池）用更小的尺寸渲染并降低透明度。
- 副露区（吃/碰/杠）用小尺寸牌横排在手牌上方一侧，杠牌要能看出是 4 张叠放。
- 牌面绘制一律调用 `src/render/tile.ts` 里已有的函数（先看它导出了什么，名字可能是 `drawTile`/`drawTileFace` 等）。
- 坐位 1/2/3（对面/右侧/左侧）的手牌用竖排或侧向小牌渲染（能用就画，看 `table.ts` 里其他家手牌的画法，保持一致）。

### B. `src/ui/input.ts`
导出：
```ts
export interface InputHandlers {
  onTileClick(tileIndex: number): void;   // 点击手牌：第一次选中，再点同一张取消选中
  onDiscard(index: number): void;          // 确认打出
  onOption(index: number): void;           // 选择操作条选项（吃/碰/杠/胡，1/2/3 键或点击）
  onCancel(): void;                        // Esc
  onConfirm(): void;                       // 空格
}
export class InputController {
  constructor(canvas: HTMLCanvasElement, hand: HandUi, handlers: InputHandlers): void;
  layout(): void;                           // 重新计算命中区域（牌位置）
  hitTest(x: number, y: number): number;   // 坐标 → 手牌下标，未命中返回 -1
  destroy(): void;
}
```
要求：
- 鼠标点击命中测试基于 `hand.ts` 里画的牌的实际矩形位置（把位置计算抽成可复用的函数，两边共用）。
- 键盘：空格=确认（打出选中牌）、`1`/`2`/`3`=选操作选项、`Esc`=取消选择。
- 监听器在 `destroy()` 里解绑。

### C. `src/ui/hud.ts`
导出：
```ts
export class Hud {
  constructor(root: HTMLElement): void;   // 在 root 下创建 DOM 覆盖层
  setStatus(info: { turn: string; scores: number[]; fan: number[]; wallLeft: number; roundWind: string }): void;
  setHint(text: string): void;
  showOptions(options: { label: string; kind: string }[]): void;  // 吃/碰/杠/胡 操作条
  hideOptions(): void;
  showResult(rows: { name: string; fan: number }[], deltas: number[]): void;  // 结算面板
  hideResult(): void;
  onOption(cb: (i: number) => void): void;
  onNext(cb: () => void): void;
}
```
要求：
- 顶部状态栏：当前回合玩家、4 家分数、番数、剩余牌墙张数、圈风。
- 底部一行提示（当前该做什么）。
- 操作条：手牌上方居中弹出按钮（吃/碰/杠/胡/过），**用 DOM 元素实现**（不要 Canvas 画文字），支持多选吃（显示 1/2/3 副）。
- 结算面板：DOM 覆盖层 + 半透明遮罩，表格列出番型名 + 番数 + 合计，下面是得分明细和「下一局」按钮。
- 所有文案用中文。样式内联在 TS 里或写一个 `<style>` 注入都行，但**不要新建 .css 文件**（白名单外）。

## 硬性验收（必须做，按顺序）
1. `npx tsc --noEmit` → **零错误**（这三个文件必须类型干净）。
2. `npx vitest run` → 通过数**不得少于 77**（不许改已有测试让它变绿）。
3. **禁止 git 操作。**

## 输出
简短总结：三个文件各实现了什么、tsc 实际输出、vitest 通过数、你导出/期望主助手接线的接口清单（函数名+签名）、遗留问题。

现在开始写代码，不要先问我问题。
