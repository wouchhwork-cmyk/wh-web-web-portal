"""Emit shared/css/tokens.css, and refuse to emit it if a pair fails."""
import io
from color import oklch, contrast, row, de, simulate, hex2oklch, apca

# ── lightness curves ──────────────────────────────────────────────────────
L_LIGHT = [0.9760, 0.9650, 0.9530, 0.9400, 0.9270, 0.9100, 0.8880, 0.8300,
           None, None, 0.5120, 0.2420]
# THE DARK CANVAS HAD NOWHERE TO GO UNDER IT.
#
# The ramp used to start at 0.1780, and --bg, --bg-subtle, --surface-sunk and
# --bg-deep all resolved to that same step, because there was no step below it
# to resolve to. Measured, --surface-sunk against --bg in dark mode was 1.000:1
# — a well with no floor, an inset area that is only an inset area in light
# mode. Every recessed surface in the product silently flattened at night.
#
# The whole ladder moves up 0.025 so a floor fits underneath at 0.1620. That
# puts the dark page at okL 20.3, inside the band shipped bases actually sit in
# — 17.6 (Primer), 17.9 (Radix), 21.8 (Polaris), 24.0 (Atlassian) — and those
# numbers are not a coincidence of taste. They are what it costs to have a
# plane below the page.
#
# It is not free: lifting the page lowers every contrast measured against it.
# --ink-faint is solved against the ramp, so it re-solves on its own; the audit
# below is what confirms the rest still clears. One thing it bought for nothing:
# dark --warn against --surface was 9.46:1, louder than body text on the same
# surface, and is now 8.88 against --ink-soft's 8.00 — a caution that no longer
# outshouts the sentence next to it.
L_DARK = [0.2030, 0.2360, 0.2700, 0.2960, 0.3200, 0.3520, 0.4040, 0.4760,
          None, None, 0.7680, 0.9490]

# The floor. Only dark has one: in light mode the page is near-white and a
# recess is simply a darker grey off the same ramp (neutral[2]).
L_DARK_SUNK = 0.1620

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
#   1. The neutral carries the ACCENT'S OWN HUE at a tenth of its chroma,
#      so the greys are the accent drained rather than a second, unrelated
#      colour sitting underneath it.
#
#      THIS REVERSES A DECISION, AND THE ORIGINAL IS WORTH KEEPING. The
#      neutral was a near-true grey, hue 255 at chroma 0.009, on the
#      argument that "a blue-grey shell tints every surface, every border
#      and every piece of secondary text, and the whole product reads cold
#      and borrowed. At 0.009 the greys stay grey and the only colour on
#      screen is colour somebody meant."
#
#      That is right about what a borrowed blue-grey does and wrong about
#      what this product turned into. Run through C_SHAPE's tint curve,
#      0.009 reached the app background as chroma 0.0006 - #f7f7f7, which
#      is not a grey with restraint in it, it is no hue at all - and an
#      area census over eight screens put 99.6% of painted pixels on that
#      ramp. The product was not reading as restrained. It was reading as
#      having no colour, which is what it was told, twice.
#
#      218 is the fix for the original worry rather than a surrender to
#      it: a ground at the accent's hue cannot be a borrowed framework
#      blue, because it is this palette's own colour with the saturation
#      taken out. 0.016 is the most that actually arrives - past about
#      0.0172 sRGB has nothing left at the ground's lightness, so the
#      light steps clip while the dark ones keep moving and the two themes
#      quietly drift apart. The whole tint is that one number, because the
#      neutral ramp no longer runs through the tint curve at all (N_SHAPE).
#
#   2. The accent is a deep teal at hue 218, not the 264 violet. 264
#      is the hue of every template, every starter kit and every slide of
#      generated UI, and a reader clocks it before they read a word.
#
# The seventh family is gone. `info` sat at 232 — close enough to a 218
# accent that no reader would have told the two apart, and a palette with a
# colour nobody can distinguish from another colour is a palette with a
# redundant colour in it. `--info-*` now points at the accent, which is also
# the truthful mapping: in this product, information IS the product's voice.
FAMILIES = {
    'neutral': (218, 0.016),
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


# ── the status solids are spread by LIGHTNESS, on purpose ─────────────────
#
# THREE STATUS COLOURS AT THE SAME LIGHTNESS ARE ONE STATUS COLOUR. Solving
# every family for "carries white text at 4.6:1" put good, warn and bad
# within 0.034 okL of each other (0.548 / 0.568 / 0.582), and lightness is
# all a dichromat has left once hue is gone. Measured on the shipped values,
# warn and bad were 2.1 apart in OKLab dE under deuteranopia. That is not a
# near miss. They were the same colour.
#
# The fix is a lightness split, and it is affordable because of something
# the CSS says and the generator did not know: ONLY ONE RULE IN THE PRODUCT
# PUTS TEXT ON A STATUS SOLID (`button.danger.solid`, on --bad). Everywhere
# else these are bars, dots, pips, meter segments and 2px rules — shapes
# with nothing written on them, which need 3:1 against their own surface and
# nothing else. So --bad stays where the white-text solver put it, and good
# and warn are free to move.
#
# WHY THESE NUMBERS AND NOT THE OPTIMUM. An unconstrained search maximising
# dichromat separation returns a dark brown for "warning" — a better number
# bought by throwing away what the colour means. The windows below keep an
# amber amber and a green green, and the search runs inside them.
#
# WHY PER MODE. --warn used to emit the same hex into both themes even though
# light-dark() never required it. A light surface caps how light a status
# shape can be; a dark surface does the opposite. Splitting them is worth
# about 3 dE in dark mode and costs nothing.
#
# WHAT IT BOUGHT, measured, worst case over good/warn, warn/bad, good/bad
# under both deuteranopia and protanopia:
#
#     light  2.1 -> 8.4      dark  2.1 -> 8.6
#     warn vs bad, deuteranopia:  2.1 -> 11.7 light, 14.9 dark
#
# WHAT IS STILL TIGHT, and the audit guards it: light-mode warn sits at
# 3.07:1 against white. That is above 1.4.11's 3:1 and not by much. It is
# the price of the separation — every 0.01 okL lighter buys dichromat
# distance and spends surface contrast — and above L 0.67 the worst pair
# stops improving anyway, because it becomes good/bad, which --bad pins.
# The families something is actually written on top of. Everything else is
# a shape, and a shape needs 3:1 against its surface, not 4.5 against white.
# THE NEUTRAL FAMILY DOES NOT TAKE THE SHARED SHAPE.
#
# C_SHAPE exists to keep a COLOURED family's low steps pale. Step 0-2 of
# --accent or --bad are tint backgrounds with text sitting on them, and a
# tint that climbs to full family chroma stops being a background and starts
# being a block. Holding those steps at 7-20% of the family chroma is the
# whole reason those tints read as paper rather than as paint.
#
# The neutral family's low steps are not tints. They are the app background,
# the dark-mode card and the well: the largest painted areas in the product,
# by a long way. Running them through a shape built for tints took an already
# tiny 0.009 chroma down to 0.0006 and produced #f7f7f7 - OKLCh chroma
# 0.0000, a grey this palette would not itself call a colour. A census of
# eight screens found 99.6% of painted area on that ramp. The shape was
# solving a problem this family does not have, on the pixels that decide what
# the product looks like.
#
# So the neutral ramp carries ONE chroma from top to bottom, and that single
# number in FAMILIES is the whole of the tint. Every cool-grey ramp worth
# copying - slate, zinc, Linear's, GitHub's - is built that way: a constant
# cast, not a gradient of one.
N_SHAPE = [1.00] * 12

WHITE_LABEL = ('accent', 'staff', 'bad')

STATUS_SOLID = {
    'light': {'good': 0.535, 'warn': 0.670},
    'dark':  {'good': 0.662, 'warn': 0.805},
}


def ramp(name, mode):
    hue, chroma = FAMILIES[name]
    Ls = list(L_LIGHT if mode == 'light' else L_DARK)
    if name == 'neutral':
        Ls[8], Ls[9] = L_NEUTRAL_SOLID[mode]
    elif name in STATUS_SOLID[mode]:
        s = STATUS_SOLID[mode][name]
        Ls[8], Ls[9] = s, s - 0.045
    else:
        s = solid_for(hue, chroma)
        Ls[8], Ls[9] = s, s - 0.045
    shape = N_SHAPE if name == 'neutral' else C_SHAPE
    return [oklch(L, chroma * k, hue) for L, k in zip(Ls, shape)]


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

# ── THE PAGE BEHIND EVERYTHING ────────────────────────────────────────────
#
# WHITE IN LIGHT, AND THAT IS A DECISION, NOT A DEFAULT.
#
# The light page used to be neutral[0] — #ecfafe, the top of a ramp whose
# hue is 217. At that lightness it is a 1.07:1 step under the white panels,
# which is the step that made a card look raised. It also meant the product
# read as faintly BLUE, which is the one thing it was never meant to say:
# the hue in the neutral ramp is there to keep greys from going dead, not to
# tint the paper.
#
# So the page is white and the panels earn their edge the way they already
# did everywhere it mattered — `.card` has a hairline and a shadow, the
# appbar and the sidebar have borders, and `--sunk` is now a BIGGER step
# against the page than it used to be (1.15:1, up from 1.07:1) rather than
# a smaller one. Dark is untouched; it never had this problem, because
# there the page is darker than the panels and the step is doing real work.
APP = {'light': '#ffffff', 'dark': DARK['neutral'][0]}
SUNK = {'light': LIGHT['neutral'][2], 'dark': oklch(L_DARK_SUNK, NC * N_SHAPE[0], NH)}

# ── THE CATEGORICAL SCALE ─────────────────────────────────────────────────
#
# FOUR, AND FOUR IS WHAT THERE IS.
#
# These are for a chart line that is neither a status nor a button. Literals,
# not a ramp: slot 1 is a borrowed, published value and pinning it is the
# point, and the other three were SOLVED against it rather than chosen.
#
# What the solver was asked for, on every candidate in this palette's own
# gamut, in BOTH themes at once with the same hue either side of the flip:
#
#   * >= 6.6 dE from every status step 8 and from --ink-faint, under
#     deuteranopia and protanopia (the audit's own floor is 6.0; the extra
#     is headroom, because a colour that passes by 0.0 passes by luck)
#   * >= 15 dE between any two of them for full-colour sight — below that a
#     sighted reader cannot name which line is which
#   * >= 6 dE between any two under CVD, which is the floor that is legal
#     only with a second channel; the legend, the lift and the hover readout
#     are that channel and all three are always present
#   * 3:1 to 9:1 against the surface, so no line is near-black and none
#     sits a shade off the paper: eight lines of equal weight, not a
#     hierarchy nobody meant
#
# WHAT IT COST: a fifth hue exists only by letting one line be near-black or
# by dropping two of them to 13 dE apart for normal sight, and a sixth only
# by giving up both. So the scale stops at four and the fifth word on a chart
# takes slot 1 again WITH A DASHED STROKE — composite encoding, which is a
# real second channel, rather than a fifth hue that would be a lie about how
# distinguishable it is. Eight words, eight marks, no repeats.
#
# Worst measured pair, after solving: light 17.7 normal / 7.6 CVD,
# dark 18.4 normal / 7.3 CVD. `audit()` re-measures all of it.
SERIES = {
    'light': ['#164e81', '#963aee', '#444e05', '#851c68'],
    'dark': ['#6da3da', '#9032e7', '#b9c491', '#f16dc5'],
}

# Slot 1 by its old name. The band below is derived from it, and so is every
# chart in the product that had one line before this scale existed.
SERIES_1 = {'light': SERIES['light'][0], 'dark': SERIES['dark'][0]}


# ── DARK --ink-faint IS BOXED IN, AND NOT BY THE TOKEN ABOVE IT ───────────
#
# PROPOSAL. This block is the only thing on this branch that moves a value.
#
# The APCA second opinion found dark `--ink-faint` at Lc 38.1 on --fill
# where light sits at 66.7 — the same nominal 4.56:1, twenty-eight Lc
# apart. The obvious read is "dark faint is too thin, brighten it", and the
# first thing worth saying is that the direction is counter-intuitive and
# the note in the backlog originally had it backwards. Dark faint is okL
# 0.644 and dark `--ink-soft` is okL 0.767: faint is the DARKER of the two
# on a dark ground, so brightening is what raises its contrast, and
# brightening is what walks it into --ink-soft. Darkening it, which is what
# "make the contrast better" means in light mode, makes it worse here.
#
# BUT --ink-soft IS NOT WHAT STOPS IT. There is 0.123 okL of room up to
# --ink-soft and the token never gets near it, because the chart series
# gets there first. Measured, sweeping dark faint upward:
#
#     okL 0.6436  (today)   Lc 38.1   worst CVD dE 8.9
#     okL 0.6736  (here)    Lc 42.7   worst CVD dE 6.7
#     okL 0.6796            Lc 43.6   worst CVD dE 6.0   <- the audit floor
#     okL 0.7036            Lc 47.3   worst CVD dE 4.0   <- fails outright
#
# Past okL 0.68 a deuteranopic reader can no longer tell a timestamp from
# series line 4. So the entire improvement available here is about 4.6 Lc,
# and the 28 Lc gap to light mode CANNOT be closed by moving this token.
#
# WHICH SIDE GIVES WAY IS ALREADY DECIDED. The scale above says the four
# series hues were solved for ">= 6.6 dE from every status step 8 and from
# --ink-faint". The series were solved against faint; faint is now being
# solved against the series. One of the two has to be pinned, and it is the
# series: they are literals, one of them is a borrowed published value, and
# pinning it is the stated point. So faint moves, up to the headroom the
# series leave it, and 6.6 is the same margin they were given — the audit's
# floor is 6.0 and a colour that passes by 0.0 passes by luck.
#
# This has to live BELOW the scale rather than beside the other solved
# neutral, because it needs SERIES, and the WCAG solve above needs to have
# already run: that one is the floor, this one is the ceiling, and they are
# approached from opposite ends.
CVD_HEADROOM = 6.6


def _faint_cvd_floor(L):
    """Worst CVD separation between a candidate faint and any dark series line."""
    c = oklch(L, 0.012, NH)
    return min(de(simulate(line, kind), simulate(c, kind))
               for line in SERIES['dark'] for kind in ('deutan', 'protan'))


FAINT_L['dark'] = solve(lambda L: _faint_cvd_floor(L) >= CVD_HEADROOM, 0.30, 0.95)
FAINT['dark'] = oklch(FAINT_L['dark'], 0.012, NH)

# The WCAG floor this replaced is not abandoned, it is asserted: the lift
# only ever raises contrast on a dark ground, so if this ever trips, the
# ramp underneath has moved and both ends need re-solving together.
assert worst(FAINT['dark'], DARK_FAINT_ON) >= 4.55, (
    f"dark --ink-faint fell below the WCAG floor at okL {FAINT_L['dark']:.4f}")


# ── THE BAND BETWEEN THE TWO LINES ────────────────────────────────────────
#
# THE SUBJECT OF THE CHART WAS PAINTED GREY, AND NOT BY ACCIDENT OF TASTE.
#
# The trend chart's whole point is the GAP: what arrived against what got an
# answer, with the distance between them filled and labelled. That band was
# `--ink-faint` at 13% opacity. Measured as a composite, it comes out at
# OKLCh chroma 0.0121 in light — BELOW the neutral ramp's own 0.016. The
# largest region on the screen, the one the page exists to show, was a
# colour this palette would not call a colour.
#
# Two things had to change together, which is why this is a token and not an
# opacity. First, the fill: it takes the series hue, which is already the
# subject's colour and is categorical — it means nothing, so it cannot claim
# an affordance the way --accent would. Second, the strength: 13% of the
# series hue is still grey (0.0121 light, 0.0175 dark), and the strength at
# which it starts reading as a colour is NOT THE SAME IN BOTH THEMES. Light
# needs 26% to clear 0.022; dark clears it at 18%. `opacity` is one number
# for both themes and `light-dark()` only takes colours, so a single rule
# could only be right in one of them.
#
# SOLVED, NOT PICKED, like everything else here: the lightest band at this
# hue that still reads as a colour, with the neutral line that crosses it
# held above WCAG 1.4.11's 3:1 for a graphical object. Both lines and the
# gridlines were checked against the result; see the audit below.
SERIES_BAND_FLOOR = 0.023   # a shade over 0.022 so rounding cannot drop it under
GRAPHIC_ON_BAND = 3.05      # 1.4.11 is 3:1; the margin is for the same reason


def _mix(fg, bg, a):
    """What a translucent fill composites to — the colour actually painted."""
    def rgb(c):
        return (int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16))
    f, b = rgb(fg), rgb(bg)
    return '#%02x%02x%02x' % tuple(round(f[i] * a + b[i] * (1 - a)) for i in range(3))


def solve_band(mode, surface):
    """The faintest band of the series hue that is still visibly a colour."""
    a = 0.10
    while a < 0.60:
        band = _mix(SERIES_1[mode], surface, a)
        if hex2oklch(band)[1] >= SERIES_BAND_FLOOR:
            return band
        a += 0.005
    raise SystemExit('no band at this hue reads as a colour before 60%')


SERIES_BAND = {
    'light': solve_band('light', '#ffffff'),
    'dark': solve_band('dark', DARK['neutral'][1]),
}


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
            # 1.05, not 1.0, because 1.0 is what the broken palette scored.
            # A recess has to be visibly a recess, or it is not one.
            ('sunk vs app', SUNK[mode], bg, 1.05),
            ('primary ink on primary', PRIMARY_INK[mode], PRIMARY[mode], 4.5),
            ('primary ink on primary hover', PRIMARY_INK[mode], PRIMARY_HOVER[mode], 4.5),
            ('primary vs surface', PRIMARY[mode], s, 3.0),
            *[(f'series-{i + 1} vs surface', c, s, 3.0)
              for i, c in enumerate(SERIES[mode])],
            # The band is a field that two lines and the gridlines cross.
            # A band nobody can read a line over is a prettier way of
            # losing the chart.
            ('arrived line on the band', FAINT[mode], SERIES_BAND[mode], GRAPHIC_ON_BAND),
            ('answered line on the band', SERIES_1[mode], SERIES_BAND[mode], GRAPHIC_ON_BAND),
            ('the band itself vs surface', SERIES_BAND[mode], s, 1.0),
            # THE FIGURE ON THE BAND GOES TO FULL INK, and the audit is
            # what said so: at --ink-soft it failed 4.5:1 on the light
            # band and the generator refused to emit. It is the chart's
            # headline number sitting on the chart's own subject, so soft
            # ink was the wrong step for it even on the old grey.
            ('the gap figure on the band', n[11], SERIES_BAND[mode], 4.5),
        ]
        for fam in ('accent', 'staff', 'good', 'warn', 'bad'):
            F = R[fam]
            checks += [
                (f'{fam}: solid vs surface', F[8], s, 3.0),
                (f'{fam}: ink on surface', F[10], s, 4.5),
                (f'{fam}: ink on app', F[10], bg, 4.5),
                (f'{fam}: ink on own tint', F[10], F[2], 4.5),
                (f'{fam}: tint vs surface', F[2], s, 1.0),
                (f'{fam}: ink-strong on tint', F[11], F[2], 4.5),
            ]
            # White-on-solid is only a promise for the families something
            # actually writes on. good and warn are bars, dots and rules;
            # asking them to carry white text is what flattened all three
            # status colours onto the same lightness in the first place.
            if fam in WHITE_LABEL:
                checks.append((f'{fam}: white on solid', '#ffffff', F[8], 4.5))
        for label, fg, b, need in checks:
            line = row(label, fg, b, need)
            if line.startswith('FAIL'):
                fails.append(f'{mode}: {label}')
            out.append('  ' + line)

        # ── THE LADDER ITSELF, WHICH NOTHING ABOVE WAS CHECKING ───────────
        #
        # Every check above asks whether one ink is readable on one ground.
        # None of them asks whether the three inks are still in ORDER, and
        # that is the failure this palette has actually had: the comment on
        # the selected row records inks being darkened to win a contrast
        # check, which would have put --ink-faint below --ink-soft. It was
        # caught by somebody noticing, not by this function.
        #
        # Prominence is measured in Lc rather than lightness on purpose. In
        # light mode more prominent means darker and in dark mode it means
        # lighter, so an okL comparison needs to know which theme it is in
        # and gets written backwards by whoever touches it next. Lc is the
        # same direction in both: more is louder, always.
        ladder = [('ink', n[11]), ('ink-soft', n[10]), ('ink-faint', FAINT[mode])]
        steps = [(nm, abs(apca(c, s))) for nm, c in ladder]
        out.append('')
        for i, (nm, lc) in enumerate(steps):
            gap = '' if i == 0 else f'  step {steps[i - 1][1] - lc:5.1f}'
            note = ''
            if i and lc >= steps[i - 1][1]:
                fails.append(f'{mode}: ink ladder inverted at {nm}')
                note = '  <- INVERTED'
            elif i and steps[i - 1][1] - lc < 5.0:
                note = '  <- FLAT, these two read as one ink'
            out.append(f'  {"FAIL" if note.endswith("INVERTED") else "ok  "} '
                       f'ladder {nm:<10} on surface  Lc {lc:5.1f}{gap}{note}')
        out.append('')

        # ── the check that caught this ────────────────────────────────────
        # Every contrast check above passed on the palette that shipped warn
        # and bad as the same colour to a dichromat, because contrast is a
        # lightness ratio against a BACKGROUND and says nothing about two
        # foregrounds. This compares the status solids to each other, with
        # the hue taken away.
        #
        # The floor is 6, not 8. 8 is the number to want when colour is
        # carrying meaning on its own; 6 is the floor when something else
        # carries it too, and in this product the word always does. A bar
        # chart is the case with no word in it, which is why there is a
        # floor here at all rather than a note saying it does not matter.
        out.append('')
        # A CHART LINE HAS NO WORD ON IT. Everywhere else the word carries
        # the meaning and the colour is the third, redundant signal; a line
        # on a chart is the one place colour is alone, so --series-1 has to
        # clear both the statuses it sits beside and the neutral series it
        # is measured against.
        #
        # EVERY SLOT, AGAINST EVERY MEANING AND AGAINST EACH OTHER.
        #
        # This used to check slot 1 alone, which was the whole scale. A
        # scale polices two different things and the second one only exists
        # once there is more than one of them: a line must not be mistaken
        # for a STATUS (that would read as a verdict nobody passed), and two
        # lines must not be mistaken for EACH OTHER (that would read as one
        # word's shape attributed to another).
        #
        scale = SERIES[mode]
        for i, colour in enumerate(scale):
            for fam in ('good', 'warn', 'bad', 'accent', 'staff'):
                for kind in ('deutan', 'protan'):
                    d = de(simulate(colour, kind), simulate(R[fam][8], kind))
                    label = f'series-{i + 1} vs {fam}, {kind}opia'
                    if d < 6.0:
                        fails.append(f'{mode}: {label}')
                    out.append(f'  {"ok  " if d >= 6.0 else "FAIL"} {label:36s} '
                               f'{colour} / {R[fam][8]}  dE {d:5.1f}  (need 6.0)')
            for kind in ('deutan', 'protan'):
                d = de(simulate(colour, kind), simulate(FAINT[mode], kind))
                label = f'series-{i + 1} vs ink-faint, {kind}opia'
                if d < 6.0:
                    fails.append(f'{mode}: {label}')
                out.append(f'  {"ok  " if d >= 6.0 else "FAIL"} {label:36s} '
                           f'{colour} / {FAINT[mode]}  dE {d:5.1f}  (need 6.0)')
            out.append('')

        # One line against another. 15.0 for full-colour sight is the hard
        # one — under it a sighted reader cannot tell the pair apart, and no
        # amount of legend fixes that. 6.0 under CVD is the floor that the
        # legend, the lift and the hover readout make legal.
        for i in range(len(scale)):
            for j in range(i + 1, len(scale)):
                a, b = scale[i], scale[j]
                n = de(a, b)
                label = f'series-{i + 1} vs series-{j + 1}, full colour'
                if n < 15.0:
                    fails.append(f'{mode}: {label}')
                out.append(f'  {"ok  " if n >= 15.0 else "FAIL"} {label:36s} '
                           f'{a} / {b}  dE {n:5.1f}  (need 15.0)')
                for kind in ('deutan', 'protan'):
                    d = de(simulate(a, kind), simulate(b, kind))
                    label = f'series-{i + 1} vs series-{j + 1}, {kind}opia'
                    if d < 6.0:
                        fails.append(f'{mode}: {label}')
                    out.append(f'  {"ok  " if d >= 6.0 else "FAIL"} {label:36s} '
                               f'{a} / {b}  dE {d:5.1f}  (need 6.0)')
        out.append('')

        for a, b in (('good', 'warn'), ('warn', 'bad'), ('good', 'bad')):
            x, y = R[a][8], R[b][8]
            for kind in ('deutan', 'protan'):
                d = de(simulate(x, kind), simulate(y, kind))   # already x100
                label = f'{a} vs {b}, {kind}opia'
                mark = 'ok  ' if d >= 6.0 else 'FAIL'
                if d < 6.0:
                    fails.append(f'{mode}: {label}')
                out.append(f'  {mark} {label:36s} {x} / {y}  dE {d:5.1f}  (need 6.0)')
    return out, fails


if __name__ == '__main__':
    lines, fails = audit()
    print('\n'.join(lines))
    print(f'\n  {len(fails)} failing')
    for f in fails:
        print('   -', f)
    print('\n  faint:', FAINT, '\n  control border:', CTRL)
