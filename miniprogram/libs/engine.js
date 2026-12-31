var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// ../../../../tmp/mpbuild/entry.ts
var entry_exports = {};
__export(entry_exports, {
  DEFAULT_RULES: () => DEFAULT_RULES,
  Game: () => Game,
  SUIT_LABEL: () => SUIT_LABEL,
  YAKU_NAMES: () => YAKU_NAMES,
  canvasCssSize: () => canvasCssSize,
  chooseCall: () => chooseCall,
  chooseDiscard: () => chooseDiscard,
  drawHand: () => drawHand,
  drawTable: () => drawTable,
  handMetrics: () => handMetrics,
  knockAnimActive: () => knockAnimActive,
  knockAnimProgress: () => knockAnimProgress,
  layoutHand: () => layoutHand,
  rankOf: () => rankOf,
  readyWaits: () => readyWaits,
  setCanvasCssSizeOverride: () => setCanvasCssSizeOverride,
  suitOf: () => suitOf,
  tileLabel: () => tileLabel
});
module.exports = __toCommonJS(entry_exports);

// src/tiles/tiles.ts
var SUIT_ORDER = ["m", "p", "s", "z"];
var HONOR_NAMES = ["\u4E1C", "\u5357", "\u897F", "\u5317", "\u4E2D", "\u53D1", "\u767D"];
var SUIT_LABEL = { m: "\u4E07", p: "\u7B52", s: "\u6761", z: "\u5B57" };
function fullDeck() {
  const deck = [];
  for (const s of ["m", "p", "s"]) {
    for (let r = 1; r <= 9; r++) for (let k = 0; k < 4; k++) deck.push(s + String(r));
  }
  for (let r = 1; r <= 7; r++) for (let k = 0; k < 4; k++) deck.push("z" + String(r));
  return deck;
}
function suitOf(t) {
  return t.charAt(0);
}
function rankOf(t) {
  return parseInt(t.slice(1), 10);
}
function isHonor(t) {
  return t.charAt(0) === "z";
}
function isTerminal(t) {
  return !isHonor(t) && (rankOf(t) === 1 || rankOf(t) === 9);
}
function tileLabel(t) {
  if (isHonor(t)) return HONOR_NAMES[rankOf(t) - 1];
  return String(rankOf(t)) + SUIT_LABEL[suitOf(t)];
}
function tileKey(t) {
  return SUIT_ORDER.indexOf(suitOf(t)) * 10 + rankOf(t);
}
function sortTiles(tiles) {
  return tiles.slice().sort((a, b) => tileKey(a) - tileKey(b));
}
function countTiles(tiles) {
  const m = /* @__PURE__ */ new Map();
  for (const t of tiles) m.set(t, (m.get(t) || 0) + 1);
  return m;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function() {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}
var HONOR_TILES = ["z1", "z2", "z3", "z4", "z5", "z6", "z7"];
function isRedDragon(t) {
  return t === "z5";
}

// src/rules/ruleset.ts
var DEFAULT_YAKU_FAN = {
  pinghu: 0,
  qiaopai: 1,
  qidui: 1,
  shisanyao: 8,
  quanbukao: 1,
  pengpenghu: 2,
  qingyise: 4,
  hunyise: 2,
  duanyaojiu: 1,
  quandaoyao: 2,
  sancesabugao: 3,
  yisesanbugao: 6,
  huntuolou: 2,
  ziyise: 8,
  qixingguiwei: 8,
  zimo: 1,
  gangshangkaihua: 1,
  qiangganghu: 1,
  haidilaoyue: 1,
  miaoshouhuichun: 1
};
var YAKU_NAMES = {
  pinghu: "\u5E73\u80E1",
  qiaopai: "\u6572\u724C",
  qidui: "\u4E03\u5BF9\u5B50",
  shisanyao: "\u5341\u4E09\u5E7A",
  quanbukao: "\u5168\u4E0D\u9760",
  pengpenghu: "\u78B0\u78B0\u80E1",
  qingyise: "\u6E05\u4E00\u8272",
  hunyise: "\u6DF7\u4E00\u8272",
  duanyaojiu: "\u65AD\u5E7A\u4E5D",
  quandaoyao: "\u5168\u5E26\u5E7A",
  sancesabugao: "\u4E09\u8272\u4E09\u6B65\u9AD8",
  yisesanbugao: "\u4E00\u8272\u4E09\u6B65\u9AD8",
  huntuolou: "\u6DF7\u8001\u5934",
  ziyise: "\u5B57\u4E00\u8272",
  qixingguiwei: "\u4E03\u661F\u5F52\u4F4D",
  zimo: "\u81EA\u6478",
  gangshangkaihua: "\u6760\u4E0A\u5F00\u82B1",
  qiangganghu: "\u62A2\u6760\u80E1",
  haidilaoyue: "\u6D77\u5E95\u635E\u6708",
  miaoshouhuichun: "\u5999\u624B\u56DE\u6625"
};
var DEFAULT_RULES = {
  id: "default",
  name: "\u9ED8\u8BA4\u6863",
  mustMeld: false,
  minFanToWin: 0,
  maxFan: 99,
  allowSelfDraw: true,
  allowRon: true,
  ronMode: "two",
  specialTiles: { redDragon: "pon" },
  meldBonus: { chi: 0, pon: 0, kan: 1, concealedKan: 2 },
  scoring: { base: 1, cap: 8, dealerMultiplier: 2 },
  yakuFan: __spreadValues({}, DEFAULT_YAKU_FAN),
  dealerRepeatMinFan: 0,
  dealerBonusEnabled: false,
  lockAfterPass: true,
  allowKnock: true,
  knockRequiresReadyHand: true,
  knockFan: 1
};
var RELAXED_RULES = __spreadProps(__spreadValues({}, DEFAULT_RULES), {
  id: "relaxed",
  name: "\u5BBD\u677E\u6863",
  ronMode: "one",
  minFanToWin: 0
});
var STRICT_RULES = __spreadProps(__spreadValues({}, DEFAULT_RULES), {
  id: "strict",
  name: "\u4E25\u6863",
  mustMeld: true,
  minFanToWin: 1,
  maxFan: 8,
  ronMode: "all",
  dealerBonusEnabled: true,
  yakuFan: __spreadProps(__spreadValues({}, DEFAULT_YAKU_FAN), { pinghu: 1 })
});

// src/game/state.ts
function createGame(rules = DEFAULT_RULES, seed) {
  const rng = seed !== void 0 ? mulberry32(seed) : Math.random;
  const wall = shuffle(fullDeck(), rng);
  const players = [0, 1, 2, 3].map((seat) => ({
    seat,
    hand: [],
    melds: [],
    discarded: [],
    score: 0,
    isDealer: seat === 0,
    knocked: false,
    lockedTiles: []
  }));
  const state = {
    rules,
    players,
    wall,
    wallIndex: 0,
    wallEnd: wall.length,
    phase: "dealing",
    turn: 0,
    dealer: 0,
    roundWind: 0,
    calls: /* @__PURE__ */ new Map(),
    passed: /* @__PURE__ */ new Map(),
    events: [],
    roundNumber: 1,
    dealerRepeat: false,
    afterKan: false,
    exhaustive: false,
    seed
  };
  return state;
}
function deal(state) {
  for (let i = 0; i < 13; i++) {
    for (let round = 0; round < 4; round++) {
      const seat = (state.dealer + round) % 4;
      const t = state.wall[state.wallIndex++];
      state.players[seat].hand.push(t);
    }
  }
  state.players[state.dealer].hand.push(state.wall[state.wallIndex++]);
  for (const p of state.players) p.hand = sortTiles(p.hand);
  state.phase = "discard";
  state.turn = state.dealer;
  logEvent(state, "deal", { data: { dealer: state.dealer }, message: `\u53D1\u724C\u5B8C\u6210\uFF0C\u5E84\u5BB6\uFF1A${state.dealer}\u53F7\u4F4D` });
}
function logEvent(state, type, opts) {
  state.events.push({ type, seat: opts.seat, tile: opts.tile, data: opts.data, message: opts.message });
}
function drawTile(state, seat) {
  if (state.wallIndex >= state.wallEnd) return void 0;
  const idx = state.afterKan ? state.wallEnd - 1 : state.wallIndex;
  const t = state.wall[idx];
  if (t === void 0) return void 0;
  if (state.afterKan) state.wallEnd--;
  else state.wallIndex++;
  const p = state.players[seat];
  p.hand.push(t);
  p.hand = sortTiles(p.hand);
  state.lastDrawTile = t;
  p.drawnTile = t;
  state.turn = seat;
  state.phase = "discard";
  return t;
}
function discardTile(state, seat, tile) {
  const p = state.players[seat];
  const locked = state.passed.get(seat);
  if (state.rules.lockAfterPass && locked && locked.has(tile)) return false;
  const idx = p.hand.indexOf(tile);
  if (idx < 0) return false;
  p.hand.splice(idx, 1);
  p.hand = sortTiles(p.hand);
  p.discarded.push(tile);
  p.drawnTile = void 0;
  state.pendingDiscard = { tile, from: seat };
  state.calls = /* @__PURE__ */ new Map();
  state.afterKan = false;
  state.phase = "meldCall";
  logEvent(state, "discard", { seat, tile, message: `${seat}\u53F7\u4F4D\u6253\u51FA ${tile}` });
  return true;
}

// src/tiles/ids.ts
function tileId(t) {
  const s = suitOf(t);
  const r = rankOf(t);
  if (s === "m") return r - 1;
  if (s === "p") return 9 + r - 1;
  if (s === "s") return 18 + r - 1;
  return 27 + r - 1;
}
var ID_COUNT = 34;

// src/rules/decompose.ts
function countsOf(tiles) {
  const c = new Array(ID_COUNT).fill(0);
  for (const t of tiles) c[tileId(t)]++;
  return c;
}
function tileFromId(id) {
  if (id < 9) return "m" + (id + 1);
  if (id < 18) return "p" + (id - 8);
  if (id < 27) return "s" + (id - 17);
  return "z" + (id - 26);
}
function decomposeSets(counts, need, acc) {
  if (need === 0) {
    return counts.every((v) => v === 0) ? [acc.slice()] : [];
  }
  let id = -1;
  for (let i = 0; i < ID_COUNT; i++) {
    if (counts[i] > 0) {
      id = i;
      break;
    }
  }
  if (id < 0) return [];
  const out = [];
  const rank = id % 9 + 1;
  const suited = id < 27;
  if (counts[id] >= 3) {
    counts[id] -= 3;
    const t = tileFromId(id);
    out.push(...decomposeSets(counts, need - 1, acc.concat([{ type: "pon", tiles: [t, t, t] }])));
    counts[id] += 3;
  }
  if (counts[id] >= 4) {
    counts[id] -= 4;
    const t = tileFromId(id);
    out.push(...decomposeSets(counts, need - 1, acc.concat([{ type: "kan", tiles: [t, t, t, t] }])));
    counts[id] += 4;
  }
  if (suited && rank <= 7 && counts[id + 1] > 0 && counts[id + 2] > 0) {
    counts[id]--;
    counts[id + 1]--;
    counts[id + 2]--;
    const t0 = tileFromId(id), t1 = tileFromId(id + 1), t2 = tileFromId(id + 2);
    out.push(...decomposeSets(counts, need - 1, acc.concat([{ type: "chi", tiles: [t0, t1, t2] }])));
    counts[id]++;
    counts[id + 1]++;
    counts[id + 2]++;
  }
  return out;
}
function enumerateDecompositions(concealed, meldCount) {
  const need = 4 - meldCount;
  if (need < 0) return [];
  const counts = countsOf(concealed);
  const results = [];
  for (let p = 0; p < ID_COUNT; p++) {
    if (counts[p] < 2) continue;
    counts[p] -= 2;
    const t = tileFromId(p);
    for (const sets of decomposeSets(counts, need, [])) {
      results.push({ sets, pair: t });
    }
    counts[p] += 2;
  }
  return results;
}

// src/game/actions.ts
function generateCalls(state, seat) {
  const out = [];
  const pend = state.pendingDiscard;
  if (!pend) return out;
  const p = state.players[seat];
  const t = pend.tile;
  const knocked = p.knocked;
  if (!knocked && pend.from === (seat + 3) % 4 && !isHonor(t)) {
    const r = rankOf(t);
    const s = suitOf(t);
    if (s !== "z" && r >= 2 && r <= 8) {
      const combos = [];
      if (r >= 3) combos.push([tileOf(s, r - 2), tileOf(s, r - 1), t]);
      combos.push([tileOf(s, r - 1), t, tileOf(s, r + 1)]);
      if (r <= 7) combos.push([t, tileOf(s, r + 1), tileOf(s, r + 2)]);
      for (const combo of combos) {
        const need = combo.filter((x) => x !== t);
        if (hasAll(p.hand, need)) {
          out.push({ type: "chi", tile: t, combo, seat });
        }
      }
    }
  }
  const c = countTiles(p.hand);
  const n = c.get(t) || 0;
  const canPon = !isRedDragon(t) || state.rules.specialTiles.redDragon !== "none";
  if (!knocked && n >= 2 && canPon) {
    out.push({ type: "pon", tile: t, seat });
    if (n >= 3) {
      out.push({ type: "shouminkan", tile: t, seat });
    }
  }
  if (state.rules.allowRon) {
    out.push({ type: "ron", tile: t, seat });
  }
  return out;
}
function generateSelfActions(state, seat) {
  const out = [];
  const p = state.players[seat];
  if (p.knocked) {
    if (state.rules.allowSelfDraw) out.push({ type: "zimo", seat });
    return out;
  }
  const c = countTiles(p.hand);
  for (const [t, n] of c) {
    if (n === 4) out.push({ type: "ankan", tile: t, seat });
  }
  for (const m of p.melds) {
    if (m.type === "pon" && m.tiles.length === 3) {
      const t = m.tiles[0];
      if ((c.get(t) || 0) >= 1) out.push({ type: "bu", tile: t, seat });
    }
  }
  if (state.rules.allowSelfDraw) {
    out.push({ type: "zimo", seat });
  }
  return out;
}
function tileOf(s, r) {
  return s + String(r);
}
function hasAll(hand, need) {
  const c = countTiles(hand);
  const tmp = new Map(c);
  for (const t of need) {
    const n = tmp.get(t) || 0;
    if (n <= 0) return false;
    tmp.set(t, n - 1);
  }
  return true;
}
function isLocked(state, seat, tile) {
  if (!state.rules.lockAfterPass) return false;
  const s = state.passed.get(seat);
  return !!s && s.has(tile);
}
function isKnockLockedOut(state, seat, tile) {
  const p = state.players[seat];
  if (!p.knocked) return false;
  return p.knockDrawnTile !== tile;
}
function mustMeldNow(state, actions) {
  if (!state.rules.mustMeld) return false;
  return actions.some((a) => a.type === "chi" || a.type === "pon" || a.type === "shouminkan");
}
function legalDiscards(state, seat) {
  const p = state.players[seat];
  if (p.knocked) {
    const d = p.knockDrawnTile;
    if (d === void 0) return [];
    return p.hand.includes(d) ? [d] : [];
  }
  const seen = /* @__PURE__ */ new Set();
  const all = [];
  const out = [];
  for (const t of p.hand) {
    if (seen.has(t)) continue;
    seen.add(t);
    all.push(t);
    if (isLocked(state, seat, t)) continue;
    out.push(t);
  }
  return out.length > 0 ? out : all;
}
var ALL_TILE_TYPES = Array.from({ length: 34 }, (_, i) => tileFromId(i));
function canKnock(state, seat) {
  if (!state.rules.allowKnock) return false;
  const p = state.players[seat];
  if (p.knocked) return false;
  if (p.hand.length !== 13) return false;
  if (!state.rules.knockRequiresReadyHand) return true;
  return isReadyHand(p.hand, p.melds.length);
}
function isReadyHand(hand, meldCount) {
  const need = 4 - meldCount;
  if (need < 0) return false;
  const expectLen = need * 3 + 1;
  if (hand.length !== expectLen) return false;
  const counts = countTiles(hand);
  for (const t of ALL_TILE_TYPES) {
    if ((counts.get(t) || 0) >= 4) continue;
    if (enumerateDecompositions(hand.concat([t]), meldCount).length > 0) return true;
  }
  return false;
}
var SUIT_PRIORITY = { m: 3, p: 2, s: 1 };
function suitPriority(t) {
  const p = SUIT_PRIORITY[suitOf(t)];
  return p === void 0 ? 0 : p;
}
function pickStandingTile(hand) {
  var _a;
  if (hand.length === 0) return void 0;
  let bestHonor;
  let bestSuited;
  for (const t of hand) {
    const r = rankOf(t);
    if (isHonor(t)) {
      if (bestHonor === void 0 || r > rankOf(bestHonor)) bestHonor = t;
      continue;
    }
    if (bestSuited === void 0) {
      bestSuited = t;
      continue;
    }
    const br = rankOf(bestSuited);
    if (r > br || r === br && suitPriority(t) > suitPriority(bestSuited)) bestSuited = t;
  }
  return (_a = bestHonor != null ? bestHonor : bestSuited) != null ? _a : hand[0];
}
function executeKnock(state, seat) {
  if (!canKnock(state, seat)) return false;
  const p = state.players[seat];
  p.knocked = true;
  p.lockedTiles = p.hand.slice();
  p.knockedTiles = p.hand.slice();
  p.knockDrawnTile = void 0;
  p.knockStandingTile = pickStandingTile(p.hand);
  p.knockAt = Date.now();
  return true;
}
function readyWaits(hand, meldCount) {
  const out = [];
  const counts = countTiles(hand);
  for (const t of ALL_TILE_TYPES) {
    if ((counts.get(t) || 0) >= 4) continue;
    if (enumerateDecompositions(hand.concat([t]), meldCount).length > 0) out.push(t);
  }
  return out;
}

// src/rules/yaku.ts
var YAOYU_TILES = /* @__PURE__ */ new Set(["m1", "m9", "p1", "p9", "s1", "s9", ...HONOR_TILES]);
function isShisanyaoShape(tiles) {
  if (tiles.length !== 14) return false;
  const c = countTiles(tiles);
  if (c.size !== 13) return false;
  let pairs = 0;
  for (const [t, n] of c) {
    if (!YAOYU_TILES.has(t)) return false;
    if (n === 2) pairs++;
    else if (n !== 1) return false;
  }
  return pairs === 1 && c.size === 13;
}
function isQiduiShape(tiles) {
  if (tiles.length !== 14) return false;
  const c = countTiles(tiles);
  if (c.size !== 7) return false;
  for (const [, n] of c) if (n !== 2) return false;
  return true;
}
function isQuanbukaoShape(tiles) {
  if (tiles.length !== 14) return false;
  const c = countTiles(tiles);
  const triples = [];
  let pairTile = null;
  for (const [t, n] of c) {
    if (n === 3) triples.push(t);
    else if (n === 2) {
      if (pairTile) return false;
      pairTile = t;
    } else return false;
  }
  if (!pairTile || triples.length !== 4) return false;
  const all = triples.concat([pairTile]);
  const bySuit = { m: [], p: [], s: [] };
  for (const t of all) {
    const s = suitOf(t);
    if (s === "z") return false;
    bySuit[s].push(rankOf(t));
  }
  for (const s of ["m", "p", "s"]) {
    const ranks = bySuit[s].slice().sort((a, b) => a - b);
    for (let i = 1; i < ranks.length; i++) {
      if (ranks[i] - ranks[i - 1] === 1) return false;
    }
  }
  return true;
}
function setSuit(set) {
  return suitOf(set.tiles[0]);
}
function isSequence(set) {
  return set.type === "chi";
}
function setHasTerminalOrHonor(set) {
  return set.tiles.some((t) => isTerminal(t) || isHonor(t));
}
function stepGao(sets) {
  const bySuit = { m: [], p: [], s: [] };
  for (const s of sets) {
    if (!isSequence(s)) continue;
    const st = setSuit(s);
    if (st === "z") continue;
    const start = Math.min(...s.tiles.map(rankOf));
    bySuit[st].push(start);
  }
  let yise = false;
  for (const st of ["m", "p", "s"]) {
    const arr = bySuit[st];
    if (arr.length < 3) continue;
    for (let i = 0; i < arr.length; i++)
      for (let j = 0; j < arr.length; j++)
        for (let k = 0; k < arr.length; k++) {
          if (i === j || j === k || i === k) continue;
          const sorted = [arr[i], arr[j], arr[k]].sort((p, q) => p - q);
          if (sorted[1] === sorted[0] + 1 && sorted[2] === sorted[1] + 1) yise = true;
        }
  }
  let sancesa = false;
  if (!yise) {
    const suits = ["m", "p", "s"];
    for (const a of suits) for (const b of suits) for (const c of suits) {
      if (a === b || b === c || a === c) continue;
      for (const x of bySuit[a]) for (const y of bySuit[b]) for (const z of bySuit[c]) {
        if (y === x + 1 && z === y + 1) sancesa = true;
      }
    }
  }
  return { sancesa, yise };
}
function add(y, key, rules) {
  var _a;
  const fan = rules.yakuFan[key];
  if (fan === void 0) return;
  y.push({ key, name: (_a = YAKU_NAMES[key]) != null ? _a : "", fan });
}
function evaluateWin(concealed, melds, ctx, rules) {
  const yaku = [];
  let special = "";
  let decomposition = null;
  const allTiles = concealed.concat(melds.flatMap((m) => m.tiles));
  const allHonorHand = melds.length === 0 && allTiles.length === 14 && allTiles.every((t) => isHonor(t));
  if (isShisanyaoShape(allTiles)) {
    special = "shisanyao";
    add(yaku, "shisanyao", rules);
  } else if (allHonorHand) {
    add(yaku, "ziyise", rules);
  } else if (isQiduiShape(allTiles) && melds.length === 0) {
    special = "qidui";
    add(yaku, "qidui", rules);
  } else if (isQuanbukaoShape(allTiles) && melds.length === 0) {
    special = "quanbukao";
    add(yaku, "quanbukao", rules);
  } else {
    const decs = enumerateDecompositions(concealed, melds.length);
    if (decs.length === 0) {
      return { win: false, yaku: [], totalFan: 0, special: "", decomposition: null };
    }
    decomposition = decs[0];
    const sets = decomposition.sets.concat(melds);
    if (sets.every((s) => !isSequence(s))) add(yaku, "pengpenghu", rules);
    const hasHonor = allTiles.some((t) => isHonor(t));
    const suitedSets = sets.filter((s) => setSuit(s) !== "z");
    const allSameSuit = suitedSets.length > 0 && suitedSets.every((s) => setSuit(s) === setSuit(suitedSets[0]));
    const onlyHonor = suitedSets.length === 0;
    if (onlyHonor) {
      add(yaku, "ziyise", rules);
    } else if (!hasHonor && allSameSuit) {
      add(yaku, "qingyise", rules);
    } else if (hasHonor && allSameSuit) {
      add(yaku, "hunyise", rules);
    }
    if (!allTiles.some((t) => isTerminal(t) || isHonor(t))) add(yaku, "duanyaojiu", rules);
    if (hasHonor && sets.every((s) => setHasTerminalOrHonor(s))) add(yaku, "quandaoyao", rules);
    if (!hasHonor && sets.every((s) => s.tiles.every((t) => isTerminal(t)))) {
      add(yaku, "huntuolou", rules);
    }
    const g = stepGao(sets);
    if (g.yise) add(yaku, "yisesanbugao", rules);
    else if (g.sancesa) add(yaku, "sancesabugao", rules);
    const honorCounts = countTiles(allTiles.filter((t) => isHonor(t)));
    if (honorCounts.size === 7) {
      let allOne = true;
      for (const [, n] of honorCounts) if (n !== 1) {
        allOne = false;
        break;
      }
      if (allOne) add(yaku, "qixingguiwei", rules);
    }
    add(yaku, "pinghu", rules);
  }
  if (ctx.selfDraw) {
    add(yaku, "zimo", rules);
    if (ctx.afterKan) add(yaku, "gangshangkaihua", rules);
    if (ctx.lastTile) add(yaku, "haidilaoyue", rules);
  } else {
    if (ctx.robKan) add(yaku, "qiangganghu", rules);
    if (ctx.lastDiscard) add(yaku, "miaoshouhuichun", rules);
  }
  if (ctx.knocked) add(yaku, "qiaopai", rules);
  let totalFan = yaku.reduce((a, b) => a + b.fan, 0);
  if (rules.maxFan < 99) totalFan = Math.min(totalFan, rules.maxFan);
  return { win: true, yaku, totalFan, special, decomposition };
}

// src/rules/scoring.ts
function fanToTai(fan) {
  return Math.max(1, fan);
}
function settle(winSeats, discarder, dealerSeat, selfDraw, win, rules, seats = 4) {
  const tai = fanToTai(win.totalFan);
  const cap = rules.scoring.cap;
  const cappedTai = cap > 0 ? Math.min(tai, cap) : tai;
  const base = rules.scoring.base;
  const unit = cappedTai * base;
  const entries = [];
  for (let s = 0; s < seats; s++) entries.push({ seat: s, delta: 0 });
  if (selfDraw) {
    const dealerBonus = rules.dealerBonusEnabled && winSeats.includes(dealerSeat);
    const mult = dealerBonus ? rules.scoring.dealerMultiplier : 1;
    for (let s = 0; s < seats; s++) {
      if (winSeats.includes(s)) continue;
      entries[s].delta -= unit * mult;
    }
    const total = entries.filter((e) => e.delta < 0).reduce((a, b) => a + b.delta, 0);
    for (const w of winSeats) entries[w].delta += -total / winSeats.length;
  } else {
    if (rules.ronMode === "all") {
      for (let s = 0; s < seats; s++) {
        if (winSeats.includes(s)) continue;
        entries[s].delta -= unit;
      }
      const owed = -entries.filter((e) => e.delta < 0).reduce((a, b) => a + b.delta, 0);
      for (const w of winSeats) entries[w].delta += owed / winSeats.length;
    } else if (rules.ronMode === "two" && winSeats.length >= 2) {
      for (const w of winSeats) entries[w].delta += unit;
      entries[discarder].delta -= unit * winSeats.length;
    } else {
      const w = winSeats[0];
      entries[w].delta += unit * 2;
      entries[discarder].delta -= unit * 2;
    }
  }
  const totalDelta = entries.reduce((a, b) => a + b.delta, 0);
  return { entries, tai, cappedTai, totalDelta };
}

// src/game/engine.ts
var Game = class {
  constructor(rules, seed) {
    __publicField(this, "state");
    __publicField(this, "listeners", []);
    /** start() 已调用次数：同一实例连续多局时用来生成不同的牌墙 */
    __publicField(this, "starts", 0);
    this.state = createGame(rules, seed);
  }
  on(fn) {
    this.listeners.push(fn);
  }
  emit() {
    for (const l of this.listeners) l(this.state);
  }
  /** 重置并重新发一局：同一个 Game 实例可以连续跑多局（牌墙指针/手牌/副露/事件全部清零） */
  start() {
    const st = this.state;
    const rng = st.seed !== void 0 ? mulberry32(st.seed + this.starts * 7919 >>> 0) : Math.random;
    this.starts++;
    st.wall = shuffle(fullDeck(), rng);
    st.wallIndex = 0;
    st.wallEnd = st.wall.length;
    for (const p of st.players) {
      p.hand = [];
      p.melds = [];
      p.discarded = [];
      p.knocked = false;
      p.lockedTiles = [];
      p.knockStandingTile = void 0;
      p.knockAt = void 0;
      p.isDealer = p.seat === st.dealer;
    }
    st.pendingDiscard = void 0;
    st.afterKan = false;
    st.exhaustive = false;
    st.lastDrawTile = void 0;
    st.robKanCandidate = void 0;
    st.calls = /* @__PURE__ */ new Map();
    st.passed = /* @__PURE__ */ new Map();
    st.events = [];
    st.dealerRepeat = false;
    deal(st);
    this.emit();
  }
  /** 当前是否处于等待他人响应（吃碰杠胡）的状态 */
  get awaitingCalls() {
    return this.state.phase === "meldCall";
  }
  /** 当前可行动玩家 */
  get currentSeat() {
    return this.state.turn;
  }
  legalCalls(seat) {
    const calls = generateCalls(this.state, seat);
    const actions = calls.filter((a) => {
      if (a.type !== "ron") return true;
      return this.canWin(seat, false);
    });
    if (this.state.phase === "draw" && this.state.turn === seat && canKnock(this.state, seat)) {
      actions.push({ type: "knock", seat });
    }
    return actions;
  }
  /** 敲麻：mustMeld 档下该座位此刻是否有必须响应的吃/碰/杠 */
  mustMeld(seat) {
    return mustMeldNow(this.state, generateCalls(this.state, seat));
  }
  /** 非破坏性和牌判定：不写日志、不改状态 */
  canWin(seat, selfDraw) {
    const st = this.state;
    const p = st.players[seat];
    const melds = p.melds.map((m) => ({
      type: m.type === "chi" ? "chi" : m.type === "pon" ? "pon" : "kan",
      tiles: m.tiles
    }));
    const isLast = st.wallIndex >= st.wallEnd;
    const hand = selfDraw ? p.hand : p.hand.concat(st.pendingDiscard ? [st.pendingDiscard.tile] : []);
    const res = evaluateWin(hand, melds, {
      selfDraw,
      afterKan: selfDraw && st.afterKan,
      robKan: !selfDraw && st.robKanCandidate !== void 0,
      lastTile: selfDraw && isLast,
      lastDiscard: !selfDraw && isLast,
      knocked: p.knocked
    }, st.rules);
    return res.win && res.totalFan >= st.rules.minFanToWin;
  }
  legalSelfActions(seat) {
    return generateSelfActions(this.state, seat).filter((a) => {
      if (a.type !== "zimo") return true;
      return this.canWin(seat, true);
    });
  }
  legalDiscards(seat) {
    return legalDiscards(this.state, seat);
  }
  /** 执行一个动作。返回 null 表示还在等其他人响应；返回 RoundResult 表示本局结束 */
  perform(seat, action) {
    const st = this.state;
    st.knockWindow = false;
    if (action.type === "knock") {
      if (!executeKnock(st, seat)) {
        throw new Error("\u975E\u6CD5\u6572\u724C");
      }
      st.pendingDiscard = void 0;
      st.phase = "draw";
      st.turn = seat;
      st.knockWindow = true;
      logEvent(st, "knock", { seat, message: `${seat}\u53F7\u4F4D\u6572\u724C` });
      this.emit();
      return null;
    }
    switch (action.type) {
      case "discard": {
        if (!action.tile) return null;
        if (isKnockLockedOut(st, seat, action.tile)) return null;
        discardTile(st, seat, action.tile);
        this.emit();
        return null;
      }
      case "chi":
      case "pon":
      case "shouminkan":
      case "ankan":
      case "bu": {
        this.applyMeld(seat, action);
        this.emit();
        return null;
      }
      case "zimo": {
        const res = this.checkWin(seat, true, action.tile);
        if (res) {
          this.emit();
          return res;
        }
        return null;
      }
      case "ron": {
        const res = this.checkWin(seat, false, action.tile);
        if (res) {
          this.emit();
          return res;
        }
        return null;
      }
      case "pass": {
        if (this.mustMeld(seat)) return null;
        const pend = st.pendingDiscard;
        if (pend) {
          if (!st.passed.has(seat)) st.passed.set(seat, /* @__PURE__ */ new Set());
          st.passed.get(seat).add(pend.tile);
        }
        this.emit();
        return null;
      }
    }
    return null;
  }
  applyMeld(seat, action) {
    const st = this.state;
    const p = st.players[seat];
    const pend = st.pendingDiscard;
    const t = action.tile;
    let meld = null;
    if (action.type === "chi") {
      const combo = action.combo;
      const need = combo.filter((x) => x !== t);
      for (const x of need) p.hand.splice(p.hand.indexOf(x), 1);
      meld = { type: "chi", tiles: combo.slice(), from: pend.from };
      p.hand = sortTiles(p.hand);
      logEvent(st, "chi", { seat, tile: t, message: `${seat}\u53F7\u4F4D\u5403 ${t}` });
    } else if (action.type === "pon") {
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      meld = { type: "pon", tiles: [t, t, t], from: pend.from };
      p.hand = sortTiles(p.hand);
      logEvent(st, "pon", { seat, tile: t, message: `${seat}\u53F7\u4F4D\u78B0 ${t}` });
    } else if (action.type === "shouminkan") {
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      meld = { type: "kan", tiles: [t, t, t, t], from: pend.from };
      p.hand = sortTiles(p.hand);
      p.melds.push(meld);
      logEvent(st, "kan", { seat, tile: t, message: `${seat}\u53F7\u4F4D\u660E\u6760 ${t}` });
      this.afterMeld(seat);
      return;
    } else if (action.type === "ankan") {
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      p.hand.splice(p.hand.indexOf(t), 1);
      meld = { type: "kan", tiles: [t, t, t, t], concealed: true, from: seat };
      p.hand = sortTiles(p.hand);
      p.melds.push(meld);
      logEvent(st, "ankan", { seat, tile: t, message: `${seat}\u53F7\u4F4D\u6697\u6760 ${t}` });
      this.afterMeld(seat);
      return;
    } else if (action.type === "bu") {
      p.hand.splice(p.hand.indexOf(t), 1);
      const m = p.melds.find((x) => x.type === "pon" && x.tiles[0] === t);
      if (m) {
        m.tiles.push(t);
        m.type = "kan";
        m.added = true;
      }
      p.hand = sortTiles(p.hand);
      logEvent(st, "bu", { seat, tile: t, message: `${seat}\u53F7\u4F4D\u8865\u6760 ${t}` });
      this.afterMeld(seat);
      return;
    }
    if (meld) {
      p.melds.push(meld);
    }
    st.pendingDiscard = void 0;
    st.phase = "discard";
    st.turn = seat;
  }
  afterMeld(seat) {
    const st = this.state;
    st.pendingDiscard = void 0;
    st.phase = "draw";
    st.turn = seat;
    st.afterKan = true;
    this.drawFor(seat);
  }
  drawFor(seat) {
    const st = this.state;
    const t = drawTile(st, seat);
    if (!t) {
      st.phase = "roundEnd";
      st.exhaustive = true;
      st.dealerRepeat = true;
      logEvent(st, "wall_exhausted", { message: "\u724C\u5899\u6478\u5B8C\uFF0C\u6D41\u5C40" });
      this.emit();
      return;
    }
    if (st.players[seat].knocked) {
      st.players[seat].knockDrawnTile = t;
    }
    logEvent(st, "draw", { seat, tile: t, message: `${seat}\u53F7\u4F4D\u6478\u724C` });
  }
  checkWin(seat, selfDraw, tile) {
    const st = this.state;
    const p = st.players[seat];
    const melds = p.melds.map((m) => ({
      type: m.type === "chi" ? "chi" : m.type === "pon" ? "pon" : "kan",
      tiles: m.tiles
    }));
    const isLast = st.wallIndex >= st.wallEnd;
    const winTile = tile != null ? tile : st.pendingDiscard ? st.pendingDiscard.tile : void 0;
    const hand = selfDraw ? p.hand : p.hand.concat(winTile ? [winTile] : []);
    const res = evaluateWin(hand, melds, {
      selfDraw,
      afterKan: selfDraw && st.afterKan,
      robKan: !selfDraw && st.robKanCandidate !== void 0,
      lastTile: selfDraw && isLast,
      lastDiscard: !selfDraw && isLast,
      knocked: p.knocked
    }, st.rules);
    if (!res.win) return null;
    if (res.totalFan < st.rules.minFanToWin) return null;
    const winners = [seat];
    const discarder = selfDraw ? -1 : st.pendingDiscard ? st.pendingDiscard.from : seat;
    const scores = settle(winners, discarder, st.dealer, selfDraw, res, st.rules);
    for (const e of scores.entries) st.players[e.seat].score += e.delta;
    const dealerRepeat = seat === st.dealer && res.totalFan >= st.rules.dealerRepeatMinFan;
    const out = {
      winners,
      selfDraw,
      scores,
      yakuNames: res.yaku.map((y) => y.key),
      totalFan: res.totalFan,
      dealerRepeat
    };
    st.phase = "roundEnd";
    logEvent(st, "win", { seat, tile, data: { fan: res.totalFan }, message: `${seat}\u53F7\u4F4D\u548C\u724C\uFF0C${res.totalFan}\u756A` });
    return out;
  }
  nextRound() {
    const st = this.state;
    this.starts++;
    const dealer = st.dealerRepeat ? st.dealer : (st.dealer + 1) % 4;
    const nextSeed = st.seed !== void 0 ? st.seed + this.starts * 7919 + 104729 >>> 0 : void 0;
    const next = createGame(st.rules, nextSeed);
    next.dealer = dealer;
    next.roundNumber = st.roundNumber + 1;
    next.players = st.players.map((p, i) => __spreadProps(__spreadValues({}, p), { hand: [], melds: [], discarded: [], knocked: false, lockedTiles: [], knockStandingTile: void 0, knockAt: void 0, isDealer: i === dealer }));
    next.dealerRepeat = st.dealerRepeat;
    this.state = next;
    deal(next);
    this.emit();
  }
};

// src/ai/shanten.ts
var memo = /* @__PURE__ */ new Map();
function f(counts) {
  const key = counts.join(",");
  const hit = memo.get(key);
  if (hit !== void 0) return hit;
  let id = -1;
  for (let i = 0; i < ID_COUNT; i++) {
    if (counts[i] > 0) {
      id = i;
      break;
    }
  }
  if (id < 0) {
    memo.set(key, 0);
    return 0;
  }
  let best = 0;
  const rank = id % 9 + 1;
  const suited = id < 27;
  if (counts[id] >= 3) {
    counts[id] -= 3;
    best = Math.max(best, 2 + f(counts));
    counts[id] += 3;
  }
  if (suited && rank <= 7 && counts[id + 1] > 0 && counts[id + 2] > 0) {
    counts[id]--;
    counts[id + 1]--;
    counts[id + 2]--;
    best = Math.max(best, 2 + f(counts));
    counts[id]++;
    counts[id + 1]++;
    counts[id + 2]++;
  }
  if (counts[id] >= 2) {
    counts[id] -= 2;
    best = Math.max(best, 1 + f(counts));
    counts[id] += 2;
  }
  if (suited && rank <= 7 && counts[id + 2] > 0) {
    counts[id]--;
    counts[id + 2]--;
    best = Math.max(best, 1 + f(counts));
    counts[id]++;
    counts[id + 2]++;
  }
  if (suited && rank <= 8 && counts[id + 1] > 0) {
    counts[id]--;
    counts[id + 1]--;
    best = Math.max(best, 1 + f(counts));
    counts[id]++;
    counts[id + 1]++;
  }
  counts[id]--;
  best = Math.max(best, f(counts));
  counts[id]++;
  memo.set(key, best);
  return best;
}
function blocksOf(tiles) {
  const counts = new Array(ID_COUNT).fill(0);
  for (const t of tiles) counts[tileId(t)]++;
  return f(counts);
}
function shanten(tiles) {
  if (tiles.length === 14) {
    if (isWinningShape(tiles)) return -1;
    let best = 8;
    for (const t of Array.from(new Set(tiles))) {
      const s = shanten13(tiles.filter((x) => x !== t));
      if (s < best) best = s;
    }
    return best;
  }
  if (tiles.length === 0) return 8;
  return 8 - blocksOf(tiles);
}
function shanten13(tiles) {
  return 8 - blocksOf(tiles);
}
function isWinningShape(tiles) {
  if (tiles.length !== 14) return false;
  return enumerateDecompositions(tiles, 0).length > 0;
}
function waits(tiles) {
  const out = [];
  const counts = new Array(ID_COUNT).fill(0);
  for (const t of tiles) counts[tileId(t)]++;
  for (let i = 0; i < ID_COUNT; i++) {
    if (counts[i] >= 4) continue;
    const t = idToTileLocal(i);
    if (isWinningShape(tiles.concat([t]))) out.push(t);
  }
  return out;
}
function idToTileLocal(id) {
  if (id < 9) return "m" + (id + 1);
  if (id < 18) return "p" + (id - 8);
  if (id < 27) return "s" + (id - 17);
  return "z" + (id - 26);
}

// src/ai/discard.ts
function dangerScore(state, seat, tile) {
  const others = state.players.filter((p) => p.seat !== seat);
  let danger = 10;
  const c = countTiles(tile ? [tile] : []);
  const visible = state.players.filter((p) => p.seat !== seat).flatMap((p) => p.hand.concat(p.melds.flatMap((m) => m.tiles)));
  const seen = countTiles(visible);
  const total = seen.get(tile) || 0;
  danger += (4 - total) * 8;
  if (!isHonor(tile)) {
    const r = rankOf(tile);
    if (r >= 3 && r <= 7) danger -= 6;
    if (isTerminal(tile)) danger += 6;
  } else {
    danger += 2;
  }
  const suit = suitOf(tile);
  for (const p of others) {
    const meldSuits = p.melds.map((m) => suitOf(m.tiles[0]));
    if (meldSuits.includes(suit)) danger += 20;
    if (p.melds.length >= 2) danger += 10;
  }
  return Math.max(0, Math.min(100, danger));
}
function chooseDiscard(state, seat) {
  var _a;
  const p = state.players[seat];
  const hand = p.hand.slice();
  const legal = legalDiscards(state, seat);
  const unique = legal.length > 0 ? legal.slice() : Array.from(new Set(hand));
  const currentShanten = shanten(hand);
  const candidates = [];
  for (const t of unique) {
    const rest = hand.filter((x) => x !== t);
    const s = shanten(rest);
    const w = s === 0 ? waits(rest).length : 0;
    const danger = dangerScore(state, seat, t);
    const score = -s * 40 + w * 12 - danger * 0.35;
    candidates.push({ tile: t, shanten: s, waits: w, danger, score });
  }
  candidates.sort((a, b) => b.score - a.score);
  const best = (_a = candidates[0]) != null ? _a : { tile: hand[0], shanten: currentShanten, waits: 0, danger: 0, score: 0 };
  return best;
}
function chooseCall(state, seat, actions) {
  if (actions.length === 0) return null;
  const p = state.players[seat];
  const hand = p.hand.slice();
  const ron = actions.find((a) => a.type === "ron");
  if (ron) {
    return ron;
  }
  const knock = actions.find((a) => a.type === "knock");
  if (knock) {
    if (shanten(hand) === 0) {
      const w = waits(hand).length;
      if (w >= 2) return knock;
    }
  }
  const pon = actions.find((a) => a.type === "pon");
  const chi = actions.find((a) => a.type === "chi");
  const kan = actions.find((a) => a.type === "shouminkan");
  const tile = actions[0].tile;
  if (kan) {
    const rest = hand.filter((x) => x !== tile);
    if (shanten(rest) <= 1) return kan;
  }
  if (pon) {
    const rest = hand.filter((x) => x !== tile).concat([tile, tile]);
    const s = shanten(rest);
    const before = shanten(hand);
    if (s <= before) return pon;
  }
  if (chi) {
    const combo = chi.combo;
    const need = combo.filter((x) => x !== tile);
    const rest = hand.filter((x) => x !== need[0]).filter((x) => x !== need[1]);
    const s = shanten(rest);
    const before = shanten(hand);
    if (s < before) return chi;
  }
  if (state.rules.mustMeld) {
    if (pon) return pon;
    if (chi) return chi;
    if (kan) return kan;
  }
  return null;
}

// src/render/theme.ts
var THEME = {
  tableBg: "#0d2b23",
  tableEdge: "#c9a227",
  gold: "#c8a24a",
  tileFace: "#f7f2e2",
  tileBack: "#7d2126",
  tileSide: "#c9bfa8",
  ink: "#000000",
  red: "#b93c3c",
  green: "#004900",
  bamboo: "#004900"
};
function drawTableBackground(ctx, w, h) {
  const cw = Math.max(1, w);
  const ch = Math.max(1, h);
  const cx = cw / 2;
  const cy = ch / 2;
  ctx.save();
  const radius = Math.hypot(cw, ch) / 2;
  const felt = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  felt.addColorStop(0, "#17503f");
  felt.addColorStop(0.55, THEME.tableBg);
  felt.addColorStop(1, "#061712");
  ctx.fillStyle = felt;
  ctx.fillRect(0, 0, cw, ch);
  const inset = Math.max(6, Math.round(Math.min(cw, ch) * 0.025));
  ctx.strokeStyle = THEME.tableEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(inset, inset, cw - inset * 2, ch - inset * 2);
  ctx.lineWidth = 1;
  ctx.strokeRect(inset + 4, inset + 4, cw - (inset + 4) * 2, ch - (inset + 4) * 2);
  const vr = Math.min(cw, ch) * 0.42;
  const corners = [
    [0, 0],
    [cw, 0],
    [0, ch],
    [cw, ch]
  ];
  for (const [px, py] of corners) {
    const shade = ctx.createRadialGradient(px, py, 0, px, py, vr);
    shade.addColorStop(0, "rgba(0, 0, 0, 0.55)");
    shade.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = shade;
    ctx.fillRect(px === 0 ? 0 : px - vr, py === 0 ? 0 : py - vr, vr, vr);
  }
  ctx.restore();
}

// src/render/tile.ts
var TILE_W = 34;
var TILE_H = 46;
var RED = THEME.red;
var RED_DEEP = "#8f1616";
var BLUE = "#1f5fbf";
var GREEN = THEME.bamboo;
var GREEN_INK = "#0c3a21";
var INK = THEME.ink;
var FACE_COLOR = "#fffdf7";
var BORDER_DARK = "#8a6b33";
var HONOR_GLYPHS = ["\u6771", "\u5357", "\u897F", "\u5317", "\u4E2D", "\u767C", "\u767D"];
var NUMERALS = ["\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u4E03", "\u516B", "\u4E5D"];
var MAN_SUIT_SIZE = Math.round(TILE_H * 0.3);
var MAN_SUIT_FONT = `bold ${MAN_SUIT_SIZE}px sans-serif`;
var HONOR_FONT = "bold 25px sans-serif";
var MELD_SCALE = 0.8;
var MELD_GAP = 2;
var MELD_STACK_STEP = 3;
var CORNER_R = 5;
var SIDE_OFFSET = 3;
var PAD_X = 3;
var PAD_TOP = 3;
var PAD_BOTTOM = 3;
var BOX_W = TILE_W - PAD_X * 2;
var BOX_H = TILE_H - PAD_TOP - PAD_BOTTOM;
function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
function diamondPath(ctx, cx, cy, size) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size, cy);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size, cy);
  ctx.closePath();
}
var PIN_RED = "#b93c3c";
var PIN_NAVY = "#000037";
var PIN_BLACK = "#000000";
var PIN_CORE = "#ffffff";
var PIN_EDGE_WIDTH = 0.6;
var PIN_CORE_RATIO = 0.45;
var PIN_LAYOUTS = {
  2: [
    [0.5, 0.25],
    [0.5, 0.75]
  ],
  3: [
    [0.5, 0.17],
    [0.18, 0.79],
    [0.82, 0.79]
  ],
  4: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75]
  ],
  5: [
    [0.22, 0.18],
    [0.78, 0.18],
    [0.22, 0.82],
    [0.78, 0.82],
    [0.5, 0.5]
  ],
  6: [
    [0.25, 0.1667],
    [0.75, 0.1667],
    [0.25, 0.5],
    [0.75, 0.5],
    [0.25, 0.8333],
    [0.75, 0.8333]
  ],
  7: [
    [0.2, 0.22],
    [0.5, 0.14],
    [0.8, 0.22],
    [0.27, 0.56],
    [0.73, 0.56],
    [0.27, 0.84],
    [0.73, 0.84]
  ],
  8: [
    [0.27, 0.125],
    [0.73, 0.125],
    [0.27, 0.375],
    [0.73, 0.375],
    [0.27, 0.625],
    [0.73, 0.625],
    [0.27, 0.875],
    [0.73, 0.875]
  ],
  9: [
    [0.1667, 0.1667],
    [0.5, 0.1667],
    [0.8333, 0.1667],
    [0.1667, 0.5],
    [0.5, 0.5],
    [0.8333, 0.5],
    [0.1667, 0.8333],
    [0.5, 0.8333],
    [0.8333, 0.8333]
  ]
};
var PIN_COLORS = {
  // 2筒：上红下深蓝
  2: [PIN_RED, PIN_NAVY],
  // 3筒：上红、下左黑、下右深蓝
  3: [PIN_RED, PIN_BLACK, PIN_NAVY],
  // 4筒：四个全深蓝
  4: [PIN_NAVY, PIN_NAVY, PIN_NAVY, PIN_NAVY],
  // 5筒：四角深蓝 + 中心红
  5: [PIN_NAVY, PIN_NAVY, PIN_NAVY, PIN_NAVY, PIN_RED],
  // 6筒：2列3行，上2红下4深蓝
  6: [PIN_RED, PIN_RED, PIN_NAVY, PIN_NAVY, PIN_NAVY, PIN_NAVY],
  // 7筒：上排斜三颗（红/深蓝/红）+ 下四颗全深蓝
  7: [PIN_RED, PIN_NAVY, PIN_RED, PIN_NAVY, PIN_NAVY, PIN_NAVY, PIN_NAVY],
  // 8筒：2列4行全深蓝
  8: [PIN_NAVY, PIN_NAVY, PIN_NAVY, PIN_NAVY, PIN_NAVY, PIN_NAVY, PIN_NAVY, PIN_NAVY],
  // 9筒：3x3 按行 深蓝 / 红 / 深蓝 交替
  9: [
    PIN_NAVY,
    PIN_NAVY,
    PIN_NAVY,
    PIN_RED,
    PIN_RED,
    PIN_RED,
    PIN_NAVY,
    PIN_NAVY,
    PIN_NAVY
  ]
};
var PIN_RADIUS = {
  2: 8.6,
  3: 6,
  4: 6,
  5: 5.6,
  6: 5.2,
  7: 3.8,
  8: 3.8,
  9: 3.5
};
var SOU_LAYOUTS = {
  2: [
    [0.5, 0.26],
    [0.5, 0.74]
  ],
  3: [
    [0.5, 0.16],
    [0.5, 0.5],
    [0.5, 0.84]
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73]
  ],
  5: [
    [0.22, 0.16],
    [0.78, 0.16],
    [0.22, 0.84],
    [0.78, 0.84],
    [0.5, 0.5]
  ],
  6: [
    [0.27, 0.17],
    [0.73, 0.17],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.83],
    [0.73, 0.83]
  ],
  7: [
    [0.16, 0.21],
    [0.5, 0.15],
    [0.84, 0.21],
    [0.27, 0.56],
    [0.73, 0.56],
    [0.27, 0.85],
    [0.73, 0.85]
  ],
  8: [
    [0.27, 0.12],
    [0.73, 0.12],
    [0.27, 0.3733],
    [0.73, 0.3733],
    [0.27, 0.6267],
    [0.73, 0.6267],
    [0.27, 0.88],
    [0.73, 0.88]
  ],
  9: [
    [0.19, 0.17],
    [0.5, 0.17],
    [0.81, 0.17],
    [0.19, 0.5],
    [0.5, 0.5],
    [0.81, 0.5],
    [0.19, 0.83],
    [0.5, 0.83],
    [0.81, 0.83]
  ]
};
var SOU_BARS = {
  2: [11, 15],
  3: [10, 12.5],
  4: [10, 15],
  5: [9.5, 13.5],
  6: [9.5, 11.5],
  7: [8.5, 11],
  8: [8.5, 9.5],
  9: [8, 10.5]
};
function drawFaceBase(ctx, x, y) {
  ctx.fillStyle = THEME.tileSide;
  roundRectPath(ctx, x, y + SIDE_OFFSET, TILE_W, TILE_H, CORNER_R);
  ctx.fill();
  const faceGrad = ctx.createLinearGradient(x, y, x + TILE_W, y + TILE_H);
  faceGrad.addColorStop(0, "#fffdf6");
  faceGrad.addColorStop(0.5, "#f7efdc");
  faceGrad.addColorStop(1, "#ece0c6");
  ctx.fillStyle = faceGrad;
  roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
  ctx.fill();
  ctx.save();
  roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillRect(x, y, TILE_W, 3);
  const shade = ctx.createLinearGradient(x, y + TILE_H - 5, x, y + TILE_H);
  shade.addColorStop(0, "rgba(120,90,40,0)");
  shade.addColorStop(1, "rgba(120,90,40,0.14)");
  ctx.fillStyle = shade;
  ctx.fillRect(x, y + TILE_H - 5, TILE_W, 5);
  ctx.restore();
  ctx.lineWidth = 1;
  ctx.strokeStyle = BORDER_DARK;
  roundRectPath(ctx, x + 0.5, y + 0.5, TILE_W - 1, TILE_H - 1, CORNER_R - 0.5);
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = "rgba(200,162,74,0.45)";
  roundRectPath(ctx, x + 1.6, y + 1.6, TILE_W - 3.2, TILE_H - 3.2, CORNER_R - 1.6);
  ctx.stroke();
}
function drawBack(ctx, x, y) {
  ctx.fillStyle = THEME.tileSide;
  roundRectPath(ctx, x, y + SIDE_OFFSET, TILE_W, TILE_H, CORNER_R);
  ctx.fill();
  const diag = Math.hypot(TILE_W, TILE_H);
  const gx = x + (TILE_W - diag) / 2;
  const gy = y + (TILE_H - diag) / 2;
  const backGrad = ctx.createLinearGradient(gx, gy, gx + diag, gy + diag);
  backGrad.addColorStop(0, "#8e1b1b");
  backGrad.addColorStop(0.45, "#7d1818");
  backGrad.addColorStop(1, "#5e0f0f");
  ctx.fillStyle = backGrad;
  roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 0.8;
  roundRectPath(ctx, x + 3.5, y + 3.5, TILE_W - 7, TILE_H - 7, 3);
  ctx.stroke();
  ctx.lineWidth = 0.6;
  roundRectPath(ctx, x + 6.5, y + 6.5, TILE_W - 13, TILE_H - 13, 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 0.6;
  roundRectPath(ctx, x + 4.3, y + 4.3, TILE_W - 8.6, TILE_H - 8.6, 2.6);
  ctx.stroke();
  const cx = x + TILE_W / 2;
  const cy = y + TILE_H / 2;
  const size = Math.min(TILE_W, TILE_H) * 0.17;
  ctx.fillStyle = "#5e0f0f";
  diamondPath(ctx, cx, cy, size);
  ctx.fill();
  ctx.strokeStyle = "rgba(200,162,74,0.6)";
  ctx.lineWidth = 1;
  diamondPath(ctx, cx, cy, size);
  ctx.stroke();
}
function drawMan(ctx, rank, x, y) {
  var _a;
  const glyph = (_a = NUMERALS[rank - 1]) != null ? _a : String(rank);
  const fontFamily = '"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';
  const numeralSize = 19;
  const suitSize = Math.round(TILE_H * 0.3);
  const shadowColor = "rgba(255,255,255,0.7)";
  const shadowOffsetY = 1.1;
  const cx = x + TILE_W / 2;
  const numeralY = y + TILE_H * 0.28;
  const suitY = y + TILE_H * 0.72;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold ${numeralSize}px ${fontFamily}`;
  ctx.fillStyle = shadowColor;
  ctx.fillText(glyph, cx, numeralY + shadowOffsetY);
  ctx.fillStyle = "#000000";
  ctx.fillText(glyph, cx, numeralY);
  ctx.font = `bold ${suitSize}px ${fontFamily}`;
  ctx.fillStyle = shadowColor;
  ctx.fillText("\u842C", cx, suitY + shadowOffsetY);
  ctx.fillStyle = "#b93c3c";
  ctx.fillText("\u842C", cx, suitY);
}
function drawPinDot(ctx, cx, cy, r, fill, core = PIN_CORE) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = PIN_EDGE_WIDTH;
  ctx.strokeStyle = fill;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * PIN_CORE_RATIO, 0, Math.PI * 2);
  ctx.fillStyle = core;
  ctx.fill();
}
function drawPin(ctx, rank, x, y) {
  var _a, _b, _c;
  const cx = x + TILE_W / 2;
  const cy = y + TILE_H / 2;
  if (rank === 1) {
    const r2 = TILE_W * 0.36;
    drawPinDot(ctx, cx, cy, r2, PIN_NAVY, PIN_RED);
    return;
  }
  const pts = PIN_LAYOUTS[rank];
  if (!pts) return;
  const r = (_a = PIN_RADIUS[rank]) != null ? _a : 5;
  const colors = (_b = PIN_COLORS[rank]) != null ? _b : [];
  for (let i = 0; i < pts.length; i++) {
    const px = x + PAD_X + BOX_W * pts[i][0];
    const py = y + PAD_TOP + BOX_H * pts[i][1];
    drawPinDot(ctx, px, py, r, (_c = colors[i]) != null ? _c : PIN_NAVY);
  }
}
var SOU_BODY = GREEN;
var SOU_BODY_LIGHT = "#0a6b33";
var SOU_CAP = "#003a12";
var SOU_CAP_LIGHT = "#0d5526";
var SOU_RING = GREEN_INK;
var SOU_OUTLINE = "#002a00";
var SOU_ACCENT = RED;
var SOU_RED_LIGHT = "#d4605a";
var SOU_RED_DARK = RED_DEEP;
var SOU_RED_CAP_LIGHT = "#c9564e";
var SOU_RED_RING = "#7c1c1c";
var SOU_RED_OUTLINE = "#5c1212";
var SOU_SKIN_GREEN = {
  body: SOU_BODY,
  light: SOU_BODY_LIGHT,
  dark: SOU_CAP,
  cap: SOU_CAP,
  capLight: SOU_CAP_LIGHT,
  ring: SOU_RING,
  accent: SOU_ACCENT,
  outline: SOU_OUTLINE
};
var SOU_SKIN_GREEN_RED_RING = __spreadProps(__spreadValues({}, SOU_SKIN_GREEN), {
  ring: SOU_ACCENT,
  solidAccent: true
});
var SOU_SKIN_RED = {
  body: SOU_ACCENT,
  light: SOU_RED_LIGHT,
  dark: SOU_RED_DARK,
  cap: SOU_RED_DARK,
  capLight: SOU_RED_CAP_LIGHT,
  ring: SOU_RED_RING,
  accent: SOU_RED_LIGHT,
  outline: SOU_RED_OUTLINE
};
function drawBamboo(ctx, cx, cy, w, h, skin, rings = 1) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const r = Math.min(w / 2, h * 0.18);
  const capH = Math.max(1.4, h * 0.17);
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, skin.dark);
  grad.addColorStop(0.26, skin.body);
  grad.addColorStop(0.5, skin.light);
  grad.addColorStop(0.74, skin.body);
  grad.addColorStop(1, skin.dark);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = skin.cap;
  for (const capY of [y + capH * 0.5, y + h - capH * 0.5]) {
    ctx.beginPath();
    ctx.ellipse(cx, capY, w / 2, capH * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = skin.capLight;
  for (const capY of [y + capH * 0.42, y + h - capH * 0.58]) {
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.14, capY, w * 0.16, capH * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const ringH = Math.max(2, h * 0.2);
  for (let i = 0; i < rings; i++) {
    const t = rings === 1 ? 0.5 : 0.5 + (i - (rings - 1) / 2) * 0.3;
    const ry = y + h * t - ringH / 2;
    ctx.fillStyle = skin.ring;
    ctx.fillRect(x, ry, w, ringH);
    if (!skin.solidAccent) {
      ctx.fillStyle = skin.accent;
      ctx.fillRect(x, ry + ringH * 0.4, w, Math.max(0.5, ringH * 0.24));
    }
    ctx.fillStyle = skin.light;
    ctx.fillRect(x, ry + ringH * 0.5 - 0.5, w, 1);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(x, ry, w, Math.max(0.35, ringH * 0.12));
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(x, ry + ringH - Math.max(0.5, ringH * 0.24), w, Math.max(0.5, ringH * 0.24));
  }
  ctx.restore();
  ctx.lineWidth = Math.max(1, w * 0.12);
  ctx.strokeStyle = skin.outline;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();
}
function drawBird(ctx, cx, footY, s) {
  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(s, s);
  ctx.fillStyle = SOU_RED_DARK;
  ctx.beginPath();
  ctx.moveTo(2.4, -9.2);
  ctx.quadraticCurveTo(9.2, -6, 9.8, 0.8);
  ctx.quadraticCurveTo(5.2, -1.6, 1, -5.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = SOU_ACCENT;
  ctx.beginPath();
  ctx.moveTo(2, -9.6);
  ctx.quadraticCurveTo(7.4, -7, 7.6, -0.8);
  ctx.quadraticCurveTo(4.4, -2.4, 0.6, -5.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 0.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-1.4, -2);
  ctx.lineTo(-1.4, 0);
  ctx.moveTo(1.4, -2);
  ctx.lineTo(1.4, 0);
  ctx.stroke();
  const bodyGrad = ctx.createLinearGradient(-4.4, -7.4, 4.4, -7.4);
  bodyGrad.addColorStop(0, "#052b12");
  bodyGrad.addColorStop(0.42, SOU_BODY_LIGHT);
  bodyGrad.addColorStop(0.78, SOU_BODY);
  bodyGrad.addColorStop(1, "#02200c");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0.1, -7.2, 4.3, 5.9, -0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SOU_RING;
  ctx.beginPath();
  ctx.ellipse(-0.7, -6.6, 2.3, 4.3, 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(10,107,51,0.9)";
  ctx.beginPath();
  ctx.ellipse(-0.2, -8.7, 0.95, 2.1, 0.26, 0, Math.PI * 2);
  ctx.fill();
  const headGrad = ctx.createLinearGradient(-5.2, -13.4, 0.4, -13.4);
  headGrad.addColorStop(0, SOU_BODY);
  headGrad.addColorStop(0.45, SOU_BODY_LIGHT);
  headGrad.addColorStop(1, "#03200c");
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(-2.4, -13.3, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SOU_ACCENT;
  ctx.beginPath();
  ctx.moveTo(-3.7, -15.3);
  ctx.quadraticCurveTo(-2.9, -18.3, -0.7, -16.5);
  ctx.quadraticCurveTo(-2.1, -16.1, -3.7, -15.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = SOU_ACCENT;
  ctx.beginPath();
  ctx.moveTo(-4.7, -14);
  ctx.lineTo(-7.9, -13);
  ctx.lineTo(-4.7, -12.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-3.3, -14.2, 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(-3.5, -14.2, 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function drawSou(ctx, rank, x, y) {
  var _a;
  if (rank === 1) {
    const bx = x + TILE_W / 2;
    const footY = y + TILE_H - 16;
    drawBamboo(ctx, bx, footY + 6, 7.5, 12, SOU_SKIN_GREEN);
    drawBird(ctx, bx, footY, 1.2);
    return;
  }
  const pts = SOU_LAYOUTS[rank];
  if (!pts) return;
  const bar = (_a = SOU_BARS[rank]) != null ? _a : [6, 9];
  for (let i = 0; i < pts.length; i++) {
    const px = x + PAD_X + BOX_W * pts[i][0];
    const py = y + PAD_TOP + BOX_H * pts[i][1];
    const isRed = rank === 5 && i === 4;
    const skin = isRed ? SOU_SKIN_RED : rank === 9 ? SOU_SKIN_GREEN_RED_RING : SOU_SKIN_GREEN;
    drawBamboo(ctx, px, py, bar[0], bar[1], skin);
  }
}
var HONOR_FRAME_COLOR = {
  5: RED,
  6: THEME.green,
  7: BLUE
};
function drawHonor(ctx, tile, x, y) {
  var _a;
  const rank = rankOf(tile);
  const glyph = (_a = HONOR_GLYPHS[rank - 1]) != null ? _a : "?";
  const serifFamily = '"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';
  const windSize = 25;
  const embossColor = "rgba(255,255,255,0.8)";
  const embossDy = 1;
  const cx = x + TILE_W / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (rank <= 4) {
    const cy = y + TILE_H * 0.48;
    ctx.font = `bold ${windSize}px ${serifFamily}`;
    ctx.fillStyle = embossColor;
    ctx.fillText(glyph, cx, cy + embossDy);
    ctx.fillStyle = "#142896";
    ctx.fillText(glyph, cx, cy);
    return;
  }
  const inset = 4;
  const fx = x + inset;
  const fy = y + inset;
  const fw = TILE_W - inset * 2;
  const fh = TILE_H - inset * 2;
  ctx.fillStyle = FACE_COLOR;
  roundRectPath(ctx, fx, fy, fw, fh, 2.5);
  ctx.fill();
  if (rank === 5 || rank === 6) {
    const color = HONOR_FRAME_COLOR[rank];
    const innerColor = rank === 5 ? "rgba(185,60,60,0.5)" : "rgba(0,73,0,0.5)";
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = color;
    roundRectPath(ctx, fx + 0.8, fy + 0.8, fw - 1.6, fh - 1.6, 2);
    ctx.stroke();
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = innerColor;
    roundRectPath(ctx, fx + 3.4, fy + 3.4, fw - 6.8, fh - 6.8, 1.2);
    ctx.stroke();
    ctx.font = HONOR_FONT;
    ctx.fillStyle = color;
    ctx.fillText(glyph, cx, y + TILE_H * 0.52);
    return;
  }
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "#d71e1e";
  roundRectPath(ctx, fx + 0.9, fy + 0.9, fw - 1.8, fh - 1.8, 2);
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = "rgba(215,30,30,0.5)";
  roundRectPath(ctx, fx + 3.8, fy + 3.8, fw - 7.6, fh - 7.6, 1.2);
  ctx.stroke();
  diamondPath(ctx, cx, y + TILE_H / 2, 3.6);
  ctx.fillStyle = "rgba(215,30,30,0.16)";
  ctx.fill();
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = "rgba(215,30,30,0.35)";
  ctx.stroke();
}
function drawContent(ctx, tile, x, y) {
  if (typeof tile !== "string" || tile.length < 2) return;
  const suit = suitOf(tile);
  const rank = rankOf(tile);
  if (!Number.isFinite(rank) || rank < 1) return;
  if (suit === "m") drawMan(ctx, rank, x, y);
  else if (suit === "p") drawPin(ctx, rank, x, y);
  else if (suit === "s") drawSou(ctx, rank, x, y);
  else if (suit === "z") drawHonor(ctx, tile, x, y);
}
function drawTile2(ctx, tile, x, y, opts = {}) {
  const { faceDown = false, selected = false, dimmed = false, rotated = 0 } = opts;
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.45;
  if (rotated) {
    const cx = x + TILE_W / 2;
    const cy = y + TILE_H / 2;
    ctx.translate(cx, cy);
    ctx.rotate(rotated * Math.PI / 180);
    ctx.translate(-cx, -cy);
  }
  if (selected) ctx.translate(0, -6);
  if (faceDown) {
    drawBack(ctx, x, y);
  } else {
    drawFaceBase(ctx, x, y);
    drawContent(ctx, tile, x, y);
  }
  if (selected) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = THEME.gold;
    ctx.lineWidth = 2;
    roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
function drawScaledTile(ctx, cx, cy, tile, opts) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(MELD_SCALE, MELD_SCALE);
  ctx.translate(-TILE_W / 2, -TILE_H / 2);
  drawTile2(ctx, tile, 0, 0, opts);
  ctx.restore();
}
function drawMeld(ctx, meld, x, y, rotated = 0) {
  var _a, _b, _c, _d;
  const w = TILE_W * MELD_SCALE;
  const h = TILE_H * MELD_SCALE;
  if (meld.concealed) {
    if (rotated === 90) {
      drawScaledTile(ctx, x + h / 2, y + w / 2, (_b = (_a = meld.tiles) == null ? void 0 : _a[0]) != null ? _b : "", { faceDown: true, rotated: 90 });
    } else {
      drawScaledTile(ctx, x + w / 2, y + h / 2, (_d = (_c = meld.tiles) == null ? void 0 : _c[0]) != null ? _d : "", { faceDown: true });
    }
    return;
  }
  const tiles = Array.isArray(meld.tiles) ? meld.tiles : [];
  const stacked = meld.type !== "chi";
  for (let i = 0; i < tiles.length; i++) {
    const lift = stacked && i > 0 ? MELD_STACK_STEP * i : 0;
    if (rotated === 90) {
      const cx = x - lift + h / 2;
      const cy = y + i * (w + MELD_GAP) + w / 2;
      drawScaledTile(ctx, cx, cy, tiles[i], { rotated: 90 });
    } else {
      const cx = x + i * (w + MELD_GAP) + w / 2;
      const cy = y - lift + h / 2;
      drawScaledTile(ctx, cx, cy, tiles[i], {});
    }
  }
}

// src/render/table.ts
var BASE_W = 1280;
var MARGIN = 14;
var TOP_HAND_MARGIN = 52;
var HAND_GAP = TILE_W - 2;
var POOL_GAP = TILE_W - 2;
var POOL_PER_ROW = 6;
var ROW_STEP = TILE_H + 1;
var COL_STEP = TILE_H + 1;
var SIDE_GAP = 8;
var HAND_BOTTOM = 40;
var MELD_SCALE2 = 0.8;
var MELD_TILE_W = TILE_W * MELD_SCALE2;
var MELD_TILE_H = TILE_H * MELD_SCALE2;
var MELD_GAP2 = 2;
var MELD_STACK_STEP2 = 3;
var MELD_BLOCK_H = MELD_TILE_H + MELD_STACK_STEP2 * 3;
var MELD_SPACING = 8;
var PANEL_W = 320;
var PANEL_H = 200;
var PANEL_SHIFT = 50;
var PANEL_TOP_LIMIT = TOP_HAND_MARGIN + TILE_H + 10;
var PANEL_BOTTOM_GAP = TILE_H + HAND_BOTTOM + 10;
var WALL_TILE_SCALE = 0.26;
var WALL_PER_ROW = 10;
var WALL_MAX_ROWS = 2;
var SEAT_LABELS = ["\u4F60", "\u4E0B\u5BB6", "\u5BF9\u5BB6", "\u4E0A\u5BB6"];
var FONT = "sans-serif";
var TEXT = THEME.tileFace;
var PANEL_BG = "#04100d";
var WIND_BY_KEY = { E: "\u4E1C", S: "\u5357", W: "\u897F", N: "\u5317" };
var WIND_BY_INDEX = ["\u4E1C", "\u5357", "\u897F", "\u5317"];
function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
function tilesOf(v) {
  return Array.isArray(v) ? v : [];
}
function nameOf(p, seat) {
  const raw = p == null ? void 0 : p.name;
  if (typeof raw === "string" && raw.trim().length > 0) return raw.trim();
  return `${seat}\u53F7\u4F4D`;
}
function scoreOf(p) {
  const s = p == null ? void 0 : p.score;
  return typeof s === "number" && Number.isFinite(s) ? s : 0;
}
function scoreColor(score) {
  if (score > 0) return THEME.green;
  if (score < 0) return THEME.red;
  return TEXT;
}
function windLabel(wind) {
  if (typeof wind === "number" && Number.isFinite(wind)) {
    return WIND_BY_INDEX[(Math.trunc(wind) % 4 + 4) % 4];
  }
  if (typeof wind === "string") {
    const key = wind.trim().toUpperCase();
    if (WIND_BY_KEY[key]) return WIND_BY_KEY[key];
    const n = Number(key);
    if (key.length > 0 && Number.isFinite(n)) {
      return WIND_BY_INDEX[(Math.trunc(n) % 4 + 4) % 4];
    }
    if (key.length > 0) return key.charAt(0);
  }
  return WIND_BY_INDEX[0];
}
function makeGeom(W, H) {
  const handY = H - TILE_H - HAND_BOTTOM;
  const meldY = handY - MELD_BLOCK_H - 8;
  const pool0Y = meldY - TILE_H - 6;
  const poolRowW = (POOL_PER_ROW - 1) * POOL_GAP + TILE_W;
  const topHandY = TOP_HAND_MARGIN;
  const leftHandCx = MARGIN + TILE_H / 2;
  const rightHandCx = W - MARGIN - TILE_H / 2;
  const sideColH = (POOL_PER_ROW - 1) * POOL_GAP + TILE_W;
  return {
    W,
    H,
    handY,
    topHandY,
    meldY,
    poolStartX: (W - poolRowW) / 2,
    pool0Y,
    pool2Y: topHandY + TILE_H + 8,
    leftHandCx,
    rightHandCx,
    leftPoolCx: leftHandCx + TILE_H / 2 + SIDE_GAP + TILE_H / 2,
    rightPoolCx: rightHandCx - TILE_H / 2 - SIDE_GAP - TILE_H / 2,
    sidePoolFirstCy: (H - sideColH) / 2 + TILE_W / 2
  };
}
function handRowWidth(count) {
  return count > 0 ? (count - 1) * HAND_GAP + TILE_W : 0;
}
function handRowStartX(W, count) {
  if (count <= 0) return W / 2;
  return (W - handRowWidth(count)) / 2;
}
function handRowEndX(W, count) {
  return handRowStartX(W, count) + handRowWidth(count);
}
function handColumnTopY(H, count) {
  return (H - handRowWidth(count)) / 2;
}
function handTsGap(canvasW) {
  const scale = canvasW > 0 ? canvasW / BASE_W : 1;
  return scale > 0 ? 3 / scale : 3;
}
function humanHandEndX(W, count, gap) {
  const tableEnd = handRowEndX(W, count);
  const tsTotal = count * TILE_W + Math.max(0, count - 1) * gap;
  const tsEnd = (W - tsTotal) / 2 + tsTotal;
  return Math.max(tableEnd, tsEnd);
}
function remainingTiles(p) {
  const hand = tilesOf(p == null ? void 0 : p.hand).length;
  const melds = Array.isArray(p == null ? void 0 : p.melds) ? p.melds.length : 0;
  return hand + melds * 3;
}
function drawTileCentered(ctx, tile, cx, cy, opts) {
  drawTile2(ctx, tile, cx - TILE_W / 2, cy - TILE_H / 2, opts);
}
function poolSlot(g, seat, i) {
  const row = Math.floor(i / POOL_PER_ROW);
  const k = i % POOL_PER_ROW;
  if (seat === 0) {
    return { cx: g.poolStartX + k * POOL_GAP + TILE_W / 2, cy: g.pool0Y - row * ROW_STEP + TILE_H / 2, rotated: 0 };
  }
  if (seat === 2) {
    return { cx: g.poolStartX + k * POOL_GAP + TILE_W / 2, cy: g.pool2Y + row * ROW_STEP + TILE_H / 2, rotated: 0 };
  }
  if (seat === 1) {
    return { cx: g.rightPoolCx - row * COL_STEP, cy: g.sidePoolFirstCy + k * POOL_GAP, rotated: 90 };
  }
  return { cx: g.leftPoolCx + row * COL_STEP, cy: g.sidePoolFirstCy + k * POOL_GAP, rotated: 90 };
}
function drawPool(ctx, g, seat, tiles) {
  const slots = [];
  for (let i = 0; i < tiles.length; i++) {
    const slot = poolSlot(g, seat, i);
    slots.push(slot);
    drawTileCentered(ctx, tiles[i], slot.cx, slot.cy, { rotated: slot.rotated });
  }
  return slots;
}
function drawHandRow(ctx, tiles, faceUp, selected, startX, y) {
  const selIdx = faceUp && selected ? tiles.indexOf(selected) : -1;
  for (let i = 0; i < tiles.length; i++) {
    drawTile2(ctx, tiles[i], startX + i * HAND_GAP, y, {
      faceDown: !faceUp,
      selected: i === selIdx
    });
  }
}
function drawHandColumn(ctx, tiles, faceUp, selected, cx, H) {
  const n = tiles.length;
  if (n === 0) return;
  const total = (n - 1) * HAND_GAP + TILE_W;
  const firstCy = (H - total) / 2 + TILE_W / 2;
  const selIdx = faceUp && selected ? tiles.indexOf(selected) : -1;
  for (let i = 0; i < n; i++) {
    drawTileCentered(ctx, tiles[i], cx, firstCy + i * HAND_GAP, {
      faceDown: !faceUp,
      rotated: 90,
      selected: i === selIdx
    });
  }
}
function drawMelds(ctx, melds, startX, y) {
  var _a;
  if (!Array.isArray(melds)) return;
  let x = startX;
  for (const raw of melds) {
    const tiles = tilesOf(raw == null ? void 0 : raw.tiles);
    const count = (raw == null ? void 0 : raw.concealed) ? 1 : tiles.length;
    if (count <= 0) continue;
    drawMeld(ctx, { type: (_a = raw == null ? void 0 : raw.type) != null ? _a : "pon", tiles, concealed: raw == null ? void 0 : raw.concealed }, x, y, 0);
    x += count * (MELD_TILE_W + MELD_GAP2) + MELD_SPACING;
  }
}
function drawCountTag(ctx, x, y, n, align = "left") {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = n < 13 ? THEME.gold : TEXT;
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 4;
  ctx.fillText(`${n} \u5F20`, x, y);
  ctx.restore();
}
function drawVerticalCountTag(ctx, cx, bottomY, n) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 4;
  ctx.fillStyle = n < 13 ? THEME.gold : TEXT;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(String(n), cx, bottomY - 24);
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText("\u5F20", cx, bottomY - 8);
  ctx.restore();
}
function drawCenterPanel(ctx, state, players, g, humanSeat) {
  var _a, _b, _c, _d, _e;
  const cx = g.W / 2;
  const cy = g.H / 2 - PANEL_SHIFT;
  const rows0 = Math.max(1, Math.ceil(tilesOf((_a = players[0]) == null ? void 0 : _a.discarded).length / POOL_PER_ROW));
  const rows2 = Math.max(1, Math.ceil(tilesOf((_b = players[2]) == null ? void 0 : _b.discarded).length / POOL_PER_ROW));
  const pool0Top = g.pool0Y - (rows0 - 1) * ROW_STEP;
  const pool2Bottom = g.pool2Y + (rows2 - 1) * ROW_STEP + TILE_H;
  const topLimit = Math.max(PANEL_TOP_LIMIT, pool2Bottom + 8);
  const bottomLimit = Math.min(g.H - PANEL_BOTTOM_GAP, pool0Top - 8);
  const panelH = Math.max(72, Math.min(PANEL_H, 2 * Math.min(cy - topLimit, bottomLimit - cy)));
  const x = cx - PANEL_W / 2;
  const y = cy - panelH / 2;
  ctx.save();
  ctx.fillStyle = PANEL_BG;
  roundRect(ctx, x, y, PANEL_W, panelH, 10);
  ctx.fill();
  ctx.strokeStyle = THEME.tableEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, PANEL_W, panelH, 10);
  ctx.stroke();
  ctx.translate(x, y);
  ctx.scale(Math.min(1, panelH / PANEL_H), Math.min(1, panelH / PANEL_H));
  const remaining = Math.max(0, ((_c = state == null ? void 0 : state.wallEnd) != null ? _c : 0) - ((_d = state == null ? void 0 : state.wallIndex) != null ? _d : 0));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = THEME.gold;
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`\u4F59 ${remaining} \u5F20`, PANEL_W / 2, 30);
  drawWallThumb(ctx, remaining, PANEL_W / 2, 52);
  ctx.fillStyle = TEXT;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(`${windLabel(state == null ? void 0 : state.roundWind)}\u98CE \u7B2C${(_e = state == null ? void 0 : state.roundNumber) != null ? _e : 1}\u5C40`, PANEL_W / 2, 92);
  const chipW = (PANEL_W - 24 - 8) / 2;
  const chipH = 24;
  const turn = typeof (state == null ? void 0 : state.turn) === "number" ? state.turn : -1;
  for (let seat = 0; seat < 4; seat++) {
    const p = players[seat];
    if (!p) continue;
    const chipX = 12 + seat % 2 * (chipW + 8);
    const chipY = 106 + Math.floor(seat / 2) * (chipH + 4);
    const isTurn = seat === turn;
    ctx.save();
    if (isTurn) {
      ctx.shadowColor = THEME.gold;
      ctx.shadowBlur = 8;
    }
    ctx.fillStyle = isTurn ? "rgba(240, 192, 64, 0.18)" : "rgba(255, 255, 255, 0.06)";
    roundRect(ctx, chipX, chipY, chipW, chipH, 5);
    ctx.fill();
    ctx.strokeStyle = isTurn ? THEME.gold : "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = isTurn ? 2 : 1;
    roundRect(ctx, chipX, chipY, chipW, chipH, 5);
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = "left";
    ctx.fillStyle = isTurn ? THEME.gold : TEXT;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(
      `${p.isDealer ? "\u5E84" : ""}${nameOf(p, seat)} ${scoreOf(p)}`,
      chipX + 8,
      chipY + chipH / 2 + 1
    );
    const disc = tilesOf(p == null ? void 0 : p.discarded).length;
    ctx.textAlign = "right";
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = "rgba(247, 242, 226, 0.85)";
    ctx.fillText(`\u624B${remainingTiles(p)} \u6253${disc}`, chipX + chipW - 8, chipY + chipH / 2 + 1);
  }
  const countChipH = 22;
  const countGap = 6;
  const countChipW = (PANEL_W - 24 - countGap * 3) / 4;
  for (let i = 0; i < 4; i++) {
    const seat = (humanSeat + i) % 4;
    const n = remainingTiles(players[seat]);
    const chipX = 12 + i * (countChipW + countGap);
    const chipY = 166;
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    roundRect(ctx, chipX, chipY, countChipW, countChipH, 5);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 1;
    roundRect(ctx, chipX, chipY, countChipW, countChipH, 5);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = n < 13 ? THEME.gold : TEXT;
    ctx.fillText(`${SEAT_LABELS[i]} ${n} \u5F20`, chipX + countChipW / 2, chipY + countChipH / 2 + 1);
  }
  ctx.restore();
}
function drawWallThumb(ctx, remaining, cx, topY) {
  const tw = TILE_W * WALL_TILE_SCALE;
  const th = TILE_H * WALL_TILE_SCALE;
  const gap = 1;
  const shown = Math.min(remaining, WALL_PER_ROW * WALL_MAX_ROWS);
  if (shown <= 0) return;
  const rows = Math.ceil(shown / WALL_PER_ROW);
  const rowWidth = WALL_PER_ROW * tw + (WALL_PER_ROW - 1) * gap;
  const startX = cx - rowWidth / 2;
  for (let i = 0; i < shown; i++) {
    const row = Math.floor(i / WALL_PER_ROW);
    const k = i % WALL_PER_ROW;
    const x = startX + k * (tw + gap);
    const y = topY + row * (th + gap);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(WALL_TILE_SCALE, WALL_TILE_SCALE);
    ctx.fillStyle = THEME.tileBack;
    ctx.fillRect(0, 0, TILE_W, TILE_H);
    ctx.strokeStyle = "rgba(201, 162, 39, 0.85)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, TILE_W - 2, TILE_H - 2);
    ctx.restore();
  }
}
function drawScoreList(ctx, players, x, bottomY) {
  const rows = Math.min(4, players.length);
  if (rows <= 0) return;
  const lineH = 22;
  const boxW = 150;
  const top = bottomY - rows * lineH;
  ctx.save();
  ctx.fillStyle = "rgba(4, 16, 13, 0.6)";
  roundRect(ctx, x - 8, top - 8, boxW, rows * lineH + 16, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(201, 162, 39, 0.5)";
  ctx.lineWidth = 1;
  roundRect(ctx, x - 8, top - 8, boxW, rows * lineH + 16, 8);
  ctx.stroke();
  ctx.textBaseline = "middle";
  ctx.font = `bold 14px ${FONT}`;
  for (let i = 0; i < rows; i++) {
    const p = players[i];
    const ty = top + i * lineH + lineH / 2;
    const score = scoreOf(p);
    ctx.textAlign = "left";
    ctx.fillStyle = TEXT;
    ctx.fillText(`${(p == null ? void 0 : p.isDealer) ? "\u5E84" : ""}${nameOf(p, i)}`, x, ty);
    ctx.textAlign = "right";
    ctx.fillStyle = scoreColor(score);
    ctx.fillText(String(score), x + boxW - 24, ty);
  }
  ctx.restore();
}
function drawMessage(ctx, message, cx, cy) {
  if (!message) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold 16px ${FONT}`;
  ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
  ctx.shadowBlur = 4;
  ctx.fillStyle = THEME.gold;
  ctx.fillText(message, cx, cy);
  ctx.restore();
}
function strokeHighlight(ctx, slot) {
  const w = slot.rotated === 90 ? TILE_H : TILE_W;
  const h = slot.rotated === 90 ? TILE_W : TILE_H;
  ctx.save();
  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 3;
  ctx.shadowColor = THEME.gold;
  ctx.shadowBlur = 10;
  roundRect(ctx, slot.cx - w / 2 - 2, slot.cy - h / 2 - 2, w + 4, h + 4, 6);
  ctx.stroke();
  ctx.restore();
}
function drawTable(ctx, canvasW, canvasH, state, ui) {
  var _a, _b, _c, _d;
  const cw = Math.max(1, canvasW);
  const ch = Math.max(1, canvasH);
  drawTableBackground(ctx, cw, ch);
  const scale = cw / BASE_W;
  const g = makeGeom(BASE_W, Math.max(1, ch / scale));
  const players = Array.isArray(state == null ? void 0 : state.players) ? state.players : [];
  const humanSeat = typeof (ui == null ? void 0 : ui.humanSeat) === "number" ? ui.humanSeat : 0;
  const selected = (_a = ui == null ? void 0 : ui.selectedTile) != null ? _a : null;
  const lastDiscard = (_b = ui == null ? void 0 : ui.lastDiscard) != null ? _b : null;
  const message = typeof (ui == null ? void 0 : ui.message) === "string" ? ui.message : "";
  ctx.save();
  ctx.scale(scale, scale);
  const poolSlots = [];
  for (let seat = 0; seat < 4; seat++) {
    const p = players[seat];
    const hand = tilesOf(p == null ? void 0 : p.hand);
    const faceUp = seat === humanSeat;
    const rest = remainingTiles(p);
    if (seat === 0) {
      const startX = handRowStartX(g.W, hand.length);
      if (!(ui == null ? void 0 : ui.skipHumanHand)) {
        drawMelds(ctx, p == null ? void 0 : p.melds, startX, g.meldY);
        drawHandRow(ctx, hand, faceUp, selected, startX, g.handY);
      }
      if (hand.length > 0) {
        const endX = Math.max(
          handRowEndX(g.W, hand.length),
          humanHandEndX(g.W, hand.length, handTsGap(cw))
        );
        drawCountTag(ctx, endX + 12, g.handY + TILE_H / 2, rest, "left");
      }
    } else if (seat === 2) {
      drawHandRow(ctx, hand, faceUp, null, handRowStartX(g.W, hand.length), g.topHandY);
      if (hand.length > 0) {
        drawCountTag(ctx, handRowEndX(g.W, hand.length) + 12, g.topHandY + TILE_H / 2, rest, "left");
      }
    } else if (seat === 1) {
      drawHandColumn(ctx, hand, faceUp, null, g.rightHandCx, g.H);
      if (hand.length > 0) {
        drawVerticalCountTag(ctx, g.rightHandCx, handColumnTopY(g.H, hand.length) - 6, rest);
      }
    } else {
      drawHandColumn(ctx, hand, faceUp, null, g.leftHandCx, g.H);
      if (hand.length > 0) {
        drawVerticalCountTag(ctx, g.leftHandCx, handColumnTopY(g.H, hand.length) - 6, rest);
      }
    }
    poolSlots[seat] = drawPool(ctx, g, seat, tilesOf(p == null ? void 0 : p.discarded));
  }
  drawCenterPanel(ctx, state, players, g, humanSeat);
  drawScoreList(ctx, players, 24, g.H - 20);
  drawMessage(ctx, message, g.W / 2, g.H - 20);
  if (lastDiscard) {
    const pool = tilesOf((_c = players[lastDiscard.from]) == null ? void 0 : _c.discarded);
    const idx = pool.lastIndexOf(lastDiscard.tile);
    const slot = (_d = poolSlots[lastDiscard.from]) == null ? void 0 : _d[idx];
    if (slot) strokeHighlight(ctx, slot);
  }
  ctx.restore();
}

// src/render/hand.ts
var BASE_W2 = 1280;
var HAND_GAP2 = 3;
var SELECT_LIFT = 8;
var TILE_BUILTIN_LIFT = 6;
var HAND_BOTTOM2 = 40;
var MARGIN2 = 14;
var SIDE_HAND_GAP = TILE_W - 2;
var MELD_SCALE3 = 0.62;
var DISCARD_SCALE = 0.55;
var MELD_SPACING2 = 8;
var DRAWN_GAP = TILE_W * 1.5;
var DRAWN_SCALE = 1.15;
var TILE_MELD_GAP = 2;
var TILE_MELD_SCALE = 0.8;
var KNOCK_ANIM_MS = 520;
var STAND_TILT = 0.2;
var STAND_LIFT = 18;
function finite(v) {
  return typeof v === "number" && Number.isFinite(v);
}
function num(v, fallback) {
  return finite(v) ? v : fallback;
}
function tilesOf2(v) {
  return Array.isArray(v) ? v : [];
}
function playerOf(state, seat) {
  const players = Array.isArray(state == null ? void 0 : state.players) ? state.players : [];
  return players[seat];
}
function clampSeat(seat) {
  const s = Math.trunc(num(seat, 0));
  if (s < 0 || s > 3) return 0;
  return s;
}
function knockAnimProgress(knockAt, now) {
  if (!finite(knockAt)) return 1;
  const cur = finite(now) ? now : Date.now();
  const elapsed = cur - knockAt;
  const t = Math.min(1, Math.max(0, elapsed / KNOCK_ANIM_MS));
  return 1 - (1 - t) ** 3;
}
function knockAnimActive(state, humanSeat, now) {
  const player = playerOf(state, humanSeat);
  if (!player || player.knocked !== true) return false;
  const knockAt = player.knockAt;
  if (!finite(knockAt)) return false;
  const cur = finite(now) ? now : Date.now();
  return cur - knockAt < KNOCK_ANIM_MS;
}
var cssSizeOverride = null;
function setCanvasCssSizeOverride(w, h) {
  cssSizeOverride = w > 0 && h > 0 ? { w, h } : null;
}
function getCanvas(ctx) {
  const c = ctx.canvas;
  return c != null ? c : null;
}
function canvasCssSize(canvas, fallbackW = BASE_W2, fallbackH = 800) {
  if (cssSizeOverride) return { w: cssSizeOverride.w, h: cssSizeOverride.h };
  if (!canvas) return { w: fallbackW, h: fallbackH };
  try {
    const rect = typeof canvas.getBoundingClientRect === "function" ? canvas.getBoundingClientRect() : null;
    const w = rect && rect.width > 0 ? rect.width : num(canvas.clientWidth, 0);
    const h = rect && rect.height > 0 ? rect.height : num(canvas.clientHeight, 0);
    if (w > 0 && h > 0) return { w, h };
    const cw = num(canvas.width, 0);
    const ch = num(canvas.height, 0);
    if (cw > 0 && ch > 0) return { w: cw, h: ch };
  } catch (e) {
  }
  return { w: fallbackW, h: fallbackH };
}
function splitHand(hand, drawnTile) {
  const tiles = Array.isArray(hand) ? hand : [];
  if (!drawnTile) return { count: tiles.length, drawnIndex: -1 };
  const drawnIndex = tiles.indexOf(drawnTile);
  if (drawnIndex < 0) return { count: tiles.length, drawnIndex: -1 };
  return { count: tiles.length - 1, drawnIndex };
}
function displayHandCount(hand, drawnTile) {
  return splitHand(hand, drawnTile).count;
}
function handMetrics(ui, count, canvasW, canvasH, hand) {
  const scale = canvasW > 0 ? canvasW / BASE_W2 : 1;
  const tileW = num(ui == null ? void 0 : ui.handTileW, 0) > 0 ? num(ui.handTileW, TILE_W * scale) : TILE_W * scale;
  const tileH = num(ui == null ? void 0 : ui.handTileH, 0) > 0 ? num(ui.handTileH, TILE_H * scale) : TILE_H * scale;
  const gap = num(ui == null ? void 0 : ui.gap, HAND_GAP2);
  const n = Math.max(0, Math.trunc(num(count, 0)));
  const total = n > 0 ? n * tileW + (n - 1) * gap : 0;
  const hasDrawn = splitHand(hand != null ? hand : [], ui == null ? void 0 : ui.drawnTile).drawnIndex >= 0;
  const extra = hasDrawn ? DRAWN_GAP * scale + TILE_W * DRAWN_SCALE : 0;
  const startX = finite(ui == null ? void 0 : ui.originX) ? ui.originX : (canvasW - total - extra) / 2;
  const rowY = finite(ui == null ? void 0 : ui.originY) ? ui.originY : canvasH - tileH - HAND_BOTTOM2 * scale;
  return { tileW, tileH, gap, scale, startX, rowY, count: n };
}
function layoutHand(ui, count, canvasW, canvasH, hand) {
  const tiles = Array.isArray(hand) ? hand : [];
  const split = splitHand(tiles, ui == null ? void 0 : ui.drawnTile);
  const n = tiles.length > 0 ? split.count : Math.max(0, Math.trunc(num(count, 0)));
  const m = handMetrics(ui, n, canvasW, canvasH, tiles);
  const rects = [];
  const selected = num(ui == null ? void 0 : ui.selectedIndex, -1);
  let hi = 0;
  for (let slot = 0; slot < n; slot++) {
    let handIndex = slot;
    if (tiles.length > 0) {
      while (hi < tiles.length && hi === split.drawnIndex) hi++;
      if (hi >= tiles.length) break;
      handIndex = hi;
      hi++;
    }
    const lift = selected === handIndex ? SELECT_LIFT : 0;
    rects.push({
      index: slot,
      handIndex,
      x: m.startX + slot * (m.tileW + m.gap),
      y: m.rowY - lift,
      w: m.tileW,
      h: m.tileH,
      lift
    });
  }
  if (split.drawnIndex >= 0) {
    const dw = TILE_W * DRAWN_SCALE;
    const dh = TILE_H * DRAWN_SCALE;
    const lift = selected === split.drawnIndex ? SELECT_LIFT : 0;
    const rowRight = n > 0 ? m.startX + (n - 1) * (m.tileW + m.gap) + TILE_W : m.startX;
    rects.push({
      index: n,
      handIndex: split.drawnIndex,
      x: rowRight + DRAWN_GAP * m.scale,
      y: m.rowY - lift - (dh - TILE_H) / 2,
      w: dw,
      h: dh,
      lift,
      drawn: true
    });
  }
  return rects;
}
function roundRectPath2(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
function drawDrawnTile(ctx, tile, rect, dimmed) {
  ctx.save();
  ctx.translate(rect.x, rect.y);
  ctx.scale(DRAWN_SCALE, DRAWN_SCALE);
  drawTile2(ctx, tile, 0, 0, { dimmed });
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 2;
  ctx.shadowColor = THEME.gold;
  ctx.shadowBlur = 8;
  roundRectPath2(ctx, rect.x - 1.5, rect.y - 1.5, rect.w + 3, rect.h + 3, 5);
  ctx.stroke();
  ctx.restore();
}
function drawLockBadge(ctx, x, y, w) {
  const s = Math.max(6, w * 0.24);
  const cx = x + w - s * 0.85;
  const cy = y + s * 0.95;
  ctx.save();
  ctx.strokeStyle = THEME.gold;
  ctx.fillStyle = THEME.gold;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.18, s * 0.26, Math.PI, 0);
  ctx.stroke();
  ctx.fillRect(cx - s * 0.3, cy - s * 0.12, s * 0.6, s * 0.46);
  ctx.restore();
}
function drawOpponentHands(ctx, state, humanSeat, scale, canvasH) {
  var _a;
  const baseH = canvasH / (scale > 0 ? scale : 1);
  ctx.save();
  ctx.scale(scale, scale);
  for (const seat of [1, 2, 3]) {
    if (seat === humanSeat) continue;
    const hand = tilesOf2((_a = playerOf(state, seat)) == null ? void 0 : _a.hand);
    if (hand.length === 0) continue;
    if (seat === 2) {
      const total = (hand.length - 1) * SIDE_HAND_GAP + TILE_W;
      const startX = (BASE_W2 - total) / 2;
      for (let i = 0; i < hand.length; i++) {
        drawTile2(ctx, hand[i], startX + i * SIDE_HAND_GAP, MARGIN2, { faceDown: true });
      }
    } else {
      const cx = seat === 1 ? BASE_W2 - MARGIN2 - TILE_H / 2 : MARGIN2 + TILE_H / 2;
      const total = (hand.length - 1) * SIDE_HAND_GAP + TILE_W;
      const firstCy = (baseH - total) / 2 + TILE_W / 2;
      for (let i = 0; i < hand.length; i++) {
        drawTile2(ctx, hand[i], cx - TILE_W / 2, firstCy + i * SIDE_HAND_GAP - TILE_H / 2, {
          faceDown: true,
          rotated: 90
        });
      }
    }
  }
  ctx.restore();
}
function meldTileCount(meld) {
  if (!meld) return 0;
  if (meld.concealed) return 1;
  return tilesOf2(meld.tiles).length;
}
function drawMelds2(ctx, state, ui) {
  var _a, _b, _c, _d;
  const humanSeat = clampSeat((_a = ui == null ? void 0 : ui.humanSeat) != null ? _a : 0);
  const melds = (_b = playerOf(state, humanSeat)) == null ? void 0 : _b.melds;
  if (!Array.isArray(melds) || melds.length === 0) return;
  const { w: cw, h: ch } = canvasCssSize(getCanvas(ctx));
  const hand = tilesOf2((_c = playerOf(state, humanSeat)) == null ? void 0 : _c.hand);
  const m = handMetrics(ui, displayHandCount(hand, ui == null ? void 0 : ui.drawnTile), cw, ch, hand);
  const f2 = MELD_SCALE3 * (m.tileW / TILE_W);
  const unit = (TILE_W * TILE_MELD_SCALE + TILE_MELD_GAP) * f2;
  const spacing = MELD_SPACING2 * f2;
  const blockH = TILE_H * TILE_MELD_SCALE * f2;
  const counts = [];
  let total = 0;
  for (const meld of melds) {
    const n = meldTileCount(meld);
    counts.push(n);
    if (n <= 0) continue;
    total += n * unit + spacing;
  }
  total -= spacing;
  if (total <= 0) return;
  const handRight = m.startX + (m.count > 0 ? m.count * m.tileW + (m.count - 1) * m.gap : 0);
  const bottomY = m.rowY - 10;
  let x = handRight - total;
  for (let i = 0; i < melds.length; i++) {
    const n = counts[i];
    if (n <= 0) continue;
    const meld = melds[i];
    ctx.save();
    ctx.translate(x, bottomY - blockH);
    ctx.scale(f2, f2);
    drawMeld(
      ctx,
      { type: (_d = meld.type) != null ? _d : "pon", tiles: tilesOf2(meld.tiles), concealed: meld.concealed },
      0,
      0,
      0
    );
    ctx.restore();
    x += n * unit + spacing;
  }
}
function drawDiscards(ctx, state, ui) {
  var _a, _b, _c;
  const humanSeat = clampSeat((_a = ui == null ? void 0 : ui.humanSeat) != null ? _a : 0);
  const discarded = tilesOf2((_b = playerOf(state, humanSeat)) == null ? void 0 : _b.discarded);
  if (discarded.length === 0) return;
  const { w: cw, h: ch } = canvasCssSize(getCanvas(ctx));
  const hand = tilesOf2((_c = playerOf(state, humanSeat)) == null ? void 0 : _c.hand);
  const m = handMetrics(ui, displayHandCount(hand, ui == null ? void 0 : ui.drawnTile), cw, ch, hand);
  const f2 = DISCARD_SCALE * (m.tileW / TILE_W);
  const unit = (TILE_W + 2) * f2;
  const tileH = TILE_H * f2;
  const meldBlockH = TILE_H * TILE_MELD_SCALE * (MELD_SCALE3 * (m.tileW / TILE_W));
  const topY = m.rowY - 10 - meldBlockH - 12 - tileH;
  const maxWidth = Math.max(0, cw * 0.6);
  const maxCount = Math.max(1, Math.floor((maxWidth + 2 * f2) / unit));
  const shown = discarded.slice(Math.max(0, discarded.length - maxCount));
  let x = m.startX;
  for (const tile of shown) {
    ctx.save();
    ctx.translate(x, topY);
    ctx.scale(f2, f2);
    drawTile2(ctx, tile, 0, 0, { dimmed: true });
    ctx.restore();
    x += unit;
  }
}
function drawHand(ctx, state, ui) {
  var _a;
  if (!ctx) return;
  const players = Array.isArray(state == null ? void 0 : state.players) ? state.players : [];
  if (players.length === 0) return;
  const humanSeat = clampSeat((_a = ui == null ? void 0 : ui.humanSeat) != null ? _a : 0);
  const player = playerOf(state, humanSeat);
  const hand = tilesOf2(player == null ? void 0 : player.hand);
  const { w: cw, h: ch } = canvasCssSize(getCanvas(ctx));
  const count = displayHandCount(hand, ui == null ? void 0 : ui.drawnTile);
  const m = handMetrics(ui, count, cw, ch, hand);
  const rects = layoutHand(ui, count, cw, ch, hand);
  ctx.save();
  try {
    if ((ui == null ? void 0 : ui.showOpponentHands) !== false) {
      drawOpponentHands(ctx, state, humanSeat, m.scale, ch);
    }
    if ((ui == null ? void 0 : ui.showMelds) !== false) {
      drawMelds2(ctx, state, ui);
    }
    if ((ui == null ? void 0 : ui.showOwnDiscards) !== false) {
      drawDiscards(ctx, state, ui);
    }
    const knocked = !!(player == null ? void 0 : player.knocked);
    const locked = new Set(tilesOf2(player == null ? void 0 : player.lockedTiles));
    const standing = player == null ? void 0 : player.knockStandingTile;
    const standingHandIndex = standing ? hand.indexOf(standing) : -1;
    for (const rect of rects) {
      if (rect.drawn) continue;
      if (standingHandIndex >= 0 && rect.handIndex === standingHandIndex) continue;
      const tile = hand[rect.handIndex];
      if (tile === void 0) continue;
      const selected = rect.lift > 0;
      const drawY = rect.y + (selected ? TILE_BUILTIN_LIFT : 0);
      const isLocked2 = knocked && locked.has(tile);
      drawTile2(ctx, tile, rect.x, drawY, {
        selected,
        dimmed: knocked && !isLocked2
      });
      if (isLocked2) drawLockBadge(ctx, rect.x, rect.y, rect.w);
    }
    for (const rect of rects) {
      if (!rect.drawn) continue;
      const tile = hand[rect.handIndex];
      if (tile === void 0) continue;
      const isLocked2 = knocked && locked.has(tile);
      drawDrawnTile(ctx, tile, rect, knocked && !isLocked2);
      if (isLocked2) drawLockBadge(ctx, rect.x, rect.y, rect.w);
    }
    if (standingHandIndex >= 0) {
      const rect = rects.find((r) => !r.drawn && r.handIndex === standingHandIndex);
      const tile = hand[standingHandIndex];
      if (rect && tile !== void 0) {
        const progress = knockAnimProgress(player == null ? void 0 : player.knockAt);
        const isLocked2 = knocked && locked.has(tile);
        ctx.save();
        ctx.translate(rect.x + rect.w / 2, rect.y + rect.h - STAND_LIFT * progress);
        ctx.rotate(-STAND_TILT * progress);
        ctx.translate(-rect.w / 2, -rect.h);
        drawTile2(ctx, tile, 0, 0, { selected: false, dimmed: false });
        ctx.save();
        ctx.strokeStyle = THEME.gold;
        ctx.shadowColor = THEME.gold;
        ctx.shadowBlur = 4 + 10 * progress;
        ctx.lineWidth = 2;
        roundRectPath2(ctx, -1.5, -1.5, TILE_W + 3, TILE_H + 3, 5);
        ctx.stroke();
        ctx.restore();
        if (isLocked2) drawLockBadge(ctx, 0, 0, TILE_W);
        ctx.restore();
      }
    }
  } finally {
    ctx.restore();
  }
}
