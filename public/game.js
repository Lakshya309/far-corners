'use strict';
{
const $ = id => document.getElementById(id);
const home = $('home'), game = $('game'), input = $('guess');
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const today = dayNow(), scene = new Scene($('scene'));
let deck, day, practice, chart, picks = [], over = false, run = 0;

/* ---------- home ---------- */
let allPast = false, joinable = false, turns;
/* A guest sees the kind of name a map earns, or the one they have already won, and what signing in does for it. */
function paintJoin() {
  clearInterval(turns); $('join').hidden = !joinable; $('join').parentElement.classList.toggle('inviting', joinable); $('join-in').hidden = !joinable; $('play').className = joinable ? 'quiet' : 'go'; if (!joinable) return;
  const l = saved.get(today), won = l.length === PICKS && nameFor(l, deckOf((today - 1) % DECKS.length)), tries = ['volans', 'pelagicus', 'maximus', 'terrestris', 'vagans']; let i = 0;
  $('epithet').textContent = won ? won.epithet : tries[0]; $('joinline').textContent = won ? 'That’s your name for today. Sign in to keep it, along with your streak.' : 'Your five animals earn you a Latin name. Sign in to keep every one, and your streak.';
  if (!won && !matchMedia('(prefers-reduced-motion:reduce)').matches) turns = setInterval(() => { if (!game.hidden || document.hidden) return; const e = $('epithet'); e.textContent = tries[++i % tries.length]; e.classList.remove('turn'); void e.offsetWidth; e.classList.add('turn'); }, 2200);
} $('older').onclick = () => { allPast = true; paintHome(); };
function paintHome() {
  const t = deckOf((today - 1) % DECKS.length), n = saved.get(today).length, s = saved.stats(today);
  $('todayline').textContent = n === PICKS ? `Day ${today} is done. You charted ${t.score(saved.get(today))}%.` : `Day ${today}: ${t.name.toLowerCase()}`;
  $('play').textContent = n === PICKS ? 'See your map' : n ? 'Carry on' : joinable ? 'Play anonymously' : 'Play today’s chart'; paintJoin();
  // Today, tomorrow, then the maps already gone by, newest first. Later ones stay a surprise.
  const first = (today - 1) % DECKS.length, n0 = DECKS.length, gone = Array.from({ length: Math.min(today - 1, n0 - 2) }, (_, k) => (first - 1 - k + n0) % n0), list = [first, (first + 1) % n0, ...(allPast ? gone : gone.slice(0, 4))];
  $('older').hidden = allPast || gone.length <= 4;
  $('charts').replaceChildren(...list.map(i => {
    const d = DECKS[i], li = el('li'), ahead = (i - first + n0) % n0, seen = gone.includes(i);
    const words = el('div'); words.append(el('b', d.name), el('span', d.axes));
    li.innerHTML = art(d.icon); li.append(words);
    if (!ahead) li.className = 'now';
    if (!ahead || seen) { const b = el('button', !ahead ? 'Today' : 'Practise', ahead ? 'quiet' : 'go'); b.type = 'button'; b.setAttribute('aria-label', `${b.textContent}: ${d.name}`); b.onclick = () => ahead ? open(i, 0) : open(i, today); li.append(b); }
    else li.append(el('span', 'Tomorrow'));
    return li;
  }));
  const st = $('stats'); st.hidden = !s.played; st.replaceChildren();
  for (const [v, l] of [[s.streak, 'day streak'], [`${s.best}%`, 'best map'], [s.played, s.played === 1 ? 'voyage' : 'voyages']]) { const d = el('div'); d.append(el('dt', v), el('dd', l)); st.append(d); }
  // Names earned so far, worked out again from the saved games.
  const names = new Map(); for (let d = 1; d <= today; d++) { const l = saved.get(d); if (l.length === PICKS) { const k = nameFor(l, deckOf((d - 1) % n0)); names.set(k.name, { k, n: (names.get(k.name)?.n || 0) + 1 }); } }
  $('names').hidden = !names.size; $('names').replaceChildren(...[...names.values()].map(({ k, n }) => { const li = el('li'); li.append(el('i', k.name), ` ${k.means}${n > 1 ? `, ${n} times` : ''}`); return li; }));
}
const playToday = () => open((today - 1) % DECKS.length, today);
/* A first-time player gets the lesson before their one go at today's chart. */
$('play').onclick = () => saved.taught() || saved.get(today).length || saved.stats(today).played ? playToday() : learn();
$('learn').onclick = () => learn();

/* The demo plays the real chart with real numbers, forever. */
async function demo() {
  const host = $('demo'), d = deckOf(0), say = $('demoline'), cast = ['Canis familiaris', 'Felis catus', 'Loxodonta africana', 'Homarus americanus', 'Musca domestica'].map(s => bySci.get(s));
  let seen = false; new IntersectionObserver(([x]) => { seen = x.isIntersecting; }, { threshold: .3 }).observe(host);
  const show = () => new Promise(r => { const t = () => seen && !home.hidden && !document.hidden ? r() : setTimeout(t, 300); t(); });
  if (calm) { new Chart(host, d, true).show(cast); say.textContent = `These five chart ${d.score(cast)}% of the sea`; return; }
  for (;;) {
    const c = new Chart(host, d, true), got = [];
    for (const e of cast) { await show(); await wait(700); got.push(e); say.textContent = `${e.name}, ${d.say(e.a)}`; await c.place(e); }
    await wait(500); say.textContent = `Those five charted ${d.score(got)}% of the sea`; await wait(3200); await show(); c.destroy();
  }
}

/* ---------- moving between screens ---------- */
function open(i, forDay, teach = false) {
  lesson = teach; deck = deckOf(i); day = forDay; practice = !forDay; picks = practice ? [] : saved.get(day).filter(e => deck.has(e)); over = false; run++;
  home.hidden = true; game.hidden = false; scene.pause(true); scrollTo(0, 0);
  const at = teach ? '#learn' : '#play', here = location.hash;
  if (here !== at) history[/^#(play|learn)$/.test(here) ? 'replaceState' : 'pushState'](/^#(play|learn)$/.test(here) ? history.state : { in: 1 }, '', at);
  game.classList.remove('done', 'taught'); game.classList.toggle('lesson', teach); $('choices').replaceChildren(); $('graduate').hidden = true; $('end').hidden = true; $('matches').replaceChildren(); input.value = '';
  $('deckname').textContent = teach ? 'How to play' : deck.name; $('deckaxes').textContent = (teach ? '' : practice ? 'Practice. ' : `Day ${day}. `) + deck.axes;
  input.placeholder = `Name ${deck.naming || `${deck.what === 'animal' ? 'an' : 'a'} ${deck.what}`}`;
  say(picks.length ? 'Welcome back. Your ship is where you left it.' : deck.open || `Name five ${deck.what}s. Your ship sails around them, so the further apart they are, the more you chart.`);
  chart?.destroy(); fit(); chart = new Chart($('stage'), deck); chart.show(picks);
  setScore(deck.score(picks), false); slots();
  if (teach) return coach();
  if (picks.length === PICKS) finish(true); else if (matchMedia('(hover:hover)').matches) input.focus({ preventScroll: true });
}
function close() { run++; chart?.destroy(); chart = null; game.hidden = true; home.hidden = false; paintHome(); scene.pause(false); scrollTo(0, 0); clearInterval(clock); }
$('back').onclick = () => { if (history.state?.in) return history.back(); history.replaceState(null, '', location.pathname + location.search); close(); };
addEventListener('click', ev => { if (!home.hidden && ev.clientX) { game.style.setProperty('--ox', `${ev.clientX}px`); game.style.setProperty('--oy', `${ev.clientY}px`); } }, true);
addEventListener('popstate', () => { if (location.hash === '#play') { if (game.hidden) playToday(); } else if (location.hash === '#learn') { if (game.hidden) learn(); } else if (!game.hidden) close(); });

/* ---------- the lesson ----------
   Five animals on the real sea, two of them chosen by the player. What comes next depends on what they choose.
   It is never saved, and it never shows the rest of the map or names one of the best five. */
let lesson = false;
const LESSON = { dog: 'Canis familiaris', wolf: 'Canis lupus', fly: 'Musca domestica', parrot: 'Psittacus erithacus', mouse: 'Mus musculus', human: 'Homo sapiens' };
function learn() { open(0, 0, true); }
function coach(gain = 0) {
  const has = k => picks.some(e => e.sci === LESSON[k]), n = picks.length;
  const [text, ...next] =
    n === 0 ? ['Every animal has one place on this sea. Drop in a dog to see where it lands.', 'dog'] :
    n === 1 ? ['Heavier animals land further right. Longer-lived ones land higher. Which of these is further from a dog?', 'wolf', 'fly'] :
    n === 2 && has('wolf') ? ['Almost on top of the dog. Animals that are alike waste a turn, so try a fly.', 'fly'] :
    n === 2 ? ['Far out, because it is light and dies young. A third animal closes your route.', 'parrot'] :
    n === 3 ? [`The sea inside your route is your score. Which of these would add more?`, 'mouse', has('parrot') ? 'human' : 'parrot'] :
    [has('mouse') ? 'It landed in or near water you had already charted, so it added little.' : 'It lives a long time for its size, so the route grew.'];
  if (n === 4) { game.classList.add('typing'); say(`${text} The last one is yours: type any animal. A wrong guess is free.`); if (matchMedia('(hover:hover)').matches) input.focus({ preventScroll: true }); }
  else { game.classList.remove('typing'); say(text); }
  chart.measure(n === 1 ? picks[0] : null);
  $('choices').replaceChildren(...next.map(k => { const e = bySci.get(LESSON[k]), b = el('button'); b.type = 'button'; b.innerHTML = art(e.kind); b.append({ dog: 'Dog', wolf: 'Wolf', fly: 'Housefly', parrot: 'Grey parrot', mouse: 'House mouse', human: 'Human' }[k]); b.onclick = () => { $('choices').replaceChildren(); place(e); }; return b; }));
}
function graduate() {
  saved.taught(true); chart.measure(null); game.classList.add('taught'); game.classList.remove('short'); const s = deck.score(picks);
  $('message').textContent = ''; $('gradscore').textContent = `You charted ${s}% of what the best five animals could.${s < 30 ? ' That is a normal start: the far corners belong to creatures few people think of.' : ''}`;
  $('graduate').hidden = false; $('gradplay').textContent = saved.get(today).length === PICKS ? 'See today’s map' : 'Play today’s chart';
}
$('gradplay').onclick = playToday; $('again').onclick = learn;
$('skip').onclick = () => { saved.taught(true); playToday(); };

/* ---------- playing ---------- */
const say = t => { $('message').textContent = t; };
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
let noes = 0;
function refuse(t) { noes++; say(t); game.classList.remove('bad'); void game.offsetWidth; game.classList.add('bad'); if (input.value) input.select(); navigator.vibrate?.([20, 40, 20]); }
async function place(e) {
  if (over || picks.length === PICKS) return;
  $('matches').replaceChildren(); input.value = '';
  if (picks.includes(e)) return refuse(`${e.name} is already on your map.`);
  const me = run, before = hull(picks.map(p => deck.pt(p))), old = deck.score(picks), dud = inside(before, deck.pt(e));
  picks = [...picks, e]; if (!practice) saved.set(day, picks); slots();
  const mark = noes, n = picks.length, now = deck.score(picks), gain = now - old;
  const landed = chart.place(e, gain ? `+${gain}` : '', () => {
    if (me !== run) return;
    if (lesson) { if (n < PICKS) coach(gain); else say(`${e.name}: ${deck.say(e.a)}.`); }
    else if (mark === noes && n === picks.length) say(`${e.name}: ${deck.say(e.a)}. ` + (n === 1 ? 'Now get as far from it as you can.' : n === 2 ? 'One more closes the route.' : dud ? 'You had already charted that water.' : gain >= 25 ? 'A huge stretch of sea.' : gain >= 10 ? 'A good stretch of sea.' : gain ? 'A little more sea.' : 'The route barely moved.'));
    setTimeout(() => me === run && setScore(now), dud || n < 3 ? 0 : 480);
  });
  if (n === PICKS) { over = true; input.blur(); await landed; await wait(500); if (me === run) lesson ? graduate() : finish(false); }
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
  refuse(`“${typed}” isn’t in the records. That guess was free.`);
});
input.addEventListener('input', look);
document.querySelector('.controls').addEventListener('pointerdown', ev => { if (ev.target !== input && document.activeElement === input) ev.preventDefault(); });

/* ---------- the result ---------- */
function describe(e, box = $('picked')) { const d = el('div'); d.append(el('b', e.name), `${deck.say(e.a)}. ${FACT[e.sci] || ''}`); box.innerHTML = art(e.kind, 'going'); box.append(d); return d; }
let clock;
/* How rare each of today's five was, once the counts are in. Nothing shows if the counts can't be reached. */
async function tally() {
  const me = run, box = $('crowd'), mine = [...picks]; box.hidden = true; if (practice || !window.Cloud) return;
  const r = await Cloud.finish(day, mine.map(e => e.sci), deck.score(mine)).catch(() => null); if (!r || me !== run) return;
  const others = r.players - 1, few = r.players < 20; $('crowdline').textContent = others < 1 ? 'You are the first to finish today. Come back later to see how rare your five were.' : `${others.toLocaleString('en')} other ${others === 1 ? 'player has' : 'players have'} finished today. The average map is ${Math.round(r.average)}%.`;
  const rows = mine.map((e, i) => ({ e, n: Math.max(1, r.named[i]) })).sort((a, b) => a.n - b.n);
  $('yours').replaceChildren(...(others < 1 ? [] : rows.map(({ e, n }, i) => {
    const li = el('li'), d = el('div'), pc = n / r.players * 100; li.innerHTML = art(e.kind); d.append(el('b', e.name), n === 1 ? 'Nobody else named it.' : few ? `Named by ${n} of ${r.players} players.` : `Named by ${pc < 1 ? 'under 1' : Math.round(pc)}% of players.`);
    if (n === 1) li.className = 'rare'; li.append(d); return li;
  })));
  box.hidden = false;
}
async function finish(quick) {
  const me = run, s = deck.score(picks); over = true;
  if (!quick) { say(`And here is everyone else: ${deck.list.length.toLocaleString('en')} ${deck.what}s.`); }
  if (quick) { chart.crowd = chart.ideal = 1; game.classList.add('done'); chart.size(); }
  tally();
  await (quick ? chart.reveal.call(Object.assign(chart, { tween: (_, f) => (f(1), Promise.resolve()) })) : chart.reveal()); if (me !== run) return;
  game.classList.add('done'); game.classList.remove('short'); say(''); $('message').textContent = `The dashed line is the best route five ${deck.what}s can make.`;
  $('verdict').textContent = s === 100 ? 'You charted all of it.' : s >= 90 ? 'You charted nearly all of it.' : s >= 70 ? 'You know the strange ones.' : s >= 45 ? 'A good voyage. The odd islands got away.' : s >= 20 ? 'You stayed close to the mainland.' : 'You hardly left harbour.';
  const title = nameFor(picks, deck), five = el('div'); for (const e of picks) { const i = el('i', null, realmOf(e)); i.innerHTML = art(e.kind); five.append(i); }
  $('named').replaceChildren(five, el('b', title.name), el('p', `Latin for “${title.means}”. ${title.why}`));
  const p = $('picked'); p.innerHTML = art(deck.best[0].kind, 'going'); p.append(el('div', `Every speck on those islands is a real ${deck.what}. Tap one to meet it.`));
  $('best').replaceChildren(...deck.best.map((e, i) => { const li = el('li'), d = describe(e, li); li.style.animationDelay = `${i * 80}ms`; if (picks.includes(e)) d.append(el('span', ' You had it.', 'had')); return li; }));
  $('copybox').hidden = true; $('end').hidden = false; picture = null; Promise.all([600, 800].map(n => document.fonts.load(`${n} 40px "Barlow Condensed"`))).catch(() => {}).then(asPicture).then(b => { if (me === run) picture = b; }); clearInterval(clock);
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
  for (let r = 0; r < R; r++) { for (let c = 0; c < C; c++) g += inside(h, [deck.rx[0] + (c + .5) / C * (deck.rx[1] - deck.rx[0]), deck.ry[1] - (r + .5) / R * (deck.ry[1] - deck.ry[0])]) ? '🟦' : '⬛'; g += '\n'; }
  return `${title()}: ${deck.score(picks)}%\n${nameFor(picks, deck).name}\n${deck.short}\n${g.trim()}${link()}`;
}
const shipShape = new Image(); shipShape.src = `data:image/svg+xml,${encodeURIComponent(SHIP.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="200"'))}`;
function asPicture() {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), font = (s, w = 800) => { g.font = `${w} ${s}px "Barlow Condensed","Arial Narrow",sans-serif`; };
  g.fillStyle = '#0a2530'; g.fillRect(0, 0, W, H); const top = 330, box = H - top - 110;
  g.drawImage(openSea(540, box / 2), 0, top, W, box);
  const q = hull(picks.map(e => deck.pt(e))).map(p => [(p[0] - deck.rx[0]) / (deck.rx[1] - deck.rx[0]) * W, top + box - (p[1] - deck.ry[0]) / (deck.ry[1] - deck.ry[0]) * box]);
  g.save(); g.beginPath(); q.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.clip(); g.drawImage(chartMap(deck, 540, box / 2), 0, top, W, box); g.restore(); route(g, q, 2.8);
  if (shipShape.complete && shipShape.naturalWidth) g.drawImage(shipShape, (q[0][0] + q[1][0]) / 2 - 78, (q[0][1] + q[1][1]) / 2 - 118, 156, 130);
  g.fillStyle = PALE; g.textBaseline = 'alphabetic'; font(118); g.fillText('Far Corners', 56, 146); g.fillStyle = '#9dbbbd'; const line = `${practice ? 'Practice' : `Day ${day}`}: ${deck.short}`; let size = 46; do font(size, 600); while (g.measureText(line).width > W - 120 && size-- > 26); g.fillText(line, 60, 284); 
  g.textAlign = 'right'; g.fillStyle = SUN; font(deck.score(picks) === 100 ? 190 : 230); g.fillText(`${deck.score(picks)}%`, W - 52, 205); g.textAlign = 'left'; g.fillStyle = PALE; font(46, 600); g.textAlign = 'right'; g.fillText('How much can you chart?', W - 60, H - 40); g.textAlign = 'left'; g.fillStyle = SUN; g.font = 'italic 600 44px Barlow,sans-serif'; g.fillText(nameFor(picks, deck).name, 60, H - 40);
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
function fit() { if (!vv || game.matches('.done,.taught') || game.hidden) return; game.style.setProperty('--tall', `${vv.height}px`); game.classList.toggle('short', vv.height < 540); if (document.activeElement === input) scrollTo(0, 0); }
vv?.addEventListener('resize', fit);
document.addEventListener('visibilitychange', () => { if (!document.hidden && dayNow() !== today && game.hidden) location.reload(); });
paintHome(); demo();
/* counts: the account code has loaded, perhaps after a finished chart was already open.
   synced: a signed-in player's games arrived from another device. */
window.Game = { join(on) { if (joinable === on) return; joinable = on; paintHome(); }, counts() { if (over && !lesson && !game.hidden) tally(); }, synced() { if (game.hidden) return paintHome(); if (!lesson && !practice && saved.get(day).length > picks.length) playToday(); } };
if (location.hash === '#play') playToday(); else if (location.hash === '#learn') learn();
document.fonts?.ready.then(() => chart?.settle());
}
