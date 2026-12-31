const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('EX: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push('C: ' + m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  for (let round = 0; round < 4; round++) {
    let ended = false;
    for (let step = 0; step < 900; step++) {
      const s = await page.evaluate(() => {
        const st = window.__mahjong.game.state;
        return {
          phase: st.phase, turn: st.turn,
          opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
          mask: !!document.querySelector('.mh-mask.mh-show'),
          hint: document.querySelector('.mh-hint')?.textContent ?? '',
          scores: st.players.map((p) => p.score),
          wallLeft: st.wallEnd - st.wallIndex,
          hand: st.players[0].hand.length,
        };
      });
      if (s.mask) {
        ended = true;
        const txt = await page.evaluate(() => document.body.innerText.replace(/\n+/g, '|').slice(0, 200));
        console.log(`round ${round} END step=${step} scores=${JSON.stringify(s.scores)} wallLeft=${s.wallLeft} text=${txt}`);
        break;
      }
      if (s.opts.length) {
        const hu = s.opts.findIndex((o) => /胡|自摸/.test(o));
        const kn = s.opts.findIndex((o) => /敲/.test(o) && !/不敲/.test(o));
        const idx = hu >= 0 ? hu : kn >= 0 ? kn : s.opts.length - 1;
        await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), idx);
        await page.waitForTimeout(100);
        continue;
      }
      if (s.phase === 'discard' && s.turn === 0 && s.hint !== '') {
        const pick = await page.evaluate(() => {
          const M = window.__mahjong, g = M.game, st = g.state, p0 = st.players[0];
          const legal = g.legalDiscards(0);
          for (let i = 0; i < p0.hand.length; i++) {
            if (legal.includes(p0.hand[i])) return { i, pt: M.tilePoint(i) };
          }
          return null;
        });
        if (pick) {
          await page.mouse.click(pick.pt.x, pick.pt.y);
          await page.waitForTimeout(80);
          const pt2 = await page.evaluate((i) => window.__mahjong.tilePoint(i), pick.i);
          await page.mouse.click(pt2.x, pt2.y);
          await page.waitForTimeout(110);
          continue;
        }
      }
      await page.waitForTimeout(70);
    }
    if (!ended) { console.log(`round ${round}: NOT ENDED`); break; }

    // 点「下一局」
    const nextOK = await page.evaluate(() => {
      const b = Array.from(document.querySelectorAll('button')).find((x) => /下一局|再来一局/.test(x.textContent || ''));
      if (!b) return false;
      b.click();
      return true;
    });
    console.log('click 下一局 =', nextOK);
    await page.waitForTimeout(1200);
    const after = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      return {
        phase: st.phase, turn: st.turn, dealer: st.dealer,
        hand: st.players.map((p) => p.hand.length),
        knocked: st.players.map((p) => p.knocked),
        locked: st.players.map((p) => p.lockedTiles.length),
        disc: st.players.map((p) => p.discarded.length),
        melds: st.players.map((p) => p.melds.length),
        scores: st.players.map((p) => p.score),
        wallLeft: st.wallEnd - st.wallIndex,
        drawnTile: st.players[0].drawnTile ?? null,
        exhaustive: st.exhaustive,
        mask: !!document.querySelector('.mh-mask.mh-show'),
      };
    });
    console.log(`after 下一局 round ${round}:`, JSON.stringify(after));
  }
  console.log('ERRS', JSON.stringify(errs.slice(0, 6)));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
