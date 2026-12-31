const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';
const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  await page.evaluate((T) => {
    const g = window.__mahjong.game;
    const st = g.state;
    const p = st.players[0];
    p.hand = T.slice(); p.melds = []; p.discarded = []; p.drawnTile = undefined;
    p.knocked = false; p.lockedTiles = []; p.knockDrawnTile = undefined;
    st.players[1].hand = ['z1','z2','z3','z4','z5','z6','z7','m1','m4','m7','s1','s4','s7'];
    st.players[2].hand = ['z1','z2','z3','z4','z5','z6','z7','m1','m4','m7','s1','s4','s7'];
    st.players[3].hand = ['z1','z2','z3','z4','z5','z6','z7','m1','m4','m7','s1','s4','s7'];
    st.pendingDiscard = undefined;
    st.phase = 'draw';
    st.turn = 0;
    st.wall[st.wallIndex] = 'p5';  // 摸到和牌牌
    g.emit();
  }, TENPAI13);
  await page.waitForTimeout(1400);
  console.log('opts1:', await page.evaluate(() => Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim())));

  // 点敲
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.mh-opt')).find((x) => /敲/.test(x.textContent) && !/不敲/.test(x.textContent));
    if (b) b.click();
  });
  await page.waitForTimeout(1500);
  console.log('knocked:', await page.evaluate(() => window.__mahjong.game.state.players[0].knocked));
  console.log('phase:', await page.evaluate(() => window.__mahjong.game.state.phase));
  console.log('handLen:', await page.evaluate(() => window.__mahjong.game.state.players[0].hand.length));
  console.log('knockDrawnTile:', await page.evaluate(() => window.__mahjong.game.state.players[0].knockDrawnTile));
  console.log('selfActions:', await page.evaluate(() => window.__mahjong.game.legalSelfActions(0).map((a) => a.type)));
  console.log('canWin:', await page.evaluate(() => window.__mahjong.game.canWin(0, true)));
  console.log('opts2:', await page.evaluate(() => Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim())));
  console.log('hint:', await page.evaluate(() => (document.querySelector('.mh-hint') || {}).textContent));

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
