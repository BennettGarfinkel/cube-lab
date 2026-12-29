// ---- guides to the first step of each method (in Guides on Learn, and on the Cross, FB, SB, F2B and EOCross drills until you've read it) ----
// Example solves are short and written the way a person would do them, not the shortest way: [what, moves, why].
// Hold: yellow on top, green in front. Every step here is checked in tests/check_guides.js.
const GUIDE_EX = {
  cfop:[
    {name:'Mostly easy edges', scr:"D' R2 B' D' L2 U2 F L B2", end:'The cross is done.', steps:[
      ['White-orange edge', "R2", "Start with the easiest one. It's on top with white facing up, and it's already over orange. A half turn brings it straight down with white on the bottom. A quarter turn would leave it stuck in the middle layer."],
      ['White-blue edge', "L' U B2", "It's in the middle layer between front and left, and blue isn't on the blue side, so it can't drop in yet. L' brings it to the top with white facing up. F would bring it up too, but with white facing the front, which is the wrong way around. U puts it over blue, and B2 drops it in. None of these turns touch white-orange."],
      ['White-red edge', "L2", "The U you just did carried this one over red, with white facing up. So it's the easy case again: a half turn. Watching where the other edges go saves you a turn like this in most solves."],
      ['White-green edge', "U F2", "White is facing up, so turn the top until it's over green, then drop it in. Turning the top is always safe, because every finished edge is on the bottom."]]},
    {name:'An edge facing the wrong way', scr:"U' B2 U2 L U2 B' R' U F'", end:'The cross is done.', steps:[
      ['White-green edge', "F", "It's in the middle layer, and its green is already on the green side. When that happens, one turn of that side drops it in with white on the bottom. These cost a single turn, so do them first."],
      ['White-orange edge', "R", "The same thing on the orange side. It also moves the white-red edge, but that one isn't solved, so nothing is lost."],
      ['White-blue edge', "U L' B", "It's on top, but white faces the side, so a half turn would put it in flipped. Go through the middle layer instead. U puts it over red, the side next to blue. L' takes it down to the middle, where its blue sits on the blue side. Now B drops it in the right way around. L' is safe because red's spot on the bottom is still empty."],
      ['White-red edge', "U' L2", "The B turn just now lifted this edge to the top with white facing up. U' puts it over red, and a half turn finishes the cross."]]},
    {name:'Using the bottom layer', scr:"F2 D' B2 D B' U B2 R' L", end:'The cross is done.', steps:[
      ['White-green edge', "L D", "L drops it into the bottom with white facing down, but next to red. Nothing else is solved yet, so just turn the bottom to carry it to green. That trick is free for the first edge only: after this, turning the bottom moves finished edges too."],
      ['White-orange edge', "R", "Its orange is already on the orange side, so one turn drops it in. Always check for these before anything longer."],
      ['White-red edge', "D F' D'", "It's next to the red side, but white is the part facing red, so L would put it in flipped. Only a front turn puts it in the right way, so bring its spot to the front. D turns the whole bottom until red's empty spot is there, F' drops the edge in, and D' turns the bottom back so all three edges line up."],
      ['White-blue edge', "B'", "Its blue is already on the blue side, so one turn finishes the cross. It has to be B' here: B would take the edge up to the top instead of down."]]}],
  roux:[
    {name:'First block', scr:"F' D L B' U' R B' L'", end:'The first block is done.', steps:[
      ['Bottom edge', "D'", "The white-red edge is already on the bottom, so turn it next to red. This edge goes first because both pairs have to line up with it."],
      ['Back pair', "L U L'", "L brings the white-red-blue corner next to its red-blue edge, so they join. U moves the pair to the back, and L' puts it in. Joining them before they go in is the point: two pieces go in with the turns of one. L' also brings the bottom edge back."],
      ['Front pair', "R F' U F'", "R and F' bring the white-red-green corner next to its red-green edge. U moves the pair to the left, and F' puts it in."]]},
    {name:'Second block', scr:"R U' R' U R U r2 U' M'", end:'Both blocks are done.', steps:[
      ['Bottom edge', "R", "The first block is already on the left. From here only R, r, U and M turns are safe, because every other turn breaks it. The white-orange edge is in the middle layer, so one turn puts it on the bottom."],
      ['Front pair', "U' R U R'", "U' and R bring the white-orange-green corner next to its orange-green edge. U moves the pair to the front, and R' puts it in."],
      ['Back pair', "r' U R", "The orange-blue edge is stuck at the bottom. r' brings it up next to its corner, U moves the pair to the right, and R puts it in."]]},
    {name:'Both blocks', scr:"F' L2 U F' L' D' B2 D2", end:'Both blocks are done.', steps:[
      ['First block: bottom edge', "D'", "White-red is on the bottom, so turn it next to red."],
      ['First block: back pair', "L2 F L2", "L2 brings the corner down next to its edge, so they join. F moves the pair to the left side, and L2 turns it into the back."],
      ['First block: front pair', "F", "This pair is already joined at the bottom, so one turn puts it in."],
      ['Second block: bottom edge', "", "White-orange is already home."],
      ['Second block: front pair', "R' U M' R2 U R'", "The edge is in the back slot. R' and U bring it to the front, M' sends it to the back of the top, and R2 brings the corner next to it. Then U and R' put the pair in."],
      ['Second block: back pair', "R' U' R", "R' brings the corner next to its edge. U' moves the pair to the back, and R puts it in."]]}],
  zz:[
    {name:'4 bad edges', scr:"B' U F L2 F2 R2 B2 D' F'", end:'EOCross done: the cross is solved and every edge is good.', steps:[
      ['Fix the bad edges', "D' B", "Three bad edges are on the back and one is on the bottom left. D' brings that one to the back too, so B flips all four good. This comes before the cross because a single F or B turn later would flip edges bad again. White-blue lands in the right spot as well."],
      ['White-orange edge', "R2", "On top, white facing up, already over orange. R2 is safe: right and left turns never change good or bad."],
      ['White-red edge', "L2", "The same thing over red."],
      ['White-green edge', "U2 F2", "Turn the top until it's over green, then drop it in. F2 is fine: only single F and B turns flip edges."]]},
    {name:'2 bad edges', scr:"B' U2 B' D F2 R2 L' B2 D'", end:'EOCross done: the cross is solved and every edge is good.', steps:[
      ['Go from 2 bad to 4', "F", "The front has one bad edge and three good ones. Turning it fixes the bad one and flips the other three, so now there are 4 bad."],
      ['Go from 4 to 0', "D F", "Three of them are on the front. D brings in the last one, and F fixes all four. White-blue lands in the right spot too."],
      ['White-green edge', "U F2", "Every edge is good, so white already faces up. Line it up and drop it in."],
      ['White-orange edge', "R2", "Already over orange."],
      ['White-red edge', "U L2", "Turn the top until it's over red, then drop it in."]]},
    {name:'6 bad edges', scr:"F' U2 R' B' D2 L D2 L2 D", end:'EOCross done: the cross is solved and every edge is good.', steps:[
      ['Go from 6 bad to 4', "R F", "R puts a third bad edge on the front, next to one good one. F fixes the three and flips the good one, which leaves 4."],
      ['Go from 4 to 0', "R2 L B", "Two are already on the back. R2 and L bring the other two there, and B fixes all four."],
      ['White-orange and white-blue edges', "D'", "Both are already on the bottom in the right order, so one turn lines them up."],
      ['White-red edge', "L", "It's in the middle layer. With every edge good, one L or R turn always drops it in the right way around."],
      ['White-green edge', "F2", "Already over green."]]}]};
// a picture with only some pieces colored in. alg: from solved; pieces: a home sticker of each one; rot: turn the whole cube to see another side
const pieceKey = (s, i) => PIECE[i].map(j=>s[j]).sort().join('');
function gFig(cap, alg, pieces, o={}){ const st = alg ? Cube.apply(S0, alg) : S0, want = pieces && new Set(pieces.map(i=>pieceKey(S0, i))), turn = a => o.rot ? Cube.apply(a, o.rot) : a;
  const col = turn(st.map((c, i)=>i%9===4 || !want || want.has(pieceKey(st, i)) ? c : 'X')), mark = o.dots ? turn(st.map((c, i)=>o.dots(st, i))) : null;
  return `<figure>${isoSVG(null, S0, {stickers:col, dots:mark ? mark.map((v, i)=>v ? i : -1).filter(i=>i>=0) : null})}<figcaption>${cap}</figcaption></figure>`; }
// the sticker that decides whether an edge is good (up or down on top and bottom edges, front or back in the middle layer), and whether it's bad
const EO_AT = new Map(EF.map(([p, q])=>[p, q])), eoBad = (s, i) => EO_AT.has(i) && !(isUD(s[i]) || ((s[i]==='F' || s[i]==='B') && !isUD(s[EO_AT.get(i)])));
const W_EDGES = [28, 32, 30, 34], L_BLOCK = [30, 21, 27, 50, 33], R_BLOCK = [32, 23, 29, 48, 35], ALL_EDGES = EF.map(e=>e[0]);
const GUIDES = {
  cfop:{intro:'The cross is the four white edges on the bottom, each one matching the center on its side. Hold white on the bottom and yellow on top.',
    s:[['', '', [['Finished cross', '', W_EDGES], ['From below', '', W_EDGES, {rot:'x2'}]]],
      ['Find an edge', ['Pick a white edge and look at its other color. The center with that color is where it goes.']],
      ['Put it in', ['<b>On top, white facing up:</b> turn the top until the edge is over its center, then turn that side twice.',
        '<b>On top, white facing the side:</b> turning twice would put it in flipped. Move it into the middle layer first: turn the top so it\'s over the side next to its own, then turn that side once. Now one turn of its own side drops it in.',
        '<b>In the middle layer:</b> if its color matches the side it\'s on, one turn drops it in. If not, bring it to the top with white facing up.',
        '<b>On the bottom in the wrong place:</b> turn that side twice to bring it to the top.'],
        [['White facing up', "F2", [28]], ['White facing the side', "F' R U", [28]], ['Middle layer', "F'", [28]]]],
      ['Don\'t undo your work', ['If a turn moves an edge you already solved, turn that side back once the new edge is out of the way.']],
      ['Save turns', ['The edges only have to be in the right order around the bottom. You can line them all up with one bottom turn at the end.', 'Before you start, plan the first two edges. Later, plan all four. Every cross can be done in 8 turns or fewer.']]]},
  roux:{intro:'A block is one bottom edge and two corner-edge pairs, stacked against one side. Build one on the left and one on the right. The middle slice and the top come later.',
    s:[['', '', [['First block, seen from the left', '', L_BLOCK, {rot:"y'"}], ['Both blocks', '', [...L_BLOCK, ...R_BLOCK]]]],
      ['First block', ['<b>Bottom edge:</b> put the white-red edge on the bottom, next to the red center.',
        '<b>Make a pair:</b> find a corner with white and red on it, then the edge with that corner\'s two colors that aren\'t white. Bring them together so both colors match.',
        '<b>Put it in:</b> the pair goes at the front or back of the block. Then do the other pair.',
        'Any turn is fine here, since there\'s nothing to break yet. Red on the left is just this guide\'s example. Any side works.'],
        [['Bottom edge, seen from the left', '', [30], {rot:"y'"}], ['A joined pair on top', "L U2 L'", [50, 33]], ['One pair in, seen from the back', '', [30, 50, 33], {rot:'y2'}]]],
      ['Second block', ['It\'s the same three parts on the right: the white-orange edge, then two pairs.',
        'Only use <b>R</b>, <b>r</b>, <b>U</b> and <b>M</b>. They never touch the first block.',
        'R and U move corners around. M and r bring edges up from the bottom so you can join them to a corner on top.']],
      ['Plan ahead', ['Before you start, plan the bottom edge and one pair. Later, plan the whole first block.', 'While you finish the first block, look for the white-orange edge.']]]},
  zz:{intro:'It\'s a normal white cross with one extra goal: every edge on the cube is "good". After that, the rest of the solve never needs an F or B turn to put pairs in.',
    s:[['Spot the bad edges', ['Hold white on the bottom, yellow on top and green in front. Check one sticker on each edge: on the top and bottom layers, the one facing <b>up or down</b>. In the middle layer, the one facing <b>front or back</b>.',
        '<b>White or yellow</b> there is good.', '<b>Red or orange</b> there is bad.', '<b>Green or blue</b> there is good, unless the edge\'s other sticker is white or yellow. Then it\'s bad.',
        'The number of bad edges is always even. If you count an odd number, look again.'],
        [['Dots: the stickers to check', '', ALL_EDGES, {dots:(s, i)=>EO_AT.has(i)}], ['Dots: 4 bad edges on the front (one is underneath)', "F'", ALL_EDGES, {dots:eoBad}]]],
      ['Fix them', ['Only a single <b>F</b> or <b>B</b> turn changes edges. It flips the four on that side: bad ones turn good, and good ones turn bad. R, L, U, D, F2 and B2 change nothing.',
        '<b>4 bad:</b> bring all four to the front with R, L, U and D turns, then turn F. The back works too.', '<b>2 bad:</b> put one on the front with three good ones and turn F. Now you have 4.', '<b>6 bad:</b> put three on the front with one good one and turn F. That leaves 4.', '<b>8 or more:</b> fix four at once, then keep going.']],
      ['Build the cross', ['Finish with only R, L, U, D, F2 and B2, so nothing gets flipped again.', 'It\'s easier than a normal cross. On top, white always faces up. In the middle layer, one R or L turn drops the edge in.']],
      ['Save turns', ['Watch for white edges that land on the bottom while you fix the bad ones.', 'Start by counting bad edges and planning how to fix them. Later, plan the cross edges too.']]]}};
// ---- the rest of a solve: what a whole solve looks like, the first two layers and the last layer, for each method ----
// Same rules as the examples above, and checked the same way in tests/check_guides.js
const GUIDE_EX3 = {
  f2l:[
    {name:'One corner, then one edge', scr:"F2 L2 D2 F2 U L2 U' R2 D' F2 L2 F2 U' B' L' B2 L F2 R2 B U", end:'Both layers are done.', steps:[
      ['Green-orange corner', "U2 R U R' U' R U R' U' R U R' U'", "Only the front right slot is empty. Its corner is on top at the back, so U2 brings it right above the slot. White faces up, so R U R' U' goes three times. Each time takes the corner around once, and the third time it lands with white on the bottom."],
      ['Green-orange edge', "U' U R U' R' U' F' U F", "The edge is on top. U' turns it until green is over the green center in front. Its top sticker is orange, and orange is on the right, so do the alg that goes right. It lifts the corner out to meet the edge and puts both back."]]},
    {name:'Setup: same color on top, not joined', scr:"F' U' F U2 F' U2 F U'", end:'The pair is in, and both layers are done.', steps:[
      ['Setup: join them', "U F' U2 F", "Both pieces show orange on top, so they need to be joined, but the edge is at the back. U moves the corner to the front left. F' tucks it down. U2 brings the edge around to the left. F lifts the corner right back up beside it, and their colors match."],
      ['Green-orange pair', "U2 F' U F", "The pair is joined with orange on top. U2 moves it out of the way of the slot. F' lifts the slot, U brings the pair over it, and F closes it."]]},
    {name:'Setup: different colors on top, too close', scr:"R U' R' U' R U R' U", end:'The pair is in, and both layers are done.', steps:[
      ['Setup: move them apart', "U' R U' R'", "The corner shows orange on top and the edge shows green, so they need some space, but they're touching. U' moves both to the back. R tucks the corner down. U' sends the edge on to the left. R' lifts the corner back up, with room between them."],
      ['Green-orange pair', "U R U R'", "U puts the corner above the slot, with the edge at the back. That's the first way in: R lifts the slot, U brings the two together, and R' closes it."]]},
    {name:'Setup: white on top', scr:"R U R' U' R U2 R' U'", end:'The pair is in, and both layers are done.', steps:[
      ['Setup: turn the corner', "U R U2 R'", "White faces up, so the corner can't go in yet. U moves the corner to the front left and the edge to the right. R tucks the edge down at the back. U2 brings the corner over it. R' lifts both at once, which turns white to the front and leaves them joined."],
      ['Green-orange pair', "U R U' R'", "The pair is joined right above the slot. U moves it aside, R lifts the slot, U' brings the pair back over it, and R' closes it."]]},
    {name:'Four pairs', scr:"R U R' U' R' U' R U2 L' U' L U L U' L' U'", end:'Both layers are done, in 4 pairs.', steps:[
      ['Blue-red pair, back left', "U L U L'", "The corner and the edge are both on top, but apart. U puts the corner over its slot. L lifts the empty slot and brings the corner next to its edge, so they're a pair. U turns the pair over the slot, and L' lowers it."],
      ['Green-red pair, front left', "U' L' U L", "These two already touch with matching colors, so they only need to go in. U' moves them out of the way, L' lifts the slot, U brings the pair back over it, and L lowers it."],
      ['Blue-orange pair, back right', "U2 R' U R", "Another pair that's already joined. U2 sends it to the back. R' lifts the back slot, U turns the pair over it, and R lowers it."],
      ['Green-orange pair, front right', "U R U' R'", "The last pair is joined, right above its slot. U moves it aside first, because lifting the slot now would split it up. Then R lifts, U' brings the pair back, and R' lowers it."]]}],
  ll:[
    {name:'All four steps', scr:"U2 R2 D' F2 D R2 B2 L2 U L2 U' F' L' F L' B2 U R' U R", end:'Solved. The first two layers came back after every alg.', steps:[
      ['1. Yellow cross', "F R U R' U' F'", "Two yellow edges make a line from left to right. That's the line case, so this one alg finishes the cross."],
      ['2. All yellow on top', "U R U R' U R U2 R'", "One corner has yellow on top. This is Sune. U turns the top so that corner is at the front left, like the picture, and the alg turns the other three corners up."],
      ['3. Corners in order', "U R U R' U' R' F R2 U' R' U' R U R' F'", "One side has two matching corner stickers: headlights. U puts them on the left. This alg swaps the two corners on the right."],
      ['4. Edges in order', "U2 R U' R U R U R U' R' U' R2 U'", "Now one whole side matches. U2 sends it to the back. The other three edges trade places, and the last U' lines the top up."]]}],
  zbls:[
    {name:'A joined pair', scr:"R U2 R' U' R U' R' F R' F' R", end:'Both layers are done, and the yellow edges already make a cross.', steps:[
      ['Pair in, edges yellow', "R' F R F'", "The pair is joined, like F2L 3. The front top edge is flipped, and so is the edge in the slot. U R U' R' would put the pair in and leave two edges flipped. R' F R F' puts in the same pair and flips both."],
      ['The last layer', "R U R' U R U2 R'", "The top edges are done, so this is a ZBLL or COLL case. Here it's a Sune, and it happens to solve everything."]]}]};
const caseFig = (id, cap) => { const c = BYID[id] || ALL_CASES.find(x=>x.id===id); return `<figure>${topSVG(c, c.state, {arrows:[]})}<figcaption>${cap}</figcaption></figure>`; };
const zsFig = (n, cap) => { const c = ALL_CASES.find(x=>x.id==='ZBLS-'+n); return `<figure>${isoSVG(c, c.state)}<figcaption>${cap}</figcaption></figure>`; };
const F2L_P = [...W_EDGES, ...L_BLOCK, ...R_BLOCK], FR_PAIR = [29, 23], SET2 = 'the <b>2-look</b> set in Learn';
const PIECES3 = ['<b>Centers</b> are the middle pieces, with one color. They never trade places, so a center tells you what color its side will be. White is always across from yellow, green from blue, and red from orange.', '<b>Edges</b> have two colors. There are 12.', '<b>Corners</b> have three colors. There are 8. A corner can never end up in an edge\'s spot.'];
const ALL_N = ()=>gFig('Solved', '', null), TWO = ()=>gFig('Two layers', '', F2L_P);
// k: {t, sub, intro, s:() => sections, ex, whole}
const GUIDE_PAGES = {
  cfop:{
    whole:{t:'A whole solve, start to finish', sub:'The pieces, the 4 steps and the words', intro:'You don\'t solve a cube one side at a time. You solve it from the bottom up, one layer at a time, without breaking what\'s already done.', whole:'Cube Lab makes a scramble and solves it with CFOP, one step at a time. Tap Play step to watch each part.',
      s:()=>[['The pieces', PIECES3], ['The 4 steps', ['<b>1. Cross.</b> Put the four white edges on the bottom, matching the centers.', '<b>2. First two layers</b> (F2L). Fill the four slots around the cross. Each slot takes one corner and one edge.', '<b>3. Yellow on top</b> (OLL). Turn the last pieces so the whole top is yellow. They can still be in the wrong places.', '<b>4. Put the top in order</b> (PLL). Move those pieces to where they belong.', 'The first letters give the method its name: <b>CFOP</b>.'], [gFig('1. Cross', '', W_EDGES), gFig('2. First two layers', '', F2L_P), gFig('3. Yellow on top', "R U R' U' R' F R2 U' R' U' R U R' F'", null), gFig('4. Solved', '', null)]],
        ['What to learn, in order', ['Steps 1 and 2 need very little memorizing. You can work them out once you see how the pieces move.', `Steps 3 and 4 need algs. Start with ${SET2}: 16 algs that do each step in two smaller ones. Later, full OLL (57) and PLL (21) do each step in one.`, 'Your first solves may take several minutes. That\'s normal. Go through the guides in order, and don\'t worry about speed yet.']], ['Words you\'ll see', [...WORDS, TOP_PIC]]]},
    f2l:{t:'How to do the first two layers', sub:'The easy way, then intuitive F2L', intro:'With the cross on the bottom, four slots are left. Each one needs a corner with white on it, and the edge that goes above it.', ex:'f2l',
      s:()=>[['', null, [gFig('Cross done', '', W_EDGES), gFig('One slot filled', '', [...W_EDGES, ...FR_PAIR]), TWO()]],
        ['The easy way: a corner first', ['Find a white corner on top. Its other two colors tell you which two centers it goes between.', 'Turn the whole cube so that slot is at the front right. Turn the top until the corner is right above it.', "Do <b>R U R' U'</b> over and over until the corner is in with white on the bottom. It takes <b>one</b> time if white faces right, <b>three</b> if it faces up, and <b>five</b> if it faces you.", "A white corner that's stuck in the wrong slot, or twisted: hold it at the front right and do <b>R U R' U'</b> once. Now it's on top."],
          [gFig('White faces right: 1 time', "U R U' R'", [...W_EDGES, 29]), gFig('White faces up: 3 times', "U R U' R' U R U' R' U R U' R'", [...W_EDGES, 29]), gFig('White faces you: 5 times', Array(5).fill("U R U' R'").join(' '), [...W_EDGES, 29])]],
        ['Then the edge above it', ['Find an edge on top with no yellow on it. Turn the top until its front color matches the center in front.', 'Look at the color on top of that edge. It matches the center on the right or on the left, so that\'s where it goes.', "<b>To the right:</b> U R U' R' U' F' U F", "<b>To the left:</b> U' L' U L U F U' F'", 'No edge like that on top? One is stuck in a wrong slot. Do either alg there to bring it out.'],
          [gFig('Goes right', "F' U' F U R U R' U'", [...W_EDGES, 23]), gFig('Goes left', "F U F' U' L' U' L U", [...W_EDGES, 21])]],
        ['The faster way: intuitive F2L', ['The easy way puts the corner in, then takes it out again for the edge. Instead, pair the two up on top and put them in together.', '<b>Intuitive</b> means you work each pair out by watching the pieces, with no algs to memorize. Go slowly at first and follow only those two pieces.', 'Put the corner above the empty slot, at the front right. Then compare the colors the corner and the edge show on top.']],
        ['1. Know the four ways in', ['Every pair ends with one of these, so learn to spot them first.', '<b>Different colors on top:</b> keep them apart, exactly like the first two pictures. They come together on the way in.', "<b>Same color on top:</b> they need to be joined, touching with matching colors on the side too. Move the pair away from the slot first (that's the U or U'), so lifting the slot doesn't split it."],
          [gFig("Apart: R U R'", "R U' R'", [...W_EDGES, ...FR_PAIR]), gFig("Apart: F' U' F", "F' U F", [...W_EDGES, ...FR_PAIR]), gFig("Joined: U R U' R'", "R U R' U'", [...W_EDGES, ...FR_PAIR]), gFig("Joined: U' F' U F", "F' U' F U", [...W_EDGES, ...FR_PAIR])]],
        ['2. Set up everything else', ['Doesn\'t look like one of the four? One short setup usually gets you there: <b>tuck, move, bring back</b>.', "<b>Tuck</b> one piece down with R or F'. <b>Move</b> the other one with the top. <b>Bring back</b> the first with R' or F. The slot is empty, so nothing gets broken.", 'Four of the 41 cases go in with no setup, and 29 more need just one. That\'s 33 of 41 from this one idea.']],
        ['Same color on top, but not joined', ["Tuck the corner, bring the edge around to it, and lift the corner back up: <b>U F' U2 F</b>. Now they're joined."],
          [gFig('Before', "F' U' F U2 F' U2 F U'", [...W_EDGES, ...FR_PAIR]), gFig("After, and a U'", "F' U' F U", [...W_EDGES, ...FR_PAIR])]],
        ['Different colors on top, but too close', ["Tuck the corner, send the edge away from it, and lift the corner back up: <b>U' R U' R'</b>. Now they're the right distance apart."],
          [gFig('Before', "R U' R' U' R U R' U", [...W_EDGES, ...FR_PAIR]), gFig('After, and a U', "R U' R'", [...W_EDGES, ...FR_PAIR])]],
        ['White on top of the corner', ["It can't go in while white faces up. This time tuck the edge, bring the corner over, and lift them together: <b>U R U2 R'</b>. The corner turns, so white faces the side, and they come up joined."],
          [gFig('Before', "R U R' U' R U2 R' U'", [...W_EDGES, ...FR_PAIR]), gFig('After', "R U R' U'", [...W_EDGES, ...FR_PAIR])]],
        ['A piece is in a slot', ['<b>One of the two is already in the empty slot:</b> leave it there. The same kind of setup works in all but one case, so tuck, move and bring back.', "<b>Both are in the slot, but wrong:</b> R U R' brings both out. Then start over with them on top.", "<b>One is stuck in another slot:</b> turn the whole cube so that slot is at the front right, and do R U R' to bring it out."]],
        ['How to practice', ['Not sure which way to tuck? Try one, look, and undo it if it didn\'t help. Seeing why is what makes it stick.', 'Watch the three setups below, then try the <b>F2L</b> set in Learn without looking at the alg. It has all 41 cases, so check there when you\'re stuck.', 'Fill the back slots first when you can. The ones in front are easier to see.']]]},
    zbls:{t:'How to do ZBLS', sub:'The last pair and the top edges at once', intro:'Your normal insert puts the last pair in and leaves the top edges however they land. ZBLS puts the pair in and turns every top edge yellow side up, so the yellow cross is always there.', ex:'zbls',
      s:()=>[['Is it for you?', ['Learn F2L, OLL and PLL first. ZBLS helps when you know <b>COLL</b> or some <b>ZBLL</b>, because those need the yellow cross.', 'There are 302 cases, but they come in 41 small groups. Each group is one F2L case you already know.']],
        ['How to spot a case', ['Solve three pairs as usual, and look before you put in the last one.', '<b>First the pair.</b> Turn the top until it matches an F2L case at the front right. That gives you the group.', '<b>Then the top edges.</b> Yellow on top is good. In the pictures, gray means flipped, with its yellow on the side.', 'If the pair\'s edge is on top, there are only three others up there. The fourth is in the slot, so check which way its yellow faces.', 'Ignore the corners. They\'re gray in every picture.']],
        ['One pair, different edges', ['All of these are F2L 3. Only the edges change, and so does the alg.'], ['3-1','3-2','3-3'].map((n, i)=>zsFig(n, ['3-1: every edge good, so the normal insert works', '3-2: the front one is flipped', '3-3: the back one is flipped'][i]))],
        ['What to learn first', ['The first case in each group is one your normal F2L alg already solves, so you know 41 of them now.', 'Start with F2L 3 and 4, where the pair is already joined. They\'re the easiest to spot, and Learn next begins there.', 'Next do F2L 1 and 2, then the pairs you get most.', 'Don\'t know a case? Put the pair in the normal way and do OLL. Nothing is lost.']]]},
    ll:{t:'How to do the last layer', sub:'16 short algs, in 4 small steps', intro:`Everything but the top is done, so from here every alg has to put the first two layers back. This is ${SET2}. Most solves use one alg from each step, and sometimes a step is already done.`, ex:'ll',
      s:()=>[['How to use an alg', [TOP_PIC, 'The first two layers fall apart in the middle of an alg and come back at the end. If they don\'t, a turn went wrong, so go slowly.', 'Hold the cube the same way until the alg is finished.']],
        ['1. Make a yellow cross', ['Look only at the yellow edges on top. You have a dot, an L, a line, or the cross already.', "<b>Line</b>, left to right: F R U R' U' F'", "<b>L</b>, at the right and front: f R U R' U' f'. The small f turns the front two layers.", '<b>Dot:</b> do the line alg, then the L alg.'], [caseFig('2LK-EO-line', 'Line'), caseFig('2LK-EO-L', 'L'), caseFig('2LK-EO-dot', 'Dot')]],
        ['2. Turn the corners up', ['Now the whole top should turn yellow. Seven cases, seven algs.', "Learn <b>Sune</b> first: R U R' U R U2 R'. One corner is already yellow on top, and it goes at the front left."], [['2LK-CO-sune','Sune'],['2LK-CO-antisune','Anti-Sune'],['2LK-CO-h','H'],['2LK-CO-pi','Pi'],['2LK-CO-headlights','Headlights'],['2LK-CO-chameleon','Chameleon'],['2LK-CO-bowtie','Bowtie']].map(x=>caseFig(...x))],
        ['3. Put the corners in order', ['Look at the corner stickers on each side. Two that match on one side are called <b>headlights</b>.', 'Headlights on one side: put them on the left and do the first alg.', 'No headlights anywhere: do the second alg from any side.', 'Headlights on all four sides: the corners are done.'], [caseFig('2LK-CP-adj', 'Headlights'), caseFig('2LK-CP-diag', 'No headlights')]],
        ['4. Put the edges in order', ['Ua and Ub move three edges around, in opposite directions. One side is already done, and it goes at the back.', 'H swaps edges across from each other. Z swaps edges next to each other.', 'Last, turn the top until it lines up. Solved!'], [caseFig('2LK-EP-ua', 'Ua'), caseFig('2LK-EP-ub', 'Ub'), caseFig('2LK-EP-h', 'H'), caseFig('2LK-EP-z', 'Z')]],
        ['After that', ['When these feel easy, learn the 21 <b>PLL</b> algs, then the 57 <b>OLL</b> algs a few at a time. Until you know one, the two-step way still works.']]]}},
  roux:{
    whole:{t:'A whole solve, start to finish', sub:'The pieces, the 4 steps and the words', intro:'Roux builds a block on each side, then finishes with the middle slice and the top. It uses fewer turns than CFOP and almost no turning the whole cube.', whole:'Cube Lab makes a scramble and solves it with Roux, one step at a time. Tap Play step to watch each part.',
      s:()=>[['The pieces', PIECES3], ['The 4 steps', ['<b>1. First block</b> (FB). On the left, the bottom two layers of that side.', '<b>2. Second block</b> (SB). The same thing on the right.', '<b>3. Top corners</b> (CMLL). One alg turns and places the four corners on top. The edges don\'t matter yet.', '<b>4. Last six edges</b> (LSE). Only the top and the middle slice are left, so it\'s all <b>U</b> and <b>M</b> turns.'], [gFig('1. First block, seen from the left', '', L_BLOCK, {rot:"y'"}), gFig('2. Both blocks', '', [...L_BLOCK, ...R_BLOCK]), gFig('3. Top corners', '', [...L_BLOCK, ...R_BLOCK, 0, 2, 6, 8]), ALL_N()]],
        ['What to learn, in order', ['Blocks are worked out, not memorized. They take practice, so expect slow solves at first.', 'Then learn CMLL, which has 42 algs. The last six edges only need a few ideas.']], ['Words you\'ll see', [...WORDS, TOP_PIC]]]},
    after:{t:'How to finish after the blocks', sub:'Top corners, then U and M turns', intro:'Both blocks are done, so only the four top corners and six edges are left.',
      s:()=>[['', null, [gFig('Both blocks done', '', [...L_BLOCK, ...R_BLOCK]), gFig('Top corners done', '', [...L_BLOCK, ...R_BLOCK, 0, 2, 6, 8])]],
        ['Top corners (CMLL)', ['Look at which way the yellow corner stickers face. That gives you the group, like Sune or Pi. Then the side colors tell you which case it is.', 'Learn one group at a time in the <b>CMLL</b> set.', 'Not ready for 42? Do it in two smaller steps with 9 algs: <b>Orient corners</b>, then <b>Permute corners</b>. They\'re in the 2-look set, which shows when Method is CFOP in Settings.']],
        ['Last six edges, part 1: turn them the right way', ['First, white or yellow should be the center on top. If it isn\'t, turn M once.', 'An edge is <b>good</b> if its white or yellow sticker faces up or down. If it faces the side, it\'s <b>bad</b>.', "The case to know is the arrow: three bad edges on top and one at the bottom front. <b>M' U M'</b> fixes all four.", 'Other counts get turned into that one. <b>LSE EO</b> in Learn shows how.']],
        ['Part 2: the left and right edges', ['Find the two top edges that go on the left and right: yellow-red and yellow-orange. Bring them in with only U and M turns.', 'Use U and M2 where you can, so no edge gets turned the wrong way again. The <b>4b</b> set lists every position.']],
        ['Part 3: the last four', ['Only the edges in the middle slice are left. Every case is solved with just <b>M</b> and <b>U2</b>.', 'They\'re short enough to work out by watching where the pieces go. The <b>4c</b> set has all of them.']]]}},
  zz:{
    whole:{t:'A whole solve, start to finish', sub:'The pieces, the 4 steps and the words', intro:'ZZ does the hard thinking first. After the first step, you never turn the whole cube, and pairs go in with only R, L and U turns.', whole:'Cube Lab makes a scramble and solves it with ZZ, one step at a time. Tap Play step to watch each part.',
      s:()=>[['The pieces', PIECES3], ['The 4 steps', ['<b>1. EOCross.</b> The white cross, plus every edge on the cube turned the right way.', '<b>2. First two layers</b> (F2L). Fill the four slots, each with one corner and one edge.', '<b>3. Top corners</b> (COLL). The yellow cross is already there, so one alg finishes the corners.', '<b>4. Top edges</b> (EPLL). Only four algs.'], [gFig('1. Cross, edges good', '', W_EDGES), gFig('2. First two layers', '', F2L_P), gFig('3. Top corners', '', [...F2L_P, 0, 2, 6, 8]), ALL_N()]],
        ['What to learn, in order', ['Step 1 is the hardest part of ZZ, and the guide for it has three examples.', 'New to cubing? CFOP is easier to start with. You can switch the Method in Settings at any time, and each one keeps its own progress.']], ['Words you\'ll see', [...WORDS, TOP_PIC]]]},
    f2l:{t:'How to do the rest', sub:'Pairs with R, L and U, then the top', intro:'The cross is done and every edge is good. Now fill the four slots without a single F or B turn, so the edges stay good.',
      s:()=>[['', null, [gFig('Cross done', '', W_EDGES), gFig('One slot filled', '', [...W_EDGES, ...FR_PAIR]), TWO()]],
        ['Put in a pair', ['Each slot takes a corner with white on it and the edge that goes above it. Join them on top, then put them in together.', "On the right, <b>R</b> lifts the front slot and <b>R'</b> lifts the back one. On the left, it's <b>L'</b> for the front and <b>L</b> for the back.", "Lift the slot, turn the top to bring the pair over it, and lower it again: <b>R U R'</b> or <b>R U' R'</b>.", 'You never have to turn the whole cube, because every slot is on the left or the right.'], [gFig("R U R'", "R U' R'", [...W_EDGES, ...FR_PAIR]), gFig("R U' R'", "R U R'", [...W_EDGES, ...FR_PAIR])]],
        ['When a pair is awkward', ['If a piece is stuck in a slot, take it out first.', 'The <b>ZZ F2L</b> set in Learn has every case. Start with the 12 where both pieces are on top.']],
        ['The last layer', ['The yellow edges already make a cross, so only the corners need turning.', '<b>COLL</b> turns the corners and puts them in order with one alg. It has 40 cases, in seven groups by how the yellow looks.', 'You can start with seven algs, one from each group. The top still turns yellow, and then <b>PLL</b> puts everything in order.', 'After the right COLL, only the edges are left: Ua, Ub, H or Z.']]]}}};
// what the links say (a plain function, since Learn draws before the guides are set up)
function stepLink(){ return isRoux() ? 'How to build the blocks' : isZZ() ? 'How to do the EOCross' : 'How to do the cross'; }
const stepGuide = () => ({...GUIDES[method()], ex:GUIDE_EX[method()]});
const guideExs = k => k==='step' ? GUIDE_EX[method()] : GUIDE_EX3[(GUIDE_PAGES[method()][k]||{}).ex] || [];
const exList = ex => !ex.length ? '' : `<section><h3>Watch ${ex.length > 1 ? 'some examples' : 'an example'}</h3><p>Scramble with yellow on top and green in front if you want to follow along. Each step says why.</p>${ex.map((x, i)=>`<div class="gex"><b>${ex.length > 1 ? i+1+'. ' : ''}${x.name}</b><code>${esc(x.scr)}</code><button class="btn alt sm" data-gex="${i}">Watch it</button></div>`).join('')}</section>`;
const LETTERS_LINK = '<button class="linkbtn" data-help="moves" style="align-self:flex-start">What the letters mean</button>';
const pageHTML = k => { const g = GUIDE_PAGES[method()][k]; return `<p>${g.intro}</p>` + g.s().map(x=>guideSec(...x)).join('') + exList(guideExs(k)) + (g.whole ? wholeHTML('data-gwhole', g.whole) : '') + LETTERS_LINK; };
const stepHTML = g => `<p>${g.intro}</p>` + g.s.map(([t, items, figs])=>guideSec(t, items, figs && figs.map(f=>gFig(...f)))).join('') + exList(g.ex) + LETTERS_LINK;
