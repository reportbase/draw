// picture-trace.js: a picture as coloured shapes. pictureSvg(d, w, h, o) takes its pixels (four bytes each, as a canvas
// gives them) and hands back { svg, colours, shapes }: an SVG with a path a shape, for the exact importer (parseSvgExact,
// in draw.html) to read like any other file.
// ============================================================================
// (28 Dec 2026, Tom: "yes, start on tracing pictures".) Until now a picture came in as one outline, what was darker than
// some brightness and what was not. Its colours are shapes now, each to be moved and pushed like any other.
//
// ITS COLOURS are found where it is flat. At an edge the pixels are a mix of the two sides, and white beside black would
// give greys nobody drew; so a pixel that lies between its neighbours has no say in what the colours are, and is put with
// the nearer of the colours that lie flat beside it.
//
// AN AREA OF ONE COLOUR IS A SHAPE, drawn whole: what lies inside it is drawn over it and is not cut out of it. So an eye
// that is moved leaves a face behind it. Only where the inside is what is outside as well (the middle of an O, a ring) is
// it a hole. Two areas side by side would let the page through in a hair's breadth between them, each covering its half
// of the pixels there; so the one drawn first goes on a little under the other.
//
// WHERE AN EDGE LIES is read from the mix: a pixel seven tenths one colour and three tenths the other has the edge seven
// tenths of the way over. The outline is followed and fitted with corners and curves as a letter's is (ringsOf and fitRing,
// in svg-words.js).
//
// Outlines are followed on the picture drawn larger, so that a line two pixels wide has a middle. o.most is the most colours
// it may have, 16 if not said; a picture with more is taken for a photograph, and comes out as a poster of it.
//
// A classic script with one global, after svg-words.js. It reads neither the page nor the editor.

const pictureSvg = (() => {
    const lab = (() => { // sRGB bytes to Oklab, where a distance is about as far as it looks
        const lin = Float64Array.from({ length: 256 }, (_, i) => i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4);
        return (r, g, b, out, i) => {
            const R = lin[r],
                G = lin[g],
                B = lin[b],
                l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B),
                m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B),
                s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
            out[i] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
            out[i + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
            out[i + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
        };
    })();
    const NONE = 255, // the colour of what is clear
        MANY = 600; // the shapes a picture may come out as before its letters are put together, and then what is small is let go

    // LETTERS PUT TOGETHER (28 Dec 2026, Tom: "yes, fix the missing letters first"). A page of text is thousands of areas, and
    // to come under MANY what was small went, the i, l, t and r of every word first. In a picture of so many, the letters of a word
    // are one shape: small areas of one colour on one ground with nothing in them, side by side or one a dot over the other.
    // A picture of fewer keeps every letter a shape of its own.
    // `order` as drawn in, the areas of it in groups out, as many as there are shapes, in the order they are drawn.
    function lettering(A, order, scale) {
        const small = order.filter(i => {
            const a = A[i],
                W = a.x1 - a.x0 + 1,
                H = a.y1 - a.y0 + 1;
            return a.in != null && !a.filter && H <= 60 * scale && W <= 160 * scale && ![...a.has].some(b => !A[b].hole) && !(H <= 3 * scale && W > 12 * scale); // (that is a rule)
        }).sort((a, b) => A[a].x0 - A[b].x0);
        const head = Int32Array.from({ length: A.length }, (_, i) => i),
            of = i => {
                while (head[i] !== i)
                    i = head[i] = head[head[i]];
                return i;
            };
        small.forEach((i, n) => {
            const a = A[i],
                H = a.y1 - a.y0 + 1;
            for (let m = n + 1; m < small.length && A[small[m]].x0 <= a.x1 + 18 * scale; m++) {
                const b = A[small[m]],
                    h = b.y1 - b.y0 + 1,
                    beside = Math.min(a.y1, b.y1) >= Math.max(a.y0, b.y0) && b.x0 - a.x1 <= 0.3 * Math.max(H, h),
                    [up, low] = a.y0 < b.y0 ? [a, b] : [b, a],
                    dot = b.x0 <= a.x1 && up.y1 < low.y0 && low.y0 - up.y1 <= 0.42 * (low.y1 - low.y0 + 1) && up.y1 - up.y0 < 0.4 * (low.y1 - low.y0 + 1);
                if (a.k === b.k && a.in === b.in && (beside || dot))
                    head[of(small[m])] = of(i);
            }
        });
        const by = new Map();
        for (const i of order) // (a word is drawn where the largest of it was)
            by.has(of(i)) ? by.get(of(i)).push(i) : by.set(of(i), [i]);
        return [...by.values()];
    }

    // The colours, and whether the picture ran out of them (a photograph has no few of its own). `flat` says of a pixel 2
    // where it is like all its neighbours, 1 where it only does not lie between two of them (a thin line), 0 at an edge
    function coloursOf(d, L, flat, n, most, apart) {
        const bins = new Map();
        let all = 0;
        for (let i = 0; i < n; i++) {
            if (!flat[i])
                continue;
            const k = (d[4 * i] >> 2) << 12 | (d[4 * i + 1] >> 2) << 6 | d[4 * i + 2] >> 2;
            let b = bins.get(k);
            if (!b)
                bins.set(k, b = { n: 0, thin: 0, c: [0, 0, 0] });
            b[flat[i] === 2 ? 'n' : 'thin']++;
            for (let j = 0; j < 3; j++)
                b.c[j] += L[3 * i + j];
            all++;
        }
        const B = [...bins.values()].map(b => ({ n: b.n, thin: b.thin, c: b.c.map(v => v / (b.n + b.thin)) })).sort((a, b) => b.n - a.n || b.thin - a.thin).slice(0, 3000);
        if (!B.length)
            return { P: [], full: false };
        const off = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2,
            C = [B[0].c.slice()],
            near = B.map(b => off(b.c, C[0])),
            around = B.map(b => {
                const s = { n: 0, thin: 0 };
                for (const q of B)
                    if (off(q.c, b.c) < Math.min(0.0009, apart * apart / 4)) {
                        s.n += q.n;
                        s.thin += q.thin;
                    }
                return s;
            });
        let full = false;
        for (;;) { // the next is where most of the picture is worst served, as long as that is a colour apart
            let at = -1,
                worst = 0;
            B.forEach((b, i) => {
                if (near[i] < apart * apart)
                    return;
                const few = Math.max(4, all * 0.0002),
                    s = around[i],
                    v = Math.sqrt(s.n + s.thin) * near[i];
                if (v > worst && (s.n >= few || s.n + s.thin >= (near[i] > 0.0144 ? 0.4 : 2) * few)) {
                    worst = v;
                    at = i;
                }
            });
            if (at < 0)
                break;
            if (C.length >= most) {
                full = true;
                break;
            }
            C.push(B[at].c.slice());
            B.forEach((b, i) => near[i] = Math.min(near[i], off(b.c, C[C.length - 1])));
        }
        for (let round = 0; round < 8; round++) {
            const S = C.map(() => [0, 0, 0, 0]);
            for (const b of B) {
                let k = 0;
                C.forEach((c, i) => k = off(b.c, c) < off(b.c, C[k]) ? i : k);
                if (!full && off(b.c, C[k]) > 0.0025) // (one of few colours is itself, and not the mean of it and its strays)
                    continue;
                const m = b.n + 0.1 * b.thin;
                S[k][3] += m;
                for (let j = 0; j < 3; j++)
                    S[k][j] += m * b.c[j];
            }
            S.forEach((s, i) => s[3] && (C[i] = s.slice(0, 3).map(v => v / s[3])));
        }
        // (two that have come together are one)
        return { P: C.filter((c, i) => !C.slice(0, i).some(q => off(q, c) < 0.6 * apart * apart)), full };
    }

    // the picture z times as large, each pixel's four bytes (the cubic B-spline, which evens out
    // the steps along an edge; a curve through every pixel would keep them)
    function larger(d, w, h, z) {
        if (z === 1)
            return d;
        const W = w * z,
            H = h * z,
            A = new Float32Array(4 * w * h),
            M = new Float32Array(4 * W * h),
            out = new Uint8ClampedArray(4 * W * H),
            on = Array.from({ length: z }, (_, k) => { // the four pixels about it, how much of each
                const f = (k + 0.5) / z - 0.5,
                    a = Math.floor(f),
                    t = f - a;
                return [a - 1, [(1 - t) ** 3 / 6, (4 - 6 * t * t + 3 * t ** 3) / 6, (1 + 3 * t + 3 * t * t - 3 * t ** 3) / 6, t ** 3 / 6]];
            });
        for (let i = 0; i < 4 * w * h; i += 4) { // (a colour counts for as much as there is of it)
            A[i + 3] = d[i + 3];
            for (let j = 0; j < 3; j++)
                A[i + j] = d[i + j] * d[i + 3] / 255;
        }
        for (let y = 0; y < h; y++)
            for (let X = 0; X < W; X++) {
                const [a, q] = on[X % z],
                    x = (X / z | 0) + a;
                for (let k = 0; k < 4; k++) {
                    const i = 4 * (y * w + Math.max(0, Math.min(w - 1, x + k)));
                    for (let j = 0; j < 4; j++)
                        M[4 * (y * W + X) + j] += q[k] * A[i + j];
                }
            }
        for (let Y = 0; Y < H; Y++) {
            const [a, q] = on[Y % z],
                y = (Y / z | 0) + a,
                [r0, r1, r2, r3] = [0, 1, 2, 3].map(k => 4 * W * Math.max(0, Math.min(h - 1, y + k))),
                [q0, q1, q2, q3] = q;
            for (let i = 0, o = 4 * Y * W; i < 4 * W; i += 4, o += 4) {
                const v = q0 * M[r0 + i + 3] + q1 * M[r1 + i + 3] + q2 * M[r2 + i + 3] + q3 * M[r3 + i + 3],
                    full = Math.max(1, Math.min(255, v));
                for (let j = 0; j < 3; j++)
                    out[o + j] = (q0 * M[r0 + i + j] + q1 * M[r1 + i + j] + q2 * M[r2 + i + j] + q3 * M[r3 + i + j]) * 255 / full;
                out[o + 3] = v;
            }
        }
        return out;
    }

    // a ring with each point the mean of those about it (as far as s, by a bell), and what that shrank it by put back
    function evened(R, s) {
        const n = R.length,
            m = Math.min(Math.ceil(2.5 * s), n >> 3);
        if (m < 1)
            return R;
        const g = Array.from({ length: m + 1 }, (_, i) => Math.exp(-i * i / (2 * s * s))),
            sum = g.reduce((a, v) => a + v) * 2 - g[0],
            once = Q => Q.map((q, i) => [0, 1].map(c => {
                let v = q[c] * g[0];
                for (let k = 1; k <= m; k++)
                    v += g[k] * (Q[(i + k) % n][c] + Q[(i - k + n) % n][c]);
                return v / sum;
            })),
            a = once(R),
            b = once(a);
        return a.map((q, i) => [2 * q[0] - b[i][0], 2 * q[1] - b[i][1]]);
    }

    // The inner loops of `shadows`, on their own so that they run fast. A picture of w by h softened by a bell r wide, which ends
    // R away: it is told by where what is softened changes, and that is at an outline.
    function softened(a, W, H, R, r) {
        const soft = Float64Array.from({ length: 2 * R + 1 }, (_, q) => Math.exp(-((q - R) ** 2) / (2 * r ** 2)));
        for (let q = 1; q <= 2 * R; q++)
            soft[q] += soft[q - 1];
        const all = soft[2 * R],
            run = new Float64Array(Math.max(W, H) + 1);
        for (const [one, other, go, turn] of [[H, W, 1, W], [W, H, W, 1]]) {
            const b = new Float32Array(W * H);
            for (let p = 0; p < one; p++) {
                let was = 0,
                    any = false;
                for (let q = 0; q < other; q++) {
                    const v = a[p * turn + q * go],
                        by = v - was;
                    if (by > 1e-6 || by < -1e-6) {
                        was = v;
                        any = true;
                        const end = Math.min(other, q + R);
                        for (let z = Math.max(0, q - R); z < end; z++)
                            b[p * turn + z * go] += by * soft[z - q + R] / all;
                        run[end] += by;
                    }
                }
                if (any)
                    for (let q = 0, s = 0; q < other; q++) {
                        s += run[q];
                        run[q] = 0;
                        b[p * turn + q * go] += s;
                    }
                run[other] = 0;
            }
            a = b;
        }
        return a;
    }
    // how much there is at a place, of what is softened on a grid of f pixels a step
    function shareAt({ a, W, H, f, left, top, pad }, x, y) {
        const u = (x - left + 0.5) / f + pad - 0.5,
            v = (y - top + 0.5) / f + pad - 0.5;
        if (!(u >= 0 && v >= 0 && u < W - 1 && v < H - 1))
            return 0;
        const i = u | 0,
            j = v | 0,
            q = j * W + i,
            s = u - i,
            t = v - j;
        return (1 - t) * ((1 - s) * a[q] + s * a[q + 1]) + t * ((1 - s) * a[q + W] + s * a[q + W + 1]);
    }
    // and moved by X and Y, how like it is to what is missing at some places: the sums of the one by the other, and by itself
    function fitted(G, { x, y, m, length }, X, Y, out) {
        let ab = 0,
            bb = 0;
        for (let k = 0; k < length; k++) {
            const b = shareAt(G, x[k] - X, y[k] - Y);
            ab += b * m[k];
            bb += b * b;
        }
        out[0] = ab;
        out[1] = bb;
    }

    // ── SHADOWS ──
    // What lies about a thing and is a little darker, or tinted, the nearer to it: is it the thing's own outline, moved and
    // blurred? `list` is the ground, what hangs together with it and has no edge in it. For each thing on it the move, the blur
    // and the strength are found that leave the least over; and then again, the others' shadows taken off, since they run into
    // each other. Returns the ground's colour, what colour it is at each pixel with the shadows on it, and the shadows; null
    // where there are none.
    function shadows(d, w, h, list, not) {
        const n = w * h,
            beside = i => [i % w ? i - 1 : i, i % w < w - 1 ? i + 1 : i, i >= w ? i - w : i, i < n - w ? i + w : i],
            LIT = [0.299, 0.587, 0.114],
            lit = c => LIT[0] * c[0] + LIT[1] * c[1] + LIT[2] * c[2],
            sum = i => d[4 * i] + d[4 * i + 1] + d[4 * i + 2];
        // a JPEG goes up and down where a shadow only goes one way; and it keeps how light a pixel is better than its hue
        let one = 0,
            back = 0;
        for (const i of list)
            if (i % w && i % w < w - 1) {
                const a = sum(i) - sum(i - 1),
                    b = sum(i + 1) - sum(i);
                if (a && b)
                    a * b > 0 ? one++ : back++;
            }
        const ripple = back > 0.13 * (one + back),
            nearly = o => Math.hypot(...o) < 20 || ripple && Math.abs(lit(o)) < 14 && Math.hypot(...o) < 50,
            same = (o, least) => Math.hypot(...o) < least || ripple && Math.abs(lit(o)) < 8 && Math.hypot(...o) < 32;
        if (one + back < 40)
            return null;
        // (a white card on white has only its shadow for an edge, and may be joined to the ground where that is faint: the
        // least step parts them. What was part of the shadow comes back to it below.)
        const of = new Uint8Array(n),
            grounds = [];
        for (const i of list) {
            const [l, r, u, v] = beside(i),
                bend = (a, b) => [0, 1, 2].map(j => Math.abs(d[4 * a + j] + d[4 * b + j] - 2 * d[4 * i + j])),
                even = ripple ? c => lit(c) < 6 : c => Math.max(...c) < 3;
            of[i] = even(bend(l, r)) && even(bend(u, v)) ? 1 : 0;
        }
        const together = into => { // what of the list hangs together, of those that `of` has a 1 for
            for (const i0 of list) {
                if (!of[i0])
                    continue;
                const all = [i0];
                of[i0] = 0;
                for (let q = 0; q < all.length; q++)
                    for (const j of beside(all[q]))
                        if (of[j]) {
                            of[j] = 0;
                            all.push(j);
                        }
                if (all.length > 0.1 * list.length && all.length >= 400)
                    into.push(all);
            }
            into.sort((a, b) => b.length - a.length);
        };
        together(grounds);
        // (and by the light: a card lighter than the ground is no part of a shadow darker than it, nor the other way about)
        const sides = [];
        if (ripple) {
            const many = new Float32Array(257),
                light = i => Math.round(lit([d[4 * i], d[4 * i + 1], d[4 * i + 2]]));
            for (const i of list)
                many[light(i)]++;
            const l = many.indexOf(Math.max(...many));
            for (const way of [1, -1]) {
                for (const i of list)
                    of[i] = way * (light(i) - l) < 4 ? 1 : 0;
                const found = [];
                together(found);
                if (found.length && found[0].length < 0.95 * list.length)
                    sides.push(found[0]);
            }
        }
        let best = null; // (a JPEG's ripple parts things that are one, and a small steep shadow is all steps: it is tried whole too)
        for (const all of ripple ? [list, ...grounds.slice(0, 1), ...sides] : [...grounds.slice(0, 3), list]) {
            const S = shadowsOn(all);
            if (S && (!best || S.found.length > best.found.length || S.found.length === best.found.length && S.over < best.over))
                best = S;
            if (best && !ripple)
                break;
        }
        return best;

        function shadowsOn(list) {
            const said = new Map(),
                g = [0, 0, 0];
            for (const i of list) {
                const k = d[4 * i] >> 1 << 14 | d[4 * i + 1] >> 1 << 7 | d[4 * i + 2] >> 1;
                said.set(k, (said.get(k) || 0) + 1);
            }
            const [most] = [...said].reduce((a, b) => b[1] > a[1] ? b : a);
            let m0 = 0;
            for (const i of list)
                if (Math.abs((d[4 * i] >> 1) - (most >> 14)) < 2 && Math.abs((d[4 * i + 1] >> 1) - (most >> 7 & 127)) < 2 && Math.abs((d[4 * i + 2] >> 1) - (most & 127)) < 2) {
                    m0++;
                    for (let j = 0; j < 3; j++)
                        g[j] += d[4 * i + j];
                }
            for (let j = 0; j < 3; j++)
                g[j] = Math.round(g[j] / m0);
            const off = i => Math.max(Math.abs(d[4 * i] - g[0]), Math.abs(d[4 * i + 1] - g[1]), Math.abs(d[4 * i + 2] - g[2]));
            let soft = 0;
            for (const i of list)
                soft += off(i) > 3;
            if (m0 < 0.35 * list.length || soft < 40)
                return null;
            // the things on it (not what it is itself on), and to each the ground it is nearest to
            const whose = new Int32Array(n).fill(-2), // -1 the ground, else which thing
                near = new Int32Array(n).fill(-1),
                T = [];
            const box = [w, h, 0, 0],
                wider = (b, i) => {
                    const x = i % w,
                        y = i / w | 0;
                    b[0] = Math.min(b[0], x);
                    b[1] = Math.min(b[1], y);
                    b[2] = Math.max(b[2], x);
                    b[3] = Math.max(b[3], y);
                };
            for (const i of list) {
                whose[i] = -1;
                wider(box, i);
            }
            const its = new Int16Array(n).fill(-1), // which thing a pixel is still taken for a part of
                had = new Int32Array(n), // (two lists of pixels, used again and again)
                from = new Int32Array(n),
                part = new Float32Array(n).fill(-1), // (for one thing at a time) how much of a pixel is its
                spot = [0, 0, 0];
            let now = [],
                cast = [], // the shadows there turn out to be
                casting = []; // the others that have a shadow
            for (let i0 = 0; i0 < n; i0++) {
                if (whose[i0] !== -2)
                    continue;
                const all = [i0],
                    b = [w, h, 0, 0];
                whose[i0] = T.length;
                for (let q = 0; q < all.length; q++) {
                    wider(b, all[q]);
                    for (const j of beside(all[q]))
                        if (whose[j] === -2) {
                            whose[j] = T.length;
                            all.push(j);
                        }
                }
                if (all.length >= 40 && !(b[0] < box[0] && b[1] < box[1] && b[2] > box[2] && b[3] > box[3])) {
                    for (const i of all) {
                        near[i] = its[i] = T.length;
                        now.push(i);
                    }
                    T.push({ all, mine: [], k: T.length });
                } else
                    for (const i of all)
                        whose[i] = -3;
            }
            for (let r = 1; r < 100 && now.length; r++) {
                const then = [];
                for (const i of now)
                    for (const j of beside(i))
                        if (near[j] < 0 && whose[j] === -1) {
                            near[j] = near[i];
                            T[near[i]].mine.push(j);
                            then.push(j);
                        }
                now = then;
            }

            // the ground with the shadows on it, and a pixel without those that are not of thing `me`
            const covers = (s, i) => {
                    const x = i % w - s.box[0],
                        y = (i / w | 0) - s.box[1];
                    return x < 0 || y < 0 || x >= s.W || y >= s.H ? 0 : s.much[y * s.W + x];
                },
                shaded = i => cast.some(on => covers(on, i) > 0.012),
                at = i => {
                    let c = g;
                    for (const on of cast) {
                        const a = covers(on, i);
                        if (a)
                            c = c.map((v, j) => v + a * (on.c[j] - v));
                    }
                    return c;
                },
                without = (i, c = spot) => { // (said in c, which is the same three numbers every time if not given)
                    for (let j = 0; j < 3; j++)
                        c[j] = d[4 * i + j];
                    for (const { on } of casting) {
                        const a = covers(on, i);
                        if (a > 0.004 && a < 0.9)
                            for (let j = 0; j < 3; j++)
                                c[j] = (c[j] - a * on.c[j]) / (1 - a);
                    }
                    return c;
                };

            // the shadow of one thing: whether there is one
            const shadowOf = me => {
                casting = T.filter(t => t.on && t !== me);
                const { mine, on: again } = me, // (again: it is nearly right already)
                    inner = (list, of, k) => { // those with all about them of the kind too, put in `had`: how many
                        let m = 0;
                        for (let q = 0; q < list.length; q++) {
                            const i = list[q],
                                x = i % w;
                            if (of[i] === k && of[x ? i - 1 : i] === k && of[x < w - 1 ? i + 1 : i] === k && of[i >= w ? i - w : i] === k && of[i < n - w ? i + w : i] === k)
                                had[m++] = i;
                        }
                        return m;
                    };
                let { best, core, much, V } = me, // (much: how much of each pixel of the core is its, in the core's order)
                    last = best ? 1 : 0, // in the last rounds that is less than 1 at its edge
                    less = 9e9;
                for (let round = 0; ; round++) {
                    if (last) {
                        for (let m = 0; m < core.length; m++)
                            part[core[m]] = much ? much[m] : 1;
                        let many = inner(core, part, 1);
                        const under = [0, 0, 0],
                            u = [0, 0, 0];
                        for (let m = 0; m < core.length; m++)
                            part[core[m]] = -1;
                        for (let m = 0; m < many; m++) {
                            part[had[m]] = 1;
                            from[m] = had[m];
                        }
                        for (let q = 0, r = 0, end = many; r < 4 && q < many; q++) {
                            const i = had[q];
                            for (let way = part[i - 1] >= 0 && part[i + 1] >= 0 && part[i - w] >= 0 && part[i + w] >= 0 ? 4 : 0; way < 4; way++) { // (most are well inside)
                                const j = way === 0 ? i % w ? i - 1 : i : way === 1 ? i % w < w - 1 ? i + 1 : i : way === 2 ? i >= w ? i - w : i : i < n - w ? i + w : i;
                                if (part[j] >= 0)
                                    continue;
                                const b = best.a * best.at(j % w - best.x, (j / w | 0) - best.y),
                                    p = without(j);
                                for (let k = 0; k < 3; k++) {
                                    under[k] = g[k] - V[k] * b;
                                    u[k] = d[4 * from[q] + k] - under[k];
                                    p[k] -= under[k];
                                }
                                const byLight = ripple && Math.abs(lit(u)) > 25,
                                    alike = a => byLight ? lit(a) * lit(u) + 0.05 * (a[0] * u[0] + a[1] * u[1] + a[2] * u[2]) : a[0] * u[0] + a[1] * u[1] + a[2] * u[2],
                                    t = alike(p) / (alike(u) || 1);
                                part[j] = t > 0.93 ? 1 : t < 0.07 ? 0 : t;
                                had[many] = j;
                                from[many++] = from[q];
                            }
                            if (q === end - 1) {
                                r++;
                                end = many;
                            }
                        }
                        let some = 0;
                        core = new Int32Array(many);
                        much = new Float32Array(many);
                        for (let m = 0; m < many; m++) {
                            const i = had[m];
                            if (part[i] > 0) {
                                core[some] = i;
                                much[some++] = part[i];
                            }
                            part[i] = -1;
                        }
                        core = core.subarray(0, some);
                        much = much.subarray(0, some);
                    } else // (its outline is a pixel further in: the pixels at an edge are neither's)
                        core = had.slice(0, inner(me.all, its, me.k));
                    if (core.length < 25)
                        return false;
                    const step = Math.max(1, mine.length / 1800),
                        many = Math.ceil(mine.length / step),
                        some = { length: 0, x: new Float64Array(many + 1), y: new Float64Array(many + 1), m: new Float64Array(many + 1) },
                        gone = new Float64Array(3 * many + 3);
                    V = [0, 0, 0];
                    for (let q = 0; q < mine.length; q += step) {
                        const i = mine[q | 0],
                            c = without(i),
                            m = some.length++;
                        some.x[m] = i % w;
                        some.y[m] = i / w | 0;
                        for (let j = 0; j < 3; j++)
                            gone[3 * m + j] = g[j] - c[j];
                        if (Math.max(Math.abs(gone[3 * m]), Math.abs(gone[3 * m + 1]), Math.abs(gone[3 * m + 2])) > 3)
                            for (let j = 0; j < 3; j++)
                                V[j] += gone[3 * m + j];
                    }
                    const long = Math.hypot(...V);
                    if (!long)
                        return false;
                    V = V.map(v => v / long);
                    const light = ripple && Math.abs(lit(V)) > 0.3 ? LIT.map(v => v / lit(V)) : V; // (what a pixel has of the shadow)
                    let total = 0;
                    for (let m = 0; m < some.length; m++) {
                        some.m[m] = light[0] * gone[3 * m] + light[1] * gone[3 * m + 1] + light[2] * gone[3 * m + 2];
                        total += some.m[m] ** 2;
                    }
                    // its outline blurred, on a grid as coarse as the blur lets it be; read anywhere
                    const b = [w, h, 0, 0];
                    for (let m = 0; m < core.length; m++)
                        wider(b, core[m]);
                    const coarse = new Map();
                    const blurred = r => {
                        const f = Math.max(1, Math.floor(r / 2)),
                            R = Math.ceil(3.2 * r / f),
                            pad = R + 2,
                            W = Math.ceil((b[2] - b[0] + 1) / f) + 2 * pad,
                            H = Math.ceil((b[3] - b[1] + 1) / f) + 2 * pad;
                        let a = new Float32Array(W * H);
                        if (!coarse.has(f)) { // (on a grid of its own first, with nothing about it, which any blur read as coarsely can start from)
                            const over = Math.ceil((b[2] - b[0] + 1) / f),
                                c = new Float32Array(over * Math.ceil((b[3] - b[1] + 1) / f)),
                                one = 1 / (f * f);
                            for (let m = 0; m < core.length; m++) {
                                const i = core[m],
                                    y = i / w | 0;
                                c[((y - b[1]) / f | 0) * over + ((i - y * w - b[0]) / f | 0)] += much ? much[m] * one : one;
                            }
                            coarse.set(f, [c, over]);
                        }
                        const [c, over] = coarse.get(f);
                        for (let q = 0, y = pad; q < c.length; q += over, y++)
                            a.set(c.subarray(q, q + over), y * W + pad);
                        a = softened(a, W, H, R, r / f);
                        const G = { a, W, H, f, left: b[0], top: b[1], pad },
                            read = (x, y) => shareAt(G, x, y);
                        read.G = G;
                        return read;
                    };
                    const before = best,
                        ab = [0, 0];
                    best = { e: 9e9, x: before ? before.x : 0, y: before ? before.y : 0 };
                    const tried = (at, X, Y) => {
                        fitted(at.G, some, X, Y, ab);
                        return { e: ab[1] && ab[0] > 0 ? total - ab[0] * ab[0] / ab[1] : 9e9, a: ab[1] ? ab[0] / ab[1] : 0, x: X, y: Y };
                    };
                    const attempt = r => {
                        const at = blurred(r),
                            test = (X, Y) => ({ ...tried(at, X, Y), r, at });
                        let q = test(best.x, best.y);
                        for (let go = Math.max(1, 2 ** Math.round(Math.log2(Math.max(1, r)))); go > 0.2; go /= 2)
                            for (let k = 0, back = null; k < 12; k++) { // (where it came from was not as good)
                                let p = null;
                                for (const [X, Y] of [[go, 0], [-go, 0], [0, go], [0, -go]]) {
                                    if (back && back[0] === X && back[1] === Y)
                                        continue;
                                    const t = test(q.x + X, q.y + Y);
                                    if (!p || t.e < p.e)
                                        p = t;
                                }
                                if (p.e >= q.e)
                                    break;
                                back = [q.x - p.x, q.y - p.y];
                                q = p;
                            }
                        if (q.e < best.e)
                            best = q;
                    };
                    (before ? (again ? [1] : [0.75, 1, 1.3]).map(v => v * before.r) : [1, 1.5, 2.2, 3.3, 5, 7.5, 11, 16, 24, 34]).forEach(attempt);
                    for (const by of again ? [1.06, 1.03] : last ? [1.1, 1.05, 1.025] : [1.15])
                        for (const r of [best.r * by, best.r / by])
                            attempt(r);
                    if (best.a < 3 || best.e > 0.5 * total || best.r > 60)
                        return false;
                    if (last) {
                        if (last++ < (again ? 2 : 4) && best.e < 0.9 * less) {
                            less = best.e;
                            continue;
                        }
                        // (a move that makes next to no difference is none)
                        const { e } = best;
                        for (const none of [{ x: 0 }, { y: 0 }]) {
                            const p = tried(best.at, none.x ?? best.x, none.y ?? best.y);
                            if (p.e < 1.04 * e + 0.02 * some.length)
                                best = { ...best, ...p };
                        }
                        me.good = best.e < 0.08 * total || best.e < some.length;
                        break;
                    }
                    // where a shadow is steep it was taken for part of the thing: what is just as the shadow has it there is the
                    // ground's, from the outside in, and the rest is tried again
                    const go = mine.filter(i => beside(i).some(j => its[j] === me.k));
                    let more = 0;
                    while (go.length)
                        for (const j of beside(go.pop())) {
                            if (its[j] !== me.k)
                                continue;
                            const b = best.a * best.at(j % w - best.x, (j / w | 0) - best.y),
                                p = without(j);
                            if (b < 3 || !same(V.map((v, k) => g[k] - v * b - p[k]), 14))
                                continue;
                            its[j] = -1;
                            mine.push(j);
                            go.push(j);
                            more++;
                        }
                    if (more < 0.002 * me.all.length + 3 || round > 6)
                        last = 1;
                }
                // as strong as it must be for its colour to be one: black, where that will do
                const by = V.map(v => v * best.a),
                    strong = Math.max(...by.map((v, j) => v > 0 ? v / Math.max(1, g[j]) : -v / Math.max(1, 255 - g[j])));
                if (strong > 1.15)
                    return false;
                const wide = 3.2 * best.r + 2,
                    b = [w, h, 0, 0];
                for (const i of core)
                    wider(b, i);
                const reach = [b[0] + best.x - wide, b[1] + best.y - wide, b[2] + best.x + wide, b[3] + best.y + wide]
                        .map((v, k) => Math.max(0, Math.min(k % 2 ? h - 1 : w - 1, Math.round(v)))),
                    W = Math.max(1, reach[2] - reach[0] + 1),
                    H = Math.max(1, reach[3] - reach[1] + 1),
                    cover = new Float32Array(W * H);
                for (let y = 0; y < H; y++)
                    for (let x = 0; x < W; x++)
                        cover[y * W + x] = strong * best.at(x + reach[0] - best.x, y + reach[1] - best.y);
                Object.assign(me, { over: best.e / Math.min(1800, mine.length), best, core, much, V, strong: Math.min(1, strong) });
                me.on = { box: reach, W, H, much: cover, c: by.map((v, j) => Math.max(0, Math.min(255, g[j] - v / strong))) };
                return true;
            };
            const some = T.filter(t => t.mine.filter(i => off(i) > 3).length >= 40 && !not.includes(t.all[0])).sort((a, b) => b.all.length - a.all.length).slice(0, 40).filter(t => shadowOf(t));
            const meets = (a, b) => a.box[0] < b.box[0] + b.W && b.box[0] < a.box[0] + a.W && a.box[1] < b.box[1] + b.H && b.box[1] < a.box[1] + a.H;
            for (let round = 0; round < 3; round++)
                for (const t of some) {
                    if (!t.on || t.still || !some.some(o => o !== t && o.on && meets(o.on, t.on)))
                        continue;
                    const { x, y, r } = t.best;
                    if (!shadowOf(t))
                        t.on = null;
                    else
                        t.still = Math.hypot(x - t.best.x, y - t.best.y) < 0.3 && Math.abs(r / t.best.r - 1) < 0.04;
                }
            for (const t of some)
                if (!t.good)
                    t.on = null;
            cast = T.filter(t => t.on).map(t => t.on);
            const found = some.filter(t => t.on).map(({ core, much, all, best, strong, on }) => {
                const N = v => +v.toFixed(2);
                return {
                    core: core.filter((_, m) => much[m] > 0.5),
                    all,
                    css: `drop-shadow(${N(best.x)}px ${N(best.y)}px ${N(best.r)}px rgba(${on.c.map(Math.round).join(',')},${+strong.toFixed(3)}))`
                };
            });
            return found.length ? { g, found, over: T.reduce((s, t) => s + (t.on ? t.over : 0), 0), list, ripple, same, near: nearly, shaded, at } : null;
        }
    }

    // FADES. An area whose colour changes a little from pixel to pixel is tried as a fade, straight or round: the way it runs is the
    // one along which every place equally far has the same colour. Where one fits, the area is given a single colour that is
    // nowhere else in the picture, its edges are mixed anew with that, and the tracing goes on as if it were plain; the shape
    // is given the fade at the end. Returns the picture so changed and what each such colour stands for.
    function fades(d, w, h, L, flat, shade = true, not = []) {
        const n = w * h,
            NO = 255,
            is = new Uint8Array(n).fill(NO), // which fade a pixel is of
            G = [],
            BINS = 48;
        // how far along the fade a place is
        const along = (g, x, y) => g.plain ? y * w + x : g.round ? Math.hypot(x - g.x, (y - g.y) * g.k) : x * g.x + y * g.y;
        // the colours along it, and how far the pixels are from those (rms, in bytes)
        const run = (g, S) => {
            let a = 9e9,
                b = -9e9;
            const T = new Float32Array(S.length);
            S.forEach((i, m) => {
                const t = T[m] = along(g, i % w, i / w | 0);
                a = Math.min(a, t);
                b = Math.max(b, t);
            });
            const z = (b - a) / BINS || 1,
                sum = Array.from({ length: BINS }, () => [0, 0, 0, 0, 0]);
            S.forEach((i, m) => {
                const q = sum[Math.min(BINS - 1, (T[m] - a) / z | 0)];
                for (let j = 0; j < 3; j++)
                    q[j] += d[4 * i + j];
                q[3]++;
                q[4] += T[m];
            });
            const K = sum.filter(q => q[3]).map(q => [q[4] / q[3], q[0] / q[3], q[1] / q[3], q[2] / q[3]]);
            let e = 0,
                k = 0;
            const at = colourAt(K);
            S.forEach((i, m) => {
                const c = at(T[m]);
                for (let j = 0; j < 3; j++)
                    e += (d[4 * i + j] - c[j]) ** 2;
            });
            return { K, e: Math.sqrt(e / S.length), a, b };
        };
        const colourAt = K => t => {
            let k = 1;
            while (k < K.length - 1 && K[k][0] < t)
                k++;
            const p = K[k - 1],
                q = K[k] || p,
                f = q === p ? 0 : (t - p[0]) / (q[0] - p[0] || 1);
            return [1, 2, 3].map(j => Math.max(0, Math.min(255, p[j] + (q[j] - p[j]) * Math.max(-1, Math.min(2, f)))));
        };
        const better = (g, S, steps, least) => { // each of its numbers a step either way, while that helps
            let best = run(g, S).e;
            while (steps.some(([k, v]) => v > least[k])) {
                let moved = false;
                for (const s of steps)
                    for (const f of [1, -1]) {
                        const was = { ...g };
                        if (s[0] === 'turn') {
                            const c = Math.cos(f * s[1]),
                                q = Math.sin(f * s[1]);
                            g.x = was.x * c - was.y * q;
                            g.y = was.x * q + was.y * c;
                        } else if (s[0] === 'k')
                            g.k *= Math.exp(f * s[1]);
                        else
                            g[s[0]] += f * s[1];
                        const e = run(g, S).e;
                        if (e < best - 1e-4) {
                            best = e;
                            moved = true;
                            break;
                        }
                        Object.assign(g, was);
                    }
                if (!moved)
                    steps.forEach(s => s[1] /= 2);
            }
            return best;
        };
        const fit = (list, box) => {
            const some = (m, list) => list.length <= m ? list : Array.from({ length: m }, (_, k) => list[Math.floor((k + 0.5) * list.length / m)]);
            let lo = [255, 255, 255],
                hi = [0, 0, 0];
            for (const i of some(2500, list))
                for (let j = 0; j < 3; j++) {
                    lo[j] = Math.min(lo[j], d[4 * i + j]);
                    hi[j] = Math.max(hi[j], d[4 * i + j]);
                }
            const range = Math.max(...hi.map((v, j) => v - lo[j]));
            if (range < 10)
                return null;
            const enough = Math.min(4, 1.2 + 0.02 * range),
                [x0, y0, x1, y1] = box,
                size = Math.max(x1 - x0, y1 - y0);
            let g = null,
                e = 9e9,
                S = some(500, list),
                M = some(2500, list);
            const go = () => {
                g = null;
                e = 9e9;
                for (let k = 0; k < 12; k++) {
                    const q = { x: Math.cos(k * Math.PI / 12), y: Math.sin(k * Math.PI / 12) },
                        v = run(q, S).e;
                    if (v < e) {
                        e = v;
                        g = q;
                    }
                }
                better(g, S, [['turn', 0.13]], { turn: 0.004 });
                e = better(g, M, [['turn', 0.01]], { turn: 0.001 });
                if (e > 0.35 * enough) {
                    let r = null,
                        f = 9e9;
                    for (let u = -1; u <= 5; u++)
                        for (let v = -1; v <= 5; v++) {
                            const q = { round: true, x: x0 + (x1 - x0) * u / 4, y: y0 + (y1 - y0) * v / 4, k: 1 },
                                m = run(q, S).e;
                            if (m < f) {
                                f = m;
                                r = q;
                            }
                        }
                    better(r, S, [['x', size / 8], ['y', size / 8], ['k', 0.2]], { x: 0.5, y: 0.5, k: 0.01 });
                    f = better(r, M, [['x', 1], ['y', 1], ['k', 0.02]], { x: 0.15, y: 0.15, k: 0.003 });
                    if (f < 0.7 * e) {
                        g = r;
                        e = f;
                    }
                }
            };
            go();
            for (let round = 0; round < 4 && e > enough; round++) { // something else runs into it: without what is least like it
                const off = i => {
                        const c = at(along(g, i % w, i / w | 0));
                        return Math.hypot(...c.map((c, j) => d[4 * i + j] - c));
                    },
                    at = colourAt(run(g, M).K),
                    E = M.map(off),
                    most = Math.max(2 * enough, 2 * E.slice().sort((a, b) => a - b)[E.length >> 1]),
                    good = M.filter((_, k) => E[k] < most);
                if (good.length < 0.6 * M.length || good.length === M.length)
                    break;
                M = good;
                S = some(500, M);
                go();
            }
            if (e > enough)
                return null;
            const near = colourAt(run(g, M).K);
            g.list = list.filter(i => {
                const c = near(along(g, i % w, i / w | 0));
                return Math.hypot(...c.map((c, j) => d[4 * i + j] - c)) < 4 * enough;
            });
            const all = run(g, some(60000, g.list));
            // (a plain area with a smear at its edge is no fade: a fade's colours are spread, and far more than they are off)
            const mean = [0, 0, 0],
                T = some(2500, g.list);
            for (const i of T)
                for (let j = 0; j < 3; j++)
                    mean[j] += d[4 * i + j] / T.length;
            const spread = Math.sqrt(T.reduce((s, i) => s + (d[4 * i] - mean[0]) ** 2 + (d[4 * i + 1] - mean[1]) ** 2 + (d[4 * i + 2] - mean[2]) ** 2, 0) / T.length);
            if (spread < Math.max(3, 3 * all.e) || g.list.length < Math.max(150, n * 0.002))
                return null;
            // (nor are two plain areas that run into each other, all of whose change is in one place)
            const by = all.K.slice(1).map((q, k) => Math.hypot(...[1, 2, 3].map(j => q[j] - all.K[k][j]))),
                total = by.reduce((s, v) => s + v, 0);
            if (by.some((_, k) => by[k] + (by[k + 1] || 0) + (by[k + 2] || 0) + (by[k + 3] || 0) > 0.5 * total))
                return null;
            // only the stops it needs: the ends, and where it turns
            const K = all.K,
                ends = colourAt(K),
                keep = new Set([0, K.length - 1]);
            K[0] = [all.a, ...ends(all.a)];
            K[K.length - 1] = [all.b, ...ends(all.b)];
            for (;;) {
                const at = colourAt([...keep].sort((a, b) => a - b).map(k => K[k]));
                let worst = 2,
                    m = -1;
                K.forEach((q, k) => {
                    const c = at(q[0]),
                        v = Math.hypot(...c.map((c, j) => c - q[j + 1]));
                    if (v > worst && !keep.has(k)) {
                        worst = v;
                        m = k;
                    }
                });
                if (m < 0 || keep.size > 12)
                    break;
                keep.add(m);
            }
            g.K = [...keep].sort((a, b) => a - b).map(k => K[k]);
            g.at = colourAt(g.K);
            g.enough = enough;
            g.e = all.e;
            return g;
        };
        // the areas, the largest first: of pixels like those about them, or in even steps from one side to the other
        const smooth = flat.map(v => v === 2 ? 1 : 0),
            even = (i, a, b) => {
                let e = 0,
                    f = 0;
                for (let j = 0; j < 3; j++) {
                    e += (L[3 * a + j] + L[3 * b + j] - 2 * L[3 * i + j]) ** 2;
                    f += (L[3 * a + j] - L[3 * b + j]) ** 2;
                }
                return e < 0.012 ** 2 && f < 0.12 ** 2;
            };
        for (let y = 1; y < h - 1; y++)
            for (let x = 1; x < w - 1; x++) {
                const i = y * w + x;
                if (!smooth[i] && d[4 * i + 3] > 250 && even(i, i - 1, i + 1) && even(i, i - w, i + w))
                    smooth[i] = 1;
            }
        const areas = [],
            stack = new Int32Array(n),
            piece = (i0, of) => { // what hangs together with a pixel, of those that `of` has a 1 for, which are then 0
                const list = [],
                    box = [w, h, 0, 0];
                let top = 0;
                stack[top++] = i0;
                of[i0] = 0;
                while (top) {
                    const i = stack[--top],
                        x = i % w,
                        y = (i - x) / w;
                    list.push(i);
                    box[0] = Math.min(box[0], x);
                    box[1] = Math.min(box[1], y);
                    box[2] = Math.max(box[2], x);
                    box[3] = Math.max(box[3], y);
                    for (const j of [x ? i - 1 : i, x < w - 1 ? i + 1 : i, y ? i - w : i, y < h - 1 ? i + w : i])
                        if (of[j]) {
                            of[j] = 0;
                            stack[top++] = j;
                        }
                }
                return { list, box };
            };
        for (let i = 0; i < n; i++)
            if (smooth[i])
                areas.push(piece(i, smooth));
        areas.sort((a, b) => b.list.length - a.list.length);
        // a ground with shadows on it, and what throws them, where that is nearly the ground's colour and could be taken for it
        const cast = [],
            plainly = (c, at, e, list, ripple) => {
                const k = G.push({ own: c, ripple, plain: '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''), at, e, enough: 4 + 2 * e, svg: () => '' }) - 1;
                for (const i of list)
                    is[i] = k;
            },
            rms = (list, at) => {
                let e = 0;
                for (const i of list) {
                    const c = at(i);
                    for (let j = 0; j < 3; j++)
                        e += (d[4 * i + j] - c[j]) ** 2;
                }
                return Math.sqrt(e / list.length);
            };
        const todo = shade ? areas.slice(0, 12) : [],
            cards = []; // (what throws a shadow may have others on it, and is asked too)
        for (let q = 0; q < todo.length && q < 40; q++) {
            const { list } = todo[q];
            if (list.length < Math.max(400, 0.01 * n))
                continue;
            const S = shadows(d, w, h, list, not);
            if (!S)
                continue;
            const own = new Uint8Array(n);
            for (const f of S.found)
                for (const i of f.core)
                    own[i] = 1;
            const miss = i => S.at(i).map((c, j) => c - d[4 * i + j]),
                mine = S.list.filter(i => !own[i] && Math.hypot(...miss(i)) < 9);
            if (mine.length < 0.8 * S.list.length)
                continue;
            plainly(S.g, S.at, rms(mine, S.at), mine, S.ripple);
            todo[q].done = true;
            // (where a shadow is steep, or there is a step in it, the pixels are not in the list: they are the ground's as far as
            // it explains them)
            const me = G.length - 1,
                go = mine.slice();
            while (go.length) {
                const i = go.pop();
                for (const j of [i % w ? i - 1 : i, i % w < w - 1 ? i + 1 : i, i - w, i + w])
                    if (j >= 0 && j < n && is[j] === NO && !own[j] && S.same(miss(j), 9)) {
                        is[j] = me;
                        go.push(j);
                    }
            }
            // what is left of the area: the things, and scraps
            for (const mark of [1, 0]) {
                const left = list.filter(i => is[i] === NO && own[i] === mark);
                for (const i of left)
                    smooth[i] = 1;
                for (const i of left)
                    if (smooth[i]) {
                        const a = piece(i, smooth);
                        // (a scrap in a shadow that is nearly as it should be there: two shadows are seldom quite one)
                        if (!mark && a.list.length < 200 && a.list.every(i => S.shaded(i) && S.near(miss(i)))) {
                            for (const i of a.list)
                                is[i] = me;
                            continue;
                        }
                        areas.push(a);
                        todo.push(a);
                        if (mark)
                            cards.push([a, S]);
                    }
            }
            cast.push(...S.found);
        }
        // what throws one and is nearly the ground's colour could be taken for the ground
        for (const [a, S] of cards) {
            const all = new Set(a.list);
            if (a.done || a.list.length < 80 || a.list.filter(i => all.has(i - 1) && all.has(i + 1) && all.has(i - w) && all.has(i + w)).length < 0.3 * a.list.length) // (a strip is its edge)
                continue;
            const c = [0, 1, 2].map(j => {
                const all = a.list.filter((_, k) => k % 7 === 0).map(i => d[4 * i + j]).sort((a, b) => a - b);
                return all[all.length >> 1];
            });
            if (Math.hypot(...c.map((v, j) => v - S.g[j])) < 60 && rms(a.list, () => c) < 3) {
                a.done = true;
                plainly(c, () => c, rms(a.list, () => c), a.list, S.ripple);
            }
        }
        const bits = [];
        for (const area of areas) {
            let { list, box } = area;
            if (area.done)
                continue;
            // (a part of one there is already, cut off by what lies over it: the inside of a letter)
            const could = G.map((_, k) => k).filter(k => {
                const g = G[k],
                    by = !g.own || list.some(i => [-3, 3, -3 * w, 3 * w].some(j => is[i + j] === k)); // (the shadows on a ground are its own only there)
                let e = 0;
                const z = Math.max(1, list.length / 200 | 0);
                let m = 0;
                for (let q = 0; q < list.length; q += z, m++) {
                    const i = list[q],
                        c = !by ? g.own : g.at(along(g, i % w, i / w | 0));
                    for (let j = 0; j < 3; j++)
                        e += (d[4 * i + j] - c[j]) ** 2;
                }
                return Math.sqrt(e / m) < g.enough;
            });
            let k = could.length ? could[0] : -1;
            if (could.length > 1) { // (two that are alike: the one it lies in)
                let i = list[0];
                while (i % w && !could.includes(is[i]))
                    i--;
                if (could.includes(is[i]))
                    k = is[i];
            }
            if (k < 0 && list.length >= Math.max(150, n * 0.002) && G.length < 60) {
                const g = fit(list, box);
                if (g) {
                    k = G.push(g) - 1;
                    if (g.list.length < list.length - 150) { // what is not of it is tried by itself
                        for (const i of list)
                            smooth[i] = 1;
                        for (const i of g.list)
                            smooth[i] = 0;
                        for (const i of list)
                            if (smooth[i])
                                areas.push(piece(i, smooth));
                    }
                    list = g.list;
                }
            }
            if (k >= 0)
                for (const i of list)
                    is[i] = k;
            if (list.length < 80)
                bits.push(list);
        }
        if (!G.length)
            return null;
        // (in a JPEG a bit of one is what its ripple left, and is asked again below, among what lies about it)
        const smeared = G.some(g => g.own ? g.ripple : g.e > 1.2),
            bit = new Uint8Array(n);
        if (smeared)
            for (const list of bits)
                for (const i of list) {
                    bit[i] = 1;
                    is[i] = NO;
                }
        // A colour for each that no other colour of the picture is near, and no edge between two others can pass for: far from
        // all, and from what any two mix to, both in bytes, which is how an edge mixes, and as the eye has it, which is how the
        // colours are told apart below.
        const bins = new Map(),
            lit = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2],
            both = c => {
                const o = [];
                lab(c[0], c[1], c[2], o, 0);
                return [c.map(v => v / 255), o, c];
            },
            off = (c, a, b) => Math.min(...[0, 1].map(m => {
                const x = b[m][0] - a[m][0],
                    y = b[m][1] - a[m][1],
                    z = b[m][2] - a[m][2],
                    u = c[m][0] - a[m][0],
                    v = c[m][1] - a[m][1],
                    q = c[m][2] - a[m][2],
                    t = Math.max(0, Math.min(1, (u * x + v * y + q * z) / (x * x + y * y + z * z || 1)));
                return Math.hypot(u - t * x, v - t * y, q - t * z);
            }));
        for (let i = 0; i < n; i++)
            if (is[i] === NO && flat[i]) {
                const k = (d[4 * i] >> 4) << 8 | (d[4 * i + 1] >> 4) << 4 | d[4 * i + 2] >> 4;
                bins.set(k, (bins.get(k) || 0) + 1);
            }
        const there = [...bins].filter(q => q[1] > n * 0.0005).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => both([(k >> 8) * 17, (k >> 4 & 15) * 17, (k & 15) * 17])).filter((q, k, all) => !smeared || all.slice(0, k).every(o => off(o, q, q) > 0.08)), // (a JPEG tints what is white)
            could = [];
        for (let k = 0; k < 64; k++)
            could.push(both([(k >> 4) * 85, (k >> 2 & 3) * 85, (k & 3) * 85]));
        // A JPEG smears its edges, the hue far more than the light, and leaves a ripple beside them. So there each pixel about a
        // fade's edge is the two of what lies about it that it is likest a mix of, how much of each told by how light it is.
        const mixed = [];
        if (smeared) {
            const seed = new Uint8Array(n).fill(NO), // which plain colour a pixel is that is surely of one
                miss = new Float32Array(n),
                unlike = (i, g) => { // too far from a fade to be a ripple of it (one that is no small bit need not be as far)
                    const o = g.at(along(g, i % w, i / w | 0)).map((c, k) => c - d[4 * i + k]);
                    return Math.abs(lit(o)) > (bit[i] ? 30 : 12) || Math.hypot(...o) > (bit[i] ? 90 : 45);
                };
            for (let i = 0; i < n; i++) {
                if (is[i] !== NO || flat[i] !== 2 || !G.every(g => unlike(i, g)))
                    continue;
                let e = 0.08;
                there.forEach((q, k) => {
                    const v = Math.hypot(L[3 * i] - q[1][0], L[3 * i + 1] - q[1][1], L[3 * i + 2] - q[1][2]);
                    if (v < e) {
                        e = v;
                        seed[i] = k;
                    }
                });
            }
            const mix = i => {
                const x = i % w,
                    y = (i - x) / w,
                    now = [d[4 * i], d[4 * i + 1], d[4 * i + 2]],
                    l = lit(now);
                miss[i] = 9e9;
                for (let reach = 8; reach < 25 && miss[i] > 900; reach += 16) { // (further off where nothing near is like it: the tip of a point)
                    const by = new Map(),
                        far = 256 / reach ** 2;
                    for (let v = Math.max(0, y - reach); v <= Math.min(h - 1, y + reach); v++)
                        for (let u = Math.max(0, x - reach); u <= Math.min(w - 1, x + reach); u++) {
                            const j = v * w + u,
                                near = (u - x) ** 2 + (v - y) ** 2,
                                key = is[j] !== NO ? is[j] : seed[j] !== NO ? 100 + seed[j] : NO;
                            if (key !== NO && near < reach * reach + 8 && !(by.get(key) <= near))
                                by.set(key, near);
                        }
                    const S = [...by].map(([key, near]) => {
                        const f = G[key],
                            c = f ? f.at(along(f, x, y)) : there[key - 100][2];
                        return { key, near, c, l: lit(c) };
                    });
                    let best = 9e9;
                    for (const A of S)
                        for (const B of S) {
                            if (A !== B && B.l - A.l <= 12)
                                continue;
                            const t = A === B ? 0 : Math.max(0, Math.min(1, (l - A.l) / (B.l - A.l))),
                                o = now.map((v, k) => v - (1 - t) * A.c[k] - t * B.c[k]),
                                e = lit(o) ** 2 + 0.05 * (o[0] * o[0] + o[1] * o[1] + o[2] * o[2]),
                                all = e + far * ((1 - t) * A.near + t * B.near) + 100 * t * (1 - t);
                            if (all < best) {
                                best = all;
                                miss[i] = e;
                                mixed[i] = [A.key, B.key, t < 0.15 ? 0 : t > 0.85 ? 1 : t];
                            }
                        }
                }
            };
            // the pixels in question: those no more than 8 from a fade, and as far as 24 what is not surely plain
            const about = [],
                far = new Uint8Array(n).fill(NO);
            let now = [];
            for (let i = 0; i < n; i++)
                if (is[i] !== NO) {
                    far[i] = 0;
                    now.push(i);
                }
            for (let r = 1; r < 25; r++) {
                const then = [];
                for (const i of now)
                    for (const j of [i % w ? i - 1 : i, i % w < w - 1 ? i + 1 : i, i - w, i + w])
                        if (j >= 0 && j < n && far[j] === NO) {
                            far[j] = r;
                            then.push(j);
                            if (r < 9 || seed[j] === NO)
                                about.push(j);
                        }
                now = then;
            }
            about.forEach(mix);
            // what is no mix of anything there is a colour of its own, too thin to have been seen: an outline
            let odd = about.filter(i => miss[i] > 900);
            const had = there.length;
            while (there.length < had + 4 && odd.length) {
                const by = new Map();
                for (const i of odd) {
                    const k = (d[4 * i] >> 5) << 6 | (d[4 * i + 1] >> 5) << 3 | d[4 * i + 2] >> 5;
                    by.has(k) ? by.get(k).push(i) : by.set(k, [i]);
                }
                const most = [...by.values()].reduce((a, b) => b.length > a.length ? b : a);
                if (most.length < Math.max(12, n * 0.0003))
                    break;
                const c = [0, 1, 2].map(j => most.reduce((s, i) => s + d[4 * i + j], 0) / most.length),
                    from = i => Math.hypot(...c.map((v, j) => v - d[4 * i + j]));
                for (const i of odd)
                    if (from(i) < 45)
                        seed[i] = there.length;
                there.push(both(c.map(Math.round)));
                odd = odd.filter(i => from(i) > 70);
            }
            if (there.length > had)
                about.forEach(mix);
        }
        const good = (c, taken, least) => {
            let v = 1;
            for (const q of taken)
                v = Math.min(v, off(c, q, q), smeared ? 1.5 * Math.abs(lit(q[2]) - lit(c[2])) / 255 : 1);
            for (let i = 0; i < taken.length && v > least; i++)
                for (let j = 0; j < i; j++)
                    v = Math.min(v, 2 * off(c, taken[i], taken[j]), 2 * off(taken[j], c, taken[i]), 2 * off(taken[i], c, taken[j]));
            return v;
        };
        let best = -1;
        for (let first = 0; first < could.length; first += G.length < 5 ? 1 : 13) {
            const taken = there.slice();
            let all = 1;
            for (let k = 0; k < G.length && all > best; k++) {
                let v = k ? -1 : good(could[first], taken, best),
                    c = could[first];
                if (k)
                    for (const q of could) {
                        const e = good(q, taken, v);
                        if (e > v) {
                            v = e;
                            c = q;
                        }
                    }
                all = Math.min(all, v);
                taken.push(c);
            }
            if (all > best && taken.length === there.length + G.length) {
                best = all;
                G.forEach((g, k) => g.c = taken[there.length + k][2]);
            }
        }
        const one = new Uint8Array(n).fill(NO), // at an edge: the fade, and the other one where it is a fade too
            two = new Uint8Array(n).fill(NO);
        // each pixel of one is its colour; one at the edge is as much of it as it was of the fade
        const out = d.slice(),
            put = (i, c) => {
                for (let j = 0; j < 3; j++)
                    out[4 * i + j] = Math.round(c[j]);
            };
        for (let i = 0; i < n; i++) {
            if (is[i] !== NO) {
                put(i, G[is[i]].c);
                continue;
            }
            if (smeared) {
                const m = mixed[i];
                if (!m)
                    continue;
                let [A, B, t] = m;
                if (A > 99)
                    [A, B, t] = [B, A, 1 - t];
                const c = [A, B].map(k => k < 100 ? G[k].c : there[k - 100][2]);
                put(i, c[0].map((v, k) => (1 - t) * v + t * c[1][k]));
                if (A > 99 || B > 99 && t === 1) // wholly a plain colour, and so no edge of a fade's
                    continue;
                one[i] = A;
                two[i] = B < 100 ? B : NO;
                continue;
            }
            const x = i % w,
                y = (i - x) / w;
            let a = NO;
            for (let r = 1; r <= 3 && a === NO; r++)
                for (let v = Math.max(0, y - r); v <= Math.min(h - 1, y + r) && a === NO; v++)
                    for (let u = Math.max(0, x - r); u <= Math.min(w - 1, x + r) && a === NO; u++)
                        a = is[v * w + u];
            if (a === NO)
                continue;
            const g = G[a],
                p = g.at(along(g, x, y));
            // what it is mixed with: of the pixels about it that it could be a mix of, itself among them, the one least like the fade
            let far = Math.hypot(...p.map((c, j) => d[4 * i + j] - c)),
                b = i,
                t = far < Math.max(3, 2 * g.enough) ? 1 : 0;
            for (let v = Math.max(0, y - 2); v <= Math.min(h - 1, y + 2); v++)
                for (let u = Math.max(0, x - 2); u <= Math.min(w - 1, x + 2); u++) {
                    const j = v * w + u;
                    if (is[j] === a || d[4 * j + 3] < 128)
                        continue;
                    const f = is[j] === NO ? null : G[is[j]].at(along(G[is[j]], x, y)), // (another fade as it is here)
                        q = p.map((c, k) => (f ? f[k] : d[4 * j + k]) - c),
                        l = q[0] * q[0] + q[1] * q[1] + q[2] * q[2],
                        e = is[j] === NO ? Math.sqrt(l) : 1.2 * Math.sqrt(l) + 8; // (another fade before a pixel that is itself at the edge of it)
                    if (e <= far || e < 6)
                        continue;
                    const m = Math.max(0, Math.min(1, q.reduce((s, c, k) => s + c * (d[4 * i + k] - p[k]), 0) / l));
                    if (Math.hypot(...q.map((c, k) => d[4 * i + k] - p[k] - m * c)) < (f && cast.length ? 26 : 8 + 6 * g.e)) { // (an edge over a shadow may be mixed as light is, not as bytes)
                        far = e;
                        b = j;
                        t = 1 - m;
                    }
                }
            const now = is[b] === NO ? [d[4 * b], d[4 * b + 1], d[4 * b + 2]] : G[is[b]].c;
            if (b !== i || t) {
                one[i] = a;
                two[i] = is[b];
            }
            put(i, t > 0.98 ? g.c : [0, 1, 2].map(j => t * g.c[j] + (1 - t) * now[j]));
        }
        // each as SVG has it, in a picture z times as large
        const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
        G.forEach((g, k) => g.svg = g.plain ? () => '' : z => {
            const a = g.K[0][0],
                b = g.K[g.K.length - 1][0],
                N = v => +(v * z).toFixed(2),
                stops = (from, to) => g.K.map(q => `<stop offset="${+((q[0] - from) / (to - from)).toFixed(4)}" stop-color="${hex(q.slice(1))}"/>`).join('');
            return g.round
                ? `<radialGradient id="fade${k}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="matrix(${N(b)} 0 0 ${N(b / g.k)} ${N(g.x + 0.5)} ${N(g.y + 0.5)})">${stops(0, b)}</radialGradient>`
                : `<linearGradient id="fade${k}" gradientUnits="userSpaceOnUse" x1="${N(a * g.x + 0.5)}" y1="${N(a * g.y + 0.5)}" x2="${N(b * g.x + 0.5)}" y2="${N(b * g.y + 0.5)}">${stops(a, b)}</linearGradient>`;
        });
        return { d: out, G, is, one, two, smeared, cast };
    }

    function pictureSvg(d, w, h, o) {
        const { ringsOf, fitRing } = svgWordsOut,
            w0 = w,
            h0 = h,
            n0 = w * h,
            L0 = new Float32Array(3 * n0),
            flat = new Uint8Array(n0);
        let { most = 16 } = o || {};
        const step = 0.02 ** 2,
            apart = (i, j) => (L0[3 * i] - L0[3 * j]) ** 2 + (L0[3 * i + 1] - L0[3 * j + 1]) ** 2 + (L0[3 * i + 2] - L0[3 * j + 2]) ** 2,
            between = (i, a, b) => { // the pixel i is a step on the way from a to b
                const p = apart(i, a),
                    q = apart(i, b);
                return p > step && q > step && apart(a, b) > Math.max(p, q);
            };
        const look = () => { // each pixel's colour, and whether that is a colour of its own
            for (let i = 0; i < n0; i++)
                if (i && d[4 * i] === d[4 * i - 4] && d[4 * i + 1] === d[4 * i - 3] && d[4 * i + 2] === d[4 * i - 2]) // (as the last)
                    L0.copyWithin(3 * i, 3 * i - 3, 3 * i);
                else
                    lab(d[4 * i], d[4 * i + 1], d[4 * i + 2], L0, 3 * i);
            const like = (i, j) => apart(i, j) <= step && d[4 * j + 3] > 250;
            for (let y = 0; y < h; y++)
                for (let x = 0; x < w; x++) {
                    const i = y * w + x,
                        l = x ? i - 1 : i,
                        r = x < w - 1 ? i + 1 : i,
                        u = y ? i - w : i,
                        v = y < h - 1 ? i + w : i;
                    if (d[4 * i + 3] > 250)
                        flat[i] = like(i, l) && like(i, r) && like(i, u) && like(i, v) ? 2 : between(i, l, r) || between(i, u, v) ? 0 : 1;
                }
        };
        look();
        const was = d,
            fade = fades(d, w, h, L0, flat, !(o && o.bare), o && o.not);
        if (fade) {
            d = fade.d;
            look();
        }
        // (a fade's pixels, and those at its edge, have no say in the colours: what they are is known)
        const known = i => fade && (fade.is[i] !== NONE || fade.one[i] !== NONE),
            free = fade ? flat.map((v, i) => known(i) ? 0 : v) : flat;
        // a JPEG has a ripple about its edges; a drawing kept as it was has none
        let ripple = 0,
            edge = 0;
        for (let y = 0; y < h; y++)
            for (let x = 1; x < w; x++) {
                const a = apart(y * w + x, y * w + x - 1);
                a > step ? edge++ : a > 1e-7 && ripple++;
            }
        const rough = ripple > edge;
        // colours that are close count as two only where the picture is clean and has few
        let { P, full } = coloursOf(d, L0, free, n0, Math.min(most, 200), rough ? 0.07 : 0.025);
        if (full && !rough)
            ({ P, full } = coloursOf(d, L0, free, n0, Math.min(most, 200), 0.06));
        if (!P.length && !fade)
            return { svg: null, colours: 0, shapes: 0 };
        // A colour between two others, and found where those two meet, is the edge between them and no colour of the picture's
        // (a JPEG's edges are wide enough to have some); one between two and found elsewhere is its own (a nose).
        if (!full) {
            const of = new Uint8Array(n0), // the nearest colour to each pixel
                seen = new Int32Array(256); // when a colour was last seen
            let old = true,
                time = 0;
            for (let k = P.length - 1; k > 0 && P.length > 2; k--) {
                const c = P[k],
                    pairs = [];
                P.forEach((a, i) => P.forEach((b, j) => {
                    if (j <= i || i === k || j === k)
                        return;
                    const v = b.map((q, m) => q - a[m]),
                        t = c.reduce((s, q, m) => s + (q - a[m]) * v[m], 0) / v.reduce((s, q) => s + q * q, 0);
                    if (t > 0.05 && t < 0.95 && Math.hypot(...c.map((q, m) => q - a[m] - t * v[m])) < 0.06 || rough && Math.min(Math.hypot(...c.map((q, m) => q - a[m])), Math.hypot(...c.map((q, m) => q - b[m]))) < 0.12)
                        pairs.push([i, j]);
                }));
                if (!pairs.length)
                    continue;
                for (let i = 0; i < n0 && old; i++) {
                    let best = 9;
                    if (known(i)) {
                        of[i] = NONE;
                        continue;
                    }
                    if (i && of[i - 1] !== NONE && L0[3 * i] === L0[3 * i - 3] && L0[3 * i + 1] === L0[3 * i - 2] && L0[3 * i + 2] === L0[3 * i - 1]) { // (as the last)
                        of[i] = of[i - 1];
                        continue;
                    }
                    for (let m = 0; m < P.length; m++) {
                        const q = P[m],
                            e = (L0[3 * i] - q[0]) ** 2 + (L0[3 * i + 1] - q[1]) ** 2 + (L0[3 * i + 2] - q[2]) ** 2;
                        if (e < best) {
                            best = e;
                            of[i] = m;
                        }
                    }
                }
                old = false;
                let its = 0,
                    met = 0,
                    not = 0;
                for (let i = 0; i < n0; i++)
                    its += of[i] === k ? 1 : 0;
                for (let y = 0; y < h && met <= 0.5 * its && not < 0.5 * its; y++) // (as far as it takes to know)
                    for (let x = 0; x < w; x++) {
                        if (of[y * w + x] !== k)
                            continue;
                        const now = ++time;
                        for (let v = Math.max(0, y - 3); v <= Math.min(h - 1, y + 3); v++)
                            for (let u = Math.max(0, x - 3); u <= Math.min(w - 1, x + 3); u++)
                                seen[of[v * w + u]] = now;
                        pairs.some(([a, b]) => seen[a] === now && seen[b] === now) ? met++ : not++;
                    }
                if (met > 0.5 * its) {
                    P.splice(k, 1);
                    old = true;
                }
            }
        }
        // (nor is one a colour that is found in thin marks alone and is another laid thinner still: a line a little under a pixel
        // wide is never all of its colour)
        if (!full && !rough && P.length > 2) {
            const solid = P.map(() => 0),
                far = P.map(() => 9e9),
                byte = P.map(() => [0, 0, 0]);
            for (let i = 0; i < n0; i++) {
                if (!free[i])
                    continue;
                let k = 0,
                    e = 9e9;
                P.forEach((c, q) => {
                    const o = (L0[3 * i] - c[0]) ** 2 + (L0[3 * i + 1] - c[1]) ** 2 + (L0[3 * i + 2] - c[2]) ** 2;
                    if (o < e) {
                        e = o;
                        k = q;
                    }
                });
                solid[k] += flat[i] === 2;
                if (e < far[k]) {
                    far[k] = e;
                    byte[k] = [d[4 * i], d[4 * i + 1], d[4 * i + 2]];
                }
            }
            const gone = P.map((_, k) => solid[k] < Math.max(4, n0 * 0.0002) && byte.some((g, a) => a !== k && solid[a] > 0.02 * n0 && byte.some((m, b) => {
                if (b === a || b === k)
                    return false;
                const u = m.map((v, j) => v - g[j]),
                    v = byte[k].map((v, j) => v - g[j]),
                    t = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (u[0] * u[0] + u[1] * u[1] + u[2] * u[2] || 1);
                return t > 0.7 && t < 0.98 && v.reduce((a, q, j) => a + (q - t * u[j]) ** 2, 0) < 200;
            })));
            for (let k = P.length - 1; k >= 0; k--)
                if (gone[k])
                    P.splice(k, 1);
        }
        const plain = P.map((_, k) => k), // those that are colours, and after them the fades
            fades0 = plain.length;
        if (fade)
            for (const g of fade.G) {
                const c = [];
                lab(g.c[0], g.c[1], g.c[2], c, 0);
                P.push(c);
            }
        const K = P.length,
            off = (L, i, k) => (L[3 * i] - P[k][0]) ** 2 + (L[3 * i + 1] - P[k][1]) ** 2 + (L[3 * i + 2] - P[k][2]) ** 2,
            nearest = (L, i, among) => among.reduce((k, q) => off(L, i, q) < off(L, i, k) ? q : k),
            any = P.map((_, k) => k),
            sure = new Uint8Array(n0).fill(NONE); // whose a pixel is that is all of one colour
        for (let i = 0; i < n0; i++) {
            if (known(i)) { // (at an edge, where it is all of one of them)
                const m = fade.is[i] !== NONE ? fade.is[i] : [fade.one[i], fade.two[i]].find(m => m !== NONE && fade.G[m].c.every((v, j) => v === d[4 * i + j]));
                if (m != null) {
                    sure[i] = fades0 + m;
                    continue;
                }
            }
            if (!plain.length)
                continue;
            const k = flat[i] ? nearest(L0, i, plain) : NONE;
            sure[i] = flat[i] === 2 || flat[i] && off(L0, i, k) < 0.0009 ? k : NONE;
        }

        const rgb = P.map((c, k) => { // the picture's own byte for it, where it has one
            if (k >= fades0)
                return fade.G[k - fades0].c;
            const said = new Map();
            const sum = [0, 0, 0];
            let m = 0;
            for (let i = 0; i < n0; i++)
                if (sure[i] === k) {
                    const q = d[4 * i] << 16 | d[4 * i + 1] << 8 | d[4 * i + 2];
                    said.set(q, (said.get(q) || 0) + 1);
                    for (let j = 0; j < 3; j++)
                        sum[j] += d[4 * i + j];
                    m++;
                }
            if (!m)
                return [0, 0, 0];
            const [q, times] = [...said].reduce((a, b) => b[1] > a[1] ? b : a);
            return times > 0.25 * m ? [q >> 16, q >> 8 & 255, q & 255] : sum.map(v => Math.round(v / m));
        });

        // How far two colours are apart is asked in bytes here, since it is those an edge mixes; and in a JPEG mostly in how light
        // they are, which it keeps for every pixel, where it keeps the hue for every four.
        const light = rough ? 1 : 0,
            hue = rough ? fade ? 0.3 : 0.02 : 1,
            along = (u, v) => hue * (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) + light * (0.299 * u[0] + 0.587 * u[1] + 0.114 * u[2]) * (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]);

        // A LINE NO WIDER THAN A PIXEL is seldom all of its colour anywhere: it lies across two rows, half in each, and half is
        // not enough to be seen. So where a pixel stands out from both its neighbours it is noted what it stands out as, and
        // from what; the line itself is found below, on the larger picture.
        const thin = new Uint8Array(n0).fill(NONE), // what it stands out as, and from what
            from = new Uint8Array(n0).fill(NONE);
        if (!full && !rough && K > 1) {
            const share = new Float32Array(n0);
            for (let i = 0; i < n0; i++) {
                if (sure[i] !== NONE || fade && fade.two[i] !== NONE)
                    continue;
                const x = i % w0,
                    y = (i - x) / w0,
                    by = new Map();
                for (let r = 2; r < 5 && !by.size; r++)
                    for (let v = Math.max(0, y - r); v <= Math.min(h0 - 1, y + r); v++)
                        for (let u = Math.max(0, x - r); u <= Math.min(w0 - 1, x + r); u++) {
                            const k = sure[v * w0 + u];
                            if (k !== NONE)
                                by.set(k, (by.get(k) || 0) + 1);
                        }
                if (!by.size)
                    continue;
                const [g] = [...by].reduce((a, b) => b[1] > a[1] ? b : a), // the ground it is on
                    c = [d[4 * i], d[4 * i + 1], d[4 * i + 2]],
                    v = c.map((q, j) => q - rgb[g][j]);
                const beside = [...by.keys()].filter(k => k !== g);
                let best = 9e9,
                    m = -1,
                    t = 0;
                for (const among of [beside, any]) { // a colour that is beside it, or else whichever it could be a little of
                    if (m >= 0 && best < 600)
                        break;
                    best = 9e9;
                    for (const k of among) {
                        if (k === g)
                            continue;
                        const u = rgb[k].map((q, j) => q - rgb[g][j]),
                            s = Math.max(0, Math.min(1, along(v, u) / (along(u, u) || 1))),
                            off = v.reduce((a, q, j) => a + (q - s * u[j]) ** 2, 0),
                            e = among === any ? off + 900 * (1 - s) : s > 0 ? off : 9e9; // (the less it takes the likelier)
                        if (e < best) {
                            best = e;
                            m = k;
                            t = s;
                        }
                    }
                }
                if (t < 0.2)
                    continue;
                thin[i] = m;
                from[i] = g;
                share[i] = t;
            }
            const said = thin.slice(); // a faint pixel could be a little of many colours: it is the one the strongest about it are
            for (let i = 0; i < n0; i++) {
                if (said[i] === NONE)
                    continue;
                const x = i % w0,
                    y = (i - x) / w0,
                    by = new Map();
                for (let v = Math.max(0, y - 2); v <= Math.min(h0 - 1, y + 2); v++)
                    for (let u = Math.max(0, x - 2); u <= Math.min(w0 - 1, x + 2); u++) {
                        const j = v * w0 + u;
                        if (said[j] !== NONE)
                            by.set(said[j], (by.get(said[j]) || 0) + share[j] ** 3);
                    }
                const [m] = [...by].reduce((a, b) => b[1] > a[1] ? b : a);
                if (m !== from[i])
                    thin[i] = m;
            }
        }

        // ── drawn larger, and whose each pixel is: the nearer of the colours about it ──
        const scale = Math.max(1, Math.min(8, Math.floor(Math.sqrt((full ? 1.2e6 : 3.4e6) / (w * h)))));
        d = larger(d, w, h, scale);
        w *= scale;
        h *= scale;
        const n = w * h,
            of = new Uint8Array(n),
            clear = i => d[4 * i + 3] < 128;
        const seen = new Int32Array(256).fill(-1), // (when a colour was last seen)
            unlike = (i, k) => {
                const a = d[4 * i] - rgb[k][0],
                    b = d[4 * i + 1] - rgb[k][1],
                    c = d[4 * i + 2] - rgb[k][2],
                    l = 0.299 * a + 0.587 * b + 0.114 * c;
                return hue * (a * a + b * b + c * c) + light * l * l;
            };
        let time = 0;
        for (let y = 0; y < h0; y++)
            for (let x = 0; x < w0; x++) {
                let among = any;
                for (let r = rough ? 3 : 1; r <= 5 && among === any && !full; r++) {
                    const list = [];
                    time++;
                    for (let v = Math.max(0, y - r); v <= Math.min(h0 - 1, y + r); v++)
                        for (let u = Math.max(0, x - r); u <= Math.min(w0 - 1, x + r); u++) {
                            const a = sure[v * w0 + u],
                                b = thin[v * w0 + u];
                            if (a !== NONE && seen[a] !== time) {
                                seen[a] = time;
                                list.push(a);
                            }
                            if (b !== NONE && seen[b] !== time) {
                                seen[b] = time;
                                list.push(b);
                            }
                        }
                    if (!(fade && fade.one[y * w0 + x] !== NONE)) {
                        if (list.length)
                            among = list;
                        continue;
                    }
                    const has = new Set(list);
                    if (known(y * w0 + x) && fade.one[y * w0 + x] !== NONE) { // (what it is between is known)
                        const i = y * w0 + x;
                        has.add(fades0 + fade.one[i]);
                        if (fade.two[i] !== NONE)
                            has.add(fades0 + fade.two[i]);
                        for (const k of [...has])
                            if (k >= fades0 && k !== fades0 + fade.one[i] && k !== fades0 + fade.two[i] || fade.two[i] !== NONE && k < fades0)
                                has.delete(k);
                    }
                    if (has.size)
                        among = [...has];
                }
                for (let v = 0; v < scale; v++)
                    for (let u = 0; u < scale; u++) {
                        const i = (y * scale + v) * w + x * scale + u;
                        if (clear(i))
                            of[i] = NONE;
                        else if (among.length === 1)
                            of[i] = among[0];
                        else {
                            let k = among[0],
                                e = unlike(i, k);
                            for (let m = 1; m < among.length; m++) {
                                const o = unlike(i, among[m]);
                                if (o < e) {
                                    e = o;
                                    k = among[m];
                                }
                            }
                            of[i] = k;
                        }
                    }
            }
        // and where it is fainter still, its crest is followed: what is nearly as strong as it gets across it is the line
        const round = Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)].map(v => Math.round(0.9 * scale * v)));
        const bold = P.map((_, a) => P.map((_, b) => { // how much one colour stands out from another
            const c = rgb[a].map((c, k) => c - rgb[b][k]);
            return along(c, c);
        }));
        if (scale > 1)
            for (let i0 = 0; i0 < n0; i0++) {
                const x0 = i0 % w0,
                    y0 = (i0 - x0) / w0;
                let j = -1, // of what it and those beside it stand out as, what stands out most
                    far = 0;
                for (let v = Math.max(0, y0 - 1); v <= Math.min(h0 - 1, y0 + 1); v++)
                    for (let u = Math.max(0, x0 - 1); u <= Math.min(w0 - 1, x0 + 1); u++) {
                        const q = v * w0 + u;
                        if (thin[q] === NONE)
                            continue;
                        const l = bold[thin[q]][from[q]] * (q === i0 ? 1.01 : 1);
                        if (l > far) {
                            far = l;
                            j = q;
                        }
                    }
                if (j < 0 || sure[i0] === thin[j])
                    continue;
                const g = rgb[from[j]],
                    u = rgb[thin[j]].map((q, c) => q - g[c]),
                    long = along(u, u) || 1,
                    T = (x, y) => {
                        const q = 4 * (Math.max(0, Math.min(h - 1, Math.round(y))) * w + Math.max(0, Math.min(w - 1, Math.round(x))));
                        return along([d[q] - g[0], d[q + 1] - g[1], d[q + 2] - g[2]], u) / long;
                    },
                    a = Math.max(1, Math.round(0.6 * scale));
                for (let y = y0 * scale; y < (y0 + 1) * scale; y++)
                    for (let x = x0 * scale; x < (x0 + 1) * scale; x++) {
                        const t = T(x, y);
                        if (of[y * w + x] === thin[j] || of[y * w + x] === NONE || t < 0.16)
                            continue;
                        const about = Math.max(...round.map(([p, q]) => T(x + p, y + q)));
                        if (about > 0.7 || t < 0.55 * about) // (beside something solid half is enough, a corner is no crest, and past its end a line is over)
                            continue;
                        const xx = T(x + a, y) + T(x - a, y) - 2 * t, // how it bends, and the way it bends most: across the line
                            yy = T(x, y + a) + T(x, y - a) - 2 * t,
                            xy = (T(x + a, y + a) + T(x - a, y - a) - T(x + a, y - a) - T(x - a, y + a)) / 4,
                            r = Math.hypot((xx - yy) / 2, xy),
                            most = (xx + yy) / 2 - r;
                        if (most > -0.15 * t)
                            continue;
                        const turned = Math.atan2(2 * xy, xx - yy) / 2 + Math.PI / 2,
                            cx = Math.cos(turned),
                            cy = Math.sin(turned);
                        let top = t;
                        for (let k = 1; k <= scale; k++)
                            top = Math.max(top, T(x + k * cx, y + k * cy), T(x - k * cx, y - k * cy));
                        if (t > 0.78 * top)
                            of[y * w + x] = thin[j];
                    }
            }
        if (full) // a photograph: what most of the pixels about it are, twice
            for (let round = 0; round < 2; round++) {
                const was = of.slice(),
                    count = new Uint16Array(256);
                for (let y = 0; y < h; y++)
                    for (let x = 0; x < w; x++) {
                        const i = y * w + x;
                        if (was[i] === NONE)
                            continue;
                        const seen = [];
                        let k = was[i];
                        for (let v = Math.max(0, y - 2); v <= Math.min(h - 1, y + 2); v++)
                            for (let u = Math.max(0, x - 2); u <= Math.min(w - 1, x + 2); u++) {
                                const q = was[v * w + u];
                                if (q !== NONE && !count[q]++)
                                    seen.push(q);
                            }
                        for (const q of seen)
                            if (count[q] > count[k])
                                k = q;
                        for (const q of seen)
                            count[q] = 0;
                        of[i] = k;
                    }
            }

        // ── the areas, the specks among them gone to what they touch most ──
        const id = new Int32Array(n),
            stack = new Int32Array(n);
        let A;
        const areas = () => {
            A = [];
            id.fill(-1);
            for (let s = 0; s < n; s++) {
                if (id[s] >= 0)
                    continue;
                const k = of[s],
                    me = A.length;
                let top = 0,
                    m = 0,
                    x0 = w,
                    y0 = h,
                    x1 = 0,
                    y1 = 0;
                stack[top++] = s;
                id[s] = me;
                while (top) {
                    const i = stack[--top],
                        x = i % w,
                        y = (i - x) / w;
                    m++;
                    if (x < x0)
                        x0 = x;
                    if (x > x1)
                        x1 = x;
                    if (y < y0)
                        y0 = y;
                    if (y > y1)
                        y1 = y;
                    if (x && id[i - 1] < 0 && of[i - 1] === k)
                        id[stack[top++] = i - 1] = me;
                    if (x < w - 1 && id[i + 1] < 0 && of[i + 1] === k)
                        id[stack[top++] = i + 1] = me;
                    if (y && id[i - w] < 0 && of[i - w] === k)
                        id[stack[top++] = i - w] = me;
                    if (y < h - 1 && id[i + w] < 0 && of[i + w] === k)
                        id[stack[top++] = i + w] = me;
                }
                A.push({ k, n: m, x0, y0, x1, y1 });
            }
        };
        const tidy = least => {
            for (let round = 0; round < 6; round++) {
                areas();
                // too small to be anything, or nowhere the colour it is given (a blend between two others that is by chance like a third)
                const smear = fade && fade.smeared, // (a JPEG with fades has been cleaned)
                    seen = A.map(a => full || rough && !smear || a.k === NONE);
                for (let i = 0; i < n0; i++) {
                    const a = id[((i / w0 | 0) * scale + (scale >> 1)) * w + (i % w0) * scale + (scale >> 1)];
                    if (sure[i] === A[a].k || A[a].k !== NONE && thin[i] === A[a].k && Math.hypot(...rgb[thin[i]].map((v, j) => v - rgb[from[i]][j])) > 60)
                        seen[a] = true;
                }
                const small = A.map((a, i) => a.n < least || !seen[i] && a.n < 40 * scale * scale);
                if (!small.some(Boolean) || A.length < 2)
                    return;
                const by = A.map((_, i) => small[i] ? new Map() : null);
                for (let i = 0; i < n; i++)
                    for (let way = 0; way < 2; way++) {
                        const a = id[i],
                            b = way ? i < n - w ? id[i + w] : a : i % w < w - 1 ? id[i + 1] : a;
                        if (a === b)
                            continue;
                        if (small[a])
                            by[a].set(b, (by[a].get(b) || 0) + (small[b] ? 0.01 : 1));
                        if (small[b])
                            by[b].set(a, (by[b].get(a) || 0) + (small[a] ? 0.01 : 1));
                    }
                // (a full stop, the dot of an i: small, but a mark on one ground and not a blend between two)
                const dot = A.map((a, i) => {
                    if (!small[i] || !seen[i] || full || rough || smear || a.n < scale * scale || !bold[a.k])
                        return false;
                    const about = [...by[i].keys()].filter(b => !small[b]); // (crumbs beside it do not count)
                    return about.length === 1 && bold[a.k][A[about[0]].k] > 3600;
                });
                if (small.every((s, i) => !s || dot[i]))
                    return;
                const goes = A.map((a, i) => {
                    if (!small[i] || !by[i].size || dot[i])
                        return a.k;
                    const [b] = [...by[i]].reduce((p, q) => q[1] > p[1] ? q : p);
                    return small[b] && A[b].n < a.n ? a.k : A[b].k;
                });
                const amid = A.map((a, i) => small[i] && !seen[i] ? [...new Set([...by[i].keys()].map(b => A[b].k))].filter(k => k !== NONE && k !== a.k) : []);
                for (let i = 0; i < n; i++) {
                    const beside = amid[id[i]];
                    if (beside.length < 2) {
                        of[i] = goes[id[i]];
                        continue;
                    }
                    let best = 9e9; // (a blend goes to the nearer of the two it is between)
                    for (const k of beside) {
                        const v = [d[4 * i] - rgb[k][0], d[4 * i + 1] - rgb[k][1], d[4 * i + 2] - rgb[k][2]],
                            e = along(v, v);
                        if (e < best) {
                            best = e;
                            of[i] = k;
                        }
                    }
                }
            }
            areas();
        };
        let least = Math.max(full ? 24 : 6, (full ? 6 : 2.5) * scale * scale, n * (full ? 1e-4 : 4e-6));
        tidy(least);
        while (A.length > (full ? MANY : 12 * MANY)) // (more than can be worked with; lettering is put together below)
            tidy(least *= 1.6);

        // ── which is inside which ──
        const mark = new Uint8Array(n), // of the area in hand: 1 it, 2 outside it, 0 inside it
            each = (a, f) => {
                for (let y = a.y0; y <= a.y1; y++)
                    for (let i = y * w + a.x0; i <= y * w + a.x1; i++)
                        f(i);
            };
        A.forEach((a, me) => {
            each(a, i => mark[i] = id[i] === me ? 1 : 0);
            let top = 0;
            const out = i => {
                if (!mark[i]) {
                    mark[i] = 2;
                    stack[top++] = i;
                }
            };
            for (let x = a.x0; x <= a.x1; x++) {
                out(a.y0 * w + x);
                out(a.y1 * w + x);
            }
            for (let y = a.y0; y <= a.y1; y++) {
                out(y * w + a.x0);
                out(y * w + a.x1);
            }
            while (top) { // (corner to corner too: the area itself is joined by sides)
                const i = stack[--top],
                    x = i % w,
                    y = (i - x) / w;
                for (let v = Math.max(a.y0, y - 1); v <= Math.min(a.y1, y + 1); v++)
                    for (let u = Math.max(a.x0, x - 1); u <= Math.min(a.x1, x + 1); u++)
                        out(v * w + u);
            }
            a.whole = a.n;
            const had = new Set();
            each(a, i => {
                if (!mark[i]) {
                    a.whole++;
                    had.add(id[i]);
                }
            });
            a.has = had;
        });
        A.forEach((a, me) => a.has.forEach(b => {
            if (A[b].in == null || A[A[b].in].whole > a.whole)
                A[b].in = me;
        }));
        const depth = a => a.deep != null ? a.deep : a.deep = a.in == null ? 0 : depth(A[a.in]) + 1;
        A.forEach(depth);
        // a hole is what is inside an area and is what is outside it as well
        // (what is in a hole is a shape again: a word in a table's cell is no hole, though the table's lines are as black)
        A.map(a => a).sort((a, b) => a.deep - b.deep).forEach(a => {
            const p = a.in == null ? null : A[a.in];
            a.hole = a.k === NONE || !!p && !p.hole && p.in != null && A[p.in].k === a.k;
        });
        let order = A.map((_, i) => i).filter(i => !A[i].hole).sort((a, b) => A[a].deep - A[b].deep || A[b].whole - A[a].whole),
            word = null; // of an area, the first drawn of those it is one shape with
        if (order.length > MANY) {
            const words = lettering(A, order, scale);
            order = words.flat();
            word = new Int32Array(A.length);
            words.forEach(g => g.forEach(a => word[a] = g[0]));
        }
        const turn = new Int32Array(A.length).fill(-1);
        order.forEach((a, i) => turn[a] = i);

        // whose the shadows are: of the shapes that are all of what threw one, and little more, the least
        const lost = [];
        for (const f of fade ? fade.cast : []) {
            const by = new Map();
            for (const i of f.core) {
                const k = id[((i / w0 | 0) * scale + (scale >> 1)) * w + (i % w0) * scale + (scale >> 1)];
                by.set(k, (by.get(k) || 0) + 1);
            }
            const mine = order.filter(k => {
                let m = by.get(k) || 0;
                A[k].has.forEach(b => m += by.get(b) || 0);
                return A[k].filter == null && m > 0.95 * f.core.length && A[k].whole < 1.3 * f.all.length * scale * scale;
            });
            if (!mine.length) {
                lost.push(f.all[0]);
                continue;
            }
            A[mine.reduce((a, b) => A[b].whole < A[a].whole ? b : a)].filter = f;
        }

        if (lost.length) { // (a thing of several shapes side by side: its shadow is left as it is seen)
            const not = [...(o && o.not || []), ...lost];
            return pictureSvg(was, w0, h0, { ...o, not, bare: lost.length === fade.cast.length || !!(o && o.not) });
        }

        // ── each drawn ──
        const under = Math.ceil(0.75 * scale) + 2,
            hex = k => '#' + rgb[k].map(v => v.toString(16).padStart(2, '0')).join(''),
            fadeOf = any.map(k => k < fades0 ? -1 : k - fades0),
            ink0 = any.map(k => fadeOf[k] < 0 ? hex(k) : fade.G[fadeOf[k]].plain || `url(#fade${fadeOf[k]})`),
            used = new Set(),
            mix = (i, a, b) => { // how much of pixel i is colour a, the rest being b
                if (a === NONE || b === NONE)
                    return a === NONE ? 1 - d[4 * i + 3] / 255 : d[4 * i + 3] / 255;
                const [r, g, u] = rgb[b],
                    v = [rgb[a][0] - r, rgb[a][1] - g, rgb[a][2] - u];
                return along([d[4 * i] - r, d[4 * i + 1] - g, d[4 * i + 2] - u], v) / (along(v, v) || 1);
            },
            num = v => +(v / scale).toFixed(3),
            paths = [];
        let D = [], // the outlines of the shape in hand
            groups = 0;
        // (as large as any of them is, and used for each)
        const room = (w + 2 * under + 4) * (h + 2 * under + 4),
            within = new Uint8Array(room),
            ink = new Uint8ClampedArray(4 * room),
            other = new Int32Array(room).fill(-1), // the nearest pixel on the other side of the edge, if it is near
            far = new Float32Array(room).fill(9e9);
        let points = 0;
        for (const me of order) {
            const a = A[me],
                x0 = a.x0 - under - 2,
                y0 = a.y0 - under - 2,
                W = a.x1 - a.x0 + 2 * under + 5,
                H = a.y1 - a.y0 + 2 * under + 5,
                has = within, // 1 in it (with what is drawn over it)
                near = [], // the pixels by its edge
                mine = new Uint8Array(A.length);
            mine[me] = 1;
            a.has.forEach(b => mine[b] = 1);
            a.has.forEach(b => { // its holes, and what is in them, are no part of it
                if (A[b].hole && A[b].in === me) {
                    mine[b] = 0;
                    A[b].has.forEach(c => mine[c] = 0);
                }
            });
            const at = (x, y) => x + x0 < 0 || y + y0 < 0 || x + x0 >= w || y + y0 >= h ? -1 : (y + y0) * w + x + x0;
            has.fill(0, 0, W * H);
            ink.fill(0, 0, 4 * W * H);
            for (let y = a.y0; y <= a.y1; y++)
                for (let i = y * w + a.x0, q = (y - y0) * W + a.x0 - x0, end = i + a.x1 - a.x0; i <= end; i++, q++)
                    if (mine[id[i]]) {
                        has[q] = 1;
                        ink[4 * q + 3] = 255;
                    }
            for (let y = 1; y < H - 1; y++)
                for (let x = 1, q = y * W + 1; x < W - 1; x++, q++) {
                    const v = has[q];
                    if (has[q - 1] === v && has[q + 1] === v && has[q - W] === v && has[q + W] === v)
                        continue;
                    const j = at(x, y);
                    if (j < 0)
                        continue;
                    for (let dy = -under; dy <= under; dy++)
                        for (let dx = -under; dx <= under; dx++) {
                            const X = x + dx,
                                Y = y + dy,
                                r = dx * dx + dy * dy,
                                p = Y * W + X;
                            if (X >= 0 && Y >= 0 && X < W && Y < H && r < far[p] && has[p] !== v) {
                                if (other[p] < 0)
                                    near.push(p);
                                far[p] = r;
                                other[p] = j;
                            }
                        }
                }
            for (const q of near) {
                const i = at(q % W, q / W | 0),
                    inside = has[q];
                if (i >= 0) {
                    const out = inside ? other[q] : i;
                    let v = inside;
                    if (turn[id[out]] > turn[me]) { // it goes on under what is drawn after it
                        if (!inside)
                            v = Math.max(0, Math.min(1, under - Math.sqrt(far[q])));
                    } else {
                        const t = mix(i, of[inside ? i : other[q]], of[out]);
                        v = inside ? Math.max(0.51, Math.min(1, t)) : Math.max(0, Math.min(0.49, t));
                    }
                    ink[4 * q + 3] = Math.round(255 * v);
                }
                other[q] = -1;
                far[q] = 9e9;
            }
            let round = 0; // how thick it is, in the picture's own pixels: the two sides of a line must not be let cross
            const rings = ringsOf(ink.subarray(0, 4 * W * H), W, H);
            for (const ring of rings)
                round += ring.length / 1.27;
            const thick = 2 * a.n / round / scale;
            for (const ring of rings) {
                // fitted a unit to a pixel of the picture's own, for which fitRing knows a corner; the pixels' steps evened out first
                const u = Math.min(scale, 2),
                    f = fitRing(evened(ring, (full || rough ? 1.5 : 0.5) * scale).map(q => [q[0] * u / scale, q[1] * u / scale]), u * (full ? 0.5 : rough ? 0.35 : Math.min(0.18, 0.12 * thick)), true);
                if (!f || f.x.length < 2)
                    continue;
                const X = v => num(v * scale / u + x0),
                    Y = v => num(v * scale / u + y0),
                    m = f.x.length;
                let s = `M${X(f.x[0])} ${Y(f.y[0])}`;
                for (let k = 0; k < m; k++) {
                    const e = (k + 1) % m,
                        c = f.c[k];
                    s += c ? `C${X(c[0])} ${Y(c[1])} ${X(c[2])} ${Y(c[3])} ${X(f.x[e])} ${Y(f.y[e])}` : e ? `L${X(f.x[e])} ${Y(f.y[e])}` : '';
                }
                D.push(s + 'Z');
                points += m;
            }
            const next = order[turn[me] + 1];
            if (word && next != null && word[next] === word[me]) // (the rest of its word is still to come)
                continue;
            if (D.length)
                used.add(fadeOf[a.k]),
                paths.push(word && word[me] !== me ? // (a group, so that a word is picked up whole)
                    `<g data-tvf-group="${++groups}"><path data-tvf-letters="" fill="${ink0[a.k]}" fill-rule="evenodd" d="${D.join('')}"/></g>` :
                    `<path${a.filter ? ` style="filter:${a.filter.css}"` : ''} fill="${ink0[a.k]}" fill-rule="evenodd" d="${D.join('')}"/>`);
            D = [];
        }
        const defs = [...used].filter(k => k >= 0).map(k => fade.G[k].svg(1)).join('');
        return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(w)} ${num(h)}">\n${defs && `<defs>${defs}</defs>\n`}${paths.join('\n')}\n</svg>`, colours: K, shapes: paths.length, points, full, fades: [...used].filter(k => k >= 0 && !fade.G[k].plain).length, shadows: fade ? fade.cast.length : 0 };
    }
    return pictureSvg;
})();
