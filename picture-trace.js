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
    const NONE = 255; // the colour of what is clear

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
                r = [0, 1, 2, 3].map(k => 4 * W * Math.max(0, Math.min(h - 1, y + k)));
            for (let X = 0; X < W; X++) {
                const i = 4 * X,
                    v = j => q[0] * M[r[0] + i + j] + q[1] * M[r[1] + i + j] + q[2] * M[r[2] + i + j] + q[3] * M[r[3] + i + j],
                    full = Math.max(1, Math.min(255, v(3)));
                for (let j = 0; j < 3; j++)
                    out[4 * (Y * W + X) + j] = v(j) * 255 / full;
                out[4 * (Y * W + X) + 3] = v(3);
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

    function pictureSvg(d, w, h, o) {
        const { ringsOf, fitRing } = svgWordsOut,
            { most = 16 } = o || {},
            w0 = w,
            h0 = h,
            n0 = w * h,
            L0 = new Float32Array(3 * n0),
            flat = new Uint8Array(n0);
        for (let i = 0; i < n0; i++)
            lab(d[4 * i], d[4 * i + 1], d[4 * i + 2], L0, 3 * i);
        const step = 0.02 ** 2,
            apart = (i, j) => (L0[3 * i] - L0[3 * j]) ** 2 + (L0[3 * i + 1] - L0[3 * j + 1]) ** 2 + (L0[3 * i + 2] - L0[3 * j + 2]) ** 2,
            between = (i, a, b) => { // the pixel i is a step on the way from a to b
                const p = apart(i, a),
                    q = apart(i, b);
                return p > step && q > step && apart(a, b) > Math.max(p, q);
            };
        for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
                const i = y * w + x,
                    l = x ? i - 1 : i,
                    r = x < w - 1 ? i + 1 : i,
                    u = y ? i - w : i,
                    v = y < h - 1 ? i + w : i;
                if (d[4 * i + 3] > 250)
                    flat[i] = [l, r, u, v].every(j => apart(i, j) <= step && d[4 * j + 3] > 250) ? 2 : between(i, l, r) || between(i, u, v) ? 0 : 1;
            }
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
        let { P, full } = coloursOf(d, L0, flat, n0, Math.min(most, 200), rough ? 0.07 : 0.025);
        if (full && !rough)
            ({ P, full } = coloursOf(d, L0, flat, n0, Math.min(most, 200), 0.06));
        if (!P.length)
            return { svg: null, colours: 0, shapes: 0 };
        // A colour between two others, and found where those two meet, is the edge between them and no colour of the picture's
        // (a JPEG's edges are wide enough to have some); one between two and found elsewhere is its own (a nose).
        if (!full)
            for (let k = P.length - 1; k > 0 && P.length > 2; k--) {
                const c = P[k],
                    of = new Uint8Array(n0),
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
                for (let i = 0; i < n0; i++) {
                    let best = 9;
                    P.forEach((q, m) => {
                        const e = (L0[3 * i] - q[0]) ** 2 + (L0[3 * i + 1] - q[1]) ** 2 + (L0[3 * i + 2] - q[2]) ** 2;
                        if (e < best) {
                            best = e;
                            of[i] = m;
                        }
                    });
                }
                let its = 0,
                    met = 0;
                for (let y = 0; y < h; y++)
                    for (let x = 0; x < w; x++) {
                        if (of[y * w + x] !== k)
                            continue;
                        const by = new Set();
                        for (let v = Math.max(0, y - 3); v <= Math.min(h - 1, y + 3); v++)
                            for (let u = Math.max(0, x - 3); u <= Math.min(w - 1, x + 3); u++)
                                by.add(of[v * w + u]);
                        its++;
                        met += pairs.some(([a, b]) => by.has(a) && by.has(b));
                    }
                if (met > 0.5 * its)
                    P.splice(k, 1);
            }
        // (nor is one a colour that is found in thin marks alone and is another laid thinner still: a line a little under a pixel
        // wide is never all of its colour)
        if (!full && !rough && P.length > 2) {
            const solid = P.map(() => 0),
                far = P.map(() => 9e9),
                byte = P.map(() => [0, 0, 0]);
            for (let i = 0; i < n0; i++) {
                if (!flat[i])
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
        const K = P.length,
            off = (L, i, k) => (L[3 * i] - P[k][0]) ** 2 + (L[3 * i + 1] - P[k][1]) ** 2 + (L[3 * i + 2] - P[k][2]) ** 2,
            nearest = (L, i, among) => among.reduce((k, q) => off(L, i, q) < off(L, i, k) ? q : k),
            any = P.map((_, k) => k),
            sure = new Uint8Array(n0).fill(NONE); // whose a pixel is that is all of one colour
        for (let i = 0; i < n0; i++) {
            const k = flat[i] ? nearest(L0, i, any) : NONE;
            sure[i] = flat[i] === 2 || flat[i] && off(L0, i, k) < 0.0009 ? k : NONE;
        }

        const rgb = P.map((c, k) => { // the picture's own byte for it, where it has one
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
            hue = rough ? 0.02 : 1,
            along = (u, v) => hue * (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) + light * (0.299 * u[0] + 0.587 * u[1] + 0.114 * u[2]) * (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]);

        // A LINE NO WIDER THAN A PIXEL is seldom all of its colour anywhere: it lies across two rows, half in each, and half is
        // not enough to be seen. So where a pixel stands out from both its neighbours it is noted what it stands out as, and
        // from what; the line itself is found below, on the larger picture.
        const thin = new Uint8Array(n0).fill(NONE), // what it stands out as, and from what
            from = new Uint8Array(n0).fill(NONE);
        if (!full && !rough && K > 1) {
            const share = new Float32Array(n0);
            for (let i = 0; i < n0; i++) {
                if (sure[i] !== NONE)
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
        for (let y = 0; y < h0; y++)
            for (let x = 0; x < w0; x++) {
                let among = any;
                for (let r = rough ? 3 : 1; r <= 5 && among === any && !full; r++) {
                    const has = new Set();
                    for (let v = Math.max(0, y - r); v <= Math.min(h0 - 1, y + r); v++)
                        for (let u = Math.max(0, x - r); u <= Math.min(w0 - 1, x + r); u++)
                            for (const k of [sure[v * w0 + u], thin[v * w0 + u]])
                                if (k !== NONE)
                                    has.add(k);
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
                            const far = k => {
                                const v = [d[4 * i] - rgb[k][0], d[4 * i + 1] - rgb[k][1], d[4 * i + 2] - rgb[k][2]];
                                return along(v, v);
                            };
                            of[i] = among.reduce((k, q) => far(q) < far(k) ? q : k);
                        }
                    }
            }
        // and where it is fainter still, its crest is followed: what is nearly as strong as it gets across it is the line
        const round = Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)].map(v => Math.round(0.9 * scale * v)));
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
                        const c = rgb[thin[q]].map((c, k) => c - rgb[from[q]][k]),
                            l = along(c, c) * (q === i0 ? 1.01 : 1);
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
                const a = { k: of[s], n: 0, x0: w, y0: h, x1: 0, y1: 0 },
                    me = A.push(a) - 1;
                let top = 0;
                stack[top++] = s;
                id[s] = me;
                while (top) {
                    const i = stack[--top],
                        x = i % w,
                        y = (i - x) / w;
                    a.n++;
                    a.x0 = Math.min(a.x0, x);
                    a.x1 = Math.max(a.x1, x);
                    a.y0 = Math.min(a.y0, y);
                    a.y1 = Math.max(a.y1, y);
                    if (x && id[i - 1] < 0 && of[i - 1] === a.k)
                        id[stack[top++] = i - 1] = me;
                    if (x < w - 1 && id[i + 1] < 0 && of[i + 1] === a.k)
                        id[stack[top++] = i + 1] = me;
                    if (y && id[i - w] < 0 && of[i - w] === a.k)
                        id[stack[top++] = i - w] = me;
                    if (y < h - 1 && id[i + w] < 0 && of[i + w] === a.k)
                        id[stack[top++] = i + w] = me;
                }
            }
        };
        const tidy = least => {
            for (let round = 0; round < 6; round++) {
                areas();
                // too small to be anything, or nowhere the colour it is given (a blend between two others that is by chance like a third)
                const seen = A.map(a => full || rough || a.k === NONE);
                for (let i = 0; i < n0; i++) {
                    const a = id[((i / w0 | 0) * scale + (scale >> 1)) * w + (i % w0) * scale + (scale >> 1)];
                    if (sure[i] === A[a].k || thin[i] === A[a].k && Math.hypot(...rgb[thin[i]].map((v, j) => v - rgb[from[i]][j])) > 60)
                        seen[a] = true;
                }
                const small = A.map((a, i) => a.n < least || !seen[i] && a.n < 40 * scale * scale);
                if (!small.some(Boolean) || A.length < 2)
                    return;
                const by = A.map((_, i) => small[i] ? new Map() : null);
                for (let i = 0; i < n; i++)
                    for (const j of [i % w < w - 1 ? i + 1 : i, i < n - w ? i + w : i]) {
                        const a = id[i],
                            b = id[j];
                        if (a === b)
                            continue;
                        if (small[a])
                            by[a].set(b, (by[a].get(b) || 0) + (small[b] ? 0.01 : 1));
                        if (small[b])
                            by[b].set(a, (by[b].get(a) || 0) + (small[a] ? 0.01 : 1));
                    }
                const goes = A.map((a, i) => {
                    if (!small[i] || !by[i].size)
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
        while (A.length > 600) // (more than can be worked with)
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
        const order = A.map((_, i) => i).filter(i => !A[i].hole).sort((a, b) => A[a].deep - A[b].deep || A[b].whole - A[a].whole),
            turn = new Int32Array(A.length).fill(-1);
        order.forEach((a, i) => turn[a] = i);

        // ── each drawn ──
        const under = Math.ceil(0.75 * scale) + 2,
            hex = k => '#' + rgb[k].map(v => v.toString(16).padStart(2, '0')).join(''),
            mix = (i, a, b) => { // how much of pixel i is colour a, the rest being b
                if (a === NONE || b === NONE)
                    return a === NONE ? 1 - d[4 * i + 3] / 255 : d[4 * i + 3] / 255;
                const [r, g, u] = rgb[b],
                    v = [rgb[a][0] - r, rgb[a][1] - g, rgb[a][2] - u];
                return along([d[4 * i] - r, d[4 * i + 1] - g, d[4 * i + 2] - u], v) / (along(v, v) || 1);
            },
            num = v => +(v / scale).toFixed(3),
            paths = [];
        let points = 0;
        for (const me of order) {
            const a = A[me],
                x0 = a.x0 - under - 2,
                y0 = a.y0 - under - 2,
                W = a.x1 - a.x0 + 2 * under + 5,
                H = a.y1 - a.y0 + 2 * under + 5,
                has = new Uint8Array(W * H), // 1 in it (with what is drawn over it)
                ink = new Uint8ClampedArray(4 * W * H),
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
            for (let y = 0; y < H; y++)
                for (let x = 0; x < W; x++) {
                    const i = at(x, y);
                    has[y * W + x] = i >= 0 && mine[id[i]] ? 1 : 0;
                }
            const other = new Int32Array(W * H).fill(-1), // the nearest pixel on the other side of the edge, if it is near
                far = new Float32Array(W * H).fill(9e9);
            for (let y = 1; y < H - 1; y++)
                for (let x = 1; x < W - 1; x++) {
                    const q = y * W + x,
                        j = at(x, y),
                        v = has[q];
                    if (j < 0 || has[q - 1] === v && has[q + 1] === v && has[q - W] === v && has[q + W] === v)
                        continue;
                    for (let dy = -under; dy <= under; dy++)
                        for (let dx = -under; dx <= under; dx++) {
                            const X = x + dx,
                                Y = y + dy,
                                r = dx * dx + dy * dy,
                                p = Y * W + X;
                            if (X >= 0 && Y >= 0 && X < W && Y < H && r < far[p] && has[p] !== v) {
                                far[p] = r;
                                other[p] = j;
                            }
                        }
                }
            for (let y = 0; y < H; y++)
                for (let x = 0; x < W; x++) {
                    const i = at(x, y),
                        q = y * W + x,
                        inside = has[q];
                    let v = inside;
                    if (i >= 0 && other[q] >= 0) {
                        const out = inside ? other[q] : i;
                        if (turn[id[out]] > turn[me]) // it goes on under what is drawn after it
                            v = inside ? 1 : Math.max(0, Math.min(1, under - Math.sqrt(far[q])));
                        else {
                            const t = mix(i, of[inside ? i : other[q]], of[out]);
                            v = inside ? Math.max(0.51, Math.min(1, t)) : Math.max(0, Math.min(0.49, t));
                        }
                    }
                    ink[4 * q + 3] = Math.round(255 * v);
                }
            let round = 0; // how thick it is, in the picture's own pixels: the two sides of a line must not be let cross
            const D = [],
                rings = ringsOf(ink, W, H);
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
            if (D.length)
                paths.push(`<path fill="${hex(a.k)}" fill-rule="evenodd" d="${D.join('')}"/>`);
        }
        return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(w)} ${num(h)}">\n${paths.join('\n')}\n</svg>`, colours: K, shapes: paths.length, points, full };
    }
    return pictureSvg;
})();
