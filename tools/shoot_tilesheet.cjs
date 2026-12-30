/**
 * 牌面一览页截图工具：
 *   node tools/shoot_tilesheet.cjs [outDir]
 * 需要先构建（npx vite build），tilesheet.html 放在项目根目录。
 */
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'tools', 'shots', 'tilesheet'));
const CHROME =
  process.env.CHROME_PATH ||
  '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const PW =
  process.env.PW_PATH ||
  '/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core';

const { chromium } = require(PW);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });

  const browser = await chromium.launch({ executablePath: CHROME });
  const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });

  // tilesheet.html 用 vite 的模块路径引用 src，需要 dev server；
  // 若 OC 生成的是纯 html 内联脚本，则 file:// 也能跑。这里两种都试。
  let ok = false;
  for (const url of ['http://localhost:4188/tilesheet.html', 'file://' + path.join(ROOT, 'tilesheet.html')]) {
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 8000 });
      await page.waitForTimeout(1500);
      const has = await page.evaluate(() => !!document.querySelector('canvas'));
      if (has) {
        ok = true;
        console.log('LOADED: ' + url);
        break;
      }
    } catch (e) {
      console.log('TRY_FAIL ' + url + ': ' + e.message.split('\n')[0]);
    }
  }
  if (!ok) {
    console.error('FATAL: tilesheet 无法加载');
    await browser.close();
    process.exit(1);
  }

  const info = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    const ctx = c.getContext('2d');
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let painted = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] < 240 || d[i + 1] < 240 || d[i + 2] < 240) painted++;
    }
    return { w: c.width, h: c.height, paintedRatio: +(painted / (d.length / 4)).toFixed(3) };
  });

  await page.screenshot({ path: path.join(OUT, 'tilesheet_full.png'), fullPage: true });
  const canvases = await page.$$('canvas');
  for (let i = 0; i < canvases.length; i++) {
    await canvases[i].screenshot({ path: path.join(OUT, `sheet_${i}.png`) });
  }

  console.log('INFO: ' + JSON.stringify(info));
  console.log('ERRORS: ' + (errors.length ? JSON.stringify(errors) : '(none)'));
  console.log('OUT: ' + OUT);
  await browser.close();
})().catch((e) => {
  console.error('FATAL: ' + e.message);
  process.exit(1);
});
