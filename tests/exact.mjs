// Smoke test, part "exact": exact shapes: an SVG kept as corners and cubics, the autosave of smooth corners, exact shapes edited and combined.
//
//   node tests/exact.mjs            this part alone (QUICK=1, ONLY='a|b', BASE_URL and SETTLE_MS as for npm test)
//   npm test                         every part, by tests/smoke.mjs
//
// Cut from tests/smoke.mjs (12 Nov 2026) as it stood: the checks and their comments are unchanged. What every
// part needs (the server, the browser, step, the failures and how a run ends) is tests/harness.mjs.

import vm from 'node:vm';
import { begin, readFile } from './harness.mjs';

// AN EXACT SHAPE'S FILE HAS NO LEAVES (TVF §2.9, 25 Dec 2026). Until then the leaves were written below the corners, with
// their check, and files like that are about: this makes one out of today's, with the reader's own leaves, for the checks
// that they still open as they did. (An open line's row was half of them, tagged chord. They said more of each shape as well,
// that it is a curve and closed, that its fill is whole and that it has no line, which go without saying now.)
const { parseTvfText, tvfWhole } = await (async () => { const c = vm.createContext({ module: { exports: {} } }); vm.runInContext(await readFile(new URL('../tvf-reader.js', import.meta.url), 'utf8'), c); return c.module.exports; })();
const blocksOf = text => tvfWhole(text).split(/^(?=TVF )/m); // (each shape in full, one that a file says once and copies too: TVF §2.16)
const solid = b => /^#meta fill:/m.test(b) ? +(b.match(/^#meta fillOpacity:(.*)$/m) || [, 1])[1] : '-'; // how solid its fill is: wholly, where it does not say
const isRow = t => /^-?\d+ -?[\d.]/.test(t);
const withLeaves = text => blocksOf(text).map(b => {
  if (!b.startsWith('TVF 0 ')) return b;
  const s = parseTvfText(b).subpaths[0], open = /#meta exact:line/.test(b), N = s.leafX.length / (open ? 2 : 1), g = Math.PI * (3 - Math.sqrt(5));
  const V = [s.leafX, s.leafY].map(v => Array.from(v.slice(0, N), a => +a.toPrecision(8)));
  const sums = V.flatMap(v => [v.reduce((a, x) => a + x, 0), v.reduce((a, x, k) => a + x * Math.cos(k * g), 0), v.reduce((a, x, k) => a + x * Math.sin(k * g), 0)]);
  const [tags, rest = ''] = b.split(/\n\n/, 2), has = k => tags.includes(`\n#meta ${k}:`);
  const said = tags.trimEnd().replace(/^TVF 0 1 2/, `TVF ${N} 1 2\n#meta type:curve\n#meta closed:${!open}${open ? '\n#meta ends:chord' : ''}`).replace(/\n#meta leafcount:.*/, '')
    .replace(/\n#meta fill:.*/, m => has('fillOpacity') ? m : m + '\n#meta fillOpacity:1.000') + (has('fill') && !has('stroke') && !has('width') ? '\n#meta width:0px' : '');
  return `${said}\n#meta leafsum:${N} ${sums.map(v => +v.toPrecision(12)).join(' ')}\n${V.map(v => Math.floor(Math.log2(Math.max(...v.map(Math.abs)))) + ' ' + v.join(' ')).join('\n')}\n\n${rest}`;
}).join('');

const T = await begin('exact');
const { base, browser, failures } = T;
// Gives a page a file and waits until it is the drawing there, however long that takes on a slow machine, and then a moment for it to settle.
const opened = async (page, id, name, text) => {
  await page.waitForFunction(() => window.__lab && (window.__before = window.__lab.state.subpaths), null, { timeout: 30000 });
  await page.setInputFiles(id, { name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  await page.waitForFunction(() => window.__lab.state.subpaths !== window.__before, null, { timeout: 30000 }); await page.waitForTimeout(300);
};
// Where a step failed, and what its page held then: for one that fails on GitHub's machine and not on another (27 Dec 2026).
const where = async (page, e) => `${(e.stack.match(/exact\.mjs:\d+:\d+/g) || []).join(' < ')}; the page has ` + await page.evaluate(() => {
  const S = window.__lab.state, n = f => S.subpaths.filter(f).length, on = document.activeElement;
  return JSON.stringify({ shapes: S.subpaths.length, exact: n(s => s._lazy), names: [...new Set(S.subpaths.map(s => s.gname).filter(Boolean))], selected: window.__box.selected().length, editing: !!S.editMode, strip: window.__strip.mode, focus: `${on.tagName}#${on.id}`, said: (window.__flashLog || []).slice(-4) });
}).catch(x => 'not answered: ' + x.message.split('\n')[0]);

/* SVG AS EXACT SHAPES (draw.html). An SVG opened arrives as exact shapes: a compound path's
   inner ring a hole (its curve kept: the drawn hole is larger than its corners' polygon), a
   circle as four curve edges, an open stroked path open with its one curve. With the menu's
   switch off it arrives as leaves, as before. The menu's "exact shapes: how to" opens the help
   sheet, and Escape puts it away. */
T.current = 'svg as exact shapes';
{
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[svg exact] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100">'
      + '<path fill="#c84" fill-rule="evenodd" d="M10 10 H90 V90 H10 Z M30 30 C30 20 70 20 70 30 L70 70 L30 70 Z"/>'
      + '<circle cx="150" cy="50" r="40" fill="#48c"/>'
      + '<path fill="none" stroke="#000" d="M200 80 C220 10 260 10 280 80"/></svg>';
    const open = async name => {
      await sp.setInputFiles('#fLoad', { name, mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
      await sp.waitForTimeout(1500);
      await sp.keyboard.press('ControlOrMeta+a');
      await sp.waitForTimeout(300);
      return sp.evaluate(() => window.__box.shapes());
    };
    const got = await open('ring.svg');
    if (got.length !== 3 || got.some(g => !g || !g.exact)) throw new Error('not three exact shapes: ' + JSON.stringify(got.map(g => g && g.exact)));
    const [frame, disc, arch] = got;
    if (frame.holes.length !== 1 || frame.holes[0].n !== 4) throw new Error('the compound path has no four-corner hole');
    const holeDrawn = frame.area - frame.drawn;
    if (!(holeDrawn > frame.holes[0].area * 1.05)) throw new Error('the hole lost its curve: drawn ' + holeDrawn + ' against corners ' + frame.holes[0].area);
    if (disc.curves !== 4 || !disc.smooth) throw new Error('the circle is not four smooth curve edges: ' + JSON.stringify(disc));
    if (!arch.open || arch.curves !== 1) throw new Error('the stroked path is not open with one curve: ' + JSON.stringify(arch));
    await sp.evaluate(() => { const t = document.getElementById('tSvgExact'); t.checked = false; t.dispatchEvent(new Event('change')); });
    const off = await open('ring2.svg');
    if (off.some(g => g && g.exact)) throw new Error('with the switch off the SVG still arrived exact');
    await sp.evaluate(() => document.getElementById('bExactHelp').click());
    await sp.waitForTimeout(300);
    if (!(await sp.evaluate(() => document.getElementById('exactHelpPop').classList.contains('open')))) throw new Error('the help sheet did not open');
    await sp.keyboard.press('Escape');
    await sp.waitForTimeout(200);
    if (await sp.evaluate(() => document.getElementById('exactHelpPop').classList.contains('open'))) throw new Error('Escape left the help sheet open');
    // a hole of two curves (as an SVG's half-turns arrive) goes out to a .tvf and comes back
    await sp.evaluate(() => { const t = document.getElementById('tSvgExact'); t.checked = true; t.dispatchEvent(new Event('change')); });
    const donut = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill-rule="evenodd" fill="#48c" d="M10 50 C10 0 90 0 90 50 C90 100 10 100 10 50 Z M35 50 C35 30 65 30 65 50 C65 70 35 70 35 50 Z"/></svg>';
    await sp.setInputFiles('#fLoad', { name: 'donut.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(donut) });
    await sp.waitForTimeout(1200);
    await sp.keyboard.press('ControlOrMeta+a'); await sp.waitForTimeout(300);
    const d0 = await sp.evaluate(() => window.__box.shapes());
    if (d0.length !== 1 || d0[0].holes.length !== 1 || d0[0].holes[0].n !== 2) throw new Error('the donut did not arrive with its two-curve hole: ' + JSON.stringify(d0));
    const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(() => document.getElementById('bSaveTvf').click())]);
    await sp.setInputFiles('#fLoadTvf', { name: 'donut.tvf', mimeType: 'text/plain', buffer: await readFile(await dl.path()) });
    await sp.waitForTimeout(1000);
    await sp.keyboard.press('ControlOrMeta+a'); await sp.waitForTimeout(300);
    const d1 = await sp.evaluate(() => window.__box.shapes());
    if (d1.length !== 1 || !d1[0].exact || d1[0].holes.length !== 1) throw new Error('the two-curve hole was lost on the way through a .tvf: ' + JSON.stringify(d1));
  } catch (e){
    failures.push(`[svg exact] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} svg as exact shapes, and the help sheet`);
  await sp.close();
}

/* AN OPEN CURVE IS SAVED WITH ITS TAG (TVF §2.11). A line is written as half its leaves and `ends:chord`, comes
   back exact, and holds one leaf count with the closed shape beside it (the loader asks for one). Without its
   corners it opens as leaves and is saved again word for word. Leaves that run out and back evenly are `mirror`,
   as a line saved before the tag was; with one of them moved it is a closed shape, and says so. */
T.current = 'open curves saved';
{
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[open curves saved] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const load = async text => { await sp.setInputFiles('#fLoadTvf', { name: 'open.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) }); await sp.waitForTimeout(800); };
    const save = async () => {
      const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(() => document.getElementById('bSaveTvf').click())]);
      return readFile(await dl.path(), 'utf8');
    };
    const drawn = () => sp.evaluate(() => { const b = window.__box; b.select([0, 1, 2, 3]); return JSON.stringify(b.shapes().map(s => s && [s.exact, s.open, s.n, s.curves, s.w, s.h].map(v => typeof v === 'number' ? +v.toFixed(5) : v))); });
    const blocks = text => text.split(/^(?=TVF )/m).map(b => ({ n: +b.split(' ')[1], ends: (b.match(/#meta ends:(\w+)/) || [])[1], closed: /#meta (closed:true|exact:polygon)/.test(b), rows: b.split('\n').filter(isRow).map(l => l.split(' ').map(Number).join(' ')) }));
    await sp.setInputFiles('#fLoad', { name: 'open.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200">'
      + '<path fill="none" stroke="#000" d="M10 10 L290 40"/><path fill="none" stroke="#000" d="M10 90 L60 50 L110 90 L160 50"/>'
      + '<path fill="none" stroke="#000" d="M200 80 C220 10 260 150 280 80"/><path fill="#48c" d="M40 120 H140 V190 H40 Z"/></svg>') });
    await sp.waitForTimeout(1200);
    const was = await drawn(), now = await save(), said = blocks(now);
    if (said.length !== 4 || said.some(b => b.n || b.ends || b.rows.length) || said.map(b => b.closed).join() !== 'false,false,false,true' || /leafsum|channels|range/.test(now)) throw new Error('saved by their corners, the four say: ' + JSON.stringify(said.map(b => [b.n, b.ends, b.closed, b.rows.length])));
    await load(now);
    if ((await drawn()) !== was) throw new Error('the lines did not come back as they were: ' + was + ' ' + await drawn());
    if ((await save()).replace(/#meta source:.*/g, '') !== now.replace(/#meta source:.*/g, '')) throw new Error('opened and saved again, the file changed');
    const text = withLeaves(now), B = blocks(text);
    if (B.map(b => b.ends || 'none').join() !== 'chord,chord,chord,none' || B.slice(0, 3).some(b => 2 * b.n !== B[3].n)) throw new Error('the file as it was written before: ' + JSON.stringify(B.map(b => [b.n, b.ends])));
    await load(text);
    if ((await drawn()) !== was) throw new Error('with their leaves as well, the lines did not come back as they were: ' + was + ' ' + await drawn());
    const bare = text.replace(/#meta (exact|corners|curves|smooth|leafsum):.*\n/g, '');
    await load(bare);
    const again = blocks(await save());
    if (JSON.stringify(again.map(b => [b.n, b.ends, b.rows])) !== JSON.stringify(B.map(b => [b.n, b.ends, b.rows]))) throw new Error('opened as leaves and saved again, the file changed: ' + JSON.stringify(again.map(b => [b.n, b.ends])));
    const even = Array.from({ length: 64 }, (_, k) => { const u = (Math.min(k, 63 - k) + 0.5) / 32; return [u - 0.5, u * u]; });
    const old = L => 'TVF 64 1 2\n#meta closed:true\n0 ' + L.map(p => p[0]).join(' ') + '\n0 ' + L.map(p => p[1]).join(' ') + '\n';
    await load(old(even));
    const [m] = blocks(await save());
    if (m.ends !== 'mirror' || m.n !== 32 || m.closed) throw new Error('a line saved before the tag: ' + JSON.stringify([m.n, m.ends, m.closed]));
    even[40] = [even[40][0], even[40][1] + 0.1];
    await load(old(even));
    const [c] = blocks(await save());
    if (c.ends || c.n !== 64 || !c.closed) throw new Error('a line pulled open is still saved as open: ' + JSON.stringify([c.n, c.ends, c.closed]));
    // One curve that closes on its own start is a single corner, which no reader makes a shape of: it is opened as two,
    // cut at its middle (until 25 Dec 2026 its leaves were all at the corner, and the shape was gone on opening).
    await sp.setInputFiles('#fLoad', { name: 'loop.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#48c" d="M50 90 C-20 10 120 10 50 90 Z"/><path fill="#c84" d="M5 5H20V20H5Z"/></svg>') });
    await sp.waitForTimeout(1200);
    const loop = await save(), [L, Q] = parseTvfText(loop).subpaths.map(s => [s.leafX, s.leafY].map(v => Math.max(...v) - Math.min(...v)));
    if (blocks(loop).map(b => b.n).join() !== '0,0' || Math.abs(L[0] / Q[0] - 40.4 / 15) > 0.1 || Math.abs(L[1] / Q[1] - 60 / 15) > 0.1)
      throw new Error('a loop of one curve: ' + JSON.stringify([blocks(loop).map(b => b.n), L, Q]));
  } catch (e){
    failures.push(`[open curves saved] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} an open curve is saved with its tag`);
  await sp.close();
}

/* A BIG DRAWING OPENS EXACT TOO (25 Dec 2026, Tom: "Work on the 150-shape limit next"). Past 150 shapes a file used to
   open as leaves. One of 204: all of them exact, what the file hides left out, what a gradient of one stop fills in
   that stop's colour, a colour's own see-through kept, no outline of the editor's own on a shape that has only a fill; a loop of one curve
   comes through an undo; the autosave gives the same drawing back, and so does the .tvf. Then a file of leaves whose
   shapes have different numbers of them, which was refused. */
T.current = 'a big drawing';
{
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[a big drawing] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const get = async id => { const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(id => document.getElementById(id).click(), id)]); return readFile(await dl.path(), 'utf8'); };
    const save = () => get('bSaveTvf').then(t => t.replace(/#meta source:.*\n/g, ''));
    const open = async text => { await sp.setInputFiles('#fLoadTvf', { name: 'big.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) }); await sp.waitForTimeout(800); };
    const petal = (x, y) => `<path fill="#48c" d="M${x} ${y} C${x + 8} ${y - 8} ${x + 16} ${y + 8} ${x + 16} ${y + 16} L${x} ${y + 16} Z"/>`;
    await sp.setInputFiles('#fLoad', { name: 'big.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><style>.off{display:none}</style>'
      + '<defs><linearGradient id="g"><stop stop-color="red"/></linearGradient></defs><g class="off"><rect width="400" height="260"/></g><rect width="400" height="260" visibility="hidden"/>'
      + '<path fill="#c84" d="M50 255 C10 205 90 205 50 255 Z"/><rect x="100" y="220" width="30" height="30" fill="rgba(0,0,255,.4)"/><rect x="150" y="220" width="30" height="30" fill="url(#g)"/>'
      + '<path fill="none" stroke="#0a0" stroke-width="3" d="M200 250 L300 220"/>' + Array.from({ length: 200 }, (_, i) => petal(5 + 20 * (i % 20), 10 + 20 * Math.floor(i / 20))).join('') + '</svg>') });
    await sp.waitForTimeout(1500);
    const now = await save(), B = blocksOf(now), svg = await get('bExportSvg'), P = svg.match(/<path [^>]*>/g) || [];
    if ((now.match(/^TVF /gm) || []).length !== 6 || (now.match(/^#meta original:/gm) || []).length !== 1) throw new Error('200 petals of one shape and four others are ' + (now.match(/^TVF /gm) || []).length + ' documents'); // the petal once, and its copies (TVF §2.16)
    if (B.length !== 204 || B.some(b => !b.startsWith('TVF 0 1 2') || b.split('\n').some(isRow))) throw new Error(`of 204 shapes, ${B.length} were saved, ${B.filter(b => b.startsWith('TVF 0 ')).length} by their corners`);
    if (!/#meta fillOpacity:0?\.40*\b/.test(B[1]) || !/#meta fill:#ff0000\n/.test(B[2] + '\n') || /#meta gradient:/.test(B[2])) throw new Error('a see-through colour and a gradient of one stop: ' + JSON.stringify([B[1], B[2]].map(b => b.match(/#meta fill.*/g))));
    if (P.length !== 204 || P.filter(p => /fill="#48c"|fill="#4488cc"/.test(p) && /stroke="none"/.test(p)).length !== 200 || !/stroke="#00aa00"/.test(P[3])) throw new Error('the picture: ' + P.length + ' paths, ' + P[3] + ' ' + P[4]);
    await sp.evaluate(() => window.__box.select([0]));
    await sp.keyboard.press(',');
    await sp.waitForTimeout(200);
    if ((await save()) === now) throw new Error('the loop was not turned');
    await sp.keyboard.press('ControlOrMeta+z');
    await sp.waitForTimeout(200);
    if ((await save()) !== now) throw new Error('an undo did not give the drawing back');
    await sp.waitForFunction(() => ((localStorage.getItem('tangent.scene.v1') || '').match(/"lz":[23]/g) || []).length === 204, null, { timeout: 15000 });
    await sp.reload({ waitUntil: 'load' });
    await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await sp.waitForTimeout(800);
    // the autosave keeps corners to seven figures, and a reload writes the page's own pen on the one shape with no line
    const near = (a, b) => { const [A, C] = [a, b].map(q => tvfWhole(q).split(/[\s:,]+/)); return A.length === C.length && A.every((w, i) => w === C[i] || Math.abs(w - C[i]) < 2.1e-6); }; // (a petal's corners and its place rounded each by itself)
    if (!near((await save()).replace('#meta width:0.6px\n', ''), now)) throw new Error('a reload did not give the drawing back');
    await open(now);
    if ((await save()) !== now) throw new Error('the .tvf did not give the drawing back');
    await sp.evaluate(() => document.getElementById('bArrange').click()); // onto a grid, each with its caption
    await sp.waitForTimeout(300);
    const kept = await sp.evaluate(() => (window.__box.select(window.__box.held().map((_, i) => i)), window.__box.shapes()).filter(s => s && s.exact).length);
    if (kept !== 204) throw new Error(`arranged on a grid, ${kept} of 204 shapes were still exact`);
    const ring = (n, r) => { const a = Array.from({ length: n }, (_, k) => (k + 0.5) * 2 * Math.PI / n), row = f => '0 ' + a.map(t => (r * f(t)).toFixed(6)).join(' '); return `TVF ${n} 1 2\n#meta closed:true\n${row(Math.cos)}\n${row(Math.sin)}\n`; };
    await open([ring(64, 0.8), ring(256, 0.5), 'TVF 0 1 2\n#meta exact:polygon\n#meta corners:0 0 0.2 0 0.2 0.2\n#meta leafcount:128\n'].join('\n# --- next subpath ---\n'));
    const mixed = blocksOf(await save()).map(b => +b.split(' ')[1]).join();
    if (mixed !== '64,256,0') throw new Error('shapes with 64 leaves, 256 and corners alone came back as ' + mixed);
  } catch (e){
    failures.push(`[a big drawing] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a big drawing opens, is saved and comes back exact`);
  await sp.close();
}

/* GRADIENTS (25 Dec 2026, Tom: "Work on gradients next"). A shape a gradient filled came in with no fill. It has the
   gradient now: a linear one in the shape's own box, one that takes its stops from it and is round, off its centre, in a
   group that leans, a hard step, a stop part see-through, repeats; one that is not there gives the colour written after it, a
   pattern no fill, and a line drawn with one has its middle colour for a reader that
   knows no more (GRADIENTS ALONG LINES, below). The picture saved is the picture opened; a turn takes the
   gradient with the shape; an undo, a reload and the .tvf give it back, and a reader that does not know the tag has the
   middle colour. A shape made of leaves keeps its own, in its file too. */
T.current = 'gradients';
{
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[gradients] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const get = async id => { const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(id => document.getElementById(id).click(), id)]); return readFile(await dl.path(), 'utf8'); };
    const save = () => get('bSaveTvf').then(t => t.replace(/#meta source:.*\n/g, ''));
    const tag = (b, k) => (b.match(new RegExp(`^#meta ${k}:(.*)$`, 'm')) || [])[1] || '-';
    const file = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><defs><linearGradient id="a"><stop stop-color="red"/><stop offset=".5" stop-color="gold" stop-opacity=".4"/><stop offset=".5" stop-color="#0af"/><stop offset="1" stop-color="#008"/></linearGradient>'
      + '<radialGradient id="r" href="#a" gradientUnits="userSpaceOnUse" cx="50" cy="75" r="14" fx="44" fy="72" gradientTransform="translate(50 75) scale(1.5 1) translate(-50 -75)" spreadMethod="repeat"/><pattern id="p" width="9" height="9"><rect width="4" height="4"/></pattern></defs>'
      + '<path d="M10 10H90V40H10Z" fill="url(#a)"/><g transform="rotate(20 50 75)"><path d="M20 60H80V90H20Z" fill="url(#r)"/></g><path d="M110 10H150V40H110Z" fill="url(#none) #00aa00"/><path d="M160 10H190V40H160Z" fill="url(#p)" stroke="#123456"/><path d="M110 60H190V90H110Z" fill="none" stroke="url(#a)" stroke-width="6"/></svg>';
    await sp.setInputFiles('#fLoad', { name: 'g.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(file) });
    await sp.waitForTimeout(1000);
    const now = await save(), B = blocksOf(now), G = B.map(b => tag(b, 'gradient'));
    if (B.length !== 5 || !/^linear .* \| 0 #ff0000, 0\.5 #ffd700 0\.4, 0\.5 #00aaff, 1 #000088$/.test(G[0]) || !/^radial .* focus .* \| /.test(G[1]) || G.slice(2).join() !== '-,-,-') throw new Error('the tags: ' + G.join(' // '));
    if (!/^#[0-9a-f]{6}$/.test(tag(B[0], 'fill')) || tag(B[2], 'fill') !== '#00aa00' || tag(B[3], 'fill') !== '-' || tag(B[4], 'fill') !== '-' || !/^#[0-9a-f]{6}$/.test(tag(B[4], 'stroke'))) throw new Error('the colours: ' + B.map(b => tag(b, 'fill') + ' ' + tag(b, 'stroke')).join(' // '));
    // the two filled shapes, as the file draws them and as the page's own svg does: the share of the picture that differs
    const apart = (a, b) => sp.evaluate(async pair => {
      const D = await Promise.all(pair.map(async s => {
        const d = new DOMParser().parseFromString(s, 'image/svg+xml').documentElement, P = [...d.querySelectorAll('path')];
        P.forEach((p, i) => i < 2 ? p.setAttribute('stroke', 'none') : p.remove());
        document.body.append(d); const q = P.slice(0, 2).map(p => { const m = d.getScreenCTM().inverse().multiply(p.getScreenCTM()), b = p.getBBox(); return [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m)); }).flat(); d.remove();
        const X = q.map(p => p.x), Y = q.map(p => p.y), x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x, h = Math.max(...Y) - y;
        d.setAttribute('viewBox', [x, y, w, h].join(' ')); d.setAttribute('width', 400); d.setAttribute('height', 400 * h / w);
        const im = new Image(); im.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(d)], { type: 'image/svg+xml' })); await im.decode();
        const c = document.createElement('canvas'); c.width = 400; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 400); g.drawImage(im, 0, 0, 400, 400); return g.getImageData(0, 0, 400, 400).data;
      }));
      let n = 0; for (let i = 0; i < D[0].length; i += 4) if (Math.abs(D[0][i] - D[1][i]) + Math.abs(D[0][i + 1] - D[1][i + 1]) + Math.abs(D[0][i + 2] - D[1][i + 2]) > 60) n++;
      return n / 160000;
    }, [a, b]);
    const svg = await get('bExportSvg'), d = await apart(file, svg);
    if (!(d < 0.01)) throw new Error('the picture saved is off in ' + (100 * d).toFixed(1) + '% of it');
    // turned: the gradient still runs from its first corner to its second
    await sp.evaluate(() => window.__box.select([0]));
    await sp.keyboard.press(',');
    await sp.waitForTimeout(200);
    const T1 = blocksOf(await save())[0], c = tag(T1, 'corners').split(' ').map(Number), g = tag(T1, 'gradient').split(' ').slice(1, 5).map(Number);
    if (T1 === B[0] || !(g.length === 4) || g.some((v, i) => Math.abs(v - c[i]) > 1e-6)) throw new Error('turned: ' + JSON.stringify([c, g]));
    await sp.keyboard.press('ControlOrMeta+z');
    await sp.waitForTimeout(200);
    if ((await save()) !== now) throw new Error('an undo did not give the drawing back');
    await sp.evaluate(() => window.__box.select([]));
    await sp.waitForTimeout(1500);
    await sp.reload({ waitUntil: 'load' });
    await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await sp.waitForTimeout(600);
    const back = await apart(svg, await get('bExportSvg'));
    if (!(back < 0.002) || blocksOf(await save()).map(b => tag(b, 'gradient').replace(/^(\w+) .*\|/, '$1 |')).join() !== G.map(s => s.replace(/^(\w+) .*\|/, '$1 |')).join()) throw new Error('a reload changed it: ' + (100 * back).toFixed(1) + '%');
    const open = async text => { await sp.setInputFiles('#fLoadTvf', { name: 'g.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) }); await sp.waitForTimeout(800); };
    await open(now);
    if ((await save()) !== now) throw new Error('the .tvf did not give the drawing back');
    // and beside leaves
    const ring = Array.from({ length: 64 }, (_, k) => (k + 0.5) * Math.PI / 32), row = f => '0 ' + ring.map(t => (0.5 * f(t)).toFixed(6)).join(' ');
    await open(`TVF 64 1 2\n#meta closed:true\n#meta fill:#804080\n#meta gradient:linear -0.5 0 0.5 0 | 0 #ff0000, 1 #0000ff\n${row(Math.cos)}\n${row(Math.sin)}\n`);
    const leaf = blocksOf(await save())[0];
    if (!/^linear -0\.5\d* \S+ 0\.5\d* \S+ \| 0 #ff0000, 1 #0000ff$/.test(tag(leaf, 'gradient')) || !leaf.startsWith('TVF 64 ')) throw new Error('beside leaves: ' + tag(leaf, 'gradient'));
  } catch (e){
    failures.push(`[gradients] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a file's gradients are kept`);
  await sp.close();
}
/* TEXTURES (27 Dec 2026, Tom: "start with the texture fills, then the ball"). A shape is given a texture, sized, turned and
   pushed. What the page draws of a tile is what the curve library's kernel says is between its points, and it asks for no sine
   to say it; the same drawing four times as large has the same picture in it; the saved SVG looks as the page does; an undo, a reload, the .tvf and the
   SVG opened again give it back; and a texture whose text is not one leaves the shape its colour. */
T.current = 'textures';
{
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[textures] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 300);
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const get = async id => { const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(id => document.getElementById(id).click(), id)]); return readFile(await dl.path(), 'utf8'); };
    const save = () => get('bSaveTvf').then(t => t.replace(/#meta source:.*\n/g, ''));
    const said = t => (t.match(/^#meta gradient:.*$/mg) || []).map(q => q.slice(15)), map = q => q.split(' ').slice(1, 7).map(Number), tile = q => q.split(' ')[8];
    const count = n => sp.waitForFunction(n => window.__lab.state.subpaths.length === n, n, { timeout: 15000 });
    const open = async (id, name, text) => { await sp.evaluate(() => { window.__lab.state.subpaths.length = 0; }); await sp.setInputFiles(id, { name, mimeType: 'text/plain', buffer: Buffer.from(text) }); await count(2); await sp.waitForTimeout(400); };
    await open('#fLoad', 'x.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 100"><path d="M10 10H90V90H10Z" fill="#3a7bd5"/><circle cx="160" cy="50" r="40" fill="#b08a50"/></svg>');
    const wear = async (i, name) => { await sp.evaluate(i => window.__box.select([i]), i); await sp.evaluate(n => document.querySelector(`#spFillGrid [data-i="${n}"]`).click(), name); };
    await wear(0, 'wood'); await wear(1, 'clouds');
    const A = await save(), a = said(A);
    if (a.length !== 2 || !a.every(q => /^texture( [-\d.e]+){6} 32x32 [0-9a-f]{2048} \| 0 #[0-9a-f]{6}, 0\.55 #[0-9a-f]{6}, 1 #[0-9a-f]{6}$/.test(q))) throw new Error('the tags: ' + a.map(q => q.slice(0, 120)));
    // the picture in the saved SVG against the library's kernel, with every sine counted
    const svg = await get('bExportSvg');
    const off = await sp.evaluate(async ([svg, lines]) => {
      const d = new DOMParser().parseFromString(svg, 'image/svg+xml'), out = [];
      for (const line of lines) {
        const hex = line.split(' ')[8], im = new Image(), P = [...d.querySelectorAll('pattern')].find(p => p.getAttribute('data-texture').includes(hex));
        im.src = P.querySelector('image').getAttribute('href'); await im.decode();
        const n = +P.getAttribute('width'), b = (im.width - n) / 2, c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }), g = c.getContext('2d'); g.drawImage(im, 0, 0); const px = g.getImageData(b, b, n, n).data;
        const v = Array.from({ length: 1024 }, (_, i) => parseInt(hex.substr(2 * i, 2), 16)), K = u => { const s = Math.sin(Math.PI * u); return Math.abs(s) < 1e-12 ? 1 : Math.sin(32 * Math.PI * u) / (32 * Math.tan(Math.PI * u)); };
        const S = line.split('| ')[1].split(', ').map(q => q.split(' ')).map(([u, c]) => [+u, ...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))]);
        let worst = 0;
        for (let q = 0; q < 400; q++) { const x = (q * 37) % n, y = (q * 71 + 13) % n; let s = 0; for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) s += v[32 * j + i] * K((x + 0.5) / n - (i + 0.5) / 32) * K((y + 0.5) / n - (j + 0.5) / 32);
          const u = Math.max(0, Math.min(1, s / 255)), k = u < S[1][0] ? 0 : 1, f = (u - S[k][0]) / (S[k + 1][0] - S[k][0]); for (let i = 0; i < 3; i++) worst = Math.max(worst, Math.abs(px[4 * (n * y + x) + i] - (S[k][i + 1] + f * (S[k + 1][i + 1] - S[k][i + 1])))); }
        out.push(worst);
      }
      return out;
    }, [svg, a]);
    if (!off.every(v => v <= 2.5)) throw new Error('between its points, in colours of 255: ' + off);
    // the page's own picture and the saved SVG's; edges aside
    const looks = () => sp.evaluate(async svg => {
      const q = window.__lab.state.subpaths.map(sp => sp.fill.grad), d = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement, n = 200, out = [];
      const M = [...d.querySelectorAll('pattern')].map(p => p.outerHTML);
      for (let i = 0; i < q.length; i++) {
        const c = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = c.getContext('2d'), G = q[i], k = n / 2 / Math.hypot(G.m[0], G.m[1]); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.beginPath(); g.rect(0, 0, n, n);
        window.__lab.gradPour(g, G, [G.m[0] * k, -G.m[1] * k, G.m[2] * k, -G.m[3] * k, n / 2, n / 2]);
        const P = M.find(p => p.includes(window.__lab.texHex(G.tex))).replace(/patternTransform="[^"]*"/, () => { const w = +/width="(\d+)"/.exec(M[0])[1]; return `patternTransform="matrix(${[G.m[0] * k / w, -G.m[1] * k / w, G.m[2] * k / w, -G.m[3] * k / w, n / 2, n / 2].join(' ')})"`; }), id = /id="([^"]+)"/.exec(P)[1];
        const im = new Image(); im.src = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}">${P}<rect width="${n}" height="${n}" fill="url(#${id})"/></svg>`], { type: 'image/svg+xml' })); await im.decode();
        const e = Object.assign(document.createElement('canvas'), { width: n, height: n }), h = e.getContext('2d'); h.drawImage(im, 0, 0);
        const A = g.getImageData(0, 0, n, n).data, B = h.getImageData(0, 0, n, n).data; let s = 0, top = 0; for (let j = 0; j < A.length; j++) { const v = Math.abs(A[j] - B[j]); s += v; top = Math.max(top, v); } out.push(+(s / A.length).toFixed(2), top);
      }
      return out;
    }, svg);
    const L = await looks();
    if (!(L[0] < 2 && L[2] < 2 && L[1] < 30 && L[3] < 30)) throw new Error('the page and its SVG, in colours of 255, on average and at worst: ' + L);
    // four times as large: nothing but the maps change, and what is drawn is the same to the last pixel
    const four = await sp.evaluate(() => { const L = window.__lab, G = L.state.subpaths[0].fill.grad, n = 256, one = (k, z) => { const c = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = c.getContext('2d'); g.scale(z, z); g.beginPath(); g.rect(0, 0, n / z, n / z); const s = 128 * k; L.gradPour(g, L.gradMoved(Object.assign({}, G, { m: [32, 0, 0, 32, 0, 0] }), [k, 0, 0, k, 0, 0]), [32 * k, 0, 0, 32 * k, 0, 0]); return g.getImageData(0, 0, n, n).data; };
      const p = one(1, 4), q = one(4, 1); let d = 0; for (let i = 0; i < p.length; i++) d = Math.max(d, Math.abs(p[i] - q[i])); return d; });
    if (four !== 0) throw new Error('four times as large it is off by ' + four);
    // no sine is asked for, however it is drawn
    const calls = await sp.evaluate(() => { let n = 0; const was = {}; for (const k of ['sin', 'cos', 'tan', 'atan', 'atan2']) { was[k] = Math[k]; Math[k] = (...v) => { n++; return was[k](...v); }; } try { const v = window.__lab.texMade(16, 8, Array.from({ length: 128 }, (_, i) => i * 37 % 256)); window.__lab.texField(v, 512, 256); window.__lab.texPushed(v, 0.4, 0.4, 0.1, 0.05); } finally { Object.assign(Math, was); } return n; });
    if (calls) throw new Error(calls + ' sines');
    // sized, turned and pushed, by hand
    await sp.evaluate(() => window.__box.select([0]));
    await sp.click('#bStyle'); await sp.evaluate(() => document.querySelector('.strip-more').click());
    await sp.waitForSelector('#spTexPush', { state: 'visible' });
    const slide = (id, v) => sp.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); }, [id, v]);
    await slide('spTexSize', 1); const B = said(await save())[0], big = map(B), m0 = map(a[0]);
    if (Math.abs(big[0] / m0[0] - 2) > 1e-6 || Math.abs(big[3] / m0[3] - 2) > 1e-6 || tile(B) !== tile(a[0])) throw new Error('twice the size: ' + say([m0, big]));
    await slide('spTexTurn', 1); const C = map(said(await save())[0]);
    if (Math.abs(C[0]) > 1e-9 || Math.abs(Math.abs(C[1]) - Math.abs(big[0])) > 1e-6) throw new Error('a quarter turn: ' + say([big, C]));
    const box = await sp.locator('#spTexPush').boundingBox();
    await sp.mouse.move(box.x + 0.5 * box.width, box.y + 0.4 * box.height); await sp.mouse.down(); await sp.mouse.move(box.x + 0.5 * box.width, box.y + 0.5 * box.height, { steps: 5 }); await sp.mouse.up();
    const D = await save(), was = tile(a[0]), now = tile(said(D)[0]), moved = Array.from({ length: 1024 }, (_, i) => was.substr(2 * i, 2) !== now.substr(2 * i, 2) ? i : -1).filter(i => i >= 0);
    if (moved.length < 40 || moved.length > 260 || tile(said(D)[1]) !== tile(a[1])) throw new Error('a push moved ' + moved.length + ' of its points');
    /* ON THE BALL (28 Dec 2026, Tom: "Put textures on the ball"). The button opens ball.html with the texture in its address. Seen from above, about the
       middle, the ball is the shape as it is drawn, sized, turned and pushed; nowhere on it is there a seam; no sine is called; an address that is no texture is left alone. */
    const [bp] = await Promise.all([sp.context().waitForEvent('page'), sp.click('#spTexBall')]);
    bp.on('pageerror', e => failures.push(`[textures] the ball: ${e.message}`));
    await bp.waitForFunction(() => window.__ball, null, { timeout: 20000 });
    const AT = Array.from({ length: 400 }, (_, i) => [(i % 20 - 9.5) / 32, (Math.floor(i / 20) - 9.5) / 32]);  // right and down of the middle, in radii
    const drawn = await sp.evaluate(AT => { const L = window.__lab, { m, tex } = L.state.subpaths[0].fill.grad, b = L.boxOfIndices([0]), r = (b.maxx - b.minx) / 2, d = m[0] * m[3] - m[1] * m[2], n = 1024, F = L.texField(tex, n, n);
      return AT.map(([a, c]) => { const x = (b.minx + b.maxx) / 2 + a * r - m[4], y = (b.miny + b.maxy) / 2 - c * r - m[5], at = v => Math.floor((v - Math.floor(v)) * n) % n; return F[at((m[0] * y - m[1] * x) / d) * n + at((m[3] * x - m[2] * y) / d)]; }); }, AT);
    const ball = await bp.evaluate(AT => { const B = window.__ball; let n = 0; const was = {}; for (const k of ['sin', 'cos', 'tan', 'atan', 'atan2']) { was[k] = Math[k]; Math[k] = (...v) => { n++; return was[k](...v); }; }
      const own = B.ownFrom(location.hash), at = B.laid(own); Object.assign(Math, was);
      const wild = (() => { let q = 5; const r = () => (q = q * 16807 % 2147483647) / 2147483647 * 2 - 1; let most = 0; for (let i = 0; i < 20000; i++) { const p = [r(), r(), r()], l = Math.hypot(...p), e = p.map(v => v / l + 0.002 * r()); most = Math.max(most, Math.abs(at(...p) - at(...e))); } return most; })();
      return { first: B.SKINS[0].name, got: AT.map(([a, c]) => 255 * at(a, Math.sqrt(1 - a * a - c * c), c)), n, wild, bad: ['', '#t=33x32.00.1,0,0,1,0,0..0:000000:1', location.hash.replace(/x32\./, 'x16.'), location.hash.replace(/[0-9a-f]{6}:1$/, 'red:1')].map(h => B.ownFrom(h)) }; }, AT);
    const out = Math.max(...drawn.map((v, i) => Math.abs(v - ball.got[i])));
    if (ball.first !== 'yours' || !(out < 5)) throw new Error('the ball from above is not the shape, out by ' + out + ' of 255');
    if (ball.wild > 0.12 || ball.n || ball.bad.some(v => v)) throw new Error('the ball: ' + say({ ...ball, got: 0 }));
    await bp.focus('#c'); await bp.keyboard.press('ArrowRight'); await bp.waitForFunction(() => window.__ball.ball.x > 0.3 && Math.abs(window.__ball.turn[3]) > 0.1, null, { timeout: 10000 }); // and it rolls
    console.log('     on the ball: from above, out by ' + out.toFixed(1) + ' of 255 at worst; between near places, ' + ball.wild.toFixed(3));
    await bp.close();
    for (let i = 0; i < 3; i++) await sp.evaluate(() => document.getElementById('bUndo').click());
    if (await save() !== A) throw new Error('three undos did not give the drawing back');
    for (let i = 0; i < 3; i++) await sp.evaluate(() => document.getElementById('bRedo').click());
    if (await save() !== D) throw new Error('three redos did not give the push back');
    // kept: the autosave, the .tvf and the svg
    const same = async (what, near) => { const q = said(await save()), r = said(D); if (q.length !== 2 || q.some((v, i) => tile(v) !== tile(r[i]) || (near ? 0 : map(v).some((n, j) => Math.abs(n - map(r[i])[j]) > 1e-6)))) throw new Error(what + ': ' + q.map(v => v.slice(0, 90))); };
    await sp.evaluate(() => window.__box.select([])); await sp.waitForTimeout(1500); await sp.reload({ waitUntil: 'load' }); await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await count(2);
    await same('a reload');
    const saved = await get('bExportSvg');
    await open('#fLoadTvf', 'x.tvf', D); await same('the .tvf');
    await open('#fLoad', 'x.svg', saved); await same('the svg', true);
    await open('#fLoadTvf', 'x.tvf', D.replace(/32x32/g, '33x32')); if (said(await save()).length || !/^#meta fill:#[0-9a-f]{6}$/m.test(await save())) throw new Error('a text that is no texture was read as one');
  } catch (e){
    failures.push(`[textures] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} textures: the kernel's between the points, with no sine; any size; pushed; and kept`);
  await sp.close();
}

/* GRADIENTS ALONG LINES (26 Dec 2026, Tom: "yes, work on line gradients next"). A line drawn with a gradient came in as one
   colour. It has the gradient now: a hard step round a box, an oval one that leans round a curve that is filled with another,
   one along a dashed line in a group that leans, one with a part see-through on a bent line. The page's own picture and the svg
   saved are the picture opened, as opened and after a turn and a resize, which made a line thinner twice over on the page; the
   colour and the strength beside the tag are for a reader that does not know it; an undo, a reload and the .tvf give it back,
   a shape made of leaves keeps it, and a colour set by hand is the line's own. */
T.current = 'gradients along lines';
{
  const sp = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  sp.on('pageerror', e => failures.push(`[gradients along lines] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    const ready = async () => { await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await sp.waitForTimeout(600); };
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await ready();
    const get = async id => { const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(id => document.getElementById(id).click(), id)]); return readFile(await dl.path(), 'utf8'); };
    const save = () => get('bSaveTvf').then(t => t.replace(/#meta source:.*\n/g, ''));
    const tag = (b, k) => (b.match(new RegExp(`^#meta ${k}:(.*)$`, 'm')) || [])[1] || '-', tags = (t, k) => blocksOf(t).map(b => tag(b, k));
    const file = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="a"><stop stop-color="#e00"/><stop offset=".5" stop-color="#fc0"/><stop offset=".5" stop-color="#0af"/><stop offset="1" stop-color="#008"/></linearGradient>'
      + '<radialGradient id="r" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" fx=".3" fy="-.2" gradientTransform="translate(300 60) rotate(35) scale(90 28)"><stop stop-color="#fff"/><stop offset=".5" stop-color="#0a4"/><stop offset="1" stop-color="#204"/></radialGradient>'
      + '<linearGradient id="u" gradientUnits="userSpaceOnUse" x1="200" y1="170" x2="380" y2="280"><stop stop-color="#f60"/><stop offset="1" stop-color="#06f" stop-opacity=".2"/></linearGradient></defs>'
      + '<path fill="#ffe" stroke="url(#a)" stroke-width="14" d="M20 20H150V100H20z"/><path fill="url(#a)" stroke="url(#r)" stroke-width="16" d="M230 60C230 10 370 10 370 60C370 110 230 110 230 60z"/>'
      + '<g transform="rotate(12 90 220)"><path fill="none" stroke="url(#a)" stroke-width="12" stroke-dasharray="18 7" d="M20 180C60 130 120 290 170 230"/></g><path fill="none" stroke="url(#u)" stroke-opacity=".8" stroke-width="20" d="M210 180L290 260L370 180"/></svg>';
    await sp.setInputFiles('#fLoad', { name: 'l.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(file) }); await sp.waitForTimeout(1000);
    const now = await save(), G = tags(now, 'strokeGradient');
    if (G.length !== 4 || !/^linear .* \| 0 #ee0000, 0\.5 #ffcc00, 0\.5 #00aaff, 1 #000088$/.test(G[0]) || !/^radial .* focus .* \| /.test(G[1]) || !/^linear /.test(G[2]) || !/ \| 0 #ff6600 0\.8, 1 #0066ff 0\.16$/.test(G[3])) throw new Error('the tags: ' + G.join(' // '));
    if (!tags(now, 'stroke').every(c => /^#[0-9a-f]{6}$/.test(c)) || tags(now, 'strokeOpacity').join() !== '-,-,-,0.480') throw new Error('what a reader without the tag has: ' + tags(now, 'stroke') + ' ' + tags(now, 'strokeOpacity'));
    // the picture opened, and a picture made of it, each framed by what is drawn: how far apart, in % of black to white
    const apart = (a, b) => sp.evaluate(async pair => {
      const P = await Promise.all(pair.map(async s => {
        const im = new Image(); im.src = s; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1000; const g = c.getContext('2d'), k = 1000 / Math.max(im.width, im.height); g.drawImage(im, 0, 0, im.width * k, im.height * k);
        const d = g.getImageData(0, 0, 1000, 1000).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 0; i < 1e6; i++) if (d[4 * i + 3] > 60) { const x = i % 1000, y = i / 1000 | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
        const q = document.createElement('canvas'); q.width = q.height = 300; const e = q.getContext('2d'); e.fillStyle = '#fff'; e.fillRect(0, 0, 300, 300); e.imageSmoothingQuality = 'high'; e.drawImage(c, x0, y0, x1 - x0, y1 - y0, 0, 0, 300, 300); return e.getImageData(0, 0, 300, 300).data;
      }));
      let n = 0; for (let i = 0; i < P[0].length; i += 4) n += Math.max(...[0, 1, 2].map(j => Math.abs(P[0][i + j] - P[1][i + j]))); return 100 * n / 255 / 90000;
    }, [a, b]);
    const src = s => { const [, , w, h] = s.match(/viewBox="([^"]*)"/)[1].split(/[\s,]+/).map(Number), k = 1000 / Math.max(w, h); return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace(/<svg[^>]*>/, t => t.replace(/ (width|height)="[^"]*"/g, '').replace('<svg', `<svg width="${w * k}" height="${h * k}"`))); }, png = async () => { const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(() => document.getElementById('bExportPng').click())]); return 'data:image/png;base64,' + (await readFile(await dl.path())).toString('base64'); };
    await sp.evaluate(() => { window.__box.select([]); for (const id of ['tPngTransparent', 'tExportFit']) document.getElementById(id).checked = true; });
    const svg = await get('bExportSvg'), P = await png(), d1 = await apart(src(file), src(svg)), d2 = await apart(src(file), P), plain = await apart(src(file), src(file.replace(/stroke="url\(#\w\)"/g, 'stroke="#777"')));
    if (!(d1 < 1 && d2 < 1 && plain > 4)) throw new Error('off the picture opened, in %: the svg saved ' + d1.toFixed(2) + ', the page ' + d2.toFixed(2) + ', in one colour ' + plain.toFixed(2));
    // turned and made about half as big: the gradient still runs from corner to corner, and the page's lines are as wide as the file's
    const nudged = async () => { await sp.evaluate(() => window.__box.select([0, 1, 2, 3])); for (const k of ',' + '['.repeat(20)) await sp.keyboard.press(k); await sp.waitForTimeout(200); };
    await nudged();
    const T1 = blocksOf(await save())[0], c = tag(T1, 'corners').split(' ').map(Number), g = tag(T1, 'strokeGradient').split(' ').slice(1, 5).map(Number), was = tag(blocksOf(now)[0], 'corners').split(' ').map(Number);
    if (!(Math.hypot(c[2] - c[0], c[3] - c[1]) < 0.6 * Math.hypot(was[2] - was[0], was[3] - was[1])) || g.length !== 4 || g.some((v, i) => Math.abs(v - c[i]) > 1e-6)) throw new Error('turned and made smaller: ' + JSON.stringify([was, c, g]));
    await sp.evaluate(() => window.__box.select([]));
    const d3 = await apart(await png(), src(await get('bExportSvg')));
    if (!(d3 < 1)) throw new Error('turned and made smaller, the page and the svg saved are ' + d3.toFixed(2) + '% apart');
    await sp.evaluate(() => window.__box.select([0, 1, 2, 3]));
    for (let i = 0; i < 25 && (await save()) !== now; i++) { await sp.keyboard.press('ControlOrMeta+z'); await sp.waitForTimeout(100); }
    if ((await save()) !== now) throw new Error('an undo did not give the drawing back');
    await sp.evaluate(() => window.__box.select([])); await sp.waitForTimeout(1500); await sp.reload({ waitUntil: 'load' }); await ready();
    const kept = async what => { const T = tags(await save(), 'strokeGradient').map(s => s.split('| ')[1]).join(), d = await apart(src(svg), src(await get('bExportSvg'))); if (T !== G.map(s => s.split('| ')[1]).join() || !(d < 0.1)) throw new Error(`${what} changed it: ${d.toFixed(2)}% ${T}`); };
    await kept('a reload');
    const open = async text => { await sp.setInputFiles('#fLoadTvf', { name: 'l.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) }); await sp.waitForTimeout(800); };
    await open(now);
    if ((await save()) !== now) throw new Error('the .tvf did not give the drawing back');
    // beside leaves; and a colour set by hand
    const ring = Array.from({ length: 64 }, (_, k) => (k + 0.5) * Math.PI / 32), row = f => '0 ' + ring.map(t => (0.5 * f(t)).toFixed(6)).join(' ');
    await open(`TVF 64 1 2\n#meta closed:true\n#meta stroke:#804080\n#meta strokeGradient:linear -0.5 0 0.5 0 | 0 #ff0000, 1 #0000ff\n${row(Math.cos)}\n${row(Math.sin)}\n`);
    const leaf = blocksOf(await save())[0];
    if (!/^linear -0\.5\d* \S+ 0\.5\d* \S+ \| 0 #ff0000, 1 #0000ff$/.test(tag(leaf, 'strokeGradient')) || !leaf.startsWith('TVF 64 ')) throw new Error('beside leaves: ' + tag(leaf, 'strokeGradient'));
    await open(now);
    await sp.evaluate(() => { window.__box.select([0]); window.__lab.setSelectionStrokeColor('#123456'); }); await sp.waitForTimeout(200);
    const hand = await save();
    if (tags(hand, 'stroke')[0] !== '#123456' || tags(hand, 'strokeGradient').map(v => v === '-' ? 0 : 1).join('') !== '0111') throw new Error('a colour set by hand: ' + tags(hand, 'stroke') + ' ' + tags(hand, 'strokeGradient').join(' // '));
  } catch (e){
    failures.push(`[gradients along lines] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a line's gradients are kept`);
  await sp.close();
}
/* BLURS AND SHADOWS (26 Dec 2026). What a filter did was left out of a drawing opened. A shape has it now, as it is and not as
   the filter's steps: a shadow inside the edge of two shapes that are one, a blur that a clip cuts after, a shadow behind
   something see-through, one written in the style, one alone with no shape, and one the page's edge cuts. A filter there is
   no saying so is left out as before. The page's own picture and the svg saved are the picture opened; a turn takes the
   shadow with it; a copy is one with its own copies; an undo, a reload and the .tvf give it back; a page whose canvas has no
   filters (Safari's) blurs by hand; and close up it is the same, and soon there. */
T.current = 'blurs and shadows';
{
  const sp = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  sp.on('pageerror', e => failures.push(`[blurs and shadows] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    const ready = async () => { await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await sp.waitForTimeout(600); };
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await ready();
    const down = async id => { const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(id => document.getElementById(id).click(), id)]); return readFile(await dl.path()); };
    const save = () => down('bSaveTvf').then(t => String(t).replace(/#meta source:.*\n/g, '')), tag = (b, k) => (b.match(new RegExp(`^#meta ${k}:(.*)$`, 'm')) || [])[1] || '-', does = t => blocksOf(t).map(b => tag(b, 'effects'));
    const wide = 'x="-50%" y="-50%" width="200%" height="200%"', srgb = 'color-interpolation-filters="sRGB"';
    const file = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 200 194"><defs><clipPath id="c"><path d="M120 0H200V40H120z"/></clipPath><filter id="b" ${wide}><feGaussianBlur stdDeviation="4"/></filter><filter id="d" ${wide} ${srgb}><feDropShadow dx="5" dy="6" stdDeviation="2" flood-color="#204" flood-opacity=".5"/></filter><filter id="t"><feColorMatrix type="hueRotate" values="0"/></filter>`
      + `<filter id="i" x="-20%" y="-20%" width="140%" height="140%" ${srgb}><feFlood flood-opacity="0" result="B"/><feBlend in="SourceGraphic" in2="B" result="shape"/><feColorMatrix in="SourceAlpha" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hard"/><feOffset dx="4" dy="5"/><feGaussianBlur stdDeviation="3"/><feComposite in2="hard" operator="arithmetic" k2="-1" k3="1"/><feColorMatrix values="0 0 0 0 .2 0 0 0 0 0 0 0 0 0 .4 0 0 0 .8 0"/><feBlend in2="shape"/></filter>`
      + `<path id="u" d="M80 100H110V130H80z"/><filter id="o" ${wide} ${srgb}><feOffset dx="0" dy="4" in="SourceAlpha"/><feGaussianBlur stdDeviation="3"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .5 0"/></filter></defs>`
      + '<g filter="url(#i)"><path d="M10 10H60V50H10z" fill="#ff8040"/><path d="M45 30H90V70H45z" fill="#ffd040"/></g><g clip-path="url(#c)"><path d="M130 15H180V60H130z" fill="#30a060" filter="url(#b)"/></g><path d="M15 95H60V140H15z" fill="#4080ff" fill-opacity=".6" filter="url(#d)"/><use href="#u" filter="url(#o)"/><use href="#u" fill="#eee"/>'
      + '<path d="M130 95H175V140H130z" fill="#fff" style="filter:drop-shadow(3px 3px 2px #0a0)"/><path d="M20 175H190V190H20z" fill="#a03" filter="url(#b)"/><path d="M10 155H40V168H10z" fill="#777" filter="url(#t)"/></svg>';
    await sp.setInputFiles('#fLoad', { name: 'b.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(file) });
    await sp.waitForTimeout(1000);
    const now = await save(), D = does(now), B = blocksOf(now), want = ['inner 0.04 -0.05 0.03 #330066 0.8', 'joined', 'blur 0.04', 'shadow 0.05 -0.06 0.02 #220044 0.3', 'only, shadow 0 -0.04 0.03 #000000 0.5', '-', 'shadow 0.03 -0.03 0.02 #00aa00', 'blur 0.04', '-'];
    if (D.join() !== want.join()) throw new Error('the tags: ' + D.join(' // '));
    if (B.map(b => tag(b, 'within') === '-' ? 0 : 1).join('') !== '001000010') throw new Error('what cuts them: ' + B.map(b => tag(b, 'within')).join(' // '));
    // the picture opened, and a picture made of it: how far apart they are, in % of all there is between black and white
    const apart = (a, b, dark) => sp.evaluate(async ([pair, dark]) => {
      const P = await Promise.all(pair.map(async s => {
        const im = new Image(); im.src = s; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1000; const g = c.getContext('2d'), k = 1000 / Math.max(im.width, im.height); g.drawImage(im, 0, 0, im.width * k, im.height * k);
        // framed by what is surely there: the first two shapes' left and top, the page's cut edge at the foot
        const d = g.getImageData(0, 0, 1000, 1000).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 0; i < 1e6; i++) if (d[4 * i + 3] > 128) { const x = i % 1000, y = i / 1000 | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
        const q = document.createElement('canvas'); q.width = q.height = 300; const e = q.getContext('2d'); e.fillStyle = dark ? '#000' : '#fff'; e.fillRect(0, 0, 300, 300); e.imageSmoothingQuality = 'high'; e.drawImage(c, x0, y0, x1 - x0, y1 - y0, 0, 0, 300, 300); return e.getImageData(0, 0, 300, 300).data;
      }));
      let n = 0; for (let i = 0; i < P[0].length; i += 4) n += Math.max(...[0, 1, 2].map(j => Math.abs(P[0][i + j] - P[1][i + j]))); return 100 * n / 255 / 90000;
    }, [[a, b], dark]);
    const src = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(String(s).replace(/viewBox="0 0 200 194"/, '$& width="1000" height="970"')), png = async () => 'data:image/png;base64,' + (await down('bExportPng')).toString('base64');
    await sp.evaluate(() => { window.__box.select([]); for (const id of ['tPngTransparent', 'tExportFit']) document.getElementById(id).checked = true; });
    const svg = await down('bExportSvg'), d1 = await apart(src(file), src(svg)), P = await png(), d2 = await apart(src(file), P), none = await apart(src(file), src(file.replace(/ (filter|style)="(url|filter)[^"]*"/g, '')));
    if (!(d1 < 1 && d2 < 1 && none > 2.5)) throw new Error('off the picture opened, in %: the svg saved ' + d1.toFixed(2) + ', the page ' + d2.toFixed(2) + ', with none of it ' + none.toFixed(2));
    // a canvas with no filters
    await sp.evaluate(() => { window.__f = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'filter'); delete CanvasRenderingContext2D.prototype.filter; });
    const d3 = await apart(P, await png());
    await sp.evaluate(() => Object.defineProperty(CanvasRenderingContext2D.prototype, 'filter', window.__f));
    if (!(d3 < 0.6 && d3 > 0)) throw new Error('blurred by hand it is off by ' + d3.toFixed(2) + '%');
    // close up, where what is blurred is wider than any canvas: soon there, and the colours of each place are what they were
    const near = await sp.evaluate(async () => {
      const L = window.__lab, v = L.state.view, was = { ...v }, cv = document.getElementById('cv'), out = [], h = L.state.hRun || 1, drawn = async () => { L.drawAll(); for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); };
      for (const [x, y] of [[0.4, 0.62], [-0.8, 0.86], [-0.36, -0.36]]) {
        const P = [];
        for (const zoom of [4, 300, 2000]) { Object.assign(v, { zoom, panX: x / h, panY: y / h }); const t = performance.now(); await drawn(); P.push([[...cv.getContext('2d').getImageData(cv.width >> 1, cv.height >> 1, 1, 1).data], performance.now() - t]); }
        out.push(P);
      }
      Object.assign(v, was); await drawn(); return out;
    });
    if (new Set(near.map(P => P[0][0].join())).size !== 3) throw new Error('close up, not three places: ' + JSON.stringify(near));
    if (near.some(P => P.some(([c, ms]) => ms > 4000 || c.some((q, i) => Math.abs(q - P[0][0][i]) > 3)))) throw new Error('close up: ' + JSON.stringify(near));
    // turned: the shadow is thrown as much further round as the shape is
    await sp.evaluate(() => window.__box.select([3]));
    await sp.keyboard.press(',');
    await sp.waitForTimeout(200);
    const [b0, b1] = [now, await save()].map(t => { const b = blocksOf(t)[3], c = tag(b, 'corners').split(' ').map(Number), e = tag(b, 'effects').split(' ').slice(1, 3).map(Number); return [Math.atan2(c[3] - c[1], c[2] - c[0]), Math.atan2(e[1], e[0]), Math.hypot(...e)]; }), turn = v => Math.atan2(Math.sin(v), Math.cos(v));
    if (!(Math.abs(turn(b1[0] - b0[0])) > 0.01) || Math.abs(turn(b1[0] - b0[0] - b1[1] + b0[1])) > 1e-3 || Math.abs(b1[2] - b0[2]) > 1e-5) throw new Error('turned: ' + JSON.stringify([b0, b1]));
    await sp.keyboard.press('ControlOrMeta+z');
    await sp.waitForTimeout(200);
    if ((await save()) !== now) throw new Error('an undo did not give the drawing back');
    // copied: the copies are one with each other, and not with what they are copies of
    await sp.evaluate(() => window.__box.select([0, 1]));
    await sp.keyboard.press('ControlOrMeta+c');
    await sp.keyboard.press('ControlOrMeta+v');
    await sp.waitForTimeout(400);
    const twice = does(await save()).slice(-2);
    if (twice.map(e => e.split(' ')[0]).join() !== 'inner,joined') throw new Error('copied: ' + twice.join(' // '));
    await sp.keyboard.press('ControlOrMeta+z');
    await sp.waitForTimeout(200);
    await sp.evaluate(() => window.__box.select([]));
    await sp.waitForTimeout(1500);
    await sp.reload({ waitUntil: 'load' });
    await ready();
    const back = await save();
    if (does(back).join() !== D.join() || back !== now) throw new Error('a reload changed it: ' + does(back).join(' // '));
    const open = async text => { await sp.setInputFiles('#fLoadTvf', { name: 'g.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) }); await sp.waitForTimeout(800); };
    await open(now);
    if ((await save()) !== now) throw new Error('the .tvf did not give the drawing back');
    // and beside leaves, where one says something there is no such thing as
    const ring = Array.from({ length: 64 }, (_, k) => (k + 0.5) * Math.PI / 32), row = f => '0 ' + ring.map(t => (0.5 * f(t)).toFixed(6)).join(' ');
    const leaf = e => `TVF 64 1 2\n#meta closed:true\n#meta fill:#804080\n#meta effects:${e}\n${row(Math.cos)}\n${row(Math.sin)}\n`;
    await open(leaf('shadow 0.1 -0.1 0.02 #000000 0.5, sparkle 3, blur 0.01') + '\n' + leaf('joined') + '\n' + leaf('blur nothing'));
    const L = does(await save());
    if (!/^blur 0\.01, shadow 0\.1 -0\.1 0\.02 #000000 0\.5$/.test(L[0]) || L[1] !== 'joined' || L[2] !== '-') throw new Error('beside leaves: ' + L.join(' // '));
  } catch (e){
    failures.push(`[blurs and shadows] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a file's blurs and shadows are kept`);
  await sp.close();
}

/* SHAPES USED AGAIN (25 Dec 2026, Tom: "yes, work on reused shapes next"). A <use> draws a shape once more, and a file with
   one opened as leaves, its copies without the colours the <use> gave them. Each copy is an exact shape of its own now: its
   own name and colours, a copy inside a copy, a symbol fitted to its size, one that points at itself or stands in a clip
   drawing nothing; with it a page inside the page, the see-through of a group, the current colour (black, not the
   editor's own) and the empty foreignObject Illustrator writes. The older reader gives the copies the same colours, and
   a file that asks for billions of copies is refused with the drawing left as it was. */
T.current = 'shapes used again';
{
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[shapes used again] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const page = s => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 200 100">${s}</svg>`;
    const load = async s => { await sp.setInputFiles('#fLoad', { name: 'used.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(page(s)) }); await sp.waitForTimeout(1000); };
    const saved = async () => { const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(() => document.getElementById('bSaveTvf').click())]); return blocksOf(await readFile(await dl.path(), 'utf8')); };
    const tag = (b, k) => (b.match(new RegExp(`^#meta ${k}:(.*)$`, 'm')) || [])[1] || '-';
    await load('<defs><path id="m" d="M0 0H10V10H0Z"/><g id="pair"><use href="#m"/><use href="#m" x="20" fill="#0000ff"/></g>'
      + '<symbol id="s" viewBox="0 0 10 10" fill="none" stroke="currentColor"><path d="M0 0H10V10H0Z"/></symbol><clipPath id="c"><use href="#m"/></clipPath></defs>'
      + '<use id="one" href="#m" x="10" y="20" style="fill:#ff0000"/><use xlink:href="#pair" y="50" fill="#00ff00" opacity=".5"/><use href="#s" x="100" width="50" height="60"/>'
      + '<svg x="160" width="40" height="40" viewBox="0 0 4 4"><path d="M0 0H4V4H0Z" fill="#ffff00"/></svg><g id="loop"><use href="#loop"/></g><use href="#gone"/><foreignObject width="1" height="1"/>');
    const B = await saved(), box = b => { const v = tag(b, 'corners').split(' ').map(Number), X = v.filter((_, i) => i % 2 === 0), Y = v.filter((_, i) => i % 2); return [Math.min(...X), Math.max(...Y), Math.max(...X) - Math.min(...X)]; };
    const u = box(B[0])[2] / 10, at = B.map(b => { const [x, y, w] = box(b), o = box(B[0]); return [Math.round((x - o[0]) / u) + 10, Math.round((o[1] - y) / u) + 20, Math.round(w / u)].join(' '); });
    const said = B.map((b, i) => [at[i], tag(b, 'name'), tag(b, 'fill'), solid(b), tag(b, 'stroke')].join(' '));
    const want = ['10 20 10 one #ff0000 1 -', '0 50 10 m #00ff00 0.5 -', '20 50 10 m #0000ff 0.5 -', '100 5 50 - - - #000000', '160 0 40 - #ffff00 1 -'];
    if (said.join('|') !== want.join('|')) throw new Error('the copies: ' + JSON.stringify(said));
    const flip = on => sp.evaluate(on => { const t = document.getElementById('tSvgExact'); t.checked = on; t.dispatchEvent(new Event('change')); }, on);
    await flip(false);
    await load('<defs><path id="m" d="M0 0H10V10H0Z"/></defs><use href="#m" fill="#ff0000"/><use href="#m" x="20" style="fill:#00ff00"/>');
    await flip(true);
    const old = await saved();
    if (old.map(b => tag(b, 'fill')).join() !== '#ff0000,#00ff00') throw new Error('read the older way: ' + old.map(b => tag(b, 'fill')).join());
    let bomb = '<g id="l0"><path d="M0 0H9V9Z"/></g>';
    for (let i = 1; i < 11; i++) bomb += `<g id="l${i}">${`<use href="#l${i - 1}" x="1"/>`.repeat(10)}</g>`;
    await load(bomb);
    await sp.waitForFunction(() => /too many copies/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
    if ((await saved()).length !== 2) throw new Error('a file refused for its copies changed the drawing');
  } catch (e){
    failures.push(`[shapes used again] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} shapes used again are shapes of their own`);
  await sp.close();
}

/* CLIPS AND MASKS (25 Dec 2026, Tom: "yes", to working on them next). What a file hides came in: a clip and a mask were not
   applied, and what lies past the page's edge was kept. Each shape is cut as it is read now: one the clip leaves whole is the
   file's own, one it hides is not there, and a cut one is the part that shows, its curves still curves. A clip may be a shape
   used again or a circle, on the thing or on a group round it; a mask shows by its lightness, or by how solid it is; a line cut
   is the band of it that is left. A star drawn in one crossing stroke, and a ring inside another turned the same way, are solid. */
T.current = 'clips and masks';
{
  const cp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  cp.on('pageerror', e => failures.push(`[clips and masks] ${e.message}`));
  await cp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await cp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await cp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const frame = '<path id="page" d="M0 0H200V100H0Z" fill="#ffffff"/>';
    const load = async s => { await cp.setInputFiles('#fLoad', { name: 'cut.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">${frame}${s}</svg>`) }); await cp.waitForTimeout(1000); };
    const saved = async () => { const [dl] = await Promise.all([cp.waitForEvent('download', { timeout: 30000 }), cp.evaluate(() => document.getElementById('bSaveTvf').click())]); return blocksOf(await readFile(await dl.path(), 'utf8')); };
    const tag = (b, k) => (b.match(new RegExp(`^#meta ${k}:(.*)$`, 'm')) || [])[1] || '-';
    // each shape as: its name, left, top, width and height in the file's units, corners, colour, how solid, holes (h) or a line (its width)
    const said = B => B.slice(1).map(b => { const v = tag(b, 'corners').split(' ').map(q => +q * 100 / 0.9), X = v.filter((_, i) => i % 2 === 0), Y = v.filter((_, i) => i % 2), x = Math.min(...X), y = Math.max(...Y);
      return [tag(b, 'name'), ...[x + 100, 50 - y, Math.max(...X) - x, y - Math.min(...Y)].map(q => Math.round(q)), 'n' + X.length, tag(b, 'fill'), solid(b), /^#meta holes?:/m.test(b) ? 'h' : '', tag(b, 'stroke')].join(' '); });
    const expect = async (what, s, want) => { await load(s); const B = await saved(), got = said(B); if (got.join('|') !== want.join('|')) throw new Error(what + ': ' + JSON.stringify(got)); return B; };
    // an explainer's files, each with a clip of the same name, and a thing waiting past the page's edge, which stays whole (first: it asks before replacing a drawing)
    const beats = await cp.evaluate(async () => { const f = (x, more) => ({ name: x + '.svg', text: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><clipPath id="c"><path d="M${x} 0H${x + 40}V100H${x}Z"/></clipPath><path id="q" d="M0 0H100V100H0Z" clip-path="url(#c)"/>${more}</svg>` });
      await window.__explainer.open([f(0, '<path id="w" d="M90 40H130V60H90Z"/>'), f(60, '')], { name: 'two' }); await new Promise(r => setTimeout(r, 400));
      const S = window.__box.tvfScene().morphs.flatMap(m => m.keys).map(k => [Math.min(...k.x), Math.max(...k.x)]), x0 = S[0][0], u = (S[0][1] - x0) / 40; return S.map(([a, b]) => Math.round((a - x0) / u) + ' ' + Math.round((b - x0) / u)).join('|'); });
    if (beats !== '0 40|0 40|60 100|90 130') throw new Error('an explainer: ' + beats);
    const B = await expect('clips', '<defs><path id="q" d="M0 0H50V50H0Z"/><clipPath id="c"><use href="#q"/></clipPath><clipPath id="o"><circle cx="100" cy="50" r="20"/></clipPath><clipPath id="n" clip-path="url(#c)"><path d="M30 0H90V50H30Z"/></clipPath></defs>'
      + '<g clip-path="url(#c)"><path id="whole" d="M5 5H15V15H5Z" fill="#ff0000"/><path id="gone" d="M60 60H70V70H60Z"/><path id="half" d="M40 10H60V20H40Z" fill="#00ff00"/></g>'
      + '<path id="disc" d="M100 20H140V80H100Z" fill="#0000ff" clip-path="url(#o)"/><path id="line" d="M30 40H70" stroke="#ff00ff" stroke-width="4" fill="none" clip-path="url(#c)"/>'
      + '<path id="edge" d="M190 10H230V20H190Z" fill="#00ffff"/><path id="off" d="M210 10H230V20H210Z"/><path id="both" d="M0 25H100V30H0Z" fill="#808080" clip-path="url(#n)"/>',
      ['whole 5 5 10 10 n4 #ff0000 1  -', 'half 40 10 10 10 n4 #00ff00 1  -', 'disc 100 30 20 40 n3 #0000ff 1  -', 'line 30 38 20 4 n4 #ff00ff 1  -', 'edge 190 10 10 10 n4 #00ffff 1  -', 'both 30 25 20 5 n4 #808080 1  -']);
    if (tag(B[3], 'smooth') !== '2' || !/^1 .*, 2 /.test(tag(B[3], 'curves'))) throw new Error('the half disc is not round: ' + tag(B[3], 'curves'));
    await expect('masks', '<mask id="m"><path d="M0 0H20V50H0Z" fill="#fff"/><path d="M20 0H40V50H20Z" fill="#fff" opacity=".5"/><path d="M0 0H10V5H0Z"/></mask><mask id="a" style="mask-type:alpha"><path d="M0 60H20V80H0Z"/></mask>'
      + '<path id="m" d="M0 0H60V10H0Z" fill="#ff0000" mask="url(#m)"/><path id="a" d="M10 70H60V75H10Z" fill="#00ff00" mask="url(#a)"/>',
      ['m 0 0 20 10 n6 #ff0000 1  -', 'm 20 0 20 10 n4 #ff0000 0.5  -', 'a 10 70 10 5 n4 #00ff00 1  -']);
    await expect('solid', '<path id="star" d="M50 10L62 47L31 24H69L38 47Z" fill="#ff0000"/><path id="ring" d="M100 10H140V50H100ZM110 20H130V40H110Z" fill="#00ff00"/><path id="hole" d="M150 10H190V50H150ZM160 20V40H180V20Z" fill="#0000ff"/>'
      + '<path id="odd" d="M100 60H140V90H100ZM110 70H130V80H110Z" fill="#00ffff" fill-rule="evenodd"/>',
      ['star 31 10 38 37 n10 #ff0000 1  -', 'ring 100 10 40 40 n4 #00ff00 1  -', 'hole 150 10 40 40 n4 #0000ff 1 h -', 'odd 100 60 40 30 n4 #00ffff 1 h -']);
  } catch (e){
    failures.push(`[clips and masks] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a file's clips and masks cut what they hide`);
  await cp.close();
}

/* ARROWS IN AN OPENED FILE (27 Dec 2026, Tom: "yes, work on arrowheads in opened SVG files next"). A file's arrow is a marker, a
   drawing set on a line's end, and none were read: a diagram opened as plain lines. An arrowhead at the end of an open line is the
   line's own now, its size, width and notch as the file has them and its point where the file has it; and so is an open one, a V of
   two strokes (the same day, Tom: "yes, work on V-shaped arrows next"), which can be filled and opened again, and one of another colour than
   its line's (the same day, Tom: "yes, work on arrowhead colours next"), which can be given another or the line's, and a hollow one, an outline
   round a middle of another colour or none ("yes", to hollow arrowheads next), and a diamond, filled or hollow
   ("Work on diamonds next"), and two that are not alike, one at each end ("Work on two heads next"). Any other marker is a shape
   where the file draws it, at an end or a corner, turned with the line, in its own colours and cut at its own edge. A page told in cm
   is as large as that, and what stands in Inkscape's flowRoot, which no browser draws, is not drawn: both opened the old way, without. */
T.current = 'arrows in an opened file';
{
  const mp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  mp.on('pageerror', e => failures.push(`[arrows in an opened file] ${e.message}`));
  await mp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await mp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const frame = '<path id="page" d="M0 0H200V100H0Z" fill="#ffffff"/>';
    const load = async (s, page = 'viewBox="0 0 200 100"') => { await mp.setInputFiles('#fLoad', { name: 'marked.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" ${page}>${s}</svg>`) }); await mp.waitForTimeout(1000); };
    const saved = async () => { const [dl] = await Promise.all([mp.waitForEvent('download', { timeout: 30000 }), mp.evaluate(() => document.getElementById('bSaveTvf').click())]); return readFile(await dl.path(), 'utf8'); };
    const tag = (b, k) => (b.match(new RegExp(`^#meta ${k}:(.*)$`, 'm')) || [])[1] || '-';
    const at = b => { const v = tag(b, 'corners').split(' ').map(q => +q * 100 / 0.9); return v.map((q, i) => +(i % 2 ? 50 - q : q + 100).toFixed(1)); };
    const heads = `<defs><style>.led { marker-end: url(#plain) } .led path { fill: lime }</style>
      <marker id="plain" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker>
      <marker id="barbed" orient="auto" style="overflow:visible"><path d="M0 0L5 -5L-12.5 0L5 5Z" transform="scale(.4) rotate(180) translate(10 0)" style="fill:context-stroke;stroke:none"/></marker>
      <marker id="dot" refX="5" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse"><circle cx="5" cy="5" r="4" fill="#00aa00"/></marker>
      <marker id="open" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke"/></marker>
      <marker id="ring" refX="3" refY="3" markerWidth="6" markerHeight="6"><circle cx="3" cy="3" r="2" fill="none" stroke="context-stroke"/></marker>
      <marker id="grey" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M2 1L8 5L2 9" fill="none" stroke="#888888"/></marker>
      <marker id="near" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#c83838"/></marker>
      <marker id="hollow" viewBox="0 0 12 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1L9 5L1 9z" fill="#fff" stroke="context-stroke"/></marker>
      <marker id="uml" refX="1" refY="7" markerWidth="20" markerHeight="28" orient="auto"><path d="M1 1V13L18 7Z" style="fill:transparent;stroke:#336699;stroke-width:1"/></marker>
      <marker id="back" refX="14" refY="6" markerWidth="16" markerHeight="12" orient="auto" markerUnits="userSpaceOnUse"><path d="M2 1L14 6L2 11L2 1" fill="#ffee88" stroke="context-stroke"/></marker>
      <marker id="whole" refX="1" refY="7" markerWidth="20" markerHeight="28" orient="auto-start-reverse"><path d="M18 7L9 13L1 7L9 1Z" fill="#336699" stroke="#336699"/></marker>
      <marker id="part" refX="1" refY="7" markerWidth="20" markerHeight="28" orient="auto-start-reverse"><path d="M18 7L9 13L1 7L9 1Z" fill="transparent" stroke="context-stroke"/></marker>
      <marker id="uses" refX="13" refY="7" markerWidth="20" markerHeight="28" orient="auto"><path d="M18 7L9 13L14 7L9 1Z" fill="context-stroke" stroke="context-stroke"/></marker>
      <marker id="inside" refX="8" refY="7" markerWidth="20" markerHeight="28" orient="auto"><path d="M18 7L9 13L1 7L9 1Z" fill="none" stroke="context-stroke"/></marker>
      <marker id="square" refX="9" refY="5" markerWidth="10" markerHeight="10" orient="auto"><path d="M1 1H9V9H1Z" fill="context-stroke"/></marker>
      <marker id="over" refX="14" refY="6" markerWidth="16" markerHeight="12" orient="auto" markerUnits="userSpaceOnUse"><path d="M2 1L14 6L2 11Z" fill="none" stroke="context-stroke"/></marker>
      <marker id="white" refX="14" refY="6" markerWidth="16" markerHeight="12" orient="auto" markerUnits="userSpaceOnUse"><path d="M2 1L14 6L2 11" fill="#fff" stroke="context-stroke"/></marker>
      <linearGradient id="fade"><stop stop-color="#c03030"/><stop offset="1" stop-color="#3050c0"/></linearGradient>
      <marker id="far" refX="2" refY="3" markerWidth="8" markerHeight="8" orient="auto" overflow="visible"><polyline points="1,1 3,3 1,5" fill="none" stroke="context-stroke" stroke-linecap="round" stroke-linejoin="round"/></marker>
      <marker id="bar" refX="1" refY="3" markerWidth="2" markerHeight="4" orient="auto"><path d="M0 0H2V6H0Z"/></marker></defs>`;
    // what each line has: its name, its corners, what is on its ends and what its heads are
    const lines = B => B.filter(b => tag(b, 'exact') === 'line').map(b => [tag(b, 'name'), at(b).join(' '), tag(b, 'arrows'), tag(b, 'head')].join(' | ')).join('\n');
    await load(frame + heads + `<g fill="none" stroke="#000" stroke-width="2"><path id="a" d="M20 20H60" class="led"/><line id="b" x1="20" y1="40" x2="60" y2="40" marker-start="url(#plain)" marker-end="url(#plain)"/>
      <polyline id="c" points="100,20 140,20 140,50" stroke="#c03030" marker-end="url(#barbed)"/><path id="d" d="M20 80C40 60 60 60 80 80" marker-start="url(#plain)"/></g>`);
    const own = ['a | 20 20 61.2 20 | end | 6 6', 'b | 18.8 40 61.2 40 | both | 6 6', 'c | 100 20 140 20 140 52 | end | 7 4 2', 'd | 19.2 80.8 80 80 | start | 6 6'].join('\n');
    let text = await saved(), B = blocksOf(text);
    if (B.length !== 5 || lines(B) !== own) throw new Error('a line\'s own arrows: ' + B.length + '\n' + lines(B));
    const curve = tag(B[4], 'curves').split(/[ ,]+/).slice(1).map(q => +q * 100 / 0.9), ahead = [curve[0] + 100 - 19.15, 50 - curve[1] - 80.85];
    if (Math.abs(ahead[0] + ahead[1]) > 0.03 * ahead[0]) throw new Error('a curve\'s arrow points another way: ' + ahead);
    const played = () => mp.evaluate(() => window.__box.tvfScene().items.filter(i => i.arrows).map(i => i.arrows + ' ' + i.head.join(' ')).join()),
      want = 'end 6 6,both 6 6,end 7 4 2,start 6 6';
    if (await played() !== want) throw new Error('in the player: ' + await played());
    // …kept in the .tvf, and by a line whose arrows are turned off and on
    await mp.setInputFiles('#fLoadTvf', { name: 'again.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) });
    await mp.waitForTimeout(1000);
    if (await played() !== want) throw new Error('saved and opened: ' + await played());
    await mp.evaluate(() => { window.__box.select([3]); window.__strip.open('arrows'); for (const n of [0, 1]) document.querySelector(`.add-strip [data-mode="arrows"] [data-arrows="${n}"]`).click(); });
    if (!(await played()).endsWith(',end 7 4 2,start 6 6')) throw new Error('turned off and on: ' + await played());
    // open ones: at an end, one whose point is past the line's end, and one at the start that points along the line and so is a shape; filled, and open again
    await load(frame + heads + `<g fill="none" stroke="#c03030" stroke-width="2"><path id="a" d="M20 20H60" marker-end="url(#open)"/><path id="b" d="M20 40H60" marker-start="url(#open)" marker-end="url(#open)"/><path id="c" d="M100 20H140" marker-end="url(#far)"/></g>`);
    text = await saved(); B = blocksOf(text);
    const vees = ['a | 20 20 60 20 | end | 3.6 4.8 0 0.6', 'b | 20 40 60 40 | end | 3.6 4.8 0 0.6', 'c | 100 20 142 20 | end | 2 4 0 1'].join('\n');
    if (B.length !== 5 || lines(B.filter(b => tag(b, 'arrows') !== '-')) !== vees) throw new Error('open arrows: ' + B.length + '\n' + lines(B));
    await mp.setInputFiles('#fLoadTvf', { name: 'again.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) });
    await mp.waitForTimeout(1000);
    const vee = async (what, want) => { if (await played() !== want) throw new Error(what + ': ' + await played()); };
    await vee('open arrows saved and opened', 'end 3.6 4.8 0 0.6,end 3.6 4.8 0 0.6,end 2 4 0 1');
    const tile = v => mp.evaluate(v => { window.__strip.open('fill'); window.__box.select([1]); window.__strip.open('arrows'); document.querySelector(`.add-strip [data-mode="arrows"] [data-head="${v}"]`).click(); }, v);
    await tile('filled');
    await vee('an open arrow filled', 'end 3.6 4.8,end 3.6 4.8 0 0.6,end 2 4 0 1');
    await tile('open');
    await vee('…and open again', 'end 3.6 4.8 0 1,end 3.6 4.8 0 0.6,end 2 4 0 1');
    // of another colour: black, grey and open, and black on a line with a gradient; on a line with two, the end's, which is about the line's and so is the line's
    await load(frame + heads + `<g fill="none" stroke="#c03030" stroke-width="2"><path id="a" d="M20 20H60" marker-end="url(#plain)"/><path id="b" d="M20 40H60" marker-end="url(#grey)"/><path id="c" d="M100 20H140V40" stroke="url(#fade)" marker-end="url(#plain)"/>
      <path id="d" d="M20 60H60" marker-start="url(#plain)" marker-end="url(#near)"/></g>`);
    text = await saved(); B = blocksOf(text);
    const inked = () => mp.evaluate(() => window.__box.tvfScene().items.filter(i => i.arrows).map(i => i.arrows + ' ' + (i.headColor || 'its line\'s')).join()),
      inks = async (what, want) => { if (await inked() !== want) throw new Error(what + ': ' + await inked()); }, tinted = 'end #000000,end #888888,end #000000,end its line\'s';
    if (B.length !== 6 || B.map(b => tag(b, 'headcolor')).filter(c => c !== '-').join() !== '#000000,#888888,#000000') throw new Error('heads in their own colour: ' + B.length + '\n' + lines(B));
    await inks('heads in their own colour', tinted);
    await mp.setInputFiles('#fLoadTvf', { name: 'again.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) });
    await mp.waitForTimeout(1000);
    await inks('…saved and opened', tinted);
    const tint = c => mp.evaluate(c => { window.__strip.open('fill'); window.__box.select([1]); window.__strip.open('arrows'); document.querySelector('.add-strip [data-mode="arrows"] [data-head-ink]').click(); const up = document.querySelector('#headPop.open'); document.querySelector('#spHeadGrid ' + (c ? `.sw[title="${c}"]` : '.sw.none')).click(); return !!up && !document.querySelector('#headPop.open'); }, c);
    if (!await tint('#3aa758')) throw new Error('the colours did not open over their tile, or stayed');
    await inks('a head made green', tinted.replace('#000000', '#3aa758'));
    await tint(null);
    await inks('…and the line\'s', tinted.replace('#000000', 'its line\'s'));
    // hollow: white inside; see-through, in its own colour and past the line's end; come back to its start and not closed; two on one line. In the file, opened again, and as other kinds
    await load(frame + heads + `<g fill="none" stroke="#c03030"><path id="a" d="M20 20H60" stroke-width="2" marker-end="url(#hollow)"/><path id="b" d="M20 40H60" marker-end="url(#uml)"/><path id="c" d="M100 20H140" stroke-width="2" marker-end="url(#back)"/>
      <path id="d" d="M100 40H160" marker-start="url(#uml)" marker-end="url(#uml)"/></g>`);
    text = await saved(); B = blocksOf(text);
    const hollow = ['a | 20 20 61.1 20 | end | 4.8 4.8 0 0.5 #ffffff', 'b | 20 40 78.5 40 | end | 19 13.4 0 1 none', 'c | 100 20 141.3 20 | end | 6.9 5.8 0 0.5 #ffee88', 'd | 100 40 178.5 40 | end | 19 13.4 0 1 none'].join('\n'),
      near = s => s.replace(/\d+\.\d+/g, v => +(+v).toFixed(1));
    if (near(lines(B.filter(b => tag(b, 'arrows') !== '-'))) !== hollow || B.length !== 6 || tag(B[2], 'headcolor') !== '#336699') throw new Error('hollow arrows: ' + B.length + '\n' + lines(B));
    await mp.setInputFiles('#fLoadTvf', { name: 'again.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) });
    await mp.waitForTimeout(1000);
    const holes = async () => near(await played());
    if (await holes() !== 'end 4.8 4.8 0 0.5 #ffffff,end 19 13.4 0 1 none,end 6.9 5.8 0 0.5 #ffee88,end 19 13.4 0 1 none') throw new Error('hollow arrows saved and opened: ' + await holes());
    for (const [kind, want] of [['filled', 'end 4.8 4.8'], ['hollow', 'end 4.8 4.8 0 0.8 none'], ['open', 'end 4.8 4.8 0 1'], ['hollow', 'end 4.8 4.8 0 0.8 none']]) {
      await tile(kind);
      if ((await holes()).split(',')[0] !== want) throw new Error('a hollow arrow made ' + kind + ': ' + await holes());
    }
    // …but not one its line runs through, nor a V filled white, which has no back
    await load(frame + heads + `<g fill="none" stroke="#c03030" stroke-width="2"><path d="M20 20H60" marker-end="url(#over)"/><path d="M20 40H60" marker-end="url(#white)"/></g>`);
    B = blocksOf(await saved());
    if (B.some(b => tag(b, 'arrows') !== '-')) throw new Error('taken for a hollow arrow:\n' + lines(B));
    // diamonds as Mermaid's class diagrams have them, for what a thing is made of and what it holds, and its arrow with a deep notch; a line with a diamond and an arrow has both, but of two colours the end's alone
    await load(frame + heads + `<g fill="none" stroke="#c03030"><path id="a" d="M20 20H60" marker-end="url(#whole)"/><path id="b" d="M100 20H160" marker-start="url(#part)" marker-end="url(#part)"/>
      <path id="c" d="M20 40H60" marker-end="url(#uses)"/><path id="d" d="M100 40H160" stroke="#336699" marker-start="url(#whole)" marker-end="url(#uses)"/><path id="e" d="M100 60H160" marker-start="url(#whole)" marker-end="url(#part)"/></g>`);
    text = await saved(); B = blocksOf(text);
    const diamonds = ['a | 20 20 77.9 20 | end | 9.9 13.2 -8.8', 'b | 82.1 20 177.9 20 | both | 9.9 13.2 -8.8 1 none', 'c | 20 40 65.9 40 | end | 10.9 14.5 5.3', 'd | 82.1 40 165.9 40 | both | 10.9 14.5 5.3', 'e | 100 60 177.9 60 | end | 9.9 13.2 -8.8 1 none'].join('\n'),
      starts = B => near(B.map(b => tag(b, 'starthead')).filter(q => q !== '-').join());
    if (near(lines(B.filter(b => tag(b, 'arrows') !== '-'))) !== diamonds || B.length !== 7 || tag(B[1], 'headcolor') !== '#336699' || starts(B) !== '9.9 13.2 -8.8') throw new Error('diamonds: ' + B.length + ' ' + starts(B) + '\n' + lines(B));
    await mp.setInputFiles('#fLoadTvf', { name: 'again.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) });
    await mp.waitForTimeout(1000);
    if ((await holes()).split(',').slice(0, 2).join() !== 'end 9.9 13.2 -8.8,both 9.9 13.2 -8.8 1 none') throw new Error('diamonds saved and opened: ' + await holes());
    for (const [kind, want] of [['hollow-diamond', 'end 9.9 13.2 -8.8 0.8 none'], ['hollow', 'end 18.7 13.2 0 0.8 none'], ['diamond', 'end 9.4 13.2 -9.4'], ['open', 'end 18.7 13.2 0 1'], ['filled', 'end 18.7 13.2']]) {
      await tile(kind);
      if ((await holes()).split(',')[0] !== want) throw new Error('a diamond made ' + kind + ': ' + await holes());
    }
    // …and the one at a line's start, in the panel over its own tile: of another kind, as at the end, and what stays when the end's goes
    const two = () => mp.evaluate(() => { const i = window.__box.tvfScene().items[4]; return [i.arrows, ...[i.head, i.startHead].map(h => (h || []).map(v => typeof v === 'number' ? +v.toFixed(1) : v).join(' '))].join(' | '); });
    if (await two() !== 'both | 10.9 14.5 5.3 | 9.9 13.2 -8.8') throw new Error('two heads saved and opened: ' + await two());
    for (const [press, want] of [['hollow', 'both | 10.9 14.5 5.3 | 18.7 13.2 0 0.8 none'], ['', 'both | 10.9 14.5 5.3 | '], ['open', 'both | 10.9 14.5 5.3 | 10.9 14.5 0 1'], [3, 'start | 10.9 14.5 0 1 | ']]) {
      await mp.evaluate(q => { window.__strip.open('fill'); window.__box.select([4]); window.__strip.open('arrows');
        if (q === 3) document.querySelector('.add-strip [data-mode="arrows"] [data-arrows="3"]').click(); else { document.querySelector('.add-strip [data-mode="arrows"] [data-start]').click(); document.querySelector(`#startPop.open [data-kind="${q}"]`).click(); } }, press);
      if (await two() !== want) throw new Error('a start made ' + press + ': ' + await two());
    }
    await load(frame + heads + `<g fill="none" stroke="#c03030" stroke-width="2"><path d="M20 20H60" marker-end="url(#inside)"/><path d="M20 60H60" marker-end="url(#square)"/></g>`);
    B = blocksOf(await saved());
    if (B.some(b => tag(b, 'arrows') !== '-')) throw new Error('taken for a diamond:\n' + lines(B));
    // what is no arrowhead of the line's: a dot at an end and a corner, a ring, one in the middle, one on a closed shape
    const box = b => { const v = at(b), X = v.filter((_, i) => i % 2 === 0), Y = v.filter((_, i) => i % 2); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)].map(q => +q.toFixed(1)).join(' '); };
    const said = B => B.slice(1).map(b => [tag(b, 'exact'), box(b), tag(b, 'fill'), tag(b, 'stroke'), tag(b, 'arrows')].join(' ')).join('\n');
    await load(frame + heads + `<g fill="none" stroke="#c03030" stroke-width="2"><path d="M20 20H60V40" marker-mid="url(#dot)" marker-end="url(#dot)"/><path d="M100 40H140" marker-end="url(#ring)"/>
      <path d="M100 60H120V80" stroke="#000" marker-mid="url(#plain)"/><path d="M160 60H180V80H160Z" stroke="#000" marker-end="url(#plain)"/><path d="M160 20H180" stroke="#000" marker-end="url(#bar)"/></g>`);
    B = blocksOf(await saved());
    const shapes = ['line 20 20 60 40 - #c03030 -', 'polygon 56 16 64 24 #00aa00 - -', 'polygon 56 36 64 44 #00aa00 - -', 'line 100 40 140 40 - #c03030 -', 'polygon 136 36 144 44 - #c03030 -',
      'line 100 60 120 80 - #000000 -', 'polygon 108.1 48.1 120.8 60.8 #000000 - -', 'polygon 160 60 180 80 - #000000 -', 'polygon 148.1 59.2 160.8 71.9 #000000 - -', 'line 160 20 180 20 - #000000 -', 'polygon 178 14 182 22 #000000 - -'].join('\n');
    if (said(B) !== shapes) throw new Error('markers as shapes:\n' + said(B));
    // Inkscape's page, in cm, with a rectangle that is no drawing
    await load(heads + '<rect width="200" height="100" fill="#ffffff"/><flowRoot><flowRegion><rect x="50" y="50" width="100" height="40"/></flowRegion></flowRoot><path id="a" d="M20 20H60" stroke="#000" stroke-width="2" class="led"/>', 'width="5.291667cm" height="2.6458333cm"');
    B = blocksOf(await saved());
    if (B.length !== 2 || lines(B) !== 'a | 20 20 61.2 20 | end | 6 6') throw new Error('a page in cm: ' + B.length + '\n' + lines(B));
  } catch (e) {
    failures.push(`[arrows in an opened file] ${e.message}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a file's arrows are its lines' own, and its other markers are shapes where it draws them`);
  await mp.close();
}

/* WORDS IN AN OPENED FILE (27 Dec 2026, Tom: "Work on words next"; svg-words.js). A file's words are letter shapes, a label a group with
   the words for its name. The browser is the referee, so no font has to be a given one: each label has a colour of its own, and its shapes
   must have the box its ink has in the browser's picture of the file. Here are an anchored line with a part of its own style, one on a
   tilt, spaced out, hung from its middle and of characters XML has to escape, one stretched, words with a line drawn behind them, a web
   page's words that wrap, underlined, on a background, a switch with both, words the file hides, and a style that is only for its paths. */
T.current = 'words in an opened file';
{
  const wp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  wp.on('pageerror', e => failures.push(`[words in an opened file] ${e.message}`));
  await wp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await wp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await wp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const file = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><style>path { fill: none !important; stroke-width: 9px } .big { font: 16px sans-serif }</style>
      <rect width="200" height="100" fill="#ffffff"/><defs><text id="kept" x="5" y="90">not drawn</text></defs>
      <text class="big" x="60" y="18" text-anchor="middle" fill="#a00000">One <tspan font-weight="bold" dy="4">two</tspan></text>
      <g transform="translate(110 20) rotate(12)"><text class="big" letter-spacing="2" dominant-baseline="middle" fill="#00a000">a&lt;b&gt; g</text></g>
      <text class="big" x="8" y="48" textLength="70" lengthAdjust="spacingAndGlyphs" fill="#0000a0">wide</text>
      <text class="big" x="10" y="72" fill="#a0a000" stroke="#00a0a0" stroke-width="3" paint-order="stroke">Hoe</text>
      <foreignObject x="100" y="44" width="60" height="50"><div xmlns="http://www.w3.org/1999/xhtml" style="font:12px/16px serif;color:#a000a0"><span style="background:#ffe0a0">Words</span> that wrap <u>here</u></div></foreignObject>
      <switch><foreignObject x="165" y="60" width="34" height="20"><div xmlns="http://www.w3.org/1999/xhtml" style="font:12px serif;color:#603000">page</div></foreignObject><text x="165" y="72" fill="#ff0000">text</text></switch>
      <text x="5" y="95" visibility="hidden">nor this</text><text x="60" y="92" style="font:bold 4px sans-serif" fill="#406080">small words</text></svg>`;
    const inks = ['#a00000', '#00a000', '#0000a0', '#a0a000', '#00a0a0', '#a000a0', '#ffe0a0', '#603000', '#406080'];
    // where the browser draws each colour: solid ink only, so that a soft edge between two of them is neither
    const drawn = (svg, inks) => wp.evaluate(async ([svg, inks]) => {
      const k = 10, im = new Image(), c = Object.assign(document.createElement('canvas'), { width: 200 * k, height: 100 * k }), g = c.getContext('2d', { willReadFrequently: true });
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/<svg[^>]*>/, t => t.replace(/ (width|height)="[^"]*"/g, '').replace('<svg', `<svg width="${200 * k}" height="${100 * k}"`))); await im.decode(); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, out = {};
      const box = is => { const B = [1e9, 1e9, -1e9, -1e9]; for (let i = 0, p = 0; i < d.length; i += 4, p++) if (is(i)) { const x = p % c.width, y = Math.floor(p / c.width); B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x + 1); B[3] = Math.max(B[3], y + 1); } return B; };
      for (const ink of inks) {
        const [r, gg, b] = [1, 3, 5].map(i => parseInt(ink.slice(i, i + 2), 16));
        out[ink] = box(i => d[i + 3] > 250 && Math.abs(d[i] - r) + Math.abs(d[i + 1] - gg) + Math.abs(d[i + 2] - b) < 12);
      }
      const P = box(i => d[i + 3] > 128); // the page, 200 by 100, whatever is round it
      for (const ink of inks) out[ink] = out[ink].map((v, i) => (v - P[i % 2]) * 200 / (P[2] - P[0]));
      return out;
    }, [svg, inks]);
    // …and draw, from the picture it saves
    const open = async (id, name, text) => { await wp.setInputFiles(id, { name, mimeType: name.endsWith('.svg') ? 'image/svg+xml' : 'text/plain', buffer: Buffer.from(text) }); await wp.waitForTimeout(1200); };
    const save = async id => { const [dl] = await Promise.all([wp.waitForEvent('download', { timeout: 30000 }), wp.evaluate(id => document.getElementById(id).click(), id)]); return readFile(await dl.path(), 'utf8'); };
    const want = await drawn(file, inks);
    const same = async how => {
      const got = await drawn(await save('bExportSvg'), inks), off = inks.map(k => [k, Math.max(...want[k].map((v, i) => Math.abs(v - got[k][i])))]).filter(([, v]) => !(v < 0.75));
      if (off.length) throw new Error(`${how}: ` + off.map(([k, v]) => `${k} is ${v.toFixed(2)} off, at ${got[k].map(v => v.toFixed(1))} and not ${want[k].map(v => v.toFixed(1))}`).join('; '));
    };
    const labels = () => wp.evaluate(() => { const G = new Map(); for (const s of window.__box.drawnShapes()) if (s.gid != null) { const g = G.get(s.gid) || { n: 0 }; g.n++; g.name = g.name || s.name; G.set(s.gid, g); } return [...G.values()].map(g => g.name + ' ' + g.n).join(' | '); });
    await open('#fLoad', 'words.svg', file);
    const line = await wp.evaluate(() => document.getElementById('status').textContent);
    if (!line.includes('its words as letter shapes')) throw new Error('the status line: ' + line);
    const said = await labels();
    if (!/^One two \d+ \| a‹b› g \d+ \| wide \d+ \| Hoe \d+ \| Words that wrap here \d+ \| page \d+ \| small words \d+$/.test(said)) throw new Error('the labels: ' + said);
    await same('opened');
    const tvf = await save('bSaveTvf');
    await open('#fLoadTvf', 'words.tvf', tvf);
    await same('saved and opened');
    if (await labels() !== said) throw new Error('the labels, saved and opened: ' + await labels());
  } catch (e) {
    failures.push(`[words in an opened file] ${e.message}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a file's words are letter shapes where the browser draws them, a label a group`);
  await wp.close();
}

/* A PICTURE AS COLOURED SHAPES (28 Dec 2026, Tom: "yes, start on tracing pictures"; picture-trace.js). A small drawing, made into a PNG by the
   browser and opened: a shape for each thing in it, in its own colours, one drawn over another whole and not cut out, a ring with its hole,
   a line two pixels wide and a word in a frame. Drawn again it must be the picture but for its edges, with no gap between two colours. The same as a JPEG
   has no more colours; one with a clear ground keeps it clear; undo brings back the page; noise is said to be no drawing. */
T.current = 'a picture as shapes';
{
  const wp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  wp.on('pageerror', e => failures.push(`[a picture as shapes] ${e.message}`));
  await wp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await wp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await wp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const art = ground => `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200">${ground ? '<rect width="300" height="200" fill="#9ad1d4"/><path d="M0 150Q80 110 160 150T300 140V200H0Z" fill="#3d7a5f"/>' : ''}
      <circle cx="80" cy="70" r="46" fill="#f2c79b"/><circle cx="64" cy="62" r="9" fill="#222244"/><circle cx="96" cy="62" r="9" fill="#222244"/>
      <path fill-rule="evenodd" d="M160 30H280V110H160ZM168 38V102H272V38Z" fill="#b3363e"/><path d="M190 50H250V62H226V92H214V62H190Z" fill="#b3363e"/><path d="M20 180H280" stroke="#f3b61f" stroke-width="2"/></svg>`;
    const file = (svg, type, w = 300, h = 200) => wp.evaluate(async ([svg, type, w, h]) => {
      const im = new Image(), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
      if (svg) {
        im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        await im.decode();
        g.drawImage(im, 0, 0);
      } else { // noise, always the same
        const d = g.createImageData(300, 200);
        for (let i = 0, r = 7; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : (r = r * 48271 % 2147483647) & 255;
        g.putImageData(d, 0, 0);
      }
      return c.toDataURL(type, 0.8).split(',')[1];
    }, [svg, type, w, h]);
    const open = async (name, b64) => {
      await wp.setInputFiles('#fLoad', { name, mimeType: name.endsWith('.png') ? 'image/png' : 'image/jpeg', buffer: Buffer.from(b64, 'base64') });
      await wp.waitForFunction(n => document.getElementById('status').textContent.startsWith('traced ' + n), name.replace(/\..*/, ''), { timeout: 20000 });
      return wp.evaluate(() => window.__lab.state.subpaths.map(s => s.fill && s.fill.color).join(' '));
    };
    const n0 = await wp.evaluate(() => window.__lab.state.subpaths.length);
    const png = await file(art(true), 'image/png'), got = await open('scene.png', png);
    const want = '#9ad1d4 #3d7a5f #f2c79b #222244 #222244 #b3363e #b3363e #f3b61f';
    if (got.split(' ').sort().join() !== want.split(' ').sort().join()) throw new Error('its shapes: ' + got);
    // as it saves it, against the picture
    const [dl] = await Promise.all([wp.waitForEvent('download', { timeout: 30000 }), wp.evaluate(() => document.getElementById('bExportSvg').click())]);
    const off = await wp.evaluate(async ([svg, png]) => {
      const px = async src => { const im = new Image(), c = Object.assign(document.createElement('canvas'), { width: 300, height: 200 }), g = c.getContext('2d'); im.src = src; await im.decode(); g.fillStyle = '#ff00ff'; g.fillRect(0, 0, 300, 200); g.drawImage(im, 0, 0, 300, 200); return g.getImageData(0, 0, 300, 200).data; };
      const box = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
      document.body.append(box); // the page has a margin about the drawing: that is taken off
      const B = [...box.querySelectorAll('path')].map(p => { const b = p.getBBox(), M = box.getScreenCTM().inverse().multiply(p.getScreenCTM()), [q, r] = [[b.x, b.y], [b.x + b.width, b.y + b.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(M)); return { x: Math.min(q.x, r.x), y: Math.min(q.y, r.y), width: Math.abs(r.x - q.x), height: Math.abs(r.y - q.y) }; }).reduce((a, b) => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y }; });
      box.remove();
      box.setAttribute('viewBox', [B.x, B.y, B.width, B.height].join(' '));
      box.setAttribute('width', 300);
      box.setAttribute('height', 200);
      box.setAttribute('preserveAspectRatio', 'none');
      const a = await px('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(box))), b = await px('data:image/png;base64,' + png);
      let n = 0, gap = 0;
      for (let y = 2; y < 198; y++) for (let x = 2; x < 298; x++) {
        const i = 4 * (y * 300 + x);
        n += Math.max(...[0, 1, 2].map(j => Math.abs(a[i + j] - b[i + j]))) > 60;
        gap += a[i] - a[i + 1] > 90 && a[i + 2] - a[i + 1] > 90; // the magenta behind it
      }
      return [n, gap];
    }, [await readFile(await dl.path(), 'utf8'), png]);
    if (off[0] > 120 || off[1]) throw new Error(`${off[0]} of its 60,000 pixels are another colour, and ${off[1]} show what is behind`);
    await wp.evaluate(() => document.getElementById('bUndo').click());
    if (await wp.evaluate(() => window.__lab.state.subpaths.length) !== n0) throw new Error('undo does not bring back the page');
    // FINE MARKS (the same day, Tom: "yes", to tiny lettering and thin lines next): a circle and a slanting line under a pixel wide are each one shape and
    // not a string of dashes, an orange found only in a line is that colour, and what is lettered 9 pixels tall has a shape a letter
    const fine = await file(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#ffffff"/><circle cx="70.3" cy="60.4" r="40" fill="#eeeeee" stroke="#000000" stroke-width="0.8"/>
      <path d="M130 30L280 62" stroke="#e08a1e" stroke-width="1"/><path d="M130 80H190V110" fill="none" stroke="#000000"/><path d="M30.5 150v9M41 150v9M38 150h6M52 150v9h5M65 159v-9l5 9v-9" fill="none" stroke="#000000"/></svg>`, 'image/png');
    const marks = (await open('fine.png', fine)).split(' ').sort().join(' ');
    const orange = marks.match(/^#000000(?: #000000){5} (#\w{6}) #eeeeee #ffffff$/); // (as near as a line under a pixel wide can tell)
    if (!orange || [0xe0, 0x8a, 0x1e].some((v, k) => Math.abs(v - parseInt(orange[1].slice(1 + 2 * k, 3 + 2 * k), 16)) > 20)) throw new Error('fine marks: ' + marks);
    // FADES (the same day, Tom: "work on colour fades next"): a ground that fades from top to bottom and a ball that fades from a point off its middle are
    // two shapes with those fades, and not bands; a plain shape on them is plain; as a JPEG they are fades still
    const sky = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b3a7a"/><stop offset="1" stop-color="#ffd0a0"/></linearGradient>
      <radialGradient id="b" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#a01020"/></radialGradient></defs><rect width="300" height="200" fill="url(#s)"/><circle cx="90" cy="90" r="60" fill="url(#b)"/><path d="M190 160L230 60L270 160Z" fill="#203020"/></svg>`;
    const fades = () => wp.evaluate(() => window.__lab.state.subpaths.map(s => s.fill.grad ? [s.fill.grad.type, ...[0, 1].map(k => s.fill.grad.stops.at(-k)[1])] : [s.fill.color]));
    await open('sky.png', await file(sky, 'image/png'));
    const F = await fades(), near = (a, b, by) => [1, 3, 5].every(k => Math.abs(parseInt(a.slice(k, k + 2), 16) - parseInt(b.slice(k, k + 2), 16)) <= by);
    if (F.map(f => f[0]).join() !== 'linear,radial,#203020' || !near(F[0][1], '#1b3a7a', 8) || !near(F[0][2], '#ffd0a0', 8) || !near(F[1][1], '#ffffff', 12)) throw new Error('fades: ' + JSON.stringify(F));
    await open('dusk.jpg', await file(sky, 'image/jpeg'));
    const J = (await fades()).map(f => f[0]);
    if (J.length !== 3 || J[0] !== 'linear' || J[1] !== 'radial' || !near(J[2], '#203020', 16)) throw new Error('fades in a JPEG: ' + J);
    // (the same day, Tom: "yes, work on cleaner JPEG outlines next"): an outline two pixels wide about a fade, and a letter on it with its inside
    await open('button.jpg', await file(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fb7ff"/><stop offset="1" stop-color="#1f5fd0"/></linearGradient></defs>
      <rect width="300" height="200" fill="#ffffff"/><rect x="40" y="30" width="220" height="140" rx="24" fill="url(#s)" stroke="#123a80" stroke-width="2"/><circle cx="150" cy="100" r="14" fill="none" stroke="#ffffff" stroke-width="4"/></svg>`, 'image/jpeg'));
    const B = (await fades()).map(f => f[0]);
    if (B.length > 6 || !B.includes('linear') || !B.some(c => c[0] === '#' && near(c, '#123a80', 24)) || B.filter(c => c[0] === '#' && near(c, '#ffffff', 12)).length !== 2) throw new Error('an outline in a JPEG: ' + B);
    // SHADOWS (the same day, Tom: "yes", to soft shadows next): two white cards near enough for their shadows to run together, the ground nearly as white,
    // and a button on one with a shadow of its own, are four shapes, three with a shadow, which is as dark, as far off and as blurred as it was; and in a JPEG too
    const page = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><defs><filter id="a" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-opacity="0.25"/></filter>
      <filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="3" dy="3" stdDeviation="2.5" flood-color="#103080" flood-opacity="0.5"/></filter></defs><rect width="300" height="200" fill="#f4f5f7"/>
      <rect x="30" y="35" width="110" height="120" rx="12" fill="#ffffff" filter="url(#a)"/><rect x="156" y="35" width="110" height="120" rx="12" fill="#ffffff" filter="url(#a)"/><rect x="50" y="95" width="60" height="34" rx="8" fill="#2f80ed" filter="url(#b)"/></svg>`;
    for (const [name, type, by] of [['page.png', 'image/png', 1], ['page.jpg', 'image/jpeg', 2]]) {
      await open(name, await file(page, type));
      // (each shape's colour, and its shadow in the picture's pixels, told by how wide the first card is)
      const got = await wp.evaluate(() => { const S = window.__lab.state.subpaths, w = s => Math.max(...s.leafX) - Math.min(...s.leafX), one = w(S[0]) / 300;
        return S.map(s => [s.fill.color, w(s) / one, ...(s.eff && s.eff.cast || []).flatMap(c => [c.x / one, -c.y / one, c.r / one, c.a, c.color])]); });
      const like = (g, c, w, x, y, r, a, k) => g && near(g[0], c, 8 * by) && Math.abs(g[1] - w) < 2 * by && Math.abs(g[2] - x) < 0.6 * by && Math.abs(g[3] - y) < 0.6 * by && Math.abs(g[4] - r) < 0.8 * by && Math.abs(g[5] - a) < 0.06 * by && near(g[6], k, 30 * by);
      const cards = got.filter(g => like(g, '#ffffff', 110, 0, 5, 6, 0.25, '#000000')).length, button = got.filter(g => g.length > 2 && near(g[0], '#2f80ed', 8 * by) && Math.abs(g[2] - 3) < 0.6 * by && Math.abs(g[3] - 3) < 0.6 * by).length;
      if (got.length > 3 + by || cards !== 2 || button !== 1 || got[0].length > 2 || !near(got[0][0], '#f4f5f7', 4 * by)) throw new Error('shadows in ' + name + ': ' + JSON.stringify(got));
    }
    if (!/with 3 shadows/.test(await wp.evaluate(() => document.getElementById('status').textContent))) throw new Error('the shadows are not told of');
    // LETTERS PUT TOGETHER (the same day, Tom: "yes, fix the missing letters first"): a page of 196 words, 980 letters, keeps the
    // thin ones and the dots of its i's, and each word is one group
    {
      let d = '';
      for (let row = 0; row < 14; row++) for (let col = 0; col < 14; col++) for (let k = 0; k < 5; k++) {
        const x = 8 + col * 42 + k * 4 + 0.3, y = 10 + row * 20;
        d += k % 2 ? `M${x} ${y + 4}h1.6v8h-1.6zM${x} ${y + 0.7}h1.6v1.6h-1.6z` : `M${x} ${y}h1.6v12h-1.6z`; // an i, or an l
      }
      const text = await file(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300" width="600" height="300"><path fill="#fff" d="M0 0H600V300H0Z"/><path fill="#222" d="${d}"/></svg>`, 'image/png', 600, 300);
      await wp.setInputFiles('#fLoad', { name: 'letters.png', mimeType: 'image/png', buffer: Buffer.from(text, 'base64') });
      await wp.waitForFunction(() => document.getElementById('status').textContent.startsWith('traced letters'), null, { timeout: 30000 });
      const [marks, words, five] = await wp.evaluate(() => {
        const g = new Map(), s = window.__lab.state.subpaths;
        for (const x of s) if (x.gid != null) g.set(x.gid, (g.get(x.gid) || 0) + 1);
        return [s.length, g.size, [...g.values()].filter(n => n === 7).length];
      });
      if (marks !== 1 + 196 * 7 || words !== 196 || five !== 196) throw new Error(`a page of letters: ${marks} marks of 1373, ${words} words of 196, ${five} of them whole`);
      await open('scene.png', png);
    }
    // THE WORDS OF A TRACED PICTURE (the same day, Tom: "yes", to editable words; picture-words.js). The reader is a stand-in here, which knows
    // the words and reads one wrong. Nothing is fetched until it is asked for; reading moves nothing; of a line retyped only what was
    // changed is set again, so the word read wrong stays as it was; white letters that are holes in a button are letters too
    {
      const fetched = [], isReader = u => /jsdelivr/.test(u.href);
      await wp.route(isReader, r => { fetched.push(r.request().url()); return r.abort(); });
      const W = [['Hello', 30, 60], ['big', 104, 60], ['word', 153, 60], ['Send', 70, 141], ['it', 140, 141]],
        art = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#ffffff"/><rect x="30" y="110" width="160" height="50" fill="#0f7a52"/><g font-family="Arial, sans-serif" font-size="26">`
          + W.map(([t, x, y], i) => `<text x="${x}" y="${y}" fill="${i < 3 ? '#222222' : '#ffffff'}">${t}</text>`).join('') + '</g></svg>',
        pic = await file(art, 'image/png');
      await open('words.png', pic);
      const offer = wp.locator('#wordsOffer'), said = () => wp.textContent('#wordsSaid');
      if (!await offer.isVisible()) throw new Error('its words are not offered: ' + await wp.evaluate(() => window.__lab.state.subpaths.length + ' shapes, ' + document.getElementById('status').textContent));
      if (fetched.length) throw new Error('the reader was fetched before it was asked for: ' + fetched);
      const seen = () => wp.evaluate(() => { const S = window.__lab.state.subpaths; return {
        n: S.length, holes: S.reduce((n, s) => n + (s._lazy.holes || []).length, 0), at: S.map(s => s._lazy.box.map(v => +v.toFixed(5)).join()),
        lines: S.filter(s => s.typed).map(s => ({ t: s.typed.l[0].r.map(r => r[0]).join(''), kept: !!s.typed.w, all: S.filter(q => q.gid === s.gid).map(q => q._lazy.box.slice()), w: s.typed.w })) }; });
      const was = await seen();
      // it cannot be had: that is said, and nothing changes
      await wp.click('#bReadWords');
      await wp.waitForFunction(() => /could not be read/.test(document.getElementById('wordsSaid').textContent), null, { timeout: 15000 });
      if (!fetched.length || !await wp.isVisible('#bReadWords') || JSON.stringify(await seen()) !== JSON.stringify(was)) throw new Error('without its reader: ' + await said());
      // …it is slow, and is stopped
      await wp.evaluate(W => {
        const g = document.createElement('canvas').getContext('2d'); g.font = '26px Arial, sans-serif';
        const word = ([t, x, y]) => { const m = g.measureText(t); return { text: t === 'word' ? 'ward' : t, confidence: 90, bbox: { x0: 2 * (x - m.actualBoundingBoxLeft), y0: 2 * (y - m.actualBoundingBoxAscent), x1: 2 * (x + m.actualBoundingBoxRight), y1: 2 * (y + m.actualBoundingBoxDescent) } }; };
        window.__slow = true;
        window.Tesseract = { createWorker: async () => ({ setParameters: async () => {}, terminate: async () => { window.__ended = (window.__ended || 0) + 1; },
          recognize: () => window.__slow ? new Promise(() => {}) : Promise.resolve({ data: { blocks: [{ paragraphs: [{ lines: [{ words: W.slice(0, 3).map(word) }, { words: W.slice(3).map(word) }] }] }] } }) }) };
      }, W);
      await wp.click('#bReadWords');
      await wp.waitForFunction(() => /Reading/.test(document.getElementById('tracingName').textContent) && !document.getElementById('tracing').hidden);
      await wp.waitForTimeout(150);
      await wp.click('#bTracingStop');
      await offer.waitFor({ state: 'visible' });
      if (await wp.evaluate(() => window.__ended) !== 1 || JSON.stringify(await seen()) !== JSON.stringify(was)) throw new Error('stopped, the reader goes on, or something changed');
      // …it reads
      await wp.evaluate(() => window.__slow = false);
      await wp.click('#bReadWords');
      await wp.waitForFunction(() => /Double-click/.test(document.getElementById('wordsSaid').textContent), null, { timeout: 15000 });
      const read = await seen(), line = (s, t) => s.lines.find(l => l.t.includes(t));
      if (read.lines.map(l => l.t).sort().join('|') !== 'Hello big ward|Send it' || !read.lines.every(l => l.kept)) throw new Error('the lines read: ' + JSON.stringify(read.lines.map(l => l.t)));
      if (!was.at.every(b => read.at.includes(b)) || was.n + was.holes !== read.n + read.holes || read.n - was.n < 5) throw new Error(`reading moved something, or the button's letters are holes still: ${was.n} shapes and ${was.holes} holes, then ${read.n} and ${read.holes}`);
      const retype = async (name, text) => {
        const p = await wp.evaluate(name => { const S = window.__lab.state.subpaths, s = S.find(q => q.typed && q.typed.l[0].r.map(r => r[0]).join('') === name), r = document.getElementById('cv').getBoundingClientRect();
          window.__box.select(S.map((q, i) => q.gid === s.gid ? i : -1).filter(i => i >= 0)); const b = window.__box.handles().box; window.__box.select([]); return { x: r.left + (b.x0 + b.x1) / 2, y: r.top + (b.y0 + b.y1) / 2 }; }, name);
        await wp.mouse.dblclick(p.x, p.y);
        if (await wp.inputValue('#textAt textarea') !== name) throw new Error('the box to retype ' + name + ' in does not say it');
        await wp.fill('#textAt textarea', text); await wp.keyboard.press('Enter'); await wp.waitForTimeout(100);
        return line(await seen(), text);
      };
      const of = (l, k) => l.all.filter((_, i) => l.w[i] === k), A = line(read, 'Hello'), B = await retype('Hello big ward', 'Hello enormous ward'),
        same = (P, Q) => P.length === Q.length && P.every((p, i) => p.every((v, j) => Math.abs(v - Q[i][j] - (j % 2 ? 0 : P[0][0] - Q[0][0])) < 1e-6));
      if (!B || !B.kept || !same(of(A, 0), of(B, 0)) || of(A, 0)[0][0] !== of(B, 0)[0][0]) throw new Error('the word before what was changed is not as it was');
      if (!same(of(A, 2), of(B, 2)) || of(B, 2)[0][0] - of(A, 2)[0][0] < 0.05) throw new Error('the word after it is not as it was, further along');
      const mid = l => (Math.min(...l.all.map(b => b[0])) + Math.max(...l.all.map(b => b[2]))) / 2, C = line(read, 'Send'), D = await retype('Send it', 'Send it now');
      if (!D || !D.kept || Math.abs(mid(C) - mid(D)) > 0.01) throw new Error(`a button's words are not in its middle: ${mid(C)}, then ${D && mid(D)}`);
      // saved, and opened again
      const [dl2] = await Promise.all([wp.waitForEvent('download', { timeout: 30000 }), wp.evaluate(() => document.getElementById('bExportSvg').click())]), n = (await seen()).n;
      await wp.setInputFiles('#fLoad', { name: 'again.svg', mimeType: 'image/svg+xml', buffer: await readFile(await dl2.path()) });
      await wp.waitForFunction(() => /^again/.test(document.getElementById('status').textContent), null, { timeout: 15000 });
      const back = await seen();
      if (back.n !== n || back.lines.map(l => l.t).sort().join('|') !== 'Hello enormous ward|Send it now' || !back.lines.every(l => l.kept)) throw new Error('opened again: ' + back.n + ' shapes of ' + n + ', ' + JSON.stringify(back.lines.map(l => l.t)));
      await wp.evaluate(() => delete window.Tesseract);
      await wp.unroute(isReader);
      await open('scene.png', png);
    }
    // IN THE BACKGROUND (the same day, Tom: "yes, move tracing to the background next"): a notice says so, the page goes on
    // the while, Stop ends it and leaves the page as it was, and so does opening another; nothing changes under a hand that is down
    {
      const list = () => wp.evaluate(() => window.__lab.state.subpaths.length), was = await list(), slow = await file('', 'image/png'), notice = wp.locator('#tracing');
      const give = (name, b64) => wp.setInputFiles('#fLoad', { name, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
      await wp.evaluate(() => { const W = window.Worker; window.__workers = 0; window.Worker = class extends W { constructor(...a) { super(...a); window.__workers++; this.addEventListener('message', () => window.__came = true); } }; });
      await give('slow.png', slow);
      await notice.waitFor({ state: 'visible' });
      if (!/slow\.png/.test(await notice.textContent()) || await wp.evaluate(() => window.__workers) !== 1) throw new Error('it is not traced in a worker, or the notice does not say so');
      await wp.click('#bTracingStop');
      await notice.waitFor({ state: 'hidden' });
      if (await list() !== was || !/stopped/.test(await wp.evaluate(() => document.getElementById('status').textContent))) throw new Error('Stop does not stop it');
      await give('slow.png', slow);
      await notice.waitFor({ state: 'visible' });
      const hand = k => wp.evaluate(k => window.dispatchEvent(new PointerEvent(k)), k);
      await give('two.png', await file(page, 'image/png'));
      await wp.waitForFunction(() => /two\.png/.test(document.getElementById('tracing').textContent));
      await hand('pointerdown');
      await wp.waitForFunction(() => window.__came, null, { timeout: 20000 });
      await wp.waitForTimeout(300);
      if (await list() !== was || await notice.isHidden()) throw new Error('the page changed under a hand');
      await hand('pointerup');
      await wp.waitForFunction(() => document.getElementById('status').textContent.startsWith('traced two'), null, { timeout: 20000 });
      if (await list() !== 4) throw new Error('the picture opened last is not the one on the page: ' + await list());
    }
    const jpg = await open('photo.jpg', await file(art(true), 'image/jpeg'));
    if (jpg.split(' ').length > 14 || new Set(jpg.split(' ')).size > 7) throw new Error('as a JPEG: ' + jpg);
    const bare = await open('bare.png', await file(art(false), 'image/png'));
    if (bare.split(' ').length !== 6 || bare.includes('#9ad1d4')) throw new Error('on a clear ground: ' + bare);
    await open('noise.png', await file('', 'image/png'));
    if (!/poster/.test(await wp.evaluate(() => document.getElementById('status').textContent))) throw new Error('noise was taken for a drawing');
  } catch (e) {
    failures.push(`[a picture as shapes] ${e.message}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a picture opens as a shape for each thing in it, in its colours, with no gaps`);
  await wp.close();
}

/* GROUPS THAT ARE SAVED (27 Dec 2026, Tom: "yes, work on groups next"). Two words and a square, a group a word with its name.
   They are so again from a .tvf, from two of them end to end or opened at once, from a link, and from a copy,
   on the page or as text. A paste is one group, of those: saved, reloaded and undone it is still, and taken apart it gives them
   back. One word copied is that word's group. A word that morphs into another gives both back whole from a link. A file from
   before says no groups and has none.
   And from a saved SVG (the same day, Tom: "yes, work on saved SVGs next"), where a group is a <g> with its name, in two when others are
   drawn between, and a shadow over parts of two is one still. A shape's name and note come back too, and an arrow is one line, unless another program has
   changed it; one that only writes the same line another way has not. */
T.current = 'groups that are saved';
{
  const zlib = await import('node:zlib');
  let gp;
  const page = async href => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }); gp = await c.newPage();
    gp.on('pageerror', e => failures.push(`[groups that are saved] ${e.message}`));
    await gp.route(/fonts\.g/, r => r.abort()); await gp.goto(href, { waitUntil: 'load' }); await up();
    if (/#/.test(href)) { await gp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box.count(), null, { timeout: 15000 }); await gp.waitForTimeout(500); }
  };
  const up = async () => { await gp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await gp.waitForTimeout(500); };
  const before = failures.length, home = new URL('draw.html', base).href;
  // each group as its name and how many shapes it has, and a shape in none as a dot, in the order they are drawn
  const are = () => gp.evaluate(() => { const G = new Map(), out = []; for (const s of window.__lab.state.subpaths) { if (s.gid == null) { out.push('.' + (s.gname || '')); continue; } if (!G.has(s.gid)) { G.set(s.gid, { n: 0, name: '' }); out.push(G.get(s.gid)); } const g = G.get(s.gid); g.n++; if (s.groupLead) g.name += (s.gname || '-') + ' '; } return out.map(g => g.n ? g.name + g.n : g).join(' | '); });
  const is = async (how, want) => { const got = await are(); if (got !== want) throw new Error(`${how}: ${got}, and not ${want}`); };
  const open = async (id, name, ...texts) => { await gp.setInputFiles(id, texts.map((t, i) => ({ name: i + name, mimeType: 'text/plain', buffer: Buffer.from(t) }))); await gp.waitForTimeout(800); };
  const save = async () => { const [dl] = await Promise.all([gp.waitForEvent('download', { timeout: 30000 }), gp.evaluate(() => document.getElementById('bSaveTvf').click())]); return readFile(await dl.path(), 'utf8'); };
  const paste = text => gp.evaluate(t => { window.__lab.state.subpaths = []; const d = new DataTransfer(); d.setData('text/plain', t); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, text);
  const pick = at => gp.evaluate(at => window.__box.select(at || [...Array(window.__box.count()).keys()]), at);
  const apart = async (how, want) => { await pick(); await gp.keyboard.press('Shift+G'); await is(how, want); };
  const link = () => gp.evaluate(() => window.__sceneShare().then(r => r.link));
  try {
    await page(home);
    const file = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect x="150" y="60" width="30" height="30" fill="#208040"/><text x="10" y="40" font-size="30">abc</text><text x="10" y="80" font-size="30">code</text></svg>',
      say = '. | abc 3 | code 4', nest = '- 8';
    await open('#fLoad', 'two.svg', file);
    await is('opened', say);
    const first = await link(), tvf = await save();
    if ((tvfWhole(tvf).match(/^#meta (group|name).*$/mg) || []).join() !== '#meta group:1 = abc,#meta group:1,#meta group:1,#meta group:2 = code,#meta group:2,#meta group:2,#meta group:2') throw new Error('the .tvf: ' + tvf.match(/^#meta (group|name).*$/mg));
    await open('#fLoadTvf', 'two.tvf', tvf);
    await is('a .tvf', say);
    await open('#fLoadTvf', 'twice.tvf', tvf + '\n' + tvf);
    await is('two end to end', say + ' | ' + say);
    await open('#fLoadTvf', 'two.tvf', tvf, tvf);
    await is('two opened at once', say + ' | ' + say);
    await open('#fLoadTvf', 'old.tvf', tvf.replace(/^#meta group.*\n/mg, ''));
    await is('a file from before', Array(8).fill('.').join(' | '));
    // a paste is a group of them, and stays one
    await paste(tvf); await is('pasted', nest);
    const deep = await save();
    await gp.waitForTimeout(1200); await gp.reload(); await up();
    await is('pasted, after a reload', nest); await apart('taken apart after a reload', say);
    await open('#fLoadTvf', 'deep.tvf', deep);
    await is('a group of groups', nest); await apart('a group of groups, taken apart', say);
    await gp.evaluate(() => window.__lab.undo()); await is('undone', nest); await apart('taken apart again', say);
    // copied: all of it and one word, on the page and as text
    await pick(); await gp.keyboard.press('Control+c');
    await paste(''); await is('copied on the page', nest); await apart('copied on the page, taken apart', say);
    await pick([1, 2, 3]); const word = await gp.evaluate(() => window.__lab.tvfForCurrent().text); await gp.keyboard.press('Control+c');
    await paste(''); await is('a word copied on the page', 'abc 3');
    await paste(word); await is('a word as text', 'abc 3');
    // a link, and a word that morphs into the other
    await page(first); await is('a link', say);
    const live = { v: 1, name: 'live', play: false, loop: 2, exact: true, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">' + [10, 30, 100, 120, 160].map((x, i) => `<path d="M${x} 20h12v${20 + 4 * i}h-12Z" fill="#305080"/>`).join('') + '</svg>', morphs: [{ keys: [[0, 1], [2, 3]] }], groups: ['1 = a¦b', '1', '2 = cd', '2', ''], names: ['', '', '', '', 'one'] };
    const scene = d => home + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(d))).toString('base64url');
    for (const [how, href, want] of [['a live link', scene(live), 'a|b 2 | cd 2 | .one'], ['its own link', null, '- 2 | - 2 | .one']]) {
      await page(href || await link());
      if (await gp.evaluate(() => window.__box.morph().runs.length) !== 2) throw new Error(how + ' has no two pieces live');
      const again = await link();
      await gp.evaluate(() => window.__anim.press('exit')); await gp.waitForTimeout(200);
      await is(how + ', the morph ended', want);
      if (href) await page(again);
    }
    // a saved SVG: words, a shape with a note and one between two of a group, and arrows, one of them in it
    await page(home);
    const svgOf = body => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">' + body + '</svg>', box = (x, more = '/>') => `<rect x="${x}" y="5" width="12" height="12" fill="#208040"${more}`,
      tip = '<marker id="m" orient="auto-start-reverse" markerWidth="6" markerHeight="6" refX="5" refY="3"><path d="M0 0L6 3L0 6Z"/></marker><filter id="f"><feDropShadow dx="1" dy="1" stdDeviation="1"/></filter>',
      full = svgOf(`<defs>${tip}</defs>` + box(5) + box(25, '><title>The "ball" &amp; co</title><desc>round\nenough</desc></rect>') + box(45) + '<text x="10" y="50" font-size="20">A|b</text><text x="60" y="50" font-size="20">A|b</text>'
        + '<path id="wire" d="M10 80C40 60 60 95 90 80" fill="none" stroke="#305080" stroke-width="2" stroke-dasharray="6 3" marker-end="url(#m)"/><path d="M110 80H180" stroke="#305080" stroke-width="2" marker-start="url(#m)" marker-end="url(#m)"/>');
    const all = async () => await are() + ' ' + await gp.evaluate(() => JSON.stringify(window.__lab.state.subpaths.map(s => [s.note || '', s.lineStyle && s.lineStyle.arrows || 0, s.lineStyle && s.lineStyle.head ? s.lineStyle.head.map(v => Math.round(v * 10)) : 0, s.gid != null && !s.groupLead && s.gname || ''].join()).filter(t => t !== ',0,0,')));
    const saveSvg = async () => { const [dl] = await Promise.all([gp.waitForEvent('download', { timeout: 30000 }), gp.evaluate(() => document.getElementById('bExportSvg').click())]); return readFile(await dl.path(), 'utf8'); };
    const same = async how => { const was = await all(), svg = await saveSvg(); await open('#fLoad', 'again.svg', svg); const now = await all(); if (now !== was) throw new Error(`${how}, saved as an SVG: ${now}, and not ${was}`); return svg; };
    await open('#fLoad', 'full.svg', full);
    const n = await gp.evaluate(() => window.__box.count());
    await pick([0, 2, n - 1]); await gp.keyboard.press('g');
    if (!/^- 3 \| \.The "ball" & co \| A\|b 3 \| A\|b 3 \| \.wire \["round enough,0,0,",",1,\d+,\d+,0,",",2,\d+,\d+,0,"\]$/.test((await all()).replace(/\\n/g, ' '))) throw new Error('drawn: ' + await all());
    const svg = await same('a drawing'), tree = await gp.evaluate(t => { const d = new DOMParser().parseFromString(t, 'image/svg+xml'), ids = [...d.querySelectorAll('[id]')].map(e => e.id); return [[...d.querySelectorAll('g[data-tvf-group]')].map(g => (g.id || '-') + ' ' + ([...g.children].find(c => c.localName === 'title') || { textContent: '-' }).textContent + ' ' + g.querySelectorAll('path').length).join(', '), new Set(ids).size === ids.length, !!d.querySelector('parsererror')].join(' '); }, svg);
    if (tree !== '- - 1, - - 1, A_b A|b 3, A_b_2 A|b 3, - - 3 true false') throw new Error('the groups in the SVG: ' + tree);
    // its first line written another way, and moved by another program
    const line = / data-tvf-line="[^"]*">.*\s*<path d="(M[^"]*)"/.exec(svg)[1], count = async text => { await open('#fLoad', 'line.svg', svg.replace(`"${line}"`, () => `"${text}"`)); return await gp.evaluate(() => window.__box.count()); };
    if (await count(line.replace(/ /g, ',').replace(/,?([MC]),?/g, '\n$1 ')) !== n || await count(line.replace(/^M\S+/, 'M70')) !== n + 1) throw new Error('an arrow written another way, or moved, is not as many shapes as it is');
    await paste(svgOf('<text x="10" y="50" font-size="20">abc</text>' + box(5, '><title>nose</title></rect>'))); if (await all() !== '- 4 [",0,0,nose"]') throw new Error('a pasted SVG: ' + await all()); // (nose is a shape's name, and not the file's)
    await same('a paste'); await apart('a paste saved as an SVG, taken apart', 'abc 3 | .');
    await open('#fLoad', 'shadow.svg', svgOf(`<defs>${tip}</defs><g filter="url(#f)">${box(5) + box(25) + box(45)}</g>` + box(65)));
    await pick([0, 1]); await gp.keyboard.press('g'); await pick([2, 3]); await gp.keyboard.press('g'); await is('a shadow over two groups', '- 2 | - 2');
    if ((await same('a shadow over two groups')).match(/ filter=/g).length !== 1) throw new Error('a shadow over two groups is more than one in the SVG');
    await open('#fLoad', 'before.svg', svgOf('<g><title>ball</title>' + box(5) + '</g><g><title>row</title>' + box(25) + box(45) + '</g><clipPath id="c"><rect x="0" y="0" width="200" height="43"/></clipPath><text x="10" y="50" font-size="20" clip-path="url(#c)">abc</text>'));
    await is('an SVG from before, and a word cut short', '.ball | . | . | abc 3');
  } catch (e) {
    failures.push(`[groups that are saved] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} groups come back from a .tvf, an SVG, a link, a copy, a reload and an undo, with the groups inside them`);
  await gp.close();
}

/* WORDS TYPED OVER (27 Dec 2026, Tom: "yes", to words that can be edited next). A label of an opened SVG is retyped where it stands.
   No font has to be a given one: what a label must look like is what the same file looks like with those words written in it, read by the
   same page, colour for colour. Retyped here, by a double-click or a tap of the text tool: a line held by its middle, whose bold part stays bold; one on a tilt; one
   of two lines, given a third; one in the middle of its box; letters with a line drawn behind them; a web page's word on its background; one letter. Then after each way
   a drawing is moved, saved, sent and copied; as one of a group; repainted; made bold in the strip. Left as it was, or a letter
   short, it is not set again. */
T.current = 'words typed over';
{
  const before = failures.length, home = new URL('draw.html', base).href;
  let wp;
  const page = async href => {
    if (wp) await wp.context().close();
    wp = await (await browser.newContext({ viewport: { width: 1000, height: 760 } })).newPage();
    wp.on('pageerror', e => failures.push(`[words typed over] ${e.message}`));
    await wp.route(/fonts\.g/, r => r.abort()); await wp.goto(href, { waitUntil: 'load' }); await up();
    if (/#/.test(href)) await wp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box.count() > 5, null, { timeout: 15000 });
  };
  const up = async () => { await wp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await wp.waitForTimeout(400); };
  const open = (id, name, text) => opened(wp, id, name, text);
  const save = async id => { const [dl] = await Promise.all([wp.waitForEvent('download', { timeout: 30000 }), wp.evaluate(id => document.getElementById(id).click(), id)]); return readFile(await dl.path(), 'utf8'); };
  // the drawing, a colour a line: where its shapes are and how many there are
  const seen = () => wp.evaluate(() => { const G = {}; for (const [i, s] of window.__lab.state.subpaths.entries()) { if (!s._lazy) throw new Error(`shape ${i} (${s.gname}) is no longer exact`); const k = s.fill && s.fill.color || s.stroke, b = s._lazy.box, g = G[k] = G[k] || [9, 9, -9, -9, 0]; [0, 1].forEach(i => g[i] = Math.min(g[i], b[i])); [2, 3].forEach(i => g[i] = Math.max(g[i], b[i])); g[4]++; } return G; });
  // …against what it must be, wherever the white page under it has been put
  const same = async (how, want) => {
    const got = await seen(), P = want['#ffffff'], Q = got['#ffffff'], on = b => b.map((v, i) => i < 4 ? Q[i % 2] + (v - P[i % 2]) * (Q[2 + i % 2] - Q[i % 2]) / (P[2 + i % 2] - P[i % 2]) : v), off = Object.keys({ ...want, ...got }).filter(k => !got[k] || !want[k] || on(want[k]).some((v, i) => !(Math.abs(v - got[k][i]) < 0.006)));
    if (off.length) throw new Error(`${how}: ` + off.map(k => `${k} at ${got[k] && got[k].map(v => +v.toFixed(3))} and not ${want[k] && on(want[k]).map(v => +v.toFixed(3))}`).join('; '));
  };
  const pick = at => wp.evaluate(at => window.__box.select(at || [...Array(window.__box.count()).keys()]), at);
  // the middle, on the screen, of the n shapes of the label called this
  const at = (name, n) => wp.evaluate(([name, n]) => {
    const i = window.__lab.state.subpaths.findIndex(s => s.typed && (s._inner ? s._inner.name : s.gname) === name), was = window.__box.selected(), r = document.getElementById('cv').getBoundingClientRect();
    if (i < 0) throw new Error(`no label is called ${name}`);
    window.__box.select([...Array(n).keys()].map(k => i + k)); const b = window.__box.handles().box; window.__box.select(was);
    return { x: r.left + (b.x0 + b.x1) / 2, y: r.top + (b.y0 + b.y1) / 2, i };
  }, [name, n]);
  const box = () => wp.evaluate(() => { const i = document.querySelector('#textAt textarea'); return i && i.value; });
  const type = async (name, n, text, keep) => {
    const p = await at(name, n);
    if (await wp.evaluate(() => window.__strip.mode === 'text')) await wp.mouse.click(p.x, p.y); else await wp.mouse.dblclick(p.x, p.y);
    const was = await box();
    if (was === null) throw new Error(`no box to retype ${name} in`);
    if (keep) await wp.keyboard.press('Control+End');
    for (const [i, line] of text.split('\n').entries()) { if (i) await wp.keyboard.press('Shift+Enter'); await wp.keyboard.type(line); }
    await wp.keyboard.press('Enter'); await wp.waitForTimeout(100);
    return was;
  };
  const toolOff = async () => { if (await wp.evaluate(() => window.__strip.mode === 'text')) await wp.click('#bText'); };
  const names = () => wp.evaluate(() => { const G = new Map(), out = []; for (const s of window.__lab.state.subpaths) { if (s.gid == null) out.push(s.gname || '.'); else if (!G.has(s.gid)) { G.set(s.gid, 1); out.push(s.gname || '-'); } } return out.join(' | '); });
  const file = (a = 'One ', b = 'two', c = 'a&lt;b&gt; g', d = '', e = 'Hoe', f = 'page', g = 'b', ink = '#0000a0') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120"><style>.big { font: 16px sans-serif }</style><rect width="200" height="120" fill="#ffffff"/>
    <text class="big" x="60" y="20" text-anchor="middle" fill="#a00000">${a}<tspan font-weight="bold" fill="${ink}">${b}</tspan></text>
    <g transform="translate(110 22) rotate(12)"><text class="big" letter-spacing="2" fill="#00a000">${c}</text></g>
    <text class="big" x="10" y="50" fill="#006060"><tspan x="10">first</tspan><tspan x="10" dy="18">second</tspan>${d}</text>
    <text class="big" x="150" y="68" text-anchor="end" fill="#a0a000" stroke="#00a0a0" stroke-width="3" paint-order="stroke">${e}</text>
    <foreignObject x="100" y="80" width="90" height="30"><div xmlns="http://www.w3.org/1999/xhtml" style="text-align:center;font:16px/20px serif;color:#a000a0"><span style="background:#ffe0a0">${f}</span></div></foreignObject>
    <text class="big" x="185" y="72" text-anchor="middle" fill="#603000">${g}</text></svg>`;
  try {
    await page(home);
    const now = ['A longer ', 'two', 'x&amp;y', '<tspan x="10" dy="18">third</tspan>', 'Rake', 'pages', 'ox'], looks = {};
    for (const [how, ...words] of [['new', ...now], ['next', 'A longer ', 'ten', ...now.slice(2)], ['red', 'A longer ', 'ten', ...now.slice(2, 7), '#ff0000'], ['bold', '<tspan font-weight="bold">A longer </tspan>', ...now.slice(1)], ['old']]) { await open('#fLoad', 'words.svg', file(...words)); looks[how] = await seen(); }
    // each kind of label
    const said = [];
    for (const [name, n, text, keep] of [['One two', 6, 'A longer two'], ['a‹b› g', 5, 'x&y'], ['first second', 12, '\nthird', true], ['Hoe', 6, 'Rake'], ['page', 5, 'pages'], ['b', 1, 'ox']]) said.push(await type(name, n, text, keep));
    if (said.join() !== 'One two,a<b> g,first\nsecond,Hoe,page,b') throw new Error('the boxes held ' + said);
    await same('retyped', looks.new);
    const called = '. | A longer two | x&y | first second third | Rake | pages | ox';
    if (await names() !== called) throw new Error('the labels are called ' + await names());
    // left as it was: by Escape, and by Enter with nothing changed
    const steps = () => wp.evaluate(() => window.__lab.state.subpaths.map(s => s._lazy.x.length).join()), kept = await steps();
    const p = await at('Rake', 8); await wp.mouse.click(p.x, p.y); await wp.keyboard.type('no'); await wp.keyboard.press('Escape'); await type('Rake', 8, 'Rake');
    if (await steps() !== kept) throw new Error('left as it was, it has changed');
    // after each way it is kept, moved or sent
    const tvf = await save('bSaveTvf'), svg = await save('bExportSvg'), link = await wp.evaluate(() => window.__sceneShare().then(r => r.link));
    const next = async how => { await type('A longer two', 10, 'A longer ten'); await same(how, looks.next); };
    await next('retyped again'); await wp.evaluate(() => window.__lab.undo()); await same('undone', looks.new); await next('undone, and retyped');
    await open('#fLoadTvf', 'words.tvf', tvf); await next('a .tvf');
    await wp.waitForTimeout(1200); await wp.reload(); await up(); await type('A longer ten', 10, 'A longer two'); await same('a reload', looks.new);
    // …copied where the browser refuses the clipboard, and says so only once the next label is open: the keyboard stays in its box
    await wp.evaluate(() => { navigator.clipboard.writeText = () => new Promise((_, no) => { new MutationObserver((_, o) => { if (document.querySelector('#textAt textarea')) { o.disconnect(); no(new Error('refused')); } }).observe(document.body, { childList: true }); }); });
    await toolOff(); await pick(); await wp.keyboard.press('Control+c'); await wp.evaluate(() => { const S = window.__lab.state, n = S.subpaths.length; S.subpaths = []; document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: new DataTransfer(), bubbles: true, cancelable: true })); if (S.subpaths.length !== n) throw new Error(`${S.subpaths.length} of ${n} shapes are pasted`); });
    await next('pasted, a group of them');
    // made smaller by a corner, all of it
    await open('#fLoad', 'words.svg', svg); await toolOff(); await pick(); await wp.keyboard.press('g');
    const B = await wp.evaluate(() => window.__box.handles().box), C = await wp.locator('#cv').boundingBox();
    await wp.mouse.move(C.x + B.x1, C.y + B.y1); await wp.mouse.down(); await wp.mouse.move(C.x + B.x1 - 90, C.y + B.y1 - 60, { steps: 4 }); await wp.mouse.up();
    const small = await seen(); if (!(small['#ffffff'][2] - small['#ffffff'][0] < 0.95 * (looks.new['#ffffff'][2] - looks.new['#ffffff'][0]))) throw new Error('it has not been made smaller');
    await next('a saved SVG, a group made smaller');
    // painted another colour it is retyped in that; and bold, in the strip
    await open('#fLoadTvf', 'words.tvf', tvf.replaceAll('#0000a0', '#ff0000')); await next('repainted').catch(() => 0); await same('repainted', looks.red);
    await open('#fLoadTvf', 'words.tvf', tvf); await pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); await wp.click('.add-strip [data-mode="text"] [aria-label="Bold"]'); await wp.waitForTimeout(100); await same('made bold', looks.bold);
    // held by its start in the file, and in the middle of its box: there it stays, and too long for it once, and smaller, it still does. The longest
    // of two that begin at one place, which fills its box, does not
    await open('#fLoad', 'boxes.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect x="20" y="10" width="60" height="24" fill="#e0e0ff"/><foreignObject x="20" y="12" width="60" height="20"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;justify-content:center;font:12px serif;color:#a00000">mid</div></foreignObject>
      <rect x="100" y="10" width="80" height="50" fill="#e0ffe0"/><g style="font:12px serif" fill="#0000a0"><text x="106" y="30" textLength="68">longest one</text><text x="106" y="50" fill="#00a000">two</text></g></svg>`);
    const middle = b => (b[0] + b[2]) / 2, first = await seen();
    if (await wp.evaluate(() => window.__lab.state.subpaths.some(s => s.typed && s.typed.l[0].a))) throw new Error('a label in a box is not held by its start');
    await type('mid', 3, 'much too long for its box'); const long = await seen(); await type('much too long for its b…', 20, 'mid'); const back = await seen(); await type('longest one', 10, 'short'); const short = await seen();
    for (const [how, b] of [['too long', long], ['short again', back]]) if (!(Math.abs(middle(b['#a00000']) - middle(b['#e0e0ff'])) < 0.02)) throw new Error(`${how}, a label is not in the middle of its box: ${middle(b['#a00000'])} in ${middle(b['#e0e0ff'])}`);
    if (!(long['#a00000'][0] > long['#e0e0ff'][0]) || !(long['#a00000'][2] < long['#e0e0ff'][2])) throw new Error(`too long, a label is at ${long['#a00000']}, in a box at ${long['#e0e0ff']}`);
    if (!(Math.abs(short['#0000a0'][0] - first['#0000a0'][0]) < 0.015) || !(short['#0000a0'][2] < first['#0000a0'][2] - 0.1)) throw new Error('one of a list has moved: ' + [short['#0000a0'], first['#0000a0']].join(' and '));
    // nor does one that fills its row of a table, where another row begins at its place and is not in the middle (31 Dec 2026). A column of such words that are all in the middle is not one, whatever stands in the next column
    const row = (x, y, w, c, s) => `<rect x="${x}" y="${y}" width="80" height="20" fill="#eeeeee"/><text x="${x + 6}" y="${y + 14}" fill="${c}"${w ? ` textLength="${w}"` : ''}>${s}</text>`;
    await open('#fLoad', 'rows.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100"><rect width="400" height="100" fill="#ffffff"/><g style="font:12px serif">${row(20, 10, 68, '#0000a0', 'filled row')}${row(20, 30, 0, '#00a000', 'two')}${row(20, 50, 0, '#00a0a0', 'three')}
      ${row(150, 10, 68, '#a000a0', 'middle one')}${row(150, 30, 67, '#a0a000', 'another one')}${row(280, 10, 0, '#600060', 'six')}</g></svg>`);
    const rows = await seen(); await type('filled row', 9, 'on'); await type('middle one', 9, 'on'); const on = await seen();
    if (!(Math.abs(on['#0000a0'][0] - rows['#0000a0'][0]) < 0.015) || !(on['#0000a0'][2] < rows['#0000a0'][2] - 0.1)) throw new Error('a word in a row of a table has moved: ' + [on['#0000a0'], rows['#0000a0']].join(' and '));
    if (!(Math.abs(middle(on['#a000a0']) - middle(rows['#a000a0'])) < 0.015) || !(on['#a000a0'][0] > rows['#a000a0'][0] + 0.1)) throw new Error('a word in the middle of a column has moved: ' + [on['#a000a0'], rows['#a000a0']].join(' and '));
    // drawn as an outline and filled in again, by the strip and by the panel, its letters are as they were, and its halo all along (28 Dec 2026)
    for (const way of ['.add-strip [data-mode="text"] [aria-label="Outline"]', '#textPopOutline']) {
      await open('#fLoadTvf', 'words.tvf', tvf); const L = await wp.evaluate(i => { const S = window.__lab.state.subpaths; return S.flatMap((s, k) => s.gid === S[i].gid ? [k] : []); }, (await at('Rake', 8)).i), press = () => wp.evaluate(way => document.querySelector(way).click(), way);
      const paint = () => wp.evaluate(() => window.__lab.state.subpaths.map(s => [s.fill && s.fill.color, s.stroke, s.lineWidth].join())), was = await paint();
      await pick(L); await press(); const lined = await paint(); await press(); const now = await paint(), off = lined.flatMap((v, k) => v === was[k] ? [] : [k]);
      if (now.map(v => v.replace(/,[^,]*$/, '')).join() !== was.map(v => v.replace(/,[^,]*$/, '')).join()) throw new Error(`${way}: outlined and filled again, ${L.map(k => now[k])} and not ${L.map(k => was[k])}`);
      if (off.length !== 4 || off.some(k => !L.includes(k) || !was[k].includes('#a0a000'))) throw new Error(`${way}: outlined, it changed ${off}`);
    }
    // a file opened again as leaves says its name again, and no longer that it is being read; and the panes of a window are inside its frame
    const twice = await wp.evaluate(() => { window.__lab.state.svgExact = false; }).then(async () => { for (let k = 0; k < 2; k++) await open('#fLoad', 'one.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M1 1H8V8H1Z"/></svg>'); await wp.waitForFunction(() => !/^parsing/.test(document.getElementById('status').textContent), null, { timeout: 5000 }).catch(() => 0); return wp.evaluate(() => { window.__lab.state.svgExact = true; return document.getElementById('status').textContent; }); });
    if (!twice.startsWith('one.svg')) throw new Error('a file opened twice says ' + twice);
    const panes = await wp.evaluate(() => { const [f, ...p] = window.__lab.PRIMITIVES.find(q => q.key === 'window').loops().map(l => [Math.min(...l.map(q => q.x)), Math.min(...l.map(q => q.y)), Math.max(...l.map(q => q.x)), Math.max(...l.map(q => q.y))]); return p.length === 4 && p.every(b => b.every((v, i) => i < 2 ? v > f[i] : v < f[i])); });
    if (!panes) throw new Error('the window\'s panes are not in its frame');
    // a letter short, it is letters
    await open('#fLoadTvf', 'words.tvf', tvf); const q = await at('Rake', 8); await pick([q.i + 2]); await wp.keyboard.press('Delete'); await wp.mouse.click(q.x, q.y); if (await box()) throw new Error('a label a letter short is opened to retype');
    await page(link); await next('a link');
  } catch (e) {
    failures.push(`[words typed over] ${e.message.split('\n')[0]} (${await where(wp, e)})`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a label of an opened SVG is retyped where it stands, as the file would have it, and after a save, a link, a copy and a move`);
  await wp.context().close();
}

/* A WORD OF THE TEXT TOOL'S, SAVED (29 Dec 2026, Tom: "work on retyping words next"). A word typed in draw comes back from a .tvf, an SVG and a
   link as a word: a tap of the text tool opens what it says, and retyped it stands as it would have had it been retyped before the save, as
   large, as turned, and in its colours. One that is turned, one drawn as an outline, one with a letter painted another colour (which an SVG
   had in the first one's), one letter with a hole, one made exact, whose text went until then ("yes, work on make exact next"),
   and one in a font of the page's own, which was retyped in a plain one. Two squares behind it are the group they were: in a link a word was counted as one
   shape and opened as five, so the group went to two of its letters. A letter short, or one of them copied by itself, it is letters;
   all of it copied, it is a word again. */
T.current = 'typed words saved';
{
  const before = failures.length, home = new URL('draw.html', base).href;
  let wp;
  const page = async href => {
    if (wp) await wp.context().close();
    wp = await (await browser.newContext({ viewport: { width: 1000, height: 760 } })).newPage();
    wp.on('pageerror', e => failures.push(`[typed words saved] ${e.message}`));
    await wp.route(/fonts\.g/, r => r.abort()); await wp.goto(href, { waitUntil: 'load' });
    await wp.waitForFunction(() => window.__lab && window.__box && window.__strip && !/scene=/.test(location.hash), null, { timeout: 60000 }); await wp.waitForTimeout(500);
    if (/#/.test(href)) await wp.waitForFunction(() => window.__lab.state.subpaths.some(s => s.fill && s.fill.color === '#eeeeee'), null, { timeout: 15000 });
  };
  const save = async id => { const [dl] = await Promise.all([wp.waitForEvent('download', { timeout: 30000 }), wp.evaluate(id => document.getElementById(id).click(), id)]); return readFile(await dl.path(), 'utf8'); };
  // the word against the page it lies on: its box in parts of that, its middle on the screen, its colours, and whether the squares, and they alone, are a group
  const seen = () => wp.evaluate(() => {
    const L = window.__lab, S = L.state.subpaths, r = document.getElementById('cv').getBoundingClientRect(), is = c => S.filter(s => s.fill && s.fill.color === c),
      box = W => { const P = W.map(s => s._lazy ? s._lazy.box : [[Math.min, s.leafX], [Math.min, s.leafY], [Math.max, s.leafX], [Math.max, s.leafY]].map(([f, v]) => f(...v))); return [0, 1, 2, 3].map(i => (i < 2 ? Math.min : Math.max)(...P.map(b => b[i]))); },
      back = is('#eeeeee'), two = is('#00aa00'), W = S.filter(s => !back.includes(s) && !two.includes(s)), B = box(back), b = box(W), m = L.worldToPx((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, r.width, r.height);
    return { b: b.map((v, i) => (v - B[i % 2]) / (B[2] - B[0])), at: [r.left + m.x, r.top + m.y], ink: [...new Set(W.map(s => s.fill ? s.fill.color : 'line ' + s.stroke))].sort().join(), n: W.length,
      two: two.length === 2 && two[0].gid != null && S.filter(s => s.gid === two[0].gid).map(s => two.includes(s)).join() === 'true,true' };
  });
  const type = async (what, text) => {
    await wp.evaluate(() => { if (window.__strip.mode !== 'text') document.getElementById('bText').click(); });
    await wp.mouse.click(...(await seen()).at);
    const was = await wp.evaluate(() => { const i = document.querySelector('#textAt textarea'); return i && i.value; });
    if (was !== what) throw new Error(`the box says ${JSON.stringify(was)} and not ${what}`);
    if (text) { await wp.keyboard.press('Control+A'); await wp.keyboard.type(text); await wp.keyboard.press('Enter'); await wp.waitForTimeout(100); }
    else await wp.keyboard.press('Escape');
  };
  const near = (how, a, b, by) => { const off = Math.max(...a.b.map((v, i) => Math.abs(v - b.b[i]))); if (off > by || a.ink !== b.ink || !a.two) throw new Error(`${how}: ${JSON.stringify([a, b])}`); };
  const setUp = (text, how) => wp.evaluate(([text, how]) => {
    const L = window.__lab, S = L.state;
    S.subpaths = []; L.loadSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><rect width="200" height="160" fill="#eeeeee"/><path d="M4 4H14V14H4Z" fill="#00aa00"/><path d="M186 4H196V14H186Z" fill="#00aa00"/></svg>', 'page', false, true);
    L.addTextShapes(text, { size: 0.15, outline: how === 'outline', family: how === 'own font' ? 'Page Own' : null });
    const I = S.subpaths.flatMap((s, i) => s.textMeta ? [i] : []);
    if (how === 'turned') { L.applyShapeSelection(new Set(I)); L.scaleActiveXY(0.8, 1.2); L.rotateActive(0.4); L.setSelectionFillColor('#cc2200'); }
    if (how === 'painted') S.subpaths[I[1]].fill = { color: '#cc2200', opacity: 1 };
    if (/^short/.test(how)) S.subpaths.splice(I[+how.slice(6)], 1);
    S.subpaths.push(...S.subpaths.splice(1, 2)); // (the squares after the word)
    const n = S.subpaths.length; L.applyShapeSelection(new Set([n - 2, n - 1])); L.groupActive(); L.pushHistory(); L.drawAll();
  }, [text, how]);
  const exact = async () => {
    await wp.evaluate(() => { const L = window.__lab; if (window.__strip.mode === 'text') document.getElementById('bText').click(); L.applyShapeSelection(new Set(L.state.subpaths.flatMap((s, i) => s.textMeta ? [i] : []))); }); await wp.waitForTimeout(150);
    await wp.mouse.click(...await wp.evaluate(() => { const b = window.__box.button('bt-mode'), c = document.getElementById('cv').getBoundingClientRect(); return [b.cx + c.left, b.cy + c.top]; }));
    await wp.waitForFunction(() => window.__lab.state.subpaths.every(s => s._lazy), null, { timeout: 20000 });
  };
  try {
    await page(home);
    const links = [], own = await wp.evaluate(async () => { // a font the page has and this machine does not know by that name, as a web font is
      document.head.append(Object.assign(document.createElement('style'), { textContent: `@font-face { font-family: 'Page Own'; src: ${['DejaVu Sans Mono', 'Liberation Mono', 'Courier New', 'Menlo', 'Consolas'].map(f => `local('${f}')`).join()}; }` }));
      return (await document.fonts.load('40px "Page Own"').catch(() => [])).length; });
    if (!own) console.log('     (no font to give the page as its own; that was not tried)');
    for (const [text, how, next] of [['Hello', '', 'Hollow'], ['Hello', 'exact', 'Hollow'], ['Hello', 'turned', 'Hollow'], ['O', 'outline', 'OX'], ['HOE', 'painted', 'HO'], ...own ? [['Hello', 'own font', 'Hollow']] : []]) { // (the last, since the next word typed is in its font)
      const name = `${text}${how && ', ' + how}`;
      await setUp(text, how); if (how === 'exact') await exact();
      const first = await seen(), tvf = await save('bSaveTvf'), svg = await save('bExportSvg');
      if (!first.two) throw new Error('the squares are not a group: ' + JSON.stringify(first));
      const link = await wp.evaluate(() => window.__sceneShare().then(r => r.link));
      await type(text, next); const want = await seen(); if (how === 'exact') near('retyped once made exact', want, links[0].want, 0.012);
      if (how !== 'own font') links.push({ name, text, next, first, want, link });
      for (const [id, file, data] of [['#fLoadTvf', 'w.tvf', tvf], ['#fLoad', 'w.svg', svg]]) {
        await opened(wp, id, file, data); near(`${name} in ${file}`, await seen(), first, 0.003);
        const again = await save(id === '#fLoad' ? 'bExportSvg' : 'bSaveTvf');
        await type(text, next); near(`${name} in ${file}, retyped`, await seen(), want, 0.012);
        await opened(wp, id, file, again); await type(text);
      }
    }
    // short of its first letter, and of an l in the middle, which leaves it as wide as it was
    for (const gone of [0, 3]) {
      await setUp('Hello', 'short ' + gone); const short = await save('bSaveTvf'); if (/#meta words:/.test(short)) throw new Error(`a word short of outline ${gone} is said as a word`);
      await opened(wp, '#fLoadTvf', 'short.tvf', short); await type('');
    }
    await setUp('HOE', ''); const half = await wp.evaluate(async () => { let said = ''; navigator.clipboard.writeText = async t => { said = t; }; const L = window.__lab, S = L.state.subpaths, I = S.flatMap((s, i) => s.textMeta ? [i] : []); L.applyShapeSelection(new Set(I)); L.ungroupActive(); L.applyShapeSelection(new Set([I[0]]));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true })); for (let i = 0; i < 50 && !said; i++) await new Promise(r => setTimeout(r, 50)); return said; });
    if ((half.match(/^TVF /mg) || []).length !== 1 || /#meta words:/.test(half)) throw new Error('one letter of a word, copied: ' + half.slice(0, 200));
    // made exact in a group of more, it stays in it (its letters had been a group by themselves)
    await setUp('HOE', ''); await wp.evaluate(() => { const L = window.__lab; L.applyShapeSelection(new Set(L.state.subpaths.keys())); L.groupActive(); }); await exact();
    const held = await wp.evaluate(() => { const L = window.__lab, S = L.state.subpaths, one = new Set(S.map(s => s.gid)).size, own = new Set(S.map(s => s._inner && s._inner.gid)).size, words = S.filter(s => s.typed).length; L.applyShapeSelection(new Set(S.keys())); return [S.length, one, own, words].join(); });
    if (held !== '6,1,3,1') throw new Error('a word made exact in a group: ' + held);
    // a word copied and pasted is another word, on the page and in a file
    await setUp('HOE', ''); await wp.evaluate(() => { delete navigator.clipboard.writeText; document.getElementById('bText').click(); const L = window.__lab; L.applyShapeSelection(new Set(L.state.subpaths.flatMap((s, i) => s.textMeta ? [i] : []))); });
    await wp.keyboard.press('Control+c'); await wp.waitForFunction(() => /copied 4 .* to the clipboard/.test(document.getElementById('status').textContent), null, { timeout: 15000 }); // (or what was there before is pasted)
    await wp.keyboard.press('Control+v'); await wp.waitForFunction(() => new Set(window.__lab.state.subpaths.filter(s => s.textMeta).map(s => s.textRun)).size === 2, null, { timeout: 5000 });
    if (((await save('bSaveTvf')).match(/#meta words:/g) || []).length !== 2) throw new Error('a word and its copy are not saved as two words');
    for (const { name, text, next, first, want, link } of links) {
      await page(link); near(`${name} in a link`, await seen(), first, 0.003); await type(text, next); near(`${name} in a link, retyped`, await seen(), want, 0.012);
    }
  } catch (e) {
    failures.push(`[typed words saved] ${e.message.split('\n')[0]} (${await where(wp, e)})`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a word typed in draw is retyped after a .tvf, an SVG and a link, and once made exact, where it stood and in its colours`);
  await wp.context().close();
}

/* WORDS OVER THEIR LETTERS (27 Dec 2026, Tom: "yes, merge 235 and add the invisible text"). A saved SVG draws a label's letters as
   shapes, and has its words over them as text nobody sees. In a page of its own it looks as it does without them, and all of it
   selected is the words. Painted in their letters' colours in place of those, the words take up the room the letters did: two fonts and
   a small letter in a line held by its middle, a spaced one on a tilt, one pulled wide, one of two lines, a web page's, one behind a colour emoji, a word
   of the text tool's. Opened again it is the drawing it was, and saved again it has the words once; retyped, it says the new ones; a letter short, or with
   the menu's switch off, there are none. */
T.current = 'words over their letters';
{
  const before = failures.length, fail = m => { throw new Error(m); };
  const wp = await (await browser.newContext({ viewport: { width: 1000, height: 1000 } })).newPage(), out = await browser.newPage({ viewport: { width: 1000, height: 1000 } });
  wp.on('pageerror', e => failures.push(`[words over their letters] ${e.message}`));
  try {
    await wp.route(/fonts\.g/, r => r.abort()); await wp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await wp.waitForFunction(() => window.__box && window.__lab);
    const save = async on => { const [dl] = await Promise.all([wp.waitForEvent('download', { timeout: 30000 }), wp.evaluate(on => { document.getElementById('tSvgWords').checked = on; document.getElementById('bExportSvg').click(); }, on)]); return readFile(await dl.path(), 'utf8'); };
    const show = (svg, css = '') => out.setContent(`<style>body { margin: 0; background: #888 } ${css}</style>${svg}`);
    const reads = async svg => { await show(svg); return out.evaluate(() => { getSelection().selectAllChildren(document.querySelector('svg')); return getSelection().toString().trim().replace(/\s*\n\s*/g, ' | '); }); };
    // of each colour, the box of what is painted in it
    const inks = async () => { const png = (await out.screenshot()).toString('base64'); return out.evaluate(async png => { const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1000; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, 1000, 1000).data, B = {};
      for (let i = 0; i < 1e6; i++) { const k = '#' + [0, 1, 2].map(j => d[4 * i + j].toString(16).padStart(2, '0')).join(''), b = B[k] = B[k] || [1e3, 1e3, 0, 0], x = i % 1000, y = i / 1000 | 0; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return B; }, png); };
    const words = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><rect width="200" height="160" fill="#ffffff"/><g style="font: 16px sans-serif">
      <text x="70" y="24" text-anchor="middle" fill="#a00000">One <tspan font-weight="bold">two</tspan><tspan font-size="10" dy="5">3</tspan></text><text transform="translate(120 28) rotate(15)" letter-spacing="2" fill="#00a000">a&lt;b&gt; &amp;c</text>
      <text x="190" y="72" text-anchor="end" fill="#a0a000" textLength="90" lengthAdjust="spacingAndGlyphs">wide</text><text x="10" y="56" fill="#006060"><tspan x="10">first of</tspan><tspan x="10" dy="18" font-style="italic">second</tspan></text>
      <foreignObject x="100" y="84" width="60" height="50"><div xmlns="http://www.w3.org/1999/xhtml" style="text-align:center;font:14px/20px serif;color:#a000a0">a web page</div></foreignObject><text x="10" y="100" fill="#0000a0">📄 Page</text></g></svg>`;
    await opened(wp, '#fLoad', 'words.svg', words); await wp.waitForSelector('#bText', { state: 'visible' });
    const cv = await wp.locator('#cv').boundingBox(); await wp.click('#bText'); await wp.mouse.click(cv.x + cv.width * 0.42, cv.y + cv.height * 0.74); await wp.keyboard.type('Tool "go"'); await wp.keyboard.press('Enter');
    await wp.waitForFunction(() => window.__lab.state.subpaths.some(s => s.textMeta)); await wp.evaluate(() => { document.getElementById('bText').click(); for (const s of window.__lab.state.subpaths) if (s.textMeta) s.fill = { color: '#00a0a0', opacity: 1 }; });
    const says = 'One two3 | a<b> &c | wide | first of second | a web page | 📄 Page | Tool "go"', svg = await save(true), bare = await save(false);
    if (svg.replace(/ *<text [^]*?<\/text>\n/g, '') !== bare || /<text/.test(bare)) fail('with the switch off more is left out than the words, or less');
    if (await reads(svg) !== says) fail('selected, it reads ' + await reads(svg));
    await show(bare); const plain = await out.screenshot(); await show(svg); if (!plain.equals(await out.screenshot())) fail('the words can be seen');
    const letters = await inks(); await out.evaluate(() => { for (const t of document.querySelectorAll('text')) { let p = t.previousElementSibling; t.setAttribute('fill', p.getAttribute('fill')); t.setAttribute('fill-opacity', 1); } for (const p of document.querySelectorAll('path')) if (p.getAttribute('fill') !== '#ffffff') p.remove(); });
    const over = await inks(); for (const k of ['#a00000', '#00a000', '#a0a000', '#006060', '#a000a0', '#00a0a0', '#0000a0']) { const a = letters[k], b = over[k], n = k === '#0000a0' ? [2] : [0, 1, 2, 3]; if (!a || !b || n.some(i => Math.abs(a[i] - b[i]) > 4)) fail(`the words in ${k} are at ${b}, and their letters at ${a}`); }
    // opened again
    const names = () => wp.evaluate(() => { const S = window.__lab.state.subpaths; return S.length + ' ' + S.map(s => s.gname).filter(Boolean).join(' | '); });
    await opened(wp, '#fLoad', 'bare.svg', bare); const was = await names(); await opened(wp, '#fLoad', 'again.svg', svg); if (await names() !== was) fail(`opened again it is ${await names()}, and not ${was}`);
    const again = await reads(await save(true)); if (again !== says) fail('saved again, it reads ' + again); // (the text tool's too, a word still since 29 Dec 2026)
    // retyped, and a letter short
    const at = await wp.evaluate(() => { const S = window.__lab.state.subpaths, i = S.findIndex(s => s.gname === 'wide'), r = document.getElementById('cv').getBoundingClientRect(); window.__box.select(S.flatMap((s, k) => s.gid === S[i].gid ? [k] : [])); const b = window.__box.handles().box; return [r.left + (b.x0 + b.x1) / 2, r.top + (b.y0 + b.y1) / 2]; });
    await wp.mouse.dblclick(...at); await wp.waitForSelector('#textAt textarea'); await wp.keyboard.type('new'); await wp.keyboard.press('Enter'); await wp.waitForFunction(() => window.__lab.state.subpaths.some(s => s.gname === 'new'));
    await wp.evaluate(() => { const S = window.__lab.state.subpaths; S.splice(S.findIndex(s => s.gname === 'One two3') + 1, 1); });
    const now = await reads(await save(true)); if (now !== says.replace('wide', 'new').replace('One two3 | ', '')) fail('retyped, and another a letter short, it reads ' + now);
  } catch (e) {
    failures.push(`[words over their letters] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a saved SVG has its words over their letters, unseen, to be found and copied`);
  await wp.context().close(); await out.close();
}

/* A BOX FITTED TO ITS WORDS (27 Dec 2026, Tom: "yes, add the fit button"). Every label begins and ends with one letter, so what is between
   the ink and the box's edge, on each side, is what was there before: a box, a turned one, one of round corners, an ellipse, a diamond;
   a longer label, a shorter one, one with a line more. The lines that end on it still do, a square corner square, and what else there is stays. A title stays in
   the middle over a list, and the line under it goes from side to side. A second press does nothing, one undo puts it back. The margin a
   file had is kept with the words when they are saved too long for their box. And a box drawn here, under a word of the text tool. */
T.current = 'a box fitted to its words';
{
  const fp = await (await browser.newContext({ viewport: { width: 1000, height: 760 } })).newPage();
  fp.on('pageerror', e => failures.push(`[a box fitted to its words] ${e.message}`));
  await fp.route(/fonts\.g/, r => r.abort());
  const up = async () => { await fp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await fp.waitForTimeout(400); };
  const open = (id, name, text) => opened(fp, id, name, text);
  const save = async id => { const [dl] = await Promise.all([fp.waitForEvent('download', { timeout: 30000 }), fp.evaluate(id => document.getElementById(id).click(), id)]); return readFile(await dl.path(), 'utf8'); };
  // by colour, in the units of the file: the rectangle a shape is in (turned back by t degrees), and a line's corners
  const seen = (t = 0) => fp.evaluate(t => {
    const S = window.__lab.state.subpaths, G = {}, W = S.find(s => (s.fill && s.fill.color || s.stroke) === '#ffffff')._lazy.box, k = 400 / (W[2] - W[0]), c = Math.cos(t * Math.PI / 180), n = Math.sin(t * Math.PI / 180);
    for (const s of S) {
      const L = s._lazy, open = L ? L.open : false, X = [], q = s.fill && s.fill.color || (s.lineStyle && s.lineStyle.color) || s.stroke, g = G[q] = G[q] || { r: [1e9, 1e9, -1e9, -1e9], n: 0, ends: [] };
      const at = (x, y) => { x = (x - W[0]) * k - 200; y = (W[3] - y) * k - 150; return [c * x + n * y + 200, c * y - n * x + 150]; };
      const P = L ? Array.from(L.x, (x, i) => at(x, L.y[i])) : Array.from(s.leafX, (x, i) => at(x, s.leafY[i]));
      for (const [x, y] of P) g.r = [Math.min(g.r[0], x), Math.min(g.r[1], y), Math.max(g.r[2], x), Math.max(g.r[3], y)];
      g.n++; if (open) g.ends.push(...P);
    }
    return G;
  }, t);
  const at = i => fp.evaluate(i => {
    const S = window.__lab.state.subpaths, L = S.map((s, i) => s.typed ? i : -1).filter(k => k >= 0), a = L[i], b = L[i + 1] || S.length, ink = JSON.stringify(S[a].fill), was = window.__box.selected(), r = document.getElementById('cv').getBoundingClientRect(), I = [];
    for (let k = a; k < b && JSON.stringify(S[k].fill) === ink; k++) I.push(k);
    window.__box.select(I); const h = window.__box.handles().box; window.__box.select(was); return { x: r.left + (h.x0 + h.x1) / 2, y: r.top + (h.y0 + h.y1) / 2 };
  }, i);
  const type = async (i, text) => {
    const p = await at(i); await fp.mouse.dblclick(p.x, p.y); if (!await fp.evaluate(() => document.querySelector('#textAt textarea'))) throw new Error('no box to retype label ' + i + ' in');
    for (const [k, line] of text.split('\n').entries()) { if (k) await fp.keyboard.press('Shift+Enter'); await fp.keyboard.type(line); }
    await fp.keyboard.press('Enter'); await fp.waitForTimeout(80);
  };
  // the button of the strip that is up, and what the status line says then
  const said = () => fp.evaluate(() => (window.__flashLog || []).slice(-1)[0]);
  const fit = async (mode = 'text') => { await fp.click(mode === 'text' ? '.add-strip [data-mode="text"] [aria-label="Fit box"]' : '.add-strip > .controls[data-mode="select"] .sel-btn[data-name="bt-fit"]', { timeout: 5000 }); await fp.waitForTimeout(80); return said(); };
  const near = (a, b, eps = 0.15) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < eps);
  const file = (body, t = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 16px sans-serif }</style><rect width="400" height="300" fill="#ffffff"/><g transform="rotate(${t} 200 150)">${body}</g></svg>`;
  const rect = (x = 100, w = 80, more = '') => `<rect x="${x}" y="100" width="${w}" height="40" ${more} fill="#e0e0ff" stroke="#8080ff"/>`, mid = (s, x = 140) => `<text x="${x}" y="125" text-anchor="middle" fill="#a00000">${s}</text>`;
  const lines = (l = 100, r = 180) => `<path d="M${r} 120H330" stroke="#00a000" fill="none"/><path d="M20 120H${l}" stroke="#0000a0" fill="none"/><path d="M140 140V220" stroke="#a0a000" fill="none"/><path d="M${r} 110L330 40" stroke="#00a0a0" fill="none"/><path d="M${r} 130H290V220" stroke="#804000" fill="none"/>`;
  const gaps = (b, w) => [w[0] - b[0], w[1] - b[1], b[2] - w[2], b[3] - w[3]], f1 = v => v.map(v => +v.toFixed(1)).join(' ');
  const before = failures.length;
  try {
    await fp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await up();
    const tied = 'Hi there all of them H'.replace(/ /g, '\u00a0'); // (one line: it is not broken there)
    for (const [how, body, text, t = 0] of [['longer', rect() + mid('HiH') + lines(), tied], ['longer, in lines', rect() + mid('HiH') + lines(), 'Hi there all of them H'], ['turned', rect() + mid('HiH') + lines(), tied, 30], ['round corners', rect(100, 80, 'rx="12"') + mid('HiH') + lines(), tied],
      ['shorter', rect(40, 200) + mid('Hi there all of them and H') + lines(40, 240), 'Hi them H'], ['a line more', rect() + mid('HiH') + lines(), 'HiH\nHiH']]) {
      await open('#fLoad', 'a.svg', file(body, t)); const was = await seen(t); await type(0, text); const typed = await seen(t); await fit(); const now = await seen(t), box = now['#e0e0ff'].r, old = was['#e0e0ff'].r;
      if (!near(gaps(box, now['#a00000'].r), gaps(old, was['#a00000'].r))) throw new Error(`${how}: the box has ${gaps(box, now['#a00000'].r).map(v => v.toFixed(2))} round its words and had ${gaps(old, was['#a00000'].r).map(v => v.toFixed(2))}`);
      const b = typed['#e0e0ff'].r, w = typed['#a00000'].r, mid = r => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; // (made smaller to stay in it, till it is fitted)
      if (w[0] < b[0] || w[1] < b[1] || w[2] > b[2] || w[3] > b[3] || !near(mid(w), mid(now['#a00000'].r), 1.5)) throw new Error(`${how}: its words were at ${f1(w)} in ${f1(b)}, and are at ${f1(now['#a00000'].r)}`);
      const ends = { '#00a000': [[box[2], 120], [330, 120]], '#0000a0': [[20, 120], [box[0], 120]], '#a0a000': [[140, box[3]], [140, 220]], '#00a0a0': [[box[2], 110], [330, 40]], '#804000': [[box[2], 130], [290, 130], [290, 220]] };
      for (const k in ends) if (!near(now[k].ends.flat(), ends[k].flat())) throw new Error(`${how}: the line ${k} goes ${now[k].ends.flat().map(v => v.toFixed(1))} and not ${ends[k].flat().map(v => v.toFixed(1))}`);
      const steps = JSON.stringify(now); await fit(); if (JSON.stringify(await seen(t)) !== steps) throw new Error(`${how}: a second press changed it`);
      await fp.evaluate(() => window.__lab.undo()); if (JSON.stringify(await seen(t)) !== JSON.stringify(typed)) throw new Error(`${how}: one undo does not put it back`);
    }
    // a title over a list with a line under it, and a box beside it with a line of its own: a longer item widens it one way, a longer title the same,
    // and it lies over its neighbour then, whose line stays
    const list = `<rect x="60" y="60" width="90" height="90" fill="#e0e0ff"/><path d="M60 90H150" stroke="#00a000"/><text x="105" y="80" text-anchor="middle" fill="#a00000">Name</text><text x="68" y="110" fill="#0000a0">HiH</text><text x="68" y="135" fill="#a0a000">HiiiiiiiiH</text>
      <rect x="190" y="50" width="120" height="110" fill="#ffe0e0"/><path d="M190 90H310" stroke="#00a0a0"/><text x="250" y="80" text-anchor="middle" fill="#603000">Next</text><text x="198" y="130" fill="#306000">other</text>`;
    for (const [how, i, text, ink] of [['an item', 1, 'Hi there all of them H', '#0000a0'], ['a title', 0, 'Ham and other thiN', '#a00000']]) {
      await open('#fLoad', 'b.svg', file(list)); const was = await seen(); await type(i, text); if (!/ its box: “Fit box”/.test(await said())) throw new Error(`${how} too long for its box, the status line says: ${await said()}`);
      const typed = await seen(); await fit(); const now = await seen(), b = now['#e0e0ff'].r, w = now[ink].r, t = now['#a00000'].r;
      if (!near(b.slice(0, 2), [60, 60]) || !near([b[3]], [150]) || !near([b[2] - w[2]], [150 - was[i ? '#a0a000' : '#a00000'].r[2]], 0.7)) throw new Error(`${how} longer, its box is ${f1(b)} round ${f1(w)}`);
      if (Math.abs((t[0] + t[2] - b[0] - b[2]) / 2) > 0.6 || !near(now['#00a000'].ends.flat(), [60, 90, b[2], 90])) throw new Error(`${how} longer, the title is at ${f1(t)} and the line under it ${f1(now['#00a000'].ends.flat())} in ${f1(b)}`);
      for (const k of ['#ffe0e0', '#00a0a0', '#603000', '#306000', '#a0a000']) if (!near(now[k].r, was[k].r)) throw new Error(`${how} longer, ${k} has moved`);
      await type(i, i ? 'HiH' : 'Name'); await fit(); const back = await seen(); for (const k in was) if (!near(back[k].r, was[k].r, 0.7)) throw new Error(`${how} as it was again, ${k} is at ${f1(back[k].r)} and not ${f1(was[k].r)}`);
    }
    // an ellipse and a diamond, whose room is at the words' corners: as tall as they were, the lines on them still on them
    for (const [how, shape, on] of [['an ellipse', '<ellipse cx="140" cy="120" rx="40" ry="30" fill="#e0e0ff"/>', (x, y, b) => ((x - (b[0] + b[2]) / 2) / (b[2] - b[0]) * 2) ** 2 + ((y - 120) / 30) ** 2], ['a diamond', '<path d="M140 70L200 120L140 170L80 120Z" fill="#e0e0ff"/>', (x, y, b) => Math.abs(x - (b[0] + b[2]) / 2) / (b[2] - b[0]) * 2 + Math.abs(y - 120) / 50]]) {
      const e = how === 'an ellipse' ? [40, 30, Math.SQRT1_2] : [60, 50, 0.5], [x, y] = [140 + e[0] * e[2], 120 - e[1] * e[2]];
      await open('#fLoad', 'c.svg', file(shape + mid('HiH') + `<path d="M${x} ${y}L300 40" stroke="#00a000" fill="none"/>`)); const was = await seen(); await type(0, tied); await fit(); const now = await seen(), b = now['#e0e0ff'].r, w = now['#a00000'].r, o = was['#e0e0ff'].r, end = now['#00a000'].ends;
      const corner = [[0, 1], [2, 1], [0, 3], [2, 3]].map(([i, j]) => on(w[i], w[j], b));
      if (!near([b[1], b[3]], [o[1], o[3]]) || !(Math.max(...corner) < 0.98) || !(b[2] - b[0] < 3.2 * (w[2] - w[0]))) throw new Error(`${how} is ${f1(b)} round ${f1(w)}`);
      if (Math.abs(on(...end[0], b) - 1) > 0.03 || !near(end[1], [300, 40])) throw new Error(`the line on ${how} goes ${f1(end.flat())}`);
    }
    // words with no box, or with a background of their own: it says so, and nothing changes
    for (const [why, body, want] of [['no box', mid('HiH') + '<rect x="250" y="20" width="60" height="40" fill="#e0e0ff"/>', /no box/], ['a background', '<foreignObject x="60" y="80" width="150" height="40"><div xmlns="http://www.w3.org/1999/xhtml" style="text-align:center;font:16px/20px serif;color:#a00000"><span style="background:#ffe0a0">HiH</span></div></foreignObject>', /background of their own/]]) {
      await open('#fLoad', 'd.svg', file(body).replace('<rect width="400" height="300" fill="#ffffff"/>', '<path d="M0 0H1V1H0ZM399 299H400V300H399Z" fill="#ffffff"/>')); await type(0, 'Hi there H'); const was = JSON.stringify(await seen()), says = await fit();
      if (!want.test(says) || JSON.stringify(await seen()) !== was) throw new Error(`words with ${why}: ${says}`);
    }
    // too long for their box and saved so, they keep the margin the file had: then fitted, by the box's own button
    const wide = file('<rect x="80" y="90" width="120" height="60" fill="#e0e0ff"/>' + mid('HiiiiiiiiiiH')); await open('#fLoad', 'e.svg', wide); const first = await seen(), room = gaps(first['#e0e0ff'].r, first['#a00000'].r); await type(0, 'Hi there all of them that are here H');
    const tvf = await save('bSaveTvf'), svg = await save('bExportSvg');
    for (const [how, id, name, text] of [['a .tvf', '#fLoadTvf', 'e.tvf', tvf], ['a saved SVG', '#fLoad', 'e.svg', svg]]) {
      await open(id, name, text); await fp.evaluate(() => { if (window.__strip.mode === 'text') document.getElementById('bText').click(); const S = window.__lab.state.subpaths; window.__box.select([S.findIndex(s => s.fill && s.fill.color === '#e0e0ff')]); }); await fp.waitForTimeout(150); const says = await fit('select'), now = await seen();
      if (!near(gaps(now['#e0e0ff'].r, now['#a00000'].r), room, 0.3)) throw new Error(`${how}: ${says}, with ${f1(gaps(now['#e0e0ff'].r, now['#a00000'].r))} round the words and not ${f1(room)}`);
    }
    // a square made here, whose shape is leaves, under a word of the text tool
    await fp.evaluate(() => { window.__lab.state.subpaths = []; window.__strip.open('add'); document.querySelector('#addRing .add-pick[data-shape="square"]').click(); window.__strip.open(null); }); await fp.waitForTimeout(150); await fp.keyboard.press('Escape');
    const cv = await fp.locator('#cv').boundingBox(), own = () => fp.evaluate(() => { const S = window.__lab.state.subpaths, b = L => { const x = L.flatMap(s => [...s.leafX]), y = L.flatMap(s => [...s.leafY]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; }; return [b(S.filter(s => s.textRun == null)), b(S.filter(s => s.textRun != null)), S.filter(s => s.textRun != null).length]; });
    await fp.click('#bText'); await fp.mouse.click(cv.x + cv.width / 2, cv.y + cv.height / 2); await fp.keyboard.type('Hi all H'); await fp.keyboard.press('Enter'); await fp.waitForTimeout(100); await fit(); const [b, w, n] = await own(), g = gaps(b, w), z = w[3] - w[1];
    if (n < 8 || !(Math.min(...g) > 0.1 * z && Math.max(...g) < 3.5 * z) || !near([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], [(w[0] + w[2]) / 2, (w[1] + w[3]) / 2], 0.02 * (b[2] - b[0]))) throw new Error(`a square under ${n} letters is ${b.map(v => v.toFixed(2))} round ${w.map(v => v.toFixed(2))}`);
  } catch (e) {
    failures.push(`[a box fitted to its words] ${e.message.split('\n')[0]} at ${await where(fp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a box is fitted to the words on it, and the lines that end on it follow`);
  await fp.context().close();
}

/* A BOX CARRIES ITS WORDS AND ITS ARROWS (29 Dec 2026, Tom: "yes, make boxes carry their words and arrows"). A box dragged by the mouse:
   its words, the line across it and a small box in it go too, an arrow's end stays on it and its other end where it was, a square corner
   square, a word on the arrow goes with the place it is at, and all the rest stays. Dragged back in one go everything is where it was,
   and one undo does the same. Pressed on its words the box goes; words tapped first go by themselves; with the switch off only the box
   does. The arrow keys and the align buttons carry too. A shape with no words has the arrows that come to it, and no other line. Two boxes
   moved together take the arrow between them whole, and the word on it. Then (Tom, the same day: "yes, do copy and delete next") a box copied,
   cut or deleted takes what is on it and not the arrow that comes to it; a page only itself; and words picked are deleted at one press.
   Then ("Do resize and turn next") a box resized by a handle or a key, or turned: what is on it goes by the same map as the box, its words by a shift
   alone, a list still in line, its arrow's end on the edge and the other where it was; and a frame made larger takes its title and leaves the box in it. Its outline, a line
   across it and its shadow are as they were too, by a corner or a side, and grow with the box where the words are selected with it. So are an icon on it and its round corners. A shadow
   that is a shape of its own goes with its box. Words that are a shape for each letter go as other words do. A
   table whose rows are boxes goes whole. */
T.current = 'a box carries its words';
{
  const bp = await (await browser.newContext({ viewport: { width: 1000, height: 760 } })).newPage();
  bp.on('pageerror', e => failures.push(`[a box carries its words] ${e.message}`));
  await bp.route(/fonts\.g/, r => r.abort());
  // by colour, in the units of the file: the rectangle a shape is in, and a line's corners
  const seen = () => bp.evaluate(() => {
    const S = window.__lab.state.subpaths, G = {}, W = S.find(s => s.fill && s.fill.color === '#ffffff')._lazy.box, k = 400 / (W[2] - W[0]);
    for (const s of S) {
      const L = s._lazy, q = s.fill && s.fill.color || (s.lineStyle && s.lineStyle.color) || s.stroke, g = G[q] = G[q] || { r: [1e9, 1e9, -1e9, -1e9], ends: [] };
      for (let i = 0; i < L.x.length; i++) { const x = (L.x[i] - W[0]) * k, y = (W[3] - L.y[i]) * k; g.r = [Math.min(g.r[0], x), Math.min(g.r[1], y), Math.max(g.r[2], x), Math.max(g.r[3], y)]; if (L.open) g.ends.push(x, y); }
    }
    return G;
  });
  const file = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 16px sans-serif }</style><defs><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs>
    <path d="M0 0H400V300H0Z" fill="#ffffff"/><rect x="40" y="100" width="90" height="60" fill="#e0e0ff"/><path d="M40 130H130" stroke="#123456"/><rect x="50" y="138" width="14" height="14" fill="#654321"/><text x="85" y="122" text-anchor="middle" fill="#a00000">HiH</text>
    <rect x="280" y="40" width="80" height="40" fill="#e0ffe0"/><text x="320" y="65" text-anchor="middle" fill="#00a000">Go</text>
    <path d="M130 120H200V60H280" fill="none" stroke="#0000a0" marker-end="url(#a)"/><text x="206" y="95" fill="#a0a000">yes</text>
    <circle cx="80" cy="240" r="24" fill="#ff8800"/><path d="M200 240H104" stroke="#00a0a0" marker-end="url(#a)"/><path d="M80 216V190" stroke="#777777"/><path d="M20 90H380" stroke="#999999"/><text x="300" y="250" fill="#306000">alone</text></svg>`;
  const at = (x, y) => bp.evaluate(([x, y]) => { // a place of the file on the screen
    const S = window.__lab.state.subpaths, was = window.__box.selected(), r = document.getElementById('cv').getBoundingClientRect(); window.__box.select([S.findIndex(s => s.fill && s.fill.color === '#ffffff')]);
    const h = window.__box.handles().box; window.__box.select(was); return { x: r.left + h.x0 + (h.x1 - h.x0) * x / 400, y: r.top + h.y0 + (h.y1 - h.y0) * y / 300 };
  }, [x, y]);
  const drag = async (from, ...to) => { const p = await at(...from); await bp.mouse.move(p.x, p.y); await bp.mouse.down(); for (const t of to) { const q = await at(...t); await bp.mouse.move(q.x, q.y, { steps: 6 }); } await bp.mouse.up(); await bp.waitForTimeout(60); };
  const near = (a, b, eps = 0.05) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < eps), f1 = v => v.map(v => +v.toFixed(1)).join(' ');
  // what went, and by how much: `went` as far as the first of them, `stay` as it was, whatever is named in neither is not looked at
  const all = ['#ffffff', '#e0e0ff', '#123456', '#654321', '#a00000', '#e0ffe0', '#00a000', '#0000a0', '#a0a000', '#ff8800', '#00a0a0', '#777777', '#999999', '#306000'];
  const check = (how, was, now, went, free = []) => {
    const d = went.length ? now[went[0]].r.map((v, i) => v - was[went[0]].r[i]) : [0, 0, 0, 0];
    if (went.length && !(Math.hypot(d[0], d[1]) > 8)) throw new Error(`${how}: ${went[0]} has not moved`);
    for (const k of all) if (!free.includes(k) && !near(now[k].r, was[k].r.map((v, i) => v + (went.includes(k) ? d[i % 2] : 0)))) throw new Error(`${how}: ${k} is at ${f1(now[k].r)} and was at ${f1(was[k].r)}, where ${went[0] || 'nothing'} went by ${f1(d.slice(0, 2))}`);
    return d;
  };
  const inBox = ['#e0e0ff', '#123456', '#654321', '#a00000'], before = failures.length;
  try {
    await bp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await bp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await bp.waitForTimeout(400);
    const fresh = async () => { await opened(bp, '#fLoad', 'a.svg', file); return seen(); }, undo = () => bp.evaluate(() => window.__lab.undo());
    const was = await fresh(); if (was['#a00000'].r[0] < 40 || !was['#0000a0'].ends.length) throw new Error('the file did not open as it should');
    // by an empty corner of the box
    await drag([120, 150], [150, 190]); let now = await seen(), d = check('the box dragged', was, now, inBox, ['#0000a0', '#a0a000']);
    if (!near(now['#0000a0'].ends.slice(0, 2), [130 + d[0], 120 + d[1]]) || !near(now['#0000a0'].ends.slice(-2), was['#0000a0'].ends.slice(-2)) || !near([now['#0000a0'].ends[1], now['#0000a0'].ends[2]], [now['#0000a0'].ends[3], now['#0000a0'].ends[4]])) throw new Error(`the arrow goes ${f1(now['#0000a0'].ends)}, with the box moved by ${f1(d)}`);
    const word = now['#a0a000'].r.map((v, i) => v - was['#a0a000'].r[i]); if (!near(word.slice(0, 2), word.slice(2)) || !near([word[0]], [now['#0000a0'].ends[2] - 200], 1) || !(word[1] > 1 && word[1] < d[1])) throw new Error(`the word on the arrow has gone by ${f1(word)}, with the box moved by ${f1(d)}`);
    await undo(); check('one undo', was, await seen(), []);
    await drag([120, 150], [300, 260], [60, 20], [120, 150]); check('there and back again', was, await seen(), []);
    // by its words, and the words by themselves when they were tapped first
    const [x0, y0, x1, y1] = was['#a00000'].r, left = [x0 + 0.8, (y0 + y1) / 2], right = [x1 - 0.8, (y0 + y1) / 2]; // on the first H and the last
    await fresh(); await drag(left, [104, 147]); check('dragged by its words', was, await seen(), inBox, ['#0000a0', '#a0a000']);
    for (const [how, from] of [['words tapped first', right], ['words tapped, and dragged from there', left]]) { await fresh(); const p = await at(...left); await bp.mouse.click(p.x, p.y); await bp.waitForTimeout(60); await drag(from, [104, 147]); check(how, was, await seen(), ['#a00000']); }
    // the switch, the arrow keys and the align buttons
    await fresh(); await bp.evaluate(() => document.getElementById('tBoxCarry').click()); await drag([120, 150], [150, 190]); check('with the switch off', was, await seen(), ['#e0e0ff']); await bp.evaluate(() => document.getElementById('tBoxCarry').click());
    const pick = (...ink) => bp.evaluate(ink => window.__box.select(window.__lab.state.subpaths.map((s, i) => ink.includes(s.fill && s.fill.color) ? i : -1).filter(i => i >= 0)), ink);
    await fresh(); await pick('#e0e0ff'); for (let k = 0; k < 4; k++) await bp.keyboard.press('Shift+ArrowDown'); check('by the arrow keys', was, await seen(), inBox, ['#0000a0', '#a0a000']);
    await fresh(); await pick('#e0e0ff', '#e0ffe0'); await bp.evaluate(() => document.querySelector('[data-align="top"]').click()); await bp.waitForTimeout(60); now = await seen(); d = check('aligned', was, now, inBox, ['#0000a0', '#a0a000']);
    if (!near([now['#e0e0ff'].r[1]], [40]) || !near(now['#0000a0'].ends.slice(0, 2), [130, 60])) throw new Error(`aligned, the box is at ${f1(now['#e0e0ff'].r)} and the arrow goes ${f1(now['#0000a0'].ends)}`);
    // a shape with no words
    await fresh(); await drag([80, 240], [90, 270]); now = await seen(); d = check('a circle dragged', was, now, ['#ff8800'], ['#00a0a0']);
    if (!near(now['#00a0a0'].ends, [200, 240, 104 + d[0], 240 + d[1]], 0.6) && !near(now['#00a0a0'].ends.slice(-2), [was['#00a0a0'].ends.at(-2) + d[0], was['#00a0a0'].ends.at(-1) + d[1]])) throw new Error(`the arrow to the circle goes ${f1(now['#00a0a0'].ends)}`);
    // two boxes, and the arrow between them with its word
    await fresh(); await pick('#e0e0ff', '#e0ffe0'); for (let k = 0; k < 4; k++) await bp.keyboard.press('Shift+ArrowDown'); check('two boxes', was, await seen(), [...inBox, '#e0ffe0', '#00a000', '#0000a0', '#a0a000']);
    // copied, cut and deleted: how many shapes there are of each colour
    const many = () => bp.evaluate(() => { const G = {}; for (const s of window.__lab.state.subpaths) { const q = s.fill && s.fill.color || (s.lineStyle && s.lineStyle.color) || s.stroke; G[q] = (G[q] || 0) + 1; } return G; });
    const some = await many(), said = () => bp.evaluate(() => (window.__flashLog || []).slice(-1)[0]);
    const than = (how, now, by, inks) => { for (const k of all) { const n = some[k] + (inks.includes(k) ? by * some[k] : 0); if ((now[k] || 0) !== n) throw new Error(`${how}: there are ${now[k] || 0} of ${k}, and not ${n}`); } };
    const press = async k => { await bp.keyboard.press(k); await bp.waitForTimeout(60); }, clip = async (k, want) => { await press(k); await bp.waitForFunction(w => (window.__flashLog || []).slice(-1)[0].includes(w), want, { timeout: 5000 }); await bp.waitForTimeout(150); };
    await fresh(); await pick('#e0e0ff'); await clip('Control+c', 'copied 1 shape and what is on it'); await clip('Control+v', 'pasted 7 shapes'); than('a box copied', await many(), 1, inBox);
    const copy = await bp.evaluate(() => { const L = window.__lab.state.subpaths.slice(-7); return L.map(s => s.typed ? s._inner && s._inner.name || s.gname : '-').join('') + new Set(L.map(s => s.gid)).size; }); if (copy !== '---HiH---1') throw new Error('the copy, from the back, is ' + copy);
    await undo(); check('the copy undone', was, await seen(), []); await pick('#e0e0ff'); await press('Delete'); than('a box deleted', await many(), -1, inBox); if (!/what was on it/.test(await said())) throw new Error('deleted, the status line says: ' + await said());
    await undo(); check('the delete undone', was, await seen(), []); await pick('#e0e0ff'); await clip('Control+x', 'cut 1 shape and what was on it'); than('a box cut', await many(), -1, inBox); await clip('Control+v', 'pasted 7 shapes'); than('a box cut and pasted', await many(), 0, []);
    await fresh(); await pick('#a00000'); await press('Delete'); than('words deleted', await many(), -1, ['#a00000']);
    await fresh(); await pick('#ffffff'); await press('Delete'); than('a page deleted', await many(), -1, ['#ffffff']);
    await fresh(); await bp.evaluate(() => document.getElementById('tBoxCarry').click()); await pick('#e0e0ff'); await press('Delete'); than('deleted with the switch off', await many(), -1, ['#e0e0ff']); await bp.evaluate(() => document.getElementById('tBoxCarry').click());
    // resized and turned: every corner of every colour, and the map that took the box's first three to where they are
    const pts = () => bp.evaluate(() => { const S = window.__lab.state.subpaths, G = {}, W = S.find(s => s.fill && s.fill.color === '#ffffff')._lazy.box, k = 400 / (W[2] - W[0]); for (const s of S) { const q = s.fill && s.fill.color || (s.lineStyle && s.lineStyle.color) || s.stroke; (G[q] = G[q] || []).push(...Array.from(s._lazy.x, (x, i) => [(x - W[0]) * k, (W[3] - s._lazy.y[i]) * k])); } return G; });
    const mapOf = (A, B) => { const [p, q, r] = A, [P, Q, R] = B, u = [q[0] - p[0], q[1] - p[1]], v = [r[0] - q[0], r[1] - q[1]], D = u[0] * v[1] - u[1] * v[0]; return ([x, y]) => { const a = ((x - p[0]) * v[1] - (y - p[1]) * v[0]) / D, b = (u[0] * (y - p[1]) - u[1] * (x - p[0])) / D; return [0, 1].map(i => P[i] + a * (Q[i] - P[i]) + b * (R[i] - Q[i])); }; };
    const mid = L => [0, 1].map(i => (Math.min(...L.map(p => p[i])) + Math.max(...L.map(p => p[i]))) / 2), same = (how, k, A, to, B, eps) => A.forEach((p, i) => { if (!near(to(p), B[i], eps)) throw new Error(`${how}: a corner of ${k} went from ${f1(p)} to ${f1(B[i])}, and not to ${f1(to(p))}`); });
    const went = (how, A, B, box, { by = [], words = {}, turned, free = [] }) => { // by: as the box; words: colour → the place that they go with
      const M = mapOf(A[box], B[box]); if (A[box].every((p, i) => near(p, B[box][i], 4))) throw new Error(how + ': the box is as it was');
      for (const k in A) if (!free.includes(k)) { const p = words[k], d = p && B[k][0].map((v, i) => v - A[k][0][i]), e = p && !turned && M(p).map((v, i) => v - p[i] - d[i]); if (e && !(Math.abs(e[0]) < 0.6 && Math.abs(e[1]) < 1.5)) throw new Error(`${how}: the words in ${k} are off their place by ${f1(e)}`); same(how, k, A[k], k === box || by.includes(k) || p && turned ? M : p ? q => [q[0] + d[0], q[1] + d[1]] : q => q, B[k]); }
      return M;
    };
    const grip = async (name, out, dx, dy) => { const q = await bp.evaluate(n => { const r = document.getElementById('cv').getBoundingClientRect(), p = window.__box.handles().pts[n]; return [r.left + p[0], r.top + p[1]]; }, name); await bp.mouse.move(q[0] + out[0], q[1] + out[1]); await bp.mouse.down(); await bp.mouse.move(q[0] + out[0] + dx, q[1] + out[1] + dy, { steps: 6 }); await bp.mouse.up(); await bp.waitForTimeout(60); };
    await fresh(); const P0 = await pts(), M0 = mid(P0['#a00000']), on = { by: ['#123456', '#654321'], free: ['#0000a0', '#a0a000'] }, arrow = (how, M, L) => { if (!near(L[0], M([130, 120])) || !near(L.at(-1), [280, 60])) throw new Error(`${how}: the arrow goes ${f1(L.flat())}`); };
    if (Math.abs(M0[0] - 85) > 1) throw new Error('the words are not in the middle of the box'); M0[0] = 85;
    for (const [how, act, turned] of [['the corner pulled out', () => grip('se', [7, 7], 60, 45)], ['the corner pushed in', () => grip('nw', [-7, -7], 12, 10)], ['turned by its grip', () => grip('rot', [0, 0], 50, 30), true]]) {
      await pick('#e0e0ff'); await act(); const now = await pts(), M = went(how, P0, now, '#e0e0ff', { ...on, words: { '#a00000': M0 }, turned }); arrow(how, M, now['#0000a0']);
      if (!turned && !near([now['#0000a0'][0][1], now['#0000a0'][1][0]], [now['#0000a0'][1][1], now['#0000a0'][2][0]])) throw new Error(`${how}: the arrow is not square, ${f1(now['#0000a0'].flat())}`);
      await undo(); check(how + ', undone', was, await seen(), []);
    }
    // a frame with a box in it, and a list on the box
    await opened(bp, '#fLoad', 'b.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 14px sans-serif }</style><path d="M0 0H400V300H0Z" fill="#ffffff"/><rect x="60" y="50" width="240" height="190" fill="#f0f0f0"/><text x="70" y="70" fill="#306000">HiH</text>
      <rect x="110" y="100" width="130" height="100" fill="#e0e0ff"/><text x="118" y="122" fill="#a00000">HHH</text><text x="118" y="152" fill="#a0a000">HHHHHHH</text><path d="M110 165H240" stroke="#123456"/><text x="118" y="187" fill="#00a000">HHHHH</text></svg>`);
    const F0 = await pts(), left0 = k => [Math.min(...F0[k].map(p => p[0])), mid(F0[k])[1]];
    await pick('#e0e0ff'); await grip('se', [7, 7], 70, 40); went('a list on a box', F0, await pts(), '#e0e0ff', { by: ['#123456'], words: Object.fromEntries(['#a00000', '#a0a000', '#00a000'].map(k => [k, left0(k)])) }); await undo();
    await pick('#f0f0f0'); await grip('se', [7, 7], 80, 40); went('a frame', F0, await pts(), '#f0f0f0', { words: { '#306000': left0('#306000') } });
    // a title in the middle, and one row that begins at the left and ends where the title does (30 Dec 2026: the two were taken for a column)
    const wide = Math.max(...F0['#a00000'].map(p => p[0])) - left0('#a00000')[0]; await opened(bp, '#fLoad', 'c.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 14px sans-serif }</style><path d="M0 0H400V300H0Z" fill="#ffffff"/><rect x="110" y="100" width="130" height="70" fill="#e0e0ff"/><text x="175" y="122" text-anchor="middle" fill="#a00000">HHH</text><text x="${175 + wide / 2}" y="152" text-anchor="end" fill="#a0a000">HHHHHH</text></svg>`);
    const C0 = await pts(), row = [Math.min(...C0['#a0a000'].map(p => p[0])), mid(C0['#a0a000'])[1]]; await pick('#e0e0ff'); await grip('e', [0, 0], 90, 0); went('a title and a row', C0, await pts(), '#e0e0ff', { words: { '#a00000': [175, mid(C0['#a00000'])[1]], '#a0a000': row } });
    // how wide its outline and the line across it are, and how far off and how soft its shadow
    await opened(bp, '#fLoad', 'd.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 14px sans-serif }</style><defs><filter id="s" x="-1" y="-1" width="3" height="3"><feDropShadow dx="4" dy="6" stdDeviation="3" flood-color="#000000"/></filter></defs><path d="M0 0H400V300H0Z" fill="#ffffff"/>
      <rect x="110" y="100" width="130" height="70" fill="#e0e0ff" stroke="#c03030" stroke-width="6" filter="url(#s)"/><path d="M110 120H240" stroke="#123456" stroke-width="3"/><text x="175" y="150" text-anchor="middle" fill="#a00000">HHH</text></svg>`);
    const wide0 = () => bp.evaluate(() => { const S = window.__lab.state.subpaths, k = 400 / (S[0]._lazy.box[2] - S[0]._lazy.box[0]), [b, l] = [S.find(s => s.eff), S.find(s => s._lazy.open)], c = b.eff.cast[0]; return [b.lineStyle.w, l.lineStyle.w, c.x, -c.y, c.r].map(v => v * k); });
    for (const [how, inks, ...pull] of [['by a corner', ['#e0e0ff'], 'se', [7, 7], 90, 50], ['by a side', ['#e0e0ff'], 'e', [0, 0], 90, 0], ['with its words', ['#e0e0ff', '#a00000']]]) {
      await pick(...inks); if (pull.length) await grip(...pull); else for (let k = 0; k < 8; k++) await bp.keyboard.press(']'); await bp.waitForTimeout(60); const now = await wide0(), f = pull.length ? 1 : 1.031 ** 8;
      if (!near(now, [6, 3, 4, 6, 3].map(v => v * f), 0.01)) throw new Error(`a box resized ${how}: its outline, the line on it and its shadow are ${f1(now)}`); for (let k = pull.length ? 1 : 8; k--;) await undo();
      if (!near(await wide0(), [6, 3, 4, 6, 3], 0.01)) throw new Error(`a box resized ${how}, undone: ${f1(await wide0())}`);
    }
    // an icon beside a title keeps its size, and with the title stays in line with the list; round corners stay as round, a pill's too; and on a frame of icons with arrows all stay
    const icon = (x, y, w, c) => `<image x="${x}" y="${y}" width="${w}" height="${w}" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="M0 0H8V8H0Z" fill="${c}"/><path d="M2 2H6V5H2Z" fill="#fefefe"/></svg>`)}"/>`;
    await opened(bp, '#fLoad', 'e.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 13px sans-serif }</style><defs><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs><path d="M0 0H400V300H0Z" fill="#ffffff"/>
      <rect x="40" y="90" width="110" height="80" rx="12" fill="#e0e0ff"/>${icon(50, 98, 14, '#c03030')}<text x="70" y="110" fill="#a00000">HHH</text><text x="50" y="140" fill="#a0a000">HH</text><text x="50" y="156" fill="#00a000">HHHH</text>
      <rect x="40" y="200" width="100" height="36" rx="18" fill="#e0ffe0"/><text x="90" y="222" text-anchor="middle" fill="#306000">HHH</text>
      <rect x="230" y="90" width="110" height="90" fill="#ffffe0"/>${icon(242, 110, 24, '#207020')}${icon(300, 110, 24, '#2050a0')}<text x="254" y="148" text-anchor="middle" fill="#a06000">H</text><path d="M200 122H242" stroke="#00a0a0" marker-end="url(#a)"/><path d="M266 122H300" stroke="#0000a0" marker-end="url(#a)"/></svg>`);
    const E0 = await pts(), least = L => [0, 1].map(i => Math.min(...L.map(p => p[i]))), most = L => [0, 1].map(i => Math.max(...L.map(p => p[i]))), size = L => most(L).map((v, i) => v - least(L)[i]),
      round = (how, L, r) => { const a = least(L), b = most(L), far = L.map(p => [0, 1].map(i => Math.min(p[i] - a[i], b[i] - p[i]))); if (!far.every(q => near(q, [0, r], 0.1) || near(q, [r, 0], 0.1))) throw new Error(`${how}: its corners are not round by ${f1([r])}: ${f1(far.flat())}`); };
    for (const [how, dx, dy] of [['made larger', 90, 40], ['made wider', 90, 0], ['made smaller', -40, -20]]) {
      await pick('#e0e0ff'); await grip('se', [7, 7], dx, dy); const E = await pts(), by = k => least(E[k]).map((v, i) => v - least(E0[k])[i]); round('a box ' + how, E['#e0e0ff'], 12);
      if (!near(size(E['#c03030']), [14, 14], 0.01) || !near(by('#c03030'), by('#a00000'), 0.01) || !near([by('#a00000')[0]], [by('#a0a000')[0]], 1) || Math.abs(size(E['#e0e0ff'])[0] - 110) < 8) throw new Error(`a box ${how}: its icon is ${f1(size(E['#c03030']))} large and went by ${f1(by('#c03030'))}, its title by ${f1(by('#a00000'))}, the list by ${f1(by('#a0a000'))}`); await undo();
      await pick('#e0ffe0'); await grip('se', [7, 7], dx, dy / 2); const P = await pts(), q = size(P['#e0ffe0']); if (Math.abs(q[0] - 100) < 8) throw new Error(`a pill ${how} is as it was`); round('a pill ' + how, P['#e0ffe0'], q[1] / 2); await undo();
      await pick('#ffffe0'); await grip('se', [7, 7], dx / 2, dy); const F = await pts(); if (Math.abs(size(F['#ffffe0'])[0] - 110) < 4) throw new Error(`a frame ${how} is as it was`); for (const k in E0) if (k !== '#ffffe0') same('a frame of icons ' + how, k, E0[k], q => q, F[k]); await undo();
    }
    for (const k in E0) same('undone', k, E0[k], q => q, (await pts())[k]);
    // a shadow that is a shape of its own goes with its box, moved, resized, fitted to its words, copied and deleted, and so does a bar's with no words; what looks as the box does stays
    await opened(bp, '#fLoad', 'f.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 13px sans-serif }</style><defs><filter id="s"><feGaussianBlur stdDeviation="2"/></filter></defs><path d="M0 0H400V300H0Z" fill="#ffffff"/>
      <rect x="69" y="108" width="100" height="40" fill="#101010" fill-opacity="0.5"/><path d="M203 205H323V213H203Z" fill="#202020" filter="url(#s)"/><rect x="51" y="92" width="100" height="40" fill="#e0e0ff"/><rect x="60" y="100" width="100" height="40" fill="#e0e0fe"/><rect x="65" y="103" width="90" height="8" rx="3" fill="#80c080"/>
      <text x="110" y="125" text-anchor="middle" fill="#a00000">HHH</text><path d="M200 202H320V210H200Z" fill="#e0ffe0"/></svg>`);
    const H0 = await pts(), bothBy = (how, H, box, shadow, d) => { H[shadow].forEach((p, i) => { if (!near(p, H[box][i].map((v, k) => v + d[k]), 0.05)) throw new Error(`${how}: the shadow's corner is at ${f1(p)}, and the box's at ${f1(H[box][i])}`); }); };
    for (const [how, act] of [['moved', () => drag([80, 130], [100, 190])], ['resized', async () => { await pick('#e0e0fe'); await grip('se', [7, 7], 60, 40); }], ['fitted', async () => { await pick('#e0e0fe'); await bp.click('.add-strip > .controls[data-mode="select"] .sel-btn[data-name="bt-fit"]', { timeout: 5000 }); await bp.waitForTimeout(80); }]]) {
      await act(); const H = await pts(); bothBy('a box ' + how, H, '#e0e0fe', '#101010', [9, 8]); if (H['#e0e0fe'].every((p, i) => near(p, H0['#e0e0fe'][i], 2))) throw new Error(`a box ${how} is as it was`); same('a box ' + how, 'the box beside it', H0['#e0e0ff'], q => q, H['#e0e0ff']); await undo();
    }
    // turned: it, its shadow and a round bar on it are as large as they were, and as far apart (the bar was squashed)
    await pick('#e0e0fe'); await grip('rot', [0, 0], 50, 30);
    { const H = await pts(), all = G => ['#e0e0fe', '#101010', '#80c080'].flatMap(k => G[k]), long = P => P.map((p, i) => Math.hypot(p[0] - P[0][0], p[1] - P[0][1])), a = long(all(H0)), b = long(all(H)); if (near(H['#e0e0fe'][0], H0['#e0e0fe'][0], 5)) throw new Error('the box is not turned'); if (!near(a, b, 0.05)) throw new Error(`a box turned: its places are ${f1(b)} from its corner, and were ${f1(a)}`); } await undo();
    await drag([260, 206], [260, 240]); { const H = await pts(); bothBy('a bar moved', H, '#e0ffe0', '#202020', [3, 3]); if (near(H['#e0ffe0'][0], H0['#e0ffe0'][0], 5)) throw new Error('the bar has not moved'); } await undo();
    await pick('#e0e0fe'); await bp.keyboard.press('Control+c'); await bp.waitForFunction(() => /copied 1 .* to the clipboard/.test(document.getElementById('status').textContent), null, { timeout: 15000 }); // (or what was there before is pasted)
    await bp.keyboard.press('Control+v'); await bp.waitForFunction(() => window.__lab.state.subpaths.length > 10, null, { timeout: 5000 }); if ((await pts())['#101010'].length !== 8) throw new Error('a box copied has no shadow'); await undo();
    await pick('#e0e0fe'); await bp.keyboard.press('Delete'); await bp.waitForTimeout(60); { const H = await pts(); if (H['#101010'] || H['#e0e0fe'] || !H['#e0e0ff'] || !H['#202020']) throw new Error('a box deleted: left are ' + Object.keys(H)); } await undo();
    // words that a file keeps as a shape for each letter, an I that is a box among them, go with their box as other words do, and three dots are no word. An arrow's
    // end, a little short of it, goes with a box whose outline is a line of its own. A name on the arrow goes with it, a box beside it that another line ends on does not, nor do large words well off it
    const letter = { H: (x, y) => `M${x} ${y}h4v5h4v-5h4v14h-4v-5h-4v5h-4z`, O: (x, y) => `M${x} ${y + 7}a6 7 0 1 1 12 0a6 7 0 1 1 -12 0zM${x + 4} ${y + 7}a2 3 0 1 0 4 0a2 3 0 1 0 -4 0z`, I: (x, y) => `M${x} ${y}h4v14h-4z` },
      spell = (s, x, y, c) => [...s].map(l => { const d = letter[l] ? `<path d="${letter[l](x, y)}" fill="${c}"/>` : ''; x += l === 'I' ? 6 : l === ' ' ? 5 : 14; return d; }).join(''),
      loose = more => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 13px sans-serif }</style><path d="M0 0H400V300H0Z" fill="#ffffff"/>
      <rect x="30" y="90" width="110" height="44" fill="#e0e0ff"/>${spell('HOI HI', 44, 105, '#a00000')}<rect x="250" y="90" width="110" height="44" fill="#e0ffe0"/><path d="M249.5 89.5H360.5V134.5H249.5V89.5" fill="none" stroke="#207020"/>${spell('IOH', 280, 105, '#00a000')}
      <path d="M140 112H232" stroke="#0000a0"/><path d="M232 108L240 112L232 116Z" fill="#0000ff"/><rect x="160" y="118" width="60" height="20" fill="#ffffe0"/><text x="190" y="132" text-anchor="middle" fill="#a06000">HHH</text>${more}
      <ellipse cx="190" cy="46" rx="60" ry="30" fill="#fff0e0"/><text x="190" y="60" text-anchor="middle" style="font-size:40px" fill="#603000">HH</text>
      <rect x="30" y="210" width="110" height="44" fill="#d0f0f0"/><circle cx="60" cy="232" r="5" fill="#006060"/><circle cx="73" cy="232" r="5" fill="#006060"/><circle cx="86" cy="232" r="5" fill="#006060"/></svg>`;
    for (const more of ['', '<path d="M190 138V200" stroke="#777777"/>']) {
      await opened(bp, '#fLoad', 'g.svg', loose(more)); const G0 = await pts();
      for (const [how, from] of [['by a corner', [36, 128]], ['by a letter', [46, 112]]]) {
        await drag(from, [from[0] + 30, from[1] + 40]); const G = await pts(), d = G['#e0e0ff'][0].map((v, i) => v - G0['#e0e0ff'][0][i]); if (!(Math.hypot(...d) > 20)) throw new Error(`a box of loose letters dragged ${how} has not moved`);
        for (const k in G0) if (!/^#0000(a0|ff)$/.test(k) && (more || !['#ffffe0', '#a06000'].includes(k))) G0[k].forEach((q, i) => { const w = ['#e0e0ff', '#a00000'].includes(k) ? d : [0, 0]; if (!near(G[k][i], q.map((v, j) => v + w[j]))) throw new Error(`a box of loose letters dragged ${how} by ${f1(d)}: ${k} is at ${f1(G[k][i])}, and was at ${f1(q)}`); });
        if (!more && near(G['#ffffe0'][0], G0['#ffffe0'][0], 5)) throw new Error('the name on the arrow stays');
        if (!near(G['#0000a0'][0], G0['#0000a0'][0].map((v, i) => v + d[i]))) throw new Error('the arrow does not start at the box');
        if (!near(G['#0000ff'][1], [240, 112])) throw new Error('the tip of the arrow, that turns with it, is at ' + f1(G['#0000ff'][1]));
        await undo();
      }
      if (more) continue;
      await drag([282, 112], [302, 162]); { const G = await pts(), d = [0, 1].map(i => G['#e0ffe0'][0][i] - G0['#e0ffe0'][0][i]); for (const k of ['#00a000', '#207020', '#0000ff']) if (!near(least(G[k]), least(G0[k]).map((v, i) => v + d[i]), k === '#0000ff' ? 6 : 0.05) || Math.hypot(...d) < 20) throw new Error(`a box with an outline of its own went by ${f1(d)}, and ${k} from ${f1(least(G0[k]))} to ${f1(least(G[k]))}`); } await undo();
      await pick('#e0e0ff'); await grip('se', [7, 7], 60, 40); { const G = await pts(), a = least(G['#a00000']), a0 = least(G0['#a00000']); same('letters on a box made larger', '#a00000', G0['#a00000'], q => q.map((v, i) => v + a[i] - a0[i]), G['#a00000']); if (!(a[0] - a0[0] > 5 && a[1] - a0[1] > 5)) throw new Error('letters on a box made larger went by ' + f1(a.map((v, i) => v - a0[i]))); } await undo();
      await pick('#e0e0ff'); await bp.keyboard.press('Delete'); await bp.waitForTimeout(60); { const G = await pts(); if (G['#a00000'] || G['#e0e0ff'] || !G['#00a000']) throw new Error('a box of loose letters deleted: left are ' + Object.keys(G)); } await undo();
      await drag([60, 232], [80, 232]); { const G = await pts(); same('a box with three dots, one of them dragged', '#d0f0f0', G0['#d0f0f0'], q => q, G['#d0f0f0']); if (near(G['#006060'][0], G0['#006060'][0], 5)) throw new Error('the dot has not moved'); } await undo();
    }
    // a table whose rows, or cells, are boxes that fill a rectangle goes whole, by a row or by its words, with its frame and the end of its arrow; a row tapped first goes by itself, and so does
    // one of two boxes that touch, one with a gap to the next, a stripe of a chart that has a bar on it, and any row with the switch off
    const cell = (x, y, w, h, c, s) => `<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${c}"/>${s ? `<text x="${x + 6}" y="${y + 14}" fill="${s}">HO</text>` : ''}`;
    await opened(bp, '#fLoad', 'h.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 13px sans-serif }</style><defs><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs><path d="M0 0H400V300H0Z" fill="#ffffff"/>
      ${cell(20, 90, 30, 60, '#c0c0ff')}${cell(50, 90, 70, 20, '#a0a0ff', '#a00001')}${cell(50, 110, 70, 20, '#b0b0ff', '#a00002')}${cell(50, 130, 70, 20, '#d0d0ff')}<path d="M120 120H200" stroke="#0000a0" marker-end="url(#a)"/>
      ${cell(200, 90, 70, 20, '#a0ffa0', '#00a001')}${cell(200, 110, 70, 20, '#b0ffb0', '#00a002')}<rect x="200" y="90" width="70" height="40" fill="none" stroke="#207020"/>
      ${cell(300, 90, 70, 20, '#ffa0a0', '#603001')}${cell(300, 110, 70, 20, '#ffb0b0', '#603002')}
      ${cell(20, 200, 70, 20, '#ffffa0', '#606001')}${cell(20, 220, 70, 20, '#ffffb0', '#606002')}${cell(20, 243, 70, 20, '#ffffc0', '#606003')}
      ${cell(200, 200, 170, 20, '#a0ffff', '#006001')}${cell(200, 220, 170, 20, '#b0ffff', '#006002')}${cell(200, 240, 170, 20, '#c0ffff')}${cell(250, 242, 40, 16, '#308080')}</svg>`);
    const T0 = await pts(), tap = async (x, y) => { const p = await at(x, y); await bp.mouse.click(p.x, p.y); await bp.waitForTimeout(60); },
      table = ['#c0c0ff', '#a0a0ff', '#b0b0ff', '#d0d0ff', '#a00001', '#a00002'];
    for (const [how, from, went] of [['a table by a row', [100, 142], table], ['a table by its words', [58, 100], table], ['two rows in a frame', [250, 122], ['#a0ffa0', '#b0ffb0', '#00a001', '#00a002', '#207020']], ['one of two boxes', [350, 122], ['#ffb0b0', '#603002']],
      ['a box with a gap to the next', [70, 212], ['#ffffa0', '#606001']], ['a stripe of a chart', [330, 212], ['#a0ffff', '#006001']], ['a row tapped first', [100, 142], ['#d0d0ff']], ['a row with the switch off', [100, 142], ['#d0d0ff']]]) {
      await bp.evaluate(() => window.__box.select([])); if (/tapped/.test(how)) await tap(...from); if (/switch/.test(how)) await bp.evaluate(() => document.getElementById('tBoxCarry').click());
      await drag(from, [from[0] + 13, from[1] + 37]); const G = await pts(), d = G[went[0]][0].map((v, i) => v - T0[went[0]][0][i]); if (Math.hypot(...d) < 20) throw new Error(how + ' has not moved');
      for (const k in T0) if (k !== '#0000a0') same(how, k, T0[k], q => went.includes(k) ? [q[0] + d[0], q[1] + d[1]] : q, G[k]);
      const line = G['#0000a0'], ends = [went === table ? d : [0, 0], went.includes('#b0ffb0') ? d : [0, 0]]; if (!near(line[0], T0['#0000a0'][0].map((v, i) => v + ends[0][i])) || !near(line[line.length - 1], T0['#0000a0'].at(-1).map((v, i) => v + ends[1][i]))) throw new Error(`${how}: the arrow goes ${f1(line.flat())}`);
      if (/switch/.test(how)) await bp.evaluate(() => document.getElementById('tBoxCarry').click()); await undo();
      for (const k in T0) same(how + ', undone', k, T0[k], q => q, (await pts())[k]);
    }
  } catch (e) {
    failures.push(`[a box carries its words] ${e.message.split('\n')[0]} at ${await where(bp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a box that is moved takes its words and the ends of its arrows with it, copied or deleted its words, and resized or turned both`);
  await bp.context().close();
}

/* A BOX IS RESIZED BY ITS CORNERS (30 Dec 2026, Tom: "yes, make dragging a corner resize the box"). On a rectangle, sharp or rounded, a drag
   from a corner or from the ring on a side resizes it, in one step of the history; a press there picks the corner, or adds one, and a drag from the
   picked one moves it alone; a second click takes it out. By a finger the same. A diamond's and a triangle's corners are dragged as before, and so is a hole's.
   The same day, "yes, make the sides resize too": so does a drag from anywhere along a side, or a little beside it. The side goes as far as the pointer, and it is
   the side that snaps. The side of any other shape is pushed as before (PUSH AND PULL). */
T.current = 'a box is resized by its corners';
{
  const before = failures.length, svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><path d="M0 0H400V300H0Z" fill="#ffffff"/>${body}</svg>`;
  const file = svg(`<rect x="40" y="40" width="120" height="80" fill="#e0e0ff"/><rect x="240" y="40" width="120" height="80" rx="9" fill="#e0ffe0"/><path d="M100 160L160 210L100 260L40 210Z" fill="#ffe0e0"/><path d="M200 260L260 260L230 170Z" fill="#e0ffff"/><path fill-rule="evenodd" d="M280 170H380V270H280ZM310 200V240H350V200Z" fill="#ffffe0"/>`);
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), tc = await browser.newContext({ viewport: { width: 1000, height: 760 }, hasTouch: true, isMobile: true }), bp = await ctx.newPage(), tp = await tc.newPage();
  const kit = p => {
    // a shape by its colour: its corners in the units of the file, and where they are on the screen
    const got = c => p.evaluate(c => { const S = window.__lab.state.subpaths, W = S.find(s => s.fill.color === '#ffffff')._lazy.box, k = 400 / (W[2] - W[0]), L = S.find(s => s.fill.color === c)._lazy, h = (L.holes || [])[0]; return { at: Array.from(L.x, (x, i) => [(x - W[0]) * k, (W[3] - L.y[i]) * k]), hole: h && Array.from(h.x, (x, i) => [x, h.y[i]]), step: window.__lab.history.index }; }, c);
    const pick = c => p.evaluate(c => window.__box.select([window.__lab.state.subpaths.findIndex(s => s.fill.color === c)]), c);
    const place = (x, y) => p.evaluate(([x, y]) => { const S = window.__lab.state.subpaths, was = window.__box.selected(), r = document.getElementById('cv').getBoundingClientRect(); window.__box.select([S.findIndex(s => s.fill.color === '#ffffff')]); const h = window.__box.handles().box; window.__box.select(was); return [r.left + h.x0 + (h.x1 - h.x0) * x / 400, r.top + h.y0 + (h.y1 - h.y0) * y / 300]; }, [x, y]);
    return { got, pick, place, undo: () => p.evaluate(() => window.__lab.undo()) };
  };
  const box = L => [0, 1].flatMap(i => [Math.min(...L.map(p => p[i])), Math.max(...L.map(p => p[i]))]), near = (a, b, e = 0.6) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < e), say = L => L.map(v => +v.toFixed(1)).join(' ');
  let p = bp;
  for (const q of [bp, tp]) { q.on('pageerror', e => failures.push(`[a box is resized by its corners] ${e.message}`)); await q.route(/fonts\.g/, r => r.abort()); }
  try {
    for (const q of [bp, tp]) { p = q; await q.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await q.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await q.waitForFunction(() => window.__box && window.__lab, null, { timeout: 60000 }); await q.waitForTimeout(400); await opened(q, '#fLoad', 'a.svg', file); }
    p = bp;
    const { got, pick, place, undo } = kit(bp);
    const drag = async (from, to, keys) => { const a = await place(...from), b = await place(...to); await bp.mouse.move(...a); if (keys) await bp.keyboard.down(keys); await bp.mouse.down(); await bp.mouse.move(...b, { steps: 6 }); await bp.mouse.up(); if (keys) await bp.keyboard.up(keys); await bp.waitForTimeout(60); }, click = async (...at) => { await bp.mouse.click(...await place(...at)); await bp.waitForTimeout(60); };
    const is = async (how, c, want, n, steps) => { const g = await got(c); if (!near(box(g.at), want, 2.5)) throw new Error(`${how}: the box is at ${say(box(g.at))}, not ${say(want)}`); if (g.at.length !== n) throw new Error(`${how}: it has ${g.at.length} corners, not ${n}`); if (steps != null && g.step !== steps) throw new Error(`${how}: ${g.step} steps in the history, not ${steps}`); return g; };
    for (const [c, x, n] of [['#e0e0ff', 40, 4], ['#e0ffe0', 240, 8]]) {
      const was = await got(c), step = was.step; if (was.at.length !== n) throw new Error(`the box ${c} opened with ${was.at.length} corners`);
      await pick(c); await drag([x + 120, 120], [x + 140, 150], 'Shift'); const g = await is('a corner dragged', c, [x, x + 140, 40, 150], n, step + 1);
      const [, r, , b] = box(g.at); const to = (v, a, b, B) => v - a < 10 ? v : v + B - b; if (!g.at.every((q, i) => near(q, [to(was.at[i][0], x, x + 120, r), to(was.at[i][1], 40, 120, b)]))) throw new Error('a corner dragged did not resize the box: ' + say(g.at.flat()));
      await undo(); await pick(c); await drag([x + 120, 80], [x + 100, 80]); await is('a side dragged', c, [x, x + 100, 40, 120], n, step + 1); await undo(); await is('undone', c, [x, x + 120, 40, 120], n, step);
    }
    // along the sides, on them and four pixels to either side, placed freely
    for (const [c, x] of [['#e0e0ff', 40], ['#e0ffe0', 240]]) for (const [side, at, by, want] of [['the top', t => [x + 120 * t, 40], [0, -14], [x, x + 120, 26, 120]], ['the bottom', t => [x + 120 * t, 120], [0, 14], [x, x + 120, 40, 134]], ['the left', t => [x, 40 + 80 * t], [-14, 0], [x - 14, x + 120, 40, 120]], ['the right', t => [x + 120, 40 + 80 * t], [14, 0], [x, x + 134, 40, 120]]]) for (const [t, off] of [[0.27, 0], [0.7, -4], [0.35, 4]]) {
      await pick(c); const a = await place(...at(t)), b = await place(...at(t).map((v, i) => v + by[i])), o = by.map(v => Math.sign(v) * off); await bp.mouse.move(a[0] + o[0], a[1] + o[1]); await bp.keyboard.down('Control'); await bp.mouse.down(); await bp.mouse.move(b[0] + o[0], b[1] + o[1], { steps: 3 }); await bp.mouse.up(); await bp.keyboard.up('Control');
      const g = await got(c), n = c === '#e0e0ff' ? 4 : 8; if (g.at.length !== n || !near(box(g.at), want, 1)) throw new Error(`${side} of ${c} dragged at ${t}, ${off} pixels off it: ${g.at.length} corners, the box at ${say(box(g.at))}, not ${say(want)}`); await undo();
    }
    // taken five pixels off it, the side snaps and not the pointer: it comes to the same place
    { const L = []; for (const off of [0, -5]) { await pick('#e0ffe0'); const a = await place(240, 62), b = await place(279, 62); await bp.mouse.move(a[0] + off, a[1]); await bp.mouse.down(); await bp.mouse.move(b[0] + off, b[1], { steps: 5 }); await bp.mouse.up(); L.push(box((await got('#e0ffe0')).at)); await undo(); } if (!near(L[0], L[1], 1e-6) || near(L[0], [279, 360, 40, 120], 0.05)) throw new Error('a side taken beside it snaps elsewhere: ' + L.map(say).join(', not ')); }
    // the side of a diamond is pushed out as before
    { const w = await got('#ffe0e0'); await pick('#ffe0e0'); await drag([75, 180.8], [68, 172], 'Control'); const o = await got('#ffe0e0'); if (o.at.length === w.at.length && o.at.every((q, i) => near(q, w.at[i])) || near(box(o.at), box(w.at), 0.01) && o.at.length === w.at.length) throw new Error('the side of a diamond is no longer pushed: ' + say(o.at.flat())); await undo(); }
    // a press picks the corner, and then it moves by itself. The corner's panel comes and goes with the next frame drawn, which is waited for: it can be long after
    const panel = up => bp.waitForSelector('#ceBox', { state: up ? 'visible' : 'hidden', timeout: 10000 }).then(() => true, () => false);
    const step = (await got('#e0e0ff')).step; await pick('#e0e0ff'); await click(160, 120); await is('a corner pressed', '#e0e0ff', [40, 160, 40, 120], 4, step);
    if ((await bp.evaluate(() => window.__box.corners().picked)) < 0) throw new Error('the corner pressed is not picked'); if (!await panel(true)) throw new Error('nothing says that the picked corner moves by itself');
    await drag([160, 120], [185, 140]); let g = await is('the picked corner dragged', '#e0e0ff', [40, 185, 40, 140], 4, step + 1); if (g.at.filter(q => near(q, [185, 140], 2.5) || near(q, [40, 40]) || near(q, [160, 40]) || near(q, [40, 120])).length !== 4) throw new Error('the picked corner dragged: ' + say(g.at.flat()));
    await drag([160, 40], [150, 60]); g = await got('#e0e0ff'); if (!g.at.some(q => near(q, [150, 60], 2.5)) || !await panel(false)) throw new Error('a bent box is no box, and its corners are dragged: ' + say(g.at.flat())); await undo(); await undo();
    await pick('#e0e0ff'); await click(160, 80); g = await is('a ring pressed', '#e0e0ff', [40, 160, 40, 120], 5, step + 1); await drag([160, 80], [180, 80]); await is('the corner added, dragged', '#e0e0ff', [40, 180, 40, 120], 5, step + 2); await undo(); await undo();
    await pick('#e0e0ff'); await bp.mouse.dblclick(...await place(160, 120)); await bp.waitForTimeout(60); await is('a corner clicked twice', '#e0e0ff', [40, 160, 40, 120], 3); await undo();
    // other shapes, and a hole in a box
    for (const [c, a, b] of [['#ffe0e0', [160, 210], [180, 200]], ['#e0ffff', [230, 170], [236, 150]]]) { const w = await got(c); await pick(c); await drag(a, b, 'Control'); const o = await got(c); if (!o.at.every((q, i) => near(w.at[i], a) ? near(q, b, 2.5) : near(q, w.at[i]))) throw new Error(`a corner of ${c}: ${say(o.at.flat())}`); await undo(); }
    const h0 = (await got('#ffffe0')).hole; await pick('#ffffe0'); await drag([350, 240], [360, 250]); const h1 = await got('#ffffe0'); await is('a corner of a hole dragged', '#ffffe0', [280, 380, 170, 270], 4); if (h1.hole.filter((q, i) => near(q, h0[i], 1e-6)).length !== 3) throw new Error('a corner of a hole dragged did not move by itself');
    // by a finger, from a little outside the corner too
    p = tp; const t = kit(tp), cdp = await tc.newCDPSession(tp), touch = async (from, to, off = 0) => { const a = (await t.place(...from)).map(v => v + off), b = (await t.place(...to)).map(v => v + off), at = (x, y) => [{ x, y }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(...a) }); for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(a[0] + (b[0] - a[0]) * k / 6, a[1] + (b[1] - a[1]) * k / 6) }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await tp.waitForTimeout(80); };
    for (const off of [0, 12]) { await t.pick('#e0e0ff'); await touch([160, 120], [184, 136], off); const o = await t.got('#e0e0ff'), b = box(o.at); if (o.at.length !== 4 || !near([b[0], b[2]], [40, 40]) || !(b[1] > 175) || Math.abs((b[1] - 40) / (b[3] - 40) - 1.5) > 0.01) throw new Error(`a finger ${off} pixels off the corner: ${say(b)}`); await t.undo(); }
  } catch (e) {
    failures.push(`[a box is resized by its corners] ${e.message.split('\n')[0]} at ${await where(p, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a drag from a corner or a side of a box resizes it, and a corner pressed first moves by itself`);
  await ctx.close(); await tc.close();
}

/* A DIAGRAM MADE FROM SCRATCH (30 Dec 2026, Tom: "yes, work on diagrams made from scratch next"). By the tools, with the mouse. New words
   on a shape stand in its middle, no larger than it has room for, as large as the words on other boxes, and dark on a light one; on a frame with something in it they go
   where the tap was. A line's end put down a little off a shape is on its outline, level where it nearly was; a line from inside one to inside
   another runs from outline to outline. An end well inside with the other in the open stays, and with Ctrl held so does any. The box then
   carries them. An end is tied the same when it is dragged later on, and those of a path are. */
T.current = 'a diagram made from scratch';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), dp = await ctx.newPage();
  dp.on('pageerror', e => failures.push(`[a diagram made from scratch] ${e.message}`)); await dp.route(/fonts\.g/, r => r.abort());
  try {
    await dp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await dp.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await dp.waitForFunction(() => window.__box && window.__lab && window.__strip, null, { timeout: 60000 }); await dp.waitForTimeout(400);
    await dp.evaluate(() => { window.__lab.state.subpaths.length = 0; window.__strip.open('shape'); });
    const drag = async (a, b, key) => { await dp.mouse.move(...a); if (key) await dp.keyboard.down(key); await dp.mouse.down(); await dp.mouse.move(...b, { steps: 4 }); await dp.mouse.up(); if (key) await dp.keyboard.up(key); await dp.waitForTimeout(40); };
    // all that is drawn, in pixels of the window: the corners of shapes, and of each word its letters' size, their middle and the room they take
    const all = () => dp.evaluate(() => {
      const st = window.__lab.state, r = document.getElementById('cv').getBoundingClientRect(), k = Math.min(r.width, r.height) * 0.4 * st.view.zoom, X = x => r.left + r.width / 2 + (x - st.view.panX) * k, Y = y => r.top + r.height / 2 - (y - st.view.panY) * k, words = {};
      const out = { lines: [], shapes: [], step: window.__lab.history.index };
      for (const s of st.subpaths) if (s.textMeta) { const w = words[s.textRun] = words[s.textRun] || { text: s.textMeta.text, em: 512 * s.textMeta.unitScale * k, ink: s.fill.color, x: [], y: [] }; w.x.push(...Array.from(s.leafX, X)); w.y.push(...Array.from(s.leafY, Y)); }
        else (s._lazy.open ? out.lines : out.shapes).push(Array.from(s._lazy.x, (x, i) => [X(x), Y(s._lazy.y[i])]));
      out.words = Object.values(words).map(w => ({ text: w.text, em: w.em, ink: w.ink, box: [Math.min(...w.x), Math.min(...w.y), Math.max(...w.x), Math.max(...w.y)] }));
      return out;
    });
    const say = L => L.flat(9).map(v => Math.round(v * 10) / 10).join(' '), near = (a, b, e = 1) => { a = a.flat(9); b = b.flat(9); return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= e); };
    for (const [a, b] of [[[80, 200], [240, 280]], [[400, 200], [560, 280]], [[80, 340], [600, 620]], [[120, 420], [260, 480]], [[400, 520], [540, 580]], [[700, 200], [860, 420]]]) await drag(a, b, 'Control');
    await dp.evaluate(() => { [...document.querySelectorAll('.strip-tile')].find(t => t.dataset.kind === 'ellipse').click(); }); await drag([700, 500], [860, 580], 'Control');
    if ((await all()).shapes.length !== 7) throw new Error('the shapes were not drawn'); await dp.evaluate(() => { window.__lab.state.subpaths[1].fill = { color: '#ffe9a8', opacity: 1 }; window.__strip.open('text'); });
    const type = async (x, y, text) => { await dp.mouse.click(x, y); await dp.waitForSelector('#textAt textarea', { timeout: 5000 }); const at = await dp.evaluate(() => { const r = document.getElementById('textAt').getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; }); await dp.keyboard.type(text); await dp.keyboard.press('Enter'); await dp.waitForTimeout(40); return Object.assign((await all()).words.pop(), { at }); };
    const mid = w => [(w.box[0] + w.box[2]) / 2, (w.box[1] + w.box[3]) / 2], within = (w, b) => w.box[0] > b[0] && w.box[1] > b[1] && w.box[2] < b[2] && w.box[3] < b[3];
    const one = await type(100, 215, 'HH'), wide = await type(430, 265, 'HHHHHHHHHHHHHHHH'), two = await type(180, 470, 'HHHH'), oval = await type(720, 540, 'HHH');
    for (const [w, c, b, how] of [[one, [160, 240], [80, 200, 240, 280], 'on a box'], [wide, [480, 240], [400, 200, 560, 280], 'too long for the box'], [two, [190, 450], [120, 420, 260, 480], 'on a second box'], [oval, [780, 540], [700, 500, 860, 580], 'on an ellipse']])
      if (!near(mid(w), c, 1.5) || !within(w, b) || !near(w.at, c, 2)) throw new Error(`words typed ${how} are at ${say(w.box)}, and the typing box at ${say(w.at)}`);
    if (!near([one.em], [80 * 0.24], 0.1) || !near([two.em, oval.em], [one.em, one.em], 0.1) || !(wide.em < one.em)) throw new Error('the size of the letters: ' + say([one.em, two.em, oval.em, wide.em]));
    if (one.ink !== '#ffffff' || wide.ink === '#ffffff') throw new Error(`words on a light box are ${wide.ink}, on a dark one ${one.ink}`);
    const title = await type(100, 350, 'HHHHH'), free = await type(640, 120, 'HHH');
    if (!within(title, [80, 340, 600, 380]) || title.box[2] > 300 || !near([title.em], [one.em], 0.1)) throw new Error('a title typed on a frame is at ' + say(title.box)); if (!near(mid(free), [640, 120], 1.5) || !near([free.em], [one.em], 0.1)) throw new Error(`words typed beside the boxes are at ${say(free.box)}, their letters ${say([free.em])}`);
    // the lines
    await dp.evaluate(() => window.__strip.open('arrows')); const line = async (how, a, b, want, key, by = 1) => { const step = (await all()).step; await drag(a, b, key); const o = await all(), g = o.lines.pop() || []; if (!near(g, want, by)) throw new Error(`a line ${how}: ${say(g)}, not ${say(want)}`); if (o.step !== step + 1) throw new Error(`a line ${how} is ${o.step - step} steps of undo`); };
    await line('from beside a box to beside one', [247, 232], [391, 246], [[240, 240], [400, 240]]);
    await line('from inside a box to inside one', [190, 252], [500, 244], [[240, 240], [400, 240]]);
    await line('on a slant', [240, 452], [420, 540], [[260, 450 + 100 * 20 / 180], [400, 450 + 100 * 160 / 180]]); // (aimed at the middle lines, which are close by)
    await line('to an ellipse', [780, 426], [784, 494], [[780, 420], [780, 500]]);
    await line('with Shift held', [160, 286], [164, 414], [[160, 280], [160, 420]], 'Shift');
    await line('with Ctrl held', [247, 252], [391, 266], [[247, 252], [391, 266]], 'Control');
    await line('that points into a box', [650, 270], [800, 330], [[650, 270], [800, 330]], null, 7); // (the snapping's own pixels)
    await line('across a box', [706, 380], [853, 384], [[700, 380], [860, 380]]);
    await line('within a frame', [560, 400], [470, 512], [[560, 400], [470, 520]], null, 7);
    await dp.evaluate(() => [...document.querySelectorAll('.strip-tile')].find(t => t.getAttribute('aria-label') === 'Measure line').click()); await line('that measures', [340, 214], [340, 306], [[340, 214], [340, 306]], 'Control');
    await dp.evaluate(() => { for (const n of ['Arrow at the end', 'Path']) [...document.querySelectorAll('.strip-tile')].find(t => t.getAttribute('aria-label') === n).click(); });
    for (const [x, y] of [[220, 252], [340, 252], [340, 545]]) { await dp.mouse.click(x, y); await dp.waitForTimeout(350); } await dp.keyboard.down('Shift'); await dp.mouse.dblclick(470, 545); await dp.keyboard.up('Shift'); await dp.waitForTimeout(60);
    { const g = (await all()).lines.pop(); if (!near([g[0], g[g.length - 1]], [[240, 252], [400, 545]], 3)) throw new Error('the ends of a path: ' + say(g)); }
    // an end dragged later on, and the first box moved: its words go, and the ends that are on it
    await dp.evaluate(() => { window.__strip.open(null); const S = window.__lab.state.subpaths; S.splice(S.findIndex(s => s._lazy && s._lazy.open) + 1); window.__box.select([S.length - 1]); }); await dp.waitForTimeout(80);
    await drag([400, 240], [706, 304]); { const g = (await all()).lines.pop(); if (!near(g, [[240, 240], [700, 310]], 1)) throw new Error('an end dragged to beside a box: ' + say(g)); }
    await dp.evaluate(() => window.__box.select([0])); await dp.waitForTimeout(80); await drag([100, 262], [130, 322], 'Control'); const o = await all(), w = o.words[0];
    if (!near(o.shapes[0][0], [110, 260], 1.5) || !near(mid(w), [190, 300], 1.5) || !near(o.lines[0], [[270, 300], [700, 310]], 1.5)) throw new Error(`the box moved is at ${say(o.shapes[0])}, its words at ${say(w.box)}, its line ${say(o.lines[0])}`);
  } catch (e) {
    failures.push(`[a diagram made from scratch] ${e.message.split('\n')[0]} at ${await where(dp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} words typed on a box fit it and stand in its middle, and the ends of a line go onto the shapes they are put down by`);
  await ctx.close();
}

/* WORDS OVER SEVERAL LINES (30 Dec 2026, Tom: "yes, work on breaking long words over lines next"). Words with no room in their box on one
   line are broken into lines, as large as the words on other boxes, and only made smaller where no lines have room. A line that is typed (Shift+Enter)
   stays one. Retyped, the typing box says them as they were typed, and they are broken again or not, one step of undo, as large as they were.
   Saved, the lines are those of a label. Beside the boxes, and on a frame that has something in it, nothing is broken. */
T.current = 'words over several lines';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), lp = await ctx.newPage();
  lp.on('pageerror', e => failures.push(`[words over several lines] ${e.message}`)); await lp.route(/fonts\.g/, r => r.abort());
  try {
    await lp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await lp.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await lp.waitForFunction(() => window.__box && window.__lab && window.__strip, null, { timeout: 60000 }); await lp.waitForTimeout(400);
    await lp.evaluate(() => { window.__lab.state.subpaths.length = 0; window.__strip.open('shape'); }); const boxes = [[80, 200, 240, 280], [320, 200, 480, 280], [560, 200, 720, 280], [760, 200, 920, 280], [80, 340, 640, 620], [120, 440, 280, 520]];
    for (const [a, b, c, d] of boxes) { await lp.mouse.move(a, b); await lp.keyboard.down('Control'); await lp.mouse.down(); await lp.mouse.move(c, d, { steps: 4 }); await lp.mouse.up(); await lp.keyboard.up('Control'); await lp.waitForTimeout(40); }
    if (await lp.evaluate(() => { window.__strip.open('text'); return window.__lab.state.subpaths.length; }) !== 6) throw new Error('the boxes were not drawn');
    // each word: what was typed, its lines, how large its letters are, and where they are in the window
    const words = () => lp.evaluate(() => {
      const st = window.__lab.state, r = document.getElementById('cv').getBoundingClientRect(), k = Math.min(r.width, r.height) * 0.4 * st.view.zoom, out = {};
      for (const s of st.subpaths) if (s.textMeta || s.typed || s.gid != null && out[s.gid]) {
        const m = s.textMeta, w = out[m ? 'w' + s.textRun : s.gid] ||= m ? { said: m.text, lines: (m.lines || m.text).split('\n'), em: 512 * m.unitScale * (m.m ? Math.sqrt(m.m[0] * m.m[3] - m.m[1] * m.m[2]) : 1) * k, x: [], y: [] } : { lines: s.typed.l.map(l => l.r.map(q => q[0]).join('')), em: 100 * s.typed.m[0] * k, x: [], y: [] }, P = s._lazy || { x: s.leafX, y: s.leafY };
        w.x.push(...Array.from(P.x, x => r.left + r.width / 2 + (x - st.view.panX) * k)); w.y.push(...Array.from(P.y, y => r.top + r.height / 2 - (y - st.view.panY) * k)); }
      return Object.values(out).map(({ x, y, ...w }) => ({ ...w, box: [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] }));
    });
    const box = async () => { await lp.waitForSelector('#textAt textarea', { timeout: 5000 }); return lp.inputValue('#textAt textarea'); }, put = async lines => { for (const [i, l] of lines.split('\n').entries()) { if (i) await lp.keyboard.press('Shift+Enter'); await lp.keyboard.type(l); } await lp.keyboard.press('Enter'); await lp.waitForTimeout(60); };
    const type = async (x, y, text) => { await lp.mouse.click(x, y); if (await box() !== '') throw new Error('the typing box is not empty'); await put(text); return (await words()).pop(); };
    const check = (how, w, [a, b, c, d], lines, em) => {
      const [x0, y0, x1, y1] = w.box; if (lines && w.lines.join('|') !== lines) throw new Error(`${how}, the lines are ${w.lines.join('|')} and not ${lines}`); if (em && Math.abs(w.em - em) > 0.1) throw new Error(`${how}, the letters are ${w.em.toFixed(1)} and not ${em.toFixed(1)}`);
      if (x0 < a || y0 < b || x1 > c || y1 > d || Math.abs(x0 + x1 - a - c) > 3 || Math.abs(y0 + y1 - b - d) > 3) throw new Error(`${how}, they are at ${w.box.map(Math.round)}, in a box at ${[a, b, c, d]}`);
    };
    const one = await type(100, 240, 'HH'), long = 'HHHH HHHH HHHH HHHH'; check('one word', one, boxes[0], 'HH', 80 * 0.24); const again = await type(340, 240, long); check('words too long for one line', again, boxes[1], 'HHHH HHHH|HHHH HHHH', one.em); if (again.said !== long) throw new Error('the words are kept as ' + again.said);
    check('a line typed as one', await type(580, 240, 'HH\n' + long), boxes[2], 'HH|HHHH HHHH|HHHH HHHH', one.em);
    const much = await type(780, 240, `${long} ${long} ${long} ${long}`); check('more than there is room for', much, boxes[3]); if (much.lines.length < 3 || much.em > 0.9 * one.em || much.em < 6) throw new Error(`more than there is room for: ${much.lines.length} lines of letters ${much.em}`);
    for (const [how, w] of [['beside the boxes', await type(840, 420, `${long} ${long}`)], ['on a frame', await type(100, 360, `${long} ${long}`)]]) if (w.lines.length !== 1) throw new Error(`words ${how} are broken: ${w.lines.join('|')}`);
    // retyped
    const step = () => lp.evaluate(() => window.__lab.history.index), was = await step(), at = async i => { const [a, b, c, d] = (await words())[i].box; await lp.mouse.click((a + c) / 2, (b + d) / 2); return box(); };
    const find = async text => (await words()).findIndex(w => w.said === text), i = await find(long); if (await at(i) !== long) throw new Error('the typing box says ' + await box()); await put('HHH'); let W = (await words())[i]; check('retyped as one word', W, boxes[1], 'HHH', one.em);
    await at(i); await put(`${long} HHHH HHHH`); W = (await words())[i]; check('retyped longer', W, boxes[1], 'HHHH HHHH|HHHH HHHH|HHHH HHHH', one.em); if (await step() !== was + 2) throw new Error('two words retyped are ' + (await step() - was) + ' steps of undo');
    // saved, and opened again
    await lp.keyboard.press('Escape'); const saved = await words(), [dl] = await Promise.all([lp.waitForEvent('download', { timeout: 30000 }), lp.evaluate(() => document.getElementById('bSaveTvf').click())]); await opened(lp, '#fLoadTvf', 'lines.tvf', await readFile(await dl.path(), 'utf8'));
    const now = await words(), rel = (w, o) => [...w.box.map((v, k) => (v - o.box[k % 2]) / o.em), w.em / o.em]; // (opened, the view is another: all by the first word)
    for (const w of saved) if (!now.some(q => q.lines.join('|') === w.lines.join('|') && rel(q, now[0]).every((v, k) => Math.abs(v - rel(w, saved[0])[k]) < 0.05))) throw new Error(`saved, ${JSON.stringify(w)} is not among ${JSON.stringify(now)}`);
  } catch (e) {
    failures.push(`[words over several lines] ${e.message.split('\n')[0]} at ${await where(lp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} words too long for their box are broken over lines, and again when they are retyped`);
  await ctx.close();
}

/* A LABEL BROKEN OVER LINES (30 Dec 2026, Tom: "yes", to the same for words in saved and opened files). A label of an opened file that is
   retyped too long for its box is broken into lines in it, as large as it was, up as well as down from its middle: one held by its middle, one that starts
   where it does to be in the middle, one that starts at the left, whose lines do too, and one in a diamond. The typing box says it as it was typed, without the breaks, after a save
   as well, and those that a web page made are none that were typed. Beside other words in its box, or with no box, it is one line. */
T.current = 'a label broken over lines';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), bp = await ctx.newPage();
  bp.on('pageerror', e => failures.push(`[a label broken over lines] ${e.message}`)); await bp.route(/fonts\.g/, r => r.abort());
  try {
    await bp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await bp.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await bp.waitForFunction(() => window.__box && window.__lab, null, { timeout: 60000 }); await bp.waitForTimeout(400);
    const long = 'HHHH HHHH HHHH HHHH', box = (x, y, more = '') => `<rect x="${x}" y="${y}" width="130" height="80" fill="#e0e0ff"/><text y="${y + 45}" ${more}`, web = (x, say) => `<rect x="${x}" y="210" width="130" height="80" fill="#e0e0ff"/><foreignObject x="${x}" y="210" width="130" height="80"><div xmlns="http://www.w3.org/1999/xhtml" style="font:16px/20px sans-serif;text-align:center;color:#008080;padding-top:20px">${say}</div></foreignObject>`;
    const file = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 400"><style>text { font: 16px sans-serif }</style><path d="M0 0H1V1H0ZM619 399H620V400H619Z" fill="#ffffff"/>${box(10, 10, 'x="75" text-anchor="middle" fill="#a00000">HH</text>')}${box(160, 10, 'x="213.4" fill="#0000a0">HH</text>')}${box(310, 10, 'x="318" fill="#a0a000">HH</text>')}${box(310, 210, 'fill="#404080"><tspan x="352" y="246">HHHH</tspan><tspan x="363.4" y="264">HH</tspan></text>').replace('<text y="255"', '<text')}
      <path d="M530 -10L620 50L530 110L440 50Z" fill="#e0e0ff"/><text x="530" y="55" text-anchor="middle" fill="#a000a0">HH</text><rect x="10" y="110" width="130" height="80" fill="#e0e0ff"/><text x="75" y="130" text-anchor="middle" fill="#603000">HH</text><text x="18" y="170" fill="#111111">HHH</text><text x="300" y="150" text-anchor="middle" fill="#00a000">HH</text>${web(10, long)}${web(160, 'HH<br/>HHHH')}</svg>`;
    // each label by its colour: its lines, how large it is, and where each of its lines is, in the units of the file
    const seen = () => bp.evaluate(() => {
      const S = window.__lab.state.subpaths, W = S.filter(s => s.fill && s.fill.color === '#ffffff').map(s => s._lazy.box).reduce((a, b) => a.map((v, i) => (i < 2 ? Math.min : Math.max)(v, b[i]))), k = 620 / (W[2] - W[0]), out = {};
      S.forEach((s, i) => { if (!s.typed) return; const L = s.typed.l, n = s.typed.of.length, rows = L.map(() => [1e9, 1e9, -1e9, -1e9]), m = s.typed.m, c = s.fill.color;
        for (const q of S.slice(i, i + n)) { const b = q._lazy.box, y = (b[1] - m[5]) / m[3], r = rows[L.findIndex(l => Math.abs(l.y - y) < 4)]; if (r) [r[0], r[1], r[2], r[3]] = [Math.min(r[0], (b[0] - W[0]) * k), Math.min(r[1], (W[3] - b[3]) * k), Math.max(r[2], (b[2] - W[0]) * k), Math.max(r[3], (W[3] - b[1]) * k)]; }
        out[c + (out[c] ? '+' : '')] = { i, n, lines: L.map(l => l.r.map(q => q[0]).join('')).join('|'), em: s.typed.f[0].z * Math.hypot(m[0], m[1]) * k, rows }; });
      return out;
    });
    const openOn = async c => { const { i, n } = (await seen())[c], p = await bp.evaluate(([i, n]) => { const B = window.__box, r = document.getElementById('cv').getBoundingClientRect(); B.select(Array.from({ length: n }, (_, k) => i + k)); const h = B.handles().box; B.select([]); return [r.left + (h.x0 + h.x1) / 2, r.top + (h.y0 + h.y1) / 2]; }, [i, n]);
      await bp.mouse.dblclick(...p); await bp.waitForSelector('#textAt textarea', { timeout: 5000 }); return bp.inputValue('#textAt textarea'); };
    const retype = async (c, text) => { await openOn(c); await bp.keyboard.type(text); await bp.keyboard.press('Enter'); await bp.waitForTimeout(80); return (await seen())[c]; }, two = 'HHHH HHHH|HHHH HHHH';
    await opened(bp, '#fLoad', 'a.svg', file); const was = await seen();
    for (const [how, c, x, y] of [['held by its middle', '#a00000', 75, 50], ['in the middle by its start', '#0000a0', 225, 50], ['at the left', '#a0a000', 0, 50], ['in a diamond', '#a000a0', 530, 50], ['of two lines, each in the middle by its start', '#404080', 375, 250]]) {
      const q = await retype(c, long), R = q.rows, off = x ? R.map(r => (r[0] + r[2]) / 2 - x) : R.map(r => r[0] - was[c].rows[0][0]); if (q.lines !== two) throw new Error(`a label ${how} is ${q.lines}, not ${two}`);
      if (Math.abs(q.em - was[c].em) > 0.01 || off.some(v => Math.abs(v) > 1) || Math.abs((R[0][1] + R[1][3]) / 2 - y) > 2) throw new Error(`a label ${how} is at ${JSON.stringify(R)}, letters of ${q.em} that were ${was[c].em}`);
      if (await openOn(c) !== long) throw new Error(`the typing box of a label ${how} says ${await bp.inputValue('#textAt textarea')}`); await bp.keyboard.press('Escape');
      if (/00000|404080/.test(c)) continue; const back = await retype(c, 'HH'); if (back.lines !== 'HH' || back.rows[0].some((v, k) => Math.abs(v - was[c].rows[0][k]) > 0.6)) throw new Error(`a label ${how}, as it was again, is ${back.lines} at ${back.rows[0]} and not ${was[c].rows[0]}`);
    }
    for (const [how, c] of [['over other words', '#603000'], ['with no box', '#00a000']]) { const q = await retype(c, long); if (q.lines !== long) throw new Error(`a label ${how} is broken: ${q.lines}`); }
    // broken by a web page, and by whoever typed it
    if (was['#008080'].lines !== two || await openOn('#008080') !== long) throw new Error(`a web page's label, ${was['#008080'].lines}, is said as ${await bp.inputValue('#textAt textarea')}`); await bp.keyboard.press('Escape');
    if (await openOn('#008080+') !== 'HH\nHHHH') throw new Error(`a web page's two lines are said as ${await bp.inputValue('#textAt textarea')}`); await bp.keyboard.press('Escape');
    // saved, and opened again
    for (const [id, load, name] of [['bSaveTvf', '#fLoadTvf', 'b.tvf'], ['bExportSvg', '#fLoad', 'b.svg']]) {
      const [dl] = await Promise.all([bp.waitForEvent('download', { timeout: 30000 }), bp.evaluate(id => document.getElementById(id).click(), id)]); await opened(bp, load, name, await readFile(await dl.path(), 'utf8'));
      const q = (await seen())['#a00000']; if (q.lines !== two || await openOn('#a00000') !== long) throw new Error(`in ${name} it is ${q.lines}, said as ${await bp.inputValue('#textAt textarea')}`); await bp.keyboard.press('Escape');
    }
  } catch (e) {
    failures.push(`[a label broken over lines] ${e.message.split('\n')[0]} at ${await where(bp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a label of an opened file, retyped too long for its box, is broken over lines in it`);
  await ctx.close();
}

/* LONG LABELS STAY IN THEIR BOX (30 Dec 2026, Tom: "fix long labels next"). Where no lines of a retyped label have room in its box it is made smaller, and is
   in it. That is one step of undo, and is kept in a save: with fewer words it is as large as it was, and Fit box makes it so and the box as large as it needs. One of two rows
   is made smaller too, but not to less than half, and one that stood over the edge of its box is as large as it was. The same for words typed in draw; on a frame with
   something in it they are moved in from the edge first. */
T.current = 'long labels stay in their box';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), sp = await ctx.newPage();
  sp.on('pageerror', e => failures.push(`[long labels stay in their box] ${e.message}`)); await sp.route(/fonts\.g/, r => r.abort());
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await sp.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await sp.waitForFunction(() => window.__box && window.__lab && window.__strip, null, { timeout: 60000 }); await sp.waitForTimeout(400);
    // each label or word by its colour, or by what it says: how large its letters are, where it is, and where the box is that it was drawn on, in the units of the file
    const seen = () => sp.evaluate(() => {
      const S = window.__lab.state.subpaths, pts = s => s._lazy || { x: s.leafX, y: s.leafY }, P = S.filter(s => s.fill && s.fill.color === '#ffffff' && !s.textMeta).map(s => s._lazy.box), W = P.length ? P.reduce((a, b) => a.map((v, i) => (i < 2 ? Math.min : Math.max)(v, b[i]))) : [0, 0, 1, 1], k = 620 / (W[2] - W[0]), out = {}, runs = {};
      const at = L => { const x = L.flatMap(s => [...pts(s).x]).map(x => (x - W[0]) * k), y = L.flatMap(s => [...pts(s).y]).map(y => (W[3] - y) * k); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
      S.forEach((s, i) => { const m = s.textMeta;
        if (s.typed) out[s.fill.color] = { em: s.typed.f[0].z * Math.hypot(s.typed.m[0], s.typed.m[1]) * k, at: at(S.slice(i, i + s.typed.of.length)), i, n: s.typed.of.length };
        else if (m && !runs[s.textRun]) { const L = S.filter(q => q.textRun === s.textRun), M = m.m || [1, 0, 0, 1]; runs[s.textRun] = 1; out[m.text] = { em: 512 * m.unitScale * Math.hypot(M[0], M[1]) * k, at: at(L), i, n: L.length }; }
        else if (s.fill && /^#e0e0f/.test(s.fill.color)) out[s.fill.color] = { at: at([s]) }; });
      return out;
    });
    const said = () => sp.evaluate(() => (window.__flashLog || []).slice(-1)[0]), undo = () => sp.evaluate(() => window.__lab.undo()), fit = async () => { await sp.click('.add-strip [data-mode="text"] [aria-label="Fit box"]', { timeout: 5000 }); await sp.waitForTimeout(80); };
    const retype = async (c, text, now = c) => { const { i, n } = (await seen())[c], p = await sp.evaluate(([i, n]) => { const B = window.__box, r = document.getElementById('cv').getBoundingClientRect(); B.select(Array.from({ length: n }, (_, k) => i + k)); const h = B.handles().box; B.select([]); return [r.left + (h.x0 + h.x1) / 2, r.top + (h.y0 + h.y1) / 2]; }, [i, n]);
      await sp.mouse.dblclick(...p); await sp.waitForSelector('#textAt textarea', { timeout: 5000 }); await sp.keyboard.type(text); await sp.keyboard.press('Enter'); await sp.waitForTimeout(80); return (await seen())[now]; };
    const within = (w, b, by = 0.5) => w[0] > b[0] - by && w[1] > b[1] - by && w[2] < b[2] + by && w[3] < b[3] + by, near = (a, b, by) => a.every((v, i) => Math.abs(v - b[i]) < by), f0 = v => v.map(Math.round);
    // what holds of a label or a word (`c`, in the box `b`), retyped long and as it was
    const long = Array(12).fill('HHHH').join(' ');
    const holds = async (how, c, b, first) => {
      const was = await seen(), key = how === 'a word' ? long : c, q = await retype(c, long, key), then = await seen(); if (!(q.em < 0.95 * first.em && q.em > 0.3 * first.em) || !within(q.at, then[b].at, 0) || !near(then[b].at, was[b].at, 0.01)) throw new Error(`${how} too long for its box is at ${f0(q.at)} in ${f0(then[b].at)}, letters of ${q.em} that were ${first.em}`);
      if (!/smaller to stay in its box/.test(await said())) throw new Error(`${how} too long for its box, the status line says: ${await said()}`);
      await undo(); if (JSON.stringify(await seen()) !== JSON.stringify(was)) throw new Error(`${how}: one undo does not put it back`);
      await retype(c, long, key); const back = await retype(key, 'HH', c); if (Math.abs(back.em / first.em - 1) > 0.001 || !near(back.at, first.at, 0.02 * first.em + 0.3)) throw new Error(`${how}, as it was again, is at ${f0(back.at)}, letters of ${back.em}, and not at ${f0(first.at)}, of ${first.em}`);
      await retype(c, long, key); const small = await seen(); await fit(); const now = await seen(); if (Math.abs(now[key].em / first.em - 1) > 0.001 || !within(now[key].at, now[b].at, 0) || !(now[b].at[3] - now[b].at[1] > 1.1 * (was[b].at[3] - was[b].at[1]))) throw new Error(`${how}, its box fitted, is at ${f0(now[key].at)} in ${f0(now[b].at)}, letters of ${now[key].em}`);
      await fit(); if (JSON.stringify(await seen()) !== JSON.stringify(now)) throw new Error(`${how}: a second press of Fit box changes it`); await undo(); if (JSON.stringify(await seen()) !== JSON.stringify(small)) throw new Error(`${how}: one undo does not take Fit box back`);
    };
    const file = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 400"><style>text { font: 16px sans-serif }</style><path d="M0 0H1V1H0ZM619 399H620V400H619Z" fill="#ffffff"/><rect x="10" y="10" width="130" height="80" fill="#e0e0ff"/><text x="75" y="55" text-anchor="middle" fill="#a00000">HH</text>
      <rect x="160" y="10" width="200" height="80" fill="#e0e0fe"/><text x="260" y="35" text-anchor="middle" fill="#603000">HH</text><text x="168" y="70" fill="#111111">HHH</text><rect x="420" y="10" width="50" height="40" fill="#e0e0fd"/><text x="445" y="35" text-anchor="middle" fill="#0000a0">HHHHHHHH</text></svg>`;
    await opened(sp, '#fLoad', 'a.svg', file); const was = await seen(); await holds('a label', '#a00000', '#e0e0ff', was['#a00000']);
    const row = await retype('#111111', 'H'.repeat(20)); if (!(row.em < 0.98 * was['#111111'].em) || !within(row.at, was['#e0e0fe'].at)) throw new Error(`a row too long for its box is at ${f0(row.at)}, letters of ${row.em}`);
    for (const [how, c, text] of [['a row far too long', '#111111', 'H'.repeat(80)], ['a label over the edge of its box', '#0000a0', 'H'.repeat(12)]]) { const q = await retype(c, text); if (Math.abs(q.em / was[c].em - 1) > 0.001 || !/reaches past its box/.test(await said())) throw new Error(`${how} has letters of ${q.em}, that were ${was[c].em}; the status line says: ${await said()}`); }
    // saved, and opened again
    const saves = []; for (const id of ['bSaveTvf', 'bExportSvg']) { const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(id => document.getElementById(id).click(), id)]); saves.push(await readFile(await dl.path(), 'utf8')); }
    for (const [load, name, text] of [['#fLoadTvf', 'b.tvf', saves[0]], ['#fLoad', 'b.svg', saves[1]]]) {
      await opened(sp, load, name, text); const q = (await seen())['#a00000'], back = await retype('#a00000', 'HH'); if (!(q.em < 0.95 * was['#a00000'].em) || Math.abs(back.em / was['#a00000'].em - 1) > 0.01 || !near(back.at, was['#a00000'].at, 0.8)) throw new Error(`in ${name} its letters are ${q.em}, and ${back.em} as it was again, at ${f0(back.at)}`);
    }
    // words typed here: in a box, in one next to it too long at once, and at the side of a frame with a box in it
    await sp.evaluate(() => { window.__lab.state.subpaths.length = 0; window.__strip.open('shape'); });
    for (const [a, b, c, d] of [[80, 200, 240, 280], [320, 200, 480, 280], [80, 340, 640, 620], [120, 440, 280, 520]]) { await sp.mouse.move(a, b); await sp.keyboard.down('Control'); await sp.mouse.down(); await sp.mouse.move(c, d, { steps: 4 }); await sp.mouse.up(); await sp.keyboard.up('Control'); await sp.waitForTimeout(40); }
    if (await sp.evaluate(() => { const S = window.__lab.state.subpaths; S.forEach((s, i) => s.fill = { color: '#e0e0f' + 'fedc'[i], opacity: 1 }); window.__strip.open('text'); return S.length; }) !== 4) throw new Error('the boxes were not drawn');
    const type = async (x, y, text) => { await sp.mouse.click(x, y); await sp.waitForSelector('#textAt textarea', { timeout: 5000 }); await sp.keyboard.type(text); await sp.keyboard.press('Enter'); await sp.waitForTimeout(80); return (await seen())[text]; };
    const one = await type(100, 240, 'HH'); await holds('a word', 'HH', '#e0e0ff', one); await retype(long, 'HHH');
    const other = await type(340, 240, long); if (!(other.em < 0.95 * one.em)) throw new Error('new words too long for their box are not smaller'); const fewer = await retype(long, 'HHHHH', 'HHHHH'); if (Math.abs(fewer.em / one.em - 1) > 0.001) throw new Error(`with fewer words they have letters of ${fewer.em}, and those beside them ${one.em}`);
    const side = await type(100, 370, 'HHHH'), more = 'H'.repeat(14), wide = await retype('HHHH', more, more); if (Math.abs(wide.em / side.em - 1) > 0.001 || !within((await seen())[more].at, (await seen())['#e0e0fd'].at)) throw new Error(`at the side of a frame they are at ${f0((await seen())[more].at)}, letters of ${wide.em} that were ${side.em}`);
  } catch (e) {
    failures.push(`[long labels stay in their box] ${e.message.split('\n')[0]} at ${await where(sp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a label or a word retyped too long for its box is made smaller and stays in it, and is as large as it was with fewer words or a larger box`);
  await ctx.close();
}

/* WORDS CLICKED TWICE (30 Dec 2026, Tom: "fix the double-click next"). A double-click, or two taps, on words opens them, and changes nothing in the drawing:
   a label with a background of its own, one with a line behind it, one in a small box, one of one large letter, and a word typed here on a box. The second
   press went to what is behind the words, or took hold of a corner that the first had brought up. Dragged from the second press, the words go. A corner that is pressed twice is
   still taken off. */
T.current = 'words clicked twice';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 }, hasTouch: true }), cp = await ctx.newPage();
  cp.on('pageerror', e => failures.push(`[words clicked twice] ${e.message}`)); await cp.route(/fonts\.g/, r => r.abort());
  try {
    await cp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await cp.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await cp.waitForFunction(() => window.__box && window.__lab && window.__strip, null, { timeout: 60000 }); await cp.waitForTimeout(400);
    await opened(cp, '#fLoad', 'a.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 400"><style>text { font: 16px sans-serif }</style><path d="M0 0H1V1H0ZM619 399H620V400H619Z" fill="#ffffff"/><path d="M20 60H220M260 60L320 80L380 60" fill="none" stroke="#333333"/>
      <foreignObject x="80" y="50" width="80" height="24"><div xmlns="http://www.w3.org/1999/xhtml" style="font:16px/20px sans-serif;text-align:center;color:#a00000"><span style="background:#ececff">HOH</span></div></foreignObject><text x="320" y="86" text-anchor="middle" fill="#0000a0">HHO</text>
      <rect x="440" y="40" width="44" height="22" fill="#e0e0ff"/><text x="462" y="57" text-anchor="middle" fill="#00a000">OH</text><text x="540" y="80" style="font-size:64px" fill="#a000a0">H</text><rect x="40" y="140" width="120" height="80" fill="#ffe0e0"/></svg>`);
    // every shape as it stands, and where the middle of some of them is in the window
    const all = () => cp.evaluate(() => window.__lab.state.subpaths.map(s => { const P = s._lazy || { x: s.leafX, y: s.leafY }; return [...P.x, ...P.y].map(v => v.toFixed(6)).join(); }).join('|') + '#' + window.__lab.history.index), rest = () => cp.waitForTimeout(700); // (longer than a double-click is)
    const middle = L => cp.evaluate(L => { const B = window.__box, r = document.getElementById('cv').getBoundingClientRect(); B.select(L); const h = B.handles().box; B.select([]); return [r.left + (h.x0 + h.x1) / 2, r.top + (h.y0 + h.y1) / 2, h.x1 - h.x0]; }, L);
    const label = c => cp.evaluate(c => { const S = window.__lab.state.subpaths, i = S.findIndex(s => s.typed && S.some((q, j) => j >= S.indexOf(s) && j < S.indexOf(s) + s.typed.of.length && q.fill && q.fill.color === c)); return Array.from({ length: S[i].typed.of.length }, (_, k) => i + k); }, c);
    const typing = () => cp.waitForSelector('#textAt textarea', { timeout: 3000 }).then(() => cp.inputValue('#textAt textarea'), () => null), shut = async () => { for (let i = 0; i < 3; i++) await cp.keyboard.press('Escape'); await cp.evaluate(() => { window.__strip.open(null); window.__box.select([]); }); await rest(); };
    const opens = async (how, [x, y], say) => {
      const was = await all(), check = async by => { const v = await typing(); if (v !== say) throw new Error(`${how}, ${by}: the typing box ${v == null ? 'does not open' : 'says ' + v}; the status line says: ${await cp.textContent('#status')}`); await shut(); if (await all() !== was) throw new Error(`${how}, ${by}: the drawing is not as it was`); };
      await cp.mouse.dblclick(x, y); await check('clicked twice'); await cp.touchscreen.tap(x, y); await cp.touchscreen.tap(x, y); await check('tapped twice');
    };
    for (const [how, c, say] of [['a label with a background', '#a00000', 'HOH'], ['a label over a line', '#0000a0', 'HHO'], ['a label in a small box', '#00a000', 'OH'], ['one large letter', '#a000a0', 'H']]) await opens(how, await middle(await label(c)), say);
    // the second press, dragged: the words go, and all else stays
    const L = await label('#0000a0'), [x, y] = await middle(L), was = (await all()).split('#')[0].split('|'); await cp.mouse.click(x, y); await cp.mouse.move(x, y); await cp.mouse.down({ clickCount: 2 }); await cp.mouse.move(x + 20, y + 60, { steps: 5 }); await cp.mouse.up({ clickCount: 2 }); await cp.waitForTimeout(80);
    const now = (await all()).split('#')[0].split('|'); if (now.length !== was.length || now.some((s, i) => (s !== was[i]) !== L.includes(i))) throw new Error(`clicked, and dragged from there at once, not the words alone have moved: ${now.map((s, i) => s !== was[i] ? i : '').filter(String)} and not ${L}`); if (await cp.evaluate(() => !!document.querySelector('#textAt textarea'))) throw new Error('dragged from the second press, the words are opened'); await cp.evaluate(() => window.__lab.undo()); await rest();
    // a corner of a box that is selected
    const box = await cp.evaluate(() => window.__lab.state.subpaths.findIndex(s => s.fill && s.fill.color === '#ffe0e0')), corners = () => cp.evaluate(i => window.__lab.state.subpaths[i]._lazy.x.length, box), n = await corners(), at = await cp.evaluate(i => { const B = window.__box, r = document.getElementById('cv').getBoundingClientRect(); B.select([i]); const h = B.handles().box; return [r.left + h.x1, r.top + h.y1]; }, box);
    await cp.mouse.dblclick(...at); await cp.waitForTimeout(80); if (await corners() !== n - 1) throw new Error(`a corner clicked twice: ${await corners()} corners are left of ${n}`); await cp.evaluate(() => window.__lab.undo()); await shut();
    // a word typed here, on a letter and between two, on a box
    const [bx, by] = await middle([box]); await cp.evaluate(() => window.__strip.open('text')); await cp.mouse.click(bx, by); if (await typing() !== '') throw new Error('the typing box is not empty'); await cp.keyboard.type('HOH'); await cp.keyboard.press('Enter'); await cp.waitForTimeout(80); await shut();
    const word = await cp.evaluate(() => window.__lab.state.subpaths.flatMap((s, i) => s.textMeta ? [i] : [])), [wx, wy, w] = await middle(word); for (const f of [-0.46, -0.175]) await opens(`a word on a box, ${f} of it from its middle`, [wx + f * w, wy], 'HOH');
  } catch (e) {
    failures.push(`[words clicked twice] ${e.message.split('\n')[0]} at ${await where(cp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a double-click on words opens them, whatever is behind them, and changes nothing`);
  await ctx.close();
}

/* LINES THAT STAY TOGETHER (30 Dec 2026, Tom: "yes, merge 277 and fix the drifting lines next"). Lines of words that are each a label of their own,
   close under each other on a box, are as far apart as they were when the box is resized, with the bullets beside them, and closer only where a smaller
   box has no room for them; a line drawn between them, or more than a line of room, parts them. The words are of H and O only: no font moves them. */
T.current = 'lines that stay together';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), lp = await ctx.newPage();
  lp.on('pageerror', e => failures.push(`[lines that stay together] ${e.message}`)); await lp.route(/fonts\.g/, r => r.abort());
  try {
    await lp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await lp.waitForFunction(() => window.__box && window.__lab && window.__strip, null, { timeout: 60000 }); await lp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await lp.waitForTimeout(400);
    const words = (x, y, c, say, more = '') => `<text x="${x}" y="${y}" fill="${c}" ${more}>${say}</text>`;
    await opened(lp, '#fLoad', 'a.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 16px sans-serif }</style><path d="M0 0H400V300H0Z" fill="#ffffff"/>
      <rect x="40" y="40" width="120" height="130" fill="#e0e0ff"/><circle cx="54" cy="67" r="5" fill="#c00000"/><rect x="49" y="82" width="10" height="10" fill="#00c000"/>${words(66, 72, '#100000', 'HOH')}${words(66, 92, '#200000', 'OHOH')}${words(66, 112, '#300000', 'OH')}${words(66, 160, '#400000', 'HO')}
      <rect x="220" y="40" width="120" height="130" fill="#e0ffe0"/><path d="M220 68H340" stroke="#123456"/>${words(280, 60, '#001000', 'HHO', 'text-anchor="middle"')}${words(228, 88, '#002000', 'HOHO')}${words(228, 108, '#003000', 'OHO')}</svg>`);
    // what each colour takes up, in the units of the file: [left, top, right, bottom]
    const seen = () => lp.evaluate(() => {
      const S = window.__lab.state.subpaths, G = {}, W = S.find(s => s.fill && s.fill.color === '#ffffff')._lazy.box, k = 400 / (W[2] - W[0]);
      for (const s of S) { const L = s._lazy, q = s.fill && s.fill.color || s.lineStyle && s.lineStyle.color || s.stroke, g = G[q] = G[q] || [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < L.x.length; i++) { const x = (L.x[i] - W[0]) * k, y = (W[3] - L.y[i]) * k; g[0] = Math.min(g[0], x); g[1] = Math.min(g[1], y); g[2] = Math.max(g[2], x); g[3] = Math.max(g[3], y); } }
      return G;
    });
    // the lower side of a box, dragged by so many of those units, and further
    const side = async (c, ...by) => {
      const [x, y, k] = await lp.evaluate(c => { const B = window.__box, S = window.__lab.state.subpaths, r = document.getElementById('cv').getBoundingClientRect(), of = c => { B.select([S.findIndex(s => s.fill && s.fill.color === c)]); return B.handles().box; }, w = of('#ffffff'), h = of(c); return [r.left + h.x0 + (h.x1 - h.x0) * 0.4, r.top + h.y1, (w.x1 - w.x0) / 400]; }, c);
      await lp.mouse.move(x, y); await lp.mouse.down(); for (const d of by) await lp.mouse.move(x, y + d * k, { steps: 6 }); await lp.mouse.up(); await lp.waitForTimeout(60);
      return seen();
    };
    const was = await seen(), undo = () => lp.evaluate(() => window.__lab.undo()), mid = r => (r[1] + r[3]) / 2, apart = (g, a, b) => mid(g[b]) - mid(g[a]), place = (g, y, box) => (y - g[box][1]) / (g[box][3] - g[box][1]), is = (what, v, w, eps = 0.05) => { if (!(Math.abs(v - w) < eps)) throw new Error(`${what} is ${v.toFixed(3)} and should be ${w.toFixed(3)}`); };
    const same = (how, a, b) => { for (const k in a) a[k].forEach((v, i) => is(`${how}: ${k}, ${i}`, b[k][i], v)); };
    // taller
    let g = await side('#e0e0ff', 60); if (!(g['#e0e0ff'][3] > was['#e0e0ff'][3] + 40)) throw new Error('the box has not been made taller');
    for (const [a, b] of [['#100000', '#200000'], ['#200000', '#300000'], ['#100000', '#c00000'], ['#200000', '#00c000']]) is(`taller, from ${a} to ${b}`, apart(g, a, b), apart(was, a, b));
    for (const c of ['#c00000', '#00c000']) is(`taller, the height of ${c}`, g[c][3] - g[c][1], 10, 0.1);
    is('taller, the place of the three lines', place(g, mid(g['#200000']), '#e0e0ff'), place(was, mid(was['#200000']), '#e0e0ff'), 0.02); is('taller, the place of the line by itself', place(g, mid(g['#400000']), '#e0e0ff'), place(was, mid(was['#400000']), '#e0e0ff'), 0.02);
    await undo(); same('undone', was, await seen());
    // on the other box a line parts the title from the rest
    g = await side('#e0ffe0', 60); is('under a title, the two lines', apart(g, '#002000', '#003000'), apart(was, '#002000', '#003000')); for (const c of ['#001000', '#123456']) is(`the place of ${c}`, place(g, mid(g[c]), '#e0ffe0'), place(was, mid(was[c]), '#e0ffe0'), 0.02);
    await undo();
    // smaller, to where there is no room for them: closer, all alike, less than the box is, and in it; there and back, as it was
    g = await side('#e0e0ff', -70); const f = (g['#e0e0ff'][3] - 40) / 130, d = [apart(g, '#100000', '#200000') / 20, apart(g, '#200000', '#300000') / 20];
    if (!(f < 0.6)) throw new Error('the box has not been made smaller'); is('smaller, the lines', d[0], d[1], 0.01); if (!(d[0] > f + 0.1 && d[0] < 0.95)) throw new Error(`on a box ${f.toFixed(2)} times as high the lines are ${d[0].toFixed(2)} times as far apart`); if (g['#100000'][1] < 39.5) throw new Error('the first line is out of the box');
    await undo(); same('there and back', was, await side('#e0e0ff', -70, 0));
  } catch (e) {
    failures.push(`[lines that stay together] ${e.message.split('\n')[0]} at ${await where(lp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} lines of words close under each other stay together on a box that is resized, with their bullets`);
  await ctx.close();
}

/* A SEQUENCE DIAGRAM'S LINES (30 Dec 2026, Tom: "yes, merge 278 and fix the sequence diagrams next"). The line down from a box, with messages ending
   on it, goes with the box and stays upright, and what is on it goes across by as much and no way else: a bar, a note, the same box at its foot, the
   ends of the messages, one from the line to itself. Not a frame round the messages, nor a plain line's far end at a box that says something else.
   The words are of H and O only: no font moves them. */
T.current = 'the lines of a sequence diagram';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), sp = await ctx.newPage();
  sp.on('pageerror', e => failures.push(`[the lines of a sequence diagram] ${e.message}`)); await sp.route(/fonts\.g/, r => r.abort());
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await sp.waitForFunction(() => window.__box && window.__lab && window.__strip, null, { timeout: 60000 }); await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await sp.waitForTimeout(400);
    const box = (c, x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`, says = (c, x, y, say) => `<text x="${x}" y="${y}" text-anchor="middle" fill="${c}">${say}</text>`, line = (c, d, more = '') => `<path d="${d}" fill="none" stroke="${c}" ${more}/>`, arrow = 'marker-end="url(#a)"';
    await opened(sp, '#fLoad', 'a.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 12px sans-serif }</style><defs><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs>
      <path d="M0 0H400V300H0Z" fill="#ffffff"/>${line('#0000a1', 'M80 60V250')}${line('#0000b1', 'M240 60V270')}${box('#e0e0ff', 40, 30, 80, 30)}${says('#0000a2', 80, 49, 'HOH')}${box('#d0d0ff', 40, 250, 80, 30)}${says('#0000a3', 80, 269, 'HOH')}${box('#e0ffe0', 200, 30, 80, 30)}${says('#0000b2', 240, 49, 'OHO')}
      ${box('#c0c0ff', 76, 90, 8, 80)}${line('#100000', 'M84 110H240', arrow)}${says('#200000', 160, 105, 'HHH')}${line('#300000', 'M240 150H84', arrow)}${says('#400000', 160, 145, 'OOO')}${line('#500000', 'M240 175H270V190H240', arrow)}${says('#600000', 288, 186, 'HO')}
      ${box('#ffff80', 48, 205, 64, 24)}${says('#0000a4', 80, 221, 'OOH')}<path d="M30 80H310V198H30Z" fill="none" stroke="#999999"/>
      ${box('#ffe0e0', 330, 30, 50, 30)}${says('#0000c1', 355, 49, 'HH')}${line('#0000c2', 'M355 60V220')}${box('#ffd0d0', 330, 220, 50, 30)}${says('#0000c3', 355, 239, 'OO')}</svg>`);
    // by colour, in the units of the file: [left, top, right, bottom], how many shapes, and a line's first place and its last
    const seen = () => sp.evaluate(() => {
      const S = window.__lab.state.subpaths, G = {}, W = S.find(s => s.fill && s.fill.color === '#ffffff')._lazy.box, k = 400 / (W[2] - W[0]);
      for (const s of S) { const L = s._lazy, q = s.fill && s.fill.color || s.lineStyle && s.lineStyle.color || s.stroke, g = G[q] = G[q] || { r: [1e9, 1e9, -1e9, -1e9], n: 0, ends: [] }, P = Array.from(L.x, (x, i) => [(x - W[0]) * k, (W[3] - L.y[i]) * k]); g.n++; g.ends = [...P[0], ...P.at(-1)]; for (const [x, y] of P) g.r = [Math.min(g.r[0], x), Math.min(g.r[1], y), Math.max(g.r[2], x), Math.max(g.r[3], y)]; }
      return G;
    });
    const where0 = c => sp.evaluate(c => { const B = window.__box, S = window.__lab.state.subpaths, r = document.getElementById('cv').getBoundingClientRect(), of = c => { B.select([S.findIndex(s => s.fill && s.fill.color === c)]); return B.handles().box; }, w = of('#ffffff'), h = of(c); return { x: r.left + h.x0, y: r.top + h.y0, w: h.x1 - h.x0, h: h.y1 - h.y0, k: (w.x1 - w.x0) / 400 }; }, c);
    const pull = async (c, u, v, ...by) => { const q = await where0(c), x = q.x + q.w * u, y = q.y + q.h * v; if (u < 1) await sp.evaluate(() => window.__box.select([])); await sp.mouse.move(x, y); await sp.mouse.down(); for (const [dx, dy] of by) await sp.mouse.move(x + dx * q.k, y + dy * q.k, { steps: 6 }); await sp.mouse.up(); await sp.waitForTimeout(60); return seen(); };
    const undo = () => sp.evaluate(() => window.__lab.undo()), was = await seen(), f1 = v => v.map(v => +v.toFixed(1)).join(' '), near = (a, b, eps = 0.05) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < eps);
    const is = (how, k, v, w, eps) => { if (!near(v, w, eps)) throw new Error(`${how}: ${k} is at ${f1(v)}, and should be at ${f1(w)}`); };
    // what went across by dx, what became of the lines (their two ends), and of the words on them, by how much across; all else is as it was
    const check = (how, now, dx, over, lines = {}, words = {}, free = []) => { for (const k in was) if (!free.includes(k)) { const d = over.includes(k) ? dx : words[k] || 0; if (lines[k]) is(how, k, now[k].ends, lines[k]); else is(how, k, now[k].r, was[k].r.map((v, i) => v + (i % 2 ? 0 : d)), words[k] ? 0.6 : 0.05); } };
    const onA = ['#d0d0ff', '#0000a3', '#c0c0ff', '#ffff80', '#0000a4'], ofA = (dx, dy) => ({ '#0000a1': [80 + dx, 60 + dy, 80 + dx, 250], '#100000': [84 + dx, 110, 240, 110], '#300000': [240, 150, 84 + dx, 150] });
    // aslant: the box goes both ways, and all that is on its line across only
    let now = await pull('#e0e0ff', 0.08, 0.8, [24, 10]), dx = now['#e0e0ff'].r[0] - 40, dy = now['#e0e0ff'].r[1] - 30; if (!(dx > 15 && dy > 6)) throw new Error('the first box has not moved');
    is('dragged', 'its words', now['#0000a2'].r, was['#0000a2'].r.map((v, i) => v + (i % 2 ? dy : dx))); check('dragged', now, dx, onA, ofA(dx, dy), { '#200000': dx / 2, '#400000': dx / 2 }, ['#e0e0ff', '#0000a2']);
    await undo(); check('undone', await seen(), 0, []); check('there and back', await pull('#e0e0ff', 0.08, 0.8, [60, 30], [-20, 8], [0, 0]), 0, []);
    // the other, whose line ends at nothing: with the message from it to itself, whole
    now = await pull('#e0ffe0', 0.08, 0.8, [16, 0]); dx = now['#e0ffe0'].r[0] - 200; if (!(dx > 10)) throw new Error('the second box has not moved'); check('the second box', now, dx, ['#e0ffe0', '#0000b1', '#0000b2', '#500000', '#600000'], { '#100000': [84, 110, 240 + dx, 110], '#300000': [240 + dx, 150, 84, 150] }, { '#200000': dx / 2, '#400000': dx / 2 }); await undo();
    // a plain line between two boxes that say different things: one end, as it was before
    now = await pull('#ffe0e0', 0.08, 0.8, [12, 5]); dx = now['#ffe0e0'].r[0] - 330; dy = now['#ffe0e0'].r[1] - 30; if (!(dx > 6)) throw new Error('the third box has not moved'); check('a plain line', now, 0, [], { '#0000c2': [355 + dx, 60 + dy, 355, 220] }, {}, ['#ffe0e0', '#0000c1']); await undo();
    // made wider by its side: the line stays at its middle, and the bar and the note are as wide as they were
    now = await pull('#e0e0ff', 1, 0.5, [30, 0]); dx = (now['#e0e0ff'].r[2] - 120) / 2; if (!(dx > 8)) throw new Error('the box has not been made wider'); check('made wider', now, dx, [...onA, '#0000a2'], ofA(dx, 0), { '#200000': dx / 2, '#400000': dx / 2 }, ['#e0e0ff']); await undo();
    // copied, and deleted: with its line and what is on it, and the messages stay
    const count = (how, now, by, inks) => { for (const k in was) if ((now[k] ? now[k].n : 0) !== was[k].n * (inks.includes(k) ? 1 + by : 1)) throw new Error(`${how}: there are ${now[k] ? now[k].n : 0} of ${k}, where there were ${was[k].n}`); }, its = ['#e0e0ff', '#0000a1', '#0000a2', ...onA];
    const key = async (k, want) => { await sp.keyboard.press(k); await sp.waitForFunction(w => (window.__flashLog || []).slice(-1)[0].includes(w), want, { timeout: 5000 }); await sp.waitForTimeout(150); };
    await where0('#e0e0ff'); await key('Control+c', 'copied 1 shape and what is on it'); await key('Control+v', 'pasted'); count('copied', await seen(), 1, its); await undo();
    await where0('#e0e0ff'); await key('Delete', 'what was on it'); count('deleted', await seen(), -1, its); await undo(); check('put back', await seen(), 0, []);
  } catch (e) {
    failures.push(`[the lines of a sequence diagram] ${e.message.split('\n')[0]} at ${await where(sp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the line down from a box of a sequence diagram goes with it, upright, with what is on it, and the messages stay level`);
  await ctx.close();
}

/* ARROWHEADS DRAWN AS SHAPES (30 Dec 2026, Tom: "yes, merge 279 and fix the arrows next"). An arrow whose head is a triangle of its own, or a line
   bent into a V, stops short of its box: with the box go the head and the end of its line, the head turned with the line and its tip as far from the
   box as it was. A socket on the box's side goes too, and is not turned. An arrow that only passes by stays, and so does one that ends on another line
   nearer than the box is. The words are of H and O only: no font moves them. */
T.current = 'arrowheads drawn as shapes';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), hp = await ctx.newPage();
  hp.on('pageerror', e => failures.push(`[arrowheads drawn as shapes] ${e.message}`)); await hp.route(/fonts\.g/, r => r.abort());
  try {
    await hp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await hp.waitForFunction(() => window.__box && window.__lab && window.__strip, null, { timeout: 60000 }); await hp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await hp.waitForTimeout(400);
    const line = (c, d) => `<path d="${d}" fill="none" stroke="${c}"/>`, head = (c, d) => `<path d="${d}Z" fill="${c}"/>`;
    await opened(hp, '#fLoad', 'a.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><path d="M0 0H400V300H0Z" fill="#ffffff"/>
      <rect x="160" y="120" width="80" height="40" fill="#e0e0ff"/><text x="200" y="144" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#0000a0">HOH</text>
      ${line('#100000', 'M60 140H140')}${head('#110000', 'M140 134L152 140L140 146')}${line('#200000', 'M200 260V170')}${line('#220000', 'M194 176L200 170L206 176')}
      ${line('#400000', 'M330 220L244 150')}${head('#440000', 'M236 146H244V154H236')}
      ${line('#300000', 'M251 60V130')}${head('#330000', 'M245 130H257L251 142')}${line('#555555', 'M165 112H235')}${line('#500000', 'M180 112V50')}${head('#550000', 'M174 50H186L180 38')}</svg>`);
    // by colour, in the units of the file: the places of each shape
    const seen = () => hp.evaluate(() => { const S = window.__lab.state.subpaths, W = S.find(s => s.fill && s.fill.color === '#ffffff')._lazy.box, k = 400 / (W[2] - W[0]);
      return Object.fromEntries(S.filter(s => s._lazy && !s.typed).map(s => [s.fill && s.fill.color || s.lineStyle && s.lineStyle.color || s.stroke, Array.from(s._lazy.x, (x, i) => [(x - W[0]) * k, (W[3] - s._lazy.y[i]) * k])])); });
    const at = c => hp.evaluate(c => { const B = window.__box, S = window.__lab.state.subpaths, r = document.getElementById('cv').getBoundingClientRect(), of = c => { B.select([S.findIndex(s => s.fill && s.fill.color === c)]); return B.handles().box; }, w = of('#ffffff'), h = of(c); return { x: r.left + h.x0, y: r.top + h.y0, w: h.x1 - h.x0, h: h.y1 - h.y0, k: (w.x1 - w.x0) / 400 }; }, c);
    const pull = async (u, v, ...by) => { const q = await at('#e0e0ff'), x = q.x + q.w * u, y = q.y + q.h * v; if (u < 1) await hp.evaluate(() => window.__box.select([])); await hp.mouse.move(x, y); await hp.mouse.down(); for (const [dx, dy] of by) await hp.mouse.move(x + dx * q.k, y + dy * q.k, { steps: 6 }); await hp.mouse.up(); await hp.waitForTimeout(60); return seen(); };
    const was = await seen(), f1 = P => P.map(p => p.map(v => +v.toFixed(1)).join(' ')).join(', '), undo = () => hp.evaluate(() => window.__lab.undo());
    // each shape has a place where one should be, and every other is where it was
    const check = (how, now, to = {}) => { for (const k in was) { const want = to[k] || was[k]; if (!now[k] || !want.every(([x, y]) => now[k].some(([u, v]) => Math.hypot(u - x, v - y) < 0.1))) throw new Error(`${how}: ${k} is at ${now[k] ? f1(now[k]) : 'nothing'}, and should be at ${f1(want)}`); } };
    // an arrow from one place to another, its head so long and so wide to a side: the line stops `far` short of the tip
    const arrow = ([a, b], [x, y], long, half, far) => { const l = Math.hypot(x - a, y - b), u = (x - a) / l, v = (y - b) / l, on = (s, t) => [x - u * s - v * t, y - v * s + u * t]; return [[[a, b], on(far, 0)], [[x, y], on(long, half), on(long, -half)]]; };
    const moved = (dx, dy, wide = 0) => { const [l1, h1] = arrow([60, 140], [152 + (wide ? 0 : dx), 140 + dy], 12, 6, 12), [l2, h2] = arrow([200, 260], [200 + dx, 170 + dy], 6, 6, 0), s = dx + wide / 2;
      return { '#100000': l1, '#110000': h1, '#200000': l2, '#220000': h2, '#400000': [[330, 220], [244 + s, 150 + dy]], '#440000': was['#440000'].map(([x, y]) => [x + s, y + dy]), '#0000a0': was['#0000a0'].map(([x, y]) => [x + dx, y + dy]), '#e0e0ff': was['#e0e0ff'].map(([x, y]) => [x + (wide && x > 200 ? wide : wide ? 0 : dx), y + dy]) }; };
    let now = await pull(0.08, 0.8, [24, 30]), dx = now['#e0e0ff'][0][0] - was['#e0e0ff'][0][0], dy = now['#e0e0ff'][0][1] - was['#e0e0ff'][0][1]; if (!(dx > 15 && dy > 20)) throw new Error('the box has not moved');
    check('dragged', now, moved(dx, dy)); await undo(); check('undone', await seen());
    check('there and back', await pull(0.08, 0.8, [-50, 60], [40, -20], [0, 0]));
    // made wider by its side: what is at its left stays, what is under its middle goes half as far
    now = await pull(1, 0.5, [30, 0]); const wide = Math.max(...now['#e0e0ff'].map(p => p[0])) - 240; if (!(wide > 15)) throw new Error('the box has not been made wider'); check('made wider', now, moved(wide / 2, 0, wide)); await undo();
    // deleted: the arrows stay
    await at('#e0e0ff'); await hp.keyboard.press('Delete'); await hp.waitForFunction(() => !window.__lab.state.subpaths.some(s => s.fill && s.fill.color === '#e0e0ff'), null, { timeout: 5000 }); now = await seen();
    for (const k in was) if (!['#e0e0ff', '#0000a0'].includes(k) && !now[k]) throw new Error(`${k} was deleted with the box`);
  } catch (e) {
    failures.push(`[arrowheads drawn as shapes] ${e.message.split('\n')[0]} at ${await where(hp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} an arrowhead that is a shape of its own goes with the box it points at, turned with its line, its tip as far off as it was`);
  await ctx.close();
}

/* A FILE WITH A SLIP IN IT (31 Dec 2026, Tom: "yes", asked whether to make draw open the files it could not). Each of these is one drawing with something
   in it that XML does not allow, or shut in a piece of web page: it is opened as the same drawing without it is, and only where there was a slip is it
   said that something may be missing. What is no drawing, or is shut half way by a tag of a web page, is not opened. */
T.current = 'a file with a slip in it';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), ap = await ctx.newPage();
  ap.on('pageerror', e => failures.push(`[a file with a slip in it] ${e.message}`)); await ap.route(/fonts\.g/, r => r.abort());
  try {
    await ap.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await ap.waitForFunction(() => window.__box && window.__lab && window.__strip, null, { timeout: 60000 }); await ap.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await ap.waitForTimeout(400);
    const ns = 'xmlns="http://www.w3.org/2000/svg"', html = 'xmlns="http://www.w3.org/1999/xhtml"', word = (t, y = 30) => `<text x="20" y="${y}" font-family="sans-serif" font-size="14" fill="#111111">${t}</text>`,
      file = (inside, at = `${ns} viewBox="0 0 200 100"`) => `<svg ${at}><path d="M0 0H200V100H0Z" fill="#ffffff"/>${inside}<rect class="k" x="150" y="60" width="30" height="20" fill="#e0e0ff"/></svg>`,
      label = t => `<foreignObject x="20" y="40" width="80" height="50"><div ${html} style="font:14px sans-serif;color:#111111">${t}</div></foreignObject>`, plain = file(word('HOH')),
      page = inside => `<svg ${ns} width="200" height="100"><foreignObject width="100%" height="100%"><div ${html}><style>.k{fill:#ffe0e0}</style>${inside}</div></foreignObject></svg>`;
    const read = async (name, text) => { // what is there when it is open, and what is said; null when it was not opened
      await ap.evaluate(() => { window.__old = window.__lab.state.subpaths; document.getElementById('status').textContent = ''; });
      await ap.setInputFiles('#fLoad', { name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(text) });
      await ap.waitForFunction(() => window.__lab.state.subpaths !== window.__old || /not |no /.test(document.getElementById('status').textContent), null, { timeout: 20000 }).catch(() => { throw new Error(`${name}: nothing was opened and nothing was said`); });
      return ap.evaluate(() => { const S = window.__lab.state.subpaths; return S === window.__old ? null : { said: document.getElementById('status').textContent, is: S.map((s, i) => { const b = window.__lab.boxOfIndices([i]); return [s.fill && s.fill.color, ...[b.minx, b.miny, b.maxx, b.maxy].map(v => v.toFixed(3))].join(' '); }).join('; ') }; });
    };
    for (const [name, text, right, says] of [
      ['a tag that is not closed', file(label('H<br>O')), file(label('H<br/>O')), true], ['a bare &', file(word('H & O')), file(word('H &amp; O')), true], ['a space by its name', file(word('H&nbsp;O')), file(word('H&#160;O')), true],
      ['no xmlns', file(word('HOH'), 'viewBox="0 0 200 100"'), plain, false], ['a prefix not explained', file(`<g inkscape:label="one">${word('HOH')}</g><sodipodi:view id="n"/>`), plain, true],
      ['the same thing said twice', file(word('HOH').replace('y=', 'x="20" y=')), plain, true], ['a comment with -- in it', file(`<!-- a -- b -->${word('HOH')}`), plain, true], ['its end cut off', plain.replace('</svg>', '<path d="M0 0L'), plain, true],
      ['a drawing in a web page', page(plain), plain.replace('#e0e0ff', '#ffe0e0'), false]]) {
      const a = await read(name, text), b = await read(`${name}, put right`, right);
      if (!b) throw new Error(`${name}: the file without it was not opened`);
      if (!a) throw new Error(`${name}: not opened`);
      if (a.is !== b.is) throw new Error(`${name}: ${a.is.split(';').length} shapes and not the ${b.is.split(';').length} of the file without it, or not where they are`);
      if (/not quite valid/.test(a.said) !== says) throw new Error(`${name}: said "${a.said}"`);
    }
    for (const [name, text] of [['a web page', '<html><body>HOH</body></html>'], ['shut half way', file(word('H<br>O'))]])
      if (await read(name, text)) throw new Error(`${name}: opened, and is not all there`);
  } catch (e) {
    failures.push(`[a file with a slip in it] ${e.message.split('\n')[0]} at ${await where(ap, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a file with a slip in it opens as the one without it, and a drawing in a piece of web page is taken out of it`);
  await ctx.close();
}

/* WHOSE WORDS THEY ARE (31 Dec 2026, Tom: "yes", asked whether to make labels stay with their own arrow). Two arrows that cross, with words beside each
   of them: they go with their own when a box at its end is moved, and stay where they are when it is the other's. One is beside the slanted arrow by its
   end, and its middle is nearer to the level one. A short mark on that arrow, as an arrowhead half way along it is, does not have words. */
T.current = 'whose words they are';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), ap = await ctx.newPage();
  ap.on('pageerror', e => failures.push(`[whose words they are] ${e.message}`)); await ap.route(/fonts\.g/, r => r.abort());
  try {
    await ap.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await ap.waitForFunction(() => window.__box && window.__lab && window.__strip, null, { timeout: 60000 }); await ap.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await ap.waitForTimeout(400);
    const word = (x, y, c, t) => `<text x="${x}" y="${y}" font-family="sans-serif" font-size="12" fill="${c}">${t}</text>`, box = (x, y, c) => `<rect x="${x}" y="${y}" width="70" height="40" fill="${c}"/>${word(x + 21, y + 24, '#111111', 'HOH')}`;
    await opened(ap, '#fLoad', 'a.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs><path d="M0 0H400V300H0Z" fill="#ffffff"/>
      ${box(20, 160, '#e0e0ff')}${box(310, 160, '#e0ffe0')}${box(225, 30, '#ffe0e0')}${box(130, 250, '#ffffe0')}<path d="M90 180H310" stroke="#000000" marker-end="url(#a)"/><path d="M260 70L165 250" stroke="#000000" marker-end="url(#a)"/>
      <path d="M216.6 157L214.4 162" stroke="#000000"/>${word(163, 173, '#a00000', 'HOH')}${word(216, 164, '#00a000', 'HOOOOH')}</svg>`);
    // where the words of a colour are, and a box, in the units of the file
    const at = c => ap.evaluate(c => { const L = window.__lab, S = L.state.subpaths, of = c => L.boxOfIndices(S.map((s, i) => i).filter(i => S[i] && S[i].fill && S[i].fill.color === c)), w = of('#ffffff'), b = of(c), k = 400 / (w.maxx - w.minx); return [(b.minx - w.minx) * k, (w.maxy - b.maxy) * k]; }, c);
    for (const [c, theirs, other] of [['#ffe0e0', '#00a000', '#a00000'], ['#e0e0ff', '#a00000', '#00a000'], ['#ffffe0', '#00a000', '#a00000'], ['#e0ffe0', '#a00000', '#00a000']]) {
      const was = [await at(c), await at(theirs), await at(other)], q = await ap.evaluate(c => { const B = window.__box, r = document.getElementById('cv').getBoundingClientRect(); B.select([window.__lab.state.subpaths.findIndex(s => s.fill && s.fill.color === c)]); const h = B.handles().box; B.select([]); return { x: r.left + h.x0 + (h.x1 - h.x0) * 0.1, y: r.top + h.y0 + (h.y1 - h.y0) * 0.15, k: (h.x1 - h.x0) / 70 }; }, c);
      await ap.mouse.move(q.x, q.y); await ap.mouse.down(); await ap.mouse.move(q.x + 20 * q.k, q.y - 16 * q.k, { steps: 6 }); await ap.mouse.up(); await ap.waitForTimeout(60);
      const [d, a, b] = [await at(c), await at(theirs), await at(other)].map((p, i) => Math.hypot(p[0] - was[i][0], p[1] - was[i][1])), said = `with the box ${c} moved by ${d.toFixed(1)}`;
      if (!(d > 15)) throw new Error(`the box ${c} has not moved`);
      if (!(a > 4 && a < d - 4)) throw new Error(`${said}, the words on its arrow have gone by ${a.toFixed(1)}`);
      if (!(b < 0.1)) throw new Error(`${said}, the words on the other arrow have gone by ${b.toFixed(1)}`);
      await ap.evaluate(() => window.__lab.undo());
    }
  } catch (e) {
    failures.push(`[whose words they are] ${e.message.split('\n')[0]} at ${await where(ap, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} words beside an arrow go with it when a box at its end is moved, and stay when it is another's`);
  await ctx.close();
}

/* THE SHINE ON A BOX (1 Jan 2027, Tom: "yes", asked whether to fix the glossy boxes). As draw.io writes them: over a box a fade of white from side to side,
   a little past its edges, under the words. A drag from the shine takes the box, its words, the shine and the arrow's end, of a box with no words too; a tap
   on it is for the box, and a second one for the shine; a box made larger has its shine as wide, and new words stand in the middle of the box. A band of
   white that does not fade, as the stripes of a chart are, is a shape as any other. */
T.current = 'the shine on a box';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), ap = await ctx.newPage();
  ap.on('pageerror', e => failures.push(`[the shine on a box] ${e.message}`)); await ap.route(/fonts\.g/, r => r.abort());
  try {
    await ap.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await ap.waitForFunction(() => window.__box && window.__lab && window.__strip, null, { timeout: 60000 }); await ap.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await ap.waitForTimeout(400);
    const box = (x, y, c, over, t) => `<rect x="${x}" y="${y}" width="100" height="50" fill="${c}" stroke="#333333"/><path d="M${x - 1} ${y - 1}V${y + 20}Q${x + 50} ${y + 35} ${x + 101} ${y + 20}V${y - 1}Z" fill="${over}"/>${t ? `<text x="${x + 50}" y="${y + 30}" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#a00000">${t}</text>` : ''}`;
    await opened(ap, '#fLoad', 'a.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs>
      <path d="M0 0H400V300H0Z" fill="#ffffee"/>${box(40, 40, '#7ea6e0', 'url(#g)', 'HOH')}${box(260, 40, '#97d077', 'url(#g)')}${box(40, 200, '#ffb366', 'rgba(255,255,255,.2)')}<path d="M140 65H260" stroke="#0000a0" marker-end="url(#a)"/></svg>`);
    // where things are, in the units of the file: the boxes by their colours, what lies on each is the next shape; the words; the arrow
    const see = () => ap.evaluate(() => { const L = window.__lab, S = L.state.subpaths, of = I => L.boxOfIndices(I), n = c => S.findIndex(s => s && s.fill && s.fill.color === c), w = of([0]), k = 400 / (w.maxx - w.minx), r = b => [(b.minx - w.minx) * k, (w.maxy - b.maxy) * k, (b.maxx - w.minx) * k, (w.maxy - b.miny) * k], c = ['#7ea6e0', '#97d077', '#ffb366'].map(n);
      return { at: c.map(i => r(of([i]))), over: c.map(i => r(of([i + 1]))), words: r(of(S.map((s, i) => i).filter(i => S[i].fill && S[i].fill.color === '#a00000'))), line: r(of([S.findIndex(s => s.stroke === '#0000a0')])), c, sel: window.__box.selected() || [] }; }),
      px = (x, y) => ap.evaluate(([x, y]) => { const L = window.__lab, w = L.boxOfIndices([0]), c = document.getElementById('cv').getBoundingClientRect(), v = L.state.view, k = Math.min(c.width, c.height) * 0.4 * v.zoom; return { x: c.left + c.width / 2 + (w.minx + x * (w.maxx - w.minx) / 400 - v.panX) * k, y: c.top + c.height / 2 - (w.maxy - y * (w.maxx - w.minx) / 400 - v.panY) * k }; }, [x, y]),
      drag = async (a, b) => { const p = await px(...a), q = await px(...b); await ap.mouse.move(p.x, p.y); await ap.mouse.down(); await ap.mouse.move((p.x + q.x) / 2, (p.y + q.y) / 2, { steps: 4 }); await ap.mouse.move(q.x, q.y, { steps: 4 }); await ap.mouse.up(); await ap.waitForTimeout(80); },
      by = (a, b) => [b[0] - a[0], b[1] - a[1]], same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5, was = await see(), back = () => ap.evaluate(() => { window.__lab.undo(); window.__box.select([]); });
    await drag([52, 46], [72, 126]); let now = await see(), d = by(was.at[0], now.at[0]);
    if (!(d[1] > 60)) throw new Error(`dragged by its shine, the box has gone by ${d.map(v => v.toFixed(1))}`);
    if (!same(d, by(was.over[0], now.over[0])) || !same(d, by(was.words, now.words))) throw new Error(`the box has gone by ${d.map(v => v.toFixed(1))}, its shine by ${by(was.over[0], now.over[0]).map(v => v.toFixed(1))}, its words by ${by(was.words, now.words).map(v => v.toFixed(1))}`);
    if (!(now.line[3] - now.line[1] > 50)) throw new Error('the arrow has stayed');
    await back(); await drag([272, 46], [262, 126]); now = await see(); d = by(was.at[1], now.at[1]);
    if (!(d[1] > 60) || !same(d, by(was.over[1], now.over[1]))) throw new Error(`with no words on it the box has gone by ${d.map(v => v.toFixed(1))}, its shine by ${by(was.over[1], now.over[1]).map(v => v.toFixed(1))}`);
    await back(); await drag([52, 206], [72, 166]); now = await see();
    if (!same([0, 0], by(was.at[2], now.at[2])) || !(by(was.over[2], now.over[2])[1] < -25)) throw new Error('a band that does not fade is taken for a shine');
    await back(); await ap.waitForTimeout(1500);
    const p = await px(64, 58), taps = []; for (let i = 0; i < 2; i++) { await ap.mouse.click(p.x, p.y); await ap.waitForTimeout(100); taps.push((await see()).sel.join()); }
    if (taps.join(' ') !== `${was.c[0]} ${was.c[0] + 1}`) throw new Error(`two taps on the shine of ${was.c[0]} selected ${taps.join(', then ')}`);
    await ap.evaluate(i => window.__box.select([i]), was.c[0]); await ap.waitForTimeout(100); await drag([140, 90], [200, 120]); now = await see();
    if (!(now.at[0][2] - now.at[0][0] > 130) || Math.abs(now.at[0][2] + 1 - now.over[0][2]) > 1.5 || Math.abs(now.at[0][0] - 1 - now.over[0][0]) > 1.5) throw new Error(`made larger, the box is from ${now.at[0][0].toFixed(1)} to ${now.at[0][2].toFixed(1)} and its shine from ${now.over[0][0].toFixed(1)} to ${now.over[0][2].toFixed(1)}`);
    await back(); await ap.click('#bText'); await ap.waitForTimeout(150); const q = await px(300, 48); await ap.mouse.click(q.x, q.y); await ap.waitForSelector('#textAt textarea', { timeout: 3000 });
    await ap.keyboard.type('HOH'); await ap.keyboard.press('Control+Enter'); await ap.waitForTimeout(300);
    const mid = await ap.evaluate(() => { const L = window.__lab, S = L.state.subpaths, w = L.boxOfIndices([0]), b = L.boxOfIndices(S.map((s, i) => i).filter(i => S[i].textMeta)), k = 400 / (w.maxx - w.minx); return [((b.minx + b.maxx) / 2 - w.minx) * k, (w.maxy - (b.miny + b.maxy) / 2) * k]; });
    if (!(Math.abs(mid[0] - 310) < 2 && Math.abs(mid[1] - 65) < 3)) throw new Error(`new words stand at ${mid.map(v => v.toFixed(1))}, and the middle of the box is at 310, 65`);
  } catch (e) {
    failures.push(`[the shine on a box] ${e.message.split('\n')[0]} at ${await where(ap, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a box goes with the shine that is drawn on it, and a press on the shine is for the box`);
  await ctx.close();
}

/* SMALL LETTERS ARE LETTERS (30 Dec 2026, Tom: "yes, work on the small letters next"). Zoomed out four times, words have a sixteenth of their ink:
   a label of an opened file, down to its full stops, and a word typed here, whose letters have holes. As dots, filled squares of a least size,
   they had four tenths too much. */
T.current = 'small letters';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), lp = await ctx.newPage();
  lp.on('pageerror', e => failures.push(`[small letters] ${e.message}`)); await lp.route(/fonts\.g/, r => r.abort());
  try {
    await lp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await lp.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await lp.waitForFunction(() => window.__box && window.__lab, null, { timeout: 60000 }); await lp.waitForTimeout(400);
    // the ink of the words, those shapes that `which` says, in pixels at a zoom: how far each pixel about them is from the paper's colour, of the way to the ink's
    const ink = (zoom, which) => lp.evaluate(([zoom, which]) => {
      const L = window.__lab, S = L.state.subpaths, v = L.state.view, cv = document.getElementById('cv'), b = [1e9, 1e9, -1e9, -1e9];
      for (const s of S) if (s[which] != null) { const [X, Y] = s._lazy ? [[s._lazy.box[0], s._lazy.box[2]], [s._lazy.box[1], s._lazy.box[3]]] : [s.leafX, s.leafY]; for (const x of X) { b[0] = Math.min(b[0], x); b[2] = Math.max(b[2], x); } for (const y of Y) { b[1] = Math.min(b[1], y); b[3] = Math.max(b[3], y); } }
      v.panX = (b[0] + b[2]) / 2; v.panY = (b[1] + b[3]) / 2; v.zoom = zoom; L.applyShapeSelection(new Set()); L.drawAll.now();
      const k = Math.min(cv.clientWidth, cv.clientHeight) * 0.4 * zoom, w = Math.ceil((b[2] - b[0]) * k) + 8, h = Math.ceil((b[3] - b[1]) * k) + 8, q = cv.width / cv.clientWidth;
      const D = cv.getContext('2d').getImageData(Math.round((cv.clientWidth - w) / 2 * q), Math.round((cv.clientHeight - h) / 2 * q), Math.round(w * q), Math.round(h * q)).data; let sum = 0;
      for (let i = 0; i < D.length; i += 4) sum += Math.abs(D[i] - D[0]) / 255; return { sum, tall: (b[3] - b[1]) * k };
    }, [zoom, which]);
    const seen = async (what, which, from) => { const a = await ink(from, which), b = await ink(from / 4, which), share = b.sum * 16 / a.sum;
      if (!(a.sum > 300)) throw new Error(`${what}: no words to be seen, ${a.sum.toFixed(1)} pixels of ink`); if (Math.abs(share - 1) > 0.15) throw new Error(`${what}, ${b.tall.toFixed(1)} pixels tall, have ${share.toFixed(2)} times the ink that letters have`); };
    await opened(lp, '#fLoad', 'a.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#ffffff"/><text x="200" y="150" font-size="16" text-anchor="middle" font-family="sans-serif">i.e. a, b; c: d. e, f. g: h; i.</text></svg>');
    const n = await lp.evaluate(() => { const S = window.__lab.state.subpaths; let k = 0; for (const [i, s] of S.entries()) if (s.typed) k = s.typed.of.length; S.slice(-k).forEach(s => s.word = 1); return k; }); if (n < 20) throw new Error(`the label has ${n} letters`);
    const z = await lp.evaluate(() => window.__lab.state.view.zoom); await seen('the letters of an opened file', 'word', z);
    // typed here, on the black paper, away from the lines through its middle
    await lp.evaluate(() => { const L = window.__lab; L.state.subpaths.length = 0; Object.assign(L.state.view, { panX: 0, panY: 0, zoom: 1 }); L.drawAll(); });
    await lp.click('#bText'); await lp.mouse.click(300, 260); await lp.waitForSelector('#textAt textarea, #textAt input', { timeout: 5000 }); await lp.keyboard.type('Bebop: 0689 agate'); await lp.keyboard.press('Enter'); await lp.waitForFunction(() => window.__lab.state.subpaths.length > 15, null, { timeout: 5000 });
    await lp.keyboard.press('Escape'); await seen('the letters of a word typed here', 'textRun', 1);
  } catch (e) {
    failures.push(`[small letters] ${e.message.split('\n')[0]} at ${await where(lp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} small letters are drawn as letters, and not as blocks`);
  await ctx.close();
}

/* WHAT A PRESS ON A DIAGRAM IS MEANT FOR (30 Dec 2026, Tom: "yes, try the ten diagrams next"). In a file somebody else made: a frame with no fill, drawn
   over its boxes, is behind them, and one about as large as what is in it is not; a line across a small box is taken on it and not from beside it; a box is the box and not its shadow, which goes with it;
   an arrow that stops a little short of a box, or goes on underneath it, is on it, the second time too, when it has come to lie at a slant; a box that is
   clicked, and dragged from there at once, is what goes, and not what is under it; and one dragged over its own edge goes from the start. */
T.current = 'a press on a diagram';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), dp = await ctx.newPage();
  dp.on('pageerror', e => failures.push(`[a press on a diagram] ${e.message}`)); await dp.route(/fonts\.g/, r => r.abort());
  const file = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 14px sans-serif; text-anchor: middle }</style><defs><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs><path d="M0 0H400V300H0Z" fill="#ffffff"/>
    <rect x="40" y="60" width="70" height="36" fill="#e0e0ff"/><text x="80" y="82" fill="#a00000">Hi</text><path d="M20 20H220V130H20Z" fill="none" stroke="#404040"/><rect x="60" y="230" width="60" height="50" fill="#ffffe0"/><rect x="56" y="226" width="68" height="58" fill="none" stroke="#ff8800"/>
    <rect x="260" y="40" width="100" height="48" fill="#e0ffe0"/><text x="310" y="59" fill="#00a000">Go</text><path d="M260 64H360" stroke="#123456"/>
    <rect x="43" y="163" width="80" height="40" fill="#888888" opacity="0.4"/><rect x="40" y="160" width="80" height="40" fill="#ffe0e0"/><text x="85" y="185" fill="#a0a000">On</text>
    <path d="M129 180H251" stroke="#0000a0" marker-end="url(#a)"/><path d="M290 175V285" stroke="#00a0a0" marker-end="url(#a)"/><path d="M320 175V285" stroke="#777777"/><rect x="260" y="160" width="80" height="40" fill="#e0ffff"/><text x="300" y="185" fill="#306000">In</text></svg>`;
  try {
    await dp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await dp.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await dp.waitForFunction(() => window.__box && window.__lab, null, { timeout: 60000 }); await dp.waitForTimeout(400);
    // in the units of the file: where each colour's shapes are, and a line's ends
    const seen = () => dp.evaluate(() => { const S = window.__lab.state.subpaths, W = S[0]._lazy.box, k = 400 / (W[2] - W[0]), G = {};
      for (const s of S) { const L = s._lazy, c = s.fill && s.fill.color || s.stroke; if (G[c]) continue; const X = Array.from(L.x, x => (x - W[0]) * k), Y = Array.from(L.y, y => (W[3] - y) * k); G[c] = L.open ? [X[0], Y[0], X.at(-1), Y.at(-1)] : [Math.min(...X), Math.min(...Y)]; } return G; });
    let R; const fresh = async () => { await opened(dp, '#fLoad', 'a.svg', file); R = await dp.evaluate(() => { const S = window.__lab.state.subpaths, r = document.getElementById('cv').getBoundingClientRect(); window.__box.select([0]); const h = window.__box.handles().box; window.__box.select([]); return [r.left + h.x0, r.top + h.y0, (h.x1 - h.x0) / 400]; }); };
    const at = (x, y, dy = 0) => [R[0] + x * R[2], R[1] + y * R[2] + dy], held = () => dp.evaluate(() => window.__box.selected().map(i => window.__lab.state.subpaths[i]).map(s => s.fill && s.fill.color || s.stroke).filter((c, i, L) => L.indexOf(c) === i).join());
    const drag = async (from, to, steps = 10) => { await dp.mouse.move(...from); await dp.mouse.down(); await dp.mouse.move(...to, { steps }); await dp.mouse.up(); await dp.waitForTimeout(60); }, f1 = v => v.map(v => +v.toFixed(1)).join(' ');
    const went = (how, was, now, by, ...L) => { for (const c of L) { const d = now[c].map((v, i) => v - was[c][i]).slice(0, 2); if (!(Math.hypot(d[0] - by[0], d[1] - by[1]) < 0.5)) throw new Error(`${how}: ${c} went by ${f1(d)}, not ${f1(by)}`); } }, by = (was, now, c) => now[c].slice(0, 2).map((v, i) => v - was[c][i]);
    await fresh();
    for (const [how, x, y, dy, want] of [['a box in a frame', 48, 78, 0, '#e0e0ff'], ['the frame, beside the box', 150, 100, 0, '#404040'], ['an outline over a box about as large', 90, 255, 0, '#ff8800'], ['a line across a box', 275, 64, 0, '#123456'], ['the box, just under that line', 285, 64, 6, '#e0ffe0'], ['a line on the paper, from beside it', 326, 240, 0, '#777777']]) {
      await dp.mouse.click(...at(x, y, dy)); await dp.waitForTimeout(40); const got = await held(); if (got !== want) throw new Error(`${how} was pressed, and ${got || 'nothing'} is selected`); await dp.keyboard.press('Escape');
    }
    // the box with a shadow, and the arrow that stops short of it
    await fresh(); let was = await seen(); await drag(at(52, 185), at(78, 230)); let now = await seen(), d = by(was, now, '#ffe0e0'); if (!(d[1] > 30)) throw new Error(`a box with a shadow, dragged, went by ${f1(d)}`);
    went('a box with a shadow dragged', was, now, d, '#888888', '#a0a000', '#0000a0'); went('the same', was, now, [0, 0], '#ffffff', '#e0ffff'); if (Math.hypot(now['#0000a0'][2] - 251, now['#0000a0'][3] - 180) > 0.5) throw new Error(`the arrow's other end is at ${f1(now['#0000a0'].slice(2))}`);
    was = now; await dp.keyboard.press('Escape'); await dp.waitForTimeout(1500); await drag(at(52 + d[0], 185 + d[1]), at(52 + d[0] + 20, 185 + d[1] + 25)); now = await seen(); d = by(was, now, '#ffe0e0'); if (!(d[1] > 15)) throw new Error(`dragged again it went by ${f1(d)}`); went('dragged again, the arrow at a slant', was, now, d, '#0000a0');
    // what goes on underneath: an arrow, and no plain line
    await fresh(); was = await seen(); await drag(at(272, 185), at(292, 150)); now = await seen(); d = by(was, now, '#e0ffff'); if (!(d[1] < -25)) throw new Error(`a box with lines under it went by ${f1(d)}`); went('a box with lines under it dragged', was, now, d, '#00a0a0', '#306000'); went('the same', was, now, [0, 0], '#777777');
    // clicked, and dragged from there at once; and clicked twice
    await fresh(); was = await seen(); await dp.mouse.click(...at(272, 180)); await dp.waitForTimeout(150); await drag(at(272, 180), at(292, 145)); now = await seen(); d = by(was, now, '#e0ffff'); if (!(d[1] < -25)) throw new Error(`a box clicked, and dragged from there, went by ${f1(d)}, with ${await held() || 'nothing'} selected`); went('a box clicked, and dragged from there', was, now, [0, 0], '#ffffff', '#ffe0e0');
    await fresh(); for (let i = 0; i < 2; i++) { await dp.mouse.click(...at(60, 178)); await dp.waitForTimeout(100); } if (await held() !== '#888888') throw new Error(`a second click in the same place has ${await held() || 'nothing'} selected, not what is under the box`);
    // over its own edge
    await fresh(); was = await seen(); const p = at(50, 96, -10); await drag(p, [p[0], p[1] + 14], 14); d = by(was, await seen(), '#e0e0ff'); if (!(d[1] * R[2] > 7)) throw new Error(`a box dragged down by 14 pixels, from near its foot, went by ${(d[1] * R[2]).toFixed(1)}`);
  } catch (e) {
    failures.push(`[a press on a diagram] ${e.message.split('\n')[0]} at ${await where(dp, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a press on a diagram takes what it is meant for, and what belongs to that goes with it`);
  await ctx.close();
}

/* NAMES THAT ARE DRAGGED (30 Dec 2026, Tom: "Fix the dragged names"). In a file somebody else made: a name that stands free on a frame with other things on it,
   an arrow's here, goes by itself, pressed on a letter or between two; so does one on the paper. The frame's own title takes the frame, and the words of a box the box, an
   icon by them or not. Clicked, such a name is selected, and clicked again the frame behind it; clicked twice it is open to be retyped. */
T.current = 'names that are dragged';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), np = await ctx.newPage();
  np.on('pageerror', e => failures.push(`[names that are dragged] ${e.message}`)); await np.route(/fonts\.g/, r => r.abort());
  const file = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><style>text { font: 14px sans-serif; text-anchor: middle }</style><path d="M0 0H400V300H0Z" fill="#ffffff"/>
    <rect x="20" y="40" width="360" height="150" fill="#e0e0ff"/><text x="50" y="59" fill="#a00000">H H</text>
    <rect x="50" y="100" width="70" height="40" fill="#e0ffe0"/><text x="85" y="125" fill="#00a000">H H</text><rect x="290" y="100" width="70" height="40" fill="#ffe0e0"/><text x="325" y="125" fill="#a000a0">O O</text>
    <path d="M120 120H290" stroke="#0000a0"/><text x="205" y="105" fill="#0000ff">H H</text><text x="280" y="250" fill="#a0a000">H H</text>
    <rect x="40" y="215" width="110" height="60" fill="#ffffd0"/><rect x="52" y="238" width="14" height="14" fill="#ff8800"/><text x="105" y="250" fill="#00a0a0">H H</text></svg>`;
  try {
    await np.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await np.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await np.waitForFunction(() => window.__box && window.__lab, null, { timeout: 60000 }); await np.waitForTimeout(400);
    const seen = () => np.evaluate(() => { const S = window.__lab.state.subpaths, W = S[0]._lazy.box, k = 400 / (W[2] - W[0]), G = {}; for (const s of S) { const c = s.fill && s.fill.color || s.stroke; if (!G[c]) G[c] = [s._lazy.box[0] * k, -s._lazy.box[3] * k]; } return G; });
    let R; const fresh = async () => { await opened(np, '#fLoad', 'a.svg', file); R = await np.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(); window.__box.select([0]); const h = window.__box.handles().box; window.__box.select([]); return [r.left + h.x0, r.top + h.y0, (h.x1 - h.x0) / 400]; }); };
    const at = (x, y) => [R[0] + x * R[2], R[1] + y * R[2]], held = () => np.evaluate(() => window.__box.selected().map(i => window.__lab.state.subpaths[i]).map(s => s.fill && s.fill.color || s.stroke).filter((c, i, L) => L.indexOf(c) === i).join());
    const frame = ['#e0e0ff', '#a00000', '#e0ffe0', '#00a000', '#ffe0e0', '#a000a0', '#0000a0', '#0000ff'], box = ['#ffffd0', '#ff8800', '#00a0a0'];
    // (the letters of a name are 10 units wide, and 4 are between them)
    for (const [how, x, y, want, first] of [['the name of an arrow, between its letters', 205, 100, ['#0000ff']], ['the same, on a letter', 200.5, 100, ['#0000ff']], ['a name on the paper', 280, 245, ['#a0a000']],
      ['the title of a frame', 50, 54, frame], ['the words of a box in the frame, its arrow with it', 85, 120, ['#e0ffe0', '#00a000', '#0000a0', '#0000ff']], ['the name of a box with an icon', 105, 245, box], ['the name of an arrow, with the frame selected', 205, 100, frame, [200, 170]]]) {
      await fresh(); const was = await seen(); if (first) { await np.mouse.click(...at(...first)); await np.waitForTimeout(1500); }
      const a = at(x, y); await np.mouse.move(...a); await np.mouse.down(); await np.mouse.move(a[0] + 22, a[1] + 14, { steps: 8 }); await np.mouse.up(); await np.waitForTimeout(60);
      const now = await seen(), went = Object.keys(was).filter(c => Math.hypot(now[c][0] - was[c][0], now[c][1] - was[c][1]) > 1).sort().join(); if (went !== [...want].sort().join()) throw new Error(`${how} was dragged, and ${went || 'nothing'} went, not ${want}`);
    }
    await fresh(); for (const want of ['#0000ff', '#e0e0ff']) { await np.mouse.click(...at(205, 100)); await np.waitForTimeout(700); if (await held() !== want) throw new Error(`the name of an arrow was clicked, and ${await held() || 'nothing'} is selected, not ${want}`); }
    await fresh(); await np.mouse.dblclick(...at(205, 100)); await np.waitForSelector('#textAt textarea', { timeout: 5000 });
  } catch (e) {
    failures.push(`[names that are dragged] ${e.message.split('\n')[0]} at ${await where(np, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a name on a frame is dragged by itself, and a title or the words of a box take the box`);
  await ctx.close();
}

/* PICTURES IN AN OPENED FILE (30 Dec 2026, Tom: "fix the missing pictures next"). Two icons kept whole inside a file, each with an "a" and a class "s" of its own, one of
   them where everything is orange unless told otherwise, and used once more; a picture that is pixels; and one kept on another site. The icons and the pixels are shapes, where
   the file has them and in their own colours (of a fade, its middle one), those of a picture a group; the last is not asked for, and is said to be left out. An icon rides with its box, and goes
   by itself when it is pressed; and all is as it was in a saved SVG and a .tvf. */
T.current = 'pictures in an opened file';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 }, acceptDownloads: true }), np = await ctx.newPage(), asked = [];
  np.on('pageerror', e => failures.push(`[pictures in an opened file] ${e.message}`)); await np.route(/fonts\.g|example\.invalid/, r => { asked.push(r.request().url()); r.abort(); });
  const icon = (a, b, more) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>${a.slice(1)}</title><style>.s{fill:url(#a)}</style><defs><linearGradient id="a"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect class="s" width="10" height="10"/><path d="M2 2h6v6z"${more}/></svg>`;
  try {
    await np.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await np.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await np.waitForFunction(() => window.__box && window.__lab, null, { timeout: 60000 }); await np.evaluate(() => { window.__lab.state.view.autofit = false; });
    const png = await np.evaluate(() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 40; g.fillStyle = '#1478c8'; g.fillRect(0, 0, 40, 40); g.fillStyle = '#ffd700'; g.fillRect(10, 10, 20, 20); return c.toDataURL(); });
    const file = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 400 300"><style>.s{fill:#00ffff}</style><path d="M0 0H400V300H0Z" fill="#ffffff"/>
      <rect x="20" y="40" width="160" height="60" fill="#ffffd0"/><text x="110" y="75" font-size="14" fill="#00a0a0">H H</text><image x="30" y="50" width="40" height="40" href="data:image/svg+xml,${encodeURIComponent(icon('#ff0000', '#880000', ' fill="#00aa00"'))}"/>
      <g fill="#ff8800" stroke="#ff8800"><image id="i" x="220" y="40" width="40" height="40" xlink:href="data:image/svg+xml;base64,${Buffer.from(icon('#0000ff', '#000088', '')).toString('base64')}"/></g><use xlink:href="#i" x="0" y="120"/>
      <image x="300" y="40" width="80" height="80" href="${png}"/><image x="20" y="200" width="50" height="50" href="https://example.invalid/a.png"/></svg>`;
    const seen = () => np.evaluate(() => { const S = window.__lab.state.subpaths, W = S[0]._lazy.box, k = 400 / (W[2] - W[0]); return S.map(s => ({ c: s.fill && s.fill.color, line: !!s.stroke && s.lineWidth > 0, gid: s.gid, name: s.gname, at: [s._lazy.box[0] - W[0], W[3] - s._lazy.box[3], s._lazy.box[2] - s._lazy.box[0]].map(v => Math.round(k * v)).join() })); });
    const tell = L => L.filter(s => s.c !== '#00a0a0').map(s => `${s.c}${s.line ? ' lined' : ''} ${s.at}`).join(' | '), groups = L => { const g = [...new Set(L.map(s => s.gid).filter(v => v != null))]; return L.filter(s => s.c !== '#00a0a0').map(s => s.gid == null ? '.' : g.indexOf(s.gid)).join(''); };
    const want = '#ffffff 0,0,400 | #ffffd0 20,40,160 | #c40000 30,50,40 | #00aa00 38,58,24 | #0000c4 220,40,40 | #000000 228,48,24 | #0000c4 220,160,40 | #000000 228,168,24 | #1478c8 300,40,80 | #ffd700 320,60,40';
    const right = async (what, was) => { const L = await seen(), got = tell(L); if (got !== want) throw new Error(`${what}: ${got}, not ${want}`); if (was && groups(L) !== was) throw new Error(`${what}: in groups ${groups(L)}, and they were ${was}`); return L; };
    await np.evaluate(() => { window.__told = []; const s = document.getElementById('status'); new MutationObserver(() => window.__told.push(s.textContent)).observe(s, { childList: true, subtree: true, characterData: true }); });
    const open = async (text, id = '#fLoad') => { await opened(np, id, id === '#fLoad' ? 'a.svg' : 'a.tvf', text); };
    await open(file); const L = await right('as opened'), was = groups(L);
    if (!/^\.\.(\d)\1(\d)\2(\d)\3(\d)\4$/.test(was) || new Set(was).size !== 5) throw new Error(`each picture should be a group, and they are ${was}`);
    if (!L.some(s => s.name === 'ff0000')) throw new Error(`the icon is not called what it says: ${L.map(s => s.name)}`);
    if (!await np.evaluate(() => window.__told.some(t => /pictures left out: 1\)/.test(t)))) throw new Error('it is not said that a picture was left out');
    if (asked.some(u => /example/.test(u))) throw new Error('a picture on another site was asked for');
    const spot = (x, y) => np.evaluate(([x, y]) => { const r = document.getElementById('cv').getBoundingClientRect(), v = window.__lab.state.view, k = Math.min(r.width, r.height) * 0.4 * v.zoom, W = window.__lab.state.subpaths[0]._lazy.box, u = (W[2] - W[0]) / 400; return [r.left + r.width / 2 + (W[0] + x * u - v.panX) * k, r.top + r.height / 2 - (W[3] - y * u - v.panY) * k]; }, [x, y]);
    for (const [what, x, y, goes] of [['the box', 170, 90, '0111000000'], ['the icon on it', 34, 86, '0011000000'], ['the pixels', 310, 110, '0000000011']]) {
      await open(file); const a = await seen(), [px, py] = await spot(x, y); await np.mouse.move(px, py); await np.mouse.down(); await np.mouse.move(px + 20, py + 12, { steps: 8 }); await np.mouse.up(); await np.waitForTimeout(80);
      const b = await seen(), went = a.map((s, i) => s.c === '#00a0a0' ? '' : +(s.at !== b[i].at)).join(''); if (went !== goes) throw new Error(`${what} was dragged, and what went is ${went}, not ${goes}`);
    }
    await open(file); for (const [id, back] of [['bExportSvg', '#fLoad'], ['bSaveTvf', '#fLoadTvf']]) { const [dl] = await Promise.all([np.waitForEvent('download', { timeout: 30000 }), np.evaluate(id => document.getElementById(id).click(), id)]); await open(await readFile(await dl.path(), 'utf8'), back); await right(`saved by ${id} and opened`, was); }
    // thin marks on nothing, which the tracer could not do
    const n = await np.evaluate(() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 20; for (let i = 0; i < 18; i++) for (const y of [2, 3, 14, 15]) { g.fillStyle = (i + y) % 2 ? '#000' : '#fff'; g.fillRect(1 + i, y, 1, 1); } return pictureSvg(g.getImageData(0, 0, 20, 20).data, 20, 20).shapes; });
    if (!n) throw new Error('a picture of thin marks on nothing is not traced');
  } catch (e) {
    failures.push(`[pictures in an opened file] ${e.message.split('\n')[0]} at ${await where(np, e)}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} pictures inside a file are shapes where they stood, each a group, and one that is somewhere else is said to be left out`);
  await ctx.close();
}

/* OPENING A FILE SAVES IT (25 Dec 2026, Tom: "fix the autosave next"). Until then only the next click or touch did, so a reload
   before one brought back the drawing from before. Nothing here clicks on the page. The shape a new page starts with is not
   saved, nor is the one "new scene" brings; a file opened is, a second in its place, a .tvf, and one opened a moment before the reload. */
T.current = 'opening a file saves it';
{
  const ap = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  ap.on('pageerror', e => failures.push(`[opening a file saves it] ${e.message}`));
  await ap.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    const up = async () => { await ap.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await ap.waitForFunction(() => window.__box, null, { timeout: 60000 }); };
    const kept = () => ap.evaluate(() => { const s = JSON.parse(localStorage.getItem('tangent.scene.v1') || 'null'); return s && s.subpaths.map(q => q.fill && q.fill.c).join(); });
    const saves = async (what, want) => { await ap.waitForTimeout(1500); const got = await kept(); if (got !== want) throw new Error(`${what}: ${got} is saved, not ${want}`); };
    const svg = c => ({ name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10H50V50H10Z" fill="${c}"/></svg>`) });
    const shown = () => ap.evaluate(() => window.__box.tvfScene().items.map(i => i.fill && i.fill.color).join());
    await ap.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await up();
    await saves('a new page', null);
    await ap.setInputFiles('#fLoad', svg('#cc0000'));
    await saves('a file', '#cc0000');
    const [dl] = await Promise.all([ap.waitForEvent('download', { timeout: 30000 }), ap.evaluate(() => document.getElementById('bSaveTvf').click())]), tvf = await readFile(await dl.path());
    await ap.setInputFiles('#fLoad', svg('#00cc00'));
    await saves('a second in its place', '#00cc00');
    await ap.setInputFiles('#fLoadTvf', { name: 'a.tvf', mimeType: 'text/plain', buffer: tvf });
    await saves('a .tvf', '#cc0000');
    await ap.setInputFiles('#fLoad', svg('#0000cc'));
    await ap.waitForFunction(() => window.__box.tvfScene().items[0].fill.color === '#0000cc', null, { timeout: 10000 });
    await ap.reload({ waitUntil: 'load' });
    await up();
    if (await shown() !== '#0000cc') throw new Error('one opened a moment before the reload came back as ' + await shown());
    await ap.evaluate(() => document.getElementById('bNewScene').click());
    await ap.waitForSelector('#confirmScrim.open', { timeout: 5000 });
    await ap.evaluate(() => document.getElementById('confirmYes').click());
    await saves('a new scene', null);
  } catch (e){
    failures.push(`[opening a file saves it] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} opening a file saves it`);
  await ap.close();
}

/* A DRAWING TOO LARGE FOR localStorage IS SAVED TOO (26 Dec 2026, Tom: "fix the autosave next"). Two hundred and forty shapes made one
   morph by their leaves are more than it takes: the morph was not saved, and nothing after it was. Now a reload brings the
   morph back as it was, its keys, its pose and the view; so does one a moment after a change, or after going live; a link waits for it, and
   asks. Undone, the drawing is small and is kept where it was before. With no database the page says so, keeps the last drawing that
   fitted, and saves the next one that does. With one slow to open (27 Dec 2026) it asks before it leaves, and at load waits as long as it is told to.
   Leaving before the drawing is written it asks too (29 Dec 2026): the browser drops such a write with the page, and one in five was lost on a busy machine. */
T.current = 'a large drawing is saved';
{
  const before = failures.length, file = (n, c) => ({ name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 480">${Array.from({ length: n }, (_, i) => {
    const x = 30 + 40 * (i % 24), y = 30 + 40 * Math.floor(i / 24), m = i === 5 ? 180 : 6 + 2 * (i % 5);
    return i % 4 === 3 ? `<path d="M${x - 15} ${y}l12 -10l18 ${8 + i % 5}" fill="none" stroke="${c}" stroke-width="2"/>` : `<path d="M${Array.from({ length: m }, (_, j) => `${(x + (j % 2 ? 8 : 17) * Math.cos(2 * Math.PI * j / m)).toFixed(2)} ${(y + (j % 2 ? 8 : 17) * Math.sin(2 * Math.PI * j / m)).toFixed(2)}`).join('L')}Z" fill="${c}"/>`; }).join('')}</svg>`) });
  const open = async none => { // a page of its own; none: with no database
    const cx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), p = await cx.newPage();
    p.on('pageerror', e => failures.push(`[a large drawing is saved] ${e.message}`));
    await p.route(/fonts\.g/, r => r.abort());
    if (none) await p.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { value: { open() { throw new Error('none'); } } }); });
    await p.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await up(p);
    return p;
  };
  const up = async p => { await p.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await p.waitForFunction(() => window.__box && !document.body.classList.contains('scene-waits'), null, { timeout: 60000 }); };
  const kept = p => p.evaluate(async () => { // what is in localStorage, and in the database
    const s = JSON.parse(localStorage.getItem('tangent.scene.v1') || 'null'), at = JSON.parse(localStorage.getItem('tangent.scene.large') || 'null');
    const big = at && await new Promise(done => { const q = indexedDB.open('tangent', 1); q.onsuccess = () => { const g = q.result.transaction('scene').objectStore('scene').getAll(); g.onsuccess = () => { q.result.close(); const [head, ...pieces] = g.result; done(head && { now: head.now, scene: pieces.join('') }); }; }; });
    return { small: s && [s.subpaths.length, s.morphs.length].join(), large: at ? big && big.now === at[0] ? [JSON.parse(big.scene).subpaths.length, JSON.parse(big.scene).morphs[0].keys.length].join() : 'none' : null };
  });
  const until = async (p, what, want) => { let got; for (let i = 0; i < 40; i++) { got = JSON.stringify(await kept(p)); if (got === JSON.stringify(want)) return; await p.waitForTimeout(250); } throw new Error(`${what}: ${got} is kept, not ${JSON.stringify(want)}`); };
  const live = async p => { await p.evaluate(() => { window.__box.select(Array.from({ length: window.__box.count() }, (_, i) => i)); document.getElementById('bMorphLive').click(); }); await p.waitForFunction(() => window.__box.morph(), null, { timeout: 30000 }); };
  const look = p => p.evaluate(() => { const M = window.__box.morph(); return M ? { K: M.K, t: +M.t.toFixed(6), at: window.__box.morphPoses(0.3021)[0].x.filter((_, i) => i % 64 === 0).map(v => +v.toFixed(4)), view: Object.values(window.__box.viewBox()).map(v => +(+v).toFixed(3)) } : window.__box.count(); });
  let p;
  try {
    p = await open();
    await p.setInputFiles('#fLoad', file(240, '#cc0000'));
    await until(p, 'the drawing', { small: '240,0', large: null });
    const asks = [], touch = () => p.mouse.click(500, 740); // (a browser asks only on a page somebody has touched; the answer takes a person half a second)
    p.on('dialog', async d => { asks.push(d.type()); await new Promise(done => setTimeout(done, 500)); await d.accept(); });
    await touch();
    await live(p);
    await p.reload({ waitUntil: 'load' }); await up(p);
    if (asks.join() !== 'beforeunload') throw new Error('leaving a moment after a large drawing went live was not asked about');
    if ((await look(p)).K !== 240) throw new Error('made live a moment before a reload, the drawing came back without its morph');
    await touch();
    const last = await p.evaluate(() => { window.__box.seek(0.25); window.dispatchEvent(new MouseEvent('mouseup')); return localStorage.getItem('tangent.scene.large'); });
    await p.waitForFunction(at => localStorage.getItem('tangent.scene.large') !== at, last, { timeout: 15000 });
    await until(p, 'the morph', { small: '240,0', large: '1,240' });
    let was = await look(p);
    await p.reload({ waitUntil: 'load' }); await up(p);
    if (asks.length > 1) throw new Error('it asks with the large drawing saved');
    let now = await look(p);
    if (JSON.stringify(now) !== JSON.stringify(was)) throw new Error(`the morph came back as ${JSON.stringify(now).slice(0, 160)}, not ${JSON.stringify(was).slice(0, 160)}`);
    // the last thing done a moment before the page goes
    await touch();
    await p.evaluate(() => { window.__box.seek(0.75); window.dispatchEvent(new MouseEvent('mouseup')); });
    await p.reload({ waitUntil: 'load' }); await up(p);
    now = await look(p);
    if (now.t !== 0.75) throw new Error(`a change a moment before a reload: the clock is at ${now.t}`);
    // a link: the drawing is there first, and it asks
    const zlib = await import('node:zlib'), code = zlib.deflateRawSync(Buffer.from(JSON.stringify({ v: 1, name: 'one', play: false, loop: 2, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10H50V50H10Z" fill="#00cc00"/></svg>' }))).toString('base64url');
    await p.goto('about:blank'); await p.goto(new URL('draw.html', base).href + '#scene=z' + code, { waitUntil: 'load' }); await up(p);
    await p.waitForSelector('#confirmScrim.open', { timeout: 10000 });
    if ((await look(p)).K !== 240) throw new Error('a link opened over a large drawing before it was there');
    await p.evaluate(() => document.getElementById('confirmNo').click());
    // small again: where it was before, and the database is empty
    await p.setInputFiles('#fLoad', file(3, '#0000cc'));
    await until(p, 'a small drawing after it', { small: '3,0', large: null });
    if (await p.evaluate(() => new Promise(done => { const q = indexedDB.open('tangent', 1); q.onsuccess = () => { const g = q.result.transaction('scene').objectStore('scene').count(); g.onsuccess = () => done(g.result); }; }))) throw new Error('the large one is still in the database');
    await p.reload({ waitUntil: 'load' }); await up(p);
    if (await look(p) !== 3) throw new Error('the small drawing came back as ' + JSON.stringify(await look(p)).slice(0, 100));
    await p.context().close();
    // no database
    p = await open(true);
    await p.setInputFiles('#fLoad', file(240, '#cc0000'));
    await until(p, 'the drawing, with no database', { small: '240,0', large: null });
    await live(p);
    await p.waitForFunction(() => /too large/.test(document.getElementById('status').textContent), null, { timeout: 15000 });
    await until(p, 'the morph, with no database', { small: '240,0', large: null });
    await p.setInputFiles('#fLoad', file(3, '#0000cc'));
    await until(p, 'the next drawing that fits', { small: '3,0', large: null });
    await p.context().close();
    // a database slow to open (27 Dec 2026, Tom: "Fix the autosave next"): shut here until __open() is called, and the page's 8 s are 0.4
    p = await open();
    await p.addInitScript(() => {
      const was = IDBFactory.prototype.open, on = ['onsuccess', 'onerror', 'onupgradeneeded', 'onblocked'], wait = setTimeout, shut = new Promise(done => { window.__open = done; });
      window.__asked = 0;
      IDBFactory.prototype.open = function (...q) { const to = {}; window.__asked++; shut.then(() => { const t = was.apply(this, q); for (const k of on) t[k] = e => { to.result = t.result; if (to[k]) to[k](e); }; }); return to; };
      window.setTimeout = (f, ms, ...a) => wait(f, ms === 8000 ? 400 : ms, ...a);
    });
    const asked = [], stay = d => { asked.push(d.type()); return asked.length > 1 ? d.accept() : d.dismiss(); };
    p.on('dialog', stay);
    await p.reload({ waitUntil: 'load' }); await up(p);
    if (await p.evaluate(() => window.__asked) !== 1) throw new Error('the database is not asked for as the page starts');
    await p.setInputFiles('#fLoad', file(240, '#cc0000'));
    await until(p, 'the drawing, before the database is open', { small: '240,0', large: null });
    await p.mouse.click(500, 740); // (a browser asks only on a page somebody has touched)
    await live(p);
    await p.evaluate(() => { setTimeout(() => location.reload(), 0); }); // it asks, and stays
    for (let i = 0; i < 40 && !asked.length; i++) await p.waitForTimeout(100);
    if (asked.join() !== 'beforeunload') throw new Error('leaving before the database is open, with a drawing only it has room for, was not asked about');
    await p.evaluate(() => window.__open());
    await until(p, 'the morph, once the database is open', { small: '240,0', large: '1,240' });
    await p.reload({ waitUntil: 'load' });
    if (asked.length > 1) throw new Error('it asks with the drawing saved');
    // at load: it asks, waits when told to, and the drawing comes when the database does
    const open8 = () => p.waitForSelector('#confirmScrim.open', { timeout: 10000 });
    await open8(); await p.keyboard.press('Enter');
    if (!await p.evaluate(() => document.body.classList.contains('scene-waits'))) throw new Error('told to wait, it went on');
    await open8(); await p.evaluate(() => window.__open()); await up(p);
    if ((await look(p)).K !== 240 || await p.evaluate(() => document.getElementById('confirmScrim').classList.contains('open'))) throw new Error('the drawing came late, and the page is not it');
    // told to go on without it: the page is the one before, a late answer changes nothing, and the next large one is kept
    await p.reload({ waitUntil: 'load' }); await open8(); await p.evaluate(() => document.getElementById('confirmYes').click()); await up(p);
    if (await look(p) !== 240) throw new Error('told to go on without it, the page has ' + JSON.stringify(await look(p)).slice(0, 80));
    await p.setInputFiles('#fLoad', file(241, '#0000cc')); await p.waitForFunction(() => localStorage.getItem('tangent.scene.large') === null, null, { timeout: 15000 }); await live(p); await p.evaluate(() => { window.dispatchEvent(new MouseEvent('mouseup')); });
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('tangent.scene.large') || '[0,1]')[1] === null, null, { timeout: 15000 });
    await p.evaluate(() => window.__open());
    await until(p, 'a large one after it', { small: '241,0', large: '1,241' });
  } catch (e) {
    failures.push(`[a large drawing is saved] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a drawing too large for localStorage is saved too, and the next one after it`);
  if (p) await p.context().close();
}

/* THE EDITOR'S OWN OUTLINE (25 Dec 2026, Tom: "yes, fix the gold outline next"). The gold line round a filled shape that nobody
   gave a line is there to work by, and it went out in every export. It stays on the page and in nothing else: not in the svg,
   the picture or the .tvfs. On the dark ground a black shape has nothing else to be seen by, so it keeps it in a picture with
   that ground in it and in a link, unless it lies on a shape that is seen. An unfilled shape's line, and one that was set, are the
   drawing's. An opened file's filled shapes have none on the page either; a reload keeps all of this. */
T.current = 'the editor\'s own outline';
{
  const gp = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  gp.on('pageerror', e => failures.push(`[the editor's own outline] ${e.message}`));
  await gp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await gp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await gp.waitForFunction(() => window.__animSketch && window.__animSketch(), null, { timeout: 60000 });
    const down = async id => { const [dl] = await Promise.all([gp.waitForEvent('download', { timeout: 30000 }), gp.evaluate(i => document.getElementById(i).click(), id)]); return readFile(await dl.path()); };
    // is the gold in: the svg, a clear picture, one with the ground, the scene file, a link
    const gold = async () => {
      const svg = /#d4a052/.test(String(await down('bExportSvg'))), seen = [];
      for (const clear of [true, false]) {
        await gp.evaluate(c => { document.getElementById('tPngTransparent').checked = c; document.getElementById('tExportFit').checked = true; }, clear);
        const png = await down('bExportPng');
        seen.push(await gp.evaluate(async b => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
          const d = g.getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && Math.abs(d[i] - 212) + Math.abs(d[i + 1] - 160) + Math.abs(d[i + 2] - 82) < 30) return true; return false; }, png.toString('base64')));
      }
      const [file, link] = await gp.evaluate(async () => [JSON.stringify(window.__box.tvfScene()).includes('#d4a052'), (await window.__sceneShare()).d.svg.includes('#d4a052')]);
      return [svg, ...seen, file, link].map(v => v ? 'gold' : '-').join(' ');
    };
    const load = async s => { await gp.setInputFiles('#fLoad', { name: 'g.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${s}</svg>`) }); await gp.waitForTimeout(700); };
    const expect = async (what, want) => { const got = await gold(); if (got !== want) throw new Error(`${what}: ${got}, not ${want}`); };
    await gp.evaluate(() => window.__animApply({ copies: [{ of: 0, dx: 300 }], morphs: [{ keys: [0, 1] }] })); // the maple the page starts with, black
    await expect('the maple', '- - gold - gold');
    await load('<path d="M10 10H50V50H10Z" fill="#cc0000"/>');
    await expect('a red square', '- - - - -');
    await load('<path d="M0 0H60V60H0Z" fill="#ffcc00"/><path d="M20 20H30V30H20Z"/>');
    await expect('a black eye on a face', '- - - - -');
    await load('<path d="M0 0H40V40H0Z" fill="#ffcc00"/><path d="M0 50H40V90H0Z" fill="#ffffff"/><path d="M50 10H90V30H50Z"/>'); // (more white than black: it opens on the dark paper)
    await expect('black letters beside a mark', '- - gold - gold');
    await load('<path d="M0 0H100V100H0ZM10 10V90H90V10Z" fill="#ffffff"/><path d="M20 20H30V80H20Z" fill="#ffffff"/><path d="M40 40H60V60H40Z"/>');
    await expect('a black sign in a ring', '- - gold - gold');
    await gp.evaluate(() => window.__box.select([0, 1])); // an edit and its undo, so that the page saves itself
    await gp.keyboard.press('ArrowRight');
    await gp.keyboard.press('ControlOrMeta+z');
    await gp.evaluate(() => window.__box.select([]));
    await gp.waitForTimeout(1500);
    await gp.reload({ waitUntil: 'load' });
    await gp.waitForFunction(() => window.__box && document.querySelector('#bExportSvg'), null, { timeout: 60000 });
    await gp.waitForTimeout(800);
    await expect('that, after a reload', '- - gold - gold');
    await load('<path d="M10 10H50V50H10Z" fill="none" stroke="#d4a052" stroke-width="2"/><path d="M60 10H90V50H60Z" fill="#cc0000"/>');
    await expect('a line that is the file\'s, and that colour', 'gold gold gold gold gold');
  } catch (e){
    failures.push(`[the editor's own outline] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the editor's own outline stays in the editor`);
  await gp.close();
}

/* A .tvf SAYS EACH THING ONCE (25 Dec 2026, Tom: "tighten the TVF format next"; papers/tvf.md §2.9 and §2.12). A shape's text is what
   a reader would not take without being told, so a filled square is its colour and its corners, and has no line because none is
   said. It opens with none, added or pasted too, the black one on the white paper it opens on (30 Dec 2026; on the dark it would be marked,
   and not in the file). A line that shows in the editor's own colour, or at the page's own width, says so, and comes back as it was. */
T.current = 'a .tvf says each thing once';
{
  const op = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  op.on('pageerror', e => failures.push(`[a .tvf says each thing once] ${e.message}`));
  await op.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await op.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await op.waitForFunction(() => window.__lab && window.__box, null, { timeout: 60000 });
    const get = async id => { const [dl] = await Promise.all([op.waitForEvent('download', { timeout: 30000 }), op.evaluate(i => document.getElementById(i).click(), id)]); return readFile(await dl.path(), 'utf8'); };
    const save = () => get('bSaveTvf').then(t => t.replace(/#meta source:.*/, '#meta source:a'));
    const open = async text => { await op.setInputFiles('#fLoadTvf', { name: 'a.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) }); await op.waitForTimeout(700); };
    const widths = from => op.evaluate(f => window.__lab.state.subpaths.slice(f).map(s => s.lineWidth == null ? '-' : s.lineWidth).join(' '), from || 0);
    await op.setInputFiles('#fLoad', { name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10H40V40H10Z" fill="#cc0000"/><path d="M60 10H90V40H60Z"/>'
      + '<path d="M10 60H40V90H10Z" fill="#00cc00" fill-opacity=".5" stroke="#0000cc" stroke-width="3"/><path d="M60 60L90 90" fill="none" stroke="#cc00cc" stroke-width="2" stroke-linecap="round"/></svg>') });
    await op.waitForTimeout(900);
    const now = await save(), said = blocksOf(now).map(b => [...b.matchAll(/^#(?:meta (\w+):)?.*$/gm)].map(m => m[1] || m[0]).join(' '));
    const want = ['source fill exact corners', 'fill exact corners', 'fill fillOpacity stroke exact corners width cap join', 'stroke exact corners width join'];
    if (said.join('|') !== want.join('|')) throw new Error('the four say: ' + JSON.stringify(said));
    for (const [what, text, lines] of [['as it is written', now, '0 0 - -'], ['as it was written before, a width of 0 said of both squares', withLeaves(now), '0 0 - -']]) {
      await open(text);
      if (await widths() !== lines) throw new Error(`${what}, its shapes open with lines of ${await widths()}`);
      if (await save() !== now) throw new Error(`${what}, opened and saved again, the file changed`);
    }
    await op.evaluate(t => window.__lab.pasteTvfShapes(t), now);
    if (await widths(4) !== '0 0 - -') throw new Error('pasted, they have lines of ' + await widths(4));
    // lines nobody gave a colour or a width, on a page whose pen is 5: a dashed square, one with its line's width set, an unfilled one, an open line
    await open(now);
    const lines = async pen => { const s = await get('bExportSvg'); return [...s.matchAll(/<path [^>]*>/g)].map(m => (/ stroke="[^"]*"/.exec(m[0]) || [''])[0] + (/ stroke-width="[^"]*"/.exec(m[0]) || [''])[0] + (/ stroke-dasharray/.exec(m[0]) || [''])[0]).join('|'); };
    await op.evaluate(() => { const S = window.__lab.state, [a, b, c, d] = S.subpaths; S.lineWidth = 5; a.lineWidth = null; a.lineStyle = { dash: 'dash' }; b.lineWidth = 3; c.fill = c.stroke = d.stroke = c.lineStyle = d.lineStyle = null; });
    const was = await lines(), text = await save();
    await op.evaluate(() => { window.__lab.state.lineWidth = 2; });
    await open(text);
    if (await lines() !== was || !/^ stroke="#d4a052" stroke-width="5" stroke-dasharray\| stroke="#d4a052" stroke-width="3"\| stroke="#d4a052" stroke-width="5"\| stroke="#d4a052" stroke-width="5"$/.test(was)) throw new Error('the editor\'s own lines: ' + was + ' came back as ' + await lines());
  } catch (e){
    failures.push(`[a .tvf says each thing once] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a .tvf says each thing once, and no line said is no line`);
  await op.close();
}

/* LETTERS SAID ONCE (27 Dec 2026, Tom: "store each letter once in tvf next"; papers/tvf.md §2.16). Four labels, one small, one turned
   and one large, are five letters and their copies, whatever their size, and so is a badge drawn five times, turned and sized; a box is said
   as it is. The file opens, pasted or joined to itself too, as the drawing it was saved from: every shape in its place, painted
   and called what it was, every label one that can be typed over, and saved again it is the same text. A letter that is not
   quite the same is another. */
T.current = 'letters said once';
{
  const op = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  op.on('pageerror', e => failures.push(`[letters said once] ${e.message}`));
  await op.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await op.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await op.waitForFunction(() => window.__lab && window.__box && window.__strip, null, { timeout: 60000 });
    const get = async id => { const [dl] = await Promise.all([op.waitForEvent('download', { timeout: 30000 }), op.evaluate(i => document.getElementById(i).click(), id)]); return readFile(await dl.path(), 'utf8'); };
    const save = () => get('bSaveTvf').then(t => t.replace(/#meta source:.*\n/, ''));
    const open = text => opened(op, '#fLoadTvf', 'a.tvf', text);
    // each shape: its corners and curves, what it is painted and called, and what its label says
    const all = () => op.evaluate(() => window.__lab.state.subpaths.map(s => ({ at: [s._lazy, ...(s._lazy.holes || [])].flatMap(R => [...R.x, ...R.y, ...(R.ctrl || []).filter(Boolean).flat()]), said: [s.fill && s.fill.color, s.stroke, s.gname, s.gid != null, s._lazy.x.length, s._lazy.open].join(), typed: s.typed ? s.typed.l.map(L => L.r.map(r => r[0]).join('')).join('/') + s.typed.of.length : '' })));
    const same = async (how, want, far = 6e-5) => {
      const got = await all(); if (got.length !== want.length) throw new Error(`${how}: ${got.length} shapes and not ${want.length}`);
      got.forEach((g, i) => { const w = want[i], off = g.at.length === w.at.length ? Math.max(...g.at.map((v, k) => Math.abs(v - w.at[k]))) : 'other corners'; if (g.said !== w.said || g.typed !== w.typed || !(off < far)) throw new Error(`${how}: shape ${i} is ${g.said} "${g.typed}", ${off} off, and was ${w.said} "${w.typed}"`); });
    };
    const badge = '<path id="b" d="M0 -10C3 -10 3 -5 6 -6C9 -7 11 -3 8 -1C6 1 10 4 7 7C4 9 2 5 0 8C-2 5 -5 10 -7 6C-9 3 -5 2 -8 -1C-10 -4 -6 -8 -4 -5C-3 -4 -2 -10 0 -10ZM-1 -1L1 -1L1 1L-1 1Z" fill-rule="evenodd"/>';
    const svg = more => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs>${badge}</defs><rect x="50" y="50" width="200" height="60" fill="#e0e0ff" stroke="#333333"/><rect x="50" y="150" width="200" height="60" fill="#e0e0ff" stroke="#333333"/>`
      + '<g font-family="Arial"><text x="150" y="85" text-anchor="middle" font-size="20">Speed e</text><text x="150" y="185" text-anchor="middle" font-size="12" fill="#ff0000">needed</text><text transform="translate(30 250) rotate(-90)" font-size="14">deep</text><text x="280" y="280" font-size="120">d</text>' + more + '</g>'
      + [[300, 40, ''], [340, 40, 'scale(.5)'], [370, 40, 'rotate(30)'], [300, 80, 'scale(1.5) rotate(200)'], [350, 80, '']].map(([x, y, t], i) => `<use href="#b" fill="${i === 4 ? '#00aa00' : '#aa5500'}" transform="translate(${x} ${y}) ${t}"/>`).join('') + '</svg>';
    const load = text => opened(op, '#fLoad', 'a.svg', text);
    const count = (t, re) => (t.match(re) || []).length, made = t => [/^#meta original:/gm, /^#meta copies:/gm, /^TVF /gm].map(re => count(t, re)).join();
    await load(svg(''));
    const was = await all(), text = await save(), whole = blocksOf(text), pen = await op.evaluate(() => document.getElementById('status').textContent);
    if (was.length !== 2 + 6 + 6 + 4 + 1 + 5 || whole.length !== was.length || !pen.includes(`saved ${was.length} shapes`)) throw new Error(`${was.length} shapes are ${whole.length} in the file, "${pen}"`);
    // the two boxes, S p e d n and the badge, the four labels, the five badges, each with a name of its own
    if (made(text) !== '6,9,17' || count(text, /^#meta corners:/gm) !== 8) throw new Error('originals, documents of copies, documents: ' + made(text));
    if (whole.join('').length < 3 * text.length) throw new Error(`the file is ${text.length} characters, and ${whole.join('').length} written out`);
    const seven = /^#meta copies:([^:|]*): ((\d+ -?[\d.]+(, )?){6})$/m.exec(text); // on one line, in one size: how far along is all each letter after the first says
    if (!seven || seven[1].split(' ').length !== 3) throw new Error('the first label\'s copies: ' + (text.match(/^#meta copies.*/m) || [''])[0]);
    await same('the drawing itself', was, 1e-12);
    for (const [how, go, n] of [['opened', () => open(text), 1], ['written out and opened', () => open(whole.join('')), 1], ['joined to itself', () => open(text + '\n' + text), 2]]) {
      await go(); await same(how, Array(n).fill(was).flat());
      if (n === 1 && await save() !== text) throw new Error(how + ' and saved again, the file changed');
    }
    // the ones that are not letters are as near as any corner is written
    const now = await all(); for (const i of [0, 1, 19, 20, 21, 22, 23]) if (now[i].at.some((v, k) => Math.abs(v - was[i].at[k]) > 3e-6)) throw new Error(`shape ${i}, no letter, was moved`);
    // …and the great d is as near as a small one, though 120 units an em
    if (!now[18].at.every((v, k) => Math.abs(v - was[18].at[k]) < 5e-5)) throw new Error('the great d was moved');
    await op.evaluate(() => { const L = window.__lab; L.state.subpaths = []; L.loadSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#ffffff"/></svg>', 'b', false, true); });
    await op.evaluate(t => window.__lab.pasteTvfShapes(t), text);
    const pasted = (await all()).slice(1); if (pasted.length !== was.length || pasted.some((p, i) => p.typed !== was[i].typed || p.said.split(',')[0] !== was[i].said.split(',')[0])) throw new Error('pasted: ' + pasted.map(p => p.typed).join());
    // one letter pulled out of shape is a letter of its own, and the rest stay copies
    await load(svg(''));
    await op.evaluate(() => { const L = window.__lab, s = L.state.subpaths[4], z = s._lazy; z.x[3] += 0.002; });
    const bent = await all(), other = await save(); if (made(other) !== '7,9,18') throw new Error('one letter changed: ' + made(other));
    await open(other); await same('with one letter changed', bent);
  } catch (e){
    failures.push(`[letters said once] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a letter is said once in a .tvf, and drawn wherever it stands`);
  await op.close();
}

/* CORNERS AS FINE AS THEIR SHAPE (26 Dec 2026, Tom: "Work on the coordinate digits next"; papers/tvf.md §2.9). A shape is written with six
   decimals, and one more each time it is ten times smaller than a tenth of the page's unit: none of its points moves by more than 1/200,000 of its size, and
   saved again it is the same text. And shapes that touch still join: two pieces of one shape, cut on a slant, one's edge along part of
   the other's, with straight sides and with a curved one, saved and opened again or from an SVG of two decimals. */
T.current = 'corners as fine as their shape';
{
  const fp = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  fp.on('pageerror', e => failures.push(`[corners as fine as their shape] ${e.message}`));
  await fp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await fp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await fp.waitForFunction(() => window.__lab && window.__box, null, { timeout: 60000 });
    const all = f => fp.evaluate(f => { window.__lab.applyShapeSelection(new Set()); const S = window.__lab.state.subpaths, r = (X, Y, C) => [Array.from(X, (x, i) => [x, Y[i]]).flat(), (C || []).filter(Boolean).flatMap(c => Array.from(c))];
      return f ? window.__lab.tvfForCurrent().text : S.flatMap(s => [r(s._lazy.x, s._lazy.y, s._lazy.ctrl), ...(s._lazy.holes || []).map(h => r(h.x, h.y, h.ctrl))]); }, f);
    const load = s => fp.evaluate(s => { const L = window.__lab; L.state.subpaths = []; L.loadSvg(s, 'fine', false, true); }, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 700">${s}</svg>`);
    const open = text => fp.setInputFiles('#fLoadTvf', { name: 'fine.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) }).then(() => fp.waitForTimeout(600));
    // a large shape with a small hole in it, a small one and a tiny one, each with a curve
    const leaf = (x, y, k) => `M${x} ${y}L${x + k * 0.7123} ${y + k * 0.1}C${x + k} ${y + k / 3} ${x + k} ${y + k * 0.77} ${x + k / 7} ${y + k}Z`;
    await load(`<path fill="#cc0000" fill-rule="evenodd" d="${leaf(11, 13, 600)}${leaf(301, 303, 7)}"/><path fill="#00cc00" d="${leaf(611, 57, 13)}"/><path fill="#0000cc" d="${leaf(645.1234, 645.4321, 0.031)}"/>`);
    const was = await all(), text = await all(true);
    await open(text);
    const now = await all(), places = [...text.matchAll(/^#meta (corners|curves|holes|holecurves):(.*)$/gm)].map(m => m[1] + ' ' + Math.max(...(m[2].match(/\.\d+/g) || ['.']).map(d => d.length - 1))).join(', ');
    const moved = was.map(([P, C], i) => { const Q = [...P, ...C], R = now[i].flat(), w = o => { const V = Q.filter((_, k) => k % 2 === o); return Math.max(...V) - Math.min(...V); }; return Q.length !== R.length ? 1 : Math.max(...Q.map((v, k) => Math.abs(v - R[k]))) / Math.max(w(0), w(1)); });
    if (places !== 'corners 6, curves 6, holecurves 7, holes 7, corners 7, curves 7, corners 10, curves 10') throw new Error('decimals: ' + places);
    if (moved.length !== 4 || !(Math.max(...moved) < 5.1e-6)) throw new Error('moved, in their own sizes: ' + moved.map(v => v.toExponential(1)));
    if ((await all(true)).replace(/#meta source.*/, '') !== text.replace(/#meta source.*/, '')) throw new Error('saved again, the text changed');
    // the pieces: how many shapes and corners a union gives, and a subtraction
    const cut = (i, curved, d) => { const a = 0.37 + 0.83 * i, at = 40 + 23 * i, h = 90 + 27 * i, q = (u, v) => [350 + (u - 200) * Math.cos(a) - v * Math.sin(a), 350 + (u - 200) * Math.sin(a) + v * Math.cos(a)].map(v => d == null ? v : v.toFixed(d)).join(' ');
      return `<path fill="#cc0000" d="M${q(0, 0)}L${q(400, 0)}L${q(400, -130)}L${q(0, -130)}Z"/><path fill="#00cc00" d="M${q(at, 0)}L${q(at, 50)}${curved ? 'C' + [q(at, 90), q(at + h, 90)].join(' ') + ' ' : 'L'}${q(at + h, 50)}L${q(at + h, 0)}Z"/>`; };
    const got = { or: {}, sub: {} };
    for (const [how, d] of [['saved', null], ['of two decimals', 2]])
      for (let i = 0; i < 6; i++)
        for (const curved of [false, true])
          for (const op of ['or', 'sub']) {
            await load(cut(i, curved, d));
            if (d == null) { const t = await all(true); await fp.evaluate(() => { window.__lab.state.subpaths = []; }); await fp.evaluate(t => window.__lab.pasteTvfShapes(t), t); }
            const r = await fp.evaluate(op => { const L = window.__lab; L.applyShapeSelection(new Set([0, 1])); L.combineExactShapes(op); return L.state.subpaths.map(s => s._lazy.x.length).join('+'); }, op), k = how + ' ' + r;
            got[op][k] = (got[op][k] || 0) + 1;
          }
    if (JSON.stringify(got) !== '{"or":{"saved 8":12,"of two decimals 8":12},"sub":{"saved 4":12,"of two decimals 4":12}}') throw new Error('the pieces: ' + JSON.stringify(got));
  } catch (e){
    failures.push(`[corners as fine as their shape] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} corners are written as fine as their shape asks, and shapes that touch join`);
  await fp.close();
}

/* A LINE LEFT OPEN ROUND WHAT IS FILLED (26 Dec 2026, Tom: "yes, fix the open shapes in draw next"; docs/animation.md, Lines left open). It comes in two,
   what is filled and over it the line as the file leaves it; a line that goes past the page's edge by its width alone is cut there; and a
   straight side that ends on one curve twice stays straight when shapes are combined. */
T.current = 'a line left open round what is filled';
{
  const op = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  op.on('pageerror', e => failures.push(`[a line left open round what is filled] ${e.message}`));
  await op.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await op.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await op.waitForFunction(() => window.__lab && window.__box, null, { timeout: 60000 });
    // each shape: what it is filled with, its line's colour, how many corners, open or not, how many holes
    const told = () => op.evaluate(() => window.__lab.state.subpaths.map(s => [(s.fill && s.fill.color) || '-', s.stroke || '-', s._lazy.x.length + (s._lazy.open ? ' open' : ''), ...(s._lazy.holes || []).map(h => 'hole ' + h.x.length)].join(' ')).join(', '));
    const load = s => op.evaluate(s => { const L = window.__lab; L.state.subpaths = []; L.loadSvg(s, 'open', false, true); }, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#cc0000" stroke="#0000cc" stroke-width="6">${s}</g></svg>`);
    const two = '#cc0000 - 3, - #0000cc 3 open';
    for (const [what, s, want] of [
      ['a corner left open', '<path d="M20 20L80 50L20 80"/>', two],
      ['as a polyline', '<polyline points="20,20 80,50 20,80"/>', two],
      ['closed', '<path d="M20 20L80 50L20 80Z"/>', '#cc0000 #0000cc 3'],
      ['not filled', '<path fill="none" d="M20 20L80 50L20 80"/>', '- #0000cc 3 open'],
      ['its ends meeting, round', '<path stroke-linecap="round" stroke-linejoin="round" d="M20 20L80 50L20 80L20 20"/>', '#cc0000 #0000cc 3'],
      ['its ends meeting, flat', '<path d="M20 20L80 50L20 80L20 20"/>', '#cc0000 - 3, - #0000cc 4 open'],
      ['a hole left open', '<path fill-rule="evenodd" d="M10 10H90V90H10ZM30 30H70V70H30"/>', '#cc0000 - 4 hole 4, - #0000cc 4, - #0000cc 4 open'],
      ['one of two', '<path d="M10 10H40V40H10ZM60 60H90V90H60"/>', '#cc0000 #0000cc 4, #cc0000 - 4, - #0000cc 4 open'],
      ['a line round the page', '<rect width="100" height="100"/>', '#cc0000 - 4, #0000cc - 4 hole 4'],
      ['a line across it', '<path fill="none" d="M0 50H100"/>', '- #0000cc 2 open'],
      ['a line inside it', '<rect x="4" y="4" width="92" height="92"/>', '#cc0000 #0000cc 4'],
    ]) {
      await load(s);
      const got = await told();
      if (got !== want) throw new Error(`${what}: ${got}, and not ${want}`);
    }
    // saved and opened again, it is the same two
    await load('<path d="M20 20L80 50L20 80"/>');
    const text = await op.evaluate(() => { window.__lab.applyShapeSelection(new Set()); return window.__lab.tvfForCurrent().text; });
    await op.setInputFiles('#fLoadTvf', { name: 'open.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) });
    await op.waitForTimeout(600);
    if (await told() !== two || !(await op.evaluate(() => window.__lab.state.subpaths[0].lineWidth === 0))) throw new Error('opened again: ' + await told());
    // a disc cut twice in one quarter, and a curve shut by its chord: what is in both and what is left come to the whole, and each is what it should be
    const cuts = await op.evaluate(() => {
      const L = window.__lab, path = s => { const z = s._lazy, one = (x, y, c) => { let a = 0; const P = []; x.forEach((v, i) => { const j = (i + 1) % x.length, k = c && c[i]; for (let q = 0; q < (k ? 400 : 1); q++) { const t = q / 400, u = 1 - t; P.push(k ? [u ** 3 * v + 3 * u * u * t * k[0] + 3 * u * t * t * k[2] + t ** 3 * x[j], u ** 3 * y[i] + 3 * u * u * t * k[1] + 3 * u * t * t * k[3] + t ** 3 * y[j]] : [v, y[i]]); } }); P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a / 2); }; return one(Array.from(z.x), Array.from(z.y), z.ctrl) - (z.holes || []).reduce((s, h) => s + one(Array.from(h.x), Array.from(h.y), h.ctrl), 0); };
      const sum = () => L.state.subpaths.reduce((s, q) => s + path(q), 0), out = [];
      for (const [a, b] of [['M50 20C66.57 20 80 33.43 80 50C80 66.57 66.57 80 50 80C33.43 80 20 66.57 20 50C20 33.43 33.43 20 50 20Z', 'M52 14L90 52L98 8Z'], ['M10 40C20 100 80 100 90 40Z', 'M45 30H55V60H45Z']]) {
        const go = o => { L.state.subpaths = []; L.loadSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${a}"/><path d="${b}"/></svg>`, 'cut', false, true); const w = [path(L.state.subpaths[0]), path(L.state.subpaths[1])]; L.applyShapeSelection(new Set([0, 1])); L.combineExactShapes(o); return [sum(), ...w]; };
        const [and, A, B] = go('and'), [sub] = go('sub'), [or] = go('or');
        out.push([and / A, (and + sub) / A, (or + and) / (A + B)].map(v => v.toFixed(4)).join(' '));
      }
      return out.join(', ');
    });
    if (cuts !== '0.0199 1.0000 1.0000, 0.0741 1.0000 1.0000') throw new Error('cut across one curve: ' + cuts);
  } catch (e){
    failures.push(`[a line left open round what is filled] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a line left open stays open, one past the page is cut there, and a chord stays straight`);
  await op.close();
}

/* AN OPENED .tvf KEEPS ITS NAMES AND COLOURS. Pasting one always did; opening it dropped them, and saving again lost
   them from the file. A shape held exact, one held as leaves and a line, opened and saved: what the file says of each
   is still there, and the drawing wears it. A colour that is not one is left out. So is its line, whichever way it is held: its
   width, dashes, ends, corners and strength, which one held as leaves lost. */
T.current = 'names and colours';
{
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[names and colours] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const says = ['#meta fill:#cc3322\n#meta fillOpacity:0.500\n#meta stroke:#113355\n#meta name:red box\n#meta note:the one on the left\n', '#meta fill:#22aa66\n#meta fillOpacity:1.000\n#meta name:green\n', '#meta stroke:#8844cc\n#meta name:a line\n'];
    const pens = ['#meta width:4px\n', '#meta dash:3 1.5\n#meta dashoffset:0.5\n#meta width:0.06\n#meta cap:butt\n#meta join:miter 8\n#meta strokeOpacity:0.400\n', '#meta width:0.05\n#meta cap:square\n'];
    const rows = (x, y) => '0 ' + Array.from({ length: 16 }, (_, k) => x(k).toFixed(4)).join(' ') + '\n0 ' + Array.from({ length: 16 }, (_, k) => y(k).toFixed(4)).join(' ') + '\n';
    const c = k => Math.cos((k + .5) * Math.PI / 8), s = k => Math.sin((k + .5) * Math.PI / 8);
    const text = 'TVF 16 1 2\n' + says[0] + pens[0] + '#meta exact:polygon\n#meta corners:-1 -0.5 -0.2 -0.5 -0.2 0.5 -1 0.5\n' + rows(k => k < 8 ? -1 : -.2, k => k % 2 - .5)
      + '\nTVF 16 1 2\n' + says[1] + pens[1] + rows(k => .5 + .3 * c(k), k => .3 * s(k)) + '\nTVF 16 1 2\n' + says[2] + pens[2] + '#meta exact:line\n#meta corners:-1 0.8 1 0.9\n' + rows(k => k < 8 ? -1 : 1, k => k < 8 ? .8 : .9)
      + '\nTVF 16 1 2\n#meta fill:red" onload="x\n#meta stroke:<b>\n#meta width:Infinitypx\n#meta strokeOpacity:2\n#meta cap:"x\n#meta dash:a b\n' + rows(k => .5 + .1 * c(k), k => -.6 + .1 * s(k));
    await sp.setInputFiles('#fLoadTvf', { name: 'named.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) });
    await sp.waitForTimeout(800);
    const [dl] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(() => document.getElementById('bSaveTvf').click())]);
    const back = (await readFile(await dl.path(), 'utf8')).split(/^(?=TVF )/m), of = re => back.map(b => (b.match(re) || []).join('')), got = of(/#meta (fill|fillOpacity|stroke|name|note):.*\n/g), now = [says[0].replace('0.500', '0.5'), says[1].replace('#meta fillOpacity:1.000\n', '#meta stroke:#d4a052\n'), says[2]], line = of(/#meta (dash|dashoffset|width|cap|join|strokeOpacity):.*\n/g);
    // (the same, but a whole fill goes without saying, and a filled shape's line says the colour it is seen in: TVF §2.12)
    if (JSON.stringify(got) !== JSON.stringify([...now, ''])) throw new Error('opened and saved again: ' + JSON.stringify(got));
    if (JSON.stringify(line) !== JSON.stringify([...pens, '']) || !back[1].startsWith('TVF 16 ')) throw new Error('their lines, opened and saved again: ' + JSON.stringify(line));
    const [ex] = await Promise.all([sp.waitForEvent('download', { timeout: 30000 }), sp.evaluate(() => document.getElementById('bExportSvg').click())]);
    const svg = await readFile(await ex.path(), 'utf8');
    if (!/#cc3322/.test(svg) || !/#22aa66/.test(svg) || !/#8844cc/.test(svg) || /onload/.test(svg)) throw new Error('the drawing does not wear the file\'s colours');
    const W = [...svg.matchAll(/<path [^>]*>/g)].map(m => (/ stroke-width="([^"]*)"/.exec(m[0]) || [])[1] + (/stroke-dasharray/.test(m[0]) ? ' dashed' : '') + (/stroke-opacity="0?\.4/.test(m[0]) ? ' faint' : ''));
    if (W[0] !== '4' || !/^\d[\d.]* dashed faint$/.test(W[1]) || Math.abs(parseFloat(W[1]) / parseFloat(W[2]) - 1.2) > 0.01) throw new Error('the drawing does not wear the file\'s lines: ' + W);
  } catch (e){
    failures.push(`[names and colours] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} an opened .tvf keeps its names, colours and lines`);
  await sp.close();
}

/* WHAT A FILE OR A LINK BRINGS IS SHOWN, NEVER RUN (25 Dec 2026). A name and a reader's refusal go into the status line as
   text, and an SVG leaves its scripts, handlers and HTML at the door (svgInert, svg-import.js). And a miscounted .tvf
   (TVF §2.1): rows that agree are believed over the header, rows that do not are refused, saying how long each is. */
T.current = 'nothing runs';
{
  const zlib = await import('node:zlib');
  const before = failures.length, mark = '<img src=x onerror=window.__ran=1>', svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><image href="x" onerror="window.__ran=2"/><foreignObject width="9" height="9"><img xmlns="http://www.w3.org/1999/xhtml" src="x" onerror="window.__ran=3"/></foreignObject><path fill="#48c" d="M10 10 H60 V60 H10 Z"/></svg>';
  const link = o => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1 }, o)))).toString('base64url');
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[nothing runs] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  try {
    await sp.goto(link({ name: mark, svg, morphs: [] }), { waitUntil: 'load' });
    await sp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box, null, { timeout: 60000 });
    await sp.waitForTimeout(1500);
    const status = () => sp.evaluate(() => [window.__ran || 0, document.getElementById('status').innerText]);
    const open = async (id, name, text) => { await sp.setInputFiles(id, { name, mimeType: 'text/plain', buffer: Buffer.from(text) }); await sp.waitForTimeout(900); return status(); };
    let [ran, said] = await status();
    if (ran || !said.includes(mark)) throw new Error('a scene link ran code (' + ran + '), or its name is not shown as it is: ' + said);
    [ran] = await open('#fLoad', 'a.svg', svg);
    if (ran) throw new Error('an opened SVG ran code: ' + ran);
    const ring = (N, n, m = n, tag = '') => `TVF ${N} 1 2\n${tag}0 ${Array.from({ length: n }, (_, k) => Math.cos(2 * Math.PI * k / n).toFixed(5)).join(' ')}\n0 ${Array.from({ length: m }, (_, k) => Math.sin(2 * Math.PI * k / m).toFixed(5)).join(' ')}\n`;
    [ran, said] = await open('#fLoadTvf', 'tag.tvf', ring(8, 8, 8, `#meta ends:${mark}\n`));
    if (ran || !said.includes(mark)) throw new Error('a refused .tvf ran code (' + ran + '), or is not quoted as it is: ' + said);
    for (const N of [40, 90]) if (!/N=64/.test((await open('#fLoadTvf', 'wrong.tvf', ring(N, 64)))[1])) throw new Error('64 leaves under a header of ' + N + ': ' + (await status())[1]);
    [, said] = await open('#fLoadTvf', 'uneven.tvf', ring(64, 64, 63));
    if (!/x row has 64 values and its y row 63/.test(said)) throw new Error('rows of 64 and 63: ' + said);
  } catch (e){
    failures.push(`[nothing runs] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} nothing a file or a link brings is run, and a miscounted .tvf opens whole or says why not`);
  await sp.close();
}

/* THE AUTOSAVE KEEPS SMOOTH CORNERS (draw.html). An exact shape's smooth corners and a shape's smoothing were
   both saved as `sm`, and the second replaced the first, so a reload lost every smooth corner. A circle has four. */
T.current = 'autosave smooth';
{
  const zlib = await import('node:zlib');
  const scene = o => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1 }, o)))).toString('base64url');
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[autosave smooth] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect x="10" y="10" width="40" height="40" fill="#e05a6a"/><circle cx="150" cy="50" r="30" fill="#48f"/></svg>';
    await sp.goto(scene({ name: 'smooth', svg, morphs: [] }), { waitUntil: 'load' });
    await sp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box, null, { timeout: 60000 });
    await sp.waitForTimeout(2500);
    const a = await sp.evaluate(() => window.__box.smoothCorners());
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await sp.waitForFunction(() => window.__box, null, { timeout: 60000 });
    await sp.waitForTimeout(2500);
    const b = await sp.evaluate(() => window.__box.smoothCorners());
    if (JSON.stringify(a) !== '[0,4]' || JSON.stringify(b) !== JSON.stringify(a)) throw new Error('smooth corners before and after a reload: ' + JSON.stringify([a, b]));
    await sp.close();
  } catch (e){
    failures.push(`[autosave smooth] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the autosave keeps an exact shape's smooth corners`);
}

/* EXACT SHAPES (draw.html). The line pen's polygons and lines stay exact: corners sharp,
   edges straight, never leaves until asked. A triangle closed on its start point and a line of
   two points finished by a double-click; both held exact through a click and a drag of a
   corner; the SVG export writes them as straight segments (the triangle closed, the line open);
   "to leaves" turns the triangle into leaves and undo brings the exact one back. */
T.current = 'exact shapes';
{
  const xp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  xp.on('pageerror', e => failures.push(`[exact shapes] ${e.message}`));
  await xp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await xp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await xp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const box = await xp.locator('#cv').boundingBox();
    const P = (x, y) => [box.x + x, box.y + y];
    const held = () => xp.evaluate(() => window.__lazy.held());
    const svgText = async () => {
      const [dl] = await Promise.all([xp.waitForEvent('download', { timeout: 30000 }),
        xp.evaluate(() => document.getElementById('bExportSvg').click())]);
      return readFile(await dl.path(), 'utf8');
    };
    const svgPaths = async () => (await svgText()).match(/<path d="M[\d. ]+L[^"]*"/g) || [];
    await xp.evaluate(() => document.getElementById('bDrawLine').click()); // the pen, off the bar since 14 Nov 2026
    for (const [x, y] of [[100, 600], [300, 600], [200, 450]]) await xp.mouse.click(...P(x, y));
    await xp.mouse.click(...P(101, 601)); // the start point again closes it
    await xp.evaluate(() => document.getElementById('bDrawLine').click()); // the pen, off the bar since 14 Nov 2026
    await xp.mouse.click(...P(500, 650));
    await xp.mouse.dblclick(...P(800, 500));
    await xp.waitForTimeout(300);
    if ((await held()) !== 2) throw new Error(`drew 2 exact shapes, ${await held()} held`);
    let paths = await svgPaths();
    const tri = paths.find(d => /Z"$/.test(d)), line = paths.find(d => !/Z"$/.test(d));
    if (!tri || tri.split('L').length !== 3) throw new Error('the triangle did not export as three straight sides: ' + tri);
    if (!line || line.split('L').length !== 2) throw new Error('the line did not export as one open segment: ' + line);
    await xp.mouse.click(...P(200, 560)); // select the triangle
    await xp.waitForTimeout(300);
    const status = await xp.evaluate(() => document.getElementById('status').textContent);
    if (!/exact polygon, 3 points/.test(status)) throw new Error('status: ' + status.slice(0, 120));
    await xp.mouse.move(...P(200, 450)); // its apex
    await xp.mouse.down();
    await xp.mouse.move(...P(260, 380), { steps: 6 });
    await xp.mouse.up();
    await xp.waitForTimeout(300);
    if ((await held()) !== 2) throw new Error('dragging a corner converted the shape');
    paths = await svgPaths();
    const tri2 = paths.find(d => /Z"$/.test(d));
    if (!tri2 || tri2 === tri) throw new Error('dragging the apex did not move it');
    // The mode switch: "exact | leaves", the lit word the selection's mode, a press either way.
    const sw = await xp.evaluate(() => { const b = window.__box.button('bt-mode'); return b && [b.cx, b.cy, b.hw]; });
    if (!sw) throw new Error('no mode switch with an exact shape selected');
    // it stands on the box, beside the rotate grip (15 Nov 2026), so what answers at its point is the canvas's own switch
    const over = await xp.evaluate(([x, y]) => window.__box.hit(x, y), [sw[0], sw[1]]);
    if (over !== 'bt-mode') throw new Error('the mode switch is under ' + over);
    if ((await xp.evaluate(() => window.__box.mode())) !== 'exact') throw new Error('the switch does not read exact');
    await xp.mouse.click(...P(sw[0], sw[1]));
    await xp.waitForTimeout(300);
    if ((await held()) !== 1) throw new Error('the switch did not turn the triangle into leaves');
    if ((await xp.evaluate(() => window.__box.mode())) !== 'leaves') throw new Error('the switch does not read leaves');
    await xp.waitForTimeout(1500); // past the flash
    const st2 = await xp.evaluate(() => document.getElementById('status').textContent);
    if (!/leaves, N=/.test(st2)) throw new Error('status after leaves: ' + st2.slice(0, 120));
    const sw2 = await xp.evaluate(() => { const b = window.__box.button('bt-mode'); return b && [b.cx, b.cy]; });
    await xp.mouse.click(...P(sw2[0], sw2[1]));
    await xp.waitForTimeout(300);
    if ((await held()) !== 2) throw new Error('the switch did not turn the leaves back to exact');
    await xp.waitForTimeout(1500);
    const st3 = await xp.evaluate(() => document.getElementById('status').textContent);
    const m3 = /exact polygon, (\d+) points/.exec(st3);
    if (!m3 || +m3[1] < 3 || +m3[1] > 64) throw new Error('leaves back to exact: ' + st3.slice(0, 120));
    await xp.keyboard.press('ControlOrMeta+z');
    await xp.waitForTimeout(300);
    if ((await held()) !== 1) throw new Error('undo did not bring the leaves back');
    await xp.keyboard.press('ControlOrMeta+z');
    await xp.waitForTimeout(300);
    if ((await held()) !== 2) throw new Error('undo did not bring the exact triangle back');
    // With a mirror on, the axes are drawn from the selected shape's box; read off its leaves,
    // that turned an exact shape back into leaves at the first frame.
    await xp.evaluate(() => window._setMirrorMode('both'));
    await xp.waitForTimeout(400);
    if ((await held()) !== 2) throw new Error('a mirror turned the exact shapes into leaves');
    await xp.evaluate(() => window._setMirrorMode('off'));
    // Corners: a ring at an edge's middle adds one, Delete removes the picked one, a double-click
    // another, and a polygon keeps three.
    await xp.mouse.click(...P(200, 560)); // the triangle
    await xp.waitForTimeout(300);
    let cs = await xp.evaluate(() => window.__box.corners());
    if (!cs || cs.pts.length !== 3 || !cs.mids.length) throw new Error('the triangle shows no corners or rings: ' + JSON.stringify(cs));
    await xp.mouse.click(...P(cs.mids[0].x, cs.mids[0].y));
    await xp.waitForTimeout(300);
    cs = await xp.evaluate(() => window.__box.corners());
    if (cs.pts.length !== 4 || cs.picked < 0) throw new Error('tapping a ring did not add a picked corner: ' + cs.pts.length);
    await xp.keyboard.press('Delete');
    await xp.waitForTimeout(300);
    cs = await xp.evaluate(() => window.__box.corners());
    if (!cs || cs.pts.length !== 3) throw new Error('Delete did not remove the picked corner');
    await xp.mouse.dblclick(...P(cs.pts[0].x, cs.pts[0].y));
    await xp.waitForTimeout(300);
    cs = await xp.evaluate(() => window.__box.corners());
    if (!cs || cs.pts.length !== 3) throw new Error('a polygon was let go below three corners');
    // Simplify: on an exact selection the panel's track counts corners. A circle of 48 corners,
    // drawn with the line pen, comes down to a handful and back.
    await xp.keyboard.press('Escape');
    await xp.evaluate(() => document.getElementById('bDrawLine').click()); // the pen, off the bar since 14 Nov 2026
    for (let i = 0; i < 48; i++) await xp.mouse.click(...P(900 + 150 * Math.cos(i * Math.PI / 24), 330 + 150 * Math.sin(i * Math.PI / 24)));
    await xp.mouse.click(...P(1050, 330));
    await xp.waitForTimeout(300);
    await xp.mouse.click(...P(900, 330 + 149));
    await xp.waitForTimeout(300);
    cs = await xp.evaluate(() => window.__box.corners());
    if (!cs || cs.pts.length !== 48) throw new Error('the 48-corner circle: ' + (cs && cs.pts.length));
    const tr = await xp.evaluate(() => window.__box.track());
    if (!tr) throw new Error('no track on the exact circle');
    await xp.mouse.move(...P(tr.ax + 1, tr.y));
    await xp.mouse.down();
    await xp.mouse.move(...P(tr.bx, tr.y), { steps: 6 });
    await xp.mouse.up();
    await xp.waitForTimeout(300);
    const few = (await xp.evaluate(() => window.__box.corners())).pts.length;
    if (!(few >= 3 && few < 20)) throw new Error('simplifying left ' + few + ' corners of 48');
    const tr2 = await xp.evaluate(() => window.__box.track());
    await xp.mouse.move(...P(tr2.knobX, tr2.y));
    await xp.mouse.down();
    await xp.mouse.move(...P(tr2.ax - 5, tr2.y), { steps: 6 });
    await xp.mouse.up();
    await xp.waitForTimeout(300);
    if ((await xp.evaluate(() => window.__box.corners())).pts.length !== 48) throw new Error('the track back to the left did not give the 48 corners back');
    if ((await held()) !== 3) throw new Error('simplifying converted a shape: ' + await held() + ' held');
    // Shift snaps the line pen's edges to 45°: a wobbly rectangle comes out square.
    await xp.keyboard.press('Escape');
    await xp.evaluate(() => document.getElementById('bDrawLine').click()); // the pen, off the bar since 14 Nov 2026
    // (60 lower since 22 Dec 2026: a tool's strip is the top's second row, and a corner at 120 lay under its tiles)
    await xp.mouse.click(...P(120, 180));
    await xp.keyboard.down('Shift');
    await xp.mouse.click(...P(380, 191));
    await xp.mouse.click(...P(388, 360));
    await xp.mouse.click(...P(126, 369));
    await xp.keyboard.up('Shift');
    await xp.mouse.click(...P(121, 181));
    await xp.waitForTimeout(300);
    await xp.mouse.click(...P(250, 270));
    await xp.waitForTimeout(300);
    let rc = await xp.evaluate(() => window.__box.corners());
    const q = rc && rc.pts;
    if (!q || q.length !== 4 || Math.abs(q[0].y - q[1].y) > 0.5 || Math.abs(q[1].x - q[2].x) > 0.5 || Math.abs(q[2].y - q[3].y) > 0.5)
      throw new Error('Shift did not snap the edges: ' + JSON.stringify(q && q.map(p => [Math.round(p.x), Math.round(p.y)])));
    // A mirror moves a corner's partner with it.
    await xp.evaluate(() => window._setMirrorMode('v'));
    await xp.waitForTimeout(200);
    rc = await xp.evaluate(() => window.__box.corners());
    const c0 = rc.pts[0], c1 = rc.pts[1];
    await xp.mouse.move(...P(c1.x, c1.y));
    await xp.mouse.down();
    await xp.mouse.move(...P(c1.x + 20, c1.y - 20), { steps: 4 });
    await xp.mouse.up();
    await xp.waitForTimeout(300);
    rc = await xp.evaluate(() => window.__box.corners());
    if (Math.abs(rc.pts[0].x - (c0.x - 20)) > 1 || Math.abs(rc.pts[0].y - (c0.y - 20)) > 1)
      throw new Error('the mirrored partner did not follow: ' + JSON.stringify([c0, rc.pts[0]]));
    await xp.evaluate(() => window._setMirrorMode('off'));
    // A picked corner's handle rounds it: one corner, a radius, an arc in the SVG, and the
    // shape still exact.
    rc = await xp.evaluate(() => window.__box.corners());
    await xp.mouse.click(...P(rc.pts[2].x, rc.pts[2].y));
    await xp.waitForTimeout(300);
    rc = await xp.evaluate(() => window.__box.corners());
    if (!rc.handle) throw new Error('no round handle on a picked corner');
    await xp.mouse.move(...P(rc.handle.x, rc.handle.y));
    await xp.mouse.down();
    await xp.mouse.move(...P(rc.handle.x - 25, rc.handle.y - 25), { steps: 5 });
    await xp.mouse.up();
    await xp.waitForTimeout(300);
    rc = await xp.evaluate(() => window.__box.corners());
    if (!rc.round || !(rc.round[2] > 0) || rc.pts.length !== 4) throw new Error('the corner did not round: ' + JSON.stringify(rc.round));
    if (!(await svgPaths()).some(d => / A[\d.]+ [\d.]+ 0 0 [01] /.test(d))) throw new Error('the rounded corner was not exported as an arc');
    if ((await held()) !== 4) throw new Error('rounding converted a shape: ' + await held() + ' held');
    // The shape tool: a rounded rectangle in one drag, exact, its corners arcs.
    await xp.keyboard.press('Escape');
    await xp.evaluate(() => window.__strip.open('shape')); // the shape tool, which stays on
    if (!(await xp.evaluate(() => document.getElementById('shapeTool').classList.contains('open')))) throw new Error('the shape tool strip did not open');
    await xp.locator('#stRound').fill('0.3');
    await xp.mouse.move(...P(1000, 560));
    await xp.mouse.down();
    await xp.mouse.move(...P(1200, 700), { steps: 6 });
    await xp.mouse.up();
    await xp.evaluate(() => window.__strip.open(null)); // …so it is put away
    await xp.waitForTimeout(300);
    if ((await held()) !== 5) throw new Error('the shape tool did not make an exact shape: ' + await held() + ' held');
    if ((await svgPaths()).filter(d => / A[\d.]+ [\d.]+ 0 0 [01] /.test(d)).length < 2) throw new Error('the rounded rectangle has no arcs in the svg');
    // A .tvf keeps them exact: saved by their corners, with no leaves, and loaded back exact.
    const [tdl] = await Promise.all([xp.waitForEvent('download', { timeout: 30000 }), xp.evaluate(() => document.getElementById('bSaveTvf').click())]);
    const savedText = await readFile(await tdl.path(), 'utf8');
    if ((savedText.match(/#meta exact:/g) || []).length !== 5 || !/#meta radii:/.test(savedText)) throw new Error('the .tvf does not carry the exact shapes');
    if ((savedText.match(/^TVF 0 1 2$/gm) || []).length !== 5 || savedText.split('\n').filter(isRow).length !== 2) // the sixth, the page's own curve, is leaves
      throw new Error('an exact shape was saved with leaves: ' + blocksOf(savedText).map(b => b.split('\n')[0] + ' ' + b.split('\n').filter(isRow).length));
    if ((await held()) !== 5) throw new Error('saving a .tvf converted a shape');
    const arcsBefore = (await svgPaths()).join('|');
    // and the leaves a reader makes of each lie on its outline as the browser draws it (to a thousandth of the drawing:
    // the export is in its own units, so both are taken from their boxes' corners, and its y runs down)
    const farOff = await xp.evaluate(([paths, leaves]) => {
      const pts = paths.map(d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); const L = p.getTotalLength(); return Array.from({ length: 3000 }, (_, k) => { const q = p.getPointAtLength(L * k / 2999); return [q.x, -q.y]; }); });
      const box = P => [0, 1].map(d => [Math.min(...P.map(p => p[d])), Math.max(...P.map(p => p[d]))]);
      const A = box(pts.flat()), B = box(leaves.flat()), k = (A[0][1] - A[0][0]) / (B[0][1] - B[0][0]), size = A[0][1] - A[0][0];
      const put = leaves.map(L => L.map(p => [0, 1].map(d => A[d][0] + (p[d] - B[d][0]) * k)));
      return put.map((L, i) => Math.max(...L.map(p => Math.min(...pts[i].map(q => Math.hypot(q[0] - p[0], q[1] - p[1]))))) / size);
    }, [[...(await svgText()).matchAll(/<path [^>]*?\bd="([^"]+)"/g)].map(m => m[1]), parseTvfText(savedText.replace(/^TVF 0 1 2$/gm, '$&\n#meta leafcount:96')).subpaths.map(s => Array.from(s.leafX, (x, i) => [x, s.leafY[i]]))]);
    if (farOff.length !== 6 || !farOff.every(v => v < 4e-3)) throw new Error('the leaves made from the corners are off the shapes: ' + farOff.map(v => v && v.toFixed(5)));
    // …and so is one saved until 25 Dec 2026, which had its leaves as well
    const tvfText = withLeaves(savedText);
    for (const [name, text] of [['exact.tvf', savedText], ['before.tvf', tvfText]]) {
      await xp.setInputFiles('#fLoadTvf', { name, mimeType: 'text/plain', buffer: Buffer.from(text) });
      await xp.waitForTimeout(800);
      if ((await held()) !== 5) throw new Error(name + ' did not load back exact: ' + await held() + ' held');
      const arcsAfter = (await svgPaths()).join('|');
      if (arcsAfter !== arcsBefore) { console.log('BEFORE', arcsBefore); console.log('AFTER ', arcsAfter); throw new Error('the exact shapes moved or changed on the way through ' + name); }
    }
    // The leaves' check (TVF §2.9), for a file that has both: each exact shape carries its leaves' sums. Leaves
    // written again at 6 digits by another tool still match, and the shapes come back exact; one leaf
    // moved by 0.05 (an edit made elsewhere) does not, and that shape comes back as its leaves.
    if ((tvfText.match(/#meta leafsum:/g) || []).length !== 5) throw new Error('the file as it was before has no sums');
    const tvfLines = tvfText.split('\n');
    const sixDigits = tvfLines.map(t => isRow(t) ? t.split(' ').map((w, k) => k ? String(+(+w).toPrecision(6)) : w).join(' ') : t).join('\n');
    await xp.setInputFiles('#fLoadTvf', { name: 'six.tvf', mimeType: 'text/plain', buffer: Buffer.from(sixDigits) });
    await xp.waitForTimeout(800);
    if ((await held()) !== 5) throw new Error('leaves written at 6 digits failed the leaves\' check: ' + await held() + ' held');
    const firstRow = tvfLines.findIndex((t, k) => isRow(t) && tvfLines.slice(0, k).some(u => u.startsWith('#meta leafsum:')));
    const edited = tvfLines.slice();
    edited[firstRow] = edited[firstRow].split(' ').map((w, k) => k === 3 ? String(+w + 0.05) : w).join(' ');
    await xp.setInputFiles('#fLoadTvf', { name: 'edited.tvf', mimeType: 'text/plain', buffer: Buffer.from(edited.join('\n')) });
    await xp.waitForTimeout(800);
    if ((await held()) !== 4) throw new Error('a shape whose leaves were edited elsewhere still came back exact: ' + await held() + ' held');
    if (!/edited elsewhere/.test(await xp.evaluate(() => document.getElementById('status').textContent))) throw new Error('the status line did not say a shape was edited elsewhere');
    await xp.setInputFiles('#fLoadTvf', { name: 'exact.tvf', mimeType: 'text/plain', buffer: Buffer.from(tvfText) });
    await xp.waitForTimeout(800);
    // The pencil keeps a stroke's straight runs: a hand-drawn square comes out exact with four
    // sharp corners; a circle still comes out as leaves.
    const pencil = async pts => {
      await xp.click('#bDraw');
      await xp.mouse.move(...P(...pts[0]));
      await xp.mouse.down();
      for (const p of pts.slice(1)) await xp.mouse.move(...P(...p));
      await xp.mouse.up();
      await xp.waitForTimeout(300);
    };
    let wob = 1;
    const jit = () => ((wob = (wob * 16807) % 2147483647) / 2147483647 - 0.5) * 1.2;
    const side = (a, b, n) => Array.from({ length: n }, (_, i) => [a[0] + (b[0] - a[0]) * i / n + jit(), a[1] + (b[1] - a[1]) * i / n + jit()]);
    const h0 = await held();
    await pencil(Array.from({ length: 90 }, (_, i) => [1150 + 55 * Math.cos(i * Math.PI / 45), 150 + 55 * Math.sin(i * Math.PI / 45)]));
    if ((await held()) !== h0) throw new Error('a pencil circle came out exact');
    await pencil([...side([480, 130], [680, 130], 30), ...side([680, 130], [680, 300], 30), ...side([680, 300], [480, 300], 30), ...side([480, 300], [480, 132], 30)]);
    if ((await held()) !== h0 + 1) throw new Error('a pencil square did not come out exact');
    await xp.mouse.click(...P(580, 215));
    await xp.waitForTimeout(300);
    let pc = await xp.evaluate(() => window.__box.corners());
    if (!pc || pc.pts.length !== 4 || pc.smooth) throw new Error('the pencil square: ' + JSON.stringify(pc && pc.pts.map(p => [Math.round(p.x), Math.round(p.y)])));
    // A corner snaps exactly onto an edge's middle (SNAPPING POINTS).
    const mid = { x: (pc.pts[0].x + pc.pts[1].x) / 2, y: (pc.pts[0].y + pc.pts[1].y) / 2 };
    await xp.mouse.move(...P(pc.pts[2].x, pc.pts[2].y));
    await xp.mouse.down();
    await xp.mouse.move(...P(mid.x + 3, mid.y + 2), { steps: 5 });
    await xp.mouse.up();
    await xp.waitForTimeout(300);
    pc = await xp.evaluate(() => window.__box.corners());
    if (Math.hypot(pc.pts[2].x - mid.x, pc.pts[2].y - mid.y) > 0.01) throw new Error('the corner did not snap onto the edge middle: ' + JSON.stringify([pc.pts[2], mid]));
    await xp.keyboard.press('ControlOrMeta+z');
    await xp.waitForTimeout(300);
    // The picked corner's box: a typed x moves it; "smooth" curves the outline through it.
    pc = await xp.evaluate(() => window.__box.corners());
    await xp.mouse.click(...P(pc.pts[0].x, pc.pts[0].y));
    await xp.waitForTimeout(300);
    if (!(await xp.evaluate(() => document.getElementById('cornerEdit').classList.contains('open')))) throw new Error('no box beside a picked corner');
    const x0 = +(await xp.inputValue('#ceX'));
    await xp.fill('#ceX', String(x0 + 0.05));
    await xp.press('#ceX', 'Enter');
    await xp.waitForTimeout(300);
    if (Math.abs(+(await xp.inputValue('#ceX')) - (x0 + 0.05)) > 1e-6) throw new Error('typing x did not move the corner');
    await xp.click('#ceSmooth');
    await xp.waitForTimeout(300);
    pc = await xp.evaluate(() => window.__box.corners());
    if (!pc.smooth || !pc.smooth[0]) throw new Error('"smooth" did not make the corner smooth');
    {
      const [sdl] = await Promise.all([xp.waitForEvent('download', { timeout: 30000 }), xp.evaluate(() => document.getElementById('bExportSvg').click())]);
      const all = (await readFile(await sdl.path(), 'utf8')).match(/<path d="[^"]*"/g) || [];
      // the square's path: four corners, one of them smooth, so cubics (C) beside straight lines (L)
      if (!all.some(d => / C[\d.-]+ /.test(d) && / L[\d.-]+ /.test(d))) throw new Error('a smooth corner was not exported as a curve');
    }
    // Leaves to exact with few corners: a square of leaves comes back as its four corners.
    await xp.keyboard.press('Escape');
    await xp.evaluate(() => { window.__addStrip.open(true); document.querySelector('#addRing .add-pick[data-shape="square"]').click(); window.__addStrip.open(false); });
    await xp.waitForTimeout(400);
    const sqSw = await xp.evaluate(() => { const b = window.__box.button('bt-mode'); return b && [b.cx, b.cy]; });
    if (!sqSw) throw new Error('no mode switch on the added square');
    await xp.mouse.click(...P(sqSw[0], sqSw[1]));
    await xp.waitForTimeout(400);
    const sqc = await xp.evaluate(() => window.__box.corners());
    if (!sqc || sqc.pts.length !== 4 || sqc.smooth) throw new Error('a square of leaves made exact: ' + (sqc ? sqc.pts.length + ' corners' : 'not exact'));
    // ...and a circle of leaves as a handful of smooth corners: smooth corners on a circle draw
    // the circle (edgeCtrl), so few are needed.
    await xp.evaluate(() => { window.__addStrip.open(true); document.querySelector('#addRing .add-pick[data-shape="circle"]').click(); window.__addStrip.open(false); });
    await xp.waitForTimeout(400);
    const ciSw = await xp.evaluate(() => { const b = window.__box.button('bt-mode'); return b && [b.cx, b.cy]; });
    await xp.mouse.click(...P(ciSw[0], ciSw[1]));
    await xp.waitForTimeout(400);
    const cic = await xp.evaluate(() => window.__box.corners());
    if (!cic || cic.pts.length > 8 || !cic.smooth || cic.smooth.some(v => !v)) throw new Error('a circle of leaves made exact: ' + (cic ? cic.pts.length + ' corners' : 'not exact'));
  } catch (e){
    failures.push(`[exact shapes] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} exact shapes: polygons and lines`);
  await xp.close();
}

/* PUSHED LEAVES (26 Dec 2026, Tom: "build saving only the pushed leaves"). A closed exact shape turned into leaves looks
   the same, its corners sharp, and saves the same. With some leaves pushed its file is its corners and those leaves alone,
   and opens as it was saved: from the file, from the autosave, and after it was moved. The push comes off again, and made
   exact, the shape has its own corners and round corner back where it was not pushed. A line does the same, and stays a
   line: its leaves run out along it and back, and the two on one place go together (A LINE'S LEAVES, the same day, Tom:
   "Work on strokes next"). */
T.current = 'pushed leaves';
{
  const lp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  lp.on('pageerror', e => failures.push(`[pushed leaves] ${e.message}`));
  await lp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    const go = async () => { await lp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await lp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await lp.waitForTimeout(500); };
    const save = async () => { const [d] = await Promise.all([lp.waitForEvent('download', { timeout: 30000 }), lp.evaluate(() => document.getElementById('bSaveTvf').click())]);
      return (await readFile(await d.path(), 'utf8')).replace(/#meta source:.*\n/, ''); };
    const all = async () => { await lp.keyboard.press('Escape'); await lp.keyboard.press('ControlOrMeta+a'); await lp.waitForTimeout(300); };
    const open = async text => { await lp.setInputFiles('#fLoadTvf', { name: 'a.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) }); await lp.waitForTimeout(600); await all(); };
    const press = async name => { const b = await lp.evaluate(n => { const b = window.__box.button(n), c = document.querySelector('#cv').getBoundingClientRect(); return b && [b.cx + c.left, b.cy + c.top]; }, name);
      if (!b) throw new Error('no ' + name); await lp.mouse.click(...b); await lp.waitForTimeout(300); };
    const mode = () => lp.evaluate(() => window.__box.mode()), tag = (text, k) => (text.match(new RegExp('^#meta ' + k + ':(.*)$', 'm')) || [])[1];
    const seen = async () => { await lp.keyboard.press('Escape'); await lp.waitForTimeout(300); await lp.evaluate(() => { const im = new Image(); im.src = window.__box.canvasUrl(); return im.decode().then(() => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); (window.__seen = window.__seen || []).push(g.getImageData(0, 0, c.width, c.height).data); }); }); await all(); };
    // pixels that are not what they were; an edge half a pixel off changes one by 165 at most, half of blue against the page's black
    const changed = (by = 120) => lp.evaluate(by => { const [a, b] = window.__seen.slice(-2); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > by) n++; return n; }, by);
    await go();
    await open('TVF 0 1 2\n#meta fill:#3366cc\n#meta exact:polygon\n#meta corners:-0.8 -0.25 0.8 -0.25 0.8 0.25 -0.8 0.25\n#meta radii:0 0 0.15 0\n#meta curves:3 -0.9 0.1 -0.9 -0.1\n');
    const drawn = await save();
    await seen();
    await press('bt-mode');
    if (await mode() !== 'leaves') throw new Error('it did not turn into leaves');
    await seen();
    if (await changed() > 12) throw new Error('turned into leaves it looks different: ' + await changed() + ' pixels');
    const still = await save();
    if (still.replace(/#meta leafcount:.*\n/, '') !== drawn) throw new Error('leaves nobody pushed are not saved as the shape: ' + still);
    if (await lp.evaluate(() => window.__box.button('bt-unpush'))) throw new Error('nothing was pushed and it can be taken off');
    // the leaf in the middle of the bottom edge pulled down, and those beside it with it, no corner among them (a pull reaches a seventh of the way round, and it is a fifth to the nearest)
    const [a, b] = await lp.evaluate(() => [window.__box.toPx(0, -0.25), window.__box.toPx(0, -0.35)]);
    await lp.mouse.move(a.x, a.y); await lp.mouse.down(); await lp.mouse.move(b.x, b.y, { steps: 5 }); await lp.mouse.up();
    await lp.waitForTimeout(400);
    const pushed = await save(), N = +(tag(pushed, 'leafcount') || 256), runs = (tag(pushed, 'push') || '').split(', ').map(r => r.split(' ').map(Number)), n = runs.reduce((t, r) => t + (r.length - 1) / 2, 0);
    if (!pushed.startsWith('TVF 0 1 2\n') || pushed.split('\n').some(isRow) || !(n > 0 && n < N / 3)) throw new Error('a pushed shape is not saved as its corners and the leaves pushed: ' + n + ' of ' + N + ', ' + pushed.slice(0, 300));
    for (const k of ['corners', 'radii', 'curves', 'fill']) if (tag(pushed, k) !== tag(drawn, k)) throw new Error('pushed, its ' + k + ' changed: ' + tag(pushed, k));
    const low = Math.min(...Array.from(parseTvfText(pushed).subpaths[0].leafY)); // what any other reader makes of it
    if (Math.abs(low + 0.35) > 0.01) throw new Error('its leaves as read are not where they were pulled to: ' + low);
    // back from the file, and from the autosave
    await seen();
    await open(pushed);
    if (await mode() !== 'leaves') throw new Error('a pushed shape did not open as leaves');
    if (await save() !== pushed) throw new Error('opened and saved again it is another file: ' + await save());
    await seen();
    if (await changed() > 12) throw new Error('opened it looks different: ' + await changed() + ' pixels');
    await lp.waitForTimeout(1500);
    await go();
    await all();
    if (await save() !== pushed) throw new Error('after a reload it is another file: ' + await save());
    // moved, its push goes with it
    await lp.keyboard.press('ArrowRight'); await lp.keyboard.press('ArrowUp'); await lp.waitForTimeout(300);
    const moved = await save();
    if (tag(moved, 'corners') === tag(pushed, 'corners') || tag(moved, 'push') !== tag(pushed, 'push')) throw new Error('moved, its push is another: ' + tag(moved, 'push') + ' was ' + tag(pushed, 'push'));
    // off, and back by undo
    await press('bt-unpush');
    if (tag(await save(), 'push') || tag(await save(), 'corners') !== tag(moved, 'corners')) throw new Error('the push did not come off: ' + await save());
    await lp.keyboard.press('ControlOrMeta+z'); await lp.waitForTimeout(300);
    if (await save() !== moved) throw new Error('undo did not bring the push back');
    // exact again, with its own corners, its round one and its curve, and the push a few curves between them
    await all(); await seen();
    await press('bt-mode');
    if (await mode() !== 'exact') throw new Error('it did not turn exact');
    await seen();
    if (await changed(240)) throw new Error('turned exact it looks different: ' + await changed(240) + ' pixels'); // (it is fitted to half a pixel)
    const exact = await save(), has = tag(exact, 'corners').split(' '), was = tag(moved, 'corners').split(' ');
    for (let k = 0; k < 4; k++) if (!has.some((x, i) => i % 2 === 0 && x === was[2 * k] && has[i + 1] === was[2 * k + 1])) throw new Error('made exact it lost its corner ' + k + ': ' + has);
    if (tag(exact, 'push') || has.length > 24 || !tag(exact, 'radii').split(' ').includes('0.15')) throw new Error('made exact: ' + exact);
    // a line with a corner, dashes and an arrowhead: as leaves it looks the same and saves the same
    await open('TVF 0 1 2\n#meta stroke:#cc3322\n#meta exact:line\n#meta corners:-0.9 -0.3 0.5 -0.3 0.8 0.3\n#meta dash:dash\n#meta arrows:end\n#meta width:0.03\n');
    const line = await save();
    await seen();
    await all(); await press('bt-mode');
    if (await mode() !== 'leaves') throw new Error('the line did not turn into leaves');
    await seen();
    if (await changed() > 12) throw new Error('a line turned into leaves looks different: ' + await changed() + ' pixels');
    if ((await save()).replace(/#meta leafcount:.*\n/, '') !== line) throw new Error('a line nobody pushed is not saved as itself: ' + await save());
    // without its dashes, its middle pulled down: none of it is left where it was
    await open(line.replace(/#meta dash:.*\n/, '')); await press('bt-mode');
    const red = (x, y) => lp.evaluate(async ([x, y]) => { const im = new Image(); im.src = window.__box.canvasUrl(); await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const r = document.querySelector('#cv').getBoundingClientRect(), q = window.__box.toPx(x, y), k = im.width / r.width, d = g.getImageData(Math.round((q.x - r.left) * k), Math.round((q.y - r.top) * k), 1, 1).data; return d[0] > 120 && d[2] < 90; }, [x, y]);
    const [c, d] = await lp.evaluate(() => [window.__box.toPx(-0.4, -0.3), window.__box.toPx(-0.4, -0.4)]);
    await lp.mouse.move(c.x, c.y); await lp.mouse.down(); await lp.mouse.move(d.x, d.y, { steps: 5 }); await lp.mouse.up();
    await lp.waitForTimeout(400);
    const bent = await save(), M = +(tag(bent, 'leafcount') || 256);
    await seen();
    await lp.keyboard.press('Escape'); await lp.waitForTimeout(300); // (its leaves' dots off it)
    if (await red(-0.4, -0.3) || !await red(-0.4, -0.4) || !await red(0.3, -0.3)) throw new Error('a line that was pulled is not one line where it was pulled to');
    await all();
    if (bent.split('\n').some(isRow) || tag(bent, 'exact') !== 'line' || tag(bent, 'corners') !== tag(line, 'corners') || tag(bent, 'arrows') !== 'end' || !tag(bent, 'push')) throw new Error('a pushed line is saved as ' + bent.slice(0, 300));
    const L = parseTvfText(bent).subpaths[0];
    if (L.leafX.length !== M || Array.from(L.leafX).some((x, k) => x !== L.leafX[M - 1 - k] || L.leafY[k] !== L.leafY[M - 1 - k]) || Math.abs(Math.min(...Array.from(L.leafY)) + 0.4) > 0.01) throw new Error('read, a pushed line does not run out and back where it was pulled to');
    await open(bent);
    if (await mode() !== 'leaves' || await save() !== bent) throw new Error('a pushed line opened and saved again is another file: ' + await save());
    await seen();
    if (await changed() > 12) throw new Error('opened, a pushed line looks different: ' + await changed() + ' pixels');
    // exact, it is a line still, with its corner and its ends
    await all(); await press('bt-mode'); await seen();
    if (await changed(240)) throw new Error('turned exact a pushed line looks different: ' + await changed(240) + ' pixels');
    const again = await save(), ends = tag(again, 'corners').split(' ');
    if (tag(again, 'exact') !== 'line' || tag(again, 'push') || !tag(again, 'corners').startsWith('-0.9 -0.3') || !tag(again, 'corners').endsWith(' 0.5 -0.3 0.8 0.3') || ends.length > 20) throw new Error('made exact a pushed line is ' + again);
    // and a line that a file gives by its leaves alone turns exact as a line too
    await open('TVF 32 1 2\n#meta type:curve\n#meta closed:false\n#meta ends:chord\n#meta stroke:#cc3322\n' + [i => -0.8 + 1.6 * i, i => 0.2 * Math.sin(3 * i)].map(f => '0 ' + Array.from({ length: 32 }, (_, k) => f(Math.sin((2 * k + 1) * Math.PI / 128) ** 2).toFixed(6)).join(' ')).join('\n') + '\n');
    if (await mode() !== 'leaves') throw new Error('a row of leaves did not open as leaves');
    await press('bt-mode');
    const held = await save(), at = (tag(held, 'corners') || '').split(' ').map(Number);
    if (tag(held, 'exact') !== 'line' || Math.hypot(at[0] + 0.8, at[1]) > 0.001 || Math.hypot(at.at(-2) - 0.8, at.at(-1) - 0.2 * Math.sin(3)) > 0.001 || at.length > 12) throw new Error('a line of leaves alone made exact: ' + held);
  } catch (e) {
    failures.push(`[pushed leaves] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} exact shapes: only the pushed leaves saved`);
  await lp.close();
}

/* LEAVES OF A SHAPE WITH HOLES (26 Dec 2026, Tom: "work on holes next"). A shape with holes made leaves looks the same and
   saves the same, and each hole has leaves of its own. A hole is pulled, and the outline, and the file is the one shape with
   both pulls beside its corners; it opens as it was, from the file and after a reload. It is picked, moved, copied and undone
   as one shape, a press inside a hole is not on it, and made exact it is one shape with holes again. A press inside a group
   of exact shapes leaves them exact. */
T.current = 'leaves with holes';
{
  const hp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  hp.on('pageerror', e => failures.push(`[leaves with holes] ${e.message}`));
  await hp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    const go = async () => { await hp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await hp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await hp.waitForTimeout(500); };
    const save = async () => { const [d] = await Promise.all([hp.waitForEvent('download', { timeout: 30000 }), hp.evaluate(() => document.getElementById('bSaveTvf').click())]);
      return (await readFile(await d.path(), 'utf8')).replace(/#meta source:.*\n/, ''); };
    const none = async () => { await hp.keyboard.press('Escape'); await hp.waitForTimeout(300); }, all = async () => { await none(); await hp.keyboard.press('ControlOrMeta+a'); await hp.waitForTimeout(300); };
    const open = async text => { await hp.setInputFiles('#fLoadTvf', { name: 'a.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) }); await hp.waitForTimeout(600); await all(); };
    const toggle = async () => { const b = await hp.evaluate(() => { const b = window.__box.button('bt-mode'), c = document.querySelector('#cv').getBoundingClientRect(); return b && [b.cx + c.left, b.cy + c.top]; });
      if (!b) throw new Error('nothing is picked that could be made leaves or exact'); await hp.mouse.click(...b); await hp.waitForTimeout(300); };
    const mode = () => hp.evaluate(() => window.__box.mode()), tag = (text, k) => (text.match(new RegExp('^#meta ' + k + ':(.*)$', 'm')) || [])[1], picked = async () => await mode() !== 'mixed'; // ('mixed' is nothing picked, too)
    const px = (x, y) => hp.evaluate(([x, y]) => { const p = window.__box.toPx(x, y); return [p.x, p.y]; }, [x, y]);
    const drag = async (a, b) => { await hp.mouse.move(...await px(...a)); await hp.mouse.down(); await hp.mouse.move(...await px(...b), { steps: 5 }); await hp.mouse.up(); await hp.waitForTimeout(400); };
    // the places in a row that are blue (1) or not (0), nothing picked
    const blue = async (...P) => { await none(); return hp.evaluate(async P => { const im = new Image(); im.src = window.__box.canvasUrl(); await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const r = document.querySelector('#cv').getBoundingClientRect(), k = im.width / r.width; return P.map(([x, y]) => { const q = window.__box.toPx(x, y), d = g.getImageData(Math.round((q.x - r.left) * k), Math.round((q.y - r.top) * k), 1, 1).data; return d[2] > 150 && d[0] < 100 ? 1 : 0; }).join(''); }, P); };
    await go();
    await open('TVF 0 1 2\n#meta fill:#3366cc\n#meta exact:polygon\n#meta corners:-0.8 -0.6 0.8 -0.6 0.8 0.6 -0.8 0.6\n#meta radii:0 0 0.15 0\n#meta holes:-0.6 -0.3 0 -0.3 0 0.3 -0.6 0.3 | 0.25 0 0.55 0\n#meta holecurves: | 0 0.25 0.2 0.55 0.2, 1 0.55 -0.2 0.25 -0.2\n');
    const drawn = await save(), spots = [[-0.7, 0], [-0.3, 0], [0.12, 0], [0.4, 0], [0.7, 0]];
    await toggle();
    if (await mode() !== 'leaves') throw new Error('it did not turn into leaves');
    if ((await save()).replace(/#meta leafcount:.*\n/, '') !== drawn) throw new Error('leaves nobody pushed are not saved as the shape: ' + await save());
    if (await blue(...spots) !== '10101') throw new Error('as leaves its holes are not where they were: ' + await blue(...spots));
    // a press inside a hole is not on it, one on it picks the whole of it
    await hp.mouse.click(...await px(-0.3, 0)); await hp.waitForTimeout(400);
    if (await picked()) throw new Error('a press inside a hole picked the shape');
    await hp.mouse.click(...await px(0.12, 0.1)); await hp.waitForTimeout(400);
    if (await mode() !== 'leaves') throw new Error('a press on it did not pick it');
    // the hole's bottom edge pulled down, then the outline's
    await drag([-0.3, -0.3], [-0.3, -0.45]);
    const one = await save();
    if (tag(one, 'push') || !/^\d+ .+ \| $/.test(tag(one, 'holepush') || '')) throw new Error('a pull on the first hole is saved as ' + one);
    await all(); await drag([0.4, -0.6], [0.4, -0.75]);
    const pushed = await save();
    if (!pushed.startsWith('TVF 0 1 2\n') || pushed.split('\n').some(isRow) || !tag(pushed, 'push') || tag(pushed, 'holepush') !== tag(one, 'holepush') || /next subpath/.test(pushed)) throw new Error('pulled twice it is not saved as one shape and its pushes: ' + pushed);
    for (const k of ['corners', 'radii', 'holes', 'holecurves', 'fill']) if (tag(pushed, k) !== tag(drawn, k)) throw new Error('pushed, its ' + k + ' changed: ' + tag(pushed, k));
    const pulled = [[-0.3, -0.4], [0.4, -0.7], [-0.3, 0], [0.4, 0], [0.12, 0]];
    if (await blue(...pulled) !== '01001') throw new Error('pulled it is not drawn where it was pulled to: ' + await blue(...pulled));
    // back from the file and after a reload
    await open(pushed);
    if (await mode() !== 'leaves' || await save() !== pushed || await blue(...pulled) !== '01001') throw new Error('opened and saved again it is another file: ' + await save());
    await hp.waitForTimeout(1500); await go(); await all();
    if (await save() !== pushed) throw new Error('after a reload it is another file: ' + await save());
    // moved, its pushes go with it, holes and all; copied, it is two; undone, one
    await hp.keyboard.press('ArrowRight'); await hp.waitForTimeout(300);
    const moved = await save();
    if (tag(moved, 'holes') === tag(pushed, 'holes') || tag(moved, 'holepush') !== tag(pushed, 'holepush') || tag(moved, 'push') !== tag(pushed, 'push')) throw new Error('moved, its pushes are others: ' + moved);
    await hp.keyboard.press('ControlOrMeta+c'); await hp.waitForTimeout(300); await hp.keyboard.press('ControlOrMeta+v'); await hp.waitForTimeout(500);
    const two = await save();
    if (blocksOf(two).length !== 2 || (two.match(/#meta holepush:/g) || []).length !== 2) throw new Error('copied and pasted it is not two such shapes: ' + two);
    await hp.keyboard.press('ControlOrMeta+z'); await hp.waitForTimeout(300);
    if (await save() !== moved) throw new Error('undo did not leave the one: ' + await save());
    // exact, one shape with its holes, each corner that was not pushed where it was
    await all(); await toggle();
    if (await mode() !== 'exact') throw new Error('it did not turn into one exact shape');
    const exact = await save(), H = (tag(exact, 'holes') || '').split(' | '), W = tag(moved, 'holes').split(' | ');
    if (tag(exact, 'push') || tag(exact, 'holepush') || H.length !== 2 || H[1] !== W[1] || !tag(exact, 'radii').split(' ').includes('0.15')) throw new Error('made exact: ' + exact);
    const near = pulled.map(([x, y]) => [x + (parseFloat(tag(moved, 'corners')) + 0.8), y]);
    if (await blue(...near) !== '01001') throw new Error('made exact it is drawn differently: ' + await blue(...near));
    // a press between two exact shapes of one group leaves them exact
    await open('TVF 0 1 2\n#meta fill:#3366cc\n#meta exact:polygon\n#meta corners:-0.8 -0.5 -0.2 -0.5 -0.2 0.5 -0.8 0.5\n#meta holes:-0.6 -0.2 -0.4 -0.2 -0.4 0.2 -0.6 0.2\n\n# --- next subpath ---\nTVF 0 1 2\n#meta fill:#3366cc\n#meta exact:polygon\n#meta corners:0.2 -0.5 0.8 -0.5 0.8 0.5 0.2 0.5\n');
    const pair = await save();
    await hp.evaluate(() => document.getElementById('bGroup').click()); await hp.waitForTimeout(300); await none();
    await hp.mouse.click(...await px(0, 0)); await hp.waitForTimeout(400);
    const bound = await save(), said = bound.match(/^#meta group:.*$/mg) || []; // (the same two, and that they are a group)
    if (await mode() !== 'exact' || bound.replace(/^#meta group:.*\n/mg, '') !== pair || said.join() !== '#meta group:1 =,#meta group:1') throw new Error('a press inside a group of exact shapes changed them: ' + await mode() + ', ' + bound);
  } catch (e) {
    failures.push(`[leaves with holes] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} exact shapes: leaves of a shape with holes`);
  await hp.close();
}

/* WORDS AND DONUTS IN A .tvf (26 Dec 2026, Tom: "yes, fix words and donuts next"). A donut from the library and a word are
   leaves in several rings filled as one, and a file has them as shapes with holes: the donut one, a word one a letter, a
   bullseye two. Opened, each looks as it did and is saved again the same; a mandala, whose petals cross, is the shapes that are
   seen, none crossing, and made exact it is too; a word with no holes is its leaves. */
T.current = 'words and donuts saved';
{
  const wp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  wp.on('pageerror', e => failures.push(`[words and donuts saved] ${e.message}`));
  await wp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    const go = async () => { await wp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await wp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await wp.waitForTimeout(500);
      await wp.keyboard.press('ControlOrMeta+a'); await wp.keyboard.press('Delete'); await wp.keyboard.press('Delete'); await wp.waitForTimeout(300); }; // (a group's first undoes it)
    const save = async () => { const [d] = await Promise.all([wp.waitForEvent('download', { timeout: 30000 }), wp.evaluate(() => document.getElementById('bSaveTvf').click())]);
      return (await readFile(await d.path(), 'utf8')).replace(/#meta source:.*\n/, ''); };
    const open = async text => { await wp.setInputFiles('#fLoadTvf', { name: 'a.tvf', mimeType: 'text/plain', buffer: Buffer.from(text) }); await wp.waitForTimeout(600); };
    const add = async key => { await wp.evaluate(key => { window.__strip.open('add'); document.querySelector(`#addRing .add-pick[data-shape="${key}"]`).click(); window.__strip.open(null); }, key); await wp.waitForTimeout(500); };
    const word = async text => { await wp.evaluate(() => window.dispatchEvent(new Event('tangent:edit-text'))); await wp.fill('#textPopInput', text); await wp.click('#textPopAdd'); await wp.waitForTimeout(1000); await wp.keyboard.press('Escape'); await wp.waitForTimeout(300); };
    const holes = text => blocksOf(text).map(b => { const m = b.match(/^#meta holes:(.*)$/m); return m ? m[1].split(' | ').length : 0; }).sort().join();
    // the page with nothing picked, on black (a pixel hardly there has no colour to speak of), and how many of its pixels are not what they were the last time
    const seen = async () => { await wp.keyboard.press('Escape'); await wp.waitForTimeout(300); return wp.evaluate(async () => { const im = new Image(); im.src = window.__box.canvasUrl(); await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0);
      const b = g.getImageData(0, 0, c.width, c.height).data, a = window.__seen; window.__seen = b; let n = 0; if (a) for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 160) n++; return n; }); };
    // saved, opened and saved again: the same picture and the same file. (The page's own thin line on a filled shape is not in a file: line, how many pixels it is.)
    const kept = async (what, want, line = 800) => { await seen(); const text = await save(); if (holes(text) !== want) throw new Error(`${what} is saved with ${holes(text) || 'no shape'}, not ${want} holes`);
      await open(text); const off = await seen(); if (off > line) throw new Error(`${what}, opened, differs by ${off} pixels`); if (await save() !== text) throw new Error(`${what}, saved again, is another file`); return text; };
    await go(); await add('donut');
    const donut = await kept('a donut', '1', 9000);
    if (!donut.startsWith('TVF 0 1 2\n') || !/^#meta name:donut$/m.test(donut) || donut.split('\n').some(isRow)) throw new Error('a donut is saved as ' + donut.slice(0, 200));
    await go(); await add('bullseye'); await kept('a bullseye', '1,1', 18000);
    await go(); await word('Bo'); await kept('a word', '1,2');
    await go(); await word('will');
    const plain = await kept('a word with no holes', '0,0,0,0,0');
    if (!blocksOf(plain).every(b => b.split('\n').some(isRow))) throw new Error('a word with no holes is not saved by its leaves');
    // rings that cross are the shapes that are seen, cut apart: the same picture from the file, and made exact
    await go(); await add('mandala'); await seen();
    const petals = await save();
    if (petals.split('\n').some(isRow) || !/^#meta holes:/m.test(petals) || blocksOf(petals).length > 20) throw new Error('a mandala is saved as ' + blocksOf(petals).length + ' shapes');
    await wp.keyboard.press('ControlOrMeta+a'); await wp.waitForTimeout(300);
    await wp.evaluate(() => { const b = window.__box.button('bt-mode'); window.__at = b && [b.cx, b.cy]; }); const at = await wp.evaluate(() => { const c = document.querySelector('#cv').getBoundingClientRect(); return [window.__at[0] + c.left, window.__at[1] + c.top]; });
    await wp.mouse.click(...at); await wp.waitForFunction(() => /now exact/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
    const exact = await seen(), held = await save();
    await open(held); await seen(); await open(petals); const opened = await seen(); // (neither with the page's thin line)
    if (exact > 40000 || opened > 6000) throw new Error(`a mandala made exact differs by ${exact} pixels, and opened by ${opened} from that`);
  } catch (e) {
    failures.push(`[words and donuts saved] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} exact shapes: words and donuts saved with their holes`);
  await wp.close();
}

/* Combining exact shapes, their line style, and push and pull. Two overlapping squares drawn
   with the shape tool: union, subtract and intersect each give one exact shape of the right area
   (exact: its corners are the squares' own and their crossings), undo brings the two back; a
   square subtracted from inside another leaves one shape with a hole, which the SVG, a .tvf and
   copy and paste all keep; two apart have nothing in common. A dashed outline exports with a dash array and an open line's arrowheads as filled
   paths. Pressing a square's edge and pulling puts a smooth bump in it. A click in a frame's hole selects nothing; aligning goes by the
   outline as drawn (round corners included); a word made exact is a shape a letter with its
   counters as holes (read from the font where it can be fetched). A hole's corners drag, add and
   remove like the outline's. The corner strip rounds, smooths and
   sharpens every corner at once. Curve edges survive a cut, a split and a .tvf; the pen draws
   curves and a smooth corner's handles stay in line. */
T.current = 'combining exact shapes';
{
  const xp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  xp.on('pageerror', e => failures.push(`[combining exact shapes] ${e.message}`));
  await xp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await xp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await xp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const box = await xp.locator('#cv').boundingBox();
    const P = (x, y) => [box.x + x, box.y + y];
    const status = () => xp.evaluate(() => document.getElementById('status').textContent);
    const fresh = async () => {
      await xp.mouse.click(...P(20, 780));
      // (a click on the empty drawing puts the foot away since 6 Dec, A CLICK ON THE EMPTY DRAWING DOES IT; this click is only to give the
      //  canvas the keys, so the foot is brought back, or the selection's tiles below are not there to press)
      await xp.evaluate(() => window.__foot && window.__foot.set(false));
      await xp.keyboard.press('ControlOrMeta+a');
      await xp.keyboard.press('Delete');
      await xp.keyboard.press('Delete'); // a group's first Delete ungroups it; the second removes the shapes
      await xp.keyboard.press('Escape');
      await xp.waitForTimeout(150);
    };
    const rect = async (x0, y0, x1, y1) => {
      await xp.evaluate(() => window.__strip.open('shape')); // the shape tool, which stays on
      await xp.mouse.move(...P(x0, y0));
      await xp.mouse.down();
      await xp.mouse.move(...P(x1, y1), { steps: 5 });
      await xp.mouse.up();
    await xp.evaluate(() => window.__strip.open(null)); // …so it is put away
      await xp.waitForTimeout(200);
    };
    const press = async name => {
      const bt = await xp.evaluate(n => window.__box.button(n), name);
      if (!bt) throw new Error('no ' + name + ' button');
      await xp.mouse.click(...P(bt.cx, bt.cy));
      await xp.waitForTimeout(300);
    };
    const shapes = () => xp.evaluate(() => window.__box.shapes());
    await fresh();
    await rect(150, 300, 350, 500);
    await rect(250, 400, 450, 600);
    await xp.evaluate(() => window.__box.select([0, 1]));
    const two = await shapes();
    if (two.length !== 2 || !two.every(q => q && q.exact && q.n === 4)) throw new Error('two exact squares: ' + JSON.stringify(two));
    const A = two[0].area, Q = A / 4; // they overlap by a quarter
    for (const [name, n, area] of [['bt-union', 8, 2 * A - Q], ['bt-subtract', 6, A - Q], ['bt-intersect', 4, Q]]) {
      await press(name);
      const r = await shapes();
      if (r.length !== 1 || !r[0].exact || r[0].n !== n || Math.abs(r[0].area - area) > 1e-6 * A)
        throw new Error(name + ': ' + JSON.stringify(r) + ', expected ' + n + ' corners and area ' + area);
      await xp.keyboard.press('ControlOrMeta+z');
      await xp.waitForTimeout(250);
      if ((await xp.evaluate(() => window.__lazy.held())) !== 2) throw new Error('undo did not bring the two squares back after ' + name);
      await xp.evaluate(() => window.__box.select([0, 1]));
    }
    await fresh();
    await rect(150, 300, 450, 600);
    await rect(250, 400, 350, 500);
    await xp.evaluate(() => window.__box.select([0, 1]));
    await press('bt-subtract');
    // HOLES: one shape, its hole the inner square, carried through the SVG, a .tvf and a paste
    const fr = await shapes();
    if (fr.length !== 1 || fr[0].n !== 4 || fr[0].holes.length !== 1 || fr[0].holes[0].n !== 4 || Math.abs(fr[0].holes[0].area * 9 - fr[0].area) > 1e-6 * fr[0].area)
      throw new Error('a square from a square: ' + JSON.stringify(fr));
    const [hdl] = await Promise.all([xp.waitForEvent('download', { timeout: 30000 }), xp.evaluate(() => document.getElementById('bExportSvg').click())]);
    const hsvg = await readFile(await hdl.path(), 'utf8');
    if (!(hsvg.match(/<path d="[^"]*"/g) || []).some(d => (d.match(/M/g) || []).length === 2)) throw new Error('the frame did not export as one path of two rings');
    const [htl] = await Promise.all([xp.waitForEvent('download', { timeout: 30000 }), xp.evaluate(() => document.getElementById('bSaveTvf').click())]);
    const htvf = await readFile(await htl.path(), 'utf8');
    if (!/#meta holes:/.test(htvf)) throw new Error('the .tvf does not carry the hole');
    await xp.setInputFiles('#fLoadTvf', { name: 'frame.tvf', mimeType: 'text/plain', buffer: Buffer.from(htvf) });
    await xp.waitForTimeout(800);
    await xp.evaluate(() => window.__box.select([0]));
    const fr2 = await shapes();
    if (fr2.length !== 1 || fr2[0].holes.length !== 1 || Math.abs(fr2[0].holes[0].area * 9 - fr2[0].area) > 1e-6 * fr2[0].area) throw new Error('the frame came back from its .tvf as ' + JSON.stringify(fr2));
    await xp.keyboard.press('ControlOrMeta+c');
    // the copy's .tvf reaches the system clipboard a moment later; pasted before then, an
    // earlier step's .tvf would come back instead
    await xp.waitForFunction(() => /to the clipboard|clipboard/.test(document.getElementById('status').textContent), null, { timeout: 5000 }).catch(() => {});
    await xp.waitForTimeout(500);
    await xp.keyboard.press('ControlOrMeta+v');
    await xp.waitForTimeout(300);
    const fr3 = await shapes();
    if (fr3.length !== 1 || fr3[0].holes.length !== 1 || (await xp.evaluate(() => window.__lazy.held())) !== 2) throw new Error('copy and paste lost the hole: ' + JSON.stringify(fr3));
    await fresh();
    await rect(100, 300, 200, 400);
    await rect(300, 300, 400, 400);
    await xp.evaluate(() => window.__box.select([0, 1]));
    await press('bt-intersect');
    if ((await xp.evaluate(() => window.__box.count())) !== 2) throw new Error('intersecting shapes apart removed them');
    // line style: a dashed square, an open line with arrowheads at both ends
    await xp.evaluate(() => window.__box.select([0]));
    // the stroke is the line tool's since 14 Nov 2026 (Tom: "1 2"): Dashed in its strip dashes what is selected
    await xp.click('#bArrows');
    await xp.click('.add-strip [data-mode="arrows"] [aria-label="Dashed"]');
    await xp.evaluate(() => window.__strip.open(null));
    await xp.waitForTimeout(200);
    await xp.evaluate(() => document.getElementById('bDrawLine').click()); // the pen, off the bar since 14 Nov 2026
    await xp.mouse.click(...P(500, 650));
    await xp.keyboard.down('Shift');
    await xp.mouse.dblclick(...P(800, 500));
    await xp.keyboard.up('Shift');
    await xp.waitForTimeout(300);
    await xp.evaluate(() => window.__box.select([2]));
    // arrows are the top bar's since 14 Nov 2026 (Tom: "move the arrows to the main tool bar and show the arrows on
    // bottom"): the button turns the strip to the four choices, and "at both ends" is pressed there
    await xp.click('#bArrows');
    await xp.click('.add-strip [data-mode="arrows"] [data-arrows="2"]');
    await xp.waitForTimeout(300);
    if (!(await xp.evaluate(() => document.querySelector('.add-strip [data-mode="arrows"] [data-arrows="2"]').classList.contains('on'))))
      throw new Error('the strip does not show "at both ends" as the line\'s arrows');
    const [dl] = await Promise.all([xp.waitForEvent('download', { timeout: 30000 }), xp.evaluate(() => document.getElementById('bExportSvg').click())]);
    const svg = await readFile(await dl.path(), 'utf8');
    if (!/stroke-dasharray="/.test(svg)) throw new Error('the dashed square exported without a dash array');
    const heads = (svg.match(/<path d="M[^"]*Z" fill="[^"]*" stroke="none"/g) || []).map(h => h.match(/-?[\d.]+/g).slice(0, 6).map(Number));
    if (heads.length !== 2) throw new Error('the line did not export two arrowheads');
    // the line ends half-way back under each, on its middle
    const ran = [...svg.matchAll(/<path d="(M[^"Z]*)"/g)].map(m => m[1].match(/-?[\d.]+/g).map(Number)).pop();
    for (const [x, y, a, b, c, d] of heads) if (!(Math.min(...[[ran[0], ran[1]], ran.slice(-2)].map(q => Math.hypot(q[0] - (x + (a + c) / 2) / 2, q[1] - (y + (b + d) / 2) / 2))) < 0.1)) throw new Error('the line does not end under its head: ' + [ran, heads].join(' | '));
    // push and pull: press the middle of a square's top edge and pull it up, a corner below having been moved by itself (a square is resized: A BOX IS RESIZED BY ITS CORNERS)
    await fresh();
    await rect(150, 300, 350, 500);
    await xp.evaluate(() => window.__box.select([0]));
    await xp.waitForTimeout(150);
    const c0 = await xp.evaluate(() => window.__box.corners());
    const top = Math.min(...c0.pts.map(q => q.y)), xs = c0.pts.map(q => q.x);
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2 - 30; // off the edge's ring
    const low = c0.pts.reduce((a, q) => q.x + q.y > a.x + a.y ? q : a);
    await xp.mouse.click(...P(low.x, low.y));
    await xp.mouse.move(...P(low.x, low.y));
    await xp.mouse.down();
    await xp.mouse.move(...P(low.x + 40, low.y + 25), { steps: 4 });
    await xp.mouse.up();
    await xp.waitForTimeout(150);
    await xp.mouse.move(...P(mx, top));
    await xp.mouse.down();
    await xp.mouse.move(...P(mx, top - 50), { steps: 6 });
    await xp.mouse.up();
    await xp.waitForTimeout(300);
    const c1 = await xp.evaluate(() => window.__box.corners());
    if (!c1 || c1.pts.length !== 5 || !c1.smooth || !c1.smooth.some(v => v) || !(Math.min(...c1.pts.map(q => q.y)) < top - 20))
      throw new Error('push and pull: ' + JSON.stringify(c1 && { n: c1.pts.length, smooth: c1.smooth }));
    // A CLICK IN A HOLE: the ring's hole is empty, its band is the shape
    await fresh();
    await rect(150, 300, 450, 600);
    await rect(250, 400, 350, 500);
    await xp.evaluate(() => window.__box.select([0, 1]));
    await press('bt-subtract');
    await xp.mouse.click(...P(20, 780));
    await xp.waitForTimeout(200);
    await xp.mouse.click(...P(300, 450)); // the middle of the hole
    await xp.waitForTimeout(250);
    if ((await shapes()).length) throw new Error('a click in a hole selected the shape round it');
    await xp.mouse.click(...P(200, 450)); // the band
    await xp.waitForTimeout(250);
    if ((await shapes()).length !== 1) throw new Error('a click on the band did not select the shape');
    // ALIGN on the drawn outline: a circle (a square rounded by half its side) and a rounded
    // hexagon aligned to a square's top all touch the same line, and stay exact
    await fresh();
    await rect(150, 250, 300, 400);
    await xp.evaluate(() => window.__strip.open('shape')); // the shape tool, which stays on
    await xp.click('.add-strip [data-mode="shape"] [aria-label="Hexagon"]'); // the shapes are the strip's tiles (14 Nov 2026)
    await xp.evaluate(() => { const r = document.getElementById('stRound'); r.value = 0.2; r.dispatchEvent(new Event('input')); });
    await xp.mouse.move(...P(700, 300));
    await xp.mouse.down();
    await xp.mouse.move(...P(780, 220), { steps: 5 });
    await xp.mouse.up();
    // (the tool stays on since 14 Nov 2026: no second press)
    await xp.click('.add-strip [data-mode="shape"] [aria-label="Rectangle"]');
    await xp.evaluate(() => { const r = document.getElementById('stRound'); r.value = 0; r.dispatchEvent(new Event('input')); });
    await xp.mouse.move(...P(1, 1));
    await xp.keyboard.press('Escape');
    await xp.evaluate(() => window.__box.select([0, 1]));
    await xp.click('#bAlign');
    await xp.click('.add-strip [data-mode="align"] .strip-tile[aria-label="align top edges"]');
    await xp.click('#bAlign');
    await xp.waitForTimeout(250);
    await xp.evaluate(() => window.__box.select([0, 1]));
    const tops = (await shapes()).map(q => q.box[3]);
    if (tops.length !== 2 || Math.abs(tops[0] - tops[1]) > 1e-9) throw new Error('aligned tops: ' + JSON.stringify(tops));
    const hexR = (await shapes())[1];
    if (!hexR.round) throw new Error('the rounded hexagon lost its rounding');
    if ((await xp.evaluate(() => window.__lazy.held())) !== 2) throw new Error('aligning converted a shape');
    // TEXT TO EXACT SHAPES: a word made exact is a shape a letter, its counters holes
    await fresh();
    await xp.evaluate(() => window.dispatchEvent(new Event('tangent:edit-text'))); // the popover (Text is the strip's tool since 14 Nov 2026)
    await xp.fill('#textPopInput', 'Bo');
    await xp.click('#textPopAdd');
    await xp.waitForTimeout(1000);
    await xp.keyboard.press('Escape');
    const nText = await xp.evaluate(() => window.__box.count());
    if (nText < 4) throw new Error('the text tool traced ' + nText + ' contours for "Bo"');
    await xp.evaluate(n => window.__box.select(Array.from({ length: n }, (_, i) => i)), nText);
    await press('bt-mode');
    await xp.waitForFunction(() => /now exact/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
    await xp.evaluate(() => window.__box.select(Array.from({ length: window.__box.count() }, (_, i) => i)));
    const letters = await shapes();
    const holes = letters.map(q => q && q.holes.length).sort();
    if (letters.length !== 2 || !letters.every(q => q && q.exact) || holes.join() !== '1,2') throw new Error('"Bo" made exact: ' + JSON.stringify(letters.map(q => q && { n: q.n, holes: q.holes.length })));
    // EXACT TEXT FROM THE FONT: in a family whose file the page can fetch (a web font), the
    // letters come from the font's outlines, and the status line says so
    await fresh();
    await xp.evaluate(() => window.dispatchEvent(new Event('tangent:edit-text'))); // the popover (Text is the strip's tool since 14 Nov 2026)
    const fams = await xp.evaluate(() => Array.from(document.getElementById('textPopFont').options, o => o.value));
    const fam = ['Inter', 'DM Mono', 'Roboto', 'DM Serif Display'].find(f => fams.includes(f));
    if (fam) {
      await xp.selectOption('#textPopFont', fam);
      await xp.fill('#textPopInput', 'Bo');
      await xp.click('#textPopAdd');
      await xp.waitForTimeout(1000);
      await xp.keyboard.press('Escape');
      const nf = await xp.evaluate(() => window.__box.count());
      await xp.evaluate(n => window.__box.select(Array.from({ length: n }, (_, i) => i)), nf);
      await press('bt-mode');
      await xp.waitForFunction(() => /now exact/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
      const st = await xp.evaluate(() => document.getElementById('status').textContent);
      if (!/from the font/.test(st)) throw new Error('"Bo" in ' + fam + ' was not read from the font: ' + st.slice(0, 120));
      await xp.evaluate(() => window.__box.select(Array.from({ length: window.__box.count() }, (_, i) => i)));
      const fl = (await shapes()).map(q => q && q.holes.length).sort();
      if (fl.join() !== '1,2') throw new Error('"Bo" from the font: ' + JSON.stringify(fl));
      if (!(await shapes()).every(q => q && q.curves > 0)) throw new Error('"Bo" from the font holds no curve edges');
    } else
      console.log('     (no web font among ' + fams.join(', ') + '; the font path was not tried)');
    await xp.keyboard.press('Escape');
    // HOLE CORNERS: drag one, add one from a hole edge's ring, remove one; a three-corner hole
    // losing a corner is filled
    await fresh();
    await rect(150, 300, 450, 600);
    await rect(250, 400, 350, 500);
    await xp.evaluate(() => window.__box.select([0, 1]));
    await press('bt-subtract');
    await xp.evaluate(() => window.__box.select([0]));
    await xp.waitForTimeout(150);
    let hc = await xp.evaluate(() => window.__box.corners());
    if (!hc || hc.holes.length !== 1 || hc.holes[0].pts.length !== 4) throw new Error('no hole corners on the frame');
    const h0 = hc.holes[0].pts[0];
    await xp.mouse.move(...P(h0.x, h0.y));
    await xp.mouse.down();
    await xp.mouse.move(...P(h0.x + 20, h0.y + 15), { steps: 4 });
    await xp.mouse.up();
    await xp.waitForTimeout(200);
    hc = await xp.evaluate(() => window.__box.corners());
    const h0b = hc.holes[0].pts[0];
    if (Math.abs(h0b.x - h0.x - 20) > 1 || Math.abs(h0b.y - h0.y - 15) > 1 || hc.pts.length !== 4) throw new Error('a hole corner dragged: ' + JSON.stringify(h0b));
    const hm = hc.holes[0].mids[1];
    await xp.mouse.move(...P(hm.x, hm.y));
    await xp.mouse.down();
    await xp.mouse.move(...P(hm.x - 10, hm.y + 20), { steps: 4 });
    await xp.mouse.up();
    await xp.waitForTimeout(200);
    if ((await xp.evaluate(() => window.__box.corners())).holes[0].pts.length !== 5) throw new Error('a hole corner was not added');
    await xp.keyboard.press('Delete');
    await xp.waitForTimeout(200);
    for (let q = 0; q < 2; q++) {
      const hp = (await xp.evaluate(() => window.__box.corners())).holes[0].pts[0];
      await xp.mouse.dblclick(...P(hp.x, hp.y));
      await xp.waitForTimeout(250);
    }
    if ((await xp.evaluate(() => window.__box.corners())).holes.length !== 0) throw new Error('the three-corner hole was not filled');
    // CURVE EDGES: a circle (a square rounded by half its side) with a square taken off it down
    // its middle is a half holding pieces of its arcs as curve edges; a corner put in on a curve
    // edge cuts the curve there and changes nothing drawn; a .tvf keeps the curves
    await fresh();
    await xp.evaluate(() => window.__strip.open('shape')); // the shape tool, which stays on
    await xp.locator('#stRound').fill('0.5');
    await xp.mouse.move(...P(400, 300));
    await xp.mouse.down();
    await xp.mouse.move(...P(600, 500), { steps: 5 });
    await xp.mouse.up();
    await xp.evaluate(() => window.__strip.open(null)); // …so it is put away
    await xp.evaluate(() => { const r = document.getElementById('stRound'); r.value = 0; r.dispatchEvent(new Event('input')); });
    await xp.waitForTimeout(200);
    await xp.evaluate(() => window.__box.select([0]));
    const disc = (await shapes())[0].drawn;
    await rect(500, 250, 700, 550);
    await xp.evaluate(() => window.__box.select([0, 1]));
    await press('bt-subtract');
    await xp.evaluate(() => window.__box.select([0]));
    const ch = await shapes();
    if (ch.length !== 1 || !(ch[0].curves > 0) || Math.abs(ch[0].drawn - disc / 2) > 0.01 * disc) throw new Error('a circle cut: ' + JSON.stringify(ch.map(q => [q.n, q.curves, q.drawn])) + ' of ' + disc);
    await xp.waitForTimeout(150);
    const half0 = (await shapes())[0];
    const cmid = (await xp.evaluate(() => window.__box.corners())).mids;
    // the ring with the most curve under it: the one farthest from the cut's straight edge is
    // on an arc piece; take each ring in turn until one adds a curve edge
    let split = null;
    for (const m of cmid) {
      await xp.mouse.move(...P(m.x, m.y));
      await xp.mouse.down();
      await xp.mouse.up();
      await xp.waitForTimeout(150);
      const q = (await shapes())[0];
      if (q.curves === half0.curves + 1) { split = q; break; }
      await xp.keyboard.press('ControlOrMeta+z');
      await xp.waitForTimeout(150);
      await xp.evaluate(() => window.__box.select([0]));
    }
    if (!split || split.n !== half0.n + 1 || Math.abs(split.drawn - half0.drawn) > 1e-3 * half0.drawn /* the area is measured in samples, sixteen an edge, so splitting a quarter circle alone moves it 0.06% */) throw new Error('a corner put in on a curve edge: ' + JSON.stringify(split) + ' from ' + JSON.stringify(half0));
    const [ctl] = await Promise.all([xp.waitForEvent('download', { timeout: 30000 }), xp.evaluate(() => document.getElementById('bSaveTvf').click())]);
    const ctvf = await readFile(await ctl.path(), 'utf8');
    if (!/#meta curves:/.test(ctvf)) throw new Error('the .tvf does not carry the curve edges');
    await xp.setInputFiles('#fLoadTvf', { name: 'half.tvf', mimeType: 'text/plain', buffer: Buffer.from(ctvf) });
    await xp.waitForTimeout(800);
    await xp.evaluate(() => window.__box.select([0]));
    const back = await shapes();
    if (back.length !== 1 || back.some(q => !(q.curves > 0))) throw new Error('the curve edges came back from the .tvf as ' + JSON.stringify(back.map(q => q && q.curves)));
    // CURVE HANDLES: the line pen's point pressed and pulled makes a smooth point with curves
    // either side; picked, it shows both handles; one dragged swings the other opposite at its
    // own length; with Alt the corner goes sharp
    await fresh();
    await xp.evaluate(() => document.getElementById('bDrawLine').click()); // the pen, off the bar since 14 Nov 2026
    await xp.mouse.click(...P(400, 500));
    await xp.mouse.move(...P(600, 500));
    await xp.mouse.down();
    await xp.mouse.move(...P(650, 400), { steps: 6 });
    await xp.mouse.up();
    await xp.mouse.click(...P(500, 300));
    await xp.mouse.click(...P(401, 501));
    await xp.waitForTimeout(300);
    await xp.evaluate(() => window.__box.select([0]));
    await xp.waitForTimeout(150);
    let pc = await xp.evaluate(() => window.__box.corners());
    const penShape = (await shapes())[0];
    if (!penShape || penShape.curves !== 2 || !pc.smooth || pc.smooth[1] !== 1) throw new Error('the pen\'s pulled point: ' + JSON.stringify({ curves: penShape && penShape.curves, smooth: pc.smooth }));
    await xp.mouse.click(...P(pc.pts[1].x, pc.pts[1].y));
    await xp.waitForTimeout(200);
    pc = await xp.evaluate(() => window.__box.corners());
    if (pc.handles.length !== 2) throw new Error('a smooth point picked shows ' + pc.handles.length + ' handles');
    const hOut = pc.handles.find(q => q.which === 'out'),
      cpt = pc.pts[1];
    await xp.mouse.move(...P(hOut.x, hOut.y));
    await xp.mouse.down();
    await xp.mouse.move(...P(hOut.x + 40, hOut.y + 30), { steps: 5 });
    await xp.mouse.up();
    await xp.waitForTimeout(200);
    pc = await xp.evaluate(() => window.__box.corners());
    const ho2 = pc.handles.find(q => q.which === 'out'),
      hi2 = pc.handles.find(q => q.which === 'in');
    const vo = [ho2.x - cpt.x, ho2.y - cpt.y],
      vi = [hi2.x - cpt.x, hi2.y - cpt.y];
    const cross = vo[0] * vi[1] - vo[1] * vi[0],
      dot = vo[0] * vi[0] + vo[1] * vi[1];
    if (Math.abs(ho2.x - hOut.x - 40) > 1.5 || Math.abs(cross) > 2 * Math.hypot(...vo) || dot >= 0) throw new Error('a smooth point\'s handles did not stay in line: ' + JSON.stringify({ vo, vi }));
    await xp.keyboard.down('Alt');
    await xp.mouse.move(...P(hi2.x, hi2.y));
    await xp.mouse.down();
    await xp.mouse.move(...P(hi2.x - 30, hi2.y + 40), { steps: 5 });
    await xp.mouse.up();
    await xp.keyboard.up('Alt');
    await xp.waitForTimeout(200);
    pc = await xp.evaluate(() => window.__box.corners());
    if (pc.smooth && pc.smooth[1]) throw new Error('Alt on a handle did not make the corner sharp');
    const ho3 = pc.handles.find(q => q.which === 'out');
    if (Math.hypot(ho3.x - ho2.x, ho3.y - ho2.y) > 1) throw new Error('Alt moved the other handle too');
    // CORNERS, ALL AT ONCE: a square's corners all rounded by the radius, then all smooth,
    // then all sharp
    await fresh();
    await rect(150, 300, 350, 500);
    await xp.evaluate(() => window.__box.select([0]));
    await press('bt-roundoff'); // Round opens the corners panel on an exact shape (Corners merged into it, 14 Nov 2026)
    await xp.fill('#ctR', '0.05');
    await xp.click('#ctRound');
    let cq = (await shapes())[0];
    if (!cq.round || cq.round.length !== 4 || cq.round.some(v => Math.abs(v - 0.05) > 1e-9)) throw new Error('round all: ' + JSON.stringify(cq.round));
    await xp.click('#ctSmooth');
    cq = (await shapes())[0];
    if (!cq.smooth || cq.round) throw new Error('all smooth: ' + JSON.stringify(cq));
    await xp.click('#ctSharp');
    cq = (await shapes())[0];
    if (cq.smooth || cq.round || cq.n !== 4) throw new Error('all sharp: ' + JSON.stringify(cq));
    await xp.click('#ctClose');
  } catch (e){
    failures.push(`[combining exact shapes] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} exact shapes: combining, line style, push and pull`);
  await xp.close();
}

/* THE PAPER (30 Dec 2026, Tom: "yes, merge 273 and add the white paper next"). A file whose lines and words are dark opens on white, one whose are white
   on dark, and one that brings its own page, or shows on either, leaves the paper as it was; the plate behind a word is nobody's loss, nor is a white
   line under a black one. The status line says when it changes, and the lit tile goes with it. What is pasted into a drawing does not change it. A tile sets
   it by hand, with no step to undo, and a reload keeps it. A picture has the paper in it, a clear one has none, and a link opens on the one it was made on. The gold outline, for a shape
   that would be lost, goes by the paper too. */
T.current = 'the paper';
{
  const before = failures.length, ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } }), dp = await ctx.newPage();
  dp.on('pageerror', e => failures.push(`[the paper] ${e.message}`)); await dp.route(/fonts\.g/, r => r.abort());
  const svg = s => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">${s}</svg>`,
    ready = async () => { await dp.waitForSelector('#cv', { state: 'visible', timeout: 60000 }); await dp.waitForFunction(() => window.__box && window.__lab, null, { timeout: 60000 }); await dp.waitForTimeout(400); },
    // the ground in the corner of the page, the lit paper, and whether the editor's own outline is on any shape
    seen = () => dp.evaluate(() => { const c = document.getElementById('cv'), g = c.getContext('2d').getImageData(3, c.height - 3, 1, 1).data[0], t = document.querySelector('.add-strip .controls[data-mode="grid"] [data-paper].on');
      return [g > 250 ? 'white' : g < 12 ? 'dark' : g, t ? t.dataset.paper : '-', window.__lab.state.subpaths.some(s => s.fill && !s.stroke && s.lineWidth == null) ? 'gold' : '-'].join(' '); }),
    is = async (what, want) => { const got = await seen(); if (got !== want) throw new Error(`${what}: ${got}, not ${want}`); };
  try {
    await dp.goto(new URL('draw.html', base).href, { waitUntil: 'load' }); await ready();
    await dp.click('#bGrid'); await dp.waitForSelector('.add-strip [data-mode="grid"] [data-paper].on');
    const pale = '<path d="M20 20H120V80H20Z" fill="#ececff"/><path d="M50 40H90V60H50Z" fill="#222222"/>', line = '<path d="M120 50H300" stroke="#333333"/>', word = '<path d="M310 40H380V60H310Z" fill="#000000"/>';
    await opened(dp, '#fLoad', 'a.svg', svg('<path d="M0 0H400V300H0Z" fill="#ffffff"/>' + pale + line + word)); await is('a file with a page of its own', 'dark dark -');
    await opened(dp, '#fLoad', 'a.svg', svg(pale + line + word)); await is('dark lines and words', 'white white -');
    if (!/, on white paper/.test(await dp.evaluate(() => window.__flashLog.join('\n')))) throw new Error('nothing says it is on white paper');
    await opened(dp, '#fLoad', 'a.svg', svg('<path d="M20 20H120V80H20Z" fill="#cc2200"/>')); await is('a red box', 'white white -');
    await dp.evaluate(() => window.__lab.pasteTvfShapes('#tvf v1\n#shape a\n#meta fill:#ffffff\n#meta exact:M-0.2 -0.2L0.2 -0.2L0.2 0.2L-0.2 0.2Z\n')); await is('something white pasted', 'white white ' + (await seen()).split(' ')[2]);
    await opened(dp, '#fLoad', 'a.svg', svg('<path d="M20 20H120V80H20Z" fill="#ffffff"/><path d="M120 50H300" stroke="#dddddd"/>')); await is('white lines', 'dark dark -');
    // (31 Dec 2026) black lines and words go before what a white page hides as well, and a tie is white; more white words than black ones are for the dark
    const dots = (n, c) => Array.from({ length: n }, (_, i) => `<circle cx="${20 + 20 * i}" cy="150" r="2" fill="${c}"/>`).join(''), says = (y, c, w) => `<text x="20" y="${y}" font-size="20" fill="${c}">${w}</text>`,
      halo = '<path d="M20 200H380" fill="none" stroke="#ffffff" stroke-width="5" stroke-opacity=".7"/><path d="M20 200H380" fill="none" stroke="#000000" stroke-width="2"/>',
      faint = c => '<path d="M20 230H380" fill="none" stroke="' + c + '" stroke-opacity=".05"/>';
    for (const [what, inside, want] of [['a black line over a white one', halo, 'white'], ['white words, and a black one', says(40, '#ffffff', 'one') + says(80, '#ffffff', 'two') + says(120, '#000000', 'six'), 'dark'], ['a black line among white dots', line + dots(18, '#ffffff'), 'white'],
      ['white words and lines too faint for either', says(40, '#ffffff', 'one') + faint('#808080') + faint('#707070'), 'dark'], ['black words among white dots', says(40, '#000000', 'one') + dots(18, '#ffffff'), 'white'],
      ['a black shape beside a yellow one', '<path d="M0 0H40V40H0Z" fill="#ffcc00"/><path d="M50 10H90V30H50Z"/>', 'white']]) {
      await opened(dp, '#fLoad', 'a.svg', svg(inside)); const got = (await seen()).split(' ')[0]; if (got !== want) throw new Error(`${what}: on ${got} paper, not ${want}`); }
    await opened(dp, '#fLoad', 'a.svg', svg('<path d="M120 50H300" stroke="#dddddd"/>'));
    // by hand; a picture, a clear one, and a link
    const undo = () => dp.evaluate(() => document.getElementById('bUndo').disabled), u = await undo();
    await opened(dp, '#fLoad', 'a.svg', svg(line + word));
    const pic = async clear => { await dp.evaluate(c => { document.getElementById('tPngTransparent').checked = c; }, clear); const [dl] = await Promise.all([dp.waitForEvent('download', { timeout: 30000 }), dp.evaluate(() => document.getElementById('bExportPng').click())]);
      return dp.evaluate(async b => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return [...g.getImageData(1, 1, 1, 1).data].join(); }, (await readFile(await dl.path())).toString('base64')); };
    const link = () => dp.evaluate(async () => (await window.__sceneShare()).link), links = [await link()];
    if (await pic(false) !== '255,255,255,255' || await pic(true) !== '0,0,0,0') throw new Error('a picture has ' + await pic(false) + ' behind it, and a clear one ' + await pic(true));
    await dp.click('.add-strip [data-mode="grid"] [data-paper="dark"]'); await dp.waitForTimeout(300); await is('dark, by hand', 'dark dark -'); links.push(await link());
    if (await pic(false) !== '8,8,10,255') throw new Error('on dark paper a picture has ' + await pic(false) + ' behind it');
    await dp.click('.add-strip [data-mode="grid"] [data-paper="white"]'); await dp.waitForTimeout(300); await is('white, by hand', 'white white -');
    if (await undo() !== u) throw new Error('the paper is a step to undo');
    await dp.waitForTimeout(1500); await dp.reload({ waitUntil: 'load' }); await ready(); await dp.click('#bGrid'); await dp.waitForSelector('.add-strip [data-mode="grid"] [data-paper].on'); await is('after a reload', 'white white -');
    for (const [i, want] of ['white', 'dark'].entries()) {
      await dp.goto('about:blank'); await dp.goto(links[i].replace(/#/, '?embed=1#').replace(/^[^?]*/, new URL('draw.html', base).href), { waitUntil: 'load' }); await dp.waitForFunction(() => window.__lab && window.__lab.state.subpaths.length === 2, null, { timeout: 60000 }); await dp.waitForTimeout(300);
      await is('a link made on ' + want + ' paper', want + ' - -');
    }
  } catch (e){
    failures.push(`[the paper] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a file opens on the paper it is for, and the paper is saved and in a picture`);
  await ctx.close();
}

await T.finish();
