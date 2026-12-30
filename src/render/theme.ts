export const THEME = {
  tableBg: '#0d2b23',
  tableEdge: '#c9a227',
  gold: '#c8a24a',
  tileFace: '#f7f2e2',
  tileBack: '#7d2126',
  tileSide: '#c9bfa8',
  ink: '#000000',
  red: '#b93c3c',
  green: '#004900',
  bamboo: '#004900',
};

export function drawTableBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const cw = Math.max(1, w);
  const ch = Math.max(1, h);
  const cx = cw / 2;
  const cy = ch / 2;

  ctx.save();

  const radius = Math.hypot(cw, ch) / 2;
  const felt = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  felt.addColorStop(0, '#17503f');
  felt.addColorStop(0.55, THEME.tableBg);
  felt.addColorStop(1, '#061712');
  ctx.fillStyle = felt;
  ctx.fillRect(0, 0, cw, ch);

  const inset = Math.max(6, Math.round(Math.min(cw, ch) * 0.025));
  ctx.strokeStyle = THEME.tableEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(inset, inset, cw - inset * 2, ch - inset * 2);
  ctx.lineWidth = 1;
  ctx.strokeRect(inset + 4, inset + 4, cw - (inset + 4) * 2, ch - (inset + 4) * 2);

  const vr = Math.min(cw, ch) * 0.42;
  const corners: Array<[number, number]> = [
    [0, 0],
    [cw, 0],
    [0, ch],
    [cw, ch],
  ];
  for (const [px, py] of corners) {
    const shade = ctx.createRadialGradient(px, py, 0, px, py, vr);
    shade.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(px === 0 ? 0 : px - vr, py === 0 ? 0 : py - vr, vr, vr);
  }

  ctx.restore();
}
