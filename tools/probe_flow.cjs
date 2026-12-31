const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';
// 13 张听牌，听 5筒
const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];
const WAIT = 'p5';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  const log = { knockWindow: 0, huWindow: 0, huShown: 0, waitsMissed: 0, knocked: false };

  // 等人类第一次出牌，然后把人类手牌换成听牌手牌（13张 + 1张废牌）
  for (let i = 0; i < 200; i++) {
    const s = await page.evaluate(() => {
      const st = window.__mahjong.game.state;
      return { phase: st.phase, turn: st.turn, len: st.players[0].hand.length };
    });
    if (s.phase === 'discard' && s.turn === 0) break;
    // 途中处理 AI 选项（没人会问人类）
    await page.waitForTimeout(200);
  }
  await page.evaluate((T) => {
    const g = window.__mahjong.game;
    const st = g.state;
    st.players[0].hand = T.concat(['z7']).sort();  // 14 张：听牌 13 + 废牌 z7
    g.emit();
  }, TENPAI13);
  await page.waitForTimeout(600);

  for (let step = 0; step < 900; step++) {
    const s = await page.evaluate((W) => {
      const st = window.__mahjong.game.state;
      const opts = Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim());
      const p0 = st.players[0];
      const pend = st.pendingDiscard;
      return {
        phase: st.phase, turn: st.turn, opts,
        mask: !!document.querySelector('.mh-mask.mh-show'),
        handLen: p0.hand.length,
        pend: pend ? { tile: pend.tile, from: pend.from } : null,
        knocked: p0.knocked,
        disc: p0.discarded.length,
      };
    }, WAIT);

    if (s.mask) break;
    if (s.knocked) log.knocked = true;

    // 人类摸牌前（draw 阶段）是否给敲牌窗口
    if (s.phase === 'draw' && s.turn === 0) log.knockWindow++;

    // 别人打出听牌，但操作条里没有「胡」
    if (s.pend && s.pend.tile === WAIT && s.pend.from !== 0) {
      log.huWindow++;
      if (s.opts.some((o) => /胡/.test(o))) log.huShown++;
      else log.waitsMissed++;
    }

    if (s.opts.length > 0) {
      const huIdx = s.opts.findIndex((o) => /胡|自摸/.test(o));
      const knockIdx = s.opts.findIndex((o) => /敲/.test(o) && !/不敲/.test(o));
      const idx = huIdx >= 0 ? huIdx : knockIdx >= 0 ? knockIdx : s.opts.length - 1;
      await page.evaluate((i) => {
        const b = document.querySelectorAll('.mh-opt')[i];
        if (b) b.click();
      }, idx).catch(() => {});
      await page.waitForTimeout(200);
      continue;
    }

    if (s.phase === 'discard' && s.turn === 0) {
      // 保证手牌是听牌+废牌，并打出废牌
      await page.evaluate((T) => {
        const g = window.__mahjong.game;
        const st = g.state;
        const p0 = st.players[0];
        if (!p0.hand.includes('z7')) {
          p0.hand = T.concat(['z7']).sort();
        }
        g.emit();
      }, TENPAI13);
      await page.waitForTimeout(150);
      // 找到 z7 的下标，点两次
      const idxOf = await page.evaluate(() => {
        const st = window.__mahjong.game.state;
        return st.players[0].hand.indexOf('z7');
      });
      if (idxOf >= 0) {
        const pt = await page.evaluate((i) => window.__mahjong.tilePoint(i), idxOf);
        await page.mouse.click(pt.x, pt.y);
        await page.waitForTimeout(120);
        const pt2 = await page.evaluate((i) => window.__mahjong.tilePoint(i), idxOf);
        await page.mouse.click(pt2.x, pt2.y);
        await page.waitForTimeout(200);
        continue;
      }
    }
    await page.waitForTimeout(160);
  }
  console.log('LOG:', JSON.stringify(log, null, 2));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
