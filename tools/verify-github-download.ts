/**
 * 验收：从 GitHub 下载下来的单文件 HTML 真的能玩
 */
import { chromium } from '/home/agentuser/.hermes/hermes-agent/node_modules/playwright/index.mjs';
import { resolve } from 'node:path';

const file = 'file://' + resolve('/tmp/mj_dl.html');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors: string[] = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(file, { waitUntil: 'load' });

let sel = false, discarded = false, aiMoved = false, passes = 0;
for (let i = 0; i < 50; i++) {
  const s = await page.evaluate(() => {
    const st = window.__mahjong.game.state;
    return { phase: st.phase, turn: st.turn, wall: st.wallIndex,
      disc: st.players.map((p: { discarded: unknown[] }) => p.discarded.length),
      opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent?.trim() ?? '') };
  });
  if (s.phase === 'meldCall' && s.opts.length) {
    const i2 = s.opts.findIndex((o) => o.includes('过'));
    if (i2 >= 0) { await page.locator('.mh-opt').nth(i2).click(); passes++; await page.waitForTimeout(400); continue; }
  }
  if (s.phase === 'discard' && s.turn === 0) {
    const before = s.disc[0];
    const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
    if (pt) {
      await page.mouse.click(pt.x, pt.y);
      await page.waitForTimeout(180);
      if ((await page.evaluate(() => window.__mahjong.selectedIndex())) === 0) sel = true;
      await page.mouse.click(pt.x, pt.y);
      await page.waitForTimeout(500);
      if ((await page.evaluate(() => window.__mahjong.game.state.players[0].discarded.length)) > before) discarded = true;
    }
    continue;
  }
  await page.waitForTimeout(600);
  const n = await page.evaluate(() => window.__mahjong.game.state.wallIndex);
  if (n > s.wall) aiMoved = true;
}
console.log('SELECT_ONCE:', sel, '| DISCARDED:', discarded, '| AI_MOVED:', aiMoved, '| PASSES:', passes);
console.log('ERRORS:', errors.length ? JSON.stringify(errors) : 'none');
await page.screenshot({ path: '/tmp/mj_gh.png' });
await browser.close();
console.log(sel && discarded && aiMoved && !errors.length ? 'GH_PLAYABLE_OK' : 'GH_PLAYABLE_FAIL');
