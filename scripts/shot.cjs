// 渲染层视觉验证脚本：用 playwright 启动 vite dev，截图牌桌
const { chromium } = require('/home/agentuser/.hermes/hermes-agent/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await page.goto('http://localhost:5188/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: '/tmp/mj_table.png' });
  console.log('errors:', JSON.stringify(errors, null, 2));
  console.log('canvas size:', await page.evaluate(() => {
    const c = document.getElementById('game');
    return c ? { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight } : null;
  }));
  console.log('bodyText:', (await page.evaluate(() => document.body.innerText)).slice(0, 400));
  await browser.close();
})();
