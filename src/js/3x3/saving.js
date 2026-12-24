let raw0 = null; try { const r = raw0 = localStorage.getItem(K); if (r){ try { Object.assign(D, JSON.parse(r)); } catch(e){ try { localStorage.setItem(K+'-unreadable', r); } catch(e2){} } } } catch(e){}
sanitize(D); trackLearned(D, true);
applyZB();
let storeWarned = false;
// other tabs' changes come in with each save, and when this tab comes back into view
const Tabs = makeTabSync({K, D, clean:sanitize, busy:()=>busy(), refresh:()=>refreshAll(), before(){ if (saveDirty) flushSave(); }, after(){ NEED = null; lastSeen = keysOf(D); }});
Tabs.start(raw0);
const writeLocal = () => { try { if (Tabs.write()){ NEED = null; lastSeen = keysOf(D); } }
  catch(e){ if (!storeWarned){ storeWarned = true; setTimeout(()=>{ try { Toast.show("This browser's storage is full, so progress isn't saving. Back up from Settings, or free up space."); } catch(e2){} }, 1500); } } };
const KEYED = ['status','times','cards','custom','also','cstat','recog','notes','atimes','algt','act','atk','crs','prac','rev'];
const SINGLE = ['prefs','rd','ol','recent','cur','daily'];
function keysOf(o){ const m = {};
  for (const f of KEYED) for (const id of Object.keys(o[f]||{})) m[f+':'+id] = JSON.stringify(o[f][id]);
  for (const f of SINGLE) if (o[f] !== undefined) m[f] = JSON.stringify(o[f]);
  return m; }
if (!D.stamp){ D.stamp = {}; const t0 = D.updatedAt || 0; for (const k of Object.keys(keysOf(D))) D.stamp[k] = t0; }
let lastSeen = keysOf(D);
let saveT = 0, saveDirty = false, NEED = null;
function flushSave(){ clearTimeout(saveT); saveT = 0; if (!saveDirty) return; saveDirty = false; trackLearned(D);
  const now = Date.now(); D.updatedAt = now; const cur = keysOf(D);
  for (const k of new Set([...Object.keys(cur), ...Object.keys(lastSeen)])) if (cur[k] !== lastSeen[k]) D.stamp[k] = now;
  lastSeen = cur; writeLocal(); }
let onSave = null;  // keeps linked cases' statuses together (set up once the cases are known)
const save = () => { if (onSave) onSave(); NEED = null; saveDirty = true; clearTimeout(saveT); saveT = setTimeout(flushSave, 350); };
window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='hidden') flushSave(); });
writeLocal();
const shareSet = k => { (D.prefs.sharedT = D.prefs.sharedT || {})[k] = Date.now(); save(); CubeLab.syncShared(); };
const status = id => D.status[id] || 'new';
