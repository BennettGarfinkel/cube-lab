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
