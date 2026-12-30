'use strict';
/* The home page: islands in profile, each with animals pacing its ridge, and a ship passing between them. */
class Scene {
  constructor(host) {
    this.host = host; this.t = 0; const wide = host.clientWidth > 800;
    // sea: waterline. Each island: middle, half width, height, shape seed.
    this.bands = [
      { sea: .555, shade: '#4b0d2b', mix: .66, water: ['#2f6f7e', '#265f6e'], isles: wide ? [[.50, .20, .20, 1], [.93, .13, .12, 4]] : [[.27, .37, .17, 1], [.98, .30, .10, 4]] },
      { sea: .665, shade: '#2c0a20', mix: .30, water: ['#1f5362', '#184553'], isles: wide ? [[.76, .17, .15, 2], [.16, .15, .11, 6]] : [[.80, .40, .15, 2]] },
      { sea: .79, shade: '#000', mix: 0, water: ['#12394a', '#0a2530'], isles: wide ? [[.40, .21, .12, 3]] : [[.30, .46, .115, 3]] },
    ];
    this.bands.forEach((b, i) => { b.c = document.createElement('canvas'); b.c.style.zIndex = i * 3 + 2; host.append(b.c); });
    const cast = wide
      ? [['giraffe', 0, 0, -.30, 58, 5], ['elephant', 0, 0, .25, 62, 4], ['bear', 1, 0, -.2, 62, 6], ['tallbird', 1, 0, .35, 58, 8], ['roo', 1, 1, 0, 54, 11], ['hoof', 0, 1, -.1, 40, 7], ['turtle', 2, 0, -.35, 66, 3], ['rabbit', 2, 0, .4, 48, 14], ['crab', 2, 0, .05, 42, 9]]
      : [['giraffe', 0, 0, -.1, 56, 5], ['elephant', 0, 0, .45, 54, 4], ['bear', 1, 0, -.35, 60, 6], ['tallbird', 1, 0, .2, 56, 8], ['turtle', 2, 0, -.2, 66, 3], ['crab', 2, 0, .42, 40, 9]];
    this.walkers = cast.map(([kind, b, i, at, s, v]) => { const e = this.make(kind, s); e.style.zIndex = b * 3 + 3; return { e, b, i, at, s, v, way: 1 }; });
    this.air = [['raptor', .07, 54, 22]].map(([kind, y, s, v], i) => { const e = this.make(kind, s); e.style.zIndex = 1; return { e, y, s, v, x: [.8, .12][i], w: i * 2 }; });
    // Both ride just behind a band of water, so it hides them below the waterline.
    this.ship = this.floating(SHIP, 1, wide ? 96 : 84, 13, wide ? .3 : .12); this.whale = this.floating(art('whale', 'going'), 2, 104, 8, wide ? .82 : .74);
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host); this.size();
    document.fonts?.ready.then(() => { this.w = 0; this.size(); });
    this.on = true; new IntersectionObserver(([x]) => { this.seen = x.isIntersecting; if (this.seen) this.run(); }).observe(host);
    document.addEventListener('visibilitychange', () => this.run());
  }
  make(kind, s) { const e = document.createElement('div'); e.className = 'walker'; e.style.width = `${s}px`; e.innerHTML = art(kind, 'going'); this.host.append(e); return e; }
  floating(html, b, s, v, x) { const e = document.createElement('div'); e.className = 'walker afloat'; e.style.width = `${s}px`; e.style.zIndex = b * 3 + 1; e.innerHTML = html; this.host.append(e); return { e, b, s, v, x }; }
  sea(b) { return this.h * (b.sea - this.lift); }
  /* Ridge height of an island at k, from -1 on one shore to 1 on the other. */
  ridge(isle, k) { const [, , , s] = isle; if (Math.abs(k) >= 1) return 0; const base = (1 - k * k) ** .7; return base * (.72 + .20 * Math.sin(k * 2.2 + s * 1.7) + .06 * Math.sin(k * 6.1 + s * 3.1) + .025 * Math.sin(k * 15 + s)); }
  spot(b, isle, k) { return [(isle[0] + isle[1] * k) * this.w, this.sea(b) - this.ridge(isle, k) * Math.min(isle[2] * this.h, b === this.bands[0] ? this.cap : Infinity)]; }
  size() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h; this.lift = w < 860 ? Math.max(0, .85 - (h - 142) / h) : 0; /* keeps the near island clear of the button */
    this.big = Math.min(1.7, Math.max(1, w / 620)) * Math.min(1, Math.max(.72, h / 720));
    // On a phone the back island stays under the tagline, and its animals leave if there is no room for them.
    const line = document.querySelector('.pitch p'), under = line ? line.offsetTop + line.offsetHeight : 0, gap = this.sea(this.bands[0]) - under, tall = 60 * this.big;
    this.cap = w < 860 ? Math.max(10, gap - tall > 14 ? gap - tall : gap - 12) : Infinity;
    for (const k of this.walkers) if (!k.b) k.e.hidden = w < 860 && gap - tall <= 14;
    const r = Math.min(devicePixelRatio || 1, 2), tex = film(Math.min(w, 1400), 420, false, 23); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.bands.forEach((b, n) => {
      b.c.width = w * r; b.c.height = h * r; const g = b.c.getContext('2d'), y0 = this.sea(b); g.scale(r, r);
      for (const isle of b.isles) {
        g.beginPath(); for (let k = -1; k <= 1.001; k += .02) { const p = this.spot(b, isle, k); k === -1 ? g.moveTo(...p) : g.lineTo(...p); } g.lineTo(p1(isle, w, 1), y0 + 14); g.lineTo(p1(isle, w, -1), y0 + 14); g.closePath();
        g.save(); g.clip(); g.drawImage(tex, 0, y0 - h * .22, w, h * .22 + 20); g.globalAlpha = b.mix; g.fillStyle = b.shade; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
        g.fillStyle = ['#8fa9ab', '#b3c8c3', '#cdd9cc'][n]; g.beginPath(); g.moveTo(0, y0 + 20); for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, y0 - 4 - 3 * Math.sin(x * .05 + isle[3])); g.lineTo(w, y0 + 20); g.fill(); g.restore();
      }
      // Water in front, with broken light on it.
      const end = n < 2 ? this.sea(this.bands[n + 1]) : h; g.fillStyle = b.water[0]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 6; x += 6) g.lineTo(x, y0 + 1.6 * Math.sin(x * .06 + n * 2)); g.lineTo(w, h); g.fill();
      for (let i = 0, m = w * (end - y0) / 420; i < m; i++) { const q = rnd(), y = y0 + 5 + q * (end - y0 + 10), s = (5 + rnd() * 20) * (.6 + q); g.globalAlpha = .5 + rnd() * .4; g.fillStyle = rnd() < .25 && !(n === 2 && y > h - 190) ? '#8fc0bd' : b.water[1]; g.beginPath(); g.ellipse(rnd() * w, y, s, .7 + q * 1.4, 0, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    });
    this.place(0);
  }
  place(dt) {
    const B = this.big;
    for (const k of this.walkers) {
      const b = this.bands[k.b], isle = b.isles[k.i], half = isle[1] * this.w; k.at += k.way * k.v * dt * B / half; if (Math.abs(k.at) > .58) { k.at = .58 * Math.sign(k.at); k.way = -Math.sign(k.at); }
      const [x, y] = this.spot(b, isle, k.at), a = this.spot(b, isle, k.at - .04), c = this.spot(b, isle, k.at + .04), slope = Math.atan2(c[1] - a[1], c[0] - a[0]);
      k.e.style.transform = `translate(${x}px,${y + 6 + Math.abs(slope) * 8}px) rotate(${slope * .4}rad) scale(${B * k.way},${B}) translate(-50%,-95%)`;
    }
    for (const k of this.air) { const s = k.s * B; let x = k.x * this.w + k.v * dt * B; if (x > this.w + s) x = -s * 1.2; k.x = x / this.w; k.e.style.transform = `translate(${x - s / 2}px,${this.h * k.y + Math.sin(this.t * .7 + k.w) * 9}px) scale(${B})`; }
    for (const [k, sink] of [[this.ship, 11], [this.whale, 24]]) { const s = k.s * B; let x = k.x * this.w + k.v * dt * B; if (x > this.w + s) x = -s; k.x = x / this.w; k.e.style.transform = `translate(${x}px,${this.sea(this.bands[k.b]) + (sink + Math.sin(this.t * 1.1 + k.b) * 2.5) * B}px) rotate(${Math.sin(this.t * .9 + k.b) * 2}deg) scale(${B}) translate(-50%,-100%)`; }
  }
  run() {
    if (calm || this.going || !this.seen || !this.on || document.hidden) return; this.going = true; let last = performance.now();
    const step = t => { if (!this.seen || !this.on || document.hidden) { this.going = false; return; } const dt = Math.min(.05, (t - last) / 1000); last = t; this.t += dt; this.place(dt); requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  pause(p) { this.on = !p; this.run(); }
}
const p1 = (isle, w, k) => (isle[0] + isle[1] * k) * w;
