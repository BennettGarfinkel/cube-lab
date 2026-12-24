let raw0 = null; try { const r = raw0 = localStorage.getItem(K); if (r){ try { Object.assign(D, JSON.parse(r)); } catch(e){ try { localStorage.setItem(K+'-unreadable', r); } catch(e2){} } } } catch(e){}
sanitize(D); trackLearned(D, true);
applyZB();
