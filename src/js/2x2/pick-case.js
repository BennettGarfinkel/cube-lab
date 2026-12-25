// ---- Pick the case: how a 2x2 case looks, and what to choose from ----
const pickLook = c => ({st:Cube.apply(c.state, ['U','U2',"U'",'U U U U'][rnd(4)])});
// six cases: from the same set first, then the rest of the group
function pickOpts(c){ const sh = a => shuffle(a.slice()), same = CASES.filter(x=>x!==c && x.g===c.g && x.set===c.set), rest = CASES.filter(x=>x!==c && x.g===c.g && x.set!==c.set);
  return sh([c, ...sh(same).slice(0,5), ...sh(rest)].slice(0,6)); }
const pick3d = rd => cardShow==='3d' && !rd.done;
const pickPic = rd => pick3d(rd) ? `<div class="stage3d" id="rd3d" aria-label="3D cube, drag to turn it"></div><p class="stats" style="text-align:center;margin:0">Drag to turn it.</p>` : `<div class="big">${diagOf(rd.c, rd.st, cardG==='all')}</div>`;
const pickMount = rd => { if (pick3d(rd)){ OL3D.mount($('#rd3d'), rd.st, rd.fresh3d, true); rd.fresh3d = false; } };
const pickBlank = c => diagOf(c, Array(24).fill('X'), cardG==='all');
const pickAsk = () => 'Which case is it? The top may be turned.';
const pickChoices = rd => `<div class="pick">${rd.opts.map(o=>`<button data-ans="${o.id}">${diagOf(o, o.state, cardG==='all')}<span>${esc(rd.opts.some(x=>x!==o && x.name===o.name) ? o.full : o.name)}</span></button>`).join('')}</div>`;
