// tvf-rows.js — rows of a .tvf file that are signals: written, read back, and read at any place along them.
// ============================================================================
// THE REFERENCE FOR papers/tvf.md §2.11 (25 Dec 2026, Tom: "merge 180 when green, then add the tag"). A curve file's
// rows are the x and y of a drawn shape and tvf-reader.js reads those; a row here is any signal, a line of a picture
// or a frame of sound, with any number of channels and with cascade levels (§2.3). The tag `#meta ends:` says what lies
// past the ends of a row:
//
//   wrap     the row's other end (what a row with no tag is)
//   mirror   the row's mirror image; the leaves are where they always are
//   chord    the mirror image, with the leaves gathered towards the ends
//
// NOTHING NEW IS EVALUATED. A row held with its mirror image is the row followed by itself backwards, read by the
// same kernel. What differs is which slope a place on the row is read at, and slopes are all `at` uses: a place u
// on a chord row is the share s²/(1 + s²), so its slope is √(u/(1 − u)), with no angle in it. An even row's
// places are equal steps of the turn, so there the slope is a tangent, taken once.
//
// Loaded after tvf-core.js, whose kernel it uses (the global `tvf`). No page loads it yet: `npm test` (unit) does.
'use strict';
const TVF_ROWS = (function () {
  const ENDS = ['wrap', 'mirror', 'chord'];
  const known = ends => { if (!ENDS.includes(ends)) throw new Error(`unknown ends "${ends}" (wrap, mirror or chord)`); return ends; };

  /** Where the N leaves of a row sit, each a share of the row from 0 to 1: where a writer reads its signal. */
  function places(N, ends = 'wrap') {
    known(ends);
    return Float64Array.from({ length: N }, (_, k) => {
      if (ends !== 'chord') return (k + 0.5) / N;
      const s = Math.tan((2 * k + 1) * Math.PI / (4 * N));
      return s * s / (1 + s * s);
    });
  }

  /** The slope at which a place u on the row, 0 to 1, is read. */
  const slope = (u, ends) => ends === 'chord' ? (u < 1 ? Math.sqrt(u / (1 - u)) : Infinity) : Math.tan(Math.PI * u / (ends === 'wrap' ? 1 : 2));

  /** The row at the places us. Every value is the leaves' values, weighed by the kernel. */
  function readAt(row, ends, us) {
    known(ends);
    const N = row.length, all = ends === 'wrap' ? row : Float64Array.from({ length: 2 * N }, (_, k) => row[k < N ? k : 2 * N - 1 - k]);
    const n = all.length, held = tvf.leafSlopes(n);
    return Float64Array.from(us, u => {
      const s = slope(u, ends);
      let sum = 0;
      for (let k = 0; k < n; k++) sum += all[k] * tvf.kernelSlope(isFinite(s) ? tvf.slopeDiff(s, held[k]) : 1 / held[k], n);
      return sum;
    });
  }
  const at = (row, ends, u) => readAt(row, ends, [u])[0];
  /** The row drawn at M even places, each the middle of its step. */
  const sample = (row, ends, M) => readAt(row, ends, Float64Array.from({ length: M }, (_, i) => (i + 0.5) / M));

  /** Signals to text. `signals` is a list of signals, each a list of channels, each its values at places(N, ends). */
  function write(signals, { ends = 'wrap', digits = 8, meta = {} } = {}) {
    known(ends);
    const N = signals[0][0].length, C = signals[0].length, out = [`TVF ${N} ${signals.length} ${C}`];
    for (const k in meta) out.push(`#meta ${k}:${meta[k]}`);
    if (ends !== 'wrap') out.push(`#meta ends:${ends}`);
    for (const channels of signals) {
      if (channels.length !== C) throw new Error(`a signal has ${channels.length} channels, the first has ${C}`);
      for (const row of channels) {
        if (row.length !== N) throw new Error(`a row has ${row.length} leaves, the first has ${N}`);
        const peak = row.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
        out.push((peak ? Math.floor(Math.log2(peak)) : 0) + ' ' + Array.from(row, v => String(+v.toPrecision(digits))).join(' '));
      }
    }
    return out.join('\n') + '\n';
  }

  /** Text to documents, one an element: {N, ends, meta, signals}, each signal's cascade levels already summed. */
  function read(text) {
    const lines = text.split(/\r?\n/).map(l => l.trim()), docs = [];
    let i = 0;
    const next = () => { while (i < lines.length && !lines[i]) i++; return i < lines.length; };
    while (next()) {
      if (lines[i].startsWith('#')) { i++; continue; }                 // a comment between documents
      const h = lines[i].match(/^TVF\s+(\d+)\s+(\d+)\s+(\d+)$/);
      if (!h) { if (docs.length) break; throw new Error('not a TVF file (expected "TVF W H C" header)'); }
      i++;
      const H = +h[2], C = +h[3], meta = {}, signals = [], rows = [];
      let N = +h[1];
      while (next() && lines[i].startsWith('#')) {
        const m = lines[i++].match(/^#meta\s+([^:]+?)\s*:\s*(.*)$/);
        if (m) meta[m[1]] = m[2];
      }
      const ends = known(meta.ends || 'wrap'), L = +((/(?:^|,)\s*L=(\d+)/.exec(meta.cascade || '') || [])[1] || 1);
      if (!N) throw new Error('a drawn shape saved by its corners, with no rows (papers/tvf.md §2.9); tvf-reader.js reads it');
      if (!H || !C || !L || H % L) throw new Error(`${H} rows do not make stacks of ${L} levels`);
      for (let r = 0; r < H; r++) for (let c = 0; c < C; c++) {
        if (!next()) throw new Error(`the file ends early, at row ${r} channel ${c}`);
        rows.push(lines[i++].split(/\s+/).map(Number));                // the first number is the row's band (§2.2)
      }
      // Rows that all agree on how many leaves they hold are believed over the header (§2.1). A row alone has only
      // the header to agree with, and rows with no band are each a leaf short.
      const n = rows[0].length - 1;
      if (rows.length > 1 && n > 0 && rows.every(v => v.length === n + 1 && Number.isInteger(v[0]) && Math.abs(v[0]) <= 128)) N = n;
      rows.forEach((v, j) => {
        const r = Math.floor(j / C), c = j % C;
        if (v.length !== N + 1 || !v.every(Number.isFinite)) throw new Error(`row ${r} channel ${c}: expected ${N} numbers after the band, got ${v.slice(1).filter(Number.isFinite).length}`);
        if (r % L === 0 && c === 0) signals.push(Array.from({ length: C }, () => new Float64Array(N)));
        const sum = signals[signals.length - 1][c];
        for (let k = 0; k < N; k++) sum[k] += v[k + 1];
      });
      docs.push({ N, ends, meta, signals });
    }
    if (!docs.length) throw new Error('empty file');
    return docs;
  }

  return { ENDS, places, slope, at, sample, readAt, write, read };
})();
if (typeof module !== 'undefined' && module.exports)
  module.exports = { TVF_ROWS };
