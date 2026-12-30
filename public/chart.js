'use strict';
/* The stage: the map on a canvas, ship and animals as elements on top. Used by the game and the home page demo.
   Only what the player has charted is ever shown before the end, so the map never gives away a far islet. */
const INK = '#061920', PALE = '#dbe8e4', SUN = '#ffe08a';
const ease = k => 1 - (1 - k) ** 3, spring = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;

function film(w, h, bare, seed = 7) {
  // Clumps of growth, or the stony ground left once it has been grazed.
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = bare ? '#a7bfbd' : '#a81a47'; g.fillRect(0, 0, w, h);
  const tones = bare ? ['#b7cbc6', '#96b1b3', '#c4d3cb', '#a0b4ae'] : ['#8d1239', '#c02756', '#cf3b66', '#7c0f33', '#b41f4e'];
  for (let i = 0, n = w * h / (bare ? 260 : 95); i < n; i++) {
    const big = i < n * .12, r = (big ? 9 + rnd() * 20 : 1 + rnd() * 3.6) * (bare ? 1.3 : 1);
    g.globalAlpha = big ? .2 : .5; g.fillStyle = tones[rnd() * tones.length | 0];
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r * (1 + rnd()), r, rnd() * 3, 0, 7); g.fill();
  }
  return c;
}

class Chart {
  constructor(host, deck, small = false) {
    this.host = host; this.deck = deck; this.small = small; this.picks = []; this.crowd = 0; this.ideal = 0; this.rise = 1; this.look = null; this.jobs = new Set();
    host.replaceChildren(); host.classList.add('chart');
    this.canvas = host.appendChild(document.createElement('canvas'));
    this.layer = host.appendChild(document.createElement('div')); this.layer.className = 'layer';
    this.ship = this.layer.appendChild(document.createElement('div')); this.ship.className = 'ship'; this.ship.innerHTML = SHIP;
    this.pad = small ? { l: 0, b: 0 } : { l: 40, b: 40 };
    if (!small) {
      this.hints = deck.corners.map((t, i) => { const e = document.createElement('span'); e.className = `corner c${i}`; e.textContent = t; this.layer.append(e); return e; });
    }
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host); this.size();
  }
  destroy() { this.ro.disconnect(); this.trip?.cancel(); this.jobs.clear(); this.dead = true; }
  size() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h || (w === this.w && h === this.h)) return;
    const wide = w !== this.w; this.w = w; this.h = h; this.r = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = w * this.r; this.canvas.height = h * this.r;
    const lw = w - this.pad.l, lh = Math.max(h - this.pad.b, 240);
    if (wide || lh > this.mapped * 1.5) { this.mapped = lh; this.dark = openSea(lw, lh); this.map = chartMap(this.deck, lw, lh); }
    this.isles = new Map();
    this.settle();
  }
  at(p) {
    const { rx, ry } = this.deck, { l, b } = this.pad;
    return [l + (p[0] - rx[0]) / (rx[1] - rx[0]) * (this.w - l), this.h - b - (p[1] - ry[0]) / (ry[1] - ry[0]) * (this.h - b)];
  }
  spot(e) { return this.at(this.deck.pt(e)); }
  tween(ms, fn) {
    return new Promise(done => {
      if (calm || !ms) { fn(1); return done(); }
      const job = {}; this.jobs.add(job); const t0 = performance.now();
      const step = t => { if (this.dead) return; const k = this.jobs.has(job) ? Math.min(1, Math.max(0, t - t0) / ms) : 1; fn(k); if (k < 1) requestAnimationFrame(step); else { this.jobs.delete(job); done(); } };
      requestAnimationFrame(step);
    });
  }
  hurry() { this.jobs.clear(); }

  /* s: { pts, field, wash:{c, r} } */
  draw(s = {}) {
    if (!this.w || this.dead) return;
    const g = this.canvas.getContext('2d'), { l, b } = this.pad, W = this.w - l, H = this.h - b;
    const pts = s.pts || this.picks.map(e => this.deck.pt(e)), shape = hull(pts).map(p => this.at(p)), field = s.field ? s.field.map(p => this.at(p)) : shape;
    const trace = q => { q.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); };
    const blob = (c, r) => { for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = r * (1 + .08 * Math.sin(a * 5 + c[0]) + .05 * Math.sin(a * 9 + c[1])); g[i ? 'lineTo' : 'moveTo'](c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q); } g.closePath(); };
    const lay = path => { g.save(); path(); g.drawImage(this.map, l, 0, W, H); g.restore(); };
    g.setTransform(this.r, 0, 0, this.r, 0, 0); g.clearRect(0, 0, this.w, this.h);
    g.save(); g.beginPath(); g.rect(l, 0, W, H); g.clip();
    g.drawImage(this.dark, l, 0, W, H);
    // The islet under each animal, then the water inside the route.
    const R = (this.small ? .11 : .12) * Math.min(W, H) + 8;
    this.picks.forEach((e, i) => { const r = R * (i === this.picks.length - 1 ? this.rise : 1); if (r > 0) { const c = this.spot(e); g.drawImage(this.isle(e, c, R), c[0] - r, c[1] - r, r * 2, r * 2); } });
    if (field.length > 2) lay(() => { g.beginPath(); trace(field); g.clip(); });
    if (s.wash && shape.length > 2) lay(() => { g.beginPath(); trace(shape); g.clip(); g.beginPath(); blob(s.wash.c, s.wash.r); g.clip(); });
    if (this.crowd) {
      // The rest of the archipelago comes up from the middle, dimmer than what was charted.
      const far = Math.hypot(W, H) / 2 * 1.2 * this.crowd;
      lay(() => { g.beginPath(); g.rect(l, 0, W, H); if (shape.length > 2) trace(shape); g.clip('evenodd'); g.beginPath(); blob([l + W / 2, H / 2], far); g.clip(); g.globalAlpha = .62; });
      this.specks(g);
    }
    if (this.ideal) this.bestLine(g, this.ideal);
    route(g, shape, this.small ? .8 : 1);
    g.restore();
    if (!this.small) this.axes(g);
  }
  /* The water and land just round one animal, fading into the dark. */
  isle(e, c, R) {
    let m = this.isles.get(e); if (m) return m; const { l, b } = this.pad, d = Math.ceil(R * 2 * this.r), W = (this.w - l) * this.r, H = (this.h - b) * this.r;
    m = document.createElement('canvas'); m.width = m.height = d; const g = m.getContext('2d'), h = d / 2, f = g.createRadialGradient(h, h, h * .55, h, h, h); f.addColorStop(0, '#000'); f.addColorStop(1, '#0000');
    g.drawImage(this.map, h - (c[0] - l) * this.r, h - c[1] * this.r, W, H); g.globalCompositeOperation = 'destination-in'; g.fillStyle = f; g.fillRect(0, 0, d, d); this.isles.set(e, m); return m;
  }
  /* The ship keeps sailing round the finished route; from is the corner it starts at. */
  sail(from) {
    const key = [this.w, this.h, ...this.picks.map(e => e.sci)].join(); if (this.trip && this.trip.playState === 'running' && key === this.course) return; this.course = key;
    this.trip?.cancel(); this.trip = null; const q = hull(this.picks.map(e => this.deck.pt(e))).map(p => this.at(p)), put = p => { this.ship.style.translate = `${p[0]}px ${p[1]}px`; };
    this.ship.classList.toggle('waiting', !this.picks.length);
    if (!q.length) return put([this.pad.l + (this.w - this.pad.l) / 2, (this.h - this.pad.b) / 2]);
    if (from) { const n = q.map(p => Math.hypot(p[0] - from[0], p[1] - from[1])), i = n.indexOf(Math.min(...n)); q.push(...q.splice(0, i)); }
    if (q.length < 2) return put([q[0][0] + (q[0][0] > this.w * .6 ? -52 : 52), q[0][1] + 6]);
    if (calm) return put([(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2]);
    q.push(q[0]); const legs = q.slice(1).map((p, i) => Math.hypot(p[0] - q[i][0], p[1] - q[i][1])), all = legs.reduce((a, b) => a + b, 0) || 1, frames = []; let run = 0;
    legs.forEach((d, i) => { const way = q[i + 1][0] < q[i][0] ? '-1 1' : '1 1'; for (const [p, o] of [[q[i], run / all], [q[i + 1], Math.min(1, (run + d) / all)]]) frames.push({ translate: `${p[0]}px ${p[1]}px`, scale: way, offset: o }); run += d; });
    put(q[0]); this.trip = this.ship.animate(frames, { duration: all * 42, iterations: Infinity });
  }
  specks(g) {
    const mid = [this.pad.l + (this.w - this.pad.l) / 2, (this.h - this.pad.b) / 2], far = Math.hypot(mid[0], mid[1]);
    g.fillStyle = INK;
    for (const e of this.deck.list) {
      const [x, y] = this.spot(e), k = Math.min(1, Math.max(0, (this.crowd * 1.35 - Math.hypot(x - mid[0], y - mid[1]) / far) * 4));
      if (!k) continue; g.globalAlpha = .62 * k; g.beginPath(); g.arc(x, y, 1.5 + (1 - k) * 4, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  bestLine(g, k) {
    const q = this.deck.bestHull.map(p => this.at(p)); q.push(q[0]);
    let left = k * q.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - q[i][0], p[1] - q[i][1]), 0);
    g.beginPath(); g.moveTo(...q[0]);
    for (let i = 1; i < q.length && left > 0; i++) { const d = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]), f = Math.min(1, left / d); g.lineTo(q[i - 1][0] + (q[i][0] - q[i - 1][0]) * f, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * f); left -= d; }
    g.setLineDash([7, 6]); g.lineWidth = 2.5; g.strokeStyle = SUN; g.stroke(); g.setLineDash([]);
  }
  axes(g) {
    const { x, y, xt } = this.deck, { l, b } = this.pad;
    g.font = '600 13px Barlow,"Segoe UI",sans-serif'; g.fillStyle = '#9dbbbd'; g.textAlign = 'center';
    for (const [v, t] of x.ticks) { const q = this.at([Math.log10(v), 0])[0]; if (q > l + 6 && q < this.w - 14) g.fillText(t, q, this.h - b + 16); }
    g.textAlign = 'right';
    for (const [v, t] of y.ticks) { const q = this.at([0, Math.log10(v)])[1]; if (q > 12 && q < this.h - b - 2) g.fillText(y.whole ? t : t.split(' ')[0], l - 5, q + 4); }
    g.fillStyle = PALE; g.textAlign = 'center'; g.fillText(`${xt} →`, l + (this.w - l) / 2, this.h - 6);
    const unit = y.whole ? '' : { yr: ' in years', days: ' in days' }[y.ticks[0][1].split(' ')[1]] || '';
    g.save(); g.translate(11, (this.h - b) / 2); g.rotate(-Math.PI / 2); if (this.h > 300) g.fillText(`${y.title}${unit} →`, 0, 0); g.restore();
  }

  /* ---------- animals ---------- */
  bulk(e) { const x = this.deck.pt(e)[0], { rx } = this.deck, k = this.deck.x.k === 3 ? (x - rx[0]) / (rx[1] - rx[0]) : .4; return (this.small ? 26 : 34) + k * (this.small ? 20 : 34); }
  token(e, cls = '') {
    const d = document.createElement('div'), s = this.bulk(e); d.className = `token ${cls}`; d.style.setProperty('--s', `${s}px`);
    d.innerHTML = `<div class="body">${art(e.kind)}</div><i class="shade"></i>${FRONT[realmOf(e)]}`; if (realmOf(e) !== 'l') d.classList.add('afloat');
    if (!this.small) { const n = document.createElement('b'); n.textContent = e.name; d.append(n); }
    d.e = e; this.layer.append(d); this.move(d); return d;
  }
  move(d) { const [x, y] = this.spot(d.e); d.style.left = `${x}px`; d.style.top = `${y}px`; d.classList.toggle('flip', x > this.w * .62); const s = this.bulk(d.e) / 2 + 3; d.style.setProperty('--dx', `${Math.max(this.pad.l + s, Math.min(this.w - s, x)) - x}px`); }
  /* Names sit under their animal unless that would leave the land or hit another name. */
  /* The lesson draws lines from an animal to its weight and its age. */
  measure(e) {
    this.layer.querySelectorAll('.rule').forEach(n => n.remove()); this.ruled = e; if (!e) return; const [x, y] = this.spot(e), { l, b } = this.pad;
    for (const [c, css, t] of [['down', `left:${x}px;top:${y}px;height:${this.h - b - y}px`, this.deck.x.f(e.a[this.deck.x.k])], ['across', `left:${l}px;top:${y}px;width:${x - l}px`, this.deck.y.f(e.a[this.deck.y.k])]]) { const r = document.createElement('i'); r.className = `rule ${c}`; r.style.cssText = css; const s = document.createElement('span'); s.textContent = t; r.append(s); this.layer.append(r); }
  }
  settle() {
    if (this.ruled) this.measure(this.ruled);
    this.draw(); if (!this.busy) this.sail(this.last); const taken = [], all = [...this.layer.querySelectorAll('.token')]; const S = d => parseFloat(d.style.getPropertyValue('--s'));
    for (const d of all) { this.move(d); const [x, y] = this.spot(d.e), s = S(d); taken.push([x - s * .45, y - s * .75, s * .9, s * .8]); }
    for (const d of this.layer.querySelectorAll('.star')) { const [x, y] = this.spot(d.e); d.style.left = `${x}px`; d.style.top = `${y}px`; }
    if (this.small) return;
    // A hint stays bright until an animal actually stands on it.
    for (const h of this.hints) {
      const r = [h.offsetLeft, h.offsetTop, h.offsetWidth, h.offsetHeight], on = !h.classList.contains('gone') && taken.some(t => t[0] < r[0] + r[2] && t[0] + t[2] > r[0] && t[1] < r[1] + r[3] && t[1] + t[3] > r[1]);
      h.classList.toggle('faint', on); if (!on && !h.classList.contains('gone')) r.hint = 1, taken.push(r);
    }
    for (const d of all) {
      const n = d.querySelector('b'); if (!n) continue; const [x, y] = this.spot(d.e), w = n.offsetWidth, h = 21, s = S(d);
      const opts = [[x - w / 2, y + 6], [x - w / 2, y - s * .8 - h], [x + s * .5, y - 14], [x - s * .5 - w, y - 14], [x - w / 2, y + 28], [x - w / 2, y - s * .8 - h - 23], [x - w / 2, y + 51]].map(([a, b]) => [Math.max(this.pad.l + 2, Math.min(this.w - w - 2, a)), Math.max(2, Math.min(this.h - this.pad.b - h - 1, b))]);
      const hit = ([a, b]) => taken.reduce((m, r, i) => m + (a < r[0] + r[2] && a + w > r[0] && b < r[1] + r[3] && b + h > r[1] ? 1 : 0), 0);
      const [a, b] = opts.reduce((m, o) => hit(o) < hit(m) ? o : m); taken.push([a, b, w, h]);
      n.style.left = `${a - x}px`; n.style.top = `${b - y}px`;
    }
  }
  puff(x, y, n = 9) {
    if (calm) return;
    for (let i = 0; i < n; i++) { const p = document.createElement('i'), a = Math.PI * (1 + i / (n - 1)); p.className = 'puff'; p.style.cssText = `left:${x}px;top:${y}px;--x:${Math.cos(a) * (18 + i % 3 * 9)}px;--y:${Math.sin(a) * (8 + i % 2 * 9)}px;--d:${5 + i % 3 * 3}px`; this.layer.append(p); setTimeout(() => p.remove(), 700); }
  }
  note(text, p, cls = '') { const n = document.createElement('span'); n.className = `gain ${cls}`; n.textContent = text; n.style.left = `${Math.max(this.pad.l + 48, Math.min(this.w - 48, p[0]))}px`; n.style.top = `${Math.max(40, p[1])}px`; this.layer.append(n); setTimeout(() => n.remove(), 1500); }
  show(list) { this.picks = [...list]; for (const e of list) this.token(e); this.settle(); }

  async place(e, gainText = '', onLand = () => {}) {
    this.hurry();
    const from = this.picks.map(p => this.deck.pt(p)), old = hull(from), to = this.deck.pt(e), dud = inside(old, to), turn = this.turn = (this.turn || 0) + 1;
    const mine = () => !this.dead && turn === this.turn, end = () => { if (mine()) { this.busy = false; this.rise = 1; this.draw(); this.sail(this.last); } };
    this.trip?.cancel(); this.busy = true; this.rise = 0; this.picks.push(e); const d = this.token(e, 'drop'); this.settle(); this.last = this.spot(e); this.draw({ pts: from });
    await this.tween(430, () => {}); if (this.dead) return;
    const c = this.spot(e); this.puff(...c); onLand(); if (!this.small) navigator.vibrate?.(12);
    // Land comes up out of the water under the animal.
    const up = this.tween(420, k => { if (mine()) { this.rise = spring(k); this.draw({ pts: from }); } });
    if (dud) { d.classList.add('shrug'); this.note('already charted', [c[0], c[1] - 46], 'dud'); await up; return end(); }
    await up; if (this.dead) return; if (!from.length || !mine()) return end();
    // The nearest leg of the route is pulled out to the new corner, and the ship goes with it.
    let near = old[0], gap = Infinity;
    for (let i = 0; i < old.length; i++) {
      const a = old[i], b = old[(i + 1) % old.length], v = [b[0] - a[0], b[1] - a[1]], L = v[0] ** 2 + v[1] ** 2, t = L ? Math.max(0, Math.min(1, ((to[0] - a[0]) * v[0] + (to[1] - a[1]) * v[1]) / L)) : 0;
      const q = [a[0] + v[0] * t, a[1] + v[1] * t], m = Math.hypot(q[0] - to[0], q[1] - to[1]); if (m < gap) { gap = m; near = q; }
    }
    this.ship.style.scale = to[0] < near[0] ? '-1 1' : '1 1';
    await this.tween(560, k => { if (!mine()) return; const s = ease(k), p = [near[0] + (to[0] - near[0]) * s, near[1] + (to[1] - near[1]) * s], x = this.at(p); this.ship.style.translate = `${x[0]}px ${x[1]}px`; this.draw({ pts: [...from, p], field: old }); });
    this.ship.style.scale = ''; if (!mine()) return;
    const now = [...from, to];
    if (hull(now).length > 2) {
      if (gainText) { const h = hull(now).map(p => this.at(p)); this.note(gainText, [(c[0] + h.reduce((s, p) => s + p[0], 0) / h.length) / 2, (c[1] + h.reduce((s, p) => s + p[1], 0) / h.length) / 2]); }
      const far = Math.max(...now.map(p => { const q = this.at(p); return Math.hypot(q[0] - c[0], q[1] - c[1]); })) * 1.2;
      await this.tween(760, k => { if (mine()) this.draw({ pts: now, field: old, wash: { c, r: far * ease(k) } }); });
    }
    end();
  }
  async reveal() {
    this.hints?.forEach(h => h.classList.add('gone'));
    await this.tween(1300, k => { this.crowd = k; this.draw(); });
    await this.tween(1300, k => { this.ideal = ease(k); this.draw(); });
    for (const e of this.deck.best) { if (this.dead) return; if (this.picks.includes(e)) continue; const s = document.createElement('i'); s.className = 'star'; s.e = e; const p = this.spot(e); s.style.left = `${p[0]}px`; s.style.top = `${p[1]}px`; this.layer.append(s); await wait(110); }
  }
  nearest(x, y) {
    const d = e => { const p = this.spot(e); return Math.hypot(p[0] - x, p[1] - y) - (this.deck.best.includes(e) || this.picks.includes(e) ? 10 : 0); };
    const n = this.deck.list.reduce((m, e) => d(e) < d(m) ? e : m); return d(n) < 30 ? n : null;
  }
  point(e) {
    this.layer.querySelectorAll('.guest').forEach(n => n.remove()); this.host.classList.toggle('visiting', !!e);
    if (e && !this.picks.includes(e)) this.token(e, 'guest'); this.settle();
  }
}
