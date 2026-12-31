// Smoke test, part "editor": the editor's walk (the page loads, drags, a stroke and a line, every toolbar button), a crowded import
// converted on touch, and the panel's group button and menu switch.
//
//   node tests/editor.mjs            this part alone (QUICK=1, ONLY='a|b', BASE_URL and SETTLE_MS as for npm test)
//   npm test                         every part, by tests/smoke.mjs
//
// Cut from tests/smoke.mjs (12 Nov 2026) as it stood: the checks and their comments are unchanged. What every
// part needs (the server, the browser, step, the failures and how a run ends) is tests/harness.mjs.

import { begin, SETTLE_MS, SKIP, readFile } from './harness.mjs';

const T = await begin('editor');
const { base, browser, page, failures, step, drag } = T;

try {
  await page.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
  await page.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
  await page.waitForTimeout(1500);
  console.log('page loaded');

  /* The #tvf= shape link (see "THE SHAPE DEEP LINK" in draw.html). Built here
     in the plain 'r' encoding, a 24-leaf circle named "smoke ring", and set on
     the open page so it arrives by hashchange, the path a second "edit" click
     in the gallery takes. It must paste, report it, and scrub the fragment. */
  await step('shape link (#tvf=)', async () => {
    const out = [], uv = v => { while (v >= 128) { out.push((v % 128) | 128); v = Math.floor(v / 128); } out.push(v); };
    const zz = v => uv(v < 0 ? -2 * v - 1 : 2 * v), Q = 8192, N = 24, name = 'smoke ring';
    out.push(1); uv(Q); uv(1); out.push(2); uv(name.length); for (const c of Buffer.from(name)) out.push(c);
    uv(N);
    for (const f of [Math.cos, Math.sin]) {
      let prev = 0;
      for (let j = 0; j < N; j++) { const v = Math.round(0.5 * f(2 * Math.PI * j / N) * Q); zz(v - prev); prev = v; }
    }
    const code = 'r' + Buffer.from(out).toString('base64url');
    const decoded = await page.evaluate(c => window.decodeShapeLink(c).then(d => [d.name, d.curves.length, d.curves[0].x.length, d.curves[0].x[0]]), code);
    if (decoded.join() !== 'smoke ring,1,24,0.5') throw new Error('decoded as ' + decoded.join());
    await page.evaluate(c => { location.hash = 'tvf=' + c; }, code);
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => [location.hash, document.getElementById('status').textContent]);
    if (r[0]) throw new Error('fragment not scrubbed: ' + r[0]);
    if (!/opened .smoke ring. . 1 shape from the link/.test(r[1])) throw new Error('status: ' + r[1]);
  });

  /* The shapes panel draws its hundred tiles when it is first opened, not as the page starts (12 Nov 2026, the
     tiles were nearly all that panel's start-up cost): none before the press, all of them after it, and a pick
     from the grid still adds its shape. */
  /* The foot is shown and hidden by a button in the upper left, and a strip tile's name is over its picture (1 Dec 2026,
     Tom: "On the bottom toolbar, show name above icon, not belo. Show button in upper left to show hide"). */
  await step('the foot: a click on the empty drawing puts it away and brings it back, and a tile says its name only in the popup', async () => {
    await page.evaluate(() => window.__strip.open('grid'));
    await page.waitForFunction(() => document.querySelector('.add-strip .controls[data-mode="grid"] .anim-tile .cap'));
    const at = await page.evaluate(() => { const t = document.querySelector('.add-strip .controls[data-mode="grid"] .anim-tile'), c = t.querySelector('.cap').getBoundingClientRect(), g = t.querySelector('svg').getBoundingClientRect(); return { cap: c.bottom, glyph: g.top, w: innerWidth }; });
    // (the same day, later: "Only show text on the icons tooltip popup": the word is not on the tile at all; its name
    // comes in the popup over it)
    const face = await page.evaluate(() => { const t = document.querySelector('.add-strip .controls[data-mode="grid"] .anim-tile'), c = t.querySelector('.cap').getBoundingClientRect(); return { w: c.width, h: c.height, text: t.querySelector('.cap').textContent }; });
    if (face.w > 1.5 || face.h > 1.5 || !face.text) throw new Error('a tile still shows its word on its face: ' + JSON.stringify(face));
    await page.hover('.add-strip .controls[data-mode="grid"] .anim-tile');
    const tip = await page.evaluate(() => window.__buttonName());
    if (!tip || !tip.name) throw new Error('a tile pointed at says no name: ' + JSON.stringify(tip));
    await page.mouse.move(640, 300);
    // no plate behind the foot, and a ring of more tiles than fit goes out to both ends of the strip ("Remove the
    // background from the footer. The footer should use the full width, it is being clipped.")
    await page.evaluate(() => window.__strip.open('fill'));
    await page.waitForFunction(() => document.querySelectorAll('.add-strip .controls.on > .icon-btn').length > 20);
    const span = await page.evaluate(() => { const xs = [...document.querySelectorAll('.add-strip .controls.on > .icon-btn')].filter(b => b.style.display !== 'none').map(b => b.getBoundingClientRect()).filter(r => r.width > 0);
      return { left: Math.min(...xs.map(r => r.left)) / innerWidth, right: Math.max(...xs.map(r => r.right)) / innerWidth,
        bg: getComputedStyle(document.getElementById('addStrip')).backgroundColor, bg2: getComputedStyle(document.getElementById('shapeScroller')).backgroundColor }; });
    if (!(span.left < 0.06 && span.right > 0.94)) throw new Error('the ring stops short of the strip\'s ends: ' + JSON.stringify(span));
    if (!/rgba\(0, 0, 0, 0\)|transparent/.test(span.bg) || !/rgba\(0, 0, 0, 0\)|transparent/.test(span.bg2)) throw new Error('the foot has a plate: ' + JSON.stringify(span));
    await page.evaluate(() => window.__strip.open('grid'));
    // (6 Dec 2026: the button in the upper left is gone; a click on the empty drawing puts the foot away and the next brings it back)
    if (await page.evaluate(() => !!document.getElementById('bFoot'))) throw new Error("the foot's button is back");
    // (22 Dec 2026, Tom: "bottom toolbar in the main view should be on top on the second toolbar row. however, keep the default symbols
    // bottom toolbar on the bottom"): a tool's strip stands right under the top bar and the drawing's shapes keep the foot, shown
    // at once; the library of shapes is still the foot's. The click puts both rows away and the next brings both back
    // (the same day: "clicking the background should also toggle the 2nd toolbar on top, with the bottom toolbar"), as does a top-bar button.
    const place = () => page.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(), b = document.querySelector('.topbar').getBoundingClientRect();
      return { under: Math.round(r('addStrip').top - b.bottom), foot: Math.round(innerHeight - r('addStrip').bottom), scroller: getComputedStyle(document.getElementById('shapeScroller')).visibility, scrollerFoot: Math.round(innerHeight - r('shapeScroller').bottom) }; });
    const pl = await place(); if (Math.abs(pl.under) > 1 || pl.scroller !== 'visible' || pl.scrollerFoot !== 0) throw new Error("a tool's strip is not the second row over the shapes' foot: " + JSON.stringify(pl));
    const shown = () => page.evaluate(() => ({ off: window.__foot.off, strip: getComputedStyle(document.getElementById('addStrip')).display, shapes: getComputedStyle(document.getElementById('shapeScroller')).display }));
    const tiles = async () => { await page.waitForTimeout(300); return page.evaluate(() => [...document.querySelectorAll('.add-strip > .controls.on > *')].map(t => Math.round(t.getBoundingClientRect().left)).join()); }, was = await tiles();
    const empty = await page.evaluate(() => { const cv = document.querySelector('canvas'), r = cv.getBoundingClientRect(); return { x: r.left + 6, y: r.top + r.height * 0.4 }; });
    await page.mouse.click(empty.x, empty.y);
    let st = await shown(); if (!st.off || st.shapes !== 'none' || st.strip !== 'none') throw new Error('a click on the empty drawing did not put both rows away: ' + JSON.stringify(st));
    await page.mouse.click(empty.x, empty.y);
    st = await shown(); if (st.off || st.shapes === 'none' || st.strip === 'none') throw new Error('a second click did not bring both rows back: ' + JSON.stringify(st));
    const back = await tiles(); if (back !== was) throw new Error('the row came back laid out otherwise: ' + was + ' / ' + back);
    await page.mouse.click(empty.x, empty.y);
    await page.click('#bStyle');                                 // a top-bar button brings both rows back
    st = await shown(); if (st.off || st.strip === 'none' || st.shapes === 'none') throw new Error("a tool's button with the rows away: " + JSON.stringify(st));
    await page.evaluate(() => { window.__strip.open(null); try { localStorage.removeItem('tangent.footOffV1'); } catch (_) {} });
  });
  /* The top bar's buttons say their names (13 Nov 2026, Tom: "The header buttons should show button title"): under
     the button while the mouse is over it, gone when it leaves. */
  await step('the header buttons say their names', async () => {
    const names = {};
    for (const id of ['bUndo', 'bAddStrip', 'bDraw', 'gearBtn']) {
      await page.hover('#' + id);
      names[id] = await page.evaluate(() => window.__buttonName());
    }
    const want = { bUndo: 'Undo', bAddStrip: 'Shapes', bDraw: 'Pencil', gearBtn: 'Settings' };
    for (const [id, name] of Object.entries(want))
      if (!names[id] || names[id].id !== id || names[id].name !== name) throw new Error(`over #${id} the name shown was ${JSON.stringify(names[id])}`);
    const unnamed = await page.evaluate(() => [...document.querySelectorAll('.topbar .icon-btn')].filter(b => b.offsetParent && !b.id).length);
    if (unnamed) throw new Error(unnamed + ' top-bar buttons have no id to name them by');
    await page.mouse.move(640, 500);
    if (await page.evaluate(() => window.__buttonName())) throw new Error('the name stayed after the mouse left the button');
    // and every button of the top bar and the edit view's bar has one (13 Nov 2026, Tom: "2 3 4": the edit bar too)
    const all = await page.evaluate(() => window.__buttonNames());
    const none = all.filter(([, n]) => !n).map(([id]) => id || '(no id)');
    if (all.length < 40 || none.length) throw new Error(all.length + ' buttons; without a name: ' + none.join(' '));
  });

  /* On a phone the top bar's chips are 52px (13 Nov 2026, Tom: "the tool bar buttons should be larger on mobile"),
     the corner pair with them, while the other bars' chips keep the touch size of 42. */
  await step('the top bar is finger-sized on a phone, and says its names to a finger', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const mp = await ctx.newPage();
    mp.on('pageerror', e => failures.push(`[phone] ${e.message}`));
    await mp.route(/fonts\.g/, r => r.abort());
    try {
      await mp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
      await mp.waitForSelector('#bAddStrip', { timeout: 60000 });
      const w = await mp.evaluate(() => Object.fromEntries(['bUndo', 'gearBtn'].map(id => [id, parseFloat(getComputedStyle(document.getElementById(id)).width)])));
      if (w.bUndo !== 52 || w.gearBtn !== 52) throw new Error('top bar chips on a phone: ' + JSON.stringify(w));
      const edit = await mp.evaluate(() => { const b = document.querySelector('.edit-bar .icon-btn'); return b ? parseFloat(getComputedStyle(b).width) : null; });
      if (edit !== null && edit !== 42) throw new Error('an edit bar chip on a phone is ' + edit + 'px, not 42');
      // a finger sees a button's name while it is held (13 Nov 2026), and the shapes panel's pictures are drawn
      // for a finger's tile, 42 not a mouse's 28 (Tom: "2 3 4")
      const cdp = await ctx.newCDPSession(mp);
      // the buttons that turn the strip lead the ring, which opens on them (13 Nov 2026, Tom: "I cant find the buttons on
      // top toolbar to toggle the bottom footerbar"). Since 27 Nov 2026 the bar is the ring read from one vantage (THE RING
      // READ FROM ONE VANTAGE): chips shrink with their distance from the focus, so the three drawn largest are Shapes, Draw, Fill
      const inView = await mp.evaluate(() => [...document.querySelectorAll('.topbar .controls > .icon-btn')].filter(b => b.style.display !== 'none')
        .map(b => [b.id, b.getBoundingClientRect()]).sort((a, b) => b[1].width - a[1].width).slice(0, 3).sort((a, b) => a[1].left - b[1].left).map(a => a[0]));
      if (inView.join() !== 'bAddStrip,bDraw,bArrows') throw new Error('a phone opens with ' + inView.join(' ') + ' largest');
      const at = await mp.evaluate(() => { const r = document.getElementById('bAddStrip').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] });
      await mp.waitForTimeout(150);
      const held = await mp.evaluate(() => window.__buttonName());
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      if (!held || held.name !== 'Shapes') throw new Error('a finger held on the shapes button was shown ' + JSON.stringify(held));
      // THE OTHER ROWS GO WHILE THE TOP BAR TURNS (22 Dec 2026, Tom: "when pannimh top toolbar  hide 2nd and bottom toolbars.   when
      // panning any toolbar, show the current butten with tooltiop with a new background color."): the tap above opened the
      // library, so both rows stand; a finger turning the bar hides them and marks the button at its focus and its name, in one
      // colour that is not the gold of a button that is on; let go, they come back and the mark goes. A turn of the library's
      // own row marks its tile and hides nothing
      const turn = async (sel, during) => {
        const p = await mp.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] });
        for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p[0] - 15 * k, y: p[1] }] });
        await mp.waitForTimeout(300); // (the chips' colours ease over 150 ms)
        const out = await mp.evaluate(during);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        return out;
      };
      const seen = () => {
        const up = s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; };
        const m = [...document.querySelectorAll('.icon-btn.at-focus, .shape-tile.at-focus')], tip = document.querySelector('.btn-name');
        const bg = e => getComputedStyle(e).backgroundColor;
        return { tool: up('.add-strip'), foot: up('#shapeScroller'), top: up('.topbar'), marks: m.length, inBar: !!m[0] && !!m[0].closest('.topbar'),
          one: !!m[0] && bg(m[0]) === bg(tip), gold: !!m[0] && bg(m[0]) === 'rgb(212, 160, 82)', name: window.__buttonName() };
      };
      await mp.waitForFunction(() => window.__strip.mode === 'add', null, { timeout: 10000 });
      const before = await mp.evaluate(seen);
      if (!before.tool || !before.foot || before.marks) throw new Error('before the bar was turned: ' + JSON.stringify(before));
      const tt = await turn('.topbar .controls', seen);
      if (tt.tool || tt.foot || !tt.top || tt.marks !== 1 || !tt.inBar || !tt.one || tt.gold || !tt.name) throw new Error('the top bar being turned: ' + JSON.stringify(tt));
      const back = () => mp.waitForFunction(() => !document.body.classList.contains('pan-top') && !document.querySelector('.at-focus:not(.btn-name)'), null, { timeout: 30000 }); // (a glide is counted in frames, and a slow machine's are long)
      await back();
      const after = await mp.evaluate(seen);
      if (!after.tool || !after.foot) throw new Error('the bar let go: ' + JSON.stringify(after));
      const lt = await turn('#addRing', seen);
      if (!lt.tool || !lt.foot || lt.marks !== 1 || lt.inBar || !lt.one || lt.gold || !lt.name) throw new Error("the library's row being turned: " + JSON.stringify(lt));
      await back();
      await mp.evaluate(() => window.__toolbarRing.focus(1)); // as the page opened
      await mp.evaluate(() => window.__strip.open(null)); // the lift was a tap, which opened the library
      // THE FOUR DRAWING TOOLS ARE ON THE BAR EVERYWHERE (6 Dec 2026, Tom: "move the four buttons into the main toolbar"): a
      // phone no longer holds them off for one Draw button whose strip listed them; each turns the strip to its own
      const dm = await mp.evaluate(() => ({ on: ['bDraw', 'bDrawShape', 'bArrows', 'bText'].filter(id => document.querySelector('.topbar .controls #' + id)).join(),
        menu: !!document.querySelector('.topbar .controls #bDrawMenu') }));
      if (dm.on !== 'bDraw,bDrawShape,bArrows,bText' || dm.menu) throw new Error('the phone\'s bar: ' + JSON.stringify(dm));
      await mp.evaluate(() => document.getElementById('bArrows').click());
      const d1 = await mp.evaluate(() => window.__strip.mode);
      await mp.evaluate(() => window.__strip.open(null));
      if (d1 !== 'arrows') throw new Error('Line on a phone turned the strip to ' + d1);
      // and a tile, pressed, says its title: what it is, or how to give it a name (a circle put in from the strip)
      await mp.evaluate(() => { document.getElementById('bAddStrip').click(); document.querySelector('#addRing .add-pick[data-shape="circle"]').click(); document.getElementById('bAddStrip').click(); });
      await mp.waitForFunction(() => document.querySelector('#shapeScroller .shape-tile[data-tip]'), null, { timeout: 10000 });
      await mp.evaluate(() => window.__box.select([])); // the new circle is selected, and its options would have the strip
      await mp.waitForFunction(() => window.__strip.mode !== 'select', null, { timeout: 10000 });
      const tile = await mp.evaluate(() => { const t = document.querySelector('#shapeScroller .shape-tile[data-tip]'); const r = t.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, t.dataset.tip]; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tile[0], y: tile[1] }] });
      await mp.waitForTimeout(150);
      const said = await mp.evaluate(() => window.__buttonName());
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      if (!said || said.name !== tile[2]) throw new Error('a tile pressed said ' + JSON.stringify(said) + ', its title is ' + tile[2]);
      // the selection's options come to the strip under the lock, which a phone starts with (13 Nov 2026): the lock
      // hides the box's handles, and the strip asked for those, so a tapped shape on a phone brought nothing
      // (a phone opens unlocked since 16 Nov 2026, "Lock is off by default", so the lock is put on for this)
      if (await mp.evaluate(() => document.getElementById('bLock').getAttribute('aria-pressed')) !== 'false') throw new Error('a phone opened locked');
      await mp.evaluate(() => document.getElementById('bLock').click());
      await mp.evaluate(() => window.__box.select([0]));
      await mp.waitForFunction(() => window.__strip.mode === 'select', null, { timeout: 10000 }).catch(() => {});
      const sel = await mp.evaluate(() => ({ locked: document.getElementById('bLock').getAttribute('aria-pressed'), mode: window.__strip.mode,
        on: [...document.querySelectorAll('.add-strip [data-mode="select"] .sel-btn')].filter(t => !t.disabled).map(t => t.getAttribute('aria-label')),
        // the exact / leaves switch is on the box, beside the rotate grip, and answers under the lock (15 Nov 2026)
        sw: (b => !!b && window.__box.hit(b.cx, b.cy) === 'bt-mode')(window.__box.button('bt-mode')) }));
      if (sel.locked !== 'true' || sel.mode !== 'select' || !sel.sw || sel.on.includes('Exact') || sel.on.includes('Knife'))
        throw new Error('a shape selected on a locked phone: ' + JSON.stringify(sel));
      // the drawing's own shapes at the foot too, a shape with no name marked though it has none to say
      await mp.evaluate(() => window.__strip.open('add'));
      await mp.evaluate(() => { for (const b of [...document.querySelectorAll('#addRing .add-pick')].slice(0, 7)) b.click(); });
      await mp.waitForFunction(() => document.querySelector('#shapeScroller.turns'), null, { timeout: 10000 });
      const ft = await turn('#shapeScroller', seen);
      if (!ft.tool || !ft.foot || ft.marks !== 1 || ft.inBar || !ft.one || ft.gold) throw new Error('the shapes at the foot being turned: ' + JSON.stringify(ft));
      await back();
      // THE MARK AND THE NAME HOLD STILL (23 Dec 2026, Tom: "the high light and tooltip in the bottom tool bar is not stable, ît
      // flickers between buttons"): swipe after swipe one way, read frame by frame, there is always one button marked, the name is its
      // own, and the mark never goes back; and a finger trembling where two are equally near does not pass it between them
      { const cdpT = await ctx.newCDPSession(mp), bar = await mp.locator('#shapeScroller').boundingBox(), y = bar.y + bar.height / 2, mid = bar.x + bar.width / 2;
        const finger = (type, x) => cdpT.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
        const at = () => mp.evaluate(q => { const m = document.querySelector(q); return m ? m.dataset.idx : null; }, '#shapeScroller .at-focus');
        await mp.evaluate(([q, tq]) => { window.__seq = []; window.__watch = true;
          const look = () => { const m = [...document.querySelectorAll(q + ' .at-focus')], tip = document.querySelector(tq), t = m[0];
            const lit = [...document.querySelectorAll(q + ' .shape-tile')].filter(e => getComputedStyle(e).display !== 'none' && getComputedStyle(e).backgroundColor === 'rgb(37, 99, 201)').length;
            const own = t ? (t.dataset.tip || '') : '';
            if (t || __seq.length) __seq.push([t ? (m => m.dataset.idx)(t) : null, m.length, lit, !t || (own ? tip.classList.contains('on') && tip.textContent === own : !tip.classList.contains('on'))]);
            if (__watch) requestAnimationFrame(look); };
          requestAnimationFrame(look); }, ['#shapeScroller', '.btn-name']);
        // (the swipes are played inside the page, a move a frame: sent from here, a slow machine's pauses between one touch and the next
        // made a swipe a press held and then a drag, and what a held press does is another thing. The last one rests before it moves)
        await mp.evaluate(async ([y, x]) => { const ms = t => new Promise(r => setTimeout(r, t)), frame = () => new Promise(requestAnimationFrame);
          for (const wait of [0, 0, 150]) { const on = document.elementFromPoint(x, y), say = (type, x) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
            say('pointerdown', x); if (wait) await ms(wait); for (let k = 1; k <= 8; k++) { say('pointermove', x - k * 16); await frame(); } say('pointerup', x - 128); await ms(100); } }, [y, mid + 90]);
        const seq = await mp.evaluate(() => { __watch = false; return __seq; }), order = seq.map(f => f[0]).filter((v, k, a) => !k || v !== a[k - 1]);
        const bad = seq.findIndex(f => f[0] === null || f[1] !== 1 || f[2] !== 1 || !f[3]);
        if (order.length < 3 || bad >= 0 || new Set(order).size !== order.length) throw new Error('swiped three times the mark went ' + order.join() + (bad >= 0 ? ', and frame ' + bad + ' of ' + seq.length + ' had [mark, marks, lit, its own name] ' + JSON.stringify(seq[bad]) : ''));
        await finger('touchStart', mid); await finger('touchMove', mid - 14); let x = mid - 14, was = await at();
        while (x > mid - 150) { await finger('touchMove', --x); const now = await at(); if (now !== was) { was = now; break; } }
        for (let k = 0; k < 12; k++) { await finger('touchMove', x + (k % 2 ? 0 : 3)); const now = await at(); if (now !== was) throw new Error('a finger trembling between two passed the mark from ' + was + ' to ' + now); }
        await finger('touchEnd'); }
      await back();
      // and a press on a button straight after a pan brings the rows back at once
      await turn('.topbar .controls', () => 0);
      await mp.waitForTimeout(100); // (the ring swallows a click that is the tail of its own drag)
      const quick = await mp.evaluate(() => { const was = document.body.classList.contains('pan-top'); document.querySelector('.topbar .controls #bDrawShape').click(); return [was, document.body.classList.contains('pan-top'), window.__strip.mode]; });
      if (quick.join() !== 'true,false,shape') throw new Error('a button pressed just after a pan: ' + quick);
      // while a thrown bar glides under a mouse at rest, the mark stays with the focus and does not go to what slides under the
      // mouse (23 Dec 2026): seen where frames are slow, so the page's are slowed here
      await back();
      await mp.evaluate(() => { const o = window.requestAnimationFrame.bind(window), T = new Map(); let n = 1e6; window.__raf = [o, window.cancelAnimationFrame];
        window.requestAnimationFrame = f => { const k = ++n; T.set(k, setTimeout(() => { T.delete(k); o(f); }, 120)); return k; };
        window.cancelAnimationFrame = k => { clearTimeout(T.get(k)); T.delete(k); }; });
      const mid = await mp.evaluate(() => { const r = document.querySelector('.topbar .controls').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await mp.mouse.move(mid[0], mid[1]); await mp.mouse.down(); await mp.mouse.move(mid[0] - 100, mid[1], { steps: 5 });
      await mp.evaluate(() => { window.__lost = window.__seen = 0; const k = setInterval(() => { __seen++; if (!document.querySelector('.topbar .at-focus')) __lost++; }, 4);
        document.addEventListener('ring-rest', () => { clearInterval(k); window.__done = true; }, { once: true }); });
      await mp.mouse.up();
      await mp.waitForFunction(() => window.__done, null, { timeout: 30000 });
      const lost = await mp.evaluate(() => [__lost, __seen]);
      if (lost[0] || lost[1] < 20) throw new Error('the mark while the bar glided under a mouse at rest: lost ' + lost.join(' of '));
    } finally { await ctx.close(); }
  });

  /* The Shapes button and its popover are gone (13 Nov 2026, Tom: "move the shape toggle button to the top toolbar.
     remove the shape button on top"): the strip's switch has the button's place on the bar, and the library it
     opens is drawn the first time it is asked for, not as the page starts. */
  await step('the shapes popover is gone, and the library waits to be opened', async () => {
    const r = await page.evaluate(() => ({ old: !!(document.getElementById('bShapes') || document.getElementById('shapePop')),
      onBar: !!document.querySelector('.topbar .controls #bAddStrip'), drawn: document.querySelectorAll('#addRing .add-pick').length }));
    if (r.old || !r.onBar || r.drawn) throw new Error(JSON.stringify(r));
  });

  /* The strip along the foot adds shapes too (13 Nov 2026, Tom: "I propose we also use it also to add more shapes
     … the bottom footer is much better"): the + on the top bar turns it to the library, a tap on a tile adds that
     shape and the library stays, and the + (an × now) turns it back. Clicked the way a hand would, on the tile at
     the middle. */
  await step('the strip adds shapes', async () => {
    await page.evaluate(() => window.__foot.set(true));   // (the library is said at the foot: its button's press brings the foot back)
    await page.click('#bAddStrip');
    if (await page.evaluate(() => window.__foot.off)) throw new Error('the Shapes button did not bring the foot back');
    await page.waitForTimeout(400);
    const st = await page.evaluate(() => ({ on: window.__addStrip.on, tiles: document.querySelectorAll('#addRing .add-pick').length,
      shown: window.__addStrip.ring && window.__addStrip.ring.shown, scroller: getComputedStyle(document.getElementById('shapeScroller')).visibility,
      under: Math.round(document.getElementById('addStrip').getBoundingClientRect().top - document.querySelector('.topbar').getBoundingClientRect().bottom) }));
    if (Math.abs(st.under) > 1) throw new Error('the library is not under the top bar: ' + JSON.stringify(st));   // (22 Dec 2026, Tom: "the shapes toolbar should go on top")
    if (!st.on || st.tiles < 50 || !(st.shown >= 5) || st.scroller !== 'visible') throw new Error('opened, the strip is ' + JSON.stringify(st));
    // its name is one word like the others', open or shut (Tom: "tool tip for shapes button should just be shapes")
    await page.waitForTimeout(100);
    const named = await page.evaluate(() => window.__buttonName());
    if (!named || named.name !== 'Shapes') throw new Error('the open strip\'s shapes button is named ' + JSON.stringify(named));
    const added = [];
    for (let k = 0; k < 2; k++) {
      const at = await page.evaluate(() => { let best = null, bd = 1e9; for (const b of document.querySelectorAll('#addRing .add-pick')) {
        if (b.style.display === 'none') continue; const r = b.getBoundingClientRect(), d = Math.abs(r.x + r.width / 2 - innerWidth / 2);
        if (d < bd) { bd = d; best = [r.x + r.width / 2, r.y + r.height / 2, b.getAttribute('aria-label')]; } } return best; });
      await page.mouse.click(at[0], at[1]);
      await page.waitForTimeout(300);
      const status = await page.evaluate(() => document.getElementById('status').textContent);
      if (!status.includes(at[2] + ' added')) throw new Error(`a tap on ${at[2]} in the strip: the status says "${status}"`);
      added.push(at[2]);
    }
    if (!await page.evaluate(() => window.__addStrip.on)) throw new Error('the library closed after a pick; it should stay for the next');
    // a tile dragged DOWN out of the strip and let go over the drawing puts the shape there (13 Nov 2026, Tom: "1 2", the
    // second "drag a shape from the strip onto the drawing"); let go back on the strip, it puts nothing
    {
      const mid = () => page.evaluate(() => { let best = null, bd = 1e9; for (const b of document.querySelectorAll('#addRing .add-pick')) {
        if (b.style.display === 'none') continue; const r = b.getBoundingClientRect(), d = Math.abs(r.x + r.width / 2 - innerWidth / 2);
        if (d < bd) { bd = d; best = [r.x + r.width / 2, r.y + r.height / 2]; } } return best; });
      const n0 = await page.evaluate(() => window.__box.count());
      let t = await mid();
      await page.mouse.move(t[0], t[1]); await page.mouse.down();
      await page.mouse.move(t[0] + 4, t[1] + 40, { steps: 3 }); await page.mouse.move(300, 360, { steps: 8 });
      const ghost = await page.evaluate(() => !!document.querySelector('.strip-ghost'));
      await page.mouse.up(); await page.waitForTimeout(300);
      const n1 = await page.evaluate(() => window.__box.count());
      const at = await page.evaluate(() => { const h = window.__box.handles(), r = document.getElementById('cv').getBoundingClientRect(); return h && [(h.box.x0 + h.box.x1) / 2 + r.left, (h.box.y0 + h.box.y1) / 2 + r.top]; });
      if (!ghost || n1 !== n0 + 1 || !at || Math.abs(at[0] - 300) > 40 || Math.abs(at[1] - 360) > 40) throw new Error(`a tile dragged to (300, 360): ghost ${ghost}, ${n0} → ${n1} shapes, its box centred at ${JSON.stringify(at)}`);
      t = await mid();
      await page.mouse.move(t[0], t[1]); await page.mouse.down();
      await page.mouse.move(t[0], t[1] + 40, { steps: 3 }); await page.mouse.move(t[0] + 120, t[1], { steps: 5 });
      await page.mouse.up(); await page.waitForTimeout(300);
      if (await page.evaluate(() => window.__box.count()) !== n1) throw new Error('a tile let go back on the strip added a shape');
      t = await mid();   // nor let go on the drawing's shapes at the foot
      await page.mouse.move(t[0], t[1]); await page.mouse.down();
      await page.mouse.move(t[0], t[1] + 40, { steps: 3 }); await page.mouse.move(300, await page.evaluate(() => innerHeight - 40), { steps: 5 });
      await page.mouse.up(); await page.waitForTimeout(300);
      if (await page.evaluate(() => window.__box.count()) !== n1) throw new Error('a tile let go on the shapes at the foot added a shape');
    }
    await page.click('#bAddStrip');
    await page.waitForTimeout(300);
    // let go, the strip goes to what is selected (the shapes just added are): the selection's options, which take the
    // strip while something is selected; with nothing selected, the drawing's own tiles
    const back = await page.evaluate(() => [window.__addStrip.on, window.__strip.mode, window.__box.panelUp()]);
    if (back[0] || back[1] !== 'select' || !back[2]) throw new Error('the shapes button again did not hand the strip to the selection: ' + JSON.stringify(back));
    await page.keyboard.press('Escape');
    await page.mouse.click(1200, 120);
    await page.waitForTimeout(300);
    const none = await page.evaluate(() => [window.__strip.mode, getComputedStyle(document.getElementById('shapeScroller')).visibility]);
    if (none[0] !== null || none[1] !== 'visible') throw new Error('with nothing selected the drawing\'s strip is not back: ' + JSON.stringify(none));
  });

  /* Other buttons use the strip too (13 Nov 2026, Tom: "other buttons on top could take advantage of the footer like
     this", for Fill, Outline, Align and Order, Build): each turns the strip to its own big tiles and lights while it
     shows them. A colour tile paints the selection and takes the ring; Align's tile aligns; a Build tile opens the
     builder on its family; pressing the button again puts the drawing's strip back. */
  await step('fill, outline, align, order and build use the strip', async () => {
    await page.keyboard.press('Escape');
    await page.keyboard.press('ControlOrMeta+a');
    await page.waitForTimeout(300);
    const open = async (btn, mode) => {
      await page.click('#' + btn);
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => ({ mode: window.__strip.mode, n: document.querySelectorAll('.add-strip > .controls.on .icon-btn').length,
        pressed: [...document.querySelectorAll('.topbar [aria-pressed="true"]')].map(b => b.id),
        // lit as the grid's button is when the grid is on (button.icon-btn.active, Tom: "the same color scheme as the grid toggle button")
        lit: [...document.querySelectorAll('.topbar .controls > .icon-btn.active')].map(b => b.id).filter(id => id !== 'bGrid') }));
      if (r.mode !== mode || r.n < 4 || r.pressed.join() !== btn || r.lit.join() !== btn) throw new Error(`#${btn} opened ${JSON.stringify(r)}`);
    };
    const tap = async label => page.evaluate(l => { const t = document.querySelector(`.add-strip > .controls.on .icon-btn[aria-label="${l}"]`); t.click(); return !!t; }, label);
    await open('bStyle', 'fill');
    const sw = await page.evaluate(() => [...document.querySelectorAll('.add-strip > .controls.on .strip-sw')].map(t => t.getAttribute('aria-label')).filter(l => /^#/.test(l))[9]);
    await tap(sw);
    await page.waitForTimeout(300);
    const ringed = await page.evaluate(() => [...document.querySelectorAll('.add-strip > .controls.on .strip-sw.on')].map(t => t.getAttribute('aria-label')));
    if (ringed.join() !== sw) throw new Error(`the fill tile ${sw} was tapped; the ring is on ${JSON.stringify(ringed)}`);
    const fill = await page.evaluate(() => document.querySelectorAll('#spFillGrid .sw.on').length && document.querySelector('#spFillGrid .sw.on').title);
    if (fill !== sw) throw new Error(`the fill panel says the selection wears ${fill}, not ${sw}`);
    await open('bLine', 'line');
    await open('bAlign', 'align');
    await tap('align top edges');
    await page.waitForTimeout(300);
    if (!/aligned/.test(await page.evaluate(() => document.getElementById('status').textContent))) throw new Error('the align tile did not align');
    await open('bBuild', 'build');
    await tap('star');
    await page.waitForTimeout(300);
    const b = await page.evaluate(() => [document.getElementById('buildPop').classList.contains('open'), document.getElementById('shapeCustomType').value]);
    if (!b[0] || b[1] !== 'star') throw new Error('a Build tile: the builder ' + JSON.stringify(b));
    await page.click('#bBuild');
    await page.waitForTimeout(300);
    const shut = await page.evaluate(() => [window.__strip.mode, getComputedStyle(document.getElementById('shapeScroller')).visibility, document.querySelectorAll('.topbar [aria-pressed="true"]:not(#bSelStrip)').length]);
    // everything is still selected, so the strip goes back to the selection's options (by itself, in the checks), and
    // no button but the Selection button, whose strip it is, is lit
    if (shut[0] !== 'select' || shut[2]) throw new Error('Build pressed again: ' + JSON.stringify(shut));
    await page.keyboard.press('Escape');
  });

  // FILL AND OUTLINE PAINT (14 Nov 2026, Tom: "1 2 3 4 5 6", the fourth: "pick a colour tile, then tap shapes to paint
  // them, without selecting first"). On a page of its own: two shapes, nothing selected, Fill open all the same; a
  // colour chosen is held (lit, and nothing changes), a tap on a shape gives it the colour and the strip stays.
  await step('fill paints the shapes tapped', async () => {
    const fp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    fp.on('pageerror', e => failures.push(`[fill paints] ${e.message}`));
    await fp.route(/fonts\.g/, r => r.abort());
    try {
      await fp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
      await fp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="40" fill="#c84"/>'
        + '<rect x="170" y="10" width="80" height="80" fill="#48c"/></svg>';
      await fp.setInputFiles('#fLoad', { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
      await fp.waitForTimeout(1200);
      await fp.evaluate(() => window.__box.select([]));
      await fp.waitForTimeout(200);
      if (await fp.evaluate(() => document.getElementById('bStyle').disabled)) throw new Error('Fill is off with nothing selected');
      await fp.click('#bStyle');
      await fp.waitForTimeout(300);
      const sw = await fp.evaluate(() => { const t = [...document.querySelectorAll('.add-strip > .controls.on .strip-sw')].filter(t => /^#/.test(t.getAttribute('aria-label')))[9];
        t.click(); return t.getAttribute('aria-label'); });
      await fp.waitForTimeout(300);
      const held = await fp.evaluate(() => [window.__strip.mode, [...document.querySelectorAll('.add-strip > .controls.on .strip-sw.on')].map(t => t.getAttribute('aria-label')).join()].join());
      const cv = await fp.locator('#cv').boundingBox();
      await fp.mouse.click(cv.x + cv.width / 2 + 150, cv.y + cv.height / 2);
      await fp.waitForTimeout(500);
      const after = await fp.evaluate(() => [window.__strip.mode, document.querySelector('#spFillGrid .sw.on') ? document.querySelector('#spFillGrid .sw.on').title : '']);
      // the other shape is as it was: selected alone, the panel does not say the colour
      await fp.evaluate(() => window.__box.select([0]));
      await fp.waitForTimeout(300);
      const other = await fp.evaluate(() => document.querySelector('#spFillGrid .sw.on') ? document.querySelector('#spFillGrid .sw.on').title : '');
      if (held !== 'fill,' + sw || after[0] !== 'fill' || after[1] !== sw || other === sw)
        throw new Error('painting: ' + JSON.stringify({ sw, held, after, other }));
      // A STROKE PAINTS EVERY SHAPE IT CROSSES, AND A COLOUR CAN BE PICKED UP (the third of the next "1 2 3 4 5 6"):
      // another colour held, one drag from the rectangle to the circle paints both and moves neither; then the
      // dropper takes a colour off a shape that wears it, and that colour is the one held
      const wears = i => fp.evaluate(async i => { window.__box.select([i]); await new Promise(r => setTimeout(r, 250));
        const s = document.querySelector('#spFillGrid .sw.on'); return s ? s.title : ''; }, i);
      const pre = [await wears(0), await wears(1)]; // (the panel lights the nearest swatch to a colour not on the palette)
      await fp.evaluate(() => window.__box.select([]));
      await fp.waitForTimeout(200);
      const sw2 = await fp.evaluate(() => { const t = [...document.querySelectorAll('.add-strip > .controls.on .strip-sw')].filter(t => /^#/.test(t.getAttribute('aria-label')))[26];
        t.click(); return t.getAttribute('aria-label'); });
      const mid = { x: cv.x + cv.width / 2, y: cv.y + cv.height / 2 };
      await fp.mouse.move(mid.x + 150, mid.y); await fp.mouse.down();
      await fp.mouse.move(mid.x - 150, mid.y, { steps: 12 }); await fp.mouse.up();
      await fp.waitForTimeout(400);
      const both = [await wears(0), await wears(1)];
      // ONE STROKE, ONE UNDO: a single undo takes the colour off both again, and a redo puts it back
      await fp.keyboard.press('ControlOrMeta+z');
      await fp.waitForTimeout(400);
      const undone = [await wears(0), await wears(1)];
      await fp.keyboard.press('ControlOrMeta+Shift+z');
      await fp.waitForTimeout(400);
      const redone = [await wears(0), await wears(1)];
      if (pre.includes(sw2) || undone.join() !== pre.join() || redone.join() !== sw2 + ',' + sw2)
        throw new Error('one stroke, one undo: ' + JSON.stringify({ sw, sw2, pre, both, undone, redone }));
      await fp.evaluate(() => window.__box.select([]));
      // the circle given the first colour by a tap, the dropper pressed, the circle pressed: the first colour is held
      await fp.evaluate(l => document.querySelector(`.add-strip > .controls.on .strip-sw[aria-label="${l}"]`).click(), sw);
      await fp.mouse.click(mid.x - 150, mid.y);
      await fp.waitForTimeout(300);
      await fp.evaluate(() => window.__box.select([]));
      await fp.waitForTimeout(200);
      await fp.evaluate(l => document.querySelector(`.add-strip > .controls.on .strip-sw[aria-label="${l}"]`).click(), sw2);
      await fp.click('.add-strip > .controls.on .strip-pick');
      const dropper = await fp.evaluate(() => document.querySelector('.add-strip > .controls.on .strip-pick').classList.contains('on'));
      await fp.mouse.click(mid.x - 150, mid.y);
      await fp.waitForTimeout(400);
      const picked = await fp.evaluate(() => [window.__strip.mode, [...document.querySelectorAll('.add-strip > .controls.on .strip-sw.on')].map(t => t.getAttribute('aria-label')).join(),
        document.querySelector('.add-strip > .controls.on .strip-pick').classList.contains('on')].join());
      await fp.mouse.click(mid.x + 150, mid.y); // and it paints: the rectangle wears the first colour again
      await fp.waitForTimeout(400);
      const again = await wears(1);
      if (both.join() !== sw2 + ',' + sw2 || !dropper || picked !== 'fill,' + sw + ',false' || again !== sw)
        throw new Error('a stroke and the dropper: ' + JSON.stringify({ sw, sw2, both, dropper, picked, again }));
    } finally {
      await fp.close();
    }
  });

  // ALIGN, ORDER AND ANIMATE GATHER THEIR SHAPES BY TAPS (14 Nov 2026, Tom: "1 2 3 4 5 6", the fourth and fifth): with
  // nothing selected Align is there all the same; two shapes tapped are both selected and the strip stays; a tile
  // aligns them. Animate with nothing selected turns the strip to Start: the shapes tapped, Start begins the morph.
  // And on a phone the selection's nine tiles all show (the sixth).
  await step('align and animate gather their shapes by taps; a phone shows every selection tile', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="40" fill="#c84"/>'
      + '<rect x="170" y="30" width="80" height="60" fill="#48c"/></svg>';
    const open = async vp => {
      const c = await browser.newContext(vp);
      const p = await c.newPage();
      p.on('pageerror', e => failures.push(`[gather by taps] ${e.message}`));
      await p.route(/fonts\.g/, r => r.abort());
      await p.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
      await p.waitForSelector('#bUndo', { state: 'attached', timeout: 60000 });
      await p.setInputFiles('#fLoad', { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
      await p.waitForTimeout(1200);
      return [c, p];
    };
    const [gc, gp] = await open({ viewport: { width: 1280, height: 800 } });
    try {
      await gp.evaluate(() => window.__box.select([]));
      await gp.waitForTimeout(200);
      const cv = await gp.locator('#cv').boundingBox();
      const mx = cv.x + cv.width / 2, my = cv.y + cv.height / 2;
      const count = () => gp.evaluate(() => { const m = document.getElementById('status').textContent; return m; });
      if (await gp.evaluate(() => document.getElementById('bAlign').disabled || document.getElementById('bOrder').disabled)) throw new Error('Align or Order is off with nothing selected');
      await gp.click('#bAlign');
      await gp.waitForTimeout(300);
      await gp.mouse.click(mx + 150, my + 10);
      await gp.mouse.click(mx - 150, my);
      await gp.waitForTimeout(300);
      const m1 = await gp.evaluate(() => window.__strip.mode);
      await gp.evaluate(() => document.querySelector('.add-strip > .controls.on .icon-btn[aria-label="align top edges"]').click());
      await gp.waitForTimeout(300);
      const al = await count();
      await gp.click('#bAlign');
      await gp.keyboard.press('Escape');
      await gp.waitForTimeout(300);
      if (m1 !== 'align' || !/aligned 2/.test(al)) throw new Error('align by taps: ' + JSON.stringify({ m1, al }));
      await gp.click('#bMorphOpen');
      await gp.waitForTimeout(300);
      const a0 = await gp.evaluate(() => [window.__strip.mode, document.getElementById('morphPop').classList.contains('open'),
        [...document.querySelectorAll('.add-strip > .controls.on .anim-tile')].map(t => t.querySelector('.cap').textContent).join()].join());
      await gp.mouse.click(mx + 150, my + 10);
      await gp.mouse.click(mx - 150, my);
      await gp.waitForTimeout(300);
      await gp.click('.add-strip [data-mode="animPick"] [data-act="start"]');
      await gp.waitForTimeout(700);
      const a1 = await gp.evaluate(() => [document.body.classList.contains('morphing'), window.__strip.mode].join());
      if (a0 !== 'animPick,false,start,all shapes,options' || a1 !== 'true,animKeys') throw new Error('animate by taps: ' + JSON.stringify({ a0, a1 }));
    } finally {
      await gc.close();
    }
    const [pc, pp] = await open({ viewport: { width: 390, height: 780 }, hasTouch: true });
    try {
      await pp.evaluate(() => window.__box.select([0, 1]));
      await pp.waitForTimeout(500);
      const row = await pp.evaluate(() => { const t = [...document.querySelectorAll('.add-strip > .controls.on .sel-btn')].map(b => b.getBoundingClientRect());
        return [window.__strip.mode, t.length, t.every(r => r.width > 0 && r.left >= 0 && r.right <= innerWidth), t.every((r, i) => !i || r.left >= t[i - 1].right)].join(); });
      if (row !== 'select,9,true,true') throw new Error("a phone's selection tiles: " + row);
    } finally {
      await pc.close();
    }
  });

  // OFF THE TOP BAR (15 Nov 2026, Tom: "Remove plot a formula and play the shape", "Move generate with ai to the menu.
  // Move reading to the menu."): none of the four is on the bar, and the menu's two entries open their panels on
  // the screen, under the menu's button.
  await step('plot and play are off the bar; AI and reading open from the menu', async () => {
    const mp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    mp.on('pageerror', e => failures.push(`[menu's tools] ${e.message}`));
    await mp.route(/fonts\.g/, r => r.abort());
    try {
      await mp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
      await mp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
      const on = await mp.evaluate(() => ['bPlot', 'bRead'].filter(i => !document.getElementById(i) || document.getElementById(i).closest('.topbar'))
        .concat(document.getElementById('bPlayShape') || document.getElementById('playPop') ? ['Play is still in the page'] : [])); // (Play was deleted outright, 15 Nov 2026)
      if (on.length) throw new Error('still on the top bar, or gone from the page: ' + on.join());
      for (const [item, pop] of [['bMenuRead', 'readPop']]) {     // (the AI is the bar's again: GENERATE WITH AI IS ON THE BAR)
        await mp.click('#gearBtn');
        await mp.waitForTimeout(300);
        await mp.click('#' + item);
        await mp.waitForTimeout(400);
        const r = await mp.evaluate(id => { const p = document.getElementById(id), b = p.getBoundingClientRect();
          return { open: p.classList.contains('open'), seen: b.width > 50 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight }; }, pop);
        if (!r.open || !r.seen) throw new Error(`${item} opened ${pop}: ` + JSON.stringify(r));
        await mp.keyboard.press('Escape');
        await mp.waitForTimeout(200);
      }
    } finally {
      await mp.close();
    }
  });

  // THE SELECTION'S STRIP IS ASKED FOR (15 Nov 2026, Tom: "Selecting an object should not show the footer. Instead,
  // Add a button to the toolbar to show the current selection footer bar"). As a visitor has it (the checks' pages
  // otherwise bring the strip by themselves, __selAuto): a shape selected leaves the drawing's strip where it is;
  // the Selection button, off with nothing selected, turns the strip to the selection's tiles and is lit; another
  // shape selected keeps them; nothing selected takes them away and the button goes off.
  await step("selecting leaves the strip alone; the Selection button shows the selection's tiles", async () => {
    const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    sp.on('pageerror', e => failures.push(`[selection button] ${e.message}`));
    await sp.route(/fonts\.g/, r => r.abort());
    try {
      await sp.addInitScript(() => { window.__selAuto = false; });
      await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
      await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="40" fill="#c84"/>'
        + '<rect x="170" y="30" width="80" height="60" fill="#48c"/></svg>';
      await sp.setInputFiles('#fLoad', { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
      await sp.waitForTimeout(1200);
      const st = () => sp.evaluate(() => [String(window.__strip.mode), document.getElementById('bSelStrip').disabled, document.getElementById('bSelStrip').classList.contains('active'),
        getComputedStyle(document.getElementById('shapeScroller')).visibility, document.querySelectorAll('.add-strip > .controls.on .sel-btn').length].join());
      await sp.evaluate(() => window.__box.select([]));
      await sp.waitForTimeout(300);
      const none = await st();
      const cv = await sp.locator('#cv').boundingBox(), mx = cv.x + cv.width / 2, my = cv.y + cv.height / 2;
      await sp.mouse.click(mx + 150, my);
      await sp.waitForTimeout(400);
      const picked = await st();
      await sp.click('#bSelStrip');
      await sp.waitForTimeout(400);
      const shown = await st();
      await sp.mouse.click(mx - 150, my);
      await sp.waitForTimeout(400);
      const other = await st();
      await sp.keyboard.press('Escape');
      await sp.waitForTimeout(400);
      const gone = await st();
      // a click on a shape brings both rows back and never puts them away; a drag of one leaves them away (22 Dec 2026, Tom:
      // "clicking a shape in the main viewer should show the bottom and top tool bars")
      const rows = () => sp.evaluate(() => [window.__foot.off, ...['addStrip', 'shapeScroller'].map(id => getComputedStyle(document.getElementById(id)).display !== 'none')].join());
      const act = async f => { await f(); await sp.waitForTimeout(400); return rows(); };
      await sp.evaluate(() => window.__strip.open('grid'));
      const r0 = await act(() => sp.mouse.click(mx + 150, my)), r1 = await act(() => sp.mouse.click(mx, my + 200));
      const r2 = await act(async () => { await sp.mouse.move(mx - 150, my); await sp.mouse.down(); await sp.mouse.move(mx - 120, my, { steps: 5 }); await sp.mouse.up(); });
      const r3 = await act(() => sp.mouse.click(mx + 150, my));
      if ([r0, r1, r2, r3].join(' ') !== 'false,true,true true,false,false true,false,false false,true,true') throw new Error('the rows and a click on a shape: ' + [r0, r1, r2, r3].join(' '));
      if (none !== 'null,true,false,visible,0' || picked !== 'null,false,false,visible,0' || shown !== 'select,false,true,visible,9' || other !== shown || gone !== none)
        throw new Error('the Selection button: ' + JSON.stringify({ none, picked, shown, other, gone }));
    } finally {
      await sp.close();
    }
  });

  // ARRANGE TO GRID IS THE STRIP'S (15 Nov 2026, Tom: "can you move arrange to grid panel to the footer?"): the top
  // bar's Arrange turns the strip to its tiles and opens no panel; a tile sets what the panel held and is lit; the
  // first tile stands the panel above the strip; Arrange lays the shapes out.
  await step('arrange to grid uses the strip', async () => {
    const gp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    gp.on('pageerror', e => failures.push(`[arrange in the strip] ${e.message}`));
    await gp.route(/fonts\.g/, r => r.abort());
    try {
      await gp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
      await gp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="40" fill="#c84"/>'
        + '<rect x="170" y="30" width="80" height="60" fill="#48c"/></svg>';
      await gp.setInputFiles('#fLoad', { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
      await gp.waitForTimeout(1200);
      const st = () => gp.evaluate(() => [String(window.__strip.mode), document.getElementById('arrangePop').classList.contains('open'), document.getElementById('selArrangeExtent').value,
        [...document.querySelectorAll('.add-strip > .controls.on .icon-btn.on')].map(t => t.querySelector('.cap').textContent).join('+')].join());
      await gp.click('#bArrangeOpen');
      await gp.waitForTimeout(400);
      const a0 = await st();
      await gp.click('.add-strip [data-mode="arrange"] [data-ext="expand"]');
      await gp.waitForTimeout(300);
      const a1 = await st();
      // no panel behind it any more: the captions are tiles
      await gp.click('.add-strip [data-mode="arrange"] [data-cap="name"]');
      await gp.waitForTimeout(300);
      const a2 = await st() + ',' + await gp.evaluate(() => [document.getElementById('inArrangeTags').value, document.querySelectorAll('.add-strip > .controls.on .strip-more').length].join());
      await gp.click('.add-strip [data-mode="arrange"] [data-ext="fit"]');
      await gp.click('.add-strip [data-mode="arrange"] [data-act="go"]');
      await gp.waitForTimeout(600);
      const said = await gp.evaluate(() => document.getElementById('status').textContent);
      if (a0 !== 'arrange,false,fit,fill cells+fit screen+names · leaves' || a1 !== 'arrange,false,expand,fill cells+expand+names · leaves' || a2 !== 'arrange,false,expand,fill cells+expand+names,name,0' || !/arranged 2 shapes/.test(said))
        throw new Error('arrange in the strip: ' + JSON.stringify({ a0, a1, a2, said: said.slice(0, 80) }));
    } finally {
      await gp.close();
    }
  });

  // THE LOCK IS ON THE BAR, AND THE MIRROR LOCK IS THE STRIP'S (15 Nov 2026, Tom: "the lock button on top should be
  // moved on to the toolbar, not fixed at the upper left", "the mirror lock should use the bottom footer, not a drop
  // down panel"). The lock is a button of the top bar's ring, the first, and still locks; the advanced-editing button
  // turns the strip to the mirror's four choices and Make copies and opens no panel; a choice is lit and lights the
  // button, which stays lit with the strip closed while the mirror is on; the first tile stands the panel above.
  await step("the lock is on the top bar's ring; the mirror lock uses the strip", async () => {
    const lp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    lp.on('pageerror', e => failures.push(`[lock and mirror] ${e.message}`));
    await lp.route(/fonts\.g/, r => r.abort());
    try {
      await lp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
      await lp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
      // THE LOCK IS THE MENU'S (16 Nov 2026, Tom: "remove fit to view toolbar button", "Move lock to the menu. Lock is off by
      // default", "the back ground of the menu button should be transparent"): neither is on the bar, the menu's line
      // turns the lock and says which way it is, and the menu's button has no fill
      const lkOf = () => lp.evaluate(() => { const b = document.getElementById('bLock');
        return [!b.closest('.topbar'), !document.getElementById('bFit').closest('.topbar'), b.getAttribute('aria-pressed'), document.getElementById('bMenuLock').textContent.trim(),
          // (the menu's button is the others' chip again, "Menu button has a different style": fill, hairline, shadow and line)
          (c => c('gearBtn') === c('bAddStrip'))(id => { const e = document.getElementById(id), q = getComputedStyle(e); return [q.backgroundColor, q.borderTopColor, q.boxShadow, q.width, q.borderRadius, Math.round(e.getBoundingClientRect().top)].join(); })
            && document.querySelector('.topbar .controls').getBoundingClientRect().right >= innerWidth - 1].join(); });   // (the bar's own chip, and the ring runs under it: THE RING RUNS UNDER THE MENU'S BUTTON)
      const lk = await lkOf();
      await lp.click('#gearBtn'); await lp.waitForTimeout(300);
      await lp.click('#bMenuLock'); await lp.waitForTimeout(300);
      const lk1 = await lkOf();
      await lp.click('#bMenuLock'); await lp.waitForTimeout(200);
      const lk2 = await lkOf();
      await lp.keyboard.press('Escape'); await lp.waitForTimeout(300);
      const none = 'true';
      if (lk !== 'true,true,false,lock the shapes,' + none || lk1 !== 'true,true,true,unlock the shapes,' + none || lk2 !== lk) throw new Error("the lock in the menu: " + [lk, lk1, lk2].join(' / '));
      const st = () => lp.evaluate(() => [String(window.__strip.mode), document.getElementById('toolsPop').classList.contains('open'), document.getElementById('bTools').classList.contains('active'),
        [...document.querySelectorAll('.add-strip > .controls.on .anim-tile')].map(t => (t.classList.contains('on') ? '*' : '') + t.querySelector('.cap').textContent).join('|')].join(';'));
      await lp.click('#bTools');
      await lp.waitForTimeout(400);
      const t0 = await st();
      await lp.click('.add-strip [data-mode="tools"] [data-mir="v"]');
      await lp.waitForTimeout(300);
      const t1 = await st();
      await lp.click('#bTools');
      await lp.waitForTimeout(300);
      const t2 = await st();
      // the array is tiles too, no panel: with the drawing selected, a ring of six makes five more shapes
      await lp.keyboard.press('ControlOrMeta+a');
      await lp.waitForTimeout(300);
      await lp.click('#bTools');
      await lp.waitForTimeout(300);
      const n0 = await lp.evaluate(() => window.__box.shapes().length);
      await lp.click('.add-strip [data-mode="tools"] [data-arr="radial"][data-n="6"]');
      await lp.waitForTimeout(500);
      const t3 = await st() + ';' + (await lp.evaluate(() => document.querySelectorAll('#shapeScroller [data-thumb]').length) >= n0 * 6) + ';' + await lp.evaluate(() => document.querySelectorAll('.add-strip > .controls.on .strip-more').length);
      await lp.click('.add-strip [data-mode="tools"] [data-mir="off"]');
      await lp.click('#bTools');
      await lp.waitForTimeout(300);
      const t4 = await st();
      if (t0 !== 'tools;false;true;*mirror off|left · right|top · bottom|four-fold|row ×3|row ×6|column ×3|column ×6|ring ×6|ring ×12' || t1 !== 'tools;false;true;mirror off|*left · right|top · bottom|four-fold|row ×3|row ×6|column ×3|column ×6|ring ×6|ring ×12'
          || t2 !== 'null;false;false;' || /* (lit only while its strip is up, since 7 Dec 2026) */ !/^tools;false;true;.*;true;0$/.test(t3) || t4 !== 'null;false;false;')
        throw new Error('the mirror lock in the strip: ' + JSON.stringify({ t0, t1, t2, t3, t4 }));
    } finally {
      await lp.close();
    }
  });

  // THE BACKGROUNDS ARE THE STRIP'S (15 Nov 2026, Tom: "do the same for background grid. just have buttons for
  // different backgrounds, no sliders needed"): the grid's button turns the strip to six backgrounds, and the paper, dark or
  // white (30 Dec 2026), and opens no panel; a tile is the whole setting and is lit; the button is lit only while the strip is up (8 Dec 2026).
  await step('the background grid uses the strip', async () => {
    const gp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    gp.on('pageerror', e => failures.push(`[backgrounds] ${e.message}`));
    await gp.route(/fonts\.g/, r => r.abort());
    try {
      await gp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
      await gp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
      const st = () => gp.evaluate(() => [String(window.__strip.mode), document.getElementById('gridPop').classList.contains('open'), document.getElementById('bGrid').classList.contains('active'),
        [...document.querySelectorAll('.add-strip > .controls.on .anim-tile')].map(t => (t.classList.contains('on') ? '*' : '') + t.querySelector('.cap').textContent).join('|'),
        document.querySelectorAll('.add-strip > .controls.on .strip-more, .add-strip > .controls.on input').length].join(';'));
      // what the canvas shows where the background is: brighter pixels with a grid than without
      const ink = () => gp.evaluate(() => { const c = document.getElementById('cv'), d = c.getContext('2d').getImageData(0, 0, c.width, Math.round(c.height * 0.12)).data;
        let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n; });
      await gp.click('#bGrid');
      await gp.waitForTimeout(400);
      const g0 = await st(), i0 = await ink();
      await gp.click('.add-strip [data-mode="grid"] [data-g="dots"]');
      await gp.waitForTimeout(400);
      const g1 = await st(), i1 = await ink();
      await gp.click('.add-strip [data-mode="grid"] [data-g="cross"][data-w="0.25"]');
      await gp.waitForTimeout(400);
      const g2 = await st(), i2 = await ink();
      await gp.click('#bGrid');
      await gp.waitForTimeout(300);
      const g3 = await st();
      await gp.click('#bGrid');
      await gp.click('.add-strip [data-mode="grid"] [data-g="off"]');
      await gp.click('#bGrid');
      await gp.waitForTimeout(300);
      const g4 = await st(), i4 = await ink();
      if (g0 !== 'grid;false;true;*none|fine grid|grid|coarse grid|lines|dots|*dark paper|white paper;0' || g1 !== 'grid;false;true;none|fine grid|grid|coarse grid|lines|*dots|*dark paper|white paper;0'
          || g2 !== 'grid;false;true;none|fine grid|*grid|coarse grid|lines|dots|*dark paper|white paper;0' || g3 !== 'null;false;false;;0' /* (the same, since 8 Dec 2026) */ || g4 !== 'null;false;false;;0'
          || !(i1 > i0) || !(i2 > i1) || i4 !== i0)
        throw new Error('backgrounds in the strip: ' + JSON.stringify({ g0, g1, g2, g3, g4, i0, i1, i2, i4 }));
    } finally {
      await gp.close();
    }
  });

  // THE TOUR (15 Nov 2026, Tom: "tour the shapes option should close footer. space should turn the tour on/off. escape
  // exits the tour. show the toolbars when the tour is over"): with Fill's strip up, space starts the tour, the strip is
  // closed and the bars are away; space again pauses it and again lets it run; Escape ends it and the bars are back;
  // and the menu's own entry closes the strip too.
  await step('space starts the tour and pauses it; it closes the strip and the bars come back', async () => {
    const tp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    tp.on('pageerror', e => failures.push(`[tour] ${e.message}`));
    await tp.route(/fonts\.g/, r => r.abort());
    try {
      await tp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
      await tp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="40" fill="#c84"/>'
        + '<rect x="170" y="30" width="80" height="60" fill="#48c"/></svg>';
      await tp.setInputFiles('#fLoad', { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
      await tp.waitForTimeout(1200);
      const st = () => tp.evaluate(() => [String(window.__strip.mode), document.body.classList.contains('chrome-off'), document.getElementById('bTour').textContent.trim(),
        getComputedStyle(document.querySelector('.topbar')).display !== 'none'].join());
      const on = 'null,true,stop the tour,false', off = 'null,false,tour the shapes,true';
      await tp.click('#bStyle');
      await tp.waitForTimeout(300);
      const t0 = await st();
      await tp.keyboard.press(' ');
      await tp.waitForTimeout(500);
      const t1 = await st();
      // space again holds the tour where it is ("space should pause the tour, not end it"), and again lets it go on
      const said = () => tp.evaluate(() => document.getElementById('status').textContent);
      await tp.keyboard.press(' ');
      await tp.waitForTimeout(300);
      const t2 = await st() + (/tour paused/.test(await said()) ? '' : ' (not paused)');
      await tp.keyboard.press(' ');
      await tp.waitForTimeout(300);
      const t3 = await st() + (/tour running/.test(await said()) ? '' : ' (not running)');
      await tp.keyboard.press('Escape');
      await tp.waitForTimeout(500);
      const t4 = await st();
      await tp.click('#bStyle');
      await tp.evaluate(() => document.getElementById('bTour').click());      // (the menu's line is the bar's button now: THE TOUR IS ON THE BAR)
      await tp.waitForTimeout(500);
      const t5 = await st();
      await tp.keyboard.press('Escape');
      await tp.waitForTimeout(400);
      const t6 = await st();
      if (t0 !== 'fill,false,tour the shapes,true' || t1 !== on || t2 !== on || t3 !== on || t4 !== off || t5 !== on || t6 !== off)
        throw new Error('the tour: ' + JSON.stringify({ t0, t1, t2, t3, t4, t5, t6 }));
      // a touch ends it too ("touching the screen should end the tour and show the toolbars"), and selects nothing
      await tp.evaluate(() => window.__box.select([]));
      await tp.keyboard.press(' ');
      await tp.waitForTimeout(500);
      const t7 = await st();
      const cvb = await tp.locator('#cv').boundingBox();
      await tp.mouse.click(cvb.x + cvb.width / 2, cvb.y + cvb.height / 2);
      await tp.waitForTimeout(500);
      const t8 = await st() + ',' + await tp.evaluate(() => window.__box.shapes().length);
      if (t7 !== on || t8 !== off + ',0') throw new Error('a touch ends the tour: ' + JSON.stringify({ t7, t8 }));
    } finally {
      await tp.close();
    }
  });

  // THE NAME AND THE NOTE ARE TYPED IN THE STRIP (15 Nov 2026, Tom: "1"): Name turns the strip to two fields and
  // opens no panel; what is typed names the selected shape (its tile says so); another shape selected shows its own.
  await step('the name and the note are typed in the strip', async () => {
    const np = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    np.on('pageerror', e => failures.push(`[name in the strip] ${e.message}`));
    await np.route(/fonts\.g/, r => r.abort());
    try {
      await np.addInitScript(() => { window.__selAuto = false; });
      await np.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
      await np.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="40" fill="#c84"/>'
        + '<rect x="170" y="30" width="80" height="60" fill="#48c"/></svg>';
      await np.setInputFiles('#fLoad', { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
      await np.waitForTimeout(1200);
      await np.evaluate(() => window.__box.select([1]));
      await np.waitForTimeout(300);
      await np.click('#bDesc');
      await np.waitForTimeout(400);
      const d0 = await np.evaluate(() => [String(window.__strip.mode), document.getElementById('descPop').classList.contains('open'),
        !!document.getElementById('spName').closest('.add-strip'), !!document.getElementById('spName').offsetParent].join());
      await np.fill('#spName', 'window');
      await np.fill('#spNote', 'the blue one');
      await np.keyboard.press('Tab');
      await np.waitForTimeout(1200);
      const tiles = await np.evaluate(() => [...document.querySelectorAll('#shapeScroller [data-thumb]')].map(t => t.textContent.trim()).join('|'));
      await np.evaluate(() => window.__box.select([0]));
      await np.waitForTimeout(400);
      const d1 = await np.evaluate(() => [String(window.__strip.mode), document.getElementById('spName').value, document.getElementById('spNote').value].join('|'));
      await np.evaluate(() => window.__box.select([1]));
      await np.waitForTimeout(400);
      const d2 = await np.evaluate(() => [document.getElementById('spName').value, document.getElementById('spNote').value].join('|'));
      if (d0 !== 'desc,false,true,true' || !/window/.test(tiles) || d1 !== 'desc||' || d2 !== 'window|the blue one')
        throw new Error('the name in the strip: ' + JSON.stringify({ d0, tiles, d1, d2 }));
    } finally {
      await np.close();
    }
  });

  await step('drag on the canvas', () => drag([[640, 400], [700, 430], [760, 460]]));
  await step('freehand stroke', async () => {
    await page.click('#bDraw');
    await drag(Array.from({ length: 24 }, (_, i) => [300 + i * 25, 600 + Math.round(Math.sin(i / 3) * 60)]));
  });
  /* A shape with no name has no tip on its tile in the strip (16 Nov 2026, Tom: "Remove tool tip long press to change
     name"; it said "Long press to Change Name" from 13 Nov). The stroke just drawn has none. */
  await step('an unnamed tile has no tip', async () => {
    await page.waitForFunction(() => document.querySelectorAll('#shapeScroller [data-thumb]').length >= 2, null, { timeout: 10000 }).catch(() => {});
    const tips = await page.evaluate(() => [...document.querySelectorAll('#shapeScroller [data-thumb]')].map(t => t.title));
    if (!tips.includes('') || tips.some(t => /double-click|long press/i.test(t)))
      throw new Error("the tiles' tips: " + JSON.stringify(tips));
  });
  await step('straight line', async () => {
    await page.evaluate(() => document.getElementById('bDrawLine').click()); // the pen, off the bar since 14 Nov 2026
    for (const [x, y] of [[200, 200], [400, 260], [520, 180]]) await page.mouse.click(x, y);
    await page.mouse.dblclick(520, 180);
  });

  /* The editor's own tvf.resample must land each new leaf exactly on the curve. It used to
     interpolate on an internal grid, exact only when the target count happened to divide it:
     96 → 128 was exact and 96 → 127 was not. Checked against evaluating the curve directly. */
  await step('tvf.resample is exact', async () => {
    const e = await page.evaluate(() => {
      const s = tvf.blob(96, { seed: 3 });
      let worst = 0;
      for (const N of [127, 63, 200]) {
        const r = s.clone().resample(N);
        for (let k = 0; k < N; k++) {
          const phi = (k + 0.5) * 2 * Math.PI / N;
          worst = Math.max(worst, Math.abs(r.x[k] - tvf.evalAt(s.x, phi)), Math.abs(r.y[k] - tvf.evalAt(s.y, phi)));
        }
      }
      return worst;
    });
    if (!(e < 1e-9)) throw new Error('resample misses the curve by ' + e);
  });

  /* The auto-rung reads x and y through ONE transform of z = x + iy (autoRungReconstructXY),
     where it used to take two single-channel ones. The reconstruction is linear, the top mode's
     mirror is written so it stays so, and the two must agree to rounding at every rung the
     ladder tries; a shape's own answer must not move either (a circle settles on the floor). */
  await step('auto-rung: one transform for x and y', async () => {
    const r = await page.evaluate(() => {
      let seed = 11;
      const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
      let worst = 0;
      for (const N of [256, 512, 1024, 2048]) {
        const x = new Float64Array(N), y = new Float64Array(N);
        for (let k = 0; k < N; k++) { x[k] = R(); y[k] = R(); }
        worst = Math.max(worst, window.__autoRung.packedGap(x, y, 2048));
      }
      const n = 400, cx = new Float64Array(n + 1), cy = new Float64Array(n + 1);
      for (let i = 0; i <= n; i++) { cx[i] = 0.5 * Math.cos(2 * Math.PI * i / n); cy[i] = 0.5 * Math.sin(2 * Math.PI * i / n); }
      const sol = window.__autoRung.solve({ refX: cx, refY: cy, dirty: false }, undefined, 400);
      return { worst, rung: sol && sol.rung, reason: sol && sol.reason };
    });
    if (!(r.worst < 1e-12)) throw new Error('one transform and two differ by ' + r.worst);
    if (r.rung !== 8 || r.reason !== 'resolved') throw new Error(`a circle settled at rung ${r.rung} (${r.reason}), not 8`);
  });

  /* TVF §8's three decoder test vectors, against the editor's own kernel at N = 8 … 1024:
     the invisible mode reads zero at every leaf, the band Gram is diag(N, N/2, …, N/2, N)
     with every band mode presented exactly, and the Lebesgue function peaks at home at the
     closed-form sum (which must also match the published Λ_N). Then the same vectors are run
     against two planted bugs, leaves half a leaf off and the odd-N kernel at even N, and must
     fail: a check that cannot fail checks nothing. */
  await step('decoder test vectors', async () => {
    await page.evaluate(() => window.__labFiles.load('decoder-test-vectors')); // the lab lives in labs/ (THE LABS THAT LIVE IN labs/)
    const r = await page.evaluate(() => {
      const res = runDecoderVectors();
      const keep = { lp: tvf.leafPositions, k: tvf.kernel };
      tvf.leafPositions = N => Float64Array.from({ length: N }, (_, k) => k * 2 * Math.PI / N);
      const shifted = runDecoderVectors({ ds: [2, 5] }).pass;
      tvf.leafPositions = keep.lp;
      tvf.kernel = (phi, N) => { phi = Math.atan2(Math.sin(phi), Math.cos(phi)); if (Math.abs(phi) < 1e-12) return 1;
                                 return Math.sin(N * phi / 2) / (N * Math.sin(phi / 2)); };
      const parity = runDecoderVectors({ ds: [2, 5] }).pass;
      tvf.kernel = keep.k;
      return { pass: res.pass, failed: res.rows.filter(x => !x.ok).map(x => x.N), lam: Object.fromEntries(res.rows.map(x => [x.N, x.home])), shifted, parity };
    });
    if (!r.pass) throw new Error('decoder vectors fail at N = ' + r.failed.join(', '));
    for (const [N, want] of [[8, 1.848], [32, 2.728], [128, 3.610], [512, 4.493]])
      if (Math.abs(r.lam[N] - want) > 6e-4) throw new Error(`Λ${N} = ${r.lam[N]}, the paper says ${want}`);
    if (r.shifted) throw new Error('the vectors passed a decoder with its leaves half a leaf off');
    if (r.parity) throw new Error('the vectors passed the odd-N kernel at even N');
  });

  /* The exact reference decoder: the same identities in ℤ[ζ], ζ = e^{iπ/2N}, where they are
     equalities of integers. It must pass at every depth with every integer inside 2^53, the
     float decoder must agree with it to rounding, and two planted bugs must fail it: the top
     mode at full weight (only R2 can see that one; the partition of unity sums the top cosine
     to zero over an even number of leaves whatever its weight), and the odd-N kernel in the
     float decoder. */
  await step('exact reference decoder', async () => {
    await page.evaluate(() => window.__labFiles.load('decoder-test-vectors')); // the lab lives in labs/ (THE LABS THAT LIVE IN labs/)
    const r = await page.evaluate(() => {
      const res = runExactDecoder();
      const nyq = runExactDecoder({ ds: [2, 4], nyq: 2, gramMax: 0 });
      const keep = tvf.evalAt;
      tvf.evalAt = (ch, phi) => { const N = ch.length; let s = 0;
        for (let k = 0; k < N; k++) { let d = phi - (k + 0.5) * 2 * Math.PI / N; d = Math.atan2(Math.sin(d), Math.cos(d));
          s += ch[k] * (Math.abs(d) < 1e-12 ? 1 : Math.sin(N * d / 2) / (N * Math.sin(d / 2))); }
        return s; };
      const odd = runExactDecoder({ ds: [2, 4], gramMax: 0 });
      tvf.evalAt = keep;
      return { pass: res.pass, safe: res.safe, failed: res.rows.filter(x => !x.ok).map(x => x.N), dev: Math.max(...res.rows.map(x => x.floatDev)),
               nyqR2: nyq.rows.some(x => !x.r2), oddDev: Math.min(...odd.rows.map(x => x.floatDev)) };
    });
    if (!r.safe) throw new Error('an integer outgrew 2^53');
    if (!r.pass) throw new Error('the exact decoder fails at N = ' + r.failed.join(', '));
    if (!(r.dev < 1e-12)) throw new Error('the float decoder is off the exact one by ' + r.dev);
    if (!r.nyqR2) throw new Error('R2 passed a kernel with the top mode at full weight');
    if (!(r.oddDev > 1e-2)) throw new Error('the odd-N kernel in the float decoder was not caught (' + r.oddDev + ')');
  });

  /* Depth where needed (TVF §2.8): entering an octave only where its residual exceeds τ of the
     departure must hold every library shape to about τ (or to the full file's own miss, where that
     is worse) over everything the full file holds, grow as τ shrinks, and at τ = 1e-6 come in
     well under the full file's 518 sweeps. */
  await step('depth where needed', async () => {
    await page.evaluate(() => window.__labFiles.load('depth-in-tvf')); // the lab lives in labs/ (THE LABS THAT LIVE IN labs/)
    const r = await page.evaluate(() => runDepthWhereNeeded());
    if (r.rows.length < 20) throw new Error('only ' + r.rows.length + ' shapes read');
    for (const row of r.rows) {
      let prev = 0;
      for (const a of row.at) {
        if (!(a.miss <= 1.5 * Math.max(a.tau, row.full.miss))) throw new Error(`${row.key} at τ ${a.tau}: miss ${a.miss} (full ${row.full.miss})`);
        if (a.docs < prev) throw new Error(`${row.key}: fewer sweeps at a tighter τ`);
        prev = a.docs;
      }
      const tight = row.at[row.at.length - 1];
      if (!(tight.docs < row.full.docs / 2)) throw new Error(`${row.key}: ${tight.docs} sweeps at τ 1e-6 against ${row.full.docs}`);
    }
  });

  /* The walls (WLS): scored over the whole range, not only where level 3 is reached, the
     flat-walls writer holds every point off the walls to 1e-5 of the departure, where the full
     file and the where-needed file miss by percents in bands at the walls; and its walls are
     closer than theirs. The saved file uses it. */
  /* Undoing the division (UDV): one reader's quotients give back the unit circle, which misses
     every figure but the circle; three readers' quotients, crossed, give back each figure
     exactly up to its size, and with one length, exactly. */
  await step('undoing the division', async () => {
    await page.evaluate(() => window.__labFiles.load('undoing-the-division')); // the lab lives in labs/ (THE LABS THAT LIVE IN labs/)
    const r = await page.evaluate(() => undoDivisionRun().map(x => ({ key: x.key, kind: x.kind, miss: x.miss })));
    const of = k => r.filter(x => x.kind === k);
    if (of('as held').length < 5) throw new Error('only ' + of('as held').length + ' figures read');
    for (const x of of('three readers, no length').concat(of('three readers, one length')))
      if (!(x.miss < 1e-12)) throw new Error(`${x.key}, ${x.kind}: off by ${x.miss}`);
    if (!(Math.max(...of('one reader, census').map(x => x.miss)) > 0.5)) throw new Error('the census came back close to the figures');
  });

  /* SIT, re-measured (the format paper's "what the recursion found", 3): learning a shape from
     its encounters, the nested reader stays under 1% at every distance from 4 to 128 h, while
     the one sweep's error grows more than fifteenfold (23× when measured). */
  await step('learning the shapes', async () => {
    await page.evaluate(() => window.__labFiles.load('learning-a-shape-from-its-encounters')); // the lab lives in labs/ (THE LABS THAT LIVE IN labs/)
    const r = await page.evaluate(() => runShapeEncounters().rows.map(x => ({ D: x.D, eA: x.eA, eB: x.eB })));
    const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1], at = D => r.filter(x => x.D === D);
    if (r.some(x => !(x.eB < 0.01))) throw new Error('the nested reader misses by ' + Math.max(...r.map(x => x.eB)));
    const grow = med(at(128).map(x => x.eA)) / med(at(4).map(x => x.eA));
    if (!(grow > 15)) throw new Error('the one sweep grows only ×' + grow.toFixed(1) + ' from 4 to 128 h');
  });

  await step('walls', async () => {
    await page.evaluate(() => window.__labFiles.load('depth-in-tvf')); // the lab lives in labs/ (THE LABS THAT LIVE IN labs/)
    const r = await page.evaluate(() => runDepthWalls());
    if (r.rows.length < 20) throw new Error('only ' + r.rows.length + ' shapes read');
    for (const x of r.rows) {
      if (!(x.flat.all < 2e-5)) throw new Error(`${x.key}: flat walls miss by ${x.flat.all} off the walls`);
      if (!(x.full.all > 10 * x.flat.all)) throw new Error(`${x.key}: the full file misses by only ${x.full.all}`);
      if (!(Math.max(...x.flat.byWall.slice(3)) <= Math.max(...x.full.byWall.slice(3)))) throw new Error(`${x.key}: the inner walls got worse`);
    }
  });
  await step('save depth: flat walls', async () => {
    for (const key of ['circle', 'egg']) {
      const r = await page.evaluate(k => depthSaveCheck(k), key);
      if (r.why) throw new Error(`${key}: ${r.why}`);
      if (!(r.tau === 1e-6)) throw new Error(`${key}: saved with τ ${r.tau}, not the flat-walls writer`);
      if (r.readBack !== r.docs) throw new Error(`${key}: ${r.docs} sweeps written, ${r.readBack} read back`);
      if (!(r.trip < 1e-5)) throw new Error(`${key}: the round trip moved the reading by ${r.trip}`);
      if (!(r.miss < 2e-5)) throw new Error(`${key}: the saved reading misses by ${r.miss} over the range (full ${r.fullMiss})`);
    }
  });

  /* With everything selected, the buttons that act on a selection (align,
     group, order, style…) are enabled too, so the walk reaches them. Escape
     after each press can drop the selection, so it is taken again each time. */
  const selectAll = () => page.keyboard.press('ControlOrMeta+a');
  await selectAll();
  await page.waitForTimeout(SETTLE_MS);
  const ids = await page.evaluate(skip => [...document.querySelectorAll('button[id]')]
    .filter(b => b.offsetParent && !b.disabled && !skip.includes(b.id)
              && !b.closest('#settingsMenu, #confirmScrim, .pop'))
    .map(b => b.id), [...SKIP]);
  console.log(`${ids.length} toolbar buttons to press`);
  for (const id of ids){
    await selectAll();
    await step(id, () => page.evaluate(id => {
      const b = document.getElementById(id);
      if (b && !b.disabled) b.click();
    }, id));
  }
} catch (e){
  failures.push(`[${T.current}] ${e.message.split('\n')[0]}`);
}

/* CONVERT ON TOUCH (draw.html). A crowded import, 150 shapes or more, opened with exact shapes switched off in the menu
   (otherwise it opens exact, tests/exact.mjs, 'a big drawing') is held as it arrived and each shape is turned into leaves the first time something needs them. Checked on a page
   of its own, with every CDN blocked, because the importer must not need one (the path-data
   polyfill is inlined; without it a 200-path file took 40 s): 300 shapes load held; clicking
   the one in the middle converts that one and no other; the autosave keeps the rest held, and
   a reload brings them back held; select-all and the SVG export keep them held, and the export
   writes all 300; turning and resizing the selection keeps them held, and a turned shape converts
   where it was drawn. Clicking reaches every shape through the hit test, so a pass
   that reads every shape's leaves shows up here as the count dropping to 0. */
T.current = 'crowded import';
{
  const cp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  cp.on('pageerror', e => failures.push(`[crowded import] ${e.message}`));
  await cp.route(/jsdelivr|cdnjs|unpkg|fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await cp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await cp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    if (!(await cp.evaluate(() => typeof SVGPathElement.prototype.getPathData === 'function')))
      throw new Error('no getPathData with the CDNs blocked');
    // 299 small curved blobs on a grid round the middle, and one disc in the middle, drawn last
    // so it is the topmost shape under a click there.
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">';
    for (let i = 0, n = 0; n < 299; i++) {
      const cx = 25 + 50 * (i % 20), cy = 25 + 50 * Math.floor(i / 20);
      if (Math.hypot(cx - 500, cy - 500) < 160) continue;
      let d = `M${cx + 15},${cy}`;
      for (let k = 1; k <= 6; k++) {
        const a = k * Math.PI / 3, b = (k - 0.5) * Math.PI / 3;
        d += ` Q${(cx + 21 * Math.cos(b)).toFixed(2)},${(cy + 21 * Math.sin(b)).toFixed(2)} ${(cx + 15 * Math.cos(a)).toFixed(2)},${(cy + 15 * Math.sin(a)).toFixed(2)}`;
      }
      svg += `<path d="${d}Z" fill="hsl(${n % 360},60%,50%)"/>`;
      n++;
    }
    svg += '<circle cx="500" cy="500" r="120" fill="#c84"/></svg>';
    await cp.evaluate(() => { const t = document.getElementById('tSvgExact'); t.checked = false; t.dispatchEvent(new Event('change')); });
    await cp.setInputFiles('#fLoad', { name: 'crowd.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
    await cp.waitForFunction(() => window.__lazy && window.__lazy.held() === 300, null, { timeout: 30000 });
    const status = await cp.evaluate(() => document.getElementById('status').textContent);
    if (!/300 as imported/.test(status)) throw new Error('status: ' + status);
    const box = await cp.locator('#cv').boundingBox();
    await cp.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await cp.waitForTimeout(600);
    const held = await cp.evaluate(() => window.__lazy.held());
    if (held !== 299) throw new Error(`clicking one shape left ${held} of 300 held, not 299`);
    await cp.waitForFunction(() => ((localStorage.getItem('tangent.scene.v1') || '').match(/"lz":1/g) || []).length === 299,
                             null, { timeout: 15000 });
    await cp.reload({ waitUntil: 'load' });
    await cp.waitForFunction(() => window.__lazy && window.__lazy.held() === 299, null, { timeout: 30000 });
    // Whole-page actions leave held shapes held: select-all draws their halos from the
    // outlines, and the SVG export writes them from the outlines too.
    await cp.mouse.click(box.x + 5, box.y + box.height - 5);
    await cp.keyboard.press('ControlOrMeta+a');
    await cp.waitForTimeout(600);
    const heldAll = await cp.evaluate(() => window.__lazy.held());
    if (heldAll !== 299) throw new Error(`select-all left ${heldAll} of 299 held`);
    const [dl] = await Promise.all([cp.waitForEvent('download', { timeout: 30000 }),
      cp.evaluate(() => document.getElementById('bExportSvg').click())]);
    const out = await readFile(await dl.path(), 'utf8');
    const npaths = (out.match(/<path /g) || []).length;
    if (npaths !== 300) throw new Error(`the export wrote ${npaths} paths, not 300`);
    const heldExp = await cp.evaluate(() => window.__lazy.held());
    if (heldExp !== 299) throw new Error(`exporting left ${heldExp} of 299 held`);
    // Turning and resizing a held selection (the , and ] keys, the same calls the box's grips
    // make) keeps it held, and a shape converted afterwards lands where it was drawn.
    for (const k of [',', ',', ']']) await cp.keyboard.press(k);
    await cp.waitForTimeout(300);
    const heldXf = await cp.evaluate(() => window.__lazy.held());
    if (heldXf !== 299) throw new Error(`turning and resizing left ${heldXf} of 299 held`);
    const cm = await cp.evaluate(() => window.__lazy.convertMoved());
    if (!cm) throw new Error('no held shape was turned');
    const span = Math.max(cm.held[2] - cm.held[0], cm.held[3] - cm.held[1]);
    const off = Math.max(...cm.held.map((v, i) => Math.abs(v - cm.leaves[i])));
    if (!(off < 0.05 * span)) throw new Error(`a turned shape converted ${off} off its held box (span ${span})`);
  } catch (e){
    failures.push(`[crowded import] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} crowded import converts on touch`);
  await cp.close();
}

/* The selection's options are the strip's (13 Nov 2026, Tom: "When a shape is selected move the options to the footer.
   Remove them from the bottom of the selection"): with a shape selected the strip at the foot shows the track as a
   slider and the panel's buttons as tiles, nothing is under the box, the track's slider writes to the shape (one undo
   step), a tile presses its button, and with nothing selected the strip goes back to the drawing's shapes. */
T.current = 'the selection\'s options in the strip';
{
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[selection's options] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await sp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    await sp.evaluate(() => { window.__strip.open('add'); document.querySelector('#addRing .add-pick[data-shape="circle"]').click(); window.__strip.open(null); });
    await sp.keyboard.press('Escape');
    await sp.mouse.click(1200, 120);
    await sp.waitForTimeout(300);
    if (await sp.evaluate(() => window.__strip.mode) !== null) throw new Error('with nothing selected the strip is not the drawing\'s');
    await sp.mouse.click(640, 400);
    await sp.waitForTimeout(300);
    // every button is a tile, the ones that cannot act disabled (Tom: "All buttons should be visible, just disabled when
    // not available"), and the track is under the box again (Tom: "The slider should be returned to the selection box")
    const st = await sp.evaluate(() => ({ mode: window.__strip.mode, slider: !!document.querySelector('.sel-slider'),
      tiles: [...document.querySelectorAll('.add-strip > .controls[data-mode="select"] .sel-btn')].map(t => (t.disabled ? '-' : '+') + t.dataset.name),
      under: !!window.__box.track() }));
    if (st.mode !== 'select' || st.slider || st.tiles.length !== 9 || !st.tiles.some(t => /bt-fit$/.test(t)) || st.tiles.some(t => /bt-mode/.test(t)) || !st.tiles.includes('-bt-union') || !st.tiles.includes('-bt-unpush') || !st.under)
      throw new Error('a circle selected, the strip says ' + JSON.stringify(st));
    // the track under the box: dragged end to end it writes to the shape, and one undo puts it back
    const tr = await sp.evaluate(() => window.__box.track()), cv = await sp.locator('#cv').boundingBox();
    const k0 = tr.knobX;
    await sp.mouse.move(cv.x + tr.knobX, cv.y + tr.y); await sp.mouse.down();
    await sp.mouse.move(cv.x + tr.bx, cv.y + tr.y, { steps: 6 }); await sp.mouse.up();
    await sp.waitForTimeout(300);
    const k1 = await sp.evaluate(() => window.__box.track().knobX);
    if (!(k1 > k0 + 5)) throw new Error(`the track dragged right went from ${k0} to ${k1}`);
    await sp.keyboard.press('ControlOrMeta+z');
    await sp.waitForTimeout(300);
    if (Math.abs(await sp.evaluate(() => window.__box.track().knobX) - k0) > 1) throw new Error('one undo did not put the track back');
    // the mode switch stands beside the rotate grip (15 Nov 2026, Tom: "a small toggle next to the rotate button on the
    // top of the selection box"), not in the strip: a press turns the circle to leaves, the tiles staying where they were
    const order = st.tiles.map(t => t.slice(1)).join();
    const m0 = await sp.evaluate(() => { const b = window.__box.button('bt-mode'), h = window.__box.handles().rot;
      return [window.__box.mode(), String(!!b && b.cx > h[0] && Math.abs(b.cy - h[1]) < 1 && b.cx - h[0] < 60 && window.__box.hit(b.cx, b.cy) === 'bt-mode')]; });
    const bt = await sp.evaluate(() => window.__box.button('bt-mode'));
    await sp.mouse.click(cv.x + bt.cx, cv.y + bt.cy);
    await sp.waitForTimeout(300);
    const m1 = await sp.evaluate(() => [window.__box.mode(), 'true',
      [...document.querySelectorAll('.add-strip > .controls[data-mode="select"] .sel-btn')].map(t => t.dataset.name).join(),
      false]); // (no tile left in the strip turns on or off with the mode alone for one circle, since Dash left it)
    if (m1[0] === m0[0] || m0[1] !== 'true' || m1[2] !== order || m1[3] !== false)
      throw new Error(`the mode toggle: ${JSON.stringify(m0)} → ${JSON.stringify(m1)}`);
    await sp.keyboard.press('Escape');
    await sp.mouse.click(1200, 120);
    await sp.waitForTimeout(300);
    const back = await sp.evaluate(() => [window.__strip.mode, getComputedStyle(document.getElementById('shapeScroller')).visibility]);
    if (back[0] !== null || back[1] !== 'visible') throw new Error('deselected, the strip is ' + JSON.stringify(back));
  } catch (e){
    failures.push(`[selection's options] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the selection's options in the strip`);
  await sp.close();
}

/* The drawing's strip holds still while it is put away (13 Nov 2026, Tom: "Stop panning the shapes if the main shape
   footer bar is not open"). A pick on the canvas turned it to the shape picked, though the selection's buttons were
   taking the strip, so it came back somewhere else; now it comes back as it was left. */
T.current = 'the strip holds still while put away';
{
  // 1200 wide, so the 18 tiles are a ring: since 27 Nov 2026 (THE SHAPE BROWSER IS THE RING READ FROM ONE VANTAGE TOO)
  // tiles that fit side by side stand as a row and do not turn, and 18 fit across 1400
  const hp = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  hp.on('pageerror', e => failures.push(`[strip holds] ${e.message}`));
  await hp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await hp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await hp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1800 100">';
    for (let i = 0; i < 18; i++) svg += `<circle cx="${50 + i * 100}" cy="50" r="40" fill="#c84"/>`;
    await hp.setInputFiles('#fLoad', { name: 'row.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg + '</svg>') });
    await hp.waitForTimeout(1500);
    const cv = await hp.locator('#cv').boundingBox();
    await hp.evaluate(() => window.__box.select([15]));
    const bx = await hp.evaluate(() => window.__box.handles().box);
    // (a click on the empty drawing puts the foot away since 6 Dec, A CLICK ON THE EMPTY DRAWING DOES IT: brought back, since the strip is what is measured)
    const clear = async () => { await hp.keyboard.press('Escape'); await hp.mouse.click(700, 150); await hp.evaluate(() => window.__foot.set(false)); await hp.waitForTimeout(400); };
    await clear();
    const tiles = () => hp.evaluate(() => [...document.querySelectorAll('#shapeScroller .shape-tile')].filter(t => t.style.display !== 'none')
      .map(t => t.dataset.idx + '@' + Math.round(t.getBoundingClientRect().left)).join(' '));
    const t0 = await tiles();
    await hp.mouse.click(cv.x + (bx.x0 + bx.x1) / 2, cv.y + (bx.y0 + bx.y1) / 2);
    await hp.waitForTimeout(400);
    if (await hp.evaluate(() => window.__strip.mode) !== 'select') throw new Error('a shape picked on the canvas did not bring its options');
    await clear();
    const t1 = await tiles();
    if (t1 !== t0) throw new Error('the strip moved while put away: ' + t0 + ' → ' + t1);
    // and panning the strip only turns it (Tom: "The fix is to not select the shape when panning the footer"): a drag
    // and a wheel on it select nothing, so the strip stays the drawing's
    const tb = await hp.locator('#shapeScroller .shape-tile').first().boundingBox(), y = tb.y + tb.height / 2;
    await hp.mouse.move(400, y); await hp.mouse.down(); await hp.mouse.move(900, y, { steps: 12 }); await hp.mouse.up();
    await hp.waitForTimeout(1200);
    for (let k = 0; k < 4; k++) { await hp.mouse.move(700, y); await hp.mouse.wheel(0, 120); await hp.waitForTimeout(100); }
    await hp.waitForTimeout(500);
    const pan = await hp.evaluate(() => ({ strip: window.__strip.mode, selected: !!window.__box.handles() }));
    const t2 = await tiles();
    if (pan.strip !== null || pan.selected || t2 === t1) throw new Error('panning the strip: ' + JSON.stringify(pan) + (t2 === t1 ? ', and it did not turn' : ''));
  } catch (e) {
    failures.push(`[strip holds] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the strip holds still while put away, and a pan selects nothing`);
  await hp.close();
}

/* THE SHAPE BAR WRAPS AROUND (24 Dec 2026, Tom: "the shape toolbar is broken, it does not wrap around like the other
   toolbars"): as a crowded strip is dragged every tile in view moves the way of the hand, none standing still at an end; the
   last shape has the first beside it; and turned on and on one way it comes round to where it began, every shape having
   passed the middle in order. */
T.current = 'the shape bar wraps around';
for (const [w, n] of [[1200, 24], [390, 9]]) {
  const bp = await browser.newPage({ viewport: { width: w, height: 800 } });
  bp.on('pageerror', e => failures.push(`[shape bar ${w}] ${e.message}`));
  await bp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await bp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await bp.waitForFunction(() => window.__box && window.__foot, null, { timeout: 60000 });
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n * 100} 100">`;
    for (let i = 0; i < n; i++) svg += `<circle cx="${50 + i * 100}" cy="50" r="${20 + i}" fill="#c84"/>`;
    await bp.setInputFiles('#fLoad', { name: 'many.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg + '</svg>') });
    await bp.waitForFunction(() => document.querySelector('#shapeScroller.turns'), null, { timeout: 15000 });
    await bp.evaluate(() => { window.__box.select([]); window.__foot.set(false); });
    await bp.waitForFunction(() => window.__strip.mode === null, null, { timeout: 10000 });
    const tiles = () => bp.evaluate(() => [...document.querySelectorAll('#shapeScroller .shape-tile')].filter(t => t.style.display !== 'none')
      .map(t => [+t.dataset.idx, parseFloat(t.style.left)]).sort((a, b) => a[1] - b[1]));
    const middle = ts => ts.reduce((a, t) => Math.abs(t[1] - w / 2) < Math.abs(a[1] - w / 2) ? t : a);
    const inOrder = ts => ts.every((t, i) => !i || t[0] === (ts[i - 1][0] + 1) % n);
    const y = (await bp.locator('#shapeScroller .shape-tile').first().boundingBox()).y + 36;
    // a small drag, held: every tile in view both before and after has gone with the hand
    const t0 = await tiles();
    await bp.mouse.move(w / 2, y); await bp.mouse.down(); await bp.mouse.move(w / 2 - 40, y, { steps: 5 });
    const t1 = new Map(await tiles()), still = t0.filter(t => t1.has(t[0]) && !(t1.get(t[0]) < t[1] - 10));
    await bp.mouse.up();
    if (still.length || !inOrder(t0)) throw new Error('dragged 40px left, these did not go with it: ' + JSON.stringify(still) + ' of ' + JSON.stringify(t0));
    // a lap and more by the wheel: in order, the last beside the first, and round to the start
    const seen = [];
    await bp.mouse.move(w / 2, y);
    for (let k = 0; k < 6 * n && seen.length <= n + 1; k++) {
      await bp.mouse.wheel(0, 120);
      await bp.waitForTimeout(20);
      const ts = await tiles(), m = middle(ts)[0];
      if (!inOrder(ts)) throw new Error('the tiles are out of order: ' + ts.map(t => t[0]));
      if (seen.at(-1) !== m) seen.push(m);
    }
    if (seen.length < n + 2 || !seen.every((m, i) => !i || m === (seen[i - 1] + 1) % n)) throw new Error('turned one way the middle held ' + seen);
  } catch (e) {
    failures.push(`[shape bar ${w}] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the shape bar wraps around, ${n} shapes at ${w}px`);
  await bp.close();
}

/* Few shapes lie as a centred row (13 Nov 2026, Tom: "If the number of shapes width is less then the width of the screen
   then you should center the shapes, as the wrap around is not needed"): five tiles stand in their order, a pitch apart,
   centred on the strip, and a drag across them does not turn them. */
T.current = 'few shapes lie as a centred row';
{
  const rp = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  rp.on('pageerror', e => failures.push(`[centred row] ${e.message}`));
  await rp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await rp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await rp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 100">';
    for (let i = 0; i < 5; i++) svg += `<circle cx="${50 + i * 100}" cy="50" r="40" fill="#c84"/>`;
    await rp.setInputFiles('#fLoad', { name: 'five.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg + '</svg>') });
    await rp.waitForTimeout(1500);
    // (a click on the empty drawing puts the foot away since 6 Dec, A CLICK ON THE EMPTY DRAWING DOES IT: brought back, since the strip is what is measured)
    await rp.keyboard.press('Escape'); await rp.mouse.click(700, 150); await rp.evaluate(() => window.__foot.set(false)); await rp.waitForTimeout(400);
    const row = () => rp.evaluate(() => {
      const s = document.getElementById('shapeScroller').getBoundingClientRect();
      const t = [...document.querySelectorAll('#shapeScroller .shape-tile')].filter(e => e.style.display !== 'none')
        .map(e => { const r = e.getBoundingClientRect(); return [+e.dataset.idx, r.left + r.width / 2]; });
      return { mid: s.left + s.width / 2, t };
    });
    const r0 = await row();
    const xs = r0.t.map(a => a[1]), order = r0.t.slice().sort((a, b) => a[1] - b[1]).map(a => a[0]).join();
    const centre = (Math.min(...xs) + Math.max(...xs)) / 2;
    if (r0.t.length !== 5 || order !== '0,1,2,3,4' || Math.abs(centre - r0.mid) > 2)
      throw new Error('five shapes in the strip: ' + JSON.stringify(r0));
    const y = (await rp.locator('#shapeScroller .shape-tile').first().boundingBox()).y + 36;
    await rp.mouse.move(400, y); await rp.mouse.down(); await rp.mouse.move(900, y, { steps: 12 }); await rp.mouse.up();
    await rp.waitForTimeout(1000);
    if (JSON.stringify((await row()).t) !== JSON.stringify(r0.t)) throw new Error('a drag turned a row that fits');
  } catch (e) {
    failures.push(`[centred row] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} few shapes lie as a centred row`);
  await rp.close();
}

/* 14 Nov 2026, Tom: "1) when select an object, show the selection footer. 2) remove the group button in the top toolbar.
   3) show the offset and corner button panels above the footer, the same way as you do with the fill slider panel."
   A shape picked with the Shapes library or Fill's colours up brings the selection's options; Group is not on the top
   bar; Offset and Corners open just above their tiles. */
T.current = 'the selection takes the strip';
{
  const qp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  qp.on('pageerror', e => failures.push(`[selection takes] ${e.message}`));
  await qp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await qp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await qp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><rect x="10" y="10" width="80" height="80" fill="#c84"/>'
      + '<rect x="110" y="10" width="80" height="80" fill="#48c"/><rect x="210" y="10" width="80" height="80" fill="#4c8"/></svg>';
    await qp.setInputFiles('#fLoad', { name: 'three.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
    await qp.waitForTimeout(1500);
    if (await qp.evaluate(() => !!document.querySelector('.topbar #bGroup'))) throw new Error('Group is still on the top bar');
    const cv = await qp.locator('#cv').boundingBox();
    const at = [];
    for (const i of [0, 1, 2]) {
      await qp.evaluate(i => window.__box.select([i]), i);
      const b = await qp.evaluate(() => window.__box.handles().box);
      at.push([cv.x + (b.x0 + b.x1) / 2, cv.y + (b.y0 + b.y1) / 2]);
    }
    await qp.evaluate(() => window.__box.select([]));
    await qp.waitForTimeout(300);
    const seen = [];
    for (const [m, i] of [['add', 1], ['fill', 2]]) {
      await qp.evaluate(m => window.__strip.open(m), m);
      await qp.mouse.click(...at[i]);
      await qp.waitForTimeout(400);
      seen.push(m + '→' + await qp.evaluate(() => window.__strip.mode));
    }
    // a shape added from the library keeps the library up, though the new shape is selected
    await qp.evaluate(() => { window.__strip.open('add'); document.querySelector('#addRing .add-pick[data-shape="circle"]').click(); });
    await qp.waitForTimeout(400);
    seen.push('added→' + await qp.evaluate(() => window.__strip.mode));
    if (seen.join() !== 'add→select,fill→select,added→add') throw new Error('picks: ' + seen.join());
    // Offset and Corners stand above their tiles
    await qp.evaluate(() => { window.__strip.open(null); window.__box.select([0]); });
    await qp.waitForTimeout(400);
    // Round and Corners are one tile, and Offset and the knife left the strip (14 Nov 2026, Tom: "merge round corners and
    // remove offset and knife"): on an exact square Round opens the corners panel, over its tile
    const names = await qp.evaluate(() => [...document.querySelectorAll('.add-strip [data-mode="select"] .sel-btn')].map(t => t.dataset.name));
    if (['bt-corners', 'bt-offset', 'bt-knife'].some(n => names.includes(n)) || !names.includes('bt-roundoff')) throw new Error('the tiles: ' + names.join());
    for (const [tile, tool] of [['bt-roundoff', 'cornersTool']]) {
      const b = await qp.evaluate(n => window.__box.button(n), tile);
      if (!b) throw new Error(tile + ' is not a tile to press');
      await qp.mouse.click(cv.x + b.cx, cv.y + b.cy);
      await qp.waitForTimeout(300);
      const r = await qp.evaluate(([n, id]) => { const t = document.querySelector('.sel-btn[data-name="' + n + '"]').getBoundingClientRect(),
        e = document.getElementById(id), r = e.getBoundingClientRect();
        return { open: e.classList.contains('open'), gap: Math.round(r.top - t.bottom) /* (under its tile since 22 Dec 2026) */, mid: Math.round((r.left + r.right) / 2 - (t.left + t.right) / 2) }; }, [tile, tool]);
      if (!r.open || r.gap < 0 || r.gap > 20 || Math.abs(r.mid) > 4) throw new Error(tool + ' over its tile: ' + JSON.stringify(r));
      await qp.mouse.click(cv.x + b.cx, cv.y + b.cy);
      await qp.waitForTimeout(300);
    }
  } catch (e) {
    failures.push(`[selection takes] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the selection takes the strip; Group off the bar; Round opens Corners over its tile`);
  await qp.close();
}

/* The arrow tool draws its line (14 Nov 2026, Tom: "the arrow tool should draw the line and the arrows, dont require a line
   be drawn and selected"): Arrows on the top bar is always there, turns the strip to the four choices, and a drag on the
   drawing makes an exact open line with the heads lit there, both ends once "both" is picked. */
T.current = 'the arrow tool';
{
  const ap = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  ap.on('pageerror', e => failures.push(`[arrow tool] ${e.message}`));
  await ap.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await ap.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await ap.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const n0 = await ap.evaluate(() => window.__box.count());
    if (await ap.evaluate(() => document.getElementById('bArrows').disabled)) throw new Error('Arrows is disabled with nothing selected');
    await ap.click('#bArrows');
    if (await ap.evaluate(() => window.__strip.mode) !== 'arrows') throw new Error('Arrows did not turn the strip to its choices');
    const drag = async (x0, y0, x1, y1) => { await ap.mouse.move(x0, y0); await ap.mouse.down(); await ap.mouse.move(x1, y1, { steps: 8 }); await ap.mouse.up(); await ap.waitForTimeout(300); };
    await drag(300, 200, 700, 260);
    await ap.click('.add-strip [data-mode="arrows"] [data-arrows="2"]');
    await drag(300, 500, 700, 560);
    const r = await ap.evaluate(() => ({ n: window.__box.count(), mode: window.__strip.mode,
      heads: [...document.querySelectorAll('.add-strip [data-mode="arrows"] [data-arrows]')].map(t => t.classList.contains('on')).join() }));
    // the two arrows export as lines with heads: one at the end of the first, two on the second
    const [dl] = await Promise.all([ap.waitForEvent('download', { timeout: 30000 }), ap.evaluate(() => document.getElementById('bExportSvg').click())]);
    const svg = await readFile(await dl.path(), 'utf8');
    const heads = (svg.match(/<path d="M[^"]*Z" fill="[^"]*" stroke="none"/g) || []).length;
    if (r.n !== n0 + 2 || r.mode !== 'arrows' || r.heads !== 'false,false,true,false,false' || heads !== 3)
      throw new Error('arrows drawn: ' + JSON.stringify({ ...r, n0, heads }));
    // an open head, a V (27 Dec 2026, Tom: "yes, work on V-shaped arrows next"), chosen with no arrows chosen: at the line's end, and lit
    await ap.click('.add-strip [data-mode="arrows"] [data-arrows="0"]');
    await ap.evaluate(() => document.querySelector('.add-strip [data-mode="arrows"] [data-head="open"]').click()); // (round the strip, off the screen just now)
    await drag(300, 350, 700, 410);
    const v = await ap.evaluate(() => [window.__box.tvfScene().items.filter(i => i.arrows).map(i => i.arrows + ' ' + (i.head || '')).join('|'),
      [...document.querySelectorAll('.add-strip [data-mode="arrows"] :is([data-head], [data-arrows]).on')].map(t => t.dataset.head || t.dataset.arrows).join()].join(' lit '));
    if (v !== 'end |both |end 0,0,0,1 lit open,1') throw new Error('an open arrow drawn: ' + v);
    // …and its colour, chosen in the panel over its tile, which it leaves lit (the same day, Tom: "yes, work on arrowhead colours next")
    await ap.evaluate(() => document.querySelector('.add-strip [data-mode="arrows"] [data-head-ink]').click());
    await ap.click('#spHeadGrid .sw[title="#3aa758"]');
    await drag(300, 420, 700, 480);
    const c = await ap.evaluate(() => [window.__box.tvfScene().items.map(i => i.headColor || '-').slice(-4).join(), document.querySelector('.add-strip [data-mode="arrows"] [data-head-ink]').classList.contains('on'), !!document.querySelector('#headPop.open')].join(' '));
    if (c !== '-,-,-,#3aa758 true false') throw new Error('an arrow with a green head: ' + c);
    // …and a hollow one, see-through, and diamonds
    for (const [i, [kind, want]] of [['hollow', '0,0,0,0.8,none'], ['diamond', '0,0,-1'], ['hollow-diamond', '0,0,-1,0.8,none']].entries()) {
      await ap.evaluate(k => document.querySelector(`.add-strip [data-mode="arrows"] [data-head="${k}"]`).click(), kind);
      await drag(300, 280 + 50 * i, 700, 340 + 50 * i);
      const drawn = await ap.evaluate(() => window.__box.tvfScene().items.map(i => i.head || '').pop() + ' ' + [...document.querySelectorAll('.add-strip [data-mode="arrows"] [data-head].on')].map(t => t.dataset.head));
      if (drawn !== want + ' ' + kind) throw new Error('an arrow with a ' + kind + ' head: ' + drawn);
    }
    // …and another at its start, chosen in the panel over its tile, which has it at both ends (the same day, Tom: "Work on two heads next")
    await ap.evaluate(() => document.querySelector('.add-strip [data-mode="arrows"] [data-start]').click());
    await ap.click('#spStartGrid [data-kind="open"]');
    await drag(300, 550, 700, 600);
    const two = await ap.evaluate(() => { const i = window.__box.tvfScene().items.pop(); return [i.arrows, i.head, i.startHead, [...document.querySelectorAll('.add-strip [data-mode="arrows"] :is([data-head], [data-start], [data-arrows]).on')].map(t => t.getAttribute('aria-label')), document.querySelector('#startPop').classList.contains('open')].join(' | '); });
    if (two !== 'both | 0,0,-1,0.8,none | 0,0,0,1 | Hollow diamond arrowhead,Start arrowhead,Arrows at both ends | false') throw new Error('an arrow with two heads: ' + two);
  } catch (e) {
    failures.push(`[arrow tool] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the arrow tool draws its line and heads`);
  await ap.close();
}

/* A new line is like the drawing's own (30 Dec 2026, Tom: "yes, merge 274 when green and work on new arrows next"): in an
   opened file the next arrow takes the commonest arrow's colour, width, corners and head, its head where the drag ends;
   a line selected when the tool is opened is taken after instead; a choice in the strip stays, till another file is
   opened, and one with no line in it has the editor's own again. */
T.current = 'a new line is like the others';
{
  const lp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  lp.on('pageerror', e => failures.push(`[a new line like the others] ${e.message}`));
  await lp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await lp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await lp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const file = inside => ({ name: 'arrows.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><defs><marker id="a" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z"/></marker></defs>' + inside + '</svg>') }),
      open = async (inside, n) => { await lp.setInputFiles('#fLoad', file(inside)); await lp.waitForFunction(n => window.__box.count() === n, n, { timeout: 20000 }); },
      tool = async () => { await lp.evaluate(() => window.__strip.open(null)); await lp.click('#bArrows'); },
      choose = q => lp.evaluate(q => document.querySelector('.add-strip [data-mode="arrows"] ' + q).click(), q),
      draw = async y => { await lp.mouse.move(420, y); await lp.mouse.down(); await lp.mouse.move(800, y + 12, { steps: 6 }); await lp.mouse.up();
        return lp.evaluate(() => { const i = window.__box.tvfScene().items.pop(); return [i.stroke, i.widthUnit ? i.width.toFixed(4) : i.width, i.arrows, i.head, i.headColor, i.dash ? 'dashed' : ''].join(' '); }); },
      want = (what, was, right) => { if (was !== right) throw new Error(what + ': ' + was + ', not ' + right); };
    // two thick blue arrows, one with its head at the line's start, a thin red dashed one, and three grey lines
    await open('<rect x="10" y="10" width="80" height="50" fill="#dde"/><path d="M100 40H300" stroke="#3a7bd0" stroke-width="3" marker-start="url(#a)"/><path d="M100 80H300" stroke="#3a7bd0" stroke-width="3" marker-end="url(#a)"/><path d="M100 120H300" stroke="#d04040" stroke-width="1" stroke-dasharray="4 2" marker-end="url(#a)"/><path d="M10 200H390" stroke="#888"/><path d="M10 220H390" stroke="#888"/><path d="M10 240H390" stroke="#888"/>', 7);
    await tool();
    want('the commonest arrow\'s', await draw(640), '#3a7bd0 0.0142 end 5,5 #000000 ');
    await tool(await lp.evaluate(() => window.__box.select([3])));
    want('the one selected\'s', await draw(670), '#d04040 0.0047 end 5,5 #000000 dashed');
    want('the strip', await lp.evaluate(() => [...document.querySelectorAll('.add-strip [data-mode="arrows"] :is([data-dash], [data-head], [data-arrows]).on')].map(t => t.getAttribute('aria-label')).join()), 'Dashed,Filled arrowhead,Arrow at the end');
    // a choice stays, and its size and colour are the drawing's
    await choose('[data-head="open"]');
    await tool(await lp.evaluate(() => window.__box.select([])));
    want('with another head chosen', await draw(610), '#3a7bd0 0.0142 end 5,5,0,1 #000000 dashed');
    // a file with lines and no arrows gives them its colour and width, and one with no line has the editor's own
    await open('<path d="M10 200H390" stroke="#3aa758" stroke-width="2"/><rect x="10" y="10" width="80" height="50" fill="#dde"/>', 2);
    await tool();
    want('the lines\'', await draw(640), '#3aa758 0.0095 end   ');
    await open('<rect x="10" y="10" width="80" height="50" fill="#dde"/>', 1);
    await tool();
    want('the editor\'s own', await draw(640), '#d4a052 2 end   ');
  } catch (e) {
    failures.push(`[a new line like the others] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a new line is like the others`);
  await lp.close();
}

/* New boxes and words are like the drawing's own (31 Dec 2026, Tom: "yes", asked whether to make them match the opened
   drawing). A box takes the fill, the line and the round corners of the commonest of those with words on them, and words
   their font, weight and colour, where that can be read. One drawn round what is there has no fill, a shape that is
   selected first is taken after instead, a choice in the strip stays, and a drawing with no words has the editor's own. */
T.current = 'new boxes and words are like the others';
{
  const np = await browser.newPage({ viewport: { width: 1280, height: 800 } }), before = failures.length;
  np.on('pageerror', e => failures.push(`[new boxes and words like the others] ${e.message}`));
  await np.route(/fonts\.g/, r => r.abort());
  try {
    await np.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await np.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const open = async (inside, paper) => {
        await np.evaluate(() => { window.__strip.open(null); window.__was = window.__lab.state.subpaths; });
        await np.setInputFiles('#fLoad', { name: 'boxes.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100" font-family="Nowhere Sans, monospace" font-size="14">${inside}</svg>`) });
        await np.waitForFunction(() => window.__lab.state.subpaths !== window.__was && window.__lab.state.subpaths.length > 0, null, { timeout: 20000 });
        // the drawing above, and room for new things under it
        await np.evaluate(paper => { const st = window.__lab.state, v = st.view; if (paper) st.paper = paper; v.autofit = false; v.zoom *= 0.8; v.panY -= 0.5 / v.zoom; window.dispatchEvent(new Event('resize')); }, paper);
      },
      tool = (mode, pick) => np.evaluate(([mode, pick]) => { window.__strip.open(null); window.__box.select(pick); window.__strip.open(mode); return [...document.querySelectorAll(`.add-strip [data-mode="${mode}"] .on`)].map(t => t.getAttribute('aria-label')).join(); }, [mode, pick || []]),
      // the last shape: its fill, its line's colour, its line's width and its corners' size against those of the shape at `like`
      drawn = async (a, b, like) => { await np.mouse.move(...a); await np.mouse.down(); await np.mouse.move(...b, { steps: 4 }); await np.mouse.up();
        return np.evaluate(like => { const S = window.__lab.state.subpaths, s = S[S.length - 1], w = q => q.lineStyle && q.lineStyle.w, q = S[like], r = s._lazy.round;
          return [s.fill && s.fill.color, s.stroke, q && w(q) ? +(w(s) / w(q)).toFixed(2) : s.lineWidth, r && r[0] > 0 ? (r[0] / (q._lazy.box[3] - q._lazy.box[1])).toFixed(2) : 'sharp', s._lazy.x.length].join(' '); }, like); },
      typed = async (x, y, text) => { await np.mouse.click(x, y); await np.waitForSelector('#textAt textarea', { timeout: 5000 }); await np.keyboard.type(text); await np.keyboard.press('Enter'); await np.waitForSelector('#textAt', { state: 'detached', timeout: 5000 });
        return np.evaluate(() => { const S = window.__lab.state.subpaths, s = S[S.length - 1], m = s.textMeta; return [m.text, s.fill.color, m.family, m.bold, m.italic].join(' '); }); },
      want = (what, was, right) => { if (was !== right) throw new Error(`${what}: ${was}, not ${right}`); },
      two = '<rect x="10" y="10" width="80" height="40" rx="8" fill="#ddffff" stroke="#336699" stroke-width="2"/><rect x="110" y="10" width="80" height="40" rx="8" fill="#ddffff" stroke="#336699" stroke-width="2"/><rect x="210" y="10" width="80" height="40" fill="#ffeecc" stroke="#cc6600"/><rect x="310" y="10" width="80" height="40" fill="#101010"/>',
      words = '<g text-anchor="middle"><text x="50" y="35" font-weight="700" fill="#225588">One</text><text x="150" y="35" font-weight="700" fill="#225588">Two</text><text x="250" y="35" fill="#663300">Three</text></g>';
    await open(two + words);
    want('the tile that is lit', await tool('shape'), 'Rounded rectangle');
    want('a box', await drawn([420, 560], [560, 640], 0), '#ddffff #336699 1 0.20 4');
    want('a box round it', await drawn([400, 540], [600, 670], 0), ' #336699 1 0.20 4');
    want('the tile for the one selected', await tool('shape', [2]), 'Rectangle');
    want('a box like the one selected', await drawn([700, 560], [840, 640], 2), '#ffeecc #cc6600 1 sharp 4');
    await np.evaluate(() => document.querySelector('.add-strip [data-mode="shape"] [data-kind="ellipse"]').click());
    want('the tile that was chosen', await tool('shape'), 'Ellipse');
    want('an ellipse', (await drawn([900, 560], [1040, 640], 0)).split(' ').slice(0, 3).join(' '), '#ddffff #336699 1');
    await tool('text');
    want('words on a box', await typed(490, 600, 'Four'), 'Four #225588 monospace true false');
    want('words on the paper', await typed(200, 600, 'free'), 'free #225588 monospace true false');
    const dark = await np.evaluate(() => { const L = window.__lab, st = L.state, r = document.getElementById('cv').getBoundingClientRect(), k = Math.min(r.width, r.height) * 0.4 * st.view.zoom, b = st.subpaths[3]._lazy.box; return [r.left + r.width / 2 + ((b[0] + b[2]) / 2 - st.view.panX) * k, r.top + r.height / 2 - ((b[1] + b[3]) / 2 - st.view.panY) * k]; });
    want('words on a dark box', await typed(...dark, 'dark'), 'dark #ffffff monospace true false');
    // files that draw the line of a box as a shape of its own, closed or not, and one with no words
    for (const d of ['M10 10H90V50H10Z', 'M10 10H90V50H10V10']) {
      await open(`<rect x="10" y="10" width="80" height="40" fill="#ddffff"/><path d="${d}" fill="none" stroke="#336699" stroke-width="2"/><text x="20" y="35" fill="#225588">One</text><path d="M90 30H300" stroke="#888"/>`);
      await tool('shape');
      want('a box whose line is a shape of its own, ' + d, await drawn([420, 560], [560, 640], 1), '#ddffff #336699 1 sharp 4');
    }
    await open('<circle cx="200" cy="50" r="40" fill="#ddffff" stroke="#336699"/>', 'white');
    await tool('shape');
    want('a box in a drawing with no words', await drawn([420, 560], [560, 640]), '   sharp 4');
    await tool('text');
    want('words on white paper', (await typed(200, 600, 'free')).split(' ').slice(0, 2).join(' '), 'free #111111');
  } catch (e) {
    failures.push(`[new boxes and words like the others] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} new boxes and words are like the others`);
  await np.close();
}

/* The page of an opened file grows (31 Dec 2026, Tom: "yes", asked whether to make the drawing's page grow when something is
   added beside it). A box drawn past its edge, words typed below it and a box dragged off it are on it afterwards, with the
   room that the drawing has at its edges; a frame inside the edge and a bar across it go out with it, and one undo takes it
   all back. Pulled in by hand it stays so, and a box with things on it that was drawn here is no page. */
T.current = 'the page grows with what is put beside it';
{
  const gp = await browser.newPage({ viewport: { width: 1280, height: 800 } }), before = failures.length;
  gp.on('pageerror', e => failures.push(`[the page grows] ${e.message}`));
  await gp.route(/fonts\.g/, r => r.abort());
  try {
    await gp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await gp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const box = x => `<rect x="${x}" y="50" width="80" height="40" fill="#ddeeff" stroke="#336699"/><text x="${x + 40}" y="75" text-anchor="middle" font-size="14">Step</text>`;
    await gp.setInputFiles('#fLoad', { name: 'page.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 110"><rect width="400" height="110" rx="6" fill="#ffffff"/><rect x="4" y="4" width="392" height="102" fill="none" stroke="#999999"/><rect x="4" y="4" width="392" height="20" fill="#336699"/>${box(20)}${box(160)}${box(300)}</svg>`) });
    await gp.waitForFunction(() => window.__lab.state.subpaths.length > 8, null, { timeout: 20000 });
    // half as large, the page's left and top where they were; at(x, y): a place of the file on the screen; box(i): a shape's in the file's units
    await gp.evaluate(() => { const L = window.__lab, v = L.state.view, b = L.state.subpaths[0]._lazy.box, k = (b[2] - b[0]) / 400;
      v.autofit = false; v.zoom *= 0.5; window.dispatchEvent(new Event('resize'));
      window.__file = (x, y) => { const r = document.getElementById('cv').getBoundingClientRect(), m = Math.min(r.width, r.height) * 0.4 * v.zoom; return [r.left + r.width / 2 + (b[0] + x * k - v.panX) * m, r.top + r.height / 2 - (b[3] - y * k - v.panY) * m]; };
      window.__at = i => { const q = L.boxOfIndices([i]); return [(q.minx - b[0]) / k, (b[3] - q.maxy) / k, (q.maxx - b[0]) / k, (b[3] - q.miny) / k].map(v => Math.round(v)).join(); }; });
    const at = (x, y) => gp.evaluate(([x, y]) => window.__file(x, y), [x, y]),
      drag = async (a, b) => { await gp.mouse.move(...await at(...a)); await gp.mouse.down(); await gp.mouse.move(...await at(...b), { steps: 6 }); await gp.mouse.up(); },
      where = () => gp.evaluate(() => [0, 1, 2].map(window.__at).join(' ')),
      // (to a unit: a mouse goes by pixels)
      want = async (what, right, was) => { was = was || await where(); const [A, B] = [was, right].map(t => t.split(/[ ,]/)); if (A.length !== B.length || A.some((v, i) => Math.abs(v - B[i]) > 1)) throw new Error(`${what}: ${was}, not ${right}`); },
      opened = '0,0,400,110 4,4,396,106 4,4,396,24',
      key = async k => { await gp.keyboard.press(k); await gp.waitForTimeout(60); };
    await want('as opened', opened);
    await gp.evaluate(() => window.__strip.open('shape'));
    await drag([350, 30], [390, 45]);
    await want('with a box drawn on it', opened);
    await drag([440, 50], [520, 90]);
    // the least room but one is 4: the bar has 4 on three sides
    await want('with a box drawn beside it', '0,0,524,110 4,4,520,106 4,4,520,24');
    await gp.evaluate(() => window.__strip.open('text'));
    await gp.mouse.click(...await at(100, 180));
    await gp.waitForSelector('#textAt textarea', { timeout: 5000 });
    await gp.keyboard.type('a note');
    await gp.keyboard.press('Enter');
    await gp.waitForSelector('#textAt', { state: 'detached', timeout: 5000 });
    const low = await gp.evaluate(() => { const S = window.__lab.state.subpaths, W = S.map((s, i) => s.textMeta ? +window.__at(i).split(',')[3] : 0); return [window.__at(0), Math.max(...W), S[S.length - 1].fill.color]; });
    if (Math.abs(low[0].split(',')[3] - low[1] - 4) > 1 || low[2] !== '#000000') throw new Error('with words below it: ' + low.join(' '));
    for (let i = 0; i < 3; i++) await key('Control+z');
    await want('undone', opened);
    await gp.evaluate(() => window.__strip.open(null));
    await key('Escape');
    await drag([305, 55], [445, 55]);
    await want('with a box dragged off it', '0,0,524,110 4,4,520,106 4,4,520,24');
    await key('Control+z');
    await want('the drag undone', opened);
    // the page's side pulled in, and then a box moved where it is
    await gp.evaluate(() => window.__box.select([0]));
    await gp.waitForTimeout(100);
    await drag([400, 40], [350, 40]);
    await want('pulled in', '0,0,350,110', await gp.evaluate(() => window.__at(0)));
    await gp.evaluate(() => window.__box.select([]));
    await drag([25, 55], [30, 55]);
    await want('a box moved on it', '0,0,350,110', await gp.evaluate(() => window.__at(0)));
    // drawn here: a filled box, four on it, and one beside it
    await gp.evaluate(() => { window.__lab.state.subpaths = []; window.__strip.open('shape'); });
    await drag([0, 0], [200, 110]);
    await gp.evaluate(() => { window.__lab.state.subpaths[0].fill = { color: '#ffffff', opacity: 1 }; });
    for (const x of [20, 60, 100, 140]) await drag([x, 40], [x + 20, 60]);
    await drag([230, 40], [270, 60]);
    await want('a box that was drawn here', '0,0,200,110 6', await gp.evaluate(() => window.__at(0) + ' ' + window.__lab.state.subpaths.length));
  } catch (e) {
    failures.push(`[the page grows] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the page grows with what is put beside it`);
  await gp.close();
}

/* The shape tool's choices are the strip's, and the line tool's stroke beside its ends (14 Nov 2026, Tom: "1 2"): the
   shape tool's button turns the strip to its shapes with the sides and roundness panel just above it; a star picked and
   dragged out is a star, and the tool puts itself away. The line tool's strip holds the stroke and the ends; a dashed
   line drawn comes out dashed. */
T.current = 'the shape and line tools in the strip';
{
  const tp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  tp.on('pageerror', e => failures.push(`[tools in the strip] ${e.message}`));
  await tp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await tp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await tp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const n0 = await tp.evaluate(() => window.__box.count());
    await tp.click('#bDrawShape');
    const s0 = await tp.evaluate(() => { const p = document.getElementById('shapeTool').getBoundingClientRect(), f = document.getElementById('addStrip').getBoundingClientRect();
      return { mode: window.__strip.mode, tiles: [...document.querySelectorAll('.add-strip [data-mode="shape"] .strip-tile')].map(t => t.getAttribute('aria-label')).join(),
        open: document.getElementById('shapeTool').classList.contains('open'), above: Math.round(p.top - f.bottom) }; }); // (under the strip since 22 Dec 2026, when the strip went to the top)
    if (s0.mode !== 'shape' || s0.tiles !== 'Rectangle,Triangle,Pentagon,Hexagon,Octagon,Star,Eight-point star,Ellipse,Rounded rectangle,Block arrow,Cloud,Heart,Speech bubble,Bracket' || !s0.open || s0.above < 0 || s0.above > 20)
      throw new Error('the shape tool: ' + JSON.stringify(s0));
    await tp.click('.add-strip [data-mode="shape"] [aria-label="Star"]');
    await tp.mouse.move(400, 300); await tp.mouse.down(); await tp.mouse.move(520, 380, { steps: 6 }); await tp.mouse.up();
    await tp.waitForTimeout(300);
    const star = await tp.evaluate(() => { const n = window.__box.count(); window.__box.select([n - 1]); const r = window.__box.rings()[0]; return r ? { n: r.x.length } : null; });
    const s1 = await tp.evaluate(() => ({ mode: window.__strip.mode, open: document.getElementById('shapeTool').classList.contains('open') }));
    // the tool stays on for the next shape (Tom: "make the Shape tool behave like Line"), and Escape puts it away
    await tp.evaluate(() => window.__strip.open('shape'));
    await tp.mouse.move(600, 300); await tp.mouse.down(); await tp.mouse.move(700, 360, { steps: 6 }); await tp.mouse.up();
    await tp.waitForTimeout(300);
    const s1b = await tp.evaluate(() => ({ mode: window.__strip.mode, n: window.__box.count() }));
    await tp.keyboard.press('Escape');
    await tp.waitForTimeout(200);
    const s1c = await tp.evaluate(() => ({ mode: window.__strip.mode, open: document.getElementById('shapeTool').classList.contains('open') }));
    if (!star || star.n !== 10 || s1b.mode !== 'shape' || s1b.n !== n0 + 2 || s1c.mode === 'shape' || s1c.open)
      throw new Error('stars dragged out: ' + JSON.stringify({ star, s1, s1b, s1c }));
    // a path, clicked corner by corner from the line tool's Path tile (Tom: "fold Straight lines into Line"): three
    // corners left open, dashed by the strip, and the pen still armed for the next
    await tp.click('#bArrows');
    await tp.click('.add-strip [data-mode="arrows"] [aria-label="Path"]');
    await tp.click('.add-strip [data-mode="arrows"] [aria-label="Dotted"]');
    await tp.mouse.click(820, 200); await tp.mouse.click(900, 260); await tp.mouse.click(980, 200);
    await tp.keyboard.down('Shift'); await tp.keyboard.press('Enter'); await tp.keyboard.up('Shift');
    await tp.waitForTimeout(300);
    const pth = await tp.evaluate(() => { const n = window.__box.count(); window.__box.select([n - 1]); const r = window.__box.rings()[0];
      return { corners: r ? r.x.length : 0, n, mode: window.__strip.mode, onBar: !!document.querySelector('.topbar #bDrawLine'),
        lit: document.querySelector('.add-strip [data-mode="arrows"] [aria-label="Path"]').classList.contains('on') }; });
    if (pth.corners !== 3 || pth.n !== n0 + 3 || pth.mode !== 'arrows' || pth.onBar || !pth.lit) throw new Error('a path from the line tool: ' + JSON.stringify(pth));
    await tp.click('.add-strip [data-mode="arrows"] [aria-label="Line"]');
    await tp.click('.add-strip [data-mode="arrows"] [aria-label="Solid"]');
    // the line tool: the stroke beside the ends; dashed and both ends, drawn
    const l0 = await tp.evaluate(() => [...document.querySelectorAll('.add-strip [data-mode="arrows"] .strip-tile')].map(t => t.getAttribute('aria-label')).join());
    if (l0 !== 'Line,Path,Solid,Dashed,Dotted,Round ends,Flat ends,Square ends,Round corners,Sharp corners,Cut corners,Filled arrowhead,Open arrowhead,Hollow arrowhead,Diamond arrowhead,Hollow diamond arrowhead,Start arrowhead,Arrowhead colour,No arrows,Arrow at the end,Arrows at both ends,Arrow at the start,Measure line') throw new Error('the line tool\'s tiles: ' + l0);
    await tp.click('.add-strip [data-mode="arrows"] [aria-label="Dashed"]');
    // (its own ends and corners, round without them; off the screen here since 27 Dec 2026, when the strip had two tiles more than this page is wide)
    await tp.evaluate(() => { for (const q of ['Flat ends', 'Sharp corners']) document.querySelector(`.add-strip [data-mode="arrows"] [aria-label="${q}"]`).click(); });
    await tp.mouse.move(300, 550); await tp.mouse.down(); await tp.mouse.move(700, 600, { steps: 6 }); await tp.mouse.up();
    await tp.waitForTimeout(300);
    const [dl] = await Promise.all([tp.waitForEvent('download', { timeout: 30000 }), tp.evaluate(() => document.getElementById('bExportSvg').click())]);
    const svg = await readFile(await dl.path(), 'utf8');
    if (await tp.evaluate(() => window.__box.count()) !== n0 + 4 || !/stroke-dasharray="/.test(svg)) throw new Error('the dashed line did not come out dashed');
    const pens = [...svg.matchAll(/<path[^>]* stroke="#[^>]*>/g)].map(m => [/stroke-dasharray/, /stroke-linecap/, /stroke-linejoin="round"/].map(q => q.test(m[0]) ? 1 : 0).join('')).slice(-2);
    if (pens.join() !== '111,100') throw new Error('the dotted path, and the dashed line with flat ends and sharp corners: ' + pens);
  } catch (e) {
    failures.push(`[tools in the strip] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the shape and line tools in the strip`);
  await tp.close();
}

/* The text tool (14 Nov 2026, Tom: "1 2 3 5", the first "Text in the footer"): Text turns the strip to the size, the
   style and a tile a font; a tap on the drawing opens a typing box there, and Enter sets the words centred on the tap.
   The tool stays on; Bold picked with the word selected sets it again bold. */
T.current = 'the text tool';
{
  const xp2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  xp2.on('pageerror', e => failures.push(`[text tool] ${e.message}`));
  await xp2.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await xp2.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await xp2.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const n0 = await xp2.evaluate(() => window.__box.count());
    await xp2.click('#bText');
    const t0 = await xp2.evaluate(() => ({ mode: window.__strip.mode, pop: document.getElementById('textPop').classList.contains('open'),
      tiles: [...document.querySelectorAll('.add-strip [data-mode="text"] .strip-tile')].map(t => t.getAttribute('aria-label')) }));
    if (t0.mode !== 'text' || t0.pop || t0.tiles.slice(0, 7).join() !== 'Small,Medium,Large,Fit box,Bold,Italic,Outline' || t0.tiles.length < 8)
      throw new Error('Text pressed: ' + JSON.stringify(t0));
    const cv = await xp2.locator('#cv').boundingBox();
    await xp2.mouse.click(cv.x + 300, cv.y + 200);
    if (!(await xp2.evaluate(() => !!document.getElementById('textAt')))) throw new Error('a tap with the text tool opened no typing box');
    await xp2.keyboard.type('Hi');
    await xp2.keyboard.press('Enter');
    await xp2.waitForTimeout(500);
    const t1 = await xp2.evaluate(() => { const b = window.__box.handles().box; return { n: window.__box.count(), mode: window.__strip.mode,
      box: !!document.getElementById('textAt'), cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, w: b.x1 - b.x0 }; });
    if (!(t1.n > n0) || t1.mode !== 'text' || t1.box || Math.abs(t1.cx - 300) > 3 || Math.abs(t1.cy - 200) > 3)
      throw new Error('the words set: ' + JSON.stringify({ ...t1, n0 }));
    // Bold, with the word selected: it is set again, wider, and the tile is lit
    await xp2.click('.add-strip [data-mode="text"] [aria-label="Bold"]');
    await xp2.waitForTimeout(500);
    const t2 = await xp2.evaluate(() => { const b = window.__box.handles().box; return { w: b.x1 - b.x0,
      lit: document.querySelector('.add-strip [data-mode="text"] [aria-label="Bold"]').classList.contains('on') }; });
    if (!t2.lit || !(t2.w > t1.w)) throw new Error('Bold on the selected word: ' + JSON.stringify({ before: t1.w, ...t2 }));
    await xp2.click('.add-strip [data-mode="text"] [aria-label="Bold"]');
    await xp2.keyboard.press('Escape');
    await xp2.waitForTimeout(200);
    if (await xp2.evaluate(() => window.__strip.mode) === 'text') throw new Error('Escape did not put the text tool away');
    // WORDS ARE RETYPED WHERE THEY STAND (Tom: "2 3 5 1", the third): a double-click on the word opens the typing box on
    // it, holding its letters, the popover shut; retyped longer, it is wider and still stands there
    await xp2.mouse.click(cv.x + 900, cv.y + 500);
    await xp2.waitForTimeout(300);
    await xp2.mouse.dblclick(cv.x + 300, cv.y + 200);
    await xp2.waitForTimeout(400);
    const e0 = await xp2.evaluate(() => ({ mode: window.__strip.mode, val: (document.querySelector('#textAt textarea') || {}).value,
      pop: document.getElementById('textPop').classList.contains('open') }));
    await xp2.keyboard.type('Hello there');
    await xp2.keyboard.press('Enter');
    await xp2.waitForTimeout(600);
    const e1 = await xp2.evaluate(() => { const b = window.__box.handles().box; return { w: b.x1 - b.x0, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, box: !!document.getElementById('textAt') }; });
    if (e0.mode !== 'text' || e0.val !== 'Hi' || e0.pop || e1.box || !(e1.w > t1.w * 2) || Math.abs(e1.cx - 300) > 40 || Math.abs(e1.cy - 200) > 20)
      throw new Error('a word retyped where it stands: ' + JSON.stringify({ e0, e1, was: t1.w }));
  } catch (e) {
    failures.push(`[text tool] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the text tool sets words where the drawing is tapped`);
  await xp2.close();
}

/* A word set again (27 Dec 2026, Tom: "yes, fix tapping words next"): with the text tool on, a tap on a word the tool set opens
   that word and not a new one over it, on its letters or between them, and not beside the ends of a turned one. Entered as it
   was, it is not touched. Retyped, it keeps its size, its stretch, its turn, its colour, its middle, and its place in the drawing
   and in its group; a word saved before its size was kept has its turn still. */
T.current = 'a word set again';
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true }), wp = await ctx.newPage(), before = failures.length;
  wp.on('pageerror', e => failures.push(`[a word set again] ${e.message}`));
  await wp.route(/fonts\.g/, r => r.abort());
  try {
    await wp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await wp.waitForFunction(() => window.__strip && window.__box && window.__lab, null, { timeout: 60000 }); // (a finger's bar has no Undo on it)
    const cv = await wp.locator('#cv').boundingBox(),
      open = () => wp.evaluate(() => { const i = document.querySelector('#textAt textarea'); return i ? i.value : null; }),
      tool = on => wp.evaluate(on => { if ((window.__strip.mode === 'text') !== on) document.getElementById('bText').click(); }, on),
      retype = async t => { await wp.keyboard.press('Control+A'); await wp.keyboard.type(t); await wp.keyboard.press('Enter'); },
      // the words in the drawing, from the back: what each says, its middle on the screen and its size there
      words = () => wp.evaluate(() => { const S = window.__lab.state.subpaths, r = document.getElementById('cv').getBoundingClientRect(), by = new Map();
        S.forEach((s, i) => { if (s.textMeta) (by.get(s.textRun) || by.set(s.textRun, []).get(s.textRun)).push(i); });
        return [...by.values()].map(I => { const P = I.flatMap(i => Array.from(S[i].leafX, (x, k) => window.__lab.worldToPx(x, S[i].leafY[k], r.width, r.height))), X = P.map(p => p.x), Y = P.map(p => p.y), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), s = S[I[0]];
          return { t: s.textMeta.text, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, fill: s.fill && s.fill.color, bold: !!s.textMeta.bold, at: I.join(), gid: s.gid, inner: s._inner && s._inner.gid }; }); }),
      near = (a, b, by) => Math.abs(a - b) <= by, steps = () => wp.evaluate(() => window.__lab.history.index),
      same = (a, b, what) => { if (!(near(a.x, b.x, 1.5) && near(a.y, b.y, 1.5) && near(a.w, b.w, 2.5) && near(a.h, b.h, 2.5) && a.fill === b.fill)) throw new Error(what + ': ' + JSON.stringify([a, b])); },
      pick = f => wp.evaluate(f => { const L = window.__lab, S = L.state.subpaths; L.applyShapeSelection(new Set(S.map((s, i) => s.textMeta ? i : -1).filter(i => i >= 0))); new Function('L', f)(L); L.pushHistory(); L.drawAll(); }, f);
    await wp.evaluate(() => { window.__box.select([0]); }); await wp.keyboard.press('Delete');
    await tool(true); await wp.mouse.click(cv.x + 600, cv.y + 400); await retype('HHH');
    const w0 = (await words())[0], n0 = await steps();
    if (!near(w0.x, 600, 3) || !near(w0.y, 400, 3)) throw new Error('set at ' + JSON.stringify(w0));
    // between two letters, and entered as it was
    await wp.mouse.click(cv.x + w0.x + w0.w / 6, cv.y + w0.y + w0.h * 0.42);
    if (await open() !== 'HHH') throw new Error('a tap between its letters: ' + JSON.stringify(await open()));
    await wp.keyboard.press('Enter');
    let W = await words(); same(W[0], w0, 'entered as it was'); if (W.length !== 1 || await steps() !== n0) throw new Error('entering it as it was changed the drawing');
    // twice as big and red, and stretched, and turned: a letter less and the letter again, and it is as it was
    for (const how of ["L.scaleActiveXY(2, 2); L.setSelectionFillColor('#cc2200')", 'L.scaleActiveXY(0.5, 1.2)', 'L.rotateActive(0.5)']) {
      await tool(false); await pick(how); const was = (await words())[0];
      await tool(true); await wp.touchscreen.tap(cv.x + was.x, cv.y + was.y); if (await open() !== 'HHH') throw new Error('a finger on it, after ' + how + ': ' + JSON.stringify(await open()));
      await retype('HH'); const less = (await words())[0]; if (less.t !== 'HH' || !(less.w < was.w * 0.8) || !near(less.x, was.x, 1.5) || !near(less.y, was.y, 1.5) || less.fill !== '#cc2200') throw new Error('a letter less, after ' + how + ': ' + JSON.stringify([was, less]));
      await wp.mouse.click(cv.x + less.x, cv.y + less.y + 1); await retype('HHH'); same((await words())[0], was, 'typed again after ' + how);
    }
    // beside it, turned, is a new word's place
    W = await words(); await wp.mouse.click(cv.x + W[0].x - W[0].w / 2 + 8, cv.y + W[0].y - W[0].h / 2 + 8);
    if (await open() !== '') throw new Error('a tap beside a turned word: ' + JSON.stringify(await open()));
    // …and a style chosen now is the new word's; chosen with the old one open, it is that one's, and what was typed there is not lost
    await wp.click('.add-strip [data-mode="text"] [aria-label="Bold"]'); if ((await words())[0].bold) throw new Error('Bold for a new word went to the old one');
    await wp.keyboard.press('Escape'); await wp.mouse.click(cv.x + W[0].x, cv.y + W[0].y); await wp.keyboard.press('Control+A'); await wp.keyboard.type('HI');
    await wp.click('.add-strip [data-mode="text"] [aria-label="Bold"]'); if (!(await words())[0].bold || await open() !== 'HI') throw new Error('Bold with the word open: ' + JSON.stringify([await words(), await open()]));
    await wp.keyboard.press('Enter'); W = await words(); if (W.length !== 1 || W[0].t !== 'HI' || !W[0].bold || W[0].fill !== '#cc2200') throw new Error('typed, then Bold, then Enter: ' + JSON.stringify(W));
    // between two shapes, all three in a group
    await tool(false); await wp.evaluate(() => { const L = window.__lab, S = L.state, sq = (c, x) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect x="${x}" y="0" width="40" height="40" fill="${c}"/></svg>`; L.loadSvg(sq('#123456', 0), 'a.svg', true, true); L.loadSvg(sq('#654321', 300), 'b.svg', true, true);
      const at = c => S.subpaths.findIndex(s => s.fill && s.fill.color === c), a = S.subpaths.splice(at('#123456'), 1)[0]; S.subpaths.unshift(a); L.applyShapeSelection(new Set(S.subpaths.map((_, i) => i))); L.groupActive(); L.pushHistory(); L.drawAll(); });
    const g0 = (await words())[0]; await tool(true); await wp.mouse.click(cv.x + g0.x, cv.y + g0.y); await retype('HILL');
    const g1 = (await words())[0], ends = await wp.evaluate(() => { const S = window.__lab.state.subpaths; return [S[0], S[S.length - 1]].map(s => s.fill.color + s.gid).join(); });
    if (g1.t !== 'HILL' || g1.gid !== g0.gid || g1.inner !== g0.inner || g1.inner == null || g1.at !== '1,2,3,4' || ends !== `#123456${g0.gid},#654321${g0.gid}`) throw new Error('in a group, between two shapes: ' + JSON.stringify([g0, g1, ends]));
    // a copy half as big, and the drawing saved and opened: its size is its own there too
    const kept = await wp.evaluate(() => { const L = window.__lab, S = L.state, I = S.subpaths.map((s, i) => s.textMeta ? i : -1).filter(i => i >= 0); L.ungroupActive(); L.cloneSubpathsWith(I, (x, y) => [x / 2 + 0.9, y / 2 - 0.9]); const s = JSON.parse(JSON.stringify(L.serializeScene())); L.restoreScene(s); L.applyShapeSelection(new Set()); L.drawAll(); return S.subpaths.length; });
    const c0 = (await words())[1]; await wp.mouse.click(cv.x + c0.x, cv.y + c0.y); if (await open() !== 'HILL') throw new Error('the copy: ' + JSON.stringify([kept, c0, await open()])); await retype('HI'); await wp.mouse.click(cv.x + c0.x, cv.y + c0.y); await retype('HILL'); same((await words())[1], c0, 'the copy typed again');
    // …and one saved before, which says its turn alone
    await wp.evaluate(() => { const L = window.__lab, S = L.state; S.subpaths.length = 0; L.addTextShapes('HHH'); L.rotateActive(0.7); for (const s of S.subpaths) { const m = Object.assign({}, s.textMeta, { angle: 0.7 }); delete m.m; s.textMeta = m; } L.applyShapeSelection(new Set()); L.drawAll(); });
    const o0 = (await words())[0]; await wp.mouse.click(cv.x + o0.x, cv.y + o0.y); await retype('HH'); await wp.mouse.click(cv.x + o0.x, cv.y + o0.y); await retype('HHH'); same((await words())[0], o0, 'an old one typed again');
  } catch (e) {
    failures.push(`[a word set again] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a tap with the text tool opens the word that is there, and retyped it keeps its size, colour and place`);
  await ctx.close();
}

/* A measure line, a speech bubble and a bracket (14 Nov 2026, Tom: "1 2 3 5", the fifth): the shape tool's last two
   tiles drag out a bubble (seven corners, closed) and a bracket (four, open); the line tool's Measure line is a line
   with a tick at each end and its length written beside it, in the drawing and in the SVG. */
T.current = 'measure, bubble, bracket';
{
  const mp2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  mp2.on('pageerror', e => failures.push(`[measure, bubble, bracket] ${e.message}`));
  await mp2.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await mp2.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await mp2.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const drag = async (x0, y0, x1, y1) => { await mp2.mouse.move(x0, y0); await mp2.mouse.down(); await mp2.mouse.move(x1, y1, { steps: 8 }); await mp2.mouse.up(); await mp2.waitForTimeout(300); };
    const last = () => mp2.evaluate(() => { const n = window.__box.count(); window.__box.select([n - 1]); const r = window.__box.rings()[0], s = window.__box.shapes()[n - 1];
      return { corners: r ? r.x.length : 0, open: !!(s && s.open) }; });
    await mp2.click('#bDrawShape');
    await mp2.click('.add-strip [data-mode="shape"] [aria-label="Speech bubble"]');
    await drag(120, 160, 330, 290); // (below the tool's strip, the top's second row since 22 Dec 2026)
    const bub = await last();
    await mp2.click('.add-strip [data-mode="shape"] [aria-label="Bracket"]');
    await drag(120, 330, 330, 330);
    const br = await last();
    // MORE SHAPES (Tom: "2 3 5 1", the fifth): a heart is two corners joined by curves, an ellipse four
    await mp2.click('.add-strip [data-mode="shape"] [aria-label="Heart"]');
    await drag(420, 160, 580, 270);
    const heart = await last();
    await mp2.click('.add-strip [data-mode="shape"] [aria-label="Ellipse"]');
    await drag(420, 300, 580, 380);
    const ell = await mp2.evaluate(() => { const n = window.__box.count(); window.__box.select([n - 1]); const r = window.__box.rings()[0];
      return { corners: r.x.length, curves: (r.ctrl || []).filter(Boolean).length }; });
    if (heart.corners !== 2 || ell.corners !== 4 || ell.curves !== 4) throw new Error('heart and ellipse: ' + JSON.stringify({ heart, ell }));
    await mp2.evaluate(() => window.__box.select([]));
    await mp2.click('#bArrows');
    await mp2.click('.add-strip [data-mode="arrows"] [aria-label="Measure line"]');
    await drag(120, 420, 330, 420);
    const [dl] = await Promise.all([mp2.waitForEvent('download', { timeout: 30000 }), mp2.evaluate(() => document.getElementById('bExportSvg').click())]);
    const svg = await readFile(await dl.path(), 'utf8');
    const label = (svg.match(/<text [^>]*>([^<]+)<\/text>/) || [])[1];
    // the length written is the line's own: 210 px across, in world units, as the canvas measures them
    const want = await mp2.evaluate(() => { const n = window.__box.count(); window.__box.select([n - 1]); const r = window.__box.rings()[0]; return Math.hypot(r.x[1] - r.x[0], r.y[1] - r.y[0]); });
    if (bub.corners !== 7 || br.corners !== 4 || (svg.match(/<text /g) || []).length !== 1 || !label || Math.abs(parseFloat(label) - want) > 0.002)
      throw new Error(JSON.stringify({ bub, br, label, want }));
    // WHAT THE LINE TOOL'S CHOICES RESTYLE (Tom: "2 3 5 1", the second): the measure line, selected since the tool was
    // opened, keeps its ticks when another end is picked for the next line; closed, selected, and the tool opened on it,
    // it takes the choice
    const exported = async () => { const [d] = await Promise.all([mp2.waitForEvent('download', { timeout: 30000 }), mp2.evaluate(() => document.getElementById('bExportSvg').click())]);
      const x = await readFile(await d.path(), 'utf8'); return { texts: (x.match(/<text /g) || []).length, heads: (x.match(/<path d="M[^"]*Z" fill="[^"]*" stroke="none"/g) || []).length }; };
    await mp2.click('.add-strip [data-mode="arrows"] [aria-label="Arrow at the end"]');
    const kept = await exported();
    await mp2.keyboard.press('Escape');
    await mp2.evaluate(() => { const n = window.__box.count(); window.__box.select([n - 1]); });
    await mp2.click('#bArrows');
    await mp2.click('.add-strip [data-mode="arrows"] [aria-label="Arrows at both ends"]');
    const took = await exported();
    if (kept.texts !== 1 || kept.heads !== 0 || took.texts !== 0 || took.heads !== 2) throw new Error('what the line tool restyles: ' + JSON.stringify({ kept, took }));
  } catch (e) {
    failures.push(`[measure, bubble, bracket] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a measure line, a speech bubble and a bracket`);
  await mp2.close();
}

/* A hold builds the selection and never hides the bars (13 Nov 2026, Tom: "Long press should multi select objects, not
   toggle the toolbar visibility"), locked or not, with a finger or a mouse (14 Nov 2026, "Long press Multi select not
   working, it deselects": unlocked, the press selected the shape it landed on before the hold fired, so the hold had
   nothing left to add to). Tap one shape, hold a second and a third and all three are held, hold the second again and it
   goes out; a hold on empty canvas leaves the bars where they are. */
T.current = 'a hold multi-selects';
for (const [label, opts, lock] of [
  ['phone, locked', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, true],
  ['phone, unlocked', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, false],
  ['mouse, unlocked', { viewport: { width: 1280, height: 800 } }, false]]) {
  const hctx = await browser.newContext(opts);
  const hp = await hctx.newPage();
  hp.on('pageerror', e => failures.push(`[hold, ${label}] ${e.message}`));
  await hp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await hp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await hp.waitForSelector('#bAddStrip', { timeout: 60000 });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="40" fill="#c84"/>'
      + '<rect x="110" y="10" width="80" height="80" fill="#48c"/><circle cx="250" cy="50" r="40" fill="#4c8"/></svg>';
    await hp.setInputFiles('#fLoad', { name: 'three.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
    await hp.waitForTimeout(1500);
    const cv = await hp.locator('#cv').boundingBox();
    // where each shape stands, read off its box with the lock off (the lock hides the handles)
    const locked = async () => (await hp.evaluate(() => document.getElementById('bLock').getAttribute('aria-pressed'))) === 'true';
    if (await locked()) await hp.evaluate(() => document.getElementById('bLock').click());
    const at = [];
    for (const i of [0, 1, 2]) {
      await hp.evaluate(i => window.__box.select([i]), i);
      const b = await hp.evaluate(() => window.__box.handles().box);
      at.push([cv.x + (b.x0 + b.x1) / 2, cv.y + (b.y0 + b.y1) / 2]);
    }
    await hp.evaluate(() => window.__box.select([]));
    if (lock !== await locked()) await hp.evaluate(() => document.getElementById('bLock').click());
    const cdp = opts.hasTouch ? await hctx.newCDPSession(hp) : null;
    const press = async ([x, y], ms) => {
      if (cdp) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        if (ms) await hp.waitForTimeout(ms);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await hp.mouse.move(x, y); await hp.mouse.down();
        if (ms) await hp.waitForTimeout(ms);
        await hp.mouse.up();
      }
      await hp.waitForTimeout(400);
    };
    const sel = () => hp.evaluate(() => window.__box.selected().join());
    const seen = [];
    await press(at[0]); seen.push(await sel());
    await press(at[1], 800); seen.push(await sel());
    await press(at[2], 800); seen.push(await sel());
    // a hold on one of several held groups them, and a hold on the group undoes it (16 Nov 2026, Tom: "Long press
    // multiple objects should group or in ungroup them"); it used to drop the one held
    const said = () => hp.evaluate(() => (window.__flashLog || []).slice(-1)[0] || '');
    await press(at[1], 800); seen.push(await sel() + (/shapes grouped/.test(await said()) ? ' grouped' : ' (not grouped: ' + await said() + ')'));
    await press(at[1], 800); seen.push(await sel() + (/^ungrouped/.test(await said()) ? ' ungrouped' : ' (not ungrouped: ' + await said() + ')'));
    await press([cv.x + 20, cv.y + cv.height * 0.25], 800);
    const off = await hp.evaluate(() => document.body.classList.contains('chrome-off'));
    if (seen.join(' | ') !== '0 | 0,1 | 0,1,2 | 0,1,2 grouped | 0,1,2 ungrouped' || off)
      throw new Error('holds: ' + seen.join(' | ') + (off ? ', and the bars went' : ''));
  } catch (e) {
    failures.push(`[hold, ${label}] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a hold multi-selects, and never hides the bars (${label})`);
  await hctx.close();
}

/* The group button lives in the selection's options (BOX_BUTTONS 'bt-group', a tile in the strip at the foot since
   13 Nov 2026, under the selection before), no longer
   beside the rotate grip, and the menu's "selection panel" switch (#tSelPanel) puts the panel away
   and brings it back; a double-click on a shape no longer does. Three shapes, all selected: the
   button is in the panel's row and pressing it groups them; a double-click leaves the panel up;
   the switch hides it and shows it again. And the selected tile in the shape browser is opaque
   (its gold wash lies on the chip's fill), so it reads over any drawing behind the strip. */
T.current = 'panel: group button and menu switch';
{
  const gp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  gp.on('pageerror', e => failures.push(`[panel] ${e.message}`));
  await gp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await gp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await gp.waitForSelector('#bUndo', { state: 'visible', timeout: 60000 });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><circle cx="50" cy="50" r="40" fill="#c84"/>'
      + '<rect x="110" y="10" width="80" height="80" fill="#48c"/><circle cx="250" cy="50" r="40" fill="#4c8"/></svg>';
    await gp.setInputFiles('#fLoad', { name: 'three.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
    await gp.waitForTimeout(1500);
    const box = await gp.locator('#cv').boundingBox();
    await gp.mouse.click(box.x + 20, box.y + box.height - 20);
    // (a click on the empty drawing puts the foot away since 6 Dec, A CLICK ON THE EMPTY DRAWING DOES IT: brought back, since the group tile is the strip's)
    await gp.evaluate(() => window.__foot.set(false));
    await gp.keyboard.press('ControlOrMeta+a');
    await gp.waitForTimeout(600);
    const g = await gp.evaluate(() => window.__box.group());
    if (!g) throw new Error('no group button in the panel with three shapes selected');
    await gp.mouse.click(box.x + g.cx, box.y + g.cy);
    await gp.waitForTimeout(400);
    if (!(await gp.evaluate(() => window.__box.grouped()))) throw new Error('the panel button did not group the selection');
    const mid = [box.x + box.width / 2, box.y + box.height / 2];
    await gp.mouse.dblclick(...mid);
    await gp.waitForTimeout(400);
    if (!(await gp.evaluate(() => window.__box.panelUp()))) throw new Error('a double-click on the shape put the panel away');
    const flip = () => gp.evaluate(() => { const t = document.getElementById('tSelPanel'); t.checked = !t.checked; t.dispatchEvent(new Event('change')); });
    await flip();
    await gp.waitForTimeout(300);
    if (await gp.evaluate(() => window.__box.panelUp())) throw new Error('the menu switch left the panel up');
    await flip();
    await gp.waitForTimeout(300);
    if (!(await gp.evaluate(() => window.__box.panelUp()))) throw new Error('the menu switch did not bring the panel back');
    const tileBg = await gp.evaluate(() => { const t = document.querySelector('.shape-tile.active'); return t ? getComputedStyle(t).backgroundColor : 'no active tile'; });
    if (!/^rgb\(/.test(tileBg)) throw new Error('the selected tile is see-through: ' + tileBg);
  } catch (e){
    failures.push(`[panel] ${e.message.split('\n')[0]}`);
  }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} panel: group button and menu switch`);
  await gp.close();
}

/* GENERATE WITH AI IS ON THE BAR (16 Nov 2026, Tom: "move generate with ai to the toolbar with settings in the footer"),
   and "Menu button should follow standard button scheme". The bar's AI button turns the strip to the panel's buttons, a
   tile each, with the prompt's box in a bar above the strip; the panel itself is not opened. */
T.current = 'generate with AI is on the bar';
{
  const ap = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  ap.on('pageerror', e => failures.push(`[ai bar] ${e.message}`));
  await ap.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await ap.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await ap.waitForFunction(() => window.__strip && document.querySelector('#shapeScroller .shape-tile'), null, { timeout: 15000 });
    const chip = await ap.evaluate(() => { const c = id => { const s = getComputedStyle(document.getElementById(id)); return [s.backgroundColor, s.color, s.borderTopColor].join(); };
      return [c('gearBtn').split(',').slice(-4).join() === c('bGrid').split(',').slice(-4).join(), !!document.getElementById('bAi').closest('.topbar'), getComputedStyle(document.getElementById('bMenuAi')).display].join(); });   // (its hairline; its fill is none since the 16th)
    if (chip !== 'true,true,none') throw new Error("the menu's button wears the grid button's chip, and the AI is on the bar: " + chip);
    await ap.click('#bAi'); await ap.waitForTimeout(400);
    const st = () => ap.evaluate(() => { const ts = [...document.querySelectorAll('.add-strip .controls.on [data-ai]')];
      return { mode: window.__strip.mode, pop: document.getElementById('aiPop').classList.contains('open'), bar: getComputedStyle(document.getElementById('aiBar')).display,
        box: !!document.querySelector('#aiBar #aiPrompt') && document.getElementById('aiPrompt').getBoundingClientRect().width > 200,
        tiles: ts.map(t => t.dataset.ai + (t.dataset.v ? ':' + t.dataset.v : '') + (t.classList.contains('on') ? '*' : '') + (t.disabled ? '!' : '')).join(' '), mode2: document.getElementById('aiMode').value,
        status: document.getElementById('aiStatus').textContent }; });
    let s = await st();
    if (s.mode !== 'ai' || s.pop || s.bar !== 'flex' || !s.box
      || s.tiles !== 'aiGo aiAnimate aiScene aiAnimChange! aiCritique aiFix! aiPolish aiRecolor aiVary aiImgPick aiFromImg! aiMode:add* aiMode:replace aiMode:bg aiModel:claude-sonnet-5* aiModel:claude-opus-5 aiModel:claude-haiku-4-5 aiSignIn')
      throw new Error("the AI's strip: " + JSON.stringify(s));
    const tap = q => ap.evaluate(q => document.querySelector('.add-strip .controls.on ' + q).click(), q);     // (a tile round the back of the ring)
    await ap.fill('#aiPrompt', 'a heron'); await tap('[data-ai="aiMode"][data-v="replace"]'); await tap('[data-ai="aiGo"]'); await ap.waitForTimeout(400);
    s = await st();
    if (s.mode2 !== 'replace' || !/aiMode:replace\*/.test(s.tiles) || !s.status) throw new Error('a tile did not act as its button: ' + JSON.stringify(s));
    await ap.click('#bAi'); await ap.waitForTimeout(300);
    if ((await st()).bar !== 'none') throw new Error("the prompt's bar stayed after its strip closed");
  } catch (e) { failures.push(`[generate with AI is on the bar] ${e.message.split('\n')[0]}`); }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} generate with AI is on the bar`);
  await ap.close();
}

/* DELETE IS ON THE BAR (16 Nov 2026, Tom: "Add x delete button to toolbar"): off with nothing selected, and pressed it
   removes what is selected, one undo. */
T.current = 'delete is on the bar';
{
  const dp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  dp.on('pageerror', e => failures.push(`[delete] ${e.message}`));
  await dp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await dp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await dp.waitForFunction(() => window.__strip && window.__box && document.querySelector('#shapeScroller .shape-tile'), null, { timeout: 15000 });
    await dp.click('#bAddStrip'); for (let i = 3; i < 5; i++) { await dp.click('#addRing .add-pick >> nth=' + i); await dp.waitForTimeout(200); }
    await dp.click('#bAddStrip');
    const st = () => dp.evaluate(() => [document.querySelectorAll('#shapeScroller .shape-tile').length && [...document.querySelectorAll('#shapeScroller .shape-tile')].filter(t => t.style.display !== 'none').length,
      document.getElementById('bDelete').disabled, !!document.getElementById('bDelete').closest('.topbar')].join());
    await dp.evaluate(() => window.__box.select([])); await dp.waitForTimeout(200);
    const s0 = await st();
    await dp.evaluate(() => window.__box.select([1])); await dp.waitForTimeout(200);
    const s1 = await st();
    await dp.click('#bDelete'); await dp.waitForTimeout(300);
    const s2 = await st();
    await dp.keyboard.press('Control+z'); await dp.waitForTimeout(300);
    const s3 = await st();
    if (s0 !== '3,true,true' || s1 !== '3,false,true' || s2 !== '2,true,true' || !/^3,/.test(s3)) throw new Error('the delete button: ' + [s0, s1, s2, s3].join(' / '));
  } catch (e) { failures.push(`[delete is on the bar] ${e.message.split('\n')[0]}`); }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} delete is on the bar`);
  await dp.close();
}

/* SEVERAL HELD MOVE AS ONE, and bring the selection's strip; A PINCH SELECTS NOTHING (16 Nov 2026, Tom: "With multi
   selected objects, you should not be able to adjust the leaves, you should only be able to move the selected shapes
   together as a selection", "When multiple objects are selected, show the selection footer to let the user toggle the
   selection group", "pinching should not select objects"). Two squares: with both selected a drag begun on one's corner
   carries both by the drag and keeps both selected, where with one selected the same drag reshapes it; two selected
   turn the strip to the selection's tiles with Group offered, and one does not; and on a phone a pinch whose first
   finger lands on a shape leaves nothing selected, where a tap there selects it. */
T.current = 'several held move as one; a pinch selects nothing';
{
  const before = failures.length;
  const two = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300"><rect x="50" y="50" width="150" height="150" fill="#c84"/><rect x="350" y="90" width="150" height="150" fill="#48c"/></svg>';
  const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  sp.on('pageerror', e => failures.push(`[several held] ${e.message}`));
  await sp.route(/fonts\.g/, r => r.abort());
  try {
    await sp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await sp.waitForFunction(() => window.__strip && window.__box, null, { timeout: 15000 });
    await sp.evaluate(() => { window.__selAuto = false; });          // as a visitor has it: the strip is asked for, but for several
    await sp.setInputFiles('#fLoad', { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(two) });
    await sp.waitForTimeout(1500);
    const cv = await sp.locator('#cv').boundingBox();
    const boxes = async () => { const o = []; for (const i of [0, 1]) o.push(await sp.evaluate(i => { window.__box.select([i]); const h = window.__box.handles().box; return [h.x0, h.y0, h.x1, h.y1].map(Math.round); }, i)); return o; };
    const b0 = await boxes();
    await sp.evaluate(() => window.__box.select([])); await sp.waitForTimeout(200);
    await sp.evaluate(() => window.__box.select([0])); await sp.waitForTimeout(300);
    const one = await sp.evaluate(() => String(window.__strip.mode));
    await sp.evaluate(() => window.__box.select([0, 1])); await sp.waitForTimeout(300);
    const both = await sp.evaluate(() => String(window.__strip.mode) + ':' + [...document.querySelectorAll('.add-strip [data-mode="select"] .sel-btn')].filter(t => !t.disabled).map(t => t.getAttribute('aria-label')).includes('Group'));
    if (one !== 'null' || both !== 'select:true') throw new Error('the strip for one selected, then two: ' + one + ', ' + both);
    // a drag begun on the first square's far corner (inside the pair's box, off its rim): both go with it
    const x = cv.x + b0[0][2], y = cv.y + b0[0][3];
    await sp.mouse.move(x - 1, y - 1); await sp.mouse.down(); await sp.mouse.move(x + 39, y - 31, { steps: 6 }); await sp.mouse.up(); await sp.waitForTimeout(400);
    const held = await sp.evaluate(() => window.__box.selected().join());
    const b1 = await boxes();
    const moved = b1.map((b, i) => b.map((v, k) => v - b0[i][k]).join());
    if (held !== '0,1' || moved.join(' ') !== '40,-30,40,-30 40,-30,40,-30') throw new Error('a drag from a corner with two selected: held ' + held + ', moved ' + moved.join(' '));
    // several held have no resize grips; the rotate grip is theirs again since 7 Dec 2026 (THE ROTATE GRIP IS BACK FOR SEVERAL, Tom:
    // "the rotate button is hidden when the group button is shown."); one group alone has all nine (a word of text is one)
    const grips = async () => sp.evaluate(() => Object.keys(window.__box.handles().pts).join());
    await sp.evaluate(() => window.__box.select([0, 1])); await sp.waitForTimeout(200);
    const g2 = await grips(); await sp.evaluate(() => window.__box.run('bt-group')); await sp.waitForTimeout(200);
    const gg = await grips(); await sp.evaluate(() => window.__box.run('bt-group')); await sp.waitForTimeout(200);
    if (g2 !== 'rot' || gg !== 'nw,n,ne,w,e,sw,s,se,rot' || await grips() !== 'rot') throw new Error('the grips of two held, then grouped: ' + g2 + ' | ' + gg);
    // one selected: the same drag from its corner changes its shape, not its place
    await sp.evaluate(() => window.__box.select([0])); await sp.waitForTimeout(200);
    const x2 = cv.x + b1[0][2], y2 = cv.y + b1[0][3];
    await sp.mouse.move(x2 - 1, y2 - 1); await sp.mouse.down(); await sp.mouse.move(x2 + 29, y2 + 19, { steps: 6 }); await sp.mouse.up(); await sp.waitForTimeout(400);
    const b2 = await boxes();
    if (b2[0][0] !== b1[0][0] || b2[0][1] !== b1[0][1] || !(b2[0][2] > b1[0][2]) || b2[1].join() !== b1[1].join()) throw new Error('a drag from a corner with one selected: ' + JSON.stringify([b1, b2]));
  } catch (e) { failures.push(`[several held move as one] ${e.message.split('\n')[0]}`); }
  await sp.close();
  const pctx = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  const pp = await pctx.newPage();
  pp.on('pageerror', e => failures.push(`[pinch] ${e.message}`));
  await pp.route(/fonts\.g/, r => r.abort());
  try {
    await pp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await pp.waitForFunction(() => window.__strip && window.__box && document.querySelector('#shapeScroller .shape-tile'), null, { timeout: 15000 });
    const cdp = await pctx.newCDPSession(pp);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const sel = () => pp.evaluate(() => window.__box.selected().join());
    const zoom0 = await pp.evaluate(() => window.__box.viewBox().join());
    await touch('touchStart', [[195, 380]]); await pp.waitForTimeout(60);
    await touch('touchStart', [[195, 380], [260, 440]]); await pp.waitForTimeout(60);
    await touch('touchMove', [[165, 350], [300, 480]]); await pp.waitForTimeout(60);
    await touch('touchEnd', []); await pp.waitForTimeout(400);
    const afterPinch = await sel(), zoomed = await pp.evaluate(() => window.__box.viewBox().join()) !== zoom0;
    await touch('touchStart', [[195, 380]]); await touch('touchEnd', []); await pp.waitForTimeout(400);
    const afterTap = await sel();
    if (afterPinch !== '' || !zoomed || afterTap !== '0') throw new Error('a pinch on the shape: selected "' + afterPinch + '", zoomed ' + zoomed + '; then a tap: "' + afterTap + '"');
  } catch (e) { failures.push(`[a pinch selects nothing] ${e.message.split('\n')[0]}`); }
  await pctx.close();
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} several held move as one; a pinch selects nothing`);
}

/* THE TOUR IS ON THE BAR (16 Nov 2026, Tom: "move tour the shapes to the toolbar, with next, first, prev, last, pause,
   start, speed, stop buttons"), and with it "locked toolbar button should have standerd color scheme". The bar's Tour
   button turns the strip to the tour's eight buttons; a tour run from them keeps the bars and the strip, and a press on
   the strip is the tour's own. The lock wears the other buttons' chip. */
T.current = 'the tour is on the bar';
{
  const tp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  tp.on('pageerror', e => failures.push(`[tour bar] ${e.message}`));
  await tp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await tp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await tp.waitForFunction(() => window.__strip && window.__tour && document.querySelector('#shapeScroller .shape-tile'), null, { timeout: 15000 });
    const chip = await tp.evaluate(() => { const c = id => { const s = getComputedStyle(document.getElementById(id)); return [s.backgroundColor, s.color, s.borderTopColor].join(); }; return [c('bLock') === c('bGrid'), document.getElementById('bLock').classList.contains('active')].join(); });
    if (chip !== 'true,false') throw new Error("the lock, off, should wear the grid button's chip: " + chip);
    await tp.click('#bAddStrip'); for (let i = 3; i < 6; i++) { await tp.click('#addRing .add-pick >> nth=' + i); await tp.waitForTimeout(200); }
    await tp.click('#bTourStrip'); await tp.waitForTimeout(300);
    const st = () => tp.evaluate(() => { const t = window.__tour.state; return [window.__strip.mode, t ? t.i + '/' + t.n + (t.paused ? ' paused' : '') + ' x' + t.k : 'none', document.body.classList.contains('chrome-off'),
      [...document.querySelectorAll('.add-strip [data-t].on')].map(b => b.dataset.t).join('+'), document.querySelector('.add-strip [data-t="speed"] .cap').textContent].join(' | '); });
    const tiles = await tp.evaluate(() => [...document.querySelectorAll('.add-strip .controls.on [data-t]')].map(b => b.dataset.t).join());
    if (tiles !== 'start,pause,first,prev,next,last,speed,stop') throw new Error("the tour's tiles: " + tiles);
    const seen = [await st()];
    for (const t of ['start', 'pause', 'last', 'prev', 'first', 'next', 'speed', 'stop']) { await tp.click('.add-strip [data-t="' + t + '"]'); await tp.waitForTimeout(250); seen.push(await st()); }
    const want = ['tour | none | false |  | speed ×1', 'tour | 0/4 x1 | false | start | speed ×1', 'tour | 0/4 paused x1 | false | pause | speed ×1', 'tour | 3/4 x1 | false | start | speed ×1',
      'tour | 2/4 x1 | false | start | speed ×1', 'tour | 0/4 x1 | false | start | speed ×1', 'tour | 1/4 x1 | false | start | speed ×1', 'tour | 1/4 x2 | false | start | speed ×2', 'tour | none | false |  | speed ×2'];
    if (seen.join('\n') !== want.join('\n')) throw new Error('the tour run from the strip:\n' + seen.join('\n'));
    // a step with no tour running starts one, and a press on the drawing still ends it
    await tp.click('.add-strip [data-t="next"]'); await tp.waitForTimeout(250);
    if (!/^tour \| 0\/4 x2/.test(await st())) throw new Error('next with no tour running: ' + await st());
    await tp.mouse.click(640, 120); await tp.waitForTimeout(300);
    if (!/\| none \|/.test(await st())) throw new Error('a press on the drawing did not end the tour: ' + await st());
  } catch (e) { failures.push(`[the tour is on the bar] ${e.message.split('\n')[0]}`); }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} the tour is on the bar`);
  await tp.close();
}

/* THERE IS ALWAYS A FOOTER (15 Nov 2026, Tom: "what happend to the shape browser. there should always be a footer").
   The page opens on one shape, and one tile was "nothing to scroll through", so it opened with no strip. One shape is
   one tile, centred; an empty drawing turns the strip to the library of shapes. */
T.current = 'there is always a footer';
{
  const fp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  fp.on('pageerror', e => failures.push(`[footer] ${e.message}`));
  await fp.route(/fonts\.g/, r => r.abort());
  const before = failures.length;
  try {
    await fp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await fp.waitForFunction(() => window.__strip && document.querySelector('#shapeScroller .shape-tile'), null, { timeout: 15000 });
    const st = () => fp.evaluate(() => { const ts = [...document.querySelectorAll('#shapeScroller .shape-tile')].filter(t => t.style.display !== 'none' && t.getBoundingClientRect().width > 0);
      return { tiles: ts.length, mid: ts[0] ? Math.round(ts[0].getBoundingClientRect().x + ts[0].getBoundingClientRect().width / 2) : null, mode: window.__strip.mode,
        lib: [...document.querySelectorAll('#addRing .add-pick')].filter(t => t.getBoundingClientRect().width > 0).length }; });
    let s = await st();
    if (s.tiles !== 1 || Math.abs(s.mid - 640) > 2 || s.mode) throw new Error('one shape should be one tile at the middle: ' + JSON.stringify(s));
    await fp.keyboard.press('Control+a'); await fp.keyboard.press('Delete'); await fp.waitForTimeout(500);
    s = await st();
    if (s.mode !== 'add' || !(s.lib >= 5)) throw new Error('an empty drawing should show the library: ' + JSON.stringify(s));
    // a live morph with its strip closed (the animation's bar goes with it): the browser has the foot, not nothing
    await fp.keyboard.press('Control+z'); await fp.waitForTimeout(400); await fp.evaluate(() => window.__strip.open(null));
    await fp.keyboard.press('Control+a'); await fp.click('#bMorphOpen'); await fp.waitForFunction(() => document.body.classList.contains('morphing') && /^anim/.test(window.__strip.mode || ''), null, { timeout: 10000 });
    await fp.evaluate(() => window.__strip.open(null)); await fp.waitForTimeout(400);
    s = await st();
    if (s.mode || s.tiles !== 1 || !(await fp.evaluate(() => document.body.classList.contains('morphing')))) throw new Error('a live morph with the strip closed should show the browser: ' + JSON.stringify(s));
    // the cause of the bare foot (Tom: "crashes on this line. sp.refX.set(X)"): a live shape restored with no reference,
    // or one of another length, threw on the morph's next frame. Any page error fails this part; the time is moved to draw one.
    const spoiled = await fp.evaluate(() => window.__anim.spoilRefs());
    if (!spoiled.some(Boolean)) throw new Error('no live leaves shape to try a missing reference on: ' + JSON.stringify(spoiled));
    await fp.click('#bMorphOpen'); await fp.waitForFunction(() => /^anim/.test(window.__strip.mode || ''), null, { timeout: 10000 });
    await fp.evaluate(() => { const r = document.getElementById('morphT'); r.value = String((+r.max || 1) * 0.37); r.dispatchEvent(new Event('input', { bubbles: true })); });
    await fp.waitForTimeout(400);
    if (failures.length !== before) throw new Error('a live shape without its reference threw: ' + failures[failures.length - 1]);
  } catch (e) { failures.push(`[there is always a footer] ${e.message.split('\n')[0]}`); }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} there is always a footer`);
  await fp.close();
}

/* A SAVED SESSION IS READ AS A STRANGER'S FILE (16 Nov 2026, "4": "Harden session restore"). A session saved, then
   spoiled the ways a save can be wrong (a shape with no leaves, one whose rows are of different lengths, a view of no
   size, a timeline that is not one), and the page opened on it: the good shape is there, the bad ones are not, the bars
   and the foot stand, and nothing throws. */
T.current = 'a spoiled session still opens';
{
  const before = failures.length;
  const rp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  rp.on('pageerror', e => failures.push(`[a spoiled session] ${e.message}`));
  await rp.route(/fonts\.g/, r => r.abort());
  try {
    const three = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300"><circle cx="100" cy="150" r="70"/><circle cx="300" cy="150" r="70"/><circle cx="500" cy="150" r="70"/></svg>';
    await rp.goto(new URL('draw.html', base).href, { waitUntil: 'load' });
    await rp.waitForFunction(() => window.__strip && window.__box, null, { timeout: 15000 });
    await rp.setInputFiles('#fLoad', { name: 'three.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(three) });
    await rp.waitForTimeout(800); await rp.keyboard.press('Control+a'); await rp.keyboard.press('ArrowRight');
    await rp.waitForTimeout(1200);                                                                               // the edit is saved too, so nothing is waiting to be
    await rp.waitForFunction(() => { try { const d = JSON.parse(localStorage.getItem('tangent.scene.v1')); return d && d.subpaths.length === 3; } catch (_) { return false; } }, null, { timeout: 15000 });
    const spoil = await rp.evaluate(() => { const d = JSON.parse(localStorage.getItem('tangent.scene.v1')), a = d.subpaths[1], b = d.subpaths[2];
      for (const k of ['x', 'y', 'rx', 'ry']) delete a[k];                                            // a shape with nothing in it
      const row = b.lz ? 'ry' : 'y'; b[row] = b[row].slice(0, Math.floor(b[row].length / 32) * 16);     // rows of different lengths
      if (!b.lz) delete b.ry;
      d.view = { zoom: 0, panX: null, panY: 'x' }; d.morphs = [{ at: 7, keys: 'no' }, null]; d.morphStops = 'no'; d.grid = { mode: 'neither', size: -4 };
      localStorage.setItem('tangent.scene.v1', JSON.stringify(d)); return d.subpaths.length; });
    await rp.reload({ waitUntil: 'load' });
    await rp.waitForFunction(() => window.__strip && window.__box, null, { timeout: 15000 });
    await rp.waitForTimeout(800);
    const r = await rp.evaluate(() => ({ n: window.__box.count(), dropped: window.__restoreDropped, threw: window.__restoreThrew || '',
      bar: document.querySelector('.topbar .controls').getBoundingClientRect().height > 20, foot: document.getElementById('shapeScroller').getBoundingClientRect().height > 20,
      tiles: [...document.querySelectorAll('#shapeScroller .shape-tile')].filter(t => t.getBoundingClientRect().width > 0).length }));
    if (spoil !== 3 || r.n !== 1 || r.dropped !== 2 || r.threw || !r.bar || !r.foot || r.tiles !== 1) throw new Error('the page on a spoiled session: ' + JSON.stringify(r));
    if (failures.length !== before) throw new Error('it threw: ' + failures[failures.length - 1]);
  } catch (e) { failures.push(`[a spoiled session still opens] ${e.message.split('\n')[0]}`); }
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} a spoiled session still opens`);
  await rp.close();
}

await T.finish();
