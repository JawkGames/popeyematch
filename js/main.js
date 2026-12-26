// Popeye Match: akış, girdi (kaydırma / dokunma), ekranlar (menü, harita, oyun, pencereler), reklamlar.
// Oyun mantığı board.js'te; her hamle evre listesi döndürür, burada sırayla canlandırılır.
import { C } from './config.js';
import { Board, K, isWave } from './board.js';
import { levelData, AREAS } from './levels.js';
import { View, AREA_LOOK } from './view.js';
import { TILE, drawIcon, shade } from './tiles.js';
import { platform } from './platform.js';
import { LANGUAGES } from './languages.js';
import { t, lang, rtl, select } from './i18n.js';
import { read, save } from './save.js';
import { ads } from './ads.js';
import { audio } from './audio.js';
import {wallet,SUITS,SKILLS,AD_WATCHES_PER_SKILL,CHEST_LIMIT,CHEST_COINS,FREE_GIFT_COINS,
 own,equip,buySuit,watchSuit,suitWatch,rank,skillPrice,buySkill,watchSkill,skillWatch,
 credit,persist,winCoins,startingMoves,hintDelay,freeStartBoosts,chestToday,claimAdChest} from './economy.js';

platform.applyBodyClass();
const web = !platform.isNativeApp();
const W = C.width;
// Ekran yüksekliği cihaz oranına göre (kenarda boşluk yerine sahne uzar)
const H = (() => {
  const a = innerHeight / innerWidth;
  return a > 1 ? Math.round(Math.min(C.maxHeight, Math.max(C.minHeight, W * a))) : C.minHeight;
})();
document.documentElement.style.setProperty('--ar', String(W / H));
// keskin çizim: tuval cihaz pikseline yakın çözünürlükte
const RS = (() => {
  const cssW = Math.min(innerWidth, (innerHeight * W) / H);
  return Math.max(1, Math.min(2, (cssW * (devicePixelRatio || 1)) / W));
})();
const { sin, cos, PI, min, max, abs, floor, round } = Math;
const TAU = PI * 2;
const AREA_ART = ['sunny','reef','sunset','storm','frozen','treasure'];
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

let mode = 'menu',
  popup = null,
  popT = 0,
  v,
  canvas,
  coverImg,
  clock = 0,
  error = 0,
  G = null;
const buttons = [];
// kayıtlar
const oldStars=safeJSON(read('stars','{}'),{});
let stars=Object.fromEntries(Object.entries(oldStars&&typeof oldStars==='object'?oldStars:{}).filter(([k,v])=>/^\d+$/.test(k)&&Number.isInteger(v)&&v>=1&&v<=3));
let starTotal=Object.values(stars).reduce((a,b)=>a+b,0);
let unlocked=Number(read('unlocked',1));unlocked=Number.isSafeInteger(unlocked)&&unlocked>=1?unlocked:1;
// Honour progress earned before the wardrobe update. Award legacy coins only once.
if(read('economy',null)===null){wallet.coins=Math.min(3000,starTotal*12);persist()}

let tips = safeJSON(read('tips', '{}'), {});
let inv = safeJSON(read('inv', '{}'), {}); // güç envanteri (günlük hediye, bonus)
function safeJSON(s, f) {
  try {
    return JSON.parse(s) ?? f;
  } catch {
    return f;
  }
}
function saveProgress() {
  save('stars', JSON.stringify(stars));
  save('unlocked', unlocked);
  save('tips', JSON.stringify(tips));
  save('inv', JSON.stringify(inv));
}
function change(m, p = null) {
  mode = m;
  popup = p;
  popT = 0;
  error = 0;
}
// alt banner için ayrılan yükseklik (mantıksal piksel); banner yoksa 0
let BAN = 0;
function banUpdate() {
  const ch = canvas && canvas.clientHeight;
  BAN = ads.banner.dp && ch ? round((ads.banner.dp * H) / ch) : 0;
}
// 3. bölüm bitince açılır, sonra hep açık kalır
function bannerCheck() {
  if (unlocked > C.bannerAfter && read('banner', '0') !== '1') save('banner', '1');
  if (read('banner', '0') === '1') ads.showBanner();
}
function openPopup(p) {
  popup = p;
  popT = 0;
}

// ---------- bölüm ----------
const TOP = 286,
  BOTTOM = 150;
function startLevel(n) {
  const original = levelData(n);
  const L={...original,moves:original.moves+startingMoves()};
  const b=new Board(L,original.seed??((Date.now() ^ Math.imul(n,2654435761))>>>0));
  const g = {
    n,
    L,
    b,
    vis: new Map(),
    grid: new Array(b.cells.length).fill(null),
    dying: [],
    cells: b.cells.map((x) => ({ on: x.on, crate: x.crate, weed: x.weed })),
    queue: [],
    cur: null,
    ct: 0,
    goals: b.goals.map((x) => x.left),
    score: 0,
    shownScore: 0,
    sel: null,
    drag: null,
    idle: 0,
    hint: null,
    armSource: null, freeBoosts:freeStartBoosts(),
    arm: null, // seçili güç: tahtada bir taşa dokunulunca uygulanır
    used: {}, // bu denemede kullanılan güçler (BOOST.max sınırı)
    drawer: 0, // yan güç paneli açılma oranı
    drawerOpen: false,
    extra: 0, // izlenen +5 hamle reklamı sayısı
    bonusUsed: false,
    bonusGot: null,
    ended: false,
    finaleDone: false,
    mood: 'happy',
    moodUntil: 0,
    word: 0,
    result: null,
  };
  b.cells.forEach((x, i) => {
    if (x.t) addVis(g, x.t, i, b.rc(i)[0]);
  });
  bannerCheck();
  banUpdate();
  layout(g);
  G = g;
  v.clearFx();
  change('play', 'intro');
}
function addVis(g, tl, i, y) {
  const [r, c] = g.b.rc(i);
  const o = { id: tl.id, color: tl.color, kind: tl.kind, chain: tl.chain || 0, r, c, x: c, y, vy: 0, s: 1, land: 0 };
  g.vis.set(o.id, o);
  g.grid[i] = o;
  return o;
}
function layout(g) {
  const { R, C: Cn } = g.b;
  const bot = BOTTOM + BAN;
  g.ban = BAN;
  const TS = floor(min(84, (W - 24) / Cn, (H - TOP - bot) / R));
  g.TS = TS;
  g.bx = (W - Cn * TS) / 2;
  g.by = TOP + (H - TOP - bot - R * TS) / 2;
  v.setTile(TS);
  // tahta zemini (bir kez çizilir)
  const [cv, c] = v.canvas(W, R * TS + 40);
  const on = (r, cc) => r >= 0 && cc >= 0 && r < R && cc < Cn && g.cells[r * Cn + cc].on;
  c.translate(0, 20);
  c.shadowColor = 'rgba(0,10,30,0.55)';
  c.shadowBlur = 18;
  c.fillStyle = '#0d2a48';
  for (let r = 0; r < R; r++)
    for (let cc = 0; cc < Cn; cc++) if (on(r, cc)) c.fillRect(g.bx + cc * TS - 6, r * TS - 6, TS + 12, TS + 12);
  c.shadowBlur = 0;
  for (let r = 0; r < R; r++)
    for (let cc = 0; cc < Cn; cc++) {
      if (!on(r, cc)) continue;
      c.fillStyle = (r + cc) % 2 ? '#1d4f7e' : '#24618f';
      c.fillRect(g.bx + cc * TS, r * TS, TS, TS);
    }
  c.strokeStyle = '#ffe6a8';
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  for (let r = 0; r < R; r++)
    for (let cc = 0; cc < Cn; cc++) {
      if (!on(r, cc)) continue;
      const x = g.bx + cc * TS - 4,
        y = r * TS - 4,
        s = TS + 8;
      if (!on(r - 1, cc)) (c.moveTo(x, y), c.lineTo(x + s, y));
      if (!on(r + 1, cc)) (c.moveTo(x, y + s), c.lineTo(x + s, y + s));
      if (!on(r, cc - 1)) (c.moveTo(x, y), c.lineTo(x, y + s));
      if (!on(r, cc + 1)) (c.moveTo(x + s, y), c.lineTo(x + s, y + s));
    }
  c.stroke();
  g.boardBg = cv;
}
const cx = (g, c) => g.bx + (c + 0.5) * g.TS;
const cy = (g, r) => g.by + (r + 0.5) * g.TS;
function cellAt(g, x, y) {
  const c = floor((x - g.bx) / g.TS),
    r = floor((y - g.by) / g.TS);
  const cell = g.b.at(r, c);
  return cell && cell.on ? [r, c] : null;
}
const busy = (g) => g.cur || g.queue.length || popup || g.ended;

// ---------- hamle ----------
function trySwap(a, b) {
  const g = G;
  if (!g.b.movable(a[0], a[1]) || !g.b.movable(b[0], b[1])) return;
  g.sel = null;
  g.hint = null;
  g.idle = 0;
  const phases = g.b.play(a, b);
  if (!phases) {
    g.queue.push({ t: 'swapvis', a, b, back: true });
    audio.play('nope', 0.6);
    return;
  }
  g.word = 0;
  audio.play('swap', 0.7);
  g.queue.push({ t: 'swapvis', a, b }, ...phases);
}
function doPower(r, c) {
  const g = G;
  const phases = g.b.power(g.arm, r, c);
  if (!phases) return;
  g.arm = null;g.armSource=null;
  setMood(g, 'wink', 1.4);
  g.word = 0;
  g.hint = null;
  g.idle = 0;
  g.queue.push(...phases);
}
// ---------- evreler ----------
function stepPhases(g, dt) {
  for (let guard = 0; guard < 4; guard++) {
    if (!g.cur) {
      if (!g.queue.length) return checkEnd(g);
      g.cur = g.queue.shift();
      g.ct = 0;
      begin(g, g.cur);
    }
    g.ct += dt;
    if (!update(g, g.cur, dt)) return;
    end(g, g.cur);
    g.cur = null;
    dt = 0;
  }
}
const idxOf = (g, [r, c]) => r * g.b.C + c;
function begin(g, ph) {
  const TS = g.TS;
  if (ph.t === 'swapvis') {
    ph.va = g.grid[idxOf(g, ph.a)];
    ph.vb = g.grid[idxOf(g, ph.b)];
    ph.dur = ph.back ? 0.3 : 0.16;
  } else if (ph.t === 'clear') {
    let sum = 0,
      sx = 0,
      sy = 0;
    for (const h of ph.hits) {
      const o = g.vis.get(h.id);
      const x = cx(g, h.at[1]),
        y = cy(g, h.at[0]);
      sx += x;
      sy += y;
      sum++;
      if (o) {
        g.vis.delete(o.id);
        if (g.grid[idxOf(g, h.at)] === o) g.grid[idxOf(g, h.at)] = null;
        o.dieAt = clock;
        g.dying.push(o);
      }
      v.add('popburst', x, y, 0, 0, 0.26, TS * 0.95);
      if (sum <= 10) v.add('artburst',x,y,0,-25,.38,{id:'fxSplash',size:TS*.95});
      if (sum%3===0) v.add('bubble',x,y,10,-55,.55,TS*.19);
      v.burst('spark', x, y, v.low ? 3 : 6, 260, 0.5, v.color(h.color));
    }
    for (const q of ph.cells) {
      const i = idxOf(g, q.at),
        cell = g.cells[i],
        x = cx(g, q.at[1]),
        y = cy(g, q.at[0]);
      if (q.crate < cell.crate) {
        audio.play('crack', 0.9, 0.9 + Math.random() * 0.2);
        v.burst('shard', x, y, 6, 320, 0.7, q.crate ? '#8a5527' : '#c98a4c');
        v.add('artburst',x,y,0,-32,.6,{id:'fxWood',size:TS*1.4});
      }
      if (q.weed < cell.weed) {
        audio.play('leaf', 0.7);
        v.burst('spark', x, y, 4, 200, 0.6, '#3fbf5f');
        v.add('artburst',x,y,0,-32,.6,{id:'fxLeaf',size:TS*1.15});
      }
      cell.crate = q.crate;
      cell.weed = q.weed;
      const o = g.grid[i];
      if (o && o.chain && !q.chain) {
        o.chain = 0;
        audio.play('chain', 0.8);
        v.burst('shard', x, y, 5, 260, 0.6, '#b8c0cc');
        v.add('artburst',x,y,0,-32,.6,{id:'fxChain',size:TS*1.3});
      }
    }
    for (const f of ph.fx) fxStart(g, f);
    for (const m of ph.made) {
      const o = addVis(g, { id: m.id, color: m.color, kind: m.kind }, idxOf(g, m.at), m.at[0]);
      o.s = 0.2;
      v.add('ring', cx(g, m.at[1]), cy(g, m.at[0]), 0, 0, 0.45, { r0: 10, r1: TS * 0.9, col: '#fff6b0' });
      const tip = m.kind === K.SPIN ? 'tipSpin' : m.kind === K.KEG ? 'tipKeg' : 'tipWave';
      if (!tips[tip]) {
        tips[tip] = 1;
        saveProgress();
        label(t[tip], '#fff3a0', 40, cy(g, m.at[0]) - TS, W / 2, 2.4);
      }
    }
    if (ph.made.length) audio.play('make', 0.8);
    if (ph.hits.length) audio.play('pop', 0.8, min(1.7, 1 + ph.cascade * 0.09));
    if (sum && ph.score) label('+' + ph.score, '#fff9d0', 28, sy / sum, sx / sum, 0.9);
    g.goals = ph.goals;
    g.score = ph.total;
    // zincirleme övgüsü
    const lv = ph.cascade >= 5 ? 4 : ph.cascade >= 3 ? 3 : ph.cascade >= 2 ? 2 : ph.made.some((m) => m.kind === K.SPIN) ? 3 : 0;
    if (lv > g.word) {
      g.word = lv;
      const w = ['', '', 'good', 'great', 'amazing'][lv];
      label(t[w], ['', '', '#9dff7a', '#ffd84a', '#ff9be0'][lv], 58, g.by - 10, W / 2, 1.3);
      setMood(g, 'wink', 1.6);
    }
    ph.dur = ph.fx.some((f) => f.type === 'spin' || f.type === 'storm') ? 0.5 : ph.fx.length ? 0.32 : 0.22;
  } else if (ph.t === 'convert') {
    for (const q of ph.list) {
      const o = g.vis.get(q.id);
      if (o) {
        o.kind = q.kind;
        o.s = 1.4;
        v.burst('star', cx(g, o.c), cy(g, o.r), 3, 160, 0.5);
      }
    }
    if (ph.total) g.score = ph.total;
    audio.play(ph.finale ? 'make' : 'shimmer', 0.8);
    ph.dur = ph.finale ? 0.6 : 0.4;
  } else if (ph.t === 'fall') {
    for (const m of ph.moves) if (!m.spawned) g.grid[m.from * g.b.C + m.c] === g.vis.get(m.id) && (g.grid[m.from * g.b.C + m.c] = null);
    for (const m of ph.moves) {
      let o = g.vis.get(m.id);
      if (!o) o = addVis(g, { id: m.id, color: m.color, kind: m.kind }, m.to * g.b.C + m.c, m.from);
      o.r = m.to;
      o.c = m.c;
      o.vy = Math.max(o.vy, 2);
      g.grid[m.to * g.b.C + m.c] = o;
    }
    ph.list = ph.moves.map((m) => g.vis.get(m.id));
  } else if (ph.t === 'shuffle') {
    for (const q of ph.tiles) {
      const o = g.vis.get(q.id);
      if (o) {
        o.color = q.color;
        o.s = 0.3;
      }
    }
    label(t.shuffle, '#bfe9ff', 48, H / 2, W / 2, 1.2);
    audio.play('shimmer', 0.6);
    ph.dur = 0.7;
  } else if (ph.t === 'banner') {
    label(ph.text, '#9dff7a', 60, H * 0.45, W / 2, 1.4);
    audio.play('riser', 0.8);
    setMood(g, 'wink', 2);
    ph.dur = 1.1;
  }
}
function update(g, ph, dt) {
  if (ph.t === 'swapvis') {
    const k = clamp(g.ct / ph.dur, 0, 1);
    const e = ph.back ? sin(k * PI) : k * k * (3 - 2 * k);
    const [ar, ac] = ph.a,
      [br, bc] = ph.b;
    if (ph.va) (ph.va.x = ac + (bc - ac) * e), (ph.va.y = ar + (br - ar) * e);
    if (ph.vb) (ph.vb.x = bc + (ac - bc) * e), (ph.vb.y = br + (ar - br) * e);
    return k >= 1;
  }
  if (ph.t === 'fall') {
    let moving = false;
    for (const o of ph.list) {
      if (!o) continue;
      if (o.y < o.r) {
        o.vy = min(22, o.vy + 70 * dt);
        o.y = min(o.r, o.y + o.vy * dt);
        moving = true;
        if (o.y >= o.r) (o.vy = 0), (o.land = clock);
      }
    }
    return !moving && g.ct > 0.02;
  }
  return g.ct >= (ph.dur || 0.2);
}
function end(g, ph) {
  if (ph.t === 'swapvis' && !ph.back) {
    const ia = idxOf(g, ph.a),
      ib = idxOf(g, ph.b);
    [g.grid[ia], g.grid[ib]] = [g.grid[ib], g.grid[ia]];
    for (const [o, [r, c]] of [
      [g.grid[ia], ph.a],
      [g.grid[ib], ph.b],
    ])
      if (o) (o.r = r), (o.c = c), (o.x = c), (o.y = r);
  } else if (ph.t === 'swapvis')
    for (const o of [ph.va, ph.vb]) if (o) (o.x = o.c), (o.y = o.r);
}
function fxStart(g, f) {
  const TS = g.TS,
    [r, c] = f.at,
    x = cx(g, c),
    y = cy(g, r);
  const bw = g.b.C * TS,
    bh = g.b.R * TS;
  if (f.type === 'row' || f.type === 'col') {
    const wide = f.w === 3 ? 1.6 : 0.55;
    if (f.type === 'row') v.add('beam', x, y, 0, 0, 0.4, { a: g.bx - 10, b: g.bx + bw + 10, w: TS * wide, v: false });
    else v.add('beam', x, y, 0, 0, 0.4, { a: g.by - 10, b: g.by + bh + 10, w: TS * wide, v: true });
    audio.play('wave', 0.8, 0.9 + Math.random() * 0.2);
    v.shake = Math.max(v.shake, 0.12);
  } else if (f.type === 'boom') {
    v.add('ring', x, y, 0, 0, 0.5, { r0: 10, r1: TS * (f.rad + 0.6), col: '#ffd36a' });
    v.burst('star', x, y, 14, 420, 0.6, '#ffe58a');
    v.add('flash', 0, 0, 0, 0, 0.18, 'rgba(255,230,160,0.5)');
    audio.play('boom', f.rad > 2 ? 1 : 0.8);
    v.shake = Math.max(v.shake, f.rad > 2 ? 0.4 : 0.22);
    navigator.vibrate?.(30);
  } else if (f.type === 'spin') {
    for (const [tr, tc] of f.targets.slice(0, 40)) v.add('bolt', x, y, 0, 0, 0.45, { x: cx(g, tc), y: cy(g, tr), col: shade(v.color(f.color), 0.4) });
    v.add('ring', x, y, 0, 0, 0.6, { r0: 10, r1: TS * 2.4, col: '#a6ff7a' });
    audio.play('shimmer', 1);
    setMood(g, 'wink', 1.6);
    navigator.vibrate?.(40);
  } else if (f.type === 'storm') {
    v.add('flash', 0, 0, 0, 0, 0.5, 'rgba(220,255,200,0.9)');
    for (let i = 0; i < 24; i++) v.add('bolt', x, y, 0, 0, 0.6, { x: g.bx + Math.random() * bw, y: g.by + Math.random() * bh, col: '#d9ffb0' });
    audio.play('shimmer', 1);
    audio.play('boom', 1);
    v.shake = 0.5;
    navigator.vibrate?.(80);
  } else if (f.type === 'punch') {
    v.add('artburst',x,y,0,-20,.42,{id:'powerPunch',size:TS*1.7});
    v.burst('star', x, y, 16, 380, 0.6, '#fff3a0');
    v.add('ring', x, y, 0, 0, 0.4, { r0: 8, r1: TS * 1.2, col: '#ffffff' });
    label('POW!', '#ffe14a', 54, y - TS * 0.6, x, 0.9);
    audio.play('boom', 0.9);
    v.shake = 0.3;
    navigator.vibrate?.(40);
  }
}
function label(txt, col, size, y, x = W / 2, life = 1.2) {
  v.add('label', x, y, 0, -40, life, [txt, col, size]);
}
function setMood(g, m, sec) {
  g.mood = m;
  g.moodUntil = clock + sec;
}
// ---------- bölüm sonu ----------
function checkEnd(g) {
  if (g.ended || popup) return;
  if (g.b.goalsDone()) {
    if (!g.finaleDone) {
      g.finaleDone = true;
      if (g.b.moves > 0) {
        g.queue.push({ t: 'banner', text: t.finale }, ...g.b.finale());
        return;
      }
    }
    win(g);
  } else if (g.b.moves <= 0) lose(g);
}
function win(g) {
  g.ended = true;
  const sc = g.b.score,
    [s2, s3] = g.L.stars;
  const st = sc >= s3 ? 3 : sc >= s2 ? 2 : 1;
  const previous=stars[g.n-1]||0,cargo=winCoins(st,previous===0);
  g.result={stars:st,score:sc,newBest:st>previous,coins:cargo,doubled:false};
  stars[g.n-1]=max(previous,st);starTotal+=max(previous,st)-previous;credit(cargo);
  unlocked = max(unlocked, g.n + 1);
  saveProgress();
  bannerCheck();
  setMood(g, 'wink', 99);
  audio.play('win');
  audio.play('popper');
  audio.play('applause', 0.7);
  v.burst('confetti', W / 2, H * 0.3, 70, 560, 2.6, null);
  for (const p of v.fx) if (p.kind === 'confetti' && !p.extra) p.extra = ['#ff6a5a', '#ffd84a', '#5fd8ff', '#9dff7a', '#ff9be0'][(Math.random() * 5) | 0];
  setTimeout(() => G === g && openPopup('win'), 700);
}
function lose(g) {
  g.ended = true;
  setMood(g, 'sad', 99);
  audio.play('lose');
  setTimeout(() => G === g && openPopup('lose'), 500);
}
// hamle bitince: reklam izle, +5 hamle (deneme başına C.extraMax kez)
async function extraMoves() {
  const g = G;
  if (g.extra >= C.extraMax) return;
  const ok = await ads.showRewardedInterstitial();
  if (!ok) {
    error = clock + 2;
    return;
  }
  g.extra++;
  g.b.moves += C.extraMoves;
  g.ended = false;
  setMood(g, 'happy', 0);
  popup = null;
  label('+' + C.extraMoves + ' ' + t.moves, '#9dff7a', 56, H * 0.45);
}
// ---------- güçlendirmeler (yan panel; envanterde varsa bedava, yoksa ödüllü reklamla) ----------
// cell: tahtada bir taşa dokunarak uygulanır (board.power türü = id); max: deneme başına kullanım sınırı
const BOOST = [
  { id: 'punch', key: 'punch', icon: 'powerPunch', cell: true, max: 2 },
  { id: 'row', key: 'bRow', icon: 'powerRow', cell: true, max: 2 },
  { id: 'col', key: 'bCol', icon: 'powerCol', cell: true, max: 2 },
  { id: 'bomb', key: 'bBomb', icon: 'powerBomb', cell: true, max: 2 },
  { id: 'color', key: 'bColor', icon: 'powerColor', cell: true, max: 1 },
  { id: 'shuffle', key: 'bShuffle', icon: 'powerShuffle', max: 2 },
  { id: 'moves', key: 'bMoves', icon: 'powerMoves', max: 1 },
];
const boostOf = (id) => BOOST.find((q) => q.id === id);
const boostLeft = (g, q) => q.max - (g.used[q.id] || 0);
const randBoost = () => BOOST[floor(Math.random() * (BOOST.length - 1))].id; // +3 hamle hediye edilmez
function boostIcon(q, x, y, s) {
  if (q.icon) v.fitSprite(q.icon, x, y, s, s);
  else v.text(q.text, x, y, s * 0.62, '#ffe14a');
}
function giveBoost(id, n = 1) {
  inv[id] = (inv[id] || 0) + n;
  saveProgress();
}
async function useBoost(q) {
  const g = G;
  if (!g || busy(g) || g.arm || boostLeft(g, q) <= 0) return;
  let source='ad';
  if((g.freeBoosts[q.id]||0)>0){g.freeBoosts[q.id]--;source='starter'}
  else if ((inv[q.id] || 0) > 0) {
    source='inventory';
    inv[q.id]--;
    saveProgress();
  } else {
    const ok = await (q.id === 'moves' ? ads.showRewardedInterstitial() : ads.showRewarded());
    if (!ok) {
      error = clock + 2;
      return;
    }
  }
  if (G !== g) {if(source!=='starter')giveBoost(q.id);return}
  g.used[q.id] = (g.used[q.id] || 0) + 1;
  g.drawerOpen = false;
  g.hint = null;
  g.idle = 0;
  audio.play('make');
  if (q.cell) {
    g.arm = q.id;g.armSource=source;
    return;
  }
  if (q.id === 'moves') {
    g.b.moves += C.boostMoves;
    label('+' + C.boostMoves + ' ' + t.moves, '#9dff7a', 56, H * 0.45);
  } else if (q.id === 'shuffle') {
    const phases = [];
    g.b.shuffle(phases);
    g.queue.push(...phases);
  }
  setMood(g, 'wink', 1.4);
}
// seçili güçten vazgeç: envantere geri döner
function cancelArm() {
  const g = G;
  if (!g || !g.arm) return;
  g.used[g.arm]--;
  if(g.armSource==='starter')g.freeBoosts[g.arm]=(g.freeBoosts[g.arm]||0)+1;else giveBoost(g.arm);
  g.arm = null;g.armSource=null;
}
// kazanınca: reklam izle, rastgele bir güç kazan
async function winBonus() {
  const g = G;
  if (!g || g.bonusUsed) return;
  const ok = await ads.showRewarded();
  if (!ok) {
    error = clock + 2;
    return;
  }
  g.bonusUsed = true;
  g.bonusGot = randBoost();
  giveBoost(g.bonusGot);
  audio.play('star');
}
// Daily gift and separate clearly described optional ad chest claims.
const today=()=>new Date().toDateString();
const giftReady=()=>read('gift','')!==today();
let giftId='punch';
function openGift(){giftId=randBoost();openPopup('gift')}
function takeGift(n){
 if(!giftReady())return false;
 const amount=FREE_GIFT_COINS*n;
 giveBoost(giftId,n);credit(amount);save('gift',today());
 audio.play('star');label('+'+amount+' '+t.coins,'#ffe14a',40,H*.5);giftId=randBoost();
 return true;
}
async function giftDouble(){
 if(!giftReady()||ads.busy)return;
 if(await ads.showRewarded())takeGift(2);else error=clock+2;
}
async function chestExtra(){
 if(chestToday().ads>=CHEST_LIMIT||ads.busy)return;
 const id=giftId;
 if(!(await ads.showRewarded())){error=clock+2;return}
 if(!claimAdChest())return;
 giveBoost(id);audio.play('star');label('+'+CHEST_COINS+' '+t.coins,'#ffe14a',40,H*.5);giftId=randBoost();
}
async function doubleWin(g){
 if(!g.result||g.result.doubled||ads.busy)return;
 if(!(await ads.showRewardedInterstitial())){error=clock+2;return}
 if(!g.result.doubled){g.result.doubled=true;credit(g.result.coins);audio.play('star')}
}
async function rewardFor(fn){
 if(ads.busy)return;
 if(await ads.showRewarded()){if(fn())audio.play('star')}
 else error=clock+2;
}
function heroId(pose='happy'){
 if(wallet.suit==='sailor')return pose;
 const mood=pose==='sad'?'sad':pose==='hero'||pose==='celebrate'?'celebrate':'happy';
 return 'outfit_'+wallet.suit+'_'+mood;
}
function heroSprite(pose,x,y,w,h=w){v.fitSprite(heroId(pose),x,y,w,h)}
function coinsBar(x,y,w=160){
 v.box(x,y,w,48,'#112d44e8','#ffda79',16);
 v.fitSprite('mapChest',x-w/2+29,y,44,44);
 v.text(String(wallet.coins),x+17,y,25,'#ffe14a',w-62);
}
// sonuç ekranından çıkarken geçiş reklamı (bekleme süresine uyar, ilk bölümlerde yok)
async function leave(fn) {
  if (G && G.n > C.freeAdLevels) await ads.maybeInterstitial();
  fn();
}
function toMap() {
  mapFocus = true;
  G = null;
  change('map');
}
// ---------- girdi ----------
function pt(e) {
  const b = canvas.getBoundingClientRect();
  return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H];
}
function hitButton(x, y) {
  return buttons.findLast((b) => abs(x - b.x) <= b.w / 2 && abs(y - b.y) <= b.h / 2);
}
let mapY = 0,
  mapVel = 0,
  mapDrag = null,
  mapFocus = true;
function bind() {
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    e.preventDefault();
    if (ads.busy) return;
    audio.init();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    const [x, y] = pt(e);
    const b = hitButton(x, y);
    if (b) {
      audio.play('click', 0.8);
      b.fn();
      return;
    }
    if (mode === 'map' && !popup) {
      mapDrag = { y0: y, m0: mapY, x, y, moved: false, last: y, t: clock };
      mapVel = 0;
      return;
    }
    const g = G;
    if (mode !== 'play' || !g || busy(g)) return;
    const cell = cellAt(g, x, y);
    if (!cell) {
      g.sel = null;
      return;
    }
    if (g.arm) {
      doPower(cell[0], cell[1]);
      return;
    }
    g.drag = { cell, x, y, moved: false, id: e.pointerId };
  };
  canvas.onpointermove = (e) => {
    const [x, y] = pt(e);
    if (mapDrag) {
      const dy = y - mapDrag.y0;
      if (abs(dy) > 10) mapDrag.moved = true;
      mapY = mapDrag.m0 - dy;
      const dt = Math.max(0.001, clock - mapDrag.t);
      mapVel = -(y - mapDrag.last) / dt;
      mapDrag.last = y;
      mapDrag.t = clock;
      return;
    }
    const g = G;
    if (!g || !g.drag || g.drag.moved || g.drag.id !== e.pointerId) return;
    const dx = x - g.drag.x,
      dy = y - g.drag.y;
    if (max(abs(dx), abs(dy)) < g.TS * 0.32) return;
    g.drag.moved = true;
    const [r, c] = g.drag.cell;
    const to = abs(dx) > abs(dy) ? [r, c + (dx > 0 ? 1 : -1)] : [r + (dy > 0 ? 1 : -1), c];
    if (!busy(g)) trySwap([r, c], to);
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    if (mapDrag) {
      const d = mapDrag;
      mapDrag = null;
      if (!d.moved && e.type === 'pointerup') mapTap(d.x, d.y);
      return;
    }
    const g = G;
    if (!g || !g.drag || g.drag.id !== e.pointerId) return;
    const d = g.drag;
    g.drag = null;
    if (d.moved || e.type !== 'pointerup' || busy(g)) return;
    // dokunarak seçme: seçili taşın yanındakine dokun
    if (g.sel && g.b.adjacent(g.sel, d.cell)) trySwap(g.sel, d.cell);
    else g.sel = g.b.movable(d.cell[0], d.cell[1]) && !(g.sel && g.sel[0] === d.cell[0] && g.sel[1] === d.cell[1]) ? d.cell : null;
  };
  if (web) {
    window.onkeydown = (e) => {
      if (ads.busy || e.repeat) return;
      audio.init();
      if (e.code === 'KeyP' && mode === 'play') pause();
      if (e.code === 'KeyO') full();
      if (e.code === 'Escape') back();
    };
  }
  const background = () => {
    if (mode === 'play' && G && !popup && !G.ended) openPopup('pause');
  };
  window.addEventListener('blur',background);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)background()});
  document.addEventListener('pause',background);
  window.addEventListener('jawk-app-inactive',background);
}
function pause() {
  if (!G || G.ended) return;
  if (popup === 'pause') popup = null;
  else if (!popup) openPopup('pause');
}
// Android geri tuşu: true = işlendi; false = uygulamadan çık (2. basış)
function back() {
  if (ads.busy) return true;
  if (popup === 'lang') {
    popup = mode === 'play' ? 'pause' : null;
    return true;
  }
  if(['gift','wardrobe','skills'].includes(popup)){popup=null;return true}
  if (mode === 'menu') return false;
  if (mode === 'map') {
    change('menu');
    return true;
  }
  if (!popup && G && G.drawerOpen) {
    G.drawerOpen = false;
    return true;
  }
  if (!popup && G && G.arm) {
    cancelArm();
    return true;
  }
  if (popup === 'pause') popup = null;
  else if (popup === 'intro') toMap();
  else if (popup === 'win' || popup === 'lose') leave(toMap);
  else if (!G.ended) openPopup('pause');
  return true;
}
window.matchBack = back;
async function full() {
  try {
    if (document.fullscreenElement) {
      screen.orientation?.unlock?.();
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
      await screen.orientation?.lock?.('portrait');
    }
  } catch {}
}
// Test kancası (yalnız tarayıcı sürümü; tools/smoke.mjs kullanır)
if (web)
  window.__match = {
    get game() {
      return G;
    },
    get mode() {
      return mode;
    },
    get popup() {
      return popup;
    },
    startLevel,
    change,
    trySwap,
    tick: (ms) => tick(ms),
    buttons,
    wallet,
  };

// ---------- arayüz ----------
function button(x, y, w, h, label, fn, tone = 'blue', size = 30) {
  const [fill, border, shadow] = {
    gold: ['#f9a41a', '#ffea91', '#aa430c'],
    green: ['#0ba678', '#9cffbd', '#05515c'],
    red: ['#e35441', '#ffad79', '#912f28'],
    dark: ['#2a1d14', '#d8b88f', '#0e0805'],
  }[tone] || ['#125482', '#70d6f5', '#06243f'];
  const r = min(30, min(w, h) * 0.36);
  if (label === '×' || label === '←') v.fitSprite(label === '×' ? 'uiClose' : 'uiBack',x,y,w,h);
  else {
    if (!v.buttonSkin('btn_'+tone,x,y,w,h)) {
      v.box(x,y+5,w+4,h+4,shadow,'#0e0805',r);
      v.box(x,y,w,h,fill,border,r);
      v.box(x,y-h*.3,w*.8,3,'#ffffff52');
    }
    if (label) v.text(label,x,y+1,size,'#fffcef',w-18);
  }
  buttons.push({ x, y, w, h: h + 6, fn });
}
function iconButton(id,x,y,w,h,fn) {
  v.fitSprite(id,x,y,w,h);
  buttons.push({x,y,w,h:h+6,fn});
}
function soundButton(x,y,w,h) {
  iconButton(audio.mode===2?'uiMuted':'uiSpeaker',x,y,w,h,()=>audio.cycle());
  // Music off but effects on: small crossed music-note marker, distinct from mute.
  if(audio.mode===1) {
    v.text('♪',x+w*.27,y+h*.28,22,'#fffcef');
    v.box(x+w*.27,y+h*.28,23,3,'#ff6a5a','',2);
  }
}
function toolbar(y) {
  const x=W-42;
  soundButton(x,y,60,52);
  if(web) iconButton('uiFullscreen',x-72,y,60,52,full);
  button(x-(web?144:72),y,60,52,'🌐',()=>openPopup('lang'),'blue',28);
}
function modal(w, h, y = H / 2) {
  v.box(W / 2, H / 2, W, H, '#05101cb8', '', 0);
  const k = min(1, popT * 6),
    s = 0.85 + 0.15 * (1 - (1 - k) * (1 - k));
  const c = v.c;
  c.save();
  c.translate(W / 2, y);
  c.scale(s, s);
  c.translate(-W / 2, -y);
  v.spriteRect('panelModal',W/2,y,w,h);
  v.spriteRect('panelRibbon',W/2,y-h/2+(h===680?80:46),w*.85,70);
  return () => c.restore();
}
// hedef simgesi
function goalIcon(g, goal, x, y, s) {
  const c = v.c;
  if (goal.t === 'collect') drawIcon(c, goal.color, x, y, s);
  else if (goal.t === 'weed') c.drawImage(v.weed(1), x - s / 2, y - s / 2, s, s);
  else if (goal.t === 'crate') c.drawImage(v.crate(1), x - s / 2, y - s / 2, s, s);
  else if (goal.t === 'chain') c.drawImage(v.chain(), x - s / 2, y - s / 2, s, s);
  else v.fitSprite('uiStar',x,y,s,s);
}
function hud(g) {
  const c = v.c;
  // üst şerit
  iconButton('uiPause',44,36,62,52,pause);
  v.text(t.level.replace('{n}', g.n), W / 2-12, 36, 32, '#ffe778', 260);
  toolbar(36);
  // panel
  v.spriteRect('panelInfo',W/2,150,W-24,156);
  const pose = clock < g.moodUntil ? g.mood : g.b.moves <= 3 && !g.ended && !g.b.goalsDone() ? 'sad' : 'happy';
  heroSprite(pose,92,150+sin(clock*2.2)*3,138,140);
  // hamle
  const low = g.b.moves <= 5;
  v.spriteRect('panelMoves',232,150,116,124);
  v.text(t.moves, 232, 110, 20, '#cfe9ff', 108);
  v.text(String(g.b.moves), 232, 164, 62 + (low ? sin(clock * 8) * 3 : 0), low ? '#ffb38a' : '#ffffff');
  // hedefler
  const n = g.L.goals.length,
    gw = min(140, 420 / n),
    gx0 = 300 + (410 - gw * n) / 2 + gw / 2;
  g.L.goals.forEach((goal, i) => {
    const x = gx0 + i * gw;
    const left = g.goals[i];
    const done = goal.t === 'score' ? g.score >= goal.n : left <= 0;
    v.spriteRect('panelGoal',x,150,gw-6,124);
    goalIcon(g, goal, x, 128, 60);
    if (done) v.text('✔', x, 186, 40, '#8dff7a');
    else v.text(goal.t === 'score' ? String(goal.n) : String(left), x, 186, 34, 'white', gw - 6);
  });
  // puan çubuğu ve yıldızlar
  const [s2, s3] = g.L.stars;
  const bx0 = 60,
    bx1 = W - 60,
    by = 252,
    shown = g.shownScore;
  v.spriteRect('panelTrack',W/2,by,bx1-bx0+10,32);
  const f = clamp(shown / s3, 0, 1);
  if (f>0) { c.save(); c.beginPath(); c.rect(bx0,by-13,(bx1-bx0)*f,26); c.clip(); v.spriteRect('panelFill',W/2,by,bx1-bx0,24); c.restore(); }
  for (const [k, s] of [
    [0, s2 * 0.45],
    [1, s2],
    [2, s3],
  ]) {
    const x = bx0 + (bx1 - bx0) * clamp(s / s3, 0, 1) - (k === 2 ? 4 : 0);
    v.fitSprite(shown>=s?'uiStar':'uiStarEmpty',x,by,37,37);
  }
  v.text(t.score + ' ' + round(shown), W / 2, by + 1, 20, 'white', 300);
}
function drawBoard(g) {
  const c = v.c,
    TS = g.TS,
    { R, C: Cn } = g.b;
  c.drawImage(g.boardBg, 0, g.by - 20, W, R * TS + 40);
  // yosun
  g.cells.forEach((cell, i) => {
    if (cell.on && cell.weed) c.drawImage(v.weed(cell.weed), g.bx + (i % Cn) * TS, g.by + floor(i / Cn) * TS, TS, TS);
  });
  if (g.sel) {
    const [r, cc] = g.sel;
    v.box(cx(g, cc), cy(g, r), TS - 4, TS - 4, 'rgba(255,240,150,0.35)', '#fff3a0', 12, 3 + sin(clock * 8));
  }
  if (g.arm) {
    v.box(W / 2, g.by + R * TS / 2, Cn * TS + 6, R * TS + 6, 'rgba(255,220,120,0.08)', `rgba(255,220,120,${0.5 + 0.4 * sin(clock * 6)})`, 10, 5);
  }
  // taşlar (tahtanın üstünden düşenler görünmesin)
  c.save();
  c.beginPath();
  c.rect(0, g.by - 2, W, R * TS + 4);
  c.clip();
  const hint = g.hint && !busy(g) && g.idle > 5 ? g.hint : null;
  for (const o of g.vis.values()) {
    let s = o.s,
      x = cx(g, o.x),
      y = cy(g, o.y);
    if (o.s !== 1) o.s += (1 - o.s) * min(1, v.dt * 12);
    if (abs(o.s - 1) < 0.01) o.s = 1;
    // inişte hafif ezilme
    const lk = clock - o.land;
    let sy = 1;
    if (lk < 0.15) sy = 1 - 0.12 * sin((lk / 0.15) * PI);
    if (hint && ((hint[0][0] === o.r && hint[0][1] === o.c) || (hint[1][0] === o.r && hint[1][1] === o.c))) {
      const d = hint[0][0] === o.r && hint[0][1] === o.c ? 1 : -1;
      const hx = (hint[1][1] - hint[0][1]) * d,
        hy = (hint[1][0] - hint[0][0]) * d;
      const w = sin(clock * 9) * TS * 0.07;
      x += hx * w;
      y += hy * w;
    }
    if (o.kind === K.SPIN) v.glow(x, y, TS * 0.75, `rgba(160,255,110,${0.35 + 0.15 * sin(clock * 5)})`);
    else if (o.kind !== K.N) v.glow(x, y, TS * 0.62, 'rgba(255,255,255,0.22)');
    const img = v.tile(o.color, o.kind);
    const w = TS * s;
    c.drawImage(img, x - w / 2, y - (w * sy) / 2 + (w * (1 - sy)) / 2, w, w * sy);
    if (o.chain) c.drawImage(v.chain(), x - TS / 2, y - TS / 2, TS, TS);
  }
  // sönen taşlar
  g.dying = g.dying.filter((o) => {
    const k = (clock - o.dieAt) / 0.2;
    if (k >= 1) return false;
    const w = TS * (1 - k * 0.6);
    c.globalAlpha = 1 - k;
    c.drawImage(v.tile(o.color, o.kind), cx(g, o.c) - w / 2, cy(g, o.r) - w / 2, w, w);
    c.globalAlpha = 1;
    return true;
  });
  c.restore();
  // sandıklar
  g.cells.forEach((cell, i) => {
    if (cell.on && cell.crate) c.drawImage(v.crate(cell.crate), g.bx + (i % Cn) * TS, g.by + floor(i / Cn) * TS, TS, TS);
  });
  // ilk bölüm: kaydırma eli
  if (g.n === 1 && !tips.swipe && !popup && !busy(g)) {
    if (!g.tut) g.tut = g.b.findMoves(1)[0];
    const m = g.tut;
    if (m) {
      const k = (clock * 0.8) % 1;
      const e = k < 0.6 ? k / 0.6 : 1;
      const x = cx(g, m[0][1] + (m[1][1] - m[0][1]) * e),
        y = cy(g, m[0][0] + (m[1][0] - m[0][0]) * e);
      v.glow(cx(g, m[0][1]), cy(g, m[0][0]), TS * 0.7, 'rgba(255,255,180,0.5)');
      v.text('☝', x + 10, y + 34, 64, '#ffffff');
      v.box(W / 2, g.by - 34, 520, 56, '#0b1f36e6', '#ffd68a', 20);
      v.text(t.swipe, W / 2, g.by - 33, 30, '#fffdbb', 500);
    }
  }
}
// reklam işareti: ödüllü reklam isteyen her düğmede (tarayıcıda da) görünür
function adBadge(x, y, s = 1) {
  const w = 104 * s,
    h = 34 * s;
  v.box(x, y, w, h, '#e8322a', '#ffffff', 10 * s, 2);
  v.fitSprite('powerAd',x-w*.30,y,32*s,32*s);
  v.text(t.ad, x+w*.14, y + 1, 18 * s, '#ffffff', w*.64);
}
function bottomBar(g) {
  const y = H - 78 - BAN;
  if (g.arm) {
    // seçili güç: tahtadan bir taş seç ya da vazgeç
    v.box(W / 2 - 50, y, 500, 72, '#0b1f36e6', '#ffd68a', 22);
    boostIcon(boostOf(g.arm), W / 2 - 262, y, 58);
    v.text(t.tapTile, W / 2 - 40, y, 28, '#fff3a0', 380);
    button(W - 64, y, 84, 72, '×', cancelArm, 'red', 40);
  } else if (!g.ended) {
    // güç paneli düğmesi: son hamlelerde daha hızlı nabız atar
    const k = 1 + sin(clock * (g.b.moves <= 5 ? 9 : 4)) * 0.05;
    button(W - 134, y, 228 * k, 90 * k, '', () => (g.drawerOpen = !g.drawerOpen), 'gold');
    v.fitSprite('powerColor', W - 214, y - 2, 64,64);
    v.text(t.powers, W - 116, y - 14, 26, '#fffcef', 130);
    adBadge(W - 116, y + 22, 0.85);
  }
  if (error > clock) v.text(t.error, W / 2, H - 150 - BAN, 30, '#ff9684');
}
// sağdan kayan güç paneli
function drawer(g) {
  const want = g.drawerOpen && !popup && !g.ended ? 1 : 0;
  g.drawer += (want - g.drawer) * min(1, v.dt * 12);
  if (g.drawer < 0.01) return;
  const e = g.drawer,
    pw = 340,
    ih = 88,
    ph = 84 + BOOST.length * ih + 14;
  const top = TOP - 40,
    bot = H - BOTTOM - BAN + 30;
  const y0 = max(top, (top + bot - ph) / 2);
  const px = W - pw / 2 - 8 + (1 - e) * (pw + 30);
  v.box(W / 2, H / 2, W, H, `rgba(5,16,28,${(0.55 * e).toFixed(3)})`, '', 0);
  buttons.push({ x: W / 2, y: H / 2, w: W, h: H, fn: () => (g.drawerOpen = false) }); // dışına dokununca kapanır
  v.spriteRect('panelDrawer',px,y0+ph/2,pw,ph);
  v.text(t.powers, px - 24, y0 + 42, 34, '#ffe170', pw - 110);
  button(px + pw / 2 - 44, y0 + 42, 52, 48, '×', () => (g.drawerOpen = false), 'red', 30);
  BOOST.forEach((q, i) => {
    const y = y0 + 84 + i * ih + ih / 2,
      have = (inv[q.id] || 0)+(g.freeBoosts[q.id]||0),
      off = boostLeft(g, q) <= 0;
    button(px, y, pw - 28, ih - 12, '', () => useBoost(q), off ? 'dark' : have ? 'green' : 'blue');
    boostIcon(q, px - pw / 2 + 56, y, 60);
    v.text(t[q.key], px - 15, y, 23, off ? '#8a96a3' : '#fffcef', 135);
    if (off) v.text('✔', px + pw / 2 - 58, y, 32, '#8dff7a');
    else if (have) v.text('×' + have, px + pw / 2 - 58, y, 32, '#ffe14a');
    else adBadge(px + pw / 2 - 66, y, 0.82);
  });
}
function drawPlay(g) {
  const c = v.c;
  v.drawArea(g.L.area);
  c.save();
  if (v.shake > 0) c.translate((Math.random() - 0.5) * v.shake * 22, (Math.random() - 0.5) * v.shake * 22);
  drawBoard(g);
  c.restore();
}
// ---------- pencereler ----------
function introPanel(g) {
  const done = modal(600, 620);
  v.text(t.level.replace('{n}', g.n), W / 2, H / 2 - 276, 46, '#ffe170');
  v.text(t['a' + g.L.area], W / 2, H / 2 - 222, 24, '#bfe9ff', 540);
  v.text(t.goals, W / 2, H / 2 - 170, 30, '#fff3c4');
  const n = g.L.goals.length,
    gw = 170;
  g.L.goals.forEach((goal, i) => {
    const x = W / 2 + (i - (n - 1) / 2) * gw;
    v.spriteRect('panelGoal',x,H/2-70,gw-16,150);
    goalIcon(g, goal, x, H / 2 - 96, 84);
    v.text(goal.t === 'score' ? String(goal.n) : String(g.goals[i]), x, H / 2 - 22, 36, 'white', gw - 24);
  });
  const lines = g.L.goals.map((q) => (q.t === 'collect' ? t.collect : t[q.t])).filter((x, i, a) => a.indexOf(x) === i);
  lines.forEach((s, i) => v.text(s, W / 2, H / 2 + 40 + i * 36, 26, '#cfe9ff', 540));
  v.text(t.moves + ': ' + g.b.moves, W / 2, H / 2 + 150, 32, '#ffe778');
  button(W / 2, H / 2 + 230, 360, 88, t.start, () => {
    popup = null;
    if (g.n === 1 && !tips.swipe) g.tutOn = true;
  }, 'green', 42);
  button(W / 2 + 250, H / 2 - 278, 58, 54, '×', toMap, 'red', 32);
  done();
}
function winPanel(g) {
  const done=modal(640,820), mid=H/2;
  v.text(t.complete,W/2,mid-356,44,'#ffe170',550);
  const st=g.result.stars;
  for(let i=0;i<3;i++){
    const at=.25+i*.4,k=clamp((popT-at)/.25,0,1),x=W/2+(i-1)*142,y=mid-232-(i===1?18:0);
    v.fitSprite('uiStarEmpty',x,y,108,108);
    if(i<st&&k>0){
      if(!g['star'+i]){g['star'+i]=1;audio.play('star',.9,1+i*.12);v.burst('star',x,y,12,300,.6,'#ffe14a')}
      const size=108*(1+(1-k)*.6);v.fitSprite('uiStar',x,y,size,size);
    }
  }
  v.text(t.score+' '+g.result.score,W/2-60,mid-130,40,'#fffcef',380);
  heroSprite('celebrate',W/2+195,mid-55,150,176);
  v.fitSprite('mapChest',W/2-155,mid-55,68,68);
  v.text('+'+(g.result.doubled?g.result.coins*2:g.result.coins)+' '+t.coins,W/2-65,mid-55,28,'#ffe14a',195);
  if(!g.result.doubled){
    button(W/2-75,mid+25,354,68,'',()=>doubleWin(g),'gold');
    v.text(t.doubleCoins,W/2-105,mid+25,23,'#fffcef',215);
    adBadge(W/2+60,mid+25,.78);
  }else v.text('✔ '+t.rewardReady,W/2-65,mid+25,26,'#a4ffad',310);
  if(g.bonusGot){boostIcon(boostOf(g.bonusGot),W/2-190,mid+105,58);v.text('+1 '+t[boostOf(g.bonusGot).key],W/2-45,mid+105,27,'#ffe14a',230)}
  else{
    button(W/2,mid+108,462,76,'',winBonus,'gold');
    v.fitSprite('powerGift',W/2-187,mid+108,58,58);
    v.text(t.bonus,W/2-38,mid+108,25,'#fffcef',245);
    adBadge(W/2+154,mid+108,.95);
  }
  if(error>clock)v.text(t.error,W/2,mid+166,26,'#ff9684');
  button(W/2,mid+223,370,86,t.next,()=>leave(()=>startLevel(g.n+1)),'green',38);
  button(W/2,mid+330,300,66,t.map,()=>leave(toMap),'blue',30);
  done();
}
function losePanel(g) {
  const done = modal(600, 640);
  v.text(t.fail, W / 2, H / 2 - 270, 48, '#ffb38a', 560);
  heroSprite('sad',W/2,H/2-160,170,170);
  const n = g.L.goals.length;
  g.L.goals.forEach((goal, i) => {
    const x = W / 2 + (i - (n - 1) / 2) * 130;
    goalIcon(g, goal, x, H / 2 - 30, 56);
    const left = goal.t === 'score' ? max(0, goal.n - g.score) : g.goals[i];
    v.text(left > 0 ? String(left) : '✔', x, H / 2 + 22, 30, left > 0 ? 'white' : '#8dff7a');
  });
  let y = H / 2 + 110;
  if (g.extra < C.extraMax) {
    const k = 1 + sin(clock * 5) * 0.04;
    button(W / 2, y, 470 * k, 96 * k, '', extraMoves, 'gold');
    v.text(t.extra, W / 2 - 60, y - 1, 40, '#fffcef', 280);
    adBadge(W / 2 + 150, y, 1.05);
    y += 112;
  }
  button(W / 2, y, 360, 76, t.retry, () => leave(() => startLevel(g.n)), 'green', 34);
  button(W / 2, y + 88, 260, 60, t.map, () => leave(toMap), 'blue', 28);
  if (error > clock) v.text(t.error, W / 2, H / 2 + 60, 28, '#ff9684');
  done();
}
function pausePanel(g) {
  const done = modal(540, 560);
  v.text(t.pause, W / 2, H / 2 - 230, 50, '#ffdf61');
  button(W / 2, H / 2 - 120, 380, 84, t.resume, () => (popup = null), 'green', 38);
  button(W / 2, H / 2 - 20, 380, 70, t.retry, () => startLevel(g.n), 'blue', 30);
  button(W / 2, H / 2 + 70, 380, 70, t.map, toMap, 'blue', 30);
  button(W / 2 - 60, H / 2 + 170, 260, 64, t.language, () => openPopup('lang'), 'dark', 24);
  soundButton(W/2+150,H/2+170,80,64);
  done();
}
function langPanel() {
  const done = modal(640, 900);
  v.text(t.language, W / 2, H / 2 - 410, 44, '#ffe170');
  button(W / 2 + 280, H / 2 - 412, 56, 52, '×', () => (popup = mode === 'play' ? 'pause' : null), 'red', 32);
  LANGUAGES.forEach((l, i) => {
    const col = rtl ? 1 - (i % 2) : i % 2,
      row = floor(i / 2);
    button(W / 2 - 148 + col * 296, H / 2 - 330 + row * 100, 280, 82, l.flag + ' ' + l.name, () => {
      select(l.code);
      popup = mode === 'play' ? 'pause' : null;
    }, l === lang ? 'green' : 'blue', 26);
  });
  if(ads.privacyRequired)button(W/2,H/2+423,370,44,t.privacy,()=>ads.privacy(),'dark',23);
  done();
}
function giftPanel(){
  const done=modal(610,730),mid=H/2,c=chestToday(),free=giftReady(),q=boostOf(giftId);
  v.text(t.chest,W/2,mid-318,40,'#ffe170',510);
  coinsBar(W/2,mid-244,210);
  v.fitSprite('powerGift',W/2-100,mid-112,142,142);
  boostIcon(q,W/2+95,mid-112,125);
  v.text(t[q.key],W/2,mid-11,32,'#fffcef',500);
  if(free){
    v.text('+'+FREE_GIFT_COINS+' '+t.coins+' · +1',W/2,mid+42,30,'#ffe14a',480);
    button(W/2,mid+111,444,76,'',giftDouble,'gold');
    v.text('×2',W/2-72,mid+111,43,'#fffcef');
    adBadge(W/2+87,mid+111,1);
    button(W/2,mid+212,380,76,t.freeClaim,()=>takeGift(1),'green',30);
  }else if(c.ads<CHEST_LIMIT){
    v.text('+'+CHEST_COINS+' '+t.coins+' · +1',W/2,mid+49,30,'#ffe14a',490);
    button(W/2,mid+132,468,88,'',chestExtra,'gold');
    v.text(t.chestMore,W/2-68,mid+131,27,'#fffcef',260);
    adBadge(W/2+152,mid+132,1);
    v.text(c.ads+' / '+CHEST_LIMIT,W/2,mid+216,31,'#cfe9ff');
  }else v.text(t.chestLimit,W/2,mid+110,30,'#cfe9ff',500);
  if(error>clock)v.text(t.error,W/2,mid+272,24,'#ff9684');
  button(W/2,mid+310,250,56,t.resume,()=>popup=null,'blue',27);
  button(W/2+260,mid-319,56,52,'×',()=>popup=null,'red',32);
  done();
}
function wardrobePanel(){
  const done=modal(660,960),mid=H/2;
  v.text(t.wardrobe,W/2,mid-434,44,'#ffe170',560);
  coinsBar(W/2,mid-350,215);
  button(W/2+280,mid-436,58,56,'×',()=>popup=null,'red',30);
  SUITS.forEach((q,i)=>{
    const y=mid-242+i*182,owned=own(q.id),selected=wallet.suit===q.id;
    v.box(W/2,y,588,162,selected?'#225b5a':'#15314c','#f6ce75',22);
    const id=q.id==='sailor'?'happy':'outfit_'+q.id+'_happy';
    v.fitSprite(id,W/2-211,y,145,145);
    v.text(t[q.key],W/2+35,y-40,30,'#fffcef',355);
    if(owned)button(W/2+32,y+32,315,72,selected?t.equipped:t.equip,()=>equip(q.id),selected?'dark':'green',28);
    else{
      button(W/2-54,y+32,166,74,'◉ '+q.cost,()=>{if(!buySuit(q.id))error=clock+2},'blue',25);
      button(W/2+127,y+32,184,74,'',()=>rewardFor(()=>watchSuit(q.id)),'gold');
      adBadge(W/2+92,y+32,.78);v.text(suitWatch(q.id)+'/'+q.ads,W/2+170,y+32,24,'#fffcef');
    }
  });
  if(error>clock)v.text(t.error,W/2,mid+437,24,'#ff9684');
  done();
}
function skillsPanel(){
  const done=modal(660,960),mid=H/2;
  v.text(t.skills,W/2,mid-434,44,'#ffe170',560);
  coinsBar(W/2,mid-350,215);
  button(W/2+280,mid-436,58,56,'×',()=>popup=null,'red',30);
  SKILLS.forEach((q,i)=>{
    const y=mid-242+i*182,cost=skillPrice(q.id),level=rank(q.id);
    v.box(W/2,y,588,162,'#163755','#f6ce75',22);
    v.fitSprite(q.icon,W/2-211,y,108,108);
    v.text(t[q.key],W/2+22,y-43,28,'#fffcef',355);
    const detail=q.id==='moves'?'+'+level:q.id==='guide'?hintDelay().toFixed(1)+'s':q.id==='starter'?String(level):'+'+15*level+'%';
    v.text(detail+'  ·  '+level+'/'+q.costs.length,W/2+24,y-7,24,'#ffe14a',370);
    if(cost===undefined)v.text('✔ '+t.maxed,W/2+26,y+42,29,'#8dff7a',360);
    else{
      button(W/2-54,y+40,166,66,'◉ '+cost,()=>{if(!buySkill(q.id))error=clock+2},'blue',25);
      button(W/2+127,y+40,184,66,'',()=>rewardFor(()=>watchSkill(q.id)),'gold');
      adBadge(W/2+92,y+40,.78);v.text(skillWatch(q.id)+'/'+AD_WATCHES_PER_SKILL,W/2+170,y+40,23,'#fffcef');
    }
  });
  if(error>clock)v.text(t.error,W/2,mid+437,24,'#ff9684');
  done();
}
// ---------- main menu: live character over the actual bright harbor scene ----------
function menu(){
  v.drawArea(0);
  const h=H-BAN;
  coinsBar(106,40,186);
  toolbar(40);
  v.fitSprite('logo',W/2,Math.max(140,h*.16),520,220);
  heroSprite('hero',W/2,h*.40+sin(clock*2.3)*8,380,Math.min(430,h*.36));
  const k=1+sin(clock*3)*.027;
  button(W/2,h*.65,420*k,102*k,t.play.toLocaleUpperCase(lang.code),()=>{mapFocus=true;change('map')},'green',49);
  const y=h*.79,items=[['wardrobe','happy',()=>openPopup('wardrobe')],['skills','powerColor',()=>openPopup('skills')],['chest','powerGift',openGift]];
  items.forEach(([key,id,fn],i)=>{
    const x=W/2+(i-1)*222;
    button(x,y,200,145,'',fn,'blue');
    v.fitSprite(id,x,y-23,74,74);v.text(t[key],x,y+37,24,'#fffcef',180);
  });
  v.fitSprite('uiStar',W/2-95,h*.9,40,40);v.text(String(starTotal),W/2-52,h*.9,27,'#ffe14a');
  v.text(t.best+' '+unlocked,W/2+84,h*.9,26,'#fffcef',200);
  v.text('v'+C.surum,52,h-22,20,'#ffffffcc');
  if(web)v.text('WEB TEST · O ⛶',W/2,h-22,18,'#fff3c4',420);
}
// ---------- harita ----------
// sonsuz harita: açık bölümün 15 ilerisine kadar (10'un katına yuvarlı) gösterilir, bölgeler 10'ar bölümde döner
const GAP = 150;
let MAPN = 60,
  MAPH = MAPN * GAP + 560;
function mapSize() {
  MAPN = max(60, Math.ceil((unlocked + 15) / 10) * 10);
  MAPH = MAPN * GAP + 560;
}
const nodePos = (i) => [W / 2 + sin(i * 0.85) * 190, MAPH - 290 - (i - 1) * GAP];
function mapRng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function mapTap(x, y) {
  const near=round((MAPH-290-mapY-y)/GAP)+1;
  for(let i=max(1,near-1);i<=min(MAPN,near+1);i++){
    const [nx,ny]=nodePos(i);
    if (Math.hypot(x - nx, y - (ny - mapY)) < 52 && i <= unlocked) {
      audio.play('click', 0.8);
      startLevel(i);
      return;
    }
  }
}
function drawMap() {
  const c = v.c;
  if (mapFocus) {
    mapSize();
    mapY = nodePos(unlocked)[1] - H * 0.55;
    mapFocus = false;
  }
  if (!mapDrag) {
    mapY += mapVel * v.dt;
    mapVel *= Math.pow(0.04, v.dt);
  }
  mapY = clamp(mapY, 0, MAPH - H + BAN);
  // bölge şeritleri (her 10 bölüm bir bölge, 6 bölge sırayla döner)
  const bands=MAPN/10;
  const first=max(1,floor((MAPH-290-mapY-H)/GAP)),last=min(MAPN,Math.ceil((MAPH-290-mapY)/GAP)+2);
  const bandFirst=max(0,floor((first-1)/10)-1),bandLast=min(bands-1,floor((last-1)/10)+1);
  for(let b=bandFirst;b<=bandLast;b++){
    const yb = b === 0 ? MAPH : nodePos(b * 10)[1] - GAP / 2,
      yt = b === bands - 1 ? 0 : nodePos(b * 10 + 10)[1] - GAP / 2;
    const top = yt - mapY,
      bot = yb - mapY;
    if (bot < 0 || top > H) continue;
    const L = AREA_LOOK[b % AREAS];
    const g = c.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, L.sea[1]);
    g.addColorStop(1, L.sea[0]);
    c.fillStyle = g;
    c.fillRect(0, max(0, top), W, min(H, bot) - max(0, top) + 1);
  }
  // süsler (dalga, ada, kaya, şamandıra)

  for (let i = first; i <= last; i++) {
    const R = mapRng(i * 31 + 7);
    const [nx, ny] = nodePos(i);
    const sy = ny - mapY;
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = 'rgba(255,255,255,0.18)';
      c.lineWidth = 3;
      const x = R() * W,
        y = sy + (R() - 0.5) * GAP;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 15, y - 8, x + 30, y);
      c.quadraticCurveTo(x + 45, y + 8, x + 60, y);
      c.stroke();
    }
    const side = nx < W / 2 ? 1 : -1;
    const dx = W / 2 + side * (200 + R() * 90),
      dy = sy + (R() - 0.5) * 60;
    const decor=['mapIsland','mapRock','mapBuoy','mapBoat','mapGull','mapWave','mapChest'];
    const kind=floor(R()*decor.length), dims=[128,106,94,120,94,108,92];
    v.fitSprite(decor[kind],dx,dy,dims[kind],dims[kind],0,.96);

  }
  // yol
  c.setLineDash([4, 18]);
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,246,210,0.85)';
  c.lineWidth = 9;
  c.beginPath();
  for (let i = max(1, first - 1); i <= min(MAPN, last + 1); i++) {
    const [x, y] = nodePos(i);
    i === max(1, first - 1) ? c.moveTo(x, y - mapY) : c.lineTo(x, y - mapY);
  }
  c.stroke();
  c.setLineDash([]);
  // bölge adları
  for(let b=bandFirst;b<=bandLast;b++){
    const [, y] = nodePos(b * 10 + 1);
    const sy = y - mapY + 92;
    if (sy < -40 || sy > H + 40) continue;
    const lap = floor(b / AREAS); // 2. turdan sonra bölge adının yanında tur numarası
    v.spriteRect('panelRibbon',W/2,sy,390,62);
    v.text(t['a' + (b % AREAS)] + (lap ? ' ' + (lap + 1) : ''), W / 2, sy + 1, 28, '#fff3c4', 360);
  }
  // düğümler
  for (let i = first; i <= last; i++) {
    const [x, y0] = nodePos(i),
      y = y0 - mapY;
    const open = i <= unlocked,
      cur = i === unlocked,
      st = stars[i - 1] || 0;
    const r = cur ? 46 + sin(clock * 4) * 3 : 42;
    v.box(x,y,r*1.34,r*1.34,open?'#123552':'#233447','',r*.7);
    v.fitSprite(cur?'mapCurrent':'mapMarker',x,y,r*2.2,r*2.2,0,open?1:.65);
    if(open) v.text(String(i),x,y+2,34,'#ffffff'); else v.fitSprite('uiLock',x,y,36,36);
    if(st) for(let k=0;k<3;k++) v.fitSprite(k<st?'uiStar':'uiStarEmpty',x+(k-1)*26,y+52-(k===1?6:0),28,28);
    if(cur)heroSprite('pop',x,y-82+sin(clock*3)*5,84,84);
  }
  // üst çubuk
  v.box(W / 2, 36, W, 76, '#0b1f36cc', '', 0);
  button(44, 36, 64, 52, '←', () => change('menu'), 'red', 32);
  coinsBar(W/2-105,36,190);
  v.fitSprite('uiStar',W/2+14,36,36,36);
  v.text(String(starTotal),W/2+73,37,26,'#ffe14a',105);
  toolbar(36);
  // günlük hediye (günde bir kez)
  if (!popup) {
    const k = 1 + sin(clock * 5) * 0.06,
      y = H - 110 - BAN;
    v.glow(W - 86, y, 70, 'rgba(255,220,120,0.4)');
    iconButton('powerGift',W-86,y,116*k,108*k,openGift);
    v.text(t.chest,W-86,y+74,22,'#fff3c4',175);
    iconButton('happy',82,y,112,106,()=>openPopup('wardrobe'));
    v.text(t.wardrobe,82,y+74,22,'#fff3c4',170);
    // Jump back to highest unlocked stage even after scrolling far into history.
    button(W/2,y+34,220,58,t.level.replace('{n}',unlocked),()=>{mapFocus=true;mapVel=0},'green',25);
  }
}
// ---------- döngü ----------
function tick(ms) {
  const dt = Math.min(0.05, ms / 1000);
  v.dt = dt;
  clock += dt;
  popT += dt;
  if (v.shake > 0) v.shake = Math.max(0, v.shake - dt);
  const c = v.c;
  c.setTransform(RS, 0, 0, RS, 0, 0);
  c.direction = rtl ? 'rtl' : 'ltr';
  document.documentElement.lang = lang.code;
  buttons.length = 0;
  banUpdate();
  const g = G;
  // banner yüksekliği değişince (ilk yükleme) oyun alanı yeniden yerleşir
  if (mode === 'play' && g && abs(g.ban - BAN) > 2) layout(g);
  if (mode === 'play' && g) {
    if (!popup || g.ended) stepPhases(g, dt);
    g.shownScore += (g.score - g.shownScore) * min(1, dt * 6);
    if (!busy(g)) {
      g.idle += dt;
      if (g.idle > hintDelay() && !g.hint) g.hint = g.b.findMoves(1)[0] || null;
    }
    if (g.tutOn && g.b.moves < g.L.moves) {
      g.tutOn = false;
      tips.swipe = 1;
      saveProgress();
    }
    drawPlay(g);
    v.effects(dt);
    hud(g);
    bottomBar(g);
    drawer(g);
    if (popup) buttons.length = 0;
    if (popup === 'intro') introPanel(g);
    else if (popup === 'win') winPanel(g);
    else if (popup === 'lose') losePanel(g);
    else if (popup === 'pause') pausePanel(g);
    else if (popup === 'lang') langPanel();
  } else {
    if(mode==='map')drawMap();else menu();
    v.effects(dt);
    if(popup){
      buttons.length=0;
      if(popup==='lang')langPanel();
      else if(popup==='gift')giftPanel();
      else if(popup==='wardrobe')wardrobePanel();
      else if(popup==='skills')skillsPanel();
    }
  }
  // tarayıcıda (yalnız test) banner yer tutucusu: uygulamada gerçek banner bu alanı kaplar
  if (web && BAN) {
    v.box(W / 2, H - BAN / 2, W, BAN, '#000000cc', '#ffffff40', 0);
    v.text('AdMob banner', W / 2, H - BAN / 2, 22, '#ffffff99');
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
}
class Harbor extends Phaser.Scene {
  preload() {
    this.load.image('atlas', 'assets/atlas.webp');
    this.load.json('frames', 'assets/atlas.json');
    this.load.image('coast', 'assets/coast.webp');
    this.load.image('cover', 'assets/cover.webp');
    for(const art of AREA_ART) this.load.image('area-'+art,'assets/area-'+art+'.webp');
    this.load.on('progress', (p) => {
      const el = document.getElementById('color');
      if (el) el.style.clipPath = 'inset(0 ' + (100 - p * 100) + '% 0 0)';
    });
  }
  create() {
    canvas = this.game.canvas;
    coverImg = this.textures.get('cover').getSourceImage();
    v = new View(canvas.getContext('2d'), this.textures.get('atlas').getSourceImage(), this.cache.json.get('frames'), this.textures.get('coast').getSourceImage(), W, H, RS, AREA_ART.map(k=>this.textures.get('area-'+k).getSourceImage()));
    this.game.events.on('postrender', () => tick(this.game.loop.delta));
    bind();
    ads.init(audio);
    bannerCheck();
    setTimeout(() => document.getElementById('load')?.remove(), 250);
  }
}
Promise.all([document.fonts.load('24px Lilita', 'POPEYE MATCH Ğ'), document.fonts.ready]).then(
  () =>
    new Phaser.Game({
      type: Phaser.CANVAS,
      width: Math.round(W * RS),
      height: Math.round(H * RS),
      scene: Harbor,
      audio: { noAudio: true },
      input: { keyboard: false, mouse: false, touch: false },
      fps: { target: C.fps },
      banner: false,
      transparent: true,
    }),
);
