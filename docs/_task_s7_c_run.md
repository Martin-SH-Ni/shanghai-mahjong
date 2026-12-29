# 任务书 S7-C：package.json scripts + run.sh（只改这两个）

项目：`/home/agentuser/projects/shanghai-mahjong`

## 白名单（超出即违规）

- 只允许修改：`package.json`（**只改 `scripts` 字段**，其它字段一律不动）
- 只允许**新建**：`run.sh`

**其它任何文件一律不许改**（`src/**`、`tests/**`、`docs/**`、`scripts/**`、
`index.html`、`vite.config.ts`、`package-lock.json` 全部禁止写入）。
**不许执行任何 git 命令**。
**不许新增任何 npm 依赖**（`package.json` 的 `dependencies` / `devDependencies` 区块不许动）。
**不许安装任何东西**（不要跑 `npm install`）。

---

## C1. `package.json` 的 scripts

目标 scripts（已存在的不重复添加，只补缺的）：

```json
{
  "dev": "vite",
  "build": "tsc --noEmit && vite build",
  "preview": "vite preview",
  "test": "vitest run",
  "test:watch": "vitest",
  "sim": "tsx scripts/simulate.ts",
  "simulate": "npx tsx scripts/simulate.ts 50",
  "start": "./run.sh"
}
```

- `simulate` 用 `npx tsx` 形式（`tsx` 已在 devDependencies，但用 `npx` 更稳）
- 保持 JSON 合法，缩进 2 空格

## C2. `run.sh`（新建，可执行）

内容要求：

- 第 1 行 `#!/bin/bash`，第 2 行 `set -e`
- `cd "$(dirname "$0")"`
- 检查 `node_modules` 是否存在；缺失则打印中文提示「请先运行 npm install」并 `exit 1`
- 起 vite dev server：`npx vite --port 5173 --host 127.0.0.1`，后台运行，**记下 PID**
- 等待 3 秒后打开浏览器：
  - macOS 用 `open http://127.0.0.1:5173`
  - Linux 用 `xdg-open http://127.0.0.1:5173`
  - 两者都失败就只打印 URL，不报错退出
- 用 `trap` 注册清理函数，Ctrl-C 时杀掉 vite 子进程后正常退出
- 所有输出用中文
- 末尾用注释说明用途
- `chmod +x run.sh`（允许 chmod，不算 git 操作）

参考骨架（自行完善细节）：

```bash
#!/bin/bash
# 上海敲麻 —— Mac 一键启动脚本
set -e
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "缺少依赖，请先运行：npm install"
  exit 1
fi

PORT=5173
URL="http://127.0.0.1:${PORT}"

npx vite --port "$PORT" --host 127.0.0.1 &
VITE_PID=$!
cleanup() {
  kill "$VITE_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

sleep 3
if command -v open >/dev/null 2>&1; then
  open "$URL"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" >/dev/null 2>&1 || echo "请手动在浏览器打开：$URL"
else
  echo "请手动在浏览器打开：$URL"
fi

echo "上海敲麻已启动：$URL"
echo "按 Ctrl-C 退出。"
wait "$VITE_PID"
```

注意：`wait "$VITE_PID"` 在 `set -e` 下，vite 被 Ctrl-C 杀掉后 wait 返回非 0 会导致脚本以非 0 退出。
可改成 `wait "$VITE_PID" || true`。

---

## 验收（记录真实输出）

1. `node -e "const p=require('./package.json'); console.log(Object.keys(p.scripts))"` → 打印脚本列表
2. `bash -n run.sh` → 语法通过（**不真正启动 dev server**）
3. `ls -la run.sh` → 必须显示 `-rwxr-xr-x`（可执行）
4. `node -e "const p=require('./package.json'); console.log('deps keys:', Object.keys(p.dependencies||{}), Object.keys(p.devDependencies||{}))"`
   → 与改动前完全一致（证明没动依赖）
5. `git diff --stat package.json` → 只有 scripts 一处变化

## 输出

简短总结：
- package.json 最终 scripts
- run.sh 是否可执行
- 上面 5 条验收的真实输出
- 遗留问题

现在开始，直接写文件，不要先问问题。
