// ---- flashcards ----
// pick which cases come up: a set (or all), any mix of its subsets, and a status filter; tucked in a drawer so the page stays clean

const cardSetsOf = g => GSETS[g]||[], cardSetLabel = s => SET_SHORT[s]||s, cardAllLabel = () => { const b = GROUPS.filter(isBig); return b.length > 1 ? 'All but the big sets' : b.length ? 'All but '+gLab(b[0]) : 'All'; };
let cardG = 'PLL', cardSt = 'all'; const cardSel = new Set();
const cardFix = () => { if (cardG!=='all' && !GROUPS.includes(cardG)) cardG = GROUPS[0]; if (cardG!=='all' && !cardSetsOf(cardG).some(s=>cardSel.has(s))) cardSetsOf(cardG).forEach(s=>cardSel.add(s)); };
function cardLoad(){ const p = D.prefs, old = p.cardPool || '';
  const cg = p[mKey('cardGroup')]; cardG = cg==='all' || GROUPS.includes(cg) ? cg : GROUPS[0];
  cardSel.clear(); (p.cardSets || (old.startsWith('set:') ? [old.slice(4)] : [])).forEach(s=>{ if (SETS.includes(s)) cardSel.add(s); });
  cardSt = p.cardStatus ? stParse(p.cardStatus) : old==='learning' ? 'learning' : old==='active' ? 'learning,learned' : 'all'; cardFix(); }
cardLoad();
function cardSummary(){ const sets = cardG==='all' ? [] : cardSetsOf(cardG), on = sets.filter(s=>cardSel.has(s));
  $('#cardSummary').textContent = [cardG==='all' ? cardAllLabel() : gLab(cardG), cardG==='all' ? '' : on.length===sets.length ? 'All sets' : on.map(cardSetLabel).join(', '), cardSt==='all' ? '' : stLabel(cardSt), {top:'Top', iso:'Two sides', '3d':'3D'}[cardViewOf(cardG==='F2L' || cardG==='ZZ F2L' || isLS(cardG))]].filter(Boolean).join(' · '); }
function renderCardOpts(){ cardFix(); cardSummary();
  $('#cardG').innerHTML = [['all', cardAllLabel()], ...GROUPS.map(g=>[g,gLab(g)])].map(([v,l])=>`<button aria-pressed="${cardG===v}" data-cgp="${v}">${l}</button>`).join('');
  const sets = cardG==='all' ? [] : cardSetsOf(cardG); $('#cardSets').closest('.dgroup').hidden = sets.length < 2;
  $('#cardSets').innerHTML = sets.length < 2 ? '' : `<button class="chip" aria-pressed="${sets.every(s=>cardSel.has(s))}" data-csall>All</button>` + sets.map(s=>`<button class="chip" aria-pressed="${cardSel.has(s)}" data-cset="${esc(s)}">${esc(cardSetLabel(s))}</button>`).join('');
  $('#cardSt').innerHTML = stChipsHTML(cardSt,'cst');
  renderCardMode(); }
function poolCases(){ let l = cardG==='all' ? CASES.filter(c=>!isBig(c.g)) : CASES.filter(c=>c.g===cardG && cardSel.has(c.set));
  if (cardSt!=='all') return l.filter(c=>stPass(c.id,cardSt));
  return l; }
const saveCardPrefs = () => { D.prefs[mKey('cardGroup')] = cardG; D.prefs.cardSets = [...cardSel]; D.prefs.cardStatus = cardSt; delete D.prefs.cardPool; save(); renderCardOpts(); nextCard(); if (cardMode==='pick') rdNew(); };
$('#cardG').addEventListener('click', e=>{ const b=e.target.closest('[data-cgp]'); if(!b) return; cardG=b.dataset.cgp; saveCardPrefs(); });
$('#cardSets').addEventListener('click', e=>{ const sets = cardSetsOf(cardG);
  if (e.target.closest('[data-csall]')){ sets.forEach(s=>cardSel.add(s)); saveCardPrefs(); return; }
  const b=e.target.closest('[data-cset]'); if(!b) return; const s=b.dataset.cset;
  if (cardSel.has(s) && sets.filter(x=>cardSel.has(x)).length>1) cardSel.delete(s); else cardSel.add(s); saveCardPrefs(); });
$('#cardSt').addEventListener('click', e=>{ const b=e.target.closest('[data-cst]'); if(!b) return; cardSt=stToggle(cardSt,b.dataset.cst); saveCardPrefs(); });
let cardMap=null, cardCur=null, cardShown=false, cardState=null, cardT0=0, cardRec=null, cardRaf=0, cardArmed=false; const sess={h:0,m:0};
// recent timed cards this session; ✕ deletes the time and takes back the Got it / Missed it
const cardRecent = [];
function renderCardRecent(){ const box=$('#cardRecent'); box.hidden = cardMode!=='timed' || !cardRecent.length; if (box.hidden) return;
  box.innerHTML = `<span class="label">Recent cards</span>` + cardRecent.map((e,i)=>{ const c=BYID[e.id]; return `<div class="crow"><span>${esc(c?c.full:e.id)}</span><span class="ct">${e.t.toFixed(2)}s</span><span class="cres" style="color:var(--${e.g==='h'?'good':'bad'})">${e.g==='h'?'Got it':'Missed'}</span><button class="cdel" data-cdel="${i}" aria-label="Delete this card">✕</button></div>`; }).join(''); }
$('#cardRecent').addEventListener('click', ev=>{ const b=ev.target.closest('[data-cdel]'); if(!b) return; const i=+b.dataset.cdel, e=cardRecent[i]; if(!e) return;
  revertCard(e, !e.stale && !cardRecent.slice(0,i).some(x=>x.id===e.id)); cardRecent.splice(i,1); save(); renderCardStats(); renderCardRecent(); });
// Self-check: Undo next to the session count takes back the last tap and shows that card again
let cardUndo = null;
$('#cardStats').addEventListener('click', ev=>{ if(!ev.target.closest('[data-cundo]') || !cardUndo) return; const e=cardUndo; cardUndo=null;
  revertCard(e, true); save(); cancelAnimationFrame(cardRaf); cardCur=BYID[e.id]; cardShown=true; cardArmed=false; cardRec=null; cardState=e.state; cardMap=e.map; renderCard(); renderCardStats(); });
// modes: Self-check, Timed, and Pick the case (the old Recognition drill); views: top, two sides, or a 3D cube you turn
const cardModeOf = v => ['timed','pick'].includes(v) ? v : 'self', cardViewIs = v => ['iso','3d'].includes(v) ? v : 'top';
let cardMode = cardModeOf(D.prefs.cardMode), cardView = cardViewIs(D.prefs.cardView);
// F2L has no top view, so Top shows two sides there
const cardViewOf = f2l => f2l && cardView==='top' ? 'iso' : cardView;
const CARD_NOTE = {timed:'Times how fast you know each case.', pick:'Pick the case from a list. The clock runs until you answer.'};
function renderCardMode(){ $('#cardMode').innerHTML = [['self','Self-check'],['timed','Timed'],['pick','Pick the case']].map(([v,l])=>`<button aria-pressed="${cardMode===v}" data-cm="${v}">${l}</button>`).join('');
  const f2l = cardG==='F2L' || cardG==='Adv F2L' || cardG==='ZZ F2L' || isLS(cardG), cv = cardViewOf(f2l);
  $('#cardView').innerHTML = [...(f2l ? [] : [['top','Top']]), ['iso','Two sides'], ['3d','3D']].map(([v,l])=>`<button aria-pressed="${cv===v}" data-cv="${v}">${l}</button>`).join('');
  $('#cardModeNote').textContent = CARD_NOTE[cardMode]||''; $('#cardModeNote').hidden = !CARD_NOTE[cardMode];
  $('#cardBox').hidden = cardMode==='pick'; $('#pickBox').hidden = cardMode!=='pick';
  if (typeof cardRecent!=='undefined') renderCardRecent(); }
$('#cardMode').addEventListener('click', e=>{ const b=e.target.closest('[data-cm]'); if(!b) return; cardMode=b.dataset.cm; D.prefs.cardMode=cardMode; cardUndo=null; save(); renderCardMode(); renderCardStats();
  if (cardMode==='pick'){ if (!rd) rdNew(); else renderRd(); rdStats(); renderRdRecent(); } else nextCard(); });
$('#cardView').addEventListener('click', e=>{ const b=e.target.closest('[data-cv]'); if(!b) return; cardView=b.dataset.cv; D.prefs.cardView=cardView; save(); renderCardMode(); cardSummary(); if (cardMode==='pick'){ if (rd) renderRd(); } else if (cardCur) renderCard(); });
renderCardMode(); renderCardOpts();
const SR_DAYS = [.01, 1, 2, 4, 8, 16, 32];
function nextCard(){
  const list=poolCases();
  if(!list.length){ cardCur=null; $('#cardStage').innerHTML='<p class="lede" style="text-align:center">No cases match. Mark some as Learning in the Learn tab, or change Options.</p>'; return; }
  cancelAnimationFrame(cardRaf); cardRec=null; cardCur=pickWeighted(list,cardCur); cardShown=false; cardArmed=false; cardState=Cube.apply(cardCur.state, pickOne(AUF)); cardMap = cnOn() ? pickOne(CN_MAPS) : null; card3d = null; card3dFresh = true; renderCard(); cardIn();
}
const blankState = () => Array(54).fill('X');
let card3d = null, card3dFresh = true;
// the 3D card is a whole cube: F2L solved, the rest of the last layer random, so it looks like a real solve
const stage3dHTML = id => `<div class="stage3d" id="${id}" aria-label="3D cube, drag to turn it"></div><p class="stats" style="text-align:center;margin:0">Drag to turn it.</p>`;
function renderCard(){
  const c=cardCur, s=cardShown?c.state:cardState, view0 = cardViewOf(isF2Lg(c)), view = view0==='3d' && cardShown ? (isF2Lg(c) ? 'iso' : 'top') : view0;
  const ra = recAvg(c.id);
  const pic = st => view==='iso' ? isoSVG(c, st, {cmap:cardMap}) : topSVG(c, st, {arrows:[], cmap:cardMap});
  if (!cardShown && cardMode==='timed' && !cardArmed){ cancelAnimationFrame(cardRaf);
    $('#cardStage').innerHTML = `<div class="cpic"><div class="big blank" aria-hidden="true">${view!=='top'?isoSVG(null, blankState(), {mode:'all'}):topSVG(c, blankState(), {mode:'pll', arrows:[]})}</div></div><div class="ctxt"><p class="lede" style="text-align:center">The case appears when you tap Start, and the clock starts with it.</p><button class="btn" data-g="arm">Start</button></div>`; return; }
  $('#cardStage').innerHTML = `<div class="cpic">${cardShown || cardMode!=='timed' ? `<span class="gbadge">${esc(gLab(c.g))} · ${esc(SET_SHORT[c.set]||c.set)}</span>` : ''}${view==='3d' ? stage3dHTML('card3d') : `<div class="big">${cardShown ? (view==='iso' ? isoSVG(c, c.state, {cmap:cardMap}) : topSVG(c, c.state, {cmap:cardMap})) : pic(s)}</div>`}${cardMap && !cardShown ? `<p class="rec" style="text-align:center">${CNAME[cardMap.D]} cross</p>` : ''}</div><div class="ctxt">
    ${cardShown ? `${cardRec!==null?`<p class="stats" style="text-align:center">Recognized in <b style="color:var(--ink)">${cardRec.toFixed(2)}s</b>${ra?` · your average ${ra.toFixed(2)}s`:''}. Tap Got it only if you named it right.</p>`:''}<h2>${esc(c.full)}</h2><div class="alg">${esc(algOf(c))}</div>${alsoOf(c).map(a=>`<div class="alg">${esc(a)}</div>`).join('')}${spot(c,true)}${noteHTML(c)}<p class="rec setup" style="text-align:center">Setup from solved: <code>${esc(setupOf(c))}</code></p>
      <div class="row"><button class="btn alt" data-v3="${c.id}">Turn in 3D</button><button class="btn bad" data-g="m">Missed it</button><button class="btn good" data-g="h">Got it</button></div>${statusSeg(c)}`
    : cardMode==='timed'
      ? `<div class="recog" id="cardClock" aria-live="off">0.00</div><p class="lede" style="text-align:center">Tap as soon as you know which case it is (or press space). The top may be turned.</p><button class="btn" data-g="show">I know it</button>`
      : `<span class="hidden-alg">· · · · · · ·</span><p class="lede" style="text-align:center">Name the case and say the algorithm in your head. The top may be turned; find the angle you'd start from.</p><button class="btn" data-g="show">Show answer</button>`}</div>`;
  if (view==='3d'){ if (!card3d) card3d = variant(c).map(v=>cardMap ? cardMap[v] : v); Cube3D.mount($('#card3d'), card3d, card3dFresh); card3dFresh = false; }
  if (!cardShown && cardMode==='timed'){ cardT0=performance.now(); cancelAnimationFrame(cardRaf); cardRaf=requestAnimationFrame(cardTick); }
}
$('#cardStage').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b) return;
  if(b.dataset.g==='arm'){ armCard(); return; }
  if(b.dataset.g==='show'){ revealCard(); return; }
  const s=D.cards[cardCur.id]||(D.cards[cardCur.id]={h:0,m:0}); const prev={s:s.s,t:s.t,l:s.l}; s[b.dataset.g]++; sess[b.dataset.g]++; s.l=((s.l||'')+b.dataset.g).slice(-10); const nowS=Math.round(Date.now()/1000), gap=s.t ? (nowS-s.t)/86400 : 99;
  s.s = b.dataset.g==='h' ? (gap >= SR_DAYS[Math.min(s.s||0, SR_DAYS.length-1)]*.5 ? (s.s||0)+1 : (s.s||0)) : 0; s.t=nowS;
  const kept = b.dataset.g==='h' && cardRec!==null && cardRec<20; if(kept){ const r=D.recog[cardCur.id]||(D.recog[cardCur.id]=[]); r.push(cardRec); if(r.length>20) r.shift(); }
  if(cardRec!==null){ cardRecent.unshift({id:cardCur.id, g:b.dataset.g, t:cardRec, kept, prev}); if(cardRecent.length>8) cardRecent.pop(); renderCardRecent(); }
  cardUndo = cardRec===null ? {id:cardCur.id, g:b.dataset.g, kept:false, prev, state:cardState, map:cardMap} : null; if (cardUndo) cardRecent.forEach(x=>{ if (x.id===cardCur.id) x.stale=true; });
  save();
  touchDay(); save(); renderCardStats(); nextCard(); });

