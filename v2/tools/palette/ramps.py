"""Build the portal's ramps and prove them before they go anywhere near CSS.

Twelve steps, Radix's roles, because those roles are what a component actually
asks for:

   1  app background            7  subtle border
   2  raised surface            8  border, hovered
   3  element background        9  SOLID FILL (white text must survive on it)
   4  element, hovered         10  solid fill, hovered
   5  element, pressed         11  low-contrast text on 1-5
   6  element, selected        12  high-contrast text on 1-5
"""
from color import oklch, contrast, hex2oklch, row

# ── the lightness curves ──────────────────────────────────────────────────
#
# Not one curve mirrored. Going down from white a step of equal L is a big
# visible jump; going up from near-black the eye is far more sensitive, so
# the dark ramp starts well above 0 and climbs more slowly, or every surface
# reads as the same black. Tuned separately for that reason.
#
# Step 9 is solved for, not set here: see SOLID below.

L_LIGHT = [0.9925, 0.9830, 0.9670, 0.9520, 0.9370, 0.9180, 0.8930, 0.8450,
           None, None, 0.5120, 0.2420]
L_DARK = [0.1780, 0.2080, 0.2420, 0.2680, 0.2920, 0.3240, 0.3760, 0.4480,
          None, None, 0.7680, 0.9490]

# CHROMA PEAKS AT THE SOLID, NOT IN THE TINTS.
#
# The first attempt ran chroma to full by step 5, which gave a mint green
# (#daffe5) and a sherbet orange for what are supposed to be the quiet
# backgrounds behind a badge. A tint is a hint of the hue, not the hue; the
# saturation belongs on the one step that is meant to be the colour.
C_SHAPE = [0.07, 0.12, 0.20, 0.27, 0.34, 0.42, 0.52, 0.70,
           1.00, 1.00, 0.70, 0.40]

# ── the solid step ────────────────────────────────────────────────────────
#
# A filled button has white on it, so step 9 is not a lightness somebody
# chooses — it is whatever lightness clears 4.5:1 against white, for THIS
# hue. Yellow needs to go much darker than blue to get there, which is why
# a single L for every family is how products end up with one unreadable
# button. Solved per family, and step 10 is one notch darker for the hover.

WHITE_ON_SOLID = 4.6   # a little over 4.5, so rounding cannot drop it under


def solve_solid(hue, chroma, target=WHITE_ON_SOLID):
    """The lightest L at this hue that still carries white text."""
    lo, hi = 0.20, 0.85
    for _ in range(40):
        mid = (lo + hi) / 2
        if contrast(oklch(mid, chroma, hue), '#ffffff') >= target:
            lo = mid
        else:
            hi = mid
    return lo


def ramp(hue, chroma, mode='light'):
    Ls = list(L_LIGHT if mode == 'light' else L_DARK)
    solid = solve_solid(hue, chroma)
    Ls[8] = solid
    Ls[9] = solid - 0.045
    return [oklch(L, chroma * k, hue) for L, k in zip(Ls, C_SHAPE)]


# ── the families ──────────────────────────────────────────────────────────
#
# NEUTRAL IS NOT GREY. A pure grey beside a blue accent reads faintly
# yellow-green by simultaneous contrast, which is why every modern product
# tints its neutral toward its accent. 264 is the accent's own hue; the
# chroma is low enough that nobody would call it blue and high enough that
# the greys sit under the blue rather than fighting it.
HUE_NEUTRAL, C_NEUTRAL = 264, 0.016

# The brand blue, at the hue the product already had: #2f5bd8 is OKLCh
# 0.518 / 0.198 / 265. A refinement, not a rebrand.
HUE_ACCENT, C_ACCENT = 264, 0.180

# Staff purple, likewise from the existing #6b3fa0 (0.432 / 0.153 / 309).
HUE_STAFF, C_STAFF = 307, 0.170

HUE_GOOD, C_GOOD = 152, 0.125
HUE_WARN, C_WARN = 72, 0.140
HUE_BAD, C_BAD = 25, 0.170
HUE_INFO, C_INFO = 232, 0.125

FAMILIES = [
    ('neutral', HUE_NEUTRAL, C_NEUTRAL),
    ('accent', HUE_ACCENT, C_ACCENT),
    ('staff', HUE_STAFF, C_STAFF),
    ('good', HUE_GOOD, C_GOOD),
    ('warn', HUE_WARN, C_WARN),
    ('bad', HUE_BAD, C_BAD),
    ('info', HUE_INFO, C_INFO),
]


def build(mode):
    return {name: ramp(h, c, mode) for name, h, c in FAMILIES}


# ── the control border ────────────────────────────────────────────────────
#
# WCAG 1.4.11 asks 3:1 of the boundary that identifies a control. Step 7 is
# nowhere near that and is not meant to be: it is the hairline between two
# surfaces, and a 3:1 hairline around every card would draw a wireframe.
# Controls get their own token, solved the same way the solid is.

def solve_border(hue, chroma, against, target=3.05):
    lo, hi = 0.20, 0.95
    for _ in range(40):
        mid = (lo + hi) / 2
        if contrast(oklch(mid, chroma, hue), against) >= target:
            lo = mid
        else:
            hi = mid
    return oklch(lo, chroma, hue)


if __name__ == '__main__':
    for mode in ('light', 'dark'):
        r = build(mode)
        n = r['neutral']
        bg = n[0]
        surface = '#ffffff' if mode == 'light' else n[1]
        print(f'\n{"=" * 78}\n  {mode.upper()}   app {bg}   surface {surface}\n{"=" * 78}')
        for name, steps in r.items():
            print(f'  {name:<8}', ' '.join(steps))

        ctrl = (solve_border(HUE_NEUTRAL, C_NEUTRAL, surface) if mode == 'light'
                else solve_border(HUE_NEUTRAL, C_NEUTRAL, surface, 3.05))
        print(f'\n  control border: {ctrl}  ({contrast(ctrl, surface):.2f}:1 on surface)')

        checks = [
            ('body text on surface', n[11], surface, 4.5),
            ('body text on app bg', n[11], bg, 4.5),
            ('soft text on surface', n[10], surface, 4.5),
            ('soft text on app bg', n[10], bg, 4.5),
            ('faint text on surface', n[9] if mode == 'dark' else n[8], surface, 4.5),
            ('hairline on surface', n[6], surface, 1.0),
            ('control border on surface', ctrl, surface, 3.0),
            ('white on accent solid', '#ffffff', r['accent'][8], 4.5),
            ('white on staff solid', '#ffffff', r['staff'][8], 4.5),
            ('white on good solid', '#ffffff', r['good'][8], 4.5),
            ('white on warn solid', '#ffffff', r['warn'][8], 4.5),
            ('white on bad solid', '#ffffff', r['bad'][8], 4.5),
            ('accent text on surface', r['accent'][10], surface, 4.5),
            ('good text on surface', r['good'][10], surface, 4.5),
            ('warn text on surface', r['warn'][10], surface, 4.5),
            ('bad text on surface', r['bad'][10], surface, 4.5),
            ('accent tint vs surface', r['accent'][2], surface, 1.0),
            ('text on accent tint', r['accent'][10], r['accent'][2], 4.5),
            ('text on good tint', r['good'][10], r['good'][2], 4.5),
            ('text on warn tint', r['warn'][10], r['warn'][2], 4.5),
            ('text on bad tint', r['bad'][10], r['bad'][2], 4.5),
            ('text on info tint', r['info'][10], r['info'][2], 4.5),
            ('focus ring vs app bg', r['accent'][8], bg, 3.0),
            ('focus ring vs surface', r['accent'][8], surface, 3.0),
        ]
        print()
        bad = 0
        for label, fg, b, need in checks:
            line = row(label, fg, b, need)
            if line.startswith('FAIL'):
                bad += 1
            print('  ', line)
        print(f'\n  {bad} failing\n')
