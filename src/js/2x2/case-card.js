// a case on Learn
function caseCard(c){
  const st=status(c.id), a=avg(c.id), cd=D.cards[c.id];
  return `<article class="case" data-id="${c.id}">
    ${diagBtn(c)}
    <div class="meta"><h3>${needDot(c)}${c.name}</h3><button class="status ${st}" data-act="status" aria-label="Status for ${c.full}: ${st}">${st}</button></div>${suggPill(c)}
    ${mineTag(c)?`<span class="mytag">${mineTag(c)}</span>`:''}
    <div class="alg">${esc(algOf(c))}</div>${knowLine(c)}
    <p class="rec setup">Setup: <code>${esc(setupOf(c))}</code></p>
    ${spot(c)}
    ${noteHTML(c)}
    <a class="morelink" href="#case-${c.id}">Details<span aria-hidden="true">›</span></a>
  </article>`;
}
// the details panel of a case card is built the first time it's opened
function moreHTML(c){ const a=avg(c.id), cd=D.cards[c.id], nd=need(c), at=D.algt[c.id]||{};
  const algAvg = alg => { const t=at[alg]; return t && t.length ? `<span class="altt">Your avg: <b>${(t.slice(-12).reduce((x,y)=>x+y,0)/Math.min(12,t.length)).toFixed(2)}s</b> (${t.length} ${t.length===1?'try':'tries'})</span>` : ''; };
  return `<span>Tap Mine on the alg you use. It replaces the default everywhere.</span>
      ${algList(c).map((x,i)=>{ const me=mineIdx(c)===i; return `<div class="altitem"><div class="althead"><b>Alg ${x.n}</b><span class="altsrc">${x.n===1?'Default · ':''}${esc(x.src)}</span><button data-alt="${i}" aria-label="Alg ${x.n} in 3D">3D</button><button data-mine="${i}" class="${me?'mine':''}" aria-pressed="${me}">${me?'✓ Mine':'Mine'}</button></div><code>${esc(x.alg)}</code>${algAvg(x.alg)}</div>`; }).join('')}
      ${nd.tier?`<span class="needline"><i class="nd ${nd.tier}"></i><b>${TIER_NAME[nd.tier]}</b>${nd.why?' · '+esc(nd.why):''}${esc(shortHint(c, nd))}</span>`:''}
      ${D.custom[c.id] && mineIdx(c)<0 && at[D.custom[c.id]] ? algAvg(D.custom[c.id]).replace('Your avg','Your own alg, avg') : ''}
      <span>Avg time: ${a?a.toFixed(2)+'s ('+D.times[c.id].length+' solves)':'no solves yet'} · Cards: ${cd?cd.h+' right, '+cd.m+' missed':'not drilled'}${recAvg(c.id)?' · Recognition '+recAvg(c.id).toFixed(2)+'s':''}</span>
      <span class="label" style="padding-top:4px">Fingertricks for your alg</span>
      ${ftHTML(algOf(c))}
      <label for="note-${c.id}" class="label" style="padding-top:4px">Your notes</label>
      <textarea id="note-${c.id}" rows="2" maxlength="400" placeholder="Fingertricks, regrips, what to look for…">${esc(D.notes[c.id]||'')}</textarea>
      <div class="row"><button data-act="savenote">Save notes</button><span class="msg nmsg" aria-live="polite"></span></div>
      <label for="cus-${c.id}">Use your own algorithm</label>
      <input id="cus-${c.id}" value="${esc(D.custom[c.id]||'')}" placeholder="${c.alg}" autocomplete="off" autocapitalize="off" spellcheck="false">
      <div class="row"><button data-act="savealg">Save</button>${D.custom[c.id]?'<button data-act="resetalg">Reset to default</button>':''}<span class="msg" aria-live="polite"></span></div>`; }
