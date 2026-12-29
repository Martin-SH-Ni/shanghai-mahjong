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
# 完工 = 阶段 7 交付物齐全 + 生产构建通过。
# 2026-12-29 修正：旧判定只看「main.ts 存在 + src/ui 非空 + vite build 通过」，
# 结果阶段 7b 的 README/run.sh/scripts/HUD 修复全没做，却已被误判为「已完工」而永久停手。
# 现在改为按交付物清单逐项检查，缺任何一项都不算完工。
DONE=0
MISSING=""
for f in \
  src/main.ts \
  README.md \
  run.sh \
  package.json
do
  [ -f "$f" ] || MISSING="$MISSING $f"
done
# scripts 必须含 start / simulate
if [ -f package.json ]; then
  grep -q '"start"' package.json || MISSING="$MISSING scripts.start"
  grep -q '"simulate"' package.json || MISSING="$MISSING scripts.simulate"
fi
# run.sh 必须可执行
if [ -f run.sh ]; then
  [ -x run.sh ] || MISSING="$MISSING run.sh(not-executable)"
fi
# README 必须有实质内容（番型表至少 10 行）
if [ -f README.md ]; then
  [ "$(grep -c '^| ' README.md 2>/dev/null)" -ge 10 ] || MISSING="$MISSING README.md(too-short)"
fi

if [ -z "$MISSING" ]; then
  if timeout 300 npx vite build >/dev/null 2>&1; then
    DONE=1
  else
    MISSING="vite-build-failed"
  fi
fi

if [ "$DONE" = "1" ]; then
  echo "$(date '+%F %T') 项目已完工（交付物齐全 + vite build 通过），停止看护。" >> "$LOG/watchdog.log"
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
# 2026-12-29：阶段 7b 已拆成单文件任务（S7-A/B/C），一文件一任务，OC 最稳。
# 关键：必须跳过「已完成」的任务书，否则 watchdog 会永远重复派发同一个任务、
# 反复重拉 OC 烧配额。这里用交付物存在性作为「已完成」的判据。
task_done() {
  case "$1" in
    docs/_task_s7_a_table.md)
      grep -q 'TOP_HAND_MARGIN' src/render/table.ts 2>/dev/null ;;
    docs/_task_s7_b_readme.md)
      [ -f README.md ] && [ "$(grep -c '^| ' README.md 2>/dev/null)" -ge 10 ] ;;
    docs/_task_s7_c_run.md)
      grep -q '"start"' package.json 2>/dev/null && [ -x run.sh ] ;;
    docs/_task_stage7b.md)
      # 阶段 7b 已被 S7-A/B/C 拆解覆盖，视为已完成
      true ;;
    *)
      false ;;
  esac
}

TASK=""
for f in \
  docs/_task_s7_a_table.md \
  docs/_task_s7_b_readme.md \
  docs/_task_s7_c_run.md \
  docs/_task_stage7b.md \
  docs/_task_render_finish.md \
  docs/_task_ui.md \
  docs/_task_render.md \
  docs/_task_finish.md \
  docs/MAIN_SPEC.md
do
  [ -f "$f" ] || continue
  if task_done "$f"; then
    echo "$(date '+%F %T') 任务书 $f 已完成，跳过。" >> "$LOG/watchdog.log"
    continue
  fi
  TASK="$f"
  break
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
