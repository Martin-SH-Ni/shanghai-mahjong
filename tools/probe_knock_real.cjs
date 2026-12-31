const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';
// 13 张听牌（听 5筒）
const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  // 让人类手里是听牌 13 张，轮到人类摸牌前
  await page.evaluate((T) => {
    const g = window.__mahjong.game;
    const st = g.state;
    const p0 = st.players[0];
    p0.hand = T.slice();
    p0.melds = []; p0.knocked = false; p0.knockDrawnTile = undefined; p0.lockedTiles = []; p0.drawnTile = undefined;
    st.pendingDiscard = undefined;
    st.phase = 'draw'; st.turn = 0;
    st.wall[st.wallIndex] = 'z7';   // 摸一张废牌
    g.emit();
  }, TENPAI13);
  await page.waitForTimeout(1000);

  const seen = await page.evaluate(() => ({
    opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
    hint: document.querySelector('.mh-hint')?.textContent ?? '',
  }));
  console.log('摸牌前窗口:', JSON.stringify(seen));

  // 点「敲」
  const ok = await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.mh-opt')).find((x) => /敲/.test(x.textContent || '') && !/不敲/.test(x.textContent || ''));
    if (!b) return false;
    b.click();
    return true;
  });
  console.log('点敲 =', ok);
  await page.waitForTimeout(1200);

  const after = await page.evaluate(() => {
    const g = window.__mahjong.game, p0 = g.state.players[0];
    return {
      knocked: p0.knocked, lockedLen: p0.lockedTiles.length, knockDrawnTile: p0.knockDrawnTile,
      legalDiscards: g.legalDiscards(0), handLen: p0.hand.length,
      phase: g.state.phase, opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
      hint: document.querySelector('.mh-hint')?.textContent ?? '',
    };
  });
  console.log('敲之后:', JSON.stringify(after));

  // 真实点击手牌，把新摸的废牌打出去
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const idx = await page.evaluate(() => window.__mahjong.game.state.players[0].hand.indexOf('z7'));
  const pt = await page.evaluate((i) => window.__mahjong.tilePoint(i), idx);
  if (pt) {
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(120);
    const sel = await page.evaluate(() => window.__mahjong.selectedIndex());
    const pt2 = await page.evaluate((i) => window.__mahjong.tilePoint(i), idx);
    await page.mouse.click(pt2.x, pt2.y);
    await page.waitForTimeout(250);
    const st = await page.evaluate(() => {
      const s = window.__mahjong.game.state;
      return { sel: window.__mahjong.selectedIndex(), handLen: s.players[0].hand.length, knocked: s.players[0].knocked, phase: s.phase };
    });
    console.log('点 z7 打出: sel1=' + sel, JSON.stringify(st));
  }
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
