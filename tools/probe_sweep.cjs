const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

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
  await page.waitForTimeout(900);

  const base = await page.evaluate(() => {
    const M = window.__mahjong, st = M.game.state, p0 = st.players[0];
    return {
      hand: p0.hand.slice(), drawn: p0.drawnTile ?? null,
      hint: document.querySelector('.mh-hint')?.textContent ?? '',
      pts: Array.from({ length: p0.hand.length }, (_, i) => M.tilePoint(i)),
    };
  });
  console.log('BASE hand=', JSON.stringify(base.hand), 'drawn=', base.drawn);
  console.log('pts=', base.pts.map((p) => p ? Math.round(p.x) : null).join(','));

  for (let x = 330; x <= 700; x += 15) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(40);
    await page.mouse.click(x, 737);
    await page.waitForTimeout(70);
    const r = await page.evaluate(() => ({
      sel: window.__mahjong.selectedIndex(),
      hint: (document.querySelector('.mh-hint')?.textContent ?? '').slice(0, 40),
    }));
    console.log('x=' + x, 'sel=' + r.sel, r.hint);
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
