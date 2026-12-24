// a case's algorithms, numbered: Alg 1 is the default, Alg 2-4 the alternates
const algList = c => [{n:1, alg:c.alg, src:c.src}, ...c.alts.map((a,i)=>({n:i+2, alg:a.alg, src:a.src}))];
const mineIdx = c => { const m=D.custom[c.id]; if(!m) return 0; return algList(c).findIndex(x=>x.alg===m); };
const mineTag = c => { const i=mineIdx(c); return !D.custom[c.id] ? '' : i>=0 ? `Your alg · Alg ${i+1}` : 'Your own alg'; };
const setMine = (c, i) => { if (i<=0) delete D.custom[c.id]; else D.custom[c.id]=algList(c)[i].alg; dropAlso(c, algOf(c)); save(); };
// advanced (Settings, More than one alg per case): other algs you also use, often for other angles. Your main alg (Mine) is the one timers and drills use.
const alsoOf = c => D.prefs.multi ? (D.also[c.id]||[]).filter(a=>a!==algOf(c)) : [];
const myAlgs = c => [algOf(c), ...alsoOf(c)];
const pickMy = c => { const l = myAlgs(c); return l[Math.floor(Math.random()*l.length)]; };
// Alg only with more than one of your algs: each is set up from its own angle (setup = the alg undone), so you start it
// exactly as written, with no U turn first. With one alg, the case stays at its usual angle as before.
const pracPair = c => { if (myAlgs(c).length < 2) return algPair(c); const a = pickMy(c); try { return {setup:Cube.simplify((c.pre ? c.pre+' ' : '') + Cube.invert(a)), alg:a, ak:a}; } catch(e){ return algPair(c); } };
// shown under an alg when it's one of your others, not Mine
const alsoBadge = (c, a) => a && a !== algOf(c) ? '<span class="mytag">Also yours</span>' : '';
function dropAlso(c, a){ const l = D.also[c.id]; if (!l) return; const i = l.indexOf(a); if (i>=0) l.splice(i,1); if (!l.length) delete D.also[c.id]; }
function toggleAlso(c, a){ const l = D.also[c.id] || (D.also[c.id] = []); if (l.includes(a)) dropAlso(c, a); else if (l.length < 6) l.push(a); save(); }
const tipOf = c => c.tip || '';
const spot = (c, center) => `<p class="spot"${center?' style="text-align:center"':''}><span class="tl${center?' mid':''}">${tipOf(c).split(' · ').map((t,i)=>`<span>${i?'':'<b>Spot it:</b> '}${esc(t)}</span>`).join('')}</span></p>`;
// setup from solved = the alg run backwards (after any top turn it needs)
const setupOf = c => { try { return Cube.simplify(Cube.invert(fitAlg(c, algOf(c)))); } catch(e){ return ''; } };
function avg(id){ const t=D.times[id]; if(!t||!t.length) return null; const r=t.slice(-12); return r.reduce((a,b)=>a+b,0)/r.length; }
// fingertrick hints: simple rules for a home grip (thumbs on the front, right hand on R, left hand on L).
const FT_NAME = {wr:'wrist', Ri:'right index', Li:'left index', Rt:'right thumb', Lt:'left thumb', Rr:'right ring', Lr:'left ring', rot:'cube rotation', '?':'awkward: regrip or use whatever feels best'};
function fingerHints(alg){
  let raw; try { raw = alg.replace(/[()]/g,' ').trim().split(/\s+/).filter(Boolean); raw.forEach(t=>Cube.parse(t)); } catch(e){ return null; }
  let r = 0, l = 0; const out = [];
  for (const t of raw){
    const pm = Cube.parse(t); if (!pm.length) continue; const [m0,k] = pm[0], prime = k===3, dbl = k===2; let f = '?', rg = false;
    const m = {r:'R', l:'L', u:'U', d:'D', f:'F', b:'B'}[m0] || m0;
    const wrist = (cur) => { let n = cur + (prime ? -1 : k); if (n > 2 || n < -1){ rg = true; n = prime ? -1 : k; } return n; };
    if (m==='R'){ r = wrist(r); f = 'wr'; }
    else if (m==='L'){ l = wrist(l); f = 'wr'; }
    else if (m==='U'){
      if (prime){ if (l!==0){ rg = true; l = 0; } f = 'Li'; }
      else if (r>=-1 && r<=1) f = 'Ri';
      else if (dbl){ if (l!==0){ rg = true; l = 0; } f = 'Li'; }
      else { rg = true; r = 0; f = 'Ri'; } }
    else if (m==='F'){
      if (prime){ if (r===0 || r===1) f = 'Rt'; else if (l===0) f = 'Li'; else { rg = true; r = 0; l = 0; f = 'Rt'; } }
      else if (r===-1 && !dbl) f = 'Ri';
      else if (l===0) f = 'Lt';
      else { rg = true; l = 0; f = 'Lt'; } }
    else if (m==='D') f = prime ? 'Rr' : 'Lr';
    else if (m==='M') f = 'Lr';
    else if (m==='E') f = prime ? 'Rr' : 'Lr';
    else if (m==='S'){ f = prime ? 'Lr' : 'Rr'; if (!dbl && (r!==0 || l!==0)){ rg = true; r = 0; l = 0; } }
    else if (m==='B') f = prime ? 'Lr' : 'Rr';
    else if ('xyz'.includes(m)){ f = 'rot'; r = 0; l = 0; }
    out.push({t, f, rg});
  }
  return out;
}
const FT_LEGEND = `<p class="ftleg">wr wrist · Ri / Li right / left index · Rt / Lt thumb · Rr / Lr ring finger · <b style="color:var(--bad)">‖</b> regrip. These come from simple rules, so treat them as a starting point and go with what feels right.</p>`;
function ftHTML(alg, legend){ const h = fingerHints(alg); if (!h) return '';
  return `<div class="ft" aria-label="Fingertrick suggestions">${h.map(x=>`${x.rg?'<span class="ftg" title="Regrip here" aria-label="regrip">‖</span>':''}<span class="ftk${x.f==='?'?' q':''}" title="${esc(x.t)}: ${esc(FT_NAME[x.f])}"><b>${esc(x.t)}</b><i>${x.f}</i></span>`).join('')}</div>${legend===false?'':FT_LEGEND}`; }
const noteOf = c => (D.notes[c.id]||'').trim();
const noteHTML = c => noteOf(c) ? `<p class="notebox"><b>Your notes</b><span class="ntext">${esc(noteOf(c))}</span></p>` : '';
const recAvg = id => { const r = D.recog[id]; if (!r || !r.length) return null; const t = r.slice(-10); return t.reduce((a,b)=>a+b,0)/t.length; };
