// v1.4.0 新功能 Playwright 验收
// 覆盖：敲牌锁定 / 听牌提示 / 设置面板 / 规则说明 / 统计 / toast 不覆盖关键提示
const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');

const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4188/';
const OUT = '/home/agentuser/projects/shanghai-mahjong/tools/v14_shots';
const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => { errors.push('PAGE_EXCEPTION: ' + e.message); console.log('PAGE_EXCEPTION:', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push('PAGE_ERROR: ' + m.text()); console.log('PAGE_ERROR:', m.text()); } });

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const R = {};

  // ═══ 1. 听牌提示 + 敲牌（先做，避免被规则档影响）═══
  const setup = await page.evaluate((T) => {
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
    return { calls: g.legalCalls(0).map((a) => a.type), handLen: st.players[0].hand.length };
  }, TENPAI13);
  R.setup = setup;

  await page.waitForTimeout(1400);
  R.knockHint = await page.evaluate(() => {
    const h = document.querySelector('.mh-hint');
    return h ? h.textContent.trim() : '';
  });
  R.optionButtons = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()));
  R.optionBadges = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.mh-opt .mh-key')).map((b) => b.textContent.trim()));
  await page.screenshot({ path: `${OUT}/04_knock_tenpai.png` });

  // ═══ 2. 设置面板切换 → toast 不应覆盖听牌提示 ═══
  await page.keyboard.press('s');
  await page.waitForTimeout(400);
  R.settingsOpened = await page.evaluate(() => {
    const m = document.querySelector('.mh-set-mask');
    return !!(m && m.classList.contains('mh-show'));
  });
  R.settingsButtons = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.mh-set-btn')).map((b) => b.textContent.trim()));
  await page.screenshot({ path: `${OUT}/01_settings.png` });

  await page.evaluate(() => {
    const b = document.querySelectorAll('.mh-set-switch')[0];
    if (b) b.click();
  });
  await page.waitForTimeout(300);
  R.toastText = await page.evaluate(() => {
    const t = document.querySelector('.mh-toast');
    return t ? t.textContent.trim() : null;
  });
  R.toastVisible = await page.evaluate(() => {
    const t = document.querySelector('.mh-toast');
    return !!(t && t.classList.contains('mh-show'));
  });
  // 关键：底部听牌提示必须还在
  R.hintAfterToast = await page.evaluate(() => {
    const h = document.querySelector('.mh-hint');
    return h ? h.textContent.trim() : '';
  });
  R.toastDoesNotClobberHint =
    R.hintAfterToast.includes('已听牌') || R.hintAfterToast.includes('可敲');
  await page.screenshot({ path: `${OUT}/02_toast.png` });

  // 切到严档 → 验证规则生效
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.mh-set-btn')).find((x) => x.textContent.includes('严档'));
    if (b) b.click();
  });
  await page.waitForTimeout(400);
  R.strictRulesApplied = await page.evaluate(() => {
    const r = window.__mahjong.game.state.rules;
    return { id: r.id, mustMeld: r.mustMeld, maxFan: r.maxFan, ronMode: r.ronMode };
  });
  // 切回默认档
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.mh-set-btn')).find((x) => x.textContent.includes('默认档'));
    if (b) b.click();
  });
  await page.waitForTimeout(300);

  await page.evaluate(() => {
    const b = document.querySelector('.mh-set-close');
    if (b) b.click();
  });
  await page.waitForTimeout(300);
  R.settingsClosed = await page.evaluate(() => {
    const m = document.querySelector('.mh-set-mask');
    return !!(m && !m.classList.contains('mh-show'));
  });

  // ═══ 3. 规则说明 ═══
  await page.keyboard.press('h');
  await page.waitForTimeout(500);
  R.helpOpened = await page.evaluate(() => {
    const m = document.querySelector('.mh-help-mask');
    return !!(m && m.classList.contains('mh-show'));
  });
  R.helpTitle = await page.evaluate(() => {
    const h = document.querySelector('.mh-help-panel h2');
    return h ? h.textContent.trim() : '';
  });
  R.helpMentionsFlow = await page.evaluate(() => {
    const m = document.querySelector('.mh-help-panel');
    return !!(m && m.textContent.includes('流局'));
  });
  await page.screenshot({ path: `${OUT}/03_help.png` });
  await page.evaluate(() => {
    const b = document.querySelector('.mh-help-close');
    if (b) b.click();
  });
  await page.waitForTimeout(300);

  // ═══ 4. 敲牌 → 锁定 13 张 → 只能打新摸的牌 ═══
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
      lockedLen: p0.lockedTiles ? p0.lockedTiles.length : null,
      legalDiscards: g.legalDiscards(0),
      hint: (document.querySelector('.mh-hint') || {}).textContent || '',
    };
  });
  await page.screenshot({ path: `${OUT}/05_after_knock.png` });

  // ═══ 5. 统计摘要行 ═══
  R.statsLineExists = await page.evaluate(() => !!document.querySelector('.mh-stats'));

  console.log('=== V1.4.0 SUMMARY ===');
  console.log(JSON.stringify(R, null, 2));
  console.log('ERRORS:', JSON.stringify(errors, null, 2));

  await browser.close();
  const pass = R.settingsOpened && R.settingsClosed && R.helpOpened && R.helpMentionsFlow
    && R.afterKnock.knocked === true && R.afterKnock.lockedLen === 13
    && R.afterKnock.legalDiscards.length === 1
    && R.toastDoesNotClobberHint && R.toastVisible
    && R.statsLineExists && errors.length === 0;
  console.log(pass ? 'V14_ACCEPT_PASS' : 'V14_ACCEPT_FAIL');
  process.exit(pass ? 0 : 1);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
