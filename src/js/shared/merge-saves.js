// ---------- merging a backup into this device ----------
// Two saves of one puzzle become one. Nothing here is lost, and merging the same backup again changes nothing, so it's safe both ways:
// phone into computer, then computer into phone, and both have the same progress. There's no shared copy to compare with, so something
// deleted on one device but still on the other comes back, and running totals with no list behind them keep the larger one.
// mine and theirs are whole saves that have been checked already; pz is '2', '3' or 'm' (every other puzzle)
const MergeSaves = (() => {
  const S = JSON.stringify, isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), copy = v => JSON.parse(S(v));
  const has = (o, k) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k), at = (o, k) => has(o, k) ? o[k] : undefined;
  const RANK = {new: 0, learning: 1, learned: 2, mastered: 3}, rank = s => RANK[s] || 0;
  const keys = (a, b) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])];
  // join two maps key by key; f gets two values that are both there
  const maps = (a, b, f) => { const out = {}; for (const k of keys(a, b)){ const x = at(a, k), y = at(b, k); out[k] = x === undefined ? y : y === undefined ? x : f(x, y, k); } return out; };
  // what `from` has that `base` doesn't. The same thing twice in one list counts as two
  function extra(base, from, key){ const n = new Map(); for (const x of base){ const k = key(x); n.set(k, (n.get(k) || 0) + 1); }
    return from.filter(x => { const k = key(x), c = n.get(k) || 0; if (c) n.set(k, c - 1); return !c; }); }
  // lists with no dates: the device that practiced last goes last, since averages use the end of the list
  function undated(mine, theirs, theirsLast, cap){ const last = theirsLast ? theirs : mine, first = theirsLast ? mine : theirs, more = extra(last, first, S);
    const list = [...more, ...last].slice(-cap); return {list, added: Math.max(0, list.length - last.length)}; }
  const dated = (mine, theirs, i, cap) => { const more = extra(mine, theirs, S); return more.length ? [...mine, ...more].sort((a, b) => (a[i] || 0) - (b[i] || 0)).slice(-cap) : mine; };
  const larger = (a, b) => (b.n || 0) > (a.n || 0) ? b : a;
  // One-look: the larger totals, and every kept time
  const looks = (a, b) => { const r = {...larger(a, b)}; for (const [k, i] of [['rounds', 3], ['hon', 3], ['look', 2]]) if (a[k] || b[k]) r[k] = dated(a[k] || [], b[k] || [], i, 100); return r; };

  // ---- solves ----
  const solveKey = x => x[2] ? x[0] + '|' + x[2] + '|' + x[3] : S(x);
  // solves go in date order; ones with no date (some imports) go first
  function add(list, x){ let i = list.length; if (x[2]) while (i > 0 && list[i-1][2] > x[2]) i--; else i = 0; list.splice(i, 0, x); }
  const spare = s => !s.solves.length && s.name === 'Session 1' && !s.comp;   // the empty one everyone starts with
  function sessions(mine, theirs, cap){ const out = copy(mine || []), here = new Map(), ids = new Set((theirs || []).map(s => s.id)), used = new Set();
    for (const s of out) for (const x of s.solves){ const k = solveKey(x); if (!here.has(k)) here.set(k, []); here.get(k).push(x); }
    for (const t of theirs || []){
      // a solve that's already here, in any session, isn't added again. A +2 or DNF given on either device stays
      const more = t.solves.filter(x => { const l = here.get(solveKey(x)); if (!l || !l.length) return true; const y = l.shift(); if (x[1] && !y[1]) y[1] = x[1]; return false; });
      // the same session, or one with the same name and kind (each device starts with its own Session 1)
      let to = out.find(s => s.id === t.id);
      if (!to){ if (!more.length && (t.solves.length || spare(t))) continue;
        to = out.find(s => !ids.has(s.id) && !used.has(s.id) && s.name === t.name && !!s.comp === !!t.comp && S(s.rl || 0) === S(t.rl || 0) && s.solves.length + more.length <= cap); }
      if (to){ used.add(to.id); for (const x of more) add(to.solves, copy(x)); }
      else { const s = copy(t); s.solves = copy(more); out.push(s); } }
    return out.some(s => !spare(s)) && theirs && theirs.length ? out.filter(s => !spare(s) || (mine || []).length > 1) : out; }
  const curOf = (list, a, b) => (list.find(s => s.id === a) || list.find(s => s.id === b) || list[list.length-1] || {id: null}).id;

  // sets that are off until you turn them on: on here too if they're on there, or their progress would be hidden
  const SWITCH = {2: ['tcll', 'leg'], 3: ['zbll', 'coll', 'wv', 'sv', 'zbls', 'af2l', 'eolr', 'zzC', 'zzD', 'zzCT'], m: ['blind']};
  const READ = /^(gLetters|gStart.*|gStep.*|g[a-z0-9]+_.*)$/;   // guides you've read
  function prefs(pz, a, b){ const out = copy(a || {}); b = b || {};
    for (const k of Object.keys(b)) if (b[k] === true && (SWITCH[pz].includes(k) || (pz === 'm' && k.startsWith('x_')))) out[k] = true; else if (READ.test(k) && !has(out, k)) out[k] = b[k];
    if (isObj(b.goals)) out.goals = {...b.goals, ...(out.goals || {})};
    return out; }

  const dates = o => isObj(o) ? Object.fromEntries(Object.entries(o).filter(([, r]) => Array.isArray(r) && r.slice(0, 2).every(x => typeof x === 'number' && isFinite(x)) && r.length > 0)) : {};
  function merge(pz, mine, theirs, o){ const m = mine.lrn === undefined ? mine : {...mine, lrn: dates(mine.lrn)}, t = theirs.lrn === undefined ? theirs : {...theirs, lrn: dates(theirs.lrn)}, more = pz === 'm', out = copy(m), cap = o.cap;
    const f = (k, fn) => { if (isObj(m[k]) || isObj(t[k])) out[k] = copy(maps(m[k], t[k], fn)); };
    // when a case was last practiced, and whose practice of it is newer
    const when = (d, id) => Math.max((more ? 0 : (at(d.cstat, id) || {}).t || 0) * 1000, at(d.rev, id) || 0), tries = (d, id) => (at(d.cstat, id) || {}).n || 0;
    const newer = id => { const a = when(m, id), b = when(t, id); return b !== a ? b > a : tries(t, id) > tries(m, id); };
    // learned cases: the further-along status, with the dates that go with it
    out.status = {}; for (const id of keys(m.status, t.status)){ const a = at(m.status, id), b = at(t.status, id); out.status[id] = rank(b) > rank(a) ? b : a || b; }
    f('lrn', (a, b) => a[0] <= b[0] ? [a[0], a[1] && b[1] ? Math.min(a[1], b[1]) : a[1] || b[1] || 0, ...a.slice(2)] : [b[0], a[1] && b[1] ? Math.min(a[1], b[1]) : a[1] || b[1] || 0, ...b.slice(2)]);
    f('stamp', (a, b, k) => { if (!k.startsWith('status:')) return Math.max(a, b); const id = k.slice(7); return rank(at(t.status, id)) > rank(at(m.status, id)) ? b : a; });
    f('rev', (a, b) => Math.max(a, b)); f('act', (a, b) => Math.max(a, b));
    // drill times and how many tries there were
    const added = {}; f('times', (a, b, id) => { const r = undated(a, b, newer(id), 50); added[id] = r.added; return r.list; });
    f('algt', (a, b, id) => maps(a, b, (x, y) => undated(x, y, newer(id), more ? 50 : 30).list));
    f('recog', (a, b, id) => undated(a, b, newer(id), 20).list); f('srec', (a, b, id) => undated(a, b, newer(id), 30).list);
    f('cstat', (a, b, id) => { const last = newer(id) ? b : a, first = last === a ? b : a, r = {...last}, ok = x => (x.n || 0) - (x.d || 0);
      for (const k of ['n', 'd']) if (a[k] === undefined && b[k] === undefined) delete r[k];
      if (a.n !== undefined || b.n !== undefined){ r.d = Math.max(a.d || 0, b.d || 0); r.n = Math.max(ok(last) + (added[id] || 0), ok(first)) + r.d; if (!r.d && a.d === undefined && b.d === undefined) delete r.d; }
      // the other puzzles keep flashcard counts here too
      if (more){ const cl = (b.t || 0) > (a.t || 0) ? b : a; for (const k of ['s', 't', 'x', 'cl']) if (cl[k] !== undefined) r[k] = cl[k]; else delete r[k];
        for (const k of ['g', 'm', 'pn', 'pc']) if (a[k] !== undefined || b[k] !== undefined) r[k] = Math.max(a[k] || 0, b[k] || 0);
        for (const k of ['l', 'sx']) if (r[k] === undefined && first[k] !== undefined) r[k] = first[k]; }
      return r; });
    f('cards', (a, b) => ({...((b.t || 0) > (a.t || 0) ? b : a), h: Math.max(a.h || 0, b.h || 0), m: Math.max(a.m || 0, b.m || 0)}));
    f('prac', (a, b) => dated(a, b, 1, more ? 500 : 200)); f('atk', (a, b) => dated(a, b, 2, 50)); f('crs', larger);
    // One-look and Pick the case totals
    if (more) f('ol', looks); else for (const k of ['ol', 'rd']) if (isObj(m[k]) && isObj(t[k])) out[k] = copy((k === 'ol' ? looks : larger)(m[k], t[k])); else if (isObj(t[k])) out[k] = copy(t[k]);
    // your algs: this device's pick for a case stays, and the other one's joins your own algs for it
    for (const id of keys(m.custom, m.pick)) if (more && at(m.pick, id) !== undefined && at(m.custom, id) === undefined && at(t.custom, id) !== undefined) (added.own = added.own || {})[id] = at(t.custom, id);
    f('also', (a, b) => [...new Set([...a, ...b])].slice(0, 6)); f('own', (a, b) => [...new Set([...a, ...b])].slice(0, o.own));
    const keepOwn = (id, a) => { out.own = out.own || {}; const l = at(out.own, id) || []; if (!l.includes(a) && l.length < o.own) out.own[id] = [...l, a]; };
    f('custom', (a, b, id) => { if (a !== b) keepOwn(id, b); return a; });
    if (more){ f('pick', a => a); for (const [id, a] of Object.entries(added.own || {})){ delete out.custom[id]; keepOwn(id, a); }
      for (const id of Object.keys(m.custom || {})) if (at(m.pick, id) === undefined && at(t.pick, id) !== undefined && at(t.custom, id) !== undefined){ out.custom[id] = t.custom[id]; if (m.custom[id] !== t.custom[id]) keepOwn(id, m.custom[id]); } }
    f('notes', (a, b) => a === b || a.includes(b) ? a : b.includes(a) ? b : a + '\n' + b);
    // today's review, when both devices have the same one
    if (m.daily && t.daily && m.daily.date === t.daily.date && S(m.daily.ids) === S(t.daily.ids)) out.daily.done = [...new Set([...(m.daily.done || []), ...(t.daily.done || [])])];
    if (more){ out.events = copy(m.events || {}); for (const [ev, e] of Object.entries(t.events || {})){ const a = at(m.events, ev), l = sessions(a && a.sessions, e.sessions, cap); if (l.length) out.events[ev] = {...(a || {}), sessions: l, cur: curOf(l, a && a.cur, e.cur)}; } }
    else { f('rp', a => a); const l = sessions(m.sessions, t.sessions, cap); if (l.length){ out.sessions = l; out.cur = curOf(l, m.cur, t.cur); }
      if (out.rp){ const live = Object.keys(out.rp).sort((a, b) => +a.split('_')[0] - +b.split('_')[0]); for (const k of live.slice(0, Math.max(0, live.length - 100))) delete out.rp[k]; } }
    out.prefs = prefs(pz, m.prefs, t.prefs);
    return out; }

  // the same save, whatever order its fields are in and whenever they were saved
  const flat = v => Array.isArray(v) ? v.map(flat) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, flat(v[k])])) : v;
  const same = (a, b) => { const g = d => { const {updatedAt, stamp, ...r} = d; return S(flat(r)); }; return g(a) === g(b); };
  return {merge, same}; })();
