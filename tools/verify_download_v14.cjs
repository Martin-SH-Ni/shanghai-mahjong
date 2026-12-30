// v1.4.0 GitHub 下载件最终复验
// 覆盖：敲牌锁定、听牌提示、设置面板、规则说明、toast、统计、流局重置
const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const path = require('path');

const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const FILE = 'file://' + path.resolve('/tmp/dl14/sh-v14.html');
const OUT = '/home/agentuser/projects/shanghai-mahjong/tools/v14_shots';
const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => { errors.push('PAGE_EXCEPTION: ' + e.message); console.log('PAGE_EXCEPTION:', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push('PAGE_ERROR: ' + m.text()); console.log('PAGE_ERROR:', m.text()); } });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  const R = {};
  R.hook = await page.evaluate(() => !!window.__mahjong);

  // 构造听牌手牌
  await page.evaluate((T) => {
    const g = window.__mahjong.game;
    const st = g.state;
    st.players[0].hand = T.slice();
    st.players[0].melds = [];
    st.players[0].knocked = false;
    st.players[0].lockedTiles = [];
    st.players[0].knockDrawnTile = undefined;
    st.players[0].drawnTile = undefined;
    st.pendingDiscard = undefined;
    st.phase = 'draw';
    st.turn = 0;
    st.wall[st.wallIndex] = 'p5';
  }, TENPAI13);
  await page.waitForTimeout(1400);

  R.knockHint = await page.evaluate(() => {
    const h = document.querySelector('.mh-hint');
    return h ? h.textContent.trim() : '';
  });
  R.optionBadges = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.mh-opt .mh-key')).map((b) => b.textContent.trim()));

  // 设置面板 + toast
  await page.keyboard.press('s');
  await page.waitForTimeout(500);
  R.settingsOpened = await page.evaluate(() => {
    const m = document.querySelector('.mh-set-mask');
    return !!(m && m.classList.contains('mh-show'));
  });
  await page.evaluate(() => { const b = document.querySelectorAll('.mh-set-switch')[0]; if (b) b.click(); });
  await page.waitForTimeout(300);
  R.toastText = await page.evaluate(() => {
    const t = document.querySelector('.mh-toast');
    return t ? t.textContent.trim() : null;
  });
  R.hintIntact = await page.evaluate(() => {
    const h = document.querySelector('.mh-hint');
    const t = h ? h.textContent : '';
    return t.includes('已听牌');
  });
  await page.screenshot({ path: `${OUT}/07_dl_settings.png` });
  await page.evaluate(() => { const b = document.querySelector('.mh-set-close'); if (b) b.click(); });
  await page.waitForTimeout(300);

  // 规则说明
  await page.keyboard.press('h');
  await page.waitForTimeout(600);
  R.helpOpened = await page.evaluate(() => {
    const m = document.querySelector('.mh-help-mask');
    return !!(m && m.classList.contains('mh-show'));
  });
  R.helpBtnVisible = await page.evaluate(() => {
    const b = document.querySelector('.mh-help-close');
    if (!b) return false;
    const r = b.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= 800 && r.width > 0;
  });
  await page.screenshot({ path: `${OUT}/08_dl_help.png` });
  await page.evaluate(() => { const b = document.querySelector('.mh-help-close'); if (b) b.click(); });
  await page.waitForTimeout(300);

  // 敲牌
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.mh-opt')).find((x) => /敲/.test(x.textContent) && !/不敲/.test(x.textContent));
    if (b) b.click();
  });
  await page.waitForTimeout(900);
  for (let i = 0; i < 40; i++) {
    const done = await page.evaluate(() => {
      const p0 = window.__mahjong.game.state.players[0];
      return !!(p0 && p0.knocked && p0.knockDrawnTile);
    });
    if (done) break;
    await page.waitForTimeout(250);
  }
  R.afterKnock = await page.evaluate(() => {
    const g = window.__mahjong.game;
    const p0 = g.state.players[0];
    return {
      knocked: p0.knocked,
      knockDrawnTile: p0.knockDrawnTile,
      lockedLen: p0.lockedTiles.length,
      legalDiscards: g.legalDiscards(0),
    };
  });
  await page.screenshot({ path: `${OUT}/09_dl_after_knock.png` });

  // 流局标记 + 新局重置
  R.exhaustiveReset = await page.evaluate(() => {
    const g = window.__mahjong.game;
    g.state.exhaustive = true;
    g.start();
    return g.state.exhaustive === false;
  });

  // 统计行
  R.statsLineExists = await page.evaluate(() => !!document.querySelector('.mh-stats'));

  console.log('=== V1.4.0 DOWNLOAD VERIFY ===');
  console.log(JSON.stringify(R, null, 2));
  console.log('ERRORS:', JSON.stringify(errors, null, 2));

  await browser.close();
  const pass = R.hook && R.settingsOpened && R.helpOpened && R.helpBtnVisible
    && R.hintIntact && !!R.toastText
    && R.afterKnock.knocked === true && R.afterKnock.lockedLen === 13
    && R.afterKnock.legalDiscards.length === 1
    && R.exhaustiveReset && R.statsLineExists && errors.length === 0;
  console.log(pass ? 'V14_DOWNLOAD_PASS' : 'V14_DOWNLOAD_FAIL');
  process.exit(pass ? 0 : 1);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
