你是一个资深 TypeScript 游戏工程师。请在 /home/agentuser/projects/shanghai-mahjong 内，把规则默认值对齐到「上海敲麻」通行玩法。

## 唯一依据
/home/agentuser/projects/shanghai-mahjong/docs/RULES.md （v1.1，199行）。**先完整读它，以它为准**。
补充规则：/home/agentuser/projects/shanghai-mahjong/docs/KNOCK_RULE.md（敲牌机制，本次也一并实现）。

## 项目目标（主人已确认）
- **Mac 上运行的单机版麻将游戏**，纯前端，不需要服务器、不需要联网。
- 规则由我们自己定，取网上通行的上海敲麻玩法。

## 本次任务范围（**只做规则层，不要碰渲染/音效/UI**）
1. **对齐 RuleSet 默认值**：`src/rules/ruleset.ts` 的 `DEFAULT_RULES` 改为敲麻通行玩法默认值：
   - 牌数 136（无花牌）—— 当前实现已是 136 张，核对确认即可
   - 封顶 16 番（`maxFan: 16`），不是当前的 99 或 8
   - 七对子 2 番、十三幺 3 番（按 RULES.md）
   - 红中不可吃（可碰）—— `specialTiles.redDragon: 'pon'`
   - 必须吃碰：`mustMeld: true`（敲麻硬核特征，RULES.md 默认档按此实现）
   - 幺鸡 = 1筒/9筒（边张），不是红中
2. **实现敲牌机制（KNOCK_RULE.md）**：
   - `RuleSet` 新增 `allowKnock` / `knockRequiresReadyHand` / `knockFan`
   - `PlayerState` 新增 `knocked` / `lockedTiles`
   - `src/game/actions.ts` 新增 KNOCK 动作 + 打牌锁张校验
   - `src/rules/yaku.ts` 增加 `qiaopai` 番（+1）
   - AI 能敲时可选敲，被敲后只从 lockedTiles 选牌
3. **补齐 RULES.md §9 列出的未实现番型**（至少补）：九莲宝灯、四暗刻、四暗杠、三杠、混全顺子、一条龙、豪华七对
4. **测试**：`tests/**` 补齐上述所有规则的单元测试。

## 硬性要求
1. **先跑 `npx vitest run` 记录基线通过数**（应为 53）。
2. 每改一个文件跑 `npx tsc --noEmit`。
3. 结束时 `npx vitest run` **必须全绿**，通过数 >= 53 + 新增测试数。
4. 用最小化 patch 修改，不要整文件重写。
5. 不要动：docs/、package.json、vite.config.ts、tsconfig.json、src/render/、src/audio/、src/ui/。
6. 完成后 `git add -A && git commit -m "feat(rules): 对齐上海敲麻通行规则 + 实现敲牌机制"`.

## 输出
简短总结：改了哪些文件、每处改了什么、测试通过数、commit hash。

现在开始动手，不要先问问题。
