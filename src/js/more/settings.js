// ---- settings: the practice and appearance settings are shared with the 2x2 and 3x3 ----
// how a scramble looks on each puzzle, for the box where you paste one
const PASTE_EX = {'333oh':"R U2 F' R2 U' F R' U2 B L2", '444':"R Uw2 F' Rw2 U' Fw R' U2", '555':"R Uw2 Bw' Rw2 U' Dw R' U2", '666':"R 3Uw2 F' 3Rw2 U' Fw R' U2", '777':"R 3Uw2 Bw' 3Rw2 U' 3Dw R' U2", pyram:"R U' L B' R L' u l' b", skewb:"R U' L B' R' L U B'", minx:"R++ D-- R-- D++ R++ D++ U'", sq1:'(1,0) / (3,-3) / (0,3) /', fto:"R U' BL F' D BR' L B"};
const shareSet = k => { (D.prefs.sharedT = D.prefs.sharedT || {})[k] = Date.now(); save(); CubeLab.syncShared(); };
