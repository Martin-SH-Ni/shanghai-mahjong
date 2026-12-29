/**
 * 单文件打包脚本 —— 把 vite 生产构建产物内联成一个 .html
 *
 * 产出：dist-single/上海敲麻.html
 * 特点：
 *   - 零依赖、零安装：Mac 上双击 HTML 就能在浏览器里直接玩
 *   - 全部逻辑（渲染/引擎/AI）内联进 <script>，无外部请求、无网络依赖
 *   - 字体用系统字体栈，不下载 webfont
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const distDir = join(root, 'dist');
const outDir = join(root, 'dist-single');
const outFile = join(outDir, '上海敲麻.html');

if (!existsSync(distDir)) {
  console.error('缺少 dist/，请先运行 vite build');
  process.exit(1);
}

// 找到 assets 下唯一的 js bundle
const assetsDir = join(distDir, 'assets');
const jsFiles = existsSync(assetsDir)
  ? readdirSync(assetsDir).filter((f) => f.endsWith('.js'))
  : [];
if (jsFiles.length === 0) {
  console.error('dist/assets 下没有 js bundle');
  process.exit(1);
}
const jsPath = join(assetsDir, jsFiles[0]);
const js = readFileSync(jsPath, 'utf8');

// 安全检查：内联进 <script> 时这两个序列会破坏 HTML 结构
if (js.includes('</script')) {
  console.error('bundle 含 </script>，内联会截断，需改用外链或转义');
  process.exit(1);
}
if (js.includes('<!--')) {
  console.error('bundle 含 <!--，内联需转义');
  process.exit(1);
}

const html = readFileSync(join(distDir, 'index.html'), 'utf8');

// 取出 index.html 里的 <script type="module" crossorigin src="..."> 标签并替换为内联脚本
const scriptTagRe = /<script[^>]*src="\.\/assets\/[^"]+\.js"[^>]*><\/script>/;
if (!scriptTagRe.test(html)) {
  console.error('index.html 里找不到预期的 bundle script 标签，格式可能变了');
  process.exit(1);
}

const inlineScript = `<script type="module">\n${js}\n</script>`;

// 注意：必须用函数式替换。若第二个参数是字符串，bundle 里的 `$&` 会被当成
// 特殊替换模式展开成「匹配到的原 script 标签」，导致输出仍引用 ./assets/。
const out = html.replace(scriptTagRe, () => inlineScript);

// 单文件模式下相对路径 "./assets/..." 已无意义，确认没有残留引用
if (out.includes('./assets/')) {
  console.error('输出仍引用 ./assets/，请检查');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, out, 'utf8');

const kb = (Buffer.byteLength(out, 'utf8') / 1024).toFixed(1);
console.log(`单文件构建完成：dist-single/上海敲麻.html  (${kb} KB)`);
console.log('用法：拷贝到 Mac，双击即可在浏览器中游玩。');
