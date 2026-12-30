// Smoke test, part "morph": the live morph: the timeline and recording, paths and trails, corners and timing, the animated gallery's examples,
// a morph's own settings, a scene's warnings, keys at chosen times, following, keys on the canvas, undo, animate it with AI.
//
//   node tests/morph.mjs            this part alone (QUICK=1, ONLY='a|b', BASE_URL and SETTLE_MS as for npm test)
//   npm test                         every part, by tests/smoke.mjs
//
// Cut from tests/smoke.mjs (12 Nov 2026) as it stood: the checks and their comments are unchanged. What every
// part needs (the server, the browser, step, the failures and how a run ends) is tests/harness.mjs.

import { begin, readFile, webmBlocks } from './harness.mjs';

const T = await begin('morph');
const { base, browser, failures } = T;

/* THE TIMELINE AND RECORDING A LOOP (draw.html). Three shapes morphed live: their keys' places as
   ticks on the track, a step to the next key landing on it exactly (the live shape is that key), a key
   made from the pose between two keys (the pose unchanged, four ticks), a key taken away, onion skins
   and the loop's length; then one loop recorded as a .gif (parsed: a frame for every step of a 2 s loop
   at 20 a second, looping) and, where the browser records, a .webm. Then the timeline is saved: a
   reload brings it back, and exit after it the three shapes. Then detail effects on one shape gone
   live: shimmer moving the edge and not the centroid, its loop meeting at its ends, grow starting from
   the base ellipse, and the effect saved. */
T.current = 'timeline and recording';
{
  const mp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  mp.on('pageerror', e => failures.push(`[timeline] ${e.message}`));
  await mp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await mp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await mp.evaluate(() => { const t = document.getElementById('tSvgExact'); t.checked = false; t.dispatchEvent(new Event('change')); });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="40" fill="#c84"/>'
      + '<rect x="110" y="10" width="80" height="80" fill="#48c"/><polygon points="250,10 290,90 210,90" fill="#4c8"/></svg>';
    await mp.setInputFiles('#fLoad', { name: 'three.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
    await mp.waitForTimeout(1200);
    await mp.keyboard.press('ControlOrMeta+a'); await mp.waitForTimeout(300);
    await mp.evaluate(() => { document.getElementById('bMorphLive').click(); /* (Animate itself goes straight in now, 14 Nov 2026) */ });
    await mp.waitForTimeout(400);
    const m = () => mp.evaluate(() => window.__box.morph());
    let s = await m();
    if (!s || s.K !== 3 || s.ticks.join() !== '167,500,833') throw new Error('no live morph with three keys ticked on the track: ' + JSON.stringify(s && { K: s.K, ticks: s.ticks }));
    await mp.evaluate(() => window.__anim.press('nextKey')); await mp.evaluate(() => window.__anim.press('nextKey'));
    s = await m();
    const key1 = await mp.evaluate(() => window.__box.morphKey(1).x);
    if (Math.abs(s.t - 0.5) > 1e-9 || Math.max(...s.leaves.map((v, i) => Math.abs(v - key1[i]))) > 1e-9) throw new Error('stepping to a key did not land on it exactly: t ' + s.t);
    await mp.evaluate(() => { const r = document.getElementById('morphT'); r.value = 600; r.dispatchEvent(new Event('input')); });
    const pose = (await m()).leaves;
    await mp.evaluate(() => window.__anim.press('addKey'));
    s = await m();
    if (s.K !== 4 || s.ticks.length !== 4 || Math.max(...s.leaves.map((v, i) => Math.abs(v - pose[i]))) > 1e-9) throw new Error('+ key did not keep the pose as a fourth key: K ' + s.K);
    await mp.evaluate(() => window.__anim.press('delKey'));
    if ((await m()).K !== 3) throw new Error('− key did not take a key away');
    await mp.evaluate(() => { window.__anim.set('onion', true); window.__anim.set('loop', 2); });
    if (Math.abs((await m()).loop - 2) > 1e-9) throw new Error('the loop length did not take');
    const [dg] = await Promise.all([mp.waitForEvent('download', { timeout: 60000 }), mp.evaluate(() => window.__box.recordGif())]);
    const gif = await readFile(await dg.path());
    // walk the GIF's blocks: the header and global table, then extensions and images to the trailer
    let p = 13 + 768, frames = 0, loops = false;
    if (gif.toString('latin1', 0, 6) !== 'GIF89a') throw new Error('the recording is not a GIF');
    while (p < gif.length && gif[p] !== 0x3B) {
      if (gif[p] === 0x21) { if (gif.toString('latin1', p + 3, p + 14) === 'NETSCAPE2.0') loops = true; p += 2; while (gif[p]) p += gif[p] + 1; p++; }
      else if (gif[p] === 0x2C) { frames++; p += 10 + 1; while (gif[p]) p += gif[p] + 1; p++; }
      else throw new Error('the GIF has a stray byte at ' + p);
    }
    if (frames !== 40 || !loops || gif[p] !== 0x3B) throw new Error('the GIF holds ' + frames + ' frames (looping ' + loops + '), not one 2 s loop at 20 a second');
    if (await mp.evaluate(() => typeof VideoEncoder !== 'undefined' || typeof MediaRecorder !== 'undefined')) {
      const exact = await mp.evaluate(() => typeof VideoEncoder !== 'undefined');
      const [dv] = await Promise.all([mp.waitForEvent('download', { timeout: 60000 }), mp.evaluate(() => window.__box.recordVideo())]);
      const vid = await readFile(await dv.path());
      if (vid.length < 1000 || vid.readUInt32BE(0) !== 0x1A45DFA3) throw new Error('the video is not a webm: ' + vid.length + ' bytes');
      // FRAME-EXACT VIDEO: walk the webm's elements and count its frames, every one of a 2 s loop at 30
      if (exact) {
        const blocks = webmBlocks(vid);
        if (blocks.frames !== 60 || blocks.docType !== 'webm' || !blocks.firstKey) throw new Error('the frame-exact video holds ' + blocks.frames + ' frames (' + blocks.docType + '), not every frame of a 2 s loop at 30 a second');
      }
    }
    if (!(await m())) throw new Error('recording ended the morph');
    // THE TIMELINE IS SAVED: a reload brings the morph back, its keys, place, loop and onion, and exit
    // still puts the original three shapes back
    await mp.evaluate(() => { const r = document.getElementById('morphT'); r.value = 600; r.dispatchEvent(new Event('input')); });
    await mp.evaluate(() => window.__anim.press('addKey'));
    const kept = await m();
    await mp.waitForTimeout(1200);
    await mp.reload(); await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await mp.waitForTimeout(500);
    const back = await m();
    if (!back || back.K !== kept.K || Math.abs(back.t - kept.t) > 1e-9 || Math.abs(back.loop - 2) > 1e-9 || !(await mp.evaluate(() => window.__anim.get('onion'))))
      throw new Error('the morph did not come back from a reload: ' + JSON.stringify(back && { K: back.K, t: back.t, loop: back.loop }));
    if (Math.max(...back.leaves.map((v, i) => Math.abs(v - kept.leaves[i]))) > 1e-5) throw new Error('the morph came back in another pose');
    await mp.evaluate(() => window.__anim.press('exit')); await mp.waitForTimeout(300);
    if ((await mp.evaluate(() => window.__box.count())) !== 3) throw new Error('exit after a reload did not put the three shapes back');
    // DETAIL EFFECTS: one shape goes live as a still; shimmer moves its edge and not its centroid, the
    // loop's ends meet, grow at full amount starts from the base ellipse, and the effect is saved
    await mp.keyboard.press('ControlOrMeta+a'); await mp.waitForTimeout(200);
    await mp.evaluate(() => { const s = window.__box; s.select && s.select([2]); });   // the triangle: a circle has no detail to move
    await mp.evaluate(() => { document.getElementById('bMorphLive').click(); /* (Animate itself goes straight in now, 14 Nov 2026) */ });
    await mp.waitForTimeout(300);
    const still = await m();
    if (!still || still.K !== 1) throw new Error('one shape did not go live as a still: ' + JSON.stringify(still && still.K));
    const at = async t => { await mp.evaluate(t => { const r = document.getElementById('morphT'); r.value = Math.round(t * 1000); r.dispatchEvent(new Event('input')); }, t); return (await m()).leaves; };
    await mp.evaluate(v => window.__anim.set('fx', v), 'shimmer');
    const a0 = await at(0), a1 = await at(1), a3 = await at(0.3);
    const mean = v => v.reduce((x, y) => x + y, 0) / v.length;
    if (Math.max(...a0.map((v, i) => Math.abs(v - a1[i]))) > 1e-9) throw new Error('the shimmer loop does not meet at its ends');
    if (!(Math.max(...a3.map((v, i) => Math.abs(v - a0[i]))) > 1e-4) || Math.abs(mean(a3) - mean(still.leaves)) > 1e-9) throw new Error('shimmer did not move the edge, or moved the centroid');
    await mp.evaluate(v => window.__anim.set('fx', v), 'grow');
    await mp.evaluate(() => window.__anim.set('fxAmt', 100));
    const g0 = await at(0), g5 = await at(0.5);
    const rough = v => { let s = 0; for (let i = 0; i < v.length; i++) { const d = v[(i + 1) % v.length] - 2 * v[i] + v[(i + v.length - 1) % v.length]; s += d * d; } return s; };
    if (!(rough(g0) < rough(g5) / 20)) throw new Error('grow did not start from the base ellipse: ' + rough(g0) + ' against ' + rough(g5));
    await mp.waitForTimeout(1200);
    await mp.reload(); await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await mp.waitForTimeout(500);
    if ((await mp.evaluate(() => window.__anim.get('fx'))) !== 'grow') throw new Error('the effect was not saved with the morph');
  } catch (e){
    failures.push(`[timeline] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} timeline and recording a loop`);
  await mp.close();
}

/* MOTION ALONG A PATH AND TRAILS (draw.html). A triangle goes live and a circle in the drawing
   becomes its path: the circle leaves the drawing, the triangle's centre is on the path at every t and
   the path's points round a circle, at an even speed; it turns with the path (half round at t = ½) and
   its loop meets at its ends. There and back reaches the far side at a quarter. Echoes and a ribbon draw
   a trail (the canvas changes); a reload keeps the path and the trail; exit puts the circle back. */
T.current = 'path and trails';
{
  const mp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  mp.on('pageerror', e => failures.push(`[path] ${e.message}`));
  await mp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await mp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await mp.evaluate(() => { const t = document.getElementById('tSvgExact'); t.checked = false; t.dispatchEvent(new Event('change')); });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200"><polygon points="40,20 70,80 10,80" fill="#4c8"/>'
      + '<circle cx="150" cy="100" r="90" fill="none" stroke="#888"/></svg>';
    await mp.setInputFiles('#fLoad', { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
    await mp.waitForTimeout(1200);
    await mp.keyboard.press('ControlOrMeta+a'); await mp.waitForTimeout(200);
    await mp.evaluate(() => window.__box.select([0]));
    await mp.evaluate(() => { document.getElementById('bMorphLive').click(); /* (Animate itself goes straight in now, 14 Nov 2026) */ });
    await mp.waitForTimeout(300);
    await mp.evaluate(() => window.__box.select([1]));
    await mp.evaluate(() => window.__anim.press('path'));
    const m = () => mp.evaluate(() => window.__box.morph());
    const at = async t => { await mp.evaluate(t => { const r = document.getElementById('morphT'); r.value = Math.round(t * 1000); r.dispatchEvent(new Event('input')); }, t); return m(); };
    const mean = v => v.reduce((x, y) => x + y, 0) / v.length;
    let s = await m();
    if (!s || !s.path || !s.path.closed || (await mp.evaluate(() => window.__box.count())) !== 1) throw new Error('the circle did not become a closed path out of the drawing: ' + JSON.stringify(s && s.path));
    const pts = [];
    for (const t of [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875]) {
      s = await at(t);
      const p = await mp.evaluate(t => window.__box.pathAt(t), t);
      if (Math.hypot(mean(s.leaves) - p.x, mean(s.leavesY) - p.y) > 1e-9) throw new Error('the shape\'s centre is not on the path at t ' + t);
      pts.push(p);
    }
    const cx = mean(pts.map(p => p.x)), cy = mean(pts.map(p => p.y)), rs = pts.map(p => Math.hypot(p.x - cx, p.y - cy));
    const gaps = pts.map((p, i) => Math.hypot(p.x - pts[(i + 1) % 8].x, p.y - pts[(i + 1) % 8].y));
    if (Math.max(...rs) / Math.min(...rs) > 1.02 || Math.max(...gaps) / Math.min(...gaps) > 1.02) throw new Error('the ride is not round the circle at an even speed: ' + rs.map(r => r.toFixed(3)) + ' / ' + gaps.map(g => g.toFixed(3)));
    const ang = l => Math.atan2(l.leavesY[0] - mean(l.leavesY), l.leaves[0] - mean(l.leaves));
    const s0 = await at(0), s5 = await at(0.5), s1 = await at(1);
    const turned = Math.abs(((ang(s5) - ang(s0) - Math.PI) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI); // how far from a half turn
    if (turned > 0.1) throw new Error('the shape did not turn half round with the path: off by ' + turned);
    if (Math.max(...s0.leaves.map((v, i) => Math.abs(v - s1.leaves[i]))) > 1e-9) throw new Error('the ride\'s loop does not meet at its ends');
    await mp.evaluate(v => window.__anim.set('pathMode', v), 'back');
    const b25 = await at(0.25), p50 = pts[4];
    if (Math.hypot(mean(b25.leaves) - p50.x, mean(b25.leavesY) - p50.y) > 1e-6) throw new Error('there and back is not at the far side at a quarter');
    await mp.evaluate(v => window.__anim.set('pathMode', v), 'along');
    await at(0.3);
    const none = await mp.evaluate(() => window.__box.canvasUrl());
    await mp.evaluate(v => window.__anim.set('trail', v), 'ribbon');
    const ribbon = await mp.evaluate(() => window.__box.canvasUrl());
    await mp.evaluate(v => window.__anim.set('trail', v), 'echoes');
    const echoes = await mp.evaluate(() => window.__box.canvasUrl());
    if (ribbon === none || echoes === none || echoes === ribbon) throw new Error('a trail drew nothing');
    await mp.waitForTimeout(1200);
    await mp.reload(); await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await mp.waitForTimeout(500);
    s = await m();
    if (!s || !s.path || s.trail !== 'echoes' || Math.abs(s.t - 0.3) > 1e-9) throw new Error('the path and trail did not come back from a reload: ' + JSON.stringify(s && { path: s.path, trail: s.trail, t: s.t }));
    const p3 = await mp.evaluate(() => window.__box.pathAt(0.3));
    if (Math.hypot(mean(s.leaves) - p3.x, mean(s.leavesY) - p3.y) > 1e-5) throw new Error('after a reload the shape is off its path');
    await mp.evaluate(() => window.__anim.press('exit')); await mp.waitForTimeout(300);
    if ((await mp.evaluate(() => window.__box.count())) !== 2) throw new Error('exit did not put the path\'s circle back');
  } catch (e){
    failures.push(`[path] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} motion along a path and trails`);
  await mp.close();
}

/* MORPHS THAT KEEP THEIR CORNERS, AND EASING AND HOLDS (draw.html). A square and a five-pointed star,
   exact shapes, morph live as an exact shape: the square given ten corners (all on its outline, its
   own four among them), the star's ten at its two radii, the pose exact (never leaves) between them.
   A hold rests on the key exactly and leaves the middle where it was; a key added and a pose kept stay
   exact; the animated svg's frames are the same twenty cubics each; a reload keeps the exact morph,
   the ease and the hold; exit puts both shapes back exact. With "keep corners" off they morph as leaves. */
T.current = 'corners and timing';
{
  const mp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  mp.on('pageerror', e => failures.push(`[corners] ${e.message}`));
  await mp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await mp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const star = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 18 : 40; return (200 + r * Math.cos(a)).toFixed(3) + ',' + (60 + r * Math.sin(a)).toFixed(3); }).join(' ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120"><rect x="20" y="20" width="80" height="80" fill="#48c"/><polygon points="${star}" fill="#c84"/></svg>`;
    await mp.setInputFiles('#fLoad', { name: 'sq.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
    await mp.waitForTimeout(1200);
    await mp.keyboard.press('ControlOrMeta+a'); await mp.waitForTimeout(300);
    const live = () => mp.evaluate(() => { document.getElementById('bMorphLive').click(); /* (Animate itself goes straight in now, 14 Nov 2026) */ });
    await live(); await mp.waitForTimeout(300);
    const m = () => mp.evaluate(() => window.__box.morph());
    const at = async t => { await mp.evaluate(t => { const r = document.getElementById('morphT'); r.value = Math.round(t * 1000); r.dispatchEvent(new Event('input')); }, t); return m(); };
    let s = await at(0);
    if (!s || !s.exact || !s.lazy || s.leaves.length !== 10) throw new Error('the square and the star did not morph as an exact shape of ten corners: ' + JSON.stringify(s && { exact: s.exact, lazy: s.lazy, n: s.leaves.length }));
    const X = s.leaves, Y = s.leavesY, x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), e = 1e-6;
    if (!X.every((x, i) => Math.abs(x - x0) < e || Math.abs(x - x1) < e || Math.abs(Y[i] - y0) < e || Math.abs(Y[i] - y1) < e)) throw new Error('a corner given to the square is off its outline');
    for (const [cx, cy] of [[x0, y0], [x0, y1], [x1, y0], [x1, y1]])
      if (!X.some((x, i) => Math.abs(x - cx) < e && Math.abs(Y[i] - cy) < e)) throw new Error('the square lost a corner of its own');
    const mid = await at(0.5);
    if (!mid.lazy || !mid.exact || mid.leaves.length !== 10) throw new Error('half way the pose is not an exact shape');
    s = await at(1);
    const mx = s.leaves.reduce((a, b) => a + b) / 10, my = s.leavesY.reduce((a, b) => a + b) / 10;
    const rs = s.leaves.map((x, i) => Math.hypot(x - mx, s.leavesY[i] - my)).sort((a, b) => a - b);
    if (Math.abs(rs[9] / rs[0] - 40 / 18) > 0.01 || Math.abs(rs[4] / rs[0] - 1) > 0.01) throw new Error('the star did not arrive with its points and dips: ' + rs.map(r => r.toFixed(3)));
    // EASING AND HOLDS: rest on a key exactly, the middle unmoved
    await mp.evaluate(v => window.__anim.set('ease', v), 'inout');
    await mp.evaluate(() => window.__anim.set('hold', 40));
    const h0 = await at(0), h1 = await at(0.15), h5 = await at(0.5), h3 = await at(0.3);
    const diff = (a, b) => Math.max(...a.leaves.map((v, i) => Math.abs(v - b.leaves[i])), ...a.leavesY.map((v, i) => Math.abs(v - b.leavesY[i])));
    if (diff(h0, h1) > 1e-12) throw new Error('the hold did not rest on the key');
    if (diff(h5, mid) > 1e-9) throw new Error('easing moved the middle of the stretch');
    if (!(diff(h3, h0) > 1e-3) || !(diff(h3, mid) > 1e-3)) throw new Error('past the hold the blend did not move');
    await at(0.6);
    await mp.evaluate(() => window.__anim.press('addKey'));
    s = await m();
    if (s.K !== 3 || !s.exact) throw new Error('+ key did not make a third exact key');
    const n0 = await mp.evaluate(() => window.__box.count());
    await mp.evaluate(() => window.__anim.press('keep'));
    if ((await mp.evaluate(() => window.__box.count())) !== n0 + 1) throw new Error('keep did not drop a pose');
    const [dl] = await Promise.all([mp.waitForEvent('download', { timeout: 30000 }), mp.evaluate(() => window.__anim.press('svg'))]);
    const anim = (await readFile(await dl.path())).toString();
    const vals = (anim.match(/attributeName="d"[^>]*values="([^"]*)"/) || [, ''])[1].split(';'); // the outline's own frames
    const forms = new Set(vals.map(v => v.replace(/[^a-z]/gi, '') + ' ' + v.match(/-?\d*\.?\d+/g).length / 2)); // its commands, and how many points
    if (vals.length < 4 || forms.size !== 1 || !forms.has('Mlz 10')) throw new Error('the animated svg\'s frames are not ten sharp corners each: ' + [...forms]);
    await mp.waitForTimeout(1200);
    await mp.reload(); await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await mp.waitForTimeout(500);
    s = await m();
    if (!s || !s.exact || !s.lazy || s.K !== 3 || s.ease !== 'inout' || Math.abs(s.hold - 0.4) > 1e-9) throw new Error('the exact morph, ease and hold did not come back from a reload: ' + JSON.stringify(s && { exact: s.exact, K: s.K, ease: s.ease, hold: s.hold }));
    await mp.evaluate(() => window.__anim.press('exit')); await mp.waitForTimeout(300);
    await mp.keyboard.press('ControlOrMeta+a'); await mp.waitForTimeout(300);
    const back = await mp.evaluate(() => window.__box.shapes());
    if (back.length !== 3 || back.some(g => !g)) throw new Error('exit did not leave the square, the star and the kept pose as exact shapes: ' + JSON.stringify(back.map(g => g && g.n)));
    await mp.evaluate(() => window.__box.select([0, 2]));
    await mp.evaluate(() => { const c = document.getElementById('tMorphCorners'); c.checked = false; c.dispatchEvent(new Event('change')); });
    await live(); await mp.waitForTimeout(300);
    s = await m();
    if (!s || s.exact) throw new Error('with keep corners off the shapes did not morph as leaves');
  } catch (e){
    failures.push(`[corners] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} morphs that keep their corners, easing and holds`);
  await mp.close();
}

/* WHICH CORNER GOES TO WHICH (25 Dec 2026, Tom: "yes" to better morphs for shapes with corners). A flag, and the same flag
   made wider and moved, saved the way another program might: another first corner, the other way round, two sides cut in
   two. Every corner must go to its own, so the second flag's corners are the first's, wider and moved, one for one. */
T.current = 'pairing';
{
  const pp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  pp.on('pageerror', e => failures.push(`[pairing] ${e.message}`));
  await pp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await pp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await pp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const flag = [[20, 20], [110, 30], [90, 50], [105, 75], [32, 70], [32, 110], [20, 110]], wide = 1.4, there = ([x, y]) => [150 + wide * x, y + 5];
    let two = flag.map(there); two.splice(1, 0, [(two[0][0] + two[1][0]) / 2, (two[0][1] + two[1][1]) / 2]); two.splice(6, 0, [two[5][0], two[5][1] + 10]);
    two = [...two.slice(4), ...two.slice(0, 4)].reverse();
    const text = P => P.map(q => q.join(',')).join(' ');
    await pp.setInputFiles('#fLoad', { name: 'flags.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 130"><polygon points="${text(flag)}" fill="#48c"/><polygon points="${text(two)}" fill="#c84"/></svg>`) });
    await pp.waitForTimeout(1200);
    await pp.keyboard.press('ControlOrMeta+a'); await pp.waitForTimeout(300);
    await pp.evaluate(() => document.getElementById('bMorphLive').click()); await pp.waitForTimeout(300);
    const at = t => pp.evaluate(t => { const r = document.getElementById('morphT'); r.value = Math.round(t * 1000); r.dispatchEvent(new Event('input')); return window.__box.morph(); }, t);
    const a = await at(0), b = await at(1);
    if (!a || !a.exact) throw new Error('the two flags did not morph as exact shapes');
    if (a.leaves.length !== 9) throw new Error('the flags have ' + a.leaves.length + ' corners between them, not their seven and the two cut sides');
    const mean = v => v.reduce((x, y) => x + y) / v.length, size = Math.max(...a.leaves) - Math.min(...a.leaves), A = [a.leaves, a.leavesY], B = [b.leaves, b.leavesY];
    // (where a cut side's extra corner falls on the other flag is found to about a 128th of the way round)
    const off = Math.max(...[wide, 1].map((k, q) => Math.max(...A[q].map((v, j) => Math.abs(B[q][j] - mean(B[q]) - k * (v - mean(A[q]))))))) / size;
    if (off > 0.05) throw new Error('a corner of the flag went to another place on it, ' + (100 * off).toFixed(0) + '% of its size away');
  } catch (e) {
    failures.push(`[pairing] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} each corner of a drawing goes to its own in another copy of it`);
  await pp.close();
}

/* HOLES THAT MORPH (25 Dec 2026). A square with a round hole, a tall shape with two holes and a triangle with none, one
   after another round a loop: each key is drawn with its own holes, the sizes they had; on the way every hole lies in
   the outline and none jumps in size; the svg file has as many rings in every frame, and the .tvfs says it is
   version 3. A shape moved at a key takes its holes along, and moved between keys is a key with holes; a kept pose has
   the holes it was drawn with; and a reload brings them all back. */
T.current = 'holes';
{
  const zlib = await import('node:zlib');
  const hp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  hp.on('pageerror', e => failures.push(`[holes] ${e.message}`));
  await hp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  const sq = (x, y, s) => `M${x} ${y}h${s}v${s}h${-s}Z`, ci = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const paths = [sq(20, 20, 100) + ci(70, 70, 26), 'M170 10h60a30 30 0 0 1 30 30v100a30 30 0 0 1 -30 30h-60Z' + sq(190, 30, 36) + ci(212, 125, 22), 'M330 130L390 20L450 130Z'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 180">${paths.map(d => `<path d="${d}" fill="#4f8fd6" fill-rule="evenodd"/>`).join('')}</svg>`;
  const at = t => hp.evaluate(t => {
    if (t != null) window.__box.seek(t);
    window.__box.select([0]);
    const r = window.__box.rings()[0], s = window.__box.shapes()[0], A = R => Math.abs(R.x.reduce((a, x, i) => { const j = (i + 1) % R.x.length; return a + x * R.y[j] - R.x[j] * R.y[i]; }, 0)) / 2;
    const inside = (x, y) => { let on = false; for (let i = 0, j = r.x.length - 1; i < r.x.length; j = i++) if (r.y[i] > y !== r.y[j] > y && x < (r.x[j] - r.x[i]) * (y - r.y[i]) / (r.y[j] - r.y[i]) + r.x[i]) on = !on; return on; };
    return { x: r.x, y: r.y, holes: r.holes, n: r.holes.length, drawn: s.drawn, own: A(r), cut: r.holes.reduce((a, h) => a + A(h), 0), inside: r.holes.every(h => h.x.every((x, i) => inside(x, h.y[i]))) };
  }, t);
  const mean = v => v.reduce((a, b) => a + b, 0) / v.length, K = [1 / 6, 1 / 2, 5 / 6];
  const ready = async () => { await hp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await hp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box.morph(), null, { timeout: 15000 }); await hp.waitForTimeout(700); };
  const move = async (dx, dy) => { // the live shape, taken by its body, between a corner and the holes
    const p = await hp.evaluate(() => { const r = window.__box.rings()[0], on = (v, f) => Math.min(...v) + f * (Math.max(...v) - Math.min(...v)); return window.__box.toPx(on(r.x, 0.2), on(r.y, 0.5) - 0.3 * (on(r.y, 1) - on(r.y, 0))); });
    await hp.mouse.move(p.x, p.y); await hp.mouse.down(); await hp.mouse.move(p.x + dx, p.y + dy, { steps: 6 }); await hp.mouse.up(); await hp.waitForTimeout(250);
  };
  try {
    await hp.goto(new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify({ v: 1, name: 'holes', svg, play: false, loop: 2, morphs: [[0, 1, 2]] }))).toString('base64url'), { waitUntil: 'load' });
    await ready();
    const d = await hp.evaluate(() => window.__box.morphDiag()[0]);
    if (!d.exact || d.K !== 3) throw new Error('shapes with holes did not morph as exact shapes: ' + JSON.stringify(d));
    const keys = []; for (const t of K) keys.push(await at(t));
    if (keys.map(k => k.n).join() !== '1,2,0') throw new Error('the keys are drawn with ' + keys.map(k => k.n) + ' holes, not 1, 2 and 0');
    // drawn, against the square's 10,000: less the holes it had
    const unit = keys[0].own / 10000, want = [10000 - Math.PI * 26 ** 2, 60 * 160 + 30 * 160 - (2 - Math.PI / 2) * 30 ** 2 - 36 ** 2 - Math.PI * 22 ** 2, 6600];
    keys.forEach((k, i) => { if (Math.abs(k.drawn / unit / want[i] - 1) > 0.005) throw new Error('key ' + (i + 1) + ' covers ' + (k.drawn / unit).toFixed(0) + ', not ' + want[i].toFixed(0)); });
    const N = 60, way = []; for (let i = 0; i <= N; i++) way.push(await at(K[0] + (K[2] - K[0]) * i / N));
    if (way.slice(1, -1).some(p => p.n !== 2 && p.cut > 1e-3 * p.own)) throw new Error('the holes on the way: ' + way.map(p => p.n));
    if (way.some(p => !p.inside)) throw new Error('a hole lies outside the outline on the way');
    const step = Math.max(...way.slice(1).map((p, i) => Math.abs(p.cut - way[i].cut))) / Math.max(...way.map(p => p.cut));
    if (step > 0.1) throw new Error('the holes jump by ' + (100 * step).toFixed(0) + '% of their size in a ' + N + 'th of the way');
    const out = await hp.evaluate(() => ({ svg: window.__box.morphSvg({}), v: window.__box.tvfScene().v }));
    const forms = new Set((out.svg.match(/attributeName="d"[^>]*values="([^"]*)"/) || [, ''])[1].split(';').map(f => f.replace(/[^A-Z]/g, '')));
    if (forms.size !== 1 || ([...forms][0].match(/M/g) || []).length !== 3 || !/fill-rule="evenodd"/.test(out.svg)) throw new Error('the svg\'s frames are not all one outline and two holes: ' + [...forms]);
    if (out.v !== 3) throw new Error('the .tvfs says it is version ' + out.v);
    // moved at a key: the hole goes along, and its place in the shape is what it was
    const place = p => p.holes.map(h => [mean(h.x) - mean(p.x), mean(h.y) - mean(p.y)]).flat(), far = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    await at(K[0]); await move(40, 30);
    const moved = await at(K[0]), size = Math.sqrt(keys[0].own);
    if (Math.abs(mean(moved.x) - mean(keys[0].x)) < 0.02 * size || moved.n !== 1 || far(place(moved), place(keys[0])) > 1e-6 * size) throw new Error('a shape moved at a key did not take its hole along');
    const was = await at(0.3); await move(0, 30);
    let m = await hp.evaluate(() => window.__box.morph()), now = await at(0.3);
    if (m.K !== 4 || now.n !== 2 || far(place(now), place(was)) > 1e-3 * size) throw new Error('a shape moved between keys: ' + m.K + ' keys, ' + now.n + ' holes, ' + far(place(now), place(was)) / size);
    const end = await at(m.runs[0].times[3]); if (end.n) throw new Error('the triangle has a hole after the edits');
    await at(0.3); await hp.evaluate(() => window.__anim.press('keep')); await hp.waitForTimeout(200);
    const kept = await hp.evaluate(() => { window.__box.select([1]); const s = window.__box.shapes()[0]; return s && { holes: s.holes.length, drawn: s.drawn }; });
    if (!kept || kept.holes !== 2 || Math.abs(kept.drawn / now.drawn - 1) > 1e-6) throw new Error('the kept pose: ' + JSON.stringify(kept));
    const last = await at(0.6);
    await hp.waitForTimeout(1200); await hp.reload(); await ready();
    const back = await at(0.6);
    if (back.n !== last.n || Math.abs(back.drawn / last.drawn - 1) > 1e-6 || far(place(back), place(last)) > 1e-6 * size) throw new Error('the holes did not come back from a reload');
  } catch (e) {
    failures.push(`[holes] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} holes morph with their shapes, and open and close`);
  await hp.close();
}

/* HOLES THAT KEEP APART (26 Dec 2026). Three holes in a row that become three in a column, and an L with a hole in each arm
   that becomes a tall bar with two: at a hundred places on the way no hole lies on another or outside the outline, none
   goes away or jumps in size, and at the keys each is as it was drawn. The same round a loop of three keys, and in the
   svg file's frames. */
T.current = 'holes apart';
{
  const zlib = await import('node:zlib');
  const hp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  hp.on('pageerror', e => failures.push(`[holes apart] ${e.message}`));
  await hp.route(/fonts\.g/, r => r.abort());
  const before = failures.length, sq = (x, y, w, h = w) => `M${x} ${y}h${w}v${h}h${-w}Z`;
  const row = sq(10, 10, 130) + [22, 62, 102].map(x => sq(x, 22, 26, 106)).join(''), column = sq(170, 10, 130) + [22, 62, 102].map(y => sq(182, y, 106, 26)).join(''),
    ell = 'M330 10h40v90h90v40h-130Z' + sq(338, 18, 24, 50) + sq(400, 108, 50, 24), bar = sq(500, 10, 50, 130) + sq(510, 20, 30, 45) + sq(510, 85, 30, 45);
  const scene = morphs => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify({ v: 1, name: 'apart', play: false, loop: 2, morphs,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 570 150">${[row, column, ell, bar].map(d => `<path d="${d}" fill="#4f8fd6" fill-rule="evenodd"/>`).join('')}</svg>` }))).toString('base64url');
  const way = () => hp.evaluate(() => {
    const inside = (R, x, y) => { let on = false; for (let i = 0, j = R.x.length - 1; i < R.x.length; j = i++) if (R.y[i] > y !== R.y[j] > y && x < (R.x[j] - R.x[i]) * (y - R.y[i]) / (R.y[j] - R.y[i]) + R.x[i]) on = !on; return on; },
      area = R => Math.abs(R.x.reduce((a, x, i) => { const j = (i + 1) % R.x.length; return a + x * R.y[j] - R.x[j] * R.y[i]; }, 0)) / 2,
      edge = R => R.x.flatMap((x, i) => { const j = (i + 1) % R.x.length; return Array.from({ length: 20 }, (_, q) => [x + q / 20 * (R.x[j] - x), R.y[i] + q / 20 * (R.y[j] - R.y[i])]); }),
      M = window.__box.morph();
    return M.runs.map((_, r) => Array.from({ length: 101 }, (_, q) => {
      window.__box.seek(q / 100); window.__box.select([r]);
      const R = window.__box.rings()[0], E = R.holes.map(edge);
      return { n: R.holes.length, out: E.flat().filter(p => !inside(R, ...p)).length, on: E.reduce((s, e, i) => s + e.filter(p => R.holes.some((h, j) => j !== i && inside(h, ...p))).length, 0), share: R.holes.map(area).reduce((a, b) => a + b, 0) / area(R) };
    }));
  });
  try {
    for (const [name, morphs, want] of [['two keys', [[0, 1], [2, 3]], [[3 * 26 * 106 / 130 ** 2, 3 * 26 * 106 / 130 ** 2], [2400 / 8800, 2700 / 6500]]], ['a loop of three', [[0, 1, 3]], null]]) {
      await hp.goto('about:blank'); await hp.goto(scene(morphs), { waitUntil: 'load' });
      await hp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await hp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box.morph(), null, { timeout: 15000 }); await hp.waitForTimeout(500);
      const runs = await way(); // (the loop's holes grow by 4.6% of the shape in a step where they do not meet)
      runs.forEach((W, r) => {
        const on = W.filter(p => p.on), out = W.filter(p => p.out), step = Math.max(...W.slice(1).map((p, i) => Math.abs(p.share - W[i].share)));
        if (on.length || out.length) throw new Error(`${name}, shape ${r + 1}: holes on each other at ${on.length} places of 101, outside the outline at ${out.length}`);
        if (want && W.some(p => p.n !== W[0].n)) throw new Error(`${name}, shape ${r + 1}: the holes on the way: ${[...new Set(W.map(p => p.n))]}`);
        if (step > (want ? 0.04 : 0.08)) throw new Error(`${name}, shape ${r + 1}: the holes jump by ${(100 * step).toFixed(1)}% of the shape in a hundredth of the way`);
        if (want) [W[0], W[100]].forEach((p, k) => { if (Math.abs(p.share - want[r][k]) > 1e-3) throw new Error(`${name}, shape ${r + 1}: key ${k + 1}'s holes are ${p.share.toFixed(4)} of it, not ${want[r][k].toFixed(4)}`); });
      });
      if (!want) continue;
      // the svg's frames, half way: the first shape's three holes as far apart
      const boxes = await hp.evaluate(() => {
        const div = document.createElement('div'); div.innerHTML = window.__box.morphSvg({}); document.body.append(div); // (the browser says where it is, a quarter of the way through out and back)
        const s = div.querySelector('svg'), dur = +/dur="([\d.]+)s"/.exec(div.innerHTML)[1]; s.pauseAnimations(); s.setCurrentTime(dur / 4);
        const rings = getComputedStyle(s.querySelector('path > title').parentNode).d.replace(/^path\("|"\)$/g, '').split('M').slice(2), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.append(p);
        const out = rings.map(d => { p.setAttribute('d', 'M' + d); const b = p.getBBox(); return [b.x, b.x + b.width, b.y, b.y + b.height]; }); div.remove(); return out;
      });
      if (boxes.length !== 3 || boxes.some((a, i) => boxes.some((b, j) => j < i && a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3]))) throw new Error('the svg\'s holes half way: ' + JSON.stringify(boxes));
    }
  } catch (e) {
    failures.push(`[holes apart] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} holes keep off each other and in the outline on the way`);
  await hp.close();
}

/* MANY SHAPES AT ONCE (26 Dec 2026). Sixty shapes made one morph, every fourth an open line, so all go by their leaves, as many as the finest of them has; then three
   hundred and sixty closed ones with curved edges, which go by their corners. At each key the shape is that shape as it was
   drawn. And the page is not held for long: the measure is how long one circle takes this machine to be brought from 1,024
   leaves to 2,048 by weighing them all (tvf.resample), which every shape used to cost at least twice. */
T.current = 'many at once';
{
  const zlib = await import('node:zlib');
  const mp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  mp.on('pageerror', e => failures.push(`[many at once] ${e.message}`));
  await mp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  const star = (x, y, n, r) => 'M' + Array.from({ length: 2 * n }, (_, i) => `${(x + (i % 2 ? r / 2 : r) * Math.cos(Math.PI * i / n)).toFixed(2)} ${(y + (i % 2 ? r / 2 : r) * Math.sin(Math.PI * i / n)).toFixed(2)}`).join('L'),
    leaf = (x, y, n, r) => 'M' + Array.from({ length: n }, (_, i) => { const p = a => `${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`, q = (a, s) => `${(x + s * r * Math.cos(a)).toFixed(2)} ${(y + s * r * Math.sin(a)).toFixed(2)}`, a = 2 * Math.PI * i / n + n, b = a + 2 * Math.PI / n; return (i ? '' : p(a)) + `C${q(a + 0.3 / n, 1.5)} ${q(b - 0.3 / n, 1.5)} ${p(b)}`; }).join('');
  const at = (i, wide) => [30 + 40 * (i % wide), 30 + 40 * Math.floor(i / wide)];
  const scene = d => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify({ v: 1, name: 'many', play: false, loop: 2,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 640">${d.join('')}</svg>` }))).toString('base64url');
  try {
    for (const [name, n, make, exact, most] of [
      ['sixty by their leaves', 60, i => i % 4 === 3 ? `<path d="M${at(i, 20)[0] - 15} ${at(i, 20)[1]}l12 ${-10 - i % 7}l18 ${8 + i % 5}" fill="none" stroke="#335577" stroke-width="2"/>` : `<path d="${star(...at(i, 20), i === 5 ? 90 : 3 + i % 6, 17)}" fill="#4f8fd6"/>`, false, 12],
      ['three hundred and sixty by their corners', 360, i => `<path d="${(i % 2 ? leaf : star)(...at(i, 24), 3 + i % 23, 12)}" fill="#4f8fd6"/>`, true, 17]]) {
      await mp.goto('about:blank'); await mp.goto(scene(Array.from({ length: n }, (_, i) => make(i))), { waitUntil: 'load' });
      await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await mp.waitForFunction(n => window.__box.count() === n, n, { timeout: 15000 }); await mp.waitForTimeout(500);
      const got = await mp.evaluate(async n => {
        const long = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), all = Array.from({ length: n }, (_, i) => i);
        window.__box.select(all); const was = window.__box.rings().map(R => ({ x: Array.from(R.x), y: Array.from(R.y) }));
        await long(); let t = performance.now(); document.getElementById('bMorphLive').click(); await long(); const ms = performance.now() - t;
        const C = tvf.circle(1024, { r: 1 }); t = performance.now(); C.clone().resample(2048); const one = performance.now() - t, M = window.__box.morph();
        // a key's pose against the shape it was drawn as, as a share of its size: by leaves, the farthest any is off its outline;
        // by corners, the farthest any corner of it is from one of the key's
        const off = all.map(k => { const P = window.__box.morphPoses((k + 0.5) / n)[0], R = was[k], size = Math.max(Math.max(...R.x) - Math.min(...R.x), Math.max(...R.y) - Math.min(...R.y)), m = R.x.length; let worst = 0;
          if (M.exact) return Math.max(...R.x.map((x, i) => P.x.reduce((d, v, j) => Math.min(d, Math.hypot(v - x, P.y[j] - R.y[i])), Infinity))) / size;
          P.x.forEach((x, i) => { const y = P.y[i]; let d = Infinity; for (let j = 0; j < m; j++) { const q = (j + 1) % m, a = R.x[q] - R.x[j], b = R.y[q] - R.y[j], u = Math.max(0, Math.min(1, ((x - R.x[j]) * a + (y - R.y[j]) * b) / (a * a + b * b || 1))); d = Math.min(d, Math.hypot(x - R.x[j] - u * a, y - R.y[j] - u * b)); } worst = Math.max(worst, d); });
          return worst / size; });
        return { ms, one, K: M && M.K, exact: M && M.exact, N: M && M.leaves.length, off: Math.max(...off) };
      }, n);
      if (process.env.SHOW) console.log(name, JSON.stringify(got), (got.ms / got.one).toFixed(1));
      if (got.K !== n || got.exact !== exact) throw new Error(`${name}: ${JSON.stringify(got)}`);
      if (!(got.off < 0.01)) throw new Error(`${name}: a key is ${(100 * got.off).toFixed(1)}% of its size off the shape it was`);
      if (got.ms > most * got.one) throw new Error(`${name}: the page was held for ${Math.round(got.ms)} ms, ${(got.ms / got.one).toFixed(0)} times what one circle takes here and not ${most}`);
    }
  } catch (e) {
    failures.push(`[many at once] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} many shapes made live at once, each as it was, and the page not held`);
  await mp.close();
}

/* DRAWINGS OF SEVERAL PIECES (25 Dec 2026). Two drawings, each a group: a face (a disc, two eyes, a mouth) and a house
   (a wall, a roof, a door, two windows, a sun apart from it), the pieces in no matching order. Pressed live, each
   drawing is one key: a morph a piece, one leading and the rest its pieces, each end drawn as the drawing was, a piece
   left over shut to a point and out of sight. A spin given to the drawing turns it as one; the timeline has one row
   for it; a key moved takes every piece along; a kept pose is a group. The scene link, the .tvfs, the svg and a reload
   carry it, and exit puts both groups back. Then a scene that says it itself, its keys lists of shapes: three drawings
   round a loop and back to the first, two of them of overlapping pieces drawn the other way about; and a lens, whose
   outline has two corners. */
T.current = 'pieces';
{
  const zlib = await import('node:zlib');
  const pp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  pp.on('pageerror', e => failures.push(`[pieces] ${e.message}`));
  await pp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  const sq = (x, y, w, h = w) => `M${x} ${y}h${w}v${h}h${-w}Z`, ci = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const face = [[ci(100, 100, 80), '#e8c060'], [ci(70, 80, 10), '#333333'], [ci(130, 80, 10), '#333333'], [sq(65, 125, 70, 14), '#a03030']],
    house = [['M440 20l80 50h-160Z', '#a03030'], [sq(370, 70, 140, 110), '#e8c060'], [sq(425, 130, 30, 50), '#604020'], [sq(385, 90, 22), '#333333'], [sq(473, 90, 22), '#333333'], [ci(560, 40, 16), '#f0a020']];
  const svgOf = d => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 200">${d.map(([p, f]) => `<path d="${p}" fill="${f}"/>`).join('')}</svg>`;
  const link = d => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1, name: 'pieces', play: false, loop: 2 }, d)))).toString('base64url');
  const open = (d, live) => go(link(d), live), go = async (href, live) => {
    await pp.goto('about:blank'); await pp.goto(href, { waitUntil: 'load' });
    await pp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await pp.waitForFunction(live => !/scene=/.test(location.hash) && window.__box.count() && (!live || window.__box.morph()), live, { timeout: 15000 }); await pp.waitForTimeout(600);
  };
  // what is drawn at t: every shape seen, in its order, as its box, its colour and the group it is in
  const at = t => pp.evaluate(t => {
    if (t != null) window.__box.seek(t);
    return window.__box.drawnShapes().map(s => ({ x: (s.box[0] + s.box[2]) / 2, y: (s.box[1] + s.box[3]) / 2, w: s.box[2] - s.box[0], h: s.box[3] - s.box[1], fill: s.fill, gid: s.gid }));
  }, t);
  const off = (a, b) => { const s = Math.max(...b.map(q => q.w)); return a.length !== b.length ? Infinity : Math.max(...a.map((p, i) => p.fill !== b[i].fill ? Infinity : Math.max(...['x', 'y', 'w', 'h'].map(k => Math.abs(p[k] - b[i][k]))) / s)); };
  const set = shapes => shapes.slice().sort((a, b) => a.fill < b.fill ? -1 : a.fill > b.fill ? 1 : a.x - b.x); // whatever their order
  const group = async is => { await pp.evaluate(is => window.__box.select(is), is); await pp.keyboard.press('g'); await pp.waitForTimeout(80); };
  // the whole drawing picked, as a click on any piece of it does, and spun
  const spin = v => pp.evaluate(v => { window.__box.select([0, 1, 2, 3, 4, 5]); const e = document.getElementById('mrSpin'); e.value = v; e.dispatchEvent(new Event('change')); }, v);
  const say = v => JSON.stringify(v).slice(0, 300);
  try {
    await open({ svg: svgOf([...face, ...house]), exact: true, morphs: [] });
    const all = await at(), F = all.slice(0, 4), H = all.slice(4);
    await group([0, 1, 2, 3]); await group([4, 5, 6, 7, 8, 9]);
    await pp.keyboard.press('ControlOrMeta+a'); await pp.waitForTimeout(100);
    await pp.evaluate(() => document.getElementById('bMorphLive').click()); await pp.waitForTimeout(300);
    let m = await pp.evaluate(() => window.__box.morph());
    if (!m || m.K !== 2 || m.runs.length !== 6 || m.runs.some(r => !r.exact)) throw new Error('two drawings of four and six pieces went live as ' + (m && [m.K + ' keys', m.runs.length + ' morphs']));
    const lead = m.runs.findIndex(r => r.parent < 0);
    if (m.runs.some((r, i) => r.parent !== (i === lead ? -1 : lead))) throw new Error('the pieces do not ride one of them: ' + m.runs.map(r => r.parent));
    const ends = [await at(0), await at(1)];
    if (off(set(ends[0]), set(F)) > 1e-3 || off(set(ends[1]), set(H)) > 1e-3) throw new Error('an end is not the drawing: ' + off(set(ends[0]), set(F)) + ', ' + off(set(ends[1]), set(H)));
    if (new Set(ends.flat().map(s => s.gid)).size !== 1 || ends[0][0].gid == null) throw new Error('the live pieces are not one group');
    // each piece to the one like it: at every moment two dark ones level with each other, and the big one under them
    for (const t of [0.25, 0.5, 0.75]) {
      const S = await at(t), dark = S.filter(s => s.fill === '#333333'), size = Math.max(...S.map(s => s.w));
      if (S.length !== 6 || dark.length !== 2 || Math.abs(dark[0].y - dark[1].y) > 0.02 * size || S[0].w < 0.8 * size && S[1].w < 0.8 * size) throw new Error('on the way at ' + t + ': ' + say(S));
    }
    // the drawing spun: its pieces turned about the lead as one, each as far from it as it was
    await spin(1);
    m = await pp.evaluate(() => { window.__box.seek(0.0); return window.__box.morph(); });
    if (m.runs.filter(r => r.spin).length !== 1 || !m.runs[lead].spin) throw new Error('the spin was given to ' + m.runs.map(r => r.spin));
    const far = async t => pp.evaluate(([t, lead]) => { window.__box.seek(t); const R = window.__box.morph().runs; return R.map(r => [r.x0 - R[lead].x0, r.y0 - R[lead].y0]); }, [t, lead]);
    const spun = await far(0.3);
    await spin(0);
    const still = await far(0.3), size = Math.max(...still.map(v => Math.hypot(...v))), a = 2 * Math.PI * 0.3;
    const turned = s => Math.max(...still.map(([x, y], i) => Math.hypot(Math.cos(s * a) * x - Math.sin(s * a) * y - spun[i][0], Math.sin(s * a) * x + Math.cos(s * a) * y - spun[i][1])));
    if (Math.min(turned(1), turned(-1)) > 1e-6 * size) throw new Error('the drawing does not turn as one: ' + Math.min(turned(1), turned(-1)) / size);
    await spin(1);
    // the timeline: one row; its loop button plays every piece once
    const rows = await pp.evaluate(async () => { window.__anim.press('timeline'); await new Promise(r => setTimeout(r, 200)); const n = document.querySelectorAll('#tlRows .tl-row').length; document.querySelector('#tlRows .tl-once').click(); const c = window.__box.morph().runs.filter(r => r.clip).length; document.querySelector('#tlRows .tl-once').click(); window.__anim.press('timeline'); return [n, c]; });
    if (rows.join() !== '1,6') throw new Error('the timeline: ' + rows[0] + ' rows, and played once by ' + rows[1] + ' of 6');
    // everywhere it goes: the scene link, the .tvfs in the player, the svg
    const poses = await pp.evaluate(() => [0, 0.2, 0.5, 0.9, 1].map(t => window.__box.morphPoses(t))), box = P => [Math.min(...P.x), Math.max(...P.x), Math.min(...P.y), Math.max(...P.y)];
    const apart = (U, V) => { const s = Math.max(...U.flat().map(P => box(P)[1] - box(P)[0])); return Math.max(...U.flatMap((R, i) => R.map((P, k) => Math.max(...box(P).map((v, j) => Math.abs(v - box(V[i][k])[j]))) / s))); };
    const out = await pp.evaluate(() => ({ svg: window.__box.morphSvg({}), tvfs: window.__box.tvfScene(), link: null }));
    out.link = await pp.evaluate(() => window.__sceneShare().then(r => r && r.link));
    const doc = await pp.evaluate(s => { const d = new DOMParser().parseFromString(s, 'image/svg+xml'); return { bad: !!d.querySelector('parsererror'), paths: d.querySelectorAll('path').length, shut: [...d.querySelectorAll('animate[attributeName="opacity"]')].map(a => a.getAttribute('values').split(';')).filter(v => +v[0] === 0).length }; }, out.svg);
    if (doc.bad || doc.paths !== 6 || doc.shut !== 2) throw new Error('the svg: ' + say(doc));
    if (out.tvfs.morphs.filter(q => q.own.piece).length !== 5) throw new Error('the .tvfs has ' + out.tvfs.morphs.filter(q => q.own.piece).length + ' pieces');
    await pp.waitForTimeout(1200); await pp.reload(); await pp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await pp.waitForTimeout(700);
    if (apart(poses, await pp.evaluate(() => [0, 0.2, 0.5, 0.9, 1].map(t => window.__box.morphPoses(t)))) > 1e-6) throw new Error('a reload changed it');
    // moved at a key, by the disc: every piece goes along, and the other key stays
    await spin(0);
    const k0 = await at(0), k1 = await at(1); await at(0);
    const p = await pp.evaluate(([x, y]) => window.__box.toPx(x, y), [k0[0].x, k0[0].y + 0.35 * k0[0].h]);
    await pp.mouse.move(p.x, p.y); await pp.mouse.down(); await pp.mouse.move(p.x + 60, p.y + 40, { steps: 6 }); await pp.mouse.up(); await pp.waitForTimeout(300);
    const n0 = await at(0), n1 = await at(1), dx = n0[0].x - k0[0].x, dy = n0[0].y - k0[0].y;
    if (Math.abs(dx) < 0.05 * k0[0].w || off(n0, k0.map(s => Object.assign({}, s, { x: s.x + dx, y: s.y + dy }))) > 1e-6 || off(n1, k1) > 1e-6) throw new Error('moved at a key: ' + say([dx, dy, off(n1, k1)]));
    // kept: the pose as a group of its own, without what is shut there
    const n = await pp.evaluate(() => { window.__box.seek(0); window.__anim.press('keep'); return window.__box.count(); });
    await pp.waitForTimeout(150);
    const kept = (await at(0)).slice(4);
    if (n !== 10 || kept.length !== 4 || new Set(kept.map(s => s.gid)).size !== 1 || kept[0].gid == null || kept[0].gid === n0[0].gid || off(kept, n0) > 1e-6) throw new Error('the kept pose: ' + n + ' shapes, ' + say(kept));
    await pp.evaluate(() => window.__anim.press('exit')); await pp.waitForTimeout(300);
    const back = await at();
    if (back.length !== 14 || off(back.slice(0, 10), all) > 1e-6 || new Set(back.slice(0, 4).map(s => s.gid)).size !== 1 || new Set(back.slice(4, 10).map(s => s.gid)).size !== 1 || back[0].gid === back[4].gid) throw new Error('exit did not put the two groups back: ' + say(back.map(s => s.gid)));
    // the scene the editor wrote, opened: the same drawing at every moment
    if (!out.link) throw new Error('no scene link');
    await go(out.link, true);
    const again = await pp.evaluate(() => [0, 0.2, 0.5, 0.9, 1].map(t => window.__box.morphPoses(t))), one = U => { const B = U[2].map(box), x = B.map(b => [b[0], b[1]]).flat(), y = B.map(b => [b[2], b[3]]).flat(), s = Math.max(...x) - Math.min(...x); return U.map(R => R.map(P => ({ x: P.x.map(v => (v - Math.min(...x)) / s), y: P.y.map(v => (v - Math.min(...y)) / s) }))); };
    if (again[0].length !== 6 || apart(one(poses), one(again)) > 0.01) throw new Error('the scene link: ' + again[0].length + ' morphs, ' + apart(one(poses), one(again)) + ' apart');
    if ((await at(0)).length !== 4) throw new Error('the scene link shows ' + (await at(0)).length + ' pieces at the face');
    // said in a scene: three drawings and the first again; a disc on a square, then a disc under a bar; and a lens
    const lens = 'M40 300q40 -40 80 0q-40 40 -80 0Z';
    const parts = [[sq(20, 220, 90), '#3060a0'], [ci(65, 265, 25), '#e08030'], [ci(265, 265, 45), '#e08030'], [sq(200, 255, 130, 20), '#3060a0'], [sq(380, 220, 40), '#3060a0'], [ci(450, 240, 20), '#e08030'], [lens.replace('M40 300', 'M480 300'), '#30a060']];
    await open({ svg: svgOf(parts).replace('600 200', '600 400'), exact: true, morphs: [{ keys: [[0, 1], [2, 3], [4, 5, 6], [0, 1]], spin: 1, rate: 1 }] }, true);
    m = await pp.evaluate(() => window.__box.morph());
    if (m.K !== 4 || m.runs.filter(r => r.parent < 0).length !== 1 || m.runs.filter(r => r.spin).length !== 1 || m.runs.some(r => !r.exact)) throw new Error('keys that are lists of shapes: ' + say([m.K, m.runs.map(r => [r.parent, r.spin])]));
    const seen = []; for (const t of [1 / 8, 3 / 8, 5 / 8, 7 / 8]) seen.push((await at(t)).map(s => s.fill).join());
    if (seen.join(' ') !== '#3060a0,#e08030 #e08030,#3060a0 #3060a0,#e08030,#30a060 #3060a0,#e08030' && !(seen[0] === '#3060a0,#e08030' && seen[1] === '#e08030,#3060a0' && seen[2].split(',').length === 3 && seen[3] === seen[0])) throw new Error('what lies over what at the keys: ' + seen.join(' '));
    // a key made where a piece is out of sight does not bring it in
    const hid = []; for (const t of [0.2, 0.3, 0.45, 0.7, 0.8]) hid.push([t, (await at(t)).length]);
    const [t3, n3] = hid.sort((a, b) => a[1] - b[1])[0]; await at(t3); await pp.evaluate(() => window.__anim.press('addKey')); await pp.waitForTimeout(150);
    const n4 = (await at()).length; // where the clock now stands, which is on the new key
    if (n3 > 2 || n4 !== n3 || (await pp.evaluate(() => window.__box.morph().K)) !== 5) throw new Error('a new key shows ' + n4 + ' pieces where ' + n3 + ' were seen');
    // a hole whose outline has two corners: kept when its shape goes live, and through a reload
    await open({ svg: svgOf([[sq(20, 20, 160) + 'M60 100q40 -40 80 0q-40 40 -80 0Z', '#3060a0'], [sq(300, 20, 160) + ci(380, 100, 40), '#3060a0']]).replace('<path ', '<path fill-rule="evenodd" '), exact: true, morphs: [[0, 1]] }, true);
    const eye = () => pp.evaluate(() => { window.__box.seek(0); window.__box.select([0]); const r = window.__box.rings()[0]; return r.holes.length && Math.max(...r.holes[0].x) - Math.min(...r.holes[0].x) > 0.45 * (Math.max(...r.x) - Math.min(...r.x)); });
    if (!await eye()) throw new Error('a hole with two corners was lost when its shape went live');
    await pp.waitForTimeout(1200); await pp.reload(); await pp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await pp.waitForTimeout(700);
    if (!await eye()) throw new Error('a hole with two corners was lost in a reload');
    // words set as text: each a drawing of its letters
    await open({ svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 200"><text x="20" y="120" font-size="80" fill="#3060a0">LIT</text><text x="300" y="120" font-size="80" fill="#e08030">LIVE</text></svg>', exact: true, morphs: [{ keys: [[0], [1]] }] }, true);
    m = await pp.evaluate(() => window.__box.morph());
    if (m.K !== 2 || m.runs.length !== 4 || (await at(0)).length !== 3 || (await at(1)).length !== 4) throw new Error('a word into a longer one: ' + say([m.K, m.runs.length]));
  } catch (e) {
    failures.push(`[pieces] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} drawings of several pieces morph piece by piece, and move as one`);
  await pp.close();
}

/* LINES THAT MATCH (25 Dec 2026). Open lines with different numbers of corners, drawn opposite ways: one line all the way,
   each end of the morph the line as drawn, its left end the left end throughout. A line into an outline with no fill: open,
   its ends meeting at the outline. Two icons in strokes, a ring and a handle, a square and a flap: two morphs and nothing
   shut, though no line has as many corners as its partner. The strip's corners buttons swap a line's ends. The scene link,
   the .tvfs, the svg and a reload keep a line a line, and exit puts the lines back. An outline with no fill into a filled
   one: the fill comes in with the morph. */
T.current = 'lines';
{
  const zlib = await import('node:zlib');
  const lp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  lp.on('pageerror', e => failures.push(`[lines] ${e.message}`));
  await lp.route(/fonts\.g/, r => r.abort());
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 300);
  const ink = d => `<path d="${d}" fill="none" stroke="#334466" stroke-width="2"/>`, solid = d => `<path d="${d}" fill="#c04030"/>`;
  const go = async (href, live) => {
    await lp.goto('about:blank'); await lp.goto(href, { waitUntil: 'load' });
    await lp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await lp.waitForFunction(live => !/scene=/.test(location.hash) && window.__box.count() && (!live || window.__box.morph()), live, { timeout: 15000 }); await lp.waitForTimeout(500);
  };
  const open = (paths, morphs) => go(new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify({ v: 1, name: 'lines', play: false, loop: 2, exact: true, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 200">${paths.join('')}</svg>`, morphs }))).toString('base64url'), morphs.length > 0);
  // the live morphs' keys, as the .tvfs has them: whether a line, whether shut, and each key's first and last corner and its box
  const keys = () => lp.evaluate(() => window.__box.tvfScene().morphs.map(m => !m.exact ? { keys: [], leaves: true } : ({ open: m.open, exact: m.exact, n: m.keys[0].x.length, keys: m.keys.map(k => ({ a: [k.x[0], k.y[0]], b: [k.x[k.x.length - 1], k.y[k.y.length - 1]], w: Math.max(...k.x) - Math.min(...k.x), x: [...k.x], last: k.c[k.c.length - 1] })) })));
  const zig = 'M20 150L60 50L100 150', wave = 'M340 150L300 60L260 150L220 60L180 150', ring = 'M400 100a40 40 0 1 0 80 0a40 40 0 1 0 -80 0Z';
  const near = (p, q, w) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02 * w;
  try {
    // three corners into five, the second line drawn from its right end
    await open([ink(zig), ink(wave)], [[0, 1]]);
    let [m] = await keys();
    if (!m.open || !m.exact || m.n !== 5 || m.keys.some(k => k.last)) throw new Error('three corners into five: ' + say(m));
    if (!m.keys.every(k => k.a[0] < k.b[0] && Math.abs(k.b[0] - k.a[0] - k.w) < 1e-6 * k.w)) throw new Error('the lines go to each other end for end the wrong way: ' + say(m.keys));
    // by hand, the other way
    const was = m.keys, on = await lp.evaluate(() => { window.__box.seek(1); window.__box.select([0]); document.getElementById('mrPairNext').click(); return document.getElementById('mrPairNext').disabled; });
    [m] = await keys();
    if (on || !near(m.keys[0].a, was[0].a, 1e-3) || !near(m.keys[1].a, was[1].b, 1e-3) || !near(m.keys[1].b, was[1].a, 1e-3) || m.keys.some(k => k.last)) throw new Error('its ends swapped by hand: ' + say(m.keys));
    // everywhere it goes, a line
    const poses = () => lp.evaluate(() => [0, 0.3, 0.7, 1].map(t => window.__box.morphPoses(t)[0])).then(P => { const x0 = Math.min(...P[0].x), s = Math.max(...P[0].x) - x0, y0 = Math.min(...P[0].y); return P.map(p => [...p.x].map((v, i) => [(v - x0) / s, (p.y[i] - y0) / s])); });
    const apart = (U, V) => Math.max(...U.flatMap((P, i) => P.map((p, j) => V[i][j] ? Math.hypot(p[0] - V[i][j][0], p[1] - V[i][j][1]) : Infinity)));
    const P0 = await poses(), out = await lp.evaluate(async () => ({ svg: window.__box.morphSvg({}), link: (await window.__sceneShare()).link }));
    const d = await lp.evaluate(s => [...new DOMParser().parseFromString(s, 'image/svg+xml').querySelectorAll('path')].map(p => p.getAttribute('fill') + ' ' + /z/i.test(p.getAttribute('d'))), out.svg);
    if (d.join() !== 'none false') throw new Error('the svg: ' + d);
    await lp.waitForTimeout(1200); await lp.reload(); await lp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await lp.waitForTimeout(700);
    if (apart(P0, await poses()) > 1e-6) throw new Error('a reload changed it');
    await go(out.link, true);
    [m] = await keys();
    if (!m.open || m.n !== 5 || apart(P0, await poses()) > 0.01) throw new Error('the scene link: ' + (m.open ? 'a line, ' : 'an outline, ') + apart(P0, await poses()) + ' apart');
    await lp.evaluate(() => window.__anim.press('exit')); await lp.waitForTimeout(200);
    const back = await lp.evaluate(() => window.__box.count());
    if (back !== 2) throw new Error('exit left ' + back + ' shapes');
    // a line into an outline that nothing fills
    await open([ink(zig), ink(ring)], [[0, 1]]);
    [m] = await keys();
    if (!m.open || !m.exact || near(m.keys[0].a, m.keys[0].b, m.keys[0].w) || !(Math.hypot(m.keys[1].a[0] - m.keys[1].b[0], m.keys[1].a[1] - m.keys[1].b[1]) < 1e-9)) throw new Error('a line into a ring: ' + say(m));
    // two icons: a ring and its handle, a square and a flap
    await open([ink('M20 80a50 50 0 1 0 100 0a50 50 0 1 0 -100 0Z'), ink('M106 116L160 170'), ink('M300 40h140v120h-140Z'), ink('M304 50L370 110L436 50')], [{ keys: [[0, 1], [2, 3]] }]);
    const two = await keys();
    if (two.length !== 2 || two.some(q => !q.exact || q.keys.some(k => !(k.w > 0.01))) || two.map(q => q.open).sort().join() !== 'false,true') throw new Error('two icons in strokes: ' + say(two));
    // an outline with no fill into a filled one
    await open([ink(ring), solid('M200 60h80v80h-80Z')], [[0, 1]]);
    const fill = await lp.evaluate(() => [0, 0.5, 1].map(t => { window.__box.seek(t); const s = window.__box.tvfScene(); const m = s.morphs[0]; return m.own.cols && m.own.cols.map(c => c.a); })), seen = await lp.evaluate(() => /attributeName="fill-opacity"[^>]* values="0;/.test(window.__box.morphSvg({})));
    if (say(fill[0]) !== '[0,1]' || !seen) throw new Error('no fill into a fill: ' + say(fill) + ', in the svg ' + seen);
  } catch (e) { failures.push('[lines] ' + e.message.split('\n')[0]); }
  if (failures.length === before) console.log('  ok  lines: three corners into five end for end, swapped by hand, into a ring, two icons in strokes with nothing shut; svg, link, reload and exit; a fill that comes in');
  await lp.close();
}

/* STROKES (25 Dec 2026). A file opened keeps its lines as it draws them: their widths, in the drawing's units, so a line is
   twice as thick on the page at twice the zoom; their ends, corners and strength; a width that the file says does not scale
   stays in pixels. The svg, the scene link, a .tvf and the .tvfs all carry them; the slider and a resize keep the unit; a
   scene that does not ask for them (`strokes`) opens with the editor's own line, as every link made before did. Then two
   lines of different widths and colours morphed: half way the width is half way, on the page, in the svg and in the player,
   and a link and a reload keep it. */
T.current = 'strokes';
{
  const zlib = await import('node:zlib');
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[strokes] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 400);
  const ready = async () => { await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await sp.waitForTimeout(700); if (await sp.evaluate(() => { const on = !!document.querySelector('#confirmScrim.open'); if (on) document.getElementById('confirmYes').click(); return on; })) await sp.waitForTimeout(700); }; // (a link asks before it takes the place of the drawing the page kept)
  const go = async href => { await sp.goto('about:blank'); await sp.goto(href, { waitUntil: 'load' }); await ready(); };
  const link = d => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1, name: 'strokes', play: false, loop: 2, exact: true }, d)))).toString('base64url');
  // the lines as the .tvfs has them, each width a share of the first line's length (or in px)
  const lines = () => sp.evaluate(() => { const S = window.__box.tvfScene().items.filter(i => i.exact), w = Math.max(...S[0].exact.x) - Math.min(...S[0].exact.x);
    return S.map(i => [i.stroke, i.widthUnit === 'page' ? +(i.width / w).toFixed(4) : i.width + 'px', i.cap || '', i.join || '', i.miter || '', i.strokeOpacity].join(' ')); });
  // how many pixels thick the page draws the first line, across its middle
  const thick = () => sp.evaluate(async () => { const c = document.getElementById('cv') || document.querySelector('canvas'), S = window.__box.tvfScene().items[0].exact, r = c.getBoundingClientRect(), k = c.width / r.width,
    q = window.__box.toPx((S.x[0] + S.x[S.x.length - 1]) / 2, (S.y[0] + S.y[S.y.length - 1]) / 2); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
    const d = c.getContext('2d').getImageData(Math.round((q.x - (q.x > r.right ? r.left : 0)) * k), 0, 1, c.height).data; let n = 0, best = 0; for (let i = 0; i < c.height; i++) { n = d[4 * i] > 120 && d[4 * i + 1] < 90 ? n + 1 : 0; best = Math.max(best, n); } return best / k; });
  const saved = async f => { const [d] = await Promise.all([sp.waitForEvent('download'), sp.evaluate(f)]); return String(await readFile(await d.path())); };
  const file = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><g fill="none" stroke="#c03030" stroke-width="20"><path d="M20 20H380"/><path d="M20 70H380" stroke-linecap="square" stroke-linejoin="bevel" stroke-opacity=".5"/>'
    + '<path d="M20 120H200L300 180" stroke-linecap="round" stroke-linejoin="round" transform="scale(.5)"/><path d="M20 190H380" stroke-width="3" vector-effect="non-scaling-stroke" stroke-miterlimit="8"/><path d="M20 150H60" stroke-width="0"/></g></svg>';
  const want = '["#c03030 0.0556  miter  1","#c03030 0.0556 square bevel  0.5","#c03030 0.0278 round   1","#c03030 3px  miter 8 1"]';
  try {
    await go(new URL('draw.html', base).href);
    await sp.setInputFiles('#fLoad', { name: 'lines.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(file) }); await sp.waitForTimeout(1000);
    if (say(await lines()) !== want) throw new Error('an opened file\'s lines: ' + say(await lines()));
    const a = await thick(); await sp.evaluate(() => { const L = window.__lab; L.state.view.zoom *= 2; L.drawAll(); }); const b = await thick();
    if (!(a > 8) || Math.abs(b / a - 2) > 0.08) throw new Error('a line at twice the zoom: ' + a + ' to ' + b + ' pixels');
    await sp.evaluate(() => { const L = window.__lab; L.state.view.zoom /= 2; L.drawAll(); });
    // every way out and back
    const svg = await saved(() => window.__lab.exportSvg()), P = [...svg.matchAll(/<path[^>]*>/g)].map(m => (/stroke-width="[^"]*"/.exec(m[0]) || [''])[0] + (/ stroke-linecap="[^"]*"/.exec(m[0]) || [''])[0] + (/ stroke-(linejoin|miterlimit)="[^"]*"/.exec(m[0]) || [''])[0]);
    if (P.length !== 4 || !/^stroke-width="4\d\.\d+"$/.test(P[0]) || !/ stroke-linecap="square" stroke-linejoin="bevel"$/.test(P[1]) || !/ stroke-linecap="round" stroke-linejoin="round"$/.test(P[2]) || P[3] !== 'stroke-width="3" stroke-miterlimit="8"') throw new Error('the svg: ' + say(P));
    const tvf = await sp.evaluate(() => { window.__lab.applyShapeSelection(new Set()); return window.__lab.tvfForCurrent().text; });
    await sp.setInputFiles('#fLoadTvf', { name: 'lines.tvf', mimeType: 'text/plain', buffer: Buffer.from(tvf) }); await sp.waitForTimeout(1000);
    if (say(await lines()) !== want) throw new Error('a .tvf opened again: ' + say(await lines()));
    const share = (await sp.evaluate(() => window.__sceneShare())).link;
    await go(share);
    if (say(await lines()) !== want) throw new Error('the scene link: ' + say(await lines()));
    // the slider and a resize keep the unit; a line resized by itself is as wide as it was, and with another half as wide at half the size
    const set = await sp.evaluate(() => { const el = document.getElementById('spWidth'), w = () => window.__box.tvfScene().items[0].width, a = w(); window.__box.select([0]); document.getElementById('linePop').classList.add('open'); window.syncStylePop(); const max = +el.max, v = +el.value; el.value = String(v * 1.5); el.dispatchEvent(new Event('input')); const b = w(), unit = window.__box.tvfScene().items[0].widthUnit; window.__lab.scaleActive(0.5); const alone = w() / b; window.__box.select([0, 1]); window.__lab.scaleActive(0.5); return { max, grew: b / a, unit, alone, half: w() / b }; });
    if (!(set.max > 5) || Math.abs(set.grew - 1.5) > 0.03 || set.unit !== 'page' || set.alone !== 1 || Math.abs(set.half - 0.5) > 1e-6) throw new Error('the slider and a resize: ' + say(set));
    // a scene that does not ask
    const two = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><g fill="none"><path d="M20 40H380" stroke="#c03030" stroke-width="40"/><path d="M20 160H380" stroke="#c03030" stroke-width="10" stroke-opacity=".5"/><path d="M20 190H380" stroke="#c03030" stroke-width="10"/></g></svg>';
    await go(link({ svg: two, morphs: [] }));
    if (await sp.evaluate(() => window.__box.tvfScene().items.some(i => i.widthUnit || i.width !== 2))) throw new Error('a scene that does not ask for its lines has them');
    // lines that blend
    const blue = two.replace('d="M20 160H380" stroke="#c03030"', 'd="M20 160H380" stroke="#2050c0"');
    const pens = () => sp.evaluate(() => { const m = window.__box.tvfScene().morphs[0], x = m.keys[0].x, w = Math.max(...x) - Math.min(...x); return (m.own.pens || []).map(p => [+(p.w / w).toFixed(4), +p.a.toFixed(3), +(p.b - p.r).toFixed(2)]).concat(m.widthUnit || 'px'); });
    await go(link({ svg: blue, strokes: true, morphs: [[0, 1]] }));
    const ps = say(await pens());
    if (ps !== '[[0.1111,1,-0.5],[0.0278,0.5,0.51],"page"]') throw new Error('the keys\' lines: ' + ps);
    const at = await sp.evaluate(async () => { window.__box.seek(0.5); const d = document.createElement('div'); d.innerHTML = window.__box.morphSvg({}); document.body.append(d);
      const s = d.querySelector('svg'), dur = +/dur="([\d.]+)s"/.exec(d.innerHTML)[1], P = s.querySelector('path > title').parentNode, out = { w: [], a: [], c: [] }; s.pauseAnimations(); // (as the browser plays it, on its way out)
      for (let i = 0; i < 9; i++) { s.setCurrentTime(dur * i / 16); const c = getComputedStyle(P); out.w.push(parseFloat(c.strokeWidth)); out.a.push(+c.strokeOpacity); out.c.push(c.stroke); }
      d.remove(); return out; });
    const hi = Math.max(...at.w), lo = Math.min(...at.w), mid = at.w[4];
    if (Math.abs(lo / hi - 0.25) > 0.01 || Math.abs(mid / hi - 0.625) > 0.01 || at.w.indexOf(hi) * at.w.indexOf(lo) !== 0 || Math.abs(Math.min(...at.a) - 0.5) > 0.001 || new Set(at.c).size < 5) throw new Error('the svg\'s line: ' + say(at));
    // the player, at both keys and between
    await sp.addScriptTag({ url: new URL('player/tvf-player.js', base).href });
    const play = await sp.evaluate(() => { const S = TVFPlayer.load(JSON.parse(JSON.stringify(window.__box.tvfScene()))); return [0, 0.5, 1].map(t => { const c = document.createElement('canvas'); c.width = c.height = 600; const g = c.getContext('2d'); TVFPlayer.draw(g, S, t, 600, 600);
      const d = g.getImageData(300, 0, 1, 600).data; let best = 0, n = 0; for (let i = 0; i < 600; i++) { n = d[4 * i + 3] > 60 && i < 480 ? n + 1 : 0; best = Math.max(best, n); } return best; }); });
    if (Math.abs(play[1] / play[0] - 0.625) > 0.05 || Math.abs(play[2] / play[0] - 0.25) > 0.05) throw new Error('the player\'s line: ' + play);
    const l2 = (await sp.evaluate(() => window.__sceneShare())).link;
    await sp.waitForTimeout(1200); await sp.reload(); await ready();
    if (say(await pens()) !== ps) throw new Error('a reload: ' + say(await pens()));
    await go(l2);
    if (say(await pens()) !== ps) throw new Error('the link of the morph: ' + say(await pens()));
    // set by hand, it is every key's
    const hand = await sp.evaluate(() => { window.__box.select([0]); document.getElementById('linePop').classList.add('open'); window.syncStylePop(); const el = document.getElementById('spWidth'); el.value = '9'; el.dispatchEvent(new Event('input')); const p = window.__box.tvfScene().morphs[0].own.pens; return p.length === 2 && Math.abs(p[0].w - p[1].w) < 1e-9 && p[0].b < p[1].b; });
    if (!hand) throw new Error('a width set by hand is not every key\'s');
    // a crowded file, read the older way: each line as wide as it says, and the slider over all of them says they differ
    const crowd = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><g fill="none" stroke="#c03030" stroke-width="6">'
      + Array.from({ length: 200 }, (_, i) => `<path d="M${20 + (i % 20) * 48} ${20 + Math.floor(i / 20) * 90}h30v${20 + i % 7}"${i % 2 ? ' stroke-width="12"' : ''}/>`).join('') + '</g></svg>';
    await go(new URL('draw.html', base).href); await sp.evaluate(() => { if (window.__box.morph()) window.__anim.press('exit'); });
    const many = await sp.evaluate(crowd => { const L = window.__lab, S = L.state; L.loadSvg(crowd, 'crowd', false, true); L.applyShapeSelection(new Set(S.subpaths.map((_, i) => i)));
      document.getElementById('linePop').classList.add('open'); window.syncStylePop(); const w = S.subpaths.map(s => s.lineStyle && s.lineStyle.w); return [w.length, new Set(w.map(v => (v / w[0]).toFixed(3))).size, +(w[1] / w[0]).toFixed(3), +document.getElementById('spWidth').max > 5]; }, crowd);
    if (say(many) !== '[200,2,2,true]') throw new Error('a crowded file: ' + say(many));
  } catch (e) { failures.push('[strokes] ' + e.message.split('\n')[0]); }
  if (failures.length === before) console.log('  ok  strokes: an opened file\'s widths, ends, corners and strength, on the page, in the svg, a .tvf, the .tvfs and a link; the slider and a resize; lines that blend, on the page, in the svg and the player');
  await sp.close();
}

/* DASHES (25 Dec 2026). A file's own dashes are read, from where the file starts them, and carried everywhere a line's width
   is: the page, the svg, a .tvf, the .tvfs and the player, a link. A <line> with no fill="none" on it is a line beside other
   shapes, and a file with words in it is read exactly, its lines left open. A dashed line and a solid one morphed: the gaps
   open, half open half way; a dashed line drawn on is dashed as it comes; Dashed pressed on a morph is every key's. */
T.current = 'dashes';
{
  const zlib = await import('node:zlib');
  const dp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  dp.on('pageerror', e => failures.push(`[dashes] ${e.message}`));
  await dp.route(/fonts\.g/, r => r.abort());
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 500);
  const ready = async () => { await dp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await dp.waitForTimeout(700); if (await dp.evaluate(() => { const on = !!document.querySelector('#confirmScrim.open'); if (on) document.getElementById('confirmYes').click(); return on; })) await dp.waitForTimeout(700); }; // (a link asks before it takes the place of the drawing the page kept)
  const go = async href => { await dp.goto('about:blank'); await dp.goto(href, { waitUntil: 'load' }); await ready(); };
  const link = d => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1, name: 'dashes', play: false, loop: 2, exact: true, strokes: true }, d)))).toString('base64url');
  // each line's dashes as the .tvfs has them, in the file's units (its first line is 360 long)
  const lines = () => dp.evaluate(() => { const S = window.__box.tvfScene().items.filter(i => i.exact), k = 360 / (Math.max(...S[0].exact.x) - Math.min(...S[0].exact.x)), n = v => +(v * k).toFixed(1);
    return S.map(i => (i.open ? 'open ' : '') + (i.dash || ['solid']).map(v => v > 0 ? n(v) : v).join(' ') + (i.dashOffset ? ' at ' + n(i.dashOffset) : '') + (i.dash && i.cap ? ' ' + i.cap : '')); });
  // where the line from a to b is inked, as the shares of it at which that changes: on the page, or in a canvas of the player's
  const inked = (a, b, player, t, out = 0) => dp.evaluate(async ({ a, b, player, t, wide }) => {
    const S = window.__box.tvfScene(), q = (S.items.find(i => i.exact) || {}).exact || S.morphs[0].keys[0], x0 = Math.min(...q.x), k = (Math.max(...q.x) - x0) / 360, y0 = q.y[0], P = p => [x0 + (p[0] - 20) * k, y0 - (p[1] - 20) * k];
    let c = document.getElementById('cv') || document.querySelector('canvas'), at;
    if (player) {
      c = document.createElement('canvas'); c.width = c.height = 1200; const V = TVFPlayer.load(JSON.parse(JSON.stringify(S))); TVFPlayer.draw(c.getContext('2d'), V, t || 0, 1200, 1200);
      const d = c.getContext('2d').getImageData(0, 0, 1200, 1200).data; let l = 1200, r = 0, u = 1200; for (let i = 0; i < 1200 * 1200; i++) if (d[4 * i + 3] > 60) { l = Math.min(l, i % 1200); r = Math.max(r, i % 1200); u = Math.min(u, Math.floor(i / 1200)); }
      const s = (r + 1 - l) / (360 + 2 * wide); at = p => [l + (p[0] - 20 + wide) * s, u + (p[1] - 20 + 10) * s]; // (the first line is 20 wide, and `out` how far a round end reaches past it)
    } else {
      if (t != null) window.__box.seek(t);
      await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
      const r = c.getBoundingClientRect(), z = c.width / r.width; at = p => { const w = window.__box.toPx(...P(p)); return [w.x * z, w.y * z]; };
    }
    const [A, B] = [at(a), at(b)], g = c.getContext('2d'), out = []; let was = null;
    for (let i = 1; i < 2000; i++) { const u = i / 2000, d = g.getImageData(Math.round(A[0] + u * (B[0] - A[0])), Math.round(A[1] + u * (B[1] - A[1])), 1, 1).data, on = d[3] > 60 && d[0] > 100 && d[1] < 120; if (was !== null && on !== was) out.push(+(u * Math.hypot(b[0] - a[0], b[1] - a[1])).toFixed(1)); was = on; }
    return out; }, { a, b, player, t, wide: out });
  const near = (got, want, tol = 1.6) => got.length === want.length && got.every((v, i) => Math.abs(v - want[i]) < tol);
  const saved = async f => { const [d] = await Promise.all([dp.waitForEvent('download'), dp.evaluate(f)]); return String(await readFile(await d.path())); };
  const file = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><g fill="none" stroke="#c03030" stroke-width="20"><path d="M20 20H380" stroke-dasharray="60 30"/><path d="M20 60H380" stroke-dasharray="70 20 10" stroke-dashoffset="-15" stroke-width="10"/>'
    + '<path d="M20 90H380" pathLength="9" stroke-dasharray="1" stroke-width="10"/><path d="M20 120H380" stroke-dasharray="40 30" stroke-width="10" stroke-linecap="round"/><rect x="20" y="150" width="200" height="60" fill="#fff" stroke-width="10" stroke-dasharray="50 25"/></g>'
    + '<line x1="20" y1="240" x2="380" y2="240" stroke="#c03030" stroke-width="10" stroke-dasharray="360"/><text x="300" y="200">words</text></svg>';
  const want = '["open 60 30 butt","open 70 20 10 70 20 10 at 185 butt","open 40 40 butt","open 40 30 round","50 25 butt","open solid","solid","solid","solid","solid","solid"]'; // (the last five the letters of its word)
  try {
    await go(new URL('draw.html', base).href);
    await dp.setInputFiles('#fLoad', { name: 'lines.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(file) }); await dp.waitForTimeout(1000);
    if (say(await lines()) !== want) throw new Error('an opened file\'s dashes: ' + say(await lines()));
    // the page and the player, along the first line and along the rectangle's top, which starts at its corner
    await dp.addScriptTag({ url: new URL('player/tvf-player.js', base).href });
    const top = [60, 90, 150, 180, 240, 270, 330], box = [35, 60, 110, 135];
    for (const pl of [false, true]) {
      const a = await inked([20, 20], [380, 20], pl, null, 5), b = await inked([35, 150], [215, 150], pl, null, 5);
      if (!near(a, top) || !near(b, box)) throw new Error((pl ? 'the player\'s' : 'the page\'s') + ' dashes: ' + say([a, b]));
    }
    // every way out and back
    const svg = await saved(() => window.__lab.exportSvg()), D = [...svg.matchAll(/<path[^>]*stroke-width[^>]*>/g)].map(m => { const k = +/stroke-width="([^"]*)"/.exec(m[0])[1] / 10, d = / stroke-dasharray="([^"]*)"/.exec(m[0]); return d ? d[1].split(' ').map(v => Math.round(v / k)).join(' ') : ''; });
    if (say(D) !== '["30 15","70 20 10 70 20 10","40 40","40 30","50 25",""]') throw new Error('the svg: ' + say(D));
    const tvf = await dp.evaluate(() => { window.__lab.applyShapeSelection(new Set()); return window.__lab.tvfForCurrent().text; });
    if (!/^#meta dash:7 2 1 7 2 1$/m.test(tvf) || !/^#meta dashoffset:18\.5$/m.test(tvf) || !/^#meta dash:dash$/m.test(tvf)) throw new Error('the .tvf: ' + say(tvf.match(/^#meta dash.*$/mg)));
    await dp.setInputFiles('#fLoadTvf', { name: 'lines.tvf', mimeType: 'text/plain', buffer: Buffer.from(tvf) }); await dp.waitForTimeout(1000);
    if (say(await lines()) !== want) throw new Error('a .tvf opened again: ' + say(await lines()));
    await go((await dp.evaluate(() => window.__sceneShare())).link);
    if (say(await lines()) !== want) throw new Error('the scene link: ' + say(await lines()));
    // the editor's own dotted line, over one that has a file's dashes
    const dots = await dp.evaluate(() => { window.__box.select([1]); window.__strip.open('arrows'); document.querySelector('.add-strip [data-mode="arrows"] [aria-label="Square ends"]').click(); const a = window.__box.tvfScene().items[1].cap; document.querySelector('.add-strip [data-mode="arrows"] [aria-label="Dotted"]').click(); const i = window.__box.tvfScene().items[1]; return [a, i.cap, +(i.dash[1] / i.width).toFixed(3), i.dashOffset == null]; });
    if (say(dots) !== '["square","round",2,true]') throw new Error('Square ends, then Dotted, pressed: ' + say(dots));
    // a solid line into a dashed one: the gaps open
    const two = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><g fill="none" stroke="#c03030" stroke-width="20"><path d="M20 20H380"/><path d="M20 160H380" stroke-dasharray="72 36"/></g></svg>';
    await go(link({ svg: two, morphs: [[0, 1]] }));
    const pens = () => dp.evaluate(() => { const m = window.__box.tvfScene().morphs[0], x = m.keys[0].x, k = 360 / (Math.max(...x) - Math.min(...x)); return (m.own.pens || []).map(p => (p.d || []).map(v => +(v * k).toFixed(1)).join(' ')); });
    if (say(await pens()) !== '["108 0","72 36"]') throw new Error('the keys\' dashes: ' + say(await pens()));
    await dp.addScriptTag({ url: new URL('player/tvf-player.js', base).href });
    const half = [90, 108, 198, 216, 306, 324], gaps = [72, 108, 180, 216, 288, 324], m = [await inked([20, 20], [380, 20], true, 0), await inked([20, 20], [380, 20], true, 0.5), await inked([20, 20], [380, 20], true, 1)];
    if (m[0].length || !near(m[1], half) || !near(m[2], gaps)) throw new Error('the player from solid to dashed: ' + say(m));
    const ani = await dp.evaluate(() => { const d = document.createElement('div'); d.innerHTML = window.__box.morphSvg({}); document.body.append(d); // as the browser plays it, on its way out
      const s = d.querySelector('svg'), dur = +/dur="([\d.]+)s"/.exec(d.innerHTML)[1], P = s.querySelector('path > title').parentNode; s.pauseAnimations();
      const out = Array.from({ length: 9 }, (_, i) => { s.setCurrentTime(dur * i / 16); const q = getComputedStyle(P).strokeDasharray.split(/[ ,]+/).map(parseFloat); return +(q[1] / (q[0] + q[1])).toFixed(3); }); d.remove(); return out; });
    if (ani.some((v, i) => !(Math.abs(v - i / 24) < 0.004))) throw new Error('the svg from solid to dashed: ' + say(ani));
    const l2 = (await dp.evaluate(() => window.__sceneShare())).link;
    await dp.waitForTimeout(1200); await dp.reload(); await ready();
    if (say(await pens()) !== '["108 0","72 36"]') throw new Error('a reload: ' + say(await pens()));
    await go(l2);
    if (say(await pens()) !== '["108 0","72 36"]') throw new Error('the link of the morph: ' + say(await pens()));
    const hand = await dp.evaluate(() => { window.__box.select([0]); window.__strip.open('arrows'); document.querySelector('.add-strip [data-mode="arrows"] [aria-label="Dashed"]').click(); const i = window.__box.tvfScene().morphs[0]; return [!i.own.pens, i.dash.map(v => +(v / i.width).toFixed(3))]; });
    if (say(hand) !== '[true,[4,3]]') throw new Error('Dashed pressed on the morph: ' + say(hand));
    // drawn on, dashed
    await go(link({ svg: two.replace('<path d="M20 20H380"/>', ''), morphs: [{ keys: [0], clip: { start: 0, len: 1, show: 'draw' } }] }));
    await dp.addScriptTag({ url: new URL('player/tvf-player.js', base).href });
    const on = [await inked([20, 20], [380, 20], false, 0.5), await dp.evaluate(() => { const s = window.__box.morphSvg({}); return [/<mask id="drawn1"/.test(s), /mask="url\(#drawn1\)"/.test(s), (s.match(/<path[^>]*>/g) || []).some(p => (p.match(/stroke-dasharray/g) || []).length > 1)]; })];
    if (on[0].length < 3 || on[0].at(-1) > 185 || !near(on[0].slice(0, 3), gaps.slice(0, 3)) || say(on[1]) !== '[true,true,false]') throw new Error('a dashed line drawn on: ' + say(on));
  } catch (e) { failures.push('[dashes] ' + e.message.split('\n')[0]); }
  if (failures.length === before) console.log('  ok  dashes: an opened file\'s, on the page and in the player, in the svg, a .tvf and a link; a line with words beside it; the strip\'s ends and dots; solid into dashed, and drawn on');
  await dp.close();
}

/* ARROWHEADS (26 Dec 2026). A line's ends, its arrowheads or a measure line's ticks and length, are in the .tvfs, a scene link and
   the animated svg, and drawn by the player: on a still line, and on a live one with its end as it moves, once it is whole when it
   is drawn on. A line stops half a head short of its point, so a wide one is not seen beside it. A measure line says the same length
   when its link is opened, at whatever size it was drawn. A line may say what its heads are (`head`: how long, how far across and how
   deep a notch, in its widths), and has them so everywhere; and what colour (`headColor`), which blends into another line's; and they may be hollow, with a middle of their own. */
T.current = 'arrows';
{
  const zlib = await import('node:zlib');
  const ap = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  ap.on('pageerror', e => failures.push(`[arrows] ${e.message}`));
  await ap.route(/fonts\.g/, r => r.abort());
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 500);
  const ready = async () => { await ap.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await ap.waitForTimeout(700); if (await ap.evaluate(() => { const on = !!document.querySelector('#confirmScrim.open'); if (on) document.getElementById('confirmYes').click(); return on; })) await ap.waitForTimeout(900); };
  const go = async href => { await ap.goto('about:blank'); await ap.goto(href, { waitUntil: 'load' }); await ready(); await ap.addScriptTag({ url: new URL('player/tvf-player.js', base).href }); };
  const link = d => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1, name: 'arrows', play: false, loop: 2, exact: true, strokes: true }, d)))).toString('base64url');
  const ends = () => ap.evaluate(() => { const S = window.__box.tvfScene(); return [S.items.filter(i => i.morph == null).map(i => i.arrows || ''), S.morphs.map(m => m.arrows || '')]; });
  const long = () => ap.evaluate(() => { const q = window.__box.tvfScene().items.find(i => i.arrows === 'measure').exact; return Math.hypot(q.x[1] - q.x[0], q.y[1] - q.y[0]); });
  // whether the player's picture has ink at t, at the start and the end of each line, that one of the same scene whose lines have no ends has not
  const marks = t => ap.evaluate(t => {
    const S = JSON.parse(JSON.stringify(window.__box.tvfScene())), R = S.items[0].exact, box = [Math.min(...R.x), Math.min(...R.y), Math.max(...R.x), Math.max(...R.y)], k = 800 / (box[2] - box[0]); S.camera = [{ t: 0, box }]; // (framed on the ground)
    const bare = JSON.parse(JSON.stringify(S)), pic = d => { const c = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d', { willReadFrequently: true }); TVFPlayer.draw(g, TVFPlayer.load(d), t, 800, 600); return g.getImageData(0, 0, 800, 600).data; };
    for (const q of [...bare.items, ...bare.morphs]) delete q.arrows;
    const a = pic(S), b = pic(bare), lines = [...S.items.filter(i => i.exact && i.open).map(i => i.exact), ...TVFPlayer.poses(TVFPlayer.load(S), t)];
    return lines.map(q => [0, q.x.length - 1].map(i => { const x = Math.round((q.x[i] - box[0]) * k), y = Math.round((box[3] - q.y[i]) * k); let n = 0;
      for (let v = Math.max(0, y - 70); v < Math.min(600, y + 70); v++) for (let u = Math.max(0, x - 70); u < Math.min(800, x + 70); u++) if (b[4 * (800 * v + u) + 1] - a[4 * (800 * v + u) + 1] > 60) n++; return n > 60; }).map(Number).join('')).join(' '); }, t);
  // how many of the still lines' heads have their line beside the point, a third of its width back and out, and how many are all there, middle and wings: in the player, and on the page
  // (sized: heads 5 long, 8 across and notched by 2, and the notch open too; or 'open', two strokes as thick as the line, and nothing between them)
  const beside = sized => ap.evaluate(async sized => {
    const S = JSON.parse(JSON.stringify(window.__box.tvfScene())), R = S.items[0].exact, box = [Math.min(...R.x), Math.min(...R.y), Math.max(...R.x), Math.max(...R.y)], k = 800 / (box[2] - box[0]); S.camera = [{ t: 0, box }];
    const c = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d', { willReadFrequently: true }); TVFPlayer.draw(g, TVFPlayer.load(S), 0.9, 800, 600);
    const im = new Image(); im.src = window.__box.canvasUrl(); await im.decode(); const e = document.createElement('canvas'); e.width = im.width; e.height = im.height; const f = e.getContext('2d', { willReadFrequently: true }); f.drawImage(im, 0, 0);
    const r = document.querySelector('#cv').getBoundingClientRect(), q = im.width / r.width, looks = [(x, y) => g.getImageData(Math.round((x - box[0]) * k), Math.round((box[3] - y) * k), 1, 1).data, (x, y) => { const p = window.__box.toPx(x, y); return f.getImageData(Math.round((p.x - r.left) * q), Math.round((p.y - r.top) * q), 1, 1).data; }];
    return looks.map(look => { const n = [0, 0], red = (x, y) => { const d = look(x, y); return d[0] > 120 && d[1] < 120 ? 1 : 0; };
      for (const i of S.items.filter(i => i.arrows && i.arrows !== 'measure')) { const E = i.exact, m = E.x.length - 1, C = E.ctrl || [], w = i.width;
        for (const [a, b, t] of [[E.x[0], E.y[0], C[0] ? C[0].slice(0, 2) : [E.x[1], E.y[1]]], [E.x[m], E.y[m], C[m - 1] ? C[m - 1].slice(2) : [E.x[m - 1], E.y[m - 1]]]].slice(i.arrows === 'end' ? 1 : 0)) {
          const l = Math.hypot(t[0] - a, t[1] - b), u = (t[0] - a) / l * w, v = (t[1] - b) / l * w; const on = (p, q) => red(a + p * u - q * v, b + p * v + q * u), [back, out] = sized === 'open' ? [-0.4, 0.45] : [sized ? 0.2 : 0.35, 0.35]; n[0] += on(back, out) + on(back, -out);
          n[1] += on(1.2, 0) * (sized === 'open' ? on(3, 2.4) * on(3, -2.4) * (1 - on(4, 1.5)) * (1 - on(4, -1.5)) : sized ? on(4.1, 2.9) * on(4.1, -2.9) * (1 - on(4.5, 1.4)) * (1 - on(4.5, -1.4)) : on(3.1, 1.1) * on(3.1, -1.1)); } }
      return n.join(' of '); }).join(', '); }, sized);
  const P = (d, more, w = 10) => `<path d="${d}" stroke="#c03030" stroke-width="${w}" ${more}/>`, fig = s => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#fff"/><g fill="none">${s}</g></svg>`;
  const file = fig(P('M20 30H380', 'data-arrows="end"') + P('M20 90C120 40 220 140 380 90', 'data-arrows="both" stroke-dasharray="20 10"') + P('M20 280H180', 'data-arrows="measure"', 4)
    + P('M40 200H160', 'data-arrows="end"') + P('M300 240L340 130', 'data-arrows="end"', 16) + P('M200 120L240 260', 'data-arrows="start"')), want = '[["","end","both","measure"],["end","start"]]';
  try {
    await go(link({ svg: file, morphs: [[4, 5], { keys: [6], clip: { start: 0.2, len: 0.5, show: 'draw' } }] }));
    if (say(await ends()) !== want) throw new Error('the .tvfs: ' + say(await ends()));
    const whole = await marks(0.9), part = await marks(0.5);
    if (whole !== '01 11 11 01 10' || part !== '01 11 11 01 00') throw new Error('the player: ' + say([whole, part])); // (the last is not whole yet)
    if (await beside() !== '0 of 3, 0 of 3') throw new Error('a line beside its head\'s point, in the player and on the page: ' + await beside());
    // stretched more one way than the other, its heads are not
    await ap.evaluate(() => { const z = window.__lab.state.subpaths[2]._lazy; z.m = [0.5, 0, 0, 1.4, 0, 0]; z._x = z._y = z._box = z._h = null; z.ver++; });
    if (await beside() !== '0 of 3, 0 of 3') throw new Error('the heads of a stretched line, in the player and on the page: ' + await beside());
    await ap.evaluate(() => { const z = window.__lab.state.subpaths[2]._lazy; z.m = null; z._x = z._y = z._box = z._h = null; z.ver++; });
    // the animated svg: each line ending half a head from the head's point (a head is 3.01 of its lengths round), and the head seen once the line is whole
    const ani = await ap.evaluate(() => { window.__box.seek(0); const d = document.createElement('div'); d.innerHTML = window.__box.morphSvg({ loop: 'cycle' }); document.body.append(d);
      const s = d.querySelector('svg'), dur = +/dur="([\d.]+)s"/.exec(d.innerHTML)[1], L = [...s.querySelectorAll('path')].filter(p => p.querySelector('title') && !p.closest('#scene')); s.pauseAnimations();
      const at = (p, end) => { const q = p.getPointAtLength(end ? p.getTotalLength() : 0).matrixTransform(p.getCTM()); return [q.x, q.y]; }, out = { off: 0, seen: [], stills: s.querySelectorAll('#scene path').length, says: (s.querySelector('#scene text') || {}).textContent };
      for (const u of [0.01, 0.3, 0.6, 0.97]) { s.setCurrentTime(u * dur); for (const [i, p] of L.entries()) { const h = p.nextElementSibling, a = at(p, i === 0), b = at(h, false); out.off = Math.max(out.off, Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - h.getTotalLength() / 6.02)); if (i) out.seen.push(+getComputedStyle(h).opacity); } }
      d.remove(); return out; });
    if (!(ani.off < 1.5) || ani.seen.join() !== '0,0,0,1' || ani.stills !== 4 + 3 + 1) throw new Error('the animated svg: ' + say(ani));
    await go((await ap.evaluate(() => window.__sceneShare())).link);
    if (say(await ends()) !== want) throw new Error('the scene link: ' + say(await ends()));
    // its length, at the size it was drawn and at another
    const was = await long();
    await go(link({ svg: file, unit: 0.25, morphs: [] })); const small = await long();
    if (Math.abs(small - 40) > 0.01 || Math.abs(was - 40) < 1) throw new Error('a scene told its unit: ' + say([was, small]));
    await go((await ap.evaluate(() => window.__sceneShare())).link);
    if (Math.abs(await long() - 40) > 0.01) throw new Error('a measure line\'s length in a link: ' + await long());
    // heads of the line's own size, and open ones, two strokes
    const heads = () => ap.evaluate(() => { const S = window.__box.tvfScene(); return [...S.items.filter(i => i.morph == null), ...S.morphs].map(i => (i.head || []).join(' ')).join(); });
    for (const size of ['5 8 2', '5 8 0 1']) { const H = `data-head="${size}" data-arrows=`, wants = `,${size},${size},${size}`, open = size !== '5 8 2', look = () => beside(open ? 'open' : true), called = open ? 'open heads' : 'heads of their own size';
    await go(link({ svg: fig(P('M20 60H380', H + '"end"') + P('M20 170L380 150', H + '"both"') + P('M40 250H160', H + '"end"') + P('M250 280L340 200', H + '"end"', 8)), morphs: [[3, 4]] }));
    for (const where of ['a scene', 'its link']) {
      if (await heads() !== wants || await look() !== '0 of 3, 0 of 3') throw new Error(called + ', in ' + where + ': ' + say([await heads(), await look()]));
      const one = await ap.evaluate(open => { window.__box.seek(0); const d = document.createElement('div'); d.innerHTML = window.__box.morphSvg({ loop: 'cycle' }); document.body.append(d); const s = d.querySelector('svg'); s.pauseAnimations(); s.setCurrentTime(0);
        const h = [...s.querySelectorAll('path')].filter(p => p.querySelector('title') && !p.closest('#scene'))[0].nextElementSibling, b = h.getBBox(), at = (x, y) => +h[open ? 'isPointInStroke' : 'isPointInFill'](new DOMPoint(b.x + x * b.width, b.y + y * b.height)); const r = [+(Math.abs(b.width / b.height - 5 / 8) < 0.02), at(0.3, 0.5), at(0.5, 0.5), open ? at(0.5, 0.25) : at(0.2, 0.15)].join(' ') + (open ? ' ' + [h.getAttribute('fill'), h.getAttribute('stroke-width') / h.previousElementSibling.getAttribute('stroke-width')] : ''); d.remove(); return r; }, open);
      if (one !== (open ? '1 0 0 1 none,1' : '1 0 1 1')) throw new Error(called + ', in the animated svg of ' + where + ': ' + one);
      if (where === 'a scene') await go((await ap.evaluate(() => window.__sceneShare())).link);
    } }
    // heads in their own colour, as strong as their line, and blending into another line's: the colour in the middle of each, at the start, half-way and at the end,
    // in the player, on the page and in the animated svg
    // (…that far back from its point and to one side of the line, in widths; hollow: a head is two paths, its middle and then its outline, or the second alone)
    const tints = (back = 2.5, side = 1.2, hollow = false) => ap.evaluate(async ([back, side, hollow]) => {
      const S = JSON.parse(JSON.stringify(window.__box.tvfScene())), R = S.items[0].exact, box = [Math.min(...R.x), Math.min(...R.y), Math.max(...R.x), Math.max(...R.y)], k = 800 / (box[2] - box[0]); S.camera = [{ t: 0, box }];
      const c = document.createElement('canvas'), e = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d', { willReadFrequently: true }), r = document.querySelector('#cv').getBoundingClientRect(), T = TVFPlayer.load(S), out = [];
      const d = document.createElement('div'); d.style.cssText = 'position:fixed;width:400px;pointer-events:none'; d.innerHTML = window.__box.morphSvg({ loop: 'cycle' }); document.body.append(d); const s = d.querySelector('svg'), dur = +/dur="([\d.]+)s"/.exec(d.innerHTML)[1], P = [...s.querySelectorAll('path')], st = P.filter(p => p.closest('#scene') && p.getAttribute('stroke') === 'none'), live = P.find(p => p.querySelector('title') && !p.closest('#scene')).nextElementSibling,
        hs = hollow ? [st.slice(-3, -1), st.slice(-1), [live, live.nextElementSibling]] : [...st.slice(-2), live].map(h => [h]); s.pauseAnimations();
      for (const t of [0, 0.5, 0.97]) {
        TVFPlayer.draw(g, T, t, 800, 600); window.__box.seek(t); s.setCurrentTime(t * dur); const im = new Image(); im.src = window.__box.canvasUrl(); await im.decode(); e.width = im.width; e.height = im.height; const f = e.getContext('2d', { willReadFrequently: true }); f.drawImage(im, 0, 0);
        const L = [...S.items.filter(i => i.arrows).map(i => i.exact), ...TVFPlayer.poses(T, t)].map(q => { const m = q.x.length - 1, l = q.x[m] - q.x[0]; return [q.x[m] - back / 40 * (box[2] - box[0]) * Math.sign(l), q.y[m] + side / 40 * (box[2] - box[0])]; });
        out.push(L.map(([x, y], i) => { const p = window.__box.toPx(x, y), q = im.width / r.width, b = hs[i].at(-1).getBBox(), h = hs[i].findLast(h => h.isPointInFill(new DOMPoint(b.x + b.width * (1 - back / 5), b.y + b.height * (0.5 + side / 8)))), F = getComputedStyle(h || s), v = F.fill.match(/\d+/g).map(Number), a = +F.fillOpacity;
          return [g.getImageData(Math.round((x - box[0]) * k), Math.round((box[3] - y) * k), 1, 1).data, f.getImageData(Math.round((p.x - r.left) * q), Math.round((p.y - r.top) * q), 1, 1).data, v.map(u => Math.round(u * a + 255 * (1 - a)))].map(d => [...d].slice(0, 3)); }));
      } d.remove(); window.__box.seek(0); return out; }, [back, side, hollow]);
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 7), H = 'data-head="5 8 0" data-arrows="end"';
    await go(link({ svg: fig(P('M20 60H380', H + ' data-head-color="#e0a020" stroke-opacity=".5"') + P('M20 120H380', H) + P('M20 200H180', H + ' data-head-color="#101010"') + `<path d="M220 200H380" stroke="#2040c0" stroke-width="10" ${H}/>`), morphs: [[3, 4]] }));
    for (const where of ['a scene', 'its link']) {
      const got = await tints();
      for (const [n, want] of [[240, 208, 144], [192, 48, 48], [16, 16, 16]].entries()) for (const [i, at] of got.entries()) {
        const w = n < 2 || !i ? want : i === 2 ? [32, 64, 192] : at[n][0];
        if (!at[n].every(c => near(c, w)) || n === 2 && i === 1 && (near(w, want) || near(w, [32, 64, 192]))) throw new Error('heads in their own colour, in ' + where + ': ' + say([n, i, at[n]]));
      }
      if (where === 'a scene') await go((await ap.evaluate(() => window.__sceneShare())).link);
    }
    // hollow ones (27 Dec 2026): the middle in its own colour and as strong as the line, or none, with no line in it, inside an outline; and diamonds, whose outline goes on behind their wings
    for (const [shape, ...sides] of [['5 8 0', [4.7, 2]], ['2.5 8 -2.5', [1.5, 1.84], [3.5, 1.84]]]) {
      const O = m => `data-head="${shape} .6 ${m}" data-arrows="end"`;
      await go(link({ svg: fig(P('M20 60H380', O('#ffe080') + ' data-head-color="#101010" stroke-opacity=".5"') + P('M20 120H380', O('none')) + P('M20 200H180', O('#ffe080') + ' data-head-color="#101010"') + `<path d="M220 200H380" stroke="#2040c0" stroke-width="10" ${O('#ffe080')}/>`), morphs: [[3, 4]] }));
      for (const where of ['a scene', 'its link']) {
        const inside = await tints(3, 0, true), edges = [], W = [255, 255, 255], Y = [255, 224, 128];
        for (const [back, side] of sides)
          edges.push(await tints(back, side, true));
        for (const [i, at] of inside.entries())
          if (![[255, 240, 192], W, Y].every((w, n) => at[n].slice(0, n === 1 ? 2 : 3).every(c => near(c, w)))) throw new Error('the middle of a hollow head, ' + shape + ', in ' + where + ': ' + say([i, at]));
        for (const edge of edges) for (const [i, at] of edge.entries())
          if (![[136, 136, 136], [192, 48, 48], i ? i === 2 ? [32, 64, 192] : at[2][0] : [16, 16, 16]].every((w, n) => at[n].every(c => near(c, w)))) throw new Error('the outline of a hollow head, ' + shape + ', in ' + where + ': ' + say([i, at]));
        if (where === 'a scene') await go((await ap.evaluate(() => window.__sceneShare())).link);
      }
    }
    // two that are not alike (the same day, Tom: "Work on two heads next"), a diamond at the start and an open one at the end: 3.5 widths from each point, where the one is
    // inked nearer the line and the other further from it, on a line that is still and on one that moves
    const two = 'data-arrows="both" data-start-head="2.5 8 -2.5" data-head="5 8 0 1"';
    await go(link({ svg: fig(P('M20 60H380', two) + P('M20 200H180', two) + P('M220 200H380', two)), morphs: [[2, 3]] }));
    for (const where of ['a scene', 'its link']) {
      const got = await ap.evaluate(async () => {
        const S = JSON.parse(JSON.stringify(window.__box.tvfScene())), R = S.items[0].exact, box = [Math.min(...R.x), Math.min(...R.y), Math.max(...R.x), Math.max(...R.y)], w = (box[2] - box[0]) / 40; S.camera = [{ t: 0, box }];
        const c = document.createElement('canvas'), e = document.createElement('canvas'), T = TVFPlayer.load(S), out = [], g = c.getContext('2d', { willReadFrequently: true }), r = document.querySelector('#cv').getBoundingClientRect(); c.width = 800; c.height = 600;
        const d = document.createElement('div'); d.style.cssText = 'position:fixed;width:400px;pointer-events:none'; d.innerHTML = window.__box.morphSvg({ loop: 'cycle' }); document.body.append(d); const s = d.querySelector('svg'), dur = +/dur="([\d.]+)s"/.exec(d.innerHTML)[1], Z = s.querySelector('#scene path'), F = Z.getBBox(); s.pauseAnimations();
        const inked = (g, x, y) => +([...g.getImageData(Math.round(x), Math.round(y), 1, 1).data].slice(0, 3).some(v => v < 225));
        for (const t of [0, 0.5, 0.97]) {
          TVFPlayer.draw(g, T, t, 800, 600); window.__box.seek(t); s.setCurrentTime(t * dur); const im = new Image(); im.src = window.__box.canvasUrl(); await im.decode(); e.width = im.width; e.height = im.height; const f = e.getContext('2d', { willReadFrequently: true }); f.drawImage(im, 0, 0);
          for (const q of [S.items.find(i => i.arrows).exact, TVFPlayer.poses(T, t)[0]]) out.push([[q.x[0] + 3.5 * w, 1.84], [q.x[0] + 3.5 * w, 2.8], [q.x[q.x.length - 1] - 3.5 * w, 1.84], [q.x[q.x.length - 1] - 3.5 * w, 2.8]].map(([x, up]) => {
            const y = q.y[0] + up * w, p = window.__box.toPx(x, y), k = im.width / r.width, at = new DOMPoint(F.x + (x - box[0]) / w / 40 * F.width, F.y + (box[3] - y) / w / 40 * F.width);
            return [inked(g, (x - box[0]) * 20 / w, (box[3] - y) * 20 / w), inked(f, (p.x - r.left) * k, (p.y - r.top) * k), +[...s.querySelectorAll('path')].slice(1).some(h => { const C = getComputedStyle(h), own = at.matrixTransform(h.getCTM().inverse().multiply(Z.getCTM())); return C.fill !== 'none' && h.isPointInFill(own) || C.stroke !== 'none' && h.isPointInStroke(own); })].join(''); }).join(' '));
        } d.remove(); window.__box.seek(0); return out; });
      const said = await ap.evaluate(() => { const S = window.__box.tvfScene(); return [...S.items.filter(i => i.arrows), ...S.morphs].map(i => [i.arrows, i.head.join(' '), i.startHead.join(' ')].join()).join('|'); });
      if (got.some(q => q !== '111 000 000 111') || said !== Array(2).fill('both,5 8 0 1,2.5 8 -2.5').join('|')) throw new Error('two heads, in ' + where + ': ' + say([got, said]));
      if (where === 'a scene') await go((await ap.evaluate(() => window.__sceneShare())).link);
    }
  } catch (e) { failures.push('[arrows] ' + e.message.split('\n')[0]); }
  if (failures.length === before) console.log('  ok  arrows: a line\'s heads, and a measure line\'s ticks and length, in the .tvfs, the player, the animated svg and a link, on a line that moves and on one drawn on');
  await ap.close();
}

/* LEAVES WHERE THEY ARE (26 Dec 2026). A drawing with one morph that goes by leaves keeps everything else in a scene link: open lines
   open, dashes, heads, a gradient, a hole, another morph's corners; and a path a morph rides is the shape it was, and ridden the same. */
T.current = 'leaves in a link';
{
  const zlib = await import('node:zlib');
  const lp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  lp.on('pageerror', e => failures.push(`[leaves in a link] ${e.message}`));
  await lp.route(/fonts\.g/, r => r.abort());
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 700);
  const go = async href => { await lp.goto('about:blank'); await lp.goto(href, { waitUntil: 'load' }); await lp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await lp.waitForTimeout(700); if (await lp.evaluate(() => { const on = !!document.querySelector('#confirmScrim.open'); if (on) document.getElementById('confirmYes').click(); return on; })) await lp.waitForTimeout(900); };
  const link = d => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1, name: 'leaves', play: false, loop: 2, exact: true, strokes: true }, d)))).toString('base64url');
  // each shape as it is held, but for the colours a morph is passing through; and the morphs
  const held = () => lp.evaluate(() => { window.__box.seek(0); return [window.__box.morphDiag().map(r => (r.exact ? 'corners' : 'leaves') + r.K), window.__lab.state.subpaths.map(sp => { const z = sp._lazy, L = sp.lineStyle || {}, F = sp.fill; return [z ? z.x.length : 'leaves', z && z.open ? 'open' : '', z && z.holes ? 'holed' : '', L.dash ? 'dashed' : '', L.arrows ? 'heads' + L.arrows : '', F && F.grad ? 'gradient' : F && F.color || ''].filter(Boolean).join(' '); })]; });
  const file = s => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g"><stop offset="0" stop-color="#ff9020"/><stop offset="1" stop-color="#2040c0"/></linearGradient></defs>${s}</svg>`;
  const want = '[["leaves2","corners2"],["leaves #3a7bd5","4 holed #208080","4 #40a040","2 open heads2","4 open dashed heads1","4 gradient"]]';
  try {
    await go(link({ morphs: [], svg: file(`<path d="M40 20C80 0 120 40 100 80S20 120 10 80S10 40 40 20Z" fill="#3a7bd5"/><path d="M60 10L95 110L10 50H110L25 110Z" fill="#d53a7b"/><path d="M260 20H380V110H260Z M290 40V90H350V40Z" fill="#208080" fill-rule="evenodd"/>
      <rect x="150" y="20" width="60" height="60" fill="#40a040"/><path d="M150 100H210V130H150Z" fill="#a0a040"/><path d="M20 160C80 110 140 210 200 160" fill="none" stroke="#c03030" stroke-width="6" data-arrows="both"/><path d="M230 140H300V190H380" fill="none" stroke="#6030c0" stroke-width="5" stroke-dasharray="14 8" data-arrows="end"/><rect x="20" y="210" width="120" height="70" fill="url(#g)"/>`) }));
    await lp.evaluate(() => { const L = window.__lab, S = L.state, all = S.subpaths.slice(), live = q => { L.applyShapeSelection(new Set(q.map(sp => S.subpaths.indexOf(sp)))); L.morphLiveStart({ inPlace: true }); };
      S.morphCorners = false; live(all.slice(0, 2)); S.morphCorners = true; live(all.slice(3, 5)); });
    if (say(await held()) !== want) throw new Error('the drawing: ' + say(await held()));
    for (const off of [false, true]) { // (the panel's switch says how the next one is made, not how these were)
      const l = await lp.evaluate(async off => { window.__lab.state.morphCorners = !off; return (await window.__sceneShare()).link; }, off); await go(l);
      if (say(await held()) !== want) throw new Error('its link' + (off ? ', the switch left at leaves' : '') + ': ' + say(await held()));
    }
    // a path ridden: where the shape is, from a still one's corner and in its size, and the path when it is taken off
    const ride = () => lp.evaluate(() => { const S = window.__lab.state, at = u => { window.__box.seek(u); const q = S.subpaths[0]._lazy, r = S.subpaths[1]._lazy, k = r.x[1] - r.x[0]; return [(q.x[0] - r.x[0]) / k, (q.y[0] - r.y[0]) / k]; }; return [0.1, 0.35, 0.6, 0.9].flatMap(at); });
    for (const [d, more, was] of [['M60 60H300V240Z', 'fill="#c0c040"', '3 #c0c040'], ['M20 280C120 180 260 300 380 220', 'fill="none" stroke="#c03030" stroke-width="5" data-arrows="end"', '2 open heads1']]) {
      await go(link({ svg: file(`<rect x="100" y="30" width="50" height="50" fill="#4040c0"/><rect width="20" height="20" fill="#404040"/><path d="${d}" ${more}/>`), morphs: [{ keys: [0], path: 2 }] }));
      const a = await ride(); await go((await lp.evaluate(() => window.__sceneShare())).link); const b = await ride();
      if (!(Math.max(...a.map((v, i) => Math.abs(v - b[i]))) < 0.01)) throw new Error('a path ridden: ' + say([d, a, b]));
      await lp.evaluate(() => window.__anim.press('exit')); await lp.waitForTimeout(200); const now = (await held())[1].pop(); if (now !== was) throw new Error('a path taken off: ' + say([now, was]));
    }
  } catch (e) { failures.push('[leaves in a link] ' + e.message.split('\n')[0]); }
  if (failures.length === before) console.log('  ok  leaves in a link: one morph by its leaves, and the rest as it was: open lines, dashes, heads, a gradient, a hole and another morph\'s corners; a path ridden the same, and its own shape');
  await lp.close();
}

/* GRADIENTS THAT MORPH (25 Dec 2026). A linear one goes to a round one, one colour to one with a hard step, and one turns
   with its shape. The player draws what the page has, at the keys and between; the animated svg has each kind, seen by
   turns where it changes over; the scene link and a reload keep every key's; a colour chosen by hand is every key's; and
   two files of an explainer that call their gradients the same keep their own. */
T.current = 'gradients that morph';
{
  const zlib = await import('node:zlib');
  const gp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  gp.on('pageerror', e => failures.push(`[gradients that morph] ${e.message}`));
  await gp.route(/fonts\.g/, r => r.abort());
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 400);
  const ready = async () => { await gp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await gp.waitForFunction(() => window.__box && window.__box.morph(), null, { timeout: 15000 }); await gp.waitForTimeout(500); };
  const go = async href => { await gp.goto('about:blank'); await gp.goto(href, { waitUntil: 'load' }); await ready(); };
  const stops = '<stop stop-color="#f00"/><stop offset="1" stop-color="#ff0"/>', defs = `<defs><linearGradient id="a">${stops}</linearGradient><radialGradient id="r" fx=".3" fy=".3"><stop stop-color="#fff"/><stop offset="1" stop-color="#060"/></radialGradient>`
    + '<linearGradient id="h" y2="1"><stop stop-color="#00f"/><stop offset=".5" stop-color="#0ff"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#80f" stop-opacity=".3"/></linearGradient></defs>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">${defs}<path d="M20 20H160V100H20z" fill="url(#a)"/><ellipse cx="300" cy="70" rx="60" ry="50" fill="url(#r)"/>`
    + '<path d="M20 160H100V240H20z" fill="#0088ff"/><path d="M150 160H230V240H150z" fill="url(#h)"/><path d="M300 170H380V230H300z" fill="url(#h)"/></svg>';
  const kinds = () => gp.evaluate(() => window.__box.tvfScene().morphs.map(m => (m.own.grads || []).map(g => g ? g.split(' ')[0] + ' ' + g.split('|')[1].split(',').length : '-').join('>')).join(' '));
  try {
    await go(new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify({ v: 1, name: 'gradients', play: false, loop: 2, ease: 'linear', exact: true, svg, morphs: [[0, 1], [2, 3], { keys: [4], spin: 1 }] }))).toString('base64url'));
    const K = await kinds();
    if (K !== 'linear 2>radial 2 ->linear 4 linear 4') throw new Error('the keys\' gradients: ' + K);
    // the page's own picture and the player's
    await gp.addScriptTag({ url: new URL('player/tvf-player.js', base).href });
    const apart = await gp.evaluate(async () => {
      const cou = URL.createObjectURL; let blob = null; URL.createObjectURL = b => { blob = b; return cou.call(URL, b); }; const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = () => {};
      const fit = c => { const n = c.width, d = c.getContext('2d').getImageData(0, 0, n, n).data; let a = n, b = 0, e = n, f = 0; for (let i = 0; i < n * n; i++) if (d[4 * i + 3] > 40) { const x = i % n, y = i / n | 0; a = Math.min(a, x); b = Math.max(b, x + 1); e = Math.min(e, y); f = Math.max(f, y + 1); }
        const q = document.createElement('canvas'); q.width = q.height = 300; const g = q.getContext('2d'), k = 300 / Math.max(b - a, f - e); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 300); g.drawImage(c, a, e, b - a, f - e, 0, 0, (b - a) * k, (f - e) * k); return g.getImageData(0, 0, 300, 300).data; };
      const S = TVFPlayer.load(JSON.parse(JSON.stringify(window.__box.tvfScene()))), out = [], board = () => { const c = document.createElement('canvas'); c.width = c.height = 1000; return c; };
      for (const t of [0, 0.3, 0.5, 0.7, 0.95]) {
        window.__box.seek(t); window.__box.select([]); window.__lab.exportSvg();
        const d = new DOMParser().parseFromString(await blob.text(), 'image/svg+xml').documentElement; d.setAttribute('width', 1000); d.setAttribute('height', 1000);
        const im = new Image(); im.src = cou.call(URL, new Blob([new XMLSerializer().serializeToString(d)], { type: 'image/svg+xml' })); await im.decode();
        const A = board(), B = board(); A.getContext('2d').drawImage(im, 0, 0, 1000, 1000); TVFPlayer.draw(B.getContext('2d'), S, t, 1000, 1000);
        const p = fit(A), q = fit(B); let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 90) n++; out.push(+(400 * n / p.length).toFixed(1));
      }
      URL.createObjectURL = cou; HTMLAnchorElement.prototype.click = click; return out;
    });
    if (!apart.every(v => v < 4)) throw new Error('the page and the player differ, in % of the picture: ' + apart);
    const an = await gp.evaluate(() => { const d = new DOMParser().parseFromString(window.__box.morphSvg({}), 'image/svg+xml'), n = q => d.querySelectorAll(q).length; return [n('linearGradient'), n('radialGradient'), n('animate[attributeName="visibility"]'), n('linearGradient > animate[attributeName="x1"]') > 0, n('stop > animate[attributeName="stop-color"]') > 3, [...d.querySelectorAll('path[fill^="url("]')].every(p => d.getElementById(p.getAttribute('fill').slice(5, -1)))]; });
    if (say(an) !== '[3,1,2,true,true,true]') throw new Error('the animated svg: ' + say(an));
    const share = (await gp.evaluate(() => window.__sceneShare())).link;
    await gp.waitForTimeout(1200); await gp.reload(); await ready();
    if ((await kinds()) !== K) throw new Error('a reload: ' + (await kinds()));
    await go(share);
    if ((await kinds()) !== K) throw new Error('the scene link: ' + (await kinds()));
    const hand = await gp.evaluate(() => { window.__box.select([1]); window.__lab.setSelectionFillColor('#102030'); const m = window.__box.tvfScene().morphs[1]; return [(m.own.grads || []).filter(Boolean).length, m.fill && m.fill.color]; });
    if (say(hand) !== '[0,"#102030"]') throw new Error('a colour chosen by hand: ' + say(hand));
    const two = await gp.evaluate(async st => { const f = (a, b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="a">${a}</linearGradient></defs><path id="q" d="${b}" fill="url(#a)"/></svg>`;
      await window.__explainer.open([{ name: '1.svg', text: f(st, 'M10 10H90V90H10z') }, { name: '2.svg', text: f(st.replace('#f00', '#00f'), 'M20 20H80V80H20z') }], { name: 'two' }); await new Promise(r => setTimeout(r, 300));
      const G = window.__box.tvfScene().morphs[0].own.grads.map(g => g.split('| ')[1].slice(0, 9)); return [G[0], G[G.length - 1]]; }, stops);
    if (say(two) !== '["0 #ff0000","0 #0000ff"]') throw new Error('two files of an explainer: ' + say(two));
  } catch (e) { failures.push('[gradients that morph] ' + e.message.split('\n')[0]); }
  if (failures.length === before) console.log('  ok  gradients that morph: linear to round, one colour to a hard step, turning; the page, the player, the animated svg, a link, a reload, a colour by hand, two files of an explainer');
  await gp.close();
}
/* TEXTURES THAT MORPH (27 Dec 2026). A tile that two keys share is carried from one to the other; a wood goes to a plain colour, and to another
   tile through the middle colour; and one turns with its shape. The player draws what the page has; a link and a reload keep every key's. */
T.current = 'textures that morph';
{
  const zlib = await import('node:zlib');
  const gp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  gp.on('pageerror', e => failures.push(`[textures that morph] ${e.message}`));
  await gp.route(/fonts\.g/, r => r.abort());
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 400);
  const ready = async () => { await gp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await gp.waitForFunction(() => window.__box && window.__box.morph(), null, { timeout: 15000 }); await gp.waitForTimeout(500); };
  const go = async href => { await gp.goto('about:blank'); await gp.goto(href, { waitUntil: 'load' }); await ready(); };
  const hex = f => Array.from({ length: 64 }, (_, i) => f(i % 8, i >> 3).toString(16).padStart(2, '0')).join(''), one = hex((x, y) => x < 4 ? 30 : 220), two = hex((x, y) => (x + y) % 4 < 2 ? 40 : 230),
    pat = (id, h) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="32" height="32" patternTransform="matrix(1 0 0 1 20 20)" data-texture="texture 32 0 0 32 0 0 8x8 ${h} | 0 #203040, 1 #f0d0a0"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs>${pat('a', one)}${pat('b', two)}</defs><path d="M20 20H120V100H20z" fill="url(#a)"/><path d="M180 20H380V100H180z" fill="url(#a)"/><path d="M20 120H100V200H20z" fill="url(#a)"/><path d="M120 120H200V200H120z" fill="#0088ff"/>`
    + '<path d="M220 120H290V200H220z" fill="url(#a)"/><path d="M310 120H380V200H310z" fill="url(#b)"/><path d="M160 220H230V290H160z" fill="url(#b)"/></svg>';
  const kinds = () => gp.evaluate(() => window.__box.tvfScene().morphs.map(m => (m.own.grads || []).map(g => g ? g.split(' ')[0] + ' ' + g.split(' ')[8].slice(0, 16) : '-').join('>')).join(' '));
  const T1 = 'texture ' + one.slice(0, 16), T2 = 'texture ' + two.slice(0, 16), want = `${T1}>${T1} ${T1}>- ${T1}>${T2} ${T2}`;
  try {
    await go(new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify({ v: 1, name: 'textures', play: false, loop: 2, ease: 'linear', exact: true, svg, morphs: [[0, 1], [2, 3], [4, 5], { keys: [6], spin: 1 }] }))).toString('base64url'));
    if ((await kinds()) !== want) throw new Error('the keys\' textures: ' + (await kinds()));
    // each morph's fill at its keys and half way: which tile, and how far apart its two colours are
    const at = await gp.evaluate(() => { const L = window.__lab, hex = L.texHex; return L.state.subpaths.length && [0, 0.25, 0.5, 1].map(t => window.__box.morphFills(t).map(F => F.grad ? [hex(F.grad.tex).slice(0, 16), Math.round(F.grad.stops.at(-1)[1].slice(1, 3).replace(/../, h => parseInt(h, 16)) - parseInt(F.grad.stops[0][1].slice(1, 3), 16))] : '-')); });
    const [k0, k1, kh, kEnd] = at;
    if (k0[0][0] !== one.slice(0, 16) || kh[0][1] !== 208 || kEnd[2][0] !== two.slice(0, 16) || kEnd[2][1] !== 208 || !(k1[2][1] > 0 && k1[2][1] < 208) || (kh[2] !== '-' && Math.abs(kh[2][1]) > 3) || (kEnd[1] !== '-' && kEnd[1][1] !== 0)) throw new Error('the way between: ' + say(at));
    await gp.addScriptTag({ url: new URL('player/tvf-player.js', base).href });
    const apart = await gp.evaluate(async () => {
      const cou = URL.createObjectURL; let blob = null; URL.createObjectURL = b => { blob = b; return cou.call(URL, b); }; const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = () => {};
      const fit = c => { const n = c.width, d = c.getContext('2d').getImageData(0, 0, n, n).data; let a = n, b = 0, e = n, f = 0; for (let i = 0; i < n * n; i++) if (d[4 * i + 3] > 40) { const x = i % n, y = i / n | 0; a = Math.min(a, x); b = Math.max(b, x + 1); e = Math.min(e, y); f = Math.max(f, y + 1); }
        const q = document.createElement('canvas'); q.width = q.height = 300; const g = q.getContext('2d'), k = 300 / Math.max(b - a, f - e); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 300); g.drawImage(c, a, e, b - a, f - e, 0, 0, (b - a) * k, (f - e) * k); return g.getImageData(0, 0, 300, 300).data; };
      const S = TVFPlayer.load(JSON.parse(JSON.stringify(window.__box.tvfScene()))), out = [], board = () => { const c = document.createElement('canvas'); c.width = c.height = 1000; return c; };
      for (const t of [0, 0.3, 0.5, 0.7, 0.95]) {
        window.__box.seek(t); window.__box.select([]); window.__lab.exportSvg();
        const d = new DOMParser().parseFromString(await blob.text(), 'image/svg+xml').documentElement; d.setAttribute('width', 1000); d.setAttribute('height', 1000);
        const im = new Image(); im.src = cou.call(URL, new Blob([new XMLSerializer().serializeToString(d)], { type: 'image/svg+xml' })); await im.decode();
        const A = board(), B = board(); A.getContext('2d').drawImage(im, 0, 0, 1000, 1000); TVFPlayer.draw(B.getContext('2d'), S, t, 1000, 1000);
        const p = fit(A), q = fit(B); let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 90) n++; out.push(+(400 * n / p.length).toFixed(1));
      }
      URL.createObjectURL = cou; HTMLAnchorElement.prototype.click = click; return out;
    });
    if (!apart.every(v => v < 4)) throw new Error('the page and the player differ, in % of the picture: ' + apart);
    const plain = await gp.evaluate(() => { const s = window.__box.morphSvg({}); return !/<pattern|url\(#/.test(s) && !/NaN|undefined/.test(s); });
    if (!plain) throw new Error('the animated svg has not the middle colours');
    const share = (await gp.evaluate(() => window.__sceneShare())).link;
    await gp.waitForTimeout(1200); await gp.reload(); await ready();
    if ((await kinds()) !== want) throw new Error('a reload: ' + (await kinds()));
    await go(share);
    if ((await kinds()) !== want) throw new Error('the scene link: ' + (await kinds()));
  } catch (e) { failures.push('[textures that morph] ' + e.message.split('\n')[0]); }
  if (failures.length === before) console.log('  ok  textures that morph: one tile carried, to a colour, to another tile, turning; the page, the player, a link and a reload');
  await gp.close();
}

/* LINES' GRADIENTS THAT MORPH (26 Dec 2026). A line's linear gradient goes to a round one, a straight line's to a bent one's (a
   line is no wider one way than it is long, so how it has moved is not all there to be seen), and one comes from no line at
   all. The page, the player and the animated svg have the same; the scene link and a reload keep every key's; a player that
   does not know them has each key's middle colour; and a colour chosen by hand is every key's. */
T.current = "lines' gradients that morph";
{
  const zlib = await import('node:zlib');
  const gp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  gp.on('pageerror', e => failures.push(`[lines' gradients that morph] ${e.message}`));
  await gp.route(/fonts\.g/, r => r.abort());
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 500);
  const ready = async () => { await gp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await gp.waitForFunction(() => window.__box && window.__box.morph(), null, { timeout: 15000 }); await gp.waitForTimeout(500); };
  const go = async href => { await gp.goto('about:blank'); await gp.goto(href, { waitUntil: 'load' }); await ready(); };
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="a"><stop stop-color="#e00"/><stop offset=".5" stop-color="#fc0"/><stop offset=".5" stop-color="#0af"/><stop offset="1" stop-color="#008"/></linearGradient><radialGradient id="r"><stop stop-color="#fff"/><stop offset=".6" stop-color="#0a4"/><stop offset="1" stop-color="#204"/></radialGradient></defs>'
    + '<path d="M20 20H150V90H20z" fill="#ffe" stroke="url(#a)" stroke-width="14"/><path d="M200 60L270 15L340 60L270 105z" fill="#48f" stroke="url(#r)" stroke-width="8"/>'
    + '<path d="M20 130L150 180" fill="none" stroke="url(#a)" stroke-width="14"/><path d="M200 160C240 90 300 230 340 150" fill="none" stroke="url(#r)" stroke-width="8"/>'
    + '<path d="M20 220H120V280H20z" fill="#fa8"/><path d="M200 215H330V285H200z" fill="#8af" stroke="url(#a)" stroke-width="12"/></svg>';
  const kinds = () => gp.evaluate(() => window.__box.tvfScene().morphs.map(m => (m.own.pens || []).map(p => (p.grad ? p.grad.split(' ')[0] : 'none') + ' ' + p.w.toFixed(3)).join('>')).join(', '));
  try {
    await go(new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify({ v: 1, name: 'lines', play: false, loop: 2, ease: 'linear', exact: true, strokes: true, svg, morphs: [[0, 1], [2, 3], [4, 5]] }))).toString('base64url'));
    const K = await kinds();
    if (!/^linear 0\.\d+>radial 0\.\d+, linear 0\.\d+>radial 0\.\d+, none 0\.000>linear 0\.\d+$/.test(K)) throw new Error("the keys' lines: " + K);
    const scene = await gp.evaluate(() => window.__box.tvfScene().morphs.map(m => [m.stroke, m.width > 0, m.widthUnit]));
    if (!scene.every(m => /^#[0-9a-f]{6}$/.test(m[0]) && m[2] === 'page') || scene.map(m => m[1]).join() !== 'true,true,false') throw new Error('the scene: ' + say(scene));
    await gp.addScriptTag({ url: new URL('player/tvf-player.js', base).href });
    // at the keys and between: the page's svg, the player and the animated svg, in % of the picture
    const apart = await gp.evaluate(async () => {
      const cou = URL.createObjectURL; let blob = null; URL.createObjectURL = b => { blob = b; return cou.call(URL, b); }; const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = () => {};
      const board = () => { const c = document.createElement('canvas'); c.width = c.height = 1000; return c; }, fit = c => { const n = c.width, d = c.getContext('2d').getImageData(0, 0, n, n).data; let a = n, b = 0, e = n, f = 0; for (let i = 0; i < n * n; i++) if (d[4 * i + 3] > 40) { const x = i % n, y = i / n | 0; a = Math.min(a, x); b = Math.max(b, x + 1); e = Math.min(e, y); f = Math.max(f, y + 1); }
        const q = document.createElement('canvas'); q.width = q.height = 300; const g = q.getContext('2d'), k = 300 / Math.max(b - a, f - e); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 300); g.drawImage(c, a, e, b - a, f - e, 0, 0, (b - a) * k, (f - e) * k); return g.getImageData(0, 0, 300, 300).data; };
      const draw = async text => { const d = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement; d.setAttribute('width', 1000); d.setAttribute('height', 1000); const im = new Image(); im.src = cou.call(URL, new Blob([new XMLSerializer().serializeToString(d)], { type: 'image/svg+xml' })); await im.decode(); const c = board(); c.getContext('2d').drawImage(im, 0, 0, 1000, 1000); return fit(c); };
      const off = (p, q) => { let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 90) n++; return +(400 * n / p.length).toFixed(1); };
      const S = TVFPlayer.load(JSON.parse(JSON.stringify(window.__box.tvfScene()))), out = [];
      for (const t of [0, 0.15, 0.35, 0.5, 0.8]) {
        window.__box.seek(t); window.__box.select([]); window.__lab.exportSvg(); const A = await draw(await blob.text()), B = board(); TVFPlayer.draw(B.getContext('2d'), S, t, 1000, 1000);
        // the animated svg as it is at t: every animated thing given its value there
        const d = new DOMParser().parseFromString(window.__box.morphSvg({}), 'image/svg+xml').documentElement, h = document.createElement('div'); h.append(document.importNode(d, true)); document.body.append(h);
        const s = h.firstChild; s.pauseAnimations(); s.setCurrentTime(t * 2); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const seen = [...s.querySelectorAll('path')].filter(p => getComputedStyle(p).visibility !== 'hidden' && /^url/.test(getComputedStyle(p).stroke)).length; h.remove();
        out.push([off(A, fit(B)), seen]);
      }
      URL.createObjectURL = cou; HTMLAnchorElement.prototype.click = click; return out;
    });
    if (!apart.every(([d, seen]) => d < 3 && seen >= 2)) throw new Error('the page and the player differ, in % of the picture, and the lines the animated svg has with a gradient: ' + say(apart));
    const an = await gp.evaluate(() => { const d = new DOMParser().parseFromString(window.__box.morphSvg({}), 'image/svg+xml'), n = q => d.querySelectorAll(q).length; return [n('linearGradient'), n('radialGradient'), n('stop > animate[attributeName="stop-color"]') > 3, [...d.querySelectorAll('[stroke^="url("]')].every(p => d.getElementById(p.getAttribute('stroke').slice(5, -1)))]; });
    if (say(an) !== '[3,2,true,true]') throw new Error('the animated svg: ' + say(an));
    const share = (await gp.evaluate(() => window.__sceneShare())).link;
    await gp.waitForTimeout(1200); await gp.reload(); await ready();
    if ((await kinds()) !== K) throw new Error('a reload: ' + (await kinds()));
    await go(share);
    if ((await kinds()) !== K) throw new Error('the scene link: ' + (await kinds()));
    const hand = await gp.evaluate(() => { window.__box.select([0]); window.__lab.setSelectionStrokeColor('#102030'); const m = window.__box.tvfScene().morphs[0]; return [(m.own.pens || []).filter(p => p.grad).length, m.stroke, m.strokeGradient || '-']; });
    if (say(hand) !== '[0,"#102030","-"]') throw new Error('a colour chosen by hand: ' + say(hand));
  } catch (e) { failures.push("[lines' gradients that morph] " + e.message.split('\n')[0]); }
  if (failures.length === before) console.log("  ok  lines' gradients that morph: linear to round, straight to bent, from no line; the page, the player, the animated svg, a link, a reload, a colour by hand");
  await gp.close();
}
/* EFFECTS THAT MORPH (26 Dec 2026). A shadow inside two shapes that are one goes to one behind two others that are, a sharp
   shape goes out of focus, one turns while its shadow falls as it did, and one stands beside them blurred. The player draws what the page
   has, at the keys and between; the animated svg has a filter for each and carries it along; the scene link and a reload keep
   every key's, and which are drawn as one; a key put in has what is there between. */
T.current = 'effects that morph';
{
  const zlib = await import('node:zlib');
  const gp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  gp.on('pageerror', e => failures.push(`[effects that morph] ${e.message}`));
  await gp.route(/fonts\.g/, r => r.abort());
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 600);
  const ready = async () => { await gp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await gp.waitForFunction(() => window.__box && window.__box.morph(), null, { timeout: 15000 }); await gp.waitForTimeout(500); };
  const go = async href => { await gp.goto('about:blank'); await gp.goto(href, { waitUntil: 'load' }); await ready(); };
  const f = (id, body) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">${body}</filter>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs>${f('b', '<feGaussianBlur stdDeviation="6"/>')}${f('d', '<feDropShadow dx="8" dy="10" stdDeviation="4" flood-color="#204" flood-opacity=".7"/>')}`
    + f('i', '<feFlood flood-opacity="0" result="B"/><feBlend in="SourceGraphic" in2="B" result="shape"/><feColorMatrix in="SourceAlpha" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hard"/><feOffset dx="6" dy="6"/><feGaussianBlur stdDeviation="5"/><feComposite in2="hard" operator="arithmetic" k2="-1" k3="1"/><feColorMatrix values="0 0 0 0 .2 0 0 0 0 0 0 0 0 0 .4 0 0 0 .8 0"/><feBlend in2="shape"/>')
    + '</defs><g filter="url(#i)"><path d="M20 20H100V80H20z" fill="#ff8040"/><path d="M70 50H140V110H70z" fill="#ffd040"/></g><g filter="url(#d)"><path d="M220 20H300V90H220z" fill="#4080ff"/><path d="M270 60H350V120H270z" fill="#80f040"/></g>'
    + '<path d="M20 160H100V240H20z" fill="#0088ff"/><path d="M150 160H230V240H150z" fill="#c02040" filter="url(#b)"/><path d="M300 170H370V220H300z" fill="#f0a020" filter="url(#d)"/><path d="M110 180H140V270H110z" fill="#00a040" filter="url(#b)"/></svg>';
  const kinds = () => gp.evaluate(() => { const s = window.__box.tvfScene(), n = new Map(), one = v => v ? n.has(v) ? n.get(v) : (n.set(v, n.size + 1), n.size) : ''; return s.morphs.map(m => (m.own.effs || []).map(e => e ? e.does.replace(/ .*/, '') + one(e.one) : '-').join('>')).join(' ') + ' | ' + s.items.filter(i => i.eff).map(i => i.eff.does.replace(/ .*/, '')).join(); });
  try {
    await go(new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify({ v: 1, name: 'effects', play: false, loop: 2, ease: 'linear', exact: true, svg, morphs: [[0, 2], [1, 3], [4, 5], { keys: [6], spin: 1 }] }))).toString('base64url'));
    const K = await kinds();
    if (K !== 'inner1>shadow2 inner1>shadow2 ->blur shadow | blur') throw new Error('the keys\' effects: ' + K);
    await gp.addScriptTag({ url: new URL('player/tvf-player.js', base).href });
    const apart = await gp.evaluate(async () => {
      const cou = URL.createObjectURL; let blob = null; URL.createObjectURL = b => { blob = b; return cou.call(URL, b); }; const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = () => {};
      const fit = c => { const n = c.width, d = c.getContext('2d').getImageData(0, 0, n, n).data; let a = n, b = 0, e = n, f = 0; for (let i = 0; i < n * n; i++) if (d[4 * i + 3] > 128) { const x = i % n, y = i / n | 0; a = Math.min(a, x); b = Math.max(b, x + 1); e = Math.min(e, y); f = Math.max(f, y + 1); }
        const q = document.createElement('canvas'); q.width = q.height = 300; const g = q.getContext('2d'), k = 300 / Math.max(b - a, f - e); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 300); g.imageSmoothingQuality = 'high'; g.drawImage(c, a, e, b - a, f - e, 0, 0, (b - a) * k, (f - e) * k); return g.getImageData(0, 0, 300, 300).data; };
      const S = TVFPlayer.load(JSON.parse(JSON.stringify(window.__box.tvfScene()))), bare = TVFPlayer.load((s => { s.items.forEach(i => delete i.eff); s.morphs.forEach(m => delete m.own.effs); return s; })(JSON.parse(JSON.stringify(window.__box.tvfScene())))), out = [], board = () => { const c = document.createElement('canvas'); c.width = c.height = 1000; return c; };
      const off = (p, q) => { let n = 0; for (let i = 0; i < p.length; i += 4) n += Math.max(...[0, 1, 2].map(j => Math.abs(p[i + j] - q[i + j]))); return +(100 * n / 255 / 90000).toFixed(2); };
      for (const t of [0, 0.3, 0.5, 0.7, 0.95]) {
        window.__box.seek(t); window.__box.select([]); window.__lab.exportSvg();
        const d = new DOMParser().parseFromString(await blob.text(), 'image/svg+xml').documentElement; d.setAttribute('width', 1000); d.setAttribute('height', 1000);
        const im = new Image(); im.src = cou.call(URL, new Blob([new XMLSerializer().serializeToString(d)], { type: 'image/svg+xml' })); await im.decode();
        const A = board(), B = board(), C = board(); A.getContext('2d').drawImage(im, 0, 0, 1000, 1000); TVFPlayer.draw(B.getContext('2d'), S, t, 1000, 1000); TVFPlayer.draw(C.getContext('2d'), bare, t, 1000, 1000);
        const p = fit(A); out.push([off(p, fit(B)), off(p, fit(C))]);
      }
      URL.createObjectURL = cou; HTMLAnchorElement.prototype.click = click; return out;
    });
    if (!apart.every(([v, none]) => v < 1 && none > 2)) throw new Error('the page and the player, and one with no effects, are apart by, in %: ' + say(apart));
    const an = await gp.evaluate(() => { const d = new DOMParser().parseFromString(window.__box.morphSvg({}), 'image/svg+xml'), n = q => d.querySelectorAll(q).length; return [n('filter'), n('g[filter]'), n('g[filter] > path') + n('g[filter] > g'), n('feGaussianBlur > animate[attributeName="stdDeviation"]'), n('feOffset > animate[attributeName="dx"]'), [...d.querySelectorAll('[filter]')].every(p => d.getElementById(p.getAttribute('filter').slice(5, -1)))]; });
    if (say(an) !== '[4,4,5,1,0,true]') throw new Error('the animated svg: ' + say(an));
    const share = (await gp.evaluate(() => window.__sceneShare())).link;
    await gp.waitForTimeout(1200); await gp.reload(); await ready();
    if ((await kinds()) !== K) throw new Error('a reload: ' + (await kinds()));
    await go(share);
    if ((await kinds()) !== K) throw new Error('the scene link: ' + (await kinds()));
  } catch (e) { failures.push('[effects that morph] ' + e.message.split('\n')[0]); }
  if (failures.length === before) console.log('  ok  effects that morph: a shadow inside two that are one to one behind two, out of focus, turning, one that stands still; the page, the player, the animated svg, a link, a reload');
  await gp.close();
}

/* THE ANIMATED GALLERY AND THE SCENE LINK (gallery/animated.html, draw.html#scene=). The page lists its examples, each
   with a link; three open live in the editor as they say (an exact morph of two keys, three shapes on one path,
   a leaf still with an effect); the showpieces do what they say (gears spinning in the ratio of their teeth about
   fixed axles, planets on orbits of their own lapping 5 to 1 times and kept through a reload, a ripple of staggered
   clocks and blending colours, a moon following the earth, a bee whose wings follow its body); and a link opened over a
   drawing of the user's asks first, and keeps the drawing when told to. */
T.current = 'examples';
{
  const xp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  xp.on('pageerror', e => failures.push(`[examples] ${e.message}`));
  await xp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await xp.goto(new URL('gallery/animated.html', base).href, { waitUntil: 'load' });
    await xp.waitForFunction(() => window.__animated && document.querySelectorAll('.tile[data-href]').length === window.__animated.length, null, { timeout: 30000 });
    const links = await xp.$$eval('.tile[data-href]', ts => Object.fromEntries(ts.map(t => [t.id, t.dataset.href])));
    if (Object.keys(links).length < 8) throw new Error('the animated gallery lists ' + Object.keys(links).length + ' examples');
    let ep = null;
    // each in a page of its own: the editor restores the last example first, then opens the link
    const open = async id => {
      if (ep) await ep.close();
      ep = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      ep.on('pageerror', e => failures.push(`[examples] ${e.message}`));
      await ep.route(/fonts\.g/, r => r.abort());
      await ep.goto(links[id], { waitUntil: 'load' });
      await ep.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
      await ep.waitForFunction(() => !/scene=/.test(location.hash), null, { timeout: 15000 });
      await ep.waitForTimeout(1200);
      return ep.evaluate(() => { const m = window.__box.morph(); return m && { K: m.K, exact: m.exact, path: m.path, play: m.play, trail: m.trail, runs: window.__box.count() }; });
    };
    let s = await open('square-star');
    if (!s || s.K !== 2 || !s.exact || !s.play) throw new Error('square to star did not open as a live exact morph of two keys: ' + JSON.stringify(s));
    s = await open('procession');
    if (!s || !s.path || !s.path.closed || s.runs !== 3 || s.trail !== 'echoes') throw new Error('the procession did not open as three shapes on a closed path: ' + JSON.stringify(s));
    // VECTOR TEXT (29 Oct 2026, Tom: "Tvf would be good for vector text effects and morphs"): a word's letters, each its own
    // shape. SUNSET into ZENITH is six morphs of three keys (word, word, back), no letter with a hole to lose; the popping
    // word six one-key letters; the written word comes in as the editor's traced letters.
    s = await open('word-morph');
    if (!s || s.runs !== 7 || s.K !== 3 || !s.exact) throw new Error('SUNSET into ZENITH did not open as six exact letters (and the paper) of three keys: ' + JSON.stringify(s));
    // HOLES THAT MORPH (25 Dec 2026): OPEN into DOOR, four letters of three keys, the holes of all four seen on the way
    s = await open('word-holes');
    if (!s || s.runs !== 5 || s.K !== 3 || !s.exact) throw new Error('OPEN into DOOR did not open as four exact letters (and the paper) of three keys: ' + JSON.stringify(s));
    const eyes = await ep.evaluate(() => [1 / 6, 1 / 2].map(t => { window.__box.seek(t); return window.__box.tvfScene().morphs.map(m => m.keys[0].h ? m.keys.map(k => k.h.filter(h => h.o !== 0).length).join('') : '-').join(); }));
    if (eyes[0] !== '111,111,010,010') throw new Error('the holes of OPEN and DOOR: ' + eyes);
    // DRAWINGS OF SEVERAL PIECES (25 Dec 2026): sun, rain and moon, and DAY into NIGHT, each a key; the letters over are shut at DAY
    s = await open('weather');
    if (!s || s.runs !== 10 || s.K !== 3 || !s.exact) throw new Error('sun, rain and moon did not open as a sky and nine pieces of three keys: ' + JSON.stringify(s));
    s = await open('word-length');
    if (!s || s.runs !== 6 || s.K !== 3 || !s.exact) throw new Error('DAY into NIGHT did not open as five exact letters (and the paper) of three keys: ' + JSON.stringify(s));
    const seen = await ep.evaluate(() => [1 / 6, 1 / 2].map(t => { window.__box.seek(t); return window.__box.drawnShapes().length - 1; }));
    if (seen.join() !== '3,5') throw new Error('DAY and NIGHT are drawn with ' + seen + ' letters');
    s = await open('word-pop');
    if (!s || s.runs !== 7) throw new Error('the popping letters opened as ' + (s && s.runs) + ' shapes');
    s = await open('word-draw');
    if (!s || s.runs !== 6) throw new Error('the written word opened as ' + (s && s.runs) + ' shapes, not the paper and five letters');
    s = await open('shimmer');
    const fx = await ep.evaluate(() => window.__anim.get('fx'));
    if (!s || s.K !== 1 || s.exact || fx !== 'shimmer') throw new Error('the shimmering leaf did not open as a leaf still with shimmer: ' + JSON.stringify(s) + ' ' + fx);
    // THE SHOWPIECES, and what each morph has of its own
    const runsAt = async t => { await ep.evaluate(t => { const r = document.getElementById('morphT'); r.value = Math.round(t * 1000); r.dispatchEvent(new Event('input')); }, t); return ep.evaluate(() => window.__box.morph().runs); };
    const turnOf = r => Math.atan2(r.y0 - r.cy, r.x0 - r.cx);
    const dturn = (a, b) => { let d = turnOf(b) - turnOf(a); d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); return d; };
    // clockwork: eight stills spinning in the ratio of their teeth, each about a fixed centre
    s = await open('clockwork');
    let r0 = await runsAt(0), r1 = await runsAt(0.1);
    if (r0.length !== 8) throw new Error('clockwork opened with ' + r0.length + ' morphs');
    const spins = r0.slice(0, 4).map(r => r.spin), want = [0.25, -0.5, 0.375, -0.6];
    if (spins.some((v, i) => Math.abs(v - want[i]) > 1e-9)) throw new Error('the gears spin at ' + spins);
    for (let i = 0; i < 4; i++) {
      if (Math.hypot(r1[i].cx - r0[i].cx, r1[i].cy - r0[i].cy) > 1e-6) throw new Error('gear ' + i + ' moved off its axle');
      if (Math.abs(dturn(r0[i], r1[i]) - 2 * Math.PI * want[i] * 0.1) > 1e-3) throw new Error('gear ' + i + ' turned ' + dturn(r0[i], r1[i]));
    }
    // THE ANIMATED SVG, AS THE EDITOR PLAYS IT: the gears written once each and turned (a small file), the
    // orrery with its trails, and every body where the page has it at 61 times of the loop (the moon laps twelve
    // times), to a two-hundredth of the drawing
    const svgOf = () => ep.evaluate(() => { const svg = window.__box.morphSvg({}); const d = new DOMParser().parseFromString(svg, 'image/svg+xml');
      return { bytes: svg.length, bad: !!d.querySelector('parsererror'), rotates: d.querySelectorAll('animateTransform[type="rotate"]').length,
        trails: d.querySelectorAll('#trails > *').length }; });
    const strays = () => ep.evaluate(() => { const d = document.createElement('div'); d.innerHTML = window.__box.morphSvg({}); document.body.append(d);
      const s = d.querySelector('svg'), dur = +/dur="([\d.]+)s"/.exec(d.innerHTML)[1], P = [...s.querySelectorAll('path > title')].map(t => t.parentNode), mid = a => (Math.min(...a) + Math.max(...a)) / 2, A = [], B = []; s.pauseAnimations();
      for (let k = 0; k < 61; k++) { const t = (k + 0.4) / 61; s.setCurrentTime(dur * t); // each body's middle, in the file and on the page
        P.forEach(p => { const b = p.getBBox(), M = p.getCTM(), q = new DOMPoint(b.x + b.width / 2, b.y + b.height / 2).matrixTransform(M); A.push([q.x, q.y]); });
        window.__box.morphPoses(t).forEach(q => B.push([mid(q.x), -mid(q.y)])); }
      const lo = (R, i) => Math.min(...R.map(r => r[i])), wide = R => Math.max(...R.map(r => r[0])) - lo(R, 0), k = wide(A) / wide(B);
      d.remove(); return A.length !== B.length ? Infinity : Math.max(...A.map((a, i) => Math.hypot(...[0, 1].map(n => a[n] - lo(A, n) - k * (B[i][n] - lo(B, n)))))) / wide(A); });
    let sv = await svgOf();
    if (sv.bad || sv.rotates < 4 || sv.bytes > 200000) throw new Error('the clockwork\'s svg: ' + JSON.stringify(sv));
    // orrery: each planet on its own orbit, lapping 5, 4, 3, 2, 1 times: back where it was a lap later; the sun has no trail
    s = await open('orrery');
    sv = await svgOf();
    const off = await strays();
    if (sv.bad || !(off < 0.005) || sv.trails < 7) throw new Error('the orrery\'s svg: ' + JSON.stringify(sv) + ', a body ' + (100 * off).toFixed(2) + '% off');
    r0 = await runsAt(0);
    const planets = r0.slice(1);
    const moon = r0[6];
    planets.length = 5;
    if (planets.some(r => !r.path) || planets.map(r => r.laps).join() !== '5,4,3,2,1' || r0[0].trail !== '') throw new Error('the orrery\'s planets: ' + JSON.stringify(r0.map(r => [r.path, r.laps, r.trail])));
    // the moon follows the earth (morph 3): always its orbit's radius from it, as the earth goes round the sun
    if (!moon || moon.parent !== 3) throw new Error('the moon does not follow the earth: ' + JSON.stringify(moon));
    const dist = r => Math.hypot(r[6].cx - r[3].cx, r[6].cy - r[3].cy);
    const rB = await runsAt(0.37), rC = await runsAt(0.81);
    const dA = dist(r0), dB = dist(rB), dC = dist(rC);
    if (Math.abs(dA - dB) > 1e-3 || Math.abs(dA - dC) > 1e-3) throw new Error('the moon wandered from the earth: ' + [dA, dB, dC]);
    // and its orbit's guide goes round with the earth: as far from it at every time, and not left where it was drawn
    const gd = r => Math.hypot(r[6].guide[0] - r[3].cx, r[6].guide[1] - r[3].cy);
    if (!r0[6].guide || Math.abs(gd(r0) - gd(rB)) > 1e-3 || Math.abs(gd(r0) - gd(rC)) > 1e-3 || !(Math.hypot(rB[6].guide[0] - r0[6].guide[0], rB[6].guide[1] - r0[6].guide[1]) > 0.05))
      throw new Error('the moon\'s orbit was not drawn round the earth: ' + JSON.stringify([r0[6].guide, rB[6].guide, gd(r0), gd(rB), gd(rC)]));
    await runsAt(0);
    r1 = await runsAt(0.2); // a whole lap for the first planet, not for the last
    if (Math.hypot(r1[1].cx - r0[1].cx, r1[1].cy - r0[1].cy) > 1e-3 || !(Math.hypot(r1[5].cx - r0[5].cx, r1[5].cy - r0[5].cy) > 0.05)) throw new Error('the planets do not keep their laps');
    const nOrrery = await ep.evaluate(() => window.__box.count());
    await ep.waitForTimeout(1200);
    await ep.reload(); await ep.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await ep.waitForTimeout(600);
    const back = await ep.evaluate(() => window.__box.morph().runs);
    if (back.slice(1, 6).map(r => (r.path ? 'p' : '-') + r.laps).join() !== 'p5,p4,p3,p2,p1' || back[6].parent !== 3) throw new Error('a reload lost the planets\' own paths or the moon\'s earth: ' + JSON.stringify(back));
    await ep.evaluate(() => window.__anim.press('exit')); await ep.waitForTimeout(300);
    if ((await ep.evaluate(() => window.__box.count())) !== nOrrery + 6) throw new Error('exit did not put the six orbits back');
    // ripple: forty morphs on staggered clocks, their colour blending with their keys
    s = await open('ripple');
    r0 = await runsAt(0); r1 = await runsAt(0.25);
    if (r0.length !== 40 || new Set(r0.map(r => r.phase.toFixed(3))).size < 5) throw new Error('the ripple\'s clocks are not staggered');
    if (!r0.some((r, i) => r.fill !== r1[i].fill)) throw new Error('the ripple\'s colours did not change');
    // garden: the bee's wings and body on one path of their own, together
    s = await open('garden');
    r0 = await runsAt(0.37);
    const [wings, body] = r0.slice(-2);
    if (wings.parent !== 11 || !body.path || wings.rate !== 6 || Math.hypot(wings.cx - body.cx, wings.cy - body.cy) > 1e-3) throw new Error('the bee came apart: ' + JSON.stringify([wings, body]));
    // kite: a tail of six bows, each on a spring after the one above, and a cat facing the kite
    s = await open('kite');
    r0 = await runsAt(0.3);
    if (r0.length !== 8 || r0.slice(1, 7).some((q, i) => q.parent !== i || q.follow !== 'spring') || r0[7].look !== 0) throw new Error('the kite: ' + JSON.stringify(r0.map(q => [q.parent, q.follow, q.look])));
    // the sequences: the house's ten pieces each play once, the walls first and unseen before they rise; the seed's six
    s = await open('house');
    r0 = await runsAt(0);
    if (r0.length !== 10 || r0.some(q => !q.clip) || r0[1].fade !== 0 || r0[0].fade !== 0) throw new Error('the house: ' + JSON.stringify(r0.map(q => [q.clip, q.fade])));
    r1 = await runsAt(0.5);
    if (r1[1].fade !== 1 || r1[3].fade !== 1 || r1[7].fade !== 0) throw new Error('the house half way: ' + JSON.stringify(r1.map(q => q.fade)));
    s = await open('seed');
    r0 = await runsAt(0.1);
    if (r0.length !== 6 || r0[0].fade !== 1 || r0[4].fade !== 0) throw new Error('the seed: ' + JSON.stringify(r0.map(q => [q.clip, q.fade])));
    // over a drawing of the user's: asked first, and "keep my drawing" keeps it
    s = await open('shimmer');
    await ep.evaluate(() => window.__anim.press('keep', { shiftKey: true })); await ep.waitForTimeout(200);
    await ep.evaluate(() => { const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="10" width="40" height="40"/><rect x="60" y="60" width="30" height="30"/></svg>';
      return new Promise(res => { const dt = new DataTransfer(); dt.items.add(new File([svg], 'mine.svg', { type: 'image/svg+xml' })); const f = document.getElementById('fLoad'); f.files = dt.files; f.dispatchEvent(new Event('change')); setTimeout(res, 1200); }); });
    const mine = await ep.evaluate(() => window.__box.count());
    await ep.evaluate(h => { location.hash = h; }, new URL(links['orbit']).hash);
    await ep.waitForSelector('#confirmScrim.open', { timeout: 10000 });
    await ep.click('#confirmNo'); await ep.waitForTimeout(400);
    if ((await ep.evaluate(() => window.__box.count())) !== mine || (await ep.evaluate(() => window.__box.morph()))) throw new Error('"keep my drawing" did not keep it');
    await ep.close();
  } catch (e){
    failures.push(`[examples] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the animated gallery and the scene link`);
  await xp.close();
}

/* THE MORPH'S OWN SETTINGS IN THE EDITOR, AND ONE MORPH RIDING ANOTHER (draw.html). Four live shapes and a line,
   opened from a scene link: selecting a live shape puts up the strip, with numbers on the shapes; rate and spin
   set there take; stagger spreads two morphs' phases; "ride the line" makes the selected line a path of their own
   and spread spaces them along it; a morph picked to follow another does not jump, and keeps its distance from
   it after; all of it comes back from a reload. */
T.current = 'morph settings';
{
  const zlib = await import('node:zlib');
  const scene = o => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1 }, o)))).toString('base64url');
  const mp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  mp.on('pageerror', e => failures.push(`[morph settings] ${e.message}`));
  await mp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><circle cx="60" cy="60" r="20" fill="#e05a6a"/>'
      + '<rect x="140" y="40" width="40" height="40" fill="#4f8fd6"/><polygon points="260,40 290,90 230,90" fill="#4fbf8a"/>'
      + '<circle cx="340" cy="60" r="14" fill="#f2c14e"/><path d="M40 220 C 140 140 260 300 360 220" fill="none" stroke="#888"/></svg>';
    await mp.goto(scene({ name: 'settings', svg, play: false, morphs: [[0], [1], [2], [3]] }), { waitUntil: 'load' });
    await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await mp.waitForFunction(() => !/scene=/.test(location.hash), null, { timeout: 15000 });
    await mp.waitForTimeout(1200);
    const runs = () => mp.evaluate(() => window.__box.morph().runs);
    // the live shapes are the first four in the drawing, the line the fifth
    await mp.evaluate(() => window.__box.select([0]));
    await mp.waitForTimeout(250);
    if (!(await mp.evaluate(() => document.getElementById('morphRunTool').classList.contains('open')))) throw new Error('selecting a live shape did not put up its strip');
    await mp.fill('#mrRate', '3'); await mp.dispatchEvent('#mrRate', 'change');
    await mp.fill('#mrSpin', '0.5'); await mp.dispatchEvent('#mrSpin', 'change');
    let r = await runs();
    if (r[0].rate !== 3 || r[0].spin !== 0.5 || r[1].rate !== 1) throw new Error('rate and spin did not take on the selected morph alone: ' + JSON.stringify(r.map(q => [q.rate, q.spin])));
    await mp.evaluate(() => window.__box.select([1, 2]));
    await mp.waitForTimeout(250);
    await mp.click('#mrStagger');
    r = await runs();
    if (Math.abs(r[1].phase - 0) > 1e-9 || Math.abs(r[2].phase - 0.5) > 1e-9) throw new Error('stagger gave phases ' + [r[1].phase, r[2].phase]);
    await mp.evaluate(() => window.__box.select([1, 2, 4]));
    await mp.waitForTimeout(250);
    await mp.click('#mrPath');
    await mp.click('#mrSpread');
    r = await runs();
    if (!r[1].path || !r[2].path || Math.abs((r[2].at || 0) - 0.5) > 1e-9 || (await mp.evaluate(() => window.__box.count())) !== 4) throw new Error('ride the line and spread: ' + JSON.stringify(r.map(q => [q.path, q.at])));
    // morph 4 follows morph 2 (on its path): no jump when picked, its distance kept after
    await mp.evaluate(() => window.__box.select([3]));
    await mp.waitForTimeout(250);
    const pre = (await runs())[3];
    await mp.selectOption('#mrParent', '1');
    const post = (await runs())[3];
    if (post.parent !== 1 || Math.hypot(post.cx - pre.cx, post.cy - pre.cy) > 1e-9) throw new Error('following made the shape jump: ' + JSON.stringify([pre, post]));
    const d = q => Math.hypot(q[3].cx - q[1].cx, q[3].cy - q[1].cy);
    const setT = t => mp.evaluate(t => { const e = document.getElementById('morphT'); e.value = Math.round(t * 1000); e.dispatchEvent(new Event('input')); }, t);
    await setT(0.3); const d1 = d(await runs()); await setT(0.7); const d2 = d(await runs());
    if (Math.abs(d1 - d2) > 1e-6) throw new Error('the follower did not keep its distance: ' + [d1, d2]);
    await mp.waitForTimeout(1200);
    await mp.reload(); await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await mp.waitForTimeout(600);
    r = await runs();
    if (r[0].rate !== 3 || r[0].spin !== 0.5 || !r[1].path || r[3].parent !== 1 || Math.abs(r[2].phase - 0.5) > 1e-9) throw new Error('the settings did not come back from a reload: ' + JSON.stringify(r.map(q => [q.rate, q.spin, q.path, q.parent, q.phase])));
    await setT(0.3); const d3 = d(await runs());
    if (Math.abs(d3 - d1) > 1e-6) throw new Error('after a reload the follower is elsewhere: ' + [d1, d3]);
  } catch (e){
    failures.push(`[morph settings] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the morph's own settings, and one morph riding another`);
  await mp.close();
}

/* SMOOTH CORNERS AND KEYS AT CHOSEN TIMES (draw.html, 25 Oct 2026). A square going to a circle drawn
   from 0° morphs with no kink at any corner once it leaves the square, matched corner to corner at
   45° (twice the corners); a rounded square going to a circle keeps its rounding. A morph's keys put
   at times of their own (from a scene link) are exact at those times, the bar's ticks are there, a
   key dragged on the strip's track moves, a stretch clicked takes the next ease, and all of it comes
   back from a reload and survives an added key. Then the animated gallery plays a tile in place, in
   the editor's embed, which leaves the drawing saved in the editor alone; one tile at a time. */
/* A SCENE'S QUIET FALLBACKS, SAID ALOUD (29 Oct 2026): a clip whose last key ends before its window and eases of the
   wrong count each leave a line in window.__sceneWarnings; a well-made scene none. A scene of 160 shapes opens exact as
   any other does (until 25 Dec 2026 it opened as leaves, and said so). */
T.current = "a scene's warnings";
{
  const zlib = await import('node:zlib');
  const scene = o => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1 }, o)))).toString('base64url');
  const wp = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  wp.on('pageerror', e => failures.push(`[scene warnings] ${e.message}`));
  await wp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  const sq = (x, y, c) => `<polygon points="${x},${y} ${x + 20},${y} ${x + 20},${y + 20} ${x},${y + 20}" fill="${c}"/>`;
  const three = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${sq(10, 10, 'red')}${sq(50, 10, 'blue')}${sq(50, 50, 'green')}</svg>`;
  const warnsOf = async o => {
    await wp.goto('about:blank');
    await wp.goto(scene(o), { waitUntil: 'load' });
    await wp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box && window.__box.morph(), null, { timeout: 60000 });
    return wp.evaluate(() => window.__sceneWarnings || []);
  };
  try {
    const bad = await warnsOf({ name: 'bad', svg: three, morphs: [{ keys: [0, 1, 2], times: [0, 0.3, 0.5], eases: ['linear', 'linear'], clip: { start: 0.1, len: 0.8 } }] });
    if (!(bad.some(w => /eases dropped/.test(w)) && bad.some(w => /stretched to the window's end/.test(w))))
      failures.push(`[scene warnings] a clip ending early and eases of the wrong count: ${JSON.stringify(bad)}`);
    const good = await warnsOf({ name: 'good', svg: three, morphs: [{ keys: [0, 1, 2, 2], times: [0, 0.3, 0.5, 0.99], eases: ['linear', null, null, null], straight: true, clip: { start: 0.1, len: 0.8 } }] });
    if (good.length) failures.push(`[scene warnings] a well-made scene warned: ${JSON.stringify(good)}`);
    const many = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">${Array.from({ length: 160 }, (_, i) => sq((i % 16) * 25, Math.floor(i / 16) * 25, 'red')).join('')}</svg>`;
    const big = await warnsOf({ name: 'big', svg: many, morphs: [[0]] });
    const kinds = await wp.evaluate(() => (window.__box.select(window.__box.held().map((_, i) => i)), window.__box.shapes()).map(s => !!(s && s.exact)));
    if (big.length || kinds.length !== 160 || !kinds.every(Boolean)) failures.push(`[scene warnings] 160 shapes: ${JSON.stringify(big)}, ${kinds.filter(Boolean).length} of ${kinds.length} exact`);
    console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a scene's warnings (an early clip, eases of the wrong count; none for a well-made one, nor for 160 shapes, all exact)`);
  } catch (e) {
    failures.push(`[scene warnings] ${e.message.split('\n')[0]}`);
  }
  await wp.close();
}

T.current = 'smooth corners and key times';
{
  const zlib = await import('node:zlib');
  const scene = o => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1 }, o)))).toString('base64url');
  const kp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  kp.on('pageerror', e => failures.push(`[key times] ${e.message}`));
  await kp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  const setT = t => kp.evaluate(t => { const e = document.getElementById('morphT'); e.value = Math.round(t * 1000); e.dispatchEvent(new Event('input')); }, t);
  const ready = async () => {
    await kp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await kp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box.morph(), null, { timeout: 15000 });
    await kp.waitForTimeout(600);
  };
  try {
    const c4 = (cx, cy, r) => { const k = 0.5523 * r; return `M${cx + r} ${cy} C${cx + r} ${cy + k} ${cx + k} ${cy + r} ${cx} ${cy + r} C${cx - k} ${cy + r} ${cx - r} ${cy + k} ${cx - r} ${cy} C${cx - r} ${cy - k} ${cx - k} ${cy - r} ${cx} ${cy - r} C${cx + k} ${cy - r} ${cx + r} ${cy - k} ${cx + r} ${cy}Z`; };
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect x="20" y="20" width="80" height="80" fill="#4f8fd6"/><path d="${c4(160, 60, 40)}" fill="#e05a6a"/>`
      + `<rect x="220" y="20" width="80" height="80" rx="16" fill="#4fbf8a"/><path d="${c4(340, 60, 40)}" fill="#f2c14e"/></svg>`;
    await kp.goto(scene({ name: 'corners', svg, play: false, morphs: [[0, 1], [2, 3]] }), { waitUntil: 'load' });
    await ready();
    for (const t of [0.1, 0.5, 0.9]) {
      await setT(t);
      const k = await kp.evaluate(() => window.__box.kinks());
      if (k.length !== 2 || k.some(q => q.max > 0.01)) throw new Error('a kink at t = ' + t + ': ' + JSON.stringify(k));
    }
    await setT(0);
    const sq = (await kp.evaluate(() => window.__box.kinks()))[0];
    if (sq.n !== 8 || sq.bent !== 4) throw new Error('the square was not matched to the circle at 45° (8 corners, its own 4 sharp): ' + JSON.stringify(sq));
    // keys at chosen times
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect x="20" y="20" width="80" height="80" fill="#4f8fd6"/>'
      + '<polygon points="160,20 200,100 120,100" fill="#e05a6a"/><rect x="220" y="40" width="120" height="40" fill="#4fbf8a"/></svg>';
    await kp.goto(scene({ name: 'times', svg, play: false, morphs: [{ keys: [0, 1, 2], times: [0.1, 0.2, 0.7], eases: [null, 'inout', 'linear'] }] }), { waitUntil: 'load' });
    await ready();
    let m = await kp.evaluate(() => window.__box.morph());
    if (m.ticks.join() !== '100,200,700' || m.runs[0].times.join() !== '0.1,0.2,0.7') throw new Error('the keys\' times did not take: ' + JSON.stringify([m.ticks, m.runs[0].times]));
    for (const [t, k] of [[0.1, 0], [0.2, 1], [0.7, 2]]) {
      await setT(t);
      const L = (await kp.evaluate(() => window.__box.morph())).leaves, K = await kp.evaluate(k => window.__box.morphKey(k).x, k);
      if (L.length !== K.length || L.some((v, j) => Math.abs(v - K[j]) > 1e-9)) throw new Error('key ' + (k + 1) + ' is not itself at its time ' + t);
    }
    await kp.evaluate(() => window.__box.select([0]));
    await kp.waitForTimeout(300);
    const kb = await kp.locator('#mrKeys .mr-key[data-k="1"]').boundingBox(), tb = await kp.locator('#mrKeys').boundingBox();
    await kp.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2); await kp.mouse.down();
    await kp.mouse.move(tb.x + tb.width * 0.45, kb.y + kb.height / 2, { steps: 5 }); await kp.mouse.up();
    await kp.click('#mrKeys .mr-step[data-s="0"]');
    m = await kp.evaluate(() => window.__box.morph());
    if (Math.abs(m.runs[0].times[1] - 0.45) > 0.01 || m.runs[0].eases.join() !== 'linear,inout,linear') throw new Error('the strip\'s track: ' + JSON.stringify([m.runs[0].times, m.runs[0].eases]));
    await kp.waitForTimeout(1200);
    await kp.reload(); await kp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await kp.waitForTimeout(700);
    m = await kp.evaluate(() => window.__box.morph());
    if (Math.abs(m.runs[0].times[1] - 0.45) > 0.01 || m.runs[0].eases.join() !== 'linear,inout,linear') throw new Error('the times did not come back from a reload: ' + JSON.stringify(m.runs[0]));
    await setT(0.5); await kp.evaluate(() => window.__anim.press('addKey'));
    m = await kp.evaluate(() => window.__box.morph());
    if (m.K !== 4 || Math.abs(m.runs[0].times[2] - 0.5) > 1e-9 || m.runs[0].eases.length !== 4) throw new Error('a key added between timed keys: ' + JSON.stringify([m.K, m.runs[0].times, m.runs[0].eases]));
    await kp.close();
    // the gallery plays a tile in place, and the drawing saved in the editor is left as it was
    const gp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    gp.on('pageerror', e => failures.push(`[key times] ${e.message}`));
    await gp.route(/fonts\.g/, r => r.abort());
    await gp.goto(new URL('gallery/animated.html', base).href, { waitUntil: 'load' });
    const saved = await gp.evaluate(() => localStorage.getItem('tangent.scene.v1'));
    await gp.evaluate(() => localStorage.setItem('tangent.scene.v1', 'the drawing in the editor'));
    await gp.waitForSelector('#orrery .play', { timeout: 15000 });
    // play: the animated SVG the editor makes, kept in the browser so a second visit makes none
    await gp.click('#orrery .play');
    await gp.waitForSelector('#orrery svg.anim', { timeout: 30000 });
    if ((await gp.$eval('#orrery .play', e => e.textContent)) !== 'stop' || !(await gp.$eval('#orrery svg.anim', e => e.querySelector('animate, animateTransform, animateMotion') != null))) throw new Error('play gave no moving SVG');
    await gp.reload({ waitUntil: 'load' });
    await gp.waitForSelector('#orrery .play', { timeout: 15000 });
    await gp.click('#orrery .play');
    await gp.waitForSelector('#orrery svg.anim', { timeout: 4000 });
    if ((await gp.$$eval('iframe', l => l.length)) !== 0) throw new Error('a kept SVG was made again by the editor');
    // live: the editor itself, one tile at a time
    await gp.click('#orrery .live');
    await gp.waitForSelector('#orrery iframe.player.on', { timeout: 30000 });
    if (await gp.$('#orrery svg.anim')) throw new Error('live left the SVG playing beside it');
    const fr = gp.frames().find(f => /embed=1/.test(f.url()));
    const pm = fr && await fr.evaluate(() => { const m = window.__box.morph(); return m && { play: m.play, runs: m.runs.length }; });
    if (!pm || !pm.play || pm.runs !== 7) throw new Error('the orrery did not play in its tile: ' + JSON.stringify(pm));
    if (await fr.evaluate(() => getComputedStyle(document.querySelector('.topbar') || document.body).display) !== 'none') throw new Error('the embed shows the editor\'s bar');
    await gp.click('#garden .live');
    await gp.waitForSelector('#garden iframe.player.on', { timeout: 30000 });
    if ((await gp.$$eval('iframe.player', l => l.length)) !== 1 || (await gp.$eval('#orrery .live', e => e.textContent)) !== 'live') throw new Error('two tiles played at once');
    await gp.waitForTimeout(1500);
    const after = await gp.evaluate(() => localStorage.getItem('tangent.scene.v1'));
    await gp.evaluate(v => v == null ? localStorage.removeItem('tangent.scene.v1') : localStorage.setItem('tangent.scene.v1', v), saved);
    if (after !== 'the drawing in the editor') throw new Error('a playing tile wrote over the drawing saved in the editor');
    await gp.close();
  } catch (e){
    failures.push(`[key times] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} smooth corner-keeping morphs, keys at chosen times, and tiles that play`);
}

/* THE SCENE'S TIMELINE, FOLLOWING LOOSELY AND FACING (draw.html, 25 Oct 2026). The timeline panel shows a
   row per live morph with its keys where they land on the shared clock (a morph at rate 2, phase ¼ shows its
   keys twice, a quarter-lap early); dragging a key there retimes it, dragging along the ruler scrubs, a row's
   number selects that morph. A follower on lag is where tight following would have put it a while ago; one on
   a spring departs from tight following and its loop still closes; a morph facing another keeps the same angle
   to it. The strip sets all three and a reload keeps them; the kite showpiece opens with its springs and its cat. */
T.current = 'timeline and following';
{
  const zlib = await import('node:zlib');
  const scene = o => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1 }, o)))).toString('base64url');
  const fp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  fp.on('pageerror', e => failures.push(`[timeline] ${e.message}`));
  await fp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  const setT = t => fp.evaluate(t => { const e = document.getElementById('morphT'); e.value = Math.round(t * 1000); e.dispatchEvent(new Event('input')); }, t);
  const runs = () => fp.evaluate(() => window.__box.morph().runs);
  const ready = async () => {
    await fp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await fp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box.morph(), null, { timeout: 15000 });
    await fp.waitForTimeout(700);
  };
  try {
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect x="20" y="20" width="80" height="80" fill="#4f8fd6"/><polygon points="160,20 200,100 120,100" fill="#e05a6a"/>'
      + '<rect x="220" y="40" width="120" height="40" fill="#4fbf8a"/><circle cx="60" cy="200" r="30" fill="#f2c14e"/><rect x="140" y="170" width="60" height="60" fill="#b07de0"/></svg>';
    await fp.goto(scene({ name: 'tl', svg, play: false, morphs: [{ keys: [0, 1, 2] }, { keys: [3, 4], rate: 2, phase: 0.25 }] }), { waitUntil: 'load' });
    await ready();
    await fp.evaluate(() => window.__anim.press('timeline'));
    await fp.waitForTimeout(300);
    const lefts = await fp.$$eval('.tl-key', l => l.map(e => e.dataset.r + ':' + e.dataset.k + ':' + e.dataset.m + '@' + parseFloat(e.style.left).toFixed(1)));
    if (lefts.join() !== '0:0:0@16.7,0:1:0@50.0,0:2:0@83.3,1:0:0@37.5,1:0:1@87.5,1:1:0@37.5,1:1:1@87.5') throw new Error('the timeline\'s keys: ' + lefts.join());
    const tr = await fp.locator('.tl-track[data-r="0"]').boundingBox(), kb = await fp.locator('.tl-key[data-r="0"][data-k="1"]').boundingBox();
    await fp.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2); await fp.mouse.down();
    await fp.mouse.move(tr.x + tr.width * 0.6, kb.y + kb.height / 2, { steps: 6 }); await fp.mouse.up();
    let r = await runs();
    if (Math.abs(r[0].times[1] - 0.6) > 0.01) throw new Error('a key dragged on the timeline went to ' + r[0].times[1]);
    const rl = await fp.locator('#tlRuler').boundingBox();
    await fp.mouse.click(rl.x + rl.width * 0.3, rl.y + rl.height / 2);
    if (Math.abs((await fp.evaluate(() => window.__box.morph().t)) - 0.3) > 0.01) throw new Error('the ruler did not scrub');
    await fp.click('.tl-lab[data-r="1"]'); await fp.waitForTimeout(250);
    if ((await fp.evaluate(() => document.getElementById('mrWho').textContent)) !== 'morph 2') throw new Error('a row\'s number did not select its morph');
    // following: tight, lag and spring, and facing
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><circle cx="300" cy="150" r="20" fill="#4f8fd6"/><rect x="330" y="140" width="20" height="20" fill="#e05a6a"/>'
      + '<path d="M300 150 L 200 50 L 100 150 L 200 250 Z" fill="none" stroke="#888"/><polygon points="190,140 215,150 190,160" fill="#4fbf8a"/></svg>';
    const follow = async f => {
      await fp.goto(scene({ name: 'follow', svg, play: false, morphs: [{ keys: [0], path: 2, turn: false }, { keys: [1], parent: 0, follow: f }, { keys: [3], look: 0 }] }), { waitUntil: 'load' });
      await ready();
      const out = [];
      for (const t of [0, 0.1, 0.3, 0.55, 0.8, 0.999]) { await setT(t); out.push(await runs()); }
      return out;
    };
    const tight = await follow(undefined), lag = await follow({ kind: 'lag', amount: 0.4 }), spring = await follow({ kind: 'spring', amount: 0.5 });
    // lag 0.4 is a tenth of a loop: at t the follower is where tight following put it at t − 0.1
    if (Math.hypot(lag[1][1].cx - tight[0][1].cx, lag[1][1].cy - tight[0][1].cy) > 1e-6) throw new Error('lag is not tight following a tenth of a loop ago');
    const off = spring.map((q, i) => Math.hypot(q[1].cx - tight[i][1].cx, q[1].cy - tight[i][1].cy));
    if (!(Math.max(...off) > 1e-3)) throw new Error('the spring follows as tightly as tight');
    if (Math.hypot(spring[5][1].cx - spring[0][1].cx, spring[5][1].cy - spring[0][1].cy) > 0.02) throw new Error('the spring\'s loop does not close');
    const facing = tight.map(q => { const d = Math.atan2(q[0].cy - q[2].cy, q[0].cx - q[2].cx), a = q[2].turn - d; return Math.atan2(Math.sin(a), Math.cos(a)); });
    if (facing.some(a => Math.abs(a - facing[0]) > 1e-6) || Math.abs(tight[0][2].turn - tight[2][2].turn) < 0.05) throw new Error('the triangle does not keep facing the circle: ' + facing);
    // set from the strip, and kept through a reload
    await fp.goto(scene({ name: 'strip', svg, play: false, morphs: [{ keys: [0], path: 2, turn: false }, { keys: [1], parent: 0 }, { keys: [3] }] }), { waitUntil: 'load' });
    await ready();
    await fp.evaluate(() => window.__box.select([1])); await fp.waitForTimeout(250);
    await fp.selectOption('#mrFollow', 'spring');
    await fp.evaluate(() => window.__box.select([2])); await fp.waitForTimeout(250);
    await fp.selectOption('#mrLook', '0');
    r = await runs();
    if (r[1].follow !== 'spring' || r[2].look !== 0) throw new Error('the strip did not set following and facing: ' + JSON.stringify(r.map(q => [q.follow, q.look])));
    await fp.waitForTimeout(1200);
    await fp.reload(); await fp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await fp.waitForTimeout(700);
    r = await runs();
    if (r[1].follow !== 'spring' || r[2].look !== 0) throw new Error('a reload lost following and facing: ' + JSON.stringify(r.map(q => [q.follow, q.look])));
    await fp.close();
  } catch (e){
    failures.push(`[timeline] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the scene's timeline, following loosely and facing`);
}

/* EDITING ON THE CANVAS, DRAWING A PATH, PAIRING CORNERS, PLAYING ONCE (draw.html, 26 Oct 2026). A live shape
   dragged at a key's time moves that key and adds none; dragged between keys it adds a key there and the others
   keep their times. "draw path" plays the morph while a stroke on the canvas becomes its own (closed) path, and
   no shape is drawn. "corners ▶" turns the key's corners a place. "in turn" plays three morphs once each, one after
   another: each holds its first key before its window and its last after; a clip's bar drags; a reload keeps it. */
T.current = 'canvas keys';
{
  const zlib = await import('node:zlib');
  const scene = o => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1 }, o)))).toString('base64url');
  const cp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  cp.on('pageerror', e => failures.push(`[canvas keys] ${e.message}`));
  await cp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  const setT = t => cp.evaluate(t => { const e = document.getElementById('morphT'); e.value = Math.round(t * 1000); e.dispatchEvent(new Event('input')); }, t);
  const ready = async () => {
    await cp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await cp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box.morph(), null, { timeout: 15000 });
    await cp.waitForTimeout(700);
  };
  const drag = async (from, dx, dy) => { await cp.mouse.move(from.x, from.y); await cp.mouse.down(); await cp.mouse.move(from.x + dx, from.y + dy, { steps: 6 }); await cp.mouse.up(); await cp.waitForTimeout(250); };
  const centrePx = () => cp.evaluate(() => { const r = window.__box.morph().runs[0]; return window.__box.toPx(r.cx, r.cy); });
  try {
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect x="20" y="20" width="80" height="80" fill="#4f8fd6"/><polygon points="160,20 200,100 120,100" fill="#e05a6a"/><rect x="220" y="40" width="120" height="40" fill="#4fbf8a"/></svg>';
    await cp.goto(scene({ name: 'edit', svg, play: false, morphs: [[0, 1, 2]] }), { waitUntil: 'load' });
    await ready();
    await setT(1 / 6);
    const k0 = await cp.evaluate(() => window.__box.morphKey(0).x);
    await cp.evaluate(() => window.__box.select([0])); await cp.waitForTimeout(200);
    await drag(await centrePx(), 60, 0);
    let m = await cp.evaluate(() => window.__box.morph());
    const k0b = await cp.evaluate(() => window.__box.morphKey(0).x);
    const dxs = k0b.map((v, i) => v - k0[i]);
    if (m.K !== 3 || !(dxs[0] > 0.05) || dxs.some(d => Math.abs(d - dxs[0]) > 1e-6)) throw new Error('an edit at key 1 did not move key 1: ' + JSON.stringify([m.K, dxs]));
    await setT(0.3);
    await drag(await centrePx(), 0, 50);
    m = await cp.evaluate(() => window.__box.morph());
    if (m.K !== 4 || Math.abs(m.runs[0].times[1] - 0.3) > 1e-3 || Math.abs(m.runs[0].times[0] - 1 / 6) > 1e-9 || Math.abs(m.runs[0].times[2] - 0.5) > 1e-9) throw new Error('an edit between keys: ' + JSON.stringify([m.K, m.runs[0].times]));
    // corners paired by hand
    await setT(0.5);
    const kk = await cp.evaluate(() => window.__box.morphKey(2).x);
    await cp.click('#mrPairNext');
    const kk2 = await cp.evaluate(() => window.__box.morphKey(2).x);
    if (Math.abs(kk2[0] - kk[1]) > 1e-9 || Math.abs(kk2[kk.length - 1] - kk[0]) > 1e-9) throw new Error('corners ▶ did not turn the key\'s corners a place');
    // a path drawn while it plays
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect x="20" y="20" width="40" height="40" fill="#4f8fd6"/><rect x="320" y="220" width="40" height="40" fill="#e05a6a"/></svg>';
    await cp.goto(scene({ name: 'draw', svg, play: false, morphs: [[0], [1]] }), { waitUntil: 'load' });
    await ready();
    const n0 = await cp.evaluate(() => window.__box.count());
    await cp.evaluate(() => window.__box.select([0])); await cp.waitForTimeout(250);
    await cp.click('#mrDraw');
    await cp.mouse.move(790, 400); await cp.mouse.down();
    for (let i = 1; i <= 40; i++) { const a = i / 40 * 2 * Math.PI; await cp.mouse.move(640 + 150 * Math.cos(a), 400 + 150 * Math.sin(a)); }
    await cp.mouse.up(); await cp.waitForTimeout(300);
    m = await cp.evaluate(() => window.__box.morph());
    if (!m.play || !m.runs[0].path || m.runs[1].path || (await cp.evaluate(() => window.__box.count())) !== n0) throw new Error('draw path: ' + JSON.stringify([m.play, m.runs.map(r => r.path), n0]));
    // a sequence: three morphs in turn
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect x="20" y="20" width="60" height="60" fill="#4f8fd6"/><circle cx="50" cy="200" r="30" fill="#4f8fd6"/>'
      + '<rect x="160" y="20" width="60" height="60" fill="#e05a6a"/><circle cx="190" cy="200" r="30" fill="#e05a6a"/><rect x="300" y="20" width="60" height="60" fill="#4fbf8a"/><circle cx="330" cy="200" r="30" fill="#4fbf8a"/></svg>';
    await cp.goto(scene({ name: 'seq', svg, play: false, morphs: [[0, 1], [2, 3], [4, 5]] }), { waitUntil: 'load' });
    await ready();
    await cp.evaluate(() => window.__anim.press('timeline')); await cp.waitForTimeout(200);
    await cp.click('#tlTurn');
    const cys = async t => { await setT(t); return (await cp.evaluate(() => window.__box.morph().runs)).map(r => r.cy); };
    const a0 = await cys(0), a1 = await cys(0.2), a2 = await cys(0.5), a3 = await cys(0.95);
    const same = (p, q) => Math.abs(p - q) < 1e-6;
    if (!(same(a1[1], a0[1]) && same(a1[2], a0[2]) && !same(a1[0], a0[0]))) throw new Error('at 0.2 only the first should have moved: ' + JSON.stringify([a0, a1]));
    if (!(same(a2[0], a3[0]) && !same(a2[1], a0[1]) && same(a2[2], a0[2]))) throw new Error('at 0.5 the first done, the second moving, the third waiting: ' + JSON.stringify([a0, a2, a3]));
    if (same(a3[2], a0[2])) throw new Error('the third never moved');
    const bar = await cp.locator('.tl-clip[data-r="1"]').boundingBox(), tr = await cp.locator('.tl-track[data-r="1"]').boundingBox();
    await drag({ x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 }, tr.width * 0.1, 0);
    m = await cp.evaluate(() => window.__box.morph());
    if (Math.abs(m.runs[1].clip.start - (1 / 3 + 0.1)) > 0.01 || Math.abs(m.runs[1].clip.len - 1 / 3) > 1e-6) throw new Error('the clip bar did not drag: ' + JSON.stringify(m.runs[1].clip));
    await cp.waitForTimeout(1200);
    await cp.reload(); await cp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await cp.waitForTimeout(700);
    m = await cp.evaluate(() => window.__box.morph());
    if (!m.runs.every(r => r.clip) || Math.abs(m.runs[1].clip.start - (1 / 3 + 0.1)) > 0.01) throw new Error('a reload lost the clips: ' + JSON.stringify(m.runs.map(r => r.clip)));
    await cp.close();
  } catch (e){
    failures.push(`[canvas keys] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} keys edited on the canvas, a path drawn, corners paired, a sequence`);
}

/* UNDO THROUGH THE MORPHS, AND CLIPS THAT COME AND GO (draw.html, 26 Oct 2026). With two live morphs: a key's time
   dragged on the strip, a rate set, a key added by an edit on the canvas and the morphs put in turn each undo one
   step at a time, the morphs staying live with their shapes exact, back to before the morph began, and redo brings
   each back. A clip that fades is unseen before its window, part seen at its start, whole in its middle; one that
   comes "in" stays after; the svg animates their opacity. The two sequences open in their places. */
T.current = 'undo morphs';
{
  const zlib = await import('node:zlib');
  const scene = o => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1 }, o)))).toString('base64url');
  const up = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  up.on('pageerror', e => failures.push(`[undo morphs] ${e.message}`));
  await up.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  const setT = t => up.evaluate(t => { const e = document.getElementById('morphT'); e.value = Math.round(t * 1000); e.dispatchEvent(new Event('input')); }, t);
  const ready = async () => {
    await up.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await up.waitForFunction(() => !/scene=/.test(location.hash) && window.__box.morph(), null, { timeout: 15000 });
    await up.waitForTimeout(700);
  };
  const st = () => up.evaluate(() => { const m = window.__box.morph(), d = window.__box.morphDiag();
    return m ? { n: m.runs.length, K: m.runs.map(r => r.K).join(), t1: +m.runs[0].times[1].toFixed(3), clip: m.runs.map(r => r.clip ? r.clip.start.toFixed(2) : '-').join(), rate: m.runs[0].rate, exact: d.every(q => !q.exact || q.lazy) } : null; });
  try {
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect x="20" y="20" width="80" height="80" fill="#4f8fd6"/><polygon points="160,20 200,100 120,100" fill="#e05a6a"/>'
      + '<rect x="220" y="40" width="120" height="40" fill="#4fbf8a"/><circle cx="60" cy="200" r="30" fill="#f2c14e"/><rect x="140" y="170" width="60" height="60" fill="#b07de0"/></svg>';
    await up.goto(scene({ name: 'undo', svg, play: false, morphs: [[0, 1, 2], [3, 4]] }), { waitUntil: 'load' });
    await ready();
    const s0 = await st();
    await up.evaluate(() => window.__box.select([0])); await up.waitForTimeout(250);
    const kb = await up.locator('#mrKeys .mr-key[data-k="1"]').boundingBox(), tb = await up.locator('#mrKeys').boundingBox();
    await up.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2); await up.mouse.down(); await up.mouse.move(tb.x + tb.width * 0.6, kb.y + kb.height / 2, { steps: 5 }); await up.mouse.up();
    const s1 = await st();
    await up.fill('#mrRate', '2'); await up.dispatchEvent('#mrRate', 'change'); await up.waitForTimeout(800);
    const s2 = await st();
    await setT(0.2); // 0.4 on the morph's own clock (rate 2): between its keys, so the edit adds one
    const c = await up.evaluate(() => { const r = window.__box.morph().runs[0]; return window.__box.toPx(r.cx, r.cy); });
    await up.mouse.move(c.x, c.y); await up.mouse.down(); await up.mouse.move(c.x + 50, c.y, { steps: 5 }); await up.mouse.up(); await up.waitForTimeout(300);
    const s3 = await st();
    await up.evaluate(() => window.__anim.press('timeline')); await up.waitForTimeout(200);
    await up.evaluate(() => window.__box.select([])); await up.waitForTimeout(200);
    await up.click('#tlTurn');
    const s4 = await st();
    const states = [s0, s1, s2, s3, s4], key = q => JSON.stringify(q);
    if (new Set(states.map(key)).size !== 5) throw new Error('the five states are not all different: ' + JSON.stringify(states));
    for (let i = 3; i >= 0; i--) {
      await up.evaluate(() => document.getElementById('bUndo').click()); await up.waitForTimeout(200);
      const q = await st();
      if (key(q) !== key(states[i])) throw new Error('undo ' + (4 - i) + ' gave ' + key(q) + ', not ' + key(states[i]));
    }
    for (let i = 1; i <= 4; i++) {
      await up.evaluate(() => document.getElementById('bRedo').click()); await up.waitForTimeout(200);
      const q = await st();
      if (key(q) !== key(states[i])) throw new Error('redo ' + i + ' gave ' + key(q) + ', not ' + key(states[i]));
    }
    // clips that come and go
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect x="20" y="20" width="60" height="60" fill="#4f8fd6"/><circle cx="50" cy="200" r="30" fill="#4f8fd6"/><rect x="160" y="20" width="60" height="60" fill="#e05a6a"/><circle cx="190" cy="200" r="30" fill="#e05a6a"/></svg>';
    await up.goto(scene({ name: 'shows', svg, play: false, morphs: [{ keys: [0, 1], clip: { start: 0, len: 0.5, show: 'fade' } }, { keys: [2, 3], clip: { start: 0.5, len: 0.5, show: 'in' } }] }), { waitUntil: 'load' });
    await ready();
    const fades = [];
    for (const t of [0, 0.04, 0.25, 0.6, 0.95]) { await setT(t); fades.push((await up.evaluate(() => window.__box.morph().runs)).map(r => r.fade)); }
    const ok = fades[0][0] === 0 && fades[1][0] > 0.2 && fades[1][0] < 0.8 && fades[2][0] === 1 && fades[3][0] === 0
      && fades[2][1] === 0 && fades[3][1] === 1 && fades[4][1] === 1;
    if (!ok) throw new Error('the clips\' fades: ' + JSON.stringify(fades));
    const op = await up.evaluate(() => (window.__box.morphSvg({}).match(/attributeName="opacity"/g) || []).length);
    if (op < 2) throw new Error('the svg has ' + op + ' opacity animations');
    await up.close();
  } catch (e){
    failures.push(`[undo morphs] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} undo through the morphs, and clips that come and go`);
}

/* ANIMATE IT WITH AI (draw.html). The gateway is not reached from here, so a reply is landed by hand (the
   same path the answer takes): the drawing goes out numbered in the 1000 box; a copy moved up becomes a key
   with its original, exact, and a circle in the reply's svg becomes the path a still rides; the whole reply
   is one undo step; "change it" changes a live morph's rate and phase and keeps its keys, and ends another;
   undo walks back through both. The panel's "change it" waits until something moves. */
T.current = 'animate with ai';
{
  const zlib = await import('node:zlib');
  const scene = o => new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(JSON.stringify(Object.assign({ v: 1 }, o)))).toString('base64url');
  const ap = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  ap.on('pageerror', e => failures.push(`[animate with ai] ${e.message}`));
  await ap.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><circle cx="60" cy="140" r="20" fill="#f5c542"/><rect x="120" y="120" width="30" height="30" fill="#4287f5"/><polygon points="20,190 180,190 100,170" fill="#3a3"/></svg>';
    await ap.goto(scene({ name: 'animate', svg, morphs: [] }), { waitUntil: 'load' });
    await ap.waitForFunction(() => !/scene=/.test(location.hash) && window.__animSketch && window.__animSketch(), null, { timeout: 60000 });
    await ap.waitForTimeout(500);
    const S = () => ap.evaluate(() => window.__animSketch());
    const s0 = await S();
    if (s0.n !== 3 || !/id="s0"[^>]*fill="#f5c542"/.test(s0.svg) || !/viewBox="0 0 1000 1000"/.test(s0.svg)) throw new Error('the drawing as sent: ' + s0.svg.slice(0, 160));
    await ap.evaluate(() => document.getElementById('bAi').click()); await ap.waitForTimeout(150);
    if (!(await ap.$eval('#aiAnimChange', b => b.disabled))) throw new Error('change it is offered with nothing moving');
    await ap.keyboard.press('Escape');
    const r = await ap.evaluate(() => window.__animApply({
      copies: [{ of: 0, dy: -300 }],
      svg: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 1000'><circle cx='640' cy='640' r='120' fill='none' stroke='#888'/></svg>",
      morphs: [{ keys: [0, 3] }, { keys: [1], path: 4 }], loop: 3 }));
    const s1 = await S();
    if (r.made !== 2 || r.added !== 2 || s1.n !== 3 || s1.held !== 3 || !s1.play || Math.abs(s1.loop - 3) > 1e-9 || s1.morphs.length !== 2 || s1.morphs[0].keys !== 2 || !s1.morphs[1].path)
      throw new Error('the reply landed as ' + JSON.stringify({ r, n: s1.n, held: s1.held, play: s1.play, loop: s1.loop, morphs: s1.morphs }));
    // the circle path is 240 across in the 1000 box the drawing was sent in, which spans 200 of the drawing's own
    // 200 × 200 (its widest, 160, × 1.25): 48 of them, three tenths of the triangle's 160 (read off the scene link,
    // which writes the keys, the triangle and then the path)
    const wid = await ap.evaluate(async () => { const svg = (await window.__sceneShare()).d.svg;
      return [...svg.matchAll(/ d="([^"]*)"/g)].map(m => { const v = (m[1].match(/-?[0-9.]+/g) || []).map(Number), xs = v.filter((_, i) => i % 2 === 0); return Math.max(...xs) - Math.min(...xs); }); });
    if (wid.length !== 5 || Math.abs(wid[4] / wid[3] - 0.3) > 0.02) throw new Error('the reply\'s circle path landed ' + (wid[4] / wid[3]).toFixed(3) + ' of the triangle\'s width, not 0.3: ' + JSON.stringify(wid));
    const exact = await ap.evaluate(() => window.__box.morphDiag().map(q => q.exact));
    if (!exact.every(Boolean)) throw new Error('the morphs are not exact: ' + exact);
    const r2 = await ap.evaluate(() => window.__animApply({ change: [{ morph: 0, rate: 2, phase: 0.25 }, { morph: 1, end: true }] }));
    const s2 = await S();
    if (r2.changed !== 1 || r2.ended !== 1 || s2.morphs.length !== 1 || s2.morphs[0].rate !== 2 || s2.morphs[0].phase !== 0.25 || s2.morphs[0].keys !== 2)
      throw new Error('the change gave ' + JSON.stringify({ r2, morphs: s2.morphs }));
    const undo = async () => { await ap.evaluate(() => document.getElementById('bUndo').click()); await ap.waitForTimeout(250); return S(); };
    const u1 = await undo(), u2 = await undo();
    if (JSON.stringify(u1.morphs) !== JSON.stringify(s1.morphs) || u2.morphs.length !== 0 || u2.n !== 3 || u2.held !== 3)
      throw new Error('undo gave ' + JSON.stringify([u1.morphs, u2.morphs, u2.n, u2.held]));
    await ap.close();
  } catch (e){
    failures.push(`[animate with ai] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} animate it with ai: a reply lands as morphs, one undo step, and change it keeps the rest`);
}

/* THE ANIMATION'S BAR AND STRIP (14 Nov 2026, Tom: "animation, morphing etc could be improved similarly", then "1 2 3").
   Animate, with shapes selected, goes straight into a live morph; the strip at the foot is its keys, with the animation's
   bar above it (play, the slider, the chips) and the old bar shut behind More. A key's tile stands the morph on it; a key
   added is a tile more; Motion, Ease and Effect are tiles that set what the bar's selects held; Export's tiles are the
   bar's ways out; Path, Physics, Timing and Advanced hold the rest; Exit ends it and gives the strip back. */
T.current = 'the animation\'s bar and strip';
{
  const ap = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  ap.on('pageerror', e => failures.push(`[animation bar] ${e.message}`));
  await ap.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await ap.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await ap.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await ap.evaluate(() => { window.__mrAuto = false; }); // as a visitor has it: a morph's own panel opens when asked
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="40" fill="#c84"/>'
      + '<rect x="170" y="10" width="80" height="80" fill="#48c"/></svg>';
    await ap.setInputFiles('#fLoad', { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
    await ap.waitForTimeout(1200);
    await ap.evaluate(() => window.__box.select([0, 1]));
    await ap.click('#bMorphOpen');
    await ap.waitForTimeout(600);
    const tiles = () => ap.evaluate(() => [...document.querySelectorAll('.add-strip .controls.on .strip-tile')].map(t => (t.classList.contains('on') ? '*' : '') + t.getAttribute('aria-label')).join());
    const s0 = await ap.evaluate(() => ({ live: document.body.classList.contains('morphing'), mode: window.__strip.mode, pop: document.getElementById('morphPop').classList.contains('open'),
      barH: document.getElementById('shapeBar').getBoundingClientRect().height, slider: !!document.querySelector('#animBar #morphT'),
      // the drawing runs under the bar and the strip while a morph is live (1 Dec 2026, THE DRAWING RUNS UNDER THE FOOT WHILE A MORPH IS LIVE
      // TOO; Tom: "to footer is still not transparent"); until then the canvas ended above the bar
      under: document.getElementById('cv').getBoundingClientRect().bottom >= document.getElementById('animBar').getBoundingClientRect().bottom - 1 }));
    if (!s0.live || s0.mode !== 'animKeys' || s0.pop || s0.barH > 1 || !s0.slider || !s0.under || await tiles() !== '*Key 1,Key 2,Add key,Delete key')
      throw new Error('Animate pressed: ' + JSON.stringify(s0) + ' ' + await tiles());
    // a key's tile stands the morph on it; the pose halfway made a key is a tile more
    await ap.click('.add-strip [data-mode="animKeys"] [aria-label="Key 2"]');
    const t1 = await ap.evaluate(() => document.getElementById('morphTVal').textContent);
    await ap.evaluate(() => { const e = document.getElementById('morphT'); e.value = 500; e.dispatchEvent(new Event('input')); });
    await ap.click('.add-strip [data-mode="animKeys"] [aria-label="Add key"]');
    await ap.waitForTimeout(300);
    const k3 = await tiles();
    if (t1 !== '1.000' || !/Key 3/.test(k3)) throw new Error('keys: ' + t1 + ' ' + k3);
    // Motion, Ease, Effect: a tile sets what the bar's select held, and is lit
    const pick = async (chip, mode, sel) => { await ap.click(`.ab-chip[data-anim="${chip}"]`); await ap.click(`.add-strip [data-mode="${mode}"] ${sel}`); await ap.waitForTimeout(300); };
    await pick('motion', 'animMotion', '[data-v="bounce"]');
    const mo = await ap.evaluate(() => [document.getElementById('mrMotion').value, document.querySelector('.add-strip [data-mode="animMotion"] [data-v="bounce"]').classList.contains('on')]);
    await pick('ease', 'animEase', '[data-v="inout"]');
    const ea = await ap.evaluate(() => [window.__anim.get('ease'), document.querySelector('.add-strip [data-mode="animEase"] [data-v="inout"]').classList.contains('on')]);
    await pick('fx', 'animFx', '[data-v="shimmer"]');
    const fx = await ap.evaluate(() => [window.__anim.get('fx'), document.querySelector('.add-strip [data-mode="animFx"] [data-v="shimmer"]').classList.contains('on')]);
    if (mo.join() !== 'bounce,true' || ea.join() !== 'inout,true' || fx.join() !== 'shimmer,true') throw new Error('presets: ' + JSON.stringify({ mo, ea, fx }));
    // play and pause from the bar
    await ap.click('#abPlay');
    const playing = await ap.evaluate(() => document.getElementById('abPlay').getAttribute('aria-label'));
    await ap.click('#abPlay');
    if (playing !== 'Pause') throw new Error('play from the bar said ' + playing);
    // Export: the six ways out, and the scene file is written
    await ap.click('.ab-chip[data-anim="export"]');
    const ex = await tiles();
    const [dl] = await Promise.all([ap.waitForEvent('download', { timeout: 30000 }), ap.click('.add-strip [data-mode="animExport"] [aria-label="Scene file"]')]);
    if (ex !== 'Video,GIF,Animated SVG,Scene file,Copy link,Copy embed code' || !/\.tvfs$/.test(dl.suggestedFilename())) throw new Error('export: ' + ex + ' ' + dl.suggestedFilename());
    // PATH, PHYSICS, TIMING AND ADVANCED (Tom: "1 2 3 4 5"): tiles and dials for what was left on the old bar, which no
    // chip opens any more; a key's tile is its pose
    const pose = await ap.evaluate(() => { document.querySelector('.ab-chip[data-anim="keys"]').click();
      const p = document.querySelector('.add-strip [data-mode="animKeys"] [data-key="0"] path'); return p ? p.getAttribute('d').split('L').length : 0; });
    const shown = () => ap.evaluate(() => [...document.querySelectorAll('#animBar .ab-chip')].filter(c => c.offsetParent).map(c => c.textContent).join());
    const chips = await shown();
    if (chips !== 'Keys,Motion,Path,Physics,Ease,Timing,Effect,Export,Shape,Advanced,Exit' || !(pose > 12)) throw new Error('chips and a key\'s pose: ' + chips + ' ' + pose);
    // A KEY IS MOVED IN TIME BY ITS DIAL (Tom: "1 2 3 4 5 6", the fifth): standing on the second key of three, the
    // Keys chip's dial puts it at another time, and the morph is still standing on it
    await ap.click('.add-strip [data-mode="animKeys"] [aria-label="Key 2"]');
    await ap.waitForTimeout(200);
    const kt0 = await ap.evaluate(() => document.getElementById('morphTVal').textContent);
    await ap.evaluate(() => { const r = document.querySelector('#abDials input[aria-label="this key\'s time"]'); r.value = 300; r.dispatchEvent(new Event('input')); });
    await ap.waitForTimeout(300);
    const kt = await ap.evaluate(() => [document.getElementById('morphTVal').textContent, document.querySelector('.add-strip [data-mode="animKeys"] [data-key="1"]').classList.contains('on')].join());
    if (kt0 === '0.300' || kt !== '0.300,true') throw new Error('a key retimed by its dial: ' + kt0 + ' -> ' + kt);
    // ONE SHAPE'S OWN SETTINGS (the first): the Shape chip takes every live shape when none is selected; a tile sets
    // what the morph's own panel holds, which stays shut until its tile asks for it
    await ap.evaluate(() => window.__box.select([]));
    await ap.click('.ab-chip[data-anim="shape"]');
    await ap.waitForTimeout(300);
    await ap.click('.add-strip [data-mode="animShape"] [data-rate="2"]');
    await ap.click('.add-strip [data-mode="animShape"] [data-spin="-1"]');
    await ap.waitForTimeout(300);
    const sh0 = await ap.evaluate(() => [document.getElementById('mrRate').value, document.getElementById('mrSpin').value, document.querySelector('.add-strip [data-mode="animShape"] [data-rate="2"]').classList.contains('on'),
      document.querySelectorAll('#abDials input').length, document.getElementById('morphRunTool').classList.contains('open')].join());
    await ap.click('.add-strip [data-mode="animShape"] [data-act="all"]');
    await ap.waitForTimeout(300);
    const sh1 = await ap.evaluate(() => document.getElementById('morphRunTool').classList.contains('open'));
    await ap.click('.add-strip [data-mode="animShape"] [data-act="all"]');
    await ap.click('.add-strip [data-mode="animShape"] [data-rate="1"]');
    await ap.click('.add-strip [data-mode="animShape"] [data-spin="0"]');
    await ap.waitForTimeout(300);
    const sh2 = await ap.evaluate(() => document.getElementById('morphRunTool').classList.contains('open'));
    if (sh0 !== '2,-1,true,2,false' || !sh1 || sh2) throw new Error("one shape's settings: " + JSON.stringify({ sh0, sh1, sh2 }));
    await pick('path', 'animPath', '[data-tr="echoes"]');
    await ap.click('.add-strip [data-mode="animPath"] [data-pm="back"]');
    const dial = async (name, v) => { await ap.evaluate(([n, v]) => { const r = document.querySelector(`#abDials input[aria-label="${n}"]`); r.value = v; r.dispatchEvent(new Event('input')); }, [name, v]); };
    await dial('trail length', 80);
    const pa = await ap.evaluate(() => [window.__anim.get('trail'), window.__anim.get('pathMode'), window.__anim.get('trailLen'),
      document.querySelector('.add-strip [data-mode="animPath"] [data-tr="echoes"]').classList.contains('on')].join());
    await ap.click('.add-strip [data-mode="animPath"] [data-act="draw"]'); // armed: the morph plays, and a line drawn is its path
    await ap.waitForTimeout(200);
    const cvb = await ap.locator('#cv').boundingBox();
    await ap.mouse.move(cvb.x + 300, cvb.y + 150); await ap.mouse.down();
    await ap.mouse.move(cvb.x + 600, cvb.y + 200, { steps: 8 }); await ap.mouse.move(cvb.x + 900, cvb.y + 150, { steps: 8 }); await ap.mouse.up();
    await ap.waitForTimeout(400);
    const drawn = await ap.evaluate(() => !!document.querySelector('#mrPath') && window.__morph && window.__morph.runs ? window.__morph.runs().some(r => r.path) : null);
    await ap.evaluate(() => { if (document.getElementById('abPlay').getAttribute('aria-label') === 'Pause') document.getElementById('abPlay').click(); });
    await pick('physics', 'animPhysics', '[data-g="400"]');
    await ap.click('.add-strip [data-mode="animPhysics"] [data-w="-50"]');
    await ap.waitForTimeout(200);
    const ph = await ap.evaluate(() => [window.__anim.get('gravity'), window.__anim.get('wind'),
      document.querySelector('.add-strip [data-mode="animPhysics"] [data-w="-50"]').classList.contains('on'), document.querySelectorAll('#abDials input').length].join());
    await pick('timing', 'animTiming', '[data-loop="2"]');
    await ap.click('.add-strip [data-mode="animTiming"] [data-hold="50"]');
    const ti = await ap.evaluate(() => [window.__anim.get('loop'), window.__anim.get('hold'),
      document.querySelector('.add-strip [data-mode="animTiming"] [data-loop="2"]').classList.contains('on')].join());
    await pick('adv', 'animAdv', '[data-fps="60"]');
    await ap.click('.add-strip [data-mode="animAdv"] [data-act="onion"]');
    const ad = await ap.evaluate(() => [window.__anim.get('fps'), window.__anim.get('onion'), document.getElementById('shapeBar').getBoundingClientRect().height < 1].join());
    if (pa !== 'echoes,back,80,true' || ph !== '400,-50,true,2' || ti !== '2,50,true' || ad !== '60,true,true' || drawn === false)
      throw new Error('path, physics, timing, advanced: ' + JSON.stringify({ pa, drawn, ph, ti, ad }));
    // THE ANIMATION'S BAR GOES WITH ITS STRIP (15 Nov 2026, Tom: "Morph bar does not close when footer closes or
    // changes"): the strip turned to Fill takes the bar away and gives the canvas its room, the strip closed leaves
    // it away, and Animate brings both back. (The canvas no longer gains room: since 1 Dec it runs under the foot while a
    // morph is live, THE DRAWING RUNS UNDER THE FOOT WHILE A MORPH IS LIVE TOO, so its foot stays at the window's.)
    const barAt = () => ap.evaluate(() => [String(window.__strip.mode), getComputedStyle(document.getElementById('animBar')).display,
      Math.round(document.getElementById('cv').getBoundingClientRect().bottom)]);
    const b0 = await barAt();
    await ap.click('#bStyle');
    await ap.waitForTimeout(500);
    const b1 = await barAt();
    await ap.click('#bStyle');
    await ap.waitForTimeout(500);
    const b2 = await barAt();
    await ap.click('#bMorphOpen');
    await ap.waitForTimeout(500);
    const b3 = await barAt();
    if (b0[1] !== 'flex' || b1[0] !== 'fill' || b1[1] !== 'none' || b1[2] !== b0[2] || b2[0] !== 'null' || b2[1] !== 'none' || b3[0] !== 'animKeys' || b3[1] !== 'flex' || b3[2] !== b0[2])
      throw new Error('the bar and its strip: ' + JSON.stringify({ b0, b1, b2, b3 }));
    const more = true;
    await ap.click('#abExit');
    await ap.waitForTimeout(500);
    const end = await ap.evaluate(() => ({ live: document.body.classList.contains('morphing'), mode: window.__strip.mode, bar: getComputedStyle(document.getElementById('animBar')).display }));
    if (!more || end.live || (end.mode && end.mode.startsWith('anim')) || end.bar !== 'none') throw new Error('More and Exit: ' + JSON.stringify({ more, end }));
    // THE TIME SLIDER HAS THE TOP ROW TO ITSELF, AND THE CHIPS ARE A RING (15 Nov 2026): on a wide screen the slider is
    // on a row with only its play button and its reading ("the time slide and connected button need to be on their own
    // row"), centred and 640px wide, every chip is as wide as the widest and all eleven show in a row; on
    // a phone the slider is the bar's width, and the chips are a ring that wraps: not all show, and a drag turns it
    const lay = pg => pg.evaluate(() => { const s = document.getElementById('morphT').getBoundingClientRect(), row = document.getElementById('abT').getBoundingClientRect();
      const chips = [...document.querySelectorAll('#abChips .ab-chip')], seen = chips.filter(b => b.style.display !== 'none');
      return { w: Math.round(s.width), mid: Math.round(s.left + s.width / 2), alone: [...document.getElementById('abT').children].map(e => e.id).join() === 'abPlay,morphT,morphTVal,morphTickList' && document.getElementById('abRow').children.length === 1 && row.bottom <= document.getElementById('abRow').getBoundingClientRect().top + 1,
        widths: [...new Set(chips.map(b => b.offsetWidth).filter(Boolean))].length, widest: Math.max(...chips.map(b => b.scrollWidth)) <= chips[0].offsetWidth, seen: seen.map(b => b.textContent).join(),
        // THE CHIPS ARE GLYPHS (1 Dec 2026): each a picture with its word kept unseen, the chip in the middle of the ring,
        // and a press on the bar beside its buttons landing on something that is not the bar's
        glyphs: chips.every(b => b.querySelector('svg') && b.getAttribute('aria-label') === b.textContent && b.querySelector('.cap').offsetWidth <= 1),
        centre: seen.map(b => [Math.abs(b.getBoundingClientRect().left + b.offsetWidth / 2 - innerWidth / 2), b.textContent]).sort((p, q) => p[0] - q[0])[0][1],
        through: (e => !!e && !e.closest('#animBar'))(document.elementFromPoint(3, row.top + row.height / 2)) }; });
    const wide = await (async () => { await ap.evaluate(() => { window.__box.select([0, 1]); document.getElementById('bMorphLive').click(); }); await ap.waitForTimeout(700);
      const r = await lay(ap); await ap.click('#abExit'); await ap.waitForTimeout(400); return r; })();
    if (wide.w !== 640 || Math.abs(wide.mid - 640) > 6 || !wide.alone || wide.widths !== 1 || !wide.widest || !wide.glyphs || !wide.through || wide.seen !== 'Keys,Motion,Path,Physics,Ease,Timing,Effect,Export,Shape,Advanced,Exit')
      throw new Error('the bar on a wide screen: ' + JSON.stringify(wide));
    const pc = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true });
    const pp = await pc.newPage();
    pp.on('pageerror', e => failures.push(`[animation bar, phone] ${e.message}`));
    await pp.route(/fonts\.g/, r => r.abort());
    await pp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await pp.waitForSelector('#bUndo', { state: 'attached', timeout: 60000 });
    await pp.setInputFiles('#fLoad', { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
    await pp.waitForTimeout(1200);
    await pp.evaluate(() => { window.__box.select([0, 1]); document.getElementById('bMorphLive').click(); });
    await pp.waitForTimeout(700);
    const ph0 = await lay(pp);
    const rb = await pp.locator('#abChips').boundingBox();
    // (the drag starts on the chip in the middle: the bar between its chips is no longer the bar's to take)
    await pp.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2); await pp.mouse.down();
    await pp.mouse.move(rb.x + 20, rb.y + rb.height / 2, { steps: 8 }); await pp.mouse.up();
    await pp.waitForTimeout(900);
    const ph1 = await lay(pp);
    await pc.close();
    if (!(ph0.w >= 240 && ph0.w <= 390) || Math.abs(ph0.mid - 195) > 8 || !ph0.alone || ph0.widths !== 1 || !/^Keys/.test(ph0.seen) || ph1.centre === ph0.centre || !ph0.glyphs || !ph0.through)
      throw new Error("the bar on a phone: " + JSON.stringify({ ph0, ph1 }));
  } catch (e) {
    failures.push(`[animation bar] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the animation's bar and strip`);
  await ap.close();
}

/* A MORPH GOES WITH ITS SHAPE (26 Dec 2026, Tom: "fix the leftover morph bar next"). A live morph, still or playing, and then
   another drawing in its place: an svg opened, a .tvf, a new scene, or its shape deleted. The morph has ended, its bar and its
   keys are put away and the shape browser is back, with the new drawing's shapes in the middle of it. Deleted and undone, it is live again. And of two
   morphs, the one whose shape is still there goes on. */
T.current = 'a morph goes with its shape';
{
  const before = failures.length;
  const file = (n, c) => ({ name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100">${Array.from({ length: n }, (_, i) => `<path d="M${10 + 60 * i} 10h${20 + 8 * i}v${40 + 10 * (i % 3)}h-20Z" fill="${c}"/>`).join('')}</svg>`) });
  const gp = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  gp.on('pageerror', e => failures.push(`[a morph goes with its shape] ${e.message}`));
  await gp.route(/fonts\.g/, r => r.abort());
  const look = () => gp.evaluate(() => { const up = s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.height && getComputedStyle(e).visibility !== 'hidden'; }).length;
    const middle = () => { const R = [...document.querySelectorAll('#shapeScroller .shape-tile')].map(e => e.getBoundingClientRect()).filter(r => r.width); return R.length ? Math.round((Math.min(...R.map(r => r.left)) + Math.max(...R.map(r => r.right))) / 2 - innerWidth / 2) : 0; }; // how far the row stands off the middle
    const M = window.__box.morph(); return { shapes: window.__box.count(), morphs: M ? M.runs.length : 0, bar: up('#animBar') + up('.anim-tile'), live: document.body.classList.contains('morphing'), tiles: up('#shapeScroller .shape-tile'), off: middle() }; });
  const until = async (what, want) => { let got; for (let i = 0; i < 40; i++) { got = JSON.stringify(await look()); if (got === JSON.stringify(want)) return; await gp.waitForTimeout(100); } throw new Error(`${what}: ${got}, not ${JSON.stringify(want)}`); };
  const live = async (play, picks = [[0, 1, 2]]) => {
    await gp.setInputFiles('#fLoad', file(4, '#cc3333'));
    await until('four shapes', { shapes: 4, morphs: 0, bar: 0, live: false, tiles: 4, off: 0 });
    for (const pick of picks) await gp.evaluate(pick => { window.__box.select(pick); document.getElementById('bMorphLive').click(); }, pick);
    if (play) await gp.evaluate(() => window.__anim.press('play'));
    await gp.waitForFunction(n => document.body.classList.contains('morphing') && window.__box.morph().runs.length === n && document.getElementById('animBar').getBoundingClientRect().height > 0, picks.length, { timeout: 10000 });
    if (play && !await gp.evaluate(() => window.__box.morph().play)) throw new Error('the morph does not play');
  };
  const erase = pick => gp.evaluate(pick => { window.__box.select(pick); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true })); }, pick);
  const gone = (shapes, tiles = shapes) => ({ shapes, morphs: 0, bar: 0, live: false, tiles, off: 0 });
  try {
    await gp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await gp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await gp.waitForFunction(() => window.__box, null, { timeout: 60000 });
    await gp.setInputFiles('#fLoad', file(3, '#33cc33')); await until('three shapes', gone(3));
    const [dl] = await Promise.all([gp.waitForEvent('download', { timeout: 30000 }), gp.evaluate(() => document.getElementById('bSaveTvf').click())]), tvf = await readFile(await dl.path());
    for (const play of [false, true]) {
      const how = play ? 'over a morph that plays' : 'over a morph';
      await live(play); await gp.setInputFiles('#fLoad', file(3, '#33cc33')); await until('an svg opened ' + how, gone(3));
      await live(play); await gp.setInputFiles('#fLoadTvf', { name: 'a.tvf', mimeType: 'text/plain', buffer: tvf }); await until('a .tvf opened ' + how, gone(3));
    }
    await live(false);
    await gp.evaluate(() => document.getElementById('bNewScene').click()); await gp.waitForSelector('#confirmScrim.open', { timeout: 5000 }); await gp.evaluate(() => document.getElementById('confirmYes').click());
    await until('a new scene over a morph', gone(1));
    await live(false); await erase([0]);
    await until('its shape deleted', gone(1));
    await gp.evaluate(() => document.getElementById('bUndo').click());
    await gp.waitForFunction(() => window.__box.morph() && window.__box.morph().K === 3 && document.getElementById('animBar').getBoundingClientRect().height > 0, null, { timeout: 5000 }).catch(() => { throw new Error('deleted and undone, the morph is not live again'); });
    // all within one frame: the browser put away for the bar and shown again before the page sees either
    await gp.setInputFiles('#fLoad', file(4, '#cc3333')); await until('four shapes', { shapes: 4, morphs: 0, bar: 0, live: false, tiles: 4, off: 0 });
    const quick = await gp.evaluate(() => new Promise(done => {
      window.__box.select([0, 1, 2]); document.getElementById('bMorphLive').click();
      const go = k => requestAnimationFrame(() => {
        if (getComputedStyle(document.getElementById('shapeScroller')).display !== 'none') return k < 60 ? go(k + 1) : done(false);
        window.__box.select([0]); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true })); done(true);
      });
      go(0);
    }));
    if (!quick) throw new Error('the bar did not come up');
    await until('its shape deleted in the frame its bar came up', gone(1));
    await live(false, [[0, 1], [1, 2]]); // (the second pair's places, once the first is one shape)
    await erase([0]);
    await gp.waitForFunction(() => window.__box.count() === 1 && window.__box.morph() && window.__box.morph().runs.length === 1, null, { timeout: 5000 }).catch(async () => { throw new Error('one of two morphs deleted: ' + JSON.stringify(await look())); });
  } catch (e) {
    failures.push(`[a morph goes with its shape] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a morph ends when its shape is gone, and its bar with it`);
  await gp.close();
}

/* PUSHES THAT MOVE OVER TIME (26 Dec 2026, Tom: "work on pushes that move over time next"). An exact shape, live, is pulled by
   its leaves on one key: the morph stays exact, the corners that were not pulled do not move at any time, and what was pulled
   is half way there half way. It stands as it was after undo and redo, a reload, the player and the scene link; it is exact as
   it plays and has its leaves again when it stops; pulled between two keys it makes a key. A pushed shape beside the shape it
   was goes live as one shape and what was pushed. It all went by leaves: the corners rang, and a key was its 256 leaves. */
T.current = 'pushes over time';
{
  const before = failures.length, say = v => JSON.stringify(v).slice(0, 300);
  const lp = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  lp.on('pageerror', e => failures.push(`[pushes over time] ${e.message}`));
  await lp.route(/fonts\.g/, r => r.abort());
  const box = 'TVF 0 1 2\n#meta fill:#3366cc\n#meta exact:polygon\n#meta corners:-0.8 -0.25 0.8 -0.25 0.8 0.25 -0.8 0.25\n#meta radii:0 0 0.15 0\n';
  const up = async href => { await lp.goto('about:blank'); await lp.goto(href, { waitUntil: 'load' }); await lp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await lp.waitForFunction(() => !/scene=/.test(location.hash) && window.__box && window.__box.count()); await lp.waitForTimeout(400); };
  const open = async t => { await lp.setInputFiles('#fLoadTvf', { name: 'a.tvf', mimeType: 'text/plain', buffer: Buffer.from(t) }); await lp.waitForTimeout(500); };
  const pick = async a => { await lp.evaluate(a => window.__box.select(a), a); await lp.waitForTimeout(150); };
  const leaves = async () => { const b = await lp.evaluate(() => { const b = window.__box.button('bt-mode'), c = document.querySelector('#cv').getBoundingClientRect(); return b && [b.cx + c.left, b.cy + c.top]; }); if (!b) throw new Error('no switch'); await lp.mouse.click(...b); await lp.waitForTimeout(300); };
  const pull = async (a, c) => { const [A, C] = await lp.evaluate(([a, c]) => [window.__box.toPx(...a), window.__box.toPx(...c)], [a, c]); await lp.mouse.move(A.x, A.y); await lp.mouse.down(); await lp.mouse.move(C.x, C.y, { steps: 5 }); await lp.mouse.up(); await lp.waitForTimeout(250); };
  const press = async a => { await lp.evaluate(a => window.__anim.press(a), a); await lp.waitForTimeout(250); };
  const live = async () => { await lp.evaluate(() => document.getElementById('bMorphLive').click()); await lp.waitForTimeout(400); };
  const scene = () => lp.evaluate(() => JSON.parse(JSON.stringify(window.__box.tvfScene()))), morph = () => lp.evaluate(() => { const M = window.__box.morph(); return M && { K: M.K, exact: M.exact, lazy: M.lazy, n: M.leaves.length }; });
  const poses = () => lp.evaluate(() => [0, 0.25, 0.5, 1].map(t => window.__box.morphPoses(t).map(P => ({ x: [...P.x], y: [...P.y] }))[0]));
  const apart = (A, B) => Math.max(...A.map((P, i) => P.x.length !== B[i].x.length ? Infinity : Math.max(...P.x.map((v, j) => Math.hypot(v - B[i].x[j], P.y[j] - B[i].y[j])))));
  try {
    await up(new URL('draw.html', base).href);
    await open(box); await pick([0]); await live(); await press('addKey');
    if ((await morph()).K !== 2) throw new Error('a second key on a still: ' + say(await morph()));
    await pick([0]); await leaves(); await pull([0.3, -0.25], [0.3, -0.45]);
    let m = await morph(), d = await scene(), k = d.morphs[0].keys;
    if (!m.exact || m.lazy || m.n !== 256 || d.v !== 4 || !d.morphs[0].push || JSON.stringify(k[0]) !== '{}' || !k[1].p || k[1].p.length !== 1 || k[1].x || k[1].p[0].length > 200) throw new Error('pulled on key 2: ' + say(m) + ' ' + say(d.morphs));
    const P = await poses(), low = P.map(p => Math.min(...p.y));
    for (const [x, y] of [[-0.8, -0.25], [-0.8, 0.25]]) if (P.some(p => !p.x.some((v, i) => Math.hypot(v - x, p.y[i] - y) < 1e-7))) throw new Error('the corner at ' + x + ',' + y + ' moved');
    if (!(low[0] > -0.2501 && low[3] < -0.35 && low.every((v, i) => Math.abs(v - low[0] - [0, 0.25, 0.5, 1][i] * (low[3] - low[0])) < 1e-6))) throw new Error('the pull does not go from the one key to the other: ' + low);
    // as it plays, and when it stops
    await press('play'); await lp.waitForTimeout(200); if (!(await morph()).lazy) throw new Error('it plays by its leaves');
    await press('play'); if ((await morph()).lazy) throw new Error('stopped, its leaves are gone'); await lp.evaluate(() => window.__box.seek(1));
    // a second pull there, undone and done again
    await pull([-0.3, 0.25], [-0.3, 0.4]); const Q = await poses(); if ((await scene()).morphs[0].keys[1].p.length !== 2) throw new Error('a second pull: ' + say((await scene()).morphs));
    await lp.keyboard.press('Control+z'); await lp.waitForTimeout(300); if (apart(P, await poses()) > 1e-6) throw new Error('undone, it is not as it was');
    await lp.keyboard.press('Control+Shift+z'); await lp.waitForTimeout(300); if (apart(Q, await poses()) > 1e-6) throw new Error('done again, it is not as it was');
    // the player, the svg, the link, a reload
    d = await scene(); await lp.addScriptTag({ url: new URL('player/tvf-player.js', base).href });
    const R = await lp.evaluate(d => { const S = TVFPlayer.load(d); return [0, 0.25, 0.5, 1].map(t => { const P = TVFPlayer.poses(S, t)[0]; return { x: [...P.x], y: [...P.y] }; }); }, d);
    if (apart(Q, R) > 1e-6) throw new Error('the player poses it ' + apart(Q, R) + ' away');
    const size = JSON.stringify(d).length, out = await lp.evaluate(async () => ({ svg: window.__box.morphSvg({}).length, link: (await window.__sceneShare()).link }));
    if (size > 3500 || out.svg > 120000) throw new Error('the scene file is ' + size + ' bytes, the svg ' + out.svg);
    await lp.waitForTimeout(1200); await lp.reload(); await lp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await lp.waitForTimeout(700);
    if (apart(Q, await poses()) > 1e-6 || !(await scene()).morphs[0].push) throw new Error('a reload changed it');
    // a pull half way there
    await lp.evaluate(() => window.__box.seek(0.5)); await pick([0]); if ((await morph()).lazy) await leaves();
    await pull([-0.5, -0.25], [-0.5, -0.1]); k = (await scene()).morphs[0].keys;
    if (k.length !== 3 || !k[1].p || JSON.stringify(k[0]) !== '{}') throw new Error('a pull between two keys: ' + say(k));
    // the link opens as it plays
    const near = async want => { const got = await poses(), box = p => [Math.min(...p.x), Math.max(...p.x), Math.min(...p.y), Math.max(...p.y)], s = p => (box(p)[3] - box(p)[2]) / (box(p)[1] - box(p)[0]); return Math.max(...want.map((p, i) => Math.abs(s(p) - s(got[i])))); };
    await up(out.link); await lp.waitForSelector('#confirmScrim.open', { timeout: 5000 }); await lp.evaluate(() => document.getElementById('confirmYes').click()); // (over the drawing that was here)
    await lp.waitForFunction(() => window.__box.morph() && window.__box.morph().K === 2, null, { timeout: 15000 }); await lp.waitForTimeout(300); m = await morph();
    if (!m.exact || m.K !== 2 || await near(Q) > 1e-3) throw new Error('the scene link: ' + say(m) + ' ' + await near(Q));
    // a shape and its pushed copy
    await press('exit'); await open(box + '\n' + box); await pick([1]); await leaves(); await pull([0.3, -0.25], [0.3, -0.45]);
    await pick([0, 1]); await live(); m = await morph(); d = await scene();
    if (!m.exact || m.K !== 2 || !d.morphs[0].push || JSON.stringify(d).length > 2500) throw new Error('a shape and its pushed copy: ' + say(m) + ', ' + JSON.stringify(d).length + ' bytes');
    const low2 = (await poses()).map(p => Math.min(...p.y)); if (Math.max(...low.map((v, i) => Math.abs(v - low2[i]))) > 1e-6) throw new Error('its pull goes elsewhere: ' + low2 + ' was ' + low);
  } catch (e) {
    failures.push(`[pushes over time] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} pushes that move over time: the shape stays exact, and what was pulled goes from key to key`);
  await lp.close();
}

/* THE FEWEST FRAMES (26 Dec 2026, Tom: "yes" to smaller animated svgs). The animated svg of a square going straight to a taller one is
   its two shapes, and so is it eased, the ease told; a corner that is not rounded is one point. Three keys on a ring, a shape on an
   orbit that turns and is seen for a part of the loop only, and one that spins: the browser plays each file, stopped at
   nine times, and every outline is where the page poses it, to a two-hundredth of the drawing, and shown when it is. A count
   of frames asked for is written whole.
   A LOOP IS A FEW WAVES (26 Dec 2026, Tom: "yes, work on loops next"). Three keys and more on a ring, even, eased and held, and starting
   elsewhere, are waves summed on an outline or a few: where the page has them in the first loop and a thousand in, and with
   nothing playing the first frame, every sum starting from nothing. */
T.current = 'the fewest frames';
{
  const before = failures.length, say = JSON.stringify, zlib = await import('node:zlib');
  const fp = await browser.newPage({ viewport: { width: 1000, height: 700 } }), vp = await browser.newPage({ viewport: { width: 1000, height: 1000 } });
  fp.on('pageerror', e => failures.push(`[the fewest frames] ${e.message}`));
  await fp.route(/fonts\.g/, r => r.abort());
  let opened = 0; // (each scene has a name of its own to wait for: the page has the one before back from its autosave first, live)
  const go = async d => { const name = 'frames ' + ++opened; await fp.goto('about:blank'); await fp.goto(new URL('draw.html', base).href + '#scene=z' + zlib.deflateRawSync(Buffer.from(say(Object.assign({ v: 1, name, play: false, loop: 2, exact: true, ease: 'linear' }, d)))).toString('base64url'), { waitUntil: 'load' });
    await fp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 }); await fp.waitForFunction(name => window.__lab && window.__lab.state.svgName === 'example · ' + name && window.__box.morph(), name, { timeout: 15000 }); await fp.waitForTimeout(400); };
  const svgOf = (...ds) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">${ds.map((d, i) => `<path d="${d}" fill="${['#336699', '#336699', '#cc5533', '#cc5533'][i % 4]}"/>`).join('')}</svg>`;
  const A = 'M40 40H140V140H40Z', B = 'M200 60H280V260H200Z', C = 'M320 40L380 120L300 160Z';
  const file = o => fp.evaluate(o => window.__box.morphSvg(o || {}), o), lists = (svg, name) => [...svg.matchAll(new RegExp('attributeName="' + name + '"[^>]*values="([^"]*)"', 'g'))].map(m => m[1].split(';'));
  // how far each outline's box is from the page's, in shares of the drawing, and whether it is shown when it is: the page's
  // drawing is laid on the file's by the boxes of the whole loop, a scale and a shift
  const plays = async (svg, bounce, loops = 0) => {
    await vp.setContent(`<style>body{margin:0}svg{width:1000px;height:1000px;display:block}</style>${svg}`);
    const T = [0.03, 0.14, 0.27, 0.38, 0.49, 0.61, 0.72, 0.83, 0.94], dur = +/dur="([\d.]+)s"/.exec(svg)[1];
    const page = await fp.evaluate(T => T.map(t => { window.__box.seek(t); const M = window.__box.morph(); return window.__box.morphPoses(t).map((P, i) => [Math.min(...P.x), Math.max(...P.x), -Math.max(...P.y), -Math.min(...P.y), M.runs[i].fade]); }), T); // (the page's y goes up)
    const seen = await vp.evaluate(([T, dur, loops]) => { const s = document.querySelector('svg'); s.pauseAnimations(); return T.map(t => { s.setCurrentTime((loops + t) * dur); return [...s.querySelectorAll('path')].filter(p => p.querySelector('title')).map(p => { const L = p.getTotalLength(), M = p.getScreenCTM(), Q = Array.from({ length: 500 }, (_, i) => p.getPointAtLength(L * i / 500).matrixTransform(M)), X = Q.map(q => q.x), Y = Q.map(q => q.y); return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y), +getComputedStyle(p).opacity]; }); }); }, [bounce ? T.map(t => t / 2) : T, dur, loops]);
    const all = (Q, k, f) => f(...Q.flat().map(q => q[k])), W = Q => all(Q, 1, Math.max) - all(Q, 0, Math.min), k = W(seen) / W(page), x = all(seen, 0, Math.min) - k * all(page, 0, Math.min), y = all(seen, 2, Math.min) - k * all(page, 2, Math.min);
    let far = 0, shown = 0;
    page.forEach((P, i) => P.forEach((p, j) => { const q = seen[i][j]; p.slice(0, 4).forEach((v, n) => { far = Math.max(far, Math.abs((n < 2 ? x : y) + k * v - q[n]) / (k * W(page))); }); shown = Math.max(shown, Math.abs(p[4] - q[4])); }));
    return { far, shown, shapes: page[0].length === seen[0].length };
  };
  const held = async (what, bounce, loops) => { const svg = await file(), r = await plays(svg, bounce, loops); if (!r.shapes || r.far > 0.005 || r.shown > 0.03) throw new Error(what + ' does not play as the page has it: ' + say(r)); return svg; };
  try {
    await go({ svg: svgOf(A, B), morphs: [[0, 1]] });
    let svg = await held('a straight morph', true), d = lists(svg, 'd');
    if (d.length !== 1 || d[0].length !== 3 || d[0][0] !== d[0][2] || /[cs]/i.test(d[0][0]) || svg.length > 1500) throw new Error('two squares are ' + svg.length + ' bytes: ' + say(d).slice(0, 200));
    if ((d = lists(await file({ frames: 24 }), 'd'))[0].length !== 47) throw new Error('24 frames asked for are ' + d[0].length);
    await go({ svg: svgOf(A, B), morphs: [[0, 1]], ease: 'inout', hold: 0.2 });
    svg = await held('an eased morph', true); d = lists(svg, 'd');
    if (d[0].length > 7 || !/calcMode="spline"[^>]*keySplines=/.test(svg) || svg.length > 2000) throw new Error('eased, two squares are ' + d[0].length + ' frames and ' + svg.length + ' bytes');
    const D = 'M60 200Q140 160 160 240T40 280Z';
    for (const [what, o, most] of [['three keys', { morphs: [[0, 1, 2]] }, 2500], ['three keys, eased and held', { morphs: [[0, 1, 2]], ease: 'inout', hold: 0.2 }, 4500],
      ['three keys starting elsewhere', { morphs: [{ keys: [0, 1, 2], phase: 0.3 }] }, 2500], ['four keys', { morphs: [[0, 1, 2, 3]] }, 5500]]) {
      await go(Object.assign({ svg: svgOf(A, B, C, D) }, o));
      svg = await held(what, false); await held(what + ', a thousand loops in,', false, 1000);
      const sums = [...svg.matchAll(/attributeName="d" additive="sum"[^>]*values="([^"]*)"/g)].map(m => m[1].split(';'));
      if (sums.length < 2 || svg.length > most) throw new Error(`${what} are ${sums.length} sums and ${svg.length} bytes`);
      if (sums.some(q => q[0] !== q[q.length - 1] || /[1-9]/.test(q[0]))) throw new Error(`${what}: a sum starts from something, ${sums.map(q => q[0])}`);
    }
    await go({ svg: svgOf(A, B, C, 'M20 220H70V270H20Z'), morphs: [{ keys: [0], path: 'M200 150m-120 0a120 80 0 1 0 240 0a120 80 0 1 0 -240 0', spin: 2, clip: { start: 0.21, len: 0.5, in: { kind: 'fade', len: 0.1 }, out: { kind: 'fade', len: 0.1 } } }, { keys: [2], spin: 1 }, { keys: [3, 1], clip: { start: 0.4, len: 0.35, show: 'during' } }] });
    svg = await held('an orbit, a spin and clips', false); d = lists(svg, 'd');
    if (svg.length > 12000 || !/type="rotate"/.test(svg)) throw new Error('an orbit, a spin and clips are ' + svg.length + ' bytes');
  } catch (e) {
    failures.push(`[the fewest frames] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} an animated svg is the fewest frames that draw it, and plays as the page has it`);
  await fp.close(); await vp.close();
}

await T.finish();
