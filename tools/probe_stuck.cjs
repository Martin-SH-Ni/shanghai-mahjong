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
      const g = window.__mahjong.game;
      const st = g.state;
      const p0 = st.players[0];
      return {
        phase: st.phase, turn: st.turn,
        opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
        mask: !!document.querySelector('.mh-mask.mh-show'),
        hand: p0.hand.slice(), disc: p0.discarded.length,
        legal: g.legalDiscards(0),
        sel: window.__mahjong.selectedIndex(),
        locked: p0.knocked,
      };
    });
    const sig = JSON.stringify([s.phase, s.turn, s.hand.length, s.disc, s.opts, s.mask]);
    if (sig === lastSig) same++; else { same = 0; lastSig = sig; }
    if (same > 25) {
      console.log('STUCK STATE:', JSON.stringify(s, null, 2));
      const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
      console.log('tilePoint(0)=', JSON.stringify(pt));
      if (pt) {
        const top = await page.evaluate(({ x, y }) => {
          const el = document.elementFromPoint(x, y);
          return el ? (el.id + '|' + el.className + '|' + el.tagName) : 'none';
        }, pt);
        console.log('elementFromPoint=', top);
        await page.mouse.click(pt.x, pt.y);
        await page.waitForTimeout(300);
        console.log('after click sel=', await page.evaluate(() => window.__mahjong.selectedIndex()));
      }
      break;
    }
    if (s.mask) { console.log('round ended at step', step); break; }

    if (s.opts.length > 0) {
      const win = s.opts.findIndex((o) => /胡|自摸/.test(o));
      const idx = win >= 0 ? win : s.opts.length - 1;
      await page.evaluate((i) => {
        const b = document.querySelectorAll('.mh-opt')[i];
        if (b) b.click();
      }, idx).catch(() => {});
      await page.waitForTimeout(180);
      continue;
    }
    if (s.phase === 'discard' && s.turn === 0) {
      const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
      if (pt) {
        await page.mouse.click(pt.x, pt.y);
        await page.waitForTimeout(120);
        const pt2 = await page.evaluate(() => window.__mahjong.tilePoint(0));
        await page.mouse.click(pt2.x, pt2.y);
        await page.waitForTimeout(180);
        continue;
      }
    }
    await page.waitForTimeout(150);
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
