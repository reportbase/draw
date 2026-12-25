// Ask a language model to write shapes from nothing, in four forms, and mark what it wrote.
//
//   node tools/measure-writing.mjs --models A,B,C --judge C [--seed 1] [--tryout] [--cache DIR] [--out tools/measure-writing.txt] [--sheet DIR]
//
// THE WRITING TEST (25 Dec 2026, Tom: "yes, run the writing test"). papers/tvf.md §1.2 lists it as open: "No model has
// been asked to write a shape, a picture or a sound from nothing as TVF". The reasoning test (tools/measure-reasoning.mjs)
// asked models to read shapes and to rewrite one; here there is nothing to start from but words. Shapes only: no picture
// and no sound was asked for. The models are run through the `claude` command line, one shape a call, with no tools,
// no memory and one line of system prompt, at low effort, with as much working as they want, and the tokens they wrote are
// counted. A, B and C are Claude models, smallest first. (Nothing is asked "straight off", as the reasoning test did: in a
// tryout model B thought before a computed shape every time, whatever it was told and however thinking was turned off.)
//
// WHAT IS ASKED FOR
//   24 described shapes, made from a seed, whose words fix the outline: a circle, a turned ellipse, a flower, a capsule, a
//      rounded rectangle and a wavy ring given by its formula (smooth); a star, a regular polygon, a plus sign, half a
//      disc, a slice of a disc and an arrow (with corners). Two of each. Right when nowhere more than 2% of the shape's
//      size from the outline described, measured both ways.
//   24 things with no formula, by name: a fish, a key, a guitar. Each is drawn as a black silhouette, fitted to one
//      box, and model C, which is not told how it was written, says which of the 24 it is. It is also shown the TVF and
//      the SVG drawings of a thing side by side, both ways round, and says which is the better drawing.
//
// FORMS. The model chooses how many points, and is told in two or three sentences how the form is read.
//   rows    a TVF file: the header, then the band and the x of every leaf, then the band and the y of every leaf. Read by
//           the editor's own reader (tvf-reader.js), so a file it refuses is a miss.
//   pairs   the same leaves with each x beside its y, no header
//   svg     an SVG path, any commands, read by the browser
//   list    a plain list of points joined by straight lines
//
// WHAT WAS EXPECTED (seed 1). Written and committed before the run. Seen by then: a tryout on four described shapes of
// another seed and four other things (anchor, snail, whale, teapot), where models B and C got everything right in every
// form, A lost two of its four described shapes as TVF and none otherwise, and every thing was known, out of four names.
//   W1  Described shapes, models B and C: 90% or more right as TVF, and as SVG at least as often.
//   W2  Described shapes, model A: TVF 15 points or more behind SVG, the leaves in pairs within 10 points of it; and half or
//       more of A's TVF misses are files whose header and two rows do not agree on how many points there are.
//   W3  Files the reader refuses: 5 to 25% of A's, at most 3% of B's and of C's.
//   W4  Things: known 90% of the time or more in every form by B and by C, TVF within 8 points of SVG; 60% or more by A.
//   W5  Side by side, the TVF drawing is the better one less than 40% of the time for B and for C.
//   W6  Tokens: TVF takes at least twice SVG's on shapes with corners by every model, and 1.3 times or more on things; pairs
//       takes fewer than the TVF file everywhere.
//   "A model can write a shape as TVF from nothing" is held if B and C each get 90% of the described shapes right and 90%
//   of the things known. "As well as SVG" is held only if, for B and for C, TVF less SVG has zero inside its interval on
//   both, and side by side has 50% inside its own.
//
// WHAT HAPPENED. W1 held (B 92%, C 100%; SVG 100% by both). W2 held: A was 25 points behind SVG as TVF and 4 ahead of it in
// pairs, and all eight of A's TVF misses are files that disagree with themselves about how many points there are. W3 held
// for A (15%) and C (none) and failed for B: 15% refused, not 3%. W4 failed for the same reason: B's things as TVF, 79%,
// five refused and all the rest known; C 100%, A 88%. W5 held (6% and 10%). W6 held.
//   "A model can write a shape as TVF from nothing" is therefore not held as put: C met it and B did not. B's leaves in
//   pairs met it (92% and 100%). "As well as SVG" is not held, by side by side for both, and for B by the things too.
//   Not looked for beforehand: the reader opens a file whose rows are longer than its header says and drops the extra
//   values without a word, which tore 12 drawings (B's sailboat, umbrella and crown show it).
// The last lines of the printout, which list the miscounted files, were added after the run, from the same answers.
//
// THE SAME ANSWERS, READ AGAIN (the same day, Tom: "yes, merge 184 and fix the reader"). The reader now goes by the rows
// where they agree and refuses the file where they do not (papers/tvf.md §2.1), so this script, run again, gives the
// second printout. Of the 26 miscounted files it opens 8, whole, and refuses 18; before, it opened 12, torn, and refused
// 14. The predictions are judged on the first printout.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, names = k => arg(k, '').split(',').filter(Boolean);
const TRY = process.argv.includes('--tryout'), SEED = +arg('seed', TRY ? 99 : 1), CACHE = arg('cache', join(tmpdir(), 'tvf-writing')), OUT = arg('out', null), SHEET = arg('sheet', null), AT_ONCE = +arg('jobs', 12);
const MODELS = names('models'), JUDGE = arg('judge', ''), letter = m => 'ABC'[MODELS.indexOf(m)];
const ARMS = ['rows', 'pairs', 'svg', 'list'], NAME = { rows: 'TVF file', pairs: 'leaves, each x beside its y', svg: 'SVG path', list: 'plain list of points' };

const load = f => { const box = { module: { exports: {} }, Float64Array, Math, console }; vm.runInNewContext(readFileSync(join(ROOT, f), 'utf8'), box); return box.module.exports; };
const { tvf } = load('tvf-core.js'), { parseTvfText } = load('tvf-reader.js');

// ── geometry ────────────────────────────────────────────────────────────────────────────────────────────────────────
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function dense(P) {                                      // a closed polyline as 1440 points, evenly along it
    const n = P.length, cum = [0]; let i = 0; if (n < 3 || P.flat().some(v => !Number.isFinite(v))) return null;
    for (let k = 0; k < n; k++) cum.push(cum[k] + Math.hypot(P[(k + 1) % n][0] - P[k][0], P[(k + 1) % n][1] - P[k][1]));
    return Array.from({ length: 1440 }, (_, k) => { const d = k / 1440 * cum[n]; while (i < n - 1 && cum[i + 1] < d) i++; const p = P[i], q = P[(i + 1) % n], t = (d - cum[i]) / ((cum[i + 1] - cum[i]) || 1); return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]; });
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
const apart = (A, B) => Math.max(...A.filter((_, i) => i % 3 === 0).map(a => off(a, B)), ...B.filter((_, i) => i % 3 === 0).map(b => off(b, A)));
const ring = (X, Y) => { const x = tvf.reconstruct(Array.from(X), 1440), y = tvf.reconstruct(Array.from(Y), 1440); return Array.from(x, (v, i) => [v, y[i]]); };

// ── what is asked for ───────────────────────────────────────────────────────────────────────────────────────────────
// t runs clockwise from straight up, on a page whose y grows downward
const T = 2 * Math.PI, polar = (c, f, n = 1440, a = 0, b = T) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n, d = f(t); return [c[0] + d * Math.sin(t), c[1] - d * Math.cos(t)]; });
const box = (c, w, h, q = 0) => q ? [[1, -1, 0], [1, 1, 1], [-1, 1, 2], [-1, -1, 3]].flatMap(([sx, sy, k]) => polar([c[0] + sx * (w / 2 - q), c[1] + sy * (h / 2 - q)], () => q, 90, k * T / 4, (k + 1) * T / 4)) : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [c[0] + x * w / 2, c[1] + y * h / 2]);
const WORDS = ['three', 'four', 'five', 'six', 'seven', 'eight'], num = k => WORDS[k - 3];
const KINDS = {
    circle: g => { const R = g(250, 420), c = g.c(R, R); return [`a circle of radius ${R}, its centre at ${c}`, polar(c.at, () => R)]; },
    ellipse: g => { const L = g(500, 800), H = g(200, 400), A = g(15, 75), c = g.c(L / 2, L / 2), t = A * Math.PI / 180; return [`an ellipse ${L} long and ${H} across, its centre at ${c}, its long axis turned ${A} degrees clockwise from level`, Array.from({ length: 1440 }, (_, i) => { const u = i * T / 1440, x = L / 2 * Math.cos(u), y = H / 2 * Math.sin(u); return [c.at[0] + x * Math.cos(t) - y * Math.sin(t), c.at[1] + x * Math.sin(t) + y * Math.cos(t)]; })]; },
    flower: g => { const k = g(3, 7), R = g(300, 420), q = Math.round(R * (.55 + .2 * g.r())), c = g.c(R, R); return [`a flower with ${num(k)} round petals about the centre ${c}: its distance from there swings smoothly, as a cosine, from ${R} at the tip of each petal to ${q} midway between two petals, and one petal points straight up`, polar(c.at, t => (R + q) / 2 + (R - q) / 2 * Math.cos(k * t))]; },
    capsule: g => { const L = g(500, 850), H = g(180, 340), c = g.c(L / 2, H / 2); return [`a capsule lying level: a bar with half-round ends, ${L} long from end to end and ${H} high, its centre at ${c}`, box(c.at, L, H, H / 2 - 1e-6)]; },
    rounded: g => { const W = g(450, 850), H = g(350, 700), q = g(60, 150), c = g.c(W / 2, H / 2); return [`a rectangle ${W} wide and ${H} high, its centre at ${c}, its four corners rounded as quarter circles of radius ${q}`, box(c.at, W, H, q)]; },
    wavy: g => { const R = g(270, 340), a = g(30, 60), b = g(30, 60), c = g.c(R + a + b, R + a + b); return [`the closed curve whose distance from ${c} is ${R} + ${a} cos(2t) + ${b} cos(3t), t being the angle clockwise from straight up`, polar(c.at, t => R + a * Math.cos(2 * t) + b * Math.cos(3 * t))]; },
    star: g => { const k = g(4, 8), R = g(300, 430), q = Math.round(R * (.4 + .2 * g.r())), c = g.c(R, R); return [`a star with ${num(k)} points and straight sides, its centre at ${c}: the tips are ${R} from the centre and the inner corners, midway between them, ${q}, and one tip points straight up`, polar(c.at, t => Math.round(t * k / Math.PI) % 2 ? q : R, 2 * k).slice(0, -1)]; },
    polygon: g => { const k = g(3, 8), R = g(300, 430), c = g.c(R, R); return [`a regular polygon with ${num(k)} straight sides, its centre at ${c}, every corner ${R} from the centre and one corner straight up`, polar(c.at, () => R, k).slice(0, -1)]; },
    plus: g => { const W = g(500, 850), h = g(120, 260) / 2, c = g.c(W / 2, W / 2), [x, y] = c.at, w = W / 2; return [`a plus sign with straight sides, ${W} wide and ${W} high, its bars ${2 * h} thick, its centre at ${c}`, [[-h, -w], [h, -w], [h, -h], [w, -h], [w, h], [h, h], [h, w], [-h, w], [-h, h], [-w, h], [-w, -h], [-h, -h]].map(([a, b]) => [x + a, y + b])]; },
    half: g => { const R = g(280, 430), c = g.c(R, R); return [`the lower half of a disc of radius ${R}: its straight side is level and on top, with its middle at ${c}, and its round side hangs below`, polar(c.at, () => R, 720, T / 4, 3 * T / 4)]; },
    slice: g => { const R = g(350, 480), A = g(50, 140), c = g.c(R, R); return [`a slice of a disc of radius ${R}, like a slice of pie: its point is the disc's centre, ${c}, one straight side runs straight up from there and the slice spans ${A} degrees clockwise from it`, [c.at, ...polar(c.at, () => R, 720, 0, A * Math.PI / 180)]]; },
    arrow: g => { const L = g(600, 900), H = g(300, 500), h = g(100, 200), D = g(180, 300), c = g.c(L / 2, H / 2), x = c.at[0] - L / 2, y = c.at[1]; return [`an arrow pointing right with straight sides, ${L} long from tail to tip, its shaft ${h} high, its head a triangle ${H} high and ${D} long, the middle of its length and height at ${c}`, [[x, y - h / 2], [x + L - D, y - h / 2], [x + L - D, y - H / 2], [x + L, y], [x + L - D, y + H / 2], [x + L - D, y + h / 2], [x, y + h / 2]]]; }
};
const r = rng(SEED), g = Object.assign((a, b) => Math.round((a + (b - a) * r()) / (b > 20 ? 2 : 1)) * (b > 20 ? 2 : 1), { r, c: (w, h) => { const at = [w, h].map(v => Math.round(v + 10 + r() * (980 - 2 * v))); return { at, toString: () => `(${at.join(', ')})` }; } });
const SMOOTH = ['circle', 'ellipse', 'flower', 'capsule', 'rounded', 'wavy'];
const asked = [];
for (let n = 0; n < (TRY ? 1 : 2); n++) for (const kind of TRY ? ['flower', 'capsule', 'star', 'half'] : Object.keys(KINDS)) { const [say, Q] = KINDS[kind](g), P = dense(Q), w = [0, 1].map(d => Math.max(...P.map(p => p[d])) - Math.min(...P.map(p => p[d]))); asked.push({ kind, say, P, S: Math.max(...w), set: SMOOTH.includes(kind) ? 'smooth' : 'with corners' }); }
const THINGS = TRY ? ['anchor', 'snail', 'whale', 'teapot'] : ['apple', 'bird', 'boot', 'bottle', 'butterfly', 'car', 'cat', 'crown', 'duck', 'elephant', 'fish', 'guitar', 'hammer', 'hand', 'heart', 'house', 'key', 'mushroom', 'pine tree', 'rabbit', 'sailboat', 'T-shirt', 'umbrella', 'wine glass'];
for (const t of THINGS) asked.push({ kind: t, set: 'things', say: `${/^[aeiou]/i.test(t) ? 'an' : 'a'} ${t}, large on the page and drawn so that anyone would know it from its filled outline alone` });

// ── the forms ───────────────────────────────────────────────────────────────────────────────────────────────────────
const LEAVES = 'points of the outline, in order round it. The outline is the smooth closed curve that passes through all of them, the last joined to the first. You choose how many. Keep them about evenly spaced along the outline, or the curve swings between them; it rounds every corner to about the distance between points, so a shape with corners needs more of them.';
const FORM = {
    rows: `Write it as a TVF file. The file holds N ${LEAVES} It is three lines:\nTVF N 1 2\nthe number 9, then the x of all N points in order, separated by spaces\nthe number 9, then the y of the same N points in the same order\nN in the first line is the number of points, written as a number, and each row must have exactly that many after its 9.`,
    pairs: `Write it as ${LEAVES} Each point is written x,y and the points are separated by spaces, all on one line.`,
    svg: 'Write it as an SVG path: the text of the d attribute alone, one closed path, with any commands you like.',
    list: 'Write it as points of the outline, in order round it, joined by straight lines, the last to the first. You choose how many: a corner needs one, a curve needs them close together. Each point is written x,y and the points are separated by spaces, all on one line.' };
const prompt = (s, arm) => `Write the outline of this shape as text: ${s.say}.\n\nThe page is 1000 wide and 1000 high. (0, 0) is its top left corner, x grows to the right and y grows downward. The outline is one closed line.\n\n${FORM[arm]}\n\nWhole numbers will do. End with the text of the shape in one code block, and nothing after it.`;

const browser = await chromium.launch({ handleSIGTERM: false, handleSIGINT: false }), page = await browser.newPage();
await page.setContent('<svg xmlns="http://www.w3.org/2000/svg"><path id="p"/></svg><canvas id="c"></canvas>');
const trace = d => page.evaluate(d => { const p = document.getElementById('p'); p.setAttribute('d', d); const L = p.getTotalLength(); return L > 0 ? Array.from({ length: 1440 }, (_, i) => { const q = p.getPointAtLength(L * i / 1440); return [q.x, q.y]; }) : null; }, d);
async function read(arm, text) {                         // {P: the outline, d: as a path, n: points or commands, refused, salvage}
    const blocks = [...(text || '').matchAll(/```[\w-]*\n?([\s\S]*?)```/g)], t = (blocks.length ? blocks.pop()[1] : text || '').trim(), out = { P: null, d: '', n: 0 }, path = P => 'M' + P.map(p => p.map(v => v.toFixed(2)).join(' ')).join('L') + 'Z';
    if (arm === 'rows') {
        const from = t.search(/^TVF /m), body = from < 0 ? t : t.slice(from);
        try { const s = parseTvfText(body).subpaths[0]; out.n = s.leafX.length; out.P = ring(s.leafX, s.leafY); } catch (e) { out.refused = e.message; }
        const L = body.split('\n').slice(1).map(l => (l.match(/-?\d+(\.\d+)?/g) || []).map(Number)).filter(l => l.length > 4).map(l => l.slice(1)); out.rows = [+(body.match(/^TVF (\d+)/) || [])[1], ...L.slice(0, 2).map(l => l.length)];
        if (L.length > 1) { const n = Math.min(L[0].length, L[1].length); out.salvage = ring(L[0].slice(0, n), L[1].slice(0, n)); }
    } else if (arm === 'svg') {
        const d = ((t.match(/\bd\s*=\s*"([^"]+)"/) || [])[1] || t.slice(Math.max(0, t.search(/[Mm]\s*-?[\d.]/)))).trim(); out.P = await trace(d); out.d = d; out.n = (d.match(/[a-z]/gi) || []).length; if (!out.P) out.refused = 'not a path'; return out;
    } else {
        const n = (t.split('\n').filter(l => /\d+\s*,\s*-?\d/.test(l)).join(' ').match(/-?\d+(\.\d+)?/g) || []).map(Number), Q = []; for (let i = 0; i + 1 < n.length; i += 2) Q.push([n[i], n[i + 1]]);
        out.n = Q.length; if (Q.length > 2) out.P = arm === 'pairs' ? ring(Q.map(p => p[0]), Q.map(p => p[1])) : dense(Q); else out.refused = 'no points';
    }
    if (out.P) out.d = path(out.P);
    return out;
}
/** Silhouettes in one row of a picture, each fitted to a box of its own. */
const picture = (ds, size = 320) => page.evaluate(([ds, size]) => {
    const c = document.getElementById('c'), x = c.getContext('2d'), gap = 40, m = 16; c.width = ds.length * size + (ds.length - 1) * gap; c.height = size; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    ds.forEach((d, i) => { const p = document.getElementById('p'); p.setAttribute('d', d); const b = p.getBBox(), z = (size - 2 * m) / Math.max(b.width, b.height, 1e-6), x0 = i * (size + gap);
        x.setTransform(1, 0, 0, 1, 0, 0); if (i) { x.fillStyle = '#bbb'; x.fillRect(x0 - gap / 2, 0, 2, size); } x.setTransform(z, 0, 0, z, x0 + size / 2 - z * (b.x + b.width / 2), size / 2 - z * (b.y + b.height / 2)); x.fillStyle = '#000'; x.fill(new Path2D(d)); });
    return c.toDataURL('image/png').split(',')[1];
}, [ds, size]);

// ── asking ──────────────────────────────────────────────────────────────────────────────────────────────────────────
mkdirSync(CACHE, { recursive: true });
const SYSTEM = { write: 'You write shapes as text.', judge: 'You look at pictures and answer in as few words as you can.' };
function once(model, role, text, png) {
    const key = join(CACHE, createHash('sha256').update([model, role, text, png || ''].join('\0')).digest('hex').slice(0, 24) + '.json');
    if (existsSync(key)) return Promise.resolve(JSON.parse(readFileSync(key, 'utf8')));
    return new Promise(done => {
        const p = spawn('claude', ['-p', '--model', model, '--effort', 'low', '--tools', '', '--setting-sources', '', '--no-session-persistence', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--system-prompt', SYSTEM[role]], { cwd: CACHE, timeout: 300000 });
        let o = ''; p.stdout.on('data', d => o += d); p.stdin.on('error', () => {}); p.stdin.end(JSON.stringify({ type: 'user', message: { role: 'user', content: [...(png ? [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: png } }] : []), { type: 'text', text }] } }) + '\n');
        p.on('close', () => { let a = { text: null, error: o.slice(-200) || 'no output' }; for (const l of o.split('\n')) try { const j = JSON.parse(l); if (j.type === 'result') a = j.is_error ? { text: null, error: String(j.result).slice(0, 200) } : { text: j.result, out: j.usage.output_tokens, thought: (j.usage.output_tokens_details || {}).thinking_tokens || 0, in: j.usage.input_tokens + j.usage.cache_creation_input_tokens + j.usage.cache_read_input_tokens, cost: j.total_cost_usd }; } catch { } if (a.text != null) writeFileSync(key, JSON.stringify(a)); done(a); });
    });
}
const spent = { calls: 0, out: 0, in: 0, cost: 0, errors: new Set() };
async function call(model, role, text, png) { let a; for (let n = 0; n < 3 && (!a || a.text == null); n++) { a = await once(model, role, text, png); spent.calls++; for (const k of ['out', 'in', 'cost']) spent[k] += a[k] || 0; if (a.error) spent.errors.add(a.error); } return a; }
const shuffle = rng(3), all = async (jobs, f) => { jobs = jobs.map(j => [shuffle(), j]).sort((a, b) => a[0] - b[0]).map(j => j[1]); let next = 0; await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (next < jobs.length) await f(jobs[next++]); })); };

const T0 = Date.now(), got = [];
await all(MODELS.flatMap((m, w) => asked.flatMap((s, i) => ARMS.map(arm => ({ m, w, i, arm, s })))), async j => { const a = await call(j.m, 'write', prompt(j.s, j.arm)); got.push(Object.assign(j, a)); });
for (const j of got) { Object.assign(j, await read(j.arm, j.text)); if (j.s.P) { j.miss = j.P ? apart(j.s.P, j.P) / j.s.S : Infinity; j.right = +(j.miss <= .02); if (j.salvage) j.saved = +(apart(j.s.P, j.salvage) / j.s.S <= .02); } }
const find = (w, i, arm) => got.find(x => x.w === w && x.i === i && x.arm === arm), things = asked.map((s, i) => i).filter(i => asked[i].set === 'things'), OF = [...THINGS].sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : 1).join(', ');
const looks = [], versus = [];
for (const w of MODELS.keys()) for (const i of things) {
    for (const arm of ARMS) { const j = find(w, i, arm); if (j.P) looks.push({ j, png: await picture([j.d]) }); else j.right = 0; }
    const a = find(w, i, 'rows'), b = find(w, i, 'svg'); a.better = a.P && b.P ? 0 : a.P ? 1 : b.P ? 0 : .5; if (a.P && b.P) for (const flip of [0, 1]) versus.push({ a, flip, png: await picture(flip ? [b.d, a.d] : [a.d, b.d]) });
}
await all([...looks, ...versus], async q => {
    if (q.j) { const a = await call(JUDGE, 'judge', `This is the filled outline of one of these: ${OF}. Which one? Answer with its name alone.`, q.png); q.j.seen = (a.text || '').trim().toLowerCase().replace(/[.*]/g, ''); q.j.right = +(q.j.seen === q.j.s.kind.toLowerCase()); }
    else { const a = await call(JUDGE, 'judge', `Two drawings of ${/^[aeiou]/i.test(q.a.s.kind) ? 'an' : 'a'} ${q.a.s.kind}, as filled outlines, one on the left and one on the right. Which is the better drawing of it? Answer with one word, left or right.`, q.png); const said = (a.text || '').toLowerCase(); q.a.better += /left/.test(said) === /right/.test(said) ? .25 : (/left/.test(said) ? !q.flip : !!q.flip) ? .5 : 0; }
});

// ── what came out ───────────────────────────────────────────────────────────────────────────────────────────────────
const lines = [], say = t => { console.log(t); lines.push(t); }, mean = a => a.reduce((x, y) => x + y, 0) / a.length, mid = a => { const s = [...a].sort((x, y) => x - y), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
const boot = rng(7), spread = (d, f = mean) => { const B = Array.from({ length: 4000 }, () => f(d.map(() => d[Math.floor(boot() * d.length)]))).sort((x, y) => x - y); return [f(d), B[100], B[3899]].map(v => (100 * v).toFixed(0)); };   // resampling shapes
const SETS = { smooth: ['smooth'], 'with corners': ['with corners'], 'all described': ['smooth', 'with corners'], things: ['things'] }, pct = v => (100 * v).toFixed(0) + '%';
say(`tools/measure-writing.mjs: ${asked.length - THINGS.length} described shapes from seed ${SEED} and ${THINGS.length} things. Models A, B and C, smallest first; the judge is ${letter(JUDGE)}. Calls that gave no answer at all: ${got.filter(x => x.text == null).length} of ${got.length}.`);
MODELS.forEach((m, w) => {
    say(`\nMODEL ${letter(m)} (thinking in ${got.filter(x => x.w === w && x.thought).length} of ${got.filter(x => x.w === w).length} calls)`);
    for (const [name, sets] of Object.entries(SETS)) {
        const ix = asked.map((s, i) => i).filter(i => sets.includes(asked[i].set)); say(`  ${name} (${ix.length})`.padEnd(34) + (name === 'things' ? 'known   not opened  points  tokens' : 'right   not opened  points  tokens   farthest out, median'));
        for (const arm of ARMS) { const X = ix.map(i => find(w, i, arm)); say('    ' + NAME[arm].padEnd(28) + pct(mean(X.map(x => x.right))).padStart(7) + String(X.filter(x => !x.P).length).padStart(13) + String(Math.round(mid(X.map(x => x.n)))).padStart(8) + String(Math.round(mid(X.map(x => x.out || 0)))).padStart(8) + (name === 'things' ? '' : (100 * mid(X.map(x => Math.min(x.miss, 9.99)))).toFixed(1).padStart(10) + '%')); }
        for (const [a, b] of [['rows', 'svg'], ['pairs', 'svg'], ['pairs', 'rows'], ['rows', 'list']]) { const [v, lo, hi] = spread(ix.map(i => find(w, i, a).right - find(w, i, b).right)); say(`      ${a} less ${b}: ${v} points (95%: ${lo} to ${hi})`); }
        for (const a of ['rows', 'pairs']) { const [v, lo, hi] = spread(ix.map(i => find(w, i, a).out / find(w, i, 'svg').out), mid); say(`      tokens, ${a} over svg: ${v / 100} times (95%: ${lo / 100} to ${hi / 100})`); }
        if (name === 'things') { const [v, lo, hi] = spread(ix.map(i => find(w, i, 'rows').better)); say(`      side by side, the TVF drawing was the better one ${v}% of the time (95%: ${lo} to ${hi})`); }
    }
    const R = got.filter(x => x.w === w && x.arm === 'rows'), D = R.filter(x => x.s.P);
    say(`  TVF files refused by the reader: ${R.filter(x => !x.P).length} of ${R.length}; header and both rows agree on N in ${R.filter(x => x.rows && x.rows.length === 3 && new Set(x.rows).size === 1).length}. Described shapes right as read ${D.filter(x => x.right).length}, and ${D.filter(x => x.saved).length} if a row too long is cut to the shorter one, of ${D.length}`);
});
say(`\nEach described shape: farthest out as a share of its size, ${ARMS.join(', ')}; models ${MODELS.map(letter).join(' | ')}`);
asked.forEach((s, i) => { if (s.P) say(`  ${String(i + 1).padStart(2)} ${s.kind.padEnd(9)}` + MODELS.map((_, w) => ARMS.map(a => { const x = find(w, i, a); return (x.P ? (100 * Math.min(x.miss, 9.99)).toFixed(1) : '-').padStart(6); }).join('')).join('  |')); });
say(`\nEach thing: what the judge took it for ("yes" when right), ${ARMS.join(', ')}; and how often of two the TVF drawing was better than the SVG`);
for (const i of things) say(`  ${asked[i].kind.padEnd(11)}` + MODELS.map((_, w) => ARMS.map(a => { const x = find(w, i, a); return (!x.P ? '-' : x.right ? 'yes' : x.seen || '?').slice(0, 10).padEnd(11); }).join('') + (2 * find(w, i, 'rows').better).toFixed(0)).join(' | '));
say('\nTVF files whose rows are not as long as the header says: header, x row, y row');
MODELS.forEach((m, w) => { const X = got.filter(x => x.w === w && x.arm === 'rows' && !(x.rows.length === 3 && new Set(x.rows).size === 1)).sort((a, b) => a.i - b.i), on = things.map(i => find(w, i, 'rows')).filter(x => x.P); say(`  ${letter(m)}: ` + (X.map(x => `${x.s.kind} ${x.rows.join(' ')} ${x.refused ? 'refused' : x.n < Math.min(x.rows[1], x.rows[2]) ? 'opened, the extra values dropped' : 'opened whole'}`).join('; ') || 'none') + `. Side by side over the ${on.length} things that opened: ${pct(mean(on.map(x => x.better)))}`); });
if (OUT) appendFileSync(OUT, lines.join('\n') + '\n\n');
if (SHEET) { mkdirSync(SHEET, { recursive: true }); writeFileSync(join(SHEET, 'drawn.json'), JSON.stringify(got.map(({ m, i, arm, d, text, right, seen, miss, s }) => ({ model: letter(m), i, kind: s.kind, set: s.set, say: s.say, arm, d, text, right, seen, miss, truth: s.P && s.P.filter((_, k) => k % 4 === 0) })))); }
await browser.close();
console.error(`${((Date.now() - T0) / 1000).toFixed(0)} s; ${spent.calls} calls; ${spent.out} tokens written, ${spent.in} read; ${spent.cost.toFixed(2)} dollars at list price; errors: ${[...spent.errors].slice(0, 3)}`);
