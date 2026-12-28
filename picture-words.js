// ── THE WORDS OF A TRACED PICTURE (28 Dec 2026, Tom: "yes", to editable words for traced pictures) ──────────────
// A traced picture is shapes, and its lettering shapes like the rest. This says which of them are words, what those say and
// in what font, so that draw.html can keep it beside the letters (WORDS TYPED OVER) and a double-click retypes them. It changes
// no shape. The words are read from the picture and not from what was traced of it, which loses more in small lettering.
//
//   read(file, W, H, o)      the picture's words, as lines of { t, c, x0, y0, x1, y1 }: what each says, how sure that is (0 to
//                            100) and its box, in the pixels it was traced at, W by H. `o` is { step(text), kill }
//   labels(lines, shapes)    which shapes are the letters of which, shapes being { box, solid }, solid the share of its box it
//                            fills: [{ at, w, t, box }], the shapes, of each its word, the words, and the boxes of those.
//                            White letters on a button on a white page are holes in the button: a hole is given as a shape
//                            too, and is a letter if what it is cut from (`from`, with how many holes it has, n) is not one
//   fonts(labels, ink, F)    what each is set in, found by drawing its words in every font of F and comparing: what it was typed as
//
// The reading is Tesseract's (Apache 2.0), by tesseract.js, fetched from jsDelivr when it is first asked for: 4 MB, which the
// browser then keeps. The picture itself goes nowhere: it is read here.
const pictureWords = (() => {
    const FROM = 'https://cdn.jsdelivr.net/npm/',
        READER = FROM + 'tesseract.js@7.0.0/dist/tesseract.min.js',
        TWICE = 2; // small lettering is read best at twice its size
    let coming = null;
    function reader() {
        if (window.Tesseract)
            return Promise.resolve(window.Tesseract);
        return coming = coming || new Promise((ok, no) => {
            const s = document.createElement('script');
            s.src = READER;
            s.crossOrigin = 'anonymous';
            s.onload = () => window.Tesseract ? ok(window.Tesseract) : no(new Error('no reader'));
            s.onerror = () => no(new Error('the reader could not be fetched'));
            document.head.appendChild(s);
        }).catch(e => {
            coming = null; // (asked again, it tries again)
            throw e;
        });
    }
    // the picture at twice the size it was traced at, on white where it is clear
    async function twice(file, W, H) {
        const bmp = await createImageBitmap(file),
            c = document.createElement('canvas');
        c.width = W * TWICE;
        c.height = H * TWICE;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.imageSmoothingQuality = 'high';
        g.drawImage(bmp, 0, 0, c.width, c.height);
        if (bmp.close)
            bmp.close();
        return c;
    }
    async function read(file, W, H, o) {
        o.step('Fetching the word reader');
        const T = await reader(),
            ink = await twice(file, W, H);
        if (o.stopped())
            return null;
        const w = await T.createWorker('eng', 1, {
            workerPath: FROM + 'tesseract.js@7.0.0/dist/worker.min.js',
            corePath: FROM + 'tesseract.js-core@7.0.0',
            langPath: FROM + '@tesseract.js-data/eng@1.0.0/4.0.0_best_int',
            errorHandler: () => {} // (what fails is told by the promise)
        });
        o.kill(() => w.terminate());
        if (o.stopped())
            return null;
        o.step('Reading the words');
        await w.setParameters({ tessedit_pageseg_mode: '3', user_defined_dpi: String(96 * TWICE) });
        const { data } = await w.recognize(ink, {}, { blocks: true }),
            lines = [];
        for (const b of data.blocks || [])
            for (const p of b.paragraphs || [])
                for (const l of p.lines || [])
                    lines.push(l.words.map(q => ({ t: q.text, c: q.confidence, x0: q.bbox.x0 / TWICE, y0: q.bbox.y0 / TWICE, x1: q.bbox.x1 / TWICE, y1: q.bbox.y1 / TWICE })));
        return { lines, ink };
    }

    const lettered = t => /[\p{L}\p{N}]/u.test(t),
        joined = L => L.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
    function labels(lines, shapes) {
        const taken = new Set(),
            out = [];
        for (const line of lines) {
            const words = line.filter(q => q.t.trim() && q.x1 > q.x0 && q.y1 > q.y0).map(q => ({ ...q, t: q.t.trim().replace(/\s+/g, '\u00a0'), at: [] })).sort((a, b) => a.x0 - b.x0);
            if (!words.length)
                continue;
            const y0 = Math.min(...words.map(q => q.y0)),
                y1 = Math.max(...words.map(q => q.y1)),
                tall = y1 - y0,
                past = b => b[1] < y0 - 0.3 * tall || b[3] > y1 + 0.3 * tall,
                by = words.map((_, i) => i), // a word that runs into the one before it goes with it
                root = i => by[i] === i ? i : by[i] = root(by[i]);
            shapes.forEach((s, i) => {
                const b = s.box;
                if (taken.has(i) || past(b) || s.from && !past(s.from.box) && !(s.from.n > 2 && s.from.solid > 0.85) || b[2] < words[0].x0 - tall || b[0] > words[words.length - 1].x1 + tall)
                    return;
                const over = words.map(q => Math.min(q.x1, b[2]) - Math.max(q.x0, b[0])),
                    mine = [];
                words.forEach((q, k) => {
                    const up = Math.min(q.y1, b[3]) - Math.max(q.y0, b[1]) > -0.3 * tall;
                    if (up && (over[k] > 0.5 * (b[2] - b[0]) || over[k] > 0.5 * (q.x1 - q.x0) || b[2] === b[0] && over[k] >= 0))
                        mine.push(k);
                });
                // (more of it outside the words than in them: something they stand on, or beside)
                if (!mine.length || mine.reduce((n, k) => n + over[k], 0) < 0.5 * (b[2] - b[0]))
                    return;
                words[mine[0]].at.push(i);
                for (const k of mine.slice(1))
                    by[root(k)] = root(mine[0]);
            });
            let L = [];
            words.forEach((q, i) => {
                const r = words[root(i)];
                if (r === q)
                    L.push(q);
                else {
                    r.t += '\u00a0' + q.t;
                    r.c = Math.min(r.c, q.c);
                    r.at.push(...q.at);
                    r.x1 = Math.max(r.x1, q.x1);
                    r.y0 = Math.min(r.y0, q.y0);
                    r.y1 = Math.max(r.y1, q.y1);
                }
            });
            for (const q of L) {
                q.at.sort((a, b) => a - b);
                // what the letters stand on, no larger than they are
                const back = q.at.filter(i => shapes[i].solid > 0.85 && q.at.some(j => j !== i) && q.at.every(j => shapes[j].box.every((v, k) => k < 2 ? v >= shapes[i].box[k] - 0.5 : v <= shapes[i].box[k] + 0.5)));
                q.at = q.at.filter(i => !back.includes(i));
            }
            // a word some of whose letters were lost in the tracing, or are part of something else, is none, and parts the line
            L = L.map((q, nth) => ({ ...q, nth, box: q.at.length ? joined(q.at.map(i => shapes[i].box)) : null }))
                .filter(q => q.box && q.box[2] - q.box[0] > 0.75 * (q.x1 - q.x0) && q.box[3] - q.box[1] > 0.6 * (q.y1 - q.y0));
            // apart by more than words are: a label of its own
            const parts = [];
            for (const q of L) {
                const last = parts[parts.length - 1],
                    high = last && Math.max(q.y1 - q.y0, ...last.map(p => p.y1 - p.y0));
                if (last && q.nth === last[last.length - 1].nth + 1 && q.box[0] - last[last.length - 1].box[2] < 1.1 * high)
                    last.push(q);
                else
                    parts.push([q]);
            }
            for (const P of parts) {
                // an icon is read as a letter or a sign
                const odd = q => !lettered(q.t) && q.c < 80 || q.c < 30 || q.t.length === 1 && !/[\p{L}\p{N}]/u.test(q.t) && q.c < 90;
                while (P.length && odd(P[0]))
                    P.shift();
                while (P.length && odd(P[P.length - 1]))
                    P.pop();
                if (!P.some(q => lettered(q.t) && q.c >= (q.t.length > 1 ? 60 : 90)))
                    continue;
                const at = P.flatMap((q, w) => q.at.map(i => [i, w])).sort((a, b) => a[0] - b[0]);
                at.forEach(([i]) => taken.add(i));
                out.push({ at: at.map(q => q[0]), w: at.map(q => q[1]), t: P.map(q => q.t), box: P.map(q => q.box) });
            }
        }
        return out;
    }

    // How much ink each pixel of a rectangle of the picture has, 0 to 1: how far its colour is from the one most of its edge has
    function inkIn(g, x, y, w, h) {
        const D = g.getImageData(x, y, w, h).data,
            seen = new Map(),
            out = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++)
            if (i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1) {
                const k = D[4 * i] << 16 | D[4 * i + 1] << 8 | D[4 * i + 2];
                seen.set(k, (seen.get(k) || 0) + 1);
            }
        const k = [...seen].reduce((a, b) => b[1] > a[1] ? b : a)[0],
            G = [k >> 16, k >> 8 & 255, k & 255];
        let most = 1;
        for (let i = 0; i < w * h; i++)
            most = Math.max(most, out[i] = Math.max(Math.abs(D[4 * i] - G[0]), Math.abs(D[4 * i + 1] - G[1]), Math.abs(D[4 * i + 2] - G[2])));
        return out.map(v => v / most);
    }
    const STYLES = [['', 400], ['', 700], ['italic ', 400], ['italic ', 700]],
        AT = 100; // the size the fonts are measured at
    async function fonts(all, ink, F, stopped) {
        const g = ink.getContext('2d', { willReadFrequently: true }),
            sheet = document.createElement('canvas').getContext('2d', { willReadFrequently: true }),
            css = f => f === 'system-ui' ? f : '"' + f.replace(/["\\]/g, '') + '"',
            sets = F.flatMap(([kind, L]) => L.flatMap(f => STYLES.map(([i, w]) => ({ f: css(f) + ', ' + (kind === 'mono' ? 'monospace' : kind === 'serif' ? 'serif' : 'sans-serif'), i, w })))),
            fontOf = (s, z) => `${s.i}${s.w} ${z}px ${s.f}`,
            size = (s, t) => {
                sheet.font = fontOf(s, AT);
                const m = sheet.measureText(t);
                return [-m.actualBoundingBoxLeft, -m.actualBoundingBoxAscent, m.actualBoundingBoxRight, m.actualBoundingBoxDescent];
            };
        let t0 = performance.now();
        for (const L of all) {
            // each of its words in each font, stretched to the same box, on one sheet: how much the ink differs, how much of it
            // there is (its weight, when the font is none of these), and the shape of the box; and few words lean
            const score = L.t.map((t, k) => {
                const [x0, y0, x1, y1] = L.box[k].map((v, i) => i < 2 ? Math.max(0, Math.floor(v * TWICE)) : Math.min(i < 3 ? ink.width : ink.height, Math.ceil(v * TWICE))),
                    w = Math.min(400, x1 - x0),
                    h = y1 - y0;
                if (w < 2 || h < 2)
                    return null;
                const I = inkIn(g, x0, y0, w, h),
                    M = sets.map(s => size(s, t)),
                    real = (L.box[k][2] - L.box[k][0]) / (L.box[k][3] - L.box[k][1]);
                sheet.canvas.width = w;
                sheet.canvas.height = h * sets.length;
                sets.forEach((s, n) => {
                    const m = M[n],
                        kx = (x1 - x0) / (m[2] - m[0]),
                        ky = h / (m[3] - m[1]);
                    sheet.save();
                    sheet.beginPath();
                    sheet.rect(0, n * h, w, h);
                    sheet.clip();
                    sheet.setTransform(kx, 0, 0, ky, -m[0] * kx, n * h - m[1] * ky);
                    sheet.font = fontOf(s, AT);
                    sheet.fillText(t, 0, 0);
                    sheet.restore();
                });
                const D = sheet.getImageData(0, 0, w, h * sets.length).data;
                return sets.map((s, n) => {
                    let e = 0,
                        a = 0,
                        b = 0;
                    for (let i = 0, o = n * w * h; i < w * h; i++) {
                        const v = D[4 * (o + i) + 3] / 255;
                        e += Math.abs(I[i] - v);
                        a += I[i];
                        b += v;
                    }
                    return e / (w * h) + (s.i ? 0.05 : 0) + 0.3 * Math.abs(Math.log((a + 1) / (b + 1))) + 0.3 * Math.abs(Math.log(real * (M[n][3] - M[n][1]) / (M[n][2] - M[n][0])));
                });
            });
            // the font is the line's; a word of it may be bolder, or lean
            const sum = sets.map((_, n) => score.reduce((e, S, k) => S ? e + S[n] * L.t[k].length : e, 0)),
                best = sum.indexOf(Math.min(...sum)),
                first = best - best % STYLES.length,
                own = L.t.map((_, k) => {
                    const S = score[k] && score[k].slice(first, first + STYLES.length),
                        n = S ? S.indexOf(Math.min(...S)) + first : best;
                    return S && L.t[k].length > 2 && S[n - first] < score[k][best] - 0.07 ? n : best;
                }),
                used = [...new Set(own)];
            // the size its words' boxes have in it, and where they stand
            const M = L.t.map((t, k) => size(sets[own[k]], t)),
                add = f => L.t.reduce((v, _, k) => v + f(L.box[k], M[k]), 0),
                z = AT * Math.sqrt(add(b => b[2] - b[0]) / add((_, m) => m[2] - m[0]) * add(b => b[3] - b[1]) / add((_, m) => m[3] - m[1])),
                y = L.box.map((b, k) => (b[1] + b[3] - (M[k][1] + M[k][3]) * z / AT) / 2).sort((a, b) => a - b)[L.box.length >> 1],
                runs = [];
            L.t.forEach((t, k) => {
                const n = used.indexOf(own[k]),
                    last = runs[runs.length - 1],
                    gap = k ? ' ' : '';
                if (last && last[1] === n)
                    last[0] += gap + t;
                else {
                    if (last)
                        last[0] += gap;
                    runs.push([t, n]);
                }
            });
            const fine = v => +v.toFixed(3);
            L.typed = {
                f: used.map(n => Object.assign({ f: sets[n].f, z: fine(z) }, sets[n].w > 400 && { w: '700' }, sets[n].i && { i: 1 })),
                l: [{ x: fine(L.box[0][0] - M[0][0] * z / AT), y: fine(y), r: runs }],
                of: L.w.map(k => 4 * used.indexOf(own[k])),
                w: L.w
            };
            if (performance.now() - t0 > 30) { // (the page is not held up)
                await new Promise(r => setTimeout(r, 0));
                if (stopped())
                    return;
                t0 = performance.now();
            }
        }
    }
    return { read, labels, fonts };
})();
