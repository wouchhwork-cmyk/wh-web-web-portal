# Enterprise portal — product review

Reviewed 6 December 2026, against the prototype running on `:5174`. Every
screen opened and read as rendered, not just as code: the faults below are
roughly half invisible to the verification kit, because they are
contradictions between screens rather than errors inside one.

Verdict per screen, then the fix list in priority order.

---

## The summary judgement

**The product has a real idea and the idea is intact.** Today, Signals,
Moments and the "what you did about it" loop are genuinely differentiated —
every competitor counts replies sent; this one counts questions asked and
left, and then asks whether what you did about it worked. That is the thing
worth building, and it is built.

**What is wrong is mostly consistency, not concept.** The same quantity is
named three different ways on three screens; a banner on the first screen
contradicts the setup screen behind it; and one screen (Team) quietly
rebuilds the exact practice the product exists to abolish.

**Three things are genuinely wrong rather than merely rough:**

1. The invite flow asks an admin to type a password for a colleague and read
   it out — which is credential sharing, and it destroys the attribution
   claim the whole Keyring story rests on.
2. The activity log claims we recorded a block. We cannot see a block. It is
   the same fault that was removed from the inbox and the moment record and
   it survived here.
3. The first screen says Instagram is disconnected. The connections screen
   says it is connected and expires in 40 days.

---

## WORK

### Today — **keep, nearly as-is**

The strongest screen in the product and the reason somebody would open the
tab. The four tiles each pass the test they set themselves — a number nobody
would act on differently is not up there. "What we found" is the product.

- **Wrong (cross-screen).** Three different numbers are all introduced as
  people "waiting": Today says *3M followers waiting on an answer*, the
  inbox's needs-you lane says *20.2k followers are waiting on a reply*, and
  People says *6 of them are waiting, worth 2.4M*. Each is correct for its
  own population. Read in sequence they look like a bug, and the first one
  being 6× the business's own follower count makes it worse. Each needs to
  say *whose* reach it is counting.
- **Rough.** The tile reads **2.2M** and the loss note eleven lines below
  reads **2.2k**, about different sets. Coincidence, reads as a typo.
- **Rough.** Finding 5 says *nine proposals were never answered*; the tile
  says *3 inbound offers not yet agreed*; Partnerships shows 3 open. Pick one
  denominator.

### Signals — **keep**

Correct in concept and correct in detail. Ranking by distance from normal
rather than by volume is right, the mood breakdowns reconcile exactly with
the row counts, and colouring "oat milk" blue rather than green — people talk
about it, they are not delighted by it — is a real judgement most tools get
wrong.

- **Rough.** The seven sparklines all span the same week but label different
  middle dates (4 Dec, 3 Dec, 2 Dec), which stops the rows being comparable
  at a glance. One axis for the card.
- **Good, unfinished.** The watchlist is the best feature on this screen and
  it is inert — terms are counted but nothing watches them on your behalf.
  Feeding these to the assistant is the obvious next move.

### Inbox — **keep, but the layout is the worst in the product**

- **Wrong (layout).** At 1400px the list occupies about a third of the
  window and the rest is empty. This is the screen people live in; it needs
  a list and a reading pane, not a narrow column with a void beside it.
  Everything else can wait; this cannot.
- **Wrong (tone).** The 24-hour note is still rendered with `note('bad')` —
  a red alarm box. The window is **our** API limit, not the customer's
  deadline; it was demoted everywhere else and this one was missed. It
  should be the quietest thing on the card, not the loudest.
- **Broken copy.** "1 **are** past 24 hours."
- **Thin.** "28 · showing 3." Three rows makes a live product look dead.

### Partnerships — **keep**

A kanban of inbound offers ranked by money is the right shape, and "an offer
nobody took is the offer that goes cold" is the right headline.

- **Wrong.** Whether a figure is *what the sender said* or *our estimate* is
  disclosed on hover only. That is the single most important qualifier on the
  screen and it is invisible to anyone scanning, and on touch. Mark estimates
  in the open.
- **Thin.** One card per column.

### People — **keep**

`standing` is the real idea here: somebody who has praised you four times and
is now unhappy is not the same problem as a stranger who is unhappy, and no
inbox can tell you that. Hostile is correctly kept in the same vocabulary
rather than hidden.

- **Rough.** Search is full-width with the sort control orphaned beneath it;
  everywhere else the filter row is one line.

---

## MEASURE

### Dashboard — **keep, fix the chart and one number**

- **Wrong (chart).** Arrived (3,184) and Answered (288) on one zero-based
  axis pins the answered line to the floor. The card is right that the gap is
  the message, but it hides the thing the user is actually working on —
  whether their answering is improving. The tile says +76%; the chart cannot
  show it. Plot the reply **rate** as its own series or a second panel.
- **Wrong (number).** "Speed, by lane" says Praise is 88% within target with
  **14 missed** — but the praise lane holds 1,840 messages, so 12% is ~221.
  The missed counts do not reconcile with the lane volumes on any row.
- **Keep.** "What the reading was worth" is a sales argument on the
  customer's screen, and it earns its place: it is the clearest statement of
  what they are paying for, stated in hours and checkable.

### Your account — **keep** (fixed earlier today)

The permission backlog is off the screen and the follower trend is real and
plotted as gain, so the zero baseline survives and the bad week is visible.

---

## SET UP

### Connected accounts — **keep, two fixes**

- **Wrong.** Instagram shows **Connected**, expiring 15/01/2027. The
  non-dismissible banner on Today says Instagram's token expired and nothing
  is arriving. One of them is lying on the first screen of the product.
- **Rough.** "Permission expires 15/01/2027, 03:24:47" — nobody needs the
  seconds, and what matters about an expiry is *how long is left*.
- **Rough.** `Disconnect` is the loudest element on the page: a solid red
  primary button for the one irreversible action.
- **Flag.** Facebook is offered. It is a real value in the backend's
  `Platform` enum, but nothing downstream handles it. Modelled, not
  delivered — do not sell it on this screen yet.

### Alerts and replies — **keep, two fixes**

The sentence-shaped rules are right ("if you cannot read it aloud and tell
whether it is right, it is written wrong"), and so is the quiet-hours
treatment.

- **Wrong.** The footnote still reads *"Two rules ignore them on purpose —
  there is no second chance on a reply window…"*. That rule was deleted this
  morning; one rule ignores quiet hours now, and the justification being
  quoted is the one we rejected.
- **Missing.** Four fixed rules and no way to write a fifth. For a product
  whose pitch is "a sentence that arrives", the customer cannot write their
  own sentence.

### Team — **the most important fix in the portal**

- **Wrong, and it contradicts the product.** The invite form has a *First
  password* field with the note *"shown in the open on purpose — you have to
  be able to read it to pass it on."* This is credential sharing with extra
  steps. It also means an admin knows a colleague's password, which makes
  "every message has a name on it" unprovable — the exact guarantee the
  Keyring is sold on. `accept-invite.html` already exists: send a single-use
  link and let the person set their own password.
- **Wrong (safe defaults).** The role dropdown defaults to **Owner**. The
  most privileged role should never be the default.
- **Rough.** An invited-but-not-joined person offers "Disable" rather than
  "Revoke invite".
- **Misplaced.** Roles — the Keyring itself — sit below an invite form.

### Activity log — **keep, delete one row**

Append-only, with "what the public saw" separated from internal action, and
a row showing when *our own staff* opened the business read-only. That last
one is a genuine trust feature almost nobody ships.

- **Wrong.** `Jo Mara — Blocked an account — as the brand`. There is no block
  endpoint and no block webhook; we cannot know this happened. The inbox and
  the moment record were corrected for exactly this and the audit log was
  missed. A log that claims one thing it could not have seen is worth nothing.
- **Rough.** `06/12/2026` is ambiguous between day-first and month-first in
  the one place precision is the point.

### Billing — **keep, fix the banner**

- **Wrong.** The amber banner says *"The Keyring is on your bill but not
  fully switched on"* directly above a row reading **Free, always** — and the
  Team and Roles screens plainly work. Wrong on both halves.
- **Rough.** "Invoices — Coming soon" is our roadmap on the customer's
  screen, the same fault just removed from Your account. Say how to get an
  invoice; do not advertise the gap.

### Settings — **useless as built**

Three read-only rows and a note telling you to email us to change them. It
holds a nav slot in the setup group and does nothing a person can act on.

Either fold the three facts into Billing (where the business identity already
lives) and drop the nav item, or give it the settings a business actually
owns: timezone, date format, default assignee, retention. As it stands it is
the only screen in the portal with no verb on it.

### Permissions — **right idea, uninformative**

Reached from the account menu, which is the right place. But it lists only
what you *can* do — for an Owner that is fifteen green YES rows and no
information. For a restricted user it shows a short list with no indication
of what exists beyond it, so "ask an owner to change them" cannot be acted
on: ask for *what*?

Show the whole catalogue, YES and NO, and name the role each grant comes
from.

---

## Fix list, in order — all done

Done 6 December 2026, on `feature/the-eye`. Every row below was implemented;
the "what changed" column says what, so the table is a record rather than a
backlog.

| # | Screen | Fix | What changed |
|---|--------|-----|--------------|
| 1 | Team | Invite by link; drop the password field; default role to the least | `team.invite()` returns an `acceptUrl` and an expiry, never a password. The role list sorts by permission count so the narrowest (Analyst, 1 permission) is the default. An un-joined invite offers **Revoke invite**, not Disable. Roles moved above the invite form. |
| 2 | Activity log | Delete the "blocked an account" row | `aud-0003` is now `Deleted a comment` — one of the five things the backend can actually do. The reasoning is written into the fixture so it does not come back. |
| 3 | Today / Connections | Resolve the connection contradiction | One Instagram channel, token expiring in ten days, and the notice now reads *"Instagram needs reconnecting within ten days"* in `warn` rather than claiming nothing is arriving. |
| 4 | Inbox | Two-pane layout | List and reading pane side by side; the first row is selected on load (not written to the URL, so a shared link still means what it said). |
| 5 | Inbox | Window note to quiet; fix "1 are" | One `info` note replaces two stacked notices, one of which was red. `windowLine()` agrees with its own count. |
| 6 | Alerts | Fix the stale quiet-hours footnote | The footnote is derived from the rules rather than typed, so it cannot go stale again. |
| 7 | Billing | Fix the Keyring banner; drop "coming soon" | Root cause was `PRODUCTS['the-keyring'].features` naming three keys the catalogue never had. Added `employees`, `roles`, `audit`; the banner is correctly silent. Invoices says how to get one. |
| 8 | Dashboard | Reply-rate series; reconcile lane misses | New **The share that got an answer** card. Lane misses are now derived from lane volume × (1 − within), which corrected Praise from 14 to 221. |
| 9 | Today | Say whose reach each "waiting" number counts | "followers behind the people waiting", not "followers waiting". |
| 10 | Partnerships | Mark estimates visibly | `~` prefix and an `our estimate` badge in the open, on the cards and on the open total. |
| 11 | Settings | Fold in or fill out | Filled out: time zone and default owner for unowned threads, both of which sit underneath something already on screen. Identity rows stay read-only and say who to ask. |
| 12 | Permissions | Show NO as well as YES, name the granting role | Every grant names the role it comes from, and a line says how many grants exist that you do not hold. The deliberate decision not to list a NO menu is kept and the reasoning is written down. |
| 13 | Connections | Expiry as time-left; quiet Disconnect | "In 10 days", exact stamp on hover. Disconnect demoted from `danger` to `quiet`. |
| 14 | Signals | One axis per card | `columns()` labels first/middle/last rather than first/peak/last, so seven rows share one axis. |
| 15 | All | Thicken the fixtures | 24 conversations (was 12), 9 partnerships (was 5), 5 new customers — three of which (`cus-0113`–`cus-0115`) were dangling references before this. |

---

## Three faults only the screenshots caught

Worth recording, because all three passed every automated check.

1. **The account chart's legend summed a running total** — 30 daily follower
   readings added up to 14,237,400. A reading is a *stock*, not a flow. Series
   now declare which they are; a stock's legend reads the last value.
2. **The reading pane opened on nothing.** Thickening the fixtures (item 15)
   added twelve conversations with no message bodies, and item 4's auto-select
   put one of them in front of you on load: a header, a reply box, and a gap.
   Every thread now has at least its last message.
3. **Two reply-rate percentages a screen apart.** The first card divides the
   period's answers by its arrivals and gets 9%; the new chart's legend reads
   the last day and gets 11%. Both right, both unlabelled. The chart now says
   which one it is showing.
