/* Accounts and player counts, on Firebase. The game never waits for this file: saved games live in the browser first,
   and everything here is an extra that stays hidden if Firebase is missing, blocked or offline. */
import settings from './firebase-config.js';
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-', testing = LOCAL && new URLSearchParams(location.search).has('emulator');
const config = testing ? { apiKey: 'demo', projectId: 'demo-far-corners', authDomain: 'demo-far-corners.firebaseapp.com' } : LOCAL ? null : settings; // a local preview never counts as a player
const $ = id => document.getElementById(id), keep = { get(k) { try { return localStorage.getItem(`far-corners-${k}`); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(`far-corners-${k}`) : localStorage.setItem(`far-corners-${k}`, v); } catch {} } };

if (config) {
  let ready;
  /* Loaded only when needed, so the first screen stays light. */
  const load = () => ready ||= (async () => {
    const [app, A, F] = await Promise.all(['app', 'auth', 'firestore-lite'].map(n => import(`${SDK}${n}.js`)));
    const me = app.initializeApp(config), auth = A.getAuth(me), db = F.getFirestore(me);
    if (testing) { A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
    await auth.authStateReady(); return { A, F, auth, db };
  })().catch(e => { ready = null; throw e; });
  const named = u => u && !u.isAnonymous;
  const result = ({ F, db }, day, uid) => F.doc(db, 'results', String(day), 'players', uid);

  /* One result per player per day. The rules refuse a second one, so a refusal just means it is already there. */
  async function send(c, day, picks, score) {
    const uid = c.auth.currentUser.uid; if (keep.get(`sent-${day}`) === uid) return;
    try { await c.F.setDoc(result(c, day, uid), { picks, score, at: c.F.serverTimestamp() }); } catch (e) { if (e.code !== 'permission-denied') throw e; }
    keep.set(`sent-${day}`, uid);
  }
  async function finish(day, picks, score) {
    const c = await load(), { A, F, auth, db } = c; if (!auth.currentUser) await A.signInAnonymously(auth);
    await send(c, day, picks, score); if (named(auth.currentUser)) sync().catch(() => {});
    const all = F.collection(db, 'results', String(day), 'players');
    const [total, ...each] = await Promise.all([F.getAggregate(all, { players: F.count(), average: F.average('score') }), ...picks.map(p => F.getCount(F.query(all, F.where('picks', 'array-contains', p))))]);
    return { ...total.data(), named: each.map(s => s.data().count) };
  }

  /* Both copies are kept: for each day the longer game wins. */
  async function sync() {
    const { F, auth, db } = await load(), u = auth.currentUser; if (!named(u)) return;
    const ref = F.doc(db, 'users', u.uid), far = (await F.getDoc(ref)).data()?.days || {}, days = {}; let up = false, down = false;
    for (let d = 1; d <= today; d++) { const a = saved.raw(d), b = far[d] || []; if (b.length > a.length || (b.length && b.length === a.length && b.join() !== a.join())) { days[d] = b; keep.set(d, JSON.stringify(b)); down = true; } else if (a.length) { days[d] = a; if (a.length > b.length) up = true; } }
    if (up) await F.setDoc(ref, { days, at: F.serverTimestamp() }); if (down) window.Game.synced();
  }
  const today = dayNow();

  /* ---------- the account box on the home page ---------- */
  const tell = t => { $('who').textContent = t; }, sorry = t => { tell(t); $('joinline').textContent = t; };
  function paint(u) {
    const on = named(u); $('signin').hidden = on; $('signout').hidden = $('erase').hidden = !on; $('erase').textContent = 'Delete my account'; $('erase').dataset.sure = '';
    window.Game.join(!on && !keep.get('google')); // while a signed-in player is being recognised, no invitation flashes up
    tell(on ? `Signed in as ${u.email || u.displayName}. Your streak is saved.` : 'Sign in to keep your streak if you change phones. You never need to sign in to play.');
  }
  async function entered(user) {
    keep.set('google', '1'); paint(user); await user.getIdToken(true); await sync(); // a guest who just linked Google may still hold a guest token, which the rules refuse
    const list = saved.get(today); if (list.length === PICKS) await send(await load(), today, list.map(e => e.sci), deckOf((today - 1) % DECKS.length).score(list));
  }
  async function signIn() {
    try {
      const { A, auth } = await load(), google = new A.GoogleAuthProvider(), guest = auth.currentUser; let user;
      try { user = (guest ? await A.linkWithPopup(guest, google) : await A.signInWithPopup(auth, google)).user; }
      catch (e) { const pass = e.code === 'auth/credential-already-in-use' && A.GoogleAuthProvider.credentialFromError(e); if (!pass) throw e; user = (await A.signInWithCredential(auth, pass)).user; }
      await entered(user).catch(() => () => tell('You are signed in, but your games could not be saved just now. They are still on this phone.'));
      return true;
    } catch (e) {
      if (/popup-closed|cancelled-popup/.test(e.code)) return;
      sorry(/popup-blocked/.test(e.code) ? 'Your browser stopped Google’s window from opening. Tap the button again, or open this page in Safari or Chrome.' : /not-supported|disallowed/.test(e.code) ? 'Google can’t open here. Open this page in Safari or Chrome and try again.' : 'That didn’t work. Check your connection and try again.');
    }
  }
  $('signin').onclick = signIn;
  // From the front page, a new player goes straight on to today's map.
  $('join-in').onclick = async () => { const b = $('join-in'); b.disabled = true; try { if (await signIn() && saved.get(today).length < PICKS) $('play').click(); } finally { b.disabled = false; } };
  $('signout').onclick = async () => { const { A, auth } = await load(); await A.signOut(auth); keep.set('google'); paint(null); };
  $('erase').onclick = async () => {
    const b = $('erase'); if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to delete everything'; return; }
    try {
      const c = await load(), { A, F, auth, db } = c, u = auth.currentUser;
      // Google asks for a fresh sign-in before an account can go, so do that before anything is deleted.
      if (Date.now() - new Date(u.metadata.lastSignInTime) > 2e5) await A.reauthenticateWithPopup(u, new A.GoogleAuthProvider());
      const days = Array.from({ length: today }, (_, i) => i + 1).filter(d => saved.raw(d).length === PICKS);
      await Promise.all([F.deleteDoc(F.doc(db, 'users', u.uid)), ...days.map(d => F.deleteDoc(result(c, d, u.uid)))]); await A.deleteUser(u);
      for (let d = 1; d <= today; d++) { keep.set(d); keep.set(`sent-${d}`); } keep.set('google'); paint(null); tell('Your account and saved games are deleted.'); window.Game.synced();
    } catch (e) { b.dataset.sure = ''; b.textContent = 'Delete my account'; if (!/popup-closed|cancelled-popup/.test(e.code)) tell('That didn’t work, so your account may still be here. Try again.'); }
  };

  window.Cloud = { finish }; $('account').hidden = $('privacy').hidden = false; paint(null); window.Game.counts();
  // Safari only opens the Google window straight after a tap, so Firebase is fetched as soon as the page has settled.
  const known = keep.get('google'), wake = () => load().then(c => { const u = c.auth.currentUser; if (!named(u)) keep.set('google'); paint(u); if (named(u)) return sync(); }).catch(() => { if (!known) window.Game.join(false); });
  known ? wake() : document.readyState === 'complete' ? setTimeout(wake, 300) : addEventListener('load', () => setTimeout(wake, 300));
}
