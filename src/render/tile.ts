import { rankOf, suitOf } from '../tiles/tiles';
import type { Tile } from '../tiles/tiles';
import { THEME } from './theme';

export const TILE_W = 34;
export const TILE_H = 46;

export interface TileOpts {
  faceDown?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  rotated?: 0 | 90 | 180 | 270;
}

export interface Meld {
  type: string;
  tiles: Tile[];
  concealed?: boolean;
}

/* ---------------- 配色 ---------------- */
const RED = THEME.red;
const RED_DEEP = '#8f1616';
const BLUE = '#1f5fbf';
const BLUE_DEEP = '#123f7d';
const GREEN = THEME.bamboo;
const GREEN_DEEP = '#1b6b41';
const GREEN_INK = '#0c3a21';
const INK = THEME.ink;

/** 更白的牌面（对比度优先） */
const FACE_COLOR = '#fffdf7';
/** 牌面外框的深色描边 */
const BORDER_DARK = '#8a6b33';

const HONOR_GLYPHS = ['東', '南', '西', '北', '中', '發', '白'];
const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

const MAN_FONT = 'bold 23px sans-serif';
/** 「萬」字字号：约为牌面高度的 30% */
const MAN_SUIT_SIZE = Math.round(TILE_H * 0.3);
const MAN_SUIT_FONT = `bold ${MAN_SUIT_SIZE}px sans-serif`;
/** 「萬」字用深蓝，和红色数字拉开对比 */
const MAN_SUIT_BLUE = '#1B4FA0';
const HONOR_FONT = 'bold 25px sans-serif';

const MELD_SCALE = 0.8;
const MELD_GAP = 2;
const MELD_STACK_STEP = 3;
const CORNER_R = 5;
const SIDE_OFFSET = 3;

/** 牌面内容区（避开边框） */
const PAD_X = 3;
const PAD_TOP = 3;
const PAD_BOTTOM = 3;
const BOX_W = TILE_W - PAD_X * 2;
const BOX_H = TILE_H - PAD_TOP - PAD_BOTTOM;

type Pt = [number, number];

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function diamondPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size, cy);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size, cy);
  ctx.closePath();
}

/* ---------------- 筒子排布（双层同心圆：深色外盘 + 白色内芯） ---------------- */
/** 筒子红 */
const PIN_RED = '#b93c3c';
/** 筒子深蓝 */
const PIN_NAVY = '#000037';
/** 筒子黑 */
const PIN_BLACK = '#000000';
/** 筒子内芯（白色小圆） */
const PIN_CORE = '#ffffff';
/** 筒子外缘深色描边宽度 */
const PIN_EDGE_WIDTH = 0.6;
/** 内芯直径 = 外径 * 0.45 */
const PIN_CORE_RATIO = 0.45;

const PIN_LAYOUTS: Record<number, Pt[]> = {
  2: [
    [0.5, 0.25],
    [0.5, 0.75],
  ],
  3: [
    [0.5, 0.17],
    [0.18, 0.79],
    [0.82, 0.79],
  ],
  4: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ],
  5: [
    [0.22, 0.18],
    [0.78, 0.18],
    [0.22, 0.82],
    [0.78, 0.82],
    [0.5, 0.5],
  ],
  6: [
    [0.25, 0.1667],
    [0.75, 0.1667],
    [0.25, 0.5],
    [0.75, 0.5],
    [0.25, 0.8333],
    [0.75, 0.8333],
  ],
  7: [
    [0.2, 0.22],
    [0.5, 0.14],
    [0.8, 0.22],
    [0.27, 0.56],
    [0.73, 0.56],
    [0.27, 0.84],
    [0.73, 0.84],
  ],
  8: [
    [0.27, 0.125],
    [0.73, 0.125],
    [0.27, 0.375],
    [0.73, 0.375],
    [0.27, 0.625],
    [0.73, 0.625],
    [0.27, 0.875],
    [0.73, 0.875],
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
    [0.8333, 0.8333],
  ],
};

/** 各筒子每一颗圆点的配色，顺序与 PIN_LAYOUTS 对应 */
const PIN_COLORS: Record<number, string[]> = {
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
    PIN_NAVY, PIN_NAVY, PIN_NAVY,
    PIN_RED, PIN_RED, PIN_RED,
    PIN_NAVY, PIN_NAVY, PIN_NAVY,
  ],
};

const PIN_RADIUS: Record<number, number> = {
  2: 8.6,
  3: 6.0,
  4: 6.0,
  5: 5.6,
  6: 5.2,
  7: 3.8,
  8: 3.8,
  9: 3.5,
};

/* ---------------- 条子排布（小竹管） ---------------- */
const SOU_LAYOUTS: Record<number, Pt[]> = {
  2: [
    [0.5, 0.26],
    [0.5, 0.74],
  ],
  3: [
    [0.5, 0.16],
    [0.5, 0.5],
    [0.5, 0.84],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.22, 0.16],
    [0.78, 0.16],
    [0.22, 0.84],
    [0.78, 0.84],
    [0.5, 0.5],
  ],
  6: [
    [0.27, 0.17],
    [0.73, 0.17],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.83],
    [0.73, 0.83],
  ],
  7: [
    [0.16, 0.21],
    [0.5, 0.15],
    [0.84, 0.21],
    [0.27, 0.56],
    [0.73, 0.56],
    [0.27, 0.85],
    [0.73, 0.85],
  ],
  8: [
    [0.27, 0.12],
    [0.73, 0.12],
    [0.27, 0.3733],
    [0.73, 0.3733],
    [0.27, 0.6267],
    [0.73, 0.6267],
    [0.27, 0.88],
    [0.73, 0.88],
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
    [0.81, 0.83],
  ],
};

/** 每种条子的小竹管宽高 */
const SOU_BARS: Record<number, [number, number]> = {
  2: [11, 15],
  3: [10, 12.5],
  4: [10, 15],
  5: [9.5, 13.5],
  6: [9.5, 11.5],
  7: [8.5, 11],
  8: [8.5, 9.5],
  9: [8, 10.5],
};

function drawFaceBase(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  // 牌身侧边（厚度）
  ctx.fillStyle = THEME.tileSide;
  roundRectPath(ctx, x, y + SIDE_OFFSET, TILE_W, TILE_H, CORNER_R);
  ctx.fill();

  // 底色：左上 -> 右下的象牙线性渐变
  const faceGrad = ctx.createLinearGradient(x, y, x + TILE_W, y + TILE_H);
  faceGrad.addColorStop(0, '#fffdf6');
  faceGrad.addColorStop(0.5, '#f7efdc');
  faceGrad.addColorStop(1, '#ece0c6');
  ctx.fillStyle = faceGrad;
  roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
  ctx.fill();

  // 内高光 / 内暗部（裁剪在圆角内）
  ctx.save();
  roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
  ctx.clip();

  // 顶部内高光 3px
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(x, y, TILE_W, 3);

  // 底部内暗部
  const shade = ctx.createLinearGradient(x, y + TILE_H - 5, x, y + TILE_H);
  shade.addColorStop(0, 'rgba(120,90,40,0)');
  shade.addColorStop(1, 'rgba(120,90,40,0.14)');
  ctx.fillStyle = shade;
  ctx.fillRect(x, y + TILE_H - 5, TILE_W, 5);

  ctx.restore();

  // 外描边
  ctx.lineWidth = 1;
  ctx.strokeStyle = BORDER_DARK;
  roundRectPath(ctx, x + 0.5, y + 0.5, TILE_W - 1, TILE_H - 1, CORNER_R - 0.5);
  ctx.stroke();

  // 内侧暖金细线
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = 'rgba(200,162,74,0.45)';
  roundRectPath(ctx, x + 1.6, y + 1.6, TILE_W - 3.2, TILE_H - 3.2, CORNER_R - 1.6);
  ctx.stroke();
}

function drawBack(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  // 牌身侧边（厚度）
  ctx.fillStyle = THEME.tileSide;
  roundRectPath(ctx, x, y + SIDE_OFFSET, TILE_W, TILE_H, CORNER_R);
  ctx.fill();

  // 底色：左上 -> 右下的 45° 缎面渐变
  const diag = Math.hypot(TILE_W, TILE_H);
  const gx = x + (TILE_W - diag) / 2;
  const gy = y + (TILE_H - diag) / 2;
  const backGrad = ctx.createLinearGradient(gx, gy, gx + diag, gy + diag);
  backGrad.addColorStop(0, '#8e1b1b');
  backGrad.addColorStop(0.45, '#7d1818');
  backGrad.addColorStop(1, '#5e0f0f');
  ctx.fillStyle = backGrad;
  roundRectPath(ctx, x, y, TILE_W, TILE_H, CORNER_R);
  ctx.fill();

  // 内凹双线：暗色细线，无发光
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 0.8;
  roundRectPath(ctx, x + 3.5, y + 3.5, TILE_W - 7, TILE_H - 7, 3);
  ctx.stroke();
  ctx.lineWidth = 0.6;
  roundRectPath(ctx, x + 6.5, y + 6.5, TILE_W - 13, TILE_H - 13, 2);
  ctx.stroke();

  // 凹槽内侧的一点微高光，强化内凹的立体感
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 0.6;
  roundRectPath(ctx, x + 4.3, y + 4.3, TILE_W - 8.6, TILE_H - 8.6, 2.6);
  ctx.stroke();

  // 中心小菱形：深红填充 + 金色描边
  const cx = x + TILE_W / 2;
  const cy = y + TILE_H / 2;
  const size = Math.min(TILE_W, TILE_H) * 0.17;
  ctx.fillStyle = '#5e0f0f';
  diamondPath(ctx, cx, cy, size);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,162,74,0.6)';
  ctx.lineWidth = 1;
  diamondPath(ctx, cx, cy, size);
  ctx.stroke();
}

/** 万子：上半部黑色汉字数字，下半部砖红大号「萬」 */
function drawMan(ctx: CanvasRenderingContext2D, rank: number, x: number, y: number): void {
  const glyph = NUMERALS[rank - 1] ?? String(rank);

  /** 宋体族：优先 macOS 宋体，依次回退到通用衬线字体 */
  const fontFamily = '"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';
  /** 汉字数字字号 */
  const numeralSize = 19;
  /** 「萬」字字号：约为牌面高度的 30% */
  const suitSize = Math.round(TILE_H * 0.30);
  /** 白色描边阴影，用于在浅色牌面上托出笔画 */
  const shadowColor = 'rgba(255,255,255,0.7)';
  const shadowOffsetY = 1.1;

  const cx = x + TILE_W / 2;
  const numeralY = y + TILE_H * 0.28;
  const suitY = y + TILE_H * 0.72;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 汉字数字：纯黑
  ctx.font = `bold ${numeralSize}px ${fontFamily}`;
  ctx.fillStyle = shadowColor;
  ctx.fillText(glyph, cx, numeralY + shadowOffsetY);
  ctx.fillStyle = '#000000';
  ctx.fillText(glyph, cx, numeralY);

  // 「萬」字：砖红
  ctx.font = `bold ${suitSize}px ${fontFamily}`;
  ctx.fillStyle = shadowColor;
  ctx.fillText('萬', cx, suitY + shadowOffsetY);
  ctx.fillStyle = '#b93c3c';
  ctx.fillText('萬', cx, suitY);
}

/**
 * 筒子圆点：外层深色圆盘 + 内层小圆芯（内芯直径 = 外径 * 0.45）
 * @param fill 外盘颜色
 * @param core 内芯颜色，默认白色
 */
function drawPinDot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  core: string = PIN_CORE,
): void {
  // 外盘
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();

  // 外缘深色描边
  ctx.lineWidth = PIN_EDGE_WIDTH;
  ctx.strokeStyle = fill;
  ctx.stroke();

  // 内芯
  ctx.beginPath();
  ctx.arc(cx, cy, r * PIN_CORE_RATIO, 0, Math.PI * 2);
  ctx.fillStyle = core;
  ctx.fill();
}

function drawPin(ctx: CanvasRenderingContext2D, rank: number, x: number, y: number): void {
  const cx = x + TILE_W / 2;
  const cy = y + TILE_H / 2;

  // 1筒：外深蓝，内芯红
  if (rank === 1) {
    const r = TILE_W * 0.36;
    drawPinDot(ctx, cx, cy, r, PIN_NAVY, PIN_RED);
    return;
  }

  const pts = PIN_LAYOUTS[rank];
  if (!pts) return;
  const r = PIN_RADIUS[rank] ?? 5;
  const colors = PIN_COLORS[rank] ?? [];

  for (let i = 0; i < pts.length; i++) {
    const px = x + PAD_X + BOX_W * pts[i][0];
    const py = y + PAD_TOP + BOX_H * pts[i][1];
    drawPinDot(ctx, px, py, r, colors[i] ?? PIN_NAVY);
  }
}

/* ---------------- 条子（竹）配色 ---------------- */
/** 竹身主色：深墨绿 */
const SOU_BODY = GREEN;
/** 竹身中缝亮色（圆柱立体感） */
const SOU_BODY_LIGHT = '#0a6b33';
/** 竹身两侧暗部 + 上下竹帽 */
const SOU_CAP = '#003a12';
/** 竹帽高光 */
const SOU_CAP_LIGHT = '#0d5526';
/** 竹节环底色：深绿 */
const SOU_RING = GREEN_INK;
/** 竹身外描边 */
const SOU_OUTLINE = '#002a00';
/** 砖红：节环装饰 / 鸟喙 / 尾羽 / 红竹 */
const SOU_ACCENT = RED;
/** 红竹：亮部 */
const SOU_RED_LIGHT = '#d4605a';
/** 红竹：暗部 + 竹帽 */
const SOU_RED_DARK = RED_DEEP;
/** 红竹：竹帽高光 */
const SOU_RED_CAP_LIGHT = '#c9564e';
/** 红竹：节环 */
const SOU_RED_RING = '#7c1c1c';
/** 红竹：外描边 */
const SOU_RED_OUTLINE = '#5c1212';

/** 一根竹子的配色 */
interface SouSkin {
  /** 竹身主色 */
  body: string;
  /** 竹身中缝亮色 */
  light: string;
  /** 竹身两侧暗色 */
  dark: string;
  /** 竹帽色 */
  cap: string;
  /** 竹帽高光 */
  capLight: string;
  /** 节环底色 */
  ring: string;
  /** 节环里的装饰色 */
  accent: string;
  /** 竹身外描边 */
  outline: string;
  /** 节环整条用装饰色（9索红环） */
  solidAccent?: boolean;
}

/** 绿竹 */
const SOU_SKIN_GREEN: SouSkin = {
  body: SOU_BODY,
  light: SOU_BODY_LIGHT,
  dark: SOU_CAP,
  cap: SOU_CAP,
  capLight: SOU_CAP_LIGHT,
  ring: SOU_RING,
  accent: SOU_ACCENT,
  outline: SOU_OUTLINE,
};

/** 9索：绿竹 + 整条砖红节环 */
const SOU_SKIN_GREEN_RED_RING: SouSkin = {
  ...SOU_SKIN_GREEN,
  ring: SOU_ACCENT,
  solidAccent: true,
};

/** 5索正中：全红竹 */
const SOU_SKIN_RED: SouSkin = {
  body: SOU_ACCENT,
  light: SOU_RED_LIGHT,
  dark: SOU_RED_DARK,
  cap: SOU_RED_DARK,
  capLight: SOU_RED_CAP_LIGHT,
  ring: SOU_RED_RING,
  accent: SOU_RED_LIGHT,
  outline: SOU_RED_OUTLINE,
};

/**
 * 条子：立体竹节 —— 竹身竖向渐变（中间亮 #0a6b33、两侧暗 #003a12）
 *        + 横向节环（深绿 #0c3a21）+ 上下竹帽 + 深墨绿外描边
 */
function drawBamboo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  skin: SouSkin,
  rings = 1,
): void {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const r = Math.min(w / 2, h * 0.18);
  const capH = Math.max(1.4, h * 0.17);

  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();

  // 竹身：竖向渐变，中间亮两侧暗
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, skin.dark);
  grad.addColorStop(0.26, skin.body);
  grad.addColorStop(0.5, skin.light);
  grad.addColorStop(0.74, skin.body);
  grad.addColorStop(1, skin.dark);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // 上下竹帽
  ctx.fillStyle = skin.cap;
  for (const capY of [y + capH * 0.5, y + h - capH * 0.5]) {
    ctx.beginPath();
    ctx.ellipse(cx, capY, w / 2, capH * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 竹帽高光
  ctx.fillStyle = skin.capLight;
  for (const capY of [y + capH * 0.42, y + h - capH * 0.58]) {
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.14, capY, w * 0.16, capH * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 横向节环
  const ringH = Math.max(2.0, h * 0.2);
  for (let i = 0; i < rings; i++) {
    const t = rings === 1 ? 0.5 : 0.5 + (i - (rings - 1) / 2) * 0.3;
    const ry = y + h * t - ringH / 2;
    ctx.fillStyle = skin.ring;
    ctx.fillRect(x, ry, w, ringH);
    if (!skin.solidAccent) {
      // 深绿节环里的砖红装饰细线
      ctx.fillStyle = skin.accent;
      ctx.fillRect(x, ry + ringH * 0.4, w, Math.max(0.5, ringH * 0.24));
    }
    // 节环浅色高光细线，让竹节一眼可辨
    ctx.fillStyle = skin.light;
    ctx.fillRect(x, ry + ringH * 0.5 - 0.5, w, 1);
    // 节环上沿微高光 / 下沿暗线，拉开层次
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, ry, w, Math.max(0.35, ringH * 0.12));
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x, ry + ringH - Math.max(0.5, ringH * 0.24), w, Math.max(0.5, ringH * 0.24));
  }

  ctx.restore();

  // 竹身外描边
  ctx.lineWidth = Math.max(1.0, w * 0.12);
  ctx.strokeStyle = skin.outline;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();
}

/**
 * 一索：一只小鸟 —— 墨绿鸟身 + 砖红鸟喙/尾羽 + 白色高光眼睛
 * @param footY 脚底（竹顶）的纵坐标
 */
function drawBird(ctx: CanvasRenderingContext2D, cx: number, footY: number, s: number): void {
  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(s, s);

  // 尾羽（砖红，两层叠出深浅）
  ctx.fillStyle = SOU_RED_DARK;
  ctx.beginPath();
  ctx.moveTo(2.4, -9.2);
  ctx.quadraticCurveTo(9.2, -6.0, 9.8, 0.8);
  ctx.quadraticCurveTo(5.2, -1.6, 1.0, -5.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = SOU_ACCENT;
  ctx.beginPath();
  ctx.moveTo(2.0, -9.6);
  ctx.quadraticCurveTo(7.4, -7.0, 7.6, -0.8);
  ctx.quadraticCurveTo(4.4, -2.4, 0.6, -5.6);
  ctx.closePath();
  ctx.fill();

  // 腿（金色细杆，被鸟身压住上端）
  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 0.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1.4, -2.0);
  ctx.lineTo(-1.4, 0);
  ctx.moveTo(1.4, -2.0);
  ctx.lineTo(1.4, 0);
  ctx.stroke();

  // 鸟身（墨绿，带圆柱渐变）
  const bodyGrad = ctx.createLinearGradient(-4.4, -7.4, 4.4, -7.4);
  bodyGrad.addColorStop(0, '#052b12');
  bodyGrad.addColorStop(0.42, SOU_BODY_LIGHT);
  bodyGrad.addColorStop(0.78, SOU_BODY);
  bodyGrad.addColorStop(1, '#02200c');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0.1, -7.2, 4.3, 5.9, -0.14, 0, Math.PI * 2);
  ctx.fill();

  // 翅膀（更深的墨绿）+ 一道亮羽
  ctx.fillStyle = SOU_RING;
  ctx.beginPath();
  ctx.ellipse(-0.7, -6.6, 2.3, 4.3, 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,107,51,0.9)';
  ctx.beginPath();
  ctx.ellipse(-0.2, -8.7, 0.95, 2.1, 0.26, 0, Math.PI * 2);
  ctx.fill();

  // 鸟头
  const headGrad = ctx.createLinearGradient(-5.2, -13.4, 0.4, -13.4);
  headGrad.addColorStop(0, SOU_BODY);
  headGrad.addColorStop(0.45, SOU_BODY_LIGHT);
  headGrad.addColorStop(1, '#03200c');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(-2.4, -13.3, 2.7, 0, Math.PI * 2);
  ctx.fill();

  // 头冠（砖红）
  ctx.fillStyle = SOU_ACCENT;
  ctx.beginPath();
  ctx.moveTo(-3.7, -15.3);
  ctx.quadraticCurveTo(-2.9, -18.3, -0.7, -16.5);
  ctx.quadraticCurveTo(-2.1, -16.1, -3.7, -15.3);
  ctx.closePath();
  ctx.fill();

  // 鸟喙（砖红）
  ctx.fillStyle = SOU_ACCENT;
  ctx.beginPath();
  ctx.moveTo(-4.7, -14.0);
  ctx.lineTo(-7.9, -13.0);
  ctx.lineTo(-4.7, -12.2);
  ctx.closePath();
  ctx.fill();

  // 眼睛：白色高光 + 黑瞳
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-3.3, -14.2, 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(-3.5, -14.2, 0.48, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSou(ctx: CanvasRenderingContext2D, rank: number, x: number, y: number): void {
  if (rank === 1) {
    // 一索：小鸟站在一根短竹上
    const bx = x + TILE_W / 2;
    const footY = y + TILE_H - 16;
    drawBamboo(ctx, bx, footY + 6, 7.5, 12, SOU_SKIN_GREEN);
    drawBird(ctx, bx, footY, 1.2);
    return;
  }

  const pts = SOU_LAYOUTS[rank];
  if (!pts) return;
  const bar = SOU_BARS[rank] ?? [6, 9];

  for (let i = 0; i < pts.length; i++) {
    const px = x + PAD_X + BOX_W * pts[i][0];
    const py = y + PAD_TOP + BOX_H * pts[i][1];
    // 5索：四绿 + 正中全红；9索：绿竹配砖红节环
    const isRed = rank === 5 && i === 4;
    const skin = isRed ? SOU_SKIN_RED : rank === 9 ? SOU_SKIN_GREEN_RED_RING : SOU_SKIN_GREEN;
    drawBamboo(ctx, px, py, bar[0], bar[1], skin);
  }
}

/** 字牌框色：中=砖红 #b93c3c、發=墨绿 #004900 */
const HONOR_FRAME_COLOR: Record<number, string> = {
  5: RED,
  6: THEME.green,
  7: BLUE,
};

/**
 * 字牌：
 *  - 東南西北：深蓝 #142896 宋体字 + 偏移 (0,1) 的浅色浮雕阴影，字外不加框
 *  - 中：砖红 #b93c3c 字 + 砖红双线框
 *  - 發：墨绿 #004900 字 + 墨绿双线框
 *  - 白：红框留乳白不画字，框正中一个很淡的红色小菱形
 */
function drawHonor(ctx: CanvasRenderingContext2D, tile: Tile, x: number, y: number): void {
  const rank = rankOf(tile);
  const glyph = HONOR_GLYPHS[rank - 1] ?? '?';

  /** 衬线字体族：优先 macOS 宋体，依次回退到通用衬线字体 */
  const serifFamily = '"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';
  /** 东南西北字号 */
  const windSize = 25;
  /** 浅色浮雕阴影：在浅色牌面上托出笔画 */
  const embossColor = 'rgba(255,255,255,0.8)';
  const embossDy = 1;

  const cx = x + TILE_W / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  /* 东南西北：深蓝宋体字 + 浅色浮雕阴影，字外不加框 */
  if (rank <= 4) {
    const cy = y + TILE_H * 0.48;
    ctx.font = `bold ${windSize}px ${serifFamily}`;
    ctx.fillStyle = embossColor;
    ctx.fillText(glyph, cx, cy + embossDy);
    ctx.fillStyle = '#142896';
    ctx.fillText(glyph, cx, cy);
    return;
  }

  /* 中 / 發 / 白：外框内缩 4px 的双线彩框，框内留乳白 */
  const inset = 4;
  const fx = x + inset;
  const fy = y + inset;
  const fw = TILE_W - inset * 2;
  const fh = TILE_H - inset * 2;

  ctx.fillStyle = FACE_COLOR;
  roundRectPath(ctx, fx, fy, fw, fh, 2.5);
  ctx.fill();

  /* 中（砖红）/ 發（墨绿）：字与外框同色，内线半透明 */
  if (rank === 5 || rank === 6) {
    const color = HONOR_FRAME_COLOR[rank];
    const innerColor = rank === 5 ? 'rgba(185,60,60,0.5)' : 'rgba(0,73,0,0.5)';

    // 外线：1.6px 实色
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = color;
    roundRectPath(ctx, fx + 0.8, fy + 0.8, fw - 1.6, fh - 1.6, 2);
    ctx.stroke();
    // 内线：0.7px 半透明
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = innerColor;
    roundRectPath(ctx, fx + 3.4, fy + 3.4, fw - 6.8, fh - 6.8, 1.2);
    ctx.stroke();

    ctx.font = HONOR_FONT;
    ctx.fillStyle = color;
    ctx.fillText(glyph, cx, y + TILE_H * 0.52);
    return;
  }

  /* 白：正红 #d71e1e 双线框，框内留乳白不画字，框正中加很淡的红色小菱形 */
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#d71e1e';
  roundRectPath(ctx, fx + 0.9, fy + 0.9, fw - 1.8, fh - 1.8, 2);
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = 'rgba(215,30,30,0.5)';
  roundRectPath(ctx, fx + 3.8, fy + 3.8, fw - 7.6, fh - 7.6, 1.2);
  ctx.stroke();

  diamondPath(ctx, cx, y + TILE_H / 2, 3.6);
  ctx.fillStyle = 'rgba(215,30,30,0.16)';
  ctx.fill();
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = 'rgba(215,30,30,0.35)';
  ctx.stroke();
}

function drawContent(ctx: CanvasRenderingContext2D, tile: Tile, x: number, y: number): void {
  if (typeof tile !== 'string' || tile.length < 2) return;
  const suit = suitOf(tile);
  const rank = rankOf(tile);
  if (!Number.isFinite(rank) || rank < 1) return;

  if (suit === 'm') drawMan(ctx, rank, x, y);
  else if (suit === 'p') drawPin(ctx, rank, x, y);
  else if (suit === 's') drawSou(ctx, rank, x, y);
  else if (suit === 'z') drawHonor(ctx, tile, x, y);
}

export function drawTile(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  x: number,
  y: number,
  opts: TileOpts = {},
): void {
  const { faceDown = false, selected = false, dimmed = false, rotated = 0 } = opts;

  ctx.save();

  if (dimmed) ctx.globalAlpha = 0.45;

  if (rotated) {
    const cx = x + TILE_W / 2;
    const cy = y + TILE_H / 2;
    ctx.translate(cx, cy);
    ctx.rotate((rotated * Math.PI) / 180);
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
    // 选中态：2px 金色描边，不发光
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

function drawScaledTile(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tile: Tile,
  opts: TileOpts,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(MELD_SCALE, MELD_SCALE);
  ctx.translate(-TILE_W / 2, -TILE_H / 2);
  drawTile(ctx, tile, 0, 0, opts);
  ctx.restore();
}

export function drawMeld(
  ctx: CanvasRenderingContext2D,
  meld: Meld,
  x: number,
  y: number,
  rotated: 0 | 90 = 0,
): void {
  const w = TILE_W * MELD_SCALE;
  const h = TILE_H * MELD_SCALE;

  if (meld.concealed) {
    if (rotated === 90) {
      drawScaledTile(ctx, x + h / 2, y + w / 2, meld.tiles?.[0] ?? '', { faceDown: true, rotated: 90 });
    } else {
      drawScaledTile(ctx, x + w / 2, y + h / 2, meld.tiles?.[0] ?? '', { faceDown: true });
    }
    return;
  }

  const tiles = Array.isArray(meld.tiles) ? meld.tiles : [];
  const stacked = meld.type !== 'chi';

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
