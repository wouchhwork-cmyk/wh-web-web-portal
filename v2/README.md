# Portal v2

A rebuild of the portal, in the same genre as v1 — plain HTML, CSS and ES
modules, no build step, no framework — with three things v1 did not have.

## 1. Two entry points on two origins

v1 had a single sign-in that branched on `me.isPlatformAdmin` and sent people to
`admin.html` or `portal.html`. v2 splits them:

```
v2/enterprise/   a business's own portal
v2/staff/        our platform console
```

They are deployed on **different domains**, and a business user cannot reach
ours at all. Internally they share `v2/shared/`, which is the only code both
import — and `server.js` serves them on two ports so that separation is real in
development too, not just a convention.

The business's domain has a landing page at its root and signs in one level in.
Ours has no landing page: there is nothing to market to somebody who should not
have found it, and no account to create — everybody who belongs there was given
one by us.

**Staff can use the enterprise portal too**, and that is not an accident of
sharing code — platform access *reaches* a tenant's surface even though it does
not *entitle* a feature (`permission.service.ts`). So the enterprise app must
handle an actor with a `staffId` and no `employeeId`, including a business
picker, which v1 never built: `/auth/switch-enterprise` exists in the API and no
v1 screen ever called it.

Sessions are namespaced per portal (`wouchh.enterprise.*`, `wouchh.staff.*`)
because in development both are `localhost` — one origin, one `sessionStorage` —
and because a staff member may legitimately hold both at once.

## 2. Fixtures first, one seam to the real thing

**No page calls `fetch`.** Every page imports from `shared/data/`, which exports
one repository interface with two implementations:

```
shared/data/fixtures.source.js   dummy data            <- today
shared/data/http.source.js       the real API          <- later
shared/data/index.js             picks one, by config
```

The fixture source returns the **same envelope shape the API returns**
(`{ data, meta }`, `meta.pagination.nextCursor`, the same field names), so
integration is a config flag rather than a rewrite. Where a fixture shape and
the real response disagree, the fixture is wrong — `openapi.json` in the API
repo is the authority.

`shared/api.js` already holds the real HTTP client, carried over from v1 with
its hard-won parts intact (single-flight refresh, the enterprise-scoped refresh
query, credentialed fetch for the httpOnly cookie, retrying only an expired
token). It is written and deliberately unused until the flag flips.

## 3. The prototype is for proving flows, not for looking good

Deliberately plain. One stylesheet, a small set of primitives, no animation and
no component library. The job is to exercise every API in depth; polish is a
later and separate decision.

## Running it

```sh
node v2/server.js
#   enterprise → http://localhost:5174
#   staff      → http://localhost:5175
```

**Two ports, not two folders on one port.** The staff console is a different
deployment on a different domain that a business user can never reach, so
development serves it as a separate origin too. Each server is rooted at its own
portal directory, so there is no URL on `:5174` that resolves to a staff file —
a link added there by accident cannot work, which is the only kind of
enforcement worth having. `/shared/*` is mounted on both, because the shared
library is the one thing the two deployments genuinely have in common.

Both ports must appear in the API's `CORS_ORIGINS` before integration, not
before that.

## Layout

```
v2/
  shared/
    config.js        the only file that changes between environments
    session.js       per-portal token + actor storage
    api.js           the real HTTP client (unused today)
    ui.js            DOM helpers — el(), table, form, badge, toast
    site.js          public-site chrome: top bar, footer, prose + stub frames
    strip.js         the integrations marquee
    logos/           placeholder platform marks (SVG, generated)
    site.css         public-site styles (landing + prose pages)
    landing.js       the landing page itself
    scroller.js      the banner scroller
    banners/         placeholder banner artwork (SVG, generated)
    shell.js         the app chrome both portals render into
    page.js          page boot: session, bounce, chrome, host element
    signin.js        the three-step sign-in, shared by both doors
    styles.css       one stylesheet
    data/
      fixtures.js        the dummy data itself
      fixtures.source.js the repository, answered from fixtures
      index.js           the seam
  enterprise/                  ← the business's domain
    index.html                 the public landing page
    signin.html                sign in
    signup.html                create a business and its owner
    accept-invite.html         a colleague's code → password → in
    about.html  products.html  contact.html  demo.html   stubs, deliberately empty
    privacy.html               what is collected, why, and who else sees it
    terms.html                 how the service behaves and what it does not promise
    careers.html               placeholder, with no invented roles or address
    app/ today      the brief — findings, ranked, each with a door
           signals    what is rising against this business's own normal
           moment     one spike, with the explanation attached
           inbox      lanes, reach-sorted, bulk assign
           people     the audience by reach, and one person's history
           connections, team, billing, settings, help, profile, permissions
  staff/                       ← our domain, unreachable from theirs
    index.html                 sign in, and nothing in front of it
    app/ overview, businesses, ai-credentials, platform-ai,
           model-health, rate-limits, staff
  server.js     two static servers, no dependencies
```

## What the portal is

Three layers, and every screen sits on one of them:

| | | |
|---|---|---|
| **Signal** | what is happening, in one sentence, with a number | Today, Signals |
| **Cohort** | the group of people that sentence is about | a moment, a lane, People |
| **Thread** | one conversation, where somebody finally says something | the inbox |

You enter at the top and drill. The rule that follows: **nothing is shown
that cannot be opened.** A number with no door under it is a number nobody
can act on, and a dashboard of those is why dashboards go unopened.

Two consequences worth knowing before reading the code:

- **A list is a sample; a count is not.** A lane holding 61 complaints shows
  the ones worth looking at and prints 61. The count comes from the
  aggregation layer, never from `items.length`.
- **Reach is the second axis.** Sorting by time is what you do when you can
  read everything. When you read a sample, time buries the 2.1M account under
  forty people saying good morning, so everything sorts by reach by default.

The banner artwork and the platform marks are **generated SVG, served from
this origin** — a landing
page should not be fetching images from somebody else's host, and a prototype
should not carry a licence nobody checked. Replace the files in
`shared/banners/`; the scroller renders whatever `BANNERS` lists. The platform
marks in `shared/logos/` are named `placeholder-*` on purpose: each real logo is
a trademark with its own brand guidelines, so those files must come from each
platform's official brand resources once somebody has read the terms.

Only Instagram is live. Every other platform in the strip carries **Coming
soon** rather than being left to imply otherwise — a row of logos reads as a
list of things that work.

Links inside a portal are **absolute** (`/app/inbox.html`, `/shared/ui.js`):
each portal is served at the root of its own origin, so a relative path would
have to climb out of that root to reach `shared/`, which the server refuses.

Every page is one HTML file and one JS module of the same name. No router, no
bundler: a screen is a file you can open, which is what makes this cheap to
throw away.

## What the screens are for

Not a tour of the API — a set of flows chosen because each one is a decision
the server makes and the screen has to honour rather than re-derive.

| Screen | The thing it proves |
| --- | --- |
| enterprise/inbox | `canReply` and `replyBlockedReason`: a closed reply window disables the box and says why, instead of accepting text and getting a 409. `canModerateComments` is false on a mention sitting on somebody else's post. |
| enterprise/settings | A business sees candidate keys as **name and provider only** — never a hint, a status or a usage count. The settings screen must not be a way to enumerate our credentials. |
| enterprise/team | Roles are a list of **verbs**, one checkbox per permission code, because `conversations.view` and `.reply` being separate codes is what makes a read-only colleague expressible. |
| enterprise/overview | A handoff is never cleared by a screen. "Since the ask" is a reason to go and look; a person decides it is done. |
| enterprise/ (landing) | A sticky bar with the logo, three sections and the two account actions; a banner scroller under it that stops on hover, on focus, on a hidden tab, and entirely for a visitor who asked for reduced motion. |
| privacy / terms | Written from what the backend actually stores and actually refuses — the reply window, moderation only on our own media, counts shown as unknown, a reward as an obligation rather than money. Both are marked **draft, not legal review**, so a lawyer writes the binding text from something true. |
| enterprise/signin | `/auth/login` takes email **or** mobile plus a password, and answers with one of **three** outcomes as a discriminated union. The screen branches on `outcome` rather than sniffing which fields came back. |
| enterprise/signup | Two nested subjects, because the business and the owner have different rules — and it ends in a verification challenge, never a session. |
| enterprise/accept-invite | Proving the address and choosing a password happen together: a spent code with no password set leaves an account nobody can enter. |
| staff/businesses | The two gates side by side: features are commercial, roles are structural, and turning a feature on entitles nobody by itself. |
| staff/ai-credentials | A key goes in once and comes back as four characters. `inUseBy` is the blast radius of disabling a row, shown before the click. Rotation is in place. |
| staff/* vs enterprise/* | Different accent, permanent banner, separate session namespace. Being in the wrong console is the expensive mistake. |

Four fixture accounts exist so each login outcome can be walked, not just the
happy one. **The password is `1234` for all of them** and every code is
`000000`.

| Email | What happens |
|---|---|
| `a@a.com` | straight in — one business, verified |
| `multi@a.com` | asks which of three businesses |
| `new@a.com` | asks for a verification code first |
| `staff@a.com` | the staff portal, on its own origin (`:5175`) |

`already@a.com` is the address the onboarding form and the demo form already
hold, so submitting either with it shows the "we already have you" screen.

These credentials are deliberately trivial. They only work against
`fixtures.source.js`, which compares two strings; with `CONFIG.dataSource` set
to `'http'` the fixtures are not loaded and none of these accounts exist. A
fixture password that looked real is the one somebody eventually tries
somewhere real.

The fixtures carry the awkward states on purpose: an unnamed customer, an
unassigned thread, counts the platform refused (`null`, not `0`), a thread that
cannot be replied to, and a business whose chosen key has been disabled and is
silently running on the platform default.

## Integration, when it happens

1. Write `shared/data/http.source.js` with the same method names, over
   `shared/api.js`.
2. Flip `CONFIG.dataSource` to `'http'`.
3. Add this origin to the API's `CORS_ORIGINS` — every request is credentialed
   because the refresh token is an httpOnly cookie.

No page changes. `shared/data/index.js` throws rather than falling back to
fixtures if the HTTP source is missing, because a portal quietly serving
invented data is the worst outcome available here.

Nothing here needs live testing yet: there is no live surface. The day step 2
lands, it does — and that goes in the API repo's `docs/testing-backlog.md` with
the rest.
