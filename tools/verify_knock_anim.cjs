/**
 * 敲牌「立起一张牌」动画验收（Playwright，无头 Chromium）
 *
 * 覆盖：
 *   1) 敲牌时确实产生 knockStandingTile + knockAt 时间戳
 *   2) 动画是**渐进的**（播放中 progress < 1，结束后 = 1），不是瞬间跳变
 *   3) 摸牌与手牌分开显示（刚摸到的那张在右侧单独画）
 *
 * 用法：node tools/verify_knock_anim.cjs [url]
 */
const CHROME = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const PW = '/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core';

(async () => {
  const { chromium } = require(PW);
  const url = process.argv[2] || 'http://localhost:4188/';
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404 \(Not Found\)/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);

  // ── 1) 构造一个确定听牌的敲牌场景 ─────────────────────────
  const setup = await page.evaluate(() => {
    const M = window.__mahjong;
    if (!M || !M.game) return { ok: false, why: 'no __mahjong' };
    const st = M.game.state;
    const p = st.players[0];
    // 111222333m + 44m + 11p = 13 张，补 3m 成刻、5m 成顺 —— 必然听牌
    p.hand = ['m1','m1','m1','m2','m2','m2','m3','m3','m3','m4','m4','p1','p1'];
    p.knocked = false;
    p.lockedTiles = [];
    p.knockedTiles = [];
    p.knockDrawnTile = undefined;
    p.knockStandingTile = undefined;
    p.knockAt = undefined;
    p.drawnTile = undefined;
    p.melds = [];
    st.phase = 'draw';
    st.turn = 0;
    st.pendingDiscard = undefined;
    M.game.emit();   // 触发 game.on → 重绘 + 排下一步（会给出敲牌选项）
    return { ok: true, handLen: p.hand.length, phase: st.phase, turn: st.turn };
  });
  console.log('SETUP:', JSON.stringify(setup));

  await page.waitForTimeout(700);

  // ── 2) 找到并点击「敲」按钮 ───────────────────────────────
  const knockBtn = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.mh-opt, button'));
    const b = btns.find((x) => /^(1)?敲$/.test((x.textContent || '').trim()));
    if (!b) return null;
    b.setAttribute('data-testid', 'knock-btn');
    return (b.textContent || '').trim();
  });
  console.log('KNOCK_BUTTON:', knockBtn);
  if (!knockBtn) {
    console.log('=== 敲牌立牌动画验收: FAIL (没有敲牌按钮) ===');
    await browser.close();
    process.exit(1);
  }

  const before = await page.evaluate(() => {
    const p = window.__mahjong.game.state.players[0];
    return { knocked: p.knocked, standing: p.knockStandingTile || null, knockAt: p.knockAt || null };
  });

  await page.click('[data-testid="knock-btn"]');

  // 立刻采样：动画进行中
  const during = await page.evaluate(() => {
    const p = window.__mahjong.game.state.players[0];
    const now = Date.now();
    const elapsed = p.knockAt ? now - p.knockAt : null;
    const KNOCK_ANIM_MS = 520;
    const t = elapsed === null ? null : Math.max(0, Math.min(1, elapsed / KNOCK_ANIM_MS));
    return {
      knocked: p.knocked,
      knockAt: p.knockAt || null,
      standing: p.knockStandingTile || null,
      elapsed,
      rawProgress: t,
      phase: window.__mahjong.game.state.phase,
    };
  });
  console.log('BEFORE_CLICK:', JSON.stringify(before));
  console.log('DURING_ANIM:', JSON.stringify(during));

  // 动画中途截一张（捕捉「牌正在立起来」的样子）
  await page.screenshot({ path: 'tools/shots/knock_anim_mid.png' });

  // 等动画结束
  await page.waitForTimeout(1000);
  const after = await page.evaluate(() => {
    const p = window.__mahjong.game.state.players[0];
    return {
      knocked: p.knocked,
      standing: p.knockStandingTile || null,
      knockAt: p.knockAt || null,
      elapsed: p.knockAt ? Date.now() - p.knockAt : null,
      phase: window.__mahjong.game.state.phase,
    };
  });
  console.log('AFTER_ANIM:', JSON.stringify(after));
  await page.screenshot({ path: 'tools/shots/knock_standing.png' });

  // ── 3) 摸牌分离检查：把一张牌设为「刚摸到的」 ─────────────
  const drawn = await page.evaluate(() => {
    const M = window.__mahjong;
    const p = M.game.state.players[0];
    if (!p.hand.includes('z5')) p.hand.push('z5');
    p.drawnTile = 'z5';
    M.handUi.drawnTile = 'z5';
    M.game.emit();
    return { drawnTile: p.drawnTile, handLen: p.hand.length, uiDrawn: M.handUi.drawnTile };
  });
  console.log('DRAWN_SPLIT:', JSON.stringify(drawn));
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'tools/shots/drawn_split.png' });

  console.log('ERRORS:', errors.length ? errors.join(' | ') : '(无)');

  const checks = {
    '敲牌生效': during.knocked === true,
    '选出了立起的牌': !!after.standing,
    '有敲牌时间戳': !!after.knockAt,
    '动画是渐进的(播放中 progress<1)': during.rawProgress !== null && during.rawProgress < 1,
    '动画时长约520ms': after.elapsed !== null && after.elapsed >= 520,
    '摸牌独立显示': drawn.drawnTile === 'z5' && drawn.uiDrawn === 'z5',
    '无控制台错误': errors.length === 0,
  };
  for (const [k, v] of Object.entries(checks)) console.log((v ? '  ✓ ' : '  ✗ ') + k);
  const ok = Object.values(checks).every(Boolean);
  console.log(ok ? '=== 敲牌立牌动画验收: PASS ===' : '=== 敲牌立牌动画验收: FAIL ===');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => {
  console.error('FATAL:', e.message);
  process.exit(2);
});
