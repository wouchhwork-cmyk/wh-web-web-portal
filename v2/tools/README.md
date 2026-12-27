# Verification kit

No build step, no test framework, no dependencies — same rules as the rest of
`v2/`. Four things, in the order they catch things cheapest-first.

Three of the four catch a *class* of fault rather than a case of one, and
that is the point: `shapes` catches a field read off the wrong shape,
`litter` catches a rendering mistake printed as text, and `css` catches a
rule the stylesheet silently swallowed. Each was written the day a bug of its
kind was found by hand, so that the next one is found by the kit.

There is a fifth, for the stylesheet: a rule whose selector has been deleted
leaves its declarations behind, and CSS error recovery then eats the *next*
rule whole. Brace counts stay balanced throughout, so count braces and you see
nothing. Walk the file and flag any rule whose prelude contains a `;` or `}`.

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
  node --input-type=module --check < "$f" 2>/dev/null || echo "FAIL: $f"
done
```

**Bare `node --check` is not enough.** It parses as CommonJS, and it passed a
dashboard with an unbalanced paren that the browser refused outright. The
`--input-type=module` flag is what makes it parse these as modules, which is
how they are actually loaded — verified by feeding it a file using `import`
and top-level await, which CommonJS rejects and this accepts.

Reading the file on **stdin** rather than `--eval`-ing it matters too: `--eval`
*runs* the module, so every one of these dies on `/shared/page.js` long before
its own syntax is in question.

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
- `move.probe.html` — the Workload move panel and the Team role editor:
  picking threads, the count on the button, the move itself and the row
  dropping by exactly what moved, plus the last-owner refusal. Carries its own
  geometry assertions, because every one of these is a thing you have to see.
- `shapes.probe.html` — **reads that could never have resolved.** Sets a flag
  that makes the data seam wrap its returns in a proxy (`shared/data/watch-shapes.js`),
  walks every screen, and reports property names no object in the whole run
  carried. This is the only check here that can see `c.handle` where the field
  is `c.customer.handle`: every other one passes, because `undefined` is also
  what an empty field gives you. Slower than the rest — give it a
  `--virtual-time-budget` of 120000.
- `note.probe.html` — the internal note marked on a reply in the thread, and
  the overflow menu inside an opened card. Hover, focus and Escape on the
  note; the drop direction and the clipping box for the menu; and the trail
  behind it saying the same thing as the bubble. It hit-tests the middle of
  the open note panel, which is the only way to prove a popover escaped the
  two `overflow` boxes it sits inside rather than being drawn under them.
  **It found a bug on its first run**: Escape dismissed the note AND the whole
  panel behind it, because the key went on up to the modal's own handler.
- `litter.probe.html` — **text on the glass that is a mistake, not copy.**
  Walks every screen, opens the panels that only exist behind a click, and
  reads the rendered text for `[object Object]`, `[object HTMLSpanElement]`,
  `undefined`, `NaN` and `Invalid Date`. Nothing static can see these and no
  other probe fails on them, because the page loads and every assertion still
  passes. It found every comment under every post ending in five copies of
  `[object Object]`, with the three acts behind them unreachable.
- `links.probe.html` — **a link that names its destination arrives there.**
  Follows the person page's tiles into the item they name, the Signals link
  into the threads behind that topic, and checks the inbox can hand a thread
  on from where it is read. Written after six internal links were found
  carrying a parameter the screen at the far end did not read.
- `partner.probe.html` — **the handshake, and the board behind it.** Checks
  the control is on all five interaction surfaces and on neither of the two
  rows with no account behind them (our own comment, and one Instagram will
  not name an author for); that pressing it opens the question rather than
  guessing a stage; that saving puts the account on the board with the figure
  that was typed; that every other card from that same account lights up with
  it; that Completed is a stage and not a sixth column, with a disclosure
  that counts it and a Reopen that returns a deal to the stage it left from;
  and that a card can be dragged between lanes *and* moved with the dropdown,
  because drag is a pointer gesture and nothing else.

  The drag is synthesised — `new DragEvent(…, { dataTransfer })` — since the
  browser's own drag is not reachable from script. What that tests is the
  contract the handlers implement, not the gesture: dragstart carries the id,
  dragover accepts, drop moves it.

- `trail.probe.html` — **the activity log records the act it exists for.**
  The screen's headline question is "what went out under this business's
  name". A comment reply was recorded and a DM reply was not, which is the
  largest source of brand-voice messages in the product missing from the one
  page that asks about them. Covers that, the words being retrievable from
  the entry, the kind facet no longer being one bucket for everything a real
  day produces, and overruling the assistant on a conversation — including
  the lane moving with the reading and surviving the walk to another screen,
  which it did not: the log said it moved and the inbox said it had not.

- `find.probe.html` — **going back to one row you remember.** Every list in
  this product was built for the arrival case and could be narrowed only by
  category: 282 conversations in a week, thirteen mentions, nine stories,
  four posts, a saved-reply library, and no way to ask for the one about the
  courier except to read the lane. Search existed on two screens out of
  nineteen.

  Covers the five it now exists on and the things that are easy to get
  wrong about each: that the inbox reads the MESSAGE BODIES and not only our
  own summary of them (the probe searches a word that is in no subject
  line); that the headline number stops claiming "282 in seven days" over a
  handful of hits; that the term is in the URL and comes back off it; that
  the chip counts on a grid follow the search rather than describing a list
  nobody is looking at; that "everything published on the account" keeps
  counting the account after the grid learns to page; and that an empty
  result quotes the word back and leaves the box on screen, because it is
  the only way out of it.

  TWO TRAPS IT WAS WRITTEN INTO. A list that is about to redraw shows
  `Loading…` with no rows in it, so "fewer rows than before" is answered by
  the spinner every time — three assertions in the first draft of this file
  passed against an empty screen. And a search box rebuilt by its own
  redraw loses the caret and the word: the probe types, waits, and then
  checks the box still holds what was typed.

  Also the keyboard send in the public composer — ⌘↩ opens the same last
  look the button does, and Enter alone still means newline.

- `draft.probe.html` — **unsent words survive the redraw.** Every composer
  in this product was destroyed and rebuilt by the screen around it and took
  whatever was half-written in it along: clicking the next conversation did
  it, and so did tagging the one you were reading as a partnership. The
  failure is invisible in a demo, where a reply is two words typed and sent
  in four seconds, and it is the worst thing a tool for answering people can
  do.

  Covers both composers — the direct-message box keyed on its conversation,
  the public one keyed on the interaction — and the five things that are
  easy to get half right: the draft belongs to the one it was typed in and
  not to the next box you open; the box says it was left unsent, because
  text you did not just type is its own hazard; the list marks the row, or
  finding a draft means opening nine conversations; discard means discard,
  through a reload; and a sent reply is not a draft.

  THE ORDER AROUND `onSend` IS THE SUBTLE ONE. The reply has to leave the
  store BEFORE the send, because a successful send reloads the panel and a
  new composer reads the store — clearing afterwards cleared it behind a box
  that had already been filled from it, and the next blur wrote the sent
  reply straight back as an unsent draft. The screens rethrow now, so a
  refused reply can put the words back instead of taking them.

  AND ITS OWN TRAP: a closed panel stays in the document, so an unscoped
  `.composer-input` finds the box from the panel that was just shut, which
  still holds the words — the assertion passes with the product doing
  nothing. Everything here is scoped to the panel that is open.

- `bulk.probe.html` — **forty of the same decision, one at a time.** A
  praise comment that needs no reply is the commonest thing in these grids,
  and the only way to close one was to open it, choose an ending, write a
  note and come back — thirteen mentions on a quiet day, hundreds after a
  campaign. The grids could narrow to the batch and then made you work
  through it card by card.

  Covers the tick on every card, the strip that is always under the grid so
  the verb is visible before anything is selected, the count it keeps, the
  accent border that says which cards are in it, and the two verbs — handing
  several to somebody, and closing several with the SAME three endings
  closing one offers, because a bulk close that invents a fourth ending is a
  different product decision wearing the same word.

  THE REFUSALS ARE THE POINT. A batch is not all-or-nothing and it is not
  silent: closing three where two are already closed reports what went
  through AND what did not, naming the first reason, and the selection is
  cleared only for the rows that moved. Closing with no ending chosen is
  refused the way closing one is.

  AND IT IS ONE LOG ENTRY, NOT FORTY. The activity log would be unreadable
  the first time somebody closed a campaign's worth of praise, so the batch
  records once and the entry can be expanded into the rows it covered — by
  handle, which is the other thing this probe watches: nothing had ever
  handed `describeRef` a story-mention ref, so the log printed `stm-0003` at
  somebody until the story branch was written.

- `board.probe.html` — **the pipeline as a board you can work on.** The
  sibling of `partner.probe.html`: that one checks the pipeline is reachable
  from a conversation, this one checks what happens once you are on it.

  Covers the geometry (every lane the same height, so the emptiest is as
  droppable as the fullest; an empty lane still carrying the list a card
  lands in); the reading panel behind every card, including the ones with no
  conversation attached, where what the same account has said elsewhere is
  offered instead; and six things about the gesture that were each a thing
  the person had to absorb rather than something the board did — a drag
  begun on a control inside the card is refused, the lane it came from says
  it is home instead of silently refusing, the shut Completed bar takes a
  drop without being opened first, the card is in the new lane at the moment
  of the drop rather than two round trips later, the board never blinks out
  to a loading line, and the card that moved is pointed at when the board
  comes back.

  "Never blinked out" is watched with a 16ms interval across the whole move,
  and the landing mark with a `MutationObserver` — it is one short animation
  and is gone by the next frame, so polling for it would pass or fail by
  luck.

- `dud.probe.html` — **a button that did nothing and said nothing.**
  `form()` was fixed for this and buttons were left. A handler that returns
  a promise had it dropped on the floor, so anything that threw inside one
  with no `catch` of its own was an unhandled rejection: the press did
  nothing, said nothing, and left somebody pressing it again — which is the
  worst available outcome, because the next press might be the one that
  works and does the thing twice.

  "History" on a conversation is the plainest case: it fetches the trail
  and opens a dialog, and if the fetch fails the button is simply dead.
  Nobody reports that, because it looks like a control they
  misunderstood.

  Fails the fetch and checks the failure lands on the screen in the words
  it came with; makes it slow and checks the button is disabled and marked
  busy while the work is out — the only thing on screen saying the press was
  heard — and that three more presses ask for nothing; checks the slow one
  still opens when it lands and that the button comes back. Then the same
  thing from a menu, where the menu has already shut and a toast is the only
  honest signal left.

  It also pins down what must NOT change: a synchronous handler is
  untouched, no await and no disable, because nearly every button here is
  synchronous and things depend on the press happening inside the tick.

  The module registry belongs to the DOCUMENT: the first version patched
  the inbox's copy of `data`, navigated away, and wondered why the patch
  had no effect.

- `fresh.probe.html` — **how old is what I am looking at.** Nothing on
  this portal ever refreshed itself. Somebody who opened the inbox at nine
  and worked out of it all morning was reading a nine o'clock list, and
  nothing on the screen said so — which is the failure, more than the
  staleness: a list that admits its age can be worked with, and one that
  looks current is one people decide on.

  Most of what this asserts is RESTRAINT, because the thing a refresh must
  not do is repaint under somebody's hands — that moves the row they were
  about to press, throws away where they were, and on this product would
  wipe a half-written reply. So: the stamp is there and is a clock time
  with the unambiguous one on the element; it is small, because a screen
  that shouts about its own plumbing is one nobody believes about the
  things that matter; a short flick away and back claims nothing; and
  after a real absence, with something genuinely changed through the data
  layer underneath, the strip appears and THE ROWS HAVE NOT MOVED. Only
  pressing it applies the change.

  Two details it pins down. The verb follows the sentence — "Show them"
  under "this list has changed" promises rows that may not exist, since a
  conversation that moved because somebody answered it is a change and not
  an arrival. And Refresh is checked by what it refetches rather than by
  the clock, because two fetches inside the same minute print the same "as
  of", which is a true stamp and a useless assertion.

  `visibilityState` is read-only, so the probe stands it on its head; the
  listener is on the event, which is the part being tested. The 90-second
  threshold is crossed by moving the clock rather than by waiting it out.

- `sift.probe.html` — **one deal on a board that has grown.** Five cards
  need no search. Fifty are five columns nobody can read, and the
  partnerships board had none at all: "where did the Kettle & Co one get
  to" meant reading every column, and "what is on Sam" could not be asked.

  The filter is the easy half. The hard half is that this board carries
  three figures which are the BUSINESS'S POSITION — money still open,
  offers nobody took, money agreed — and a board that quietly reported a
  smaller pipeline because somebody had a search typed is a board nobody
  can take into a meeting. So most of what this checks is that the
  narrowing says what it is doing everywhere a number appears: the bar
  says how many of how many and which number the figures describe, every
  lane head reads "1 of 2" instead of a money total it can no longer stand
  behind, an emptied lane says the search emptied it rather than printing
  the stage's own description, and the three figures are asserted not to
  have moved at all.

  Then: the owner list is who holds something and not the staff directory;
  the control that caused the repaint keeps the keyboard, which a `<select>`
  does not do for itself; the narrowed board is in the URL; and a link
  naming somebody who has left draws the whole board with a warning rather
  than the red dead end — and says so, which a mistyped order does not need
  to, because an order has an obvious default and an owner filter is a
  claim about whose work this is.

- `order.probe.html` — **two hundred cards and one order.** Both tag grids
  came back newest-first and only newest-first. Newest is the right default
  — it is the platform's own order — but it is the wrong order for every
  other question anybody brings to the screen: "what have we not got to
  yet" sits at the BOTTOM of it, which is how a backlog becomes permanent,
  and "which of these matters" is reach, scattered evenly through a list
  ordered by time.

  Checks the control is there and says what it orders, that the four orders
  are SERVED rather than typed into the screen, and then that each order is
  the order it claims to be — read off the rendered cards, not asked of the
  data layer, which would be the data layer agreeing with itself. Reach is
  parsed back out of "2.4k followers" and asserted to descend; "still open
  first" is asserted against the handled badges, after first proving the
  grid holds both kinds (the first draft read every card as open, because
  the badge title-cases what it is given).

  Then the three things around the edges: the order survives being sent to
  somebody, because it is in the URL; a mistyped `?sort=` falls back to the
  default instead of red-screening the grid, since the data layer refuses an
  order it does not define; and ties are broken rather than left loose. The
  fixture is thirteen cards against a page of twenty so the pager cannot be
  driven here, but the rule it depends on can: cards of equal reach must
  keep the order they have under newest-first. If that holds the sequence is
  total, and a cursor walking it cannot repeat a card or skip one.

- `walk.probe.html` — **twenty conversations and no way down them.**
  The rows in the inbox list were plain `<li>` elements with an `onclick`:
  not focusable, not announced as a list of anything, unreachable without
  a pointer. This is the screen an agent sits in all day and its one
  control was mouse-only. Clicking a row also re-fetched the whole lane,
  so the list blanked for 180ms every time somebody opened a conversation.

  Walks the list with the arrow keys and asserts the three things that
  make it a list and not a pile: exactly one row is `aria-selected`, the
  list holds exactly ONE tab stop (so Tab leaves the list rather than
  walking twenty rows), and focus, the tab stop and the selection all move
  together. Holding an arrow down must not fetch per keypress — the
  reading is debounced — so it counts fetches across a fast walk and then
  asserts the pane that arrives NAMES the row the highlight is on, not
  merely that it changed. A 16ms watcher runs across the whole walk to
  catch the list blinking out. Ends at both walls, checks an arrow pressed
  inside a tick box does not walk the list out from under it, and that the
  walk writes `c=` into the URL, so the row somebody stopped on survives a
  reload.

- `twice.probe.html` — **the second press nobody meant.** Every form in
  this product called its handler and dropped the returned promise on the
  floor. A double-click sent it twice — two invitations to the same
  colleague, two keys, two of whatever the form makes — and anything that
  threw inside a handler with no `catch` of its own was an unhandled
  rejection: a button that did nothing, said nothing, and left somebody
  pressing it again.

  Submits the same form twice IN THE SAME TICK, which is what a
  double-click is — waiting between them would be testing two deliberate
  saves, which are allowed — and then counts what was made. One. It also
  checks the button is disabled and marked busy while the request is out,
  which is the only thing on the screen that says the press was heard at
  all, and that a form still standing afterwards can be used again: a form
  whose screen redraws on success has no button left to re-enable, and
  putting one back is guesswork.

- `chart.probe.html` — **what happened on Tuesday.** The chart printed
  three y labels, three x labels, two totals and one figure inside the
  band — and the question somebody actually brings to a chart could not be
  answered from it. The shape was all there was, and the shape is the part
  you can already see from across the room.

  Covers the readout and the five things that are easy to get wrong about
  one. It is not there until it is asked for, and it goes when the pointer
  leaves — a crosshair left standing on a screen nobody is reading is a
  mark that looks like data. The arrow keys drive the SAME readout as the
  pointer, off one index, because a hover implementation and a separate
  keyboard one are two features that disagree the first time either is
  touched. The ends are walls and not wrap-arounds. The gap between the
  two lines is IN the readout, because the band is what this chart is
  about and leaving the subtraction to the reader answers the easy half.
  And the readout is a live region, which is the only way the figures are
  reachable without a pointer at all.

  THE TWO GEOMETRY BUGS IT WAS WRITTEN AGAINST. The plot is a viewBox that
  scales to whatever width the card gives it, so a readout placed in the
  chart's own coordinates is in the right place at exactly one width — it
  is positioned in rendered pixels, and the probe checks it stays inside
  the chart at both ends of the week. And centred on the crosshair it
  covered the very points it was describing; dropping it to the floor only
  swapped WHICH line it hid, because between them the two lines use the
  whole height. It now stands beside the crosshair's column, and the probe
  walks both charts across the week asserting no dot is ever under it.

- `crash.probe.html` — **what a screen does when it cannot do the thing.**
  Thirty-two screens fetch through one function, and when the fetch threw
  that function drew a red paragraph and stopped. The only move left was to
  reload the whole page — which somebody has to think of, and which costs
  them the lane, the search and the scroll position they were standing in,
  for a failure that is usually one request that did not arrive.

  Worse was the throw that happened OUTSIDE that function. `page()` started
  its screens with `void draw(...)`, so anything that threw on the way up —
  a helper used above its own declaration, a parameter read before it was
  checked, a data method renamed underneath — became an unhandled rejection
  and left the two grey skeleton cards on screen with `aria-busy` set.
  Forever. Which reads as a slow connection, so the person waits, and keeps
  waiting, for a page that is never coming.

  Covers both, and the fact that the answers differ. A failed fetch offers
  to ask again, in place, and the probe checks it really is in place: same
  URL, same screen, and it fails again honestly rather than quietly
  clearing itself. A screen that threw on the way up offers a reload
  instead, because half of its body has already run and calling it a second
  time over the wreckage of the first is guesswork — and it does not put
  the thrown message on screen, which is the one place a stack trace tends
  to escape to.

  `boom.probe.html` IS THE SECOND HALF OF THIS FILE. No real screen can be
  made to throw on the way up on demand, so that is the smallest screen
  that does: it calls `page()` with a draw that throws, and this probe
  loads it and reads the result.

- `modal.probe.html` — **a panel that only looked modal.** `openDetail`
  draws a positioned `div`, not a `<dialog>`, so it got none of what the
  browser gives a real one: three hundred controls behind it still took the
  keyboard, nothing said it had opened or which panel it was, the page
  behind it scrolled, and closing it dropped focus on the floor — so
  somebody who opened the ninth card from the keyboard and shut it again
  was returned to the skip link. All of that is invisible with a mouse,
  which is why it lasted this long.

  Covers the whole of it: the role and the label, the keyboard going in at
  once and coming back out onto the card it came from, `inert` on everything
  behind (the one property that is untabbable AND unreadable, enforced by
  the browser rather than by a hand-rolled trap that has to be right about
  every focusable element there will ever be), the page behind held still
  without drifting sideways as the scrollbar goes, and the hold released
  cleanly on the second open and close so nothing accumulates.

  THE ESCAPE THAT TOOK TWO THINGS, twice over. Both things that open on top
  of the panel listen on the same document it does, and neither stopped the
  event. A `confirmDialog` is a real `<dialog>`, so cancelling "Close this
  mention?" shut the mention as well. A `menuButton` listens with CAPTURE,
  so it ran first, removed its own `open` class, and let the key carry on —
  the panel then looked for an open menu, correctly found none, and closed.
  The menu now eats the key it answers, and the panel stands down whenever
  anything is open over it.

  ITS OWN TRAP, AND IT IS THE USUAL ONE: the backdrop is in the document a
  tick before the content is, so "nothing outside is reachable" and every
  count of what is inside are answered by an empty box if they are asked too
  early. Everything here waits for `.postcols`. And the opener is FOCUSED
  before it is clicked, because a dispatched click does not focus what a
  real one does — without that, "put the keyboard back where it was" is
  asked of `<body>` and passes whatever the product does.

- `jump.probe.html` — **the one control that is always under your hands.**
  ⌘K could reach twenty-one screens and not one customer. Five surfaces
  learned to search, and to use any of them you first had to decide which
  screen the person would be on, go there, and type the handle again — while
  the palette, the only control that is on every screen, could not answer.

  Covers the two kinds it now finds and the four things that are easy to get
  wrong about a list that half arrives later: one letter looks nothing up,
  because one letter matches most of an audience; the dialog does not say
  "nothing matches" while a lookup is still out, because an empty state that
  is contradicted a fifth of a second later is an empty state nobody can
  believe again; a retired keystroke's answer never lands, so the slow reply
  to "dan" cannot appear under somebody who has since typed "danielle"; and
  the row under the cursor is the same row after the records arrive as
  before, because records append below the screens and never reorder them.

  Also the grouping, which was visibly wrong: ranked purely by score the two
  groups interleave, and twelve rows drew "Go to / Jump to / Go to / Jump
  to". The rows keep their rank and the GROUPS are ordered by their best
  row, so no heading repeats and row one is still the best match.

  AND THE ROW THAT WENT NOWHERE. Every lane key in this product is
  underscored; the palette's "Needs you" row spelled its destination
  `needs-you`. The inbox read a lane that does not exist, filtered its list
  to nothing and lit no tab — the most-used row in the palette opened an
  empty screen, and had since it was written. The probe does not read the
  href: it presses Enter and asks the inbox which lane is lit.

  The staff half of this is in `staff.probe.html` and has to be: 5175 is not
  5174, so an enterprise probe cannot read into a staff frame at all. It
  checks that staff — who can reach none of the four screens that draw a
  customer's handle — are offered no people, and are not even told that such
  a place exists.

- `public.probe.html` / `staff.probe.html` — the other two surfaces.

`shot.html?to=/app/dashboard.html` signs in and navigates, so
`--screenshot` captures an authenticated page. `shot2.html` does the same but
can **press something** once it arrives — `?to=/app/workload.html&row=Sam
Okafor&press=Manage&after=.picklist` — because the panels worth looking at are
the ones behind a button. It keeps the page in an iframe rather than
navigating, so the script outlives the navigation and can do the pressing.
`shot3.html?show=note|menu` goes one step further in again: it opens a card
on the grid and then points at something inside the panel, which is where the
two newest controls live. `shot4.html?show=comment-menu|signal|hand` does the
same for a comment's menu under an open post, the inbox showing one signal's
threads, and the handover dialog on an open thread.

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

### shot5 / shot6 / shot7 / shot8

Screenshot harnesses, same shape as `shot.html`: sign in, navigate, wait for
a selector, settle, then set `document.title`. `shot5` opens one tag on a
post that carries three, so the way-up bar is on screen with a real count
behind it. `shot6` takes `?p=` for any page and `?h=` for the iframe height —
the app shell is `100vh` with its own scrolling, so a tall page needs a tall
iframe, not a tall window. `shot7` opens one post's panel by `?p=pst-0001`.
`shot8` scrolls that panel to the first inline comment reply.
