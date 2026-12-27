# 敲牌机制（Knock / 锁张）— 规则补充

> 来源：8月旧版联机项目 `/home/agentuser/mahjong/server/src/gameLogic.js` v2.0 实测实现 +
> 8月邮件《上海敲麻微信小程序程序思路》「敲牌机制（上海敲麻核心）」章节
> 补入时间：2026-12-26（v1.1 之后，作为 v1.2 补充）

---

## 0. 为什么必须补

「敲麻」得名于**敲牌**。这是本玩法区别于普通上海麻将的核心机制，
但 v1.0 开发计划书与 RULES.md v1.1 均未提及，属于规则漏洞。

---

## 1. 敲牌定义

| 项 | 取值 |
|---|---|
| 触发时机 | 玩家手牌为 13 张（尚未摸牌）时 |
| 触发条件 | 手牌**已经是听牌状态**（用任意一种胡牌方式可和） |
| 效果 | 锁定当前手牌，此后只能打出被锁定的牌 |
| 番数 | 敲牌本身算 **1 番**（只有敲了才能胡，所以必计一番） |

### 1.1 判定逻辑（照搬旧项目 `canKnock`）

```ts
canKnock(tiles: Tile[], melds: Meld[]): boolean {
  if (tiles.length !== 13) return false;      // 必须尚未摸牌
  return isWinningHand(tiles, melds, ...)      // 已听牌
}
```

### 1.2 锁张语义（照搬旧项目 `executeKnock`）

```ts
executeKnock(player) {
  player.knocked = true;
  player.lockedTiles = [...player.tiles];   // 快照锁张
  return player;
}
```

**后续副露的牌自动加入锁定集合**（旧项目 `executeChi`/`executePeng` 中均有此逻辑）：
- 吃/碰后，被吃碰的牌加入 `lockedTiles`
- 杠后同理

**打牌时必须从锁定集合中选**（旧项目 `executeDiscard` 中校验）：
```ts
if (player.knocked && !player.lockedTiles.includes(discarded)) {
  return { ok: false, reason: '已敲牌，只能打锁定的牌' };
}
```

---

## 2. 交互流程

```
玩家摸牌前（13张手牌）
  ├─ 手牌已听牌 → 可选择「敲」或「不敲」
  │    ├─ 敲 → lockedTiles = 当前手牌快照，此后只能打锁定牌
  │    └─ 不敲 → 正常摸牌，锁定集合保持不变
  └─ 手牌未听牌 → 不可敲
```

敲牌后玩家的目标是**尽快和掉这副锁定的牌**，不能再改换手牌。

---

## 3. 与现有规则的关系

| 关系 | 说明 |
|---|---|
| 番型 | 新增番型 `qiaopai`（敲牌）+1 番 |
| 与 mustMeld | 独立。敲麻要求必须吃碰，但敲牌是「锁手」不是「副露」 |
| 与听牌 | 敲牌的前提就是听牌，因此敲牌后必然能胡（除非被人抢杠/海底等特殊情况） |
| 与流局 | 敲牌玩家若牌墙走完仍未和牌，则与其他玩家一起荒庄 |

---

## 4. RuleSet 新增字段

| 字段 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `allowKnock` | boolean | true | 是否启用敲牌机制 |
| `knockRequiresReadyHand` | boolean | true | 是否要求「已听牌」才能敲（true=严格，旧项目行为） |
| `knockFan` | number | 1 | 敲牌番数 |

---

## 5. 番型表补充

| 番型 | 番数 | 说明 |
|---|---|---|
| 敲牌 | 1 | 敲牌后和牌必计 |

---

## 6. 实现要点清单（供 OC 使用）

1. `src/game/state.ts` 的 `PlayerState` 增加 `knocked: boolean` 与 `lockedTiles: Tile[]`
2. `src/rules/ruleset.ts` 增加上述 3 个 RuleSet 字段 + `qiaopai: 1` 进 `yakuFan`
3. `src/rules/yaku.ts`：在番型计算里，若 `context.knocked` 为真则加 `qiaopai` +1
4. `src/game/actions.ts`：
   - 新增 `KNOCK` 动作类型
   - 动作合法性：13 张 + 已听牌 + 未敲过
   - 执行：设置 `knocked=true`，`lockedTiles = [...hand]`
   - 吃/碰/杠执行后，若 `knocked` 则把新副露的牌加入 `lockedTiles`
   - 打牌动作：若 `knocked` 且打出的牌不在 `lockedTiles` → 拒绝
5. `src/ai/`：AI 在能敲时可以选择敲（启发式：敲牌风险低，直接锁定听牌）；被敲后只从 lockedTiles 里选牌
6. 渲染层：已敲牌玩家的手牌要显示锁定视觉（描边/锁图标）

---

## 7. 待主人确认的点

| # | 问题 | 我的建议 |
|---|---|---|
| 1 | 是否启用敲牌机制 | **启用**（这是玩法名称的来源，缺了就不是敲麻） |
| 2 | 敲牌是否必须「已听牌」才能敲 | **必须**（旧项目行为，且不敲无意义） |
| 3 | 敲牌番数 | **1 番**（旧项目行为） |
| 4 | 敲牌后是否仍可吃碰杠 | **可以，但副露的牌自动进入锁定集合**（旧项目行为） |

---

*补充文档 · 2026-12-26*
