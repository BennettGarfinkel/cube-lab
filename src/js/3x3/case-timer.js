// ---- case timer ----
const tG = new Set((D.prefs.tG||[]).filter(g=>GROUPS.includes(g))), tSel = new Set((D.prefs.tSel||[]).filter(s=>SETS.includes(s)));
if(!tG.size) tG.add(GROUPS[0]);
function fixSets(){ for (const g of GROUPS){ if (!tG.has(g)) continue; if (!GSETS[g].some(s=>tSel.has(s))) GSETS[g].forEach(s=>tSel.add(s)); } }
fixSets();
const tStatusOf = () => D.prefs.tStatus ? stParse(D.prefs.tStatus) : 'all';
let tStatus = tStatusOf();
renderTStatus();
let tCase=null, tState='idle', tStart=0, tRaf=0, tHoldT=0, tGen=0, tReady=false; const tSess=[];
function loadSess(){ tSess.length=0; (D.recent||[]).forEach(r=>{ const c=BYID[r.id]; if(c && caseOn(c)) tSess.push({c, base:r.base, pen:r.pen||'', cur:r.cur, k:r.k||'', ak:r.ak||'', mv:r.mv||0}); }); }
loadSess();
let tMode = ['weak','deck','random','daily'].includes(D.prefs.tMode) ? D.prefs.tMode : 'weak', tDeck = [], tFocus = null;
let tKind = ['alg','atk'].includes(D.prefs.tKind) ? D.prefs.tKind : 'scr', tPair = null;
// what the Drill tab can practice besides algs: CFOP's cross and F2L, or Roux's EOLR and EOLRb (when they're on)
const pracOK = v => isZZ() ? ['eoc','zf2l'].includes(v) : isRoux() ? ['fb','sb','f2b'].includes(v) || (eolrOn() && ['eolr','eolrb'].includes(v)) : ['cross','f2l'].includes(v);
const isB = k => k==='fb' || k==='sb' || k==='f2b', isFB = k => k==='fb' || k==='f2b';   // f2b: both blocks in one go. isFB: starts from a full scramble
const B_NAME = {fb:'First block', sb:'Second block', f2b:'Both blocks'};
const isL = k => k==='eolr' || k==='eolrb';
let tPrac = pracOK(D.prefs.tPrac) ? D.prefs.tPrac : 'algs', pracLast = null;
const saveTPrefs = () => { D.prefs.tG=[...tG, ...(D.prefs.tG||[]).filter(g=>!tG.has(g) && ALL_GROUPS.includes(g) && !GROUPS.includes(g))]; D.prefs.tSel=[...tSel]; D.prefs.tStatus=tStatus; save(); tSummary(); };
function tSummary(){ const st=[...tSel].filter(s=>tG.has(SET_G[s])), ml={weak:'Weak first',deck:'Shuffled deck',random:'Random',daily:'Daily'}[tMode]||'';
  const el=$('#tSummary'); if(!el) return; if(tMode==='daily' && !tFocus){ const d=ensureDaily(); el.textContent=`Daily · ${d.done.length} of ${d.ids.length} done`; return; }
  const some = GROUPS.filter(g=>tG.has(g) && !GSETS[g].every(s=>tSel.has(s)));   // the groups themselves show above
  el.textContent=[some.length ? some.map(g=>{ const on = GSETS[g].filter(s=>tSel.has(s)); return tG.size>1 ? `${gLab(g)} ${on.length} of ${GSETS[g].length}` : on.map(s=>SET_SHORT[s]||s).join(', '); }).join(', ') : 'All cases', ml, stLabel(tStatus)].filter(Boolean).join(' · '); }
let tOpenG = null;   // whose subsets are showing
function renderTSets(){ setTimeout(tSummary);
  $('#tGroups').innerHTML = GROUPS.map(g=>`<button class="chip" aria-pressed="${tG.has(g)}" data-g="${g}">${gLab(g)}</button>`).join('');
  // one group picked: its subsets. More than one: a dropdown for each, opening one at a time, as the buttons for all of them are a lot
  const gs = GROUPS.filter(g=>tG.has(g) && GSETS[g].length > 1), many = tG.size > 1; $('#tSetsBox').hidden = !gs.length;
  if (!gs.includes(tOpenG)) tOpenG = null;
  const chips = g => `<div class="chips" id="tSub" role="group" aria-label="${gLab(g)} sets"><button class="chip" aria-pressed="${GSETS[g].every(s=>tSel.has(s))}" data-allsets="${g}">All</button>${GSETS[g].map(s=>`<button class="chip" aria-pressed="${tSel.has(s)}" data-set="${s}">${SET_SHORT[s]||s}</button>`).join('')}</div>`;
  $('#tSets').innerHTML = !many ? gs.map(chips).join('') : `<div class="chips">${gs.map(g=>{ const n = GSETS[g].filter(s=>tSel.has(s)).length, all = n===GSETS[g].length;
    return `<button class="tdd${all ? '' : ' some'}" data-tdd="${g}" aria-expanded="${tOpenG===g}"><b>${gLab(g)}</b> ${all ? 'All' : `${n} of ${GSETS[g].length}`}<i aria-hidden="true"></i></button>`; }).join('')}</div>${tOpenG ? chips(tOpenG) : ''}`;
  { const b = GROUPS.filter(g=>isBig(g) && tG.has(g)); $('#tZBRow').hidden = !b.length || tStatus!=='all'; $('#tZBRow span').textContent = `Include new ${b.map(gLab).join(' and ')} cases`; } $('#tZBAll').checked = !!D.prefs.zbAll;
}
$('#tGroups').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b) return; const g=b.dataset.g; if(tG.has(g)&&tG.size>1) tG.delete(g); else tG.add(g); fixSets(); tFocus=null; renderTMode(); renderTSets(); saveTPrefs(); newScramble(); });
$('#tSets').addEventListener('click', e=>{ const dd=e.target.closest('[data-tdd]'); if(dd){ const g=dd.dataset.tdd; tOpenG = tOpenG===g ? null : g; renderTSets(); const n=$(`#tSets [data-tdd="${g}"]`); if(n) n.focus({preventScroll:true}); return; }
  const all=e.target.closest('[data-allsets]'); if(all){ GSETS[all.dataset.allsets].forEach(s=>tSel.add(s)); tFocus=null; renderTMode(); renderTSets(); saveTPrefs(); newScramble(); return; }
  const b=e.target.closest('[data-set]'); if(!b) return; const s=b.dataset.set, g=SET_G[s]; if(tSel.has(s) && GSETS[g].filter(x=>tSel.has(x)).length>1) tSel.delete(s); else tSel.add(s); tFocus=null; renderTMode(); renderTSets(); saveTPrefs(); newScramble(); });
$('#tZBAll').addEventListener('change', ()=>{ D.prefs.zbAll = $('#tZBAll').checked; tFocus=null; renderTMode(); saveTPrefs(); if(tState==='idle'||tState==='stopped') newScramble(); });
$('#tStatus').addEventListener('click', e=>{ const b=e.target.closest('[data-ts]'); if(!b) return; tStatus=stToggle(tStatus,b.dataset.ts); renderTStatus(); renderTSets(); saveTPrefs(); if(tState==='idle'||tState==='stopped') newScramble(); });
$('#tNext').addEventListener('click', e=>{ e.currentTarget.blur(); if(tState==='idle'){ atkShuf = tKind==='atk'; newScramble(); atkShuf=false; } });
const PRO_TPS = 12;
function algPair(c, alg){ alg = alg || algOf(c); const a = fitAlg(c, alg); return {setup:setupFor(c, a), alg:a, ak:alg}; }
$('#tKind').addEventListener('click', e=>{ const b=e.target.closest('[data-tk]'); if(!b || (tState!=='idle' && tState!=='stopped')) return; tKind=b.dataset.tk; D.prefs.tKind=tKind; save(); renderTKind(); renderTRes(); newScramble(); });
$('#tMode').addEventListener('click', e=>{ const b=e.target.closest('[data-tm]'); if(!b) return; tMode=b.dataset.tm; D.prefs.tMode=tMode; tDeck=[]; save(); renderTMode(); if(tState==='idle') newScramble(); });
$('#tFocusOff').addEventListener('click', ()=>{ tFocus=null; renderTMode(); if(tState==='idle') newScramble(); });
function tPool(){ if(tFocus && BYID[tFocus]) return [BYID[tFocus]];
  if(tMode==='daily'){ const d=ensureDaily(); return d.ids.filter(id=>!d.done.includes(id) && BYID[id]).map(id=>BYID[id]); }
  return zbStarted(CASES.filter(c=>tG.has(c.g)&&tSel.has(c.set)).filter(c=>stPass(c.id,tStatus))); }
// ZBLL is 472 cases (and ZBLS 302), so only the ones you've started come up, unless none are, or you ask for the rest (or pick statuses yourself)
const startedCase = c => status(c.id)!=='new' || (D.times[c.id]||[]).length > 0;
function zbStarted(l){ if (D.prefs.zbAll || tStatus!=='all') return l; const on = new Set(l.filter(c=>isBig(c.g) && startedCase(c)).map(c=>c.g)); return on.size ? l.filter(c=>!on.has(c.g) || startedCase(c)) : l; }
function pickCase(l){ const prev=tCase; if(l.length===1) return l[0];
  if(tMode==='daily' && !tFocus) return l.find(c=>c!==prev) || l[0];
  // more than one group: each gets an equal share, whatever its size, and the mode below picks within it
  const gs=[...new Set(l.map(c=>c.g))]; if(gs.length>1){ const g=pickOne(gs.filter(g=>l.some(c=>c.g===g && c!==prev))); l=l.filter(c=>c.g===g); if(l.length===1) return l[0]; }
  if(tMode==='deck'){ const ids=new Set(l.map(c=>c.id)), other=tDeck.filter(id=>BYID[id] && BYID[id].g!==l[0].g && tG.has(BYID[id].g)); tDeck=tDeck.filter(id=>ids.has(id));
    if(!tDeck.length){ tDeck=l.map(c=>c.id); for(let i=tDeck.length-1;i>0;i--){ const j=rnd(i+1); [tDeck[i],tDeck[j]]=[tDeck[j],tDeck[i]]; }
      if(prev && tDeck[tDeck.length-1]===prev.id) [tDeck[0],tDeck[tDeck.length-1]]=[tDeck[tDeck.length-1],tDeck[0]]; }
    const id=tDeck.pop(); tDeck=other.concat(tDeck); return BYID[id]; }
  if(tMode==='random'){ let c; do c=l[rnd(l.length)]; while(c===prev); return c; }
  const w=l.map(c=>c===prev?0:caseWeight(c)); let r=Math.random()*w.reduce((a,b)=>a+b,0);
  for(let i=0;i<l.length;i++){ r-=w[i]; if(r<=0 && w[i]>0) return l[i]; } return l.find(c=>c!==prev)||l[0]; }
const cap = w => w[0].toUpperCase()+w.slice(1);
// last layer cases: what is done after the scramble, and which part is the case
const lastNote = (c, top, bot) => { const f2l = `F2L ends up solved with ${bot} on the bottom`;
  if (c.g==='PLL' || (c.g==='2-look' && c.goal!=='oll' && c.goal!=='eo')) return `F2L and OLL end up solved, so ${bot} is on the bottom and the top is all ${top}. Only the order of the top ${c.goal==='cp' ? 'corners is the case; the edges may still need fixing after' : c.set==='Edges only' || c.set==='Permute edges' ? 'edges is the case' : 'pieces is the case'}.`;
  if (c.g==='ZBLL') return `${f2l} and every top edge showing ${top}. The case is the rest of the top: which way the corners face, and the order of every piece.`;
  if (c.g==='COLL') return `${f2l} and every top edge showing ${top}. The top corners are the case; the edges may still need fixing after.`;
  if (c.g==='2-look') return c.goal==='eo' ? `${f2l}. The case is which top edges show ${top}; the corners come next.` : `${f2l} and every top edge showing ${top}. The case is which way the top corners face.`;
  return `${f2l}. The case is where ${top} shows on the top layer; the order of the pieces doesn't matter yet.`; };
const holdNote = (c, m) => { m = m || CN_MAPS[0]; const hold = `${cap(CNAME[m.U])} on top, ${CNAME[m.F]} in front.`; if (c.g==='WV' || c.g==='SV') return `${hold} The last pair goes in at the front-right, and every top corner ends up ${CNAME[m.U]} on top.`; if (c.g==='ZBLS') return `${hold} The last pair goes in at the front-right, and every top edge ends up ${CNAME[m.U]} on top. The top corners don't matter yet.`; if (c.g==='Adv F2L') return `${hold} The ${CNAME[m.D]} cross stays on the bottom; ${c.goal==='f2l3' ? 'three slots end up solved and the spare one stays open.' : c.goal==='eo' ? 'all four slots end up solved, with every top edge showing ' + CNAME[m.U] + '.' : 'all four slots end up solved.'}`; if (isLS(c.g)) return `${hold} Three pairs are in and every edge is oriented. ` + ({OCLS:'The last pair goes in at the front-right, and every top corner ends up ' + CNAME[m.U] + ' on top.', CPLS:'The last pair goes in at the front-right, and the top corners end up in the right order.', TSLE:'The edge goes in at the front-right, and every corner ends up oriented.', TTLL:'Only the front-right corner and the top are left, and the alg solves both.'})[c.g]; if (c.g==='ZZ F2L') return `${hold} The ${CNAME[m.D]} cross is done and every edge is oriented, so no F or B turns needed. The front-right pair is the case${c.goal==='zf' ? '; the other three slots end up solved' : '; the slot it sits in stays open'}.`; return c.g==='F2L' ? `${hold} The ${CNAME[m.D]} cross and three slots end up solved; the front-right pair is the case.` : c.goal==='cmll' ? `${hold} Both blocks end up solved, one on each side, with ${CNAME[m.D]} on the bottom. The top corners are the case; the top edges and middle slice stay mixed up.` : c.goal==='cmo' ? `${hold} Both blocks end up solved, one on each side, with ${CNAME[m.D]} on the bottom. The case is which way the top corners face; everything else on top stays mixed up.` : c.g==='LSE' ? `${hold} Both blocks and the top corners end up solved (the corners may need a U turn); the last six edges are the case. If the scramble ends with x or x', do that turn too.` : `${hold} ${lastNote(c, CNAME[m.U], CNAME[m.D])}`; };
function newScramble(){
  const my = ++tGen; dr = null; $('#tBox').classList.remove('ready'); tCubeShow();
  if(tPrac!=='algs') return pracSetup(my);
  if(tKind==='atk'){ tReady=true; return atkSetup(); }
  const l=tPool(); if(!l.length){ tCase=null; if(tState==='idle') $('#tHint').textContent='Nothing to time yet. Check Options.'; $('#tHold').hidden=true; $('#tScr').innerHTML = tMode==='daily' && !tFocus ? '<span class="loading">Today\'s 12 are done. Nice work. Switch modes in Options to keep going, or come back tomorrow for a new list.</span>' : '<span class="loading">No cases match. Pick more sets, or change Cases to include in Options.</span>'; tModeNote(); return; }
  if(tState==='idle') $('#tHint').textContent=HINTS.idle; $('#tScr').closest('.scrbox').classList.remove('keep'); $('#tScrLabel').textContent = tKind==='alg' ? 'Setup' : 'Scramble'; $('#tNext').textContent = tKind==='alg' ? 'New case' : 'New scramble';
  tCase=pickCase(l); tModeNote(); tReady=false;
  if(tKind==='alg'){ tReady=true; tPair=pracPair(tCase); $('#tScr').textContent=tPair.setup; const th=$('#tHold'); th.hidden=false;
    th.innerHTML=`<b style="color:var(--ink)">${esc(tCase.full)}</b> · from solved, yellow on top, green in front. Then time this alg (${moveCount(tPair.alg)} moves)<code>${algHTML(tPair.alg)}</code>`; return; }
  const c = tCase; $('#tScr').innerHTML='<span class="loading sk" role="status">'+(Scr.ready?'Building a scramble…':'Preparing scrambles…')+'</span>'; $('#tHold').hidden=true;
  const hm = cnOn() ? pickOne(CN_MAPS) : null;
  scrFor(variant(c)).then(scr=>{ if (my!==tGen) return; if (!scr){ $('#tScr').innerHTML='<span class="loading">Couldn\'t build that scramble. Tap New scramble.</span>'; return; }
    tReady=true; $('#tScr').textContent = scr; const th=$('#tHold'); th.hidden=false; th.textContent = holdNote(c, hm); });
}
