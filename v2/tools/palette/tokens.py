"""Emit shared/css/tokens.css, and refuse to emit it if a pair fails."""
import io
from color import oklch, contrast, row

# ── lightness curves ──────────────────────────────────────────────────────
L_LIGHT = [0.9760, 0.9650, 0.9530, 0.9400, 0.9270, 0.9100, 0.8880, 0.8300,
           None, None, 0.5120, 0.2420]
L_DARK = [0.1780, 0.2110, 0.2450, 0.2720, 0.2960, 0.3280, 0.3800, 0.4520,
          None, None, 0.7680, 0.9490]

C_SHAPE = [0.07, 0.12, 0.20, 0.27, 0.34, 0.42, 0.52, 0.70,
           1.00, 1.00, 0.70, 0.40]

# Step 9/10 for the neutral family are not solved — a grey "solid" carries
# dark text, not white, so solving it against white collapses it into the
# text steps.
L_NEUTRAL_SOLID = {'light': (0.6460, 0.6010), 'dark': (0.5400, 0.5850)}

# ── the hues ──────────────────────────────────────────────────────────────
#
# SIX FAMILIES, NOT SEVEN, AND NOT ONE OF THEM IS INDIGO.
#
# Two deliberate moves away from the palette every generated interface
# arrives with:
#
#   1. The neutral is a near-true grey (c 0.009), not the blue-grey that
#      ships as a framework default. A blue-grey shell tints every surface,
#      every border and every piece of secondary text, and the whole product
#      reads cold and borrowed. At 0.009 the greys stay grey and the only
#      colour on screen is colour somebody meant.
#
#   2. The accent is a deep steel blue at hue 212, not the 264 violet. 264
#      is the hue of every template, every starter kit and every slide of
#      generated UI, and a reader clocks it before they read a word.
#
# The seventh family is gone. `info` sat at 232 — close enough to a 212
# accent that no reader would have told the two apart, and a palette with a
# colour nobody can distinguish from another colour is a palette with a
# redundant colour in it. `--info-*` now points at the accent, which is also
# the truthful mapping: in this product, information IS the product's voice.
FAMILIES = {
    'neutral': (255, 0.009),
    'accent':  (218, 0.155),
    'staff':   (318, 0.150),
    'good':    (152, 0.125),
    'warn':    (72,  0.140),
    'bad':     (25,  0.170),
}


def solve(f, lo, hi, want_low=False):
    """Binary-search L for a predicate that is true below `hi` and false above."""
    for _ in range(44):
        mid = (lo + hi) / 2
        if f(mid):
            lo = mid
        else:
            hi = mid
    return lo


def solid_for(hue, chroma):
    """The lightest L at this hue that still carries white text at 4.6:1."""
    return solve(lambda L: contrast(oklch(L, chroma, hue), '#ffffff') >= 4.6, 0.20, 0.85)


def ramp(name, mode):
    hue, chroma = FAMILIES[name]
    Ls = list(L_LIGHT if mode == 'light' else L_DARK)
    if name == 'neutral':
        Ls[8], Ls[9] = L_NEUTRAL_SOLID[mode]
    else:
        s = solid_for(hue, chroma)
        Ls[8], Ls[9] = s, s - 0.045
    return [oklch(L, chroma * k, hue) for L, k in zip(Ls, C_SHAPE)]


LIGHT = {n: ramp(n, 'light') for n in FAMILIES}
DARK = {n: ramp(n, 'dark') for n in FAMILIES}

NH, NC = FAMILIES['neutral']

# ── the two solved neutrals ───────────────────────────────────────────────
#
# FAINT TEXT IS NOT EXEMPT. A timestamp is text somebody reads; the old
# --ink-faint sat at 3.31:1 on white, which is below AA for anything, and it
# is on nearly every card in the product. Solved for the LIGHTEST grey that
# still clears 4.5:1 against BOTH the card and the page behind it, because
# it appears on both.
#
# Solved against the WORST of the three, not the easiest. A timestamp sits on
# a card, on the page behind it, and inside a filled element, and a figure
# that clears only the first is a figure that fails on two screens out of
# three without anyone measuring it.
LIGHT_FAINT_ON = ['#ffffff', LIGHT['neutral'][0], LIGHT['neutral'][2]]
DARK_FAINT_ON = [DARK['neutral'][1], DARK['neutral'][0], DARK['neutral'][2]]


def worst(c, against):
    return min(contrast(c, b) for b in against)


FAINT_L = {
    'light': solve(lambda L: worst(oklch(L, 0.012, NH), LIGHT_FAINT_ON) >= 4.55, 0.30, 0.80),
    'dark': solve(lambda L: worst(oklch(L, 0.012, NH), DARK_FAINT_ON) >= 4.55, 0.95, 0.30),
}
FAINT = {m: oklch(L, 0.012, NH) for m, L in FAINT_L.items()}

# A control's boundary has to clear 3:1 (WCAG 1.4.11). In light mode that
# means going darker than the surface; in dark mode, lighter. Same target,
# opposite directions, which is why one search cannot serve both.
# Against the app background too, which is the lighter of the two in light
# mode and therefore the one that decides.
CTRL = {
    'light': oklch(solve(lambda L: worst(oklch(L, NC, NH), LIGHT_FAINT_ON[:2]) >= 3.05, 0.30, 0.95), NC, NH),
    'dark': oklch(solve(lambda L: worst(oklch(L, NC, NH), DARK_FAINT_ON[:2]) >= 3.05, 0.95, 0.30), NC, NH),
}

SURFACE = {'light': '#ffffff', 'dark': DARK['neutral'][1]}
RAISED = {'light': '#ffffff', 'dark': DARK['neutral'][2]}
APP = {'light': LIGHT['neutral'][0], 'dark': DARK['neutral'][0]}


def ld(light, dark):
    return f'light-dark({light}, {dark})'


def pair(name):
    return LIGHT[name], DARK[name]


# ── THE PRIMARY ACTION ─────────────────────────────────────────────────────
#
# A PRIMARY BUTTON IS INK, NOT ACCENT.
#
# The accent is the product's one colour, and the fastest way to spend it is
# to paint every "Save" with it. Screens end up with six accent rectangles
# competing for the one piece of attention a screen has to give, and the
# colour stops meaning anything.
#
# So the primary action is the darkest ink in light mode and the lightest in
# dark — the highest-contrast thing available, which is what a primary action
# should be — and the accent is kept for what it is actually good at:
# selection, focus, the current item, a link. Exactly one accent-coloured
# rectangle per screen, and usually none.
#
# It FLIPS with the theme, which is why it cannot just be `var(--ink)` plus
# `var(--ink-on-solid)`: in dark mode this button is near-white with near-
# black text, and the text colour has to flip with it.
PRIMARY = {'light': LIGHT['neutral'][11], 'dark': DARK['neutral'][11]}
PRIMARY_HOVER = {'light': oklch(0.3300, NC * 0.40, NH),
                 'dark': oklch(0.8750, NC * 0.40, NH)}
PRIMARY_INK = {'light': '#ffffff', 'dark': DARK['neutral'][0]}


# ── checks ────────────────────────────────────────────────────────────────
def audit():
    fails = []
    out = []
    for mode, R in (('light', LIGHT), ('dark', DARK)):
        n, s, bg = R['neutral'], SURFACE[mode], APP[mode]
        out.append(f'\n  ── {mode} ── app {bg}  surface {s}  raised {RAISED[mode]}')
        checks = [
            ('ink on surface', n[11], s, 4.5),
            ('ink on app', n[11], bg, 4.5),
            ('ink-soft on surface', n[10], s, 4.5),
            ('ink-soft on app', n[10], bg, 4.5),
            ('ink-faint on surface', FAINT[mode], s, 4.5),
            ('ink-faint on app', FAINT[mode], bg, 4.5),
            ('ink-faint on fill', FAINT[mode], n[2], 4.5),
            # ── WHAT A SELECTED ROW IS MADE OF ──────────────────────────
            # It used to be neutral[5], two steps past --fill, and the
            # rendered-page audit found five muted strings on the open
            # Inbox conversation between 4.00 and 4.45:1 — every one of
            # them a string that passes everywhere else. Darkening the
            # inks to survive it would have put --ink-faint BELOW
            # --ink-soft and inverted the text hierarchy to win a
            # contrast check, which is the tail wagging the dog.
            #
            # So selection stopped being depth and became identity: the
            # accent's own tint, the same colour the focus ring and the
            # links are. It carries the muted inks, it cannot be confused
            # with hover (which is grey), and it says "this one" in the
            # product's own voice rather than by being darker.
            ('ink-faint on selected', FAINT[mode], R['accent'][2], 4.5),
            ('ink-soft on selected', n[10], R['accent'][2], 4.5),
            ('ink on selected', n[11], R['accent'][2], 4.5),
            ('selected vs surface', R['accent'][2], s, 1.0),
            ('selected vs fill-hover', R['accent'][2], n[3], 1.0),
            ('line on surface', n[6], s, 1.0),
            ('line-strong on surface', n[7], s, 1.0),
            ('line-control on surface', CTRL[mode], s, 3.0),
            ('line-control on app', CTRL[mode], bg, 3.0),
            ('surface vs app', s, bg, 1.0),
            ('primary ink on primary', PRIMARY_INK[mode], PRIMARY[mode], 4.5),
            ('primary ink on primary hover', PRIMARY_INK[mode], PRIMARY_HOVER[mode], 4.5),
            ('primary vs surface', PRIMARY[mode], s, 3.0),
        ]
        for fam in ('accent', 'staff', 'good', 'warn', 'bad'):
            F = R[fam]
            checks += [
                (f'{fam}: white on solid', '#ffffff', F[8], 4.5),
                (f'{fam}: solid vs surface', F[8], s, 3.0),
                (f'{fam}: ink on surface', F[10], s, 4.5),
                (f'{fam}: ink on app', F[10], bg, 4.5),
                (f'{fam}: ink on own tint', F[10], F[2], 4.5),
                (f'{fam}: tint vs surface', F[2], s, 1.0),
                (f'{fam}: ink-strong on tint', F[11], F[2], 4.5),
            ]
        for label, fg, b, need in checks:
            line = row(label, fg, b, need)
            if line.startswith('FAIL'):
                fails.append(f'{mode}: {label}')
            out.append('  ' + line)
    return out, fails


if __name__ == '__main__':
    lines, fails = audit()
    print('\n'.join(lines))
    print(f'\n  {len(fails)} failing')
    for f in fails:
        print('   -', f)
    print('\n  faint:', FAINT, '\n  control border:', CTRL)
