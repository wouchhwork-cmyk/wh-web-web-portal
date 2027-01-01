"""Write shared/css/tokens.css from the measured ramps. Refuses on a failure."""
import io
import os
import sys

# NO BYTECODE. Apple's system python does not write .pyc beside the source; it
# writes to ~/Library/Caches/com.apple.python/<absolute path>/, which no amount
# of deleting __pycache__ or `git checkout` will touch. Restore tokens.py from
# a backup and the cache entry recorded against that same mtime-second stays
# valid, so `import tokens` serves the OLD ramp while the file on disk, the
# editor and `git status` all agree it is the new one. That cost an hour: the
# generator refused to emit, naming a band solved from a neutral that existed
# nowhere on disk. A palette generator is run by hand a few times a day and
# saves nothing measurable by caching itself.
sys.dont_write_bytecode = True

from tokens import (LIGHT, DARK, FAINT, CTRL, SURFACE, RAISED, APP, SUNK,
                    PRIMARY, PRIMARY_HOVER, PRIMARY_INK, SERIES, SERIES_BAND,
                    audit)

lines, fails = audit()
if fails:
    print('\n'.join(lines))
    sys.exit('refusing to emit: ' + ', '.join(fails))


def ld(l, d):
    return f'light-dark({l}, {d})'


def ramp_block(name):
    out = []
    for i in range(12):
        out.append(f'  --{name}-{i + 1}: {ld(LIGHT[name][i], DARK[name][i])};')
    return '\n'.join(out)


HEAD = '''/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  TOKENS — the only file in the product that is allowed to name a colour,
 *  a size, a duration or a shadow.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * EVERY VALUE HERE WAS MEASURED, NOT PICKED. The ramps are generated in
 * OKLCh — a space where a step of equal lightness looks like an equal step,
 * which plain HSL does not give you — and then every pair a component can
 * actually produce is run through WCAG contrast before the file is written.
 * The generator refuses to emit if one fails, which is why there is no
 * "mostly accessible" state for this palette to drift into.
 *
 * The one that mattered: the old faint ink sat at 3.31:1 on white. It is on
 * nearly every card in the product — timestamps, counts, "nobody has it" —
 * and it was below AA everywhere it appeared. The replacement is solved for
 * the LIGHTEST grey that still clears 4.5:1 against the card, the page
 * behind the card, and the filled element it also lands in.
 *
 * ─── light-dark(), NOT TWO BLOCKS ──────────────────────────────────────────
 *
 * Every colour is `light-dark(a, b)` and `color-scheme` decides which half
 * applies. Two advantages over a duplicated `@media (prefers-color-scheme)`
 * block, and both are about things going wrong rather than about elegance:
 * a token cannot exist in one theme and not the other, and the two halves of
 * a decision sit on one line where they can be read against each other.
 *
 * DARK IS NOT AN INVERSION. Going down from white, a step of equal lightness
 * is a big visible jump; going up from near-black, the eye is far more
 * sensitive. The two ramps therefore have different lightness curves, and
 * the dark one starts well above black — an app background of #000 makes
 * every surface above it read as the same hole.
 *
 * ─── WHAT IS NOT HERE ──────────────────────────────────────────────────────
 *
 * No component ever names a ramp step. Steps are the raw material; the
 * semantic names below them (--ink, --line, --surface) are the vocabulary,
 * and a component that reaches past them for `--neutral-7` has just made
 * itself impossible to retheme. The ramps are exposed only because the
 * semantic layer is built from them and because a chart occasionally needs
 * a scale rather than a role.
 */

:root {
  /*
   * THE SWITCH. `light dark` means "follow the system"; the two overrides
   * below are what the theme control writes. Setting `color-scheme` rather
   * than a class also fixes the form controls, the scrollbars and the
   * caret, which a class cannot reach.
   */
  color-scheme: light dark;
}

:root[data-theme='light'] { color-scheme: light; }
:root[data-theme='dark'] { color-scheme: dark; }

:root {
'''

TAIL = '''
}
'''


def section(title, rule=None):
    bar = '═' * max(4, 70 - len(title))
    s = f'\n  /* ── {title} {bar[:70 - len(title)]} */\n'
    return s


out = [HEAD]

out.append('  /* ═══ THE RAMPS ═══ 1 app bg · 2 raised · 3 element · 4 hover ·\n'
           '     5 active · 6 selected · 7 hairline · 8 border · 9 SOLID ·\n'
           '     10 solid hover · 11 soft ink · 12 strong ink */\n')
for name in ('neutral', 'accent', 'staff', 'good', 'warn', 'bad'):
    out.append(f'\n  /* {name} */\n' + ramp_block(name) + '\n')

out.append(f'''
  /* ═══ SURFACES ═══
     Four planes, and no component invents a fifth. A page sits on --bg, the
     things on it sit on --surface, anything that floats over them sits on
     --surface-raised, and a well pressed into a card is --surface-sunk. */
  --bg: {ld(APP['light'], APP['dark'])};
  --bg-subtle: {ld(LIGHT['neutral'][1], SUNK['dark'])};
  --surface: {ld(SURFACE['light'], SURFACE['dark'])};
  --surface-raised: {ld(RAISED['light'], RAISED['dark'])};
  --surface-sunk: {ld(SUNK['light'], SUNK['dark'])};

  /* ═══ THE DEEP PLANE ═══
   *
   * One step below the canvas, for the band a screen uses when one thing on
   * it is the point. It is the only surface that goes DOWN from the page
   * rather than up from it: a feature that recedes reads as the ground the
   * figures are set into, where the same feature raised would read as one
   * more card among the cards.
   *
   * IT IS THE SAME VALUE AS --surface-sunk TODAY, AND THAT IS A FAULT, NOT
   * A SAVING. Two names for one colour means the plane below the page and
   * the well pressed into a card are indistinguishable, so a screen using
   * both has one depth where it meant two. The fix is headroom, and the
   * dark canvas does not currently have any: at okL 15.0 there is almost
   * nothing left underneath it, which is why this plane could only be put
   * 1.0 lightness points below the page. Shipped bases sit at 17.6
   * (Primer), 17.9 (Radix), 21.8 (Polaris), 24.0 (Atlassian) precisely so
   * that a plane like this one has somewhere to go. Raising the canvas is a
   * separate, measured change; naming the fault here so it is not mistaken
   * for an economy. */
  --bg-deep: {ld(SUNK['light'], SUNK['dark'])};

  /* The quiet fills an element uses for its own states. */
  --fill: {ld(LIGHT['neutral'][2], DARK['neutral'][2])};
  --fill-hover: {ld(LIGHT['neutral'][3], DARK['neutral'][3])};
  --fill-active: {ld(LIGHT['neutral'][4], DARK['neutral'][4])};
  /* SELECTION IS IDENTITY, NOT DEPTH. This was neutral[5] — two steps
   * darker than --fill — and the rendered-page audit caught five muted
   * strings sitting on it below AA in the open Inbox conversation. The
   * accent's own tint carries every ink the product writes, cannot be
   * mistaken for the grey of hover, and says "this one" in the same
   * colour as the focus ring and the links. See tokens.py's audit. */
  --fill-selected: {ld(LIGHT['accent'][2], DARK['accent'][2])};

  /* ═══ LINES ═══
     --line is a hairline between two planes and is not meant to be seen so
     much as felt. --line-control is the boundary that TELLS somebody a
     control is a control, and WCAG 1.4.11 asks 3:1 of it; it is solved
     against both the card and the page, because inputs sit on both.

     "NOT MEANT TO BE SEEN" IS NOT THE SAME AS "NOT VISIBLE", AND THE SHEET
     HAD DRIFTED PAST THAT LINE. The hand-edited values these replace
     measured 1.25:1 in light and 1.17:1 in dark against their own surface.
     Every system that publishes its primitives sits higher: Primer ships
     1.43:1 light and 1.92:1 dark, and the honest band across the shipped
     systems is 1.4–1.9. A divider at 1.17:1 is not restrained, it is
     absent — which is most of why the dark screens read as undifferentiated
     slabs no matter how the content above them is arranged.

     THE OTHER HALF OF THAT FIX IS TO DRAW FEWER OF THEM. Polaris reserves
     divider lines for data and index tables and says so twice; Linear
     pruned dividers as a headline change because they had "quietly
     proliferated". Both are solving the same problem from the other end:
     a line strong enough to do its job is only tolerable if it is rare.
     Raising these values without also retiring the decorative rules would
     make the product look MORE ruled-off, not less. They go together.

     Borders are exempt from 1.4.11 — they are decorative separators, and
     the Understanding document is explicit that a graphic whose
     information is already in visible text does not need 3:1. The one
     exception is an edge that is the ONLY thing identifying a control,
     which is what --line-control is for. */
  --line: {ld(LIGHT['neutral'][6], DARK['neutral'][6])};
  --line-strong: {ld(LIGHT['neutral'][7], DARK['neutral'][7])};
  --line-control: {ld(CTRL['light'], CTRL['dark'])};

  /* ═══ INK ═══ */
  --ink: {ld(LIGHT['neutral'][11], DARK['neutral'][11])};
  --ink-soft: {ld(LIGHT['neutral'][10], DARK['neutral'][10])};
  --ink-faint: {ld(FAINT['light'], FAINT['dark'])};
  /* On a solid fill. White in both themes, because the solids are solved to
     carry white in both themes. */
  --ink-on-solid: #ffffff;

  /* ═══ THE PRIMARY ACTION ═══
     Ink, not accent. The highest-contrast rectangle available, so the one
     button that matters wins on contrast rather than on hue — which leaves
     the accent free to mean "this is the one you are looking at" instead of
     "this is a button". It inverts with the theme, text and all. */
  --primary: {ld(PRIMARY['light'], PRIMARY['dark'])};
  --primary-hover: {ld(PRIMARY_HOVER['light'], PRIMARY_HOVER['dark'])};
  --primary-ink: {ld(PRIMARY_INK['light'], PRIMARY_INK['dark'])};

  /* ═══ THE TOOLTIP PLANE ═══
     Inverted in light mode, RAISED in dark. A tooltip has to read as "not
     part of the page", and in light mode the loudest way to say that is to
     go dark. Applying the same inversion in dark mode would put a white
     card over a dark screen — a flare at the exact moment somebody is
     reading a definition. Dark mode instead goes two steps lighter than the
     surface, which is the same message in the only direction left. */
  --tip-bg: {ld(LIGHT['neutral'][11], DARK['neutral'][4])};
  --tip-ink: {ld('#ffffff', DARK['neutral'][11])};
''')

for fam, label in (('accent', 'ACCENT — the product'),
                   ('good', 'GOOD'), ('warn', 'WARN'),
                   ('bad', 'BAD')):
    L, D = LIGHT[fam], DARK[fam]
    out.append(f'''
  /* ═══ {label} ═══ */
  --{fam}: {ld(L[8], D[8])};
  --{fam}-hover: {ld(L[9], D[9])};
  --{fam}-ink: {ld(L[10], D[10])};
  --{fam}-ink-strong: {ld(L[11], D[11])};
  --{fam}-bg: {ld(L[2], D[2])};
  --{fam}-bg-hover: {ld(L[3], D[3])};
  --{fam}-line: {ld(L[6], D[6])};
  --{fam}-line-strong: {ld(L[7], D[7])};''')

out.append('''

  /* ═══ TYPE ═══
     ONE FAMILY, AND THE PLATFORM'S OWN. A webfont is a request that can be
     slow, can fail, and shifts every line of text when it lands; the system
     stack is already excellent on every platform this runs on, and the
     craft that makes it look designed is in the scale and the tracking
     below, not in the name of the font.

     The feature settings are the part people forget: `cv11` gives Inter and
     the newer system faces a single-storey a... and more usefully `ss01`
     and `cv05` disambiguate 1/l/I, which matters on a screen full of
     counts and handles. Harmless where the face does not have them. */
  --font: ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI Variable Text',
          'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  --mono: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace;

  /* THE DISPLAY FACE IS THE SAME FACE, OPTICALLY SIZED.
   *
   * This was a serif for one commit, and the serif was wrong. Not badly
   * drawn — wrong for what this is. A serif headline over a data table
   * reads as publishing: Substack, Medium, a press site. Every product
   * this one is measured against — Linear, Stripe, Vercel, Attio, Raycast,
   * Monzo, Notion — sets its display type in a grotesk, and they are not
   * all following each other by accident. A tool looks engineered; an
   * article looks written. Linear ships a serif (Tiempos Headline) and
   * uses it on marketing pages only, never in the product, which is the
   * same conclusion reached from the other end.
   *
   * So the second voice is not a second FAMILY, it is a second CUT. SF Pro
   * and Segoe UI Variable both ship real display opticals — tighter
   * spacing, finer joins, shorter ascenders — and the browser picks them
   * when the stack names the display variant and the size is large enough.
   * What does the rest of the work is the tracking below: a grotesk set at
   * 62px needs about -0.04em to look drawn rather than typed, and that one
   * number is most of the difference between this and a heading. */
  --font-display: ui-sans-serif, -apple-system, BlinkMacSystemFont,
                  'Segoe UI Variable Display', 'Segoe UI', Inter, Roboto,
                  'Helvetica Neue', Arial, sans-serif;

  /* A MAJOR-THIRD SCALE, FLATTENED AT THE BOTTOM. A pure 1.25 ratio puts a
     gap between 13 and 16 that an interface has no use for, so the small
     end steps by 1px: an interface spends most of its life between 12 and
     15, and that is where the fine control is needed. */
  --text-2xs: 10px;
  --text-xs: 11px;
  --text-sm: 12px;
  --text-md: 13px;
  --text-base: 14px;
  --text-lg: 15px;
  --text-xl: 17px;
  --text-2xl: 20px;
  --text-3xl: 24px;
  --text-4xl: 30px;
  --text-5xl: 38px;

  /* ABOVE THE INTERFACE SCALE, THE SCALE STOPS BEING A RATIO.
   *
   * 14 to 17 to 20 is a ratio because those sizes are read in sequence on
   * the same screen and the steps have to feel even. A figure that is the
   * whole answer is not in sequence with anything — it is the thing the
   * page is for — so these are chosen for how they sit in a column rather
   * than derived from the step below. They are only ever set in the
   * display cut, where the tracking below keeps a figure this large from
   * reading as a browser heading. */
  --text-6xl: 48px;
  --text-7xl: 62px;
  --text-8xl: 80px;

  /* TRACKING GOES NEGATIVE AS SIZE GOES UP. Type drawn for body sizes looks
     loose when it is set large; every display face compensates optically
     and a UI face has to be told. This is the single change that most makes
     a heading look typeset rather than typed.

     IT IS BANDED BY SIZE, NOT ONE NUMBER INHERITED EVERYWHERE. Reading the
     shipped CSS of two products built for this density: Linear bands it 0
     at 12px, -0.010 to -0.015em across 13-15px, -0.012em for 17-24px
     titles and -0.022em from 32px up; Geist runs -2% at 14-20px, -4% at
     24-32px and -6% above 40px, with LABEL AND COPY TRACKED AT ZERO. The
     values below are that scheme, and --track-normal at -0.011em is
     Linear's own figure for 15px body. */
  --track-display: -0.042em;
  --track-tight: -0.03em;
  --track-snug: -0.018em;
  --track-normal: -0.011em;
  --track-wide: 0.02em;
  --track-caps: 0.06em;

  /*
   * A BARE NUMBER IN A line-height MEANS OFF-SCALE, which is the point of
   * having snapped the twenty-eight that were exactly on it.
   *
   * These five existed and the sheets mostly wrote digits instead, so a
   * reader could not tell a 1.5 that is `--leading-normal` from a 1.45 that
   * is nobody's decision. Every exact match is a token now; what is left as
   * a number is the genuine off-scale list — 1.08, 1.15, 1.22, 1.25, 1.32,
   * 1.4, 1.45 and 1.55, twenty-six places choosing eight leadings between
   * `snug` and `loose`. Each is a visual judgement and snapping them would
   * change how the product reads, so they are left alone and left VISIBLE.
   *
   * `css.mjs` checks sizes and colours against their scales and does not
   * check this one, which is why it went unnoticed for so long.
   */
  --leading-none: 1;
  --leading-tight: 1.2;
  --leading-snug: 1.35;
  --leading-normal: 1.5;
  --leading-loose: 1.65;

  --weight-normal: 400;
  --weight-medium: 500;
  --weight-semi: 560;
  --weight-bold: 650;

  /* ═══ SPACE ═══ 4px base. Everything is a multiple, so nothing lands
     half a pixel off a neighbour that was eyeballed. */
  --space-1: 2px;
  --space-2: 4px;
  --space-3: 6px;
  --space-4: 8px;
  --space-5: 10px;
  --space-6: 12px;
  --space-7: 14px;
  --space-8: 16px;
  --space-9: 20px;
  --space-10: 24px;
  --space-11: 32px;
  --space-12: 40px;
  --space-13: 48px;
  --space-14: 64px;

  /* ═══ RADII ═══
     THE NESTED-RADIUS RULE: an inner radius is the outer one minus the gap
     between them, or the corners run at different curvatures and the inside
     of the card looks slightly wrong in a way nobody can name. */
  /* TIGHTENED ONE STEP THROUGHOUT. A 10px radius on a 32px control is a
     lozenge; the tools this is measured against sit at 4–8px on controls
     and 8–12px on panels, and the smaller curve is most of why their
     edges look cut rather than moulded.

     THE RESULTING RAMP IS THE ONE THE EVIDENCE CONVERGES ON. Geist puts
     controls at 6 and surfaces at 8, with its floating materials at 12 and
     fullscreen at 16; Primer ships 3/6/12. Read across eleven published
     systems the spread runs from Carbon's near-zero to Material's 12–28,
     and the deciding factor is control height: at 28–36px rows anything
     above 6px starts to eat the content box and reads as consumer
     software. So --radius-md is the control default, --radius-lg is a
     card, --radius-xl is anything that floats.

     TWO SHAPES NEVER MOVE WITH THE REST. A checkbox stays at --radius-xs
     and never goes round, or it reads as a radio — Radix states exactly
     that reason and Base Web hard-codes it to zero. And a badge or a
     button keeps its own radius when it is nested inside something else:
     radius steps DOWN to show containment for SURFACES, but for a shaped
     element it is identity, and the two systems must not be mixed. */
  --radius-xs: 3px;
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-xl: 12px;
  --radius-2xl: 16px;
  --radius-full: 999px;

  /* ═══ TARGETS ═══
     THE SMALLEST THING A POINTER IS ASKED TO HIT. WCAG 2.2 SC 2.5.8 sets
     this at 24×24 CSS pixels at level AA, and it is a token rather than a
     number typed into controls.css because it is the kind of constant that
     gets rounded down to "about right" by whoever is next in the file.

     It is NOT the icon size. A 16px glyph in a 24px box is the normal case:
     the mark stays the size that reads well beside 13–14px text, and the
     area that responds is bigger than the mark. Nothing about this token is
     visible. */
  --target-min: 24px;

  /* ═══ SCRIM ═══
     THE DARK BETWEEN A PAGE AND THE THING IN FRONT OF IT. Dark in both
     themes, on purpose: a light scrim over a dark page does not read as
     "behind glass", it reads as a second page.

     There were five of these written five different ways — `rgb(10 11 13 /
     .55)`, `rgb(10 11 13 / .45)`, two `color-mix(in srgb, #0b1220 ...)` at
     55% and 42%, and a `color-mix(in oklab, var(--neutral-12) 32%)` — which
     means the modal, the command bar, the opened post, the view-as panel
     and the mobile drawer each dimmed the page by a different amount. The
     difference was never a decision; it was five people reaching for a
     plausible number.

     Three steps, and which one you want is a question about coverage, not
     taste. FULL is for something that takes the whole screen and expects
     your attention: a modal, the command bar, a post opened to be read.
     SOFT is for a panel that covers part of the screen and leaves the rest
     legible underneath: the mobile drawer, the view-as sheet.

     LABEL IS NOT ABOUT COVERAGE AT ALL, which is why it is darker than the
     one that covers an entire page. It sits behind the two small pills on
     a media tile — the format on the left, the count on the right — and
     those sit on a photograph a customer chose. We do not get to pick that
     backdrop, so the only safe assumption is the worst one. Measured, white
     on FULL over a pure-white photograph is 4.36:1, which is under the
     floor; at .70 the same worst case is 7.56:1, over a mid grey 13.6:1 and
     over a dark photograph 20:1. Nothing else uses it: a scrim this strong
     over a whole page would be a blackout. */
  --scrim: rgb(10 11 13 / .55);
  --scrim-soft: rgb(10 11 13 / .38);
  --scrim-label: rgb(10 11 13 / .70);

  /* ═══ ELEVATION ═══
     A BORDER FIRST, A SHADOW SECOND. The modern look is a hairline that
     does the separating and a shadow so soft it only says "this is above
     that" — two layers, a tight dark one for the contact edge and a wide
     soft one for the ambient fall.

     IN DARK MODE A SHADOW IS ALMOST INVISIBLE, because there is nothing
     darker than the background to cast onto. Depth there comes from the
     surface getting LIGHTER as it rises, which is why --surface-raised is
     a step up in dark and identical to --surface in light. The shadows are
     kept and deepened anyway, for the contact edge. */
  --shadow-xs: 0 1px 2px light-dark(rgb(15 18 25 / .05), rgb(0 0 0 / .32));
  --shadow-sm:
    0 1px 2px light-dark(rgb(15 18 25 / .06), rgb(0 0 0 / .34)),
    0 1px 1px light-dark(rgb(15 18 25 / .04), rgb(0 0 0 / .22));
  --shadow-md:
    0 2px 4px light-dark(rgb(15 18 25 / .05), rgb(0 0 0 / .36)),
    0 4px 12px light-dark(rgb(15 18 25 / .07), rgb(0 0 0 / .30));
  --shadow-lg:
    0 2px 4px light-dark(rgb(15 18 25 / .04), rgb(0 0 0 / .38)),
    0 8px 24px light-dark(rgb(15 18 25 / .09), rgb(0 0 0 / .40));
  --shadow-xl:
    0 4px 8px light-dark(rgb(15 18 25 / .05), rgb(0 0 0 / .44)),
    0 16px 48px light-dark(rgb(15 18 25 / .13), rgb(0 0 0 / .52));

  /* ═══ MOTION ═══
     FAST ENOUGH NOT TO BE A DELAY. Anything a pointer triggers has to be
     under ~120ms or it feels like the machine is thinking; anything that
     moves a large surface needs longer or it looks like a jump cut.

     The curves matter more than the numbers. `--ease-out` is the workhorse:
     things that ENTER should decelerate, because that is how a thing that
     has arrived behaves. Nothing in this product uses a bounce. */
  /* THE ONE THE POINTER CAUSES IS NOT FAST. IT IS ZERO.
   *
   * This is the single largest difference between an interface that feels
   * built and one that feels like a web page, and it is not a curve or a
   * number — it is a distinction. State the POINTER causes arrives on the
   * same frame as the pointer: hover, active, press. State the SYSTEM
   * causes is allowed to take time, because the person did not ask for it
   * and a thing that appears without warning is harder to read than a
   * thing that arrives.
   *
   * Reading Linear's shipped stylesheet: `transition-duration: 0s` is set
   * explicitly on 27 of their 207 hover rules, and their highlight token
   * fades IN over 0ms and OUT over 150ms. Instant arrival, unhurried
   * departure. A row that lights up 70ms after the cursor reaches it is a
   * row that trails the cursor, and nobody can say why the app feels slow
   * — they only know that it does.
   *
   * The asymmetry needs two declarations, not one. The base rule carries
   * the fade OUT; the :hover rule overrides the duration to zero for the
   * way IN. */
  --dur-pointer: 0ms;
  --dur-instant: 70ms;
  --dur-fast: 110ms;
  --dur-base: 160ms;
  --dur-slow: 240ms;
  --dur-slower: 340ms;

  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  --ease-in: cubic-bezier(0.7, 0, 0.84, 0);

  /* ═══ LAYERS ═══
     Named, so nobody ever writes z-index: 9999 again. */
  --z-base: 0;
  --z-sticky: 20;
  --z-appbar: 40;
  --z-drawer: 60;
  --z-dropdown: 80;
  --z-modal: 100;
  --z-toast: 120;
  --z-tooltip: 140;

  /* ═══ FRAME ═══ */
  --appbar-h: 52px;
  --side-w: 240px;
  --side-w-narrow: 56px;
  /*
   * THE RAIL IS A STEP BACK FROM THE PAGE IN LIGHT AND LEVEL WITH IT IN DARK.
   *
   * In light mode a nav one step darker than the canvas reads as the frame
   * around the work. Doing the same in dark makes it read as RAISED — a
   * lighter plane means "nearer" there — so it would float in front of the
   * cards it is meant to sit behind. In dark the rail is the same plane as
   * the page and the border alone separates them.
   *
   * DERIVED, BECAUSE IT WAS A LITERAL AND A LITERAL CANNOT FOLLOW. This
   * was light-dark(#f3f3f5, #111112), hand-written, and it drifted twice.
   * It stopped matching the paragraph above it — #111112 against a page at
   * #161717 is not "the same plane", it is a step below — and when the
   * neutral ramp took the accent's hue the rail stayed the only dead grey
   * on the screen, 240px wide down the side of every page. Written as
   * neutral[1] and neutral[0] it is now the sentence above, in code.
   */
  --side-bg: @SIDE_BG@;

  /* Control heights, one system for every control in the product. */
  --control-xs: 24px;
  --control-sm: 28px;
  --control-md: 32px;
  --control-lg: 40px;
  /* HOW WIDE A LINE OF PROSE IS ALLOWED TO GET, AND `ch` IS A LIAR.
   *
   * This was 72ch, written to mean "about seventy-two characters", which is
   * the top of the band every typographer gives for a single column. It did
   * not mean that. Measured in the product's own font against real English
   * prose rather than an alphabet:
   *
   *     size    1ch      avg prose char    72ch    characters it holds
   *     12px   7.41px        5.53px        533px          96
   *     13px   7.97px        5.93px        574px          97
   *     14px   8.52px        6.33px        613px          97
   *     15px   9.06px        6.72px        653px          97
   *
   * `ch` is the advance of the digit ZERO, and in a proportional UI sans a
   * zero is about 1.35x the width of the average letter in running text —
   * English is mostly e, t, a, o, i, n, and every one of those is narrower.
   * So a `72ch` column holds ninety-seven characters at every size, which is
   * a third past the point where the eye starts losing the beginning of the
   * next line on the way back.
   *
   * The ratio is almost exactly constant across the scale, which is what
   * makes it safe to fix with one number.
   *
   * THIS COMMENT USED TO SAY "56ch holds about 75 characters, the top of
   * the 45-75 band". MEASURED AGAINST THE ACTUAL FONT BINARY, it does not:
   * `ch` is the advance of the ZERO, and in SF Pro that is 0.6064em while
   * the average character in English running text is 0.4116em. So one `ch`
   * is 1.473 running characters and 56ch holds about EIGHTY-TWO, which is
   * above the band rather than at the top of it. Every implementation of
   * the measure rule that reaches for `Nch` overshoots by about 45%, and
   * this one did too.
   *
   * THE VALUE STAYS ANYWAY, AND THE REASON IS THE BAND, NOT THE ARITHMETIC.
   * 45-75 is a print heuristic. The screen evidence splits: Dyson (2004)
   * found 55 characters per line beat 100 on COMPREHENSION while longer
   * lines were read FASTER, and concluded that further study was needed —
   * not that a range was optimal. Narrowing this token to 51ch to satisfy
   * a rule that weak would make every one-line note in a working tool
   * read like a pull quote, which is the thing the original decision was
   * protecting against and is still right about. What was wrong was the
   * arithmetic in the sentence, so the sentence is what changes.
   *
   * ONE MEASURE IS SEVERAL PIXEL WIDTHS, AND THAT IS THE TOKEN WORKING.
   * `ch` is the element's OWN zero, so this resolves to 423px at 12px,
   * 458 at 13, 493 at 14, 529 at 15 — and 553 at 15 semibold, because a
   * 650-weight zero is 4.6% wider than a 400-weight one. Six numbers on
   * one screen, all of them the same number of characters. Anybody
   * measuring the rendered page sees six measures and reaches for a pixel
   * value to "fix" it; that is how `.lede` and `.standfirst` ended up with
   * a hand-typed `54ch` and `.qrow-main p` with `62ch`, three literals
   * two characters either side of the token they were avoiding. */
  --measure: 56ch;

  /* How wide a control is allowed to get.
   *
   * A SETTINGS SELECT IS NOT A BANNER. Two 1,090px-wide dropdowns reading
   * "Europe/London" is what a form looks like when nothing caps it, and the
   * only thing that width communicates is that nobody decided. These are the
   * two decisions: a value you pick or type on one line, and a box you write
   * prose into. Anything that genuinely needs the whole column asks for it
   * by name (`.field.wide`). */
  --field-w: 30rem;
  --field-prose-w: 44rem;
  --focus-ring: 2px;
}
''')

out.append("""
/*
 * ═══ THE STAFF CONSOLE ═══════════════════════════════════════════════════
 *
 * Staff act across every business, so the console must never be mistaken
 * for one business's portal. It remaps the accent family wholesale rather
 * than overriding a handful of rules, which means every control, chip,
 * link and focus ring in the product turns purple without any of them
 * knowing that staff exist.
 */
[data-portal='staff'] {
""")
for i in range(12):
    out.append(f'  --accent-{i + 1}: var(--staff-{i + 1});\n')
out.append("""  --accent: var(--staff-9);
  --accent-hover: var(--staff-10);
  --accent-ink: var(--staff-11);
  --accent-ink-strong: var(--staff-12);
  --accent-bg: var(--staff-3);
  --accent-bg-hover: var(--staff-4);
  --accent-line: var(--staff-7);
  --accent-line-strong: var(--staff-8);
}

/*
 * ═══ MOOD, THE PRODUCT'S MOST-USED ENCODING ══════════════════════════════
 *
 * Every signal row, every post, every day of the week. These are FILLS, not
 * text: contrast against the surface is 3.2–7.6, which is right for a mark
 * and short of the 4.5 a label needs. Legends and values stay in the text
 * inks with a swatch beside them.
 *
 * MEASURED IN OKLab WITH CVD SIMULATED, because hue is the first thing to
 * collapse for the one man in twelve who cannot separate red from green,
 * and mood is encoded in exactly that axis. When hue goes, LIGHTNESS is the
 * only channel left carrying a difference, which is why all three trios
 * below run monotonically from happy (lightest) through neutral to unhappy.
 *
 *   light    happy/neutral  16.5 normal · 16.4 worst CVD
 *            happy/unhappy  28.2 normal ·  7.1 worst CVD
 *            neutral/unhappy 23.9 normal ·  7.0 worst CVD
 *
 *   dark     happy/neutral  18.4 normal · 10.3 worst CVD
 *            happy/unhappy  32.1 normal · 15.4 worst CVD
 *            neutral/unhappy 17.5 normal · 10.6 worst CVD
 *
 * The light trio is the one the product shipped with and its figures came
 * from a different CVD model; the dark trio was searched for here, against
 * the dark surface, and comes out better on the worst pair. Both clear the
 * 15 normal-vision floor on every pair, which is the one that cannot be
 * bought off with a legend. SECONDARY ENCODING IS STILL NOT OPTIONAL: a
 * legend with the counts, and a texture rather than a fourth hue for
 * "could not tell".
 */
:root {
  --mood-happy: light-dark(#3d9466, #4ac777);
  --mood-neutral: light-dark(#5d5d5d, #8f9299);
  --mood-unhappy: light-dark(#e24135, #c34f4b);

  /* ── A CHART LINE THAT IS NOT A STATUS AND NOT A BUTTON ──────────────

     Both trend charts drew their subject line in --accent. The accent
     means "you can press this" everywhere else here, so spending it on a
     chart line costs twice: the line claims an affordance it has not got,
     and it competes with the status marks beside it for the same
     pre-attentive channel. So the subject takes a CATEGORICAL colour — a
     hue that means nothing in this product — and the series it is read
     against stays neutral ink, because neither is its peer: "Arrived" is
     the whole "Answered" is part of, and "Industry" is a published
     reference, not a reading we took.

     Measured as OKLab dE x100 under Vienot-Brettel-Mollon
     (normal / deuteranopia / protanopia):

              was: --accent vs --ink-faint   now: --series-1 vs --ink-faint
       light        9.3 /  6.3 /  6.7             14.7 / 14.7 / 12.7
       dark        11.5 /  9.3 /  5.5             11.5 / 11.5 / 12.1

     The light value is the published slot 1 of the dual-mode sequence in
     the colour research. The dark one is that hue (OKLCH 250) lifted to
     L 70 rather than the published L 62: that value was verified against
     a #101113 canvas and ours is #1e1e1f, and our dark --ink-faint sits
     at okL 62.5, so at the published lightness the two lines separate by
     only dE 6.7 to a protanope — worse than the accent being replaced.
     Lightness is the only discriminator CVD leaves, so lightness moved.

     THERE IS NO --series-2 — said here for a year, and then something
     needed to draw one. The watchlist chart puts every word a business
     counts on one pair of axes: four in a week, eight across a year.

     The published six were checked against THIS palette and all six
     failed, which is why they are not here. Light slot 4 is dE 0.8 from
     --warn to a dichromat and slot 2 is 2.5 from --bad: a yellow series
     line and a caution, a red series line and a danger, the same colour
     to the people the split was built for. In dark, slot 2 lands 3.1 from
     --ink-faint — the exact collision slot 1 was lifted to escape — and
     the worst of the fifteen pairs falls to 4.7, under the floor.

     SO THE OTHER THREE WERE SOLVED, NOT ADOPTED, against this palette as
     it stands, with slot 1 pinned and the same hue held either side of the
     theme flip. `SERIES` in tokens.py carries what the solver was asked
     for and what a fifth hue would have cost; `audit()` re-measures every
     slot against every status, against --ink-faint, and against every
     other slot, in both themes, on every run. Four is not a round number,
     it is the answer. The fifth word on a chart takes slot 1 again with a
     dashed stroke. */
@SERIES@

  /* THE BAND BETWEEN THE TWO LINES — the quantity the chart is about.

     It was `--ink-faint` at 13% opacity, which composites to OKLCh chroma
     0.0121 in light: BELOW the neutral ramp's own 0.016. So the largest
     region on the dashboard, the one the page exists to show, was painted
     a colour this palette would not itself call a colour.

     A TOKEN RATHER THAN AN OPACITY, because the strength at which this hue
     starts reading as a colour is not the same in the two themes — light
     needs 26%, dark clears it at 18% — and `opacity` is one number for
     both while `light-dark()` takes only colours. A single rule could have
     been right in one theme.

     Solved, not picked: the faintest band at the series hue that still
     reads as a colour, with the neutral line crossing it held above
     1.4.11's 3:1. Measured on the result — arrived line 3.43:1 light and
     3.75:1 dark, answered line 5.64 and 4.67.

     The figure printed ON it is `--ink`, not `--ink-soft`. The audit
     settled that: soft ink failed 4.5:1 here and the generator refused to
     emit until it moved. */
  --series-band: @SERIES_BAND@;

  /* The unfilled part of a bar: a workload lane's remainder, a gauge's
     track, the lighter stripe of the "could not tell" texture. Dark enough
     to read as a track, light enough never to compete with the fill.

     ON THE RAMP, NOT BESIDE IT. These were two hand-written hexes at hue
     271 and 261 — close enough to the family's 255 to pass a glance, far
     enough to be the only blue-cast greys in a palette whose first
     principle is that the greys stay grey. The dark one was also tuned
     against a page that has since moved: at okL 0.316 on the old canvas it
     read 1.32:1, and on the raised one it would have flattened to 1.26.
     Steps 5 and 4 put it back at 1.31 light / 1.32 dark — a track that
     recedes by the same amount in both themes, which the hand-written pair
     never quite did.

     IT DOES NOT NEED 3:1 AGAINST THE FILL. 1.4.11 asks that of a boundary
     carrying information on its own, and none of these three do: the gauge
     prints "N left · P%" beside it, the wait clock has "2h waiting" either
     side, and the lane bar separates its segments with a 1px inset rule in
     the card colour. The bar is the second telling, never the only one. */
""")

# Not in the literal above, which is a plain string: this one is computed.
out.append(f"  --track: {ld(LIGHT['neutral'][5], DARK['neutral'][4])};\n")

out.append("""}

/*
 * ═══ NAMES THE OLD STYLESHEET STILL USES ═════════════════════════════════
 *
 * TEMPORARY, AND DELIBERATELY UGLY SO IT GETS DELETED. Three thousand lines
 * of component CSS were written against the previous token names. Renaming
 * them all in one commit would mean one enormous diff where a single typo
 * is invisible, and it would hold the whole revamp behind a rename.
 *
 * Instead the old names are re-pointed at the new ones here, so every
 * existing screen picks up the new palette AND DARK MODE without being
 * touched. They are deleted a section at a time as each component is
 * rewritten; when this block is empty the migration is done.
 */
:root {
  --accent-soft: var(--accent-bg);
  --accent-edge: var(--accent-line);
  --good-soft: var(--good-bg);
  --warn-soft: var(--warn-bg);
  --bad-soft: var(--bad-bg);
  /* `info` was retired as its own hue — see FAMILIES in tokens.py. */
  --info: var(--accent);
  --info-ink: var(--accent-ink);
  --info-ink-strong: var(--accent-ink-strong);
  --info-bg: var(--accent-bg);
  --info-line: var(--accent-line);
  --info-soft: var(--accent-bg);
  --radius: var(--radius-md);
  --gap: var(--space-8);
}
""")

css = ''.join(out)

# THE TEMPLATE HOLDS A PLACEHOLDER AND tokens.py HOLDS THE SOLVED VALUE.
# `--series-1` is a hand-written literal and nothing has ever stopped it from
# drifting away from what the audit proves — edit the hex in the template and
# the generator emits it happily. The band got a guard against exactly that,
# and the guard was the wrong shape: it policed a literal instead of removing
# it. The band is solved AGAINST THE DARK SURFACE, so moving the neutral ramp
# moves the band, and a literal cannot follow — the guard then fires on a
# correct change and the whole palette is frozen by its own tripwire.
#
# So: no literal to drift. The template carries a name, this substitutes the
# solved value, and the only failure left is a missing placeholder.
if '@SIDE_BG@' not in css:
    raise SystemExit('refusing to emit: the --side-bg placeholder is gone from '
                     'the template, so the rail has nowhere to come from.')
# THE SIDEBAR GOES WITH THE PAGE. It was neutral[1], one step under the old
# tinted page, which on a white page would leave a blue column down the left
# of every screen — the tint the page just stopped saying, said louder. Its
# border-right is what separates it, and that was always true on dark.
css = css.replace('@SIDE_BG@', ld(APP['light'], DARK['neutral'][0]))

if '@SERIES@' not in css:
    raise SystemExit('refusing to emit: the --series-N placeholder is gone from '
                     'the template, so the solved scale has nowhere to go.')
css = css.replace('@SERIES@', '\n'.join(
    f"  --series-{i + 1}: {ld(SERIES['light'][i], SERIES['dark'][i])};"
    for i in range(len(SERIES['light']))))

if '@SERIES_BAND@' not in css:
    raise SystemExit('refusing to emit: the --series-band placeholder is gone '
                     'from the template, so the solved band has nowhere to go.')
css = css.replace('@SERIES_BAND@',
                  f"light-dark({SERIES_BAND['light']}, {SERIES_BAND['dark']})")
# The sheet this writes, found from this file rather than from a path
# somebody's machine happened to have. `tools/palette/emit.py` ->
# `shared/css/tokens.css`, wherever the checkout lives.
path = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                    '..', '..', 'shared', 'css', 'tokens.css')

# `--check` COMPARES AND WRITES NOTHING, and it exists because this file once
# silently rewrote 89 hand-tuned lines of the live sheet. A generated artefact
# that nobody can safely regenerate stops being generated: the next person
# edits the output by hand, the generator drifts further, and within a few
# rounds the only perceptual thing about the palette is the comment claiming
# it is one. So the drift is now something a command tells you about rather
# than something you discover by losing work.
#
# Exit codes are for a hook or a CI step: 0 the sheet matches, 1 it does not.
if '--check' in sys.argv:
    try:
        live = io.open(path, encoding='utf-8').read()
    except FileNotFoundError:
        print('MISSING', path)
        raise SystemExit(1)
    if live == css:
        print('tokens.css matches the generator')
        raise SystemExit(0)
    import difflib
    diff = list(difflib.unified_diff(
        live.splitlines(), css.splitlines(),
        fromfile='shared/css/tokens.css (committed)',
        tofile='tools/palette/emit.py (would write)', lineterm='', n=1))
    print('DRIFT: the committed sheet and the generator disagree.')
    print('       %d differing hunks. The sheet is the source of truth —'
          % sum(1 for ln in diff if ln.startswith('@@')))
    print('       bring the generator UP to it, never the sheet down.')
    print('\n'.join(diff[:400]))
    raise SystemExit(1)

io.open(path, 'w', encoding='utf-8').write(css)
print('wrote', path, len(css), 'bytes')
