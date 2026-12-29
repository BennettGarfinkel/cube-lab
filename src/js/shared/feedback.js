// Learn next's animations: the button you tapped says it's done, its row leaves, and rows that weren't there before come in
const NextFx = (() => { const still = () => document.body.classList.contains('noanim') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const idOf = r => { const b = r.querySelector('[data-nxstart],[data-nxdrill]'); return b ? b.dataset.nxstart || b.dataset.nxdrill : ''; }, ids = box => new Set([...box.querySelectorAll('.nxrow')].map(idOf));
  return { ids,
    // the check stays up a moment even with animations off, so it can be read
    done(btn, text, then){ btn.closest('.nextup').querySelectorAll('button').forEach(b=>{ b.disabled = true; }); btn.textContent = text; btn.classList.add('nxdone'); setTimeout(then, 550); },
    out(btn, then){ if (still()){ then(); return; } const r = btn.closest('.nxrow'), l = r.previousElementSibling; btn.closest('.nextup').querySelectorAll('button').forEach(b=>{ b.disabled = true; });
      r.classList.add('nxout'); if (l && l.classList.contains('nxrv')) l.classList.add('nxout'); setTimeout(then, 230); },
    enter(box, before){ if (!still()) for (const r of box.querySelectorAll('.nxrow')) if (!before.has(idOf(r))) r.classList.add('nxin'); } }; })();
// one toast at a time, with an optional Undo
const Toast = (() => { let el = null, t = 0, undoFn = null, goFn = null;
  // go: an optional [label, function] for a next step, beside Undo
  function show(msg, undo, ms, go){ if (!el){ el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role','status'); el.innerHTML = '<span></span><button type="button">Undo</button><button type="button" class="tgo"></button>'; document.body.appendChild(el);
      el.querySelector('.tgo').addEventListener('click', ()=>{ const f = goFn; hide(); if (f) f(); });
      el.querySelector('button').addEventListener('click', ()=>{ const f = undoFn; hide(); if (f) f(); }); }
    el.querySelector('span').textContent = msg; undoFn = undo || null; el.querySelector('button').hidden = !undo; goFn = go ? go[1] : null; const g = el.querySelector('.tgo'); g.hidden = !go; g.textContent = go ? go[0] : ''; el.classList.toggle('two', !!go); el.classList.remove('closing'); el.hidden = false; clearTimeout(t); t = setTimeout(hide, ms || 6000); }
  function hide(){ if (el && !el.hidden){ el.hidden = true; CubeLab.leave(el); } undoFn = goFn = null; clearTimeout(t); }
  return { show, hide };
})();
// A tap anywhere on a case's card opens it in 3D, like a tap on its picture. The buttons and links on it still do their own thing, and so does selecting its text
document.addEventListener('click', e => { const card = e.target.closest && e.target.closest('.case'); if (!card || e.target.closest('button,a,input,textarea,label,summary') || String(getSelection())) return;
  const b = card.querySelector('.dbtn'); if (b) b.click(); });
