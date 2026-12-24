"""Measure what TVF does with photographs: every claim papers/tvf.md makes about them, on 24 real ones.

    python3 -m venv venv && venv/bin/pip install numpy pillow scipy scikit-image ssimulacra2
    venv/bin/python tools/measure-photos.py FOLDER [--out tools/measure-photos.txt]

THE PHOTO TEST (24 Dec 2026, Tom: "run the photo test"). The paper gives figures for "real photographs" in §1.1, §1.3
and §7, and §9 says only synthetic images were tried. No file or setting was recorded, so nothing could be run again.

FOLDER holds the Kodak Lossless True Color Image Suite, kodim01.png to kodim24.png, 768 x 512 or 512 x 768, 24 bits
(https://r0k.us/graphics/kodak/, released by Kodak, as that page understands it, for unrestricted usage; not kept here).
The run prints their joint sha256.

THE CLAIMS, AND WHAT WAS EXPECTED. Written 24 Dec 2026 and committed before any of this was run on a photograph.
  C1  §1.1: rows come back exactly at the pixels, N = 16 to 256.
      Expected: yes, and 3 digits are enough for 8 bits. But with a leaf on every pixel the leaves ARE the pixels, and
      Lanczos and cubic kernels do the same: it checks R1, and says nothing about photographs.
      Fails if any 8-bit value comes back changed.
  C2  §1.3: 0 to 2 dB behind Lanczos at the same number of coefficients.
      Expected: closer than that. Mirrored rows within 0.5 dB of Lanczos-3 either way, bare rows within 1 dB, at 1/2,
      1/4 and 1/8 of the pixels. Fails if the median gap is behind by more than 2 dB, or ahead.
  C3  §7: 30 to 35 dB at N = 128, L = 2, segmented (here segments of 256 pixels: §4.1's M = 2N).
      Expected: the median inside, fewer than two photos in three inside, and the second level worth under 0.1 dB
      (what is missing is detail, and a level adds precision). Fails if the median is outside.
  C4  §1.3: looks as good as JPEG at quality 85 to 90.
      Expected: no. At that setting nearer quality 40 to 60. Fails if the median matching quality is under 85 by both
      measures.
  C5  §1.3: 1.3 to 1.5 times PNG, gzipped.
      Expected: no. Exact, about 2 times PNG or more; the N = 128, L = 2 setting about 2 as well; only one level at a
      reduced leaf count falls inside. Fails if neither the exact file nor the recommended setting has its median inside.
  And two things the paper does not say, for whether a packed form is worth having here:
  P1  Packed, an exact photo is a PNG: a leaf on every pixel, so the leaves are the pixels.
  P2  Packed with fewer leaves, at JPEG's quality 85, it is over 3 times JPEG's size.

HOW. Every channel of every row is one signal, as §2.1 has it, sRGB values as they are, centred: (v - 128)/128. Leaves
sit at (k + 1/2)/N, pixels at (i + 1/2)/M, so N = M puts a leaf on every pixel. Two ways of holding a row:
  bare      the row wrapped round the circle, right end meeting left (the format as written)
  mirrored  the row and its reflection, 2N leaves of which N are distinct (§3's chord projection), so no jump
"Both ways" makes the leaves of the columns too. Leaves are the best fit to the pixels unless a line says otherwise.
Looks: SSIMULACRA2 (the Python port on PyPI; 90 or so is hard to tell from the original, 70 is high quality, 50 medium)
and SSIM on luma. No people were asked.
"""
import argparse, glob, gzip, hashlib, io, os, sys, time
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np
from PIL import Image

# ── kernels: value at M pixels from N leaves ────────────────────────────────────────────────────────────────────────
def K(N, phi):                                   # the bridge's kernel, even N, period 2 pi
    phi = (phi + np.pi) % (2 * np.pi) - np.pi
    with np.errstate(divide='ignore', invalid='ignore'):
        v = np.sin(N * phi / 2) * np.cos(phi / 2) / (N * np.sin(phi / 2))
    return np.where(np.abs(phi) < 1e-12, 1.0, v)

def near(f, reach, M, N):                        # an ordinary resampling kernel, in units of a leaf's spacing
    x = (np.arange(M) + .5) * N / M - .5
    w = f(x[:, None] - np.arange(N)); return w / w.sum(1, keepdims=True)

lanczos3 = lambda x: np.where(np.abs(x) < 3, np.sinc(x) * np.sinc(x / 3), 0)
def cubic(x):
    x = np.abs(x); return np.where(x < 1, 1.5 * x**3 - 2.5 * x**2 + 1, np.where(x < 2, -.5 * x**3 + 2.5 * x**2 - 4 * x + 2, 0))

@lru_cache(None)
def draw(kind, M, N):
    ti, tk = (np.arange(M) + .5) / M, (np.arange(N) + .5) / N
    if kind == 'bare':     return K(N, 2 * np.pi * (ti[:, None] - tk))
    if kind == 'mirrored': return K(2 * N, np.pi * (ti[:, None] - tk)) + K(2 * N, np.pi * (ti[:, None] + tk))
    if kind == 'lanczos':  return near(lanczos3, 3, M, N)
    if kind == 'cubic':    return near(cubic, 2, M, N)

@lru_cache(None)
def fit(kind, M, N): return np.linalg.pinv(draw(kind, M, N))

@lru_cache(None)
def shrink(M, N):                                # the usual way to make a photo smaller: Lanczos-3, widened
    x = (np.arange(N) + .5) * M / N - .5
    w = lanczos3((x[:, None] - np.arange(M)) * N / M); return w / w.sum(1, keepdims=True)

along = lambda A, x: np.einsum('ij,...j->...i', A, x, optimize=True)      # act on the last axis
down = lambda A, x: np.moveaxis(along(A, np.moveaxis(x, 0, -1)), -1, 0)   # act on the first

# ── the format: band, 8-bit arctan, levels, text ────────────────────────────────────────────────────────────────────
STEP = np.pi / 4 / 127
def quantize(c):                                 # one band a row; codes -127..127
    e = np.frexp(np.abs(c).max(-1, keepdims=True))[1]
    q = np.rint(np.arctan(c / 2.0**e) / STEP).astype(int); return e, q, np.tan(q * STEP) * 2.0**e

FORM = {'spec': '%.8g', 'short': '%.3g', 'int': '%d'}
def text(levels, how, n):                        # levels: [(e, values or codes)], each (rows, channels, n)
    R, C = levels[0][1].shape[:2]
    tab = [np.unique(v, return_inverse=True) for e, v in levels]          # few different values: write each once
    word = [np.array([FORM[how] % x for x in u], object)[i.reshape(v.shape)] for (u, i), (e, v) in zip(tab, levels)]
    out = ['TVF %d %d %d' % (n, R * len(levels), C), '#meta cascade:N=%d,L=%d,arctan=8' % (n, len(levels))]
    for r in range(R):
        for (e, _), w in zip(levels, word):
            for c in range(C): out.append('%d ' % e[r, c, 0] + ' '.join(w[r, c]))
    return '\n'.join(out).encode()

gz = lambda b: len(gzip.compress(b, 9, mtime=0))
def saved(a, fmt, **k):
    b = io.BytesIO(); Image.fromarray(a).save(b, fmt, **k); return b.getvalue()
packed = lambda a: min(len(saved(a, 'PNG', optimize=True)), len(saved(a, 'WEBP', lossless=True, quality=75, method=4)))

# ── measures ────────────────────────────────────────────────────────────────────────────────────────────────────────
to8 = lambda x: np.clip(np.rint(x * 128 + 128), 0, 255).astype(np.uint8)
def psnr(a, b):
    e = np.mean((a.astype(float) - b.astype(float))**2); return np.inf if e == 0 else 10 * np.log10(255**2 / e)
def scales(a):                                   # the port's own steps, kept so a photo's side is worked out once
    from ssimulacra2 import ssimulacra2 as s2
    lin = s2.srgb_to_linear(a.astype(np.float64)); out = []
    for k in range(s2.kNumScales):
        x = s2.make_positive_xyb(s2.linear_rgb_to_xyb(lin))
        if min(x.shape[:2]) < 8: break
        out.append((x, s2.blur_image(x), s2.blur_image(x * x))); lin = s2.downsample(lin, 2, 2)
    return out
luma = lambda a: np.dot(a.astype(float), [.299, .587, .114])
def looks(orig, a):                              # orig: (scales, luma) of the photo
    from ssimulacra2 import ssimulacra2 as s2
    from skimage.metrics import structural_similarity
    m = s2.Msssim()
    for (x, mx, sx), (y, my, sy) in zip(orig[0], scales(a)):
        d = s2.MsssimScale(); d.avg_ssim = s2.ssim_map(mx, my, sx, sy, s2.blur_image(x * y)); d.avg_edgediff = s2.edge_diff_map(x, mx, y, my); m.scales.append(d)
    return float(m.score()), float(structural_similarity(orig[1], luma(a), data_range=255, gaussian_weights=True, sigma=1.5, use_sample_covariance=False))

QS = list(range(20, 100, 5))
def one(path):
    im = np.asarray(Image.open(path).convert('RGB')); H, W, _ = im.shape
    x = (im.astype(float) - 128) / 128; rows = np.moveaxis(x, 1, 2)       # rows, channels, pixels
    r = {'name': os.path.basename(path), 'W': W}; ref = (scales(im), luma(im))
    # C1
    worst, short, others = 0, True, 0
    for N in (16, 32, 64, 128, 256, W):
        s = rows.reshape(H, 3, W // N, N); e = np.frexp(np.abs(s).max(-1, keepdims=True))[1]
        eight = np.array([float('%.8g' % v) for v in (np.arange(256) - 128) / 128.0]); three = np.array([float('%.3g' % v) for v in np.arange(256) / 256])
        back = along(draw('bare', N, N), eight[np.rint(s * 128 + 128).astype(int)]); worst = max(worst, np.abs(back - s).max() * 128)
        short &= bool((np.rint(along(draw('bare', N, N), three[np.rint(s * 128 + 128).astype(int)]) * 256) == np.rint(s * 128 + 128)).all())
        for k in ('lanczos', 'cubic', 'mirrored'): others = max(others, np.abs(along(draw(k, N, N), s) - s).max() * 128)
    r['c1'] = (worst, short, others)
    # C2: whole rows
    r['c2'] = {}
    for d in (2, 4, 8):
        for k in ('bare', 'mirrored', 'lanczos', 'cubic'):
            r['c2'][d, k, 'fit'] = psnr(im, np.moveaxis(to8(along(draw(k, W, W // d), along(fit(k, W, W // d), rows))), 1, 2))
            r['c2'][d, k, 'same'] = psnr(im, np.moveaxis(to8(along(draw(k, W, W // d), along(shrink(W, W // d), rows))), 1, 2))
    # exact files
    png = len(saved(im, 'PNG', optimize=True)); r['png'] = png; r['webpll'] = len(saved(im, 'WEBP', lossless=True, quality=75, method=4))
    e = np.frexp(np.abs(rows).max(-1, keepdims=True))[1]; v = im.transpose(0, 2, 1).astype(int)
    r['exact'] = {'spec': gz(text([(e, rows / 2.0**e)], 'spec', W)), 'short': gz(text([(e * 0, v / 256)], 'short', W)), 'int': gz(text([(e * 0, v)], 'int', W))}
    # segments of 256 pixels, N leaves each
    M = 256; seg = rows.reshape(H, 3, W // M, M); r['seg'] = {}
    asrows = lambda a: a.transpose(0, 2, 1, 3).reshape(H * (W // M), 3, -1)   # one row of text a segment
    unseg = lambda a: np.moveaxis(a.reshape(H, 3, W), 1, 2)
    for k, N in (('bare', 128), ('mirrored', 128), ('mirrored', 160), ('mirrored', 192), ('mirrored', 224)):
        D, F = draw(k, M, N), fit(k, M, N); left, got, lv = seg, 0, []
        for L in (1, 2):
            e, q, c = quantize(along(F, left)); got = got + along(D, c); left = seg - got; lv.append((asrows(e), asrows(q), asrows(c / 2.0**e)))
            a = to8(unseg(got)); t = {'psnr': psnr(im, a)}
            if (L == 2) == (N == 128): t['looks'] = looks(ref, a)          # the paper's L = 2 at 128, one level elsewhere
            if (L == 2) == (N == 128) and k == 'mirrored' or k == 'bare':
                for how in ('spec', 'short', 'int') if k == 'bare' else ('spec', 'int'): t[how] = gz(text([(l[0], l[1] if how == 'int' else l[2]) for l in lv], how, N))
            r['seg'][k, N, L] = t
        p = to8(along(F, seg)); t = r['seg'][k, N, 1]; t['packed'] = packed(p.reshape(H, 3, -1).transpose(0, 2, 1))
        t['packed psnr'] = psnr(im, to8(unseg(along(D, (p.astype(float) - 128) / 128))))
    # both ways: whole rows and columns, mirrored, packed as 8-bit leaves
    r['both'] = {}
    for num in (4, 5, 6, 7):
        n, h = W * num // 8, H * num // 8
        p = to8(down(fit('mirrored', H, h), along(fit('mirrored', W, n), rows))); a = to8(down(draw('mirrored', H, h), along(draw('mirrored', W, n), (p.astype(float) - 128) / 128)))
        a = np.moveaxis(a, 1, 2); r['both'][num] = {'psnr': psnr(im, a), 'looks': looks(ref, a), 'packed': packed(np.ascontiguousarray(np.moveaxis(p, 1, 2)))}
    # JPEG, as commonly written (4:2:0), at the qualities the comparisons need
    r['jpeg'] = {}
    def jpeg(q):
        if q not in r['jpeg']:
            b = saved(im, 'JPEG', quality=q, optimize=True); a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')); r['jpeg'][q] = {'size': len(b), 'psnr': psnr(im, a), 'looks': looks(ref, a)}
        return r['jpeg'][q]
    for q in (50, 85, 90, 95): jpeg(q)
    for t in [*r['seg'].values(), *r['both'].values()]:
        if 'looks' in t: t['alike'] = [alike(jpeg, t['looks'], m) for m in (0, 1)]
    return r

def alike(jpeg, look, m):                         # the lowest JPEG quality that looks at least as good (it rises with q)
    a, b = 0, len(QS)
    while a < b:
        c = (a + b) // 2
        if jpeg(QS[c])['looks'][m] >= look[m]: b = c
        else: a = c + 1
    return QS[a] if a < len(QS) else 100

def report(R, say):
    med = lambda f: float(np.median([f(r) for r in R])); lo = lambda f: min(f(r) for r in R); hi = lambda f: max(f(r) for r in R)
    line = lambda f, d=2: ('%.' + str(d) + 'f (%.' + str(d) + 'f to %.' + str(d) + 'f)') % (med(f), lo(f), hi(f))
    say('Medians over %d photos, lowest to highest in brackets.\n' % len(R))
    say('C1  a leaf on every pixel, N = 16, 32, 64, 128, 256 and the whole row')
    say('    8 digits: worst value off by %.1e of a level of 255.  3 digits give every 8-bit value back: %s' % (max(r['c1'][0] for r in R), all(r['c1'][1] for r in R)))
    say('    Lanczos-3, cubic and mirrored the same way: worst %.1e of a level' % max(r['c1'][2] for r in R))
    say('\nC2  whole rows, fewer leaves than pixels: dB against Lanczos-3 (+ is ahead)')
    for how, name in (('fit', "each kernel's own best fit"), ('same', 'every kernel given the same Lanczos-shrunk row')):
        say('    ' + name)
        for d in (2, 4, 8):
            say('      1/%d of the pixels: Lanczos-3 %s dB; ' % (d, line(lambda r: r['c2'][d, 'lanczos', how], 1)) + '; '.join('%s %s' % (k, ('%+.2f (%+.2f to %+.2f)' % tuple(g(lambda r: r['c2'][d, k, how] - r['c2'][d, 'lanczos', how]) for g in (med, lo, hi)))) for k in ('bare', 'mirrored', 'cubic')))
    say('\nC3  segments of 256 pixels, N = 128')
    for k in ('bare', 'mirrored'):
        say('    %-9s L = 1: %s dB; L = 2: %s dB; the second level adds %s dB; %d of %d photos in 30 to 35' % (k, line(lambda r: r['seg'][k, 128, 1]['psnr'], 1), line(lambda r: r['seg'][k, 128, 2]['psnr'], 1), line(lambda r: r['seg'][k, 128, 2]['psnr'] - r['seg'][k, 128, 1]['psnr'], 3), sum(30 <= r['seg'][k, 128, 2]['psnr'] <= 35 for r in R), len(R)))
    say('\nC4  looks: the lowest JPEG quality that looks at least as good (steps of 5)')
    for q in (50, 85, 90): say('    JPEG %d: SSIMULACRA2 %s, SSIM %s, %s dB' % (q, line(lambda r: r['jpeg'][q]['looks'][0], 1), line(lambda r: r['jpeg'][q]['looks'][1], 4), line(lambda r: r['jpeg'][q]['psnr'], 1)))
    rowsets = [('%s, N = %d of 256, L = %d' % k, lambda r, k=k: r['seg'][k]) for k in (('bare', 128, 2), ('mirrored', 128, 2), ('mirrored', 160, 1), ('mirrored', 192, 1), ('mirrored', 224, 1))] + \
              [('both ways, %d/8 each way' % n, lambda r, n=n: r['both'][n]) for n in (4, 5, 6, 7)]
    for name, g in rowsets:
        say('    %-32s SSIMULACRA2 %s, SSIM %s, %s dB -> JPEG %d by SSIMULACRA2, %d by SSIM' % (name, line(lambda r: g(r)['looks'][0], 1), line(lambda r: g(r)['looks'][1], 4), line(lambda r: g(r)['psnr'], 1), med(lambda r: g(r)['alike'][0]), med(lambda r: g(r)['alike'][1])))
    say('\nC5  size against PNG (%s KB)' % line(lambda r: r['png'] / 1000, 0))
    say('    exact, as gzipped text: 8 digits %s x; 3 digits %s x; whole numbers 0 to 255 %s x' % tuple(line(lambda r: r['exact'][h] / r['png']) for h in ('spec', 'short', 'int')))
    say('    WebP lossless %s x' % line(lambda r: r['webpll'] / r['png']))
    for name, g, hows in [('bare, N = 128 of 256, L = 1', lambda r: r['seg']['bare', 128, 1], 3), rowsets[0] + (3,)] + [x + (2,) for x in rowsets[2:5]]:
        say('    %-32s ' % name + '; '.join('%s %s x' % (n, line(lambda r: g(r)[h] / r['png'])) for n, h in (('8 digits', 'spec'), ('codes as whole numbers', 'int'), ('3 digits', 'short'))[:hows]))
    say('\nP   packed: the leaves as 8-bit numbers in a lossless image file (PNG or WebP, the smaller)')
    for name, g in [('mirrored, N = 128 of 256, L = 1', lambda r: {**r['seg']['mirrored', 128, 1], 'alike': r['seg']['mirrored', 128, 2]['alike']})] + rowsets[2:]:
        with_jpeg = [r for r in R if g(r)['alike'][0] < 100]             # the rest look better than JPEG 95 does
        same = [g(r)['packed'] / r['jpeg'][g(r)['alike'][0]]['size'] for r in with_jpeg]
        say('    %-32s %s x PNG; %s x JPEG 85; ' % (name, line(lambda r: g(r)['packed'] / r['png']), line(lambda r: g(r)['packed'] / r['jpeg'][85]['size'], 1)) +
            ('%.1f x the JPEG that looks as good by SSIMULACRA2' % np.median(same) if len(same) == len(R) else 'better than JPEG 95 on %d of %d' % (len(R) - len(same), len(R))))
    say('    (8-bit leaves against arctan ones: at most %.2f dB apart)' % max(abs(r['seg'][k, n, 1]['packed psnr'] - r['seg'][k, n, 1]['psnr']) for r in R for k, n in (('mirrored', 128), ('mirrored', 160), ('mirrored', 192))))

    say('\nEach photo: PNG; the exact file as text, 8 digits; then bare, N = 128 of 256, L = 2: dB, JPEG as good by SSIMULACRA2 and by SSIM, size as text')
    for r in R:
        s = r['seg']['bare', 128, 2]; say('    %s  %4.0f KB  %.2f x  %5.1f dB  JPEG %3d, %3d  %.2f x' % (r['name'], r['png'] / 1000, r['exact']['spec'] / r['png'], s['psnr'], *s['alike'], s['spec'] / r['png']))

if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('folder'); p.add_argument('--out'); a = p.parse_args(); t0 = time.time()
    files = sorted(glob.glob(os.path.join(a.folder, '*.png'))); lines = []
    def say(s): print(s, flush=True); lines.append(s)
    h = hashlib.sha256(b''.join(hashlib.sha256(open(f, 'rb').read()).digest() for f in files)).hexdigest()
    say('tools/measure-photos.py on %d files, sha256 of their sha256s %s' % (len(files), h))
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(one, files))
    report(R, say)
    if a.out: open(a.out, 'w').write('\n'.join(lines) + '\n')
    print('%.0f s' % (time.time() - t0), file=sys.stderr)
