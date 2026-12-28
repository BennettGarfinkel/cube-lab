// Runs the app's scripts, in order. They're kept as text (type="app") until here, so the phone can draw first.
// With the opening animation up: wait until it's really on screen, then run them one at a time with room to draw in between,
// so it starts right away and stays smooth. Without it, they all run right now, before the page's load event.
(() => { const list = [...document.querySelectorAll('script[type="app"]')], run = s => { const n = document.createElement('script'); n.textContent = s.textContent; s.replaceWith(n); };
  if (!document.getElementById('splash')){ list.forEach(run); return; }
  let going = false; const next = () => { const s = list.shift(); if (!s) return; run(s); setTimeout(next, 0); };
  const go = () => { if (going) return; going = true; window.splashAt = performance.now(); setTimeout(next, 0); };
  requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 400);   // no frames come while the app is in the background
})();
