# Animation: the live morph, the scene link and what a scene can hold

Moved here from `CLAUDE.md` (12 Nov 2026), unchanged: the dated notes of what was built, with the names to search for in the code. `CLAUDE.md` keeps the rules; read this before working on this part.

Since 12 Nov 2026 two of the blocks these notes place "in `draw.html`" are files beside it, cut out line for line: THE SCENE
LINK (`openScene`, `applySceneMorphs`, `sceneOfEditor`) is `parts/scene-link.js`, and the AI panel (ANIMATE IT WITH AI, MAKE A
SCENE, `ANIM_MORPH_FIELDS`, `SYS_ANIM`, `SYS_SCENE`, `apiCall`, `animApply`) is `parts/ai-panel.js`. The morph engine followed
the same day (Tom: "1 2 3", the third "move the morph engine into its own file"): everything from MORPH: THE ONE OPERATION THE
FORMAT IS BUILT FOR up to THE MORPH'S OWN SETTINGS, IN THE EDITOR, 4,304 lines and 188 names (the blend, the live morph and its
clock, the eases, corners, holes, paths, physical motions, contact, emitters, clips, the camera and stops, colour, riders,
following and facing, the trails), is `parts/morph-engine.js`. Unlike the other parts the rest of the page calls into it, so
its function ends with `return { … }`, the names used outside it (all of them until 29 Dec 2026), and the page takes them back where the lines stood, `var { … } =
partRun('morph-engine');`. A var and not a const because drawAll runs in the page's first frames, before that line, and asks
`_morphReady` (a var in the engine for that reason: undefined until it has run) whether the morphs are there; a const would
throw where the var reads undefined, as it did inline. The labs step "parts/ are handed over and run in place" fails when the
return list and the page's var differ, or the page, a part or a lab uses a name of the engine's that is in neither (it reads
the declarations with the player build's own scanner, `declarations` in `tools/build-player.mjs`). `draw.html` went from 67,700 lines to 63,400.

The AI panel was measured for loading on first use the same day (Tom: "1,2", the second "lazy-load draw's AI panel") and
left as it is: `partRun('ai-panel')` took 2 to 4 ms of the page's start in the sandbox, against 37 to 67 for the shapes panel,
and it must run at the start anyway. `captureRedirect` takes `claude_gateway_token` from the address when the sign-in sends
the visitor back, and the scene link reads `window.__animOutline` and `window.__sceneBoxOf`, which the panel sets, when a
scene opens. The shapes panel's cost was its grid of a hundred tile svgs, which is now drawn on its first opening
(`fillShapeGrid` in `parts/shapes-panel.js`); the editor was ready 50 ms sooner for it (265 to 318 ms against 322 to 370,
six loads each from disk).

## The animated gallery, the scene link and the morph engine

  - `animated` (25 Oct 2026, Tom: "could you creae a gallery page that has examples that can be loaded into
draw.html", then "make this a gallary page like with the same formatting as the others") is the last page and a
chart page with no curve to edit: tiles of animations for the editor's live morph, each the example's drawing and an
**open in draw** button where the others have edit. Each example is an SVG drawing (made in the page from a few
lines) and the live morph's settings, written into `draw.html#scene=<payload>` (THE SCENE LINK in `draw.html`: 'z' +
base64url of the JSON deflated, or 'r' plain; `{v:1, name, svg, exact, morphs: [[shape indices]…], path, turn,
mode, fx, trail, ease, hold, loop, onion, corners, lag, t, play}`, shapes named by their order in the SVG). A
`morphs` entry is a list of shapes or an object `{keys, path, laps, at, turn, mode, rate, phase, spin, fx, trail,
lag, inPlace, parent, follow, look, times, eases, leaves}` (a key may be a list of shapes, a whole drawing: DRAWINGS OF SEVERAL PIECES, below; `leaves`: it goes by its shapes' leaves, where the link's others need not; `parent`: the index of another entry, whose every move and turn carries this one, measured
from where the parent was drawn: ONE MORPH RIDING ANOTHER; `follow: {kind: 'lag' | 'spring', amount}` how loosely, and
`look` an entry it keeps turning to face, from the way it faces at the link's `t`: FOLLOWING LOOSELY, AND FACING; `times` a time per key on the morph's clock, `eases` an
ease per stretch between keys, 'linear', 'inout', 'in', 'out', 'anticipate', 'overshoot', 'elastic' or null for the bar's: KEYS AT CHOSEN TIMES): what a morph has of its own (EACH MORPH ITS OWN TIME, PATH, COLOUR, TRAIL in `draw.html`, 25 Oct
2026, Tom: "can you do some top quality animation examples, to really push the framework?"): its clock at a whole
`rate` and a `phase`, its own path ridden `laps` times from `at`, `spin` turns a loop, its trail and effect; a
shape may be a key more than once; the keys' fills blend in linear light (`run.cols`). All of it saves with the
morph; the bar's controls still act on every morph, and the editor's strip (THE MORPH'S OWN SETTINGS, IN THE
EDITOR, `#morphRunTool`, 25 Oct 2026, Tom: "1,3") sets them by hand for the live shapes selected: rate, phase and
stagger, spin, ride a line (own path), laps, start and spread, trail, effect and follows (a parent picked there
carries the shape from where both stand, `run.parentAt`; tight, lag or spring and how loose, `run.follow`; faces,
`run.look` with `run.lookRef`), with the live shapes numbered on the canvas while it is
up, and a track of the morph's keys on its clock (drag a key to its own time, click a stretch for its ease, "even" puts
them back; `run.times`, `run.eases`, carried onto the even kernel by `morphWarp`). The bar's **timeline** button opens
THE SCENE'S TIMELINE (`#morphTimeline`): every live morph a row, its keys where they land on the shared clock (a rate
shows them that many times), drag one to retime it, drag the ruler or a row to scrub, a row's number selects it.
A live shape edited on the canvas while paused (EDITING A KEY ON THE CANVAS) lands in its keys when the edit lands
in the undo history: at a key's time (within a thousandth) that key, between keys a new key there, the others
keeping their times, carried back through path, spin, parent and facing (`morphTakeEdit`; not with an effect, nor
an exact edit that changes the corner count). The strip's **draw path** (DRAWING A PATH WHILE IT PLAYS) plays the
morph while a stroke on the canvas becomes the selected morphs' own path, taken before the editor sees it.
**corners ◀ ▶** (CORNERS PAIRED BY HAND) turns the corners of the key you stand on (or the next) a place, faint
lines showing the pairing, and swaps the ends of a line; scene link `pair: [places per key]`. A morph can play once (A MORPH THAT PLAYS ONCE,
`run.clip = {start, len}`, scene link `clip`): first key to last over its window, holding either side; the
timeline shows it as a bar to move and stretch, a row's ↻/1× toggles it, **in turn** makes a sequence. Its `show`
(A CLIP SEEN ONLY WHEN IT PLAYS; the timeline's **shows** select) is '' (always), 'during', 'fade', 'in' or 'out':
a factor on the drawing (`sp._fade`, never saved; the shape loop multiplies every alpha by it), its trails and the
SVG export (an opacity animation) following. Undo snapshots carry the live morphs (UNDO STEPS THROUGH THE MORPHS:
`snapshotState().morph` is `morphStateSave`, the autosave's own record, restored from a copy at the end of
`applySnapshot`, the clock left where it is); a setting from a slider or a field is one step once it rests
(`morphHistorySoon`). The AI panel's **animate it** and **change it** (ANIMATE IT WITH AI, 26 Oct 2026, Tom:
"the human could gently tweak the generated AI result", then "1,2") ask Claude for the scene link's vocabulary,
not frames: the drawing goes out as a picture and as its shapes numbered in a 1000 box (`animSketch`, read without
turning held shapes into leaves), with the live morphs' settings (`animMorphsNow`); the reply's `copies` (a shape
moved, turned, sized, kept exact: `animCopy`), `svg` (new outlines and motion paths, landed exact where the box
puts them) and `morphs` go through the scene link's own `applySceneMorphs` (partial: what it leaves out stays),
its `change` items through `sceneChangeRuns` (by morph: only what is named changes; `end` gives the keys back),
and the whole reply is one undo step. "animate it" keeps to the drawing (`strict`: a shape it adds that becomes no
key and no path is left out); **make a scene** (MAKE A SCENE, 27 Oct 2026, Tom: "should we have seperate ways to
create full scenes from animations", "yes") asks for a whole scene from words in the same vocabulary, its svg opened
by `openScene` and its copies and morphs landed by `animApply` in the box the svg was drawn in (`sceneBoxOf`). A
reply's svg is read at its own box size (`animBoxSvg`: `parseSvgExact` reads through the CTM of a 10-pixel host,
a hundredth of a 1000 box). Requests stream (`apiCall`), or a long answer is cut off at about 100 s (HTTP 524).
`ANIM_MORPH_FIELDS` is the morph vocabulary both prompts share (`SYS_ANIM`, `SYS_SCENE`): a field added to the
scene link belongs in it.

## Physical motions, chains, contact and emitters

PHYSICAL MOTIONS (27 Oct 2026, Tom: "some animations are rather simple … or more physical, such as a bouncing
ball", then "this application is better suited to 1 and 2", intricate rigs like a bird being another
application's): `run.motion = {kind, amount, …}` (`morphMotionOk`), computed, not keyed: `bounce` (gravity's
parabola, `amount` heights, `squash`), `fall` (dropped `amount` heights, keeping `bounce` of its speed each
bounce until it rests), `swing` (a pendulum, `amount` degrees, `pivot`), `spring` (a damped boing `along` y, x,
scale or turn), and since Tom's "1,2": `roll` (across `amount` widths and back, or along its path, turned by the
distance over its half-width; round a closed path in whole turns so the loop closes), `throw` (gravity's parabola
to `to: [right, up]` in its heights, its top `amount` heights over the higher end), `sway` (a shear from its base,
`amount` degrees, the foot still) and `pop` (from nothing to its size, overshooting, `amount` the liveliness 0–1,
ending exactly at 1). `morphMotionXform` is applied after the path and spin and before a parent (leaves and exact
corners, handles and radii alike), measured from the placed pose and the first key's size, the ground where the
shape is drawn; undone in `morphUndoCarry`; saved, in the scene link both ways, in the AI vocabulary and the strip
(`#mrMotion`). A parent's motion carries its followers too (`morphParentRigid` puts the parent's
`morphMotionXform` after its rigid map: a hat on a bouncing ball bounces and squashes with it). The gallery's
**physical motions** section shows one of each, and a hat riding a ball. HANDLES FOR A MOTION (27 Oct 2026, Tom:
"1,3"): while the strip is up, each selected morph's motion is drawn from its first key with gold handles to drag
(a throw's landing point and arc top, the arc dashed; a bounce's or fall's height; a swing's pivot, snapping to
the five places, and its widest swing; a roll's travel when it has no path; a sway's lean), taken before the
editor sees the pointer (a capturing listener, like draw path), written through `morphMotionOk`, one undo step a
drag (`morphMotionHandles`, `morphMotionDragTo`; hook `__box.motionHandles()`). ANTICIPATION AND OVERSHOOT: the
eases (the bar's and each stretch's) also take `anticipate`, `overshoot` and `elastic`, which leave [0, 1] and
land exactly on 1; two keys extrapolate through their weights, three or more along the stretch's line
(`morphWeightsOf`, which every pose, colour and centre now uses in place of `morphWeights(morphWarp(…))`); an
exact pose's radii are kept at 0 or more; `embedFit` frames a sixth past the keys. The strip's stretch buttons
cycle the eight (shift-click goes back). The gallery's **first steps: anticipation and overshoot** shows them.
Then (Tom: "2,4,5") MOTIONS IN A ROW: `{kind: 'chain', steps: [motion…]}` (each step with `share`, its part of the
cycle), each step from where the last left the shape (`morphMotionMap` gives one step and what it leaves, `dx`,
`dy`, `th`; `morphMotionXform` composes; in a chain a roll goes one way and a drift does not fade). CONTACT WITH
OTHER SHAPES: fall and bounce take `ground` (their floor in their heights from where they are drawn), and fall,
bounce, throw and roll take `onto` (a shape's number in a scene link or AI reply, or the strip's **onto** with one
other shape selected), worked into numbers once from the two boxes (`morphMotionOnto`, `morphShapeBox`; a
chain's steps from where the ones before leave it), and followed since (CONTACT THAT FOLLOWS, below). EMITTERS: an
entry's `emit: {count, spread: [across, up] in its heights, vary, seed}` makes count − 1 seeded copies of its keys
(`spCopyXform`, beside the original in the drawing) as ordinary morphs with their own phase and varied numbers
(`morphEmitExpand`, in `applySceneMorphs`; a copy's carried distances refitted to the first's height), and
`drift` (`to` per cycle, a wobble, grown in and shrunk out at the ends) is the motion for rain, snow and confetti.
`embedFit` samples each motion over its cycle. The gallery's **chains, contact and emitters** shows them.
THE PHYSICS BY HAND (Tom: "1,2,3,4"): CONTACT THAT FOLLOWS: a run set onto shapes keeps `run.ontoLink = {raw,
targets}` (the motion as given, each `onto` a slot in `targets`, the shapes themselves) and works it out again
when a target's box changes (`morphOntoRefresh`, from `morphMotionXform`, at most every 150 ms; `morphMotionSet`
for a scene link); saved as `own.onto = {raw, at}` by the targets' places among the saved shapes, written into a
link as their numbers; a handle or amount set by hand on what the target decides unlinks it (a throw's arc does
not). COPIES FROM THE STRIP: **copies** and **scatter** clone the selected runs (`morphEmitRuns`: keys and shape
copied under the map, own settings through `morphSaveOwn`/`morphRestoreOwn`, phase and motion varied, parent,
facing and contact kept) across the view, one undo step; the scene link's emitter shares `morphRand`,
`morphVaryMotion`, `morphEmitMap`. CHAINS IN THE EDITOR: **then…** adds a step (a plain motion becomes a
chain), `#mrSteps` shows the steps by share (click one: `run._step`, which the amount box and the handles work
on, from where the steps before leave the shape, `morphMotionView`; drag a border for the shares), **× step**
takes one out. Opening a scene is one undo history (`resetHistory` at the end of `openScene`).
Then (Tom: "1,2,3") THE MOTION'S PATH: a selected morph with a motion shows its centre over a loop (path, spin,
motion and parent all in, `morphMotionCentreAt`, `morphMotionTrack`; hook `__box.motionTrack(n)`), dotted, a tick each
eighth. CHAINS ON THE TIMELINE: each row has its motion's steps as a band along its foot, on the shared clock
(`morphStepEdges`, `morphCycleShared`), and a chain's borders drag there too (`morphSetStepBorder`, which the
strip uses as well). SCENE-WIDE GRAVITY AND WIND (`state.morphGravity` 1–4, `state.morphWind` −1–1, the bar's
sliders, saved, the scene link's `gravity` and `wind`, the AI vocabulary): gravity has hops, falls and throws
over in 1/√g of their cycle and then rest, and swings round(√g) times (lighter than 1 would need more than a
loop); wind leans sways and swings its way and carries drifts. The snow and tree tiles have some wind.

## Explainers in the editor: drawing on, a camera, stops

EXPLAINERS (28 Oct 2026, Tom: "can you do explainers with this animation tool?", then "1-3"). DRAWING A LINE ON: a
clip's `show: 'draw'` (`morphDrawFactor`, `morphDrawFill`) leaves it unseen before its window, draws its outline from
its start over the window like a pen and brings its fill in over the last 30%, an outline it has not got of its own
(a filled shape with no stroke) drawn in its fill's colour and going as the fill comes (`drawShapeDrawingOn`, called
from the shape loop while `sp._draw` < 1); the SVG export writes it as `pathLength="1"` and a `stroke-dashoffset`
animation. Open exact lines now go live as lines (`run.open`; until 25 Dec 2026 only with the same corner count in every key, see
Lines that match; `morphExactCubics(P, open)`, `cubicsToPathD(…, open)`), so an arrow drawn on is a one-key morph. A CAMERA:
`state.morphCamera = [{t, box: [x0, y0, x1, y1]}]` in page units (`morphCameraOk`, `morphCameraAt`: eased between
keys, centre straight, size by a constant ratio, held outside), followed while playing or scrubbing
(`morphCameraFollow`, `morphViewOfBox`; the timeline's **camera** switch, `state.morphCamFollow`), keyed from the
view as it is (**+ view**, `morphViewBox`), a row of keys on the timeline (drag, double-click to remove); the SVG
export animates its `viewBox`. STOPS: `state.morphStops` (`morphStopsOk`), red flags on the timeline's ruler (**+
stop**, drag, double-click); played through (an embed always, the editor when the timeline's **stops** is on,
`state.morphStopsOn`) the clock waits at each and at the loop's end (`morphStopCrossed` in `morphTick`), and
`morphStopGo(±1)` goes on or back; in an embed a click, space, → or Enter goes on and ← back. Both are saved
(`morphStateSave`, so undo too), new each time a first morph starts, in the scene link as `camera: [{t, fit:
[shape numbers] | 'all', pad} | {t, box: [x0, y0, x1, y1] in the svg's units, y down}]` (`sceneCameraIn`, through
`window.__sceneBoxOf`; the editor writes boxes) and `stops: [t…]`, in the AI vocabulary and in the `.tvfs`. The
gallery's **explainers** section has one (`explainer`). Hooks `__box.seek(t)`, `drawn()`, `viewBox()`, `explain()`.

## The scene link written by the editor, the animated SVG, tiles that play

The morph bar's **link** and **embed** (THE SCENE LINK, WRITTEN BY THE EDITOR, 26 Oct 2026, Tom: "1,2") copy
what is on the page as a scene link, or as an `<iframe>` of `?embed=1`: `sceneOfEditor` writes the drawing as SVG
in its order, a live morph's place taken by its keys as they are now (exact keys by `exactSvgD`, leaf ones fitted
with cubics, each key's own colour), then the paths ridden, and every run's own settings as its entry; all 22
gallery examples round-trip with identical settings. Not carried: corners paired by hand, and `parentAt`. A field
added to the scene link belongs in `sceneOfEditor` as well as in `applySceneMorphs` and `SYS_ANIM`.
The animated SVG export (EXPORTING A MORPH) looks at each morph as often as its motion needs (doubling from the
panel's count until a straight blend between frames is within 0.2% of the scene), writes the fewest of those frames that
draw it (THE FEWEST FRAMES, 26 Dec 2026, at the end of this file),
writes a morph that moves and turns as its outline plus a translate and rotate (a still: one outline, sized as well), and writes
echoes and ribbons as the same animations begun earlier, in a frame of the drawing's own proportions (1000 on its
longer side); `__box.morphSvg(o)` returns the text. Opening one replaces the drawing, asking first when the tab
holds the user's; shapes the SVG gave no stroke get no editor outline. The editor's menu links it ("animations ↗").
A tile's **play** button (or its picture) plays it in place as its animated SVG (26 Oct 2026, Tom: "1,3"),
made by a hidden editor (`sceneSvg`, THE EMBED AS A CONVERTER, below) and kept in the browser's IndexedDB
(`tvf-scene-svg`, keyed by `SVG_VERSION` and the scene code), so only the first visit waits; raise `SVG_VERSION`
when the SVG export changes what it writes, or visitors keep old pictures. **live** plays it in the editor
itself: `draw.html?embed=1#scene=…` (THE EMBED in `draw.html`) shows the canvas alone, draws none of the editor's
own marks, and never reads or writes the saved scene (it shares it with every editor tab: a tile must never
replace someone's drawing). One tile plays at a time. Exact morphs between keys whose corners differ (MORPHS THAT KEEP THEIR CORNERS) bake roundings into arc edges
when any key has curve edges, are matched along their outlines before any corner is given (WHICH CORNER GOES TO WHICH,
25 Dec 2026, Tom: "yes" to better morphs for shapes with corners; `exactMatch`, `exactPaired`: each key with the one before
it, by where each place is and which way the line heads there; two shapes that are each their own mirror image keep their
halves alike; an edge is split only opposite another key's corner; measured in `tools/measure-blending.txt`, run 3; until
then the longest edges were split, and corners paired by counting round), and keep a corner smooth in every pose where any key has it smooth (SMOOTH WHERE ANY KEY IS SMOOTH).
The page's **showpieces** (clockwork, orrery, murmuration, garden, kite, lava lamp, ripple, metamorphosis, pendulum wave)
come first, then the **sequences** (a house builds itself, a seed: morphs that play once, in turn, seen from when they
play), the **explainers** (a square drawn on, a camera to its corner, a stop after each beat; how leaves become a
curve, the scene of `explained.html`; the Tangent Bridge, the scene of `explained.html?x=bridge`, whose curves are the paper's formulas; in how leaves become a curve the leaves hold and move by `straight`: STRAIGHT FROM KEY TO KEY, each
stretch of a run's keys blended from its two keys only, so a key repeated holds; saved, in the scene link and the
AI vocabulary, read by `morphWeightsOf`), the **physical motions** (a bouncing ball, rubber and clay, a hanging lantern, a jelly, a rolling wheel, a toss into a basket, a tree in the wind, bubbles popping in, a hat on a ball), **chains, contact and emitters** (one thing after another, onto the table, snow, confetti), the first steps after. A new example is an entry in `EXAMPLES` (or `SHOWPIECES`, drawn with the
page's helpers: `around`, `smooth`, `circ4`, `gear`, `hsl`) and an id in a section of `SECTIONS`. It carries
tvf.js (every gallery does) and reads no leaves itself.

## Vector text

  - **Vector text** (29 Oct 2026, Tom: "Tvf would be good for vector text effects and morphs", then "Proceed"): the
animated gallery's `text` section (`word-morph`, `word-holes`, `word-draw`, `word-pop`, copied to `embedded.html` with the rest).
SUNSET into ZENITH is six exact morphs of three keys (word, word, back) turning a beat apart (`phase`); letters
without counters. `word-holes` (25 Dec 2026) is OPEN into DOOR, whose letters have them (HOLES THAT MORPH, below). Their outlines are baked as plain paths (`GLYPH_WORDS`; `node tools/glyph-rings.mjs SUNSET ZENITH`
traces them with the editor's own `__sceneTextRings`, a hook added for it, and the repo served on :8792), so
the examples need no font. `word-draw` is ordinary SVG `<text>` traced when the scene opens, drawn on letter by
letter; `word-pop` six letters each with a `pop`; their `.tvfs` are in `player/examples/` (`npm run examples`).

## An explainer's beats, a shape from a formula, ins and outs, labels and text

AN EXPLAINER'S BEATS in `draw.html` (28 Oct 2026, Tom: "1,2,3,4"): the timeline's **beats…** opens
`#morphBeats`, a row a stretch between stops, each with a title and words (`state.morphBeats`, kept one more
than the stops by `morphBeatsOk`; saved, undone, in the scene link and the `.tvfs` as `beats`, in the AI
vocabulary), ▶ to stand at its start, **frame** to key the camera to the view at its end, × to drop its stop;
**+ beat here** splits the beat at the clock (`morphAddStop`), **preview** opens the explainer page on it.
Hook `__box.beats()`.
A SHAPE FROM A FORMULA (28 Oct 2026, Tom: "1,2,3"): the toolbar's **ƒ** (`#bPlot`, `#plotPop`) plots a program of
a small language (`plotCompile`, read here, never eval): definitions a line, functions of your own (`F(t) = …`),
`sum(j, a, b, …)`, juxtaposition as multiplication (`16cos(3t)`, `cos 2t`), π, τ, e and the usual functions; what is
drawn is `r` (polar, y up, closed over a whole turn), `x` and `y` (a curve in t) or `y` (a graph in x), sampled
(`plotSample`; a 0/0 hole filled by its limit) and laid as an exact shape with Catmull–Rom cubic edges
(`plotCtrl`). The program, its range and the map from its units to the page ride on the shape (`sp.plot`: undo,
autosave), so the panel opened on a plot updates it in place (`plotRelay`, finding the map again from where the
shape is now). A scene's svg may carry one: any element with `data-plot` (and `data-t0`, `data-t1`, `data-n`,
`data-cx`, `data-cy`, `data-scale`) is drawn by it (`scenePlotOut`, `scenePlotsIn`). The `.tvfs` still holds the
geometry, not the formula. Hook `window.__plot` (`compile`, `sample`, `add`, `relay`, `of`).
IN AND OUT, EACH ITS OWN (28 Oct 2026): a clip's `in: {kind: 'fade' | 'draw' | 'cut', len}` and `out: {kind:
'fade' | 'undraw' | 'cut', len}`, lengths shares of the loop; with either, `show` is not read, and the five shows
are the same thing named (`morphClipIO`, which `morphShowFactor` and `morphDrawFactor` read; `morphClipNorm`,
`morphClipOut` keep and write it). The timeline's shows select adds drawn on then fades, drawn on then taken back,
and quick fades (`MORPH_CLIP_PRESETS`). In the scene link, the `.tvfs`, the SVG export and the AI vocabulary.
LABELS INTO LABELS AND SIMPLE MATHS (28 Oct 2026): a morph whose keys are different labels crossfades from one to
the next at each key's time (its `times`, or evenly over its clip), each part of each label a clip of its own
(`sceneLabelMorphs`); a label's `x_1`, `x^2`, `x_{max}`, `e^{iπ}` are set lower or higher at 0.7 of the size
(`sceneTextRuns`, each run traced by `sceneTextRun`). The Tangent Bridge scene uses all three.
TEXT IN A SCENE (28 Oct 2026): a scene link's (or a made scene's) `<text>` is traced into glyph rings
(`sceneTextOut`, `sceneTextRings`) and comes in as exact shapes, one per outer ring with its holes, yet counts
as one shape number (`sceneLabelsIn`: its other parts go after the last shape); a morph on it is made once a
part, a draw-on clip staggered across them, a camera fit taking them all (`sceneLabelMorphs`).

## Holes that morph

25 Dec 2026 (Tom: "Work on holes next"). Until then a shape with holes could go live only alone; two of them morphed
as leaves, with no holes. Now each key of an exact morph carries its own (`key.h = [{x, y, r, c, o}, …]`): hole i
of one key is hole i of every other, with as many corners, and `o` says how open it is, 1 as drawn and 0 shut to a
point (`HOLE_SEEN` is the least that is drawn). A pose is such a key too, so an edit, a kept pose or a new key has the
holes it was drawn with, and whatever moves the outline moves them (`exactCarry`).
- **Which hole goes to which** (`morphHolesPair`): the outlines are paired first, corner by corner. A hole's place
  in one outline is then carried to the next by mean value coordinates (Floater 2003, `exactPlaceIn`), and it goes to
  the hole nearest that place and nearest its size. Nearest pairs first, then partners are traded while that
  shortens the whole. One too far from any is left alone.
- **A hole left alone** shuts at that place, or at the nearest that keeps it inside the outline and off the other
  holes on the way. It is shut in the shape it has, carried by the outline's own affine map (`morphAffineOf`).
- **On the way** the corners and curves blend as the outline's do; how open blends between a key and the next
  only, never past open or shut, whatever the ease.
- **Written** in the `.tvfs` as the keys' `h`, which makes the scene version 3 (a player from before would fill the holes
  in; it refuses instead). A one-key morph writes `holes` as it always did. The SVG export gives each hole a path of its
  own in every frame, under `fill-rule="evenodd"`; the keyhole bridges it used to cut to them, which showed
  as lines where a shape had a stroke, are gone.

**Holes that keep apart** (26 Dec 2026, Tom: "yes, work on holes in morphs next"). A hole goes straight from its place to
its partner's, and three in a row that became three in a column met on the way: where two lay on each other the shape
was solid, and one that left the outline drew a piece of itself outside. Now holes that would meet, or leave the outline,
draw in toward their middles as much as it takes to pass, the smaller of two the more, and open again before the next
key (`morphHolesRoom`). A hole with no room at all goes away for a while. It is worked out once for each stretch between
two keys, at 16 places along it, from the keys alone; nothing of it is saved, and the player does the same. Holes that lie
on each other in a key, as it was drawn, are let be, and past a key (an ease that overshoots) nothing is done.

Measured on 1,592 icons of two open sets (Material Design Icons and Material Symbols): 742 morphs of two of them drawn at
random, 247 of these with two holes or more at both ends, and 150 loops of three, those whose own holes overlap before
any morph left out; at 17 places on the way (25 on a loop), the share of the shape where a hole lies outside the outline
or over another hole, at the worst place.

| | under 0.1% | 0.1 to 1% | 1 to 3% | over 3% | most |
| --- | --- | --- | --- | --- | --- |
| two keys, before | 604 | 82 | 35 | 21 | 9.4% |
| two keys, now | 734 | 8 | 0 | 0 | 0.4% |
| loops of three, before | 97 | 33 | 12 | 8 | 10.3% |
| loops of three, now | 148 | 2 | 0 | 0 | 0.2% |

On the way the holes cover 15.3% of the shape on average, before 16.1%. Making the keys takes 6 ms for the middle pair and
up to about 200 ms, as before; the first look at a stretch takes 3 ms more for the middle one and 70 at the most (90 with
a hundred holes at both ends). Tried and left out: a hole that goes by its place in the outline and not straight (no more
of it was open, at twice the time). The script and the icons are not kept here.

## Drawings of several pieces

25 Dec 2026 (Tom: "Work on pieces next"). Most drawings are more than one shape: 73 in a hundred of 7,447 Material Design Icons
are, and a word or a logo is. Until then two groups made live became one morph with every shape of both a key of it. Now,
when what is selected is two or more drawings (a group each, or a shape on its own) and at least one is a group, each
drawing is a key and each piece goes to a piece of the next (`morphDrawingsIn`, `morphDrawingsStart`). A group on its own is
as it was: its shapes are keys.
- **What it is made of.** Every piece is a morph of its own, so its corners, holes and colours blend as any morph's do.
  One leads, of the big ones the nearest to the middle; the others ride it (`run.parent`) and are marked `run.piece`. The live
  shapes are a group. A spin, path, motion, follow or facing set in the strip goes to the lead and carries them all
  (`morphRunToolLeads`); times, eases, rate, clip and trail go to every piece. On the timeline a drawing is one row.
- **Which piece goes to which** (`morphPiecesPair`): the drawings are laid over each other box on box, and a piece goes to
  the one nearest its place, size and colour, nearest pairs first and then partners traded while that shortens the whole. A
  line goes to a line, or to an outline that nothing fills (Lines that match, below), never to a filled shape.
- **A piece left over** opens from a point at its own place, or shuts to one: its key there is the piece at no size
  (`morphShutKey`). At the point it is not drawn at all, line and all, and it comes in over the first tenth of the way
  (`morphOpenAt`).
- **What lies over what** is as it is in every drawing, wherever two pieces overlap there. Where no one order would do,
  two partners are traded, or the smallest piece is made into two, one that shuts and one that opens.
- **Turning.** An exact morph spins about the centre of its pose; a lead spins about its keys' centres blended, which is
  where its pieces are carried from (`morphTurnCentre`), so pieces that touch stay touching.
- **In a scene link** a key may be a list of shapes: `{keys: [[1, 2], [3, 4, 5]]}` is two drawings, and the entry is the lead's (a
  later entry's `parent` or `look` names it so). A `<text>` in the list is all its letters. The editor writes the pieces out one by one, as entries with `piece: true` and
  `parent`, and `shut: [k, …]` for the keys whose shape only marks the point. In the `.tvfs`, `own.piece`.
- **In the gallery**: `weather` (sun, rain, moon), `word-length` (DAY into NIGHT), and two in strokes, `line-icons` and
  `line-button`.

Checked on 415 pairs of drawings drawn at random from three open sets (Twemoji, Phosphor's duotone icons, Material Design Icons), each
end of the morph against the drawing itself: none differed but in the smoothing of its edges, and exit gave every shape back.
Making a morph took 28 to 66 ms for the middle pair of a set, 167 ms at the most. Before it was built in, the pairing
was tried by itself on 160 pairs of icons of at most nine pieces (Material Design Icons and Material Symbols): the area where pieces lay over each other, at six moments on the way,
averaged 2.8% of the larger drawing (5.9% at the worst of the six). Opening a piece as a copy of its neighbour, tried beside it,
gave 17.9% (34.4%). The scripts and the icons are not kept here.

## Lines that match

25 Dec 2026 (Tom: "Work on lines next"). Icons drawn in strokes are nearly all open lines: every one of 120 drawn at random
from Tabler has one, and 116 of 120 from Lucide. A line went only to a line with as many corners, so of the pieces of two
such icons four in five shut to a point or opened from one. Now a line goes to any line (`morphLineKeys`).
- **Which corner goes to which** is found as for outlines (`exactMatch`), by where each place is and which way the line
  heads there, and an edge is split only opposite a corner of the other line. A line is matched as an outline of no
  width, there and back; its ends are its own, so an end goes to an end (`exactLineMatch`).
- **Which end goes to which** is whichever matches better, with the first line kept as it is drawn, so drawing it on starts
  where it did (`exactLineTurned`). The strip's **corners ◀ ▶** swaps a line's two ends (`exactRepair`; `pair: [0, 1]` in a
  scene link). An arrow is as it is drawn, since its head says which end is which. Two lines by themselves with as many corners go
  corner to corner as they were drawn, as before; in a drawing of several pieces they are matched like the rest.
- **An outline that nothing fills** can open into a line: it is cut at the place, and walked the way round, that matches the
  line best (`exactCut`). A line whose ends meet is an outline nobody closed (Tabler writes its circles so): with others
  like it, or with an outline, it is matched as an outline and closed (`exactClosed`). `morphKindOf` says which of the three a shape is.
- **A fill that comes or goes.** Where one key has a fill and another has none, the fill now comes in with the morph, in its
  own colour (`morphColsOf`); every key had the first one's, or none.
- **A scene link** wrote the keys of a line's morph as closed outlines, and it opened as one. It writes lines now.
- **In the gallery**: `line-icons` and `line-button`.

Checked on 300 pairs of icons drawn at random (150 of Lucide, 150 of Tabler), each end of the morph against the drawing: nowhere
further from it than 0.06% of the icon's width, as before the change. Of the pieces 48% shut or opened at an end, where 81% did
before, most of them because one icon has more pieces than the other. Making a morph took 27 ms for the middle pair, 131 ms at the most. All 46 examples
the gallery had are as they were to the last digit. The scripts and the icons are not kept here.

## Strokes

25 Dec 2026 (Tom: "Work on strokes next"). An opened SVG kept a line's colour and nothing else: every line was 2 pixels wide
at every zoom. The page drew it with round ends, and every file the editor wrote had it with flat ones. A line is now as its
file draws it (A LINE AS ITS FILE DRAWS IT in `draw.html`):
- **`lineStyle` on a shape** holds its width in the page's units (`w`), its ends (`cap`), its corners (`join`, `miter`), each
  only where it is not the editor's own line, which is round. A `lineWidth` on the shape is in screen pixels, as it was, and
  wins over `w`. `lineWidthOf(sp)` answers in screen pixels for either; `linePen` sets a canvas and `lineSvg` writes an SVG's
  attributes. A resize takes the width with it (since 30 Dec 2026 not of a shape that is resized by itself: A box resized keeps its
  outline, below), and the width slider keeps the unit and goes as far as a fifth of the drawing.
- **Read** from the browser's own computed style (`svgLineOf`), so a width on a group, in a stylesheet or under a transform
  is right; `vector-effect="non-scaling-stroke"` is a width in pixels. Only a file the user opens or pastes: the shapes the
  editor brings, and what the AI draws, are as they were. A shape with a fill and no stroke got the editor's outline
  until the same evening (**The editor's own outline**, below).
- **Written** in the SVGs, a `.tvf` (`#meta width`, `cap`, `join`, `strokeOpacity`; for a shape held as leaves too, since later
  the same day: `tvfPaintInfo` reads them and `tvfLineSet` gives them to the shape), a `.tvfs` (papers/tvf.md §2.10) and a
  scene link. A link that has them says `strokes: true`; one without it opens as it did, every line 2 pixels wide. What
  frames a drawing for a file leaves room for half its widest line (`lineOut`).
- **Lines that blend** (`run.pens`, `morphPensOf`). Each key of a morph has its own line, and its width, colour and strength
  are blended as the fill is; the line was the first key's all the way. A key with no line has one of no width. Ends and
  corners are the first key's. Set by hand on a live morph, the line is every key's. A motion that scales its shape scales a
  width in the page's units too (`morphWkAt`).
- **In the gallery**: `line-icons` and `line-button`, which say `strokes`.

Checked on four icons and three drawings of every end, corner and unit: the SVG, the link opened again and the `.tvf` opened
again differ from the browser's picture of the file by 0.5 to 2% of its ink, the edges' smoothing. The gallery's 46 other
examples are drawn on the page as they were; in their files, and in those of the flows, a line now ends round, as the page
draws it (`garden`, `explainer` and `bridge` have some). A Lottie file's strokes keep their ends and corners too. (Until
Big drawings and Shapes used again, below, a file of 150 shapes or more, or with a `<use>`, was read the older way, which closes
its open lines.)

## Dashes

25 Dec 2026 (Tom: "Work on dashes next"). An opened SVG's dashed lines came in solid, and the editor's own dashed and dotted
lines were solid in a `.tvfs`, the player and a scene link. Now (A FILE'S OWN DASHES in `draw.html`):
- **`lineStyle.dash`** is `'dash'`, `'dot'` or a list, dash and gap by turns, in line widths; `dashAt` is how far into it the
  line starts, in line widths too. So a pattern holds at any zoom, through a resize and under the width slider.
  `dashPattern(dash, w)` gives lengths; `linePen(c, sp, w)` sets a canvas's and `linePenOff` clears them; `lineSvg` writes them.
- **Read** (`svgLineOf`): lengths, percentages, an offset, and `pathLength`. A list of an odd length is gone through twice. A
  line that is all one dash is a file that draws itself on, and is read as solid. Two points and nothing between them are a
  line whatever fill the file leaves on them: a `<line>` with no `fill="none"` was dropped when it was not alone in its file.
- **A file with words or pictures in it** is read exactly when its lines are read, as any other is; the words and pictures are
  left out, as they were. It was read the older way, which closes open lines, and most charts are such files.
- **A closed outline's dashes start at its first corner**, on the page (`exactSegs`' `first`) as in an SVG.
- **In a morph** each key has its dashes (`run.pens`' `d` and `o`), made lists of one length by going through each again
  (`morphDashesTogether`). A solid line among dashed ones has the nearest one's with the gaps shut, so the gaps open in it. The
  blend keeps a dash and its gap together: what one would go below nothing comes out of the other. The ends are still the
  first key's, unless a key's dashes are nothing but ends (dots), and then they are that key's.
- **Drawn on** (a clip's `draw`), a dashed line in the animated SVG is seen through a mask that a solid one draws on, since
  drawing on is a dash of its own there.
- **In the editor** the line tool's strip has the ends (round, flat, square) and the corners (round, sharp, cut) after the
  dashes: for the next line drawn, and for the lines selected (`setLineEnds`).
- **In the gallery**: `dashes`.

Checked on six drawings of every kind of list, offset, shape and curve: the SVG, the link opened again and the `.tvf` opened
again have every dash where the browser's picture of the file has it, and so has the page. In the player a still's curve is
drawn as short straight pieces, 0.1 to 0.4% shorter than the curve, so towards the end of a long one its dashes sit that much further on. The gallery's other
examples are as they were, on the page and in their files. Not done: in a file read the older way an open line is left solid; a
Lottie file's dashes that change over time are read at one moment. (An arrowhead was not in a `.tvfs` or a link either, until "arrowheads that travel", below.)

## Big drawings

25 Dec 2026 (Tom: "Work on the 150-shape limit next"). An SVG of 150 shapes or more opened as leaves: it could not be edited by
its corners or saved by them, and its open lines were closed. The number was the leaves' own (CONVERT ON TOUCH in `draw.html`: a search for
each shape's leaf count, 4 ms a shape), and an exact shape has no such search. There is no number now (HOWEVER MANY SHAPES, over
`parseSvgExact`). Measured in the page's busy time and in what is saved, main against this, each pair at the same moment:

| | the coat of arms of Mexico, 780 shapes | a world map, 2,318 shapes |
| --- | --- | --- |
| opening | 1,280 → 526 ms | 1,606 → 1,216 ms |
| dragging one shape, 20 steps | 712 → under 50 | 997 → 1,051 |
| dragging all, 10 steps | 2,361 → 1,023 | 5,256 → 2,767 |
| one frame | 35 → 17 | 62 → 43 |
| the autosave | 1,574 → 706 KB | 3,672 → 2,689 KB |
| the `.tvf` | 5,924 KB in 1,328 ms → 838 in 38 | 16,536 KB in 3,370 ms → 3,094 in 102 |

What came with it, since files go by the exact reader now that did not:
- **No gold outline** on a shape that has only a fill, in a file of `LAZY_MIN_SHAPES` or more, as such files were drawn before:
  its line has no width (`lineWidth` 0), so the SVG saved has none either. The finer pen of a crowded file (`crowdPen`) is
  kept too. (A smaller file's shapes had the editor's outline until **The editor's own outline**, below.)
- **What a file hides stays hidden.** A layer put away (`display: none` on a group) came in as shapes, since only the element's own
  style was asked; so did what is `visibility: hidden`. A colour that is part see-through (`rgba`) keeps that. A shape filled by a
  gradient, which has no one colour, was left out if it had no line; it is kept, with no fill, as the older importer keeps it.
- **A curve that closes on its own start** is cut at its middle and is two corners. As one it was lost by an undo and by a reload.
- **The strip's pictures** follow a shape's curved edges and round corners, and leave a line open.
- **A `.tvf` of leaves whose shapes have different numbers of them opens.** It was refused ("inconsistent N across files"), and
  every drawing of leaves is like that once its shapes have settled on their own counts, so the editor could not open its own file.
- **The autosave** writes a curve's points to nine figures, beside corners kept to seven, where it wrote them all.
- **Arrange** leaves shapes exact, in a drawing of any size: the captions it writes asked every shape for its leaves (an exact
  shape's caption gives its corners now).

(A gradient is kept since later that day: Gradients, below; and so is a drawing too large for `localStorage`, about 4.4 million
characters, since the day after: Opening a file saves it, below.)

### Many shapes made live at once

26 Dec 2026 (Tom: "yes, fix the freeze next"). Selecting many shapes of a drawing and pressing live, which makes them one morph
with a key a shape, held the page for half a minute or more. From the press to the picture, main against this:

| | main | now |
| --- | --- | --- |
| a tiger, 60 shapes of 239 | 7.5 s | 0.4 s |
| a tiger, all 239 | over 25 s | 1.8 s |
| a map of the states, all 261 | 38 s | 1.0 s |
| the coat of arms of Mexico, 400 shapes of 778 | 23 s | 3.4 s |
| the same, all 778 | over 25 s | 14 s |
| a world map, 400 shapes of 2,318 | 21 s | 2.6 s |

The morphs are the ones main makes: keys and poses compared number for number, 174 sets by their leaves and four drawings and 90
sets of icons by their corners, no two further apart than rounding (1e-13 of the size). What it was (MANY SHAPES AT ONCE, `parts/morph-engine.js`):
- **By their leaves**, as a selection with an open line beside closed shapes goes, every shape is brought to the finest
  one's number of leaves. Each new leaf weighed all of the old ones, and all of it was done twice. It is one transform there and one
  back now (`morphLeavesFine`), for numbers that are powers of two, as leaves nearly always are; others go the old way.
- **Lining two shapes up** compared every turn of one with the other. One transform says which turns are nearest
  (`morphAlignNear`), and those alone are compared, so a tie is settled as it was.
- **By their corners**, every pose made anew the handles of each straight edge of every key. They are made once
  now, and a key that weighs nothing is passed over, which is all but one of them wherever a pose is a key.
- **Matching corners** looked at every corner, sharp or not, for each pair of sharp ones; and holes were given room on
  stretches where none is open.

Not done: past some 500 shapes the page is still held for seconds. Every key has a corner for every corner of every other, so the
work grows faster than the number of shapes, and what is left is spread over the matching, the undo's copy and the autosave. (A morph too large
for `localStorage` turned the autosave off; it is saved since later that day: Opening a file saves it, below.)

## Shapes used again

25 Dec 2026 (Tom: "yes, work on reused shapes next"). An SVG can draw a shape once and point at it wherever it is wanted again
(`<use href="#id">`): a chart's markers and the letters of its labels, a formula's, a flag's stars. A file with one `<use>` in it
opened as leaves. Every Illustrator file with a clip did too, for a `<use>` that stands in the clip and draws nothing.

`expandUseReferences` (EVERY COPY A FILE DRAWS, `svg-import.js`) puts a copy where each one stands, for the exact reader, the
older one, an explainer's files and 3d. It was there before, and dropped all a `<use>` says but its place: the markers of a chart
made with matplotlib, whose colours are written on the `<use>`, came in black. A copy has the colours, line and class of its
`<use>`, a symbol is fitted into the size asked for, and a copy with an id of its own goes by it. A file that asks for more than
200,000 elements of copies (a few lines can ask for billions) is refused, and says so; it hung the page.

| | before | now |
| --- | --- | --- |
| a matplotlib line chart, 176 copies | leaves, 1,269 KB, false lines across it | exact, 138 KB |
| a MathJax formula, 28 copies | leaves, 237 KB | exact, 86 KB |
| the seal of California, 572 shapes, two copies in clips | leaves, 4,693 KB, opened in 0.7 s | exact, 486 KB, in 0.1 s |
| 47 flags of flag-icons with a `<use>` and no clip or gradient | leaves, 36.8 MB in all | exact, 3.7 MB |

Put right with it, in the exact reader: `currentColor` is black until a file says otherwise (it was the editor's own pale grey,
so an icon that leaves its colour open came in grey); a group see-through makes its shapes so, each by itself; an `<svg>` inside
an `<svg>` stands where it is drawn, at its size; and a `foreignObject`, which Illustrator writes and which draws nothing, no
longer sends the file the older way. And the status line's short note ("1 exact shape…") no longer wipes, when its time is up,
what has been written since: a second file refused within a second and a half of the first lost its reason.

Not done: each copy is a shape of its own, saved in full, so a `.tvf` does not say that two shapes are one. (A clip and a mask were
not applied, and what a file draws past the edge of its page was kept, until CLIPS AND MASKS below.)

## Gradients

25 Dec 2026 (Tom: "Work on gradients next"). A shape that a file fills with a gradient came in with no fill: of 75 icons with
gradients from two public sets, 35.75% of the picture was wrong. Its gradient is kept now, and 0.17% is (0.86 at the worst, along
edges). It goes everywhere the shape goes: the page, moves and turns, copies, undo, the autosave, the `.tvf`, the SVG, a morph,
the scene link, the `.tvfs` and the player.

**What it is** (GRADIENTS in `draw.html`, by `selectionFillColor`). `sp.fill` is a colour and an opacity as ever, with
`grad` beside them: linear or radial, the map that lays it on the page, and its stops. The colour is the gradient's middle one, so
whatever knows only colours still has one, and a colour chosen by hand makes the fill plain. `grad` is never changed in place;
a fill is copied with `fillCopy(fill, map)`, never by hand, or the gradient is lost. `lazyXform` and `carryWithShape`, which
every move goes through, move it. As text it is one line (`gradText`, `gradFrom`; `papers/tvf.md` §2.12).

**What is read** (`svgGradOf`): its box or its page, percentages, `gradientTransform`, stops taken from another gradient, styles, a focus,
repeats and reflections (written out as more stops), a stop's own opacity, a group that leans, and the colour a file gives
for a gradient that is missing.

**A morph** (GRADIENTS THAT MORPH, `parts/morph-engine.js`; `run.grads`, one a key, null for a key of one colour). At a time each key's gradient is carried to
the pose by the affine map that best takes its corners there (`morphFrameOf`), and the carried ones are mixed: where they lie, and
stop by stop. A linear one is turned end for end where that is the shorter way. A key of one colour lends it to its neighbour's gradient. A linear one becomes a radial one
through the middle colour, which is the one moment both are the same. The player runs the same code (`npm run player`). The animated SVG moves
the gradient's own points and colours; a run that has both kinds is in it twice, seen by turns.

**An explainer's files** are put in one drawing, and an editor numbers its gradients from 1 in every file, so each
file's are given names of their own first (`explainerIds`; clips and masks too).

Not done: a pattern is no fill; there is no control that makes a
gradient or edits one; and Lottie's are still left out (`docs/player.md`). The reader for crowded or odd files
(`svg-import.js`) still gives none.

Tests: "gradients" in `tests/exact.mjs`, "gradients that morph" in `tests/morph.mjs`.

### Textures

27 Dec 2026 (Tom: "yes", to texture fills; "start with the texture fills, then the ball"). A shape may be filled with a small tile that repeats: clouds, wood,
marble, waves, weave or dots, after the colours in Fill's strip. Its size and turn are sliders in the panel that strip opens, and the tile is there to
be pushed, as leaves are: what is under the finger goes with it, one drag one undo.

**What it is** (TEXTURES in `draw.html`). A third type of `sp.fill.grad`, `'texture'`, with `tex`, {w, h, v}: a tile of shares, 0 to 255, coloured by the stops.
So it moves, is copied, saved, sent and read back wherever a gradient is, through the same functions. `tex` is never changed in place, and tiles alike share one.
Between its points it is read with the kernel (`texField`), from pairs and square roots with no sine called (Tom, of the pool engine: "notice that it uses ratios
just like tvf"), as fine as the canvas shows it, up to 1,024 pixels a tile. The text form is in `papers/tvf.md` §2.12.

**In an SVG** it is a `<pattern>` of a picture with its line of text beside it (`texSvg`), so a saved SVG opens with its texture. Such a file is heavier: about 27,000 characters
a texture, against 2,100 in a `.tvf`.

**On the ball** (28 Dec 2026, Tom: "Put textures on the ball"). "Roll it on a ball", under the tile, opens `ball.html` with the texture in the address, on the first of its two balls (`ballLink`), so the
address can be sent. Seen from above, about its middle, the ball is the shape as it is drawn. A flat tile cannot lie on a ball without a pinch or a seam somewhere: wound round like a globe's map it
pinched at the poles, a tile to each side of a cube showed the cube's edges, and two halves mirrored showed the mirror. It is laid on from three sides and mixed where they meet
(triplanar mapping, a known way): no seam and no pinch, but dots and weave are blurred a little in the mixing. Tiles smaller than a quarter of the ball's radius are shown at that size.

**What it does not do.** A pattern of an SVG this page did not write is still not read. An animated SVG has the texture's middle colour. A texture has one row
of colours, dark to light, so it is no photograph. Two different textures in a morph go through their middle colour.

Tests: "textures" in `tests/exact.mjs`, "textures that morph" in `tests/morph.mjs`.

### Gradients along lines

26 Dec 2026 (Tom: "yes, work on line gradients next"). A line drawn with a gradient came in as its middle colour. Of 34,711 public
icons and flags 2,448 have one, 2,350 of them in one emoji set. On 277 that do not move (250 of the emoji and the octopus, and all 26 others) the
saved SVG was 0.50% and 1.38% off the browser's picture, and is 0.36% and 0.44% off; none got worse. The octopus, which the
blurs had made worse, was 6.4% off and is 0.3%.

**What it is.** `sp.lineGrad`, what `sp.fill.grad` is and never changed in place either; `sp.stroke` is then its middle colour, and
`sp.strokeOpacity` how strong its strongest stop is. Copy it with `lineGradOf(sp, map)`; `linePaintOf(sp)` is the two together, as a fill is.
Whoever sets a line's colour sets it null. As text it is `strokeGradient` (`papers/tvf.md` §2.12), `sg` in the autosave.

**How it is drawn** (`gradStroke`). A canvas has no gradient on an oval that leans, and the pen must not lean with it, so
such a one is painted on a tile and the line is drawn with that. In an SVG it is `stroke="url(#…)"` (`lineSvg`).

**A morph** has it in each key's pen (`run.pens[k].grad`), so whatever puts pens in order keeps it, and the pens are blended by the
fills' own code (`morphPenFills`, `morphFillAt`'s last argument). A straight line does not say how it has moved sideways, so there
`morphFrameOf` leans on the turn and size that fit best. Echoes and a line being drawn on have it; the player runs the same code.

Two older faults were found by it and put right. A shape kept as its outline and made half as big had a line a quarter as wide on the page (its
file was right): it was drawn under the shape's own map. And a morph from no line to one had a hair of a line in the player,
as its scene did not say that its widths were the page's.

Not done: a control that makes one; Lottie's; a pattern along a line. `svg-import.js` gives none.

Tests: "gradients along lines" in `tests/exact.mjs`, "lines' gradients that morph" in `tests/morph.mjs`.

## Blurs and shadows

26 Dec 2026 (Tom: "yes", to blurs and shadows next). What a file's filters did was left out of it. Of 34,711 public icons and flags
3,093 have one: 2,986 are one emoji set, whose shapes get their roundness from shadows inside their edges. On 357 of them (all the others, and
250 of the emoji) the saved SVG was 3.20% and 1.23% off the browser's picture, and is 0.48% and 0.43% off. The worst of them, an inbox logo, was 42% off and is 0.15%.
One got worse, the octopus (4.2% to 6.4%), by a glow round a line that fades, which here had one colour; it is 0.3% since the line has its own (Gradients along lines, above).

**What it is** (EFFECTS in `draw.html`, after GRADIENTS). `sp.eff` is what the filter comes to, and not its steps: `blur`; `cast`, the shadows,
each `in` or behind; `only`, for shadows with no shape; `clip`, what cuts it once it is made; and `one`, a number that neighbours drawn together
share, since a third of the filters are on a group and its shadow must not fall where its shapes meet. It is in the page's units and never changed in place; copy it with
`effCopy(eff, map)`, and copies of a whole group go through `effApart`, or they would be one with what they are copies of. A move takes it along
as it does a gradient. As text it is `effText` and `effFrom` (`papers/tvf.md` §2.13).

**What is read** (`svgEffOf`): the filter is worked through as pictures of the shape's outline, moved and blurred, in it or not in it, so the ways Figma, Sketch and
hand-written files say the same shadow all come to one. `blur()` and `drop-shadow()` in a style too. The nearest filter
counts where one is inside another. What hides part of a filtered group cuts it after (`cutter.effect`), with the filter's own edge and the page's, and
only where the blur reaches it. A filter with anything else in it (noise, light, a hue turned) is left out whole, as before.

**How it is drawn** (`effPour`). The shapes are painted on a canvas of their own, by `drawShapeContours` itself given a `layer`, and the canvas's own shadows make theirs.
Each canvas is no larger than what can be seen of it, and there are small ones and large ones (`effPad`): an emoji takes some 40 ms to draw again at 1,000 pixels square, from 140 at first; the browser takes 22 for its SVG.
Seen from close by, what throws a shadow lies far off the page, and at 60 times its size the page hung: then each shadow has a canvas of its own, with fewer pixels where it is
blurred too far for them to show. The colour of a place is the same to 1 part in 255 at up to 2,000 times. (A browser's own blur stops at some 500 pixels, so its picture of the SVG is the one that changes.)
A pan or a zoom of a drawing that is slow to draw shows its last picture till it stops, as ever. Safari's canvas has no `filter`, so there it is blurred by three running means (`effBlur`), up to 1.3% off.
In an SVG it is a filter of up to a few steps on a group (`effGroups`, `effParts`). The views that take a shape apart show it without.

**A morph** (EFFECTS THAT MORPH, `parts/morph-engine.js`; `run.effs`, one a key): how far it is blurred and each shadow go from one to the next, and a
shadow only one key has grows where it lies. It does not turn with a shape that spins, as the light does not. The player runs the same code, and
the animated SVG moves the filter's own numbers. Echoes and trails have none.

Not done: a control that makes one or changes one; a Lottie file's (`docs/player.md`); a filter inside a filter (the outer is left out); a group blurred in linear light
(a file that does not say `sRGB`) is mixed as written, which shows only where its colours meet; a shadow spread wider than its shape is as wide as it. The reader for
crowded or odd files (`svg-import.js`) gives none.

Tests: "blurs and shadows" in `tests/exact.mjs`, "effects that morph" in `tests/morph.mjs`.

## The editor's own outline

25 Dec 2026 (Tom: "yes, fix the gold outline next"). A filled shape that nobody gave a line is drawn on the page with a gold
one, there to work by. It is the editor's and not the drawing's, but it went out in every export: a red square saved as an SVG came
back with a gold edge. `lineGuide(sp)` (`draw.html`) says when a shape's line is only that: it has a fill, and no line colour, width,
strength or style of its own.
- **It is in no export**: the SVG, the animated SVG, the scene file and so the player, pictures, videos, links and embeds.
- **A shape that would be lost keeps it.** A picture or a video with the page's ground in it, a scene link and an embed are seen on the
  drawing's paper (30 Dec 2026, "white paper" below; it was always `#08080a`), and an explainer's preview on the dark one, where a black shape with
  no line cannot be. `lostOn` asks: is its fill within a contrast of 1.4 of the ground, is it not lying on a shape that is seen, and is there
  nothing on it? Black letters beside a mark keep the line, black eyes on a face do not, nor does the plate behind a word.
  A morph is asked of all its keys' colours, so that its line does not come and go.
- **An opened file's filled shapes have none on the page either** (`fileLinesOnly`), but for one that would be lost there. That was so
  only of files of `LAZY_MIN_SHAPES` or more.
- **What is not changed**: an unfilled shape's gold line, which is all there is to see of it, and a line whose colour, width or dashes
  were set, or that new shapes were set to have (a pen wider than 2). A shape drawn here still has the gold outline on the page.
- A morph from a shape with only the editor's outline to one with a line of its own starts from no line, and the line grows in.
- The autosave gave each shape the page's finer pen as a width of its own, which made the outline a line; it does not now.
- **A `.tvf` keeps to it too** (the same day, Tom: "tighten the TVF format next"; `papers/tvf.md` §2.12): a filled shape whose file says
  nothing of a line has none, so the file no longer says `width:0px` of each, and one opened, added or pasted is given none here
  (`fileLinesOnly`). A line that shows in the editor's gold because its width or dashes were set is written with that colour,
  and one drawn with the page's own pen with that pen's width when it is not 2.

Of 51 files (flags, plots, an equation), 38 had gold in the SVG saved from them and none has; their pictures were 1.87% off the
files' own on average and are 1.43%.

## Opening a file saves it

25 Dec 2026 (Tom: "fix the autosave next"). The autosave follows the undo history: each step pushed asks for one, and so do a click, a
touch and the wheel. Opening a file starts the history again (`resetHistory`) and pushes nothing, so the drawing was saved only by
the next click or touch, and a reload before one brought back what had been there before it. `resetHistory` asks for a save now. The shape
a new page starts with is still not saved until something is done with it, nor is the one "new scene" brings, which clears the save last.
So a file just opened is the user's drawing to a link too, which asks before it takes its place; it used to take it without a word.

**A drawing too large for `localStorage`** (26 Dec 2026, Tom: "fix the autosave next"). A browser gives a whole site about five million
characters there. A map of 261 shapes made live is 5.9 million and 400 shapes of the arms of Mexico are 29, so such a morph was not
saved; and the page then stopped saving until it was loaded again, however small the drawing became. Now one too
large goes to the browser's database (IndexedDB), whole, and the next save goes where it fits (A DRAWING TOO LARGE FOR localStorage
in `draw.html`; `saveSmall`, `saveLarge`). The database answers a moment later, so:
- `tangent.scene.large` in `localStorage` names the save the database was given last and the one before it that it is known to have.
  While it is there the drawing is the database's. A small save takes it away and empties the database.
- At load the page keeps its canvas and shape browser out of sight until the drawing is there: 0.5 s for the map, 1 s for 300 shapes
  of Mexico. Nothing is saved meanwhile, and a link, a lab or a bucket's file waits for it (`_sceneBack`).
- It is written in pieces of 30,000 characters, in one transaction. In one piece, a save made as the page went was often lost, since Chrome
  fetches a value of more than 64 KB from the page after the write is asked for. In pieces, 16 reloads of 16 kept it.
- A save that takes long to write is written less often: eight times as long is left between two.

With no database, or no room in it, the page says so once, keeps the last drawing that fitted, and goes on trying. Checked: the map
and 300 shapes of Mexico come back with their keys, clock and view, and so does
a change made a moment before the reload, going live among them.

**A database slow to open** (27 Dec 2026, Tom: "Fix the autosave next"). It opens in some 15 ms, and in up to 1.5 s with the disk busy.
A page on its way out cannot wait for it, so that lost a large drawing in two places:
- **As the page went.** The database was asked for at the first save. A morph made live and reloaded at once, with it still opening, came
  back without its morph. It is opened as the page starts now. If it is still not open when the page goes, and the drawing fits nowhere
  else, the browser asks first whether to leave (`askBeforeLost`, listening only until it was open; always, since 29 Dec 2026, below).
- **At load.** After 8 s the page went on with the drawing from before, and the next click saved that one over the large one. Now it asks,
  every 8 s, whether to wait; the drawing opens as soon as it is there (`largeAwaited`). Told not to wait, it goes on as it did.

Not done: a database that says it cannot open, where it did before, is still gone on without at once. A phone may close a page without
the browser asking.

**Leaving before it is written** (29 Dec 2026, Tom, asked whether to fix it next: "yes"). The database takes some 20 ms to write a large drawing, and
the browser drops the write if the page has gone by then, though it was asked for. On an overloaded machine that lost a morph made live a
moment before a reload in 8 tries of 35, and the drawing came back without it. Nothing on a page can wait for the database as it goes, so
`askBeforeLost` now listens for good: leaving saves at once, and while the drawing is not written yet the browser asks whether to leave.
By the time that is answered it is written: 30 tries of 30. It asks only of a drawing too large for `localStorage`, left within a
second or so of its last change, or that the page has already said it cannot keep.

## Shapes that touch

26 Dec 2026 (Tom: "Work on the coordinate digits next"). A `.tvf` writes a shape's corners as finely as its size asks and no finer
(`tvfPlaces` in `draw.html`; `papers/tvf.md` §2.9, How fine the numbers are). That is far below what can be seen, but the joining tools
went by less: a union bridged a gap of a ten-millionth, so two pieces of one shape, cut on a slant, saved and opened again, could stay
two. Files by others had this all along. Of 40 pairs written to an SVG with two decimals, one piece's edge along part of the other's,
14 stayed two shapes.
- **`ringsLaidOn(A, B)`** comes before each step of Union, Subtract and Intersect. Where the second outline is nearer to the first than
  1/40,000 of the larger (and a thousandth of the smaller), its corners are put on the first's corners and straight edges, and the first's corners into its
  straight edges, so that they run along the same line. The first is not moved. Curves are not bent to each other.
- **`ringsUnlaid`** takes out a corner that was put in and is still there half way along a straight side.
- **A corner half way along a straight side** goes from the answer when it is no further off it than that rounding (`tvfHair`).

All 40 of those pairs join, and subtracting leaves the first shape as it was, where slivers were left on it. The flag of Uzbekistan, all 126 shapes united, is
one rectangle; it was 12 shapes. Of 623 pairs of overlapping shapes from 50 drawings, combined all three ways, 618 give what they did, and the other five
differ by less than can be seen.

## Lines left open

26 Dec 2026 (Tom: "yes, fix the open shapes in draw next"). In an SVG a path that is not closed is filled as if it were, and its line stops
where the path does. A shape here is one or the other: closed, or a line with no inside. So such a path was shut, line and all, and the side
the file left out was drawn. In `parseSvgExact`:

- **It comes in two**, what is filled and over it its line, open (`openShows`, and `run`, the outline as the file has it). A clip that cuts a line
  already did this. Nothing new is saved, and a `.tvf`, an export, a morph and the player need know nothing of it.
- **Only where it shows.** Ends that meet (within an eighth of the line's width, or 1/2000 of the page) are one closed shape as before, unless the line is thick and there is a
  corner there with flat ends, which leaves a notch. Of a path of several outlines, only the one left open comes apart, with its holes.
- **A line that goes past the page's edge by its width alone** is cut there now (`brims`, in `svgCutter`), and so becomes the band of it that is
  left, as any cut line does. Only outlines were looked at, so a flag's triangle, its side along the edge, had the outer half of its line beside the page.

Of 10,285 icons and flags with a line, from 22 sets, 574 have a filled path left open where it shows, and 33 a line that goes past the page so. Opened and
exported, 265 of the first are nearer the browser's own picture and none is further from it (1.12% of the picture wrong on average, now 0.99%; South
Africa's flag 4.2%, now 0.8%), and four of the second (Zimbabwe 25.6%, much of it from the whole flag sitting lower and smaller, now 1.3%). 150 others came out the same.

Put right with it, since the side that shuts an open arc is a chord of it: **a straight side that ends on one curve twice** was taken for the curve
(`curveOf`), so a slice cut off a disc within one of its quarters came to nothing. And a shape of one curve and its chord, two corners, was not taken by Union,
Subtract and Intersect.

Not done: the reader for crowded or odd files (`svg-import.js`) still shuts them.

Tests: "a line left open round what is filled" in `tests/exact.mjs`.

## Pushed leaves

26 Dec 2026 (Tom: "the advantage of tvf is the leaves, it allows for a push pull editing workflow. you missed that in your earlier assessment. but
leaves are heavy as indicated."; then "yes, build saving only the pushed leaves next"). A drawn shape turned into leaves lost its corners there and then, and was saved as
all its leaves, 6,070 bytes in the median for 418. Now it stays as it was drawn until it is pushed, and then only where it was. The file is its corners and
the leaves that moved (`papers/tvf.md` §2.9, "Leaves pushed"), 806 bytes for the same shapes pushed in one place.

**What it is** (PUSHED LEAVES in `draw.html`). A shape that is made leaves keeps what it was as `sp.base`: its corners, radii, smooth corners
and curves, never written to, and replaced when the shape is moved. Nothing keeps a list of pushes, so no tool has to know of them. `pushOf(sp)` finds them, by holding each leaf against its
place on the base (`basePlaces`). A leaf counts as moved when it is off by half the last decimal its file would have.

- **Whoever writes `sp.leafX` anew has to say what becomes of the base.** Moved, turned or sized: carry it along (`carryWithShape` does). As many leaves
  as before or fewer or more: `leavesAtCount(sp, n)`. A new outline altogether: `sp.base = null`. A copy takes it as it is. A base left behind makes every leaf look pushed, which is no harm but a long file.
- **How it is drawn** (`leafOutline`, `pushedLine`). Between two leaves that were not moved, the shape itself; elsewhere a smooth curve through the leaves. So a corner is
  sharp until it is pushed, and one that was pushed is as sharp as its leaves are close.
- **How it is written out** (`pushedRecord`, `pushedShape`). The saved SVG, a scene link, a scene's stills and the player get it as an exact shape: its own corners, radii and curves where it
  was not pushed, and a few fitted curves where it was.
- **Back to exact** does the same for good. The shape's own corners can be dragged again and so can the new ones, and the push is part of the outline: only undo has it as leaves again.
  Nothing pushed, it is the shape it was, to the last digit.
- **Unpush**, the last tile of the selection's, puts every leaf back in its place. The brush that restores goes to those places too.
- **An uneven stretch** makes a rounded corner's arc an oval, which a radius does not say, so the base then has it as a curve (`spelt`).
- **The autosave** has the shape as `held`, as an exact one, and the pushes as `pl`.

Opening, saving and exporting a drawing of 1,500 shapes made leaves takes less time than it did (its file is 0.6 MB, and was 9.2). Drawing it takes as long.

**Lines** (A LINE'S LEAVES, in the same place; 26 Dec 2026, Tom: "Work on strokes next"). A line made leaves had been a closed ring to every tool: a pull opened it into a loop,
its arrowheads and dashes were lost, and it was saved as all its leaves. Now it stays a line, and all of the above holds for it. Its leaves run out along it and back,
leaf N − 1 − k on leaf k, close together at the ends.

- **The two leaves on one place move together.** A tool that moves leaves asks `isLine(sp)`, and then either moves both (`leafPairs(N, true, ks)`) or works on
  the way out and copies it back (`lineBack(X, Y)`). One that moves only one of them makes a loop, which `isLine` then says is no line.
- **How far a pull reaches** is measured along the line and not in leaves (`wayAlong`), since they crowd at the ends. Without that the free end hooked towards the pull.
- **It is drawn as the way out**, not closed and not filled, and `lineMarks` puts on the arrowheads or the ticks and the length, as on an exact one. An arrowhead on a curve points along the curve's end.
- **A line of leaves with no corners** (a row tagged `ends`, a line with leaves taken out) is a line as well. Made exact it is fitted, an open line of a few curves (`fittedLine`).

600 lines made leaves are drawn, saved, opened and exported in less time than before: their file is 210 KB, and was 2,012.

**Shapes with holes** (LEAVES OF A SHAPE WITH HOLES, below that; 26 Dec 2026, Tom: "work on holes next"). One with holes could not be made leaves by the switch, and a brush or
a click that did it anyway filled the holes in. Now each hole has leaves of its own, so the outline or a hole can be pulled, and all of the above holds for each ring.

- **It is several rings in `state.subpaths` and one shape to whoever uses it**: its outline, the same object the shape was, and each hole after it, each with a base. They share a
  `textRun`, so they are filled as one path, and a `gid`, so they are picked, moved, copied, ordered and deleted together. `sp.ring` says they are one shape: its own group number on the
  outline, the same below 0 on a hole.
- **Ask `isFrozen(sp)`, not `sp.gid != null`**, where the question is whether a group's leaves are off limits, and `shapesIn(indices)`, not how many indices there are, where it is how
  many shapes. `isHole`, `ringsOf` and `placesOf` give the rest.
- **What asks a held shape with holes for its leaves** (`sp.leafX`) splits it there and then. Its holes go to the end of the list, so that no number a loop is holding changes, and
  behind their outline at the next `pushHistory` (`ringsTidy`). A tool that goes on to replace the shapes it was given has to ask first and tidy, as `mergeSilhouette` does.
- **Exact again** (`ringsToHoles`) it is one shape with holes, each ring by its own corners where they were not pushed. A morph, a copy the AI panel makes and a path do that first
  (`ringsJoined`).
- **What writes a drawing shape by shape** goes through `wholeShapes()` and `wholeRecord(sp)`: the animated SVG, a scene. (A scene link says a word by its letters, as a `.tvf` does, `tvfSaid`, since 29 Dec: Typed words, saved.) That gives a word's letters and a donut their
  holes there as well, which came out filled in.
- **In a `.tvf`** it is one shape, with `push` for its outline and `holepush` for its holes.

A press inside a group of exact shapes had turned all of them into leaves (`groupHullRects` asked for them). It reads their outlines now.

**Words and donuts** (`tvfSaid`; 26 Dec 2026, Tom: "yes, fix words and donuts next"). A word, a holed shape from the library and a traced picture are leaves in several rings that
share a `textRun`, each a shape of its own in the drawing but filled as one path. A `.tvf` had them ring by ring, so their holes were filled in when it was opened.

- **In a file they are shapes with holes now**: a donut one, a word one a letter, a bullseye two. `ringsNested` says which ring is a hole in which, for this and for a word made exact.
- **Rings that cross are cut apart** (`outlinesNested`, by the cutter Combine has), a mandala's petals and a hole pulled out through its rim: what is written is the shapes that are seen, their
  curves pieces of the same curves. A reader need not then fill even-odd, and 3d, which hung on holes that cross, has the right volume. A mandala made exact looks as it did for the same reason.
- **Each ring is curves through its leaves** (`ringSaid`), a sixteenth of a pixel away at the page's own size, or a third where the leaves are so jagged that their curves would be
  longer to write. The 24 filled shapes of the library with holes, saved and opened, differ from what was saved in 0.16% of the canvas's pixels at the most and half of them in under 0.05%, where up to 37% was wrong.
  20 of the 24 files are shorter than they were, a donut's 3.4 KB for 12.
- **They open exact**, with leaves when they are asked for (`bt-mode`). What a word says and what the library made a donut from are not in a `.tvf`, as they were not.
- **Said by its leaves, as it was**: a word with no holes; one whose letters are painted one by one, which the canvas draws with its holes filled in too; and one ring saved from
  the edit view, by itself.

In a morph the shape stays exact and the push goes from key to key (below, 26 Dec 2026: pushes that move over time). Not done: a corner cannot be dragged from under a push that stays a push: made exact first, both are corners.

Tests: "pushed leaves", "leaves of a shape with holes" and "words and donuts saved with their holes" in `tests/exact.mjs`; what a reader makes of the tag in `tests/unit.mjs`.

## Clips and masks

25 Dec 2026 (Tom: "yes", to working on them next). A file can hide part of what it draws: a clip shows only what is inside a
shape, a mask shows by how light another drawing is, and nothing is seen past the page's edge. All three were ignored, so a round
flag came in square, with everything behind it. Over 421 icons with a clip or a mask from seventeen public sets, 10.99% of the
picture was wrong on average and 1.28% is now; over 240 others, not looked at until the work was done, 14.97% and 1.52%; and 320
with neither, checked for harm, went from 0.66% to 0.46%, none of them worse.

**Each shape is cut as it is read** (CLIPS AND MASKS in `draw.html`, before `parseSvgExact`). One that is left whole is the file's
own, corner for corner. One that is hidden is not there. A cut one is the part that shows, an exact shape like any other, its
curves still the file's curves, by the boolean that Combine uses (`ringsBoolean`). So nothing new is saved: a `.tvf`, an exported
SVG, a morph and the player know nothing of clips. The hidden part is gone from the drawing; the file it came from has it.

- A clip may be given by several shapes, by one used again, with rules of its own for filling, in its element's box, on a group
  round the thing, or on another clip; they are taken together.
- A mask is read as areas, each showing by one amount: its lightness, or how solid it is. A shape under two of them comes in two
  parts, each as strong as it shows.
- A line that is cut becomes the band of it that is left, a filled shape. A hairline that loses only the ends of its width, as a
  chart's do at its frame, stays a line.
- The page's edge cuts only a file that is opened or pasted, and only what goes past it (a line's width counted, since 26 Dec) by more than 0.4% of the page. A scene and an
  explainer keep what is off the page: a thing may wait there to come in. An explainer's files each keep clips of their own
  (`explainerIds`).

Put right with it: a star drawn in one crossing stroke, and a ring inside another turned the same way, are solid, as a file means
them, where they came in with holes. And a hole with an island in it, whose middle lay on the island, went to the island.

`ringsBoolean` looks only at edges that lie over the same stretch (`edgeBands`), and keeps a region's edges for the next cut
(`ringsEdges`), since one mask may cut 260 shapes: the flag of Wales took 28 seconds and takes two. Its answers are the same, on
4,500 pairs of random shapes.

Not done: a mask that fades is taken at its middle amount; a clip made of text or a picture, or
given as a shape in the style (`clip-path: circle(…)`), cuts nothing; a line of a width that does not scale is kept or dropped whole. The reader for crowded or odd files
(`svg-import.js`) still ignores all three.

Tests: "clips and masks" in `tests/exact.mjs`.

## The animation's bar and strip

**14 Nov 2026** (Tom: "animation, morphing etc could be improved similarly. what do you think?", then "1 2 3": Animate as
a tool with a footer, motion presets as tiles, Export as its own footer). The drawing tools had just become a button on
the top bar with their choices as tiles in the strip at the foot; a live morph still had one bar of thirty controls
there. Now, while a morph is live:

- `#animBar` stands just above the strip: play (`#abPlay`, pressing `#bMorphPlay`), the time slider and its reading
  (`#morphT`, `#morphTVal`, moved out of the morph bar as the page starts, so their handlers are the same ones), and the
  chips Keys, Motion, Ease, Effect, Export, More and Exit.
- The strip shows the chip's values, each a tile with its word under it (`animTile`): `MODES.animKeys` (a tile a key of
  the first morph, pressing `morphSetT` to that key's time, then Add and Delete pressing `#bMorphAddKey` and
  `#bMorphDelKey`; rebuilt by `animSync` when the key count changes), `animMotion` (the options of `#mrMotion` but
  chain, set on the select with a `change`; with no morph selected every live shape is selected first), `animEase`
  (`#morphEase`), `animFx` (`#morphFx`) and `animExport` (`#bMorphVideo`, `#bMorphGif`, `#bMorphSvg`, `#bMorphTvfs`,
  `#bMorphLink`, `#bMorphEmbed`).
- More (`body.anim-more`) shows the morph bar, which holds everything else: loop length, hold, gravity, wind, the path,
  trails, fps, lag, keep, the timeline. The bar is in the page's column either way: shut, it is no height and a margin
  the height of the animation's bar and the strip (`--anim-h`, set by `animSync`), so the canvas ends above them, as it
  ended above the old bar.
- Animate (`#bMorphOpen`) with a selection presses `#bMorphLive` at once; with none, its popover opens as before (the
  static blend strip and the options are there); while a morph is live it shows or hides the strip.
- The engine did not move. `animSync` runs with every redraw (from `__selStripSync`), and a `MutationObserver` on the
  body's class starts and ends the mode, since `morphBarSync` is the one place the class is set.

Tests: "the animation's bar and strip" in `tests/morph.mjs`. The other morph, motion and player checks drive the morph
bar's own buttons, so `tests/harness.mjs` starts every page with More up (`window.__animMore`). One motion page is 160
taller, the canvas being that much shorter than it was under the old bar at that window size.

**14 Nov 2026, later** (Tom: "1 2 3 4 5": Path and trail as a tool, a Physics chip, a Timing chip, the More bar emptied,
key tiles that show the pose). The chips are now Keys, Motion, Ease, Effect, Path, Physics, Timing, Export, Advanced and
Exit, on one line that pans on a phone.

- `animPath`: Draw (arms `morphPathRecArm`, the morph's own "draw path": it plays while a line is drawn on the canvas,
  which becomes its path; with no morph selected every live shape is selected first), Ride line (`#bMorphPath`, for a
  line selected in the drawing), Along and There & back (`#morphPathMode`), Turn (`#tMorphTurn`), and the trail: none,
  echoes, ribbon (`#morphTrail`). Its dial is the trail's length.
- `animPhysics`: gravity floaty, medium, heavy (`#morphGravity` at 100, 200, 400) and wind left, none, right
  (`#morphWind` at -50, 0, 50). Its dials are the two sliders themselves.
- `animTiming`: a loop of 1, 2, 4 or 8 seconds (`#morphLoop`) and no, short or long hold (`#morphHold` at 0, 20, 50).
- `animAdv`: the timeline, onion skin, keep this pose, 24, 30 or 60 frames a second. Its dial is the detail lag.
- Effect's dial is its strength (`#morphFxAmt`).
- THE LIT CHIP'S DIALS (`ANIM_DIALS`, `animDials`): a small panel standing on the animation's bar, each dial a slider of
  its own that writes to the morph bar's and fires its `input`.
- A KEY'S TILE IS ITS POSE: the engine's `morphOutlineAt(run, t)` at the key's time, fitted to the tile.
- The More chip is gone, and with it the page's way to the morph bar. The bar is still the holder of every control the
  tiles press, and the checks still open it (`window.__animMore`).

The check in `tests/morph.mjs` goes on through the four new chips.

**14 Nov 2026, later again** (Tom: "1 2 3 4 5 6": one shape's settings in the footer, the old bar removed, the edit
view in the same pattern, Fill and Outline as tools, a key retimed from its tile, a phone pass on the bar).

- ONE SHAPE'S OWN SETTINGS: a Shape chip (`animShape`). Tiles for ×1, ×2, ×3 round its keys a loop (`#mrRate`), no
  spin, spin, spin back (`#mrSpin` at 0, -1, 1), the scene's trail or echoes or a ribbon of its own (`#mrTrail`),
  stagger, copies, and "all settings", which brings up the morph's own panel. Its dials are how far ahead of the clock
  it runs (`#mrPhase`) and where along its path it starts (`#mrAt`). The panel no longer comes up by itself when a live
  shape is selected (`_mrAsk` in `morphRunToolSync`); `morphRunToolSync` keeps the panel's controls true while it is
  shut, since the dials read them. The checks have the panel as it was (`window.__mrAuto`).
- THE OLD BAR IS SHUT FOR GOOD: `body.anim-more` and `window.__animMore` are gone. `#shapeBar` is no height and a
  margin while a morph is live, and its controls are still what the tiles press. Thirty places in `tests/morph.mjs`,
  `motion.mjs` and `player.mjs` that clicked its buttons or chose from its selects now `dispatchEvent` a click or set
  the value and fire `change` (`$eval`), since Playwright will not click what cannot be seen.
- A KEY IS MOVED IN TIME BY ITS DIAL: `ANIM_DIALS.animKeys` is `keyDial`, an object with `get` and `set` in place of a
  slider's id. It is off between keys; on a key it calls `morphSetKeyTime` for every live morph with as many keys and
  stands the clock on the key where it now is. Keys are not reordered: a key's place in the order is its time.
- ON A PHONE THE CHIPS ARE IN GROUPS (`body.phone-bar`, set where `PHONE_BAR` is asked): Keys, Move (Motion, Path,
  Physics), Feel (Ease, Timing, Effect), Export, More (Shape, Advanced), Exit. A group chip (`.ab-group`, `data-open`)
  sets `#animBar`'s `data-group` and turns the strip to the group's chip in use or its first; `#abBack` goes back. A
  group is lit while one of its chips is.
- The edit view was not changed. Its bar is sixteen switches (the instruments, the lock, undo) with no values to put
  in a strip, so the pattern of options above and values below has nothing to hold there.

The check "the animation's bar and strip" in `tests/morph.mjs` covers the dial, the Shape chip and a phone's groups;
"fill paints the shapes tapped" in `tests/editor.mjs` covers the paint (told in `CLAUDE.md`).

**14 Nov 2026, the morph bar's markup deleted** (Tom: "5", of "delete the old morph bar's markup": the tiles and the
checks call the engine instead of pressing hidden controls). `#morphBar` and its thirty controls are out of the page;
the time slider, its reading and its tick list are written in `#animBar` where the script used to move them.

- THE ANIMATION'S CONTROLS ARE A TABLE, NOT A BAR (`draw.html`, where the bar's listeners stood): `animCtl`, got through
  `animCtlOf()` (a function declaration, so the parts that run earlier in the start can add to the same table). Buttons
  are `{ press(e) }`: `play`, `keep` (shift freezes), `prevKey`, `nextKey`, `addKey`, `delKey`, `path`, `video`, `gif`,
  `svg`, `tvfs`, `exit`, and from the parts `timeline` (`parts/timeline.js`), `link` and `embed`
  (`parts/scene-link.js`). Values are `{ get, set }`: `onion`, `turn` (booleans), `fx`, `ease` (with `options`, the
  tiles' list), `pathMode`, `trail`, `fps`, `loop` (seconds), and the sliders with `min`, `max`, `step` in the old
  slider's units: `fxAmt`, `hold`, `gravity` (100 to 400), `wind`, `trailLen`, `lag` (with `done`, the undo step taken
  when a dial is let go).
- The values were always the engine's. `morphTimelineSync` used to copy them into the controls each frame; that is
  gone, and `get` reads `state`, `morphLive` or the first run where the copy was made from.
- `morphBarSync` (the engine) now only sets `body.morphing` and the slider and its reading. The player's build stubs
  it, so `player/tvf-player.js` did not change.
- The checks: `window.__anim.press('addKey')`, `.set('ease', 'inout')`, `.get('loop')` where they dispatched clicks on
  hidden buttons and read hidden selects. `tests/labs.mjs` knows `parts/timeline.js` by its new first line.

**15 Nov 2026, the bar goes with its strip** (Tom: "Morph bar does not close when footer closes or changes"). The
animation's bar stood above the strip for as long as a morph was live, so with the strip closed, or turned to Fill or
the selection, it was a row of chips over nothing of theirs. `setMode` now sets `body.anim-bar` while the strip's mode
is one of the `anim…` ones (not `animPick`, which is before a morph), `#animBar` shows only under it, and `#shapeBar`'s
margin is the strip's 104px without it, so the canvas takes the bar's room back (`resizeCanvas`). The morph's own panel
goes too (`_mrAsk` cleared). Animate on the top bar, lit while a morph is live, turns the strip back to Keys and the bar
returns. The check in `tests/morph.mjs` ("the animation's bar and strip") covers it.

**15 Nov 2026, the slider's own row and the chips' ring** (Tom: "the morph time slider should be on the top row, all by
it self, and centered, full width except its maximum width is 640 pixels. the keys, motion, path buttons should be
fitted with the same fish eye wrap around, with the button width being the maximum button width"). `#animBar` is two
rows. `#abT` holds the slider alone, centred, `width: 100%` to a `max-width` of 640px. `#abRow` holds play, the time's
reading (`#morphTVal`) and `#abChips`, a `.controls` ring made by `makeRing` the first time the bar is up (`animRing`):
the chips are measured once at their natural widths and all given the widest (`--ab-w`), so the ring's pitch is one
number. Eleven fit a wide screen as a centred row; on a phone they are the fisheye ring, dragged or thrown round. The
phone's groups (Keys, Move, Feel, …) went, since the ring does their work, and a lit chip pressed again now stays lit
(its strip closing would take the bar away). The ring is not turned to the lit chip by the code: `focus(i)` did not
centre it there, and a chip just pressed is in view anyway.

**15 Nov 2026, play goes with the slider** (Tom: "the time slide and connected button need to be on their own row").
Play and the time's reading had been put on the chips' row to leave the slider alone; they are the slider's, so `#abT`
is play, the slider (up to 640px) and the reading, centred together, and `#abRow` is the chips' ring and nothing else.

## 1 Dec 2026: the chips are glyphs, and the bar is nothing to press

Tom, after the foot lost its plate and its words that day: "draw glyphs for chips and the background should be
transparent, pass events to the footer if not interatcting with the buttons". The animation's chips were the one row of
the foot still written out (Keys, Motion, Path, Physics, Ease, Timing, Effect, Export, Shape, Advanced, Exit), words in
pills. Each is a picture now, 40 by 36 like a button of the top bar: two diamonds for the keys, a ball and its bounces,
a line with a dot and an arrow, a ball falling to a floor, an ease curve on its axes, a stopwatch, a spark, an arrow out
of a tray, a pentagon, three sliders, a cross. The word is still in the chip (`.cap`, not shown, and the `aria-label`),
so the checks that read a chip's text read what they did, and the name comes in the popup the top bar's buttons use
(`BUTTONS` in THE BUTTONS SAY THEIR NAMES takes `#animBar .ab-chip`). The bar has no plate (it went earlier the same
day) and takes no press: `#animBar` is `pointer-events: none` and its buttons, the slider, the reading and the dials
are `auto`, so a press beside the chips lands on what is under the bar. A drag that starts on a chip still turns the
ring; one that starts between chips does not, since it is no longer the bar's.

Checked: the morph part's "the animation's bar and strip" step. Not checked on a phone in the hand.


## 1 Dec 2026: the drawing runs under the foot while a morph is live

Tom: "to footer is still not transparent. i've asked numerous times for this. what is wrong/". Every plate had gone
(the strip's, the tool strips', the animation bar's) and outside a morph the drawing showed through the foot. In a morph
it did not, and not for a plate: `#shapeBar`, empty since the morph bar went, was kept for its margin, 104px and the
animation bar's height, which ended the canvas above the bar and the strip. On a phone that was the canvas stopping at
580 of 780 pixels, with the page's dark ground under the buttons. The margin is gone (`body.morphing #shapeBar` is not
shown); the canvas is the window's height in a morph, and the bar and strip stand over the drawing. Measured on a 390 by
780 window with a drawing zoomed past the edges: the canvas's foot at 780, the drawing behind every button.

**The drawing framed above the foot** (8 Dec 2026, Tom: "Fix the failing tests"). With the canvas running under the foot
since 1 Dec, three things still framed the drawing as if the canvas stopped above the bar. A fit knew only the shape
browser as its wall (`fitReserve`): it now takes the highest of what is up at the foot (`footWall`: the browser, a
tool's strip, the animation's bar, the AI's). A scene opened was framed over the browser, and its morphs then brought the
animation's bar, which stands higher: the physics-by-hand check's table sat under the Keys chip, and its press turned
the chips instead of dragging the table. When the bar comes up for a scene just opened (the morph's watcher, `_frameAfterBar`)
the view is moved into the band left, and shrunk if it must be (`viewIntoFootWall`). It is not fitted again, because a fit reads
every shape's leaves and that turns an exact shape into leaves. A scene with a camera frames itself. A row of shapes laid out while
the foot was put away read the fallback width of 600px, and came back centred on 300: the foot brought back lays the browser out
again (`__foot.set`). The checks that predated 1 Dec (the canvas no longer gains room when the bar goes) and 6 and 7 Dec (a click
on the empty drawing puts the foot away; several held have the rotate grip) were brought up to date.

## 26 Dec 2026: pushes that move over time

Tom: "work on pushes that move over time next". A pushed shape in a morph went by all its leaves: its corners rang, its scene was 256
places a key, and the leaves of a live exact shape could not be pulled at all. Now the drawing stays exact and what was pulled goes from one
key to the next.

**To use it**: make a shape live by itself, `+ key` (on a still it now adds a second key, the same as the first, and stands on it), switch the box to
leaves and pull. The key the clock is on takes the pull; between two keys it makes a new one, as any edit there does. Or make a shape and a pushed copy of it live together.

- **What it is** (PUSHES THAT MOVE OVER TIME in `parts/morph-engine.js`). An exact morph as any other, and beside its keys `run.push`: how many leaves, `N`, and the shape
  they are counted on, `base`. Each key has its own shape, `key.own`, and its pushes, `key.p`, how far each leaf is off its place there.
- **`run.keys`' own `x`, `y`, `r`, `c` are worked out from those** (`morphPushKeys`, by `morphKeysNew`): one list of corners for all the keys, the shape's own where no key was
  pushed and the curve through the leaves where one was. So the blend, the clock, the svg, a trail, the scene link and the player know nothing of pushes. Whoever writes a key's `own` or `p` calls
  `morphKeysNew(run)` after.
- **One curve for several leaves**, from a leaf to a leaf, where it is within a twenty-thousandth of the shape's size in every key. A corner rounded in any key that a push comes near is written as its four curves
  in all of them.
- **Leaves to pull** (`run.leaves`, `morphLeavesTurn`). While the clock stands still the live shape can be held by its leaves, `sp.base` and all, pull after pull; it is exact as it plays and in every
  picture and file, and has its leaves again when it stops. Between two keys what the leaves show is close to the blend and not quite it: the pose is the exact one's.
- **An edit** (`morphPushEdit`) is told apart into the shape moved, turned or sized, a corner of its own dragged, and leaves pushed. A corner of the exact view that is a leaf takes the leaves up to the
  corners either side with it, less and less.
- **Going live** (`morphLiveStart`): shapes that are one shape moved, turned by less than an eighth or sized, with pushes or without, are keys of one shape (`morphPushedKeys`). A pushed shape with a different one is
  taken as it is drawn (`morphAsDrawn`) and matched as exact shapes are. One that shows its leaves with none pushed is the exact shape it was.
- **Saved** as the format has it (`papers/tvf.md` §2.10, `push` and `p`, version 4), in the `.tvfs` and in the autosave.

339 icons' largest shapes, each with a copy pushed in one place, all go live exact, and each key draws as the still did, to 0.08% of the picture's pixels at the most.
None did before. The scene is 1,388 bytes in the median for 6,077, the animated SVG 58 KB for 105 (2.1 since the fewest frames, below).

Not done: a live shape with holes is not pulled by its leaves (push it before it goes live; the status bar says so). With a lag or an effect set, a pushed shape still goes by its leaves. Unpush is with the
selection's buttons, which are put away while a morph is live, so a pull there comes off by undo or by pulling it back.

Tests: "pushes that move over time" in `tests/morph.mjs`, "a push goes from key to key" in `tests/unit.mjs`.

## 26 Dec 2026: a morph goes with its shape

Tom: "fix the leftover morph bar next". With a morph live, opening a file left the old morph's bar and its keys on screen over the new
drawing, and hid the shape browser. A new scene and deleting the morph's shape did the same.

- **Why.** A live morph whose shape has been taken off the page ends (`morphCheckStale`), and that was asked only where shapes are
  picked (`applyShapeSelection`) and by the timeline. Opening a file, a new scene and a delete do not go through there.
- **Now** it is asked in `pushHistory` and `resetHistory` too, one of which every change to the drawing comes to, before what is there
  is put down. With no morph live it costs nothing. Of two morphs only the one whose shape has gone ends. Deleting a morph's shape and
  undoing brings the morph back live, as it did.
- **The shape browser came back 200 px left of the middle.** While the bar has its place the strip is `display: none` and has no width, so a
  row laid out then was laid out for 600 px. It is laid out for the last width it had (`stripWide`), and again when its width arrives,
  since the window may have changed meanwhile. Laying it out again when shown was not enough by itself: a bar that comes and goes within one
  frame is a change the page never sees, which a busy machine showed.

`tests/morph.mjs`, "a morph goes with its shape", does each of these with a still morph, and opens an svg and a `.tvf` over one that plays;
and deletes a morph's shape in the frame its bar comes up.

## 26 Dec 2026: an animated SVG is the fewest frames that draw it

Tom: "yes" to working on smaller animated SVGs. Every morph was written as 47 outlines at the least, 24 each way, evenly apart, even one that goes
straight from a key to the next, which two outlines draw. Outlines were 94% of every file.

- **Written** (`smilPlaces`, `smilEase`, `smilList`). The motion is looked at as closely as before, or closer, and from each place the list goes on to the
  furthest one that a straight stretch reaches, or one straight in shape and eased in time: what an ease, a hold and a swing are. The
  times are SMIL's `keyTimes`, the eases its `keySplines`. An outline or a place left out is drawn within half a unit of where it was, in
  a drawing 1000 long (`SMIL_OFF`). Colours, line widths, dashes, strengths, gradients, effects and the camera go the same way, to a five-hundredth of how far
  each goes, looked at 480 times a loop, since a shape that comes or goes is a jump its outline says nothing of.
- **An outline's text** (`cubicFramesD`). Every corner was a cubic of no length and every straight edge a cubic. A cubic is now written as the least it is in all of
  a shape's frames: nothing, a line, one that carries on from the last (`s`), or a cubic; each place told from the one before.
- **A shape that only moves, turns and sizes** is its outline once and those three. Sized only where it has no line and no gradient, which would be sized with it.
  Where its x and its y are shorter apart they are two lists: an orbit is two swings, each a few eased stretches.
- **Looked at** each morph on its own, doubling as before, but past 240 as long as that brings it nearer (to about 1,000): fifteen
  pendulums at 240 were a hundredth of the drawing off.
- `morphSvg({frames: n})` writes that many, all of them.

| | before | now | gzip before | gzip now |
| --- | --- | --- | --- | --- |
| the gallery's 49 scenes, in all | 22.6 MB | 1.94 MB | 3.93 MB | 0.48 MB |
| their median | 111 KB | 11.6 KB | 12.8 KB | 2.2 KB |
| 28 pairs of icons, one into the other, median | 65 KB | 3.4 KB | 13.2 KB | 1.5 KB |
| 30 pairs, eased, median | 67 KB | 4.8 KB | 15.3 KB | 1.7 KB |
| 339 icons, each to itself pushed in one place, median | 58 KB | 2.1 KB | | |
| 29 loops of three icons, median | 58 KB | 29.8 KB | 16.5 KB | 12.1 KB |

Against the poses the page has, at 240 times of the loop, the outlines are on the whole nearer than they were: 0.29 of a unit off in the mean for 0.37 over the gallery
(1.4 at the worst for 11), 0.22 for 0.30 over the icons (0.8 for 2.7). The camera is ten times nearer. Simple straight morphs are further off than before, by
up to 0.4 of a unit, where they were all but exact (0.5 at the worst for 0.1).

Not much smaller: a loop of three keys or more, whose way is a curve in all its numbers at once, so it needs its frames (8 of the 29 are a little bigger zipped);
put right the same day, below.
Two gallery scenes are bigger: the pendulums, 42 KB to 112, which were drawn wrong, and the procession, 36 to 39. The `.tvfs` scenes had been a seventeenth of
their animated SVGs in the median; they are now two thirds, and 12 of the 49 are smaller as an SVG. Played in Chromium only; tried in Firefox and WebKit the same day, below.

Tests: "an animated svg is the fewest frames that draw it" in `tests/morph.mjs`. Five older checks read the lists by position; they now count corners, or ask the browser where things are at a given time.

## 26 Dec 2026: a loop is a few waves

Tom: "yes, work on loops next". Three keys or more on a ring were only halved by the fewest frames. Between them every number of the outline is a sum of waves,
once round the loop, twice round, up to half as many as there are keys, and a wave is what no few straight stretches draw.

- **Written** (`smilWaves`). SMIL adds an animation to what is under it (`additive="sum"`). The outline is what is left when its waves are taken out, one
  outline or a few, and each wave is two short lists on top, a cosine's and a sine's, whose quarters and halves are one ease each, to two parts in ten
  thousand. What they are off by stays in what is left, so an outline is still within half a unit of where it was, in a drawing 1000 long.
- **Every sum is nothing as the loop starts**, so a file that is not playing is its first frame, as before.
- **A wave twice in a loop is a list half as long**, where that is a whole number of milliseconds. Firefox keeps time in those: a third of a loop of 4 s, told as
  1.3333333 s, was off by 15% of its travel there after 100 loops, and by nothing to speak of in the other two.
- **Eased, held, or with keys at times of their own**, the waves go by the morph's own time and are lists of a few more places.
- **What is left is told as how far it is from the first**, also a sum, where that is a tenth shorter: it is when little of the outline moves.
- Waves are taken only where they come to fewer outlines, and only for a morph that goes round: not one out and back, one whose ease goes past its keys, or one
  told to go straight from key to key.

| median | before the fewest frames | with them | now | gzip before | with them | now |
| --- | --- | --- | --- | --- | --- | --- |
| 29 loops of three icons | 57.1 KB | 29.1 KB | 9.1 KB | 16.1 KB | 11.8 KB | 2.7 KB |
| 6 of four | 91.0 KB | 41.9 KB | 13.1 KB | 26.2 KB | 16.9 KB | 4.5 KB |
| 7 of five | 129.4 KB | 88.0 KB | 18.8 KB | 36.5 KB | 33.8 KB | 4.6 KB |
| 8 of three, eased | 78.4 KB | 27.3 KB | 12.2 KB | 18.3 KB | 11.3 KB | 4.1 KB |
| 8 of three, eased and held | 132.6 KB | 32.0 KB | 18.9 KB | 27.1 KB | 13.1 KB | 5.7 KB |

None of the 58 is bigger than it was. Over the gallery, where few scenes are such loops, 1.94 MB is 1.82 (0.48 zipped is 0.45): the murmuration 54 KB to 23, the
lagging one 47 to 32, the boil 73 to 52. The metamorphosis, six keys eased and held with seven echoes, gains nothing: 467 KB. 14 of the 49 are now smaller as an SVG than as
a `.tvfs` scene. The loops' outlines are nearer the page's than they were, 0.19 of a unit off in the mean for 0.38 (three icons). Writing one takes as long as
before, but for the ripple, 1.1 s for 0.5.

**Played in three browsers.** The 49 scenes and the 58 loops were stopped at five times, three thousand loops in, in Chromium, Firefox 162 and WebKitGTK 2.52. WebKit has every
shape where Chromium has it, to a hundredth of a unit; Firefox to half a unit, but for one that goes fast (2.4, the snap), which is its millisecond. Safari itself is not tried.

Tests: the block "an animated svg is the fewest frames that draw it" in `tests/morph.mjs` now plays four such loops, in the first loop and the thousandth.

## 26 Dec 2026: arrowheads that travel

Tom: "yes, work on arrowheads next". A line's arrowheads, and a measure line's ticks and length, were drawn on the page and in the still SVG, and saved in a `.tvf`.
A scene link, a `.tvfs`, the player and the animated SVG had the bare line, so a diagram with arrows played as plain lines everywhere but the editor.

- **By name** (`LINE_ENDS`): `end`, `both`, `start`, `measure`, the words a `.tvf` had. A scene's still or morph has `arrows` (`papers/tvf.md` §2.9, "Line ends", and §2.10); a path in a
  scene link has `data-arrows`, which `svgLineOf` reads, so a scene written by hand can have it too.
- **The player** draws them with the editor's own functions. A line being drawn on has them once it is whole, as on the page.
- **In the animated SVG** (`marksOf`) a line's heads are one path beside it, worked out from the line's own frames and written as an outline is, by the fewest frames or as waves.
  They change colour, strength and size with the line, and turn with it where it is moved as one. An SVG marker would follow the line by itself, but takes a colour of
  its own (one that follows the line's is new and not everywhere), and one size or the line's, never the least of the two. A still line's are written as in the still SVG (`lineEndsSvg`, now both files').
- **A measure line's length** is text on its middle. In the animated SVG the words change in steps, at most 48 in a loop, each right half-way
  through its step, and move with the line.
- **It says the same length in a link.** A link's drawing is fitted to the page as a file is, so a line of 0.72 said 1.80 when the link was opened. A link with a measure line now says
  how many of the page's units one of its own is (`unit`), and opens at the size it was drawn. No other link is changed.
- **A file's frame** leaves room for the heads of a wide line at its edge (`lineOut`, `lineEndsOut`), 1.5 widths to a side.
- **In the gallery**: `arrows`.

Eleven scenes (stills, turning, bending, spinning, drawn on, shut to a point, sized by a pop, with a gradient, with echoes) were looked at at five moments on the page, in the player and as SVG: the same. Chromium, Firefox
162 and WebKitGTK 2.52 have every path of the eleven files within 0.2 of a unit of each other, three thousand loops in. Heads add 0.1 to 0.3 KB for a line that
stands still or is moved as one, and up to 3.8 for one with a head at each end that turns all the way round a loop. The other 49 gallery scenes write the files they did, byte for byte.

Not done: an echo has no heads, on the page or anywhere. (A wide line's own end showed past the point of its head, everywhere, until "a line ends under its head", below. A link of a drawing
with a morph held as leaves shut an open curve and dropped its heads, until "one morph by its leaves", below.)

Tests: "arrows" in `tests/morph.mjs`.

## 26 Dec 2026: one morph by its leaves

Tom: "yes", to fixing the scene links that shut open curves. A morph goes by leaves when a shape in it is held as leaves, when a pushed one has a lag or an effect, or when it was made with
the panel's corners switch off. One such morph made a drawing's whole link `exact: false`, and every shape in it opened as leaves: open lines shut into loops and solid, their heads and a measure line's ticks not
drawn, gradients gone, a shape with a hole two shapes (so every number after it named the wrong one), and the other morphs' corners rounded.

- **Said by the morph** (`leaves: true` on its entry; LEAVES WHERE THEY ARE in `parts/scene-link.js`). The link is `exact: true` whatever is in it, and `applySceneMorphs` starts that entry alone by leaves.
- **Not by the switch.** A link said `corners: false` when the panel's switch was off as it was made, and all its morphs opened as leaves, whatever they were on the page. The switch says how the next morph is made.
- **A path that is ridden** was written as points in a line, grey and open. It is written as the shape it is, so it comes back as it was when it is taken off; and a shape riding a closed path of straight
  sides goes where it did (round a triangle it was up to 0.37 of the page's units away).
- **A link made before**, and a scene that says `exact: false` or `corners: false`, opens as it did: the gallery has six.

A star into a blob by leaves, plain, with a lag, with each effect, and with the switch off: after a link its outline is within 0.0074 of its width of the drawing's at 24 moments (0.0146 before), and
the corner morph beside it is the same to four decimals (0.042 before). The link is as long as it was, to twenty characters, and shorter with a path ridden along a curve.

Not done: a still shape held as leaves opens as corners and curves fitted to it, as it did in every other link.

Tests: "leaves in a link" in `tests/morph.mjs`.

## 26 Dec 2026: a line ends under its head

Tom: "yes", to fixing thick arrows. A line was drawn to the point of its arrowhead, where the head has no width and the line has all of its own, so a thick line's blunt end stood out on both sides of the point.
It is drawn half a head short now, where the head is half as wide again as the line and covers its end, round or square. The point has not moved. Nothing saved has changed: a line is still kept, linked,
exported to a `.tvf` and measured to its point, and only what draws it stops short. Existing drawings with arrows look a little different, more so the thicker the line.

- **One cut for everything that draws a line** (`lineUnderHeads`, over `linePieces`): the page, for a line of corners and one held as leaves; the player; the still SVG and the animated one, in each of a live line's frames
  (`cubicsUnderHeads`, which keeps as many cubics as there were, those under the head shut to a point, since SMIL needs every frame alike). Heads and the cut share one length (`headLen`).
- **By the line's own length**, so a curve is cut where it runs. It goes past a corner only where the line carries on within 45 degrees, as a curve in several pieces does; at a sharper one it stops just short, so the
  corner is still drawn. A line shorter than its heads keeps a sliver under them.
- **Dashes stay where they were**: what is cut from the start is added to how far into its dashes the line begins (`linePen`, `setPen`, `dashesFrom`).
- **A line stretched more one way than the other** had its heads stretched with it on the page, and not in the player or an SVG. The page draws them as they are too.
- **A line being drawn on** runs from cut to cut, and its heads come when it is whole, as before.

Beside every point (a third of the line's width back, and as far out) of five scenes of thick lines, still, turning, bending, dashed and drawn on, at five moments: no line on the page, in the player or in the animated SVG, where there
was one beside nearly all of them. The page and the player draw those scenes the same, pixel for pixel, but for a line part drawn on, whose ends the player makes round (as it did). In the gallery's 50 animated SVGs only `arrows` changes, 12.4 to 14.3 KB: its
turning lines keep one more wave each, the cut not going round as evenly as the line. 400 curved arrows take 2.7 ms to draw on the page, where they took 1.2.

Not done: a line see-through in itself is still darker where its head lies on it, less of it than before; and on a tight curve the line meets the back of its head off the middle, the head pointing the way the line arrives.

Tests: "arrows" in `tests/morph.mjs`, and the still SVG's in "combining, line style, push and pull" (`tests/exact.mjs`).

## 27 Dec 2026: arrows in an opened SVG

Tom: "yes, work on arrowheads in opened SVG files next". Nearly every program writes an arrow as a marker, a small drawing the file sets on a line's ends. draw passed them over, and a diagram opened as plain lines.
An arrowhead at the end of an open line is that line's own now (`arrows`, the arrows strip), so it can be turned off, bent, morphed and drawn on. Any other marker is a shape where the file draws it.

- **A copy of each marker** is set after its line (`svgMarkers`, MARKERS in `draw.html`) with the line's place, clip and strength, turned with the line, in the marker's own style and cut at its own edge, and is read as any shape is.
  Past 20,000 pieces a file's markers are left out, as they were.
- **What an arrowhead is** (`svgHead`): one filled outline in the line's colour and strength, a point ahead on the line, two wings, and a back that is straight or notched. Its copy is left out and the line goes to
  its point (`lineReaching`): straight on, a curve as it was going where that is as good as straight, else by a short straight piece.
- **`head`**: how long the heads are, how far across, and how deep the notch, in the line's widths, on a line's style. Without it a head is what it was. It goes with the line everywhere `arrows` does: the page, the player, both SVGs (`data-head`), a `.tvf`
  (`#meta head`, `papers/tvf.md` §2.9), a scene (§2.10) and a link. Turning a line's arrows off and on keeps it.
- **In a scene link** the copies come after all the file's own shapes, so the numbers its morphs go by have not moved.
- **Two older faults**, met on the way. A file with Inkscape's `flowRoot`, which no browser draws, could not be read exactly and opened the old way, its text boxes as black rectangles; what is no drawing is passed over. A page told in cm or mm and
  with no viewBox was read as that many pixels, so all of it lay past the page's edge.

203 SVG files with markers, by many programs, from public repositories (of 206; three are not well-formed XML), each opened, saved as an SVG and laid on the browser's own picture of the file: 2.45% of the picture differed on average before and 0.62% does now. 148 have arrows of draw's own, 1,175 in all.
Of 74 test files of the resvg project's, those about markers match but for a marker inside a marker, and the middle of a curve that turns right back. Chromium, Firefox and WebKit read 21 of these files alike.
Opening them all takes what it did, some 2.2 s, within what two runs differ by; a file of 3,000 lines with an arrow each takes 0.38 s where it took 0.10. The gallery's 50 animated SVGs are what they were, 45 to the byte and five that differ a little from one export to the next anyway.

Not done: two of different sizes on one line, dots, bars and anything in the middle of a line stay shapes, and so stay behind when their line is moved. (So did an open arrow, a V, until "V-shaped arrows", and one of another colour than its line until "Arrowheads in their own colour", both below.)
A marker inside a marker is not drawn.

Tests: "arrows in an opened file" in `tests/exact.mjs`, and the heads of their own size in "arrows" in `tests/morph.mjs`.

## 27 Dec 2026: V-shaped arrows

Tom: "yes, work on V-shaped arrows next". Many diagrams, those an AI draws above all, have open arrows: a V of two strokes. They came in as shapes of their own and stayed behind when their line was moved. An arrowhead may be open now.

- **`head`'s fourth number** (OPEN HEADS in `draw.html`): how thick the two strokes are, in the line's widths. `3.6 4.8 0 0.9` is such a head, and `0 0 0 1` one of the usual size, 3.5 widths long and at least 9 pixels, 1.2 of that across. Its ends and point are
  round, as in every file with one that was looked at. It goes where `head` goes: the page, the player, both SVGs, a `.tvf`, a scene and a link. A reader of the day before draws a filled one with its point in the same place.
- **Stroked, not filled.** The still SVG has it as a path with a stroke; so has the animated one, two cubics a frame, its width going with the line's.
- **The line goes to its point**, where the strokes meet, and stops short only by what would show past them (`headUnder`), by how the line ends: strokes thinner than the line leave its flat end wider than they are.
- **The line tool** has two tiles, Filled arrowhead and Open arrowhead, for the next line and for what was selected when the tool was opened (`setLineHead`). A head's size is kept, a line with none gets one at its end, and the drag's preview shows which it will be.
  The strip has 18 tiles, so on a page narrower than about 1,440 pixels it goes round. The two stand before the ends, which so stay beside Line.
- **In an opened SVG** (`svgOpenHead`): one path of two straight strokes, in the line's colour and strength, whose point is ahead on the line. A line that stops a little short of the point is drawn on to it.

Of the 203 files of "Arrows in an opened SVG", above, ten had such arrows. In nine all of them, 68, are their lines' own now; in the tenth the line runs on past the point, and they stay shapes. The files are as near the browser's picture as they were, 0.62% apart on average. The gallery's animated SVGs are what they were.

Not done: a V whose strokes end flat or meet in a sharp point is drawn with round ones; two strokes that are paths of their own stay a shape; and a line see-through in itself is darker where the V lies on it, as under a filled head.

Tests: "arrows in an opened file" in `tests/exact.mjs`, "arrows" in `tests/morph.mjs` and "the arrow tool" in `tests/editor.mjs`.

## 27 Dec 2026: arrowheads in their own colour

Tom: "yes, work on arrowhead colours next". A file's arrowhead of another colour than its line, a black one on a grey line, was a shape and stayed behind when its line was moved. A line's arrowheads may have a colour of their own now.

- **`headInk`** on a line's style (HEADS IN THEIR OWN COLOUR in `draw.html`): `#rrggbb`, where it is not the line's. The heads are as strong as their line, and take nothing else of its paint, not its colour nor its gradient. A measure line has none.
  It goes where `head` goes: the page, the player, both SVGs (`data-head-color` in a scene's), a `.tvf` (`#meta headcolor`, `papers/tvf.md` §2.9), a scene (`headColor`, §2.10) and a link. A reader of the day before draws the heads in the line's colour.
- **A line given another colour** leaves heads of their own colour as they are. Heads with none are the line's and go with it.
- **In a morph** the heads' colour goes from one key's to the next as the line's does (`h` on a pen, `morphPensOf`). A key whose heads have none is its line's colour there.
- **The line tool** has a tile, Arrowhead colour, after the filled and open ones. The colours open over it (`#headPop`), "as the line" first, for the next line and for what was selected when the tool was opened (`setLineHeadInk`), and the tile's own head wears the one chosen.
  The strip has 19 tiles.
- **In an opened SVG** a head of any one colour is its line's own. One within 24 of 255 of the line's in red, green and blue is taken to be the line's, so that the two change together. A line with a gradient can have a filled head now, in the head's own colour.

Of the 203 files of "Arrows in an opened SVG", above, 13 have 61 more arrowheads on their lines, and eight of the 13 are Mermaid diagrams. 168 files have arrows of draw's own now, 1,304 in all. The files are as near the browser's picture as they were, 0.62% apart on average. The gallery's animated SVGs are what they were.

Not done: when a line's two heads are of two colours, the one at its end is the line's and the one at its start stays a shape. (So did one of another size or kind, until "Two heads", below, and a hollow head, white or another colour inside its outline, until "Hollow arrowheads", below.)

Tests: "arrows in an opened file" in `tests/exact.mjs`, "arrows" in `tests/morph.mjs` and "the arrow tool" in `tests/editor.mjs`.

## 27 Dec 2026: hollow arrowheads

Tom: "yes", to hollow arrowheads next. A UML diagram shows inheritance by one, an outline with a white or see-through middle. They came in as shapes of their own and stayed behind when their line was moved. A line's arrowheads may be hollow now.

- **`head`'s fifth part** (HOLLOW HEADS in `draw.html`): what is in the middle, a colour as `#rrggbb` or `none`, after how thick the outline is. `6 6 0 0.8 none` is such a head, and `0 0 0 0.8 none` one of the usual size, 6 widths long and at least 14 pixels, and as far across.
  It goes where `head` goes: the page, the player, both SVGs, a `.tvf`, a scene and a link. A reader of the day before draws an open one, a V, as large.
- **As large as a filled one, its outline inside its edge** (`headHole`), corners sharp and its point where the line's is. It may have a notch. Nothing in it is stroked, so it grows with its line in a morph as a filled one does.
- **The line stops at its back** (`headUnder`), so a see-through middle has no line in it. A middle with a colour is as strong as the line.
- **The line tool** has a tile, Hollow arrowhead, after the filled and open ones, and its middle is see-through. A head's size is kept when it is made another kind (`headOfKind`). The strip has 20 tiles.
  Arrowhead colour's tile has a head of four colours until one is chosen, so as not to look like it.
- **In an opened SVG** (`svgHollowHead`): one closed outline whose colour is not its middle's, or with no middle, its point ahead on the line. One with no middle must have its back where its line ends, as Mermaid's have: a line seen through its head stays as it is.

Of the 203 files of "Arrows in an opened SVG", above, two had such arrows, nine in all, and they are their lines' own now. Both files are nearer the browser's picture than they were. In a class diagram drawn by Mermaid 11, the three arrows for inheritance are their lines' own too. The gallery's animated SVGs are what they were.

Not done: a triangle more than 1.6 times as wide as long stays a shape. (So did a diamond, until "Diamonds", below.) The tool has no choice of a colour for the middle.

Tests: "arrows in an opened file" in `tests/exact.mjs`, "arrows" in `tests/morph.mjs` and "the arrow tool" in `tests/editor.mjs`.

## 27 Dec 2026: diamonds

Tom: "Work on diamonds next". A UML diagram has a filled diamond where a thing is made of another, and a hollow one where it holds it. They came in as shapes of their own. A line's arrowheads may be diamonds now.

- **`head`'s third number, less than 0** (DIAMONDS in `draw.html`): more than 0 it is how deep the back is cut in, and less than 0 how far it comes out, to a corner behind the wings. `4 5 -4` is a filled diamond 8 widths long and 5 across, and `4 5 -4 0.8 none` a hollow one. `0 0 -1` is of the usual size, 8 widths long and at least 18 pixels, and two thirds of that across.
  A reader of the day before draws an arrowhead of the front half, with its point in the same place.
- **The line stops** at the wings of a filled one, and of a hollow one at the outline in its back corner (`headUnder`).
- **The line tool** has two tiles more, Diamond arrowhead and Hollow diamond arrowhead. A head made another kind is as long and as far across as it was. The strip has 22 tiles.
- **In an opened SVG** (`svgDiamond`): one outline with four corners or about that, its wings in the middle third or near it, its back corner where the line reaches. A hollow one with nothing in its middle must have its back corner where its line ends. A circle and a square with a side to the line are not taken for one.
- **Deeper notches**: Mermaid's own arrow is cut in by more than half its length, which was more than a head could have. A notch may be 0.8 of the length now, and the line under it stops short of it.
  Mermaid draws a line round that arrow, so its wings are thick and blunt. A head's are sharp, so it is made as much larger as covers the same.

A class diagram drawn by Mermaid 11, with seven arrows of five kinds, opens with all seven their lines' own; three were before. Of 28 more diagrams from public repositories, nearly all Mermaid's and most of them flow charts, three had such arrows, 31 in all, and all are their lines' own now. In the 203 files of "Arrows in an opened SVG", above, nothing changed, and neither did the gallery's animated SVGs.

Not done: circles and squares stay shapes. (So did the diamond of a line with one at its start and an arrow at its end, until "Two heads", below.)

Tests: "arrows in an opened file" in `tests/exact.mjs`, "arrows" in `tests/morph.mjs` and "the arrow tool" in `tests/editor.mjs`.

## 27 Dec 2026: two heads

Tom: "Work on two heads next". A UML line may have a diamond at its start and an arrow at its end. A line had one kind of head for both, so the one at the start came in as a shape and stayed behind when its line was moved. A line's start may have a head of its own now.

- **`startHead`** on a line's style (TWO HEADS in `draw.html`), told as `head` is, on a line with heads at both ends that are not alike. Without one the start's is as the end's. `[0, 0, 0]` is the drawing tool's own filled one, beside another at the end.
  Whatever draws, cuts or measures a line asks `headEnds` which head stands where, or takes `startHead` beside `head` (`headsUnder`, `lineMarks`, `lineEndsOut`).
- **It goes where `head` goes**: the page, the player, both SVGs (`data-start-head` in a scene's), a `.tvf` (`#meta starthead`, `papers/tvf.md` §2.9), a scene (`startHead`, §2.10) and a link. A reader of the day before draws the start's as the end's.
- **The two have one colour**, `headInk` or the line's.
- **The line tool** has a tile, Start arrowhead, before Arrowhead colour. Five kinds open over it (`#startPop`), under "as at the end". One chosen puts heads at both ends of the next line and of what was selected when the tool was opened (`setLineHead(kind, true)`), and stands on the tile. The other head tiles then change the end's alone. A line with a head at its start only has just that one, so there both kinds of tile change it. The strip has 23 tiles.
- **In an opened SVG** two heads of one colour are both the line's own, whatever their kinds and sizes.

A class diagram drawn by Mermaid 11 with seven relations headed at both ends, five of them unlike, opens with all 14 heads their lines' own; nine were before. But such lines are rare: of the 203 files of "Arrows in an opened SVG", above, and the 30 of "Diamonds", none has one, nor does any of 153 more from public repositories, searched for as class diagrams. Nothing changed in the 203, and neither did the gallery's animated SVGs.

Not done: a line whose heads are of two colours keeps the end's, and the start's stays a shape.

Tests: "arrows in an opened file" in `tests/exact.mjs`, "arrows" in `tests/morph.mjs` and "the arrow tool" in `tests/editor.mjs`.

## 27 Dec 2026: words in an opened SVG

Tom: "Work on words next". draw dropped every word of a file it opened, and did not say so. Of 389 SVG files from public repositories 342 have words: 208 as `<text>`, 147 as a web page inside the file (`foreignObject`), which is how Mermaid writes its labels. A file opened or pasted keeps its words now, as letter shapes.

- **The browser lays them out** (`svg-words.js`, `svgWordsOut`). The file's SVG is put in a frame off the page, where no script runs and nothing is fetched, and asked where each letter stands. So anchors, parts with a style of their own, spacing, stretched words, words on a curve, wrapped lines, tables, underlines, backgrounds and halos all come out as the file has them.
- **A letter is traced once** for each font, from the browser's drawing of it, and fitted with corners and curves: about 16 points, with about a hundredth of its ink out of place. Letters that join, as in Arabic, are traced a word at a time.
- **A label is a group** with its words for a name, so it moves as one. `Shift+G` takes it apart. A drawing pasted is one group, and taking that apart gives the labels back.
- **The status line says so**: "its words as letter shapes", and how many emoji were left out.
- **Small letters are drawn as letters.** A held exact shape under 4 pixels across was drawn as a block; it is one under 1.5 pixels now. That costs up to 5 ms a frame on the most crowded of the files.

Each file was opened, saved as an SVG and laid on the browser's own picture of it. In the 339 files that gained shapes 1.10% of the picture is off on average, where it was 3.10%, and half of them are within 0.36%, where it was 1.65%. The rest are as they were. Eleven are up to 1.5% further off: in most the browser's picture is framed another way or cut short, and in one the font comes from the web. They have 91,876 shapes for 14,238, and open in about 0.2 s where it took 0.02. The slowest takes 2.2 s, most of it tracing some 470 Chinese characters for the first time. A `.tvf` grows by about 600 bytes a letter.

Not done:

- The letters are shapes. They could not be typed over, until "Words typed over", below.
- A font this machine has not got, one the file carries or one from the web, is drawn in a similar one.
- Colour emoji are left out. Bullets, and other things a web page draws without letters, are not read.
- A drawing inside a web page inside the file has no words. Chinese written downwards may sit a little off.
- With "SVG as exact shapes" off, words are still dropped.

Tests: "words in an opened file" in `tests/exact.mjs`, with the browser as the referee, so that no font has to be a given one.

## 27 Dec 2026: groups that are saved

Tom: "yes, work on groups next". A `.tvf` and a link said each shape and not which of them went together, so a label opened from one was loose letters. Any group was lost that way, and with every label a group it was lost often. Files, links and copies keep groups now.

- **One way to say it** (GROUPS THAT ARE SAVED in `draw.html`). `groupsSaid` gives each shape a text, `1 = Speed` on the first of a group and `1` on the others, or `1 = dashboard | 2 = Speed` for a group inside a group. `groupsFrom` reads such texts, and `groupsSet` puts the shapes in their groups. Whatever writes shapes out and reads them in uses these three.
- **Where it goes**: a `.tvf` (`#meta group`, `papers/tvf.md` §2.14), a link (`groups` and `names`, a text for each shape of its svg, only when there is one) and the page's own clipboard.
- **The group inside** (`sp._inner`, what a group was made of, which undoing it gives back) is in the undo steps and the autosave too. It was in neither: after a reload or an undo, taking a pasted drawing apart gave loose letters and not its labels.
- **A paste is one group**, as before, with the groups it was made of inside. If all of it is one group already, that is the one: a label copied and pasted is that label, with its name.
- **A live drawing's pieces** go into a link as the group each drawing was, so ending the morph there gives the drawings back whole. They have no names there.
- **The keys G and Shift+G** make an undo step and save the drawing. The Group button did, and they did not.

389 SVG files from public repositories were opened, saved as `.tvf` and opened again. 328 have groups, 6,109 in all, and every one came back with its name and its shapes. Saying them is 1.8% of those files.

Not done: a `.tvfs` has no groups. (Nor had a saved SVG, until "Groups and arrows in a saved SVG", below.) Two levels are kept and no more. The copies an array makes are a group each, without the groups inside.

Tests: "groups that are saved" and "words in an opened file" in `tests/exact.mjs`.

## 27 Dec 2026: groups and arrows in a saved SVG

Tom: "yes, work on saved SVGs next". A saved SVG lost every group, and every name when it was opened again, and an arrow came back as a line with a loose triangle beside it. It keeps all three now.

- **A group is a `<g>`** (…AND IN A SAVED SVG in `draw.html`; `svgGroups`, `svgGroupsSaid`). What it is called is its `<title>`, and its `id` with `_` for spaces, which is where other programs look. `data-tvf-group` on it is what draw reads back: `1 = Speed`, in the words of a `.tvf` (`papers/tvf.md` §2.14). A group inside a group is a `<g>` in a `<g>`.
- **A `<g>` has its shapes together**, and a group of draw's may have others drawn between them. Then it is several `<g>`s, the first `1 = Speed` and the others `1`, and one group when opened.
- **Effects** (`effGroups`): a shadow that several shapes share is a `<g>` too. It is outside the groups when it covers more than one, and inside when all of it is in one.
- **A shape's name and note** are its own `<title>` and `<desc>`. Files draw saved until now had them on a `<g>` round the shape, where only the old reader looked; a `<g>` that draws one thing names it now. A title goes before an `id`, for a file that is opened or pasted. A scene still goes by ids.
- **An arrow is a `<g data-tvf-line>`** of its line, cut short under the heads, and the heads. It says what ends the line has and the whole of the line, so it comes back as it was (`svgOwnLines`). It says how long the short line is and where it begins and ends too. If another program has changed the line those no longer hold, and what is there is read as it is drawn.
- **A label cut by a clip** or by the page's edge stays in its label's group. Its cut letters fell out before.
- **A pasted SVG was called by its first `<title>`**, a shape's if the file had none of its own. Only the file's own counts now.

The 382 SVG files from public repositories that open with shapes were saved as SVG and opened again. Every one had the same number of shapes, the same groups and names, and the same arrowheads, and looked the same. Ten of the files, written as before and as now, look the same too, and are 1.8% larger. In Inkscape 1.2 the groups are listed by name; a group turned and an arrow moved there came back to draw as a group and an arrow. Figma and Illustrator were not tried.

Not done: the `<g>`s of a file that draw did not save are not groups when it is opened. With "SVG as exact shapes" off there are no groups. An animated SVG of a morph has none.

Tests: "groups that are saved" in `tests/exact.mjs`.

## 27 Dec 2026: words typed over

Tom: "yes", to words that can be edited next. A label of an opened SVG was letter shapes: it could be moved and painted, and its words not changed. Now a double-click on it opens the typing box with its words in it, and Enter sets them again where they stood. With the text tool on, one tap does it.

- **What is kept** (WORDS TYPED OVER in `draw.html`; `typing` in `svg-words.js`): a label's first shape has `sp.typed`, what the label was typed as. That is its fonts, its lines, where each line is held and by which end, and which part of the label each shape is. It moves with the shape (`typedMoved`), as a gradient does.
- **The browser sets it again** (`svgWordsOut.again`, `retypeLabel`), as it set the file's words. So a centred label stays centred, one held by its end grows the other way, and a turned or stretched one stays so. Letters before and after what was changed keep their fonts. The new ones have the font of what stood there.
- **In the middle of its box** (`labelCentred`). A program that draws diagrams writes where a label's first letter goes, so the file does not say that it is centred, and longer words ran out of the box on one side. A label held by its start is held by its middle if that is the middle of the smallest shape it stands on, or of its own background. The longest line of a list fills its box, so a label that begins where a shorter one in the same box does is not taken for one. In the files below this is so of 1,279 of the 4,001 labels held by their start. A list of one cannot be told from a centred label, so the only member in a class's box is centred when it is retyped: 73 of 313 members were.
- **The colours are the page's**, not the file's: a new letter is painted as an old one in the same font is now. A line drawn behind the letters is drawn behind the new ones, and a background widens with the words.
- **Lines**: Shift+Enter starts one, as far below as the others are apart.
- **The strip's fonts, Bold, Italic and Outline** work on a label as on a word of the text tool. Size does not; a label is sized by its corners.
- **A label is found by its box** (`labelAt`), so a double-click between two letters is on it. It need not be selected, may be in a group of more, and is not found where something filled is drawn over it.
- **Which labels** (`labelOf`): those that are whole. One that has lost a letter, or had one added, is letters. So is one taken apart, until its letters are a group again.
- **Where it goes**: a `.tvf` (`#meta words`, `papers/tvf.md` §2.15), a saved SVG and a link (`data-tvf-typed` on the label's first shape), a copy, undo, and the page's own save. A label that was in a morph has it again when the morph ends.

The 382 SVG files from public repositories that open have words in 336 of them that can be typed over: 6,818 labels. All were still whole after a saved SVG and after a `.tvf`, which are 3.1% and 2.2% larger for it. Of those, 5,567 were set again with the same words. Half were within a thousandth of a letter's height of where they had been, and 99 in 100 within a fiftieth. 19 came back otherwise, none of them wrong: words cut by the page's edge came back whole, an underline drawn twice was drawn once, and the holes of hollow letters became part of their letters. The slowest took a fifth of a second.

Not done: a box does not grow with its label by itself ("A box fitted to its words", below, does it when asked). Letters that turn along a path, run down the page or are written from the right cannot be typed over. A font this machine does not have is drawn in one it has, as when the file was opened. A gradient that ran over a whole label stays where it was. The array tool's copies keep the words when one label is repeated, and not when several are repeated together. Drawings saved before today have letters only.

Tests: "words typed over" in `tests/exact.mjs`.

## 27 Dec 2026: a box fitted to its words

Tom, asked whether a box should grow with its label: "is that standard behavior". Whiteboards and slides do it, draw.io does it when asked, and drawing programs such as Inkscape do not. So nothing is resized by itself; there is a button. Tom: "yes, add the fit button".

- **Where it is**: "Fit box", in the selection's strip and beside the sizes in the text tool's, which is the strip that is up when a label has just been retyped. When the words reach past their box, the status line says so and names the button. It works from the words or from the box, on a label of an opened SVG and on a word of the text tool.
- **Which box** (A BOX FITTED TO ITS WORDS in `draw.html`; `boxUnder`, `wordsOn`): an SVG does not say. It is the smallest closed shape the words stand on, and all the words that stand on it count. Words with a background of their own have one that fits already, and words on nothing have none; the status line says which.
- **How much room is left** (`boxRoom`, `fitPlan`): as much as before the first of the words was retyped, on each side. A label keeps that (`typed.b`, `papers/tvf.md` §2.15), so it is right after a save too. Where the room is not known, or is more than two letter sizes, a usual margin is left. So a box shrinks round shorter words as well.
- **A title over a list** stays in the middle, and the list where it begins (`titlesIn`).
- **How the box changes** (`shapeRemade`): one with straight sides is cut down its middle and the halves moved, so round corners stay as round. An ellipse or a diamond is stretched until the words' corners have the room they had (`roundRoom`), and does not become narrower than it is tall.
- **What goes with it**: a shape over the whole of the box, a line from side to side, and what stands between the words and one side. Anything else in the box stays, and the box does not shrink past it. A box that holds other boxes with words only grows. What belongs to a neighbour stays.
- **Lines that end on it** have that end moved to the same place on its new edge, an arrowhead that is a shape of its own too (`lineEndsMoved`). A line with square corners keeps them square; any other bends along its length. A line that runs along the box's side, as a frame's does, does not end there.
- One undo puts it all back, and a second press does nothing.

In 389 SVG files from public repositories, up to four labels a file were made twice as long and their boxes fitted: 1,237 labels, of which 972 stood on a box in 317 files, 159 on none, and 106 on their own background. In 4 of the 972 some of a letter was still outside its box. 5,431 ends of lines were on those boxes, and all but one still were. The slowest took under a fifth of a second.

Not done: the boxes beside it do not make room, so a box that grows can lie over the next one. A shape that only looks like a box is taken for one, as a square of four lines round a network is; undo puts that back. The room round a word of the text tool is not kept, so one retyped longer than its box is given a usual margin.

Tests: "a box fitted to its words" in `tests/exact.mjs`.

## 27 Dec 2026: a word set again

With the text tool on, a tap on a label of an opened SVG opened it, and a tap on a word the tool itself had set started a new one on top of it; only a double-click opened the old one. Tom: "yes, fix tapping words next".

- **A tap opens the word** (`labelAt`, with `any`), on its letters or between them, by mouse or by finger. The box it is found by lies as the words do, for labels too, so a tap beside the end of a turned one is not on it.
- **Entered as it was, it is not touched**, and undo has no step for it. Before, it was set again.
- **It keeps its size, its stretch and its colour** (A WORD SET AGAIN in `draw.html`). A word retyped went back to the size it was first typed at, and to white. `textMeta.m` is now what its letters have been through since they were set, without the shift; `carryWithShape` keeps it, as it does a label's. A word saved before this has its turn alone, and is set at its first size.
- **It keeps its place**: its middle, though it is turned; its place among the shapes, where it went to the front; and its group. A word grouped with a box could not be retyped, because the group was selected and not the word alone (`wordsPlaced`, which labels use too).
- **A font or a style chosen while a word is open** is that word's, and what was typed is not lost. Chosen for a new word, it no longer changes the one set before it.

Not done: words are held by their middle and not by their line, so a word that gains a letter with a tail moves up a little. (A word saved in a `.tvf` or an SVG came back as shapes, and could not be retyped as a label can, until 29 Dec: Typed words, saved.)

Tests: "a word set again" in `tests/editor.mjs`.

## 27 Dec 2026: letters said once

A `.tvf` of a drawing with words was some eight times as long as the SVG it was opened from: every letter was said in full, corners and curves, each time it stood there. Tom: "store each letter once in tvf next".

- **What is written** (`papers/tvf.md` §2.16): a shape once, as an `original` in units of its own, and a line of `copies` for each label: which original, how far along, how far up. Paint, line, group, name and words are said of the copies as they were of the shapes.
- **Reading** (`tvfWhole` in `tvf-reader.js`): every copy is written out as a document of its own, before anything else looks at the text, so nothing after it knows of copies. `parseTvfText`, `loadTvfFiles`, the paste and the gallery's pages begin with it.
- **Writing** (LETTERS SAID ONCE in `draw.html`; `tvfBlocks`, `tvfOnce`): letters are those of a whole label (`labelOf`), in thousandths of its em from its line (`lettersEm`). Two are the same when nothing in them is more than 1.5 of those apart (`EM_SAME`); the browser gives a letter's outline a little differently each time. A letter large on the page is written finer (`LETTER_FINE`).
- **Any other shape** is copied only when a copy is as near as its own digits, moved, sized or turned, and only when that is much the shorter (`COPY_COSTS`). Boxes and arrows are said as they were.
- **A letter's outline** is read off the font with one or two more digits (`lay` in `svg-words.js`), so that the same letter comes out the same.
- **Saved again**, a file is the same text: copies are laid by the original as it is written, not as it was before rounding.
- **A saved SVG and a link** are as they were.

In 389 SVG files from public repositories, a `.tvf` of one with words went from 7.8 times the SVG to 1.6 (the middle one of 343), and all of them together from 69.7 MB to 12.3. Compressed they are a sixth of what they were. Written out again, every shape has the same tags and corners. No letter is off by more than 2 thousandths of its em. 98 of them were opened again: 2,136 labels of 2,136 were whole.

Not done: the text tool's own words are traced each time they are set, so only some of their letters are alike. The page's own save (autosave) says every letter in full, and so do links and the files the gallery's pages write.

Tests: "letters said once" in `tests/exact.mjs`, and "a shape said once is drawn as its copies" in `tests/unit.mjs`.

## 27 Dec 2026: words over their letters

A saved SVG draws a label's letters as shapes, so that it looks the same wherever it is opened, and nothing could find the words in it. Tom: "yes, merge 235 and add the invisible text".

- **What is written** (WORDS OVER THEIR LETTERS in `draw.html`, `wordsOver`; `svgWordsOver` in `svg-words.js`): after a label's last letter, in the label's own group, its words as one `<text data-tvf-over="" fill-opacity="0">`. A browser finds, selects, copies and reads them out. With no fill at all they could not be selected with the mouse, which is why it is a fill nobody sees.
- **Where they lie**: in the label's fonts and sizes, turned and stretched as it is. Each line says where it starts and how long it is (`textLength`), so that the words are over their letters in a browser without the font too.
- **Which words**: those of a label that is whole (`labelOf`), from what it was typed as, so a label typed over says its new words; and a word of the text tool's, whose size and line are found from its letters.
- **Opened again** they are left alone (`svgWordsOut` passes over `data-tvf-over`). The label is read from its shapes and `data-tvf-typed`, as before.
- **The switch** is "words as text too", under "save .svg" in the menu, on by default. It is for a saved SVG that does not move; a link, a `.tvf` and an animated SVG have no such words.

Of 389 SVG files from public repositories, 343 have such labels, 6,909 of them, and each got its words. None of the pictures changed by a pixel, and each file opened again as the same drawing as without them. A file grows by 2.5% (the middle one), and by 16% at most. In Inkscape the picture is the same too.

Not done: a drawing program lists the words as objects of their own, and words changed there change nothing that is seen, nor anything here. A label with a letter gone has no words. Words that turn along a path, run down the page or are written from the right have none, as they cannot be typed over either.

Tests: "words over their letters" in `tests/exact.mjs`.

## 28 Dec 2026: a picture as shapes

A PNG, JPEG or other picture opened or dropped came in as one outline, what was darker than the rest. Tom: "yes, start on tracing pictures". It comes in as coloured shapes now, exact ones, each to be moved, pushed and coloured like any other (`pictureSvg` in `picture-trace.js`, `loadImageFile` in `draw.html`).

- **Its colours** are found where the picture is flat, up to 16. The mixed pixels along an edge have no say, and a colour that lies between two others and is only found where they meet is dropped as an edge. A clean picture keeps two colours that are close; one with a JPEG's ripple does not.
- **A shape is drawn whole**, with what lies on it drawn over it: move an eye and there is face behind it. It has a hole only where the inside is what is outside as well (a ring, an O). Where two areas lie side by side the lower goes on a little under the upper, so the page does not show between them.
- **An edge** is put where the mix of its pixels says, to a fraction of a pixel, on the picture drawn up to 8 times as large, and fitted with corners and curves as a letter is. In a JPEG it is read from how light the pixels are, since a JPEG keeps the hue for every four.
- **A line a pixel wide** often lies half in one row and half in the next, and is nowhere all of its colour. So where a pixel stands out from what is about it, the crest of the line is followed on the larger picture (below, the same day: fine marks in a picture).
- **More than 16 colours** is taken for a photograph: it comes out as a poster of itself, in a few hundred shapes, and the status line says so.
- **Undo** brings back what was on the page. A picture is read at 1,100 pixels on its longer side at most, and takes a second or two.

Tried on flat drawings, a logo, a 64 pixel icon, seven public SVGs drawn as pictures, a gradient and two photographs. A drawing of nine things came out as nine shapes, about 0.03% of its pixels a different colour, and as ten shapes from a JPEG of it at quality 70. A logo of four shapes came out as four, with 49 points.

Not done: the ground of a picture is a shape like the rest, to be deleted if it is not wanted. The AI panel's Trace & clean up, which worked from the one outline (`loadImageOutline`), went with it on 29 Dec 2026 (Tom: "yes, remove the old tracer next"): both are last in commit `e688679`. Draw from picture stays.

Tests: "a picture as shapes" in `tests/exact.mjs`.

## 28 Dec 2026: fine marks in a picture

Lettering under about 12 pixels tall and lines under a pixel wide came out broken. Tom: "yes", to tiny lettering and thin lines next. In the public SVGs drawn as pictures, 8 pixel lettering can mostly be read now, and a hairline circle or a slanting line is one shape.

- **Drawn larger.** How much larger a picture is drawn goes by its area and not by its longer side; one 700 pixels wide was not enlarged at all.
- **A crest.** A pixel that is no colour of its own is noted with what it stands out from and as what. On the larger picture, near such a pixel, what is nearly as strong as the strongest across it is the line, however faint. Not beside something solid, where half is the edge as before, and not past the line's end.
- **Its colour.** A colour found only in thin marks is kept when it is far from the others (an orange dashed line came out grey). One that is another laid thinner is that other: a black line under a pixel wide has no black in it.
- **No crumbs.** A small area that is nowhere the colour it was given is a blend that happened to match, and goes to the colours beside it.
- **The fit** is closer for a thin shape, so its two sides do not cross.

Not done: in lettering under about 9 pixels tall a full stop or the dot of an i can be lost, and bold letters can run together, and a bar can stop short of its stem; a thin line can be a little uneven in width; a JPEG's fine marks are as they were, their crests being lost in its ripple.

Tests: "a picture as shapes" in `tests/exact.mjs`.

## 28 Dec 2026: fades in a picture

A gradient in a traced picture came out as bands. Tom: "work on colour fades next". It comes out as the gradient now, straight, round or oval, on one shape, to be changed like any other (`fades` in `picture-trace.js`).

- **Finding one.** An area whose colour changes a little from pixel to pixel is tried as a fade: the way it runs is the one along which every place equally far has the same colour. It must be within a few levels of 255 all over, its colours must be spread well beyond what they are off by, and the change must not be all in one place, which is two plain areas run together. Where something else has run into the area, what is least like the fade is put aside and it is tried again. It gets the stops it needs and no more.
- **Tracing one.** The area is given one plain colour, and the pixels along its edge are mixed anew with that, so the rest goes on as for a plain drawing. What each edge pixel lies between is handed on and not guessed again from its colour. The inside of a letter on a fade is the fade again.
- **A JPEG** smears its edges: see the next section.

A sunset drawn with three fades and a triangle came out as those four shapes, a shaded ball on its shadow as five. Pictures with no fade in them come out as they did.

Not done: a fade that is neither straight nor oval with its axes level (a blur, a cone) is bands still; one that changes very fast may come out in two or three pieces, each a fade; a hairline between two fades may be lost.

Tests: "a picture as shapes" in `tests/exact.mjs`.

## 28 Dec 2026: the outlines of a JPEG with fades

Such a picture came out with ragged outlines and scraps along them. Tom: "yes, work on cleaner JPEG outlines next". They are clean now (`mixed` in `picture-trace.js`).

- **By the light.** A JPEG keeps how light each pixel is, and the hue only for every four, so along an edge the hue is wrong for several pixels and the light is right to one. What lies on both sides is known, a fade carried on to that pixel or a plain colour; how light the pixel is says how much of each it is.
- **The ripple.** What a JPEG leaves beside an edge looks like small bits of other colours. A small bit that is near what a fade is there is taken for ripple and not for a colour.
- **An outline too thin to have a pixel like its neighbours** is found by what is left: pixels that are no mix of what lies about them have a colour of their own.

The sunset came out as 18 shapes and the ball as 25; now 4 and 3. A button with a thin outline and six letters is 9 shapes, as from the clean picture. A photograph is traced as it was.

Not done: at a low quality a small fade may be bands still (the sun, at 40); where two fades are equally light the outline between them wavers a little; a small area is lost where it is nearly the colour of the ground.

Tests: "a picture as shapes" in `tests/exact.mjs`.

## 28 Dec 2026: soft shadows in a picture

A shadow in a traced picture came out as grey bands about the thing. Tom: "yes", to soft shadows next. It comes out as the shape's own shadow now ("Blurs and shadows"), to be moved, softened, coloured or taken off (`shadows` in `picture-trace.js`).

- **What a shadow is.** The thing's own outline, moved and blurred. So the ground is found, which is what hangs together with it and has no edge in it, and for each thing on it the move, the blur and the strength that leave the least over. Where they leave too much over it is no shadow, and is traced as it was.
- **Several.** Where cards stand near each other their shadows run together. Each is found again with the others' taken off. A card with a shadow may have a button on it with one of its own.
- **A white card on white** has only its shadow for an edge. The least step parts it from the ground; in a JPEG, whose ripple hides such a step, it is parted by its light, being lighter than the ground where its shadow is darker.
- **Its colour** is as strong as it must be for one colour to do it: black, where black will do. One darker colour laid more thinly looks the same, and the picture does not say which it was.
- **Tracing it.** The ground is given one plain colour, as a fade is, and so the shadow is gone from it; the shape that is all of what threw it is given it. A thing of several shapes side by side has no such shape, and its shadow is traced as it was.

A made page of twelve lettered cards under a bar came out with its thirteen shadows. A card with two shadows, as many web pages have, comes out with one that is near both. Pictures with no shadow in them come out as they did, and as quickly, near enough. That page took ten seconds on a slow machine and takes five now (Tom: "yes, make tracing a full page faster next"), and every one of 57 sample pictures comes out to the last digit as it did. A blur is worked out only from where the outline is, and a pixel is not looked at again where all about it are the same.

Not done: a white card on white in a JPEG; a shadow that lies over two grounds, over a fade or over another thing; a shadow inside a thing; a blurred thing with nothing sharp to throw it.

Tests: "a picture as shapes" in `tests/exact.mjs`.

## 28 Dec 2026: tracing in the background

A full page takes some seconds to trace, and the editor stood still for them, with nothing to say why. Tom: "yes, move tracing to the background next". A picture is traced in a worker now (`tracedAway` in `draw.html`), which loads the same `svg-words.js` and `picture-trace.js`. A notice under the bar says what is being traced and for how long, and Stop ends it. So does opening anything else in its place.

The page can be drawn on the while. The picture takes its place when it is done, as an opened file does, and undo brings back what was there, with what was drawn in the meantime. It waits for a hand that is down, so that no stroke is cut off.

Opened as a file from a disk, where a browser allows no such worker, it is traced as before, with the notice.

Tests: "a picture as shapes" in `tests/exact.mjs`.

## 28 Dec 2026: every letter of a page

A page with much text on it lost its thin letters: i, l, t and r. A picture was brought under 600 shapes by letting go of the smallest, and a page of text has thousands of letters. Found while testing whether traced words could be made editable; Tom: "yes, fix the missing letters first".

- **Words.** In a picture of more than 600 shapes, the letters of a word are put together (`lettering` in `picture-trace.js`): small areas of one colour on one ground, side by side, or one a dot over the other. In the editor a word is a group. A picture of fewer keeps every letter by itself.
- **Dots.** A full stop or the dot of an i covers about two pixels, which was taken for a speck. A speck that is a mark on one ground, and stands out from it, is kept. Not in a JPEG, whose ripple makes such marks.
- **Landing.** The outlines of such words are not checked for crossing each other, which held the page for seconds and made no difference to be seen.

Four pages of the web and two sheets of lettering, as PNGs: words with a tenth of their width or more missing went from about nine in ten on the denser pages to none. The shapes of the largest hold the page for about half a second when they land.

Not done: a page taken for a photograph (python.org, or a dense page as a JPEG) loses its small lettering as before. In lettering under about 11 pixels a stem can come out as a grey patch over its letter, or two letters run together.

Tests: "a picture as shapes" in `tests/exact.mjs`.

## 28 Dec 2026: words in a picture

A traced picture's lettering could be moved and coloured, and its words not changed. A test came first: a free text reader got about 88 words in 100 right on five pages of the web and four made samples, and the font could be told from the look of a line. Tom: "yes", to building it.

After a picture with lettering in it is traced, a notice offers to read its words. "read the picture's words", under "save .svg" in the menu, does the same. Then a double-click on a line opens it for typing, as with a label of an opened SVG ("Words typed over").

- **The reader** is Tesseract (Apache 2.0). It is fetched from jsDelivr when it is asked for, about 4 MB, and not before; the browser keeps it. It runs on this device, and the picture is sent nowhere. Stop ends it. With no network that is said, and nothing changes.
- **The letters stay as they were traced** (`picture-words.js` says which are whose, `keepWords` in `draw.html` joins them). A line of them becomes a group that knows what it says. Read from the picture, at twice its size, and not from the shapes, which reads small lettering worse.
- **Only what is changed is set again** (`retypeSome`). The other words of the line keep the letters they have, and those after it move along. So a word the reader got wrong does no harm until it is the one that is changed, and a font that is only near the picture's is seen only in the new word. In the middle of a box, the line stays in the middle.
- **The font** is the nearest this device has, found by drawing the line's words in each and comparing: shape, width and weight. A word may be bolder than its line, or lean.
- **White words on a button on a white page** were holes in the button. They become letters, in the colour that was seen through them.
- **Where it goes**: a `.tvf` (`w`, `papers/tvf.md` §2.15), a saved SVG, which also has the words as text to be found, a copy, and undo.

On six of the samples the font was named right wherever the device had it, bold and slant were right for 90 to 100 words in 100, and the size within about 2% (within 13% where the font was not to be had). Reading changed no pixel of the drawing but for a few faint ones at the edges of a button's letters.

Not done: the picture is kept only until something else is opened, or the page is closed, so its words are to be read before that. An icon in a line is sometimes read as a letter, which is seen only in the typing box. A line under a word is not made longer with it. Another font from the strip sets the whole line again, as the reader read it. Pages taken for photographs have few letters to join. English only.

Tests: "a picture as shapes" in `tests/exact.mjs`.

## 29 Dec 2026: typed words, saved

A word set with the text tool came back from a `.tvf`, an SVG or a link as shapes, and could not be retyped. The words of an opened SVG could be, after a save too. Tom: "work on retyping words next".

- **What is written** (A WORD OF THE TEXT TOOL'S, SAVED in `draw.html`; `wordTyped`, `wordsTyped`): what a label writes, `#meta words` in a `.tvf` and `data-tvf-typed` in an SVG and a link. So it comes back as a label of an opened SVG does, and everything that is done with one is done with it. The format is as it was.
- **What it says** comes from what the tool keeps, its words and its font. Its size is the one it was set at, and its place is that of its letters, since the letters as traced are about a hundredth smaller than the font has them. It is held by its middle.
- **Letters said once**: a typed word's letters are, as a label's are, so its `.tvf` is shorter: "Bo" by a quarter.
- **When it is a word**: while its letters are all there and in one group. A letter deleted, or the group undone, it is letters. How many outlines it was set with is kept (`textMeta.outlines`), since a word can lose a letter from its middle and be as wide as it was.
- **A copy of a word** is a word too. Pasted, it was letters, on the page as well.
- **In an SVG** the word is one path still. The record on it is for all its letters, however many shapes it opens as (`loadSvgExact`).
- **In a link** a word goes letter by letter, as in a `.tvf`. It went as one path, which was counted as one shape and opened as several, so what came after it was off by that many: a group of two squares behind "Hello" came back as a group of its "e" and one "l".
- **Outlines with holes**: a path with no fill opens as an outline a ring, so an O drawn as an outline came back as two shapes from an SVG and a link. It says that its rings are one shape now (`data-tvf-holes`, `holedSvg`).
- **A letter painted by itself** keeps its colour in a saved SVG. The whole word was written in the first letter's.

Twenty-one words were saved, opened and retyped each way: turned, stretched, mirrored, bold, italic, outlined, with holes and without, in a group with a box. Their letters are within 0.4% of the size they have when they are retyped before the save.

Not done: a word whose letters were ungrouped is letters in a file, though the page it was typed in can still retype it. The words of an animated SVG cannot be retyped.

Tests: "typed words saved" in `tests/exact.mjs`.

## 29 Dec 2026: a word made exact

"make exact" on a word of the text tool gave a shape a letter, and its text went. Tom: "yes, work on make exact next".

- **It is still a word** (`textRunToExact` in `draw.html`): its first letter keeps what it says, as `wordTyped` has it for a file, so it is a label from then on ("Words typed over", above). A double-click or a tap of the text tool opens it, and it goes into a file, a link and a copy as one.
- **To work on one letter**, ungroup it first; its corners show when it is picked. A double-click on a letter opened that letter until now. The notice after "make exact" says both.
- **It stays in its group** (`wordsGrouped`, from `wordsPlaced`). A word grouped with a box left the box's group when it was made exact.
- **Words are set again in the page** (`own` in `svg-words.js`). They were laid out in the sealed frame that an opened file's words are, which has the fonts of the machine and not the page's own, so a word in DM Serif Display or DM Mono was retyped in a plain font. That was so of a saved word and of a label too. What is set again is written by draw, with nothing in it to run or to fetch. In the other fonts the letters are the same, in 1,008 cases of 1,008, and come in about a third of the time. An opened file's words are read in the frame as before.

Not done: a word a letter short is letters when it is made exact, as in a file.

Tests: "typed words saved" in `tests/exact.mjs`.

## 29 Dec 2026: a box carries its words and arrows

A box that was moved left its words where they had been, and its arrows ended on nothing. Whiteboards and diagram tools keep them together; drawing programs do not. Tom: "yes, make boxes carry their words and arrows".

- **What goes with a box** (A BOX CARRIES ITS WORDS AND ITS ARROWS in `draw.html`; `carryPlan`, `carryBy`). No file says what belongs to a box, so it is found from where things are when a move begins. A shape that words stand on (`boxUnder`) is a box, and what is drawn on it, inside it, goes along: its words, a line across it, a picture, the boxes in a frame.
- **Arrows**: the end of a line that is on the box goes with it and the other end stays (`lineEndsMoved`, from "A box fitted to its words", above). A line with square corners keeps them square; any other bends along its length. A line with both ends on what moves goes whole. An arrowhead that is a shape of its own goes with its end.
- **Words on an arrow** go as the place on it does that they are nearest to, with the plain background they may have.
- **A shape with no words** has the arrows that come to it, and no other line: in a drawing a line may touch a shape and be no part of it.
- **How to move it**: by the box or by its words, with the arrow keys, or by the align and distribute buttons. Words tapped first move by themselves. Words on a page that has everything on it are moved by themselves too.
- **There and back** is where it was: a line is made from what it was when the move began. One undo puts all of it back.
- **The switch** is "boxes carry their words & arrows", beside the snapping ones. It is on when the page opens.

In 83 diagrams from public repositories, up to five boxes a file were moved: 352 boxes. Everything drawn inside them went along, and all of the 1,163 ends of lines that were on them still were. The slowest took a twentieth of a second to begin.

Not done: an arrow does not find a new way, so one whose box is moved far can cross the box or its neighbours. (Copying and deleting, and resizing and turning: the next two accounts.) A shape that only looks like a box is taken for one.

Tests: "a box carries its words" in `tests/exact.mjs`.

## 29 Dec 2026: a box copied or deleted takes what is on it

A box that was copied came out empty, and one that was deleted left its words behind. Tom: "yes, do copy and delete next".

- **What goes**: what a move takes whole (`selectedAndOnIt`, by `carryPlan`): the words, what is drawn on the box, the boxes in a frame, and an arrow both of whose ends are on what is taken. Copy, cut and delete go by the same list, so what is cut is what is copied.
- **An arrow that comes to the box stays**, with its head and the words on it: its other end is on something else. After a delete it ends where the box was.
- **A page goes by itself.** A shape as large as the whole drawing, with more on it than words, is taken for a background, and deleting it leaves the drawing.
- **The status line says so**: "copied 1 shape and what is on it", "deleted with what was on it · Undo puts it back". One undo puts all of it back.
- **Words are deleted at one press.** A label is held as a group of its letters, so the first press only undid the group, left loose letters that could not be retyped, and a second press was needed. Any other group is still undone first, its shapes kept.
- **Two things a move had wrong**, found on the way. An arrow that moves whole, from a box round to itself or between two boxes moved together, left the words on it behind. And a group that lies partly on the box had some of its shapes taken; now all of it stays, unless it is all on the box.

In 83 diagrams from public repositories, up to four boxes a file were copied, pasted and deleted, 300 boxes: no label was taken in part, every pasted label is one that can be retyped, and one undo each time put back what there was.

Not done: the array tool copies what is selected and no more. (Resizing and turning: the next account.)

Tests: "a box carries its words" in `tests/exact.mjs`.

## 29 Dec 2026: a box resized or turned takes what is on it

A box that was made larger, or turned, left its words where they had been and its arrows ending on nothing. Tom: "Do resize and turn next".

- **Turned**, a box takes round with it what a move takes, and the ends of its arrows; their other ends stay.
- **Resized, its words stay as large as they were** (`placeOfWords`). They go where their place on the box goes: along the line by the side, or the middle, that they share with most of the box's other words, so a list stays in line; words that are alone by the middle of the box, if they stand there, and else by the nearer side.
- **What else is drawn on it is stretched with it**: a line across it, a picture (a picture keeps its size since the same day: Icons and round corners, below). The ends of its arrows go where their place on its edge goes, and an arrowhead that is a shape of its own keeps its size.
- **A frame only gets more room.** What stands free on a box that other boxes with words stand on, clear of its sides, stays where it is; its title goes, by the side that it is near.
- **A page is resized by itself**, as it is copied by itself.
- **By any way there is**: the handles, the wheel or a pinch, the keys. There and back is where it was, and one undo puts all of it back.
- **One way to take a shape along** (`mapIndices`). Moving, resizing and turning each went over the shapes with a loop of their own, and are now one map of the page.

In 83 diagrams from public repositories, up to five boxes a file were made half as large again, wider, taller, a fifth smaller, and turned, 352 boxes each time: all of the 608 ends of arrows on them still were, no word changed its size or was taken in part, made larger no word left its box or came to lie on another, and going back put everything where it was. The slowest took a tenth of a second to begin.

Not done: a box made smaller than its words does not shrink them, so they stick out. A box and its words selected together, or a group, are resized as one, words and all, as before. Flipping a box does not take the rest with it, nor does pulling one of its corners by itself, or its side away from the handles, which changes its shape. (The handles of a rectangle: the next account.)

Tests: "a box carries its words" in `tests/exact.mjs`.

## 30 Dec 2026: a box is resized by its corners

The corners of an upright rectangle, and the rings on its sides that add one, lie on the eight handles of its frame, and took every press. So a corner that was dragged bent the box, which takes no words along, though the pointer said resize; the handles were had from a strip three pixels wide outside. Shown this and two ways out, handles on the corners or handles outside the box, Tom asked for an opinion, and then: "yes, make dragging a corner resize the box".

- **A drag from a corner, or from the middle of a side, resizes the box** (A BOX IS RESIZED BY ITS CORNERS in `draw.html`; `boxGripAt`). A corner keeps the proportions unless Shift is held, as the handles always did.
- **A press that is let go picks the corner**, or adds one at a ring, as before. The picked corner is gold and a drag moves it by itself; its panel says so.
- **What a box is** (`isBox`): every corner lies on the frame, and the outline is straight along half of each side or more. That is a rectangle, sharp or rounded: 558 of the 592 boxes in the 83 diagrams. The corners of a diamond, a triangle or a drawn shape are dragged as they were, those of a hole too.
- **Words that were taken for a column.** Of a title in the middle of a box and one row under it that ended at the same place by chance, both were held at that side when the box was made wider. Words in the middle of the box are no company for the side of a list now (`placeOfWords`). It was 1 of 525 in the diagrams, and is none.

Not done: a rectangle that has been turned has its corners dragged and its sides pushed, and is resized by its frame. A box so small on the screen that no handles are drawn can only be moved, as before.

**The whole side** (the same day). Away from its middle a side was still pushed out into a bulge, with the words left behind. Told so, and that a rectangle's sides could then no longer be bent straight away, Tom said: "yes, make the sides resize too". A drag from anywhere along a side of a box resizes it now, from as near to a corner as to be the corner's the two sides, and the pointer says so before the press. A box is not pushed any more (`exactPushAt`); turned into leaves its sides can be bent, and so can those of any other shape as they were. Of the outlines of three boxes 480 places were dragged by mouse, on them and to seven pixels off: all resize, where most of them bent the box before.

And the side goes as far as the pointer does. It went by the pointer's place against the far side, so a side taken seven pixels beside it ran a pixel or two ahead or behind, and what snapped to a neighbour was the pointer. The handles had this too.

Tests: "a box is resized by its corners" and "a box carries its words" in `tests/exact.mjs`.

## 30 Dec 2026: diagrams made from scratch

A box carries its words and its arrows, but only a diagram opened from a file had any that it could carry. Two boxes, a word in each and an arrow between them were made by hand here to see. Every word was 30% of the view wide, whatever it said, so "Order" was larger than its box; the arrow began and ended a few pixels off the boxes, as anyone's does; and when the first box was moved, both stayed behind. Shown that, Tom said: "yes, work on diagrams made from scratch next".

- **Words typed on a shape stand in its middle** (WORDS IN A BOX in `draw.html`; `wordsFit`), and the typing box opens there. Their line is what is in the middle, so "Type" and "Order" are level in boxes side by side. In a triangle or a hexagon it is the middle of the area.
- **How large.** On the first box, 24% of its height, and no more than a letter is read at in the view; after that as large as the words on other boxes, those of an opened file too. The size tiles go by that: Small is half of it, Large five thirds. Whatever comes of it, the words are made smaller until they and a little room about them are inside the outline.
- **Words beside the boxes**, as on an arrow, are as large as those on them. In a drawing with no words on a box they are a share of the view, as before.
- **A frame with something in it already** has its words where the tap was, moved in from the edge if they would be over it: a title at the top stays there. So has a box that has its words.
- **On a light box the words are dark.** They were white on everything.
- **The ends of a line go onto the outline of what they are put down by** (THE ENDS OF A LINE; `tiedEnds`): within 12 pixels of it, to the middle of a side if that is within 12 pixels, or to where the line is level or upright. A ring shows it during the drag. With Shift the angle is kept, and the line goes on or stops short to the outline. With Ctrl, or the point snapping off, and for a measure line, nothing is done.
- **From inside one shape to inside another** the line runs from outline to outline, along the way it was drawn. An end well inside a shape with the other end in the open stays where it is: it points at something there. So does one in a frame that has the other in it.
- **The same afterwards**: an end that is dragged goes onto an outline in the same way, and so do the two ends of a path.
- **The ends of a level or an upright line can be dragged.** They had no dots and could not be, since its frame is too thin to be drawn (`cornersVisible`).
- **An arrow is one step of undo.** It was two, the first of which only took its head off.

In 382 public diagrams 7,444 pairs of boxes with words were joined from middle to middle. Every end is on an outline but in one file; in 2% it is that of a smaller box that lies in the middle of the one aimed at.

Not done: long words were made small and not broken into lines (they are since the same day: the next account). A box does not grow with its words, which Fit box does when asked. An arrow goes straight and does not find a way round what is between. A path is closed into a shape unless Shift is held at its last point, as before.

Tests: "a diagram made from scratch" in `tests/exact.mjs`.

## 30 Dec 2026: words over several lines

Words typed on a box were made smaller until they had room on one line, so "Send the parcel to the customer" was half as large as "Order" in the box beside it. Offered lines instead, Tom said: "yes, work on breaking long words over lines next".

- **They are broken at their spaces** (WORDS OVER SEVERAL LINES in `draw.html`; `waysToBreak`, `wayWithRoom`) into the fewest lines that have room in the box at the size the words on other boxes have, and with that many lines the longest is as short as it can be. They are made smaller only where no lines have room. In an ellipse, a triangle or a hexagon each line has to be inside the outline by itself.
- **In the middle**: the lines are in the middle of the box and each in the middle of the others, 1.2 letter sizes apart.
- **Shift+Enter starts a line**, in new words too, which had a typing box of one line. A line typed so stays one, and is broken itself if it is too long. The typing box is as high as what is in it.
- **Retyped, they are broken again** (`linesAgain`): the typing box says what was typed, without the breaks, and the words keep their size, turned or stretched as they are. Where no lines have room at that size they reached past the box, as before, in the lines that do so least, until Fit box made the box fit them (since the same day they are made smaller: long labels, below). In another font they are broken for that. Moved off their box they keep the number of lines they had.
- **Nothing else is broken**: words beside the boxes, and those on a frame or a box that has something in it, since nothing says how much room is left there. Those are one line, made smaller to the width of the frame.
- **Saved** they are a label of several lines, in the file's words over the letters too, and the exact letters from a font stand on the same lines. In the page's own save `textMeta.lines` is how they stand, and is there only where that is not what was typed.

Not done: a label of an opened file, which such words are once they are saved and opened again, was retyped in the lines that are typed and not broken by itself (it is since the same day: the next account). Words in a script written without spaces stay on one line.

Tests: "words over several lines" in `tests/exact.mjs`.

## 30 Dec 2026: labels over several lines

A label of an opened file, retyped longer, went on past both sides of its box on one line, over the arrows that end there. Words typed in draw were broken over lines by then, but only until they were saved and opened again. Asked whether to do the same for those, Tom said: "yes".

- **A label alone in its box is broken as new words are** (`labelBroken`, after `linesAgain`, in `draw.html`), at the size it has, in its own font and with its own distance between lines. It stays 0.35 letter sizes from the sides of the box, or as far as it was before if that is less.
- **Its lines go up as well as down** if it stood in the middle of its box from top to bottom (it gets `v`). One that stands higher or lower goes on downwards, as before. So do lines that are typed.
- **A line that starts where it does to be in the middle**, as programs write them, becomes lines that are each in the middle, and so do several such lines. One that starts at the left has lines that do.
- **Broken is not typed.** A line that was broken there says so (`j` in `typed.l`; `papers/tvf.md` §2.15), so the typing box has the words as they were typed, after a save too. Words that a web page inside a file broke are known the same way. The lines of an SVG's own text are taken for typed ones, since such a file does not say.
- **Not broken**: a label beside other things in its box, one with no box, and one with a background of its own, which widens. If one of these was broken before, by a web page or here, it stays as wide as it was. A line of a traced picture is one line.
- **The letters keep their fonts** where a label has several and is broken elsewhere than before (`svgWordsAgain`: a space and a break are alike to it).
- **A word of the text tool** that is retyped on a frame with something in it is not broken any more, as new ones there are not.

In 130 public files 286 labels that are alone in a box had " and more" typed after them. On one line 213 of them reached past their box; now 96 do, which are boxes with room for one line, or for a word no longer than the one they had. Fit box makes such a box taller now, and not as wide as the whole line. (Since the same day they are made smaller, and 5 do: long labels, below.) Retyped as they were, 280 are where they were, 278 before.

Not done: words that only just have no room, in a box with room for one line, might be better on one line with a wider box. Nothing asks which.

Tests: "a label broken over lines" in `tests/exact.mjs`; "a box fitted to its words" has a label that is broken, and the others are tied by spaces that do not break.

## 30 Dec 2026: small letters

Small words in an opened drawing were blocks until one zoomed in, and in words of 6 or 7 pixels, which can be read, the full stops and commas were blocks. About one in ten of the public files opens with most of its words smaller than 9 pixels. Told of it, Tom said: "yes, work on the small letters next".

- **An exact shape is always drawn as it is** (in `drawAll`). Under a pixel and a half it was a filled square of at least 1.2 pixels, which spared building its path. Small words look as they do when the browser draws the file itself.
- **So is a letter typed here.** A shape made of leaves is a dot under 4 pixels, and so were the holes in small letters: the word was drawn, and its holes were filled up on top of it. Letters are out of that rule (`textRun`); a word is filled as one path anyway. The parts of a shape with holes are too.
- **What it costs**: on the largest of the public files, 2,433 shapes, a frame takes 9 ms and took 7. On a page made for this, with 48,000 letters of a pixel or two, 127 ms and 52; a pan or a zoom of a page as slow as that moves a picture of it, as before. 2,900 shapes of typed words take 24 ms zoomed out, as they do close by, and took 8 as dots.

Not done: other shapes made of leaves are still dots under 4 pixels.

Tests: "small letters" in `tests/exact.mjs`.

## 30 Dec 2026: ten real diagrams

Ten public diagrams, from Mermaid, Visio, draw.io, OmniGraffle and by hand, were worked through as a person would: a box moved, a label retyped, an arrow added between two boxes, a box resized, copied and deleted, each undone, the drawing saved as SVG and as TVF, opened again and edited again. Asked whether to, Tom said: "yes, try the ten diagrams next". Retyping, new arrows, undo, saving and opening again worked in all ten. Moving a box often did not: it was the wrong thing that went, or the box went without its words or its arrow. What was wrong was small, and was put right.

- **What a press takes** (`shapesUnder`, WHAT A PRESS IS MEANT FOR). It was the topmost shape, and any line within 8 pixels. A frame with no fill, drawn over boxes less than half as large, is now behind them, and a line over a box is taken from less far off the smaller the box is: a twenty-fourth of its shorter side, 2 pixels at least. At fifteen places on every box with words, a press took something else in 760 of 2,280; now it does in 376, most of them the box's own letters and boxes inside a frame. `findShapeAt` was a second copy of the same test, and now asks for the first of the list.
- **A box, not its shadow** (`boxUnder`). Visio draws the shadow as a shape of the same size, and the words were taken to stand on that. Of two as large it is the later.
- **An arrow that stops short of its box, or goes on underneath it, is on it** (`isOn`, in `carryPlan`): one that points at the box from no further off than its letters are large, with nothing else there, or whose end is hidden by a box drawn later. In 378 public files 110 more ends go with their boxes, where 2,388 did, and none that did does not. A plain line hidden under a box stays: in a sequence diagram that is the line down from it, and it would slant.
- **Clicked, and dragged from there at once**, a box goes. A second press in the same place goes one deeper, to what is under it, and the drag took that. For words it was right already.
- **A drag goes on over the grips.** A box that is pressed is selected, and the pointer, coming over the box's own edge, was read as resting on a grip: the box stood still until it was past.

Not done: a new arrow does not take the look of the others in the drawing (since the same day it does: new arrows, below). A label too long for its box breaks over lines and stands out of it until Fit box is pressed (since the same day it is made smaller instead: long labels, below). Lines of words in a box that is made taller go apart (since the same day they stay together: lines that stay together, below). In a sequence diagram a box does not take the line down from it (since the same day it does: sequence diagrams, below). An arrow whose head is a shape of its own goes with a box only when it all but touches it, as a plain line does (since the same day it does as other arrows do: arrowheads drawn as shapes, below). Black lines and words cannot be seen on the dark paper, and six of the ten have them.

Tests: "a press on a diagram" in `tests/exact.mjs`.

## 30 Dec 2026: white paper

draw's page is dark, and most diagrams are made for a white one: in six of the ten of the day before, black lines and words could not be seen. Told of it, Tom said: "yes, merge 273 and add the white paper next".

- **The paper is dark or white** (`state.paper`, THE PAPER), by two tiles after the backgrounds under the Grid button. It is view furniture, as the grid is: no step to undo, kept when the page is closed. The grid, the dots and the marks that were white are black on it (`paperInk`). The buttons are as they were.
- **A file opens on the paper it is for** (`paperFor`, `paperOpened`), an SVG or a TVF, and the status line says when that changes it. On each paper the shapes that would be lost are counted, neither their fill nor their line to be seen there (a contrast under 2) and not lying on a shape that is; where fewer are lost is where it opens (which of them count: "Which paper a file opens on", 31 Dec 2026, below). If none is lost on either, as with a file that brings its own white page, the paper stays as it was. Of 387 public files 225 open on white and 162 stay dark. In a drawing of more than 300 shapes some 300 are asked, evenly spread; 6,469 take a fiftieth of a second.
- **A plate is not missed.** A fill with something on it, a page or the pale plate behind a word, does not count as lost, and is not given the editor's gold outline either, which it would have had on white. That outline is left in 8 of the 387 files.
- **It goes with the drawing**: a picture or a video with the ground in it has the paper, and a scene link and an embed open on the one they were made on (`paper: 'white'`; a link that says nothing is dark, as all were). A clear picture has none, and the SVG and the TVF do not say it: whoever opens them has a page of their own.
- The menu's shadow fell on the right edge of the page while the menu was shut. On the dark page nobody could see it.

Not done: what is pasted or added does not change the paper, and neither does a shape that is drawn. A dark shape of a file opened on white has no outline to be seen by if the paper is then made dark by hand. The explainer's page, and its preview, are dark.

Tests: "the paper" in `tests/exact.mjs`, and the strip's in `tests/editor.mjs`.

## 30 Dec 2026: new arrows

In all of the ten diagrams an arrow that was drawn into them came out thin and gold, whatever theirs were. Told of it, Tom said: "yes, merge 274 when green and work on new arrows next".

- **A new line is like the drawing's own** (`lineToolOpened`, `lineLook`, A NEW LINE IS LIKE THE DRAWING'S OWN). When the line tool is opened, the next line takes the colour, strength, width, dashes, ends, corners and heads, and their size, of the commonest of the drawing's arrows. Where as many are dashed as not, it is one that is not. A file that has lines and no arrows gives their colour and width, and a drawing with no line in it the editor's own, thin and gold, as before.
- **A line selected when the tool is opened** is taken after instead. That is how one kind of several is chosen.
- **The strip shows it**: its lit tiles are the drawing's. A choice made there stays, with the colour and the width still the drawing's, until another file is opened (`linePicked`).
- **The head is where the drag ends.** Which end an opened file's arrow has it at is only how that line was drawn. One that is selected is followed in that too.
- **It is seen as it will be while it is dragged**, painted by what paints a line (`lineUnderHeads`, `lineMarks`). The heads drawn for the drag alone are gone.

Of 379 public files 365 give a new arrow a look of their own. In 262 of the 279 that have arrows, more than half of them are of one colour and one width, and in 231 nine in ten are.

Not done: a line's gradient is not taken, only its middle colour. A shape from the shape tool, and new words, are the editor's own as before (since 31 December they are not: new boxes and words, below). On a flag or a logo the commonest line may be very wide, and so is an arrow drawn there. The colour and width are not in the line tool's strip: they are changed once it is drawn, as any line's are, and the next one takes after it while it is selected.

Tests: "a new line is like the others" in `tests/editor.mjs`.

## 30 Dec 2026: long labels

A label retyped with more words than its box has room for was broken over lines, and where those had no room either it stood out of the box, over the arrows and the boxes beside it, until Fit box was pressed. New words typed on a box were made smaller there. Told of it, Tom said: "yes, merge 275 when green and fix long labels next".

- **Retyped words are made smaller too** (WORDS THAT STAY IN THEIR BOX in `draw.html`; `labelBroken`, `linesAgain`), about the place they are held at, until they and a little room about them are inside the box: a label of an opened file, and a word of the text tool. First they are broken over lines, as before.
- **They are not smaller for good.** How many times smaller they are is kept with them (`typed.s`, `papers/tvf.md` §2.15, and `textMeta.s`), after a save too. With fewer words they are as large as they were again. New words that are made smaller keep it as well, and the size of the next new words does not go by theirs.
- **Fit box makes the box larger instead** (`wordsGrown`): the words are as large as they were, and the box as large as they need, in one step of undo. The status line says so when words have been made smaller.
- **Words with others in their box**, as a row of a class or a title on a frame, stay on their line and are made smaller too, but not to less than half: a row that needs that is as large as it was, reaches past the box, and the status line says what Fit box does. A word of the text tool on such a frame is first moved in from the edge.
- **Words that stood over the edge of their box** before they were retyped are as large as they were. So are the words of a picture that was traced.
- **A label that was not in the middle of its box** when it was first retyped is not taken to be there later. One made to fill its box is nearly in the middle, and went there when it was shortened.

In 115 public files " and more" was typed after 288 labels alone in their box and 164 with others in it. 94 of the first reached past their box, and 5 do; of the second 51, and 13 do. 140 and 48 of them are smaller, half of the first to no less than three quarters of what they were, and 23 to less than half, mostly single letters and numbers in small circles. Typed as they were again, every one is as large as it was. Fit box makes all of them that large and their boxes as it did before.

Not done: a box that is made larger by hand does not make its words larger; Fit box does, or typing them again. A row may be a little smaller than those above and below it. A label is measured by the font of its first letters, so one that starts small and goes on larger can still reach past its box; of 5,755 labels on a box in 389 public files none does. A double-click on a label that has a background of its own, as on Mermaid's arrows, takes hold of that and does not open the label; with the text tool a tap does (since the same day a double-click does too: words clicked twice, below).

Tests: "long labels stay in their box" in `tests/exact.mjs`; "a box fitted to its words" and "words typed over" have words that are smaller now.

## 30 Dec 2026: words clicked twice

A double-click on a label opens it to be typed again. On a label with a background of its own, as on Mermaid's arrows, it did not: it took a corner off the background, and the label stayed shut. Told of it, Tom said: "yes, merge 276 and fix the double-click next".

It was not only those. Of 512 labels in 115 public files 76 did not open: 49 of the 67 with a background, 22 of 390 on a box and 5 of 55 on neither. For 74 of them the drawing was changed instead: a corner was taken off the background, a small box, a line behind the words or the letter itself. Words typed in draw did not open either where they stood on a box and a letter was clicked, only between two letters.

- **Why** (WORDS CLICKED TWICE in `draw.html`). The first click selects the words. The second click in the same place goes one deeper, to what is behind them, whose corners are then there to be taken hold of; one letter that is selected has corners itself.
- **The second press stays on the words** (`wordsAgain`): it goes no deeper and takes hold of no corner, grip or handle. A finger's second tap says that it is the second, as a mouse's press does.
- **A corner is taken off by a double-click only where the second press took hold of it** (`pressFree`). A selected box still loses the corner that is clicked twice.
- **Dragged from the second press, the words are moved**, as before, and are not opened when they are let go.
- **Words typed in draw are found as labels are**, by their box, so between the letters and on them alike.

Now 511 of the 512 open and none of the drawings is changed. The last one has a filled shape drawn over it.

Not done: where a shape is selected and one of its corners is on the words, a double-click there is on the corner, as it was: one large letter that was selected some time before, or a very small box. Clicked twice more slowly than a double-click, the second click goes one deeper, as everywhere.

Tests: "words clicked twice" in `tests/exact.mjs`.

## 30 Dec 2026: lines that stay together

A box with several lines of words, each a label of its own as most diagrams have them, was made taller and its lines went apart with it: a title at the top, the two lines under it each somewhere further down. Told of it, Tom said: "yes, merge 277 and fix the drifting lines next".

- **Lines close under each other are one block** (`linesHeld`, LINES THAT STAY TOGETHER in `draw.html`): less than a line between them, and nothing drawn there. The block's middle goes where its place on the box goes, as a single line's does, and its lines stay as far apart as they were.
- **A line that is drawn between them parts them**, and so does more than a line of room: a title over a rule keeps its place, and the rows under it are a block.
- **They come closer only where a smaller box has no room for them**, all alike, and never more than the box does.
- **A bullet, or the coloured square of a legend, goes with the line it stands beside**, and keeps its size. It was stretched with the box.

In 68 public files, 188 boxes have two labels or more, and 226 pairs of lines close under each other. Made 1.6 times as high, 225 of the pairs went apart; now 11 do, and between those of all but one a line is drawn. Made 0.6 times as high, words lay on each other 127 times and now 44. Stretched and brought back in one go, every box is as it was.

Not done: a block does not stay at the top of its box, its middle keeps its place. A box that was too small for its words from the start, made taller and then smaller again in two goes, has its lines a little closer than they were (13 of the 226). The parts of a formula, where each is a label of its own, may still go apart.

Tests: "lines that stay together" in `tests/exact.mjs`.

## 30 Dec 2026: sequence diagrams

In a sequence diagram each box at the top has a line down from it, and the messages run from one of those lines to another. When a box was moved its line stayed behind, or went slantwise with the box at its foot left where it was, and every message with it. Tom: "yes, merge 278 and fix the sequence diagrams next".

- **The line goes with its box and stays upright** (LIFELINES, in `carryPlan`). Its end at the box goes as the box does. All else goes across only: its other end, the ends of the messages on it, a bar or a note on it, a number, the same box at its foot, a message from the line to itself. So the messages stay level, and a box moved down only makes its line shorter.
- **How it is known**: a plain straight line, level or upright, from the middle of a box with words, longer than the box is, with no head. It comes to a box that says the same, or to nothing and has another line ending on it from the side. One that comes to a box with other words is a connector, and goes as it did.
- **A box made wider** keeps its line at its middle. **Copied or deleted**, it takes the line and what is on it; the messages stay.
- **A frame round some of the messages stays**, with its title: words go with the line that is nearest to them, and where that one stays, so do they. That holds in any diagram.

In 14 diagrams with 61 such boxes (12 made by Mermaid, one drawn by hand by somebody else, and one made here in the style of PlantUML, since none of its own was at hand), each box was moved aslant: none took its line along upright before, and all 61 do. Of 268 ends of lines on those lines, none went and 264 do, the other four being the sides of frames. All 67 bars and notes and all 58 boxes at the foot go, every message stays level, and moved back all is as it was. A diagram drawn by the tools does the same.

In 316 public files, 1,471 boxes with words were moved on the page as it was and on this one: 99 went differently, 84 of them in sequence diagrams, and the rest because words that are nearest to a line that stays now stay with it.

Not done: a frame does not grow or shrink with the lines in it. A participant that is a little figure and not a box takes nothing along. A note beside the line, not on it, stays. The line pulled by itself leaves the rest.

Tests: "the lines of a sequence diagram" in `tests/exact.mjs`.

## 30 Dec 2026: arrowheads drawn as shapes

Many files draw an arrow as a line and, at its end, a small triangle that is a shape of its own. Where that stopped a little short of its box, the box moved and the arrow stayed. Where it touched the box it went along, but the triangle was not turned with the line, so it pointed past the box. Tom: "yes, merge 279 and fix the arrows next".

- **The head belongs to the end of its line** (HEADS DRAWN AS SHAPES, in `carryPlan`): a small shape at the end of a line, or a line bent there into a V. The two are one arrow, and reach as far for a box as an arrow does whose head is the line's own: one letter's size, straight ahead.
- **It turns with its line, about its tip**, so the tip is where it was on the box, or as far from it. A square is not turned: it is the socket on a box's side. On a line with corners, whose last stretch stays level or upright, there is nothing to turn.
- **An arrow is its nearest shape's.** One that stops short of two shapes goes with the nearer only, whichever kind of head it has. A drawn one that ends on another line is that line's.

In 79 public files 707 such shapes point at a box from no farther than a letter's size. 682 went with it before, and 699 do. With the box moved aslant by a fifth of its width and a third of its height, 78 of the first no longer pointed along their line, and 20 of the second do not: 6 by less than three degrees, and of the other 14 most are on a line with a corner, whose last stretch has no room left, and two are one head that two lines share. In 316 public files, 1,471 boxes with words were moved on the page as it was and on this one: 47 went differently, in 20 files, nearly all because a head is turned or an arrow comes along. Two are the other way: a key of a keyboard takes the arrows on the key beside it no more, nor a box the arrow in front of the one that comes to it. The sequence diagrams go as they did.

Not done: a V of two strokes, each a line by itself, is not known for a head. A tip farther from its box than a letter's size stays. Pulled by itself, by its line or its head, such an arrow comes apart.

Tests: "arrowheads drawn as shapes" in `tests/exact.mjs`.

## 30 Dec 2026: names dragged by themselves

A name that stood by itself on a frame, a room's on a floor plan or an arrow's in a state diagram, could hardly be moved: dragged, it took the whole frame with everything on it. On a drawing with a paper of its own behind it, a drag that began between two letters took the paper. Told of it, Tom said: "Fix the dragged names".

- **Between the letters of such a name a press is meant for the name** (`nameUnder`, in `shapesUnder` of `draw.html`), as it is on a letter. Clicked it is selected, and clicked again the frame behind it.
- **A name dragged by a letter leaves the frame where it is** (`onFrame`, in `boxByWords`). It took the frame along, as the words of a box take the box.
- **A frame is known by what is on it**: other things, words and lines apart, that take up more than half its width or its height. A box with an icon by its name is none. On a paper every name is free.
- **The frame's title still takes the frame**: words within one and a half letters of its top, its bottom or its left. And the words of a box still take the box.
- **A frame that is selected first goes as a whole**, wherever on it the drag begins.

In 315 public files with words, 4,939 names were each pressed in ten places on the page as it was and on this one (no more than 60 names in a file). 102 stand free on a frame: of 1,020 presses 639 fell on the frame between their letters and 312 on a letter, which took the frame along when it was dragged. Now all 951 take the name; the other 69 are on something drawn over it. 1,563 stand on a paper: 9,962 of 15,630 presses took that, and now none does. The other 3,274, nearly all the words of boxes, are taken just as before.

Not done: an arrow's name that is close to the top, the bottom or the left of its frame is taken for a title. The second line of a title, a label by itself, goes alone where it is farther in. The name of an empty room takes the room, which looks like any box with its name.

Tests: "names that are dragged" in `tests/exact.mjs`.

## 30 Dec 2026: pictures in an opened file

The icons of a diagram are often small files of their own, each kept whole inside the SVG in an `<image>`. draw left them out, and said nothing. Tom: "fix the missing pictures next".

- **An icon that is a drawing is put where it stood** (`svgPicturesIn` in `draw.html`, before anything else of the file is read): its `<image>` becomes an `<svg>` in the file, in the same frame. From there its shapes are shapes like the rest, to be recoloured, edited and saved.
- **Each keeps its own colours.** Two icons may each have a colour fade called "a" and a class called "st0", so an icon's names get a tail and its styles are for what is in it. What stands round an icon does not colour it.
- **The shapes of one picture are a group**, by its title where it has one, so it is dragged as one thing and rides with the box it stands on. One with words in it is not a group: its words are labels.
- **A picture that is pixels is traced** (`picturesTraced`), as one opened by itself is, with the same notice. Stop leaves it out and opens the rest. That is so for a file opened or dropped; of one that is pasted it is said to be left out.
- **What is left out is said**, with how many, when the file is open: a picture that is kept somewhere else, which is not fetched, and one that fills a pattern.
- **The tracer failed on some small pictures** with thin marks on a clear ground, a mouse pointer or a logo. It does no more (`picture-trace.js`).

Of the public files at hand 12 have pictures, 68 in all. 54 are icons, all of them left out before and all now where they stood; set beside the browser's own drawing they look the same. Of 8 that are pixels 6 are traced, two logos and three photographs among them, and the other two are a leftover too small to be seen. 6 are links to a file on somebody's own computer. Saved as an SVG or a .tvf and opened, and after a reload, the shapes, groups and colours are the same.

Not done: where a file has a style for every shape or all text, it is an icon's too, where the icon says nothing in a style of its own. What an icon draws past its frame is not cut off. An icon is no box, so an arrow whose head is a shape of its own stays when the icon it points at is dragged. A picture that fills a shape, as Figma writes them, is left out.

Tests: "pictures in an opened file" in `tests/exact.mjs`.

## 30 Dec 2026: a box resized keeps its outline

A box of an opened file that was made larger got a thicker outline: 1.6 times as thick when it was made 1.6 times as large from a corner, and by a side a quarter thicker, while the words on it stayed as they were. A box drawn here never did, since its width is in pixels. It was the third of what the ten more diagrams showed; asked whether to work on it next, Tom said "yes".

- **A shape that is resized by itself keeps its outline** as thick as it was, its dashes and arrowheads with it, and its shadow as soft and as far off (`mapIndices` in `draw.html`). So does what goes with it by itself, a line across it or a bar at its top.
- **What is resized as one with others is a picture**, and all of it grows as before: a group, or several shapes selected together, a box and its words among them.
- **By any way there is**: a corner, a side, the wheel or a pinch, the keys. Aligning, the array tool and a scene link make a whole drawing larger or smaller, lines and all, as they did.

In six diagrams from public repositories 53 boxes were made larger from a corner, wider by a side, and smaller: every outline was as thick as before, and so were the lines on them.

Not done then: a rounded corner was still stretched with its box, where Fit box keeps it, and so was a small icon on it (Icons and round corners, below).

Tests: "a box carries its words" in `tests/exact.mjs`, and "strokes" in `tests/morph.mjs`, which had it that a line resized by itself grew.

## 30 Dec 2026: Icons and round corners

A box that was made wider had its round corners drawn out into ovals, and the icon beside its title with them. Asked whether to fix both next, Tom said "yes".

- **Round corners stay as round as they were** (`roundCorners`, `roundAgain`), the box's own and those of what goes with it by itself, a coloured bar at its top. They get smaller only where the box has no room for them. The ends of a pill stay half circles. An ellipse has no straight side, and is stretched as before.
- **An icon keeps its size and its shape** (`picturesOn`), and stands to the words as it did. Beside a line of words it goes with that line, which counts as beginning where the icon does, so a title with an icon stays in line with the list under it. Close over or under a line it goes along with it. By itself it goes as a word by itself does. What is as large as the box is its background, and is stretched.
- **A box that holds icons with arrows to them is a frame**, as one that holds boxes is: made larger, it gives more room, and the icons, their names and the arrows between them stay where they are. In an architecture diagram the arrows would have come to nothing otherwise.
- **An arrow is on what it is nearest to**: one that ended on an icon close to a frame's side went with the side. And its head, where that is a shape of its own that stands on the frame, goes with the arrow; it was taken for something drawn on the frame, stretched with it, and copied with it without its arrow.
- **A pill is a box**, and so is any box with four round corners however large: a drag from a corner or a side resizes it (`isBox`). A corner that was dragged pulled the pill out of shape.

In 408 files, 389 of them from public repositories, 2,298 boxes were made half as wide again and taller, and taken back. The 1,050 with round corners had them as round, but for one box a few thousandths of the drawing wide, too small to tell; every icon was as large as before; and all came back to where they were, to less than a pixel. In 43 of the files 182 shapes, most of them pills, are boxes now that were not. In ten diagrams no end of an arrow comes off that did not before.

Not done: an icon that a file draws as loose shapes, and does not say is one picture, is still stretched. So are the round corners of a box that stands at a slant, and of a shape made of leaves.

Tests: "a box carries its words" and "a box is resized by its corners" in `tests/exact.mjs`.

## 31 Dec 2026: Shadows drawn as shapes

Some files draw the shadow of a box as a shape of its own, a dark copy of its outline a little lower and to the right. When the box was moved, resized or deleted, the shadow stayed where it had been. It was the first of what the ten more diagrams showed that was still to do; asked whether to fix it next, Tom said "yes".

- **The shadow of what moves goes with it** (`shadowsOf` in `draw.html`), as far off as it was: moved, turned, resized, fitted to its words, copied, cut and deleted. So does the shadow of a shape with no words on it, a bar for one.
- **What a shadow is**: the outline of the shape again, drawn before it, less than half its width and half its height off it, and soft, or letting more through than the shape does. Of several it is the one drawn last, so a copy of a box has its own.
- **What looks just as the box does is no shadow.** It may be another box behind it, or what this one was copied from, so a stack of alike cards still comes apart one card at a time.

In 408 files, 389 of them from public repositories, six have such shadows, 33 in all. Each box was moved, made larger and taken back, and fitted to its words where it had any: the shadow stood just as far off every time, all came back to where it was, and nothing else in the drawing went otherwise than it did before.

Found on the way: a shape with round corners that lay on a box was squashed, or lost, when the box was turned, since the day before (Icons and round corners, above). Its corners were kept as for a box that is made wider. They are only then, now.

Not done: a shadow that is solid and sharp, a plain dark copy, is taken for another box and stays. So is one that is not the outline of the box again, as an ellipse under it. A shadow that is pressed on where it shows is still dragged by itself.

Tests: "a box carries its words" in `tests/exact.mjs`.

## 31 Dec 2026: Words saved as outlines

Some files keep the words of a diagram as a shape for each letter, and do not say that they are words. When a box was moved, resized or deleted, such words stayed where they had been, and a press on one of them took one letter off the box. It was the second of what the ten more diagrams showed that was still to do; asked whether to make them go with their box next, Tom said "yes".

- **They go with their box as other words do** (`looseWords` in `draw.html`): moved, resized, turned, copied, cut and deleted, and as large as they were when the box is resized. The box goes when one of the letters is dragged. It is a box with words on it now, so the arrows that end on it go with it too.
- **What is taken for words**: three or more shapes one after another in the drawing, filled alike and with no line, side by side and as close as letters are. A row that is all boxes, or all but one, is none, nor is one of shapes that are all alike, such as three dots. Words on one line go together. It is found each time from how the shapes stand, and nothing is kept in the file.
- **A label on an arrow** goes with it when it is saved so, too.

Large words showed two faults in how a label on an arrow is told, which other words had as well. What stood near an arrow, less than a letter and a half of its own size off it, was taken for its label, box and all, unless that arrow ended on it. So the box dragged took another box along that stood beside the arrow. Now a box that any line ends on is no label, and how near is told by the letters on the box that is dragged. And an arrow that stops a little short of a box went with it only if the outline of the box was not a line of its own.

In 408 files, 389 of them from public repositories, seven have such words on a box or on an arrow. In five of them 32 boxes were moved, made larger and taken back: all that was on them went, the letters were as large as before, and all came back. What goes along was then compared with the day before for 4,502 boxes, up to 30 in a file. In ten other files 28 boxes and labels that used to be taken along by mistake now stay, and nothing else goes otherwise than it did.

Not done: such words cannot be retyped, nor does Fit box see them. A word of one or two letters by itself is not known as one, nor is a line that stands at a slant. Words that stand free on the page still come apart, a letter at a time.

Tests: "a box carries its words" in `tests/exact.mjs`.

## 31 Dec 2026: Tables that move as one

Many files draw a table as a box for each row, or for each cell, and nothing in the drawing says that they are one thing. A drag from a row took that row out of the table. It was the last of what the ten more diagrams showed that was still to do; asked whether to make such tables stay together next, Tom said "yes".

- **A drag from any row or cell, or from its words, takes the whole table** (`tableOf` in `draw.html`), what is on it, and the ends of the arrows that come to it. All of it is selected then, so it can be copied, deleted or pushed by the arrow keys as one.
- **A row tapped first moves by itself**, as words tapped first do. With "a box carries its words" switched off every box does.
- **What a table is**: boxes side to side that fill a rectangle together, with words on two of them at least; three boxes or more, or two with a frame of just their size round them. A gap of more than a twenty-fifth of a box between them, and they are boxes by themselves.
- **The rooms of a floor plan and the stripes of a chart are no table**, though they fill a rectangle too: a box that is nearly as high or as wide as they are lies on them. The walls and the bars would not all go with them.

In 408 files, 389 of them from public repositories, 24 tables were found in seven files, and each was moved whole and taken back. Everything on them went, but for one letter of a word that is written down the page and begins on a table, and all came back. Class diagrams were no trouble: a class there is one box with lines across it.

Not done: tapped, copied, deleted or resized, a row is still a box by itself. A table that has another box against its side is not known for one, nor is one whose rows do not all reach as far.

Tests: "a box carries its words" in `tests/exact.mjs`.

## 31 Dec 2026: Words retyped in a table

A row of a table whose words nearly fill it looks like a box with a label in its middle, and draw took it for one: retyped with a shorter word, it left the left side of the table and stood in the middle of its row. Asked whether to fix that next, Tom said "yes".

- **Words that begin where others in their column begin stay there** (`labelCentred` in `draw.html`). The column is the boxes as wide as theirs, straight above and below it, and one of those others must plainly not be in the middle of its box: then all of them are a list down the left side.
- **Words that are in the middle stay in the middle**: the head of a table, and boxes one under another whose words are all in their middles.
- **It is not only for tables**: the parts of a class, cards one under another, and the steps of a flow chart that begin at the left are such columns too.

In 350 files with words, 334 of them public, 45 of 1,397 labels that were taken for centred are now held by their start: 31 of them in the two files with such tables, all 22 rows of the one. The rest are in ten public files, one to three in each, so it is rare. One of them was better in the middle ("reg 16" in a column of boxes, which had been put there by hand).

Not done: words too long for their row are still broken in two there, and are made a little smaller; on one line they would be much smaller.

Tests: "words typed over" in `tests/exact.mjs`.

## 31 Dec 2026: New boxes and words

An arrow drawn into an opened diagram looks like the diagram's own, but a new box was still a thin gold outline, and new words were white and in the editor's font. They were white on white paper too, and on a file's own white page, where nobody could see them. Asked whether to make new boxes and words match the opened drawing, Tom said "yes".

- **A new shape is painted as the drawing's boxes are** (SO ARE NEW BOXES AND WORDS in `draw.html`; `shapeToolOpened`, `shapePaint`). When the shape tool is opened, the next shapes take the fill, gradient, line and soft shadow of the commonest of the boxes that have words on them. A file that draws a box's fill and its line as two shapes gives both.
- **Its corners are as round.** Where that box has round corners the rounded rectangle is lit in the strip, and is as round as it is.
- **A frame does not hide what is in it.** A shape drawn round something that is there already has the line and no fill.
- **It is always seen.** Where neither the fill nor the line would show on what is under it, it is the editor's own gold outline.
- **New words take the font, weight and slant** of the commonest of the drawing's words (`textToolOpened`), the first of that font's list that the machine has. They are painted as most of the drawing's are, where that can be read (`inkAt`); or else in another of its colours that reads well, or black or white. This is so in a drawing made here too: words on white paper are dark.
- **What is selected when the tool is opened** is taken after instead, a shape or a word. A choice in the strip, of a shape or a font, stays until another file is opened.
- **It is seen as it will be while it is dragged.**

In 399 files, most of them from public repositories, white words would have been lost at more than half of 25 places spread over the drawing in 336, and new ones are now lost at none. 311 files give a new shape a look of their own; in 249 of the 306 with labels on boxes, more than half of those boxes look alike. In 44 the fill and the line are two shapes. Finding the look takes a tenth of a second or two in the largest, 3,000 shapes, and a few thousandths in most.

Not done: a drawing with no words on a shape, a logo or a picture, gives new shapes no look. A shadow that is a shape of its own, or that several shapes share, is not taken. Shapes from the library, and those drawn with a pen, are the editor's own as before. Where every box has a colour of its own, the first is taken: select the one that is wanted.

Tests: "new boxes and words are like the others" in `tests/editor.mjs`.

## 31 Dec 2026: The page grows

Many files bring a page of their own, a white sheet as large as the drawing. A step added beside the last box lay off it, most often on the dark round it, and in a saved picture on nothing. Asked whether to make the drawing's page grow when something is added beside it, Tom said "yes".

- **What is put past the page's edge is on the page** (THE PAGE GROWS in `draw.html`; `pageGrows`, `ownPage`). That side of it goes out as far as the new thing and the room that the drawing has at its edges. It is asked in `pushHistory`, where every change is put down, so it is the same for a shape drawn, words typed, a paste, a drag and the arrow keys, and one undo takes both back.
- **A frame goes with it**: a line just inside the edge, a tint over the page, and a bar or a line that runs from side to side, as a title's does. They are made larger as a box is by its handles, so round corners and lines stay as they were.
- **New words and shapes are painted for the page** they will be on (`groundAt`). Words typed off a white sheet were white, for the dark, and the sheet then came under them.
- **What is a page**: the first shape of an opened file, a filled box as large as the drawing (`pagesIn`), with three shapes on it or more besides lines and words. A box drawn here with things on it is none, and stays as large as it was drawn. In a scene that moves there is none either: a flake that falls past the edge of a night sky is off it on purpose.
- **It never gets smaller by itself.** A page whose side is pulled in by hand stays where it is put.

Of 399 files, most of them from public repositories, 90 of the 344 with words bring a page of their own that is filled, and in 57 it is another shade than what is round it. A box was put beside each drawing on its four sides and over a corner, and taken back: 87 of the files with words grew their page every time, with the box on it, and nothing else in them changed but the bars, in 11 files. All came back with an undo. It takes a few thousandths of a second. The files with a page that stays are logos, flags, and a drawing whose page is not its first shape.

Not done: words in the middle of a bar stay where they are when it gets longer. A page is not made smaller when something is taken off it again; undo does that. A box drawn here with things on it is taken for a page once it is saved and opened again, if it is the first shape and as large as the drawing.

Tests: "the page grows with what is put beside it" in `tests/editor.mjs`.

## 31 Dec 2026: Whose words they are

Words beside an arrow go with it when a box at its end is moved. Where two arrows ran close together they went with the one that was moved, theirs or not: in a state diagram "NONE" slid down onto its arrow when a box that has nothing to do with it was dragged. Asked whether to make labels stay with their own arrow, Tom said "yes".

- **Words are the nearest line's, of all lines** (WHOSE WORDS THEY ARE, in `carryPlan` in `draw.html`; `offWords`). Only the lines that moved were asked before, and of those that stay only one that runs the same way. Now an arrow that stays counts too, or a line painted as the one that moves (`alike`), and where one is nearer the words stay with it.
- **Near is from their nearest side**, and half as much from their middle. Long words between two arrows are often nearer to the other one by their middle.
- **A line shorter than a letter has no words**: it is a mark on another, an arrowhead half way along it.

In 399 files, most of them from public repositories, each box was moved and what went with it looked at. Of 851 labels that went with a line, 47 went with one line or another by which box was moved; now 1 does. 50 files say themselves which arrow a label is on (Mermaid by the order, PlantUML and Graphviz by the group), for 266 labels: when a box was moved these went with another's arrow 49 times, and now 4 times, and always go with their own. Where the file does not say, 44 changed: 18 are asterisks on one drawing, which stay now, and of the other 26, looked at one by one, three are worse: another line runs through the edge of the words, or a small letter that stands by itself is nearer to another line than its word is.

Not done: those three. Which arrow a file says a label is on is not kept when it is opened: where things are is all that is asked.

Tests: "whose words they are" in `tests/exact.mjs`.

## 31 Dec 2026: A file with a slip in it

Seven of the 389 files from public repositories did not open. They are two drawings, kept under several names: one has a `<br>` that is not closed, and the other is all inside a piece of web page in the file. Asked whether to make draw open them, Tom said "yes".

An SVG is read as XML, which has to be right to the letter, so one slip shut the whole file. It is not only `<br>`: made up files with a bare `&`, with `&nbsp;`, with a name whose prefix is not explained, with the same thing said twice, with their end cut off or with no `xmlns` did not open either. A drawing copied out of a web page has no `xmlns`.

- **What is not right is read as a browser reads a web page**, which mends such things as it goes, and is written out right (A FILE WITH A SLIP IN IT, `svgMended` in `draw.html`). This is before anything else reads it, for a file that is opened or dropped and for one that is pasted.
- **It is said when it is open**: "the file is not quite valid SVG: look whether anything is missing". One whose end is cut off opens with what is there. With only the `xmlns` left out nothing can be missing, and nothing is said.
- **A drawing that is all there is in a piece of web page is taken out of it**, with the page's styles.

All seven open. The one with the `<br>` is the same in a browser before and after it is mended, to the pixel. The other 382 are given back as they were, letter for letter. It takes 0.7 ms for the middle file and 8 at most.

Not done: a web page's tag right in the drawing, as `H<br>O` in a `<text>`, ends the drawing there for a browser, so such a file is still not opened. A drawing beside words in a piece of web page is still left out, and only the words come: where it stands is the page's to say.

Tests: "a file with a slip in it" in `tests/exact.mjs`.

## 31 Dec 2026: Which paper a file opens on

Ten more diagrams of new kinds were worked through as a person would. Two of them, a business process and a figure from a mechanics manual, opened on dark paper, where their black arrows and lines could not be seen. Among 621 files from public repositories and packages there were more such: an overview of Dask, Buildbot's figures, a circuit. Told of it, Tom said "yes".

The paper is the one on which fewer shapes are lost ("white paper", above), and each that was lost counted as much as any other. White things that nobody misses on a white page outvoted black words and arrows: the plates of a drawing, the white line that a program lays under a black one to part it from what it crosses, a grid's 348 white dots. Letters half faded, as hard to read on the one as on the other, were counted against white too. A tie left the paper dark.

- **Words and lines are asked first** (`paperFor`), and all the shapes only where words and lines do not say.
- **What is as faint on the one paper as on the other does not count**: the other has to show it better by a quarter (`contrastOn`).
- **A tie is white**, if anything is lost on the dark one. A file of which nothing is lost on either still leaves the paper as it was.
- An SVG's words are known as words when it is asked; it was asked just before.

Of the 621 files, 17 that opened on dark open on white, and none the other way. Each of the 17 was looked at on both: 14 are better and the other 3 are as good on either. White words with a few black ones stay on dark, as in tinybase's figures.

Not done: letters drawn as loose outlines count as shapes and not as words. A yellow line counts as lost on white, as a white one does.

Tests: "the paper" in `tests/exact.mjs`.

## 1 Jan 2027: The shine on a box

draw.io can draw its boxes glossy. The shine is a shape of its own, over the upper part of the box and under the words. A press there took the shine, and since words and arrows belong to the smallest shape they are on, they went with it: the box stayed where it was, bare. Asked whether to fix it, Tom said "yes".

- **A shine is a fade of white with no line, on a box that is drawn before it, and at three of its sides or all four** (THE SHINE ON A BOX, `shineOn` in `draw.html`). White that does not fade is a shape as any other: the stripes of Mermaid's charts are of that kind.
- **A press on it is for the box** (`shapesUnder`). A second tap at the same place goes one deeper, as it does everywhere, and that is the shine.
- **Words stand on the box and arrows end at it**, so both go with the box, a name that is typed again is broken to fit the box, and new words stand in the middle of it.
- **It goes where the box goes**, moved, resized, turned, copied or deleted, whether there are words on the box or not, and by Fit box it stays as large a part of the box as it was.
- On a pale box it had the editor's gold outline, as a shape that nobody could see has. It has none now.

Of the 621 files from public repositories and packages one is of this kind, a state diagram with nine such boxes. Four of them were dragged by the shine, each with its shadow, its words and its arrows, and an undo put all of it back. The others were asked for a shine too, and none has one. A drawing made as draw.io writes them, with a rounded box and one with no words, was worked through as well, on the page as it was and on this one. A press takes as long as it did.

Not done: a shine of a flat white, and one that is not at the sides of its box, as a spot of light on a ball. Once a box has been turned to a slant its shine is not known any more, and a press there takes the shine. On a rounded box that is made larger the shine's own corners are stretched a little.

Tests: "the shine on a box" in `tests/exact.mjs`.
