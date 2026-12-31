const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4199/';

// 13 张听牌：m1m2m3 m4m5m6 m7m8m9 p1p2p3 + p5 单吊 → 听 p5
const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('PAGE_ERROR:', m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  // 场景 A：自己回合摸到和牌牌 → 自摸按钮应出现
  const A = await page.evaluate((T) => {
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
    return { calls: g.legalCalls(0).map((a) => a.type) };
  }, TENPAI13);
  await page.waitForTimeout(1500);
  console.log('A calls:', JSON.stringify(A));
  console.log('A opts:', await page.evaluate(() => Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim())));
  console.log('A hint:', await page.evaluate(() => (document.querySelector('.mh-hint') || {}).textContent));
  console.log('A phase:', await page.evaluate(() => window.__mahjong.game.state.phase));

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
