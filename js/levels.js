// Bölümler: veri tabanlı üretici (aynı numara her zaman aynı bölüm). Şekil kütüphanesi + engel desenleri.
// Hamle ve yıldız puanları tools/calibrate.mjs ile botla ayarlanır (js/levelcal.js); yoksa formül kullanılır.
import { rng } from './board.js';
import { CAL } from './levelcal.js';

export const AREAS = 6; // her bölge 10 bölüm, bölgeler sırayla döner
export const POOL = 240; // botla ayarlı bölüm sayısı (tools/calibrate.mjs)
export const LOOP = 120; // sonsuz: POOL'dan sonra son LOOP bölümün düzeni döner, her turda hamle azalır
export const areaOf = (n) => Math.floor((n - 1) / 10) % AREAS;
// '#' oynanır, '-' boşluk (9x9)
const SHAPES = [
  ['#########', '#########', '#########', '#########', '#########', '#########', '#########', '#########', '#########'],
  ['--#####--', '-#######-', '#########', '#########', '#########', '#########', '#########', '-#######-', '--#####--'],
  ['#########', '#########', '-#######-', '--#####--', '--#####--', '--#####--', '-#######-', '#########', '#########'],
  ['---###---', '---###---', '#########', '#########', '#########', '#########', '#########', '---###---', '---###---'],
  ['#########', '#########', '###---###', '###---###', '###---###', '#########', '#########', '#########', '#########'],
  ['-##---##-', '####-####', '#########', '#########', '#########', '-#######-', '--#####--', '---###---', '----#----'],
  ['----#----', '---###---', '--#####--', '-#######-', '#########', '#########', '#########', '-#######-', '--#####--'],
  ['##-###-##', '##-###-##', '#########', '#########', '#########', '#########', '#########', '##-###-##', '##-###-##'],
  ['#########', '-#######-', '#########', '-#######-', '#########', '-#######-', '#########', '-#######-', '#########'],
  ['###---###', '###---###', '###---###', '#########', '#########', '#########', '###---###', '###---###', '###---###'],
  ['#########', '#########', '#########', '##-----##', '##-----##', '#########', '#########', '#########', '#########'],
  ['-#######-', '#########', '#########', '###-#-###', '#########', '#########', '###-#-###', '#########', '-#######-'],
];
const CROP = (rows, n) => {
  // ilk bölümler küçük tahta: ortadan n x n
  const o = (9 - n) >> 1;
  return rows.slice(o, o + n).map((r) => r.slice(o, o + n));
};

function cal(n) {
  return CAL && CAL[n - 1];
}

export function levelData(n, easeArg) {
  if (n > POOL) {
    // sonsuz bölümler: ayarlı bir düzen, her turda %5 daha az hamle (en az %82) ve buna göre yıldız puanı
    const k = Math.floor((n - POOL - 1) / LOOP) + 1;
    const L = levelData(POOL - LOOP + 1 + ((n - POOL - 1) % LOOP));
    const f = Math.max(0.82, 1 - 0.05 * k);
    L.n = n;
    L.area = areaOf(n);
    L.moves = Math.max(10, Math.round(L.moves * f));
    L.stars = L.stars.map((x) => Math.round((x * f) / 500) * 500);
    return L;
  }
  const c0 = cal(n);
  // kolaylık (0-3): bot çok zorlanırsa ayar aracı artırır
  const ease = easeArg ?? (c0 ? c0[3] || 0 : 0);
  const R = rng(n * 7919 + 13);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const area = areaOf(n);
  const late = Math.max(0, n - 60); // 60'tan sonra zorluk yavaşça artar (ilk 60 bölüm aynı kalır)
  let size = n <= 2 ? 7 : n <= 6 ? 8 : 9;
  let shape = n <= 3 ? 0 : n <= 8 ? pick([0, 1, 3, 6]) : 1 + Math.floor(R() * (SHAPES.length - 1));
  let rows = CROP(SHAPES[shape], size).map((r) => r.split(''));
  const colors = n <= 22 || ease >= 1 ? 5 : n % 4 === 0 ? 5 : 6;
  // özellik açılışı
  const feats = [];
  const more = Math.min(0.25, late * 0.0015);
  if (n >= 6 && (n <= 10 || R() < 0.55 + more)) feats.push('weed');
  if (n >= 11 && (n <= 13 || R() < 0.5 + more)) feats.push('crate');
  if (n >= 18 && (n <= 20 || R() < 0.4 + more)) feats.push('chain');
  const H = rows.length,
    W = rows[0].length;
  const on = (r, c) => rows[r] && rows[r][c] && rows[r][c] !== '-' && rows[r][c] !== ' ';
  const sym = (r, c, ch) => {
    // yatay simetrik boya
    for (const cc of [c, W - 1 - c]) if (on(r, cc)) rows[r][cc] = ch;
  };
  const hard = n >= 26 && ease < 2;
  if (feats.includes('weed')) {
    const pat0 = Math.floor(R() * 4);
    const pat = ease >= 3 ? 0 : pat0;
    for (let r = 0; r < H; r++)
      for (let c = 0; c <= W >> 1; c++) {
        const inPat =
          pat === 0 ? r >= H - 3 : pat === 1 ? Math.abs(r - (H >> 1)) + Math.abs(c - (W >> 1)) <= 2 + (n > 30) : pat === 2 ? (r + c) % 2 === 0 && r > 1 : c <= 1 || r >= H - 2;
        if (inPat) sym(r, c, hard && R() < 0.4 ? 'W' : 'w');
      }
  }
  if (feats.includes('crate')) {
    const pat = Math.floor(R() * 3);
    for (let r = 0; r < H; r++)
      for (let c = 0; c <= W >> 1; c++) {
        const inPat = pat === 0 ? r === (H >> 1) && c % 2 === 0 : pat === 1 ? (r === 2 || r === H - 3) && c >= 1 && c <= 2 : r >= H - 2 && c % 3 !== 1;
        if (inPat && on(r, c)) sym(r, c, n >= 30 && ease < 2 && R() < 0.5 ? 'X' : 'x');
      }
  }
  if (feats.includes('chain')) {
    const k = Math.ceil((3 + Math.floor(R() * (2 + Math.min(n, 90) / 15))) / (ease >= 3 ? 2 : 1));
    for (let i = 0; i < k; i++) {
      const r = Math.floor(R() * H),
        c = Math.floor(R() * ((W >> 1) + 1));
      if (on(r, c) && (rows[r][c] === '#' || rows[r][c] === 'w')) sym(r, c, rows[r][c] === 'w' ? 'C' : 'c');
    }
  }
  const map = rows.map((r) => r.map((ch) => (ch === '-' ? ' ' : ch === '#' ? '.' : ch)).join(''));
  // hedefler
  const goals = [];
  if (feats.includes('weed')) goals.push({ t: 'weed' });
  if (feats.includes('crate')) goals.push({ t: 'crate' });
  if (feats.includes('chain')) goals.push({ t: 'chain' });
  if (goals.length < 2 && (goals.length === 0 || R() < 0.6)) {
    const k = goals.length ? 1 : n <= 2 ? 1 : n === 3 ? 2 : 1 + (R() < 0.5);
    const used = new Set();
    for (let i = 0; i < k; i++) {
      let col;
      do col = Math.floor(R() * colors);
      while (used.has(col));
      used.add(col);
      goals.push({ t: 'collect', color: col, n: Math.round(((18 + Math.min(n, 60) * 0.9 + late * 0.2) * (k > 1 || goals.length ? 0.7 : 1) * (ease >= 2 ? 0.75 : 1)) / 5) * 5 });
    }
  }
  const c = easeArg === undefined ? c0 : null;
  const moves = c ? c[0] : Math.max(14, 30 - Math.floor(n / 6));
  const stars = c ? [c[1], c[2]] : [moves * 500, moves * 800];
  return { n, area, map, colors, goals, moves, stars, feats, ease };
}
