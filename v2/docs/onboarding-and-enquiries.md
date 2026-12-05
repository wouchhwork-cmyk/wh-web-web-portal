# Onboarding requests and public enquiries — what is left to build

The public site now has four forms that collect things from people who do not
have an account. None of them reach the API: every one calls a method on the
fixtures source and gets an invented reference id back. This is the list of
what has to exist for them to be real, split by where the work lands.

Nothing here is built. Treat the FE as the specification for the request
shapes — the screens already depend on them, so changing a field name is a
change to a working screen.

---

## 1. What the frontend does today

| Screen | Portal path | Data method | Produces |
|---|---|---|---|
| Get onboarded | `/signup.html` | `data.onboarding.request()` | an onboarding request |
| Book a free demo | `/demo.html` | `data.demos.request()` | a demo request |
| Contact | `/contact.html` | `data.enquiries.submit()` kind `contact` | an enquiry |
| Help | `/help.html` | `data.enquiries.submit()` kind `help` | an enquiry |
| Careers | `/careers.html` | `data.enquiries.submit()` kind `careers` | an enquiry |

The self-serve `POST /enterprises/signup` flow still exists in the API and
still works. The portal simply stopped offering it: `/signup.html` is now a
lead form. Putting it back is one file (`v2/enterprise/signup.js`) — no other
screen knows it changed.

### The two contracts the screens already assume

**Onboarding request**

```
POST  (public, unauthenticated)
{ businessName, email, mobile: { countryCode, number }, websiteUrl? }
->  { referenceId, alreadyKnown }
```

`alreadyKnown` is the whole reason this is not a plain create. A second
submission from the same email returns the FIRST request's reference with
`alreadyKnown: true`, and the screen says "we already have you" instead of
thanking them for something it did not record. Two rows for one business
means two people chase the same lead.

`countryCode` is ISO 3166-1 alpha-2, chosen from the picker in
`v2/shared/dialpicker.js`. Its list is generated from libphonenumber's
`getCountries()` — the same source `SUPPORTED_COUNTRIES` is built from — so the
picker cannot offer a country the server will reject. The dial code is display
only and is never submitted.

**Demo request**

```
POST  (public, unauthenticated)
{ name, email, businessName?, mobile: { countryCode, number }, note? }
->  { referenceId, alreadyKnown }
```

Same `alreadyKnown` rule and the same reason: a second booking from one
address is two people preparing the same walkthrough.

Its own list, not an enquiry and not an onboarding request. Somebody can ask
for a demo, ask to be onboarded, both, or one then the other — folding them
together loses which happened, which is the only thing the list is for. It
needs its own table, its own status (`new → scheduled → done` / `no_show` /
`rejected`), and its own staff queue.

**Enquiry**

```
POST  (public, unauthenticated)
{ kind, name, email, message, businessName?, role?, link? }
->  { referenceId, kind }
```

`kind` is one of `contact | help | careers` (`ENQUIRY_KINDS` in
`v2/shared/data/fixtures.js`). One table, one enum column — not three
endpoints. The three screens differ in wording and in who picks the answer up,
not in shape, and three tables would make re-routing a queue a deploy.

Enquiries are deliberately **not** deduplicated. Somebody writing in twice
usually has a second thing to say.

**The in-portal help page** (`/app/help.html`) submits the same shape, with
name, email and business taken from the session and never shown — the fields
are not editable because the real endpoint must take all three from the token,
so anything on screen could only disagree with what gets stored.

It also reads the caller's own history, which is the one endpoint on this list
with a security shape worth stating twice:

> `GET /enquiries/mine` must scope by the **token**, never by an email in the
> query. An address-keyed version is an endpoint that returns anybody's support
> history for the price of guessing their email. The fixture takes an address
> because fixtures have no token; the HTTP source must not pass one.

History needs `status` (`open | answered | closed`), `answer` and `answeredAt`
on the row, plus a staff action to answer one. A ticket list that shows only
what you sent is a list you have to leave to find out what happened — which is
the moment people send the same question again.

---

## 2. Backend work

### 2.1 Storage

- `onboarding_requests` — business name, email (unique, lower-cased), mobile
  country + number, website url (nullable), status, assigned staff, created /
  updated, the enterprise it became (nullable FK).
- `demo_requests` — name, email (unique, lower-cased), business name
  (nullable), mobile country + number, note (nullable), status, assigned
  staff, scheduled slot (nullable), created / updated.
- `public_enquiries` — kind (enum), name, email, message, optional business
  name / role / link, status, answer, answered_at, assigned staff, created /
  updated. Index on `(lower(email), created_at desc)` for the history read,
  and an identity FK once the sender is signed in — the email is how a request
  sent before they had an account still finds them.

Both need:

- A **unique index on lower(email)** for onboarding requests and for demo
  requests. That constraint
  is what makes `alreadyKnown` correct under concurrency — two submissions
  racing must not both insert. Do the dedupe with `ON CONFLICT … DO NOTHING`
  plus a re-read, not a read-then-write.
- An index on `(status, created_at)` — the staff queue reads exactly that.
- UTC timestamps, as everywhere else.

### 2.2 Status, as a state machine

Proposed for onboarding requests:

```
new → contacted → converted
  ↘ rejected        ↑
    (terminal)      └── sets enterprise_id, terminal
```

`converted` must be reachable only by the endpoint that actually created the
enterprise, and must record which one. A status somebody can set by hand that
claims a business exists is a status that will be wrong.

Enquiries are simpler: `new → handled` (+ `spam`).

### 2.3 Endpoints

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/onboarding-requests` | **none** | public; idempotent by email |
| POST | `/demo-requests` | **none** | public; idempotent by email |
| POST | `/enquiries` | **none** | public |
| GET | `/platform/onboarding-requests` | staff | filter by status, cursor paginated |
| GET | `/platform/onboarding-requests/:refId` | staff | |
| POST | `/platform/onboarding-requests/:refId/status` | staff | contacted / rejected |
| POST | `/platform/onboarding-requests/:refId/convert` | staff | **creates the business** |
| GET | `/platform/demo-requests` | staff | filter by status |
| POST | `/platform/demo-requests/:refId/status` | staff | scheduled / done / no-show |
| GET | `/enquiries/mine` | **session** | the caller's own history |
| GET | `/platform/enquiries` | staff | filter by `kind` and status |
| POST | `/platform/enquiries/:refId/status` | staff | |

### 2.4 The two public endpoints are the risky part

They are the only unauthenticated writes in the service. They need, before
they are exposed:

- **Rate limiting by IP and by email**, with a cap low enough that a script
  cannot fill the table overnight. There is existing rate-limit machinery in
  the platform module to reuse rather than invent.
- **A bounded message column** and a request body size limit. The FE caps the
  message at 4000 characters; the server has to enforce its own, because the
  FE is not a control.
- **No enumeration oracle.** The response must not reveal whether an email was
  already known to the *product* — `alreadyKnown` says only that this form was
  filled before, which is information the person submitting already has. It
  must not become "this address has an account".
- **Captcha or equivalent** before the marketing site is public. Worth deciding
  now because it changes the request shape.
- Audit rows for the staff actions, not for the public submissions.

### 2.5 Converting a request into a business

This is the only genuinely new piece of behaviour, and the question to settle
first is **who sets the owner's password**.

`POST /enterprises/signup` does it all in one transaction — enterprise, owner
identity, employment, the business's own copies of the role templates — and
ends in a verification challenge, because the owner chose their own password.
Staff creating a business cannot choose a password for somebody else.

The route that already exists end to end: **create the business, then invite
the owner.** `POST /employees` issues an invitation, and
`/accept-invite.html` already proves the address and sets the password
together. So `convert` should:

1. Create the enterprise (with the business's role templates), in a
   transaction.
2. Create the owner employment as an invitation, not an active employee.
3. Mark the request `converted` and record `enterprise_id`.
4. Send the invitation.

Steps 1–3 are one transaction; step 4 is not, and must tolerate being retried.

There is **no `POST /platform/enterprises` today** — the console can list,
read, suspend and flag enterprises but cannot create one. That endpoint is
this work, whether or not it is reachable outside `convert`.

Make `convert` idempotent on the request's ref id: a double-click must not
create two businesses.

---

## 3. Staff portal work

The staff portal is a separate origin (`:5175` locally) and shares nothing
with the enterprise portal but `/shared/*`. All of this lands there.

### 3.1 The banner

A highlighted banner, on every staff screen, when any onboarding request is
`new`. Counts come from the list endpoint; the banner links to the queue.

It should be loud for `new` and silent otherwise — a banner that is always
there stops being read. Keep the three counts separate — onboarding requests,
demo requests and enquiries go to different people, and one merged number
tells none of them whether it is their turn.

### 3.2 New screens

- **`/app/onboarding.html`** — the queue. Columns: business, email, phone,
  website, when, status, who has it. Filter by status, default `new`.
  Deterministic ordering (`created_at desc, ref_id desc`) so pagination does
  not repeat rows.
- **Request detail** — everything they sent, the status actions, and the
  convert action.
- **`/app/demos.html`** — the demo queue. Same shape as the onboarding
  queue, different people acting on it.
- **`/app/enquiries.html`** — the same list for contact / help / careers,
  with a kind filter. One screen, not three.

### 3.3 The convert action

The screen that creates a business from a request. Pre-filled from the
request, with the fields the form never asked for and the business needs
anyway — country, slug, timezone, currency — filled in by the staff member.

This action is destructive in the sense that matters: it creates a tenant.
It needs a confirmation step showing exactly what will be created, and it
needs to be gated on a staff permission of its own, not on "is staff".

### 3.4 Permissions

Both screens sit behind staff roles. Reading the queue and converting a
request are different permissions — a support person should be able to triage
without being able to create tenants.

---

## 4. Decisions still open

1. **Captcha on the public forms** — yes or no, and which. Changes the request
   shape, so decide before the endpoints are written.
2. **Where notifications go** when a request arrives — email to a shared
   inbox, or only the in-portal banner.
3. **Whether `convert` sends the invitation immediately** or leaves it as a
   second, explicit action after the staff member has checked the details.
4. **Retention** — how long a `rejected` request or a `handled` enquiry is
   kept. These rows are personal data with no account behind them, so the
   Privacy page's answer and the schema's answer have to be the same one.
5. **The three public inboxes** — `Support@wouchh.com`, `Help@wouchh.com` and
   `Careers@wouchh.com` (`CONFIG.enquiryEmails`, keyed by enquiry kind) — have
   to exist and be monitored before the site is public. Mail to them should
   reach the same people the matching form's queue does; an address that
   bypasses the queue is a second inbox nobody remembers to check.
6. **Inside the portal there is one address**, `Support@wouchh.com`
   (`CONFIG.portalSupportEmail`). The per-kind addresses route strangers,
   whose mail has to land in the right pile on the strength of which form
   they used; a signed-in business is already known and should not have to
   decide which of our inboxes their question belongs to. Mail arriving there
   from an address that matches an employee should be attachable to that
   business's enquiry history — the same thread the Help screen shows.

---

## 5. Before any of this is called done

Add live-test steps to `docs/testing-backlog.md` in the API repo, in the same
commit as the change, for:

- a public submission from a real browser, including the duplicate path;
- the rate limiter actually refusing a burst;
- a conversion producing exactly one enterprise, and a retried conversion
  producing none;
- the invitation arriving and `/accept-invite.html` completing against it.
