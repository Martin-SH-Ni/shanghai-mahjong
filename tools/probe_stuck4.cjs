const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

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
      };
    });
    const sig = JSON.stringify([s.phase, s.turn, s.handLen, s.disc, s.opts, s.mask]);
    if (sig === lastSig) same++; else { same = 0; lastSig = sig; }
    if (same > 15) {
      console.log('STUCK', JSON.stringify(s));
      const d = await page.evaluate(() => {
        const M = window.__mahjong, st = M.game.state, p0 = st.players[0];
        return {
          hand: p0.hand.slice(), drawnState: p0.drawnTile ?? null, drawnUi: M.handUi.drawnTile ?? null,
          legal: M.game.legalDiscards(0), knocked: p0.knocked, knockDrawn: p0.knockDrawnTile ?? null,
          hint: document.querySelector('.mh-hint')?.textContent ?? '',
          pts: Array.from({ length: p0.hand.length }, (_, i) => M.tilePoint(i)),
        };
      });
      console.log('DUMP', JSON.stringify(d));
      // sweep
      const hits = [];
      for (let x = 300; x <= 1000; x += 12) {
        await page.mouse.click(x, 737);
        await page.waitForTimeout(50);
        const sel = await page.evaluate(() => window.__mahjong.selectedIndex());
        if (sel !== null) { hits.push([x, sel]); await page.keyboard.press('Escape'); await page.waitForTimeout(40); }
      }
      console.log('SWEEP', JSON.stringify(hits));
      // also check whether a click changes hint
      const before = await page.evaluate(() => document.querySelector('.mh-hint')?.textContent ?? '');
      await page.mouse.click(500, 737);
      await page.waitForTimeout(150);
      const after = await page.evaluate(() => ({ hint: document.querySelector('.mh-hint')?.textContent ?? '', sel: window.__mahjong.selectedIndex() }));
      console.log('click500 before=', before, 'after=', JSON.stringify(after));
      // try space to confirm
      await page.keyboard.press(' ');
      await page.waitForTimeout(200);
      console.log('after space disc=', await page.evaluate(() => window.__mahjong.game.state.players[0].discarded.length));
      break;
    }
    if (s.mask) { console.log('mask at', step); break; }
    if (s.opts.length) {
      const i2 = s.opts.findIndex((o) => /胡|自摸/.test(o));
      await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), i2 >= 0 ? i2 : s.opts.length - 1);
      await page.waitForTimeout(120);
      continue;
    }
    if (s.phase === 'discard' && s.turn === 0) {
      const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
      await page.mouse.click(pt.x, pt.y);
      await page.waitForTimeout(100);
      const pt2 = await page.evaluate(() => window.__mahjong.tilePoint(0));
      await page.mouse.click(pt2.x, pt2.y);
      await page.waitForTimeout(120);
      continue;
    }
    await page.waitForTimeout(100);
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
