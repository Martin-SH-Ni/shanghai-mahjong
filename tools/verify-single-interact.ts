/**
 * 单文件版完整交互验收：
 *  1) 人类点一次手牌 → 必须立刻选中（回归本次修的 bug）
 *  2) 再点一次 → 打出
 *  3) 遇到鸣牌响应 → 点「过」放行
 *  4) AI 能持续推进
 */
import { chromium } from '/home/agentuser/.hermes/hermes-agent/node_modules/playwright/index.mjs';
import { resolve } from 'node:path';

const file = 'file://' + resolve('dist-single/上海敲麻.html');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors: string[] = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(file, { waitUntil: 'load' });

const sig = () => page.evaluate(() => {
  const st = window.__mahjong.game.state;
  return {
    phase: st.phase, turn: st.turn, wall: st.wallIndex,
    hands: st.players.map((p: { hand: unknown[] }) => p.hand.length),
    disc: st.players.map((p: { discarded: unknown[] }) => p.discarded.length),
    hint: document.querySelector('.mh-hint')?.textContent?.trim() ?? '',
    opts: Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent?.trim() ?? ''),
  };
});

let humanDiscarded = false;
let selOk = false;
let aiAdvanced = false;
let passUsed = 0;

for (let step = 0; step < 60; step++) {
  const s = await sig();

  // 鸣牌响应：点最后一个「过」
  if (s.phase === 'meldCall' && s.opts.length > 0) {
    const idx = s.opts.findIndex((o) => o.includes('过'));
    if (idx >= 0) {
      const btns = page.locator('.mh-opt');
      await btns.nth(idx).click();
      passUsed++;
      await page.waitForTimeout(500);
      continue;
    }
  }

  // 人类出牌回合
  if (s.phase === 'discard' && s.turn === 0) {
    const before = s.disc[0];
    const pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
    if (pt) {
      await page.mouse.click(pt.x, pt.y);
      await page.waitForTimeout(200);
      const sel = await page.evaluate(() => window.__mahjong.selectedIndex());
      if (sel === 0) selOk = true;
      await page.mouse.click(pt.x, pt.y);
      await page.waitForTimeout(600);
      const after = await sig();
      if (after.disc[0] > before) humanDiscarded = true;
    }
    continue;
  }

  await page.waitForTimeout(700);
  const n = await sig();
  if (n.wall > s.wall || n.disc.some((d: number, i: number) => d > s.disc[i])) {
    aiAdvanced = true;
  }
}

console.log('SELECT_ON_FIRST_CLICK:', selOk);
console.log('HUMAN_DISCARDED:', humanDiscarded);
console.log('AI_ADVANCED:', aiAdvanced);
console.log('PASS_USED:', passUsed);
console.log('ERRORS:', errors.length ? JSON.stringify(errors) : 'none');
await page.screenshot({ path: '/tmp/mj_final.png' });
await browser.close();
console.log(selOk && humanDiscarded && aiAdvanced && !errors.length ? 'INTERACT_OK' : 'INTERACT_FAIL');
