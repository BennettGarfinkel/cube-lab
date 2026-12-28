// Cube Lab: the 2x2 and 3x3 trainers and More (the other events) share one page. Each runs in its own container with its own data;
// only the puzzle on screen gets keyboard, click and link events.
// progress bars are redrawn on every update; this lets them grow from their old width to the new one
const barsOf = el => el ? [...el.querySelectorAll('.bar i,.bar b,.bar em')].map(x=>x.style.width) : [];
function growBars(el, old){ if (!el || !old.length) return; const now = [...el.querySelectorAll('.bar i,.bar b,.bar em')]; if (now.length !== old.length) return;
  const tgt = now.map(x=>x.style.width); if (tgt.every((w,i)=>w===old[i])) return; now.forEach((x,i)=>{ x.style.width = old[i]; }); void el.offsetWidth; now.forEach((x,i)=>{ x.style.width = tgt[i]; }); }
// a mouse or trackpad means there's a keyboard to mention; on a touch screen those hints are left out (.kb in the styles)
const KEYS = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
const STOP_SAY = KEYS() ? 'Tap or press any key to stop' : 'Tap to stop', HOLD_SAY = KEYS() ? 'Keep holding… (slide off or Esc to cancel)' : 'Keep holding… (slide off to cancel)';
// a one-line picker that scrolls sideways when it's too long: redrawing it keeps your place, and the picked one stays in view
function rowKeep(el, html){ const x = el.scrollLeft; el.innerHTML = html; el.scrollLeft = x; const b = el.querySelector('[aria-pressed="true"]'); if (!b || !el.clientWidth) return;
  if (b.offsetLeft < el.scrollLeft + 8) el.scrollLeft = b.offsetLeft - 40; else if (b.offsetLeft + b.offsetWidth > el.scrollLeft + el.clientWidth - 8) el.scrollLeft = b.offsetLeft + b.offsetWidth - el.clientWidth + 40; }
// a case's stats: one line until there's something to show
const statGrid = h => (h.match(/class="cstat"/g) || []).length === (h.match(/class="mut"/g) || []).length ? '<p class="stats">Nothing yet. Drill it or use flashcards and your times show here.</p>' : `<div class="cstats">${h}</div>`;
function spotPic(n, top, front, right){
  const c = Math.cos(Math.PI/6), s = 112/(2*n*c), ox = 60, oy = 4;
  const P = (i,j,z) => [(ox + (i-j)*c*s).toFixed(1), (oy + (i+j)*.5*s - (z-n)*s).toFixed(1)].join(',');
  const col = v => `var(--s-${v})`, poly = (pts, v) => `<polygon points="${pts.join(' ')}" fill="${col(v)}" stroke="var(--s-edge)" stroke-width="1.2" stroke-linejoin="round"/>`;
  let g = `<svg viewBox="0 0 120 ${Math.ceil(2*n*s + 8)}" class="diag iso" aria-hidden="true">`;
  for (let r=0;r<n;r++) for (let k=0;k<n;k++){
    g += poly([P(k,r,n), P(k+1,r,n), P(k+1,r+1,n), P(k,r+1,n)], top[r*n+k]);
    g += poly([P(k,n,n-r), P(k+1,n,n-r), P(k+1,n,n-r-1), P(k,n,n-r-1)], front[r*n+k]);
    g += poly([P(n,n-k,n-r), P(n,n-k-1,n-r), P(n,n-k-1,n-r-1), P(n,n-k,n-r-1)], right[r*n+k]); }
  return g + '</svg>'; }
// the "How to spot" panel for a group: closed until you open it (remembered per group), picture, rule, and how to tell it apart
function spotPanel(D, group, title, gi){ const open = (D.prefs.spotOpen||'').split(',').includes(group), p = gi.pic;
  return `<details class="spotbox" data-spot="${group}"${open ? ' open' : ''}><summary><span class="label">How to spot ${title}</span></summary>
    <div class="spotbody">${p ? `<div class="spotpic">${spotPic(p[0], p[1], p[2], p[3])}</div>` : ''}<div class="spottext"><p>${gi.spot}</p><p class="rec">${gi.then}</p></div></div>
    ${gi.vs ? `<ul class="spotvs">${gi.vs.map(([a,b])=>`<li><b>${a}</b> ${b}</li>`).join('')}</ul>` : ''}</details>`; }
function spotToggle(D, save){ return e => { const d = e.target; if (!d.matches || !d.matches('details.spotbox')) return;
  const g = d.dataset.spot, l = (D.prefs.spotOpen||'').split(',').filter(x=>x && x!==g); if (d.open) l.push(g);
  const v = l.join(','); if (v !== (D.prefs.spotOpen||'')){ D.prefs.spotOpen = v; save(); } }; }
;(() => {   // shows any · in page text as a styled separator
  const SKIP = 'option, select, textarea, input, script, style, title, code, .alg, [contenteditable]';
  function fix(node){ const p = node.parentElement; if (!p || p.closest(SKIP)) return;
    const parts = node.nodeValue.split(/\s*·\s*/); if (parts.length < 2) return;
    const frag = document.createDocumentFragment();
    parts.forEach((t, i) => { if (i){ const s = document.createElement('span'); s.className = 'sep'; s.setAttribute('aria-hidden', 'true'); frag.appendChild(s);
        if (t) frag.appendChild(document.createTextNode(t)); }
      else if (t) frag.appendChild(document.createTextNode(t)); });
    node.replaceWith(frag); }
  function scan(root){ if (root.nodeType === 3){ if (root.nodeValue.includes('·')) fix(root); return; }
    if (root.nodeType !== 1 || !(root.textContent || '').includes('·')) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: n => n.nodeValue.includes('·') ? 1 : 3}), l = [];
    while (w.nextNode()) l.push(w.currentNode); l.forEach(fix); }
  new MutationObserver(ms => { for (const m of ms){ if (m.type === 'characterData') scan(m.target); else m.addedNodes.forEach(scan); } })
    .observe(document.documentElement, {childList:true, subtree:true, characterData:true});
  if (document.body) scan(document.body);
})();
