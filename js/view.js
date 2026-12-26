// Çizim yardımcıları: bölge arka planları (bölge başına bir kez önbelleğe), taş önbelleği, efektler, temel arayüz parçaları.
// Mantıksal ekran W x H (720 x 1280-1600); tuval RS katı çözünürlükte, çizim bağlamı RS ile ölçeklenir.
import { makeTile, makeCrate, makeWeed, makeChain, TILE, shade } from './tiles.js';
const { sin, cos, PI, random, min, max } = Math;
const TAU = PI * 2;
export const AREA_LOOK = [
  { sky: ['#5fb2f0', '#d6f0ff'], sea: ['#2c8cce', '#0a3a6e'], tint: null, sun: '#fff6c8' },
  { sky: ['#4fd0e0', '#2aa7c8'], sea: ['#1d8db5', '#06365a'], under: true },
  { sky: ['#ff8f5a', '#ffd88a'], sea: ['#d8714c', '#3e2552'], tint: 'rgba(90,30,40,0.45)', sun: '#ffe08a', low: true },
  { sky: ['#34445a', '#7d8c9c'], sea: ['#2a3c50', '#0b1521'], tint: 'rgba(20,30,45,0.6)', rain: true },
  { sky: ['#b9e2ff', '#f0faff'], sea: ['#6db3d8', '#24577e'], tint: 'rgba(220,240,255,0.45)', snow: true },
  { sky: ['#0b1430', '#2b3170'], sea: ['#1b2a5a', '#050a1c'], tint: 'rgba(10,14,40,0.7)', night: true },
];
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
export class View {
  constructor(ctx, atlas, frames, coast, W, H, RS) {
    this.c = ctx;
    this.atlas = atlas;
    this.frames = frames;
    this.coast = coast;
    this.W = W;
    this.H = H;
    this.RS = RS;
    this.bg = [];
    this.cache = new Map();
    this.TS = 0;
    this.fx = Array.from({ length: 260 }, () => ({ life: 0 }));
    this.shake = 0;
  }
  canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * this.RS);
    c.height = Math.ceil(h * this.RS);
    const x = c.getContext('2d');
    x.scale(this.RS, this.RS);
    return [c, x];
  }
  // ---------- temel parçalar ----------
  sprite(id, x, y, w, angle = 0, alpha = 1, flip = false) {
    const f = this.frames[id];
    if (!f) return;
    const [sx, sy, sw, sh] = f,
      h = (w * sh) / sw,
      c = this.c;
    c.save();
    c.globalAlpha *= alpha;
    c.translate(x, y);
    if (angle) c.rotate(angle);
    if (flip) c.scale(-1, 1);
    c.drawImage(this.atlas, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
    c.restore();
  }
  canInfo() {
    const [x, y, w, h] = this.frames.can;
    return { img: this.atlas, x, y, w, h };
  }
  box(x, y, w, h, color, stroke = '', rad = 16, lw = 3) {
    const c = this.c;
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, rad);
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  text(str, x, y, size = 26, color = 'white', maxW = 680, align = 'center') {
    const c = this.c;
    c.font = size + 'px Lilita, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.strokeStyle = '#1a0d05';
    c.lineWidth = Math.min(8, size * 0.18);
    c.strokeText(str, x, y, maxW);
    c.fillStyle = color;
    c.fillText(str, x, y, maxW);
  }
  glow(x, y, r0, col) {
    const c = this.c,
      g = c.createRadialGradient(x, y, 0, x, y, r0);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r0, y - r0, r0 * 2, r0 * 2);
  }
  // ---------- taş önbelleği (taş boyu değişince yenilenir) ----------
  setTile(TS) {
    if (TS !== this.TS) {
      this.TS = TS;
      this.cache.clear();
    }
  }
  get(key, fn) {
    let v = this.cache.get(key);
    if (!v) this.cache.set(key, (v = fn(Math.round(this.TS * this.RS))));
    return v;
  }
  tile(color, kind) {
    return this.get('t' + color + '_' + kind, (S) => makeTile(color, kind, S, this.canInfo()));
  }
  crate(hp) {
    return this.get('c' + hp, (S) => makeCrate(S, hp));
  }
  weed(n) {
    return this.get('w' + n, (S) => makeWeed(S, n));
  }
  chain() {
    return this.get('ch', (S) => makeChain(S));
  }
  // ---------- bölge arka planı ----------
  areaBg(a) {
    if (this.bg[a]) return this.bg[a];
    const L = AREA_LOOK[a],
      W = this.W,
      H = this.H,
      [cv, c] = this.canvas(W, H),
      R = rng(31 + a * 17);
    const HZ = L.under ? 0 : H * 0.24;
    if (!L.under) {
      let g = c.createLinearGradient(0, 0, 0, HZ);
      g.addColorStop(0, L.sky[0]);
      g.addColorStop(1, L.sky[1]);
      c.fillStyle = g;
      c.fillRect(0, 0, W, HZ + 2);
      if (L.night)
        for (let i = 0; i < 80; i++) {
          c.fillStyle = `rgba(255,255,240,${0.3 + R() * 0.7})`;
          const r = R() * 1.8 + 0.5;
          c.fillRect(R() * W, R() * HZ, r, r);
        }
      if (L.sun || L.night) {
        const x = W * (L.low ? 0.5 : 0.8),
          y = L.low ? HZ * 0.78 : HZ * 0.32,
          r = L.low ? 70 : 42;
        const col = L.night ? '#f2f0dc' : L.sun;
        const gg = c.createRadialGradient(x, y, r * 0.5, x, y, r * 2.6);
        gg.addColorStop(0, col + 'aa');
        gg.addColorStop(1, col + '00');
        c.fillStyle = gg;
        c.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
        c.fillStyle = col;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      }
      for (let i = 0; i < 5 && !L.night; i++) {
        const cx = R() * W,
          cy = 30 + R() * HZ * 0.45;
        c.fillStyle = L.rain ? 'rgba(70,80,95,0.8)' : 'rgba(255,255,255,0.75)';
        for (let k = 0; k < 5; k++) {
          c.beginPath();
          c.ellipse(cx + k * 26, cy + sin(k * 2) * 5, 26 + R() * 14, 16, 0, 0, TAU);
          c.fill();
        }
      }
      // kıyı (kodla renklendirilmiş görsel)
      if (this.coast) {
        const w = W * 1.6,
          h = (w * this.coast.height) / this.coast.width;
        const [tc, tx] = this.canvas(w, h);
        tx.drawImage(this.coast, 0, 0, w, h);
        if (L.tint) {
          tx.globalCompositeOperation = 'source-atop';
          tx.fillStyle = L.tint;
          tx.fillRect(0, 0, w, h);
        }
        c.drawImage(tc, -W * (0.15 + a * 0.06), HZ + 6 - h, w, h);
      }
    }
    let g = c.createLinearGradient(0, HZ, 0, H);
    g.addColorStop(0, L.sea[0]);
    g.addColorStop(1, L.sea[1]);
    c.fillStyle = g;
    c.fillRect(0, HZ, W, H - HZ);
    if (L.under) {
      // ışık hüzmeleri, mercanlar, kabarcıklar
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const x = R() * W;
        const gr = c.createLinearGradient(0, 0, 0, H * 0.8);
        gr.addColorStop(0, 'rgba(200,255,255,0.16)');
        gr.addColorStop(1, 'rgba(200,255,255,0)');
        c.fillStyle = gr;
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + 60, 0);
        c.lineTo(x + 200, H * 0.8);
        c.lineTo(x + 80, H * 0.8);
        c.fill();
      }
      c.restore();
      for (let i = 0; i < 9; i++) {
        const x = R() * W,
          h = 60 + R() * 130,
          col = ['#ff6f91', '#ff9f43', '#c56cf0', '#ff5e57'][i % 4];
        c.strokeStyle = shade(col, -0.2);
        c.lineCap = 'round';
        for (let k = 0; k < 4; k++) {
          c.lineWidth = 12 - k * 2;
          c.beginPath();
          c.moveTo(x, H);
          c.quadraticCurveTo(x + (R() - 0.5) * 80, H - h * 0.6, x + (R() - 0.5) * 70, H - h * (0.7 + R() * 0.4));
          c.stroke();
        }
      }
      for (let i = 0; i < 40; i++) {
        c.strokeStyle = 'rgba(255,255,255,0.35)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(R() * W, R() * H, 2 + R() * 6, 0, TAU);
        c.stroke();
      }
    } else {
      for (let i = 0; i < 90; i++) {
        const y = HZ + 6 + R() * (H - HZ),
          x = R() * W;
        c.strokeStyle = `rgba(255,255,255,${0.06 + R() * 0.12})`;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 14, y - 5, x + 28 + R() * 30, y);
        c.stroke();
      }
      if (L.snow)
        for (let i = 0; i < 5; i++) {
          const x = R() * W,
            y = HZ + 20 + R() * 100,
            s = 30 + R() * 50;
          c.fillStyle = '#f4fbff';
          c.strokeStyle = '#8cc4e4';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(x - s, y + s * 0.3);
          c.lineTo(x - s * 0.3, y - s * 0.6);
          c.lineTo(x + s * 0.2, y - s * 0.3);
          c.lineTo(x + s, y + s * 0.3);
          c.closePath();
          c.fill();
          c.stroke();
        }
    }
    if (L.rain) {
      c.strokeStyle = 'rgba(200,220,255,0.18)';
      c.lineWidth = 1.5;
      for (let i = 0; i < 160; i++) {
        const x = R() * W,
          y = R() * H;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - 8, y + 22);
        c.stroke();
      }
    }
    if (L.snow) {
      c.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 120; i++) {
        c.beginPath();
        c.arc(R() * W, R() * H, 1 + R() * 2.4, 0, TAU);
        c.fill();
      }
    }
    return (this.bg[a] = cv);
  }
  // ---------- efektler ----------
  add(kind, x, y, vx, vy, life, extra) {
    const p = this.fx.find((q) => q.life <= 0) || this.fx[(random() * this.fx.length) | 0];
    Object.assign(p, { kind, x, y, vx, vy, life, max: life, extra, rot: random() * TAU, spin: (random() - 0.5) * 8 });
    return p;
  }
  burst(kind, x, y, n, speed, life, extra) {
    for (let i = 0; i < n; i++) {
      const a = random() * TAU,
        s = speed * (0.35 + random() * 0.65);
      this.add(kind, x, y, cos(a) * s, sin(a) * s - speed * 0.2, life * (0.6 + random() * 0.4), extra);
    }
  }
  effects(dt) {
    const c = this.c;
    for (const p of this.fx) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      const k = Math.max(0, p.life / p.max);
      c.save();
      c.globalAlpha = Math.min(1, k * 1.6);
      if (p.kind === 'spark' || p.kind === 'confetti' || p.kind === 'shard') {
        p.vy += (p.kind === 'confetti' ? 300 : 900) * dt;
        p.vx *= 0.985;
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.extra;
        if (p.kind === 'shard') c.fillRect(-7, -3, 14, 6);
        else if (p.kind === 'confetti') c.fillRect(-6, -3.5, 12, 7);
        else {
          c.beginPath();
          c.arc(0, 0, 3 + 5 * k, 0, TAU);
          c.fill();
        }
      } else if (p.kind === 'star') {
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.extra || '#fff7b0';
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 ? 3 : 10 * (0.5 + k * 0.5);
          c.lineTo(cos((i * PI) / 4) * r, sin((i * PI) / 4) * r);
        }
        c.fill();
      } else if (p.kind === 'ring') {
        const r = p.extra.r0 + (p.extra.r1 - p.extra.r0) * (1 - k);
        c.strokeStyle = p.extra.col;
        c.lineWidth = 10 * k + 2;
        c.beginPath();
        c.arc(p.x, p.y, r, 0, TAU);
        c.stroke();
      } else if (p.kind === 'beam') {
        const e = p.extra;
        c.globalCompositeOperation = 'lighter';
        const w = e.w * (0.4 + k * 0.6);
        const g = e.v ? c.createLinearGradient(p.x - w, 0, p.x + w, 0) : c.createLinearGradient(0, p.y - w, 0, p.y + w);
        g.addColorStop(0, 'rgba(80,200,255,0)');
        g.addColorStop(0.5, 'rgba(220,250,255,0.95)');
        g.addColorStop(1, 'rgba(80,200,255,0)');
        c.fillStyle = g;
        if (e.v) c.fillRect(p.x - w, e.a, w * 2, e.b - e.a);
        else c.fillRect(e.a, p.y - w, e.b - e.a, w * 2);
      } else if (p.kind === 'bolt') {
        const e = p.extra;
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = e.col;
        c.lineWidth = 3 + 4 * k;
        c.beginPath();
        c.moveTo(p.x, p.y);
        const n = 6;
        for (let i = 1; i <= n; i++) {
          const t = i / n;
          c.lineTo(p.x + (e.x - p.x) * t + (i < n ? (random() - 0.5) * 18 : 0), p.y + (e.y - p.y) * t + (i < n ? (random() - 0.5) * 18 : 0));
        }
        c.stroke();
      } else if (p.kind === 'flash') {
        c.fillStyle = p.extra;
        c.globalAlpha = k * 0.7;
        c.fillRect(0, 0, this.W, this.H);
      } else if (p.kind === 'label') {
        p.vy *= 0.92;
        const [txt, col, size] = p.extra;
        const s = 1 + Math.max(0, (k - 0.85) * 3);
        c.translate(p.x, p.y);
        c.scale(s, s);
        this.text(txt, 0, 0, size, col);
      } else if (p.kind === 'bubble') {
        c.strokeStyle = 'rgba(255,255,255,0.7)';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(p.x, p.y, p.extra, 0, TAU);
        c.stroke();
      }
      c.restore();
    }
  }
  clearFx() {
    for (const p of this.fx) p.life = 0;
  }
  color(i) {
    return i >= 0 ? TILE[i].hex : '#8dff6a';
  }
}
