// Popeye Match oyun mantığı (saf modül: tarayıcı ve node'da aynı çalışır, çizim yok).
// Tahta hücreleri: on (oynanır), crate (sandık canı 0-2), weed (yosun katmanı 0-2), t (taş ya da null).
// Taş: {id, color 0-5 (ıspanakta -1), kind (N/WH/WV/KEG/SPIN), chain (0/1)}.
// Her hamle "evre" listesi döndürür (clear / convert / fall / shuffle); çizim bunları sırayla oynatır.
export const K = { N: 0, WH: 1, WV: 2, KEG: 3, SPIN: 4 };
export const isWave = (k) => k === K.WH || k === K.WV;
export const PTS = { tile: 60, crate: 100, weed: 100, chain: 80, made: 120, finale: 300 };

export function rng(seed) {
  let s = seed >>> 0 || 1;
  const f = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  f.state = () => s;
  f.set = (v) => (s = v);
  return f;
}

// Bölüm haritası karakterleri: ' ' boşluk, '.' taş, 'w' / 'W' yosun 1 / 2, 'x' / 'X' sandık 1 / 2,
// 'c' zincirli taş, 'C' zincirli taş + yosun
export class Board {
  constructor(level, seed = 1) {
    this.L = level;
    this.R = level.map.length;
    this.C = level.map[0].length;
    this.colors = level.colors;
    this.rand = rng(seed);
    this.nextId = 1;
    this.score = 0;
    this.moves = level.moves;
    this.cells = [];
    for (let r = 0; r < this.R; r++)
      for (let c = 0; c < this.C; c++) {
        const ch = level.map[r][c] || ' ';
        this.cells.push({
          on: ch !== ' ',
          crate: ch === 'x' ? 1 : ch === 'X' ? 2 : 0,
          weed: ch === 'w' || ch === 'C' ? 1 : ch === 'W' ? 2 : 0,
          lock: ch === 'c' || ch === 'C',
          t: null,
        });
      }
    const count = (f) => this.cells.filter(f).length;
    this.goals = level.goals.map((g) => ({
      ...g,
      left:
        g.t === 'weed'
          ? count((x) => x.weed > 0)
          : g.t === 'crate'
            ? count((x) => x.crate > 0)
            : g.t === 'chain'
              ? count((x) => x.lock)
              : g.n,
    }));
    this.fill();
    for (const x of this.cells) {
      if (x.lock && x.t) x.t.chain = 1;
      delete x.lock;
    }
  }
  idx(r, c) {
    return r * this.C + c;
  }
  at(r, c) {
    return r < 0 || c < 0 || r >= this.R || c >= this.C ? null : this.cells[r * this.C + c];
  }
  tileAt(r, c) {
    const x = this.at(r, c);
    return x && x.on ? x.t : null;
  }
  newTile(color, kind = K.N) {
    return { id: this.nextId++, color: kind === K.SPIN ? -1 : color, kind, chain: 0 };
  }
  randColor() {
    return Math.floor(this.rand() * this.colors);
  }
  // Başlangıç: eşleşme olmadan doldur, en az bir hamle olsun
  fill() {
    for (let tries = 0; tries < 60; tries++) {
      for (let r = 0; r < this.R; r++)
        for (let c = 0; c < this.C; c++) {
          const x = this.at(r, c);
          if (!x.on || x.crate) continue;
          let col,
            n = 0;
          do col = this.randColor();
          while (n++ < 30 && this.makesRun(r, c, col));
          x.t = this.newTile(col);
        }
      if (!this.findGroups().length && this.findMoves(1).length) return;
    }
  }
  makesRun(r, c, col) {
    const same = (rr, cc) => {
      const t = this.tileAt(rr, cc);
      return t && t.kind !== K.SPIN && t.color === col;
    };
    return (same(r, c - 1) && same(r, c - 2)) || (same(r - 1, c) && same(r - 2, c));
  }
  movable(r, c) {
    const x = this.at(r, c);
    return x && x.on && !x.crate && x.t && !x.t.chain;
  }
  // ---------- eşleşme arama ----------
  runs() {
    const out = [];
    const col = (r, c) => {
      const t = this.tileAt(r, c);
      return t && t.kind !== K.SPIN && !(this.at(r, c).crate) ? t.color : -9;
    };
    for (let r = 0; r < this.R; r++)
      for (let c = 0; c < this.C; ) {
        const v = col(r, c);
        let e = c + 1;
        while (e < this.C && v >= 0 && col(r, e) === v) e++;
        if (v >= 0 && e - c >= 3) out.push({ dir: 'h', cells: Array.from({ length: e - c }, (_, i) => this.idx(r, c + i)) });
        c = e;
      }
    for (let c = 0; c < this.C; c++)
      for (let r = 0; r < this.R; ) {
        const v = col(r, c);
        let e = r + 1;
        while (e < this.R && v >= 0 && col(e, c) === v) e++;
        if (v >= 0 && e - r >= 3) out.push({ dir: 'v', cells: Array.from({ length: e - r }, (_, i) => this.idx(r + i, c)) });
        r = e;
      }
    return out;
  }
  // kesişen dizileri tek grupta topla
  findGroups() {
    const rs = this.runs();
    const parent = rs.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const owner = new Map();
    rs.forEach((run, i) =>
      run.cells.forEach((ci) => {
        if (owner.has(ci)) parent[find(i)] = find(owner.get(ci));
        else owner.set(ci, i);
      }),
    );
    const groups = new Map();
    rs.forEach((run, i) => {
      const g = find(i);
      if (!groups.has(g)) groups.set(g, { runs: [], cells: new Set() });
      groups.get(g).runs.push(run);
      run.cells.forEach((ci) => groups.get(g).cells.add(ci));
    });
    return [...groups.values()];
  }
  // ---------- hamleler ----------
  adjacent(a, b) {
    return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
  }
  // takas geçerli mi? (taşları değiştirip eşleşmeye / özel birleşime bakar)
  validSwap(a, b) {
    if (!this.adjacent(a, b) || !this.movable(a[0], a[1]) || !this.movable(b[0], b[1])) return false;
    const ta = this.tileAt(a[0], a[1]),
      tb = this.tileAt(b[0], b[1]);
    if (ta.kind === K.SPIN || tb.kind === K.SPIN) return true;
    if (ta.kind !== K.N && tb.kind !== K.N) return true;
    this.swapTiles(a, b);
    const ok = this.lineAt(a[0], a[1]) || this.lineAt(b[0], b[1]);
    this.swapTiles(a, b);
    return ok;
  }
  lineAt(r, c) {
    const t = this.tileAt(r, c);
    if (!t || t.kind === K.SPIN) return false;
    const same = (rr, cc) => {
      const u = this.tileAt(rr, cc);
      return u && u.kind !== K.SPIN && u.color === t.color && !this.at(rr, cc).crate;
    };
    let h = 1,
      v = 1;
    for (let k = c - 1; same(r, k); k--) h++;
    for (let k = c + 1; same(r, k); k++) h++;
    for (let k = r - 1; same(k, c); k--) v++;
    for (let k = r + 1; same(k, c); k++) v++;
    return h >= 3 || v >= 3;
  }
  swapTiles(a, b) {
    const x = this.at(a[0], a[1]),
      y = this.at(b[0], b[1]);
    [x.t, y.t] = [y.t, x.t];
  }
  findMoves(limit = 999) {
    const out = [];
    for (let r = 0; r < this.R; r++)
      for (let c = 0; c < this.C; c++)
        for (const [dr, dc] of [
          [0, 1],
          [1, 0],
        ]) {
          const a = [r, c],
            b = [r + dr, c + dc];
          if (this.validSwap(a, b)) {
            out.push([a, b]);
            if (out.length >= limit) return out;
          }
        }
    return out;
  }
  goalsDone() {
    return this.goals.every((g) => (g.t === 'score' ? this.score >= g.n : g.left <= 0));
  }
  // ---------- hamle oynat: evre listesi ----------
  play(a, b) {
    if (!this.validSwap(a, b)) return null;
    this.moves--;
    this.swapTiles(a, b);
    const phases = [];
    const st = this.state(phases);
    // takastan sonra a'daki taş tb idi: ta artık b'de, tb a'da
    const A = this.idx(a[0], a[1]),
      B = this.idx(b[0], b[1]);
    const ka = this.cells[A].t,
      kb = this.cells[B].t;
    if (ka.kind !== K.N && kb.kind !== K.N) this.combo(st, A, B);
    else if (ka.kind === K.SPIN || kb.kind === K.SPIN) {
      const [s, o] = ka.kind === K.SPIN ? [A, B] : [B, A];
      this.spinWith(st, s, this.cells[o].t.color);
    }
    this.resolve(st, [B, A]);
    this.afterMove(phases);
    return phases;
  }
  // Ispanak + renkli taş: o renkteki bütün taşlar
  spinWith(st, s, color) {
    const ph = st.open();
    const sp = this.cells[s].t;
    sp.used = true;
    const targets = [];
    this.cells.forEach((x, i) => {
      if (x.on && x.t && x.t.kind !== K.SPIN && x.t.color === color) targets.push(i);
    });
    ph.fx.push({ type: 'spin', at: this.rc(s), color, targets: targets.map((i) => this.rc(i)) });
    this.hit(st, s, 'spin');
    for (const i of targets) this.hit(st, i, 'spin');
    st.close();
  }
  combo(st, A, B) {
    const a = this.cells[A].t,
      b = this.cells[B].t;
    const [r, c] = this.rc(B);
    a.used = b.used = true;
    if (a.kind === K.SPIN && b.kind === K.SPIN) {
      const ph = st.open();
      ph.fx.push({ type: 'storm', at: [r, c] });
      this.cells.forEach((x, i) => x.on && this.hit(st, i, 'storm'));
      st.close();
      return;
    }
    if (a.kind === K.SPIN || b.kind === K.SPIN) {
      // ıspanak + özel: o renkteki taşlar aynı özele dönüşür, sonra hepsi patlar
      const [s, o] = a.kind === K.SPIN ? [A, B] : [B, A];
      const ot = this.cells[o].t;
      const list = [];
      this.cells.forEach((x, i) => {
        if (x.on && x.t && x.t.kind === K.N && x.t.color === ot.color) {
          x.t.kind = isWave(ot.kind) ? (this.rand() < 0.5 ? K.WH : K.WV) : ot.kind;
          list.push({ id: x.t.id, kind: x.t.kind });
        }
      });
      st.phases.push({ t: 'convert', list, from: this.rc(s), color: ot.color });
      const ph = st.open();
      ph.fx.push({ type: 'spin', at: this.rc(s), color: ot.color, targets: list.map((q) => this.rc(this.find(q.id))) });
      this.cells[o].t.used = false;
      this.hit(st, s, 'spin');
      this.cells.forEach((x, i) => {
        if (x.on && x.t && x.t.color === ot.color && x.t.kind !== K.N) this.hit(st, i, 'spin');
      });
      st.close();
      return;
    }
    const ph = st.open();
    const area = new Set();
    const addRow = (rr) => rr >= 0 && rr < this.R && Array.from({ length: this.C }, (_, k) => area.add(this.idx(rr, k)));
    const addCol = (cc) => cc >= 0 && cc < this.C && Array.from({ length: this.R }, (_, k) => area.add(this.idx(k, cc)));
    const waves = isWave(a.kind) + isWave(b.kind);
    if (waves === 2) {
      addRow(r);
      addCol(c);
      ph.fx.push({ type: 'row', at: [r, c] }, { type: 'col', at: [r, c] });
    } else if (waves === 1) {
      for (let k = -1; k <= 1; k++) {
        addRow(r + k);
        addCol(c + k);
      }
      ph.fx.push({ type: 'row', at: [r, c], w: 3 }, { type: 'col', at: [r, c], w: 3 });
    } else {
      this.diamond(r, c, 4).forEach((i) => area.add(i));
      ph.fx.push({ type: 'boom', at: [r, c], rad: 4 });
    }
    this.hit(st, A, 'combo');
    this.hit(st, B, 'combo');
    for (const i of area) this.hit(st, i, 'blast');
    st.close();
  }
  rc(i) {
    return [Math.floor(i / this.C), i % this.C];
  }
  find(id) {
    return this.cells.findIndex((x) => x.t && x.t.id === id);
  }
  diamond(r, c, rad) {
    const out = [];
    for (let rr = r - rad; rr <= r + rad; rr++)
      for (let cc = c - rad; cc <= c + rad; cc++)
        if (Math.abs(rr - r) + Math.abs(cc - c) <= rad && this.at(rr, cc)) out.push(this.idx(rr, cc));
    return out;
  }
  // evre kayıtçısı: aynı evrede vurulanlar, yapılan özeller, efektler
  state(phases) {
    const st = {
      phases,
      cascade: 0,
      cur: null,
      depth: 0,
      open: () => {
        if (!st.cur) st.cur = { t: 'clear', hits: [], made: [], fx: [], cells: [], pts: [], score: 0, cascade: st.cascade };
        st.depth++;
        return st.cur;
      },
      close: () => {
        if (--st.depth > 0) return;
        const ph = st.cur;
        st.cur = null;
        if (ph.hits.length || ph.made.length || ph.cells.length || ph.fx.length) {
          this.score += ph.score;
          ph.total = this.score;
          ph.goals = this.goals.map((g) => g.left);
          phases.push(ph);
        }
      },
    };
    return st;
  }
  addScore(st, i, v) {
    const k = v * (1 + st.cascade);
    st.cur.score += k;
    st.cur.pts.push({ at: this.rc(i), v: k });
  }
  cellNote(st, i) {
    const x = this.cells[i];
    st.cur.cells.push({ at: this.rc(i), crate: x.crate, weed: x.weed, chain: x.t ? x.t.chain : 0 });
  }
  goal(t, color) {
    for (const g of this.goals)
      if (g.t === t && g.left > 0 && (t !== 'collect' || g.color === color)) g.left--;
  }
  // bir hücreye vuruş (eşleşme ya da patlama)
  hit(st, i, why) {
    const x = this.cells[i];
    if (!x || !x.on) return;
    if (x.crate) {
      if (st.cur.crateHit?.has(i)) return;
      (st.cur.crateHit ??= new Set()).add(i);
      x.crate--;
      if (!x.crate) {
        this.goal('crate');
        this.addScore(st, i, PTS.crate);
      }
      this.cellNote(st, i);
      return;
    }
    const t = x.t;
    if (!t) return;
    if (t.chain) {
      if (st.cur.chainHit?.has(i)) return;
      (st.cur.chainHit ??= new Set()).add(i);
      t.chain = 0;
      this.goal('chain');
      this.addScore(st, i, PTS.chain);
      this.cellNote(st, i);
      return;
    }
    x.t = null;
    st.cur.hits.push({ id: t.id, at: this.rc(i), kind: t.kind, color: t.color, why });
    this.addScore(st, i, PTS.tile);
    if (t.color >= 0) this.goal('collect', t.color);
    if (x.weed) {
      x.weed--;
      if (!x.weed) {
        this.goal('weed');
        this.addScore(st, i, PTS.weed);
      }
      this.cellNote(st, i);
    }
    if (t.kind !== K.N && !t.used) this.trigger(st, i, t);
  }
  trigger(st, i, t) {
    t.used = true;
    const [r, c] = this.rc(i);
    const ph = st.cur;
    if (t.kind === K.WH) {
      ph.fx.push({ type: 'row', at: [r, c] });
      for (let k = 0; k < this.C; k++) this.hit(st, this.idx(r, k), 'blast');
    } else if (t.kind === K.WV) {
      ph.fx.push({ type: 'col', at: [r, c] });
      for (let k = 0; k < this.R; k++) this.hit(st, this.idx(k, c), 'blast');
    } else if (t.kind === K.KEG) {
      ph.fx.push({ type: 'boom', at: [r, c], rad: 2 });
      for (const j of this.diamond(r, c, 2)) this.hit(st, j, 'blast');
    } else if (t.kind === K.SPIN) {
      // patlamayla tetiklenen ıspanak: tahtada en çok bulunan renk
      const n = new Array(this.colors).fill(0);
      for (const x of this.cells) if (x.on && x.t && x.t.color >= 0) n[x.t.color]++;
      const color = n.indexOf(Math.max(...n));
      const targets = [];
      this.cells.forEach((x, j) => x.on && x.t && x.t.kind === K.N && x.t.color === color && targets.push(j));
      ph.fx.push({ type: 'spin', at: [r, c], color, targets: targets.map((j) => this.rc(j)) });
      for (const j of targets) this.hit(st, j, 'spin');
    }
  }
  // eşleşmeleri temizle, düşür, yeni eşleşme kalmayana kadar tekrarla
  resolve(st, prefer = []) {
    if (st.phases.length && st.phases.at(-1).t === 'clear') this.gravity(st);
    for (let guard = 0; guard < 60; guard++) {
      const groups = this.findGroups();
      if (!groups.length) break;
      const ph = st.open();
      const spawns = [];
      const adj = new Set();
      for (const g of groups) {
        const cells = [...g.cells];
        const sample = this.cells[cells[0]].t;
        const color = sample.color;
        const longest = Math.max(...g.runs.map((r) => r.cells.length));
        const hasH = g.runs.some((r) => r.dir === 'h'),
          hasV = g.runs.some((r) => r.dir === 'v');
        let kind = K.N;
        if (longest >= 5) kind = K.SPIN;
        else if (hasH && hasV) kind = K.KEG;
        else if (longest === 4) kind = g.runs[0].dir === 'h' ? K.WH : K.WV;
        if (kind !== K.N) {
          const free = (ci) => !this.cells[ci].t.chain;
          let pos = prefer.find((p) => g.cells.has(p) && free(p));
          if (pos === undefined && hasH && hasV) {
            // L / T köşesi: iki yönde de olan hücre
            const hs = new Set(g.runs.filter((r) => r.dir === 'h').flatMap((r) => r.cells));
            pos = g.runs.filter((r) => r.dir === 'v').flatMap((r) => r.cells).find((ci) => hs.has(ci) && free(ci));
          }
          if (pos === undefined) {
            const run = g.runs.find((r) => r.cells.length === longest);
            pos = run.cells.slice(1).find(free) ?? cells.find(free);
          }
          if (pos !== undefined) spawns.push({ pos, kind, color });
        }
        for (const ci of cells) {
          const [r, c] = this.rc(ci);
          for (const [dr, dc] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const y = this.at(r + dr, c + dc);
            if (y && y.on && y.crate) adj.add(this.idx(r + dr, c + dc));
          }
        }
      }
      for (const g of groups) for (const ci of g.cells) this.hit(st, ci, 'match');
      for (const ci of adj) this.hit(st, ci, 'near');
      for (const s of spawns) {
        const x = this.cells[s.pos];
        if (x.t) continue;
        x.t = this.newTile(s.color, s.kind);
        ph.made.push({ id: x.t.id, at: this.rc(s.pos), kind: s.kind, color: x.t.color });
        this.addScore(st, s.pos, PTS.made);
      }
      st.close();
      prefer = [];
      this.gravity(st);
      st.cascade++;
    }
  }
  // yerçekimi: taşlar sütunda aşağı iner; boşluk, sandık ve zincirli taşların içinden geçer
  gravity(st) {
    const moves = [];
    for (let c = 0; c < this.C; c++) {
      const slots = [];
      for (let r = this.R - 1; r >= 0; r--) {
        const x = this.at(r, c);
        if (x.on && !x.crate && !(x.t && x.t.chain)) slots.push(r);
      }
      const tiles = slots.map((r) => ({ t: this.at(r, c).t, r })).filter((q) => q.t);
      slots.forEach((r) => (this.at(r, c).t = null));
      let k = 0;
      for (; k < tiles.length; k++) {
        const to = slots[k];
        this.at(to, c).t = tiles[k].t;
        if (to !== tiles[k].r) moves.push({ id: tiles[k].t.id, c, from: tiles[k].r, to });
      }
      let spawnAt = -1;
      for (; k < slots.length; k++) {
        const t = this.newTile(this.randColor());
        this.at(slots[k], c).t = t;
        moves.push({ id: t.id, c, from: spawnAt--, to: slots[k], color: t.color, kind: t.kind, spawned: true });
      }
    }
    if (moves.length) st.phases.push({ t: 'fall', moves });
  }
  afterMove(phases) {
    if (this.goalsDone() || this.moves <= 0) return;
    if (!this.findMoves(1).length) this.shuffle(phases);
  }
  // hamle kalmadıysa normal taşları karıştır (özeller ve zincirliler yerinde)
  shuffle(phases) {
    const idx = [];
    this.cells.forEach((x, i) => x.on && x.t && x.t.kind === K.N && !x.t.chain && idx.push(i));
    const cols = idx.map((i) => this.cells[i].t.color);
    for (let tries = 0; tries < 80; tries++) {
      for (let i = cols.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1));
        [cols[i], cols[j]] = [cols[j], cols[i]];
      }
      if (tries > 40) for (let i = 0; i < cols.length; i++) cols[i] = this.randColor();
      idx.forEach((ci, k) => (this.cells[ci].t.color = cols[k]));
      if (!this.findGroups().length && this.findMoves(1).length) break;
    }
    phases.push({ t: 'shuffle', tiles: idx.map((ci) => ({ id: this.cells[ci].t.id, color: this.cells[ci].t.color })) });
  }
  // Güçlendirmeler (hamle harcamaz): punch tek hücre, row / col satır / sütun, bomb 2 adım elmas, color o renkteki tüm taşlar
  power(type, r, c) {
    const x = this.at(r, c);
    if (!x || !x.on) return null;
    if (type === 'punch' && !x.t && !x.crate) return null;
    if (type === 'color' && !(x.t && x.t.color >= 0)) return null;
    const phases = [];
    const st = this.state(phases);
    const ph = st.open();
    const i = this.idx(r, c);
    if (type === 'punch') {
      ph.fx.push({ type: 'punch', at: [r, c] });
      this.hit(st, i, 'punch');
    } else if (type === 'row') {
      ph.fx.push({ type: 'row', at: [r, c] });
      for (let k = 0; k < this.C; k++) this.hit(st, this.idx(r, k), 'blast');
    } else if (type === 'col') {
      ph.fx.push({ type: 'col', at: [r, c] });
      for (let k = 0; k < this.R; k++) this.hit(st, this.idx(k, c), 'blast');
    } else if (type === 'bomb') {
      ph.fx.push({ type: 'boom', at: [r, c], rad: 2 });
      for (const j of this.diamond(r, c, 2)) this.hit(st, j, 'blast');
    } else if (type === 'color') {
      const color = x.t.color,
        targets = [];
      this.cells.forEach((q, j) => q.on && q.t && q.t.kind === K.N && q.t.color === color && targets.push(j));
      if (!targets.includes(i)) targets.push(i);
      ph.fx.push({ type: 'spin', at: [r, c], color, targets: targets.map((j) => this.rc(j)) });
      for (const j of targets) this.hit(st, j, 'spin');
    } else return null;
    st.close();
    this.resolve(st);
    this.afterMove(phases);
    return phases;
  }
  punch(r, c) {
    return this.power('punch', r, c);
  }
  // Bölüm bitti, hamle arttı: her hamle bir dalga taşına döner ve patlar (Ispanak Finali)
  finale() {
    const phases = [];
    const st = this.state(phases);
    st.cascade = 0;
    const list = [];
    const pool = [];
    this.cells.forEach((x, i) => x.on && x.t && x.t.kind === K.N && !x.t.chain && pool.push(i));
    while (this.moves > 0 && pool.length) {
      const i = pool.splice(Math.floor(this.rand() * pool.length), 1)[0];
      const t = this.cells[i].t;
      t.kind = this.rand() < 0.5 ? K.WH : K.WV;
      list.push({ id: t.id, kind: t.kind });
      this.moves--;
      this.score += PTS.finale;
    }
    this.moves = 0;
    if (list.length) phases.push({ t: 'convert', list, finale: true, total: this.score });
    for (let round = 0; round < 6; round++) {
      const sp = [];
      this.cells.forEach((x, i) => x.on && x.t && x.t.kind !== K.N && sp.push(i));
      if (!sp.length) break;
      st.open();
      for (const i of sp) this.hit(st, i, 'finale');
      st.close();
      this.resolve(st);
    }
    return phases;
  }
  // test ve bot için kopya
  clone() {
    const b = Object.create(Board.prototype);
    Object.assign(b, this);
    b.cells = this.cells.map((x) => ({ ...x, t: x.t ? { ...x.t } : null }));
    b.goals = this.goals.map((g) => ({ ...g }));
    b.rand = rng(1);
    b.rand.set(this.rand.state());
    return b;
  }
}
