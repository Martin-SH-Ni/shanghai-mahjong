# 任务：完成牌型模型统一迁移的收尾工作（工程已基本迁移完成，只剩收口）

项目目录：`/home/agentuser/projects/shanghai-mahjong`

## 背景

项目刚完成「对象牌 → 字符串牌」模型迁移的主体工作：
- `src/tiles/tiles.ts` 已重写为字符串版（`Tile = string`，形如 `"m1"`..`"m9"`/`"p1"`..`"p9"`/`"s1"`..`"s9"`/`"z1"`..`"z7"`，z1=东 z2=南 z3=西 z4=北 z5=中 z6=发 z7=白）
- `src/tiles/ids.ts`（索引 0..33）、`src/rules/decompose.ts`、`src/rules/yaku.ts`、`src/rules/scoring.ts`、`src/rules/ruleset.ts`、`src/game/*`、`src/ai/*` 都已基于字符串牌
- `src/tiles/wall.ts`、`src/tiles/rng.ts` 已存在

**当前状态**：`npx tsc --noEmit` 仍有错误，`npx vitest run` 16 个测试失败。你的任务是把它们全部修绿，并补上阶段 5/6 的缺失模块（见任务 J）。

迁移前快照在 `/tmp/mj_snapshot_pre_migration/`（只读参考）。

## 关键决策（已定，不要推翻）

1. **`countTiles` 保留 Map 版**：`countTiles(tiles: Tile[]): Map<Tile, number>`。
   理由：`yaku.ts`/`ai/discard.ts`/`game/actions.ts`/`game/engine.ts` 都在用 Map 版，改成数组要动 5 个文件且 AI 热路径上 Map 略慢但可接受。
   **要做的是**：让 `src/rules/decompose.ts` 里的 `countsOf` **复用** `countTiles` 的等价逻辑，消除重复实现（但 `decompose.ts` 需要的是**索引数组** `number[]`，所以正确做法是：把 `tiles.ts` 里新增一个 `countsByIndex(tiles): number[]`（长度 34，索引规则 = `ids.ts` 的 `tileId`），让 `decompose.ts` 的 `countsOf` 改为调用它，**删掉 `decompose.ts` 里重复的 `tileFromId`**（改用 `ids.ts` 已有的 `idToTile`）。
2. **索引规则唯一权威** = `src/tiles/ids.ts` 的 `tileId`（m1..m9=0-8, p1..p9=9-17, s1..s9=18-26, z1..z7=27-33）。所有计数数组必须与它一致。
3. **`src/rules/hand.ts` 已删除**（旧对象版）。旧版职责由 `src/rules/decompose.ts`（拆解）+ `src/rules/yaku.ts`（番型与和牌判定）承担，**不要重建 hand.ts**。
4. **`src/rules/tilemap.ts` 已删除**（旧对象版）。旧版职责由 `src/tiles/ids.ts` 承担，**不要重建**。

## 任务清单

### 任务 A：修 `tsc` 全部错误
先跑 `npx tsc --noEmit` 拿到完整错误列表，逐条修。当前已知错误类别：

1. `scripts/simulate.ts(6,20): Cannot find name 'process'` —— 装 `@types/node`（devDependency，允许 npm install 这个包），并在 `tsconfig.json` 的 `compilerOptions.types` 加 `"node"`（当前是 `["vite/client"]`）。
2. `tests/hand.test.ts` —— **这个文件已经过时了**（它测的是已删除的 `src/rules/hand`）。**直接删除 `tests/hand.test.ts`**，其覆盖的用例改写到 `tests/decompose.test.ts` 里（如果 decompose.test.ts 还没覆盖）。
3. `tests/tiles.test.ts` —— 这个文件是**旧对象版测试**，大量用了 `.type`/`.suit`/`.rank`/`.length`/`.map` 等对象 API。**整份重写为字符串版**，覆盖：
   - `fullDeck()` 长度 136，每种牌 4 张
   - `suitOf`/`rankOf`/`isHonor`/`isTerminal`/`isSimple` 对各牌的正确性（z5=中 是字牌、isTerminal('m1')=true、isSimple('m5')=true、isHonor('z1')=true）
   - `countTiles` 返回 Map，统计正确
   - `sortTiles` 返回新数组且按 m→p→s→z、数字升序
   - `tileLabel` 输出 "1万" "东" "中"
   - `shuffle` 用固定 seed 可复现、异 seed 不同、元素集合不变
   - `buildWall` 发牌正确（4 人各 13、庄家 14、共 53 张）
   - `tileId`/`idToTile` 往返一致（34 个索引全覆盖）

### 任务 B：修 `tests/decompose.test.ts` / `tests/yaku.test.ts` / `tests/scoring.test.ts` / `tests/engine.test.ts`
这些测试可能仍在用旧 API 或有逻辑错误。逐个修到通过。特别注意：
- `tests/scoring.test.ts` 报错 `Cannot read properties of undefined (reading 'scoring')` —— `settle(...)` 的 `rules` 参数没传或传了 undefined。检查 `settle` 的参数顺序：`settle(winSeats, discarder, dealerSeat, selfDraw, win, rules, seats?)`。
- `tests/engine.test.ts` 检查引擎 API 与 `src/game/engine.ts` 实际签名是否一致。

### 任务 C：补 `src/game/state.ts` 缺失的 `legalCallsFor`
`src/ai/player.ts` 调用了 `state.legalCallsFor(...)`。先读 `src/ai/player.ts`、`src/game/actions.ts`、`src/game/engine.ts`，搞清楚期望的签名，然后实现它。
它应该返回「某个座位对某张打出的牌可以有哪些吃碰杠和」的合法操作列表。

### 任务 D：核对 `RuleSet` 字段完整性
`src/game/actions.ts` 用 `rules.lockAfterPass`，`src/game/engine.ts` 用 `rules.dealerRepeatMinFan`，`src/rules/scoring.ts` 用 `rules.dealerBonusEnabled` 和 `rules.ronMode`。
**确保 `src/rules/ruleset.ts` 的 `RuleSet` interface 和 `DEFAULT_RULES`/`RELAXED_RULES`/`STRICT_RULES` 三个预设都包含这些字段**，且数值符合 `docs/RULES.md`：
- 宽松档：不强制吃碰，最低番 0，不封顶
- 默认档（DEFAULT_RULES）：按 `docs/RULES.md` 第 4/5/8/12 节的默认值
- 严档：强制吃碰（`mustMeld: true` + `lockAfterPass: true`），最低番 1，封顶 8 番
读 `docs/RULES.md` 核对，**不要自创数值**。

### 任务 E：新增 `tests/regression.test.ts`（阶段 3 质量门）
- 固定 seed 生成 1000 副随机 14 张手牌，用 `enumerateDecompositions` 统计可判和比例：必须 > 0 且 < 0.15
- 同一 seed 两次运行结果完全一致
- **独立性质校验**（不复用被测函数）：任何判为 win 的手牌，用自己写的独立校验函数验证恰好能拆成 4 面子 + 1 对
- 用 `src/game/engine.ts` 跑 100 局完整对局，验证不崩溃、状态合法（每家手牌数合法、牌总数守恒：手牌 + 副露 + 牌墙 + 牌河 = 136）

### 任务 F：阶段 5 —— Canvas 渲染层 `src/render/`
新建目录 `src/render/`，实现牌桌渲染（纯 Canvas 2D API，**不要依赖任何图形库**）：
```ts
// src/render/tileSprite.ts —— 牌面绘制
export interface TileSpriteOptions { width: number; height: number; }
export function drawTile(ctx: CanvasRenderingContext2D, tile: Tile, x: number, y: number, opts: TileSpriteOptions, opts2?: { dimmed?: boolean; selected?: boolean }): void
```
牌面要求：
- 万/筒/条用几何图形绘制（不要依赖字体渲染"1万"文字当牌面）：万=汉字"萬"样式不好画，用**几何符号**代替：万用方块+数字、筒用圆圈阵列、条用竹节形状
- 字牌用汉字（Canvas `fillText`），z5 中用红色
- **必须有 `drawTileSprite` 的离屏测试**：用 node-canvas 不可用，所以**改为把绘制逻辑拆成"纯计算函数 + 绘制函数"**：
  - `src/render/tileSprite.ts` 导出 `computeTileLayout(tile, opts): TileLayout`（纯计算，返回牌面各元素的位置/大小/颜色）
  - `drawTile(ctx, tile, x, y, opts)` 调用 `computeTileLayout` 再绘制
  - 测试只测 `computeTileLayout` 的输出（纯数据），不碰 canvas

```ts
// src/render/table.ts —— 牌桌布局
export interface TableLayout {
  canvasWidth: number; canvasHeight: number;
  opponentHands: { tiles: Tile[]; x: number; y: number; faceDown: boolean }[];
  myHand: Tile[]; myHandX: number; myHandY: number; myHandTileWidth: number;
  discards: { tile: Tile; x: number; y: number; isMine: boolean }[];
  melds: { tiles: Tile[]; x: number; y: number }[];
  lastDiscard: { tile: Tile; x: number; y: number } | null;
}
export function computeTableLayout(state: GameState, canvasWidth: number, canvasHeight: number): TableLayout
```
- 布局要合理：我的手牌在下方横向排开，对家在顶部（背面朝上），左右两家在两侧（旋转或竖排），牌河在中央
- **必须做小屏适配**：canvas 宽度分档（如 <400 / 400-700 / >700），牌宽随宽度缩放，不能溢出

```ts
// src/render/index.ts —— 统一入口
export function renderTable(ctx: CanvasRenderingContext2D, state: GameState, options: { selectedTile: Tile | null; now: number }): void
```

### 任务 G：阶段 6 —— UI 层 `src/ui/`
```ts
// src/ui/input.ts —— 鼠标/触摸输入 → 意图
export type GameIntent =
  | { type: 'selectTile'; tile: Tile }
  | { type: 'playTile'; tile: Tile }
  | { type: 'callChi' } | { type: 'callPon' } | { type: 'callKan' }
  | { type: 'callRon' } | { type: 'pass' }
  | { type: 'newGame' };
export function hitTest(layout: TableLayout, x: number, y: number): GameIntent | null
```
- 命中测试要覆盖：手牌点击（选中/打出）、副露区（吃碰杠荣按钮）、牌河
- 坐标要相对于 canvas，兼容缩放（canvas 有 devicePixelRatio 缩放时要能换算）

```ts
// src/ui/app.ts —— 主应用
export class MahjongApp {
  constructor(canvas: HTMLCanvasElement, options?: { seed?: number; rules?: RuleSet });
  start(): void;
  destroy(): void;
  get state(): GameState;
  onIntent(cb: (intent: GameIntent) => void): void;
}
```
- 负责：建局、渲染循环（requestAnimationFrame）、把输入翻译成引擎动作
- AI 三家（用 `src/ai/` 里的 shanten/discard），玩家是 human
- 支持 `destroy()` 清理 rAF 和事件监听（**必须有测试验证 destroy 后不再渲染**）

### 任务 H：`index.html` + `src/main.ts` 入口
- `index.html`：一个全屏 canvas，深色背景，标题「上海敲麻」，样式简洁
- `src/main.ts`：创建 canvas + `MahjongApp` + 启动
- `package.json` 的 `build` 脚本要能通过（vite build）

### 任务 I：测试
- `tests/render.test.ts`：测 `computeTileLayout`（各花色/字牌的布局元素正确、红中颜色正确、字牌用文本元素、幺九牌形状不同等）+ `computeTableLayout`（小屏 320/375/414/768/1024 宽度下不溢出、我的手牌不越界、牌河在可视区内）
- `tests/ui.test.ts`：测 `hitTest`（在手牌范围内点中对应牌、在空白处返回 null、副露按钮区域命中正确意图）
- `tests/app.test.ts`：测 `MahjongApp` 生命周期（start 后 state 有 4 个玩家且手牌 13/14 张；dispatch 一个 playTile 意图后状态推进；destroy 后 rAF 被取消）

### 任务 J：文档
- 更新 `docs/RULES.md`（如果第 12 节歧义清单与 `ruleset.ts` 的三档预设数值不一致，**以代码为准同步更新文档**，并在文档里标注每档取值）
- 新建 `docs/ARCHITECTURE.md`：说明模块分层（tiles → rules → game → ai → render → ui）、数据流（GameState 是唯一状态源，渲染层只读）、如何加新番型（只需在 `ruleset.ts` 的 `DEFAULT_YAKU_FAN` 加一条 + `yaku.ts` 加判定）、如何加新规则档位（只需在 `ruleset.ts` 加一个预设）

## 约束
- TypeScript strict，**禁止 `any`**
- 新写的代码避免 `??` `?.`（项目现有代码里有，但新代码请显式处理）
- 所有导出函数/类写中文注释
- 只允许安装 `@types/node` 这一个 devDependency
- 只能读写 `/home/agentuser/projects/shanghai-mahjong/` 内文件（`/tmp/mj_snapshot_pre_migration/` 只读）
- **不要 `git commit`**（我来提交）

## 验收（必须全部执行并在报告里贴出输出）

```bash
cd /home/agentuser/projects/shanghai-mahjong
npx tsc --noEmit        # 必须零错误
npx vitest run          # 必须全绿
npm run build           # 必须成功
```

三条全部通过。报告里贴：
1. `tsc` 输出（应为空）
2. `vitest` 汇总行（Test Files / Tests）
3. `npm run build` 结尾几行
4. 简述：`render`/`ui` 层的设计取舍、Canvas 小屏适配怎么做的、`legalCallsFor` 的签名与语义

完成后输出 `ALL_DONE`。
