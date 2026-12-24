// Linked statuses: a few cases are the very same case in two places (3x3 OCLL = 2-look corners = 2x2 Ortega OLL;
// the U, H and Z perms = 2-look edges). Each puzzle tells the other when one of its linked cases changes.
// hush(f) runs f without telling the other puzzle: resetting one puzzle mustn't change the other
const StatusLink = (() => { const h = {}; let quiet = false; return { on: (pz, f) => { h[pz] = f; }, hush: f => { quiet = true; try { f(); } finally { quiet = false; } },
  send: (pz, id, st, keepHigher, from) => { if (quiet) return; try { if (h[pz]) h[pz](id, st, keepHigher, from); } catch(e){} } }; })();
// on opening, linked cases are matched up by the further-along status. A status from before this puzzle was reset doesn't count, or the reset would undo itself
const preReset = (D, keepHigher, from) => !!keepHigher && D.prefs.resetAt > 0 && !((from && from.t) > D.prefs.resetAt);
