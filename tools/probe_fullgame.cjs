const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  const stat = { discards: 0, passClicks: 0, knocks: 0, rons: 0, zimos: 0, steps: 0, lockedTries: 0 };

  for (let step = 0; step < 1200; step++) {
    stat.steps = step;
    const s = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      const p0 = st.players[0];
      return {
        phase: st.phase, turn: st.turn,
        opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
        mask: !!document.querySelector('.mh-mask.mh-show'),
        disc: p0.discarded.length, knocked: p0.knocked,
        scores: st.players.map((p) => p.score),
        hint: document.querySelector('.mh-hint')?.textContent ?? '',
      };
    });
    if (s.mask) { console.log('ROUND END step', step, 'scores', JSON.stringify(s.scores)); break; }
    if (step % 20 === 0) console.log('step', step, JSON.stringify({ phase: s.phase, turn: s.turn, disc: s.disc, opts: s.opts, hint: s.hint }));

    if (s.opts.length) {
      const hu = s.opts.findIndex((o) => /胡|自摸/.test(o));
      const kn = s.opts.findIndex((o) => /敲/.test(o) && !/不敲/.test(o));
      const idx = hu >= 0 ? hu : kn >= 0 ? kn : s.opts.length - 1;
      if (hu >= 0) { if (/自摸/.test(s.opts[hu])) stat.zimos++; else stat.rons++; }
      if (kn >= 0 && idx === kn) stat.knocks++;
      if (/不敲|过/.test(s.opts[idx])) stat.passClicks++;
      await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), idx);
      await page.waitForTimeout(120);
      continue;
    }

    if (s.phase === 'discard' && s.turn === 0 && s.hint !== '') {
      // 选一张合法手牌
      const pick = await page.evaluate(() => {
        const M = window.__mahjong, g = M.game, st = g.state, p0 = st.players[0];
        const legal = g.legalDiscards(0);
        for (let i = 0; i < p0.hand.length; i++) {
          if (legal.includes(p0.hand[i])) return { i, tile: p0.hand[i], pt: M.tilePoint(i) };
        }
        return null;
      });
      if (!pick) { console.log('NO LEGAL TILE step', step); break; }
      await page.mouse.click(pick.pt.x, pick.pt.y);
      await page.waitForTimeout(90);
      const sel = await page.evaluate(() => window.__mahjong.selectedIndex());
      if (sel === null) {
        stat.lockedTries++;
        const hint = await page.evaluate(() => document.querySelector('.mh-hint')?.textContent ?? '');
        console.log('SELECT FAIL i=' + pick.i, pick.tile, 'hint=' + hint);
        await page.waitForTimeout(120);
        continue;
      }
      const pt2 = await page.evaluate((i) => window.__mahjong.tilePoint(i), pick.i);
      await page.mouse.click(pt2.x, pt2.y);
      await page.waitForTimeout(120);
      const d2 = await page.evaluate(() => window.__mahjong.game.state.players[0].discarded.length);
      if (d2 > s.disc) stat.discards++;
      continue;
    }
    await page.waitForTimeout(80);
  }
  console.log('STATS', JSON.stringify(stat), 'ERRS', JSON.stringify(errs.slice(0, 5)));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
