"""sRGB <-> OKLab/OKLCh, WCAG contrast, CVD simulation, OKLab dE.

Used to build the portal's palette by measurement rather than by eye. Every
number that ends up in tokens.css should have come through here.
"""
import math

# ---------- sRGB <-> linear ----------

def _s2l(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def _l2s(c):
    return 12.92 * c if c <= 0.0031308 else 1.055 * (c ** (1 / 2.4)) - 0.055

def hex2rgb(h):
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

def rgb2hex(rgb):
    return '#' + ''.join('%02x' % max(0, min(255, round(c * 255))) for c in rgb)

def in_gamut(rgb, eps=1e-4):
    return all(-eps <= c <= 1 + eps for c in rgb)

# ---------- OKLab ----------

def rgb2oklab(rgb):
    r, g, b = (_s2l(c) for c in rgb)
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l_, m_, s_ = (math.copysign(abs(v) ** (1 / 3), v) for v in (l, m, s))
    return (
        0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
        1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
        0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
    )

def oklab2rgb(lab):
    L, a, b = lab
    l_ = L + 0.3963377774 * a + 0.2158037573 * b
    m_ = L - 0.1055613458 * a - 0.0638541728 * b
    s_ = L - 0.0894841775 * a - 1.2914855480 * b
    l, m, s = (v ** 3 for v in (l_, m_, s_))
    r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    return tuple(_l2s(c) for c in (r, g, bb))

def oklch2oklab(L, C, H):
    h = math.radians(H)
    return (L, C * math.cos(h), C * math.sin(h))

def oklab2oklch(lab):
    L, a, b = lab
    return (L, math.hypot(a, b), math.degrees(math.atan2(b, a)) % 360)

def oklch(L, C, H):
    """OKLCh -> hex, reducing chroma until it fits sRGB (gamut-map by chroma)."""
    lo, hi = 0.0, C
    rgb = oklab2rgb(oklch2oklab(L, C, H))
    if in_gamut(rgb):
        return rgb2hex(rgb)
    for _ in range(40):
        mid = (lo + hi) / 2
        rgb = oklab2rgb(oklch2oklab(L, mid, H))
        if in_gamut(rgb):
            lo = mid
        else:
            hi = mid
    return rgb2hex(oklab2rgb(oklch2oklab(L, lo, H)))

def hex2oklch(h):
    return oklab2oklch(rgb2oklab(hex2rgb(h)))

# ---------- WCAG ----------

def luminance(rgb):
    r, g, b = (_s2l(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

def contrast(a, b):
    la, lb = luminance(hex2rgb(a)), luminance(hex2rgb(b))
    lo, hi = sorted((la, lb))
    return (hi + 0.05) / (lo + 0.05)

# ---------- CVD (Viénot/Brettel/Mollon 1999, as used by most simulators) ----------

_CVD = {
    'protan': ((0.0, 2.02344, -2.52581), 0),
    'deutan': ((1.0, 0.0, 0.0), 1),
    'tritan': ((-0.395913, 0.801109, 0.0), 2),
}

_RGB2LMS = ((17.8824, 43.5161, 4.11935),
            (3.45565, 27.1554, 3.86714),
            (0.0299566, 0.184309, 1.46709))
_LMS2RGB = ((0.0809444479, -0.130504409, 0.116721066),
            (-0.0102485335, 0.0540193266, -0.113614708),
            (-0.000365296938, -0.00412161469, 0.693511405))

def _mul(m, v):
    return tuple(sum(m[i][j] * v[j] for j in range(3)) for i in range(3))

def simulate(h, kind):
    rgb = tuple(_s2l(c) * 255 for c in hex2rgb(h))
    lms = _mul(_RGB2LMS, rgb)
    coef, idx = _CVD[kind]
    lms = list(lms)
    lms[idx] = sum(coef[j] * lms[j] for j in range(3))
    out = _mul(_LMS2RGB, lms)
    return rgb2hex(tuple(_l2s(max(0.0, min(1.0, c / 255))) for c in out))

def de(a, b):
    """OKLab dE, x100 — the scale the dataviz skill's thresholds use."""
    la, lb = rgb2oklab(hex2rgb(a)), rgb2oklab(hex2rgb(b))
    return 100 * math.dist(la, lb)

def worst_cvd(a, b):
    return min(de(simulate(a, k), simulate(b, k)) for k in _CVD)

# ---------- reporting ----------

def row(label, fg, bg, need=4.5):
    c = contrast(fg, bg)
    mark = 'ok  ' if c >= need else 'FAIL'
    return f'{mark} {label:<40} {fg} on {bg}  {c:5.2f}:1  (need {need})'
