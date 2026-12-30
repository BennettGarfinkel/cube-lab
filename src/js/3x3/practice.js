// ---- cross and F2L practice: scrambles built for one step, timed on the same clock ----
// states are kept as drawn (white on top, green in front); after an x2 the white cross is on the bottom
const PRAC_W2 = {U:'D',D:'U',R:'L',L:'R',F:'F',B:'B'}, CR_LEVELS = ['any',2,3,4,5,6,7];
// from the scramble hold (white top, green front), the turn that brings each color to the bottom; white first on ties
const CR_HOLD = {D:'x2', U:'', F:"x'", B:'x', L:'z', R:"z'"}, CR_INV = {'':'', x2:'x2', "x'":'x', x:"x'", z:"z'", "z'":'z'}, CR_ORDER = ['D','U','F','B','L','R'];
function crossBest(st){ let best = null; for (const col of (cnOn() ? CR_ORDER : ['D'])){ const rot = CR_HOLD[col], c = AutoSolve.engine.crossSearch(rot ? Cube.apply(st, rot) : st, 8); if (c===null) continue; const n = c ? c.split(' ').length : 0; if (!best || n < best.n) best = {col, rot, sol:c, n}; } return best; }
// ZZ: white on the bottom (any color, if color neutral) with either pair of sides at the front and back, since which edges are bad depends on it
let EOS = null; const eoSolver = () => EOS || (EOS = makeEOCross(Cube));
const eoHolds = any => (any ? CR_ORDER : ['D']).flatMap(col=>['','y'].map(y=>({col, rot:(CR_HOLD[col]+' '+y).trim()})));
const isE = k => k==='eoc' || k==='zf2l';
const eoFront = r => CNAME[(r.rot ? Cube.apply(r.st, r.rot) : r.st)[22]];
const zfHold = r => `White on top, green in front. The ${CNAME[r.col]} cross is solved and every edge is oriented: hold it on the bottom${CR_HOLD[r.col] ? ` (${CR_HOLD[r.col]})` : ' (no turn needed)'} with ${eoFront({st:r.st, rot:CR_HOLD[r.col]})} in front, then time all four pairs without turning the cube.`;
const zzDrillName = k => ({eoc:'EOCross', eoccn:'EOCross any color', zf2l:'ZZ F2L', zf2lcn:'ZZ F2L any color'})[k] || null;
let crLvl = CR_LEVELS.includes(D.prefs.crLevel) ? D.prefs.crLevel : 'any', pracCur = null, pracQ = null;
// X-cross (a switch in the Cross drill): random scrambles, and the shortest cross plus one pair over every slot (and color, if color neutral)
const crE = () => D.prefs.crX ? 'x' : crLvl;
let XC = null;
function xcrossBest(st){ XC = XC || makeXCross(Cube); let best = null;
  for (const col of (cnOn() ? CR_ORDER : ['D'])){ const rot = CR_HOLD[col], b = XC.best(rot ? Cube.apply(st, rot) : st); if (b && (!best || b.n < best.n)) best = {col, rot, sol:b.sol, n:b.n, pair:b.pair}; }
  return best; }
const pairName = p => p ? `${CNAME[p[0]]}-${CNAME[p[1]]}` : '';
// EOLR drills: which EO cases (bits 0-10: the 11 with centers on, in Learn order; bit 11: all 12 with centers off)
const LSE_EOS = () => ALL_CASES.filter(c=>c.set==='LSE EO'), LSE_EOXS = () => ALL_CASES.filter(c=>c.set==='LSE EOx');
const lseMask = () => Number.isInteger(D.prefs.lseMask) && D.prefs.lseMask > 0 ? D.prefs.lseMask : (1<<11)-1;
// an EO case is the same up to a turn of the top, so its key is the smallest over the four turns
const eoKey = x => { let best = null; for (let k=0; k<4; k++){ const v = x.o.join('') + (x.c & 1); if (best===null || v < best) best = v; x = LSEK.step(x, LSEK.T[0]); } return best; };
let EO_BY = null;
const eoCaseOf = x => { if (!EO_BY){ EO_BY = {}; for (const c of [...LSE_EOS(), ...LSE_EOXS()]) EO_BY[eoKey(LSEK.read(c.state))] = c.id; } return EO_BY[eoKey(x)] || null; };
const lseOK = () => { const m = lseMask(), ok = new Set(); LSE_EOS().forEach((c,i)=>{ if (m & (1<<i)) ok.add(c.id); }); if (m & (1<<11)) LSE_EOXS().forEach(c=>ok.add(c.id)); return ok; };
const L_NAME = {eolr:'EOLR', eolrb:'EOLRb'};
const eoLabel = id => { const c = BYID[id]; return c ? c.name + (c.set==='LSE EOx' ? ' (centers off)' : '') : id; };
function lseGen(kind){ return new Promise(res=>setTimeout(()=>{ const goal = kind==='eolr' ? 'eolr' : 'lr', ok = lseOK(), d = LSEK.dist(goal);
    for (let tries=0; tries<600; tries++){ const w = []; for (let k=0; k<30; k++) w.push(pickOne(LSEK.MOVES)); const st = Cube.apply(S0, w.join(' ')), x = LSEK.read(st);
      if (!x || x.c===2) continue; const id = eoCaseOf(x); if (!id || !ok.has(id)) continue; const i = LSEK.enc(x); if (d[i]===0) continue;
      const sol = LSEK.solutions(i, goal, 1)[0]; return res(scrFor(st).then(scr => scr ? {scr, st, best:{sol, n:mvCount(sol)}, key:kind+'-'+id, eo:id} : null)); }
    res(null); }, 20)); }
const lseHold = kind => `Yellow on top, green in front. Both blocks and the top corners are solved. ${kind==='eolr' ? 'Orient every edge and put UL and UR on the bottom' : 'Orient every edge and solve UL and UR'}, then stop the timer. If the scramble ends with x or x', do that turn too.`;
const pracKey = () => isE(tPrac) ? tPrac + (cnOn() ? 'cn' : '') : isB(tPrac) ? (isFB(tPrac) && cnOn() ? tPrac + 'cn' : tPrac) : isL(tPrac) ? (pracCur && pracCur.key) || (pracLast && pracLast.kind===tPrac && pracLast.key) || tPrac+'-LSE-EO-1' : (tPrac==='cross' ? 'cross-' : 'f2l') + (cnOn() ? 'cn' + (tPrac==='cross' ? '-' : '') : '') + (tPrac==='cross' ? crE() : '');
const mvCount = a => a ? a.split(' ').length : 0;
const rTurns = n => { const out = []; let last = -1; while (out.length < n){ const f = rnd(6); if (f===last) continue; last = f; out.push('URFDLB'[f] + ['','2',"'"][rnd(3)]); } return out.join(' '); };
function pracGen(kind, lvl){ const cn = cnOn(), key = pracKey();
  if (kind==='eoc') return Scr.random().then(scr=>{ if (!scr) return null; const st = Cube.apply(S0, scr).map(c=>PRAC_W2[c]), b = eoSolver().best(st, eoHolds(cn)); return b ? {scr, st, best:b, col:b.col, key} : null; });
  // ZZ F2L: solve the EOCross of a random cube, then scramble to what's left
  if (kind==='zf2l') return new Promise(res=>setTimeout(()=>{ const col = cn ? CR_ORDER[rnd(6)] : 'D', rot = CR_HOLD[col], raw = Cube.apply(S0, rTurns(30)).map(c=>PRAC_W2[c]), s0 = rot ? Cube.apply(raw, rot) : raw, E = eoSolver(), sol = E.solve(E.recolor(s0));
      if (sol===null) return res(null); const done = sol ? Cube.apply(s0, sol) : s0, st = CR_INV[rot] ? Cube.apply(done, CR_INV[rot]) : done; res(Scr.forState(st.map(x=>PRAC_W2[x])).then(scr=>scr ? {scr, st, best:null, col, key} : null)); }, 0));
  if (kind==='cross' && lvl==='x') return Scr.random().then(scr=>new Promise(res=>setTimeout(()=>{ if (!scr) return res(null); const st = Cube.apply(S0, scr).map(c=>PRAC_W2[c]), b = xcrossBest(st); res(b ? {scr, st, best:b, col:b.col, key} : null); }, 0)));
  if (kind==='cross' && lvl==='any') return Scr.random().then(scr=>{ if (!scr) return null; const st = Cube.apply(S0, scr).map(c=>PRAC_W2[c]); return {scr, st, best: crossBest(st), key}; });
  // Tries run one at a time with a pause between them, so a hard-to-find scramble never freezes the page.
  // Taking moves off the front of the shortest cross leaves that cross exactly lvl moves long, and no other color can get shorter than that:
  // each of those turns changes any cross by at most one move, and the other colors started at least as long.
  return (async () => { const until = performance.now() + 6000;
    while (performance.now() < until){ await new Promise(r=>setTimeout(r, 0));
      const raw = Cube.apply(S0, rTurns(30)).map(c=>PRAC_W2[c]);
      if (kind==='f2l'){ const col = cn ? CR_ORDER[rnd(6)] : 'D', rot = CR_HOLD[col], s0 = rot ? Cube.apply(raw, rot) : raw, c = AutoSolve.engine.crossSearch(s0, 8); if (!c) continue;
        const done = Cube.apply(s0, c), st = CR_INV[rot] ? Cube.apply(done, CR_INV[rot]) : done, scr = await Scr.forState(st.map(x=>PRAC_W2[x])); return scr ? {scr, st, best:null, col, key} : null; }
      const b = crossBest(raw); if (!b || b.n < lvl) continue;
      const mv = b.sol.split(' '), cut = b.n - lvl, s0 = b.rot ? Cube.apply(raw, b.rot) : raw, mid = cut ? Cube.apply(s0, mv.slice(0, cut).join(' ')) : s0, st = CR_INV[b.rot] ? Cube.apply(mid, CR_INV[b.rot]) : mid;
      const scr = await Scr.forState(st.map(x=>PRAC_W2[x])); return scr ? {scr, st, best:{col:b.col, rot:b.rot, sol:mv.slice(cut).join(' '), n:lvl}, col:b.col, key} : null; }
    return null; })(); }
const pracFetch = () => (pracQ = {key: pracKey(), p: pracGen(tPrac, crE())});
function pracSetup(my){ if (isL(tPrac)) return lsePracSetup(my); if (isB(tPrac)) return blkPracSetup(my); if (cnOn() && crLvl===7){ crLvl = 6; D.prefs.crLevel = 6; save(); renderPrac(); } tCase = null; tReady = false; $('#tScr').closest('.scrbox').classList.remove('keep');
  $('#tScrLabel').textContent = 'Scramble'; $('#tNext').textContent = 'New scramble';
  const th = $('#tHold'); th.hidden = false; th.textContent = tPrac==='eoc' ? (cnOn() ? 'White on top, green in front. Plan an EOCross on any color, with any side in front, then time it.' : 'White on top, green in front, then turn it over (x2). Plan the white cross with every edge oriented, with any side in front, then time it.') : tPrac==='zf2l' ? 'White on top, green in front. The cross is solved and every edge is oriented: time all four pairs without turning the cube.' : tPrac==='cross' && crE()==='x' ? (cnOn() ? 'White on top, green in front. Plan a cross on any color plus one pair, then time both.' : 'White on top, green in front, then turn it over (x2). Plan the white cross plus one pair, then time both.') : cnOn() ? (tPrac==='cross' ? 'White on top, green in front. Plan a cross on any color, then time it.' : 'White on top, green in front. One cross is already solved: hold it on the bottom, then time all four pairs.') : 'White on top, green in front, then turn it over (x2). ' + (tPrac==='cross' ? 'Plan the white cross, then time it.' : 'The white cross is solved: time all four pairs.');
  $('#tScr').innerHTML = '<span class="loading sk" role="status">' + (Scr.ready ? 'Building a scramble…' : 'Preparing scrambles…') + '</span>'; if (tState==='idle') $('#tHint').textContent = HINTS.idle;
  const q = pracQ && pracQ.key===pracKey() ? pracQ : pracFetch(); pracQ = null;
  q.p.then(r=>{ if (my!==tGen) return; if (!r){ $('#tScr').innerHTML = '<span class="loading">Couldn\'t build that scramble. Tap New scramble.</span>'; return; }
    pracCur = r; tCase = {id:'prac'}; tReady = true; $('#tScr').textContent = r.scr; if (tPrac==='zf2l') th.textContent = zfHold(r); if (tPrac==='f2l' && cnOn()) th.textContent = `White on top, green in front. The ${CNAME[r.col]} cross is solved: hold it on the bottom (${CR_HOLD[r.col] || 'no turn needed'}), then time all four pairs.`; if (tState==='idle') setTState('idle'); pracFetch(); }); }
// first block: a random scramble and the shortest block over every side with white on the bottom (any color, if color neutral).
// Second block: the first block already built, then the shortest second block with R, r, U and M.
// Both blocks: the shortest first block, then the shortest second block from there.
const rTurns25 = () => { const out = []; let last = -1; while (out.length < 25){ const f = rnd(6); if (f===last) continue; last = f; out.push('URFDLB'[f] + ['','2',"'"][rnd(3)]); } return out.join(' '); };
function blkGen(kind){ return new Promise(res=>setTimeout(()=>{ const key = pracKey();
  if (isFB(kind)) return res(Scr.random().then(scr=>{ if (!scr) return null; const st = Cube.apply(S0, scr), b = RX.bestFB(st, cnOn()); if (!b) return null;
    if (kind==='f2b'){ const s2 = RX.sbSolve(b.sol ? Cube.apply(b.s, b.sol) : b.s); if (s2===null) return null; b.sol = [b.sol, s2].filter(Boolean).join(' '); b.n = mvCount(b.sol); }
    return {scr, st, best:{sol:b.sol, rot:b.rot, n:b.n, bot:b.bot, side:b.side}, key}; }));
  const st0 = Cube.apply(S0, rTurns25()), b = RX.bestFB(st0, false); if (!b) return res(null);
  const phys = Cube.apply(b.rot ? Cube.apply(st0, b.rot) : st0, b.sol || ''), sol = RX.sbSolve(b.sol ? Cube.apply(b.s, b.sol) : b.s); if (sol===null || !sol) return res(null);
  res(scrFor(phys).then(scr => scr ? {scr, st:Cube.apply(S0, scr), best:{sol, rot:'', n:mvCount(sol)}, key} : null)); }, 20)); }
// a both-blocks solution as its two parts. It's saved as one line; the first block ends where it's first built
function blkParts(kind, r){ if (kind!=='f2b') return [[kind, r.sol]]; const mv = r.sol ? r.sol.split(' ') : []; let s = RX.relabel(r.rot ? Cube.apply(r.st, r.rot) : r.st), i = 0;
  const done = () => [...RX.FB_E, ...RX.FB_C].every(h => RX.find(s, h)===h); while (i < mv.length && !done()) s = Cube.apply(s, mv[i++]); return [['fb', mv.slice(0, i).join(' ')], ['sb', mv.slice(i).join(' ')]]; }
const nMv = n => `${n} move${n===1?'':'s'}`;
// the best block or blocks, on the result card and in the drill's list
const blkSol = (kind, r) => (kind==='f2b' ? `<p class="stats">Shortest first block, then the shortest second block: ${nMv(mvCount(r.sol))}</p>` : '') + blkParts(kind, r).map(([k, a])=>`<span class="label">${kind==='f2b' ? B_NAME[k] : 'Shortest ' + B_NAME[k].toLowerCase()} · ${nMv(mvCount(a))}</span><div class="alg">${esc(a || 'Already built')}</div>`).join('');
const blkHold = kind => kind==='f2b' ? `Yellow on top, green in front. Build a first block ${cnOn() ? 'on any color' : 'with white on the bottom, on any side'}, then the second block across from it, then stop the timer.` : kind==='fb' ? `Yellow on top, green in front. Build a first block ${cnOn() ? 'on any color' : 'with white on the bottom, on any side'}, then stop the timer.` : 'Do the scramble, including any whole-cube turn at the end. The first block is then on the left with white on the bottom. Build the second block, then stop the timer.';
function blkPracSetup(my){ tCase = null; tReady = false; pracCur = null; $('#tScr').closest('.scrbox').classList.remove('keep'); $('#tScrLabel').textContent = 'Scramble'; $('#tNext').textContent = 'New scramble';
  const th = $('#tHold'); th.hidden = false; th.textContent = blkHold(tPrac); if (tState==='idle') $('#tHint').textContent = HINTS.idle;
  $('#tScr').innerHTML = '<span class="loading sk" role="status">' + (Scr.ready ? 'Building a scramble…' : 'Preparing scrambles…') + '</span>';
  blkGen(tPrac).then(r=>{ if (my!==tGen) return; if (!r){ $('#tScr').innerHTML = '<span class="loading">Couldn\'t build that scramble. Tap New scramble.</span>'; return; }
    pracCur = r; tCase = {id:'prac'}; tReady = true; $('#tScr').textContent = r.scr; if (tState==='idle') setTState('idle'); pracNote(); }); }
// cross, F2L, block and EOLR practice: the same "Show the scrambled cube" row as Solve (starts closed, stays open between scrambles).
// The net is drawn the way the drill says to hold the cube, the same as its solution viewer.
function drillSt(){ if (tPrac!=='algs' || tKind==='atk' || !tCase || $('#tScr').querySelector('.loading')) return null; try { return {st:Cube.apply(S0, $('#tScr').textContent.trim())}; } catch(e){ return null; } }
function tPrevRender(){ const w = $('#tPrevWrap'), box = $('#tPrev'), r = tCase && tCase.id==='prac' && pracCur && pracCur.scr===$('#tScr').textContent ? pracCur : drillSt();
  w.hidden = !r; const v = D.prefs.sPrevView==='3d' ? '3d' : 'net';
  $('#tPrevView').innerHTML = [['net','Net'],['3d','3D']].map(([k,l])=>`<button aria-pressed="${v===k}" data-pv="${k}">${l}</button>`).join('');
  if (!r || !w.open){ box.innerHTML = ''; return; }
  if (v==='net'){ box.innerHTML = netSVG(r.st); return; }
  box.innerHTML = '<div style="display:flex;flex-direction:column;align-items:center;gap:6px;width:100%"><div class="stage3d" id="t3d" style="max-width:260px"></div><p class="stats" style="text-align:center">Drag to turn it.</p></div>';
  Cube3D.mount($('#t3d'), r.st, true, true); }
new MutationObserver(tPrevRender).observe($('#tScr'), {childList:true, characterData:true, subtree:true});
$('#tPrevWrap').addEventListener('toggle', tPrevRender);
$('#tPrevView').addEventListener('click', e=>{ const b = e.target.closest('[data-pv]'); if (!b) return; D.prefs.sPrevView = b.dataset.pv; save(); tPrevRender(); });
function lsePracSetup(my){ tCase = null; tReady = false; pracCur = null; $('#tScr').closest('.scrbox').classList.remove('keep'); $('#tScrLabel').textContent = 'Scramble'; $('#tNext').textContent = 'New scramble';
  const th = $('#tHold'); th.hidden = false; th.textContent = lseHold(tPrac); if (tState==='idle') $('#tHint').textContent = HINTS.idle;
  $('#tScr').innerHTML = '<span class="loading sk" role="status">' + (Scr.ready ? 'Building a scramble…' : 'Preparing scrambles…') + '</span>';
  lseGen(tPrac).then(r=>{ if (my!==tGen) return; if (!r){ $('#tScr').innerHTML = '<span class="loading">Couldn\'t build that scramble. Tap New scramble.</span>'; return; }
    pracCur = r; tCase = {id:'prac'}; tReady = true; $('#tScr').textContent = r.scr; th.textContent = lseHold(tPrac) + ` EO case: ${eoLabel(r.eo)}.`; if (tState==='idle') setTState('idle'); pracNote(); PC.render(); }); }
function pracStats(key){ const a = (D.prac[key]||[]).map(x=>x[0]); if (!a.length) return null;
  const ao = k => { if (a.length < k) return null; const w = a.slice(-k).sort((x,y)=>x-y).slice(1, k-1); return w.reduce((p,q)=>p+q,0)/w.length; };
  return {n:a.length, best:Math.min(...a), ao5:ao(5), ao12:ao(12)}; }
const pracLine = st => st ? [`best ${fmtA(st.best)}`, st.ao5!==null ? `ao5 ${fmtA(st.ao5)}` : '', st.ao12!==null ? `ao12 ${fmtA(st.ao12)}` : '', `${st.n} timed`].filter(Boolean).join(' · ') : '';
function pracStop(ms){ const r = pracCur; if (!r) return; const key = r.key || pracKey(), a = D.prac[key] || (D.prac[key] = []), t = +(ms/1000).toFixed(2), ts = Math.round(Date.now()/1000), prior = a.map(x=>x[0]);
  const b = r.best || {col:r.col || 'D', rot:'x2', sol:'', n:0};
  if (isB(tPrac)){ a.push([t, ts, r.scr, r.best.sol || '', r.best.side || '', r.best.rot || '']); if (a.length > 200) a.shift(); touchDay(); save(); PC.render();
    pracLast = {kind:tPrac, key, sol:r.best.sol || '', rot:r.best.rot || '', side:r.best.side || '', scr:r.scr, st:r.st, t, ts, pb: prior.length>0 && t < Math.min(...prior)}; if (pracLast.pb) setTimeout(()=>celebrate($('#tTime')||$('#tResult')), 60); pracCur = null; renderPracRes(); newScramble(); return; }
  if (isL(tPrac)){ a.push([t, ts, r.scr, r.best.sol, r.eo, '']); if (a.length > 200) a.shift(); touchDay(); save(); PC.render();
    pracLast = {kind:tPrac, key, eo:r.eo, sol:r.best.sol, scr:r.scr, st:r.st, t, ts, pb: prior.length>0 && t < Math.min(...prior)}; if (pracLast.pb) setTimeout(()=>celebrate($('#tTime')||$('#tResult')), 60); pracCur = null; renderPracRes(); newScramble(); return; }
  a.push(tPrac==='cross' || tPrac==='eoc' ? [t, ts, r.scr, b.sol || '', b.col, b.rot || ''] : [t, ts, r.scr, '', r.col || 'D', '']); if (a.length > 200) a.shift(); touchDay(); save(); PC.render(); pracLast = {kind:tPrac, lvl:crE(), key, hitKey:(cnOn() ? 'cn-' : '') + (tPrac==='eoc' ? 'eoc' : crE()), pair:b.pair, cn:cnOn(), col:b.col, rot:b.rot, sol:b.sol, scr:r.scr, st:r.st, t, ts, rated:false, pb: prior.length>0 && t < Math.min(...prior)}; if (pracLast.pb) setTimeout(()=>celebrate($('#tTime')||$('#tResult')), 60); pracCur = null; renderPracRes(); newScramble(); }
function pracNote(withStats){ if (isB(tPrac)){ const st = withStats===false ? null : pracStats(pracKey());
    $('#pracNote').textContent = [isFB(tPrac) ? (cnOn() ? 'Any color, any side' : 'White on the bottom, any side') : 'First block already built', pracLine(st)].filter(Boolean).join(' · '); return; }
  if (isL(tPrac)){ const k = pracKey(), st = withStats===false ? null : pracStats(k), n = lseOK().size;
    $('#pracNote').textContent = [`${n} EO case${n===1?'':'s'} picked`, st ? eoLabel(k.replace(/^eolrb?-/, '')) + ': ' + pracLine(st) : ''].filter(Boolean).join(' · '); return; } const st = withStats===false ? null : pracStats(pracKey()), m = tPrac==='cross' ? D.crs[(cnOn() ? 'cn-' : '') + crE()] : tPrac==='eoc' ? D.crs[(cnOn() ? 'cn-' : '') + 'eoc'] : null;
  $('#pracNote').textContent = [tPrac==='eoc' ? 'Random scrambles, ' + (cnOn() ? 'any color' : 'white on the bottom') + ', any side in front' : tPrac==='zf2l' ? 'EOCross already done' : tPrac==='cross' ? (crE()==='x' ? 'Random scrambles: the cross and any one pair' + (cnOn() ? ', any color' : '') : crLvl==='any' ? 'Fully random scrambles' + (cnOn() ? ', any color' : '') : `Every best cross${cnOn() ? ', on any color,' : ''} takes exactly ${crLvl} moves`) : cnOn() ? 'A cross on a random color is already solved' : 'The white cross is already solved', pracLine(st), m && m.n ? `best ${tPrac==='eoc' ? 'EOCross' : 'cross'} found ${m.c} of ${m.n} times` : ''].filter(Boolean).join(' · '); }
function renderPracRes(){ const box = $('#tResult'), r = pracLast;
  if (!r || r.kind!==tPrac || (r.kind==='cross' && r.lvl!==crE())){ box.hidden = true; pracNote(); return; }
  if (isB(r.kind)){ pracNote(false); box.hidden = false;
    box.innerHTML = `<div class="rhead"><h3>${B_NAME[r.kind]}</h3>${r.pb ? '<span class="tag pb">New best</span>' : ''}</div>
      <div class="rtime"><span class="rbig">${fmtA(r.t)}</span><span class="stats">${pracLine(pracStats(r.key))}</span></div>
      <p class="stats rscr">Scramble you solved: <span class="mono">${esc(r.scr)}</span></p>
      ${blkSol(r.kind, r)}
      ${isFB(r.kind) ? `<p class="rec">${r.rot ? `Hold it ${esc(r.rot)} first, so ${CNAME[r.side] || 'that side'} is on the left.` : `No turn first: ${CNAME[r.side] || 'that side'} is already on the left.`}</p>` : '<p class="rec">Moves are R, r, U and M only, so the first block stays put.</p>'}
      <div class="ractions"><button class="linkbtn" data-pv3="1">Watch it in 3D</button><button class="linkbtn ghost" data-pdel="1">Delete</button></div>`; return; }
  if (isL(r.kind)){ pracNote(false); const n = mvCount(r.sol); box.hidden = false;
    box.innerHTML = `<div class="rhead"><h3>${L_NAME[r.kind]} · ${esc(eoLabel(r.eo))}</h3>${r.pb ? '<span class="tag pb">New best</span>' : ''}</div>
      <div class="rtime"><span class="rbig">${fmtA(r.t)}</span><span class="stats">${pracLine(pracStats(r.key))}</span></div>
      <p class="stats rscr">Scramble you solved: <span class="mono">${esc(r.scr)}</span></p>
      <span class="label">Shortest ${L_NAME[r.kind]} · ${n} move${n===1?'':'s'}</span><div class="alg">${esc(r.sol)}</div>
      <div class="ractions"><button class="linkbtn" data-pv3="1">Watch it in 3D</button><button class="linkbtn ghost" data-pdel="1">Delete</button></div>`; return; }
  pracNote(false);
  const n = mvCount(r.sol); box.hidden = false;
  box.innerHTML = `<div class="rhead"><h3>${r.kind==='cross' ? (r.lvl==='x' ? 'X-cross' : 'Cross' + (r.lvl==='any' ? '' : ` · ${r.lvl} moves`)) : zzDrillName(r.kind) || 'F2L'}</h3>${r.pb ? '<span class="tag pb">New best</span>' : ''}</div>
    <div class="rtime"><span class="rbig">${fmtA(r.t)}</span><span class="stats">${pracLine(pracStats(r.key))}</span></div>
    <p class="stats rscr">Scramble you solved: <span class="mono">${esc(r.scr)}</span></p>
    ${r.kind==='eoc' ? `<span class="label">Shortest EOCross · ${n} move${n===1?'':'s'}${r.cn ? ' · ' + CNAME[r.col] : ''}</span><div class="alg">${esc(r.sol || 'Already solved')}</div><p class="rec">${r.rot ? `Turn the cube ${r.rot} first, so ${CNAME[r.col]} is on the bottom and ${eoFront(r)} is in front.` : `${cap(CNAME[r.col])} is already on the bottom, so no turn first.`}</p>
      ${r.rated ? '' : `<div class="ractions" style="flex-wrap:wrap"><span class="stats">Did you find ${n===8 || n===11 || n===18 ? 'an' : 'a'} ${n}-move EOCross?</span><span class="row"><button class="btn good sm" data-pr="1">Yes</button><button class="btn alt sm" data-pr="0">Longer</button></span></div>`}` : ''}
    ${r.kind==='cross' ? `<span class="label">${r.lvl==='x' ? 'Best X-cross' : 'Best cross'} · ${n} move${n===1?'':'s'}${r.cn ? ' · ' + CNAME[r.col] : ''}${r.lvl==='x' && r.pair ? ' · ' + pairName(r.pair) + ' pair' : ''}</span><div class="alg">${esc(r.sol || 'Already solved')}</div><p class="rec">${r.rot ? `Turn the cube ${r.rot} first, so ${CNAME[r.col]} is on the bottom.` : `${cap(CNAME[r.col])} is already on the bottom, so no turn first.`}</p>
      ${r.rated ? '' : `<div class="ractions" style="flex-wrap:wrap"><span class="stats">Did you find ${n===8 || n===11 || n===18 ? 'an' : 'a'} ${n}-move ${r.lvl==='x' ? 'X-cross' : 'cross'}?</span><span class="row"><button class="btn good sm" data-pr="1">Yes</button><button class="btn alt sm" data-pr="0">Longer</button></span></div>`}` : ''}
    <div class="ractions"><button class="linkbtn" ${r.kind==='cross' || r.kind==='eoc' ? 'data-pv3="1">Watch it in 3D' : 'data-pauto="1">Compare with the auto solver'}</button><button class="linkbtn ghost" data-pdel="1">Delete</button></div>`; }
$('#tResult').addEventListener('click', e=>{ const r = pracLast; if (tPrac==='algs' || !r) return;
  const h = e.target.closest('[data-pr]'); if (h && !r.rated){ r.rated = true; const m = D.crs[r.hitKey] || (D.crs[r.hitKey] = {n:0, c:0}); m.n++; if (h.dataset.pr==='1') m.c++; save(); renderPracRes(); return; }
  if (e.target.closest('[data-pv3]')){ pracView(r, isL(r.kind) || isB(r.kind) || r.kind==='eoc' ? r.kind : r.lvl==='x' ? 'xcross' : 'cross'); return; }
  const au = e.target.closest('[data-pauto]'); if (au){ pracView(r, 'f2l', au); return; }
  if (e.target.closest('[data-pdel]')){ const a = D.prac[r.key]; let gone = [r.t, r.ts]; if (a){ const i = a.findIndex(x=>x[1]===r.ts && x[0]===r.t); if (i>=0) gone = a.splice(i,1)[0]; if (!a.length) delete D.prac[r.key]; } pracLast = null; save(); renderPracRes(); PC.render();
    Toast.show(`Deleted ${fmtA(r.t)}`, ()=>{ const b = D.prac[r.key] || (D.prac[r.key] = []); b.push(gone); b.sort((x,y)=>x[1]-y[1]); pracLast = r; save(); renderPracRes(); PC.render(); }); } });
// the 3D view and auto solver, shared by the result card and the drill catalog
function pracView(r, kind, el){ if (kind==='eoc'){ const n = mvCount(r.sol); Viewer.openSolve('EOCross: ' + r.scr, `Shortest EOCross · ${n} move${n===1?'':'s'}`, r.st, [...(r.rot ? [{label:`Hold ${CNAME[r.col]} on the bottom, ${eoFront(r)} in front`, moves:r.rot, kind:'rot'}] : []), {label:`EOCross (${CNAME[r.col]})`, moves:r.sol, kind:'cross'}]); return; }
   if (isB(kind)){ const n = mvCount(r.sol); Viewer.openSolve(B_NAME[kind] + ': ' + r.scr, kind==='f2b' ? `Both blocks · ${nMv(n)}` : `Shortest ${B_NAME[kind].toLowerCase()} · ${nMv(n)}`, r.st, [...(r.rot ? [{label:kind==='f2b' ? 'Hold the first block side on the left' : 'Hold the block side on the left', moves:r.rot, kind:'rot'}] : []), ...blkParts(kind, r).map(([k, a])=>({label:B_NAME[k], moves:a, kind:k==='fb' ? 'cross' : 'f2l'}))], 'Drag to look around. The cube starts as the scramble leaves it, yellow on top, green in front.'); return; }
  if (isL(kind)){ const n = mvCount(r.sol); Viewer.openSolve(L_NAME[kind] + ': ' + r.scr, `Shortest ${L_NAME[kind]} · ${n} move${n===1?'':'s'}`, r.st, [{label:L_NAME[kind], moves:r.sol, kind:'cross'}], 'Drag to look around. Yellow on top, green in front; blocks and top corners are solved.'); return; }
  if (kind==='cross' || kind==='xcross'){ const n = mvCount(r.sol), X = kind==='xcross'; Viewer.openSolve((X ? 'X-cross: ' : 'Cross: ') + r.scr, `Best ${X ? 'X-cross' : 'cross'} · ${n} move${n===1?'':'s'}`, r.st, [...(r.rot ? [{label:`Hold ${CNAME[r.col]} on the bottom`, moves:r.rot, kind:'rot'}] : []), {label:`${X ? 'X-cross' : 'Cross'} (${CNAME[r.col]})`, moves:r.sol, kind:'cross'}]); }
  else AutoSolve.run(Cube.apply(S0, r.scr).map(c=>PRAC_W2[c]), 'F2L: ' + r.scr, el); }
const pracRec = (rec, key) => key && /^((fb|f2b)(cn)?|sb)$/.test(key) ? {scr:rec[2], st:Cube.apply(S0, rec[2]), sol:rec[3] || '', side:rec[4] || '', rot:rec[5] || ''} : key && /^eolrb?-/.test(key) ? {scr:rec[2], st:Cube.apply(S0, rec[2]), sol:rec[3] || '', eo:rec[4]} : ({scr:rec[2], st:Cube.apply(S0, rec[2]).map(c=>PRAC_W2[c]), sol:rec[3] || '', col:rec[4] || 'D', rot:rec[5] || ''});
const blkDrillName = k => k==='fb' ? 'First block' : k==='fbcn' ? 'First block any color' : k==='sb' ? 'Second block' : k==='f2b' ? 'Both blocks' : k==='f2bcn' ? 'Both blocks any color' : null, blkKind = k => k.replace('cn','');
const lseDrillName = k => { const m = /^(eolrb?)-(LSE-EOx?-\d+)$/.exec(k); return m ? `${L_NAME[m[1]]}: ${eoLabel(m[2])}` : null; };
const PC = makePracCat({$, D, save, esc, fmt:fmtA, key:()=>pracKey(), toast:t=>Toast.show(t), undo:(t, fn)=>Toast.show(t, fn),
  name:k=>{ if (zzDrillName(k)) return zzDrillName(k); if (blkDrillName(k)) return blkDrillName(k); if (lseDrillName(k)) return lseDrillName(k); let m = /^cross-(cn-)?(any|\d|x)$/.exec(k); if (m) return m[2]==='x' ? `X-cross${m[1]?' any color':''}` : `Cross${m[2]==='any'?'':' ('+m[2]+' moves)'}${m[1]?' any color':''}`; return k==='f2l' ? 'F2L' : k==='f2lcn' ? 'F2L any color' : null; },
  solLine:(r, key)=>{ if (blkDrillName(key)){ return `${blkSol(blkKind(key), pracRec(r, key))}${r[5] ? `<p class="rec">Hold it ${esc(r[5])} first.</p>` : ''}`; }
    if (/^eolrb?-/.test(key)){ const n = mvCount(r[3] || ''); return `<span class="label">Shortest ${L_NAME[key.split('-')[0]]} · ${n} move${n===1?'':'s'}</span><div class="alg">${esc(r[3] || '')}</div>`; }
    if (key.startsWith('eoc')){ const n = mvCount(r[3] || ''); return `<span class="label">Shortest EOCross · ${n} move${n===1?'':'s'} · ${CNAME[r[4]] || 'white'}</span><div class="alg">${esc(r[3] || 'Already solved')}</div>${r[5] ? `<p class="rec">Turn the cube ${esc(r[5])} first.</p>` : ''}`; }
    if (!key.startsWith('cross')) return r[4] && key==='f2lcn' ? `<p class="rec">The ${CNAME[r[4]]} cross was already solved.</p>` : ''; const n = mvCount(r[3] || '');
    return `<span class="label">${/-x$/.test(key) ? 'Best X-cross' : 'Best cross'} · ${n} move${n===1?'':'s'} · ${CNAME[r[4]] || 'white'}</span><div class="alg">${esc(r[3] || 'Already solved')}</div>${r[5] ? `<p class="rec">Turn the cube ${r[5]} first.</p>` : ''}`; },
  canView:()=>true, viewLabel:key=>key.startsWith('cross') || key.startsWith('eoc') || /^eolrb?-/.test(key) || blkDrillName(key) ? 'Watch it in 3D' : 'Compare with the auto solver',
  view:(rec, key, el)=>pracView(pracRec(rec, key), key.startsWith('eoc') ? 'eoc' : blkDrillName(key) ? blkKind(key) : /^eolrb?-/.test(key) ? key.split('-')[0] : key.startsWith('cross') ? (/-x$/.test(key) ? 'xcross' : 'cross') : 'f2l', el),
  again:rec=>{ if (isB(tPrac)){ ++tGen; const r = pracRec(rec, tPrac); pracCur = {scr:r.scr, st:r.st, best:{sol:r.sol, rot:r.rot, side:r.side, n:mvCount(r.sol)}, key:pracKey()};
      tCase = {id:'prac'}; tReady = true; $('#tScr').textContent = r.scr; $('#tHold').textContent = blkHold(tPrac); if (tState==='idle') setTState('idle'); return; }
    if (isL(tPrac)){ ++tGen; const r = pracRec(rec, 'eolr-'); pracCur = {scr:r.scr, st:r.st, best:{sol:r.sol, n:mvCount(r.sol)}, key:tPrac+'-'+r.eo, eo:r.eo};
      tCase = {id:'prac'}; tReady = true; $('#tScr').textContent = r.scr; $('#tHold').textContent = lseHold(tPrac) + ` EO case: ${eoLabel(r.eo)}.`; if (tState==='idle') setTState('idle'); return; }
    const my = ++tGen, r = pracRec(rec), cross = tPrac==='cross' || tPrac==='eoc'; pracCur = {scr:r.scr, st:r.st, col:r.col, best: cross ? {col:r.col, rot:r.rot, sol:r.sol, n:mvCount(r.sol)} : null, key:pracKey()};
    tCase = {id:'prac'}; tReady = true; $('#tScr').textContent = r.scr; if (tPrac==='zf2l') $('#tHold').textContent = zfHold(r); else if (!cross && cnOn()) $('#tHold').textContent = `White on top, green in front. The ${CNAME[r.col]} cross is solved: hold it on the bottom (${CR_HOLD[r.col] || 'no turn needed'}), then time all four pairs.`; if (tState==='idle') setTState('idle'); },
  changed:gone=>{ if (gone && pracLast && pracLast.ts===gone[1] && pracLast.t===gone[0]){ pracLast = null; renderPracRes(); } else pracNote(); } });
function renderPrac(){ const kinds = isZZ() ? [['algs','Algs'],['eoc','EOCross'],['zf2l','F2L']] : isRoux() ? [['algs','Algs'],['fb','FB'],['sb','SB'],['f2b','F2B'], ...(eolrOn() ? [['eolr','EOLR'],['eolrb','EOLRb']] : [])] : [['algs','Algs'],['cross','Cross'],['f2l','F2L']];
  $('#tPrac').hidden = kinds.length < 2; rowKeep($('#tPrac'), kinds.map(([v,l])=>`<button aria-pressed="${tPrac===v}" data-tp="${v}">${l}</button>`).join(''));
  const on = tPrac!=='algs'; $('#tKind').hidden = on; $('#tSettings').hidden = on; $('#tGroups').hidden = on; $('#tRecent').hidden = on; $('#csPanel').hidden = on; $('#tFocusRow').hidden = on || !tFocus;
  $('#pracGuide').hidden = !['cross','fb','sb','f2b','eoc'].includes(tPrac) || !!D.prefs['gStep_'+method()] || Object.keys(D.prac).reduce((n, k)=>n + (k.startsWith(tPrac) ? D.prac[k].length : 0), 0) >= 3; $('#pracGuide').textContent = stepLink();
  $('#pracCat').hidden = !on; if (on){ PC.reset(); PC.render(); }
  $('#pracOpts').hidden = !on; $('#crKind').hidden = tPrac!=='cross'; $('#crLevel').hidden = tPrac!=='cross' || crE()==='x'; $('#pracOptLabel').hidden = (tPrac!=='cross' || crE()==='x') && !isL(tPrac);
  if (tPrac==='cross') $('#crKind').innerHTML = [['','Cross'],['x','X-cross']].map(([v,l])=>`<button aria-pressed="${(D.prefs.crX ? 'x' : '')===v}" data-ck="${v}">${l}</button>`).join(''); $('#lseEO').hidden = !isL(tPrac);
  $('#pracOptLabel').textContent = isL(tPrac) ? 'EO cases' : 'Moves in the best cross';
  if (isL(tPrac)) $('#lseEO').innerHTML = LSE_EOS().map((c,i)=>`<button class="chip" aria-pressed="${!!(lseMask() & (1<<i))}" data-leo="${i}">${esc(c.name)}</button>`).join('') + `<button class="chip" aria-pressed="${!!(lseMask() & (1<<11))}" data-leo="11">Centers off (all 12)</button>`;
  if (tPrac==='cross') $('#crLevel').innerHTML = CR_LEVELS.filter(v=>!(v===7 && cnOn())).map(v=>`<button aria-pressed="${crLvl===v}" data-cl="${v}">${v==='any'?'Any':v}</button>`).join('');
  if (on) pracNote(); }
function setPrac(v){ tPrac = v; D.prefs.tPrac = v; save(); pracLast = null; tCase = null; renderPrac(); renderTRes(); newScramble(); }
$('#tPrac').addEventListener('click', e=>{ const b = e.target.closest('[data-tp]'); if (!b || b.dataset.tp===tPrac || (tState!=='idle' && tState!=='stopped')) return; setPrac(b.dataset.tp); });
$('#lseEO').addEventListener('click', e=>{ const b = e.target.closest('[data-leo]'); if (!b || (tState!=='idle' && tState!=='stopped')) return; const m = lseMask() ^ (1 << +b.dataset.leo); if (!m) return; D.prefs.lseMask = m; save(); renderPrac(); newScramble(); });
$('#crKind').addEventListener('click', e=>{ const b = e.target.closest('[data-ck]'); if (!b || (tState!=='idle' && tState!=='stopped')) return; D.prefs.crX = b.dataset.ck==='x'; save(); renderPrac(); renderPracRes(); newScramble(); });
$('#crLevel').addEventListener('click', e=>{ const b = e.target.closest('[data-cl]'); if (!b || (tState!=='idle' && tState!=='stopped')) return; crLvl = b.dataset.cl==='any' ? 'any' : +b.dataset.cl; D.prefs.crLevel = crLvl; save(); renderPrac(); renderPracRes(); newScramble(); });
renderPrac();
