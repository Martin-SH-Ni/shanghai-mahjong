// 画质评估用：抓取初始牌桌画面
const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = 'http://localhost:4188/';
const OUT = '/home/agentuser/projects/shanghai-mahjong/tools/shots';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/a_table.png` });

  // 敲牌窗口画面
  await page.evaluate(() => {
    const g = window.__mahjong.game;
    const st = g.state;
    st.players[0].hand = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];
    st.players[0].melds = [];
    st.players[0].knocked = false;
    st.players[0].lockedTiles = [];
    st.players[0].drawnTile = undefined;
    st.pendingDiscard = undefined;
    st.phase = 'draw';
    st.turn = 0;
    st.wall[st.wallIndex] = 'p5';
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/b_knock.png` });
  await browser.close();
  console.log('shots ok');
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
