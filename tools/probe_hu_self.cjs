const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';
const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  /* ---------- 1) 自摸链路 ---------- */
  await page.evaluate((T) => {
    const g = window.__mahjong.game;
    const st = g.state;
    const p0 = st.players[0];
    p0.hand = T.concat(['p5']);      // 14 张，自摸 5筒
    p0.melds = []; p0.knocked = false; p0.knockDrawnTile = undefined; p0.drawnTile = 'p5';
    st.phase = 'discard'; st.turn = 0; st.pendingDiscard = undefined;
    g.emit();
  }, TENPAI13);
  await page.waitForTimeout(900);
  const z1 = await page.evaluate(() => {
    const g = window.__mahjong.game;
    return {
      opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
      canWinSelf: g.canWin(0, true),
      legalSelf: g.legalSelfActions(0).map((a) => a.type),
      hint: document.querySelector('.mh-hint')?.textContent ?? '',
    };
  });
  console.log('自摸场景:', JSON.stringify(z1));

  // 点「自摸」
  const clickedZimo = await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.mh-opt')).find((x) => /自摸|胡/.test(x.textContent || ''));
    if (!b) return false;
    b.click();
    return true;
  });
  await page.waitForTimeout(900);
  const z2 = await page.evaluate(() => {
    const st = window.__mahjong.game.state;
    return {
      phase: st.phase,
      mask: !!document.querySelector('.mh-mask.mh-show'),
      scores: st.players.map((p) => p.score),
      text: document.body.innerText.slice(0, 120).replace(/\n+/g, '|'),
    };
  });
  console.log('点自摸后(clicked=' + clickedZimo + '):', JSON.stringify(z2));

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
