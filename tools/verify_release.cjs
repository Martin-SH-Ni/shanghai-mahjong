// 验证 release 交付的单文件 HTML 真能跑敲牌流程（file:// 协议）
const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const path = require('path');

const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const FILE = 'file://' + path.resolve('/home/agentuser/projects/shanghai-mahjong/release/上海敲麻.html');
const OUT = '/home/agentuser/projects/shanghai-mahjong/tools/knock_shots';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('EXCEPTION: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });

  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  const hasHook = await page.evaluate(() => !!window.__mahjong);
  console.log('__mahjong 钩子存在:', hasHook);

  // 构造听牌手牌 + 摸牌前窗口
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
    g.emit(); // 状态被测试强制改动后必须 emit，否则选项条不刷新
    return { calls: g.legalCalls(0).map((a) => a.type) };
  });
  console.log('构造后 legalCalls:', JSON.stringify(setup));

  await page.waitForTimeout(1000);
  const before = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button')).map((b) => b.textContent.trim());
    const st = window.__mahjong.game.state;
    return { buttons: btns, phase: st.phase, turn: st.turn };
  });
  console.log('敲牌选项条:', JSON.stringify(before));
  await page.screenshot({ path: `${OUT}/10_release_option.png` });

  const clicked = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const t = btns.find((b) => /敲/.test(b.textContent || '') && !/不敲/.test(b.textContent || ''));
    if (!t) return false;
    t.click();
    return true;
  });
  await page.waitForTimeout(1000);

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
  console.log('点击敲之后:', JSON.stringify(after));
  await page.screenshot({ path: `${OUT}/11_release_after.png` });

  console.log('=== ERRORS ===');
  console.log(errs.length ? errs.join('\n') : '(无)');

  const pass = before.buttons.some((b) => /敲/.test(b)) &&
    after.knocked === true && after.knockDrawnTile === 'p5' &&
    after.legal.length === 1 && after.lockedLen === 13 && errs.length === 0;

  console.log('=== RELEASE 验收:', pass ? 'PASS' : 'FAIL', '===');

  await browser.close();
  process.exit(pass ? 0 : 1);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
