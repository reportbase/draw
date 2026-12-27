// Smoke test, part "unit": the library files that read nothing of a page, run in Node with no browser:
// tvf-core.js (the kernel, the leaf layout, reconstruction, the spectral routines, the shapes) and
// tvf-reader.js (parseTvfText), and tvf-rows.js (rows that are signals); and the gallery pages' own .tvf readers,
// held to tvf-reader.js. About a second.
//
//   node tests/unit.mjs              this part alone
//   npm test                         every part, by tests/smoke.mjs
//
// The browser parts check that the editor and the gallery work; they say little about which number went wrong
// when the library does. These are the library's own properties, each one a statement of the papers'
// (papers/tb_classical.md: the kernel is a partition of unity and interpolates at the leaves; papers/tb_spectral.md
// §21: the transform route is the same reconstruction; §22: the Fejér reconstruction stays inside the leaves'
// range) or of the format (papers/tvf.md: what a .tvf file is), checked on the files as 3d and games copy them.
// Added 12 Nov 2026 ("fast unit tests for the library files").

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const load = async (...names) => {                 // several, as a page loads them: each sees the ones before it
  const ctx = { module: { exports: {} } };
  vm.createContext(ctx);
  for (const name of names) vm.runInContext(await readFile(ROOT + name, 'utf8'), ctx, { filename: name });
  return ctx.module.exports;
};
const CORE = await load('tvf-core.js'), t = CORE.tvf;
const { parseTvfText, tvfLeavesOf, tvfWhole } = await load('tvf-reader.js');

const failures = [];
function step(name, fn){
  if (process.env.ONLY && !process.env.ONLY.split('|').some(o => name.includes(o))) return;
  try { fn(); console.log('ok   ' + name); }
  catch (e){ failures.push(`[${name}] ${e.message.split('\n')[0]}`); console.log('FAIL ' + name); }
}
const worst = (a, f) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(f(a[i], i))); return m; };
const want = (ok, what) => { if (!ok) throw new Error(what); };
const TAU = 2 * Math.PI;
// leaves for the checks: a curve with content at every frequency a count of leaves can hold
const leaves = N => Float64Array.from({ length: N }, (_, k) => Math.sin(1.3 * k) + 0.4 * Math.cos(0.7 * k * k) + 0.1 * k);

step('the leaves sit at the midpoints of N equal arcs of the full turn', () => {
  for (const N of [3, 8, 16, 33]) {
    const p = t.leafPositions(N);
    want(p.length === N, `N=${N}: ${p.length} positions`);
    want(worst(p, (v, k) => v - (k + 0.5) * TAU / N) < 1e-14, `N=${N}: a leaf is off its midpoint`);
  }
});

step('the kernel is a partition of unity, and is 1 at its own leaf and 0 at every other', () => {
  for (const N of [3, 4, 16, 33, 64]) {
    let pou = 0, off = 0;
    for (let i = 0; i < 60; i++) {
      const phi = 0.1237 * i; let sum = 0;
      for (let k = 0; k < N; k++) sum += t.kernel(phi - (k + 0.5) * TAU / N, N);
      pou = Math.max(pou, Math.abs(sum - 1));
    }
    for (let j = 1; j < N; j++) off = Math.max(off, Math.abs(t.kernel(j * TAU / N, N)));
    want(pou < 1e-12, `N=${N}: the kernels sum to 1 ± ${pou}`);
    want(Math.abs(t.kernel(0, N) - 1) < 1e-12 && off < 1e-12, `N=${N}: kernel(0) = ${t.kernel(0, N)}, at another leaf ${off}`);
  }
});

step('the reconstruction passes through every leaf, and reads the same by sum, by matrix and by transform', () => {
  for (const N of [5, 16, 32, 33]) {
    const ch = leaves(N), p = t.leafPositions(N);
    want(worst(p, (phi, k) => t.evalAt(ch, phi) - ch[k]) < 1e-12, `N=${N}: evalAt misses a leaf`);
    const M = 4 * N, rec = t.reconstruct(ch, M);
    want(rec.length === M, `N=${N}: ${rec.length} samples for M=${M}`);
    want(worst(rec, (v, i) => v - t.evalAt(ch, i * TAU / M)) < 1e-11, `N=${N}: reconstruct and evalAt part`);
    if (CORE.isPow2(N)) want(worst(CORE.reconstructFFT(ch, M), (v, i) => v - rec[i]) < 1e-11, `N=${N}: the transform route parts from the sum`);
  }
  const flat = new Float64Array(16).fill(7);
  want(worst(t.reconstruct(flat, 64), v => v - 7) < 1e-12, 'a constant is not reconstructed as itself');
});

step('the Fejér reconstruction keeps a constant and never leaves the range of its leaves', () => {
  for (const N of [16, 32]) {
    const ch = leaves(N), f = CORE.reconstructFejer(ch, 8 * N);
    const lo = Math.min(...ch), hi = Math.max(...ch);
    want(Math.min(...f) >= lo - 1e-9 && Math.max(...f) <= hi + 1e-9, `N=${N}: Fejér overshoots [${lo}, ${hi}]: [${Math.min(...f)}, ${Math.max(...f)}]`);
    want(worst(CORE.reconstructFejer(new Float64Array(N).fill(1), 4 * N), v => v - 1) < 1e-12, `N=${N}: Fejér of a constant`);
  }
});

step('powers of two', () => {
  want(CORE.isPow2(1) && CORE.isPow2(64) && !CORE.isPow2(0) && !CORE.isPow2(12), 'isPow2');
  want(CORE.ceilPow2(5) === 8 && CORE.ceilPow2(16) === 16 && CORE.ceilPow2(17) === 32, 'ceilPow2');
});

step('arc-length resampling lays leaves evenly along a polyline', () => {
  const r = t.arcLengthResample([0, 10, 10, 0], [0, 0, 10, 10], 8);
  want(Array.from(r.x).join() === '2.5,7.5,10,10,7.5,2.5,0,0' && Array.from(r.y).join() === '0,0,2.5,7.5,10,10,7.5,2.5',
    'a square in 8 leaves: ' + Array.from(r.x).join() + ' / ' + Array.from(r.y).join());
  // a circle drawn as 720 points comes back as leaves on the circle, evenly spaced
  const px = [], py = [];
  for (let i = 0; i < 720; i++) { px.push(50 * Math.cos(i * TAU / 720)); py.push(50 * Math.sin(i * TAU / 720)); }
  const c = t.arcLengthResample(px, py, 24);
  want(worst(c.x, (x, k) => Math.hypot(x, c.y[k]) - 50) < 0.01, 'leaves off the circle');
  const gaps = Array.from(c.x, (x, k) => Math.hypot(x - c.x[(k + 1) % 24], c.y[k] - c.y[(k + 1) % 24]));
  want(Math.max(...gaps) - Math.min(...gaps) < 0.01, 'leaves unevenly spaced: ' + Math.min(...gaps) + ' to ' + Math.max(...gaps));
});

step('the shapes: a circle is round, resampling there and back keeps a shape, a half mix lies between', () => {
  const c = t.circle(64, { r: 100 });
  want(c.x.length === 64 && worst(c.x, (x, k) => Math.hypot(x, c.y[k]) - 100) < 1e-9, 'circle(64, r 100) is not a circle of 100');
  const back = c.clone().resample(127).resample(64);
  want(worst(back.x, (v, k) => v - c.x[k]) < 1e-9, 'resample 64 → 127 → 64 moved a leaf');
  for (const make of ['ellipse', 'superellipse', 'rect', 'polygon', 'star', 'blob', 'rose']) {
    const s = t[make]();
    want(s.x.length === s.y.length && s.x.length >= 8 && Array.from(s.x).every(Number.isFinite) && Array.from(s.y).every(Number.isFinite), make + '() has a leaf that is not a number');
  }
  const a = t.circle(64, { r: 100 }), b = t.circle(64, { r: 200 }), m = t.mix(a, b, 0.5);
  want(worst(m.x, (x, k) => Math.hypot(x, m.y[k]) - 150) < 1e-6, 'half way between circles of 100 and 200 is not one of 150');
});

step('a .tvf file: one curve, its meta, and several curves in one file', () => {
  const one = parseTvfText('TVF 4 1 2\n#meta name:sq\n0 1 0 -1 0\n0 0 1 0 -1\n');
  want(one.blockCount === 1 && one.subpaths.length === 1 && one.meta.name === 'sq', 'one block read as ' + JSON.stringify(one).slice(0, 160));
  const sp = one.subpaths[0];
  want(Array.from(sp.leafX).join() === '1,0,-1,0' && Array.from(sp.leafY).join() === '0,1,0,-1' && sp.gname === 'sq', 'its leaves: ' + JSON.stringify(sp).slice(0, 160));
  // two files joined end to end (cat a.tvf b.tvf), blank lines and CRLF tolerated
  const two = parseTvfText('\r\nTVF 3 1 2\r\n0 1 2 3\r\n0 4 5 6\r\n\r\nTVF 3 1 2\r\n0 7 8 9\r\n0 1 1 1\r\n');
  want(two.blockCount === 2 && two.subpaths.length === 2 && Array.from(two.subpaths[1].leafX).join() === '7,8,9', 'two blocks read as ' + JSON.stringify(two).slice(0, 200));
  // the legacy bundle: TVF N S 2 is S curves, each row's x then its y
  const old = parseTvfText('TVF 3 2 2\n0 1 2 3\n0 4 5 6\n1 7 8 9\n1 1 1 1\n');
  want(old.subpaths.length === 2 && Array.from(old.subpaths[0].leafY).join() === '4,5,6' && Array.from(old.subpaths[1].leafX).join() === '7,8,9', 'a legacy bundle read as ' + JSON.stringify(old).slice(0, 200));
});

step('an open curve (#meta ends:mirror or chord) is read as the row and its mirror image', () => {
  const file = tag => 'TVF 3 1 2\n' + tag + '0 1 2 3\n0 4 5 6\n';
  for (const e of ['mirror', 'chord']) {
    const s = parseTvfText(file(`#meta ends:${e}\n`)).subpaths[0];
    want(Array.from(s.leafX).join() === '1,2,3,3,2,1' && Array.from(s.leafY).join() === '4,5,6,6,5,4', e + ': ' + Array.from(s.leafX).join());
  }
  want(Array.from(parseTvfText(file('#meta ends:wrap\n')).subpaths[0].leafX).join() === '1,2,3', 'wrap is what a row is with no tag');
  let why = ''; try { parseTvfText(file('#meta ends:open\n')); } catch (e) { why = e.message; }
  want(/unknown ends "open"/.test(why), 'a value that is not one of the three: ' + why);
});

// tvf-rows.js (25 Dec 2026): rows that are signals rather than curves, and the tag for their ends (papers/tvf.md §2.11).
const { TVF_ROWS: ROWS } = await load('tvf-core.js', 'tvf-rows.js');
step('signal rows: a row passes through its leaves and keeps a constant, whatever its ends', () => {
  for (const ends of ROWS.ENDS) for (const N of [4, 16, 128]) {
    const row = leaves(N), u = ROWS.places(N, ends);
    want(worst(u, (v, k) => ROWS.at(row, ends, v) - row[k]) < 1e-9, `${ends} N=${N}: a leaf is missed`);
    const flat = new Float64Array(N).fill(7);
    want([0, 0.001, 0.3, 0.5, 0.977, 1].every(v => Math.abs(ROWS.at(flat, ends, v) - 7) < 1e-10), `${ends} N=${N}: a constant is not kept`);
  }
});
step('signal rows: written as text and read back, an open curve is held by the chord, less by the mirror, not by wrapping', () => {
  const N = 128, M = 2048, dB = (f, ends) => {
    const r = ROWS.read(ROWS.write([[Array.from(ROWS.places(N, ends), f)]], { ends }))[0];
    want(r.ends === ends && r.N === N, 'read back as ' + r.ends + ' ' + r.N);
    const got = ROWS.sample(r.signals[0][0], ends, M), y = Array.from({ length: M }, (_, i) => f((i + .5) / M)), m = y.reduce((a, b) => a + b) / M;
    return 10 * Math.log10(y.reduce((a, v) => a + (v - m) ** 2, 0) / y.reduce((a, v, i) => a + (v - got[i]) ** 2, 0));
  };
  // the figures tools/measure-smooth.py gives for growth, exp(2u): 20 and 63 (the chord's there are capped by its 8-bit levels)
  const f = u => Math.exp(2 * u), w = dB(f, 'wrap'), m = dB(f, 'mirror'), c = dB(f, 'chord');
  want(Math.round(w) === 20 && Math.round(m) === 63 && c > 130, `growth: wrap ${w}, mirror ${m}, chord ${c}`);
  want(dB(u => Math.sin(TAU * u), 'wrap') > 130, 'a curve whose end meets its start needs no tag');
});
step('a drawn arc saved open (ends:chord, papers/tvf.md §2.11) is read back to its ends, where even leaves fall short', () => {
  const arc = u => [Math.cos(2.6 * u), Math.sin(2.6 * u)];
  // how far the curve through 2N leaves strays from the arc, or stops short of its end
  const off = us => { const N = us.length, row = c => Float64Array.from({ length: 2 * N }, (_, k) => +arc(us[k < N ? k : 2 * N - 1 - k])[c].toPrecision(8)), X = row(0), Y = row(1);
    return worst(Float64Array.from({ length: 601 }, (_, i) => i / 600), v => { const x = t.evalAt(X, Math.PI * v), y = t.evalAt(Y, Math.PI * v), a = Math.atan2(y, x);
      return Math.max(Math.abs(Math.hypot(x, y) - 1), a < 0 ? -a : a > 2.6 ? a - 2.6 : 0, v === 0 || v === 1 ? Math.hypot(x - arc(v)[0], y - arc(v)[1]) : 0); }); };
  const chord = off(ROWS.places(128, 'chord')), even = off(ROWS.places(128, 'mirror'));
  want(chord < 1e-7 && even > 0.006 && even < 0.007, `chord ${chord}, even ${even}`);
});
step('signal rows: rows, channels and cascade levels are read in the format\'s order, and a wrong file is refused', () => {
  const r = ROWS.read('TVF 2 4 2\n#meta cascade:N=2,L=2,arctan=8\n' + [[1, 2], [3, 4], [.1, .2], [.3, .4], [5, 6], [7, 8], [0, 0], [0, 1]].map(v => '0 ' + v.join(' ')).join('\n') + '\nTVF 2 1 1\n0 9 9\n');
  want(r.length === 2 && r[0].signals.length === 2 && r[0].signals[0].map(c => Array.from(c).join()).join('|') === '1.1,2.2|3.3,4.4' && r[0].signals[1].map(c => Array.from(c).join()).join('|') === '5,6|7,9' && r[1].ends === 'wrap', JSON.stringify(r));
  const why = t => { try { ROWS.read(t); return ''; } catch (e) { return e.message; } };
  want(/not a TVF file/.test(why('hello')) && /ends/.test(why('TVF 2 1 1\n#meta ends:up\n0 1 2\n')) && /expected 2/.test(why('TVF 2 1 1\n0 1\n')) && /ends early/.test(why('TVF 2 2 1\n0 1 2\n')), 'refusals');
});

step('what is not a curve file is refused, and says why', () => {
  const why = text => { try { parseTvfText(text); return ''; } catch (e) { return e.message; } };
  want(/empty/.test(why('\n\n')), 'an empty file: ' + why('\n\n'));
  want(/not a TVF file/.test(why('<svg></svg>')), 'an svg: ' + why('<svg></svg>'));
  want(why('TVF 4 1 3\n0 1 2 3 4\n0 1 2 3 4\n0 1 2 3 4\n') !== '', 'three channels were taken as a curve');
  want(why('TVF 4 1 2\n0 1 2 3\n0 1 2 3 4\n') !== '', 'a row one leaf short was accepted');
  want(why('TVF 4 1 2\n0 1 2 3 4\n') !== '', 'a curve with no y row was accepted');
});

step('a miscounted .tvf file: rows that agree are believed over the header, and rows that do not are refused', () => {
  const read = text => { try { return parseTvfText(text).subpaths.map(s => Array.from(s.leafX).join() + '|' + Array.from(s.leafY).join()).join(' '); } catch (e) { return e.message; } };
  want(read('TVF 3 1 2\n9 1 2 3 4\n9 5 6 7 8\n') === '1,2,3,4|5,6,7,8', 'more than the header says: ' + read('TVF 3 1 2\n9 1 2 3 4\n9 5 6 7 8\n'));
  want(read('TVF 6 1 2\n9 1 2 3 4\n9 5 6 7 8\n') === '1,2,3,4|5,6,7,8', 'fewer than the header says');
  want(read('TVF 3 1 2\n#meta ends:chord\n9 1 2\n9 5 6\n') === '1,2,2,1|5,6,6,5', 'an open curve: ' + read('TVF 3 1 2\n#meta ends:chord\n9 1 2\n9 5 6\n'));
  want(read('TVF 9 2 2\n0 1 2 3\n0 4 5 6\n1 7 8\n1 1 1\n') === '1,2,3|4,5,6 7,8|1,1', 'each curve of a bundle by its own rows');
  for (const N of [3, 4, 5]) want(/x row has 4 values and its y row 3/.test(read(`TVF ${N} 1 2\n9 1 2 3 4\n9 5 6 7\n`)), `x and y of different lengths, header ${N}: ` + read(`TVF ${N} 1 2\n9 1 2 3 4\n9 5 6 7\n`));
  want(/band/.test(read('TVF 4 1 2\n500 600 700 800\n10 20 30 40\n')), 'rows with no band lost their first leaf: ' + read('TVF 4 1 2\n500 600 700 800\n10 20 30 40\n'));
  want(/value 2 of its y row is not a number/.test(read('TVF 3 1 2\n9 1 2 3\n9 5 x 7\n')) && read('TVF 3 1 2\n9 1 2 3 # x\n9 5 6 7 # y\n') === '1,2,3|5,6,7', 'a word among the values, and a note after them');
  // the reference for rows that are signals keeps the same rule; a row alone has only the header to agree with
  const rows = text => { try { return ROWS.read(text).map(d => d.N + ':' + d.signals.map(s => s.map(c => Array.from(c).join()).join('|')).join(' ')).join(); } catch (e) { return e.message; } };
  want(rows('TVF 2 2 1\n0 1 2 3\n0 4 5 6\n') === '3:1,2,3 4,5,6', 'signal rows that agree: ' + rows('TVF 2 2 1\n0 1 2 3\n0 4 5 6\n'));
  want(/expected 2 .* got 3/.test(rows('TVF 2 2 1\n0 1 2\n0 4 5 6\n')) && /expected 2 .* got 3/.test(rows('TVF 2 1 1\n0 1 2 3\n')) && /expected 3 .* got 2/.test(rows('TVF 3 2 1\n500 1 2\n600 4 5\n')), 'signal rows that do not');
});

// A SHAPE SAVED WITHOUT ITS LEAVES (papers/tvf.md §2.9, 25 Dec 2026): a header of 0, and the shape by its corners. Its
// leaves are worked out from them, and have to lie on the shape. Circles say so without a second way of drawing one.
const bare = (tags, name = 'x') => `TVF 0 1 2\n#meta name:${name}\n${tags.map(l => '#meta ' + l + '\n').join('')}`;
step('a shape saved by its corners alone gets its leaves from them, on the shape', () => {
  const read = (...tags) => parseTvfText(bare(tags)).subpaths[0], round = n => 'corners:' + Array.from({ length: n }, (_, k) => Math.cos(TAU * k / n) + ' ' + Math.sin(TAU * k / n)).join(' ');
  const off = s => Math.max(...Array.from(s.leafX, (x, i) => Math.abs(Math.hypot(x, s.leafY[i]) - 1)));
  const sq = read('exact:polygon', 'corners:0 0 1 0 1 1 0 1', 'leafcount:8', 'fill:#cc3322');
  want(Array.from(sq.leafX, (x, i) => x + ',' + sq.leafY[i]).join(' ') === '0,0 0.5,0 1,0 1,0.5 1,1 0.5,1 0,1 0,0.5', 'a square: ' + Array.from(sq.leafX).join() + ' | ' + Array.from(sq.leafY).join());
  want(sq.gname === 'x' && sq.fill.color === '#cc3322', 'its name and colour');
  want(read('exact:polygon', 'corners:0 0 1 0 1 1').leafX.length === 256 && read('exact:polygon', 'corners:0 0 1 0 1 1', 'leafcount:1e12').leafX.length === 256, 'with no count, or a count no drawing has, 256');
  const S8 = off(read('exact:polygon', round(8), 'smooth:0 1 2 3 4 5 6 7')), k = 4 / 3 * (Math.SQRT2 - 1);
  want(S8 < 2e-5, 'eight smooth corners on a circle: ' + S8);
  const C4 = off(read('exact:polygon', 'corners:1 0 0 1 -1 0 0 -1', `curves:0 1 ${k} ${k} 1, 1 ${-k} 1 -1 ${k}, 2 -1 ${-k} ${-k} -1, 3 ${k} -1 1 ${-k}`));
  want(C4 < 6e-4, 'four curved edges: ' + C4);
  const R4 = off(read('exact:polygon', 'corners:1 1 -1 1 -1 -1 1 -1', 'radii:1 1 1 1'));
  want(R4 < 6e-4, 'a square with its corners rounded all the way: ' + R4);
  const cap = read('exact:polygon', 'corners:0 0 1 0 1 1 0 1', 'radii:9 0 0 0', 'leafcount:4000');   // no further than half way along an edge
  want(Math.min(...Array.from(cap.leafX, (x, i) => Math.hypot(x - .5, cap.leafY[i] - .5) + (x < .5 && cap.leafY[i] < .5 ? 0 : 9))) > .4995, 'a radius larger than the edge has room for');
  // PUSHED LEAVES (26 Dec 2026): how far each was moved off its place, a run of them past the last going on at the first; a
  // run that is no run is left out; a line's leaf goes with the one that lies on it, on the way back
  const at8 = s => Array.from(s.leafX, (x, i) => +x.toFixed(9) + ',' + +s.leafY[i].toFixed(9)).join(' '), square = ['exact:polygon', 'corners:0 0 1 0 1 1 0 1', 'leafcount:8'];
  want(at8(read(...square, 'push:1 0 -.2, 7 .1 .1 .2 .2')) === '0.2,0.2 0.5,-0.2 1,0 1,0.5 1,1 0.5,1 0,1 0.1,0.6', 'pushed: ' + at8(read(...square, 'push:1 0 -.2, 7 .1 .1 .2 .2')));
  want(at8(read(...square, 'push:x 1 1, 2 .5, 1.5 1 1, -1 1 1, 3 1 x, 4 .5 0')) === '0,0 0.5,0 1,0 1,0.5 1.5,1 0.5,1 0,1 0,0.5', 'runs that are none: ' + at8(read(...square, 'push:x 1 1, 2 .5, 1.5 1 1, -1 1 1, 3 1 x, 4 .5 0')));
  const way = read('exact:line', 'corners:0 0 1 0', 'leafcount:8'), gone = read('exact:line', 'corners:0 0 1 0', 'leafcount:8', 'push:1 1 2');
  want(Array.from(gone.leafX, (x, i) => (x - way.leafX[i]).toFixed(9) + ',' + (gone.leafY[i] - way.leafY[i]).toFixed(9)).join(' ') === [0, 1, 0, 0, 0, 0, 1, 0].map(v => v.toFixed(9) + ',' + (2 * v).toFixed(9)).join(' '), 'a line pushed: ' + at8(gone));
  want(read('exact:line', 'corners:0 0 1 0', 'leafcount:7', 'push:3 0 1').leafY[3] === 1, 'the middle leaf of an odd count, at the line\'s end, is moved once');
  // a shape with holes: its outline's leaves are moved, and a hole's are had by reading its own part of each tag as a shape's
  want(at8(read(...square, 'holes:.2 .2 .8 .2 .8 .8 .2 .8', 'push:1 0 -.2', 'holepush:0 .1 .1')) === at8(read(...square, 'push:1 0 -.2')), 'an outline pushed round a hole');
  // an open line's leaves sit where a chord row's do, out along it and back
  const line = read('exact:line', 'corners:0 0 1 0 1 3', 'leafcount:64'), at = Array.from(line.leafX, (x, i) => x + line.leafY[i]);
  want(at.every((v, i) => Math.abs(v - at[63 - i]) < 1e-12), 'the way back is not the way out');
  want(at.slice(0, 32).every((v, i) => { const s = Math.tan((2 * i + 1) * Math.PI / 128); return Math.abs(v - 4 * s * s / (1 + s * s)) < 1e-9; }), 'a line\'s places: ' + at.slice(0, 4));
  want(read('exact:line', 'corners:0 0 1 0', 'leafcount:7').leafX.length === 7, 'an odd count');
  const dot = read('exact:line', 'corners:2 3 2 3'); want(dot.leafX.every(x => x === 2) && dot.leafY.every(y => y === 3), 'a line of no length');
  // it stands among shapes with rows, and what cannot be read is refused, saying why
  const mixed = parseTvfText('TVF 3 1 2\n0 1 2 3\n0 4 5 6\n\n# --- next subpath ---\n' + bare(['exact:polygon', 'corners:0 0 1 0 1 1', 'leafcount:3'], 'b') + '\n\n# --- next subpath ---\nTVF 3 1 2\n0 7 8 9\n0 1 1 1\n').subpaths;
  want(mixed.length === 3 && mixed[1].gname === 'b' && Array.from(mixed[2].leafX).join() === '7,8,9', 'among others: ' + mixed.map(s => Array.from(s.leafX).join()).join(' '));
  const why = text => { try { parseTvfText(text); return ''; } catch (e) { return e.message; } };
  for (const tags of [[], ['exact:polygon'], ['exact:polygon', 'corners:0 0 1 1'], ['exact:polygon', 'corners:0 0 1'], ['exact:polygon', 'corners:0 0 1 x 1 1'], ['corners:0 0 1 0 1 1'], ['exact:line', 'corners:0 0']]) want(/no corners to make a shape from/.test(why(bare(tags))), 'refuses ' + tags.join(' ') + ': ' + why(bare(tags)));
  want(/rows follow/.test(why(bare(['exact:polygon', 'corners:0 0 1 0 1 1']) + '\n0 1 2 3\n0 1 2 3\n')), 'rows under a header of 0');
  want(/bad dimensions/.test(why('TVF 0 2 2\n')) && /bad dimensions/.test(why('TVF 1 1 2\n0 1\n0 1\n')), 'other headers with nothing to read');
});

// A SHAPE SAID ONCE, AND ITS COPIES (papers/tvf.md §2.16, 27 Dec 2026): `original:3` is not drawn, `copies` draws it, and the
// text comes back with each copy written out.
const once = `TVF 0 1 2\n#meta original:3\n#meta exact:polygon\n#meta corners:0 0 100 0 100 100 -5e1 100\n#meta radii:0 0 0 10\n#meta smooth:2\n#meta curves:1 120 30 120 70, 3 -60 60 -10 -20\n#meta holes:20 20 20 80 80 80 | 40 1 41 1 41 2\n#meta holecurves:0 10 30 10 60 | \n#meta holesmooth: | 0 2\n`;
const copied = (copies, tags = '') => `TVF 0 1 2\n${tags}#meta copies:${copies}\n`;
step('a shape said once is drawn as its copies, moved, sized and turned', () => {
  const docs = text => tvfWhole(text).split(/^(?=TVF )/m).filter(d => d.trim()).map(d => Object.fromEntries(d.trim().split('\n').slice(1).map(l => { const m = /^#meta ([^:]+):(.*)$/.exec(l); return [m[1], m[2]]; })));
  const plain = bare(['exact:polygon', 'corners:0 0 1 0 1 1']); want(tvfWhole(plain) === plain && tvfWhole('hello') === 'hello', 'text with no copies is changed');
  const two = docs(once + copied('0.5 -1 0.001 0: 3 0 0, 3 200 -300, 3 400 | 1 2 0 0.01: 3 10', '#meta fill:#cc3322\n#meta name:one\n#meta note:a note\n#meta group:1 = a word | 2 = x=1\n#meta words:{"f":1}\n#meta width:0.02\n') + plain);
  want(two.length === 5 && two[4].corners === '0 0 1 0 1 1' && !two.some(d => d.original || d.copies), 'four copies and what comes after them: ' + two.length);
  want(JSON.stringify(two[0]) === JSON.stringify({ fill: '#cc3322', name: 'one', note: 'a note', group: '1 = a word | 2 = x=1', words: '{"f":1}', width: '0.02', exact: 'polygon', corners: '0.5 -1 0.6 -1 0.6 -0.9 0.45 -0.9', radii: '0 0 0 0.01', smooth: '2',
    curves: '1 0.62 -0.97 0.62 -0.93, 3 0.44 -0.94 0.49 -1.02', holes: '0.52 -0.98 0.52 -0.92 0.58 -0.92 | 0.54 -0.999 0.541 -0.999 0.541 -0.998', holecurves: '0 0.51 -0.97 0.51 -0.94 |', holesmooth: '| 0 2' }), 'the first: ' + JSON.stringify(two[0]));
  want(two[1].corners === '0.7 -1.3 0.8 -1.3 0.8 -1.2 0.65 -1.2' && Object.keys(two[1]).join() === 'fill,group,width,exact,corners,radii,smooth,curves,holes,holecurves,holesmooth' && two[1].group === '1 | 2', 'the second has what is said of them all: ' + JSON.stringify(two[1]));
  want(two[2].corners === '0.9 -1.3 1 -1.3 1 -1.2 0.85 -1.2', 'as far up as the one before it: ' + two[2].corners);
  want(two[3].corners === '1 2.1 1 3.1 0 3.1 0 1.6' && two[3].radii === '0 0 0 0.1' && two[3].group === '1 | 2', 'a quarter turn round, and ten times the size: ' + two[3].corners);
  // files joined end to end: a number is the last original of that number above
  const other = once.replace('corners:0 0 100 0 100 100', 'corners:0 0 200 0 100 100'), joined = docs(once + copied('0 0 1: 3 0') + other + copied('0 0 1: 3 0'));
  want(joined.length === 2 && joined[0].corners.startsWith('0 0 100 0') && joined[1].corners.startsWith('0 0 200 0'), 'two files in one');
  const leaves = parseTvfText(once + copied('0 0 1: 3 0, 3 500', '#meta leafcount:64\n')).subpaths;
  want(leaves.length === 2 && leaves[1].leafX.length === 64 && worst(leaves[1].leafX, (v, i) => v - leaves[0].leafX[i] - 500) < 1e-9 && worst(leaves[1].leafY, (v, i) => v - leaves[0].leafY[i]) < 1e-9, 'its leaves');
  const why = text => { try { parseTvfText(text); return ''; } catch (e) { return e.message; } };
  want(/no original 4 stands above/.test(why(once + copied('0 0 1: 4 0'))) && /no original 3 stands above/.test(why(copied('0 0 1: 3 0') + once)), 'a copy of nothing: ' + why(once + copied('0 0 1: 4 0')));
  for (const c of ['', '0 0 1', '0 0: 3 0', '0 0 0: 3 0', '0 x 1: 3 0', '0 0 1: 3', '0 0 1: 3 0,', '0 0 1: 3 <b>']) want(/number along up/.test(why(once + copied(c))) && !/</.test(why(once + copied(c))), `refuses "${c}": ${why(once + copied(c))}`);
  want(why(once) !== '', 'an original that nothing copies is no drawing');
});

// The gallery's pages open from disk as one file, so they read a .tvf with small readers of their own: fromTVF on the
// shape pages, parseTvf in levels and the inspector, over one curveRows (npm run sync keeps the copies). Until 25 Dec
// 2026 each cut a row that was longer than the header said, without a word. They are held here to the editor's reader.
const pageReader = async (page, ...names) => {
  const src = await readFile(ROOT + 'gallery/' + page, 'utf8'), ctx = { Shape: function (x, y) { this.x = x; this.y = y; } };
  for (const f of names) { const i = src.indexOf('\nfunction ' + f + '('); if (i < 0) throw new Error(`gallery/${page} has no ${f}`); vm.runInNewContext(src.slice(i, src.indexOf('\n}\n', i) + 2), vm.isContext(ctx) ? ctx : vm.createContext(ctx)); }
  return ctx;
};
const G1 = await pageReader('gallery.html', 'tvfLeavesOf', 'tvfWhole', 'curveRows', 'cornerRows', 'fromTVF'), G2 = await pageReader('levels.html', 'tvfLeavesOf', 'tvfWhole', 'curveRows', 'cornerRows', 'parseTvf'), G3 = await pageReader('inspect.html', 'tvfLeavesOf', 'tvfWhole', 'curveRows', 'cornerRows', 'parseTvf', 'depthFromTVF');
step('the gallery reads a .tvf as the editor does, right or miscounted, and refuses what it refuses', () => {
  const show = L => L.map(s => Array.from(s[0]).join() + '|' + Array.from(s[1]).join()).join(' ');
  const of = f => { try { return show(f()); } catch (e) { return 'refused: ' + e.message.replace(/^(block|curve) \d+: /, ''); } };
  const x = '9 1 2 3 4\n', y = '9 5 6 7 8\n', files = {
    'a right file': 'TVF 4 1 2\n#meta name:a\n' + x + y, 'more than the header says': 'TVF 3 1 2\n' + x + y, 'fewer': 'TVF 6 1 2\n' + x + y,
    'x longer than y': 'TVF 4 1 2\n' + x + '9 5 6 7\n', 'y longer, both past the header': 'TVF 3 1 2\n' + x + '9 5 6 7 8 9\n', 'no bands': 'TVF 4 1 2\n500 600 700 800\n10 20 30 40\n',
    'a word': 'TVF 4 1 2\n' + x + '9 5 x 7 8\n', 'a note after': 'TVF 4 1 2\n9 1 2 3 4 # x\n9 5 6 7 8 # y\n', 'mirror': 'TVF 4 1 2\n#meta ends:mirror\n' + x + y, 'chord, miscounted': 'TVF 5 1 2\n#meta ends:chord\n' + x + y,
    'two curves, each its own count': 'TVF 4 1 2\n#meta ends:chord\n' + x + y + '\n# --- next subpath ---\nTVF 9 1 2\n0 1 2 3\n0 4 5 6\n', 'a bundle': 'TVF 9 2 2\n0 1 2 3\n0 4 5 6\n' + x + y,
    'corners alone': bare(['exact:polygon', 'corners:0 0 1 0 1 1 0 1', 'radii:0.3 0 0 0.2', 'leafcount:12']),
    'leaves pushed': bare(['exact:polygon', 'corners:0 0 1 0 1 1 0 1', 'radii:0.3 0 0 0.2', 'leafcount:12', 'push:0 .1 0, 10 0 .2 .1 .1 0 0 .3 -.1']), 'a line, then rows': bare(['exact:line', 'corners:0 0 1 0 2 5', 'smooth:1']) + '\n\n# --- next subpath ---\nTVF 4 1 2\n' + x + y,
    'copies': once + copied('0 1 0.01 0.02: 3 0, 3 200 50 | 5 5 0.1: 3 0', '#meta leafcount:12\n') + bare(['exact:line', 'corners:0 0 1 0']), 'a copy of nothing': copied('0 0 1: 1 0'),
    'no corners': bare([]), 'no corners, then a shape': bare([]) + '\n# --- next subpath ---\nTVF 4 1 2\n' + x + y, 'rows under a header of 0': bare(['exact:line', 'corners:0 0 1 0']) + '\n' + x + y };
  for (const [what, text] of Object.entries(files)) {
    const ed = of(() => parseTvfText(text).subpaths.map(s => [s.leafX, s.leafY]));
    for (const [who, got] of [['the paste box', of(() => G1.fromTVF(text).map(s => [s.x, s.y]))], ['levels', of(() => G2.parseTvf(text).curves.map(s => [s.x, s.y]))], ['the inspector', of(() => G3.parseTvf(text).curves.map(s => [s.x, s.y]))]])
      want(got === ed, `${what}: ${who} reads ${got}, the editor ${ed}`);
  }
  for (const [who, f] of [['the paste box', G1.fromTVF], ['levels', G2.parseTvf], ['the inspector', G3.parseTvf]]) {
    const no = text => { try { f(text); return ''; } catch (e) { return e.message; } };
    want(/unknown ends/.test(no('TVF 4 1 2\n#meta ends:<b>\n' + x + y)) && !/</.test(no('TVF 4 1 2\n#meta ends:<b>\n' + x + y)), who + ' on unknown ends: ' + no('TVF 4 1 2\n#meta ends:<b>\n' + x + y));
    want(no('TVF 4 2 2\n' + x + y + x) !== '', who + ' took a file that ends early');
  }
  want(G2.parseTvf(bare(['exact:line', 'corners:0 0 1 0'], 'a name')).name === 'a name' && G3.parseTvf(bare(['exact:line', 'corners:0 0 1 0'], 'a name')).name === 'a name', 'its name');
  // a depth file's row is alone, and has only its header to agree with
  const depth = row => { try { G3.depthFromTVF('TVF 4 1 1\n#meta type:depth\n#meta address:@\n' + row); return ''; } catch (e) { return e.message; } };
  want(/expected 4 .* got 5/.test(depth('0 1 2 3 4 5\n')) && /expected 4 .* got 3/.test(depth('0 1 2 3\n')), 'a depth row of the wrong length: ' + depth('0 1 2 3 4 5\n'));
});

// tvf-flow.js (18 Nov 2026): a scene said in code. What it promises is arithmetic, so it is checked here: seconds
// become shares of the loop, things said in turn happen in turn, a pose holds between moves and to the end, words
// light the morphs of the things they name, and what cannot be played is refused when it is written.
const FLOW = await load('tvf-flow.js');
const sq = (x, y) => FLOW.draw.rect(x, y, 10, 10, '#000');
step('a flow: said in turn, played in turn; together starts together; stagger steps', () => {
  const F = FLOW.flow({ w: 100, h: 100 }), a = F.shape('a', [sq(0, 0), sq(50, 0)]), b = F.shape('b', sq(0, 50)), c = F.shape('c', sq(50, 50));
  F.beat('one', 'An [a](a) and [two more](b, c).', x => { x.show(a, { dur: 1 }); x.wait(1); x.go(a, 1, { dur: 2 }); }, { tail: 0 });        // 0–1, wait to 2, move 2–4
  F.beat('two', x => { x.together(() => { x.show(b, { dur: 1 }); x.show(c, { dur: 3 }); }); x.wait(1); }, { tail: 0 });                    // both at 4; the cursor at 7, then 8
  const p = F.build(), M = p.scene.morphs, near = (u, v) => Math.abs(u - v) < 2e-4;
  want(p.seconds === 8 && p.scene.loop === 8, 'the loop: ' + p.seconds);
  want(p.scene.stops.length === 1 && near(p.scene.stops[0], 0.5), 'the stop: ' + p.scene.stops);
  want(M.length === 3 && near(M[0].clip.start, 0) && near(M[0].clip.in.len, 1 / 8), 'a\'s clip: ' + JSON.stringify(M[0].clip));
  want(M[0].keys.join() === '0,0,1,1' && M[0].straight === true, 'a\'s keys hold before and after its move: ' + M[0].keys);
  want(M[0].times.every((t, i) => near(t, [0, 0.25, 0.5, 0.9999][i])), 'a\'s times: ' + M[0].times);
  want(near(M[1].clip.start, 0.5) && near(M[2].clip.start, 0.5) && M[1].keys.length === 1, 'together: ' + M[1].clip.start + ', ' + M[2].clip.start);
  want(p.scene.beats[0].text === 'An [a](#lit:0) and [two more](#lit:1,2).', 'the words: ' + p.scene.beats[0].text);
  const G = FLOW.flow({}), T = [0, 1, 2].map(i => G.shape('t' + i, sq(i * 20, 0)));
  G.beat('s', x => x.stagger(T, 0.5, t => x.show(t, { dur: 1 })), { tail: 0 });
  const q = G.build();
  want(q.seconds === 2 && q.scene.morphs.map(m => m.clip.start).every((v, i) => near(v, i * 0.25)), 'stagger: ' + q.scene.morphs.map(m => m.clip.start));
});
step('a flow: acts are a motion or a chain; a path, a parent and onto are named by thing', () => {
  const F = FLOW.flow({}), floor = F.shape('floor', sq(0, 90)), track = F.shape('track', FLOW.draw.line([[0, 0], [90, 0]])),
    ball = F.shape('ball', sq(10, 10)), hat = F.shape('hat', sq(10, 0), { parent: 'ball' }), car = F.shape('car', sq(0, 0), { path: track, turn: true });
  F.beat('b', x => { x.show(floor, { in: 'cut' }); x.show(car, { in: 'cut' }); x.show(hat, { in: 'cut' });
    x.act(ball, { kind: 'throw', amount: 2, onto: floor }, { dur: 1 }); x.act(ball, { kind: 'bounce', amount: 1, onto: 'floor' }, { dur: 3 }); }, { tail: 0 });
  const p = F.build(), M = p.scene.morphs, ballM = M[p.at.ball[0]];
  want(p.seconds === 4 && ballM.motion.kind === 'chain' && ballM.motion.steps.map(s => s.kind + s.share + s.onto).join() === 'throw10,bounce30', 'the chain: ' + JSON.stringify(ballM.motion));
  want(Math.abs(ballM.clip.len - 1) < 2e-4 && ballM.clip.in.kind === 'fade' && ballM.keys.length === 1, 'the ball\'s clip: ' + JSON.stringify(ballM.clip));
  want(M[p.at.hat[0]].parent === p.at.ball[0] && M[p.at.car[0]].path === 1 && M[p.at.car[0]].turn === true, 'the hat\'s parent and the car\'s path: ' + M[p.at.hat[0]].parent + ', ' + M[p.at.car[0]].path);
  const why = fn => { try { const G = FLOW.flow({}); fn(G); G.build(); return ''; } catch (e) { return e.message; } };
  want(/wobble is not a field/.test(why(G => { const a = G.shape('a', sq(0, 0), { wobble: 1 }); G.beat('b', x => x.show(a)); })), 'a field that is not one');
  want(/cannot also act/.test(why(G => { const a = G.shape('a', [sq(0, 0), sq(1, 1)]); G.beat('b', x => { x.go(a, 1); x.act(a, { kind: 'bounce' }); }); })), 'going and acting');
  want(/after a gap/.test(why(G => { const a = G.shape('a', sq(0, 0)); G.beat('b', x => { x.act(a, { kind: 'bounce' }); x.wait(1); x.act(a, { kind: 'roll' }); }); })), 'acts with a gap');
});
step('a flow: a pose a thing never takes is not in the drawing', () => {
  const F = FLOW.flow({ paper: '#fff' }), a = F.shape('a', [sq(0, 0), sq(20, 0), sq(40, 0), sq(60, 0)]), still = F.shape('still', [sq(0, 80), sq(9, 80)]), c = F.shape('c', sq(0, 40));
  F.beat('b', x => { x.show(a, { pose: 1 }); x.go(a, 3); x.show(c); x.look([a, c]); });
  const p = F.build(), n = (p.svg.match(/<polygon/g) || []).length, M = p.scene.morphs;
  want(n === 4 && /points="20,0/.test(p.svg) && /points="60,0/.test(p.svg) && !/points="40,0/.test(p.svg) && !/points="9,80/.test(p.svg), 'the drawing holds ' + n + ' outlines: ' + p.svg);
  want(M[0].keys.join() === '1,1,2,2' && M[1].keys.join() === '4' && p.scene.camera[0].fit.join() === '1,2,4', 'the numbers counted again: ' + M[0].keys + ' | ' + M[1].keys + ' | ' + p.scene.camera[0].fit);
});
step('a flow: moves with names, and a thing\'s moves said in any order', () => {
  const F = FLOW.flow({}), T = [0, 1, 2].map(i => F.shape('t' + i, [sq(i * 20, 0), sq(i * 20, 50)]));
  F.define('nod', (b, t, o) => { b.go(t, 1, o); b.go(t, 0, o); });
  F.beat('b', x => { x.reveal(T, { gap: 0.5, dur: 1 });                       // shown at 0, 0.5, 1; the cursor at 2
    x.swap(T[0], 1, T[1], 1, { dur: 1 });                                     // both 2–3
    x.together(() => { x.at(6); x.go(T[2], 1, { dur: 1 }); });                // said first, happens last
    x.at(3); x.nod(T[2], { dur: 1 }); x.at(7); }, { tail: 0 });               // 3–4 down, 4–5 back
  const p = F.build(), M = p.scene.morphs, abs = m => m.times.map(t => +(m.clip.start * 7 + t / 0.9999 * m.clip.len * 7).toFixed(2));
  want(p.seconds === 7 && M.map(m => +(m.clip.start * 7).toFixed(2)).join() === '0,0.5,1', 'reveal: ' + M.map(m => m.clip.start));
  want(abs(M[0]).join() === '0,2,3,7' && abs(M[1]).join() === '0.5,2,3,7', 'swap: ' + abs(M[0]) + ' | ' + abs(M[1]));
  want(abs(M[2]).join() === '1,3,4,5,6,7' && M[2].keys[5] === M[2].keys[2] && M[2].keys[4] === M[2].keys[0] && M[2].keys[5] !== M[2].keys[4], 'a nod, then the move said first: ' + abs(M[2]) + ' ' + M[2].keys);
  const why = fn => { try { const G = FLOW.flow({}); fn(G); G.build(); return ''; } catch (e) { return e.message; } };
  want(/go cannot be a move/.test(why(G => G.define('go', () => {}))), 'a move named for one of the beat\'s own words');
});
step('a flow: a thing moved is one shape with a slide, and a camera that follows has a box at each end of a move', () => {
  const F = FLOW.flow({ paper: '#fff' }), a = F.shape('a', sq(10, 20)), far = F.shape('far', sq(300, 20));
  F.beat('b', x => { x.show(a, { in: 'cut', at: [20, 0] }); x.show(far, { in: 'cut' }); x.follow(a, { pad: 1, dur: 0 });
    x.wait(1); x.move(a, [50, -10], { dur: 2 }); x.wait(1); x.move(a, [0, 0], { dur: 4, ease: 'linear' }); }, { tail: 0 });
  const p = F.build(), m = p.scene.morphs[p.at.a[0]], n = (p.svg.match(/<polygon/g) || []).length;
  want(p.seconds === 8 && n === 2 && m.keys.length === 1 && m.motion.kind === 'slide', 'one shape and a slide: ' + n + ' ' + JSON.stringify(m.motion).slice(0, 80));
  // in the drawing's own units, which the editor turns to the shape's size: down is minus up; the place given again
  // where a move starts
  want(m.motion.units === 'svg' && JSON.stringify(m.motion.stops) === '[[0,20,0],[0.125,20,0],[0.375,50,10],[0.5,50,10],[1,0,0,"linear"]]', 'the stops: ' + JSON.stringify(m.motion));
  // the camera frames the thing's own shape, moved by where it is then: the size is the editor's to know
  want(JSON.stringify(p.scene.camera) === '[{"t":0,"fit":[1],"pad":1,"by":[20,0]},{"t":0.125,"fit":[1],"pad":1,"by":[20,0]},{"t":0.375,"fit":[1],"pad":1,"by":[50,-10]},{"t":0.5,"fit":[1],"pad":1,"by":[50,-10]},{"t":0.9999,"fit":[1],"pad":1,"by":[0,0]}]', 'the camera: ' + JSON.stringify(p.scene.camera));
  const why = fn => { try { const G = FLOW.flow({}); fn(G); G.build(); return ''; } catch (e) { return e.message; } };
  // a circle and a word are moved and followed as a square is (19 Nov 2026: they were refused, having no corners to measure)
  { const G = FLOW.flow({}), c = G.shape('c', FLOW.draw.circle(5, 5, 4)), t = G.shape('t', FLOW.draw.text(0, 30, '3x'));
    G.beat('b', x => { x.show(c, { in: 'cut' }); x.show(t, { in: 'cut' }); x.follow(t, { dur: 0 }); x.together(() => { x.move(c, [9, 9]); x.move(t, [-4, 0]); }); });
    const q = G.build(), st = k => JSON.stringify(q.scene.morphs[k].motion.stops.slice(-1)[0].slice(1));
    want(st(0) === '[9,-9]' && st(1) === '[-4,0]' && q.scene.camera.every(k => k.fit[0] === 1 && k.by), 'a circle and a word moved: ' + st(0) + ' ' + st(1) + ' ' + JSON.stringify(q.scene.camera)); }
  want(/cannot also be moved/.test(why(G => { const c = G.shape('c', sq(0, 0)); G.beat('b', x => { x.act(c, { kind: 'bounce' }); x.move(c, [9, 9]); }); })), 'acting and moving');
  want(/while it is moving/.test(why(G => { const c = G.shape('c', sq(0, 0)); G.beat('b', x => x.together(() => { x.move(c, [9, 9]); x.move(c, [1, 1]); })); })), 'two moves at once');
});
step('a flow: a line of terms is laid out from its words\' widths, and says the way from one term to another', () => {
  const F = FLOW.flow({ w: 800, h: 300 });
  const L = F.terms([['three', '3'], ['x', 'x'], ' ', ['plus', '+'], ' ', ['five', '5'], ' ', ['eq', '='], ' ', ['twenty', '20']], { y: 100, size: 100, center: 400 });
  // at size 100 a digit and an x are 55.6 wide, a sign 58.4, a gap 45: 3·55.6 + 58.4·2 + 111.2 + 4·45 = 574.8
  want(Math.abs(FLOW.widthOf('20', 100) - 111.2) < 1e-9 && Math.abs(L.end - L.start - 574.8) < 1e-6 && Math.abs((L.start + L.end) / 2 - 400) < 1e-6, 'the line: ' + L.start + ' to ' + L.end);
  want(Math.abs(L.left('x') - L.right('three')) < 1e-9 && Math.abs(L.left('plus') - L.right('x') - 45) < 1e-9, 'a term where the last ends, a gap where one is asked: ' + L.left('x') + ' ' + L.left('plus'));
  want(JSON.stringify(L.to('five', 'twenty')) === JSON.stringify([+(L.left('twenty') - L.left('five')).toFixed(2), 0]) && L.to('three', 0, 50)[1] === 50 && Math.abs(L.after('twenty', 2) - L.right('twenty') - 90) < 1e-9, 'the way from one to another: ' + L.to('five', 'twenty'));
  const m = L.add('minus', '−', L.after('twenty'), '#c00');
  want(L.t.minus === m && Math.abs(L.width('minus') - 58.4) < 1e-9 && L.t.five && L.t.x, 'a term added later is the line\'s too');
  F.beat('b', x => { x.reveal(Object.values(L.t), { dur: 0.2 }); x.move(L.t.five, L.to('five', L.after('minus'))); });
  const p = F.build(); want((p.svg.match(/<text/g) || []).length === 7 && p.scene.morphs[p.at.five[0]].motion.kind === 'slide', 'seven words, the five moved');
  let why = ''; try { L.left('nine'); } catch (e) { why = e.message; } want(/no term named nine/.test(why), 'a term not in the line: ' + why);
});

// a pill, two straight sides run smoothly into two round ends, morphing into a turned ring of four curves. Each side's
// handle has no length in the pill, so all the morph's first instant gives it is a trace of the ring's; it used to be
// given the same say as the round end's whole handle, and turned that at once (25 Dec 2026, found by
// tools/measure-blending.mjs: "fix the jump").
const PLAYER = await (async () => { const ctx = { ...CORE, TVF_CORE: CORE, module: { exports: {} }, performance }; ctx.self = ctx; vm.createContext(ctx); vm.runInContext(await readFile(ROOT + 'player/tvf-player.js', 'utf8'), ctx, { filename: 'tvf-player.js' }); return ctx.module.exports; })();
step('a morph that keeps its corners leaves a drawing, and comes to the next, without a jump', () => {
  const k = 4 / 3, h = 4 / 3 * Math.tan(Math.PI / 8), at = (a, r = 1) => [r * Math.cos(a), r * Math.sin(a)], A = [0, 1, 2, 3].map(j => 0.5 + j * TAU / 4 + 0.6);
  const pill = { x: [-2, 2, 2, -2], y: [-1, -1, 1, 1], r: [0, 0, 0, 0], c: [null, [2 + k, -1, 2 + k, 1], null, [-2 - k, 1, -2 - k, -1]] };
  const ring = { x: A.map(a => at(a)[0]), y: A.map(a => at(a)[1]), r: [0, 0, 0, 0], c: A.map((a, j) => { const b = A[(j + 1) % 4], p = at(a), q = at(b); return [p[0] - h * p[1], p[1] + h * p[0], q[0] + h * q[1], q[1] - h * q[0]]; }) };
  for (const keys of [[pill, ring], [ring, pill]]) {
    const S = PLAYER.load({ format: 'tvf-scene', v: 1, loop: 2, items: [{ morph: 0 }], morphs: [{ exact: true, inPlace: true, keys, fill: { color: '#000000', opacity: 1 } }] });
    // (corners and round ends: a straight side's own handles may lie anywhere along it)
    const of = t => { const P = PLAYER.poses(S, t)[0]; return [...P.x, ...P.y, ...P.c.flatMap((c, e) => c && pill.c[e] ? c : [])]; };
    let far = 0, last = of(0), step = 0;
    for (let i = 1; i <= 4000; i++) { const q = of(i / 4000), d = worst(q, (v, j) => v - last[j]); if (d > far) { far = d; step = i / 4000; } last = q; }
    want(far < 0.01, 'the outline moves ' + far.toFixed(3) + ' in a 4,000th of the loop, at ' + step);
  }
});

// a pushed leaf is said once, on the key it was pushed at (26 Dec 2026, "work on pushes that move over time next"): the
// square's other corners stay where they are at every time, a rounded one stays the arc it is, and the push goes to nothing
// at the other key, without a jump at either
step('a push goes from key to key, and the rest of the shape stays as it is', () => {
  const square = { x: [-1, 1, 1, -1], y: [-1, -1, 1, 1], r: [0, 0, 0.3, 0], c: [null, null, null, null] }, bump = Array.from({ length: 7 }, (_, i) => [0, -0.5 * Math.sin(Math.PI * (i + 1) / 8) ** 2]).flat();
  // 64 leaves run an even way round from the first corner, eight of its 8 long (less the round's), so leaf 5 on is the bottom
  const S = PLAYER.load({ format: 'tvf-scene', v: 4, loop: 2, items: [{ morph: 0 }], morphs: [{ exact: true, inPlace: true, push: { n: 64, ...square }, keys: [{}, { p: [[5, ...bump]] }], fill: { color: '#000000', opacity: 1 } }] });
  const at = t => { const P = PLAYER.poses(S, t)[0]; return { x: [...P.x], y: [...P.y], c: P.c.flatMap(c => c || []), r: [...P.r] }; }, low = t => Math.min(...at(t).y);
  for (const t of [0, 0.3, 0.5, 1]) {
    const P = at(t);
    want([[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([x, y]) => P.x.some((v, i) => Math.hypot(v - x, P.y[i] - y) < 1e-9)) && P.r.filter(r => Math.abs(r - 0.3) < 1e-12).length === 1, 'at ' + t + ' a corner is somewhere else: ' + P.x + ' / ' + P.y);
    want(Math.abs(low(t) + 1 + 0.5 * t) < 1e-9, 'at ' + t + ' the push is at ' + low(t));
  }
  for (const [t, u] of [[0, 1e-6], [1, 1 - 1e-6]]) { const A = at(t), B = at(u); want(worst(A.x, (v, i) => v - B.x[i]) + worst(A.y, (v, i) => v - B.y[i]) + worst(A.c, (v, i) => v - B.c[i]) < 1e-5, 'a jump at ' + t); }
});

step('a flow refuses what could not be played, and says which thing', () => {
  const why = fn => { try { const F = FLOW.flow({}); fn(F); F.build(); return ''; } catch (e) { return e.message; } };
  want(/two things called a/.test(why(F => { F.shape('a', sq(0, 0)); F.shape('a', sq(1, 1)); })), 'a name used twice');
  want(/a has no pose 2/.test(why(F => { const a = F.shape('a', [sq(0, 0), sq(1, 1)]); F.beat('b', x => x.go(a, 2)); })), 'a pose that is not there');
  want(/a is shown twice/.test(why(F => { const a = F.shape('a', sq(0, 0)); F.beat('b', x => { x.show(a); x.show(a); }); })), 'shown twice');
  want(/while it is moving/.test(why(F => { const a = F.shape('a', [sq(0, 0), sq(1, 1)]); F.beat('b', x => x.together(() => { x.go(a, 1); x.go(a, 0); })); })), 'two moves at once');
  want(/name c, which is not shown/.test(why(F => { const a = F.shape('a', sq(0, 0)); F.shape('c', sq(1, 1)); F.beat('b', 'A [thing](c).', x => x.show(a)); })), 'words naming what is not shown');
  want(/needs a beat/.test(why(() => {})), 'no beat');
});

if (failures.length) { console.error(`\nunit: ${failures.length} failure(s):\n` + failures.map(f => '  ' + f).join('\n')); process.exit(1); }
console.log('\nunit: no failures');
