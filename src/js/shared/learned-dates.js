// When each case was first marked Learned and Mastered: lrn[id] = [learned ms, mastered ms or 0, 1 if estimated].
// Cases already known before this was added get the time their status last changed (estimated).
function trackLearned(D, init){ const now = Date.now();
  if (!D.lrn || typeof D.lrn!=='object' || Array.isArray(D.lrn)) D.lrn = {};
  const L = D.lrn, st = D.status || {}, known = x => x==='learned' || x==='mastered'; let newM = false;
  for (const id of Object.keys(L)){ const r = L[id]; if (!Array.isArray(r) || typeof r[0]!=='number' || !known(st[id])) { delete L[id]; continue; } if (st[id]!=='mastered') r[1] = 0; }
  for (const [id, x] of Object.entries(st)){ if (!known(x)) continue; let r = L[id];
    if (!r){ const t = init && D.stamp && D.stamp['status:' + id] > 0 ? D.stamp['status:' + id] : null; r = L[id] = t ? [t, 0, 1] : [now, 0]; }
    if (x==='mastered' && !r[1]){ r[1] = r[2] ? r[0] : now; if (!init && !r[2]) newM = true; } }
  if (newM) setTimeout(()=>celebrate(null, true), 30); }
