// Reset data, at the bottom of every puzzle's Settings: pick the puzzles, pick what to erase, see what that is, then tap twice.
// What's erased is kept on this device for 7 days under Recently erased, so it can be put back (Undo right after does the same).
const Eraser = (() => {
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), S = JSON.stringify, copy = o => JSON.parse(S(o));
  const len = o => Object.keys(o || {}).length, sum = (o, f) => Object.values(o || {}).reduce((n, x) => n + f(x), 0);
  // which saved fields belong to which choice. Settings are handled on their own, below
  const FIELDS = {solves: ['sessions', 'cur', 'rp'], learned: ['status', 'lrn', 'rev'], drills: ['times', 'atimes', 'algt', 'cstat', 'prac', 'atk', 'srec', 'crs', 'recent', 'daily'], cards: ['cards', 'recog', 'rd', 'ol'], algs: ['custom', 'also', 'own', 'pick', 'notes']};
  const CATS = ['solves', 'learned', 'drills', 'cards', 'algs', 'settings'], DATA = CATS.slice(0, 5);
  // the other puzzles keep flashcard and drill counts of a case together: these are the flashcard ones
  const CARD_C = ['g', 'm', 's', 't', 'x', 'pn', 'pc', 'cl'];
  // every puzzle you can pick. app: which save it's in. Relays are one choice; Clock, blind and relays only have solves
  function puzzles(){ const l = [{id: '2', name: '2x2', app: '2', full: true}, {id: '3', name: '3x3', app: '3', full: true}], ev = CubeLab.events();
    // blind shows while it's on in Settings, or when it has solves
    const has = e => (((CubeLab.dataOf('m').events || {})[e.id] || {}).sessions || []).some(s => s.solves.length);
    for (const e of ev) if (e.kind !== 'relay' && (e.kind !== 'blind' || CubeLab.blindOn() || has(e))) l.push({id: e.id, name: e.name, app: 'm', full: e.kind === 'full', evs: [e.id]});
    l.push({id: 'relays', name: 'Relays', app: 'm', full: false, evs: ev.filter(e => e.kind === 'relay').map(e => e.id)}); return l; }
  const mine = (evs, k) => evs.some(e => k.startsWith(e + '-'));

  // settings: this puzzle's own ones, and with all: the shared ones too. Guides you've read, dates and one-time fixes aren't settings
  const KEEP = /^(goals|sharedT|resetAt|oneAvg|innerR|fto|gLetters|gStart.*|gStep.*|g[a-z0-9]+_.*|dly_.*)$/;
  function takeSettings(d, app, list, all, allM){ const p = d.prefs || (d.prefs = {}), was = {}, X = CubeLab.extras(), shared = new Set(CubeLab.SHARED);
    const drop = k => { was[k] = p[k]; delete p[k]; };
    for (const k of Object.keys(p)){ if (KEEP.test(k)) continue;
      if (shared.has(k)){ if (all) drop(k); continue; }
      if (app !== 'm'){ drop(k); continue; }
      const x = /^(?:noX|x)_(.+)$/.exec(k), ev = x ? Object.keys(X).find(e => X[e].includes(x[1])) : (/_([a-z0-9]+)$/.exec(k) || [])[1];
      if (x || (ev && CubeLab.events().some(e => e.id === ev))){ if (list.some(q => q.evs && q.evs.includes(ev))){ drop(k); if (k.startsWith('x_') && was[k] === true) p[k] = false; } }   // off, not missing: a missing one turns itself on when it has progress
      else if (allM) drop(k); }
    if (all){ p.parts = false; const t = p.sharedT = p.sharedT || {}; for (const k of shared) if (k !== 'gLetters') t[k] = Date.now(); }
    return was; }

  // take the picked things out of one save. d is changed; returns what came out, in the same shape
  function take(d, app, list, cats, o){ const out = {}, has = c => cats.includes(c);
    if (app === 'm'){ const evs = list.flatMap(p => p.evs), full = list.filter(p => p.full).flatMap(p => p.evs);
      if (has('solves')){ for (const e of evs) if (d.events && d.events[e]){ (out.events = out.events || {})[e] = d.events[e]; delete d.events[e]; }
        for (const k of Object.keys((d.prefs || {}).goals || {})) if (evs.includes(k.split(':')[0])){ ((out.prefs = out.prefs || {}).goals = out.prefs.goals || {})[k] = d.prefs.goals[k]; delete d.prefs.goals[k]; } }
      for (const c of DATA) if (c !== 'solves' && has(c)) for (const f of FIELDS[c]){ const src = d[f]; if (!isObj(src) || f === 'cstat') continue;
        for (const k of Object.keys(src)) if (f === 'ol' ? full.includes(k) : mine(full, k)){ (out[f] = out[f] || {})[k] = src[k]; delete src[k]; } }
      if (has('drills') || has('cards')) for (const k of Object.keys(d.cstat || {})) if (mine(full, k)) for (const a of Object.keys(d.cstat[k])) if (has(CARD_C.includes(a) ? 'cards' : 'drills')){
        ((out.cstat = out.cstat || {})[k] = out.cstat[k] || {})[a] = d.cstat[k][a]; delete d.cstat[k][a]; if (!len(d.cstat[k])) delete d.cstat[k]; }
      if (has('drills')) for (const e of full) if (d.prefs && d.prefs['dly_' + e]) delete d.prefs['dly_' + e];
      if (o.allM && DATA.every(has) && len(d.act)){ out.act = d.act; d.act = {}; } }
    else { for (const c of DATA) if (has(c)) for (const f of FIELDS[c]) if (d[f] !== undefined && d[f] !== null){ if (!(typeof d[f] === 'object' && !len(d[f]))) out[f] = d[f]; delete d[f]; }
      if (has('solves') && d.prefs && d.prefs.goals){ (out.prefs = out.prefs || {}).goals = d.prefs.goals; delete d.prefs.goals; }
      if (DATA.every(has) && len(d.act)){ out.act = d.act; delete d.act; } }
    if (has('learned')) (d.prefs = d.prefs || {}).resetAt = Date.now();   // a linked case on another puzzle won't bring a status back
    if (has('settings')){ const w = takeSettings(d, app, list, o.all, o.allM); if (len(w)) out.settings = w; }
    return out; }

  // put a taken part back under whatever has been saved since. What you've done since wins where only one can stay
  const RANK = {new: 0, learning: 1, learned: 2, mastered: 3}, COUNT = ['cstat', 'cards', 'crs', 'act', 'ol', 'rd'];
  const starts = (a, b) => a.length >= b.length && S(a.slice(0, b.length)) === S(b);
  function join(now, old, path){ if (now === undefined || now === null) return old; if (old === undefined || old === null) return now; const top = path[0], one = path.length === 2;
    if (one && top === 'status') return (RANK[old] || 0) > (RANK[now] || 0) ? old : now;
    if (one && top === 'lrn') return now[0] <= old[0] ? now : [old[0], Math.max(old[1] || 0, now[1] || 0), ...old.slice(2)];
    if (top === 'notes' && typeof now === 'string') return now === old || now.includes(old) ? now : old + '\n' + now;
    if (one && top === 'rev') return Math.max(now, old);
    if (path[path.length - 1] === 'sessions') return sessions(now, old);
    if (Array.isArray(now) && Array.isArray(old)){ if (top === 'also' || top === 'own') return [...new Set([...now, ...old])]; if (top === 'recent') return now.concat(old); if (starts(now, old)) return now;
      const dated = top === 'prac' || top === 'atk'; if (!dated) return old.concat(now); const got = new Set(old.map(x => S(x))); return old.concat(now.filter(x => !got.has(S(x)))); }
    if (isObj(now) && isObj(old)){ if (top === 'daily') return now; const out = {...old}; for (const k of Object.keys(now)) out[k] = join(now[k], old[k], path.concat(k)); return out; }
    if (typeof now === 'number' && typeof old === 'number' && COUNT.includes(top) && !['t', 's', 'x', 'sx'].includes(path[path.length - 1])) return now + old;
    return now; }
  const solveKey = x => x[0] + '|' + x[2] + '|' + x[3];
  function sessions(now, old){ const by = new Map(now.map(s => [s.id, s])), out = [];
    for (const s of old){ const n = by.get(s.id); by.delete(s.id); if (!n){ out.push(s); continue; }
      const got = new Set(s.solves.map(solveKey)); out.push({...s, ...n, solves: s.solves.concat(n.solves.filter(x => !got.has(solveKey(x)))).sort((a, b) => a[2] - b[2])}); }
    // the empty Session 1 a reset leaves behind isn't needed any more
    return out.concat([...by.values()].filter(s => s.solves.length || s.name !== 'Session 1' || s.comp)); }
  function putBack(d, part){ const {settings, prefs, ...rest} = part;
    for (const k of Object.keys(rest)) d[k] = join(d[k], rest[k], [k]);
    if (rest.sessions && !d.sessions.some(s => s.id === d.cur)) d.cur = rest.cur || d.sessions[d.sessions.length - 1].id;
    for (const e of Object.values(d.events || {})) if (e.sessions && !e.sessions.some(s => s.id === e.cur) && e.sessions.length) e.cur = e.sessions[e.sessions.length - 1].id;
    d.prefs = d.prefs || {}; if (prefs && prefs.goals) d.prefs.goals = {...prefs.goals, ...(d.prefs.goals || {})};
    if (settings){ Object.assign(d.prefs, settings); const t = d.prefs.sharedT = d.prefs.sharedT || {}; for (const k of CubeLab.SHARED) if (k in settings) t[k] = Date.now(); }
    return d; }

  // how much there is of each choice
  function count(d, app, list){ const o = {all: false, allM: false}, c = copy(d), one = k => take(c, app, list, [k], o), T = {};
    const so = one('solves'), ss = app === 'm' ? Object.values(so.events || {}).flatMap(e => e.sessions || []) : so.sessions || []; T.solves = ss.reduce((n, s) => n + s.solves.length, 0); T.sess = ss.filter(s => s.solves.length).length; T.extraSess = ss.length > 1 || !!(so.prefs && so.prefs.goals);
    const L = one('learned'); T.learned = Object.values(L.status || {}).filter(x => x === 'learned' || x === 'mastered').length; T.learning = Object.values(L.status || {}).filter(x => x === 'learning').length; T.dates = len(L.rev);
    const dr = one('drills'); T.drills = sum(dr.times, a => a.length) + sum(dr.prac, a => a.length) + sum(dr.atk, a => a.length); T.otherDrill = len(dr.cstat) + len(dr.crs) + len(dr.srec);
    const cd = one('cards'); T.cards = app === 'm' ? sum(cd.cstat, x => (x.g || 0) + (x.m || 0)) : sum(cd.cards, x => (x.h || 0) + (x.m || 0)) + ((cd.rd || {}).n || 0); T.looks = app === 'm' ? sum(cd.ol, x => x.n || 0) : (cd.ol || {}).n || 0; T.otherCard = sum(cd.recog, a => a.length);
    const al = one('algs'); T.algs = [...new Set(['custom', 'also', 'own', 'pick'].flatMap(f => Object.keys(al[f] || {})))].reduce((n, id) => { const l = new Set([...((al.own || {})[id] || []), ...((al.also || {})[id] || []), ...((al.custom || {})[id] ? [al.custom[id]] : [])]); return n + Math.max(1, l.size); }, 0); T.notes = len(al.notes); return T; }
  function tally(list){ const t = {}; for (const [app, l] of byApp(list)){ const c = count(CubeLab.dataOf(app), app, l); for (const k of Object.keys(c)) t[k] = (t[k] || 0) + +c[k]; } return t; }
  const byApp = list => { const m = new Map(); for (const p of list) m.set(p.app, (m.get(p.app) || []).concat(p)); return m; };
  const n = (k, one, many) => k ? k.toLocaleString() + ' ' + (k === 1 ? one : many || one + 's') : '';
  const and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const WORDS = {solves: t => [n(t.solves, 'solve')], learned: t => [n(t.learned, 'learned case'), n(t.learning, 'case in progress', 'cases in progress')], drills: t => [n(t.drills, 'drill time')], cards: t => [n(t.cards, 'flashcard answer'), n(t.looks, 'One-look round')], algs: t => [n(t.algs, 'alg choice'), n(t.notes, 'note')], settings: () => ['settings']};
  const words = (cats, t) => cats.flatMap(c => WORDS[c](t)).filter(Boolean);
  const any = {solves: t => t.solves + t.extraSess, learned: t => t.learned + t.learning + t.dates, drills: t => t.drills + t.otherDrill, cards: t => t.cards + t.looks + t.otherCard, algs: t => t.algs + t.notes, settings: () => 1};
  const nameList = l => l.length === puzzles().length ? 'every puzzle' : l.length > 4 ? l.slice(0, 3).map(p => p.name).join(', ') + ` and ${l.length - 3} more` : and(l.map(p => p.name));

  // ---- Recently erased: kept for 7 days on this device, outside backups ----
  const K = 'cube-lab-erased-v1', DAYS = 7;
  const readBin = () => { try { const l = JSON.parse(localStorage.getItem(K)); return Array.isArray(l) ? l.filter(e => isObj(e) && typeof e.id === 'string' && typeof e.at === 'number' && typeof e.z === 'string' && typeof e.what === 'string' && typeof e.from === 'string') : []; } catch (e) { return []; } };
  const writeBin = l => { if (l.length) localStorage.setItem(K, S(l)); else localStorage.removeItem(K); };
  const bin = () => { const l = readBin(), live = l.filter(e => Date.now() - e.at < DAYS * 864e5); if (live.length !== l.length) try { writeBin(live); } catch (e) {} return live; };
  bin();

  // erase the picks. keep false: don't keep a copy (only when there's no room for one). Gives back the entry, or null when a copy didn't fit
  async function erase(list, cats, keep){ const all = list.length === puzzles().length, o = {all, allM: puzzles().filter(p => p.app === 'm').every(p => list.some(q => q.id === p.id))}, apps = byApp(list);
    if (all && cats.includes('settings')) for (const a of ['2', '3', 'm']) if (!apps.has(a)) apps.set(a, []);
    const cut = () => { const parts = {}, rest = {}; for (const [app, l] of apps){ const d = CubeLab.dataOf(app); parts[app] = take(d, app, l, cats, o); rest[app] = d; } return {parts, rest}; };
    const t = tally(list), entry = {id: 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), from: nameList(list), what: and(words(cats, t)) || 'practice history'};
    let c = cut(), sig = S(c.parts); entry.z = await CubeLab.pack({parts: c.parts});
    c = cut(); if (S(c.parts) !== sig) entry.z = 'J' + S({parts: c.parts});   // something was saved in that moment
    if (keep !== false) try { writeBin([entry, ...bin()]); } catch (e) { return null; }
    CubeLab.setData(c.rest); if (cats.includes('settings')) looks(); return entry; }
  // a theme or animation setting that changed shows right away
  function looks(){ CubeLab.syncShared(); CubeLab.applyTheme(); CubeLab.applyAnim(); }
  // put an erased entry back. It leaves the list first, so two tabs can't both do it. If that fails, it stays in the list
  async function restore(e){ const {parts} = await CubeLab.unpack(e.z), l = bin(), kept = l.some(x => x.id === e.id); if (!kept && !e.loose) return false;
    if (kept) writeBin(l.filter(x => x.id !== e.id));
    try { const out = {}; let set = false; for (const [app, part] of Object.entries(parts)){ out[app] = putBack(CubeLab.dataOf(app), part); set = set || !!part.settings; } CubeLab.setData(out); if (set) looks(); return true; }
    catch (err){ if (kept) writeBin(l); throw err; } }
  const forget = id => { try { writeBin(bin().filter(x => x.id !== id)); } catch (e) {} };
  return {puzzles, CATS, tally, any, words, and, nameList, erase, restore, forget, bin, DAYS, take, putBack}; })();

(() => {
  const TITLE = {solves: 'Solves', learned: 'Learned cases', drills: 'Drill times', cards: 'Flashcards and One-look', algs: 'Your algs and notes', settings: 'Settings'};
  let all = Eraser.puzzles();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  for (const [pz, root] of [['2', 'app2'], ['3', 'app3'], ['m', 'appM']]){
    const d = document.createElement('details'); d.className = 'sdrop rsBox'; let picks = new Set(), cats = new Set(), armed = false, busy = false, noRoom = false, delArm = null;
    d.innerHTML = `<summary>Reset data</summary>
      <p class="lede" style="font-size:13.5px">Erases what you pick on this device only, so any other device keeps its own.</p>
      <h3>1. Pick puzzles</h3>
      <div class="chips rsPick" role="group" aria-label="Puzzles to reset"></div>
      <h3>2. Pick what to erase</h3>
      <div class="rsCats"></div>
      <h3>3. Check and erase</h3>
      <p class="stats rsWhat" aria-live="polite"></p>
      <div class="row"><button type="button" class="btn alt bkFile">Save backup file</button><button type="button" class="btn rsGo"></button></div>
      <p class="msg bkSendMsg" aria-live="polite"></p><p class="msg rsMsg" aria-live="polite"></p>
      <div class="rsBin"></div>`;
    const $ = q => d.querySelector(q), go = $('.rsGo'), msg = $('.rsMsg'), list = () => all.filter(p => picks.has(p.id));
    const say = (t, c) => { msg.className = 'msg rsMsg' + (c ? ' ' + c : ''); msg.textContent = t; };
    const chosen = t => Eraser.CATS.filter(c => cats.has(c) && Eraser.any[c](t));
    function draw(keepMsg){ armed = noRoom = false; all = Eraser.puzzles(); const l = list(), t = Eraser.tally(l), full = l.some(p => p.full), every = l.length === all.length, c = l.length ? chosen(t) : [], w = Eraser.words(c, t);
      $('.rsPick').innerHTML = all.map(p => `<button type="button" class="chip" data-rs="${p.id}" aria-pressed="${picks.has(p.id)}">${esc(p.name)}</button>`).join('') + `<button type="button" class="chip" data-rs="*" aria-pressed="${every}">Every puzzle</button>`;
      const own = l.length === 1 ? l[0].name : 'these puzzles';
      const sub = {solves: t.solves ? Eraser.words(['solves'], t)[0] + (t.sess > 1 ? ` in ${t.sess} sessions` : '') : '', settings: `${every ? 'Every setting goes back to how it started.' : `Extra sets, method, color neutral and view choices for ${own}, where there are any. Practice and Appearance are shared, so they only reset with every puzzle picked.`}`};
      $('.rsCats').innerHTML = Eraser.CATS.map(k => { const has = l.length > 0 && Eraser.any[k](t) && (k !== 'settings' || full), s = k in sub && sub[k] || Eraser.and(Eraser.words([k], t)); return `<div class="srow"><label class="check${has ? '' : ' off'}"><input type="checkbox" data-rc="${k}"${has && cats.has(k) ? ' checked' : ''}${has ? '' : ' disabled'}> ${TITLE[k]}</label><span class="stats">${!l.length ? 'Pick a puzzle first.' : !has ? 'Nothing saved.' : esc(s || 'Practice history.')}</span></div>`; }).join('');
      if (!full) cats.has('settings') && c.includes('settings') && c.splice(c.indexOf('settings'), 1);
      $('.rsWhat').textContent = !l.length ? 'Pick at least one puzzle.' : !c.length ? `Nothing picked to erase from ${Eraser.nameList(l)}.` : `This erases ${Eraser.and(Eraser.words(c, t)) || 'your practice history'} from ${Eraser.nameList(l)}.${c.includes('solves') && t.solves ? ' Your sessions go too.' : ''}${picks.has('3') && c.some(x => x !== 'settings') ? ' For the 3x3, that covers CFOP, Roux, ZZ and the extra sets.' : ''}`;
      go.textContent = 'Erase'; go.className = 'btn alt rsGo'; go.disabled = !c.length || busy; if (!keepMsg) say(''); drawBin(); }
    function drawBin(){ const l = Eraser.bin(), el = $('.rsBin'); el.innerHTML = !l.length ? '' : `<h3>Recently erased</h3><p class="stats">Kept on this device for ${Eraser.DAYS} days. Not part of backups.</p>` + l.map(e => { const left = Math.max(1, Math.ceil(Eraser.DAYS - (Date.now() - e.at) / 864e5)), day = new Date(e.at).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
        return `<div class="rsItem"><span><b>${esc(e.from[0].toUpperCase() + e.from.slice(1))}</b><span class="stats">${esc(e.what[0].toUpperCase() + e.what.slice(1))}</span><span class="stats">Erased ${day}, ${left} day${left === 1 ? '' : 's'} left</span></span><span class="row"><button type="button" class="btn alt sm" data-rb="${esc(e.id)}">Put back</button><button type="button" class="linkbtn" data-rf="${esc(e.id)}">${delArm === e.id ? 'Tap again to delete' : 'Delete for good'}</button></span></div>`; }).join(''); }
    async function back(e){ if (busy) return; busy = true; let ok = false; try { ok = await Eraser.restore(e); } catch (err) {} busy = false; draw(true); if (ok) say(`Put back ${e.what}.`, 'ok'); else say("Couldn't put that back.", 'err'); }
    d.addEventListener('toggle', () => { if (!d.open) return; all = Eraser.puzzles(); const at = CubeLab.where(); picks = new Set([all.some(p => p.id === at) ? at : pz === 'm' ? 'relays' : pz]); cats = new Set(Eraser.CATS.filter(c => c !== 'settings')); delArm = null; $('.bkSendMsg').textContent = ''; draw(); });
    $('.rsPick').addEventListener('click', e => { const b = e.target.closest('[data-rs]'); if (!b || busy) return; const k = b.dataset.rs; if (k === '*') picks = new Set(picks.size === all.length ? [] : all.map(p => p.id)); else picks.has(k) ? picks.delete(k) : picks.add(k); draw(); const f = $(`[data-rs="${k}"]`); if (f) f.focus({preventScroll: true}); });
    $('.rsCats').addEventListener('change', e => { const k = e.target.dataset.rc; if (!k || busy) return; e.target.checked ? cats.add(k) : cats.delete(k); draw(); const f = $(`[data-rc="${k}"]`); if (f) f.focus({preventScroll: true}); });
    $('.rsBin').addEventListener('click', e => { const b = e.target.closest('[data-rb]'), f = e.target.closest('[data-rf]'); if (b){ const x = Eraser.bin().find(q => q.id === b.dataset.rb); if (x) back(x); else draw(); }
      else if (f){ if (delArm === f.dataset.rf){ Eraser.forget(delArm); delArm = null; } else delArm = f.dataset.rf; drawBin(); } });
    go.addEventListener('click', async () => { if (busy) return; const l = list(), t = Eraser.tally(l), c = chosen(t).filter(k => k !== 'settings' || l.some(p => p.full)); if (!c.length) return draw();
      if (!armed){ armed = true; go.textContent = 'Tap again to erase'; go.className = 'btn bad rsGo'; say(`You can put it back for ${Eraser.DAYS} days, from Recently erased below.`); return; }
      busy = true; go.disabled = true; const keep = !noRoom; let e = null; try { e = await Eraser.erase(l, c, keep); } catch (err) { busy = false; draw(true); say("Couldn't erase that. Nothing was changed.", 'err'); return; } busy = false;
      if (!e){ noRoom = true; go.disabled = false; go.textContent = 'Erase without a copy'; say("There's no room left to keep a copy for Recently erased. Save a backup file first, or erase without a copy.", 'err'); return; }
      if (!keep) e.loose = true; draw(true); say(`Erased ${e.what} from ${e.from}.`, 'ok'); Toast.show(`Erased from ${e.from}`, () => back(e), 10000); });
    const bk = document.querySelector(`#${root} #ctBox`); bk.parentNode.appendChild(d);
  }
})();
