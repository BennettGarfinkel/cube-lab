// More: scrambles and a timer for the other WCA events and FTO. Each event keeps its own sessions.
// Nothing here is built until More is opened; each puzzle's model is built the first time it's needed.
const $ = s => document.querySelector(s);
const E = MoreEngine, Dr = MoreDraw;
const EVENTS = [
  ['333oh','3x3 OH','333oh', () => E.cube(3)], ['444','4x4','444wca', () => E.cube(4)], ['555','5x5','555wca', () => E.cube(5)], ['666','6x6','666wca', () => E.cube(6)], ['777','7x7','777wca', () => E.cube(7)],
  ['pyram','Pyraminx','pyrso', () => E.pyraminx()], ['skewb','Skewb','skbso', () => E.skewb()], ['minx','Megaminx','mgmp', () => E.megaminx()],
  ['sq1','Square-1','sqrs', null], ['clock','Clock','clkwca', null], ['fto','FTO','fto', () => E.fto()],
  // blindfolded: shown once Blindfolded events is on in Settings
  ['333bf','3x3 Blind','333ni', () => E.cube(3, true)], ['444bf','4x4 Blind','444bld', () => E.cube(4, true)],
  // relays: several puzzles, one time. Each has its own sessions and stats
  ['rminic','Mini Guildford','input',null], ['rminif','Mini Guildford, no Clock','input',null], ['rfull','Guildford','input',null], ['rfulln','Guildford, no Clock','input',null], ['r24','2x2 to 4x4','r234w',null], ['r25','2x2 to 5x5','r2345w',null], ['r27','2x2 to 7x7','r234567w',null], ['rmini','Mini Guildford, no FTO','rmngf',null], ['rminin','Mini Guildford, no FTO or Clock','input',null], ['rmine','Build your own','input',null]];
// the steps a solve is split into, for each puzzle that has them
// big cubes: with Yau on in Settings, splits have five steps. A solve keeps the steps it was timed with, so its number of splits says which
const BIGS = ['444','555','666','777'], YSTEPS = ['First two centers','Cross edges','Last four centers','Remaining edges','3x3'];
const yauOn = (ev = D.ev) => BIGS.includes(ev) && D.prefs.bigM === 'yau', stepsNow = (ev = D.ev) => yauOn(ev) ? YSTEPS : STEPS[ev] || [];
const STEPS = {'333oh':['Cross','F2L','OLL','PLL'], '444':['Centers','Edges','3x3'], '555':['Centers','Edges','3x3'], '666':['Centers','Edges','3x3'], '777':['Centers','Edges','3x3'], pyram:['V','Last 4 edges'], skewb:['First layer','The rest'], minx:['First two layers','Sides','Last layer'], sq1:['Cubeshape','Both layers','Order'], fto:['First center','First triples','Last triples'], clock:['Front','Back']};
// rmini and rminin are Mini Guildford from before FTO became an official event. They stay so the times in them do too
const MINI = ['222','333','444','555','333oh','pyram','minx','skewb','sq1'], FULL = ['222','333','444','555','666','777','333oh','pyram','minx','skewb','sq1'];
const RELAY = {rminic:[...MINI,'fto','clock'], rminif:[...MINI,'fto'], rfull:[...FULL,'fto','clock'], rfulln:[...FULL,'fto'], rmini:[...MINI,'clock'], rminin:MINI, r24:['222','333','444'], r25:['222','333','444','555'], r27:['222','333','444','555','666','777'], rmine:null};
// the puzzles a relay can have, and their names in its scramble. 2x2 and 3x3 have their own pages, so only relays use them here
const PART = {'222':'2x2','333':'3x3','444':'4x4','555':'5x5','666':'6x6','777':'7x7','333oh':'3x3 OH',pyram:'Pyraminx',skewb:'Skewb',minx:'Megaminx',sq1:'Square-1',clock:'Clock',fto:'FTO'}, PART_ID = Object.fromEntries(Object.entries(PART).map(([k, v]) => [v, k])), REL_MAX = 15;
const BLIND = {'333bf':1, '444bf':1};
const EV = Object.fromEntries(EVENTS.map(([id, name, cst, make]) => [id, {id, name, cst, make}]));
const HOLD = {'222':'White on top, green in front.', '333':'White on top, green in front.', '333oh':'White on top, green in front.', '333bf':'White on top, green in front.', '444bf':'White on top, green in front.', '444':'White on top, green in front.', '555':'White on top, green in front.', '666':'White on top, green in front.', '777':'White on top, green in front.',
  pyram:'Green face toward you, yellow on the bottom.', skewb:'White on top, green in front.', minx:'White on top, green in front.',
  sq1:'White on top, green in front, with the slash just left of the front edge.', clock:'Start with 12 o\'clock on the top.', fto:'White on top, green in front.'};
const models = {};
const model = ev => models[ev] || (models[ev] = ev==='222' ? E.cube(2) : ev==='333' ? E.cube(3) : EV[ev].make());

