// ---------- your One-look times, under the drill on every puzzle ----------
// Rounds are kept in ol.rounds as [seconds, 1 if right, the case it was, unix time, which kind of round], the last 100.
// Lookahead solves were always kept (seconds to get there, seconds to see each case, ..., unix time); this is where they show.
const LOOK_MAX = 100;
const lookOk = l => Array.isArray(l) ? l.filter(x => Array.isArray(x) && x.length === 5 && [0, 1, 3].every(i => typeof x[i] === 'number' && isFinite(x[i]) && x[i] >= 0) && [2, 4].every(i => typeof x[i] === 'string' && /^[\w+' -]{0,60}$/.test(x[i]))).slice(-LOOK_MAX) : [];
// o: {box, store() the ol data, solves: the list Lookahead uses (or falsy for rounds), at: where its date is, start: what comes before the case,
//     kind: which rounds to list, name(id), kindOf(x) counts kept for that kind of round, save(), redraw(), toast}
const LookTimes = (() => { const open = new Set(), esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'})[c]);
  const day = t => new Date(t*1000).toLocaleDateString(undefined, {month:'short', day:'numeric'}), mean = l => l.reduce((a, b) => a + b, 0)/l.length;
  function draw(o){ const S = o.store(), key = o.solves || 'rounds', all = S[key] || [], at = o.solves ? o.at : 3, l = all.filter(x => o.solves || !o.kind || x[4] === o.kind).sort((a, b) => b[at] - a[at]), full = open.has(o.box.id), show = full ? l : l.slice(0, 5);
    o.box.hidden = !l.length; if (!l.length) return; const good = l.filter(x => x[1]).slice(0, 12).map(x => x[0]);
    const top = o.solves ? 'Time to see each case, newest first.' : good.length ? `Average ${mean(good).toFixed(1)}s when right${good.length > 1 ? ` (last ${good.length})` : ''} · best ${Math.min(...l.filter(x => x[1]).map(x => x[0])).toFixed(1)}s` : 'The average shows once you get one right.';
    o.box.innerHTML = `<span class="label">${o.solves ? 'Your lookahead times' : 'Your One-look times'}</span><p class="stats">${top}</p>` + show.map(x => `<div class="crow"><span>${o.solves ? `${esc(o.start)} ${x[0].toFixed(2)}s` : esc(o.name(x[2]))}</span><span class="ct">${o.solves ? x[1].toFixed(2) : x[0].toFixed(1)}s</span><span class="cres"${o.solves ? '' : ` style="color:var(--${x[1] ? 'good' : 'bad'})"`}>${o.solves ? day(x[at]) : x[1] ? 'Right' : 'Wrong'}</span><button class="cdel" data-ltx="${all.indexOf(x)}" aria-label="Delete this time">✕</button></div>`).join('') + (l.length > 5 ? `<button class="linkbtn" data-lta="1">${full ? 'Show fewer' : `Show all ${l.length}`}</button>` : '');
    o.box.onclick = e => { if (e.target.closest('[data-lta]')){ full ? open.delete(o.box.id) : open.add(o.box.id); draw(o); return; } const b = e.target.closest('[data-ltx]'); if (!b) return;
      const x = all[+b.dataset.ltx]; if (!x) return; const T = o.store(), i = T[key].indexOf(x); if (i < 0) return; T[key].splice(i, 1); if (!T[key].length) delete T[key]; count(T, x, -1); o.save(); o.redraw();
      o.toast(`Deleted ${(o.solves ? x[1] : x[0]).toFixed(o.solves ? 2 : 1)}s`, () => { const U = o.store(), a = U[key] = U[key] || []; a.splice(Math.min(i, a.length), 0, x); count(U, x, 1); o.save(); o.redraw(); }); };
    // a deleted round leaves the right and wrong counts too
    function count(S, x, d){ if (o.solves) return; for (const c of [S, o.kindOf && o.kindOf(S, x)]) if (c){ c.n = Math.max(0, (c.n || 0) + d); if (x[1]) c.c = Math.max(0, (c.c || 0) + d); } } }
  const add = (S, sec, ok, id, kind) => { S.rounds = (S.rounds || []).concat([[+sec.toFixed(2), ok ? 1 : 0, id, Math.round(Date.now()/1000), kind]]).slice(-LOOK_MAX); };
  return {draw, add}; })();
