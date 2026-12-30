// ---- Pick the case: how a 3x3 case looks, and what to choose from ----
const pickLook = c => ({st:variant(c), cmap:pickMap()});
// every PLL by name; otherwise six cases, from the same set first, then the same group
function pickOpts(c){ if (c.g==='PLL') return null;
  const same = CASES.filter(x=>x!==c && x.set===c.set && x.sub===c.sub && (c.g!=='CPLS' || x.pair===c.pair)), grp = CASES.filter(x=>x!==c && x.g===c.g && x.set!==c.set);
  const sh = a => a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  return sh([c, ...sh(same).slice(0,5), ...sh(grp)].slice(0,6)); }
const pickView = rd => { const v = cardViewOf(isF2Lg(rd.c)); return v==='3d' && rd.done ? (isF2Lg(rd.c) ? 'iso' : 'top') : v; };
const pickPic = rd => { const v = pickView(rd); return v==='3d' ? stage3dHTML('rd3d') : `<div class="big">${v==='iso' ? isoSVG(rd.c, rd.st, {cmap:rd.cmap}) : topSVG(rd.c, rd.st, {arrows:[], cmap:rd.cmap})}</div>`; };
const pickMount = rd => { if (pickView(rd)==='3d'){ Cube3D.mount($('#rd3d'), greyed(rd.c, rd.st).map(v=>v==='X' ? v : rd.cmap[v]), rd.fresh3d); rd.fresh3d = false; } };
const pickBlank = c => cardViewOf(isF2Lg(c))!=='top' ? isoSVG(null, blankState(), {mode:'all'}) : topSVG(c, blankState(), {mode:'pll', arrows:[]});
const pickAsk = c => `${c.g==='PLL' ? 'Which PLL is it?' : 'Which case is it?'} The top may be turned, and any side may be in front.`;
const pickChoices = rd => rd.opts ? `<div class="pick">${rd.opts.map(o=>`<button data-ans="${o.id}">${isF2Lg(o) ? isoSVG(o, o.state) : topSVG(o, o.state, {arrows:[]})}<span>${esc(o.name)}</span></button>`).join('')}</div>`
  : `<div class="names">${GSETS.PLL.map(s=>`<div class="nrow"><span class="label">${esc(SET_SHORT[s]||s)}</span><div class="nbtns">${CASES.filter(x=>x.set===s).map(o=>`<button data-ans="${o.id}">${esc(o.name)}</button>`).join('')}</div></div>`).join('')}</div>`;
