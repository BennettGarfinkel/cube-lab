// ---- data ----
const K = 'cube-lab-more-v1', OWN_MAX = 12;   // how many algs of your own a case keeps
const D = {v:1, ev:'444', events:{}, prefs:{}, act:{}, status:{}, times:{}, prac:{}};
let raw0 = null; try { const r = raw0 = localStorage.getItem(K); if (r){ try { Object.assign(D, JSON.parse(r)); } catch(e){ try { localStorage.setItem(K+'-unreadable', r); } catch(e2){} } } } catch(e){}
// repair anything malformed (a damaged save or a hand-edited backup): saved values go into the page, so their types and shapes are checked first
const isObj = x => !!x && typeof x==='object' && !Array.isArray(x), num = v => typeof v==='number' && isFinite(v);
// sets that only show once you turn them on in that puzzle's Settings, like TCLL on the 2x2. Nothing in them is ever deleted
const XTRA = {'333oh':['ocm'], '444':['opa4'], skewb:['sadv','seg2'], sq1:['obl','csp'], minx:['moll','mpll'], fto:['f3t']};
// a saved alg with the top turn it needs to work from its picture, worked out once each
const fitSeen = new Map(), fitSavedAlg = (id, a) => { const k = id + '|' + a; if (!fitSeen.has(k)){ let v = a; try { const [ev, set, n] = id.split('-'), I = CubeLab.lab.info, c = MORE_SETS[set][n - 1]; v = I.fit(ev, set, I.start(ev, set, c[2], n - 1), a) || a; } catch(e){} fitSeen.set(k, v); } return fitSeen.get(k); };
const SAVE = D, fixData = (D = SAVE) => { if (!EV[D.ev]) D.ev = '444'; if (!isObj(D.prefs)) D.prefs = {}; if (!isObj(D.act)) D.act = {};
  for (const [k,v] of Object.entries(D.act)) if (!num(v)) delete D.act[k];
  for (const [k,v] of Object.entries(D.prefs)) if (k==='sharedT' || k==='goals' ? !isObj(v) : (v!==null && !(typeof v==='string' && v.length <= (/^[cdo]Gr_/.test(k) ? 6000 : /^(dly_|spotOpen$|[cdo]Sets_)/.test(k) ? 2000 : 100)) && typeof v!=='number' && typeof v!=='boolean')) delete D.prefs[k];
  if (isObj(D.prefs.sharedT)) for (const [k,v] of Object.entries(D.prefs.sharedT)) if (!num(v)) delete D.prefs.sharedT[k];
  if (isObj(D.prefs.goals)) for (const [k,v] of Object.entries(D.prefs.goals)) if (!num(v) || v <= 0) delete D.prefs.goals[k];
  if (BLIND[D.ev] && !D.prefs.blind) D.ev = '444';
  // one you've already worked on starts turned on, here and after restoring an older backup
  for (const [ev, l] of Object.entries(XTRA)) for (const x of l) if (typeof D.prefs['x_' + x] !== 'boolean' && ['status','times','notes','custom','cstat','recog','pick','also','own'].some(f => isObj(D[f]) && Object.keys(D[f]).some(k => k.startsWith(`${ev}-${x}-`)))) D.prefs['x_' + x] = true;
  // Learn and Drill data: only known cases, statuses, times and short texts get through
  const okId = k => /^[a-z0-9]{2,8}-[a-z0-9]{2,8}-\d{1,3}$/.test(k), keep = (k, f) => { const o = isObj(D[k]) ? D[k] : {}, n = {}; for (const [i, v] of Object.entries(o)){ const w = okId(i) ? f(v) : undefined; if (w !== undefined) n[i] = w; } if (Object.keys(n).length || ['status','times'].includes(k)) D[k] = n; else delete D[k]; };
  keep('status', v => ['learning','learned','mastered'].includes(v) ? v : undefined); keep('times', v => Array.isArray(v) ? v.filter(x => num(x) && x >= 0).slice(-50) : undefined); keep('lrn', v => Array.isArray(v) && num(v[0]) ? v.slice(0, 2).filter(num) : undefined);
  keep('rev', v => num(v) && v > 0 ? v : undefined); keep('pick', v => num(v) && v > 0 && v < 20 ? Math.floor(v) : undefined); keep('notes', v => typeof v==='string' ? v.slice(0, 400) : undefined); keep('custom', v => typeof v==='string' && /^[A-Za-z0-9' ()\/,-]{1,300}$/.test(v) ? v : undefined); keep('cstat', v => isObj(v) ? {...Object.fromEntries(['g','m','n','d','sx','s','t','x','pn','pc'].filter(k => num(v[k])).map(k => [k, v[k]])), ...(typeof v.l==='string' && /^[od]{1,10}$/.test(v.l) ? {l:v.l} : {}), ...(typeof v.cl==='string' && /^[hm]{1,10}$/.test(v.cl) ? {cl:v.cl} : {})} : undefined);
  // on 4x4 to 7x7, r used to mean both layers and 2R the inner one. Algs you typed or timed before that changed are rewritten once
  if (!D.prefs.innerR){ const big = k => /^[4-7]{3}-/.test(k), up = a => a.replace(/(^|[\s(])([rufldb])(?=[2'\s)]|$)/g, (_, p, f) => p + f.toUpperCase() + 'w').replace(/(^|[\s(])([2-7])([RUFLDB])(?=[2'\s)]|$)/g, (_, p, k, f) => p + (k === '2' ? '' : k) + f.toLowerCase()), ent = k => Object.entries(isObj(D[k]) ? D[k] : {}).filter(([c]) => big(c));
    for (const [k, v] of ent('custom')) if (typeof v==='string') D.custom[k] = up(v); for (const [k, v] of ent('also')) if (Array.isArray(v)) D.also[k] = v.map(a => typeof a==='string' ? up(a) : a);
    for (const [k, v] of ent('algt')) if (isObj(v)) D.algt[k] = Object.fromEntries(Object.entries(v).map(([a, l]) => [up(a), l])); D.prefs.innerR = true; }
  { const txt = a => typeof a==='string' && /^[A-Za-z0-9' ()\/,-]{1,300}$/.test(a); keep('also', v => { const l = Array.isArray(v) ? v.filter(txt).slice(0, 6) : []; return l.length ? l : undefined; }); keep('own', v => { const l = Array.isArray(v) ? [...new Set(v.filter(txt))].slice(0, OWN_MAX) : []; return l.length ? l : undefined; }); keep('algt', v => { const o = {}; if (isObj(v)) for (const [a, l] of Object.entries(v)) if (txt(a) && Array.isArray(l)){ const t = l.filter(x => num(x) && x >= 0).slice(-50); if (t.length) o[a] = t; } return Object.keys(o).length ? o : undefined; }); }
  AlgFix.saved(D, fitSavedAlg);
  { const o = isObj(D.ol) ? D.ol : {}, n = {}; for (const [ev, v] of Object.entries(o)) if (EV[ev] && isObj(v)) n[ev] = {n:num(v.n) ? v.n : 0, c:num(v.c) ? v.c : 0, miss:Object.fromEntries(Object.entries(isObj(v.miss) ? v.miss : {}).filter(([k, x]) => okId(k) && num(x) && x > 0)), ...(Array.isArray(v.look) ? {look:v.look.filter(x => Array.isArray(x) && x.every(num)).filter(x => x.length === 3).slice(-100)} : {}), ...(lookOk(v.rounds).length ? {rounds:lookOk(v.rounds)} : {})}; if (Object.keys(n).length) D.ol = n; else delete D.ol; } keep('recog', v => Array.isArray(v) ? v.filter(x => num(x) && x >= 0).slice(-20) : undefined);
  { const o = isObj(D.prac) ? D.prac : {}, n = {}; for (const [k, l] of Object.entries(o)) if (/^[a-z0-9]{2,8}-[a-z0-9]{1,8}$/.test(k) && Array.isArray(l)) n[k] = l.filter(x => Array.isArray(x) && num(x[0]) && x[0] >= 0 && num(x[1])).map(x => [x[0], x[1], typeof x[2]==='string' ? x[2].slice(0, 2000) : '']).slice(-500); D.prac = n; }
  { const n = {}; if (isObj(D.recent)) for (const [k, l] of Object.entries(D.recent)) if (/^[a-z0-9]{2,8}-algs$/.test(k) && Array.isArray(l)){ const o = l.filter(x => isObj(x) && num(x.ms) && x.ms >= 0 && typeof x.id==='string' && okId(x.id)).slice(0, 40).map(x => ({ms:x.ms, pen:x.pen===1 || x.pen===2 ? x.pen : 0, id:x.id, ...(typeof x.a==='string' && /^[A-Za-z0-9' ()\/,-]{1,300}$/.test(x.a) ? {a:x.a} : {})})); if (o.length) n[k] = o; } if (Object.keys(n).length) D.recent = n; else delete D.recent; }
  const ev = isObj(D.events) ? D.events : {}; D.events = {};
  for (const id of Object.keys(EV)){ const e = ev[id]; if (!isObj(e) || !Array.isArray(e.sessions)) continue; const seen = new Set();
    const ss = e.sessions.filter(s=>isObj(s) && typeof s.id==='string' && /^[A-Za-z0-9_-]{1,64}$/.test(s.id) && !seen.has(s.id) && seen.add(s.id)).map(s=>{
      const o = {id:s.id, name:(typeof s.name==='string' && s.name ? s.name : 'Session').slice(0, 40), solves:(Array.isArray(s.solves) ? s.solves : [])
        .filter(x=>Array.isArray(x) && num(x[0]) && x[0] >= 0).map(x=>[x[0], x[1]===1 || x[1]===2 ? x[1] : 0, num(x[2]) ? x[2] : 0, typeof x[3]==='string' ? x[3].slice(0, id in RELAY ? 9000 : 2000) : '', ...((id in RELAY || id in STEPS) && Array.isArray(x[4]) && x[4].length > 1 && x[4].length <= REL_MAX && x[4].every((v, i, l) => num(v) && v > (i ? l[i-1] : 0) && v <= x[0]) ? [x[4]] : []), ...(BLIND[id] && num(x[4]) && x[4] > 0 && x[4] <= x[0] ? [x[4]] : [])])};   // blind: memo time last
      if (s.comp) o.comp = true; if (id==='rmine' && Array.isArray(s.rl)) o.rl = s.rl.filter(p => typeof p==='string' && Object.hasOwn(PART, p)).slice(0, REL_MAX); return o; });
    if (ss.length) D.events[id] = {sessions:ss, cur: typeof e.cur==='string' ? e.cur : ss[0].id}; } };
fixData();
// Mini Guildford has FTO now: once, move anyone who had the one without it open to the new one
if (!D.prefs.fto){ const to = {rmini:'rminic', rminin:'rminif'}; D.ev = to[D.ev] || D.ev; if (to[D.prefs.relay]) D.prefs.relay = to[D.prefs.relay]; D.prefs.fto = true; }
let storeWarned = false;
const Tabs = makeTabSync({K, D, busy:()=>!idle() || !Lab.idle(), refresh(){ if (started){ open = null; if (view==='prefs') renderSettings(); else render(false); paint(); } }, after:fixData});
Tabs.start(raw0);
const save = () => { try { if (Tabs.write()) fixData(); }
  catch(e){ if (!storeWarned){ storeWarned = true; setTimeout(()=>{ try { Toast.show("This browser's storage is full, so progress isn't saving. Back up from Settings, or free up space."); } catch(e2){} }, 300); } } };
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
function evData(ev){ let e = D.events[ev]; if (!e || !Array.isArray(e.sessions) || !e.sessions.length){ e = D.events[ev] = {sessions:[{id:'s'+Date.now(), name:'Session 1', solves:[]}]}; e.cur = e.sessions[0].id; }
  if (!e.sessions.some(s=>s.id===e.cur)) e.cur = e.sessions[e.sessions.length-1].id; return e; }
const cur = () => { const e = evData(D.ev); return e.sessions.find(s=>s.id===e.cur); };
const isComp = () => !!cur().comp;
const rel = () => D.ev in RELAY, relList = () => RELAY[D.ev] || cur().rl || [], relKey = s => (s.rl || []).join();
// a relay's scramble is one line per puzzle, like 2x2) R U F. Anything else in it (an import from another timer) shows as plain text
function relParts(s){ const out = []; for (const l of (s || '').split('\n')){ const m = /^([^)]{2,9})\) (.*)$/.exec(l), id = m && Object.hasOwn(PART_ID, m[1]) && PART_ID[m[1]]; if (id) out.push({id, scr:m[2]}); else if (out.length) out[out.length-1].scr += '\n' + l; else return []; }
  const n = {}; for (const p of out) n[p.id] = (n[p.id] || 0) + 1; const k = {}; for (const p of out){ k[p.id] = (k[p.id] || 0) + 1; p.name = PART[p.id] + (n[p.id] > 1 ? ` (${k[p.id]})` : ''); } return out; }
const relSplit = () => rel() ? (rel() && !!D.prefs.rsplit && relParts(scr).length > 1) : splitOn();
// sessions whose times can be compared: for a relay you built, only ones with the same puzzles
const mates = () => { const c = cur(), e = evData(D.ev).sessions.filter(s => !!s.comp===!!c.comp); return D.ev==='rmine' ? e.filter(s => relKey(s)===relKey(c)) : e; };
const blind = () => !!BLIND[D.ev], memoOn = () => blind() && D.prefs.memo!==false;
const inspOn = () => !blind() && (isComp() || !!D.prefs.insp);   // blind has no inspection: memo is part of the solve

