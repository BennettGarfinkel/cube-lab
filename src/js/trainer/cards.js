// ---- flashcards: which card comes next, answers, taking one back ----
const cardSessText = () => sess.h+sess.m ? `This session: ${sess.h} right, ${sess.m} missed` : '';
// take back one answer: the tally, the saved time, and (if nothing newer touched this case) its review schedule
function revertCard(e, restore){ const s=D.cards[e.id]; if(s){ s[e.g]=Math.max(0,(s[e.g]||0)-1); if(restore){ s.s=e.prev.s; s.t=e.prev.t; s.l=e.prev.l; for (const k of ['s','t','l']) if (s[k]===undefined) delete s[k]; } if(!s.h && !s.m && !s.t) delete D.cards[e.id]; }
  if(e.kept){ const r=D.recog[e.id]; if(r){ const j=r.lastIndexOf(e.t); if(j>=0) r.splice(j,1); if(!r.length) delete D.recog[e.id]; } }
  sess[e.g]=Math.max(0,sess[e.g]-1); }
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
