/**
 * 在 node 里模拟微信小程序运行时，跑通整局拿到和牌结算。
 * 用法: node miniprogram/test_page.cjs [rounds]
 */
const path = require('path');

const PROJ = __dirname;

// ── 假 canvas ctx（记录调用次数，验证确实画了东西） ──
let drawCalls = 0;
function makeCtx() {
  const noop = () => { drawCalls++; };
  const ctx = {
    canvas: { width: 750, height: 1334 },
    setTransform: noop, clearRect: noop, save: noop, restore: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    arc: noop, arcTo: noop, ellipse: noop, quadraticCurveTo: noop,
    fill: noop, stroke: noop, fillRect: noop, strokeRect: noop, clip: noop,
    fillText: noop, translate: noop, scale: noop, rotate: noop,
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 10 }),
    setLineDash: noop,
  };
  return ctx;
}

const fakeCtx = makeCtx();
const fakeCanvas = {
  width: 0, height: 0,
  getContext: () => fakeCtx,
  requestAnimationFrame: (fn) => { setTimeout(fn, 0); },
};

// ── mock wx ──
global.wx = {
  getSystemInfoSync: () => ({ windowWidth: 375, windowHeight: 667, pixelRatio: 2 }),
  createSelectorQuery: () => ({
    in: () => ({
      select: () => ({
        fields: () => ({
          exec: (cb) => cb([{ node: fakeCanvas, width: 375, height: 667 }]),
        }),
      }),
    }),
  }),
};

// ── 捕获 Page 定义 ──
let pageDef = null;
global.Page = (def) => { pageDef = def; };

// 项目根 package.json 是 "type":"module"，直接 require 会被当 ESM 拒绝 -> 用 vm 手工求值
const fs = require('fs');
const vm = require('vm');
const indexSrc = fs.readFileSync(path.join(PROJ, 'pages/index/index.js'), 'utf8');
const indexDir = path.join(PROJ, 'pages/index');
// engine.js 也是 CJS，但根 package.json 是 type:module -> 同样走 vm 求值
const engineSrc = fs.readFileSync(path.join(PROJ, 'libs/engine.js'), 'utf8');
const engineMod = { exports: {} };
const engineFn = vm.runInThisContext('(function(module, exports, require){' + engineSrc + '\n})', { filename: 'engine.js' });
engineFn(engineMod, engineMod.exports, require);
const sandboxRequire = (req) => {
  const abs = path.resolve(indexDir, req);
  if (abs.endsWith('libs/engine.js')) return engineMod.exports;
  return require(abs);
};
const wrapped = `(function(require, module, exports, Page, wx, console, setTimeout, clearTimeout){${indexSrc}\n})`;
const fn = vm.runInThisContext(wrapped, { filename: 'index.js' });
fn(sandboxRequire, { exports: {} }, {}, global.Page, global.wx, console, setTimeout, clearTimeout);
if (!pageDef) { console.log('FAIL: Page 未定义'); process.exit(1); }

// ── 造一个 page 实例 ──
const page = Object.assign({}, pageDef);
page.data = JSON.parse(JSON.stringify(pageDef.data));
const setDataLog = [];
page.setData = function (patch) {
  for (const k in patch) {
    const v = patch[k];
    if (Array.isArray(v)) page.data[k] = v;
    else if (v && typeof v === 'object') page.data[k] = Object.assign({}, page.data[k], v);
    else page.data[k] = v;
  }
  setDataLog.push(Object.keys(patch).join(','));
};

// ── 剥掉小程序生命周期里 Canvas/DOM 的硬依赖，直接初始化游戏 ──
page.boot = function () {
  page._canvas = fakeCanvas;
  page._ctx = fakeCtx;
  page._viewW = 667;
  page._viewH = 375;
  page._cssW = 600;
  page._cssH = 375;
  page._offX = 33;
  page._offY = 0;
  page._dpr = 2;
  page._scale = 1;
  page.initGame();
};

page.boot();

const E = engineMod.exports;

const ROUNDS = Number(process.argv[2] || 6);
let ok = true;
const stat = { rounds: 0, discards: 0, opts: 0, knocks: 0, wins: 0, errs: [] };

function report(tag, extra) {
  console.log(tag, extra ? JSON.stringify(extra) : '');
}

// 用 tick 驱动：页面本身用 setTimeout 调 step。这里我们手动跑。
function tick() {
  const g = page._game;
  if (!g) return 'no-game';
  const st = g.state;
  if (page._roundOver) return 'round-over';
  if (st.phase === 'discard' && st.turn === 0) {
    // 人类回合：优先点选项（自摸等），否则挑合法牌打出
    if (page._options.length > 0) {
      const hu = page._options.findIndex(o => /自摸|胡/.test(o.label));
      const idx = hu >= 0 ? hu : page._options.length - 1;
      stat.opts++; if (/自摸|胡/.test(page._options[idx].label)) stat.wins++;
      page.chooseOption(idx);
      return 'opt';
    }
    const hand = st.players[0].hand;
    const legal = g.legalDiscards(0);
    for (let i = 0; i < hand.length; i++) {
      if (legal.indexOf(hand[i]) >= 0) {
        page.tapHand(i);  // 选中
        page.tapHand(i);  // 打出
        stat.discards++;
        return 'discard';
      }
    }
    return 'no-legal';
  }
  if (page._options.length > 0) {
    const hu = page._options.findIndex(o => /胡|自摸/.test(o.label));
    const kn = page._options.findIndex(o => /敲/.test(o.label));
    const idx = hu >= 0 ? hu : kn >= 0 ? kn : page._options.length - 1;
    stat.opts++;
    if (hu >= 0) stat.wins++;
    if (kn >= 0 && idx === kn) stat.knocks++;
    page.chooseOption(idx);
    return 'opt';
  }
  // 其他人：直接调 page.step()
  page.step();
  return 'step';
}

let guard = 0;
while (stat.rounds < ROUNDS && guard < 200000) {
  guard++;
  const r = tick();
  if (r === 'round-over') {
    stat.rounds++;
    report(`round ${stat.rounds} END`, {
      fan: page.data.result && page.data.result.fan,
      deltas: page.data.result && page.data.result.deltas,
      isDraw: page.data.result && page.data.result.isDraw,
      scores: page._game.state.players.map(p => p.score),
      drawCalls,
    });
    page.onNextRound();
  } else if (r === 'no-legal' || r === 'no-game') {
    report('STUCK ' + r, { phase: page._game && page._game.state.phase });
    ok = false; break;
  }
}

console.log('STAT', JSON.stringify(stat));
console.log('drawCalls', drawCalls);
console.log(ok && stat.rounds >= ROUNDS ? 'MP_PAGE_TEST_OK' : 'MP_PAGE_TEST_FAIL');
process.exit(ok && stat.rounds >= ROUNDS ? 0 : 1);
