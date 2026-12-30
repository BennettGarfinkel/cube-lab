// ---- learn ----
// ZBLL sets are long, so each one is split into its corner groups, each headed by the corners alone. ZBLS goes by F2L case, headed by the pair
function zbGrid(set){ const cs = CASES.filter(c=>c.set===set), subs = [...new Set(cs.map(c=>c.sub))], zs = set.startsWith('ZBLS');
  return subs.map((sb,i)=>{ const g = cs.filter(c=>c.sub===sb), a = g.filter(c=>isOn(status(c.id))).length, b = g.filter(c=>status(c.id)==='learning').length;
    return `<div class="zbsub"><div class="zbhead">${zs ? isoSVG(g[0], g[0].state, {mode:'f2l'}) : topSVG(g[0], g[0].state, {mode:'coll'})}<div><h3>${zs ? `F2L ${sb}` : `${esc(SET_SHORT[set]||set)} · group ${i+1}`}</h3><p>${esc(g[0].name)} to ${esc(g[g.length-1].name)} · ${a}/${g.length} learned${b?` · ${b} learning`:''}</p></div></div>
      <div class="grid">${g.map(caseCard).join('')}</div></div>`; }).join(''); }
// Builds on what you know: the set you're on, then a button for the others. Only cases you haven't learned yet. A case that's in
// two sets counts for the one you're on
function renderKnown(){ const seen = new Set(), list = [];
  const here = c => c.g === learnGroup;
  for (const c of [...CASES.filter(here), ...CASES.filter(c=>!here(c))]){ const id = canon(c); if (isOn(status(c.id)) || seen.has(id)) continue; seen.add(id); list.push({c, id, mine:algOf(c), algs:algList(c)}); }
  $('#learnSets').innerHTML = AlgParts.buildsHTML({pz:'3', here, set:gLab(learnGroup), key:'3 ' + learnGroup, left:list.some(x=>here(x.c)), res:AlgParts.builds(list, '3', c=>{ const f = freqOf(c); return f ? f.n/f.t : 0; }), pic:c=>diagBtn(c), group:c=>gLab(c.g), note:c=>freqText(c), status:c=>status(c.id)}); }
function renderLearn(){
  $('#learnGroup').innerHTML = GROUPS.map(g=>`<button aria-pressed="${g===learnGroup}" data-g="${g}">${gLab(g)}</button>`).join('');
  const sets = GSETS[learnGroup];
  if (learnFilter!=='known' && !sets.includes(learnFilter)) learnFilter = 'All';
  const chip = s => `<button class="chip" aria-pressed="${s===learnFilter}" data-set="${s}">${SET_SHORT[s]||s}</button>`;
  $('#learnFilter').innerHTML = chip('All') + `<button class="chip" aria-pressed="${learnFilter==='known'}" data-set="known">Builds on what you know</button>` + sets.map(chip).join('');
  if (learnFilter==='known' && !learnQ.trim()){ renderKnown(); renderProgress(); return; }
  const show = learnFilter==='All' || learnQ.trim() ? sets : [learnFilter];
  const gi = GROUP_INFO[learnGroup===C2 ? C2 : gLab(learnGroup)];
  $('#learnSets').innerHTML = spotPanel(D, learnGroup, gLab(learnGroup)==='2-look'?'2-look cases':gLab(learnGroup), gi) + show.map(set=>{
    const si = SET_INFO[set] || {spot:'',hold:''};
    return `<div class="setblock"><div class="sethead"><div><h2>${learnGroup==='2-look'?'2-look · ':gLab(learnGroup)+' · '}${esc(setLabel(set))}</h2><p><b>${learnGroup==='Adv F2L' ? 'When' : 'Spot the set'}:</b> ${si.spot}</p><p><b>${learnGroup==='Adv F2L' ? 'How' : 'Hold'}:</b> ${si.hold}</p></div></div>
      ${learnGroup==='ZBLL' || learnGroup==='ZBLS' ? zbGrid(set) : `<div class="grid">${CASES.filter(c=>c.set===set).map(caseCard).join('')}</div>`}</div>`;
  }).join('');
  applyLearnQ();
  renderProgress();
}
