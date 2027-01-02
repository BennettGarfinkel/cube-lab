// a case on Learn
function caseCard(c){
  const st=status(c.id);
  return `<article class="case" data-id="${c.id}">
    ${diagBtn(c)}
    <div class="meta"><h3>${needDot(c)}${esc(c.name)}</h3><button class="status ${st}" data-act="status" aria-label="Status for ${esc(c.full)}: ${st}">${st}</button></div>${suggPill(c)}
    ${c.nick?`<span class="rec">${esc(c.nick)}</span>`:''}
    ${mineTag(c)?`<span class="mytag">${mineTag(c)}</span>`:''}
    <div class="alg">${algHTML(algOf(c))}</div>${alsoTag(c)}${knowLine(c)}
    ${noteHTML(c)}
    <a class="morelink" href="#case-${c.id}">Details<span aria-hidden="true">›</span></a>
  </article>`;
}
