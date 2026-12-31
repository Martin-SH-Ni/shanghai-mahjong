const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  page.on('console', (m) => console.log('CONSOLE:', m.type(), m.text().slice(0, 200)));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  for (let step = 0; step < 400; step++) {
    const s = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      return {
        phase: st.phase, turn: st.turn,
        opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
        mask: !!document.querySelector('.mh-mask.mh-show'),
      };
    });
    if (s.mask) { console.log('round end'); break; }
    if (s.opts.length) {
      const idx = s.opts.findIndex((o) => /胡|自摸/.test(o));
      await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), idx >= 0 ? idx : s.opts.length - 1);
      await page.waitForTimeout(150);
      continue;
    }
    if (s.phase === 'discard' && s.turn === 0) break;
    await page.waitForTimeout(120);
  }

  const info = await page.evaluate(() => {
    const M = window.__mahjong;
    const hu = M.handUi;
    const st = M.game.state;
    return {
      handUiKeys: Object.keys(hu),
      handCount: hu.handCount, drawnTile: hu.drawnTile, humanSeat: hu.humanSeat,
      selectedIndex: hu.selectedIndex,
      handLen: st.players[0].hand.length,
      p0drawn: st.players[0].drawnTile ?? null,
      hand: st.players[0].hand.slice(),
    };
  });
  console.log('HANDUI:', JSON.stringify(info, null, 2));

  // add listener to log pointerdown hit results
  await page.evaluate(() => {
    const c = document.getElementById('game');
    c.addEventListener('pointerdown', (e) => {
      console.log('PD client=', e.clientX, e.clientY, 'rect=', JSON.stringify(c.getBoundingClientRect()));
    }, true);
  });

  const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
  console.log('click at', JSON.stringify(pt));
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(300);
  console.log('sel=', await page.evaluate(() => window.__mahjong.selectedIndex()));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
