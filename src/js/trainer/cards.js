// ---- flashcards: which card comes next, answers, taking one back ----
// Sets, under Cases from. One group: its sets. All: a dropdown for each group, opening one at a time; what's turned off there is
// kept on its own (cardOff, as group:set), so it never changes what a single group has picked
const cardOff = new Set(); let cardOpen = null;
const cardAllGs = () => GROUPS.filter(g=>!isBig(g) && cardSetsOf(g).length > 1), cardOnIn = g => cardSetsOf(g).filter(s=>!cardOff.has(g+':'+s));
const cardAllNote = () => cardAllGs().filter(g=>cardOnIn(g).length < cardSetsOf(g).length).map(g=>`${gLab(g)} ${cardOnIn(g).length} of ${cardSetsOf(g).length}`).join(', ');
function renderCardSets(){ const box = $('#cardSets'), all = cardG==='all', gs = all ? cardAllGs() : [], sets = all ? [] : cardSetsOf(cardG); box.closest('.dgroup').hidden = all ? !gs.length : sets.length < 2; if (!gs.includes(cardOpen)) cardOpen = null;
  const chips = (l, on, g) => `<button class="chip" aria-pressed="${l.every(on)}" data-csall="${esc(g)}">All</button>` + l.map(s=>`<button class="chip" aria-pressed="${on(s)}" data-cset="${esc(s)}">${esc(cardSetLabel(s))}</button>`).join('');
  box.innerHTML = !all ? (sets.length < 2 ? '' : chips(sets, s=>cardSel.has(s), '')) : `<div class="tsets"><div class="chips">${gs.map(g=>{ const n = cardOnIn(g).length, a = cardSetsOf(g).length;
    return `<button class="tdd${n===a ? '' : ' some'}" data-ctdd="${esc(g)}" aria-expanded="${cardOpen===g}"><b>${esc(gLab(g))}</b> ${n===a ? 'All' : `${n} of ${a}`}<i aria-hidden="true"></i></button>`; }).join('')}</div>${cardOpen ? `<div class="chips" role="group" aria-label="${esc(gLab(cardOpen))} sets">${chips(cardSetsOf(cardOpen), s=>!cardOff.has(cardOpen+':'+s), cardOpen)}</div>` : ''}</div>`; }
$('#cardSets').addEventListener('click', e=>{ const dd = e.target.closest('[data-ctdd]'); if (dd){ cardOpen = cardOpen===dd.dataset.ctdd ? null : dd.dataset.ctdd; renderCardSets(); return; }
  const all = e.target.closest('[data-csall]'), b = e.target.closest('[data-cset]'); if (!all && !b) return;
  if (cardG==='all'){ const g = cardOpen; if (!g) return; if (all) cardSetsOf(g).forEach(s=>cardOff.delete(g+':'+s)); else { const k = g+':'+b.dataset.cset; if (cardOff.has(k)) cardOff.delete(k); else if (cardOnIn(g).length > 1) cardOff.add(k); } saveCardPrefs(); return; }
  const sets = cardSetsOf(cardG); if (all) sets.forEach(s=>cardSel.add(s)); else { const s = b.dataset.cset; if (cardSel.has(s) && sets.filter(x=>cardSel.has(x)).length>1) cardSel.delete(s); else cardSel.add(s); } saveCardPrefs(); });
const cardSessText = () => sess.h+sess.m ? `This session: ${sess.h} right, ${sess.m} missed` : '';
// take back one answer: the tally, the saved time, and (if nothing newer touched this case) its review schedule
function revertCard(e, restore){ const s=D.cards[e.id]; if(s){ s[e.g]=Math.max(0,(s[e.g]||0)-1); if(restore){ s.s=e.prev.s; s.t=e.prev.t; s.l=e.prev.l; for (const k of ['s','t','l']) if (s[k]===undefined) delete s[k]; } if(!s.h && !s.m && !s.t) delete D.cards[e.id]; }
  if(e.kept){ const r=D.recog[e.id]; if(r){ const j=r.lastIndexOf(e.t); if(j>=0) r.splice(j,1); if(!r.length) delete D.recog[e.id]; } }
  sess[e.g]=Math.max(0,sess[e.g]-1); }
// ✕ on a recent timed card, with Undo. keepCase: a case's flashcard record and times as they are now, and a way to put them back
const keepCase = id => { const was = JSON.stringify([D.cards[id], D.recog[id]].map(x=>x||null)); return ()=>{ const [c, r] = JSON.parse(was); if (c) D.cards[id] = c; if (r) D.recog[id] = r; }; };
function delCard(i){ const e = cardRecent[i], back = keepCase(e.id);
  revertCard(e, !e.stale && !cardRecent.slice(0,i).some(x=>x.id===e.id)); cardRecent.splice(i,1); save(); renderCardStats(); renderCardRecent();
  Toast.show(`Deleted ${BYID[e.id] ? BYID[e.id].full : e.id} · ${e.t.toFixed(2)}s`, ()=>{ back(); sess[e.g]++; cardRecent.splice(Math.min(i, cardRecent.length), 0, e); save(); renderCardStats(); renderCardRecent(); }); }
// the Clear buttons on the most missed lists: what comes back joins anything missed since
const addBack = (now, was) => { for (const [k, n] of Object.entries(was || {})) now[k] = (now[k]||0) + n; return now; };
function renderCardStats(){ const t = cardSessText(); $('#cardStats').innerHTML = t + (cardUndo && cardMode==='self' ? `${t?' · ':''}<button class="linkbtn" data-cundo>Undo</button>` : ''); }
function cardTick(){ const el=$('#cardClock'); if(!el || cardShown) return; el.textContent=((performance.now()-cardT0)/1000).toFixed(2); cardRaf=requestAnimationFrame(cardTick); }
function armCard(){ if(!cardCur || cardShown || cardArmed) return; cardArmed=true; renderCard(); }
function revealCard(){ if(!cardCur || cardShown) return; if(cardMode==='timed' && !cardArmed) return armCard(); cancelAnimationFrame(cardRaf); cardRec = cardMode==='timed' ? +((performance.now()-cardT0)/1000).toFixed(2) : null; cardShown=true; CubeLab.flip($('#cardStage'), renderCard); }
function pickWeighted(list, avoid){
  const now=Date.now()/1000;
  const w = list.map(c=>{ const s=D.cards[c.id]||{h:0,m:0}; let x=1+1.5*Math.min(s.m,4)/(1+2*(s.s||0))-Math.min(s.h,6)*0.12; if(status(c.id)==='learning') x*=1.6;   // misses count less as your right-in-a-row streak grows
    // spaced repetition: each right answer in a row doubles the wait before a card is due again (1, 2, 4… days); misses reset it
    if(s.t){ const due=(now-s.t)/86400/SR_DAYS[Math.min(s.s||0, SR_DAYS.length-1)]; x *= due<1 ? .2+.8*due : Math.min(3, 1+.5*Math.log2(due)); }
    if(cardMode==='timed'){ const ra=recAvg(c.id); x *= ra===null ? 1.5 : Math.min(2.5, Math.max(.6, ra/1.5)); } return Math.max(.25,x)*(c===avoid&&list.length>1?0:1); });
  let r=Math.random()*w.reduce((a,b)=>a+b,0); for(let i=0;i<list.length;i++){ r-=w[i]; if(r<=0) return list[i]; } return list[list.length-1];
}
function cardIn(){ const cs = $('#cardStage'); cs.classList.remove('cardin'); void cs.offsetWidth; cs.classList.add('cardin'); }   // a quick fade, so a new card is noticeable
