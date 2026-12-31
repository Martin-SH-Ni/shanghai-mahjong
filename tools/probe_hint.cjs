const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  for (let step = 0; step < 500; step++) {
    const s = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      return {
        phase: st.phase, turn: st.turn,
        opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
        mask: !!document.querySelector('.mh-mask.mh-show'),
      };
    });
    if (s.mask) { console.log('mask'); break; }
    if (s.opts.length) {
      const idx = s.opts.findIndex((o) => /胡|自摸/.test(o));
      await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), idx >= 0 ? idx : s.opts.length - 1);
      await page.waitForTimeout(120);
      continue;
    }
    if (s.phase === 'discard' && s.turn === 0) break;
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(800);

  const info = await page.evaluate(() => {
    const M = window.__mahjong, st = M.game.state, p0 = st.players[0];
    return {
      hand: p0.hand.slice(), drawn: p0.drawnTile ?? null, legal: M.game.legalDiscards(0),
      hint: document.querySelector('.mh-hint')?.textContent ?? '',
      pts: Array.from({ length: 14 }, (_, i) => M.tilePoint(i)),
    };
  });
  console.log('INFO', JSON.stringify(info, null, 2));

  for (let i = 0; i < 14; i++) {
    const pt = info.pts[i];
    if (!pt) continue;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(60);
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(120);
    const r = await page.evaluate(() => ({
      sel: window.__mahjong.selectedIndex(),
      hint: document.querySelector('.mh-hint')?.textContent ?? '',
    }));
    console.log('click pt[' + i + ']', JSON.stringify(pt), '=>', JSON.stringify(r));
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
