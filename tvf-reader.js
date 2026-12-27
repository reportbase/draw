// tvf-reader.js — the .tvf reader: a curve file's text in, its curves' leaves out.
// ============================================================================
// THE SOURCE, and the editor's own lines. parseTvfText was a stretch of draw.html's script; it is cut out
// here unchanged (12 Nov 2026), line for line and at the editor's indent, as the SVG importer was the same
// day (svg-import.js) and the curve library before them (tvf-core.js). draw.html loads it with a plain
// <script src> before its own script, which works served and opened from disk alike. It reads nothing but
// the text it is given, so it also runs under Node, where it exports parseTvfText.
//
// tvfLeavesOf (25 Dec 2026) makes the leaves of a shape saved by its corners alone. The gallery's pages, which read
// a .tvf with small readers of their own, carry a copy of it (npm run sync), so it calls nothing outside itself. The
// same goes for tvfWhole (27 Dec 2026), which writes out the copies of a shape that a file says once.
//
// Three consumers. draw.html loads it. The 3d repo's 3d.html and the games repo's games.html each carry a
// VERBATIM copy of the block below, from the TVF LOAD heading through the end of parseTvfText, between their
// "copied from draw.html, unchanged: tvf-reader" markers, and each has a draw-sync check that fails once
// its copy differs: after changing the block, copy it into both. The lines kept their indent so those
// copies are still this text. It was the last block either copied out of draw.html itself.
//
// What the editor does with the curves it returns (fitting them to the page: tvfFitToWorld; the corners a
// saved exact shape carries: EXACT SHAPES IN A .tvf) reads the editor's state and stays in draw.html.
'use strict';

        // ────────────────────────────────────────────────────────────────────
        // TVF LOAD
        // ────────────────────────────────────────────────────────────────────

        // A SHAPE SAVED WITHOUT ITS LEAVES (papers/tvf.md §2.9, 25 Dec 2026, Tom: "yes, leave out the redundant
        // leaves"). `TVF 0 1 2` has no rows: its #meta tags give the shape as drawn, by its corners, and its leaves
        // would only say it again. They are worked out here for a reader that goes by leaves: as many as `leafcount`
        // says (256 without it), evenly along the outline from its first corner, or from the middle of the edge into it
        // where that one is rounded; an open line's at the places of a chord row (§2.11), out along it and back. Holes
        // are left out, as they are of any leaves. Null when the tags give no shape.
        function tvfLeavesOf(meta) {
            const nums = t => String(t || '').trim().split(/\s+/).filter(Boolean).map(Number);
            const v = nums(meta.corners),
                n = v.length / 2,
                open = meta.exact === 'line';
            if (!(open || meta.exact === 'polygon') || n % 1 || n < 2 || !v.every(Number.isFinite))
                return null;
            const X = v.filter((_, k) => k % 2 === 0),
                Y = v.filter((_, k) => k % 2),
                R = nums(meta.radii),
                S = new Set(nums(meta.smooth)),
                C = X.map(() => null);
            for (const part of (meta.curves || '').split(',')) {
                const w = nums(part);
                if (w.length === 5 && w.every(Number.isFinite) && w[0] in C)
                    C[w[0]] = w.slice(1);
            }
            if (!open && n < 3 && !C.some(Boolean))
                return null;
            const at = k => open && (k < 0 || k >= n) ? -1 : (k + n) % n;
            // the way through a smooth corner: along the circle through it and the corners either side
            const way = k => {
                const i = at(k - 1),
                    j = at(k + 1);
                if (!S.has(k) || i < 0 || j < 0)
                    return null;
                const ax = X[i] - X[k],
                    ay = Y[i] - Y[k],
                    bx = X[j] - X[k],
                    by = Y[j] - Y[k],
                    A = ax * ax + ay * ay,
                    B = bx * bx + by * by,
                    tx = A * bx - B * ax,
                    ty = A * by - B * ay,
                    L = Math.hypot(tx, ty) * (tx * (bx - ax) + ty * (by - ay) < 0 ? -1 : 1);
                return L ? [tx / L, ty / L] : null;
            };
            // an edge's two control points: its own, or its smooth ends', each handle as long as an arc of a circle
            // asks for (2/3 of the chord over 1 + the cosine between them); null for a straight edge
            const edge = (a, b) => {
                if (C[a] || !(S.has(a) || S.has(b)))
                    return C[a];
                const dx = X[b] - X[a],
                    dy = Y[b] - Y[a],
                    c = Math.hypot(dx, dy),
                    o = [X[a] + dx / 3, Y[a] + dy / 3, X[b] - dx / 3, Y[b] - dy / 3];
                for (const [k, q, side] of [[a, 0, 1], [b, 2, -1]]) {
                    const t = c > 0 ? way(k) : null;
                    if (!t)
                        continue;
                    const h = side * c * 2 / 3 / (1 + Math.max(0, (t[0] * dx + t[1] * dy) / c));
                    o[q] = X[k] + t[0] * h;
                    o[q + 1] = Y[k] + t[1] * h;
                }
                return o;
            };
            // a rounded corner's arc: where it starts and ends on the two edges, no further than half way along the
            // shorter, and the weight that makes a quadratic on the corner the circle's; null for a sharp corner
            const arc = k => {
                const i = at(k - 1),
                    j = at(k + 1);
                if (R.length !== n || !(R[k] > 0) || i < 0 || j < 0 || n < 3 || S.has(i) || S.has(k) || S.has(j) || C[i] || C[k])
                    return null;
                const u = Math.hypot(X[i] - X[k], Y[i] - Y[k]),
                    w = Math.hypot(X[j] - X[k], Y[j] - Y[k]);
                if (u < 1e-12 || w < 1e-12)
                    return null;
                const c = ((X[i] - X[k]) * (X[j] - X[k]) + (Y[i] - Y[k]) * (Y[j] - Y[k])) / u / w;
                if (Math.abs(c) > 1 - 5e-7)
                    return null; // doubled back, or straight on
                const t = Math.min(R[k] * Math.sqrt((1 + c) / (1 - c)), u / 2, w / 2);
                return [X[k] + (X[i] - X[k]) * t / u, Y[k] + (Y[i] - Y[k]) * t / u, X[k] + (X[j] - X[k]) * t / w,
                Y[k] + (Y[j] - Y[k]) * t / w, Math.sqrt((1 - c) / 2)];
            };
            // the outline as points, a curve or an arc in 32 steps
            const half = !open && arc(0),
                P = half ? [[(X[n - 1] + X[0]) / 2, (Y[n - 1] + Y[0]) / 2]] : [[X[0], Y[0]]];
            for (let q = half ? 0 : 1; q < (half || open ? n : n + 1); q++) {
                const b = q % n,
                    a = at(b - 1),
                    e = edge(a, b),
                    g = e ? null : arc(b);
                for (let i = 1; i <= 32 && (e || g); i++) {
                    const t = i / 32,
                        s = 1 - t;
                    if (e)
                        P.push([0, 1].map(d => s * s * s * [X, Y][d][a] + 3 * s * s * t * e[d] + 3 * s * t * t * e[2 + d] + t * t * t * [X, Y][d][b]));
                    else {
                        if (i === 1)
                            P.push([g[0], g[1]]);
                        P.push([0, 1].map(d => (s * s * g[d] + 2 * s * t * g[4] * [X, Y][d][b] + t * t * g[2 + d]) / (s * s + 2 * s * t * g[4] + t * t)));
                    }
                }
                if (!e && !g)
                    P.push([X[b], Y[b]]);
            }
            if (half)
                P.push(P[0]);
            const cum = [0];
            for (let i = 1; i < P.length; i++)
                cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
            const count = Math.round(+meta.leafcount),
                N = count >= 3 && count <= 65536 ? count : 256,
                x = new Float64Array(N),
                y = new Float64Array(N);
            for (let k = 0, i = 0; k < N; k++) {
                if (open && 2 * k >= N) { // the way back
                    x[k] = x[N - 1 - k];
                    y[k] = y[N - 1 - k];
                    continue;
                }
                const d = cum[cum.length - 1] * (open ? Math.sin((2 * k + 1) * Math.PI / (2 * N)) ** 2 : k / N);
                while (i < P.length - 2 && cum[i + 1] < d)
                    i++;
                const f = cum[i + 1] > cum[i] ? Math.min(1, (d - cum[i]) / (cum[i + 1] - cum[i])) : 0;
                x[k] = P[i][0] + (P[i + 1][0] - P[i][0]) * f;
                y[k] = P[i][1] + (P[i + 1][1] - P[i][1]) * f;
            }
            // the leaves that were pushed, "k dx dy dx dy …" for each run of them from the k-th on: how far off those places
            // (an open line's with the one that lies on it, on the way back)
            for (const part of (meta.push || '').split(',')) {
                const w = nums(part),
                    ok = w.length % 2 && w[0] >= 0 && w[0] % 1 === 0 && w.every(Number.isFinite);
                for (let i = 1; ok && i < w.length; i += 2) {
                    const k = (w[0] + (i - 1) / 2) % N;
                    for (const j of new Set(open ? [k, N - 1 - k] : [k])) {
                        x[j] += w[i];
                        y[j] += w[i + 1];
                    }
                }
            }
            return { x, y };
        }

        // A SHAPE SAID ONCE, AND ITS COPIES (papers/tvf.md §2.16, 27 Dec 2026, Tom: "store each letter once in tvf next").
        // `original:3` is a shape that is not drawn where it stands: it is there to be copied, and its corners are in units of
        // its own. `copies` is where it is drawn, it and others, "x y a b: 3 0 0, 5 640, …": the number of each and how far
        // along and up from x, y its own 0 0 lies (how far up is as before where it is left out), all of it in those units,
        // which a and b size and turn. This gives a file's text with every copy written out as a document of its own, which
        // is what the file means, so a reader that begins with it need know nothing else of the two tags. The first copy has
        // all that is said of them, and the others all but what is said once of a group of shapes: its name, a note, its words.
        // Text that has neither tag comes back as it is.
        function tvfWhole(text) {
            if (!/^\s*#meta\s+(original|copies)\s*:/m.test(text))
                return text;
            const originals = new Map(),
                nums = t => (t || '').trim().split(/\s+/).filter(Boolean).map(Number),
                N = '([-+.\\de]+)',
                pair = new RegExp(`${N}\\s+${N}`, 'gi'),
                edge = new RegExp(`(\\d+)\\s+${N}\\s+${N}\\s+${N}\\s+${N}`, 'gi'),
                isShape = /^(exact|corners|radii|smooth|curves|holes|holesmooth|holecurves)$/;
            return String(text).split(/^(?=[ \t]*TVF\s+\d+\s+\d+\s+\d+\s*$)/m).map((doc, i) => {
                const meta = [...doc.matchAll(/^\s*#meta\s*([^:\n]*?)\s*:(.*)$/gm)].map(m => [m[1], m[2].trim()]),
                    said = Object.fromEntries(meta);
                if (said.original !== undefined) { // (the last of its number so far, so that files may be joined end to end)
                    originals.set(+said.original, meta.filter(m => isShape.test(m[0])));
                    return '';
                }
                if (said.copies === undefined)
                    return doc;
                const tags = meta.filter(m => m[0] !== 'copies' && !isShape.test(m[0])),
                    out = [];
                for (const frame of said.copies.split('|')) {
                    const [place, list] = frame.split(':'),
                        [x, y, a, b = 0] = nums(place),
                        put = v => String(+v.toPrecision(12));
                    let up = 0;
                    for (const one of (list || '').split(',')) {
                        const [n, along, v = up] = nums(one),
                            shape = originals.get(n),
                            at = (_, p, q) => put(x + a * (+p + along) - b * (+q + up)) + ' ' + put(y + b * (+p + along) + a * (+q + up));
                        up = v;
                        if (![x, y, a, b, along, up].every(Number.isFinite) || !(a || b))
                            throw new Error('copies: one of them is not "number along up", after "x y a b:"');
                        if (!shape)
                            throw new Error(`copies: number ${n} is copied, and no original ${n} stands above it`);
                        out.push(['TVF 0 1 2', ...(out.length ? tags.filter(([k]) => !/^(name|note|words|source)$/.test(k)) : tags).map(([k, t]) =>
                            `#meta ${k}:${out.length && k === 'group' ? t.split('|').map(g => g.split('=')[0].trim()).join(' | ') : t}`),
                        ...shape.map(([k, t]) => `#meta ${k}:${k === 'corners' || k === 'holes' ? t.replace(pair, at)
                            : k === 'curves' || k === 'holecurves' ? t.replace(edge, (_, e, p, q, r, s) => `${e} ${at(0, p, q)} ${at(0, r, s)}`)
                            : k === 'radii' ? nums(t).map(r => put(r * Math.hypot(a, b))).join(' ') : t}`), ''].join('\n'));
                    }
                }
                return out.join('\n') + '\n';
            }).join('');
        }

        // Parse a TVF curve file: header `TVF W H C`, then #meta lines, then
        // (H × C) data rows each of the form `<rung> <coeff_0> ... <coeff_{W-1}>`.
        //
        // We accept three shapes:
        //   - `TVF N 1 2`  → single closed curve, N leaves, 2 channels (x, y).
        //                    Each file = one subpath. This is the form the demo
        //                    currently writes.
        //   - `TVF 0 1 2`  → a shape given by its corners alone, with no rows (tvfLeavesOf).
        //   - `TVF N S 2`  → legacy multi-row form (deprecated but still readable).
        //                    Each row = one independent subpath, S subpaths total.
        //                    Treated as `S × (TVF N 1 2)` for everything downstream.
        //
        // Anything else (surface files, different channel counts) is rejected
        // with a useful error rather than guessed at.
        function parseTvfText(text) {
            // Walk the file reading TVF blocks until exhausted. A "block" is one
            // `TVF W H C` header plus its #meta tags plus its H × C data rows.
            // Three cases are handled by this single loop:
            //
            //   - One block, H=1: a single curve (the demo's current save format).
            //   - One block, H>1: a legacy multi-row bundle (TVF N S 2).
            //   - Multiple blocks: concatenated single-curve files (e.g. produced
            //     by `cat *.tvf > combined.tvf` from a multi-subpath save).
            //
            // Each row × channel pair becomes one subpath in the output array.
            // Per §2.4 row order: all channels of row 0 first, then row 1, etc.
            const lines = tvfWhole(text).split(/\r?\n/);
            let i = 0;
            // Skip leading blanks
            while (i < lines.length && !lines[i].trim())
                i++;
            if (i >= lines.length)
                throw new Error('empty file');

            const subpaths = [];
            const allMeta = {};
            let blockCount = 0;

            while (i < lines.length) {
                // Skip blank lines AND comments between blocks. Comments matter: every multi-shape
                // document this app produces — the clipboard copy, and now the save — separates its
                // blocks with a `# --- next subpath ---` marker, and the header check below treats
                // anything that is not a header as junk and STOPS. So a 120-shape file loaded as one
                // shape and the other 119 were silently dropped. #meta lines are not skipped here;
                // they belong to a block and are read after its header.
                while (i < lines.length && (!lines[i].trim() || lines[i].trim().startsWith('#')))
                    i++;
                if (i >= lines.length)
                    break;

                // Expect a header
                const headerMatch = lines[i].trim().match(/^TVF\s+(\d+)\s+(\d+)\s+(\d+)\s*$/);
                if (!headerMatch) {
                    if (blockCount === 0) {
                        throw new Error('not a TVF file (expected "TVF W H C" header)');
                    }
                    // After the first block, anything else is allowed to be junk; stop.
                    break;
                }
                i++;
                const W = +headerMatch[1],
                    H = +headerMatch[2],
                    C = +headerMatch[3];
                if (C !== 2) {
                    throw new Error(`block ${blockCount + 1}: unsupported channel count ${C} (curves only)`);
                }
                if (H < 1 || W < 2 && !(W === 0 && H === 1)) { // 0: a shape saved without its leaves
                    throw new Error(`block ${blockCount + 1}: bad dimensions ${W}×${H}`);
                }

                // Collect this block's #meta tags
                const blockMeta = {};
                while (i < lines.length && lines[i].trim().startsWith('#meta')) {
                    const tag = lines[i].trim().slice(5).trim();
                    const colon = tag.indexOf(':');
                    if (colon > 0) {
                        const k = tag.slice(0, colon).trim(),
                            v = tag.slice(colon + 1).trim();
                        allMeta[k] = v;
                        blockMeta[k] = v;
                    }
                    i++;
                }
                // Optional cosmetic fill for this block's subpaths (readers may ignore).
                let blockFill = null;
                if (blockMeta.fill) {
                    blockFill = {
                        color: blockMeta.fill,
                        opacity: blockMeta.fillOpacity != null ? +blockMeta.fillOpacity : 1
                    };
                }
                const blockStroke = blockMeta.stroke || null;
                const blockName = blockMeta.name || null;
                const blockNote = blockMeta.note || null;
                const curve = (leafX, leafY) => ({
                    leafX,
                    leafY,
                    fill: blockFill,
                    stroke: blockStroke,
                    gname: blockName,
                    note: blockNote
                });
                if (W === 0) { // no rows: its corners say what it is, and its leaves are worked out from them
                    const made = tvfLeavesOf(blockMeta);
                    if (!made)
                        throw new Error(`block ${blockCount + 1}: its header says 0 values, and it has no corners to make a shape from`);
                    while (i < lines.length && !lines[i].trim())
                        i++;
                    if (i < lines.length && /^[+-]?[\d.]/.test(lines[i].trim()))
                        throw new Error(`block ${blockCount + 1}: its header says 0 values, and rows follow`);
                    subpaths.push(curve(made.x, made.y));
                    blockCount++;
                    continue;
                }
                // THE ENDS OF A ROW (papers/tvf.md §2.11, 25 Dec 2026): what lies past them. An open curve is held
                // with its mirror image, which is the row followed by itself backwards, read as any closed row is:
                // out along the curve and back over it. `chord` also gathers the leaves towards the ends; x and y
                // are gathered alike, so the curve they trace is read the same way.
                const ends = blockMeta.ends || 'wrap';
                if (ends !== 'wrap' && ends !== 'mirror' && ends !== 'chord') {
                    throw new Error(`block ${blockCount + 1}: unknown ends "${ends}" (wrap, mirror or chord)`);
                }

                // Read H rows × C channels = H*C data lines.
                //
                // HOW MANY LEAVES A CURVE HAS (papers/tvf.md §2.1, 25 Dec 2026): as many as its rows hold. The
                // header says how many, and whoever wrote the file by hand, or a language model, can say it wrong.
                // Where the x row and the y row are as long as each other they are believed over the header. Where
                // they are not, nothing says which leaf is missing, and the file is refused. (Until then a row that
                // came up short was refused whatever the other held, and one with more had the rest dropped without
                // a word, and part of the outline with it.)
                for (let row = 0; row < H; row++) {
                    const where = `block ${blockCount + 1}` + (H > 1 ? ` curve ${row + 1}` : '');
                    const rows = [];
                    let bands = true;
                    for (let ch = 0; ch < C; ch++) {
                        while (i < lines.length && !lines[i].trim())
                            i++;
                        if (i >= lines.length) {
                            throw new Error(`block ${blockCount + 1}: unexpected end of file at row ${row} channel ${ch}`);
                        }
                        const parts = lines[i++].trim().split(/\s+/);
                        // parts[0] is the rung (provenance); reconstruction uses raw values.
                        if (!/^[+-]?\d+$/.test(parts[0]) || Math.abs(parts[0]) > 128)
                            bands = false;
                        const vals = parts.slice(1).map(Number),
                            word = vals.findIndex(v => !Number.isFinite(v));
                        if (word >= 0 && word < W)
                            throw new Error(`${where}: value ${word + 1} of its ${'xy'[ch]} row is not a number`);
                        // a note after the last value is no leaf
                        rows.push(word < 0 ? vals : vals.slice(0, word));
                    }
                    const n = rows[0].length;
                    if (rows[1].length !== n) {
                        throw new Error(`${where}: its x row has ${n} values and its y row ${rows[1].length}. `
                        + `They must have the same number (the header says ${W})`);
                    }
                    // Rows with no band give up their first leaf in its place, and both come out one short.
                    if (n !== W && (n < 2 || !bands)) {
                        throw new Error(`${where}: the header says ${W} values and its rows have ${n}`
                        + (bands ? '' : ', not counting the first number, which should be the row\'s band (−128 to 127)'));
                    }
                    const channels = rows.map(v => ends === 'wrap' ? Float64Array.from(v)
                    : Float64Array.from({length: 2 * n}, (_, k) => v[k < n ? k : 2 * n - 1 - k]));
                    subpaths.push(curve(channels[0], channels[1]));
                }
                blockCount++;
            }

            if (subpaths.length === 0)
                throw new Error('no signals found in file');
            return {
                subpaths,
                meta: allMeta,
                blockCount
            };
        }

if (typeof module !== 'undefined' && module.exports)
    module.exports = { parseTvfText, tvfLeavesOf, tvfWhole };
