// svg-words.js: the words of an opened SVG file, as outlines. svgWordsOut(text) in, the same SVG with every label's
// letters beside it as paths out, for the exact importer (parseSvgExact, in draw.html) to read like any other path.
// ============================================================================
// (27 Dec 2026, Tom: "Work on words next".) Until now a file's words were dropped without a word said about it, and of
// 389 public SVGs gathered to measure it 342 have some: 208 as <text>, 147 as a web page inside a <foreignObject>,
// which is how Mermaid writes a label.
//
// THE BROWSER LAYS THE WORDS OUT, NOT THIS FILE. Where a letter stands is the sum of a dozen rules (anchors, tspans,
// dx, letter-spacing, textLength, a baseline of its own, wrapped lines, lists…) and the browser has them all. So the
// file's SVG is put in a frame of its own, off the page, and asked: getStartPositionOfChar for <text>, a Range's
// rectangles for a web page's words. The frame is there so that this page's styles do not reach the file's words. It
// is sealed: no script runs in it and nothing is fetched from it, so a font or a style sheet the file names on the
// web is not used.
//
// WORDS SET AGAIN ARE SET IN THE PAGE (29 Dec 2026). The frame has the fonts of this machine and not the page's own, so a
// word in one of those (DM Serif Display, DM Mono) was retyped in a plain one. What svgWordsAgain writes is draw's own, with
// nothing in it to run or to fetch (`own`): it is laid out in the page, in a shadow root, which the page's fonts reach and
// its styles do not.
//
// A LETTER IS TRACED ONCE for each font it is met in, at WORD_PX pixels an em, and laid wherever it stands. The
// browser will draw a letter and never say what its outline is; the outline is read off the drawing (ringsOf) and
// fitted with corners and cubics (fitRing), about 16 points a Latin letter and under a hundredth of its ink out. What
// comes out is the letter in the font this machine has. Scripts whose letters join or change with their neighbours
// (Arabic, Hebrew, the Indic ones, Thai) are traced a word at a time.
//
// NOT DONE: a colour emoji has no one outline and is left out (`left` says which); a font the file carries inside
// itself is not waited for; a drawing inside a web page inside the file keeps its words to itself; bullets and other
// things CSS draws without letters.
//
// WORDS THAT CAN BE TYPED OVER (the same day, Tom: "yes", to words that can be edited next). A label's <g> says in
// data-tvf-typed what it was typed as (`typing`, below): the editor keeps that beside the letters, and svgWordsOut.again
// makes of it, and of other words, an SVG with that label alone, for the same browser to lay out in the same way. Each
// letter says in data-tvf-part which of the label's fonts it is in, so that the new ones can be painted as the old.
// Not for letters that turn along a path, run down the page or are written from the right: those are shapes and no more.
//
// A classic script with one global. It reads the browser and nothing of the editor's.
'use strict';

const svgWordsOut = (() => {
    const WORD_PX = 256, // an em of the drawing a letter is read from
        WORD_FIT = 0.3, // how far, in those pixels, a fitted outline may lie from the traced one
        WORD_CACHE = 4000, // letters kept
        NS = 'http://www.w3.org/2000/svg',
        XHTML = 'http://www.w3.org/1999/xhtml',
        AWAY = 'defs, symbol, clipPath, mask, pattern, marker',
        JOINED = /[\u0590-\u109f\u1780-\u17ff\ufb1d-\ufdff\ufe70-\ufefc]/,
        LEFTWARD = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/, // written from the right
        letters = new Map();

    // The outlines of what is inked in a w by h picture (its four bytes a pixel, the last the ink, nothing at the
    // border): points about a pixel apart, each where the ink crosses half way between two pixels' centres.
    function ringsOf(d, w, h) {
        const ink = i => d[4 * i + 3],
            seen = new Uint8Array(2 * w * h), // a crossing is on the way right from a pixel (2i) or down from it (2i + 1)
            rings = [];
        for (let i0 = 0; i0 < w * h - 1; i0++) {
            if (!(ink(i0) > 128) === !(ink(i0 + 1) > 128) || seen[2 * i0])
                continue;
            const ring = [];
            // the ink is kept on the left: up past a pixel inked on its left side, down past one inked on its right
            let e = 2 * i0,
                cell = ink(i0) > 128 ? i0 - w : i0; // the square of four pixels being entered, by its top left one
            while (!seen[e]) {
                seen[e] = 1;
                const i = e >> 1,
                    j = e & 1 ? i + w : i + 1,
                    t = Math.max(0.02, Math.min(0.98, (128 - ink(i)) / (ink(j) - ink(i)))),
                    x = i % w,
                    y = (i - x) / w;
                ring.push(e & 1 ? [x + 0.5, y + 0.5 + t] : [x + 0.5 + t, y + 0.5]);
                const a = ink(cell) > 128,
                    b = ink(cell + 1) > 128,
                    c = ink(cell + w) > 128,
                    f = ink(cell + w + 1) > 128,
                    outs = []; // [the crossing it leaves by, the square after]
                if (a && !b)
                    outs.push([2 * cell, cell - w]);
                if (b && !f)
                    outs.push([2 * (cell + 1) + 1, cell + 1]);
                if (f && !c)
                    outs.push([2 * (cell + w), cell + w]);
                if (c && !a)
                    outs.push([2 * cell + 1, cell - 1]);
                let out = outs[0];
                if (outs.length === 2) { // inked at two far corners: joined if the middle is
                    const joined = ink(cell) + ink(cell + 1) + ink(cell + w) + ink(cell + w + 1) > 512,
                        k = [2 * cell, 2 * (cell + 1) + 1, 2 * (cell + w), 2 * cell + 1], // top, right, bottom, left
                        from = k.indexOf(e),
                        to = k[(from + (joined ? 3 : 1)) % 4];
                    out = outs.find(o => o[0] === to) || outs[0];
                }
                [e, cell] = out;
            }
            rings.push(ring);
        }
        return rings;
    }

    // A traced ring as corners and edges within tol of it: { x, y, c }, c[k] the two handles of the edge leaving
    // corner k, or null where it is straight. Corners are put where the outline turns hard, moved out to where its
    // two sides would meet, since the pixels round them off; between corners it is fitted with as few cubics as do.
    // `soft`: a stretch that is straight to within tol is a line only if it is left and come into along it, so that an
    // arc running into a side has no kink there.
    function fitRing(L, tol, soft) {
        const n = L.length,
            sub = (a, b) => [a[0] - b[0], a[1] - b[1]],
            dot = (a, b) => a[0] * b[0] + a[1] * b[1],
            len = v => Math.hypot(v[0], v[1]),
            unit = v => {
                const l = len(v) || 1;
                return [v[0] / l, v[1] / l];
            },
            S = [0];
        for (let i = 0; i < n; i++)
            S.push(S[i] + len(sub(L[(i + 1) % n], L[i])));
        const T = S[n];
        if (n < 8 || T < 6)
            return null;
        const lies = s => { // the point s along it
            s = ((s % T) + T) % T;
            let a = 0,
                b = n;
            while (b - a > 1) {
                const m = (a + b) >> 1;
                if (S[m] <= s)
                    a = m;
                else
                    b = m;
            }
            const f = (s - S[a]) / (S[a + 1] - S[a] || 1),
                p = L[a],
                q = L[(a + 1) % n];
            return [p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])];
        };
        const N = Math.max(24, Math.round(T)),
            step = T / N,
            P = Array.from({ length: N }, (_, i) => lies(i * step)),
            turn = P.map((p, i) => {
                const u = sub(p, lies(i * step - 2.5)),
                    v = sub(lies(i * step + 2.5), p);
                return Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], dot(u, v)));
            }),
            hard = [];
        for (let i = 0; i < N; i++) {
            let most = turn[i] >= 0.55;
            for (let d = -3; d <= 3 && most; d++) {
                const t = turn[(i + d + N) % N];
                most = !d || t < turn[i] || (t === turn[i] && d > 0);
            }
            if (most)
                hard.push(i);
        }
        const corner = hard.map(i => {
            const s = i * step,
                a = lies(s - 1.5),
                b = lies(s + 1.5),
                u = sub(a, lies(s - 4)),
                v = sub(b, lies(s + 4)),
                D = u[0] * v[1] - u[1] * v[0];
            if (Math.abs(D) < 1e-3)
                return P[i];
            const t = ((b[0] - a[0]) * v[1] - (b[1] - a[1]) * v[0]) / D,
                q = [a[0] + t * u[0], a[1] + t * u[1]];
            return len(sub(q, P[i])) < 2.2 ? q : P[i];
        });
        const out = { x: [], y: [], c: [] },
            put = (p, c) => {
                out.x.push(p[0]);
                out.y.push(p[1]);
                out.c.push(c);
            };
        // the points Q from the first to the last, left along u and come into against v (Schneider, 1990)
        const fit = (Q, u, v, depth) => {
            const m = Q.length,
                a = Q[0],
                b = Q[m - 1],
                chord = sub(b, a),
                L0 = len(chord);
            let far = 0;
            for (const q of Q)
                far = Math.max(far, Math.abs(chord[0] * (q[1] - a[1]) - chord[1] * (q[0] - a[0])) / (L0 || 1));
            if (m < 3 || (L0 > 0 && far < tol && !(soft && m > 4 && Math.min(dot(u, chord), -dot(v, chord)) < 0.995 * L0)))
                return put(a, null);
            let t = [0];
            for (let i = 1; i < m; i++)
                t.push(t[i - 1] + len(sub(Q[i], Q[i - 1])));
            t = t.map(q => q / t[m - 1]);
            let best = null;
            for (let round = 0; round < 5; round++) {
                let c00 = 0,
                    c01 = 0,
                    c11 = 0,
                    x0 = 0,
                    x1 = 0;
                const uv = dot(u, v);
                for (let i = 0; i < m; i++) {
                    const s = t[i],
                        r = 1 - s,
                        b1 = 3 * r * r * s,
                        b2 = 3 * r * s * s,
                        g = r * r * r + b1,
                        k = s * s * s + b2,
                        wx = Q[i][0] - a[0] * g - b[0] * k,
                        wy = Q[i][1] - a[1] * g - b[1] * k;
                    c00 += b1 * b1;
                    c01 += b1 * b2 * uv;
                    c11 += b2 * b2;
                    x0 += b1 * (u[0] * wx + u[1] * wy);
                    x1 += b2 * (v[0] * wx + v[1] * wy);
                }
                const D = c00 * c11 - c01 * c01;
                let p = D ? (x0 * c11 - x1 * c01) / D : 0,
                    q = D ? (c00 * x1 - c01 * x0) / D : 0;
                if (!(p > L0 * 1e-3 && q > L0 * 1e-3 && p < 4 * L0 && q < 4 * L0))
                    p = q = L0 / 3;
                const c = [a[0] + u[0] * p, a[1] + u[1] * p, b[0] + v[0] * q, b[1] + v[1] * q];
                let worst = 0,
                    at = m >> 1;
                for (let i = 1; i < m - 1; i++) { // how far each point is, and a nearer place on the curve for it (Newton)
                    const s = t[i],
                        r = 1 - s;
                    let ee = 0,
                        e1 = 0,
                        d11 = 0,
                        e2 = 0;
                    for (let k = 0; k < 2; k++) {
                        const e = r * r * r * a[k] + 3 * r * r * s * c[k] + 3 * r * s * s * c[k + 2] + s * s * s * b[k] - Q[i][k],
                            d1 = 3 * r * r * (c[k] - a[k]) + 6 * r * s * (c[k + 2] - c[k]) + 3 * s * s * (b[k] - c[k + 2]),
                            d2 = 6 * r * (c[k + 2] - 2 * c[k] + a[k]) + 6 * s * (b[k] - 2 * c[k + 2] + c[k]);
                        ee += e * e;
                        e1 += e * d1;
                        d11 += d1 * d1;
                        e2 += e * d2;
                    }
                    if (ee > worst) {
                        worst = ee;
                        at = i;
                    }
                    if (d11 + e2)
                        t[i] = Math.max(0, Math.min(1, s - e1 / (d11 + e2)));
                }
                worst = Math.sqrt(worst);
                if (!best || worst < best.worst)
                    best = { worst, at, c };
                if (worst < tol || (worst > 12 * tol && round > 1))
                    break;
            }
            if (best.worst < tol || depth > 8 || m < 7)
                return put(a, best.c);
            const k = Math.max(2, Math.min(m - 3, best.at)), // cut where it is worst
                w = unit(sub(Q[Math.max(0, k - 2)], Q[Math.min(m - 1, k + 2)]));
            fit(Q.slice(0, k + 1), u, w, depth + 1);
            fit(Q.slice(k), [-w[0], -w[1]], v, depth + 1);
        };
        const run = (s0, s1, a, b, u, v) => { // from s0 to s1 along it, a and b the corners there, if they are
            const lo = a ? s0 + 1.2 : s0,
                hi = b ? s1 - 1.2 : s1,
                m = Math.max(2, Math.round((hi - lo) / 1.5)),
                Q = Array.from({ length: m + 1 }, (_, i) => lies(lo + (hi - lo) * i / m));
            if (a)
                Q.unshift(a);
            if (b)
                Q.push(b);
            const e = Q.length - 1,
                k = Math.min(2, e);
            fit(Q, u || unit(sub(Q[k], Q[0])), v || unit(sub(Q[e - k], Q[e])), 0);
        };
        if (hard.length)
            hard.forEach((k, j) => {
                const e = (j + 1) % hard.length;
                run(k * step, (hard[e] > k ? hard[e] : hard[e] + N) * step, corner[j], corner[e]);
            });
        else { // smooth all round: from its rightmost point to its leftmost and back
            let r = 0,
                l = 0;
            P.forEach((p, i) => {
                if (p[0] > P[r][0])
                    r = i;
                if (p[0] < P[l][0])
                    l = i;
            });
            const along = i => unit(sub(lies(i * step + 2), lies(i * step - 2))),
                back = v => [-v[0], -v[1]];
            run(r * step, (l > r ? l : l + N) * step, null, null, along(r), back(along(l)));
            run(l * step, (r > l ? r : r + N) * step, null, null, along(l), back(along(r)));
        }
        return out;
    }

    // what a label says, a line a line; but one that was broken there to have room (j) was typed with a space
    const saidBy = as => as.l.map((L, i) => (!i ? '' : L.j ? ' ' : '\n') + L.r.map(r => r[0]).join('')).join('');
    // how far one of its lines is under the one before, and how its nth font is said, at a size, or the one asked for in place of it
    const stepOf = (as, size = as.f[as.l[0].r[0][1]].z) => as.l.length > 1 && as.l[1].y - as.l[0].y > 0.5 * size ? as.l[1].y - as.l[0].y : 1.2 * size,
        fontSaid = (f, change, z = f.z) => `${(change && change.italic != null ? change.italic : f.i) ? 'italic ' : ''}${f.c ? 'small-caps ' : ''}${change && change.bold != null ? (change.bold ? 700 : 400) : f.w || 400} ${z}px `
            + (change && change.family ? '"' + change.family.replace(/"/g, '') + '", sans-serif' : f.f).replace(/[;{}()<>\\]/g, '');

    // A label typed over: `as` what it was typed as, `text` what it is to say, and `change` a font for all of it where one is
    // asked for ({ family, bold, italic }). Out comes an SVG with that label alone, in its own units, for svgWordsOut to read:
    // its lines are laid, held and spaced by the browser as they were the first time. The letters before the first that
    // differs and after the last keep their own fonts, and what is between them has the font of what stood there. A fill is no
    // colour here: it is the number of the font the letters had, so that whoever asked can paint them as those are painted.
    function svgWordsAgain(as, text, change) {
        const old = [],
            now = Array.from(String(text).replace(/\r\n?/g, '\n').replace(/\t/g, ' '), ch => ({ ch }));
        as.l.forEach((L, line) => {
            if (line)
                old.push({ ch: '\n', line });
            for (const [t, n, down, off] of L.r)
                Array.from(t).forEach((ch, i) => old.push({ ch, n, down: down || 0, off: i ? 0 : off || 0, line }));
        });
        let a = 0,
            b = 0;
        const same = (p, q) => p.ch === q.ch || /[ \n]/.test(p.ch) && /[ \n]/.test(q.ch); // (they may be broken elsewhere now)
        while (a < old.length && a < now.length && same(old[a], now[a]))
            a++;
        while (b < old.length - a && b < now.length - a && same(old[old.length - 1 - b], now[now.length - 1 - b]))
            b++;
        const lettered = [old[a], old[a - 1], ...old.slice(a), ...old].find((q, i) => q && q.n != null && (i || a < old.length - b)) || { n: 0, down: 0 };
        now.forEach((q, i) => {
            const k = i < a ? i : i >= now.length - b ? i - now.length + old.length : -1,
                was = k < 0 ? null : old[k];
            Object.assign(q, was && was.ch === q.ch ? was : q.ch === '\n' ? {} : was ? { n: (now[i - 1] || lettered).n || 0, down: (now[i - 1] || lettered).down || 0, off: 0 }
                : { n: lettered.n, down: lettered.down, off: i === a && lettered === old[a] && lettered.off || 0 });
        });
        // where each line stands: one that was there where it was, further down by the lines put in above it, and a new one under the last
        const size = as.f[as.l[0].r[0][1]].z,
            step = stepOf(as, size),
            more = now.filter(q => q.ch === '\n').length + 1 - as.l.length,
            rows = [{ at: as.l[0], y: as.l[0].y, r: [] }];
        now.forEach((q, i) => {
            const up = rows[rows.length - 1],
                by = i < a ? 0 : more, // how many lines have been put in above it
                at = q.line === rows.length - by ? as.l[q.line] : null;
            if (q.ch !== '\n')
                up.r.push(q);
            else
                rows.push({ at: at || up.at, y: at ? at.y + by * step : up.y + step, r: [] });
        });
        const put = as.v ? -more * step / 2 : 0, // (a web page's label grows both ways)
            xml = t => t.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';'),
            styles = as.f.map((f, n) => {
                const ink = '#' + (n + 1).toString(16).padStart(6, '0');
                return `font:${fontSaid(f, change)};letter-spacing:${f.s || 0}px;text-decoration:${f.d || 'none'};fill:${ink};`
                    + (f.o ? `stroke:${ink};paint-order:stroke;` : '');
            }),
            body = rows.map(({ at, y, r }) => {
                let out = '',
                    was = 0;
                for (let i = 0, j; i < r.length; i = j) {
                    for (j = i; j < r.length && r[j].n === r[i].n && r[j].down === r[i].down && (j === i || !r[j].off); j++);
                    out += `<tspan dx="${r[i].off}" dy="${r[i].down - was}" style="${xml(styles[r[i].n])}">${xml(r.slice(i, j).map(q => q.ch).join(''))}</tspan>`;
                    was = r[i].down;
                }
                return /\S/.test(r.map(q => q.ch).join('')) ? `<tspan x="${at.x}" y="${y + put}" style="text-anchor:${['start', 'middle', 'end'][at.a || 0]}">${out}</tspan>` : '';
            }).join('');
        const wide = as.l[0].k || 1; // (letters drawn wider than their font has them)
        return body && `<svg xmlns="${NS}" viewBox="0 0 ${20 * size} ${20 * size}"><text style="white-space:pre" transform="matrix(${wide} 0 0 1 ${as.l[0].x * (1 - wide)} 0)">${body}</text></svg>`;
    }

    // WORDS OVER THEIR LETTERS (the same day, Tom: "yes, merge 235 and add the invisible text"). A label as the <text> it was,
    // for a file that draws its letters as shapes: painted with nothing, so what is seen is the shapes, and found, selected,
    // copied and read aloud as words. `as` is what it was typed as, m the map from its units to the file's, and ink from where to where
    // its letters reach along the lines, in its own units. Each line is told where it starts and how long it is (textLength), so its
    // words are over their letters in a reader without the font too; and in a font this machine has not got either, it is as long as the
    // letters are. It is marked (data-tvf-over), and svgWordsOut leaves it alone.
    let ruler = null;
    function svgWordsOver(as, m, ink) {
        ruler = ruler || document.createElement('canvas').getContext('2d');
        const xml = t => t.replace(/[^\t\n\r\x20-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '').replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';'),
            told = as.f.map(f => { // [its attributes, but for its size], and how wide some words are in it
                ruler.font = `${f.i ? 'italic ' : ''}${f.c ? 'small-caps ' : ''}${f.w || 400} 100px ${f.f}`;
                const font = ruler.font;
                return { f, at: { 'font-family': f.f.replace(/"/g, "'"), 'font-weight': f.w || 400, 'font-style': f.i ? 'italic' : 'normal', 'font-variant': f.c ? 'small-caps' : 'normal' },
                    of(t) {
                        ruler.font = font;
                        const q = ruler.measureText(t),
                            k = f.z / 100;
                        return { wide: q.width * k + (f.s || 0) * Array.from(t).length, before: q.actualBoundingBoxLeft * k, after: q.actualBoundingBoxRight * k + (f.s || 0) * (Array.from(t).length - 1) };
                    } };
            }),
            lines = as.l.map(L => {
                let far = 0;
                const runs = L.r.map(([t, n, down, off], i) => {
                        const q = told[n].of(t),
                            at = far + (i && off || 0);
                        far = at + q.wide;
                        return { from: at - q.before, to: at + q.after };
                    }),
                    k = L.k || 1,
                    x = L.x - (L.a || 0) / 2 * far * k;
                return { L, wide: far * k, from: x + k * Math.min(...runs.map(q => q.from)), to: x + k * Math.max(...runs.map(q => q.to)) };
            }),
            reach = Math.max(...lines.map(q => q.to)) - Math.min(...lines.map(q => q.from)),
            r = ink && reach > 0 && !/\p{Extended_Pictographic}/u.test(saidBy(as)) ? (ink[1] - ink[0]) / reach : 1, // (no letter is drawn for a colour emoji)
            longer = Math.abs(r - 1) < 0.02 || !(r > 0.3 && r < 3) ? 1 : r,
            flat = Math.abs(m[1]) + Math.abs(m[2]) + Math.abs(m[0] - m[3]) < 1e-6 * Math.abs(m[0]) && m[0] > 0, // only moved and sized: said in the file's own units
            size = flat ? m[0] : 1,
            z0 = Math.min(...as.f.map(f => f.z)) * size,
            n = v => String(+v.toFixed(Math.max(0, Math.min(9, Math.ceil(2.5 - Math.log10(z0)))))),
            // (by its start, though it was held by its middle: the space between two lines is in the first of them)
            at = ({ L, wide }) => ` x="${n((L.x - (L.a || 0) / 2 * wide * longer) * size + (flat ? m[4] : 0))}" y="${n(L.y * size + (flat ? m[5] : 0))}" textLength="${n(wide * size * longer)}"${Math.abs((L.k || 1) - 1) > 0.02 ? ' lengthAdjust="spacingAndGlyphs"' : ''}`,
            // the attributes a font has that are not those it is in
            font = (now, was) => {
                const A = { ...now.at, 'font-size': n(now.f.z * size), 'letter-spacing': n((now.f.s || 0) * size) },
                    B = was ? { ...was.at, 'font-size': n(was.f.z * size), 'letter-spacing': n((was.f.s || 0) * size) } : { 'font-weight': 400, 'font-style': 'normal', 'font-variant': 'normal', 'letter-spacing': '0' };
                return Object.keys(A).filter(k => String(A[k]) !== String(B[k])).map(k => ` ${k}="${xml(String(A[k]))}"`).join('');
            },
            first = told[as.l[0].r[0][1]],
            said = L => {
                let was = 0;
                return L.r.map(([t, i, down, off], j) => {
                    const more = (j && off ? ` dx="${n(off * size)}"` : '') + ((down || 0) !== was ? ` dy="${n(((down || 0) - was) * size)}"` : '') + (told[i] === first ? '' : font(told[i], first));
                    was = down || 0;
                    return more ? `<tspan${more}>${xml(t)}</tspan>` : xml(t);
                }).join('');
            };
        return `<text data-tvf-over="" fill-opacity="0"${flat ? '' : ` transform="matrix(${m.map((v, i) => i < 4 ? +v.toPrecision(7) : +v.toFixed(3)).join(' ')})"`}${font(first)}`
            + (lines.length === 1 ? `${at(lines[0])}>${said(lines[0].L)}` : `>${lines.map(q => `<tspan${at(q)}>${said(q.L)}</tspan>`).join(' ')}`) + '</text>';
    }

    // Returns { svg, left }, left the colour emoji there was no outline for, or null where the file has no words. Each
    // label is a <g data-tvf-words="what it says"> put just after what it was read from, with what it was typed as.
    function svgWordsOut(svgText, own) {
        if (!/<(?:\w+:)?(?:text|foreignObject)\b/.test(svgText))
            return null;
        const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml'),
            root = doc.documentElement;
        if (!root || root.localName !== 'svg' || doc.querySelector('parsererror'))
            return null;
        const WORDS = 'text, foreignObject',
            mine = [...root.querySelectorAll(WORDS)],
            wanted = mine.map(el => /\S/.test(el.textContent) && !el.hasAttribute('data-tvf-over') && !el.closest(AWAY) && !el.parentNode.closest(WORDS));
        if (!wanted.includes(true))
            return null;
        const frame = document.createElement(own ? 'div' : 'iframe');
        if (!own)
            frame.setAttribute('sandbox', 'allow-same-origin');
        frame.setAttribute('aria-hidden', 'true');
        frame.tabIndex = -1;
        frame.style.cssText = (own ? 'all:initial;overflow:hidden;' : 'border:0;visibility:hidden;') + 'position:absolute;left:-100000px;top:0;width:4000px;height:4000px;';
        document.body.appendChild(frame);
        try {
            const D = own ? document : frame.contentDocument,
                V = own ? window : frame.contentWindow,
                css = el => V.getComputedStyle(el);
            if (!own) {
                D.open();
                D.write('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><body style="margin:0">');
                D.close();
            }
            const body = own ? frame.attachShadow({ mode: 'open' }) : D.body,
                svg = D.importNode(root, true),
                theirs = [...svg.querySelectorAll(WORDS)],
                box = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
            for (const el of [svg, ...svg.querySelectorAll('*')])
                if (/^(script|iframe|object|embed|link|meta|base|img|video|audio|source)$/i.test(el.localName))
                    el.remove();
                else
                    for (const a of [...el.attributes])
                        if (/^on/i.test(a.localName))
                            el.removeAttributeNode(a);
            const big = box.length === 4 && box[2] > 0 && box[3] > 0 ? Math.max(1, 2000 / Math.max(box[2], box[3])) : 0;
            if (big) // a unit a pixel or more: a letter of a pixel or two is not laid where a larger one is
                for (const [k, v] of [['width', big * box[2] + 'px'], ['height', big * box[3] + 'px'], ['max-width', 'none'], ['max-height', 'none'], ['min-width', '0'], ['min-height', '0'], ['display', 'block']])
                    svg.style.setProperty(k, v, 'important');
            body.appendChild(svg);

            // ── a letter, or a joined word, as its outlines ──
            const canvas = D.createElement('canvas'),
                pen = canvas.getContext('2d', { willReadFrequently: true }),
                left = new Set(),
                fontOf = c => `${c.fontStyle} ${c.fontVariantCaps === 'small-caps' ? 'small-caps ' : ''}${c.fontWeight} ${WORD_PX}px ${c.fontFamily}`,
                letter = (font, str) => {
                    const key = (own ? 'own ' : '') + font + '|' + str;
                    let G = letters.get(key);
                    if (G)
                        return G;
                    pen.font = font;
                    const m = pen.measureText(str),
                        ox = Math.ceil(m.actualBoundingBoxLeft) + 3,
                        oy = Math.ceil(m.actualBoundingBoxAscent) + 3,
                        w = ox + Math.ceil(m.actualBoundingBoxRight) + 3,
                        h = oy + Math.ceil(m.actualBoundingBoxDescent) + 3;
                    G = { wide: m.width / WORD_PX, up: m.fontBoundingBoxAscent / WORD_PX, down: m.fontBoundingBoxDescent / WORD_PX, rings: [], colour: false };
                    if (w > 6 && h > 6 && w * h < 2e7) {
                        canvas.width = w;
                        canvas.height = h;
                        pen.font = font;
                        pen.fillText(str, ox, oy);
                        const d = pen.getImageData(0, 0, w, h).data;
                        for (let i = 0; i < d.length && !G.colour; i += 4)
                            G.colour = d[i + 3] > 200 && d[i] + d[i + 1] + d[i + 2] > 40;
                        if (!G.colour)
                            G.rings = ringsOf(d, w, h).map(L => fitRing(L.map(p => [p[0] - ox, p[1] - oy]), WORD_FIT)).filter(Boolean);
                    }
                    if (letters.size >= WORD_CACHE)
                        letters.clear();
                    letters.set(key, G);
                    return G;
                },
                cut = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null,
                piecesOf = s => { // [where it starts, the letter with its marks, or a joined word]
                    if (JOINED.test(s))
                        return [...s.matchAll(/\S+/g)].map(m => [m.index, m[0]]);
                    if (cut)
                        return [...cut.segment(s)].map(q => [q.index, q.segment]).filter(q => /\S/.test(q[1]));
                    return [...s.matchAll(/\S/gu)].map(m => [m.index, m[0]]);
                },
                cased = (s, c) => c.textTransform === 'uppercase' ? s.toUpperCase() : c.textTransform === 'lowercase' ? s.toLowerCase() : s;

            // ── what is put in the file ──
            const shape = (g, d, style, part) => { // part: which of the label it is (WORDS THAT CAN BE TYPED OVER)
                const p = doc.createElementNS(NS, 'path');
                p.setAttribute('d', d);
                p.setAttribute('data-tvf-part', part);
                p.setAttribute('style', Object.entries({ 'fill-rule': 'evenodd', opacity: 1, display: 'inline', visibility: 'visible', transform: 'none', filter: 'none', 'clip-path': 'none', mask: 'none', ...style }).map(([k, v]) => `${k}:${v}!important`).join(';'));
                return g.appendChild(p);
            };
            const PAINT = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit'];
            // how an element's letters are painted, as the styles of the paths each is drawn with: one, or two where its
            // line goes under its fill (the halo a map's names have)
            const paints = new Map(),
                paintOf = (e, top, html) => {
                    if (!paints.has(e)) {
                        const c = css(e);
                        let faint = 1;
                        for (let q = e; q !== top; q = q.parentNode)
                            faint *= +css(q).opacity;
                        const one = { opacity: +faint.toFixed(4) };
                        if (html)
                            Object.assign(one, { fill: c.color, stroke: 'none' });
                        else
                            for (const k of PAINT)
                                one[k] = c.getPropertyValue(k);
                        paints.set(e, !html && /^\s*stroke/.test(c.paintOrder) && one.stroke !== 'none' ? [{ ...one, fill: 'none' }, { ...one, stroke: 'none' }] : [one]);
                    }
                    return paints.get(e);
                };
            // a letter of a size laid with its origin at x, y, turned by `turn` and drawn wide by kx
            const lay = (g, styles, G, size, x, y, turn, kx, n) => {
                const q = size / WORD_PX,
                    co = Math.cos(turn) * q,
                    si = Math.sin(turn) * q,
                    dp = Math.max(0, Math.min(8, Math.ceil(5 - Math.log10(size)))),
                    at = (u, v) => (x + u * kx * co - v * si).toFixed(dp) + ' ' + (y + u * kx * si + v * co).toFixed(dp),
                    d = G.rings.map(R => 'M' + at(R.x[0], R.y[0]) + R.x.map((_, k) => {
                        const j = (k + 1) % R.x.length,
                            c = R.c[k];
                        return (c ? 'C' + at(c[0], c[1]) + ' ' + at(c[2], c[3]) + ' ' : 'L') + at(R.x[j], R.y[j]);
                    }).join('') + 'Z').join('');
                if (d)
                    styles.forEach((s, i) => {
                        const last = g.lastChild;
                        if (styles.length === 1 && /url\(/.test(s.fill + s.stroke) && last && last._of === s) // one gradient over them all
                            last.setAttribute('d', last.getAttribute('d') + d);
                        else
                            shape(g, d, s, 4 * n + i)._of = s;
                    });
            };
            // the lines under, over and through a run of words: whoever of theirs asks for one says its colour
            const rulesOf = (e, top, html) => {
                    const L = [];
                    for (let q = e;; q = q.parentNode) {
                        const c = css(q);
                        for (const k of (c.textDecorationLine || 'none').split(' '))
                            if (k !== 'none')
                                L.push([k, html ? c.textDecorationColor : c.fill]);
                        if (q === top)
                            return L;
                    }
                },
                rule = (g, rules, size, up, row, n) => {
                    const [x0, x1, y] = row,
                        thick = size / 10;
                    for (const [k, fill] of rules) {
                        const v = k === 'underline' ? y + thick / 2 : k === 'overline' ? y - up * size : k === 'line-through' ? y - up * size / 3 - thick / 2 : null;
                        if (v !== null && x1 > x0)
                            shape(g, `M${x0} ${v}H${x1}V${v + thick}H${x0}Z`, { fill, stroke: 'none' }, 4 * n + 2);
                    }
                };

            // ── WORDS THAT CAN BE TYPED OVER ──
            // What a label says and how it is set, in its own units, told by where its letters were found to stand:
            //     { f: [{ f: "Arial, sans-serif", z: 16, w: '700', … }],      its fonts, one for each way its letters are painted
            //       l: [{ x, y, a, r: [["One ", 0], ["two", 1, 4]] }] }       its lines: where each is held, by its start, middle or
            //                                                                 end (a 0, 1, 2), and its runs: the words, the font, how far down
            // Null for words that turn, run down the page or are written from the right.
            const fine = (v, z) => +v.toFixed(Math.max(0, Math.min(9, Math.ceil(3 - Math.log10(z))))), // to a thousandth of the letters' size
                typing = html => {
                    const fonts = [],
                        keys = [],
                        lines = [];
                    let line = null,
                        gaps = [],
                        far = 0, // where the last letter ended
                        no = false;
                    return {
                        fontOf(c, rules, paint) {
                            const f = { f: c.fontFamily, z: parseFloat(c.fontSize) };
                            if (paint.length > 1) // drawn twice, its line beneath
                                f.o = 1;
                            if (c.fontWeight !== '400')
                                f.w = c.fontWeight;
                            if (c.fontStyle !== 'normal')
                                f.i = 1;
                            if (c.fontVariantCaps === 'small-caps')
                                f.c = 1;
                            if (parseFloat(c.letterSpacing))
                                f.s = parseFloat(c.letterSpacing);
                            if (rules.length)
                                f.d = [...new Set(rules.map(r => r[0]))].join(' ');
                            const key = JSON.stringify([f, paint, rules]);
                            if (!keys.includes(key)) {
                                keys.push(key);
                                fonts.push(f);
                            }
                            return keys.indexOf(key);
                        },
                        gap(s, n, c) { // white space, in font n
                            if (c && !/^(pre|break-spaces)/.test(c.whiteSpace)) // (a web page's: one space is kept of several)
                                s = gaps.length ? '' : s.replace(/[ \t\n\r\f]+/g, ' ');
                            if (s = s.replace(/[\n\r]/g, ''))
                                gaps.push([s, n]);
                        },
                        put(s, n, x, y, end, turn, anchor, k, from, wrapped) {
                            const z = fonts[n].z,
                                by = line ? y - line.y : 0, // how far under the line it stands
                                on = x - far;
                            if (turn || LEFTWARD.test(s))
                                no = true;
                            if (!line || Math.abs(by) > 0.7 * z || on < -0.3 * z || on > z + 2 * (fonts[n].s || 0) || (by !== 0 && Math.abs(on) > 0.15 * z + gaps.length * z && Math.abs(by - line.by) > 0.02 * z)) {
                                lines.push(line = { x, y, a: anchor, k, r: [], by: 0, j: wrapped && by > 0.7 * z });
                                gaps = [];
                            }
                            const down = Math.abs(y - line.y) < 0.02 * z ? 0 : fine(y - line.y, z),
                                off = !line.r.length || from == null && gaps.length ? 0 : x - (from == null ? far : from), // set off from what is before it
                                more = Math.abs(off) < 0.05 * z ? 0 : fine(off, z);
                            const run = (s, n, down, more) => {
                                const last = line.r[line.r.length - 1];
                                if (last && last[1] === n && (last[2] || 0) === down && !more)
                                    last[0] += s;
                                else
                                    line.r.push(more ? [s, n, down, more] : down ? [s, n, down] : [s, n]);
                            };
                            for (const [t, m] of gaps) {
                                const last = line.r[line.r.length - 1];
                                run(t, m == null ? last[1] : m, last[2] || 0); // (between two elements it has neither's font)
                            }
                            run(s, n, down, more);
                            gaps = [];
                            line.by = y - line.y;
                            line.end = far = end;
                        },
                        said() {
                            if (no || !lines.length)
                                return null;
                            return { f: fonts, l: lines.map(L => {
                                const at = L.a === 1 ? (L.x + L.end) / 2 : L.a ? L.end : L.x,
                                    z = fonts[L.r[0][1]].z,
                                    M = { x: fine(at, z), y: fine(L.y, z), r: L.r };
                                if (L.a)
                                    M.a = L.a;
                                if (Math.abs(L.k - 1) > 0.005)
                                    M.k = +L.k.toFixed(4);
                                if (L.j) // broken by the page, not by whoever typed it
                                    M.j = 1;
                                return M;
                            }), ...(html ? { v: 1 } : {}) };
                        }
                    };
                };

            const made = [], // [what it was read from, that in the frame, the letters, how its units lie in its parent's, what it is typed as]
                nodesOf = o => {
                    const w = D.createTreeWalker(o, 4),
                        T = [];
                    while (w.nextNode())
                        if (!w.currentNode.parentNode.closest('title, desc, metadata, style, script'))
                            T.push(w.currentNode);
                    return T;
                },
                over = o => o.parentNode.getScreenCTM().inverse().multiply(o.getScreenCTM()),
                jobs = mine.map((el, i) => [el, theirs[i]]).filter((_, i) => wanted[i]);

            // ── <text> ──
            const texts = jobs.filter(([, o]) => o.localName === 'text');
            // the browser numbers the letters it keeps, so the white space it drops is dropped first
            for (const [, o] of texts) {
                let gap = true,
                    last = null;
                for (const T of nodesOf(o)) {
                    const kept = /^(pre|break-spaces)/.test(css(T.parentNode).whiteSpace);
                    let s = '';
                    for (const ch of T.data.replace(/[\t\n\r]/g, ' ')) {
                        if (ch === ' ' && !kept) {
                            if (gap)
                                continue;
                            gap = true;
                            last = [T, s.length];
                        } else {
                            gap = false;
                            last = null;
                        }
                        s += ch;
                    }
                    T.data = s;
                }
                if (last)
                    last[0].data = last[0].data.slice(0, last[1]) + last[0].data.slice(last[1] + 1);
            }
            for (const [el, o] of texts) {
                const n = o.getNumberOfChars();
                if (!n || css(o).display === 'none')
                    continue;
                // where a letter starts is told without its dominant-baseline, and only the letters' cells move with that;
                // so it is taken off, and how far each cell falls or rises is how far it had moved it
                const all = [o, ...o.querySelectorAll('*')],
                    based = all.some(q => !/^(auto|alphabetic|)$/.test(css(q).dominantBaseline)),
                    stood = based ? Array.from({ length: n }, (_, k) => o.getExtentOfChar(k)) : null,
                    squeezed = o.getAttribute('lengthAdjust') === 'spacingAndGlyphs',
                    g = doc.createElementNS(NS, 'g');
                if (based)
                    for (const q of all)
                        q.style.setProperty('dominant-baseline', 'auto', 'important');
                const as = typing(false);
                let i0 = 0;
                for (const T of nodesOf(o)) {
                    const e = T.parentNode,
                        c = css(e);
                    if (c.display === 'none')
                        continue;
                    const size = parseFloat(c.fontSize),
                        font = fontOf(c),
                        rules = rulesOf(e, o),
                        down = /^(vertical|sideways|tb)/.test(c.writingMode),
                        nth = as.fontOf(c, rules, paintOf(e, o)),
                        held = { start: 0, middle: 1, end: 2 }[c.textAnchor] || 0;
                    let row = null,
                        done = 0,
                        up = 0;
                    if (c.visibility === 'visible' && size > 0)
                        for (const [i, s] of piecesOf(T.data)) {
                            const k = i0 + i;
                            if (k >= n)
                                break;
                            const p = o.getStartPositionOfChar(k),
                                cell = o.getExtentOfChar(k),
                                turn = o.getRotationOfChar(k),
                                G = letter(font, cased(s, c));
                            let { x, y } = p;
                            up = G.up;
                            if (G.colour)
                                left.add(s);
                            if (JOINED.test(s) && !turn) // written from the right, it starts at its last letter
                                for (let q = 0; q < s.length && k + q < n; q++)
                                    x = Math.min(x, o.getExtentOfChar(k + q).x);
                            if (based) {
                                x += turn ? stood[k].x - cell.x : 0;
                                y += stood[k].y - cell.y;
                            }
                            if (down && turn === 90)
                                x -= size * (G.up - G.down) / 2;
                            else if (down && !turn) {
                                x -= size * G.wide / 2;
                                y += size * G.up;
                            }
                            const wide = squeezed && G.wide > 0 ? cell.width / (G.wide * size + (parseFloat(c.letterSpacing) || 0)) : 1,
                                tail = s.length > 1 && k + s.length <= n ? o.getExtentOfChar(k + s.length - 1) : cell;
                            as.gap(T.data.slice(done, i), nth);
                            as.put(cased(s, c), nth, x, y, Math.max(cell.x + cell.width, tail.x + tail.width), down || turn, held, wide, k ? (q => q.x + q.width)(o.getExtentOfChar(k - 1)) : null);
                            done = i + s.length;
                            lay(g, paintOf(e, o), G, size, x, y, turn * Math.PI / 180, wide, nth);
                            if (rules.length && !turn && !down) {
                                if (row && Math.abs(row[2] - y) > 0.01) {
                                    rule(g, rules, size, up, row, nth);
                                    row = null;
                                }
                                row = [row ? row[0] : cell.x, cell.x + cell.width, y];
                            }
                        }
                    if (row)
                        rule(g, rules, size, up, row, nth);
                    as.gap(T.data.slice(done), nth);
                    i0 += T.data.length;
                }
                made.push([el, o, g, over(o), as.said()]);
            }

            // ── a web page's words ──
            const pages = jobs.filter(([, o]) => o.localName === 'foreignObject' && css(o).display !== 'none').map(([el, o]) => [el, o, over(o)]);
            if (pages.length) { // with nothing turned its rectangles are its own, but for where it stands and one scale
                const flat = D.createElement('style');
                flat.textContent = 'svg, svg * { transform: none !important; }';
                D.head.appendChild(flat);
            }
            const probe = D.createElement('div'),
                rise = new Map(),
                riseOf = c => { // how far below the top of its rectangle a letter stands
                    const F = ['fontStyle', 'fontVariantCaps', 'fontWeight', 'fontSize', 'fontFamily'],
                        key = F.map(k => c[k]).join('|');
                    if (!rise.has(key)) {
                        probe.innerHTML = '<span>x</span><span style="display:inline-block;width:1px;height:0"></span>';
                        for (const k of F)
                            probe.style[k] = c[k];
                        rise.set(key, probe.lastChild.getBoundingClientRect().bottom - probe.firstChild.getClientRects()[0].top);
                    }
                    return rise.get(key);
                };
            probe.style.cssText = 'position:absolute;left:0;top:0;white-space:pre';
            body.appendChild(probe);
            for (const [el, o, up] of pages) {
                const g = doc.createElementNS(NS, 'g'),
                    M = o.getScreenCTM().inverse(),
                    X = x => M.a * x + M.e,
                    Y = y => M.d * y + M.f,
                    room = o.getBoundingClientRect(),
                    shut = css(o).overflow !== 'visible',
                    shows = r => !shut || (r.left + r.right > 2 * room.left && r.left + r.right < 2 * room.right && r.top + r.bottom > 2 * room.top && r.top + r.bottom < 2 * room.bottom),
                    walk = D.createTreeWalker(o, 5, q => q !== o && (q.localName === 'svg' || /^(style|title|script)$/i.test(q.localName || '')) ? 2 : 1),
                    range = D.createRange(),
                    as = typing(true);
                while (walk.nextNode()) {
                    const T = walk.currentNode;
                    if (T.nodeType === 1) { // what is behind the words
                        const c = css(T),
                            m = (c.backgroundColor || '').match(/[\d.]+/g);
                        if (T.namespaceURI !== XHTML || c.visibility !== 'visible' || !m || (m.length > 3 && !+m[3]))
                            continue;
                        const inner = c.display === 'inline' ? [...T.children].filter(q => !/^inline/.test(css(q).display)).map(q => q.getBoundingClientRect()) : []; // (not behind a block in a line)
                        for (const r of T.getClientRects())
                            if (r.width > 0 && r.height > 0 && shows(r) && !inner.some(q => q.top < r.bottom - 1 && q.bottom > r.top + 1))
                                shape(g, `M${X(r.left)} ${Y(r.top)}H${X(r.right)}V${Y(r.bottom)}H${X(r.left)}Z`, { fill: c.backgroundColor, stroke: 'none' }, -1);
                        continue;
                    }
                    const e = T.parentNode;
                    if (e.namespaceURI !== XHTML || !/\S/.test(T.data)) {
                        if (e.namespaceURI === XHTML)
                            as.gap(T.data, null, css(e));
                        continue;
                    }
                    const c = css(e),
                        size = parseFloat(c.fontSize),
                        font = fontOf(c),
                        rules = rulesOf(e, o, true);
                    if (c.visibility !== 'visible' || !(size > 0))
                        continue;
                    const nth = as.fontOf(c, rules, paintOf(e, o, true)),
                        held = /center$/.test(c.textAlign) ? 1 : /^(right|end)$/.test(c.textAlign) || /right$/.test(c.textAlign) ? 2 : 0;
                    let row = null,
                        done = 0,
                        tall = 0;
                    for (const [i, s] of piecesOf(T.data)) {
                        range.setStart(T, i);
                        range.setEnd(T, i + s.length);
                        const r = range.getClientRects()[0];
                        if (!r || !r.height || !shows(r))
                            continue;
                        const G = letter(font, cased(s, c)),
                            y = Y(r.top) + riseOf(c);
                        tall = G.up;
                        if (G.colour)
                            left.add(s);
                        as.gap(T.data.slice(done, i), nth, c);
                        as.put(cased(s, c), nth, X(r.left), y, X(r.right), 0, held, 1, null, done && /\s/.test(T.data.slice(done, i)) && !(/^pre/.test(c.whiteSpace) && /[\n\r]/.test(T.data.slice(done, i))));
                        done = i + s.length;
                        lay(g, paintOf(e, o, true), G, size, X(r.left), y, 0, 1, nth);
                        if (rules.length) {
                            if (row && Math.abs(row[2] - y) > 0.01) {
                                rule(g, rules, size, tall, row, nth);
                                row = null;
                            }
                            row = [row ? row[0] : X(r.left), X(r.right), y];
                        }
                    }
                    if (row)
                        rule(g, rules, size, tall, row, nth);
                    as.gap(T.data.slice(done), nth, c);
                }
                made.push([el, o, g, up, as.said()]);
            }

            for (const [el, o, g, M, as] of made) {
                if (!g.firstChild)
                    continue;
                const c = css(o);
                g.setAttribute('transform', `matrix(${[M.a, M.b, M.c, M.d, M.e, M.f].map(v => +v.toFixed(6)).join(' ')})`);
                for (const k of ['opacity', 'clip-path', 'mask', 'filter'])
                    if (!/^(none|1|)$/.test(c.getPropertyValue(k)))
                        g.style.setProperty(k, c.getPropertyValue(k), 'important');
                g.setAttribute('data-tvf-words', (as ? saidBy(as) : o.localName === 'text' ? nodesOf(o).map(T => T.data).join('') : o.innerText || o.textContent).replace(/\s+/g, ' ').trim());
                if (as)
                    g.setAttribute('data-tvf-typed', JSON.stringify(as));
                el.parentNode.insertBefore(g, el.parentNode.localName === 'switch' ? el : el.nextSibling); // (a <switch> draws the first it can)
            }
            return { svg: new XMLSerializer().serializeToString(root), left: [...left] };
        } finally {
            frame.remove();
        }
    }
    return Object.assign(svgWordsOut, { again: svgWordsAgain, over: svgWordsOver, saidBy, stepOf, fontSaid, ringsOf, fitRing }); // (the last two for picture-trace.js)
})();
