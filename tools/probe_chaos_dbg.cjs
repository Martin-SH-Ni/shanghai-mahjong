const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'file:///tmp/dl15/sh-v15.html';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('EX', e.message));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  for (let step = 0; step < 900; step++) {
    const s = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      const p0 = st.players[0];
      return {
        phase: st.phase, turn: st.turn,
        opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
        mask: !!document.querySelector('.mh-mask.mh-show'),
        hint: document.querySelector('.mh-hint')?.textContent ?? '',
        walls: st.wallEnd - st.wallIndex,
        melds: st.players.map((p) => p.melds.length),
        hand: st.players.map((p) => p.hand.length),
        disc: st.players.map((p) => p.discarded.length),
        scores: st.players.map((p) => p.score),
      };
    });
    if (s.mask) { console.log('END at', step, JSON.stringify(s)); break; }
    if (s.opts.length) {
      const idx = Math.floor(Math.random() * s.opts.length);
      await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), idx);
      await page.waitForTimeout(80);
      continue;
    }
    if (s.phase === 'discard' && s.turn === 0) {
      const pick = await page.evaluate(() => {
        const M = window.__mahjong, g = M.game, st = g.state, p0 = st.players[0];
        const legal = g.legalDiscards(0);
        const cands = [];
        for (let i = 0; i < p0.hand.length; i++) if (legal.includes(p0.hand[i])) cands.push(i);
        if (!cands.length) return { none: true, legal, hand: p0.hand.slice() };
        const i = cands[Math.floor(Math.random() * cands.length)];
        return { i, pt: M.tilePoint(i), tile: p0.hand[i] };
      });
      if (pick.none) { console.log('NO LEGAL step', step, JSON.stringify(pick)); break; }
      let sel = null, tries = 0;
      while (sel === null && tries < 4) {
        await page.mouse.click(pick.pt.x, pick.pt.y);
        await page.waitForTimeout(120);
        sel = await page.evaluate(() => window.__mahjong.selectedIndex());
        if (sel === null) { tries++; pick.pt = await page.evaluate((i) => window.__mahjong.tilePoint(i), pick.i); }
      }
      if (sel === null) { console.log('SEL NULL step', step, 'tries', tries, JSON.stringify(pick)); break; }
      if (tries > 0) console.log('retried', tries, 'at step', step);
      const pt2 = await page.evaluate((i) => window.__mahjong.tilePoint(i), pick.i);
      await page.mouse.click(pt2.x, pt2.y);
      await page.waitForTimeout(90);
      continue;
    }
    if (step % 100 === 0) console.log('step', step, JSON.stringify(s));
    await page.waitForTimeout(60);
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
