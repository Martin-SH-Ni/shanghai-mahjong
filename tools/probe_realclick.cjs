const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = process.argv[2] || 'http://127.0.0.1:4321/';
const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];

async function clickReal(page, textRe, exclude) {
  const box = await page.evaluate(({ src, ex }) => {
    const re = new RegExp(src);
    const exRe = ex ? new RegExp(ex) : null;
    const b = Array.from(document.querySelectorAll('.mh-opt')).find((x) => re.test(x.textContent) && !(exRe && exRe.test(x.textContent)));
    if (!b) return null;
    const r = b.getBoundingClientRect();
    // 该点上真正会接收事件的元素
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, topEl: el ? (el.className || el.tagName) : 'none' };
  }, { src: textRe, ex: exclude });
  if (!box) return { ok: false, missing: true };
  await page.mouse.click(box.x, box.y);
  return { ok: true, ...box };
}

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // 场景 A：敲牌（真实鼠标点击）
  await page.evaluate((T) => {
    const g = window.__mahjong.game;
    const st = g.state;
    const p = st.players[0];
    p.hand = T.slice(); p.melds = []; p.discarded = []; p.drawnTile = undefined;
    p.knocked = false; p.lockedTiles = []; p.knockDrawnTile = undefined;
    st.players[1].hand = ['z1','z2','z3','z4','z5','z6','z7','m1','m4','m7','s1','s4','s7'];
    st.players[2].hand = ['z1','z2','z3','z4','z5','z6','z7','m1','m4','m7','s1','s4','s7'];
    st.players[3].hand = ['z1','z2','z3','z4','z5','z6','z7','m1','m4','m7','s1','s4','s7'];
    st.pendingDiscard = undefined; st.phase = 'draw'; st.turn = 0;
    st.wall[st.wallIndex] = 'p5';
    g.emit();
  }, TENPAI13);
  await page.waitForTimeout(1400);
  console.log('A opts:', await page.evaluate(() => Array.from(document.querySelectorAll('.mh-opt')).map((b) => b.textContent.trim())));
  console.log('A click 敲:', JSON.stringify(await clickReal(page, '敲', '不敲')));

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
