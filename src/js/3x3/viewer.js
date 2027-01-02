// ---------- 3D viewer ----------
let threeFailed = false;
function loadThree(){ return CubeLab.loadThree().catch(e => { threeFailed = true; throw e; }); }
const Viewer = (() => {
  const HEX = {U:0xF5D80F,F:0x1FA34A,R:0xF2851D,B:0x2463D6,L:0xD6322E,D:0xFFFFFF,X:0x9AA1AD};
  let ok = typeof THREE !== 'undefined', inited=false, renderer, scene, camera, root, pivot, cubies=[], stickers=[];
  let theta=0.62, phi=0.5, raf=0, open=false;
  let state=null, base=null, toks=[], pos=0, off=0, busy=false, queue=[], playing=false, mod='', settingUp=false, setupToks=[];
  let opts=[], curCase=null, curIdx=0;
  const groups = {}; Cube.ST.forEach((s,i)=>{ const k = CUBIE[i]; (groups[k] = groups[k] || []).push(i); });
  function init(){
    renderer = new THREE.WebGLRenderer({antialias:true, alpha:true}); renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(30,1,0.1,100);
    root = new THREE.Group(); scene.add(root); pivot = new THREE.Group(); root.add(pivot);
    const body = new THREE.BoxGeometry(0.98,0.98,0.98), bodyMat = new THREE.MeshBasicMaterial({color:0x16181e});
    const sh = new THREE.Shape(), w=0.42, r=0.09; sh.moveTo(-w+r,-w); sh.lineTo(w-r,-w); sh.quadraticCurveTo(w,-w,w,-w+r); sh.lineTo(w,w-r); sh.quadraticCurveTo(w,w,w-r,w); sh.lineTo(-w+r,w); sh.quadraticCurveTo(-w,w,-w,w-r); sh.lineTo(-w,-w+r); sh.quadraticCurveTo(-w,-w,-w+r,-w);
    const sg = new THREE.ShapeGeometry(sh);
    for (const [k, idx] of Object.entries(groups)){ const p = k.split(',').map(Number); const g = new THREE.Group(); g.userData.home = new THREE.Vector3(p[0],p[1],p[2]); g.userData.p = p; g.position.copy(g.userData.home);
      g.add(new THREE.Mesh(body, bodyMat));
      idx.forEach(i=>{ const n = Cube.ST[i].n; const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({color:0x888888, side:THREE.DoubleSide}));
        m.position.set(n[0]*0.495,n[1]*0.495,n[2]*0.495); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), new THREE.Vector3(n[0],n[1],n[2])); g.add(m); stickers[i]=m; });
      root.add(g); cubies.push(g); }
    $('#vStage').appendChild(renderer.domElement);
    const el=renderer.domElement; let drag=null;
    el.addEventListener('pointerdown', e=>{ drag={x:e.clientX,y:e.clientY}; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e=>{ if(!drag) return; theta -= (e.clientX-drag.x)*0.01; phi = Math.max(-1.45, Math.min(1.45, phi + (e.clientY-drag.y)*0.01)); drag={x:e.clientX,y:e.clientY}; });
    const end=()=>{ drag=null; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    inited=true;
  }
  function paint(){ state.forEach((c,i)=>stickers[i].material.color.setHex(HEX[c]!==undefined?HEX[c]:HEX.X)); }
  function loop(){ if(!open) return; const st=$('#vStage'); const w=st.clientWidth; if(renderer.domElement.width!==Math.round(w*renderer.getPixelRatio())) renderer.setSize(w,w,false);
    const r=11.2; camera.position.set(r*Math.cos(phi)*Math.sin(theta), r*Math.sin(phi), r*Math.cos(phi)*Math.cos(theta)); camera.lookAt(0,0,0); camera.aspect=1; camera.updateProjectionMatrix();
    renderer.render(scene,camera); raf=requestAnimationFrame(loop); }
  function animate(tok, dur, start, seen){ return new Promise(res=>{
    const [[m,k]] = Cube.parse(tok); const [ax, layers] = Cube.MV[m], n = Cube.FN[ax];
    const sel = cubies.filter(c=>layers.includes(c.userData.p[0]*n[0]+c.userData.p[1]*n[1]+c.userData.p[2]*n[2]));
    const total = (k===3? Math.PI/2 : -Math.PI/2*k); const axis=new THREE.Vector3(n[0],n[1],n[2]);
    sel.forEach(c=>pivot.attach(c)); const t0=start ?? performance.now(), len=dur*(k===2?1.4:1), vis=seen ? Math.min(seen, len) : len;   // at My pace a turn is quick and then waits out its slot
    // at fast speeds turns blend into each other: mostly steady speed with a little easing, instead of a full stop between turns
    const w = seen ? (len - vis > 25 ? .7 : .35) : dur<=80 ? 0.25 : dur<=140 ? 0.55 : 1;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step=()=>{ const el=performance.now()-t0; let t=reduce?1:Math.min(1,el/vis); const e=(1-w)*t + w*(t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2);
      pivot.quaternion.setFromAxisAngle(axis,total*e);
      if(t<1 || !reduce && el<len) requestAnimationFrame(step); else { sel.forEach(c=>{ root.attach(c); c.position.copy(c.userData.home); c.quaternion.identity(); }); pivot.quaternion.identity();
        state=Cube.apply(state,tok); paint(); res(t0+len); } };
    step(); }); }
  let clock=null;   // when the last turn was due to end; Play queues one turn at a time, so this outlives each run
  async function run(){ if(busy) return; busy=true; while(queue.length){ const [tok,dur,after,seen]=queue.shift(); const now=performance.now(); if(inited) clock = await animate(tok,dur, clock!==null && now-clock<50 ? clock : now, seen); else state=Cube.apply(state,tok); if(after) after(); renderToks(); } busy=false; if(playing&&pos<toks.length) playNext(); else { playing=false; renderToks(); } }
  // how long a quarter turn takes, and your usual TPS for My pace (the same number as on the Stats tab)
  const half = t => /2/.test(t) ? 1.4 : 1; let myTps = null;
  const mine = () => $('#vSpeed').value === 'mine' && !!myTps, speed = () => mine() ? 1000/myTps/1.1 : +$('#vSpeed').value || 240;
  // how long you really look, from your last 12 CFOP solves with splits (3 or more): what's left of each step after the turning, in seconds
  const F2L_TPS = .85;   // nobody turns through F2L as fast as through an alg they know
  function looks(){ const l = []; for (const ss of D.sessions || []) for (const x of ss.solves) if (x[1] !== 2 && !x[6] && !x[5] && Array.isArray(x[4]) && x[4].length === 3) l.push(x); const v = l.slice(-12); if (v.length < 3) return {};
    const mean = (a, b) => v.reduce((t, x) => t + (b > 2 ? x[0] : x[4][b]) - x[4][a], 0)/v.length/1000, room = (s, n, k) => Math.min(3, Math.max(.12, (s - n/myTps)/k));
    return {f2l:room(mean(0, 1), 30/F2L_TPS, 3.4), oll:room(mean(1, 2), 10, 1), pll:room(mean(2, 3), 14, 1)}; }
  // My pace for what's loaded: {gap, ms} for every move. A step that's a case you've timed plays at your speed on it
  let plan = null, planFor = null, waitT = 0;
  const pace = () => mine() ? paceFor() : null;
  function paceFor(){ if (!myTps || !toks.length) return null; if (planFor === toks && plan) return plan; planFor = toks; const o = opts[curIdx], c0 = curCase, B = needBase(), L = looks(); let k = 0;
    const list = o && o.steps ? o.steps.map((st, i) => { const t = toks.slice(k, k += st.n), c = st.id ? BYID[st.id] : null, kind = st.kind || (c ? 'oll' : /^(Final|Last U)/.test(st.label) ? 'auf' : ''), still = k - st.n === 0 || kind === 'rot' || kind === 'cross' || !t.some(x => !/^[xyz]/.test(x));
      return {t, kind, gap:still ? 0 : CubeLab.lookFor(kind, myTps, c && c.g !== 'F2L' && c.g !== 'ZBLS' ? recAvg(c.id) || (L[kind] ? L[kind] + .2 : B.recG[c.g]) : L[kind] ? L[kind] + .2 : 0), tps:(c && (tpsOf(c) || B.tpsG[c.g])) || (/^(f2l|free)$/.test(kind) ? myTps*F2L_TPS : myTps)}; }) : [{t:toks, gap:0, tps:(c0 && tpsOf(c0)) || myTps}];
    return plan = CubeLab.paceOf(list, half); }
  const durOf = i => { const p = pace(); return p && p.ms[i] ? p.ms[i]/half(toks[i]) : speed(); };
  if (D.prefs.vSpeed && [...$('#vSpeed').options].some(o=>o.value===String(D.prefs.vSpeed))) $('#vSpeed').value = String(D.prefs.vSpeed);
  $('#vSpeed').addEventListener('change', ()=>{ D.prefs.vSpeed = $('#vSpeed').value; save(); if (opts.length) renderToks(); });
  function playNext(){ if(!playing||off||pos>=toks.length||(stopAt!==null&&pos>=stopAt)){ playing=false; stopAt=null; renderToks(); return; } const t=toks[pos], at=pos, my=toks, p=pace(), go=()=>{ queue.push([t,durOf(at),()=>{pos++;},p && p.turn[at]]); run(); }; clearTimeout(waitT);
    if (p && p.gap[at] > 20) waitT = setTimeout(()=>{ if (playing && !busy && pos===at && toks===my && !off) go(); }, p.gap[at]); else go(); }
  function renderSteps(){ const o=opts[curIdx], el=$('#vSteps'); if(!o || !o.steps || !o.steps.length){ el.hidden=true; $('#vNow').hidden=true; return; } el.hidden=false; let k=0;
    el.innerHTML = o.steps.map((st,si)=>{ const a=k, b=k+st.n; k=b; const cls = off ? '' : pos>=b && st.n ? 'done' : pos>=a && pos<b ? 'cur' : '';
      return `<div class="vstep ${cls}" data-step="${si}" role="button" tabindex="0" aria-label="Go to ${esc(st.label)}"><div class="row" style="justify-content:space-between;gap:6px"><b>${esc(st.label.replace(/^((?:Double )?X-cross) \(.*/, '$1'))}</b><span class="stats">${st.cnt ? st.cnt+' move'+(st.cnt>1?'s':'') : st.n ? 'rotation' : 'skip'}</span></div>${st.moves?`<code>${esc(st.moves)}</code>`:''}${st.why?`<span class="why">${esc(st.why)}</span>`:''}</div>`; }).join(''); { let e=0, w=o.steps.length-1; for (let i=0;i<o.steps.length;i++){ e+=o.steps[i].n; if (pos<e){ w=i; break; } } const h=CubeLab.stepNow(o.steps, w, off), n=$('#vNow'); n.hidden=!h; if (n.innerHTML!==h) n.innerHTML=h; } }
  // a solve shows one step's moves at a time: the step you're in, or the last one with any once it's over
  function tokRange(){ const o = opts[curIdx]; if (!o || !o.steps || o.steps.length < 2) return [0, toks.length]; let k = 0, r = [0, toks.length]; for (const st of o.steps){ if (st.n) r = [k, k+st.n]; k += st.n; if (pos < k) break; } return r; }
  function renderToks(){ renderSteps();
    { const [a, b] = tokRange(), gs = new Set(opts[curIdx] && !opts[curIdx].steps && !settingUp ? AlgParts.groupEnds(opts[curIdx].alg).flat() : []); $('#vToks').innerHTML = toks.slice(a, b).map((t,k)=>{ const i = a+k; return `<span data-vt="${i}" class="${i<pos?'done':''} ${i===pos&&!off?'cur':''} ${gs.has(i+1)?'gs':''}">${t}</span>`; }).join(''); }
    $('#vPlay').textContent = playing ? 'Pause' : (pos>=toks.length&&!off&&toks.length ? 'Replay' : 'Play');
    $('#vPlay').disabled = !toks.length; $('#vBack').disabled = off>0 || pos===0; $('#vFwd').disabled = off>0 || pos>=toks.length;
    $('#vPlay').disabled = !ok; $('#vSetupBtn').disabled = settingUp || !ok; if(settingUp){ $('#vNote').textContent='Setting up from a solved cube…'; return; }
    $('#vNote').textContent = off ? `You've made ${off} move${off>1?'s':''} of your own. Reset to go back${toks.length?' to the algorithm':''}.` : (toks.length && pos>=toks.length ? (opts[curIdx] && opts[curIdx].steps ? opts[curIdx].end || 'Solved.' : curCase && (curCase.g==='F2L' || curCase.g==='ZZ F2L') ? 'The pair is in.' : curCase && curCase.goal!=='full' ? 'Step done.' : 'Solved (up to a final U turn).') : '');
  }

  // auto solve: Play step plays one step and stops; tapping a step jumps the cube to where it starts
  let stopAt = null, nextHint = null, showing = ''; const HINT0 = $('#vHint') ? $('#vHint').textContent : '';
  const stepEnds = () => { const o = opts[curIdx]; if (!o || !o.steps || !o.steps.length) return null; let k = 0; return o.steps.map(st => (k += st.n)); };
  const _renderToks = renderToks, showClock = CubeLab.makeClock($('#vNow'));
  renderToks = function(){ _renderToks(); if (playing || !busy || !($('#vNow .vclock') || {}).textContent) showClock(((p, ms) => p ? p.ms.map((m, i) => m + p.gap[i]) : toks.map(t => ms*half(t)))(pace(), speed()), pos, playing); const ends = stepEnds(), b = $('#vStep'); if (!b) return; b.hidden = !ends || !ok; if (!ends) return;
    b.textContent = playing && stopAt !== null ? 'Pause' : 'Play step'; b.disabled = off > 0 || settingUp;
    if (playing && stopAt !== null) $('#vPlay').textContent = 'Play all'; };
  // put the cube right before move a, then (for a tapped move) play that one
  function jumpTo(a, then){ playing = false; stopAt = null; queue = []; const my = toks;
    const go = () => { if (toks !== my) return; if (busy) return setTimeout(go, 30); if (pos !== a || off){ state = a ? Cube.apply(base, toks.slice(0, a).join(' ')) : base.slice(); pos = a; off = 0; if (inited) paint(); } renderToks(); if (then) then(); }; go(); }
  function jumpStep(i){ const ends = stepEnds(); if (!ends || !ok || settingUp) return; jumpTo(i ? ends[i-1] : 0); }
  function playMove(i){ if (settingUp || i >= toks.length) return; if (!ok){ pos = i+1; renderToks(); return; } jumpTo(i, () => { const t = toks[pos], d = durOf(pos); pos++; queue.push([t, d]); run(); }); }
  function load(i){ const o=opts[i]; base=o.state.slice(); state=base.slice(); toks=o.alg ? Cube.fmt(Cube.parse(o.alg)).split(' ').filter(Boolean) : []; pos=0; off=0; playing=false; queue=[]; settingUp=false;
    const su=o.setup||''; setupToks=su.split(' ').filter(Boolean); $('#vSetup').textContent=su; $('#vSetupBtn').hidden=(!ok&&threeFailed)||!setupToks.length; $('#sheet .setuprow').hidden=!su; $('#vFt').innerHTML=o.alg?ftHTML(o.alg):''; renderTabs(); if(inited) paint(); renderToks(); }
  // Algs, Fingertricks and Turn it: only the ones that have something, on the tab you used last
  let vTab = 'algs';
  function renderTabs(){ const on = {algs: !!curCase, ft: !!$('#vFt').innerHTML, turn: true}, list = Object.keys(on).filter(k=>on[k]), now = on[vTab] ? vTab : list[0];
    $('#vTabs').hidden = list.length < 2; $('#vTabs').querySelectorAll('[data-vt]').forEach(b=>{ b.hidden = !on[b.dataset.vt]; b.setAttribute('aria-pressed', b.dataset.vt===now); });
    $('#sheet').querySelectorAll('[data-vp]').forEach(p=>{ p.hidden = p.dataset.vp!==now; }); }
  $('#vTabs').addEventListener('click', e=>{ const b = e.target.closest('[data-vt]'); if (!b) return; vTab = b.dataset.vt; renderTabs(); CubeLab.fade($('#sheet [data-vp="'+vTab+'"]')); });
  function setupFromSolved(){ if(!ok||settingUp||!setupToks.length) return; playing=false; queue=[];
    const go=()=>{ if(busy) return setTimeout(go,30); state=base.includes('X') ? Cube.apply(base, Cube.invert(setupToks.join(' '))) : opts[curIdx].from ? opts[curIdx].from.slice() : S0.slice(); paint(); settingUp=true; pos=0; off=0; renderToks();
      setupToks.forEach((t,i)=>queue.push([t,speed(), i===setupToks.length-1 ? ()=>{ settingUp=false; state=base.slice(); paint(); pos=0; off=0; } : null])); run(); };
    go(); }
  function show(title, group, list, idx){ stopAt = null; planFor = null; { const l = CASES.map(tpsOf).filter(Boolean); myTps = l.length >= 3 ? median(l) : null; CubeLab.paceMenu($('#vSpeed'), myTps, D.prefs.vSpeed); } if ($('#vHint')) $('#vHint').textContent = nextHint || HINT0; nextHint = null;
    opts=list; $('#vTitle3').textContent=title; $('#vGroup').textContent=group; $('#vScr').hidden = !showing;
    curIdx=idx||0; renderOpts();
    { const a = $('#vDetails'), h = curCase ? '#case-' + curCase.id : ''; a.hidden = !h || location.hash===h; if (h) a.setAttribute('href', h); } $('#sheet').classList.toggle('oncase', !!curCase);
    $('#sheet').hidden=false; CubeLab.showScr($('#vScr'), showing); showing = ''; $('#sheet').classList.remove('closing'); open=true; document.body.style.overflow='hidden';
    if(!ok && window.THREE) ok = true;
    if(!ok){ const failMsg = '<div class="err">The 3D view could not load on this device. The move list below still steps through each move.</div>';
      $('#vStage').innerHTML = threeFailed ? failMsg : CubeLab.skelCube(3, 11.2);
      if(!threeFailed) loadThree().then(()=>{ ok = true; if(!open) return; $('#vStage').querySelectorAll('.err').forEach(x=>x.remove()); if(!inited) init(); else $('#vStage').appendChild(renderer.domElement); load(curIdx); cancelAnimationFrame(raf); loop(); }, ()=>{ if(open) $('#vStage').innerHTML = failMsg; }); }
    else if(!inited) init();
    if (!stay){ theta=0.62; phi=0.5; } load(idx||0); if(ok){ cancelAnimationFrame(raf); loop(); }
    if (stay) stay = null; else $('#vClose').focus();
  }
  function caseOpts(c){ const l=algList(c).map((x,i)=>{ const a = fitAlg(c, x.alg); return {src:`Alg ${x.n} · ${x.src}`, alg:a, state:greyed(c, c.state), setup:setupFor(c, a), from: setupBase(c, a), li:i, raw:x.alg}; });
    ownOf(c).forEach((o, i, all)=>{ const a=fitAlg(c, o); l.push({src:ownName(all, i), alg:a, state:c.state, setup:setupFor(c, a), from: setupBase(c, a), li:o, raw:o}); });
    refsOf(c).forEach(r=>l.push({src:r.src, alg:r.alg, state:c.state, setup:setupFor(c, r.alg), from: setupBase(c, r.alg), li:'ref'}));   // to compare
    return l; }
  // the cube a setup starts from: solved, or for steps that don't care about the rest, the rest as the case shows it
  function setupBase(c, a){ if (c.pre) return S0; const b = recolor(Cube.apply(c.state, isAF(c) ? c.alg : a)); return b; }
  function renderOpts(){ const mi = curCase ? algOf(curCase) : null;
    $('#vAlgSel').innerHTML = opts.map((o,i)=>{ const me = curCase && o.raw===mi, al = curCase && alsoOf(curCase).includes(o.raw); return `<button aria-pressed="${i===curIdx}" data-ai="${i}"><small>${esc(o.src)}${me?' · Mine':al?' · Also':''}</small><code>${algHTML(o.alg)}</code></button>`; }).join('');
    $('#vAlgSel').hidden = opts.length<2 && !curCase;
    const row=$('#vMineRow'); row.hidden = !curCase || opts.length<2;
    if (curCase){ const o=opts[curIdx], me = o.raw===mi, al = alsoOf(curCase).includes(o.raw); $('#vMine').hidden = me || o.li==='ref'; $('#vAlso').hidden = !D.prefs.multi || me || o.li==='ref'; $('#vAlso').setAttribute('aria-pressed', al); $('#vAlso').textContent = al ? '✓ Also' : 'Also'; $('#vMineMsg').textContent = o.li==='ref' ? `Here to compare. ${trickSays(curCase)}` : me ? (o.li===0 && !D.custom[curCase.id] ? 'You use the default (Alg 1).' : 'This is your alg.') : al ? 'You use this one too.' : ''; } }
  function openCase(c, idx){ curCase=c; redo = null; advShow(); cmpShow(); $('#sheet .stepcard').style.minHeight = ''; $('#vNotes').innerHTML=noteHTML(c); $('#vSpot').hidden=!tipOf(c); $('#vSpot').innerHTML='<b>Spot it:</b> '+esc(tipOf(c)); const l=caseOpts(c); let i = idx==null ? Math.max(0, l.findIndex(o=>o.raw===algOf(c))) : l.findIndex(o=>o.li===idx); show(c.full, c.g+' · '+(SET_SHORT[c.set]||c.set), l, i<0?0:i); }
  let after = null;   // where closing goes back to (a guide)
  // ---- Advanced: how Auto solve solves (CFOP). A change solves the same scramble again right away ----
  let redo = null;
  const USE_NAME = {x:'X-cross', xx:'Double X-cross', af2l:'Advanced F2L', wv:'WV', sv:'SV', ocls:'OCLS', zbls:'Edge control (ZBLS)', coll:'COLL', zbll:'ZBLL'};
  function advShow(steps){ const a = $('#vAdv'); a.hidden = !redo; $('#vUsed').hidden = true; if (!redo) return; const w = AutoSolve.cfg(), off2 = k => w.two && (k==='coll' || k==='zbll');
    const all = AutoSolve.USES.every(k=>w.use.includes(k)); $('#vAdvUse').innerHTML = `<button type="button" class="chip" data-use="all" aria-pressed="${all}">All</button>` + AutoSolve.USES.map(k=>`<button type="button" class="chip" data-use="${k}" aria-pressed="${w.use.includes(k) && !off2(k)}"${off2(k) ? ' disabled' : ''}>${USE_NAME[k]}</button>`).join('');
    $('#vAdvKnown').checked = w.known; $('#vAdvTwo').checked = w.two; $('#vAdvN').textContent = ''; if (!steps) return;
    const ids = steps.map(x=>x.id || ''), c = (steps.find(x=>x.kind==='cross') || {label:''}).label, used = AutoSolve.USES.filter(k=>k==='x' ? /^X-cross/.test(c) : k==='xx' ? /^Double/.test(c) : ids.some(i=>BYID[i] && BYID[i].g===AutoSolve.SETS[k]));
    $('#vUsed').hidden = !used.length; $('#vUsed').innerHTML = 'Uses ' + used.map(k=>`<b>${USE_NAME[k]}</b>`).join(', ');
    $('#vAdvNote').textContent = `${used.length ? '' : 'None of these helped on this scramble. '}${w.known ? 'Normal F2L and 2-look are always allowed.' : ''}`.trim(); }
  // your own solve of this scramble, when it has splits, next to this one at your pace
  function cmpShow(steps){ const el = $('#vCmp'), mineT = api.solve; api.solve = null; el.hidden = !steps || !mineT; if (el.hidden) return; const p = paceFor(), at = {rot:0, cross:0, f2l:1, free:1, oll:2, zbll:3, pll:3, auf:3}, its = [0,0,0,0], NM = ['Cross','F2L','OLL','PLL'], f = x => x.toFixed(2); let k = 0;
    if (p) steps.forEach(st=>{ for (let i=0;i<st.n;i++,k++) its[at[st.kind] ?? 3] += (p.ms[k] + p.gap[k])/1000; });
    const gaps = mineT.map((v, i)=>v - its[i]), big = p ? gaps.indexOf(Math.max(...gaps)) : -1, sum = l => l.reduce((a, b)=>a+b, 0);
    el.innerHTML = `<span class="label">Your solve next to this one</span><table><thead><tr><th>Step</th><th>You</th>${p ? '<th>This solve</th><th>Gap</th>' : ''}</tr></thead><tbody>${NM.map((n, i)=>`<tr class="${i===big && gaps[i] > .3 ? 'most' : ''}"><td>${n}</td><td>${mineT[i] ? f(mineT[i]) : '–'}</td>${p ? `<td>${its[i] ? f(its[i]) : '–'}</td><td class="gap">${gaps[i] >= 0 ? '+' : '−'}${f(Math.abs(gaps[i]))}</td>` : ''}</tr>`).join('')}<tr class="sum"><td>Total</td><td>${f(sum(mineT))}</td>${p ? `<td>${f(sum(its))}</td><td class="gap">${sum(gaps) >= 0 ? '+' : '−'}${f(Math.abs(sum(gaps)))}</td>` : ''}</tr></tbody></table><p class="stats">${!p ? 'Time 3 or more cases in Drill to see this solve at your pace.' : (gaps[big] > .3 ? `Most of the difference is in ${NM[big]}. ` : '') + 'This solve is timed at your pace.' + (/^Double/.test(steps[0].label) ? ' Its cross already includes two pairs.' : /^X-/.test(steps[0].label) ? ' Its cross already includes one pair.' : '')}</p>`; }
  const advSet = (k, v) => { if (!redo) return; D.prefs[k] = v; save(); playing = false; queue = []; clearTimeout(waitT); advShow(); $('#vAdvN').textContent = 'Solving…'; const go = ()=>{ if (busy) return setTimeout(go, 30); stay = true; redo(null); }; go(); };
  $('#vAdvUse').addEventListener('click', e=>{ const b = e.target.closest('[data-use]'); if (!b || !redo) return; const k = b.dataset.use, u = new Set(AutoSolve.cfg().use); if (k==='all'){ const on = AutoSolve.USES.every(x=>u.has(x)); u.clear(); (on ? ['x'] : AutoSolve.USES).forEach(x=>u.add(x)); } else u.has(k) ? u.delete(k) : u.add(k); advSet('asUse', [...u].join(',')); const n = $(`#vAdvUse [data-use="${k}"]`); if (n) n.focus({preventScroll:true}); });
  $('#vAdvKnown').addEventListener('change', e=>advSet('asKnown', e.target.checked)); $('#vAdvTwo').addEventListener('change', e=>advSet('asTwo', e.target.checked));
  let stay = null;   // a solve that's only being redone keeps its place on the page
  function openSolve(title, group, st, steps, hint, more){ redo = api.again; api.again = null; const hd = CubeLab.solveHead(title, group); title = hd.title; group = hd.group; showing = hd.scr; curCase=null; after = more && more.then || null; nextHint = hint || 'White on top, green in front. Drag to look around.'; $('#vSpot').hidden=true; $('#vNotes').innerHTML='';
    steps = CubeLab.foldTurns(steps, x=>x.label, x=>x.moves || '', (x, m)=>({...x, moves:m}));
    const ss = steps.map(x=>{ const t = x.moves ? Cube.fmt(Cube.parse(x.moves)).split(' ').filter(Boolean) : []; return {...x, n:t.length, cnt:t.filter(m=>!'xyz'.includes(m[0])).length}; });
    show(title, group, [{src:'Auto solve', alg: ss.map(x=>x.moves).filter(Boolean).join(' '), state: st.slice(), li:0, setup:'', steps:ss, end:more && more.end}], 0); advShow(ss); cmpShow(ss); CubeLab.cardRoom($('#sheet .stepcard'), ss.map(x=>({...x, toks:x.moves ? Cube.fmt(Cube.parse(x.moves)).split(' ').filter(Boolean) : []}))); }
  function close(quiet){ open=false; playing=false; queue=[]; cancelAnimationFrame(raf); CubeLab.sheetOut($('#sheet')); document.body.style.overflow=''; const f = after; after = null; if (f && quiet!==true) f(); }
  $('#vClose').addEventListener('click', close);
  $('#sheet').addEventListener('click', e=>{ if(e.target.id==='sheet') close(); });
  $('#vAlgSel').addEventListener('click', e=>{ const b=e.target.closest('[data-ai]'); if(!b) return; curIdx=+b.dataset.ai; renderOpts(); load(curIdx); });
  $('#vMine').addEventListener('click', ()=>{ if(!curCase) return; const o=opts[curIdx]; if(o.raw) setMine(curCase, o.raw); renderOpts(); const card=document.querySelector(`article[data-id="${curCase.id}"]`); if(card) refreshCard(card, curCase); if(!$('#v-case').hidden) renderCasePage(); });
  $('#vAlso').addEventListener('click', ()=>{ if(!curCase) return; const o=opts[curIdx]; if(!o.raw) return; keepOwn(curCase); if(!toggleAlso(curCase, o.raw)) Toast.show(ALSO_FULL); renderOpts(); const card=document.querySelector(`article[data-id="${curCase.id}"]`); if(card) refreshCard(card, curCase); if(!$('#v-case').hidden) renderCasePage(); });
  $('#vSetupBtn').addEventListener('click', setupFromSolved);
  $('#vReset').addEventListener('click', ()=>{ playing=false; queue=[]; settingUp=false; const wait=()=>{ if(busy) return setTimeout(wait,30); state=base.slice(); pos=0; off=0; if(inited) paint(); renderToks(); }; wait(); });
  $('#vFwd').addEventListener('click', ()=>{ if(settingUp) return; if(off||pos>=toks.length) return; if(!ok){ pos++; renderToks(); return; } playing=false; const t=toks[pos], d=durOf(pos); pos++; queue.push([t,d]); run(); });
  $('#vBack').addEventListener('click', ()=>{ if(settingUp) return; if(off||pos===0) return; if(!ok){pos--;renderToks();return;} playing=false; pos--; queue.push([Cube.invert(toks[pos]),speed()]); run(); });
  $('#vPlay').addEventListener('click', ()=>{ if(playing && stopAt!==null){ stopAt=null; renderToks(); return; } if(!ok||settingUp||!toks.length) return; if(playing){ playing=false; renderToks(); return; }
    if(off) return; if(pos>=toks.length){ state=base.slice(); pos=0; paint(); }
    stopAt=null; playing=true; renderToks(); if(!busy) playNext(); });
  $('#vStep').addEventListener('click', ()=>{ const ends = stepEnds(); if (!ends || !ok || settingUp || off) return;
    if (playing){ playing = false; stopAt = null; renderToks(); return; }
    const go = () => { if (busy) return setTimeout(go, 30); if (pos >= toks.length){ state = base.slice(); pos = 0; if (inited) paint(); }
      const e = ends.find(x => x > pos); if (e === undefined) return; stopAt = e; playing = true; renderToks(); playNext(); }; go(); });
  $('#vToks').addEventListener('click', e=>{ const t = e.target.closest('[data-vt]'); if (t) playMove(+t.dataset.vt); });
  $('#vSteps').addEventListener('click', e=>{ const c = e.target.closest('[data-step]'); if (c) jumpStep(+c.dataset.step); });
  $('#vSteps').addEventListener('keydown', e=>{ if (e.key !== 'Enter' && e.key !== ' ') return; const c = e.target.closest('[data-step]'); if (!c) return; e.preventDefault(); jumpStep(+c.dataset.step); });

  $('#vMods').addEventListener('click', e=>{ const b=e.target.closest('[data-mod]'); if(!b) return; mod=b.dataset.mod; $('#vMods').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed', x===b)); });
  $('#vPad').addEventListener('click', e=>{ const b=e.target.closest('button'); if(!b||!ok||settingUp) return; playing=false; off++; queue.push([b.textContent+mod, speed()]); renderToks(); run(); });

  // keyboard turns while the 3D cube is open: R U F L D B and M turn a layer, x y z rotate the cube, Shift makes the turn prime, and holding W makes it wide (W and R is r)
  let wide = false; window.addEventListener('keyup', e=>{ if (e.code==='KeyW') wide = false; }, true); window.addEventListener('blur', ()=>{ wide = false; });
  window.addEventListener('keydown', e=>{ if ($('#sheet').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target; if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return;
    const k = e.key && e.key.length===1 ? e.key.toLowerCase() : '';
    if (e.code==='KeyW'){ wide = true; e.preventDefault(); e.stopImmediatePropagation(); return; }
    const face = !k ? null : 'rufldb'.includes(k) ? (wide ? k : k.toUpperCase()) : k==='m' ? 'M' : 'xyz'.includes(k) ? k : null; if (!face) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat || !ok || settingUp) return;
    playing=false; off++; queue.push([face + (e.shiftKey ? "'" : mod), speed()]); renderToks(); run(); }, true);
  const api = { open: openCase, openSolve, close, again:null, solve:null, options:advShow };   // again: set right before openSolve, when the solve can be redone with other options
  return api;
})();

