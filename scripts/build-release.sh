#!/bin/bash
# 构建 Mac 交付物：
#   release/上海敲麻.html         —— 单文件，双击即玩（推荐）
#   release/上海敲麻.app/          —— 双击 .app 直接开浏览器（更顺手）
#   release/上海敲麻-mac.zip      —— 打包给 Mac 用
#
# 用法：bash scripts/build-release.sh
set -e
cd "$(dirname "$0")/.."

echo "[1/4] 生产构建…"
node ./node_modules/vite/bin/vite.js build

echo "[2/4] 生成单文件 HTML…"
npx tsx scripts/build-single-file.ts

echo "[3/4] 组装 .app 与 zip…"
# 注意：不要 `rm -rf release`——那里同时存放历史版本的 ASCII 资产
# （shanghai-mahjong-vX.Y.Z.html / -mac-vX.Y.Z.zip），删掉会让旧下载链接失效。
rm -rf "release/上海敲麻.app"
mkdir -p "release/上海敲麻.app/Contents/MacOS" "release/上海敲麻.app/Contents/Resources"
cp "dist-single/上海敲麻.html" "release/上海敲麻.html"
cp "dist-single/上海敲麻.html" "release/上海敲麻.app/Contents/Resources/上海敲麻.html"

cat > "release/上海敲麻.app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>上海敲麻</string>
  <key>CFBundleDisplayName</key><string>上海敲麻</string>
  <key>CFBundleIdentifier</key><string>com.local.shanghai-mahjong</string>
  <key>CFBundleVersion</key><string>1.4.0</string>
  <key>CFBundleShortVersionString</key><string>1.4.0</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleSignature</key><string>????</string>
  <key>CFBundleExecutable</key><string>上海敲麻</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>LSMinimumSystemVersion</key><string>10.13</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>CFBundleDocumentTypes</key>
  <array>
    <dict>
      <key>CFBundleTypeName</key><string>上海敲麻</string>
      <key>CFBundleTypeRole</key><string>Viewer</string>
      <key>LSHandlerRank</key><string>Alternate</string>
    </dict>
  </array>
</dict>
</plist>
PLIST

cat > "release/上海敲麻.app/Contents/MacOS/上海敲麻" <<'LAUNCHER'
#!/bin/bash
HERE="$(cd "$(dirname "$0")" && pwd)"
HTML="$HERE/../Resources/上海敲麻.html"
if [ ! -f "$HTML" ]; then
  echo "找不到游戏文件：$HTML"
  read -r -p "按回车关闭…" _
  exit 1
fi
open "$HTML"
LAUNCHER
chmod +x "release/上海敲麻.app/Contents/MacOS/上海敲麻"

cd release
rm -f 上海敲麻-mac.zip
zip -qr 上海敲麻-mac.zip "上海敲麻.app" "上海敲麻.html"
cd ..

echo "[4/4] 校验交付物…"
for f in "release/上海敲麻.html" "release/上海敲麻.app/Contents/MacOS/上海敲麻" "release/上海敲麻.app/Contents/Info.plist" "release/上海敲麻-mac.zip"; do
  [ -e "$f" ] || { echo "缺交付物：$f"; exit 1; }
done

ls -la release/
echo
echo "交付完成。Mac 上：解压 zip → 双击『上海敲麻.app』或『上海敲麻.html』即可开玩。"
