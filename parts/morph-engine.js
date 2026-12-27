// THE MORPH ENGINE, moved out of draw.html line for line (12 Nov 2026, Tom: "1 2 3", the third "move the morph
// engine into its own file"). Everything from "MORPH: THE ONE OPERATION THE FORMAT IS BUILT FOR" up to "THE MORPH'S
// OWN SETTINGS, IN THE EDITOR": the blend and its alignment, the detail lag, the live morph and its clock, many morphs
// on one clock, editing a key on the canvas, keep, the eases and holds, the corners and the exact poses, holes, a line
// drawn on, motion along a path, the physical motions, contact, emitters, gravity and wind, clips, the camera and its
// stops, colour, riders, following and facing, the trails.
//
// It is the one block of parts/ that the rest of the editor calls into, so it is not run and forgotten as the
// others are: its function ends by handing back every name it declares at its top (the return { … } at the foot,
// one name for each), and the page takes them as its own where the block stood:
//     var { morphRuns, morphLive, … } = partRun('morph-engine');
// A var, because the page's first frames run before that line and ask _morphReady (undefined until then) whether
// the morphs are there yet, as they did when the block was inline. A name added at the top of this file goes in
// the return list and in that line too, or the page cannot see it; the smoke test (labs) checks all three agree.
//
// npm run player still takes the engine by name: tools/build-player.mjs puts these lines back where the page runs
// them before it looks, so player/tvf-player.js is what it was. Edit this file as the editor; the lines keep the
// editor's indent, and the comment that opened the block in draw.html opens it here.
(window.TVF_PARTS = window.TVF_PARTS || {})['morph-engine'] = function () {
        // ── MORPH: THE ONE OPERATION THE FORMAT IS BUILT FOR ─────────────────────────
        // Everything else in this lab measures a shape. This one measures the SPACE BETWEEN
        // two, and on this format that space is not a construction — it is a lerp. Both shapes
        // are N samples of the same parameter circle, so blending them is `a + (b−a)·t` on two
        // arrays, with no correspondence problem to solve and nothing to keep matched. There
        // are no control handles to interpolate, no tangents to reconcile, no risk of a kink:
        // the reconstruction is band-limited by construction, so every intermediate is a real
        // closed curve whether or not the two ends have anything to do with each other.
        //
        // Which raises a question worth a fixture, and a first answer that turned out to be the
        // wrong question — worth keeping, because the correction is the interesting part.
        //
        // A blend is a CONVEX COMBINATION of its ends, so harmonic by harmonic
        //     |c_h(blend)| = |Σ w_i c_h(end_i)| ≤ Σ w_i |c_h(end_i)| ≤ max_i |c_h(end_i)|
        // with w ≥ 0 summing to 1 — which every weight here is, the bilinear ones included. The
        // spectrum of an intermediate is bounded by the spectra of its ends. Exactly.
        //
        // The first version of this tested that with bandwidthRung, and a 4-corner grid promptly
        // produced a cell needing 512 against a 256 ceiling. Not a violation: that cell had the
        // SMALLEST bounding box in the grid, because a blend can be smaller than both of its
        // ends where they cancel, and a rung is a RELATIVE criterion — tolerance as a percentage
        // of the box diagonal. Shrink the shape and the same absolute detail has to be resolved
        // to a tighter absolute tolerance, so the rung goes up while the spectrum does not.
        //
        // So the fixture tests the theorem itself, by DFT, where there is no tolerance to argue
        // about; and it still prints the rung, because the rung is the practical number and
        // watching it move against a spectrum that cannot is the whole lesson. THE RUNG CAN GO
        // UP THROUGH A MORPH. THE SPECTRUM CANNOT. Those cells are the gold ones.
        //
        // THE CORRESPONDENCE IS THE WHOLE CRAFT. Leaf k of one shape blends to leaf k of the
        // other, and if the two were authored independently their k = 0 is in different places —
        // so the morph travels around the contour as well as across it, and what you see is a
        // twist rather than a transformation. alignTo rolls the second shape's leaf order to
        // the offset that minimises total travel, once, before any cell is built: once, because
        // a per-cell alignment could pick different offsets along the strip and the morph would
        // shear. The switch to defeat it is there because an authored correspondence is
        // sometimes exactly the one you meant.
        //
        // Centred, not normalised. Each end is moved onto its own centroid so the blend does
        // not slide across the cell, and then both are drawn at ONE shared scale — the relative
        // size of the two shapes is a fact about them and the strip should show it.
        // ── ALIGNMENT SEARCHES ORIENTATION TOO ───────────────────────────────────────
        // tvf.alignTo rolls the second shape's leaf order to the offset that minimises total
        // travel, over all N offsets. That is the right search over one group and the wrong
        // search over the group that actually matters: the correspondence between two closed
        // curves is a rotation AND a choice of direction, and a roll cannot reach the reversal.
        //
        // It bites constantly rather than rarely, because winding direction is not something an
        // author controls — an SVG's fill rule, a traced contour's handedness and a generator's
        // parameter sense all decide it independently. Measured on star5 against clover at
        // N=256: best cost 5.09 with the two wound the same way, and 85.96 — seventeen times
        // worse, no offset improving it — with the second one wound the other way. What you see
        // at that cost is the morph turning itself inside out on the way across.
        //
        // So the search runs over offset × orientation, which is the same loop twice and cannot
        // be worse than the roll alone. tvf.alignTo is left as it is: it is library code with
        // its own contract, and Shape.blend and symmetrize call it expecting exactly what it
        // documents. This is the morph's own alignment, which needs the bigger group.
        //
        // The search and the APPLICATION are separate calls, which matters as soon as the morph
        // runs in place. A correspondence is an index permutation — a roll and possibly a
        // reversal — and a permutation says nothing about where the shape sits. So the cost is
        // measured on CENTRED copies, where distance means shape difference and not the gap
        // between two things standing apart on the page, and the permutation it finds is then
        // applied to whichever copy the caller actually wants to blend. Searching on the
        // uncentred pair would rank every offset by the translation they share, which is the
        // same for all of them and swamps the term that carries the answer.
        // Every offset against every leaf is N² for each key, and at 2,048 leaves that was a seventh of a second of the freeze
        // MANY SHAPES AT ONCE tells of. The costs of all the offsets come together from one transform (morphAlignNear);
        // those that are least by it, to within its rounding, are then compared as they always were.
        function morphAlignPlan(a, b) {
            const N = a.N;
            const flip = b.clone().reverse(),
                near = morphAlignNear(a);
            const scan = (cand) => {
                let bestOff = 0,
                    bestCost = Infinity;
                for (const off of near(cand)) {
                    let cost = 0;
                    for (let i = 0; i < N; i++) {
                        const j = (i + off) % N;
                        const dx = a.x[i] - cand.x[j],
                            dy = a.y[i] - cand.y[j];
                        cost += dx * dx + dy * dy;
                        if (cost >= bestCost)
                            break; // the same early-out tvf.alignTo uses
                    }
                    if (cost < bestCost) {
                        bestCost = cost;
                        bestOff = off;
                    }
                }
                return {
                    bestOff,
                    bestCost
                };
            };
            const f = scan(b),
                r = scan(flip);
            return (r.bestCost < f.bestCost) ? {
                flip: true,
                off: r.bestOff,
                cost: r.bestCost
            }
            : {
                flip: false,
                off: f.bestOff,
                cost: f.bestCost
            };
        }
        // the offsets worth trying of a shape against a: Σ|a[i] − c[i + off]|² is what the two are by themselves less twice
        // their correlation, which for all offsets at once is one product between two transforms
        function morphAlignNear(a) {
            const N = a.N,
                every = Array.from({ length: N }, (_, i) => i);
            if (!isPow2(N) || N < 64)
                return () => every;
            const A = morphFwd(Float64Array.from(a.x), Float64Array.from(a.y)),
                own = S => S.x.reduce((s, v, i) => s + v * v + S.y[i] * S.y[i], 0),
                aa = own(a);
            return c => {
                const C = morphFwd(Float64Array.from(c.x), Float64Array.from(c.y));
                for (let h = 0; h < N; h++) { // conj(A)·C
                    const re = A.re[h] * C.re[h] + A.im[h] * C.im[h];
                    C.im[h] = A.re[h] * C.im[h] - A.im[h] * C.re[h];
                    C.re[h] = re;
                }
                const most = morphInv(C.re, C.im).re,
                    top = most.reduce((m, v) => Math.max(m, v), -Infinity),
                    slip = 1e-10 * (aa + own(c));
                return every.filter(off => most[off] >= top - slip);
            };
        }
        function morphApplyPlan(S, plan) {
            if (!plan)
                return S.clone();
            return (plan.flip ? S.clone().reverse() : S.clone()).roll(plan.off);
        }
        function morphAlign(a, b) {
            return morphApplyPlan(b, morphAlignPlan(a, b));
        }

        // ── COARSE TO FINE: THE MORPH GETS A DETAIL LAG ──────────────────────────────
        // A blend gives every part of the shape the same clock. Leaf k moves from a to b along
        // a straight line, all N of them together, and what you watch is the whole contour
        // sliding across at once — the star's points do not become the clover's lobes so much as
        // they are dragged into their positions while everything else is dragged into its own.
        //
        // The interesting alternative is to give the clock a SPECTRUM. Blending is linear, so
        // the DFT of a blend is the blend of the DFTs, harmonic by harmonic:
        //     C_blend[h] = Σ_k w_k(t) · C_k[h]
        // and nothing says every h has to read the same t. Give harmonic h its own arrival
        // time t_h, with the low ones arriving first, and the silhouette becomes the target's
        // silhouette while the detail is still the source's — then the detail catches up. A
        // star turns into a clover by first becoming a five-lobed BLOB and then growing the
        // lobes, which is how a person would draw the transition and is not something a path
        // interpolator can express: it has no frequency decomposition to schedule against.
        //
        // THE ORDERING IS DYADIC, not linear. Harmonic amplitude falls off fast and the shape
        // you read lives in the first handful, so a linear ramp over h spends nine tenths of the
        // lag on harmonics nobody can see. f_h = log2(m)/log2(N/2) on m = min(h, N−h) spreads
        // the schedule over OCTAVES — the same rung ladder the rest of the file measures in.
        //
        // m = 0 and m = 1 are pinned to f = 0, deliberately. m = 0 is the centroid, so lagging
        // it would make the shape arrive somewhere its parts had already left; m = 1 is the
        // base circle — size, aspect and the gross placement of the whole outline. Those two
        // are the "silhouette first" in "silhouette first", and they are never late.
        //
        // Two keys ramp, three or more WRAP. With K = 2 there is a start and an end, so a
        // lagged harmonic is clamped at both and the whole thing is done by t = 1: the schedule
        // is (t − L·f)/(1 − L), squeezed so the last harmonic still lands exactly on the end.
        // With K ≥ 3 the keys sit on a time circle and there is no end to clamp against, so the
        // lag is a phase shift instead and the detail runs around the cycle a little behind the
        // silhouette — a travelling wave rather than a stagger, and the loop still closes.
        //
        // THE SPECTRAL BOUND SURVIVES THIS, and more easily than it survives the plain blend.
        // |c_h| ≤ max_i |c_h(end_i)| is proved harmonic by harmonic from Σ w = 1, w ≥ 0 — it
        // never needed all the harmonics to share a t. Reading different weights at different h
        // is still, at each h, a convex combination of that h across the ends. The ladder's
        // verdict column is unchanged and the fixture checks it at every lag.
        const MORPH_LAG_MAX = 0.9;
        // Forward and inverse as a matched pair, on fftInPlace's convention: the forward is
        // unnormalised and the inverse divides by n. A blend is a convex combination of
        // coefficients, so the convention cancels either way — what matters is only that the two
        // halves agree, which is why the fallback below has to be written to the same rule.
        //
        // THE FALLBACK IS NOT DECORATION. Leaf counts here are rungs and rungs are powers of two,
        // so the FFT takes almost every case — but "almost" is doing real work: an imported
        // contour, a hand-set N, a shape that arrived at 300 leaves from somewhere else. The
        // first version of this reached for the file's own dft/idft, which are PRIVATE TO THE tvf
        // CLOSURE and simply not in scope out here; the branch is rare enough that every test
        // ran at 256 and 1024 and none of them touched it. A ReferenceError that only fires on
        // odd leaf counts is exactly the bug a test suite full of tidy numbers will not find, so
        // this is spelled out locally and there is now a fixture at N = 300.
        //
        // O(N²) with a shared trig table, and it only has to be fast enough to scrub at: one
        // transform per frame at N=300 is 90k multiply-adds, which is well inside a frame.
        const _morphTrig = new Map();
        function morphTrigTable(n) {
            let t = _morphTrig.get(n);
            if (t)
                return t;
            const cos = new Float64Array(n),
                sin = new Float64Array(n);
            for (let p = 0; p < n; p++) {
                const a = TAU * p / n;
                cos[p] = Math.cos(a);
                sin[p] = Math.sin(a);
            }
            t = {
                cos,
                sin
            };
            if (_morphTrig.size > 8)
                _morphTrig.delete(_morphTrig.keys().next().value);
            _morphTrig.set(n, t);
            return t;
        }
        function morphSlowFT(re, im, inverse) {
            const n = re.length,
                tab = morphTrigTable(n);
            const oR = new Float64Array(n),
                oI = new Float64Array(n);
            const sgn = inverse ? 1 : -1;
            for (let m = 0; m < n; m++) {
                let sr = 0,
                    si = 0;
                for (let k = 0; k < n; k++) {
                    const p = (m * k) % n;
                    const c = tab.cos[p],
                        s = sgn * tab.sin[p];
                    sr += re[k] * c - im[k] * s;
                    si += re[k] * s + im[k] * c;
                }
                if (inverse) {
                    oR[m] = sr / n;
                    oI[m] = si / n;
                } else {
                    oR[m] = sr;
                    oI[m] = si;
                }
            }
            return {
                re: oR,
                im: oI
            };
        }
        function morphFwd(re, im) {
            if (isPow2(re.length)) {
                fftInPlace(re, im, false);
                return {
                    re,
                    im
                };
            }
            return morphSlowFT(re, im, false);
        }
        function morphInv(re, im) {
            if (isPow2(re.length)) {
                fftInPlace(re, im, true);
                return {
                    re,
                    im
                };
            }
            return morphSlowFT(re, im, true);
        }
        // One complex transform per key, taken once. z = x + iy, so a single N-point transform
        // carries both channels and the harmonics are SIGNED — h and N−h are the two directions
        // of rotation, which is exactly the pair that has to share a schedule for the blend to
        // stay real in the sense that matters (a closed plane curve, not a real-valued signal).
        function morphSpectra(keys) {
            return keys.map(k => morphFwd(Float64Array.from(k.x), Float64Array.from(k.y)));
        }
        function morphFreqScale(N) {
            const f = new Float64Array(N),
                half = N >> 1;
            const dl = Math.log2(Math.max(2, half));
            for (let h = 0; h < N; h++) {
                const m = h <= half ? h : N - h;
                f[h] = m <= 1 ? 0 : Math.log2(m) / dl; // centroid and base circle are never late
            }
            return f;
        }
        function morphLagTime(t, f, lag, wrap) {
            if (!(lag > 0) || f <= 0)
                return t;
            const L = Math.min(MORPH_LAG_MAX, lag);
            if (wrap) {
                const u = (t - L * f) % 1;
                return u < 0 ? u + 1 : u;
            }
            return Math.max(0, Math.min(1, (t - L * f) / (1 - L)));
        }
        // weightsAt is handed the harmonic's own lag map rather than a time, so a caller with
        // more than one parameter to schedule — the four-corner grid has u AND v — can put both
        // through it. The weights are cached per |harmonic|: h and N−h share m, so a strip at
        // N=256 evaluates the kernel 129 times a frame instead of 256.
        function morphBlendSpectral(spec, freq, weightsAt, lag, wrap, outX, outY) {
            const K = spec.length,
                N = outX.length,
                half = N >> 1;
            const re = new Float64Array(N),
                im = new Float64Array(N);
            const wc = new Array(half + 1);
            for (let h = 0; h < N; h++) {
                const m = h <= half ? h : N - h;
                let w = wc[m];
                if (!w) {
                    const fh = freq[h];
                    w = wc[m] = weightsAt(tt => morphLagTime(tt, fh, lag, wrap));
                }
                let ar = 0,
                    ai = 0;
                for (let k = 0; k < K; k++) {
                    const a = w[k];
                    if (a === 0)
                        continue;
                    ar += a * spec[k].re[h];
                    ai += a * spec[k].im[h];
                }
                re[h] = ar;
                im[h] = ai;
            }
            const out = morphInv(re, im);
            outX.set(out.re);
            outY.set(out.im);
        }
        const MORPH_STEPS = 9;
        function morphLadder(o) {
            o = o || {};
            const sel = ringsJoined(selectedIndices()); // (a shape with holes made leaves morphs as the exact one it is)
            if (sel.length < 2) {
                flashStatus('morph: select two shapes (or four, for a grid)');
                return null;
            }
            const grid = sel.length >= 4;
            const src = sel.slice(0, grid ? 4 : 2).map(i => state.subpaths[i]);
            if (src.some(sp => !sp || !sp.leafX || sp.leafX.length < 3)) {
                flashStatus('morph: those shapes have no leaves');
                return null;
            }
            const t0 = (typeof performance !== 'undefined') ? performance.now() : 0;
            const hR = state.hRun || 1;
            const align = o.align !== false;
            const lag = Math.max(0, Math.min(MORPH_LAG_MAX, +o.lag || 0));

            // Into the library's own type, on one leaf count, centred, in register units.
            const N = Math.max(...src.map(sp => sp.leafX.length));
            const ends = src.map(sp => {
                let cx = 0,
                    cy = 0;
                const n = sp.leafX.length;
                for (let k = 0; k < n; k++) {
                    cx += sp.leafX[k];
                    cy += sp.leafY[k];
                }
                cx /= n;
                cy /= n;
                const S = new tvf.Shape(Float64Array.from(sp.leafX, v => (v - cx) / hR),
                Float64Array.from(sp.leafY, v => (v - cy) / hR));
                return S.N === N ? S : S.resample(N);
            });
            // Rolled to the FIRST end, all of them, once.
            const keys = ends.map((S, i) => (i === 0 || !align) ? S : morphAlign(ends[0], S));

            // What each end needs, so the rung has a ceiling to be read against. Measured on the
            // real subpaths rather than the centred copies — a translation cannot change a
            // bandwidth, and this way the number is the one the labels elsewhere would report.
            const endRung = src.map(sp => {
                const r = bandwidthRung(sp);
                return r ? r.N : 0;
            });
            const ceiling = Math.max(...endRung);
            // The spectral envelope of the ends: max_i |c_h| at every harmonic. Direct DFT rather
            // than the file's FFT because it runs once per cell on a few hundred leaves and being
            // obviously the definition matters more here than being fast — this is the line the
            // claim is made of.
            const specOf = S => {
                const n = S.N,
                    half = n >> 1,
                    m = new Float64Array(half + 1);
                for (let h = 0; h <= half; h++) {
                    let ar = 0,
                        ai = 0;
                    for (let k = 0; k < n; k++) {
                        const th = TAU * h * k / n,
                            c = Math.cos(th),
                            s2 = Math.sin(th);
                        ar += S.x[k] * c + S.y[k] * s2;
                        ai += S.y[k] * c - S.x[k] * s2;
                    }
                    m[h] = Math.hypot(ar, ai) / n;
                }
                return m;
            };
            const envelope = (() => {
                const es = keys.map(specOf),
                    out = es[0].slice();
                for (let i = 1; i < es.length; i++)
                    for (let h = 0; h < out.length; h++)
                        if (es[i][h] > out[h])
                            out[h] = es[i][h];
                return out;
            })();

            // With no lag the cells are built the way they always were, through tvf.mix — the
            // library's own two-array lerp, on the library's own type. The spectral path is a
            // strictly bigger computation and there is no reason to pay for it to reproduce a
            // result the simpler one already gives exactly.
            const spec = lag > 0 ? morphSpectra(keys) : null;
            const freq = lag > 0 ? morphFreqScale(N) : null;
            const lagged = (weightsAt) => {
                const X = new Float64Array(N),
                    Y = new Float64Array(N);
                morphBlendSpectral(spec, freq, weightsAt, lag, false, X, Y);
                return new tvf.Shape(X, Y);
            };

            const cells = [];
            if (grid) {
                const R = 4; // 4×4 corners-to-corners
                for (let r = 0; r < R; r++)
                    for (let c = 0; c < R; c++) {
                        const u = c / (R - 1),
                            v = r / (R - 1);
                        // Bilinear: the top pair blended by u, the bottom pair by u, then those by v.
                        // Under a lag BOTH parameters go through the harmonic's schedule — a cell at
                        // (u,v) is a corner blend that the fine harmonics have not finished making.
                        const S = lag > 0
                        ? lagged(g => {
                            const a = g(u),
                                b = g(v);
                            return [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b];
                        })
                        : tvf.mix(tvf.mix(keys[0], keys[1], u), tvf.mix(keys[2], keys[3], u), v);
                        cells.push({
                            S,
                            label: u.toFixed(2) + '/' + v.toFixed(2)
                        });
                    }
            } else {
                const K = Math.max(3, Math.min(24, o.steps || MORPH_STEPS));
                for (let i = 0; i < K; i++) {
                    const t = i / (K - 1);
                    const S = lag > 0 ? lagged(g => {
                        const a = g(t);
                        return [1 - a, a];
                    })
                    : tvf.mix(keys[0], keys[1], t);
                    cells.push({
                        S,
                        label: 't ' + t.toFixed(2)
                    });
                }
            }

            // One scale for every cell, from the widest end — see the note above.
            let span = 1e-9;
            for (const c of cells) {
                let a = Infinity,
                    b = -Infinity,
                    cc = Infinity,
                    d = -Infinity;
                for (let k = 0; k < c.S.N; k++) {
                    const X = c.S.x[k],
                        Y = c.S.y[k];
                    if (X < a)
                        a = X;
                    if (X > b)
                        b = X;
                    if (Y < cc)
                        cc = Y;
                    if (Y > d)
                        d = Y;
                }
                span = Math.max(span, b - a, d - cc);
            }

            const G = ladderLayout(cells.length);
            const scale = (G.cell * 0.56) / span;
            if (state.editMode)
                exitEditMode();
            state.selected.clear();
            state.activeSet = new Set();
            state.activeSp = -1;
            state.subpaths = [];
            let over = 0;
            cells.forEach((c, i) => {
                const at = G.at(i);
                // Built from the BLENDED LEAVES directly — not through subpathFromLoop, which
                // arc-length-resamples and would throw away the very correspondence this fixture
                // exists to preserve. Leaf k of the cell is leaf k of both ends, blended.
                const lx = new Float64Array(c.S.N),
                    ly = new Float64Array(c.S.N);
                for (let k = 0; k < c.S.N; k++) {
                    lx[k] = (at.x + c.S.x[k] * scale) * hR;
                    ly[k] = (at.y + c.S.y[k] * scale) * hR;
                }
                const sp = {
                    refX: Float64Array.from(lx),
                    refY: Float64Array.from(ly),
                    leafX: lx,
                    leafY: ly,
                    srcCoV: 0,
                    refLength: 0,
                    source: 'draw',
                    dirty: false
                };
                const need = bandwidthRung(sp);
                const got = need ? need.N : 0;
                // THE CLAIM, harmonic by harmonic. A relative slack of 1e-9 because these are sums
                // of a few hundred floats and an exact ≤ would fail on rounding alone.
                const cs = specOf(c.S);
                let worst = 0;
                for (let h = 1; h < cs.length; h++) {
                    const e = envelope[h];
                    if (cs[h] > e) {
                        const r = (cs[h] - e) / Math.max(e, 1e-12);
                        if (r > worst)
                            worst = r;
                    }
                }
                const held = worst <= 1e-9;
                if (!held)
                    over++;
                // Teal: the spectrum held AND the rung came down. Gold: the spectrum held but the
                // rung did not — the cancellation cells, and the point of the fixture. Red would be
                // a violation of the theorem.
                sp.stroke = !held ? '#e85648' : (got && ceiling && got < ceiling ? '#8ce6cd' : '#d4a052');
                sp.lineWidth = 1.6;
                sp.tag = c.label + '\nneeds ' + (got || '—')
                + '\n|c| ≤ ends ' + (held ? '✓' : '✗');
                sp.tagW = G.cell * hR;
                state.subpaths.push(sp);
            });

            state.svgName = 'morph · ' + (grid ? '4-corner grid' : cells.length + ' steps')
            + (align ? '' : ' · unaligned') + (lag > 0 ? ' · lag ' + lag.toFixed(2) : '');
            state.lastLoadInfo = {
                totalElements: state.subpaths.length,
                multiSubpath: true,
                subpathCount: state.subpaths.length
            };
            rebuildSignalSelect();
            closeMenu();
            applyShapeSelection(new Set());
            ladderCamera(G);
            state.view.zoom *= 0.86;
            state.view.panY = -G.cell * 0.18;
            drawAll();
            pushHistory();
            scheduleSave();
            const rose = state.subpaths.filter(sp => sp.stroke === '#d4a052').length;
            flashStatus('morph · ' + (grid ? 'bilinear over 4 corners' : cells.length + ' steps')
            + ' at N=' + N + (align ? ' · leaf order aligned to the first shape' : ' · raw leaf correspondence')
            + (lag > 0 ? ' · detail lag ' + lag.toFixed(2)
            + ' — harmonic h arrives at (t − ' + lag.toFixed(2) + '·log₂m/log₂' + (N >> 1)
            + ')/(1 − ' + lag.toFixed(2) + '), so the silhouette crosses first and the'
            + ' detail follows it by an octave-spaced stagger; the bound below is proved'
            + ' PER HARMONIC and never needed them to share a clock' : '')
            + ' — the spectral bound |c_h| ≤ max over the ends held in '
            + (cells.length - over) + '/' + cells.length + (over ? ' ⚠ (a miss here would be a finding)' : '')
            + ' · endpoints need ' + endRung.join('/') + ' leaves; ' + rose + ' cell' + (rose === 1 ? '' : 's')
            + ' still asked for ' + (rose === 1 ? 'more' : 'as much or more')
            + ' — a rung is a RELATIVE criterion and a blend can be smaller than both its ends,'
            + ' so the rung can rise where the spectrum provably cannot'
            + (t0 ? ' · ' + Math.round(performance.now() - t0) + ' ms' : ''));
            return cells.length;
        }

        // ── THE MORPH, LIVE ──────────────────────────────────────────────────────────
        // The strip above is the morph as a specimen: every intermediate at once, measurable,
        // still. This is the same arithmetic with a hand on it — one shape in the scene whose
        // leaves are recomputed from the keys every time t moves.
        //
        // Nothing is baked. There is no cached sequence and no interpolation cache: the blend
        // is `Σ w_k · key_k` over two Float64Arrays, which is cheap enough to do per frame at
        // any leaf count this editor works at, so the shape under the cursor at t = 0.413 is a
        // real shape with real leaves that you can stop on and keep. That is the property worth
        // protecting, and it is why `keep` is a button rather than an export.
        //
        // TWO KEYS ARE A LERP. THREE OR MORE ARE A CIRCLE. With K ≥ 3 the keys are placed at
        // the K leaf positions of a TIME circle and weighted by the same cardinal kernel that
        // reconstructs a contour — so the loop closes, t = 1 arrives back at t = 0 with no
        // seam, and the interpolation between keys is the same operator the whole file is about
        // rather than a second, unrelated easing curve bolted on. A morph of a shape sequence
        // is a bridge whose leaves are shapes.
        //
        // IN PLACE, and that is the default. The first version of this took the whole page: it
        // stashed state.subpaths, put one shape on an empty canvas and gave it the slider. That
        // is the right presentation for a SPECIMEN and the wrong one for a tool — a morph you
        // cannot see against the rest of the drawing is a morph you cannot aim, and the thing
        // you are usually trying to decide is whether the pose at t sits right next to
        // everything else. So the keys are lifted out of the scene where they stand, one live
        // shape takes their slot, and nothing else moves — not the other shapes and not the
        // camera. `restore` still holds the ORIGINAL array, so exit puts the keys back exactly
        // where they were and keep simply leaves the substitution standing.
        //
        // And in place means UNCENTRED. The specimen centres each key on its own centroid so the
        // blend does not slide across an otherwise empty cell; in the scene that slide is the
        // whole point — the shape should travel from where the first key stands to where the
        // second one does, because that is what the drawing says happens. Blending the raw leaves
        // gives it for free: the centroid is the leaf average, so a lerp of the leaves is already
        // a lerp of the centroids. The alignment search still runs on centred copies, where the
        // cost means shape difference; only the arrays it permutes are different.
        //
        // The live shape is held by REFERENCE, not by index. An index goes stale the moment
        // anything is added, deleted or reordered underneath the morph, and it goes stale
        // silently — the writes would land on some other shape. A reference either finds itself
        // in state.subpaths or it does not, and the not case is a clean stop.
        //
        // ── MANY MORPHS, ONE CLOCK ───────────────────────────────────────────────────
        // A morph used to be a singleton: one set of keys, one live shape, one t. That is the
        // right shape for a lab bench and the wrong one for a drawing, where the interesting
        // question is what SEVERAL things do at the same moment — a scene where the door swings
        // while the sign flips while the tree bends is a scene, and three sequential experiments
        // are not. So the state splits in two:
        //
        //   morphRuns   — a list. Each entry owns its own keys, its own live shape, its own lag
        //                 and its own spectra, and knows which subpaths it lifted out of the
        //                 scene so it can put them back.
        //   morphLive   — the CLOCK. One t, one play flag, one requestAnimationFrame. Every run
        //                 reads the same t, so `run` is global and the poses stay in register
        //                 with each other, which is the only reading of "at the same time" that
        //                 a still frame can be judged on.
        //
        // One rAF for all of them rather than one each: N animation callbacks all calling drawAll
        // would redraw the canvas N times a frame to show one frame's worth of change.
        //
        // The clock is shared but the LAG is per run, held on the run and only pushed to all of
        // them together by the bar slider. That costs nothing today and is what a per-run panel
        // would need tomorrow.
        //
        // morphLive keeps read-through accessors for the first run because a great deal of
        // surrounding code, and every fixture, asks "is a morph live and what is it" — and the
        // answer for one run should not have to be spelled differently from the answer for one
        // of many.
        const morphRuns = [];
        // drawAll can run before this line has (the page's first frames), and morphRuns is not
        // there to read until it has; a var is, as undefined, so the trails and the guide ask it first.
        var _morphReady = true;
        const morphLive = {
            t: 0,
            play: false,
            raf: 0,
            speed: 0.25,
            last: 0,
            path: null, // MOTION ALONG A PATH: the path every live shape rides, or null
            get runs() {
                return morphRuns;
            },
            get count() {
                return morphRuns.length;
            },
            get keys() {
                return morphRuns.length ? morphRuns[0].keys : null;
            },
            get sp() {
                return morphRuns.length ? morphRuns[0].sp : null;
            },
            get inPlace() {
                return morphRuns.length ? morphRuns[0].inPlace : (state.morphInPlace !== false);
            },
            get lag() {
                return morphRuns.length ? morphRuns[0].lag : (+state.morphLag || 0);
            },
            set lag(v) {
                const L = Math.max(0, Math.min(MORPH_LAG_MAX, +v || 0));
                for (const r of morphRuns) {
                    r.lag = L;
                    r.spec = null;
                    r.freq = null;
                }
            },
        };
        function morphRunning() {
            return morphRuns.length > 0;
        }
        function morphWeights(t, K) {
            const w = new Float64Array(K);
            if (K === 1) { // a still: one key, held (DETAIL EFFECTS animate it)
                w[0] = 1;
                return w;
            }
            if (K === 2) {
                w[0] = 1 - t;
                w[1] = t;
                return w;
            }
            const phi = t * TAU;
            for (let k = 0; k < K; k++)
                w[k] = tvf.kernel(phi - (k + 0.5) * TAU / K, K);
            return w;
        }
        function morphBarSync() {
            const on = morphRunning();
            morphTimelineSync(); // THE TIMELINE
            // (the class is what brings the animation's bar and its strip up, and takes them away on exit)
            document.body.classList.toggle('morphing', on);
            const v = $('morphTVal');
            if (v)
                v.textContent = morphLive.t.toFixed(3);
            const r = $('morphT');
            if (r && +r.value !== Math.round(morphLive.t * 1000))
                r.value = String(Math.round(morphLive.t * 1000));
        }
        // A run's live shape, or null if it is no longer in the scene. Everything that writes
        // goes through here so there is exactly one place that can be wrong about which shape is
        // live — and with several runs going, exactly one place that can be wrong about which run.
        function morphTargetOf(run) {
            const sp = run && run.sp;
            // an exact morph's shape is never asked for its leaves: asking would turn it into leaves
            if (sp && run.exact)
                return state.subpaths.indexOf(sp) < 0 ? null : sp;
            if (!sp || !sp.leafX)
                return null;
            return state.subpaths.indexOf(sp) < 0 ? null : sp;
        }
        function morphTarget() {
            return morphRuns.length ? morphTargetOf(morphRuns[0]) : null;
        }
        // The pose a run shows at time t, written into X and Y: the keys blended, the effect on the
        // detail, then the path (MOTION ALONG A PATH). morphWriteRun writes it into the live shape at
        // the clock's t; a trail asks for it at earlier times without touching the shape.
        const MORPH_NONE = 1e-14; // at a key every other key weighs nothing but its rounding, and is passed over
        function morphPoseInto(run, t, X, Y, bare) { // bare: the keys' blend alone, no effect or path
            const K = run.keys.length,
                N = X.length,
                tt = morphRunT(run, t); // EACH MORPH ITS OWN TIME: the keys and the effect on the morph's clock
            if (run.lag > 0) {
                // Built on first use and thrown away when the lag goes back to zero, so a run nobody
                // lags never pays for a transform. wrap = K > 2: two keys ramp between a start and an
                // end, three or more run around a circle that has neither.
                if (!run.spec) {
                    run.spec = morphSpectra(run.keys);
                    run.freq = morphFreqScale(N);
                }
                morphBlendSpectral(run.spec, run.freq,
                g => morphWeightsOf(g(tt), K, run), run.lag, K > 2, X, Y); // EASING AND HOLDS
            } else {
                const w = morphWeightsOf(tt, K, run); // EASING AND HOLDS
                X.fill(0);
                Y.fill(0);
                for (let k = 0; k < K; k++) {
                    const a = w[k];
                    if (Math.abs(a) < MORPH_NONE)
                        continue;
                    const kx = run.keys[k].x,
                        ky = run.keys[k].y;
                    for (let i = 0; i < N; i++) {
                        X[i] += a * kx[i];
                        Y[i] += a * ky[i];
                    }
                }
            }
            if (bare)
                return;
            if (run.fx && run.fx.kind)
                morphApplyFx(run, X, Y, tt); // DETAIL EFFECTS
            if (morphPathOf(run) || run.spin)
                morphApplyPath(run, X, Y, t); // MOTION ALONG A PATH, and the morph's spin
            const MX = morphMotionXform(run, t); // PHYSICAL MOTIONS
            if (MX)
                for (let i = 0; i < N; i++)
                    [X[i], Y[i]] = MX.at(X[i], Y[i]);
            const PX = morphParentXform(run, t); // ONE MORPH RIDING ANOTHER
            if (PX)
                for (let i = 0; i < N; i++)
                    [X[i], Y[i]] = PX.at(X[i], Y[i]);
            const lk = morphLookTurn(run, t); // FACING another
            if (lk) {
                const c = morphCentreAt(run, t),
                    cs = Math.cos(lk),
                    sn = Math.sin(lk);
                for (let i = 0; i < N; i++) {
                    const dx = X[i] - c.x,
                        dy = Y[i] - c.y;
                    X[i] = c.x + cs * dx - sn * dy;
                    Y[i] = c.y + sn * dx + cs * dy;
                }
            }
        }
        function morphWriteRun(run) {
            const sp = morphTargetOf(run);
            if (!sp)
                return;
            if (run.exact) { // MORPHS THAT KEEP THEIR CORNERS
                const still = run.leaves && !morphLive.play && !state.exportMode, // PUSHES THAT MOVE OVER TIME: at rest, its leaves to pull
                    P = morphPoseExact(run, morphLive.t, false, still);
                if (!still || !morphWriteLeaves(run, sp, P))
                    morphWriteExact(run, sp, P);
                if (run.cols)
                    sp.fill = morphFillAt(run, morphLive.t, run.pose); // COLOUR THAT MORPHS, and GRADIENTS THAT MORPH
                run._fill = sp.fill;
                if (run.effs)
                    run._eff = sp.eff = effMade(morphEffAt(run, morphLive.t, run.pose)); // EFFECTS THAT MORPH
                morphWritePen(run, sp, run.pose); // LINES THAT BLEND
                sp._fade = morphShowFactor(run, morphLive.t); // A MORPH THAT PLAYS ONCE: out of sight, or fading
                sp._draw = morphDrawFactor(run, morphLive.t); // DRAWING A LINE ON
                sp._drawRun = run;
                morphNoteWritten(run, sp);
                return;
            }
            const X = sp.leafX,
                Y = sp.leafY;
            morphPoseInto(run, morphLive.t, X, Y);
            morphNoteWritten(run, sp);
            if (run.cols)
                sp.fill = morphFillAt(run, morphLive.t, { x: X, y: Y }); // COLOUR THAT MORPHS, and GRADIENTS THAT MORPH
            run._fill = sp.fill;
            if (run.effs)
                run._eff = sp.eff = effMade(morphEffAt(run, morphLive.t, { x: X, y: Y })); // EFFECTS THAT MORPH
            morphWritePen(run, sp, { x: X, y: Y }); // LINES THAT BLEND
            sp._fade = morphShowFactor(run, morphLive.t); // A MORPH THAT PLAYS ONCE: out of sight, or fading
            sp._draw = morphDrawFactor(run, morphLive.t); // DRAWING A LINE ON
            sp._drawRun = run;
            // The reference follows the leaves. A morph is not a resample of some earlier curve —
            // each pose IS the shape, so a pose dropped by `keep` has to be its own origin or every
            // downstream reading would be taken against a curve that is not there.
            // A SHAPE WITHOUT A REFERENCE OF THE LEAVES' LENGTH (15 Nov 2026, Tom: "crashes on this line. sp.refX.set(X);").
            // The reference is the leaves' own copy here, and this wrote into it as if it were always there and
            // always as long: a shape restored from a saved session can have none (one that opened lazy, whose
            // reference is null until it is asked for) or one of another length (the dense one a drawn stroke
            // keeps). Either threw, and it threw on the first frame of a restored live morph, before the page had
            // finished starting: no strip at the foot, on every refresh, until the saved session went. The
            // reference is made the leaves' length when it is not.
            if (!sp.refX || !sp.refY || sp.refX.length !== X.length || sp.refY.length !== Y.length) {
                sp.refX = Float64Array.from(X);
                sp.refY = Float64Array.from(Y);
            } else {
                sp.refX.set(X);
                sp.refY.set(Y);
            }
            sp._contourCache = null;
            sp.dirty = false;
        }
        // ── EDITING A KEY ON THE CANVAS (26 Oct 2026, Tom: "proceed with your recommendations": direct
        // manipulation) ──────────────────────────────────────────────────────────────────────────
        // The live shape is rewritten from the keys at every frame, so an edit made to it (a move, a
        // turn, a corner or a leaf dragged) used to be thrown away by the next write. Now, with the morph
        // paused, an edit is taken into the morph when it ends (when it lands in the undo history):
        //   on a key's own time, it becomes that key;
        //   between keys, it becomes a new key at that time, the others keeping theirs;
        //   a still's one key simply takes it.
        // What is edited is the pose as drawn, which is the keys' blend carried by the morph's path or
        // spin, its parent and its facing; each of those is a turn and a move, so the edit is carried
        // back through them, and a key is always the shape as drawn before any of them. On a path a
        // shape's place is the path's, so a move there is undone by the ride, while a turn or a
        // reshaping stays. An effect on the detail cannot be carried back, so a morph with one is left
        // as it is (and says so), and so is an edit that changes an exact shape's corner count.
        function morphNoteWritten(run, sp) {
            const { x: X, y: Y } = sp._lazy || { x: sp.leafX, y: sp.leafY };
            if (!X)
                return;
            if (!run._wx || run._wx.length !== X.length) {
                run._wx = new Float64Array(X.length);
                run._wy = new Float64Array(X.length);
            }
            run._wx.set(X);
            run._wy.set(Y);
        }
        let _morphAbsorbing = false;
        function morphAbsorbEdits() {
            if (_morphAbsorbing || !morphRuns.length || morphLive.play)
                return 0;
            _morphAbsorbing = true;
            let n = 0;
            try {
                for (const run of morphRuns) {
                    const sp = morphTargetOf(run);
                    if (!sp || !run._wx)
                        continue;
                    if (run.exact && !sp._lazy && !run.push && sp.base && !sp.base.m && !(pushOf(sp) || { n: 1 }).n)
                        continue; // (asked for its leaves, and nothing done with them)
                    const { x: X, y: Y } = sp._lazy || { x: sp.leafX, y: sp.leafY };
                    if (!X)
                        continue;
                    let moved = X.length !== run._wx.length;
                    for (let i = 0; !moved && i < X.length; i++)
                        if (Math.abs(X[i] - run._wx[i]) > 1e-9 || Math.abs(Y[i] - run._wy[i]) > 1e-9)
                            moved = true;
                    if (!moved)
                        continue;
                    const msg = morphTakeEdit(run, sp);
                    if (msg) {
                        n++;
                        flashStatus(msg);
                    }
                }
                if (n) {
                    morphWrite();
                    morphBarSync();
                    _mrSig = '';
                    _tlSig = '';
                    drawAll();
                    scheduleSave();
                }
            } finally {
                _morphAbsorbing = false;
            }
            return n;
        }
        // the rigid motion a pose is carried by at t, undone: a function from the drawing back to the keys'
        function morphUndoCarry(run, t) {
            const steps = [];
            const lk = morphLookTurn(run, t);
            if (lk) {
                const c = morphCentreAt(run, t),
                    cs = Math.cos(-lk),
                    sn = Math.sin(-lk);
                steps.push((x, y) => [c.x + cs * (x - c.x) - sn * (y - c.y), c.y + sn * (x - c.x) + cs * (y - c.y)]);
            }
            const PX = morphParentXform(run, t);
            if (PX) {
                const [ax, ay] = PX.at(0, 0),
                    [bx, by] = PX.at(1, 0),
                    th = Math.atan2(by - ay, bx - ax),
                    cs = Math.cos(-th),
                    sn = Math.sin(-th);
                steps.push((x, y) => [cs * (x - ax) - sn * (y - ay), sn * (x - ax) + cs * (y - ay)]);
            }
            const MX = morphMotionXform(run, t); // PHYSICAL MOTIONS, undone before the path is
            if (MX)
                steps.push((x, y) => MX.inv(x, y));
            if (morphPathOf(run) || run.spin) {
                let ctr;
                if (run.exact)
                    ctr = morphTurnCentre(run, t, morphPoseExact(run, t, true));
                else {
                    const N = run.keys[0].x.length,
                        bx = new Float64Array(N),
                        by = new Float64Array(N);
                    morphPoseInto(run, t, bx, by, true);
                    let cx = 0,
                        cy = 0;
                    for (let i = 0; i < N; i++) {
                        cx += bx[i];
                        cy += by[i];
                    }
                    ctr = { x: cx / N, y: cy / N };
                }
                const q = morphPlace(run, t, ctr),
                    cs = Math.cos(-q.turn),
                    sn = Math.sin(-q.turn);
                steps.push((x, y) => [ctr.x + cs * (x - q.x) - sn * (y - q.y), ctr.y + sn * (x - q.x) + cs * (y - q.y)]);
            }
            return (x, y) => {
                let p = [x, y];
                for (const f of steps)
                    p = f(p[0], p[1]);
                return p;
            };
        }
        // the edited live shape taken in as a key; a line for the status bar, or '' when it was not
        function morphTakeEdit(run, sp) {
            if (run.fx && run.fx.kind)
                return 'your edit to morph ' + (morphRuns.indexOf(run) + 1) + ' was not kept: an effect on its detail cannot be carried back to its keys';
            const t = morphLive.t,
                back = morphUndoCarry(run, t),
                K = run.keys.length;
            let key,
                pushed = null;
            if (run.exact && (run.push || !sp._lazy)) { // PUSHES THAT MOVE OVER TIME
                pushed = morphPushEdit(run, sp);
                if (typeof pushed === 'string')
                    return pushed;
                exactCarry(pushed.was, back);
                key = exactCarry(pushed.now, back);
            } else if (run.exact) {
                // HOLES THAT MORPH: the holes drawn, as they are on the shape now, and as they were written
                const W = run.pose,
                    was = (W && W.h || []).filter(h => h.o > HOLE_SEEN),
                    now = sp._lazy ? morphHolesOf(sp._lazy) : [];
                if (!sp._lazy || sp._lazy.x.length !== run.keys[0].x.length || !sp._lazy.open !== !run.open || now.length !== was.length || now.some((h, i) => h.x.length !== was[i].x.length))
                    return 'your edit to morph ' + (morphRuns.indexOf(run) + 1) + ' was not kept: it changed the shape\'s corners, and every key needs as many';
                key = exactKeyOf(sp);
                if (W && W.h) { // a shut hole goes where the outline has gone
                    const [a, b, c, d, e, f] = morphAffineOf(W, key);
                    let i = 0;
                    key.h = W.h.map(h => h.o > HOLE_SEEN ? now[i++] : Object.assign(exactCarry(exactKeyCopy(h), (x, y) => [a * x + c * y + e, b * x + d * y + f]), { o: 0 }));
                }
                exactCarry(key, back);
            } else {
                if (!sp.leafX || sp.leafX.length !== run.keys[0].x.length)
                    return '';
                key = { x: new Float64Array(sp.leafX.length), y: new Float64Array(sp.leafX.length) };
                for (let i = 0; i < sp.leafX.length; i++)
                    [key.x[i], key.y[i]] = back(sp.leafX[i], sp.leafY[i]);
            }
            const edited = run.grads && sp.fill && sp.fill.grad ? fillCopy(sp.fill, mapOfPoints(back)) : null; // GRADIENTS THAT MORPH: moved as the shape was
            const effed = run.effs && sp.eff ? effCopy(sp.eff, mapOfPoints(back)) : null; // EFFECTS THAT MORPH, the same way
            const lined = run.pens ? lineGradOf(sp, mapOfPoints(back)) : null; // and a line's gradient
            const u = morphRunT(run, t);
            // on a key: within a step of the bar's track (a thousandth of a loop) of its time, round the loop
            let at = K === 1 ? 0 : -1,
                made = false;
            if (K > 1) {
                const T = morphKeyTimes(run);
                let best = 0.0015;
                T.forEach((v, k) => {
                    const d = K === 2 ? Math.abs(v - u) : Math.min(Math.abs(v - u), 1 - Math.abs(v - u));
                    if (d <= best) {
                        best = d;
                        at = k;
                    }
                });
            }
            if (at >= 0) {
                // On a key: the edit's change, carried back, added to that key, so the key keeps exactly
                // what it was plus what was done to it (the track's step can leave the pose a hair off the
                // key's own time, and a pose a hair into the blend is not quite the key).
                const old = run.keys[at];
                if (pushed)
                    key = morphPushAdd(old, pushed.was, pushed.now);
                else if (run.exact) {
                    const W = run.pose; // what was written: corners and handles
                    if (W && W.x.length === old.x.length) {
                        const and = (old, key, W) => { // a key, or a hole of one, and what was done to it
                            const nk = exactKeyCopy(old);
                            for (let j = 0; j < nk.x.length; j++) {
                                const [wx, wy] = back(W.x[j], W.y[j]);
                                nk.x[j] += key.x[j] - wx;
                                nk.y[j] += key.y[j] - wy;
                                nk.r[j] = key.r[j];
                                const e = key.c[j],
                                    we = W.c[j];
                                if (e && we && nk.c[j]) {
                                    const [a0, a1] = back(we[0], we[1]),
                                        [b0, b1] = back(we[2], we[3]);
                                    nk.c[j] = [nk.c[j][0] + e[0] - a0, nk.c[j][1] + e[1] - a1, nk.c[j][2] + e[2] - b0, nk.c[j][3] + e[3] - b1];
                                } else
                                    nk.c[j] = e;
                            }
                            return nk;
                        };
                        const nk = and(old, key, W);
                        if (old.h && key.h)
                            nk.h = old.h.map((h, i) => and(h, key.h[i], W.h[i].o > HOLE_SEEN ? morphHoleDrawn(W.h[i]) : W.h[i]));
                        key = nk;
                    }
                } else if (run._wx && run._wx.length === old.x.length) {
                    const nk = { x: Float64Array.from(old.x), y: Float64Array.from(old.y) };
                    for (let i = 0; i < nk.x.length; i++) {
                        const [wx, wy] = back(run._wx[i], run._wy[i]);
                        nk.x[i] += key.x[i] - wx;
                        nk.y[i] += key.y[i] - wy;
                    }
                    key = nk;
                }
                run.keys[at] = key;
                if (run.grads && run.grads[at] && edited && sp.fill !== run._fill)
                    run.grads[at] = edited;
                if (run.effs && run.effs[at] && effed && sp.eff !== run._eff)
                    run.effs[at] = effed;
                if (run.pens && run.pens[at] && run.pens[at].grad && lined && sp.lineGrad !== run._lineGrad)
                    run.pens[at] = Object.assign({}, run.pens[at], { grad: lined });
            } else {
                // a new key where you stand; every other key keeps its time
                const T = morphKeyTimes(run).slice();
                let pos = T.filter(v => v < u).length;
                const C = run.cols ? morphColOf(morphColourAt(run, t)) : null,
                    G = run.grads ? edited || null : null,
                    Q = run.pens ? Object.assign(morphPenAt(run, t, key), lined ? { grad: lined } : {}) : null;
                if (K === 2) { // a ramp becomes a loop of three, its end just before the loop comes round
                    T[1] = Math.min(T[1], 0.999);
                    pos = 1;
                }
                T.splice(pos, 0, Math.max(0, Math.min(0.998, u)));
                run.keys.splice(pos, 0, morphKeyMade(run, key));
                if (run.cols)
                    run.cols.splice(pos, 0, C);
                if (run.grads)
                    run.grads.splice(pos, 0, G);
                if (run.effs)
                    run.effs.splice(pos, 0, effed);
                if (run.pens)
                    run.pens.splice(pos, 0, Q);
                if (run.eases)
                    run.eases = K === 2 ? new Array(3).fill(run.eases[0]) : (run.eases.splice(pos, 0, run.eases[(pos - 1 + K) % K]), run.eases);
                run.times = morphTimesOk(T, K + 1) ? T : null;
                at = pos;
                made = true;
            }
            morphKeysNew(run);
            run._keyEpoch = (run._keyEpoch || 0) + 1;
            return made ? 'your edit is a new key ' + (at + 1) + ' of ' + run.keys.length + ', where you stand; the other keys keep their times'
                : (K === 1 ? 'your edit is the still\'s shape now' : 'your edit is key ' + (at + 1) + ' now');
        }
        // Every run at the same t. One pass, then ONE draw by the caller — N runs must not mean
        // N redraws of the same frame.
        function morphWrite() {
            for (const run of morphRuns)
                morphWriteRun(run);
        }
        function morphClockStop() {
            if (morphLive.raf) {
                cancelAnimationFrame(morphLive.raf);
                morphLive.raf = 0;
            }
            morphLive.play = false;
            morphLive.last = 0;
        }
        // Drop runs without touching the scene. This is what to do when something ELSE has already
        // replaced the page — a ladder, a fixture, a load — and the shapes the runs were writing
        // into are no longer there: restoring would put old keys back into a drawing that has
        // moved on, and keeping is a no-op because the poses are gone with everything else.
        function morphAbandon(runs, taken) { // taken: their keys are already put back, or in another morph
            const drop = runs || morphRuns.slice();
            for (const r of drop) {
                if (r.sp) {
                    delete r.sp._fade; // A MORPH THAT PLAYS ONCE: a shape left behind is drawn whole
                    delete r.sp._draw; // DRAWING A LINE ON: and whole
                    delete r.sp._drawRun;
                    delete r.sp._wk; // LINES THAT BLEND: its motion's size
                }
                const i = morphRuns.indexOf(r);
                if (i >= 0)
                    morphRuns.splice(i, 1);
            }
            for (const r of morphRuns) // ONE MORPH RIDING ANOTHER: a parent gone leaves its children where they are
                if (r.parent && morphRuns.indexOf(r.parent) < 0) {
                    const was = r.parent,
                        pieces = r.piece ? morphRuns.filter(q => q.piece && q.parent === was) : [];
                    r.parent = null;
                    if (pieces.length) { // DRAWINGS OF SEVERAL PIECES: the first of the rest leads now
                        r.piece = false;
                        if (!taken)
                            r.members = was.members;
                        for (const q of pieces)
                            if (q !== r)
                                q.parent = r;
                    }
                }
            if (!morphRuns.length) {
                morphClockStop();
                morphLive.path = null; // MOTION ALONG A PATH: the page has moved on without it
            }
            morphBarSync();
        }
        // Called wherever a page might have been swapped underneath a running morph. The check is
        // a reference lookup per run, so it is cheap enough to sit on the selection path, which is
        // the one thing every page-replacing operation in this file ends with.
        let _morphStaleGuard = false;
        function morphCheckStale() {
            if (!morphRuns.length || _morphStaleGuard)
                return;
            const gone = morphRuns.filter(r => !morphTargetOf(r));
            if (!gone.length)
                return;
            _morphStaleGuard = true;
            try {
                morphAbandon(gone);
            } finally {
                _morphStaleGuard = false;
            }
        }
        // A standalone copy of a run's shape as it stands right now. Deliberately minimal and
        // built the same way the live shape was: leaves are the origin, the reference follows.
        function morphPoseClone(sp, label, run) {
            if (run && run.exact) { // an exact morph's pose is kept as an exact shape, corners and all
                const P = exactKeyCopy(run.pose || morphPoseExact(run, morphLive.t)),
                    clone = {
                        refLength: 0,
                        source: 'draw',
                        dirty: false,
                        stroke: sp.stroke || null,
                        lineGrad: lineGradOf(sp),
                        strokeOpacity: sp.strokeOpacity != null ? sp.strokeOpacity : null,
                        lineStyle: sp.lineStyle || null,
                        lineWidth: sp.lineWidth,
                        fill: sp.fill ? Object.assign({}, sp.fill) : null,
                        eff: sp._wk > 0 ? effCopy(sp.eff, [sp._wk, 0, 0, sp._wk, 0, 0]) : sp.eff || null, // EFFECTS
                        gname: label || null
                    };
                if (sp._wk > 0)
                    lineStyleScale(clone, sp._wk); // as wide as it is here
                makeLazy(clone, P.x, P.y, 0, null, { exact: true, round: hasRound(P.r) ? P.r : null, ctrl: hasCtrl(P.c) ? P.c : null, holes: morphHolesAt(run, P) });
                return clone;
            }
            const lx = Float64Array.from(sp.leafX),
                ly = Float64Array.from(sp.leafY);
            return {
                refX: Float64Array.from(lx),
                refY: Float64Array.from(ly),
                leafX: lx,
                leafY: ly,
                srcCoV: 0,
                refLength: 0,
                source: 'draw',
                dirty: false,
                stroke: sp.stroke || null,
                lineGrad: lineGradOf(sp),
                strokeOpacity: sp.strokeOpacity != null ? sp.strokeOpacity : null,
                lineStyle: sp.lineStyle && sp._wk > 0 && sp.lineStyle.w > 0 ? Object.assign({}, sp.lineStyle, { w: sp.lineStyle.w * sp._wk }) : sp.lineStyle || null,
                lineWidth: sp.lineWidth,
                fill: sp.fill ? Object.assign({}, sp.fill) : null,
                eff: sp.eff || null, // EFFECTS
                gname: label || null
            };
        }
        // ── KEEP IS ADDITIVE ─────────────────────────────────────────────────────────
        // The first version of keep was a one-way door: it stopped the morph, froze the pose and
        // consumed the keys, so the only way back to a running morph was two undos and a fresh
        // selection — and the pose you had found was gone with the generator that made it. That
        // contradicted the one claim the live morph is built on. If nothing is baked and every
        // pose is a real shape, then collecting a pose should COST nothing, and the button that
        // collects one should be pressable twice.
        //
        // So keep drops a copy of each run's current pose into the scene, immediately after the
        // live shape, and the morph keeps running. Scrub, keep, scrub, keep and you have built a
        // strip by hand — the same object morphLadder produces in one shot, except that you chose
        // every cell. `exit` is now the only way out, and it still puts the keys back.
        //
        // The old behaviour is still there under shift, because collapsing two shapes into one
        // chosen blend IS a real use — that is the reading where the keys were scaffolding.
        function morphKeep(consume) {
            if (!morphRuns.length)
                return 0;
            if (consume) {
                // Freeze: the live shapes stay exactly where they are and stop being live. Their
                // keys go with the runs, which is the whole point of this reading.
                const n = morphRuns.length;
                for (const run of morphRuns)
                    if (run.leaves && morphTargetOf(run)) // (its leaves are counted for the morph: PUSHES THAT MOVE OVER TIME)
                        morphLeavesTurn(run, false);
                morphRunPathsRelease(morphRuns.slice()); // EACH MORPH ITS OWN PATH
                morphPathRelease(true); // MOTION ALONG A PATH: the path back where it was
                morphAbandon();
                rebuildScroller();
                applyShapeSelection(new Set());
                pushHistory();
                scheduleSave();
                drawAll();
                return n;
            }
            let made = 0;
            const label = 'pose t=' + morphLive.t.toFixed(3);
            for (const lead of morphRuns) { // DRAWINGS OF SEVERAL PIECES: a drawing's pose is a drawing, grouped as it is
                const pieces = lead.piece || morphPiecesOf(lead).length < 2 ? [] : morphPiecesOf(lead).filter(r => morphTargetOf(r) && morphOpenAt(r, morphLive.t) !== 0);
                if (!pieces.length)
                    continue;
                const order = pieces.sort((a, b) => state.subpaths.indexOf(a.sp) - state.subpaths.indexOf(b.sp)),
                    clones = order.map(r => morphPoseClone(r.sp, order.length < 2 ? label : null, r));
                if (clones.length > 1) {
                    const gid = state.nextGid++;
                    clones.forEach(c => c.gid = gid);
                    clones[0].groupLead = true;
                    clones[0].gname = label;
                }
                const top = order[order.length - 1].sp,
                    anchor = lead.tail && state.subpaths.indexOf(lead.tail) >= 0 ? lead.tail : top;
                state.subpaths.splice(state.subpaths.indexOf(anchor) + 1, 0, ...clones);
                lead.tail = clones[clones.length - 1];
                made++;
            }
            for (const run of morphRuns) {
                const sp = morphTargetOf(run);
                if (!sp || run.piece || morphPiecesOf(run).length > 1)
                    continue;
                // After the LAST pose this run dropped, not after the live shape — otherwise each keep
                // shoulders in front of the previous one and a hand-built strip reads backwards. If
                // that pose has since been deleted or moved away, fall back to the live shape.
                const anchor = (run.tail && state.subpaths.indexOf(run.tail) >= 0) ? run.tail : sp;
                const clone = morphPoseClone(sp, label, run);
                state.subpaths.splice(state.subpaths.indexOf(anchor) + 1, 0, clone);
                run.tail = clone;
                made++;
            }
            if (!made)
                return 0;
            rebuildSignalSelect();
            rebuildScroller();
            pushHistory();
            scheduleSave();
            drawAll();
            return made;
        }
        // Put every run's keys back where they came from. Each run remembers the subpaths it
        // lifted out, so the restore is a splice AT THE LIVE SHAPE rather than a wholesale swap
        // of state.subpaths — which is what lets several runs exit independently and in any order
        // without fighting over indices, and leaves everything drawn since then alone.
        function morphExit(runs) {
            const list = runs ? [...new Set(runs.flatMap(r => morphPiecesOf(r.piece ? r.parent : r)))] : morphRuns.slice(); // (a drawing goes whole)
            if (!list.length)
                return 0;
            let arr = state.subpaths;
            for (const run of list) {
                if (!run.inPlace) {
                    if (!run.piece) // (a drawing's keys are its lead's to give back)
                        arr = run.members.slice();
                    continue;
                } // solo owned the whole page
                const out = [];
                let placed = false;
                for (const sp of arr) {
                    if (sp === run.sp) {
                        for (const m of run.members)
                            out.push(m);
                        placed = true;
                    }
                    else
                        out.push(sp);
                }
                // Its slot is gone — something deleted the live shape. The keys still deserve to come
                // back; they go on the end rather than nowhere.
                if (!placed)
                    for (const m of run.members)
                        out.push(m);
                arr = out;
            }
            state.subpaths = arr;
            morphRunPathsRelease(list); // EACH MORPH ITS OWN PATH: each back where it was
            if (morphRuns.every(r => list.indexOf(r) >= 0))
                morphPathRelease(true); // MOTION ALONG A PATH: the path back where it was
            morphAbandon(list, true);
            rebuildSignalSelect();
            rebuildScroller();
            applyShapeSelection(new Set());
            pushHistory();
            scheduleSave();
            drawAll();
            return list.length;
        }
        // The old two-way entry point, kept because it is what every fixture calls and because
        // "stop, and either keep what is on screen or put it back" is still the honest summary.
        function morphStop(keep) {
            return keep ? morphKeep(true) : morphExit(null);
        }
        function morphTick(now) {
            morphLive.raf = 0;
            if (!morphRuns.length || !morphLive.play)
                return;
            // Something took a live shape out from under us — an undo, a delete, a fixture that
            // rebuilt the page. Drop those runs and carry on with whatever is left.
            morphCheckStale();
            if (!morphRuns.length) {
                morphClockStop();
                morphBarSync();
                drawAll();
                return;
            }
            const dt = morphLive.last ? Math.min(0.1, (now - morphLive.last) / 1000) : 0;
            morphLive.last = now;
            const t1 = morphLive.t + dt * morphLive.speed,
                stop = morphStopsPlayed() ? morphStopCrossed(state.morphStops, morphLive.t, t1) : null;
            if (stop != null) { // STOPS: the clock waits here
                morphLive.t = stop >= 1 ? 1 - 1e-9 : stop;
                morphClockStop();
                morphWrite();
                morphCameraFollow();
                morphBarSync();
                drawAll();
                const i = state.morphStops.indexOf(stop);
                flashStatus(stop >= 1 ? 'the end' + (EMBED ? ' — click to start again' : ' — play starts it again')
                    : 'stop ' + (i + 1) + ' of ' + state.morphStops.length + (EMBED ? ' — click, or →, to go on' : ' — play goes on'));
                return;
            }
            morphLive.t = t1 % 1;
            morphWrite();
            morphCameraFollow(); // A CAMERA
            morphBarSync();
            drawAll();
            morphLive.raf = requestAnimationFrame(morphTick);
        }
        // A CAMERA, AND STOPS, in the editor. The camera moves the view only while the scene is played or
        // scrubbed, so a pan or a zoom of your own, paused, stays yours; the timeline's "camera" switch
        // turns following off altogether. Stops are played through in an embed always, and in the editor
        // when the timeline says so: while you build a scene its loop keeps coming round.
        function morphStopsPlayed() {
            return !!(state.morphStops && state.morphStops.length) && (EMBED || !!state.morphStopsOn);
        }
        function morphCameraFollow() {
            if (!morphRuns.length || !state.morphCamera || !state.morphCamera.length || state.morphCamFollow === false)
                return;
            const B = morphCameraAt(state.morphCamera, morphLive.t);
            if (B)
                morphViewOfBox(B);
        }
        // the view that shows box B whole, centred in the canvas
        function morphViewOfBox(B) {
            const w = cv.clientWidth,
                h = cv.clientHeight,
                hR = state.hRun || 1;
            if (!(w > 0 && h > 0))
                return;
            const bw = Math.max(1e-9, (B[2] - B[0]) / hR),
                bh = Math.max(1e-9, (B[3] - B[1]) / hR);
            state.view.panX = (B[0] + B[2]) / 2 / hR;
            state.view.panY = (B[1] + B[3]) / 2 / hR;
            state.view.zoom = Math.min(w / bw, h / bh) / (Math.min(w, h) * 0.40);
        }
        // what the canvas shows now, as a box in the page's units
        function morphViewBox() {
            const w = cv.clientWidth,
                h = cv.clientHeight,
                a = pxToWorld(0, h, w, h),
                b = pxToWorld(w, 0, w, h);
            return [a.x, a.y, b.x, b.y];
        }
        // go on from a stop (or from the end, start again); or back to the stop before
        function morphStopGo(dir) {
            if (!morphRuns.length)
                return;
            if (dir < 0) {
                morphSetT(morphStopBefore(state.morphStops, morphLive.t));
                return;
            }
            if (morphLive.t >= 1 - 1e-6)
                morphLive.t = 0;
            morphLive.play = true;
            morphLive.last = 0;
            morphBarSync();
            if (!morphLive.raf)
                morphLive.raf = requestAnimationFrame(morphTick);
        }
        // Selecting another run's live shape as a key CONSUMES that run: its shape is about to
        // leave the scene, so it cannot stay live. Its original keys are inherited by the new
        // run rather than dropped, so `exit` still unwinds all the way back to what you drew —
        // one press, however many morphs deep the selection went.
        function morphMembersOf(src) {
            const eaten = morphRuns.filter(r => src.indexOf(r.sp) >= 0),
                members = [];
            for (const sp of src) {
                const owner = eaten.find(r => r.sp === sp);
                if (owner)
                    members.push(...owner.members);
                else
                    members.push(sp);
            }
            return { eaten, members };
        }
        // MANY SHAPES AT ONCE (26 Dec 2026, Tom: "yes, fix the freeze next"). Sixty shapes made live by their leaves froze the page
        // for seven seconds, and two hundred for half a minute: each was brought to the finest one's number of leaves by weighing
        // every one of its leaves for every new one, twice over. The curve through N leaves is N harmonics (tvf-core.js), so
        // n leaves of it are one transform there and one back, here for both coordinates in one. The same points, to
        // rounding. (x + iy, leaves at the middles of their arcs, N and n powers of two and n the larger.)
        function morphLeavesFine(X, Y, n) {
            const N = X.length,
                Z = morphFwd(Float64Array.from(X), Float64Array.from(Y)),
                out = { re: new Float64Array(n), im: new Float64Array(n) },
                put = (h, k, half) => { // harmonic h, bin k of the N: from the old leaves' middles to the new ones'
                    const a = Math.PI * h * (1 / n - 1 / N),
                        c = Math.cos(a) * half * n / N,
                        s = Math.sin(a) * half * n / N,
                        i = (h + n) % n;
                    out.re[i] += Z.re[k] * c - Z.im[k] * s;
                    out.im[i] += Z.re[k] * s + Z.im[k] * c;
                };
            for (let k = 0; k < N; k++)
                if (k !== N / 2)
                    put(k < N / 2 ? k : k - N, k, 1);
            put(N / 2, N / 2, 0.5); // the top one is half each way round
            put(-N / 2, N / 2, 0.5);
            return morphInv(out.re, out.im);
        }
        // the shapes' leaves as a morph's keys: as many on each, and lined up
        function morphLeafKeys(src, inPlace, align) {
            const hR = state.hRun || 1,
                N = Math.max(...src.map(sp => sp.leafX.length));
            // Two copies of every key: one centred, one where it stands. The centred set is what
            // the alignment is measured on and what a solo morph blends; the standing set is what
            // an in-place morph blends, so the pose travels between the two positions the drawing
            // already put them in. resample is a kernel interpolation whose weights sum to one, so
            // it commutes with the translation and the pair stays a pair.
            const cen = [],
                raw = [];
            for (const sp of src) {
                let cx = 0,
                    cy = 0;
                const n = sp.leafX.length;
                for (let k = 0; k < n; k++) {
                    cx += sp.leafX[k];
                    cy += sp.leafY[k];
                }
                cx /= n;
                cy /= n;
                let R = new tvf.Shape(Float64Array.from(sp.leafX, v => v / hR),
                Float64Array.from(sp.leafY, v => v / hR));
                let C = new tvf.Shape(Float64Array.from(sp.leafX, v => (v - cx) / hR),
                Float64Array.from(sp.leafY, v => (v - cy) / hR));
                if (R.N !== N && isPow2(R.N) && isPow2(N)) {
                    const F = morphLeavesFine(C.x, C.y, N);
                    C = new tvf.Shape(F.re, F.im);
                    R = new tvf.Shape(F.re.map(v => v + cx / hR), F.im.map(v => v + cy / hR));
                } else if (R.N !== N) {
                    R = R.resample(N);
                    C = C.resample(N);
                }
                raw.push(R);
                cen.push(C);
            }
            const plans = cen.map((S, i) => (i === 0 || !align) ? null : morphAlignPlan(cen[0], S));
            const base = inPlace ? raw : cen;
            return base.map((S, i) => morphApplyPlan(S, plans[i])).map(S => ({
                x: Float64Array.from(S.x, v => v * hR),
                y: Float64Array.from(S.y, v => v * hR)
            }));
        }
        // a run of these keys and its live shape, which looks as the first of the shapes in src does
        function morphRunOf(src, keys, o) {
            const N = keys[0].x.length,
                fills = src.map(sp => !o.open && sp._lazy && sp._lazy.open ? null : sp.fill), // (a line's is not drawn, and must not be if it closes)
                look = {
                    refLength: 0,
                    source: 'draw',
                    dirty: false,
                    stroke: src[0].stroke || null,
                    lineWidth: src[0].lineWidth,
                    strokeOpacity: src[0].strokeOpacity,
                    lineStyle: src[0].lineStyle || null, // an arrow keeps its heads
                    fill: fills[0] || null,
                    eff: src[0].eff || null
                },
                pens = morphPensOf(src, keys, o.exact, o.inPlace), // LINES THAT BLEND
                grads = morphGradsOf(fills, src, keys, o.exact, o.inPlace), // GRADIENTS THAT MORPH
                effs = morphEffsOf(src, keys, o.exact, o.inPlace), // EFFECTS THAT MORPH
                page = src.some(sp => linePageW(sp) != null);
            // dashes of no length are nothing but their ends, so a key with those says what the ends are
            const dots = src.find(sp => lineWidthOf(sp) > 0 && dashPattern(lineStyleOf(sp).dash, 1).some((v, i) => i % 2 === 0 && v < 0.01));
            if (pens && dots) {
                const L = lineStyleOf(dots);
                look.lineStyle = lineStyleMade(Object.assign(lineStyleOf(look), { cap: L.dash === 'dot' ? undefined : L.cap }));
            }
            if (pens && page !== morphPenPage(look)) // the unit the widths blend in (every pose sets its own)
                look.lineStyle = lineStyleMade(Object.assign(lineStyleOf(look), { w: page ? Math.max(...pens.map(p => p.w)) : 0 }));
            return {
                keys,
                exact: o.exact, // MORPHS THAT KEEP THEIR CORNERS
                push: null, // PUSHES THAT MOVE OVER TIME
                leaves: 0,
                open: o.open, // DRAWING A LINE ON: a line
                curved: o.exact ? morphExactCurved(keys) : null,
                cols: morphColsOf(fills.map(fillFlat), !!grads), // COLOUR THAT MORPHS
                grads,
                effs,
                pens,
                // an exact morph's live shape is an exact shape, made again every frame (morphWriteExact)
                sp: o.exact ? look : Object.assign(look, {
                    refX: new Float64Array(N),
                    refY: new Float64Array(N),
                    leafX: new Float64Array(N),
                    leafY: new Float64Array(N),
                    srcCoV: 0
                }),
                inPlace: o.inPlace,
                lag: o.exact ? 0 : o.lag,
                spec: null,
                freq: null,
                fx: o.exact ? null : state.morphFx ? { kind: state.morphFx, amount: state.morphFxAmount != null ? state.morphFxAmount : 0.5 } : null, // DETAIL EFFECTS
                // For solo the run owned the whole page, so what it has to put back IS the whole page.
                members: o.inPlace ? o.members : state.subpaths.slice()
            };
        }
        // new runs, in the order they are drawn, set going in the place of the shapes at idx
        function morphRunsLive(runs, idx, eaten, inPlace, name) {
            if (state.editMode)
                exitEditMode();
            if (eaten.length)
                morphAbandon(eaten, true);
            // The clock is shared, so a NEW run does not reset it — the others are mid-flight and
            // yanking t back to 0 would jump every one of them. Only the first run sets the clock.
            if (!morphRuns.length) {
                morphLive.t = 0;
                morphClockStop();
                state.morphCamera = []; // A CAMERA, AND STOPS: a new scene's, not the last one's
                state.morphStops = [];
            }
            morphRuns.push(...runs);
            state.selected.clear();
            state.activeSet = new Set();
            state.activeSp = -1;
            const live = runs.map(r => r.sp);
            if (inPlace) {
                // The live shape takes the FIRST key's slot, so it lands in the drawing order its
                // sources occupied rather than on top of everything.
                const drop = new Set(idx),
                    at = Math.min(...idx),
                    kept = [];
                for (let i = 0; i < state.subpaths.length; i++) {
                    if (i === at)
                        kept.push(...live);
                    if (!drop.has(i))
                        kept.push(state.subpaths[i]);
                }
                state.subpaths = kept;
            } else {
                state.subpaths = live;
                state.svgName = name;
                state.lastLoadInfo = {
                    totalElements: live.length,
                    multiSubpath: live.length > 1,
                    subpathCount: live.length
                };
            }
            morphWrite();
            rebuildSignalSelect();
            rebuildScroller();
            closeMenu();
            applyShapeSelection(new Set());
            // No camera move in place. The scene is standing and the whole reason to morph in it is
            // to judge the pose against its neighbours — a refit would throw that comparison away.
            if (!inPlace)
                fitToView(null);
            morphBarSync();
            drawAll();
            pushHistory();
            scheduleSave();
        }
        // ── DRAWINGS OF SEVERAL PIECES (25 Dec 2026, Tom: "Work on pieces next") ────────────────────────────
        // Most drawings are more than one shape: 73 in a hundred of Material Design's icons are, and a word, a logo
        // or an emoji is. A morph was one shape's: two groups selected became one morph with every piece of both a
        // key of it. Now, when what is selected is two or more drawings and any of them is a group, each drawing is a
        // key, and each piece of the first goes to a piece of the next. Every piece is a morph of its own (a track:
        // its keys, corners, holes and colour, as any morph has), and the tracks are one drawing:
        //   which goes to which   the piece nearest its own place in the other drawing, and of about its size and
        //                         colour (the two drawings laid over each other, box on box);
        //   a piece left over     opens from a point at its own place, or closes to it (morphOpenAt: at the point
        //                         itself it is out of sight, an outline's width and all);
        //   what lies over what   as in every key, wherever two pieces overlap there;
        //   moving as one         the piece nearest the middle leads, and the others ride it (run.parent) as its
        //                         pieces (run.piece), so a spin, a motion or a path given to the drawing is the lead's
        //                         and carries them all. The live shapes are a group, so they are picked and moved as one.
        // A group on its own is not a drawing to morph: its shapes are keys, as they were.
        function morphDrawingsIn(sel) {
            const sets = [],
                by = new Map();
            for (const i of sel) {
                const g = state.subpaths[i].gid;
                if (g == null)
                    sets.push([i]);
                else if (by.has(g))
                    by.get(g).push(i);
                else {
                    by.set(g, [i]);
                    sets.push(by.get(g));
                }
            }
            return sets.length > 1 && sets.some(s => s.length > 1) ? sets.map(s => s.sort((a, b) => a - b)) : null;
        }
        // the live shapes of the drawing this run leads, as a group: picked and moved as one
        function morphDrawingGroup(lead, runs = morphPiecesOf(lead)) {
            if (runs.length < 2)
                return;
            const gid = state.nextGid++;
            for (const r of runs) {
                r.sp.gid = gid;
                r.sp.groupLead = r === lead;
            }
        }
        // the runs of the drawing this one leads, itself first; or itself alone
        function morphPiecesOf(run) {
            return [run].concat(morphRuns.filter(r => r.piece && r.parent === run));
        }
        // Which piece of each drawing goes with which: D, a list of pieces a drawing, each { box, kind, col, ring, holes }.
        // Gives the tracks in the order they are drawn, each { j, p }: at every drawing the piece it is there (-1: none,
        // shut) and its place.
        function morphPiecesPair(D) {
            const box = D.map(d => {
                    const x0 = Math.min(...d.map(q => q.box.x0)), x1 = Math.max(...d.map(q => q.box.x1)),
                        y0 = Math.min(...d.map(q => q.box.y0)), y1 = Math.max(...d.map(q => q.box.y1)),
                        s = Math.max(x1 - x0, y1 - y0) || 1;
                    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.max(x1 - x0, 0.3 * s), h: Math.max(y1 - y0, 0.3 * s), s }; // a row's height is not stretched to a square's
                }),
                mid = D.map(d => d.map(({ box: b }) => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }))),
                size = D.map((d, k) => d.map(({ box: b }) => Math.max(1e-6, Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / box[k].s))),
                place = (a, b, p) => ({ x: box[b].x + (p.x - box[a].x) * box[b].w / box[a].w, y: box[b].y + (p.y - box[a].y) * box[b].h / box[a].h }),
                NEVER = 1e6; // a line and a filled outline are not one shape
            const round = q => { // 160 places evenly round its outline
                    if (q.round)
                        return q.round;
                    const { x, y } = q.ring,
                        n = x.length,
                        len = Array.from({ length: n }, (_, i) => Math.hypot(x[(i + 1) % n] - x[i], y[(i + 1) % n] - y[i])),
                        step = len.reduce((a, b) => a + b, 0) / 160 || 1;
                    q.round = [];
                    for (let i = 0, at = 0; i < n; at -= len[i++])
                        for (; at < len[i]; at += step)
                            q.round.push([x[i] + (x[(i + 1) % n] - x[i]) * at / len[i], y[i] + (y[(i + 1) % n] - y[i]) * at / len[i]]);
                    return q.round;
                },
                ink = (q, x, y) => exactInside(q.ring, x, y) && !q.holes.some(h => exactInside(h, x, y)),
                laps = (p, q) => { // whether it matters which of the two is drawn over the other
                    if (p.box.x0 > q.box.x1 || q.box.x0 > p.box.x1 || p.box.y0 > q.box.y1 || q.box.y0 > p.box.y1)
                        return false;
                    if (p.plain && p.plain === q.plain)
                        return false;
                    return round(p).some(([x, y]) => ink(q, x, y)) || round(q).some(([x, y]) => ink(p, x, y));
                },
                known = D.map(d => d.map(() => [])),
                over = (k, a, b) => a > b ? over(k, b, a) : known[k][a][b] != null ? known[k][a][b] : (known[k][a][b] = laps(D[k][a], D[k][b]));
            const tracks = D[0].map((_, j) => ({ j: [j], p: [mid[0][j]] }));
            for (let k = 1; k < D.length; k++) {
                const last = tracks.map(T => { // the last drawing it was a piece of
                        let q = k - 1;
                        while (T.j[q] < 0)
                            q--;
                        return q;
                    }),
                    cost = tracks.map((T, i) => {
                        const q = last[i],
                            was = D[q][T.j[q]],
                            p = place(k - 1, k, T.p[k - 1]);
                        return D[k].map((to, j) => {
                            const u = (p.x - mid[k][j].x) / box[k].w,
                                v = (p.y - mid[k][j].y) / box[k].h,
                                g = Math.log(size[k][j] / size[q][T.j[q]]),
                                c = was.col && to.col ? (was.col.r - to.col.r) ** 2 + (was.col.g - to.col.g) ** 2 + (was.col.b - to.col.b) ** 2 : 0;
                            return T.j.every((i, h) => i < 0 || morphOneKind(D[h][i].kind, to.kind))
                                ? u * u + v * v + 0.05 * g * g + 0.1 * c + (q < k - 1 ? 0.5 : 0) // one shut before opens again only if there is no other
                                    + ((was.kind === 'line') !== (to.kind === 'line') ? 0.1 : 0) : NEVER; // a line sooner to a line than to a ring
                        });
                    });
                // nearest first, then two swapped as long as that helps
                const mate = new Array(tracks.length).fill(-1),
                    of = new Array(D[k].length).fill(-1),
                    at = (i, j) => j < 0 ? 0 : cost[i][j],
                    all = [];
                cost.forEach((r, i) => r.forEach((c, j) => c < NEVER && all.push([c, i, j])));
                for (const [, i, j] of all.sort((a, b) => a[0] - b[0]))
                    if (mate[i] < 0 && of[j] < 0) {
                        mate[i] = j;
                        of[j] = i;
                    }
                for (let again = true, g = 0; again && g < 50; g++) {
                    again = false;
                    for (let i = 0; i < mate.length; i++)
                        for (let l = 0; l < i; l++) {
                            const a = mate[i],
                                b = mate[l];
                            if (a !== b && at(i, b) + at(l, a) < at(i, a) + at(l, b) - 1e-9) {
                                mate[i] = b;
                                mate[l] = a;
                                again = true;
                            }
                        }
                }
                // two that lie one over the other in both drawings, and the other way about in the second, change places
                for (let again = true, g = 0; again && g < 20; g++) {
                    again = false;
                    for (let i = 0; i < mate.length; i++)
                        for (let l = 0; l < mate.length; l++) {
                            const a = tracks[i].j[k - 1],
                                b = tracks[l].j[k - 1];
                            if (a >= 0 && b >= 0 && a < b && mate[i] >= 0 && mate[l] >= 0 && mate[i] > mate[l] && over(k - 1, a, b) && over(k, mate[i], mate[l])
                                && cost[i][mate[l]] < NEVER && cost[l][mate[i]] < NEVER) {
                                [mate[i], mate[l]] = [mate[l], mate[i]];
                                again = true;
                            }
                        }
                }
                tracks.forEach((T, i) => {
                    T.j[k] = mate[i];
                    T.p[k] = mate[i] >= 0 ? mid[k][mate[i]] : place(k - 1, k, T.p[k - 1]);
                });
                // one with no partner opens here, drawn just over the piece it is drawn over in this drawing
                D[k].forEach((_, j) => {
                    if (mate.includes(j))
                        return;
                    const T = { j: new Array(k).fill(-1).concat(j), p: [] };
                    T.p[k] = mid[k][j];
                    for (let q = k - 1; q >= 0; q--)
                        T.p[q] = place(q + 1, q, T.p[q + 1]);
                    let under = -1;
                    tracks.forEach((U, i) => {
                        if (U.j[k] >= 0 && U.j[k] < j && (under < 0 || U.j[k] > tracks[under].j[k]))
                            under = i;
                    });
                    tracks.splice(under + 1, 0, T);
                });
            }
            // that order, changed only where two pieces overlap in some drawing and are drawn the other way about there
            const under = (A, B) => D.some((_, k) => A.j[k] >= 0 && B.j[k] >= 0 && A.j[k] < B.j[k] && over(k, A.j[k], B.j[k])),
                left = tracks.slice(),
                out = [];
            while (left.length) {
                const i = left.findIndex(T => !left.some(U => U !== T && under(U, T)));
                if (i >= 0) {
                    out.push(left.splice(i, 1)[0]);
                    continue;
                }
                // no order suits every drawing: of the pieces that lie over each other in a circle, the smallest that is in
                // two drawings closes in the one and opens in the other
                const way = [];
                let T = left[0];
                while (!way.includes(T)) {
                    way.push(T);
                    T = left.find(U => U !== way[way.length - 1] && under(U, way[way.length - 1]));
                }
                const big = U => Math.max(...U.j.map((j, k) => j < 0 ? 0 : size[k][j])),
                    U = way.slice(way.indexOf(T)).filter(U => U.j.filter(j => j >= 0).length > 1).reduce((a, b) => big(b) < big(a) ? b : a),
                    first = U.j.findIndex(j => j >= 0),
                    half = keep => { // the piece where keep says, and its place in the other drawings carried from there
                        const p = [];
                        U.j.forEach((j, k) => p[k] = keep(k) ? U.p[k] : null);
                        for (let k = 1; k < p.length; k++)
                            p[k] = p[k] || (p[k - 1] && place(k - 1, k, p[k - 1]));
                        for (let k = p.length - 2; k >= 0; k--)
                            p[k] = p[k] || place(k + 1, k, p[k + 1]);
                        return { j: U.j.map((j, k) => keep(k) ? j : -1), p };
                    };
                left.splice(left.indexOf(U), 1, half(k => k === first), half(k => k > first && U.j[k] >= 0));
            }
            return out;
        }
        // for each of K keys, which of those at `on` is nearest to it, round the loop
        function morphNearest(K, on) {
            return Array.from({ length: K }, (_, k) => on.reduce((a, q, i) => {
                const d = K > 2 ? Math.min(Math.abs(q - k), K - Math.abs(q - k)) : Math.abs(q - k);
                return d < a.d ? { d, i } : a;
            }, { d: Infinity, i: 0 }).i);
        }
        // a key shut to a point at p
        function morphShutKey(K, exact, p) {
            if (exact)
                return exactCarry(exactKeyCopy(K), () => [p.x, p.y], 0);
            return { x: new Float64Array(K.x.length).fill(p.x), y: new Float64Array(K.x.length).fill(p.y) };
        }
        // a key made from the pose where the clock stands: where the run is out of sight, its pose is a scrap of itself, and
        // the key is shut, or the scrap would be seen
        function morphKeyMade(run, key) {
            if (morphOpenAt(run, morphLive.t) !== 0)
                return key;
            const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
            return morphShutKey(key, run.exact, { x: mean(key.x), y: mean(key.y) });
        }
        // the keys at which a run is shut to a point, or null; a key put there by hand counts as well as one of a drawing's
        function morphShuts(run) {
            const was = run._shutOf;
            if (!was || was.length !== run.keys.length || was.some((K, k) => K !== run.keys[k])) {
                run._shutOf = run.keys.slice();
                const size = run.keys.map(K => Math.max(Math.max(...K.x) - Math.min(...K.x), Math.max(...K.y) - Math.min(...K.y))),
                    top = Math.max(...size);
                run._shut = size.some(s => s <= 1e-6 * top) ? size.map(s => s <= 1e-6 * top) : null; // (all of them, should its open keys be taken away)
            }
            return run._shut;
        }
        // how much of a run that shuts somewhere is seen at t: none at the point, all of it a tenth of the way from there;
        // undefined for one that never shuts
        function morphOpenAt(run, t) {
            const S = morphShuts(run);
            if (!S)
                return undefined;
            const w = morphWeightsOf(morphRunT(run, t), run.keys.length, run);
            const open = 10 * (1 - S.reduce((a, s, k) => a + (s ? w[k] : 0), 0));
            return open < 1e-6 ? 0 : Math.min(1, open); // (at a shut key the weights sum to 1 but for rounding)
        }
        function morphDrawingsStart(sets, inPlace, align, lag) {
            const D = sets.map(s => s.map(i => state.subpaths[i])),
                corners = state.morphCorners !== false;
            // a piece as the pairing reads it
            const kindOf = sp => corners && morphKindOf(sp) || (sp && sp.leafX && sp.leafX.length >= 3 ? 'shape' : null), // LINES THAT MATCH
                P = D.map(d => d.map(sp => corners && !(lag > 0) && !state.morphFx ? morphAsDrawn(sp) : sp).filter(kindOf).map(sp => { // (a pushed shape as it is drawn: PUSHES THAT MOVE OVER TIME)
                    const lz = sp._lazy,
                        line = lineWidthOf(sp) > 0,
                        full = sp.fill && !sp.fill.grad && !(sp.fill.opacity < 1) && !line;
                    return {
                        sp,
                        kind: kindOf(sp),
                        box: morphShapeBox(sp),
                        col: morphColOf(sp.fill),
                        plain: full ? sp.fill.color : null, // one full colour and no outline: over another of the same it cannot be told
                        ring: lz ? exactDenseOf(exactKeyOf(sp)) : { x: sp.leafX, y: sp.leafY },
                        holes: lz && !lz.open ? morphHolesOf(lz).map(exactDenseOf) : []
                    };
                }));
            if (P.some(d => !d.length)) {
                flashStatus('morph: one of those drawings has nothing in it to morph');
                return null;
            }
            const { eaten, members } = morphMembersOf(D.flat()),
                K = P.length,
                centre = P.map(d => ({ // of a drawing: where a solo morph puts it, and what its lead is nearest
                    x: (Math.min(...d.map(q => q.box.x0)) + Math.max(...d.map(q => q.box.x1))) / 2,
                    y: (Math.min(...d.map(q => q.box.y0)) + Math.max(...d.map(q => q.box.y1))) / 2
                })),
                tracks = morphPiecesPair(P);
            const runs = tracks.map(T => {
                const on = T.j.map((_, k) => k).filter(k => T.j[k] >= 0),
                    pieces = on.map(k => P[k][T.j[k]].sp),
                    exact = corners && pieces.every(sp => sp._lazy && sp._lazy.exact),
                    src = exact ? pieces : pieces.map(sp => sp.drawn || sp),
                    lines = exact && src.some(sp => sp._lazy.open) ? morphLineKeys(src, align) : null,
                    open = !!lines && lines.open,
                    made = lines ? lines.keys : exact ? morphExactKeys(src, true, align) : morphLeafKeys(src, true, align),
                    near = morphNearest(K, on),
                    keys = P.map((_, k) => T.j[k] >= 0 ? made[near[k]] : morphShutKey(made[near[k]], exact, T.p[k]));
                if (!inPlace)
                    keys.forEach((Q, k) => {
                        if (exact)
                            exactMove(Q, -centre[k].x, -centre[k].y);
                        else
                            for (let i = 0; i < Q.x.length; i++) {
                                Q.x[i] -= centre[k].x;
                                Q.y[i] -= centre[k].y;
                            }
                    });
                return morphRunOf(near.map(i => src[i]), keys, { exact, open, inPlace, lag, members: [] });
            });
            // the lead: of the pieces at least half as big as the biggest, the one nearest the drawings' middles
            const far = tracks.map(T => T.j.reduce((a, j, k) => j < 0 ? a + 1 : a + Math.hypot(T.p[k].x - centre[k].x, T.p[k].y - centre[k].y) / Math.hypot(centre[k].x - Math.min(...P[k].map(q => q.box.x0)), centre[k].y - Math.min(...P[k].map(q => q.box.y0))), 0)),
                big = tracks.map(T => T.j.reduce((a, j, k) => {
                    const b = j >= 0 && P[k][j].box;
                    return b ? a + Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / Math.hypot(centre[k].x - Math.min(...P[k].map(q => q.box.x0)), centre[k].y - Math.min(...P[k].map(q => q.box.y0))) : a;
                }, 0)),
                top = Math.max(...big),
                lead = runs[far.reduce((a, f, i) => big[i] >= top / 2 && (a < 0 || f < far[a]) ? i : a, -1)],
                named = D[0].map(sp => sp.gname).find(Boolean);
            lead.members = inPlace ? members : state.subpaths.slice();
            for (const r of runs)
                if (r !== lead) {
                    r.piece = true;
                    r.parent = lead;
                    r.parentAt = null;
                    r.members = [];
                }
            if (named)
                lead.sp.gname = named;
            morphDrawingGroup(lead, runs);
            morphRunsLive(runs, sets.flat(), eaten, inPlace, 'morph · live · ' + K + ' drawings');
            flashStatus('morph live · ' + K + ' drawings of ' + P.map(d => d.length).join(' and ') + ' pieces, one key each · every piece goes to the piece nearest its place'
            + (tracks.some(T => T.j.includes(-1)) ? ', and one left over opens from a point or closes to it' : '')
            + ' · they are one group: a spin, a motion or a path moves the whole drawing');
            return K;
        }
        function morphLiveStart(o) {
            o = o || {};
            // Solo owns the whole page by definition, so it cannot share it. Anything already
            // running is dropped before it takes over. In place ADDS a run and leaves the others
            // alone — that is the whole point of a list.
            const inPlaceWanted = o.inPlace !== undefined ? !!o.inPlace : (state.morphInPlace !== false);
            if (!inPlaceWanted && morphRuns.length)
                morphAbandon();
            const sel = o.sets ? o.sets.flat() : ringsJoined(selectedIndices());
            // ONE SHAPE GOES LIVE TOO (DETAIL EFFECTS): a single key is a still, which an effect animates.
            if (sel.length < 1) {
                flashStatus('morph: select one shape to animate, or two or more to blend between');
                return null;
            }
            const sets = o.sets || morphDrawingsIn(sel); // DRAWINGS OF SEVERAL PIECES
            if (sets)
                return morphDrawingsStart(sets, inPlaceWanted, o.align !== false, Math.max(0, Math.min(MORPH_LAG_MAX, o.lag !== undefined ? +o.lag : (+state.morphLag || 0))));
            // MORPHS THAT KEEP THEIR CORNERS: exact shapes (closed) morph as exact shapes, their
            // corners, radii, curve edges and holes blended, unless the panel's switch says leaves. Asked
            // before anything reads their leaves, which would turn them into leaves.
            // DRAWING A LINE ON (28 Oct 2026, Tom: "1-3", for explainers): open lines go live too, as lines,
            // when every key is one (an arrow drawn on is one key, a line bending into another is two). Lines with
            // the same number of corners go corner to corner as they were drawn, first to first, so whoever draws two
            // to match has them match; any others are matched (LINES THAT MATCH).
            // o.shut: those of the shapes that only say where a key is shut to a point (a scene's, DRAWINGS OF SEVERAL PIECES)
            const shut = i => !!o.shut && o.shut.includes(i),
                real = sel.filter(i => !shut(i));
            if (!real.length)
                return null;
            // PUSHES THAT MOVE OVER TIME: a pushed shape beside exact ones is exact too. When they are all one shape, each key is
            // that shape and what was pushed; when not, it is matched as it is drawn. (An effect and a lag act on leaves, so with
            // either asked for it goes by them, as it did.)
            const lagged = Math.max(0, Math.min(MORPH_LAG_MAX, o.lag !== undefined ? +o.lag : (+state.morphLag || 0))) > 0,
                drawn = new Map(state.morphCorners === false || lagged || state.morphFx ? [] : real.map(i => [i, morphAsDrawn(state.subpaths[i])])),
                asPushed = [...drawn].some(([i, sp]) => sp !== state.subpaths[i]) && [...drawn.values()].every(sp => sp && sp._lazy && sp._lazy.exact),
                shapeAt = i => asPushed && drawn.get(i) || state.subpaths[i],
                one = asPushed ? morphPushedKeys(real.map(i => state.subpaths[i])) : null;
            const openMode = state.morphCorners !== false && real.every(i => {
                const sp = shapeAt(i);
                return sp && sp._lazy && sp._lazy.exact && sp._lazy.open && sp._lazy.x.length >= 2
                    && sp._lazy.x.length === shapeAt(real[0])._lazy.x.length;
            });
            // LINES THAT MATCH: lines of different corners, or a line and an outline nothing fills
            const kinds = !openMode && state.morphCorners !== false && real.some(i => shapeAt(i) && shapeAt(i)._lazy && shapeAt(i)._lazy.open) ? real.map(i => morphKindOf(shapeAt(i))) : [],
                lineMode = kinds.length > 0 && kinds.every((a, k) => a && kinds.every(b => b && morphOneKind(a, b)));
            const exactMode = !!one || openMode || lineMode || (state.morphCorners !== false && real.every(i => {
                const sp = shapeAt(i);
                return sp && sp._lazy && sp._lazy.exact && !sp._lazy.open && exactRingOk(sp._lazy.x, sp._lazy.ctrl);
            }));
            const idx = exactMode ? sel.slice() : sel.filter(i => {
                const sp = state.subpaths[i];
                return shut(i) || (sp && sp.leafX && sp.leafX.length >= 3);
            });
            if (idx.every(shut)) {
                flashStatus('morph: those shapes have no leaves');
                return null;
            }
            const src = idx.filter(i => !shut(i)).map(shapeAt);
            const align = o.align !== false;
            const inPlace = inPlaceWanted;
            const lag = Math.max(0, Math.min(MORPH_LAG_MAX, o.lag !== undefined ? +o.lag : (+state.morphLag || 0)));
            const { eaten, members } = morphMembersOf(idx.map(i => state.subpaths[i]));
            let N, keys, open = openMode;
            if (one) {
                ({ keys, open } = one);
                if (!inPlace)
                    for (const K of keys) {
                        const c = exactCentre(K);
                        exactMove(K, -c.x, -c.y);
                    }
                N = keys[0].x.length;
            } else if (openMode || lineMode) {
                if (lineMode)
                    ({ keys, open } = morphLineKeys(src, align));
                else
                    keys = src.map(exactKeyOf);
                if (!inPlace)
                    for (const K of keys) {
                        const c = exactCentre(K);
                        exactMove(K, -c.x, -c.y);
                    }
                N = keys[0].x.length;
            } else if (exactMode) {
                keys = morphExactKeys(src, inPlace, align);
                N = keys[0].x.length;
            } else {
                keys = morphLeafKeys(src, inPlace, align);
                N = keys[0].x.length;
            }

            if (o.shut && src.length < idx.length) {
                const on = idx.map((_, k) => k).filter(k => !shut(idx[k])),
                    near = morphNearest(idx.length, on),
                    made = keys;
                keys = idx.map((i, k) => {
                    if (!shut(i))
                        return made[near[k]];
                    const B = morphShapeBox(state.subpaths[i]);
                    return morphShutKey(made[near[k]], exactMode, { x: (B.x0 + B.x1) / 2, y: (B.y0 + B.y1) / 2 });
                });
            }
            const run = morphRunOf(idx.map(i => state.subpaths[i]), keys, { exact: exactMode, open, inPlace, lag, members });
            if (one) {
                run.push = Object.assign({}, one.push, inPlace ? {} : { base: exactOwn(keys[0].own) });
                morphKeysNew(run);
            }
            morphRunsLive([run], idx, eaten, inPlace, 'morph · live · ' + keys.length + ' keys' + (align ? '' : ' · unaligned'));
            flashStatus('morph live · ' + keys.length + (one ? ' keys of one shape, exact but where its leaves were pushed (the lag and the effects act on leaves, so they wait)' : exactMode ? ' keys of ' + N + ' corners, kept sharp (an exact morph: the lag and the effects act on leaves, so they wait)' : ' keys at N=' + N)
            + (inPlace ? ' · in place — the other ' + (state.subpaths.length - 1) + ' shape'
            + (state.subpaths.length === 2 ? '' : 's') + ' and the camera are untouched,'
            + ' and the pose travels between the positions you drew them at'
            : ' · solo — the page is the morph, each key on its own centroid')
            + (morphRuns.length > 1 ? ' · ' + morphRuns.length + ' morphs are now live and they share one clock,'
            + ' so `run` moves all of them together' : '')
            + (keys.length === 1 ? ' — one key, a still: pick an effect in the bar to animate it' : keys.length === 2 ? ' — t is a straight lerp between them'
            : ' — the keys sit on a time circle, weighted by the same cardinal kernel that reconstructs a contour, so the loop closes')
            + (lag > 0 ? ' · detail lag ' + lag.toFixed(2) + ': the silhouette arrives first and the fine harmonics follow it by an octave-spaced stagger' : '')
            + ' · nothing is baked: `keep` drops a copy of the pose you are looking at and leaves the morph running, `exit` puts the keys back');
            return keys.length;
        }

        // ── DETAIL EFFECTS (25 Oct 2026, Tom: "yes, proceed") ──────────────────────────
        // A shape's outline is its harmonics: the centroid, the base circle, then finer and finer
        // detail, an octave at a time (morphFreqScale lays them from 0, the base, to 1, the finest).
        // So an effect can move the detail and leave the silhouette alone, which a drawing tool that
        // holds points cannot. Each pose of a live morph (or a single shape gone live, a still) is
        // taken to its harmonics after the blend, each harmonic changed by where it sits on that
        // scale and by the clock, and brought back:
        //   shimmer  the fine harmonics turn a little to and fro, each at its own whole number of
        //            cycles a loop, so the edge ripples while the shape stays put;
        //   grow     the detail arrives octave by octave over the first half of the loop, from the
        //            base ellipse to the whole shape, and leaves again over the second;
        //   boil     the fine harmonics swell and turn by uneven amounts, a calm outline seething.
        // h and N - h (the two directions of one harmonic) always share a change, so every frame is
        // a closed curve; every rate is a whole number of cycles a loop, so the loop is seamless.
        // `amount` (0 to 1) scales the effect. A key is no longer exact where an effect moves it:
        // the effect is on top of the timeline, not in it.
        const MORPH_FX = ['shimmer', 'grow', 'boil'];
        function fxHash(m, salt) {
            const v = Math.sin(m * 127.1 + salt * 311.7) * 43758.5453;
            return v - Math.floor(v);
        }
        const fxSmooth = (a, b, x) => {
            const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
            return u * u * (3 - 2 * u);
        };
        function morphApplyFx(run, X, Y, t) {
            const N = X.length,
                half = N >> 1,
                fx = run.fx,
                amt = Math.max(0, Math.min(1, fx.amount != null ? +fx.amount : 0.5));
            if (!(amt > 0) || N < 4)
                return;
            if (!run.fxFreq || run.fxFreq.length !== N)
                run.fxFreq = morphFreqScale(N);
            const f = run.fxFreq,
                S = morphFwd(Float64Array.from(X), Float64Array.from(Y)),
                re = S.re,
                im = S.im,
                tri = 1 - Math.abs(2 * t - 1); // 0 at the loop's ends, 1 half way
            for (let h = 0; h < N; h++) {
                const m = h <= half ? h : N - h,
                    fh = f[h];
                if (fh <= 0)
                    continue; // the centroid and the base circle never move
                let g = 1,
                    phi = 0;
                if (fx.kind === 'shimmer') {
                    const s = fxSmooth(0.3, 0.65, fh),
                        c = 1 + Math.floor(fxHash(m, 1) * 3);
                    phi = amt * 0.9 * s * Math.sin(TAU * (c * t + fxHash(m, 2)));
                } else if (fx.kind === 'grow') {
                    const L = (1 - amt) + amt * tri; // how far up the scale the detail has come
                    g = Math.max(0, Math.min(1, (L - fh) / 0.12 + 0.5));
                } else if (fx.kind === 'boil') {
                    const s = fxSmooth(0.2, 0.55, fh),
                        c1 = 1 + Math.floor(fxHash(m, 3) * 5),
                        c2 = 1 + Math.floor(fxHash(m, 4) * 5);
                    g = 1 + amt * 0.5 * s * Math.sin(TAU * (c1 * t + fxHash(m, 5)));
                    phi = amt * 0.8 * s * Math.sin(TAU * (c2 * t + fxHash(m, 6)));
                }
                if (g === 1 && phi === 0)
                    continue;
                const c = Math.cos(phi) * g,
                    sn = Math.sin(phi) * g,
                    a = re[h],
                    b = im[h];
                re[h] = a * c - b * sn;
                im[h] = a * sn + b * c;
            }
            const out = morphInv(re, im);
            X.set(out.re);
            Y.set(out.im);
        }
        function morphSetFx(kind, amount) {
            for (const run of morphRuns) {
                run.fx = { kind: MORPH_FX.includes(kind) ? kind : '', amount: amount != null ? amount : (run.fx ? run.fx.amount : 0.5) };
            }
            state.morphFx = MORPH_FX.includes(kind) ? kind : '';
            state.morphFxAmount = amount != null ? amount : (state.morphFxAmount != null ? state.morphFxAmount : 0.5);
            morphWrite();
            morphBarSync();
            drawAll();
            scheduleSave();
            morphHistorySoon();
        }

        // ── EASING AND HOLDS (25 Oct 2026, Tom: "1,2") ───────────────────────────────────
        // Time on the loop is warped before the keys are weighed. Each stretch from one key to the
        // next is held still for `hold` of its length (half at each end) and eased across the rest:
        // in and out (slow from a key and into the next), in (slow away from a key), out (slow into
        // the next). A key's own time maps to itself, so a key is still exact at its place, and the
        // warp is the same on every stretch, so the loop stays seamless. An effect and a path keep
        // the clock's own time: the shimmer and the ride do not stop for a hold.
        // ANTICIPATION AND OVERSHOOT (27 Oct 2026, Tom: "1,3"): three more, the cartoon's own. They
        // leave [0, 1] on the way, so a pose goes past its keys: 'anticipate' draws back first, against
        // the way it is going, then goes; 'overshoot' goes past the next key and comes back to it;
        // 'elastic' goes past and rings, smaller each time, settling on the key. Each is 0 at 0 and
        // exactly 1 at 1, so a key is still exact at its time. Two keys extrapolate on their own
        // (the weights 1 − v and v); three or more do it in morphWeightsOf, along the stretch.
        const MORPH_EASES = ['inout', 'in', 'out', 'anticipate', 'overshoot', 'elastic'],
            MORPH_BACK = 1.70158; // the classic back ease's constant: about a tenth past (or behind)
        // A CURVE OF ITS OWN (29 Oct 2026, Tom: "Yes", to keeping Lottie's own eases when it is read into a scene): a
        // stretch's ease may also be a cubic Bézier [x1, y1, x2, y2] from (0, 0) to (1, 1), as CSS's cubic-bezier()
        // and After Effects' keyframe handles are: x the stretch's time, y how far along. x1 and x2 are kept in
        // [0, 1] so time only goes forward; y may leave it, overshooting as 'overshoot' does.
        function morphBezierEase(u, q) {
            if (u <= 0)
                return 0;
            if (u >= 1)
                return 1;
            const B = (s, a, b) => 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s;
            let lo = 0,
                hi = 1,
                s = u;
            for (let i = 0; i < 40; i++) { // x(s) is increasing in s, so halving finds the s with x(s) = u
                s = (lo + hi) / 2;
                if (B(s, q[0], q[2]) < u)
                    lo = s;
                else
                    hi = s;
            }
            return B(s, q[1], q[3]);
        }
        const morphBezierOk = q => Array.isArray(q) && q.length === 4 && q.every(v => Number.isFinite(+v)) && q[0] >= 0 && q[0] <= 1 && q[2] >= 0 && q[2] <= 1;
        function morphEase(u, e) {
            if (e === undefined)
                e = state.morphEase;
            if (Array.isArray(e))
                return morphBezierEase(u, e);
            if (e === 'inout')
                return u * u * (3 - 2 * u);
            if (e === 'in')
                return u * u;
            if (e === 'out')
                return 1 - (1 - u) * (1 - u);
            if (e === 'anticipate')
                return u * u * ((MORPH_BACK + 1) * u - MORPH_BACK);
            if (e === 'overshoot') {
                const q = u - 1;
                return 1 + q * q * ((MORPH_BACK + 1) * q + MORPH_BACK);
            }
            if (e === 'elastic') {
                if (u <= 0)
                    return 0;
                const ring = v => 1 - Math.pow(2, -10 * v) * Math.cos(3 * Math.PI * v);
                return ring(u) + u * (1 - ring(1)); // the last ring's leftover taken out, so 1 at 1
            }
            return u;
        }
        // KEYS AT CHOSEN TIMES, AND EACH STEP ITS OWN EASE (25 Oct 2026, Tom: "2,5,3,1"). The keys sat
        // evenly round the loop. Now a morph may put each key at a time of its own (run.times, on its
        // own clock: with two keys a start and an end in [0, 1], with three or more increasing in
        // [0, 1), the last stretch going round to the first), and give each stretch between keys an
        // ease of its own (run.eases[k], the stretch from key k to the next: 'linear', 'inout', 'in',
        // 'out', or null for the bar's). The kernel still weighs keys at even places; the warp below
        // carries each chosen stretch onto its even one, so a key is still exact at its own time and
        // the loop still closes. Two keys hold the first before its time and the last after.
        function morphKeyTimes(run) {
            const K = run.keys.length;
            return run.times && run.times.length === K ? run.times : morphKeyPhases(K);
        }
        // times a morph of K keys can take: increasing, in [0, 1] for two keys, in [0, 1) for more
        function morphTimesOk(T, K) {
            if (!Array.isArray(T) || T.length !== K || K < 2)
                return false;
            for (let k = 0; k < K; k++)
                if (!Number.isFinite(+T[k]) || T[k] < 0 || T[k] > (K === 2 ? 1 : 0.9999) || (k && !(T[k] > T[k - 1] + 1e-4)))
                    return false;
            return true;
        }
        function morphEasesOk(E, K) {
            return Array.isArray(E) && E.length === (K === 2 ? 1 : K) && E.every(e => e == null || e === 'linear' || MORPH_EASES.includes(e) || morphBezierOk(e));
        }
        // the stretch t is in (from key k), and how far along it, on the morph's own clock
        function morphStretchOf(run, t) {
            const K = run.keys.length,
                T = morphKeyTimes(run);
            if (K === 2)
                return { k: 0, u: Math.max(0, Math.min(1, (t - T[0]) / ((T[1] - T[0]) || 1))) };
            const tt = ((t % 1) + 1) % 1;
            let k = K - 1;
            for (let i = 0; i < K; i++)
                if (T[i] <= tt)
                    k = i;
            const lo = T[k],
                hi = k + 1 < K ? T[k + 1] : T[0] + 1,
                x = tt < lo ? tt + 1 : tt;
            return { k, u: (x - lo) / (hi - lo) };
        }
        function morphWarp(t, K, run) {
            return morphWarpOf(t, K, run).t;
        }
        // the keys' weights at t, warped; past a key (an ease that overshoots or draws back) the pose
        // goes on along the line from one key to the next, which meets the kernel exactly at the key
        // STRAIGHT FROM KEY TO KEY (28 Oct 2026, for explainers): three keys or more are blended through the
        // even kernel, which carries the pose smoothly through every key but lets each feel the others between
        // them, so two keys alike do not hold still. A run marked `straight` blends each stretch from its two keys
        // only, as an overshooting ease already does: a key repeated holds, and a move happens where it is put.
        function morphWeightsOf(t, K, run) {
            const W = morphWarpOf(t, K, run);
            if (K > 2 && W.f != null && ((run && run.straight) || W.f < 0 || W.f > 1)) {
                const w = new Float64Array(K);
                w[W.k] = 1 - W.f;
                w[(W.k + 1) % K] = W.f;
                return w;
            }
            return morphWeights(W.t, K);
        }
        function morphWarpOf(t, K, run) {
            const hold = Math.max(0, Math.min(0.9, +state.morphHold || 0)),
                own = run && (run.times || run.eases || run.straight);
            if (K < 2 || (!own && !(hold > 0) && !MORPH_EASES.includes(state.morphEase)))
                return { t, f: null };
            let k, u;
            if (run && run.keys.length === K)
                ({ k, u } = morphStretchOf(run, t));
            else if (K === 2) {
                k = 0;
                u = Math.max(0, Math.min(1, t));
            } else {
                const tt = ((t % 1) + 1) % 1;
                k = ((Math.floor(tt * K - 0.5) % K) + K) % K;
                u = ((tt - (k + 0.5) / K) % 1 + 1) % 1 * K;
            }
            const a = K === 2 ? 0 : (k + 0.5) / K,
                b = K === 2 ? 1 : a + 1 / K;
            let v = hold > 0 ? Math.max(0, Math.min(1, (u - hold / 2) / (1 - hold))) : u;
            const e = run && run.eases && run.eases[k] != null ? run.eases[k] : undefined;
            v = morphEase(v, e === 'linear' ? '' : e);
            const r = a + Math.max(0, Math.min(1, v)) * (b - a);
            return { t: K === 2 ? a + v * (b - a) : ((r % 1) + 1) % 1, k, f: v };
        }
        // a key moved to a time of its own, kept between its neighbours (the first two keys of a ramp
        // in [0, 1], a loop's in [0, 1)); every live morph selected with as many keys moves with it
        const MORPH_KEY_GAP = 0.01;
        function morphKeyTimeClamp(T, k, v) {
            const K = T.length,
                lo = k ? T[k - 1] + MORPH_KEY_GAP : 0,
                hi = k + 1 < K ? T[k + 1] - MORPH_KEY_GAP : (K === 2 ? 1 : 0.999);
            return Math.max(lo, Math.min(hi, v));
        }
        function morphSetKeyTime(runs, k, v) {
            if (!runs.length)
                return null;
            const T = morphKeyTimes(runs[0]).slice();
            if (k < 0 || k >= T.length)
                return null;
            T[k] = morphKeyTimeClamp(T, k, v);
            for (const r of runs)
                if (r.keys.length === T.length) {
                    r.times = T.slice();
                    r._centres = null;
                }
            return T[k];
        }
        function morphSetStepEase(runs, k, e) {
            for (const r of runs) {
                const n = r.keys.length === 2 ? 1 : r.keys.length;
                if (k < 0 || k >= n)
                    continue;
                const E = r.eases && r.eases.length === n ? r.eases.slice() : new Array(n).fill(null);
                E[k] = e === 'linear' || MORPH_EASES.includes(e) ? e : null;
                r.eases = E.every(x => x == null) ? null : E;
                r._centres = null;
            }
        }
        function morphEvenTimes(runs) {
            for (const r of runs) {
                r.times = null;
                r.eases = null;
                r._centres = null;
            }
        }
        function morphSetTiming(ease, hold) {
            if (ease != null)
                state.morphEase = MORPH_EASES.includes(ease) ? ease : '';
            if (hold != null)
                state.morphHold = Math.max(0, Math.min(0.9, +hold));
            for (const r of morphRuns)
                r._centres = null;
            morphWrite();
            morphBarSync();
            drawAll();
            scheduleSave();
            morphHistorySoon();
        }

        // ── MORPHS THAT KEEP THEIR CORNERS (25 Oct 2026, Tom: "1,2") ───────────────────────
        // Leaves are band-limited, so a square blended through leaves arrives with its corners
        // rounded off. Exact shapes need not go through leaves at all: their corners, their radii
        // and their curve edges are numbers, and numbers blend. So when every key is an exact
        // closed shape the morph is exact: the live shape is an exact shape at every frame, its
        // corners where the blend puts them, each radius blended, each curved edge's two handles
        // blended (an edge curved in any key is a cubic in all of them, a straight edge being the
        // cubic with its handles at the thirds, which draws the same line). Sharp corners stay sharp.
        //
        // Keys need as many corners each, and the right ones opposite one another. Every key is wound the
        // way the first is; the outlines are matched along their lengths, by where each place is and
        // which way the line heads there (exactMatch); corners that fall together are one corner of the
        // morph; and a key's edge is split (de Casteljau, so it draws the same line) only where another
        // key has a corner and it has none (exactPaired).
        //
        // The lag and the detail effects work on a shape's harmonics, which an exact morph does not
        // have, so they wait for a leaf morph; the path, the trails, the timeline and the
        // recordings all work. The panel's "keep corners" switch, off, morphs exact shapes as leaves.
        function exactKeyOf(sp) {
            const lz = sp._lazy,
                X = Float64Array.from(lz.x),
                Y = Float64Array.from(lz.y),
                n = X.length;
            const R0 = lzRoundBaked(lz),
                S = lz.smooth,
                C = lzCtrlBaked(lz);
            const r = new Float64Array(n),
                c = new Array(n).fill(null);
            for (let k = 0; k < n; k++) {
                r[k] = R0 && R0[k] > 0 && !(S && S[k]) ? R0[k] : 0;
                const cc = lz.open && k === n - 1 ? null : edgeCtrl(X, Y, S, !!lz.open, k, (k + 1) % n, C);
                c[k] = cc ? [cc.c1x, cc.c1y, cc.c2x, cc.c2y] : null;
            }
            return exactThree({ x: X, y: Y, r, c }, lz.open);
        }
        // A closed outline of two corners (a lens, two arcs back to back) with a corner more on each arc, drawn the same:
        // everything that matches outlines asks for three
        function exactThree(K, open) {
            if (!open && K.x.length === 2 && hasCtrl(K.c)) {
                exactSplitOne(K);
                exactSplitOne(K);
            }
            return K;
        }
        const exactRingOk = (x, c) => x.length >= 3 || (x.length === 2 && hasCtrl(c));
        function exactKeyCopy(P) {
            const K = { x: Float64Array.from(P.x), y: Float64Array.from(P.y), r: Float64Array.from(P.r), c: P.c.map(e => e ? e.slice() : null) };
            if (P.o != null)
                K.o = P.o;
            if (P.h) // HOLES THAT MORPH: a key's holes go with it
                K.h = P.h.map(exactKeyCopy);
            if (P.own) // PUSHES THAT MOVE OVER TIME: and its own shape and pushes
                K.own = exactOwn(P.own);
            if (P.p !== undefined)
                K.p = P.p && { x: Float64Array.from(P.p.x), y: Float64Array.from(P.p.y) };
            return K;
        }
        // how far along each end of a straight edge its corner's rounding reaches (0 if none)
        function exactTangentLen(K, k) {
            const n = K.x.length;
            if (!(K.r[k] > 0) || K.c[k] || K.c[(k - 1 + n) % n])
                return 0;
            const g = cornerArc(K.x, K.y, k, false, K.r[k]);
            return g ? g.t : 0;
        }
        // one more corner: the edge with most room split, the drawn outline unchanged
        function exactSplitOne(K) {
            const n = K.x.length;
            let best = -1,
                bestScore = -Infinity,
                bestAt = 0.5;
            for (let e = 0; e < n; e++) {
                const f = (e + 1) % n,
                    L = Math.hypot(K.x[f] - K.x[e], K.y[f] - K.y[e]);
                let score,
                    at = 0.5;
                if (K.c[e])
                    score = L;
                else {
                    const te = exactTangentLen(K, e),
                        tf = exactTangentLen(K, f);
                    score = L - 2 * te - 2 * tf;
                    if (L > 0)
                        at = (L + 2 * te - 2 * tf) / (2 * L);
                }
                if (score > bestScore) {
                    bestScore = score;
                    best = e;
                    bestAt = at;
                }
            }
            const e = best,
                f = (e + 1) % n,
                x0 = K.x[e],
                y0 = K.y[e],
                x3 = K.x[f],
                y3 = K.y[f],
                c = K.c[e];
            let mx,
                my,
                cA = null,
                cB = null;
            if (c) {
                const [x1, y1, x2, y2] = c;
                const ax = (x0 + x1) / 2,
                    ay = (y0 + y1) / 2,
                    bx = (x1 + x2) / 2,
                    by = (y1 + y2) / 2,
                    dx = (x2 + x3) / 2,
                    dy = (y2 + y3) / 2;
                const ex = (ax + bx) / 2,
                    ey = (ay + by) / 2,
                    gx = (bx + dx) / 2,
                    gy = (by + dy) / 2;
                mx = (ex + gx) / 2;
                my = (ey + gy) / 2;
                cA = [ax, ay, ex, ey];
                cB = [gx, gy, dx, dy];
            } else {
                mx = x0 + bestAt * (x3 - x0);
                my = y0 + bestAt * (y3 - y0);
            }
            const ins = (arr, v) => {
                const a = Array.from(arr);
                a.splice(e + 1, 0, v);
                return Float64Array.from(a);
            };
            K.x = ins(K.x, mx);
            K.y = ins(K.y, my);
            K.r = ins(K.r, 0);
            const cs = K.c.slice();
            cs.splice(e, 1, cA, cB);
            K.c = cs;
        }
        // the drawn outline as points, and its centre (by length along it)
        function exactDenseOf(K, first) {
            return exactDense(K.x, K.y, hasRound(K.r) ? K.r : null, false, null, hasCtrl(K.c) ? K.c : null, first);
        }
        function exactCentre(K) {
            const D = exactDenseOf(K),
                n = D.x.length;
            let sx = 0,
                sy = 0,
                sl = 0;
            for (let i = 0; i < n; i++) {
                const j = (i + 1) % n,
                    l = Math.hypot(D.x[j] - D.x[i], D.y[j] - D.y[i]);
                sx += l * (D.x[i] + D.x[j]) / 2;
                sy += l * (D.y[i] + D.y[j]) / 2;
                sl += l;
            }
            return sl > 0 ? { x: sx / sl, y: sy / sl } : { x: D.x[0], y: D.y[0] };
        }
        function exactArea(K) {
            const D = exactDenseOf(K),
                n = D.x.length;
            let a = 0;
            for (let i = 0; i < n; i++) {
                const j = (i + 1) % n;
                a += D.x[i] * D.y[j] - D.x[j] * D.y[i];
            }
            return a / 2;
        }
        function exactReverse(K) {
            const n = K.x.length,
                o = exactKeyCopy(K);
            for (let j = 0; j < n; j++) {
                K.x[j] = o.x[n - 1 - j];
                K.y[j] = o.y[n - 1 - j];
                K.r[j] = o.r[n - 1 - j];
                const e = o.c[(n - 2 - j + n) % n];
                K.c[j] = e ? [e[2], e[3], e[0], e[1]] : null;
            }
        }
        // CORNERS PAIRED BY HAND: a key's corners turned round some places; an open line has two ends to choose from, so an
        // odd number swaps them
        function exactRepair(K, places, open) {
            const n = K.x.length;
            if (!open)
                exactRoll(K, ((places % n) + n) % n);
            else if (places % 2)
                exactReverse(K);
        }
        function exactRoll(K, s) {
            const n = K.x.length,
                o = exactKeyCopy(K);
            for (let j = 0; j < n; j++) {
                const i = (j + s) % n;
                K.x[j] = o.x[i];
                K.y[j] = o.y[i];
                K.r[j] = o.r[i];
                K.c[j] = o.c[i];
            }
        }
        // an exact key's outline walked by its length (roundings left out: they are the corners' own): how far
        // round each corner is, as a share, and the place a share round, as its edge and how far along the edge.
        // LINES THAT MATCH: an open line has no edge from its last corner to its first; its length is given EXACT_LINE of
        // the way round, and the rest is where that edge would be
        const EXACT_LINE = 0.75;
        function exactWalk(K, open) {
            const n = K.x.length,
                m = open ? n - 1 : n,
                S = 16,
                len = new Float64Array(m * S + 1);
            const on = (e, t) => {
                const f = (e + 1) % n,
                    c = K.c[e],
                    u = 1 - t;
                if (!c)
                    return [u * K.x[e] + t * K.x[f], u * K.y[e] + t * K.y[f]];
                const a = u * u * u,
                    b = 3 * u * u * t,
                    g = 3 * u * t * t,
                    h = t * t * t;
                return [a * K.x[e] + b * c[0] + g * c[2] + h * K.x[f], a * K.y[e] + b * c[1] + g * c[3] + h * K.y[f]];
            };
            for (let e = 0; e < m; e++) {
                let p = on(e, 0);
                for (let s = 1; s <= S; s++) {
                    const q = on(e, s / S);
                    len[e * S + s] = len[e * S + s - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]);
                    p = q;
                }
            }
            const L = (len[m * S] || 1) / (open ? EXACT_LINE : 1);
            const find = v => {
                const w = Math.min((v - Math.floor(v)) * L, len[m * S]);
                let lo = 0,
                    hi = m * S;
                while (hi - lo > 1) {
                    const q = (lo + hi) >> 1;
                    if (len[q] <= w)
                        lo = q;
                    else
                        hi = q;
                }
                const g = len[lo + 1] - len[lo],
                    s = lo % S + (g > 0 ? (w - len[lo]) / g : 0);
                return { e: Math.floor(lo / S), t: s / S };
            };
            return { n, len: L, corner: Float64Array.from({ length: n }, (_, k) => len[k * S] / L), find, at: v => { const q = find(v); return on(q.e, q.t); } };
        }
        // M places evenly round an outline from a share of the way round it, about their middle and in their own size
        function exactEven(W, M, from) {
            const x = new Float64Array(M),
                y = new Float64Array(M);
            let cx = 0,
                cy = 0,
                r = 0;
            for (let i = 0; i < M; i++) {
                const p = W.at((from || 0) + i / M);
                cx += (x[i] = p[0]) / M;
                cy += (y[i] = p[1]) / M;
            }
            for (let i = 0; i < M; i++)
                r += ((x[i] -= cx) ** 2 + (y[i] -= cy) ** 2) / M;
            r = Math.sqrt(r) || 1;
            for (let i = 0; i < M; i++) {
                x[i] /= r;
                y[i] /= r;
            }
            return { x, y };
        }
        // where round it an outline that is its own mirror image, left and right (or up and down), crosses its middle
        // line, as a share; or -1. E is its M even places.
        function exactMirror(W, E, M, up) {
            const u = up ? -1 : 1,
                off = (E, o, most) => { // how far, squared, the places are from the others mirrored
                    let s = 0;
                    for (let i = 0; i < M && s < most; i++) {
                        const j = (o - i + M) & (M - 1);
                        s += (E.x[j] + u * E.x[i]) ** 2 + (E.y[j] - u * E.y[i]) ** 2;
                    }
                    return s;
                };
            let at = -1,
                least = 0.01 * M;
            for (let o = 0; o < M; o++) {
                const s = off(E, o, least);
                if (s < least) {
                    least = s;
                    at = o;
                }
            }
            if (at < 0)
                return -1;
            let share = -1; // and closer than the places are to one another
            least = 0.0004 * M;
            for (let h = -4; h <= 4; h++) {
                const v = (at + h / 8) / (2 * M),
                    s = off(exactEven(W, M, v), 0, least);
                if (s < least) {
                    least = s;
                    share = v;
                }
            }
            return share;
        }
        // the ways a match may go on, in places of the one and of the other
        const EXACT_STEPS = [[1, 1], [1, 2], [2, 1], [1, 3], [3, 1], [2, 3], [3, 2]];
        // two outlines' even places walked together from i0 and j0, L places each, one let run ahead of the other a
        // little, for the least of three things: how far apart the places are, how far apart the ways they head
        // (counted twice), and how unevenly the two are walked. (Matching curves so is an old idea: Sederberg and
        // Greenwood 1992 for shapes blended by their corners, Sebastian, Klein and Kimia 2003 for curves.)
        function exactWalker(A, B, M) {
            const BAND = M >> 2,
                WIDE = 2 * BAND + 1,
                m = i => i & (M - 1);
            // the way each heads, over the last 1, 2 or 3 places
            const ways = E => [1, 2, 3].map(d => {
                const x = new Float64Array(M),
                    y = new Float64Array(M);
                for (let i = 0; i < M; i++) {
                    const u = E.x[i] - E.x[m(i - d)],
                        v = E.y[i] - E.y[m(i - d)],
                        l = Math.hypot(u, v) || 1;
                    x[i] = u / l;
                    y[i] = v / l;
                }
                return { x, y };
            });
            const wa = ways(A),
                wb = ways(B),
                steps = EXACT_STEPS.map(([di, dj]) => ({ di, dj, a: wa[di - 1], b: wb[dj - 1], w: (di + dj) / 2, odd: 2 + Math.log(dj / di) ** 2 })),
                apart = (i, j, S) => (A.x[i] - B.x[j]) ** 2 + (A.y[i] - B.y[j]) ** 2 + S.odd - 2 * (S.a.x[i] * S.b.x[j] + S.a.y[i] * S.b.y[j]);
            const walk = (i0, j0, L) => {
                const F = new Float64Array((L + 1) * WIDE).fill(Infinity),
                    from = new Int8Array((L + 1) * WIDE);
                F[BAND] = 0;
                for (let i = 1; i <= L; i++)
                    for (let b = i === L ? 0 : Math.max(-BAND, 1 - i), top = i === L ? 0 : Math.min(BAND, L - 1 - i); b <= top; b++) { // the two come home together
                        const j = i + b,
                            ia = m(i0 + i),
                            jb = m(j0 + j),
                            d = (A.x[ia] - B.x[jb]) ** 2 + (A.y[ia] - B.y[jb]) ** 2;
                        let best = Infinity,
                            who = 0;
                        for (let s = 0; s < 7; s++) {
                            const S = steps[s],
                                pb = b - S.dj + S.di;
                            if (i < S.di || j < S.dj || pb < -BAND || pb > BAND)
                                continue;
                            const g = F[(i - S.di) * WIDE + pb + BAND] + S.w * (d + S.odd - 2 * (S.a.x[ia] * S.b.x[jb] + S.a.y[ia] * S.b.y[jb]));
                            if (g < best) {
                                best = g;
                                who = s;
                            }
                        }
                        F[i * WIDE + b + BAND] = best;
                        from[i * WIDE + b + BAND] = who;
                    }
                const path = [[L, L]];
                for (let i = L, j = L; i > 0;) {
                    const s = EXACT_STEPS[from[i * WIDE + j - i + BAND]];
                    i -= s[0];
                    j -= s[1];
                    path.push([i, j]);
                }
                return { cost: F[L * WIDE + BAND], i0, j0, path: path.reverse() };
            };
            return { walk, apart: (i, j) => apart(i, j, steps[0]) };
        }
        // which place of B's outline each place of A's goes to, as knots, rising: a share of the way round A, and of B
        function exactMatch(WA, WB) {
            const M = 128,
                m = i => i & (M - 1),
                A = exactEven(WA, M),
                B = exactEven(WB, M);
            // two drawings that are each their own mirror image stay so on the way: walked down one side only, from
            // the middle line to the middle line, and the other side is that one's mirror image
            let half = null;
            for (const up of [false, true]) {
                const a = exactMirror(WA, A, M, up),
                    b = a < 0 ? -1 : exactMirror(WB, B, M, up);
                if (b < 0)
                    continue;
                const go = exactWalker(exactEven(WA, M, a), exactEven(WB, M, b), M);
                for (const j0 of [0, M / 2]) {
                    const r = go.walk(0, j0, M / 2);
                    if (!half || r.cost < half.cost)
                        half = Object.assign(r, { a, b: b + j0 / M });
                }
            }
            if (half) {
                const P = half.path.concat(half.path.slice(0, -1).reverse().map(p => [M - p[0], M - p[1]]));
                return { a: P.map(p => half.a + p[0] / M), b: P.map(p => half.b + p[1] / M) };
            }
            // the turn that brings the two nearest, walked evenly: how leaves are lined up (morphAlignPlan)
            let turn = 0,
                least = Infinity;
            for (let o = 0; o < M; o++) {
                let s = 0;
                for (let i = 0; i < M && s < least; i++) {
                    const j = m(i + o);
                    s += (A.x[i] - B.x[j]) ** 2 + (A.y[i] - B.y[j]) ** 2;
                }
                if (s < least) {
                    least = s;
                    turn = o;
                }
            }
            // walked from where the two agree best, and again from half way round what that found, so that nothing
            // hangs on where it was begun
            const go = exactWalker(A, B, M);
            let i0 = 0,
                near = Infinity;
            for (let i = 0; i < M; i++) {
                const d = go.apart(i, m(i + turn));
                if (d < near) {
                    near = d;
                    i0 = i;
                }
            }
            const one = go.walk(i0, i0 + turn, M),
                h = one.path[one.path.length >> 1],
                two = go.walk(m(i0 + h[0]), i0 + turn + h[1], M),
                r = two.cost < one.cost ? two : one;
            return { a: r.path.map(p => (r.i0 + p[0]) / M), b: r.path.map(p => (r.j0 + p[1]) / M) };
        }
        // ── LINES THAT MATCH (25 Dec 2026, Tom: "Work on lines next") ───────────────────────────────────────
        // Open lines morphed only with lines of as many corners, corner to corner; any other two went to leaves on their
        // own, and in a drawing of several pieces each shut to a point while the other opened from one. Icons drawn in
        // strokes are nearly all such lines. Now two lines are matched along their lengths as outlines are (exactMatch), by
        // where each place is and which way the line heads there, but an end goes to an end; and an edge is split where the
        // other line has a corner and it has none (exactPaired). Which end goes to which is whatever matches better.
        //   a line whose ends meet    is an outline nobody closed (one set of icons writes every circle so), and with
        //                             others like it, or with an outline that has no fill, it is matched as an outline is;
        //   an outline with no fill   goes to a line by opening: it is cut at the place, and walked the way round, that
        //                             matches the line best, and drawn as a line whose ends meet it looks as it did.
        // An arrow is as it is drawn, since its head says which end is which.
        //
        // the places of a line, or of an outline walked round from a cut, there and back: a line is an outline of no width,
        // so what matches outlines matches lines, over the half of the way that is there
        function exactLineEven(W, M, from) {
            const H = M / 2,
                round = from != null;
            return exactEven({ at: v => {
                const i = v * M,
                    u = (i <= H ? i : M - i) / H;
                return W.at(round ? from + u * (1 - 1e-9) : u * EXACT_LINE);
            } }, M);
        }
        function exactLineMatch(WA, WB) {
            const M = 128,
                r = exactWalker(exactLineEven(WA, M), exactLineEven(WB, M), M).walk(0, 0, M / 2),
                on = q => r.path.map(p => 2 * EXACT_LINE * p[q] / M).concat(1);
            return { a: on(0), b: on(1) };
        }
        // which way round a line goes, or where an outline is cut and which way it is walked, to match line A best
        function exactLineTurned(A, K, loop) {
            const M = 128,
                E = exactLineEven(exactWalk(A, true), M),
                back = exactKeyCopy(K);
            exactReverse(back);
            const all = [];
            for (const Q of [K, back]) {
                const W = exactWalk(Q, !loop);
                for (let i = 0; i < (loop ? M / 2 : 1); i++) {
                    const from = loop ? 2 * i / M : null,
                        F = exactLineEven(W, M, from);
                    let d = 0;
                    for (let j = 1; j <= M / 2; j++) {
                        const ux = E.x[j] - E.x[j - 1], uy = E.y[j] - E.y[j - 1], vx = F.x[j] - F.x[j - 1], vy = F.y[j] - F.y[j - 1];
                        d += (E.x[j] - F.x[j]) ** 2 + (E.y[j] - F.y[j]) ** 2 + 2 - 2 * (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1);
                    }
                    all.push({ Q, W, F, from, d });
                }
            }
            let best = null;
            for (const o of all.sort((p, q) => p.d - q.d).slice(0, 6)) {
                const cost = exactWalker(E, o.F, M).walk(0, 0, M / 2).cost - (o.Q === K ? 1e-6 : 0); // as it is drawn, if it is all one
                if (!best || cost < best.cost)
                    best = Object.assign(o, { cost });
            }
            return loop ? exactCut(best.Q, best.W, best.from) : best.Q;
        }
        // an outline as a line whose ends meet, a share of the way round it, or at its corner if there is one there
        function exactCut(K, W, from) {
            const n = K.x.length,
                off = j => W.corner[j] - from - Math.round(W.corner[j] - from),
                near = Array.from(W.corner, (_, j) => j).reduce((a, j) => Math.abs(off(j)) < Math.abs(off(a)) ? j : a, 0),
                first = Array.from(W.corner).findIndex(v => v > from), // the corner after the cut
                at = Math.abs(off(near)) < 0.02 ? near : -1,
                turn = Array.from({ length: n }, (_, j) => ({ j: ((at < 0 ? Math.max(first, 0) : at) + j) % n })),
                R = exactSplitAt(K, W, at < 0 ? [{ v: from }].concat(turn) : turn),
                end = v => Float64Array.from([...v, v[0]]);
            R.c.push(null);
            return { x: end(R.x), y: end(R.y), r: end(R.r), c: R.c };
        }
        // a line whose ends meet, as the outline it draws; or null
        function exactClosed(K) {
            const n = K.x.length - 1,
                size = Math.max(Math.max(...K.x) - Math.min(...K.x), Math.max(...K.y) - Math.min(...K.y));
            if (!exactRingOk({ length: n }, K.c.slice(0, n)) || !(Math.hypot(K.x[n] - K.x[0], K.y[n] - K.y[0]) <= 1e-3 * size))
                return null;
            const Q = { x: K.x.slice(0, n), y: K.y.slice(0, n), r: K.r.slice(0, n), c: K.c.slice(0, n) };
            Q.r[0] = 0; // the two ends met sharp
            return exactThree(Q, false);
        }
        // the keys of a morph some of whose shapes are open lines, and whether it is a line's: { keys, open }
        function morphLineKeys(src, align) {
            const own = src.map(exactKeyOf),
                ring = src.map((sp, k) => !sp._lazy.open ? own[k] : lineStyleOf(sp).arrows ? null : exactClosed(own[k]));
            if (ring.every(Boolean))
                return { keys: exactAlike(ring, align), open: false };
            const keys = [],
                n = src.length,
                a = ring.findIndex(R => !R), // the first that is a line and no ring: it stays as it is drawn
                set = (k, from) => {
                    if (ring[k] && hasRound(ring[k].r))
                        exactBakeRounds(ring[k]);
                    keys[k] = lineStyleOf(src[k]).arrows ? own[k] : exactLineTurned(keys[from], ring[k] || own[k], !!ring[k]);
                };
            keys[a] = own[a];
            for (let k = a - 1; k >= 0; k--)
                set(k, k + 1);
            for (let k = a + 1; k < n; k++)
                set(k, k - 1);
            if (keys.some(K => K.c.some(Boolean)) && keys.some(K => hasRound(K.r)))
                keys.forEach(K => exactBakeRounds(K, true));
            if (keys.every((K, k) => !k || exactSameDrawing(keys[0], K, true)))
                return { keys, open: true };
            if (keys.some(K => hasRound(K.r)))
                keys.forEach(K => exactBakeRounds(K, true));
            return { keys: exactPaired(keys, true), open: true };
        }
        // What an exact shape can morph with (morphOneKind): 'line', 'shape', or 'ring', which is either: an outline that
        // nothing fills, of which only its line is seen, or a line whose ends meet. Null if it is none of them.
        function morphKindOf(sp) {
            const lz = sp && sp._lazy;
            if (!lz || !lz.exact || !(lz.open ? lz.x.length >= 2 : exactRingOk(lz.x, lz.ctrl)))
                return null;
            if (lz.open)
                return !lineStyleOf(sp).arrows && exactClosed(exactKeyOf(sp)) ? 'ring' : 'line';
            return !(lz.holes && lz.holes.length) && !(sp.fill && sp.fill.color) && lineWidthOf(sp) > 0 ? 'ring' : 'shape';
        }
        const morphOneKind = (a, b) => a === b || a === 'ring' || b === 'ring';
        function exactMove(K, dx, dy) {
            exactCarry(K, (x, y) => [x + dx, y + dy]);
        }
        // A rounded corner's arc as an edge of its own: the corner becomes the two points where the
        // rounding meets its edges, and the edge between them the arc's cubic. Drawn the same. Done to
        // every key of a morph that has curve edges, because a rounding is drawn only between two
        // straight edges, and in a blended pose any edge curved in some key is a cubic: left as a
        // radius, a rounded square going to a circle would lose its rounding the moment it moved.
        function exactBakeRounds(K, open) { // (an open line's two ends have none)
            const n = K.x.length,
                X = [], Y = [], C = [];
            let changed = false;
            for (let k = 0; k < n; k++) {
                const p = (k - 1 + n) % n;
                const g = K.r[k] > 0 && !K.c[k] && !K.c[p] && !(open && (k === 0 || k === n - 1)) ? cornerArc(K.x, K.y, k, false, K.r[k]) : null;
                if (g) {
                    const h = (4 / 3) * Math.tan((Math.PI - g.phi) / 4) * g.r,
                        ux = (g.t1x - K.x[k]) / g.t,
                        uy = (g.t1y - K.y[k]) / g.t,
                        vx = (g.t2x - K.x[k]) / g.t,
                        vy = (g.t2y - K.y[k]) / g.t;
                    X.push(g.t1x, g.t2x);
                    Y.push(g.t1y, g.t2y);
                    C.push([g.t1x - ux * h, g.t1y - uy * h, g.t2x - vx * h, g.t2y - vy * h], K.c[k]);
                    changed = true;
                } else {
                    X.push(K.x[k]);
                    Y.push(K.y[k]);
                    C.push(K.c[k]);
                }
            }
            if (!changed)
                return;
            K.x = Float64Array.from(X);
            K.y = Float64Array.from(Y);
            K.r = new Float64Array(X.length);
            K.c = C;
        }
        // how sharply an exact key turns at each corner, in radians, signed
        function exactTurns(K) {
            return Float64Array.from(K.x, (_, j) => {
                const T = exactTangents(K, j);
                return Math.atan2(-T.ix * T.oy + T.iy * T.ox, -T.ix * T.ox - T.iy * T.oy);
            });
        }
        // the keys given each other's corners: where a key has none opposite another's, its edge is split there and
        // draws the same line. Each key is matched to the one before it. A row is one corner of the morph: the corner
        // of each key that is there (j, or -1 where that key's edge is to be split), how far round each key it is
        // (at), and how sharply it turns.
        // LINES THAT MATCH: open lines the same way, but their ends are theirs: first to first, and last to last.
        function exactPaired(keys, open) {
            const walks = keys.map(K => exactWalk(K, open)),
                turns = keys.map(K => {
                    const T = exactTurns(K);
                    if (open)
                        T[0] = T[T.length - 1] = 0;
                    return T;
                }),
                frac = v => v - Math.floor(v),
                near = v => v - Math.round(v),
                SHARP = 0.35, // a corner, and not a place on a curve: 20°
                FAR = 0.05, // corner goes to corner when the match puts them this near, as a share of the way round
                CLEAR = 0.6, // and the next nearest is further than this makes it
                ANY = 0.008; // and a place to a place, this near
            // a map given by its knots, both rising and both once round, read at v
            const read = (X, Y, v) => {
                const turn = Math.floor(v - X[0]),
                    u = v - turn;
                let lo = 0,
                    hi = X.length - 1;
                while (hi - lo > 1) {
                    const m = (lo + hi) >> 1;
                    if (X[m] <= u)
                        lo = m;
                    else
                        hi = m;
                }
                return turn + Y[lo] + (X[hi] > X[lo] ? (u - X[lo]) / (X[hi] - X[lo]) * (Y[hi] - Y[lo]) : 0);
            };
            let rows = Array.from(walks[0].corner, (s, j) => ({ j: [j], at: [s], turn: turns[0][j] }));
            for (let k = 1; k < keys.length; k++) {
                const M = open ? exactLineMatch(walks[k - 1], walks[k]) : exactMatch(walks[k - 1], walks[k]),
                    own = walks[k].corner,
                    n = own.length,
                    R = rows.length,
                    back = Array.from(own, s => frac(read(M.b, M.a, s))); // this key's corners, on the key before
                // corner to corner: the nearest first, none crossing another. A corner about as near to two is
                // matched to neither (a heart's point, halfway between a star's two feet, would lean to one)
                const pairs = [],
                    side = v => Math.abs(v) > SHARP ? Math.sign(v) : 0, // which way a corner turns, if it is one
                    ways = rows.map(o => side(o.turn)),
                    mine = Array.from(turns[k], side),
                    put = Float64Array.from(rows, o => o.at[k - 1]),
                    corners = ways.flatMap((s, i) => s ? [i] : []), // (a corner is compared with corners alone)
                    others = mine.flatMap((s, j) => s ? [j] : []),
                    both = (i, j) => ways[i] !== 0 && ways[i] === mine[j],
                    far = (i, j) => Math.abs(near(back[j] - put[i]));
                for (let j = 0; j < n; j++)
                    for (let i = 0; i < R; i++) {
                        const d = far(i, j);
                        if (d > FAR)
                            continue;
                        if (both(i, j)) {
                            let next = Infinity;
                            for (const q of corners)
                                if (q !== i && both(q, j))
                                    next = Math.min(next, far(q, j));
                            for (const q of others)
                                if (q !== j && both(i, q))
                                    next = Math.min(next, far(i, q));
                            if (d <= CLEAR * next)
                                pairs.push({ i, j, d: d - FAR });
                        } else if (d <= ANY)
                            pairs.push({ i, j, d });
                    }
                pairs.sort((p, q) => p.d - q.d);
                const kept = open ? [{ i: 0, j: 0 }, { i: R - 1, j: n - 1 }] : []; // in the order of the rows
                for (const p of pairs) {
                    if (kept.some(q => {
                        const a = near(rows[p.i].at[k - 1] - rows[q.i].at[k - 1]);
                        return q.i === p.i || q.j === p.j || Math.abs(a) < 0.25 && a * near(own[p.j] - own[q.j]) <= 0;
                    }))
                        continue;
                    let h = kept.findIndex(q => q.i > p.i);
                    if (h < 0)
                        h = kept.length;
                    const u = kept[(h - 1 + kept.length) % kept.length],
                        w = kept[h % kept.length];
                    if (kept.length > 1 && (p.j - u.j + n) % n > (w.j - u.j + n) % n)
                        continue; // it would cross one
                    kept.splice(h, 0, p);
                }
                if (!kept.length) { // nothing to hold on to: this key's first corner has a row of its own
                    const s = back[0],
                        g = rows.findIndex((o, i) => frac(s - o.at[k - 1]) < (frac(rows[(i + 1) % R].at[k - 1] - o.at[k - 1]) || 1));
                    rows.splice(g + 1, 0, exactRowBetween(rows[g], rows[(g + 1) % R], k - 1, s));
                    kept.push({ i: g + 1, j: 0 });
                }
                // between one pair and the next, the rows and this key's corners each in their order, merged by
                // where the match, bent to pass through the two pairs, puts them
                const next = [];
                kept.forEach((p, h) => {
                    const q = kept[(h + 1) % kept.length],
                        alone = kept.length === 1,
                        a0 = rows[p.i].at[k - 1],
                        aw = alone ? 1 : frac(rows[q.i].at[k - 1] - a0),
                        b0 = own[p.j],
                        bw = alone ? 1 : frac(own[q.j] - b0),
                        d0 = near(back[p.j] - a0),
                        d1 = near(back[q.j] - rows[q.i].at[k - 1]),
                        A = [], // the rows between, and this key's corners between, by how far round the key before
                        B = [],
                        T = rows.length;
                    for (let i = (p.i + 1) % T; i !== q.i; i = (i + 1) % T)
                        A.push({ row: rows[i], s: frac(rows[i].at[k - 1] - a0) });
                    for (let j = (p.j + 1) % n; j !== q.j; j = (j + 1) % n) {
                        const s = back[j] - d0 - (d1 - d0) * frac(own[j] - b0) / (bw || 1) - a0;
                        B.push({ j, s: aw / 2 + near(s - aw / 2) });
                    }
                    let last = 0;
                    for (const o of B)
                        last = o.s = Math.min(aw, Math.max(last, o.s)); // kept in order, and between the two
                    Object.assign(rows[p.i], { turn: Math.abs(turns[k][p.j]) > Math.abs(rows[p.i].turn) ? turns[k][p.j] : rows[p.i].turn });
                    rows[p.i].j[k] = p.j;
                    rows[p.i].at[k] = b0;
                    next.push(rows[p.i]);
                    const all = [],
                        mid = [];
                    let x = 0,
                        y = 0;
                    while (x < A.length || y < B.length)
                        all.push(y >= B.length || x < A.length && A[x].s <= B[y].s ? A[x++] : B[y++]);
                    // a row's place on this key: how far it is between this key's corners either side, by the same rule
                    all.forEach((o, i) => {
                        if (o.row) {
                            o.row.j[k] = -1;
                            mid.push(o.row);
                            const v = read(M.a, M.b, a0 + o.s) - b0,
                                e0 = near(read(M.a, M.b, a0) - b0),
                                e1 = near(read(M.a, M.b, a0 + aw) - own[q.j]);
                            o.v = bw / 2 + near(v - e0 - (e1 - e0) * o.s / aw - bw / 2);
                        } else
                            o.v = frac(own[o.j] - b0);
                    });
                    // in order, each row held between this key's corners either side
                    for (let i = 0; i < all.length;) {
                        if (!all[i].row) {
                            i++;
                            continue;
                        }
                        let e = i;
                        while (e < all.length && all[e].row)
                            e++;
                        const lo = i ? all[i - 1].v : 0,
                            hi = e < all.length ? all[e].v : bw,
                            step = (hi - lo) * Math.min(1e-3, 0.5 / (e - i + 1));
                        let l = lo;
                        for (let g = i; g < e; g++) {
                            l = all[g].v = Math.max(l + step, Math.min(hi - step * (e - g), all[g].v));
                            all[g].row.at[k] = frac(b0 + l);
                        }
                        i = e;
                    }
                    // this key's corners the others have not: a row each, between its neighbours on every key before
                    for (let i = 0; i < all.length;) {
                        if (all[i].row) {
                            next.push(all[i++].row);
                            continue;
                        }
                        let e = i;
                        while (e < all.length && !all[e].row)
                            e++;
                        const lo = i ? all[i - 1].s : 0,
                            hi = e < all.length ? all[e].s : aw,
                            L = i ? all[i - 1].row : rows[p.i],
                            H = e < all.length ? all[e].row : rows[q.i],
                            step = (hi - lo) * Math.min(1e-3, 0.5 / (e - i + 1));
                        let l = lo;
                        for (let g = i; g < e; g++) {
                            l = Math.max(l + step, Math.min(hi - step * (e - g), all[g].s));
                            const o = exactRowBetween(L, H, k - 1, frac(a0 + l));
                            o.j[k] = all[g].j;
                            o.at[k] = own[all[g].j];
                            o.turn = turns[k][all[g].j];
                            next.push(o);
                        }
                        i = e;
                    }
                });
                // the first key's first corner stays the first
                const f = next.findIndex(o => o.j[0] === 0);
                rows = next.slice(f).concat(next.slice(0, f));
            }
            return keys.map((K, k) => exactSplitAt(K, walks[k], rows.map(o => o.j[k] >= 0 ? { j: o.j[k] } : { v: o.at[k] })));
        }
        // a new row between two, at s on key k, and as far between them on every key before it
        function exactRowBetween(L, H, k, s) {
            const frac = v => v - Math.floor(v),
                w = frac(s - L.at[k]) / (frac(H.at[k] - L.at[k]) || 1);
            return { j: L.at.map(() => -1), at: L.at.map((v, q) => q === k ? s : frac(v + w * (frac(H.at[q] - v) || 1))), turn: 0 };
        }
        // an exact key with a corner at each of the places given in order: a corner of its own ({ j }), or a share of
        // the way round ({ v }), where its edge is split
        function exactSplitAt(K, X, at) {
            const N = at.length,
                out = { x: new Float64Array(N), y: new Float64Array(N), r: new Float64Array(N), c: new Array(N).fill(null) },
                n = K.x.length,
                place = at.map(p => p.j != null ? { e: p.j, t: 0 } : X.find(p.v));
            const mix = (p, q, t) => [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
            for (let i = 0; i < N; i++) {
                const p = place[i],
                    q = place[(i + 1) % N],
                    e = p.e,
                    f = (e + 1) % n,
                    t0 = p.t,
                    t1 = q.e === e && q.t > t0 ? q.t : 1,
                    P = [[K.x[e], K.y[e]], null, null, [K.x[f], K.y[f]]],
                    c = K.c[e];
                if (at[i].j != null)
                    out.r[i] = K.r[e];
                if (!c) {
                    [out.x[i], out.y[i]] = mix(P[0], P[3], t0);
                    continue;
                }
                // the piece of the cubic from t0 to t1
                P[1] = [c[0], c[1]];
                P[2] = [c[2], c[3]];
                const cut = (P, t) => {
                    const a = mix(P[0], P[1], t),
                        b = mix(P[1], P[2], t),
                        d = mix(P[2], P[3], t),
                        g = mix(a, b, t),
                        h = mix(b, d, t),
                        m = mix(g, h, t);
                    return [[P[0], a, g, m], [m, h, d, P[3]]];
                };
                let R = t0 > 0 ? cut(P, t0)[1] : P;
                if (t1 < 1)
                    R = cut(R, (t1 - t0) / (1 - t0))[0];
                [out.x[i], out.y[i]] = R[0];
                out.c[i] = [R[1][0], R[1][1], R[2][0], R[2][1]];
            }
            return out;
        }
        // the keys of an exact morph: as many corners each, wound alike and corner to corner; centred for a solo morph
        // keys made alike: as many corners on each, corner for corner
        function exactAlike(keys, align) {
            if (keys.some(K => K.c.some(Boolean)) && keys.some(K => hasRound(K.r)))
                keys.forEach(K => exactBakeRounds(K));
            if (align && keys.length > 1) {
                // WHICH CORNER GOES TO WHICH (25 Dec 2026). Until now a key with fewer corners had its longest
                // edges split, wherever they were, and the corners were then matched by counting round: a hand's
                // finger could go to the middle of a leg, and of 60 pairs of icons with corners 24 lay over
                // themselves on the way (tools/measure-blending.txt). Now the outlines are matched first
                // (exactMatch) and an edge is split only opposite another key's corner (exactPaired). A drawing and
                // a stretched, leaned or turned copy of it, corner for corner, are not split at all.
                const wind = Math.sign(exactArea(keys[0]));
                for (const K of keys)
                    if (Math.sign(exactArea(K)) !== wind)
                        exactReverse(K);
                if (!keys.every((K, k) => !k || exactSameDrawing(keys[0], K))) {
                    if (keys.some(K => hasRound(K.r))) // a split edge would crowd the roundings beside it
                        keys.forEach(K => exactBakeRounds(K));
                    keys = exactPaired(keys);
                }
            } else {
                const N = Math.max(...keys.map(K => K.x.length));
                for (const K of keys)
                    while (K.x.length < N)
                        exactSplitOne(K);
            }
            return keys;
        }
        function morphExactKeys(src, inPlace, align) {
            const keys = exactAlike(src.map(exactKeyOf), align);
            morphHolesPair(keys, src.map(sp => morphHolesOf(sp._lazy))); // HOLES THAT MORPH
            if (!inPlace)
                for (const K of keys) {
                    const c = exactCentre(K);
                    exactMove(K, -c.x, -c.y);
                }
            return keys;
        }
        // whether B is A stretched, leaned, turned or moved, to within a hundredth of its size, corner for corner; and
        // if it is, B turned to begin at A's first corner
        function exactSameDrawing(A, B, open) { // (an open line begins where it begins)
            const n = A.x.length;
            if (B.x.length !== n)
                return false;
            const cA = exactCentre(A),
                cB = exactCentre(B);
            let turn = 0,
                least = Infinity;
            for (let s = 0; s < (open ? 1 : n); s++) {
                let d = 0;
                for (let j = 0; j < n && d < least; j++) {
                    const i = (j + s) % n;
                    d += (B.x[i] - cB.x - A.x[j] + cA.x) ** 2 + (B.y[i] - cB.y - A.y[j] + cA.y) ** 2;
                }
                if (d < least) {
                    least = d;
                    turn = s;
                }
            }
            // every corner and handle, about its mean, and the map that takes A's nearest B's
            const P = [];
            for (let j = 0; j < n; j++) {
                const i = (j + turn) % n,
                    a = A.c[j],
                    b = B.c[i];
                if (!a !== !b)
                    return false;
                P.push([A.x[j], A.y[j], B.x[i], B.y[i]]);
                if (a)
                    P.push([a[0], a[1], b[0], b[1]], [a[2], a[3], b[2], b[3]]);
            }
            const c = [0, 1, 2, 3].map(q => P.reduce((s, p) => s + p[q], 0) / P.length),
                sum = (q, r) => P.reduce((s, p) => s + (p[q] - c[q]) * (p[r] - c[r]), 0),
                xx = sum(0, 0),
                xy = sum(0, 1),
                yy = sum(1, 1),
                det = xx * yy - xy * xy;
            if (!(det > 1e-9 * xx * yy))
                return false;
            const row = q => [(sum(0, q) * yy - sum(1, q) * xy) / det, (sum(1, q) * xx - sum(0, q) * xy) / det],
                X = row(2),
                Y = row(3),
                size = Math.sqrt((sum(2, 2) + sum(3, 3)) / P.length);
            if (P.some(p => Math.hypot(X[0] * (p[0] - c[0]) + X[1] * (p[1] - c[1]) - p[2] + c[2], Y[0] * (p[0] - c[0]) + Y[1] * (p[1] - c[1]) - p[3] + c[3]) > 0.02 * size))
                return false;
            if (turn)
                exactRoll(B, turn);
            return true;
        }
        // which edges are curved in some key (they are cubics in every pose)
        function morphExactCurved(keys) {
            const n = keys[0].x.length,
                out = new Uint8Array(n);
            for (const K of keys)
                for (let e = 0; e < n; e++)
                    if (K.c[e])
                        out[e] = 1;
            return out;
        }
        // SMOOTH WHERE ANY KEY IS SMOOTH (25 Oct 2026, Tom: "2,5,3,1"). A corner smooth in one key
        // (its two handles in line, as all of a circle's are) and sharp in another (a square's) used
        // to blend to a corner half-way bent: a kink at every corner, all the way from the square to
        // the circle. Such a corner is now smooth in every pose but the sharp key itself. In that
        // key its straight edges hold their handles at the corner (a cubic with a handle on its end
        // still draws the straight line), so the blended handles grow from nothing as the morph
        // leaves the square: the corner opens like a rounding getting bigger. Then the two blended
        // handles are put in line, each keeping its length, which only straightens what the blend
        // left a little bent. The line is the one from handle to handle, so each has a say by its
        // length (25 Dec 2026, Tom: "fix the jump"): given the same say, a handle of almost no
        // length (a straight side's, in a key where it runs smoothly into a curve) turned a whole
        // one the moment the morph began, and the outline jumped by up to a tenth of its size. A corner sharp in some key with a curved edge at an angle is a real
        // corner, and blends as it did.
        function exactTangents(Q, j) {
            const n = Q.x.length,
                p = (j - 1 + n) % n,
                f = (j + 1) % n,
                ci = Q.c[p],
                co = Q.c[j];
            let ix = ci ? ci[2] - Q.x[j] : Q.x[p] - Q.x[j],
                iy = ci ? ci[3] - Q.y[j] : Q.y[p] - Q.y[j],
                ox = co ? co[0] - Q.x[j] : Q.x[f] - Q.x[j],
                oy = co ? co[1] - Q.y[j] : Q.y[f] - Q.y[j];
            if (ci && Math.hypot(ix, iy) < 1e-12) {
                ix = Q.x[p] - Q.x[j];
                iy = Q.y[p] - Q.y[j];
            }
            if (co && Math.hypot(ox, oy) < 1e-12) {
                ox = Q.x[f] - Q.x[j];
                oy = Q.y[f] - Q.y[j];
            }
            return { ix, iy, ox, oy, straight: !ci && !co };
        }
        function exactIsSmooth(T) {
            const li = Math.hypot(T.ix, T.iy),
                lo = Math.hypot(T.ox, T.oy);
            if (li < 1e-12 || lo < 1e-12)
                return false;
            const cr = (T.ix * T.oy - T.iy * T.ox) / (li * lo),
                dt = (T.ix * T.ox + T.iy * T.oy) / (li * lo);
            return dt < 0 && Math.abs(cr) < 0.02;
        }
        // per corner: 1 to be kept smooth (smooth in some key, smooth or between straight edges in all)
        function morphExactSmooth(keys, curved) {
            const n = keys[0].x.length,
                out = new Uint8Array(n);
            for (let j = 0; j < n; j++) {
                if (!curved[j] && !curved[(j - 1 + n) % n])
                    continue;
                let any = false,
                    ok = true;
                for (const Q of keys) {
                    const T = exactTangents(Q, j),
                        sm = exactIsSmooth(T);
                    if (sm && !T.straight)
                        any = true;
                    else if (!sm && !T.straight) {
                        ok = false;
                        break;
                    }
                }
                if (any && ok)
                    out[j] = 1;
            }
            return out;
        }
        // keys blended with weights w: the outline's, or one hole's (q is a run, or a hole's own keys)
        function exactBlend(q, w) {
            const K = q.keys.length,
                n = q.keys[0].x.length;
            const x = new Float64Array(n),
                y = new Float64Array(n),
                r = new Float64Array(n),
                c = new Array(n).fill(null);
            for (let k = 0; k < K; k++) {
                const a = w[k];
                if (Math.abs(a) < MORPH_NONE)
                    continue;
                const Q = q.keys[k];
                for (let j = 0; j < n; j++) {
                    x[j] += a * Q.x[j];
                    y[j] += a * Q.y[j];
                    r[j] += a * Q.r[j];
                }
            }
            for (let j = 0; j < n; j++) // an ease past a key can carry a rounding below none
                if (r[j] < 0)
                    r[j] = 0;
            if (!q._smooth || q._smoothKeys.length !== K || q._smoothKeys.some((Q, k) => Q !== q.keys[k])) { // (whoever changes a key itself sets _smooth null)
                q._smooth = morphExactSmooth(q.keys, q.curved);
                // each key's handles, an edge straight in it given a third of itself each way, or none at a corner sharp there
                q._hands = q.keys.map(Q => {
                    const held = q._smooth.map((s, j) => s && !exactIsSmooth(exactTangents(Q, j)) ? 1 : 0),
                        H = new Float64Array(4 * n);
                    for (let e = 0; e < n; e++) {
                        if (!q.curved[e])
                            continue;
                        const f = (e + 1) % n, se = held[e], sf = held[f];
                        H.set(Q.c[e] || [se ? Q.x[e] : Q.x[e] + (Q.x[f] - Q.x[e]) / 3, se ? Q.y[e] : Q.y[e] + (Q.y[f] - Q.y[e]) / 3,
                            sf ? Q.x[f] : Q.x[f] - (Q.x[f] - Q.x[e]) / 3, sf ? Q.y[f] : Q.y[f] - (Q.y[f] - Q.y[e]) / 3], 4 * e);
                    }
                    return H;
                });
                q._smoothKeys = q.keys.slice();
            }
            const sm = q._smooth,
                hands = new Float64Array(4 * n);
            for (let k = 0; k < K; k++) {
                const a = w[k],
                    H = q._hands[k];
                if (Math.abs(a) >= MORPH_NONE)
                    for (let i = 0; i < 4 * n; i++)
                        hands[i] += a * H[i];
            }
            for (let e = 0; e < n; e++)
                if (q.curved[e])
                    c[e] = [hands[4 * e], hands[4 * e + 1], hands[4 * e + 2], hands[4 * e + 3]];
            for (let j = 0; j < n; j++) { // the smooth corners' two handles put in line
                if (!sm[j])
                    continue;
                const ci = c[(j - 1 + n) % n],
                    co = c[j];
                if (!ci || !co)
                    continue;
                const ix = ci[2] - x[j],
                    iy = ci[3] - y[j],
                    ox = co[0] - x[j],
                    oy = co[1] - y[j],
                    li = Math.hypot(ix, iy),
                    lo = Math.hypot(ox, oy);
                if (li < 1e-12 || lo < 1e-12)
                    continue;
                let dx = ox - ix, // each handle's say is its length: one just grown from nothing turns nothing
                    dy = oy - iy;
                const ld = Math.hypot(dx, dy);
                if (ld < 1e-12)
                    continue;
                dx /= ld;
                dy /= ld;
                ci[2] = x[j] - dx * li;
                ci[3] = y[j] - dy * li;
                co[0] = x[j] + dx * lo;
                co[1] = y[j] + dy * lo;
            }
            for (let j = 0; j < n; j++)
                if (!(r[j] > 0))
                    r[j] = 0;
            return { x, y, r, c };
        }
        // a pose, its outline and its holes, carried by a map of the plane; s sizes its roundings
        function exactCarry(P, at, s) {
            for (const Q of P.h ? [P, ...P.h] : [P])
                for (let j = 0; j < Q.x.length; j++) {
                    [Q.x[j], Q.y[j]] = at(Q.x[j], Q.y[j]);
                    if (s != null)
                        Q.r[j] *= s;
                    const e = Q.c[j];
                    if (e) {
                        [e[0], e[1]] = at(e[0], e[1]);
                        [e[2], e[3]] = at(e[2], e[3]);
                    }
                }
            if (P.own) // PUSHES THAT MOVE OVER TIME
                exactCarry(P.own, at, s);
            if (P.p) {
                const o = at(0, 0), u = at(1, 0), v = at(0, 1), // (what the map does to a way, not to a place)
                    X = P.p.x, Y = P.p.y;
                for (let k = 0; k < X.length; k++)
                    [X[k], Y[k]] = [(u[0] - o[0]) * X[k] + (v[0] - o[0]) * Y[k], (u[1] - o[1]) * X[k] + (v[1] - o[1]) * Y[k]];
            }
            return P;
        }
        // What an exact morph turns about, P its pose before it is carried: the pose's own centre. A drawing's lead turns about
        // the centre its pieces are carried by (its keys' centres, blended), which between two keys is not quite the same place,
        // so that pieces that touch stay touching (DRAWINGS OF SEVERAL PIECES).
        function morphTurnCentre(run, t, P) {
            return morphPiecesOf(run).length > 1 ? morphBareCentre(run, t) : exactCentre(P);
        }
        // the pose at t: the keys' corners, radii and handles weighed, then the path; whole: of a run with pushes, its own
        // shape and its pushes there too, carried as it is (PUSHES THAT MOVE OVER TIME)
        function morphPoseExact(run, t, bare, whole) {
            const K = run.keys.length,
                w = morphWeightsOf(morphRunT(run, t), K, run),
                P = exactBlend(run, w);
            if (run.keys[0].h && run.keys[0].h.length)
                P.h = morphHolesBlend(run, t, w); // HOLES THAT MORPH: each hole blended as the outline is
            if (whole && run.push) {
                P.own = exactBlend(run.push.q, w);
                P.p = { x: new Float64Array(run.push.N), y: new Float64Array(run.push.N) };
                run.keys.forEach((k, i) => {
                    if (k.p && Math.abs(w[i]) >= MORPH_NONE)
                        for (let j = 0; j < run.push.N; j++) {
                            P.p.x[j] += w[i] * k.p.x[j];
                            P.p.y[j] += w[i] * k.p.y[j];
                        }
                });
            }
            if ((morphPathOf(run) || run.spin) && !bare) { // MOTION ALONG A PATH and spin: the corners and handles carried
                const ctr = morphTurnCentre(run, t, P),
                    q = morphPlace(run, t, ctr),
                    cs = Math.cos(q.turn),
                    sn = Math.sin(q.turn);
                exactCarry(P, (px, py) => [q.x + cs * (px - ctr.x) - sn * (py - ctr.y), q.y + sn * (px - ctr.x) + cs * (py - ctr.y)]);
            }
            const MX = !bare && morphMotionXform(run, t); // PHYSICAL MOTIONS: corners, handles and radii carried
            if (MX)
                exactCarry(P, MX.at, Math.sqrt(Math.abs(MX.det)));
            const PX = !bare && morphParentXform(run, t); // ONE MORPH RIDING ANOTHER
            if (PX)
                exactCarry(P, PX.at);
            const lk = !bare && morphLookTurn(run, t); // FACING another
            if (lk) {
                const cc = morphCentreAt(run, t),
                    cs = Math.cos(lk),
                    sn = Math.sin(lk);
                exactCarry(P, (px, py) => [cc.x + cs * (px - cc.x) - sn * (py - cc.y), cc.y + sn * (px - cc.x) + cs * (py - cc.y)]);
            }
            return P;
        }
        // ── PUSHES THAT MOVE OVER TIME (26 Dec 2026, Tom: "work on pushes that move over time next") ──────────────────
        // An exact morph whose shape has been pushed: the shape stays exact, corners and all, and each key says which of
        // its leaves are off their places there, and by how much (PUSHED LEAVES). So a pull at one key and another at the
        // next go from the one to the other, and what nobody pulled is the drawn shape throughout.
        //   run.push  { N: how many leaves, base: the shape they are counted on, {x, y, r, c} as a key is }
        //   key.own   the key's own exact shape, corner for corner with the base
        //   key.p     its pushes, {x, y}, a number a leaf, nought where it is in its place; null where nothing was pushed
        // A leaf keeps its place on the shape from key to key: it is so far along that edge, or that quarter of a rounded
        // corner, wherever a key has it (pushHomes). The keys that are blended and drawn, key.x and the rest, are worked
        // out of those (morphPushKeys): wherever any key was pushed, every key has a corner of the morph at each leaf and
        // at each corner of the shape there, a rounded one as its curves; elsewhere they have the shape's own corners. In
        // a key they are its own shape where it was not pushed there, and the curve through its leaves where it was. The
        // blend is then the exact morph's (exactBlend), so drawing, trails, holes, the player and the animated svg know
        // nothing of it, and no corner jumps as a push begins.
        const exactOwn = K => ({ x: Float64Array.from(K.x), y: Float64Array.from(K.y), r: Float64Array.from(K.r), c: K.c.map(e => e ? e.slice() : null) }),
            baseOwn = (E, open) => ({ x: E.x, y: E.y, round: hasRound(E.r) ? E.r : null, smooth: null, ctrl: hasCtrl(E.c) ? E.c : null, open, m: null, at: null });
        // An exact shape's pieces (baseCut) by what they are of: slot 5j + i is the i-th quarter of corner j's rounding, slot
        // 5j + 4 the edge from it. A slot is the pieces it is made of, in order (an edge the count starts half way along is
        // two), or null for the rounding of a corner that has none.
        function pushSlots(K, n) {
            const P = K.P,
                S = new Array(5 * n).fill(null),
                into = new Int32Array(P.length),
                half = !K.open && P.length > 5 && P[1].arc === 0;
            let c = half ? n - 1 : 0,
                q = 0;
            P.forEach((p, i) => {
                if (p.arc >= 0) {
                    c = p.arc;
                    S[into[i] = 5 * c + q++] = [i];
                    return;
                }
                q = 0;
                into[i] = 5 * c + 4;
                S[into[i]] = [i].concat(S[into[i]] || []);
                c = (c + 1) % n;
            });
            const wide = i => Math.hypot(P[i].b[0] - P[i].a[0], P[i].b[1] - P[i].a[1]),
                share = (i, t) => {
                    const s = P[i].s,
                        v = t * (s.length - 1),
                        j = Math.min(s.length - 2, Math.floor(v));
                    return s[j] + (s[j + 1] - s[j]) * (v - j);
                };
            const own = { S, P,
                // the piece a place is in, and how far along the piece; null in a rounding that is not there
                at(slot, t) {
                    const Q = S[slot];
                    if (!Q)
                        return null;
                    if (Q.length < 2)
                        return [Q[0], t];
                    const h = wide(Q[0]) / (wide(Q[0]) + wide(Q[1]));
                    return t <= h ? [Q[0], t / h] : [Q[1], (t - h) / (1 - h)];
                },
                // the slot a piece is in, and how far along the slot
                of(i, t) {
                    const slot = into[i],
                        Q = S[slot];
                    if (Q.length < 2)
                        return [slot, t];
                    const h = wide(Q[0]) / (wide(Q[0]) + wide(Q[1]));
                    return [slot, i === Q[0] ? t * h : h + t * (1 - h)];
                },
                // the share of the way round a place stands at
                share(slot, t) {
                    const q = own.at(slot, t);
                    if (q)
                        return share(q[0], q[1]);
                    const j = Math.floor(slot / 5); // at the corner itself
                    return K.open && j === n - 1 ? 1 : j || K.open ? share(S[5 * j + 4][0], 0) : 0;
                },
                // the curve from t to u along a slot, null where it is straight
                part(slot, t, u) {
                    const Q = S[slot],
                        p = Q && Q.length < 2 ? P[Q[0]] : null;
                    if (!p || !p.c)
                        return null;
                    let c = p.c,
                        a = p.a,
                        b = p.b;
                    if (u < 1) {
                        const X = splitCubic(a[0], a[1], c, b[0], b[1], u);
                        c = X.a;
                        b = [X.x, X.y];
                    }
                    return (t > 0 ? splitCubic(a[0], a[1], c, b[0], b[1], t / u).b : c).slice();
                }
            };
            return own;
        }
        // the base cut up, and where each leaf's place is on it, [slot, how far along]: of a line, the leaves on the way out
        function pushHomes(H, open) {
            if (!H.homes) {
                const B = baseOwn(H.base, open),
                    K = baseCut(B);
                if (!K)
                    return null;
                H.B = B;
                H.S = pushSlots(K, B.x.length);
                H.homes = Array.from({ length: open ? H.N / 2 : H.N }, (_, k) => H.S.of(...cutAt(K, evenShare(open, k, H.N))));
            }
            return H.homes;
        }
        // The leaves of a shape with these pushes, and the exact shape beside them: what is on the page while they are pulled.
        // null for one shut to a point.
        function pushedLeaves(H, open, own, p) {
            const homes = pushHomes(H, open),
                B = baseOwn(own, open),
                K = homes && baseCut(B);
            if (!K)
                return null;
            const S = pushSlots(K, own.x.length),
                at = new Float64Array(homes.length);
            let was = 0;
            homes.forEach(([slot, t], k) => { // (round the shape, whichever way its first leaf has gone)
                const s = S.share(slot, t);
                was = k ? s + (open ? 0 : Math.ceil(was - s - 1e-9)) : open ? s : s - Math.round(s);
                at[k] = was - evenShare(open, k, H.N);
            });
            if (at.some(v => Math.abs(v) > 1e-9))
                B.at = at;
            const Q = basePlaces(B, H.N);
            return { base: B, S, leafX: p ? Q.x.map((v, k) => v + p.x[k]) : Float64Array.from(Q.x), leafY: p ? Q.y.map((v, k) => v + p.y[k]) : Float64Array.from(Q.y) };
        }
        // a run whose keys were changed, put in or taken out
        function morphKeysNew(run) {
            run.spec = run.freq = run._centres = run._smooth = null;
            if (run.push)
                morphPushKeys(run);
            if (run.exact)
                run.curved = morphExactCurved(run.keys);
        }
        // the keys as they are blended, out of each one's own shape and its pushes; a run with none left is an exact one again
        function morphPushKeys(run) {
            const H = run.push,
                N = H.N,
                open = !!run.open,
                n = H.base.x.length,
                own = run.keys.map(K => K.own),
                L = run.keys.map(K => pushedLeaves(H, open, K.own, K.p)),
                W = L.map(l => l && pushOf(l));
            if (!W.some(w => w && w.n)) {
                run.keys = run.keys.map(K => Object.assign(exactOwn(K.own), K.h ? { h: K.h } : {}));
                run.push = null;
                return;
            }
            const last = open ? N / 2 - 1 : N - 1, // the last leaf, and the last stretch: a line has half a one before its first
                homes = pushHomes(H, open),
                cuts = L.map(l => l && l.S),
                bent = Array.from({ length: n }, (_, j) => cuts.concat(H.S).some(S => S && S.S[5 * j])), // rounded in some key
                wrap = k => (k % N + N) % N,
                loose = m => W.some(w => w && (w.up[wrap(m)] || w.up[wrap(m + 1)])); // (leaf −1 of a line lies on its leaf 0)
            const place = (slot, t) => { // how many leaves round it is
                const v = shareLeaf(H.B, H.S.share(slot, t), N),
                    r = Math.round(v);
                return Math.abs(v - r) < 1e-9 ? open ? r : r % N : v;
            };
            const edge = j => 5 * ((j + n) % n) + 4,
                arcs = j => [0, 1, 2, 3, 4].map(i => ({ v: place(5 * j + i, 0), corner: -1, leaf: -1, by: 5 * j + i, to: i ? [5 * j + i - 1, 1] : [edge(j - 1), 1], from: [5 * j + i, 0] })),
                kept = bent.map((b, j) => {
                    if (!b)
                        return false;
                    for (let m = Math.ceil(place(5 * j, 0)) - 1, to = place(edge(j), 0); m <= to; m++)
                        if (loose(m))
                            return false;
                    return true;
                });
            // the corners the keys have, in order: the shape's own, and the leaves of every stretch some key has pushed
            let V;
            for (let again = true; again;) {
                again = false;
                V = [];
                for (let j = 0; j < n; j++) {
                    if (bent[j] && !kept[j])
                        V.push(...arcs(j));
                    else
                        V.push({ v: place(5 * j + (kept[j] ? 2 : 4), 0), corner: j, leaf: -1, by: 5 * j + 2, to: [edge(j - 1), 1], from: [edge(j), 0] });
                }
                for (let k = 0; k <= last; k++) {
                    if (!loose(k - 1) && !loose(k))
                        continue;
                    const on = V.filter(q => q.v === k);
                    if (on.length)
                        on[on.length - 1].leaf = k; // (a corner sharp in the base and rounded in some key is several in one place, the leaf at the last)
                    else
                        V.push({ v: k, corner: -1, leaf: k, by: homes[k][0] + homes[k][1], to: homes[k], from: homes[k] });
                }
                V.sort((a, b) => a.v - b.v || a.by - b.by);
                // a rounded corner with less room than it had, a leaf being so near, is written as its curve
                V.forEach((q, i) => {
                    if (q.corner < 0 || !kept[q.corner])
                        return;
                    const j = q.corner,
                        near = [V[(i - 1 + V.length) % V.length], V[(i + 1) % V.length]].filter(o => o.corner < 0);
                    if (near.length && cuts.some((S, k) => {
                        const arc = S && S.S[5 * j];
                        if (!arc)
                            return false;
                        const a = S.P[arc[0]].a,
                            x = own[k].x[j],
                            y = own[k].y[j],
                            reach = Math.hypot(a[0] - x, a[1] - y);
                        return near.some(o => {
                            const p = pushSpot(S, own[k], o);
                            return Math.hypot(p[0] - x, p[1] - y) < 2 * reach * (1 - 1e-9);
                        });
                    })) {
                        kept[j] = false;
                        again = true;
                    }
                });
            }
            const first = V.findIndex(q => q.corner === 0 || q.by === 0);
            if (!open && first > 0)
                V.push(...V.splice(0, first));
            // One curve for several leaves, wherever it goes where they do in every key, to a twenty-thousandth of the
            // shape's size: a pull is a dozen corners or so, not one a leaf.
            const lines = L.map((l, k) => l && pushedLine(l, W[k])),
                offs = W.map(w => m => !!w && !!(w.up[wrap(m)] || w.up[wrap(m + 1)])),
                hair = own.map(K => 5e-5 * (Math.max(...K.x) - Math.min(...K.x) + Math.max(...K.y) - Math.min(...K.y))),
                pulled = (k, v, to) => { // in key k, somewhere from v to to
                    for (let m = Math.floor(v); m < to; m++)
                        if (offs[k](m))
                            return true;
                    return false;
                },
                bend = (k, v, to) => { // the cubic that leaves v and comes to `to` as the curve through key k's leaves does
                    const at = lines[k],
                        way = (v, h) => {
                            const a = at(v), b = at(v + h), c = at(v + 2 * h);
                            return [(4 * b[0] - 3 * a[0] - c[0]) / (2 * h), (4 * b[1] - 3 * a[1] - c[1]) / (2 * h)];
                        },
                        a = at(v), b = at(to),
                        u = way(v, 1e-3), w = way(to, -1e-3),
                        g = (to - v) / 3;
                    return { a, c: [a[0] + g * u[0], a[1] + g * u[1], b[0] - g * w[0], b[1] - g * w[1]], b };
                },
                soft = q => q.leaf >= 0 && q.corner < 0 && q.to === q.from && loose(q.leaf - 1) && loose(q.leaf),
                fits = (v, to) => lines.every((at, k) => {
                    if (!at || !pulled(k, v, to))
                        return true;
                    const p = bend(k, v, to);
                    for (let q = v + 0.5; q < to; q += 0.5) {
                        const a = pieceAt(p, (q - v) / (to - v)),
                            b = at(q);
                        if (!(Math.hypot(a[0] - b[0], a[1] - b[1]) < hair[k]))
                            return false;
                    }
                    return true;
                }),
                some = [];
            for (let i = 0; i < V.length;) {
                some.push(V[i]);
                let j = i + 1;
                while (j < V.length && soft(V[j]))
                    j++;
                const past = j => V[j % V.length].v + (V[j % V.length].v < V[i].v || j % V.length === i ? N : 0); // (round past the last leaf)
                if (V[i].leaf < 0) // (from a leaf to a leaf: between two of them each key has its corners at places of its own)
                    j = i + 1;
                else if (V[j % V.length].leaf < 0)
                    j = Math.max(i + 1, j - 1);
                while (j > i + 1 && !fits(V[i].v, past(j)))
                    j = i + Math.ceil((j - i) / 2);
                i = j;
            }
            V = some;
            const M = V.length;
            run.keys = run.keys.map((K, k) => {
                const R = { x: new Float64Array(M), y: new Float64Array(M), r: new Float64Array(M), c: new Array(M).fill(null), own: K.own, p: null },
                    w = W[k],
                    S = cuts[k];
                if (K.h) // HOLES THAT MORPH
                    R.h = K.h;
                if (!w) { // shut to a point
                    R.x.fill(K.own.x[0]);
                    R.y.fill(K.own.y[0]);
                    return R;
                }
                if (w.n)
                    R.p = { x: w.dx, y: w.dy };
                const l = L[k],
                    line = lines[k],
                    off = offs[k];
                V.forEach((q, i) => {
                    const o = V[(i + 1) % M],
                        before = Math.ceil(q.v) - 1,
                        after = o.v === q.v ? before : Math.floor(q.v),
                        p = off(before) || off(after) ? q.leaf >= 0 ? [l.leafX[q.leaf], l.leafY[q.leaf]] : line(q.v) : pushSpot(S, K.own, q);
                    [R.x[i], R.y[i]] = p;
                    if (q.corner >= 0 && kept[q.corner])
                        R.r[i] = K.own.r[q.corner];
                    if (open && i === M - 1)
                        return;
                    const to = o.v + (o.v < q.v ? N : 0),
                        m = Math.floor((q.v + to) / 2);
                    if (to === q.v && off(before))
                        return;
                    if (to - Math.floor(q.v) > 1 + 1e-9 && pulled(k, q.v, to))
                        R.c[i] = bend(k, q.v, to).c;
                    else if (to - Math.floor(q.v) <= 1 + 1e-9 && to > q.v && off(m)) { // the curve through the leaves, from here to there
                        const a = wrap(m),
                            b = wrap(m + 1),
                            [u, v] = line.ways(a),
                            x0 = l.leafX[a], y0 = l.leafY[a],
                            x3 = l.leafX[b], y3 = l.leafY[b],
                            f = q.v - m,
                            g = to - m;
                        let c = [x0 + u[0] / 3, y0 + u[1] / 3, x3 - v[0] / 3, y3 - v[1] / 3],
                            ex = x3,
                            ey = y3;
                        if (g < 1 - 1e-12) {
                            const X = splitCubic(x0, y0, c, x3, y3, g);
                            c = X.a;
                            ex = X.x;
                            ey = X.y;
                        }
                        R.c[i] = f > 1e-12 ? splitCubic(x0, y0, c, ex, ey, f / g).b : c;
                    } else if (q.from[0] === o.to[0])
                        R.c[i] = S.part(q.from[0], q.from[1], o.to[1]);
                });
                return R;
            });
            H.nodes = V.map(q => ({ corner: q.corner, leaf: q.leaf, v: q.v }));
            H.q = { keys: own, curved: morphExactCurved(own) };
        }
        // where one of those corners is on an exact shape that was not pushed there
        function pushSpot(S, own, q) {
            const at = q.corner < 0 && S.at(...q.from);
            if (at)
                return pieceAt(S.P[at[0]], at[1]);
            const j = q.corner >= 0 ? q.corner : Math.floor(q.from[0] / 5);
            return [own.x[j], own.y[j]];
        }
        // The first pull of an exact morph: its leaves, N of them, are counted on the shape as it stands where the clock is.
        function morphPushStart(run, N) {
            const base = exactOwn(morphPoseExact(run, morphLive.t, true));
            if (!pushHomes({ N, base }, !!run.open))
                return false;
            run.keys = run.keys.map(K => Object.assign(exactKeyCopy(K), { own: exactOwn(K), p: null }));
            run.push = { N, base };
            run.push.q = { keys: run.keys.map(K => K.own), curved: morphExactCurved(run.keys) };
            return true;
        }
        // another number of leaves: each key's pushes read off the curve through the ones it had
        function morphPushCount(run, N) {
            const open = !!run.open,
                was = run.keys.map(K => K.p && pushedLeaves(run.push, open, K.own, K.p));
            run.push = Object.assign({}, run.push, { N, homes: null });
            run.keys.forEach((K, k) => {
                const at = was[k] && leavesAtCount(was[k], N),
                    Q = at && pushedLeaves(run.push, open, K.own, null);
                K.p = at ? { x: at.x.map((v, i) => v - Q.leafX[i]), y: at.y.map((v, i) => v - Q.leafY[i]) } : null;
            });
            morphKeysNew(run);
        }
        // LEAVES TO PULL. A live exact shape shows its corners; the switch on its box gives it its leaves instead
        // (morphLeavesTurn), or whatever asks a shape for its leaves does (morphLeavesGiven). While it stands still it stays so,
        // pull after pull (run.leaves, how many), and it is exact as it plays, and in every picture and file.
        function morphWriteLeaves(run, sp, P) {
            const H = run.push || { N: run.leaves, base: P },
                L = pushedLeaves(H, !!run.open, run.push ? P.own : P, P.p);
            if (!L)
                return false;
            for (const key of ['leafX', 'leafY', 'refX', 'refY'])
                delete sp[key]; // (what would ask for them: makeLazy)
            sp._lazy = sp._lazyP2d = null;
            sp.base = L.base;
            sp.leafX = L.leafX;
            sp.leafY = L.leafY;
            sp.refX = Float64Array.from(L.leafX);
            sp.refY = Float64Array.from(L.leafY);
            if (sp.srcCoV === undefined)
                sp.srcCoV = 0;
            sp._contourCache = null;
            sp.dirty = false;
            run.pose = P;
            return true;
        }
        function morphLeavesGiven(run, sp) {
            if (!morphWriteLeaves(run, sp, morphPoseExact(run, morphLive.t, false, true)))
                return false;
            morphNoteWritten(run, sp);
            return true;
        }
        function morphLeavesTurn(run, on) {
            const sp = run.sp;
            if (!on) {
                run.leaves = 0;
                morphWriteRun(run);
                return true;
            }
            if (run.keys[0].h && run.keys[0].h.length) {
                flashStatus('a live shape with holes stays exact: push its leaves before it goes live');
                return false;
            }
            if (morphLive.play) {
                morphClockStop();
                morphBarSync();
            }
            morphWriteRun(run);
            run.leaves = sp.leafX.length; // (asked for, it has them)
            morphNoteWritten(run, sp);
            return true;
        }
        // An edit made to a live exact shape by its leaves, or to one that has pushes by its corners: its own shape and its
        // pushes as they were written and as they are now, on the page. A line for the status bar when it cannot be kept.
        function morphPushEdit(run, sp) {
            const no = why => 'your edit to morph ' + (morphRuns.indexOf(run) + 1) + ' was not kept: ' + why;
            if (!sp._lazy) {
                if (run.keys[0].h && run.keys[0].h.length)
                    return no('a live shape with holes stays exact; push its leaves before it goes live');
                const W = pushOf(sp),
                    N = sp.leafX.length;
                if (!W)
                    return no('its leaves have no exact shape beside them any more');
                if (run.push && run.push.N !== N)
                    morphPushCount(run, N);
                if (!run.push && !morphPushStart(run, N))
                    return no('there is nothing of it to see here');
                run.leaves = N;
                const P = morphPoseExact(run, morphLive.t, false, true),
                    m = sp.base.m,
                    now = Object.assign(exactOwn(P.own), { own: exactOwn(P.own) });
                if (m) // the shape itself was moved, turned or sized, its leaves with it
                    exactCarry(now, (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])));
                now.p = { x: W.dx, y: W.dy };
                return { was: P, now };
            }
            const P = morphPoseExact(run, morphLive.t, false, true),
                K = exactKeyOf(sp),
                V = run.push.nodes;
            if (K.x.length !== P.x.length)
                return no('it changed the shape\'s corners, and every key needs as many');
            // the whole of it moved, turned, sized or stretched
            const size = Math.max(...P.x) - Math.min(...P.x) + Math.max(...P.y) - Math.min(...P.y),
                now = exactKeyCopy(P);
            for (const m of [morphTurnOf(P, K), morphAffineOf(P, K)]) {
                const s = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])),
                    T = exactCarry(exactKeyCopy(P), (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], s);
                if (T.x.every((v, j) => Math.abs(v - K.x[j]) + Math.abs(T.y[j] - K.y[j]) + Math.abs(T.r[j] - K.r[j]) < 1e-7 * size
                    && (!T.c[j] || !K.c[j] || T.c[j].every((q, i) => Math.abs(q - K.c[j][i]) < 1e-7 * size))))
                    return { was: P, now: T };
            }
            // some of its corners: the shape's own are its own, and one at a leaf is that leaf pushed, and those between it and
            // the corners either side of it with it, less and less
            const o = now.own,
                n = o.x.length,
                N = run.push.N,
                p = now.p || (now.p = { x: new Float64Array(N), y: new Float64Array(N) });
            let did = false,
                bowed = false;
            for (let j = 0; j < V.length; j++) {
                const dx = K.x[j] - P.x[j],
                    dy = K.y[j] - P.y[j],
                    { corner: a, leaf } = V[j];
                if (Math.abs(dx) + Math.abs(dy) > 1e-9) {
                    did = true;
                    if (a >= 0) {
                        o.x[a] += dx;
                        o.y[a] += dy;
                        const ci = o.c[(a - 1 + n) % n],
                            co = o.c[a];
                        if (ci) {
                            ci[2] += dx;
                            ci[3] += dy;
                        }
                        if (co) {
                            co[0] += dx;
                            co[1] += dy;
                        }
                    } else if (leaf >= 0)
                        for (const way of [-1, 1]) {
                            const q = V[(j + way + V.length) % V.length].v,
                                far = way * (q - leaf) + (way * (q - leaf) < 0 ? N : 0);
                            for (let i = way < 0 ? 1 : 0; i < Math.max(far, 1); i++)
                                if (!run.open || leaf + way * i >= 0 && leaf + way * i < N / 2)
                                    for (const k of leafPairs(N, run.open, [((leaf + way * i) % N + N) % N])) {
                                        const w = i ? Math.cos(Math.PI / 2 * i / far) ** 2 : 1;
                                        p.x[k] += w * dx;
                                        p.y[k] += w * dy;
                                    }
                        }
                    else
                        return no('that corner is drawn by the leaves beside it; pull those');
                }
                if (a >= 0 && Math.abs(K.r[j] - P.r[j]) > 1e-12) {
                    did = true;
                    o.r[a] = K.r[j];
                }
                const next = (j + 1) % V.length, // an edge of its own, from one of its corners to the next
                    c = K.c[j],
                    e = P.c[j];
                if (a >= 0 && V[next].corner === (a + 1) % n) {
                    if (c) {
                        did = did || !e || e.some((v, i) => Math.abs(v - c[i]) > 1e-9);
                        o.c[a] = c.slice();
                    }
                } else if (!c !== !e || c && c.some((v, i) => Math.abs(v - e[i] - (i % 2 ? i < 2 ? dy : K.y[next] - P.y[next] : i < 2 ? dx : K.x[next] - P.x[next])) > 1e-7 * size))
                    bowed = true;
            }
            return bowed && !did ? no('that edge is drawn by the leaves along it; pull those') : { was: P, now };
        }
        // the turn, size and move that takes one key's corners nearest to another's, [a, b, c, d, e, f]
        function morphTurnOf(K, P) {
            const n = K.x.length,
                mean = v => v.reduce((a, b) => a + b, 0) / n,
                kx = mean(K.x), ky = mean(K.y), px = mean(P.x), py = mean(P.y);
            let a = 0,
                b = 0,
                q = 0;
            for (let i = 0; i < n; i++) {
                const x = K.x[i] - kx, y = K.y[i] - ky,
                    u = P.x[i] - px, v = P.y[i] - py;
                a += x * u + y * v;
                b += x * v - y * u;
                q += x * x + y * y;
            }
            a = q > 0 ? a / q : 1;
            b = q > 0 ? b / q : 0;
            return [a, b, -b, a, px - a * kx + b * ky, py - b * kx - a * ky];
        }
        // a key and what was done to it: how it was written (was) and how it is (now), both carried back to where the keys are
        function morphPushAdd(old, was, now) {
            const add = (A, B, C) => A.map((v, i) => v + (C[i] - B[i])),
                a = old.own,
                b = was.own,
                c = now.own,
                none = { x: new Float64Array((now.p || was.p || old.p || { x: [] }).x.length) };
            none.y = none.x;
            const own = { x: add(a.x, b.x, c.x), y: add(a.y, b.y, c.y), r: Float64Array.from(c.r),
                    c: a.c.map((e, j) => e && b.c[j] && c.c[j] ? add(e, b.c[j], c.c[j]) : c.c[j] ? c.c[j].slice() : null) },
                P = [old.p, was.p, now.p].map(p => p || none);
            return Object.assign(exactOwn(own), { own, p: none.x.length ? { x: add(P[0].x, P[1].x, P[2].x), y: add(P[0].y, P[1].y, P[2].y) } : null }, now.h ? { h: now.h } : {});
        }
        // SHAPES THAT ARE ONE SHAPE, pushed or not: {keys, push} when each is the first of them moved, sized, or turned by less
        // than an eighth, or null. Those are their own keys; others are matched, each as it is drawn (morphAsDrawn).
        function morphPushedKeys(src) {
            const W = src.map(sp => sp._lazy ? null : pushOf(sp)),
                lz = src.map((sp, k) => sp._lazy || (W[k] ? baseSeen(sp.base).lz : null));
            if (!W.some(w => w && w.n) || lz.some(l => !l || !l.exact || l.holes || l.x.length !== lz[0].x.length || !l.open !== !lz[0].open))
                return null;
            const own = lz.map(l => exactKeyOf({ _lazy: l })),
                open = !!lz[0].open,
                size = K => Math.max(...K.x) - Math.min(...K.x) + Math.max(...K.y) - Math.min(...K.y);
            for (const K of own.slice(1)) {
                const round = own.some(k => hasRound(k.r));
                if (![morphTurnOf(own[0], K), round ? null : morphAffineOf(own[0], K)].some(m => {
                    if (!m || m[0] * m[3] - m[1] * m[2] <= 0 || m[0] + m[3] <= Math.hypot(m[0], m[1], m[2], m[3]))
                        return false;
                    const T = exactCarry(exactKeyCopy(own[0]), (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], Math.sqrt(m[0] * m[3] - m[1] * m[2])),
                        least = 2e-5 * size(K);
                    return T.x.every((v, j) => Math.hypot(v - K.x[j], T.y[j] - K.y[j]) < least && Math.abs(T.r[j] - K.r[j]) < least
                        && !T.c[j] === !K.c[j] && (!T.c[j] || T.c[j].every((q, i) => Math.abs(q - K.c[j][i]) < least)));
                }))
                    return null;
            }
            const N = Math.max(...W.map((w, k) => w && w.n ? src[k].leafX.length : 0)),
                keys = own.map((K, k) => {
                    const w = W[k],
                        at = w && w.n && w.up.length !== N ? leavesAtCount(src[k], N) : null,
                        Q = at && basePlaces(src[k].base, N);
                    return Object.assign(exactOwn(K), { own: K, p: at ? { x: at.x.map((v, i) => v - Q.x[i]), y: at.y.map((v, i) => v - Q.y[i]) } : w && w.n ? { x: w.dx, y: w.dy } : null });
                });
            return { keys, open, push: { N, base: exactOwn(own[0]) } };
        }
        // a pushed shape as the exact one it is drawn as, for a morph with some other shape, and one that shows its leaves
        // with none of them pushed as the exact one it is; any other shape as it is
        function morphAsDrawn(sp) {
            const W = sp && !sp._lazy && !sp.ring && pushOf(sp),
                lz = W ? W.n ? pushedRecord(sp, 3e-4) : baseSeen(sp.base).lz : null;
            return lz ? Object.assign({}, sp, { _lazy: lz, base: null, drawn: sp }) : sp;
        }
        // PUSHES, SAVED, in the autosave and a .tvfs alike: the shape they are counted on once, and each key by its pushes, as a
        // .tvf says them (runs of leaves, [the first, dx, dy, dx, dy, …]; of a line, those on the way out), with its own
        // corners only where they are not that shape's.
        const n9s = a => Array.from(a, v => +(+v).toPrecision(9)),
            keySaved = K => ({ x: n9s(K.x), y: n9s(K.y), r: n9s(K.r), c: K.c.map(e => e ? n9s(e) : null) });
        function morphPushSave(run) {
            return run.push ? Object.assign({ n: run.push.N }, keySaved(run.push.base)) : undefined;
        }
        function morphKeySave(run, K, holes) {
            const own = keySaved(K.own || K),
                out = run.push && JSON.stringify(own) === JSON.stringify(keySaved(run.push.base)) ? {} : own;
            if (holes && K.h && K.h.length)
                out.h = morphHolesSave(K.h); // HOLES THAT MORPH
            if (K.p) {
                const D = tvfPlaces(K.own.x, K.own.y, K.own.c) + 1,
                    f = v => +v.toFixed(D);
                out.p = pushRuns({ up: K.p.x.map((v, k) => v || K.p.y[k] ? 1 : 0), dx: K.p.x, dy: K.p.y }, run.open).map(R => [R.k, ...R.d.map(f)]);
            }
            return out;
        }
        // …and back: the keys' own shapes, null when they do not agree, and then the pushes put on the run made of them
        function morphKeysTake(m, num = v => Float64Array.from(v || [], Number)) {
            const read = k => ({ x: num(k.x), y: num(k.y), r: num(k.r), c: (k.c || []).map(e => Array.isArray(e) && e.length === 4 ? e.map(Number) : null) }),
                keys = m.keys.map(k => read(k.x || !m.push ? k : m.push)),
                n = keys[0].x.length;
            return keys.concat(m.push ? read(m.push) : []).some(k => k.x.length !== n || k.y.length !== n || k.r.length !== n || k.c.length !== n) ? null : keys;
        }
        function morphPushTake(run, m, num = v => Float64Array.from(v || [], Number)) {
            const N = m.push && Math.round(+m.push.n);
            if (!(N >= 4 && N <= 65536) || (run.open && N % 2))
                return;
            const [base] = morphKeysTake({ keys: [m.push] }, num) || [];
            if (!base || !baseCut(baseOwn(base, !!run.open)))
                return;
            run.push = { N, base };
            run.keys.forEach((K, k) => {
                K.own = exactOwn(K);
                K.p = null;
                for (const R of m.keys[k].p || []) {
                    if (!Array.isArray(R) || R.length % 2 === 0 || !(R[0] >= 0) || R[0] % 1 || !R.every(Number.isFinite))
                        continue;
                    K.p = K.p || { x: new Float64Array(N), y: new Float64Array(N) };
                    for (let i = 1; i < R.length; i += 2)
                        for (const j of leafPairs(N, run.open, [(R[0] + (i - 1) / 2) % N])) {
                            K.p.x[j] = R[i];
                            K.p.y[j] = R[i + 1];
                        }
                }
            });
            morphKeysNew(run);
        }
        // HOLES THAT MORPH (25 Dec 2026, Tom: "Work on holes next"). Since 28 Oct a one-key morph kept its shape's
        // holes, carried by its pose; two shapes with holes could not morph as exact shapes at all, and went to
        // leaves with their holes gone. Now every key of an exact morph carries its holes with it, `h`: a ring each,
        // {x, y, r, c} as a key is, and `o`, how open it is: 1 as drawn, 0 shut to a point. Hole i of one key is hole
        // i of every other. morphHolesPair says which goes to which: a hole goes to the one nearest its own place
        // in the other outline, and one with no partner opens from, or closes to, that place. A hole's corners are
        // then paired as an outline's are, and it is blended and carried as the outline is.
        const HOLE_SEEN = 1e-3; // a hole less open than this is not drawn
        // a ring of corners as a hole's key
        function morphHoleKey(X, Y, S, C, o) {
            const n = X.length;
            return {
                x: Float64Array.from(X, Number),
                y: Float64Array.from(Y, Number),
                r: new Float64Array(n),
                c: Array.from({ length: n }, (_, k) => {
                    const e = edgeCtrl(X, Y, S, false, k, (k + 1) % n, C);
                    return e ? [e.c1x, e.c1y, e.c2x, e.c2y] : null;
                }),
                o: o == null ? 1 : o
            };
        }
        function morphHolesOf(lz) {
            return (lzHolesBaked(lz) || []).filter(h => exactRingOk(h.x, h.ctrl)).map(h => exactThree(morphHoleKey(h.x, h.y, h.smooth, h.ctrl)));
        }
        // holes as JSON (numbers to 9 digits) and back, for the autosave and the .tvfs
        function morphHolesSave(H) {
            const n9 = a => Array.from(a, v => +(+v).toPrecision(9));
            return H.map(h => ({ x: n9(h.x), y: n9(h.y), smooth: null, ctrl: hasCtrl(h.c) ? h.c.map(e => e ? n9(e) : null) : null, o: h.o < 1 ? +(+h.o).toFixed(6) : undefined })); // (open unless it says)
        }
        function morphHolesLoad(H) {
            if (!Array.isArray(H) || !H.length)
                return null;
            const out = H.filter(h => h && Array.isArray(h.x) && Array.isArray(h.y) && h.x.length >= 3 && h.x.length === h.y.length).map(h => {
                const n = h.x.length;
                return morphHoleKey(h.x.map(Number), h.y.map(Number), Array.isArray(h.smooth) && h.smooth.length === n ? Uint8Array.from(h.smooth, Boolean) : null,
                    Array.isArray(h.ctrl) && h.ctrl.length === n ? h.ctrl.map(q => Array.isArray(q) && q.length === 4 ? q.map(Number) : null) : null,
                    Number.isFinite(h.o) ? Math.max(0, Math.min(1, h.o)) : 1);
            });
            return out.length ? out : null;
        }
        // saved keys' holes put on the keys: each key's own (`h`), or a one-key morph's (`holes`, as it was saved
        // until 25 Dec 2026, and still is in a .tvfs, so that a player from before then draws it)
        function morphHolesTake(keys, saved, holes) {
            const H = keys.length === 1 && !saved[0].h ? [morphHolesLoad(holes)] : saved.map(k => morphHolesLoad(k.h));
            if (H.some((h, k) => !h || h.length !== H[0].length || h.some((q, i) => q.x.length !== H[0][i].x.length)))
                return !H.some(Boolean); // (false: they do not agree)
            keys.forEach((K, k) => K.h = H[k]);
            return true;
        }
        // the holes of a run at t, each blended with the outline's weights w. How open: between a key and the next
        // alone, never past open or shut; the leaves' kernel would let a hole of one key show through another's
        function morphHolesBlend(run, t, w) {
            const K = run.keys.length;
            if (!run._holes || run._holesOf !== run._smooth) {
                run._holesOf = run._smooth;
                run._holes = run.keys[0].h.map((_, i) => {
                    const keys = run.keys.map(Q => Q.h[i]);
                    return { keys, curved: morphExactCurved(keys) };
                });
                run._room = new Map();
            }
            let a = 0,
                b = K === 1 ? 0 : 1,
                f = K === 1 ? 0 : w[1];
            if (K > 2) {
                const u = morphRunT(run, t),
                    W = morphWarpOf(u, K, run),
                    v = W.t * K - 0.5;
                a = W.f != null ? W.k : ((Math.floor(v) % K) + K) % K;
                b = (a + 1) % K;
                f = W.f != null ? W.f : v - Math.floor(v);
            }
            f = Math.max(0, Math.min(1, f));
            const room = K > 1 && f > 1e-9 && f < 1 - 1e-9 ? morphHolesRoom(run, a, b) : null;
            return run._holes.map((q, i) => Object.assign(exactBlend(q, w),
                { o: morphHoleOpen(run, q, a, b, f) * (room && room[i] ? Math.max(0, Math.min(1, morphRoomAt(room[i], f))) : 1) }));
        }
        // how open a hole is a share f of the way from key a to key b
        function morphHoleOpen(run, q, a, b, f) {
            if (run.keys.length > 2 && !run.straight) // round the keys without a jolt at each
                f = f * f * (3 - 2 * f);
            return (1 - f) * q.keys[a].o + f * q.keys[b].o;
        }
        // HOLES THAT KEEP APART (26 Dec 2026, Tom: "yes, work on holes in morphs next"). Each hole goes straight from its place
        // to its partner's, and three in a row that became three in a column met on their ways: where two lay on each other the
        // shape was solid, and one that left the outline drew a piece of itself outside. Now holes that would meet, or leave the
        // outline, draw in toward their middles as much as it takes to pass, the smaller of two the more, and open again before
        // the next key. How much is worked out once for each stretch between two keys, at HOLE_STEPS places along it, closest
        // together at the keys, from the keys alone, and nothing of it is saved. Two that lie on each other in a key, as it was
        // drawn, are let be.
        // (Tried and left out: a hole going by its place in the outline, exactPlaceIn, not straight. No more was open for it.)
        const HOLE_STEPS = 16,
            HOLE_WALL = 0.06; // what is left between them half way, as a share of their size
        // for the stretch from key a to key b: null, or for each hole null or how far it is drawn in at each place
        function morphHolesRoom(run, a, b) {
            const key = a + (run.straight ? ' straight' : ''),
                H = run._holes;
            if (run._room.has(key))
                return run._room.get(key);
            if (!H.some(h => h.keys[a].o || h.keys[b].o)) // no hole is open on this stretch
                return run._room.set(key, null), null;
            const K = run.keys.length,
                n = HOLE_STEPS,
                at = q => {
                    const f = (1 - Math.cos(Math.PI * q / n)) / 2;
                    let w = new Float64Array(K);
                    if (K === 2 || run.straight) {
                        w[a] = 1 - f;
                        w[b] = f;
                    } else
                        w = morphWeights((a + 0.5 + f) / K, K);
                    return { out: morphRingPlaces(exactBlend(run, w)), holes: H.map(h => {
                        const R = exactBlend(h, w),
                            D = morphRingPlaces(R),
                            g = exactCentre(R),
                            o = morphHoleOpen(run, h, a, b, f);
                        return { g, x: D.x.map(v => o * (v - g.x)), y: D.y.map(v => o * (v - g.y)), seen: o > HOLE_SEEN, size: o * o * Math.abs(exactArea(R)) };
                    }) };
                },
                drawn = (h, s) => h.seen && s ? { x: h.x.map(v => h.g.x + s * v), y: h.y.map(v => h.g.y + s * v) } : null,
                ends = [at(0), at(n)].map(E => ({ out: E.out, holes: E.holes.map(h => drawn(h, 1)) })),
                free = H.map((_, i) => ends.every(E => !E.holes[i] || ringWithin(E.holes[i], E.out))), // (not outside its outline to begin with)
                apart = H.map((_, i) => H.map((_, j) => ends.every(E => !E.holes[i] || !E.holes[j] || !ringsTouch(E.holes[i], E.holes[j])))),
                room = H.map(() => new Float64Array(n + 1).fill(1));
            for (let q = 1; q < n; q++) {
                const { out, holes } = at(q),
                    wide = 1 + HOLE_WALL * Math.sin(Math.PI * q / n),
                    now = holes.map(h => drawn(h, wide));
                for (let moved = new Set(H.keys()); moved.size;) { // until none moved: those that did are looked at again
                    const less = new Map(),
                        need = (i, v) => less.set(i, Math.max(v, less.get(i) || 0));
                    now.forEach((A, i) => {
                        if (A && free[i] && moved.has(i) && !ringWithin(A, out))
                            need(i, 1);
                        for (let j = 0; A && j < i; j++)
                            if (now[j] && apart[i][j] && (moved.has(i) || moved.has(j)) && ringsTouch(A, now[j])) {
                                const [a, b] = [holes[i].size, holes[j].size];
                                need(i, a + b > 0 ? 2 * b / (a + b) : 1);
                                need(j, a + b > 0 ? 2 * a / (a + b) : 1);
                            }
                    });
                    for (const [i, v] of less) {
                        room[i][q] = room[i][q] > 0.04 ? room[i][q] * 0.95 ** v : 0;
                        now[i] = drawn(holes[i], wide * room[i][q]);
                    }
                    moved = new Set(less.keys());
                }
            }
            const all = room.map(v => {
                if (v.every(x => x === 1))
                    return null;
                // the least of each place and its neighbours, then evened out: nowhere more than there is room for, and no jerks
                const m = v.map((x, q) => Math.min(x, v[Math.max(0, q - 1)], v[Math.min(n, q + 1)]));
                return m.map((x, q) => q && q < n ? (m[q - 1] + 2 * x + m[q + 1]) / 4 : 1);
            });
            run._room.set(key, all.some(Boolean) ? all : null);
            return run._room.get(key);
        }
        // a ring as points: its corners, and eight to a curve
        function morphRingPlaces(K) {
            if (hasRound(K.r))
                return exactDenseOf(K);
            const x = [],
                y = [];
            for (let i = 0; i < K.x.length; i++) {
                const j = (i + 1) % K.x.length,
                    c = K.c[i];
                x.push(K.x[i]);
                y.push(K.y[i]);
                for (let q = 1; c && q < 8; q++) {
                    const t = q / 8,
                        u = 1 - t;
                    x.push(u * u * u * K.x[i] + 3 * u * t * (u * c[0] + t * c[2]) + t * t * t * K.x[j]);
                    y.push(u * u * u * K.y[i] + 3 * u * t * (u * c[1] + t * c[3]) + t * t * t * K.y[j]);
                }
            }
            return { x, y };
        }
        function morphRoomAt(R, f) { // between its places, on a curve through them
            const u = Math.acos(1 - 2 * f) / Math.PI * HOLE_STEPS,
                i = Math.min(HOLE_STEPS - 1, Math.floor(u)),
                t = u - i,
                [p, q, r, s] = [R[Math.max(0, i - 1)], R[i], R[i + 1], R[Math.min(HOLE_STEPS, i + 2)]];
            return q + t * ((r - p) / 2 + t * (p - 2.5 * q + 2 * r - s / 2 + t * ((s - p) / 2 + 1.5 * (q - r))));
        }
        // does a ring's edge cross an edge of the other
        function ringsCrossed(A, B) {
            const box = R => {
                    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
                    for (let i = 0; i < R.x.length; i++) {
                        x0 = Math.min(x0, R.x[i]); x1 = Math.max(x1, R.x[i]);
                        y0 = Math.min(y0, R.y[i]); y1 = Math.max(y1, R.y[i]);
                    }
                    return [x0, x1, y0, y1];
                },
                near = (R, b) => { // the edges of a ring that come near a box
                    const E = [];
                    for (let i = 0, j = R.x.length - 1; i < R.x.length; j = i++)
                        if (Math.max(R.x[i], R.x[j]) >= b[0] && Math.min(R.x[i], R.x[j]) <= b[1] && Math.max(R.y[i], R.y[j]) >= b[2] && Math.min(R.y[i], R.y[j]) <= b[3])
                            E.push([R.x[j], R.y[j], R.x[i], R.y[i]]);
                    return E;
                },
                side = (e, x, y) => (e[2] - e[0]) * (y - e[1]) - (e[3] - e[1]) * (x - e[0]),
                E = near(A, box(B)),
                F = E.length ? near(B, box(A)) : [];
            return E.some(e => F.some(f => side(e, f[0], f[1]) * side(e, f[2], f[3]) < 0 && side(f, e[0], e[1]) * side(f, e[2], e[3]) < 0));
        }
        function ringWithin(A, B) {
            return exactInside(B, A.x[0], A.y[0]) && !ringsCrossed(A, B);
        }
        function ringsTouch(A, B) {
            return exactInside(B, A.x[0], A.y[0]) || exactInside(A, B.x[0], B.y[0]) || ringsCrossed(A, B);
        }
        // a hole of a pose as it is drawn: drawn in toward its middle by how far it is shut
        function morphHoleDrawn(h) {
            const d = exactKeyCopy(h);
            if (h.o < 1) {
                const g = exactCentre(h);
                exactCarry(d, (x, y) => [g.x + h.o * (x - g.x), g.y + h.o * (y - g.y)]);
            }
            return d;
        }
        // a pose's holes as a shape holds them, or null; all: the shut ones too, for a file that wants as many in every frame
        function morphHolesAt(run, P, all) {
            const H = (P && P.h || []).filter(h => all || h.o > HOLE_SEEN).map(morphHoleDrawn);
            return H.length ? H.map(d => ({ x: d.x, y: d.y, smooth: null, ctrl: hasCtrl(d.c) ? d.c : null })) : null;
        }
        // a pose as a key: its holes as drawn, open or shut
        function morphPoseKey(P) {
            if (P.h)
                P.h = P.h.map(h => h.o > HOLE_SEEN ? Object.assign(morphHoleDrawn(h), { o: 1 }) : Object.assign(h, { o: 0 }));
            return P;
        }
        function morphAffineOf(K, P) {
            const n = Math.min(K.x.length, P.x.length);
            let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0,
                ux = 0, uy = 0, u1 = 0, vx = 0, vy = 0, v1 = 0;
            for (let i = 0; i < n; i++) {
                const x = K.x[i], y = K.y[i], X = P.x[i], Y = P.y[i];
                sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y;
                ux += X * x; uy += X * y; u1 += X;
                vx += Y * x; vy += Y * y; v1 += Y;
            }
            // [sxx sxy sx; sxy syy sy; sx sy n] · [a c e] = [ux uy u1], and the same for [b d f]
            const M = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]],
                det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
            if (!(Math.abs(det) > 1e-18))
                return [1, 0, 0, 1, (u1 - sx) / Math.max(1, n), (v1 - sy) / Math.max(1, n)];
            const solve = r => {
                const col = (j, q) => M.map((row, i) => row.map((v, k) => k === j ? q[i] : v)),
                    d3 = A => A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
                return [d3(col(0, r)) / det, d3(col(1, r)) / det, d3(col(2, r)) / det];
            };
            const [a, c, e] = solve([ux, uy, u1]),
                [b, d, f] = solve([vx, vy, v1]);
            return [a, b, c, d, e, f];
        }
        // WHICH HOLE GOES TO WHICH. The outlines are already alike, corner for corner, so a place on one is a place
        // on the next, and a point inside one has its place inside the next: the point that stands to that outline
        // as it stood to its own (mean value coordinates, Floater 2003: a weight for every place on the outline, by
        // the angles it is seen under and how far it is). As the weights stay the same while the outline is on its way,
        // the point keeps its place in it all the way.
        function exactPlaceIn(P, Q, x, y) {
            const n = P.x.length,
                half = i => { // the tangent of half the angle that i and the next are seen under
                    const j = (i + 1) % n,
                        ax = P.x[i] - x, ay = P.y[i] - y,
                        bx = P.x[j] - x, by = P.y[j] - y,
                        d = Math.hypot(ax, ay) * Math.hypot(bx, by) + ax * bx + ay * by;
                    return d > 1e-12 * (ax * ax + ay * ay + bx * bx + by * by) ? (ax * by - ay * bx) / d : 0;
                };
            let sx = 0, sy = 0, sw = 0,
                last = half(n - 1);
            for (let i = 0; i < n; i++) {
                const t = half(i),
                    r = Math.hypot(P.x[i] - x, P.y[i] - y);
                if (r < 1e-9)
                    return { x: Q.x[i], y: Q.y[i] };
                const w = (last + t) / r;
                sx += w * Q.x[i];
                sy += w * Q.y[i];
                sw += w;
                last = t;
            }
            return Math.abs(sw) > 1e-12 ? { x: sx / sw, y: sy / sw } : { x: Q.x[0], y: Q.y[0] };
        }
        // is (x, y) inside the ring R
        function exactInside(R, x, y) {
            let on = false;
            for (let i = 0, j = R.x.length - 1; i < R.x.length; j = i++)
                if (R.y[i] > y !== R.y[j] > y && x < (R.x[j] - R.x[i]) * (y - R.y[i]) / (R.y[j] - R.y[i]) + R.x[i])
                    on = !on;
            return on;
        }
        // the holes H (a list a key) put on keys that are alike, corner for corner: as many on each
        function morphHolesPair(keys, H) {
            const K = keys.length;
            if (!H.some(h => h.length))
                return;
            const size = keys.map(Q => Math.sqrt(Math.abs(exactArea(Q))) || 1),
                area = H.map(h => h.map(q => Math.sqrt(Math.abs(exactArea(q))) || 1e-9)),
                mid = H.map(h => h.map(exactCentre)),
                walks = keys.map(K => exactWalk(K)),
                n = keys[0].x.length;
            // the same places on every outline, about 160 of them, an edge's share its longest length on any
            const share = Array.from({ length: n }, (_, j) => Math.max(...walks.map(W => (j + 1 < n ? W.corner[j + 1] : 1) - W.corner[j]))),
                out = walks.map(W => {
                    const X = [], Y = [];
                    for (let j = 0; j < n; j++) {
                        const m = Math.max(1, Math.round(160 * share[j])),
                            to = j + 1 < n ? W.corner[j + 1] : 1;
                        for (let q = 0; q < m; q++) {
                            const p = W.at(W.corner[j] + (to - W.corner[j]) * q / m);
                            X.push(p[0]);
                            Y.push(p[1]);
                        }
                    }
                    return { x: X, y: Y };
                });
            const place = (a, b, p) => exactPlaceIn(out[a], out[b], p.x, p.y),
                // how much of a hole is outside the outline on its way from key a to key b, at the worst: from about p,
                // `sp` its size, to about q, `sq`; ring its shape about its own middle
                astray = (a, b, p, q, ring, sp, sq) => {
                    let worst = 0;
                    for (const t of [0.15, 0.3, 0.5, 0.7, 0.85]) {
                        const R = { x: out[a].x.map((v, i) => v + t * (out[b].x[i] - v)), y: out[a].y.map((v, i) => v + t * (out[b].y[i] - v)) },
                            cx = p.x + t * (q.x - p.x), cy = p.y + t * (q.y - p.y), s = sp + t * (sq - sp);
                        let off = 0;
                        for (const [x, y] of ring)
                            off += exactInside(R, cx + s * x, cy + s * y) ? 0 : 1;
                        worst = Math.max(worst, off / ring.length);
                    }
                    return worst;
                },
                shape = (k, j) => { // 24 places round a hole, about its middle, at size 1
                    const W = exactWalk(H[k][j]);
                    return Array.from({ length: 24 }, (_, i) => {
                        const p = W.at(i / 24);
                        return [(p[0] - mid[k][j].x) / area[k][j], (p[1] - mid[k][j].y) / area[k][j]];
                    });
                },
                rings = H.map(h => h.map(exactDenseOf)),
                solid = (k, x, y) => exactInside(out[k], x, y) && !rings[k].some(R => exactInside(R, x, y)),
                // where a hole of key a, about p, shuts on key b: at its place there, or, where that would lie outside
                // the outline or in another hole, or take the hole across the outline, at the nearest place that does not
                shut = (a, b, p, ring, s) => {
                    const q = place(a, b, p),
                        O = out[b];
                    let least = (solid(b, q.x, q.y) ? 0 : 1) + astray(a, b, p, q, ring, s, 0),
                        best = q;
                    if (!least)
                        return q;
                    const x0 = Math.min(...O.x), x1 = Math.max(...O.x), y0 = Math.min(...O.y), y1 = Math.max(...O.y),
                        G = 24,
                        near = [];
                    for (let i = 0; i < G * G; i++) {
                        const x = x0 + (x1 - x0) * (i % G + 0.5) / G,
                            y = y0 + (y1 - y0) * (Math.floor(i / G) + 0.5) / G;
                        near.push({ x, y, d: 0.1 * Math.hypot(x - q.x, y - q.y) / size[b] });
                    }
                    for (const c of near.sort((u, v) => u.d - v.d)) {
                        if (c.d >= least)
                            break;
                        if (!solid(b, c.x, c.y))
                            continue;
                        const v = c.d + astray(a, b, p, c, ring, s, 0);
                        if (v < least) {
                            least = v;
                            best = c;
                        }
                    }
                    return best;
                };
            // a track is one hole through the keys: at each, which of its holes it is (-1: shut there) and where
            const tracks = H[0].map((_, j) => ({ j: [j], p: [mid[0][j]] }));
            for (let k = 1; k < K; k++) {
                const pairs = [];
                tracks.forEach((T, i) => {
                    const from = T.p[k - 1],
                        was = T.j[k - 1];
                    H[k].forEach((_, j) => {
                        const p = place(k - 1, k, from),
                            q = place(k, k - 1, mid[k][j]),
                            far = (((p.x - mid[k][j].x) ** 2 + (p.y - mid[k][j].y) ** 2) / size[k] ** 2 + ((q.x - from.x) ** 2 + (q.y - from.y) ** 2) / size[k - 1] ** 2) / 2,
                            grown = was < 0 ? 0 : Math.log(area[k][j] / size[k] * size[k - 1] / area[k - 1][was]);
                        const cost = far + 0.02 * grown * grown + (was < 0 ? 0.02 : 0);
                        pairs.push({ i, j, cost });
                    });
                });
                // the pairing that comes to least, holes with no partner counted at ALONE each: nearest first, then
                // two swapped as long as that helps
                const ALONE = 0.15,
                    mate = new Array(tracks.length).fill(-1),
                    of = new Array(H[k].length).fill(-1),
                    at = (i, j) => pairs[i * H[k].length + j].cost;
                for (const p of pairs.slice().sort((a, b) => a.cost - b.cost))
                    if (p.cost < 2 * ALONE && mate[p.i] < 0 && of[p.j] < 0) {
                        mate[p.i] = p.j;
                        of[p.j] = p.i;
                    }
                for (let again = true, g = 0; again && g < 50; g++) {
                    again = false;
                    for (let i = 0; i < mate.length; i++)
                        for (let l = 0; l < i; l++) {
                            const a = mate[i], b = mate[l],
                                cost = (i, j) => j < 0 ? 0 : at(i, j) - 2 * ALONE;
                            if (a !== b && cost(i, b) + cost(l, a) < cost(i, a) + cost(l, b) - 1e-9) {
                                mate[i] = b;
                                mate[l] = a;
                                again = true;
                            }
                        }
                }
                tracks.forEach((T, i) => {
                    const j = mate[i],
                        was = T.j[k - 1];
                    T.j[k] = j;
                    T.p[k] = j >= 0 ? mid[k][j] : was < 0 ? place(k - 1, k, T.p[k - 1]) : shut(k - 1, k, T.p[k - 1], shape(k - 1, was), area[k - 1][was]);
                });
                H[k].forEach((_, j) => {
                    if (mate.includes(j))
                        return;
                    const T = { j: [], p: [] };
                    T.j[k] = j;
                    T.p[k] = mid[k][j];
                    for (let q = k - 1; q >= 0; q--) {
                        T.j[q] = -1;
                        T.p[q] = q === k - 1 ? shut(k, q, T.p[k], shape(k, j), area[k][j]) : place(q + 1, q, T.p[q + 1]);
                    }
                    tracks.push(T);
                });
            }
            keys.forEach(Q => Q.h = []);
            for (const T of tracks) {
                const open = keys.map((_, k) => k).filter(k => T.j[k] >= 0),
                    rings = exactAlike(open.map(k => Object.assign(exactKeyCopy(H[k][T.j[k]]), { o: 1 })), true);
                keys.forEach((Q, k) => {
                    const i = open.indexOf(k);
                    if (i >= 0) {
                        Q.h.push(Object.assign(rings[i], { o: 1 }));
                        return;
                    }
                    // shut: the shape of the nearest key where it is open, as the outline is stretched between them, at its place
                    let near = 0,
                        d = Infinity;
                    open.forEach((q, i) => {
                        const e = Math.min(Math.abs(q - k), K > 2 ? K - Math.abs(q - k) : Infinity);
                        if (e < d) {
                            d = e;
                            near = i;
                        }
                    });
                    const ring = exactKeyCopy(rings[near]),
                        g = exactCentre(ring);
                    let [a, b, c, e] = morphAffineOf(out[open[near]], out[k]);
                    const det = a * e - b * c,
                        big = a * a + b * b + c * c + e * e;
                    if (!(det > 0 && big < 8 * det)) { // folded or drawn out thin: only its size
                        a = e = size[k] / size[open[near]];
                        b = c = 0;
                    }
                    exactCarry(ring, (x, y) => [T.p[k].x + a * (x - g.x) + c * (y - g.y), T.p[k].y + b * (x - g.x) + e * (y - g.y)]);
                    const m = exactCentre(ring); // a lean moves the middle a hair
                    exactMove(ring, T.p[k].x - m.x, T.p[k].y - m.y);
                    Q.h.push(Object.assign(ring, { o: 0 }));
                });
            }
        }
        function morphWriteExact(run, sp, P) {
            // the shape gets copies: run.pose is what was written, and an edit made in place on the shape
            // must not change it too (EDITING A KEY ON THE CANVAS measures the edit against it)
            makeLazy(sp, Float64Array.from(P.x), Float64Array.from(P.y), 0, null, {
                exact: true,
                open: !!run.open, // DRAWING A LINE ON: a line goes live as a line
                holes: morphHolesAt(run, P), // HOLES THAT MORPH
                round: hasRound(P.r) ? P.r : null,
                ctrl: hasCtrl(P.c) ? P.c.map(e => e ? e.slice() : null) : null
            });
            run.pose = P;
        }
        // a pose as 2n cubics in a fixed order, for the animated svg: at each corner its rounding
        // (an arc's cubic, or none, all four points at the corner), then the edge to the next. An open
        // line (DRAWING A LINE ON) has n − 1 edges and no rounding at its two ends: 2(n − 1) cubics.
        function morphExactCubics(P, open) {
            const n = P.x.length,
                ends = [];
            for (let k = 0; k < n; k++) {
                const g = P.r[k] > 0 && !(open && (k === 0 || k === n - 1)) && !P.c[k] && !P.c[(k - 1 + n) % n] ? cornerArc(P.x, P.y, k, false, P.r[k]) : null;
                if (g) {
                    const h = (4 / 3) * Math.tan((Math.PI - g.phi) / 4) * g.r,
                        ux = (g.t1x - P.x[k]) / g.t,
                        uy = (g.t1y - P.y[k]) / g.t,
                        vx = (g.t2x - P.x[k]) / g.t,
                        vy = (g.t2y - P.y[k]) / g.t;
                    ends.push({ a: { x: g.t1x, y: g.t1y }, c1: { x: g.t1x - ux * h, y: g.t1y - uy * h }, c2: { x: g.t2x - vx * h, y: g.t2y - vy * h }, b: { x: g.t2x, y: g.t2y } });
                } else {
                    const p = { x: P.x[k], y: P.y[k] };
                    ends.push({ a: p, c1: p, c2: p, b: p });
                }
            }
            const pts = [ends[0].b];
            for (let k = 0; k < (open ? n - 1 : n); k++) {
                const A = ends[k].b,
                    B = ends[(k + 1) % n].a,
                    e = P.c[k];
                if (e)
                    pts.push({ x: e[0], y: e[1] }, { x: e[2], y: e[3] }, B);
                else
                    pts.push({ x: A.x + (B.x - A.x) / 3, y: A.y + (B.y - A.y) / 3 }, { x: B.x - (B.x - A.x) / 3, y: B.y - (B.y - A.y) / 3 }, B);
                const F = ends[(k + 1) % n];
                pts.push(F.c1, F.c2, F.b);
            }
            return pts;
        }
        // an exact shape's outline (and its holes) as svg path data, through mp (world to the file's
        // units): lines, its curve edges' cubics, and each rounded corner's arc as its cubic
        function exactPathD(lz, mp, dp, first) {
            const q = Math.pow(10, dp),
                f = v => Math.round(v * q) / q,
                P = (x, y) => {
                    const p = mp({ x, y });
                    return f(p.x) + ' ' + f(p.y);
                };
            const ring = (X, Y, R, open, S, C) => {
                if (X.length < (open ? 2 : 3))
                    return '';
                const E = exactSegs(X, Y, R, open, S, C, first);
                let d = 'M' + P(E.start.x, E.start.y);
                for (const g of E.segs) {
                    if (g.type === 'L')
                        d += 'L' + P(g.x, g.y);
                    else if (g.type === 'C')
                        d += 'C' + P(g.c1x, g.c1y) + ' ' + P(g.c2x, g.c2y) + ' ' + P(g.x, g.y);
                    else {
                        const a = g.g,
                            h = (4 / 3) * Math.tan((Math.PI - a.phi) / 4) * a.r,
                            ux = (a.t1x - g.px) / a.t,
                            uy = (a.t1y - g.py) / a.t,
                            vx = (a.t2x - g.px) / a.t,
                            vy = (a.t2y - g.py) / a.t;
                        d += 'L' + P(a.t1x, a.t1y) + 'C' + P(a.t1x - ux * h, a.t1y - uy * h) + ' ' + P(a.t2x - vx * h, a.t2y - vy * h) + ' ' + P(a.t2x, a.t2y);
                    }
                }
                return d + (open ? '' : 'Z');
            };
            let d = ring(lz.x, lz.y, lzRoundBaked(lz), lz.open, lz.smooth, lzCtrlBaked(lz));
            for (const hl of (lzHolesBaked(lz) || []))
                d += ring(hl.x, hl.y, null, false, hl.smooth, hl.ctrl);
            return d;
        }
        // HOLES THAT MORPH, in the animated svg: the outline's cubics and then each hole's, shut ones too, so every
        // frame has as many (what SMIL needs to blend frame to frame); each ring a subpath of its own, `rings` its
        // count of points, under the even-odd rule. (Until 25 Dec 2026 a hole was joined to the outline by a line out
        // and back, which showed wherever the shape had an outline of its own.)
        function morphHoledCubics(run, P) {
            const pts = morphExactCubics(P, run.open);
            for (const h of morphHolesAt(run, P, true) || [])
                pts.push(...morphExactCubics({ x: h.x, y: h.y, r: new Float64Array(h.x.length), c: h.ctrl || new Array(h.x.length).fill(null) }));
            return pts;
        }
        function morphCubicRings(run) {
            const H = run.exact && run.keys[0].h;
            return H && H.length ? [run.keys[0], ...H].map(K => 6 * K.x.length + 1) : null;
        }
        function cubicsToPathD(pts, dp, open, rings) {
            const q = Math.pow(10, dp),
                f = v => Math.round(v * q) / q;
            let d = '',
                at = 0;
            for (const n of rings || [pts.length]) {
                d += 'M' + f(pts[at].x) + ' ' + f(pts[at].y);
                for (let i = at + 1; i + 2 < at + n; i += 3)
                    d += 'C' + f(pts[i].x) + ' ' + f(pts[i].y) + ' ' + f(pts[i + 1].x) + ' ' + f(pts[i + 1].y) + ' ' + f(pts[i + 2].x) + ' ' + f(pts[i + 2].y);
                d += open ? '' : 'Z';
                at += n;
            }
            return d;
        }
        // a run's drawn outline at time u, as points (an exact pose's, or the leaves' curve)
        function morphHoleRingsAt(run, P, first) { // a pose's holes, as points
            return (morphHolesAt(run, P) || []).map(h => exactDense(h.x, h.y, null, false, null, h.ctrl, first));
        }
        function morphOutlineAt(run, u, first) { // (first: from its first corner, where a dashed line's dashes start)
            if (run.exact && run.open) { // a line, not a ring
                const K = morphPoseExact(run, u);
                return exactDense(K.x, K.y, hasRound(K.r) ? K.r : null, true, null, hasCtrl(K.c) ? K.c : null);
            }
            if (run.exact) {
                const P = morphPoseExact(run, u);
                return Object.assign(exactDenseOf(P, first), { holes: morphHoleRingsAt(run, P, first) });
            }
            const sp = morphTargetOf(run);
            if (!sp)
                return null;
            const B = morphTrailBuf(sp.leafX.length);
            morphPoseInto(run, u, B.x, B.y);
            if (isPow2(B.x.length) && B.x.length > 256) // the same 256 places, by one transform
                return { x: reconstructFFT(B.x, 256), y: reconstructFFT(B.y, 256) };
            return new tvf.Shape(B.x, B.y).sample(256);
        }

        // DRAWING A LINE ON: a live shape whose clip is shown 'draw', part way through its window. Its outline
        // (the pose's own, a line's open, a ring's closed) is stroked from its start for share f of its
        // length, in its own line, or in its fill's colour when it has none; its fill comes in over the
        // window's last part, and an outline it does not have of its own goes out as the fill comes in,
        // so the end of the window is the shape exactly as it is drawn whole. An arrow's heads come with
        // the last of its line.
        function drawShapeDrawingOn(sp, run, f, fd, w, h, ctx) {
            let O = morphOutlineAt(run, morphLive.t, !!(run.pens ? run.pens[0].d : lineStyleOf(sp).dash)),
                from = 0;
            if (!O || O.x.length < 2)
                return;
            const ends = run.open ? lineStyleOf(sp).arrows : 0,
                px = pagePx(w, h);
            if (ends > 0 && ends < 4 && lineWidthOf(sp, px) > 0) { // A LINE ENDS UNDER ITS HEAD, before the head is there too
                const H = lineUnderHeads(linePieces(O.x, O.y), ends, headsUnder(lineWidthOf(sp, px), lineStyleOf(sp), 1 / px));
                O = piecesRecord(H);
                from = H.from * px;
            }
            const open = !!run.open,
                ring = R => { // on screen, and shut unless it is a line
                    const P = Array.from(R.x, (x, i) => worldToPx(x, R.y[i], w, h));
                    if (!open)
                        P.push(P[0]);
                    return P;
                },
                rings0 = [O, ...(O.holes || [])], // HOLES THAT MORPH: the outline, then each hole
                rings = rings0.map(ring);
            let L = 0;
            for (const P of rings)
                for (let i = 1; i < P.length; i++)
                    L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
            const fillCol = state.showFills && !open && sp.fill && sp.fill.color ? sp.fill.color : null,
                fillA = sp.fill && sp.fill.opacity != null ? sp.fill.opacity : 1,
                ff = morphDrawFill(f),
                own = lineWidthOf(sp, pagePx(w, h)),
                hasLine = (run.pens ? run.pens.some(p => p.w > 0) : own > 0) && (!!sp.stroke || !fillCol),
                lw = hasLine ? own : Math.max(1.5, state.lineWidth || 2),
                col = (hasLine && sp.stroke) || fillCol || sp.stroke || 'rgba(212,160,82,1)',
                so = sp.strokeOpacity != null ? sp.strokeOpacity : 1;
            ctx.save();
            if (fillCol && ff > 0) {
                ctx.beginPath();
                for (const P of rings) {
                    P.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
                    ctx.closePath();
                }
                ctx.globalAlpha = fd * fillA * ff;
                ctx.fillStyle = fillCol;
                if (sp.fill.grad)
                    gradPour(ctx, sp.fill.grad, gradAfter(pagePxMap(w, h), sp.fill.grad.m));
                else
                    ctx.fill('evenodd');
            }
            const a = fd * so * (hasLine ? 1 : 1 - ff);
            if (a > 0 && L > 0 && lw > 0) {
                ctx.globalAlpha = a;
                ctx.strokeStyle = !(hasLine && sp.lineGrad) ? col : gradStroke(ctx, sp.lineGrad, pagePxMap(w, h), lineCovers(morphBoxOf(rings0), lw / pagePx(w, h)));
                ctx.lineWidth = lw;
                linePen(ctx, hasLine ? sp : null, lw, from);
                ctx.beginPath();
                for (const P of rings) { // each from its own start, as the svg's dash does it
                    ctx.moveTo(P[0].x, P[0].y);
                    let left = f * L;
                    for (let i = 1; i < P.length && left > 0; i++) {
                        const d = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
                        if (d <= left) {
                            ctx.lineTo(P[i].x, P[i].y);
                            left -= d;
                        } else {
                            const u = left / d;
                            ctx.lineTo(P[i - 1].x + u * (P[i].x - P[i - 1].x), P[i - 1].y + u * (P[i].y - P[i - 1].y));
                            left = 0;
                        }
                    }
                }
                ctx.stroke();
            }
            ctx.restore();
        }

        // ── MOTION ALONG A PATH (25 Oct 2026, Tom: "1,3") ───────────────────────────────
        // A line or a curve in the drawing becomes a path, and every live shape rides it on the
        // shared clock: the pose's centre (its leaves' mean, which is the curve's own centroid) is
        // put on the path, and with `turn` on the pose turns with the path's direction, as drawn at
        // the path's start. The path is sampled evenly by length, so the ride is at an even speed.
        // A closed path goes round once a loop; an open one goes from its start to its end and jumps
        // back, or with `there & back` goes out and comes back, slowing at the ends, so its loop is
        // seamless too. Several live shapes share one path, spread evenly along it, a procession.
        //
        // The path shape leaves the drawing while it is a path (it is the motion's, not the
        // picture's, so a recording does not show it) and is drawn as a dashed guide; taking the
        // path off, or exit, puts it back where it was.
        const MORPH_PATH_M = 512;
        // a shape's outline as a polyline in the world, and whether it closes
        function morphPathFrom(sp) {
            if (!sp)
                return null;
            if (sp._lazy) {
                const P = lzOutlinePts(sp._lazy),
                    open = !!sp._lazy.open;
                if (!P || P.x.length < (open ? 2 : 3))
                    return null;
                return { x: Float64Array.from(P.x), y: Float64Array.from(P.y), closed: !open };
            }
            if (!sp.leafX || sp.leafX.length < 3)
                return null;
            const g = new tvf.Shape(Float64Array.from(sp.leafX), Float64Array.from(sp.leafY)).sample(MORPH_PATH_M);
            return { x: Float64Array.from(g.x), y: Float64Array.from(g.y), closed: true };
        }
        // the polyline sampled at M + 1 evenly spaced lengths (the last is the first, closed), each
        // with the direction there, taken over a few samples so a polygon's corner turns over a
        // short stretch rather than in one frame
        function morphPathBuild(px, py, closed) {
            const n = px.length,
                xs = Array.from(px),
                ys = Array.from(py);
            if (closed) {
                xs.push(xs[0]);
                ys.push(ys[0]);
            }
            const L = [0];
            for (let i = 1; i < xs.length; i++)
                L.push(L[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
            const total = L[L.length - 1];
            if (!(total > 0) || n < 2)
                return null;
            const M = MORPH_PATH_M,
                x = new Float64Array(M + 1),
                y = new Float64Array(M + 1),
                ang = new Float64Array(M + 1);
            let j = 0;
            for (let i = 0; i <= M; i++) {
                const s = total * i / M;
                while (j < L.length - 2 && L[j + 1] < s)
                    j++;
                const seg = L[j + 1] - L[j],
                    u = seg > 0 ? (s - L[j]) / seg : 0;
                x[i] = xs[j] + u * (xs[j + 1] - xs[j]);
                y[i] = ys[j] + u * (ys[j + 1] - ys[j]);
            }
            const W = 3;
            for (let i = 0; i <= M; i++) {
                let a = i - W,
                    b = i + W;
                if (closed) {
                    a = ((a % M) + M) % M;
                    b = b % M;
                } else {
                    a = Math.max(0, a);
                    b = Math.min(M, b);
                }
                ang[i] = Math.atan2(y[b] - y[a], x[b] - x[a]);
            }
            if (closed)
                ang[M] = ang[0];
            return { x, y, ang, closed, len: total, src: { x: Float64Array.from(px), y: Float64Array.from(py) } };
        }
        // where along the path (0 to 1) the clock puts it, for the run at `phase` along a procession
        function morphPathS(P, t, phase) {
            if (P.mode === 'back') {
                const u = ((t + phase) % 1 + 1) % 1;
                return (1 - Math.cos(TAU * u)) / 2;
            }
            return ((t + phase) % 1 + 1) % 1;
        }
        function morphPathAt(P, s) {
            const M = P.x.length - 1,
                f = Math.max(0, Math.min(M, s * M)),
                i = Math.min(M - 1, Math.floor(f)),
                u = f - i;
            let da = P.ang[i + 1] - P.ang[i];
            da -= TAU * Math.round(da / TAU);
            return {
                x: P.x[i] + u * (P.x[i + 1] - P.x[i]),
                y: P.y[i] + u * (P.y[i + 1] - P.y[i]),
                a: P.ang[i] + u * da
            };
        }
        // which way the pose faces is the path's direction there, less the direction at the start,
        // so a shape that starts on the path looks as drawn. There and back it comes back facing the
        // same way, backing along the path: a half turn at the far end would happen in one frame.
        // ── EACH MORPH ITS OWN TIME, PATH, COLOUR, TRAIL (25 Oct 2026, Tom: "can you do some top quality
        // animation examples, to really push the framework?") ────────────────────────────────────────
        // One clock drives every live morph, which keeps them in register, and that stays. What a morph
        // may now have of its own, on that clock:
        //   rate, phase   its keys and its effect run `rate` times round a loop (a whole number, so the
        //                 loop closes), `phase` of a loop ahead: a field of shapes rippling, a flock whose
        //                 wings never beat together;
        //   spin          whole or fractional turns a loop about its own centre: gears in the ratio of
        //                 their teeth, a windmill (a fraction closes the loop only where the shape's own
        //                 symmetry does);
        //   path, laps, at   a path of its own, ridden `laps` times a loop from `at` along it: planets
        //                 lapping at their own speeds; without one it rides the shared path, spread;
        //   cols          the keys' fills, blended with the keys by the same weights, in linear light;
        //   trail, fx     its own trail and effect, where the bar's would not suit every morph.
        // The scene link sets them (THE SCENE LINK); the autosave keeps them (morphSaveOwn); the bar's
        // controls still act on every morph at once.
        // A morph rides its own path if it has one (EACH MORPH ITS OWN PATH), else the shared one.
        // On its own path it starts at `at` (0 to 1 along it) and goes round `laps` times a loop; on
        // the shared path the morphs riding it are spread evenly along it, unless one says where.
        function morphPathOf(run) {
            return (run && run.path) || (run && run.piece ? null : morphLive.path); // a piece of a drawing goes where its lead does
        }
        function morphPathPlace(run, t) {
            const P = morphPathOf(run);
            let start = run.at;
            if (start == null) {
                const riders = run.path ? [run] : morphRuns.filter(r => !r.path && !r.piece),
                    k = Math.max(0, riders.indexOf(run));
                start = riders.length > 1 ? k / riders.length : 0;
            }
            const s = morphPathS(P, t * (run.laps || 1), start),
                q = morphPathAt(P, s);
            return { x: q.x, y: q.y, turn: P.turn ? q.a - P.ang[0] : 0 };
        }
        // where the pose's centre goes and which way it faces at t: on its path (if any) and turned
        // by its spin, `spin` whole turns a loop about its own centre (EACH MORPH ITS OWN TIME)
        function morphPlace(run, t, ctr) {
            if (run.clip)
                t = morphClipP(run, t); // A MORPH THAT PLAYS ONCE: its ride and spin over its window alone
            const q = morphPathOf(run) ? morphPathPlace(run, t) : { x: ctr.x, y: ctr.y, turn: 0 };
            if (run.spin)
                q.turn += TAU * run.spin * t;
            return q;
        }
        // ── PHYSICAL MOTIONS (27 Oct 2026, Tom: "some animations are rather simple, just morphing between two shapes.
        // or more physical, such as a bouncing ball", then "this application is better suited to 1 and 2") ──────────
        // A morph's keys say what it looks like; run.motion says how it moves, computed rather than keyed, so a ball
        // falls the way a ball falls without anyone (or any model) having to invent the timing:
        //   bounce  one hop a cycle along gravity's parabola, `amount` its height in the shape's own heights, squashed
        //           flat where it meets the ground and stretched along the way it is going (`squash`);
        //   fall    dropped from `amount` heights up, bouncing lower each time by `bounce` (the share of speed it keeps)
        //           until it rests, the time of each bounce gravity's own; one fall a cycle (with a clip, once);
        //   swing   a pendulum, `amount` degrees either side, hung from its top (or `pivot`);
        //   spring  a damped boing at the start of each cycle along `along` (y, x, scale or turn), `amount` its size;
        // and (27 Oct 2026, Tom: "1,2", after "roll, throw, sway, pop"):
        //   roll    turning as it goes so it never skids: along its own path if it rides one (the turn the path's
        //           length over its radius), else `amount` of its widths across and back each cycle;
        //   throw   a projectile from where it is drawn to `to` ([right, up], in its own heights), its arc's top
        //           `amount` heights above the higher end; one throw a cycle (with a clip, once);
        //   sway    bending from its base, the top moving most, `amount` degrees, as a tree or grass in wind;
        //   pop     growing from nothing to its size with an overshoot and a settle, `amount` how lively (with a
        //           clip, it pops in when its window opens).
        // It acts on the pose after its path and spin, in the page's own up and across (gravity is down the page),
        // measured from where the pose is placed and from the shape's own size (its first key), and before a parent
        // carries it. The ground is where the shape was drawn: a ball drawn on the floor bounces off it.
        const MORPH_MOTIONS = ['bounce', 'fall', 'swing', 'spring', 'roll', 'throw', 'sway', 'pop', 'drift', 'slide', 'chain'],
            MORPH_MOTION_PIVOTS = ['top', 'bottom', 'left', 'right', 'centre'],
            MORPH_MOTION_ALONG = ['y', 'x', 'scale', 'turn'];
        // a motion as a record holds it: its kind and its numbers, each within reach, or null
        function morphMotionOk(m, inChain) {
            if (!m || !MORPH_MOTIONS.includes(m.kind) || (inChain && m.kind === 'chain'))
                return null;
            const num = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d;
            const o = { kind: m.kind };
            if (m.kind === 'chain') { // MOTIONS IN A ROW: up to eight steps, each its share of the cycle
                const steps = (Array.isArray(m.steps) ? m.steps : []).slice(0, 8).map(q => morphMotionOk(q, true)).filter(Boolean);
                if (!steps.length)
                    return null;
                o.steps = steps;
                return o;
            }
            if (inChain)
                o.share = num(m.share, 0.01, 100, 1);
            if (m.kind === 'bounce') {
                o.amount = num(m.amount, 0, 20, 1.5);
                o.squash = num(m.squash, 0, 0.6, 0.25);
                if (Number.isFinite(+m.ground) && +m.ground) // CONTACT: the floor below (or above) where it is drawn
                    o.ground = num(m.ground, -100, 100, 0);
            } else if (m.kind === 'fall') {
                o.amount = num(m.amount, 0, 40, 3);
                o.bounce = num(m.bounce, 0, 0.9, 0.5);
                o.squash = num(m.squash, 0, 0.6, 0.2);
                if (Number.isFinite(+m.ground) && +m.ground)
                    o.ground = num(m.ground, -100, 100, 0);
            } else if (m.kind === 'swing') {
                o.amount = num(m.amount, 0, 180, 30);
                o.pivot = MORPH_MOTION_PIVOTS.includes(m.pivot) ? m.pivot : 'top';
            } else if (m.kind === 'spring') {
                o.amount = num(m.amount, -2, 2, 0.3);
                o.along = MORPH_MOTION_ALONG.includes(m.along) ? m.along : 'y';
                o.bounces = num(m.bounces, 1, 12, 4);
            } else if (m.kind === 'roll') {
                o.amount = num(m.amount, -40, 40, 4);
            } else if (m.kind === 'throw') {
                o.amount = num(m.amount, 0, 40, 2);
                const to = Array.isArray(m.to) ? m.to : [];
                o.to = [num(to[0], -100, 100, 6), num(to[1], -100, 100, 0)];
            } else if (m.kind === 'sway') {
                o.amount = num(m.amount, 0, 60, 8);
            } else if (m.kind === 'drift') {
                const to = Array.isArray(m.to) ? m.to : [];
                o.to = [num(to[0], -200, 200, 0), num(to[1], -200, 200, -8)];
                o.amount = num(m.amount, 0, 20, 0.5);
            } else if (m.kind === 'slide') {
                // A PLACE WITHOUT A POSE (19 Nov 2026, Tom: "1 3 5 6", the first: "Move without a pose for every place").
                // A shape stood somewhere else by being another shape: ten bars that may each stand in ten places were
                // a hundred shapes, and a scene past 150 opens as leaves at twenty times the size (docs/tvf-notes.md,
                // notes 4 and 14). A slide is the place alone, said as stops: [u, right, up] or [u, right, up, 'linear'],
                // u from 0 to 1 through the cycle (the clip's window), right and up from where the shape is drawn, in
                // its own size (the larger of its width and its height, so a flat line has a size too). Between two
                // stops it goes straight, easing in and out unless the later stop says linear; two stops at one place
                // are a wait; before the first and after the last it stays. One shape, as many places as it likes.
                const stops = (Array.isArray(m.stops) ? m.stops : []).slice(0, 256).map(q => Array.isArray(q) ? [num(q[0], 0, 1, NaN), num(q[1], -1000, 1000, 0), num(q[2], -1000, 1000, 0), q[3] === 'linear' ? 'linear' : ''] : null)
                    .filter(q => q && Number.isFinite(q[0])).sort((a, b) => a[0] - b[0]);
                if (!stops.length)
                    return null;
                o.stops = stops.map(q => q[3] ? q : q.slice(0, 3));
            } else { // pop
                o.amount = num(m.amount, 0, 1, 0.5);
            }
            return o;
        }
        // the shape's own half-width and half-height, from its first key (kept: the keys change only by editing)
        function morphMotionSize(run) {
            const shut = morphShuts(run),
                K = run.keys[shut ? shut.indexOf(false) : 0]; // (not of a point)
            if (run._msize && run._msizeOf === K)
                return run._msize;
            const D = run.exact ? exactDenseOf(K) : { x: K.x, y: K.y };
            let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
            for (let i = 0; i < D.x.length; i++) {
                x0 = Math.min(x0, D.x[i]);
                x1 = Math.max(x1, D.x[i]);
                y0 = Math.min(y0, D.y[i]);
                y1 = Math.max(y1, D.y[i]);
            }
            run._msizeOf = K;
            return (run._msize = { w: Math.max(1e-9, (x1 - x0) / 2), h: Math.max(1e-9, (y1 - y0) / 2), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
        }
        // ── CONTACT WITH OTHER SHAPES (27 Oct 2026, Tom: "2,4,5") ──────────────────────────────────────
        // A motion measures from where its shape is drawn: a bounce off the floor it stands on, a throw to
        // a point so many of its heights away. To land on a table, stop on a shelf or roll up to a wall,
        // the motion can be set from another shape instead: `onto` (the scene link's and the AI's shape
        // number, or the strip's "onto" with one other shape selected) is worked into the motion's own
        // numbers once, when it is set, from the two shapes' boxes:
        //   fall     its floor (`ground`, in its heights below where it is drawn) the other's top, dropped
        //            from where it is drawn;
        //   bounce   its floor the other's top, so it hops on it;
        //   throw    landing on the other's top, at its middle;
        //   roll     up to the other's near side and back.
        // In a chain a step's `onto` is worked out from where the steps before it leave the shape. The
        // numbers are what the motion holds (the handles and the strip see them); the run keeps the shapes too,
        // and works the numbers out again when one moves (CONTACT THAT FOLLOWS, below).
        function morphShapeBox(sp) {
            const lz = sp && sp._lazy;
            let X, Y;
            if (lz) {
                if (lz.exact && (hasRound(lz.round) || lz.smooth || lz.ctrl)) {
                    const D = exactDense(lz.x, lz.y, lzRoundBaked(lz), lz.open, lz.smooth, lzCtrlBaked(lz));
                    X = D.x;
                    Y = D.y;
                } else {
                    X = lz.x;
                    Y = lz.y;
                }
            } else if (sp && sp.leafX && sp.leafX.length) {
                X = sp.leafX;
                Y = sp.leafY;
            } else
                return null;
            let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
            for (let i = 0; i < X.length; i++) {
                x0 = Math.min(x0, X[i]);
                x1 = Math.max(x1, X[i]);
                y0 = Math.min(y0, Y[i]);
                y1 = Math.max(y1, Y[i]);
            }
            return isFinite(x0) ? { x0, x1, y0, y1, cx: (x0 + x1) / 2 } : null;
        }
        // EMITTERS: a copy of a shape under the map t ([a, b, c, d, e, f]: x' = ax + cy + e, y' = bx + dy + f),
        // not yet in the drawing. The AI's animCopy, written again here where the scene link can reach it:
        // a held exact shape stays exact, anything else is copied leaf by leaf.
        function spCopyXform(sp, t) {
            const lz = sp._lazy || (sp.ring ? wholeRecord(sp, 2e-4) : null); // (one with holes made leaves, as one shape again)
            if (!lz) {
                const at = cloneSubpathsWith([state.subpaths.indexOf(sp)], (x, y) => [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]]);
                const made = at.length ? state.subpaths.splice(at[0], 1)[0] : null;
                if (made)
                    lineStyleScale(made, Math.sqrt(Math.abs(t[0] * t[3] - t[1] * t[2])));
                return made;
            }
            const c = {
                refLength: 0,
                source: sp.source,
                dirty: false,
                fill: fillCopy(sp.fill),
                eff: sp.eff || null, // EFFECTS
                stroke: sp.stroke || null,
                lineGrad: lineGradOf(sp),
                strokeOpacity: sp.strokeOpacity != null ? sp.strokeOpacity : null,
                lineStyle: sp.lineStyle || null,
                lineWidth: sp.lineWidth != null ? sp.lineWidth : null,
                gname: sp.gname || null,
            };
            makeLazy(c, Float64Array.from(lz.rx), Float64Array.from(lz.ry), lz.scale, lz.m ? lz.m.slice() : null, {
                exact: lz.exact,
                open: lz.open,
                round: lz.round,
                smooth: lz.smooth,
                ctrl: lz.ctrl,
                holes: lz.holes
            });
            lazyXform(c, t);
            return c;
        }
        // ── EMITTERS (27 Oct 2026, Tom: "2,4,5") ─────────────────────────────────────────────────────────
        // Confetti, rain, snow, bubbles: one shape and a motion, many times over, each a little different.
        // A scene link's (or the AI's) entry may carry `emit: {count, spread: [across, up], vary, seed}`:
        // the entry is made as it is, and count − 1 copies of its keys are added to the drawing, scattered
        // over a box `spread` of the shape's own heights round where it is drawn, each sized and turned a
        // little (by `vary`, 0 to 1), with its own phase and its motion's numbers varied as much. They are
        // ordinary morphs from then on, written back out one by one; `seed` makes the same scatter every
        // time. A `drift` (carried `to` once a cycle, wobbling, growing in and shrinking out at the ends) is
        // the motion most of these want.
        // a seeded random (mulberry32), the same numbers for the same seed
        function morphRand(seed) {
            let x = (Number.isFinite(+seed) ? +seed : 1) >>> 0 || 1;
            return () => {
                x = (x + 0x6D2B79F5) >>> 0;
                let z = x;
                z = Math.imul(z ^ (z >>> 15), z | 1);
                z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
                return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
            };
        }
        // a motion as a copy has it: its numbers varied by up to `vary` either way, and its carried distances
        // (in its own heights) multiplied by f, the first's height over the copy's
        function morphVaryMotion(m, vary, rnd, f) {
            if (!m || typeof m !== 'object')
                return m;
            const q = Object.assign({}, m);
            if (Number.isFinite(+q.amount))
                q.amount = +q.amount * (1 + vary * (rnd() - 0.5));
            if (Array.isArray(q.to))
                q.to = q.to.map(v => Number.isFinite(+v) ? +v * (1 + vary * (rnd() - 0.5) * 0.5) * f : v);
            if (Array.isArray(q.steps))
                q.steps = q.steps.map(x => morphVaryMotion(x, vary, rnd, f));
            return q;
        }
        // the map for copy c of a shape centred (cx, cy) H tall: moved within spread [across, up] (in page units),
        // sized and turned a little
        function morphEmitMap(rnd, vary, cx, cy, ax, ay, ox, oy) {
            const ddx = (rnd() - 0.5) * ax,
                ddy = (rnd() - 0.5) * ay,
                k = 1 + vary * (rnd() - 0.5) * 0.6,
                a = vary * (rnd() - 0.5) * Math.PI / 3,
                co = k * Math.cos(a),
                si = k * Math.sin(a);
            return { k, t: [co, si, -si, co, ox + ddx - (co * cx - si * cy), oy + ddy - (si * cx + co * cy)] };
        }
        function morphEmitExpand(entries, S) {
            const out = entries.slice(),
                clampN = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d;
            for (let ei = 0; ei < entries.length; ei++) {
                const o = entries[ei];
                if (!o || typeof o !== 'object' || Array.isArray(o) || !o.emit)
                    continue;
                const E = o.emit,
                    n = Math.round(clampN(E.count, 1, 200, 12)),
                    spread = Array.isArray(E.spread) ? E.spread : [6, 0],
                    vary = clampN(E.vary, 0, 1, 0.5),
                    keys = (Array.isArray(o.keys) ? o.keys : [o.keys]).filter(i => Array.isArray(i) || S[i]), // (a list: a drawing of several pieces)
                    uniq = [...new Set(keys.flat())].filter(i => S[i]);
                out[ei] = Object.assign({}, o, { emit: undefined });
                const boxOf = is => is.map(i => morphShapeBox(S[i])).filter(Boolean).reduce((a, b) => a ? { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), cx: (Math.min(a.x0, b.x0) + Math.max(a.x1, b.x1)) / 2 } : b, null),
                    first = [].concat(uniq.length ? keys[0] : []).filter(i => S[i]),
                    B0 = first.length ? boxOf(first) : null;
                if (!B0)
                    continue;
                const H = Math.max(1e-9, B0.y1 - B0.y0),
                    cx = B0.cx,
                    cy = (B0.y0 + B0.y1) / 2;
                const rnd = morphRand(E.seed);
                for (let c = 1; c < n; c++) {
                    const { t } = morphEmitMap(rnd, vary, cx, cy, clampN(spread[0], 0, 400, 6) * H, clampN(spread[1], 0, 400, 0) * H, cx, cy),
                        map = new Map();
                    for (const i of uniq) {
                        const cp = spCopyXform(S[i], t);
                        if (!cp)
                            continue;
                        state.subpaths.splice(state.subpaths.indexOf(S[i]) + 1, 0, cp);
                        S.push(cp);
                        map.set(i, S.length - 1);
                    }
                    if (map.size !== uniq.length)
                        continue;
                    // a motion's distances are in its own heights, and a copy turned or sized is a different
                    // height: carried distances are put back in the first's, so every flake falls as far
                    const Bc = boxOf(first.map(i => map.get(i))),
                        f = Bc ? H / Math.max(1e-9, Bc.y1 - Bc.y0) : 1;
                    out.push(Object.assign({}, o, {
                        emit: undefined,
                        keys: keys.map(i => Array.isArray(i) ? i.filter(j => map.has(j)).map(j => map.get(j)) : map.get(i)),
                        phase: rnd(),
                        motion: morphVaryMotion(o.motion, vary, rnd, f)
                    }));
                }
            }
            return out;
        }
        // COPIES FROM THE STRIP (27 Oct 2026, Tom: "1,2,3,4"): the same emitter for morphs already live. Each
        // selected morph is made count times over, the copies scattered across most of the view's width and a
        // little of its height round the shape's level, each sized and turned a little, with its own phase and its
        // motion varied; its path, timing, clip, trail, parent and facing kept, and a contact still on its targets.
        // The copies are ordinary morphs (their own shapes beside the first in the drawing), and the whole scatter
        // is one undo step.
        function morphEmitRuns(runs, count, seed, viewBox) {
            const rnd = morphRand(seed),
                vary = 0.5,
                made = [];
            for (const run of runs) {
                if (morphRuns.indexOf(run) < 0 || state.subpaths.indexOf(run.sp) < 0 || (run.piece && runs.includes(run.parent)))
                    continue;
                // DRAWINGS OF SEVERAL PIECES: a drawing is copied whole, its pieces in the order they are drawn
                const at = r => state.subpaths.indexOf(r.sp),
                    pieces = run.piece ? [run] : morphPiecesOf(run).filter(r => at(r) >= 0).sort((a, b) => at(a) - at(b));
                const Z = morphMotionSize(run),
                    H = 2 * Z.h,
                    ax = viewBox ? 0.9 * (viewBox.x1 - viewBox.x0) : 12 * H,
                    ay = viewBox ? 0.25 * (viewBox.y1 - viewBox.y0) : 2 * H,
                    ox = viewBox ? (viewBox.x0 + viewBox.x1) / 2 : Z.cx,
                    ownOf = r => {
                        const own = morphSaveOwn(r, false, null);
                        if (own.path)
                            own.path = Object.assign({}, own.path, { member: null }); // the line ridden stays the first's to give back
                        return own;
                    },
                    owns = pieces.map(ownOf);
                for (let c = 1; c < count; c++) {
                    const { t, k } = morphEmitMap(rnd, vary, Z.cx, Z.cy, ax, ay, ox, Z.cy),
                        P = (x, y) => [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]],
                        cps = pieces.map(r => spCopyXform(r.sp, t));
                    if (cps.some(cp => !cp))
                        continue;
                    state.subpaths.splice(at(pieces[pieces.length - 1]) + 1, 0, ...cps);
                    const copies = pieces.map((r, i) => {
                        const keys = r.keys.map(K => {
                            if (r.exact)
                                return exactCarry(exactKeyCopy(K), P, k);
                            const X = new Float64Array(K.x.length),
                                Y = new Float64Array(K.x.length);
                            for (let i = 0; i < X.length; i++)
                                [X[i], Y[i]] = P(K.x[i], K.y[i]);
                            return { x: X, y: Y };
                        });
                        return {
                            keys,
                            exact: !!r.exact,
                            curved: r.exact ? morphExactCurved(keys) : undefined,
                            sp: cps[i],
                            inPlace: r.inPlace,
                            lag: r.lag || 0,
                            spec: null,
                            freq: null,
                            fx: r.fx ? Object.assign({}, r.fx) : null,
                            members: [],
                        };
                    });
                    const nr = copies[pieces.indexOf(run)],
                        Bc = morphShapeBox(nr.sp),
                        f = Bc ? H / Math.max(1e-9, Bc.y1 - Bc.y0) : 1;
                    morphRestoreOwn(nr, Object.assign({}, owns[pieces.indexOf(run)], { phase: rnd(), motion: morphVaryMotion(run.motion, vary, rnd, f), onto: null }));
                    if (run.ontoLink) // a contact stays on its targets, each copy landing on them from where it is
                        morphOntoLink(nr, morphVaryMotion(run.ontoLink.raw, vary, rnd, f), run.ontoLink.targets);
                    if (run.parent)
                        morphSetParent(nr, run.parent, run.parentAt);
                    if (run.look) {
                        nr.look = run.look;
                        nr.lookRef = run.lookRef;
                    }
                    copies.forEach((q, i) => {
                        if (q !== nr) {
                            morphRestoreOwn(q, Object.assign({}, owns[i], { phase: (nr.phase + (pieces[i].phase || 0) - (run.phase || 0) + 1) % 1, onto: null }));
                            q.parent = nr;
                        }
                        if (pieces[i].grads) // each copy's lies where the copy does
                            q.grads = pieces[i].grads.map(F => fillCopy(F, t));
                        if (pieces[i].effs) // EFFECTS THAT MORPH, too
                            q.effs = pieces[i].effs.map(e => effCopy(e, t));
                        if (pieces[i].pens) { // and its line, as wide as the copy is large
                            const by = morphPenPage(pieces[i].sp) ? k : 1;
                            q.pens = pieces[i].pens.map(p => Object.assign({}, p, { w: p.w * by, o: (p.o || 0) * by, d: p.d && p.d.map(v => v * by), grad: p.grad ? gradMoved(p.grad, t) : null }));
                        }
                    });
                    morphRuns.push(...copies);
                    made.push(...copies);
                    morphDrawingGroup(nr);
                }
            }
            return made;
        }
        // one motion (not a chain) set onto the box B, the shape (size Z) carried (ox, oy) from where it
        // is drawn; null when that kind has nothing to land on
        function morphMotionOntoBox(M, Z, B, ox, oy) {
            const H = 2 * Z.h,
                cx = Z.cx + ox,
                cy = Z.cy + oy,
                m = Object.assign({}, M);
            delete m.onto;
            if (M.kind === 'fall' || M.kind === 'bounce') {
                const gap = (cy - Z.h) - B.y1; // its bottom above the other's top
                m.ground = -gap / H;
                if (M.kind === 'fall' && gap > 0)
                    m.amount = gap / H;
            } else if (M.kind === 'throw')
                m.to = [(B.cx - cx) / H, (B.y1 + Z.h - cy) / H];
            else if (M.kind === 'roll')
                m.amount = B.cx >= cx ? (B.x0 - (cx + Z.w)) / (2 * Z.w) : (B.x1 - (cx - Z.w)) / (2 * Z.w);
            else
                return null;
            return morphMotionOk(m, !!M.share);
        }
        // a motion as given (with `onto` naming a shape by what `shapeOf` returns for it) worked onto the
        // run's shape; a chain's steps in turn, each from where the ones before leave it
        function morphMotionOnto(run, M, shapeOf) {
            const ok = morphMotionOk(M);
            if (!ok)
                return null;
            const Z = morphMotionSize(run),
                C = { x: Z.cx, y: Z.cy },
                boxOf = q => {
                    const sp = q && q.onto != null ? shapeOf(q.onto) : null;
                    return sp ? morphShapeBox(sp) : null;
                };
            if (ok.kind !== 'chain') {
                const B = boxOf(M);
                return B ? morphMotionOntoBox(ok, Z, B, 0, 0) || ok : ok;
            }
            let ox = 0,
                oy = 0;
            ok.steps = ok.steps.map((q, i) => {
                const B = boxOf(M.steps.slice(0, 8).filter(x => morphMotionOk(x, true))[i]),
                    r = B ? morphMotionOntoBox(q, Z, B, ox, oy) || q : q,
                    E = morphMotionMap(r, 1, C, Z, run, 0, true);
                ox += E.dx;
                oy += E.dy;
                return r;
            });
            return ok;
        }
        // CONTACT THAT FOLLOWS (27 Oct 2026, Tom: "1,2,3,4"): worked out once, a motion set onto a table kept
        // landing where the table had been. So the run keeps the motion as it was given (`raw`, each `onto` a slot
        // in `targets`, the shapes themselves) and works it out again whenever a target's box changes: move the
        // table, edit the shelf, and the ball lands on it. At most a few times a second, since a box can cost an
        // outline. Saved (and undone) by the targets' places among the saved shapes; written into a scene link as
        // their numbers there. A target that leaves the drawing leaves the motion as it last was.
        function morphOntoLink(run, raw, targets) {
            run.ontoLink = { raw: JSON.parse(JSON.stringify(raw)), targets: targets.slice(), sig: null, t: 0 };
            morphOntoRefresh(run, true);
        }
        function morphOntoRefresh(run, force) {
            const L = run.ontoLink;
            if (!L)
                return;
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (!force && now - L.t < 150)
                return;
            L.t = now;
            if (!L.targets.every(sp => sp && (state.subpaths.indexOf(sp) >= 0 || morphRuns.some(r => r.sp === sp))))
                return;
            const boxes = L.targets.map(morphShapeBox);
            if (boxes.some(b => !b))
                return;
            const sig = boxes.map(b => [b.x0, b.x1, b.y0, b.y1].map(v => v.toPrecision(7)).join(',')).join(';');
            if (!force && sig === L.sig)
                return;
            L.sig = sig;
            const m = morphMotionOnto(run, L.raw, k => L.targets[k]);
            if (m)
                run.motion = m;
        }
        // a motion as given in a scene link (onto by shape number, S the link's shapes) set on the run: linked
        // when it names any shape, plain numbers otherwise
        function morphMotionSet(run, M, S) {
            const targets = [],
                slot = i => {
                    const sp = Number.isInteger(i) && S[i] ? S[i] : null;
                    if (!sp)
                        return undefined;
                    if (targets.indexOf(sp) < 0)
                        targets.push(sp);
                    return targets.indexOf(sp);
                };
            run.ontoLink = null;
            if (!M || typeof M !== 'object') {
                run.motion = null;
                return;
            }
            const raw = JSON.parse(JSON.stringify(M));
            if (raw.onto != null)
                raw.onto = slot(raw.onto);
            if (Array.isArray(raw.steps))
                for (const q of raw.steps)
                    if (q && q.onto != null)
                        q.onto = slot(q.onto);
            if (targets.length)
                morphOntoLink(run, raw, targets);
            else
                run.motion = morphMotionOk(M);
        }
        // where a fall is at time s (gravity 1) when dropped from D and keeping e of its speed at each bounce:
        // its height above the ground and its speed there
        function morphFallAt(s, D, e) {
            const t0 = Math.sqrt(2 * D);
            if (s < t0)
                return { y: D - s * s / 2, v: s };
            s -= t0;
            for (let i = 1, v0 = t0 * e; v0 > 1e-4 * t0 && i < 64; i++, v0 *= e) {
                const d = 2 * v0;
                if (s < d)
                    return { y: v0 * s - s * s / 2, v: Math.abs(v0 - s) };
                s -= d;
            }
            return { y: 0, v: 0 };
        }
        // the motion at t as a map of the page: { at(x, y), inv(x, y), det }, or null when the morph has none
        function morphMotionXform(run, t) {
            if (run.ontoLink)
                morphOntoRefresh(run); // CONTACT THAT FOLLOWS
            const M = run.motion;
            if (!M)
                return null;
            const u = run.clip ? morphClipP(run, t) : ((t * (run.rate || 1) + (run.phase || 0)) % 1 + 1) % 1;
            const B = morphBareCentre(run, t),
                C = (morphPathOf(run) || run.spin) ? morphPlace(run, t, B) : B,
                Z = morphMotionSize(run);
            if (M.kind !== 'chain')
                return morphMotionMap(M, u, C, Z, run, t, false);
            // MOTIONS IN A ROW (27 Oct 2026, Tom: "2,4,5"): a chain's steps one after another, each its
            // share of the cycle, each starting where the last ended. What a step leaves behind is where
            // it carried the shape and how far it turned it (a throw's landing, a roll's distance and its
            // turn, a fall's drop to a lower floor); the next step is worked out as if from rest and then
            // carried there, turned in place first, so a throw after a roll still goes the way it says.
            const S = M.steps,
                tot = S.reduce((a, q) => a + q.share, 0);
            let i = 0,
                lo = 0;
            while (i < S.length - 1 && u >= lo + S[i].share / tot) {
                lo += S[i].share / tot;
                i++;
            }
            const v = Math.max(0, Math.min(1, (u - lo) / (S[i].share / tot)));
            let ax = 0,
                ay = 0,
                ath = 0;
            for (let j = 0; j < i; j++) {
                const E = morphMotionMap(S[j], 1, C, Z, run, t, true);
                ax += E.dx;
                ay += E.dy;
                ath += E.th;
            }
            const F = morphMotionMap(S[i], v, C, Z, run, t, true),
                ca = Math.cos(ath),
                sa = Math.sin(ath);
            return {
                det: F.det,
                turn: F.turn + ath,
                dx: F.dx + ax,
                dy: F.dy + ay,
                th: F.th + ath,
                at(x, y) {
                    const ux = x - C.x,
                        uy = y - C.y,
                        q = F.at(C.x + ca * ux - sa * uy, C.y + sa * ux + ca * uy);
                    return [q[0] + ax, q[1] + ay];
                },
                inv(x, y) {
                    const q = F.inv(x - ax, y - ay),
                        ux = q[0] - C.x,
                        uy = q[1] - C.y;
                    return [C.x + ca * ux + sa * uy, C.y - sa * ux + ca * uy];
                }
            };
        }
        // one motion (not a chain) at u in its cycle, measured from the centre C and the size Z; in a
        // chain a roll goes one way and a drift does not fade, so the next step can start where it ends
        // SCENE-WIDE GRAVITY AND WIND (27 Oct 2026, Tom: "1,2,3"). One gravity and one wind for the whole scene,
        // so everything that falls agrees and everything the wind pushes leans the same way.
        //   gravity (state.morphGravity, 1 to 4): a cycle is the loop's to give, so the floatiest a hop, a fall or a
        //            throw can be is the whole cycle in the air (1, as before). More gravity and it is over sooner,
        //            in 1/√g of the cycle, as a heavier world would have it, and then it rests until the next; a
        //            swing swings round(√g) times a cycle, a pendulum's period going as 1/√g.
        //   wind     (state.morphWind, −1 left to 1 right): a sway leans its way and flutters less about it, a
        //            swing hangs pushed its way, a drift is carried along with it.
        // Lighter than the loop allows would need more than one loop to fall through, which a loop that closes
        // cannot give; so gravity starts at 1.
        function morphGravity() {
            return Math.max(1, Math.min(4, +state.morphGravity || 1));
        }
        function morphWind() {
            return Math.max(-1, Math.min(1, +state.morphWind || 0));
        }
        function morphMotionMap(M, u, C, Z, run, t, inChain) {
            const H = 2 * Z.h,
                g = (M.ground || 0) * H, // CONTACT: a floor other than where the shape is drawn
                G = morphGravity(),
                W = morphWind(),
                fG = 1 / Math.sqrt(G); // the share of a cycle a hop, a fall or a throw takes
            let sx = 1, sy = 1, px = C.x, py = C.y, th = 0, rx = C.x, ry = C.y, dx = 0, dy = 0, kx = 0;
            const ground = C.y - Z.h;
            if (M.kind === 'bounce') {
                const air = u < fG; // GRAVITY: the hop over its share of the cycle, then standing still
                u = air ? u / fG : 1;
                dy = 4 * M.amount * H * u * (1 - u) + g;
                const w = 0.08,
                    near = Math.min(u, 1 - u);
                if (!air) {
                    // resting on the ground between hops, neither squashed nor stretched
                } else if (near < w) { // squashed against the ground, flattest at the moment it lands
                    const f = M.squash * (1 - near / w);
                    sy = 1 - f;
                    sx = 1 + f;
                } else { // stretched the way it travels, most just after it leaves the ground and just before it lands
                    const st = 0.5 * M.squash * Math.abs(1 - 2 * u) * Math.min(1, (near - w) / w);
                    sy = 1 + st;
                    sx = 1 / (1 + st);
                }
                px = C.x;
                py = ground + (M.ground || 0) * H;
            } else if (M.kind === 'fall') {
                const D = M.amount * H,
                    t0 = Math.sqrt(2 * D),
                    e = M.bounce,
                    T = t0 * (1 + 2 * e / Math.max(1e-9, 1 - e)),
                    q = morphFallAt(Math.min(1, u / fG) * T * 0.98, D, e), // GRAVITY: sooner, then at rest
                    band = 0.06 * H;
                dy = q.y + g;
                if (q.y < band && q.v > 0) {
                    const f = M.squash * (q.v / t0) * (1 - q.y / band);
                    sy = 1 - f;
                    sx = 1 + f;
                }
                px = C.x;
                py = ground + g;
            } else if (M.kind === 'swing') {
                // GRAVITY: round(√g) swings a cycle; WIND: hanging pushed its way by up to half the swing
                th = M.amount * Math.PI / 180 * (Math.sin(TAU * Math.max(1, Math.round(Math.sqrt(G))) * u) + 0.5 * W);
                const pv = M.pivot;
                rx = C.x + (pv === 'left' ? -Z.w : pv === 'right' ? Z.w : 0);
                ry = C.y + (pv === 'top' ? Z.h : pv === 'bottom' ? -Z.h : 0);
            } else if (M.kind === 'roll') {
                // rolling without skidding: the turn is the distance gone over the radius (half its width)
                const P = morphPathOf(run);
                let dist;
                if (P) { // along its own path (or the shared one): the path's length times the share of it gone
                    if (P._len == null) {
                        P._len = 0;
                        for (let i = 1; i < P.x.length; i++)
                            P._len += Math.hypot(P.x[i] - P.x[i - 1], P.y[i] - P.y[i - 1]);
                    }
                    const tp = (run.clip ? morphClipP(run, t) : t) * (run.laps || 1);
                    if (P.mode === 'back')
                        dist = P._len * (1 - Math.cos(TAU * tp)) / 2;
                    else { // round a loop in whole turns, so the loop closes (within half a turn of rolling true)
                        const n = Math.max(1, Math.round(P._len / (TAU * Z.w)));
                        dist = TAU * Z.w * n * tp;
                    }
                } else { // across and back, easing at each end (in a chain, across once)
                    dist = M.amount * 2 * Z.w * (1 - Math.cos((inChain ? Math.PI : TAU) * u)) / 2;
                    dx = dist;
                }
                th = -dist / Z.w;
            } else if (M.kind === 'throw') {
                // a parabola through where it is drawn and the target, its top `amount` heights above the higher end,
                // going across at an even speed (gravity acts only up and down)
                const X = M.to[0] * H,
                    Y = M.to[1] * H,
                    A = Math.max(0, Y) + Math.max(1e-6, M.amount) * H,
                    b = 4 * A - 2 * Y,
                    c2 = (b + Math.sqrt(Math.max(0, b * b - 4 * Y * Y))) / 2,
                    c1 = c2 + Y;
                const v = Math.min(1, u / fG); // GRAVITY: lands sooner and waits there
                dx = X * v;
                dy = c1 * v - c2 * v * v;
            } else if (M.kind === 'sway') {
                // a shear from the base: the base still, the top moving most, a slow push and a quicker flutter
                // WIND: leaning its way, fluttering less about the lean
                const a = M.amount * Math.PI / 180 * (0.8 * W + (1 - 0.5 * Math.abs(W)) * (0.75 * Math.sin(TAU * u) + 0.25 * Math.sin(3 * TAU * u)));
                kx = Math.tan(a);
                py = ground;
            } else if (M.kind === 'drift') {
                // EMITTERS: carried `to` (in its heights) once a cycle at an even speed, wobbling across
                // its way by `amount` widths twice a cycle; grown in and shrunk out at the ends so the
                // jump back to the start is never seen (not in a chain, where the next step goes on)
                const X = M.to[0] * H,
                    Y = M.to[1] * H,
                    L = Math.hypot(X, Y) || 1,
                    wob = M.amount * 2 * Z.w * Math.sin(TAU * 2 * u);
                dx = X * u - Y / L * wob + W * 0.6 * L * u; // WIND: carried along with it
                dy = Y * u + X / L * wob;
                if (!inChain) {
                    const f = Math.max(0.001, Math.min(1, u / 0.08, (1 - u) / 0.08));
                    sx = sy = f;
                }
            } else if (M.kind === 'slide') {
                // where its stops put it at u: the stop before and the stop after, and the share of the way between
                const S = M.stops, unit = 2 * Math.max(Z.w, Z.h);
                let i = 0;
                while (i < S.length - 1 && u >= S[i + 1][0])
                    i++;
                const a = S[i], b = S[Math.min(S.length - 1, i + 1)];
                let f = a === b || u <= a[0] ? 0 : Math.min(1, (u - a[0]) / (b[0] - a[0]));
                if (b[3] !== 'linear')
                    f = f * f * (3 - 2 * f);
                dx = (a[1] + (b[1] - a[1]) * f) * unit;
                dy = (a[2] + (b[2] - a[2]) * f) * unit;
            } else if (M.kind === 'pop') {
                // from nothing to its size, overshooting and settling: a damped spring let go at the start
                const d = 3 + 9 * (1 - M.amount),
                    k = Math.max(0.001, 1 - Math.exp(-d * u) * Math.cos(12 * u) + u * Math.exp(-d) * Math.cos(12));
                sx = sy = k;
            } else { // spring
                const v = Math.exp(-5 * u) * Math.sin(TAU * M.bounces * u),
                    a = M.amount;
                if (M.along === 'y')
                    dy = a * H * v;
                else if (M.along === 'x')
                    dx = a * 2 * Z.w * v;
                else if (M.along === 'scale') {
                    sx = sy = Math.max(0.05, 1 + a * v);
                    px = C.x;
                    py = ground;
                } else {
                    th = a * Math.PI / 3 * v;
                    rx = C.x;
                    ry = ground;
                }
            }
            const cs = Math.cos(th),
                sn = Math.sin(th);
            return {
                det: sx * sy,
                turn: th,
                dx,
                dy,
                th, // where it has carried the shape and how far turned it: a chain's next step starts there
                at(x, y) {
                    let X = px + sx * (x - px),
                        Y = py + sy * (y - py);
                    X += kx * (Y - py);
                    const ux = X - rx,
                        uy = Y - ry;
                    return [rx + cs * ux - sn * uy + dx, ry + sn * ux + cs * uy + dy];
                },
                inv(x, y) {
                    const ux = x - dx - rx,
                        uy = y - dy - ry;
                    let X = rx + cs * ux + sn * uy;
                    const Y = ry - sn * ux + cs * uy;
                    X -= kx * (Y - py);
                    return [px + (X - px) / sx, py + (Y - py) / sy];
                }
            };
        }
        // ── A MORPH THAT PLAYS ONCE (26 Oct 2026, Tom: "proceed with your recommendations": sequencing) ──
        // Everything so far loops: a morph goes round its keys (and its path, and its spin) once or a
        // whole number of times a loop. A clip (run.clip = {start, len}, shares of the loop) plays once
        // instead, in its window: before it the morph holds its first key where its ride begins, through
        // it the morph goes from its first key to its last (its path ridden once, its spin turned), and
        // after it holds its last key where its ride ends. Clips placed one after another on the
        // timeline are a sequence, this, then that, then the other, and the loop plays the whole
        // sequence and comes round to its start. A clip takes the place of rate and phase.
        function morphClipP(run, t) {
            const c = run.clip;
            return Math.max(0, Math.min(1, (t - c.start) / Math.max(1e-6, c.len)));
        }
        function morphClipOk(c) {
            return !!c && Number.isFinite(+c.start) && Number.isFinite(+c.len) && c.start >= 0 && c.len > 0 && c.start + c.len <= 1 + 1e-9;
        }
        // A CLIP SEEN ONLY WHEN IT PLAYS (26 Oct 2026, Tom: "1,2,5"). Outside its window a clip holds its
        // first or last pose, which keeps it on screen the whole loop. clip.show says otherwise:
        //   'during'  seen only within its window;
        //   'fade'    fading in over the window's first sixth and out over its last, unseen outside;
        //   'in'      unseen before, fading in over the first sixth, and staying after;
        //   'out'     there from the start, fading out over the last sixth, and gone after.
        // So a sequence can bring things on and take them off: a title, then a shape, then the next. It is
        // a factor on the drawing (sp._fade), never on the shape's own colours, so nothing of it is saved
        // in the drawing.
        //   'draw'    DRAWING A LINE ON (28 Oct 2026, Tom: "1-3", for explainers): unseen before its window,
        //             its outline drawn from its start to its end over the window (sp._draw, the share
        //             drawn), its fill coming in over the window's last part; whole after. A line (an
        //             arrow, an underline) is drawn on the way a pen would; a filled shape is outlined and
        //             then filled.
        const MORPH_SHOWS = ['during', 'fade', 'in', 'out', 'draw'],
            MORPH_FADE = 1 / 6,
            MORPH_DRAW_FILL = 0.3; // the last share of a 'draw' window, over which the fill comes in
        // IN AND OUT, EACH ITS OWN (28 Oct 2026, Tom: "1,2,3": a line drawn on could never go again, and a fade took a
        // sixth of its window whatever the window). A clip may say how it comes and how it goes, apart:
        //   in:  {kind: 'fade' | 'draw' | 'cut', len}   unseen before its start; fading in, drawn on like a pen, or
        //                                               there at once, over len from the start
        //   out: {kind: 'fade' | 'undraw' | 'cut', len} gone after its end; fading out, the pen going back, or gone at
        //                                               once, over len up to the end
        // len a share of the loop, as start and len are. Without an in the shape is there from the loop's start;
        // without an out it stays after. A clip with either is read by them, not by show; the five shows are the
        // same thing named (morphClipIO), so every clip is read one way.
        const MORPH_IN = ['fade', 'draw', 'cut'],
            MORPH_OUT = ['fade', 'undraw', 'cut'];
        function morphClipEdge(e, kinds, len) {
            if (!e || !kinds.includes(e.kind))
                return null;
            const L = +e.len;
            return { kind: e.kind, len: Number.isFinite(L) ? Math.max(0, Math.min(len, L)) : (e.kind === 'cut' ? 0 : e.kind === 'fade' ? len * MORPH_FADE : len) };
        }
        // a clip as it is kept: start, len and show, and in and out when it has them
        function morphClipNorm(c) {
            if (!morphClipOk(c))
                return null;
            const o = { start: +c.start, len: +c.len, show: MORPH_SHOWS.includes(c.show) ? c.show : '' },
                a = morphClipEdge(c.in, MORPH_IN, o.len),
                b = morphClipEdge(c.out, MORPH_OUT, o.len);
            if (a)
                o.in = a;
            if (b)
                o.out = b;
            return o;
        }
        // how a clip comes and goes: { i, iL, o, oL } (kinds and lengths, '' where it has none), or null when it is
        // seen the whole loop
        function morphClipIO(c) {
            if (!c)
                return null;
            const L = +c.len;
            if (c.in || c.out)
                return { i: c.in ? c.in.kind : '', iL: c.in ? +c.in.len : 0, o: c.out ? c.out.kind : '', oL: c.out ? +c.out.len : 0 };
            switch (c.show) {
            case 'during': return { i: 'cut', iL: 0, o: 'cut', oL: 0 };
            case 'fade': return { i: 'fade', iL: L * MORPH_FADE, o: 'fade', oL: L * MORPH_FADE };
            case 'in': return { i: 'fade', iL: L * MORPH_FADE, o: '', oL: 0 };
            case 'out': return { i: '', iL: 0, o: 'fade', oL: L * MORPH_FADE };
            case 'draw': return { i: 'draw', iL: L, o: '', oL: 0 };
            }
            return null;
        }
        // the timeline's shows that are an in and an out: the kinds and their lengths as shares of the bar
        const MORPH_CLIP_PRESETS = {
            'draw-fade': { in: ['draw', 0.45], out: ['fade', 0.2] },
            'draw-undraw': { in: ['draw', 0.4], out: ['undraw', 0.3] },
            'fade-in-out': { in: ['fade', 0.06], out: ['fade', 0.06] }
        };
        // which of the shows select's entries a clip is
        function morphClipPresetOf(c) {
            if (!c)
                return '';
            if (!c.in && !c.out)
                return c.show || '';
            for (const [k, P] of Object.entries(MORPH_CLIP_PRESETS))
                if (c.in && c.out && c.in.kind === P.in[0] && c.out.kind === P.out[0] && Math.abs(c.in.len - P.in[1] * c.len) < 1e-6 && Math.abs(c.out.len - P.out[1] * c.len) < 1e-6)
                    return k;
            return 'custom';
        }
        // a clip written out (the autosave, a scene link): its numbers through f, its in and out when it has them
        function morphClipOut(c, f) {
            const o = { start: f(+c.start), len: f(+c.len), show: c.show || '' };
            if (c.in)
                o.in = { kind: c.in.kind, len: f(+c.in.len) };
            if (c.out)
                o.out = { kind: c.out.kind, len: f(+c.out.len) };
            return o;
        }
        function morphShowFactor(run, t) {
            const c = run.clip,
                io = morphClipIO(c),
                open = morphOpenAt(run, t); // DRAWINGS OF SEVERAL PIECES: one shut to a point is out of sight
            if (!io)
                return open;
            const s = +c.start,
                e = s + +c.len;
            if ((io.i && t < s) || (io.o && t > e))
                return 0;
            let f = open === undefined ? 1 : open;
            if (io.i === 'fade' && io.iL > 0)
                f = Math.min(f, Math.max(0, Math.min(1, (t - s) / io.iL)));
            if (io.o === 'fade' && io.oL > 0)
                f = Math.min(f, Math.max(0, Math.min(1, (e - t) / io.oL)));
            return f;
        }
        // DRAWING A LINE ON: how much of its outline a clip drawn on (or going back) has drawn at t (0 to 1), or
        // undefined when it is not drawn
        function morphDrawFactor(run, t) {
            const c = run.clip,
                io = morphClipIO(c);
            if (!io || (io.i !== 'draw' && io.o !== 'undraw'))
                return undefined;
            const s = +c.start,
                e = s + +c.len;
            let f = 1;
            if (io.i === 'draw')
                f = Math.min(f, Math.max(0, Math.min(1, (t - s) / Math.max(1e-6, io.iL))));
            if (io.o === 'undraw')
                f = Math.min(f, Math.max(0, Math.min(1, (e - t) / Math.max(1e-6, io.oL))));
            return f;
        }
        // …and how far its fill has come in, from that share: none until the window's last part
        function morphDrawFill(f) {
            const u = Math.max(0, Math.min(1, (f - (1 - MORPH_DRAW_FILL)) / MORPH_DRAW_FILL));
            return u * u * (3 - 2 * u);
        }
        // ── A CAMERA, AND STOPS (28 Oct 2026, Tom: "1-3", for explainers) ─────────────────────────────
        // THE CAMERA: what the scene shows, keyed on the shared clock like everything else. A key is
        // {t, box: [x0, y0, x1, y1]}, a box in the page's units that the view is fitted to (the whole box
        // seen, centred, whatever the window's shape). Between two keys the view goes from one box to
        // the next eased in and out, its centre straight across and its size by a constant ratio a moment,
        // so a zoom of a hundred times takes as long per doubling at both ends; before the first key and
        // after the last it holds. No keys, no camera: the view is the viewer's.
        function morphCameraOk(C) {
            if (!Array.isArray(C))
                return [];
            const out = [];
            for (const k of C) {
                const b = k && k.box;
                if (!k || !Number.isFinite(+k.t) || !Array.isArray(b) || b.length !== 4 || !b.every(v => Number.isFinite(+v)))
                    continue;
                const x0 = Math.min(+b[0], +b[2]),
                    x1 = Math.max(+b[0], +b[2]),
                    y0 = Math.min(+b[1], +b[3]),
                    y1 = Math.max(+b[1], +b[3]);
                if (!(x1 - x0 > 0 || y1 - y0 > 0))
                    continue;
                out.push({ t: Math.max(0, Math.min(1, +k.t)), box: [x0, y0, x1, y1] });
            }
            return out.sort((a, b) => a.t - b.t);
        }
        function morphCameraAt(C, t) {
            if (!C || !C.length)
                return null;
            if (t <= C[0].t || C.length === 1)
                return C[0].box.slice();
            const L = C[C.length - 1];
            if (t >= L.t)
                return L.box.slice();
            let i = 0;
            while (i < C.length - 2 && C[i + 1].t <= t)
                i++;
            const A = C[i].box,
                B = C[i + 1].box,
                u0 = (t - C[i].t) / Math.max(1e-9, C[i + 1].t - C[i].t),
                u = u0 * u0 * (3 - 2 * u0);
            const cx = (A[0] + A[2]) / 2 + u * ((B[0] + B[2]) / 2 - (A[0] + A[2]) / 2),
                cy = (A[1] + A[3]) / 2 + u * ((B[1] + B[3]) / 2 - (A[1] + A[3]) / 2),
                lg = (a, b) => Math.exp(Math.log(Math.max(1e-12, a)) * (1 - u) + Math.log(Math.max(1e-12, b)) * u),
                w = lg(A[2] - A[0], B[2] - B[0]),
                h = lg(A[3] - A[1], B[3] - B[1]);
            return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
        }
        // STOPS: places on the clock where playing waits, the beats of an explainer. Played through them
        // (a reader's page, the embed, the player; the editor when its timeline's "stops" is on), the clock
        // stops on each and goes on when told to, and at the end of the loop it waits too rather than
        // coming round, so the explainer ends where it ends; told to go on from there, it starts over.
        function morphStopsOk(S) {
            if (!Array.isArray(S))
                return [];
            const out = [];
            for (const v of S) {
                const t = +(v && typeof v === 'object' ? v.t : v);
                if (Number.isFinite(t) && t > 0 && t < 1 && !out.some(q => Math.abs(q - t) < 1e-4))
                    out.push(t);
            }
            return out.sort((a, b) => a - b);
        }
        // the first stop the clock passes going from a to b (b may run past 1): the stop, 1 for the end of
        // the loop, or null. Standing on a stop is not passing it, so going on from one leaves it.
        function morphStopCrossed(S, a, b) {
            if (!S || !S.length)
                return null;
            for (const s of S)
                if (a < s - 1e-9 && s <= b)
                    return s;
            return b >= 1 && a < 1 - 1e-6 ? 1 : null;
        }
        // AN EXPLAINER'S BEATS (28 Oct 2026, Tom: "1,2,3,4"): the stretches of the loop between the stops, the
        // first from 0 and the last to 1, each with a title and a few lines of text, one beat for each stretch, in
        // order. A reader of the scene can put the text beside the picture (the scrolling explainer page builds
        // itself from them); the scene plays the same with or without them.
        function morphBeatsOk(B, n) {
            const out = (Array.isArray(B) ? B : []).map(b => ({
                title: String(b && b.title != null ? b.title : '').slice(0, 200),
                text: String(b && b.text != null ? b.text : '').slice(0, 4000)
            }));
            if (n != null) {
                while (out.length < n)
                    out.push({ title: '', text: '' });
                out.length = n;
            }
            return out;
        }
        function morphBeatSpans(S) {
            const st = morphStopsOk(S),
                out = [];
            for (let i = 0; i <= st.length; i++)
                out.push({ from: i ? st[i - 1] : 0, to: i < st.length ? st[i] : 1 });
            return out;
        }
        // the stop before t (or the start), where going back lands
        function morphStopBefore(S, t) {
            let q = 0;
            for (const s of S || [])
                if (s < t - 1e-3)
                    q = s;
            return q;
        }
        // the morph's own clock: `rate` times round a loop, `phase` ahead (0 to 1); the shared clock
        // when it has neither. A whole rate keeps the loop seamless.
        function morphRunT(run, t) {
            if (run.clip) { // A MORPH THAT PLAYS ONCE: from its first key to its last over its window
                const p = morphClipP(run, t),
                    K = run.keys.length;
                if (K < 2)
                    return p;
                const T = morphKeyTimes(run);
                return T[0] + p * (T[K - 1] - T[0]);
            }
            const r = run.rate || 1,
                p = run.phase || 0;
            if (r === 1 && !p)
                return t;
            return ((t * r + p) % 1 + 1) % 1;
        }
        // COLOUR THAT MORPHS (25 Oct 2026): each key's fill, blended by the keys' own weights in
        // linear light (so red to green passes through yellow, not mud), as the fill of the pose.
        // run.cols holds each key's colour as linear {r, g, b} and an opacity, or is null when the
        // keys share one colour.
        const _lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4),
            _srgb = v => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
        function morphColOf(fill) {
            const m = fill && typeof fill.color === 'string' && fill.color.match(/^#([0-9a-f]{6})$/i);
            if (!m)
                return null;
            const v = parseInt(m[1], 16);
            return { r: _lin(v >> 16), g: _lin((v >> 8) & 255), b: _lin(v & 255), a: fill.opacity != null ? +fill.opacity : 1 };
        }
        // A key with no fill, among keys that have one, is one whose fill is clear: the nearest key's colour, at an opacity
        // of 0, so the fill comes in as the morph does (25 Dec 2026: every key had the first one's, or none).
        function morphColsOf(fills, told) { // told: every key's, even when they are all alike
            const own = fills.map(morphColOf),
                near = k => own.reduce((b, c, i) => c && (b < 0 || Math.abs(i - k) < Math.abs(b - k)) ? i : b, -1),
                cols = own.map((c, k) => c || (fills[k] && fills[k].color) || near(k) < 0 ? c : Object.assign({}, own[near(k)], { a: 0 }));
            if (cols.some(c => !c) || (cols.length < 2 && !told))
                return null;
            const same = !told && cols.every(c => Math.abs(c.r - cols[0].r) + Math.abs(c.g - cols[0].g) + Math.abs(c.b - cols[0].b) + Math.abs(c.a - cols[0].a) < 1e-9);
            return same ? null : cols;
        }
        function morphColourAt(run, t, on = run) { // on: whose cols, the run's own or its line's (morphPenFills)
            const K = run.keys.length,
                w = morphWeightsOf(morphRunT(run, t), K, run);
            let r = 0,
                g = 0,
                b = 0,
                a = 0;
            for (let k = 0; k < K; k++) {
                const c = on.cols[k];
                r += w[k] * c.r;
                g += w[k] * c.g;
                b += w[k] * c.b;
                a += w[k] * c.a;
            }
            const cl = v => Math.max(0, Math.min(1, v)),
                hx = v => _srgb(cl(v)).toString(16).padStart(2, '0');
            return { color: '#' + hx(r) + hx(g) + hx(b), opacity: cl(a) };
        }
        // ── GRADIENTS THAT MORPH (25 Dec 2026, Tom: "Work on gradients next") ────────────────────────
        // run.grads holds each key's fill where it is a gradient (draw.html, GRADIENTS), lying as it does on that key, and
        // null for a key of one colour; or it is null when no key has one. run.cols is there with it, a gradient's colour
        // in it the middle one, for whatever wants one colour. At t each key's gradient is carried by the map that takes that
        // key to the pose (morphFrameOf) and they are blended with the weights the pose has: so one that only moves, turns,
        // grows or leans has its gradient go with it exactly, and at a key it is that key's own.
        //   Two linear ones are blended the way round that turns less. Stops go one to one where the keys have as many; else
        // every key is given a stop wherever another has one. A key of one colour has the nearest gradient with every stop
        // that colour. A linear one becomes a radial one through their middle colour, and so does a texture (draw.html, TEXTURES)
        // become either, or another texture: the one nearest shows, its tile carried by the shape.
        function morphGradsOf(fills, src, keys, exact, inPlace) {
            const grads = fills.map((fill, k) => !fill || !fill.grad ? null : fillCopy(fill, morphKeyMoved(src[k], keys[k], exact, inPlace)));
            return grads.some(f => f && f.grad) ? grads.map(f => f && f.grad ? f : null) : null;
        }
        // how a key lies from the shape it is of: null when it lies where that does, else moved
        function morphKeyMoved(sp, key, exact, inPlace) {
            if (inPlace)
                return null;
            const mean = K => ({ x: K.x.reduce((a, b) => a + b, 0) / K.x.length, y: K.y.reduce((a, b) => a + b, 0) / K.y.length }),
                at = K => exact ? exactCentre(K) : mean(K),
                a = at(exact ? exactKeyOf(sp) : { x: sp.leafX, y: sp.leafY }),
                b = at(key);
            return [1, 0, 0, 1, b.x - a.x, b.y - a.y];
        }
        // the map that takes a key to a pose of it, by least squares over its points and handles. Points that lie on one line
        // say nothing of what is beside it: there it is the turn and size that fit best, which the map is drawn to a very
        // little, and more so for an open line, which has no inside (line)
        function morphFrameOf(K, P, line) {
            const n = Math.min(K.x.length, P.x.length),
                A = { x: Array.from(K.x).slice(0, n), y: Array.from(K.y).slice(0, n) },
                B = { x: Array.from(P.x).slice(0, n), y: Array.from(P.y).slice(0, n) };
            if (K.c && P.c)
                for (let i = 0; i < n; i++) {
                    if (!K.c[i] && !P.c[i])
                        continue;
                    const j = (i + 1) % n;
                    for (const [Q, R] of [[K, A], [P, B]]) {
                        const e = Q.c[i] || [Q.x[i] + (Q.x[j] - Q.x[i]) / 3, Q.y[i] + (Q.y[j] - Q.y[i]) / 3, Q.x[j] - (Q.x[j] - Q.x[i]) / 3, Q.y[j] - (Q.y[j] - Q.y[i]) / 3];
                        R.x.push(e[0], e[2]);
                        R.y.push(e[1], e[3]);
                    }
                }
            // (about its own middle and in its own size, so a small shape far out is fitted as well as any)
            const mid = v => v.reduce((a, b) => a + b, 0) / v.length,
                cx = mid(A.x),
                cy = mid(A.y);
            let size = 0;
            for (let i = 0; i < A.x.length; i++)
                size = Math.max(size, Math.abs(A.x[i] - cx), Math.abs(A.y[i] - cy));
            if (!(size > 0))
                return [1, 0, 0, 1, mid(B.x) - cx, mid(B.y) - cy];
            const bx = mid(B.x),
                by = mid(B.y);
            let xx = 0, xy = 0, yy = 0, ux = 0, uy = 0, vx = 0, vy = 0;
            for (let i = 0; i < A.x.length; i++) {
                const x = (A.x[i] - cx) / size, y = (A.y[i] - cy) / size, X = B.x[i] - bx, Y = B.y[i] - by;
                xx += x * x; xy += x * y; yy += y * y;
                ux += X * x; uy += X * y;
                vx += Y * x; vy += Y * y;
            }
            const all = xx + yy,
                p = (ux + vy) / all, // the turn and size: [p q -q p]
                q = (vx - uy) / all,
                e = (line ? 1e-2 : 1e-9) * all,
                det = (xx + e) * (yy + e) - xy * xy,
                solve = (u, v) => [(u * (yy + e) - v * xy) / det, (v * (xx + e) - u * xy) / det],
                [a, c] = solve(ux + e * p, uy - e * q),
                [b, d] = solve(vx + e * q, vy + e * p);
            return gradAfter([a, b, c, d, bx, by], [1 / size, 0, 0, 1 / size, -cx / size, -cy / size]);
        }
        // the keys' gradients made ready to blend, once for as long as the keys are these: for each kind there is, a list
        // of {m, f, s: [[how far, r, g, b, opacity], …]} in linear light, each with as many stops, null for a key shut to a
        // point, which has none of its own
        function morphGradKeys(run, on = run) {
            const was = on._gradOf,
                now = [...run.keys, ...on.grads, ...on.cols];
            if (was && was.length === now.length && was.every((q, i) => q === now[i]))
                return on._gradKeys;
            const shut = morphShuts(run) || [],
                K = run.keys.length,
                of = kind => {
                    const has = run.keys.map((_, k) => k).filter(k => on.grads[k] && on.grads[k].grad.type === kind && !shut[k]);
                    if (!has.length)
                        return null;
                    const Q = new Array(K).fill(null),
                        first = on.grads[has[0]].grad.m;
                    for (const k of has) {
                        const F = on.grads[k],
                            m = F.grad.m;
                        let g = { m, f: F.grad.f, s: F.grad.stops.map(s => [s[0], s[1], s[2] * F.opacity]) };
                        if (kind === 'linear' && k !== has[0]) { // the way round that turns less, from the first
                            const w = gradTidy(kind, gradAfter(morphFrameOf(run.keys[has[0]], run.keys[k], run.open), first), null);
                            if (w && w.m[0] * m[0] + w.m[1] * m[1] < 0)
                                g = { m: [-m[0], -m[1], -m[2], -m[3], m[4] + m[0], m[5] + m[1]], f: null, s: g.s.slice().reverse().map(s => [1 - s[0], s[1], s[2]]) };
                        }
                        Q[k] = g;
                    }
                    if (has.some(k => Q[k].s.length !== Q[has[0]].s.length)) { // a stop wherever another has one, and two where it has a step
                        const at = new Map();
                        for (const k of has)
                            Q[k].s.forEach((s, i, S) => at.set(s[0], at.get(s[0]) || (i > 0 && S[i - 1][0] === s[0])));
                        const U = [...at].sort((a, b) => a[0] - b[0]);
                        for (const k of has) {
                            const say = (u, before) => {
                                const c = gradAt(Q[k].s, u, before);
                                return [u, gradHex(c), c[3]];
                            };
                            Q[k].s = U.flatMap(([u, two]) => two ? [say(u, true), say(u)] : [say(u)]);
                        }
                    }
                    for (const k of has)
                        Q[k].s = Q[k].s.map(s => [s[0], ...gradRgb(s[1]).map(_lin), s[2]]);
                    const near = morphNearest(K, has);
                    for (let k = 0; k < K; k++)
                        if (!Q[k] && !shut[k]) { // of one colour, or a gradient of the other kind
                            const q = Q[has[near[k]]],
                                c = on.cols[k],
                                w = gradTidy(kind, gradAfter(morphFrameOf(run.keys[has[near[k]]], run.keys[k], run.open), q.m), q.f) || q;
                            Q[k] = { m: w.m, f: w.f, s: q.s.map(s => c.thin ? s : c.a > 0 ? [s[0], c.r, c.g, c.b, c.a] : [s[0], s[1], s[2], s[3], 0]) };
                        }
                    return Q;
                };
            on._gradOf = now;
            return on._gradKeys = { linear: of('linear'), radial: of('radial'), texture: of('texture') };
        }
        // a morph's fill at t, in a pose it has then (the one it is seen in, if none is given); or its line's paint, given its (on)
        function morphFillAt(run, t, P, on = run) {
            const flat = morphColourAt(run, t, on);
            if (!on.grads)
                return flat;
            const M = morphGradKeys(run, on),
                K = run.keys.length,
                w = morphWeightsOf(morphRunT(run, t), K, run),
                much = kind => M[kind] ? on.grads.reduce((s, F, k) => s + (F && F.grad.type === kind && M[kind][k] ? Math.max(0, w[k]) : 0), 0) : 0,
                share = { linear: much('linear'), radial: much('radial'), texture: much('texture') },
                [kind, next] = ['linear', 'radial', 'texture'].filter(k => M[k]).sort((p, q) => share[q] - share[p]),
                Q = M[kind],
                all = Q ? Q.reduce((s, q, k) => s + (q ? w[k] : 0), 0) : 0;
            if (!(all > 1e-6))
                return flat;
            if (!P) {
                if (run.exact)
                    P = morphPoseExact(run, t);
                else {
                    P = { x: new Float64Array(run.keys[0].x.length), y: new Float64Array(run.keys[0].x.length) };
                    morphPoseInto(run, t, P.x, P.y);
                }
            }
            const m = [0, 0, 0, 0, 0, 0],
                f = [0, 0],
                s = Q.find(Boolean).s.map(() => [0, 0, 0, 0, 0]);
            for (let k = 0; k < K; k++) {
                if (!Q[k] || !w[k])
                    continue;
                const g = gradTidy(kind, gradAfter(morphFrameOf(run.keys[k], P, run.open), Q[k].m), Q[k].f),
                    u = w[k] / all;
                if (!g) // shut to a line: there is nothing to see it in
                    return flat;
                g.m.forEach((v, i) => m[i] += u * v);
                if (g.f)
                    g.f.forEach((v, i) => f[i] += u * v);
                Q[k].s.forEach((q, i) => q.forEach((v, j) => s[i][j] += u * v));
            }
            let tex,
                a = share[kind],
                b = next ? share[next] : 0;
            if (kind === 'texture') { // the tile that has most say, and what the others have
                const say = new Map();
                on.grads.forEach((F, k) => {
                    if (!F || !F.grad.tex || !Q[k])
                        return;
                    const is = texHex(F.grad.tex), // (two tiles alike are one)
                        q = say.get(is) || [F.grad.tex, 0];
                    q[1] += Math.max(0, w[k]);
                    say.set(is, q);
                });
                const L = [...say.values()].sort((p, q) => q[1] - p[1]);
                [tex, a] = L[0];
                if (L.length > 1)
                    b = Math.max(b, L[1][1]);
            }
            const own = next || b > 0 ? (a + b > 0 ? Math.abs(a - b) / (a + b) : 0) : 1, // how much of it is not the middle colour
                F = morphColOf(flat),
                cl = v => Math.max(0, Math.min(1, v));
            let last = 0;
            const stops = s.map(q => {
                last = Math.max(last, cl(q[0]));
                return [last, gradHex([q[1], q[2], q[3]].map((v, i) => _srgb(cl(F[i ? i > 1 ? 'b' : 'g' : 'r'] * (1 - own) + v * own)))), cl(F.a * (1 - own) + q[4] * own)];
            });
            const top = Math.max(...stops.map(q => q[2])),
                grad = top > 0 ? gradMade(kind, m, Math.hypot(f[0], f[1]) > 1e-6 ? gradHeld(f) : null, stops.map(q => [q[0], q[1], q[2] / top]), tex) : null;
            return grad ? { color: flat.color, opacity: top, grad } : flat;
        }
        // a live morph's fill set by hand, a colour or a strength: every key's then
        function morphFillSet(sp, o) {
            const run = morphRuns.find(r => r.sp === sp && r.cols);
            if (!run)
                return;
            if (!('a' in o)) {
                run.cols = run.grads = null;
                return;
            }
            run.grads = run.grads && run.grads.map(F => F && Object.assign({}, F, { opacity: o.a }));
            run.cols = run.cols.map((c, k) => Object.assign({}, c, { a: run.grads && run.grads[k] ? fillFlat(run.grads[k]).opacity : c.a > 0 ? o.a : 0 }));
        }
        // ── EFFECTS THAT MORPH (25 Dec 2026, with draw.html's EFFECTS) ───────────────────────────
        // run.effs holds each key's effects, or null for a key that has none; or it is null when no key has any. At t they are
        // blended with the weights the pose has: how far it is blurred, and its shadows, the first with the first and so on, those
        // behind and those inside apart. A key with fewer has the nearest key's there, seen by none, so a shadow comes and
        // goes where it lies; and it falls the way it is said to however the shape turns, as the light does not. What is
        // clipped is clipped as the nearest key is, its clip carried along as a gradient is.
        // On a key, shapes are drawn as one that are so there; between keys, those that are one on every key.
        const morphOnes = new Map();
        function morphEffsOf(src, keys, exact, inPlace) {
            const effs = src.map((sp, k) => sp.eff ? effCopy(sp.eff, morphKeyMoved(sp, keys[k], exact, inPlace)) : null);
            return effs.some(Boolean) ? effs : null;
        }
        function morphEffAt(run, t, P) {
            const K = run.effs.length,
                w = morphWeightsOf(morphRunT(run, t), run.keys.length, run),
                top = run.effs.reduce((b, _, k) => w[k] > w[b] ? k : b, 0),
                kinds = [false, true].map(inside => run.effs.map(e => e ? e.cast.filter(c => c.in === inside) : [])),
                cast = kinds.flatMap(L => Array.from({ length: Math.max(...L.map(q => q.length)) }, (_, i) => {
                    const near = k => L.reduce((b, q, j) => q[i] && (b < 0 || Math.abs(j - k) < Math.abs(b - k)) ? j : b, -1),
                        c = { in: L === kinds[1], x: 0, y: 0, r: 0, a: 0 },
                        rgb = [0, 0, 0];
                    for (let k = 0; k < K; k++) {
                        const q = L[k][i] || Object.assign({}, L[near(k)][i], { a: 0 });
                        for (const v of ['x', 'y', 'r', 'a'])
                            c[v] += w[k] * q[v];
                        gradRgb(q.color).forEach((v, j) => rgb[j] += w[k] * _lin(v));
                    }
                    c.r = Math.max(0, c.r); // (an eased blend can pass its keys)
                    c.a = Math.max(0, Math.min(1, c.a));
                    c.color = gradHex(rgb.map(v => _srgb(Math.max(0, Math.min(1, v)))));
                    return c;
                })),
                ones = run.effs.map(e => e && e.one || 0),
                E = run.effs[top],
                by = run.motion || run.parent ? morphWkAt(run, t) : 1;
            let one = w[top] > 0.9995 ? ones[top] : 0;
            if (!one && ones.every(Boolean)) {
                const said = ones.join(' ');
                if (!morphOnes.has(said))
                    morphOnes.set(said, ones.every(v => v === ones[0]) ? ones[0] : effOne());
                one = morphOnes.get(said);
            }
            let clip = null;
            if (E && E.clip) {
                if (!P) {
                    if (run.exact)
                        P = morphPoseExact(run, t);
                    else {
                        P = { x: new Float64Array(run.keys[0].x.length), y: new Float64Array(run.keys[0].x.length) };
                        morphPoseInto(run, t, P.x, P.y);
                    }
                }
                clip = effCopy(E, morphFrameOf(run.keys[top], P)).clip;
            }
            return Object.assign(effCopy({
                blur: Math.max(0, run.effs.reduce((s, e, k) => s + w[k] * (e ? e.blur : 0), 0)),
                cast,
                only: !!(E && E.only),
                clip: null,
                one: one || null
            }, [by, 0, 0, by, 0, 0]), { clip });
        }
        // ── LINES THAT BLEND (25 Dec 2026, Tom: "Work on strokes next") ──────────────────────────────
        // A morph's line was its first shape's all the way: a thin red one going to a thick blue one stayed thin and red.
        // run.pens holds each key's line as linear {r, g, b}, an opacity a and a width w, blended with the weights the pose
        // and the fill have; or it is null when the keys' lines are all alike, and then the live shape's own is used. A key
        // with no line has a width of 0 and the nearest key's colour, so the line thins away. The widths are the page's
        // when any key's is, and then the live shape's lineStyle.w says so (morphPenPage); else screen pixels. The ends and
        // the corners do not blend: they are the first key's (morphRunOf).
        // Its dashes too (d, dash and gap by turns, and o, how far into them the line starts; 25 Dec 2026, Tom: "Work on dashes
        // next"), in the widths' unit, or null when no key has any. Every key's list is made as long as the others' by
        // going through it again. A solid line among dashed ones has the nearest one's with the gaps shut, so gaps open in it.
        // And its gradient (grad, sp.lineGrad as it lies on that key; 26 Dec 2026), which blends as a fill's does: a pen is then
        // a key's colour and gradient both (morphPenFills), and is there even when every key's is the same, to go with the shape.
        // And its arrowheads' colour (h, linear [r, g, b]; 27 Dec 2026, HEADS IN THEIR OWN COLOUR), or none when no key's heads have
        // one of their own: a key's that are its line's colour, or that has none, are that colour there.
        function morphPensOf(src, keys, exact, inPlace) {
            if (src.length < 2 && !(src[0] && src[0].lineGrad))
                return null;
            const page = src.some(sp => linePageW(sp) != null),
                px = page ? pagePx() : 1,
                own = src.map((sp, k) => {
                    const w = linePageW(sp) != null ? linePageW(sp) : lineWidthOf(sp) / px;
                    if (!(w > 0) || lineGuide(sp)) // (the editor's own outline is no line to blend from)
                        return null;
                    const L = lineStyleOf(sp),
                        d = L.dash ? dashPattern(L.dash, w) : null;
                    return Object.assign({ w, d, o: d ? (L.dashAt || 0) * w : 0, grad: sp.lineGrad ? lineGradOf(sp, morphKeyMoved(sp, keys[k], exact, inPlace)) : null }, morphColOf({ color: sp.stroke || STROKE_DEFAULT, opacity: strokeOpacityOf(sp) }));
                }),
                near = k => own.reduce((b, c, i) => c && (b < 0 || Math.abs(i - k) < Math.abs(b - k)) ? i : b, -1);
            if (near(0) < 0 || own.some(c => c && c.r == null)) // (a colour that is not a plain one is not blended, as with fills)
                return null;
            const inks = src.map((sp, k) => own[k] && morphColOf({ color: lineStyleOf(sp).headInk }));
            if (inks.some(Boolean))
                own.forEach((c, k) => c && (c.h = [...'rgb'].map(q => (inks[k] || c)[q])));
            return morphPensTold(morphDashesTogether(own.map((c, k) => c || Object.assign({}, own[near(k)], { w: 0, grad: null }))));
        }
        // the box some outlines are in
        function morphBoxOf(rings) {
            const b = [Infinity, Infinity, -Infinity, -Infinity];
            for (const { x, y } of rings)
                for (let i = 0; i < x.length; i++) {
                    b[0] = Math.min(b[0], x[i]);
                    b[1] = Math.min(b[1], y[i]);
                    b[2] = Math.max(b[2], x[i]);
                    b[3] = Math.max(b[3], y[i]);
                }
            return b;
        }
        const morphPenGrads = run => !!run.pens && run.pens.some(p => p.grad);
        // the pens as a run's grads and cols are, for what blends those: a colour's strength there is a gradient's on the whole.
        // One of no width takes the nearest gradient as it is, and thins away in it.
        function morphPenFills(pens) {
            const was = morphPenFills.of || (morphPenFills.of = new WeakMap()),
                M = was.get(pens[0]);
            if (M && M.pens.length === pens.length && M.pens.every((p, k) => p === pens[k]))
                return M;
            const grads = pens.map(p => p.grad ? { color: morphPenHex(p), opacity: p.a, grad: p.grad } : null),
                Q = {
                    pens: pens.slice(),
                    grads: grads.some(Boolean) ? grads : null,
                    cols: pens.map((p, k) => p.grad ? Object.assign({}, p, { a: fillFlat(grads[k]).opacity }) : p.w > 0 ? p : Object.assign({}, p, { thin: true }))
                };
            was.set(pens[0], Q);
            return Q;
        }
        // the keys' dashes made lists of one length, a solid line's from the nearest dashed one
        function morphDashesTogether(pens) {
            const has = pens.map(p => p.d);
            if (!has.some(Boolean))
                return pens;
            const gcd = (a, b) => b ? gcd(b, a % b) : a,
                n = has.reduce((m, d) => d ? m * d.length / gcd(m, d.length) : m, 2),
                near = k => has.reduce((b, d, i) => d && (b < 0 || Math.abs(i - k) < Math.abs(b - k)) ? i : b, -1);
            return pens.map((p, k) => {
                const from = pens[near(n > 128 ? 0 : k)], // (lists that only meet past any use: the first one's for all)
                    d = Array.from({ length: n > 128 ? from.d.length : n }, (_, i) => from.d[i % from.d.length]);
                return Object.assign({}, p, { o: from.o, d: p.d ? d : d.map((v, i) => i % 2 ? 0 : v + d[i + 1]) });
            });
        }
        // the list, or null when every key's is the same
        function morphPensTold(pens) {
            const same = (a, b) => Math.abs(a - b) < 1e-9;
            return !pens.some(p => p.grad) && pens.every(p => ['r', 'g', 'b', 'a', 'w', 'o'].every(q => same(p[q] || 0, pens[0][q] || 0))
                && (p.d || []).every((v, i) => same(v, pens[0].d[i])) && (p.h || []).every((v, i) => same(v, pens[0].h[i]))) ? null : pens;
        }
        function morphPenPage(sp) {
            return !!(sp && sp.lineStyle && sp.lineStyle.w > 0);
        }
        // the line at t, in run.pens' terms; its gradient in the pose P (the one it is seen in then, if none is given)
        function morphPenAt(run, t, P0) {
            const w = morphWeightsOf(morphRunT(run, t), run.keys.length, run),
                P = { r: 0, g: 0, b: 0, a: 0, w: 0, o: 0 };
            run.pens.forEach((p, k) => {
                for (const q in P)
                    P[q] += w[k] * (p[q] || 0);
            });
            P.a = Math.max(0, Math.min(1, P.a));
            P.w = P.w > 1e-9 ? P.w : 0; // (an eased blend can pass its keys, below nothing)
            P.d = run.pens[0].d ? run.pens[0].d.map((_, i) => run.pens.reduce((s, p, k) => s + w[k] * p.d[i], 0)) : null;
            if (run.pens[0].h)
                P.h = [0, 1, 2].map(i => run.pens.reduce((s, p, k) => s + w[k] * p.h[i], 0));
            for (let i = 0; P.d && i < P.d.length; i += 2) { // (and a dash or a gap past nothing comes out of the other, so the two stay as long)
                const both = Math.max(0, P.d[i] + P.d[i + 1]);
                P.d[i] = Math.max(0, Math.min(both, P.d[i]));
                P.d[i + 1] = both - P.d[i];
            }
            if (morphPenGrads(run)) {
                const F = morphFillAt(run, t, P0, morphPenFills(run.pens));
                Object.assign(P, morphColOf(F), { grad: F.grad || null }); // its colour and strength, and the gradient's when it has one
            }
            return P;
        }
        function morphPenHex(P) {
            return '#' + [P.r, P.g, P.b].map(v => _srgb(Math.max(0, Math.min(1, v))).toString(16).padStart(2, '0')).join('');
        }
        const morphHeadHex = P => morphPenHex({ r: P.h[0], g: P.h[1], b: P.h[2] }); // its heads', which have their own
        // a line given to a shape, in the unit the shape has
        function morphPenGive(sp, P) {
            sp.stroke = morphPenHex(P);
            sp.lineGrad = P.grad || null;
            sp.strokeOpacity = P.a < 1 ? P.a : null;
            const page = morphPenPage(sp);
            sp.lineWidth = !page ? P.w : P.w > 0 ? null : 0;
            if (P.w > 0 && (page || P.d))
                sp.lineStyle = lineStyleMade(lineStyleOf({ lineStyle: Object.assign({}, sp.lineStyle, page ? { w: P.w } : {},
                    P.d ? { dash: P.d.map(v => v / P.w), dashAt: P.o / P.w } : {}) }));
            if (P.h) {
                const ink = morphHeadHex(P);
                headInked(sp, ink !== sp.stroke || P.grad ? ink : null);
            }
        }
        // the live shape's look with its line as it is at t (or as given), for whatever writes it out
        function morphPenned(run, t, P) {
            const sp = run.sp,
                o = { fill: sp.fill, stroke: sp.stroke, lineGrad: sp.lineGrad || null, strokeOpacity: sp.strokeOpacity, lineWidth: sp.lineWidth, lineStyle: sp.lineStyle };
            if (run.pens)
                morphPenGive(o, P || morphPenAt(run, t));
            return o;
        }
        // the line of a live morph's shape set by hand: every key's then, in whatever was set
        function morphPenSet(sp, o) {
            const run = morphRuns.find(r => r.sp === sp && r.pens);
            if (!run)
                return;
            const c = o.color ? morphColOf({ color: o.color }) : null,
                heads = o.heads !== undefined && { h: o.heads && morphColOf({ color: o.heads }) }, // (null: the line's)
                inked = run.pens[0].h || heads.h,
                most = Math.max(...run.pens.map(p => p.w));
            const told = run.pens.map(p => {
                const own = p.h && p.h.some((v, i) => Math.abs(v - p['rgb'[i]]) > 1e-6),
                    q = Object.assign({}, p, c ? { r: c.r, g: c.g, b: c.b, grad: null } : {}, c && p.h && !own ? { h: [c.r, c.g, c.b] } : {}, // (heads of the line's colour stay so)
                        heads ? { h: heads.h ? [heads.h.r, heads.h.g, heads.h.b] : undefined } : {}, o.a != null ? { a: +o.a } : {}, o.w != null ? { w: +o.w } : {});
                if (o.w > 0 && p.d) { // the dashes are sized by the line
                    const k = o.w / (p.w || most);
                    q.d = p.d.map(v => v * k);
                    q.o = p.o * k;
                }
                if (o.dash !== undefined) {
                    q.d = o.dash ? dashPattern(o.dash, p.w || most) : null;
                    q.o = 0;
                }
                return q;
            });
            run.pens = morphPensTold(told);
            if (!run.pens && inked)
                headInked(sp, told[0].h && morphHeadHex(told[0]));
            if (o.dash === 'dot' && sp.lineStyle && sp.lineStyle.cap) // dots are round
                sp.lineStyle = Object.assign({}, sp.lineStyle, { cap: null });
        }
        // how much a run's motion has it scaled at t (a pop, a bubble), its parents' too: a line as wide as the page says
        // is scaled with it, as in any player
        function morphWkAt(run, t) {
            const size = (r, u) => {
                const M = r.motion ? morphMotionXform(r, u) : null;
                return M ? Math.abs(M.det) : 1;
            };
            let k = size(run, t);
            for (let r = run, n = 0; r.parent && n < 8; r = r.parent, n++) {
                k *= size(r.parent, t);
                if (r.parentAt != null)
                    k /= Math.max(1e-9, size(r.parent, r.parentAt));
            }
            return Math.sqrt(k);
        }
        // and the live shape given its line for the moment
        function morphWritePen(run, sp, P) {
            if (run.pens)
                morphPenGive(sp, morphPenAt(run, morphLive.t, P));
            run._lineGrad = sp.lineGrad;
            if (morphPenPage(sp))
                sp._wk = morphWkAt(run, morphLive.t);
            else if (sp._wk != null)
                delete sp._wk;
        }
        function morphApplyPath(run, X, Y, t) {
            const N = X.length;
            let cx = 0,
                cy = 0;
            for (let i = 0; i < N; i++) {
                cx += X[i];
                cy += Y[i];
            }
            cx /= N;
            cy /= N;
            const q = morphPlace(run, t, { x: cx, y: cy }),
                c = Math.cos(q.turn),
                s = Math.sin(q.turn);
            for (let i = 0; i < N; i++) {
                const dx = X[i] - cx,
                    dy = Y[i] - cy;
                X[i] = q.x + c * dx - s * dy;
                Y[i] = q.y + s * dx + c * dy;
            }
        }
        // ── ONE MORPH RIDING ANOTHER (25 Oct 2026, Tom: "1,3") ───────────────────────────────
        // A morph may follow another (run.parent): it does all it does of its own (its keys, its
        // path, its spin), and then the parent's whole motion carries it, every move and turn the
        // parent makes from where it was drawn. A moon on its own little orbit drawn round the
        // planet goes round the sun with the planet; a bee's wings, drawn on its body, go where the
        // body goes and turn as it turns. A parent may follow another in its turn (a chain, eight
        // deep at most); a morph cannot follow itself or one that follows it.
        //
        // The parent's motion is measured from its keys' own blend (where it would be with no path,
        // spin or parent) to where it is: a turn about that centre and a move to its placed centre.
        // So a follower drawn beside the parent as drawn (a moon's orbit round the planet where the
        // planet was drawn) keeps that place. A parent picked by hand in the strip is different: the
        // two are wherever they are at that moment, so run.parentAt keeps that moment, and the
        // follower is carried by the parent's motion since then, starting from where it stands.
        function morphBareCentre(run, t) {
            if (!run._centres || run._centres.length !== run.keys.length)
                run._centres = run.keys.map(k => run.exact ? exactCentre(k) : (() => {
                    let cx = 0,
                        cy = 0;
                    for (let i = 0; i < k.x.length; i++) {
                        cx += k.x[i];
                        cy += k.y[i];
                    }
                    return { x: cx / k.x.length, y: cy / k.x.length };
                })());
            const w = morphWeightsOf(morphRunT(run, t), run.keys.length, run);
            let x = 0,
                y = 0;
            for (let k = 0; k < w.length; k++) {
                x += w[k] * run._centres[k].x;
                y += w[k] * run._centres[k].y;
            }
            return { x, y };
        }
        // ── FOLLOWING LOOSELY, AND FACING (25 Oct 2026, Tom: "proceed", to "morphs reacting to each
        // other") ──────────────────────────────────────────────────────────────────────────────
        // A follower can be carried three ways (run.follow = {kind, amount}):
        //   tight   the parent's motion as it is, the way it always was;
        //   lag     the parent's motion as it was a while ago: up to a quarter of a loop behind;
        //   spring  pulled toward where tight would put it by a damped spring, so it trails a moving
        //           parent, swings past when the parent stops or turns, and settles: the follow-through
        //           and overlap that make a tail, an antenna or a passenger feel loose. The spring's
        //           place and turn are worked out over the whole loop beforehand (the run of three
        //           loops, keeping the last, where the motion loops, so the swing it carries round the
        //           seam is its own and the loop still closes), then read like a table.
        // The amount loosens either: a longer lag, a softer spring (3 to 20 swings a loop).
        // A morph can also face another (run.look): turned about its own centre, after everything
        // else, so it keeps facing the other's centre, starting from the way it faces when set.
        const MORPH_FOLLOW = ['lag', 'spring'],
            MORPH_SPRING_N = 256;
        function morphParentXform(run, t, depth) {
            const f = run && run.parent && run.follow;
            if (f && f.kind === 'lag') {
                let u = t - 0.25 * Math.max(0, Math.min(1, +f.amount || 0));
                if (u < 0)
                    u = morphLoops(run.parent) ? u + 1 : 0;
                return morphParentXformTight(run, u, depth);
            }
            if (f && f.kind === 'spring')
                return morphSpringXform(run, t, depth);
            return morphParentXformTight(run, t, depth);
        }
        // what a spring's table depends on: everything that moves the chain of parents or the follower
        function morphMotionSig(run) {
            const bits = [];
            for (let r = run, n = 0; r && n < 10; r = r.parent, n++)
                bits.push([morphRuns.indexOf(r), r.keys.length, r.rate || 1, +r.phase || 0, +r.spin || 0, r.laps || 1, r.at, r.parentAt,
                    r.times && r.times.join(','), r.eases && r.eases.join(','), r.path ? r.path.x.length + ':' + r.path.x[0] : '',
                    r.follow && r.follow.kind + (r.follow.amount || 0), r._keyEpoch || 0, r.clip ? r.clip.start + ':' + r.clip.len : '',
                    r.motion ? JSON.stringify(r.motion) : ''].join(';')); // a parent's motion carries its followers too
            return bits.join('|') + '|' + (morphLive.path ? morphLive.path.x.length : 0) + state.morphEase + (+state.morphHold || 0) + '|' + morphGravity() + '|' + morphWind();
        }
        function morphSpringXform(run, t, depth) {
            const tight = u => morphParentXformTight(run, u, depth);
            const A = tight(t);
            if (!A)
                return null;
            const sig = morphMotionSig(run);
            if (!run._spring || run._spring.sig !== sig) {
                const N = MORPH_SPRING_N,
                    loops = morphLoops(run.parent) && morphLoops(run),
                    amt = Math.max(0, Math.min(1, +run.follow.amount || 0)),
                    w = TAU * (3 + 17 * (1 - amt)), // rad per loop
                    z = 0.3;
                const goal = new Float64Array(3 * (N + 1));
                for (let i = 0; i <= N; i++) {
                    const u = Math.min(i / N, loops ? 1 : 0.999999),
                        B = tight(u),
                        c = morphCentreOwn(run, u),
                        [px, py] = B.at(c.x, c.y);
                    goal[3 * i] = px;
                    goal[3 * i + 1] = py;
                    goal[3 * i + 2] = B.turn;
                }
                const out = new Float64Array(3 * (N + 1)),
                    sub = 4,
                    dt = 1 / (N * sub),
                    S = [goal[0], goal[1], goal[2]],
                    V = [0, 0, 0];
                const passes = loops ? 3 : 1;
                for (let pass = 0; pass < passes; pass++)
                    for (let i = 0; i < N; i++) {
                        if (pass === passes - 1)
                            for (let d = 0; d < 3; d++)
                                out[3 * i + d] = S[d];
                        for (let j = 0; j < sub; j++) {
                            const a = (j + 0.5) / sub;
                            for (let d = 0; d < 3; d++) {
                                // the turn is carried on: a loop's goal turn may end whole turns from where it began
                                const g0 = goal[3 * i + d] + (d === 2 ? pass * (goal[3 * N + 2] - goal[2]) : 0),
                                    g1 = goal[3 * (i + 1) + d] + (d === 2 ? pass * (goal[3 * N + 2] - goal[2]) : 0),
                                    g = g0 + a * (g1 - g0);
                                V[d] += (w * w * (g - S[d]) - 2 * z * w * V[d]) * dt;
                                S[d] += V[d] * dt;
                            }
                        }
                    }
                for (let d = 0; d < 3; d++)
                    out[3 * N + d] = S[d];
                if (loops) // the last pass's turn back by the whole turns the passes before it added
                    for (let i = 0; i <= N; i++)
                        out[3 * i + 2] -= (passes - 1) * (goal[3 * N + 2] - goal[2]);
                run._spring = { sig, out };
            }
            const O = run._spring.out,
                x = Math.max(0, Math.min(1, t)) * MORPH_SPRING_N,
                i = Math.min(MORPH_SPRING_N - 1, Math.floor(x)),
                a = x - i,
                at = d => O[3 * i + d] + a * (O[3 * (i + 1) + d] - O[3 * i + d]);
            const px = at(0),
                py = at(1),
                turn = at(2),
                c = morphCentreOwn(run, t),
                cs = Math.cos(turn),
                sn = Math.sin(turn);
            return { turn, at: (x, y) => [px + cs * (x - c.x) - sn * (y - c.y), py + sn * (x - c.x) + cs * (y - c.y)] };
        }
        // how far a morph is turned to keep facing the one it looks at, at t (0 when it looks at none)
        function morphLookTurn(run, t) {
            const L = run && run.look;
            if (!L || L === run || morphRuns.indexOf(L) < 0)
                return 0;
            const a = morphCentreAt(run, t),
                b = morphCentreAt(L, t);
            return Math.atan2(b.y - a.y, b.x - a.x) - (run.lookRef || 0);
        }
        function morphSetLook(run, target) {
            if (!run)
                return false;
            if (target && (target === run || morphRuns.indexOf(target) < 0))
                return false;
            run.look = target || null;
            run.lookRef = 0;
            if (target) { // facing the way it faces now: nothing turns at the moment it is set
                const a = morphCentreAt(run, morphLive.t),
                    b = morphCentreAt(target, morphLive.t);
                run.lookRef = Math.atan2(b.y - a.y, b.x - a.x);
            }
            return true;
        }
        // the parent's motion at t as a function on points, or null for a morph that follows none
        function morphParentXformTight(run, t, depth) {
            const A = morphParentRigid(run, t, depth);
            if (!A)
                return null;
            const lk = run.piece ? morphLookTurn(run.parent, t) : 0; // DRAWINGS OF SEVERAL PIECES: faces as its lead faces
            if (lk) {
                const c = morphCentreAt(run.parent, t),
                    cs = Math.cos(lk),
                    sn = Math.sin(lk);
                return {
                    turn: A.turn + lk,
                    at: (x, y) => {
                        const [u, v] = A.at(x, y);
                        return [c.x + cs * (u - c.x) - sn * (v - c.y), c.y + sn * (u - c.x) + cs * (v - c.y)];
                    }
                };
            }
            if (run.parentAt == null)
                return A;
            const A0 = morphParentRigid(run, run.parentAt, depth); // undo the parent's motion at the moment it was picked
            return {
                turn: A.turn - A0.turn,
                at: (x, y) => {
                    const [u, v] = A0.back(x, y);
                    return A.at(u, v);
                }
            };
        }
        function morphParentRigid(run, t, depth) {
            const P = run && run.parent;
            if (!P || morphRuns.indexOf(P) < 0 || (depth || 0) > 8)
                return null;
            const B = morphBareCentre(P, t);
            let px = B.x,
                py = B.y,
                turn = 0;
            if (morphPathOf(P) || P.spin) {
                const q = morphPlace(P, t, B);
                px = q.x;
                py = q.y;
                turn = q.turn;
            }
            const up = morphParentXform(P, t, (depth || 0) + 1);
            // PHYSICAL MOTIONS carried too (27 Oct 2026, Tom: "1,2"): what rides a bouncing ball bounces and squashes
            // with it. The parent's own placing (path and spin), then its motion, then its own parent, in that order,
            // as its pose is made; without a motion the three fold into one turn and move as before.
            const M = morphMotionXform(P, t);
            if (M) {
                const c1 = Math.cos(turn),
                    s1 = Math.sin(turn),
                    qx = px,
                    qy = py;
                const own = (x, y) => M.at(qx + c1 * (x - B.x) - s1 * (y - B.y), qy + s1 * (x - B.x) + c1 * (y - B.y));
                const [ox, oy] = up ? up.at(0, 0) : [0, 0],
                    ut = up ? up.turn : 0,
                    uc = Math.cos(ut),
                    us = Math.sin(ut);
                return {
                    turn: turn + M.turn + ut,
                    at: (x, y) => {
                        const p = own(x, y);
                        return up ? up.at(p[0], p[1]) : p;
                    },
                    back: (x, y) => {
                        let u = x, v = y;
                        if (up) { // a parent's parent is rigid here: its turn and where it takes the origin undo it
                            const dx = x - ox, dy = y - oy;
                            u = uc * dx + us * dy;
                            v = -us * dx + uc * dy;
                        }
                        const [a, b] = M.inv(u, v);
                        return [B.x + c1 * (a - qx) + s1 * (b - qy), B.y - s1 * (a - qx) + c1 * (b - qy)];
                    }
                };
            }
            if (up) {
                [px, py] = up.at(px, py);
                turn += up.turn;
            }
            const c = Math.cos(turn),
                s = Math.sin(turn);
            return {
                turn,
                at: (x, y) => [px + c * (x - B.x) - s * (y - B.y), py + s * (x - B.x) + c * (y - B.y)],
                back: (x, y) => [B.x + c * (x - px) + s * (y - py), B.y - s * (x - px) + c * (y - py)]
            };
        }
        // whether making `parent` the parent of `run` would close a loop
        function morphFollowsLoop(run, parent) {
            for (let p = parent, n = 0; p && n < 16; p = p.parent, n++)
                if (p === run)
                    return true;
            return false;
        }
        function morphSetParent(run, parent, at) {
            if (!run)
                return false;
            if (parent && (parent === run || morphRuns.indexOf(parent) < 0 || morphFollowsLoop(run, parent)))
                return false;
            run.parent = parent || null;
            run.parentAt = parent && at != null ? at : null;
            return true;
        }

        // the selected line or curve becomes the path; with a path on, the button takes it off
        function morphSetPath(o) {
            o = o || {};
            if (!morphRunning())
                return 0;
            if (morphLive.path && !o.replace) {
                morphPathRelease(true);
                pushHistory();
                morphBarSync();
                morphWrite();
                drawAll();
                scheduleSave();
                flashStatus('path taken off · the line is back in the drawing and the shapes stand where they morph');
                return 0;
            }
            const live = new Set(morphRuns.map(r => r.sp));
            const idx = ringsJoined(o.index != null ? [o.index] : selectedIndices()).filter(i => state.subpaths[i] && !live.has(state.subpaths[i]));
            const sp = idx.length ? state.subpaths[idx[0]] : null;
            const poly = morphPathFrom(sp);
            const P = poly && morphPathBuild(poly.x, poly.y, poly.closed);
            if (!P) {
                flashStatus('path: select a line or a curve in the drawing (not a live shape), then press path; the live shapes will ride it');
                return 0;
            }
            if (morphLive.path)
                morphPathRelease(true);
            P.turn = state.morphPathTurn !== false;
            P.mode = state.morphPathMode === 'back' ? 'back' : 'along';
            P.member = sp;
            P.at = state.subpaths.indexOf(sp);
            state.subpaths.splice(P.at, 1);
            morphLive.path = P;
            applyShapeSelection(new Set());
            rebuildSignalSelect();
            rebuildScroller();
            morphWrite();
            morphBarSync();
            drawAll();
            pushHistory();
            scheduleSave();
            flashStatus('path · ' + (P.closed ? 'a closed curve: round once a loop' : P.mode === 'back' ? 'a line: out and back once a loop' : 'a line: start to end once a loop')
            + (morphRuns.length > 1 ? ' · ' + morphRuns.length + ' shapes spread evenly along it' : '')
            + (P.turn ? ' · turning with it' : ''));
            return 1;
        }
        // the path's shape back into the drawing (restore), or dropped with a page that has moved on
        function morphPathRelease(restore) {
            const P = morphLive.path;
            if (!P)
                return;
            morphLive.path = null;
            if (restore && P.member && state.subpaths.indexOf(P.member) < 0)
                state.subpaths.splice(Math.max(0, Math.min(state.subpaths.length, P.at)), 0, P.member);
            if (restore) {
                rebuildSignalSelect();
                rebuildScroller();
            }
        }
        // each listed morph's own path back into the drawing, the last lifted first so the places hold
        function morphRunPathsRelease(list) {
            for (const run of list.slice().reverse()) {
                const P = run.path;
                if (!P)
                    continue;
                run.path = null;
                if (P.member && state.subpaths.indexOf(P.member) < 0)
                    state.subpaths.splice(Math.max(0, Math.min(state.subpaths.length, P.at)), 0, P.member);
            }
        }
        // a morph's own path, from a shape in the drawing, which leaves the drawing while it is one
        function morphRunPathSet(run, sp, turn, mode) {
            const poly = morphPathFrom(sp),
                P = poly && morphPathBuild(poly.x, poly.y, poly.closed);
            if (!P)
                return false;
            P.turn = turn !== false;
            P.mode = mode === 'back' ? 'back' : 'along';
            P.member = sp;
            P.at = state.subpaths.indexOf(sp);
            if (P.at >= 0)
                state.subpaths.splice(P.at, 1);
            run.path = P;
            return true;
        }
        function morphPathOptions(turn, mode) {
            if (turn != null)
                state.morphPathTurn = !!turn;
            if (mode != null)
                state.morphPathMode = mode === 'back' ? 'back' : 'along';
            const P = morphLive.path;
            if (P) {
                P.turn = state.morphPathTurn !== false;
                P.mode = state.morphPathMode === 'back' ? 'back' : 'along';
            }
            morphWrite();
            morphBarSync();
            drawAll();
            scheduleSave();
            morphHistorySoon();
        }
        // the path as a dashed guide, with a dot where each shape is on it (the editor's, never a recording's)
        function drawMorphPath(w, h) {
            // the shared path, and each morph's own (EACH MORPH ITS OWN PATH)
            // A follower's own path is carried by its parent like the follower is, so the guide is drawn
            // where it is now (a moon's orbit round its planet, wherever the planet has got to).
            for (const run of morphRuns)
                if (run.path)
                    drawMorphPathOne(run.path, w, h, run.parent ? morphParentXform(run, morphLive.t) : null);
            if (morphLive.path)
                drawMorphPathOne(morphLive.path, w, h);
        }
        function drawMorphPathOne(P, w, h, PX) {
            const toPx = PX ? (x, y, w, h) => {
                const [u, v] = PX.at(x, y);
                return worldToPx(u, v, w, h);
            } : worldToPx;
            ctx.save();
            ctx.lineWidth = 1.25;
            ctx.setLineDash([3, 5]);
            ctx.strokeStyle = 'rgba(200,200,215,0.45)';
            ctx.beginPath();
            for (let i = 0; i < P.x.length; i++) {
                const q = toPx(P.x[i], P.y[i], w, h);
                if (i)
                    ctx.lineTo(q.x, q.y);
                else
                    ctx.moveTo(q.x, q.y);
            }
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(200,200,215,0.7)';
            const s0 = toPx(P.x[0], P.y[0], w, h);
            ctx.beginPath();
            ctx.arc(s0.x, s0.y, 3, 0, TAU);
            ctx.fill();
            ctx.restore();
        }

        // ── TRAILS (25 Oct 2026, Tom: "1,3") ──────────────────────────────────────────────
        // What a moving shape leaves behind, drawn under the shapes and in a recording:
        //   echoes  the pose at a few earlier moments, fainter the older, each in the shape's own
        //           fill and line (the morph and the effect included, so a shimmering shape leaves
        //           shimmering echoes);
        //   ribbon  the way its centre came, a tapering band as wide as the shape at its head.
        // `length` is how far back the trail reaches, up to 40% of a loop. A trail reaches back round
        // the loop only where the motion is a loop; where it jumps back (a two-key ramp, a line ridden
        // start to end) it begins at t = 0, so it never streaks across the jump.
        const MORPH_TRAILS = ['echoes', 'ribbon'],
            MORPH_ECHOES = 7;
        // a morph's own trail (EACH MORPH ITS OWN TRAIL), else the bar's
        function morphTrailOf(run) {
            return run && run.trail ? run.trail : { kind: state.morphTrail, len: state.morphTrailLen };
        }
        function morphTrailSpan(run) {
            const tr = morphTrailOf(run),
                L = tr.len != null ? +tr.len : 0.5;
            return 0.04 + 0.36 * Math.max(0, Math.min(1, L));
        }
        function morphLoops(run) {
            if (run.clip) // A MORPH THAT PLAYS ONCE does not come round
                return false;
            const P = morphPathOf(run);
            if (P)
                return P.closed || P.mode === 'back';
            return run.keys.length !== 2;
        }
        // the time `back` before t, or null where the motion does not reach back that far
        function morphTrailTime(run, t, back) {
            let u = t - back;
            if (u < 0) {
                if (!morphLoops(run))
                    return null;
                u += 1;
            }
            return u;
        }
        let _trailBuf = null;
        function morphTrailBuf(N) {
            if (!_trailBuf || _trailBuf.x.length !== N)
                _trailBuf = { x: new Float64Array(N), y: new Float64Array(N) };
            return _trailBuf;
        }
        // a pose's centre at time u, without building the pose: the path's point, or the keys'
        // centres blended (the blend is linear, and neither the lag nor an effect moves a centre)
        function morphCentreAt(run, u) {
            const c = morphCentreOwn(run, u),
                PX = morphParentXform(run, u); // ONE MORPH RIDING ANOTHER: the centre carried too
            if (!PX)
                return c;
            const [x, y] = PX.at(c.x, c.y);
            return { x, y };
        }
        function morphCentreOwn(run, u) {
            if (morphPathOf(run))
                return morphPathPlace(run, u);
            if (!run._centres || run._centres.length !== run.keys.length)
                run._centres = run.keys.map(k => run.exact ? exactCentre(k) : (() => {
                    let cx = 0,
                        cy = 0;
                    for (let i = 0; i < k.x.length; i++) {
                        cx += k.x[i];
                        cy += k.y[i];
                    }
                    return { x: cx / k.x.length, y: cy / k.x.length };
                })());
            const w = morphWeightsOf(morphRunT(run, u), run.keys.length, run); // EASING AND HOLDS
            let x = 0,
                y = 0;
            for (let k = 0; k < w.length; k++) {
                x += w[k] * run._centres[k].x;
                y += w[k] * run._centres[k].y;
            }
            return { x, y };
        }
        function drawMorphTrails(w, h) {
            if (!morphRuns.length)
                return;
            const t = morphLive.t,
                toPx = pagePxMap(w, h);
            ctx.save();
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            for (const run of morphRuns) {
                const kind = morphTrailOf(run).kind;
                if (!MORPH_TRAILS.includes(kind))
                    continue;
                const span = morphTrailSpan(run);
                const sp = morphTargetOf(run);
                if (!sp)
                    continue;
                const fillCol = state.showFills && sp.fill && sp.fill.color ? sp.fill.color : null,
                    fillA = sp.fill && sp.fill.opacity != null ? sp.fill.opacity : 1,
                    lineCol = sp.stroke || (fillCol ? null : 'rgba(212,160,82,1)'),
                    lw = lineWidthOf(sp, pagePx(w, h)),
                    dashed = !!(run.pens ? run.pens[0].d : lineStyleOf(sp).dash);
                linePen(ctx, kind === 'echoes' ? sp : null);
                if (kind === 'echoes') {
                    for (let k = MORPH_ECHOES; k >= 1; k--) {
                        const u = morphTrailTime(run, t, span * k / MORPH_ECHOES);
                        if (u == null)
                            continue;
                        const fu = morphShowFactor(run, u), // A CLIP SEEN ONLY WHEN IT PLAYS: an echo as seen then
                            g = morphOutlineAt(run, u, dashed), // an exact morph's echoes keep their corners
                            a = 0.6 * (1 - k / (MORPH_ECHOES + 1)) * (fu == null ? 1 : fu);
                        if (!g)
                            continue;
                        ctx.beginPath();
                        for (const R of [g, ...(g.holes || [])]) {
                            for (let i = 0; i < R.x.length; i++) {
                                const q = worldToPx(R.x[i], R.y[i], w, h);
                                if (i)
                                    ctx.lineTo(q.x, q.y);
                                else
                                    ctx.moveTo(q.x, q.y);
                            }
                            if (!run.open) // (a line's echo is a line)
                                ctx.closePath();
                        }
                        if (fillCol && !run.open) {
                            const C = run.cols ? morphFillAt(run, u) : null; // the colour it had then
                            ctx.globalAlpha = a * (C ? C.opacity : fillA);
                            ctx.fillStyle = C ? C.color : fillCol;
                            if (C && C.grad)
                                gradPour(ctx, C.grad, gradAfter(toPx, C.grad.m));
                            else
                                ctx.fill('evenodd');
                        }
                        const Q = run.pens ? morphPenAt(run, u) : null, // and the line
                            lg = Q ? Q.grad : sp.lineGrad;
                        if (lineCol && (Q ? Q.w : lw) > 0) {
                            ctx.globalAlpha = a;
                            const lk = Q ? morphPenned(run, u, Q) : sp;
                            ctx.lineWidth = Q ? Q.w * (morphPenPage(sp) ? pagePx(w, h) * morphWkAt(run, u) : 1) : lw;
                            ctx.strokeStyle = lg ? gradStroke(ctx, lg, toPx, lineCovers(morphBoxOf([g, ...(g.holes || [])]), ctx.lineWidth / pagePx(w, h))) : Q ? morphPenHex(Q) : lineCol;
                            linePen(ctx, lk, ctx.lineWidth);
                            if (ctx.lineWidth > 0)
                                ctx.stroke();
                            linePenOff(ctx, lk);
                        }
                    }
                } else {
                    // the head's width: twice the pose's mean distance from its centre, on screen
                    const O = run.exact ? exactDenseOf(run.pose || morphPoseExact(run, t)) : { x: sp.leafX, y: sp.leafY },
                        X = O.x,
                        Y = O.y,
                        N = X.length;
                    let cx = 0,
                        cy = 0;
                    for (let i = 0; i < N; i++) {
                        cx += X[i];
                        cy += Y[i];
                    }
                    cx /= N;
                    cy /= N;
                    let r = 0;
                    for (let i = 0; i < N; i++)
                        r += Math.hypot(X[i] - cx, Y[i] - cy);
                    r /= N;
                    const c0 = worldToPx(cx, cy, w, h),
                        c1 = worldToPx(cx + r, cy, w, h),
                        head = 2 * Math.hypot(c1.x - c0.x, c1.y - c0.y),
                        S = 48;
                    ctx.strokeStyle = fillCol || lineCol || 'rgba(212,160,82,1)';
                    let prev = null;
                    for (let k = S; k >= 0; k--) {
                        const u = morphTrailTime(run, t, span * k / S);
                        if (u == null) {
                            prev = null;
                            continue;
                        }
                        const c = morphCentreAt(run, u),
                            q = worldToPx(c.x, c.y, w, h);
                        if (prev) {
                            const f = 1 - k / S, // 0 at the tail, 1 at the head
                                fu = morphShowFactor(run, u);
                            ctx.globalAlpha = 0.5 * f * (fillCol ? fillA : 1) * (fu == null ? 1 : fu);
                            ctx.lineWidth = Math.max(0.5, head * 0.8 * f);
                            ctx.beginPath();
                            ctx.moveTo(prev.x, prev.y);
                            ctx.lineTo(q.x, q.y);
                            ctx.stroke();
                        }
                        prev = q;
                    }
                }
            }
            ctx.restore();
        }
        function morphSetTrail(kind, len) {
            if (kind != null)
                state.morphTrail = MORPH_TRAILS.includes(kind) ? kind : '';
            if (len != null)
                state.morphTrailLen = Math.max(0, Math.min(1, +len));
            morphBarSync();
            drawAll();
            scheduleSave();
            morphHistorySoon();
        }

        // what the page takes back (see the head of this file)
        return {
            morphAlignPlan, morphAlignNear, morphApplyPlan, morphAlign, MORPH_LAG_MAX, _morphTrig, morphTrigTable, morphSlowFT,
            morphFwd, morphInv, morphSpectra, morphFreqScale, morphLagTime, morphBlendSpectral, MORPH_STEPS,
            morphLadder, morphRuns, _morphReady, morphLive, morphRunning, morphWeights, morphBarSync, morphTargetOf,
            morphTarget, MORPH_NONE, morphPoseInto, morphWriteRun, morphNoteWritten, _morphAbsorbing, morphAbsorbEdits,
            morphUndoCarry, morphTakeEdit, morphWrite, morphClockStop, morphAbandon, _morphStaleGuard,
            morphCheckStale, morphPoseClone, morphKeep, morphExit, morphStop, morphTick, morphStopsPlayed,
            morphCameraFollow, morphViewOfBox, morphViewBox, morphStopGo, morphMembersOf, morphLeavesFine, morphLeafKeys, morphRunOf, morphRunsLive, morphDrawingsIn, morphDrawingGroup, morphNearest, morphTurnCentre, morphPiecesOf,
            morphPiecesPair, morphKeyMade, EXACT_LINE, exactLineEven, exactLineMatch, exactLineTurned, exactCut, exactClosed, morphLineKeys, morphKindOf, morphOneKind, morphShutKey, morphShuts, morphOpenAt, morphDrawingsStart, morphLiveStart, MORPH_FX, fxHash, fxSmooth,
            morphApplyFx, morphSetFx, MORPH_EASES, MORPH_BACK, morphBezierEase, morphBezierOk, morphEase,
            morphKeyTimes, morphTimesOk, morphEasesOk, morphStretchOf, morphWarp, morphWeightsOf, morphWarpOf,
            MORPH_KEY_GAP, morphKeyTimeClamp, morphSetKeyTime, morphSetStepEase, morphEvenTimes, morphSetTiming,
            exactThree, exactRingOk, exactKeyOf, exactKeyCopy, exactTangentLen, exactSplitOne, exactDenseOf, exactCentre, exactArea,
            exactReverse, exactRepair, exactRoll, exactWalk, exactEven, exactMirror, EXACT_STEPS, exactWalker, exactMatch, exactMove,
            exactBakeRounds, exactTurns, exactPaired, exactRowBetween, exactSplitAt, exactSameDrawing, morphExactKeys, morphExactCurved, exactTangents,
            exactIsSmooth, morphExactSmooth, morphPoseExact, morphHolesSave, morphHolesLoad, morphAffineOf,
            HOLE_SEEN, exactAlike, exactBlend, exactCarry, exactInside, exactPlaceIn, morphHoleDrawn, morphHoleKey,
            morphHoleOpen, HOLE_STEPS, HOLE_WALL, morphHolesRoom, morphRingPlaces, morphRoomAt, ringsCrossed, ringWithin, ringsTouch,
            exactOwn, baseOwn, pushSlots, pushHomes, pushedLeaves, morphKeysNew, morphPushKeys, pushSpot, morphPushStart, morphPushCount, morphWriteLeaves, morphLeavesGiven,
            morphLeavesTurn, morphPushEdit, morphTurnOf, morphPushAdd, morphPushedKeys, morphAsDrawn, n9s, keySaved, morphPushSave, morphKeySave, morphKeysTake, morphPushTake,
            morphHolesBlend, morphHolesOf, morphHolesPair, morphHolesAt, morphHolesTake, morphHoleRingsAt, morphPoseKey,
            morphWriteExact, morphExactCubics, exactPathD, morphHoledCubics, morphCubicRings, cubicsToPathD,
            morphOutlineAt, drawShapeDrawingOn, MORPH_PATH_M, morphPathFrom, morphPathBuild, morphPathS, morphPathAt,
            morphPathOf, morphPathPlace, morphPlace, MORPH_MOTIONS, MORPH_MOTION_PIVOTS, MORPH_MOTION_ALONG,
            morphMotionOk, morphMotionSize, morphShapeBox, spCopyXform, morphRand, morphVaryMotion, morphEmitMap,
            morphEmitExpand, morphEmitRuns, morphMotionOntoBox, morphMotionOnto, morphOntoLink, morphOntoRefresh,
            morphMotionSet, morphFallAt, morphMotionXform, morphGravity, morphWind, morphMotionMap, morphClipP,
            morphClipOk, MORPH_SHOWS, MORPH_FADE, MORPH_DRAW_FILL, MORPH_IN, MORPH_OUT, morphClipEdge, morphClipNorm,
            morphClipIO, MORPH_CLIP_PRESETS, morphClipPresetOf, morphClipOut, morphShowFactor, morphDrawFactor,
            morphDrawFill, morphCameraOk, morphCameraAt, morphStopsOk, morphStopCrossed, morphBeatsOk,
            morphBeatSpans, morphStopBefore, morphRunT, _lin, _srgb, morphColOf, morphColsOf, morphColourAt, morphFrameOf, morphGradKeys, morphGradsOf, morphFillAt, morphKeyMoved, morphOnes, morphEffsOf, morphEffAt, morphFillSet, morphPensOf, morphDashesTogether, morphPensTold, morphPenPage,
            morphPenAt, morphPenHex, morphHeadHex, morphPenGive, morphPenned, morphPenSet, morphPenGrads, morphPenFills, morphBoxOf, morphWkAt, morphWritePen,
            morphApplyPath, morphBareCentre, MORPH_FOLLOW, MORPH_SPRING_N, morphParentXform, morphMotionSig,
            morphSpringXform, morphLookTurn, morphSetLook, morphParentXformTight, morphParentRigid, morphFollowsLoop,
            morphSetParent, morphSetPath, morphPathRelease, morphRunPathsRelease, morphRunPathSet, morphPathOptions,
            drawMorphPath, drawMorphPathOne, MORPH_TRAILS, MORPH_ECHOES, morphTrailOf, morphTrailSpan, morphLoops,
            morphTrailTime, _trailBuf, morphTrailBuf, morphCentreAt, morphCentreOwn, drawMorphTrails, morphSetTrail
        };
};
