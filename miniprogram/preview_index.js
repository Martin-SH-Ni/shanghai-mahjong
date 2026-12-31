(function(){
/**
 * 上海敲麻 微信小程序版 —— 主页面
 *
 * 设计：
 * - 牌桌 + 手牌全部用 Canvas 2D 绘制（复用浏览器版 src/render 下的 drawTable / drawHand）
 * - 引擎、规则、AI 全部来自 libs/engine.js（esbuild 打包的浏览器版源码，零改动复用）
 * - 操作条（吃碰杠胡敲过）、提示条、结算面板用 WXML 覆盖层（比 Canvas 上画按钮好点）
 *
 * 坐标体系：引擎和渲染层都按 BASE_W=1280 x BASE_H=800 的逻辑坐标画。
 * 屏幕高度不够时用 scale 统一缩放，逻辑坐标系始终保持 1280x800 比例。
 */
const E = require('../../libs/engine.js');

const HUMAN = 0;
const SEAT_NAMES = ['你', '下家', '对家', '上家'];
const WIND_NAMES = ['东', '南', '西', '北'];
const AI_DELAY = 350;
const MAX_STEPS = 400;
/** 逻辑画布尺寸（与渲染层 BASE_W / 渲染基准一致） */
const BASE_W = 1280;
const BASE_H = 800;

function comboText(combo) {
  if (!Array.isArray(combo) || combo.length === 0) return '';
  const suit = E.suitOf(combo[0]);
  if (suit === 'z') return combo.map(function (t) { return E.tileLabel(t); }).join('');
  return combo.map(function (t) { return String(E.rankOf(t)); }).join('') + E.SUIT_LABEL[suit];
}

Page({
  data: {
    // 操作条（吃碰杠胡敲过）—— 空数组则不显示
    options: [],
    hint: '',
    // 结算面板
    result: null,
    // 顶部状态
    turnName: '',
    roundText: '',
    wallLeft: 0,
    wind: '东',
    // 各家
    seats: [],
    // canvas 逻辑尺寸
    canvasW: BASE_W,
    canvasH: BASE_H,
    // HUD 覆盖层缩放（固定 1280x800 设计尺寸）
    scale: 1,
    offX: 0,
    offY: 0,
  },

  onReady: function () {
    this.boot();
  },

  onUnload: function () {
    this.cleanup();
  },

  onHide: function () {
    this.clearTimer();
  },

  onShow: function () {
    if (this._game && !this._roundOver && this._aiTimer === null) {
      this.scheduleNext();
    }
  },

  // ───────────────────────── 启动 ─────────────────────────

  boot: function () {
    var self = this;
    var info = wx.getSystemInfoSync();
    var sysW = info.windowWidth;
    var sysH = info.windowHeight;

    // 与浏览器版一致：始终维持 1280x800(1.6) 比例 —— 画布整屏，内容按 1.6 比例居中（两侧/上下留黑边）
    var k = Math.min(sysW / BASE_W, sysH / BASE_H);
    var fitW = Math.round(BASE_W * k);
    var fitH = Math.round(BASE_H * k);
    var offX = Math.round((sysW - fitW) / 2);
    var offY = Math.round((sysH - fitH) / 2);

    var query = wx.createSelectorQuery().in(this);
    query.select('#game').fields({ node: true, size: true }).exec(function (res) {
      if (!res || !res[0] || !res[0].node) {
        console.error('canvas not found');
        return;
      }
      var canvas = res[0].node;
      var dpr = info.pixelRatio || 1;

      // 元素尺寸由 wxss 的 100vw/100vh 决定（横屏下=屏幕尺寸），这里按实际元素尺寸建 backing store
      var nodeW = (res[0].width > 0) ? res[0].width : sysW;
      var nodeH = (res[0].height > 0) ? res[0].height : sysH;
      canvas.width = Math.round(nodeW * dpr);
      canvas.height = Math.round(nodeH * dpr);

      var ctx = canvas.getContext('2d');
      // 把「内容区 CSS 尺寸」注入渲染层：渲染按 1280x800 比例，坐标原点在内容区左上角
      E.setCanvasCssSizeOverride(fitW, fitH);

      self._canvas = canvas;
      self._ctx = ctx;
      self._viewW = nodeW;   // 画布元素 CSS 宽
      self._viewH = nodeH;   // 画布元素 CSS 高
      self._cssW = fitW;     // 内容区宽（渲染用）
      self._cssH = fitH;     // 内容区高（渲染用）
      self._offX = offX;
      self._offY = offY;
      self._dpr = dpr;
      self._scale = k;
      self.setData({ canvasW: fitW, canvasH: fitH, scale: k, offX: offX, offY: offY });

      self.initGame();
    });
  },

  initGame: function () {
    var self = this;
    var game = new E.Game(E.DEFAULT_RULES);
    this._game = game;
    this._roundOver = false;
    this._pendingResult = null;
    this._aiTimer = null;
    this._steps = 0;
    this._stall = 0;
    this._unknownPhase = 0;
    this._eventCursor = 0;
    this._hint = '';
    this._lastDiscard = null;
    this._lastFan = [0, 0, 0, 0];
    this._trackedPending = null;
    this._declined = {};
    this._options = [];
    this._handUi = {
      selectedIndex: null,
      handTileW: 0,
      handTileH: 0,
      humanSeat: HUMAN,
      drawnTile: undefined,
      showOpponentHands: false,
      showMelds: true,
      showOwnDiscards: false,
    };

    game.on(function (st) {
      self.syncDrawnTile(st);
      self.updateViews();
      self.scheduleRender();
      self.scheduleNext();
    });

    game.state.dealer = 1; // 首局庄家放下家
    game.start();
    this.setHint('牌局开始');
    this.updateViews();
    this.renderNow();
  },

  cleanup: function () {
    this.clearTimer();
    this._game = null;
    this._canvas = null;
  },

  // ───────────────────────── 渲染 ─────────────────────────

  syncDrawnTile: function (st) {
    var hand = st.players[HUMAN].hand || [];
    var drawn = st.players[HUMAN].drawnTile;
    this._handUi.drawnTile = (drawn !== undefined && hand.indexOf(drawn) >= 0) ? drawn : undefined;
  },

  scheduleRender: function () {
    var self = this;
    if (this._rafPending) return;
    this._rafPending = true;
    // 小程序 canvas 节点自带 requestAnimationFrame；浏览器/预览环境退回到 window.requestAnimationFrame
    var raf = (this._canvas && typeof this._canvas.requestAnimationFrame === 'function')
      ? this._canvas.requestAnimationFrame.bind(this._canvas)
      : (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : function (fn) { setTimeout(fn, 16); });
    raf(function () {
      self._rafPending = false;
      self.renderNow();
    });
  },

  renderNow: function () {
    var st = this._game.state;
    var ui = this._handUi;
    var ctx = this._ctx;
    var cssW = this._cssW;
    var cssH = this._cssH;
    var sel = ui.selectedIndex;
    var me = st.players[HUMAN];
    var selectedTile = (sel !== null && me) ? me.hand[sel] : null;

    // 整块画布清底（用元素尺寸），内容在世界坐标里平移 offX/offY
    ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    ctx.clearRect(0, 0, this._viewW, this._viewH);
    ctx.setTransform(this._dpr, 0, 0, this._dpr, this._offX * this._dpr, this._offY * this._dpr);

    // 牌桌底图（按屏幕尺寸自适应缩放）
    E.drawTable(ctx, cssW, cssH, st, {
      humanSeat: HUMAN,
      selectedTile: selectedTile,
      lastDiscard: this._lastDiscard,
      message: '',
      skipHumanHand: true,
    });
    // 本家手牌（含摸牌单列 + 敲牌立牌动画）
    E.drawHand(ctx, st, ui);

    if (E.knockAnimActive(st, HUMAN)) this.scheduleRender();
  },

  // ───────────────────────── 视图（WXML） ─────────────────────────

  updateViews: function () {
    var st = this._game.state;
    var seats = [];
    for (var i = 0; i < 4; i++) {
      seats.push({
        name: SEAT_NAMES[i],
        score: st.players[i].score,
        fan: this._lastFan[i],
        handCount: st.players[i].hand.length,
        isTurn: st.turn === i,
      });
    }
    this.setData({
      options: this._options.map(function (o) { return { label: o.label, kind: o.kind }; }),
      hint: this._hint,
      turnName: SEAT_NAMES[st.turn] || '—',
      roundText: '第 ' + st.roundNumber + ' 局',
      wallLeft: Math.max(0, st.wallEnd - st.wallIndex),
      wind: WIND_NAMES[((st.roundWind % 4) + 4) % 4] || '东',
      seats: seats,
    });
  },

  setHint: function (text) {
    this._hint = text;
  },

  showOptions: function (list) {
    this._options = list;
    this.updateViews();
  },

  hideOptions: function () {
    this._options = [];
    this.updateViews();
  },

  // ───────────────────────── 人类输入 ─────────────────────────

  onCanvasTap: function (e) {
    if (!this._game || this._roundOver) return;
    var touch = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    if (!touch) return;
    var st = this._game.state;
    if (st.phase !== 'discard' || st.turn !== HUMAN) {
      this.setHint('还没轮到你出牌');
      this.updateViews();
      return;
    }
    // 命中测试：复用 layoutHand 的几何（与绘制同源）
    var hand = st.players[HUMAN].hand || [];
    var rects = E.layoutHand(this._handUi, hand.length, this._cssW, this._cssH, hand);
    var x = touch.x - this._offX;
    var y = touch.y - this._offY;
    var hit = -1;
    for (var i = rects.length - 1; i >= 0; i--) {
      var r = rects[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        hit = r.handIndex;
        break;
      }
    }
    if (hit < 0) return;
    this.tapHand(hit);
  },

  tapHand: function (index) {
    var st = this._game.state;
    var tile = st.players[HUMAN].hand[index];
    if (tile === undefined) return;
    var ui = this._handUi;

    // 再点一次已选中的牌 = 打出
    if (ui.selectedIndex === index) {
      this.discard(index);
      return;
    }
    if (this._game.legalDiscards(HUMAN).indexOf(tile) < 0) {
      this.setHint('这张牌已锁定，不能打出');
      ui.selectedIndex = null;
      this.updateViews();
      this.scheduleRender();
      return;
    }
    ui.selectedIndex = index;
    this.setHint('已选中 ' + E.tileLabel(tile) + '，再点一次打出');
    this.updateViews();
    this.scheduleRender();
  },

  discard: function (index) {
    var st = this._game.state;
    var tile = st.players[HUMAN].hand[index];
    if (tile === undefined) return;
    if (st.phase !== 'discard' || st.turn !== HUMAN) return;
    if (this._game.legalDiscards(HUMAN).indexOf(tile) < 0) {
      this.setHint('这张牌已锁定，不能打出');
      this.updateViews();
      return;
    }
    this._handUi.selectedIndex = null;
    this.hideOptions();
    var res = this._game.perform(HUMAN, { type: 'discard', seat: HUMAN, tile: tile });
    if (res) this._pendingResult = res;
    this.setHint('');
    this.updateViews();
    this.scheduleRender();
  },

  onOptionTap: function (e) {
    var idx = Number(e.currentTarget.dataset.index);
    this.chooseOption(idx);
  },

  chooseOption: function (index) {
    var opt = this._options[index];
    if (!opt) return;
    var st = this._game.state;
    this.hideOptions();

    if (opt.action === null) {
      // 「不敲」或自己回合的「过」
      if (st.phase === 'draw' && st.turn === HUMAN) {
        this._game.drawFor(HUMAN);
        this.setHint('');
        this.updateViews();
        this.scheduleRender();
        this.showHumanTurn();
        return;
      }
      this.setHint('已放弃，请点一张手牌打出');
      this.updateViews();
      return;
    }

    if (st.phase === 'meldCall') this._declined[HUMAN] = true;
    var res = this._game.perform(HUMAN, opt.action);
    if (res) this._pendingResult = res;
    var isKnock = opt.action && opt.action.type === 'knock';
    this.setHint(isKnock ? '已敲牌！原 13 张已锁定，本回合摸到的牌才能打' : '');
    this.updateViews();
    this.scheduleRender();
  },

  onNextRound: function () {
    this.startNextRound();
  },

  // ───────────────────────── AI 推进 ─────────────────────────

  clearTimer: function () {
    if (this._aiTimer !== null) {
      clearTimeout(this._aiTimer);
      this._aiTimer = null;
    }
  },

  scheduleNext: function () {
    var self = this;
    if (this._aiTimer !== null || this._roundOver) return;
    this._aiTimer = setTimeout(function () {
      self._aiTimer = null;
      self.step();
    }, AI_DELAY);
  },

  signature: function () {
    var st = this._game.state;
    var hands = st.players.map(function (p) { return p.hand.length; }).join(',');
    var pools = st.players.map(function (p) { return p.discarded.length; }).join(',');
    return st.phase + '|' + st.turn + '|' + st.wallIndex + '|' + st.wallEnd + '|' + hands + '|' + pools + '|' + st.events.length;
  },

  step: function () {
    if (!this._game || this._roundOver) return;
    var st = this._game.state;

    if (st.phase === 'roundEnd' || st.phase === 'gameEnd') {
      this.finishRound(this._pendingResult);
      return;
    }

    var before = this.signature();

    // 1）有人打出牌 → 逐个询问是否有响应
    if (st.phase === 'meldCall' && st.pendingDiscard) {
      if (this._trackedPending !== st.pendingDiscard) {
        this._trackedPending = st.pendingDiscard;
        this._declined = {};
      }
      var from = st.pendingDiscard.from;
      for (var k = 1; k <= 3; k++) {
        var seat = (from + k) % 4;
        if (this._declined[seat]) continue;
        var calls = this._game.legalCalls(seat);
        if (calls.length === 0) { this._declined[seat] = true; continue; }
        if (seat === HUMAN) {
          var opts = this.humanCallOptions(calls);
          if (opts.length === 0) { this._declined[seat] = true; continue; }
          this.showOptions(opts);
          this.setHint('请选择：吃 / 碰 / 杠 / 胡 / 过');
          this.updateViews();
          this.scheduleRender();
          return;
        }
        if (this.aiRespond(seat, calls)) { this.afterStep(before); return; }
        this._declined[seat] = true;
      }
      this.advanceTurn(from);
      this.afterStep(before);
      return;
    }

    // 2）该摸牌了
    if (st.phase === 'draw') {
      if (st.turn === HUMAN) {
        var knockCalls = this._game.legalCalls(HUMAN);
        var knockAction = null;
        for (var q = 0; q < knockCalls.length; q++) {
          if (knockCalls[q].type === 'knock') { knockAction = knockCalls[q]; break; }
        }
        if (knockAction) {
          var hp = st.players[HUMAN];
          var waits = E.readyWaits(hp.hand, hp.melds.length);
          this.showOptions([
            { label: '敲', kind: 'knock', action: knockAction },
            { label: '不敲', kind: 'pass', action: null },
          ]);
          this.setHint('已听牌（' + waits.length + ' 张）！可以「敲」锁定手牌');
          this.updateViews();
          this.scheduleRender();
          return;
        }
      }
      this._game.drawFor(st.turn);
      this.afterStep(before);
      return;
    }

    // 3）该出牌了
    if (st.phase === 'discard') {
      if (st.turn === HUMAN) { this.showHumanTurn(); return; }
      this.aiDiscard(st.turn);
      this.afterStep(before);
      return;
    }

    // 4）未知阶段兜底
    this._unknownPhase += 1;
    if (this._unknownPhase >= 3) { this.forceEnd('对局阶段异常，本局中止'); return; }
    this.scheduleNext();
  },

  afterStep: function (before) {
    this._steps += 1;
    if (this._steps > MAX_STEPS) { this.forceEnd('步数超限，本局中止'); return; }
    if (this.signature() === before) {
      this._stall += 1;
      if (this._stall >= 3) { this.forceEnd('状态未推进，本局中止'); return; }
    } else {
      this._stall = 0;
    }
    this.scheduleNext();
  },

  advanceTurn: function (from) {
    var st = this._game.state;
    st.pendingDiscard = undefined;
    st.phase = 'draw';
    st.turn = (from + 1) % 4;
  },

  humanCallOptions: function (calls) {
    var out = [];
    var chiCount = 0;
    for (var i = 0; i < calls.length; i++) {
      var a = calls[i];
      if (a.type === 'chi') {
        chiCount += 1;
        out.push({ label: '吃' + chiCount + ' ' + comboText(a.combo), kind: 'chi', action: a });
      }
    }
    var pon = null, kan = null, ron = null, knock = null;
    for (var j = 0; j < calls.length; j++) {
      var b = calls[j];
      if (b.type === 'pon' && !pon) pon = b;
      if (b.type === 'shouminkan' && !kan) kan = b;
      if (b.type === 'ron' && !ron) ron = b;
      if (b.type === 'knock' && !knock) knock = b;
    }
    if (pon) out.push({ label: '碰', kind: 'pon', action: pon });
    if (kan) out.push({ label: '杠', kind: 'kan', action: kan });
    if (ron) out.push({ label: '胡', kind: 'hu', action: ron });
    if (knock) out.push({ label: '敲', kind: 'knock', action: knock });
    if (out.length > 0) out.push({ label: '过', kind: 'pass', action: { type: 'pass', seat: HUMAN } });
    return out;
  },

  humanSelfOptions: function () {
    var st = this._game.state;
    if (st.phase !== 'discard' || st.turn !== HUMAN) return [];
    var out = [];
    var selfActions = this._game.legalSelfActions(HUMAN);
    for (var i = 0; i < selfActions.length; i++) {
      var a = selfActions[i];
      if (a.type === 'zimo') out.push({ label: '自摸', kind: 'hu', action: a });
      else if (a.type === 'ankan' || a.type === 'bu') {
        var name = a.type === 'ankan' ? '暗杠' : '补杠';
        out.push({ label: a.tile ? name + ' ' + E.tileLabel(a.tile) : name, kind: 'kan', action: a });
      }
    }
    if (out.length > 0) out.push({ label: '过', kind: 'pass', action: null });
    return out;
  },

  showHumanTurn: function () {
    var st = this._game.state;
    var hp = st.players[HUMAN];
    var selfOpts = this.humanSelfOptions();
    if (selfOpts.length > 0) {
      this.showOptions(selfOpts);
      this.setHint('可以自摸 / 杠，或点一张手牌打出');
    } else {
      this.hideOptions();
      this.setHint('轮到你出牌：点一张手牌，再点一次打出');
    }
    if (hp && hp.knocked) {
      this.setHint(hp.knockDrawnTile !== undefined
        ? '你已敲牌：原 13 张已锁定，只能打出刚摸到的那张牌'
        : '你已敲牌：等待摸牌');
    }
    this.updateViews();
    this.syncDrawnTile(st);
    this.scheduleRender();
  },

  aiRespond: function (seat, calls) {
    var st = this._game.state;
    var ron = null;
    for (var i = 0; i < calls.length; i++) if (calls[i].type === 'ron') ron = calls[i];
    var pick = ron || E.chooseCall(st, seat, calls);
    if (!pick || pick.type === 'pass') return false;
    var res = this._game.perform(seat, pick);
    if (res) this._pendingResult = res;
    return true;
  },

  aiDiscard: function (seat) {
    var st = this._game.state;
    var selfActions = this._game.legalSelfActions(seat);
    var zimo = null, kan = null;
    for (var i = 0; i < selfActions.length; i++) {
      var a = selfActions[i];
      if (a.type === 'zimo' && !zimo) zimo = a;
      if ((a.type === 'ankan' || a.type === 'bu') && !kan) kan = a;
    }
    if (zimo) { var r1 = this._game.perform(seat, zimo); if (r1) this._pendingResult = r1; return; }
    if (kan) { var r2 = this._game.perform(seat, kan); if (r2) this._pendingResult = r2; return; }
    var choice = E.chooseDiscard(st, seat);
    var legal = this._game.legalDiscards(seat);
    var tile = legal.indexOf(choice.tile) >= 0 ? choice.tile : (legal[0] || st.players[seat].hand[0]);
    if (tile === undefined) return;
    var res = this._game.perform(seat, { type: 'discard', seat: seat, tile: tile });
    if (res) this._pendingResult = res;
  },

  // ───────────────────────── 结算 / 换局 ─────────────────────────

  finishRound: function (res) {
    if (this._roundOver) return;
    this._roundOver = true;
    this.hideOptions();
    this._handUi.selectedIndex = null;

    var st = this._game.state;
    var rows = [];
    var deltas = [0, 0, 0, 0];
    this._lastFan = [0, 0, 0, 0];

    if (res) {
      for (var i = 0; i < res.yakuNames.length; i++) {
        var key = res.yakuNames[i];
        rows.push({ name: E.YAKU_NAMES[key] || key, fan: st.rules.yakuFan[key] || 0 });
      }
      for (var j = 0; j < res.scores.entries.length; j++) {
        var e = res.scores.entries[j];
        if (e.seat >= 0 && e.seat < 4) deltas[e.seat] = e.delta;
      }
      for (var w = 0; w < res.winners.length; w++) {
        var seatIdx = res.winners[w];
        if (seatIdx >= 0 && seatIdx < 4) this._lastFan[seatIdx] = res.totalFan;
      }
      var who = SEAT_NAMES[res.winners[0]] || '玩家';
      this.setHint(who + (res.selfDraw ? '自摸' : '和牌') + '，' + res.totalFan + ' 番');
    } else if (st.exhaustive) {
      this.setHint('牌墙摸完，本局流局（荒庄），不计分，庄家连庄');
    } else {
      this.setHint('本局结束');
    }

    this.setData({
      result: {
        fan: res ? res.totalFan : 0,
        rows: rows,
        deltas: deltas,
        isDraw: !res && !!st.exhaustive,
      },
    });
    this.updateViews();
    this.scheduleRender();
  },

  forceEnd: function (reason) {
    var st = this._game.state;
    st.phase = 'roundEnd';
    this._pendingResult = null;
    this.setHint(reason);
    this.finishRound(null);
  },

  startNextRound: function () {
    var st = this._game.state;
    var repeat = st.dealerRepeat;
    var nextDealer = repeat ? st.dealer : (st.dealer + 1) % 4;
    if (!repeat && st.dealer === 3) st.roundWind = (st.roundWind + 1) % 4;
    st.dealer = nextDealer;
    st.roundNumber = st.roundNumber + 1;
    st.dealerRepeat = false;

    this._roundOver = false;
    this._pendingResult = null;
    this._steps = 0;
    this._stall = 0;
    this._unknownPhase = 0;
    this._eventCursor = 0;
    this._lastDiscard = null;
    this._trackedPending = null;
    this._declined = {};
    this._handUi.selectedIndex = null;
    this._lastFan = [0, 0, 0, 0];
    this.hideOptions();
    this.setHint('');
    this.setData({ result: null });

    this._game.start();
    this.updateViews();
    this.scheduleRender();
  },
});

})();
