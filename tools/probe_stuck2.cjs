const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  async function advanceToHuman() {
    for (let step = 0; step < 500; step++) {
      const s = await page.evaluate(() => {
        const st = window.__mahjong.game.state;
        return {
          phase: st.phase, turn: st.turn,
          opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
          mask: !!document.querySelector('.mh-mask.mh-show'),
        };
      });
      if (s.mask) return 'mask';
      if (s.opts.length) {
        const idx = s.opts.findIndex((o) => /胡|自摸/.test(o));
        await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), idx >= 0 ? idx : s.opts.length - 1);
        await page.waitForTimeout(120);
        continue;
      }
      if (s.phase === 'discard' && s.turn === 0) return 'ok';
      await page.waitForTimeout(60);
    }
    return 'timeout';
  }

  for (let turnIdx = 0; turnIdx < 8; turnIdx++) {
    const r = await advanceToHuman();
    if (r !== 'ok') { console.log('turn', turnIdx, 'advance=', r); break; }
    await page.waitForTimeout(700);

    const dump = await page.evaluate(() => {
      const M = window.__mahjong, st = M.game.state, p0 = st.players[0];
      const pts = [];
      for (let i = 0; i < 15; i++) pts.push(M.tilePoint(i));
      return {
        hand: p0.hand.slice(), drawnState: p0.drawnTile ?? null, drawnUi: M.handUi.drawnTile ?? null,
        dupeCount: p0.hand.filter((t) => t === p0.drawnTile).length,
        pts,
      };
    });
    console.log('=== turn', turnIdx, 'hand=', JSON.stringify(dump.hand), 'drawn=', dump.drawnState, 'dupeCount=', dump.dupeCount);
    console.log('pts=', JSON.stringify(dump.pts));

    // scan click sweep across bottom row
    let hits = [];
    for (let x = 300; x <= 980; x += 20) {
      await page.mouse.click(x, 737);
      await page.waitForTimeout(40);
      const sel = await page.evaluate(() => window.__mahjong.selectedIndex());
      if (sel !== null) { hits.push([x, sel]); await page.keyboard.press('Escape'); await page.waitForTimeout(60); }
    }
    console.log('rowSweep hits x->sel:', JSON.stringify(hits));

    // now actually discard something to move on: use keyboard route
    const first = hits[0];
    if (first) {
      await page.mouse.click(first[0], 737);
      await page.waitForTimeout(80);
      await page.keyboard.press(' ');
      await page.waitForTimeout(250);
      const disc = await page.evaluate(() => window.__mahjong.game.state.players[0].discarded.length);
      console.log('after space discard count=', disc);
    } else {
      console.log('NO HIT ANYWHERE -> stuck'); break;
    }
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
