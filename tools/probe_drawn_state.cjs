const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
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

  for (let k = 0; k < 8; k++) {
    const r = await page.evaluate(() => {
      const M = window.__mahjong;
      const st = M.game.state;
      const p0 = st.players[0];
      return {
        handUiDrawn: M.handUi.drawnTile ?? null,
        stateDrawn: p0.drawnTile ?? null,
        inHand: p0.drawnTile !== undefined ? p0.hand.includes(p0.drawnTile) : null,
        handLen: p0.hand.length,
        tp0: M.tilePoint(0),
        sel: M.selectedIndex(),
      };
    });
    console.log(k, JSON.stringify(r));
    await page.waitForTimeout(200);
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
