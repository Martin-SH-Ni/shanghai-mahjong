# 任务 A：清理死文件 + 修复类型错误

⚠️ 只能读写 `/home/agentuser/projects/shanghai-mahjong/` 内的文件。禁止访问其他路径。
不要运行 `npm install`。不要修改 `src/rules/` `src/game/` `src/tiles/tiles.ts` `src/tiles/ids.ts` 下的任何逻辑。

## 1. 删除死文件（这些文件完全没人 import，已被新模块取代）
```
git rm src/tiles/tile.ts src/tiles/wall.ts src/tiles/rng.ts dbg.ts
```

## 2. 重写 `src/main.ts`（当前引用了不存在的 `createFullWall`，导致 tsc 报错）

写入下面完整内容：
```ts
import { fullDeck } from './tiles/tiles';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('canvas 2d context unavailable');

const deck = fullDeck();
ctx.fillStyle = '#0a0f14';
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.fillStyle = '#00d4aa';
ctx.font = '12px monospace';
ctx.fillText(`SH MAHJONG / tiles=${deck.length}`, 8, 16);
```

## 3. 修 `src/game/actions.ts` 的类型错误

当前第 19-21 行附近把 `suitOf(t)`（类型 `Suit = 'm'|'p'|'s'|'z'`）传给了只接受 `'m'|'p'|'s'` 的 `tileOf`。

只做这一处修改：把文件里 `function tileOf(s: 'm' | 'p' | 's', r: number): Tile {` 这一行
改成下面这一行（其余一律不动）：

```ts
function tileOf(s: 'm' | 'p' | 's' | 'z', r: number): Tile {
```

## 4. 验收

在 `/home/agentuser/projects/shanghai-mahjong` 执行：
```
npx tsc --noEmit && npx vitest run
```
必须零错误、测试全绿。若 `tsc` 仍有报错，把报错原文修掉（只允许改 `src/main.ts` 和 `src/game/actions.ts`）。

完成后只输出一行：`TASK_A_DONE`
