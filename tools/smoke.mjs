// Tarayıcısız duman testi: DOM / Phaser taklitleriyle main.js'i yükler, ekranları çizer, birkaç bölümü botla oynatır.
// @napi-rs/canvas kuruluysa gerçek çizim yapar ve /tmp/match-*.png kareleri yazar (görsel denetim için).
// Kullanım: node tools/smoke.mjs  (isteğe bağlı: npm i --no-save @napi-rs/canvas, tools klasöründe)
import { readFileSync, writeFileSync } from 'node:fs';
const noop = () => {};
let napi = null;
try {
  napi = await import('@napi-rs/canvas');
} catch {}
const W0 = 720,
  H0 = 1440;
const grad = { addColorStop: noop };
const fakeCtx = () =>
  new Proxy(
    {},
    {
      get(t, k) {
        if (k in t) return t[k];
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
        if (k === 'measureText') return () => ({ width: 10 });
        return noop;
      },
      set(t, k, v) {
        t[k] = v;
        return true;
      },
    },
  );
const mkCanvas = () => {
  if (napi) {
    const c = napi.createCanvas(1, 1);
    c.style = {};
    return c;
  }
  const ctx = fakeCtx();
  return { width: 1, height: 1, getContext: () => ctx, style: {} };
};
if (napi) napi.GlobalFonts.registerFromPath('/tmp/_lilita.ttf', 'Lilita');
const store = new Map();
const main = napi ? napi.createCanvas(W0, H0) : mkCanvas();
Object.assign(main, { getBoundingClientRect: () => ({ left: 0, top: 0, width: W0, height: H0 }), setPointerCapture: noop });
Object.assign(globalThis, {
  window: globalThis,
  innerWidth: W0,
  innerHeight: H0,
  devicePixelRatio: 1,
  addEventListener: noop,
  localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
  document: {
    createElement: () => mkCanvas(),
    getElementById: () => ({ style: {}, remove: noop }),
    documentElement: { style: { setProperty: noop }, lang: '' },
    body: { classList: { add: noop, toggle: noop } },
    fonts: { load: () => Promise.resolve(), ready: Promise.resolve() },
    addEventListener: noop,
  },
  AudioContext: class {
    constructor() {
      const node = () => ({ connect: noop, gain: { value: 0 }, playbackRate: { value: 1 }, start: noop, stop: noop });
      Object.assign(this, { createGain: node, createBufferSource: node, destination: {}, state: 'running', resume: noop, suspend: noop, currentTime: 0, decodeAudioData: () => Promise.reject() });
    }
  },
  fetch: () => Promise.reject(new Error('yok')),
});
Object.defineProperty(globalThis, 'navigator', { value: { languages: [process.env.LANG_CODE || 'en'], vibrate: noop }, configurable: true });
const root = new URL('../', import.meta.url);
const frames = JSON.parse(readFileSync(new URL('assets/atlas.json', root)));
const img = async (f) => (napi ? await napi.loadImage(readFileSync(new URL(f, root))) : { width: 720, height: 1280 });
const imgs = { atlas: await img('assets/atlas.webp'), coast: await img('assets/coast.webp'), cover: await img('assets/cover.webp') };
for(const k of ['sunny','reef','sunset','storm','frozen','treasure']) imgs['area-'+k]=await img('assets/area-'+k+'.webp');
let tick;
globalThis.Phaser = {
  CANVAS: 1,
  Scene: class {},
  Game: class {
    constructor(cfg) {
      const s = new cfg.scene();
      s.load = { image: noop, json: noop, on: noop };
      s.textures = { get: (k) => ({ getSourceImage: () => imgs[k] }) };
      s.cache = { json: { get: () => frames } };
      s.game = { canvas: main, events: { on: (e, fn) => (tick = fn) }, loop: { delta: 16.7 } };
      s.preload();
      s.create();
    }
  },
};
globalThis.setTimeout = (fn) => fn();
await import('../js/main.js');
await new Promise((r) => setImmediate(r));
await new Promise((r) => setImmediate(r));
const M = globalThis.__match;
const run = (n) => {
  for (let i = 0; i < n; i++) tick();
};
const shot = (name) => {
  if (napi && !process.env.NOSHOT) writeFileSync('/tmp/match-' + name + '.png', main.toBuffer('image/png'));
};
const press = (txt) => {
  const b = M.buttons.find((q) => q && q.fn && (txt === undefined || q.label === txt));
  b?.fn();
};
run(30);
shot('menu');
M.change('map');
run(30);
shot('map');
const { playLevel } = await import('./bot.mjs');
let wins = 0;
const levels = (process.env.LEVELS || '1,11,25').split(',').map(Number);
for (const n of levels) {
  M.startLevel(n);
  run(5);
  shot('intro-' + n);
  M.change('play');
  const g = M.game;
  // bot hamlesi: en iyi geçerli hamle (kopya üzerinde)
  let frames = 0,
    moves = 0;
  while (frames < 60 * 300) {
    run(1);
    frames++;
    if (M.popup === 'win' || M.popup === 'lose') break;
    if (!g.cur && !g.queue.length && !g.ended && !M.popup) {
      const ms = g.b.findMoves();
      if (!ms.length) continue;
      let best = ms[0],
        bv = -1;
      for (const m of ms) {
        const k = g.b.clone();
        const s0 = k.goals.reduce((a, q) => a + Math.max(0, q.left), 0);
        k.play(m[0], m[1]);
        const vv = s0 - k.goals.reduce((a, q) => a + Math.max(0, q.left), 0) + Math.random();
        if (vv > bv) (bv = vv), (best = m);
      }
      M.trySwap(best[0], best[1]);
      moves++;
      if (moves === 3) {
        run(8);
        shot('play-' + n);
      }
    }
  }
  run(120);
  shot('end-' + n);
  if (M.popup === 'win') wins++;
  console.log('bölüm', n, M.popup, 'hamle', moves, 'kare', frames, 'puan', g.b.score);
  if (M.popup !== 'win' && M.popup !== 'lose') throw new Error('bölüm bitmedi ' + n);
}
M.startLevel(2);
M.change('play', 'pause');
run(10);
shot('pause');
M.change('play', 'lang');
run(10);
shot('lang');
console.log('duman testi tamam:', wins + '/' + levels.length, 'kazanıldı', napi ? '(kareler /tmp/match-*.png)' : '(çizimsiz)');
