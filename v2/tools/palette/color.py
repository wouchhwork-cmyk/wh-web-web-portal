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

# ---------- APCA 0.1.9 G-4g: a SECOND OPINION, never the judge ----------
#
# WCAG 2.2 is the only normative contrast metric there is. WCAG 3.0 is a
# Working Draft whose contrast requirement literally reads "@@[contrast
# measure to be determined]", and APCA's own documentation calls itself
# beta. So this does not replace `contrast()` and it is never allowed to
# let a pair through that WCAG fails — it only ever tightens.
#
# WHY BOTHER, THEN: the two metrics disagree most where this product is
# least examined. Measured on a grey ramp, WCAG 4.5:1 earns Lc 71.6 on
# white but only Lc 32.4 on a #111111 background — the same nominal pass,
# less than half the predicted perceptual contrast. Light-on-dark pairs can
# clear 4.5:1 and still be thin. That is the dark theme, and nothing in
# this file was checking for it.
#
# The W3C has an open issue on exactly this (w3c/wcag#695, open since 2019)
# saying WCAG 2 "greatly overstates the contrast of dark colors". It is
# acknowledged and arithmetically demonstrable, but NOT experimentally
# settled, and the same source notes WCAG 2 also falsely FAILS some
# light-on-dark pairs. Hence: a second opinion, reported beside the first.
#
# DO NOT read Lc as a WCAG equivalent. There is no fixed conversion — the
# two coincide only near a #DBDBDB background. On white, Lc 60 is 3.28:1,
# which is an AA FAIL for body text, and APCA's own font matrix makes Lc 60
# a 24px level. The widely-copied "Lc 60 = AA" is wrong on a white page,
# and this product's light page is white.
_APCA = dict(
    trc=2.4, rco=0.2126729, gco=0.7151522, bco=0.0721750,
    norm_bg=0.56, norm_txt=0.57, rev_txt=0.62, rev_bg=0.65,
    blk_thrs=0.022, blk_clmp=1.414, scale=1.14, offset=0.027,
    dy_min=0.0005, lo_clip=0.1,
)

def _apca_y(h):
    """Screen luminance with APCA's soft black clamp."""
    k = _APCA
    # hex2rgb already returns 0-1, so there is no /255 here. APCA is
    # published against 8-bit input; the sRGB values are the same numbers.
    r, g, b = hex2rgb(h)
    y = (k['rco'] * r ** k['trc']
         + k['gco'] * g ** k['trc']
         + k['bco'] * b ** k['trc'])
    return y if y >= k['blk_thrs'] else y + (k['blk_thrs'] - y) ** k['blk_clmp']

def apca(fg, bg):
    """Lightness contrast Lc. Positive = dark text on light; negative = reverse.

    Validated against the published demonstrator: black on white returns
    106.0407 and white on black -107.8847."""
    k = _APCA
    ytxt, ybg = _apca_y(fg), _apca_y(bg)
    if abs(ybg - ytxt) < k['dy_min']:
        return 0.0
    if ybg > ytxt:                                     # dark text, light ground
        sapc = (ybg ** k['norm_bg'] - ytxt ** k['norm_txt']) * k['scale']
        out = 0.0 if sapc < k['lo_clip'] else sapc - k['offset']
    else:                                              # light text, dark ground
        sapc = (ybg ** k['rev_bg'] - ytxt ** k['rev_txt']) * k['scale']
        out = 0.0 if sapc > -k['lo_clip'] else sapc + k['offset']
    return out * 100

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
    """One audited pair, judged by WCAG and second-guessed by APCA.

    WCAG decides pass/fail — it is the normative metric and the only one
    this build gates on. Lc is printed beside it, and a pair that clears
    WCAG while reading thin is marked rather than failed:

        thin   Lc 60-75  below APCA's 16px body level
        THIN   Lc < 60   below its 24px level

    WCAG 4.5:1 buys Lc 71.6 on white and Lc 32.4 on a near-black ground, so
    a mark is an invitation to look, not a defect — see the note above
    `apca()` for why this is a second opinion and not a judge.

    ONLY TEXT PAIRS ARE SECOND-GUESSED, and `need` is how this function
    knows which those are: 4.5 is the WCAG threshold for body text, while
    3.0 is a UI component or graphical object under 1.4.11 and anything
    below that is one surface told apart from another.

    Marking the rest produced 77 flags on the first run, nearly all of them
    meaningless — "surface vs app" at 1.00:1 scored Lc 0.0 and was duly
    called THIN. APCA predicts the readability of TEXT; a hairline, a chart
    band and a selected-row tint are not text, and an indiscriminate gate
    is worse than none because it teaches everybody to scroll past it."""
    c = contrast(fg, bg)
    lc = abs(apca(fg, bg))
    mark = 'ok  ' if c >= need else 'FAIL'
    thin = ''
    if c >= need and need >= 4.5:
        if lc < 60:
            thin = '  THIN'
        elif lc < 75:
            thin = '  thin'
    return (f'{mark} {label:<40} {fg} on {bg}  {c:5.2f}:1  (need {need})'
            f'  Lc {lc:5.1f}{thin}')
