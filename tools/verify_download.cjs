// 从 GitHub Release 下载的成品，验证敲牌流程
const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const path = require('path');

const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const FILE = 'file://' + path.resolve('/tmp/dl_v12/shanghai-mahjong-v1.2.0.html');

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('EXCEPTION: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  const hook = await page.evaluate(() => !!window.__mahjong);
  console.log('钩子存在:', hook);

  const setup = await page.evaluate(() => {
    const g = window.__mahjong.game;
    const st = g.state;
    st.players[0].hand = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];
    st.players[0].melds = [];
    st.players[0].knocked = false;
    st.players[0].knockDrawnTile = undefined;
    st.players[0].lockedTiles = [];
    st.players[0].drawnTile = undefined;
    st.pendingDiscard = undefined;
    st.phase = 'draw';
    st.turn = 0;
    st.wall[st.wallIndex] = 'p5';
    return { calls: g.legalCalls(0).map((a) => a.type) };
  });
  console.log('legalCalls:', JSON.stringify(setup));

  await page.waitForTimeout(800);
  const before = await page.evaluate(() => ({
    buttons: Array.from(document.querySelectorAll('button')).map((b) => b.textContent.trim()),
    phase: window.__mahjong.game.state.phase,
    turn: window.__mahjong.game.state.turn,
  }));
  console.log('选项条:', JSON.stringify(before));

  const clicked = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const t = btns.find((b) => /敲/.test(b.textContent || '') && !/不敲/.test(b.textContent || ''));
    if (!t) return false;
    t.click();
    return true;
  });
  await page.waitForTimeout(800);

  const after = await page.evaluate(() => {
    const g = window.__mahjong.game;
    const p0 = g.state.players[0];
    return {
      knocked: p0.knocked,
      knockDrawnTile: p0.knockDrawnTile,
      lockedLen: p0.lockedTiles.length,
      legal: g.legalDiscards(0),
      handLen: p0.hand.length,
    };
  });
  console.log('点敲之后:', JSON.stringify(after));
  console.log('ERRORS:', errs.length ? errs.join(' | ') : '(无)');

  const pass = hook && setup.calls.includes('knock') &&
    before.buttons.some((b) => /敲/.test(b)) &&
    after.knocked === true && after.knockDrawnTile === 'p5' &&
    after.legal.length === 1 && after.lockedLen === 13 && errs.length === 0;
  console.log('=== 下载成品验收:', pass ? 'PASS' : 'FAIL', '===');

  await browser.close();
  process.exit(pass ? 0 : 1);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
