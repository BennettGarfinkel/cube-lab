// ZBLL only shows when it's turned on in Settings
const ALL_CASES = CASES.slice(), ALL_GROUPS = GROUPS.slice();
const zbOn = () => !!D.prefs.zbll;
const zsOn = () => !isRoux() && !isZZ() && !!D.prefs.zbls;   // CFOP only: in ZZ the edges are oriented from the start
const afOn = () => !!D.prefs.af2l;
const isF2Lg = c => c.g==='F2L' || c.g==='Adv F2L' || c.g==='WV' || c.g==='SV' || c.g==='ZBLS' || c.g==='ZZ F2L' || isLS(c.g);   // shown like F2L: cross on the bottom, two-side view
// Method (Settings): CFOP shows PLL, OLL, F2L, 2-look (and ZBLL and Advanced F2L when they're on); Roux shows its own sets, with its own 2-look. Progress on both is kept.
// ZZ shows ZZ F2L, COLL and the edges-only PLLs (EPLL: the very same cases as in PLL, so nothing has to be learned twice), and ZBLL when it's on.
const ROUX_G = ['CMLL','LSE',C2];
const eolrOn = () => isRoux() && !!D.prefs.eolr;
const isRoux = () => D.prefs.method==='roux', isZZ = () => D.prefs.method==='zz', method = () => isRoux() ? 'roux' : isZZ() ? 'zz' : 'cfop';
const ZZ_G = ['ZZ F2L','COLL','PLL','ZBLL','WV','SV',...LS_G], xOn = k => isZZ() && !!D.prefs[k];
// 2GLL (part of ZZ-D): in each ZBLL set, the group whose corners are already in order
const TWO_G = {'ZBLL T':3,'ZBLL U':1,'ZBLL L':5,'ZBLL H':3,'ZBLL Pi':3,'ZBLL S':5,'ZBLL AS':5}, twoG = () => xOn('zzD') && !zbOn();
const zzOn = g => ZZ_G.includes(g) && (g==='ZBLL' ? zbOn() || twoG() : g==='WV' ? !!D.prefs.wv : g==='SV' ? !!D.prefs.sv : g==='OCLS' ? xOn('zzC') : g==='CPLS' ? xOn('zzD') : g==='TSLE' || g==='TTLL' ? xOn('zzCT') : true);
const epllOnly = () => isZZ() && !D.prefs.wv && !D.prefs.sv && !xOn('zzC') && !xOn('zzCT');   // the rest of PLL shows once one of your sets can lead to it
const groupOn = g => isRoux() ? ROUX_G.includes(g) : isZZ() ? zzOn(g) : !ROUX_G.includes(g) && g!=='ZZ F2L' && !isLS(g) && (g!=='ZBLL' || zbOn()) && (g!=='Adv F2L' || afOn()) && (g!=='COLL' || !!D.prefs.coll) && (g!=='WV' || !!D.prefs.wv) && (g!=='SV' || !!D.prefs.sv) && (g!=='ZBLS' || zsOn());
const isBig = g => g==='ZBLL' || g==='OCLS' || g==='ZBLS';   // hundreds of cases: left out of All in Cards, and drills stick to the ones you've started
const caseOn = c => groupOn(c.g) && (c.g!=='PLL' || !epllOnly() || c.set==='Edges only') && (c.g!=='ZBLL' || !twoG() || c.sub===TWO_G[c.set]);
const gLab = g => g==='PLL' && epllOnly() ? 'EPLL' : g==='ZBLL' && twoG() ? '2GLL' : g===C2 ? '2-look' : g;   // what a group is called on screen
function applyZB(){ GSETS.PLL = epllOnly() ? ['Edges only'] : PLL_SETS;
  CASES.length = 0; ALL_CASES.forEach(c=>{ if (caseOn(c)) CASES.push(c); });
  GROUPS.length = 0; (isZZ() ? ZZ_G : ALL_GROUPS).forEach(g=>{ if (groupOn(g)) GROUPS.push(g); });
  if (D.daily && Array.isArray(D.daily.ids)) D.daily.ids = D.daily.ids.filter(id=>!BYID[id] || caseOn(BYID[id])); }
// which group Learn and Cards open on is remembered for each method
const mKey = k => isRoux() ? k+'R' : isZZ() ? k+'Z' : k;
