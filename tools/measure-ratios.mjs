// Ask a language model what happens next on a pool table, the same table written in four forms, and mark it by the engine.
//
//   node tools/measure-ratios.mjs --models A,B,C --glance B,C --worked A,B [--tables 40] [--seed 1] [--cache DIR] [--out tools/measure-ratios.txt]
//
// RATIOS AGAINST ANGLES (28 Dec 2026, Tom: "Im excited to see if this makes it easier for ai and humans to conceptualize
// complicated systems.", then "yes, start the AI test"). pool-engine.js and TVF hold everything as ratios. This asks
// whether a model that reads a situation as text does better by ratios. It asks nothing about people, nor about TVF.
// The models are run as in tools/measure-reasoning.mjs: one table a call, no tools, no memory, one line of system prompt.
//   at a glance    no working and no thinking (asked again, up to 12 times, until an answer comes with none). Every table.
//   with working   as much as the model wants at low effort, and the tokens it wrote are counted. The first 20 tables.
// A, B and C are Claude models, smallest first.
//
// FORMS. The same facts and the same rules, in the same sentences. Two things are changed, each by itself:
//   sizes       "units": millimetres, mm/s, rad/s, g = 9810 mm/s². "ratios": lengths in radii of the ball, speeds in √(g × radius),
//               so that g is 1, and the spin as a share of what the ball would have if it rolled at that speed
//   direction   "angle": degrees from the x axis. "pair": two numbers, how far along x for how far along y
// Nothing worked out is given in any form. The spin as a share is a fact the units form leaves to be worked out (radius × spin over
// speed): that is what a ratio is, and it is counted as the ratios' doing.
//
// QUESTIONS, five a call, each a choice, so that no form's own numbers are asked for: which of four balls is hit first; whether the
// cue ball is slipping or rolling on arrival; which of four marks the struck ball's path passes nearest; whether, after a full hit on
// another ball, the cue ball goes on or comes back; whether, with nothing in the way, it would reach a line. Guessing gets 40%.
// THE RIGHT ANSWERS are pool-engine.js's (the balls' grip on each other off, as the rules given say). A table is used only when the
// engine says the same from the rounded numbers of all four forms, and none of its answers is a close thing.
//
// WHAT IS EXPECTED OF RUN 1 (seed 1). Written and committed before the run. Seen by then: a tryout on two tables of another seed, to see
// that the questions are understood and answered in the form asked.
// (They were. In it the pair took a little more working than the angle, against P5. What is expected was left as first written.)
//   P1  At a glance, all five questions: ratios with a pair ahead of units with an angle by 5 points or more, by both models.
//   P2  At a glance, the first ball and the mark: a pair ahead of an angle by 5 points or more, by both models.
//   P3  At a glance, the other three: ratios of size ahead of units by 5 points or more, by both models.
//   P4  With working: 85% right or more in every form by model B, no two forms more than 7 points apart.
//   P5  With working: ratios with a pair need at most 0.85 of the tokens units with an angle do, by both models.
//   "Easier for a model" is held only if ratios with a pair are ahead of units with an angle by both models, with zero outside the 95%
//   interval, at a glance; or, with working, take fewer tokens by both models, with 1 outside it, and are not behind in right answers.
//
// WHAT HAPPENED IN RUN 1. "Easier for a model" was not held, by either measure. P1 failed: ratios with a pair were ahead of units with an
// angle by 0.5 points with B (95%: -10.0 to 10.5) and 3.5 with C (-3.0 to 9.5). P2 failed: a pair was ahead of an angle by 0.6 with each.
// P3 failed: ratios of size were ahead of units by 0.0 with B and 3.8 with C. P4 held: B was right every time in every form, and
// A 97 to 99%. P5 failed: ratios with a pair took 0.97 of the tokens with A (0.82 to 1.05) and 1.09 with B (1.07 to 1.12), so more.
//   The glance was not clean for B: 44 of its 160 answers came with thinking even at the twelfth asking, and all of those were right in every
// form. Its lead for ratios of size on the first ball and the mark (13.1, 1.9 to 23.8) leans on them: over the 13 tables with no
// thinking in any form it was behind by 3.8 on all five questions (-14.6 to 6.2). C thought in 3 of 160. Over its 37 clean tables ratios of size were ahead by 4.9
// (0.3 to 9.5), looked at only after the run and one of many comparisons: something to ask again, not a finding.
//   What made the difference was working. At a glance B and C were 57 to 69% right, where guessing gets 40; with working the smaller
// models A and B were 97 to 100%, in any form. Rejected answers and all, the run took about three times the calls planned.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const names = k => arg(k, '').split(',').filter(Boolean), GLANCE = names('glance'), WORKED = names('worked'), NT = +arg('tables', 40), NW = Math.min(20, NT), SEED = +arg('seed', 1);
const CACHE = arg('cache', join(tmpdir(), 'tvf-ratios')), OUT = arg('out', null), AT_ONCE = +arg('jobs', 12), EFFORT = arg('effort', 'low');
const SIZES = ['units', 'ratios'], WAYS = ['angle', 'pair'], ARMS = SIZES.flatMap(s => WAYS.map(w => s + ' ' + w));
const LET = ['A', 'B', 'C', 'D'], MARKS = ['P', 'Q', 'R', 'S'], ASKED = ['first', 'arrival', 'mark', 'after', 'reach'];

// ── the engine, at radius 1 and gravity 1 ───────────────────────────────────────────────────────────────────────────
const E = new Function(readFileSync(join(ROOT, 'pool-engine.js'), 'utf8') + `
    setTop(1, 1); setTable({ pockets: 'none', out: 5000 }); muB = 0;
    const roll = (B, dir, v, s) => { const l = Math.hypot(...dir), u = [dir[0] / l, dir[1] / l]; return simulate(B, u, v, [s * v * u[1], 0, -s * v * u[0]], 0); };
    const slipAt = (dir, v, s, far) => { const l = Math.hypot(...dir), u = [dir[0] / l, dir[1] / l], b = ballOf(0, 0, 0); b.vx = v * u[0]; b.vz = v * u[1]; b.wx = s * v * u[1]; b.wz = -s * v * u[0];
        while (Math.hypot(b.x, b.z) < far && (b.vx || b.vz)) own([b], FRAME / SUB); return Math.hypot(...slipOf(b)) / v; };
    return { roll, slipAt, ballOf, RATIO };`)();
const MUS = E.RATIO.slide, MUR = E.RATIO.roll, R_MM = 28.575, G_MM = 9810, V_MM = Math.sqrt(R_MM * G_MM);

// ── a table, in radii ───────────────────────────────────────────────────────────────────────────────────────────────
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffled = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const apartBy = (r, x) => x * (r() < 0.5 ? 0.45 + 0.3 * r() : 1.35 + 0.65 * r());       // well short of x, or well past it
function make(r, back0) {                                // back0: the cue ball given enough backward spin to come back in question 4
    const th = r() * 2 * Math.PI, u = [Math.cos(th), Math.sin(th)], n = [-u[1], u[0]], from = [20 + 40 * r(), 20 + 40 * r()], at = (a, b) => [from[0] + a * u[0] + b * n[0], from[1] + a * u[1] + b * n[1]];
    const v = 2.6 + 3 * r(), s = [-0.9 + 0.5 * r(), 0, 0.1 + 0.6 * r()][back0 ? 0 : Math.floor(r() * 3)], slid = 2 * (1 - s) / (7 * MUS) * v * v * (1 - (1 - s) / 7);   // how far it slips
    const side = () => r() < 0.5 ? -1 : 1, d = Math.max(9, Math.min(60, apartBy(r, slid))), off = side() * (0.2 + 1.45 * r());
    const balls = [at(d, off), at(d * (0.35 + 0.4 * r()), side() * (2.5 + 1.8 * r())), at(d + 5 + 9 * r(), 1.5 * (2 * r() - 1)), at(d * (0.5 + 0.8 * r()), side() * (4.5 + 5 * r()))];
    const a = Math.sqrt(4 - off * off), go = th + Math.atan2(off, a), hit = balls[0];     // the struck ball goes along the line of centres
    const marks = [0, 1, 2, 3].map(k => { const w = go + (k ? [0, 0.42 + 0.3 * r(), -0.42 - 0.3 * r(), side() * (1 + 0.6 * r())][k] : 0.12 * (2 * r() - 1)), q = 16 + 14 * r(); return [hit[0] + q * Math.cos(w), hit[1] + q * Math.sin(w)]; });
    const back = s < 0 ? 2 * -s / (5 * MUS) * v * v * (1 + s / 5) : 0;                    // how far till a backward spin is gone
    const rolled = 5 * (1 + 0.4 * s) / 7 * v, reach = slid + rolled * rolled / (2 * MUR);
    const o1 = shuffled([0, 1, 2, 3], r), o2 = shuffled([0, 1, 2, 3], r);
    return { u, from, v, s, balls: o1.map(i => balls[i]), marks: o2.map(i => marks[i]), full: back0 ? back * (0.45 + 0.3 * r()) : s < 0 ? back * (1.35 + 0.65 * r()) : 6 + 20 * r(), line: apartBy(r, reach) };
}

// ── written ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// what is written, as numbers, and those numbers read back to radii: the engine is asked about these
function put(t, arm) {
    const [size, way] = arm.split(' '), un = size === 'units', len = x => un ? Math.round(x * R_MM) : Math.round(x * 10) / 10, P = p => p.map(len);
    const w = { from: P(t.from), v: un ? Math.round(t.v * V_MM / 10) * 10 : Math.round(t.v * 100) / 100, balls: t.balls.map(P), marks: t.marks.map(P), full: len(t.full), line: len(t.line) };
    w.s = un ? Math.round(t.s * t.v * V_MM / R_MM) : Math.round(t.s * 100) / 100;
    w.dir = way === 'angle' ? (Math.round((Math.atan2(t.u[1], t.u[0]) * 180 / Math.PI + 360) % 360 * 10) / 10) : t.u.map(x => Math.round(x / Math.max(...t.u.map(Math.abs)) * 1000) / 1000);
    const L = x => un ? x / R_MM : x, Q = p => p.map(L), v = un ? w.v / V_MM : w.v;
    w.back = { from: Q(w.from), v, s: un ? w.s * R_MM / w.v : w.s, balls: w.balls.map(Q), marks: w.marks.map(Q), full: L(w.full), line: L(w.line), u: way === 'angle' ? [Math.cos(w.dir * Math.PI / 180), Math.sin(w.dir * Math.PI / 180)] : w.dir };
    return w;
}
function truth(t) {                                      // the engine's answers, and whether none is a close thing
    const cue = () => E.ballOf(0, 0, 0), rel = p => [p[0] - t.from[0], p[1] - t.from[1]], l = Math.hypot(...t.u), u = t.u.map(x => x / l);
    const S = E.roll([cue(), ...t.balls.map((p, i) => E.ballOf(i + 1, ...rel(p)))], u, t.v, t.s), c = S.contacts[0];
    if (!c) return null;
    const k = Math.max(c.a, c.b) - 1, B = rel(t.balls[k]), T = E.roll([cue(), E.ballOf(1, ...B)], u, t.v, t.s);
    const f = T.final.find(b => b.n === 1), go = [f.x - B[0], f.z - B[1]], gl = Math.hypot(...go), near = t.marks.map(m => { const p = [rel(m)[0] - B[0], rel(m)[1] - B[1]], a = Math.max(0, Math.min(gl, (p[0] * go[0] + p[1] * go[1]) / gl)); return Math.hypot(p[0] - a * go[0] / gl, p[1] - a * go[1] / gl); }), order = [0, 1, 2, 3].sort((a, b) => near[a] - near[b]);
    const pass = t.balls.map((p, i) => [Math.abs(rel(p)[0] * u[1] - rel(p)[1] * u[0]), rel(p)[0] * u[0] + rel(p)[1] * u[1]]), far = Math.sqrt(c.x * c.x + c.z * c.z) - 1;
    const arrive = E.slipAt(u, t.v, t.s, far), F = E.roll([cue(), E.ballOf(1, u[0] * t.full, u[1] * t.full)], u, t.v, t.s), w = F.final.find(b => b.n === 0), on = w.x * u[0] + w.z * u[1] - (t.full - 2);
    const A = E.roll([cue()], u, t.v, t.s).final[0], run = Math.hypot(A.x, A.z);
    const clear = pass.every(([p, a], i) => i === k ? p < 1.8 : p > 2.3 || a > pass[k][1] + 3) && near[order[1]] > near[order[0]] + 3 && (arrive === 0 || arrive < 1e-9 || arrive > 0.12) && Math.abs(on) > 1 && Math.abs(run / t.line - 1) > 0.2 && gl > 40;
    return { clear, first: LET[k], arrival: arrive < 1e-9 ? 'rolling' : 'slipping', mark: MARKS[order[0]], after: on > 0 ? 'on' : 'back', reach: run > t.line ? 'yes' : 'no' };
}
const said = a => ASKED.map(q => a[q]).join(' ');
const list = (n, P) => P.map((p, i) => `${n[i]} (${p.join(', ')})`).join('; ');
function ask(w, arm, glance) {
    const [size, way] = arm.split(' '), un = size === 'units', mm = un ? ' mm' : ' radii';
    return `A cue ball is pushed across a large level cloth, seen from above, x to the right and y up the page. All the balls are alike.
${un ? `Lengths are in millimetres and times in seconds. A ball's radius is ${R_MM}, and g is ${G_MM} mm/s².` : 'Lengths are in radii of a ball, so a ball\'s radius is 1, and speeds are in units of the square root of (g times the radius), so g is 1.'}

The cue ball starts with its centre at (${w.from.join(', ')}).
Its direction: ${way === 'angle' ? `${w.dir} degrees, counterclockwise from the x axis.` : `(${w.dir.join(', ')}), that much along x for that much along y.`}
Its speed: ${w.v}${un ? ' mm/s' : ''}.
Its spin about the level axis across its path: ${w.s === 0 ? 'none' : un ? `${Math.abs(w.s)} rad/s, ${w.s < 0 ? 'backward' : 'forward'}. (A ball that rolls has a forward spin of its speed divided by its radius)` : `${Math.abs(w.s)}, ${w.s < 0 ? 'backward' : 'forward'}, as a share of its speed. (A ball that rolls has a forward spin of 1)`}.
Other balls, standing still, by their centres: ${list(LET, w.balls)}.
Marks on the cloth: ${list(MARKS, w.marks)}.

The rules. While the bottom of a ball slips on the cloth, friction of ${MUS.toFixed(3)} g slows its centre and turns its spin toward rolling (a ball is a solid sphere, so its spin's surface speed changes 2.5 times as fast as its centre's speed). Once it rolls it slows at ${MUR.toFixed(4)} g. Balls meet with no friction between them: a struck ball goes off along the line joining the two centres, taking the cue ball's speed along that line (96% of what they close at is given back), and spins do not change in the hit.

1. first: which ball does the cue ball hit first, A, B, C or D?
2. arrival: when it gets there, is it still "slipping" on the cloth, or already "rolling"?
3. mark: which mark does the path of the ball it hits pass nearest, P, Q, R or S? (Leave the other balls out of its way.)
4. after: suppose instead that the only other ball stood straight ahead, its centre ${w.full}${mm} from the start, and was hit full. Would the cue ball come to rest further "on" than where it hit, or "back" from there?
5. reach: suppose instead that there were no other balls. Would the cue ball's centre get as far as ${w.line}${mm} from the start before it stopped, "yes" or "no"?

${glance ? 'Answer at once, with no working: one line of JSON and nothing else, like' : 'End with one line of JSON and nothing after it, like'} {"first": "A", "arrival": "slipping", "mark": "P", "after": "on", "reach": "yes"}`;
}

// ── asking (as in tools/measure-reasoning.mjs) ──────────────────────────────────────────────────────────────────────
mkdirSync(CACHE, { recursive: true });
const SYSTEM = 'You answer questions about balls on a table given as text.', STRAIGHT = ' Do not think before you answer: your first words are the answer.';
function call(model, prompt, think, turn = 0) {
    const key = join(CACHE, createHash('sha256').update([model, think ? EFFORT : 'none' + turn, prompt].join('\0')).digest('hex').slice(0, 24) + '.json');
    if (existsSync(key)) return Promise.resolve(JSON.parse(readFileSync(key, 'utf8')));
    return new Promise(done => {
        const p = spawn('claude', ['-p', '--model', model, ...(think ? ['--effort', EFFORT] : []), '--tools', '', '--setting-sources', '', '--no-session-persistence', '--output-format', 'json', '--system-prompt', think ? SYSTEM : SYSTEM + STRAIGHT], { cwd: CACHE, timeout: 300000, env: think ? process.env : { ...process.env, MAX_THINKING_TOKENS: '0' } });
        let o = ''; p.stdout.on('data', d => o += d); p.stdin.end(prompt);
        p.on('close', () => { let r; try { const j = JSON.parse(o); r = { text: j.is_error ? null : j.result, out: j.usage.output_tokens, thought: (j.usage.output_tokens_details || {}).thinking_tokens || 0, in: j.usage.input_tokens + j.usage.cache_creation_input_tokens + j.usage.cache_read_input_tokens, cost: j.total_cost_usd, error: j.is_error ? String(j.result).slice(0, 200) : undefined }; } catch (e) { r = { text: null, error: o.slice(0, 200) || 'no output' }; } if (r.text != null) writeFileSync(key, JSON.stringify(r)); done(r); });
    });
}
function mark(t, text) {
    let a; try { a = JSON.parse((text || '').match(/\{[^{}]*\}/g).pop()); } catch (e) { return { said: false, ...Object.fromEntries(ASKED.map(q => [q, 0])) }; }
    return { said: true, ...Object.fromEntries(ASKED.map(q => [q, +(String(a[q]).trim().toLowerCase() === t[q].toLowerCase())])) };
}

// ── the run ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const r = rng(SEED), tables = []; let tried = 0;
while (tables.length < NT) {
    const t = make(r, tables.length % 5 > 2), w = Object.fromEntries(ARMS.map(a => [a, put(t, a)])), A = ARMS.map(a => truth(w[a].back)); tried++;
    if (A.every(a => a && a.clear && said(a) === said(A[0]))) tables.push({ w, t: A[0] });
}
if (process.argv.includes('--show')) {
    for (const { w, t } of tables) { // the engine against the textbook's formulas
        const { v, s, full, line } = w[ARMS[3]].back, slid = 2 * (1 - s) / (7 * MUS) * v * v * (1 - (1 - s) / 7), run = slid + (5 * (1 + 0.4 * s) / 7 * v) ** 2 / (2 * MUR), back = s < 0 && full - 2 < -2 * s / (5 * MUS) * v * v * (1 + s / 5);
        if ((run > line ? 'yes' : 'no') !== t.reach || (back ? 'back' : 'on') !== t.after) console.log('NOT AS THE FORMULAS', said(t));
    }
    console.log(tables.map(t => said(t.t)).join('\n')); console.log(ask(tables[0].w[ARMS[0]], ARMS[0], true), '\n\n════\n\n' + ask(tables[0].w[ARMS[3]], ARMS[3], true)); process.exit(0); }
const jobs = []; for (const arm of ARMS) tables.forEach((t, i) => {
    for (const m of GLANCE) jobs.push({ m, i, arm, q: 'glance', p: ask(t.w[arm], arm, true) });
    if (i < NW) for (const m of WORKED) jobs.push({ m, i, arm, q: 'worked', p: ask(t.w[arm], arm) });
});
const mixed = shuffled(jobs, rng(3)), T0 = Date.now(), got = []; let next = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (next < mixed.length) { const j = mixed[next++]; let a; for (let n = 0; n < (j.q === 'worked' ? 3 : 12) && (!a || a.text == null || (j.q === 'glance' && a.thought)); n++) a = await call(j.m, j.p, j.q === 'worked', n); got.push({ ...j, ...a }); } }));

const lines = [], say = t => { console.log(t); lines.push(t); }, mean = a => a.reduce((x, y) => x + y, 0) / a.length, mid = a => { const s = [...a].sort((x, y) => x - y), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
const pct = (x, w) => ((100 * x).toFixed(0) + '%').padStart(w), boot = rng(7);
const spread = (d, f) => { const B = Array.from({ length: 4000 }, () => f(d.map(() => d[Math.floor(boot() * d.length)]))).sort((x, y) => x - y); return [f(d), B[100], B[3899]]; };   // resampling tables
const score = (q, m, i, arm) => { const g = got.find(g => g.q === q && g.m === m && g.i === i && g.arm === arm); return { ...mark(tables[i].t, g.text), out: g.out || 0 }; }, letter = m => 'ABC'[names('models').indexOf(m)];
const tot = (x, Q) => mean(Q.map(q => x[q])), TALK = [['all five', ASKED], ['first and mark', ['first', 'mark']], ['arrival, after, reach', ['arrival', 'after', 'reach']]];
const share = q => { const c = {}; tables.forEach(t => c[t.t[q]] = (c[t.t[q]] || 0) + 1); return q + ' ' + Object.entries(c).sort().map(([k, n]) => `${k} ${n}`).join(', '); };
say(`tools/measure-ratios.mjs: ${NT} tables from seed ${SEED} (${tried} made; the rest were a close thing somewhere). Models A, B and C, smallest first. Calls that gave no answer: ${got.filter(g => g.text == null).length} of ${got.length}; answers with no JSON to read: ${got.filter(g => g.text != null && !mark(tables[g.i].t, g.text).said).length}.`);
say(`Right answers: ${ASKED.map(share).join('; ')}`);
for (const [q, models, title] of [['glance', GLANCE, 'AT A GLANCE'], ['worked', WORKED, 'WITH WORKING']]) for (const m of models) {
    const n = q === 'glance' ? NT : NW, A = Object.fromEntries(ARMS.map(a => [a, tables.slice(0, n).map((t, i) => score(q, m, i, a))])), g = got.filter(g => g.q === q && g.m === m), ix = tables.slice(0, n).map((t, i) => i);
    say(`\n${title}, model ${letter(m)}: right answers (${n} tables; tokens written, median ${mid(g.map(x => x.out))}, most ${Math.max(...g.map(x => x.out))}; thinking in ${g.filter(x => x.thought > 0).length} of ${g.length} calls)`);
    say(' '.repeat(16) + ASKED.map(a => a.padStart(9)).join('') + ' | all five' + (q === 'worked' ? '   tokens, median' : ''));
    for (const a of ARMS) say('  ' + a.padEnd(14) + ASKED.map(k => pct(mean(A[a].map(x => x[k])), 9)).join('') + ' | ' + pct(mean(A[a].map(x => tot(x, ASKED))), 8) + (q === 'worked' ? String(Math.round(mid(A[a].map(x => x.out)))).padStart(17) : ''));
    for (const [name, Q] of TALK) {
        const d = f => { const [v, l, h] = spread(ix.map(i => 100 * f(a => tot(A[a][i], Q))), mean); return `${v.toFixed(1)} (${l.toFixed(1)} to ${h.toFixed(1)})`; };
        say(`    ${name}, points (95%): ratios pair less units angle ${d(s => s('ratios pair') - s('units angle'))}; ratios less units ${d(s => (s('ratios pair') + s('ratios angle') - s('units pair') - s('units angle')) / 2)}; pair less angle ${d(s => (s('ratios pair') + s('units pair') - s('ratios angle') - s('units angle')) / 2)}`);
    }
    if (q === 'glance' && g.some(x => x.thought)) {       // (added after run 1) by form, how many thought after all, and the rest alone
        const thought = (i, a) => g.find(x => x.i === i && x.arm === a).thought > 0, still = ix.filter(i => !ARMS.some(a => thought(i, a)));
        say(`    thought after all: ${ARMS.map(a => `${a} ${ix.filter(i => thought(i, a)).length}${ix.some(i => thought(i, a)) ? `, ${pct(mean(ix.filter(i => thought(i, a)).map(i => tot(A[a][i], ASKED))), 0)} right` : ''} (${pct(mean(ix.filter(i => !thought(i, a)).map(i => tot(A[a][i], ASKED))), 0)} of the rest)`).join('; ')}`);
        const [v, l, h] = spread(still.map(i => 100 * (tot(A['ratios pair'][i], ASKED) - tot(A['units angle'][i], ASKED))), mean), [w, k, j] = spread(still.map(i => 50 * (tot(A['ratios pair'][i], ASKED) + tot(A['ratios angle'][i], ASKED) - tot(A['units pair'][i], ASKED) - tot(A['units angle'][i], ASKED))), mean);
        say(`    the ${still.length} tables with no thinking in any form: ratios pair less units angle ${v.toFixed(1)} (${l.toFixed(1)} to ${h.toFixed(1)}); ratios less units ${w.toFixed(1)} (${k.toFixed(1)} to ${j.toFixed(1)})`);
    }
    if (q === 'worked') { const d = (a, b) => { const [w, l, h] = spread(ix.map(i => A[a][i].out / A[b][i].out), mid); return `${w.toFixed(2)} x (${l.toFixed(2)} to ${h.toFixed(2)})`; }; say(`    tokens: ratios pair over units angle ${d('ratios pair', 'units angle')}; ratios over units, both by angle ${d('ratios angle', 'units angle')}; pair over angle, both in units ${d('units pair', 'units angle')}`); }
}
say(`\nEach table: right answers of five for ${ARMS.join(', ')}: ${GLANCE.map(m => 'at a glance ' + letter(m)).concat(WORKED.map(m => 'with working ' + letter(m))).join('; ')}`);
tables.forEach((t, i) => say(`  ${String(i + 1).padStart(2)} ${said(t.t).padEnd(26)}` + [...GLANCE.map(m => ['glance', m]), ...(i < NW ? WORKED.map(m => ['worked', m]) : [])].map(([q, m]) => ARMS.map(a => Math.round(5 * tot(score(q, m, i, a), ASKED))).join(' ')).join('   ')));
if (OUT) appendFileSync(OUT, lines.join('\n') + '\n\n');
console.error(`${((Date.now() - T0) / 1000).toFixed(0)} s; ${got.length} calls; ${got.reduce((a, g) => a + (g.out || 0), 0)} tokens written; ${got.reduce((a, g) => a + (g.cost || 0), 0).toFixed(2)} dollars at list price; errors: ${[...new Set(got.map(g => g.error).filter(Boolean))].slice(0, 3)}`);
