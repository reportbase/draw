// Smoke test, part "gallery": the gallery: every page walked, the checks of single pages, the copies, the front page, the papers and the links into them.
//
//   node tests/gallery.mjs            this part alone (QUICK=1, ONLY='a|b', BASE_URL and SETTLE_MS as for npm test)
//   npm test                         every part, by tests/smoke.mjs
//
// Cut from tests/smoke.mjs (12 Nov 2026) as it stood: the checks and their comments are unchanged. What every
// part needs (the server, the browser, step, the failures and how a run ends) is tests/harness.mjs.

import { begin, ROOT, QUICK, readFile, readdir, join, galleries, CHART_PAGES, shapePages } from './harness.mjs';

const T = await begin('gallery');
const { base, browser, failures, step } = T;

/* The gallery pages: each must load without an uncaught error, and its first
   tile's edit button must produce a link that this editor opens. window.open is
   stubbed so the link can be followed here, in a page of our own. */
// Pages with their own tile code: the chart pages draw a measurement per tile rather than a
// list of loops, the bench is numbered steps, heard plays its tiles, and the loop and
// composed animate. No spectrum strip on any of them. Everything else is a shape page.
for (const g of QUICK ? galleries.filter(g => g === 'snowflakes.html' || g === 'spiral.html') : galleries){
  T.current = 'gallery/' + g;
  const gp = await browser.newPage();
  gp.on('pageerror', e => failures.push(`[gallery/${g}] ${e.message}`));
  await gp.addInitScript(() => { window.__links = []; window.open = u => { window.__links.push(u); return null; }; });
  const before = failures.length;
  try {
    await gp.goto(new URL('gallery/' + g, base).href, { waitUntil: 'load' });
    // styled by gallery/style.css: the slate ground, not the browser's white
    const bg = await gp.evaluate(() => getComputedStyle(document.body).backgroundColor);
    if (bg !== 'rgb(12, 15, 22)') throw new Error('style.css did not apply (body is ' + bg + ')');
    // A chart page draws (and decides which tiles hold a curve) as tiles scroll in, and
    // every measurement on it runs in the tab; scroll it all past, so they all run here,
    // and catch any report that threw.
    if (CHART_PAGES.has(g)) {
      const threw = await gp.evaluate(async () => {
        for (const t of document.querySelectorAll('.tile, .step')) { t.scrollIntoView(); await new Promise(r => setTimeout(r, 120)); }
        await new Promise(r => setTimeout(r, 1500));
        return [...document.querySelectorAll('.tile, .step')].filter(t => /this measurement threw|^error:/.test(
          (t.querySelector('.report')?.textContent || '') + (t.querySelector('code.src')?.textContent || ''))).map(t => t.querySelector('h3, h2')?.textContent);
      });
      if (threw.length) throw new Error('measurements failed: ' + threw.join('; '));
    }
    const edit = await gp.$('.tile .edit:not([hidden])');
    if (!edit) {   // where it breaks, the bench and heard hand no curve on: no edit buttons
      if (!CHART_PAGES.has(g)) throw new Error('no edit button');
      await gp.close();
      console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} gallery/${g} (no curves to edit)`);
      continue;
    }
    await edit.evaluate(b => b.click());
    await gp.waitForFunction(() => window.__links.length > 0, null, { timeout: 10000 });
    const link = await gp.evaluate(() => window.__links[0]);
    // The spectrum strip under that tile drew, and said something.
    if (!CHART_PAGES.has(g)) {
      const cap = await gp.$eval('.tile .spec-cap', c => c.textContent);
      if (!/N = \d+ allows up to m = \d+/.test(cap)) throw new Error('spectrum caption: ' + cap);
    }
    if (!link.startsWith(new URL('draw.html#tvf=', base).href)) throw new Error('edit link points at ' + link.slice(0, 80));
    // A fresh editor page each time, so the scene the button walk left behind (and its
    // saved copy) is not in the way: the link should open on a page of its own.
    const ep = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    ep.on('pageerror', e => failures.push(`[gallery/${g} → editor] ${e.message}`));
    // "opened … from the link" is a flash, gone after 1.4 s; polling for it can miss it on a loaded
    // runner, where frames are slow. Every line the status shows is kept as it is written instead.
    await ep.addInitScript(() => {
      window.__said = [];
      new MutationObserver(() => {
        const t = document.getElementById('status')?.textContent;
        if (t && t !== window.__said[window.__said.length - 1]) window.__said.push(t);
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await ep.goto(link, { waitUntil: 'load' });
    const status = await ep.waitForFunction(() => window.__said.find(t => /opened|shape link/.test(t)) || false, null, { timeout: 15000 }).then(h => h.jsonValue()).catch(async () => 'timed out; status: ' + await ep.evaluate(() => document.getElementById('status')?.textContent));
    await ep.close();
    if (!/opened/.test(status)) throw new Error(status);
  } catch (e){ failures.push(`[gallery/${g}] ${e.message.split('\n')[0]}`); }
  await gp.close();
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} gallery/${g} edit → editor`);
}

/* The spectrum strip has to tell the truth, not just draw: a six-fold plate has
   energy only at multiples of six, which is the snowflake page's first claim. */
await step('spectrum: a plate is six-fold', async () => {
  const gp = await browser.newPage();
  await gp.goto(new URL('gallery/snowflakes.html', base).href, { waitUntil: 'load' });
  const cap = await gp.evaluate(() => {
    const t = [...document.querySelectorAll('.tile')].find(t => t.querySelector('h3')?.textContent === 'plate');
    t.querySelector('.edit').dispatchEvent(new MouseEvent('click'));   // edit renders a lazy tile first
    return t.querySelector('.spec-cap').textContent;
  });
  await gp.close();
  if (!/only multiples of 6\b/.test(cap)) throw new Error('plate spectrum says: ' + cap);
});

/* A tile link sets the dials it names (clamping what is out of range) and the strip
   follows; predict mode hides the strip behind a question and scores the answer. */
await step('tile link and predict mode', async () => {
  const gp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  gp.on('pageerror', e => failures.push(`[tile link] ${e.message}`));
  await gp.goto(new URL('gallery/snowflakes.html#tile=stellar-dendrite&K=4&N=999', base).href, { waitUntil: 'load' });
  await gp.waitForTimeout(600);
  const r = await gp.$eval('[data-slug="stellar-dendrite"]', t => [t.querySelector('[data-v=K]').textContent,
    t.querySelector('[data-v=N]').textContent, t.querySelector('.spec-cap').textContent]);
  if (r[0] !== '4' || r[1] !== '420' || !/nothing above m = 24\b/.test(r[2])) throw new Error('link gave ' + r.join(' | '));
  await gp.click('#t-predict');
  const t = gp.locator('[data-slug="plate"]');
  await t.scrollIntoViewIfNeeded();
  if (await t.locator('.predict').isHidden()) throw new Error('predict mode did not ask');
  await t.locator('.pf').fill('6'); await t.locator('.pt').fill('48'); await t.locator('.reveal').click();
  const score = await gp.textContent('#predict-score');
  await gp.close();
  if (score !== '2 of 2 right') throw new Error('a right answer scored ' + score);
});

/* Letters: facts about type that hold in any font. A B is an outline and two counters, and
   each counter winds the other way from the outline, which is what a fill rule reads; a
   slant applied to the leaves is the slant of the curve, to rounding. */
await step('letters', async () => {
  const gp = await browser.newPage();
  gp.on('pageerror', e => failures.push(`[letters] ${e.message}`));
  await gp.goto(new URL('gallery/letters.html', base).href, { waitUntil: 'load' });
  const r = await gp.evaluate(() => {
    const B = LT.letter('B', { font: 'sans', N: 128 });
    const area = s => { let a = 0; for (let i = 0; i < s.N; i++) { const j = (i + 1) % s.N; a += s.x[i] * s.y[j] - s.x[j] * s.y[i]; } return a; };
    const out = B.filter(s => !s.meta.hole), holes = B.filter(s => s.meta.hole);
    const s = LT.letter('a', { font: 'serif', N: 128 })[0], k = 0.2, a = LT.shear(s, k).sample(1024), d = s.sample(1024);
    let e = 0; for (let i = 0; i < 1024; i++) e = Math.max(e, Math.abs(a.x[i] - d.x[i] - k * d.y[i]));
    return { loops: B.length, holes: holes.length, opposite: holes.every(h => Math.sign(area(h)) === -Math.sign(area(out[0]))), shear: e };
  });
  await gp.close();
  if (r.loops !== 3 || r.holes !== 2) throw new Error(`B traced as ${r.loops} loops, ${r.holes} holes`);
  if (!r.opposite) throw new Error('a counter of B winds the same way as its outline');
  if (!(r.shear < 1e-12)) throw new Error('a slant is off by ' + r.shear);
});

/* Tiles: the seam between neighbouring tiles never closes, and the parameterization sets
   how fast it shrinks. Uniform along each edge it halves per doubling of N (a corner's
   1/N); stalled at the corners with m = 2 derivatives it falls about 2^3 = 8 times. */
await step('tiles', async () => {
  const gp = await browser.newPage();
  gp.on('pageerror', e => failures.push(`[tiles] ${e.message}`));
  await gp.goto(new URL('gallery/tiles.html', base).href, { waitUntil: 'load' });
  const r = await gp.evaluate(() => [0, 2].map(m => {
    const T = TL.tile('square', { m }), a = TL.seam(T, TL.leaves(T, 256)), b = TL.seam(T, TL.leaves(T, 512));
    return { m, a, b, ratio: a / b };
  }));
  await gp.close();
  for (const { m, a, ratio } of r) {
    const want = Math.pow(2, m + 1);
    if (!(a > 0)) throw new Error(`stall ${m}: the seam measured zero, which a band-limited tile cannot reach`);
    if (Math.abs(ratio / want - 1) > 0.15) throw new Error(`stall ${m}: the seam falls ${ratio.toFixed(2)}× per doubling, expected ${want}×`);
  }
});

/* Epicycles: the chain is the format, not a picture of it. All the circles of a shape's
   leaves land on the kernel's curve to rounding, at odd and even N (the Nyquist pair); a
   six-fold flake uses only m ≡ 1 (mod 6); the heart is degree four, so eight circles; and
   a chain sampled at 2k + 1 leaves comes back exactly. */
await step('epicycles', async () => {
  const gp = await browser.newPage();
  gp.on('pageerror', e => failures.push(`[epicycles] ${e.message}`));
  await gp.goto(new URL('gallery/epicycles.html', base).href, { waitUntil: 'load' });
  const r = await gp.evaluate(() => {
    const exact = s => { const ch = EP.order(EP.coeffs(s), 'size'); let e = 0;
      for (let q = 0; q < 97; q++) { const ph = TAU * (q + 0.31) / 97, p = EP.pen(ch, ch.length, ph);
        e = Math.max(e, Math.hypot(p[0] - evalAt(s.x, ph), p[1] - evalAt(s.y, ph))); }
      return e / EP.size(ch); };
    const f = EP.fromChain(EP.randomChain(5, 7, 20, 0.7)), back = EP.coeffs(f.shape);
    return {
      odd: exact(star(63)), even: exact(star(64)),
      flake: EP.present(EP.order(EP.coeffs(flake(96)), 'speed')),
      heart: EP.present(EP.order(EP.coeffs(heart(256)), 'size'), 1e-12).length,
      chain: Math.max(...f.chain.slice(1).map(c => { const b = back.find(x => x.m === c.m); return Math.hypot(b.re - c.re, b.im - c.im); })),
      N: f.N, k: f.k,
    };
  });
  await gp.close();
  if (!(r.odd < 1e-12 && r.even < 1e-12)) throw new Error(`the chain misses the kernel's curve: odd ${r.odd}, even ${r.even}`);
  if (r.flake.join() !== '1,-5,7,-11,13') throw new Error('a six-fold flake uses m = ' + r.flake.join());
  if (r.heart !== 8) throw new Error('the heart uses ' + r.heart + ' circles, not 8');
  if (!(r.N === 2 * r.k + 1 && r.chain < 1e-12)) throw new Error(`a chain did not come back from ${r.N} leaves: ${r.chain}`);
});

/* The two horns (where it breaks, spectral §22): on the same leaves, the interpolant overshoots
   a jump by the format's 0.1411 of it, and the Fejér reading never rises above the step, is
   off its own leaves on cos 3θ by 3/(N/2), and has norm 1. */
await step('the two horns', async () => {
  const gp = await browser.newPage();
  gp.on('pageerror', e => failures.push(`[two horns] ${e.message}`));
  await gp.goto(new URL('gallery/fail.html', base).href, { waitUntil: 'load' });
  const r = await gp.evaluate(() => {
    const N = 256, th = Array.from({ length: N }, (_, k) => (k + 0.5) * TAU / N);
    const sq = Float64Array.from(th, t => (t < Math.PI ? 1 : -1)), c3 = Float64Array.from(th, t => Math.cos(3 * t));
    let over = -Infinity, fmax = -Infinity, node = 0, norm = 0;
    for (let i = 0; i <= 4000; i++) { const t = TAU * i / 4000; over = Math.max(over, evalAt(sq, t)); fmax = Math.max(fmax, fejerAt(sq, t)); }
    for (let k = 0; k < N; k++) node = Math.max(node, Math.abs(fejerAt(c3, th[k]) - c3[k]));
    for (let i = 0; i <= 50; i++) { const p = (i / 50) * TAU / N; let a = 0; for (const t of th) a += Math.abs(fejerKernel(p - t, N)); norm = Math.max(norm, a); }
    return { over: (over - 1) / 2, fmax, node, norm, tile: !!document.getElementById('horns') };
  });
  await gp.close();
  if (!r.tile) throw new Error('no #horns section on where it breaks');
  if (Math.abs(r.over - 0.1411) > 0.002) throw new Error('interpolation overshoot ' + r.over + ', the paper says 0.1411');
  if (!(r.fmax <= 1 + 1e-12)) throw new Error('the Fejér reading rose above the step: ' + r.fmax);
  if (Math.abs(r.node - 3 / 128) > 1e-4) throw new Error('Fejér off its leaves on cos 3θ by ' + r.node + ', not 3/128');
  if (Math.abs(r.norm - 1) > 1e-9) throw new Error('Fejér norm ' + r.norm);
});

/* The inspector reads depth (TVF §2.8): the example is written to text the way the editor
   saves one (flat walls, 262 sweeps) and read back, level 3 within 1e-5 of the shape over the
   whole range, where the full writer misses by percents at the walls; the round trip through 8
   digits small; pasted depth text takes the same road. Its depth engine is the editor's, copied:
   the copy must still match. */
await step('inspector reads depth', async () => {
  const strip = s => s.replace(/\s+/g, '');
  const ed = await readFile(join(ROOT, 'draw.html'), 'utf8'), ins = await readFile(join(ROOT, 'gallery/inspect.html'), 'utf8'),
        dep = await readFile(join(ROOT, 'gallery/depth.html'), 'utf8'), std = await readFile(join(ROOT, 'gallery/standpoint.html'), 'utf8');
  const grab = (src, start) => { const i = src.indexOf(start); if (i < 0) return null; let d = 0, k = src.indexOf('{', i);
    for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) break; } return strip(src.slice(i, k + 1)); };
  for (const [what, start] of [['DEPTH', 'const DEPTH = (function() {'], ...['fmtSig', 'rungOfRow', 'depthToTVF', 'depthFromTVF', 'depthLearnedFacing', 'depthEnterWhereNeeded', 'wlsSlopeRow', 'wlsSolve', 'depthEnterFlat', 'depthEnterFlatWalls'].map(f => [f, 'function ' + f + '(']) ])
    for (const [page, src] of [['inspector', ins], ['depth gallery', dep], ['where-to-stand gallery', std]])
      if (!grab(src, start) || grab(src, start) !== grab(ed, start)) throw new Error(`the ${page}'s ${what} no longer matches the editor's`);
  const gp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  gp.on('pageerror', e => failures.push(`[inspector depth] ${e.message}`));
  await gp.goto(new URL('gallery/inspect.html', base).href, { waitUntil: 'load' });
  await gp.click('#examples button:text-is("depth: a circle with two bumps")');
  const read = () => gp.$$eval('.fact', fs => Object.fromEntries(fs.map(f => [f.querySelector('.k').textContent, f.querySelector('.v').textContent])));
  const a = await read();
  const text = await gp.$eval('#paste', t => t.value);
  await gp.evaluate(() => window.inspectShapes({ name: 'x', curves: [{ x: Float64Array.of(1, 0, -1), y: Float64Array.of(0, 1, 0) }] }));
  // 140 kB of text: set it and fire the event, as a paste does, rather than typing it in
  await gp.$eval('#paste', (t, v) => { t.value = v; t.dispatchEvent(new Event('input')); }, text);
  const b = await read();
  await gp.close();
  if (a['the file'] !== '262 sweeps of 16 values') throw new Error('depth example read as ' + a['the file']);
  const fullMiss = parseFloat((a['the walls'] || '').replace(/^.*misses by /, ''));
  if (!(fullMiss > 0.1)) throw new Error('the full writer at the walls: ' + a['the walls']);
  const lvl3 = parseFloat((a['against the shape'] || '').replace(/^.*misses by /, ''));
  if (!(lvl3 > 0 && lvl3 < 1e-5)) throw new Error('level 3 misses the shape by ' + a['against the shape']);
  const trip = parseFloat(a['round trip'] || '');
  if (!(trip < 1e-5)) throw new Error('round trip ' + a['round trip']);
  if (b['the file'] !== '262 sweeps of 16 values' || !/^1 at level 0/.test(b.addresses || '')) throw new Error('pasted depth text read as ' + JSON.stringify(b));
});

/* Depth: the page's claims, measured on the page with its own copy of the editor's engine. Flat
   walls hold the run-1 shape to 1e-5 over the whole range, where every octave and where needed
   miss by percents beside the walls; and at about the same count of values depth beats one sweep
   on the grain beside the reader, and loses to it on a smooth bump out in the turn. */
await step('depth gallery', async () => {
  const gp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  gp.on('pageerror', e => failures.push(`[depth gallery] ${e.message}`));
  await gp.goto(new URL('gallery/depth.html', base).href, { waitUntil: 'load' });
  const r = await gp.evaluate(() => ({ flat: depthPageCheck('two bumps', 'flat walls', 1e-6), full: depthPageCheck('two bumps', 'every octave', 1e-6),
                                       dwn: depthPageCheck('two bumps', 'where needed', 1e-6) }));
  if (!(r.flat.worst < 1e-5)) throw new Error('flat walls miss two bumps by ' + r.flat.worst);
  if (!(r.full.worst > 1e-3 && r.dwn.worst > 1e-3)) throw new Error(`every octave ${r.full.worst}, where needed ${r.dwn.worst}: the walls no longer show`);
  if (r.full.docs !== 518) throw new Error('every octave is ' + r.full.docs + ' sweeps');
  const verdict = async shape => gp.evaluate(async sh => { const t = [...document.querySelectorAll('.tile')].find(x => x.querySelector('h3')?.textContent === 'the same values, two ways');
    const sel = t.querySelector('select[data-k="shape"]'); sel.value = sh; sel.dispatchEvent(new Event('input'));
    for (let i = 0; i < 200 && !/values in depth/.test(t.querySelector('.verdict').textContent); i++) await new Promise(r => setTimeout(r, 100));
    return t.querySelector('.verdict').textContent; }, shape);
  const grain = await verdict('a grain by the reader'), bump = await verdict('a narrow bump');
  await gp.close();
  if (!/depth [\d,]+× closer/.test(grain)) throw new Error('the grain by the reader: ' + grain);
  if (!/breadth [\d,]+× closer/.test(bump)) throw new Error('a narrow bump: ' + bump);
});

/* Recovered: one reader and the census miss every figure but the circle read from its centre;
   three readers' crossed quotients recover every place two of them see, exactly; the crescent
   hides some of its places from readers in its body. */
await step('recovered gallery', async () => {
  const gp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  gp.on('pageerror', e => failures.push(`[recovered gallery] ${e.message}`));
  await gp.goto(new URL('gallery/recovered.html', base).href, { waitUntil: 'load' });
  const r = await gp.evaluate(() => recoverCheck());
  await gp.close();
  if (r.length < 5) throw new Error('only ' + r.length + ' figures');
  for (const x of r) {
    if (!(x.worst < 1e-12)) throw new Error(`${x.n}: three readers miss by ${x.worst}`);
    if (!(x.census > 0.2)) throw new Error(`${x.n}: the census came back within ${x.census}`);
  }
  const cres = r.find(x => x.n === 'crescent'), circ = r.find(x => x.n === 'circle');
  if (!(circ.got === 180)) throw new Error('the circle: ' + circ.got + ' places recovered');
  if (!(cres.got < 180 && cres.got > 90)) throw new Error('the crescent: ' + cres.got + ' places recovered');
});

/* The three pages that follow Serial, Parallel and Nowhere, each measured with its own module:
   the corner (the flip holds to the last bit, the in-place sweep's ½ ¾ ⅞ 15/16, one band of
   detail lost per doubling once past the finest, the sure reading cheapest at the corner);
   where to stand (the model of the editor's circle reads 0.53 where the editor read 0.54, three
   levels out it is small, and a perfect circle costs one sweep); between readers (the cross ratio
   agrees between readers, three readers place each other and the places, a third reader matches
   readings to places with none wrong). */
await step('reader-geometry galleries', async () => {
  const run = async (pg, hook) => { const gp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    gp.on('pageerror', e => failures.push(`[${pg}] ${e.message}`));
    await gp.goto(new URL('gallery/' + pg, base).href, { waitUntil: 'load' });
    const r = await gp.evaluate(h => window[h](), hook); await gp.close(); return r; };
  const c = await run('corner.html', 'cornerCheck');
  if (!(c.flip < 1e-15)) throw new Error('the flip misses by ' + c.flip);
  if (c.inPlace.join() !== '0.5,0.75,0.875,0.9375') throw new Error('in-place sweep ' + c.inPlace);
  for (let k = 4; k < c.bands.length; k++) if (c.bands[k] !== c.bands[k - 1] - 1) throw new Error('bands by distance ' + c.bands);
  if (c.cost.join() !== '3,2,3') throw new Error('sure cost ' + c.cost);
  // the levels: the lay (s = 8 at 1.875, the first level half wide), one level fewer per doubling
  // of the grain, the depth averaging zero on the corner, the star read from its centre (its tip
  // over its dip as drawn), the crescent not star-shaped from its centroid, a place on the egg's
  // outline meeting walls on its inward half only and each once, and a .tvf curve parsed
  const lv = await run('levels.html', 'levelsCheck');
  if (!(lv.r8 === 1.875 && lv.w0 === 0.5 && lv.v1 - lv.v2 === 1)) throw new Error('the lay ' + JSON.stringify(lv));
  if (!(lv.meanDepth < 1e-9 && Math.abs(lv.tipDip - 145 / 55) < 0.02)) throw new Error('the depth ' + JSON.stringify(lv));
  if (!(lv.crescentMulti > 0 && lv.outlineMulti === 0 && Math.abs(lv.outlineMet - 0.5) < 0.02 && lv.parsed === 1)) throw new Error('the standpoints ' + JSON.stringify(lv));
  // the editor's "read the selection in the levels" link: the payload encodeShapeLink writes opens there
  { const ep = await browser.newPage(); await ep.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    const code = await ep.evaluate(() => { const N = 64, x = [], y = []; for (let k = 0; k < N; k++) { const q = (k + 0.5) * 2 * Math.PI / N; x.push(100 * Math.cos(q)); y.push(60 * Math.sin(q)); }
      return window.encodeShapeLink([{ x, y }], 'an oval'); }); await ep.close();
    const gp = await browser.newPage({ viewport: { width: 1280, height: 900 } }); gp.on('pageerror', e => failures.push(`[levels.html#tvf] ${e.message}`));
    await gp.goto(new URL('gallery/levels.html#tvf=' + code, base).href, { waitUntil: 'load' });
    const got = await gp.waitForFunction(() => /an oval: 64 leaves/.test(document.getElementById('loaded').textContent) && document.getElementById('loaded').textContent, null, { timeout: 10000 })
      .then(h => h.jsonValue()).catch(async () => 'timed out: ' + await gp.evaluate(() => document.getElementById('loaded').textContent));
    await gp.close(); if (!/an oval/.test(got)) throw new Error('the editor\'s link on the levels page: ' + got); }
  const st = await run('standpoint.html', 'standCheck');
  if (!(Math.abs(st.dpt - 0.53) < 0.02)) throw new Error('the model of the editor\'s circle reads ' + st.dpt);
  if (!(st.dptFar < 0.1 && st.perfect < 1e-6 && st.perfectCost === 1)) throw new Error('standpoint ' + JSON.stringify(st));
  const b = await run('readers.html', 'betweenCheck');
  if (!(b.cr < 1e-12 && b.pd < 1e-12)) throw new Error('between readers ' + JSON.stringify(b));
  if (!(b.right === 30 && b.wrong === 0)) throw new Error('matching ' + JSON.stringify(b));
});

/* Compile time: the partial evaluator folds the reader's program so that, with the leaf count
   fixed, one branch is left (the side of the corner, on the payload) and the residual reads the
   same as the program; with everything fixed nothing is left; recursion keeps a loop, level of
   detail none; the exponent bits give ⌊log₂⌋; the two creations are bit for bit the same. */
await step('compile time', async () => {
  const gp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  gp.on('pageerror', e => failures.push(`[compile time] ${e.message}`));
  await gp.goto(new URL('gallery/compile.html', base).href, { waitUntil: 'load' });
  const r = await gp.evaluate(() => compileCheck());
  await gp.close();
  if (!(r.same && r.left.ifs === 1 && r.left.loops === 0 && r.unrolled === 5)) throw new Error('the folded reader ' + JSON.stringify(r));
  if (r.allIfs !== 0) throw new Error('with everything fixed, ' + r.allIfs + ' branches are left');
  if (!(r.recurseLoops === 1 && r.levelLoops === 0 && r.levelIfs === 0)) throw new Error('recursion against level ' + JSON.stringify(r));
  if (!(r.tablesSame && r.bits === 0)) throw new Error('creation or bits ' + JSON.stringify(r));
});

/* Where you stand: the situated reader's claims, measured on the page with its own module. The
   circle from its centre opens at ½, 1, 2/π, 2/π, and so does any shape read by direction; the
   corner reads the circle's stretch back; the circle's two sizes are one; a deep curl is seen
   whole only with a reader inside; the deepest spiral needs six levels of readers within
   readers. And dragging the reader changes what it reads. */
await step('where you stand', async () => {
  const gp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  gp.on('pageerror', e => failures.push(`[where you stand] ${e.message}`));
  await gp.goto(new URL('gallery/situated.html', base).href, { waitUntil: 'load' });
  const r = await gp.evaluate(() => {
    const circle = SI.polarShape(2048, t => 1), egg = shapeOf('egg');
    const c = SI.stats(SI.readings(circle, 40000).s), d = SI.stats(SI.readings(egg, 40000, null, 'direction').s);
    const cr = SI.cornerReads(circle, 3), nf = SI.nearFar(circle), oc = SI.occlusion(pathoOf('curled 310°'));
    const ns = SI.nest(pathoOf('spiral 1.7 turns'), SI.outsideStarts()), done = ns.hist.find(h => h[2] >= 0.99);
    return { c, d, even: cr.even, Q: nf.Q, flip: nf.flip, out: oc.out, both: oc.both, levels: done ? done[0] : -1 };
  });
  const near = (a, b, e) => Math.abs(a - b) <= e;
  if (!(near(r.c.corner, 0.5, 1e-3) && near(r.c.middle, 1, 2e-3) && near(r.c.tail, 2 / Math.PI, 3e-3) && near(r.c.head, 2 / Math.PI, 3e-3)))
    throw new Error('the circle from its centre opens at ' + JSON.stringify(r.c));
  if (!(near(r.d.corner, 0.5, 1e-3) && near(r.d.middle, 1, 2e-3))) throw new Error('read by direction, the egg opens at ' + JSON.stringify(r.d));
  if (!near(r.even, 3, 0.03)) throw new Error('the corner reads the circle stretched by 3 as ' + r.even);
  if (!(near(r.Q, 1, 1e-9) && r.flip < 1e-10)) throw new Error(`the circle's two sizes: Q ${r.Q}, flip ${r.flip}`);
  if (!(near(r.out, 0.63, 0.02) && r.both > 0.999)) throw new Error(`curled 310°: ${r.out} from outside, ${r.both} with the inside`);
  if (r.levels !== 6) throw new Error('the deepest spiral needed ' + r.levels + ' levels, the editor records 6');
  // drag the first tile's reader and the reading must change
  const tile = gp.locator('.tile').first();
  await tile.scrollIntoViewIfNeeded(); await gp.waitForTimeout(300);
  const before = await tile.locator('.verdict').textContent();
  const box = await tile.locator('canvas').boundingBox();
  await gp.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.4); await gp.mouse.down();
  await gp.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.3, { steps: 4 }); await gp.mouse.up();
  const after = await tile.locator('.verdict').textContent();
  await gp.close();
  if (before === after) throw new Error('dragging the reader changed nothing: ' + after);
});

/* The inspector reads facts off the leaves. Two of its examples have answers that can be
   worked by hand: a heart is one mirror (D1, vertical axis) and fits in 9 leaves; an
   ellipse wobbles twice but is Z₁ and Z₋₁ only, so 3 leaves hold it. */
await step('inspector', async () => {
  const gp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  gp.on('pageerror', e => failures.push(`[inspector] ${e.message}`));
  await gp.goto(new URL('gallery/inspect.html', base).href, { waitUntil: 'load' });
  const read = async ex => {
    await gp.click(`#examples button:text-is("${ex}")`);
    return gp.$$eval('.fact', fs => Object.fromEntries(fs.map(f => [f.querySelector('.k').textContent, f.querySelector('.v').textContent])));
  };
  const heart = await read('heart'), ell = await read('ellipse');
  await gp.close();
  if (heart['symmetry group'] !== 'D1' || !/axis at 90\.0°/.test(heart.mirror) || !/could be 9$/.test(heart.leaves))
    throw new Error('heart read as ' + JSON.stringify(heart));
  if (ell['symmetry group'] !== 'D2' || !/could be 3$/.test(ell.leaves)) throw new Error('ellipse read as ' + JSON.stringify(ell));
});

/* THE COPIES. Each gallery page carries tvf.js, and each shape page also the same bundle
   after it (through tvf.format.js, ~130 KB) and the same tile code (spectrum strip, predict
   mode, editor link), so that each opens from disk as one file. Nothing makes them stay the same but
   this: a fix made in one page and not the others fails here, naming the odd ones out. */
await step('gallery copies agree', async () => {
  const spans = [
    ['bundled library', 'const TVF = (function', s => { const j = s.indexOf('})();', s.indexOf('return { toTVF')); return j < 0 ? -1 : j + 5; }],
    ['tile code', "// The loop a tile's strip", s => s.indexOf('async function copyText')],
  ];
  // tvf.js itself is shared by every page, chart pages included; the rest of the bundle and
  // the tile code only by the shape pages.
  spans.unshift(['core tvf.js', 'const TVF = (function', s => { const j = s.indexOf('})();', s.indexOf('const TVF = (function')); return j < 0 ? -1 : j + 5; }, [...galleries, 'playground.html']]);
  for (const [what, start, end, pages = shapePages] of spans) {
    const seen = new Map();
    for (const g of pages) {
      const s = await readFile(join(ROOT, 'gallery', g), 'utf8');
      const i = s.indexOf(start), j = end(s);
      const key = i < 0 || j < i ? '(missing)' : s.slice(i, j);
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key).push(g);
    }
    if (seen.size > 1) {
      const groups = [...seen.values()].sort((a, b) => b.length - a.length);
      const odd = groups.slice(1).flat();
      throw new Error(`${what} differs: ${odd.join(', ')} ${odd.length === 1 ? 'does' : 'do'} not match ${groups[0].join(', ')}`);
    }
  }
});

/* gallery/tvf.js is the same library as an ES module, generated from the shared copy: its
   body must be that copy's, its exports that copy's return list, and it must import and work. */
await step('tvf.js module', async () => {
  const mod = await readFile(join(ROOT, 'gallery', 'tvf.js'), 'utf8');
  const page = await readFile(join(ROOT, 'gallery', 'spiral.html'), 'utf8');
  const i = page.indexOf('const TVF = (function () {'), j = page.indexOf('})();', i);
  const iife = page.slice(i + 'const TVF = (function () {'.length, j);
  const r = iife.match(/\nreturn \{([^}]*)\};\s*$/);
  const names = r[1].split(',').map(x => x.trim()).filter(Boolean);
  const want = iife.slice(0, r.index).replace(/^\n/, '') + '\n\nexport { ' + names.join(', ') + ' };\n';
  if (mod !== want) throw new Error('gallery/tvf.js is not the shared copy: npm run sync');
  const t = await import(new URL('../gallery/tvf.js', import.meta.url).href);
  const s = t.circle(64, { r: 100 }), back = s.clone().resample(127).resample(64);
  const err = Math.max(...Array.from(back.x, (v, k) => Math.abs(v - s.x[k])));
  if (!(err < 1e-9)) throw new Error('resample 64 → 127 → 64 is off by ' + err);
});

/* The playground fills the window with a rail, the clay and the transcript; it must load,
   take a gesture, and write it down. */
await step('playground', async () => {
  const gp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  gp.on('pageerror', e => failures.push(`[playground] ${e.message}`));
  await gp.goto(new URL('gallery/playground.html', base).href, { waitUntil: 'load' });
  await gp.waitForTimeout(500);
  await gp.click('button[data-verb="smooth"]');
  const tape = await gp.textContent('#tape');
  const bg = await gp.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await gp.close();
  if (bg !== 'rgb(12, 15, 22)') throw new Error('style.css did not apply (body is ' + bg + ')');
  if (!/s\.smooth\(/.test(tape)) throw new Error('the transcript did not record smooth: ' + tape.slice(-120));
});

/* The front page: it loads, and each of its cards points at a gallery that exists. */
await step('gallery index', async () => {
  const gp = await browser.newPage();
  gp.on('pageerror', e => failures.push(`[gallery/index] ${e.message}`));
  await gp.goto(new URL('gallery/index.html', base).href, { waitUntil: 'load' });
  const hrefs = await gp.$$eval('a.card:not(.after)', as => as.map(a => a.getAttribute('href')));
  const after = await gp.$$eval('a.card.after', as => as.map(a => a.getAttribute('href')));
  await gp.close();
  if (hrefs.length !== galleries.length) throw new Error(`${hrefs.length} cards for ${galleries.length} pages`);
  if (new Set(hrefs).size !== hrefs.length) throw new Error('a page has two cards');
  for (const h of hrefs) if (!galleries.includes(h)) throw new Error('card points at missing ' + h);
  if (after.join() !== 'playground.html,inspect.html') throw new Error('the cards after the course point at ' + after.join());
});

/* The papers: every Markdown file in papers/ has a card, every card's file is there, and
   each paper renders: no math placeholder left behind, its sections headed, its TeX found
   (typeset when the CDN answers, shown as source when it does not). A section link opens
   the paper at that heading. */
await step('papers', async () => {
  const files = (await readdir(join(ROOT, 'papers'))).filter(f => f.endsWith('.md')).sort();
  const pp = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  pp.on('pageerror', e => failures.push(`[papers] ${e.message}`));
  await pp.goto(new URL('papers.html', base).href, { waitUntil: 'load' });
  const listed = (await pp.evaluate(() => PAPERS.map(p => p.file.replace('papers/', '')))).sort();
  if (listed.join() !== files.join()) throw new Error(`papers.html lists ${listed.join(', ')}; papers/ holds ${files.join(', ')}`);
  for (const f of files) {
    const id = f.replace(/\.md$/, '');
    await pp.evaluate(i => { location.hash = i; }, id);
    await pp.waitForFunction(i => document.getElementById('reader').dataset.id === i && document.querySelector('#reader .md'), id, { timeout: 10000 });
    const r = await pp.evaluate(() => { const el = document.querySelector('#reader .md');
      return { stray: /[\u0000-\u0002]/.test(el.innerHTML), h2: el.querySelectorAll('h2').length, math: el.querySelectorAll('.math').length,
               index: !document.getElementById('index').hidden }; });
    if (r.stray) throw new Error(f + ': a placeholder was left in the text');
    if (r.h2 < 5) throw new Error(f + `: only ${r.h2} sections rendered`);
    if (r.index) throw new Error(f + ': the index is still showing over the paper');
    // the theorems are written in TeX; the format and the labs' record in plain text
    if (f !== 'tvf.md' && f !== 'labs.md' && r.math < 100) throw new Error(f + `: only ${r.math} formulas found`);
  }
  await pp.goto(new URL('papers.html#tb_spectral:17.3-numerical-verification', base).href, { waitUntil: 'load' });
  const top = await pp.waitForFunction(() => { const h = document.getElementById('17.3-numerical-verification');
    return !!h && Math.abs(h.getBoundingClientRect().top) < 200; }, null, { timeout: 10000 }).catch(() => null);
  await pp.close();
  if (!top) throw new Error('a section link did not open the paper at its heading');
});

/* Every link from a gallery page into a paper names a heading that exists: the reader makes
   its ids from the heading text, so retitling a section (or a new revision of a paper)
   would otherwise leave the galleries pointing at nothing. */
await step('gallery links into the papers', async () => {
  const links = new Set();
  for (const f of (await readdir(join(ROOT, 'gallery'))).filter(f => f.endsWith('.html'))) {
    const src = await readFile(join(ROOT, 'gallery', f), 'utf8');
    for (const m of src.matchAll(/papers\.html#([\w.-]+:[^"'\s)]+)/g)) links.add(m[1]);
  }
  if (links.size < 8) throw new Error('only ' + links.size + ' paper links found in the galleries');
  const pp = await browser.newPage();
  const bad = [];
  for (const l of links) {
    const [paper, id] = l.split(':');
    await pp.goto(new URL('papers.html#' + l, base).href, { waitUntil: 'load' });
    const ok = await pp.waitForFunction(([p, i]) => document.getElementById('reader').dataset.id === p && document.querySelector('#reader .md')
      && !!document.getElementById(decodeURIComponent(i)), [paper, id], { timeout: 10000 }).then(() => true).catch(() => false);
    if (!ok) bad.push(l);
  }
  await pp.close();
  if (bad.length) throw new Error('paper links that go nowhere: ' + bad.join(', '));
});

/* THE BALL (27 Dec 2026, ball.html): wander's pool engine moves it and TVF's kernel reads its texture, and neither is told an
   angle. Rolled a long way its texture is where the way it went says; four times as large the roll is the same to the last bit;
   the texture between its points is the kernel's, over the pole too; no sine is called; and a finger rolls it. */
T.current = 'the ball';
{
  const bp = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  bp.on('pageerror', e => failures.push(`[the ball] ${e.message}`));
  const before = failures.length;
  try {
    await bp.goto(new URL('ball.html', base).href, { waitUntil: 'load' });
    await bp.waitForFunction(() => window.__ball);
    // (gone to the right by x radii, its top has gone over to the right by a turn of x)
    const roll = await bp.evaluate(() => { const B = window.__ball, a = B.run(1, 2, 0, [4000, 4000]), x = a.at[0], c = Math.cos(x), s = Math.sin(x), one = B.run(1, 3, 1.7), four = B.run(4, 3, 1.7);
      return { far: x, off: Math.max(...[c, s, 0, -s, c, 0, 0, 0, 1].map((v, i) => Math.abs(v - a.turn[i]))), n: one.n, same: one.n === four.n && one.path.every((v, i) => v === four.path[i]), walls: Math.max(...one.path.map(Math.abs)) }; });
    if (!(roll.far > 100 && roll.off < 1e-5)) throw new Error('its turn is not the way it went: ' + JSON.stringify(roll));
    if (!roll.same || !(roll.n > 50) || roll.walls > 7.001) throw new Error('four times as large: ' + JSON.stringify(roll));
    /* TWO (28 Dec 2026, Tom: "Add a second ball"). One rolled full into the other: the other goes off, sliding before it rolls, so it has turned less than it
       went; the first, stopped, still spins, and rolls on after it. Hit off its middle the two part. They are never in each other, and it is the same at four times the size. */
    const two = await bp.evaluate(() => { const B = window.__ball, full = B.run(1, 3, 0, [4000, 4000], [8, 0]), wide = B.run(1, 3, 0, [4000, 4000], [6, 1.1]).all.map(b => b.at[1]), part = B.run(1, 3, 0, [40, 24], [6, 1.1]), four = B.run(4, 3, 0, [40, 24], [6, 1.1]); let near = 9;
      for (const p of [full.path, part.path]) for (let i = 0; i < p.length; i += 22) near = Math.min(near, Math.hypot(p[i] - p[i + 11], p[i + 1] - p[i + 12]));
      const x = full.all[1].at[0] - 8, t = full.all[1].turn, off = k => Math.hypot(Math.cos(x - k) - t[0], Math.sin(x - k) - t[1]); let slid = 0; for (let k = 0; k < 6.28; k += 0.01) if (off(k) < off(slid)) slid = k;
     
      return { trails: full.all.map(b => b.trail), first: full.all[0].at, other: full.all[1].at, slid, near, same: part.n === four.n && part.path.every((v, i) => v === four.path[i]), wide }; });
    if (!(two.first[0] > 8 && two.other[0] > 3 * two.first[0] && two.near > 1.999 && two.same) || !(two.slid > 0.3 && two.slid < 6) || !(two.wide[0] < -1 && two.wide[1] > 2.1)) throw new Error('two balls: ' + JSON.stringify(two));
    /* THE TRAILS (28 Dec 2026). A rolls to B, slides on from there and rolls again; B slides and then rolls. Each run
       begins where the last ended, and the last ends at the ball. */
    const [ta, tb] = two.trails, kinds = t => t.map(r => r.slid ? 's' : 'r').join('').replace(/rr+/, 'r'), joined = (t, end) => t.every((r, i) => !i || r.from[0] === t[i - 1].to[0]) && t[t.length - 1].to[0] === end[0];
    if (kinds(ta) !== 'rsr' || kinds(tb) !== 'sr' || Math.abs(ta[0].to[0] - 6) > 0.3 || tb[0].from[0] !== 8 || !joined(ta, two.first) || !joined(tb, two.other)) throw new Error('trails: ' + JSON.stringify(two.trails));
    const tex = await bp.evaluate(() => { const B = window.__ball, s = B.skinOf(B.SKINS[2]), F = B.readSkin(s.v), K = (u, N) => { const q = Math.sin(Math.PI * u); return Math.abs(q) < 1e-12 ? 1 : Math.sin(N * Math.PI * u) / (N * Math.tan(Math.PI * u)); };
      let worst = 0; for (let n = 0; n < 300; n++) { const i = n * 97 % 512, j = n < 40 ? n % 3 : n * 61 % 256, u = (i + 0.5) / 512, v = (j + 0.5) / 512; let sum = 0;
        for (let r = 0; r < 64; r++) for (let k = 0; k < 64; k++) sum += s.v[(r < 32 ? r : 63 - r) * 64 + (r < 32 ? k : (k + 32) % 64)] * K(u - (k + 0.5) / 64, 64) * K(v - (r + 0.5) / 64, 64);
        worst = Math.max(worst, Math.abs(Math.max(0, Math.min(1, sum)) - F[j * 512 + i])); } return worst; });
    if (!(tex < 1e-6)) throw new Error('between its points the texture is off by ' + tex);
    const calls = await bp.evaluate(() => { let n = 0; const was = {}; for (const k of ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2']) { was[k] = Math[k]; Math[k] = (...v) => { n++; return was[k](...v); }; }
      try { const B = window.__ball; B.SKINS.forEach(s => { s.cube = null; B.skinOf(s); }); B.run(1, 3, 1.7); } finally { Object.assign(Math, was); } return n; });
    if (calls) throw new Error(calls + ' sines');
    // rolled under a finger, and let go
    const at = await bp.evaluate(() => window.__ball.spot);
    const cdp = await bp.context().newCDPSession(bp);
    // (on a slow page too, where its moves are heard late: each is stamped with when it was made)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    let when = Date.now() / 1000;
    const finger = (type, x) => cdp.send('Input.dispatchMouseEvent', { type, x, y: at[1], button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, timestamp: when });
    await finger('mousePressed', at[0]); for (let i = 1; i <= 6; i++) { when += 0.016; await finger('mouseMoved', at[0] + 9 * i); } await finger('mouseReleased', at[0] + 54);
    await bp.waitForFunction(x => window.__ball.spot[0] > x + 60, at[0], { timeout: 10000 });
    await bp.waitForFunction(() => { const b = window.__ball.ball; return !b.vx && !b.vz; }, null, { timeout: 30000 });
    // held still it stays where the finger took it
    const from = await bp.evaluate(() => window.__ball.spot[0]);
    when = Date.now() / 1000; await finger('mousePressed', from); when += 0.016; await finger('mouseMoved', from + 20); await bp.waitForFunction(x => Math.abs(window.__ball.spot[0] - x - 10) < 1, from, { timeout: 10000 }); when += 1; await finger('mouseReleased', from + 20);
    await bp.waitForTimeout(300); const rest = await bp.evaluate(() => [window.__ball.spot[0], window.__ball.ball.vx]); if (Math.abs(rest[0] - from - 10) > 1 || rest[1]) throw new Error('let go when still it went on: ' + JSON.stringify([from, rest]));
    /* SLOW MOTION (28 Dec 2026). A shot begun slowly and ended at full speed comes to rest where it does at full speed, to the last bit; slowly, it
       takes about eight times as long, and every frame shows the ball somewhere new. */
    const shot = slow => bp.evaluate(async slow => { const B = window.__ball, [a, b] = B.balls, S = document.querySelector('[aria-label="Slow motion"]'), next = () => new Promise(r => requestAnimationFrame(r));
      const rest = async () => { while (B.balls.some(b => b.vx || b.vz || b.wx || b.wy || b.wz)) await next(); }, put = (p, x, z) => Object.assign(p, { x: x * p.r, z: z * p.r, q: [1, 0, 0, 0] });
      await rest(); await next(); put(a, -3, 0); put(b, 1, 0.7);
      if (slow) S.click();
      for (let i = 0; i < 3; i++) document.getElementById('c').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      const t = performance.now(), seen = []; while (b.x < 1.2 * b.r) { await next(); seen.push(B.spotOf(a)[0]); } const took = performance.now() - t;
      if (slow) S.click();
      await rest();
      return { took, frames: seen.length, places: new Set(seen).size, end: [a, b].flatMap(p => [p.x, p.z, ...p.q]) }; }, slow);
    await bp.focus('#c'); await bp.evaluate(() => { const B = window.__ball; if (B.ball !== B.balls[0]) throw new Error('the first ball is not the chosen one'); });
    const quick = await shot(false), slowly = await shot(true);
    if (quick.end.some((v, i) => v !== slowly.end[i]) || !(slowly.took > 4 * quick.took) || slowly.places < slowly.frames - 2) throw new Error('slow motion: ' + JSON.stringify([quick, slowly]));
    await bp.evaluate(() => window.__ball.balls.forEach((b, i) => Object.assign(b, { x: (6 * i - 3) * b.r, z: 0 }))); // in line again
    // the other is touched, dressed and rolled into the first by hand, which goes
    const [p1, p2] = await bp.evaluate(() => window.__ball.balls.map(b => window.__ball.spotOf(b)));
    await bp.mouse.click(p2[0], p2[1]); await bp.click('[data-skin=stripe]');
    if (await bp.evaluate(() => { const B = window.__ball; return B.ball !== B.balls[1] || B.SKINS[B.balls[1].skin].name !== 'stripe' || B.SKINS[B.balls[0].skin].name !== 'wood'; })) throw new Error('the buttons dressed the wrong ball');
    await bp.focus('#c'); for (let i = 0; i < 4; i++) await bp.keyboard.press(p2[0] > p1[0] ? 'ArrowLeft' : 'ArrowRight');
    await bp.waitForFunction(([x, y]) => { const [a, b] = window.__ball.spotOf(window.__ball.balls[0]); return Math.hypot(a - x, b - y) > 20; }, p1, { timeout: 15000 });
    if ((await bp.locator('#bar button').count()) !== 7) throw new Error('the buttons');
  } catch (e) { failures.push('[the ball] ' + e.message.split('\n')[0]); }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the ball: its texture goes the way it rolls, at any size, with no sine`);
  await bp.close();
}

await T.finish();
