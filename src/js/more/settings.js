// ---- settings: the practice and appearance settings are shared with the 2x2 and 3x3 ----
const shareSet = k => { (D.prefs.sharedT = D.prefs.sharedT || {})[k] = Date.now(); save(); CubeLab.syncShared(); };
