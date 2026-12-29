# 上海敲麻（Shanghai Knock Mahjong）

上海敲麻离线单机麻将，Mac 本地运行，无服务器、无联机、无外部资源。

| 项 | 说明 | 依据 |
| --- | --- | --- |
| 玩法 | 上海敲麻，核心是「敲牌 / 锁张」机制 | `docs/KNOCK_RULE.md` |
| 形式 | 浏览器单机：1 名人类 vs 3 个 AI | `src/main.ts` `HUMAN = 0` |
| 渲染 | Canvas 2D 画牌桌与牌面，DOM 画 HUD | `src/render`、`src/ui` |
| 音效 | WebAudio 实时合成，不加载任何音频文件 | `src/audio/sound.ts` |
| 资源 | 不请求外部资源；`src/` 内无任何网络调用 | 全仓库无 `fetch` / `WebSocket` |

## 直接下载开玩（推荐，无需安装任何东西）

本仓库 `release/` 目录已放好成品，下载后双击即可在浏览器里玩，**不需要 Node.js、不需要 npm install、不需要起服务器**。

| 交付物 | 下载 | 用法 |
| --- | --- | --- |
| 单文件网页 | [`release/上海敲麻.html`](release/上海敲麻.html) | 下载后双击，浏览器直接开局 |
| macOS 应用 | [`release/上海敲麻-mac.zip`](release/上海敲麻-mac.zip) | 解压得到 `上海敲麻.app`，双击启动 |
| 应用内资源 | [`release/上海敲麻.app`](release/上海敲麻.app) | 已打包好的 `.app` 目录 |
| 单文件网页（Release 直链） | [shanghai-mahjong.html](https://github.com/Martin-SH-Ni/shanghai-mahjong/releases/download/v1.0.0/shanghai-mahjong.html) | GitHub Release v1.0.0 附件，下载后双击，浏览器直接开局 |
| macOS 应用 zip（Release 直链） | [shanghai-mahjong-mac.zip](https://github.com/Martin-SH-Ni/shanghai-mahjong/releases/download/v1.0.0/shanghai-mahjong-mac.zip) | GitHub Release v1.0.0 附件，解压得到 `.app`，双击启动 |

也可以直接打开 https://github.com/Martin-SH-Ni/shanghai-mahjong/releases/tag/v1.0.0 下载页。

单文件版把全部逻辑（渲染 / 规则引擎 / AI / 音效）内联进一个 HTML，
**零依赖、零外部请求**，双击后离线可玩。

如果不想用浏览器，`上海敲麻.app` 只是一个启动器，双击会用系统默认浏览器打开同一份 HTML。

## 环境要求

| 依赖 | 要求 | 查法 |
| --- | --- | --- |
| Node.js | ≥ 18（Vite 5 要求 ^18 或 ≥20） | `node -v` |
| npm | 随 Node 安装即可 | `npm -v` |
| 浏览器 | 支持 Canvas 2D、ES2020、WebAudio | 打开页面看是否正常出牌 |
| 系统 | macOS 本地运行（Linux 同样可跑） | — |

## 快速开始

| 步骤 | 命令 | 说明 |
| --- | --- | --- |
| 1. 安装依赖 | `npm install` | 安装 vite / vitest / typescript / tsx |
| 2. 启动开发服务器 | `npm run dev` | 即 `vite`；端口 5188，host 0.0.0.0 |
| 3. 一键启动 | `./run.sh` | 仓库根目录脚本，尚未提供（见「已知限制」） |
| 4. 打开页面 | 访问 dev server 打印的地址 | 舞台基准 1280×800，随窗口等比缩放 |

## 构建

| 步骤 | 命令 | 说明 |
| --- | --- | --- |
| 类型检查 + 打包 | `npm run build` | 实际执行 `tsc --noEmit && vite build` |
| 产物目录 | `dist/` | 纯静态文件：`index.html` + `assets/` |
| 预览产物 | `npx vite preview` | 等价 `npm run preview` |
| 任意静态服务器 | `python3 -m http.server -d dist` | 任何静态服务器都可以 |
| 不要直接双击 | 双击 `dist/index.html` | 入口是 ES module，`file://` 下受 CORS 限制可能打不开 |

| 构建配置 | 实际值 | 来源 |
| --- | --- | --- |
| 公共基础路径 | `./` | `vite.config.ts` `base` |
| 输出目录 | `dist` | `vite.config.ts` `build.outDir` |
| 编译目标 | `es2020` | `vite.config.ts` `build.target` |
| 是否入库 | 否，`dist/` 已被 `.gitignore` 忽略 | `.gitignore` |

## 测试

| 命令 | 作用 | 备注 |
| --- | --- | --- |
| `npm test` | Vitest 全量跑一遍 | 即 `vitest run`，共 8 个测试文件 |
| `npm run test:watch` | 监听模式 | 即 `vitest` |
| `npm run simulate` | 自动对局 50 局，输出和牌率 | `package.json` 当前只有 `sim`，见下 |
| `npm run sim` | 现存脚本：`tsx scripts/simulate.ts` | 三档预设各跑 N 局，默认 N=20 |

| `scripts/simulate.ts` 输出项 | 说明 | 依据 |
| --- | --- | --- |
| 规则档标题 | 依次跑宽松档 / 默认档 / 严档 | 遍历 `RULE_PRESETS` |
| 局数 / 和牌 / 流局 | 和牌率 = 和牌 ÷ 局数 | `playAutoRound()` 返回值 |
| 平均番数 | 仅统计和牌局 | `totalFan / wins` |
| 番型出现次数 | 降序打印，键名转中文 | `YAKU_NAMES` |
| `SIM_DONE` | 全部跑完后打印 | 脚本末尾 |

| 测试文件 | 覆盖内容 | 被测模块 |
| --- | --- | --- |
| `tiles.test.ts` | 牌模型、随机源 | `src/tiles` |
| `decompose.test.ts` | 和牌拆解 | `src/rules/decompose.ts` |
| `yaku.test.ts` | 番型判定 | `src/rules/yaku.ts` |
| `scoring.test.ts` | 结算 | `src/rules/scoring.ts` |
| `engine.test.ts` | 对局引擎 | `src/game/engine.ts` |
| `knock.test.ts` | 敲牌专项（含 200 局自动对局） | `src/game/actions.ts` |
| `shape-edge.test.ts` | 牌型判定的边界正确性 | `src/rules/yaku.ts` |
| `regression.test.ts` | 向听数、荣和、发牌、副露、端到端 | 多模块 |

## 回测

`scripts/backtest.ts` 让 4 个 AI 自动打若干局，统计收益 / 番型 / 点炮分布。位置参数依次是「局数」「种子」，其余用 `--` 选项。

| 场景 | 命令 | 说明 |
| --- | --- | --- |
| 快速烟雾测试（5 局） | `npx tsx scripts/backtest.ts 5` | 跑通流程用 |
| 常规回测（200 局，默认档） | `npx tsx scripts/backtest.ts 200` | 局数缺省 200，档位缺省默认档 |
| 指定种子 | `npx tsx scripts/backtest.ts 200 12345` | 种子缺省 20261229；同种子两次跑结果完全一致，可复现实验 |
| 跑不同规则档 | `npx tsx scripts/backtest.ts 200 --preset=宽松档`<br>`npx tsx scripts/backtest.ts 200 --preset=默认档`<br>`npx tsx scripts/backtest.ts 200 --preset=严档` | 可选：宽松档 / 默认档 / 严档 |
| 自定义规则文件 | `npx tsx scripts/backtest.ts 200 --rules=./rules/my.json` | JSON 字段与 `RuleSet` 一致，缺省字段用默认值补齐；优先于 `--preset` |
| 静默模式 | `npx tsx scripts/backtest.ts 200 --quiet` | 只打汇总，不逐局打 |

### 输出解读

输出共四段（均带 `=====` 分隔），依次是「生效规则」「总体」「座位收益」「番型分布」，末尾打印 `BACKTEST_DONE` 表示完成。

| 输出项 | 含义 |
| --- | --- |
| 座位收益表 | 列为 总分 / 每局均值 / 和牌率 / 庄家局数；「庄家每局平均分」为正说明庄家优势存在 |
| `四家总分之和：0` | 结算守恒；出现 `⚠️ 分数不守恒` 说明结算有 bug |
| `引擎分数交叉校验：一致` | 脚本统计与引擎内部分数一致；不一致会打印警告和次数 |
| 番型占比 | 分母是和牌局数，不是总局数 |

### 常见问题

| 现象 | 说明 |
| --- | --- |
| 同一局牌墙重复 | 已被 `tests/round-wall.test.ts` 回归覆盖 |
| 换局后敲牌状态残留 | 同上，已被 `tests/round-wall.test.ts` 回归覆盖 |

## 玩法规则

### 基础规则

| 项 | 实际取值 | 实现位置 |
| --- | --- | --- |
| 牌数 | 136 张：万/筒/条 1–9 各 4 张 + 东南西北中发白各 4 张 | `src/tiles/tiles.ts` `fullDeck()` |
| 花牌 | 无花牌、无补花流程 | 同上 |
| 牌型编码 | `m1`–`m9` / `p1`–`p9` / `s1`–`s9` / `z1`–`z7`（`z5` = 红中） | `tiles.ts`、`ids.ts` |
| 发牌 | 每家 13 张，庄家 14 张，庄家先出牌 | `src/game/state.ts` `deal()` |
| 摸牌 | 牌墙头部取；杠后补牌从尾部取 | `state.ts` `drawTile()` |
| 吃 | 只能吃上家；仅数牌；1/9 不能吃 | `src/game/actions.ts` `generateCalls()` |
| 碰 / 明杠 | 任意家打出的牌 | 同上 |
| 暗杠 / 补杠 | 手握 4 张 / 已碰后摸到第 4 张 | `generateSelfActions()` |
| 红中 | 可碰、不可吃（`specialTiles.redDragon = 'pon'`） | `ruleset.ts` + `actions.ts` |
| 必须吃碰 | 默认档不强制（`mustMeld = false`）；严档强制 | `ruleset.ts`、`actions.ts` |
| 自摸 / 荣和 | 均允许（`allowSelfDraw` / `allowRon` = true） | `ruleset.ts` |
| 最低和牌番数 | 默认档 0（平胡可和）；严档 1 | `minFanToWin` |
| 番数封顶 | 默认档 `maxFan = 99`（不封顶）；严档 8 | `yaku.ts` `evaluateWin()` |
| 台数封顶 | `scoring.cap = 8` 台，底分 `base = 1` | `src/rules/scoring.ts` `settle()` |
| 一炮几家 | 默认档 `ronMode = 'two'`（一炮两吃） | `scoring.ts` |
| 庄家赔付 | `dealerMultiplier = 2`，但默认档 `dealerBonusEnabled = false` | `scoring.ts` |
| 庄家连庄 | 庄家和牌且番数 ≥ `dealerRepeatMinFan`（默认 0）即连庄 | `engine.ts` `checkWin()` |
| 放弃后锁定 | `lockAfterPass = true`：放弃响应的牌之后不可再打出 | `actions.ts` `isLocked()` |
| 门前清 | 无此概念 | `docs/RULES.md` |
| 特殊型 | 十三幺 / 七对子 / 全不靠 只计该型 + 场合番 | `yaku.ts` |

| 结算情形 | 计算口径 | 代码分支 |
| --- | --- | --- |
| 台数换算 | `tai = max(1, 番数)`，再按 `cap = 8` 截断 | `fanToTai()`、`settle()` |
| 自摸 | 非和牌者各付 1 份，和牌者收齐 | `settle()` selfDraw 分支 |
| 荣和·一炮两吃 | 和牌人数 ≥ 2：每人 +1 份，点炮者赔份数 | `ronMode === 'two'` |
| 荣和·一炮一吃 | 和牌者 +2 份，点炮者 −2 份 | `ronMode === 'one'` |
| 荣和·点炮包三家 | 非和牌者各付 1 份给和牌者 | `ronMode === 'all'` |
| 庄家加倍 | 自摸且庄家在和牌者中时按 `dealerMultiplier` 付 | `dealerBonusEnabled` |
| 实际和牌人数 | 每局只结算 1 位，默认档实际走「点炮者赔双倍」 | `engine.ts` `checkWin()` |

| 档位 | 标识 | 差异项 | 取值 |
| --- | --- | --- | --- |
| 宽松档 | `RELAXED_RULES` | 一炮几家 | `ronMode = 'one'` |
| 默认档 | `DEFAULT_RULES` | 一炮几家 | `ronMode = 'two'` |
| 默认档 | `DEFAULT_RULES` | 最低和牌番数 | `minFanToWin = 0` |
| 默认档 | `DEFAULT_RULES` | 番数封顶 | `maxFan = 99`（不封顶） |
| 默认档 | `DEFAULT_RULES` | 必须吃碰 | `mustMeld = false` |
| 严档 | `STRICT_RULES` | 必须吃碰 | `mustMeld = true` |
| 严档 | `STRICT_RULES` | 最低和牌番数 | `minFanToWin = 1` |
| 严档 | `STRICT_RULES` | 番数封顶 | `maxFan = 8` |
| 严档 | `STRICT_RULES` | 一炮几家 | `ronMode = 'all'` |
| 严档 | `STRICT_RULES` | 庄家加倍 | `dealerBonusEnabled = true` |
| 严档 | `STRICT_RULES` | 平胡番数 | `yakuFan.pinghu = 1` |
| 界面当前 | `DEFAULT_RULES` | 档位选择 | `src/main.ts` 固定默认档 |

### 敲牌机制

| 项 | 实际行为 | 实现位置 |
| --- | --- | --- |
| 触发时机 | 手牌 13 张（尚未摸牌）时 | `actions.ts` `canKnock()` |
| 前置条件 | `allowKnock = true`、未敲过、已听牌（`knockRequiresReadyHand = true`） | `canKnock()` |
| 听牌判定 | 枚举 34 种牌补 1 张，能拆成 4 面子 + 1 雀头即听牌 | `isReadyHand()` |
| 宣告效果 | `knocked = true`，`lockedTiles` = 敲牌瞬间的 13 张手牌快照 | `executeKnock()` |
| 该弃牌本轮 | 清空 `pendingDiscard`，本轮不再被吃/碰/杠/荣和响应，轮到打牌者下家摸牌 | `engine.ts` `perform()` |
| 敲牌后摸牌 | 照常摸牌，新摸的牌自动加入锁定集合 | `engine.ts` `drawFor()` |
| 敲牌后出牌 | 只能打锁定集合里且仍在手牌中的牌 | `legalDiscards()`、`isKnockLockedOut()` |
| 敲牌后鸣牌 | 吃 / 碰 / 明杠全部禁用，只保留荣和 | `generateCalls()` |
| 敲牌番 | 和牌时若已敲牌，加 `qiaopai` +1 番 | `yaku.ts` `evaluateWin()` |
| 界面入口 | 操作条出现「敲」按钮，可点击或用数字键选 | `src/main.ts` `humanCallOptions()` |
| 敲牌开关 | `allowKnock` 默认 true | `ruleset.ts` |
| 听牌门槛 | `knockRequiresReadyHand` 默认 true | `ruleset.ts` |
| 敲牌番配置 | `knockFan = 1`；番数实际取 `yakuFan.qiaopai` | `ruleset.ts`、`yaku.ts` |

### 番型表

共 20 个番型，逐条读自 `src/rules/ruleset.ts` 的 `DEFAULT_YAKU_FAN` + `YAKU_NAMES`（番数为默认档取值）。

| 番型名 | 番数 | 说明 |
| --- | --- | --- |
| 平胡 | 0 | 标准 4 面子 + 1 雀头且无其它番；0 番但可和 |
| 敲牌 | 1 | 和牌时该玩家已敲牌 |
| 七对子 | 1 | 14 张暗牌、7 种牌各 2 张，无副露；4 张不算 |
| 十三幺 | 8 | 13 种幺九字牌各 1 张 + 其中 1 种成对 |
| 全不靠 | 1 | 4 刻子 + 1 对，同门任意两张点数不相连，不含字牌 |
| 碰碰胡 | 2 | 所有面子均为刻子/杠，没有顺子 |
| 清一色 | 4 | 单一数牌花色且无字牌 |
| 混一色 | 2 | 单一数牌花色且含字牌 |
| 断幺九 | 1 | 没有 1/9，也没有字牌 |
| 全带幺 | 2 | 含字牌，且每组都含幺九或字牌 |
| 三色三步高 | 3 | 三门顺子起点依次相差 1；一色三步高成立时不算 |
| 一色三步高 | 6 | 同一门三个顺子起点连续 |
| 混老头 | 2 | 无字牌，且每组全为 1/9 |
| 字一色 | 8 | 全部为字牌；优先于七对子判定 |
| 七星归位 | 8 | 七种字牌各恰好 1 张 |
| 自摸 | 1 | 自己摸牌和牌 |
| 杠上开花 | 1 | 杠后补牌自摸 |
| 抢杠胡 | 1 | 荣和他人补杠 |
| 海底捞月 | 1 | 牌墙最后一张牌自摸 |
| 妙手回春 | 1 | 荣和牌墙最后一张（最后一张弃牌） |

| 叠加规则 | 说明 | 来源 |
| --- | --- | --- |
| 普通番 | 全部相加（清一色 4 + 碰碰胡 2 = 6 番） | `yaku.ts` |
| 特殊型 | 十三幺 / 七对子 / 全不靠 只计该型 + 场合番 | `evaluateWin()` |
| 场合番 | 自摸系 3 种、荣和系 2 种，见上表 | `WinContext` |
| 敲牌番 | 与其它番型叠加 | `ctx.knocked` |
| 封顶 | `maxFan < 99` 时总番截断，默认档 99 不封顶 | `evaluateWin()` |
| 番数取值 | 番数取 `RuleSet.yakuFan`，番型名取 `YAKU_NAMES` | `ruleset.ts` |
| 未实现番型 | 九莲宝灯、四暗刻、三杠、一条龙、豪华七对等 | `docs/RULES.md` §9 |

## 操作说明

| 输入 | 作用 | 说明 |
| --- | --- | --- |
| 鼠标点手牌 | 第一次选中（牌抬起），再点同一张打出 | `src/main.ts` `onTileClick` |
| 空格 | 已选中手牌 → 打出；未选中 → 通用确认 | `src/ui/input.ts` `confirm()` |
| `1` / `2` / `3` | 选操作条第 1 / 2 / 3 项（吃/碰/杠/胡/敲/过） | `input.ts` `OPTION_KEYS` |
| `Esc` | 取消当前选中的手牌 | `input.ts` |
| 点击操作条按钮 | 等价于对应数字键 | `src/ui/hud.ts` |
| 点击「下一局」 | 结算面板里开始下一局 | `hud.ts` `onNext` |

| 交互细节 | 实际行为 | 来源 |
| --- | --- | --- |
| 命中测试 | 与绘制共用 `layoutHand()` 同一套坐标 | `src/ui/input.ts` |
| 键盘屏蔽 | 带 Ctrl/Meta/Alt，或焦点在输入框时不响应 | `input.ts` |
| 选项超过 3 个 | 只有前 3 项有数字键，其余只能点击 | `hud.ts`、`input.ts` |
| 锁定牌 | 点到不可打出的牌会提示并取消选中 | `main.ts` |
| 座位 | 人类固定 0 号位，首局庄家为 1 号位 | `main.ts` |
| AI 节奏 | 每步间隔 350ms，单局最多推进 400 步 | `main.ts` |

## 项目结构

```text
shanghai-mahjong/
├── index.html          # 入口页：1280×800 舞台 + <script type="module">
├── package.json        # scripts：dev / build / preview / test / sim
├── vite.config.ts      # base './'，outDir dist，target es2020，dev 端口 5188
├── tsconfig.json
├── src/
│   ├── main.ts         # 组装引擎 + AI + 渲染 + 交互 + 音效
│   ├── tiles/          # 牌型、牌墙、索引、随机源
│   ├── rules/          # 规则集、番型、拆牌、结算
│   ├── game/           # 状态、动作、引擎、自动对局
│   ├── ai/             # 弃牌/鸣牌决策、向听数
│   ├── render/         # Canvas 渲染
│   ├── ui/             # 输入与 HUD
│   └── audio/          # WebAudio 音效
├── tests/              # Vitest 用例（8 个文件）
├── scripts/            # simulate.ts 等脚本
├── docs/               # 规则与规格文档
└── dist/               # npm run build 产物（被 .gitignore 忽略）
```

| 目录 | 职责 | 主要文件 |
| --- | --- | --- |
| `src/tiles` | 牌型定义、136 张牌墙、0–33 索引、洗牌、可注入随机源 | `tiles.ts` `ids.ts` `rng.ts` `wall.ts` |
| `src/rules` | 规则集配置、番型判定、面子拆分、分数结算 | `ruleset.ts` `yaku.ts` `decompose.ts` `scoring.ts` |
| `src/game` | 对局状态、合法动作、引擎流程、全 AI 自动对局 | `state.ts` `actions.ts` `engine.ts` `auto.ts` |
| `src/ai` | AI 弃牌与鸣牌决策、向听数与听牌张数 | `discard.ts` `shanten.ts` `player.ts` |
| `src/render` | Canvas 画牌桌、手牌、牌面与主题 | `index.ts` `table.ts` `hand.ts` `tile.ts` `theme.ts` |
| `src/ui` | 鼠标/键盘输入控制、DOM 状态栏/操作条/结算面板 | `input.ts` `hud.ts` `types.ts` |
| `src/audio` | WebAudio 合成音效（摸牌/出牌/吃/碰/杠/和/错误） | `sound.ts` |
| `src/main.ts` | 入口：驱动回合、人类交互、AI 定时器、渲染刷新 | `main.ts` |
| `tests/` | 单元与回归测试 | 8 个 `.test.ts` |
| `scripts/` | 自动对局模拟等脚本 | `simulate.ts` |
| `docs/` | 规则定稿、敲牌补充、各类规格文档 | `RULES.md` `KNOCK_RULE.md` |

## 已知限制

| 限制 | 说明 | 依据 |
| --- | --- | --- |
| 单机 1 人 vs 3 AI | 人类固定 0 号位，其余三家由 AI 驱动 | `src/main.ts` |
| 无联机 | 没有服务器、没有网络对战、没有排行榜 | `src/` 无网络调用 |
| 无存档持久化 | 分数只存在内存，刷新页面即丢失 | `src/` 无本地存储读写 |
| 规则来源 | 按网上流传的上海敲麻版本实现，各地打法不一 | `docs/RULES.md` §7 |
| 规则可配置 | 全部可变项集中在 `RuleSet`，三档预设可切换 | `src/rules/ruleset.ts` |
| 界面档位 | 界面固定默认档，没有档位切换入口 | `src/main.ts` |
| 未实现番型 | 九莲宝灯、四暗刻、三杠、一条龙、豪华七对等 | `docs/RULES.md` §9 |
| 配置项未接入 | `meldBonus`、`knockFan` 已定义但未参与计算 | 全仓库无引用 |
| 一炮两吃 | `settle()` 需 ≥ 2 位和牌者，引擎每局只结算 1 位 | `scoring.ts`、`engine.ts` |
| 敲牌后自回合杠 | 未限制已敲牌玩家暗杠/补杠，副露牌不进锁定集合 | `generateSelfActions()` |
| `./run.sh` | 仓库当前没有该脚本 | 待任务 S7-C 新建 |
| `npm run simulate` | `package.json` 当前只有 `sim` | 待任务 S7-C 补脚本 |
| 圈风 | `roundWind` 已有，庄家转满一圈才递增 | `src/main.ts` |
