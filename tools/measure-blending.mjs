// Does a TVF drawing turn into another better than an SVG drawing does? (25 December 2026; Tom: "yes, run the
// blending test against SVG")
//
//   npm i --ignore-scripts --prefix DIR flubber@0.4.2 gsap@3.15.1 @mdi/svg@7.4.47 @material-symbols/svg-700@0.51.0 \
//       @twemoji/svg@15.0.0 @iconify-json/noto@1.2.10 @iconify-json/fluent-emoji-flat@1.2.6
//   node tools/measure-blending.mjs --lib DIR/node_modules --judge MODEL --out tools/measure-blending.txt
//   (--tryout: another seed and few pairs; --sheet DIR: the pictures, to look at; without --judge part 5 is left out;
//   --before FILE: an earlier parts/morph-engine.js, which part 7 holds this one against)
//
// WHAT IS ASKED. papers/tvf.md says a morph is what the format is for: two drawings of the same leaf count blend by
// plain arithmetic, with nothing to match up first. SVG has no such rule. The browser blends two paths only when their
// commands match, one for one, and people use a library where they do not. So the same pairs of drawings go to:
//   SVG, by the browser     the CSS property d, animated from one path to the other
//   flubber                 the usual open library, as it comes
//   GSAP MorphSVG           the usual one from GSAP, as it comes
//   TVF, 128 leaves         each drawing saved as a TVF file of 128 leaves, evenly along it, read back as the editor
//                           reads it, lined up as the editor lines it up, and blended leaf by leaf
//   TVF with its corners    the editor's own morph of the same two drawings held exactly, corners and curves
// All five are given the same outlines, as lines and cubics.
//
// THE DRAWINGS are real ones, from five open icon and emoji sets: every single closed outline that does not lie over
// itself, is no hairline, no plain blob or bar (it fills at most 85% of a string pulled tight round it) and no near copy
// of one already in. "Smooth" turns less than 45° within any 1% of its length, "with corners" more than 60°. Sixty pairs
// of each are drawn by lot, no drawing twice. Smooth outlines are rare in these sets: that is a finding, not a choice.
//
// WHAT IS MEASURED
//   1. One drawing and the same one stretched, leaned, turned and moved: the true way between is known, every point going
//      straight, so the halfway outline can be held against it. Once with the commands matching, once as another program
//      might save the changed copy (another start, some edges cut in two, half of them the other way round).
//   2. Two different drawings, where nothing is the true way: is there a blend at all, does it lie over itself on the way,
//      does it go thin, does a smooth pair grow a sharp turn, and how far are the first and last frames from the drawings.
//   3. Three drawings in equal parts, reached in two orders: do they give one answer?
//   4. The time to set a morph up and to draw a frame, the code to send, the length of a drawing as text.
//   5. Two rows of seven frames, one over the other, shown to model C, a language model that sees pictures, both ways
//      round: in which row is the change better done?
//
// WHAT WAS EXPECTED (written before the run, but after a tryout on seed 99, 12 pairs of each, without part 5; the
// numbers here lean on it):
//   a. With matching commands the browser is exact, GSAP and the corners' morph nearly so, and the leaves are 1 to 3% off:
//      evenly spaced leaves slide along a drawing when it is stretched. TVF's leaves lose this one.
//   b. Saved again, the browser blends fewer than one pair in five. The leaves are as good as before, to half a point, and
//      nearer the truth than GSAP.
//   c. For different drawings the browser blends fewer than one pair in ten, and everything else blends them all.
//   d. The leaves are level with flubber, which does nearly the same thing (points evenly along, the best start, straight
//      lines between): no difference in lying over itself, and the judge near even. TVF is not better than it.
//   e. The leaves lie over themselves less often than GSAP, and the judge prefers them, more so for the smooth pairs.
//   f. The corners' morph keeps the ends exactly and pays for it on the way: the judge prefers flubber to it.
//   g. Three drawings: the leaves give one answer whatever the order; flubber is a few percent out, GSAP more.
//   h. The leaves are set up hundreds of times faster than flubber, take longer a frame, and are two to four times the text.
// WHAT COUNTS. For "TVF blends better than SVG by itself": c holds. For "as well as a library", for each library and each
// kind of drawing: the leaves do not lie over themselves more often (the 95% range of the difference is not all above
// none) and the judge's 95% range is not all below 50%. For "better than a library": that, and the judge's range is all
// above 50%. Ranges are from drawing the pairs again with replacement, 4,000 times.
//
// WHAT IT CANNOT SAY. The frames are stills, side by side: how a morph looks moving was not asked. One judge, and not a
// person. The libraries are used as they come, and both have settings a careful user would turn. Every drawing is one
// outline: holes and parts are left out. And what is compared is a whole way of blending: how two drawings are lined up
// does most of the work, and the leaves' curve only draws the result.
//
// WHAT HAPPENED. a held (the leaves 0.9% and 2.8% off, the browser 0). b held: the browser blended 3% and 5% of the
// drawings saved again, the leaves were as good as before (0.9% and 3.1%), GSAP 4.3% and 7.8% off. c held: the browser
// blended none of the 120 pairs. d failed on the judge: the leaves lie over themselves as often as flubber (0 and 18% of
// pairs against 0 and 20%), but were called better 99% of the time on smooth pairs and 75% on those with corners. e held
// (over themselves less often by 12 and 13 points; preferred 88% and 73%). f half held: flubber is preferred to the
// corners' morph (68%; not told apart for pairs with corners alone), but that morph does not keep the ends: see 6d. g held:
// flubber 2 and 6% out, GSAP 10 and 14%, the leaves none. h held (hundreds of times faster to set up than flubber, four times as
// long a frame, 4.1 and 3.1 times the text).
//   So "TVF blends better than SVG by itself" is held, and by the rule above the leaves are better than both libraries
//   as they come. Better than flubber is not to be believed, because of what part 6 found.
// PART 6 WAS ADDED AFTER THE RUN, because 99% was not expected of two methods that nearly do the same thing.
//   b. flubber spaces its points up to 10 apart on a drawing 420 across, and at the size the judge saw them its edges are
//      a little rough. With its points 3 apart the judge is even (48%): it takes the leaves a little more often on smooth
//      pairs (63%, range 53 to 74) and less often on pairs with corners (34%, 21 to 48). So the leaves are level with
//      flubber, as expected; what they add is a smooth edge without a setting.
//   a. Blended as they lie in their files, not lined up first, the leaves are no good: 63% and 85% of the pairs lie over
//      themselves. "Nothing to match up" is wrong. There is one thing to match, where each outline starts and which way
//      round it goes, and it is quick to find.
//   c. A TVF morph needs no code to play: its two ends, lined up and written as paths of the same length, are blended by
//      the browser, and its frames are TVF's own to 0.003%.
//   d. The editor's morph that keeps corners jumps as it starts or stops, by more than 0.5% of the size in 65 of the 120
//      pairs and by 10.5% in the worst. morphPoseExact puts the two handles of a smooth corner in line, giving each the
//      same say however short it is, so an edge that is straight in one drawing turns its neighbour at once.
// RUN 2 (the same day, Tom: "yes, merge 187 when green and fix the jump"). Each handle's say is now its length. No pair
// jumps, by more than 0.2%. The way between is what it was, and so is the verdict: called better than flubber 37% of the
// time (it was 32%) and than GSAP 56% (it was 50%), neither change more than chance can make.
// RUN 3 (the same day, Tom: "yes" to better morphs for shapes with corners). In the editor's own morph the corners are now
// matched along the two outlines, and an edge is split opposite the other drawing's corner, where before the longest edges
// were split wherever they were. It was made on 83 other pairs from the same sets, no drawing of them in these, and by
// looking at frames; the judge was not asked. The same 120 pairs, and part 7 is new: this morph against the one before it
// (parts/morph-engine.js of 476538c), and against flubber with its points at most 3 apart, the fairer one by part 6.
//   WHAT IS EXPECTED (written before the run). i. Pairs with corners that lie over themselves fall from 40% to about 10%,
//   under flubber's 20%, and smooth ones from 8% to under 3%. j. One drawing saved again is off by under 1% halfway, both
//   kinds, median (it was 2.6% and 4.7%), nearer than flubber or the leaves; with the same commands still 0.00%, and still
//   no jumps. k. Called better than the morph before it 70% of the time for pairs with corners, a little over half for
//   smooth ones. l. Called better than flubber as it comes 60% of the time with corners (it was 43%) and 40% for smooth
//   ones (31%); than flubber at 3 apart about 50% with corners, under 40% for smooth ones. m. Set up in 3 to 8 ms, up from
//   under 1, and a frame costs what it did.
//   WHAT COUNTS as better: the judge's 95% range in k, with corners, all above 50%; the fall in i more than chance; and
//   nothing in j worse than it was.
//   WHAT HAPPENED. It is better by that rule. i mostly held: 40% to 15%, not 10%, and 8% to 2%; it is under flubber's 20%,
//   but by no more than chance can make. j held (0.32% and 0.36%; 0.00%; no jump over 0.2%). k and l were too low: better
//   than the morph before it 88% of the time with corners and 89% smooth; than flubber as it comes 81% and 80%; than flubber
//   at 3 apart 66% and 55%, where only the first is more than chance can make; than GSAP 86% and 93%. m held (3.6 ms; a
//   frame costs about what it did, set beside flubber's, the machine being half as fast this time).
//   Not asked: the corners' morph against the leaves, side by side.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const TRY = process.argv.includes('--tryout'), SEED = +arg('seed', TRY ? 99 : 1), LIB = arg('lib', ''), JUDGE = arg('judge', ''), CACHE = arg('cache', join(tmpdir(), 'tvf-blending')), OUT = arg('out', null), SHEET = arg('sheet', null);
const BEFORE = arg('before', null);
const PAIRS = +arg('pairs', TRY ? 12 : 60), JUDGED = +arg('judged', TRY ? 2 : 40), AT_ONCE = +arg('at-once', 8), N = 128, SIZE = 420, BOX = 480;
const load = f => { const box = { module: { exports: {} }, Float64Array, Math, console }; vm.runInNewContext(readFileSync(join(ROOT, f), 'utf8'), box); return box.module.exports; };
const { tvf } = load('tvf-core.js'), { parseTvfText } = load('tvf-reader.js');
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, mid = a => { const s = [...a].sort((x, y) => x - y), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };

// ── outlines ────────────────────────────────────────────────────────────────────────────────
/** A closed polyline as n points evenly along it, the first `at` of a step in. */
function even(P, n, at = 0) {
    const m = P.length, cum = [0]; let i = 0;
    for (let k = 0; k < m; k++) cum.push(cum[k] + Math.hypot(P[(k + 1) % m][0] - P[k][0], P[(k + 1) % m][1] - P[k][1]));
    return Array.from({ length: n }, (_, k) => { const d = (k + at) / n * cum[m]; while (i < m - 1 && cum[i + 1] < d) i++; const p = P[i], q = P[(i + 1) % m], t = (d - cum[i]) / ((cum[i + 1] - cum[i]) || 1); return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]; });
}
/** Path text of absolute M, L, C and Z, one closed outline, as a polyline: a curve in 24 pieces. */
function flat(d) {
    const P = []; let p;
    for (const [, k, v] of d.replace(/z/g, 'Z').matchAll(/([MLCZ])([^A-Za-z]*(?:e-?\d+[^A-Za-z]*)*)/gi)) {
        const n = (v.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []).map(Number);
        if (!'MLCZ'.includes(k)) throw new Error('a path with ' + k);
        if (k === 'M' || k === 'L') for (let i = 0; i + 1 < n.length; i += 2) P.push(p = [n[i], n[i + 1]]);
        else if (k === 'C') for (let i = 0; i + 5 < n.length; i += 6) { const a = p; for (let s = 1; s <= 24; s++) { const t = s / 24, u = 1 - t; P.push([0, 1].map(q => u * u * u * a[q] + 3 * u * u * t * n[i + q] + 3 * u * t * t * n[i + 2 + q] + t * t * t * n[i + 4 + q])); } p = [n[i + 4], n[i + 5]]; }
    }
    return P.filter((q, i) => { const r = P[(i + 1) % P.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-7; });
}
function off(a, B) {
    let w = Infinity;
    for (let s = 0; s < B.length; s++) { const p = B[s], q = B[(s + 1) % B.length], dx = q[0] - p[0], dy = q[1] - p[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((a[0] - p[0]) * dx + (a[1] - p[1]) * dy) / l)) : 0, h = (a[0] - p[0] - t * dx) ** 2 + (a[1] - p[1] - t * dy) ** 2; if (h < w) w = h; }
    return Math.sqrt(w);
}
/** The farthest either outline gets from the other, as a share of SIZE. */
const apart = (A, B) => { const a = even(A, 480), b = even(B, 480), da = even(A, 960), db = even(B, 960); return Math.max(...a.map(p => off(p, db)), ...b.map(p => off(p, da))) / SIZE; };
/** The area an outline covers, and the share of it that is covered twice or inside out: how much it lies over itself. */
function cover(P) {
    const ys = P.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys), R = 240, h = (hi - lo) / R; let area = 0, plus = 0, minus = 0;
    for (let r = 0; r < R; r++) {
        const y = lo + (r + .5) * h, X = [];
        for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; if (p[1] <= y !== q[1] <= y) X.push([p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0]), q[1] > p[1] ? 1 : -1]); }
        X.sort((a, b) => a[0] - b[0]); let w = 0;
        for (let i = 0; i + 1 < X.length; i++) { w += X[i][1]; const l = (X[i + 1][0] - X[i][0]) * h; if (w) area += l; if (w === 1) plus += l; if (w === -1) minus += l; }
    }
    return { area, over: area ? 1 - Math.max(plus, minus) / area : 0 };
}
/** The sharpest turn an outline makes within 1% of its length, in degrees. */
function sharpest(P) {
    const Q = even(P, 1000), at = k => { const p = Q[(k + 1000) % 1000], q = Q[(k + 1002) % 1000]; return Math.atan2(q[1] - p[1], q[0] - p[0]); }; let w = 0;
    for (let k = 0; k < 1000; k++) { let d = at(k + 5) - at(k - 5); d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); w = Math.max(w, d); }
    return w * 180 / Math.PI;
}
/** The area inside a string pulled tight round an outline. */
function tight(P) {
    const L = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = Q => { const H = []; for (const p of Q) { while (H.length > 1 && (H.at(-1)[0] - H.at(-2)[0]) * (p[1] - H.at(-2)[1]) <= (H.at(-1)[1] - H.at(-2)[1]) * (p[0] - H.at(-2)[0])) H.pop(); H.push(p); } return H.slice(0, -1); }, H = [...half(L), ...half(L.reverse())];
    return Math.abs(H.reduce((s, p, i) => { const q = H[(i + 1) % H.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
}
const f3 = v => String(+v.toFixed(3));
const pathOf = o => 'M' + f3(o.x[0]) + ' ' + f3(o.y[0]) + o.x.map((_, k) => { const j = (k + 1) % o.x.length, c = o.c[k]; return c ? 'C' + c.map(f3).join(' ') + ' ' + f3(o.x[j]) + ' ' + f3(o.y[j]) : j ? 'L' + f3(o.x[j]) + ' ' + f3(o.y[j]) : ''; }).join('') + 'Z';
const polyPath = P => 'M' + P.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L') + 'Z';
const mapped = (o, M) => { const T = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]], q = o.x.map((x, k) => T(x, o.y[k])); return { name: o.name, x: q.map(p => p[0]), y: q.map(p => p[1]), c: o.c.map(c => c && [...T(c[0], c[1]), ...T(c[2], c[3])]) }; };
/** The same outline as another program might save it: begun at another corner, gone round the other way, some edges cut in two. */
function resaved(o, r) {
    let E = o.x.map((x, k) => ({ a: [x, o.y[k]], b: [o.x[(k + 1) % o.x.length], o.y[(k + 1) % o.x.length]], c: o.c[k] }));
    E = E.flatMap(e => {
        if (r() > .3) return [e]; const h = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (!e.c) { const m = h(e.a, e.b); return [{ a: e.a, b: m, c: null }, { a: m, b: e.b, c: null }]; }
        const p1 = [e.c[0], e.c[1]], p2 = [e.c[2], e.c[3]], u = h(e.a, p1), v = h(p1, p2), w = h(p2, e.b), s = h(u, v), t = h(v, w), m = h(s, t); return [{ a: e.a, b: m, c: [...u, ...s] }, { a: m, b: e.b, c: [...t, ...w] }];
    });
    const k = 1 + Math.floor(r() * (E.length - 1)); E = [...E.slice(k), ...E.slice(0, k)];
    if (r() < .5) E = E.reverse().map(e => ({ a: e.b, b: e.a, c: e.c && [e.c[2], e.c[3], e.c[0], e.c[1]] }));
    return { name: o.name, x: E.map(e => e.a[0]), y: E.map(e => e.a[1]), c: E.map(e => e.c) };
}
/** An outline as a TVF file of n leaves, evenly along it, and as the editor's reader reads that file. */
const tvfText = (o, n) => { const L = even(flat(pathOf(o)), n, .5); return `TVF ${n} 1 2\n` + [0, 1].map(q => '8 ' + L.map(p => String(+p[q].toFixed(2))).join(' ')).join('\n') + '\n'; };
const leavesOf = (o, n = N) => { const s = parseTvfText(tvfText(o, n)).subpaths[0]; return [Array.from(s.leafX), Array.from(s.leafY)]; };
const curve = L => { const [x, y] = L.map(v => tvf.reconstruct(v, 960)); return Array.from(x, (v, i) => [v, y[i]]); };

// ── the icons ────────────────────────────────────────────────────────────────────────────────
// The editor keeps its functions to itself, so the page served here has one line more, which hands out the ones used.
const HAND = ['state', 'morphAlignPlan', 'morphApplyPlan', 'morphAlign', 'morphExactKeys', 'morphExactCurved', 'morphPoseExact', 'morphExactCubics', 'cubicsToPathD'].join(', '), MARK = "} = partRun('morph-engine');";
const browser = await chromium.launch(), http = await import('node:http');
const srv = http.createServer((q, r) => { try { const f = decodeURIComponent(q.url.split('?')[0]).slice(1), b = f === 'draw.html' ? readFileSync(join(ROOT, f), 'utf8').replace(MARK, () => MARK + ` window.__blend = { ${HAND} };`) : readFileSync(join(ROOT, f)); r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'text/javascript' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const base = `http://localhost:${srv.address().port}/`, ed = await browser.newPage(), page = await browser.newPage();
await Promise.all([ed.goto(base + 'draw.html', { waitUntil: 'load' }), page.goto(base + 'gallery/tvf.js')]);
await page.setContent('<svg xmlns="http://www.w3.org/2000/svg"><path id="p"/><path id="q"/></svg><canvas id="c"></canvas>');
for (const f of ['flubber/build/flubber.min.js', 'gsap/dist/gsap.min.js', 'gsap/dist/MorphSVGPlugin.min.js']) await page.addScriptTag({ path: join(LIB, f) });
await ed.waitForFunction(() => window.__blend); await ed.evaluate(() => Object.assign(window, window.__blend));
const files = d => readdirSync(join(LIB, d)).filter(f => f.endsWith('.svg')).sort().map(f => [f.slice(0, -4), readFileSync(join(LIB, d, f), 'utf8')]), packed = d => Object.entries(JSON.parse(readFileSync(join(LIB, d, 'icons.json'), 'utf8')).icons).map(([k, v]) => [k, v.body]);
const FROM = [['@mdi/svg', files, '/svg', 24], ['@material-symbols/svg-700', files, '/rounded', 960], ['@twemoji/svg', files, '', 36], ['@iconify-json/noto', packed, '', 128], ['@iconify-json/fluent-emoji-flat', packed, '', 32]];
const libs = ['flubber', 'gsap', ...FROM.map(f => f[0])].map(p => p + ' ' + JSON.parse(readFileSync(join(LIB, p, 'package.json'), 'utf8')).version), raw = [], icons = [], POOL = join(CACHE, createHash('sha256').update(libs.join() + readFileSync(fileURLToPath(import.meta.url), 'utf8').split('// ── the icons')[1].split('// ── the morphs')[0]).digest('hex').slice(0, 16) + '.outlines.json');
mkdirSync(CACHE, { recursive: true }); if (existsSync(POOL)) icons.push(...JSON.parse(readFileSync(POOL, 'utf8')));
else for (const [set, how, at, big] of FROM) for (const [f, text] of how(set + at))
    for (const m of text.matchAll(/<path[^>]*\sd="([^"]+)"/g)) if ((m[1].match(/m/gi) || []).length === 1) raw.push({ name: set + ' ' + f, d: m[1], big });
const seen = new Set(), got = await ed.evaluate(L => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'path'); return L.map(q => { s.setAttribute('d', q.d); return s.getPathData({ normalize: true }).map(g => [g.type, g.values]); }); }, raw.filter(q => !seen.has(q.d) && seen.add(q.d)));
const kept = [], names = (seen.clear(), raw.filter(q => !seen.has(q.d) && seen.add(q.d)));
got.forEach((segs, i) => {
    const o = { name: names[i].name, x: [], y: [], c: [] };
    for (const [t, v] of segs) if (t === 'M' && !o.x.length) { o.x.push(v[0]); o.y.push(v[1]); } else if (t === 'L') { o.c.push(null); o.x.push(v[0]); o.y.push(v[1]); } else if (t === 'C') { o.c.push(v.slice(0, 4)); o.x.push(v[4]); o.y.push(v[5]); } else if (t !== 'Z') return;
    for (let k = o.c.length - 1; k >= 0; k--) if (!o.c[k] && Math.hypot(o.x[k + 1] - o.x[k], o.y[k + 1] - o.y[k]) < 1e-3) { o.x.splice(k + 1, 1); o.y.splice(k + 1, 1); o.c.splice(k, 1); }
    const n = o.x.length; if (n > 1 && Math.hypot(o.x[n - 1] - o.x[0], o.y[n - 1] - o.y[0]) < 1e-3) { o.x.pop(); o.y.pop(); } else o.c.push(null);
    if (o.x.length < 3) return;
    const P = flat(pathOf(o)), a = [0, 1].map(q => Math.min(...P.map(p => p[q]))), b = [0, 1].map(q => Math.max(...P.map(p => p[q]))), w = Math.max(b[0] - a[0], b[1] - a[1]); if (!(w > names[i].big / 3)) return;
    const z = SIZE / w, m = mapped(o, [z, 0, 0, z, BOX / 2 - z * (a[0] + b[0]) / 2, BOX / 2 - z * (a[1] + b[1]) / 2]), Q = flat(pathOf(m)), v = cover(Q); if (v.over > .001 || v.area < .08 * SIZE * SIZE || v.area > .85 * tight(Q)) return;   // not over itself, not a hairline, and not a plain blob or bar
    m.turn = sharpest(Q); m.set = m.turn < 45 ? 'smooth' : m.turn > 60 ? 'with corners' : ''; if (!m.set) return;
    const sig = [...new Set(even(Q, 256).map(p => p.map(v => Math.round(v / 14)).join()))], size = [b[0] - a[0], b[1] - a[1], v.area * 2 / SIZE / z].map(v => v * z); if (kept.some(K => { if (K.size.some((v, i) => Math.abs(v - size[i]) > .1 * SIZE)) return false; let n = 0; for (const s of sig) if (K.sig.has(s)) n++; return n > .7 * sig.length; })) return; kept.push({ size, sig: new Set(sig) });   // nor one there already, or nearly
    icons.push(m);
});
if (!existsSync(POOL)) writeFileSync(POOL, JSON.stringify(icons));
const SETS = ['smooth', 'with corners'], r = rng(SEED), pairs = [];
for (const set of SETS) { const L = icons.filter(o => o.set === set); for (let k = L.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [L[k], L[j]] = [L[j], L[k]]; } for (let k = 0; k < PAIRS; k++) pairs.push({ set, k, a: L[2 * k], b: L[2 * k + 1] }); }   // no drawing twice

// ── the morphs ───────────────────────────────────────────────────────────────────────────────
const ARMS = ['svg', 'flubber', 'gsap', 'leaves', 'exact'], NAME = { svg: 'SVG, by the browser', flubber: 'flubber', gsap: 'GSAP MorphSVG', leaves: `TVF, ${N} leaves`, exact: 'TVF with its corners' };
const onPage = (jobs, ts, only) => page.evaluate(([jobs, ts, only]) => { gsap.registerPlugin(MorphSVGPlugin);
    const p = document.getElementById('p'), out = [];
    for (const [a, b] of jobs) {
        const one = {}; if (only !== 'gsap') one.flubber = ts.map(flubber.interpolate(a, b));
        if (only !== 'flubber') { p.setAttribute('d', a); const w = gsap.to(p, { duration: 1, ease: 'none', paused: true, morphSVG: b }); one.gsap = ts.map(t => { w.progress(t); return p.getAttribute('d'); }); w.kill(); }
        if (only) { out.push(one); continue; }
        const q = document.getElementById('q'), an = q.animate([{ d: `path("${a}")` }, { d: `path("${b}")` }], { duration: 1000, fill: 'both' }); an.pause();
        const at = t => { an.currentTime = 1000 * t; return getComputedStyle(q).getPropertyValue('d').replace(/^path\("|"\)$/g, ''); }, ends = [at(0), at(1)]; one.svg = ends.includes(at(.4)) ? null : ts.map(at); an.cancel();
        out.push(one);
    } return out; }, [jobs, ts, only]);
const inEditor = (jobs, ts, page = ed) => page.evaluate(([jobs, ts]) => jobs.map(([a, b, la, lb]) => {
    const C = L => { const m = L.map(v => v.reduce((s, x) => s + x, 0) / v.length); return new tvf.Shape(Float64Array.from(L[0], v => v - m[0]), Float64Array.from(L[1], v => v - m[1])); };
    const plan = morphAlignPlan(C(la), C(lb)), B = morphApplyPlan(new tvf.Shape(Float64Array.from(lb[0]), Float64Array.from(lb[1])), plan);
    const run = { keys: morphExactKeys([a, b].map(o => ({ _lazy: { x: o.x, y: o.y, ctrl: o.c, smooth: null, round: null, open: false } })), true, true) }; run.curved = morphExactCurved(run.keys);
    state.morphHold = 0; state.morphEase = null;
    return { leaves: ts.map(t => [la[0].map((v, k) => v + t * (B.x[k] - v)), la[1].map((v, k) => v + t * (B.y[k] - v))]), exact: ts.map(t => cubicsToPathD(morphExactCubics(morphPoseExact(run, t, true)), 3)) };
}), [jobs, ts]);
/** Every tool's outlines at the times ts for each pair of outlines, as polylines and as path text (or only one's). Null where there is no blend. */
async function morphs(jobs, ts, only) {
    const [P, E] = await Promise.all([onPage(jobs.map(([a, b]) => [pathOf(a), pathOf(b)]), ts, only), only ? jobs.map(() => ({})) : inEditor(jobs.map(([a, b]) => [a, b, leavesOf(a), leavesOf(b)]), ts)]);
    return jobs.map((_, i) => { const o = {}; for (const arm of ARMS) { const F = (P[i][arm] === undefined ? E[i] : P[i])[arm]; o[arm] = F && F.map(d => { const L = arm === 'leaves' ? curve(d) : flat(d); return { P: L, d: arm === 'leaves' ? polyPath(L) : d }; }); } return o; });
}
const lines = [], say = t => { console.log(t); lines.push(t); }, pct = (v, n = 0) => (100 * v).toFixed(n) + '%';
const boot = rng(7), spread = (d, f = mean) => { const B = Array.from({ length: 4000 }, () => f(d.map(() => d[Math.floor(boot() * d.length)]))).sort((x, y) => x - y); return [f(d), B[100], B[3899]].map(v => (100 * v).toFixed(0)); };
say(`tools/measure-blending.mjs, seed ${SEED}. ${libs.join(', ')}. Outlines that could be used: ${SETS.map(s => icons.filter(o => o.set === s).length + ' ' + s).join(', ')}. ${PAIRS} pairs of each.`);

// 1. one drawing and the same drawing changed, where the way between is known: every point goes straight
say('\n1. ONE DRAWING, CHANGED (stretched, leaned, turned, moved). How far the halfway outline is from the true one, as a share of its size.');
const q1 = rng(SEED + 1), edits = pairs.map(({ set, a }) => { const u = () => .65 + .8 * q1(), th = (q1() - .5) * Math.PI / 3, s = (q1() - .5) * .6, [sx, sy] = [u(), u()], c = Math.cos(th), n = Math.sin(th), M = [c * sx, n * sx, c * s - n * sy, n * s + c * sy]; M.push(240 - 240 * (M[0] + M[2]) + 60 * (q1() - .5), 240 - 240 * (M[1] + M[3]) + 60 * (q1() - .5)); const b = mapped(a, M); return { set, a, b, again: resaved(b, q1), half: mapped(a, M.map((v, i) => (v + [1, 0, 0, 1, 0, 0][i]) / 2)) }; });
for (const [what, key] of [['the same commands', 'b'], ['saved again by another program: another start, some edges cut in two, half of them the other way round', 'again']]) {
    const F = await morphs(edits.map(e => [e.a, e[key]]), [.5]); say('  ' + what);
    for (const set of SETS) { say(`    ${set}`.padEnd(34) + 'blended   median  9 in 10 within   within 2%'); for (const arm of ARMS) { const X = edits.map((e, i) => [e, F[i][arm]]).filter(([e]) => e.set === set), D = X.map(([e, f]) => f ? apart(f[0].P, flat(pathOf(e.half))) : Infinity), s = [...D].sort((x, y) => x - y), sh = v => Number.isFinite(v) ? pct(v, 2) : '—'; say('      ' + NAME[arm].padEnd(28) + pct(mean(X.map(x => +!!x[1]))).padStart(7) + sh(mid(D)).padStart(9) + sh(s[Math.ceil(.9 * s.length) - 1]).padStart(14) + pct(mean(D.map(v => +(v <= .02)))).padStart(14)); } }
}

// 2. two different drawings
say('\n2. TWO DIFFERENT DRAWINGS');
const TS = [.001, .1, .2, .3, .4, .5, .6, .7, .8, .9, .999], F = await morphs(pairs.map(p => [p.a, p.b]), TS);
pairs.forEach((p, i) => { p.at = {}; const ends = [p.a, p.b].map(o => flat(pathOf(o))), A = ends.map(P => cover(P).area);
    for (const arm of ARMS) { const f = F[i][arm]; if (!f) continue; const inner = f.slice(1, -1), c = inner.map(x => cover(x.P)); p.at[arm] = { over: Math.max(...c.map(x => x.over)), thin: Math.min(...c.map((x, k) => x.area / (A[0] + (A[1] - A[0]) * TS[k + 1]))), turn: Math.max(...inner.map(x => sharpest(x.P))), end: Math.max(apart(f[0].P, ends[0]), apart(f[10].P, ends[1])) }; } });
for (const set of SETS) {
    const X = pairs.filter(p => p.set === set); say(`  ${set} (${X.length})`.padEnd(34) + 'blended   over itself   worst   thinnest   sharp turn   off at the ends');
    for (const arm of ARMS) { const Y = X.filter(p => p.at[arm]).map(p => p.at[arm]); say('    ' + NAME[arm].padEnd(30) + pct(Y.length / X.length).padStart(7) + (Y.length ? pct(mean(Y.map(y => +(y.over > .01)))).padStart(14) + pct(Math.max(...Y.map(y => y.over))).padStart(8) + pct(mid(Y.map(y => y.thin))).padStart(11) + (set === 'smooth' ? pct(mean(Y.map(y => +(y.turn > 60)))) : '—').padStart(13) + pct(mid(Y.map(y => y.end)), 2).padStart(18) : '')); }
    for (const a of ['leaves', 'exact']) for (const b of ['flubber', 'gsap']) { const [v, lo, hi] = spread(X.map(p => +(p.at[a].over > .01) - +(p.at[b].over > .01))); say(`      over itself, ${a} less ${b}: ${v} points (95%: ${lo} to ${hi})`); }
}
say('  (over itself: pairs with more than 1% of the area covered twice or inside out at some time between; thinnest: the least area on the way, against the ends\' evened out, median; sharp turn: smooth pairs that turn more than 60° within 1% of the outline at some time between, where neither end turns 45°; off at the ends: how far the first and last frame are from the drawings, median)');
for (const n of [64, 128, 256, 512]) say(`  ${n} leaves, off from the drawing, median: ` + SETS.map(s => { const D = pairs.filter(p => p.set === s).flatMap(p => [p.a, p.b]).map(o => apart(curve(leavesOf(o, n)), flat(pathOf(o)))); return `${s} ${pct(mid(D), 2)}`; }).join(', '));

// 3. three drawings at once
{   const T = SETS.flatMap(set => pairs.filter(p => p.set === set).slice(0, 24).map((p, i, L) => ({ set, k: [p.a, p.b, L[(i + 1) % L.length].a] }))), way = {}, ring = d => { const P = even(flat(d), 200); return { x: P.map(p => p[0]), y: P.map(p => p[1]), c: P.map(() => null) }; };
    say('\n3. THREE DRAWINGS IN EQUAL PARTS, reached in two orders: how far apart the two results are, as a share of the size, median (smooth | with corners)');
    for (const arm of ['flubber', 'gsap']) { const H = await morphs(T.flatMap(({ k }) => [[k[0], k[1]], [k[0], k[2]]]), [.5], arm), G = await morphs(T.flatMap(({ k }, i) => [[ring(H[2 * i][arm][0].d), k[2]], [ring(H[2 * i + 1][arm][0].d), k[1]]]), [1 / 3], arm); way[arm] = T.map((_, i) => apart(G[2 * i][arm][0].P, G[2 * i + 1][arm][0].P)); }
    way.leaves = (await ed.evaluate(T => T.map(k => { const S = k.map(L => new tvf.Shape(Float64Array.from(L[0]), Float64Array.from(L[1]))), [a, b, c] = [S[0], morphAlign(S[0], S[1]), morphAlign(S[0], S[2])], m = (p, q, t) => tvf.mix(p, q, t), out = [m(m(a, b, .5), c, 1 / 3), m(m(a, c, .5), b, 1 / 3)]; return out.map(s => [Array.from(s.x), Array.from(s.y)]); }), T.map(({ k }) => k.map(o => leavesOf(o))))).map(([p, q]) => apart(curve(p), curve(q)));
    for (const arm of ['flubber', 'gsap', 'leaves']) say('    ' + NAME[arm].padEnd(30) + SETS.map(s => pct(mid(way[arm].filter((_, i) => T[i].set === s)), 2)).join(' | '));
}

// 4. what it costs
{   const J = pairs.map(p => [pathOf(p.a), pathOf(p.b)]), time = await page.evaluate(J => { const p = document.getElementById('p'), out = { flubber: [0, 0], gsap: [0, 0] }, now = () => performance.now();
        for (const [a, b] of J) { let t = now(); const f = flubber.interpolate(a, b); out.flubber[0] += now() - t; t = now(); for (let k = 1; k < 100; k++) f(k / 100); out.flubber[1] += (now() - t) / 99;
            p.setAttribute('d', a); t = now(); const w = gsap.to(p, { duration: 1, ease: 'none', paused: true, morphSVG: b }); w.progress(1e-4); out.gsap[0] += now() - t; t = now(); for (let k = 1; k < 100; k++) w.progress(k / 100); out.gsap[1] += (now() - t) / 99; w.kill(); }
        for (const k in out) out[k] = out[k].map(v => v / J.length); return out; }, J);
    Object.assign(time, await ed.evaluate(J => { const out = { leaves: [0, 0], exact: [0, 0] }, now = () => performance.now(); state.morphHold = 0; state.morphEase = null;
        for (const [a, b, la, lb] of J) { const A = new tvf.Shape(Float64Array.from(la[0]), Float64Array.from(la[1])), B0 = new tvf.Shape(Float64Array.from(lb[0]), Float64Array.from(lb[1])); let t = now(); const B = morphAlign(A, B0); out.leaves[0] += now() - t; t = now();
            for (let k = 1; k < 100; k++) { const u = k / 100, x = new Float64Array(A.N), y = new Float64Array(A.N); for (let i = 0; i < A.N; i++) { x[i] = A.x[i] + u * (B.x[i] - A.x[i]); y[i] = A.y[i] + u * (B.y[i] - A.y[i]); } const X = tvf.reconstruct(x, 256), Y = tvf.reconstruct(y, 256); let d = 'M'; for (let i = 0; i < 256; i++) d += (i ? 'L' : '') + X[i].toFixed(2) + ' ' + Y[i].toFixed(2); d += 'Z'; } out.leaves[1] += (now() - t) / 99;
            t = now(); const run = { keys: morphExactKeys([a, b].map(o => ({ _lazy: { x: o.x, y: o.y, ctrl: o.c, smooth: null, round: null, open: false } })), true, true) }; run.curved = morphExactCurved(run.keys); out.exact[0] += now() - t; t = now(); for (let k = 1; k < 100; k++) cubicsToPathD(morphExactCubics(morphPoseExact(run, k / 100, true)), 2); out.exact[1] += (now() - t) / 99; }
        for (const k in out) out[k] = out[k].map(v => v / J.length); return out; }, pairs.map(p => [p.a, p.b, leavesOf(p.a), leavesOf(p.b)])));
    say('\n4. WHAT IT COSTS, on this machine: milliseconds to set a morph up, and for each frame to its path text (the leaves drawn as 256 points)');
    for (const arm of ['flubber', 'gsap', 'leaves', 'exact']) say('    ' + NAME[arm].padEnd(30) + time[arm][0].toFixed(2).padStart(8) + time[arm][1].toFixed(3).padStart(9));
    const gz = s => gzipSync(s).length, kb = v => (v / 1000).toFixed(1) + ' kB', lib = f => readFileSync(join(LIB, f));
    say(`  code to send, gzipped: flubber ${kb(gz(lib('flubber/build/flubber.min.js')))}, GSAP ${kb(gz(Buffer.concat([lib('gsap/dist/gsap.min.js'), lib('gsap/dist/MorphSVGPlugin.min.js')])))}`);
    for (const s of SETS) { const O = pairs.filter(p => p.set === s).flatMap(p => [p.a, p.b]), a = O.map(o => pathOf(mapped(o, [1, 0, 0, 1, 0, 0])).length), b = O.map(o => tvfText(o, N).length); say(`  one drawing as text, ${s}, median characters: SVG path ${mid(a)}, TVF ${mid(b)}`); }
}

// 5. which looks better
let judge = null, seven = null; const J = SETS.flatMap(s => pairs.filter(p => p.set === s).slice(0, JUDGED)), SIX = [0, 1, 2, 3, 4, 5, 6].map(k => k / 6);
if (JUDGE || SHEET) {
    seven = await morphs(J.map(p => [p.a, p.b]), SIX);
    const strip = (rows, z = 150) => page.evaluate(([rows, z, B]) => { const c = document.getElementById('c'), x = c.getContext('2d'), gap = 34; c.width = 7 * z; c.height = rows.length * z + (rows.length - 1) * gap; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        rows.forEach((ds, i) => { if (i) { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#bbb'; x.fillRect(0, i * (z + gap) - gap / 2 - 1, c.width, 2); } ds.forEach((d, k) => { x.setTransform(z / B, 0, 0, z / B, k * z, i * (z + gap)); x.fillStyle = '#000'; x.fill(new Path2D(d)); }); }); return c.toDataURL('image/png').split(',')[1]; }, [rows, z, BOX]);
    if (SHEET) { mkdirSync(SHEET, { recursive: true }); for (const [i, p] of J.entries()) writeFileSync(join(SHEET, `${p.set.replace(' ', '-')}-${p.k}.png`), Buffer.from(await strip(['flubber', 'gsap', 'leaves', 'exact'].map(a => seven[i][a].map(f => f.d)), 100), 'base64')); }
    if (JUDGE) {
        const spent = { calls: 0, cost: 0 };
        const once = png => { const text = 'Each row shows one shape turning into another, in seven steps from left to right. Both rows start from the same drawing and end at the same drawing. They differ in how they get there. In which row is the change better done: cleaner shapes on the way, and a more natural change from each to the next? Answer with one word, top or bottom.', key = join(CACHE, createHash('sha256').update([JUDGE, text, png].join('\0')).digest('hex').slice(0, 24) + '.json');
            if (existsSync(key)) return Promise.resolve(JSON.parse(readFileSync(key, 'utf8')));
            return new Promise(done => { const p = spawn('claude', ['-p', '--model', JUDGE, '--effort', 'low', '--tools', '', '--setting-sources', '', '--no-session-persistence', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--system-prompt', 'You look at pictures and answer in as few words as you can.'], { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'ignore'] });
                let o = ''; p.stdout.on('data', d => o += d); p.stdin.on('error', () => {}); p.stdin.end(JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: png } }, { type: 'text', text }] } }) + '\n');
                p.on('close', () => { let a = { text: null }; for (const l of o.split('\n')) try { const j = JSON.parse(l); if (j.type === 'result' && !j.is_error) a = { text: j.result, cost: j.total_cost_usd || 0 }; } catch {} if (a.text != null) writeFileSync(key, JSON.stringify(a)); done(a); }); }); };
        judge = async list => { const asks = []; for (const { p, a, b, A, B } of list) for (const flip of [0, 1]) asks.push({ p, a, b, flip, png: await strip(flip ? [B, A] : [A, B]) });
            let next = 0; await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (next < asks.length) { const q = asks[next++]; for (let n = 0; n < 3 && q.text == null; n++) { Object.assign(q, await once(q.png)); spent.calls++; } spent.cost += q.cost || 0; const w = /top/i.test(q.text || '') ? 0 : /bottom/i.test(q.text || '') ? 1 : -1; q.won = w < 0 ? .5 : +(w === q.flip); q.none = w < 0; } })); return asks; };
        const asks = await judge(J.flatMap((p, i) => ['leaves', 'exact'].flatMap(a => ['flubber', 'gsap'].map(b => ({ p, a, b, A: seven[i][a].map(f => f.d), B: seven[i][b].map(f => f.d) })))));
        say(`\n5. SIDE BY SIDE: how often the TVF morph was called the better one, both ways round (${JUDGED} pairs of each; ${spent.calls} calls, ${asks.filter(q => q.none).length} with no answer, $${spent.cost.toFixed(2)}; the top row chosen ${pct(mean(asks.map(q => /top/i.test(q.text || '') ? 1 : 0)))})`);
        for (const set of [...SETS, 'all']) for (const a of ['leaves', 'exact']) for (const b of ['flubber', 'gsap']) { const X = J.filter(p => set === 'all' || p.set === set), [v, lo, hi] = spread(X.map(p => mean(asks.filter(q => q.p === p && q.a === a && q.b === b).map(q => q.won)))); say(`    ${set.padEnd(14)}${NAME[a].padEnd(22)} against ${NAME[b].padEnd(15)} ${v}% (95%: ${lo} to ${hi})`); }
    }
}

// 6. looked at after the run
{   say('\n6. LOOKED AT AFTER THE RUN, on the same pairs, to see what was behind it. Not predicted.');
    const T = TS.slice(1, -1), raw = pairs.map(p => [p.a, p.b].map(o => leavesOf(o))), at = ([A, B], t) => curve([0, 1].map(q => A[q].map((v, k) => v + t * (B[q][k] - v))));
    const loose = raw.map(L => Math.max(...T.map(t => cover(at(L, t)).over))), again = edits.map(e => apart(at([leavesOf(e.a), leavesOf(e.again)], .5), flat(pathOf(e.half))));
    say('  a. TVF leaves blended as they lie in the two files, not lined up first (smooth | with corners)');
    say('       two different drawings, over itself: ' + SETS.map(s => pct(mean(loose.filter((_, i) => pairs[i].set === s).map(v => +(v > .01))))).join(' | ') + '; one drawing saved again, halfway outline off by, median: ' + SETS.map(s => pct(mid(again.filter((_, i) => edits[i].set === s)), 1)).join(' | '));
    const S = pairs.map((p, i) => [p, i]).filter(([p]) => p.set === 'smooth'), fine = await page.evaluate(([J, ts]) => J.map(([a, b]) => ts.map(flubber.interpolate(a, b, { maxSegmentLength: 3 }))), [S.map(([p]) => [pathOf(p.a), pathOf(p.b)]), T]);
    say('  b. flubber with its points at most 3 apart, not 10: smooth pairs with a sharp turn on the way ' + pct(mean(fine.map(f => +(Math.max(...f.map(d => sharpest(flat(d)))) > 60)))));
    const two = pairs.map((_, i) => [F[i].leaves[0], F[i].leaves[10]].map(f => 'M' + even(f.P, 960).map(q => q.map(v => v.toFixed(2)).join(' ')).join('L') + 'Z'));
    const ends = await inEditor(pairs.map((p, i) => [p.a, p.b, ...raw[i]]), [0, 1]), ring = L => { const P = curve(L); return 'M' + P.map(q => q.map(v => v.toFixed(2)).join(' ')).join('L') + 'Z'; };
    const own = await page.evaluate(([J, t]) => J.map(([a, b]) => { const q = document.getElementById('q'), an = q.animate([{ d: `path("${a}")` }, { d: `path("${b}")` }], { duration: 1000, fill: 'both' }); an.pause(); an.currentTime = 1000 * t; const d = getComputedStyle(q).getPropertyValue('d').replace(/^path\("|"\)$/g, ''); an.cancel(); return d; }), [ends.map(e => e.leaves.map(ring)), .5]);
    const near = J.map(p => [p.a, p.b].map(pathOf));
    if (judge) { const G = await page.evaluate(([J, ts]) => J.map(([a, b]) => ts.map(flubber.interpolate(a, b, { maxSegmentLength: 3 }))), [near, SIX]), asks = await judge(J.map((p, i) => ({ p, a: 'leaves', b: 'fine', A: seven[i].leaves.map(f => f.d), B: G[i] })));
        say('     and side by side, how often the leaves were called better than it: ' + [...SETS, 'all'].map(set => { const [v, lo, hi] = spread(J.filter(p => set === 'all' || p.set === set).map(p => mean(asks.filter(q => q.p === p).map(q => q.won)))); return `${set} ${v}% (95%: ${lo} to ${hi})`; }).join(', ')); }
    say('  c. the two ends of a TVF morph, lined up and written as SVG paths of 960 points, played by the browser alone: farthest its halfway frame is from TVF\'s own, all ' + pairs.length + ' pairs: ' + pct(Math.max(...own.map((d, i) => { const P = flat(d), Q = F[i].leaves[5].P; return apart(P, Q); })), 3));
    const all = pairs.map(p => [p.a, p.b]), tick = [1e-6, 1 - 1e-6], step = {}; for (const [arm, f] of [['gsap', await morphs(all, tick, 'gsap')], ['exact', await morphs(all, tick)]]) step[arm] = pairs.map((p, i) => Math.max(...[p.a, p.b].map((o, k) => apart(f[i][arm][k].P, flat(pathOf(o))))));
    say('  d. pairs whose outline jumps by more than 0.5% of its size in the first or the last millionth of the way: ' + Object.entries(step).map(([k, v]) => `${NAME[k]} ${v.filter(x => x > .005).length} of ${v.length}, the farthest ${pct(Math.max(...v), 1)}`).join('; '));
}

// 7. the corners' morph as it is, against the one before it and against flubber at its finer setting (RUN 3)
if (BEFORE) {
    const old = await browser.newPage(); await old.route('**/parts/morph-engine.js', r => r.fulfill({ contentType: 'text/javascript', body: readFileSync(BEFORE, 'utf8') })); await old.goto(base + 'draw.html', { waitUntil: 'load' }); await old.waitForFunction(() => window.__blend); await old.evaluate(() => Object.assign(window, window.__blend));
    const T = TS.slice(1, -1), all = pairs.map(p => [p.a, p.b, leavesOf(p.a), leavesOf(p.b)]), was = (await inEditor(all, T, old)).map(f => Math.max(...f.exact.map(d => cover(flat(d)).over))), now = F.map(f => Math.max(...f.exact.slice(1, -1).map(x => cover(x.P).over)));
    say('\n7. THE MORPH THAT KEEPS CORNERS, AGAINST THE ONE BEFORE IT');
    for (const s of SETS) { const I = pairs.map((_, i) => i).filter(i => pairs[i].set === s), [v, lo, hi] = spread(I.map(i => +(now[i] > .01) - +(was[i] > .01))); say(`  over itself, ${s}: ${pct(mean(I.map(i => +(was[i] > .01))))} before, ${pct(mean(I.map(i => +(now[i] > .01))))} now, ${v} points (95%: ${lo} to ${hi})`); }
    if (judge) {
        const at = J.map(p => pairs.indexOf(p)), B = (await inEditor(at.map(i => all[i]), SIX, old)).map(f => f.exact), G = await page.evaluate(([J, ts]) => J.map(([a, b]) => ts.map(flubber.interpolate(a, b, { maxSegmentLength: 3 }))), [J.map(p => [p.a, p.b].map(pathOf)), SIX]);
        const asks = await judge(J.flatMap((p, i) => [['before', B[i]], ['fine', G[i]]].map(([b, X]) => ({ p, a: 'exact', b, A: seven[i].exact.map(f => f.d), B: X }))));
        for (const [b, name] of [['before', 'the morph before it'], ['fine', 'flubber, points at most 3 apart']]) say(`  called better than ${name}: ` + [...SETS, 'all'].map(set => { const [v, lo, hi] = spread(J.filter(p => set === 'all' || p.set === set).map(p => mean(asks.filter(q => q.p === p && q.b === b).map(q => q.won)))); return `${set} ${v}% (95%: ${lo} to ${hi})`; }).join(', '));
    }
}
await browser.close(); srv.close();
if (OUT) writeFileSync(OUT, lines.join('\n') + '\n');
