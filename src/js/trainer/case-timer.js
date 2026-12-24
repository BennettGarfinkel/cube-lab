// ---- the case timer's modes, daily set and averages ----
function renderTStatus(){ $('#tStatus').innerHTML = stChipsHTML(tStatus,'ts'); }
function keepSess(){ D.recent = tSess.slice(0,40).map(x=>({id:x.c.id, base:x.base, pen:x.pen, cur:x.cur, k:x.k||'', ak:x.ak||'', mv:x.mv||0})); }
// TPS bar color: red at 2 or slower, yellow at 6, green from 11 up, blended in between (follows light/dark theme)
const tpsColor = t => { const mix = (a, b, f) => `color-mix(in oklab, var(${b}) ${Math.round(f*100)}%, var(${a}))`;
  return t <= 2 ? 'var(--bad)' : t < 6 ? mix('--bad', '--accent', (t-2)/4) : t < 11 ? mix('--accent', '--good', (t-6)/5) : 'var(--good)'; };
const kTimes = id => D.times[id];
function renderTKind(){ $('#tKind').innerHTML = [['scr','Scramble'],['alg','Alg only'],['atk','Attack']].map(([v,l])=>`<button aria-pressed="${tKind===v}" data-tk="${v}">${l}</button>`).join(''); }
// daily queue: 12 cases a day, half your slowest, half the ones you haven't touched in longest
const todayKey = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const shuffled = l => { const a = l.slice(); for (let i=a.length-1;i>0;i--){ const j=rnd(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; };
function buildDaily(){ const now=Date.now()/1000, started=c=>status(c.id)!=='new' || (D.times[c.id]||[]).length;
  let cand=CASES.filter(started);
  // top up to 12, taking turns between the groups picked
  const topUp = ok => { const by = GROUPS.filter(g=>tG.has(g)).map(g=>shuffled(CASES.filter(c=>c.g===g && ok(c) && !cand.includes(c)))); while (cand.length<12 && by.some(x=>x.length)) for (const x of by) if (x.length && cand.length<12) cand = cand.concat(x.pop()); };
  topUp(c=>tSel.has(c.set)); topUp(()=>true);
  const av=cand.map(c=>avg(c.id)).filter(x=>x!==null), pa=av.length?av.reduce((a,b)=>a+b,0)/av.length:null;
  const slow=c=>{ const a=avg(c.id); return a===null||!pa ? 1.2 : a/pa; }, stale=c=>{ const t=(D.cstat[c.id]||{}).t; return t ? (now-t)/86400 : 60; };
  const bySlow=cand.slice().sort((a,b)=>slow(b)-slow(a)).slice(0,6);
  const rest=cand.filter(c=>!bySlow.includes(c)).sort((a,b)=>stale(b)-stale(a)||Math.random()-.5).slice(0,12-bySlow.length);
  const ids=bySlow.concat(rest).map(c=>c.id); for(let i=ids.length-1;i>0;i--){ const j=rnd(i+1); [ids[i],ids[j]]=[ids[j],ids[i]]; }
  D.daily={date:todayKey(), ids, done:[]}; save(); }
function ensureDaily(){ if(!D.daily || D.daily.date!==todayKey() || !Array.isArray(D.daily.ids) || !D.daily.ids.length) buildDaily(); D.daily.done=D.daily.done||[]; return D.daily; }
function renderTMode(){ setTimeout(tSummary); $('#tMode').innerHTML = [['weak','Weak first'],['deck','Shuffled deck'],['random','Random'],['daily','Daily']].map(([v,l])=>`<button aria-pressed="${tMode===v}" data-tm="${v}">${l}</button>`).join('');
  const fr=$('#tFocusRow'); fr.hidden=!tFocus || tPrac!=='algs'; if(tFocus) $('#tFocusChip').textContent='Drilling '+BYID[tFocus].full; }
function tModeNote(){ const n=$('#tModeNote'); if(tFocus){ n.textContent=''; return; }
  if(tMode==='daily'){ const d=ensureDaily(); n.textContent=`${d.done.length} of ${d.ids.length} done today · uses every set you've started`; return; }
  n.textContent = tMode==='weak' ? 'Your weakest cases come up more: slow recognition, slow case times, DNFs, misses' : tMode==='deck' ? (tG.size>1 ? 'Every case once before any repeat, in each set' : `${tDeck.length} left before the deck reshuffles`) : 'Every case equally likely'; if (tG.size>1) n.textContent += '. Sets take equal turns'; }
// how much a case needs work: slower than your usual, few solves, or DNFs
function caseWeight(c){ const t=kTimes(c.id), nd=need(c, tKind==='alg'?'a':'');
  if((!t || !t.length) && nd.score===null){ const ln = lenOf(c); return 3 * (ln ? Math.min(1.4, Math.max(.85, ln.v)) : 1); }
  let w = Math.min(5, Math.max(.3, Math.pow(nd.score===null ? 1 : nd.score, 2)));
  if(!t || t.length < 3) w += 1;
  if(status(c.id)==='learning') w *= 1.3; else if(status(c.id)==='mastered') w *= 0.7;
  return w; }
