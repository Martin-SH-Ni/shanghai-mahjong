import { chromium } from '/home/agentuser/.hermes/hermes-agent/node_modules/playwright/index.mjs';
import { resolve } from 'node:path';

const file = 'file://' + resolve('dist-single/上海敲麻.html');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors: string[] = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(file, { waitUntil: 'load' });

for (let i = 0; i < 12; i++) {
  await page.waitForTimeout(1000);
  const s = await page.evaluate(() => {
    const st = window.__mahjong.game.state;
    return { phase: st.phase, turn: st.turn, wall: st.wallIndex, wallEnd: st.wallEnd,
      hands: st.players.map((p) => p.hand.length), melds: st.players.map((p) => p.melds.length),
      disc: st.players.map((p) => p.discarded.length) };
  });
  console.log(i, JSON.stringify(s));
}
console.log('ERRORS:', errors.length ? JSON.stringify(errors) : 'none');
await browser.close();
