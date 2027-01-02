export type BtcMinute = { t: string; o: number; h: number; l: number; c: number; v?: number };

function series(days: BtcMinute[], W: number, H: number): string {
  const padX = 4;
  const padY = 12;
  const hi = Math.max(...days.map(d => d.h));
  const lo = Math.min(...days.map(d => d.l));
  const span = hi - lo || 1;
  const y = (v: number) => padY + ((hi - v) / span) * (H - padY * 2);
  const step = (W - padX * 2) / days.length;
  const bw = Math.max(1.6, step * 0.62);
  const parts: string[] = [];
  const maPts: string[] = [];
  const areaPts: string[] = [];
  const grid: string[] = [];
  for (let g = 0; g <= 4; g++) {
    const gy = padY + ((H - padY * 2) * g) / 4;
    grid.push(`<line class="hc-grid" x1="0" y1="${gy.toFixed(1)}" x2="${W}" y2="${gy.toFixed(1)}"/>`);
  }
  const maxV = Math.max(1, ...days.map(d => d.v || 0));
  const vol: string[] = [];
  days.forEach((d, i) => {
    const cx = padX + step * i + step / 2;
    const up = d.c >= d.o;
    const top = y(Math.max(d.o, d.c));
    const bot = y(Math.min(d.o, d.c));
    const h = Math.max(0.8, bot - top);
    parts.push(
      `<line class="${up ? "hc-up" : "hc-dn"}" x1="${cx.toFixed(1)}" y1="${y(d.h).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${y(d.l).toFixed(1)}"/>`,
      `<rect x="${(cx - bw / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" class="${up ? "hc-up" : "hc-dn"}"/>`
    );
    if (d.v) {
      const vh = Math.max(0.6, ((d.v / maxV) * H * 0.16));
      vol.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${(H - vh).toFixed(1)}" width="${bw.toFixed(1)}" height="${vh.toFixed(1)}" class="hc-vol ${up ? "hc-up" : "hc-dn"}"/>`);
    }
    areaPts.push(`${cx.toFixed(1)},${y(d.c).toFixed(1)}`);
    if (i >= 9) {
      const win = days.slice(i - 9, i + 1);
      const avg = win.reduce((s, x) => s + x.c, 0) / win.length;
      maPts.push(`${cx.toFixed(1)},${y(avg).toFixed(1)}`);
    }
  });
  const area = `<path class="hc-area" d="M${areaPts[0]} L${areaPts.join(" L")} L${(padX + step * (days.length - 1) + step / 2).toFixed(1)},${H} L${(padX + step / 2).toFixed(1)},${H} Z"/>`;
  return `<g class="hc-gridlines">${grid.join("")}</g>${area}<g class="hc-vols">${vol.join("")}</g><g class="hc-candles">${parts.join("")}</g><polyline class="hc-ma" points="${maPts.join(" ")}"/>`;
}

// Two copies side by side so a 50% slide loops seamlessly.
export function heroChartSvg(days: BtcMinute[]): string {
  const W = 600;
  const H = 260;
  const a = series(days, W, H);
  const b = series(days, W, H);
  return `<svg class="hero-chart-svg" viewBox="0 0 ${W * 2} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><g class="hc-track">${a}<g transform="translate(${W} 0)">${b}</g></g></svg>`;
}
