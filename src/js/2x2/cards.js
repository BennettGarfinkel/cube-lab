// pick which cases come up: a set (or all), any mix of its subsets, and a status filter; tucked in a drawer so the page stays clean

const cardSetsOf = g => SETS.filter(s=>CASES.some(c=>c.g===g && c.set===s)), cardSetLabel = s => SET_NAME[s]||s, cardAllLabel = () => 'All';
let cardG = 'all', cardSt = 'all'; const cardSel = new Set();
const cardFix = () => { if (cardG!=='all' && !GROUPS.includes(cardG)) cardG = 'all'; if (cardG!=='all' && !cardSetsOf(cardG).some(s=>cardSel.has(s))) cardSetsOf(cardG).forEach(s=>cardSel.add(s)); };
function cardLoad(){ const p = D.prefs, old = p.cardPool || '';
  // until you pick, cards come from CLL, or from everything once you've started a case in another group
  cardG = p.cardGroup==='all' || GROUPS.includes(p.cardGroup) ? p.cardGroup : CASES.some(c=>c.g!=='CLL' && D.status[c.id] && D.status[c.id]!=='new') ? 'all' : 'CLL';
  cardSel.clear(); (p.cardSets || (old.startsWith('set:') ? [old.slice(4)] : [])).forEach(s=>{ if (SETS.includes(s)) cardSel.add(s); });
  cardSt = p.cardStatus ? stParse(p.cardStatus) : old==='learning' ? 'learning' : old==='active' ? 'learning,learned' : 'all'; cardFix(); }
cardLoad();
function cardSummary(){ const sets = cardG==='all' ? [] : cardSetsOf(cardG), on = sets.filter(s=>cardSel.has(s));
  $('#cardSummary').textContent = [cardG==='all' ? cardAllLabel() : cardG, cardG==='all' ? '' : on.length===sets.length ? 'All sets' : on.map(cardSetLabel).join(', '), cardSt==='all' ? '' : stLabel(cardSt)].filter(Boolean).join(' · '); }
function renderCardOpts(){ cardFix(); cardSummary();
  $('#cardG').innerHTML = [['all', cardAllLabel()], ...GROUPS.map(g=>[g,g])].map(([v,l])=>`<button aria-pressed="${cardG===v}" data-cgp="${v}">${l}</button>`).join('');
  const sets = cardG==='all' ? [] : cardSetsOf(cardG); $('#cardSets').closest('.dgroup').hidden = sets.length < 2;
  $('#cardSets').innerHTML = sets.length < 2 ? '' : `<button class="chip" aria-pressed="${sets.every(s=>cardSel.has(s))}" data-csall>All</button>` + sets.map(s=>`<button class="chip" aria-pressed="${cardSel.has(s)}" data-cset="${esc(s)}">${esc(cardSetLabel(s))}</button>`).join('');
  $('#cardSt').innerHTML = stChipsHTML(cardSt,'cst'); }
function poolCases(){ let l = cardG==='all' ? CASES : CASES.filter(c=>c.g===cardG && cardSel.has(c.set));
  if (cardSt!=='all') return l.filter(c=>stPass(c.id,cardSt));
  return l; }
const saveCardPrefs = () => { D.prefs.cardGroup = cardG; D.prefs.cardSets = [...cardSel]; D.prefs.cardStatus = cardSt; delete D.prefs.cardPool; save(); renderCardOpts(); nextCard(); };
$('#cardG').addEventListener('click', e=>{ const b=e.target.closest('[data-cgp]'); if(!b) return; cardG=b.dataset.cgp; saveCardPrefs(); });
$('#cardSets').addEventListener('click', e=>{ const sets = cardSetsOf(cardG);
  if (e.target.closest('[data-csall]')){ sets.forEach(s=>cardSel.add(s)); saveCardPrefs(); return; }
  const b=e.target.closest('[data-cset]'); if(!b) return; const s=b.dataset.cset;
  if (cardSel.has(s) && sets.filter(x=>cardSel.has(x)).length>1) cardSel.delete(s); else cardSel.add(s); saveCardPrefs(); });
$('#cardSt').addEventListener('click', e=>{ const b=e.target.closest('[data-cst]'); if(!b) return; cardSt=stToggle(cardSt,b.dataset.cst); saveCardPrefs(); });
let cardCur=null, cardShown=false, cardView=null, cardT0=0, cardRec=null, cardRaf=0, cardArmed=false; const sess={h:0,m:0};
// recent timed cards this session; ✕ deletes the time and takes back the Got it / Missed it
const cardRecent = [];
const cardSessText = () => sess.h+sess.m ? `This session: ${sess.h} right, ${sess.m} missed` : '';
function renderCardRecent(){ const box=$('#cardRecent'); box.hidden = cardMode!=='timed' || !cardRecent.length; if (box.hidden) return;
  box.innerHTML = `<span class="label">Recent cards</span>` + cardRecent.map((e,i)=>{ const c=BYID[e.id]; return `<div class="crow"><span>${esc(c?c.name:e.id)}</span><span class="ct">${e.t.toFixed(2)}s</span><span class="cres" style="color:var(--${e.g==='h'?'good':'bad'})">${e.g==='h'?'Got it':'Missed'}</span><button class="cdel" data-cdel="${i}" aria-label="Delete this card">✕</button></div>`; }).join(''); }
// take back one answer: the tally, the saved time, and (if nothing newer touched this case) its review schedule
function revertCard(e, restore){ const s=D.cards[e.id]; if(s){ s[e.g]=Math.max(0,(s[e.g]||0)-1); if(restore){ s.s=e.prev.s; s.t=e.prev.t; s.l=e.prev.l; for (const k of ['s','t','l']) if (s[k]===undefined) delete s[k]; } if(!s.h && !s.m && !s.t) delete D.cards[e.id]; }
  if(e.kept){ const r=D.recog[e.id]; if(r){ const j=r.lastIndexOf(e.t); if(j>=0) r.splice(j,1); if(!r.length) delete D.recog[e.id]; } }
  sess[e.g]=Math.max(0,sess[e.g]-1); }
$('#cardRecent').addEventListener('click', ev=>{ const b=ev.target.closest('[data-cdel]'); if(!b) return; const i=+b.dataset.cdel, e=cardRecent[i]; if(!e) return;
  revertCard(e, !e.stale && !cardRecent.slice(0,i).some(x=>x.id===e.id)); cardRecent.splice(i,1); save(); renderCardStats(); renderCardRecent(); });
// Self-check: Undo next to the session count takes back the last tap and shows that card again
let cardUndo = null;
function renderCardStats(){ const t = cardSessText(); $('#cardStats').innerHTML = t + (cardUndo && cardMode==='self' ? `${t?' · ':''}<button class="linkbtn" data-cundo>Undo</button>` : ''); }
$('#cardStats').addEventListener('click', ev=>{ if(!ev.target.closest('[data-cundo]') || !cardUndo) return; const e=cardUndo; cardUndo=null;
  revertCard(e, true); save(); cancelAnimationFrame(cardRaf); cardCur=BYID[e.id]; cardShown=true; cardArmed=false; cardRec=null; cardView=e.state; renderCard(); renderCardStats(); });
let cardMode = D.prefs.cardMode==='timed' ? 'timed' : 'self', cardShow = D.prefs.cardShow==='3d' ? '3d' : 'diag', card3dFresh = true;
function renderCardMode(){ $('#cardMode').innerHTML = [['self','Self-check'],['timed','Timed recognition']].map(([v,l])=>`<button aria-pressed="${cardMode===v}" data-cm="${v}">${l}</button>`).join('');
  $('#cardShow').innerHTML = [['diag','Diagram'],['3d','3D']].map(([v,l])=>`<button aria-pressed="${cardShow===v}" data-csh="${v}">${l}</button>`).join('');
  $('#cardModeNote').textContent = cardMode==='timed' ? 'Times how fast you know each case' : ''; if (typeof cardRecent!=='undefined') renderCardRecent(); }
$('#cardMode').addEventListener('click', e=>{ const b=e.target.closest('[data-cm]'); if(!b) return; cardMode=b.dataset.cm; D.prefs.cardMode=cardMode; cardUndo=null; save(); renderCardMode(); renderCardStats(); nextCard(); });
$('#cardShow').addEventListener('click', e=>{ const b=e.target.closest('[data-csh]'); if(!b) return; cardShow=b.dataset.csh; D.prefs.cardShow=cardShow; save(); renderCardMode(); if (typeof cardSummary==='function') cardSummary(); if (cardCur) renderCard(); });
renderCardMode(); renderCardOpts();
function cardTick(){ const el=$('#cardClock'); if(!el || cardShown) return; el.textContent=((performance.now()-cardT0)/1000).toFixed(2); cardRaf=requestAnimationFrame(cardTick); }
function armCard(){ if(!cardCur || cardShown || cardArmed) return; cardArmed=true; renderCard(); }
function revealCard(){ if(!cardCur || cardShown) return; if(cardMode==='timed' && !cardArmed) return armCard(); cancelAnimationFrame(cardRaf); cardRec = cardMode==='timed' ? +((performance.now()-cardT0)/1000).toFixed(2) : null; cardShown=true; CubeLab.flip($('#cardStage'), renderCard); }
const SR_DAYS = [.01, 1, 2, 4, 8, 16, 32];
function pickWeighted(list, avoid){
  const now=Date.now()/1000;
  const w = list.map(c=>{ const s=D.cards[c.id]||{h:0,m:0}; let x=1+1.5*Math.min(s.m,4)/(1+2*(s.s||0))-Math.min(s.h,6)*0.12; if(status(c.id)==='learning') x*=1.6;   // misses count less as your right-in-a-row streak grows
    // spaced repetition: each right answer in a row doubles the wait before a card is due again (1, 2, 4… days); misses reset it
    if(s.t){ const due=(now-s.t)/86400/SR_DAYS[Math.min(s.s||0, SR_DAYS.length-1)]; x *= due<1 ? .2+.8*due : Math.min(3, 1+.5*Math.log2(due)); }
    if(cardMode==='timed'){ const ra=recAvg(c.id); x *= ra===null ? 1.5 : Math.min(2.5, Math.max(.6, ra/1.5)); } return Math.max(.25,x)*(c===avoid&&list.length>1?0:1); });
  let r=Math.random()*w.reduce((a,b)=>a+b,0); for(let i=0;i<list.length;i++){ r-=w[i]; if(r<=0) return list[i]; } return list[list.length-1];
}
function nextCard(){
  const list=poolCases();
  if(!list.length){ cardCur=null; $('#cardStage').innerHTML='<p class="lede" style="text-align:center">No cases match. Mark some as Learning in the Learn tab, or change Options.</p>'; return; }
  cancelAnimationFrame(cardRaf); cardRec=null; cardCur=pickWeighted(list,cardCur); cardShown=false; cardArmed=false; cardView=Cube.apply(cardCur.state, ['U','U2',"U'",'U U U U'][rnd(4)]); card3dFresh=true; renderCard(); cardIn();
}
function cardIn(){ const cs = $('#cardStage'); cs.classList.remove('cardin'); void cs.offsetWidth; cs.classList.add('cardin'); }   // a quick fade, so a new card is noticeable
function renderCard(){
  const c=cardCur, s=cardShown?c.state:cardView;
  const ra = recAvg(c.id);
  if (!cardShown && cardMode==='timed' && !cardArmed){ cancelAnimationFrame(cardRaf);
    $('#cardStage').innerHTML = `<div class="cpic"><div class="big blank" aria-hidden="true">${diagOf(c, Array(24).fill('X'), cardG==='all')}</div></div><div class="ctxt"><p class="lede" style="text-align:center">The case appears when you tap Start, and the clock starts with it.</p><button class="btn" data-g="arm">Start</button></div>`; return; }
  const in3d = cardShow==='3d' && !cardShown;
  $('#cardStage').innerHTML = `<div class="cpic">${cardShown || cardMode!=='timed' ? `<span class="gbadge">${c.g==='Ortega'?'Ortega '+c.set:c.g}</span>` : ''}${in3d ? `<div class="stage3d" id="card3d" aria-label="3D cube, drag to turn it"></div><p class="stats" style="text-align:center;margin:0">Drag to turn it.</p>` : `<div class="big">${diagOf(c, s, cardG==='all')}</div>`}</div><div class="ctxt">
    ${cardShown ? `${cardRec!==null?`<p class="stats" style="text-align:center">Recognized in <b style="color:var(--ink)">${cardRec.toFixed(2)}s</b>${ra?` · your average ${ra.toFixed(2)}s`:''}. Tap Got it only if you named it right.</p>`:''}<h2>${c.name}</h2><div class="alg">${esc(algOf(c))}</div>${alsoOf(c).map(a=>`<div class="alg">${esc(a)}</div>`).join('')}${spot(c,true)}${noteHTML(c)}<p class="rec setup" style="text-align:center">Setup from solved: <code>${esc(setupOf(c))}</code></p><p class="rec" style="text-align:center">Shown in this set's standard hold.</p>
      <div class="row"><button class="btn alt" data-v3="${c.id}">Turn in 3D</button><button class="btn bad" data-g="m">Missed it</button><button class="btn good" data-g="h">Got it</button></div>${statusSeg(c)}`
    : cardMode==='timed'
      ? `<div class="recog" id="cardClock" aria-live="off">0.00</div><p class="lede" style="text-align:center">Tap as soon as you know which case it is (or press space). The top may be turned.</p><button class="btn" data-g="show">I know it</button>`
      : `<span class="hidden-alg">· · · · · · ·</span><p class="lede" style="text-align:center">Name the case and say the algorithm in your head. The top may be turned; find the angle you'd start from.</p><button class="btn" data-g="show">Show answer</button>`}</div>`;
  if (in3d){ OL3D.mount($('#card3d'), s, card3dFresh, true); card3dFresh=false; }
  if (!cardShown && cardMode==='timed'){ cardT0=performance.now(); cancelAnimationFrame(cardRaf); cardRaf=requestAnimationFrame(cardTick); }
}
$('#cardStage').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b) return;
  if(b.dataset.g==='arm'){ armCard(); return; }
  if(b.dataset.g==='show'){ revealCard(); return; }
  const s=D.cards[cardCur.id]||(D.cards[cardCur.id]={h:0,m:0}); const prev={s:s.s,t:s.t,l:s.l}; s[b.dataset.g]++; sess[b.dataset.g]++; s.l=((s.l||'')+b.dataset.g).slice(-10); const nowS=Math.round(Date.now()/1000), gap=s.t ? (nowS-s.t)/86400 : 99;
  // a right answer only stretches the interval if the card was close to due, so drilling it 5 times in one sitting doesn't push it a month out
  s.s = b.dataset.g==='h' ? (gap >= SR_DAYS[Math.min(s.s||0, SR_DAYS.length-1)]*.5 ? (s.s||0)+1 : (s.s||0)) : 0; s.t=nowS;
  const kept = b.dataset.g==='h' && cardRec!==null && cardRec<20; if(kept){ const r=D.recog[cardCur.id]||(D.recog[cardCur.id]=[]); r.push(cardRec); if(r.length>20) r.shift(); }
  if(cardRec!==null){ cardRecent.unshift({id:cardCur.id, g:b.dataset.g, t:cardRec, kept, prev}); if(cardRecent.length>8) cardRecent.pop(); renderCardRecent(); }
  cardUndo = cardRec===null ? {id:cardCur.id, g:b.dataset.g, kept:false, prev, state:cardView} : null; if (cardUndo) cardRecent.forEach(x=>{ if (x.id===cardCur.id) x.stale=true; });
  save();
  touchDay(); save(); renderCardStats(); nextCard(); });
