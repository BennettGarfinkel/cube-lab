const algOf = c => D.custom[c.id] || c.alg;
// drawing
const COL = k => `var(--s-${k})`;
const rect = (x,y,w,h,f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${f}" stroke="var(--s-edge)" stroke-width="1.2"/>`;
function caseSVG(s, mode){
  const f = i => mode==='oll' ? (s[i]==='U'?COL('U'):COL('X')) : COL(s[i]);
  let g = `<svg viewBox="0 0 100 100" class="${mode==='oll'?'ori':'diag'}" role="img" aria-label="Top view">`;
  [[0,0],[0,1],[1,0],[1,1]].forEach(([r,c])=> g += rect(16+c*35,16+r*35,33,33,f(r*2+c)));
  g += rect(16,3,33,10,f(21))+rect(51,3,33,10,f(20))+rect(16,87,33,10,f(8))+rect(51,87,33,10,f(9));
  g += rect(3,16,10,33,f(16))+rect(3,51,10,33,f(17))+rect(87,16,10,33,f(5))+rect(87,51,10,33,f(4));
  return g+'</svg>';
}
function sidesSVG(s){
  let g='<svg viewBox="0 0 130 34" class="sides" role="img" aria-label="Side faces, left front right back">';
  [16,8,4,20].forEach((b,fi)=>{ for(let k=0;k<4;k++){ const r=k>>1,c=k&1; g+=rect(1+fi*32+c*15,1+r*16,14,15,COL(s[b+k])); } });
  return g+'</svg>';
}
function netSVG(s, cmap){
  const FB={U:0,R:4,F:8,D:12,L:16,B:20}, POS={U:[1,0],L:[0,1],F:[1,1],R:[2,1],B:[3,1],D:[1,2]};
  let g='<svg viewBox="0 0 130 98" class="net" role="img" aria-label="Cube net">';
  for (const [f,[cx,cy]] of Object.entries(POS)) for (let k=0;k<4;k++){ const r=k>>1,c=k&1; g += rect(1+cx*32+c*15, 1+cy*32+r*15, 14, 14, COL(cmap?cmap[s[FB[f]+k]]:s[FB[f]+k])); }
  return g+'</svg>';
}
// a diagram that opens the 3D viewer
const diagOf = (c, s, strip) => c.g==='Ortega' ? (c.set==='OLL' ? caseSVG(s||c.state,'oll') : sidesSVG(s||c.state)) : caseSVG(s||c.state)+(c.g!=='CLL'||strip?sidesSVG(s||c.state):'');
const diagBtn = (c, opts={}) => `<button class="dbtn${c.set==='PBL'?' pblbtn':''}" data-v3="${c.id}" aria-label="Open ${c.full} in 3D">${diagOf(c)}${opts.tag===false?'':'<span class="tag3d">3D</span>'}</button>`;
// status buttons usable anywhere (drills, results)
const statusSeg = c => `<div class="row" style="justify-content:space-between"><span class="label">Status</span><div class="seg" role="group" aria-label="Status for ${c.full}" data-stid="${c.id}" style="flex-wrap:wrap;justify-content:flex-end">${['new','learning','learned','mastered'].map(s=>`<button aria-pressed="${status(c.id)===s}" data-st="${s}">${s[0].toUpperCase()+s.slice(1)}</button>`).join('')}</div></div>`;
document.addEventListener('click', e=>{ const b=e.target.closest('[data-st]'); if(!b) return; const id=b.closest('[data-stid]').dataset.stid; D.status[id]=b.dataset.st; stChanged(id); save();
  document.querySelectorAll(`[data-stid="${id}"] [data-st]`).forEach(x=>x.setAttribute('aria-pressed', String(x.dataset.st===b.dataset.st))); renderProgress(); });
