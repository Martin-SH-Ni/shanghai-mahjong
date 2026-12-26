# TASK B — 修复基线：tsc 全绿 + vitest 全绿

项目目录：`/home/agentuser/projects/shanghai-mahjong/`

## 硬约束
- 只能读写 `/home/agentuser/projects/shanghai-mahjong/` 内的文件。禁止访问其他路径。
- 不许 `npm install`（node_modules 已就绪）。
- 只改本任务书「允许修改的文件」列出的文件；其它文件只读。
- 不要重构核心逻辑（src/game/*、src/rules/yaku.ts、src/rules/scoring.ts、src/rules/decompose.ts、src/rules/ruleset.ts、src/tiles/tiles.ts、src/ai/* 视为只读，除非本任务书明确要求）。
- 全部注释与文案用中文。

## 背景：当前权威数据模型
`src/tiles/tiles.ts`（只读，勿改）导出：
```ts
export type Suit = 'm' | 'p' | 's' | 'z';
export type Tile = string;      // 例如 'm1' 'p5' 'z3'（z1..z7 = 东南西北中发白）
export const SUIT_ORDER: Suit[];      // ['m','p','s','z']
export const HONOR_NAMES: string[];   // ['东','南','西','北','中','发','白']
export const SUIT_LABEL: Record<Suit,string>;
export const HONOR_TILES: Tile[];     // ['z1'...'z7']
export function fullDeck(): Tile[];                       // 136 张
export function suitOf(t: Tile): Suit;
export function rankOf(t: Tile): number;                  // 字牌 z1→1 … z7→7
export function isHonor(t: Tile): boolean;
export function isTerminal(t: Tile): boolean;             // 数牌 1 或 9
export function isSimple(t: Tile): boolean;               // 数牌 2..8
export function isSuited(t: Tile): boolean;
export function tileLabel(t: Tile): string;               // '3万' '东'
export function tileKey(t: Tile): number;
export function sortTiles(tiles: Tile[]): Tile[];
export function countTiles(tiles: Tile[]): Map<Tile, number>;
export function mulberry32(seed: number): () => number;
export function shuffle<T>(arr: T[], rng?: () => number): T[];
```

## 任务清单

### B1. 修复 `src/tiles/index.ts`
当前内容引用了已删除的 `./rng` 和 `./wall`，导致 tsc 报 TS2307。
改为只导出存在的模块：
```ts
export * from './tiles';
export * from './ids';
```
（`src/tiles/ids.ts` 存在且导出 tileId/ID_COUNT/idToTile/idRank/idSuit/isHonorId/isTerminalId/idToLabel。）

### B2. 重写 `tests/tiles.test.ts`
该文件目前针对**已废弃的对象式 Tile 模型**（`t.type === 'suit'` / `t.suit` / `t.rank` / `t.honor`），与现行 string 模型完全不兼容，且引用了不存在的 `createWall/buildWall/dealWall/tileCount/countMap/isRedDragon`。
**整文件重写**，改为针对现行 string 模型的测试，覆盖：
1. `fullDeck()` 长度为 136；含 34 种牌、每种恰好 4 张（用 countTiles 统计）。
2. `fullDeck()` 中每个 'z' 开头牌恰好 7 种 × 4 张。
3. `suitOf/rankOf/isHonor/isTerminal/isSimple`：例如 `suitOf('m5')==='m'`、`rankOf('z7')===7`、`isHonor('z1')===true`、`isTerminal('m9')===true`、`isTerminal('m5')===false`、`isSimple('m2')===true`、`isSimple('z1')===false`。
4. `tileLabel`：'m1'→'1万'、'p5'→'5筒'、's9'→'9条'、'z1'→'东'、'z5'→'中'、'z7'→'白'。
5. `sortTiles`：对乱序数组排序后，顺序为 万1..万9 → 筒1..筒9 → 条1..条9 → 东南西北中发白；且不改变原数组。
6. `countTiles`：统计多张相同牌的张数正确；空数组返回空 Map。
7. `mulberry32(seed)`：同 seed 两次调用序列相同；不同 seed 序列不同；输出恒在 [0,1)。
8. `shuffle`：返回新数组不修改入参；长度不变；元素集合不变。
9. `tileKey`：'m1' < 'm2' < 'm3' < 'p1' < 'z1'（即万<筒<条<字，字牌按 z1<z2…）。

### B3. 修复 `tests/shape-edge.test.ts`
该文件用了 `describe` / `it` 但没 import（tsconfig 的 `types: ["vitest/globals"]` 在 vitest 运行时未开启 globals）。
在最上面加上：
```ts
import { describe, it, expect } from 'vitest';
```
然后检查文件其余部分是否引用了不存在的导出（如 `isQiduiShape` / `isShisanyaoShape` / `isQuanbukaoShape` —— 这三个**存在于** `src/rules/yaku.ts`，签名 `(...tiles: Tile[]) => boolean`，OK）。
如果测试内容与 `src/rules/yaku.ts` 实际行为不符（例如 `isQiduiShape` 对 '4 张相同 + 5 组对子' 的期望），**以 yaku.ts 的实际实现为准调整测试断言**，并在文件顶部注释说明。但不要修改 `src/rules/yaku.ts`。

### B4. 修复 `scripts/simulate.ts`
- `process` 无类型 → 不许装 @types/node。改法：在文件顶部加 `declare const process: { exit(code?: number): never };`，并把 tsconfig 的 `types` 数组改为 `["vitest/globals", "node"]`？—— **不行**，会因缺 @types/node 报错。
  正确做法：保持 tsconfig `types` 不变，在 `scripts/simulate.ts` 里加局部声明：
  ```ts
  declare const process: { exit(code?: number): never; argv: string[] };
  ```
- 同时核对脚本里用到的导入名是否与 `src/rules/ruleset.ts` 实际导出一致：实际导出 `DEFAULT_RULES` / `RELAXED_RULES` / `STRICT_RULES` / `RULE_PRESETS` / `DEFAULT_YAKU_FAN` / `YAKU_NAMES` / 类型 `RuleSet` / `RonMode`。**没有 `DEFAULT_RULESET`**。
- 核对 `src/game/engine.ts` 的实际 API：`new Game(rules?, seed?)`、`.start()`、`.state`、`.legalCalls(seat)`、`.legalSelfActions(seat)`、`.legalDiscards(seat)`、`.perform(seat, action)`、`.checkWin(seat, selfDraw)`、`.nextRound()`、`on(fn)`。
- 核对 `src/game/auto.ts` 导出 `playAutoRound(game, maxSteps?)`。
- 脚本目标：跑 N 局全自动对局（建议 N=200），统计每局和牌家数、番数分布、平均番数、流局率、最终四家分数差；用 `console.log` 输出中文汇总报表。
- 脚本必须能真实跑通：`npx tsx scripts/simulate.ts` 无异常退出。

### B5. 清理临时文件
删除：`dbg.ts`、`dbg2.ts`（若存在）、`TASKA.md`、`TASK_A.md`、`TASK.md`（若存在）。
保留：`docs/RULES.md`、`docs/_task_*.md`。
另外在 `.gitignore` 中追加 `.opencode/`（若尚未忽略）。

### B6. 验收（必须全部通过）
依次执行并确保全部成功：
1. `npx tsc --noEmit` → **零错误输出**（退出码 0）。
2. `npx vitest run` → **全部测试通过**，无 failed suite，输出 `Test Files 6 passed`、`Tests` 全绿。
3. `npx tsx scripts/simulate.ts` → 正常输出中文统计报表并正常退出（若模拟有 bug 导致的死循环/异常，要修 `src/game/*` 或 `src/ai/*` 中真实存在的缺陷；但改动要最小）。
4. `npm run build` → 成功产出 `dist/`（注意：`npm run build` 脚本是 `tsc --noEmit && vite build`，vite build 需要 `index.html` 存在——已存在，且引用 `/src/main.ts`，但 `src/main.ts` **当前不存在**，会导致 build 失败。

   → 因此 B6.4 还需要你**新建 `src/main.ts`** 作为最小可运行入口（允许修改/新建的文件：`src/main.ts`）：
   - 内容：一个最小但真实的入口，import `Game` 与 `DEFAULT_RULES`，创建一局、绘制到 `index.html` 里的 `<canvas id="game">`（宽 508 高 240）——用 Canvas 2D 画出四家手牌张数、庄家标记、当前回合、最近事件文字即可（占位级美术，阶段 5 再做完整界面）。
   - 不得抛异常；`npm run build` 必须成功。

## 输出
全部完成后，最后一行打印：`TASK_B_DONE`（若某项未通过则打印 `TASK_B_FAILED: <原因>`）。
