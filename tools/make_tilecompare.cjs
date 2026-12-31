const fs = require('fs');
const DIR = '/home/agentuser/projects/shanghai-mahjong';
// 用 esbuild 把 tile.ts 打成一个可在 node 里跑的小 bundle（canvas 用轻量 mock 不行，改用浏览器渲染更准）
// 这里直接生成一个 html，把 34 种牌各画 3 次：正常大小 / 2 倍放大
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body{background:#0d2b23;color:#fff;font-family:sans-serif;margin:0;padding:10px}
#wrap{display:flex;flex-wrap:wrap;gap:10px}
.row{display:flex;gap:6px;align-items:flex-end;margin-bottom:12px}
.lbl{font-size:12px;width:40px}
</style></head><body>
<div id="root"></div>
<script type="module" src="/src/_tiledump.ts"></script>
</body></html>`;
fs.writeFileSync(DIR + '/tilecompare.html', html);

const ts = `import { drawTile } from './render/tile';
const SUITS: Array<[string,string]> = [['m','万'],['p','筒'],['s','条']];
const root = document.getElementById('root')!;
const cv = document.createElement('canvas');
const DPR = 2;
const W = 1280, H = 900;
cv.width = W * DPR; cv.height = H * DPR;
cv.style.width = W + 'px'; cv.style.height = H + 'px';
root.appendChild(cv);
const ctx = cv.getContext('2d')!;
ctx.scale(DPR, DPR);
ctx.fillStyle = '#0d2b23';
ctx.fillRect(0, 0, W, H);

// 3 张一排：原尺寸(34x46) x2 放大
let y = 20;
for (const [s, name] of SUITS) {
  for (let r = 1; r <= 9; r++) {
    const tile = s + r;
    // 原尺寸
    drawTile(ctx, tile as any, 20 + (r - 1) * 100, y, {});
  }
  y += 60;
}
// 放大版：2.6 倍
const ZOOM = 2.6;
ctx.save();
ctx.translate(20, 210);
ctx.scale(ZOOM, ZOOM);
for (let r = 1; r <= 9; r++) {
  drawTile(ctx, ('p' + r) as any, (r - 1) * 40, 0, {});
  drawTile(ctx, ('s' + r) as any, (r - 1) * 40, 60, {});
  drawTile(ctx, ('m' + r) as any, (r - 1) * 40, 120, {});
}
ctx.restore();
document.title = 'READY';
`;
fs.writeFileSync(DIR + '/src/_tiledump.ts', ts);
console.log('written');
