// ---- your algs for a case, notes and averages ----
const mineTag = c => { const i=mineIdx(c); return !D.custom[c.id] ? '' : i>=0 ? `Your alg · Alg ${i+1}` : 'Your own alg'; };
const setMine = (c, i) => { if (i<=0) delete D.custom[c.id]; else D.custom[c.id]=algList(c)[i].alg; dropAlso(c, algOf(c)); save(); };
// advanced (Settings, More than one alg per case): other algs you also use, often for other angles. Your main alg (Mine) is the one timers and drills use.
const alsoOf = c => D.prefs.multi ? (D.also[c.id]||[]).filter(a=>a!==algOf(c)) : [];
const myAlgs = c => [algOf(c), ...alsoOf(c)];
const pickMy = c => { const l = myAlgs(c); return l[Math.floor(Math.random()*l.length)]; };
// shown under an alg when it's one of your others, not Mine
const alsoBadge = (c, a) => alsoOf(c).includes(a) ? '<span class="mytag">Also yours</span>' : '';
function dropAlso(c, a){ const l = D.also[c.id]; if (!l) return; const i = l.indexOf(a); if (i>=0) l.splice(i,1); if (!l.length) delete D.also[c.id]; }
function toggleAlso(c, a){ const l = D.also[c.id] || (D.also[c.id] = []); if (l.includes(a)) dropAlso(c, a); else if (l.length < 6) l.push(a); save(); }
const spot = (c, center) => `<p class="spot"${center?' style="text-align:center"':''}><span class="tl${center?' mid':''}">${tipOf(c).split(' · ').map((t,i)=>`<span>${i?'':'<b>Spot it:</b> '}${esc(t)}</span>`).join('')}</span></p>`;
function avg(id){ const t=D.times[id]; if(!t||!t.length) return null; const r=t.slice(-12); return r.reduce((a,b)=>a+b,0)/r.length; }
const FT_NAME = {wr:'wrist', Ri:'right index', Li:'left index', Rt:'right thumb', Lt:'left thumb', Rr:'right ring', Lr:'left ring', rot:'cube rotation', '?':'awkward: regrip or use whatever feels best'};
const FT_LEGEND = `<p class="ftleg">wr wrist · Ri / Li right / left index · Rt / Lt thumb · Rr / Lr ring finger · <b style="color:var(--bad)">‖</b> regrip. These come from simple rules, so treat them as a starting point and go with what feels right.</p>`;
function ftHTML(alg, legend){ const h = fingerHints(alg); if (!h) return '';
  return `<div class="ft" aria-label="Fingertrick suggestions">${h.map(x=>`${x.rg?'<span class="ftg" title="Regrip here" aria-label="regrip">‖</span>':''}<span class="ftk${x.f==='?'?' q':''}" title="${esc(x.t)}: ${esc(FT_NAME[x.f])}"><b>${esc(x.t)}</b><i>${x.f}</i></span>`).join('')}</div>${legend===false?'':FT_LEGEND}`; }
const noteOf = c => (D.notes[c.id]||'').trim();
const noteHTML = c => noteOf(c) ? `<p class="notebox"><b>Your notes</b><span class="ntext">${esc(noteOf(c))}</span></p>` : '';
const recAvg = id => { const r = D.recog[id]; if (!r || !r.length) return null; const t = r.slice(-10); return t.reduce((a,b)=>a+b,0)/t.length; };
