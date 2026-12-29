#!/bin/bash
# 上海敲麻 —— Mac 一键启动脚本
# 用途：检查依赖 → 启动 vite dev server → 自动打开浏览器；Ctrl-C 退出并清理子进程
set -e
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "缺少依赖，请先运行：npm install"
  exit 1
fi
if ! command -v node >/dev/null 2>&1; then
  echo "未找到 node，请先安装 Node.js 18 或更高版本（node -v 查看版本）"
  exit 1
fi

PORT=5173
URL="http://127.0.0.1:${PORT}"

echo "正在启动上海敲麻开发服务器..."
npx vite --port "${PORT}" --host 127.0.0.1 &
VITE_PID=$!

cleanup() {
  echo ""
  echo "正在关闭服务器..."
  kill "${VITE_PID}" 2>/dev/null || true
  wait "${VITE_PID}" 2>/dev/null || true
  exit 0
}
trap cleanup INT TERM

sleep 3
if command -v open >/dev/null 2>&1; then
  open "${URL}"
  echo "已在浏览器打开：${URL}"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "${URL}" >/dev/null 2>&1 || true
  echo "已在浏览器打开：${URL}"
else
  echo "未找到 open / xdg-open，请手动在浏览器打开：${URL}"
fi

echo "按 Ctrl-C 退出。"
wait "${VITE_PID}" || true
