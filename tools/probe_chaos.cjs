const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';
const ROUNDS = Number(process.argv[3] || 10);

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('EX: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push('C: ' + m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  const tally = { chi: 0, pon: 0, kan: 0, hu: 0, knock: 0, pass: 0, discards: 0, rounds: 0, huByMe: 0, zimoByMe: 0 };

  for (let round = 0; round < ROUNDS; round++) {
    let ended = false;
    for (let step = 0; step < 1000; step++) {
      const s = await page.evaluate(() => {
        const st = window.__mahjong.game.state;
        const p0 = st.players[0];
        return {
          phase: st.phase, turn: st.turn,
          opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim()),
          mask: !!document.querySelector('.mh-mask.mh-show'),
          hint: document.querySelector('.mh-hint')?.textContent ?? '',
          hand: p0.hand.length, knocked: p0.knocked,
          scores: st.players.map((p) => p.score),
        };
      });
      if (s.mask) {
        ended = true;
        tally.rounds++;
        const txt = await page.evaluate(() => document.body.innerText.slice(0, 160).replace(/\n+/g, '|'));
        if (/你\s*\n?\s*\+/.test(txt) || /你\|+/.test(txt)) { /* noop */ }
        console.log(`r${round} END step=${step} scores=${JSON.stringify(s.scores)} :: ${txt}`);
        break;
      }
      if (s.opts.length) {
        // 随机挑一个合法选项（真人可能点任何）
        const picks = s.opts.map((o, i) => i);
        const idx = picks[Math.floor(Math.random() * picks.length)];
        const label = s.opts[idx];
        if (/吃/.test(label)) tally.chi++;
        else if (/碰/.test(label)) tally.pon++;
        else if (/杠/.test(label)) tally.kan++;
        else if (/自摸/.test(label)) tally.zimoByMe++;
        else if (/胡/.test(label)) tally.huByMe++;
        else if (/敲/.test(label) && !/不敲/.test(label)) tally.knock++;
        else tally.pass++;
        await page.evaluate((i) => document.querySelectorAll('.mh-opt')[i]?.click(), idx);
        await page.waitForTimeout(90);
        continue;
      }
      if (s.phase === 'discard' && s.turn === 0 && s.hint !== '') {
        const pick = await page.evaluate(() => {
          const M = window.__mahjong, g = M.game, st = g.state, p0 = st.players[0];
          const legal = g.legalDiscards(0);
          const cands = [];
          for (let i = 0; i < p0.hand.length; i++) {
            if (legal.includes(p0.hand[i])) cands.push(i);
          }
          if (!cands.length) return null;
          const i = cands[Math.floor(Math.random() * cands.length)];
          return { i, pt: M.tilePoint(i) };
        });
        if (pick) {
          await page.mouse.click(pick.pt.x, pick.pt.y);
          await page.waitForTimeout(75);
          const pt2 = await page.evaluate((i) => window.__mahjong.tilePoint(i), pick.i);
          await page.mouse.click(pt2.x, pt2.y);
          await page.waitForTimeout(100);
          tally.discards++;
          continue;
        }
      }
      await page.waitForTimeout(65);
    }
    if (!ended) { console.log(`r${round} NOT ENDED`); break; }
    await page.evaluate(() => {
      const b = Array.from(document.querySelectorAll('button')).find((x) => /下一局|再来一局/.test(x.textContent || ''));
      if (b) b.click();
    });
    await page.waitForTimeout(1000);
  }
  console.log('TALLY', JSON.stringify(tally));
  console.log('ERRS', JSON.stringify(errs.slice(0, 8)));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
