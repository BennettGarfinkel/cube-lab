// ---- case page ----
let caseId = null, learnScroll = 0, caseFromLearn = false;
function renderCasePage(){ const c = BYID[caseId]; if (!c) return; const st = status(c.id), nd = need(c), a = avg(c.id), cd = D.cards[c.id], cs = D.cstat[c.id], at = D.algt[c.id]||{}, r = recAvg(c.id), tp = tpsOf(c);
  const algAvg = alg => { const t=at[alg]; return t && t.length ? `<span class="altt">Your avg: <b>${(t.slice(-12).reduce((x,y)=>x+y,0)/Math.min(12,t.length)).toFixed(2)}s</b> (${t.length} ${t.length===1?'try':'tries'})</span>` : ''; };
  const stat = (l, v) => `<div class="cstat"><span>${l}</span><b class="${v==='–'?'mut':''}">${v}</b></div>`;
  const sg = algSugg(c), X = partsX(), hasP = a => AlgParts.has(a, X, false, canon(c)) || !!AlgParts.nearIn(a, X, canon(c), '3'), mainP = hasP(algOf(c)), anyP = mainP || algList(c).some(x=>hasP(x.alg));
  const togB = anyP ? `<button class="chip apt" data-act="parts" aria-pressed="${AlgParts.on}">${AlgParts.on?'Hide parts':'Show parts'}</button>` : '';
  const nrOf = alg => AlgParts.nearIn(alg, X, canon(c), '3');
  // an alg that's almost one you know is boxed right where you read it (once mastered, only with Show parts on)
  // a hint about an alternate draws that alg, so it goes under the main one, not above it
  const klAny = knowLine(c, true), klAlt = klAny.includes('aparts'), kl = !klAlt && nrOf(algOf(c)) ? '' : klAny;
  const pv = (alg, cls, n) => (AlgParts.on || (cls==='alg' && D.prefs.hints!==false && st!=='mastered')) && (n = nrOf(alg)) ? AlgParts.nearHTML(n, '3', AlgParts.on) : AlgParts.on && AlgParts.has(alg, X, false, canon(c)) ? AlgParts.html(alg, X, false, canon(c), '3') : cls==='alg' ? `<div class="alg">${esc(alg)}</div>` : `<code>${esc(alg)}</code>`;
  const second = isF2Lg(c) ? '' : `<div class="setgroup cs-iso"><span class="glabel">As you'll see it mid-solve</span><div class="row" style="justify-content:center"><div style="width:min(180px,48vw)">${isoSVG(c, c.state)}</div></div></div>`;
  $('#caseBody').innerHTML = `
    <div class="chero">${diagBtn(c)}
      <div class="chead"><div class="ctitle"><h2>${needDot(c)}${esc(c.full)}</h2><button class="status ${st}" data-act="status" aria-label="Status for ${esc(c.full)}: ${st}">${st}</button></div>
        <span class="gbadge">${esc(gLab(c.g))} · ${esc(setLabel(c.set))}</span>${freqText(c) ? `<span class="stats cfreq" title="How often this case comes up in a solve">${freqText(c)}</span>` : ''}${klAlt ? '' : kl}${c.cll && st!=='mastered' ? `<span class="stats">Same corners as 2x2 CLL ${esc(c.cll)}.</span>` : ''}
        ${mineTag(c)?`<span class="mytag">${mineTag(c)}</span>`:''}
        ${pv(algOf(c), 'alg')}
        <div class="row">${CASES.includes(c) ? `<button class="btn sm" data-act="drillit">Drill it</button>` : ''}${mainP ? togB : ''}</div>
        <p class="rec setup">Setup: <code>${esc(setupOf(c))}</code></p>${klAlt ? kl : ''}${suggBox(c)}</div></div>
    ${spot(c)}
    ${second}
    <div class="setgroup cs-stats"><span class="glabel">Your stats</span>
      ${nd.tier?`<span class="needline"><i class="nd ${nd.tier}"></i><b>${TIER_NAME[nd.tier]}</b>${nd.why?' · '+esc(nd.why):''}${esc(shortHint(c, nd))}</span>`:''}
      <div class="cstats">${stat('Case avg', a?a.toFixed(2)+'s':'–')}${stat('Solves', cs&&cs.n ? cs.n : (D.times[c.id]||[]).length || '–')}${stat('DNF', cs&&cs.n ? Math.round(100*cs.d/cs.n)+'%' : '–')}${stat('Recognition', r!==null ? r.toFixed(2)+'s' : '–')}${stat('Alg TPS', tp ? tp.toFixed(1) : '–')}${stat('Flashcards', cd&&(cd.h+cd.m) ? cd.h+' / '+(cd.h+cd.m) : '–')}</div>${ctimesHTML(c)}${rtimesHTML(c)}</div>
    <div class="setgroup"><span class="glabel">Algorithms</span><span class="stats">Tap Mine on the alg you use. It replaces the default everywhere.</span>${!mainP ? togB : ''}
      <div>${algList(c).map((x,i)=>{ const me=mineIdx(c)===i; return `<div class="altitem"><div class="althead"><b>Alg ${x.n}</b><span class="altsrc">${x.n===1?'Default · ':''}${esc(x.src)}</span><button data-alt="${i}" aria-label="Alg ${x.n} in 3D">3D</button><button data-mine="${i}" class="${me?'mine':''}" aria-pressed="${me}">${me?'✓ Mine':'Mine'}</button>${D.prefs.multi && !me ? `<button data-also="${i}" class="${alsoOf(c).includes(x.alg)?'also':''}" aria-pressed="${alsoOf(c).includes(x.alg)}">${alsoOf(c).includes(x.alg)?'✓ Also':'Also'}</button>` : ''}</div>${pv(x.alg)}${sg && sg.n===x.n ? `<span class="apsug"><b>Suggested</b> ${esc(AlgParts.sugText(sg))}</span>` : ''}${algAvg(x.alg)}</div>`; }).join('')}</div>
      ${otherMine(c)}
      <div class="srow"><label class="slabel" for="cus3">Your own algorithm</label>
        <input id="cus3" class="textin mono" value="${esc(D.custom[c.id] && mineIdx(c)<0 ? D.custom[c.id] : '')}" placeholder="${esc(c.alg)}" autocomplete="off" autocapitalize="off" spellcheck="false">
        ${AlgParts.editorHTML(knownAlgs(), canon(c))}
        ${D.custom[c.id] && mineIdx(c)<0 && at[D.custom[c.id]] ? algAvg(D.custom[c.id]) : ''}
        <div class="row"><button class="btn alt sm" data-act="savealg">Save</button>${D.prefs.multi?'<button class="btn alt sm" data-act="savealso">Add as another</button>':''}${D.custom[c.id]?'<button class="btn alt sm" data-act="resetalg">Reset to default</button>':''}<span class="msg" id="cusMsg" aria-live="polite"></span></div></div></div>
    <div class="setgroup"><span class="glabel">Fingertricks for your alg</span>${ftHTML(algOf(c))}</div>
    <div class="setgroup"><label class="glabel" for="cnote3">Your notes</label>
      <textarea id="cnote3" class="textin" rows="3" maxlength="400" placeholder="Fingertricks, regrips, what to look for…">${esc(D.notes[c.id]||'')}</textarea>
      <div class="row"><button class="btn alt sm" data-act="savenote">Save notes</button><span class="msg" id="noteMsg" aria-live="polite"></span></div></div>
    ${(()=>{ const l = CASES.filter(x=>x.g===c.g), i = l.indexOf(c), a = l[i-1], b = i < 0 ? null : l[i+1]; return `<div class="row" style="justify-content:space-between">${a ? `<a class="linkbtn" href="#case-${a.id}">‹ ${esc(a.full)}</a>` : '<span></span>'}${b ? `<a class="linkbtn" href="#case-${b.id}">${esc(b.full)} ›</a>` : ''}</div>`; })()}`;
  const ci = $('#cus3'); if (ci && ci.value) AlgParts.preview(ci); }
let ctOpen = false, rtOpen = false;
function ctimesHTML(c){ const t = D.times[c.id]||[]; if (!t.length) return '';
  return `<details class="ctimes"${ctOpen?' open':''}><summary>Your times <span class="stats">${t.length}</span></summary>
    <div class="ctlist">${t.map((v,i)=>[v,i]).reverse().map(([v,i])=>`<span class="ctime">${v.toFixed(2)}<button class="x sm" data-tdel="${i}" aria-label="Delete ${v.toFixed(2)} seconds">×</button></span>`).join('')}</div>
    <p class="stats">Newest first. DNFs aren't listed. Case avg uses your last 12.</p></details>`; }
function delCaseTime(c, i){ const t = D.times[c.id]; if (!t || i<0 || i>=t.length) return; const v = t[i]; t.splice(i,1); if (!t.length) delete D.times[c.id];
  const si = tSess.findIndex(e=>e.c.id===c.id && e.pen!=='DNF' && e.cur===v), se = si>=0 ? tSess.splice(si,1)[0] : null; if (se) keepSess();
  let ak = null, j = -1; const m = D.algt[c.id], pref = (se && se.ak) || algOf(c);
  if (m){ const keys = Object.keys(m).sort((a,b)=>(b===pref)-(a===pref)); for (const k of keys){ const x = m[k].lastIndexOf(v); if (x>=0){ ak = k; j = x; break; } }
    if (ak){ m[ak].splice(j,1); if (!m[ak].length) delete m[ak]; if (!Object.keys(m).length) delete D.algt[c.id]; } }
  const cs = D.cstat[c.id]; if (cs) cs.n = Math.max(0, cs.n-1);
  save(); renderCasePage();
  Toast.show(`Deleted ${v.toFixed(2)}s`, ()=>{ const a = D.times[c.id]||(D.times[c.id]=[]); a.splice(Math.min(i,a.length),0,v);
    if (ak){ const mm = D.algt[c.id]||(D.algt[c.id]={}), b = mm[ak]||(mm[ak]=[]); b.splice(Math.min(j,b.length),0,v); }
    if (cs) cs.n++; if (se){ tSess.splice(Math.min(si,tSess.length),0,se); keepSess(); }
    save(); if (caseId===c.id) renderCasePage(); }); }
function rtimesHTML(c){ const r = D.recog[c.id]||[]; if (!r.length) return '';
  return `<details class="ctimes rtimes"${rtOpen?' open':''}><summary>Recognition times <span class="stats">${r.length}</span></summary>
    <div class="ctlist">${r.map((v,i)=>[v,i]).reverse().map(([v,i])=>`<span class="ctime">${v.toFixed(2)}<button class="x sm" data-rdel="${i}" aria-label="Delete ${v.toFixed(2)} seconds">×</button></span>`).join('')}</div>
    <p class="stats">Newest first. From timed flashcards and Pick the case. Recognition uses your last 10.</p></details>`; }
// deleting here also stops the session's recent-cards list from removing the same time again
const unkeep = (list, id, v) => { const e = list.find(x=>x.id===id && x.kept && +x.t.toFixed(2)===v); if (e) e.kept = false; return e; };
function delRecog(c, i){ const r = D.recog[c.id]; if (!r || i<0 || i>=r.length) return; const v = r[i]; r.splice(i,1); if (!r.length) delete D.recog[c.id];
  const e = unkeep(cardRecent, c.id, v) || unkeep(rdRecent, c.id, v);
  save(); renderCasePage();
  Toast.show(`Deleted ${v.toFixed(2)}s`, ()=>{ const a = D.recog[c.id]||(D.recog[c.id]=[]); a.splice(Math.min(i,a.length),0,v); if (e) e.kept = true; save(); if (caseId===c.id) renderCasePage(); }); }
function openCase(id){ if (!$('#v-learn').hidden){ learnScroll = window.scrollY; caseFromLearn = true; } location.hash = '#case-' + id; }
$('#caseBack').addEventListener('click', ()=>{ if (caseFromLearn){ caseFromLearn = false; history.back(); } else location.hash = '#learn'; });
$('#caseBody').addEventListener('change', e=>{ if (e.target.id==='cnote3'){ const v=e.target.value.trim().slice(0,400); if(v) D.notes[caseId]=v; else delete D.notes[caseId]; save(); } });
$('#caseBody').addEventListener('toggle', e=>{ if (e.target.classList && e.target.classList.contains('ctimes')){ if (e.target.classList.contains('rtimes')) rtOpen = e.target.open; else ctOpen = e.target.open; } }, true);
$('#caseBody').addEventListener('click', e=>{ const c = BYID[caseId]; if (!c) return;
  const al=e.target.closest('[data-alt]'); if(al){ Viewer.open(c, +al.dataset.alt); return; }
  const mn=e.target.closest('[data-mine]'); if(mn){ setMine(c, +mn.dataset.mine); renderCasePage(); return; }
  const ao=e.target.closest('[data-also]'); if(ao){ toggleAlso(c, algList(c)[+ao.dataset.also].alg); renderCasePage(); return; }
  const ad=e.target.closest('[data-alsodel]'); if(ad){ dropAlso(c, ad.dataset.alsodel); save(); renderCasePage(); return; }
  const rdl=e.target.closest('[data-rdel]'); if(rdl){ delRecog(c, +rdl.dataset.rdel); const nb=$(`#caseBody [data-rdel="${Math.max(0,+rdl.dataset.rdel-1)}"]`)||$('#caseBody .rtimes summary'); if(nb) nb.focus({preventScroll:true}); return; }
  const td=e.target.closest('[data-tdel]'); if(td){ delCaseTime(c, +td.dataset.tdel); const nb=$(`#caseBody [data-tdel="${Math.max(0,+td.dataset.tdel-1)}"]`)||$('#caseBody .ctimes summary'); if(nb) nb.focus({preventScroll:true}); return; }
  const b=e.target.closest('[data-act]'); if(!b) return;
  if (b.dataset.act==='status'){ const nx=NEXT_ST[status(c.id)]; D.status[c.id]=nx; stChanged(c.id); save(); b.className='status '+nx; b.textContent=nx; renderProgress(); }
  if (b.dataset.act==='savealso'){ const v=$('#cus3').value.trim(), m=$('#cusMsg');
    if(!v){ m.className='msg err'; m.textContent='Type an algorithm first.'; return; }
    if(validAlg(c,v)){ if (v!==algOf(c)) toggleAlso(c, v); renderCasePage(); const m2=$('#cusMsg'); m2.className='msg ok'; m2.textContent='Added. It solves this case.'; }
    else { const fx = AlgFix.find(v, a=>validAlg(c,a), ['R','U','F','L','D','B','r','l','u','f','M','S']); m.className='msg err'; m.textContent="That doesn't solve this case."; fixBox(fx); } }
  if (b.dataset.act==='savealg'){ const v=$('#cus3').value.trim(), m=$('#cusMsg');
    if(!v){ m.className='msg err'; m.textContent='Type an algorithm first.'; return; }
    if(validAlg(c,v)){ D.custom[c.id]=v; save(); renderCasePage(); const m2=$('#cusMsg'); m2.className='msg ok'; m2.textContent='Saved. It solves this case.'; }
    else { const fx = AlgFix.find(v, a=>validAlg(c,a), ['R','U','F','L','D','B','r','l','u','f','M','S']);
      m.className='msg err'; m.textContent = fx.length ? "That doesn't solve this case." : "That doesn't solve this case. Check the notation (R U R' U2, M, r, x…)."; fixBox(fx); } }
  if (b.dataset.act==='resetalg'){ delete D.custom[c.id]; save(); renderCasePage(); }
  if (b.dataset.act==='drillit'){ drillCase(caseId); location.hash = '#timer'; return; }
  if (b.dataset.act==='parts'){ AlgParts.setOn(!AlgParts.on); D.prefs.parts = AlgParts.on; shareSet('parts'); renderCasePage(); const t=$('#caseBody [data-act="parts"]'); if(t) t.focus({preventScroll:true}); }
  if (b.dataset.act==='savenote'){ const v=$('#cnote3').value.trim().slice(0,400); if(v) D.notes[c.id]=v; else delete D.notes[c.id]; save(); const m=$('#noteMsg'); m.className='msg ok'; m.textContent=v?'Saved.':'Notes cleared.'; }
});
