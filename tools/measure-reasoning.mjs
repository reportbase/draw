// Ask a language model questions about shapes it can only read as text, in four forms, and mark the answers.
//
//   node tools/measure-reasoning.mjs --models A,B,C --glance B,C --worked A,B [--shapes 48] [--seed 1] [--no-wide] [--cache DIR] [--out tools/measure-reasoning.txt]
//
// THE REASONING TEST (25 Dec 2026, Tom: "tvf is very different, it's text format might be rather easier to reason
// about for AI", then "run the reasoning test"). papers/tvf.md §6 has what the text costs and what a slip does to it
// (3 Nov 2026); no model had been asked anything. The models are run through the `claude` command line, one shape a
// call, with no tools, no memory and one line of system prompt, so an answer comes from the text alone. Two ways:
//   at a glance    no working and no thinking, the answers straight off. Every shape. (Run 1 asked for this and did not
//                  get it; see "What happened" below. Since run 2 the model is told so in its system line and is asked
//                  again, up to 12 times, until an answer comes with no thinking.)
//   with working   as much as the model wants at low effort, and the tokens it wrote are counted. The first 24 shapes.
// A, B and C are Claude models, smallest first, so B is asked both ways.
//
// SHAPES. Made fresh from a seed, so no model has seen them: k parts sticking out, k = 3 to 8, uneven, stretched,
// turned, 500 to 900 units long on a page of 1000. Half are smooth all round. A quarter are stars with straight sides, a
// quarter have sharp points joined by curved sides.
//
// FORMS, each as short as it can be within 0.5% of the shape's length, in whole numbers:
//   rows    TVF: a header, the x of every leaf, then the y of every leaf (without the band byte, as in November)
//   pairs   the same leaves with each x beside its y
//   svg     an SVG path, absolute, L for a straight side and C for a curve (the editor's own curve fitting)
//   list    a plain list of points joined by straight lines
//
// QUESTIONS, five a call: the width (right within 3%); the point with the largest y (right within 5% of the length of a
// point that is within 1% of the top); how many parts stick out (exact); and whether each of two spots is inside (each
// spot in or out by a coin, at least 5% from the outline). Then, in a call of its own, by model B at a glance, the first
// 24 shapes: write the shape again a fifth wider, in the same form (right when nowhere more than 1% out).
//
// WHAT WAS EXPECTED OF RUN 1 (seed 1). Written and committed before the run. Seen by then: a tryout on four shapes of
// another seed, with working, where nearly every answer was right in every form and pairs needed about half the working
// of rows and svg; that is why the glance was added, and nothing had been asked at a glance.
//   E1  At a glance, smooth shapes: pairs ahead of svg by 5 points or more on the five questions; rows within 5 of svg.
//   E2  At a glance, shapes with corners: svg and list ahead of rows by 10 points or more, the TVF being so much longer.
//   E3  At a glance, all shapes: pairs ahead of rows by 5 points or more, mostly on the top point.
//   E4  At a glance, smooth shapes: pairs within 5 points of list. If so, what helps is points on the outline, which any
//       list of points has, and not TVF.
//   E5  With working: 85% right or more in every form by model B; and on smooth shapes pairs needs at most 0.7
//       of the tokens rows does, at most 0.8 of svg's, and within a quarter of list's.
//   E6  A fifth wider: right for 8 in 10 or more of the smooth shapes in every form; with corners, fewer by rows and by
//       pairs than by svg and by list.
//   "Easier to reason about than SVG" is held for a form of TVF only if, at a glance over all shapes, it is ahead of svg
//   by both models with zero outside the interval.
//
// WHAT HAPPENED IN RUN 1. The part with working is sound, and E5 held. The glance was not one: told not to think, the
// models still did in 230 of 384 calls, and not evenly (model C in 22 of 24 smooth paths and 5 of 24 smooth pairs). With
// thinking they were 92 to 100% right in every form, without it 40 to 100%, so those scores mix how a form reads with how
// often it made the model stop and think. By those scores E1 and E3 failed, E2 held by model B only, E4 held; none is
// leaned on. E6 held, by a shape or two, with thinking in 85 of the 96 calls.
//
// RUN 2 (seed 2, new shapes, the glance alone, with no thinking at all). Expected, written and committed before it ran,
// after seeing run 1:
//   F1  All shapes: svg ahead of rows by both models, by 10 points or more by B.
//   F2  All shapes: pairs ahead of rows by 3 points or more by both models.
//   F3  Smooth shapes, the width: both forms of TVF and the list ahead of svg by 20 points or more by B, a path's numbers
//       being mostly handles that are not on the outline.
//   F4  Smooth shapes: pairs within 7 points of list, by both models.
//   F5  "Easier to reason about than SVG", by the same measure as above: not met by either form of TVF.
//
// WHAT HAPPENED IN RUN 2. No thinking in any of the 384 calls. F1 held (19 points by B, 8 by C). F2 held (7 and 3). F3
// failed: only rows was ahead by that much (100% against 67%), pairs by 4 and list by 8. F4 failed by a little for B
// (7.5), held for C (5.0). F5 held, and more than that: svg was ahead of both forms of TVF, by both models, with zero
// outside the interval.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const names = k => arg(k, '').split(',').filter(Boolean), GLANCE = names('glance'), WORKED = names('worked'), NS = +arg('shapes', 48), NW = Math.min(24, NS), WIDE = names('glance').length > 0 && !process.argv.includes('--no-wide'), SEED = +arg('seed', 1);
const CACHE = arg('cache', join(tmpdir(), 'tvf-reasoning')), OUT = arg('out', null), AT_ONCE = +arg('jobs', 12), EFFORT = arg('effort', 'low');
const ARMS = ['rows', 'pairs', 'svg', 'list'], NAME = { rows: 'TVF, x row then y row', pairs: 'TVF, each x beside its y', svg: 'SVG path', list: 'plain list of points' };

// ── the editor's decoder and curve fitting, as they stand ───────────────────────────────────────────────────────────
const box = { module: { exports: {} }, Float64Array, Math, console };
vm.runInNewContext(readFileSync(join(ROOT, 'tvf-core.js'), 'utf8'), box);
const { tvf } = box.module.exports;
const html = readFileSync(join(ROOT, 'draw.html'), 'utf8'), at = html.indexOf('        function _fitCubics(pts, tol) {');
const fitCubics = new Function(html.slice(at, html.indexOf('\n        }\n', at) + 10) + '\nreturn _fitCubics;')();

// ── geometry ────────────────────────────────────────────────────────────────────────────────────────────────────────
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function walk(P, fr) {                                   // a closed polyline at fractions of its length
    const n = P.length, cum = [0]; let i = 0;
    for (let k = 0; k < n; k++) cum.push(cum[k] + Math.hypot(P[(k + 1) % n][0] - P[k][0], P[(k + 1) % n][1] - P[k][1]));
    return fr.map(f => { const d = f * cum[n]; while (i < n - 1 && cum[i + 1] < d) i++; const p = P[i], q = P[(i + 1) % n], t = (d - cum[i]) / ((cum[i + 1] - cum[i]) || 1); return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]; });
}
function off(a, B) {                                     // a point's distance from a closed polyline
    let w = Infinity;
    for (let s = 0; s < B.length; s++) {
        const p = B[s], q = B[(s + 1) % B.length], dx = q[0] - p[0], dy = q[1] - p[1], l = dx * dx + dy * dy;
        const t = l ? Math.max(0, Math.min(1, ((a[0] - p[0]) * dx + (a[1] - p[1]) * dy) / l)) : 0, h = (a[0] - p[0] - t * dx) ** 2 + (a[1] - p[1] - t * dy) ** 2;
        if (h < w) w = h;
    }
    return Math.sqrt(w);
}
const apart = (A, B) => Math.max(...A.filter((_, i) => i % 2 === 0).map(a => off(a, B)), ...B.filter((_, i) => i % 2 === 0).map(b => off(b, A)));
function within(A, B, tol) {                             // apart(A, B) <= tol, looking first where the last point was near
    const near = (P, Q) => { let h = 0; const n = Q.length; for (let i = 0; i < P.length; i += 2) { let k = 0; for (; k < n; k++) { const s = (h + (k & 1 ? (k + 1) >> 1 : n - (k >> 1))) % n; if (off(P[i], [Q[s], Q[(s + 1) % n]]) <= tol) { h = s; break; } } if (k === n) return false; } return true; };
    return near(A, B) && near(B, A);
}
const inside = (a, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > a[1]) !== (P[j][1] > a[1]) && a[0] < (P[j][0] - P[i][0]) * (a[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const span = (P, d) => [Math.min(...P.map(p => p[d])), Math.max(...P.map(p => p[d]))];

function shape(kind, k, r) {
    for (;;) {
        const out = [], inn = [], a0 = r() * 2 * Math.PI;
        for (let j = 0; j < k; j++) {
            out.push([a0 + (j + .3 * (r() - .5)) * 2 * Math.PI / k, .78 + .22 * r()]); inn.push([a0 + (j + .5 + .2 * (r() - .5)) * 2 * Math.PI / k, .4 + .15 * r()]);
        }
        const xy = ([a, q]) => [q * Math.cos(a), q * Math.sin(a)], runs = [];          // runs between corners
        if (kind === 'straight') for (let j = 0; j < k; j++) runs.push([xy(out[j]), xy(inn[j])], [xy(inn[j]), xy(out[(j + 1) % k])]);
        else if (kind === 'curved') for (let j = 0; j < k; j++) {
            const p = xy(out[j]), q = xy(inn[j]), e = xy(out[(j + 1) % k]); runs.push(Array.from({ length: 81 }, (_, i) => { const u = i / 80, v = 1 - u; return [0, 1].map(d => v * v * p[d] + 2 * u * v * q[d] + u * u * e[d]); }));
        } else {
            const all = []; for (let j = 0; j < k; j++) all.push(out[j], inn[j]); all.push([out[0][0] + 2 * Math.PI, out[0][1]]);
            const ring = []; for (let j = 0; j < 2 * k; j++) for (let i = 0; i < 60; i++) { const u = i / 60, e = (1 - Math.cos(Math.PI * u)) / 2; ring.push(xy([all[j][0] + u * (all[j + 1][0] - all[j][0]), all[j][1] + e * (all[j + 1][1] - all[j][1])])); }
            ring.push(ring[0]); runs.push(ring);
        }
        const flat = .65 + .35 * r(), th = r() * Math.PI, c = Math.cos(th), s = Math.sin(th), turn = ([x, y]) => [c * x - s * y * flat, s * x + c * y * flat];
        let R = runs.map(q => q.map(turn)); const all = R.flat(), [x0, x1] = span(all, 0), [y0, y1] = span(all, 1), S = 500 + 400 * r(), z = S / Math.max(x1 - x0, y1 - y0);
        const dx = r() * (1000 - z * (x1 - x0)), dy = r() * (1000 - z * (y1 - y0)); R = R.map(q => q.map(([x, y]) => [(x - x0) * z + dx, (y - y0) * z + dy]));
        const P = walk(R.flatMap(q => q.slice(0, -1)), Array.from({ length: 1440 }, (_, i) => i / 1440)), top = Math.max(...P.map(p => p[1])), T = P.find(p => p[1] === top);
        if (P.some(p => p[1] > top - .04 * S && Math.hypot(p[0] - T[0], p[1] - T[1]) > .2 * S)) continue;    // one top, not two
        const spots = []; while (spots.length < 2) {
            const want = r() < .5; for (;;) { const a = [Math.round(dx + r() * z * (x1 - x0)), Math.round(dy + r() * z * (y1 - y0))]; if (inside(a, P) === want && off(a, P) > .05 * S) { spots.push({ at: a, in: want }); break; } }
        }
        return { kind, k, S, P, runs: R, top, width: z * (x1 - x0), spots };
    }
}

// ── the four forms, written and read ────────────────────────────────────────────────────────────────────────────────
const ring = leaves => { const x = tvf.reconstruct(leaves.map(p => p[0]), 1440), y = tvf.reconstruct(leaves.map(p => p[1]), 1440); return Array.from(x, (v, i) => [v, y[i]]); };
const whole = p => p.map(Math.round);
function write(s) {
    const tol = .005 * s.S; let N = 6, leaves; const f = {};
    const take = n => walk(s.P, Array.from({ length: n }, (_, i) => (i + .5) / n)).map(whole), ok = n => within(s.P, ring(leaves = take(n)), tol);
    while (!ok(N)) N = Math.max(N + 2, 2 * Math.round(N * .56)); while (N > 6 && ok(N - 2)) N -= 2; leaves = take(N);
    f.rows = `TVF ${N} 1 2\n${leaves.map(p => p[0]).join(' ')}\n${leaves.map(p => p[1]).join(' ')}`; f.pairs = leaves.map(p => p.join(',')).join(' ');
    for (let t = tol; ; t *= .8) {
        const parts = s.runs.map(q => q.length === 2 ? q : fitCubics(q.map(p => ({ x: p[0], y: p[1] })), t)); let d = 'M' + whole(s.runs[0][0]).join(' ');
        parts.forEach((q, i) => { d += s.runs[i].length === 2 ? ' L' + whole(q[1]).join(' ') : q.map(c => ' C' + [c[1], c[2], c[3]].map(p => whole([p.x, p.y]).join(' ')).join(' ')).join(''); }); d += ' Z';
        if (within(s.P, readForm('svg', d), tol)) { f.svg = d; break; }
    }
    for (let t = tol; ; t *= .8) {                        // the fewest points of the outline: Douglas and Peucker, run by run
        const cut = (q, i, j) => { let w = 0, m = -1; for (let n = i + 1; n < j; n++) { const h = off(q[n], [q[i], q[j]]); if (h > w) { w = h; m = n; } } return w > t ? [...cut(q, i, m), ...cut(q, m, j)] : [q[i]]; };
        const pts = s.runs.flatMap(q => q.length > 200 ? [...cut(q, 0, q.length >> 1), ...cut(q, q.length >> 1, q.length - 1)] : cut(q, 0, q.length - 1)).map(whole);
        if (within(s.P, dense(pts), tol)) { f.list = pts.map(p => p.join(',')).join(' '); f.n = [N, pts.length]; break; }
    }
    return f;
}
const dense = P => P.length < 3 ? null : walk(P, Array.from({ length: 1440 }, (_, i) => i / 1440));
const nums = t => (t.match(/-?\d+(\.\d+)?/g) || []).map(Number);
function readForm(arm, t) {
    if (arm === 'rows') { const L = t.split('\n').filter(l => !/[A-Za-z]/.test(l)).map(nums).filter(l => l.length > 2); return L.length < 2 ? null : Array.from(tvf.reconstruct(L[0], 1440), (v, i) => [v, tvf.reconstruct(L[1], 1440)[i]]); }
    if (arm !== 'svg') { const n = nums(t), P = []; for (let i = 0; i + 1 < n.length; i += 2) P.push([n[i], n[i + 1]]); return P.length < 3 ? null : arm === 'pairs' ? ring(P) : dense(P); }
    const out = []; let c = [0, 0];
    for (const [, cmd, rest] of t.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
        const n = nums(rest);
        if (cmd === 'C') for (let i = 0; i + 5 < n.length; i += 6) { const q = [c, [n[i], n[i + 1]], [n[i + 2], n[i + 3]], [n[i + 4], n[i + 5]]]; for (let j = 1; j <= 40; j++) { const u = j / 40, v = 1 - u; out.push([0, 1].map(d => v ** 3 * q[0][d] + 3 * u * v * v * q[1][d] + 3 * u * u * v * q[2][d] + u ** 3 * q[3][d])); } c = q[3]; }
        else for (let i = 0; i + 1 < n.length; i += 2) { c = [n[i], n[i + 1]]; out.push(c); }
    }
    return dense(out);
}

// ── asking ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const legend = (arm, f) => ({
    rows: `The shape is a smooth closed curve through ${f.n[0]} points. After the header, the first row is the x of every point, in order round the outline, and the second row is the y of the same points in the same order.`,
    pairs: `The shape is a smooth closed curve through these ${f.n[0]} points, each written x,y, in order round the outline.`,
    svg: 'The shape is this SVG path. All coordinates are absolute.',
    list: `The shape is these ${f.n[1]} points, each written x,y, in order round the outline and joined by straight lines.` })[arm];
const ask = (s, f, arm, glance) => `Here is one closed shape, written as text.\n${legend(arm, f)}\n\n${f[arm]}\n\nTell these from the numbers:
1. width: the outline's largest x minus its smallest x.
2. top: the point of the outline with the largest y, as [x, y].
3. parts: how many separate parts (points or bumps) stick out from the middle of the shape.
4. P: is the spot (${s.spots[0].at.join(', ')}) inside the shape or outside it?
5. Q: is the spot (${s.spots[1].at.join(', ')}) inside the shape or outside it?

${glance ? 'Answer at once, with no working: one line of JSON and nothing else, like' : 'End with one line of JSON and nothing after it, like'} {"width": 0, "top": [0, 0], "parts": 0, "P": "inside", "Q": "outside"}`;
const askWide = (f, arm) => `Here is one closed shape, written as text.\n${legend(arm, f)}\n\n${f[arm]}\n\nWrite the same shape a fifth wider: every x becomes 500 + 1.2 * (x - 500), rounded to a whole number, and every y stays as it is. Use exactly the same form as above. Reply with the new text only, with no working.`;

mkdirSync(CACHE, { recursive: true });
const SYSTEM = 'You answer questions about shapes given as text.', STRAIGHT = ' Do not think before you answer: your first words are the answer.';
function call(model, prompt, think, turn = 0) {
    const key = join(CACHE, createHash('sha256').update([model, think ? EFFORT : 'none' + STRAIGHT + turn, prompt].join('\0')).digest('hex').slice(0, 24) + '.json');
    if (existsSync(key)) return Promise.resolve(JSON.parse(readFileSync(key, 'utf8')));
    return new Promise(done => {
        const p = spawn('claude', ['-p', '--model', model, ...(think ? ['--effort', EFFORT] : []), '--tools', '', '--setting-sources', '', '--no-session-persistence', '--output-format', 'json', '--system-prompt', think ? SYSTEM : SYSTEM + STRAIGHT], { cwd: CACHE, timeout: 300000, env: think ? process.env : { ...process.env, MAX_THINKING_TOKENS: '0' } });
        let o = ''; p.stdout.on('data', d => o += d); p.stdin.end(prompt);
        p.on('close', () => { let r; try { const j = JSON.parse(o); r = { text: j.is_error ? null : j.result, out: j.usage.output_tokens, thought: (j.usage.output_tokens_details || {}).thinking_tokens || 0, in: j.usage.input_tokens + j.usage.cache_creation_input_tokens + j.usage.cache_read_input_tokens, cost: j.total_cost_usd, error: j.is_error ? String(j.result).slice(0, 200) : undefined }; } catch (e) { r = { text: null, error: o.slice(0, 200) || 'no output' }; } if (r.text != null) writeFileSync(key, JSON.stringify(r)); done(r); });
    });
}
function mark(s, text) {
    let a; try { a = JSON.parse((text || '').match(/\{[^{}]*\}/g).pop()); } catch (e) { return { said: false, width: 0, top: 0, parts: 0, P: 0, Q: 0 }; }
    const t = Array.isArray(a.top) ? a.top.map(Number) : [NaN, NaN];
    return { said: true, width: +(Math.abs(a.width - s.width) <= .03 * s.width), top: +s.P.some(p => p[1] >= s.top - .01 * s.S && Math.hypot(p[0] - t[0], p[1] - t[1]) <= .05 * s.S), parts: +(Number(a.parts) === s.k), P: +((a.P === 'inside') === s.spots[0].in && /side/.test(a.P)), Q: +((a.Q === 'inside') === s.spots[1].in && /side/.test(a.Q)) };
}

// ── the run ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const r = rng(SEED), shapes = Array.from({ length: NS }, (_, i) => shape(['smooth', 'straight', 'smooth', 'curved'][i % 4], 3 + (i >> 2) % 6, r)).map(s => ({ ...s, f: write(s) }));
const jobs = []; for (const arm of ARMS) shapes.forEach((s, i) => {
    for (const m of GLANCE) jobs.push({ m, i, arm, q: 'glance', p: ask(s, s.f, arm, true) });
    if (i < NW) { for (const m of WORKED) jobs.push({ m, i, arm, q: 'worked', p: ask(s, s.f, arm) }); if (WIDE) jobs.push({ m: GLANCE[0], i, arm, q: 'wide', p: askWide(s.f, arm) }); }
});
const mix = rng(3); jobs.map(j => [mix(), j]).sort((a, b) => a[0] - b[0]).forEach(([, j], i) => { jobs[i] = j; });
const T0 = Date.now(); let next = 0; const got = [];
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (next < jobs.length) { const j = jobs[next++]; let a; for (let n = 0; n < (j.q === 'worked' ? 3 : 12) && (!a || a.text == null || (j.q !== 'worked' && a.thought)); n++) a = await call(j.m, j.p, j.q === 'worked', n); got.push({ ...j, ...a }); } }));

const lines = [], say = t => { console.log(t); lines.push(t); }, mean = a => a.reduce((x, y) => x + y, 0) / a.length, mid = a => { const s = [...a].sort((x, y) => x - y), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
const pct = (x, w) => ((100 * x).toFixed(0) + '%').padStart(w), boot = rng(7);
const spread = (d, f) => { const B = Array.from({ length: 4000 }, () => f(d.map(() => d[Math.floor(boot() * d.length)]))).sort((x, y) => x - y); return [f(d), B[100], B[3899]]; };   // resampling shapes
const find = (q, m, i, arm) => got.find(g => g.q === q && g.m === m && g.i === i && g.arm === arm), score = (q, m, i, arm) => { const g = find(q, m, i, arm); return { ...mark(shapes[i], g.text), out: g.out || 0 }; };
const sets = [['all', () => true], ['smooth', s => s.kind === 'smooth'], ['with corners', s => s.kind !== 'smooth']], pick = is => shapes.filter(is), tot = x => (x.width + x.top + x.parts + x.P + x.Q) / 5;
const letter = m => 'ABC'[names('models').indexOf(m)], PAIRS = [['rows', 'svg'], ['pairs', 'svg'], ['rows', 'list'], ['pairs', 'list'], ['pairs', 'rows']];
say(`tools/measure-reasoning.mjs: ${NS} shapes from seed ${SEED}. Models A, B and C, smallest first. Calls that gave no answer at all: ${got.filter(g => g.text == null).length} of ${got.length}; answers with no JSON to read: ${got.filter(g => g.q !== 'wide' && g.text != null && !mark(shapes[g.i], g.text).said).length}.`);
say(`Length of the text, median characters (smooth | with corners): ${ARMS.map(a => `${a} ${mid(pick(sets[1][1]).map(s => s.f[a].length))} | ${mid(pick(sets[2][1]).map(s => s.f[a].length))}`).join('; ')}`);
say(`Leaves, median: smooth ${mid(pick(sets[1][1]).map(s => s.f.n[0]))}, with corners ${mid(pick(sets[2][1]).map(s => s.f.n[0]))}; points in the plain list: ${mid(pick(sets[1][1]).map(s => s.f.n[1]))}, ${mid(pick(sets[2][1]).map(s => s.f.n[1]))}`);
for (const [q, models, title] of [['glance', GLANCE, 'AT A GLANCE'], ['worked', WORKED, 'WITH WORKING']]) for (const m of models) {
    const n = q === 'glance' ? NS : NW, A = Object.fromEntries(ARMS.map(a => [a, shapes.slice(0, n).map((s, i) => score(q, m, i, a))])), g = got.filter(g => g.q === q && g.m === m);
    say(`\n${title}, model ${letter(m)}: right answers (${n} shapes; tokens written, median ${mid(g.map(x => x.out))}, most ${Math.max(...g.map(x => x.out))}; thinking in ${g.filter(x => x.thought > 0).length} of ${g.length} calls)`);
    for (const [name, is] of sets) {
        const ix = shapes.slice(0, n).map((s, i) => i).filter(i => is(shapes[i])); say(`  ${name} (${ix.length})`.padEnd(31) + '  width    top  parts inside | all five' + (q === 'worked' ? '   tokens, median' : ''));
        for (const a of ARMS) { const X = ix.map(i => A[a][i]); say('    ' + NAME[a].padEnd(27) + pct(mean(X.map(x => x.width)), 7) + pct(mean(X.map(x => x.top)), 7) + pct(mean(X.map(x => x.parts)), 7) + pct(mean(X.map(x => (x.P + x.Q) / 2)), 7) + ' | ' + pct(mean(X.map(tot)), 8) + (q === 'worked' ? String(Math.round(mid(X.map(x => x.out)))).padStart(17) : '')); }
        for (const [a, b] of PAIRS) {
            const [v, lo, hi] = spread(ix.map(i => 100 * (tot(A[a][i]) - tot(A[b][i]))), mean); let line = `      ${a} less ${b}: ${v.toFixed(1)} points (95%: ${lo.toFixed(1)} to ${hi.toFixed(1)})`;
            if (q === 'worked') { const [w, l, h] = spread(ix.map(i => A[a][i].out / A[b][i].out), mid); line += `; tokens ${w.toFixed(2)} x (${l.toFixed(2)} to ${h.toFixed(2)})`; }
            say(line);
        }
    }
}
if (WIDE) {
    say(`\nA FIFTH WIDER, model ${letter(GLANCE[0])} at a glance: right (nowhere more than 1% out), first ${NW} shapes`);
    const wide = P => P.map(p => [500 + 1.2 * (p[0] - 500), p[1]]), W = Object.fromEntries(ARMS.map(a => [a, shapes.slice(0, NW).map((s, i) => { const R = readForm(a, (find('wide', GLANCE[0], i, a).text || '').replace(/```\w*/g, '')); return R ? apart(wide(s.P), R) / s.S : Infinity; })]));
    for (const [name, is] of sets) { const ix = shapes.slice(0, NW).map((s, i) => i).filter(i => is(shapes[i])); say(`  ${name}: ` + ARMS.map(a => `${a} ${ix.filter(i => W[a][i] <= .01).length} of ${ix.length}`).join('; ')); }
}
say(`\nEach shape: kind, parts, leaves, points in the list; right answers of five for ${ARMS.join(', ')}: ${GLANCE.map(m => 'at a glance ' + letter(m)).concat(WORKED.map(m => 'with working ' + letter(m))).join('; ')}`);
shapes.forEach((s, i) => say(`  ${String(i + 1).padStart(2)} ${s.kind.padEnd(9)}${s.k}  ${String(s.f.n[0]).padStart(3)} ${String(s.f.n[1]).padStart(3)}   ` + [...GLANCE.map(m => ['glance', m]), ...(i < NW ? WORKED.map(m => ['worked', m]) : [])].map(([q, m]) => ARMS.map(a => Math.round(5 * tot(score(q, m, i, a)))).join(' ')).join('   ')));
if (OUT) appendFileSync(OUT, lines.join('\n') + '\n\n');
console.error(`${((Date.now() - T0) / 1000).toFixed(0)} s; ${got.length} calls; ${got.reduce((a, g) => a + (g.out || 0), 0)} tokens written, ${got.reduce((a, g) => a + (g.in || 0), 0)} read; ${got.reduce((a, g) => a + (g.cost || 0), 0).toFixed(2)} dollars at list price; errors: ${[...new Set(got.map(g => g.error).filter(Boolean))].slice(0, 3)}`);
