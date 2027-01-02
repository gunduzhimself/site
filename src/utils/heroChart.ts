export type BtcDay = { t: string; o: number; h: number; l: number; c: number };

export function heroChartSvg(days: BtcDay[]): string {
  const W = 600;
  const H = 260;
  const padX = 6;
  const padY = 14;
  const hi = Math.max(...days.map(d => d.h));
  const lo = Math.min(...days.map(d => d.l));
  const span = hi - lo || 1;
  const y = (v: number) => padY + ((hi - v) / span) * (H - padY * 2);
  const step = (W - padX * 2) / days.length;
  const bw = Math.max(2, step * 0.64);
  const parts: string[] = [];
  const maPts: string[] = [];
  days.forEach((d, i) => {
    const cx = padX + step * i + step / 2;
    const up = d.c >= d.o;
    const top = y(Math.max(d.o, d.c));
    const bot = y(Math.min(d.o, d.c));
    const h = Math.max(1, bot - top);
    parts.push(
      `<line x1="${cx.toFixed(1)}" y1="${y(d.h).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${y(d.l).toFixed(1)}"/>`,
      `<rect x="${(cx - bw / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" class="${up ? "hc-up" : "hc-dn"}"/>`
    );
    if (i >= 9) {
      const win = days.slice(i - 9, i + 1);
      const avg = win.reduce((s, x) => s + x.c, 0) / win.length;
      maPts.push(`${cx.toFixed(1)},${y(avg).toFixed(1)}`);
    }
  });
  return `<svg class="hero-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><g class="hc-candles">${parts.join("")}</g><polyline class="hc-ma" points="${maPts.join(" ")}"/></svg>`;
}
