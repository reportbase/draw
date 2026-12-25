"""Measure what TVF does with recorded sound: every claim papers/tvf.md makes about it, on 24 real recordings.

    python3 -m venv venv && venv/bin/pip install numpy scipy soxr          (and ffmpeg and curl)
    venv/bin/python tools/measure-audio.py FOLDER [--out tools/measure-audio.txt]

THE AUDIO TEST (25 Dec 2026, Tom: "yes, fix the passage and run the audio test"). §7 of the paper gives figures for
"instruments, voice" and for "audio with sharp transients", with a setting to use, and sizes against FLAC. No file or
setting was recorded. The runs of 3 November 2026 (reportbase/wander, plans/amx-plan.md: four clips of 2 s, one level,
frames of 1,024 with a straight line taken off) did not try the recommended setting.

FOLDER is where the recordings are kept; what is missing is fetched. None is kept here.
  9 instruments and 8 struck things   University of Iowa Electronic Music Studios, Musical Instrument Samples
                                      ("may be downloaded and used for any projects, without restrictions"), 44.1 kHz,
                                      the guitar 96; nine of them are 24-bit and are taken to 16
  7 voices, one sentence each         CMU ARCTIC, Carnegie Mellon University (free for any purpose), 16 kHz
Chosen by list before any was heard or measured: the medium loudness (mf), the octave from middle C where there is one,
the first of its kind otherwise; the first sentence for each voice. Of each, the left channel at 16 bits, and the 2 s with
the most energy (starting on a half second; all of it where it is shorter), cut to whole frames of 2,048 samples. That is
the truth here. The run prints
the joint sha256 of what it measured.

THE CLAIMS, AND WHAT WAS EXPECTED. Written 25 Dec 2026 and committed before any of the 24 was measured, after a tryout on
three others (an alto saxophone, a second sentence, a guiro), which moved C2, C3, C4 and C6. "dB" is the
sound's energy over the error's; "peak dB" takes the clip's highest sample instead, which is kinder, and a claim is held
to have been met if either meets it.
  C1  §7: instruments and voice, 67 to 76 dB at N = 128 to 256, L = 2 to 3.
      Read with §4.1's M = 2N: frames of 256 or 512 samples. Expected: no. Each frame's end is made to meet its start, and
      that jump alone leaves an error 29 dB down at N = 128 and 32 at N = 256, whatever the sound (d^2/(2 pi M) for a jump
      d, and d^2 averages twice the sound's energy). Medians 27 to 31 and 29 to 34 dB; fewer than 2 of the 16 reach 67 by
      either measure. Held with their mirror image: instruments 40 to 60 dB, voices 20 to 35.
      Fails if the median is under 67 by both measures.
  C2  §7: sharp transients, a plateau at 19 to 25 dB.
      Expected: a plateau, yes (levels 2 and 3 add under 0.5 dB). The figure, loosely: median 15 to 30, fewer than 5 of 8
      inside 19 to 25. Fails if the median is outside 19 to 25.
  C3  §4.3: each level takes 40 to 45 dB off the error.
      Expected: yes with a leaf on every sample, and three levels give every 16-bit sample back. At the recommended
      setting no: levels 2 and 3 add under 0.5 dB, and take the text to 2 to 3 and 3.5 to 5 times its length. Mirrored, the
      second level is worth 5 dB or more on the instruments, whose cuts no longer hide it, and under 0.1 on the voices.
  C4  §7: gzipped text ties FLAC at 5 digits and is about 2 times FLAC at 8 (N = M).
      Expected: neither. 2 to 3.5 times, and 2.5 to 4.5 times.
      Fails if the median is outside 0.8 to 1.25, and outside 1.6 to 2.5.
  C5  §7: gzipped, smaller than every raw representation of the same samples at the same fidelity (PCM16, float32, text).
      Expected: smaller than float32 and than the text, not than PCM16 (1.1 to 1.6 times). Fails if the median is over 1.
  C6  §1.2: no separate resampling pass is needed.
      Expected: with one row for the whole clip, level with a good resampler (soxr, very high quality) at half the numbers,
      within 2 dB, and so with mirrored frames of 512. As the format is written, over 10 dB behind on the instruments.
  And what the paper does not say:
  P1  Where the error is: over 80% of it within 8 samples of a cut on the instruments, as the format is written (those are
      3% of the samples); under a third on the voices, which lose what is above 4 kHz. Cuts like that are heard as clicks
      or a buzz at the frame rate; nobody was asked.
  P2  Packed: with a leaf on every sample the leaves are the samples, and packing them losslessly is writing the FLAC. At
      half the leaves, 16 bits each, 0.5 to 0.65 of the FLAC and under 0.3 of the same leaves as text.
  P3  What 67 dB takes: under half of the 16 sounds reach it at 3/4 as many leaves as samples, mirrored, frames of 2,048,
      two levels. All do with a leaf on every sample.

WHAT HAPPENED. The first run gave soxr nothing before and after the clip, so it met a jump at each end that the mirrored
rows do not have, and lost up to 19 dB by it. Since then it is given the clip's mirror image at both ends; C6 is the only
line that this moves, and more sizes are printed. Both outputs are in the history. Against what was expected:
  C1  Not met, as expected: 27.2 and 30.2 dB, and none of 16 at 67 by either measure. Mirrored, instruments 53, voices 24.
  C2  The plateau, yes. The median, 23.1, is inside 19 to 25, so the claim is not failed by the rule above; but none of the
      8 is inside. They run from 2 to 32 dB, so the figure says little about any one of them.
  C3  As expected on every line.
  C4  Neither is met: 2.36 and 2.84 times FLAC. One clip of 24 ties at 5 digits, the castanets, which are
      very faint (some of the struck sounds are: the claves never pass 260 of 32,768).
  C5  Not met: 1.31 times PCM16. Smaller than float32 (0.65) and than the text itself (0.30).
  C6  As expected: within 1 dB of soxr by one row and by mirrored frames, 22 dB behind as the format is written.
  P1, P2 and P3 as expected.
"""
import argparse, gzip, hashlib, os, subprocess, sys, time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from functools import lru_cache
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np
from scipy.fft import dct, idct

IOWA = 'https://theremin.music.uiowa.edu/sound%20files/MIS/'
ARCTIC = 'http://festvox.org/cmu_arctic/cmu_arctic/cmu_us_%s_arctic/wav/arctic_a0001.wav'
SOUNDS = [('instrument', n, IOWA + u) for n, u in (
    ('flute', 'Woodwinds/flute/Flute.vib.mf.C5B5.aiff'), ('oboe', 'Woodwinds/oboe/Oboe.mf.C4B4.aiff'),
    ('clarinet', 'Woodwinds/Bbclarinet/BbClar.mf.C4B4.aiff'), ('trumpet', 'Brass/Bbtrumpet/Trumpet.vib.mf.C4B4.aiff'),
    ('horn', 'Brass/frenchhorn/Horn.mf.C4B4.aiff'), ('violin', 'Strings/violin2012/Violin.arco.mf.sulG.C4B5.stereo.aif'),
    ('cello', 'Strings/cello2012/Cello.arco.mf.sulC.C3C4.stereo.aif'), ('guitar', 'Piano_Other/guitar/Guitar.mf.sulA.C4E4.stereo.aif'),
    ('piano', 'Piano_Other/piano/Piano.mf.C4.aiff'))] + \
    [('voice', 'voice ' + v, ARCTIC % v) for v in 'bdl slt clb rms jmk awb ksp'.split()] + \
    [('struck', n, IOWA + 'Percussion/' + u) for n, u in (
    ('claves', 'hand%20percussion/claves/clave1.mf.aif'), ('castanets', 'hand%20percussion/castanets/castanet1.mf.aif'),
    ('woodblock', 'hand%20percussion/woodblocks/5.5wb.mf.aif'), ('granite', 'hand%20percussion/graniteblocks/graniteblock1.mf.aif'),
    ('triangle', 'hand%20percussion/triangles/6triangle.mf.aif'), ('tambourine', 'tambourines/tambourine1.normal.mf.aif'),
    ('xylophone', 'Xylophone/xylophone.hardrubber.mf.C5B5.aif'), ('cymbal', 'cymbals/suspended%20cymbals/stick/13crash.stick.bell.mf.aif'))]

def fetch(folder, name, url):
    p = os.path.join(folder, name.replace(' ', '-') + os.path.splitext(url)[1])
    if not os.path.exists(p):
        subprocess.run(['curl', '-sSfL', '--retry', '3', '-o', p + '.part', url], check=True); os.rename(p + '.part', p)
    return p
def read(p):                                     # the left channel at 16 bits, the 2 s with the most energy
    r = int(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', p], capture_output=True, text=True, check=True).stdout.split()[0].strip(','))
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-af', 'pan=mono|c0=c0', '-f', 's16le', '-'], capture_output=True, check=True).stdout, '<i2').astype(float)
    n = min(2 * r, len(x)) // 2048 * 2048; E = np.concatenate([[0], np.cumsum(x**2)]); at = np.arange(0, max(1, len(x) - n + 1), r // 2)
    s = at[np.argmax(E[np.minimum(at + n, len(x))] - E[at])]; return r, x[s:s + n]

# ── the bridge's kernel ─────────────────────────────────────────────────────────────────────────────────────────────
def K(N, phi):                                   # even N, period 2 pi
    phi = (phi + np.pi) % (2 * np.pi) - np.pi
    with np.errstate(divide='ignore', invalid='ignore'): v = np.sin(N * phi / 2) * np.cos(phi / 2) / (N * np.sin(phi / 2))
    return np.where(np.abs(phi) < 1e-12, 1.0, v)
@lru_cache(None)
def bare(M, N):                                  # leaves to samples, and the best fit back; a frame's end meets its start
    D = np.eye(M) if M == N else K(N, 2 * np.pi * ((np.arange(M)[:, None] + .5) / M - (np.arange(N) + .5) / N)); return D, np.linalg.pinv(D)
def fit(how, x, N):                              # x: (rows, M samples) to (rows, N leaves)
    M = x.shape[1]; return x @ bare(M, N)[1].T if how == 'bare' else idct(dct(x, norm='ortho')[:, :N], norm='ortho') * np.sqrt(N / M)
def draw(how, c, M):                             # mirrored: 2N leaves of which N are distinct, a cosine series; the same kernel
    N = c.shape[1]; return c @ bare(M, N)[0].T if how == 'bare' else idct(np.pad(dct(c, norm='ortho'), ((0, 0), (0, M - N))), norm='ortho') * np.sqrt(M / N)
def drawn_by_kernel(c, M):                       # the mirrored way written out with the kernel, to check the line above
    N = c.shape[1]; ti, tk = (np.arange(M)[:, None] + .5) / M, (np.arange(N) + .5) / N; return c @ (K(2 * N, np.pi * (ti - tk)) + K(2 * N, np.pi * (ti + tk))).T

# ── the format: band, 8-bit arctan, levels, text ────────────────────────────────────────────────────────────────────
STEP = np.pi / 4 / 127
band = lambda c: np.frexp(np.abs(c).max(-1, keepdims=True))[1]
def quantize(c): e = band(c); q = np.rint(np.arctan(c / 2.0**e) / STEP).astype(int); return e, q, np.tan(q * STEP) * 2.0**e
def cascade(how, x, N, L):                       # what is heard after each level, and the levels' rows
    left, got, out, rows = x, 0, [], []
    for _ in range(L):
        e, q, c = quantize(fit(how, left, N)); got = got + draw(how, c, x.shape[1]); left = x - got; out.append(got); rows.append((e, q, c / 2.0**e))
    return out, rows
def text(levels, form, N):                       # levels: [(e, values)], a line a row a level
    out = ['TVF %d %d 1' % (N, len(levels[0][0]) * len(levels)), '#meta cascade:N=%d,L=%d,arctan=8' % (N, len(levels)), '#meta type:audio']
    for r in range(len(levels[0][0])):
        for e, v in levels: out.append('%d ' % e[r, 0] + ' '.join([form % a for a in v[r].tolist()]))
    return '\n'.join(out).encode()
gz = lambda b: len(gzip.compress(b, 9, mtime=0))
def flac(s, rate):                               # the audio alone, without header and padding
    b = subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', '-', '-c:a', 'flac', '-compression_level', '12', '-f', 'flac', '-'], input=np.asarray(s, '<i2').tobytes(), capture_output=True, check=True).stdout
    at = 4
    while True:
        last, at = b[at] >> 7, at + 4 + int.from_bytes(b[at + 1:at + 4], 'big')
        if last: return len(b) - at

def one(job):
    import soxr
    kind, name, path = job; rate, s = read(path); x = s / 32768; n = len(x)
    dB = lambda y: 10 * np.log10(np.sum(x**2) / max(np.sum((y.ravel() - x)**2), 1e-300)); crest = 10 * np.log10(np.max(x**2) / np.mean(x**2))
    r = {'kind': kind, 'name': name, 'rate': rate, 'n': n, 'sha': hashlib.sha256(s.astype('<i2').tobytes()).digest(), 'crest': crest, 'flac': flac(s, rate), 'dB': {}, 'size': {}}
    c = np.random.default_rng(0).normal(size=(3, 40)); r['kernel'] = np.abs(draw('mirrored', c, 64) - drawn_by_kernel(c, 64)).max()
    for how, M, N, L in [('bare', 256, 128, 3), ('bare', 512, 256, 3), ('bare', 512, 512, 3), ('mirrored', 256, 128, 3), ('mirrored', 512, 256, 3)] + [('mirrored', m, m * k // 8, 2) for m in (512, 2048) for k in (5, 6, 7, 8)] + [('mirrored', 2048, 1024, 2)]:
        out, rows = cascade(how, x.reshape(-1, M), N, L)
        for l in range(L): r['dB'][how, M, N, l + 1] = dB(out[l])
        if how == 'bare' and M == 512:
            r['same', N] = [bool((np.rint(o.ravel() * 32768) == s).all()) for o in out]
            for l in range(L):
                r['size']['8 digits', N, l + 1] = gz(text([(e, v) for e, q, v in rows[:l + 1]], '%.8g', N))
                r['size']['codes', N, l + 1] = gz(text([(e, q) for e, q, v in rows[:l + 1]], '%d', N))
        if how != 'bare' and (M, N) == (512, 256): r['size']['mirrored, 8 digits'] = gz(text([(rows[0][0], fit(how, x.reshape(-1, M), N) / 2.0**rows[0][0])], '%.8g', N))
        if N * 2 == M:
            e2 = (out[-1].ravel() - x)**2; near = np.zeros(n, bool)
            for c in range(M, n, M): near[c - 8:c + 8] = True
            r['at cuts', how, M] = e2[near].sum() / e2.sum()
    # a leaf on every sample, unquantized, as text
    f = x.reshape(-1, 512); e = band(f)
    for d in (4, 5, 8):
        t = text([(e, f / 2.0**e)], '%%.%dg' % d, 512); r['size']['exact', d] = gz(t); r['raw text', d] = len(t)
        r['exact', d] = bool((np.rint(np.array([[float('%.*g' % (d, a)) for a in row] for row in (f / 2.0**e).tolist()]) * 2.0**e * 32768).ravel() == s).all())
    r['size']['exact', 'whole'] = gz(text([(e * 0, s.reshape(-1, 512))], '%d', 512)); r['size']['PCM16, gzipped'] = gz(s.astype('<i2').tobytes())
    # half the numbers, no quantizing: how a sound is held, whatever writes it down
    one_row = x[None]; r['half'] = {'soxr': dB(soxr.resample(soxr.resample(np.pad(x, 2048, 'symmetric'), 2, 1, 'VHQ'), 1, 2, 'VHQ')[2048:2048 + n]), 'one row': dB(draw('mirrored', fit('mirrored', one_row, n // 2), n))}
    for how, M in (('bare', 512), ('mirrored', 512), ('mirrored', 2048)): r['half'][how, M] = dB(draw(how, fit(how, x.reshape(-1, M), M // 2), M))
    # packed: half the leaves, mirrored, 16 bits each, as FLAC packs samples
    p = np.clip(np.rint(fit('mirrored', x.reshape(-1, 512), 256) * 32768), -32768, 32767); r['packed'] = flac(p.ravel(), rate // 2); r['packed dB'] = dB(draw('mirrored', p / 32768, 512))
    return r

def report(R, say):
    G = {'instruments': [r for r in R if r['kind'] == 'instrument'], 'voices': [r for r in R if r['kind'] == 'voice'], 'struck': [r for r in R if r['kind'] == 'struck']}
    G['instruments and voices'] = G['instruments'] + G['voices']; G['all'] = R; IV = 'instruments and voices'
    def line(g, f, d=1): v = [f(r) for r in G[g]]; return ('%%.%df (%%.%df to %%.%df)' % (d, d, d)) % (np.median(v), min(v), max(v))
    say('Medians, lowest to highest in brackets: %s.' % ', '.join('%d %s' % (len(G[g]), g) for g in ('instruments', 'voices', 'struck')))
    say('The mirrored transform against the kernel written out: at most %.0e apart.' % max(r['kernel'] for r in R))
    say('\nC1  the recommended setting, three levels')
    for how in ('bare', 'mirrored'):
        for N in (128, 256):
            say('    %-9s N = %d of %d' % (how, N, 2 * N))
            for g in ('instruments', 'voices', IV):
                say('      %-23s %s dB; peak dB %s; 67 or more: %d of %d, by peak %d' % (g, line(g, lambda r: r['dB'][how, 2 * N, N, 3]), line(g, lambda r: r['dB'][how, 2 * N, N, 3] + r['crest']),
                    sum(r['dB'][how, 2 * N, N, 3] >= 67 for r in G[g]), len(G[g]), sum(r['dB'][how, 2 * N, N, 3] + r['crest'] >= 67 for r in G[g])))
    say('\nC2  struck sounds, three levels')
    for how in ('bare', 'mirrored'):
        for N in (128, 256): say('    %-9s N = %d of %d: %s dB; peak dB %s; 19 to 25: %d of 8, by peak %d; levels 2 and 3 add %s dB' % (how, N, 2 * N, line('struck', lambda r: r['dB'][how, 2 * N, N, 3]), line('struck', lambda r: r['dB'][how, 2 * N, N, 3] + r['crest']),
            sum(19 <= r['dB'][how, 2 * N, N, 3] <= 25 for r in G['struck']), sum(19 <= r['dB'][how, 2 * N, N, 3] + r['crest'] <= 25 for r in G['struck']), line('struck', lambda r: r['dB'][how, 2 * N, N, 3] - r['dB'][how, 2 * N, N, 1], 2)))
    say('\nC3  what a level is worth, all 24')
    say('    a leaf on every sample:  one level %s dB; the second adds %s, the third %s' % (line('all', lambda r: r['dB']['bare', 512, 512, 1]), *(line('all', lambda r: r['dB']['bare', 512, 512, l] - r['dB']['bare', 512, 512, l - 1]) for l in (2, 3))))
    say('    every 16-bit sample back: %s of 24 at one, two and three levels' % ', '.join(str(sum(r['same', 512][l] for r in R)) for l in range(3)))
    for how in ('bare', 'mirrored'):
        for g in ('instruments', 'voices'): say('    %-9s N = 256 of 512, %s: the second adds %s dB, the third %s' % (how, g, *(line(g, lambda r: r['dB'][how, 512, 256, l] - r['dB'][how, 512, 256, l - 1], 2) for l in (2, 3))))
    say('    its text, bare: two levels %s times one, three %s' % tuple(line('all', lambda r: r['size']['8 digits', 256, l] / r['size']['8 digits', 256, 1], 2) for l in (2, 3)))
    say('\nC4  gzipped text against FLAC (%s KB a clip)' % line('all', lambda r: r['flac'] / 1000, 0))
    for d in (5, 8, 4): say('    a leaf on every sample, %d digits: %s x; every sample back: %d of 24' % (d, line('all', lambda r: r['size']['exact', d] / r['flac'], 2), sum(r['exact', d] for r in R)))
    say('    the samples as whole numbers:       %s x' % line('all', lambda r: r['size']['exact', 'whole'] / r['flac'], 2))
    for N in (512, 256):
        for l in (1, 2, 3): say('    levels, N = %d of 512, L = %d: 8 digits %s x; codes as whole numbers %s x' % (N, l, *(line('all', lambda r: r['size'][h, N, l] / r['flac'], 2) for h in ('8 digits', 'codes'))))
    say('    for each kind, 5 digits: ' + '; '.join('%s %s x' % (g, line(g, lambda r: r['size']['exact', 5] / r['flac'], 2)) for g in ('instruments', 'voices', 'struck')))
    say('\nC5  the exact text, 5 digits, gzipped, against the same samples raw')
    say('    PCM16 %s x; PCM16 gzipped %s x; float32 %s x; the text not gzipped %s x' % (line('all', lambda r: r['size']['exact', 5] / (2 * r['n']), 2), line('all', lambda r: r['size']['exact', 5] / r['size']['PCM16, gzipped'], 2), line('all', lambda r: r['size']['exact', 5] / (4 * r['n']), 2), line('all', lambda r: r['size']['exact', 5] / r['raw text', 5], 2)))
    say('\nC6  half as many numbers as samples, nothing rounded')
    for g in ('instruments', 'voices', 'struck'):
        say('    %-12s soxr %s dB; against it: ' % (g, line(g, lambda r: r['half']['soxr'])) + '; '.join('%s %s' % (nm, line(g, lambda r: r['half'][k] - r['half']['soxr'])) for nm, k in (('one mirrored row', 'one row'), ('mirrored 2,048', ('mirrored', 2048)), ('mirrored 512', ('mirrored', 512)), ('bare 512', ('bare', 512)))))
    say("\nP1  how much of the error's energy is within 8 samples of a cut (3% of the samples at 512)")
    for how in ('bare', 'mirrored'): say('    %-9s N = 256 of 512: ' % how + '; '.join('%s %s%%' % (g, line(g, lambda r: 100 * r['at cuts', how, 512], 0)) for g in ('instruments', 'voices', 'struck')))
    say('\nP2  packed: half the leaves, mirrored, 512, 16 bits each, as FLAC packs samples')
    say('    %s x FLAC; %s x the same leaves as text, 8 digits; at %s dB' % (line('all', lambda r: r['packed'] / r['flac'], 2), line('all', lambda r: r['packed'] / r['size']['mirrored, 8 digits'], 2), line('all', lambda r: r['packed dB'])))
    say('\nP3  leaves for every 8 samples, mirrored, two levels: dB, and how many of the 16 instruments and voices reach 67')
    for M in (512, 2048):
        for k in (4, 5, 6, 7, 8): say('    frames of %-5d %d: instruments %s; voices %s; struck %s; %d of 16' % (M, k, *(line(g, lambda r: r['dB']['mirrored', M, M * k // 8, 2]) for g in ('instruments', 'voices', 'struck')), sum(r['dB']['mirrored', M, M * k // 8, 2] >= 67 for r in G[IV])))
    say('\nEach sound: KB as FLAC; bare N = 128 and 256, L = 3: dB; mirrored 256: dB; add for peak dB; exact text, 5 digits, against FLAC')
    for r in R: say('    %-11s %4.0f KB   %5.1f %5.1f   %5.1f   +%4.1f   %.2f x' % (r['name'], r['flac'] / 1000, r['dB']['bare', 256, 128, 3], r['dB']['bare', 512, 256, 3], r['dB']['mirrored', 512, 256, 3], r['crest'], r['size']['exact', 5] / r['flac']))

if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('folder'); p.add_argument('--out'); a = p.parse_args(); os.makedirs(a.folder, exist_ok=True); lines = []
    def say(s): print(s, flush=True); lines.append(s)
    with ThreadPoolExecutor(4) as ex: paths = list(ex.map(lambda s: fetch(a.folder, s[1], s[2]), SOUNDS))
    t0 = time.time()
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(one, [(k, n, q) for (k, n, u), q in zip(SOUNDS, paths)]))
    say('tools/measure-audio.py on %d sounds, sha256 of the sha256s of the samples measured %s' % (len(R), hashlib.sha256(b''.join(r['sha'] for r in R)).hexdigest()))
    report(R, say)
    if a.out: open(a.out, 'w').write('\n'.join(lines) + '\n')
    print('%.0f s' % (time.time() - t0), file=sys.stderr)
