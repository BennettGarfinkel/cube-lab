
// for Stats: cases timed 3+ times that are at least 10% (and 0.1s) over your usual for their set, which needs 4 of its cases timed.
// Ranked by the time they cost you per solve: how far over, times how often the case comes up
function slowCases(){ const by = {}, seen = new Set(), out = []; for (const c of CASES) if ((D.times[c.id]||[]).length >= 3) (by[c.g] = by[c.g] || []).push({c, a:avg(c.id)});
  const sets = Object.values(by).filter(l=>l.length >= 4); if (!sets.length) return null;
  for (const l of sets){ const u = median(l.map(x=>x.a)); for (const {c, a} of l) if (a-u >= .1 && a >= u*1.1){ const o = slowOdds(c); out.push({id:c.id, name:c.full, set:c.g, avg:a, usual:u, odds:o.text, cost:(a-u)*o.p, key:canon(c)}); } }
  return out.sort((x,y)=>y.cost-x.cost).filter(x=>!seen.has(x.key) && seen.add(x.key)).slice(0, 5); }
// a last-layer case by its real odds; the rest count as equally likely in their set, with four F2L pairs a solve
const ZZ_X = [['#gZC','zzC'],['#gZD','zzD'],['#gZT','zzCT']];   // ZZ's own extra sets: checkbox and setting
const slowOdds = c => { const f = freqOf(c); return f ? {p:f.n/f.t, text:`1 in ${f.one} solves`} : {p:(isF2Lg(c) && !isLS(c.g) && c.g!=='WV' && c.g!=='SV' && c.g!=='ZBLS' ? 4 : 1)/CASES.filter(x=>x.g===c.g).length, text:''}; };
// ---------- full solves ----------
const SPLIT_STEPS = ['Cross','F2L','OLL','PLL'], SPLIT_SAY = ['the cross','F2L','OLL','PLL'];
const SV = makeSV({pz:'3', sfx:'3', canonId:id=>CANON[id] || id, document, window, $, D, save, esc, Cube, S0, smart:SC, smSteps, keepReplay, readReplay,
  gLab, methods:{cur:method, steps:{
    zz:{STEPS:['EOCross','F2L','COLL','EPLL'], SAY:['the EOCross','F2L','COLL','EPLL'], SKIPS:[{name:'COLL skip', steps:[2]}, {name:'EPLL skip', steps:[3]}, {name:'LL skip', steps:[2,3]}], SKIP_HINT:{2:900, 3:700}},
    cfop:{STEPS:SPLIT_STEPS, SAY:SPLIT_SAY, SKIPS:[{name:'OLL skip', steps:[2]}, {name:'PLL skip', steps:[3]}, {name:'LL skip', steps:[2,3]}], SKIP_HINT:{2:1000, 3:1000}},
    roux:{STEPS:['FB','SB','CMLL','LSE'], SAY:['first block','second block','CMLL','LSE'], SKIPS:[{name:'CMLL skip', steps:[2]}], SKIP_HINT:{2:900}}}},
  drillName:k=>{ if (zzDrillName(k)) return zzDrillName(k); if (blkDrillName(k)) return blkDrillName(k); if (lseDrillName(k)) return lseDrillName(k); let m = /^cross-(cn-)?(any|\d|x)$/.exec(k); if (m) return m[2]==='x' ? `X-cross${m[1]?' any color':''}` : `Cross${m[2]==='any'?'':' ('+m[2]+' moves)'}${m[1]?' any color':''}`; return k==='f2l' ? 'F2L' : k==='f2lcn' ? 'F2L any color' : null; },
  drillOn:k=>(isZZ() ? !!zzDrillName(k) : isRoux() ? !!(blkDrillName(k) || lseDrillName(k)) : /^(cross|f2l)/.test(k)),
  slowCases, drillCase(id){ drillCase(id); location.hash = '#timer'; },
  get AutoSolve(){ return AutoSolve; }, get netSVG(){ return netSVG; }, get shareSet(){ return shareSet; }, get touchDay(){ return touchDay; }, get GROUPS(){ return GROUPS; }, get CASES(){ return CASES; }, get Toast(){ return Toast; }, get status(){ return status; }, get Scr(){ return Scr; }, get OL3D(){ return {mount:(b, s, f) => Cube3D.mount(b, s, f, true)}; }, get Viewer(){ return Viewer; }});

