import { drawTile, TILE_W, TILE_H } from './render/tile';
import { tileLabel, type Tile } from './tiles/tiles';

const TILES: Tile[] = [];
for (let i = 1; i <= 9; i++) TILES.push(`m${i}`);
for (let i = 1; i <= 9; i++) TILES.push(`p${i}`);
for (let i = 1; i <= 9; i++) TILES.push(`s${i}`);
TILES.push('z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7');

const SCALE = 2.2;
const PAD = 18;
const CELL_W = TILE_W * SCALE + 26;
const CELL_H = TILE_H * SCALE + 34;
const COLS = 10;

function drawOne(ctx: CanvasRenderingContext2D, t: Tile, ox: number, oy: number) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(SCALE, SCALE);
  drawTile(ctx, t, 0, 0);
  ctx.restore();
  ctx.fillStyle = '#555';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(tileLabel(t), ox + (TILE_W * SCALE) / 2, oy + TILE_H * SCALE + 16);
}

function render(canvas: HTMLCanvasElement, mode: 'gray' | 'green') {
  const rows = Math.ceil(TILES.length / COLS);
  canvas.width = COLS * CELL_W + PAD;
  canvas.height = rows * CELL_H + PAD * 2;
  const ctx = canvas.getContext('2d')!;
  if (mode === 'green') {
    const g = ctx.createRadialGradient(
      canvas.width / 2, canvas.height / 2, 20,
      canvas.width / 2, canvas.height / 2, canvas.width * 0.7,
    );
    g.addColorStop(0, '#164c3d');
    g.addColorStop(1, '#061712');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = '#e8e8e8';
  }
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  TILES.forEach((t, i) => {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    drawOne(ctx, t, PAD + c * CELL_W, PAD + r * CELL_H);
  });
}

const gray = document.getElementById('gray') as HTMLCanvasElement;
const green = document.getElementById('green') as HTMLCanvasElement;
render(gray, 'gray');
render(green, 'green');
(document.body as HTMLElement).dataset.ready = '1';
