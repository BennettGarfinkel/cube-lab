// ---- your algs for a case, notes and averages ----
const mineTag = c => { const i=mineIdx(c); return !D.custom[c.id] ? '' : i>=0 ? `Your alg · Alg ${i+1}` : 'Your own alg'; };
// Algs you typed in yourself. They stay on the case until you delete them, whichever one is Mine: D.own has them all, and D.custom is the one in use
const listed = (c, a) => algList(c).some(x=>x.alg===a);
const ownOf = c => [...new Set([...(D.own[c.id]||[]), ...(D.custom[c.id] ? [D.custom[c.id]] : []), ...(D.also[c.id]||[])])].filter(a=>!listed(c, a));
const ownName = (l, i) => l.length > 1 ? `Your own ${i+1}` : 'Your own';
function keepOwn(c, a){ const l = ownOf(c); if (a && !l.includes(a) && !listed(c, a)) l.push(a); if (l.length) D.own[c.id] = l; else delete D.own[c.id]; }
const setMine = (c, a) => { keepOwn(c, a); if (a===c.alg) delete D.custom[c.id]; else D.custom[c.id]=a; dropAlso(c, a); save(); };
const OWN_FULL = `A case keeps up to ${OWN_MAX} of your own algs. Delete one first.`;
// what Save and Add as another do with an alg that works. Returns what to say, or an error to show
function saveOwn(c, a, typed, more){ const at = algList(c).findIndex(x=>x.alg===a), have = ownOf(c);
  if (at<0 && !have.includes(a) && have.length >= OWN_MAX) return {err:OWN_FULL};
  if (!more){ setMine(c, a); return {ok:at>=0 ? `That's Alg ${at+1}, so it's set as Mine.` : AlgFix.said('Saved', typed, a)}; }
  if (a===algOf(c)) return {err:'That one is already Mine.'};
  if (!alsoOf(c).includes(a) && !toggleAlso(c, a)) return {err:ALSO_FULL};
  keepOwn(c, a); save(); return {ok:at>=0 ? `That's Alg ${at+1}, so it's marked Also.` : AlgFix.said('Added', typed, a)}; }
function delOwn(c, a){ const F = ['own','custom','also'], was = F.map(f=>D[f][c.id] && JSON.stringify(D[f][c.id])), mine = algOf(c)===a, l = ownOf(c).filter(x=>x!==a), redraw = () => { if (caseId===c.id && !$('#v-case').hidden) renderCasePage(); };
  if (mine) delete D.custom[c.id]; dropAlso(c, a); if (l.length) D.own[c.id] = l; else delete D.own[c.id]; save(); redraw();
  Toast.show(mine ? 'Deleted your alg. Alg 1 is Mine again' : 'Deleted your alg', ()=>{ F.forEach((f, i)=>{ if (was[i]) D[f][c.id] = JSON.parse(was[i]); else delete D[f][c.id]; }); save(); redraw(); }); }
// their rows on the case page, like the listed algs, plus Delete
const ownRows = (c, pv, avgOf) => { const l = ownOf(c); return l.map((a, i)=>{ const me = algOf(c)===a, al = alsoOf(c).includes(a), n = ownName(l, i); return `<div class="altitem"><div class="althead"><b>${n}</b><span class="altsrc"></span><button data-ownalt="${i}" aria-label="${n} in 3D">3D</button><button data-ownmine="${i}" class="${me?'mine':''}" aria-pressed="${me}">${me?'✓ Mine':'Mine'}</button>${D.prefs.multi && !me ? `<button data-ownalso="${i}" class="${al?'also':''}" aria-pressed="${al}">${al?'✓ Also':'Also'}</button>` : ''}<button data-owndel="${i}" aria-label="Delete ${n}">Delete</button></div>${pv(a)}${avgOf(a)}</div>`; }).join(''); };
// a tap on one of those rows
function ownTap(c, e){ const b = e.target.closest('[data-ownalt],[data-ownmine],[data-ownalso],[data-owndel]'); if (!b) return false; const d = b.dataset, k = ['ownalt','ownmine','ownalso','owndel'].find(x=>x in d), a = ownOf(c)[+d[k]]; if (!a) return true;
  if (k==='ownalt') Viewer.open(c, a); else if (k==='owndel') delOwn(c, a); else { if (k==='ownmine') setMine(c, a); else { keepOwn(c); if (!toggleAlso(c, a)) Toast.show(ALSO_FULL); } renderCasePage(); const f = $(`#caseBody [data-${k}="${d[k]}"]`); if (f) f.focus({preventScroll:true}); }
  return true; }
// advanced (Settings, More than one alg per case): other algs you also use, often for other angles. Your main alg (Mine) is the one timers and drills use.
const alsoOf = c => D.prefs.multi ? (D.also[c.id]||[]).filter(a=>a!==algOf(c)) : [];
const myAlgs = c => [algOf(c), ...alsoOf(c)];
const pickMy = c => { const l = myAlgs(c); return l[Math.floor(Math.random()*l.length)]; };
// on Learn cards, next to your main one: which others you also use
const alsoTag = c => { const l = alsoOf(c), A = algList(c), own = ownOf(c); if (!l.length) return ''; const nm = l.map(a=>{ const i = A.findIndex(x=>x.alg===a); return i>=0 ? `Alg ${A[i].n}` : ownName(own, own.indexOf(a)).toLowerCase(); }); return `<span class="mytag">Also ${esc(nm.length > 1 ? nm.slice(0, -1).join(', ') + ' and ' + nm[nm.length-1] : nm[0])}</span>`; };
// shown under an alg when it's one of your others, not Mine
const alsoBadge = (c, a) => alsoOf(c).includes(a) ? '<span class="mytag">Also yours</span>' : '';
function dropAlso(c, a){ const l = D.also[c.id]; if (!l) return; const i = l.indexOf(a); if (i>=0) l.splice(i,1); if (!l.length) delete D.also[c.id]; }
// false when there's no room for another
const ALSO_FULL = 'A case can have up to 6 marked Also. Turn one off first.';
function toggleAlso(c, a){ const l = D.also[c.id] || (D.also[c.id] = []), full = !l.includes(a) && l.length >= 6; if (l.includes(a)) dropAlso(c, a); else if (!full) l.push(a); save(); return !full; }
const spot = (c, center) => `<p class="spot"${center?' style="text-align:center"':''}><span class="tl${center?' mid':''}">${tipOf(c).split(' · ').map((t,i)=>`<span>${i?'':'<b>Spot it:</b> '}${esc(t)}</span>`).join('')}</span></p>`;
function avg(id){ const t=D.times[id]; if(!t||!t.length) return null; const r=t.slice(-12); return r.reduce((a,b)=>a+b,0)/r.length; }
const FT_NAME = {wr:'wrist', Ri:'right index', Li:'left index', Rt:'right thumb', Lt:'left thumb', Rr:'right ring', Lr:'left ring', rot:'cube rotation', '?':'awkward: regrip or use whatever feels best'};
const FT_LEGEND = `<p class="ftleg">wr wrist · Ri / Li right / left index · Rt / Lt thumb · Rr / Lr ring finger · <b style="color:var(--bad)">‖</b> regrip. These come from simple rules, so treat them as a starting point and go with what feels right.</p>`;
function ftHTML(alg, legend){ const h = fingerHints(alg); if (!h) return '';
  return `<div class="ft" aria-label="Fingertrick suggestions">${h.map(x=>`${x.rg?'<span class="ftg" title="Regrip here" aria-label="regrip">‖</span>':''}<span class="ftk${x.f==='?'?' q':''}" title="${esc(x.t)}: ${esc(FT_NAME[x.f])}"><b>${esc(x.t)}</b><i>${x.f}</i></span>`).join('')}</div>${legend===false?'':FT_LEGEND}`; }
const noteOf = c => (D.notes[c.id]||'').trim();
const noteHTML = c => noteOf(c) ? `<p class="notebox"><b>Your notes</b><span class="ntext">${esc(noteOf(c))}</span></p>` : '';
const recAvg = id => { const r = D.recog[id]; if (!r || !r.length) return null; const t = r.slice(-10); return t.reduce((a,b)=>a+b,0)/t.length; };
