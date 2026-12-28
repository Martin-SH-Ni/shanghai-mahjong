#!/bin/bash
# 上海敲麻 OC 看护（系统 crontab 兜底，不消耗任何 LLM 配额）
#
# 背景：MiniMax 编码订阅是 5 小时配额窗口。OC 任务跑到一半可能被配额掐断
# （进程被杀 / 报 rate-limit）。本脚本的职责：
#   1. 项目完工 → 停止看护
#   2. OC 正在跑 → 不打扰
#   3. OC 死了且没完工 → 等到下一个 5 小时配额窗口再重拉
#
# 关键：冷却基准是「上次 OC 因配额失败的时刻」，不是「上次成功跑完的时刻」。
# 这样配额一恢复就能立刻续跑，而不是白白多等一轮。

PROJ=/home/agentuser/projects/shanghai-mahjong
LOG="$PROJ/logs"
STATE="$LOG/.watchdog_state"
mkdir -p "$LOG"

cd "$PROJ" || exit 1

NOW=$(date +%s)

# ---------- 1. 完工判定 ----------
# 判定条件放宽：入口存在 + UI 层存在 + 生产构建通过。
# 不按具体文件名硬编码，避免 OC 换命名后永远判不完工。
DONE=0
if [ -f src/main.ts ] && [ -d src/ui ] && [ -n "$(ls -A src/ui 2>/dev/null)" ]; then
  if timeout 300 npx vite build >/dev/null 2>&1; then
    DONE=1
  fi
fi

if [ "$DONE" = "1" ]; then
  echo "$(date '+%F %T') 项目已完工（main.ts + src/ui + vite build 通过），停止看护。" >> "$LOG/watchdog.log"
  exit 0
fi

# ---------- 2. OC 是否还在跑 ----------
RUNNING=$(pgrep -af 'opencode run' 2>/dev/null | grep -c 'shanghai-mahjong')
if [ "$RUNNING" -gt 0 ]; then
  echo "$(date '+%F %T') OC 仍在运行($RUNNING)，不重拉。" >> "$LOG/watchdog.log"
  exit 0
fi

# ---------- 3. 冷却判定 ----------
# 读取上次状态：LAST_LAUNCH（拉起时刻）与 LAST_QUOTA_FAIL（配额失败时刻）
LAST_LAUNCH=0
LAST_QUOTA_FAIL=0
if [ -f "$STATE" ]; then
  # shellcheck disable=SC1090
  . "$STATE"
fi

# 扫描最近的 OC 日志，若发现配额耗尽信号则刷新 LAST_QUOTA_FAIL
if [ -f scripts/detect_quota.py ]; then
  python3 scripts/detect_quota.py >/dev/null 2>&1 || true
  # 重新读取（脚本可能已更新 state）
  LAST_LAUNCH=0
  LAST_QUOTA_FAIL=0
  if [ -f "$STATE" ]; then
    # shellcheck disable=SC1090
    . "$STATE"
  fi
fi

QUOTA_FAIL=0
if [ "$LAST_QUOTA_FAIL" -gt 0 ]; then
  QUOTA_FAIL=1
fi

COOLDOWN=$((5 * 3600))   # 5 小时配额窗口

if [ "$QUOTA_FAIL" = "1" ] && [ "$LAST_QUOTA_FAIL" -gt 0 ]; then
  # 以配额失败时刻为基准
  BASE=$LAST_QUOTA_FAIL
elif [ "$LAST_LAUNCH" -gt 0 ]; then
  BASE=$LAST_LAUNCH
else
  BASE=0
fi

if [ "$BASE" -gt 0 ] && [ $(( NOW - BASE )) -lt "$COOLDOWN" ]; then
  LEFT=$(( (COOLDOWN - (NOW - BASE)) / 60 ))
  echo "$(date '+%F %T') 距配额窗口重置还差 ${LEFT} 分钟，跳过。" >> "$LOG/watchdog.log"
  exit 0
fi

# ---------- 4. 选择任务书 ----------
TASK=""
for f in \
  docs/_task_render_finish.md \
  docs/_task_ui.md \
  docs/_task_render.md \
  docs/_task_finish.md \
  docs/MAIN_SPEC.md
do
  if [ -f "$f" ]; then TASK="$f"; break; fi
done

if [ -z "$TASK" ]; then
  echo "$(date '+%F %T') 无可用任务书，无法重拉。" >> "$LOG/watchdog.log"
  exit 1
fi

# ---------- 5. 重拉 OC ----------
# 凭据由 opencode 自身的 auth.json 提供（provider: minimax-cn-coding-plan），
# 不需要在这里导出 API key（之前的写法变量名被截断导致认证失败）。
RUNLOG="$LOG/oc_watchdog_$(date +%Y%m%d_%H%M).log"

setsid nohup timeout 3600 opencode run "$(cat "$TASK")" \
  --model minimax-cn-coding-plan/MiniMax-M4 \
  >> "$RUNLOG" 2>&1 < /dev/null &
NEW_PID=$!

cat > "$STATE" <<EOF
LAST_LAUNCH=$NOW
LAST_QUOTA_FAIL=0
LAST_PID=$NEW_PID
EOF

echo "$(date '+%F %T') 已重拉 OC，任务书=$TASK，pid=$NEW_PID，日志=$RUNLOG" >> "$LOG/watchdog.log"
