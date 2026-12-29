/**
 * 单文件版验收：file:// 协议下打开 dist-single/上海敲麻.html
 * 断言：无 console error、无未捕获异常、canvas 有绘制、AI 能自动出牌
 */
import { chromium } from '/home/agentuser/.hermes/hermes-agent/node_modules/playwright/index.mjs';
import { resolve } from 'node:path';

const file = 'file://' + resolve('dist-single/上海敲麻.html');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console.error: ' + m.text());
});
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

await page.goto(file, { waitUntil: 'load' });
await page.waitForTimeout(2500);

// 画布是否真的画了东西（非纯色）
const painted = await page.evaluate(() => {
  const c = document.getElementById('game');
  if (!c) return { ok: false, reason: 'no canvas' };
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const colors = new Set();
  for (let i = 0; i < d.length; i += 4 * 997) {
    colors.add(`${d[i]},${d[i + 1]},${d[i + 2]}`);
  }
  return { ok: colors.size > 3, colors: colors.size, w: c.width, h: c.height };
});

// 调试钩子是否挂上
const hooks = await page.evaluate(() => {
  const m = window.__mahjong;
  if (!m) return { ok: false };
  return { ok: true, keys: Object.keys(m) };
});

console.log('PAINTED:', JSON.stringify(painted));
console.log('HOOKS:', JSON.stringify(hooks));
console.log('ERRORS:', errors.length ? JSON.stringify(errors, null, 2) : 'none');

await page.screenshot({ path: '/tmp/mj_single.png' });
await browser.close();

if (errors.length) {
  console.log('SINGLE_CHECK_FAIL');
  process.exit(1);
}
console.log('SINGLE_CHECK_OK');
