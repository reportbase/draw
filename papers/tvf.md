# TVF — The Tangent Vector Format

### *A text-native export format for cascade-reconstructed signals*

*Revised 31 December 2026: what sets TVF apart, and what does not, in one place (§1.4), with the length of its files measured again, against the original SVGs and against those the drawing tool saves. §1.2 says which of its uses it is best at, §1.3 has a line for drawings, and §2.16's count of files is put right. The format is unchanged.*

*Revised 27 December 2026, an eleventh time: a shape may be filled with a texture, a small tile that repeats (§2.12, `gradient:texture`). It is optional, the shape's colour stands for it in a reader that does not know it, and a file without it means what it did.*

*Revised 5 October 2026: TVF holds depth as well as breadth, with no new syntax (§2.8). Measured in the drawing tool's editor (§2.8).*

*Revised 6 October 2026: the three canonical decoder test vectors of §8 are built and run against the drawing tool's decoder (§8, §9). Later the same day, the exact reference decoder too: in ℤ[ζ], ζ = e^{iπ/2N}, the vectors, R2 and the partition of unity are equalities of integers (§8). And a depth reader outside the drawing tool: the gallery's inspector reads depth files (§2.8). And entering octaves only where needed: at a tolerance of 10⁻⁶ of the departure, a quarter of the sweeps (§2.8). Revised 7 October 2026: the drawing tool's saved depth files now enter octaves only where needed, at τ = 10⁻⁶; and what the recursion found, stated (§2.8). Later the same day, the walls: scored over the whole range rather than only where level 3 is reached, every depth file so far missed by up to 15% in bands at the walls between octaves. The cause is that a sweep is flat at its walls. A writer whose rows leave flat residuals at their children's walls holds the whole range to 10⁻⁵, and the saved files now use it (§2.8). And the one result the statement of the recursion quoted from an earlier run, the nested reader against one sweep at a distance, re-measured: it holds (§2.8). And depth against breadth, re-scored over the whole range: depth still wins on the library, 24 of 24, but on a smooth formula with its detail away from the reader one sweep wins. The gallery's *Depth* page shows both (§2.8). Revised 9 October 2026: "what the recursion found" reworded as the levels, after the ruling of 8 October that recursion is rejected for level of detail; and the library circle's sweeps traced to the reader's standpoint (§2.8).*

*Revised 28 October 2026: scenes (§2.10). The drawing tool's `.tvfs`, a drawing and how it moves (keys, timing, motions, a camera and stops) without frames, specified as version 1, with what a reader must refuse and what it may ignore. A clip's own `in` and `out` added to version 1 the same day: older readers ignore them and show the clip by its `show`.*

*Revised 24 October 2026: structure (§2.9). A drawn shape's corners, radii, smooth corners, cubic edges and holes, carried in `#meta` tags beside its leaves since 23 October by the drawing tool and now specified, with which layer wins, and the leaves' check (`leafsum`), so that leaves edited elsewhere win over a structure that no longer describes them.*

*Revised 24 December 2026: two things this document listed as open were measured on 3 November 2026, in the wander repository (`reportbase/wander`, `plans/amx-plan.md` and `plans/txt-plan.md`), and are entered here. Recorded audio, against FLAC and Opus (§7). A shape's leaves as text, counted in tokens against SVG (§6). §9 is brought up to date with both. The format is unchanged.*

*Revised 24 December 2026, again: the claims about photographs, run on 24 real ones for the first time (§7, "Measured on photographs"). Two held: rows come back exactly, and 30 to 35 dB at the recommended leaf count. Two did not and are withdrawn: looking as good as JPEG at quality 85 to 90, and 1.3 to 1.5 times PNG's size. The gap to Lanczos was not found: the two are level. For photographs §7 now recommends one level, not two. The format is unchanged.*

*Revised 25 December 2026: §2.4 and the appendix said the first part of a row's coefficients is the whole signal at a lower resolution. It is not. Coefficients run left to right, so the first part of a row is its left part. §2.4 now says how a lower resolution is had. The order itself is unchanged.*

*Revised 27 December 2026, a ninth time: a shape that a file has many of, as the letters of its words, may be said once and drawn as copies (§2.16, `original` and `copies`). The drawing tool writes it so, and a file with words is about a quarter as long as it was. A reader from before refuses such a file, and says so. A file without the two tags means what it did.*

*Revised 27 December 2026, an eighth time: letters may say what was typed, in a `words` line (§2.15). It is optional, and a reader that does not know it shows the same shapes.*

*Revised 27 December 2026, a seventh time: a shape may say which others it goes together with, by a `group` line (§2.14), and `name` and `note`, which the drawing tool had written for months and this document had left out, are described there too. It is optional, a reader that does not know it shows the same shapes, each by itself, and a file without it means what it did.*

*Revised 27 December 2026, a fifth time: an arrowhead may be a diamond, by a third part of `head` less than 0, and its notch may be deeper than half its length (§2.9, "Line ends"; §2.10). A reader from the revision below draws a diamond as an arrowhead of its front half, with its point in the same place.*

*Revised 27 December 2026, a sixth time: a line's two arrowheads need not be alike, by a `starthead` line, or `startHead` in a scene (§2.9, "Line ends"; §2.10). A reader from the revision below draws the one at the start as the one at the end.*

*Revised 27 December 2026, a fourth time: an arrowhead may be hollow, an outline with a colour or nothing in its middle, by a fifth part of `head` (§2.9, "Line ends"; §2.10). A reader from the revision below draws an open one, a V, with its point in the same place.*

*Revised 27 December 2026, a third time: a line's arrowheads may have a colour of their own (§2.9, `headcolor`, "Line ends"; §2.10, `headColor`), in a drawing and in a scene. It is optional, a reader that does not know it draws them in the line's colour, and a file without it means what it did.*

*Revised 27 December 2026, again: an arrowhead may be open, a V of two strokes, by a fourth number in `head` (§2.9, "Line ends"; §2.10). A reader from the revision below draws a filled one, of the same size when the file gives a size, with its point in the same place.*

*Revised 27 December 2026: a line may say how large its arrowheads are and how deep a notch they have (§2.9, `head`, "Line ends"), in a drawing and in a scene (§2.10). It is optional, a reader that does not know it draws a head of the usual size with its point in the same place, and a file without it means what it did.*

*Revised 26 December 2026, a ninth time: a line is drawn to the middle of its arrowhead and not to its point (§2.9, "Line ends"), where a wide one showed on either side of it. The files are unchanged: a line's corners still say where its point is.*

*Revised 26 December 2026, an eighth time: a line's arrowheads in a scene (§2.10, `arrows`, on a still or a morph), and §2.9 now says what they look like, and that a line may measure itself, which the drawing tool had written since November and this document had left out. It is optional, a reader from before draws the same line with nothing on its ends, and a file without it means what it did.*

*Revised 26 December 2026, a seventh time: scenes gain version 4 (§2.10, "Pushes that move over time"). A morph's keys may each say the leaves that were pushed there, beside the one shape they were pushed on. Such a morph went by all its leaves, more than four times as long, and its corners rang. A scene with no push in a morph is written as it was, and reads the same.*

*Revised 26 December 2026, a sixth time: how a morph's holes keep apart on the way (§2.10, "Holes that morph"). Two that would meet, or one that would leave the outline, are drawn smaller there. The files are unchanged; a reader from before draws the same keys, and on the way holes that cross.*

*Revised 26 December 2026, a fifth time: a drawn shape with holes may be pushed too, its outline and each hole (§2.9, `holepush`, "Leaves pushed"). Its holes had been left out of what could be. It is optional, a reader from the fourth revision shows the shape, or its holes, as they were before the push, and a file without it means what it did.*

*Revised 26 December 2026, a fourth time: an open line is saved by its corners and its pushed leaves too (§2.9, "Leaves pushed"). Its leaves run out along it and back, so a leaf is moved together with the one that lies on it. It was saved as all its leaves, about fourteen times as long. A reader from the third revision passes a line's `push` over and shows the line as it was before.*

*Revised 26 December 2026, a third time: a drawn shape whose leaves were pushed or pulled is saved as its corners and those leaves alone (§2.9, `push`, "Leaves pushed"). It was saved as all its leaves, about fifteen times as long, and its corners were lost. §1.2 now says what the leaves are for in a drawing, which it had left out. It is optional, a reader from before shows the shape as it was before the push, and a file without it means what it did.*

*Revised 26 December 2026, again: a line may be drawn with a gradient (§2.12, `strokeGradient`), and a scene's still and a morph's keys may have one (§2.10). It is optional, the line's colour stands for it in a reader that does not know it, and a file without it means what it did.*

*Revised 26 December 2026: blurs and shadows (§2.13). A shape may say how far it is blurred, what shadows it has behind it and inside its edge, and what cuts them, and several shapes may have them as one. A scene's still and a morph's keys may too (§2.10). All are optional, and a file without them means what it did.*

*Revised 25 December 2026, a fifteenth time: a drawn shape is saved by its corners alone (§2.9, "Structure alone"). Its leaves said the same thing again, and in a complicated drawing they were three quarters of the file or more. A header of 0 says there are none, and a reader that goes by leaves works them out. A reader from before refuses such a file. A file that has both means what it did.*

*Revised 25 December 2026, a fourteenth time: a line's own dashes. `dash` may be a list of lengths, with `dashoffset` (§2.9), and a scene's still or morph may have `dash` and `dashOffset`, with a list for each key where the keys' lines differ (§2.10). All are optional, and a file without them means what it did.*

*Revised 25 December 2026, a thirteenth time: lines as they are drawn. A shape's structure may give its line's width, ends, corners and strength (§2.9), and a scene's still or morph its ends and corners, with a line for each key where they differ (§2.10). All are optional, and a file without them means what it did.*

*Revised 25 December 2026, a twelfth time: a morph may be marked as a piece of the drawing its parent leads (§2.10, `piece`), and a morph's key may be shut to a point ("Drawings of several pieces"). The version is unchanged, and a file without them means what it did.*

*Revised 25 December 2026, an eleventh time: scenes gain version 3 (§2.10, "Holes that morph"). A morph's keys may each have holes, which go from one key's to the next's, or open from a point and shut to one. The drawing tool writes it only for a scene that has them, and a file of version 1 or 2 means what it did.*

*Revised 25 December 2026, a tenth time: the drawing tool's own morph of shapes that keep their corners now matches the corners first, and was run again on the same 120 pairs (§5.1, "Two drawings blended, measured"). It was called worse than flubber's and is now called better. The format is unchanged.*

*Revised 25 December 2026, a ninth time: blending two drawings, run against SVG for the first time, on 120 pairs of real icons (§5.1, "Two drawings blended, measured"). The browser alone blended none of them. Lined up first, the leaves did better than GSAP's MorphSVG and as well as flubber. Not lined up they are no good, which §5.1 did not say and now does. The format is unchanged.*

*Revised 25 December 2026, an eighth time: what a reader does when a file has miscounted its own values (§2.1, "When the count is wrong"). Rows that agree with each other are believed over the header, and rows that do not are refused. The readers used to refuse some of these files and drop values from the others. A file whose count is right means what it did.*

*Revised 25 December 2026, a seventh time: language models asked for the first time to write shapes from nothing as TVF (§1.2, §6, "What a model writes from nothing"). The largest of three got all 48 right. The two smaller ones could not always count their own points, and a file whose rows are not as long as its header says is refused or cut short. SVG took about a third of the writing or less and made the better drawing. The format is unchanged.*

*Revised 25 December 2026, a sixth time: the drawing tool writes the `ends` tag as well as reading it, so a line may carry its structure and the tag together (§2.11, "Writing one"). A file written before means what it did.*

*Revised 25 December 2026, a fifth time: the format gains one tag, `#meta ends:`, which says what lies past the ends of a row (§2.11): the row's other end, as ever, or its mirror image, with the leaves evenly placed (`mirror`) or gathered towards the ends (`chord`). Recordings, photographs and open curves had each asked for it (§7). A file without the tag means what it always did.*

*Revised 25 December 2026, a fourth time: what TVF gains on smooth curves (§1.3, §7, "Measured on smooth curves"). "+40 to +60 dB over Lanczos" was said of all smooth content. As the format places its leaves it is so only where a curve's end meets its start, and there by 26 to 38 dB on two levels and 65 to 77 on three. An open curve needs its leaves placed by the chord projection (§3), which the format has no tag for. The format is unchanged.*

*Revised 25 December 2026, a third time: the claims about recorded sound, run on 24 recordings (§7, "Measured on instruments, voices and struck sounds"). 67 to 76 dB at the recommended setting was not met and is withdrawn, and so are the tie with FLAC and being smaller than 16-bit samples. Recorded sound comes back exactly with a leaf on every sample, and that is now the setting §7 gives. And §1.2 no longer lists training AI and having AI write TVF among the things TVF is good at: they are open. The format is unchanged.*

*Revised 25 December 2026, again: whether a shape is easier for a language model to reason about as leaves than as SVG, asked of models for the first time (§6, "What a model makes of it"). It is not. The format is unchanged.*

This is the tight specification. It supersedes the v22.x working document,
which accreted iteration logs, extrapolations later withdrawn, and
interpretive material across dozens of dated revisions. What remains here is
what is settled: the format, its identity as a Bridge instance, its honest
operating envelope, and its validated status. Retired claims are listed once
at the end so the record is clear.

---

## 1. What TVF is

**TVF is the export format for the TNS cascade pipeline.** A signal goes
through the cascade — forward transform to leaf coefficients, band extraction,
arctan quantization — and the result is a text file. The format does one job:
store the cascade's output as text, in a form that AI models, Unix tools, and
downstream consumers read directly.

A TVF file:

```
TVF 64 2 1
#meta cascade:N=64,L=2,arctan=8
#meta type:audio
#meta sample-rate:48000
-1 0.98882253 0.95928844 0.87847840 ... 0.98882253
-8 0.0063088104 -0.0022552745 ... 0.0063088104
```

Line 1 is the header. `#meta` lines are metadata. Each remaining line is one
signal row: a signed band byte (the IEEE 754 exponent of the row's
coefficients) followed by space-separated coefficient values. Because it is
text, AI models can read, generate, and grep it directly.

**Breadth and depth.** TVF was built for **breadth**: one sweep's leaves, held
discretely and presented back continuously by the kernel. Packing leaves
tighter is more breadth, not depth. TVF also holds **depth**, the levels:
every octave of a reader's reading held by a whole sweep of its own, the same
sweep again with its own home, corner and far wall. It does so with no new
syntax: one ordinary document per sweep, addressed by a `#meta` tag and
concatenated (§2.8). Where this document says "depth d" or
"multi-depth" of a leaf count (§1.1, §1.3, §2.7, §9 and the appendix),
it means doublings of breadth, not depth. In §5.6, "depth" is the distance
from the viewer.

### 1.1 TVF is the file-format instance of the Tangent Bridge Theorem

This is the load-bearing fact and the reason the format has the properties it
has. The Bridge Theorem proves that the discrete and the continuous are two
expressions of one projection — a semicircle's chord and arc. A TVF file is
the **discrete** expression: the leaf coefficients, in text. The kernel
decoder is the **continuous** expression: the same projection re-read at any
target resolution. They are one projection written two ways, not two formats
joined by a transformation.

The forward map Φ_d (sample at 2^{d+1} leaf positions; d counts doublings of
breadth, §1) and reverse map Ψ_d
(kernel reconstruction via K_N) compose to the theorem's five properties, and
the format inherits them by construction:

- **R1 — round-trip exact at leaves.** Verified to machine precision across
  10 doublings of N.
- **R2 — exact on pathological content.** Holds across 10^{10} constants and
  oscillatory signals, machine precision.
- **R3 — bounded between leaves,** with C·log(N)·ω_F(π/N) decay. Holds as an
  upper bound; empirically loose by 50–150×, the true constant being
  class-dependent.
- **R4 — uniform convergence** at the rates the theorem predicts (exponential
  for analytic content, √2-per-doubling for Hölder-½).
- **R5 — inside-bounded,** no global parameter beyond depth. Leakage ratio
  10^{-14} for 10^6 off-leaf perturbation.

Any implementation that violates R1–R5 has a bug, not a tradeoff. The
properties are theorems, not engineering choices — and the grade has risen
since this section was written: **R1 and R2 are integer-polynomial
identities** (Tangent Bridge, algebraic form: the kernel's interpolation and
partition-of-unity lemmas hold in ℤ[τ], no trigonometry, no square root, no
epsilon). A decoder can therefore be checked against an *exact-rational*
reference, not just a 10⁻¹⁵ float assertion (§8). R3's statement also has an
algebraic form carrying no π and no logarithm — error ≤ C·(d+1)·ω_F(δ_d),
depth and the halved unit slope replacing log N and the angular mesh — with
the constant now bounded two-sidedly from the pair algebra alone
(Λ ≥ (√2−1)d/2, Λ ≤ C(d+1)); the loose empirical constant reported above is
consistent with, and now bracketed by, those bounds.

**Photographs prove the scope operationally.** The theorem's classical
presentation is on S¹, which superficially suggests circular content.
Photographs are not circular — the leftmost and rightmost pixels of a row have
no a-priori relationship. Yet TVF round-trips photograph rows exactly at the W
pixel positions (every 8-bit value back unchanged on 24 real photographs, at
N = 16…256 and at the whole row of 512 or 768; §7). With a leaf on every pixel
this is R1 and nothing more: the leaves are the pixels, and any kernel that is 1
at its own leaf and 0 at the others, Lanczos included, does the same. The
chord/arc identity is not a property of circles; it is a property of bounded
observation. Whatever the source — circle, photograph, signal, manifold — the
projection has the identity, and TVF stores its discrete expression. The
format's applicability to non-circular content is not a generalization beyond
the theorem; it is the theorem's scope made operational.

### 1.2 What TVF is for

**TVF is interchange, not delivery.** It does not compete with PNG, JPEG, MP3,
or FLAC for end-user consumption; those are delivery codecs with decades of
perceptual and hardware tuning. TVF sits one tier above:

```
Source → Cascade encode → TVF (text storage) → Delivery format (PNG/MP3/PCM…)
```

One architectural distinction is worth naming. Conventional formats decode to
a fixed sample grid, and presenting at any other resolution needs a separate
interpolation pass (bicubic, Lanczos, sample-rate conversion). TVF combines
the two: kernel evaluation at the target positions *is* the rendering, with no
intermediate grid. For consumers rendering at variable resolutions — HiDPI,
zoomable UIs, tiled streaming, multi-size thumbnails from one source — this
removes a pipeline phase. (Per-pixel kernel cost is higher than
blit-and-interpolate; the saving is structural, not arithmetic. See §5.)

Three uses TVF is good at, the third the most (§1.4):

1. **Intermediate archival.** The cascade representation is the canonical
   source of truth; PNG/JPEG/PCM renders are derived on demand at the target
   resolution.
2. **Equation replacement over clamped ranges — the atlas.** Where a
   phenomenon would classically get one global equation, it gets an atlas of
   TVF strings instead: one document per clamped window (`#meta range` names
   the window), each exact at its atoms and paying only for the window it
   holds, composed by concatenation (§2.5 — `cat` is the atlas constructor),
   with overlap consistency checked at shared atoms (points-as-oracle). The
   piecewise move is classical (splines; Chebfun's splitting); what the
   string adds is being a *document* — self-contained, legible, diff-able,
   theorem-backed — rather than a component inside a numerical environment.
   The representation-equivalence paper (§11, §11.5) carries the measurement
   (the global tax) and the argument; this format is its artifact.
3. **Drawings that are pushed and pulled.** A shape's leaves are places on its
   outline, evenly along it, and each can be moved by itself. So a shape can be
   worked like clay, anywhere along it, where an outline held as corners and
   curves can be moved only where its maker put a point. All its leaves are heavy
   as a file, so a drawn shape is saved as its corners and only the leaves that
   were moved (§2.9, "Leaves pushed").

Two that are open:

4. **AI training data.** Coefficients would appear in corpora as text, without the
   artifacts JPEG and MP3 leave, and one coefficient format spans audio, images,
   and sensor data. No model has been trained on it, so whether that helps is not
   known.
5. **AI generation.** A model can write a TVF file token by token, and the consumer
   reconstructs by applying the kernel. A model with no training in TVF, asked to
   widen a shape, got its leaves right 23 times in 24 (§6). But an SVG path is text
   that models write too, and that it got right 24 times in 24. Asked to write 48
   shapes from words alone, the largest of three models got all 48 right as TVF and
   the two smaller ones 77% and 85%, against 92% and 100% as SVG, which also took
   about a third of the writing or less and made the better drawing (§6). No model has been asked for a picture or
   a sound as TVF. Earlier versions called it the one media format a model can write
   natively. That was wrong and is withdrawn.

**Why text.** AI pipelines move in token space; a format that lives there
natively has access properties binary formats reach only through tool-mediated
decoding. Text is larger than binary — this is a structural claim about
access, not an efficiency claim. It also makes TVF inspectable with standard
tools (`head`, `awk '{print $1}'` for the band column, `grep` for a scale).

### 1.3 Honest limits

The operating envelope is content-dependent. This is scope, not apology.

- **Smooth content (analytic, C^∞):** the native domain, on one condition: the
  curve's end meets its start, as an outline's does, or its leaves are placed by the
  chord projection (§3). Then +22 to +53 dB over Lanczos at equal coefficient count
  on two levels, and +65 to +88 on three, with archival fidelity (90+ dB) reached.
  Without it, an open curve is held to 15 to 43 dB, as far as 44 dB behind Lanczos.
  Measured in §7.
- **Kinks and cusps (Lipschitz, Hölder):** level with Lanczos, on the same condition.
- **Real photographs:** as good as ordinary resampling, and large as a file.
  Level with Lanczos at the same number of coefficients (ahead by about 0.1 dB,
  too little to see). Exact, it is 1.65 to 2.15× PNG's size as gzipped text. At half
  as many leaves as pixels it looks like JPEG at quality 65 to 80 and is still
  about the PNG's size (0.94 to 1.38×). Measured in §7.
- **Recorded sound:** exact with a leaf on every sample, and large as a file: as
  gzipped text 2.4× FLAC. With half as many leaves it is as good as ordinary
  resampling, if each frame is held with its mirror image. Measured in §7.
- **Drawings:** longer than an SVG that leaves its words to a font, and read by few
  programs. Measured in §1.4.
- **Discontinuities (BV, hard edges, transients):** bounded error per R3, but
  ω_F does not decay and the bound is the Gibbs floor. Multi-depth reduces
  overshoot to ~1% but does not remove it. For pixel-exact text or sharp
  transients, use PNG or a codec.
- **Near-Nyquist / non-stationary (chirps, frequency sweeps):** catastrophic,
  −40 to −50 dB. Encoders must detect and fall back.
- **Noisy data:** robust to ~5% of peak *with* the recommended configuration
  (M = 2N samples, BOMA closure); without it the forward transform collapses
  at 0.1% noise. The fix is configuration, not regularization.

The right framing is "source-form representation of continuous-tone signals" —
upstream of any delivery codec, downstream of any raw measurement.

**Adjacent responsibilities TVF declines:** structured data with schemas →
JSON/YAML; bundling many files → ZIP/tar; lossy perceptual compression →
JPEG/MP3/AV1; multi-signal semantics beyond `cat` composition → application
convention, typically JSON describing relationships with signal data in
separate TVF files. TVF carries one signal per file as a flat coefficient list
with a few `#meta` tags; everything outside that is served by tools that
already work. Drawings are the exception: one file holds many shapes, their groups and
their words (§2.9 to §2.16), and a scene how they move (§2.10).

### 1.4 What sets it apart

**TVF is a format for shapes that are pushed, blended and moved.** It is not a replacement for SVG,
which every browser reads. One thing makes the difference: a file holds a drawing exactly, by its corners and
curves, and each outline is also leaves, places evenly along it, which can be moved anywhere and mixed by
arithmetic. What follows was measured where it says so.

**What it does that an SVG by itself does not**

- **It can be pushed and pulled anywhere.** An outline can be moved at any place, with no point to be put there first. The file
  keeps the drawn shape and only the leaves that were moved, so the corners elsewhere stay sharp, and the push can be taken
  off again later. A shape pushed in one place takes 806 bytes where it took 418 before; as all its leaves it would be
  6,070 (§2.9).
- **Any two outlines blend.** Of 120 pairs of icons the browser blended none and the leaves all, once lined up. Shown them side by side, a
  language model called the leaves better than GSAP's MorphSVG 80% of the time and found them level with flubber once that library's points were set closer (48%). Three outlines in equal
  parts come to one shape in whatever order they are mixed, which neither library's do (§5.1). The drawing tool's own morph,
  which matches corners, does better than either library, but that is owed to the matching and not to this format.
- **A drawing and how it moves are one text.** A scene has the shapes, their timing, a camera, stops and what a touch does, and
  a push may differ from key to key (§2.10). Lottie, the usual format for this, does much of it too.
- **Words look the same everywhere and can be typed again.** A file has the shapes of the letters, each said once, and what was typed
  (§2.15, §2.16). Words in an SVG are text, which needs the font, or outlines, which by themselves
  no longer say what was typed.
- **Smooth outlines and textures that repeat are short and accurate.** A row's end runs on into its start, as they do. On smooth closed curves
  it is well ahead of Lanczos at the same number of leaves (§7), though Fourier's series does as well there. A texture is about 2,100
  characters, and about 27,000 in the SVG that the drawing tool saves, which has it as a picture (27 December 2026).

**What does not set it apart**

- **Length.** Its files are longer than an SVG that leaves its words to a font (below). Five of lottie-web's own demos, made into scenes on 29 October 2026, came out 1.5 to 2.3 times as long, both compressed.
  In two of them a mask or the gradients were not carried over.
- **Language models.** Answering straight off they did better from an SVG path. Given room to work, the middle one was right from either
  and the smallest still did better from the path. They wrote better drawings as SVG, in about a third of the writing or less (§6).
- **Photographs and sound.** PNG, JPEG and FLAC do these better (§7).
- **Who reads it.** The drawing tool, its player and gallery, and the 3d and games pages by the same author. No other program is known to (§9).

**How long its files are.** 389 SVG files from public repositories were opened in the drawing tool and saved, on 31 December 2026. 382 of them opened,
and 376 were also saved as SVG in the time allowed. Medians, with half of the files between the two numbers in brackets:

| A `.tvf` against | With words, 330 files | Without, 46 files |
|---|---|---|
| The original SVG | 1.65 times (1.22 to 3.88) | 0.49 (0.26 to 1.50) |
| The same, both compressed | 3.11 (1.81 to 5.20) | 0.50 (0.34 to 1.07) |
| The SVG that the drawing tool saves | 0.35 (0.22 to 0.54) | 0.80 (0.61 to 1.01) |
| The same, both compressed | 0.35 (0.23 to 0.55) | 0.78 (0.64 to 0.88) |

So it is the longer where the SVG leaves its words to a font, and the shorter where both have the letters' shapes. The drawing tool's
SVG writes every letter out where it stands, and an SVG could say each once too. The originals are of many programs, and some are longer
than they need be.

**Not compared.** The working files of drawing programs, such as Illustrator's, some of which keep a distortion so that it can be taken off again. What
is said here is said against SVG, Lottie and two libraries, and not of everything there is.

---

## 2. The format specification

### 2.1 Structure

Plain text, UTF-8. Three sections: header, zero or more `#meta` lines, signal
rows.

**Header** (exactly one line):

```
TVF [width] [height] [channels]
```

- `TVF` — the three-character identifier.
- `width` — coefficients per row (positive integer, equals N leaves per level). 0 is
  for a drawn shape saved by its corners alone, which has no rows (§2.9).
- `height` — number of signal rows (meaning depends on role, below).
- `channels` — per-row channel count (1 mono/grayscale, 3 RGB).

`height` by role: for a single signal with L-level cascade, `height = L` (one
row per level); for a multi-row signal at single-level encoding (image rows,
frames), `height = R`; for multi-row with per-row cascade,
`height = R × L`, ordered (level 0 row 0, …, level L−1 row 0, level 0 row 1,
…). The `cascade` meta tag tells the decoder how to group rows into stacks.
For depth, `height = 1`: each sweep is its own document, and the documents are
concatenated (§2.8).

**Meta tags** (between header and first row):

```
#meta [key]:[value]
```

**Signal rows** (one line per row):

```
[signed_rung] [coefficient_0] [coefficient_1] ... [coefficient_N-1]
```

- `signed_rung` — integer in [−128, 127], the row's cascade band = the IEEE
  754 exponent of the dominant coefficient magnitude.
- `coefficient_i` — signed decimal, 8 significant digits, in canonical leaf
  order (§2.4).

Multi-channel: `channels` lines per row in canonical channel order (RGB: red
row 0, green row 0, blue row 0, red row 1, …).

**When the count is wrong.** A writer gives every row exactly `width` coefficients. A
file written by hand or by a language model may not (§6), and a reader then goes by the
rows:

- Rows that all have the same number of coefficients are believed over the header, and
  that number is N. For a curve the rows compared are its x and its y.
- Rows that differ are refused, with the length of each. Nothing says which coefficient
  is missing, and past the gap every x would be paired with the wrong y.
- A row with no other to agree with has only the header, and is refused if the two
  differ.
- A header of 0 says there are no rows (§2.9). Rows under one are refused.
- Before it believes the rows over the header, a reader checks that each starts with a
  band. Rows written without one would otherwise lose their first coefficient in its
  place, and agree.

### 2.2 The band byte

The band byte separates scale from structure. Every coefficient on a row sits
in one magnitude band; the band byte records it as a signed integer (the IEEE
754 exponent), and the remaining values are positions within the band, in
[−1, 1) after normalization. This makes scale one byte per row and structure
the coefficient sequence — the band column is queryable directly
(`awk '{print $1}'`), serves as a content fingerprint, and aligns the file's
bit structure with IEEE 754's exponent field exactly (the band byte is that
exponent at the row level instead of the value level).

### 2.3 Multi-level cascade rows

Under cascade extension (§4.3), the coefficient rows of one signal are its
cascade levels, and reconstruction is the sum of all levels' kernel decodes:

$$\text{value}(\theta) = \sum_{\ell=0}^{L-1} \text{decode}_\ell(\theta)$$

Same kernel and leaf positions each level, band bytes typically decreasing
(each residual is smaller than the last). Cascade levels are **precision**:
residuals of one breadth, over the same leaves. They are not depth. Depth's
levels (§2.8) are nested sweeps, each over its own octave. The `cascade:N=…,L=…,arctan=…` tag
signals that cascade reconstruction is required; a decoder ignoring it still
produces a valid level-0 reconstruction at the level-0 floor.

### 2.4 Canonical coefficient ordering

For breadth d (d doublings; §1) with 2^{d+1} leaf positions θ_k = kπ/2^{d+1}, k odd, coefficients
are stored by increasing k — left to right along the arc, the leaf positions
of Tangent Bridge §2.2. For 2D: row by row, top to bottom. For 3D: outer
dimension first (frames, then rows, then columns).

This is the only ordering — no progressive, importance-sorted, or plugin
orderings. The first part of a file is therefore a piece of the signal, not a
preview of it: half a row's coefficients are its left half, and an image's first
rows are its top. A lower resolution is worked out from the whole row, in one of
two ways:

- **Re-read the row at N/2 leaves** (§5.1, coarsen). Exact for whatever N/2
  leaves can hold. Finer detail has to be taken off first, or it comes back as
  false detail.
- **Take the mean of each neighbouring pair.** No kernel is needed, because the
  point midway between the two leaves is itself a leaf of the N/2 row. Close,
  not exact: it softens the finest detail the N/2 row can hold.

What a reader can have early is less precision, not less resolution: a cascade's
level 0, read alone, is the whole signal at that level's floor (§2.3).

### 2.5 Concatenability

A `.tvf` file MAY hold multiple TVF documents in sequence; each begins with its
own `TVF W H C` header, and boundaries are identified by the header line (no
delimiter). Parsers iterate documents to end-of-file. Files therefore compose
by shell concatenation — `cat a.tvf b.tvf > c.tvf` is valid and associative;
`awk '/^TVF /{n++; out="block-" n ".tvf"} {print > out}'` splits. This is a
syntactic packaging convenience only; it says nothing about whether signals
should travel together. A single-document parser reads the first document and
stops (forward-compatible); supporting concatenation is one outer loop around
the single-document parse.

A document of copies (§2.16) needs the originals that stand above it in its file. Files with copies may be joined
as any others; one that is to be cut up is written out whole first.

### 2.6 Standard meta tags

`cascade:N=…,L=…,arctan=…` (reconstruction parameters), `range`, `type`,
`sample-rate`, `source`, `tags`, `ends` (what lies past a row's ends, §2.11). Validated by encoder/decoder roundtrip.
Application-specific conventions (medical, geospatial) are not yet
standardized.

`source` may stand on a file's first document alone, and is then the source of those after
it too, up to one that says another. A file that is split keeps it only on the first.

### 2.7 What the format does not include

No binary mode (compression is a transport concern — gzip/zstd the text). No
progressive-ordering modes. No nested *syntax* or schema, and one kind of reference, a copy of a shape in the same file (§2.16): depth
is nested, but the nesting lives in `#meta address` tags on flat documents
(§2.8), not in the grammar; a drawn shape's corners and holes, and the gradients
of its fill and its line, live in `#meta` tags (§2.9, §2.12, §2.13), and so does what
shapes go together (§2.14) and what letters were typed as (§2.15). No native "resolution" field — the breadth d (the
leaf count's doublings) is the only resolution parameter.

### 2.8 Depth

TVF holds depth with no new syntax. A **depth file** is ordinary TVF documents,
one per sweep, concatenated (§2.5).

```
TVF 16 1 1
#meta type:depth
#meta address:@
#meta leaves:corner,halve,step
#meta reader:x0=…,y0=…,tx=…,ty=…,cx=…,cy=…,Rm=…
-3 c_0 c_1 … c_15
TVF 16 1 1
#meta type:depth
#meta address:@-1
-6 c_0 … c_15
TVF 16 1 1
#meta type:depth
#meta address:@-1.2
-9 c_0 … c_15
…
```

**Each document is one sweep:**
- W leaf values (16 in the reference), generated from the corner by halving and
  the tangent step, with no trigonometry;
- presented by the theorem's kernel mirrored about home.

**The address** places the sweep among the levels:
- `@` is the reader's own sweep.
- `@k` is the sweep entered over octave k of the reading, the doublings
  2^(k−1) to 2^k.
- `@k.j` is octave j of that sweep's own reading, and so on.

Every octave holds the same sweep again, with its own home at its low wall,
its corner at its middle and its far wall at its high wall. Only the root
carries `#meta reader:`, the standpoint and frame, so that the reading can be
presented back in the coordinates of what was read.

**What a sweep holds** is what the levels above left, presented inside its own
octave only. The reading at an address is the root's presentation, plus the
presentation of each entered octave along the address's path. Which octaves
are entered is the writer's choice. The geometry does not depend on it; the
file's size does.

**Reading a depth file.**
1. Read each document's `#meta address`.
2. Present a reading by walking its address down through the entered octaves
   and summing their presentations.
3. Stop where an octave was not entered.

A reader of curves (two channels) skips these documents; a depth reader skips
anything not `type:depth`.

**What it holds in the reference.** In the reference (the drawing tool's depth
engine), a depth file holds a shape read from a standpoint on its outline:
- what is held is the shape's departure from the reader's unit circle, address
  by address, p(s) = h met ÷ 2s/(1+s²);
- octaves are entered over 2⁻⁶…2⁶ to level 3; since 7 October the file the
  drawing tool saves enters an octave only where it has something to hold, at
  τ = 10⁻⁶ of the departure, with each row flat at its children's walls
  (below, "The walls").

**Measured** (5 October 2026, in the drawing tool's editor; 24 library shapes; the
separate record once cited here, `wander/tvf-depth-test.md`, is in neither repository):
- **The round trip** through text changes the reading by at most 2.3×10⁻⁷ of
  the departure (8 significant digits).
- **Depth against breadth alone, at the same number of values:**
  - depth, 518 sweeps of 16 values (8,288 values in all), misses by 7×10⁻⁸
    to 6×10⁻⁶ of the departure at level 3;
  - breadth alone, one sweep of 8,192 leaves, misses by 3×10⁻⁶ to 5×10⁻³;
  - depth is better on 24 of 24 shapes, by 18× to about 5×10⁴.

  Packing leaves into one sweep spends them evenly over the reader's turn.
  Entering octaves puts a whole sweep wherever the reading is.

  *Re-scored 7 October over the whole range* (the walls, below), the depth
  file written with flat walls (317 to 1,398 sweeps) against one sweep of the
  power of two at or below its count:
  - depth is still better on 24 of 24 library shapes, by 4× to 4,900×;
  - breadth's worst miss sits at an end of the range on every shape, mostly
    right beside the reader. There the outline's finest detail fills whole
    octaves of the reading, and one sweep's even turn cannot zoom.

  It is not a law for every shape. On a shape given by a smooth formula
  (the gallery's *Depth* page: a unit circle with gaussian bumps), one sweep
  of 2,048 to 4,096 leaves holds a bump out in the turn to 10⁻¹⁰ or so. It
  converges spectrally, while a depth file stops at the τ it was written to
  (10⁻⁶), so breadth wins there by about 2×10⁴. A grain of detail 2° from the
  reader turns it round: depth 6.8×10⁻⁷, one sweep 2.7%. Depth beats breadth
  where the detail is near the reader, which is where an outline read from
  points keeps its finest detail.
- **Size:** entering every octave whatever the shape gives 518 sweeps, about
  140 kB of text per shape.
- **Entering only where needed** (built 6 Oct, `draw.html?lab=dwn`):
  - **The rule:** an octave is entered only if the residual it would hold,
    read at its own leaves, exceeds τ of the departure. That residual is the
    very row the sweep would store, so a skipped octave is a row of
    near-zeros the file need not carry.
  - **Children** are considered only under an entered octave, since the
    reading cannot pass a missing sweep.
  - **Which octaves to enter** is the writer's choice (above), so a reader
    needs no change.
  - **Scoring:** over the same 24 shapes, at every address where the full
    file reaches level 3 (cell midpoints, off the walls).

  | τ | sweeps (median, range) | text (median) | worst miss |
  |---|---|---|---|
  | every octave | 518 | 137 kB | 7.9×10⁻⁸ … 6.2×10⁻⁶ |
  | 10⁻³ | 14 (9 … 30) | 4 kB | 9.4×10⁻⁴ |
  | 10⁻⁴ | 31 (24 … 58) | 8 kB | 9.9×10⁻⁵ |
  | 10⁻⁵ | 59 (43 … 111) | 16 kB | 1.0×10⁻⁵ |
  | 10⁻⁶ | 127 (79 … 244) | 33 kB | 6.2×10⁻⁶ |

  - **The miss tracks τ.** It is held to τ at the leaves the test reads,
    and overshoots between them by half a per cent at most (1.005 τ, the
    trapezoid at 10⁻⁵).
  - **At τ = 10⁻⁶:** where the full file itself misses by more than 10⁻⁶
    (egg, pill, Reuleaux, teardrop, knife), the economical file misses by
    the same amount, to the digit, from a quarter to a half of the sweeps.
  - **The cost of depth is set by the shape, not the range:** the circle
    needs 129 sweeps and the egg 244, where the full writer gives every
    shape 518.
  - **Corrected the same day:** these misses, like the 5 October ones, were
    scored only where the reading reaches level 3. Over the whole range,
    both files miss by up to 15% in bands at the walls (next).

**The walls** (7 Oct, `draw.html?lab=wls`). Scored over the whole range from
home to the far wall (2,000 points, none exactly on a wall), the full file
reaches level 3 on only 76% of it. Elsewhere it stops at level 1 or 2 and
misses by up to 15% of the departure (on the egg; 0.3% to 15% over the
library). There are two causes.

1. **A sweep is flat at its walls.** Its presentation is the theorem's kernel
   mirrored about home, with period π, so it is even about both of its walls:
   its slope there is zero (measured: 3×10⁻³ at the walls against about 7
   inside). What a level hands down generally slopes across a wall, so no sweep
   holds it near one. The miss there is the slope times the leaf spacing. Every
   child's walls are walls again one level down, so this happens at every wall
   at every level, and children entered toward a wall only halve the band, one
   per child: closing it that way took about 4,000 sweeps on the closed-form
   example.
2. **Children −2…3 reach ρ from ⅛ to 8 only.** Detail beyond that, such as a
   narrow bump near a wall, gets no level 2 at all.

**The fix is the writer's, and the format is unchanged.** A sweep is still a row
of W values that any reader presents the same way, but the writer chooses
them: the residual at the leaves, plus the least change that makes what the
sweep leaves behind flat at its children's walls (its slope matched, in log ρ).
A flat residual is what a mirrored sweep holds, so the next level holds it,
walls included. Only walls inside the sweep's leaf span are matched: beyond its
first and last leaf a sweep has no slope to give, and asking for it there blew
the rows up (8%). Children are then considered out to −12…13 and entered only
where needed (τ = 10⁻⁶).

Over the 24 library shapes, scored over the whole range:

| writer | sweeps (median, range) | reaches level 3 | misses > 10⁻⁵ | worst miss | inner walls (median) |
|---|---|---|---|---|---|
| every octave | 518 | 76% | 9.1% | 1.5×10⁻¹ | 1.0×10⁻³ |
| where needed, τ = 10⁻⁶ | 127 (79 … 244) | 2–35% | 9.1% | 1.5×10⁻¹ | 1.0×10⁻³ |
| flat walls, children ±4 | 218 (142 … 386) | 9–44% | 1.1% | 1.6×10⁻¹ | 1.4×10⁻⁴ |
| flat walls, children ±12 | 787 (317 … 1,398) | 10–45% | 0 | 9.9×10⁻⁶ | 1.4×10⁻⁴ |

- **Holding the whole range costs more than the full file:** a median of 787
  sweeps against 518, about 210 kB. It is the first writer that holds every
  point. Without flat walls the same children cost 4,037 sweeps on the
  example, so the flat rows are what make it affordable.
- **"Reaches level 3" stops meaning "held".** With flat walls a reading held
  at level 2 is already within τ there, so the writer stops, and the share
  reaching level 3 falls while the miss falls with it.
- **On the closed-form example:** 262 sweeps, 4.1×10⁻⁶ over the whole range,
  against the full writer's 518 sweeps and 1.5%. The inspector now writes its
  example this way.
- **The walls themselves still stop short.** At exactly s = 2^k the address
  runs to the end of its octave and goes no deeper, so a reading there is
  held only to level 1. Flat rows make that 7× closer (median 1.4×10⁻⁴
  against 1.0×10⁻³ at the inner walls), but they do not close it.

**What the levels found.** *(First written on 7 October as "what the recursion
found". On 8 October recursion was considered and rejected for level of detail
("Serial, Parallel and Nowhere", §3.3, in the wander repository): the levels
exist whole, each the same sweep, and the level a thing shows is set by its
size; nothing recurses. The findings below stand; the words are now the
levels'.)* The corner showed that one sweep can read a
shape's breadth: where the corner falls among the reader's arrivals gives back
how far the shape is stretched. Past the corner, when a reading needs more than
one sweep, the answer is the levels. That is a different thing from breadth.
Packing more leaves into one sweep is breadth. Depth is the same sweep again,
entered over one octave of the reading, with its own home, corner and far wall,
and so on down.

1. **Every level is the same sweep.** Seen from its parent, a child sweep lies
   in each half of its octave in the same proportions: fully clear at its home,
   half as clear at its corner, fully clear again at its wall. Every child lies
   the same way at every level (the drawing tool's nested-fisheye lab).
2. **A level holds only what the levels above left.** The root holds the
   shape's departure from the reader's unit circle. Each entered octave holds
   the residual inside that octave only. Nothing is stored twice, and the
   format needed no new syntax.
3. **Depth beats breadth where the detail is near the reader.** At an equal
   count of values, depth was better on 24 of 24 library shapes (above), and
   still is when scored over the whole range. On a smooth formula with its
   detail out in the turn, one sweep wins (above). The same holds for a reader learning a shape at a
   distance from its encounters (the drawing tool's lab `sit`, five
   pathological shapes, 1,024 values either way). The nested reader's error
   stays flat at 0.5–0.8% (median 0.73–0.76%) from 4 to 128 steps away. A
   single sweep's error grows from 0.31% to 7.35% (medians), 23-fold. This was
   first recorded from an earlier Python run and re-measured here on 7 October;
   the two agree. Near the reader the single sweep is the finer one, up to
   about 8 steps. Past 128 steps its error falls again (2.4% at 256), but only
   because the whole shape then fits between two of its leaves, and the error
   depends on where a leaf happens to fall.
4. **The cost follows the shape, not the range.** Entering an octave only
   where it has something to hold, with every row flat at its children's walls,
   keeps every library shape within 10⁻⁵ of its departure over the whole range,
   with 317 to 1,398 sweeps. The egg needs 1,398. The levels are entered where
   the detail is, and where the walls are. The library circle's 810 hold the
   reader's standpoint, not the circle (9 October): it stands on a ripple of the
   256-leaf outline, 9×10⁻⁵ of the radius high, whose slope turns its facing
   0.43° off square, so its departure near home is p − 1 ≈ 0.0074/s. Squared to
   the radius it falls tenfold, and a circle read square needs the first level
   only.
5. **For complex shapes, the levels count hiding, not intricacy.** A child
   reader can stand where its parent saw furthest. The levels then needed count
   how many times the way in turns out of sight, not how intricate the outline
   is. Measured in the drawing tool's labs and again in the gallery's
   *Where you stand* page: curls of 290° and 310° are seen 83% and 63% from
   outside, and whole once a reader stands inside; spirals past a full turn
   are seen at best 92%, 73% and 66% from one standpoint, outside or in; a
   chain of readers works its way out to the mouth and no further, and the
   deepest library spiral needs six levels.

In short: a bounded reader holds a complex shape not by looking harder but by
looking again, as the same sweep, wherever the last look left something
unexplained, and only there. Two things stay open: the walls between octaves
(below), and a derivation of why amplification adds across levels rather than
multiplying (next).

**Relation to composition.** A depth file is the depth case of the Bridge's
composition: bridges driving bridges (Tangent Bridge, algebraic form §12.5).
Composition's amplification adds across levels rather than multiplying. The
measured agreement above is consistent with that; it has not been derived
for the depth case.

**Open:**
- entering octaves only where needed. Built (above). The drawing tool's saved
  files use it at τ = 10⁻⁶ with flat walls (7 Oct): the circle saves in 810
  sweeps (219 kB), the egg in 1,398 (378 kB), read back through text to
  2.0×10⁻⁷. What is left is choosing τ for other uses, and whether a writer
  should also enter between an octave's leaves when the residual peaks there;
- a depth reader in the reference decoder. One now runs outside the drawing
  tool: the gallery's inspector (`gallery/inspect.html`) reads a depth file,
  pasted or built from its example, and puts it back on the shape level by
  level. Its engine is the drawing tool's, copied unchanged and kept matched
  by the smoke test. On the closed-form example, a unit circle with two
  bumps, it misses the shape by 4.8×10⁻⁶ of the departure at level 3, scored
  only where the reading reaches level 3. It reads its 518 sweeps back
  through text to 1.1×10⁻⁶;
- the walls themselves. The bands beside them are closed (above, "The
  walls"); the points s = 2^k are not. A reading there runs to the end of its
  octave (ρ = ∞) and goes no deeper, so it is held only to level 1: 1.4×10⁻⁴
  of the departure at the median inner wall with flat rows. Closing it is a
  reading rule, not a writer's choice. For example, a reading that lands on
  a wall could be read as the limit from inside its octave. That would change
  how every reader descends, so it is left open;
- depth rows for readers nested in readers (a chain of standpoints rather than
  octaves of one reading).

### 2.9 Structure: corners, edges and holes

A curve document's leaves hold a smooth closed curve. A shape that is drawn
rather than sculpted, with sharp corners, straight edges, chosen cubics and
holes, is not smooth: the kernel rounds a corner and rings beside it (the
Gibbs constant of §9). Such a shape is held by its **structure**, its corners
and edges as drawn, in `#meta` tags (§2.1). Structure is defined for curves
only, one shape per document.

**Structure alone.** A document with structure is `TVF 0 1 2`: its header says
there are no leaves, its tags give the shape, and no rows follow. This is a
square with one corner rounded, complete:

```
TVF 0 1 2
#meta exact:polygon
#meta corners:0 0 1 0 1 1 0 1
#meta radii:0 0 0.25 0
```

A reader that knows structure takes the shape from it. One that goes by leaves
works them out, as many as `leafcount` says and 256 without it:
- Its outline starts at the first corner, or at the middle of the edge into that
  corner where it is rounded, and the leaves are spaced evenly along it.
- An open line's leaves sit where a `chord` row's do (§2.11), out along the line
  and back over it.
- Holes are left out, as they are of any leaves.

The drawing tool's reader follows each curve or arc in 32 straight steps, so on a
quarter circle its leaves are within a three-thousandth of the radius. At a
corner they do what leaves do, and round it. A document whose header says 0 and
whose tags give no shape is refused.

**What goes without saying.** Each document stands alone (§2.5), so it says everything about its shape that a
reader would not take without being told, and since 25 December 2026 the drawing tool says no more than that. These may
be left out, and mean the same left out:

| Left out | What a reader takes |
|---|---|
| `type` | `curve`: a document with a header of 0 is nothing else |
| `closed` | closed, or open where `exact` says `line` |
| `leafcount` | 256 |
| `fillOpacity` | 1 |
| `width`, where there is a line | `2px` |
| `cap`, `join`, `strokeOpacity` | round, round, 1 |
| everything of a line | no line, on a filled shape (§2.12) |

- **What it saves.** 52 drawings of 6,826 shapes (flags, plots, maps) went from 4,729 KB to 3,785, a fifth less, and compressed
  from 985 to 941. The plainer the shapes the more: a flag of 126 shapes went from 40 KB to 21. What is left is
  the shapes: 82% of it is the numbers of their corners, curves and holes.
- **What it costs.** Readers from before took the same things without being told, and read the same shapes and colours from these files.
  A drawing tool from before marks the filled ones with a line of its own on the page, as it did any that said nothing of theirs.
  The tool also stopped writing which of how many a shape was (`subpath`), and a comment between
  documents. No reader went by either.

**Structure beside leaves.** Until 25 December 2026 a writer wrote the leaves as
well, as rows under the tags, for readers that knew no structure. Such a
document is held twice and still valid. The leaves are then the writer's smooth
rendering of the structure, and the leaves' check (below) says whether the two
still agree. A writer does this now only for a shape whose structure a reader
would refuse (fewer corners than the table asks for).
- **What leaving them out saves.** Three drawings of 239, 261 and 2,318 shapes
  went from 1,659, 1,459 and 13,678 KB to 231, 228 and 3,246. That is 3 to 4 times
  the SVG each was opened from, where it had been 12 to 25. An icon of two shapes
  went from 7.6 KB to 1.3. In the first, nearly half of what is left is the curves'
  control points, at the 10 digits they were then written with.
- **What it costs.** A reader from before the change refuses the file (a width
  under 2 was never allowed), and has to be brought up to date to open it.
- **What was wrong with them.** The drawing tool's leaves left out the shape's own
  curved edges, and ran between its corners as if it had none. On the first of
  those drawings 95 of the 239 shapes were off by more than 1% of its width, the
  worst by 7%. A reader that takes the structure never saw it. One that went by the
  leaves did.

**Leaves pushed.** Leaves are what a drawing tool pushes and pulls (§1.2). A drawn
shape that was worked so is its structure and the leaves that moved, each by how
far it was moved off its place. This is a square with one leaf in the middle of its
first edge pulled down, and the two beside it with it:

```
TVF 0 1 2
#meta exact:polygon
#meta corners:0 0 1 0 1 1 0 1
#meta leafcount:16
#meta push:1 0 -0.1 0 -0.2 0 -0.1
```

- **How it is written.** `push` holds runs, `, ` between them. A run is the number of its
  first leaf, from 0, then how far each leaf from that one on was moved, x and y by
  turns, and it goes round past the last leaf to the first. A leaf that was not moved may stand in a
  run as `0 0`. `leafcount` says how many leaves the numbers count.
- **An open line.** Its leaves go out along it and back (above), so leaf N − 1 − k lies on leaf k, and a push moves
  the two together. The drawing tool writes the way out alone, leaves 0 to N/2 − 1. Pushed, a line is still one line,
  with its ends, its dashes and its arrowheads.
- **A shape with holes.** `push` is its outline's. Each hole has leaves of its own, evenly along it from its first corner, and `holepush` says how those were moved, in the form of
  `push`, a vertical bar between holes. `holeleafcount` says how many each hole has where that is not `leafcount`. A reader that wants a hole's leaves reads the hole as a shape: its part
  of `holes`, `holesmooth`, `holecurves` and `holepush` as `corners`, `smooth`, `curves` and `push`.
- **What a reader makes of it.** The leaves are worked out from the structure as above,
  and each push is added to its leaf. A reader that draws leaves draws those. The drawing tool draws the
  structure itself wherever two leaves side by side were not moved, corners sharp and
  arcs round, and a smooth curve through the leaves where they were.
- **What it passes over.** A run that is not one (an even count of
  numbers, a first leaf that is no whole number, a word). A corner among
  leaves that were moved is as sharp as they make it.
- **What it saves.** 337 shapes, the largest of each of as many public icons and flags, were pushed in one place, about 1 leaf in 17
  moved. The median file is 418 bytes before the push and 806 after it. Saved as
  all its leaves, which is how it was done until this, it was 6,070. Compressed they are 239, 375 and 2,435. Saved and opened, each looks the
  same. Of the same icons 264 have an open line of some length. Pushed in one place, which on a line so short is about 2 leaves in 5, the
  median file is 332 bytes before, 1,330 after, and 4,590 as all its leaves; compressed 224, 494 and 1,404.
  And 92 have a shape with holes. With one hole pulled in one place the median file is 1,406 bytes before, 1,747 after, and 12,274 as all the leaves of its rings; compressed 635, 772 and
  4,884.
- **In a morph** the pushes can differ from key to key (§2.10, "Pushes that move over time").
- **What it costs.** A reader that knows structure and not this tag shows the shape as it was before the
  push. And a shape pushed all over is about as long as its leaves, as it was.
- **It can be taken off.** The structure is as it was drawn, so without the tag the
  document is the shape before it was pushed.

**Tags.** Coordinates are in the leaves' own frame and units, so a reader that
moves or scales the leaves moves the structure with the same map. Numbers are
written as finely as their outline's size asks (below). Lists use spaces, `, ` between
edges, and ` | ` between holes. The tags of the line (`dash` to `join`) may stand on any
curve document, with structure or with leaves alone, and are then in the leaves' units. The
drawing tool wrote them only beside structure until 25 December 2026, so a line's width was lost when its
shape was saved as leaves.

| Tag | Value |
|---|---|
| `exact` | `polygon` (closed) or `line` (open). Required; it marks the document as carrying structure. |
| `corners` | `x0 y0 x1 y1 …`, the corners in order. Required. At least 3 for a polygon, 2 for a line. |
| `radii` | One radius per corner; 0 is a sharp corner, r > 0 an arc of radius r. |
| `smooth` | Indices (from 0) of smooth corners: the curve passes through tangent-continuous. |
| `curves` | `k x1 y1 x2 y2, …`: edge k (from corner k to corner k+1) is the cubic with those two control points. An edge not listed is straight, or set by its corners' `radii` and `smooth`. |
| `holes` | Rings of corners, a vertical bar between rings, each at least 3 corners. Polygons only. |
| `holesmooth` | Smooth corners per hole, a vertical bar between holes, in the holes' order. |
| `holecurves` | Curve edges per hole, in the form of `curves`, a vertical bar between holes. |
| `dash`, `arrows` | Line style: `dash`, `dot`, or lengths, dash and gap by turns, in widths of the line (`3 1.5`), measured along it from its start, a closed one's first corner, and gone through again to its end; what an open line has on its ends, `end`, `start`, `both` or `measure` ("Line ends", below). |
| `dashoffset` | How far into its dashes the line starts, in widths of the line. |
| `head` | Beside `arrows`: how large its arrowheads are, `long across` or `long across notch`, in widths of the line (`6 6`, `7 4 2`), or, of open ones, `long across 0 pen` (`4 5 0 1`), or, of hollow ones, `long across notch pen middle` (`6 6 0 0.8 #ffffff`); a `notch` less than 0 makes them diamonds (`4 5 -4`; "Line ends", below). |
| `starthead` | Beside `arrows:both`: the arrowhead at the line's start, told as `head` is, when it is not as the one at its end ("Line ends", below). |
| `headcolor` | Beside `arrows`: the colour of its arrowheads, `#rrggbb`, when it is not the line's ("Line ends", below). |
| `width`, `strokeOpacity` | The line's width in the corners' units, or in screen pixels (`2px`, which is what a line has without it); its strength, 0 to 1 (1 without it). |
| `cap`, `join` | The line's ends, `butt` or `square` (round without it); its corners, `miter` or `bevel` (round without it), a `miter` followed by its limit when that is not 4. |
| `leafcount` | With no rows: how many leaves a reader that needs some should make, the way back of an open line counted too. |
| `push` | With no rows: `k dx dy dx dy …, k dx dy …`, how far leaf k and those after it were moved off their places, and on an open line the leaves that lie on them ("Leaves pushed", above). |
| `holepush` | With no rows: the same for each hole, a vertical bar between holes, nothing between two bars for a hole that was not pushed. |
| `holeleafcount` | How many leaves each hole has, in the holes' order, for `holepush`; `leafcount` for all of them without it. |
| `leafsum` | The leaves' check, below. Required of a writer that writes leaves beside structure, from 24 October 2026. |

**Line ends.** `arrows` puts an arrowhead at an open line's last corner (`end`), at its first (`start`) or at both. A head is a
filled triangle in the line's colour and strength. Its point is at the line's end; it is 3½ widths of the line long, and no less
than 9 pixels, and 0.84 of that across; and it points the way the line arrives, along the last edge or, where that is a cubic, from
its second control point. The line under it is drawn only to half-way back along the head, by the line's own length, so that it does not show beside the point;
its dashes stay where they would be on the whole of it. `head` gives the heads another size: how long, how far across and how deep the notch
in the back is, in widths of the line, with no least size in pixels; without a third number, or with 0, the back is straight. The line under a head whose notch is half of it or more
stops just short of the notch; and a notch of more than 0.8 of the head is drawn as 0.8. A notch less than 0 makes the head a diamond: its back comes out to a corner that far behind its wings, and `long` is from its point to the wings. Where `long` is 0 and the notch less than 0, whatever it is, the diamond is of the usual size, 4 widths from its point to its wings and no less than 9 pixels, as much again behind them, and 4/3 of that across: `0 0 -1` is the drawing tool's own. The line under a filled diamond is drawn to its wings. A fourth number, more than 0, makes the heads open: each is a V, two strokes from its point back to where a filled one's corners would be, and the number is
how thick they are, in widths of the line. Their ends and the point are round, the middle of the strokes meets at the line's end, and the third number, the notch, says nothing. Where the first number is 0 an open head is of the usual size, 3½ widths and
no less than 9 pixels, and 1.2 of that across: `0 0 0 1` is the drawing tool's own. The line under an open head is drawn to its end, or stops as far short of it as it has to so as not to show past the strokes. A fifth part makes the heads hollow: it is what is in their middle, a colour as `#rrggbb` or `none`. Such a head is as large as a filled one of `long`, `across` and `notch`, with sharp corners, and `pen` is how thick its outline is, all of it inside that edge; with a `long` of 0 it is 6 widths long and no less than 14 pixels, and as far across. Its middle is as strong as the line, and the line under it is drawn to the middle of the outline at its back. A diamond may be hollow as well, `0 0 -1 0.8 none` the tool's own, and the line under it is drawn to the outline in its back corner. A `pen` too thick to leave a middle leaves none. `head` says nothing of a `measure`. A line with heads at both ends has them alike, unless `starthead` gives the one at its start: it is told as `head` is, and `head`, or the usual one without it, is then the end's alone. `0 0` is the usual filled one. Each covers as much of its own end of the line as it would by itself. `headcolor` gives the heads a colour of their own, `#rrggbb`: they are as strong as the line (`strokeOpacity`) and have nothing else of its paint, not its colour nor its gradient. It says nothing of a `measure` either. `measure` is a line that says how long it is: a tick across each end, 2½ widths to either side and no less
than 6 pixels, in the line's own stroke, and its length, corner to corner and in the corners' units, written beside its middle. A reader that knows
neither draws the line alone.

**How fine the numbers are.** A reader takes any decimals. Since 26 December 2026 the drawing tool writes 6 of them for an outline a
tenth of a unit across or more (its corners and control points, the wider way; the page is 1.8), one more for an outline ten times smaller,
and so on, with the zeros at the end left off. So no point moves by more than 1/200,000 of its own outline's size, however small the
outline is. A hole goes by its own size.
- **Why not so many significant digits.** They count from nought, and not from the shape. At 6 of them, a small shape far from the middle spends
  its digits on where it is, and moved by up to 1/280 of its own size, which shows as soon as it is looked at closely.
- **What it saves.** The 52 drawings above went from 3,785 KB to 3,123, 17% less, and compressed from 941 to 738. They were written with 10
  significant digits until then. Saved, opened and exported as SVG, each has the same corners, curves and holes, and its numbers are the same to the last digit
  that the export writes, give or take one.
- **What it costs.** Two outlines of different sizes may round a point they share differently, by up to a millionth of a unit, and a
  corner that lies along another shape's slanted edge is no longer quite on it. It cannot be seen. A tool that joins shapes has to allow for it, as
  it has for any file's rounding.

**Holes belong to the structure only.** Leaves hold one closed curve, the
outer ring, so a reader of the leaves alone sees a holed shape filled. A hole
is not a second document: `subpath` tags and concatenation (§2.5) pack
separate signals, and a hole is part of one shape.

**The leaves' check.** This is for a document that has both. The structure was
written with particular leaves. A tool that edits the leaves and carries the tags through unchanged would leave
a structure describing the shape as it was. `leafsum` lets a reader see that
this has happened:

```
#meta leafsum:N sx cx gx sy cy gy
```

Here N is the leaf count. For each channel, x then y, s = Σ v_k,
c = Σ v_k·cos(kφ) and g = Σ v_k·sin(kφ), over k = 0 … N−1, with
φ = π(3 − √5), the golden angle. The sums are taken over the values as written
in the rows (8 significant digits) and written with 12. The golden angle
lines up with no harmonic of the leaves, so an edit at any frequency moves at
least one sum. A check on the first harmonic alone (the plain DFT bin) would
miss an edit in the third.

**Which layer wins.**
1. The reader recomputes the sums from the rows it read. If every sum agrees
   within 10⁻⁶·N·max(1, max|v|), the structure wins, and the reader takes the
   shape from it.
   - Rounding to 8 digits, or a writer keeping 6, moves a sum far less than
     that tolerance.
   - An edit a reader could see moves it by more. At N = 256, moving one
     leaf by 3×10⁻⁴ of a unit-sized shape is enough.
2. If they disagree, the leaves win. The reader reads the shape as leaves and
   ignores the structure.
3. If `leafsum` is absent (a document with no rows, or one written before 24
   October 2026), the reader trusts the structure.
4. A writer that changes the leaves must either rewrite the structure and its
   check, or drop the structure tags.

**What this does not do.** The check detects a mismatch. It does not merge
the two layers or say what changed. A reader that wants an edited shape's
corners back fits them from the leaves (the drawing tool's leaves-to-exact fit
does this), and gets corners that are fitted, not the ones drawn.

### 2.10 Scenes: the `.tvfs` document

A TVF document holds one signal. A **scene** holds a drawing and how it moves:
its shapes in drawing order, and for each animated shape (a **morph**) its
**keys** and its timing. It holds no frames. A reader poses each morph at the
time it is asked for and draws the curves at the size it is drawing, so a
scene is resolution-free in time as well as in space. The drawing tool writes
scenes (its morph bar's **tvfs**) and its player plays them
(`player/tvf-player.js`); the player poses a scene exactly as the tool does,
to within 10⁻⁶ of the scene's size, because its engine is the tool's own code.

A scene is one JSON object, UTF-8, extension `.tvfs`, media type
`application/json`.

**Versions.** `format` is `"tvf-scene"` and `v` is `1`, `2`, `3` or `4`; version 2 (29 Oct 2026) adds a morph's `xform`
(below), version 3 (25 Dec 2026) the holes of a morph's keys (`h`, below), version 4 (26 Dec 2026) the leaves pushed in
them (`push` and `p`, below), and a writer writes the least that covers what the scene has. A reader:
- refuses a document whose `v` it does not know (a larger `v` is a change a
  version-1 reader would get wrong);
- ignores fields it does not know (a writer may add fields within a version,
  each one safe to ignore: everything not listed below is advisory);
- takes an absent optional field as its default below.

A writer raises `v` only when a version-1 reader would draw the scene wrongly
by ignoring what is new.

**The scene.**

| Field | Value | Default |
|---|---|---|
| `format`, `v` | `"tvf-scene"`, `1`, `2`, `3` or `4` | required |
| `name` | the scene's name | `"scene"` |
| `loop` | the loop's length in seconds, > 0 | 4 |
| `ease` | the ease between keys: `""` (linear), `inout`, `in`, `out`, `anticipate`, `overshoot`, `elastic` | `""` |
| `hold` | the share of each stretch between keys spent holding its keys, 0 to 0.9 | 0 |
| `gravity`, `wind` | the scene's weather for computed motions: 1 to 4, −1 to 1 | 1, 0 |
| `trail` | `{kind: "echoes" | "ribbon", len: 0–1}` for morphs with none of their own, or null | null |
| `camera` | keys `{t, box: [x0, y0, x1, y1]}` in page units: the view fits the box (below) | `[]` |
| `stops` | times in (0, 1) where playing waits (below) | `[]` |
| `beats` | one more than the stops: `{title, text}` for each stretch between them, the words an explainer page shows beside it (`**bold**`, `*italic*` and `[words](address)` allowed; `[words](#lit:6-17,19)` names morphs by index, a-b a range, which the page lights while the phrase is pointed at, the player's `ctl.highlight`; a reader that does not know it keeps the words) | none |
| `path` | a path every morph rides that has none of its own (below), or null | null |
| `items` | the drawing, back to front | required |
| `morphs` | the animated shapes | required |
| `states`, `start`, `interact`, `autoplay` | named times, the time a scene opens at, what the viewer's hand does, and whether it plays by itself (below) | none, 0, `[]`, false with states or rules |

**Page units.** Every coordinate is in one frame, the page's: x to the right,
y up. The units are the tool's and carry no physical size; a reader fits what
it draws to its canvas (the camera's box at the time, or everything the loop
draws).

**Numbers in bulk.** A list of coordinates is either a JSON array of numbers
or a string: the numbers as little-endian 32-bit floats, base64-encoded.
Writers use the string for leaves and paths, arrays for exact corners.

**Items.** Each item is one of:
- `{morph: i}`: morph `i` drawn here in the order;
- a still shape with `leaves: {x, y}` (the shape's leaves, §3: any N ≥ 3);
- a still shape with `exact: {x, y, r, smooth, ctrl, holes}`, its structure as
  §2.9 describes it: corners, a radius per corner (or null), smooth corners
  (booleans, or null), a cubic per edge (`[x1, y1, x2, y2]` or null; or null
  throughout), and holes as rings of the same form. `open: true` makes it a
  line.

A still has `fill: {color: "#rrggbb", opacity}` or null, `stroke` (a colour)
or null, `width` (the line's width in screen pixels, 0 for none) and
`strokeOpacity`. A gradient is beside the colour, as text, `fill.gradient` (§2.12), and the
colour and opacity are then its middle ones, for a reader that does not know it. A line's is `strokeGradient`, beside
`stroke` and `strokeOpacity`, which are then its middle ones too.
Its blur and shadows, when it has any, are `eff` (§2.13).
Optional, on a still or a morph: `cap`, the line's ends (`"butt"`,
`"round"` or `"square"`; flat, `"butt"`, without it), `join`, its corners (`"round"`,
`"bevel"` or `"miter"`; round without it), and `miter`, how far a sharp corner may
reach before it is cut off, in widths (4 without it). `arrows` is what an open line has
on its ends, `"end"`, `"start"`, `"both"` or `"measure"`, drawn as §2.9 says ("Line ends"); on a
morph's they go with the line, and one being drawn on (`own.clip`) has them once it is whole. `head`, beside it, is their size as a list
of two to five parts, in widths of the line, `[long, across]`, `[long, across, notch]` or, for open ones, `[long, across, 0, pen]`, or, for hollow ones, `[long, across, notch, pen, "#rrggbb"]` or `"none"` last, a `notch` less than 0 being a diamond's (§2.9), the usual one without it, and `headColor` their colour, `"#rrggbb"`, the line's without it. `startHead` is such a list for the head at the line's start, when `arrows` is `"both"` and the two are not alike. `dash` is the lengths of its
dashes and gaps by turns, as many of one as of the other, in the unit of `width`,
measured along the line from its start (a closed one's first corner) and gone
through again to its end, and `dashOffset` how far into them it starts (0 without
it). A reader that knows none of these draws the same line solid, with flat ends
and round corners, and nothing on them.

**Morphs.** Each morph has:

| Field | Value |
|---|---|
| `keys` | at least one. Leaves `{x, y}`, all with one N; or, with `exact: true`, corners `{x, y, r, c}` (radius and cubic per corner and edge), all with one corner count, and `h`, the key's holes (version 3, below); with `push`, `p` as well, and `x`, `y`, `r`, `c` only where they are not that shape's |
| `push` | version 4, an exact morph: `{n, x, y, r, c}`, the shape its leaves are counted on and how many it has ("Pushes that move over time", below) |
| `exact`, `open` | exact corners, not leaves; `open`: a line (exact only) |
| `holes` | holes of a one-key exact morph: rings `{x, y, smooth, ctrl}` in the key's frame, moved with it |
| `fill`, `stroke`, `width`, `strokeOpacity` | as for a still; `fill` is the colour at the loop's start when the keys' colours differ (`own.cols`), and the line is the one there when the keys' lines differ (`own.pens`) |
| `inPlace` | the keys are where they are drawn (true), or centred on the shape's place |
| `lag` | 0 to 0.9: the outline's detail arriving after its silhouette (leaves only) |
| `fx` | `{kind: "shimmer" | "grow" | "boil", amount: 0–1}`: an effect on the leaves' detail, or null |
| `own` | the rest of the morph's timing and motion (below) |
| `touch` | `true` or `{kind, bounce, stiff, damp, pivot}`: the viewer can take it in the hand (below) |
| `xform` | version 2, a morph of one key: `{t, v, e, c}`, the key moved, turned, sized and sheared over time (below) |
| `widthUnit` | `"page"`: `width` is in page units, scaled with the view, not in screen pixels (a still may have it too) |

A pose blends the keys. With one key the pose is the key. With two, the
blend runs from the first to the second over the loop and back. With three or
more it goes round the keys, each key's leaves weighted by the leaf kernel
(§3) over the keys' times, so the pose passes through every key and on
smoothly; with `straight` each stretch blends its two keys only. Leaves blend
leaf by leaf, and exact keys corner by corner (radii and cubics with them).
Where the keys' colours differ they blend in linear light.

**A morph's own record** (`own`). Every field is optional.

| Field | Value |
|---|---|
| `rate`, `phase` | the morph plays `rate` (a whole number) times a loop, `phase` (0–1) ahead |
| `times`, `eases`, `straight` | a time per key (increasing; under 1 for three keys or more), an ease per stretch (a name, or a cubic Bézier `[x1, y1, x2, y2]` from (0, 0) to (1, 1) as CSS's `cubic-bezier()`, x1 and x2 in [0, 1]), and whether stretches are blended pair by pair |
| `clip` | `{start, len, show}`: the morph plays once, first key to last, in that window of the loop, holding either side. `show`: `""` always seen; `during` only in its window; `fade` fading in and out over the window's first and last sixth; `in` from its window on; `out` until its window ends; `draw` drawn on over its window (below). Optional `in: {kind, len}` and `out: {kind, len}` say how it comes and goes apart, each over its own length (a share of the loop): `in` is `fade`, `draw` or `cut` (unseen before the window), `out` is `fade`, `undraw` or `cut` (gone after it); with either, `show` is not read. With no `in` the morph is there from the loop's start; with no `out` it stays |
| `spin` | whole turns a loop |
| `path`, `laps`, `start` | its own path (below), ridden `laps` times a loop from `start` (0–1) |
| `motion` | a computed motion: `{kind, amount, …}` with `kind` one of `bounce`, `fall`, `swing`, `spring`, `roll`, `throw`, `sway`, `pop`, `drift`, or `chain` with `steps` |
| `parent`, `parentAt`, `follow` | the morph whose moves and turns carry this one (an index into `morphs`, −1 for none), from the time `parentAt`, and how loosely (`{kind: "lag" | "spring", amount}`) |
| `piece` | true for a piece of the drawing its `parent` leads (below) |
| `look`, `lookRef` | a morph it keeps turning to face, from the way it faced at `lookRef` |
| `trail` | `{kind, len}`: echoes of earlier poses, or a ribbon along its centre's way |
| `cols` | each key's colour in linear light, `{r, g, b, a}`, when they differ |
| `grads` | each key's gradient as text (§2.12), or null for a key of one colour, when any has one. `cols` is then written too, each a middle colour, for a reader that does not know `grads`. They are blended as §2.12 says |
| `effs` | each key's blur and shadows as `eff` gives them (§2.13), or null for a key that has none, when any has some |
| `pens` | each key's line, when they differ or any has a gradient: its colour in linear light and its width, `{r, g, b, a, w}`, `w` in the unit of the morph's `width`, and `grad`, its gradient as text (§2.12), when it has one; blended as `cols` are, and a width in page units scaled with the size `motion` gives the pose. When any key's line is dashed, every key has `d`, its `dash` (all of one length; a solid line's has gaps of 0), and `o`, its `dashOffset`, in the same unit and blended the same way. When any key's arrowheads have a colour of their own, every key has `h`, its heads' colour in linear light, `[r, g, b]`, the line's for a key whose heads have none |

The motions are the drawing tool's (`morphMotionXform`): a motion is an
affine map of the pose, applied after its path and spin and before its parent.
A reader that does not implement one may draw the morph without it, and
should say so.

**Paths.** `{x, y, closed, turn, mode, at}`: a polyline ridden at an even
speed by the pose's centre (`turn`: turning with it; `mode`: `along` round, or
`back` there and back).

**The camera.** Between two keys the view's centre moves straight and its
size by a constant ratio a moment, eased in and out; before the first key and
after the last it holds. The view shows the whole box, centred.

**Stops.** Playing straight through, a reader waits at each stop and at the
loop's end, and goes on when the viewer asks; from the end it starts again.
A reader that cannot wait (an animated picture) plays through.

**Drawn on** (`clip.show: "draw"`). Over its window the outline is stroked
from its start for the share of its length the window has run, in its own line
or, without one, in its fill's colour; its fill comes in over the window's last
30%, and a line that is not its own goes as the fill comes.
An `in` of kind `draw` draws on over its own `len`; an `out` of kind
`undraw` takes the line back the same way over its `len`, the fill going first.

**States and the hand** (29 Oct 2026). A scene can answer the viewer.
`states` names times of the loop (`{"open": 0, "closed": 1}`); wherever a
state is asked for, a time in [0, 1] may stand instead. `start` is where a
scene with states or rules opens, and it waits there unless `autoplay` is
true. Nothing is posed differently: a state is only a time, and the reader
moves the clock toward it at the scene's pace. `interact` is a list of rules,
each `{on, target, to, back, toggle, play, speed, from}`:

| `on` | what it does |
|---|---|
| `click` | `toggle: [a, b]` goes to whichever of the two it is not at; `play: "once"` plays the loop from its start once, `"loop"` starts or stops it; else goes `to` |
| `hover` | goes `to` while the pointer is over the target, `back` (the start) when it leaves |
| `press` | goes `to` while pressed, `back` on release |
| `scroll` | the clock follows the canvas's way through the window, from `from` (entering at the bottom) to `to` (leaving at the top) |
| `load` | goes `to` once the scene is ready |

`target` is a morph's index or a list of them; a pointer is over a target when
it is over the morph's drawn pose (its fill, or within a finger's width of its
line), the topmost first. With no target the whole canvas is the target.
`speed` multiplies the pace (default 1). With rules for clicks, a click no
longer moves on from a stop.

**One shape, moved** (`xform`, version 2). A morph of one key may hold its outline once and how it moves:
`t` the times of the transform's keys on the morph's own clock (its clip, rate and phase; increasing), `o` the
pivot `[ox, oy]` (the outline's middle, in page units; `[0, 0]` if absent), `v` a key's six parts
`[tx, ty, θ, sx, sh, sy]` for the map x′ = R(θ)·[[sx, sh], [0, sy]]·(x − o) + o + (tx, ty) in page units, so a shape
that only turns about its middle has tx = ty = 0,
`e` an ease per stretch between them (as `own.eases`, null for straight), and optionally `c`, each key's fill
in linear light `[r, g, b, a]`. The parts blend straight between keys along the stretch's ease, and hold
before the first key and after the last; a turn split out this way keeps a shape's size through the middle of
a stretch, which two matrices blended entry by entry do not. Radii and a `page` line width scale with the
map's size, √|det|. A version-1 reader would draw such a morph still, which is why it is version 2.

**Holes that morph** (`h`, version 3). An exact morph of several keys gives every key the same list of holes, each
`{x, y, smooth, ctrl, o}`: a ring as a still's holes are, and how open it is, `o`, from 0 to 1, 1 if absent.
Hole i of one key is hole i of every other, with as many corners; a reader refuses keys that do not agree. A pose
blends each hole's corners and cubics as it does the outline's, then draws the hole scaled by its openness about its
middle (the average of the points of its outline, by length), so a hole that a key does not have is given there with `o: 0`, and opens from a point or shuts
to one. The openness blends between a key and the next along the stretch's ease, kept within 0 and 1, and with
three keys or more, unless `straight`, by f²(3 − 2f). Holes are filled by the even-odd rule. They carry
no radii: a rounded corner is written as its curve. A version-2 reader would fill the holes in, which is why this is
version 3. A morph of one key keeps its `holes`, which any version may have.
Between two keys, holes that would lie on each other, or outside the outline, are scaled down about their middles until
they do not, by as much as it takes and the smaller of two by more; at the keys they are as given. How much is the
reader's to work out, since nothing of it is in the file: the drawing tool looks at places along each stretch between
two keys and blends between them. Holes that lie on each other, or outside the outline, in one of the two keys are let be.

**Pushes that move over time** (`push`, version 4). An exact morph whose leaves were pushed in some key says the shape once, in
`push`, and each key by what was pushed there. This is a square whose bottom is pulled down and let go:

```
"exact": true,
"push": {"n": 16, "x": [0, 1, 1, 0], "y": [0, 0, 1, 1], "r": [0, 0, 0, 0], "c": [null, null, null, null]},
"keys": [{}, {"p": [[1, 0, -0.1, 0, -0.2, 0, -0.1]]}]
```

- **A key** is a shape and its pushes. The shape is the key's own `x`, `y`, `r` and `c`, with as many corners as `push` has, or
  `push`'s where the key gives none. `p` is a list of runs, each in the form of §2.9's `push`: the first leaf's number, then
  how far it and those after it were moved, x and y by turns. A key without `p` has nothing pushed.
- **Where the leaves are.** On `push`'s own shape the `n` leaves stand as §2.9 has them. In a key whose shape is
  another, each leaf stands on the same edge, as far along it, or as far round the same corner.
- **A pose** blends the keys' corners as in any exact morph, and the leaves with them, each where its keys have it. Between two
  leaves side by side that no key moved, the outline is the exact shape's. Elsewhere it is the smooth curve through the leaves.
- **How it may be drawn.** Every key has its corners and its leaves in the same order, so a reader can give all the keys one list of
  corners and cubics, those of the shape and those of the curve wherever it is pushed in any of them, and blend that as it blends any exact morph.
  The drawing tool does, with one cubic for several leaves where that is within a twenty-thousandth of the shape's size: about 18 corners for
  a shape pushed in one place.
- **What it saves.** The largest shape of each of 339 public icons and flags was made a morph with a copy of itself pushed in one place. The
  median scene is 1,388 bytes, and was 6,077 by its leaves; compressed 686 and 2,508. The animated SVG of it was 105 KB, then 58,
  and is 2.1 since it has the fewest frames that draw it (26 Dec 2026).
- **Holes.** A morph with holes in its keys has no `push`. A version-3 reader would look for corners in keys that give none, which is why this is version 4.

**Drawings of several pieces** (`own.piece`). A morph from one drawing of several shapes to another is a morph a piece: one
leads, and each of the others has the leader as its `parent` and `piece: true`. A piece is carried by its parent as any
morph is, and by its parent's turn to face another (`look`) as well. A leader with a spin or a path turns about its keys'
centres, blended as the keys are, and not about the centre of its pose, so that the pieces keep their places in the
drawing. A piece that one of the drawings does not have is there *shut*: that key has all its corners at one point. Any morph's key may
be, and a morph is not drawn where it is shut. As it opens its opacity is ten times the share of the pose that is not of shut keys, up to 1, so
that a line's width does not show as a dot. A reader that knows none of this draws the same scene, but for such dots and a
small slip between the pieces of a drawing that turns.

**Touch.** A morph with `touch` can be taken: held, it stays posed where it
was taken (its own clock stopped there) and goes with the hand; let go, it
moves from the hand's speed as it let go by its `kind`, and gives itself back
to its motion:
- `throw` (the default for a bounce, fall, throw, roll or drift): flies under
  the scene's gravity, keeping `bounce` (0.55) of its speed off its floor (the
  lowest its pose reaches over the loop) and the frame's sides, rests, and
  glides home;
- `swing` (the default for a swing): turned about its `pivot` toward the
  hand, let go it swings as a pendulum of its own length, damped by `damp`;
- `spring` (otherwise): pulled from where its motion has it, it springs back
  with `stiff` (60 a second²) and `damp` (5 a second).

A touch is an offset on the pose, a move and a turn about a point, and a morph
riding another (`parent`) is carried by its parent's. Once it has gone home
the morph's clock goes on from where it stopped, so a touched scene plays on
as it was written. A reader that cannot be touched draws the scene as if it
never was.

**From Lottie.** `player/lottie.js` reads Bodymovin's JSON (shape layers,
solids, nulls, parenting, precompositions) and writes a scene: each frame is
drawn as exact paths, each path followed from frame to frame becomes a morph
whose keys are the frames a straight blend cannot stand in for (to 0.2 of the
composition's pixel), with `straight`, `times`, `cols`, a `clip` for a path
seen only part of the time, and `widthUnit: "page"`. Each stretch between kept frames is a straight blend, or
failing that a blend along a cubic Bézier ease fitted to the frames between, so a stretch Lottie keyed once with
an ease comes back as one stretch. A path whose outline never changes in its own coordinates, only its map, is
one key and an `xform` read from Lottie's own matrices. The scene keeps the
source in `from: {lottie, w, h, fr, frames}`. What it cannot read (masks,
mattes, effects, text, images, gradients, trim paths, repeaters, merged paths,
expressions, 3D layers) it leaves out and names.

**What a scene does not hold.** The tool's editing state (selection,
guides, handles), frames, fonts (text in a scene is shapes: §2.10 is
font-free), and any interactivity beyond stops, states, rules and touch.

### 2.11 The ends of a row

A row is read round a circle, so what lies past its end is its start. That suits
an outline. Where a row's end does not meet its start, the reader is handed a jump,
and the error it leaves is most of what was lost on recorded instruments and open
curves (§7). The tag says what lies past the ends instead:

```
#meta ends:chord
```

| Value | Where leaf k of N sits, as a share of the row | Past the ends | For |
|---|---|---|---|
| `wrap` | (k + ½)/N | the row's other end | outlines, and anything that repeats. A row with no tag is this |
| `mirror` | (k + ½)/N | the row's mirror image | samples already taken at even steps: sound, photographs |
| `chord` | s²/(1 + s²), with s = tan((2k + 1)π/4N) | the row's mirror image | open curves that can be read where the writer likes |

**Reading one.** Write the row's N values, then the same values backwards. Those 2N
values are an ordinary row, and the kernel of §3 reads it. The slope to read at, for
a place u from 0 to 1 along the row, is
- `mirror`: s = tan(πu/2);
- `chord`: s = √(u/(1 − u)). A place on a chord row is a share, s²/(1 + s²), so the
  reader needs a square root and no angle.

**What holds.**
- The tag speaks for every row of its document, each row by itself. Cascade levels
  (§2.3) sit on the same leaves and add as before.
- A row still has N leaves in the file. Mirroring costs the reader twice the sums,
  and the file nothing.
- Two rows can be added or blended leaf by leaf (§5.1) when they have the same N and
  the same ends. To refine or coarsen a tagged row, do it to the 2N values and keep
  the first half.
- On a chord row, §5.2's energy counts the ends more than the middle, because the
  leaves are closer together there.
- An open drawn curve (`TVF N 1 2`) may carry the tag, with `closed:false`. Its 2N
  values trace the curve out and back over itself. A document with structure and leaves (§2.9)
  may carry it beside `exact:line`: the structure says what was drawn, the tag how to read
  the leaves. `leafsum` is then taken over the N values in the file, as §2.9 has it, not the 2N.
- A value that is none of the three is refused.

**Writing one.** The drawing tool writes the tag for the open curves it saves or copies. (Where the
drawing keeps an odd number of leaves a shape, a line cannot be halved, and is written as before.)
- A line drawn or opened as corners has no rows, and so no tag (§2.9, "Structure alone"). For a
  few hours it was written with `chord`, its N leaves read at those shares of its length, and
  a reader that makes its leaves from its corners puts them there. An arc of radius 1 held by
  128 such leaves, in 8 digits, is read back from them to within 0.0000001. Even leaves, 256
  out and back, stop 0.006 short of its ends.
- A line with sharp corners gains at its ends and not at its corners, which either way are
  rounded by the leaves. They are what §2.9 is for.
- Leaves with no structure are written with the tag when they run out and back over themselves,
  to a part in 10⁹: `chord` if they sit nearer that row's places along the curve, `mirror` if
  nearer even ones. A curve opened and saved again keeps its numbers and, as a rule, its tag.
- A line pulled off its own way back has an inside. It is a closed curve, and is written as one.

**A reader that does not know the tag** ignores it, as the format allows, and reads the
row as wrapped. Every leaf's value is still right. Between them a mirrored row goes wrong near
its ends, and a chord row all along if it is a signal, since its leaves are taken to
be evenly spaced. An open drawn curve comes out joined end to start, with ripples.

**Built.** `tvf-rows.js` writes and reads rows with the tag, any number of channels and
cascade levels. `tvf-reader.js`, the drawing tool's reader of curve files, honours it, and so do the
gallery's pages where they open a file.
The unit test checks both. Written as text, one row of 128 leaves in 8 digits, and
read back, the curve e²ᵘ is held to 20 dB wrapped, 63 mirrored and 155 by the chord.

### 2.12 A fill, and a gradient

A curve document may say the colour of its line, `stroke` (the rest of the line is in §2.9's
table), and what fills it: `fill`, a colour, and `fillOpacity`, 0 to 1
(1 without it).

**When nothing is said of a line.** Until 25 December 2026 this was left open, and the drawing tool drew a line of its own there.
- **A filled shape has none.** A writer need not say so, and one that means a line to be seen says its `stroke`.
- **An unfilled shape has one, in a colour of the reader's own.** There would be nothing to see of it otherwise. So has an open line,
  filled or not.
- **A filled shape that says something of a line but not its colour** (its `width`, its dashes) has that line, in a colour of the
  reader's own. The tool wrote such files until then. A `width` of 0 is no line, whatever else is said.
- **A tool people draw with may still mark a shape that could not be seen**, a black one on a dark page say, as long as it does not write that
  mark into the file as a line.

**A gradient.** Since 25 December 2026 a document may say how the colour changes across the
shape, in one line beside them:

```
#meta fill:#ff8000
#meta gradient:linear 0 0 1 0 | 0 #ff0000, 1 #ffff00
```

| Form | What it is |
|---|---|
| `linear x1 y1 x2 y2` | from the first point to the second, its bands square to the way between them |
| `radial cx cy r` | from the middle of a circle to its rim |
| `radial cx cy rx ry turn` | the same on an oval: its two half widths, and its turn in degrees, from x towards y |
| `… focus fx fy` | after either radial form: where its first colour stands, when that is not the middle |
| `texture a b c d e f WxH HEX` | a tile that repeats both ways, below |

After the bar come the stops, at least two and up to 512, with commas between: how far
along (0 to 1, in order), a colour as `#rrggbb`, and its opacity when that is not 1.
- **Places** are in the units and the frame of the corners, or of the leaves, so whatever moves
  the shape moves them by the same map.
- **Between two stops** the red, green, blue and opacity as written are mixed evenly, as SVG
  mixes them. Before the first stop is the first colour, and past the last the last.
- **Two stops at one place** are a sharp edge.
- **The opacity is all in the stops.** `fillOpacity` does not multiply them.
- **Nothing repeats.** A gradient that does in its source is written out, turn by turn.
- **`fill` and `fillOpacity` stand for it** in a reader that does not know the tag: its middle
  colour. A reader that cannot read the line takes them too.

It holds what an SVG's linear and radial gradients draw. One whose first colour starts on a
circle and not at a point (`fr`) is written from the point that circle would have come from, its first
stop where the circle is. One that repeats so often that it would need more than 512 stops
is written as its middle colour. An SVG's own patterns have no tag.

**A texture.** Since 27 December 2026 the line may give a tile instead:

```
#meta fill:#8c765c
#meta gradient:texture 0.25 0 0 -0.25 -0.5 0.5 8x8 1e1e…dc | 0 #203040, 1 #f0d0a0
```

- **The map** `a b c d e f` carries the tile, a square of side 1, onto the page: (x, y) goes to (ax + cy + e, bx + dy + f).
  The tile repeats without end both ways, so where a tile starts is no edge.
- **The points** are W by H, each a power of two from 2 to 64, row by row. Each is two hexadecimal digits, a share from 0 (`00`) to 1 (`ff`). They
  stand where a row's leaves do, at the middles of their steps: the first at (1/2W, 1/2H).
- **Between the points** the share is what the kernel of §3 gives, across and then down, held to 0 and 1. The last point meets the first
  as a closed curve's leaves do, so the edges meet.
- **The stops** after the bar say what colour each share is. So a texture is recoloured by its stops and pushed by its points.

Every number in it is a ratio but the map, so it has no size: made four times as large, only the map changes. A reader needs no sine to read it:
the kernel can be worked out from the pair (cos, sin) of a quarter turn, halved by square roots and put together by products, as
the drawing tool does. A reader that does not know the form takes `fill`, the texture's middle colour. An SVG has it as a
pattern of a picture, which carries the line in `data-texture`, and an animated SVG as its middle colour.

**A line's gradient.** Since 26 December 2026 a line may have one too, said the same way:

```
#meta stroke:#0080ff
#meta strokeGradient:linear 0 0 1 0 | 0 #00ffff, 1 #0000ff
```

It lies on the page as a fill's does, and the line shows it where the line is: it does not run along the line's length, and it
is not turned at its corners. `stroke` and `strokeOpacity` stand for it in a reader that does not know the tag, its middle
colour and strength; with the tag, the line's strength is all in the stops. A scene has it as text, `strokeGradient`,
beside a still's or a morph's `stroke` (§2.10).

**Between the keys of a morph** (§2.10, `own.grads`, and `grad` in `own.pens`) a gradient is carried by its shape. Each
key's is moved by the affine map that best takes that key's corners to the pose's, and
the moved gradients are mixed in the keys' shares: where they lie, and stop by stop, in linear light.
Keys with different numbers of stops are first given each other's. A key of one colour lends that colour to its neighbour's
gradient. A linear one and a radial one have no shape between them, so each goes to the
middle colour and the other comes out of it. Two textures alike are one, carried like that. A texture and anything else, or two textures
that differ, each go to the middle colour in the same way. Corners that lie on one straight line do not say what became of what is beside it, and there
the map is the turn and size that fit best.

**Measured.** 75 icons with gradients, from two public sets, opened in the drawing tool and saved as SVG: 0.17%
of the picture differs on average and 0.86% at most, along edges. Before, with no fill in their place, it was 35.75%.
Lines: 2,448 of 34,711 public icons and flags have one drawn with a gradient, 2,350 of them in one emoji set. 251 of those and all 26 others that
do not move were opened, saved as SVG and set against the browser's picture as §2.13 says: 0.36% and 0.44% off on average, from 0.50% and 1.38% with
each such line in one colour.

### 2.13 Blurs and shadows

Since 26 December 2026 a curve document may say that its shape is out of focus, or has shadows:

```
#meta effects:blur 0.012, shadow 0.01 -0.02 0.015 #000000 0.5, inner 0 0.01 0.02 #ffffff
```

| Form | What it is |
|---|---|
| `blur r` | the shape and the shadows inside it, blurred together |
| `shadow x y r colour a` | behind the shape: its outline in one colour, moved by x, y and blurred by r |
| `inner x y r colour a` | on the shape: the same colour wherever that moved, blurred outline is not |
| `only` | the shape itself is not drawn, and its shadows are |

They are separated by commas. Shadows are drawn in the order they stand, `a` is their opacity, 1 without it, and there
may be up to 32.
- **A blur `r`** is the spread (standard deviation) of a normal curve, as SVG's `stdDeviation` is.
- **Lengths** are in the units of the corners, or of the leaves, with y upwards as theirs is, so whatever moves, turns or sizes the shape does the
  same to them.
- **A shadow is cast as if the shape were solid**, however faint its fill is. A line casts one too.
- **Colours are mixed as they are written**, as SVG does with `color-interpolation-filters: sRGB`.
- **An item a reader does not know** is passed over, and the others are kept.

**Several shapes that are one.** `#meta effects:joined` says that this shape and the one before it are drawn together,
with that one's effects. A shadow then falls inside the edge of the two, and not where they meet.

**What cuts them.** A blur may be cut after it is made, by a clip or the edge of a page:

```
#meta within:-0.5 0.5 0.5 0.5 0.5 -0.5 -0.5 -0.5
#meta withincurves:1 0.6 0.2 0.6 -0.2
```

`within` is the corners of what is let through, its rings separated by bars, and a place in an even number of them is
outside. `withincurves` bends its edges as `curves` does a shape's (§2.9). `#meta within:same` is
what cut the shape before.

**In a scene** (§2.10) they are an object, `eff` on a still and one a key in `own.effs`: `does`, the text of `effects`; `within` and
`curves`, those of the other two tags; and `one`, a number that shapes drawn together share when they follow each other.

**Between the keys of a morph** the blurs are mixed in the keys' shares, and so are the shadows, the first with the first and
so on, those behind and those inside apart. A key with fewer lends nothing but the place: a shadow it does not have grows where the
nearest key has it. Shadows do not turn with a shape that turns, as the light does not. What cuts them is the nearest
key's, carried by its shape. Shapes that are one on every key are one between them.

A reader that does not know the tags draws the shape sharp and with no shadow. There is no tag for the
rest of what an SVG filter can do: noise, light, one picture used to displace another, blending that is not one over
the other.

**Measured.** Of 34,711 public icons and flags, 3,093 use a filter, nearly all for these. 357 of those, all 107 that are not from
one emoji set and 250 of its 2,986, were opened in the drawing tool, saved as SVG and set against the browser's picture
of the file, by how far each pixel's furthest colour is off. The emoji are 0.43% off on average, from 1.23%, and the others
0.48%, from 3.20%. The worst of what was left were a mask that fades, which the format does not have, and a line drawn with a gradient, which it has since
later that day (§2.12).

### 2.14 Names and groups

A curve document may say what its shape is called and what is noted of it, each on one line:

```
#meta name:left wheel
#meta note:from the 1908 drawings
```

Since 27 December 2026 it may also say which other shapes it goes together with, as the letters of a word do, or the
parts of a drawing. The first shape of a group begins it, and the others give its number:

```
#meta group:1 = Speed
```

```
#meta group:1
```

- **The number** says which shapes go together. They need not follow each other in the file.
- **`=`** begins a group, and what comes after it is what the group is called. `1 =` alone begins one with no name.
- **Files may still be joined end to end** (§2.5): the second one's `1 =` begins another group, with nothing of the
  first's in it. A number that nothing has begun begins where it first stands, so the pieces of a file that is cut up have their
  groups too, without the names.
- **A group may be in a group.** The outer one stands first, and a bar goes between them: `#meta group:1 = dashboard | 2 = Speed`,
  and then `#meta group:1 | 2`. A number belongs to the group it stands in. There may be any number of
  levels. The drawing tool keeps two: the outermost, and the one inside it, which comes back when the outer one is undone.
- **A bar in a group's name** is written `¦`.
- **A document with several curves** says it for all of them.
- **A group with one shape** in the file is no group.

`name` is the shape's own, and a group's name is its group's. A reader that does not know `group` shows the same shapes, each
by itself. A scene (§2.10) has no groups: what moves together there is said by the morphs.

**Measured.** 389 SVG files from public repositories were opened in the drawing tool, which makes each of their labels a group, and
saved. 328 of them have groups, 6,109 in all. Every one came back with its name and its shapes, and saying
them is 1.8% of the files.

### 2.15 Words

Letters are shapes like any others, and a file of them does not say what was typed. Since 27 December 2026 the first
shape of a group of letters may say it, so that a tool can set other words in their place:

```
#meta words:{"f":[{"f":"Arial, sans-serif","z":16}],"l":[{"x":60,"y":18,"a":1,"r":[["Speed",0]]}],"of":[0,0,0,0,0],"m":[0.009,0,0,-0.009,-0.9,0.495]}
```

It is JSON on one line. Lengths are in units of the words' own, with y down.

- **`f`**: the fonts. Each has a family list as CSS writes one (`f`) and a size (`z`). Where it has them it also has a weight
  (`w`), italics (`i`), small capitals (`c`), space between letters (`s`), lines under, over or through it (`d`), and a
  line round its letters (`o`).
- **`l`**: the lines. Each is held at `x`, `y`, on its baseline, by its start, its middle or its end (`a`: 0, 1 or 2, and 0 when left
  out). `r` is its words in runs: the text, which font (counted from 0), how far below the baseline, and how far after the
  run before it. `k` is how many times wider the letters are drawn than the font has them. `j` is 1 on a line that goes on from the one
  before it: the words were broken there to have room in their box, and what was typed has a space there and no new line. Since 30 December 2026;
  a tool that does not know it takes each line for one that was typed.
- **`of`**: for each shape of the group, in the file's order, which part of the words it is. In font *n*, 4*n* is a letter,
  4*n* + 1 the same letter painted again over that, and 4*n* + 2 a line under, over or through the words. −1 is what stands
  behind them all.
- **`m`**: the map from the words' units to the document's, [a, b, c, d, e, f]: x′ = ax + cy + e and y′ = bx + dy + f.
- **`v`**: 1 when lines put in push the others up as well as down, as in a box centred on its place.
- **`c`**: 1 when the words are held by the middle of them all, whatever their lines are held by.
- **`b`**: how far the box they stand on went past them before they were first retyped. Six numbers: past their left, top,
  right and bottom, and then how wide and how tall they were. All the words on the box count. Where a title stands in the
  middle over a list, the left, the right and the width are the list's, and a seventh number is how far the box went past
  the title on either side. A tool that fits the box to its words leaves that much; one that does not may ignore it.
- **`s`**: how many times smaller the words were made to stay in their box, between 0 and 1, and left out where they were not. `m`
  and `b` are those of the words as they stand, so divided by it they are as large as they were: a tool may make them so again when there
  are fewer of them, or the box is larger. Since 30 December 2026.
- **`w`**: for each shape of the group, in the same order as `of`, which word of the line it is of, counted from 0, the words
  being what single spaces part. It is there when the letters were traced from a picture and the words read off them by machine, which
  may have read some wrong and can only guess at the font. A tool that knows it sets again only the words that are changed
  and moves those after them along; one that does not sets the line again whole. One line only. Since 28 December 2026.
- **It says what was typed, not what is drawn.** The shapes are the drawing, and a reader that does not know `words` shows
  all of it.
- **It holds while the group has as many shapes as `of`.** After that they are letters and no more. A letter by itself needs no group.
- **A tool that moves the shapes** changes `m` with them, or leaves the line out.

**Measured.** 6,818 labels of 336 SVG files from public repositories came back from a `.tvf` with their words. The lines were 2.2%
of the files, before letters were said once (§2.16).

### 2.16 A shape said once, and its copies

A drawing has the same letters again and again. Since 27 December 2026 a file may say a shape once, as an original, and then
draw it wherever it stands:

```
TVF 0 1 2
#meta original:1
#meta exact:polygon
#meta corners:0 0 400 0 400 80 90 80 90 716 0 716

TVF 0 1 2
#meta original:2
#meta exact:polygon
#meta corners:0 0 90 0 90 716 0 716

TVF 0 1 2
#meta fill:#333333
#meta group:1 = LILI
#meta copies:-0.4 0.1 0.0001: 1 0, 2 470, 1 720, 2 1190
```

**`original:n`** is a shape that is not drawn where it stands. It is one closed or open curve, with the geometry tags of §2.9
(`exact`, `corners`, `radii`, `smooth`, `curves`, `holes`, `holesmooth`, `holecurves`) in units of its own, and no others.

**`copies`** is on a document with no shape of its own. It says where copies are drawn: `x y a b: n along up, n along up, …`

- **`x y`** is where the line of them starts, and **`a b`** how large one unit is and which way it runs. `b` is 0 when left out.
- **`n`** is which original, and **`along`** and **`up`** how far along and up that line it stands, in the same units. `up` is what it was
  for the copy before when left out, and 0 for the first of a line.
- **A point** u, v of the original is drawn at x′ = x + a(u + along) − b(v + up) and y′ = y + b(u + along) + a(v + up).
  Radii are multiplied by √(a² + b²).
- **A bar** goes between lines that start elsewhere, or are of another size or turn: `x y a b: … | x y a b: …`
- **Everything else in the document** (paint, line, group, blur) is said of each copy as it is drawn, so a line's width is the
  same on a large copy and a small one. `name`, `note`, `words`, `source` and a group's `= name` are the first copy's alone.
- **An original stands above its copies.** The last of its number is the one meant, so files may still be joined end to end
  (§2.5).
- **A copy is moved, turned and sized alike**, and not mirrored, slanted or stretched. Those are shapes of their own.

**Reading it.** Write each copy out as a document of its own, with the original's tags at their places, and leave the originals out. That is
what the file means, and a reader can do it to the text before anything else. A copy of an original that is not there is
refused.

**A reader from before** refuses the file, since a document of copies has neither rows nor corners. It does not draw it wrong.

**What the drawing tool writes.** Any reader may take what is above; this is one writer's choice.

- **Letters** of a label that has its `words` (§2.15) are in thousandths of an em, the grid most fonts are drawn on, from their
  baseline. So one original serves the word at every size and turn. Two letters are the same when nothing in them is
  more than 1.5 thousandths apart. Where a thousandth of an em is more than 0.00004 of the page's units, more digits
  are written and the 1.5 is that much smaller, so that a large letter is no coarser on the page.
- **Any other shape** is copied when a copy is as near as its corners are written (§2.9), and when that is much the shorter. A box is said as it is.

**Measured.** 389 SVG files from public repositories were opened and saved both ways, on 27 December 2026. Seven of them (two drawings, under several names),
counted here with those that have words, did not open in the drawing tool until 31 December. Without them the medians against the SVG are 1.66 and 0.49 (31 December).

| | With words, 343 files | Without, 46 files |
|---|---|---|
| Times the SVG, before (median) | 7.8 | 0.49 |
| Times the SVG, now (median) | 1.6 | 0.49 |
| All of them together | 69,686 KB to 12,266 KB | 394 KB to 279 KB |
| Compressed, together | 19,627 KB to 3,306 KB | 69 KB to 54 KB |

- **The letters** are 77,607 of 93,929 shapes, and 15,755 originals serve the copies.
- **How near.** Written out again, every shape has the tags it had, as many corners, and the same corners smooth. No letter is off by more than
  2 thousandths of its em, and 98 in 100 are within 1. The others are as near as their corners were written.
- **Against the SVG.** An SVG still says a word shorter, because it leaves the letters to a font, and the reader has to have that
  font. The files here carry their letters' shapes.

---

## 3. Kernel and reconstruction

Reconstruction evaluates the Bridge kernel K_N at the target positions:
exact at leaves (R1/R2), bounded between (R3). Rendering at an arbitrary
resolution is kernel evaluation at that resolution's sample positions — there
is no intermediate grid and no separate resample.

**The Gibbs cost.** At a discontinuity ω_F does not decay and R3's bound
becomes the Gibbs floor. Measured, stable across N = 16…1024:

- **Overshoot constant 0.1411 per unit jump** for the K_N kernel (not 0.0895,
  which is the Fourier partial-sum value). Closed form
  (Si(π) − π/2)/2 = Wilbraham/ψ₁ ≈ 0.1406, matching measurement to empirical
  precision.
- **Ringing envelope** |r_n| → ψ₁/(2x_n) = 1/(π x_n) far from the jump —
  classical 1/x decay with ψ₁ as the structural coefficient.
- Overshoot is stable, linear in jump size, width O(1/N).

Gibbs is not a defect to be engineered away; §5's evidence is that removing it
requires removing the rendering target's resolution preferences. It is the
bounded observer's cost of presenting a discontinuity, the same seam the
framework names as the bandwidth horizon.

**The kernel is rational, and the decoder can be trig-free.** In slope
coordinates K_N is a ratio of integer polynomials (the pair-power form), the
difference of positions is the Möbius composition of held slopes, and the
whole decode path evaluates no trigonometric function. Three arithmetic
regimes, characterized (Tangent Bridge algebraic form, OI-10): naive
double-precision pair powers **overflow at N ≥ 128** (the norm Q^{N/2}
exceeds double range near the horizon) — do not ship this; per-step
normalized pairs (one square root per step, drift to be measured); and
**log-magnitude + sign** — which is the IEEE-754 reading the format already
owns: the band byte *is* the exponent, so the format's own structure is the
kernel's stable arithmetic. The trig forms remain valid and are the current
reference implementation's path; the rational form is what makes an
exact-arithmetic oracle possible.

**Chord projection.** Under cosine projection the TVF coefficients are
Chebyshev coefficients; the arcsine node clustering is exactly the Chebyshev
distribution — algebraically, the chord is the first cosine character Re ζ,
and the Chebyshev nodes are the closure torsion's shadow. TVF and Chebyshev
interpolation are the same object read in two charts. This is also how a curve whose
end does not meet its start is held without a jump (§7, "Measured on smooth curves").

---

## 4. Encoding

### 4.1 Pipeline

Forward transform → leaf coefficients → band extraction → arctan quantization
→ text. The forward transform's robust regime uses M = 2N samples with BOMA
closure; outside it (high noise, near-Nyquist) it has no graceful degradation
and encoders must detect and route elsewhere.

### 4.2 Arctan quantization

8-bit arctan ≈ 14-bit linear, verified. The mechanism works on any
zero-centered distribution — not specifically Cauchy, a framing correction
from earlier versions.

### 4.3 The cascade as precision extension

Each cascade level encodes the residual of the previous, summed at decode.
Per-level residual reduction ~40–45 dB (8-bit arctan), verified across L = 1…7
until the kernel-reconstruction floor or machine epsilon. Archival fidelity
(90+ dB) reached on smooth peaked content at N = 128, L = 3. This corrects the
early "single-level caps at 45–80 dB" conclusion: with the cascade engaged,
TVF passes 90 dB on smooth content, where a curve's end meets its start or its
leaves are placed by the chord projection (109 to 137 dB in §7's runs). An open curve
as the format is written stops at its end's jump, whatever the level.

---

## 5. Operations

Because a TVF file is a band byte and a coefficient array — the discrete coordinate of an element of the observer's held space — the operations available on it fall into three tiers distinguished by what guarantees them. The first tier is *exact by theorem*: it rides the linearity and nesting of the Bridge and holds to machine precision for in-band content. The second is *read from the array*: a quantity derived directly from the coefficients. The third is *inherited from text*: capabilities the file possesses simply by being whitespace-separated numbers, which no closed form or binary blob has. Each operation below has been run on real arrays and verified (`tvf_ops.js`); the precision figures quoted are from that record.

### 5.1 Exact by theorem — coordinate change, arithmetic, edit, resolution

**Reconstruct and sample.** Rendering is kernel evaluation at the target positions (Ψ_d); sampling reads the reconstruction at the leaves (Φ_d). The round-trip Φ_d ∘ Ψ_d is the identity (verified to 9×10⁻¹⁶). The kernel has effective locality, giving a constant-time-per-pixel property in the sampled regime and a full-domain fast path when the whole signal is rendered at once.

**Merge, blend, scale, rotate.** Any linear combination is coordinate-wise arithmetic on the arrays, exact by the linearity of Ψ_d: additive merge A+B, weighted crossfade wA+(1−w)B, scalar scaling (the band byte shifts to match), and the combination-law rotation, which commutes with the coordinate change. No equation is derived and no algebra performed; one adds the vectors.

**Two drawings are lined up first.** The arithmetic is exact, but it pairs leaf k of one outline with leaf k of the other, and where an outline starts and which way round it goes are accidents of the file. A program blending two outlines first turns the second to the start, and to the direction, that brings its leaves nearest the first's, both held about their middles. That is one search over N starts and two directions. Leaves blended without it mostly make a tangle (below).

**Two drawings blended, measured (25 December 2026).** Every closed outline of five open icon and emoji sets that has some shape to it was sorted into smooth ones and ones with corners, and 60 pairs of each drawn by lot. The same pairs went to the browser's own blending of SVG paths, to the two usual libraries as they come, and to TVF files of 128 leaves, lined up and blended. The script, its predictions and its output are `tools/measure-blending.mjs` and `.txt`.

| Smooth pairs, pairs with corners | Blended at all | Lies over itself on the way | A drawing and a changed copy saved by another program: halfway outline off by | Leaves called the better, side by side |
|---|---|---|---|---|
| SVG, by the browser | 0%, 0% | | blends 3%, 5% of them | |
| flubber | 100%, 100% | 0%, 20% | 1.0%, 3.1% | 99%, 75% |
| flubber, its points closer | 100%, 100% | | | 63%, 34% |
| GSAP MorphSVG | 100%, 100% | 12%, 32% | 4.3%, 7.8% | 88%, 73% |
| TVF, 128 leaves | 100%, 100% | 0%, 18% | 0.9%, 3.1% | |
| Corners kept (§2.9), the drawing tool's own morph | 100%, 100% | 2%, 15% | 0.3%, 0.4% | not asked |

- **SVG by itself does not blend two drawings.** The browser needs the two paths to have the same commands, one for one. Where they do, one drawing and the same drawing stretched, it is exact, and the leaves are not: 0.9% off on smooth outlines and 2.8% with corners, since evenly placed leaves slide along an outline when it is stretched.
- **The leaves are level with flubber.** They were called better far more often than flubber as it comes, but that was flubber's setting: it spaces its points widely, and its edges came out a little rough. With its points closer the judge was even (48%, 95% interval 39 to 57), taking the leaves a little more often on smooth pairs and less often where there are corners. The two do nearly the same thing.
- **They do better than GSAP's MorphSVG** as it comes, on both kinds.
- **Several drawings mix to one answer.** Three outlines in equal parts come to the same shape in whatever order they are mixed. The libraries take two at a time, and mixed in two orders they came out 2 to 6% (flubber) and 10 to 14% (GSAP) of the size apart.
- **A morph needs no code to play.** Two outlines read as TVF, lined up, and written out as SVG paths with the same number of points are blended by the browser alone, and its frames are TVF's to 0.003% of the size. The same leaves are 3 to 4 times as long as text as the drawing's own path.
- **Corners kept as structure (§2.9) blend well once they are matched.** This is the drawing tool's own morph, which blends corners and curve handles instead of leaves. At first it was called worse than flubber's (better 37% of the time): where one shape had fewer corners it was given more wherever its edges were longest, and corners were paired by counting round. Now the two outlines are matched along their lengths first, by where each place is and which way the line heads there, and an edge gets a corner only opposite one of the other shape's. On the same pairs it is called better than the morph before it 88% of the time (95% interval 81 to 94), than flubber as it comes 81% (72 to 88), than flubber with its points closer 61% (51 to 70) and than MorphSVG 89% (83 to 95). A drawing saved again by another program comes out nearer the true halfway outline than with any of the others. It was not held against the leaves side by side. And it is a gain of the matching, not of the format: it works on corners and curves as SVG has them.

Limits: stills side by side, not motion; one language model as the judge; the libraries as they come, but for the one setting; one outline at a time, without holes; and smooth outlines, which suit TVF best, are rare in these sets, 136 usable against 3,119 with corners.

**Edit.** A coefficient edit is local — it affects the reconstruction near its leaf and leaves the rest untouched — and decomposes exactly as baseline plus a sparse delta. This is the composite-model workflow: keep a baseline and carry anomalies the baseline misses as hand-placed perturbations on individual leaves, which the Bridge keeps continuous, exact at the edits, and local. A drawn shape is saved so too: its baseline is its corners and curves, and the delta is the leaves that were pushed (§2.9, "Leaves pushed").

**Refine and coarsen.** Refinement N→2N re-reads the presentation at the 2N new leaf positions — which *interleave* with the old ones; no old leaf position survives (corrections log C-1, Tangent Bridge algebraic form §3.4: successive lattices are disjoint) — and the coarse content re-embeds **exactly** by the band nesting V_N = B_N ⊂ B_{2N}, now proved (character indices), previously verified (8×10⁻¹⁵). The corrected slogan is operational: **positions interleave, content nests** — refinement is a lossless re-read, not a retention of old atoms plus insertions, and implementations that copy old coefficients forward instead of re-evaluating are wrong by construction. Coarsening down-samples to fewer leaves. Refinement can be local — placed where the aliasing signature flags unresolved content — so resolution is a per-region dial.

### 5.2 Read from the array — analysis

**Energy** is Σc² times the leaf spacing — Parseval on V_N, now *proved* as finite character orthogonality (Tangent Bridge algebraic form, Theorem 4.7(4)) rather than inherited: the band basis has Gram diag(N, N/2, …, N/2, N) over the leaves. In the leaf basis the Σc² formula is unaffected; an implementation computing energy in the *character* basis must carry the doubled weight on the two extreme modes (constant and top sine) or it is wrong by exactly a factor of 2 there. **Differentiation** at the leaves is a fixed linear map on the coefficients — slope without leaving the discrete coordinate. **Any bounded functional**, including the value of the presentation at an arbitrary query point, is a fixed linear combination of the leaves. The **band byte** gives the signal's scale in O(1) as the IEEE-754 exponent (the rung). The **shape** is human-legible directly: equal values read as flat, alternating as oscillation, one-large as a spike. And the **aliasing signature** — content that samples to a lower mode than it carries — is a positive diagnostic for under-resolution, and simultaneously points to where density should be added. The signature now has a closed form: on the lattice ζ^N = −1, so mode N/2 + r folds to −(mode r − N/2) — fold-down with a sign — and the canonical invisible content is the even top character X_N/Q^{N/2}, which every atom reads as exactly zero. That mode doubles as a **decoder test vector**: encode it and every coefficient must be 0 (§8).

### 5.3 Diff — two meanings, both native

Diff deserves its own note because the word means two different useful things here, and TVF supports both. **Numeric diff** is the residual signal A−B, itself a TVF signal (exact, 4×10⁻¹⁶): the difference of two curves, ready to reconstruct, inspect, or version — the natural tool for comparing signals or measuring a correction. **Text diff** is the version-control kind: editing one leaf changes *exactly one token* in the file, so the format is line-diffable and a signal's edit history supports blame, merge, and per-leaf history the way source code does. The first is an operation in signal space; the second is an operation in text space; the same file affords both.

### 5.4 Validate — the points as oracle

The coefficients are ground truth against which any candidate closed form is checked by evaluation rather than trusted by derivation. When a merged or fitted equation is uncertain, sampling it at the leaves and comparing to the stored coefficients catches a wrong candidate immediately (a wrong merge guess was caught at error 0.14) and confirms a correct one to machine precision. The discrete coordinate is both the site of the operation and the test set for any equation later written to summarize it.

### 5.5 Inherited from text — tooling

Because the file is whitespace-separated numbers, it **parses** in any language with a split, **filters** through standard text utilities (grep for a band, awk for the band column, head/sort for slices), and **drops into version control** as ordinary text — the diff, blame, and merge of §5.3 with no format-specific tooling. This tier is not engineered; it is inherited, and it is precisely what a closed form (which cannot be blamed for a one-leaf change) and a compressed binary (which cannot be grepped) lack.

### 5.6 Level-of-detail from one master (validated)

A single TVF master rendered across a field of instances, with each instance's band set by viewing-geometry clarity (depth × tangent cull), generates the full band ladder (silhouette → full detail) from the one master with nothing precomputed per level. This inverts the mipmap model: **bands are produced by observation, not authored.** Demonstrated end-to-end on an imported 32-leaf contour (`chess_trillion_2d_pawn.html`). Content-kind band floors are required and verified: open signals K ≥ 1, closed contours K ≥ 4 (below which a closed contour collapses to a degenerate sliver).

### 5.7 Scope

The exact operations of §5.1 are exact for in-band content; above the bandwidth horizon, merge and refine approximate and aliasing intrudes, the same limit that governs the format throughout (§1.3). "Merge" is exact for *linear* combination — a product of two signals spreads modes and may exceed the working resolution, which is exactly the case the oracle of §5.4 exists to catch.

---

## 6. AI consumption

**What AI sees:** the coefficients as text — readable, reasonable-about,
emittable. **What AI can do:** read, edit, and generate TVF directly; a
multi-modal model sees one coefficient format across modalities. A shape's
leaves are places on its outline, and models with no training in TVF answer
questions about them and edit them (measured below). **What AI cannot do without
further training:** interpret the coefficients of a sound or a picture as
perceptual content (that requires learning the cascade representation; not
measured). **Contamination
note:** training on codec-delivered media injects JPEG/MP3 artifacts; TVF's
value as a training format is that it carries the cascade representation
without them. Empirical training results are not yet measured — this is
structurally enabled, not demonstrated.

**What the text costs a model, measured (3 November 2026).** 73 outlines from the
drawing tool's library, each written as leaves and as an SVG path to the same
accuracy, 0.5% of the figure's size, and counted by a standard tokenizer
(o200k_base):

| Outlines | TVF tokens against SVG's, median |
|---|---|
| Smooth (12) | 0.63 |
| With corners (61) | 4.28 |
| All (73) | 3.42 |

At 0.1% the gap over all of them is 11.8, and 7 did not get there within 1,024
leaves. The two formats pay for different things: leaves for how fast the outline
turns, a path for how many corners it has. Round a polygon's corners to a tenth
of its size and the leaves become the shorter text.

Mistakes were tried too, 20 of each kind on every outline, counting a shape as
broken when it moved by more than 5% of its size:

| Mistake | Leaves broken | SVG path broken |
|---|---|---|
| One token lost | 51% | 89% |
| One number wrong | 71% | 49% |
| Every number a little off | 0% | 0% (absolute path), 10% (relative) |

So as text for a model, leaves suit smooth outlines. For outlines with corners a
path is several times shorter. The leaves were written alone: corners carried
beside them (§2.9) were not measured. No model was asked anything in that test.

**What a model makes of it, measured (25 December 2026).** Language models were
given shapes as text alone and asked questions with known answers: how wide the
shape is, where its highest point is, how many parts stick out, and whether each
of two spots is inside it. The shapes were new, made for the test, with 3 to 8
parts, half of them smooth and half with corners. Each was written four ways, to
the same accuracy (0.5% of its size, whole numbers). Two of the ways are leaves:
as TVF writes them, all the x's and then all the y's, and with each x beside its
y. The models were Claude models of three sizes, with no tools. The script, its
predictions and its output are `tools/measure-reasoning.mjs` and `.txt`.

Answering straight off, with no working (48 shapes, right answers over the five
questions):

| Written as | Middle model: smooth, with corners | Largest model: smooth, with corners |
|---|---|---|
| TVF | 68%, 54% | 93%, 85% |
| Leaves, each x beside its y | 67%, 69% | 93%, 91% |
| SVG path | 79%, 81% | 98%, 97% |
| Plain list of points | 74%, 73% | 98%, 93% |

The path was ahead of TVF by 19 points with the middle model (95% interval 13 to
25) and by 8 with the largest (5 to 12), and ahead of the leaves in pairs by 12
and by 5. With the largest model nearly all of the gap is in counting the parts
that stick out; with the middle one it is in every question but the width. The
width is what TVF did best at: on smooth shapes both models had it right every
time, all the x's standing in one row.

With room to work it out (24 shapes), the middle model was right 98 to 100% of
the time on every form, and what differs is how much it had to write to get there
(tokens, median):

| Written as | Smallest model: smooth, with corners | Middle model: smooth, with corners |
|---|---|---|
| TVF | 3,971, 6,122 | 841, 1,439 |
| Leaves, each x beside its y | 2,784, 2,482 | 554, 573 |
| SVG path | 5,477, 2,018 | 1,250, 595 |
| Plain list of points | 2,591, 2,093 | 571, 589 |

The smallest model was right 85% of the time on TVF, 93% on the leaves in pairs,
97% on the path and 93% on the list.

Asked to write the shape again a fifth wider, the middle model got 23 of 24 right
as TVF, 21 as pairs, and all 24 as a path and as a list.

- **TVF is not easier for a model to reason about than SVG.** Straight off it is
  harder, on smooth shapes and on shapes with corners. With working, a smooth
  shape takes less writing as leaves than as a path, and one with corners takes
  more than twice as much.
- **What helps on smooth shapes is not TVF's own.** A plain list of points takes
  as little working as the leaves in pairs, and straight off it did better.
- **To show leaves to a model, put each x beside its y.** They are the same
  numbers and the file need not change. The working fell by 38% and by 50% with
  the two models, and the smallest model got more right.

Limits: one maker's models; one closed outline at a time; the corners not carried
as structure (§2.9). SVG paths are common in what models are trained on and TVF
is not, which may be part of the path's lead; no model was trained on TVF for
this. A first try at the straight-off questions is in the output too and is not
used: told not to think, the models did so anyway in 230 of 384 calls, more on
some forms than on others.

**What a model writes from nothing, measured (25 December 2026).** The same three
sizes of model were given words and no shape to copy, and asked for the outline
as text: as a TVF file, as the same leaves with each x beside its y, as an SVG
path, and as a plain list of points. They chose how many points to use, and could
work it out first. Of the 48 shapes, 24 were described exactly ("a star with five
points, the tips 400 from the centre") and count as right when nowhere more than
2% of their size out. The other 24 were everyday things, such as a fish, a key and
a guitar. Each was drawn as a black silhouette, and the largest model, not told how
it was written, had to say which of the 24 it was. The script, its predictions and
its output are `tools/measure-writing.mjs` and `.txt`.

Right as described, and known for what it is:

| Written as | Smallest model: described, things | Middle model: described, things | Largest model: described, things |
|---|---|---|---|
| TVF file | 67%, 88% | 92%, 79% | 100%, 100% |
| Leaves, each x beside its y | 96%, 96% | 92%, 100% | 100%, 100% |
| SVG path | 92%, 92% | 100%, 100% | 100%, 100% |
| Plain list of points | 100%, 100% | 96%, 100% | 100%, 100% |

What it had to write to get there (tokens, median, working included):

| Written as | Smallest model: described, things | Middle model: described, things | Largest model: described, things |
|---|---|---|---|
| TVF file | 4,243, 3,700 | 1,078, 1,062 | 982, 1,227 |
| Leaves, each x beside its y | 2,067, 1,976 | 795, 718 | 810, 941 |
| SVG path | 606, 1,173 | 210, 349 | 209, 360 |
| Plain list of points | 1,081, 1,575 | 403, 472 | 640, 445 |

- **A large model can write TVF from nothing.** Its 48 files all opened and were all
  right. The bar set beforehand asked the same of the middle model, 90% on both kinds
  of shape, and it missed that on the things.
- **What goes wrong is the counting.** A file says how many points it has before
  it gives them, and then gives them twice, the x's and the y's. In 26 of the two
  smaller models' 96 files the three did not agree. All ten of the described shapes
  they missed are among those 26, and so are all five of the things the middle model
  missed. With each x beside its y there is nothing to count.
- **The reader was hard on a miscount.** It refused a file with too few values in a
  row (14 of the 26). One with too many it opened, dropping the extra values without a
  word (12), and part of the outline was gone. The figures above are with that reader.
  It has since been changed to go by the rows (§2.1). Given the same 26 files, it opens
  the 8 whose rows agree, all of them whole, and refuses the 18 whose rows do not, saying
  how long each is. That is more refusals than before. The described shapes come to 67% and
  96% for the smaller two models, and the things to 83% and 71%, the judge having been
  able to name some of the torn ones.
- **SVG made the better drawing.** Shown the two side by side, both ways round, the
  largest model preferred the TVF drawing 25% of the time for the smallest model's
  (95% interval 8 to 42), 6% for the middle one's (0 to 17) and 10% for its own (2 to
  21). Leaves ripple along straight sides and round off corners.
- **The leaves themselves are not the trouble.** In pairs they were right as often as
  SVG, within what 48 shapes can show. They still cost more to write: shape by shape,
  1.4 to 3.4 times SVG at the median, where the TVF file took 2.6 to 6.5. The pairs
  were not judged side by side.

Limits: one maker's models, and one of them the judge; one closed outline at a time;
the corners not offered as structure (§2.9), which might mend the ripples; SVG
common in what models are trained on and TVF not. Nobody asked for a picture or a
sound.

---

## 7. Operating envelope

Assumes the recommended cascade configuration per content class. Single-level
encoding caps 30–50 dB below these and is the wrong setting above mid-quality.
Recordings and photographs are the exception: there the leaves run out before the
precision does, and one level is enough (below).

| Content type | TVF (cascade) | Recommended (N, L) | Use TVF? |
|---|---|---|---|
| Smooth, the end meeting the start (outlines, peaks on a flat ground) | 84–88 dB @L=2, 119–135 dB @L=3 | 128, 2–3 | Yes — native, archival |
| Smooth, open (steps, growth, drift) | leaves placed by the chord (§3): 81–94 dB @L=2, 125–137 dB @L=3. As the format is written: 18–43 dB | 128, 2–3, by the chord | Yes, with `ends:chord` (§2.11) |
| Instruments and voices, recorded | exact; at half the leaves, mirrored, instruments 43–62 dB, voices 20–28 | a leaf on every sample, 1 level, 5 digits | As text only: FLAC is exact and smaller (below) |
| Kinks and cusps (Lipschitz, Hölder) | 65–69 dB on a kink, 42–46 on a cusp, about level with Lanczos; open and as the format is written, 32–35 | 256, 3 | Mid |
| Photographs, natural scenes | 26–39 dB, median 33 (segmented) | 128 to 160 in 256 pixels, 1 + segmentation | As text only: PNG is exact and smaller (below) |
| Struck sounds, sharp transients, recorded | exact; at half the leaves 2–32 dB, median 23 | a leaf on every sample, 1 level, 5 digits | As text only, the same |
| Images with text / UI | −2 to −6 dB vs PNG | — | No (use PNG) |
| Near-Nyquist / chirp | −40 to −50 dB | — | No (FFT-based) |
| Noisy (>5%) | degrades | regularize first | Conditional |

**Measured on smooth curves (25 December 2026).** Earlier versions gave +40 to
+60 dB over Lanczos on smooth content, with no curve or setting recorded. These are
new runs, on 14 curves given by formulas. `tools/measure-smooth.py` holds the method
and `tools/measure-smooth.txt` what it printed. Every way of drawing has the same
number of values. TVF's are kept in its 8-bit arctan levels, and the others' are not
rounded at all. dB over Lanczos-3, lowest and highest:

| Curves | Leaves placed | N = 64, L = 2 | N = 128, L = 2 | N = 128, L = 3 |
|---|---|---|---|---|
| End meets start (5) | as the format is written | +32 to +38 | +26 to +33 | +65 to +77 |
| Open (6) | as the format is written | −41 to +3 | −44 to +1 | −44 to +1 |
| Open (6) | evenly, with the mirror image | +1 to +32 | +1 to +27 | +1 to +45 |
| Open (6) | by the chord projection (§3) | +30 to +53 | +22 to +45 | +65 to +88 |

- **What decides it is the ends.** The format's leaves go evenly round a circle, so a
  row's end is made to meet its start. On an outline it does. On a step or a rising
  curve that is a jump, and no level removes it.
- **The chord projection takes the jump away.** The curve is held with its mirror
  image, with the leaves gathered towards the ends. On all 11 smooth curves it is
  ahead of Lanczos at every setting tried. A row held so
  carries `ends:chord` (§2.11). The curve has to be known at those places, which
  samples at even steps do not give.
- **It is a classical gain.** Where the end meets the start this is interpolation by
  Fourier's series, and by the chord it is Chebyshev's (§3). What TVF adds is the
  text. Against a cubic spline, a better rival than Lanczos, three levels at N = 128
  are ahead on 4 of the 5 closed curves and 3 of the 6 open ones (by the chord). Two
  levels stop at 80 to 95 dB, and with them the spline is ahead on all 11 at N = 128
  and on 8 of 11 at N = 64.
- **At a kink nobody gains.** TVF, Lanczos and the spline are within 10 dB of each
  other, once an open row's ends are seen to.

These are formulas. Nothing measured by an instrument was tried here; recordings and
photographs are below.

**Storage.** One signal at archival fidelity (N=128, L=3) is ~700–1300 bytes
gzipped. On recorded sound, exact, TVF gzipped is 1.3 times the 16-bit samples
themselves and 2.4 times FLAC (medians over 24 recordings, below). It is smaller
than the same samples as 32-bit floats (0.65) and as plain text (0.30). TVF is a
representation, not a delivery codec: its case is architecture (editability,
resolution-independence, content-agnosticism, text access), not bytes. FLAC
remains the byte-efficient choice for lossless storage.

**Measured on instruments, voices and struck sounds (25 December 2026).** Earlier
versions gave figures for instruments, voice and sharp transients with no file or
setting recorded. These are new runs, on 24 recordings that never went through a
lossy format: nine instruments and eight struck things (University of Iowa Musical
Instrument Samples) and seven voices (CMU ARCTIC), up to 2 s of each.
`tools/measure-audio.py` holds the method, with what was expected written before the
run, and `tools/measure-audio.txt` what it printed. Figures are medians, lowest to
highest in brackets. dB is the sound's energy over the error's.

| What earlier versions said | What the recordings gave | |
|---|---|---|
| Instruments and voice: 67 to 76 dB at N = 128 to 256, L = 2 to 3 | 27 dB (19 to 40) at N = 128, 30 dB (19 to 42) at N = 256. None of 16 reached 67, nor did any measured against its loudest sample | withdrawn |
| Sharp transients: a plateau at 19 to 25 dB | A plateau, yes. Its height is the sound's own: 2 to 32 dB, median 23, and none of the 8 inside 19 to 25 | figure replaced |
| Each level takes 40 to 45 dB off the error (§4.3) | With a leaf on every sample, 43, 44 and 45 dB, and three levels give every 16-bit sample back | held there |
| Gzipped, a tie with FLAC at 5 digits, about 2 times FLAC at 8 | 2.36× (1.00 to 4.32) and 2.84× (1.01 to 5.61). Of 24 clips one ties at both, the castanets, and it is very faint | withdrawn |
| Gzipped, smaller than 16-bit samples, 32-bit floats and plain text | 1.31×, 0.65× and 0.30× | withdrawn for 16-bit samples |
| No separate resampling pass (§1.2) | Level with a very good resampler at half the numbers, within 1 dB, in the median, by one mirrored row or by mirrored frames. 22 dB behind on instruments as the format is written | held, mirrored |

The first two lines use frames of two samples for every leaf (§4.1's M = 2N). The
next three put a leaf on every sample.

- **For recorded sound, put a leaf on every sample.** Five digits then give every
  16-bit sample back, on one level. Seven leaves for every eight samples is not
  enough for 67 dB on most: 4 of the 16 instruments and voices reach it, against
  all 16 with a leaf on every sample.
- **As the format is written, the cuts are what is lost on instruments.** A row's end
  is made to meet its start, and that jump alone leaves the error about 30 dB down
  on most of them: 95% of it lies within 8 samples of a cut. Nobody was asked to
  listen, but an error there is a click at every cut.
- **Held with its mirror image, a frame has no jump.** Instruments go from 32 to
  54 dB at the same leaf count. The photographs said the same. Such a row
  carries `ends:mirror` (§2.11).
- **Voices and most struck sounds are lost for another reason.** What is missing is
  above a quarter of the sampling rate, where half as many leaves as samples cannot
  reach, and no level adds it. As the format is written, the second and third levels
  add 0.1 dB or less in the median, and make the text 2.5 and 3.9 times as long.
- **Packed, a recording's leaves are an ordinary sound file.** With a leaf on every
  sample the leaves are the samples, and packing them without loss is writing the
  FLAC. With half as many it is a file at half the sampling rate: 0.55× the FLAC,
  and 0.20× the same leaves as text.

On recorded sound, as on photographs, TVF keeps what it is for: it is text, and its
rows are drawn at any rate as well as a resampler draws them. It saves no bytes over
the file that does the same job.

**Measured on four clips at one level (3 November 2026).** These are earlier
runs with a simpler encoder: 2 s clips, single-level, in frames of 1,024
samples, each frame given the fewest leaves that met the target. Sizes are
against FLAC's audio alone, without its header and padding. "Text" is the leaves
as decimal text, gzipped; "packed" is the same leaves predicted and Rice-coded, as
FLAC codes samples.

| Clip | Form | 40 dB | 60 dB | 16-bit floor |
|---|---|---|---|---|
| Snare, from a lossy source | text | 1.69× | 2.41× | 3.48× |
| | packed | 0.58× | 0.87× | 1.26× |
| Trumpet, from a lossy source | text | 0.98× | 2.20× | 3.27× |
| | packed | 0.43× | 0.98× | 1.44× |
| Film score, percussive, lossless source | packed | 0.07× | 0.27× | 1.97× |
| Film score, tonal, lossless source | packed | 0.39× | 1.02× | 1.38× |

- **Recorded audio makes the round trip.** Every target was met on every clip, the
  snare's attacks included, once a frame could take as many leaves as samples. A
  frame that takes them all has to store its invisible mode (§5.2) as well, or it
  cannot be written exactly.
- **The text is what costs.** Packed, the same leaves are 0.34 to 0.44 of the
  gzipped text.
- **FLAC still wins where it counts.** At the 16-bit floor even the packed leaves
  are larger than the lossless file. Made lossless, by adding the remainder, the
  best was 1.10× and 1.11× FLAC on the film score, and the leaves gave almost none
  of that: the samples alone, packed the same way, did as well.
- **Against Opus, by two perceptual measures and no listeners.** On the tonal
  passage Opus was far ahead: the leaves needed 2.5 times its bytes to match it at
  128 kb/s. On the percussive passage, a low and loud opening, the leaves were
  ahead by both measures from about 6.5 to 11 KB; at 5.4 and 6 KB the measures
  disagreed. One passage of each.

The tie with FLAC was not met by this encoder as text either. The cascade does not
change that: the runs of 25 December, above, include it.

**Measured on photographs (24 December 2026).** Earlier versions gave figures for
"real photographs" with no file or setting recorded. These are new runs, on the 24
photographs of the Kodak Lossless True Color Image Suite (768 × 512, 24 bits, from
film scans). `tools/measure-photos.py` holds the method, with what was expected
written before the run, and `tools/measure-photos.txt` what it printed. Every
channel of every row is one signal. Figures are medians, lowest to highest in
brackets.

| What earlier versions said | What the photographs gave | |
|---|---|---|
| Rows come back exactly at the pixels | Every 8-bit value, and 3 digits are enough. True of any interpolating kernel (§1.1) | held |
| 0 to 2 dB behind Lanczos | Level: ahead by 0.03 to 0.14 dB in the median, at 1/2, 1/4 and 1/8 of the pixels | no gap found |
| 30 to 35 dB at N = 128, L = 2, segmented | 33.4 dB (26.0 to 39.1); 15 of 24 inside the range | held in the median |
| Looks as good as JPEG at quality 85 to 90 | JPEG 65 by one measure, 77 by the other, at that setting | withdrawn |
| 1.3 to 1.5× PNG, gzipped | Exact: 2.15× (1.91 to 2.51) in 8 digits, 1.65× (1.45 to 1.86) at its shortest. At N = 128, L = 2: 3.36× (2.54 to 3.88) | withdrawn |

A segment here is 256 pixels, two for every leaf (§4.1's M = 2N). JPEG is matched by
SSIMULACRA2 and by SSIM, in steps of 5; no people were asked.

- **The second level buys nothing here.** It adds 0.01 dB and makes the text 2.4
  times as long. What is missing at 128 leaves is detail finer than the leaves, and a
  cascade level adds precision, not detail. For a photograph the numbers belong in
  more leaves.
- **Cutting a row into segments leaves a line at each cut,** since each segment's
  right end is made to meet its left. Holding each segment with its mirror image
  (§3's chord projection, with the leaves left evenly spaced) removes it: the match
  rises from JPEG 65 to 75 by SSIMULACRA2, and from 77 to 82 by SSIM, at the same
  leaf count. Such a row carries `ends:mirror` (§2.11).
- **JPEG 85 is reached at five leaves for every eight pixels,** mirrored, one
  level: JPEG 85 by SSIMULACRA2, 92 by SSIM. As text that is 1.69× PNG in 8 digits
  and 1.16× as 8-bit whole numbers, for a picture PNG holds exactly.
- **Packed, a photograph's leaves are an ordinary image file.** With a leaf on every
  pixel the leaves are the pixels, and packing them as a lossless image is writing
  the PNG. With fewer leaves it is a smaller picture saved without loss: at five
  eighths, 0.48× PNG and 3.7× JPEG 85, against 1.16× PNG as text. So packing
  saves more than half there, and ends where image files already are.

On photographs, then, TVF keeps what it is for: it is text, and its rows enlarge 2 to
8 times as well as Lanczos enlarges them. It saves no bytes over the image file that
does the same job: PNG when exact, and JPEG when not, wherever JPEG up to quality 95
could match its looks. This is one set of photographs, all from film scans.

---

## 8. Reference implementation

Encoder: forward transform, band extraction, arctan quantization, text
emission with `#meta` tags. Decoder: parse header/meta/rows, kernel decode
(summing cascade levels), render at target resolution. Reference
implementations are browser JavaScript; production GPU shaders are planned,
not built. Test surface: R1 round-trip at leaves, R2 on pathological content,
R5 off-leaf leakage, cascade fidelity per level, `#meta` roundtrip.

**Exact oracle and canonical test vectors (new).** Because the kernel
identities are integer-polynomial, the regression floor can be exact rather
than 10⁻¹⁵: an exact-rational reference decoder (pair powers over ℚ, or the
companion verification scripts' companion-trace arithmetic) gives
partition-of-unity and δ_jk as *identities to hold*, not tolerances to meet.
Three canonical vectors, all theorem-backed: (i) **the invisible mode** —
encode X_N/Q^{N/2}; every coefficient must be exactly 0 (aliasing theorem);
(ii) **the band Gram** — leaf-evaluate the band basis; the Gram must be
diag(N, N/2, …, N/2, N) (discrete Parseval); (iii) **the home sum** — the
decoder's Lebesgue function at home must equal (2/N)·Σ 1/τ_k over positive
leaves, which is also the measured amplification peak (verified at machine
precision to d = 9). Any drift in these three localizes a kernel bug faster
than SNR regression does, because each is an identity with a proof attached.

**Built (6 October 2026).** The three vectors run against the drawing tool's own
decoder, its leaf positions, kernel and evaluator, at N = 8 … 1024 (the lab
`draw.html?lab=vec`, and a step of the repository's smoke test). In float64,
"exactly" is to rounding:

| N | (i) invisible mode, worst leaf | (ii) band Gram, worst entry ÷ N | (ii) band modes presented between leaves | (iii) home sum (2/N)·Σ 1/τ_k |
|---|---|---|---|---|
| 8 | 2.8×10⁻¹⁵ | 5.4×10⁻¹⁶ | 2.3×10⁻¹⁵ | 1.847759 |
| 32 | 8.8×10⁻¹⁵ | 1.3×10⁻¹⁵ | 1.1×10⁻¹⁴ | 2.727778 |
| 128 | 4.3×10⁻¹⁴ | 4.2×10⁻¹⁵ | 5.1×10⁻¹⁴ | 3.610161 |
| 512 | 1.9×10⁻¹³ | 1.4×10⁻¹⁴ | 2.0×10⁻¹³ | 4.492693 |
| 1024 | 3.8×10⁻¹³ | (not run; O(N³)) | 3.1×10⁻¹³ | 4.933964 |

- **(i)** is read twice: by cosine, and trig-free as Re[(1+is)^N]/(1+s²)^{N/2}
  at the leaf slopes; the column is the worse of the two. On a grid half a leaf
  off (the even nodes 2πk/N), the same mode reads ±1 at every point.
- **(ii)** also checks the decoder. Every band mode, the visible top mode
  sin(Nθ/2) included, is sampled at the leaves and presented between them
  exactly.
- **(iii)** equals the Lebesgue function at home to 10⁻¹⁴ relative. No point of
  the cell reads higher, on a 401-point grid across it. The values are the
  Lebesgue constants the spectral companion publishes (§19.3: 1.848, 2.728,
  3.610, 4.493), and every one clears the proved floor (√2−1)d/2.

The vectors are worth what they catch. Two deliberate decoder bugs were
planted and both fail by O(1), not by a drift:
- **Leaves half a leaf off:** the invisible mode reads 1, and the Gram is off
  by N.
- **The odd-N kernel used at even N:** the home sum reads 2.287 at N = 8,
  against 1.848.

**The exact reference decoder (6 October 2026).** It needs no rational
arithmetic at all, only integers, because N is a power of two.

**The ring.** Put ζ = e^{iπ/2N}. Then:
- ζ^{2N} = −1, and x^{2N} + 1 is the cyclotomic polynomial of order 4N,
  irreducible over ℚ;
- so 1, ζ, …, ζ^{2N−1} are linearly independent, and an element of ℤ[ζ] is
  zero exactly when its 2N integer coefficients are.

**The lattice.** Every angle the format uses is a power of ζ:
- the leaves θ_k = (2k+1)π/N are ζ^{2(2k+1)};
- their half-angles are ζ^{2k+1};
- home and the other midpoints are ζ^{4j}.

**The kernel.** It is a trigonometric polynomial,
2N·K_N(φ) = 2 + Σ_{m<N/2} 2·2cos mφ + 2cos(Nφ/2), with 2cos(eπ/2N) = ζ^e + ζ^{−e}.
So at a lattice angle it is a vector of small integers: no division, no
square root, no transcendental. Each identity is then an equality of integer
vectors.

Run in the drawing tool (`draw.html?lab=exa`, and a smoke-test step) at
N = 8 … 1024. Every integer stays inside 2^53, so ordinary JavaScript numbers
hold them exactly:

| check | as an identity in ℤ[ζ] | result |
|---|---|---|
| R2 | 2N·K(θ_j − θ_k) = 2N·δ_jk, every pair | exact, N = 8 … 1024 |
| partition of unity | Σ_k 2N·K(φ − θ_k) = 2N at a leaf, at home and at both quarter points (a shift by one leaf covers every other lattice angle) | exact, N = 8 … 1024 |
| (i) invisible mode | ζ^{N(2k+1)} + ζ^{−N(2k+1)} = 0 at every leaf; nonzero at every even node | exact, N = 8 … 1024 |
| (ii) band Gram | Σ_k b_i b_j = diag(N, N/2, …, N/2, N), each basis value scaled into ℤ[ζ] (2, 2cos, 2i·sin) | exact, N = 8 … 256 |
| (iii) home sum | N·K(−θ_k)·sin(θ_k/2) = (−1)^k cos(θ_k/2) at every leaf, so Σ_k \|K(−θ_k)\| = (2/N)·Σ 1/τ_k term by term | exact, N = 8 … 1024 |

**The oracle.** Seeded integer leaf data in [−1000, 1000] is decoded exactly
at nineteen lattice angles per N:
- each result is real (the element equals its own conjugate, v_e = −v_{2N−e});
- at the leaves it is the data;
- read once in float and compared, the float decoder (`tvf.evalAt`) agrees
  with it to 7×10⁻¹⁴ of the data scale or better, at every N.

**What it caught, and what it could not see.** Two planted bugs:
- **The odd-N kernel in the float decoder:** off the exact one by 0.12.
- **The top mode at full weight** (cos(Nφ/2) counted twice): R2 fails.

The partition of unity and the home identity both pass that second bug, and
rightly. On an even number of odd nodes the top cosine sums to zero, and it
is zero at every leaf seen from home, so its weight is invisible to both.
Only R2, which looks at one kernel at a time, sees it. Of the four
interpolation identities, R2 is the one a decoder's Nyquist handling must be
tested against.

---

## 9. Status

**Proved (upgraded from validated) — Tangent Bridge algebraic form:**
R1/R2 and partition of unity as integer-polynomial identities; lossless
refinement (band nesting B_N ⊂ B_{2N}; the positional claim corrected — atoms
interleave, C-1); discrete Parseval with explicit Gram; the aliasing identity
and the invisible mode; R3's constant bounded two-sidedly from the pair
algebra ((√2−1)d/2 ≤ Λ ≤ C(d+1)); the amplification peak located at home
with Λ = (2/N)·Σ 1/τ_k (equality verified to d = 9; the closed form presumed
classical pending cite-check — the pair-algebra provenance is the claim;
observer-court midpoint-maximality step open).

**Operationally validated:** R1/R2/R5 to machine precision; R3 as a loose
upper bound (class-dependent constant, now bracketed by the proved bounds); cascade SNR decay 2^{−r(ν+1/2)} to
within 0.01 across ν ∈ [0.5, 5]; Gibbs constant 0.1411 and ringing envelope;
arctan ≈ 14-bit-linear; cascade precision extension (~40–45 dB/level to the
floor); TVF.gz smaller than 32-bit floats and plain text at equal fidelity (not than
16-bit samples of recorded sound, §7); encoder/decoder
roundtrip with meta tags to 0.01 dB; master-and-reconstruct LOD from one
contour; closed-contour band floor (K ≥ 4).

**Decoder test vectors (§8), built 6 Oct 2026:**
- **What:** the invisible mode, the band Gram and the home sum, run against
  the drawing tool's decoder at N = 8 … 1024.
- **Result:** all three hold to rounding, and the home sums are the published
  Λ_N.
- **Do they catch bugs?** Yes: a half-leaf shift and a wrong-parity kernel
  each fail them by O(1).
- **Then exact:** the exact reference decoder holds them to the last bit,
  with R2 and the partition of unity, as equalities in ℤ[ζ] (N = 8 … 1024;
  the Gram to 256). The float decoder agrees with it to 7×10⁻¹⁴.

**Depth (§2.8), measured 5 Oct 2026:** depth held in concatenated TVF documents
with `#meta address`, no new syntax; round trip to 2.3×10⁻⁷ of the departure;
at equal value count, better than breadth alone on 24 of 24 library shapes
(18× to about 5×10⁴). A depth reader outside the drawing tool, in the
gallery's inspector (6 Oct): level 3 within 4.8×10⁻⁶ of the departure on the
closed-form example. Entering octaves only where needed (6 Oct): at τ = 10⁻⁶
of the departure, 79 to 244 sweeps (median 127, against 518) with the miss
held to about τ where level 3 is reached. The walls (7 Oct): over the whole
range every file so far missed by up to 15% in bands at the walls between
octaves, because a sweep is flat at its walls. Rows chosen to leave flat
residuals there, with children out to ±12 entered where needed, hold every
library shape to 10⁻⁵ over the whole range (317 to 1,398 sweeps, median 787).
The drawing tool's saved depth files use that writer. Depth against breadth,
re-scored over the whole range (7 Oct): depth wins on the library 24 of 24 (4×
to 4,900×); on a smooth formula with its detail away from the reader, one sweep
wins. Open: the wall points
s = 2^k themselves, where a reading stops at level 1 (1.4×10⁻⁴ at the median
inner wall).

**Structure (§2.9), 24 Oct 2026:**
- **Built:** the drawing tool writes and reads every tag of §2.9. Since 25 December it writes a
  shape by its corners alone, and its reader and the gallery's make leaves from them.
- **Tested:** its smoke test checks that:
  - exact shapes come back unchanged through a save;
  - leaves rewritten at 6 digits still pass the check;
  - one leaf moved by 0.05 fails it, and that shape comes back as its leaves.
  - the leaves made from the corners lie on the shape, and a file with both opens as it did;
  - groups (§2.14, 27 December) come back from a file and from two joined end to end;
  - letters can be typed over (§2.15, 27 December) after a save;
  - a shape said once is drawn at each of its copies (§2.16, 27 December), and saved again it is the same text.
- **Not done:** a reader outside these repositories (3d and games each carry a copy of the drawing tool's; 3d opens structure,
  games leaves, and both read a shape said once).

**Scenes (§2.10), 28 Oct 2026:**
- **Built:** the drawing tool writes `.tvfs` scenes, and its player reads them.
- **Tested:** the smoke test checks that:
  - the player poses every example as the tool does, within 10⁻⁶ of the scene's size;
  - each example's file is what the tool writes now;
  - camera, stops and drawing on play in the player as in the tool.
- **Not done:** a reader other than the tool's own engine. The motions are
  specified by the tool's code, not yet in this document.

**Smooth curves, 25 December 2026:**
- **Measured:** 14 curves given by formulas, against Lanczos and a cubic spline (§7).
- **Result:** well ahead of Lanczos where a curve's end meets its start, and on open
  curves when the leaves are placed by the chord projection. Behind it on open curves
  as the format is written.
- **Built since, the same day:** the tag for how a row's ends are held (§2.11), which
  photographs and recorded sound asked for too.
- **Not done:** curves from instruments.

**Recorded audio and text length, 3 November 2026:**
- **Measured:** four recorded clips against FLAC, two of them against Opus (§7);
  73 outlines in tokens against SVG paths, and what a slip does to each (§6).
- **Result:** recorded audio round-trips at every target tried. As text, on the two
  clips written so, it was larger than FLAC everywhere but at 40 dB on one. Leaves are the shorter text on
  smooth outlines and the longer one, by about four times, where there are corners.
- **Not done:** a listening test; shapes with their corners carried as structure
  (§2.9). The cascade on recorded audio has been run since (next).

**Recorded sound with the cascade, 25 December 2026:**
- **Measured:** 24 recordings of instruments, voices and struck sounds at the settings
  §7 recommended, against FLAC, raw samples and a resampler (§7).
- **Result:** exact with a leaf on every sample. The recommended settings gave 27 to
  30 dB, not 67 to 76, and are withdrawn. As text, 2.4 times FLAC.
- **Not done:** a listening test; whole pieces of music with the cascade.

**Reasoning over shapes as text, 25 December 2026:**
- **Measured:** three sizes of one maker's language model, asked about 96 new shapes
  written as TVF, as leaves in pairs, as an SVG path and as a list of points (§6).
- **Result:** no advantage for TVF over SVG. Straight off, the path is ahead. With
  working, all forms come out right with the middle model, and leaves with each x
  beside its y take about as little writing as a plain list of points.
- **Not done:** other makers' models; a model trained on TVF; sounds and pictures;
  shapes with their corners carried as structure (§2.9).

**Writing shapes from nothing, 25 December 2026:**
- **Measured:** the same three models, asked for 48 shapes in words, 24 described
  exactly and 24 everyday things, in the same four forms (§6).
- **Result:** the largest got all of them right as TVF. The smaller two miscounted
  their own points in 26 files of 96, which the reader refused or cut short; it now
  opens the 8 whose rows agree, and refuses the rest (§2.1). SVG
  took about a third of the writing or less and made the better drawing.
- **Not done:** other makers' models; a judge that wrote none of the drawings; corners
  carried as structure (§2.9); pictures and sounds.

**Blending two drawings, 25 December 2026:**
- **Measured:** 120 pairs of real icon outlines, against the browser's own blending of
  SVG paths, flubber and GSAP's MorphSVG (§5.1).
- **Result:** the browser alone blends none of them. The leaves, lined up first, do
  better than MorphSVG and as well as flubber, and mix several drawings to one answer in any
  order. Not lined up they are no good. The drawing tool's morph that keeps corners, once it
  matched them along the outlines, did better than either library; that owes nothing to leaves.
- **Not done:** a person's judgement; a morph seen moving; outlines with holes.

**Photographs, 24 December 2026:**
- **Measured:** 24 real photographs, against Lanczos, JPEG and PNG (§7).
- **Result:** exact at the pixels, and level with Lanczos. Larger than PNG as text
  when exact, and short of JPEG 85 at the leaf count recommended until now.
- **Not done:** photographs straight from a modern camera; people's judgement of the
  pictures.

**Partially validated:** forward transform on *real* (non-synthetic) sensor
output (recorded audio and photographs done, §7; other sensors not); multi-depth segmented encoder (30–33 dB on landscapes, tuning open);
AI training on TVF (structurally enabled, not measured); domain-specific meta
conventions.

**Open:** regularization above 5% noise; production GPU shaders; the full 16-bit
N×L cascade sweep; a shorter text form for the rows (what the present one costs is
measured, §6; none shorter has been tried); whether a packed form belongs beside
the text (§2.7 has none; it would save more than half on audio and on photographs,
where the packed form is an image or a sound file that already exists, §7); benchmark of the log-magnitude/band-byte kernel arithmetic against
the trig path (OI-10's implementation gate — no speed claim until run).

---

## Appendix — retired from earlier versions

Recorded once so the history is unambiguous. The following were in v18–v22 and
are withdrawn:

- **Binary format** (v19's 64-byte header / "production binary mode"). TVF is
  text; compactness is gzip/zstd at transport.
- **Multiple progressive orderings** (v19's four modes). Only canonical
  positional order remains; a lower resolution is worked out from the whole row
  (§2.4).
- **Consumer-marketing positioning** ("audiophile format for eyes," "infinite
  zoom on 2035 displays"). TVF is interchange, not consumer delivery.
- **"5–20× gzip" and "TVF.gz beats FLAC by 32%"** — extrapolations validated
  only by ear. Withdrawn. What replaced them, a tie with FLAC at 5 digits and
  about 2× at 8, was not met on 24 recordings (2.36× and 2.84×, §7), and nor was
  being smaller than 16-bit samples. Withdrawn 25 December 2026.
- **"67–76 dB" on instruments and voice at N = 128 to 256, and "19–25 dB" on sharp
  transients** — no run was recorded, and 24 recordings did not give them (§7).
  Withdrawn 25 December 2026.
- **"+40 to +60 dB over Lanczos" on all smooth content** — true of no setting as
  said, and as the format is written an open curve can be 44 dB behind (§7).
  Withdrawn 25 December 2026.
- **"The one media format where AI generation is structurally first-class"** — SVG is
  text that models write too (§1.2, §6). Withdrawn 25 December 2026.
- **Photographs at "perceptual parity with JPEG q85–q90" and "~1.3–1.5× PNG size
  gzipped"** — no run was recorded, and 24 real photographs did not give them (§7).
  Withdrawn 24 December 2026.
- **Diagnostic triad as predictive** — stress testing showed jump ratio,
  kernel residual, and depth adequacy are correlative, not predictive.
- **0.0895 Gibbs constant** — the Fourier value; the K_N kernel's is 0.1411
  (measured).
- **"Single-level caps the format at 45–80 dB"** — false with the cascade
  engaged, on smooth curves whose ends are seen to (§7).
- **"No metadata tags"** — reversed; `#meta` is a format-level concern.
