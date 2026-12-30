// linked statuses: a 2-look case and its full twin (or twins: Roux has its own 2-look) move together, and the OCLL ones also update the 2x2's Ortega OLL
const LINK2 = {'OLL-27':'ORT-OLL-1','OLL-26':'ORT-OLL-2','OLL-21':'ORT-OLL-3','OLL-22':'ORT-OLL-4','OLL-23':'ORT-OLL-5','OLL-24':'ORT-OLL-6','OLL-25':'ORT-OLL-7'};   // the 2x2 case each is linked to
{ const PAIRS = Object.entries(CANON), TO2 = LINK2;
  const ids = [...new Set([...PAIRS.flat(), ...Object.keys(TO2)])]; let snap = {};
  const rootOf = id => CANON[id] || id, twinsOf = id => ids.filter(x=>x!==id && rootOf(x)===rootOf(id));
  // on opening, and after a restore or merge: if they disagree, the further-along status wins. (A backup from before a linked case was added doesn't have it, and that mustn't clear the others)
  let fixed = false; const even = () => { for (const [a, b] of [...PAIRS, ...PAIRS]){ const [src, dst] = ST_RANK[status(a)] >= ST_RANK[status(b)] ? [a, b] : [b, a]; if (status(dst)!==status(src)){ fixed = true; setSt(dst, status(src), stFrom(src)); } } }; even(); onRestore = even;
  for (const id of ids) snap[id] = status(id);
  if (fixed) setTimeout(save, 0);
  onSave = () => { for (const id of ids){ const st = status(id); if (st === snap[id]) continue; snap[id] = st;
      for (const t of twinsOf(id)){ setSt(t, st); snap[t] = st; }
      const o = TO2[id] || TO2[CANON[id]]; if (o) StatusLink.send('2', o, st); } };
  StatusLink.on('3', (id, st, keepHigher, from) => { if (!ids.includes(id) || preReset(D, keepHigher, from) || status(id)===st || (keepHigher && ST_RANK[status(id)] >= ST_RANK[st])) return;
    setSt(id, st, from); snap[id] = st; for (const t of twinsOf(id)){ setSt(t, st, from); snap[t] = st; } save(); try { if (!$('#v-learn').hidden) renderLearn(); renderProgress(); } catch(e){} });
  setTimeout(()=>{ for (const id of Object.keys(TO2)) if (status(id)!=='new') StatusLink.send('2', TO2[id], status(id), true, stFrom(id)); }, 0); }
