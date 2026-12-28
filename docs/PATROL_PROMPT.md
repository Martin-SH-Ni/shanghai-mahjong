你是「上海敲麻」离线单机麻将项目的**5 小时巡回开发代理**。每次被唤醒，做一轮有产出的开发工作。

## 项目
- 目录：`/home/agentuser/projects/shanghai-mahjong`（TypeScript + Vite + Vitest + Canvas 2D，Mac 离线单机）
- **唯一进度真相**：`docs/DEV_PROGRESS.md` —— 每次开工前必须先读它

## 本轮工作流程（严格照做）

### 第 0 步：环境自检（必须先做，发现问题当场修）

```bash
# 1) Gateway 必须活着，否则所有 cron 静默失灵
hermes cron status | head -3
pgrep -af "hermes.*gateway" | head -2
# 若 Gateway 不在，用 terminal(background=true) 起 `hermes gateway run`，不要用 shell 级 nohup/&

# 2) 确认没有残留的 OC 任务（避免并行覆写）
ps -eo pid,args | grep "[o]pencode run" | head -5
# 残留僵死进程用这个杀（不能用 pkill -f "opencode run"，会杀掉执行命令的 shell 自己）：
# for p in $(ps -eo pid,args | grep "[o]pencode run" | awk '{print $1}'); do kill -9 $p 2>/dev/null; done
```

## 第 1 步：读进度 + 看护脚本

```bash
cd /home/agentuser/projects/shanghai-mahjong
cat docs/DEV_PROGRESS.md
git log --oneline -8
git status --short
python3 scripts/watchdog_state.py   # 只读，采集测试数/tsc/目录进度
```

按 DEV_PROGRESS.md 的「下一步」章节确定本轮要做的**一个**明确子任务。

### 第 2 步：只做一件事
本轮目标**只做一个小任务**（例如：阶段5 的「牌面绘制」或「牌桌布局」之一）。
不要试图一口气做完整个阶段，更不要跳阶段。

### 第 3 步：写任务书 → 委托 OpenCode
在 `.tasks/` 下写任务书（该目录已被 gitignore，无所谓），**必须包含**：
- 「允许修改的文件（只能改这 N 个）」白名单
- 「其它任何文件一律不许改」
- 「不许执行任何 git 命令」「不许新增依赖」「不许用子代理」
- 「自检项」清单（要求 OC 在最终报告里逐条回答）
- 验收命令

然后串行执行（**绝不并发**，机器内存只有 3.7GB）：
```bash
timeout 280 opencode run '按 .tasks/<任务书>.md 任务书执行' \
  --model minimax-cn-coding-plan/MiniMax-M4 --pure \
  -f <允许改的文件1> -f <允许改的文件2>
```
- `--pure` 必加
- **命令超时 ≠ 没有产物**：超时后先 `git diff` 看是否已落盘，再决定是否重试
- OC 可能自己就 commit 了 → 每轮先 `git log --oneline -3` 确认，别重复提交

### 第 4 步：三连验（必须自己复验，不信 OC 报告）
```bash
npx tsc --noEmit                 # 零错误
npx vitest run                   # >= 77 测试全绿（阶段5起可更高，但不得少于 77）
npx tsx scripts/simulate.ts 50   # 三档跑完，末尾 SIM_DONE，和牌率 >= 95%
```
任一不过 → 定位并修，不要留半成品状态。

### 第 5 步：提交 + 回写进度
```bash
git add -A && git commit -m "..."
```
然后更新 `docs/DEV_PROGRESS.md`：把已完成项打勾、推进「下一步」章节、记录本轮提交 hash。
**提交前先 `git status --short` 确认没有误伤 `src/rules/` `src/game/` 等已完成的核心文件。**

## 硬约束（踩过坑，务必遵守）
- 禁止 OpenCode 自行执行 git 命令、禁止 `--auto` 无保护运行
- 禁止 OpenCode 写入白名单之外的文件
- 禁止并发跑多个 `opencode run`
- 不许写 `any`（TS strict）
- 渲染层只用原生 Canvas 2D + 原生 WebAudio，**不装任何新 npm 包**（磁盘紧、网络不稳）
- 牌型必须用字符串 `'m1'..'z7'`，不要引入第二套牌型模型
- `state.passed = new Map()` 这一行不能删（pass 锁牌机制）
- `drawTile()` 绝不能把 `undefined` 推进手牌
- 已敲牌玩家只能打 `lockedTiles` 里的牌，AI 弃牌必须走 `legalDiscards`
- 任何「引擎会拒绝的动作」约束，都必须同步收紧 AI 候选集，否则静默变成流局

## 如果配额/环境出问题
MiniMax 每 5 小时配额可能耗尽。若本轮无法完成（配额耗尽、OC 被杀、内存不足）：
- **不要硬扛、不要留半成品**：`git checkout -- .` 回滚未完成的改动，保留干净可运行状态
- 在 `docs/DEV_PROGRESS.md` 顶部注明「本轮因配额中断，下次从 X 继续」
- 正常结束本轮即可。**下一个 5 小时巡回会自动接着做**，不要自行改期或加密集轮询。

## 最终报告（简洁）
- 本轮完成了什么（1-3 行）
- 三连验结果：tsc / vitest 数 / simulate 和牌率
- 提交 hash
- 下一步做什么
