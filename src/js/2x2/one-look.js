// one-look
const MV=['U','U2',"U'",'R','R2',"R'",'F','F2',"F'"], FACE=m=>m[0];
const layerOK = s => [12,13,14,15].every(i=>s[i]==='D') && [6,7,10,11,18,19,22,23].every(i=>s[i]===S0[i]);
const faceOK = s => [12,13,14,15].every(i=>s[i]==='D');
function targetSolutions(st, maxD, ok){
  for (let d=1; d<=maxD; d++){ const found=[];
    (function dfs(s,path){ if(path.length===d){ if(ok(s)) found.push({path:path.join(' '),s}); return; }
      for(const m of MV){ if(path.length&&FACE(path[path.length-1])===FACE(m)) continue; dfs(Cube.apply(s,m),[...path,m]); } })(st,[]);
    if(found.length) return found; }
  return [];
}
const olG = new Set((D.prefs.olG||['CLL']).filter(g=>LL_GROUPS.includes(g))); if(!olG.size) olG.add('CLL'); let ol=null, olRaf=0;
const OL_TIERS = {easy:{name:'Easy',k:[1,2],sec:10}, medium:{name:'Medium',k:[3],sec:15}, hard:{name:'Hard',k:[4,5],sec:20}, full:{name:'Full',k:[],sec:15}};
let olDiff = ['easy','medium','hard','mixed','full'].includes(D.prefs.olDiff) ? D.prefs.olDiff : 'medium';
function renderOlDiff(){ setTimeout(olSummary); $('#olDiff').innerHTML = [['easy','Easy'],['medium','Medium'],['hard','Hard'],['mixed','Mixed'],['full','Full']].map(([v,l])=>`<button aria-pressed="${olDiff===v}" data-od="${v}">${l}</button>`).join('');
  $('#olFullNote').textContent = olDiff==='full' ? 'Full starts from a real random scramble, so any CLL or EG case can come up.' : '';
  $('#olGroupsBox').hidden = $('#olStBox').hidden = olMode==='look' || olDiff==='full'; $('#olDiffBox').hidden = olMode==='look'; $('#olSt').innerHTML = stChipsHTML(olSt, 'olst'); }
// Predict: name the case before you start. Lookahead: real solves on your own cube (lookahead.js)
let olSt = stParse(D.prefs.olSt||''), olMode = D.prefs.olMode==='look' ? 'look' : 'predict';
function renderOlMode(){ $('#olMode').innerHTML = [['predict','Predict'],['look','Lookahead']].map(([v,l])=>`<button aria-pressed="${olMode===v}" data-om="${v}">${l}</button>`).join('');
  $('#olModeNote').textContent = olMode==='look' ? 'Real solves on your own cube. It times your first side and how long you take to recognize the case.' : 'Plan the first side and predict the case it leaves.'; renderOlDiff(); }
$('#olMode').addEventListener('click', e=>{ const b=e.target.closest('[data-om]'); if(!b) return; olMode=b.dataset.om; D.prefs.olMode=olMode; save(); cancelAnimationFrame(olRaf); ol=null; LK.reset(); renderOlMode(); renderOl(); olStats(); });
$('#olSt').addEventListener('click', e=>{ const b=e.target.closest('[data-olst]'); if(!b) return; olSt=stToggle(olSt,b.dataset.olst); D.prefs.olSt=olSt; save(); renderOlDiff(); ol=null; renderOl(); });
const olPool = () => CASES.filter(c=>olG.has(c.g) && stPass(c.id, olSt));
$('#olDiff').addEventListener('click', e=>{ const b=e.target.closest('[data-od]'); if(!b) return; olDiff=b.dataset.od; D.prefs.olDiff=olDiff; save(); renderOlDiff(); ol=null; renderOl(); });
// shortest distance to the target, up to max (early exit)
function olDist(st, max, ok){ if(ok(st)) return 0; for(let d=1; d<=max; d++){ let hit=false;
  (function dfs(s,depth,last){ if(hit) return; if(depth===d){ if(ok(s)) hit=true; return; }
    for(const m of MV){ if(last&&FACE(last)===FACE(m)) continue; dfs(Cube.apply(s,m),depth+1,m); if(hit) return; } })(st,0,null);
  if(hit) return d; } return max+1; }
const CNAME = {U:'yellow',F:'green',R:'orange',B:'blue',L:'red',D:'white'};
const FB0 = {U:0,R:4,F:8,D:12,L:16,B:20};
// the 24 ways to hold a solved cube, as color maps (face label -> color shown there)
const CN_MAPS = (()=>{ const seen=new Set(), out=[]; for(const a of ['','x','x2',"x'",'z',"z'"]) for(const b of ['','y','y2',"y'"]){ const q=(a+' '+b).trim(); const r=q?Cube.apply(S0,q):S0;
  const m={}; for(const f of Object.keys(FB0)) m[f]=r[FB0[f]]; const k=JSON.stringify(m); if(!seen.has(k)){ seen.add(k); out.push(m); } } return out; })();
const CN_ID = {U:'U',F:'F',R:'R',B:'B',L:'L',D:'D'};
const cnOn = () => !!D.prefs.cn;
const cnPick = () => cnOn() ? CN_MAPS[rnd(CN_MAPS.length)] : CN_ID;
const cnShow = (st, cm) => st.map(c=>cm[c]);
const holdTxt = cm => `${CNAME[cm.U].replace(/^./, c=>c.toUpperCase())} on top, ${CNAME[cm.F]} in front`;
function syncCN(){ document.querySelectorAll('.cnBox').forEach(b=>b.checked=cnOn()); tSummary(); olSummary(); }
function olSummary(){ const el=$('#olSummary'); if(!el) return; const dl={easy:'Easy',medium:'Medium',hard:'Hard',mixed:'Mixed',full:'Full'}[olDiff];
  if(olMode==='look'){ el.textContent=['Lookahead', cnOn()?'Color neutral':''].filter(Boolean).join(' · '); return; }
  el.textContent=[olDiff==='full'?'All sets':[...olG].join(', '), dl, olDiff==='full'||olSt==='all'?'':stLabel(olSt), cnOn()?'Color neutral':''].filter(Boolean).join(' · '); }
document.querySelectorAll('.cnBox').forEach(b=>b.addEventListener('change', ()=>{ D.prefs.cn=b.checked; save(); syncCN(); newScramble(); ol=null; renderOl(); }));
// full inspection helpers: any uniform face, rotated to the bottom
const FACE_ROT = {D:'',U:'x2',F:"x'",B:'x',R:'z',L:"z'"};
const faceUniform = (s, f) => { const b=FB0[f]; return s[b]===s[b+1]&&s[b]===s[b+2]&&s[b]===s[b+3]; };
const anyFaceOK = (want) => s => Object.keys(FB0).some(f=>faceUniform(s,f) && (!want || s[FB0[f]]===want));
let olView = ['scramble','net','3d'].includes(D.prefs.olView) ? D.prefs.olView : 'scramble';
// the 3D library loads the first time a 3D view opens, not with the page
let threeFailed = false;
function loadThree(){ return CubeLab.loadThree().catch(e => { threeFailed = true; throw e; }); }
// ease the 3D view back to the usual front-right angle (theta .62, phi .5), the short way round
function springBack(theta, phi){ const T=0.62, P=0.5, k=0.14; let dt=(T-theta)%(2*Math.PI); if(dt>Math.PI) dt-=2*Math.PI; if(dt<-Math.PI) dt+=2*Math.PI;
  return Math.abs(dt)<1e-3 && Math.abs(P-phi)<1e-3 ? [T,P] : [theta+dt*k, phi+(P-phi)*k]; }
const OL3D = (() => {
  const HEX = {U:0xF5D80F,F:0x1FA34A,R:0xF2851D,B:0x2463D6,L:0xD6322E,D:0xFFFFFF};
  const ok = () => typeof THREE !== 'undefined'; let r=null, scene, cam, stickers=[], theta=0.62, phi=0.5, raf=0, held=false, spring=false;
  function init(){
    r = new THREE.WebGLRenderer({antialias:true, alpha:true}); r.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30,1,0.1,100);
    const body = new THREE.BoxGeometry(0.98,0.98,0.98), bm = new THREE.MeshBasicMaterial({color:0x16181e});
    const sh = new THREE.Shape(), w=0.42, q=0.09; sh.moveTo(-w+q,-w); sh.lineTo(w-q,-w); sh.quadraticCurveTo(w,-w,w,-w+q); sh.lineTo(w,w-q); sh.quadraticCurveTo(w,w,w-q,w); sh.lineTo(-w+q,w); sh.quadraticCurveTo(-w,w,-w,w-q); sh.lineTo(-w,-w+q); sh.quadraticCurveTo(-w,-w,-w+q,-w);
    const sg = new THREE.ShapeGeometry(sh);
    Cube.SLOTS.forEach(sl=>{ const p=Cube.ST[sl[0]].p; const g=new THREE.Group(); g.position.set(p[0]*0.5,p[1]*0.5,p[2]*0.5); g.add(new THREE.Mesh(body,bm));
      sl.forEach(i=>{ const n=Cube.ST[i].n; const m=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:0x888888,side:THREE.DoubleSide}));
        m.position.set(n[0]*0.495,n[1]*0.495,n[2]*0.495); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(n[0],n[1],n[2])); g.add(m); stickers[i]=m; });
      scene.add(g); });
    const el=r.domElement; let drag=null;
    el.addEventListener('pointerdown', e=>{ drag={x:e.clientX,y:e.clientY}; held=true; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e=>{ if(!drag) return; theta-=(e.clientX-drag.x)*0.01; phi=Math.max(-1.45,Math.min(1.45,phi+(e.clientY-drag.y)*0.01)); drag={x:e.clientX,y:e.clientY}; });
    const end=()=>{ drag=null; held=false; }; el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end);
  }
  function loop(){ const el=r.domElement; if(!el.isConnected){ raf=0; return; } const w=el.parentNode.clientWidth;
    if(w && el.width!==Math.round(w*r.getPixelRatio())) r.setSize(w,w,false);
    if(spring && !held) [theta,phi]=springBack(theta,phi);
    const d=7.1; cam.position.set(d*Math.cos(phi)*Math.sin(theta), d*Math.sin(phi), d*Math.cos(phi)*Math.cos(theta)); cam.lookAt(0,0,0); cam.aspect=1; cam.updateProjectionMatrix();
    r.render(scene,cam); raf=requestAnimationFrame(loop); }
  // rand: start from a random angle (flashcards), so you turn it to find the case
  // sprung: after you let go it eases back to the front-right view, so you can peek at the back and come straight back
  function mount(box, st, fresh, rand, sprung){
    if(!ok()){ box.innerHTML = threeFailed ? '<div class="err">The 3D view could not load on this device. Try the scramble or net view.</div>' : CubeLab.skelCube(2, 7.1);
      if(!threeFailed) loadThree().then(()=>{ if(box.isConnected) mount(box, st, fresh, rand, sprung); }, ()=>{ if(box.isConnected) box.innerHTML='<div class="err">The 3D view could not load on this device. Try the scramble or net view.</div>'; });
      return; }
    box.querySelectorAll('.err').forEach(x=>x.remove());
    if(!r) init(); spring=!!sprung; if(fresh){ if(rand){ theta=Math.random()*Math.PI*2; phi=0.15+Math.random()*0.6; } else { theta=0.62; phi=0.5; } }
    st.forEach((c,i)=>stickers[i].material.color.setHex(HEX[c]!==undefined?HEX[c]:0x9AA1AD)); box.appendChild(r.domElement);
    cancelAnimationFrame(raf); loop(); }
  return { mount };
})();
function renderOlGroups(){ setTimeout(olSummary); $('#olGroups').innerHTML = LL_GROUPS.map(g=>`<button class="chip" aria-pressed="${olG.has(g)}" data-g="${g}">${g}</button>`).join(''); }
$('#olGroups').addEventListener('click', e=>{ const b=e.target.closest('[data-g]'); if(!b) return; const g=b.dataset.g; if(olG.has(g)&&olG.size>1) olG.delete(g); else olG.add(g); renderOlGroups(); D.prefs.olG=[...olG]; save(); ol=null; renderOl(); });
function olPickCase(pool){ const miss=D.ol.miss||{}; const w=pool.map(c=>1+2*(miss[c.id]||0)); let t=Math.random()*w.reduce((x,y)=>x+y,0);
  for(let i=0;i<pool.length;i++){ t-=w[i]; if(t<0) return pool[i]; } return pool[pool.length-1]; }
function olNewFull(){
  const cm=cnPick(); const ok=anyFaceOK(cnOn()?null:'D');
  let st, d;
  for(let tries=0; tries<50; tries++){ const seq=[]; let last=''; while(seq.length<25){ const m=MV[rnd(9)]; if(FACE(m)===last) continue; seq.push(m); last=FACE(m); }
    st=Cube.apply(S0,seq.join(' ')); d=olDist(st,6,ok); if(d>=2&&d<=6) break; }
  const raw=targetSolutions(st,d,ok), km=keyMap(), sols=[];
  raw.forEach(x=>{ Object.keys(FB0).forEach(f=>{ if(!faceUniform(x.s,f) || (!cnOn() && x.s[FB0[f]]!=='D')) return;
    const r=FACE_ROT[f]?Cube.apply(x.s,FACE_ROT[f]):x.s; const id=km[caseKey(r)]; if(id) sols.push({path:x.path, s:x.s, id, col:x.s[FB0[f]]}); }); });
  if(!sols.length) return olNewFull();
  const ids=[...new Set(sols.map(x=>x.id))];
  return {st, sols, ids, face:true, full:true, cm, tier:'full'};
}
function olNewNear(){
  const c=olPickCase(olPool()); const base=variant(c);
  const ok = (olG.has('EG-1')||olG.has('EG-2')) ? faceOK : layerOK;
  const tier = olDiff==='mixed' ? pickOne(['easy','medium','hard']) : olDiff, T=OL_TIERS[tier];
  const k = T.k[rnd(T.k.length)];
  // look for a setup whose shortest finish is exactly k; settle for the longest found if it takes too many tries
  let st=null, best=null, bestD=0;
  for(let tries=0; tries<80; tries++){ const seq=[]; while(seq.length<k){ const m=MV[rnd(9)]; if(seq.length&&FACE(seq[seq.length-1])===FACE(m)) continue; if(!seq.length&&FACE(m)==='U') continue; seq.push(m); }
    const cand=Cube.apply(base,Cube.invert(seq.join(' '))); const d=olDist(cand,k,ok);
    if(d===k){ st=cand; break; } if(d>bestD && d<=k){ best=cand; bestD=d; } }
  if(!st) st=best;
  const sols=targetSolutions(st,k,ok);
  const km=keyMap(); sols.forEach(x=>{ x.id=km[caseKey(x.s)]; x.col='D'; });
  const ids=[...new Set(sols.map(x=>x.id).filter(Boolean))];
  return {st, sols, ids, face: ok===faceOK, full:false, cm:cnPick(), tier};
}
function olNew(){ if(olDiff!=='full' && !olPool().length){ ol=null; renderOl(); return; }
  // prefer rounds with one clear answer: retry while several different cases are equally short
  const gen = () => olDiff==='full' ? olNewFull() : olNewNear(); let r=gen(), t0=performance.now();
  for(let i=0; i<30 && (r.ids.length>1 || !r.ids.length) && performance.now()-t0<600; i++){ const n=gen(); if(n.ids.length && (!r.ids.length || n.ids.length<r.ids.length)) r=n; }
  const st=r.st;
  ol=Object.assign(r, {t0:performance.now(), pickG:null, pickSet:null, done:false, scr:null, limit:OL_TIERS[r.tier].sec*1000, armed:false, fresh3d:true});
  renderOl();
  whenReady(()=>{ if(ol&&ol.st===st){ ol.scr=scrambleFor(st); document.querySelectorAll('.olScr').forEach(el=>el.textContent=ol.scr); const b=$('#olArm'); if(b) b.disabled=false; } });
}
// every view waits for Start: Scramble once you've scrambled, Net and 3D show a blank cube until the clock starts
function olArm(){ if(!ol||ol.armed||ol.done||(olView==='scramble'&&!ol.scr)) return; ol.armed=true; ol.fresh3d=true; ol.t0=performance.now(); renderOl(); }
function olCount(){ cancelAnimationFrame(olRaf); const f=()=>{ if(!ol||ol.done||!ol.armed) return; const el=$('#olBar'); if(!el) return; const p=Math.min(1,(performance.now()-ol.t0)/ol.limit);
  el.firstChild.style.transform=`scaleX(${1-p})`; $('#olSec').textContent=p>=1?'Time is up. Answer from memory.':Math.ceil((1-p)*ol.limit/1000)+'s'; if(p>=1){ el.classList.add('over'); ol.gone=true; const g=$('#olGrid'); if(g) g.classList.add('gone'); } else olRaf=requestAnimationFrame(f); }; f(); }
// this session: rounds answered, right, skipped. Shown after End; starting again from the intro resets it
let olSess={n:0,c:0,s:0};
const sessHTML=S=>!S.n&&!S.s?'':`<div class="olsess"><span class="label">Session</span><b>${S.c}/${S.n} correct${S.n?` (${Math.round(S.c/S.n*100)}%)`:''}</b>${S.s?`<span class="stats">${S.s} skipped</span>`:''}</div>`;
const olCtl=skip=>`<div class="olctl">${skip?'<button class="linkbtn" data-olx="skip">Skip</button>':''}<button class="linkbtn" data-olx="end">End</button></div>`;
const olWrap=(L,R)=>`<div class="olgrid${ol&&ol.gone&&!ol.done?' gone':''}" id="olGrid"><div class="olL">${L}</div><div class="olR">${R}</div></div>`;
// Skip and End show the answer (counted as skipped), then Continue or Home
function olReveal(how){ if(!ol||ol.done) return false; ol.done=true; ol.answer=null; ol.revealed=how; ol.tEnd=performance.now(); cancelAnimationFrame(olRaf); olSess.s++; renderOl(); return true; }
function olHome(){ cancelAnimationFrame(olRaf); ol=null; renderOl(); }
function olEnd(){ if(!olReveal('end')) olHome(); }
function olSkip(){ if(!ol) return; if(ol.done) return olNew(); olReveal('skip'); }
function renderOl(){ if(olMode==='look') return LK.render();
  if(!ol && olDiff!=='full' && !olPool().length){ $('#olStage').innerHTML='<p class="lede" style="text-align:center">No cases match. Mark some as Learning in the Learn tab, or change Options.</p>'; return; }
  if(!ol){ $('#olStage').innerHTML=`${sessHTML(olSess)}<div class="o3intro"><div class="o3pic" aria-hidden="true">${caseSVG(BYID['CLL-Sune-1'] ? BYID['CLL-Sune-1'].state : CASES[0].state)}</div>
    <h2>${olDiff==='full'?'Full scramble':olG.size===1?`First side → ${[...olG][0]}`:'First side → last layer'}</h2><p class="lede">${olDiff==='full'?`Find the shortest first face (${cnOn()?'any color':'white'}), then predict the bottom and the case.`:`Find the ${cnOn()?'bottom':'white'} ${olG.has('EG-1')||olG.has('EG-2')?'face':'layer'} solution, then track where the top corners go during it.`}</p><span class="stats">${olDiff==='mixed'?'10 to 20':OL_TIERS[olDiff].sec} seconds a round · set by Difficulty in Options</span>
    <button class="btn" id="olGo">Start a round</button><span class="stats o3key">or press space</span></div>`; return; }
  let h=`<div class="row" style="justify-content:space-between"><span class="label">Show the cube as</span><div class="seg" role="group" aria-label="How to show the cube" id="olView">${[['scramble','Scramble'],['net','Net'],['3d','3D']].map(([v,l])=>`<button aria-pressed="${olView===v}" data-olv="${v}">${l}</button>`).join('')}</div></div>`;
  const pre=!ol.armed&&!ol.done, scrTxt = ol.scr||'Generating…', cm=ol.cm, shown=pre?Array(24).fill('X'):cnShow(ol.st,cm), botName=CNAME[cm.D], c0=h.length;
  if(olView==='scramble'){
    h+=`<div class="olscrbox"><span class="label">${holdTxt(cm)}</span><div class="scramble olScr">${esc(scrTxt)}</div></div>`;
    if(ol.done) h+=`<div class="netwrap">${netSVG(shown)}</div>`;
  } else if(olView==='net') h+=`<div class="netwrap"${pre?' style="opacity:.55"':''}>${netSVG(shown)}</div><p class="stats" style="text-align:center">${ol.full?'Top face is drawn above the front.':`${botName[0].toUpperCase()+botName.slice(1)} is the bottom face.`}</p>`;
  else h+=`<div class="stage3d" id="ol3d" aria-label="3D cube, drag to turn it"></div><p class="stats" style="text-align:center">Drag to turn it.${ol.full?'':` ${botName[0].toUpperCase()+botName.slice(1)} is on the bottom.`}</p>`;
  // left column: the cube (hidden once time is up); right column: timer, answers, result
  const L=h.slice(0,c0)+`<div class="olcube">${h.slice(c0)}</div>`; h='';
  if(!ol.armed && !ol.done){
    h+=`${olView==='scramble'?'':`<p class="lede" style="text-align:center">The cube appears when you tap Start, and the clock starts with it.</p>`}<div class="olgo"><button class="btn" id="olArm" ${olView!=='scramble'||ol.scr?'':'disabled'}>${olView==='scramble'?'Scrambled, start':'Start'} the ${ol.limit/1000}s</button></div><span class="stats kbhint" style="text-align:center">or press space</span>${olCtl(true).replace('olctl','olctl mid')}`;
    $('#olStage').innerHTML=olWrap(L,h); const a3=$('#ol3d'); if(a3) OL3D.mount(a3, shown, true, false, false); return;
  }
  h+=`<div class="countbar" id="olBar"><i></i></div><div class="row" style="justify-content:space-between"><span class="stats"><b>${OL_TIERS[ol.tier].name}</b> · <span id="olSec"></span></span>${ol.done?'':olCtl(true)}</div>${olView==='scramble'?'':`<span class="stats olscrline" style="min-width:0;overflow-wrap:anywhere">Scramble: <span class="mono olScr">${esc(scrTxt)}</span></span>`}`;
  if(!ol.done){
    const BOT={'CLL':'Solved (CLL)','EG-1':'Adjacent swap (EG-1)','EG-2':'Diagonal swap (EG-2)'};
    if(ol.face) h+=`<span class="label">Bottom layer once the face is done?</span><div class="chips">${LL_GROUPS.map(g=>`<button class="chip" aria-pressed="${g===ol.pickG}" data-pg="${g}">${BOT[g]}</button>`).join('')}</div>`;
    else { const gs=LL_GROUPS.filter(g=>olG.has(g)); if(gs.length===1) ol.pickG=gs[0];
      if(gs.length>1) h+=`<span class="label">Which step?</span><div class="chips">${gs.map(g=>`<button class="chip" aria-pressed="${g===ol.pickG}" data-pg="${g}">${g}</button>`).join('')}</div>`; }
    if(ol.pickG){ const sets=SETS.filter(s=>CASES.some(c=>c.g===ol.pickG&&c.set===s));
      h+=`<span class="label">Which set?</span><div class="chips">${sets.map(s=>`<button class="chip" aria-pressed="${s===ol.pickSet}" data-ps="${s}">${SET_NAME[s]||s}</button>`).join('')}</div>`;
      if(ol.pickSet) h+=`<span class="label">Which case?</span><div class="pick">${CASES.filter(c=>c.g===ol.pickG&&c.set===ol.pickSet).map(c=>`<button data-pick="${c.id}">${caseSVG(c.state)}${c.g!=='CLL'?sidesSVG(c.state):''}${c.name}</button>`).join('')}</div>`; }
  } else {
    const shownA=!!ol.revealed, ok=!shownA&&ol.ids.includes(ol.answer); const right=BYID[ok?ol.answer:ol.ids[0]]; const sol=ol.sols.find(x=>x.id===right.id)||ol.sols[0];
    const others=ol.ids.filter(i=>i!==right.id).map(i=>BYID[i].full);
    const BOTN={'CLL':'solved','EG-1':'an adjacent swap','EG-2':'a diagonal swap'}, botOK=ol.ids.some(i=>BYID[i].g===ol.botGuess);
    const botLine = ol.face && !shownA ? `<span class="stats">Bottom: ${botOK?`right, it was ${BOTN[ol.botGuess]}.`:`you said ${BOTN[ol.botGuess]}, it was ${BOTN[right.g]}.`}</span>` : '';
    h+=`<div class="verdict ${shownA?'':ok?'ok':'no'}">${shownA?(ol.revealed==='end'?'Ended':'Skipped'):ok?'Correct':'Not quite'}</div>
      <div class="result">${diagBtn(right)}<div><span class="label">${ok?'You called it':'It was'}</span><h2>${right.full}</h2>${spot(right)}<div class="alg">${algHTML(algOf(right))}</div>
      ${botLine}<span class="stats">${ol.full?`First face (${CNAME[cm[sol.col]]})`:`${botName[0].toUpperCase()+botName.slice(1)} ${ol.face?'face':'layer'}`}: <span class="mono">${sol.path}</span>${others.length?` (another equally short solution leads to ${others.join(', ')}, which also counts)`:''}</span>
      ${ok||shownA?'':`<span class="stats">You picked ${BYID[ol.answer].full}.</span>`}</div></div>
      ${statusSeg(right)}<div class="olgo">${ol.revealed==='end'?'<button class="btn" data-olx="home">Home</button><button class="btn alt" id="olGo">Continue</button>':`<button class="btn" id="olGo">${shownA?'Continue':'Next round'}</button><button class="btn alt" data-olx="home">Home</button>`}</div>`;
  }
  $('#olStage').innerHTML=olWrap(L,h); const b3=$('#ol3d'); if(b3){ OL3D.mount(b3, cnShow(ol.st,ol.cm), ol.fresh3d, false, true); ol.fresh3d=false; } if(!ol.done) olCount(); else { const b=$('#olBar'); b.firstChild.style.transform='scaleX(0)'; $('#olSec').textContent=ol.armed?'Took '+((ol.tEnd-ol.t0)/1000).toFixed(1)+'s':''; }
}
$('#olStage').addEventListener('click', e=>{ if(olMode==='look') return LK.click(e);
  if(e.target.closest('#olGo')){ if(!ol) olSess={n:0,c:0,s:0}; olNew(); return; }
  const x=e.target.closest('[data-olx]'); if(x){ const a=x.dataset.olx; if(a==='skip') olSkip(); else if(a==='home') olHome(); else olEnd(); return; }
  if(e.target.closest('#olArm')){ olArm(); return; }
  const v=e.target.closest('[data-olv]'); if(v){ olView=v.dataset.olv; D.prefs.olView=olView; save(); renderOl(); return; }
  const g=e.target.closest('[data-pg]'); if(g){ ol.pickG=g.dataset.pg; ol.pickSet=null; renderOl(); return; }
  const s=e.target.closest('[data-ps]'); if(s){ ol.pickSet=s.dataset.ps; renderOl(); return; }
  const p=e.target.closest('[data-pick]'); if(p){ ol.answer=p.dataset.pick; ol.done=true; ol.tEnd=performance.now(); ol.botGuess=BYID[ol.answer].g; const hit=ol.ids.includes(ol.answer); touchDay(); LookTimes.add(D.ol, (ol.tEnd-ol.t0)/1000, hit, hit?ol.answer:ol.ids[0], ol.tier); D.ol.n++; if(hit) D.ol.c++; olSess.n++; if(hit) olSess.c++; D.ol.by=D.ol.by||{}; const bt=D.ol.by[ol.tier]=D.ol.by[ol.tier]||{n:0,c:0}; bt.n++; if(hit) bt.c++;
    if(ol.face){ D.ol.bot=D.ol.bot||{n:0,c:0}; D.ol.bot.n++; if(ol.ids.some(i=>BYID[i].g===ol.botGuess)) D.ol.bot.c++; }
    D.ol.miss=D.ol.miss||{}; D.ol.missN=D.ol.missN||{};
    if(!hit){ const t=ol.ids[0]; D.ol.miss[t]=Math.min(5,(D.ol.miss[t]||0)+2); D.ol.missN[t]=(D.ol.missN[t]||0)+1; }
    else ol.ids.forEach(i=>{ if(D.ol.miss[i]){ D.ol.miss[i]--; if(!D.ol.miss[i]) delete D.ol.miss[i]; } });
    save(); olStats(); renderOl(); }
});
document.addEventListener('keydown', e=>{ if($('#v-onelook').hidden || !$('#sheet').hidden || e.target.matches('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if(olMode==='look') return LK.key(e);
  if(e.key==='Escape'){ if(ol){ e.preventDefault(); olEnd(); } return; }
  if(e.code!=='Space') return; e.preventDefault(); const a=document.activeElement; if(a && a!==document.body && a.blur) a.blur();
  if(!ol){ olSess={n:0,c:0,s:0}; olNew(); } else if(!ol.armed && !ol.done) olArm(); else if(ol.done) olNew(); });
function olTimes(){ const look=olMode==='look'; LookTimes.draw({box:$('#olTimes'), store:()=>D.ol, solves:look?'hon':'', at:3, start:'First side', kind:null, name:id=>BYID[id]?BYID[id].full:id, kindOf:(S,x)=>(S.by||{})[x[4]], save, redraw:olStats, toast:Toast.show}); }
function olStats(){ olTimes(); if(olMode==='look') return LK.stats(); const by=D.ol.by||{}, pc=(x)=>`${x.c}/${x.n} (${Math.round(x.c/x.n*100)}%)`;
  const parts=Object.keys(OL_TIERS).filter(t=>by[t]&&by[t].n).map(t=>`${OL_TIERS[t].name} ${pc(by[t])}`);
  if(D.ol.bot&&D.ol.bot.n) parts.push(`Bottom calls ${pc(D.ol.bot)}`);
  $('#olStats').textContent = D.ol.n ? (parts.length?parts.join(' · ')+' · ':'') + `All rounds ${pc(D.ol)}` : '';
  const mn=D.ol.missN||{}, miss=D.ol.miss||{}, top=Object.keys(mn).filter(i=>BYID[i]).sort((a,b)=>mn[b]-mn[a]).slice(0,5), box=$('#olMissed');
  box.hidden=!top.length; if(!top.length) return;
  box.innerHTML=`<div class="row" style="justify-content:space-between"><span class="label">Most missed</span><button class="linkbtn" id="olMissClear">Clear</button></div>
    <p class="stats">Missed cases come up more often until you get them right again.</p>
    <div class="olist">${top.map(i=>`<div class="oitem">${diagBtn(BYID[i],{tag:false})}<div><b>${BYID[i].full}</b><span class="stats">Missed ${mn[i]}×${miss[i]?' · in review':''}</span></div></div>`).join('')}</div>`; }
$('#olMissed').addEventListener('click', e=>{ if(e.target.closest('#olMissClear')){ const a=D.ol.miss, n=D.ol.missN; D.ol.miss={}; D.ol.missN={}; save(); olStats(); Toast.show('Cleared the list', ()=>{ D.ol.miss=addBack(D.ol.miss||{}, a); D.ol.missN=addBack(D.ol.missN||{}, n); save(); olStats(); }); } });
