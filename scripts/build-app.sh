#!/bin/bash
# macOS .app 启动器：双击「上海敲麻.app」→ 用默认浏览器打开单文件 HTML
# 不需要 Node、不需要服务器、不需要网络
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
HTML="$HERE/../Resources/上海敲麻.html"
if [ ! -f "$HTML" ]; then
  echo "找不到游戏文件：$HTML"
  read -r -p "按回车关闭…" _
  exit 1
fi
open -a "Google Chrome" "$HTML" 2>/dev/null || open "$HTML"
