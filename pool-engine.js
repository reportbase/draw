/* ═══ THE POOL ENGINE ══════════════════════════════════════════════════════════════════════════════════════════════════
   (4 Dec 2026; Tom: "Do the correct thing because we will be using the pool engine as a stand alone in both repositories.")
   The table played from inside, as one file with no page in it: wander's play-trick.html loads it (<script src>), and the
   games page carries it verbatim inside its TRICK_APP, between `// >>> copied from wander, unchanged: pool-engine` and
   `// <<< end of pool-engine` (games' tests/pool-sync.mjs fails when the copy drifts). THIS FILE IS THE SOURCE: change it
   here, in wander, then copy it into games.html. A classic script; its top-level names are the engine's.
   It holds: the tower (one top, R and G, every other amount a ratio of its unit: PEX, plans/pex-plan.md; keep it so, a new
   constant goes into RATIO and `scaleTest(4, refShots())` must stay bit for bit), the table (setTop, setTable, withTable:
   six pockets with jaws, no pockets, or plain holes; rails moved out), the physics (contact at h + v = 1 read from inside,
   Han's cushion, the cloth, spin, throw, squirt, jumps, a slope), games' additions (fixed balls, balls on a rail, the TRAP
   hook; Nov 25), the whole shot ahead (`simulate`), what a player sees (`sightOf`), the layouts and the fifteen challenges
   with their reference shots, the strike, and the checks (`spinChecks`, `scaleTest`, `refShots`).
   It reads nothing of a page: a function that needs the balls on a table, the chalk or the cue's rise takes them. ══ */
const TAU = 2 * Math.PI, D = Math.PI / 180;
// ══ THE TOWER (4 Dec 2026, PEX, plans/pex-plan.md; Tom: "expland the pool engine to support more physics, and integrate
//    simplification ideas from the paper such as the tower"). One top: the ball's radius R (a length) and the table's
//    gravity G (an acceleration). Every other amount the engine reads is a ratio of the unit it is: a length in R, a
//    time in √(R/G), a speed in √(G·R), an acceleration in G, a threshold in the unit it compares. Material constants
//    are pure numbers. So the engine has no amount but the top: scaled by k (R ×k, G kept, times and speeds ×√k), the
//    game is the same game bit for bit (X1; PTA and MJA found the amounts where an engine's units enter, this one has
//    none but R and G). The page draws at R = 0.45, G = 154 (9.81 m/s² over a real ball's 0.028575 m, times 0.45: real
//    seconds); the one amount carried in is the real radius, for metres. The ratios are this table's old numbers
//    divided by their units at the page's top, so the page plays as before; setTop() builds the engine at any top. ══
const TOP0 = { R: 0.45, G: 154 }, R_M = 0.028575;
const T0 = Math.sqrt(TOP0.R / TOP0.G), V0 = Math.sqrt(TOP0.G * TOP0.R);
const RATIO = {
    lx: 20 / TOP0.R, lz: 10 / TOP0.R, tip: 0.1 / TOP0.R, cushH: 1.27,
    frame: (1 / 60) / T0, sub: 4,
    roll: 1.2 / TOP0.G, slide: 30 / TOP0.G, spin: 4 / TOP0.G,          // the cloth's drag, its grip on a slip, the spin's wear: of G
    eBall: 0.96, eTable: 0.5, muTip: 0.6,
    gripA: 9.951e-3, gripB: 0.108, gripC: 1.088 * (R_M / TOP0.R) * V0,  // the throw's fit, its slide speed over √(GR)
    bounce: 1.5 / V0, eps: 1e-12 / V0,                                   // a bounce too small to leave the slate; a slip that is none
    // Han's cushion (2005, as pooltool 0.6.0 carries it): restitution and friction, pure numbers
    eRail: 0.85, muRail: 0.2,
    // squirt (Alciatore TP A-31): the ball's mass over the cue's end mass
    mEnd: 20,
    // the pockets as games aim at them (the old table's points and its pocket's reach, 0.85): in R
    pock: 0.85 / TOP0.R, sideOff: 0.2 / TOP0.R,
    // games' crowded tables (Nov 29): the grid's cell past the widest pair's reach, of the widest ball
    cellPad: 0.05 / TOP0.R,
    // breaking and blasting (11 Dec 2026, DEM, plans/dem-plan.md): a breakable ball splits when one contact changes its speed by more
    // than `breakV` of √(GR); a piece under `minFrag` of R is dust and leaves the table; the pieces fly apart at `splitV` of the speed
    // change; a charge's ring has the reach `blastA` R at one time unit √(R/G) for a charge of size 1, the gas behind it moving at
    // `blastFlow` of the ring's speed (2/(γ + 1), γ = 1.4), no ball pushed faster than `blastMax` √(GR); the ring stops past `blastEnd` R
    breakV: 2.2, minFrag: 0.22, splitV: 0.35, blastA: 4, blastFlow: 0.833, blastMax: 7, blastEnd: 14,
};
let R, G, R_TIP, LX, LZ, FRAME, SUB, MU, MU_S, MU_SP, E_BALL, E_TABLE, MU_TIP, CUSH_H, EPS, BOUNCE, HEAD, E_RAIL, MU_RAIL, POCK;
let ABS_SLIP = false;   // X1b: the slip threshold left an absolute amount (10⁻¹² units a second), for the scale test only
let SLOPE = [0, 0];     // the cloth's slope, a share in x and z (PEX 4): downhill pull on a ball's centre G·σ
const gripOf = slide => RATIO.gripA + RATIO.gripB * Math.exp(-RATIO.gripC * slide / Math.sqrt(G * R));
// spin: the cloth's grip on a sliding ball (MU_S), its drag on a rolling one (MU), on a ball's spin about the vertical
// (MU_SP, at its surface), the chalked tip's grip on the white (MU_TIP). Real cloth grips a sliding ball about twenty
// times harder than it drags a rolling one; a chalked tip about 0.6. Between balls the grip is weak (a polished ball on
// a polished ball), enough to throw a struck ball a few degrees and to pass it some of the white's side spin, and it
// falls as they slide past each other faster: the fit to measured throw in Alciatore's TP A-14, μ = 0.00995 +
// 0.108·e^(−1.088·v), v their sliding speed in m/s (CUE run 2), written here with the speed over √(G·R). Off the cloth
// a ball falls (G) and bounces on the slate (E_TABLE).
// (Tried and taken out, 11 Oct: the cloth gripping the white during the instant a raised cue presses it into the slate.
// At real cloth's grip, MU_S/G = 0.195, that stops the white's slip at once, so a massé's whole bend became a kink at
// the strike, though real massés curve: the ball sinks a little into the cloth, which this contact does not model.)
// the cushion's nose stands 0.635 of a ball's height above the cloth (CUSH_H): a ball in the air whose bottom is above
// it flies over the cushion, and off the table once wholly past it.
// ══ pockets with jaws (PEX 5): the rails end at jaw points; from each a facing runs into the pocket at the pocket's
//    mouth angle (WPA: corner mouth 4.5 in, 142°; side 5 in, 104°; a ball 2.25 in, so an inch is R/1.125), with a small
//    round nose at the jaw point. The facings' directions are written as their unit vectors (the blueprint's geometry,
//    given, not turned): corner (0.788, 0.616), side (0.242, 0.970). A ball drops when its centre is over the pocket's
//    hole (a circle just past the mouth). All in R. ══
const JAW = { cMouth: 4, sMouth: 4.444, cDir: [0.788, 0.616], sDir: [0.242, 0.970], depth: 1.778, nose: 0.15,
              cHole: [0.3, 1.9], sHole: [0.9, 1.6] };   // a hole: [its centre's distance past the corner or rail, its radius], in R
let RAIL_SEGS = [], NOSES = [], HOLES = [], CUSH_ALL = [], CUSH_BOX = [0, 0];
// the table's kind (setTable): six pockets with jaws (the default), no pockets (`pockets: 'none'`), or plain round holes at
// given points (`pockets: [[x, z], …]`, bumper pool's); `out` moves the rails that far past the cloth's edge (bowling's ditch).
// POCKETS is the table's pockets as a game names and aims at them (index = the pocket's number), CUSHIONS the four rails as
// lines (a ball in the air wholly past one is off the table). Both are kept in place, so a reference to them stays good.
const POCKETS = [], CUSHIONS = [];
let TABLE = {};
function setTop(Rv, Gv) {
    R = Rv; G = Gv; const T = Math.sqrt(R / G), V = Math.sqrt(G * R);
    R_TIP = RATIO.tip * R; LX = RATIO.lx * R; LZ = RATIO.lz * R; CUSH_H = RATIO.cushH * R;
    FRAME = RATIO.frame * T; SUB = RATIO.sub;
    MU = RATIO.roll * G; MU_S = RATIO.slide * G; MU_SP = RATIO.spin * G;
    E_BALL = RATIO.eBall; E_TABLE = RATIO.eTable; MU_TIP = RATIO.muTip; E_RAIL = RATIO.eRail; MU_RAIL = RATIO.muRail;
    EPS = RATIO.eps * V; BOUNCE = RATIO.bounce * V; HEAD = [-LX / 4, 0]; POCK = RATIO.pock * R;
    buildTable();
}
function buildTable() {
    RAIL_SEGS = []; NOSES = []; HOLES = []; POCKETS.length = 0;
    const out = TABLE.out || 0, X0 = LX / 2 + out, Z0 = LZ / 2 + out;
    CUSHIONS.splice(0, CUSHIONS.length, [-1, 0, b => b.x + X0], [1, 0, b => X0 - b.x], [0, -1, b => b.z + Z0], [0, 1, b => Z0 - b.z]);
    if (TABLE.pockets == null || TABLE.pockets === 'six') {
        // the cushions: per corner of the table and per long side, the jaw points and their facings
        const a = JAW.cMouth / Math.SQRT2 * R, w = JAW.sMouth / 2 * R, dep = JAW.depth * R, rn = JAW.nose * R;
        const cLen = dep / JAW.cDir[1], sLen = dep / JAW.sDir[1];
        // a jaw: its point p on the rail line, the rail running along +u (into the table's side), out the cushion's outward normal o,
        // the facing toward −u and out by dir; the nose sits inside the cushion, tangent to the rail line
        const jaw = (p, u, o, dir, len) => {
            const f = [-u[0] * dir[0] + o[0] * dir[1], -u[1] * dir[0] + o[1] * dir[1]];
            RAIL_SEGS.push({ p, q: [p[0] + f[0] * len, p[1] + f[1] * len], facing: true, o: [u[0] * dir[1] + o[0] * dir[0], u[1] * dir[1] + o[1] * dir[0]] });
            NOSES.push({ c: [p[0] + o[0] * rn, p[1] + o[1] * rn], r: rn });
        };
        const X = LX / 2, Z = LZ / 2;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {   // a corner pocket at (sx·X, sz·Z)
            jaw([sx * (X - a), sz * Z], [-sx, 0], [0, sz], JAW.cDir, cLen);      // on the long rail
            jaw([sx * X, sz * (Z - a)], [0, -sz], [sx, 0], JAW.cDir, cLen);      // on the short rail
            const k = JAW.cHole[0] * R / Math.SQRT2; HOLES.push({ c: [sx * (X + k), sz * (Z + k)], r: JAW.cHole[1] * R, name: (sz < 0 ? 0 : 3) + (sx < 0 ? 0 : 2) });
        }
        for (const sz of [-1, 1]) {                               // a side pocket at (0, sz·Z)
            jaw([w, sz * Z], [1, 0], [0, sz], JAW.sDir, sLen); jaw([-w, sz * Z], [-1, 0], [0, sz], JAW.sDir, sLen);
            HOLES.push({ c: [0, sz * (Z + JAW.sHole[0] * R)], r: JAW.sHole[1] * R, name: sz < 0 ? 1 : 4 });
        }
        // the rails' noses, jaw to jaw: the long rails in two halves either side of the side pocket, the short rails whole
        for (const sz of [-1, 1]) { RAIL_SEGS.push({ p: [-(X - a), sz * Z], q: [-w, sz * Z], o: [0, sz] }, { p: [w, sz * Z], q: [X - a, sz * Z], o: [0, sz] }); }
        for (const sx of [-1, 1]) RAIL_SEGS.push({ p: [sx * X, -(Z - a)], q: [sx * X, Z - a], o: [sx, 0] });
        const so = RATIO.sideOff * R;
        POCKETS.push([-X, -Z], [0, -Z - so], [X, -Z], [-X, Z], [0, Z + so], [X, Z]);
    } else {   // no jaws: four whole rails, each read as its whole line with its side (`whole`), as the old table's were, so nothing
               //   squeezed into a corner gets past one; and plain round holes (a ball drops when its centre is within POCK of one)
        RAIL_SEGS.push({ p: [-X0, -Z0], q: [X0, -Z0], o: [0, -1], whole: true }, { p: [-X0, Z0], q: [X0, Z0], o: [0, 1], whole: true },
                       { p: [-X0, -Z0], q: [-X0, Z0], o: [-1, 0], whole: true }, { p: [X0, -Z0], q: [X0, Z0], o: [1, 0], whole: true });
        if (Array.isArray(TABLE.pockets)) TABLE.pockets.forEach((p, k) => { POCKETS.push([p[0], p[1]]); HOLES.push({ c: [p[0], p[1]], r: POCK, name: k }); });
    }
    CUSH_ALL = RAIL_SEGS.concat(NOSES);
    CUSH_BOX = [X0, Z0];   // every rail, facing and nose lies on or outside this box's edge (the noses tangent to it from outside)
}
function setTable(spec) { TABLE = { ...(spec || {}) }; buildTable(); }
// a table of another kind for one call, the default put back after (games' carom, bowling and bumper pool)
function withTable(spec, f) { const old = TABLE; setTable(spec); try { return f(); } finally { setTable(old); } }
setTop(TOP0.R, TOP0.G);
// a hole's name is the pocket's number as a game names it (0–2 the near rail's corner, side, corner; 3–5 the far rail's)
let muB = null;   // the balls' grip: null, the fit (gripOf); 0 in spinChecks for the textbook results (which assume balls without it)
const COLS = { 1: '#e3c33b', 2: '#2f5fd0', 3: '#d23a2f', 4: '#6b3fa0', 5: '#e0782a', 6: '#2e8b57', 7: '#7a2f2a', 8: '#16161a' };
for (let k = 9; k <= 15; k++) COLS[k] = COLS[k - 8];
for (let k = 16; k <= 25; k++) COLS[k] = k <= 20 ? '#c8312b' : '#ece4cf';   // (games' bumper pool: reds and ivories, Nov 25)
let TRAP = null;  // (games' bowling ditch, Nov 25: a hook on every ball after it moves, which puts the ball on a rail as it falls in)
const ballOf = (n, x, z) => ({ n, x, z, y: 0, vx: 0, vz: 0, vy: 0, wx: 0, wy: 0, wz: 0, r: R, m: 1, col: n === 0 ? '#f2f0ea' : COLS[n], stripe: n >= 9, cue: n === 0, sunk: false });

// ══ played from inside (pool.html, POL runs 1–2) ══
// what arrives at a from b: b's direction and v = r_b/d
function image(a, b) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); return { n: [dx / d, dz / d], v: b.r / d, fix: !!b.fixed, rail: b.rail || null }; }
// what a does with it, in its own size: the other's motion converted by v/h, the mass ratio (h/v)³ (one material)
// want (11 Dec 2026, EOS run 1's E1): the path the pair's first ball took, { exact, tau }. Each ball finds the moment of contact
// in its own frame, and where it lies at the tick's edge (τ = tick) the two roundings can fall either side: one ball met
// exactly, the other as an overlap, pushed along two lines, and the pair lost energy and momentum (one contact in 2.7 million at
// area fraction 0.64). The second ball takes the first's path only where its own disagrees, so every other contact is unchanged.
function respond(a, ia, ib, ub, e, tick, want) {
    const v = ia.v, h = ib.v, n = ia.n, ua = [a.vx / a.r, a.vz / a.r];
    const over = (h + v - 1) / (2 * h), ubA = [ub[0] * v / h, ub[1] * v / h];
    const w = [ubA[0] - ua[0], ubA[1] - ua[1]], vr = w[0] * n[0] + w[1] * n[1];
    // a ball on a rail (games' bowling ditch, Nov 25: "The balls can move in the ditch lateraly") moves only along it: what it is pushed it takes
    // along the rail alone, and against a push square to its rail it stands as a fixed ball does
    const rl = a.rail, pr = s => rl ? [(s[0] * rl[0] + s[1] * rl[1]) * rl[0], (s[0] * rl[0] + s[1] * rl[1]) * rl[1]] : s;
    if (!(vr < 0)) return { step: pr([-over * n[0], -over * n[1]]), du: [0, 0], hit: false, n, tau: 0 };
    // exact contact (POL run 9): the reading passed h + v = 1 within this tick. How long ago was it exactly 1? In a's own
    // radii the other is at n/h, the pair touches at 1 + v/h, and they close at w: solve |n/h − w·τ| = 1 + v/h, τ ≥ 0
    const p = [n[0] / h, n[1] / h], c = 1 + v / h, ww = w[0] * w[0] + w[1] * w[1], pw = p[0] * w[0] + p[1] * w[1];
    let tau = ww > 0 ? (pw + Math.sqrt(Math.max(0, pw * pw - ww * (p[0] * p[0] + p[1] * p[1] - c * c)))) / ww : NaN;
    let m = n, step;
    if (want && want.exact !== (tau >= 0 && tau <= (tick || 0))) tau = want.exact ? want.tau : NaN;
    if (tau >= 0 && tau <= (tick || 0)) {   // the line of centres then; respond along it; since then it has moved with the new motion
        const pc = [p[0] - w[0] * tau, p[1] - w[1] * tau], l = Math.hypot(...pc); m = [pc[0] / l, pc[1] / l];
    } else tau = NaN;                        // overlapping from before this tick (a ball set down too close): the old push
    // a fixed ball (games' bowling ditch, Nov 25: "The balls in the ditch block other balls") takes no push and gives the whole rebound
    // each side's share of the push along the line of centres: 1 free, 0 fixed, the square of the line's slope to its rail on a rail
    const cOf = (fx, r_) => fx ? 0 : r_ ? (r_[0] * m[0] + r_[1] * m[1]) ** 2 : 1, ca = cOf(a.fixed, rl), cb = cOf(ia.fix, ia.rail), den = ca + (h / v) ** 3 * cb;
    const k = ca && den > 0 ? (1 + e) * (w[0] * m[0] + w[1] * m[1]) / den : 0, du = pr([k * m[0], k * m[1]]);
    step = a.fixed ? [0, 0] : isNaN(tau) ? pr([-over * n[0], -over * n[1]]) : [du[0] * tau, du[1] * tau];
    return { step, du, hit: true, exact: !isNaN(tau), n: m, tau: isNaN(tau) ? 0 : tau, hvC: isNaN(tau) ? h + v : c / Math.hypot(p[0] - w[0] * tau, p[1] - w[1] * tau) };
}
/* MANY BALLS, ONE CELL AT A TIME (Nov 29: "The pool engine is very realistic.   I wonder if we could create a scaled up version of that for more
   complicated situations"): every pair of balls was asked whether it touched, n(n − 1)/2 questions a substep, 11,000 of them for 150 balls. Above
   `CROWD_N` balls the table is cut into cells a little wider than the widest pair can reach (a ratio of the widest ball, so the
   cut scales with the top), and a ball asks only the balls in its own cell and the eight round it, in the same order as before
   (i, then each j > i in turn): two balls in cells apart cannot touch, so what is found is what the whole loop finds. Below `CROWD_N` (every rack of the other games) the loop is as it was, so their shots and their baked games are unchanged. */
const CROWD_N = 40;
function pairs(B, log) {
    if (B.length > CROWD_N) return pairsGrid(B, log);
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) meet(B[i], B[j], log);
}
function pairsGrid(B, log) {
    let rm = 0; for (const b of B) if (!b.sunk && b.r > rm) rm = b.r;
    const cs = (2 + RATIO.cellPad) * rm, cell = new Map(), key = (cx, cz) => cx * 65536 + cz, at = new Array(B.length);
    for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.sunk) continue;
        const cx = Math.floor(b.x / cs), cz = Math.floor(b.z / cs), k = key(cx, cz); at[i] = [cx, cz];
        const L = cell.get(k); if (L) L.push(i); else cell.set(k, [i]); }
    const near = [];
    for (let i = 0; i < B.length; i++) { const c = at[i]; if (!c) continue;
        near.length = 0;
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const L = cell.get(key(c[0] + dx, c[1] + dz)); if (L) for (const j of L) if (j > i) near.push(j); }
        near.sort((a, b) => a - b);
        for (const j of near) meet(B[i], B[j], log);
    }
}
function meet(A, Bb, log, touch) {   // touch: the event integrator (EVT) calls it at the moment h + v = 1, not past it
    {
        if (A.sunk || Bb.sunk) return;
        if (A.y > 0 || Bb.y > 0) { inAir(A, Bb, log); return; }   // one of them off the cloth: the reading takes the height in
        const ex = Bb.x - A.x, ez = Bb.z - A.z, d2 = ex * ex + ez * ez, rr = A.r + Bb.r;
        if (!touch && (!(rr * rr > d2) || d2 === 0)) return;   // the pair's h + v, squared, below 1: no root taken until it nears contact
        const ia = image(A, Bb), ib = image(Bb, A);
        if (!touch && !(ib.v + ia.v > 1)) return;       // contact is h + v = 1
        const uA = [A.vx / A.r, A.vz / A.r], uB = [Bb.vx / Bb.r, Bb.vz / Bb.r];
        const ra = respond(A, ia, ib, uB, E_BALL, FRAME / SUB), rb = respond(Bb, ib, ia, uA, E_BALL, FRAME / SUB, ra.hit ? ra : null);
        // the grip between them (throw, spin passed on): where they touch, their surfaces slide across each other at
        // s, along the horizontal t = ŷ × n, from the motions across the line of centres and both side spins (each tells
        // the other its side spin with its motion). Friction pulls against s, up to the grip (gripOf, at their sliding speed) times the push, and stops the
        // sliding if it can (each ball's share 7/2 per unit of mass: 1 from its motion, 5/2 from its spin).
        // The slide has an upright part too, sv, from top and back spin (and any motion up or down): the grip pulls against
        // the whole slide, (s, sv), up to the grip times the push. The upright pull turns only the spins (the slate takes its
        // push), 5/2 per unit of mass, so a rolling white leaves the struck ball a little backspin, gear-fashion.
        let ft = null;
        if (ra.hit) {
            const n = ra.n, tx = n[1], tz = -n[0], s = (A.vx - Bb.vx) * tx + (A.vz - Bb.vz) * tz + A.r * A.wy + Bb.r * Bb.wy;
            const sv = (A.vy - Bb.vy) + A.r * (A.wz * n[0] - A.wx * n[1]) + Bb.r * (Bb.wz * n[0] - Bb.wx * n[1]);   // (ω × n)·ŷ
            const Jn = A.m * Math.hypot(ra.du[0], ra.du[1]) * A.r, ss = Math.hypot(s, sv), im = 1 / A.m + 1 / Bb.m;
            if (ss > EPS) {
                const k = (3.5 * s * s + 2.5 * sv * sv) / (ss * ss), J = Math.min((muB ?? gripOf(ss)) * Jn, ss / (k * im)), Jt = J * s / ss, Jv = J * sv / ss;
                // the upright pull −Jv·ŷ on A at r_a·n, +Jv·ŷ on B at −r_b·n: each spin turns by −(5/2)·Jv/(m r) about n × ŷ
                const nxy = [-n[1], 0, n[0]];   // n × ŷ, n = (n0, 0, n1)
                ft = { ax: -Jt * tx / A.m, az: -Jt * tz / A.m, bx: Jt * tx / Bb.m, bz: Jt * tz / Bb.m,
                       wa: -2.5 * Jt / (A.m * A.r), wb: -2.5 * Jt / (Bb.m * Bb.r),
                       ua: nxy.map(x => -2.5 * Jv * x / (A.m * A.r)), ub: nxy.map(x => -2.5 * Jv * x / (Bb.m * Bb.r)) };
            }
        }
        if (log && (ra.hit || rb.hit)) log(A, Bb, ia, ib, ra);   // before either changes its motion
        A.x += ra.step[0] * A.r; A.z += ra.step[1] * A.r; Bb.x += rb.step[0] * Bb.r; Bb.z += rb.step[1] * Bb.r;
        A.vx += ra.du[0] * A.r; A.vz += ra.du[1] * A.r; Bb.vx += rb.du[0] * Bb.r; Bb.vz += rb.du[1] * Bb.r;
        if (ft) {
            A.vx += ft.ax; A.vz += ft.az; Bb.vx += ft.bx; Bb.vz += ft.bz; A.wy += ft.wa; Bb.wy += ft.wb;
            A.wx += ft.ua[0]; A.wz += ft.ua[2]; Bb.wx += ft.ub[0]; Bb.wz += ft.ub[2];
            A.x += ft.ax * ra.tau; A.z += ft.az * ra.tau; Bb.x += ft.bx * rb.tau; Bb.z += ft.bz * rb.tau;   // moved with it since contact
        }
        // a breakable ball (DEM) keeps the largest change one contact made to its speed, for `breakUp` to read between ticks
        if (A.brk && ra.hit) A.jolt = Math.max(A.jolt || 0, Math.hypot(ra.du[0], ra.du[1]) * A.r);
        if (Bb.brk && rb.hit) Bb.jolt = Math.max(Bb.jolt || 0, Math.hypot(rb.du[0], rb.du[1]) * Bb.r);
    }
}
// ══ a contact with a ball off the cloth (a jump): the pair reads h + v = (r_a + r_b)/d with d through the air, height
//    included; they touch at h + v = 1 and push along the line of centres in three dimensions. A ball on the cloth takes
//    no downward push (the slate takes it). Found at the tick, not exactly as on the cloth (POL run 9): rare and brief. ══
function inAir(A, Bb, log) {
    const dx = Bb.x - A.x, dy = Bb.y - A.y, dz = Bb.z - A.z, d = Math.hypot(dx, dy, dz), rr = A.r + Bb.r;
    if (!(d < rr) || d === 0) return;
    const n = [dx / d, dy / d, dz / d], vr = (Bb.vx - A.vx) * n[0] + (Bb.vy - A.vy) * n[1] + (Bb.vz - A.vz) * n[2];
    const push = (rr - d) / 2;
    A.x -= n[0] * push; A.z -= n[2] * push; Bb.x += n[0] * push; Bb.z += n[2] * push;
    if (A.y > 0) A.y = Math.max(0, A.y - n[1] * push); if (Bb.y > 0) Bb.y = Math.max(0, Bb.y + n[1] * push);
    if (!(vr < 0)) return;
    const J = (1 + E_BALL) * vr / (1 / A.m + 1 / Bb.m), l2 = Math.hypot(n[0], n[2]) || 1;
    if (log) log(A, Bb, { v: A.r / d }, { v: Bb.r / d }, { n: [n[0] / l2, n[2] / l2], tau: 0, hvC: rr / d });
    A.vx += J / A.m * n[0]; A.vz += J / A.m * n[2]; Bb.vx -= J / Bb.m * n[0]; Bb.vz -= J / Bb.m * n[2];
    const ay = J / A.m * n[1], by = -J / Bb.m * n[1];
    if (A.y > 0 || ay > 0) A.vy += ay; if (Bb.y > 0 || by > 0) Bb.vy += by;
}
// ══ a cushion, met (PEX 2, 5): a rail or a facing is a segment, a jaw's nose a small round post. Each is read as a ball
//    reads anything with an edge: its reach ρ (R for a segment, R + the nose's radius for a nose) over its distance δ to
//    the nearest point, and it touches at ρ/δ = 1, multiplied out, ρ² ≥ δ² (no root until it is met). The normal n points
//    from the ball to that point. ══
function cushionHit(b, c) {
    let ex, ez, rho;
    if (c.q) {   // a segment p–q: the nearest point, its share along the segment clamped to [0, 1]
        const dx = c.q[0] - c.p[0], dz = c.q[1] - c.p[1], t = Math.max(0, Math.min(1, ((b.x - c.p[0]) * dx + (b.z - c.p[1]) * dz) / (dx * dx + dz * dz)));
        // a ball whose centre has passed the segment's line (a fast one, within a substep): the rail's own side, o, out of the
        // table, so it is sent back, not on through (games' pool hockey found the puck leaving the table; Dec 4). Only past
        // the line: a contact from the table's side is read as before, bit for bit
        if (c.o && (c.whole || (t > 0 && t < 1))) { const sd = (c.p[0] - b.x) * c.o[0] + (c.p[1] - b.z) * c.o[1]; if (sd <= 0) return { n: c.o, gap: b.r - sd }; }
        ex = c.p[0] + t * dx - b.x; ez = c.p[1] + t * dz - b.z; rho = b.r;
    } else { ex = c.c[0] - b.x; ez = c.c[1] - b.z; rho = b.r + c.r; }
    const d2 = ex * ex + ez * ez;
    if (!(rho * rho > d2) || d2 === 0) return null;
    const d = Math.sqrt(d2); return { n: [ex / d, ez / d], gap: rho - d };
}
// ══ Han's cushion (2005; as pooltool 0.6.0's han2005, PEX 2). The rail meets the ball above its equator, at its nose,
//    CUSH_H up: from the ball's centre the contact's rise over its reach is a share, s = CUSH_H/R − 1, and the run
//    c = √(1 − s²); Han's θ_a enters only as these two (no angle). In the cushion's frame (X toward the cushion, Y along
//    it, Z up): the slide at the contact, Han's impulse with restitution E_RAIL and friction MU_RAIL (sticking if the
//    friction can stop the slide within the push, sliding otherwise), the vertical impulse left to the slate. ══
function han(b, n) {
    // (a ball of another size than the pool ball, games' crowd balls half one across or pool hockey's mallets, meets the
    //  cushion no more steeply, up or down, than a pool ball does: its share held to ±(CUSH_H/R − 1), so a ball under the
    //  nose has a contact at all, where Han's own share would pass 1; a pool ball's own share, to rounding, left as it is; Dec 4)
    const sm = RATIO.cushH - 1, sr = CUSH_H / b.r - 1, sh = Math.abs(sr) > sm * 1.000001 ? Math.sign(sr) * sm : sr, ch = Math.sqrt(1 - sh * sh), t = [n[1], -n[0]], m = b.m, Rb = b.r, II = 0.4 * m * Rb * Rb;
    const VX = b.vx * n[0] + b.vz * n[1], VY = b.vx * t[0] + b.vz * t[1], VZ = b.y > 0 ? b.vy : 0;
    const wX = b.wx * n[0] + b.wz * n[1], wY = b.wx * t[0] + b.wz * t[1], wZ = b.wy;
    const sx = VX * sh - VZ * ch + Rb * wY, sy = -VY - Rb * wZ * ch + Rb * wX * sh, cc = -VX * ch;
    const A = 3.5 / m, B = 1 / m, PzE = -(1 + E_RAIL) * cc / B, s0 = Math.hypot(sx, sy);
    let PxE, PyE;
    if (s0 / A <= MU_RAIL * PzE) { PxE = sx / A; PyE = sy / A; }
    else { PxE = MU_RAIL * PzE * sx / s0; PyE = MU_RAIL * PzE * sy / s0; }
    const PX = -PxE * sh - PzE * ch, PY = PyE, PZ = PxE * ch - PzE * sh;
    const vX = VX + PX / m, vY = VY + PY / m;
    const nwX = wX - Rb / II * PY * sh, nwY = wY + Rb / II * (PX * sh - PZ * ch), nwZ = wZ + Rb / II * PY * ch;
    b.vx = vX * n[0] + vY * t[0]; b.vz = vX * n[1] + vY * t[1];
    b.wx = nwX * n[0] + nwY * t[0]; b.wz = nwX * n[1] + nwY * t[1]; b.wy = nwZ;
}
// ══ spin and the cloth. A ball's state is its motion (vx, vz) and its spin (wx, wy, wz; y up). The point it stands on
//    moves over the cloth at u = (vx + r·wz, vz − r·wx): its slip. While it slips the cloth grips it (MU_S, against u),
//    which slows or speeds the ball and turns its spin, until the slip is gone, after 2/7 of it has gone into the
//    motion and 5/7 into the spin: then it rolls, and only the cloth's drag (MU) slows it, its spin following its motion.
//    Spin about the vertical (side, "English") does not touch the slip; it wears off on its own (MU_SP). ══
const slipOf = b => [b.vx + b.r * b.wz, b.vz - b.r * b.wx];
const pulled = b => !b.sunk && (SLOPE[0] || SLOPE[1]) && 5 / 7 * G * Math.hypot(SLOPE[0], SLOPE[1]) > MU;
function cloth(b, h) {
    let [ux, uz] = slipOf(b), us = Math.hypot(ux, uz);
    if (us > (ABS_SLIP ? 1e-12 : EPS)) {
        b.vx += G * SLOPE[0] * h; b.vz += G * SLOPE[1] * h;   // the slope pulls on the centre (PEX 4); the slip's grip shares it out
        // the slip read again after the pull (13 Dec 2026, Tom: "fix the cloth so a ball rolls on a slope"): read before it, the
        // grip took away the slip the ball had and left the pull's own share, G·σ·h, as slip, so a ball that had once slid slid on
        // every tick after and the rolling drag never acted (a stunned ball on a slope of 0.002, which the drag holds, ran 405
        // downhill and 267 up). Read after, the slip is gone in the tick it can be and the ball rolls: 2.43 down, 1.68 up, 1.98
        // level, as MU against 5/7·G·σ gives. With no slope the slip is the one read above, so a level table is as it was.
        if (SLOPE[0] || SLOPE[1]) { [ux, uz] = slipOf(b); us = Math.hypot(ux, uz); }
        if (us <= 3.5 * MU_S * h) {   // the slip is gone within this tick: the impulse −(2/7)·u, exactly
            b.vx -= 2 / 7 * ux; b.vz -= 2 / 7 * uz; b.wx += 5 / 7 * uz / b.r; b.wz -= 5 / 7 * ux / b.r;
        } else {                       // sliding: the cloth pulls against the slip (torque about the centre from the foot)
            const fx = -MU_S * ux / us, fz = -MU_S * uz / us;
            b.vx += fx * h; b.vz += fz * h; b.wx -= 2.5 * fz * h / b.r; b.wz += 2.5 * fx * h / b.r;
        }
    } else {                           // rolling: the drag, and the spin that goes with rolling
        // rolling down a slope σ: (5/7)·G·σ (the centre's pull, two sevenths of it going into the spin), then the drag
        if (SLOPE[0] || SLOPE[1]) { b.vx += 5 / 7 * G * SLOPE[0] * h; b.vz += 5 / 7 * G * SLOPE[1] * h; }
        const sp = Math.hypot(b.vx, b.vz);
        if (sp > 0) { const ns = Math.max(0, sp - MU * h); b.vx *= ns / sp; b.vz *= ns / sp; }
        b.wx = b.vz / b.r; b.wz = -b.vx / b.r;
    }
    if (b.wy) { const d = MU_SP * h / b.r; b.wy = Math.abs(b.wy) <= d ? 0 : b.wy - Math.sign(b.wy) * d; }
}
// held on its rail: only its motion along the rail kept, and it put back on the rail's line (rp: its place across the rail)
function railOn(b) { const t = b.rail, s = b.vx * t[0] + b.vz * t[1], q = b.z * t[0] - b.x * t[1];
    b.vx = s * t[0]; b.vz = s * t[1]; b.x -= (b.rp - q) * t[1]; b.z += (b.rp - q) * t[0]; b.y = 0; b.vy = 0; }
function own(B, h, onSink, onRail) {
    for (const b of B) {
        if (b.sunk) continue;
        if (b.y > 0 || b.vy > 0) {   // off the cloth: no grip, only the fall; on landing, a bounce off the slate (or it stays down)
            b.vy -= G * h; b.y += b.vy * h;
            if (b.y <= 0) { b.y = 0; b.vy = -b.vy * E_TABLE > BOUNCE ? -b.vy * E_TABLE : 0; }
        } else cloth(b, h);
        b.x += b.vx * h; b.z += b.vz * h;
        if (TRAP) TRAP(b);
        if (b.rail) railOn(b);
        if (b.y < 0.3 * b.r) for (let k = 0; k < HOLES.length; k++) {
            const p = HOLES[k].c, ex = b.x - p[0], ez = b.z - p[1], rp = HOLES[k].r;
            if (rp * rp > ex * ex + ez * ez) { b.sunk = true; b.vx = b.vz = b.wx = b.wy = b.wz = 0; onSink && onSink(b, HOLES[k].name); break; }   // over the hole: its centre within the hole's radius, squared
        }
        if (b.sunk) continue;
        if (b.y > CUSH_H && CUSHIONS.some(c => c[2](b) < -b.r)) {   // over the cushion's nose and wholly past it: off the table
            b.sunk = true; b.off = true; b.vx = b.vz = b.vy = b.wx = b.wy = b.wz = 0; onSink && onSink(b, -1); continue;
        }
        if (b.y > CUSH_H) continue;                 // its bottom above the cushion's nose: it passes over
        // a ball more than its radius inside the cushions' box can touch none of them: the pieces are not asked (Dec 4: thirty
        // pieces asked of every ball every substep made the jawed table seven times slower than the old four lines; the answer
        // is the same, each skipped piece one that would have found no contact)
        if (Math.abs(b.x) < CUSH_BOX[0] - b.r && Math.abs(b.z) < CUSH_BOX[1] - b.r) continue;
        for (const c of CUSH_ALL) {
            const hit = cushionHit(b, c); if (!hit) continue;
            const n = hit.n, vn = b.vx * n[0] + b.vz * n[1];
            if (!(vn > 0)) {   // touching but not closing (set down too close): out to touching
                b.x -= n[0] * hit.gap; b.z -= n[1] * hit.gap; continue; }
            // in deeper than this tick could take it (gap > vn·h): it did not touch within the tick but was put there, by the pushes
            // between balls (a heap held in a corner by a slope). Out to touching, then Han's impulse. (13 Dec 2026, Tom, of the
            // tilt table: "when I stop tilting the board, and balls are resting in the corner, I still see minor motion": the exact
            // branch stepped such a ball back only v·h, so a slow one stayed in the cushion, deeper each tick as the heap pressed,
            // until it stopped closing and the line above took it out in one tick, up to half a ball, into its neighbour, and the
            // heap burst. The same rule as a pair's: contact within the tick is exact, from before it the old push. No reference
            // shot reaches this line; the scale test stays bit for bit.)
            if (hit.gap > vn * h) { b.x -= n[0] * hit.gap; b.z -= n[1] * hit.gap; han(b, n); if (onRail) onRail(b); continue; }
            // exact contact (POL run 9): it touched gap/vn ago; back to that moment, Han's impulse, on with the new motion
            const tau = hit.gap / vn;
            b.x -= b.vx * tau; b.z -= b.vz * tau;
            han(b, n); if (onRail) onRail(b);
            b.x += b.vx * tau; b.z += b.vz * tau;
        }
    }
}

/* ══ BREAKING AND BLASTING (11 Dec 2026, DEM, plans/dem-plan.md; Tom: "yes, build demolition", for the games page's Demolition).
   Two additions, each read from the pair, with no angle and no trigonometric call, and each a ratio of the top (RATIO), so a
   table scaled by k breaks and blasts the same.
   The split rule: a ball marked `brk` keeps the largest speed change a contact gave it (`jolt`, set in meet). `breakUp(B, rnd)`,
   called between ticks, splits each one jolted past RATIO.breakV·√(GR) into pieces whose volumes add to its own (Σr³ = r³),
   the shares drawn heavy-tailed (u^(1/b), b = 0.53, the belt's exponent, CAS run 1: a few big pieces and many small), a piece
   under RATIO.minFrag·R dust that leaves the table (its share of the mass with it). Each piece leaves along an even direction,
   drawn as a pair (a point of the square inside the unit circle, scaled to length 1: no angle), at RATIO.splitV of the jolt,
   less the mass-weighted mean of those kicks, so the pieces carry the ball's own momentum and no more. A piece is `brk` too if
   it is still larger than two dust grains, so rubble breaks again.
   The blast ring: `charge(x, z, e)` makes a charge of size e (a pure number); `blastStep(B, c, h)` grows its ring by
   Sedov–Taylor, ρ = RATIO.blastA·R·e^(1/5)·(t/√(R/G))^(2/5) (TAY run 1: R ∝ t^(2/5) found in Taylor's own frames to −4.75%
   in the constant), and a ball the ring reaches for the first time is pushed out along its pair from the charge at the gas's
   speed behind the front, RATIO.blastFlow·dρ/dt (dρ/dt = (2/5)·ρ/t), times R/r (a push on its face, its mass as r³), capped at
   RATIO.blastMax·√(GR), and jolted by it. The ring ends past RATIO.blastEnd·R. ══ */
const DUST_B = 0.53;
function evenPair(rnd) { for (;;) { const x = 2 * rnd() - 1, z = 2 * rnd() - 1, q = x * x + z * z; if (q > 1e-6 && q <= 1) { const l = Math.sqrt(q); return [x / l, z / l]; } } }
function breakUp(B, rnd, onBreak) {
    const lim = RATIO.breakV * Math.sqrt(G * R), dust = RATIO.minFrag * R, made = [];
    for (const b of B) {
        if (!b.brk || b.sunk || !(b.jolt > lim)) { b.jolt = 0; continue; }
        const k = 2 + Math.floor(rnd() * 4), w = []; let sw = 0;
        for (let i = 0; i < k; i++) { const x = Math.pow(1 - rnd(), 1 / DUST_B) + 1e-3; w.push(x); sw += x; }
        const P = [];
        for (let i = 0; i < k; i++) { const r = b.r * Math.cbrt(w[i] / sw); if (r >= dust) P.push({ r, m: b.m * (r / b.r) ** 3, u: evenPair(rnd) }); }
        const vx0 = b.vx, vz0 = b.vz; b.sunk = true; b.broke = true; b.vx = b.vz = b.vy = b.wx = b.wy = b.wz = 0;
        if (!P.length) { onBreak && onBreak(b, []); continue; }
        const kick = RATIO.splitV * b.jolt; let M = 0, mx = 0, mz = 0;
        for (const p of P) { M += p.m; mx += p.m * p.u[0] * kick; mz += p.m * p.u[1] * kick; }
        mx /= M; mz /= M;
        const pieces = P.map(p => {
            const q = { ...ballOf(b.n, b.x + p.u[0] * (b.r - p.r), b.z + p.u[1] * (b.r - p.r)), r: p.r, m: p.m, col: b.col, brk: p.r >= 2 * dust, jolt: 0, piece: true, from: b.from || b };
            q.vx = vx0 + p.u[0] * kick - mx; q.vz = vz0 + p.u[1] * kick - mz; return q;
        });
        made.push(...pieces); onBreak && onBreak(b, pieces);
    }
    for (const q of made) B.push(q);
    return made;
}
const charge = (x, z, e = 1) => ({ x, z, e, t: 0, rho: 0, done: false, hit: new Set() });
function blastStep(B, c, h) {
    if (c.done) return c;
    const T = Math.sqrt(R / G); c.t += h;
    c.rho = RATIO.blastA * R * Math.pow(c.e, 0.2) * Math.pow(c.t / T, 0.4);
    const front = 0.4 * c.rho / c.t, cap = RATIO.blastMax * Math.sqrt(G * R);
    for (const b of B) {
        if (b.sunk || b.fixed || c.hit.has(b) || (b.from && c.hit.has(b.from))) continue;   // a piece of a ball the ring has passed is behind it
        const dx = b.x - c.x, dz = b.z - c.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d > c.rho + b.r) continue;
        c.hit.add(b);
        const v = Math.min(cap, RATIO.blastFlow * front * R / b.r), u = d > 0 ? [dx / d, dz / d] : [1, 0];
        b.vx += v * u[0]; b.vz += v * u[1];
        if (b.brk) b.jolt = Math.max(b.jolt || 0, v);
    }
    if (c.rho > RATIO.blastEnd * R) c.done = true;
    return c;
}

/* ══ EVENTS: the same physics placed at its moments (4 Dec 2026, EVT, plans/evt-plan.md; Tom: "proceed", after PEB found the
   fixed tick hiding events, a slip ending within a tick, the cloth's pull between a contact and the tick's end). An option:
   `useEvents(true)` hands `simulate` to `simulateEvents`, which returns the same record; on by default since 5 Dec 2026 (Tom:
   "Flip it", after every challenge's reference shot was found again on both integrators); `useEvents(false)` for the tick.
   Between events every ball on the cloth moves in closed form (sliding, its slip shrinks at 3.5·MU_S along one direction,
   the 2/7 and 5/7 shares as the tick's; rolling, its speed falls at MU; at rest), and
   the next event is the least root ahead of: a slip ending, a ball stopping, two balls touching (h + v = 1, multiplied out, a
   quartic in t), a ball touching a rail or a facing (its centre's reach to the line, a quadratic, or to an end, a quartic), a
   jaw's nose and a pocket's hole (quartics). At an event the engine's own responses act (meet, han, the hole). A ball off the
   cloth is stepped by the tick until all are back on it; a slope, a ball on a rail, a fixed ball, a TRAP or a crowd plays by the
   tick whole (eventsFit). Every tolerance is of the top (lengths in R, times in √(R/G)), so the scale test still holds. No
   trigonometry but the first contact's recorded cut, as in simulate. ══ */
let EVENTS = true;   // on by default since 5 Dec 2026 (Tom: "Flip it"); useEvents(false) for the fixed tick
function useEvents(on) { EVENTS = !!on; }
const eventsFit = B0 => !TRAP && !SLOPE[0] && !SLOPE[1] && B0.length <= CROWD_N && B0.every(b => !b.rail && !b.fixed);
const pev = (c, x) => { let s = 0; for (let i = c.length - 1; i >= 0; i--) s = s * x + c[i]; return s; };
const pder = c => c.slice(1).map((v, i) => v * (i + 1));
function rootsIn(c, a, b, tu) {   // the real roots of the polynomial c (lowest power first) in [a, b], by its turning points and halving
    c = c.slice(); while (c.length > 1 && c[c.length - 1] === 0) c.pop();
    if (c.length <= 1) return [];
    if (c.length === 2) { const r = -c[0] / c[1]; return r >= a && r <= b ? [r] : []; }
    const pts = [a, ...rootsIn(pder(c), a, b, tu), b], out = [];
    for (let i = 0; i < pts.length - 1; i++) {
        let lo = pts[i], hi = pts[i + 1], flo = pev(c, lo); const fhi = pev(c, hi);
        if (flo === 0) { out.push(lo); continue; }
        if (flo * fhi > 0) continue;
        for (let k = 0; k < 200 && hi - lo > 1e-15 * Math.max(tu, Math.abs(hi)); k++) { const m = (lo + hi) / 2, fm = pev(c, m); if ((fm < 0) === (flo < 0)) { lo = m; flo = fm; } else hi = m; }
        out.push(hi);
    }
    return out;
}
function motionOf(b) {   // x(t) = x + vx·t + ½·ax·t², valid for t ≤ T
    if (b.sunk) return { ph: 'none', ax: 0, az: 0, T: Infinity };
    if (b.y > 0 || b.vy > 0) return { ph: 'air', ax: 0, az: 0, T: 0 };
    const u = slipOf(b), us = Math.hypot(u[0], u[1]);
    if (us > EPS) return { ph: 'slide', ax: -MU_S * u[0] / us, az: -MU_S * u[1] / us, T: us / (3.5 * MU_S) };
    const s = Math.hypot(b.vx, b.vz);
    if (s > 0) return { ph: 'roll', ax: -MU * b.vx / s, az: -MU * b.vz / s, T: s / MU };
    return { ph: 'still', ax: 0, az: 0, T: Infinity };
}
function advanceBall(b, m, dt, end) {
    if (b.wy && dt > 0 && m.ph !== 'none') { const d = MU_SP * dt / b.r; b.wy = Math.abs(b.wy) <= d ? 0 : b.wy - Math.sign(b.wy) * d; }
    if (!(m.ph === 'slide' || m.ph === 'roll') || dt === 0) return;
    b.x += b.vx * dt + 0.5 * m.ax * dt * dt; b.z += b.vz * dt + 0.5 * m.az * dt * dt;
    b.vx += m.ax * dt; b.vz += m.az * dt;
    if (m.ph === 'slide') { b.wx -= 2.5 * m.az * dt / b.r; b.wz += 2.5 * m.ax * dt / b.r; }
    if (end && m.ph === 'roll') { b.vx = 0; b.vz = 0; }
    if (m.ph === 'roll' || end) { b.wx = b.vz / b.r; b.wz = -b.vx / b.r; }
}
// ══ a direction, held (PSV, 9 Dec 2026; Tom: "Ok, let's move back to the pool engine.  That is shv in code."): a shot's aim
//    may be given as a pair [x, z] of any length, the direction held as two numbers and divided once, with no angle and no
//    trigonometric function, or as an angle (the writer's, as before), turned to a pair here by one cosine and one sine.
//    A pair given is divided by its length with a square root, which IEEE 754 rounds correctly in every engine. ══
const dirOf = a => { if (Array.isArray(a)) { const l = Math.sqrt(a[0] * a[0] + a[1] * a[1]); return l === 1 ? a : [a[0] / l, a[1] / l]; }
    return [Math.cos(a), Math.sin(a)]; };
// the quartic |P + Q·t + A·t²|² − ρ², lowest power first
const quart = (P, Q, A, rho) => [P[0] * P[0] + P[1] * P[1] - rho * rho, 2 * (P[0] * Q[0] + P[1] * Q[1]), Q[0] * Q[0] + Q[1] * Q[1] + 2 * (P[0] * A[0] + P[1] * A[1]),
    2 * (Q[0] * A[0] + Q[1] * A[1]), A[0] * A[0] + A[1] * A[1]];
function simulateEvents(B0, ang, power, w, vy) {
    const B = B0.map(b => ({ y: 0, vy: 0, wx: 0, wy: 0, wz: 0, ...b })), n = B.length, cue = B.find(b => b.cue && !b.sunk);
    if (!cue) return null;
    { const u = dirOf(ang); cue.vx = power * u[0]; cue.vz = power * u[1]; }
    [cue.wx, cue.wy, cue.wz] = w || [0, 0, 0]; cue.vy = vy || 0;
    const TU = Math.sqrt(R / G), TOL = 1e-12 * TU, h = FRAME / SUB, tEnd = 60 * 45 * FRAME;
    const frames = [], heights = [], contacts = [], sunk = [], cushions = []; let first = null, rails = 0, t = 0, nextF = 0, events = 0, airTicks = 0;
    const snapAt = (M, tau) => { const f = new Float32Array(2 * n), y = new Float32Array(n);
        B.forEach((b, k) => { const m = M[k], mv = m.ph === 'slide' || m.ph === 'roll';
            f[2 * k] = b.sunk ? NaN : b.x + (mv ? b.vx * tau + 0.5 * m.ax * tau * tau : 0); f[2 * k + 1] = b.sunk ? NaN : b.z + (mv ? b.vz * tau + 0.5 * m.az * tau * tau : 0); y[k] = b.y; });
        frames.push(f); heights.push(y); };
    const log = (A, Bb, ia, ib, ra) => {   // as simulate's
        const ax = A.x - A.vx * ra.tau, az = A.z - A.vz * ra.tau;
        contacts.push({ t: t - ra.tau, x: ax + ra.n[0] * A.r, z: az + ra.n[1] * A.r, hv: ia.v + ib.v, hvC: ra.hvC, a: A.n, b: Bb.n, w: Math.hypot(A.vx - Bb.vx, A.vz - Bb.vz), A, Bb });
        if (!first && (A.cue || Bb.cue)) {
            const c = A.cue ? A : Bb, o = A.cue ? Bb : A, n_ = ra.n, sp = Math.hypot(c.vx, c.vz) || 1;
            const sinPhi = Math.min(1, Math.abs((c.vx * n_[1] - c.vz * n_[0]) / sp));
            first = { n: o.n, rails, overlap: 1 - sinPhi, get cut() { return Math.asin(sinPhi) / D; },   // the cut in degrees, the writer's: read only when asked (PSV)
                      slope: sinPhi / Math.sqrt(1 - sinPhi * sinPhi), ghost: [c.x - c.vx * ra.tau, c.z - c.vz * ra.tau] };   // the cut as a slope, across over along
        }
    };
    const fixLog = c0 => { for (let k = c0; k < contacts.length; k++) { const c = contacts[k]; if (!c.A) continue; c.va = [c.A.vx, c.A.vz]; c.vb = [c.Bb.vx, c.Bb.vz]; delete c.A; delete c.Bb; } };
    const onSink = (b, k) => sunk.push({ n: b.n, pocket: k, t });
    const onRail = b => { cushions.push({ n: b.n, t, w: Math.hypot(b.vx, b.vz) }); if (b.cue && !first) rails++; };
    while (t < tEnd && events < 200000) {
        const M = B.map(motionOf);
        if (M.some(m => m.ph === 'air')) {   // a ball off the cloth: the tick, on the frames' grid, until all are back on it
            while (nextF <= t + TOL && frames.length < 2701) { snapAt(B.map(() => ({ ph: 'still' })), 0); nextF += FRAME; }
            t += h; airTicks++; events++; own(B, h, onSink, onRail); const c0 = contacts.length; pairs(B, log); fixLog(c0);
            continue;
        }
        let Tm = Infinity; for (const m of M) if (m.ph === 'slide' || m.ph === 'roll') Tm = Math.min(Tm, m.T);
        if (!isFinite(Tm)) break;
        let tBest = Tm, found = [];
        const consider = (tt, e) => { if (tt < tBest - TOL) { tBest = tt; found = [e]; } else if (tt <= tBest + TOL) found.push(e); };
        for (let i = 0; i < n; i++) {
            const b = B[i], m = M[i]; if (b.sunk) continue;
            const mv = m.ph === 'slide' || m.ph === 'roll', Ab = [m.ax / 2, m.az / 2];
            for (let j = i + 1; j < n; j++) {
                const c = B[j], mc = M[j]; if (c.sunk) continue;
                if (!mv && !(mc.ph === 'slide' || mc.ph === 'roll')) continue;
                const P = [c.x - b.x, c.z - b.z], Q = [c.vx - b.vx, c.vz - b.vz], A2 = [(mc.ax - m.ax) / 2, (mc.az - m.az) / 2], rr = b.r + c.r, tm = Math.min(tBest + TOL, Tm);
                if (Math.hypot(P[0], P[1]) - rr > Math.hypot(Q[0], Q[1]) * tm + Math.hypot(A2[0], A2[1]) * tm * tm + 1e-9 * R) continue;
                const poly = quart(P, Q, A2, rr);
                if (poly[0] <= 1e-12 * rr * rr) { if (poly[1] < 0) consider(0, { k: 'ball', i, j }); continue; }
                for (const r of rootsIn(poly, 0, tm, TU)) if (pev(pder(poly), r) < 0) { consider(r, { k: 'ball', i, j }); break; }
            }
            if (!mv) continue;
            const tm = Math.min(tBest + TOL, Tm), reach = Math.hypot(b.vx, b.vz) * tm + Math.hypot(Ab[0], Ab[1]) * tm * tm;
            const X = [b.x, b.z], V = [b.vx, b.vz];
            if (!(Math.abs(b.x) < CUSH_BOX[0] - b.r - reach && Math.abs(b.z) < CUSH_BOX[1] - b.r - reach)) {
                for (let k = 0; k < RAIL_SEGS.length; k++) {   // a rail or a facing: its line within the segment, then its two ends
                    const sg = RAIL_SEGS[k], o = sg.o, dx = sg.q[0] - sg.p[0], dz = sg.q[1] - sg.p[1], L2 = dx * dx + dz * dz;
                    const g = [(sg.p[0] - X[0]) * o[0] + (sg.p[1] - X[1]) * o[1] - b.r, -(V[0] * o[0] + V[1] * o[1]), -(Ab[0] * o[0] + Ab[1] * o[1])];
                    const along = tt => { const x = X[0] + V[0] * tt + Ab[0] * tt * tt, z = X[1] + V[1] * tt + Ab[1] * tt * tt; return ((x - sg.p[0]) * dx + (z - sg.p[1]) * dz) / L2; };
                    if (g[0] <= 1e-12 * R) { if (g[1] < 0 && g[0] > -b.r && (sg.whole || (along(0) >= 0 && along(0) <= 1))) consider(0, { k: 'seg', i, s: k }); }
                    else for (const r of rootsIn(g, 0, tm, TU)) if (pev(pder(g), r) < 0) { const a = along(r); if (sg.whole || (a >= 0 && a <= 1)) consider(r, { k: 'seg', i, s: k }); break; }
                    if (sg.whole) continue;
                    for (const e of [sg.p, sg.q]) {
                        const P = [X[0] - e[0], X[1] - e[1]];
                        if (Math.hypot(P[0], P[1]) - b.r > reach + 1e-9 * R) continue;
                        const poly = quart(P, V, Ab, b.r);
                        if (poly[0] <= 1e-12 * b.r * b.r) { if (poly[1] < 0) consider(0, { k: 'pt', i, c: e, rr: 0 }); continue; }
                        for (const r of rootsIn(poly, 0, tm, TU)) if (pev(pder(poly), r) < 0) { consider(r, { k: 'pt', i, c: e, rr: 0 }); break; }
                    }
                }
                for (const ns of NOSES) {
                    const P = [X[0] - ns.c[0], X[1] - ns.c[1]], rho = b.r + ns.r;
                    if (Math.hypot(P[0], P[1]) - rho > reach + 1e-9 * R) continue;
                    const poly = quart(P, V, Ab, rho);
                    if (poly[0] <= 1e-12 * rho * rho) { if (poly[1] < 0) consider(0, { k: 'pt', i, c: ns.c, rr: ns.r }); continue; }
                    for (const r of rootsIn(poly, 0, tm, TU)) if (pev(pder(poly), r) < 0) { consider(r, { k: 'pt', i, c: ns.c, rr: ns.r }); break; }
                }
            }
            // the holes are asked of every moving ball, not only those near the cushions' box (Dec 5, LCK run 4: the corner
            // holes reach into the box, 0.10 of a hole's radius for a full ball and 0.47 for a half-size one, so a ball inside
            // the box could cross a hole's edge unasked; the tick asks the holes before its box test and never had the gap).
            // Each hole costs one distance against the reach, the quartic only for a hole within it.
            for (let k = 0; k < HOLES.length; k++) {
                const hl = HOLES[k], P = [X[0] - hl.c[0], X[1] - hl.c[1]];
                if (Math.hypot(P[0], P[1]) - hl.r > reach + 1e-9 * R) continue;
                const poly = quart(P, V, Ab, hl.r);
                if (poly[0] < 0) { consider(0, { k: 'hole', i, h: k }); continue; }
                for (const r of rootsIn(poly, 0, tm, TU)) if (pev(pder(poly), r) < 0) { consider(r, { k: 'hole', i, h: k }); break; }
            }
        }
        const dt = Math.min(tBest, tEnd - t);
        while (nextF <= t + dt && frames.length < 2701) { snapAt(M, nextF - t); nextF += FRAME; }
        B.forEach((b, i) => advanceBall(b, M[i], dt, (M[i].ph === 'slide' || M[i].ph === 'roll') && Math.abs(M[i].T - dt) <= TOL));
        t += dt; events++;
        if (!found.length) continue;   // a slip ended or a ball stopped
        for (const e of found) if (e.k === 'hole') { const b = B[e.i]; if (b.sunk) continue; b.sunk = true; b.vx = b.vz = b.wx = b.wy = b.wz = 0; onSink(b, HOLES[e.h].name); }
        const c0 = contacts.length;
        for (const e of found) if (e.k === 'ball') meet(B[e.i], B[e.j], log, true);
        fixLog(c0);
        for (const e of found) {
            if (e.k !== 'seg' && e.k !== 'pt') continue;
            const b = B[e.i]; if (b.sunk) continue;
            let nn;
            if (e.k === 'seg') nn = RAIL_SEGS[e.s].o; else { const ex = e.c[0] - b.x, ez = e.c[1] - b.z, d = Math.hypot(ex, ez); nn = [ex / d, ez / d]; }
            if (!(b.vx * nn[0] + b.vz * nn[1] > 0)) continue;
            han(b, nn); onRail(b);
        }
    }
    const Mf = B.map(motionOf);
    while (frames.length < 2 || (nextF <= t + TOL && frames.length < 2701)) { snapAt(Mf.map(() => ({ ph: 'still' })), 0); nextF += FRAME; }
    return { frames, heights, contacts, sunk, cushions, first, final: B, events, airTicks };
}
/* ══ A CROWD ON EVENTS (12 Dec 2026, FLY; Tom: "let's continue to improve the shv game engine", after EVD put EOS's dense fluid on
   exact events with a scheduler of the run's own). `simulateEvents` holds at most CROWD_N balls and asks every pair at every event,
   and it ends when nothing is slowing (no cloth: a gas), so a crowd on a frictionless table was the tick's alone, its contacts found
   late. `flyEvents(B, tEnd, opts)` plays such a crowd at its moments. With the cloth taking no part (MU, MU_S, MU_SP zero, no slope)
   every ball flies straight between events, so each next event is a root of a quadratic (two balls' h + v = 1; a centre reaching a
   rail) or of a line (a cell's edge). Each ball keeps its own time and a count of its events; a heap holds the predictions, each
   with the counts it was made at, and one whose counts have moved is passed over; the table is cut into cells at least the widest
   pair across, so a ball asks only its own cell and the eight round it. At a contact the engine's own meet(A, B, log, true), at a
   rail its own han(b, n): the contact law (restitution, the balls' grip, spin passed on) and Han's cushion are the shots'. On a
   table with no pockets (setTable({ pockets: 'none' })), its four whole rails; no ball in the air, on a rail or fixed; sunk balls
   left out. No trigonometry and no tolerance: the times are the roots. opts: `log` (meet's, the time added last), `wall(b, axis, t)`
   after a rail (axis 0 the x rails, 1 the z rails), `from`, `every` and `sample(t, at)` (at(i) ball i's place at t, [x, z]), called
   before any event past t; `cap`, the heap's first room. Returns { t, events, contacts }. Checked against EVD's own scheduler,
   bit for bit (runs/fly/check.mjs). ══ */
class EventHeap {   // (time, kind: 0 a pair, 1 a rail, 2 a cell's edge; i; j the partner, the axis or the edge; the counts when made)
    constructor(cap) { this.n = 0; this.make(cap); }
    make(cap) { const o = this.n ? this : null; this.cap = cap;
        const t = new Float64Array(cap), k = new Int8Array(cap), i = new Int32Array(cap), j = new Int32Array(cap), ci = new Int32Array(cap), cj = new Int32Array(cap);
        if (o) { t.set(o.t.subarray(0, o.n)); k.set(o.k.subarray(0, o.n)); i.set(o.i.subarray(0, o.n)); j.set(o.j.subarray(0, o.n)); ci.set(o.ci.subarray(0, o.n)); cj.set(o.cj.subarray(0, o.n)); }
        Object.assign(this, { t, k, i, j, ci, cj }); }
    sw(a, b) { for (const A of [this.t, this.k, this.i, this.j, this.ci, this.cj]) { const x = A[a]; A[a] = A[b]; A[b] = x; } }
    up(p) { while (p > 0) { const q = (p - 1) >> 1; if (this.t[q] <= this.t[p]) break; this.sw(p, q); p = q; } }
    down(p) { for (;;) { const l = 2 * p + 1, r = l + 1; let m = p; if (l < this.n && this.t[l] < this.t[m]) m = l; if (r < this.n && this.t[r] < this.t[m]) m = r; if (m === p) return; this.sw(p, m); p = m; } }
    push(t, k, i, j, ci, cj) { const p = this.n++; this.t[p] = t; this.k[p] = k; this.i[p] = i; this.j[p] = j; this.ci[p] = ci; this.cj[p] = cj; this.up(p); }
    pop() { const e = [this.t[0], this.k[0], this.i[0], this.j[0], this.ci[0], this.cj[0]]; this.n--; if (this.n > 0) { this.sw(0, this.n); this.down(0); } return e; }
    keep(valid) { let w = 0; for (let r = 0; r < this.n; r++) if (valid(this.k[r], this.i[r], this.j[r], this.ci[r], this.cj[r])) { for (const A of [this.t, this.k, this.i, this.j, this.ci, this.cj]) A[w] = A[r]; w++; }
        this.n = w; for (let p = (w >> 1) - 1; p >= 0; p--) this.down(p);
        if (this.n > this.cap / 2) this.make(2 * this.cap); }   // still half full of live predictions: more room
}
function flyEvents(B, tEnd, opts = {}) {
    if (MU || MU_S || MU_SP || SLOPE[0] || SLOPE[1] || TRAP || HOLES.length || !RAIL_SEGS.every(s => s.whole)) throw new Error('flyEvents: a table with no cloth, no slope and no pockets');
    if (B.some(b => !b.sunk && (b.y > 0 || b.vy || b.rail || b.fixed))) throw new Error('flyEvents: every ball on the table, none in the air, on a rail or fixed');
    const N = B.length, X0 = CUSH_BOX[0], Z0 = CUSH_BOX[1];
    let rmin = Infinity, rmax = 0; for (const b of B) if (!b.sunk) { rmin = Math.min(rmin, b.r); rmax = Math.max(rmax, b.r); }
    const roomX = 2 * X0 - 2 * rmin, roomZ = 2 * Z0 - 2 * rmin, wide = 2 * rmax, WX = roomX / 2, WZ = roomZ / 2;
    const KX = Math.max(1, Math.floor(roomX / wide)), KZ = Math.max(1, Math.floor(roomZ / wide)), csx = roomX / KX, csz = roomZ / KZ;
    const tb = new Float64Array(N), cnt = new Int32Array(N), cx = new Int32Array(N), cz = new Int32Array(N);
    const wx = B.map(b => (2 * X0 - 2 * b.r) / 2), wz = B.map(b => (2 * Z0 - 2 * b.r) / 2);   // where each centre meets a rail
    const cells = Array.from({ length: KX * KZ }, () => new Set());
    const cellX = x => Math.min(KX - 1, Math.max(0, Math.floor((x + WX) / csx))), cellZ = z => Math.min(KZ - 1, Math.max(0, Math.floor((z + WZ) / csz)));
    B.forEach((b, i) => { if (b.sunk) return; cx[i] = cellX(b.x); cz[i] = cellZ(b.z); cells[cx[i] * KZ + cz[i]].add(i); });
    const heap = new EventHeap(opts.cap || Math.max(4096, 256 * N));
    const to = (i, t) => { const b = B[i], d = t - tb[i]; if (d) { b.x += b.vx * d; b.z += b.vz * d; } tb[i] = t; };
    let now = 0, events = 0, contacts = 0;
    const predict = i => {
        const b = B[i], d = now - tb[i], x = b.x + b.vx * d, z = b.z + b.vz * d;
        for (let gx = cx[i] - 1; gx <= cx[i] + 1; gx++) for (let gz = cz[i] - 1; gz <= cz[i] + 1; gz++) {
            if (gx < 0 || gz < 0 || gx >= KX || gz >= KZ) continue;
            for (const j of cells[gx * KZ + gz]) { if (j === i) continue;
                const c = B[j], e = now - tb[j], rx = c.x + c.vx * e - x, rz = c.z + c.vz * e - z, ux = c.vx - b.vx, uz = c.vz - b.vz;
                const bb = rx * ux + rz * uz; if (bb >= 0) continue;   // drawing apart
                const sig = b.r + c.r, uu = ux * ux + uz * uz, d2 = rx * rx + rz * rz - sig * sig, disc = bb * bb - uu * d2; if (disc < 0) continue;
                const dt = d2 <= 0 ? 0 : Math.max(0, (-bb - Math.sqrt(disc)) / uu); heap.push(now + dt, 0, i, j, cnt[i], cnt[j]); } }
        let tw = Infinity, ax = -1;
        if (b.vx > 0) { const q = (wx[i] - x) / b.vx; if (q < tw) { tw = q; ax = 0; } } else if (b.vx < 0) { const q = (-wx[i] - x) / b.vx; if (q < tw) { tw = q; ax = 0; } }
        if (b.vz > 0) { const q = (wz[i] - z) / b.vz; if (q < tw) { tw = q; ax = 1; } } else if (b.vz < 0) { const q = (-wz[i] - z) / b.vz; if (q < tw) { tw = q; ax = 1; } }
        if (ax >= 0) heap.push(now + Math.max(0, tw), 1, i, ax, cnt[i], 0);
        let tc = Infinity, code = -1;   // the next cell: the nearer of its crossings ahead (axis·2 + direction)
        if (b.vx > 0 && cx[i] < KX - 1) { const q = (-WX + (cx[i] + 1) * csx - x) / b.vx; if (q < tc) { tc = q; code = 1; } }
        if (b.vx < 0 && cx[i] > 0) { const q = (-WX + cx[i] * csx - x) / b.vx; if (q < tc) { tc = q; code = 0; } }
        if (b.vz > 0 && cz[i] < KZ - 1) { const q = (-WZ + (cz[i] + 1) * csz - z) / b.vz; if (q < tc) { tc = q; code = 3; } }
        if (b.vz < 0 && cz[i] > 0) { const q = (-WZ + cz[i] * csz - z) / b.vz; if (q < tc) { tc = q; code = 2; } }
        if (code >= 0) heap.push(now + Math.max(0, tc), 2, i, code, cnt[i], 0);
    };
    for (let i = 0; i < N; i++) if (!B[i].sunk) predict(i);
    const at = i => { const b = B[i], d = ts - tb[i]; return [b.x + b.vx * d, b.z + b.vz * d]; };
    const valid = (k, i, j, ci, cj) => cnt[i] === ci && (k !== 0 || cnt[j] === cj);
    const log = opts.log ? (A, Bb, ia, ib, ra) => { contacts++; opts.log(A, Bb, ia, ib, ra, now); } : () => { contacts++; };
    let ts = opts.from || 0;
    while (heap.n) {
        if (heap.n > heap.cap - 64) heap.keep(valid);
        const [t, k, i, j, ci, cj] = heap.pop();
        if (opts.sample) while (ts <= t && ts < tEnd) { opts.sample(ts, at); ts += opts.every; }
        if (t >= tEnd) break;
        if (!valid(k, i, j, ci, cj)) continue;
        now = t; events++;
        if (k === 0) { to(i, t); to(j, t); meet(B[i], B[j], log, true); cnt[i]++; cnt[j]++; predict(i); predict(j); }
        else if (k === 1) { to(i, t); const b = B[i]; han(b, j === 0 ? [Math.sign(b.vx), 0] : [0, Math.sign(b.vz)]); if (opts.wall) opts.wall(b, j, t); cnt[i]++; predict(i); }
        else { cells[cx[i] * KZ + cz[i]].delete(i); if (j === 0) cx[i]--; else if (j === 1) cx[i]++; else if (j === 2) cz[i]--; else cz[i]++;
               cells[cx[i] * KZ + cz[i]].add(i); cnt[i]++; predict(i); }
    }
    if (opts.sample) while (ts < tEnd) { opts.sample(ts, at); ts += opts.every; }
    for (let q = 0; q < N; q++) if (!B[q].sunk) to(q, tEnd);
    return { t: tEnd, events, contacts };
}
// ══ the aim alone: how far the white goes straight before it meets a ball (h + v = 1, the ghost ball) or a cushion ══
function firstStop(balls, c, a) {   // (the balls passed in: games keeps a table a board)
    const u = dirOf(a); let t = Infinity, ball = null;
    for (const b of balls) {
        if (b === c || b.sunk) continue;
        const wx = b.x - c.x, wz = b.z - c.z, along = wx * u[0] + wz * u[1], perp2 = wx * wx + wz * wz - along * along, rr = c.r + b.r;
        if (along > 0 && perp2 < rr * rr) { const tt = along - Math.sqrt(rr * rr - perp2); if (tt < t) { t = Math.max(0, tt); ball = b; } }
    }
    for (const [k, lim] of [[0, LX / 2 - c.r], [1, LZ / 2 - c.r]]) if (u[k]) { const tt = ((u[k] > 0 ? lim : -lim) - (k ? c.z : c.x)) / u[k]; if (tt >= 0 && tt < t) { t = tt; ball = null; } }
    return { t, ball };
}

// ══ the whole shot, ahead of time: every frame, every contact, every pot, to rest ══
function simulate(B0, ang, power, w, vy) {   // w: the white's spin from the strike (none: pushed without spin); vy: its leap
    if (EVENTS && eventsFit(B0)) return simulateEvents(B0, ang, power, w, vy);
    const B = B0.map(b => ({ y: 0, vy: 0, wx: 0, wy: 0, wz: 0, ...b })), n = B.length, cue = B.find(b => b.cue && !b.sunk);
    if (!cue) return null;
    { const u = dirOf(ang); cue.vx = power * u[0]; cue.vz = power * u[1]; }
    [cue.wx, cue.wy, cue.wz] = w || [0, 0, 0]; cue.vy = vy || 0;
    const snap = () => { const f = new Float32Array(2 * n); B.forEach((b, k) => { f[2 * k] = b.sunk ? NaN : b.x; f[2 * k + 1] = b.sunk ? NaN : b.z; }); return f; };
    const snapY = () => { const f = new Float32Array(n); B.forEach((b, k) => { f[k] = b.y; }); return f; };
    const frames = [snap()], heights = [snapY()], contacts = [], sunk = []; let first = null, rails = 0, t = 0;
    const log = (A, Bb, ia, ib, ra) => {   // ra: A's response, with the line of centres (n) at the exact contact, τ before now
        const ax = A.x - A.vx * ra.tau, az = A.z - A.vz * ra.tau;
        contacts.push({ t: t - ra.tau, x: ax + ra.n[0] * A.r, z: az + ra.n[1] * A.r, hv: ia.v + ib.v, hvC: ra.hvC, a: A.n, b: Bb.n, w: Math.hypot(A.vx - Bb.vx, A.vz - Bb.vz), A, Bb });
        if (!first && (A.cue || Bb.cue)) {   // the first ball the cue ball meets, read from the cue ball
            const c = A.cue ? A : Bb, o = A.cue ? Bb : A, n_ = ra.n, sp = Math.hypot(c.vx, c.vz) || 1;
            const sinPhi = Math.min(1, Math.abs((c.vx * n_[1] - c.vz * n_[0]) / sp));
            first = { n: o.n, rails, overlap: 1 - sinPhi, get cut() { return Math.asin(sinPhi) / D; },   // the cut in degrees, the writer's: read only when asked (PSV)
                      slope: sinPhi / Math.sqrt(1 - sinPhi * sinPhi), ghost: [c.x - c.vx * ra.tau, c.z - c.vz * ra.tau] };   // the cut as a slope, across over along
        }
    };
    const onSink = (b, k) => sunk.push({ n: b.n, pocket: k, t }), cushions = [];
    const onRail = b => { cushions.push({ n: b.n, t, w: Math.hypot(b.vx, b.vz) }); if (b.cue && !first) rails++; };   // w: how hard, for the sound
    const moving = () => B.some(b => { if (b.sunk) return false; if (b.vx !== 0 || b.vz !== 0 || b.y > 0 || b.vy !== 0) return true; const u = slipOf(b); return Math.abs(u[0]) + Math.abs(u[1]) > EPS || pulled(b); });
    for (let f = 0; f < 60 * 45 && moving(); f++) {
        for (let s = 0; s < SUB; s++) {
            t += FRAME / SUB; own(B, FRAME / SUB, onSink, onRail); const c0 = contacts.length; pairs(B, log);
            for (let k = c0; k < contacts.length; k++) { const c = contacts[k];   // each ball's motion just after the contact (POL run 8)
                c.va = [c.A.vx, c.A.vz]; c.vb = [c.Bb.vx, c.Bb.vz]; delete c.A; delete c.Bb; }
        }
        frames.push(snap()); heights.push(snapY());
    }
    return { frames, heights, contacts, sunk, cushions, first, final: B };
}

// ══ how far ahead a player sees (POL runs 8–9): each contact costs about as many levels of aim as the run before it
//    spanned, so on an open table a 0.1° aim error passes half a pocket by the third contact. A ball's motion is in
//    sight while it is at most `k` contacts from the cue: each contact puts both balls one deeper than the deeper of
//    the two. Returns, per ball, the time its motion passes out of sight (Infinity if never).
//    With k = 0 only the white is in sight, up to the first ball it meets: the ghost ball, what a player at a real table sees.
function sightOf(s, k) {
    const depth = { 0: 0 }, cut = {};
    for (const c of s.contacts) {
        const nd = Math.max(depth[c.a] ?? 0, depth[c.b] ?? 0) + 1;
        for (const x of [c.a, c.b]) { depth[x] = nd; if (nd > k && cut[x] == null) cut[x] = c.t; }
    }
    return { cut: n => cut[n] ?? Infinity, inSight: c => Math.max(depth[c.a] ?? 0, depth[c.b] ?? 0) <= k };
}

// ══ layouts ══
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const free = (B, x, z, skip) => B.every(b => b === skip || b.sunk || Math.hypot(b.x - x, b.z - z) >= b.r + R + 0.01)
    && Math.abs(x) <= LX / 2 - R && Math.abs(z) <= LZ / 2 - R && HOLES.every(p => Math.hypot(p.c[0] - x, p.c[1] - z) > p.r + R * 0.2);
const LAYOUTS = {
    rack() {   // the white on the head spot, fifteen in five rows
        const B = [ballOf(0, ...HEAD)], order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15], sp = 2 * R + 0.02; let k = 0;
        for (let row = 0; row < 5; row++) for (let j = 0; j <= row; j++) B.push(ballOf(order[k++], LX / 4 + row * sp * 0.866, (j - row / 2) * sp));
        return { B, ang: 0, power: 14 };
    },
    scatter(seed = 7) {
        const rnd = rng(seed), B = [ballOf(0, ...HEAD)];
        for (let n = 1; n <= 15; n++) for (let tries = 0; tries < 500; tries++) {
            const x = -LX / 2 + 1 + rnd() * (LX - 2), z = -LZ / 2 + 1 + rnd() * (LZ - 2);
            if (free(B, x, z)) { B.push(ballOf(n, x, z)); break; }
        }
        return { B, ang: 0, power: 10 };
    },
    line() {   // four in a row pointing at the corner pocket, straight in from the white; a few others about
        const u = [LX / 2, LZ / 2], l = Math.hypot(...u), nn = [u[0] / l, u[1] / l], sp = 2 * R + 0.04;
        const B = [ballOf(0, -5, -2.5)];
        for (let k = 0; k < 4; k++) B.push(ballOf(k + 1, k * sp * nn[0], k * sp * nn[1]));
        B.push(ballOf(5, 4, -3), ballOf(6, -2, -3.2), ballOf(8, 6, 1.2), ballOf(9, -6, 3), ballOf(11, 3, 3.6));
        return { B, ang: Math.atan2(2.5, 5), power: 12 };
    },
    jump() {   // the 2 by the corner pocket, the 1 straight in the way: raise the cue and jump it
        const T = [6, 2.6], P = [LX / 2, LZ / 2], l = Math.hypot(P[0] - T[0], P[1] - T[1]), nn = [(P[0] - T[0]) / l, (P[1] - T[1]) / l];
        const Gh = [T[0] - 2 * R * nn[0], T[1] - 2 * R * nn[1]], W = [-5, -2], a = Math.atan2(Gh[1] - W[1], Gh[0] - W[0]);
        const B = [ballOf(0, ...W), ballOf(1, W[0] + 3.2 * Math.cos(a), W[1] + 3.2 * Math.sin(a)), ballOf(2, ...T), ballOf(9, -2, 3.5), ballOf(5, 3, -3)];
        return { B, ang: a, power: 60, elev: 50 };
    },
    masse() {   // the 1 between the white and the 2: raise the cue high, strike to one side, and curve round it
        const B = [ballOf(0, -6, 0), ballOf(1, -2.5, 0), ballOf(2, 3, 1.5), ballOf(8, 6, -3)];
        return { B, ang: -0.18, power: 22, elev: 72, tip: { x: 0.35, y: 0 } };
    },
};

// ══ challenges (11 Oct, Tom: "yes", to a challenges mode): a puzzle each, needing one mechanic. Each fixes how far ahead
//    the preview sees, the situated horizon as the difficulty: the first are played in sight, the later past it, where
//    the preview stops at the contacts you could follow and the rest must be judged. A try is a shot; a missed try puts
//    the balls back where they were (the cue as you left it). Par is the tries a player reading the table should need,
//    set from how wide each one's window of aim is (the reference shot `sol`, found on this engine, and the aim around it
//    that also solves it). The balls cannot be moved, and the white must stay on the table unless a challenge says. ══
const potOf = (s, n) => s.sunk.find(p => p.n === n && p.pocket >= 0);
const whiteOut = s => { const p = s.sunk.find(p => p.n === 0); return p ? (p.pocket < 0 ? 'the white left the table' : 'the white went in') : null; };
const met = (s, a, b) => s.contacts.filter(c => (c.a === a && c.b === b) || (c.a === b && c.b === a));
const touched = (s, n) => s.contacts.some(c => c.a === n || c.b === n);
const restOf = (s, n) => s.final.find(b => b.n === n);
// a straight or cut shot set up: the object ball at T, its pocket P; the white L back from the ghost ball, coming in
// `cut` degrees off the pocket's line (signed: positive turns the white's line clockwise on the landscape table)
function cutSetup(T, P, cut, L) {
    const l = Math.hypot(P[0] - T[0], P[1] - T[1]), nn = [(P[0] - T[0]) / l, (P[1] - T[1]) / l];
    const Gh = [T[0] - 2 * R * nn[0], T[1] - 2 * R * nn[1]], c = Math.cos(cut * D), s = Math.sin(cut * D), u = [nn[0] * c - nn[1] * s, nn[0] * s + nn[1] * c];
    return { W: [Gh[0] - L * u[0], Gh[1] - L * u[1]], T, Gh, nn };
}
const HALF = cutSetup([5, -2.5], [LX / 2, -LZ / 2], -30, 7), THIN = cutSetup([6.6, 4.1], [LX / 2, LZ / 2], 55, 5);
const STUN = cutSetup([5, 2.2], [LX / 2, LZ / 2], 0, 5), DRAW = cutSetup([4, -2.4], [LX / 2, -LZ / 2], 0, 3), FOLLOW = cutSetup([-3.5, 1.2], [0, LZ / 2 + 0.2], 0, 4.5);
const along = (S, k) => [S.Gh[0] + k * S.nn[0], S.Gh[1] + k * S.nn[1]];
// the throw (CUE run 2's grip): the 2 five from the corner on its diagonal, the 1 frozen behind it on a line 13° off the
// pocket's (8° until 4 Dec: the jaws' facings, PEX 5, took a 2 that far off in without the grip); the white four back
// from the 1, 35° off that line. Played straight the 2 misses; the grip turns it in, and only a slow meeting grips
// enough (with the grip off the reference shot misses). The reference shot is −60.05° at power 16 since EVT run 3 (4 Dec):
// a window 0.33° wide on both integrators; the old one, −68° at 12, sat on a comb of the tick's rounding at the jaw and
// solved under the tick alone
const THROW = (() => { const P = [LX / 2, -LZ / 2], u = [Math.SQRT1_2, -Math.SQRT1_2], turn = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
    const n = turn(u, 13 * D), T2 = [P[0] - 5 * u[0], P[1] - 5 * u[1]], T1 = [T2[0] - (2 * R + 0.002) * n[0], T2[1] - (2 * R + 0.002) * n[1]], w = turn(n, -35 * D);
    return { W: [T1[0] - 4 * w[0], T1[1] - 4 * w[1]], T1, T2 }; })();
// two rails: the 1 four from the top corner on its diagonal, the white coming in 30° off the pocket's line
const TWO = cutSetup([LX / 2 - 4 * Math.SQRT1_2, LZ / 2 - 4 * Math.SQRT1_2], [LX / 2, LZ / 2], -30, 4);
const railsAfter = s => { const c1 = s.contacts.find(c => c.a === 0 || c.b === 0); return c1 ? s.cushions.filter(c => c.n === 0 && c.t > c1.t).length : 0; };
const potted1 = s => whiteOut(s) || (!potOf(s, 1) && 'the 1 stayed up');
const CHALLENGES = [   // in sight first (the preview shows the whole shot), then past it
    { id: 'half', name: '½-ball', see: 1, par: 1, text: 'pot the 1. The preview follows it: aim until its path meets the pocket (a ½-ball hit, the white covering half the 1, is a 30° cut).',
      B: () => [ballOf(0, ...HALF.W), ballOf(1, ...HALF.T), ballOf(8, -6, 3)], at: 1, power: 12,
      goal: potted1, sol: { a: -56.75, p: 12 } },
    { id: 'bank', name: 'bank', see: 1, par: 2, text: 'bank the 1: it must meet a cushion before it drops.',
      B: () => [ballOf(0, 3, -4.2), ballOf(1, 5, -1.5), ballOf(5, -6, 2.5)], at: 1, power: 12,
      goal: s => { const w = whiteOut(s); if (w) return w; const p = potOf(s, 1); if (!p) return 'the 1 stayed up';
          return s.cushions.some(c => c.n === 1 && c.t < p.t) ? null : 'the 1 went straight in, off no cushion'; }, sol: { a: 54.9, p: 12 } },
    { id: 'kick', name: 'kick', see: 1, par: 2, text: 'the 1 is hidden behind a wall: send the white off a cushion first, and pot the 1.',
      B: () => [ballOf(0, -6, -2.5), ballOf(1, 7.5, -3.6), ballOf(2, 1, -4.1), ballOf(3, 1, -3.15), ballOf(4, 1, -2.2)], at: 1, power: 12, mark: { avoid: [2, 3, 4] },
      goal: s => whiteOut(s) || (!s.first || s.first.n !== 1 ? `the white met the ${s.first ? s.first.n : 'no ball'} first` : !s.first.rails ? 'the white met the 1 before a cushion' : !potOf(s, 1) && 'the 1 stayed up'), sol: { a: 55.8, p: 18 } },
    { id: 'jump', name: 'jump', see: 1, par: 3, text: 'pot the 2 without touching the 1: raise the cue (cue ↑) and jump it.',
      B: () => LAYOUTS.jump().B, at: 2, power: 14, mark: { avoid: [1], target: [2] },
      goal: s => whiteOut(s) || (touched(s, 1) ? 'the 1 was touched' : !potOf(s, 2) && 'the 2 stayed up'), sol: { a: 22.2, p: 60, el: 50 } },
    { id: 'masse', name: 'massé', see: 1, par: 3, text: 'pot the 2 without touching the 1: raise the cue high, strike the white to one side (the round inset), and curve it round.',
      B: () => LAYOUTS.masse().B, at: 2, power: 14, mark: { avoid: [1], target: [2] },
      goal: s => whiteOut(s) || (touched(s, 1) ? 'the 1 was touched' : !potOf(s, 2) && 'the 2 stayed up'), sol: { a: 23.15, p: 28, el: 66, tip: [-0.3, 0] } },
    { id: 'thin', name: 'blind cut', see: 0, par: 3, text: 'pot the 1, a thin cut. You see only the white, to the ghost ball, as at a real table: judge the cut.',
      B: () => [ballOf(0, ...THIN.W), ballOf(1, ...THIN.T)], at: 1, power: 12,
      goal: potted1, sol: { a: 70, p: 16 } },
    { id: 'stun', name: 'stun', see: 0, par: 3, text: 'pot the 1 and stop the white dead in the ring, where it meets the 1 (strike below the middle, with pace).', zone: [...STUN.Gh, 0.6],
      B: () => [ballOf(0, ...STUN.W), ballOf(1, ...STUN.T)], at: 1, power: 12,
      goal: (s, c) => potted1(s) || inZone(s, c.zone), sol: { a: 29.25, p: 20, tip: [0, -0.5] } },
    { id: 'draw', name: 'draw', see: 0, par: 3, text: 'pot the 1 and draw the white back into the ring.', zone: [...along(DRAW, -2.4), 1],
      B: () => [ballOf(0, ...DRAW.W), ballOf(1, ...DRAW.T)], at: 1, power: 12,
      goal: (s, c) => potted1(s) || inZone(s, c.zone), sol: { a: -23.43, p: 23, tip: [0, -0.4] } },
    { id: 'follow', name: 'follow', see: 0, par: 3, text: 'pot the 1 and let the white follow it into the ring (not into the pocket).', zone: [...along(FOLLOW, 2.6), 0.7],
      B: () => [ballOf(0, ...FOLLOW.W), ballOf(1, ...FOLLOW.T)], at: 1, power: 6,
      goal: (s, c) => potted1(s) || inZone(s, c.zone), sol: { a: 49.19, p: 12, tip: [0, 0.2] } },
    { id: 'tworail', name: 'two rails', see: 0, par: 4, text: 'pot the 1 and bring the white off two cushions into the ring. You see the white only as far as the 1: judge its pace.', zone: [6, -3.5, 0.9],
      B: () => [ballOf(0, ...TWO.W), ballOf(1, ...TWO.T)], at: 1, power: 14,
      goal: (s, c) => { const p = potted1(s); if (p) return p; const n = railsAfter(s);
          return n < 2 ? `the white met ${n === 1 ? 'one cushion' : 'no cushion'} after the 1, not two` : inZone(s, c.zone); }, sol: { a: 16.85, p: 36.5 } },
    { id: 'cannon', name: 'cannon', see: 1, par: 3, text: 'a cannon: the white meets the 1, then the 2. The second contact is past what you can see.',
      B: () => [ballOf(0, -6, 1), ballOf(1, 0, -1.5), ballOf(2, 6, 2.8)], at: 1, power: 12, mark: { target: [2] },
      goal: s => { const w = whiteOut(s); if (w) return w; if (!s.first || s.first.n !== 1) return 'the white did not meet the 1 first';
          return met(s, 0, 2).some(c => c.t > met(s, 0, 1)[0].t) ? null : 'the white missed the 2'; }, sol: { a: -19.1, p: 30 } },
    { id: 'combo', name: 'combination', see: 1, par: 3, text: 'pot the 2 off the 1: the white meets the 1, the 1 meets the 2. The 2 is past what you can see.',
      B: () => [ballOf(0, -3, -0.5), ballOf(1, 5.2, 1.9), ballOf(2, 8.2, 3.7), ballOf(6, 6, -3)], at: 1, power: 12, mark: { target: [2] },
      goal: s => whiteOut(s) || (!s.first || s.first.n !== 1 ? 'the white did not meet the 1 first' : !potOf(s, 2) && 'the 2 stayed up'), sol: { a: 14.65, p: 12 } },
    { id: 'throw', name: 'throw', see: 1, par: 3, text: 'the 1 and the 2 are frozen together, and their line misses the corner. Throw the 2 in: the grip between them turns it toward the pocket, more the slower they meet, but it must still get there.',
      B: () => [ballOf(0, ...THROW.W), ballOf(1, ...THROW.T1), ballOf(2, ...THROW.T2)], at: 1, power: 28, mark: { target: [2] },
      goal: s => whiteOut(s) || (!s.first || s.first.n !== 1 ? 'the white did not meet the 1 first' : !potOf(s, 2) && 'the 2 stayed up'), sol: { a: -60.05, p: 16 } },
    { id: 'row', name: 'row of four', see: 3, par: 2, text: 'pot the 4, at the end of the row: four contacts deep, one past what you can see.',
      B: () => LAYOUTS.line().B, at: 1, off: -8, power: 12, mark: { target: [4] },
      goal: s => whiteOut(s) || (!potOf(s, 4) && 'the 4 stayed up'), sol: { a: 24, p: 16 } },
    { id: 'break', name: 'the break', see: 1, par: 4, text: 'break the rack: pot one or more and keep the white on the table. Past the first contact you are on your own.',
      B: () => LAYOUTS.rack().B, at: null, power: 14,
      goal: s => whiteOut(s) || (!s.sunk.some(p => p.n !== 0 && p.pocket >= 0) && 'none went in'), sol: { a: 3.25, p: 45 } },
];
function inZone(s, z) { const w = restOf(s, 0); return Math.hypot(w.x - z[0], w.z - z[1]) <= z[2] ? null : 'the white stopped outside the ring'; }
function respot(balls) {   // the white, if pocketed or off the table, back on the head spot (or the nearest free place behind it);
    //                      a ball off the table back on the foot spot (or the nearest free place behind it)
    for (const b of balls) if (b.off && !b.cue) {
        for (let k = 0; k < 40; k++) { const x = LX / 4 + k * 0.3; if (free(balls, x, 0, b)) { b.x = x; b.z = 0; break; } }
        b.sunk = false; b.off = false; b.y = 0;
    }
    const c = balls.find(b => b.cue); if (!c.sunk) return;
    for (let k = 0; k < 40; k++) { const x = HEAD[0] - k * 0.3; if (free(balls, x, 0, c)) { c.x = x; c.z = 0; break; } }
    c.sunk = false; c.off = false; c.y = 0; c.vx = c.vz = 0;
}
// ══ the strike: the cue's tip meets the white on h + v = 1, at a point on its face chosen in its own size: fx of its
//    half-width to the right, fy up, as seen from behind the cue (sin φ = √(fx² + fy²), φ between the cue's line and the
//    line of centres). A chalked tip grips while tan φ ≤ MU_TIP: the push goes along the cue, the white leaves on the
//    cue's line, and the off-centre push becomes spin, (point struck × push)/(2/5·R²). Past that the tip slides off the
//    edge of its grip (a miscue): the push leans from the line of centres toward the cue by MU_TIP, and the white turns.
//    A bare tip (MU 0) pushes along the line of centres alone: no spin, the white turns by φ (sin φ = fx at the equator).
//    The part of the push into the cloth is taken up by the table; the part upward (a low miscue) is left out. ══
// The cue may be raised by `el` (massé, jump): its line then points down into the white, and fx, fy are read on the
// white's face as seen along it. The downward part of the push presses the white into the slate, which throws it
// back up at E_TABLE of it (a small press is taken up by the cloth); the white's spin turns about a tilted axis, and
// the cloth's grip on it bends its path (massé).
// (PSV) The aim `a` an angle or a pair [x, z]; the rise `el` an angle or a pair [run, rise]. It returns the white's direction
// as a unit pair `u`, besides its speed: a shot that reads `u` passes no angle and calls no trigonometric function. `dir`
// (the direction as an angle) and `turn` (how far the white leaves the cue's line, as an angle) are kept for the callers
// that read them, worked out only when read.
function strikeOf(a, fx, fy, pw, mu = MU_TIP, el = 0) {   // (the chalk and the cue's rise passed in: a page's or a game's own)
    const f2 = fx * fx + fy * fy; if (f2 > 0.9) { const k = Math.sqrt(0.9 / f2); fx *= k; fy *= k; }
    const [ce, se] = el === 0 ? [1, 0] : dirOf(el), ca = Math.sqrt(1 - fx * fx - fy * fy), [ax, az] = dirOf(a);
    const c = [ce * ax, -se, ce * az], sv = [-az, 0, ax];
    const up = [sv[1] * c[2] - sv[2] * c[1], sv[2] * c[0] - sv[0] * c[2], sv[0] * c[1] - sv[1] * c[0]];   // up on the face, seen along the cue
    const n = [0, 1, 2].map(k => ca * c[k] - fx * sv[k] - fy * up[k]);          // from the tip to the white's middle
    const grip = Math.hypot(fx, fy) <= mu * ca + 1e-12;                          // tan φ ≤ mu
    let J;
    if (grip) J = c.map(x => pw * x);
    else {
        const cn = c[0] * n[0] + c[1] * n[1] + c[2] * n[2], t = [0, 1, 2].map(k => c[k] - cn * n[k]), tl = Math.hypot(...t) || 1;
        J = [0, 1, 2].map(k => pw * ca * (n[k] + mu * t[k] / tl));
    }
    const r = [0, 1, 2].map(k => R * (-ca * c[k] + fx * sv[k] + fy * up[k]));   // from the middle to the point struck
    const w = [r[1] * J[2] - r[2] * J[1], r[2] * J[0] - r[0] * J[2], r[0] * J[1] - r[1] * J[0]].map(x => 2.5 * x / (R * R));
    // squirt (PEX 3; Alciatore TP A-31): struck off the middle across, the white leaves off the cue's line, away from
    // the side struck, at the slope tan α = (5/2)·b·√(1 − b²) / (1 + m/m_e + (5/2)(1 − b²)), b the offset across
    // (fx), m/m_e the ball's mass over the cue's end mass: a slope from shares, no angle. Its spin is the strike's.
    let vx = J[0], vz = J[2];
    if (grip && fx) {
        const b2 = 1 - fx * fx, sq = -2.5 * fx * Math.sqrt(b2) / (1 + RATIO.mEnd + 2.5 * b2), k = 1 / Math.sqrt(1 + sq * sq);
        [vx, vz] = [(vx + sq * sv[0] * Math.hypot(vx, vz)) * k, (vz + sq * sv[2] * Math.hypot(vx, vz)) * k];
    }
    const vy0 = J[1] < 0 ? -J[1] * E_TABLE : J[1], vy = vy0 > BOUNCE ? vy0 : 0, speed = Math.hypot(vx, vz);
    const u = speed > 0 ? [vx / speed, vz / speed] : [ax, az];
    return { u, speed, w, vy, grip, get dir() { return Math.atan2(vz, vx); },
             get turn() { return Math.atan2(ax * vz - az * vx, ax * vx + az * vz); } };
}

// ══ the textbook results, run on this engine (smoke test step 11) ══
function spinChecks() {
    const out = {}, h = FRAME / SUB, ball = (n, x, z) => ballOf(n, x, z);
    const run = (B, until, max = 60 * 40 * SUB) => { for (let k = 0; k < max; k++) { own(B, h); pairs(B, null); if (until(B)) return k; } return -1; };
    const rolling = b => Math.hypot(...slipOf(b)) < 1e-9;
    // 1. struck 2/5 of its half-width above the middle (chalked), the white rolls at once: no slip
    const s1 = strikeOf([1, 0], 0, 0.4, 10, MU_TIP), w1 = ball(0, 0, 0); [w1.vx, w1.vz] = [s1.speed * s1.u[0], s1.speed * s1.u[1]]; [w1.wx, w1.wy, w1.wz] = s1.w;
    out.rollSlip = Math.hypot(...slipOf(w1));
    muB = 0;   // 2–4 are the textbook's, for balls without grip on each other
    // 2. a rolling white meets a ball full: it stops (all but (1 − e)/2), then its roll takes it on at 2/7 of the rest
    { const W = ball(0, 0, 0), O = ball(1, 3, 0); W.vx = 10; W.wz = -10 / R; const B = [W, O]; let vc = null, before = 10;
      run(B, b => { if (vc == null && b[1].vx !== 0) vc = before; before = b[0].vx; return vc != null && rolling(b[0]) && b[0].vx > 0; });
      out.follow = W.vx / vc;   // at the moment it rolls again (no drag while it slides), over its speed at contact
      out.followPred = (1 - E_BALL) / 2 + 2 / 7 * (1 - (1 - E_BALL) / 2); }
    // 3. a white sliding with no spin (a stun) meets a ball full: it stops dead
    { const W = ball(0, 0, 0), O = ball(1, 0.92, 0); W.vx = 10; const B = [W, O]; run(B, b => !b.some(x => x.vx || x.vz || !rolling(x)));
      out.stun = W.x - 0.02; }
    // 4. struck low (chalked), the white draws back after a full hit
    { const s = strikeOf([1, 0], 0, -0.45, 12, MU_TIP), W = ball(0, 0, 0), O = ball(1, 2, 0); W.vx = s.speed; W.wx = s.w[0]; W.wy = s.w[1]; W.wz = s.w[2];
      const B = [W, O]; run(B, b => O.vx !== 0 && !b.some(x => (x.vx || x.vz || !rolling(x)) && !x.sunk)); out.draw = W.x; }
    muB = null;
    // 5. right English straight into a cushion: it comes back to the shooter's right
    { const s = strikeOf([0, 1], 0.35, 0, 8, MU_TIP), W = ball(0, 4, 2); W.vx = s.speed * s.u[0]; W.vz = s.speed * s.u[1]; [W.wx, W.wy, W.wz] = s.w;
      const B = [W]; run(B, b => b[0].vz < 0 && b[0].z < 4); out.englishVx = W.vx; out.rightX = -1; }   // just off the rail   // aiming down the table (+z), the shooter's right is −x
    // 6. the strike: chalked inside the grip, the white stays on the cue's line; bare, it turns by sin φ = fx; a miscue turns part way
    out.grip = strikeOf([1, 0], 0.3, 0.2, 10, MU_TIP); out.bare = strikeOf([1, 0], 0.5, 0, 10, 0); out.miscue = strikeOf([1, 0], 0.7, 0, 10, MU_TIP);
    for (const k of ['grip', 'bare', 'miscue']) out[k] = { turn: out[k].turn / D, w: out[k].w, grip: out[k].grip };
    // 7. throw from a cut: a stun half-ball hit throws the struck ball a little toward the white's travel (cut less than 30°)
    { const W = ball(0, 0, 0), O = ball(1, 0.5 + 0.9 * Math.cos(30 * D), 0.9 * Math.sin(30 * D)); W.vx = 10; const B = [W, O];
      run(B, b => b[1].vx !== 0); out.cutThrow = 30 - Math.atan2(O.vz, O.vx) / D; }
    // 8. throw from side spin, and spin passed on: right English, full and stun; the struck ball goes a little left, spinning the other way
    { const W = ball(0, 0, 0), O = ball(1, 1.4, 0); W.vx = 10; W.wy = 12; const B = [W, O];
      run(B, b => b[1].vx !== 0); out.sideThrow = Math.atan2(O.vz, O.vx) / D; out.passed = O.wy; }   // shooting +x the shooter's left is −z
    // 9. massé: the cue raised 72°, struck right of the middle: the white's path bends
    { const s = strikeOf([1, 0], 0.35, 0, 22, MU_TIP, 72 * D), W = ball(0, -8, 0); W.vx = s.speed * s.u[0]; W.vz = s.speed * s.u[1]; [W.wx, W.wy, W.wz] = s.w;
      const d0 = Math.atan2(W.vz, W.vx); run([W], b => Math.hypot(b[0].vx, b[0].vz) < 0.3 * s.speed || Math.abs(b[0].z) > 4);
      out.masseBend = Math.atan2(Math.sin(Math.atan2(W.vz, W.vx) - d0), Math.cos(Math.atan2(W.vz, W.vx) - d0)) / D; }
    // 11. a rolling white meets a ball full: the struck ball leaves with a little backspin (the gear between them)
    { const W = ball(0, 0, 0), O = ball(1, 3, 0); W.vx = 10; W.wz = -10 / R; const B = [W, O]; run(B, b => b[1].vx !== 0); out.backspinPassed = O.wz; }
    // 12. jumped hard at the cushion, the white flies over it and off the table
    { const s = strikeOf([1, 0], 0, 0, 60, MU_TIP, 55 * D), sim = simulate([ball(0, 6, 0)], s.u, s.speed, s.w, s.vy); out.offTable = sim.sunk.some(p => p.n === 0 && p.pocket < 0); }
    // 13. with the balls' grip, a rolling white follows a full hit by less than the textbook 2/7 (some of its roll goes into the other ball)
    { const W = ball(0, 0, 0), O = ball(1, 3, 0); W.vx = 10; W.wz = -10 / R; const B = [W, O]; let vc = null, before = 10;
      run(B, b => { if (vc == null && b[1].vx !== 0) vc = before; before = b[0].vx; return vc != null && rolling(b[0]) && b[0].vx > 0; });
      out.followGrip = W.vx / vc; }
    // 10. jump: the cue raised 50° at full power over a ball 3.2 ahead; the white clears it and lands beyond
    { const s = strikeOf([1, 0], 0, 0, 60, MU_TIP, 50 * D), sim = simulate([ball(0, -6, 0), ball(1, -2.8, 0)], s.u, s.speed, s.w, s.vy);
      const land = sim.heights.findIndex((f, k) => k > 0 && f[0] === 0 && sim.frames[k][0] > -2.8 + 2 * R);   // down again past the ball
      out.jumpVy = s.vy; out.jumpLand = land; out.jumpPeak = Math.max(...sim.heights.map(f => f[0]));
      out.jumpCleared = land > 0 && !sim.contacts.some(c => (c.a === 0 || c.b === 0) && c.t < land / 60); }
    return out;
}

// ══ the scale test (PEX X1): the same shot at the top R·k (G kept), the balls set k times as far out, speeds ×√k, spins
//    ÷√k; every frame divided by k against the shot at the page's top, and the final state. Returns, per shot, whether the
//    two are equal bit for bit, and the largest difference as a share of a table length. ══
function scaleTest(k, shots, opts = {}) {
    const r0 = R, g0 = G, sk = Math.sqrt(k), out = [];
    for (const sh of shots) {
        const st = sh.st, a = simulate(sh.B.map(b => ({ ...b })), st.u, st.speed, st.w, st.vy);
        const f0 = FRAME; setTop(r0 * k, g0); if (opts.keepTick) FRAME = f0;   // the control: the tick left in its old amount
        const B1 = sh.B.map(b => ({ ...b, x: b.x * k, z: b.z * k, r: b.r * k }));
        const b1 = simulate(B1, st.u, st.speed * sk, st.w.map(x => x / sk), st.vy * sk);
        setTop(r0, g0);
        let same = a.frames.length === b1.frames.length, worst = 0;
        for (let f = 0; f < Math.min(a.frames.length, b1.frames.length); f++) for (let i = 0; i < a.frames[f].length; i++) {
            const x0 = a.frames[f][i], x1 = b1.frames[f][i] / k;
            if (Number.isNaN(x0) && Number.isNaN(x1)) continue;
            if (x0 !== x1) { same = false; worst = Math.max(worst, Number.isFinite(x1 - x0) ? Math.abs(x1 - x0) / LX : 1); }
        }
        for (let i = 0; i < a.final.length; i++) { const p = a.final[i], q = b1.final[i];
            if (p.sunk !== q.sunk || (!p.sunk && (p.x !== q.x / k || p.z !== q.z / k))) { same = false; if (!p.sunk && !q.sunk) worst = Math.max(worst, Math.abs(q.x / k - p.x) / LX, Math.abs(q.z / k - p.z) / LX); else worst = Math.max(worst, 1); } }
        out.push({ id: sh.id, same, worst, frames: a.frames.length });
    }
    return out;
}
// the challenges' reference shots, struck: the shots the scale test and the checks play. A reference shot is written in
// degrees (the writer's); turned to a pair here, once (PSV), and from there the shot holds no angle.
const pairOfDeg = deg => [Math.cos(deg * D), Math.sin(deg * D)];
const refShots = () => CHALLENGES.map(c => { const B = c.B(), o = c.sol, st = strikeOf(pairOfDeg(o.a), ...(o.tip || [0, 0]), o.p, MU_TIP, o.el ? pairOfDeg(o.el) : 0); return { id: c.id, B, st }; });
