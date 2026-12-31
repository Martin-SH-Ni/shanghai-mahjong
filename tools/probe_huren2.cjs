const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

// 13 张听牌：听 5筒
const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('PAGE_ERROR:', m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  await page.evaluate((T) => {
    const g = window.__mahjong.game;
    const st = g.state;
    st.players[0].hand = T.slice();
    st.players[0].melds = [];
    st.players[0].knocked = false;
    st.players[0].lockedTiles = [];
    st.players[0].knockDrawnTile = undefined;
    st.players[0].drawnTile = undefined;
    st.players[0].discarded = [];
    st.pendingDiscard = undefined;
    st.phase = 'draw';
    st.turn = 0;
    st.wall[st.wallIndex] = 'p5';
  }, TENPAI13);
  await page.waitForTimeout(1500);

  // 点「不敲」
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.mh-opt')).find((x) => /不敲/.test(x.textContent));
    if (b) b.click();
  });
  await page.waitForTimeout(1200);

  console.log('B phase:', await page.evaluate(() => window.__mahjong.game.state.phase));
  console.log('B handLen:', await page.evaluate(() => window.__mahjong.game.state.players[0].hand.length));
  console.log('B selfActions:', await page.evaluate(() => window.__mahjong.game.legalSelfActions(0).map((a) => a.type)));
  console.log('B canWin:', await page.evaluate(() => window.__mahjong.game.canWin(0, true)));
  console.log('B opts:', await page.evaluate(() => Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim())));
  console.log('B hint:', await page.evaluate(() => (document.querySelector('.mh-hint') || {}).textContent));

  // 尝试点「自摸」
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.mh-opt')).find((x) => /自摸/.test(x.textContent));
    if (b) b.click();
  });
  await page.waitForTimeout(1200);
  console.log('C phase:', await page.evaluate(() => window.__mahjong.game.state.phase));
  console.log('C resultShown:', await page.evaluate(() => !!document.querySelector('.mh-mask.mh-show')));
  console.log('C bodyText:', await page.evaluate(() => (document.querySelector('.mh-mask.mh-show') || {}).innerText || '').then((s) => String(s).slice(0, 200)));

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
