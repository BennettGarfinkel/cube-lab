// Did you mean: when a typed alg doesn't solve its case, try the small typos (one move's direction, one wrong move,
// two moves swapped, one missing or extra move, or two directions wrong) and offer the closest ones that do solve it.
const AlgFix = (() => {
  const AMT = ['', "'", '2'];
  const split = t => { const m = t.match(/^(.*?)(2'|2|'|)$/); return [m[1], m[2]]; };
  function find(alg, solves, faces, ms){ let t; try { t = AlgParts.toks(alg); } catch(e){ return []; } const n = t.length, out = [], seen = new Set([t.join(' ')]), stop = performance.now() + (ms||700);
    const ok = (c, ch, what) => { if (out.length >= 3 || performance.now() > stop) return; const k = c.join(' ');
      if (seen.has(k)) return; seen.add(k); for (let i=1;i<c.length;i++) if (split(c[i])[0] === split(c[i-1])[0]) return;  // no doubled turns (R R')
      if (solves(k)) out.push({alg:k, ch, what}); };
    const pass = fn => { if (!out.length) fn(); };
    // 1: one move turned the wrong way (or 2 instead of 1)
    pass(()=>{ for (let i=0;i<n;i++){ const [f,a] = split(t[i]); for (const b of AMT) if (b !== a) ok([...t.slice(0,i), f+b, ...t.slice(i+1)], [i], `${t[i]} → ${f+b}`); } });
    // 2: one wrong move, two swapped, one extra
    pass(()=>{ for (let i=0;i<n;i++){ const [f0] = split(t[i]); for (const f of faces) if (f !== f0) for (const b of AMT) ok([...t.slice(0,i), f+b, ...t.slice(i+1)], [i], `${t[i]} → ${f+b}`); }
      for (let i=0;i<n-1;i++) ok([...t.slice(0,i), t[i+1], t[i], ...t.slice(i+2)], [i, i+1], `${t[i]} ${t[i+1]} swapped`);
      for (let i=0;i<n;i++) ok([...t.slice(0,i), ...t.slice(i+1)], [], `${t[i]} removed`); });
    // 3: one missing move
    pass(()=>{ for (let i=0;i<=n;i++) for (const f of faces) for (const b of AMT) ok([...t.slice(0,i), f+b, ...t.slice(i)], [i], `${f+b} added`); });
    // 4: two moves turned the wrong way
    pass(()=>{ for (let i=0;i<n;i++) for (let j=i+1;j<n;j++){ const [fi,ai] = split(t[i]), [fj,aj] = split(t[j]);
      for (const bi of AMT) if (bi !== ai) for (const bj of AMT) if (bj !== aj){ const c = t.slice(); c[i] = fi+bi; c[j] = fj+bj; ok(c, [i, j], `${t[i]} → ${fi+bi}, ${t[j]} → ${fj+bj}`); } } });
    return out; }
  const show = (f, i) => `<div class="fixopt${i?' alt':''}"><code>${f.alg.split(' ').map((m,j)=>f.ch.includes(j) ? `<mark>${esc(m)}</mark>` : esc(m)).join(' ')}</code><span class="stats">${esc(f.what)}</span><button type="button" class="btn alt sm" data-apfix="${esc(f.alg)}">Use it</button></div>`;
  const html = fixes => fixes.length ? `<div class="apfix"><span class="apl">Did you mean</span>${fixes.map(show).join('')}</div>` : '';
  // Use it: put the fix in the box and save it
  document.addEventListener('click', e => { const b = e.target.closest('[data-apfix]'); if (!b) return; const r = b.closest('.srow'), inp = r && r.querySelector('input.mono'), sv = r && r.querySelector('[data-act="savealg"],[data-lsave]');
    if (!inp || !sv) return; inp.value = b.dataset.apfix; sv.click(); });
  // algs saved before their first top turn was matched to the picture: your own, your others, and the times kept for each alg.
  // fit(case id, alg) gives the alg as it's written now. Two that end up the same share their times
  function saved(o, fit){ const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), f = (id, a) => typeof a === 'string' ? fit(id, a) : a;
    if (obj(o.custom)) for (const id of Object.keys(o.custom)) o.custom[id] = f(id, o.custom[id]);
    for (const k of ['also', 'own']) if (obj(o[k])) for (const id of Object.keys(o[k])) if (Array.isArray(o[k][id])) o[k][id] = [...new Set(o[k][id].map(a => f(id, a)))];
    if (obj(o.algt)) for (const id of Object.keys(o.algt)){ const m = o.algt[id]; if (!obj(m)) continue; for (const a of Object.keys(m)){ const b = f(id, a); if (b === a) continue; m[b] = [...(m[a] || []), ...(m[b] || [])]; delete m[a]; } }
    if (Array.isArray(o.recent)) for (const r of o.recent) if (r && r.ak) r.ak = f(r.id, r.ak); }
  // what to say after saving an alg
  // phones type curly quotes for ', and pasted algs can have odd spaces
  const tidy = v => v.replace(/[’‘`´′]/g, "'").replace(/\s+/g, ' ').trim();
  const said = (word, typed, kept) => `${word}. It solves this case.${kept === typed ? '' : ' Its first U turn was changed so it works from the picture.'}`;
  return { find, html, saved, said, tidy };
})();
