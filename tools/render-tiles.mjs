// Taş önizleme / kapak için taş sayfası: node tools/render-tiles.mjs [önizleme.png]
// assets/src/tiles.png yazar, üretilmiş atlası kullanır (6 renk x 4 tür satırı, 160 px) — kapak ve simge (tools/assets.py) bunu kullanır.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
import { setCanvasFactory, setTileAtlas, makeTile, makeCrate, makeWeed, makeChain } from '../js/tiles.js';
setCanvasFactory((w, h) => createCanvas(w, h));
const S = 160;
const atlas = await loadImage(new URL('../assets/atlas.webp', import.meta.url).pathname);
const frames = JSON.parse(fs.readFileSync(new URL('../assets/atlas.json', import.meta.url)));
setTileAtlas(atlas, frames);
const out = createCanvas(S * 6, S * 5);
const c = out.getContext('2d');
for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) c.drawImage(makeTile(i, k, S), i * S, k * S);
c.drawImage(makeTile(0, 4, S), 0, 4 * S);
c.drawImage(makeCrate(S, 1), S, 4 * S);
c.drawImage(makeCrate(S, 2), 2 * S, 4 * S);
c.drawImage(makeWeed(S, 1), 3 * S, 4 * S);
c.drawImage(makeWeed(S, 2), 4 * S, 4 * S);
c.drawImage(makeTile(3, 0, S), 5 * S, 4 * S);
c.drawImage(makeChain(S), 5 * S, 4 * S);
fs.writeFileSync(new URL('../assets/src/tiles.png', import.meta.url), out.toBuffer('image/png'));
if (process.argv[2]) {
  const p = createCanvas(out.width, out.height), q = p.getContext('2d');
  q.fillStyle = '#123a5c'; q.fillRect(0, 0, p.width, p.height); q.drawImage(out, 0, 0);
  fs.writeFileSync(process.argv[2], p.toBuffer('image/png'));
}
