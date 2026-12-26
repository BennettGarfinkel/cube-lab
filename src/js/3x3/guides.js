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
// what the links say (a plain function, since Learn draws before the guides are set up)
function stepLink(){ return isRoux() ? 'How to build the blocks' : isZZ() ? 'How to do the EOCross' : 'How to do the cross'; }
const stepGuide = () => ({...GUIDES[method()], ex:GUIDE_EX[method()]});
const stepHTML = g => `<p>${g.intro}</p>` + g.s.map(([t, items, figs])=>`<section>${t ? `<h3>${t}</h3>` : ''}${items ? `<ul>${items.map(i=>`<li>${i}</li>`).join('')}</ul>` : ''}${figs ? `<div class="gfigs">${figs.map(f=>gFig(...f)).join('')}</div>` : ''}</section>`).join('')
  + `<section><h3>Watch some examples</h3><p>Scramble with yellow on top and green in front if you want to follow along. Each step says why.</p>${g.ex.map((x, i)=>`<div class="gex"><b>${i+1}. ${x.name}</b><code>${esc(x.scr)}</code><button class="btn alt sm" data-gex="${i}">Watch it</button></div>`).join('')}</section>
  <button class="linkbtn" data-help="moves" style="align-self:flex-start">What the letters mean</button>`;
