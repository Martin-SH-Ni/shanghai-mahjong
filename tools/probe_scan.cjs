const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  for (let step = 0; step < 400; step++) {
    const s = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      return {
        phase: st.phase, turn: st.turn,
        opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
        mask: !!document.querySelector('.mh-mask.mh-show'),
      };
    });
    if (s.mask) { console.log('round end'); break; }
    if (s.opts.length) {
      const idx = s.opts.findIndex((o) => /胡|自摸/.test(o));
      await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), idx >= 0 ? idx : s.opts.length - 1);
      await page.waitForTimeout(150);
      continue;
    }
    if (s.phase === 'discard' && s.turn === 0) break;
    await page.waitForTimeout(120);
  }

  const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
  console.log('tilePoint0', JSON.stringify(pt));
  // scan y from 660 to 800 step 10 at x = pt.x
  for (let y = 660; y <= 800; y += 10) {
    await page.mouse.click(pt.x, y);
    await page.waitForTimeout(60);
    const sel = await page.evaluate(() => window.__mahjong.selectedIndex());
    console.log('y=', y, 'sel=', sel);
    if (sel !== null) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(80);
    }
  }
  // also scan x at y = pt.y
  for (let x = 340; x <= 460; x += 10) {
    await page.mouse.click(x, pt.y);
    await page.waitForTimeout(60);
    const sel = await page.evaluate(() => window.__mahjong.selectedIndex());
    if (sel !== null) { console.log('HIT x=', x, 'y=', pt.y, 'sel=', sel); await page.keyboard.press('Escape'); }
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
