// Tek kaynak: yapay zekâ ile üretilmiş saydam PNG nesneleri, çevrimdışı atlas.
export const TILE = [
  { key: 'anchor', hex: '#2f86e8' },
  { key: 'helm', hex: '#c27a2c' },
  { key: 'shell', hex: '#ff7fae' },
  { key: 'ring', hex: '#e8413a' },
  { key: 'star', hex: '#ffaa1d' },
  { key: 'fish', hex: '#1fbfa3' },
];
let make = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
let atlas = null, frames = null;
export function setCanvasFactory(f) { make = f; }
export function setTileAtlas(img, rects) {
  atlas = img;
  frames = rects;
  for (const id of [...TILE.map(t => t.key), 'keg', 'can', 'crate1', 'crate2', 'weed1', 'weed2', 'chain', 'wave', 'burst', 'sparkle'])
    if (!frames[id]) throw new Error('Eksik sprite: ' + id);
}
export function shade(hex, k) {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function sprite(c, id, x, y, size) {
  const [sx, sy, sw, sh] = frames[id];
  const z = size / Math.max(sw, sh), w = sw * z, h = sh * z;
  c.drawImage(atlas, sx, sy, sw, sh, x - w / 2, y - h / 2, w, h);
}
function boardCanvas(S) {
  const cv = make(S, S), c = cv.getContext('2d');
  c.scale(S / 100, S / 100);
  return [cv, c];
}
export function makeTile(color, kind, S) {
  const [cv, c] = boardCanvas(S);
  if (kind === 4) {
    sprite(c, 'can', 50, 50, 96);
    return cv;
  }
  const type = TILE[color];
  if (kind === 3) {
    sprite(c, 'keg', 50, 50, 100);
    // The generated blank barrel band carries the existing color identity.
    // Miniature generated matching object remains legible even without color.
    c.fillStyle = type.hex;
    c.beginPath(); c.roundRect(34, 39, 32, 23, 8); c.fill();
    sprite(c, type.key, 50, 50, 30);
  } else {
    sprite(c, type.key, 50, 50, 100);
    if (kind === 1 || kind === 2) {
      c.save(); c.translate(50, 50);
      if (kind === 2) c.rotate(Math.PI / 2);
      sprite(c, 'wave', 0, 0, 100); c.restore();
    }
  }
  return cv;
}
export function drawIcon(c, color, x, y, s) {
  sprite(c, TILE[color].key, x, y, s);
}
function tileObject(S, id) {
  const [cv, c] = boardCanvas(S);
  sprite(c, id, 50, 50, 100);
  return cv;
}
export function makeCrate(S, hp) { return tileObject(S, hp > 1 ? 'crate2' : 'crate1'); }
export function makeWeed(S, layers) { return tileObject(S, layers > 1 ? 'weed2' : 'weed1'); }
export function makeChain(S) { return tileObject(S, 'chain'); }
