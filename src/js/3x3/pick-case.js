// ---- Pick the case (Cards): name the case from what you'd see mid-solve; uses the Cards options ----
let rd = null, rdRaf = 0; const rdSess = {n:0, c:0, t:[]};
// recent answers this session; ✕ deletes the time and takes back the right / wrong
const rdRecent = [];
function renderRdRecent(){ const box=$('#rdRecent'); box.hidden = !rdRecent.length; if (box.hidden) return;
  box.innerHTML = `<span class="label">Recent cases</span>` + rdRecent.map((e,i)=>{ const c=BYID[e.id]; return `<div class="crow"><span>${esc(c?c.full:e.id)}</span><span class="ct">${e.t.toFixed(2)}s</span><span class="cres" style="color:var(--${e.ok?'good':'bad'})">${e.ok?'Right':'Wrong'}</span><button class="cdel" data-rddel="${i}" aria-label="Delete this answer">✕</button></div>`; }).join(''); }
$('#rdRecent').addEventListener('click', ev=>{ const b=ev.target.closest('[data-rddel]'); if(!b) return; const i=+b.dataset.rddel, e=rdRecent[i]; if(!e) return;
  const newest = !rdRecent.slice(0,i).some(x=>x.id===e.id);
  D.rd.n = Math.max(0,(D.rd.n||0)-1); if (e.ok) D.rd.c = Math.max(0,(D.rd.c||0)-1);
  rdSess.n = Math.max(0,rdSess.n-1); if (e.ok){ rdSess.c = Math.max(0,rdSess.c-1); const j = rdSess.t.lastIndexOf(e.t); if (j>=0) rdSess.t.splice(j,1); }
  const miss = D.rd.miss || (D.rd.miss = {});
  if (newest){ if (e.prevMiss) miss[e.id] = e.prevMiss; else delete miss[e.id]; }
  else if (e.ok) miss[e.id] = (miss[e.id]||0)+1; else { miss[e.id] = (miss[e.id]||0)-1; if (miss[e.id]<=0) delete miss[e.id]; }
  const s = D.cards[e.id]; if (s && newest){ if (e.prevL) s.l = e.prevL; else delete s.l; if (!s.h && !s.m && !s.t && !s.l) delete D.cards[e.id]; }
  if (e.kept){ const r = D.recog[e.id]; if (r){ const j = r.lastIndexOf(+e.t.toFixed(2)); if (j>=0) r.splice(j,1); if (!r.length) delete D.recog[e.id]; } }
  rdRecent.splice(i,1); save(); rdStats(); renderRdRecent(); });
const rdPool = () => poolCases();
function rdPick(pool){ const miss = (D.rd.miss)||{}; const w = pool.map(c=>(rd && rd.c===c && pool.length>1) ? 0 : 1+2*(miss[c.id]||0)+(status(c.id)==='learning'?1:0)); let t = Math.random()*w.reduce((a,b)=>a+b,0); for (let i=0;i<pool.length;i++){ t-=w[i]; if (t<=0 && w[i]>0) return pool[i]; } return pool[0]; }
function rdNew(){ cancelAnimationFrame(rdRaf); const pool = rdPool();
  if (!pool.length){ rd = null; $('#rdStage').innerHTML = '<p class="lede" style="text-align:center">No cases match. Mark some as Learning in the Learn tab, or change Options.</p>'; return; }
  const c = rdPick(pool), st = variant(c), cmap = pickMap();
  // answer choices: every PLL by name; otherwise six cases from the same set first, then the same group
  let opts;
  if (c.g==='PLL') opts = null;
  else { const same = CASES.filter(x=>x!==c && x.set===c.set && x.sub===c.sub && (c.g!=='CPLS' || x.pair===c.pair)), grp = CASES.filter(x=>x!==c && x.g===c.g && x.set!==c.set);
    const sh = a => a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
    opts = sh([c, ...sh(same).slice(0,5), ...sh(grp)].slice(0,6)); }
  rd = {c, st, cmap, opts, t0:0, armed:false, done:null, fresh3d:true}; renderRd(); }
function rdTick(){ const el=$('#rdClock'); if (!el || !rd || rd.done) return; el.textContent = ((performance.now()-rd.t0)/1000).toFixed(2); rdRaf = requestAnimationFrame(rdTick); }
function renderRd(){ if (!rd) return; const c = rd.c, view0 = cardViewOf(isF2Lg(c)), view = view0==='3d' && rd.done ? (isF2Lg(c) ? 'iso' : 'top') : view0;
  const pic = view==='3d' ? stage3dHTML('rd3d') : `<div class="big">${view==='iso' ? isoSVG(c, rd.st, {cmap:rd.cmap}) : topSVG(c, rd.st, {arrows:[], cmap:rd.cmap})}</div>`;
  const mount = () => { if (view==='3d'){ Cube3D.mount($('#rd3d'), rd.st.map(v=>rd.cmap[v]), rd.fresh3d); rd.fresh3d = false; } };
  if (!rd.armed){ $('#rdStage').innerHTML = `<div class="cpic"><div class="big blank" aria-hidden="true">${view!=='top'?isoSVG(null, blankState(), {mode:'all'}):topSVG(c, blankState(), {mode:'pll', arrows:[]})}</div></div><div class="ctxt"><p class="lede" style="text-align:center">Tap Start (or press space). The case appears and the clock runs until you pick an answer.</p><button class="btn" data-rd="arm">Start</button></div>`; return; }
  if (rd.done){ const ok = rd.done.ok, pk = rd.done.pick;
    $('#rdStage').innerHTML = `<p class="verdict ${ok?'ok':'no'}">${ok?'Right':'Not quite'} · ${rd.done.t.toFixed(2)}s</p><div class="cpic">${pic}</div><div class="ctxt">
      ${ok?'':`<p class="stats" style="text-align:center">You picked <b style="color:var(--ink)">${esc(pk.full)}</b>.</p>`}
      <h2>${esc(c.full)}</h2><div class="alg">${esc(algOf(c))}</div>${spot(c,true)}
      <div class="row"><button class="btn alt" data-v3="${c.id}">Turn in 3D</button><button class="btn" data-rd="next">Next</button></div>${statusSeg(c)}</div>`; return; }
  const choices = rd.opts ? `<div class="pick">${rd.opts.map(o=>`<button data-ans="${o.id}">${o.g==='ZZ F2L' || isLS(o.g) ? isoSVG(o, o.state) : topSVG(o, o.state, {arrows:[]})}<span>${esc(o.name)}</span></button>`).join('')}</div>`
    : `<div class="names">${GSETS.PLL.map(s=>`<div class="nrow"><span class="label">${esc(SET_SHORT[s]||s)}</span><div class="nbtns">${CASES.filter(x=>x.set===s).map(o=>`<button data-ans="${o.id}">${esc(o.name)}</button>`).join('')}</div></div>`).join('')}</div>`;
  $('#rdStage').innerHTML = `<div class="recog" id="rdClock" aria-live="off">0.00</div><div class="cpic">${pic}</div><div class="ctxt"><p class="stats" style="text-align:center">${c.g==='PLL'?'Which PLL is it?':'Which case is it?'} The top may be turned, and any side may be in front.</p>${choices}</div>`;
  mount(); rd.t0 = performance.now(); cancelAnimationFrame(rdRaf); rdRaf = requestAnimationFrame(rdTick); }
$('#rdStage').addEventListener('click', e=>{ const b = e.target.closest('[data-rd],[data-ans]'); if (!b || !rd) return;
  if (b.dataset.rd==='arm'){ rd.armed = true; renderRd(); return; }
  if (b.dataset.rd==='next'){ rdNew(); rd.armed = true; renderRd(); return; }
  if (b.dataset.ans && !rd.done){ cancelAnimationFrame(rdRaf); const t = (performance.now()-rd.t0)/1000, pick = BYID[b.dataset.ans], ok = pick===rd.c;
    const prevMiss = (D.rd.miss||{})[rd.c.id]||0, prevL = (D.cards[rd.c.id]||{}).l;
    rd.done = {ok, t, pick}; touchDay(); D.rd.n = (D.rd.n||0)+1; if (ok) D.rd.c = (D.rd.c||0)+1; rdSess.n++; if (ok){ rdSess.c++; rdSess.t.push(t); }
    const miss = D.rd.miss || (D.rd.miss = {}); if (ok){ if (miss[rd.c.id]) { miss[rd.c.id]--; if (!miss[rd.c.id]) delete miss[rd.c.id]; } } else miss[rd.c.id] = (miss[rd.c.id]||0)+1;
    const kept = ok && t < 20; if (kept){ const r = D.recog[rd.c.id] || (D.recog[rd.c.id] = []); r.push(+t.toFixed(2)); if (r.length>20) r.shift(); }
    rdRecent.unshift({id:rd.c.id, ok, t, kept, prevMiss, prevL}); if (rdRecent.length>8) rdRecent.pop(); renderRdRecent();
    { const s = D.cards[rd.c.id] || (D.cards[rd.c.id] = {h:0, m:0}); s.l = ((s.l||'') + (ok ? 'h' : 'm')).slice(-10); }
    save(); renderRd(); rdStats(); } });
function rdStats(){ const m = rdSess.t.length ? rdSess.t.reduce((a,b)=>a+b,0)/rdSess.t.length : null;
  $('#rdStats').textContent = rdSess.n ? `This session: ${rdSess.c} of ${rdSess.n} right${m!==null?` · average ${m.toFixed(2)}s when right`:''}` : (D.rd.n ? `All time: ${D.rd.c} of ${D.rd.n} right` : '');
  const miss = D.rd.miss || {}, ids = Object.keys(miss).filter(id=>BYID[id]).sort((a,b)=>miss[b]-miss[a]).slice(0,8), box = $('#rdMissed');
  box.hidden = !ids.length; if (ids.length) box.innerHTML = `<div class="row" style="justify-content:space-between"><span class="label">Mixed up most</span><button class="linkbtn" id="rdMissClear">Clear</button></div><div class="olist">${ids.map(id=>{ const c=BYID[id]; return `<div class="oitem">${diagBtn(c,{tag:false})}<div><b>${esc(c.full)}</b><span class="stats">${miss[id]} miss${miss[id]>1?'es':''}</span></div></div>`; }).join('')}</div>`; }
$('#rdMissed').addEventListener('click', e=>{ if (e.target.closest('#rdMissClear')){ D.rd.miss = {}; save(); rdStats(); } });
document.addEventListener('keydown', e=>{ if ($('#v-cards').hidden || cardMode!=='pick' || !$('#sheet').hidden || e.target.matches('input, select, textarea') || !rd || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code==='Space'){ e.preventDefault(); if (!rd.armed){ rd.armed = true; renderRd(); } else if (rd.done){ rdNew(); rd.armed = true; renderRd(); } } });
