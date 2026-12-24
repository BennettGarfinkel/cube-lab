// Long notes on Learn cards: mark the ones cut off at 3 lines so a tap can open them
(() => {
  let queued = false;
  const mark = () => { queued = false;
    document.querySelectorAll('.case .notebox').forEach(n => {
      if (n.classList.contains('open') || n.offsetParent === null) return;
      const t = n.querySelector('.ntext'); if (!t) return;
      const cut = t.scrollHeight > t.clientHeight + 1;
      n.classList.toggle('clamp', cut);
      if (cut) { n.setAttribute('role', 'button'); n.tabIndex = 0; n.setAttribute('aria-expanded', 'false'); }
      else { n.removeAttribute('role'); n.removeAttribute('tabindex'); n.removeAttribute('aria-expanded'); }
    }); };
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(mark); } };
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  addEventListener('resize', soon); soon();
  const flip = n => { const o = n.classList.toggle('open'); n.setAttribute('aria-expanded', String(o)); if (!o) soon(); };
  document.addEventListener('click', e => { const n = e.target.closest('.case .notebox.clamp'); if (n && !getSelection().toString()) flip(n); });
  document.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return;
    const n = e.target.closest && e.target.closest('.case .notebox.clamp'); if (n) { e.preventDefault(); flip(n); } });
})();
