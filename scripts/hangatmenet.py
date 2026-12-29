# SPDX-License-Identifier: AGPL-3.0-only
"""A bevezető és a játék lantja közti átmenet mérése a felvett hangból: python scripts/hangatmenet.py hang_44100.raw lant.wav [ettől ma]   (a raw a bevezetoproba.mjs hang kapcsolójából, a wav: afconvert -f WAVE -d LEI16@44100 -c 1 web/public/m/intro/lant.mp3 lant.wav)"""
import re, sys, wave
import numpy as np
R = int(re.search(r'_(\d+)\.raw', sys.argv[1]).group(1)); x = np.fromfile(sys.argv[1], '<i2').astype(np.float32) / 32768; w = wave.open(sys.argv[2]); y = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768; W = w.getframerate()
if W != R: y = np.interp(np.arange(int(len(y) * R / W)) * W / R, np.arange(len(y)), y).astype(np.float32)
CS = np.concatenate([[0], np.cumsum(y.astype(np.float64) ** 2)]); db = lambda a: 20 * np.log10(np.sqrt(np.mean(a * a)) + 1e-6); a = float(sys.argv[3]) if len(sys.argv) > 3 else 60; b = len(x) / R
def illik(t):
    """Hol tart a lant, és mennyire egyetlen lant szól (1 = tisztán az)."""
    s = x[int(t * R):int(t * R) + R * 2]; n = 1 << int(np.ceil(np.log2(len(y) + len(s)))); c = np.fft.irfft(np.fft.rfft(y, n) * np.conj(np.fft.rfft(s, n)), n)[:len(y) - len(s)]; e = np.sqrt(np.maximum(CS[len(s):len(s) + len(c)] - CS[:len(c)], 1e-3)); k = int(np.argmax(c / e)); v = y[k:k + len(s)]; return k / R, float(np.dot(s, v) / (np.linalg.norm(s) * np.linalg.norm(v) + 1e-9))
e = [(i, db(x[int(i * R):int((i + .5) * R)])) for i in np.arange(a, b - .5, .5)]; print('hangerő (dB) fél másodpercenként:', ' '.join(f'{i:.1f}:{v:.0f}' for i, v in e))
r = np.array([db(x[int(i * R):int((i + .1) * R)]) for i in np.arange(a, b - .1, .1)]); cs = r < -55; h = m = 0
for c in cs: h = h + 1 if c else 0; m = max(m, h)
print(f'leghosszabb csend: {m / 10:.1f} mp; legnagyobb ugrás két fél másodperc között: {max(abs(e[i + 1][1] - e[i][1]) for i in range(len(e) - 1)):.1f} dB'); d = np.abs(np.diff(x, 2)); k = d[int(a * R):]; z = np.sort(k)[int(len(k) * .9999)]; print(f'kattanás: legnagyobb éles törés {k.max():.3f}, a 99,99% alatta {z:.3f}, helye {a + k.argmax() / R:.2f} mp')
for t in np.arange(max(a, 0), b - 2.2, 2): p, q = illik(t); print(f'{t:.1f} mp: a lant helye {p:.2f}, eltolás {p - t:.3f}, egyezés {q:.3f}')
