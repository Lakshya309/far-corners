'use strict';
/* The home page landscape: three infrared ridges with animals walking along them. */
class Scene {
  constructor(host) {
    this.host = host; this.walkers = []; this.t = 0;
    this.ridges = [
      { y: .54, a: .050, f: 1.3, o: .4, shade: '#4b0d2b', mix: .72 },
      { y: .645, a: .045, f: 1.9, o: 2.1, shade: '#2c0a20', mix: .34 },
      { y: .75, a: .030, f: 1.1, o: 4.0, shade: '#000', mix: 0 },
    ];
    this.ridges.forEach((r, i) => { r.c = document.createElement('canvas'); r.c.style.zIndex = i * 2 + 2; host.append(r.c); });
    const cast = [['giraffe', 0, this.host.clientWidth > 800 ? .47 : .16, 58, 5], ['elephant', 0, .62, 62, 4], ['hoof', 0, .86, 42, 7], ['cat', 1, .30, 54, 11], ['roo', 1, .52, 58, 13], ['bear', 1, .02, 66, 6], ['tallbird', 1, .78, 62, 8], ['turtle', 2, .16, 66, 3], ['rabbit', 2, .70, 50, 14], ['hedgehog', 2, .46, 46, 5]];
    for (const [kind, r, x, s, v] of cast) this.add(kind, r, x, s, v);
    this.air = [['whale', .315, this.host.clientWidth > 800 ? 150 : 190, 9, 1], ['raptor', .055, 58, 26, 1], ['bat', .29, 44, 19, 1], ['hummer', .47, 34, 30, 1]].map(([kind, y, s, v], i) => { const e = this.make(kind, s); e.style.zIndex = 1; return { e, y, wide: [.09, .055, .3, .42][i], s, v, x: (this.host.clientWidth > 800 ? [.6, .88, .5, .74] : [.35, .8, .1, .6])[i], w: i * 2 }; });
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host); this.size();
    this.on = true; new IntersectionObserver(([x]) => { this.seen = x.isIntersecting; if (this.seen) this.run(); }).observe(host);
    document.addEventListener('visibilitychange', () => this.run());
  }
  make(kind, s) { const e = document.createElement('div'); e.className = 'walker'; e.style.width = `${s}px`; e.innerHTML = art(kind, 'going'); this.host.append(e); return e; }
  add(kind, r, x, s, v) { const e = this.make(kind, s); e.style.zIndex = r * 2 + 3; this.walkers.push({ e, r, x, s, v }); }
  top(r, x) { const u = x / Math.max(this.w, 700) * Math.PI * 2; return this.h * (r.y - this.lift + r.a * Math.sin(u * r.f + r.o) + r.a * .35 * Math.sin(u * r.f * 2.7 + r.o * 2)); }
  size() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h; this.lift = w < 860 ? Math.max(0, .872 - (h - 142) / h) : 0; /* keeps the field clear of the button */ this.big = Math.min(1.7, Math.max(1, w / 620)); const r = Math.min(devicePixelRatio || 1, 2), tex = film(Math.min(w, 1400), 420, false, 23), bare = film(Math.min(w, 1400), 420, true, 5);
    for (const k of this.ridges) {
      k.c.width = w * r; k.c.height = h * r; const g = k.c.getContext('2d'); g.scale(r, r);
      g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 6; x += 6) g.lineTo(x, this.top(k, x)); g.lineTo(w, h); g.closePath(); g.save(); g.clip();
      g.drawImage(tex, 0, h * (k.y - this.lift - .1), w, h * (1.1 - k.y + this.lift) + 40); g.globalAlpha = k.mix; g.fillStyle = k.shade; g.fillRect(0, 0, w, h); g.restore();
      if (k === this.ridges[2]) {
        // A finished field on the near slope.
        const f = [[.24, .815], [.55, .795], [.93, .815], [.80, .865], [.36, .872]].map(p => [p[0] * w, (p[1] - this.lift) * h]);
        g.save(); g.beginPath(); f.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.clip(); g.drawImage(bare, 0, h * (.77 - this.lift), w, h * .12); g.restore(); fence(g, f, 1.1);
      }
    }
    this.place(0);
  }
  place(dt) {
    for (const k of this.walkers) {
      const s = k.s * this.big; let x = k.x * this.w + k.v * dt * this.big; if (x > this.w + s) x = -s; k.x = x / this.w;
      const y = this.top(this.ridges[k.r], x), slope = Math.atan2(this.top(this.ridges[k.r], x + 14) - this.top(this.ridges[k.r], x - 14), 28);
      k.e.style.transform = `translate(${x}px,${y + 3}px) rotate(${slope * .55}rad) scale(${this.big}) translate(-50%,-95%)`; k.e.style.transformOrigin = '0 0';
    }
    for (const k of this.air) {
      const s = k.s * this.big; let x = k.x * this.w + k.v * dt * this.big; if (x > this.w + s) x = -s * 1.2; k.x = x / this.w;
      k.e.style.transform = `translate(${x - s / 2}px,${this.h * (this.w > 800 ? k.wide : k.y) + Math.sin(this.t * .7 + k.w) * 9}px) scale(${this.big})`; k.e.style.transformOrigin = '0 0';
    }
  }
  run() {
    if (calm || this.going || !this.seen || !this.on || document.hidden) return; this.going = true; let last = performance.now();
    const step = t => { if (!this.seen || !this.on || document.hidden) { this.going = false; return; } const dt = Math.min(.05, (t - last) / 1000); last = t; this.t += dt; this.place(dt); requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  pause(p) { this.on = !p; this.run(); }
}
