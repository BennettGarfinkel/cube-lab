// ---------- full solves: one timer, stats and sessions for both puzzles; each puzzle hands in what differs ----------
// A short burst of cube-sticker confetti for PBs and mastered cases. Skipped when Animations is off or reduced motion is on.
// Light haptic taps: navigator.vibrate on Android; on iPhone (iOS 18+) toggling a hidden switch control gives a system tap.
const haptic = (() => { let lab = null;
  return kind => { try {
    if (navigator.vibrate) { navigator.vibrate(kind === 'big' ? [18, 60, 28] : kind === 'ready' ? 8 : 14); return; }
    if (!/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
    if (!lab) { lab = document.createElement('label'); lab.setAttribute('aria-hidden', 'true'); lab.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
      const inp = document.createElement('input'); inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.tabIndex = -1; lab.appendChild(inp); document.body.appendChild(lab); }
    lab.click(); if (kind === 'big') setTimeout(() => lab.click(), 90);
  } catch (e) {} }; })();
function celebrate(from, big){
  haptic(big ? 'big' : 'pb');
  try {
    if (document.body.classList.contains('noanim') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let cv = document.getElementById('celebrate'); if (cv) cv.remove();
    cv = document.createElement('canvas'); cv.id = 'celebrate'; document.body.appendChild(cv);
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; cv.width = W*dpr; cv.height = H*dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const css = getComputedStyle(document.documentElement), cols = ['--s-U','--s-F','--s-R','--s-B','--s-L','--accent'].map(v=>css.getPropertyValue(v).trim() || '#F2C21B');
    const r = from && from.getBoundingClientRect ? from.getBoundingClientRect() : {left:W/2-1, top:H*0.35, width:2, height:2};
    const ox = r.left + r.width/2, oy = r.top + Math.min(r.height/2, 120), N = big ? 90 : 56;
    const ps = Array.from({length:N}, () => { const a = -Math.PI/2 + (Math.random()-.5)*Math.PI*1.25, v = 6 + Math.random()*(big ? 9 : 7);
      return {x:ox, y:oy, vx:Math.cos(a)*v, vy:Math.sin(a)*v, s:5 + Math.random()*6, rot:Math.random()*6.3, vr:(Math.random()-.5)*.35, c:cols[Math.random()*cols.length|0]}; });
    const t0 = performance.now(), DUR = 1500;
    const tick = now => { const k = (now - t0)/DUR; g.clearRect(0, 0, W, H);
      for (const p of ps){ p.vy += .32; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        g.save(); g.globalAlpha = Math.max(0, 1 - Math.max(0, k - .55)/.45); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.c;
        const h = p.s/2; g.beginPath(); if (g.roundRect) g.roundRect(-h, -h, p.s, p.s, 1.5); else g.rect(-h, -h, p.s, p.s); g.fill(); g.restore(); }
      if (k < 1) requestAnimationFrame(tick); else cv.remove(); };
    requestAnimationFrame(tick);
  } catch (e) {}
}
