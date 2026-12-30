'use strict';
{
const $ = id => document.getElementById(id);
const home = $('home'), game = $('game'), input = $('guess');
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const today = dayNow(), scene = new Scene($('scene'));
let deck, day, practice, chart, picks = [], over = false, run = 0;

/* ---------- home ---------- */
function paintHome() {
  const t = deckOf((today - 1) % DECKS.length), n = saved.get(today).length, s = saved.stats(today);
  $('todayline').textContent = n === PICKS ? `Day ${today} is done. You fenced ${t.score(saved.get(today))}%.` : `Day ${today}: ${t.name.toLowerCase()}`;
  $('play').textContent = n === PICKS ? 'See your field' : n ? 'Carry on' : 'Play today’s chart';
  $('charts').replaceChildren(...DECKS.map((d, i) => {
    const li = el('li'), first = (today - 1) % DECKS.length, ahead = (i - first + DECKS.length) % DECKS.length, seen = today > i;
    const words = el('div'); words.append(el('b', d.name), el('span', d.axes));
    li.innerHTML = art(d.icon); li.append(words);
    if (!ahead) li.className = 'now';
    if (!ahead || seen) { const b = el('button', !ahead ? 'Today' : 'Practise', ahead ? 'quiet' : 'go'); b.type = 'button'; b.setAttribute('aria-label', `${b.textContent}: ${d.name}`); b.onclick = () => ahead ? open(i, 0) : open(i, today); li.append(b); }
    else li.append(el('span', ahead === 1 ? 'Tomorrow' : `In ${ahead} days`));
    return li;
  }));
  const st = $('stats'); st.hidden = !s.played; st.replaceChildren();
  for (const [v, l] of [[s.streak, 'day streak'], [`${s.best}%`, 'best field'], [s.played, s.played === 1 ? 'field' : 'fields']]) { const d = el('div'); d.append(el('dt', v), el('dd', l)); st.append(d); }
}
$('play').onclick = () => open((today - 1) % DECKS.length, today);

/* The demo plays the real chart with real numbers, forever. */
async function demo() {
  const host = $('demo'), d = deckOf(0), say = $('demoline'), cast = ['Canis familiaris', 'Felis catus', 'Loxodonta africana', 'Arctica islandica', 'Musca domestica'].map(s => bySci.get(s));
  let seen = false; new IntersectionObserver(([x]) => { seen = x.isIntersecting; }, { threshold: .3 }).observe(host);
  const show = () => new Promise(r => { const t = () => seen && !home.hidden && !document.hidden ? r() : setTimeout(t, 300); t(); });
  if (calm) { new Chart(host, d, true).show(cast); say.textContent = `These five fence ${d.score(cast)}%`; return; }
  for (;;) {
    const c = new Chart(host, d, true), got = [];
    for (const e of cast) { await show(); await wait(700); got.push(e); say.textContent = `${e.name}, ${d.say(e.a)}`; await c.place(e); }
    await wait(500); say.textContent = `Those five fence ${d.score(got)}%`; await wait(3200); await show(); c.destroy();
  }
}

/* ---------- moving between screens ---------- */
function open(i, forDay) {
  deck = deckOf(i); day = forDay; practice = !forDay; picks = practice ? [] : saved.get(day).filter(e => deck.has(e)); over = false; run++;
  home.hidden = true; game.hidden = false; scene.pause(true); scrollTo(0, 0);
  if (location.hash !== '#play') history.pushState({ in: 1 }, '', '#play');
  game.classList.remove('done'); $('end').hidden = true; $('matches').replaceChildren(); input.value = '';
  $('deckname').textContent = deck.name; $('deckaxes').textContent = (practice ? 'Practice. ' : `Day ${day}. `) + deck.axes;
  input.placeholder = `Name ${deck.what === 'animal' ? 'an' : 'a'} ${deck.what}`;
  say(picks.length ? 'Welcome back. Your fence is where you left it.' : `Name five ${deck.what}s. The further apart they land, the more you fence.`);
  chart?.destroy(); fit(); chart = new Chart($('stage'), deck); chart.show(picks);
  setScore(deck.score(picks), false); slots();
  if (picks.length === PICKS) finish(true); else if (matchMedia('(hover:hover)').matches) input.focus({ preventScroll: true });
}
function close() { run++; chart?.destroy(); chart = null; game.hidden = true; home.hidden = false; paintHome(); scene.pause(false); scrollTo(0, 0); clearInterval(clock); }
$('back').onclick = () => { if (history.state?.in) return history.back(); history.replaceState(null, '', location.pathname + location.search); close(); };
addEventListener('click', ev => { if (!home.hidden && ev.clientX) { game.style.setProperty('--ox', `${ev.clientX}px`); game.style.setProperty('--oy', `${ev.clientY}px`); } }, true);
addEventListener('popstate', () => { if (location.hash === '#play') { if (game.hidden) open((today - 1) % DECKS.length, today); } else if (!game.hidden) close(); });

/* ---------- playing ---------- */
let said = 0;
const say = t => { said++; $('message').textContent = t; };
let shown = 0;
function setScore(to, move = true) {
  const o = $('score'), from = shown; shown = to; if (!move || calm || to === from) { o.textContent = to; return; }
  o.classList.remove('up'); void o.offsetWidth; o.classList.add('up'); setTimeout(() => o.classList.remove('up'), 900);
  const t0 = performance.now(), step = t => { if (shown !== to) return; const k = Math.min(1, Math.max(0, t - t0) / 700); o.textContent = Math.round(from + (to - from) * ease(k)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
}
function slots() {
  const box = $('slots'); while (box.children.length < PICKS) box.append(el('li'));
  [...box.children].forEach((li, i) => { const e = picks[i]; li.className = e ? 'full' : i === picks.length ? 'now' : ''; if (!e) li.replaceChildren(); else if (!li.firstChild) li.innerHTML = art(e.kind); });
}
function refuse(t) { say(t); game.classList.remove('bad'); void game.offsetWidth; game.classList.add('bad'); if (input.value) input.select(); navigator.vibrate?.([20, 40, 20]); }
async function place(e) {
  if (over || picks.length === PICKS) return;
  $('matches').replaceChildren(); input.value = '';
  if (picks.includes(e)) return refuse(`${e.name} is already in your field.`);
  const me = run, before = hull(picks.map(p => deck.pt(p))), old = deck.score(picks), dud = inside(before, deck.pt(e));
  picks = [...picks, e]; if (!practice) saved.set(day, picks); slots();
  const mark = said, n = picks.length, now = deck.score(picks), gain = now - old;
  const landed = chart.place(e, gain ? `+${gain}` : '', () => {
    if (me !== run) return;
    if (mark === said) say(`${e.name}: ${deck.say(e.a)}. ` + (n === 1 ? 'Now get as far from it as you can.' : n === 2 ? 'One more makes a field.' : dud ? 'That was already inside your fence.' : gain >= 20 ? 'A big stretch.' : gain ? 'The fence gives a little.' : 'The fence barely moved.'));
    setTimeout(() => me === run && setScore(now), dud || n < 3 ? 0 : 480);
  });
  if (n === PICKS) { over = true; input.blur(); await landed; await wait(500); if (me === run) finish(false); }
}
function look() {
  const q = norm(input.value), list = $('matches'); list.replaceChildren(); if (q.length < 3) return;
  const hit = deck.exact(q), some = deck.partial(q), show = [];
  if (hit && deck.has(hit)) show.push(hit);
  if (some.length <= 4) for (const e of some) if (!show.includes(e)) show.push(e);
  for (const e of show) { const b = el('button'); b.type = 'button'; b.innerHTML = art(e.kind); b.append(e.name); b.onclick = () => { const typing = document.activeElement === input; place(e); if (typing && picks.length < PICKS) input.focus(); }; list.append(b); }
  if (some.length > 4 && !show.length) list.append(el('p', `${some.length} ${deck.what}s match. Be more exact.`));
}
$('form').addEventListener('submit', ev => {
  ev.preventDefault(); const typed = input.value.trim(), q = norm(typed); if (!q) return input.focus();
  const hit = deck.exact(q), some = deck.partial(q); 
  if (hit && deck.has(hit)) return place(hit);
  if (some.length === 1) return place(some[0]);
  if (hit && !deck.fits(hit)) return refuse(`${deck.no} That guess was free.`);
  if (hit) return refuse(`${hit.name}: the records have no reliable ${deck.lacks(hit)}. That guess was free.`);
  if (some.length) return refuse(`${some.length} ${deck.what}s match “${typed}”. Which one?`);
  refuse(`“${typed}” isn’t in the records. ${deck.id === 'all' ? deck.no + ' ' : ''}That guess was free.`);
});
input.addEventListener('input', look);
document.querySelector('.controls').addEventListener('pointerdown', ev => { if (ev.target !== input && document.activeElement === input) ev.preventDefault(); });

/* ---------- the result ---------- */
function describe(e, box = $('picked')) { const d = el('div'); d.append(el('b', e.name), `${deck.say(e.a)}. ${FACT[e.sci] || ''}`); box.innerHTML = art(e.kind, 'going'); box.append(d); return d; }
let clock;
async function finish(quick) {
  const me = run, s = deck.score(picks); over = true;
  if (!quick) { say(`And here is everyone else: ${deck.list.length.toLocaleString('en')} ${deck.what}s.`); }
  if (quick) { chart.crowd = chart.ideal = 1; game.classList.add('done'); chart.size(); }
  await (quick ? chart.reveal.call(Object.assign(chart, { tween: (_, f) => (f(1), Promise.resolve()) })) : chart.reveal()); if (me !== run) return;
  game.classList.add('done'); game.classList.remove('short'); say(''); $('message').textContent = `The dashed line is the best fence five ${deck.what}s can make.`;
  $('verdict').textContent = s === 100 ? 'You fenced all of it.' : s >= 90 ? 'You fenced nearly all of it.' : s >= 70 ? 'You know the strange ones.' : s >= 45 ? 'A good field. The odd corners got away.' : s >= 20 ? 'You stayed near the middle.' : 'A very small garden.';
  const p = $('picked'); p.innerHTML = art(deck.best[0].kind, 'going'); p.append(el('div', `Every speck up there is a real ${deck.what}. Tap one to meet it.`));
  $('best').replaceChildren(...deck.best.map((e, i) => { const li = el('li'), d = describe(e, li); li.style.animationDelay = `${i * 80}ms`; if (picks.includes(e)) d.append(el('span', ' You had it.', 'had')); return li; }));
  $('copybox').hidden = true; $('end').hidden = false; picture = null; document.fonts.ready.then(asPicture).then(b => { if (me === run) picture = b; }); clearInterval(clock);
  const next = deckOf(today % DECKS.length), tick = () => { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n, z = v => String(Math.floor(v)).padStart(2, '0'); const b = $('next').querySelector('b'); if (b) b.textContent = `${z(m / 36e5)}:${z(m / 6e4 % 60)}:${z(m / 1e3 % 60)}`; };
  $('next').replaceChildren('Next chart in ', el('b'), `: ${next.name.toLowerCase()}`); tick(); clock = setInterval(tick, 1000);
}
$('stage').addEventListener('click', ev => {
  if (!game.classList.contains('done')) return;
  const r = $('stage').getBoundingClientRect(), e = chart.nearest(ev.clientX - r.left, ev.clientY - r.top); chart.point(e); if (e) describe(e);
});

/* ---------- sharing: the shape, never the names ---------- */
const title = () => practice ? 'Far Corners, practice' : `Far Corners, day ${day}`;
const link = () => /^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname) ? `\n${location.origin}${location.pathname}` : '';
function asText() {
  const h = hull(picks.map(e => deck.pt(e))), C = 9, R = 6; let g = '';
  for (let r = 0; r < R; r++) { for (let c = 0; c < C; c++) g += inside(h, [deck.rx[0] + (c + .5) / C * (deck.rx[1] - deck.rx[0]), deck.ry[1] - (r + .5) / R * (deck.ry[1] - deck.ry[0])]) ? '⬜' : '🟥'; g += '\n'; }
  return `${title()}: ${deck.score(picks)}%\n${deck.short}\n${g.trim()}${link()}`;
}
function asPicture() {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), font = (s, w = 800) => { g.font = `${w} ${s}px "Barlow Condensed","Arial Narrow",sans-serif`; };
  g.fillStyle = '#0a2530'; g.fillRect(0, 0, W, H); const top = 330, box = H - top - 110;
  g.drawImage(film(540, box / 2, false), 0, top, W, box);
  const q = hull(picks.map(e => deck.pt(e))).map(p => [60 + (p[0] - deck.rx[0]) / (deck.rx[1] - deck.rx[0]) * (W - 120), top + box - 30 - (p[1] - deck.ry[0]) / (deck.ry[1] - deck.ry[0]) * (box - 60)]);
  g.save(); g.beginPath(); q.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.clip(); g.drawImage(film(540, box / 2, true, 11), 0, top, W, box); g.restore(); fence(g, q, 2.6);
  g.fillStyle = PALE; g.textBaseline = 'alphabetic'; font(118); g.fillText('Far Corners', 56, 146); font(46, 600); g.fillStyle = '#9dbbbd'; g.fillText(`${practice ? 'Practice' : `Day ${day}`}: ${deck.short}`, 60, 284); 
  g.textAlign = 'right'; g.fillStyle = SUN; font(deck.score(picks) === 100 ? 190 : 230); g.fillText(`${deck.score(picks)}%`, W - 52, 205); g.textAlign = 'left'; g.fillStyle = PALE; font(46, 600); g.fillText(`Five ${deck.what}s. How much can you fence?`, 60, H - 40);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
const flash = (b, t) => { const o = b.dataset.t ||= b.textContent; b.textContent = t; setTimeout(() => { b.textContent = o; }, 1700); };
let picture = null;
$('share').onclick = async () => {
  // Made as soon as the result shows: Safari only opens the share sheet straight after the tap.
  const blob = picture || await asPicture(), file = new File([blob], 'far-corners.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [file], text: `${title()}: ${deck.score(picks)}%${link()}` }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'far-corners.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); flash($('share'), 'Saved');
};
$('copy').onclick = async () => { const t = asText(); try { await navigator.clipboard.writeText(t); flash($('copy'), 'Copied'); } catch { const c = $('copybox'); c.hidden = false; c.value = t; c.focus(); c.select(); } };

/* ---------- start ---------- */
const vv = window.visualViewport;
function fit() { if (!vv || game.classList.contains('done') || game.hidden) return; game.style.setProperty('--tall', `${vv.height}px`); game.classList.toggle('short', vv.height < 540); if (document.activeElement === input) scrollTo(0, 0); }
vv?.addEventListener('resize', fit);
document.addEventListener('visibilitychange', () => { if (!document.hidden && dayNow() !== today && game.hidden) location.reload(); });
paintHome(); demo();
if (location.hash === '#play') open((today - 1) % DECKS.length, today);
document.fonts?.ready.then(() => chart?.settle());
}
