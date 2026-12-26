# 任务：牌型模型统一迁移（对象牌 → 字符串牌）+ 修复全量编译/测试

项目目录：`/home/agentuser/projects/shanghai-mahjong`

## 背景（重要，先读懂）

项目里存在**两套半成品牌型模型**，是历史遗留：

- **旧模型（对象牌）**：`src/tiles/tiles.ts` 当前版本 + `src/rules/hand.ts` + `src/rules/tilemap.ts`
  - Tile 是 `{ type: 'suit', suit: 'm', rank: 1, id: 0 }` 这样的对象
- **新模型（字符串牌）**：`src/tiles/ids.ts` + `src/rules/decompose.ts` + `src/rules/yaku.ts` + `src/rules/scoring.ts` + `src/game/*` + `src/ai/*`
  - Tile 是字符串：`"m1"`.."m9"、"p1".."p9"、"s1".."s9"、"z1".."z7"（z1=东 z2=南 z3=西 z4=北 z5=中 z6=发 z7=白）
  - 牌型索引 0..33：m1..m9=0-8, p1..p9=9-17, s1..s9=18-26, z1..z7=27-33

**新模型是正确方向，量最大、最完整**（番型、计分、引擎、AI 全部基于它）。你要做的是：
**把旧模型的 2 个文件（`src/rules/hand.ts`、`src/rules/tilemap.ts`）迁移到新模型，并把 `src/tiles/tiles.ts` 重写为新模型期望的 API。**

已完成的前置快照在 `/tmp/mj_snapshot_pre_migration/`（不要动它，只作为参考）。

## 目标：`src/tiles/tiles.ts` 必须导出（由现有调用方反推得出，缺一不可）

```ts
export type Tile = string;   // "m1".."m9" | "p1".."p9" | "s1".."s9" | "z1".."z7"

export function suitOf(t: Tile): 'm' | 'p' | 's' | 'z'
export function rankOf(t: Tile): number        // 数牌 1..9, 字牌 1..7 (z1=东 ...)
export function isHonor(t: Tile): boolean       // z* 为字牌
export function isTerminal(t: Tile): boolean    // 数牌 1 或 9
export function isSimple(t: Tile): boolean      // 数牌 2..8
export function countTiles(tiles: Tile[]): number[]  // 长度 34 的张数数组，索引规则见上
export function sortTiles(tiles: Tile[]): Tile[]      // 按 m→p→s→z, 数字升序
export function fullDeck(): Tile[]                    // 136 张，每种 4 张
export function tileKey(t: Tile): string               // 归一化 key，用于分组（"m1"/"z1"）
export function isRedDragon(t: Tile): boolean          // 红中：z5
export function tileLabel(t: Tile): string             // "1万" "东" "红中"
export const HONOR_TILES: Tile[]                       // 7 张字牌
export function createWall(): Tile[]                   // = fullDeck() 的别名
export function tileCount(t: Tile, tiles?: Tile[]): number
export function countMap(tiles: Tile[]): Map<string, number>
```

**关键约定**：
- 索引规则（`countTiles` 返回的数组下标）：m1..m9 = 0..8, p1..p9 = 9..17, s1..s9 = 18..26, z1..z7 = 27..33。必须与 `src/tiles/ids.ts` 的 `tileId` 完全一致。
- `z5` 是红中（`isRedDragon('z5') === true`），但**它仍是一张普通的中牌**，不改变花色/数值。
- 字牌 rank：z1..z7 = 1..7（东=1, 南=2, 西=3, 北=4, 中=5, 发=6, 白=7）。
- `Tile` 是 string，所以 `sortTiles` 必须返回新数组，不改入参。

## 迁移任务

### 任务 A：重写 `src/tiles/tiles.ts`
按上面的 API 全部实现。所有导出写中文注释。

### 任务 B：迁移 `src/rules/hand.ts` → 新模型
当前 `hand.ts` 用对象牌 + 内部 `tileCode` 折算，逻辑本身是对的。改为直接用字符串牌：
- 保持导出函数名不变：`tileCode`（可保留作为 `tileId` 的别名或改为内部函数，但若 `hand.ts` 里 `tileCode` 被外部引用要保留）、`tileSuit`、`tileRank`、`isHonor`、`isRun`、`isTriplet`、`decomposeHand`、`isWinningHand`、`isSevenPairs`、`WinResult`、`Meld`、`Tile`。
- **注意**：`src/rules/tilemap.ts` 也引用了 `Tile, tileKey, isRedDragon`，如果你把 `tilemap.ts` 的功能合并进 `tiles.ts` 或 `ids.ts`，可以**删除 `tilemap.ts`**（前提是没有其他文件 import 它）。
- `isWinningHand` 需支持：标准型、七对子、十三幺；`Meld` 的 `type` 用 `'chi' | 'pon' | 'kan'`（现有 game 层用这个）。
- 长度校验：concealed 必须是 `3 * (4 - meldCount) + 2` 张。

### 任务 C：删除旧模型残留
- `src/rules/tilemap.ts`：如果其所有导出都已在别处有等价实现，删除该文件并修掉所有 import。**优先做法**：把 `indexLabel`（"1万"）等展示辅助并入 `tiles.ts` 或 `ids.ts`。
- 旧的 `src/tiles/wall.ts`（对象版）与 `src/tiles/index.ts`：`index.ts` 当前 `export * from './tiles'; export * from './wall';`，但 `wall.ts` 已被我删除（对象版）。你要**新建字符串版 `src/tiles/wall.ts`**，提供：
```ts
export function shuffle<T>(arr: T[], rng?: () => number): T[]      // Fisher-Yates
export function dealWall(wall: Tile[], dealerIndex: number, players: number): { hands: Tile[][]; doraIndicators: Tile[] }
export function buildWall(rng?: () => number, players?: number): { hands: Tile[][]; wall: Tile[]; deadWall: Tile[]; dealerIndex: number }
export function drawTile(wall: Tile[]): { wall: Tile[]; tile: Tile | null }
export function drawTiles(wall: Tile[], n: number): { wall: Tile[]; tiles: Tile[] }
```
  洗牌必须支持注入 rng（可复现）。

### 任务 D：修复 `src/rules/ruleset.ts`
编译报错显示这些缺失：
- `DEFAULT_RULES`（不是 `DEFAULT_RULESET`）—— `scripts/simulate.ts` 需要
- `RULE_PRESETS` —— 三档预设（宽松档/默认档/严档），依据 `docs/RULES.md` 第 4/5/8/12 节
- `YAKU_NAMES` —— 番型名映射
- `RuleSet` 缺字段：`lockAfterPass`（吃碰后锁定，强制吃碰档用）、`dealerRepeatMinFan`（连庄门槛）
- `RuleSet` 里 `mustMeld` 已有
- `scoring` 里需要 `cap`、`base`、`dealerMultiplier`

先读 `docs/RULES.md` 第 4/5/8/9/12 节，按文档定义三档预设的**具体数值**，不要自创。

### 任务 E：修复 `src/game/state.ts`
编译报错：`GameState` 缺 `legalCallsFor` 方法（`src/ai/player.ts` 在用）。
按引擎其它部分（`src/game/actions.ts`、`src/game/engine.ts`）已有的约定实现它——先读那三个文件搞清楚调用方期望的签名。

### 任务 F：修 `src/ai/shanten.ts` 与 `src/game/actions.ts` 的类型错误
- `shanten.ts` 第 80-83 行把 string 赋给了 `Tile`（现在 Tile 就是 string，所以这**应该已经自动修好**）
- `actions.ts` 第 73 行同理
- `actions.ts` 第 81-82 行的算术错误要修

### 任务 G：修 `scripts/simulate.ts`
- `Cannot find name 'process'`：装 `@types/node` 并在 tsconfig 加 `"types": ["vite/client", "node"]`
- 或者改用不依赖 node 全局的方式。**优先装 @types/node**（简单可靠）。

### 任务 H：修测试
`tests/hand.test.ts`（从对象版拷过来的）里有 **2 个测试本身写错了**：
1. `标准型和牌：123万 456万 789万 123筒 + 55条` —— 注释说要 `55条`，实际写成了 `T(5), S(5)`（5筒+5条），应该改成 `S(5), S(5)`（5条+5条）才能构成对子
2. `标准型和牌：字牌将` —— 写的 14 张牌凑不出"字牌将"，需要重新设计一组能和的牌（例如 `W1W2W3 P1P2P3 S1S2S3 + 东东`）

修好后所有测试应通过。同时检查 `tests/tiles.test.ts`（291 行，很大）是否与新模型一致。

### 任务 I：随机回归测试（阶段 3 质量门）
新增 `tests/regression.test.ts`：
- 用固定 seed 生成 1000 副随机 14 张手牌，统计可判和的比例 > 0 且 < 0.15（经验值）
- 同一 seed 两次运行结果完全一致
- **独立性质校验**：任何判为 win 的手牌，用**独立写的**校验函数（不复用被测函数）验证恰好能拆成 4 面子 + 1 对
- 随机 100 局完整对局（用 `src/game/engine.ts`），验证不崩溃、不出现非法状态（每家手牌数合法、牌总数守恒）

## 约束
- TypeScript strict，**禁止 `any`**
- 禁止 `??` `?.`（保持与项目现有风格一致——如果现有代码里已有 `??` 就保留，但**新写的代码**请避免；注意 `src/tiles/tiles.ts` 里 countMap 用了 `??`，保留）
- 所有导出函数写中文注释
- 不要 `npm install` 任何运行时依赖；`@types/node` 是 devDependency，可以装
- 只能读写 `/home/agentuser/projects/shanghai-mahjong/` 内的文件（`/tmp/mj_snapshot_pre_migration/` 只读参考）

## 验收（必须全部执行并在报告里贴出输出）

```bash
cd /home/agentuser/projects/shanghai-mahjong
npx tsc --noEmit        # 必须零错误
npx vitest run          # 必须全绿
npm run build           # 必须成功
```

三条全部通过。报告里贴：
1. `tsc` 输出（应为空）
2. `vitest` 的 Test Files / Tests 汇总行
3. `npm run build` 的结尾几行
4. 简述你为迁移做的关键决策（尤其：`tilemap.ts` 是否删除、`hand.ts` 与 `decompose.ts` 的职责是否重叠如何处理）

完成后输出 `MIGRATION_DONE`。
