"""Measure what TVF does with smooth curves, against Lanczos, a cubic spline and the classical ways of doing the same.

    python3 -m venv venv && venv/bin/pip install numpy scipy
    venv/bin/python tools/measure-smooth.py [--out tools/measure-smooth.txt]

THE SMOOTH CURVES (25 Dec 2026, Tom: "does TVf win anywhere", then "yes, merge 179 and correct the claim"). papers/tvf.md
said +40 to +60 dB over Lanczos on smooth content at the same number of coefficients (§1.3, §7), 89 dB on Gaussian-like
peaks and 124 on a tanh step at N = 128, L = 3, and 50 to 72 on Lipschitz and Hölder curves at N = 256, L = 3 (§7). No
curve or setting was recorded. This was written after a quick look at eight curves, so nothing here was predicted: the
look had shown the claim holding where a curve's end meets its start and failing where it does not.

HOW. Curves given by formulas, on 0 to 1, read at the leaves and drawn at 4,096 points. dB is the curve's energy about its
mean over the error's. TVF's numbers are kept as the format keeps them: a band and 8-bit arctan codes, L levels. Three ways
of putting a curve on the circle:
  wrapped    leaves evenly along it, the end meeting the start (the format as written)
  mirrored   the curve and its reflection, leaves evenly along it
  chord      §3's chord projection: the curve and its reflection, x = cos(theta), so the leaves gather at the ends
             (Chebyshev interpolation, by its classical name)
Lanczos-3 and the cubic spline have the same number of values, evenly along the curve and not rounded; past an open end
Lanczos sees the mirror image, and on a curve that closes both go round. On those, wrapped TVF is the same calculation as
interpolating with Fourier's series. The last column is that, not rounded, to show what the levels cost.
"""
import argparse
import numpy as np
from scipy.interpolate import CubicSpline
M = 4096; t = (np.arange(M) + .5) / M
def K(N, p):                                     # the bridge's kernel, even N, period 2 pi
    p = (p + np.pi) % (2 * np.pi) - np.pi
    with np.errstate(divide='ignore', invalid='ignore'): v = np.sin(N * p / 2) * np.cos(p / 2) / (N * np.sin(p / 2))
    return np.where(np.abs(p) < 1e-12, 1.0, v)
STEP = np.pi / 4 / 127
def levels(c, L):                                # what L levels of 8-bit arctan codes keep of the leaves
    got = np.zeros_like(c)
    for _ in range(L):
        r = c - got; e = np.frexp(np.abs(r).max())[1]; got = got + np.tan(np.rint(np.arctan(r / 2.0**e) / STEP) * STEP) * 2.0**e
    return got
tau = 2 * np.pi
CLOSED = {'three waves': lambda u: np.sin(tau * u) + .4 * np.cos(3 * tau * u + 1) + .2 * np.sin(5 * tau * u), 'round bump': lambda u: np.exp(3 * np.cos(tau * (u - .4)) - 3),
          'narrow bump': lambda u: 1 / (1 + 30 * np.sin(np.pi * (u - .4))**2), 'gaussian peak': lambda u: np.exp(-((u - .5) / .09)**2), 'two peaks': lambda u: np.exp(-((u - .35) / .06)**2) + .6 / np.cosh((u - .65) / .03)}
OPEN = {'tanh step': lambda u: np.tanh(8 * (u - .45)), 'growth': lambda u: np.exp(2 * u), 'fading wave': lambda u: np.exp(-3 * u) * np.sin(4.3 * tau * u),
        'saturation': lambda u: u / (u + .2), 'slow drift': lambda u: u + .1 * np.sin(7 * u), 'peak on a slope': lambda u: np.exp(-((u - .5) / .09)**2) + .5 * u}
KINKED = {'triangle, closed': lambda u: np.abs(u - .5), 'kink, open': lambda u: np.abs(u - .4), 'cusp, open': lambda u: np.sqrt(np.abs(u - .4))}
lanczos = lambda x: np.where(np.abs(x) < 3, np.sinc(x) * np.sinc(x / 3), 0)
def ways(f, N, L, closed):
    y = f(t); dB = lambda g: 10 * np.log10(np.mean((y - y.mean())**2) / max(np.mean((g - y)**2), 1e-33))
    k = (np.arange(N) + .5) / N; c = f(k); mirror = lambda at, u: K(2 * N, np.pi * (u[:, None] - at)) + K(2 * N, np.pi * (u[:, None] + at))
    r = {'wrapped': dB(K(N, tau * (t[:, None] - k)) @ levels(c, L)), 'mirrored': dB(mirror(k, t) @ levels(c, L)), 'chord': dB(mirror(k, np.arccos(1 - 2 * t) / np.pi) @ levels(f((1 - np.cos(np.pi * k)) / 2), L)), 'unrounded': dB(K(N, tau * (t[:, None] - k)) @ c)}
    x = t * N - .5; j = np.arange(-6, N + 6); w = lanczos(x[:, None] - j); w /= w.sum(1, keepdims=True); r['lanczos'] = dB(w @ c[j % N if closed else np.where(j < 0, -1 - j, np.where(j >= N, 2 * N - 1 - j, j))])
    r['spline'] = dB(CubicSpline(np.r_[k, k[0] + 1], np.r_[c, c[0]], bc_type='periodic')(np.where(t < k[0], t + 1, t)) if closed else CubicSpline(k, c)(t)); return r
if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--out'); a = p.parse_args(); lines = []
    def say(s): print(s); lines.append(s)
    say('tools/measure-smooth.py: dB, higher is closer')
    for title, group, sets in (('The end meets the start', CLOSED, ((64, 2), (128, 2), (128, 3))), ('Open: the end does not meet the start', OPEN, ((64, 2), (128, 2), (128, 3))), ('With a kink or a cusp', KINKED, ((256, 3),))):
        for N, L in sets:
            say('\n%s; N = %d, L = %d\n%-18s %8s %8s %8s | %8s %8s | %s' % (title, N, L, '', 'wrapped', 'mirrored', 'chord', 'Lanczos', 'spline', 'wrapped, not rounded')); R = []
            for n, f in group.items():
                r = ways(f, N, L, group is CLOSED or 'closed' in n); R.append(r); say('%-18s %8.0f %8.0f %8.0f | %8.0f %8.0f | %8.0f' % (n, *[r[k] for k in ('wrapped', 'mirrored', 'chord', 'lanczos', 'spline', 'unrounded')]))
            say('  over Lanczos: ' + '; '.join('%s %+.0f to %+.0f' % (k, min(r[k] - r['lanczos'] for r in R), max(r[k] - r['lanczos'] for r in R)) for k in ('wrapped', 'mirrored', 'chord')))
    if a.out: open(a.out, 'w').write('\n'.join(lines) + '\n')
