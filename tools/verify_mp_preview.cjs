const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const path = require('path');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const FILE = 'file://' + path.resolve('/home/agentuser/projects/shanghai-mahjong/miniprogram/preview.html');
const OUT = '/home/agentuser/projects/shanghai-mahjong/tools/shots';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('EX: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('C: ' + m.text()); });
  await page.goto(FILE, { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  const boot = await page.evaluate(() => !!window.__page && !!window.__page._game);
  console.log('boot:', boot);

  // 截一张局中图
  for (let i = 0; i < 60; i++) {
    const s = await page.evaluate(() => {
      const p = window.__page;
      const st = p._game.state;
      return { phase: st.phase, turn: st.turn, opts: p._options.length };
    });
    if (s.phase === 'discard' && s.turn === 0) break;
    await page.waitForTimeout(120);
  }
  await page.screenshot({ path: `${OUT}/mp_midgame.png` });
  console.log('shot1 saved');

  // 走完整局
  let steps = 0, ended = false;
  for (let i = 0; i < 1500; i++) {
    const r = await page.evaluate(() => {
      const p = window.__page;
      const st = p._game.state;
      if (p._roundOver) return 'over';
      if (p._options.length) {
        const hu = p._options.findIndex(o => /自摸|胡/.test(o.label));
        const kn = p._options.findIndex(o => /敲/.test(o.label));
        p.chooseOption(hu >= 0 ? hu : kn >= 0 ? kn : p._options.length - 1);
        return 'opt';
      }
      if (st.phase === 'discard' && st.turn === 0) {
        const hand = st.players[0].hand;
        const legal = p._game.legalDiscards(0);
        for (let j = 0; j < hand.length; j++) {
          if (legal.indexOf(hand[j]) >= 0) { p.tapHand(j); p.tapHand(j); return 'disc'; }
        }
        return 'nolegal';
      }
      p.step();
      return 'step';
    });
    steps++;
    if (r === 'over') { ended = true; break; }
    if (r === 'nolegal') break;
  }
  console.log('ended:', ended, 'steps:', steps);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/mp_result.png` });
  const res = await page.evaluate(() => window.__page.data.result);
  console.log('result:', JSON.stringify(res));
  console.log('ERRORS:', JSON.stringify(errs.slice(0, 5)));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
