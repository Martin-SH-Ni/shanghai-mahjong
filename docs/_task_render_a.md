你是一个资深 TypeScript 游戏工程师兼 Canvas 美术实现者。请在 /home/agentuser/projects/shanghai-mahjong 实现**阶段 5A：街机风格牌面绘制 + 桌面渲染核心**。

## 背景
- 「上海敲麻」单机麻将游戏，运行在 **Mac 桌面浏览器**（不是微信小程序，不做移动端适配）。
- 技术栈：TypeScript + Vite + Vitest。**禁止引入任何新依赖**（不装图片/字体包）。
- 美术全部用 **Canvas 2D 程序化绘制**，不引用外部图片/字体文件。
- 风格参考：日式街机麻将机《电子基盘》——深色桌布、金色描边、发光数字。

## 先读这些文件（了解数据结构，不要修改它们的接口）
- src/tiles/tiles.ts（Tile 是字符串如 'm1'/'p5'/'z3'，tileLabel/tileKey/sortTiles/countTiles）
- src/game/state.ts（GameState / PlayerState / Meld / Phase）
- src/game/engine.ts（Game 类，state, on(), emit(), legalDiscards, legalCalls, legalSelfActions, perform）
- src/rules/ruleset.ts（RuleSet）

## 本任务只交付：src/render/ 下的 3 个文件 + src/render/index.ts

### 1. src/render/theme.ts
街机配色常量导出：
- 桌布底色（深墨绿/藏青渐变）、桌面暗角、金色/霓虹强调色、牌面象牙白与牌背深红
- 字号、圆角、阴影等尺寸常量
- 一个 `drawTableBackground(ctx, w, h)` 函数：绘制带暗角与纹理感的桌面背景

### 2. src/render/tile.ts
导出：
- `TILE_W = 34`、`TILE_H = 46` 常量（可调）
- `drawTile(ctx, tile: Tile, x, y, opts?: {faceDown?: boolean; selected?: boolean; dimmed?: boolean; rotated?: 0|90|180|270})`
  - faceDown=true：画牌背（深红底 + 金色菱形纹样 + 内描边）
  - faceDown=false：画牌面：
    - 象牙白底、圆角、底部厚度感（画一个偏移的深色矩形模拟侧面）
    - 万子(m)：上/下两个红黑菱形方块，中间汉字数字（一/二/三…或数字），用红黑双色
    - 筒子(p)：画圆环圈，一筒为大圆、其余按传统排布
    - 条子(s)：画竹节（绿色小竖条 + 红色中段）
    - 字牌(z)：单个大号汉字（东南西北中发白），红中用红字，发用绿字
  - selected=true：牌整体上移 6px + 金色发光描边
  - dimmed=true：整体降透明度
  - rotated：旋转绘制（用于左右两家的牌）
- `drawMeld(ctx, meld, x, y, rotated)`：副露区绘制（吃/碰/杠/暗杠横排或竖排）

### 3. src/render/table.ts
导出 `drawTable(ctx, canvasW, canvasH, state: GameState, ui: TableUi)`，其中
```ts
export interface TableUi {
  humanSeat: number;          // 人类玩家座位（固定 0，即下方）
  selectedTile: Tile | null;  // 人类当前选中的手牌
  lastDiscard: { tile: Tile; from: number } | null;  // 高亮最近打出的牌
  message: string;            // 底部提示文字
}
```
布局（1280×800 基准，自适应缩放）：
- **底部**：人类玩家手牌（横排居中，选中的牌抬起高亮）；其上方显示已副露区
- **顶部**：对手1手牌（背面朝上，只显示张数条）
- **左侧/右侧**：对手2/对手3手牌（竖排，牌背）
- **中央**：四家弃牌池，每家在自己一侧，牌按出牌顺序排列；最近打出的牌加高亮框
- **中央上方**：剩余牌墙张数、圈风/局数（东/南/西/北 + 第N局）、庄家标记（庄家名字前加「庄」）
- **左下角**：各家当前分数（4 行）
- **底部中央**：message 提示文字
- 当前回合玩家的名字/座位要有明显高亮（金色边框或发光）

### 4. src/render/index.ts
```ts
export class Renderer {
  constructor(canvas: HTMLCanvasElement);
  render(state: GameState, ui: TableUi): void;
}
```
内部处理 devicePixelRatio 缩放和 canvas 尺寸自适应（resize 时重设宽高）。

## 硬性要求
1. **只新建 src/render/ 下的文件。不要修改 src/ 下任何已有文件，不要动 tests/、package.json、tsconfig.json、vite.config.ts、index.html。**
2. `npx tsc --noEmit` 必须无错误。
3. `npx vitest run` 通过数不得少于 67（基线）。
4. 代码里不要有 `console.log`（除了可以有一个 debug 开关）。
5. 完成后 `git add -A && git commit -m "feat(render): 街机风格牌面绘制与桌面渲染核心"`。

## 输出
简短总结：新增文件、画了什么、测试通过数、commit hash。

现在开始，直接写代码，不要先问我问题。
