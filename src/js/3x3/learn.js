// ---- learn ----
// ZBLL sets are long, so each one is split into its corner groups, each headed by the corners alone
function zbGrid(set){ const cs = CASES.filter(c=>c.set===set), subs = [...new Set(cs.map(c=>c.sub))];
  return subs.map((sb,i)=>{ const g = cs.filter(c=>c.sub===sb), a = g.filter(c=>isOn(status(c.id))).length, b = g.filter(c=>status(c.id)==='learning').length;
    return `<div class="zbsub"><div class="zbhead">${topSVG(g[0], g[0].state, {mode:'coll'})}<div><h3>${esc(SET_SHORT[set]||set)} · group ${i+1}</h3><p>${esc(g[0].name)} to ${esc(g[g.length-1].name)} · ${a}/${g.length} learned${b?` · ${b} learning`:''}</p></div></div>
      <div class="grid">${g.map(caseCard).join('')}</div></div>`; }).join(''); }
$('#learnSets').addEventListener('toggle', spotToggle(D, ()=>save()), true);
// Builds on what you know: every set you have on together, only cases you haven't learned yet
function renderKnown(){ const seen = new Set(), list = [];
  for (const c of CASES){ const id = canon(c); if (isOn(status(c.id)) || ['F2L','Adv F2L','ZZ F2L','LSE'].includes(c.g) || seen.has(id)) continue; seen.add(id); list.push({c, id, mine:algOf(c), algs:algList(c)}); }
  $('#learnSets').innerHTML = AlgParts.buildsHTML({pz:'3', res:AlgParts.builds(list, '3', c=>{ const f = freqOf(c); return f ? f.n/f.t : 0; }), pic:c=>diagBtn(c), group:c=>gLab(c.g), note:c=>freqText(c), status:c=>status(c.id)}); }
function renderLearn(){
  $('#learnGroup').innerHTML = GROUPS.map(g=>`<button aria-pressed="${g===learnGroup}" data-g="${g}">${gLab(g)}</button>`).join('');
  const sets = GSETS[learnGroup];
  const zb = isBig(learnGroup);
  if (learnFilter!=='known' && !sets.includes(learnFilter)) learnFilter = zb ? sets[0] : 'All';
  const chip = s => `<button class="chip" aria-pressed="${s===learnFilter}" data-set="${s}">${SET_SHORT[s]||s}</button>`;
  $('#learnFilter').innerHTML = (zb ? '' : chip('All')) + `<button class="chip" aria-pressed="${learnFilter==='known'}" data-set="known">Builds on what you know</button>` + sets.map(chip).join('');
  if (learnFilter==='known' && !learnQ.trim()){ renderKnown(); renderProgress(); return; }
  const show = learnFilter==='All' || learnQ.trim() ? sets : [learnFilter];
  const gi = GROUP_INFO[gLab(learnGroup)];
  $('#learnSets').innerHTML = spotPanel(D, learnGroup, learnGroup==='2-look'?'2-look cases':gLab(learnGroup), gi) + show.map(set=>{
    const si = SET_INFO[set] || {spot:'',hold:''};
    return `<div class="setblock"><div class="sethead"><div><h2>${learnGroup==='2-look'?'2-look · ':gLab(learnGroup)+' · '}${esc(setLabel(set))}</h2><p><b>${learnGroup==='Adv F2L' ? 'When' : 'Spot the set'}:</b> ${si.spot}</p><p><b>${learnGroup==='Adv F2L' ? 'How' : 'Hold'}:</b> ${si.hold}</p></div></div>
      ${learnGroup==='ZBLL' ? zbGrid(set) : `<div class="grid">${CASES.filter(c=>c.set===set).map(caseCard).join('')}</div>`}</div>`;
  }).join('');
  applyLearnQ();
  renderProgress();
}
$('#learnQ').addEventListener('input', e=>{ const was = learnQ.trim(); learnQ = e.target.value; if (!!was !== !!learnQ.trim() && learnFilter!=='All') renderLearn(); else applyLearnQ(); });
$('#learnGroup').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b) return; learnGroup=b.dataset.g; D.prefs[mKey('learnGroup')]=learnGroup; save(); renderLearn(); });
$('#groups').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b || (b.dataset.g===learnGroup && learnFilter!=='known')) return; if (learnFilter==='known') D.prefs.learnFilter = learnFilter = 'All'; learnGroup=b.dataset.g; D.prefs[mKey('learnGroup')]=learnGroup; nxNew=false; save(); renderLearn(); renderProgress(); { const g=$('#learnSets'); g.classList.remove('fadein'); void g.offsetWidth; g.classList.add('fadein'); } });
$('#learnFilter').addEventListener('click', e=>{ const b=e.target.closest('[data-set]'); if(!b) return; learnFilter=b.dataset.set; D.prefs.learnFilter=learnFilter; save(); renderLearn(); { const g=$('#learnSets'); g.classList.remove('fadein'); void g.offsetWidth; g.classList.add('fadein'); } });
$('#learnSets').addEventListener('click', e=>{
  const l=e.target.closest('a.morelink'); if(l){ e.preventDefault(); openCase(l.closest('.case').dataset.id); return; }
  const b=e.target.closest('[data-act]'); if(!b) return; const card=b.closest('.case'), c=BYID[card.dataset.id];
  if (b.dataset.act==='status'){ const nx=NEXT_ST[status(c.id)]; D.status[c.id]=nx; stChanged(c.id); save(); b.className='status '+nx; b.textContent=nx; b.setAttribute('aria-label',`Status for ${c.full}: ${nx}`); renderProgress(); }
});
function refreshCard(card, c){ if(!card) return; const t=document.createElement('div'); t.innerHTML=caseCard(c).trim(); card.replaceWith(t.firstChild); }
