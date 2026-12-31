// the line beside a step drill's times, newest first: best, ao5 and ao12 (each once there are enough)
const drillAo = (v, k) => v.length < k ? null : v.slice(0, k).sort((x,y)=>x-y).slice(1, k-1).reduce((p,q)=>p+q,0)/(k-2);
const drillSum = (v, fmt = x => fmtTime(x*1000)) => !v.length ? '' : [`Best ${fmt(Math.min(...v))}`, ...[5, 12].filter(k=>v.length >= k).map(k=>`ao${k} ${fmt(drillAo(v, k))}`)].join(' · ');
// ---------- drill catalog (Cross, F2L, First side): your times for the current drill, every drill's stats, replay and delete ----------
// Records in D.prac[key] are [seconds, unix time] and, since Nov 2026, also [.., scramble, shortest solution, color, turn first].
const drillStats = v => ({n:v.length, best:Math.min(...v), ao5:drillAo(v, 5), ao12:drillAo(v, 12), mean:v.reduce((p,q)=>p+q,0)/v.length, last:v[0]});
// every drill of one puzzle in a table. rows: [name, times newest first, is it the open one]
const drillTable = (rows, esc, fmt = x => fmtTime(x*1000)) => { const f = v => v===null ? '<span class="mut">–</span>' : fmt(v);
  return !rows.length ? '<tbody><tr><td class="mut" style="font-family:var(--f-body);text-align:left">No drill times yet.</td></tr></tbody>'
    : '<thead><tr><th>Drill</th><th>Solves</th><th>Best</th><th>ao5</th><th>ao12</th><th>Mean</th><th>Last</th></tr></thead><tbody>' + rows.map(([name, v, cur])=>{ const st = drillStats(v);
      return `<tr${cur ? ' class="cur"' : ''}><td>${esc(name)}</td><td>${st.n}</td><td>${f(st.best)}</td><td>${f(st.ao5)}</td><td>${f(st.ao12)}</td><td>${f(st.mean)}</td><td>${f(st.last)}</td></tr>`; }).join('') + '</tbody>'; };
// ---- keyboard shortcuts on every timer ----
// Letting go of the key (or finger) that stopped the clock normally ends 'stopped'. If that's still down, or was never seen coming up, a shortcut
// counts anyway, once the solve has been over for a moment. Before that it's a hand slapping the keyboard to stop, which must not delete the solve
const SLAP = 300, afterStop = at => performance.now() - at > SLAP;
// a dropdown keeps the focus after you pick from it, and has no use for Backspace itself
const isDel = e => e.key==='Backspace' || e.key==='Delete', keyFree = e => !e.target.matches('input:not([type=checkbox]), select, textarea') || (isDel(e) && e.target.matches('select'));
// tapping a timer lets go of the dropdown, so the keys belong to the timer again
document.addEventListener('pointerdown', e => { const a = document.activeElement; if (a && a.matches('select') && e.target.closest && e.target.closest('.timer')) a.blur(); }, true);
const moreRows = (n, all, attr, max = 200) => n <= 12 ? '' : all ? `<button class="linkbtn sall" ${attr}="0">Show fewer</button>` : `<button class="linkbtn sall" ${attr}="1">Show all ${Math.min(n, max)}</button>`;
function makePracCat(X){ const {$, D, save, esc} = X; let all = false, open = -1;
  const recs = () => D.prac[X.key()] || [];
  const day = ts => ts ? new Date(ts*1000).toLocaleDateString(undefined, {month:'short', day:'numeric'}) : '';
  function render(){ const box = $('#pracCat'); if (!box || box.hidden) return; const key = X.key(), a = recs();
    $('#pcTitle').textContent = X.name(key) || 'This drill';
    if (!a.length){ $('#pcSum').textContent = ''; $('#pcList').innerHTML = '<p class="rec">No times for this drill yet. Each solve you time shows here.</p>'; }
    else { $('#pcSum').textContent = drillSum(a.map(x=>x[0]).reverse(), X.fmt);
      const lim = all ? 200 : 12, rows = []; let best = Infinity; const pbAt = new Set(); a.forEach((r,i)=>{ if (r[0] < best){ best = r[0]; if (i) pbAt.add(i); } });
      for (let i = a.length-1; i >= Math.max(0, a.length-lim); i--){ const r = a[i], isOpen = open===i;
        rows.push(`<div class="pcrow" data-pci="${i}" role="button" tabindex="0" aria-expanded="${isOpen}"><span><span class="num">${i+1}.</span> <span class="mono">${X.fmt(r[0])}</span>${pbAt.has(i)?' <span class="pctag" title="A new best when you timed it">PB</span>':''}</span><span class="stats">${day(r[1])}</span></div>`);
        if (isOpen) rows.push(`<section class="sdet pcdet">${typeof r[2]==='string' && r[2] ? `<p class="stats rscr">Scramble: <span class="mono">${esc(r[2])}</span></p>${X.solLine(r, key)}
          <div class="row" style="gap:14px;flex-wrap:wrap"><button class="linkbtn" data-pcagain="${i}">Do it again</button>${X.canView(key) ? `<button class="linkbtn" data-pcview="${i}">${X.viewLabel(key)}</button>` : ''}<button class="linkbtn ghost" data-pcdel="${i}">Delete</button></div>`
          : `<p class="rec">This one was timed before Cube Lab saved scrambles, so there's nothing to replay.</p><div class="row"><button class="linkbtn ghost" data-pcdel="${i}">Delete</button></div>`}</section>`); }
      rows.push(moreRows(a.length, all, 'data-pcall'));
      $('#pcList').innerHTML = rows.join(''); }
    // every drill of this puzzle, in a table that only draws when opened
    if ($('#pcAll').open) renderTable(); else { const nd = Object.keys(D.prac).filter(k=>X.name(k) && D.prac[k].length).length; $('#pcAllSum').textContent = nd + ' drill' + (nd===1?'':'s'); } }
  function renderTable(){ const key = X.key(), keys = Object.keys(D.prac).filter(k=>X.name(k) && D.prac[k].length).sort((p,q)=>X.name(p).localeCompare(X.name(q), undefined, {numeric:true}));
    $('#pcAllSum').textContent = keys.length + ' drill' + (keys.length===1?'':'s');
    $('#pcTable').innerHTML = drillTable(keys.map(k=>[X.name(k), D.prac[k].map(x=>x[0]).reverse(), k===key]), esc, X.fmt); }
  $('#pcAll').addEventListener('toggle', ()=>{ if ($('#pcAll').open) renderTable(); });
  const act = e => { const t = e.target;
    const sa = t.closest('[data-pcall]'); if (sa){ all = sa.dataset.pcall==='1'; render(); return; }
    const ag = t.closest('[data-pcagain]'); if (ag){ const r = recs()[+ag.dataset.pcagain]; if (r){ X.again(r); X.toast('Scramble loaded. Time it again.'); $('#tScr').closest('.scrbox').scrollIntoView({behavior:'smooth', block:'center'}); } return; }
    const vw = t.closest('[data-pcview]'); if (vw){ const r = recs()[+vw.dataset.pcview]; if (r) X.view(r, X.key(), vw); return; }
    const dl = t.closest('[data-pcdel]'); if (dl){ drop(+dl.dataset.pcdel); return; }
    const row = t.closest('[data-pci]'); if (row){ const i = +row.dataset.pci; open = open===i ? -1 : i; render(); } };
  function drop(i){ const key = X.key(), a = D.prac[key]; if (!a || !a[i]) return; const [r] = a.splice(i, 1); if (!a.length) delete D.prac[key]; open = -1; save(); X.changed(r); render();
      X.undo(`Deleted ${X.fmt(r[0])}`, ()=>{ const b = D.prac[key] || (D.prac[key] = []); b.splice(Math.min(i, b.length), 0, r); save(); X.changed(); render(); }); }
  $('#pcList').addEventListener('click', act);
  $('#pcList').addEventListener('keydown', e=>{ if ((e.key==='Enter' || e.key===' ') && e.target.matches('[data-pci]')){ e.preventDefault(); act(e); } });
  return { render, dropLast:() => drop(recs().length - 1), reset(){ open = -1; all = false; } }; }
