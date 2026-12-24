// backup
const encD = () => { const t=$('#bkOut'); return CubeLab.backupCode().then(v=>{ t.value=v; return v; }); };
$('#backup').addEventListener('toggle', ()=>{ if($('#backup').open){ $('#bkOut').value=''; encD(); } });
$('#bkCopy').addEventListener('click', async ()=>{ const t=$('#bkOut'), m=$('#bkCopyMsg');
  const done=s=>{ m.className='msg ok'; m.textContent=s; }; const fb=()=>{ t.focus(); t.select(); done("Selected. Use your device's Copy to copy it."); };
  if(!t.value) await encD();
  try { navigator.clipboard.writeText(t.value).then(()=>{ done('Copied.'); encD(); }, fb); } catch(e){ fb(); } });
let bkArmed=false;
const bkReset=()=>{ bkArmed=false; $('#bkRestore').textContent='Restore'; };
$('#bkIn').addEventListener('input', ()=>{ bkReset(); $('#bkMsg').textContent=''; });
function restoreFrom(obj){ Tabs.take(); const keepStamp = D.stamp; for (const k of Object.keys(D)) delete D[k];
  Object.assign(D, {v:2,status:{},lrn:{},times:{},cards:{},custom:{},also:{},cstat:{},recog:{},notes:{},atimes:{},rev:{},daily:null,ol:{n:0,c:0},prefs:{},recent:[],sessions:[],cur:null}, JSON.parse(JSON.stringify(obj))); D.stamp = Object.assign({}, keepStamp||{}, obj.stamp||{}); sanitize(D); if (typeof D.prefs.parts==='boolean') AlgParts.setOn(D.prefs.parts); trackLearned(D, true); if(!D.stamp) D.stamp={}; save(); refreshAll(); }
$('#bkRestore').addEventListener('click', async ()=>{ const m=$('#bkMsg'); m.className='msg'; m.textContent='Checking...'; const parts=await CubeLab.parseBackup($('#bkIn').value);
  if(!parts){ m.className='msg err'; m.textContent=CubeLab.backupError() || "That code isn't valid. Enter the 6-character short code, or paste the whole full code (it starts with CUBELAB)."; bkReset(); return; }
  const what = Object.keys(parts).map(p=>({'2':'2x2','3':'3x3',m:'the other puzzles'})[p]).join(' and ');
  if(!bkArmed){ bkArmed=true; $('#bkRestore').textContent='Tap again to replace'; m.className='msg err'; m.textContent=`This replaces all ${what} progress in this browser.`; return; }
  CubeLab.restoreBackup(parts); bkReset(); $('#bkIn').value=''; encD(); m.className='msg ok'; m.textContent=`Restored your ${what} progress.`; });
// any diagram button opens the viewer
document.addEventListener('click', e=>{ const b=e.target.closest('[data-v3]'); if(!b) return; const id=b.dataset.v3;
  if (BYID[id]) Viewer.open(BYID[id], null); else if (ORT[id]) Viewer.openRaw(ORT[id]); });
// flashcards
