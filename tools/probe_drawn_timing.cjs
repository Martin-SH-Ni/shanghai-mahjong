const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  await page.evaluate(() => {
    const hu = window.__mahjong.handUi;
    let v = hu.drawnTile;
    window.__dlog = [];
    Object.defineProperty(hu, 'drawnTile', {
      get() { return v; },
      set(nv) {
        window.__dlog.push({ t: Math.round(performance.now()), from: v ?? null, to: nv ?? null, phase: window.__mahjong.game.state.phase, turn: window.__mahjong.game.state.turn });
        v = nv;
      },
      configurable: true,
    });
  });

  for (let step = 0; step < 500; step++) {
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
    if (s.phase === 'discard' && s.turn === 0) break;
    await page.waitForTimeout(60);
  }

  console.log('AT HUMAN TURN t=', await page.evaluate(() => Math.round(performance.now())));
  for (let i = 0; i < 6; i++) {
    const r = await page.evaluate(() => ({ t: Math.round(performance.now()), ui: window.__mahjong.handUi.drawnTile ?? null, st: window.__mahjong.game.state.players[0].drawnTile ?? null }));
    console.log(i, JSON.stringify(r));
    await page.waitForTimeout(150);
  }
  console.log('DLOG', JSON.stringify(await page.evaluate(() => window.__dlog), null, 1));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
