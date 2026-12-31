const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';
const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  /* 构造：人类 13 张听 5筒；下家打出 5筒 → 人类应出现「胡」按钮 */
  await page.evaluate((T) => {
    const g = window.__mahjong.game;
    const st = g.state;
    const p0 = st.players[0];
    p0.hand = T.slice();
    p0.melds = []; p0.knocked = false; p0.knockDrawnTile = undefined; p0.drawnTile = undefined;
    st.players[1].hand = ['z1','z2','z3','z4','z5','z6','z7','m1','m2','m3','s1','s2','s3'];
    st.players[1].discarded = ['p5'];
    st.pendingDiscard = { tile: 'p5', from: 1 };
    st.calls = new Map();
    st.phase = 'meldCall'; st.turn = 1;
    g.emit();
  }, TENPAI13);
  await page.waitForTimeout(900);

  const info = await page.evaluate(() => {
    const g = window.__mahjong.game;
    return {
      opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
      canWinRon: g.canWin(0, false),
      legalCalls: g.legalCalls(0).map((a) => a.type),
      hint: document.querySelector('.mh-hint')?.textContent ?? '',
    };
  });
  console.log('荣和场景:', JSON.stringify(info));

  const clicked = await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.mh-opt')).find((x) => /胡/.test(x.textContent || '') && !/自摸/.test(x.textContent || ''));
    if (!b) return false;
    b.click();
    return true;
  });
  await page.waitForTimeout(900);
  const after = await page.evaluate(() => {
    const st = window.__mahjong.game.state;
    return { phase: st.phase, mask: !!document.querySelector('.mh-mask.mh-show'), scores: st.players.map((p) => p.score) };
  });
  console.log('点胡后(clicked=' + clicked + '):', JSON.stringify(after));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
