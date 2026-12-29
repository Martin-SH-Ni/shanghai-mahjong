// 敲牌流程 Playwright 验收 v2
// 关键修正：不用「随机发牌」找敲牌机会（随机13张听牌率仅约0.1%），
// 而是构造一副合法听牌手牌，强制切到人类回合的摸牌前窗口。
const { chromium } = require('/home/agentuser/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');

const EXEC = '/home/agentuser/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome';
const URL = 'http://localhost:4188/';
const OUT = '/home/agentuser/projects/shanghai-mahjong/tools/knock_shots';

(async () => {
  const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => console.log('PAGE_EXCEPTION:', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) console.log('PAGE_ERROR:', m.text()); });

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const dump = async (label) => {
    const s = await page.evaluate(() => {
      const g = window.__mahjong.game;
      const st = g.state;
      const p0 = st.players[0];
      let legal = [];
      try { legal = g.legalDiscards(0); } catch (e) { legal = ['ERR:' + e.message]; }
      const leaf = Array.from(document.querySelectorAll('*')).filter(
        (n) => n.children.length === 0 && (n.textContent || '').trim() === '敲'
      );
      const buttons = Array.from(document.querySelectorAll('button')).map((b) => b.textContent.trim());
      const hint = (document.querySelector('.hint, #hint, [class*=hint]') || {}).textContent || '';
      return {
        phase: st.phase, turn: st.turn,
        handLen: p0 ? p0.hand.length : null,
        knocked: p0 ? p0.knocked : null,
        knockDrawnTile: p0 ? p0.knockDrawnTile : null,
        lockedTilesLen: p0 && p0.lockedTiles ? p0.lockedTiles.length : null,
        legalDiscards: legal,
        buttons,
        knockBtnFound: leaf.length,
        hint: hint.slice(0, 80),
      };
    });
    console.log(`--- ${label} ---`);
    console.log(JSON.stringify(s));
    return s;
  };

  await dump('初始状态');

  // 构造合法听牌手牌：123m456m789m123p + 5p（摸到 p5 即成 123m456m789m123p55p）
  const setup = await page.evaluate(() => {
    const g = window.__mahjong.game;
    const st = g.state;
    const TENPAI13 = ['m1','m2','m3','m4','m5','m6','m7','m8','m9','p1','p2','p3','p5'];
    // 确保牌墙里有 p5 可摸
    st.players[0].hand = TENPAI13.slice();
    st.players[0].melds = [];
    st.players[0].knocked = false;
    st.players[0].knockedTiles = undefined;
    st.players[0].knockDrawnTile = undefined;
    st.players[0].lockedTiles = [];
    st.players[0].drawnTile = undefined;
    st.pendingDiscard = undefined;
    st.phase = 'draw';
    st.turn = 0;
    // 把牌墙第一张替换成 p5，保证摸到 p5
    const idx = st.wallIndex;
    st.wall[idx] = 'p5';
    const calls = g.legalCalls(0);
    return { calls: calls.map((a) => a.type), handLen: st.players[0].hand.length };
  });
  console.log('构造听牌手牌:', JSON.stringify(setup));

  await page.waitForTimeout(1200);
  const s1 = await dump('敲牌选项应已出现');
  await page.screenshot({ path: `${OUT}/01_knock_option.png` });

  // 点「敲」：按钮文本是 "1敲"（带快捷键序号前缀）
  const clicked = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const target = btns.find((b) => /敲/.test(b.textContent || '') && !/不敲/.test(b.textContent || ''));
    if (!target) return false;
    target.click();
    return true;
  });
  console.log('点击「敲」按钮:', clicked);
  await page.waitForTimeout(900);

  const s2 = await dump('点击敲之后');
  await page.screenshot({ path: `${OUT}/02_after_knock.png` });

  // 等引擎摸牌（knockDrawnTile 写入）
  for (let i = 0; i < 40; i++) {
    const done = await page.evaluate(() => {
      const p0 = window.__mahjong.game.state.players[0];
      return !!(p0 && p0.knocked && p0.knockDrawnTile);
    });
    if (done) break;
    await page.waitForTimeout(250);
  }
  const s3 = await dump('敲牌后摸牌完成');
  await page.screenshot({ path: `${OUT}/03_after_draw.png` });

  console.log('=== SUMMARY ===');
  console.log(JSON.stringify({
    敲牌按钮出现: s1.knockBtnFound > 0 || s1.buttons.includes('敲'),
    点击后knocked为true: s2.knocked === true,
    摸牌后knockDrawnTile已写入: !!(s3.knockDrawnTile),
    合法弃牌只有1张: Array.isArray(s3.legalDiscards) && s3.legalDiscards.length === 1,
    锁定集合仍为13张: s3.lockedTilesLen === 13,
  }, null, 2));

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
