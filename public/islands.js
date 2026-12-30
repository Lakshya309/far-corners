'use strict';
/* The map grown from the animals: where many land animals share a place the island is wide and high,
   swimmers make shallows, flyers make cloud, and an animal with no neighbours has an islet, a shoal or a cloud of its own. Same data, same islands, for everyone. */
const SHORE = .36, CELLS = 260;
const grain = (() => {
  // Smooth repeatable noise, 0 to 1.
  const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const one = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = t => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j); const p = hash(i, j), q = hash(i, j + 1); return (p + (hash(i + 1, j) - p) * a) * (1 - b) + (q + (hash(i + 1, j + 1) - q) * a) * b; };
  return (x, y) => .55 * one(x, y) + .3 * one(x * 2.1 + 9, y * 2.1 + 4) + .15 * one(x * 4.3 + 2, y * 4.3 + 7);
})();

/* How crowded each spot is, counted apart for land animals, water animals and flyers. A lone animal scores about 1 at its own spot. */
function crowding(deck) {
  if (deck.crowding) return deck.crowding;
  const n = CELLS, grids = { l: new Float32Array(n * n), w: new Float32Array(n * n), a: new Float32Array(n * n) }, s = .0165 * n, reach = Math.ceil(s * 3.4), { rx, ry } = deck;
  for (const e of deck.list) {
    const p = deck.pt(e), cx = (p[0] - rx[0]) / (rx[1] - rx[0]) * (n - 1), cy = (ry[1] - p[1]) / (ry[1] - ry[0]) * (n - 1), grid = grids[realmOf(e)];
    for (let y = Math.max(0, Math.floor(cy) - reach); y <= Math.min(n - 1, cy + reach); y++) for (let x = Math.max(0, Math.floor(cx) - reach); x <= Math.min(n - 1, cx + reach); x++) grid[y * n + x] += Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s));
  }
  return deck.crowding = grids;
}
const sample = (g, u, v) => {
  const n = CELLS, x = Math.min(n - 1.001, Math.max(0, u * (n - 1))), y = Math.min(n - 1.001, Math.max(0, v * (n - 1))), i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * n + i;
  return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + n] * (1 - a) + g[k + n + 1] * a) * b;
};
/* Who a spot belongs to. Land animals raise islands (land above 0), water animals leave pale shallows (shoal 0 to 1), flyers bring cloud (cloud above 0).
   Where kinds mix, each keeps the ground where it is a fair share of the crowd. */
function ground(deck, u, v) {
  const g = crowding(deck), l = sample(g.l, u, v), w = sample(g.w, u, v), a = sample(g.a, u, v), all = l + w + a + 1e-6, fair = q => Math.min(1, 1.9 * q / all);
  const n = Math.exp((grain(u * 21, v * 21) - .5) * 1.9), puffs = Math.exp((Math.abs(grain(u * 13 + 40, v * 13 + 40) - .5) * -5 + .75) * 1.1 + (grain(u * 34 + 5, v * 34) - .5) * .8);
  return { land: Math.log((l * fair(l) ** 2 * n + .004) / SHORE), shoal: 1 - Math.exp(-w * fair(w) * n * 3.2), cloud: Math.log((a * fair(a) ** 2 * puffs + .004) / SHORE) };
}
const LAND = [[0, 214, 224, 210], [.045, 206, 208, 200], [.06, 190, 52, 92], [.3, 172, 32, 76], [.62, 146, 22, 62], [.74, 150, 60, 88], [.86, 168, 182, 182], [1, 224, 234, 228]];
const SEA = [[0, 122, 190, 184], [.12, 74, 146, 150], [.35, 45, 108, 121], [1, 30, 84, 99]];
const tint = (ramp, t) => { let i = 1; while (i < ramp.length - 1 && t > ramp[i][0]) i++; const a = ramp[i - 1], b = ramp[i], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(c => a[c] + (b[c] - a[c]) * k); };
const table = ramp => Array.from({ length: 257 }, (_, i) => tint(ramp, i / 256));
const LANDS = table(LAND), SEAS = table(SEA);

/* The charted map, drawn once and then only copied: sea and shallows, then islands, then the clouds and their shadows over both. */
function chartMap(deck, w, h) {
  const size = `${Math.round(w)}x${Math.round(h)}`, kept = deck.maps ||= new Map(); if (kept.has(size)) return kept.get(size);
  if (kept.size > 3) kept.delete(kept.keys().next().value);
  const k = Math.min(2, Math.max(.5, Math.sqrt((w > 500 ? 520000 : 300000) / (w * h)))), W = Math.round(w * k), H = Math.round(h * k), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data, z = new Float32Array(W * H), wet = new Float32Array(W * H), sky = new Float32Array(W * H); let top = 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = ground(deck, x / W, y / H), i = y * W + x; z[i] = q.land; wet[i] = q.shoal; sky[i] = q.cloud; if (q.land > top) top = q.land; }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, bump = 2.6 * k;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, q = z[i], right = y * W + Math.min(W - 1, x + 1), down = Math.min(H - 1, y + 1) * W + x; let p, l;
    if (q > 0) { p = LANDS[Math.min(256, q / top * 256 | 0)]; l = 1 + Math.max(-.3, Math.min(.16, (z[right] - q + z[down] - q) * bump)) + (rnd() - .5) * .17; }
    else {
      // Shallows are lighter, with bands of swell that break where they are shallowest.
      const s = wet[i], swell = Math.sin(y / k * .5 + 9 * grain(x / W * 6, y / H * 7)); p = SEAS[Math.min(256, -q / 4.4 * 256 * (1 - .97 * s) | 0)];
      l = 1 + (rnd() - .5) * .07 + (.05 + .07 * s) * swell + (s > .5 && swell > .9 ? .3 : 0);
    }
    d[i * 4] = p[0] * l; d[i * 4 + 1] = p[1] * l; d[i * 4 + 2] = p[2] * l; d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0); clouds(g, sky, W, H, k); kept.set(size, c); return c;
}
/* Clouds are heaps of round billows, lit from the upper left, with gaps that show what is underneath. Their shadow lands lower and to the right. */
function clouds(g, sky, W, H, k) {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, heaps = [], gap = 6 * k;
  for (let y = 0; y < H; y += gap) for (let x = 0; x < W; x += gap) {
    const px = x + rnd() * gap, py = y + rnd() * gap, v = sky[Math.min(H - 1, py | 0) * W + Math.min(W - 1, px | 0)], a = rnd(), b = rnd(); if (!(v > 0)) continue;
    const open = grain(px / W * 9 + 70, py / H * 9 + 20); if (v > 1.1 && open > .6) continue;
    const r = (4 + a * a * 11) * k * Math.min(1, .72 + v * .2) * (v > 1.1 && open > .53 ? .6 : 1); heaps.push([px, py, r, b]);
  }
  const ball = (x, y, r, stops) => { const f = g.createRadialGradient(x - r * .2, y - r * .25, 0, x, y, r); stops.forEach(([o, c]) => f.addColorStop(o, c)); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  for (const [x, y, r] of heaps) ball(x + 7 * k, y + 12 * k, r * 1.7, [[0, '#06192034'], [.5, '#0619201e'], [1, '#06192000']]);
  // From the back forward, each billow lays soft shade on the ones behind it, then its own lit top.
  for (const [x, y, r, b] of heaps) {
    ball(x + r * .25, y + r * .6, r * 1.5, [[0, '#7f9ca670'], [.5, '#7f9ca640'], [1, '#7f9ca600']]);
    ball(x, y, r * 1.5, b < .35 ? [[0, '#dfe9e8c8'], [.45, '#d3e0e18c'], [1, '#d3e0e100']] : [[0, '#fffffff0'], [.4, '#f6faf8b4'], [1, '#eef4f200']]);
  }
}
/* In front of an animal's feet: a scrap of cloud for a flyer, a line of water for a swimmer. */
const FRONT = {
  a: '<svg class="front cloud" viewBox="0 0 60 20" aria-hidden="true"><path d="M5 17Q-1 11 8 9Q12 1 21 6Q28-2 37 5Q47 1 50 9Q62 10 55 17Q42 21 31 18Q17 21 5 17Z"/></svg>',
  w: '<svg class="front wave" viewBox="0 0 60 20" aria-hidden="true"><path d="M2 11Q9 4 16 10T30 10T44 10T58 9L54 17Q30 22 7 17Z"/></svg>', l: '',
};
/* Water nobody has charted yet: dark, with a slow swell. */
function openSea(w, h, seed = 7) {
  const c = document.createElement('canvas'), r = 2; c.width = w * r; c.height = h * r; const g = c.getContext('2d'), rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; g.scale(r, r);
  g.fillStyle = '#0d2f3c'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
  for (let i = 0, n = w * h / 620; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, s = 5 + rnd() * 15; g.globalAlpha = .25 + rnd() * .5; g.strokeStyle = rnd() < .4 ? '#071f29' : '#1b4a58'; g.lineWidth = .8 + rnd() * 1.3;
    g.beginPath(); g.moveTo(x - s, y + rnd() * 2); g.quadraticCurveTo(x - s / 2, y - 2.5 - rnd() * 2, x, y); g.quadraticCurveTo(x + s / 2, y + 2 + rnd() * 2, x + s, y - rnd() * 2); g.stroke();
  }
  return c;
}
/* The route: a white line with a dark edge. */
function route(g, pts, s = 1) {
  if (pts.length < 2) return; g.lineJoin = g.lineCap = 'round';
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); if (pts.length > 2) g.closePath();
  g.strokeStyle = '#061920b0'; g.lineWidth = 6 * s; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2.6 * s; g.stroke();
}
/* A three-masted ship like the Beagle, sailing right. */
const SHIP = (() => {
  const sail = (x, y, w, h) => `<path d="M${x - w / 2} ${y}Q${x} ${y + 2.500} ${x + w / 2} ${y}Q${x + w / 2 + 5} ${y + h * .55} ${x + w / 2 + 1.500} ${y + h}Q${x} ${y + h - 3} ${x - w / 2 - 1} ${y + h}Q${x - w / 2 + 4} ${y + h * .5} ${x - w / 2} ${y}Z"/>`;
  return `<svg class="hull" viewBox="0 0 120 100" aria-hidden="true"><g stroke="#061920" stroke-width="2.600" fill="none" stroke-linecap="round"><path d="M28 80V22M55 80V6M81 80V14M98 72L118 58M81 18L116 59M12 74L27 34"/></g><g fill="#fff" stroke="#061920" stroke-width="1.800" stroke-linejoin="round"><path d="M27 34L25 66L8 68Z"/>${sail(55, 10, 17, 14)}${sail(55, 26, 23, 17)}${sail(55, 45, 27, 21)}${sail(81, 18, 15, 13)}${sail(81, 33, 20, 15)}${sail(81, 50, 23, 17)}<path d="M94 36L114 58L95 62Z"/></g><path d="M5 68L16 70Q52 77 102 69L97 84Q92 93 80 93H26Q12 91 9 80Z" fill="#061920" stroke="#fff" stroke-width="1.600"/><path d="M13 78Q52 84 98 77" stroke="#ffe08a" stroke-width="2.600" fill="none"/></svg>`;
})();
