// solver: build the distance table in a worker so the page never freezes
let prunReady=false, building=false; const waiters=[];
// solver tables are kept in the browser after the first build so later visits start instantly
const TCache = (() => { let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { try { const r = indexedDB.open('2x2lab-cache', 1); r.onupgradeneeded = () => r.result.createObjectStore('t'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch(e){ rej(e); } }));
  const timeout = (p, ms) => Promise.race([p, new Promise(res => setTimeout(() => res(null), ms))]);
  const get = k => timeout(open().then(db => new Promise(res => { try { const q = db.transaction('t').objectStore('t').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch(e){ res(null); } })), 1500).catch(() => null);
  const put = (k, v) => open().then(db => { try { db.transaction('t','readwrite').objectStore('t').put(v, k); } catch(e){} }).catch(() => {});
  return { get, put }; })();
const goodTable = b => b instanceof ArrayBuffer && b.byteLength === Cube.N;
function finishPrun(){ prunReady=true; waiters.splice(0).forEach(f=>f()); }
function buildHere(){ setTimeout(()=>{ Cube.ensurePrun(); finishPrun(); }, 60); }
function startBuild(){ if(building) return; building=true;
  TCache.get('prun-v1').then(b => { if (goodTable(b)){ Cube.setPrun(b); if (Cube.prun[Cube.coordOf(Cube.solved())]===0){ finishPrun(); return; } } buildWorker(); }); }
function buildWorker(){
  try { const src = ENGINE_SRC() + "\nonmessage=function(){var p=Cube.ensurePrun();postMessage(p.buffer,[p.buffer]);};";
    const w = new Worker(URL.createObjectURL(new Blob([src], {type:'text/javascript'})));
    w.onmessage = e => { TCache.put('prun-v1', e.data); Cube.setPrun(e.data); w.terminate(); finishPrun(); };
    w.onerror = e => { e.preventDefault && e.preventDefault(); w.terminate(); buildHere(); };
    w.postMessage(0);
  } catch(e){ buildHere(); } }
function whenReady(fn){ if(prunReady) return fn(); waiters.push(fn); startBuild(); }
const rnd = n => Math.floor(Math.random()*n), pickOne = a => a[rnd(a.length)];
const shuffle = a => { for (let i=a.length-1; i>0; i--){ const j=rnd(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const PBL_PRE = () => { const k = rnd(8); if (k===0) return ''; if (k<=5) return Cube.invert(PBL[k-1][1]); return 'z2 ' + Cube.invert(PBL[k-6][1]) + ' z2'; };
function variant(c){ if (c.g==='Ortega' && c.set==='OLL'){ const base = Cube.apply(S0, (PBL_PRE()+' '+Cube.invert(c.alg)).trim()), q=[['','y','y2',"y'"][rnd(4)],['','U','U2',"U'"][rnd(4)],['','D','D2',"D'"][rnd(4)]].join(' ').trim(); return recolor(q?Cube.apply(base,q):base); }
  const q=[['','y','y2',"y'"][rnd(4)],['','U','U2',"U'"][rnd(4)],['','D','D2',"D'"][rnd(4)]].join(' ').trim(); return recolor(q?Cube.apply(c.state,q):c.state.slice()); }
const scrambleFor = st => Cube.invert(Cube.solve(st));
// case scrambles: start with 2-3 random turns before solving, so the same case doesn't keep getting the same short scramble.
// Aims for 9-12 moves; the cube still lands on exactly the chosen case.
function caseScramble(st){ let best='';
  for(let t=0;t<12;t++){ const k = t===0 && Math.random()<.35 ? 0 : 2+rnd(2), R=[];
    while(R.length<k){ const m=Cube.MOVES[rnd(9)]; if(R.length && R[R.length-1][0]===m[0]) continue; R.push(m); }
    const r=R.join(' '), seq=simp((r+' '+Cube.solve(r?Cube.apply(st,r):st)).trim()), n=seq.split(' ').length;
    if(!best || (n<=12 && n>best.split(' ').length)) best=seq; if(n>=9 && n<=12) break; }
  return Cube.invert(best); }
// full-solve scrambles are 11 moves, like WCA's: a few random turns, then the shortest way home, all run backwards
function wcaScramble(st){ let best='';
  for(let t=0;t<120;t++){ const k=1+rnd(7), R=[]; while(R.length<k){ const m=Cube.MOVES[rnd(9)]; if(R.length && R[R.length-1][0]===m[0]) continue; R.push(m); }
    const r=R.join(' '), seq=simp((r+' '+Cube.solve(Cube.apply(st,r))).trim()), n=seq ? seq.split(' ').length : 0;
    if(n===11) return Cube.invert(seq); if(n<11 && n>(best ? best.split(' ').length : 0)) best=seq; }
  return Cube.invert(best || Cube.solve(st)); }
