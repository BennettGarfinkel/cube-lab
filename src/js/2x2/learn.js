// Builds on what you know: every set you have on together, only cases you haven't learned yet
function renderKnown(){ const seen = new Set(), list = [];
  for (const c of CASES){ const id = c.id; if (isOn(status(c.id)) || seen.has(id)) continue; seen.add(id); list.push({c, id, mine:algOf(c), algs:algList(c)}); }
  $('#learnSets').innerHTML = AlgParts.buildsHTML({pz:'2', res:AlgParts.builds(list, '2'), pic:c=>diagBtn(c), group:c=>c.g, note:c=>'', status:c=>status(c.id)}); }
function renderLearn(){
  $('#learnGroup').innerHTML = GROUPS.map(g=>`<button aria-pressed="${g===learnGroup}" data-g="${g}">${g}</button>`).join('');
  const sets = SETS.filter(s=>CASES.some(c=>c.g===learnGroup&&c.set===s));
  if (learnFilter!=='known' && !sets.includes(learnFilter)) learnFilter='All';
  const chip = s => `<button class="chip" aria-pressed="${s===learnFilter}" data-set="${s}">${SET_NAME[s]||s}</button>`;
  $('#learnFilter').innerHTML = chip('All') + `<button class="chip" aria-pressed="${learnFilter==='known'}" data-set="known">Builds on what you know</button>` + sets.map(chip).join('');
  if (learnFilter==='known' && !learnQ.trim()){ renderKnown(); renderProgress(); return; }
  const show = learnFilter==='All' || learnQ.trim() ? sets : [learnFilter];
  const gi = GROUP_INFO[learnGroup];
  $('#learnSets').innerHTML = spotPanel(D, learnGroup, learnGroup, gi) + show.map(set=>{
    const oc = CASES.find(c=>c.g===learnGroup&&c.set===set), ori = oc.state;
    return `<div class="setblock"><div class="sethead">${set==='PBL'?'':caseSVG(ori,'oll')}<div><h2>${learnGroup==='Ortega'?set:learnGroup+' · '+(SET_NAME[set]||set)}</h2><p><b>Spot the set:</b> ${SET_INFO[set].spot}</p><p><b>Hold:</b> ${SET_INFO[set].hold}</p></div></div>
      <div class="grid">${CASES.filter(c=>c.g===learnGroup&&c.set===set).map(caseCard).join('')}</div></div>`;
  }).join('');
  applyLearnQ();
  renderProgress();
}
$('#learnQ').addEventListener('input', e=>{ const was = learnQ.trim(); learnQ = e.target.value; if (!!was !== !!learnQ.trim() && learnFilter!=='All') renderLearn(); else applyLearnQ(); });
$('#learnGroup').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b) return; learnGroup=b.dataset.g; D.prefs.learnGroup=learnGroup; save(); renderLearn(); });
$('#groups').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b || (b.dataset.g===learnGroup && learnFilter!=='known')) return; if (learnFilter==='known') D.prefs.learnFilter = learnFilter = 'All'; learnGroup=b.dataset.g; D.prefs.learnGroup=learnGroup; nxNew=false; save(); renderLearn(); renderProgress(); { const g=$('#learnSets'); g.classList.remove('fadein'); void g.offsetWidth; g.classList.add('fadein'); } });
$('#learnFilter').addEventListener('click', e=>{ const b=e.target.closest('[data-set]'); if(!b) return; learnFilter=b.dataset.set; D.prefs.learnFilter=learnFilter; save(); renderLearn(); { const g=$('#learnSets'); g.classList.remove('fadein'); void g.offsetWidth; g.classList.add('fadein'); } });
$('#learnSets').addEventListener('toggle', e=>{ const d=e.target; if(d.matches && d.matches('details.more') && d.open) fillMore(d.closest('.case')); }, true);
$('#learnSets').addEventListener('click', e=>{
  const al=e.target.closest('[data-alt]'); if(al){ const c=BYID[al.closest('.case').dataset.id]; Viewer.open(c, +al.dataset.alt); return; }
  const mn=e.target.closest('[data-mine]'); if(mn){ const card=mn.closest('.case'), c=BYID[card.dataset.id]; setMine(c, +mn.dataset.mine); refreshCard(card, c, true); return; }
  const b=e.target.closest('[data-act]'); if(!b) return; const card=b.closest('.case'), c=BYID[card.dataset.id];
  if (b.dataset.act==='status'){ const nx=NEXT_ST[status(c.id)]; D.status[c.id]=nx; stChanged(c.id); save(); b.className='status '+nx; b.textContent=nx; renderProgress(); }
  if (b.dataset.act==='savealg'){ const inp=card.querySelector('input[id^="cus-"]'), msg=card.querySelector('.msg:not(.nmsg)'), v=inp.value.trim();
    if(!v){ msg.className='msg err'; msg.textContent='Type an algorithm first.'; return; }
    if(validAlg(c.state,v)){ D.custom[c.id]=v; save(); refreshCard(card, c, true); const m2=document.querySelector(`article[data-id="${c.id}"] .msg:not(.nmsg)`); if(m2){ m2.className='msg ok'; m2.textContent='Saved. It solves this case.'; } }
    else { msg.className='msg err'; msg.textContent="That doesn't solve this case. Check the notation (R U R' U2…)."; } }
  if (b.dataset.act==='resetalg'){ delete D.custom[c.id]; save(); refreshCard(card, c, true); }
  if (b.dataset.act==='savenote'){ const v=card.querySelector('textarea').value.trim().slice(0,400); if(v) D.notes[c.id]=v; else delete D.notes[c.id]; save(); refreshCard(card, c, true);
    const m2=document.querySelector(`article[data-id="${c.id}"] .nmsg`); if(m2){ m2.className='msg nmsg ok'; m2.textContent=v?'Saved.':'Notes cleared.'; } }
});
// redraw one card in place, keeping its details panel open
function refreshCard(card, c, keepOpen){ if(!card) return; const t=document.createElement('div'); t.innerHTML=caseCard(c).trim(); const n=t.firstChild; if(keepOpen){ fillMore(n); } if(keepOpen && n.querySelector('details')) n.querySelector('details').open=true; card.replaceWith(n); }
