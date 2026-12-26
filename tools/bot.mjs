// Açgözlü bot: her geçerli hamleyi kopyada dener, hedef ilerlemesi + puana göre seçer.
import { Board } from '../js/board.js';
const left = (b) => b.goals.reduce((s, g) => s + (g.t === 'score' ? Math.max(0, g.n - b.score) / 300 : Math.max(0, g.left)), 0);
export function playLevel(level, seed, { skill = 1 } = {}) {
  const b = new Board(level, seed);
  let r = seed * 31 + 7;
  const rand = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  let used = 0;
  while (b.moves > 0 && !b.goalsDone()) {
    const moves = b.findMoves();
    if (!moves.length) break;
    let best = null,
      bv = -1e9;
    const l0 = left(b);
    for (const m of moves) {
      const k = b.clone();
      const s0 = k.score;
      k.play(m[0], m[1]);
      let v = (l0 - left(k)) * 10 + (k.score - s0) / 200 + rand() * 2;
      if (rand() > skill) v = rand() * 5;
      if (v > bv) (bv = v), (best = m);
    }
    b.play(best[0], best[1]);
    used++;
  }
  const won = b.goalsDone();
  if (won) b.finale();
  return { won, used, score: b.score, movesLeft: b.moves };
}
