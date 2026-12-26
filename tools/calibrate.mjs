// Bölüm ayarı: her bölümü bot ile oynar, hamle sayısını ve yıldız puanlarını js/levelcal.js'e yazar.
// Kullanım: node tools/calibrate.mjs   (yaklaşık 1-2 dk)
import fs from 'fs';
import { levelData, COUNT } from '../js/levels.js';
import { playLevel } from './bot.mjs';
const N = 16;
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const out = [];
for (let n = 1; n <= COUNT; n++) {
  // hedef: bot 3/4 oyunu bu kadar hamlede bitirsin; çok zorsa kolaylık artar
  const target = 10 + n * 0.35;
  let L, used, ease;
  for (ease = 0; ease <= 3; ease++) {
    L = levelData(n, ease);
    L.moves = 99;
    used = [];
    for (let s = 1; s <= N; s++) {
      const r = playLevel(L, s * 101 + n);
      used.push(r.won ? r.used : 99);
    }
    if (q(used, 0.75) <= target * 1.4) break;
  }
  ease = Math.min(ease, 3);
  const f = n <= 5 ? 1.6 : n <= 15 ? 1.4 : n <= 30 ? 1.28 : 1.2;
  const moves = Math.max(12, Math.min(45, Math.ceil(q(used, 0.75) * f + 2)));
  L.moves = moves;
  const scores = [];
  let wins = 0;
  for (let s = 1; s <= N; s++) {
    const r = playLevel(L, s * 977 + n);
    if (r.won) (wins++, scores.push(r.score));
  }
  const med = scores.length ? q(scores, 0.5) : moves * 900;
  const s2 = Math.round((med * 0.8) / 500) * 500,
    s3 = Math.round((q(scores.length ? scores : [med], 0.8) * 1.05) / 500) * 500;
  out.push([moves, s2, Math.max(s3, s2 + 1000), ease]);
  console.log(n, 'ease', ease, 'p75', q(used, 0.75), 'max', Math.max(...used), 'moves', moves, 'win', wins + '/' + N, 'stars', s2, s3, JSON.stringify(L.goals.map((g) => g.t + (g.n || ''))));
}
fs.writeFileSync(new URL('../js/levelcal.js', import.meta.url), '// tools/calibrate.mjs üretir: [hamle, 2 yıldız, 3 yıldız] (bölüm başına)\nexport const CAL = ' + JSON.stringify(out) + ';\n');
