// timer
const LL_SETS = SETS.filter(s=>setKind(s)==='ll');
const tG = new Set((D.prefs.tG||[]).filter(g=>GROUPS.includes(g))), tSel = new Set((D.prefs.tSel||[]).filter(s=>SETS.includes(s)));
if(!tG.size) tG.add('CLL'); if(!tSel.size) LL_SETS.forEach(s=>tSel.add(s));   // every set, until you pick some
// which cases by status: all, learning, learned, or both (older saves had a Learning-only checkbox)
const tStatusOf = () => D.prefs.tStatus ? stParse(D.prefs.tStatus) : (D.prefs.tOnly ? 'learning' : 'all');
let tStatus = tStatusOf();
renderTStatus();
let tCase=null, tState='idle', tStart=0, tRaf=0, tHoldT=0; const tSess=[];
const tReady = true;   // a 2x2 scramble is made on the spot; the 3x3 waits for its worker
function loadSess(){ tSess.length=0; (D.recent||[]).forEach(r=>{ const c=BYID[r.id]; if(c) tSess.push({c, base:r.base, pen:r.pen||'', cur:r.cur, k:r.k||'', ak:r.ak||'', mv:r.mv||0}); }); }
loadSess();
const saveTPrefs = () => { D.prefs.tG=[...tG]; D.prefs.tSel=[...tSel]; D.prefs.tStatus=tStatus; delete D.prefs.tOnly; save(); tSummary(); };
function tSummary(){ const kinds=new Set([...tG].map(g=>g==='Ortega'?'ort':g==='TCLL+'||g==='TCLL-'?'tc':'ll')), st=[...tSel].filter(x=>kinds.has(setKind(x))).map(x=>SET_NAME[x]||x), ml={weak:'Weak first',deck:'Shuffled deck',random:'Random',daily:'Daily'}[tMode]||'';
  const el=$('#tSummary'); if(!el) return; if(tMode==='daily' && !tFocus){ const d=ensureDaily(); el.textContent=`Daily · ${d.done.length} of ${d.ids.length} done`+(cnOn()?' · Color neutral':''); return; } el.textContent=[st.length===SETS.filter(x=>kinds.has(setKind(x))).length ? 'All cases' : st.join(', '), ml, stLabel(tStatus), cnOn()?'Color neutral':''].filter(Boolean).join(' · '); }
let tOpenK = null;
function renderTSets(){ setTimeout(tSummary);
  $('#tGroups').innerHTML = GROUPS.map(g=>`<button class="chip" aria-pressed="${tG.has(g)}" data-g="${g}">${g}</button>`).join('');
  // groups that share their sets (CLL and the EGs) go together. One kind picked: its buttons. More than one: a dropdown for each, opening one at a time
  const kindOf = g => g==='Ortega' ? 'ort' : g==='TCLL+' || g==='TCLL-' ? 'tc' : 'll', kinds = [...new Set(GROUPS.filter(g=>tG.has(g)).map(kindOf))], many = kinds.length > 1; if (!many || !kinds.includes(tOpenK)) tOpenK = null;
  const setsOf = k => SETS.filter(s=>setKind(s)===k), chips = k => `<button class="chip" aria-pressed="${setsOf(k).every(s=>tSel.has(s))}" data-allsets="${k}">All</button>`+setsOf(k).map(s=>`<button class="chip" aria-pressed="${tSel.has(s)}" data-set="${s}">${SET_NAME[s]||s}</button>`).join('');
  $('#tSets').innerHTML = !many ? chips(kinds[0]) : `<div class="tsets"><div class="chips">${kinds.map(k=>{ const n = setsOf(k).filter(s=>tSel.has(s)).length, a = setsOf(k).length;
    return `<button class="tdd${n===a ? '' : ' some'}" data-tdd="${k}" aria-expanded="${tOpenK===k}"><b>${GROUPS.filter(g=>tG.has(g) && kindOf(g)===k).join(', ')}</b> ${n===a ? 'All' : `${n} of ${a}`}<i aria-hidden="true"></i></button>`; }).join('')}</div>${tOpenK ? `<div class="chips" role="group" aria-label="Sets">${chips(tOpenK)}</div>` : ''}</div>`;
}
function fixSets(){ for (const k of ['ll','ort','tc']){ const on=[...tG].some(g=>(g==='Ortega'?'ort':g==='TCLL+'||g==='TCLL-'?'tc':'ll')===k); if (on && ![...tSel].some(s=>setKind(s)===k)) (k==='ort'?ORT_SETS:k==='tc'?TC_SETS:LL_SETS).forEach(s=>tSel.add(s)); } }
fixSets();
$('#tGroups').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b) return; const g=b.dataset.g; if(tG.has(g)&&tG.size>1) tG.delete(g); else tG.add(g); fixSets(); tFocus=null; renderTMode(); renderTSets(); saveTPrefs(); newScramble(); });
$('#tSets').addEventListener('click', e=>{ const dd=e.target.closest('[data-tdd]'), al=e.target.closest('[data-allsets]'); if(dd){ tOpenK = tOpenK===dd.dataset.tdd ? null : dd.dataset.tdd; renderTSets(); return; }
  if(al){ SETS.filter(s=>setKind(s)===al.dataset.allsets).forEach(s=>tSel.add(s)); tFocus=null; renderTMode(); renderTSets(); saveTPrefs(); newScramble(); return; }
  const b=e.target.closest('[data-set]'); if(!b) return; const s=b.dataset.set; if(tSel.has(s) && [...tSel].filter(x=>setKind(x)===setKind(s)).length>1) tSel.delete(s); else tSel.add(s); tFocus=null; renderTMode(); renderTSets(); saveTPrefs(); newScramble(); });
$('#tStatus').addEventListener('click', e=>{ const b=e.target.closest('[data-ts]'); if(!b) return; tStatus=stToggle(tStatus,b.dataset.ts); renderTStatus(); saveTPrefs(); if(tState==='idle'||tState==='stopped') newScramble(); });
$('#tNext').addEventListener('click', e=>{ e.currentTarget.blur(); if(tState==='idle'){ atkShuf = tKind==='atk'; newScramble(); atkShuf=false; } });
let tMode = ['weak','deck','random','daily'].includes(D.prefs.tMode) ? D.prefs.tMode : 'weak', tDeck = [], tFocus = null;
let tKind = ['alg','atk'].includes(D.prefs.tKind) ? D.prefs.tKind : 'scr', tPair = null;
let tPrac = D.prefs.tPrac==='first' ? 'first' : 'algs', fsGoal = D.prefs.fsGoal==='face' ? 'face' : 'layer', fsLast = null;
const PRO_TPS = 13;
// the setup and the alg it pairs with, so the alg solves exactly what the setup builds
function algPair(c, alg){ alg = alg || algOf(c); const l=algList(c), i=l.findIndex(x=>x.alg===alg); if(i>=0 && l[i].setup) return {setup:l[i].setup, alg:l[i].alg, ak:alg}; const a=fitAlg(c.state, alg, c.set); return {setup:setupFor(c.state,a), alg:a, ak:alg}; }
$('#tKind').addEventListener('click', e=>{ const b=e.target.closest('[data-tk]'); if(!b || (tState!=='idle' && tState!=='stopped')) return; tKind=b.dataset.tk; D.prefs.tKind=tKind; save(); renderTKind(); renderTRes(); newScramble(); });
$('#tMode').addEventListener('click', e=>{ const b=e.target.closest('[data-tm]'); if(!b) return; tMode=b.dataset.tm; D.prefs.tMode=tMode; tDeck=[]; save(); renderTMode(); if(tState==='idle') newScramble(); });
$('#tFocusOff').addEventListener('click', ()=>{ tFocus=null; renderTMode(); if(tState==='idle') newScramble(); });
function tPool(){ if(tFocus && BYID[tFocus]) return [BYID[tFocus]];
  if(tMode==='daily'){ const d=ensureDaily(); return d.ids.filter(id=>!d.done.includes(id) && BYID[id]).map(id=>BYID[id]); }
  let l=CASES.filter(c=>tG.has(c.g)&&tSel.has(c.set)); l=l.filter(c=>stPass(c.id,tStatus)); return l; }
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
// what the scramble leaves done, for each set, and which part is the case
const doneNote = (c, top, bot) => c.g==='CLL' ? `The ${bot} layer ends up solved on the bottom, and the top corners are the case.` : c.g==='TCLL+' || c.g==='TCLL-' ? `The ${bot} layer ends up on the bottom, solved except for one twisted corner at the front-right. That corner and the top are the case.` : c.set==='PBL' ? `The top ends up all ${top} and the bottom all ${bot}. The case is the order of the corners in both layers.` : c.set==='OLL' ? `The bottom ends up all ${bot}, but its sides may not match yet. The case is which way the top corners face.` : `The bottom ends up all ${bot}, with two ${c.g==='EG-2' ? 'diagonal' : 'side by side'} corners swapped. The top corners are the case.`;
function newScramble(){
  if(tPrac!=='algs') return fsSetup();
  if(tKind==='atk') return atkSetup();
  const l=tPool(); if(!l.length){ tCase=null; if(tState==='idle') $('#tHint').textContent='Nothing to time yet. Check Options.'; $('#tHold').hidden=true; $('#tScr').innerHTML = tMode==='daily' && !tFocus ? '<span class="loading">Today\'s 12 are done. Nice work. Switch modes in Options to keep going, or come back tomorrow for a new list.</span>' : '<span class="loading">No cases match. Pick more sets, or change Cases to include in Options.</span>'; tModeNote(); return; }
  if(tState==='idle') $('#tHint').textContent=HINTS.idle; $('#tScr').closest('.scrbox').classList.remove('keep'); $('#tScrLabel').textContent = tKind==='alg' ? 'Setup' : 'Scramble'; $('#tNext').textContent = tKind==='alg' ? 'New case' : 'New scramble';
  if(tKind==='alg'){ tCase=pickCase(l); tModeNote(); tPair=pracPair(tCase); $('#tScr').textContent=tPair.setup; const th=$('#tHold'); th.hidden=false;
    th.innerHTML=`<b style="color:var(--ink)">${esc(tCase.full)}</b> · from solved, yellow on top, green in front. Then time this alg (${moveCount(tPair.alg)} moves)<code>${algHTML(tPair.alg)}</code>`; return; }
  if(!prunReady) $('#tScr').innerHTML='<span class="loading sk" role="status">Preparing scrambles…</span>';
  whenReady(()=>{ const l2=tPool(); if(!l2.length) return; tCase=pickCase(l2); tModeNote(); $('#tScr').textContent=caseScramble(variant(tCase));
    const cm=cnPick(), th=$('#tHold'); th.hidden=false; th.textContent = `${holdTxt(cm)}. ${doneNote(tCase, CNAME[cm.U], CNAME[cm.D])}`; });
}
