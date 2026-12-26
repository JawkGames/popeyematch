// Taş çizimleri (kodla): çapa, dümen, deniz kabuğu, can simidi, deniz yıldızı, balık + özel taşlar
// (dalga, fıçı, ıspanak) ve engeller (sandık, yosun, zincir). Her taş bir kez tuvale çizilip önbelleğe alınır.
// Birim: 100 x 100 kare, merkez (50, 50). Kalın koyu dış çizgi + degrade dolgu + parlama.
const { PI, sin, cos } = Math;
const TAU = PI * 2;
export const TILE = [
  { key: 'anchor', hex: '#2f86e8' },
  { key: 'helm', hex: '#c27a2c' },
  { key: 'shell', hex: '#ff7fae' },
  { key: 'ring', hex: '#e8413a' },
  { key: 'star', hex: '#ffaa1d' },
  { key: 'fish', hex: '#1fbfa3' },
];
const INK = '#1d0f06';
let make = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
export function setCanvasFactory(f) {
  make = f;
}
export function shade(hex, k) {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function grad(c, hex, y0 = 10, y1 = 90) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, shade(hex, 0.45));
  g.addColorStop(0.45, hex);
  g.addColorStop(1, shade(hex, -0.35));
  return g;
}
// yol çizip dış çizgi + dolgu
function paint(c, path, fill, lw = 5) {
  c.beginPath();
  path();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.stroke();
  c.fillStyle = fill;
  c.fill();
}
// çizgi tabanlı parça: önce koyu kalın, sonra renkli
function line(c, path, color, w, ink = 7) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  path();
  c.strokeStyle = INK;
  c.lineWidth = w + ink;
  c.stroke();
  c.beginPath();
  path();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function shine(c, x, y, rx, ry, a = 0.55, rot = -0.5) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  c.ellipse(0, 0, rx, ry, 0, 0, TAU);
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.fill();
  c.restore();
}
const ICONS = {
  anchor(c, hex) {
    const g = grad(c, hex);
    // kollar (yay) ve uçlar
    line(c, () => c.arc(50, 50, 29, 0.28 * PI, 0.72 * PI), g, 10);
    for (const s of [-1, 1]) {
      const a = s > 0 ? 0.28 * PI : 0.72 * PI,
        x = 50 + cos(a) * 29,
        y = 50 + sin(a) * 29;
      paint(c, () => {
        c.moveTo(x - 9 * s, y + 6);
        c.lineTo(x + 9 * s, y - 13);
        c.lineTo(x + 3 * s, y + 9);
        c.closePath();
      }, g);
    }
    // gövde, çubuk, halka
    paint(c, () => c.roundRect(44, 27, 12, 56, 5), g);
    paint(c, () => c.roundRect(27, 30, 46, 11, 5), g);
    line(c, () => c.arc(50, 18, 9, 0, TAU), g, 7);
    paint(c, () => c.arc(50, 82, 7, 0, TAU), g);
    shine(c, 47, 50, 2.5, 14, 0.6, 0);
    shine(c, 38, 34, 7, 2.2, 0.6, 0);
  },
  helm(c, hex) {
    const g = grad(c, hex);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      line(c, () => {
        c.moveTo(50 + cos(a) * 10, 50 + sin(a) * 10);
        c.lineTo(50 + cos(a) * 40, 50 + sin(a) * 40);
      }, shade(hex, -0.1), 6);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      paint(c, () => c.ellipse(50 + cos(a) * 41, 50 + sin(a) * 41, 6, 6, 0, 0, TAU), g, 4);
    }
    line(c, () => c.arc(50, 50, 27, 0, TAU), g, 10);
    paint(c, () => c.arc(50, 50, 12, 0, TAU), grad(c, '#f2c14a', 38, 62));
    paint(c, () => c.arc(50, 50, 4, 0, TAU), '#7a4a16', 2);
    c.save();
    c.beginPath();
    c.arc(50, 50, 27, PI * 1.1, PI * 1.55);
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  },
  shell(c, hex) {
    const g = grad(c, hex);
    const n = 6,
      R0 = 40;
    const fan = () => {
      c.moveTo(50, 80);
      for (let i = 0; i <= n; i++) {
        const a = PI * (1.08 + (0.84 * i) / n);
        const x = 50 + cos(a) * R0,
          y = 66 + sin(a) * R0;
        if (i === 0) c.lineTo(x, y);
        else {
          const am = PI * (1.08 + (0.84 * (i - 0.5)) / n);
          c.quadraticCurveTo(50 + cos(am) * (R0 + 10), 66 + sin(am) * (R0 + 10), x, y);
        }
      }
      c.closePath();
    };
    paint(c, fan, g, 6);
    // kaburgalar
    c.save();
    c.beginPath();
    fan();
    c.clip();
    for (let i = 1; i < n; i++) {
      const a = PI * (1.08 + (0.84 * i) / n);
      c.beginPath();
      c.moveTo(50, 78);
      c.lineTo(50 + cos(a) * 50, 66 + sin(a) * 50);
      c.strokeStyle = shade(hex, -0.3);
      c.lineWidth = 2.6;
      c.stroke();
    }
    c.restore();
    paint(c, () => c.roundRect(37, 74, 26, 12, 4), shade(hex, -0.1), 5);
    shine(c, 38, 40, 9, 4, 0.55, -0.7);
  },
  ring(c, hex) {
    line(c, () => c.arc(50, 50, 29, 0, TAU), '#f7f3ea', 17, 8);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + PI / 4;
      c.beginPath();
      c.arc(50, 50, 29, a - 0.36, a + 0.36);
      c.strokeStyle = hex;
      c.lineWidth = 17;
      c.lineCap = 'butt';
      c.stroke();
    }
    // ip
    c.setLineDash([5, 4]);
    c.beginPath();
    c.arc(50, 50, 29, 0, TAU);
    c.strokeStyle = '#c9a46a';
    c.lineWidth = 2.4;
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(50, 50, 13, 0, TAU);
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.arc(50, 50, 29, PI * 1.1, PI * 1.45);
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = 4;
    c.stroke();
  },
  star(c, hex) {
    const g = grad(c, hex);
    const path = () => {
      for (let i = 0; i < 10; i++) {
        const a = -PI / 2 + (i * PI) / 5,
          r = i % 2 ? 20 : 45;
        i ? c.lineTo(50 + cos(a) * r, 54 + sin(a) * r) : c.moveTo(50 + cos(a) * r, 54 + sin(a) * r);
      }
      c.closePath();
    };
    c.beginPath();
    path();
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.lineWidth = 13;
    c.stroke();
    c.strokeStyle = g;
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = g;
    c.fill();
    c.fillStyle = shade(hex, 0.6);
    for (let i = 0; i < 5; i++) {
      const a = -PI / 2 + (i * 2 * PI) / 5;
      for (const r of [13, 25]) {
        c.beginPath();
        c.arc(50 + cos(a) * r, 54 + sin(a) * r, r === 13 ? 3 : 2.4, 0, TAU);
        c.fill();
      }
    }
    shine(c, 40, 34, 6, 2.5, 0.6, -0.5);
  },
  fish(c, hex) {
    const g = grad(c, hex, 22, 78);
    paint(c, () => {
      c.moveTo(68, 50);
      c.lineTo(90, 32);
      c.quadraticCurveTo(84, 50, 90, 68);
      c.closePath();
    }, shade(hex, -0.12), 6);
    paint(c, () => {
      c.moveTo(42, 30);
      c.quadraticCurveTo(54, 16, 64, 34);
      c.closePath();
    }, shade(hex, -0.12), 5);
    paint(c, () => c.ellipse(46, 51, 32, 22, 0, 0, TAU), g, 6);
    c.fillStyle = shade(hex, 0.5);
    c.beginPath();
    c.ellipse(48, 60, 22, 8, 0, 0, TAU);
    c.fill();
    c.strokeStyle = shade(hex, -0.35);
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(40, 51, 16, -0.9, 0.9);
    c.stroke();
    paint(c, () => c.arc(28, 46, 7, 0, TAU), '#ffffff', 3);
    c.fillStyle = INK;
    c.beginPath();
    c.arc(27, 46, 3.4, 0, TAU);
    c.fill();
    shine(c, 46, 37, 8, 3, 0.55, -0.15);
  },
};
// ---------- özel taşlar ----------
function waveOverlay(c, vertical) {
  c.save();
  if (vertical) {
    c.translate(50, 50);
    c.rotate(PI / 2);
    c.translate(-50, -50);
  }
  for (const y of [27, 73]) {
    const path = () => {
      c.moveTo(14, y);
      for (let x = 14; x <= 86; x += 2) c.lineTo(x, y + sin((x / 100) * TAU * 2) * 3);
    };
    line(c, path, '#ffffff', 5, 4);
    c.beginPath();
    path();
    c.strokeStyle = '#4fd2ff';
    c.lineWidth = 2;
    c.stroke();
  }
  for (const s of [-1, 1])
    paint(c, () => {
      const x = 50 + s * 46;
      c.moveTo(x, 50);
      c.lineTo(x - s * 8, 43);
      c.lineTo(x - s * 8, 57);
      c.closePath();
    }, '#ffffff', 3.5);
  c.restore();
}
function keg(c, hex, color) {
  const body = () => {
    c.moveTo(24, 16);
    c.quadraticCurveTo(14, 50, 24, 84);
    c.lineTo(76, 84);
    c.quadraticCurveTo(86, 50, 76, 16);
    c.closePath();
  };
  const wood = c.createLinearGradient(14, 0, 86, 0);
  wood.addColorStop(0, '#6b3a14');
  wood.addColorStop(0.35, '#c9843e');
  wood.addColorStop(0.55, '#e0a15b');
  wood.addColorStop(1, '#6b3a14');
  paint(c, body, wood, 6);
  c.save();
  c.beginPath();
  body();
  c.clip();
  // boyalı kuşak
  c.fillStyle = hex;
  c.fillRect(0, 36, 100, 28);
  c.fillStyle = 'rgba(255,255,255,0.25)';
  c.fillRect(0, 36, 100, 5);
  // tahtalar
  c.strokeStyle = 'rgba(40,18,4,0.5)';
  c.lineWidth = 2;
  for (const x of [34, 50, 66]) {
    c.beginPath();
    c.moveTo(x, 10);
    c.lineTo(x, 90);
    c.stroke();
  }
  // çemberler
  for (const y of [24, 76]) {
    c.fillStyle = '#4b4f57';
    c.fillRect(0, y - 4, 100, 8);
    c.fillStyle = '#9aa1ab';
    c.fillRect(0, y - 4, 100, 2.5);
  }
  c.restore();
  // kuşaktaki küçük simge
  c.save();
  c.translate(50, 50);
  c.scale(0.3, 0.3);
  c.translate(-50, -50);
  ICONS[TILE[color].key](c, '#ffffff');
  c.restore();
  // fitil
  line(c, () => {
    c.moveTo(50, 16);
    c.quadraticCurveTo(58, 6, 66, 9);
  }, '#d9c29a', 3, 4);
  c.fillStyle = '#ffd34a';
  c.beginPath();
  c.arc(67, 8, 3.5, 0, TAU);
  c.fill();
}
// taş tuvali: S piksel
export function makeTile(color, kind, S, can) {
  const cv = make(S, S),
    c = cv.getContext('2d');
  c.scale(S / 100, S / 100);
  if (kind === 4) {
    // ıspanak: parlayan kutu (görsel)
    const g = c.createRadialGradient(50, 50, 6, 50, 50, 50);
    g.addColorStop(0, 'rgba(190,255,120,0.95)');
    g.addColorStop(0.5, 'rgba(120,230,70,0.55)');
    g.addColorStop(1, 'rgba(60,180,40,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 100, 100);
    if (can) {
      const h = 86,
        w = (h * can.w) / can.h;
      c.drawImage(can.img, can.x, can.y, can.w, can.h, 50 - w / 2, 50 - h / 2, w, h);
    }
    return cv;
  }
  const hex = TILE[color].hex;
  c.save();
  c.translate(50, 52);
  c.scale(0.92, 0.92);
  c.translate(-50, -50);
  if (kind === 3) keg(c, hex, color);
  else ICONS[TILE[color].key](c, hex);
  c.restore();
  if (kind === 1 || kind === 2) waveOverlay(c, kind === 2);
  return cv;
}
// küçük simge (hedef paneli için)
export function drawIcon(c, color, x, y, s) {
  c.save();
  c.translate(x - s / 2, y - s / 2);
  c.scale(s / 100, s / 100);
  ICONS[TILE[color].key](c, TILE[color].hex);
  c.restore();
}
// ---------- engeller ----------
export function makeCrate(S, hp) {
  const cv = make(S, S),
    c = cv.getContext('2d');
  c.scale(S / 100, S / 100);
  const wood = c.createLinearGradient(0, 4, 0, 96);
  wood.addColorStop(0, hp > 1 ? '#a8693a' : '#d79a5a');
  wood.addColorStop(1, hp > 1 ? '#6e3d1a' : '#a3652f');
  paint(c, () => c.roundRect(5, 5, 90, 90, 8), wood, 6);
  c.strokeStyle = 'rgba(50,22,6,0.55)';
  c.lineWidth = 2.2;
  for (const y of [34, 66]) {
    c.beginPath();
    c.moveTo(8, y);
    c.lineTo(92, y);
    c.stroke();
  }
  line(c, () => {
    c.moveTo(16, 84);
    c.lineTo(84, 16);
  }, hp > 1 ? '#c07a42' : '#e6b06e', 9, 5);
  paint(c, () => c.roundRect(10, 10, 80, 80, 5), 'rgba(0,0,0,0)', 0.01);
  c.strokeStyle = 'rgba(255,240,210,0.45)';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(12, 9);
  c.lineTo(88, 9);
  c.stroke();
  if (hp > 1)
    for (const [x, y] of [
      [14, 14],
      [86, 14],
      [14, 86],
      [86, 86],
    ]) {
      paint(c, () => c.roundRect(x - 9, y - 9, 18, 18, 4), '#8d949e', 4);
      c.fillStyle = '#4a4f57';
      c.beginPath();
      c.arc(x, y, 2.6, 0, TAU);
      c.fill();
    }
  return cv;
}
export function makeWeed(S, layers) {
  const cv = make(S, S),
    c = cv.getContext('2d');
  c.scale(S / 100, S / 100);
  c.fillStyle = layers > 1 ? 'rgba(14,120,50,0.95)' : 'rgba(60,190,90,0.9)';
  c.beginPath();
  c.roundRect(3, 3, 94, 94, 14);
  c.fill();
  const col = layers > 1 ? '#063d1b' : '#1c7a38';
  for (const [x, h, b] of [
    [18, 60, -6],
    [36, 76, 7],
    [55, 66, -8],
    [74, 80, 6],
    [88, 52, -4],
  ]) {
    c.beginPath();
    c.moveTo(x, 98);
    c.bezierCurveTo(x + b, 98 - h * 0.35, x - b, 98 - h * 0.7, x + b * 0.5, 98 - h);
    c.strokeStyle = col;
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.stroke();
  }
  if (layers > 1) {
    c.strokeStyle = 'rgba(160,255,170,0.25)';
    c.lineWidth = 3;
    c.strokeRect(6, 6, 88, 88);
  }
  return cv;
}
export function makeChain(S) {
  const cv = make(S, S),
    c = cv.getContext('2d');
  c.scale(S / 100, S / 100);
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const x = s > 0 ? 8 + t * 84 : 92 - t * 84,
        y = 8 + t * 84;
      c.save();
      c.translate(x, y);
      c.rotate(s * PI / 4 + (i % 2 ? PI / 2 : 0));
      c.beginPath();
      c.ellipse(0, 0, 10, 5.5, 0, 0, TAU);
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.stroke();
      c.strokeStyle = i % 2 ? '#8e96a3' : '#c4cbd6';
      c.lineWidth = 3.6;
      c.stroke();
      c.restore();
    }
  }
  paint(c, () => c.roundRect(40, 42, 20, 18, 4), '#e0b44a', 4);
  line(c, () => c.arc(50, 41, 6, PI, 0), '#9aa1ab', 3, 4);
  return cv;
}
