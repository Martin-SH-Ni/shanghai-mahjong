const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';

const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];

// 场景：人类听牌（13张，未敲），1 号位打出 5筒 → 应出现「胡」
(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('PAGE_ERROR:', m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const setup = await page.evaluate((T) => {
    const g = window.__mahjong.game;
    const st = g.state;
    st.players[0].hand = T.slice();
    st.players[0].melds = [];
    st.players[0].knocked = false;
    st.players[0].lockedTiles = [];
    st.players[0].knockDrawnTile = undefined;
    st.players[0].drawnTile = undefined;
    st.players[0].discarded = [];
    st.players[1].hand = ['z1','z2','z3','z4','z5','z6','z7','m1','m4','m7','s1','s4','s7'];
    st.players[1].drawnTile = undefined;
    st.players[1].discarded = ['p5'];
    st.pendingDiscard = { tile: 'p5', from: 1 };
    st.phase = 'meldCall';
    st.turn = 1;
    st.calls = new Map();
    st.passed = new Map();
    g.emit();
    return { calls0: g.legalCalls(0).map((a) => a.type), canWin: g.canWin(0, false) };
  }, TENPAI13);
  console.log('setup:', JSON.stringify(setup));
  await page.waitForTimeout(1600);
  console.log('opts:', await page.evaluate(() => Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim())));
  console.log('hint:', await page.evaluate(() => (document.querySelector('.mh-hint') || {}).textContent));

  const clicked = await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.mh-opt')).find((x) => /胡/.test(x.textContent));
    if (b) { b.click(); return true; }
    return false;
  });
  console.log('clicked:', clicked);
  await page.waitForTimeout(1400);
  console.log('phase:', await page.evaluate(() => window.__mahjong.game.state.phase));
  console.log('result:', await page.evaluate(() => (document.querySelector('.mh-mask.mh-show') || {}).innerText || 'NONE'));
  await page.screenshot({ path: '/home/agentuser/projects/shanghai-mahjong/tools/shots/probe_ron.png' });
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
