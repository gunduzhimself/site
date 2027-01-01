/**
 * One persistent snake for the header navigation.
 *
 * A single SVG layer in the header (kept alive across client-side navigations
 * with transition:persist). Its path is redrawn from a wave function, so the
 * visible ink is a window that slides along one continuous wavy track: the
 * snake crawls from one nav item to the next instead of a per-item underline
 * appearing and disappearing.
 */

type Pt = { x: number; y: number };

type Geo = {
  key: string;
  x0: number;
  x1: number;
  y: number;
  boxLeft: number;
  boxTop: number;
  boxRight: number;
  boxBottom: number;
};

type Curve = { points: Pt[]; cum: number[]; total: number };

const CFG = {
  amp: 2.6,
  lambda: 17,
  amp2: 0.6,
  lambda2: 43,
  phase: 0.9,
  phase2: 2.2,
  entranceMs: 1500,
  travelMs: 760,
  returnMs: 1050,
  hoverDelayMs: 90,
  sample: 1.2,
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function waveOffset(s: number) {
  return (
    CFG.amp * Math.sin((s / CFG.lambda) * Math.PI * 2 + CFG.phase) +
    CFG.amp2 * Math.sin((s / CFG.lambda2) * Math.PI * 2 + CFG.phase2)
  );
}

function polyline(points: Pt[]): Curve {
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  return { points, cum, total: cum[cum.length - 1] ?? 0 };
}

/** Catmull-Rom spline through the waypoints, resampled at about 2px. */
function smoothThrough(wps: Pt[], step = 2): Pt[] {
  if (wps.length < 2) return wps.slice();
  const pts: Pt[] = [];
  const P = [wps[0], ...wps, wps[wps.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1];
    const p1 = P[i];
    const p2 = P[i + 1];
    const p3 = P[i + 2];
    const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
    const n = Math.max(2, Math.ceil(segLen / step));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const t2 = t * t;
      const t3 = t2 * t;
      pts.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y:
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  pts.push(wps[wps.length - 1]);
  return pts;
}

function pointAt(curve: Curve, s: number): { p: Pt; n: Pt } {
  const { points, cum, total } = curve;
  const target = Math.max(0, Math.min(total, s));
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= target) lo = mid;
    else hi = mid;
  }
  const a = points[lo];
  const b = points[hi];
  const span = cum[hi] - cum[lo] || 1;
  const t = (target - cum[lo]) / span;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    p: { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) },
    n: { x: -dy / len, y: dx / len },
  };
}

/** The visible snake body: the wave over [s0, s1], flattened to a taper at both ends. */
function drawWindow(path: SVGPathElement, curve: Curve, s0: number, s1: number) {
  const total = curve.total;
  const a = Math.max(0, Math.min(total, s0));
  const b = Math.max(0, Math.min(total, s1));
  const len = b - a;
  if (len < 0.9) {
    path.setAttribute("d", "");
    return;
  }
  const taper = Math.min(9, len * 0.32);
  const n = Math.max(2, Math.ceil(len / CFG.sample));
  let d = "";
  for (let i = 0; i <= n; i++) {
    const s = a + (len * i) / n;
    const { p, n: nrm } = pointAt(curve, s);
    const env = smooth(clamp01(Math.min((s - a) / taper, (b - s) / taper)));
    const off = waveOffset(s) * env;
    d += `${i === 0 ? "M" : "L"}${(p.x + nrm.x * off).toFixed(2)} ${(p.y + nrm.y * off).toFixed(2)}`;
  }
  path.setAttribute("d", d);
}

function straight(a: Pt, b: Pt): Curve {
  return polyline(smoothThrough([a, b], 2));
}

type Engine = {
  layer: HTMLElement;
  path: SVGPathElement;
  geo: Geo | null;
  base: Curve | null;
  window: [number, number] | null;
  raf: number;
  hoverTimer: number;
  targetKey: string | null;
};

const layerEl = () => document.getElementById("nav-snake") as HTMLElement | null;
const pathEl = () => document.getElementById("nav-snake-path") as SVGPathElement | null;

const engineOf = (layer: HTMLElement): Engine => {
  const anyLayer = layer as HTMLElement & { __snake?: Engine };
  if (!anyLayer.__snake) {
    anyLayer.__snake = {
      layer,
      path: pathEl() as SVGPathElement,
      geo: null,
      base: null,
      window: null,
      raf: 0,
      hoverTimer: 0,
      targetKey: null,
    };
  }
  anyLayer.__snake.path = pathEl() as SVGPathElement;
  return anyLayer.__snake;
};

function navItems(): HTMLElement[] {
  const ul = document.getElementById("menu-items");
  if (!ul) return [];
  return Array.from(ul.querySelectorAll<HTMLElement>(":scope > li > a, :scope > li > button"));
}

function itemKey(el: HTMLElement) {
  return el.getAttribute("href") ?? el.id ?? el.getAttribute("aria-label") ?? "";
}

function activeItem(): HTMLElement | null {
  const items = navItems();
  return (
    items.find(el => el.classList.contains("active-nav")) ??
    items.find(el => el.getAttribute("aria-current") === "page") ??
    null
  );
}

/** Ink box for one nav item, in layer coordinates. */
function geoFor(el: HTMLElement, layer: HTMLElement): Geo {
  const layerRect = layer.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const padStart = parseFloat(cs.paddingInlineStart) || 0;
  const padEnd = parseFloat(cs.paddingInlineEnd) || 0;
  const icon = el.querySelector<SVGElement>("svg");
  const iconRect = icon?.getBoundingClientRect();

  let left: number;
  let right: number;
  let baseline: number;

  if (iconRect && iconRect.width > 0 && iconRect.width <= 30) {
    left = iconRect.left;
    right = iconRect.right;
    baseline = iconRect.bottom + 4;
  } else {
    left = elRect.left + padStart;
    right = elRect.right - padEnd;
    baseline = elRect.bottom + 5.5;
  }

  return {
    key: itemKey(el),
    x0: left - layerRect.left,
    x1: right - layerRect.left,
    y: baseline - layerRect.top,
    boxLeft: left - layerRect.left,
    boxTop: elRect.top + (parseFloat(cs.paddingTop) || 0) - layerRect.top,
    boxRight: right - layerRect.left,
    boxBottom: elRect.bottom - (parseFloat(cs.paddingBottom) || 0) - layerRect.top,
  };
}

function restingCurve(geo: Geo): Curve {
  return straight({ x: geo.x0, y: geo.y }, { x: geo.x1, y: geo.y });
}

const INK_KEY = "navSnakeInk";

function saveInk(geo: Geo | null) {
  if (!geo) return;
  try {
    sessionStorage.setItem(
      INK_KEY,
      JSON.stringify({ key: geo.key, x0: geo.x0, x1: geo.x1, y: geo.y, at: Date.now() })
    );
  } catch {
    /* private mode */
  }
}

function readInk(): Geo | null {
  try {
    const raw = sessionStorage.getItem(INK_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { key: string; x0: number; x1: number; y: number; at: number };
    if (typeof v.x1 !== "number" || Date.now() - v.at > 6000) return null;
    return {
      key: v.key,
      x0: v.x0,
      x1: v.x1,
      y: v.y,
      boxLeft: v.x0,
      boxTop: v.y,
      boxRight: v.x1,
      boxBottom: v.y,
    };
  } catch {
    return null;
  }
}

function renderRest(eng: Engine, geo: Geo) {
  const base = restingCurve(geo);
  eng.base = base;
  eng.window = [0, base.total];
  eng.geo = geo;
  drawWindow(eng.path, base, 0, base.total);
  saveInk(geo);
}

const dbg = (entry: Record<string, unknown>) => {
  const w = window as unknown as { __snakeDbg?: Record<string, unknown>[] };
  (w.__snakeDbg ||= []).push({ at: Math.round(performance.now()), ...entry });
};

function animateWindow(
  eng: Engine,
  curve: Curve,
  from: [number, number],
  to: [number, number],
  ms: number,
  headLead: number,
  done?: () => void
) {
  dbg({ k: "anim", from, to, total: curve.total, ms });
  cancelAnimationFrame(eng.raf);
  eng.base = curve;
  const t0 = performance.now();
  const step = (now: number) => {
    const t = clamp01((now - t0) / ms);
    const head = lerp(from[1], to[1], easeOut(t));
    const tail = lerp(from[0], to[0], easeInOut(clamp01((t - headLead) / (1 - headLead))));
    eng.window = [tail, head];
    drawWindow(eng.path, curve, tail, head);
    if (t < 1) {
      eng.raf = requestAnimationFrame(step);
    } else {
      eng.window = to;
      drawWindow(eng.path, curve, to[0], to[1]);
      eng.raf = 0;
      if (eng.geo) saveInk(eng.geo);
      done?.();
    }
  };
  eng.raf = requestAnimationFrame(step);
}

/** Travel: one base curve from the current ink box to the target ink box. */
function travelTo(eng: Engine, target: Geo, ms: number) {
  const from = eng.geo;
  if (!from || reducedMotion()) {
    renderRest(eng, target);
    return;
  }
  const fromCentre = (from.x0 + from.x1) / 2;
  const toCentre = (target.x0 + target.x1) / 2;
  const sameRow = Math.abs(target.y - from.y) < 6;
  const toTheRight = toCentre >= fromCentre;
  const wFrom = Math.max(6, from.x1 - from.x0);
  const wTo = Math.max(6, target.x1 - target.x0);

  let wps: Pt[];
  if (sameRow) {
    wps = toTheRight
      ? [
          { x: from.x0, y: from.y },
          { x: target.x1, y: target.y },
        ]
      : [
          { x: from.x1, y: from.y },
          { x: target.x0, y: target.y },
        ];
  } else {
    const start = toTheRight ? from.x1 : from.x0;
    const end = toTheRight ? target.x0 : target.x1;
    wps = [
      { x: start, y: from.y },
      { x: lerp(start, end, 0.5), y: lerp(from.y, target.y, 0.5) },
      { x: end, y: target.y },
    ];
  }

  const curve = polyline(smoothThrough(wps, 2));
  dbg({ k: "travel", from: [from.x0, from.x1], target: [target.x0, target.x1], total: curve.total });
  const srcWindow: [number, number] = [0, Math.min(wFrom, curve.total)];
  const dstWindow: [number, number] = [Math.max(0, curve.total - wTo), curve.total];
  const startWindow = srcWindow;

  eng.geo = target;
  animateWindow(eng, curve, startWindow, dstWindow, ms, 0.14, () => {
    eng.geo = target;
    eng.window = dstWindow;
  });
}

/** Entrance: a serpentine from above the header that hooks in under the label. */
function entrance(eng: Engine, geo: Geo) {
  const rest = restingCurve(geo);
  if (reducedMotion()) {
    renderRest(eng, geo);
    return;
  }

  const layerRect = eng.layer.getBoundingClientRect();
  const roomLeft = geo.boxLeft;
  const roomRight = layerRect.width - geo.boxRight;
  const useLeft = roomLeft >= roomRight;
  const corridor = useLeft ? geo.boxLeft - 20 : geo.boxRight + 20;
  const sway = 5;
  const yStart = Math.max(-10, geo.boxTop - 66);
  const yEnd = geo.y - 6;

  const wps: Pt[] = [];
  const legs = 3;
  for (let i = 0; i < legs; i++) {
    wps.push({
      x: corridor + (i % 2 === 0 ? sway : -sway),
      y: lerp(yStart, yEnd, (i + 0.35) / legs),
    });
  }
  const entry: Pt = useLeft ? { x: geo.x0, y: geo.y } : { x: geo.x1, y: geo.y };
  wps.push({ x: lerp(corridor, entry.x, 0.55), y: geo.y - 2.2 });
  wps.push(entry);
  wps.push(useLeft ? { x: geo.x1, y: geo.y } : { x: geo.x0, y: geo.y });

  const raw = smoothThrough(wps, 2);
  const box = { l: geo.boxLeft - 7, r: geo.boxRight + 7, t: geo.boxTop - 5, b: geo.boxBottom + 5 };
  const cleared = raw.map(pt => {
    const insideX = pt.x > box.l && pt.x < box.r;
    const insideY = pt.y > box.t && pt.y < box.b;
    if (insideX && insideY) {
      return { x: useLeft ? box.l : box.r, y: pt.y };
    }
    return pt;
  });
  const base = polyline(cleared);
  const dst: [number, number] = [Math.max(0, base.total - rest.total), base.total];

  eng.geo = geo;
  eng.base = base;
  eng.window = [0, 0];
  animateWindow(eng, base, [0, 0], dst, CFG.entranceMs, 0.52, () => {
    eng.window = dst;
  });
}

function retract(eng: Engine) {
  if (!eng.geo || !eng.base || !eng.window) return;
  const curve = eng.base;
  const current = eng.window;
  const centre = (current[0] + current[1]) / 2;
  if (reducedMotion()) {
    eng.path.setAttribute("d", "");
    eng.geo = null;
    return;
  }
  eng.targetKey = null;
  animateWindow(eng, curve, current, [centre, centre], 420, 0.5, () => {
    eng.path.setAttribute("d", "");
    eng.geo = null;
  });
}

function sync(eng: Engine) {
  // Mid-swap the nav is briefly absent; keep the ink instead of clearing it.
  if (!document.getElementById("menu-items")) return;
  const active = activeItem();
  if (!active) {
    eng.path.setAttribute("d", "");
    eng.geo = null;
    eng.targetKey = null;
    return;
  }
  const geo = geoFor(active, eng.layer);
  if (geo.x1 - geo.x0 < 4) {
    // The nav is collapsed (mobile menu closed): nothing to sit under.
    cancelAnimationFrame(eng.raf);
    eng.raf = 0;
    eng.path.setAttribute("d", "");
    eng.geo = null;
    eng.targetKey = null;
    return;
  }
  dbg({ k: "sync", key: geo.key, raf: eng.raf, hasGeo: !!eng.geo });
  eng.targetKey = geo.key;

  if (eng.geo) {
    if (eng.geo.key !== geo.key) travelTo(eng, geo, CFG.travelMs);
    else if (eng.raf === 0) renderRest(eng, geo);
    return;
  }

  // Fresh element for this page: pick the ink up where it was left and crawl on.
  const previous = readInk();
  if (previous) {
    if (previous.key === geo.key) {
      renderRest(eng, geo);
      return;
    }
    eng.geo = previous;
    const base = restingCurve(previous);
    eng.base = base;
    eng.window = [0, base.total];
    drawWindow(eng.path, base, 0, base.total);
    travelTo(eng, geo, CFG.travelMs);
    return;
  }

  entrance(eng, geo);
}

function bindHover(eng: Engine) {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  navItems().forEach(el => {
    el.addEventListener("mouseenter", () => {
      window.clearTimeout(eng.hoverTimer);
      const geo = geoFor(el, eng.layer);
      if (eng.geo && eng.geo.key === geo.key) return;
      eng.hoverTimer = window.setTimeout(() => {
        eng.targetKey = geo.key;
        travelTo(eng, geo, CFG.travelMs);
      }, CFG.hoverDelayMs);
    });
  });
  document.getElementById("menu-items")?.addEventListener("mouseleave", () => {
    window.clearTimeout(eng.hoverTimer);
    const active = activeItem();
    if (!active) return;
    const geo = geoFor(active, eng.layer);
    if (eng.geo && eng.geo.key === geo.key) return;
    eng.targetKey = geo.key;
    travelTo(eng, geo, CFG.returnMs);
  });
}

function init() {
  const layers = document.querySelectorAll("#nav-snake");
  layers.forEach((el, index) => {
    if (index > 0) el.remove();
  });
  const layer = layerEl();
  const path = pathEl();
  if (!layer || !path) return;
  const eng = engineOf(layer);
  eng.path = path;

  const flagged = layer as HTMLElement & { __snakeBound?: boolean };
  if (!flagged.__snakeBound) {
    flagged.__snakeBound = true;
    bindHover(eng);

    const ul = document.getElementById("menu-items");
    const reposition = () => {
      const active = activeItem();
      if (!active) return;
      const geo = geoFor(active, eng.layer);
      if (geo.x1 - geo.x0 < 4) return;
      if (!eng.geo) {
        // the mark was cleared while the nav was collapsed: place it, do not re-enter
        renderRest(eng, geo);
        return;
      }
      if (eng.geo.key === geo.key) {
        // same item, just re-measure (menu opened, viewport resized)
        if (eng.raf === 0) renderRest(eng, geo);
        return;
      }
      sync(eng);
    };
    if (ul && "ResizeObserver" in window) {
      let raf = 0;
      new ResizeObserver(() => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(reposition);
      }).observe(ul);
    }
    document.getElementById("menu-btn")?.addEventListener("click", () => {
      window.setTimeout(reposition, 460);
    });
    window.addEventListener("resize", reposition);
  }

  sync(eng);
}

document.addEventListener("astro:page-load", init);
