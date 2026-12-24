// back to top: fades in once you've scrolled about a screen down, on any page
(() => {
  const b = document.getElementById('toTop'); let on = false, tick = false;
  const upd = () => { tick = false; const want = scrollY > innerHeight * 0.9;
    if (want !== on){ on = want; b.classList.toggle('on', on); b.tabIndex = on ? 0 : -1; } };
  addEventListener('scroll', () => { if (!tick){ tick = true; requestAnimationFrame(upd); } }, {passive:true});
  addEventListener('resize', upd, {passive:true});
  b.addEventListener('click', () => { const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('noanim');
    scrollTo({top:0, behavior: still ? 'auto' : 'smooth'}); b.blur(); });
})();
