// ---- linked statuses: some cases are the very same case in two places, so their statuses move together ----
const ST_RANK = {new:0, learning:1, learned:2, mastered:3};
// from: the learned date (and status time) of the case it's copied from, so a twin keeps the same learned date
const setSt = (id, st, from) => { if (!st || st==='new') delete D.status[id]; else D.status[id] = st;
  if (from && Array.isArray(from.lrn)){ (D.lrn = D.lrn || {})[id] = from.lrn.slice(); if (from.t && D.stamp) D.stamp['status:'+id] = from.t; } };
const stFrom = id => ({lrn: D.lrn && D.lrn[id], t: D.stamp && D.stamp['status:'+id]});
