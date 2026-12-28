#!/bin/bash
# 上海敲麻 OC 看护：OC 进程死亡且项目未完工时自动重拉。
# 独立于 Hermes cron，不依赖任何 LLM 配额。
PROJ=/home/agentuser/projects/shanghai-mahjong
LOG=/home/agentuser/projects/shanghai-mahjong/logs
mkdir -p "$LOG"

cd "$PROJ" || exit 1

# 1. 完工判定：渲染/UI/音效/入口齐全且构建通过
DONE=0
if [ -f src/main.ts ] && [ -f src/ui/input.ts ] && [ -f src/ui/hud.ts ] \
   && [ -f src/audio/sound.ts ] && [ -f src/render/hand.ts ]; then
  if npx vite build >/dev/null 2>&1; then DONE=1; fi
fi

if [ "$DONE" = "1" ]; then
  echo "$(date '+%F %T') 项目已完工，停止看护。" >> "$LOG/watchdog.log"
  exit 0
fi

# 2. OC 是否还在跑
RUNNING=$(pgrep -af 'opencode run' | grep -c 'shanghai-mahjong')
if [ "$RUNNING" -gt 0 ]; then
  echo "$(date '+%F %T') OC 仍在运行($RUNNING)，不重拉。" >> "$LOG/watchdog.log"
  exit 0
fi

# 3. 冷却：距上次拉起不足 5 小时则不重拉（避免配额打爆+防止连崩）
STAMP="$LOG/.last_launch"
NOW=$(date +%s)
if [ -f "$STAMP" ]; then
  LAST=$(cat "$STAMP" 2>/dev/null || echo 0)
  if [ $(( NOW - LAST )) -lt 18000 ]; then
    echo "$(date '+%F %T') 距上次拉起不足5小时($(( (NOW-LAST)/60 ) )分钟)，跳过。" >> "$LOG/watchdog.log"
    exit 0
  fi
fi
echo "$NOW" > "$STAMP"

# 4. 重拉 OC
TASK=""
for f in docs/_task_render_finish.md docs/MAIN_SPEC.md docs/_task_render.md; do
  [ -f "$f" ] && TASK="$f" && break
done
if [ -z "$TASK" ]; then
  echo "$(date '+%F %T') 无可用任务书，无法重拉。" >> "$LOG/watchdog.log"
  exit 1
fi

export MINIMAX_API_KEY="${MINIMAX_API_KEY}"
nohup timeout 3600 opencode run "$(cat "$TASK")" --model minimax-cn-coding-plan/MiniMax-M4 \
  >> "$LOG/oc_watchdog_$(date +%Y%m%d_%H%M).log" 2>&1 &
echo "$(date '+%F %T') 已重拉 OC，任务书=$TASK，pid=$!" >> "$LOG/watchdog.log"
