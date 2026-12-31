const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  let lastSig = '', same = 0;
  for (let step = 0; step < 1500; step++) {
    const s = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      const p0 = st.players[0];
      return {
        phase: st.phase, turn: st.turn,
        opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
        mask: !!document.querySelector('.mh-mask.mh-show'),
        handLen: p0.hand.length, disc: p0.discarded.length,
        hint: document.querySelector('.mh-hint')?.textContent ?? '',
      };
    });
    const sig = JSON.stringify([s.phase, s.turn, s.handLen, s.disc, s.opts, s.mask]);
    if (sig === lastSig) same++; else { same = 0; lastSig = sig; }
    if (same > 20) {
      console.log('STUCK at step', step, JSON.stringify(s));
      const dump = await page.evaluate(() => {
        const M = window.__mahjong, g = M.game, st = g.state, p0 = st.players[0];
        return {
          phase: st.phase, turn: st.turn,
          hand: p0.hand.slice(),
          legal: g.legalDiscards(0),
          knocked: p0.knocked, knockDrawn: p0.knockDrawnTile ?? null,
          melds: p0.melds.length,
          hint: document.querySelector('.mh-hint')?.textContent ?? '',
          pts: Array.from({ length: p0.hand.length }, (_, i) => M.tilePoint(i)),
        };
      });
      console.log('DUMP', JSON.stringify(dump, null, 2));
      // try every tile
      for (let i = 0; i < dump.pts.length; i++) {
        const pt = dump.pts[i];
        if (!pt) continue;
        await page.keyboard.press('Escape');
        await page.waitForTimeout(40);
        await page.mouse.click(pt.x, pt.y);
        await page.waitForTimeout(80);
        const r = await page.evaluate(() => ({ sel: window.__mahjong.selectedIndex(), hint: document.querySelector('.mh-hint')?.textContent ?? '' }));
        console.log('try i=' + i, dump.hand[i], '->', JSON.stringify(r));
      }
      break;
    }
    if (s.mask) { console.log('round ended at step', step); break; }
    if (s.opts.length > 0) {
      const win = s.opts.findIndex((o) => /胡|自摸/.test(o));
      const idx = win >= 0 ? win : s.opts.length - 1;
      await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), idx);
      await page.waitForTimeout(150);
      continue;
    }
    if (s.phase === 'discard' && s.turn === 0) {
      const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
      if (pt) {
        await page.mouse.click(pt.x, pt.y);
        await page.waitForTimeout(100);
        const pt2 = await page.evaluate(() => window.__mahjong.tilePoint(0));
        await page.mouse.click(pt2.x, pt2.y);
        await page.waitForTimeout(150);
        continue;
      }
    }
    await page.waitForTimeout(120);
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
