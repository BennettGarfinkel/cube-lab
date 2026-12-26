// ---- Learn: search, group and set buttons, and taps on a case ----
$('#learnQ').addEventListener('input', e=>{ const was = learnQ.trim(); learnQ = e.target.value; if (!!was !== !!learnQ.trim() && learnFilter!=='All') renderLearn(); else applyLearnQ(); });
$('#learnGroup').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b) return; learnGroup=b.dataset.g; D.prefs[mKey('learnGroup')]=learnGroup; save(); renderLearn(); });
$('#groups').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b || b.dataset.g===learnGroup) return; learnGroup=b.dataset.g; D.prefs[mKey('learnGroup')]=learnGroup; nxNew=false; save(); renderLearn(); renderProgress(); { const g=$('#learnSets'); g.classList.remove('fadein'); void g.offsetWidth; g.classList.add('fadein'); } });
$('#learnFilter').addEventListener('click', e=>{ const b=e.target.closest('[data-set]'); if(!b) return; learnFilter=b.dataset.set; D.prefs.learnFilter=learnFilter; save(); renderLearn(); { const g=$('#learnSets'); g.classList.remove('fadein'); void g.offsetWidth; g.classList.add('fadein'); } });
$('#learnSets').addEventListener('toggle', spotToggle(D, ()=>save()), true);
$('#learnSets').addEventListener('click', e=>{
  const lm=e.target.closest('[data-lkmore]'); if(lm){ AlgParts.flipMore(lm.dataset.lkmore); renderLearn(); $('#learnSets [data-lkmore]').focus({preventScroll:true}); return; }
  const l=e.target.closest('a.morelink'); if(l){ e.preventDefault(); openCase(l.closest('.case').dataset.id); return; }
  const b=e.target.closest('[data-act]'); if(!b) return; const card=b.closest('.case'), c=BYID[card.dataset.id];
  if (b.dataset.act==='status'){ const nx=NEXT_ST[status(c.id)]; D.status[c.id]=nx; stChanged(c.id); save(); b.className='status '+nx; b.textContent=nx; b.setAttribute('aria-label',`Status for ${c.full}: ${nx}`); renderProgress(); }
});
// redraw one card in place
function refreshCard(card, c){ if(!card) return; const t=document.createElement('div'); t.innerHTML=caseCard(c).trim(); card.replaceWith(t.firstChild); }
