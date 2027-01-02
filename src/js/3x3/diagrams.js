// ---- drawing ----
const COL = k => `var(--s-${k})`;
const rect = (x,y,w,h,f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5" fill="${f}" stroke="var(--s-edge)" stroke-width="1.1"/>`;
// which stickers a diagram colors in; the rest are gray
const isEdgeIdx = k => k===1||k===3||k===5||k===7;
function topColor(c, s, mode, cmap){ const C = v => COL(cmap ? cmap[v] : v);
  return i => { const v = s[i], f = Math.floor(i/9), k = i%9;
    if (mode==='coll') return isEdgeIdx(k) && f && k===1 ? COL('X') : C(v);   // the edges on top are always yellow here, so only their sides are gray
    if (mode==='cmll') return (f===0 && k===4) || (isEdgeIdx(k) && (f===0 || k===1)) ? COL('X') : C(v);
    if (mode==='cmo') return v==='U' && !isEdgeIdx(k) && k!==4 ? C('U') : COL('X');   // only which way the corners face
    if (mode==='oll') return v==='U' ? C('U') : COL('X');
    if (mode==='eo') return isEdgeIdx(k) && v==='U' ? C('U') : COL('X');
    if (mode==='cp') return f===0 ? (v==='U'?C('U'):COL('X')) : (k===0||k===2 ? C(v) : COL('X'));
    return C(v); }; }
const modeOf = c => c.g==='ZBLL' || c.g==='COLL' ? 'zb' : c.g==='CMLL' || c.set==='C2 permute' ? 'cmll' : c.g===C2 ? 'cmo' : c.g==='LSE' ? 'lse' : c.g==='OLL' || c.set==='Orient corners' ? 'oll' : c.set==='Orient edges' ? 'eo' : c.set==='Permute corners' ? 'cp' : 'pll';
// arrows: where each top piece goes when the alg runs
function arrowsOf(c, alg, s){ try {
  let lab = Cube.apply(Cube.ST.map((_,i)=>i), alg); let st = Cube.apply(s, alg);
  const ro = Cube.reorient(st); if (ro.rot){ st = ro.s; lab = Cube.apply(lab, ro.rot); }
  let post = ''; for (const a of AUF){ if (Cube.isSolved(Cube.apply(st,a))){ post=a; break; } }
  if (post) lab = Cube.apply(lab, post);
  const moves = []; for (const i of [0,1,2,3,5,6,7,8]){ const k = lab.indexOf(i); if (k!==i && k>=0 && k<9) moves.push([i,k]); }
  if (c.set==='Permute corners') return moves.filter(([i])=>!isEdgeIdx(i));
  return moves; } catch(e){ return []; } }
function topSVG(c, s, opts={}){
  const mode = opts.mode || modeOf(c), f = topColor(c, s, mode, opts.cmap);
  // the middle-slice strip only where the bottom edges decide the case (the EO sets); 4b and 4c read from the top alone
  const strip = mode==='lse' && /^LSE EO/.test(c.set||'');
  let g = `<svg viewBox="${opts.ring ? '-4 -4 128 128' : `0 0 ${strip ? 154 : 120} 120`}" class="diag" role="img" aria-label="${esc(c.full)}, top view${strip ? ' and the middle slice' : ''}">`;
  const o = 18, cell = 27.6;
  const rings = [], ring = (i, x, y, w, h) => { if (opts.ring && opts.ring.includes(i)) rings.push(`<rect class="ring" x="${(x-2.5).toFixed(1)}" y="${(y-2.5).toFixed(1)}" width="${(w+5).toFixed(1)}" height="${(h+5).toFixed(1)}" rx="7" fill="none" stroke="var(--ink)" stroke-width="2.6"/>`); };
  for (let r=0;r<3;r++) for (let k=0;k<3;k++){ g += rect(o+k*cell, o+r*cell, cell-2, cell-2, f(r*3+k)); ring(r*3+k, o+k*cell, o+r*cell, cell-2, cell-2); }
  // side stickers: back row along the top, front along the bottom, left and right down the sides
  const sideRow = (face, xs, ys, w, h, order) => order.forEach((k,j)=>{ g += rect(xs(j), ys(j), w, h, f(face*9+k)); ring(face*9+k, xs(j), ys(j), w, h); });
  sideRow(5, j=>o+j*cell, ()=>3, cell-2, 11, [2,1,0]);
  sideRow(2, j=>o+j*cell, ()=>o+3*cell+2, cell-2, 11, [0,1,2]);
  sideRow(4, ()=>3, j=>o+j*cell, 11, cell-2, [0,1,2]);
  sideRow(1, ()=>o+3*cell+2, j=>o+j*cell, 11, cell-2, [2,1,0]);
  // LSE: the middle slice as a strip to the right, read top to bottom: front center, bottom-front edge (front, then bottom), bottom center, bottom-back edge (bottom, then back)
  if (strip){ g += `<line x1="128" y1="28" x2="128" y2="116" stroke="currentColor" stroke-opacity=".18" stroke-width="1"/>`;
    let y = 26; for (const [i, gap] of [[22,0],[25,0],[28,5],[31,0],[34,0],[52,5]]){ y += gap; g += rect(134, y, 17, 12, f(i)); y += 14; } }
  if (mode==='pll' || mode==='cp'){ const mv = opts.arrows || arrowsOf(c, fitAlg(c, algOf(c)), s);
    const ctr = i => [o + (i%3)*cell + (cell-2)/2, o + Math.floor(i/3)*cell + (cell-2)/2];
    const done = new Set(); let a = '';
    for (const [i,k] of mv){ if (done.has(i+'-'+k)) continue; const two = mv.some(([x,y])=>x===k&&y===i); done.add(i+'-'+k); if (two) done.add(k+'-'+i);
      let [x1,y1] = ctr(i), [x2,y2] = ctr(k); const dx=x2-x1, dy=y2-y1, L=Math.hypot(dx,dy), u=[dx/L,dy/L], sh=7;
      x1+=u[0]*sh; y1+=u[1]*sh; x2-=u[0]*sh; y2-=u[1]*sh;
      const head = (x,y,ux,uy) => { const L2=5.5, W2=3.6; return `<polygon points="${x.toFixed(1)},${y.toFixed(1)} ${(x-ux*L2-uy*W2).toFixed(1)},${(y-uy*L2+ux*W2).toFixed(1)} ${(x-ux*L2+uy*W2).toFixed(1)},${(y-uy*L2-ux*W2).toFixed(1)}" fill="var(--s-edge)"/>`; };
      a += `<line x1="${(x1+(two?u[0]*4:0)).toFixed(1)}" y1="${(y1+(two?u[1]*4:0)).toFixed(1)}" x2="${(x2-u[0]*4).toFixed(1)}" y2="${(y2-u[1]*4).toFixed(1)}" stroke="var(--s-edge)" stroke-width="1.8" stroke-linecap="round"/>` + head(x2,y2,u[0],u[1]) + (two ? head(x1,y1,-u[0],-u[1]) : ''); }
    g += a; }
  return g + rings.join('') + '</svg>';
}
// two-side view: the top plus the front and right faces, as you'd see it held in your hands
const ISO = (() => { const c30 = Math.cos(Math.PI/6), s30 = 0.5;
  const P = (x,y,z) => [(x - z)*c30, -y + (x + z)*s30];
  const quads = {}; for (const f of ['U','F','R']){ const n = Cube.FN[f]; const u = f==='U'?[1,0,0]:f==='F'?[1,0,0]:[0,0,-1], v = f==='U'?[0,0,1]:[0,-1,0];
    for (let r=0;r<3;r++) for (let k=0;k<3;k++){ const i = Cube.FACES.indexOf(f)*9 + r*3+k, p = Cube.ST[i].p, h = .92;
      quads[i] = [[-h,-h],[h,-h],[h,h],[-h,h]].map(([a,b])=>P(p[0]+u[0]*a+v[0]*b, p[1]+u[1]*a+v[1]*b, p[2]+u[2]*a+v[2]*b)); } }
  return quads; })();
const isoMode = c => (c.goal==='eo' && c.g==='Adv F2L') || c.g==='WV' || c.g==='SV' ? 'f2leo' : c.g==='ZBLS' ? 'zbls' : c.g==='ZZ F2L' ? 'zz' : c.g==='OCLS' ? 'f2leo' : c.g==='CPLS' ? 'cpls' : c.g==='TSLE' ? 'tsle' : c.g==='TTLL' ? 'all' : isF2Lg(c) ? 'f2l' : modeOf(c);
// which stickers don't matter for a case, so they're gray in its picture and on the 3D cube
const isTopP = (s, i) => PIECE[i].some(j=>s[j]==='U');
const HIDE = {
  f2l: (s, i) => isTopP(s, i),
  // ZZ F2L: only what's solved and the front-right pair; the pieces of a slot that's still open are gray
  zz: (s, i) => { const l = PIECE[i], k = l.map(j=>s[j]).sort().join(''); return !(k==='DFR' || k==='FR' || (!k.includes('U') && l.every(j=>s[j]===S0[j])) || i%9===4); },
  // CPLS: corners in full color, top edges gray. TSLE: which way yellow or white faces on every loose corner
  cpls: (s, i) => PIECE[i].length===2 && isTopP(s, i),
  tsle: (s, i) => (isTopP(s, i) || PIECE[i].map(j=>s[j]).sort().join('')==='DFR') && !isUD(s[i]),
  // ZBLS: on top, only which edges show yellow. The corners don't matter yet, so they're all gray
  zbls: (s, i) => isTopP(s, i) && !(s[i]==='U' && PIECE[i].length < 3),
  f2leo: (s, i) => isTopP(s, i) && s[i]!=='U',   // edge control, WV, SV: only yellow shows on top pieces
  // Roux corners: the six edges that come later are gray. While you only turn the corners up, so are their sides
  cmll: (s, i) => PIECE[i].length===2 && (PIECE[i].some(j=>j < 9) || INM[i]) && i%9!==4,
  cmo: (s, i) => HIDE.cmll(s, i) || (PIECE[i].length===3 && isTopP(s, i) && s[i]!=='U') };
// a case's stickers with those as X, for the 3D cube. The Xs move with their pieces
const greyed = (c, s) => { const h = HIDE[isoMode(c)]; return h ? s.map((v, i)=>h(s, i) ? 'X' : v) : s; };
function isoSVG(c, s, opts={}){
  const mode = opts.mode || (c ? isoMode(c) : 'pll');
  let f; const cm = opts.cmap, C = v => COL(cm ? cm[v] : v);
  // TSLE draws white as yellow too, since either one can face up
  if (HIDE[mode] && mode!=='cmll' && mode!=='cmo') f = i => HIDE[mode](s, i) ? COL('X') : C(mode==='tsle' && isUD(s[i]) && (isTopP(s, i) || PIECE[i].map(j=>s[j]).sort().join('')==='DFR') ? 'U' : s[i]);
  else if (mode==='all') f = i => C(s[i]);
  else { const tc = topColor(c, s, mode, cm); f = i => (Math.floor(i/9)===0 || i%9<3) ? tc(i) : (mode==='oll'||mode==='eo'||mode==='cp' || ((mode==='cmll' || mode==='cmo') && INM[i]) ? COL('X') : C(s[i])); }
  const sc = 11.5, ox = 60, oy = 60;
  // a piece of the pair in another slot can be out of sight, so a small cube beside this one shows it from behind
  if (opts.stickers) f = i => COL(opts.stickers[i]);
  const back = (mode==='zz' && zfOpen(s)!=='') || !!(c && isLS(c.g));
  let g = `<svg viewBox="0 -10 ${back ? 194 : 120} 140" class="diag iso" role="img" aria-label="${c?esc(c.full)+', ':''}two-side view${back ? ' and the back' : ''}">`;
  const cube = fl => Object.entries(ISO).map(([i,q])=>`<polygon points="${q.map(([x,y])=>(ox+x*sc).toFixed(1)+','+(oy+y*sc).toFixed(1)).join(' ')}" fill="${fl(+i)}" stroke="var(--s-edge)" stroke-width="1.1" stroke-linejoin="round"/>`).join('');
  g += cube(f);
  if (opts.dots) for (const i of opts.dots) if (ISO[i]){ const q = ISO[i], x = q.reduce((a,p)=>a+p[0],0)/4, y = q.reduce((a,p)=>a+p[1],0)/4; g += `<circle cx="${(ox+x*sc).toFixed(1)}" cy="${(oy+y*sc).toFixed(1)}" r="4.2" fill="var(--s-edge)" stroke="#fff" stroke-width="1.4"/>`; }
  if (back){ const b = Cube.apply(Cube.ST.map((_,i)=>f(i)), 'y2'); g += `<g transform="translate(123 42) scale(.58)">${cube(i=>b[i])}</g><text x="158" y="36" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor" fill-opacity=".62">Back</text>`; }
  return g + '</svg>';
}
function netSVG(s, cmap){
  const POS={U:[1,0],L:[0,1],F:[1,1],R:[2,1],B:[3,1],D:[1,2]}, FB={U:0,R:9,F:18,D:27,L:36,B:45};
  let g='<svg viewBox="0 0 130 98" class="net" role="img" aria-label="Cube net">';
  for (const [f,[cx,cy]] of Object.entries(POS)) for (let k=0;k<9;k++){ const r=Math.floor(k/3),c=k%3; const v=s[FB[f]+k]; g += rect(1+cx*32+c*10, 1+cy*32+r*10, 9.4, 9.4, COL(cmap?cmap[v]:v)); }
  return g+'</svg>';
}
const diagOf = (c, s, view) => (view==='iso' || (isF2Lg(c) && view!=='top')) ? isoSVG(c, s||c.state) : topSVG(c, s||c.state);
const diagBtn = (c, opts={}) => `<button class="dbtn" data-v3="${c.id}" aria-label="Open ${esc(c.full)} in 3D">${diagOf(c)}${opts.tag===false?'':'<span class="tag3d">3D</span>'}</button>`;
const statusSeg = c => `<div class="row" style="justify-content:space-between"><span class="label">Status</span><div class="seg" role="group" aria-label="Status for ${esc(c.full)}" data-stid="${c.id}" style="flex-wrap:wrap;justify-content:flex-end">${['new','learning','learned','mastered'].map(s=>`<button aria-pressed="${status(c.id)===s}" data-st="${s}">${s[0].toUpperCase()+s.slice(1)}</button>`).join('')}</div></div>`;
document.addEventListener('click', e=>{ const b=e.target.closest('[data-st]'); if(!b) return; const id=b.closest('[data-stid]').dataset.stid; D.status[id]=b.dataset.st; stChanged(id); save();
  document.querySelectorAll(`[data-stid="${id}"] [data-st]`).forEach(x=>x.setAttribute('aria-pressed', String(x.dataset.st===b.dataset.st))); renderProgress(); });
