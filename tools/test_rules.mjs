/* Checks firestore.rules against the local emulators. Run:
   firebase emulators:exec --project demo-far-corners "node tools/test_rules.mjs"
   Or against the real project, before launch: node tools/test_rules.mjs PROJECT_ID WEB_API_KEY
   There it uses guests only, and removes what it wrote. */
const [, , real, KEY = 'x'] = process.argv, P = real || 'demo-far-corners', DB = `${real ? 'https://firestore.googleapis.com' : 'http://127.0.0.1:8080'}/v1/projects/${P}/databases/(default)/documents`, AU = `${real ? 'https://' : 'http://127.0.0.1:9099/'}identitytoolkit.googleapis.com/v1/accounts`;
const post = (u, b, h = {}) => fetch(u, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) });
const guest = async () => { const r = await (await post(`${AU}:signUp?key=${KEY}`, { returnSecureToken: true })).json(); return { uid: r.localId, t: r.idToken }; };
const google = async n => { const r = await (await post(`${AU}:signInWithIdp?key=${KEY}`, { postBody: `id_token=${encodeURIComponent(JSON.stringify({ sub: n, email: `${n}@example.com`, email_verified: true }))}&providerId=google.com`, requestUri: 'http://localhost', returnSecureToken: true })).json(); return { uid: r.localId, t: r.idToken }; };
const val = v => Array.isArray(v) ? { arrayValue: { values: v.map(val) } } : typeof v === 'string' ? { stringValue: v } : Number.isInteger(v) ? { integerValue: v } : typeof v === 'number' ? { doubleValue: v } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
const write = async (u, path, data, at = true) => (await post(`${DB}:commit`, { writes: [{ update: { name: `projects/${P}/databases/(default)/documents/${path}`, fields: val(data).mapValue.fields }, ...(at && { updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }) }] }, u && { authorization: `Bearer ${u.t}` })).status;
const read = async (u, path) => (await fetch(`${DB}/${path}`, { headers: u ? { authorization: `Bearer ${u.t}` } : {} })).status;
const del = async (u, path) => (await fetch(`${DB}/${path}`, { method: 'DELETE', headers: { authorization: `Bearer ${u.t}` } })).status;
let bad = 0; const is = (what, got, ok) => { const pass = ok ? got === 200 : got === 403; if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', what, pass ? '' : got); };
// The rules only accept the chart that is on now; before launch day there is none, so this needs the real date.
const day = Math.max(1, Math.floor((Date.now() - Date.UTC(2026, 11, 29)) / 864e5) + 1), good = { picks: ['a', 'b', 'c', 'd', 'e'], score: 50 };
const [a, b, g, h] = [await guest(), await guest(), real ? await guest() : await google('one'), real ? await guest() : await google('two')], at = (u, d = day) => `results/${d}/players/${u.uid}`;
is('count before finishing is refused', await read(a, `results/${day}/players`), false);
is('signed out cannot write', await write(null, at(a), good), false);
is('cannot write for someone else', await write(a, at(b), good), false);
is('six animals', await write(a, at(a), { ...good, picks: [...good.picks, 'f'] }), false);
is('same animal twice', await write(a, at(a), { ...good, picks: ['a', 'a', 'c', 'd', 'e'] }), false);
is('score over 100', await write(a, at(a), { ...good, score: 101 }), false);
is('score with a decimal', await write(a, at(a), { ...good, score: 50.5 }), false);
is('extra field', await write(a, at(a), { ...good, name: 'x' }), false);
is('no server time', await write(a, at(a), good, false), false);
is('future day', await write(a, at(a, day + 3), good), false);
is('odd day name', await write(a, at(a, 'x'), good), false);
is('good result', await write(a, at(a), good), true);
is('second result', await write(a, at(a), { ...good, score: 99 }), false);
is('count after finishing', await read(a, `results/${day}/players`), true);
is('player who has not finished still cannot count', await read(b, `results/${day}/players`), false);
is('guest cannot save games', await write(a, `users/${a.uid}`, { days: { 1: ['a'] } }), false);
if (!real) is('Google player saves games', await write(g, `users/${g.uid}`, { days: { 1: ['a'] } }), true);
if (!real) is('and reads them', await read(g, `users/${g.uid}`), true);
is('others cannot read them', await read(h, `users/${g.uid}`), false);
is('others cannot overwrite them', await write(h, `users/${g.uid}`, { days: {} }), false);
is('nobody can list users', await read(g, 'users'), false);
is('others cannot delete a result', await del(b, at(a)), false);
is('own result can be deleted', await del(a, at(a)), true);
is('own games can be deleted', await del(g, `users/${g.uid}`), true);
is('unknown collection', await write(g, 'other/x', good), false);
if (real) for (const u of [a, b, g, h]) await post(`${AU}:delete?key=${KEY}`, { idToken: u.t });
console.log(bad ? `${bad} failed` : 'All passed'); process.exit(bad ? 1 : 0);
