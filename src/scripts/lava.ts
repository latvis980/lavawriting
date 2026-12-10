// The lava from the app, for one box on a web page.
//
// Ported from Lava's src/lava/renderer.ts (Lava repo), which follows "Lava frame
// rules" in its docs/PLAN.md: slow, eased, never behind the text, easy to pause,
// and no drawing at all when nothing on screen changes. Differences from the app:
// - it fills its box (not the window), and draws around one paper sheet inside it;
// - it stops when the box is scrolled out of view or the tab is hidden;
// - "Reduce motion" starts it paused: one still picture, no movement.
// Keep the per-pixel loops free of closures and allocations (see the app's CLAUDE.md).

type RGB = [number, number, number];
interface Palette { liquid: string; blobs: [string, string, string, string] }

const DUSK: { light: Palette; dark: Palette } = {
  light: { liquid: '#F6ECE5', blobs: ['#EE7B5F', '#F3AE5E', '#E2738F', '#F59E86'] },
  dark: { liquid: '#1D1614', blobs: ['#D35B3C', '#DA8B36', '#C24E6E', '#DD7458'] },
};
const SPEED = 14;        // CSS px per second along the frame ("slow" in the app)
const STRENGTH = 0.72;   // "soft" in the app
const FRAME_MS = 1000 / 30;
const CLUSTERS = [3, 3, 2, 3, 2, 3, 2, 2];
const LONERS = 2;
const BLOB_COUNT = CLUSTERS.reduce((a, b) => a + b, 0) + LONERS;
const TAU = Math.PI * 2;
const KERNEL_NORM = 1 / 0.421875;
const SHEET_RADIUS = 16;

const hexToRgb = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const ease = (c: number, t: number, dt: number, tau: number) => c + (t - c) * (1 - Math.exp(-dt / tau));
const smooth = (e0: number, e1: number, x: number) => {
  let t = (x - e0) / (e1 - e0);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
};

function mulberry32(a: number) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Blob {
  p: number; v: number; dir: number;
  modP: number; modPh: number;
  wobA: number; wobP: number; wobPh: number;
  k: number; brP: number; brPh: number;
  e: number; col: number;
}

function makeBlobs(): Blob[] {
  const rand = mulberry32(1837);
  const make = (p: number, v: number, dir: number, col: number): Blob => ({
    p, v, dir,
    modP: 26 + rand() * 30, modPh: rand() * TAU,
    wobA: 0.08 + rand() * 0.24, wobP: 17 + rand() * 26, wobPh: rand() * TAU,
    k: 0.34 + rand() * 0.3, brP: 13 + rand() * 19, brPh: rand() * TAU,
    e: 1 + rand() * 0.35,
    col,
  });
  const blobs: Blob[] = [];
  CLUSTERS.forEach((size, c) => {
    const center = (c + 0.2 + rand() * 0.5) / CLUSTERS.length;
    const v = 0.7 + rand() * 0.6;
    for (let j = 0; j < size; j++) blobs.push(make(center + (j - (size - 1) / 2) * 0.012, v, 1, (c + j) % 4));
  });
  for (let j = 0; j < LONERS; j++) blobs.push(make((j + 0.5) / LONERS, 0.5 + rand() * 0.3, -1, j % 4));
  return blobs;
}

interface Rect { left: number; top: number; right: number; bottom: number }
interface Geometry {
  W: number; H: number; sheet: Rect;
  l: number; t: number; rr: number; bb: number;
  x0: number; x1: number; y0: number; y1: number;
  R: number; sideV: number; sideH: number; arc: number; L: number;
}
interface PathPoint { x: number; y: number; nx: number; ny: number; band: number }

function arcPoint(cx: number, cy: number, R: number, a: number, u: number, bandA: number, bandB: number): PathPoint {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: cx + R * c, y: cy - R * s, nx: c, ny: -s, band: bandA + (bandB - bandA) * u };
}

function pathAt(g: Geometry, s: number): PathPoint {
  s = ((s % g.L) + g.L) % g.L;
  if (s < g.sideV) return { x: g.x1, y: g.y1 - g.R - s, nx: 1, ny: 0, band: g.rr };
  s -= g.sideV;
  if (s < g.arc) { const u = s / g.arc; return arcPoint(g.x1 - g.R, g.y0 + g.R, g.R, (u * Math.PI) / 2, u, g.rr, g.t); }
  s -= g.arc;
  if (s < g.sideH) return { x: g.x1 - g.R - s, y: g.y0, nx: 0, ny: -1, band: g.t };
  s -= g.sideH;
  if (s < g.arc) { const u = s / g.arc; return arcPoint(g.x0 + g.R, g.y0 + g.R, g.R, Math.PI / 2 + (u * Math.PI) / 2, u, g.t, g.l); }
  s -= g.arc;
  if (s < g.sideV) return { x: g.x0, y: g.y0 + g.R + s, nx: -1, ny: 0, band: g.l };
  s -= g.sideV;
  if (s < g.arc) { const u = s / g.arc; return arcPoint(g.x0 + g.R, g.y1 - g.R, g.R, Math.PI + (u * Math.PI) / 2, u, g.l, g.bb); }
  s -= g.arc;
  if (s < g.sideH) return { x: g.x0 + g.R + s, y: g.y1, nx: 0, ny: 1, band: g.bb };
  s -= g.sideH;
  const u = Math.min(1, s / g.arc);
  return arcPoint(g.x1 - g.R, g.y1 - g.R, g.R, 1.5 * Math.PI + (u * Math.PI) / 2, u, g.bb, g.rr);
}

export class WebLava {
  private ctx: CanvasRenderingContext2D;
  private blobs = makeBlobs();
  private dark: boolean;
  private paused: boolean;
  private visible = true;

  private W = 1; private H = 1;
  private w = 1; private h = 1; private px = 1;
  private img!: ImageData;
  private field!: Float32Array; private accR!: Float32Array; private accG!: Float32Array; private accB!: Float32Array;
  private liqR!: Float32Array; private liqG!: Float32Array; private liqB!: Float32Array;

  private target = { liquid: [0, 0, 0] as RGB, blobs: [] as RGB[], hi: 0 };
  private cur = { liquid: null as RGB | null, blobs: null as RGB[] | null, hi: 0 };
  private simT = 0;
  private speedCur = 0;

  private running = false;
  private lastT = 0;
  private lastDraw = 0;
  private awakeUntil = 0;
  private lastKey = '';
  private observers: { disconnect(): void }[] = [];
  private media: MediaQueryList;

  constructor(private box: HTMLElement, private canvas: HTMLCanvasElement, private sheet: HTMLElement, opts: { paused: boolean }) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas is not available');
    this.ctx = ctx;
    this.paused = opts.paused;
    this.media = window.matchMedia('(prefers-color-scheme: dark)');
    this.dark = this.media.matches;
    this.media.addEventListener('change', this.onScheme);
    // Start somewhere along the loop, so the picture isn't the same on every visit.
    this.simT = (Date.now() / 1000) % 600;
    const turn = (Date.now() / 1000 / 97) % 1;
    for (const b of this.blobs) b.p = (b.p + turn) % 1;

    this.resize();
    this.setTargets();
    const ro = new ResizeObserver(() => { this.resize(); this.wake(600); });
    ro.observe(box);
    const io = new IntersectionObserver((entries) => {
      this.visible = entries[entries.length - 1].isIntersecting;
      if (this.visible) this.wake(400);
    });
    io.observe(box);
    this.observers.push(ro, io);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.wake(1200);
  }

  get isPaused() { return this.paused; }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.wake(400);
  }

  destroy() {
    this.running = false;
    this.observers.forEach((o) => o.disconnect());
    this.media.removeEventListener('change', this.onScheme);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private onScheme = () => { this.dark = this.media.matches; this.setTargets(); this.wake(1100); };
  private onVisibility = () => {
    if (document.hidden) return;
    requestAnimationFrame(() => requestAnimationFrame(() => this.wake(400)));
  };

  private wake(ms: number) {
    const now = performance.now();
    this.awakeUntil = Math.max(this.awakeUntil, now + ms);
    if (!this.running && !document.hidden && this.visible) {
      this.running = true;
      this.lastT = now;
      requestAnimationFrame(this.tick);
    }
  }

  private setTargets() {
    const pal = DUSK[this.dark ? 'dark' : 'light'];
    this.target.liquid = hexToRgb(pal.liquid);
    this.target.blobs = pal.blobs.map(hexToRgb);
    this.target.hi = this.dark ? 0.1 : 0.16;
    if (!this.cur.liquid || !this.cur.blobs) {
      this.cur.liquid = [...this.target.liquid];
      this.cur.blobs = this.target.blobs.map((c) => [...c] as RGB);
      this.cur.hi = this.target.hi;
    }
  }

  private resize() {
    const r = this.box.getBoundingClientRect();
    const W = Math.max(1, r.width), H = Math.max(1, r.height);
    this.W = W; this.H = H;
    const scale = Math.max(2.25, W / 480, H / 480);
    this.w = Math.max(1, Math.ceil(W / scale));
    this.h = Math.max(1, Math.ceil(H / scale));
    this.px = this.w / W;
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    const n = this.w * this.h;
    this.img = this.ctx.createImageData(this.w, this.h);
    this.field = new Float32Array(n);
    this.accR = new Float32Array(n);
    this.accG = new Float32Array(n);
    this.accB = new Float32Array(n);
    this.liqR = new Float32Array(this.h);
    this.liqG = new Float32Array(this.h);
    this.liqB = new Float32Array(this.h);
  }

  private geometry(): Geometry {
    const W = this.W, H = this.H;
    const b = this.box.getBoundingClientRect(), s = this.sheet.getBoundingClientRect();
    const sheet = { left: s.left - b.left, top: s.top - b.top, right: s.right - b.left, bottom: s.bottom - b.top };
    const l = Math.max(sheet.left, 1), t = Math.max(sheet.top, 1);
    const rr = Math.max(W - sheet.right, 1), bb = Math.max(H - sheet.bottom, 1);
    const x0 = l / 2, x1 = W - rr / 2, y0 = t / 2, y1 = H - bb / 2;
    const R = Math.max(4, Math.min((x1 - x0) / 2 - 1, (y1 - y0) / 2 - 1, Math.max(l, t, 24)));
    const sideV = Math.max(0, y1 - y0 - 2 * R), sideH = Math.max(0, x1 - x0 - 2 * R), arc = (R * Math.PI) / 2;
    return { W, H, sheet, l, t, rr, bb, x0, x1, y0, y1, R, sideV, sideH, arc, L: 2 * sideV + 2 * sideH + 4 * arc };
  }

  private colorsSettled() {
    const cur = this.cur, tgt = this.target;
    let d = 0;
    for (let c = 0; c < 3; c++) {
      d = Math.max(d, Math.abs(cur.liquid![c] - tgt.liquid[c]));
      for (let j = 0; j < 4; j++) d = Math.max(d, Math.abs(cur.blobs![j][c] - tgt.blobs[j][c]));
    }
    return d < 0.6;
  }

  private step(dt: number, g: Geometry) {
    const cur = this.cur, tgt = this.target;
    const speedTarget = this.paused ? 0 : 1;
    this.speedCur = ease(this.speedCur, speedTarget, dt, speedTarget < this.speedCur ? 0.6 : 2.2);
    if (Math.abs(this.speedCur - speedTarget) < 0.01) this.speedCur = speedTarget;
    cur.hi = ease(cur.hi, tgt.hi, dt, 0.9);
    if (Math.abs(cur.hi - tgt.hi) < 0.004) cur.hi = tgt.hi;
    const k = 1 - Math.exp(-dt / 0.9);
    for (let c = 0; c < 3; c++) {
      cur.liquid![c] += (tgt.liquid[c] - cur.liquid![c]) * k;
      for (let j = 0; j < 4; j++) cur.blobs![j][c] += (tgt.blobs[j][c] - cur.blobs![j][c]) * k;
    }
    if (this.colorsSettled()) {
      cur.liquid = [...tgt.liquid];
      cur.blobs = tgt.blobs.map((c) => [...c] as RGB);
    }
    const sdt = dt * this.speedCur;
    if (sdt > 0 && g.L > 0) {
      this.simT += sdt;
      for (const b of this.blobs) {
        const m = 1 + 0.4 * Math.sin((TAU * this.simT) / b.modP + b.modPh);
        b.p += (sdt * SPEED * b.v * b.dir * m) / g.L;
        b.p -= Math.floor(b.p);
      }
    }
  }

  private splat(cx: number, cy: number, R: number, e: number, tx: number, ty: number, col: RGB) {
    const { w, h, field, accR, accG, accB } = this;
    const R2 = R * R, inv = 1 / R2, ie = 1 / e, ext = R * e;
    const xa = Math.max(0, Math.floor(cx - ext)), xb = Math.min(w - 1, Math.ceil(cx + ext));
    const ya = Math.max(0, Math.floor(cy - ext)), yb = Math.min(h - 1, Math.ceil(cy + ext));
    const cr = col[0], cg = col[1], cb = col[2];
    for (let y = ya; y <= yb; y++) {
      const dy = y + 0.5 - cy;
      let i = y * w + xa;
      for (let x = xa; x <= xb; x++, i++) {
        const dx = x + 0.5 - cx;
        const along = (dx * tx + dy * ty) * ie, across = dy * tx - dx * ty;
        const d2 = along * along + across * across;
        if (d2 >= R2) continue;
        const kk = 1 - d2 * inv, wt = kk * kk * kk * KERNEL_NORM;
        field[i] += wt; accR[i] += wt * cr; accG[i] += wt * cg; accB[i] += wt * cb;
      }
    }
  }

  private draw(g: Geometry) {
    const { w, h, px, field, accR, accG, accB, liqR, liqG, liqB, cur } = this;
    field.fill(0); accR.fill(0); accG.fill(0); accB.fill(0);
    const spacing = g.L / BLOB_COUNT;
    for (const b of this.blobs) {
      const pt = pathAt(g, b.p * g.L);
      const base = Math.min(Math.max(pt.band * 1.6, 34), spacing * 0.9);
      const breath = Math.sin((TAU * this.simT) / b.brP + b.brPh);
      const r = b.k * base * (1 + 0.14 * breath);
      const e = b.e * Math.min(2, Math.max(1, 70 / pt.band)) * (1 - 0.07 * breath);
      const off = b.wobA * pt.band * Math.sin((TAU * this.simT) / b.wobP + b.wobPh);
      this.splat((pt.x + pt.nx * off) * px, (pt.y + pt.ny * off) * px, 2 * r * px, e, pt.ny, -pt.nx, cur.blobs![b.col]);
    }

    const lq = cur.liquid!, b0 = cur.blobs![0], bulb = this.dark ? 0.16 : 0.09;
    for (let y = 0; y < h; y++) {
      const t = bulb * Math.pow(y / h, 2.2);
      liqR[y] = lq[0] + (b0[0] - lq[0]) * t;
      liqG[y] = lq[1] + (b0[1] - lq[1]) * t;
      liqB[y] = lq[2] + (b0[2] - lq[2]) * t;
    }

    // Pixels under the sheet are skipped: the lava never goes behind the words.
    const s = g.sheet;
    const sx0 = Math.ceil((s.left + SHEET_RADIUS) * px) + 1, sx1 = Math.floor((s.right - SHEET_RADIUS) * px) - 1;
    const sy0 = Math.ceil((s.top + SHEET_RADIUS) * px) + 1, sy1 = Math.floor((s.bottom - SHEET_RADIUS) * px) - 1;
    const hasSkip = sx1 > sx0 && sy1 > sy0;

    const data = this.img.data, str = STRENGTH * (this.dark ? 0.9 : 1), hi = cur.hi;
    for (let y = 0; y < h; y++) {
      const lr = liqR[y], lgc = liqG[y], lb = liqB[y];
      const skipRow = hasSkip && y >= sy0 && y < sy1;
      for (let x = 0; x < w; x++) {
        if (skipRow && x === sx0) { x = sx1 - 1; continue; }
        const i = y * w + x, o = i * 4, f = field[i];
        let R = lr, G = lgc, B = lb;
        if (f > 0.004) {
          const body = smooth(0.9, 1.1, f);
          const a = (body * 0.94 + (1 - body) * (f < 1 ? f : 1) * 0.14) * str;
          const inv = 1 / f;
          let cr = accR[i] * inv, cg = accG[i] * inv, cb = accB[i] * inv;
          const lift = smooth(1.25, 3.4, f) * hi;
          cr += (255 - cr) * lift; cg += (255 - cg) * lift; cb += (255 - cb) * lift;
          R = lr + (cr - lr) * a; G = lgc + (cg - lgc) * a; B = lb + (cb - lb) * a;
        }
        data[o] = R; data[o + 1] = G; data[o + 2] = B; data[o + 3] = 255;
      }
    }
    this.ctx.putImageData(this.img, 0, 0);
  }

  private tick = (now: number) => {
    if (document.hidden || !this.visible) { this.running = false; return; }
    if (now - this.lastDraw < FRAME_MS - 2) { requestAnimationFrame(this.tick); return; }
    const dt = Math.min(0.1, Math.max(0, (now - this.lastT) / 1000));
    this.lastT = now;
    this.lastDraw = now;

    const g = this.geometry();
    const key = [g.W, g.H, g.sheet.left, g.sheet.top, g.sheet.right, g.sheet.bottom].join(',');
    const moved = key !== this.lastKey;
    this.lastKey = key;
    this.step(dt, g);
    this.draw(g);
    if (!this.canvas.classList.contains('ready')) this.canvas.classList.add('ready');

    const animating = this.speedCur > 0;
    const fading = this.cur.hi !== this.target.hi || !this.colorsSettled();
    if (animating || fading || moved || now < this.awakeUntil) requestAnimationFrame(this.tick);
    else this.running = false; // nothing is changing: stop until something wakes it
  };
}
