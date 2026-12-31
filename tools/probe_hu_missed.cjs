const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // 装探针：记录「人类能胡但没给胡按钮」以及「人类回合前是否有 draw 窗口」
  await page.evaluate(() => {
    const g = window.__mahjong.game;
    window.__probe = { knockWindows: 0, huMissed: [], huShown: 0, humanTurns: 0, mjs: 0 };
    const origLegal = g.legalCalls.bind(g);
    let lastKnockSeen = 0;
    const tick = () => {
      const st = g.state;
      const p0 = st.players[0];
      // 人类回合前 phase==='draw' 且 turn===0 的窗口
      if (st.phase === 'draw' && st.turn === 0) window.__probe.knockWindows++;
      // 他人弃牌且人类能和：记录当前操作条情况
      if (st.phase === 'meldCall' && st.pendingDiscard && st.pendingDiscard.from !== 0) {
        const st0 = window.__probe;
        const key = st.pendingDiscard.tile + '@' + st.pendingDiscard.from + '#' + st.events.length;
        if (st0.lastKey !== key && g.canWin(0, false)) {
          st0.lastKey = key;
          const opts = Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim());
          st0.huEvents = st0.huEvents || [];
          st0.huEvents.push({ tile: st.pendingDiscard.tile, from: st.pendingDiscard.from, optsNow: opts });
        }
      }
    };
    window.__probeTimer = setInterval(tick, 50);
  });

  let lastSig = '', same = 0;
  for (let step = 0; step < 2000; step++) {
    const s = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      const p0 = st.players[0];
      return {
        phase: st.phase, turn: st.turn,
        opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
        mask: !!document.querySelector('.mh-mask.mh-show'),
        handLen: p0.hand.length, disc: p0.discarded.length,
        knocked: p0.knocked,
      };
    });
    const sig = JSON.stringify([s.phase, s.turn, s.handLen, s.disc, s.opts, s.mask]);
    if (sig === lastSig) same++; else { same = 0; lastSig = sig; }
    if (same > 25) { console.log('STUCK:', JSON.stringify(s)); break; }
    if (s.mask) { console.log('ROUND END at step', step); break; }

    if (s.opts.length > 0) {
      if (s.opts.some((o) => /胡|自摸/.test(o))) {
        await page.evaluate(() => {
          const p = window.__probe; p.huShown++;
        });
      }
      const win = s.opts.findIndex((o) => /胡|自摸/.test(o));
      const knob = s.opts.findIndex((o) => /敲/.test(o) && !/不敲/.test(o));
      const idx = win >= 0 ? win : knob >= 0 ? knob : s.opts.length - 1;
      await page.evaluate((i) => {
        const b = document.querySelectorAll('.mh-opt')[i];
        if (b) b.click();
      }, idx).catch(() => {});
      await page.waitForTimeout(180);
      continue;
    }
    if (s.phase === 'discard' && s.turn === 0) {
      await page.evaluate(() => { window.__probe.humanTurns++; });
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
  const probe = await page.evaluate(() => { clearInterval(window.__probeTimer); const p = window.__probe; return p; });
  console.log('PROBE:', JSON.stringify(probe, null, 2));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
