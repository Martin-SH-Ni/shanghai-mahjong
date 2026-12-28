#!/usr/bin/env python3
"""检测 OpenCode 日志中的配额耗尽信号，输出 LAST_QUOTA_FAIL 时间戳。

被 oc_watchdog.sh 调用：写回 state 文件的 LAST_QUOTA_FAIL 字段。
只读日志，不修改项目文件。

判定配额耗尽的关键词（MiniMax 5 小时窗口耗尽时的典型报错）：
  - "usage limit" / "quota" / "rate limit" / "429"
  - "insufficient balance" / "余额不足" / "配额"
  - "exceeded your current quota"
  - "RESOURCE_EXHAUSTED"
"""
import os
import re
import sys
import time
from pathlib import Path

LOG_DIR = Path("/home/agentuser/projects/shanghai-mahjong/logs")
STATE = LOG_DIR / ".watchdog_state"

PATTERNS = re.compile(
    r"(usage limit|quota|rate.?limit|\b429\b|insufficient balance|"
    r"余额不足|配额|exceeded your current|RESOURCE_EXHAUSTED|"
    r"too many requests|quota exceeded)",
    re.IGNORECASE,
)

# 只看最近 6 小时的日志，避免翻出历史噪音
WINDOW_SEC = 6 * 3600


def recent_logs():
    if not LOG_DIR.exists():
        return []
    cutoff = time.time() - WINDOW_SEC
    out = []
    for p in LOG_DIR.glob("oc_*.log"):
        try:
            if p.stat().st_mtime < cutoff:
                continue
        except OSError:
            continue
        out.append(p)
    return sorted(out, key=lambda x: x.stat().st_mtime)


def main():
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    hits = []
    for p in recent_logs():
        try:
            text = p.read_text(errors="replace")
        except OSError:
            continue
        m = PATTERNS.search(text)
        if m:
            hits.append((p, p.stat().st_mtime, m.group(0)))

    if not hits:
        print(0)
        return 0

    latest_path, latest_mtime, matched = hits[-1]
    print(f"配额信号命中: {latest_path.name} :: {matched}", file=sys.stderr)

    # 更新 state 文件的 LAST_QUOTA_FAIL（保持其它字段）
    last_quota_fail = int(latest_mtime)
    fields = {}
    if STATE.exists():
        for line in STATE.read_text().splitlines():
            if "=" in line:
                k, v = line.split("=", 1)
                fields[k.strip()] = v.strip()
    fields["LAST_QUOTA_FAIL"] = str(last_quota_fail)
    tmp = STATE.with_suffix(".tmp")
    tmp.write_text("\n".join(f"{k}={v}" for k, v in fields.items()) + "\n")
    tmp.replace(STATE)
    print(last_quota_fail)
    return 0


if __name__ == "__main__":
    sys.exit(main())
