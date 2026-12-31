/**
 * 可玩入口：组装引擎 + AI + 渲染 + 交互 + 音效。
 *
 * 职责划分：
 * - 引擎（src/game）只管规则与状态，本文件只管「什么时候让谁行动」。
 * - AI 座位由定时器驱动，每次只走一步（避免一帧内把整局打完，也避免死循环）。
 * - 人类（座位 0）点击手牌选中，再次点击同一张或按空格打出；吃/碰/杠/胡/敲走操作条。
 * - 渲染：Renderer 先画牌桌（table.ts），再叠加手牌区（hand.ts），
 *   手牌区几何与 ui/input.ts 的命中测试共用同一份数据。
 */
import { Game, type RoundResult } from './game/engine';
import type { Action, GameState } from './game/state';
import { chooseCall, chooseDiscard } from './ai/discard';
import { readyWaits } from './game/actions';
import { DEFAULT_RULES, YAKU_NAMES } from './rules/ruleset';
import { Renderer } from './render/index';
import { canvasCssSize, knockAnimActive, layoutHand, type HandUi } from './render/hand';
import { Hud, type HudOption, type HudResultRow } from './ui/hud';
import { InputController, type InputHandlers } from './ui/input';
import { Sound } from './audio/sound';
import { SettingsPanel, loadSettings, findPreset } from './ui/settings';
import { loadStats, saveStats, applyRound, statsSummary } from './ui/stats';
import { HelpPanel } from './ui/help';
import { SUIT_LABEL, rankOf, suitOf, tileLabel, type Tile } from './tiles/tiles';

/** 人类座位：下方本家 */
const HUMAN = 0;
/** 舞台基准尺寸（与渲染层 BASE_W / BASE_H 一致） */
const BASE_W = 1280;
const BASE_H = 800;
/** AI 每一步的思考间隔（毫秒） */
const AI_DELAY = 350;
/** 单局最大推进步数，超过即强制结束本局（防死循环） */
const MAX_STEPS = 400;
/** 座位显示名（座位 1 = 下家在右，2 = 对家在上，3 = 上家在左） */
const SEAT_NAMES = ['你', '下家', '对家', '上家'];
const WIND_NAMES = ['东', '南', '西', '北'];

/** 操作条上的一项 */
interface OptionEntry {
  /** 按钮文字 */
  label: string;
  /** 动作类别（用于按钮配色） */
  kind: string;
  /** 对应的引擎动作；null 表示「只关闭操作条」（自己回合的「过」） */
  action: Action | null;
}

/** 吃牌组合的紧凑写法，例如 234万 */
function comboText(combo: Tile[] | undefined): string {
  if (!Array.isArray(combo) || combo.length === 0) return '';
  const suit = suitOf(combo[0]);
  if (suit === 'z') return combo.map((t) => tileLabel(t)).join('');
  return combo.map((t) => String(rankOf(t))).join('') + SUIT_LABEL[suit];
}

function main(): void {
  const canvasEl = document.getElementById('game') as HTMLCanvasElement | null;
  const stageEl = document.getElementById('stage') as HTMLElement | null;
  if (!canvasEl || !stageEl) {
    console.error('main: 找不到 #game / #stage 元素');
    return;
  }
  const canvas: HTMLCanvasElement = canvasEl;
  const stage: HTMLElement = stageEl;

  // 设置（规则档 / 音效 / 动画）持久化在 localStorage
  const settings = loadSettings();
  const startRules = findPreset(settings.rulesId) ?? DEFAULT_RULES;

  const game = new Game(startRules);
  const renderer = new Renderer(canvas);
  const hud = new Hud(stage);
  const sound = new Sound();
  sound.setEnabled(settings.soundOn);

  /** 手牌区交互状态：与渲染层、命中测试共享同一个对象 */
  const handUi: HandUi = {
    selectedIndex: null,
    handTileW: 0,
    handTileH: 0,
    humanSeat: HUMAN,
    // 本家刚摸到的牌：会从手牌行里拆出来，单独画在手牌行右侧
    drawnTile: undefined,
    // 其他三家手牌与四家弃牌池由 table.ts 统一绘制，这里只接管本家手牌 + 副露
    showOpponentHands: false,
    showMelds: true,
    showOwnDiscards: false,
  };

  let roundOver = false;
  /** 本局刚产生的和牌结果（perform 返回值），供结算面板使用 */
  let pendingResult: RoundResult | null = null;
  let aiTimer: number | null = null;
  let steps = 0;
  let stall = 0;
  let unknownPhase = 0;
  let eventCursor = 0;
  let hintText = '';
  let lastDiscard: { tile: Tile; from: number } | null = null;
  let lastFan: number[] = [0, 0, 0, 0];
  /** 正在处理的弃牌（用来判断是不是新的一轮响应） */
  let trackedPending: unknown = null;
  /** 本轮已经放弃响应的座位 */
  const declined = new Set<number>();
  let options: OptionEntry[] = [];
  let optionsKey = '';
  /** 上一帧人类手牌的拼接签名（用来判断手牌是否变化） */
  let lastHumanHandSig = '';

  const state = (): GameState => game.state;

  /**
   * 把「本家刚摸到的牌」同步到手牌交互状态。
   * 渲染（`drawHand`）与命中测试（`input.ts`）都读 `handUi.drawnTile`，
   * 所以这里同步一次，两边看到的摸牌始终一致。
   */
  function syncDrawnTile(st: GameState): void {
    const hand = st.players[HUMAN]?.hand ?? [];
    const drawn = st.players[HUMAN]?.drawnTile;
    // 摸牌必须还在手里才单独显示（换局时旧摸牌会残留在 state 里）
    handUi.drawnTile = drawn !== undefined && hand.includes(drawn) ? drawn : undefined;
  }

  /** 状态指纹：用来判断「这一步有没有真的推进对局」 */
  function signature(): string {
    const st = state();
    const hands = st.players.map((p) => p.hand.length).join(',');
    const pools = st.players.map((p) => p.discarded.length).join(',');
    return `${st.phase}|${st.turn}|${st.wallIndex}|${st.wallEnd}|${hands}|${pools}|${st.events.length}`;
  }

  function setHint(text: string): void {
    hintText = text;
  }

  // ───────────────────────── 渲染 ─────────────────────────

  let rafPending = false;

  function scheduleRender(): void {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      renderNow();
    });
  }

  function renderNow(): void {
    const st = state();
    syncDrawnTile(st);
    const me = st.players[HUMAN];
    const sel = handUi.selectedIndex;
    const selectedTile = sel !== null && me ? me.hand[sel] ?? null : null;
    renderer.render(
      st,
      {
        humanSeat: HUMAN,
        selectedTile,
        lastDiscard,
        message: '', // 提示文字统一交给 DOM 提示条，避免和 canvas 文字叠在一起
        skipHumanHand: true, // 本家手牌与副露由 hand.ts 绘制
      },
      handUi,
    );
    input.setState(st);

    // 敲牌立牌动画：动画未结束时继续请求下一帧，保证动画连贯播放
    if (knockAnimActive(state(), HUMAN)) {
      scheduleRender();
    }
  }

  function updateHud(): void {
    const st = state();
    hud.setStatus({
      turn: SEAT_NAMES[st.turn] ?? '—',
      scores: st.players.map((p) => p.score),
      fan: lastFan,
      wallLeft: Math.max(0, st.wallEnd - st.wallIndex),
      roundWind: WIND_NAMES[((st.roundWind % 4) + 4) % 4] ?? '东',
      names: SEAT_NAMES,
      round: st.roundNumber,
    });
    hud.setHint(hintText);
  }

  /** 按引擎事件播放音效，并记录最近一张弃牌 */
  function pumpSounds(): void {
    const st = state();
    if (eventCursor > st.events.length) eventCursor = 0; // 新一局事件被清空
    for (; eventCursor < st.events.length; eventCursor++) {
      const e = st.events[eventCursor];
      switch (e.type) {
        case 'draw':
          sound.play('draw');
          break;
        case 'knock':
          sound.play('draw');   // 没有专门的 knock 音效，借用 draw 的音效
          break;
        case 'discard':
          sound.play('discard');
          if (e.tile !== undefined && e.seat !== undefined) lastDiscard = { tile: e.tile, from: e.seat };
          break;
        case 'chi':
          sound.play('chi');
          break;
        case 'pon':
          sound.play('pong');
          break;
        case 'kan':
        case 'ankan':
          sound.play('kan');
          break;
        case 'win':
          sound.play('win');
          break;
        default:
          break;
      }
    }
  }

  // ───────────────────────── 操作条 ─────────────────────────

  function showOptions(list: OptionEntry[]): void {
    options = list;
    const key = list.map((o) => `${o.kind}:${o.label}`).join('|');
    if (key === optionsKey) return; // 同样的选项已经在显示，不重建 DOM（否则会吞掉按钮点击）
    optionsKey = key;
    const shown: HudOption[] = list.map((o) => ({ label: o.label, kind: o.kind }));
    hud.showOptions(shown);
  }

  function hideOptions(): void {
    options = [];
    optionsKey = '';
    hud.hideOptions();
  }

  /** 对局统计（持久化到 localStorage） */
  const stats = loadStats();

  /** 人类对「他人打出的牌」可做的响应 */
  function humanCallOptions(calls: Action[]): OptionEntry[] {
    const out: OptionEntry[] = [];
    let chiCount = 0;
    for (const a of calls) {
      if (a.type === 'chi') {
        chiCount++;
        out.push({ label: `吃${chiCount} ${comboText(a.combo)}`.trim(), kind: 'chi', action: a });
      }
    }
    const pon = calls.find((a) => a.type === 'pon');
    if (pon) out.push({ label: '碰', kind: 'pon', action: pon });
    const kan = calls.find((a) => a.type === 'shouminkan');
    if (kan) out.push({ label: '杠', kind: 'kan', action: kan });
    const ron = calls.find((a) => a.type === 'ron');
    if (ron) out.push({ label: '胡', kind: 'hu', action: ron });
    const knock = calls.find((a) => (a as { type: string }).type === 'knock');
    if (knock) out.push({ label: '敲', kind: 'knock', action: knock });
    if (out.length > 0) out.push({ label: '过', kind: 'pass', action: { type: 'pass', seat: HUMAN } });
    return out;
  }

  /** 人类在自己回合（已摸牌）可做的动作：自摸 / 暗杠 / 补杠 */
  function humanSelfOptions(): OptionEntry[] {
    const st = state();
    if (st.phase !== 'discard' || st.turn !== HUMAN) return [];
    const out: OptionEntry[] = [];
    for (const a of game.legalSelfActions(HUMAN)) {
      if (a.type === 'zimo') {
        out.push({ label: '自摸', kind: 'hu', action: a });
      } else if (a.type === 'ankan' || a.type === 'bu') {
        const name = a.type === 'ankan' ? '暗杠' : '补杠';
        out.push({ label: a.tile ? `${name} ${tileLabel(a.tile)}` : name, kind: 'kan', action: a });
      }
    }
    if (out.length > 0) out.push({ label: '过', kind: 'pass', action: null });
    return out;
  }

  // ───────────────────────── 结算 / 换局 ─────────────────────────

  function finishRound(res: RoundResult | null): void {
    if (roundOver) return;
    roundOver = true;
    hideOptions();
    handUi.selectedIndex = null;

    const st = state();
    const rows: HudResultRow[] = [];
    const deltas = [0, 0, 0, 0];
    lastFan = [0, 0, 0, 0];

    if (res) {
      for (const key of res.yakuNames) {
        rows.push({ name: YAKU_NAMES[key] ?? key, fan: st.rules.yakuFan[key] ?? 0 });
      }
      for (const e of res.scores.entries) {
        if (e.seat >= 0 && e.seat < deltas.length) deltas[e.seat] = e.delta;
      }
      for (const w of res.winners) {
        if (w >= 0 && w < lastFan.length) lastFan[w] = res.totalFan;
      }
      const who = SEAT_NAMES[res.winners[0]] ?? '玩家';
      setHint(`${who}${res.selfDraw ? '自摸' : '和牌'}，${res.totalFan} 番`);
    } else if (st.exhaustive) {
      setHint('牌墙摸完，本局流局（荒庄），不计分，庄家连庄');
    } else {
      setHint('本局结束');
    }

    // ── 对局统计 ──
    {
      const hp = st.players[HUMAN];
      const humanWin = !!res && res.winners.indexOf(HUMAN) >= 0;
      const isDraw = !res && !!st.exhaustive;
      applyRound(stats, {
        win: humanWin,
        selfDraw: !!res && res.selfDraw && humanWin,
        draw: isDraw,
        deal: !!res && !humanWin,
        fan: humanWin && res ? res.totalFan : 0,
        yakuKeys: humanWin && res ? res.yakuNames.slice() : [],
        knocked: !!hp && !!hp.knocked,
      });
      saveStats(stats);
      hud.setStatsLine(statsSummary(stats));
    }

    // 流局（牌墙摸完）：结算面板要写明是流局，不计分，庄家连庄
    const isDraw = !res && !!st.exhaustive;
    hud.showResult(rows, deltas, isDraw ? '流局（荒庄）' : undefined);
    updateHud();
    scheduleRender();
  }

  /** 异常兜底：强制结束本局 */
  function forceEnd(reason: string): void {
    const st = state();
    st.phase = 'roundEnd';
    pendingResult = null;
    setHint(reason);
    finishRound(null);
  }

  /** 下一局：庄家连庄 / 庄家下移，庄家转满一圈则圈风递增 */
  function startNextRound(): void {
    const st = state();
    const repeat = st.dealerRepeat;
    const nextDealer = repeat ? st.dealer : (st.dealer + 1) % 4;
    if (!repeat && st.dealer === 3) st.roundWind = (st.roundWind + 1) % 4;
    st.dealer = nextDealer;
    st.roundNumber = st.roundNumber + 1;
    st.dealerRepeat = false;

    roundOver = false;
    pendingResult = null;
    steps = 0;
    stall = 0;
    unknownPhase = 0;
    eventCursor = 0;
    lastDiscard = null;
    trackedPending = null;
    declined.clear();
    handUi.selectedIndex = null;
    lastHumanHandSig = '';
    lastFan = [0, 0, 0, 0];
    hideOptions();
    hud.hideResult();
    setHint('');

    // start() 会重置牌墙/手牌/副露/敲牌状态并重新发牌（分数保留）
    game.start();
    updateHud();
    scheduleRender();
  }

  // ───────────────────────── AI 推进 ─────────────────────────

  /** 无人响应时：下家摸牌（与 src/game/auto.ts 的处理方式一致） */
  function advanceTurn(from: number): void {
    const st = state();
    const next = (from + 1) % 4;
    st.pendingDiscard = undefined;
    st.phase = 'draw';
    st.turn = next;
    game.drawFor(next);
  }

  /** AI 响应他人的弃牌；返回 true 表示已经做出响应 */
  function aiRespond(seat: number, calls: Action[]): boolean {
    const st = state();
    const ron = calls.find((a) => a.type === 'ron');
    const pick = ron ?? chooseCall(st, seat, calls);
    if (!pick || pick.type === 'pass') return false;
    const res = game.perform(seat, pick);
    if (res) pendingResult = res;
    return true;
  }

  /** AI 在自己回合行动：自摸 > 杠 > 弃牌 */
  function aiDiscard(seat: number): void {
    const st = state();
    const self = game.legalSelfActions(seat);
    const zimo = self.find((a) => a.type === 'zimo');
    if (zimo) {
      const res = game.perform(seat, zimo);
      if (res) pendingResult = res;
      return;
    }
    const kan = self.find((a) => a.type === 'ankan' || a.type === 'bu');
    if (kan) {
      const res = game.perform(seat, kan);
      if (res) pendingResult = res;
      return;
    }
    const choice = chooseDiscard(st, seat);
    const legal = game.legalDiscards(seat);
    const tile = legal.includes(choice.tile) ? choice.tile : legal[0] ?? st.players[seat].hand[0];
    if (tile === undefined) return;
    const res = game.perform(seat, { type: 'discard', seat, tile });
    if (res) pendingResult = res;
  }

  /** 每一步之后的收尾：步数保护 + 状态停滞检测 + 排下一步 */
  function afterStep(before: string): void {
    steps++;
    if (steps > MAX_STEPS) {
      forceEnd('步数超限，本局中止');
      return;
    }
    if (signature() === before) {
      stall++;
      if (stall >= 3) {
        forceEnd('状态未推进，本局中止');
        return;
      }
    } else {
      stall = 0;
    }
    scheduleNext();
  }

  function scheduleNext(): void {
    if (aiTimer !== null || roundOver) return;
    aiTimer = window.setTimeout(() => {
      aiTimer = null;
      step();
    }, AI_DELAY);
  }

  /** 推进一步：谁该行动、做什么 */
  function step(): void {
    if (roundOver) return;
    const st = state();

    if (st.phase === 'roundEnd' || st.phase === 'gameEnd') {
      finishRound(pendingResult);
      return;
    }

    const before = signature();

    // 1）有人打出了牌：按「打牌者下家 → 上家」顺序逐个询问
    if (st.phase === 'meldCall' && st.pendingDiscard) {
      if (trackedPending !== st.pendingDiscard) {
        trackedPending = st.pendingDiscard;
        declined.clear();
      }
      const from = st.pendingDiscard.from;
      for (let k = 1; k <= 3; k++) {
        const seat = (from + k) % 4;
        if (declined.has(seat)) continue;
        const calls = game.legalCalls(seat);
        if (calls.length === 0) {
          declined.add(seat);
          continue;
        }
        if (seat === HUMAN) {
          const opts = humanCallOptions(calls);
          if (opts.length === 0) {
            declined.add(seat);
            continue;
          }
          showOptions(opts);
          setHint('请选择：吃 / 碰 / 杠 / 胡 / 过（键盘 1/2/3）');
          updateHud();
          scheduleRender();
          return; // 等待人类，不计步数
        }
        if (aiRespond(seat, calls)) {
          afterStep(before);
          return;
        }
        declined.add(seat);
      }
      // 无人响应 → 下家摸牌
      advanceTurn(from);
      afterStep(before);
      return;
    }

    // 2）该摸牌了
    if (st.phase === 'draw') {
      // 摸牌前：如果是人类且可以敲牌，先给「敲 / 不敲」的选择
      if (st.turn === HUMAN) {
        const knockCalls = game.legalCalls(HUMAN);
        const knockAction = knockCalls.find((a) => (a as { type: string }).type === 'knock');
        if (knockAction) {
          const opts: OptionEntry[] = [
            { label: '敲', kind: 'knock', action: knockAction as Action },
            { label: '不敲', kind: 'pass', action: null },
          ];
          showOptions(opts);
          const hp = st.players[HUMAN];
          const waits = readyWaits(hp.hand, hp.melds.length);
          const names = waits.map((t) => tileLabel(t)).join('、');
          setHint(`已听牌（${waits.length} 张：${names}）！可以「敲」锁定手牌（敲后原 13 张不可动，只能打出新摸的牌），或不敲直接摸牌`);
          updateHud();
          scheduleRender();
          return; // 等待人类选择
        }
      }
      game.drawFor(st.turn);
      afterStep(before);
      return;
    }

    // 3）该出牌了
    if (st.phase === 'discard') {
      if (st.turn === HUMAN) {
        showHumanTurn();
        return; // 等待人类，不计步数
      }
      aiDiscard(st.turn);
      afterStep(before);
      return;
    }

    // 4）未知阶段：最多再试几次，然后强制结束本局
    unknownPhase++;
    if (unknownPhase >= 3) {
      forceEnd('对局阶段异常，本局中止');
      return;
    }
    scheduleNext();
  }

  /** 轮到人类出牌：提示 + 自己回合可用的自摸/杠选项 */
  function showHumanTurn(): void {
    const hand = state().players[HUMAN]?.hand ?? [];
    const sig = hand.join(',');
    if (sig !== lastHumanHandSig) handUi.selectedIndex = null; // 手牌变了才清空选中
    lastHumanHandSig = sig;
    // 已敲牌：只能打出本回合新摸到的那张牌，提示玩家
    const hp = state().players[HUMAN];
    if (hp && hp.knocked) {
      setHint(hp.knockDrawnTile !== undefined
        ? '你已敲牌：原 13 张已锁定，只能打出刚摸到的那张牌'
        : '你已敲牌：等待摸牌');
    }
    const selfOpts = humanSelfOptions();
    if (selfOpts.length > 0) {
      showOptions(selfOpts);
      setHint('可以自摸 / 杠，或点一张手牌打出');
    } else {
      hideOptions();
      setHint('轮到你出牌：点一张手牌，再点一次（或按空格）打出');
    }
    // 敲牌提示优先于常规出牌提示
    if (hp && hp.knocked) {
      setHint(hp.knockDrawnTile !== undefined
        ? '你已敲牌：原 13 张已锁定，只能打出刚摸到的那张牌'
        : '你已敲牌：等待摸牌');
    } else if (hp && !hp.knocked) {
      // 听牌提示：告诉玩家听几张、听哪几张、还能不能敲
      const waits = readyWaits(hp.hand, hp.melds.length);
      if (waits.length > 0) {
        const names = waits.map((t) => tileLabel(t)).join('、');
        const canKnock = game.legalCalls(HUMAN).some((a) => (a as { type: string }).type === 'knock');
        setHint(`听牌 ${waits.length} 张：${names}${canKnock ? '（可敲）' : ''}`);
      }
    }
    updateHud();
    syncDrawnTile(state());
    scheduleRender();
  }

  // ───────────────────────── 人类交互 ─────────────────────────

  function humanDiscard(index: number): void {
    const st = state();
    const tile = st.players[HUMAN]?.hand[index];
    if (tile === undefined) return;
    if (st.phase !== 'discard' || st.turn !== HUMAN) {
      setHint('还没轮到你出牌');
      sound.play('error');
      updateHud();
      return;
    }
    if (!game.legalDiscards(HUMAN).includes(tile)) {
      setHint('这张牌已锁定，不能打出');
      sound.play('error');
      updateHud();
      return;
    }
    handUi.selectedIndex = null;
    hideOptions();
    const res = game.perform(HUMAN, { type: 'discard', seat: HUMAN, tile });
    if (res) pendingResult = res;
    setHint('');
    updateHud();
    scheduleRender();
  }

  function chooseOption(index: number): void {
    const opt = options[index];
    if (!opt) return;
    sound.unlock();
    const st = state();
    hideOptions();
    if (opt.action === null) {
      // 「过」：如果是摸牌前的敲牌窗口，则继续摸牌；否则等待点手牌打出
      const st0 = state();
      if (st0.phase === 'draw' && st0.turn === HUMAN) {
        hideOptions();
        game.drawFor(HUMAN);
        setHint('');
        updateHud();
        scheduleRender();
        showHumanTurn(); // 摸完进入出牌阶段：刷新自摸/杠选项与提示
        return;
      }
      setHint('已放弃，请点一张手牌打出');
      updateHud();
      return;
    }
    if (st.phase === 'meldCall') declined.add(HUMAN); // 人类已表态，本轮不再询问
    const isKnock = (opt.action as { type?: string } | null)?.type === 'knock';
    const res = game.perform(HUMAN, opt.action);
    if (res) pendingResult = res;
    // 敲牌宣告后（还没摸牌）立刻给出提示：手牌已锁定，只有本回合摸到的牌才能打
    setHint(isKnock ? '已敲牌！原 13 张已锁定，本回合摸到的牌才能打' : '');
    updateHud();
    scheduleRender();
  }

  // ───────────────────────── 设置面板 ─────────────────────────

  /** 设置面板：规则档 / 音效 / 敲牌立牌动画 */
  const settingsPanel = new SettingsPanel(stage, settings, {
    onRules(rules): void {
      // 规则档立即生效（分数、番型、结算都读 state.rules）
      game.state.rules = rules;
      // 用 toast 而不是 setHint：避免覆盖当前游戏的关键提示（听牌/可敲信息）
      hud.showToast(`已切换到「${rules.name}」`);
      updateHud();
    },
    onSound(on: boolean): void {
      sound.setEnabled(on);
      hud.showToast(on ? '音效已开' : '音效已关');
      updateHud();
    },
    onAnim(on: boolean): void {
      // 关闭动画：把已敲牌玩家的 knockAt 清空，敲牌立牌立即到最终姿态，不再播放过渡
      for (const p of game.state.players) {
        if (p.knocked) p.knockAt = undefined;
      }
      hud.showToast(on ? '敲牌立牌动画已开' : '敲牌立牌动画已关');
      updateHud();
      scheduleRender();
    },
  });

  /** 规则说明面板 */
  const helpPanel = new HelpPanel(stage);

  /** 打开规则说明的快捷键：H 键 */
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      helpPanel.toggle();
    }
  });

  /** 打开设置面板的快捷键：Esc 之外用 `S` 键 */
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      settingsPanel.toggle();
    }
  });

  const handlers: InputHandlers = {
    onTileClick(index: number): void {
      sound.unlock();
      const st = state();
      const tile = st.players[HUMAN]?.hand[index];
      if (tile === undefined) return;
      if (st.phase !== 'discard' || st.turn !== HUMAN) {
        setHint('还没轮到你出牌');
        sound.play('error');
        updateHud();
        return;
      }
      // 再次点击已选中的牌 = 打出
      if (handUi.selectedIndex === index) {
        humanDiscard(index);
        return;
      }
      if (!game.legalDiscards(HUMAN).includes(tile)) {
        setHint('这张牌已锁定，不能打出');
        sound.play('error');
        handUi.selectedIndex = null;
        input.setHand(handUi);
        updateHud();
        scheduleRender();
        return;
      }
      handUi.selectedIndex = index;
      input.setHand(handUi);
      setHint(`已选中 ${tileLabel(tile)}，再点一次或按空格打出（Esc 取消）`);
      updateHud();
      scheduleRender();
    },
    onDiscard(index: number): void {
      sound.unlock();
      humanDiscard(index);
    },
    onOption(index: number): void {
      chooseOption(index);
    },
    onCancel(): void {
      handUi.selectedIndex = null;
      input.setHand(handUi);
      setHint('已取消选择');
      updateHud();
      scheduleRender();
    },
    onConfirm(): void {
      setHint('先点一张手牌，再按空格打出');
      updateHud();
    },
  };

  const input = new InputController(canvas, handUi, handlers, game.state);

  hud.onOption((i) => chooseOption(i));
  hud.onNext(() => startNextRound());

  // ───────────────────────── 舞台缩放 ─────────────────────────

  function fit(): void {
    const k = Math.min(window.innerWidth / BASE_W, window.innerHeight / BASE_H);
    const scale = Number.isFinite(k) && k > 0 ? k : 1;
    const w = Math.round(BASE_W * scale);
    const h = Math.round(BASE_H * scale);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    stage.style.width = `${w}px`;
    stage.style.height = `${h}px`;
    scheduleRender();
  }
  window.addEventListener('resize', fit);
  fit();

  // 首次用户交互时解锁 WebAudio（浏览器自动播放策略要求）
  const unlock = (): void => {
    sound.unlock();
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  // ───────────────────────── 启动 ─────────────────────────

  // 引擎状态一变就刷新 HUD / 画面，并排下一步
  game.on((st) => {
    syncDrawnTile(st);
    pumpSounds();
    updateHud();
    scheduleRender();
    scheduleNext();
  });

  // 首局庄家放在下家：打开页面就能看到 AI 先行动
  game.state.dealer = 1;
  game.start();

  setHint('牌局开始');
  updateHud();
  renderNow();

  // 调试/自动化验收钩子（只读用途，不影响对局）
  (window as unknown as { __mahjong?: unknown }).__mahjong = {
    game,
    handUi,
    /** 当前选中的手牌下标 */
    selectedIndex: (): number | null => handUi.selectedIndex ?? null,
    /** 第 i 张手牌在页面上的中心点（自动化点击用） */
    tilePoint(i: number): { x: number; y: number } | null {
      const st = state();
      const hand = st.players[HUMAN]?.hand ?? [];
      const { w, h } = canvasCssSize(canvas);
      // 传入 hand：摸牌会被拆出来单独排在右侧，所以这里能拿到摸牌自己的位置
      const rects = layoutHand(handUi, hand.length, w, h, hand);
      const rect = rects.find((r) => r.handIndex === i);
      if (!rect) return null;
      const box = canvas.getBoundingClientRect();
      return { x: box.left + rect.x + rect.w / 2, y: box.top + rect.y + rect.h / 2 };
    },
  };
}

main();
