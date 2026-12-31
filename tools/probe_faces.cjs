const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';
const OUT = '/home/agentuser/projects/shanghai-mahjong/tools/shots';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // 给人类发一手包含 条/筒/万 的牌，看辨识度
  await page.evaluate(() => {
    const g = window.__mahjong.game;
    const st = g.state;
    st.players[0].hand = ['m1','m5','m9','p2','p5','p8','s1','s2','s5','s6','s9','z1','z5'];
    st.players[0].melds = [];
    st.players[0].knocked = false;
    st.players[0].drawnTile = undefined;
    st.phase = 'discard';
    st.turn = 0;
    g.emit();
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/probe_faces.png` });
  // 手牌单张尺寸
  console.log('tilePoint(0):', JSON.stringify(await page.evaluate(() => window.__mahjong.tilePoint(0))));
  console.log('tilePoint(1):', JSON.stringify(await page.evaluate(() => window.__mahjong.tilePoint(1))));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
