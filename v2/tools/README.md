# Verification kit

No build step, no test framework, no dependencies — same rules as the rest of
`v2/`. Four things, in the order they catch things cheapest-first.

## 1. Static — `node tools/check.mjs v2`

Imports resolve, referenced files exist, every `data.*` call matches a method
the source actually has, nav links point at pages that exist, and no page
links across the two origins.

## 2. Named exports — `node tools/exports.mjs v2`

Every named import resolves to a real export. Written after `go` was imported
from `ui.js` when it lives in `page.js` — which is a runtime `SyntaxError` that
kills the whole page and which step 1 could not see, because the file existed.

## 3. Module syntax

```sh
for f in enterprise/app/*.js enterprise/*.js shared/*.js shared/data/*.js staff/app/*.js; do
  node --input-type=module --eval "$(cat "$f")" 2>&1 |
    grep -qE "SyntaxError: (Unexpected|Invalid|missing)" && echo "FAIL: $f"
done
```

**`node --check` is not enough.** It parses as CommonJS, and it passed a
dashboard with an unbalanced paren that the browser refused outright. Parse
these as modules, which is how they are actually loaded.

## 4. Headless — the `*.probe.html` files

Copy one into the origin it tests (`enterprise/` or `staff/`), then:

```sh
chrome --headless --disable-gpu --virtual-time-budget=150000 \
  --user-data-dir=/tmp/probe --dump-dom http://localhost:5174/screens.probe.html
```

Read the `<pre>`; `<title>` ends up `probe:PASS` or `probe:FAIL:n`.

- `screens.probe.html` — signs in, loads every screen, reports JS errors,
  pages that rendered nothing, and pages left spinning.
- `interactions.probe.html` — drives the forms and buttons: recording and
  closing a moment, toggling an alert, writing and rejecting a saved reply,
  claiming and moving a partnership, moderating in the abuse lane, switching
  dashboard periods.
- `public.probe.html` / `staff.probe.html` — the other two surfaces.

`shot.html?to=/app/dashboard.html` signs in and navigates, so
`--screenshot` captures an authenticated page.

### Two traps, both of which cost real time

**A probe looking for red is looking for the wrong thing.** Most of this
product reports bad news calmly, in red, on purpose — "3 threads have gone
past the reply window" is the product working. `loading()` marks a genuine
crash `.note.failed`; assert on that, never on `.note.bad`.

**An assertion that fails is not the same as a bug.** Of the first eight
failures here, four were the probe being wrong: pipeline cards are ordered
within a column and not across the page, and withheld abuse text lives in the
thread pane rather than the list. Read the screen before changing the code.

## And then look at it

The checks above all passed on a dashboard whose chart legend said 2.6k while
the tile directly above it said 3,184. Nothing automated here can see that.
Screenshot it and read it.
