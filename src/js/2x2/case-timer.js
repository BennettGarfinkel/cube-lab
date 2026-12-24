// timer
const tG = new Set((D.prefs.tG||[]).filter(g=>GROUPS.includes(g))), tSel = new Set((D.prefs.tSel||[]).filter(s=>SETS.includes(s)));
if(!tG.size) tG.add('CLL'); if(!tSel.size) ['Sune','Anti-Sune'].forEach(s=>tSel.add(s));
// which cases by status: all, learning, learned, or both (older saves had a Learning-only checkbox)
const tStatusOf = () => D.prefs.tStatus ? stParse(D.prefs.tStatus) : (D.prefs.tOnly ? 'learning' : 'all');
let tStatus = tStatusOf();
function renderTStatus(){ $('#tStatus').innerHTML = stChipsHTML(tStatus,'ts'); }
renderTStatus();
let tCase=null, tState='idle', tStart=0, tRaf=0, tHoldT=0; const tSess=[];
const tReady = true;   // a 2x2 scramble is made on the spot; the 3x3 waits for its worker
function loadSess(){ tSess.length=0; (D.recent||[]).forEach(r=>{ const c=BYID[r.id]; if(c) tSess.push({c, base:r.base, pen:r.pen||'', cur:r.cur, k:r.k||'', ak:r.ak||'', mv:r.mv||0}); }); }
function keepSess(){ D.recent = tSess.slice(0,40).map(x=>({id:x.c.id, base:x.base, pen:x.pen, cur:x.cur, k:x.k||'', ak:x.ak||'', mv:x.mv||0})); }
loadSess();
const saveTPrefs = () => { D.prefs.tG=[...tG]; D.prefs.tSel=[...tSel]; D.prefs.tStatus=tStatus; delete D.prefs.tOnly; save(); tSummary(); };
function tSummary(){ const kinds=new Set([...tG].map(g=>g==='Ortega'?'ort':g==='TCLL+'||g==='TCLL-'?'tc':'ll')), st=[...tSel].filter(x=>kinds.has(setKind(x))).map(x=>SET_NAME[x]||x), ml={weak:'Weak first',deck:'Shuffled deck',random:'Random',daily:'Daily'}[tMode]||'';
  const el=$('#tSummary'); if(!el) return; if(tMode==='daily' && !tFocus){ const d=ensureDaily(); el.textContent=`Daily · ${d.done.length} of ${d.ids.length} done`+(cnOn()?' · Color neutral':''); return; } el.textContent=[st.length===SETS.filter(x=>kinds.has(setKind(x))).length ? 'All cases' : st.join(', '), ml, stLabel(tStatus), cnOn()?'Color neutral':''].filter(Boolean).join(' · '); }
function renderTSets(){ setTimeout(tSummary);
  $('#tGroups').innerHTML = GROUPS.map(g=>`<button class="chip" aria-pressed="${tG.has(g)}" data-g="${g}">${g}</button>`).join('');
  const kinds = new Set([...tG].map(g=>g==='Ortega'?'ort':g==='TCLL+'||g==='TCLL-'?'tc':'ll'));
  const shown = SETS.filter(s=>kinds.has(setKind(s)));
  $('#tSets').innerHTML = `<button class="chip" aria-pressed="${shown.every(s=>tSel.has(s))}" data-allsets>All</button>`+shown.map(s=>`<button class="chip" aria-pressed="${tSel.has(s)}" data-set="${s}">${SET_NAME[s]||s}</button>`).join('');
}
function fixSets(){ for (const k of ['ll','ort','tc']){ const on=[...tG].some(g=>(g==='Ortega'?'ort':g==='TCLL+'||g==='TCLL-'?'tc':'ll')===k); if (on && ![...tSel].some(s=>setKind(s)===k)) (k==='ort'?ORT_SETS:k==='tc'?TC_SETS:['Sune','Anti-Sune']).forEach(s=>tSel.add(s)); } }
fixSets();
$('#tGroups').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b) return; const g=b.dataset.g; if(tG.has(g)&&tG.size>1) tG.delete(g); else tG.add(g); fixSets(); tFocus=null; renderTMode(); renderTSets(); saveTPrefs(); newScramble(); });
$('#tSets').addEventListener('click', e=>{ if(e.target.closest('[data-allsets]')){ const kinds=new Set([...tG].map(g=>g==='Ortega'?'ort':g==='TCLL+'||g==='TCLL-'?'tc':'ll')); SETS.filter(s=>kinds.has(setKind(s))).forEach(s=>tSel.add(s)); tFocus=null; renderTMode(); renderTSets(); saveTPrefs(); newScramble(); return; }
  const b=e.target.closest('[data-set]'); if(!b) return; const s=b.dataset.set; if(tSel.has(s) && [...tSel].filter(x=>setKind(x)===setKind(s)).length>1) tSel.delete(s); else tSel.add(s); tFocus=null; renderTMode(); renderTSets(); saveTPrefs(); newScramble(); });
$('#tStatus').addEventListener('click', e=>{ const b=e.target.closest('[data-ts]'); if(!b) return; tStatus=stToggle(tStatus,b.dataset.ts); renderTStatus(); saveTPrefs(); if(tState==='idle'||tState==='stopped') newScramble(); });
$('#tNext').addEventListener('click', e=>{ e.currentTarget.blur(); if(tState==='idle'){ atkShuf = tKind==='atk'; newScramble(); atkShuf=false; } });
let tMode = ['weak','deck','random','daily'].includes(D.prefs.tMode) ? D.prefs.tMode : 'weak', tDeck = [], tFocus = null;
let tKind = ['alg','atk'].includes(D.prefs.tKind) ? D.prefs.tKind : 'scr', tPair = null;
let tPrac = D.prefs.tPrac==='first' ? 'first' : 'algs', fsGoal = D.prefs.fsGoal==='face' ? 'face' : 'layer', fsLast = null;
const PRO_TPS = 13;
// TPS bar color: red at 2 or slower, yellow at 6, green from 11 up, blended in between (follows light/dark theme)
const tpsColor = t => { const mix = (a, b, f) => `color-mix(in oklab, var(${b}) ${Math.round(f*100)}%, var(${a}))`;
  return t <= 2 ? 'var(--bad)' : t < 6 ? mix('--bad', '--accent', (t-2)/4) : t < 11 ? mix('--accent', '--good', (t-6)/5) : 'var(--good)'; };
// average with one alg (its last 12 times). A case with no per-alg times yet uses the case average.
function algAvgOf(id, ak){ const m=D.algt[id]; if(!m) return avg(id); const t=ak&&m[ak]; if(!t||!t.length) return null; const r=t.slice(-12); return r.reduce((a,b)=>a+b,0)/r.length; }
function mineAvg(id){ const c=BYID[id]; return c ? algAvgOf(id, algOf(c)) : avg(id); }
const kTimes = id => D.times[id];
// the setup and the alg it pairs with, so the alg solves exactly what the setup builds
function algPair(c, alg){ alg = alg || algOf(c); const l=algList(c), i=l.findIndex(x=>x.alg===alg); if(i>=0 && l[i].setup) return {setup:l[i].setup, alg:l[i].alg, ak:alg}; const a=fitAlg(c.state, alg); return {setup:setupFor(c.state,a), alg:a, ak:alg}; }
const moveCount = a => { try { return Cube.parse(a).filter(([m])=>!'xyz'.includes(m)).length; } catch(e){ return 0; } };
function renderTKind(){ $('#tKind').innerHTML = [['scr','Scramble'],['alg','Alg only'],['atk','Attack']].map(([v,l])=>`<button aria-pressed="${tKind===v}" data-tk="${v}">${l}</button>`).join(''); }
$('#tKind').addEventListener('click', e=>{ const b=e.target.closest('[data-tk]'); if(!b || (tState!=='idle' && tState!=='stopped')) return; tKind=b.dataset.tk; D.prefs.tKind=tKind; save(); renderTKind(); renderTRes(); newScramble(); });
// daily queue: 12 cases a day, half your slowest, half the ones you haven't touched in longest
const todayKey = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const shuffled = l => { const a = l.slice(); for (let i=a.length-1;i>0;i--){ const j=rnd(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; };
function buildDaily(){ const now=Date.now()/1000, started=c=>status(c.id)!=='new' || (D.times[c.id]||[]).length;
  let cand=CASES.filter(started);
  // top up to 12, taking turns between the groups picked
  const topUp = ok => { const by = GROUPS.filter(g=>tG.has(g)).map(g=>shuffled(CASES.filter(c=>c.g===g && ok(c) && !cand.includes(c)))); while (cand.length<12 && by.some(x=>x.length)) for (const x of by) if (x.length && cand.length<12) cand = cand.concat(x.pop()); };
  topUp(c=>tSel.has(c.set)); topUp(()=>true);
  const av=cand.map(c=>avg(c.id)).filter(x=>x!==null), pa=av.length?av.reduce((a,b)=>a+b,0)/av.length:null;
  const slow=c=>{ const a=avg(c.id); return a===null||!pa ? 1.2 : a/pa; }, stale=c=>{ const t=(D.cstat[c.id]||{}).t; return t ? (now-t)/86400 : 60; };
  const bySlow=cand.slice().sort((a,b)=>slow(b)-slow(a)).slice(0,6);
  const rest=cand.filter(c=>!bySlow.includes(c)).sort((a,b)=>stale(b)-stale(a)||Math.random()-.5).slice(0,12-bySlow.length);
  const ids=bySlow.concat(rest).map(c=>c.id); for(let i=ids.length-1;i>0;i--){ const j=rnd(i+1); [ids[i],ids[j]]=[ids[j],ids[i]]; }
  D.daily={date:todayKey(), ids, done:[]}; save(); }
function ensureDaily(){ if(!D.daily || D.daily.date!==todayKey() || !Array.isArray(D.daily.ids) || !D.daily.ids.length) buildDaily(); D.daily.done=D.daily.done||[]; return D.daily; }
function renderTMode(){ setTimeout(tSummary); $('#tMode').innerHTML = [['weak','Weak first'],['deck','Shuffled deck'],['random','Random'],['daily','Daily']].map(([v,l])=>`<button aria-pressed="${tMode===v}" data-tm="${v}">${l}</button>`).join('');
  const fr=$('#tFocusRow'); fr.hidden=!tFocus || tPrac!=='algs'; if(tFocus) $('#tFocusChip').textContent='Drilling '+BYID[tFocus].full; }
function tModeNote(){ const n=$('#tModeNote'); if(tFocus){ n.textContent=''; return; }
  if(tMode==='daily'){ const d=ensureDaily(); n.textContent=`${d.done.length} of ${d.ids.length} done today · uses every set you've started`; return; }
  n.textContent = tMode==='weak' ? 'Your weakest cases come up more: slow recognition, slow case times, DNFs, misses' : tMode==='deck' ? (tG.size>1 ? 'Every case once before any repeat, in each set' : `${tDeck.length} left before the deck reshuffles`) : 'Every case equally likely'; if (tG.size>1) n.textContent += '. Sets take equal turns'; }
$('#tMode').addEventListener('click', e=>{ const b=e.target.closest('[data-tm]'); if(!b) return; tMode=b.dataset.tm; D.prefs.tMode=tMode; tDeck=[]; save(); renderTMode(); if(tState==='idle') newScramble(); });
$('#tFocusOff').addEventListener('click', ()=>{ tFocus=null; renderTMode(); if(tState==='idle') newScramble(); });
function tPool(){ if(tFocus && BYID[tFocus]) return [BYID[tFocus]];
  if(tMode==='daily'){ const d=ensureDaily(); return d.ids.filter(id=>!d.done.includes(id) && BYID[id]).map(id=>BYID[id]); }
  let l=CASES.filter(c=>tG.has(c.g)&&tSel.has(c.set)); l=l.filter(c=>stPass(c.id,tStatus)); return l; }
// how much a case needs work: slower than your usual, few solves, or DNFs
function caseWeight(c){ const t=kTimes(c.id), nd=need(c, tKind==='alg'?'a':'');
  if((!t || !t.length) && nd.score===null){ const ln = lenOf(c); return 3 * (ln ? Math.min(1.4, Math.max(.85, ln.v)) : 1); }
  let w = Math.min(5, Math.max(.3, Math.pow(nd.score===null ? 1 : nd.score, 2)));
  if(!t || t.length < 3) w += 1;
  if(status(c.id)==='learning') w *= 1.3; else if(status(c.id)==='mastered') w *= 0.7;
  return w; }
function pickCase(l){ const prev=tCase; if(l.length===1) return l[0];
  if(tMode==='daily' && !tFocus) return l.find(c=>c!==prev) || l[0];
  // more than one group: each gets an equal share, whatever its size, and the mode below picks within it
  const gs=[...new Set(l.map(c=>c.g))]; if(gs.length>1){ const g=pickOne(gs.filter(g=>l.some(c=>c.g===g && c!==prev))); l=l.filter(c=>c.g===g); if(l.length===1) return l[0]; }
  if(tMode==='deck'){ const ids=new Set(l.map(c=>c.id)), other=tDeck.filter(id=>BYID[id] && BYID[id].g!==l[0].g && tG.has(BYID[id].g)); tDeck=tDeck.filter(id=>ids.has(id));
    if(!tDeck.length){ tDeck=l.map(c=>c.id); for(let i=tDeck.length-1;i>0;i--){ const j=rnd(i+1); [tDeck[i],tDeck[j]]=[tDeck[j],tDeck[i]]; }
      if(prev && tDeck[tDeck.length-1]===prev.id) [tDeck[0],tDeck[tDeck.length-1]]=[tDeck[tDeck.length-1],tDeck[0]]; }
    const id=tDeck.pop(); tDeck=other.concat(tDeck); return BYID[id]; }
  if(tMode==='random'){ let c; do c=l[rnd(l.length)]; while(c===prev); return c; }
  const av=l.map(c=>avg(c.id)).filter(x=>x!==null), pa=av.length ? av.reduce((a,b)=>a+b,0)/av.length : null;
  const w=l.map(c=>c===prev?0:caseWeight(c)); let r=Math.random()*w.reduce((a,b)=>a+b,0);
  for(let i=0;i<l.length;i++){ r-=w[i]; if(r<=0 && w[i]>0) return l[i]; } return l.find(c=>c!==prev)||l[0]; }
function newScramble(){
  if(tPrac!=='algs') return fsSetup();
  if(tKind==='atk') return atkSetup();
  const l=tPool(); if(!l.length){ tCase=null; if(tState==='idle') $('#tHint').textContent='Nothing to time yet. Check Options.'; $('#tHold').hidden=true; $('#tScr').innerHTML = tMode==='daily' && !tFocus ? '<span class="loading">Today\'s 12 are done. Nice work. Switch modes in Options to keep going, or come back tomorrow for a new list.</span>' : '<span class="loading">No cases match. Pick more sets, or change Cases to include in Options.</span>'; tModeNote(); return; }
  if(tState==='idle') $('#tHint').textContent=HINTS.idle; $('#tScr').closest('.scrbox').classList.remove('keep'); $('#tScrLabel').textContent = tKind==='alg' ? 'Setup' : 'Scramble'; $('#tNext').textContent = tKind==='alg' ? 'New case' : 'New scramble';
  if(tKind==='alg'){ tCase=pickCase(l); tModeNote(); tPair=pracPair(tCase); $('#tScr').textContent=tPair.setup; const th=$('#tHold'); th.hidden=false;
    th.innerHTML=`<b style="color:var(--ink)">${esc(tCase.full)}</b> · then time this alg (${moveCount(tPair.alg)} moves)<code>${esc(tPair.alg)}</code>`; return; }
  if(!prunReady) $('#tScr').innerHTML='<span class="loading sk" role="status">Preparing scrambles…</span>';
  whenReady(()=>{ const l2=tPool(); if(!l2.length) return; tCase=pickCase(l2); tModeNote(); $('#tScr').textContent=caseScramble(variant(tCase));
    const cm=cnPick(), th=$('#tHold'); th.hidden=!cnOn(); th.textContent = cnOn() ? `${holdTxt(cm)}. The ${CNAME[cm.D]} ${tCase.g==='CLL'?'layer':'face'} ends up solved on the bottom.` : ''; });
}
