/**
 * 单文件版交互验收（修正版）
 * 关键：必须等到 phase==='discard' && turn===HUMAN(0) 才是人类回合，
 *      否则点击会被引擎拒绝（selectedIndex 保持 null）。
 */
import { chromium } from '/home/agentuser/.hermes/hermes-agent/node_modules/playwright/index.mjs';
import { resolve } from 'node:path';

const file = 'file://' + resolve('dist-single/上海敲麻.html');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));

await page.goto(file, { waitUntil: 'load' });

const sig = () => page.evaluate(() => {
  const st = window.__mahjong.game.state;
  return {
    phase: st.phase, turn: st.turn, wallIndex: st.wallIndex,
    handLen: st.players.map(p => p.hand.length),
    discards: st.players.map(p => p.discarded.length),
    hint: document.querySelector('.mh-hint')?.textContent?.trim() ?? '',
    optCount: document.querySelectorAll('.mh-opt').length,
  };
});

// 轮询等待人类回合
async function waitHumanTurn(maxMs = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const s = await sig();
    if (s.phase === 'discard' && s.turn === 0) return s;
    await page.waitForTimeout(250);
  }
  return null;
}

const s0 = await waitHumanTurn();
console.log('HUMAN_TURN:', JSON.stringify(s0));
if (!s0) { console.log('NO_HUMAN_TURN'); await browser.close(); process.exit(1); }

// 点第一张 → 选中
let pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
await page.mouse.click(pt.x, pt.y);
await page.waitForTimeout(250);
const sel = await page.evaluate(() => window.__mahjong.selectedIndex());
console.log('SELECTED_AFTER_1_CLICK:', sel);

// 再点一次 → 打出
pt = await page.evaluate(() => window.__mahjong.tilePoint(0));
await page.mouse.click(pt.x, pt.y);
await page.waitForTimeout(1200);
const s1 = await sig();
console.log('AFTER_DISCARD:', JSON.stringify(s1));

// 等 AI 推进
await page.waitForTimeout(9000);
const s2 = await sig();
console.log('AFTER_9S:', JSON.stringify(s2));

const humanDiscarded = s1.discards[0] > s0.discards[0];
const advanced = s2.wallIndex > s1.wallIndex || s2.discards.some((d, i) => d > s1.discards[i]);
console.log('HUMAN_DISCARDED:', humanDiscarded);
console.log('AI_ADVANCED:', advanced);
console.log('ERRORS:', errors.length ? JSON.stringify(errors) : 'none');

await page.screenshot({ path: '/tmp/mj_single3.png' });
await browser.close();
console.log(sel === 0 && humanDiscarded && advanced && !errors.length ? 'INTERACT_OK' : 'INTERACT_FAIL');
