// Bölüm ayarı: her bölümü bot ile oynar, hamle sayısını ve yıldız puanlarını js/levelcal.js'e yazar.
// Kullanım: node tools/calibrate.mjs [başlangıç]   (240 bölüm ~15 dk; başlangıç verilirse öncekiler korunur)
import fs from 'fs';
import { levelData, POOL } from '../js/levels.js';
import { CAL } from '../js/levelcal.js';
import { playLevel } from './bot.mjs';
const N = 16;
const START = Math.max(1, +process.argv[2] || 1);
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const out = CAL.slice(0, START - 1);
for (let n = START; n <= POOL; n++) {
  // hedef: bot 3/4 oyunu bu kadar hamlede bitirsin; çok zorsa kolaylık artar
  const target = 10 + n * 0.35;
  const f = n <= 5 ? 1.6 : n <= 15 ? 1.4 : n <= 30 ? 1.28 : 1.2 - Math.min(0.12, Math.max(0, n - 60) * 0.0007);
  let res;
  for (let ease = 0; ease <= 3; ease++) {
    const L = levelData(n, ease);
    L.moves = 99;
    const used = [];
    for (let s = 1; s <= N; s++) {
      const r = playLevel(L, s * 101 + n);
      used.push(r.won ? r.used : 99);
    }
    if (ease < 3 && q(used, 0.75) > target * 1.4) continue;
    const moves = Math.max(12, Math.min(45, Math.ceil(q(used, 0.75) * f + 2)));
    L.moves = moves;
    const scores = [];
    let wins = 0;
    for (let s = 1; s <= N; s++) {
      const r = playLevel(L, s * 977 + n);
      if (r.won) (wins++, scores.push(r.score));
    }
    res = { ease, used, moves, scores, wins, L };
    // 60'tan sonra: bot ayarlı hamleyle en az 10/16 kazanmazsa kolaylık artar (ilk 60 bölüm eski kuralla)
    if (n <= 60 || wins >= 10 || ease === 3) break;
  }
  const { ease, used, moves, scores, wins, L } = res;
  const med = scores.length ? q(scores, 0.5) : moves * 900;
  const s2 = Math.round((med * 0.8) / 500) * 500,
    s3 = Math.round((q(scores.length ? scores : [med], 0.8) * 1.05) / 500) * 500;
  out.push([moves, s2, Math.max(s3, s2 + 1000), ease]);
  console.log(n, 'ease', ease, 'p75', q(used, 0.75), 'max', Math.max(...used), 'moves', moves, 'win', wins + '/' + N, 'stars', s2, s3, JSON.stringify(L.goals.map((g) => g.t + (g.n || ''))));
}
fs.writeFileSync(new URL('../js/levelcal.js', import.meta.url), '// tools/calibrate.mjs üretir: [hamle, 2 yıldız, 3 yıldız, kolaylık] (bölüm başına)\nexport const CAL = ' + JSON.stringify(out) + ';\n');
