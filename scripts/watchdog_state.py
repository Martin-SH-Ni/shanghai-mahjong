#!/usr/bin/env python3
"""上海敲麻开发看护：采集当前进度状态，输出给巡回 cron 的 prompt 使用。

只读脚本，不修改项目任何文件。
"""
import subprocess
import os
import json
import time
from pathlib import Path

PROJ = Path("/home/agentuser/projects/shanghai-mahjong")
KEY = "render"


def run(cmd, cwd=PROJ, timeout=300):
    try:
        r = subprocess.run(cmd, cwd=str(cwd), shell=isinstance(cmd, str),
                           capture_output=True, text=True, timeout=timeout)
        return r.stdout.strip(), r.stderr.strip(), r.returncode
    except subprocess.TimeoutExpired:
        return "", "TIMEOUT", -1


def oc_processes():
    out, _, _ = run("pgrep -af 'opencode run' || true")
    lines = [l for l in out.splitlines() if "mahjong" in l or "shanghai" in l]
    return lines


def git_info():
    log, _, _ = run("git log --oneline -8")
    status, _, _ = run("git status --short")
    return log, status


def test_state():
    out, _, _ = run("npx vitest run --reporter=basic", timeout=400)
    passed = 0
    failed = 0
    for line in out.splitlines():
        if "Tests " in line and "passed" in line:
            for tok in line.replace(",", " ").split():
                if tok.isdigit():
                    pass
    # 更稳的解析
    import re
    m = re.search(r"Tests\s+(?:(\d+)\s+failed\s*\|\s*)?(\d+)\s+passed", out)
    if m:
        failed = int(m.group(1) or 0)
        passed = int(m.group(2))
    else:
        m2 = re.search(r"(\d+)\s+passed", out)
        if m2:
            passed = int(m2.group(1))
    tsc, _, _ = run("npx tsc --noEmit 2>&1 | grep -c 'error TS' || true", timeout=300)
    try:
        tsc_errs = int(tsc.strip() or 0)
    except Exception:
        tsc_errs = -1
    return passed, failed, tsc_errs


def dirs():
    res = {}
    for d in ["src/render", "src/ui", "src/audio", "tests"]:
        p = PROJ / d
        fs = sorted(f.name for f in p.glob("*.ts")) if p.exists() else []
        res[d] = fs
    return res


def main():
    log, status = git_info()
    oc = oc_processes()
    dirs_info = dirs()
    passed, failed, tsc_errs = test_state()
    render_ready = len(dirs_info.get("src/render", [])) >= 3 and len(dirs_info.get("src/ui", [])) >= 1

    state = {
        "time": time.strftime("%Y-%m-%d %H:%M:%S"),
        "git_log": log,
        "git_status": status,
        "oc_running_count": len(oc),
        "oc_running_head": oc[:3],
        "dirs": dirs_info,
        "tests_passed": passed,
        "tests_failed": failed,
        "tsc_errors": tsc_errs,
        "render_layer_present": render_ready,
    }
    print(json.dumps(state, ensure_ascii=False, indent=2))

    # 人类可读摘要
    print("\n=== 巡查看护摘要 ===")
    if len(oc) > 0:
        print(f"OC 正在运行: {len(oc)} 个进程 -> 本轮只需监控，不要重复派活")
    else:
        print("OC 未在运行 -> 需要续派剩余任务")
    print(f"测试: {passed} passed / {failed} failed, tsc 错误 {tsc_errs}")
    print(f"渲染层就绪: {render_ready}")
    print(f"render 文件: {dirs_info.get('src/render')}")
    print(f"ui 文件: {dirs_info.get('src/ui')}")
    print(f"audio 文件: {dirs_info.get('src/audio')}")


if __name__ == "__main__":
    main()
