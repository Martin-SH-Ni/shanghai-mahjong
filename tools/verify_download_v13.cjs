// 从 GitHub Release 下载成品并实测敲牌流程 + 牌面截图验收
const path = require('path');
const fs = require('fs');
const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');

const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const HTML = process.argv[2] || '/tmp/dl13/上海敲麻.html';
const OUT = '/home/agentuser/projects/shanghai-mahjong/tools/shots';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto('file://' + path.resolve(HTML), { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  // 牌面截图
  await page.screenshot({ path: path.join(OUT, 'v13_table.png') });

  // 构造合法听牌，进入 draw 窗口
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
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, 'v13_knock.png') });

  const before = await page.evaluate(() => {
    const g = window.__mahjong.game;
    const st = g.state;
    return { phase: st.phase, turn: st.turn, calls: g.legalCalls(0).map((a) => a.type) };
  });
  console.log('构造后:', JSON.stringify(before));

  const btn = await page.$('text=1敲');
  if (!btn) { console.error('FATAL: 找不到敲牌按钮'); await browser.close(); process.exit(1); }
  await btn.click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, 'v13_knocked.png') });

  const after = await page.evaluate(() => {
    const g = window.__mahjong.game;
    const st = g.state;
    return {
      knocked: st.players[0].knocked,
      knockDrawnTile: st.players[0].drawnTile,
      lockedLen: (st.players[0].lockedTiles || []).length,
      legal: g.legalDiscards(0),
      handLen: st.players[0].hand.length,
    };
  });
  console.log('点敲之后:', JSON.stringify(after));

  const ok = after.knocked === true && after.lockedLen === 13 && after.handLen === 14
    && Array.isArray(after.legal) && after.legal.length === 1 && after.legal[0] === 'p5';
  console.log('ERRORS: ' + (errors.length ? JSON.stringify(errors) : '(无)'));
  console.log(ok ? '=== v1.3.0 下载成品验收: PASS ===' : '=== v1.3.0 下载成品验收: FAIL ===');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error('FATAL: ' + e.message); process.exit(1); });
