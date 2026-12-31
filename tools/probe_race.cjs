const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';
const WAIT = Number(process.argv[3] || 0);

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  // install probe: log every pointerdown + hit index
  await page.evaluate(() => {
    window.__log = [];
    const c = document.getElementById('game');
    c.addEventListener('pointerdown', (e) => {
      const M = window.__mahjong;
      const before = M.selectedIndex();
      window.__log.push({ t: performance.now(), x: e.clientX, y: e.clientY, selBefore: before, drawn: M.handUi.drawnTile ?? null });
    }, true);
  });

  const results = [];
  for (let turnIdx = 0; turnIdx < 6; turnIdx++) {
    // advance until human discard turn
    let reached = false;
    for (let step = 0; step < 400; step++) {
      const s = await page.evaluate(() => {
        const st = window.__mahjong.game.state;
        return {
          phase: st.phase, turn: st.turn,
          opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
          mask: !!document.querySelector('.mh-mask.mh-show'),
        };
      });
      if (s.mask) break;
      if (s.opts.length) {
        const idx = s.opts.findIndex((o) => /胡|自摸/.test(o));
        await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), idx >= 0 ? idx : s.opts.length - 1);
        await page.waitForTimeout(120);
        continue;
      }
      if (s.phase === 'discard' && s.turn === 0) { reached = true; break; }
      await page.waitForTimeout(60);
    }
    if (!reached) { results.push({ turnIdx, reached: false }); break; }

    if (WAIT > 0) await page.waitForTimeout(WAIT);

    const t0 = await page.evaluate(() => performance.now());
    const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
    const pre = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      return { drawnUi: window.__mahjong.handUi.drawnTile ?? null, drawnState: st.players[0].drawnTile ?? null, handLen: st.players[0].hand.length, hand: st.players[0].hand.slice() };
    });
    // fast double click like a human
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(60);
    const sel1 = await page.evaluate(() => window.__mahjong.selectedIndex());
    const pt2 = await page.evaluate(() => window.__mahjong.tilePoint(0));
    await page.mouse.click(pt2.x, pt2.y);
    await page.waitForTimeout(200);
    const after = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      return { sel: window.__mahjong.selectedIndex(), handLen: st.players[0].hand.length, disc: st.players[0].discarded.length, drawnUi: window.__mahjong.handUi.drawnTile ?? null };
    });
    results.push({ turnIdx, sel1, pt, pt2, pre, after });
  }
  console.log('WAIT=' + WAIT, JSON.stringify(results, null, 2));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
