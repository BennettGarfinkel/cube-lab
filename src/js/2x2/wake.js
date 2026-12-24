// ---------- undo toast ----------
// ---------- keep the screen on while practicing (if the browser allows it here) ----------
const Wake = (() => { let lock = null, want = false;
  async function get(){ if (!want || lock || document.visibilityState!=='visible' || !navigator.wakeLock) return;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', ()=>{ lock = null; }); } catch(e){ lock = null; } }
  function set(on){ want = on; if (on) get(); else if (lock){ lock.release().catch(()=>{}); lock = null; } }
  document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='visible') get(); });
  document.addEventListener('pointerdown', ()=>{ if (want && !lock) get(); }, {passive:true});
  return { set, get active(){ return !!lock; } };
})();
