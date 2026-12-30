let storeWarned = false;
// other tabs' changes come in with each save, and when this tab comes back into view
const Tabs = makeTabSync({K, D, clean:sanitize, busy:()=>busy(), refresh:()=>refreshAll(), before(){ if (saveDirty) flushSave(); }, after(){ NEED = null; lastSeen = keysOf(D); }});
Tabs.start(raw0);
const writeLocal = () => { try { if (Tabs.write()){ NEED = null; lastSeen = keysOf(D); } }
  catch(e){ if (!storeWarned){ storeWarned = true; setTimeout(()=>{ try { Toast.show("This browser's storage is full, so progress isn't saving. Back up from Settings, or free up space."); } catch(e2){} }, 1500); } } };
// Every piece of progress is a "key" with its own last-changed time (the Learn page uses these to date status changes).
const KEYED = ['status','times','cards','custom','also','own','cstat','recog','notes','atimes','algt','act','atk','crs','prac','rev'];
const SINGLE = ['prefs','rd','ol','recent','cur','daily'];   // rd: Pick the case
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
let onRestore = null;   // evens out linked cases in a save that's just been brought in
let onSave = null;  // keeps linked cases' statuses together (set up once the cases are known)
const save = () => { if (onSave) onSave(); NEED = null; saveDirty = true; clearTimeout(saveT); saveT = setTimeout(flushSave, 350); };
window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='hidden') flushSave(); });
writeLocal();
const shareSet = k => { (D.prefs.sharedT = D.prefs.sharedT || {})[k] = Date.now(); save(); CubeLab.syncShared(); };
const status = id => D.status[id] || 'new';
