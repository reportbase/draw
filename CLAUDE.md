# draw: notes for Claude

A 2D vector shape editor ("tangent · leaf editor") in one page, served by GitHub
Pages at https://reportbase.github.io/draw/. The owner works through Claude Code:
changes go on a branch, as a PR, and the owner merges. Merging to `main`
publishes.

This file holds the rules: what each file is, what is generated or copied and the
command that writes it, what other repos depend on. The dated notes of what was built
and why (the names to search for, the numbers measured, the owner's words) are in
`docs/`, by part; **read the one for the part you are about to change**:

| Working on | Read |
| --- | --- |
| the labs (`labs/`, `labs.html`, the lab tools) | `docs/labs.md` |
| the player, `.tvfs` scenes, states, touch, Lottie | `docs/player.md` |
| the live morph, the scene link, motions, the AI's animation, the animated SVG | `docs/animation.md` |
| a gallery page (which carries what, chart pages, `embedded`, `played`) | `docs/gallery.md` |
| `gallery/explained.html`, an explainer, the video tool | `docs/explainers.md` |
| the scene format itself: what it is like to write, its limits, what was measured | `docs/tvf-notes.md` |

When a change adds something a later session would need to know, put the rule here in a
line and the account of it in the `docs/` file, dated, in the voice those have.

## Files
- `draw.html`: **the editor and the file to edit.** About 62,200 lines, one page with no
  build step. It loads four library files beside it and ten of its own blocks from `parts/`,
  and the labs' files in `labs/` only when one is asked for. All are classic scripts loaded by
  `<script src>`, so the page still works opened from disk.
- `tvf-core.js`: **the curve library**, the editor's numerics: the kernel, the leaf layout,
  `Shape`, reconstruction and the spectral routines (§21 transform, §22 Fejér). It declares
  the globals `tvf`, `TVF_SPECTRAL` and `TVF_CORE` and exports `TVF_CORE` under Node. It is
  the source. `npm test` runs it on its own and fails if `draw.html` grows its own copy again.
- `svg-import.js`: **the SVG importer** (12 Nov 2026), from `NON_RENDERING_CONTAINERS` through
  `smoothDrawPts`, with `parseSvgToPolyline`: an SVG's text in, its subpaths as dense polylines
  with their paint out. Its lines are the editor's, cut out unchanged and at the editor's indent;
  it declares its names (and `REF_SAMPLES`, which the editor reads too) as globals, and reads
  `tvf` from the library when called. The exact importer (`parseSvgExact`, `loadSvgExact`) is
  the editor's own and stays in the page; it takes a file of any number of shapes (25 Dec 2026, Tom: "Work on the
  150-shape limit next"; `docs/animation.md`, Big drawings), and draws every copy a `<use>` asks for as a shape of its own
  (`expandUseReferences`, in this file, for both importers and 3d's copy; Shapes used again, there). It keeps a gradient
  (`sp.fill.grad`, and a line's, `sp.lineGrad`; copy them with `fillCopy` and `lineGradOf`, never by hand; Gradients, there; a texture is a third type of it, 27 Dec 2026, Textures, there) and blurs and shadows (`sp.eff`, `effCopy`; Blurs and shadows, there), and what its clips, masks and page's edge hide is cut away as it is read (`svgCutter`;
  Clips and masks, there). A marker, which is how a file writes an arrow, is its line's own arrowhead (`lineStyle.head`, its size and kind, and `headInk`, its colour where it is not the line's) or a shape where the file draws it (27 Dec 2026, Tom: "yes, work on
  arrowheads in opened SVG files next"; `svgMarkers`; Arrows in an opened SVG, there). A filled shape nobody gave a line has a gold outline on the page to work by, which no
  export writes (`lineGuide`, `lineLeftOut`; The editor's own outline, there). `npm test` fails if `draw.html` grows its own copy. Both importers put the
  file's elements in the page to measure them, so `svgInert` first takes out its scripts, handlers and HTML (25 Dec 2026):
  an SVG can come in a link. In the status line, which is set as HTML, a name or a message goes through `statusText`.
- `picture-trace.js`: **a picture as coloured shapes** (28 Dec 2026, Tom: "yes, start on tracing pictures"; A picture as shapes, in
  `docs/animation.md`): one global, `pictureSvg`, a picture's pixels in, an SVG out with a path for each area of one colour, which
  `loadImageFile` hands to `loadSvgExact`. It fits its outlines with `ringsOf` and `fitRing` of `svg-words.js`. It is the only
  tracer: the older one, one outline by light and dark, and the AI panel's Trace & clean up went on 29 Dec 2026.
  A picture inside an opened SVG file is put in the file as shapes before it is read, one that is pixels traced first (30 Dec 2026, Tom:
  "fix the missing pictures next"; Pictures in an opened file, there): `svgPicturesIn`, `picturesTraced`.
  A file with a slip in its markup, or with its drawing shut in a piece of web page, is mended before it is read (31 Dec 2026, "yes"; A file
  with a slip in it, there): `svgMended`.
- `picture-words.js`: **the words of a traced picture** (28 Dec 2026, Tom: "yes", to editable words; Words in a picture, in
  `docs/animation.md`): one global, `pictureWords`, which reads them (Tesseract, from jsDelivr, fetched only when "Read words" is pressed), says which
  shapes are their letters, and names the nearest font. `readPictureWords` in `draw.html` makes each line a label (WORDS TYPED OVER), with `typed.w`;
  the letters stay as traced, and `retypeSome` sets again only the words that are changed.
- `svg-words.js`: **the words of an opened SVG** (27 Dec 2026, Tom: "Work on words next"; Words in an opened SVG, in
  `docs/animation.md`): one global, `svgWordsOut`, an SVG's text in, the same SVG out with each label's letters beside it as
  paths, which `parseSvgExact` reads as it does any other; `loadSvgExact` makes a label a group with its words for a name. The browser lays the
  words out, in a sealed frame, and a letter's outline is traced once. For a file opened or pasted; a scene keeps its own way (`sceneTextOut`).
  A `.tvf`, a saved SVG, a link and a copy keep groups, and the one inside each (the same day, Tom: "yes, work on groups next"; Groups that are saved, there): code
  that writes shapes out or reads them in goes through `groupsSaid`, `groupsFrom` and `groupsSet`.
  A label can be typed over (the same day, Tom: "yes", to words that can be edited next; Words typed over, there): its first shape
  has `sp.typed`, what it was typed as, and `retypeLabel` has the browser set it again. Code that copies, moves, saves or
  reads shapes carries it as it does `eff`: `typedMoved` for a move, `typedFrom` for what comes from outside. A word of the text tool's is said the
  same way in a file and a link (29 Dec 2026, Tom: "work on retyping words next"; Typed words, saved, there): `wordTyped`. Made exact it is a label too (A word made exact, there).
  A saved SVG has the words over their letters, as text nobody sees (the same day, Tom: "yes, merge 235 and add the invisible text";
  Words over their letters, there): `wordsOver`, `svgWordsOut.over`, marked `data-tvf-over`, which whatever reads an SVG here passes over.
  One that a file holds by its start is taken for centred where it is in the middle of its box (`labelCentred`), but not in a column whose words begin where it
  does (31 Dec 2026, Tom: "yes"; Words retyped in a table, there).
  A box is fitted to the words on it only when asked (the same day, Tom: "yes, add the fit button"; A box fitted to its words, there):
  `fitBoxToWords`, from "Fit box" in the selection's strip and the text tool's. No box is resized by itself.
  Words retyped too long for their box are made smaller and stay in it (30 Dec 2026, Tom: "fix long labels next"; Long labels, there): `typed.s` and
  `textMeta.s` say how many times, and with fewer words, or by Fit box (`wordsGrown`), they are as large as they were.
  A double-click on words opens them, whatever is behind them (the same day, Tom: "fix the double-click next"; Words clicked twice, there): its second press
  stays on the words (`wordsAgain`), and it takes a corner off only where that press took hold of one (`pressFree`).
  A box that is moved does take its words, what is drawn on it and the ends of its arrows with it (29 Dec 2026, Tom: "yes, make boxes
  carry their words and arrows"; A box carries its words and arrows, there): `carryPlan`, from `mapActive`; the switch is `state.boxCarry`.
  Lines of words close under each other stay as far apart when their box is resized (30 Dec 2026, Tom: "fix the drifting lines next"; Lines that stay
  together, there): `linesHeld`.
  In a sequence diagram the line down from a box goes with it, upright, with what is on it, and the messages stay level (the same day, Tom: "fix the
  sequence diagrams next"; Sequence diagrams, there): LIFELINES, in `carryPlan`.
  A small shape at the end of a line is its arrowhead: it goes with the box it points at and turns with the line (the same day, Tom: "fix the arrows next";
  Arrowheads drawn as shapes, there): HEADS DRAWN AS SHAPES, in `carryPlan`.
  Words beside an arrow go with the nearest of all lines, one that stays too (31 Dec 2026, "yes"; Whose words they are, there): WHOSE WORDS THEY
  ARE, in `carryPlan`.
  What a press on a diagram takes, and which arrows that stop short of a box are on it (30 Dec 2026, Tom: "yes, try the ten diagrams next";
  Ten real diagrams, there): `shapesUnder` is the one test of what is under a place, and `findShapeAt` is the first of it.
  A name that stands free on a frame is dragged by itself, between its letters too; a frame's title takes the frame, and a box's words the box (the
  same day, Tom: "Fix the dragged names"; Names dragged by themselves, there): `onFrame`, `nameUnder`.
  Copied, cut or deleted it takes what is on it, and no arrow that comes to it (the same day, Tom: "yes, do copy and delete next"): `selectedAndOnIt`.
  Resized or turned it takes the rest along too, its words as large as they were (the same day, Tom: "Do resize and turn next"): `placeOfWords`.
  Resized by itself a shape keeps its outline as thick, and its shadow as large, as they were; a group, or several selected, grow as a picture
  does, lines and all (30 Dec 2026, Tom: "yes"; A box resized keeps its outline, there): `mapIndices`, its `keeps`. Its round corners stay as
  round, and an icon on it keeps its size (the same day; Icons and round corners, there): `roundCorners`, `picturesOn`.
  Its shadow, where a file draws that as a shape of its own, goes with it whatever is done to it (31 Dec 2026, Tom: "yes"; Shadows drawn as
  shapes, there): `shadowsOf`. So do words that a file keeps as a shape for each letter, told by how they stand (the same day, "yes"; Words saved
  as outlines, there): `looseWords`.
  A table whose rows or cells are boxes goes whole when one of them is dragged, and a row tapped first by itself (the same day, "yes"; Tables that
  move as one, there): `tableOf`.
  A drag from a corner of an upright rectangle resizes it, and a corner pressed first moves by itself (30 Dec 2026, Tom: "yes, make dragging
  a corner resize the box"; A box is resized by its corners, there), and so does a drag from anywhere along a side (the same day, "yes, make
  the sides resize too"), which is pushed on any other shape: `boxGripAt`, `isBox`.
  Words typed on a box stand in its middle, no larger than it has room for and as large as those on other boxes, and the ends of a line go onto
  the outline of the shapes they are put down by (30 Dec 2026, Tom: "yes, work on diagrams made from scratch next"; Diagrams made from
  scratch, there): `wordsFit`, `tiedEnds`. Words too long for their box are broken over lines (the same day, "yes, work on breaking long words
  over lines next"; Words over several lines, there): `waysToBreak`, `linesAgain`; `textMeta.text` is what was typed, `.lines` how it stands.
  A line drawn into a drawing looks like its commonest arrows, or like one selected when the line tool is opened (the same day, "yes, merge
  274 when green and work on new arrows next"; New arrows, there): `lineToolOpened`, `lineLook`, `lineCfg`. So do new shapes and new words
  (31 Dec 2026, Tom: "yes"; New boxes and words, there): `shapeToolOpened`, `shapePaint`, `textToolOpened`, and `inkAt`, which keeps words readable.
  A file's own page, the sheet that its drawing is on, grows to hold what is put past its edge (the same day, "yes"; The page grows, there):
  `pageGrows`, asked in `pushHistory`, and `ownPage`.
  A label of an opened file, retyped, is broken in the same way (`labelBroken`; Labels over several lines, there): in `typed.l` a line's `j` says that it
  was broken there and not typed so.
- `tvf-reader.js`: **the `.tvf` reader** (12 Nov 2026): `parseTvfText`, a curve file's text in, its
  curves' leaves out, cut from the editor unchanged and at its indent. It reads only its text, so it
  runs under Node too (it exports `parseTvfText`). An exact shape is saved by its corners alone, `TVF 0 1 2` and no rows
  (`papers/tvf.md` §2.9, 25 Dec 2026, Tom: "yes, leave out the redundant leaves"), and `tvfLeavesOf` makes the leaves for whoever
  goes by them; the gallery's pages carry a copy (`npm run sync`). A shape a file has many of, as a letter, is said once and drawn as copies
  (§2.16, 27 Dec 2026, Tom: "store each letter once in tvf next"): code that reads a `.tvf`'s text itself begins with `tvfWhole(text)`, which writes the copies out,
  and code that writes one goes through `tvfBlocks`, whose pieces stand only together (Letters said once, there). The editor writes only what a reader would not take without being told
  (the same day, Tom: "tighten the TVF format next"; What goes without saying, there): a filled shape that says nothing of a line has none. Its corners
  are as fine as its size asks (`tvfPlaces`; 26 Dec 2026, How fine the numbers are, there), so shapes that touch are laid on each other before they are
  combined (`ringsLaidOn`; `docs/animation.md`, Shapes that touch). One made leaves, a line too, is saved by its corners and the leaves that were pushed (`push`, §2.9; the same day, Tom: "yes, build saving only the pushed leaves next"): it keeps what it was as `sp.base`, and code that writes `sp.leafX` anew has to carry that along or set it null, and a tool that moves a line's leaves moves the two on one place together (`isLine`, `leafPairs`, `lineBack`; Pushed leaves, there). One with holes made leaves is its outline and its holes side by side in `state.subpaths`, one shape by `sp.ring` (the same day, Tom: "work on holes next"): ask `isFrozen(sp)` for a group and `shapesIn(indices)` for how many (Shapes with holes, there). A word's leaves and a donut's are saved as shapes with holes too, by which ring lies in which (`tvfSaid`, `ringsNested`; the same day, Tom: "yes, fix words and donuts next"). In a live morph the pushes go from key to key (`run.push`, `key.own`, `key.p`, from which the keys' corners are worked out: code that writes one calls `morphKeysNew`; the same day, Tom: "work on pushes that move over time next"). A filled SVG path whose line is left open is two shapes, the fill and the line (Lines left open, there). Files with both still open, by the `leafsum` rule. A row tagged `#meta ends:mirror` or `chord` (an open curve,
  `papers/tvf.md` §2.11) comes out as itself and its mirror image, 2N leaves (25 Dec 2026). The editor writes the tag too (the same day, Tom:
  "yes, make draw save open curves with the tag"): `encodeSubpathAsTVF` asks `openEndsOf` whether the leaves run out and
  back, and writes half of them if so. A curve has as many leaves as its
  rows hold (§2.1; the same day, Tom: "fix the reader"): x and y rows of one length are believed over the header, and rows of
  different lengths are refused. What the editor does with the curves
  (`tvfFitToWorld`, the exact corners a file carries) stays in the page. `npm test` fails if
  `draw.html` grows its own copy.
- `tvf-rows.js`: **rows that are signals** (25 Dec 2026, Tom: "add the tag"): the reference for the `ends` tag of
  `papers/tvf.md` §2.11. It writes and reads rows of any number of channels, with cascade levels, and reads one at any
  place along it, in slopes. It uses the library's kernel (load it after `tvf-core.js`); no page loads it yet, and
  `npm test` (unit) checks it.
- `parts/`: **blocks of the editor's own script** (12 Nov 2026), each cut out line for line: `ai-panel.js`
  (the AI popover, `apiCall`, the prompts and `ANIM_MORPH_FIELDS`, `animApply`), `shapes-panel.js`,
  `bucket-picker.js`, `scene-link.js` (`openScene`, `applySceneMorphs`, `sceneOfEditor`), `timeline.js` (the
  morph bar's timeline), `morph-strip.js` (a morph's own settings), `appearance-panel.js`, `text-panel.js`,
  `shape-link.js` (`#tvf=`) and `morph-engine.js` (the morph engine, below). A file hands
  its code over as `(window.TVF_PARTS = …)[name] = function () { … }`; the page names it in a
  `<script src>` above its own script and runs it where the block stood (`partRun(name)`, PARTS OF THE
  EDITOR IN parts/), by a direct `eval` inside the editor's closure, so the code reads every editor name
  and runs at the same point of the start as it did. Edit them as the editor. A block can move there
  when it is one function run once at the start whose names nothing else in the page uses.
  **The morph engine** (`parts/morph-engine.js`, 4,300 lines from MORPH: THE ONE OPERATION THE FORMAT IS BUILT FOR to
  THE MORPH'S OWN SETTINGS, IN THE EDITOR) is the one the page calls into: its function ends by returning the
  names something outside it uses (the page, another part, a lab), and the page takes them where it stood, `var { … } = partRun('morph-engine');`
  (a `var`: the first frames ask `_morphReady` before that line runs). A name of the engine's used outside it goes in
  both lists; `npm test` (labs) fails when the two differ or a name used outside is in neither. `npm run player` reads the engine's lines from the
  file, put back where the page takes them. `partRun` returns what a part's function returns; the other twelve
  return nothing. `shapes-panel.js` is the builder alone since the Shapes popover went (13 Nov 2026). The AI panel must run at the
  start: it takes the sign-in redirect's token from the address (`captureRedirect`) and sets the hooks the scene
  link reads (`__animOutline`, `__sceneBoxOf`); it costs 2 to 4 ms there, so it is not worth deferring.
- `ball.html`: **two textured balls that roll** (27 Dec 2026, Tom: "start with the texture fills, then the ball"; 28 Dec, "Add a second ball"): seen from above on a
  table, rolled with a finger and into each other; the buttons dress the one touched last, which has a gold ring, and the last button is slow motion. Each leaves a trail, red where it slid and pale where it rolled. `pool-engine.js` moves them, wander's file word for word (wander's is the source; `node tests/pool-sync.mjs`
  compares the two files), and `tvf-core.js` reads the textures in slopes. A turn is four numbers, the texture 64 by 32 points whose rows and
  columns are both loops, so the poles are no edge. Everything is a ratio of the ball's radius and nothing calls a sine; the comment at its top says how.
  A texture made in draw comes in the address ("Roll it on a ball", `ballLink` in `draw.html`; `docs/animation.md`, Textures).
  Tested in `tests/gallery.mjs` and, with draw's textures, `tests/exact.mjs`.
- `tools/measure-ratios.mjs`, output in `tools/measure-ratios.txt`: **ratios against angles** (28 Dec 2026, Tom: "yes, start the AI test"):
  what a language model says happens next on a pool table, written in units or ratios and by an angle or a pair, marked by
  `pool-engine.js`. Ratios were not shown to be easier for a model; working it out was what helped. A run costs tokens, about three
  times its planned calls.
- `index.html`: forwards `/draw/` to `draw.html`, keeping `?lab=` and `?bucket=`.
- `labs/` and `labs.html`: every lab group in the drawer is a file in `labs/`, loaded on the
  first press of its button (`LAB_FILES` in the editor maps a lab's data-code to its file) and
  evaluated inside the editor's closure, so its code reads every editor name. `labs.html` lists
  them and is **generated**. Code several labs share (`makeRng`) and code copied
  elsewhere stays in the editor. Moving, adding or removing a lab: `docs/labs.md`. (28 of the 79 labs were removed on
  28 Dec 2026, Tom: "let's start removing some of the labs"; what they found is still in `papers/labs.md`.)
- `player/`: **the TVF player**. `tvf-player.js` plays a `.tvfs` scene on a canvas and is
  **generated**: its engine is the editor's own morph code taken by name, between a shim and
  `player/runtime.js` (the part to edit, with `player/lottie.js`). `player/examples/` and
  `player/interactive/` hold scenes, also **generated**. The format is `papers/tvf.md` §2.10.
- `gallery/`: thirty-one teaching pages, `playground.html`, `inspect.html`, the front page
  `index.html`, `style.css` (every page's styles, and `labs.html`'s: change the look there,
  once) and `tvf.js` (the library as an ES module, **generated**). Each page bundles its
  JavaScript so it opens from disk as one file, so the pages carry **copies** of what they
  share: see below.
- `papers/` and `papers.html`: the owner's papers and their reader (below).
- `docs/`: the notes above. `tests/`: the smoke test, in eight parts (Testing, below). `tools/`: the
  generators and measures.

## Generated and copied: what to run
Nothing here is edited by hand in its generated form; `npm test` fails when one is stale.

| After changing | Run | It writes |
| --- | --- | --- |
| a lab's button, heading or description in `draw.html` | `npm run labs` | `labs.html` |
| the morph engine (`parts/morph-engine.js`, and what it takes from `draw.html`), or `player/runtime.js` | `npm run player` | `player/tvf-player.js` |
| an example in `gallery/animated.html`, the scene link, the `.tvfs` writer | `npm run examples` (`-- id …` for some) | `player/examples/*.tvfs`, `index.json` |
| `player/lottie.js` or an interactive example | `node tools/write-interactive.mjs` | `player/interactive/` |
| anything the gallery pages share (next list), or the order of the pages | `npm run sync` | every copy, from its source |
| not sure which | `npm run build` (`-- --all` for the two that need a browser) | all of the above, in order |

**The copies** (`tools/sync.mjs`; `npm run sync -- --check` writes nothing and names what differs):
- the library (`const TVF = (function` … `})();`): edit it in `gallery/gallery.html`; it goes to
  every gallery page and the playground, and to `gallery/tvf.js` as a module.
- the rest of the bundle (through the FORMAT module) and the tile code (from `// The loop a
  tile's strip` to `async function copyText`): edit in `gallery/gallery.html`; they go to the
  other eight shape pages (snowflakes, radiolaria, width, landscape, growth, assemblies,
  letters, tiles).
- the `.tvf` reader (`curveRows`, `cornerRows`, `fromTVF`): edit it in `gallery/gallery.html`; it goes to every page that reads
  a `.tvf`, without `fromTVF` to `levels.html` and `inspect.html`, whose `parseTvf` is over the other two. `tvfLeavesOf`, above
  them, is `tvf-reader.js`'s: edit it there. It keeps
  `tvf-reader.js`'s rules (a miscount, the `ends` tag), and `tests/unit.mjs` holds the two together, so a rule changed
  in one is changed in both.
- the animated examples (from `// ── THE EXAMPLES` up to `// the settings as one line`): edit in
  `gallery/animated.html`; they go to `gallery/embedded.html` between its markers.
- the depth code (`DEPTH`, `fmtSig`, `rungOfRow`, `depthToTVF`, `depthFromTVF`,
  `depthLearnedFacing`, `depthEnterWhereNeeded`, `wlsSlopeRow`, `wlsSolve`, `depthEnterFlat`,
  `depthEnterFlatWalls`): edit in `draw.html`; it goes to `gallery/inspect.html`, `depth.html`
  and `standpoint.html` between their `// >>> copied from draw.html` markers, with `WLS_K`, the
  constant beside them.
- the order of the pages: the order of the cards in `gallery/index.html`. From it come the cards'
  numbers, each page's "N of 31" crumb and the address its next link points at (a next link's
  words are the page's own: when its address is changed the run says so, to look at them).

**Written by hand, and checked:**
- `gallery/index.html`'s cards and thumbnails: adding or renaming a page means writing its card,
  and reordering means moving the card (then `npm run sync`).
- `papers.html`'s `PAPERS` list: a new paper needs an entry.
- A gallery note's link into a paper, `<a class="paper" href="../papers.html#paper:heading-id">`:
  the test opens each, so retitling a section in a paper means updating the links.
- `SVG_VERSION` in `animated.html` (and its copy): raise it when the animated SVG export changes
  what it writes, or visitors keep old pictures from their browser's cache.

**One vocabulary, several places.** A field added to the scene link belongs in
`applySceneMorphs` (reading) and `sceneOfEditor` (writing), both in `parts/scene-link.js`,
`ANIM_MORPH_FIELDS` (the AI's prompts, in `parts/ai-panel.js`) and, where a scene file should carry it, the `.tvfs` writer and `player/runtime.js`.

**An explainer from files** (16 Nov 2026, Tom: "each file is a beat and user just imports them to a compiler as a set of
files with natural sort order"; AN EXPLAINER FROM FILES in `parts/scene-link.js`, `docs/explainers.md`): the menu's
**add files to an explainer…** (`#bMenuExplainer`, `#fExplainer`; each choice adds to the files gathered, `explainTray`, and compiles them all, since a phone's chooser gives one file to a tap; **new explainer** empties it) or `npm run explainer -- <folder> [--out f.tvfs]`
(`tools/compile-explainer.mjs`, which drives the editor as `npm run examples` does) takes a set of `.svg` files, a beat
each in the natural order of their names, worded by a `.md` or `.txt` of the same name (or the svg's `<desc>`), and
makes one scene: each drawing morphs into the next (`explainerCompile`, whose `plan` runs inside `openScene` once the
shapes are in; `window.__explainer`). A shape finds its partner in the next file by its name (an element's `id` or
`<title>`), then by order among the like; a new rule of pairing goes there.

**A scene composed in code** (18 Nov 2026, Tom: "Tvf is better at composing a flow of animations with code", "Let's keep
pushing TVF into larger situations"; `tvf-flow.js`, `docs/explainers.md`): `TVF_FLOW.flow()` is the way to write a new
scene in code. Things have poses (`shape(name, [svg, …])`); a beat says what happens in seconds from a cursor
(`show`, `go`, `move` to another place with no other pose, `act` for a motion the editor computes, `hide`, `wait`,
`look` and `follow` for the camera, with `together` and `stagger`), and
`[words](name, name)` in its text lights those things (a `group` names several). `build()` gives `{ name, svg, scene }`, what a SHOWPIECE is, and the library keeps the rules below (an
`in` on every clip, a pose held between moves and to the end, `#lit:` by name), refusing what could not be played.
A flow is a script in `flows/` whose default export takes the library; `npm run flow -- flows/x.mjs` opens it in the
editor and writes `flows/x.tvfs` (**generated**; `npm test`, motion, fails when it is stale). `tvf-flow.js` reads
nothing but what it is given and runs under Node; `npm run test:unit` checks its arithmetic. A new thing a flow can
say is added there, with a check, not worked out again in a scene. A move said more than once is given a name there (`F.define`;
`reveal`, `relay`, `leave` and `swap` come with it). `flow.html` is the playground: a script typed, the scene played,
through the hidden editor (`draw.html?embed=1`); a flow in `flows/` is offered in its list (`FLOWS` in the page). Its **write it** asks Claude for a flow (`SYS`
there is the library's brief: a word added to the library is added to it) and sends a refusal back to be put right;
every script runs in a frame of no origin, since one may be unread. It plays the scene with the player and waits at each beat
(the embed sends the scene file when asked, `want: 'tvfs'`). A flow may use the curve library (`globalThis.TVF_CORE`;
`tools/flow-env.mjs` sets it and the library up under Node, and a check that imports a flow calls it first).
A flow's `move` and `follow` say places in the drawing's units and the editor turns them to a shape's size (`units: 'svg'` on a slide, `by` on a camera's `fit` key; `sceneSlideIn`, `sceneCameraIn` in `parts/scene-link.js`), so the library measures no shape: keep it so. `flows/algebra.mjs` moves words. An equation is laid out by `F.terms` (a thing a term, widths from `widthOf`'s table of the common sans-serif's advances; `L.to`, `L.after`, `L.add`), not by positions set by eye.
**`slide`** is the editor's motion for a place without a pose (19 Nov 2026, `parts/morph-engine.js`): a new kind of
motion goes in `MORPH_MOTIONS`, `morphMotionOk`, `morphMotionMap` and `ANIM_MORPH_FIELDS`, then `npm run player`. `flows/breath.mjs` is the gallery's old
`breath` said again, and motion compares it move for move with that scene as it stood (`tests/fixtures/breath-scene.json`):
a change to either that makes them differ fails it.

**Making a scene or an explainer** (the rules found making them; the rest is in
`docs/explainers.md`): a new example is an entry in `EXAMPLES` or `SHOWPIECES` and an id in
`SECTIONS`; an explainer is also an entry in `explained.html`'s `EXPLAINERS`, which holds only what explains this
format since 24 Dec 2026 (Tom: "retire them.", the nineteen written from wander's essays). A clip plays its
keys from the first key's time to the last's across its window, so give the last key again at
the window's end where a pose is to hold. A morph that must hold between keys needs
`straight`. A clip holds its first pose before its window: a thing not to be seen until it
starts needs an `in`. A scene opens exact however many shapes it has (since 25 Dec 2026; past 150 it opened as
leaves). A scene draws its morphs in the order their first keys stand in its svg. A
beat's `#lit:` indices are the morph list's order: add morphs through a helper that names
them. The editor says a scene's quiet fallbacks aloud (`window.__sceneWarnings`).

## The papers
- `papers/`: the owner's papers as Markdown, the source of the theory: `tvf.md` (the format
  specification), `tb_algebra.md` (the Tangent Bridge theorem), `tb_spectral.md` (its spectral companion, §§17–22) and
  `tb_spectral_notes.md` (§23, preliminary), and `labs.md` (28 Oct 2026: every lab run again and read back, what
  it found, its classical names, what looks new, the faults the run found; regenerate its numbers with
  `tools/run-labs.mjs` when a lab changes). `tvf.md`'s figures on photographs come from
  `tools/measure-photos.py` (Python; its header says how to run it and where the photos are), whose output is kept in
  `tools/measure-photos.txt` (24 Dec 2026, Tom: "run the photo test"); its figures on recorded sound from
  `tools/measure-audio.py`, the same way, output in `tools/measure-audio.txt` (25 Dec 2026, Tom: "yes, fix the passage and
  run the audio test"; it fetches its recordings), and on smooth curves from `tools/measure-smooth.py`, output in `tools/measure-smooth.txt`
  (25 Dec 2026, Tom: "yes, merge 179 and correct the claim"); and its figures on what a language model
  makes of a shape as text from `tools/measure-reasoning.mjs`, output in `tools/measure-reasoning.txt` (25 Dec 2026, Tom:
  "run the reasoning test"; it calls the `claude` command line, so a run costs tokens), and on what one writes from nothing
  from `tools/measure-writing.mjs`, output in `tools/measure-writing.txt` (25 Dec 2026, Tom: "yes, run the writing test"; the same). Its
  figures on blending two drawings come from `tools/measure-blending.mjs`, output in `tools/measure-blending.txt` (25 Dec
  2026, Tom: "yes, run the blending test against SVG"; its header names the packages it needs, and the judge costs tokens). Replace a file when the owner sends a new revision.
  Claude may edit them too, in their voice: when a change here builds or measures something a
  paper lists as open, say so in the paper (its status section and a dated revision line).
  `papers/archive/` holds what has been replaced, as it was, a note at its top saying by what, and is not revised:
  `tb_classical.md`, the theorem's earlier presentation (29 Dec 2026, Tom: "yes, archive tb_classical and fix the other
  papers"); `papers.html` opens an old link to it at `tb_algebra.md`, whose sections have the same numbers.
  **The words** are those of 28 Oct 2026 (Tom: "it uses terms like atom that have been long abandoned"), older than wander's
  *Reads and Writes*, whose rulings leave "sweep" and "corner" standing in these papers. `tb_algebra.md`'s section "How the
  words read now" sets the two side by side (29 Dec 2026): in new text here do not say that a read holds, counts or computes
  anything, that the relation space lies on a circle, or that the halving by two is forced (it follows from cutting at the
  corner, §2.4). The words of October:
  **leaves** for the places read (never atoms), the **sweep** for the interval of ratios, the **reader** and the
  **writer** (not the bounded observer, the spectator or the surveyor), **levels** (not rungs or octaves), the
  **corner** (π/4) and the **horizon** (π/2), the reader's **unit circle** (not the virtual circle), the
  **reconstruction** (not the presentation), the reader's and the writer's (not inside and outside). Other papers
  are cited by their own titles (*The Observation Atom* keeps its name).
  The **sweep** is H to V, with an **outside face** and an **inside face**, Ω and 1/Ω, inverses whose product is 1, which
  has no facing (19 Nov 2026, Tom; `flows/sweep.mjs`, `docs/tvf-notes.md`). "Inscribed" and "central" are the writer's
  names for the pair ("not wrong, just that they are dhv"): keep them where a writer speaks, and of a reader say the
  sweep and its faces, with no angle and no trig.
  Since 29 Oct 2026 (Tom: "update the tb paper with new wander framing") the Tangent Bridge paper follows
  wander's *Observation from Somewhere* where it touches it (since archived there; what §15.2 takes from it is now in
  *Reads and Writes* §10): the Cauchy is the one **rotation-invariant** law, the
  Möbius maps carrying its family into itself (never "the unique Möbius-invariant distribution": no probability law
  is); the leaf positions are **addresses** and $F$'s values there the **payload**; and §15.2's pan × tilt torus is a
  parametrization whose even grid is not the uniform measure on directions (on an octant $v \le h$ 0.34258 against
  ½, the near field 0.23263 against ⅓), with turns of space not commuting and the plane's one law parting on $S^2$.
  The editor's and the gallery's words follow (28 Oct 2026, Tom: "yes"): what draw.html called an atom is a **leaf**
  where it meant a place read, a **reader** where it meant one of the labs' instruments (the radial, angular and area
  readers; the two- and three-reader tests), a **quarter** where it meant a quarter-turn of the line of sight (the
  overlay and the glyph that used the last two words went with the edit view's instruments, 29 Dec 2026). The plot
  parser's grammar term keeps the old word, and so does `tvf-core.js`'s one comment (3d and games copy it unchanged).
- `papers.html`: the index of `papers/` and a reader for them (`#tvf` opens one, `#tvf:heading-id`
  at a section). Its `PAPERS` list is written by hand: a new paper needs an entry, or `npm test`
  fails. The renderer is its own small one, written for these files: TeX is lifted out before
  anything else, typeset by KaTeX from cdnjs when that loads and shown as source when it does not.

## Links between the pages
- `draw.html#tvf=<payload>` opens curves in the editor; the format is documented at "THE
  SHAPE DEEP LINK" in `draw.html` (its code is `parts/shape-link.js`). The gallery edit buttons write it, and so does the
  inspector; the editor's "inspect the selection" writes the same payload to
  `gallery/inspect.html#tvf=…`. New fields go after the curves, so older readers ignore them.
- `gallery/<page>.html#tile=<slug>&<dial>=<value>` opens a tile at given settings.

## Shared with 3d and games: change with care
The 3d repo copies three blocks **verbatim**:
1. the curve library, from `tvf-core.js` (from its first line to the end of the
   `const tvf = (function(){ … })();` IIFE)
2. the SVG importer, from `svg-import.js` (from `NON_RENDERING_CONTAINERS` through `smoothDrawPts`,
   including `parseSvgToPolyline`; in `draw.html` until 12 Nov 2026, and moved with every line
   and its indent unchanged, so 3d's copy is still this text)
3. the `.tvf` reader, from `tvf-reader.js` (from its `TVF LOAD` heading through the end of
   `parseTvfText`; in `draw.html` until 12 Nov 2026, moved the same way)

Nothing is copied out of `draw.html` itself any more: each block is a file, and its lines kept
their indent, so a copy is still that file's text. 3d runs a weekly "Draw sync" check that fails
once a block drifts from draw's `main`; it reads `draw.html`, `tvf-core.js`, `svg-import.js` and
`tvf-reader.js`. After changing any of the blocks here, copy the new version into 3d.html between
its `// >>> copied from draw.html` markers (a PR in the 3d repo), or tell the owner it needs doing.

The games repo copies two of them **verbatim** into `games.html` (since Oct 10, for mini golf's
moving paths, which are closed `.tvf` curves): the curve library (block 1, as `tvf-core`) and
the `.tvf` reader (block 3, as `tvf-reader`), between its `// >>> copied from draw.html, unchanged:
NAME` and `// <<< end of NAME` markers, inside its `TVF_CURVE` wrapper. Games has its own weekly
"Draw sync" check (`tests/draw-sync.mjs`, also run on every games PR) that fails once these drift
from draw's `main`. After changing either here, copy it into games.html as well (a PR in the games
repo), or tell the owner both copies need doing.

The `.tvf` curve format (`TVF N 1 2`, `#meta` lines, then one row of x and one
row of y leaf values) is read by 3d and games too, and games writes it (a path saved from mini
golf, with `#meta source:minigolf`, which draw should keep ignoring or carrying through). Change it
compatibly.

## Other details
- The AI button talks to the `login.tangent.workers.dev` gateway (the page holds
  no API key).
- The bucket picker reads from `flare.tangent.workers.dev`; draw only reads from
  flare, never writes.
- The top bar's buttons are 52px on touch and narrow windows (the other bars' 42). They and the edit view's bar show
  a short name under them on hover or while held, and on touch a shape's tile shows its title when pressed (13 Nov
  2026, THE BUTTONS SAY THEIR NAMES, `NAMES` in `draw.html`): a new button on either bar needs an entry there, or
  `npm test` (editor) fails; its `title` stays the longer account.
- The strip at the foot says one of several things (13 Nov 2026, THE STRIP ADDS SHAPES TOO and THE STRIP SAYS ONE OF
  SEVERAL THINGS in `draw.html`, `MODES`): the Shapes button on the top bar (`#bAddStrip`, the old button's glyph and
  name, its popover gone) turns it to the library of shapes, and Fill, Outline, Align, Order and Build to theirs, each on a ring of its
  own (`makeRing`; Arrows too, since 14 Nov 2026), the button lit as the grid's is when on (`.active`, and `aria-pressed`) while it shows. A tile of Fill, Outline, Align or Order clicks the
  popover button it mirrors, so those panels stay the code that acts; the colour rings' first tile opens the panel's
  sliders. The drawing's strip only steps aside (`body.adding`, `body.dataset.strip`); the strip hides in the edit view
  and while a morph is live. A library tile dragged down out of the strip (up, until 22 Dec 2026) and dropped on the
  drawing is placed there (`addPrimitive(key, at)`; the ring lets go through `__ringHeld`). `__strip.open(mode)` and `__strip.mode` for tests. Those buttons lead the top ring
  (`STRIP_FIRST`, moved to the front before the ring is built) and it opens turned to its second, so a phone shows Shapes, Draw and
  Fill at once; a phone test that needs another top-bar button in view has to turn the ring to it.
- The button rings are the games page's ring, read from one vantage (27 Nov 2026, Tom: "the two ring works very well, ithe
  should be used by default. draw repos uses the old ring. update it to the new ring."; THE RING READ FROM ONE VANTAGE at
  `makeRing`): every bar made by `makeRing` (the top bar, the edit view's footer, each strip mode, the animation's chips)
  lays chip k at d = k − f from the focus f, on the line chart x = s/(1 + |s|) with s = d/H (no square root, no trig, the
  strip's ends the horizon until 1 Dec 2026, see the foot's item below), each chip drawn smaller as its room shrinks (`--ring-s`), and is a plain
  centred row, nothing turning, whenever the chips' own widths fit side by side. `focus(i)` and `__ring.focus` are in chips;
  `__ring.angle` is kept as a name for the same number. The shape browser follows the same law since the same day (Tom:
  "update the shape browser to the new ring to."; THE SHAPE BROWSER IS THE RING READ FROM ONE VANTAGE TOO at `currentAngle`):
  `layoutCarousel` still pools its tiles, but `currentAngle` is its focus in entries, a drag keeps the tile under the finger
  (`browseDrag`), and it lies as a row whenever its tiles fit side by side (`stripFits`).
  The bars' ring is on the Cauchy again (7 Dec 2026, Tom: "Switch to use cauchy in the toolbars in all applications, create
  an array of buttons.      The array of buttons is the physics."; THE CAUCHY'S TURN at `RING_CAUCHY`, THE CAUCHY IS THE STAGE
  in `makeRing`): where a bar turns, chip k stands at the turn (k − f)·π/n, laid by its slope, x = P·s, at full size; the
  slopes by tangent addition from one tan(π/n) a layout, a drag read back by one arctangent; a chip past the strip's ends is
  off until turned to. What the item above says of the line chart and the chips drawn smaller describes 27 Nov to 7 Dec for
  the bars; the row, the drag and the throw stand. The ring holds its chips as an array (`buttons`): the play on the
  Cauchy's stage. The shape browser is on the Cauchy too (8 Dec 2026, Tom: "What about the shape bar"; THE SHAPE BAR IS ON
  THE CAUCHY TOO at `currentAngle`, `browseSlopes`, `browseChipsAt`): entry e at the turn (e − f)·π/n by its slope, full size,
  a tile wholly past the strip's end not drawn; `BROWSE_LINE` is gone.
  The bars' ring is a true embedded reader (1 Jan 2027, Tom: "could we rewrite the toolbar as a true embedded reader"; asked
  whether it should go into draw in place of its toolbar: "yes.   use the shv toolbar as the worked example"; THE RING IS A TRUE
  EMBEDDED READER at `RING_SHV`, after wander's `shv-toolbar.html`): the same places by tangent addition alone, its one tangent
  found by halving, no π and no arctangent; the state is `k0` and `u` (the chip nearest the focus and its slope), a drag, the
  wheel and a throw compose slopes (`turn`), and `focus`/`angle` in chips are worked out only when asked (`focusOut`,
  `focusIn`). `window.__ringShv` for checks. The shape browser (`browseSlopes`) is not changed and still names π.
  It wraps around as the bars do, and stays so: for an hour on 24 Dec 2026 a crowded drawing's strip was even slots with the
  far shapes in stacks at each end, standing still while the tiles near the middle slid under them (after wander's
  `two-toolbars.html`), and it was taken out (Tom: "the shape toolbar is broken, it does not wrap around like the other
  toolbars"). A tile that turns off one end comes in at the other, every tile moves, and nothing at the ends stands still.
- The top bar holds the options and the strip at the foot their values (13 Nov 2026, Tom: "keep the options in the header
  and the footer is just for the values of that option"): Fill, Outline, Align, Order, Merge and Name stay on the
  top bar. Group left it (14 Nov 2026: "remove the group button in the top toolbar"): it is the selection strip's tile, and
  `#bGroup` is kept hidden in `#topButtonsHeld`, still the code that acts. Plot a formula (`#bPlot`) left it too
  (15 Nov 2026, Tom: "Remove plot a formula and play the shape"), held the same way: plotted shapes still open and a
  double-click on one still opens its formula; its code stays because scenes, explainers and the checks' `__plot` use
  it. Play the shape is deleted outright (the same day, "6"): the button, `#playPop` and the audio code (the tone
  walk, the playhead, a wav-born shape's playback); opening a sound as a ring went on 29 Dec 2026. Generate with AI (`#bAi`) and Reading (`#bRead`) are the
  menu's (the same day: "Move generate with ai to the menu. Move reading to the menu."): held off the bar likewise, pressed
  by the menu's `#bMenuAi` and `#bMenuRead`, their panels standing under the menu's button (`placePop`). A top-bar button is lit (`.pop-open`, styled as `.active`) while the popover it opened is up.
- Arrange to grid is the strip's (15 Nov 2026, ARRANGE TO GRID IS THE STRIP'S; Tom: "can you move arrange to grid panel
  to the footer?"): `#bArrangeOpen` turns the strip to `MODES.arrange` (Arrange, fill cells, fit screen, expand), each
  tile setting the panel's control (`#bArrange`, `#tArrangeFit`, `#selArrangeExtent`); the cell's size and the captions,
  typed in, were behind the first tile; since "2" the same day there is no panel: the cell is the automatic one and
  the captions are three tiles (none, names, names · leaves; `#inArrangeTags`).
- The lock is on the top bar's ring (15 Nov 2026, THE LOCK IS ON THE BAR; Tom: "the lock button on top should be moved
  on to the toolbar, not fixed at the upper left"): `#bLock` is moved to the front of `.topbar .controls` before the
  ring is made, so it turns with the others (only the menu's button is pinned now); the ring has the corner it stood in
  and opens turned to its third (`_topRing.focus(2)`), so a phone shows the lock, Shapes, Draw and Fill whole.
- The mirror lock is the strip's (the same day, THE MIRROR LOCK IS THE STRIP'S; "the mirror lock should use the bottom
  footer, not a drop down panel"): `#bTools` turns the strip to `MODES.tools` (mirror off, left · right, top · bottom,
  four-fold), each pressing the panel's own button, and then the array as six tiles, each a whole array made at once
  (row ×3, row ×6, column ×3, column ×6, ring ×6, ring ×12; they set `#arrMode`, `#arrCount`, `#arrDir` and press
  `#arrGo`); `#toolsPop` is not opened from the page. The button stays lit while the mirror is on (`MODES.tools.lit`). It is the
  Mirror button ("the mirror lock should keep the button on the main toolbar and use the footer for settings"): a
  mirror glyph, named Mirror in `NAMES`.
- The backgrounds are the strip's (15 Nov 2026, THE BACKGROUNDS ARE THE STRIP'S; Tom: "do the same for background
  grid. just have buttons for different backgrounds, no sliders needed"): `#bGrid` turns the strip to `MODES.grid`,
  six tiles, each a whole `state.grid` set at once through `window.__setGrid`: none, fine grid, grid, coarse grid,
  lines, dots. Dots is a third `state.grid.mode` (`drawGrid`, and the scene's restore keeps it). `#gridPop` is not
  opened from the page any more; the button stays lit while a background is on. After them the paper, dark or white (30 Dec 2026, THE
  PAPER; `docs/animation.md`, "white paper"): `state.paper`, kept in the autosave and in a scene link (`paper: 'white'`), no history
  frame. A file opened as the drawing chooses it (`paperOpened`). What is painted under or over the drawing takes the ground from
  `pageGround()` and faint marks from `paperInk(a)`, never a white or a `#08080a` of its own.
- The tour (15 Nov 2026, Tom: "tour the shapes option should close footer. space should turn the tour on/off. escape
  exits the tour. show the toolbars when the tour is over"): `tourStart` closes the strip's mode first (`__strip.open(null)`);
  space in the scene view, outside a box being typed in, starts a tour when none runs and pauses or resumes a running
  one ("space should pause the tour, not end it"); Escape ends it; and `tourStop` always shows the bars (`setChromeOff(false)`), however
  the tour ended and whether or not it was the tour that hid them. The arrows still step a running tour. Any press
  on the page ends it too ("touching the screen should end the tour and show the toolbars"), taken in the window's
  capture with the click that follows, so it selects nothing.
  The tour is on the bar (16 Nov 2026, THE TOUR IS ON THE BAR; Tom: "move tour the shapes to the toolbar, with next,
  first, prev, last, pause, start, speed, stop buttons"): `#bTourStrip` turns the strip to `MODES.tour`, eight tiles,
  each `tourDo(name)`; a tour run from that strip keeps the bars and the strip (`tourInStrip`), and a press on the
  strip is the tour's own, not the touch that ends it. A step with no tour running starts one. The speed
  (`TOUR_SPEEDS`, `tourSpeed`, kept between tours) scales the camera's closing and shortens the beat on each shape.
  The menu's line (`#bTour`) is hidden and still what the page presses; space's tour, with the strip elsewhere,
  still clears the page. `window.__tour` (`do`, `state`, `speed`) is for the checks.
- Generate with AI is on the bar (16 Nov 2026, GENERATE WITH AI IS ON THE BAR; Tom: "move generate with ai to the
  toolbar with settings in the footer"): `#bAi` is on the top bar again and turns the strip to `MODES.ai`, a tile for
  each of the panel's buttons (pressing the panel's own, so `parts/ai-panel.js` still acts and still says which are
  offered: a mode's `off(tile)` disables a tile), three tiles for where the result goes (`#aiMode`), one per model
  (`#aiModel`) and the account. The prompt's box, the status and the critique are moved into `#aiBar`, which stands
  above the strip while it is the AI's (`body[data-strip="ai"]`); `#aiPop` is not opened and the menu's line
  (`#bMenuAi`) is hidden. `window.__aiSync` is what the panel did when it opened. A new AI action is a tile there.
- The menu's button wears the standard chip too (the same day: "Menu button should follow standard button scheme").
- The lock is the menu's and off by default, and Fit to view left the bar (16 Nov 2026, THE LOCK IS THE MENU'S; Tom:
  "remove fit to view toolbar button", "Move lock to the menu. Lock is off by default"): `#bLock` and `#bFit` are held
  off the bar in `#topButtonsHeld`, still the code that acts (L and the fit's key work); the menu's `#bMenuLock`
  presses the lock and reads "lock the shapes" or "unlock the shapes". `state.locked` starts false everywhere (a
  touch device used to boot locked) and is saved as `lockedV4`. The top ring opens turned to its second again
  (`_topRing.focus(1.5)`: a phone shows Shapes, Draw, Fill, Outline). The edit view's lock (`#bLockEdit`, pinned at its bar's left end) is gone too (8 Dec 2026, Tom: "Lock icon should be removed from the toolbar."): no bar carries a lock; L and the menu's line toggle it. The ring runs under the menu's button (THE RING RUNS UNDER THE MENU'S BUTTON; "the back ground of the menu button should be transparent", then "I can't see the toolbar buttons underneath the menu button canvas. I see the main canvas"): the top strip runs the whole width, and `#gearBtn` is pinned over it at every width (`z-index: 300`, above the ring's 100), wearing the bar's own chip ("The menu button itself should have the same style as the buttons on the toolbar"), on the other buttons' line.
- Delete is on the bar (16 Nov 2026, DELETE IS ON THE BAR; Tom: "Add x delete button to toolbar"): `#bDelete`, an x
  after Paste, off with nothing selected; it and the Delete key both call `deleteSelection()` (a group selected is
  undone first, the next press removes the shapes).
- The lock wears the other buttons' chip (the same day: "locked toolbar button should have standerd color scheme"):
  plain when off, gold when on; only the menu's button and the edit view's pair keep the gold tint.
- A pinch zooms half as fast (the same day: "Pinch to zoom is to fast. Slow down by half"): `PINCH_GAIN` and the
  trackpad's `PINCH_WHEEL_GAIN` are 1.7 (they were 3.4).
- The name and the note are typed in the strip (15 Nov 2026, THE NAME AND THE NOTE ARE TYPED IN THE STRIP; "1"):
  `#bDesc` turns the strip to `MODES.desc`, a row of fields (`form: true`, no ring): `#spName`, `#spNote` and
  `#spMetaNote` themselves, moved out of `#descPop` the first time, so `parts/appearance-panel.js` still fills and
  commits them (`anyOpen` counts the `desc` strip). Build was already the strip's, and Text's retyping popover stays.
- One paint stroke is one undo (the same day, ONE STROKE, ONE UNDO; "5"): a stroke sets each shape's colour with
  `setSelectionFillColor` / `setSelectionStrokeColor` and takes one `pushHistory` when it ends.
- The selection's strip is asked for (15 Nov 2026, THE SELECTION'S STRIP IS ASKED FOR; Tom: "Selecting an object should
  not show the footer. Instead, Add a button to the toolbar to show the current selection footer bar"): selecting no
  longer turns the strip to mode `select`. The top bar's Selection button (`#bSelStrip`, `MODES.select.btn`, off while
  nothing is selected) does, lit while it shows; once up it follows the selection and goes when the selection does. The
  checks keep the old coming-by-itself (`window.__selAuto`, set by `tests/harness.mjs`; `__selStripWant` is false
  without it), so what the next item says of the strip turning "by itself" is true in the checks only.
  Several selected bring it by themselves (16 Nov 2026, SEVERAL SELECTED BRING THE SELECTION'S STRIP; Tom: "When multiple
  objects are selected, show the selection footer to let the user toggle the selection group"): when the selection
  changes to two shapes or more `selSync` turns the strip to `select` (not from a tool's strip); closed by hand it
  stays closed until the selection changes again.
- The selection's options are the strip's (13 Nov 2026, THE SELECTION'S OPTIONS ARE THE STRIP'S in `draw.html`; Tom, the
  same day, after taking it back: "when an object is selected, show its options in the footer"): with something selected
  and its frame up (under the lock too), the strip at the foot turns to mode `select` by itself: every one of
  `BOX_BUTTONS` as a tile, always all of them in the same order, disabled when its `show()` says no (Tom: "All buttons should be visible, just disabled when not available"), drawn by `drawBoxButton(b, hot, c)`
  into its own canvas and pressing `runBoxButton`. The exact/leaves switch was a toggle tile there; since 15 Nov 2026
  (Tom: "Move the leaves/exact button to a small toggle next to the rotate button on the top of the selection box") it
  is a small pill on the box, right of the rotate grip (`modeTogglePos`, `modeToggleAt`; `handleAt` answers `bt-mode`,
  under the lock too; `__box.button('bt-mode')` is its place in canvas pixels). The smoothing track stays under the box (`smoothTrack`; Tom: "The slider
  should be returned to the selection box"). It follows every
  `drawAll` (`__selStripSync`); `__box.button` (null for a disabled tile), `group` and `panelUp` answer for the strip.
  A change of what is selected (asked of the shapes, `spId`, not their indices, so Order's moves do not count) brings the
  selection's strip whatever mode held the strip, unless it came with a shape added (the library stays up for more;
  14 Nov 2026, "when select an object, show the selection footer"). Round and Corners are one tile (14 Nov 2026, Tom:
  "merge round corners and remove offset and knife"): `bt-roundoff` rounds a leaves shape off and opens the corners panel
  on an exact one, standing above the tile (`placePop`, as Fill's sliders do). Offset and the knife left the strip then and the code on 29 Dec 2026.
  Arrows is a drawing tool on the top bar, beside the shape tool (14 Nov 2026, Tom: "move the arrows to the main tool bar
  and show the arrows on bottom", then "the arrow tool should draw the line and the arrows"; THE ARROW TOOL): `#bArrows`,
  always enabled, turns the strip to `MODES.arrows` (the four choices as tiles, lit by `arrowCfg`: 0 none, 1 at the end,
  2 both, 3 at the start) and arms `arrowTool` while that mode holds the strip (`setMode` calls `setArrowTool`). A drag
  on the drawing makes an exact open line with those heads, riding the shape tool's drag (`shapeDrag.arrow`); a tile also
  gives a selected line its heads (`setLineArrows`). `bt-arrow` is left out of the selection strip.
  It is the Line tool now (14 Nov 2026, Tom: "1 2"; named Line): its strip holds the stroke first (Solid, Dashed, Dotted;
  `dashCfg`, `setLineDash` for what is selected) and then the ends, and `bt-dash` left the selection strip too. The shape
  tool works the same way (THE SHAPE TOOL'S CHOICES ARE THE STRIP'S): `#bDrawShape` turns the strip to `MODES.shape`, a
  tile per shape (rectangle, triangle, pentagon, hexagon, octagon, star, eight-point star), armed while that mode holds
  the strip; `#shapeTool` keeps only the sides and roundness and stands just above the strip.
  Since "1 2 3 5" the same day: the shape tool stays on like the line tool (THE TOOL STAYS ON; Escape, its button or
  another tool closes either); Straight lines is the line tool's Path tile (`linePath`: the pen `lineMode` armed from
  the strip, `#bDrawLine` hidden in `#topButtonsHeld` and still what the checks press for the bare pen), and a path
  takes the strip's stroke, and its ends when open; Text is a tool too (THE TEXT TOOL: `MODES.text`, size, bold, italic,
  outline and a tile a font; a tap opens `#textAt` there and Enter sets the words centred on it, `addTextShapes(text,
  { at })`; a choice restyles a word selected; the popover stays for retyping, by double-click or the
  `tangent:edit-text` event); a drawing tool's mode is not taken by a change of selection; the shape tool also drags
  out a speech bubble and a bracket (open); and the line tool's fifth end is a measure line (`arrows: 4`,
  `exactMeasure`, `drawMeasureLabels`; `#meta arrows:measure` in a `.tvf`, ticks and a `<text>` in the SVG). Its heads are filled, open, a V (27 Dec 2026, Tom: "yes, work on V-shaped arrows next"), hollow, or diamonds (the same day, Tom: "Work on diamonds next"; `headCfg`,
  `setLineHead`, `headKind`, `headHole`; V-shaped arrows, Hollow arrowheads and Diamonds, in `docs/animation.md`), another at the start where wanted (the same day, Tom: "Work on two heads next"; `lineStyle.startHead`, `headEnds`, `startCfg`, `#startPop`; Two heads, there), and of the line's colour or one of their own (the same day, Tom: "yes, work on arrowhead colours next"; `lineStyle.headInk`, `headInkCfg`,
  `setLineHeadInk`, `#headPop`; Arrowheads in their own colour, there): seven tiles before the ends, which so stay beside Line where the strip goes round.
  Since "2 3 5 1" the same day: a line tool choice restyles only what was selected when the tool was opened
  (`lineRestyle`, WHAT THE LINE TOOL'S CHOICES RESTYLE); a double-click on a word opens the text tool's typing box on
  it (`editTextInPlace`, WORDS ARE RETYPED WHERE THEY STAND; no lab needed; on a label of an opened SVG too, `labelAt`), as a tap of the text tool on either does (27 Dec 2026, Tom: "yes, fix tapping words next"; A WORD SET AGAIN: retyped, it keeps its size, turn, stretch, paint and place, `textMeta.m`, so anything new that moves leaves must call `carryWithShape`), and the popover opens only when no one word
  is selected; and the shape tool has an ellipse, a rounded rectangle, a block arrow, a cloud and a heart (MORE SHAPES; the
  curved ones carry `ctrl` handles, and a tile is drawn by `shapeToolOutline(a, b, shift, kind)` itself).
- A live morph's controls are the animation's bar and the strip (14 Nov 2026, THE ANIMATION'S BAR AND STRIP in
  `draw.html`; `docs/animation.md`): `#animBar` stands above the strip while `body.morphing`, with play, the time slider
  (`#morphT`, moved there at the start) and chips; the strip shows the chip's values (`MODES.animKeys`, `animMotion`,
  `animEase`, `animFx`, `animExport`), each tile setting the select or pressing the button the morph bar had, which stay
  the code that acts. Since "1 2 3 4 5" and "1 2 3 4 5 6" the same day the chips are Keys, Motion, Path, Physics, Ease,
  Timing, Effect, Export, Shape, Advanced and Exit (`animPath`, `animPhysics`, `animTiming`, `animAdv`, `animShape`
  too); on a phone (`body.phone-bar`) they stand in groups, Keys, Move, Feel, Export, More and Exit (`.ab-group`,
  `data-group`, `#abBack`). A lit chip's sliders are dials in `#abDials` (`ANIM_DIALS`: an id of a slider to write to
  and fire, or an object with `get` and `set`, as the Keys chip's `keyDial`, which moves the key stood on in time by
  `morphSetKeyTime`), and a key's tile is its pose (`morphOutlineAt`). Shape is the selected live shape's own settings
  (every live shape's when none is selected), each tile setting a control of the morph's own panel (`#morphRunTool`),
  which opens only when its last tile asks (`_mrAsk`; by itself in the checks, `window.__mrAuto`, set by
  `tests/harness.mjs`). The morph bar is gone (14 Nov 2026, Tom: "5"; THE ANIMATION'S CONTROLS ARE A TABLE, NOT A BAR):
  what each of its controls did is an entry of `animCtl` (`animCtlOf()`, so the parts can add theirs: `timeline`,
  `link`, `embed`), `{ press }` for a button and `{ get, set }` for a value, with `min`, `max`, `step` where it was a
  slider (such an entry is a dial as it stands). The tiles call it, and the checks through `window.__anim`
  (`press(name)`, `set(name, v)`, `get(name)`, `names()`). `#shapeBar` stayed, empty, as the margin that ended the canvas
  above the bar and the strip, until 1 Dec 2026 (the foot's item below). Animate (`#bMorphOpen`) with something selected goes straight in (`#bMorphLive`). A new
  control of the animation is an entry there and a tile or a dial.
  The bar goes with its strip (15 Nov 2026, Tom: "Morph bar does not close when footer closes or changes"; THE
  ANIMATION'S BAR GOES WITH ITS STRIP): `#animBar` shows only while `body.anim-bar`, which `setMode` sets for the
  `anim…` modes, so the strip closed or turned to another mode takes the bar, the morph's own panel (`_mrAsk`) and the
  bar's share of the canvas's margin with it; Animate brings them back.
  The time slider has the bar's top row to itself, centred, the bar's width up to 640px, and the chips are a ring
  (15 Nov 2026, THE TIME SLIDER HAS THE TOP ROW TO ITSELF, AND THE CHIPS ARE A RING): `#abChips` is a `makeRing` like
  the top bar's (`animRing`), every chip the widest one's width (`--ab-w`), a centred row when they fit and the fisheye
  ring that wraps when they do not. The phone's groups (`.ab-group`, `#abBack`) are gone, and a lit chip pressed again
  stays lit. Play and the time's reading are on the slider's row, either side of it (`#abT`; Tom, the same day: "the
  time slide and connected button need to be on their own row"), and the second row (`#abRow`) is the chips alone.
- Fill and Outline paint (14 Nov 2026, FILL AND OUTLINE PAINT in `draw.html`; Tom: "1 2 3 4 5 6", the fourth): both
  buttons are enabled with nothing selected (outside the edit view). A colour tile tapped is held (`paint`, lit when
  nothing is selected) while that strip is up, and a tap on a shape selects it and presses the same swatch; a held
  colour makes the strip a tool's, so a change of selection does not take it. With something selected a tile still
  colours the selection at once. Since the next "1 2 3 4 5 6" a press on a shape while a colour is held is taken from
  the editor (the window's capture, before the canvas's listeners: no move, no pan) and a stroke paints every shape
  it crosses; a press on empty canvas is still the editor's. The dropper tile (`.strip-pick`, `paint.pick`) takes the
  next shape pressed's colour as the one held.
- Align, Order and Animate gather their shapes by taps (the same day, ALIGN, ORDER AND ANIMATE GATHER THEIR SHAPES BY
  TAPS, `PICKS`): `#bAlign` and `#bOrder` are enabled outside the edit view whatever is selected, and while either
  strip is up a press on a shape puts it in the selection or takes it out (a group whole), the strip staying. Animate
  with nothing selected turns the strip to `MODES.animPick` (Start, All shapes, Options; the popover is behind
  Options) and the shapes are tapped the same way. On a phone (`max-width: 700px`) the selection's tiles are narrow
  and tall so all nine show as a row, narrower still on a narrow one: a tile more has to be made room for there.
- The edit view is a lab surface (`?lab=1`; `enterEditMode` refuses without it): one shape with its leaves, to read or
  push, and a ring of four buttons at the foot (undo, redo, the reading settings, close). Its instruments (the number
  line, the dials and the panels under them) went on 29 Dec 2026: `docs/labs.md`.
- There is always a footer (15 Nov 2026, Tom: "what happend to the shape browser. there should always be a footer";
  THERE IS ALWAYS A FOOTER in `rebuildScroller`): a drawing of one shape shows its one tile, centred (it showed no strip),
  and a drawing with nothing in it turns the strip to the library of shapes (`selSync`, on every redraw), outside the edit
  view and a live morph. While a morph is live the browser is hidden only with the animation's bar (`body.morphing.anim-bar`):
  the strip closed there shows the browser, not a bare foot.
  What left the foot bare on every refresh was a crash, not the strip (the same day, Tom: "crashes on this line.
  sp.refX.set(X)"): `morphWriteRun` wrote into a live shape's reference that a saved session can hand back missing or
  of another length, on the restored morph's first frame, before the page had finished starting. It makes the
  reference the leaves' length when it is not. No watcher keeps the foot ("you should not have to put it in a loop"):
  the strip is on from the start, and a page that starts whole has it.
- A saved session is read as a stranger's file (16 Nov 2026, A SAVED SESSION IS READ AS A STRANGER'S FILE in
  `restoreScene`; "4" of "1 2 3 4 5 7", "Harden session restore"): each shape is loaded by itself and one that cannot
  be read or is not two equal rows of finite numbers is left out (`spSane`, `window.__restoreDropped`); the timeline
  is restored only when every shape came back, and a throw in it costs the timeline alone; a view of no size is not
  taken; and `restoreSceneSafely` keeps any other throw from stopping the page's start. A new thing restored at the
  start is checked the same way: what it reads may be anything.
- The drawing's strip holds still while it is put away (13 Nov 2026, Tom: "Stop panning the shapes if the main shape
  footer bar is not open"): `centerShape` and a glide do nothing while `stripShowing()` is false, that is while another
  mode has the strip (`body.adding`) or the selection's buttons are about to take it (`__selStripWant`).
  Panning the strip (a drag, the wheel, a glide) only turns it and selects nothing (Tom: "The fix is to not select the
  shape when panning the footer"; `STRIP_PAN_SELECTS` is false, so `stripFollowFocus` returns); a tap on a tile selects.
  When every tile fits across (`stripFits()`), the strip is a centred row in order and does not turn (Tom: "you should
  center the shapes, as the wrap around is not needed"); the wrapping ring is for more shapes than fit.
- A long press builds the selection and never hides the bars (13 Nov 2026, Tom: "Long press should multi select objects,
  not toggle the toolbar visibility"; A HOLD NO LONGER HIDES THE BARS): a hold on a shape adds it
  or takes it out, a hold on a leaf (the edit view too) the same for the leaf; on the shape already held it does nothing,
  and on empty canvas it is a tap there. The bars hide only for the tour, and Escape brings them back.
  Locked or not: unlocked a press selects the shape it lands on at once (select and move), so the hold works from the
  selection as it was before the press (`startShapeLongPress(idx, members, before)`; 14 Nov 2026, "it deselects").
  A hold on several groups them (16 Nov 2026, A HOLD ON SEVERAL GROUPS THEM; Tom: "Long press multiple objects should
  group or in ungroup them"): a hold on a shape not held still adds it; a hold on what is held, when that is two shapes
  or more, is the Group button's press (`toggleGroupSelection`), so the held become a group and a group held is undone.
  It no longer drops the one held.
- Several held move as one (16 Nov 2026, SEVERAL HELD MOVE AS ONE; Tom: "With multi selected objects, you should not be
  able to adjust the leaves, you should only be able to move the selected shapes together as a selection"): with two
  shapes or more selected in the scene view a press on a leaf or an exact corner takes no leaf (`hit = null` in the
  canvas's mousedown) and drags the whole selection; a press on a held shape's rim keeps them all held.
  They have no resize grips either (the same day, SEVERAL HELD HAVE NO RESIZE GRIPS in `handlePoints`; "4"): nor the
  rotate grip ("5" of "1 2 3 4 5 7"): several things held (`selectionUnitCount() > 1`, so two groups too) are moved
  and nothing else. One group alone keeps its grips: a word of text and an imported drawing are groups, and would
  have no way to be sized. `H.rot` keeps the grip's place for the group switch and the pill beside it.
- A hold on a tile of the drawing's strip does nothing (the same day, "5": "Remove long-press rename on tiles";
  `TILE_HOLD_RENAMES` false): a shape is named by the Name button.
- A pinch selects nothing (the same day, A PINCH SELECTS NOTHING; "pinching should not select objects"): when the second
  finger lands the first finger's press is spent and the selection put back as it stood before it (`_pressSelBefore`).
- A tile with no name, count or note has no tip ("Remove tool tip long press to change name").
- A tool's strip is the top's second row (22 Dec 2026, Tom: "draw. html in draw repos bottom toolbar in the main view should be on top on the second toolbar row.   however, keep the default symbols bottom toolbar on the bottom"; A TOOL'S VALUES ARE THE TOP'S SECOND ROW in `draw.html`): what a top-bar button turns `.add-strip` to (Fill, Outline, Line, Shape, Text, Align, Order, Selection, Arrange, Mirror, Grid, Tour, AI, Name, and choosing what to animate) stands right under the top bar (`body.strip-top`, set in `setMode` by `stripIsTop(mode)`; `--bar-h`, 48px, 68px on touch), and the drawing's shapes stay at the foot, shown with it. The library of shapes (`add`) stands there too (the same day, Tom: "the shapes toolbar should go on top"), and a tile of it is dragged down onto the drawing; on an empty drawing it is there by itself and the foot has no tiles. Only a live morph's bar with its strip stays at the foot. A panel a tile opens, the shape tool's and the AI's box stand under the strip (`placePop`, `placeStrip`, `topBarsEnd`); a fit clears it (`fitReserve`). A click on the empty drawing (`body.foot-off`) puts both rows away, the tool's strip and the shapes, and the next brings both back, as does any top-bar button (the same day, Tom: "clicking the background should also toggle the 2nd toolbar on top, with the bottom toolbar"; THE TWO ROWS GO TOGETHER), and as does a click, not a drag, on a shape (Tom: "clicking a shape in the main viewer should show the bottom and top tool bars"; A CLICK ON A SHAPE BRINGS THEM BACK). A new mode is a tool's unless `stripIsTop` says otherwise. What the items above and below say of "the strip at the foot" for a tool describes 13 Nov to 22 Dec.
- The other rows go while the top bar turns, and a turning bar marks the button it is at (22 Dec 2026, Tom: "when pannimh top toolbar  hide 2nd and bottom toolbars.   when panning any toolbar, show the current butten with tooltiop with a new background color."; THE OTHER ROWS GO WHILE THE TOP BAR TURNS and THE ONE A TURNING BAR IS AT in `draw.html`): the top ring's `ring-focus` sets `body.pan-top`, which hides the tool's strip, the shapes, the animation's bar, the AI's and the shape tool's (`visibility`, so nothing is laid out again); they come back 0.9 s after `ring-rest`, with the name going, or at once on a press on a top-bar button. Any bar that turns marks the button at its focus and its name in one blue (`.at-focus`, `--focus-bg`; gold is a button that is on, which keeps its gold edge), a shape with no name too. A bar that lies as a row turns nothing. A new ring must send both events, `ring-rest` whenever it stops, or the rows stay away. While a bar turns, what slides under a mouse at rest is not pointed at (23 Dec 2026, WHILE A BAR TURNS NOTHING IS POINTED AT), so the mark and the name stay the focus's. The mark and the name hold still (the same day, Tom: "the high light and tooltip in the bottom tool bar is not stable, ît flickers between buttons"): a tile of the shape browser keeps its shape while it is in view (A TILE KEEPS ITS SHAPE WHILE IT IS IN VIEW in `layoutCarousel`; the pool was handed out in order, so the mark had to change tiles each time one slid off the end); the one at the focus holds until another is plainly nearer (`ringNearest`, 0.6 of a button); a press on a bar that turns says its button's name only after 0.12 s held or at the lift (0.3 s while the last turn's mark is up, which stays up through the press) (A PRESS ON A BAR THAT TURNS SAYS NOTHING UNTIL IT IS NOT A DRAG), so a swipe does not take the name from the focus; and no colour fades on a bar that turns, so one button is lit at a time.
- The foot is put away by a click on the empty drawing (6 Dec 2026, Tom: "remove the upper left button to toggle the footer.", "clicking the main view off any object, should toggle the shapes footer bar", "doe the same for draw."; A CLICK ON THE EMPTY DRAWING DOES IT in `draw.html`): `#bFoot` is gone; a press on the canvas that meets no shape or handle and never travels toggles `body.foot-off`, and a press on a top-bar button brings the foot back; not while a drawing tool or a picking strip (`align`, `order`, `animPick`) is up, nor in the edit view or a live morph; not remembered. What the next item says of `#bFoot` describes 1 to 6 Dec.
- The top bar has the left end back, and a shape's name is the popup's (6 Dec 2026, Tom: "The tool bar should recover the space from the upper left button. the shapes footer bar should use the standard tool tips for shape name, don't put the name on the bottom of the toolbar."): `data-inset` is the room at the right end alone (the menu's), the row or the ring centred in the rest; a tile of the drawing's strip shows no word under it (`.tname` kept, not shown) and says its `data-tip` (name, count, note; no `title`) in `.btn-name`, on hover as on a press (THE NAME IS THE POPUP'S). The drawing's strip says the tile at its focus as it turns, as a tool's strip does (the same day: "The shapes bar's tool tips does not work. See the other footer bar"; THE SHAPE BROWSER SAYS WHAT IS AT ITS FOCUS TOO: `browseSay`, `browseRest` send `ring-focus` and `ring-rest`).
- One tool has the foot (6 Dec 2026, Tom: "The buttons in the toolbar are not consistent about how the toggle the footer bar."; ONE TOOL HAS THE FOOT in `draw.html`): a strip opened from the top bar puts the pencil away, and the pencil armed closes the strip that was up (not the phone's `draw` strip), so two buttons are not lit over one foot; and with the foot put away, a press on the button whose strip it holds (`__strip.btn`) only brings the foot back, it does not close that strip.
- The four drawing tools are on the bar everywhere (6 Dec 2026, Tom: "the draw button has four buttons that are associated with it, and each button has another footer bar. don't do that. move the four buttons into the main toolbar"): `#bDraw`, `#bArrows`, `#bDrawShape`, `#bText` follow Shapes at the head of the top ring (`STRIP_FIRST`) on a phone as on a wide screen (a phone had one Draw button in their place from 14 Nov to 6 Dec).
- A disabled tile of the strip is still seen (7 Dec 2026, Tom: "disabled buttons in the footer are not visible."; A DISABLED TILE IS STILL SEEN in the styles): the chip keeps its fill and edge and only its glyph (svg, canvas or swatch) is dimmed, to 0.45; the tile itself is not faded, since the foot has no plate behind it.
- A group button stands on the box, left of the rotate grip (7 Dec 2026, Tom: "when multiple shapes are selected show a group button to the left of the rotate circle"; BACK ON THE BOX, LEFT OF THE GRIP at `groupButtonPos`): a small disc at `H.rot`'s left while the frame is up and two units or more are held, or one group (gold then); `handleAt` answers `bt-group` and a press is `toggleGroupSelection`, as the strip's Group tile, which stays. Several held have the rotate grip again, beside it (the same day: "the rotate button is hidden when the group button is shown."; THE ROTATE GRIP IS BACK FOR SEVERAL in `handlePoints`); the eight resize grips stay off, so what an earlier item says of "nor the rotate grip" describes 16 Nov to 7 Dec.
- The Mirror button is lit only while its strip is up (7 Dec 2026, Tom: "The mirror button is always selected"): `MODES.tools` has no `lit`, so a mirror left on (it is kept with the session) no longer keeps `#bTools` gold; the strip's tiles say which mirror is on. (Grid and Tour lost theirs the next day: "do the same for grid and tour"; no mode has `lit`, a tour stops when its strip closes or turns, and the grid's background stays on since it is seen on the drawing.) And the mirror goes with its strip (8 Dec 2026: "The should turn off if the tool bar is closed"; THE MIRROR GOES WITH ITS STRIP in `setMode`): leaving `tools` sets the mirror off, and a saved session's mirror is not restored.
- The foot is shown and hidden by a button (1 Dec 2026, THE FOOT IS SHOWN AND HIDDEN in `draw.html`; Tom: "On the bottom
  toolbar, show name above icon, not belo. Show button in upper left to show hide. Bottom toolbar, the same as games
  header"): `#bFoot`, pinned in the top bar's upper left as the menu's button is in its upper right (a direct child of
  `.topbar`, not one of the ring's), toggles `body.foot-off`, which hides the drawing's strip, a tool's strip, the
  animation's bar and the AI's; gold while the foot is away, remembered (`tangent.footOffV1`), and a press on one of the
  ring's buttons brings the foot back. The strip's mode is not touched. `window.__foot` (`set`, `off`) for the checks.
  The top ring counts the room under the two pinned buttons as taken (`data-inset`), so its row stands between them. A
  strip tile's name was put over its picture, and then taken off its face (the same day: "Text is still being shown on the
  icons in two different ways. Only show text on the icons tooltip popup."): `.anim-tile .cap` stays in the tile, not
  shown, and the name is the popup's alone. The foot has no plate ("Remove the background from the footer":
  `.shape-scroller` and `.add-strip` are transparent, and `#animBar` since "do thesae for draw"). The animation's chips are glyphs (the same day: "draw glyphs for chips and the background should be transparent, pass events to the footer if not interatcting with the buttons"; THE CHIPS ARE GLYPHS in the styles): each `.ab-chip` is an svg with its word kept in a hidden `.cap` and as its `aria-label`, the name the popup says; a new chip needs a glyph. While a morph is live the canvas runs to the window's foot as it does otherwise ("to footer is still not transparent": `#shapeBar`'s margin, which ended the canvas above the bar and the strip, is gone; THE DRAWING RUNS UNDER THE FOOT WHILE A MORPH IS LIVE TOO). `#animBar` takes no press itself (`pointer-events: none`; its buttons, slider and dials do). A press beside the buttons is the drawing's (the same day: "the mouse events are not being passed to the main canvas if not interacting with the buttons"; A PRESS BESIDE THE BUTTONS IS THE DRAWING'S in the styles): `.topbar`, `.shape-scroller`, `.add-strip` and their `.controls` take no pointer events, their buttons, tiles and fields do; a new kind of child put in a bar must be one of those or it will not be pressed. A drag beside the buttons turns the bar (6 Dec 2026, Tom: "paning the header and footer should work when a button is not hit. currently, the pan event is going to main view."; A DRAG BESIDE THE BUTTONS TURNS THE BAR): a bar that turns (`.turns`, set by `makeRing` and `layoutCarousel` while the chips do not fit side by side) takes the press on its own ground, a drag there turns it, and a press that never travels is handed to what lies beneath (`passTapBelow`); a bar lying as a row still takes nothing. `#bFoot`'s glyph is three dots (the same day: "the upper left icons should be triple dots"). A ring uses the whole strip ("The footer should use the full
  width, it is being clipped"; THE RING USES THE WHOLE STRIP at `makeRing`, and the shape browser's `layoutCarousel`):
  the horizon is moved out past the strip's ends until the chip farthest round stands on them, the focus's neighbours
  still a pitch apart, and a chip is drawn down to 0.06 of its size (it was 0.15).
- Comments explain *why*, at length. Keep the voice.

## Testing
- `npm test` runs the smoke test: `tests/smoke.mjs` runs its eight parts one after another, each a
  file in `tests/` that also runs alone (`node tests/gallery.mjs`, or `npm test -- gallery player`):

  | Part | What it checks |
  | --- | --- |
  | `unit` | `tvf-core.js`, `tvf-reader.js` and `tvf-rows.js` in Node, no browser, under a second (`npm run test:unit`): the kernel, reconstruction, Fejér, resampling, the shapes, what a `.tvf` is |
  | `editor` | the editor's walk (load, drags, a stroke and a line, every enabled toolbar button), a crowded import, the panel |
  | `exact` | exact shapes: SVG kept exact, smooth corners saved, exact shapes edited and combined |
  | `morph` | the live morph: timeline, recording, paths, trails, corners, the examples, a morph's settings, undo, animate with AI |
  | `motion` | physical motions, eases, chains, contact, emitters, the scene link written out, explainers in the editor, plots, labels |
  | `gallery` | every gallery page walked, the single-page checks, the copies, the front page, the papers and links into them |
  | `player` | the embedded gallery, the player, the played gallery, interactive scenes, Lottie, the scrolling explainer |
  | `labs` | the labs, `labs.html`, and the files that stand alone or must be up to date (`tvf-core.js`, `svg-import.js`, `svg-words.js`, `picture-trace.js`, `picture-words.js`, `tvf-reader.js`, `parts/`, `npm run sync`) |

  A part fails on any uncaught error in a page or a failed check. `tests/harness.mjs` is what they
  share (the server, the browser, `step`, how a run ends). `JOBS=3 npm test` runs three parts at a
  time. CI runs each part as its own job, side by side (`.github/workflows/smoke.yml` lists the
  parts too: add a new part to both). Run the parts you touched before every PR, and add checks
  for new behaviour to the part they belong to.
- `npm run test:quick` (`QUICK=1`) is the everyday run: the same parts, but only two gallery pages
  walked and no labs.html regeneration. `ONLY='a|b'` runs only the steps whose names hold a or b.
- The page has fallbacks if the CDNs (Google Fonts, the path-data polyfill) are
  blocked, so it runs in a sandbox as is.

## Related repos
- **3d:** copies the blocks above.
- **flare:** storage.
- **games:** the games page; copies the curve library and `parseTvfText` (see above) for mini
  golf's paths, and opens and saves `.tvf` curves.
