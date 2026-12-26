# TASK A — 修复编译错误 + 清理双牌型模型

项目目录：`/home/agentuser/projects/shanghai-mahjong/`

⚠️ 硬约束：
- 只能读写 `/home/agentuser/projects/shanghai-mahjong/` 内的文件。禁止访问 `/home/agentuser/` 下其他路径（尤其 `~/.opencode`、`~/projects` 之外的地方），禁止访问 `/tmp/shmj`、`/tmp/shmahjong`。
- 不许 `npm install`。
- 只改下面明确列出的文件，其他一律不动。

## 背景

项目里存在**两套并存的牌型模型**，必须统一到 **字符串模型**（`src/tiles/tiles.ts`，Tile = 'm1'|'z7' 这种字符串）：

- 字符串模型：`src/tiles/tiles.ts`（`Tile = string`）、`src/tiles/ids.ts`、`src/tiles/rng.ts` —— **游戏引擎/规则层全部用它，保留**。
- 对象模型：`src/tiles/tile.ts`（`Tile = {kind,suit,rank}`）、`src/tiles/wall.ts`（依赖对象模型）—— **与引擎不兼容**，其中 `wall.ts` 的功能要迁到字符串模型上，`tile.ts` 直接删除。

`src/main.ts` 里 `import { createFullWall } from './tiles/tiles'` 不存在 → 改成正确用法。

## 任务 1：重写 `src/tiles/wall.ts`（字符串模型版）

**完整内容如下，原样写入**（覆盖现有文件）：

```ts
import type { Tile } from './tiles';
import { fullDeck, shuffle } from './tiles';

/**
 * 牌墙状态（不可变数据，推进牌墙通过返回新对象实现）。
 */
export interface Wall {
  /** 待摸区的牌，从数组末尾开始摸。 */
  readonly tiles: readonly Tile[];
  /** 牌河/王牌：保留在牌墙一端、不参与摸取的牌（海底捞月等特殊和牌用）。 */
  readonly deadWall: readonly Tile[];
  /** 已经摸出的牌，按摸出先后排列。 */
  readonly drawn: readonly Tile[];
}

/** 每位玩家起手牌数（不含庄家多摸的一张）。 */
const BASE_HAND_SIZE = 13;

/**
 * 创建牌墙。传入的牌数组不会被修改。
 */
export function createWall(tiles: Tile[]): Wall {
  return { tiles: [...tiles], deadWall: [], drawn: [] };
}

/**
 * 洗牌并构建牌墙。
 */
export function buildWall(rng: () => number = Math.random): Wall {
  return createWall(shuffle(fullDeck(), rng));
}

/**
 * 发牌：每人 13 张，庄家（hands[0]）多 1 张共 14 张。
 * 轮转发牌（一家一张循环），庄家拿最后一张。
 */
export function dealInitial(wall: Wall, seats: number): { wall: Wall; hands: Tile[][] } {
  if (!Number.isInteger(seats) || seats < 2 || seats > 4) {
    throw new Error(`非法人数: ${seats}`);
  }

  const remaining = [...wall.tiles];
  const drawn = [...wall.drawn];
  const hands: Tile[][] = [];
  for (let seat = 0; seat < seats; seat++) hands.push([]);

  const take = (): Tile | null => {
    const tile = remaining.pop();
    if (tile === undefined) return null;
    drawn.push(tile);
    return tile;
  };

  for (let round = 0; round < BASE_HAND_SIZE; round++) {
    for (let seat = 0; seat < seats; seat++) {
      const tile = take();
      if (tile === null) throw new Error('牌墙牌数不足，无法完成发牌');
      hands[seat].push(tile);
    }
  }

  const extra = take();
  if (extra === null) throw new Error('牌墙牌数不足，无法完成发牌');
  hands[0].push(extra);

  return { wall: { tiles: remaining, deadWall: [...wall.deadWall], drawn }, hands };
}

/**
 * 摸一张牌。牌墙为空时返回 tile = null。
 */
export function drawTile(wall: Wall): { wall: Wall; tile: Tile | null } {
  if (wall.tiles.length === 0) return { wall, tile: null };
  const remaining = [...wall.tiles];
  const tile = remaining.pop();
  if (tile === undefined) return { wall, tile: null };
  return {
    wall: { tiles: remaining, deadWall: wall.deadWall, drawn: [...wall.drawn, tile] },
    tile,
  };
}

/**
 * 连续摸多张牌（例如暗杠补牌）。牌墙不足时返回实际摸到的牌，不抛错。
 */
export function drawTiles(wall: Wall, n: number): { wall: Wall; tiles: Tile[] } {
  if (!Number.isInteger(n) || n < 0) throw new Error(`非法摸牌张数: ${n}`);
  const remaining = [...wall.tiles];
  const drawn = [...wall.drawn];
  const taken: Tile[] = [];
  for (let i = 0; i < n && remaining.length > 0; i++) {
    const tile = remaining.pop();
    if (tile === undefined) break;
    taken.push(tile);
    drawn.push(tile);
  }
  return { wall: { tiles: remaining, deadWall: wall.deadWall, drawn }, tiles: taken };
}

/**
 * 保留王牌：把牌墙另一端（数组前端）的 count 张牌移入牌河，不再参与摸牌。
 */
export function reserveDeadWall(wall: Wall, count: number): Wall {
  if (!Number.isInteger(count) || count < 0) throw new Error(`非法王牌张数: ${count}`);
  const keep = Math.min(count, wall.tiles.length);
  const deadWall = [...wall.deadWall, ...wall.tiles.slice(0, keep)];
  return { tiles: wall.tiles.slice(keep), deadWall, drawn: wall.drawn };
}
```

## 任务 2：删除 `src/tiles/tile.ts`

用 bash `rm src/tiles/tile.ts`。删除后确认没有任何文件 import 它（`grep -rn "from './tile'" src/` 应为空）。

## 任务 3：修复 `src/game/actions.ts` 的 Suit 类型错误

问题：`suitOf(t)` 返回 `Suit`（含 `'z'`），但 `tileOf` 只接受 `'m'|'p'|'s'`。

把 `src/game/actions.ts` 中吃牌那段（第 13~30 行附近）改成下面这样（其余部分不动）：

```ts
  // 吃：只能吃上家
  if (pend.from === (seat + 3) % 4 && !isHonor(t)) {
    const r = rankOf(t);
    const s = suitOf(t);
    if (s !== 'z' && r >= 2 && r <= 8) {
      const combos: Tile[][] = [
        [tileOf(s, r - 2), tileOf(s, r - 1), t],
        [tileOf(s, r - 1), t, tileOf(s + 1)],
        [t, tileOf(s, r + 1), tileOf(s, r + 2)],
      ];
      for (const combo of combos) {
        const need = combo.filter((x) => x !== t);
        if (hasAll(p.hand, need)) {
          out.push({ type: 'chi', tile: t, combo, seat });
        }
      }
    }
  }
```

**注意上面第 2 个 combo 我写错了一个字符，你要自己修正**：正确应为

```ts
        [tileOf(s, r - 1), t, tileOf(s, r + 1)],
```

（我故意留了一个 `s + 1` 的错误，你必须改成正确的 `s`。）最终这段必须完全等于：

```ts
  // 吃：只能吃上家
  if (pend.from === (seat + 3) % 4 && !isHonor(t)) {
    const r = rankOf(t);
    const s = suitOf(t);
    if (s !== 'z' && r >= 2 && r <= 8) {
      const combos: Tile[][] = [
        [tileOf(s, r - 2), tileOf(s, r - 1), t],
        [tileOf(s, r - 1), t, tileOf(s, r + 1)],
        [t, tileOf(s, r + 1), tileOf(s, r + 2)],
      ];
      for (const combo of combos) {
        const need = combo.filter((x) => x !== t);
        if (hasAll(p.hand, need)) {
          out.push({ type: 'chi', tile: t, combo, seat });
        }
      }
    }
  }
```

并且把文件底部的 `tileOf` 签名改为：

```ts
function tileOf(s: 'm' | 'p' | 's', r: number): Tile {
  return s + String(r);
}
```

（保持不变即可，只要调用点的 `s` 已被 TS 收窄为 `'m'|'p'|'s'` 就不报错。）

## 任务 4：修复 `src/main.ts`

当前内容引用了不存在的 `createFullWall`。把 `src/main.ts` **完整替换**为：

```ts
import { buildWall, dealInitial } from './tiles/wall';
import { createSeededRng } from './tiles/rng';
import { tileLabel, sortTiles } from './tiles/tiles';

const canvas = document.getElementById('screen') as HTMLCanvasElement | null;
if (canvas) {
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b0f14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#00d4aa';
    ctx.font = '12px monospace';
    ctx.fillText('SHANGHAI MAHJONG', 200, 24);
  }
}

// 命令行自检：发一次牌并打印各家手牌。
const wall = buildWall(createSeededRng(20261226));
const { hands } = dealInitial(wall, 4);
for (let seat = 0; seat < hands.length; seat++) {
  const label = sortTiles(hands[seat]).map(tileLabel).join(' ');
  // eslint-disable-next-line no-console
  console.log(`seat${seat}: ${label}`);
}
```

注意：`sortTiles` 与 `tileLabel` 必须从 `./tiles/tiles` 导入（这两个导出已存在）。若 `sortTiles` 不存在，请检查 `src/tiles/tiles.ts` 里的导出名并用实际存在的那个（`sortTiles` 应该存在）。

## 完成后必须运行

```bash
cd /home/agentuser/projects/shanghai-mahjong && npx tsc --noEmit && npx vitest run 2>&1 | tail -15
```

要求：**tsc 零错误**（注意：`src/rules/yaku.ts` 若有 `MeldSet` 的 `suit` 属性报错，也要修：把 `set.suit` 改成 `setSuit(set)`，该函数已存在）。**vitest 全部通过**（当前是 38 个测试通过，不能变少）。

## 最终输出

只输出一行标记：
- 全部通过 → `TASKA_DONE`
- 不通过 → `TASKA_FAIL` + 错误摘要
