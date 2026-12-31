const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';
const ROUNDS = Number(process.argv[3] || 1);

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  const stats = { knockSeen: 0, huSeen: 0, zimoSeen: 0, humanDiscards: 0, rounds: 0, stuck: [] };

  for (let r = 0; r < ROUNDS; r++) {
    let steps = 0, lastSig = '', sameCount = 0;
    while (steps++ < 1200) {
      const s = await page.evaluate(() => {
        const st = window.__mahjong.game.state;
        return {
          phase: st.phase, turn: st.turn,
          opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
          mask: !!document.querySelector('.mh-mask.mh-show'),
          handLen: st.players[0].hand.length,
          disc: st.players[0].discarded.length,
        };
      });
      const sig = JSON.stringify(s);
      if (sig === lastSig) sameCount++; else { sameCount = 0; lastSig = sig; }
      if (sameCount > 40) { stats.stuck.push(s); break; }
      if (s.mask) { stats.rounds++; break; }
      if (s.opts.some((o) => /敲/.test(o) && !/不敲/.test(o))) stats.knockSeen++;
      if (s.opts.some((o) => /胡/.test(o))) stats.huSeen++;
      if (s.opts.some((o) => /自摸/.test(o))) stats.zimoSeen++;

      if (s.opts.length > 0) {
        const winIdx = s.opts.findIndex((o) => /胡|自摸/.test(o));
        const knockIdx = s.opts.findIndex((o) => /敲/.test(o) && !/不敲/.test(o));
        const idx = winIdx >= 0 ? winIdx : knockIdx >= 0 ? knockIdx : s.opts.length - 1;
        await page.evaluate((i) => {
          const b = document.querySelectorAll('.mh-opt')[i];
          if (b) b.click();
        }, idx).catch(() => {});
        await page.waitForTimeout(200);
        continue;
      }
      if (s.phase === 'discard' && s.turn === 0) {
        const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
        if (pt) {
          await page.mouse.click(pt.x, pt.y);
          await page.waitForTimeout(120);
          const pt2 = await page.evaluate(() => window.__mahjong.tilePoint(0));
          await page.mouse.click(pt2.x, pt2.y);
          await page.waitForTimeout(200);
          stats.humanDiscards++;
          continue;
        }
      }
      await page.waitForTimeout(180);
    }
    console.log(`round ${r} done, steps=${steps}, stats=${JSON.stringify(stats)}`);
    if (stats.stuck.length) {
      await page.screenshot({ path: `/home/agentuser/projects/shanghai-mahjong/tools/shots/stuck_${r}.png` });
      break;
    }
    await page.evaluate(() => {
      const b = document.querySelector('.mh-next');
      if (b) b.click();
    }).catch(() => {});
    await page.waitForTimeout(800);
  }
  console.log('STATS:', JSON.stringify(stats, null, 2));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
