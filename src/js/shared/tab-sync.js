// ---------- two tabs open at once ----------
// Each tab keeps the last saved copy it saw. When another tab has saved since, only what changed here since that copy is
// put on top of the other tab's save (a three-way merge), so neither tab wipes the other's progress. Something missing from one side
// but still in the shared copy was deleted there, so deletes and resets carry over without needing any markers.
// o: {K storage key, D the live data, clean(data) checks saved data, busy() true mid-solve, refresh() redraws, before()/after() around taking changes in}
function makeTabSync(o){ const {K, D} = o; let base = null, stale = false;
  const S = JSON.stringify, isObj = v => !!v && typeof v==='object' && !Array.isArray(v), eq = (a, b) => a===b || S(a)===S(b);
  const uniq = (list, f) => { const m = new Map(), n = {}; for (const x of list){ const k = f(x); n[k] = (n[k]||0) + 1; m.set(k + '#' + n[k], x); } return m; };
  // solves and drill times carry their date, so new ones go in date order
  const put = (list, x, ti) => { let i = list.length; if (x[ti]) while (i > 0 && list[i-1][ti] > x[ti]) i--; list.splice(i, 0, x); };
  function mergeList(b, m, t, f, ti){ const B = uniq(b, f), M = uniq(m, f), T = uniq(t, f), out = [];
    for (const [k, x] of T){ if (!M.has(k)){ if (!B.has(k)) out.push(x); continue; }
      const y = M.get(k); if (eq(x, y)) out.push(x); else if (B.has(k)) out.push(eq(y, B.get(k)) ? x : y); else out.push(x, y); }
    for (const [k, y] of M) if (!T.has(k) && !B.has(k)){ if (ti===undefined) out.push(y); else put(out, y, ti); }
    return out; }
  const solveKey = x => x[2] + '|' + x[3];
  function mergeSessions(b, m, t){ const by = l => new Map((l||[]).map(x=>[x.id, x])), B = by(b), M = by(m), T = by(t), out = [];
    for (const id of new Set([...T.keys(), ...M.keys()])){ const x = B.get(id), y = M.get(id), z = T.get(id); let r;
      if (y && z){ r = {}; for (const k of new Set([...Object.keys(z), ...Object.keys(y)])) if (k!=='solves'){ const v = eq(y[k], x && x[k]) ? z[k] : y[k]; if (v!==undefined) r[k] = v; } }
      else r = Object.assign({}, y || z);
      r.solves = mergeList((x&&x.solves)||[], (y&&y.solves)||[], (z&&z.solves)||[], solveKey, 2);
      if (!(y && z) && x && !r.solves.length) continue;   // deleted in one tab, with nothing new in the other
      out.push(r); }
    // a new tab starts with an empty Session 1 of its own: not needed once the other tab has sessions
    return out.filter(r=>r.solves.length || r.name!=='Session 1' || T.has(r.id) || !T.size); }
  const COUNT = new Set(['cstat', 'cards', 'crs', 'act', 'ol', 'rd']), LATEST = new Set(['stamp', 'rev', 'updatedAt', 'sharedT', 'resetAt']);
  function merge(b, m, t, path){ if (eq(m, b)) return t; if (eq(t, b) || eq(m, t)) return m;
    const top = path[0], key = path[path.length-1];
    if (key==='sessions') return mergeSessions(b, m, t);
    if (top==='lrn' && path.length===2) return m===undefined ? t : m;
    if (key==='daily'){ if (!m || !t || S(m.ids)!==S(t.ids)) return m || t; return Object.assign({}, m, {done:[...new Set([...t.done, ...m.done])]}); }
    if ((isObj(m) || m===undefined) && (isObj(t) || t===undefined)){ const out = {}, B = isObj(b) ? b : {}, X = m || {}, Y = t || {};
      for (const k of new Set([...Object.keys(Y), ...Object.keys(X)])){ const v = merge(B[k], X[k], Y[k], path.concat(k)); if (v!==undefined) out[k] = v; }
      return (m && t) || Object.keys(out).length ? out : undefined; }
    if ((Array.isArray(m) || m===undefined) && (Array.isArray(t) || t===undefined)){ if (top==='prefs') return m===undefined ? t : m;
      const r = mergeList(b||[], m||[], t||[], x=>S(x), top==='prac' ? 1 : undefined); return r.length || (m && t) ? r : undefined; }
    if (LATEST.has(top) || LATEST.has(path[1])) return Math.max(m||0, t||0);
    if (COUNT.has(top) && [m, t].every(v=>v===undefined || typeof v==='number')) return Math.max(0, (m||0) + (t||0) - (typeof b==='number' ? b : 0));
    return m===undefined ? t : m; }
  // change the live data in place, so code holding a session or a list keeps the real one
  function assign(d, s){ for (const k of Object.keys(d)) if (!(k in s)) delete d[k];
    for (const [k, v] of Object.entries(s)){ const x = d[k];
      if (isObj(x) && isObj(v)) assign(x, v);
      else if (Array.isArray(x) && Array.isArray(v)){ const old = new Map(x.filter(e=>isObj(e) && typeof e.id==='string').map(e=>[e.id, e])); x.length = 0;
        for (const e of v){ const p = k==='sessions' && old.get(e.id); if (p){ assign(p, e); x.push(p); } else x.push(e); } }
      else d[k] = v; } }
  const read = () => { try { return localStorage.getItem(K); } catch(e){ return null; } };
  // take in what another tab saved; true if there was anything
  function absorb(){ const raw = read(); if (raw===null || raw===base) return false; let t, b; try { t = JSON.parse(raw); } catch(e){ return false; } if (!isObj(t)) return false;
    try { b = base ? JSON.parse(base) : {}; } catch(e){ b = {}; }
    const mine = JSON.parse(S(D)), out = merge(b, mine, o.clean ? o.clean(t) : t, []) || {};
    // each tab stays on the session it has open
    if (mine.cur && (out.sessions||[]).some(x=>x.id===mine.cur)) out.cur = mine.cur;
    if (mine.ev){ out.ev = mine.ev; for (const [k, e] of Object.entries(out.events||{})){ const c = ((mine.events||{})[k]||{}).cur; if (c && (e.sessions||[]).some(x=>x.id===c)) e.cur = c; } }
    assign(D, o.clean ? o.clean(out) : out); base = raw; stale = true; return true; }
  // returns true if another tab's changes came in with this save; throws when storage is full, like localStorage does
  function write(){ const got = absorb(), s = S(D); localStorage.setItem(K, s); base = s; return got; }
  function take(){ if (o.before) o.before(); const got = absorb(); if (got && o.after) o.after(); return got; }
  const typing = () => { const a = document.activeElement; return !!a && a.matches('input:not([type=checkbox]):not([type=radio]), textarea') && !!a.value; };
  // when this tab is in view: catch up and redraw, but never mid-solve or mid-typing (then it waits for the next save or look)
  function pull(){ if (document.visibilityState!=='visible' || o.busy() || typing()) return; take(); if (stale){ stale = false; try { o.refresh(); } catch(e){ console.error(e); } } }
  window.addEventListener('storage', e => { if (e.key===K) pull(); });
  document.addEventListener('visibilitychange', pull); window.addEventListener('focus', pull); window.addEventListener('pageshow', pull);
  return {write, take, start(raw){ base = raw; }, merge:(b, m, t) => merge(b, m, t, [])}; }
