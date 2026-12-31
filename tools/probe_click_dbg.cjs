const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE_ERR:', m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  // 快速推进到人类回合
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
    if (s.phase === 'discard' && s.turn === 0) {
      console.log('HUMAN TURN reached at step', step);
      break;
    }
    await page.waitForTimeout(120);
  }

  const info = await page.evaluate(() => {
    const g = window.__mahjong.game;
    const st = g.state;
    const p0 = st.players[0];
    return {
      phase: st.phase, turn: st.turn,
      hand: p0.hand.slice(), drawnTile: p0.drawnTile ?? null,
      legal: g.legalDiscards(0),
      canvasBox: (() => { const b = document.getElementById('game').getBoundingClientRect(); return {l:b.left,t:b.top,w:b.width,h:b.height}; })(),
    };
  });
  console.log('INFO:', JSON.stringify(info, null, 2));

  for (let i = 0; i < 16; i++) {
    const p = await page.evaluate((idx) => window.__mahjong.tilePoint(idx), i);
    console.log('tilePoint', i, JSON.stringify(p));
  }

  const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(250);
  console.log('after 1st click sel=', await page.evaluate(() => window.__mahjong.selectedIndex()));
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(250);
  console.log('after 2nd click sel=', await page.evaluate(() => window.__mahjong.selectedIndex()),
    'disc=', await page.evaluate(() => window.__mahjong.game.state.players[0].discarded.length));

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
