# SPDX-License-Identifier: AGPL-3.0-only
"""A Junicode változó betűjéből latin részlet: python scripts/junicode_vago.py JunicodeVF-Roman.woff2 web/src/betu/junicode-latin.woff2 (fonttools, brotli). Forrás: github.com/psb1558/Junicode-font v2.226, OFL 1.1, fenntartott név nincs."""
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
be, ki = sys.argv[1:3]
f = TTFont(be); f = instancer.instantiateVariableFont(f, {'wdth': 100, 'ENLA': 0, 'wght': (400, 700)})
if 'gvar' in f:
    v = f['gvar'].variations
    for g in f.getGlyphOrder():
        if g not in v: v[g] = []
o = subset.Options(); o.layout_features = ['kern', 'liga', 'lnum', 'onum', 'tnum', 'pnum', 'smcp', 'mark', 'mkmk', 'ccmp', 'locl', 'calt']; o.name_IDs = ['*']
s = subset.Subsetter(o); s.populate(unicodes=list(range(0x20, 0x180)) + [0x218, 0x219, 0x21a, 0x21b] + list(range(0x2010, 0x2027)) + [0x2030, 0x2039, 0x203a, 0x2044, 0x20ac, 0x2190, 0x2191, 0x2192, 0x2193, 0x2212]); s.subset(f)
f.flavor = 'woff2'; f.save(ki)
