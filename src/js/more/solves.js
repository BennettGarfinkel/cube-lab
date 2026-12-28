// ---- solves ----
// a full session carries on in a new one of the same type, so no solve is thrown away
function rollOver(s){ const e = evData(D.ev), base = s.name.replace(/ \(\d+\)$/, '').slice(0, 34); let k = 2; while (e.sessions.some(z=>z.name===`${base} (${k})`)) k++;
  const n = {id:'s'+Date.now(), name:`${base} (${k})`, solves:[]}; if (s.comp) n.comp = true; if (s.rl) n.rl = s.rl.slice(); e.sessions.push(n); e.cur = n.id; open = null;
  Toast.show(`${s.name} is full (${SESS_CAP.toLocaleString()} solves), so this one started ${n.name}. Nothing was deleted.`); return n; }
function add(ms, p, mm){ cancelAnimationFrame(inspRaf); const before = stats().map(([k])=>eventBest(k)), s0 = cur(), s = s0.solves.length >= SESS_CAP ? rollOver(s0) : s0;
  s.solves.push([ms, p, Math.round(Date.now()/1000), scr||'', ...(mm ? [mm] : [])]);
  const k = dayKey(Date.now()); D.act[k] = (D.act[k]||0) + 1;
  const after = stats().map(([k])=>eventBest(k)), msgs = [];
  stats().forEach(([,l], i) => { if (before[i]!==null && after[i]!==null && after[i] < before[i]) msgs.push(l==='Single' ? 'single' : l); });
  pbNote = msgs.length ? 'New best ' + msgs.join(', ') + '!' : '';
  $('#mTime').textContent = p===2 ? 'DNF' : fmt(ms + (p===1?2000:0));
  if (state!=='stopped') setS('idle');
  save(); render(true); newScramble();
  if (msgs.length){ celebrate($('#mLast .big'), msgs.length > 1); if (CubeLab.animOn()){ const t = $('#mTime'); t.classList.remove('pb'); void t.offsetWidth; t.classList.add('pb'); setTimeout(() => t.classList.remove('pb'), 1700); } } }
function setPenAt(i, p){ const so = cur().solves, x = so[i]; if (!x) return; if (p!==2 && !(x[0] > 0)){ Toast.show("This DNF was saved without a time, so it can't count. Delete it and add the time instead."); return; }
  x[1] = p; pbNote = ''; save(); render(i===so.length-1 && !$('#mLast').hidden); }
function del(i){ const s = cur(), ev = D.ev, x = s.solves[i]; if (!x) return; s.solves.splice(i,1); pbNote = ''; open = null; save(); render(i===s.solves.length);
  Toast.show(`Deleted solve ${i+1} · ${showSolve(x)}`, ()=>{ const s2 = evData(ev).sessions.find(z=>z.id===s.id); if (!s2) return; s2.solves.splice(Math.min(i, s2.solves.length), 0, x); save(); render(false); }); }

