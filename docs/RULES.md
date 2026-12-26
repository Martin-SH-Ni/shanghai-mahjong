# 上海敲麻 — 规则定稿 v1.1

> 日期：2026-12-26 ｜ 状态：**已实现，待主人确认歧义点默认值**
> 本文档是引擎行为的唯一真相源。引擎所有规则行为通过 `RuleSet` 配置注入，**不得在逻辑中硬编码**。
> 实现位置：`src/rules/ruleset.ts`（配置）、`src/rules/yaku.ts`（番型判定）、`src/rules/scoring.ts`（结算）。

---

## 0. 一句话总结

四人麻将，136 张牌（无花牌），**必须吃碰**（敲麻），自摸荣和均允许，含十三幺/七对子/全不靠，庄家连庄黄庄，圈钱制封顶计分。

---

## 1. 牌与牌墙

| 项 | 值 | 实现 |
|---|---|---|
| 牌数 | 136 张 | `src/tiles/tiles.ts` `fullDeck()` |
| 数牌 | 万/筒/条 各 1–9，每种 4 张 = 108 张 | `m1`..`m9` / `p1`..`p9` / `s1`..`s9` |
| 字牌 | 东 南 西 北 中 发 白，各 4 张 = 28 张 | `z1`..`z7` |
| 花牌 | **无** | — |
| 牌墙 | 无王牌/海底/吃碰加牌等特殊牌 | `src/tiles/wall.ts` |
| 发牌 | 每家 13 张，庄家 14 张，庄家先出牌 | `src/game/state.ts` `deal()` |
| 摸牌 | 从牌墙头部取；杠后补牌从尾部取 | `drawTile()` |
| 洗牌 | mulberry32 可注入随机源，支持复现 | `src/tiles/rng.ts` |

**牌型编码**：`Tile` 为字符串（如 `'m1'`、`'z5'`）。为便于计数，另有 0..33 整数索引（`src/tiles/ids.ts`）：
万 1–9 → 0..8 ｜ 筒 1–9 → 9..17 ｜ 条 1–9 → 18..26 ｜ 字牌 → 27..33。

---

## 2. 番型表

番数由 `RuleSet.yakuFan` 映射，键名与 `YAKU_NAMES` 一致。

### 2.1 基础番

| 番型 key | 中文 | 条件 | 默认番数 |
|---|---|---|---|
| `pinghu` | 平胡 | 无特殊番的标准型 | 0（见 §2.4） |
| `duanyaojiu` | 断幺九 | 无一/九、无字牌 | 1 |
| `qidui` | 七对子 | 7 种不同牌各成对（暗牌，无副露） | 1 |
| `quanbukao` | 全不靠 | 4 刻 + 1 对，同门内无连续点数 | 1 |
| `shisanyao` | 十三幺 | 13 种幺九字牌各一 + 其中一种成对 | 8 |

### 2.2 副露/花色番

| 番型 key | 中文 | 条件 | 默认番数 |
|---|---|---|---|
| `pengpenghu` | 碰碰胡 | 4 组皆为刻子/杠 | 2 |
| `qingyise` | 清一色 | 单一数牌花色，无字牌 | 4 |
| `hunyise` | 混一色 | 单一数牌花色 + 字牌 | 2 |
| `ziyise` | 字一色 | 全部字牌 | 8 |
| `quandaoyao` | 全带幺 | 每组都含幺九或字牌 | 2 |
| `huntuolou` | 混老头 | 全部为一/九（无字牌） | 2 |
| `sancesabugao` | 三色三步高 | 三门顺子起点连续 | 3 |
| `yisesanbugao` | 一色三步高 | 同门三个连续起点顺子 | 6 |
| `qixingguiwei` | 七星归位 | 七种字牌各恰好一张 | 8 |

### 2.3 场合番

| 番型 key | 中文 | 条件 | 默认番数 |
|---|---|---|---|
| `zimo` | 自摸 | 自己摸牌和牌 | 1 |
| `gangshangkaihua` | 杠上开花 | 杠后补牌自摸 | 1 |
| `haidilaoyue` | 海底捞月 | 最后一张牌自摸 | 1 |
| `qiangganghu` | 抢杠胡 | 荣和他人补杠 | 1 |
| `miaoshouhuichun` | 妙手回春 | 荣和牌墙最后一张 | 1 |

### 2.4 番数叠加与特殊型

- 普通番型之间**全部叠加**（清一色 4 + 碰碰胡 2 = 6 番）。
- **十三幺 / 七对子 / 全不靠** 为特殊型：满足时只计该型番数 + 场合番，不与普通番叠加。
- 字一色优先于七对子判定（`evaluateWin` 中先判 `allHonorHand`）。
- **最低和牌番数**：默认档 `minFanToWin = 0`（平胡可和）；严档 `minFanToWin = 1`。
- **封顶**：默认档不封顶（`maxFan = 99`）；严档 `maxFan = 8`；计分层另有 `scoring.cap = 8`（台数上限）。

---

## 3. 吃碰杠规则

| 动作 | 条件 | 实现要点 |
|---|---|---|
| 吃 | 仅能吃上家打出的数牌；**幺九不能吃** | `src/game/actions.ts` `generateCalls()` |
| 碰 | 任意家打出自己对子 | 同上 |
| 明杠 | 任意家打出自己三张 | 同上 |
| 暗杠 | 手握四张 | `generateSelfActions()` |
| 补杠 | 已碰后摸到第四张 | `generateSelfActions()` |
| 红中 | 可碰、不可吃 | 字牌天然不生成吃组合 |
| 抢杠 | 补杠时可被荣和 | `WinContext.robKan`，默认允许 |
| 杠后 | 杠后补牌，杠者继续出牌 | `Game.afterMeld()` |

**敲麻核心**：能吃能碰能杠时必须鸣牌。引擎用 `RuleSet.mustMeld` 开关表达；严档为 `true`。

---

## 4. 和牌类型

| 类型 | 是否允许 | 开关 |
|---|---|---|
| 自摸 | 允许 | `allowSelfDraw` |
| 荣和 | 允许 | `allowRon` |
| 门前清 | **无此概念**（敲麻不区分） | — |
| 抢杠和 | 允许 | `WinContext.robKan` |
| 流局 | 允许（牌墙摸完未和），无听牌罚符 | — |
| 七对 / 十三幺 / 全不靠 | 允许 | `yakuFan` |

---

## 5. 庄家与连庄（黄庄）

| 项 | 规则 | 实现 |
|---|---|---|
| 起庄 | 开局定庄家（默认 0 号位/东） | `GameState.dealer` |
| 庄家 | 14 张，先出牌 | `deal()` |
| 连庄 | 庄家和牌 → 继续连庄（黄庄），不轮换 | `dealerRepeatMinFan` |
| 闲家和牌 | 庄家下庄，下家坐庄（顺时针） | `Game.nextRound()` |
| 圈风 | 连庄第 1 圈东 → 2 南 → 3 西 → 4 北 | `GameState.roundWind` |
| 连庄加倍 | 默认关闭 | `dealerBonusEnabled` |

---

## 6. 计分（圈钱制）

| 项 | 值 | 实现 |
|---|---|---|
| 底分 | 1 分 | `scoring.base` |
| 台数 | `max(1, 番数)` | `fanToTai()` |
| 台数上限 | 8 台 | `scoring.cap` |
| 自摸 | 三家各付 1 台给和牌者（闲家不互付） | `settle()` selfDraw 分支 |
| 荣和一炮一吃 | 点炮者赔双倍 | `ronMode='one'` |
| 荣和一炮两吃 | 两家各收 1 台，点炮者赔 2 份 | `ronMode='two'` |
| 点炮包三家 | 三家各付 1 台 | `ronMode='all'` |
| 连庄加倍 | 默认关闭 | `dealerBonusEnabled` |

---

## 7. 歧义点清单（各家规则不同 + 本项目默认值）

**这些是唯一需要主人拍板的地方。** 引擎已做成三档预设，切换即时生效。

| # | 歧义点 | 默认档 | 宽松档 | 严档 | 引擎开关 |
|---|---|---|---|---|---|
| 1 | 是否允许自摸 | 允许 | 允许 | 允许 | `allowSelfDraw` |
| 2 | 是否允许荣和 | 允许 | 允许 | 允许 | `allowRon` |
| 3 | 是否必须吃碰 | 否 | 否 | **是** | `mustMeld` |
| 4 | 红中能否吃 | 不可吃，可碰 | 同 | 同 | `specialTiles.redDragon` |
| 5 | 七对子是否有 | 有 | 有 | 有 | `yakuFan.qidui` |
| 6 | 十三幺是否有 | 有 | 有 | 有 | `yakuFan.shisanyao` |
| 7 | 平和算不算番 | 不算（但可和） | 同 | **算 1 番，最低 1 番** | `minFanToWin` / `yakuFan.pinghu` |
| 8 | 幺九能否吃 | 不可吃 | 不可吃 | 不可吃 | 硬规则（吃生成时排除幺九） |
| 9 | 抢杠是否允许 | 允许 | 允许 | 允许 | `WinContext.robKan` |
| 10 | 计分封顶 | 台数封顶 8 台 | 同 | 番数封顶 8 番 | `scoring.cap` / `maxFan` |
| 11 | 连庄是否加倍 | 不加倍 | 不加倍 | **加倍** | `dealerBonusEnabled` |
| 12 | 杠上开花/海底算番 | 各 1 番 | 同 | 同 | `yakuFan` |
| 13 | 一炮几家吃 | 一炮两吃 | **一炮一吃** | **点炮包三家** | `ronMode` |
| 14 | pass 后该牌锁定 | 是 | 是 | 是 | `lockAfterPass` |

> **我的建议**：默认档（`ronMode='two'` 一炮两吃、`minFanToWin=0` 平胡可和）最接近线下上海敲麻。
> 若主人觉得新手局太难，用宽松档；想体验"敲麻硬核"用严档。

---

## 8. 引擎接口约定

```ts
interface RuleSet {
  id: string;
  name: string;
  mustMeld: boolean;              // 有吃碰是否强制
  minFanToWin: number;            // 最低和牌番数，0 = 平胡可和
  maxFan: number;                 // 番数封顶，99 = 不封顶
  allowSelfDraw: boolean;
  allowRon: boolean;
  ronMode: 'one' | 'two' | 'all';
  specialTiles: { redDragon: 'chi' | 'pon' | 'none' };
  meldBonus: { chi: number; pon: number; kan: number; concealedKan: number };
  scoring: { base: number; cap: number; dealerMultiplier: number };
  yakuFan: Record<string, number>;
  dealerRepeatMinFan: number;
  dealerBonusEnabled: boolean;
  lockAfterPass: boolean;
}
```

预设导出：`DEFAULT_RULES`（默认档）、`RELAXED_RULES`（宽松档）、`STRICT_RULES`（严档）、`RULE_PRESETS`（三者数组）。

---

## 9. 已知实现差异（与本文档的对照）

| 项 | 文档描述 | 实现现状 |
|---|---|---|
| 番型完整度 | — | 基础番/花色番/场合番已实现；**九莲宝灯、四暗刻/四暗杠、三杠、混全顺子、一条龙、豪华七对 尚未实现**（需在 `yaku.ts` 补） |
| 番数→台数 | 番数即台数 | 实现为 `max(1, fan)`，封顶走 `scoring.cap` |
| 庄家圈风 | 1东2南3西4北 | `roundWind` 字段已存在，递增逻辑待接完整 |

> 上述未实现项在阶段 7 收尾时补齐，或由主人确认「本期不做」。
