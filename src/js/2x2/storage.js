// storage (+ migrate v1 ids)
const K='cll-lab-v1';
const D = {v:2,status:{},times:{},cards:{},custom:{},also:{},cstat:{},recog:{},notes:{},atimes:{},ol:{n:0,c:0}};
// repair anything malformed (a bad restore, an old version, a half-written save) instead of letting it break the page
function sanitize(o){ const isObj = x => !!x && typeof x==='object' && !Array.isArray(x);
  for (const f of ['status','times','cards','custom','also','cstat','recog','notes','atimes','algt','act','atk','crs','prac','rev']) if (!isObj(o[f])) o[f] = {};
  // a few algs used to be stored with a doubled turn (U U, U' U'): move saved choices and per-alg times to the fixed text
  { const FIX = {"F' U' F U U F' U' F U F' U' F": "F' U' F U2 F' U' F U F' U' F", "y' R' U' R U U R' U' R U R' U' R": "y' R' U' R U2 R' U' R U R' U' R", "R U R' U' U' R U R' U' R U R'": "R U R' U2 R U R' U' R U R'"};
    for (const [id, a] of Object.entries(o.custom)) if (FIX[a]) o.custom[id] = FIX[a];
    for (const at of Object.values(o.algt)) if (isObj(at)) for (const [a, b] of Object.entries(FIX)) if (at[a]!==undefined){ if (at[b]===undefined) at[b] = at[a]; delete at[a]; } }
  for (const [k,v] of Object.entries(o.prac)) if (!Array.isArray(v)) delete o.prac[k]; else o.prac[k] = v.filter(x=>Array.isArray(x) && typeof x[0]==='number' && isFinite(x[0]));
  for (const [k,v] of Object.entries(o.act)) if (typeof v!=='number') delete o.act[k];
  for (const [k,v] of Object.entries(o.atk)) if (!Array.isArray(v)) delete o.atk[k]; else o.atk[k] = v.filter(x=>Array.isArray(x) && typeof x[0]==='number' && isFinite(x[0]));
  for (const [k,v] of Object.entries(o.crs)) if (!isObj(v)) delete o.crs[k];
  for (const f of ['times','atimes','recog']) for (const [k,v] of Object.entries(o[f])) if (!Array.isArray(v)) delete o[f][k]; else o[f][k] = v.filter(x=>typeof x==='number' && isFinite(x));
  for (const f of ['cards','cstat','algt']) for (const [k,v] of Object.entries(o[f])) if (!isObj(v)) delete o[f][k];
  for (const [k,v] of Object.entries(o.algt)) for (const [a,t] of Object.entries(v)) if (!Array.isArray(t)) delete v[a];
  for (const f of ['status','custom','notes']) for (const [k,v] of Object.entries(o[f])) if (typeof v!=='string') delete o[f][k];
  if (!isObj(o.prefs)) o.prefs = {}; if (!isObj(o.ol)) o.ol = {n:0, c:0}; if (!Array.isArray(o.recent)) o.recent = [];
  o.recent = o.recent.filter(r=>isObj(r) && typeof r.id==='string' && typeof r.cur==='number');
  if (o.stamp!==undefined && !isObj(o.stamp)) delete o.stamp;
  if (o.daily!=null && !(isObj(o.daily) && Array.isArray(o.daily.ids))) o.daily = null;
  if (o.cur!=null && typeof o.cur!=='string') o.cur = null;
  if (o.sessions!==undefined){ if (!Array.isArray(o.sessions)) delete o.sessions;
    else o.sessions = o.sessions.filter(x=>isObj(x) && typeof x.id==='string').map(x=>{ x.name = typeof x.name==='string' && x.name ? x.name : 'Session';
      x.solves = Array.isArray(x.solves) ? x.solves.filter(v=>Array.isArray(v) && typeof v[0]==='number' && isFinite(v[0])) : []; return x; }); }
  // everything below guards against a damaged or hand-edited backup code: saved values go into the page, so their types and shapes are checked first
  const num = v => typeof v==='number' && isFinite(v);
  const counts = (v, keys) => { for (const a of Object.keys(v)) if (!num(v[a])) delete v[a]; for (const a of keys) if (!num(v[a])) v[a] = 0; };
  for (const [k,v] of Object.entries(o.status)) if (!['new','learning','learned','mastered'].includes(v)) delete o.status[k];
  for (const [k,v] of Object.entries(o.custom)){ let ok = v.length <= 300; if (ok) try { Cube.parse(v); } catch(e){ ok = false; } if (!ok) delete o.custom[k]; }
  for (const [k,v] of Object.entries(o.also)){ if (!Array.isArray(v)){ delete o.also[k]; continue; }
    o.also[k] = [...new Set(v.filter(a=>{ if (typeof a!=='string' || a.length > 300) return false; try { Cube.parse(a); return true; } catch(e){ return false; } }))].slice(0, 6); if (!o.also[k].length) delete o.also[k]; }
  for (const [k,v] of Object.entries(o.notes)) if (v.length > 2000) o.notes[k] = v.slice(0, 2000);
  for (const v of Object.values(o.cstat)) counts(v, ['n','d']);
  if (!isObj(o.prefs)) o.prefs = {};
  if (!o.prefs.oneAvg){ for (const [id,a] of Object.entries(o.atimes)){ if (!a.length) continue; o.times[id] = (o.times[id]||[]).concat(a).slice(-50);
      const cs = o.cstat[id] || (o.cstat[id] = {n:0, d:0}); cs.n += a.length; } o.prefs.oneAvg = 1; }
  o.atimes = {};
  for (const v of Object.values(o.cards)){ const l = typeof v.l==='string' ? v.l.replace(/[^hm]/g, '').slice(-10) : ''; counts(v, ['h','m']); if (l) v.l = l; }
  for (const v of Object.values(o.crs)) counts(v, ['n','c']);
  for (const v of Object.values(o.algt)) for (const a of Object.keys(v)) v[a] = v[a].filter(num);
  // drill records: [seconds, unix time] and, since scrambles were kept, [.., scramble, shortest solution, color or case, turn first]
  const mvStr = v => typeof v==='string' && v.length <= 300 && /^[RUFLDBMESrludfbxyz2' ]*$/.test(v), tag = v => v==='' || (typeof v==='string' && /^([URFDLB]|LSE-EOx?-\d{1,2})$/.test(v));
  for (const k of Object.keys(o.prac)) o.prac[k] = o.prac[k].filter(x=>num(x[0]) && (x.length < 2 || num(x[1])) && x.slice(2).every((v,i)=>i===2 ? tag(v) : mvStr(v)) && x.length <= 6);
  for (const k of Object.keys(o.rev)) if (!num(o.rev[k])) delete o.rev[k];
  for (const k of Object.keys(o.atk)) o.atk[k] = o.atk[k].filter(x=>x.every(num));
  for (const f of ['ol','rd']){ const v = o[f]; if (!isObj(v)) continue; for (const a of ['n','c']) if (!num(v[a])) v[a] = 0;
    if (v.miss!==undefined){ if (!isObj(v.miss)) delete v.miss; else for (const a of Object.keys(v.miss)) if (!num(v.miss[a])) delete v.miss[a]; }
    if (v.bot!==undefined){ if (!isObj(v.bot)) delete v.bot; else counts(v.bot, ['n','c']); }
    if (v.by!==undefined){ if (!isObj(v.by)) delete v.by; else for (const a of Object.keys(v.by)){ if (!isObj(v.by[a])) delete v.by[a]; else counts(v.by[a], ['n','c']); } } }
  o.recent = o.recent.map(r=>({id:r.id, base: num(r.base) ? r.base : r.cur, pen: ['+2','DNF'].includes(r.pen) ? r.pen : '', cur:r.cur, k: r.k==='a' ? 'a' : '', ak: typeof r.ak==='string' ? r.ak.slice(0, 300) : '', mv: num(r.mv) ? r.mv : 0})).filter(r=>num(r.cur));
  if (o.stamp) for (const a of Object.keys(o.stamp)) if (!num(o.stamp[a])) delete o.stamp[a];
  if (o.daily){ o.daily.ids = o.daily.ids.filter(x=>typeof x==='string'); o.daily.done = Array.isArray(o.daily.done) ? o.daily.done.filter(x=>typeof x==='string') : []; if (typeof o.daily.date!=='string') o.daily = null; }
  for (const k of ['tG','tSel','olG','rdSel']) if (o.prefs[k]!==undefined && !(Array.isArray(o.prefs[k]) && o.prefs[k].every(x=>typeof x==='string'))) delete o.prefs[k];
  for (const k of ['goals','sharedT']) if (o.prefs[k]!==undefined){ if (!isObj(o.prefs[k])) delete o.prefs[k]; else for (const a of Object.keys(o.prefs[k])) if (!num(o.prefs[k][a])) delete o.prefs[k][a]; }
  for (const [k,v] of Object.entries(o.prefs)) if (!['tG','tSel','olG','rdSel','goals','sharedT'].includes(k) && v!==null && !(typeof v==='string' && v.length <= 100) && typeof v!=='number' && typeof v!=='boolean') delete o.prefs[k];
  if (o.sessions){ const seen = new Set();
    o.sessions = o.sessions.filter(x=>/^[A-Za-z0-9_-]{1,64}$/.test(x.id) && !seen.has(x.id) && seen.add(x.id)).map(x=>{ const s = {id:x.id, name:x.name.slice(0, 40), solves:x.solves.map(v=>{
        const r = [v[0], v[1]===1 || v[1]===2 ? v[1] : 0, num(v[2]) ? v[2] : 0, typeof v[3]==='string' ? v[3].slice(0, 200) : ''];
        if (Array.isArray(v[4]) && v[4].length && v[4].length <= 6 && v[4].every(num)){ r.push(v[4]); if (Number.isInteger(v[5]) && v[5] > 0 && v[5] < 64) r.push(v[5]); } return r; })};
      if (x.comp) s.comp = true; return s; }); }
  return o; }
let raw0 = null; try { const r = raw0 = localStorage.getItem(K); if (r){ try { Object.assign(D, JSON.parse(r)); } catch(e){ try { localStorage.setItem(K+'-unreadable', r); } catch(e2){} } } } catch(e){}
sanitize(D); trackLearned(D, true);
if (D.v!==2){ for (const f of ['status','times','cards','custom']){ const o=D[f]||{}, n={}; for (const [k,v] of Object.entries(o)) n[DATA.mig[k]||k]=v; D[f]=n; } D.v=2; }
apply2();
let storeWarned = false;
// other tabs' changes come in with each save, and when this tab comes back into view
const Tabs = makeTabSync({K, D, clean:sanitize, busy:()=>busy(), refresh:()=>refreshAll(), before(){ if (saveDirty) flushSave(); }, after(){ NEED = null; lastSeen = keysOf(D); }});
Tabs.start(raw0);
const writeLocal = () => { try { if (Tabs.write()){ NEED = null; lastSeen = keysOf(D); } }
  catch(e){ if (!storeWarned){ storeWarned = true; setTimeout(()=>{ try { Toast.show("This browser's storage is full, so progress isn't saving. Back up from Settings, or free up space."); } catch(e2){} }, 1500); } } };
// Every piece of progress is a "key" with its own last-changed time (the Learn page uses these to date status changes).
const KEYED = ['status','times','cards','custom','also','cstat','recog','notes','atimes','algt','act','atk','crs','prac','rev'];
const SINGLE = ['prefs','ol','recent','cur','daily'];
function keysOf(o){ const m = {};
  for (const f of KEYED) for (const id of Object.keys(o[f]||{})) m[f+':'+id] = JSON.stringify(o[f][id]);
  for (const f of SINGLE) if (o[f] !== undefined) m[f] = JSON.stringify(o[f]);
  return m; }
if (!D.stamp){ D.stamp = {}; const t0 = D.updatedAt || 0; for (const k of Object.keys(keysOf(D))) D.stamp[k] = t0; }
let lastSeen = keysOf(D);
// saving is batched: taps mark the data dirty, and one write happens shortly after (or right away when the page is hidden)
let saveT = 0, saveDirty = false, NEED = null;
function flushSave(){ clearTimeout(saveT); saveT = 0; if (!saveDirty) return; saveDirty = false; trackLearned(D);
  const now = Date.now(); D.updatedAt = now; const cur = keysOf(D);
  for (const k of new Set([...Object.keys(cur), ...Object.keys(lastSeen)])) if (cur[k] !== lastSeen[k]) D.stamp[k] = now;
  lastSeen = cur; writeLocal(); }
let onSave = null;  // keeps linked cases' statuses together (set up once the cases are known)
const save = () => { if (onSave) onSave(); NEED = null; saveDirty = true; clearTimeout(saveT); saveT = setTimeout(flushSave, 350); };
window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='hidden') flushSave(); });
D.prefs = D.prefs || {}; for (const f of ['cstat','recog','notes','atimes','algt']) D[f] = D[f] || {};
writeLocal();
const shareSet = k => { (D.prefs.sharedT = D.prefs.sharedT || {})[k] = Date.now(); save(); CubeLab.syncShared(); };
const status = id => D.status[id] || 'new';
