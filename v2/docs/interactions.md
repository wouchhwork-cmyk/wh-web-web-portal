# Interactions

Story mentions, Mentions, Our posts, Inbox. Four screens, one model.

This file holds the decisions. The code holds the reasons for the small ones;
this holds the ones that would be expensive to rediscover.

---

## 1. The inbox is the page's DMs and nothing else

A reply under a post is published where anybody can read it. A direct message
is not. They are different acts with different audiences and different risk,
and a screen that mixes them makes somebody answer one as though it were the
other.

So the inbox carries `direct_message`, plus story mentions — because a story
mention *is* a DM: Instagram delivers it into the inbox with the story's owner
as the sender. Everything else said in public lives on Mentions or Our posts.

**What this broke, and how it was fixed.** The rule orphaned nine threads that
had no other door. Comment threads are now reachable from the post they sit
under (`POST_COMMENTS[].conversationRefId`) and from the mention that carries
them. There is a check for this; run it when you add a conversation:

> every refId in `EYE_CONVERSATIONS` + `CONVERSATIONS` must appear in some
> lane of `inbox.list`, or as a `conversationRefId` on a mention, a story
> mention, or a post comment.

**The lane counts split with it.** `VOLUME.lanes` counts every channel and is
what Today and Signals mean. `VOLUME.dmLanes` counts only what arrived as a
DM, and is what the inbox tabs mean. Before the split the Abuse tab read 23
and opened on nothing, because nearly all abuse arrives in public.

---

## 2. Every card carries a reading, and says that it is one

The grid of stories Instagram already shows for free. The only thing this
product adds is what the model made of each one:

- **`category`** — `praise` | `complaint` | `enquiry` | `abuse` | `other`.
  The same vocabulary as the lanes, so a complaint found here and a complaint
  found in the inbox mean the same word.
- **`reading`** — the model's own sentence, which is how a person decides
  whether the category is right.

Both sit *below* the customer's own words, behind the label **read as**, every
time. Above the rule is theirs; below it is ours, and ours is wrong sometimes.

**No words, no reading.** A story with no caption gets `category: null,
reading: null` and the card says so. A confident guess off an image we cannot
see would be the one thing on the screen nobody could check.

---

## 3. Closing has three endings

```
done        somebody dealt with it
no_action   read, understood, correctly left alone
not_valid   spam, a wrong tag, not about this business
```

One "closed" state covering all three destroys the only number worth acting
on: a hundred closed comments is excellent if they are `done` and alarming if
they are `not_valid`. `no_action` is a real outcome, not a polite nothing —
most of what arrives wants nothing, and a product with no way to say so
teaches people to answer things that did not need answering.

`reopened` is the fourth state and counts as open. It requires a reason,
because a reopen with no reason is indistinguishable from a misclick, and
keeps `handledBy`/`handledAt` so the record reads as a sequence.

**Observed vs stated, and it must stay separate.** `replied`/`answered` turn
true only because a reply left through this product. Closing never touches
them. That is what makes "closed but never answered" findable, and it is the
case worth finding.

---

## 4. One write path, three objects

Stories (`stm-`), mentions (`mnt-`) and post comments (`cmt-`) are different
objects, but *assign*, *close* and *reopen* mean the same thing on all three.
`findInteraction()` keys off the ref prefix and they share one implementation.

- Assigning is refused for a person who cannot sign in. Workload exists partly
  to find work stranded on a disabled account; this must not create it.
- Assigning needs `conversations.assign`. Replying needs `conversations.reply`.
  Closing needs either. A viewer sees the grid and no controls.

---

## 5. Replies go where the platform allows, and nowhere else

The backend can perform five outbound acts. Three are replies:

| what was replied to | goes as |
|---|---|
| story mention | a **direct message**, in the thread it arrived in |
| comment on our post | a **reply under that comment** |
| comment that mentioned us | a **reply under that comment**, on their post |
| caption that mentioned us | **a comment on their post**, *or* a reply to one of the comments that tagged us |

Only the last is a choice, and it is a real one: a top-level comment addresses
their whole audience, a reply addresses one person. The screen must not pick.

A story reply obeys the **DM** clock, not the story's. The story expiring is
irrelevant — our copy and the thread both outlive it — but the reply window is
not, and the composer is replaced by the reason when it has closed.

---

## 6. Chips, and the one-derivation rule

**OR inside a facet, AND across facets.** The rule that makes chips usable.

Every chip used to be AND-ed with every other, which meant the first thing
anybody tries — "complaints *and* praise" — returned nothing, because no card
is both. Multi-select that punishes multi-selecting teaches people to use one
chip at a time, and then the whole row is a dropdown in a costume.

Within a facet the chips are alternatives, so a second press widens. Across
facets they narrow. `(Complaints OR Praise) AND mine AND waiting 12h+` is the
question somebody actually has, and it is the only combination rule where both
gestures do what they look like.

Nothing about a row of pills announces that rule, so the bar **writes out the
sentence the selection adds up to** — "Showing: complaints or praise, and
nobody has it". The behaviour is learned by watching it once.

Facets: **Where** (page-specific: on ours / on theirs / in a caption / in a
comment for mentions; still up / gone from Instagram for stories), **What it
is**, **Mood**, **Who has it**, **State**, **Waiting**. `only: 'mention' |
'story' | 'comment'` keeps each page to the facets that mean anything on it.

This replaced a segmented control that sat above the chips on Mentions —
two shapes, two logics, two things to learn for one job, and the headline
numbers obeyed one and ignored the other.

Counts describe the **whole** list, not the filtered one — a chip is how
somebody decides whether to press it.

**Every count is produced by running that chip's own filter**
(`interactionCounts`). Not a parallel hand-written tally. This was not
theoretical: `commentStats` had its own `mine` counting open ones while the
chip counted all of them, and nothing would have caught the two disagreeing by
one. A filter added to `INTERACTION_FILTERS` now gets its count for free and
cannot be added without one.

A chip whose count is zero is **disabled, not hidden** — hiding makes the row
jump between loads; leaving it live sends somebody into an empty list to learn
what the chip could have told them.

---

## 7. The card, and what is on it

Seven stacked blocks became five. One primary button and one menu.

- **The head carries who, how big, and when**, the way the app writes it.
  Those were spread between the head and a footer three blocks down, so the
  card read as two unrelated halves.
- **One label for where it happened.** The media corner said "their post"/"a
  comment" while a footer badge said "on theirs"/"on our post" — the same fact
  in two vocabularies, eight centimetres apart.
- **The story's clock lives on the media corner**: time left, or "gone from
  Instagram". Expired is not a failure state and is not toned like one.
- **Actions**: `[Open and reply]` plus `⋯`. Four buttons in a wrapping row
  broke at a different word on every card, so the same control sat in four
  places across one grid. What somebody does forty times a day is on the card;
  rare, destructive and navigational live in the menu.
- **Four numbers in one strip**, identical on both pages. They were four hero
  tiles that pushed the work below the fold — and the two pages used the slot
  for different kinds of thing, work on one and taxonomy on the other.

## 8. The trail

`interactions.history(refId)` returns what happened to one item, oldest first:
arrived → assigned → replied → closed → reopened. Offered from every card's
menu, **to everybody including a read-only role** — seeing how a decision was
reached is not a write, and the person most likely to need it is the one who
was not there when it was made.

Seeded from the row at startup (`seedHistory`) so state and trail cannot
contradict each other on first load, then appended by every write. There is no
second source of truth about an item's past: the list *is* the past and the
fields on the row are a cache of its last entry.

**What was said is part of the record.** "Alex replied" is bookkeeping; the
words Alex sent are what anybody reading it back actually wants.

## 9. Things that caught us

- **`endsWith` on a path.** `"app/story-mentions.html".endsWith("mentions.html")`
  is true, so two nav items lit up as current. Compare whole paths.
- **`me` comes from two places.** `data.me()` applied the view-as narrowing;
  most screens take `me` from the page context, which did not. The harness was
  narrowing the copy nobody read. Narrowed centrally in `requireSignIn` now.
- **`label()` capitalises**, so badges read "Answered". Probe assertions on
  badge text must be case-insensitive.
- **A story's 24 hours is not the DM window's 24 hours.** They coincide, and
  a comment in the data layer claimed they were the same number. Binding them
  would mean that if Meta moved the DM window to 48h, every story page would
  quietly start claiming stories last two days. `CONFIG.story.lifetimeHours`
  is its own value and deliberately not `replyWindow.dmHours`.
- **"The last day"** was the story page's heading over rows 27 and 32 hours
  old — the kept-after-expiry ones, which are the point of the screen and the
  one thing the title denied.
- **Chrome `--screenshot` hangs on this machine** but still writes the file;
  `--dump-dom` is reliable. Drive the screens with a probe, and run shots in
  the background.

---

## 10. A mention has a post, and the post has a comment section

A mention used to be a flat row with nothing on it saying which post it sat
on. That is wrong about the thing being modelled: a post where four people
have tagged us is **one situation**, and the risk it carries is two agents
opening two of those rows and both replying, neither aware of the other.

Every mention now carries `mediaRefId`, and **a comment that tags us is a
mention in its own right** — its own assignee, its own ending, its own
`replied` flag. It used to be a `taggedComments` entry hanging off the caption
mention: a reply target with no state, so "has anybody dealt with this one?"
had nowhere to be answered. Reply targets are derived from the sibling rows
now, so there is one model rather than two that could drift.

### What Instagram gives us, and what it withholds

The backend keeps up to `MENTION_POST_COMMENTS_KEPT` (50) comments per
mention — also all the platform returns in one page. Three constraints, all
in the API repo's `docs/platform-limitations.md` §1.4:

| | |
|---|---|
| **No author** | `username`, `from` and `user` all return 200 with the field *absent*. The single exception: the comment that **tagged us** does carry its username. The mention is the grant and it does not extend to the people around it. |
| **Text is optional** | Some comments come back with no `text` at all and no field combination recovers it — a GIF or sticker arrives as a timestamp and a like count. Dropped rather than drawn as an empty bubble, and counted. |
| **Unanswerable** | A comment on somebody else's post can only be replied to if it tagged us. Nothing else in the list carries an action, because nothing else can. |

So the section is drawn as Instagram draws it — avatar, bold handle, text
running on in the same line, time and likes beneath — with the anonymous rows
plainly unattributed and the fact **said once above the list**, never as a
shrug repeated against fifty rows. The rows that tagged us are lifted with an
accent edge but stay in time order, because their place in the thread is part
of what the section is showing.

**Only for posts that are theirs.** Where the post is ours we hold the real
comment section — named, replyable, moderatable — and the screen links there
rather than showing a worse copy of our own data.

## 11. The reply picker names the audience, not the mechanism

Two targets on a caption mention were labelled "Comment on their post" and
"Reply to a comment that tagged you". Both name the *mechanism*, which is
nearly identical between them, and bury the stake: a top-level comment is
addressed to the post's entire readership — on a 2.1M-follower round-up that
is a public statement — while a reply reaches one person in a thread most
readers never open. Choosing wrong is not a formatting mistake.

The audience leads now, the mechanism explains it, a four-bar diagram shows
where the reply physically lands, and they are **radios rather than buttons**:
two bold labels side by side in a composer read as two *send* actions. The
comment picker shows whether each one was **already replied to**, which is the
control best placed to stop a second reply under the same comment.

> `.targetpick` never set `color`, and the base `button` rule paints every
> button white-on-accent — so every one of those explanatory sentences
> rendered **white on white** and had never once been visible. It was in the
> DOM the whole time, which is exactly why reading the markup never caught it.

## 12. Internal notes — why, not just what

The trail recorded *what* happened: handed to Sam, closed as not valid,
replied. It could not record *why*, and why is the part that does not survive
in anybody's head until Monday. "Closed as not valid" with no note is a
decision the next person can only trust blindly or redo.

- **Attached to the action**, not offered as a separate chore — a note somebody
  has to remember to go and write does not get written. Assign, close and
  reply each take one; there is also a standalone *Add a note…* for somebody
  who looked into a thing but is not the one who will act on it.
- **Optional everywhere except reopen.** Forcing a sentence out of somebody
  closing their fortieth piece of spam produces forty notes saying "spam" and
  teaches everybody to ignore the field. Reopening is rare, contradicts a
  colleague's decision, and the reason is the whole value of the record.
- **One validator** (`cleanNote`) for all four: trim, 280, refuse the empty
  one where it is required. Validated **before** anything is written, so a
  note over the cap cannot leave the row handed over with the reason binned.
- **Never drawn like a reply.** One box publishes to Instagram under the
  business's name; the other is read by colleagues and nobody else. That is
  the largest difference between two adjacent controls here, so they share no
  styling, the note is tinted and labelled, and it says on its face where it
  does not go. The trail quotes a reply and marks a note *Internal*.
- **The most recent one is on the card**, with its author and a count of the
  older ones. A note filed only into the history is a note nobody reads.

## 13. The filter bar is tiered, and the facets are complete

Twenty chips in six equal facets stood above a list of nine rows — more
controls than content, every facet at the same volume, one undifferentiated
run of pills. Nothing was wrong with any single chip; the fault was that
**decisions and description were drawn identically**.

Groups marked `primary` (who has it, waiting, what it is) stay on screen with
their counts. The rest live behind one disclosure **that says how many are on
inside it** — without that number the drawer is a place a filter can hide, and
a list quietly shorter than it should be with no visible cause is the worst
bug this bar could have.

Two facets did not cover their own data:

- **Mood** offered `unhappy` and `happy` over four stored values, so the
  neutral rows and the ones the AI could not read — a third of the list — sat
  outside every chip in the facet. It is now the full scale, written worst to
  best because it *is* an order, with `unclear` set apart at the end: not a
  fifth point on the scale but the absence of a reading, and the most useful
  chip of the five, because a tag nobody could read the tone of is one a
  person should read.
- **What it is** offered four categories over five values; anything the model
  returned as `other`, or with no category at all, was unreachable. One
  `Not categorised` chip closes it. **Where a machine abstained is where a
  person is most needed, and that was the one state with no door.**

`answered` also moved out of `state` into its own `reply` facet with a
`We replied` sibling. It was never an alternative to "still open" — a row can
be both and most are — and on the mentions fixture it read 9 of 9, selecting
the entire list from inside a row of chips that each cut it down.

The four-numeral summary strip above the bar is **gone**: three of its four
numbers were the chips twenty pixels below it in a bigger typeface. One
derivation, two surfaces, and a guaranteed disagreement the first time either
was changed. The total — the only one that was never a chip — now heads the
bar.

## 14. More things that caught us

- **`.postwrap` clipped its own contents.** The wrapper capped at `86vh`
  while its single grid row was still sized to content, so a tall left column
  ran the row to 1398px, the wrapper clipped at 877, and everything below that
  line was gone. The composer sat at 1086px: present in the DOM, correct in
  every test that queried it, invisible on screen. `grid-template-rows:
  minmax(0, 1fr)` lets the row shrink below its content so the columns' own
  `overflow` does the scrolling. **A probe that asks "is the composer there?"
  cannot answer "can anyone see it?"** — that one needed geometry.
- **`[object HTMLSpanElement]`, again**, this time in the reopen note.
  `time()` returns an element and it was dropped into a template literal.
  Same trap `authorHead` fell into; interleave nodes, never interpolate them.
- **Two of my probe assertions were wrong, not the product** — they expected
  the caption mention inside its own comment section. A caption mention *is*
  the post; splicing it in would put the thing you are looking at inside the
  list of reactions to it.

## 15. A person may overrule the reading

The reading is the model's claim, labelled as one on every card — and until
now nobody could act on disagreeing with it. That is the wrong way round: the
category is what the lanes route on, what every chip counts and what the
filters select, so a reading the model got wrong filed the row wrong
permanently **and taught the counts to be wrong with it**.

`correctReading(refId, { category, mood, note })` takes both halves at once,
because they are one judgement — somebody who decides this is a complaint and
not praise has almost certainly also decided it is not a happy one, and making
them reopen a second dialog is how a half-corrected row happens.

**The corrected value becomes the row's value.** It is what the product now
believes, and every surface should say the same thing — the badge, the chips,
the counts, the filters all move together. What the model said is *not*
discarded; it moves into `correction.wasCategory` / `wasMood`:

1. It is the **only free measurement of the model we will ever get**. How
   often people correct it, and in which direction, is the signal that says
   whether a prompt change helped. Overwriting in place destroys the before,
   and the before is the whole experiment.
2. A row a person has checked is worth more than an unreviewed one, and
   nothing else would say which this was.

A **second** correction keeps the *model's* originals rather than the first
person's answer, or two edits erase what the model actually said. A correction
that changes nothing is **refused**, not written as a no-op: an empty entry in
the trail is somebody appearing to have overruled the model while changing
nothing, which is worse than no record.

**The sentence stays the model's.** It is not editable. Letting somebody
rewrite it would put a human paragraph under a label reading *read as*, and
that label is the one claim the block exists to make honestly. Where they want
to say more, they leave a note (§12).

The vocabulary — including `null` for *Cannot say* and *Cannot tell* — is
served from the data layer, never typed into the dialog, for the same reason
the filter list is: the same list validates the write, so the screen cannot
offer an option the write refuses.

## 16. One person, everywhere they have touched us

A handle is written on every card, in every comment section and on every
thread. It was a dead end on all of them. It now goes to a person page that is
reachable **by handle** as well as by ref, because the handle is all those
surfaces know.

**The page has two shapes and the difference is not cosmetic.**

| | Has messaged us | Only ever tagged us |
|---|---|---|
| Scoped id | yes, from the conversations edge | **no** |
| `getInstagramUserProfile` | picture, real name, follower count, verified, **and both follow flags** | unavailable — it is keyed on that id |
| `business_discovery` | — | refused `(#10)` until App Review |
| What we can show | all of the above, plus everything observed | **only what we have observed** |

So the platform fields are `null` rather than defaulted, and the page draws
nothing where it knows nothing: no follower count, no "not verified" badge.
*We do not know their follower count* and *they have no followers* are
different claims and only one of them is ours to make. A page that looked
identical for somebody with nine threads and somebody who tagged us once would
invite the reader to assume a relationship that does not exist — and then to
write a reply in a voice that assumes it too.

**Everything else is observed, and works for both.** The page used to count
`conversationCount` and call that the relationship, which quietly said that
somebody who has tagged us in four posts and never opened a DM has no history
with this business. They have four. A tag is an interaction; so is a comment;
so is a story. The headline number is now every surface, with a breakdown
beneath it — four threads and four tags are a different relationship from
eight of either — then what they keep coming about (the model's words pooled
across **everything**, not only threads), what they send and how it sounds,
and a grid of every post, story and comment of theirs with its reading, its
state and its metrics.

## 17. A tag in a post is not a message, and never reaches the inbox

Two things arrive from Instagram and they are not variants of each other.

A **story mention** is delivered as a message in a DM thread, with the story
owner as the sender. It is in the page's real inbox, and the Story mentions
screen is a second view of the same thing.

A **tag in a post or a comment** is a mention notification. It is readable
where it was written — under that post — and nowhere else. There is no thread,
no sender, and no field combination that produces one.

The fixtures used to disagree with this and the screen was built to match:
each mention carried a `conversationRefId` whose single "message" was the
post's own caption, and the detail drew it down the right-hand column as
though somebody had sent it to us. Nobody sent anything. Two of those
conversations existed only to hold a caption (`cnv-0120`, `cnv-0124`); they
were already filtered out of the inbox list, which hid the fault instead of
fixing it — the rows still existed, so one tag counted twice on a person's
profile, once as a mention and once as a thread.

Now: `mention()` returns no conversation and no messages, the mention detail's
right column is the reply, and the only link out of a mention goes to the
person, not to a thread that does not exist.

## 18. Up from one tag to the post every tag shares

Somebody opens one complaint and reads a comment section with three more of
the same underneath. The next question is never about the comment they opened
— it is *how many of these are there, and who has them* — and from inside one
mention it could not be asked. You could step sideways to a sibling; you could
not go up.

`mentionPost(mediaRefId)` is that level: the post, its owner, every tag we hold
on it with its state, and the whole comment section unmarked. The crumb into it
appears only where there is a second tag, because a post with one tag has no
level above it that says anything new.

## 19. Where this stands: one block, not three

The detail used to stack a note strip, a row of status chips and a reopen
paragraph flush against each other. Everything was on screen and nothing could
be read — three fragments of one story, in three voices, in the order the code
appended them.

It is one block now, with a caption that says what you are about to read, the
state in one line (what it is, whose it is, whether a reply ever went), and
then *how it got there*: the last three history entries, each with who did it
and what they said, drawn by the same function that draws the full history
behind the button. Moving from the summary to the whole account never means
re-learning the shape.

## 20. The note is part of sending, not a feature beside it

`＋ Add an internal note` sat next to Send as a toggle. That put it in the
wrong place twice: it read as a separate facility, used only when somebody
remembered it existed, and it was not attached to anything in the writer's head
— the same box before you have decided to send could be about the customer, the
account, tomorrow.

Send now opens one step: where this lands (the picker's own words and diagram,
repeated), what goes out (the reply, because a long one has been scrolling past
its own top for a while), and the note, labelled as belonging to **this reply**.
Never required. The data layer has always stored it attached to the `replied`
entry; the UI now collects it the same way.

## 21. Two questions about a person, answered apart

**Are they a customer?** Have they come to this business at all — a message, a
tag, a comment under one of our posts, a story. All four count. Treating a DM
as the only one that counts was wrong: most of the people this product exists
for never open a DM.

**Can we know anything about them?** Only if they have *messaged* us.
`getInstagramUserProfile` is keyed on the scoped id the conversations edge
hands over, so somebody who has only ever tagged us is a handle and nothing
more — no follower count, no verification, no follow relationship.

The two come apart constantly, and the page answers them separately:

| | customer | knowable |
|---|---|---|
| messaged us | yes | yes |
| only ever tagged us | yes | **no** |
| owns a post somebody else tagged us under | **no** | no |

That third row is the case the product kept losing. If `@aisha.noor` tags us in
a comment under `@the.bristol.list`'s round-up, Aisha is a customer and the
listings account is not — it has never said a word to us, and its handle is on
our screen only because the Graph API names the owner of a media
(`media{username}`). It still gets a page: a handle, and every post of theirs we
were tagged on, each naming who did the tagging.

## 22. No People list

We can build a browsable directory of everybody who has ever spoken to the
business. We do not. A list people can sort by follower count is a different
product with a different relationship to the people in it, and nothing on it
answers a question somebody actually has at nine in the morning.

The person page stays, reached the way the question is actually asked: from a
handle on something they did. The one genuinely useful number the list carried
is on Today — how many people are behind all this, and how many are waiting —
where it changes what you do. Its reach figure is a **floor** and says so:
Instagram will not size anybody who has never messaged us, so every unknown
counts as nought in that sum.

## 23. The inbox is a chat screen

A DM thread is the single most universally known interface in this product.
Everybody who will ever open it has read thousands of them.

It was a card holding a stacked list of grey boxes, each captioned with the
sender's name and a timestamp, **both sides on the left**. Everything you
needed was on it, and the one reading that should come for free — who said
which — had to be read off a label.

Now it is the shape everybody already has in their hands, and each borrowed
part does a job:

- **Sides.** Theirs left, ours right. The only thing that has to be instant.
- **Groups.** Consecutive messages from one side are one block with one
  timestamp under it, square-cornered where they meet. Four bubbles each with
  its own name and time is four interruptions for one turn.
- **Days.** A centred separator where the date changes. "Two days ago" is the
  most important fact in an unanswered thread and a row of relative timestamps
  hides it.
- **The avatar**, once per inbound group, bottom-aligned with the bubble —
  not with the group, which put it beside the timestamp instead of beside the
  message.
- **A composer that is a pill**, with Send inside it, growing with the text to
  a cap. Enter sends, shift-Enter breaks the line; the other way round in a
  chat window is a daily tax on whoever types fastest.

Ours and kept: delivery status on our own messages, withheld bodies behind the
consent click, and the story card — Instagram shows a story mention in the DM
as a thumbnail, so somebody reconciling this screen against their phone is
looking for exactly that.

Warnings about the thread sit **above** the conversation, never inside it. A
note rendered between two bubbles reads as something somebody said.

Story mentions open the same screen, because it is the same conversation: a
story mention is delivered as a direct message with the story owner as the
sender. One renderer, `chatThread`, draws both — `threadMessage` is gone.

## 24. A check that reads the code, not the import list

`avatar is not defined` reached a screenshot. The module parsed, every named
import resolved, and the page died the moment the function ran — which on a
lazily-rendered pane is not at load time, so even opening the app can miss it.

`tools/exports.mjs` now also looks the other way: a name the shared modules
export, called as `name(`, in a file that neither imports nor declares it.
Narrow on purpose — it is that bug class, not a scope analyser.

The first version of the check excluded `shared/ui.js` and `shared/gallery.js`
from the scan, which excused the exact file the bug was in. Verified by
reintroducing the bug and watching it fail.

## 25. The design pass — what was wrong, and what it was measured against

A sweep over every screen in both portals, taken one at a time with a
screenshot open. The rule throughout: **a mark earns its ink.** The findings
grouped into five kinds.

### Colour that was carrying no meaning

- The strongest number on Today, Dashboard and Workload was accented by
  **DOM position** — `.heroes .hero:first-child .hero-n`. Emphasis now comes
  from the tile's tone, so the amber number is the one that needs somebody.
- Signals drew a no-majority mood row in the **accent blue**, a fourth hue on
  a chart whose own key lists three, and the colour this product uses for
  "you can press this" and nothing else. Neutral grey is in the key; blue was
  not. The missing `.chart-col.flat` fill that this exposed had been drawing
  **seven invisible columns** under the Oat milk peak label.
- The mood fills were the status green and red. Measured in OKLab with the
  three common kinds of colour blindness simulated, happy/neutral came out at
  ΔE **3.5** under deuteranopia and **12.1** at normal vision — below the 15
  floor that no legend can buy off. The replacements were searched for rather
  than picked: `--mood-happy #3d9466`, `--mood-neutral #5d5d5d`,
  `--mood-unhappy #e24135`, which measure 16.5 / 28.2 / 23.9 normal and 10.8 /
  8.0 / 8.0 at worst under CVD.
- Workload's "What kind" was a five-segment bar with **no key anywhere on the
  page**, and two of its five lanes shared a fill, so abuse and complaints
  were the same colour. Five hues that stay apart under CVD do exist — the
  best semantic set lands at ΔE 8.8 — but only by dragging complaints to brown
  and praise to olive. The cell now **names** the biggest lane and draws its
  share against the rest. One fill and a grey remainder, and the word carries
  the identity.
- The tally strips under Our posts wore four hues across two twelve-pixel
  lines on every tile. Mood keeps its two; everything else is a census and
  wears the text ink.

### Charts that drew the wrong quantity

- Both Dashboard lines were **filled to zero**. On a chart whose subtitle says
  "the gap is the thing this product exists to close", that drew a grey slab
  from Arrived down to the floor and left the gap as the only thing with no
  ink on it; on the second chart the upper fill sat **on top of** the Industry
  line it was being measured against. The band between the two lines is now
  what gets shaded, and it is labelled where it sits — "364 unanswered that
  day", "2 points ahead" — computed at the point the label stands on.
- A single series may still be filled. One area is a magnitude; two
  translucent areas over each other are a mess.
- Seven days across a full-width card came out **160px wide and 90px tall** —
  bars wider than they were high. Capped, and the zero line every subtitle
  claims is now drawn.
- Signals printed the same three dates **seven times**, once per row, each
  wrapping onto two lines at sparkline width. The card header states the week
  once; the days survive in the hover.
- The moment page's chart was handed no dates at all — `signals.moment` sent
  them and `moments.get` did not — so it drew seven bars whose hover said
  "Day 4".

### Layout that left holes

- `.heroes` was a fixed four-column grid, so Workload's three tiles stopped
  three quarters of the way across beside a full-width card: the page read as
  though something had failed to load.
- The inbox was **content-height**, so a one-message thread drew a small box
  in the top right of an empty window. It is now a fixed frame with two
  scrolling columns and the composer pinned, which is what every messaging app
  people already use does — and a short thread sits at the bottom against the
  composer, with long ones opened at the newest message.
- Gallery card heads ran name, followers, likes and age into one sentence that
  wrapped to three lines for some people and two for others, so every square
  tile started at a different height. Two lines, always: who and when on top,
  how big and how they sound underneath.
- Prose ran the full width of a 1,140px card — about 150 characters a line.
  `--measure: 74ch` now caps page subtitles, card copy, notes and `p.hint`.

### Words that were wrong

- `stamp()` printed `17/12/2026, 02:34:18` — the ambiguous day-first format
  `dayLabel` exists to avoid, with seconds nothing here is decided by. It is
  the hover on every relative time and the printed value across the audit log
  and the staff console.
- The moment page printed that machine timestamp as its headline date.
- "1 story tags", "1 likes".
- Workload's Who cell ended "no role ·" when the badge beside it wrapped.
- The person page's heading said **"A person"** over a card reading
  `@aisha.noor`, and every one of them was called "A person" in the browser
  history. `setTitle()` renames the page once the thing it is about arrives.

### Things said twice

- "487.2k followers" sat in the account header and in the first tile below it,
  the same figure at the same size eighty pixels apart.
- The notice bar sat **above** the page head, so three live notices pushed
  "Today" four hundred pixels down, under furniture. Named first, then told
  what needs doing.

## 26. The screens the design pass had not reached

§25 swept seventeen screens. Eleven were never opened: Settings, Billing, the
Activity log, Profile, Permissions and in-app Help on the business portal, and
Businesses, AI keys, Assistant defaults, Rate limits and Staff on ours. This is
what was in them.

### The tone with no rule

`note('info', …)` is the most-used of the four note tones — **twenty-one call
sites across fourteen modules** — and `.note.info` did not exist in the
stylesheet. Every one of them had been rendering as bare text with some
padding: no fill, no border, no colour, indented to a box that was never
drawn. It is on Today, the Dashboard, Signals, Workload, Mentions, Story
mentions, Our posts, the Inbox, Partnerships, a person's page, Alerts, Your
account, Permissions and the Activity log.

It survived §25's sweep because unstyled prose looks exactly like prose. It
was only obvious on the Activity log, where the note sits above the card
rather than inside one and so had nothing to pass for.

The fill is neutral rather than the accent: most of these are explanations and
empty states, and twenty-one accent-blue blocks would be the product raising
its voice to say "nothing watched yet". `--info-soft #e4e8f0` is stepped
darker than the four tints it joins because a grey has no hue to be told apart
by — 1.15 against the page and 1.23 against a card, where the existing four
manage 1.03–1.07 and 1.10–1.15.

### Dead gutters

- `facts()` carried `width:40%` **inline** on its key column, which in a
  1,140px card is **456 pixels** between "Name" and the name. It is used by
  nearly every detail screen in both portals. The column now shrinks to its
  longest key, so keys share a right edge and values share a left one.
- `input, select, textarea { width: 100% }` drew Settings a time-zone select
  **1,120px wide** to hold "Europe/London", and sized the choice of a fallback
  owner identically. Width is a claim about how much a thing matters. Capped
  by what the control holds: 420px for a line, the prose measure for a
  textarea, 180px for a number or a date.
- `.field .help` was the last prose in the product still running full width.
- Numeric table columns took an equal share of the table, so "People: 4" was
  as wide as the name of the business. `td.num` and a new `td.tight` shrink to
  content and give the width back to the columns made of words.

### Billing could not be scanned down its own price column

The comment above `.prodprice` says the money is right-aligned and tabular
"so a column of amounts can be compared by eye — the one thing a reader does
on a billing page". The layout defeated it: the state badge sat after the
price as an ordinary flex item, so its width — "Active" against "Included,
always" — pushed each row's price left by a different amount. The amounts
landed at **1325, 1264 and 1380 pixels**, and the total at 1380. A total that
does not line up with the lines it totals looks like an arithmetic error.
Fixed with a fixed-width column for the state.

Two more on the same card. The `:not(.on)` rule that makes unsold products
recede was also greying **the total**, because the total row carries no `.on`
either — the one number somebody opened the page for was printed in the ink
reserved for things they have not bought. And a free line said it three times
in three columns: "Free", then "free, always", then a badge reading "Included,
always".

### Fifteen marks of ink distinguishing nothing

The Permissions page shows only what you hold, and printed **"✓ YES" against
all fifteen rows**. Its own neighbouring comment condemns exactly this, having
removed "via Owner" from the same fifteen rows for the same reason. A second
encoding of a constant is not redundancy.

The seven groups were seven full-width cards stacked vertically — 1,250px of
scrolling, each card a 1,140px box around a 300px sentence. One card, groups
side by side.

Their headings were our schema: Conversations, Employees, Connections,
Customers and, worst, **Enterprise** — our word for the reader's own company,
appearing nowhere else in their portal. They now carry the names of the
screens in the nav, so a group is findable from the thing it governs.

### Things that were simply wrong

- **`when()` rendered every future timestamp as "just now."** Each branch
  tested a signed difference against an ascending ladder, so anything still to
  come went negative and fell through `minutes < 1`. A bucket resetting in
  twenty minutes, an invitation expiring in six days, a reply window with
  hours left on it — all "just now", silently, on the screens where the whole
  point of the timestamp is that it has not happened yet.
- **"Openai"**, on three staff screens. `AI_PROVIDERS` has carried the correct
  spelling all along; the screens title-cased the id instead. The AI keys
  screen could only reach that list by calling `aiSettings()` with a
  **hardcoded tenant id**, and Assistant defaults could not reach it at all.
  Now `data.platform.aiProviders()`, which belongs to no business.
- `portalSupportEmail` and all three public addresses were capitalised —
  `Support@wouchh.com` — printed as the link text a customer copies.
- The staff Permissions page told a platform admin that fifteen more
  permissions exist, that an owner could widen one of their roles, and to go
  and look at the Team screen: a person who does not exist, a role they do not
  hold, and a screen this console does not have. It contradicted the sentence
  directly above it, which says staff roles decide this instead.
- Rate limits printed **"1 bucket(s)"**, and listed the buckets in fixture
  order — the one at 10% sat below the one at 82%, on the page whose own
  opening comment says the number that matters is headroom and that finding
  out late is the failure. Sorted worst-first.
- `field('', …)` rendered an empty `<label>` with a bottom margin, so Help's
  textarea sat under a gap with nothing above it.

### Colour saying two things at once

- The Activity log tinted "spoke as the brand" rows with the **accent** while
  the badge in their own last cell was **amber** — the same fact in two
  colours three inches apart, one of them the blue this product uses for "you
  can press this". The tint now matches its badge, with a left rule so a run
  of them reads as one group.
- **Two filled red "Disable" buttons** were the most prominent thing on the AI
  keys page: the eye reached the destructive action before the name of the key
  it would destroy. A per-row destructive action is outlined now; the red fill
  stays where it belongs, on the confirm.
- "Signed in as: **platform staff**" wore amber on a console where everybody
  is platform staff and a permanent purple banner already says so.
- Two explanatory notes wore amber — a staff role's reach, a key being
  write-only. Neither is a hazard. Assistant defaults ended on a card whose
  entire contents were a second box, and that box was amber too, so a six-row
  page carried two warnings and taught the eye to discount both.

### A proportion drawn as a proportion

Rate limits rendered headroom as `98 (10%)` in a pill — a part-to-whole fact
as two numbers, making comparison an arithmetic exercise on the page that
exists to make it a glance. A bar carries the shape, the count beside it
carries the figure, the colour is the third signal and never the only one.

### Repetition, again

The Activity log stamped `21 Dec 2026, 08:30` on every row: nine copies of
"Dec", nine of "2026", three of "21", and the two digits that told them apart
arriving last. It now uses `time()`, like every other table in the product,
which keeps the exact moment on the element's title.

## 27. Two controls that were in the wrong place

Both of these were asked for from the screen, which is the useful kind of
report: not "this is broken" but "why does it work like that".

### Roles were edited on the measurement screen

`Workload` had two verbs behind one Manage button: move somebody's threads,
and change which roles they hold. They were gated separately and documented as
deliberate, and the gating was right — but the placement was not.

Workload exists to answer *is the work in the right hands today*. It is a
screen somebody opens when a queue is going stale. Hanging the only control
over what a colleague may do off a panel there means the permission model is
reachable **only by a reader who has already gone to look at how hard that
colleague is working** — and invisible to anybody who goes looking for it
where the roles are defined, which is Team.

So it moved to Team, next to the role catalogue, because the two are one
question asked from opposite ends: *what does this role grant* and *who holds
it*. The Roles table counts the people in each role; the new editor changes
which role a person is counted in. The last-owner rule travelled with it.

Workload keeps a sentence pointing at Team, shown only to readers who hold
`roles.manage` — a pointer to a door you cannot open is worse than no pointer.
Its row button is now gated on `conversations.assign` alone, so the panel no
longer opens for somebody with nothing in it to do.

### "Move all 23" was the only thing you could do

The panel offered one button, and the file said why: *doing it a thread at a
time means it gets half done*. True for the case it was built for — somebody
leaves, and everything with their name on it has to go at once.

That is the rarer case. The ordinary one is a colleague buried under three
particular threads, and moving all twenty-three does not answer it; it just
moves the burial somewhere else. The bulk button was a correct answer to a
question nobody was asking most days.

Both now exist. The threads are listed with a tickbox each, oldest first, and
the primary button counts what is ticked — *Move the 2 picked*, so the press
and the thing it does are described by the same number. Moving everything
survives beside it as its own labelled count. One destination picker serves
both, and it still offers *nobody*, which `assignMany` could never do: that
method requires a real employee, so sending work back to the open queue needed
a method of its own.

`team.reassignAll(from, to)` became `team.reassign(from, to, { refIds })`,
where omitting `refIds` means everything. A thread that is not open, or not
theirs, is refused outright rather than skipped — a partial success reported
as a success is how people stop trusting bulk actions.

**Ordering is load-bearing.** Oldest first is not a default; it is what makes
*Showing the 4 oldest of 23* an honest heading when the list is shorter than
the count beside it. Where nothing can be listed at all — the stranded case,
somebody who left months ago — the list and its button stay away entirely
rather than drawing an empty box above a button that could never be pressed.

### Three things found while looking

Not asked for, but in the files being opened.

`workload()` read `c.handle` and `c.lastAt`. Those are the keys the thread
*builder* takes; what it writes are `customer.handle` and `lastMessageAt`. Both
had been `undefined` since the method was written, and nothing noticed because
nothing read `openThreads` until the move list did. The oldest-waiting figure
fell back to `undefined` for any thread without an explicit `waitingSince`.

The stylesheet had an orphaned declaration block — `.permwhat`'s body, left
behind when §26 deleted its selector. CSS error recovery does not skip it: it
consumes the stray declarations as a selector, keeps reading until the next
`{`, and swallows **the following rule whole**. The rule after it was `.chat`,
the DM thread container, which had silently lost its padding and gap. There is
now a check for the shape, because a balanced brace count does not catch it.

`.pick-main` was sized to its own content, so a subject longer than the line
beneath it would have ellipsed at ~340px with 800px of row standing empty.
Clipping should mean *too long for the space*, never *the layout declined to
use the space it had*.

## 28. The note that travels with the work, and a net for silent bugs

### The move list says how each thread sounds

A list of four subjects does not tell you which one is somebody angry, and
that is the thing you are sorting on when you decide what to hand over. Each
row now carries its mood beside the subject — the word, with the colour as the
second and redundant signal, from the same `MOOD_TONE` map the mention cards
use. It is exported now rather than copied, for the reason `TONES` in `ui.js`
is one map: otherwise "happy" is green on one screen and grey on the next.

### A move can carry a reason, and the reason lands on the thread

Moving work used to be mute. The person who picked a thread up next inherited
it with no idea why it had arrived, and the only record was a line in the
account's Activity log — a screen they are not looking at and may not be able
to open.

So the move takes an optional note, capped at 280 like every other note in the
product, and writes it in **two** places for the two different readers:

- `conversation.handover[]`, read at the top of the thread, above the
  conversation and never inside it. This is the only screen the person who
  inherited the work will open.
- the Activity log entry, so an owner scanning what everybody has been doing
  sees the reason without opening anything.

The move itself is recorded whether or not anybody explains it, so a thread
can answer "how did I end up with this" on its own. Notes are rendered; bare
moves are not — a line reading "Sam moved this" teaches nobody anything and
would push the real notes down the block.

### Watching the reads, because `undefined` hides everything

§27 found `c.handle` and `c.lastAt` by accident. That was luck, and the shape
of the bug guarantees there would be more: JavaScript answers a question about
a key that is not there with `undefined`, which is indistinguishable from a
key that is there and empty. No import check, export check, module parse or
screenshot can see it.

`tools/shapes.probe.html` sets a flag that makes the data seam wrap everything
it returns in a proxy, walks all thirty-two screens, and reports every
property read that could never have resolved. A key that **no object anywhere
in the run carried** is almost certainly a wrong name; one that other objects
do carry is an optional field read defensively. That split is what makes the
output short enough to read.

It needed one correction of its own before it was worth anything: every
navigation builds a fresh module graph, so the first version had each screen
erase the findings of the one before it and reported only the last page
visited. It found five things that way, and thirty-six once it merged.

**What it caught:**

`brief.dashboard()` and `brief.today()` returned `F.UNANSWERED` raw, while
`questions.list()` mapped the same rows and attached `savedReply`. The
Dashboard reads `q.savedReply` to choose between "Answer written" and "Write
one answer →". It was `undefined` on every row, always — so the screen told
the owner to write four answers **that had already been written**. The row had
two states and only one of them could ever be drawn. All three callers now go
through one `withSavedReplies()`.

`mediaTile` ended its chain in `|| 'image'`. A mention gives up the media's id
and its owner and not its type, so every tile in the Mentions grid and every
tagged-in tile on a person page was printing a format nobody had told us —
three lines under a comment about not repeating fields we cannot trust, and
worse than that comment's case, because there was no field at all. The chip is
now absent where nothing says, which is how the follower count twenty lines
below has always behaved.

**What it reports and is not a bug:** `correction` is written only when
somebody overrules a reading, and no fixture seeds one. Reading it is correct;
what the gap marks is that the corrected-reading branch — the `changed to`
label, `.reading.corrected`, `.reading-was` — never renders in the prototype.
Left as a note for whoever writes the next fixture rather than fixed by
seeding one, because changing a mention's category and mood moves the tallies
several other screens are asserted against.

### Classes checked, and found clean

A second sweep cross-checked every class name the code produces against every
class the stylesheet defines. It would have caught `.note.info`, which shipped
unstyled across fourteen modules. Today it finds five classes with no rule and
all five are deliberate: `.failed` is a marker the probes read and is already
styled as `.note.bad`, and `.emptypane`, `.relpost`, `.reading-none` and
`.viewas-list` are wrappers whose children carry the styling.

---

## 29. The note on the bubble, and the menu that would not come inside

Two complaints about the same panel, and both of them are about a thing
existing somewhere other than where it is wanted.

### The note was in two places, and neither is where the question is asked

Sending a reply offers a note, and that note was already recorded twice: on
the item's history trail, and in the account's Activity log. Both are right
and neither is read by the person who needs it. The trail is a dialog you
have to know to open. The Activity log is read by an owner, scanning what
everybody has been doing, and by nobody else. The person who actually needs
the note is the one scrolling the thread a week later, looking at a reply a
colleague sent and wondering what they knew when they sent it.

So the note is now **marked on the reply itself**, in the thread, wherever the
thread is drawn — the story mention panel and the inbox both, because they are
one function and one conversation.

**Marked, not printed.** Printing the note inline would drop a sentence we
wrote for ourselves into the run of what was actually published to a customer,
in the one screen in this product where that difference has to be readable
without thinking about it. The mark sits outside the bubble, in the gutter, in
the amber every internal note in this product already wears — the note box,
the trail entry, the strip on the card. And it carries the word *Note*, not a
glyph on its own: an unexplained icon on a chat line is a thing to learn, and
the one thing it must never be mistaken for is a delivery state.

**Reachable three ways.** Hover, focus and tap. A tooltip that answers only to
a mouse is unreachable for everybody on a phone and everybody on a keyboard;
the note is also the button's accessible name, so a screen reader reads it
without opening anything at all.

**It is a popover in the top layer**, which is not a flourish. The thread
scrolls inside `.chatbody` and the whole panel sits inside `.postwrap`, and
both of those clip their children — an absolutely positioned panel would have
been cut in half on the first bubble on screen. The probe hit-tests the middle
of the open panel to prove it escaped them rather than being drawn under them.

**Escape stops at the note.** The detail panel listens for Escape on the
document so it can shut itself. The first version let the key through, so
dismissing a tooltip threw away the whole screen behind it. The probe found
that by pressing Escape and then failing to find the panel it had been reading
a moment earlier.

### A seeded reply now says what it said

A reply sent through the product records its words and its note, because
`remember` is handed both. A **seeded** one recorded neither, so a fixture
thread could show a note on a bubble and an empty "Replied" line in the
history of the same event — which is the precise failure that deriving the
trail from the row was meant to make impossible. Who and when come from the
message too: `handledBy` is whoever closed the row, which is not always
whoever answered it, and `handledAt` is when it was closed, which is never
when it was sent.

**Only for a story mention**, and the limit is the honest part. A story
mention *is* a direct message, so the last thing we sent in its thread is the
reply to it. A tag in a post is answered with a comment and may also have a DM
thread with the same person about something else entirely; quoting one as the
other would file a private message as a public reply, under somebody's name.

### The menu was on the card and not in the card

Opening a story mention to read it took away the ability to hand it on, note
it, or close it — and the moment you most want those is *after* you have read
the thing, not before. The same overflow menu is now in the panel header, left
of the close, on story mentions and on mentions alike.

It is the **same list**, in the same words and the same order, not a subset.
History sits under the standing block and the reading can be corrected on the
block itself, so two of these have a faster path in the panel already; they
stay in the menu anyway. A complete list with a hole in it is worse than one
with a repeat. What differs between the two screens is only the links, and
that difference is a fact about the platform: a story mention has a thread to
open, and a tag in a post does not.

The list drops **downwards** here. On a card the menu is the last thing in the
tile, so a list opening down would hang off the grid; in a panel header it is
the first, and the same list would open through the top of the modal, which
clips it, and off the screen. One control, two homes, and the caller says
which.

---

## 30. A sweep for the same fault, everywhere else

The two things fixed in §29 were one fault wearing two coats: something
exists, and it is not where the person is. That is a *class*, so the right
answer is not to go looking by eye — it is to build a check per shape of it
and run it over the whole product.

### A rendered mistake is not a failed assertion

`tools/litter.probe.html` walks all thirty-one screens, opens the six panels
that only exist behind a click, and reads the text that is actually on the
glass looking for `[object Object]`, `[object HTMLSpanElement]`, `undefined`,
`NaN` and `Invalid Date`. None of those can be seen by a static check and
none of them fails an existing probe, because the page loads and every
assertion still passes. It found **one** thing, and it was a bad one.

**Every comment under every post ended in a run of `[object Object]`** —
fifteen of them on the post it was found on. `handleActions` returns
*descriptions* of actions, plain `{label, onclick}` objects, and they were
spread straight into the row as children; `el` appends anything that is not a
Node as text. So the three acts the comment above them promised — "the same
three acts as every other grid, from the same module" — could not be reached
at all. A comment under one of our own posts could not be noted, handed to
anybody, closed, or have its history read, since the day the row was written.
Every other grid wraps that call in `menuButton`. This one did not.

### Links that name a destination and go somewhere else

Six internal links carried a parameter that the screen at the other end did
not read:

- `posts.html?p=<ref>` from three places — a comment on somebody's person
  page, and the mention panel's "Open the post" twice over. Posts read no
  parameters at all, so all three landed on the grid of everything published.
- `inbox.html?signal=<key>` from Signals' "Read them →" and the Dashboard's
  "Read →". The inbox read the lane, the sort, the mood and four others, and
  ignored this one. The two screens whose entire job is to point at work both
  pointed at the default lane.
- The person page's story and mention tiles went to the bare grid, so the one
  page in the product whose use is "what was that one" answered with a list.

All six now arrive. `?i=` opens one item on either grid; `?p=` opens the post.
A signal opens **the threads behind it**, with the two numbers kept apart —
*140 mentions this week. These are the threads in the inbox.* — because the
big number counts every mention of the topic anywhere and the list holds the
DM threads among them, and printing 140 over a list of two is how a screen
loses an argument it was winning. No lane tab is current while a cohort is
open, since the rows cross every lane, and there is a named way back out.

**The abuse exclusion does not apply to a signal**, and that is deliberate.
Dropping abuse from a browse nobody asked for is protection; dropping it from
a cohort somebody asked for *by name* — the signal is labelled "Abuse on the
sustainability post" on both screens that link here — would return an empty
list and teach them the signal was lying. The text of an abusive message is
still held back until it is asked for. That gate is per-message, which is
where it belongs.

### One act, one record

Moving a thread from Workload wrote a handover entry on the conversation and
a line in the Activity log. Handing **the same thread to the same person**
from the Inbox wrote neither: the name on the row changed and nothing said
who changed it, when, or why. Same act, two code paths, one keeping no
record — which is the shape of an audit log that cannot be trusted, because
the gap is invisible from inside it. Both now go through one `handOver()`,
and the Inbox's bulk bar carries the same optional note as everything else.

### One name per person in one thread

`inbox.reply` signed its message `authorName: 'You'`. `interactions.reply`
signs the person's name. So one thread could carry two names for one hand —
"You" under a reply typed in the inbox, "Alex Mehta" under the same person's
reply typed in the story-mention panel, a few lines apart — and a colleague
reading it back has no way to know they are the same person.

### The verb next to the state it changes

The inbox thread pane prints **unassigned** in a warning tone on every thread
nobody holds, and the only way to act on it was to close the thread, find its
row in the list, tick it, and use the bulk bar. A state with no verb beside
it is a complaint, not a control — the same fault as roles living on Workload
instead of on Team. "Hand to…" now sits next to "Mark resolved", using the
same picker, the same optional note and the same record as every other
handover, so a thread handed on from here lands on Workload and carries its
note into the top of the thread exactly as one moved from Workload does.

### And one button removed

"Hide comment" toasted *"Not wired in the prototype."* — our build status
printed on a customer's screen — and it was wrong in kind as well: this list
has been the page's real DM inbox since comment threads moved out to the post
they sit under, and a direct message is not a comment anybody can hide.
Hiding and deleting belong on Our posts, where the comments are.

**Left alone and said out loud:** Connected accounts' Connect and Reconnect
buttons say the same thing about the prototype. That one is different in kind
— the button has to exist, and what it hands off to is a Meta OAuth flow that
genuinely is not here — so it is a note for whoever wires it rather than
something to quietly delete.

---

## 31. Where things sit, who the person is, and what nobody recorded

Four complaints, each about placement rather than about a missing feature,
and following them out produced three bugs that nothing on screen reported.

### The way up was a label pretending to be a control

`↑ All 3 tags on @benj_makes's post · 1 still open` — right fact, three
things wrong with how it sat.

It was **35px tall against a 53px header** on the other side of the panel, so
the modal's top edge had a visible step in it at the column seam. It pushed
its state to the far end with `margin-left: auto`, which at that width left
**214px of dead space** between the words and the count that qualifies them —
one fact rendered as two that look unrelated. And a 1px hairline box is
exactly how this stylesheet draws a *static caption*; the one control in that
column was indistinguishable from a label, with nothing but the cursor saying
otherwise.

It is now the panel's top bar: same height as the header beside it, one
unbroken band across the top, **sticky** — because the left column scrolls,
and somebody reading a comment section and deciding they want the post had
to scroll 600px back up to find the way there. The band is chrome; the
control inside it is sized to its own content, so hover tints a control
rather than a strip. Where there is no level above, the bar names the place
instead of vanishing: a 53px step that appears or not depending on how many
other people tagged us is not a fact the chrome should report.

Measured before and after: seam step **18px → 0px**, gap between the words
and the count **214px → 8px**.

### A person page that counted everything three times

The handle was printed **twice, 50px apart** and at nearly the same weight —
the page head and the identity card, the most prominent slot on the page
spent twice on eight characters. The card leads with their name now.

**96k followers** was the biggest number on the page, bigger than "3 never
answered", and it is the one fact nobody can act on. Sized as context.

Three stacked full-width blocks all counted: a standing strip, four stat
tiles, a strip of four more counts. **Mood was said twice** inside 30px, and
the fourth tile was a *stat tile with no stat* — a chip dropped where the big
number goes, breaking the row's own grammar. The breakdown — `1 thread · 1
mention · 0 story tags · 1 comment` — **sums to the first tile** and sat
below all four in its own card, reading as a fifth unrelated band. And
nobody said the headline: three tiles each reading `3` means everything they
have ever sent is open and none of it has been answered, left as arithmetic
for the reader.

One card now. The sentence first — *"Nothing they have sent has ever been
answered — all 3 of them."* — then three tiles, then the breakdown under the
number it breaks down. Its cells pointed at `/app/inbox.html` and
`/app/mentions.html` with no parameter, which is the dead-deep-link fault
again; the evidence is further down the same page, so that is where they go.

Two cards that were each 85% empty went side by side. The gallery's "2,
newest first" **disagreed with "3 times they have come to you"** four hundred
pixels above it — both right, the third being a DM — and now says so.

### "There is nothing called thread"

The page ended with **Every thread**, a list of links whose rows read
*"Story mention · Mention · Open · nobody"*. This product has three words for
where something arrived — a mention, a story mention, a direct message — and
`thread` is not one of them; it is a word from our storage. Worse, eight
conversations carried `topicSubject: 'Story mention'`, so the *channel name*
was being offered as a topic the customer keeps coming about.

The page now splits below the summary: **public on the left** — what they
said where others could see it, and what we did — and **their direct
messages on the right**, read in place, sticky, in the same chat shape as the
inbox. "What have they actually said to us" is the question this page exists
for and it was the one question that sent you to another screen. Replying
still goes to the inbox, deliberately: the reply window, the blocked reasons
and the note that goes with a send are rules kept in one place.

### Customer or not, said both ways

The badge drew *"not a customer"* and nothing at all for somebody who is one,
so the commonest case was silent — and silence is not a reading. Somebody
glancing at a page with no badge cannot tell whether it means "they are a
customer", "we have not worked it out" or "the badge is only drawn
sometimes".

### Internal notes on the person, at the top with the person

Notes existed on a single interaction. What had nowhere to live is the thing
about the **person**: wholesale not retail, a journalist, promised a refund
twice — it outlives every thread it was learned in. Many notes, many
authors, append-only and signed, because one editable field would let the
fourth person to open the page quietly delete what the first three learned.

It sits directly under their card, not under the grids: *"do not send them
the discount code"* is worth nothing read after you have sent it. Where
nothing is written there is one quiet line rather than 190px of empty
furniture at the top of every page.

### The buttons under the composer

**Mark resolved** and **Hand to…** sat below the message box. That is the
wrong place in every product that has one: the composer is about the message
you are writing, those two are about the thread, and pressing either throws
away what you have typed. On a long thread they were below the fold as well.
They are in the pane's header now, beside the state they change, with
**History** added next to them.

### Three things nothing was recording

Following the audit request turned up gaps rather than missing screens.

**A thread had no history at all.** Every tag and comment in this product has
carried a trail for a while; the object people spend all day in had none.
`setStatus` wrote the new word into one field and recorded nothing — no trail
entry, no Activity log line — while handing the same thread over wrote both.
The two commonest acts in the product, one of them leaving no trace. A
thread's trail is derived the way an interaction's is, from what the thread
already carries, with `statusLog` the one new stored field.

**"Open the thread →" pointed back through the wall.** Every comment under
every post carried a link to `/app/inbox.html?c=…`, and the inbox has held
direct messages and story mentions *only* since comment threads were taken
out of it. The list would not contain the thread; the pane beside it would
open it anyway — a public reply read inside the private inbox, which is the
one thing that separation exists to prevent. The comment three lines above
that link in the source says exactly this, and the link had gone on doing the
opposite. What we said back is now shown under the comment we said it to.
Where a comment is marked answered but we hold no reply — three of the five
in this account, answered from the Instagram app — it says so rather than
showing an "Answered" chip above nothing.

**Two strips of counts that did not add up.** `open · mine · nobody · closed
· nothing needed · not valid` drawn as six siblings, where `mine` and
`nobody` are *subsets of* `open`: on one post the mood strip summed to 6 and
the state strip to 5, same comments, two totals, nothing explaining why. And
one row up, `complaints · unhappy · asking · praise · happy · abuse`
interleaved two different censuses — three of those are what a comment *was*,
three are how it *sounded*, every comment counted in both, so the row summed
to roughly twice the comments under the post. `abuse` was in the wrong one of
the two: it is `category: 'abuse'` in the data, with `mood: 'unhappy'`
alongside, so it was being counted twice on its own.

Now: the partition is the line and the subsets are nested inside the state
they belong to; the two censuses share one line with a divider between them;
and on a post with seven comments all three strips read seven.

### Verified

14 probes, 0 fails. `person` gained the three-tiles / one-mood / notes-above-
history assertions; `eye-ui` now measures the seam step and the gap the bar
was rebuilt for. 164 files clean, 61 modules resolve, 2 stylesheets with no
orphans, every module parses. Shape walk: 32 screens, 0 unreachable, 0 keys
nothing carries. Litter probe: 0 findings across 31 screens and 6 panels.

### 31a. And then out of the column entirely

The bar fixed the height, the gap and the affordance, and left one thing
unfixed: it was still **inside the left column**. Going up a level is
navigation for the whole panel — it belongs to it no more and no less than
the close does — and nesting it in one column meant its band stopped at the
column divider. The one control that says where you are was fenced inside
half of where you are.

It spans the panel now. The close came with it, and that is the part worth
saying: the ✕ had always been drawn in the right-hand column's header, which
*looked* like the top right of the modal only because that column happens to
reach the edge. They were never the same place, and the moment a bar ran
across both columns the difference showed. One bar, the way back on the left,
the way out on the right.

`openDetail` takes a `bar` now and renders it above the columns, so every
panel in the product gets the same strip in the same place — including the
story panel, which never had one. A bar that appears or vanishes depending on
how many other people happened to tag us would move the close button up and
down the panel between one mention and the next.

`detailHead` lost its close and kept its text: "Your reply", "7 comments
since you connected" are labels on *half* the panel and stay on that half.

### 31b. The third placement, and why shape beat position

Two moves, same complaint: "not easy to identify". First it sat in the
content stack as a hairline pill; then it ran across the panel's top bar. In
both places it was still a line of text with an arrow glyph in front of it —
which is exactly how this stylesheet draws labels. The top bar made that
worse, not better, because a top bar is where a page says where you are, so
everything in it reads as a caption by default.

The fix was not a fourth position. It was giving it a shape no caption has: a
full-width row, a filled square tile at one end, a chevron at the other, two
lines of text between them. Nobody reads that as prose. The arrow in a solid
block is the only thing on the panel coloured like a button, and the chevron
at the far end is the one piece of punctuation in this product that means
"this row goes somewhere".

Under the picture, it also sits beside the thing it points at. The post is
the picture; the tags are the comments underneath. Reading down the column is
now: here is the post → here is every tag on it → here is this one.

The top bar kept `placeHere`, which was all it ever should have carried:
where you are, in words, and the way out. `.upgo*` is gone except
`.upgo-static`, which is that label.

**Checks.** 14 probes, 0 fails — `eye-ui` 34 ok, up from 29, and five of
those five extra are assertions that *had not run since §31*: the probe's
tail clicked `.crumb-up`, a class deleted two sections ago, so it threw and
stopped. The runner counted zero failures and called it a pass. Both runners
now mark a probe that never reaches `RESULT:` as **DIED**, and print the
throw. A silent early exit was the only way left for this suite to lie.
147 files clean, 61 modules resolve, 2 stylesheets with no orphans, every
module parses.

### 31c. The empty note card stops being a card

§31 cut the empty internal-notes block from a heading, a sentence, a textarea
and a primary button down to a heading, a sentence and a quiet button. It was
still a titled, bordered section whose entire content was the word "nothing"
and a thing to press — and on the person page it sat second from the top, so
most people's pages opened with a frame around an absence.

A card earns its frame by holding something. This one holds an invitation, so
it is now the invitation and nothing else: one dashed `+ Add an internal note`
button, button-sized, no card, no heading, no sentence about emptiness.
"Internal notes" is not a heading anybody needs before there are any — the
button says the word, and the box it opens says the rest ("Add a note about
them · colleagues only — never sent to Instagram").

Dashed rather than solid, because it marks a place where content will go
rather than an action on content already there. It gained a **Never mind**
beside Save: opened by accident, the old version could only be closed by
reloading the page.

The populated card is unchanged — once there are notes there is something to
frame, and the adder stays at its foot.

**Checks.** 14 probes, 0 fails; `person` 42 ok, up from 32. The new ten walk
`@the.bristol.list`, who has no notes: one button, no `.pnotes`, no card
titled for notes that do not exist, nothing announcing the emptiness, under
260×46px, not inside a `.card` — then press it, confirm the box opens and the
button gives way, press Never mind, confirm the button comes back.

### 31d. The handle in the inbox header becomes a door

Every card, every comment section and every tagged tile in this product
treats a handle as a link to that person's page. The inbox header — the one
screen people spend the whole day in — had it as plain text, and the only way
to "who is this, and what have they said to us before" was a `Their history →`
parked at the end of the badge row. That row is otherwise entirely *facts*:
status, reach, who holds it. A way out of the screen hidden among them is a
way out nobody finds.

So the handle is the link, and the badge-row duplicate is gone — one door,
where every other screen puts it.

Two things that fell out of doing it:

**A link in a column flexbox stretches.** `.chathead-who` is a column, so an
unconstrained `<a>` would have made the whole line pressable, including the
empty half to the right of a short handle. `align-self: flex-start` keeps the
hit target the size of the words; the probe measures it against the row.

**`.wholink` is invisible until hovered**, which is fine on a card whose
whole tile is obviously pressable, and not fine when it is the only door on
the panel. Here it carries a hairline underline in the rule colour at rest
and the accent on hover. The probe reads the computed `text-decoration-line`,
because "it is a link" and "it looks like one" are different claims.

While there: `.wholink:hover strong` only ever matched the wrapped form, so
the bare one on a tagged tile ("Tagged by @aisha.noor") had **no hover state
at all** — a door that looked like text on every person page showing somebody
else's post. The rule now covers both, and the link has a focus ring.

**Checks.** 14 probes, 0 fails; `links` 37 ok, up from 31.

### 32. One person, one thread — and it answers back

Two complaints, one root. On a person page the "Direct messages" card showed
a tab row — `Delivery and tracking · address change` / `The new packaging` /
`A story we were tagged in` — over a read-only transcript and a link reading
"Open it in the inbox to reply".

**The tabs were our filing, presented as their behaviour.** A conversation
record is a unit of *work*: we open a new one when a new subject comes up. On
Instagram a person has ONE thread with us and always has. "3 conversations by
message" told the reader this person had started three separate
correspondences, which never happened.

**And two of those three were not messages at all.** We open a conversation
for a mention and for a comment under our own post as readily as for a DM, and
all three were being listed under the one heading they are not — and counted
in the breakdown cell that says "direct messages". `@benj_makes`, who has sent
exactly one message in his life, read as three. Both of the other two already
have a home: a mention is on the left of this page with the rest of the public
half, a comment is under the post, which is this product's own rule.

So: `people.profile` filters the pane's feed to `direct_message` (the pooled
history still sees every thread — it is about everything we did and must not
lose two thirds of it), and the pane is one continuous stream with the work
items drawn as **markers down the thread**, each carrying the two verbs for
its own stretch. Our bookkeeping laid over their messages, not instead of them.

**And it was a dead end.** The page showed a customer waiting on an answer and
then sent you elsewhere to give them one. The note that used to sit here
argued a second composer would be "a second set of rules to keep in step, and
the first one to fall behind" — which is true, and the answer to it is a
*shared* composer, not a link. `replyBox`, `resolveAction` and `handAction`
moved out of the Inbox's page closure into `gallery.js`; both screens mount
the same three, and each passes its own `onChanged`, because what needs
repainting afterwards differs (the Inbox has a list to re-sort as well).

### 32a. And the send flow is the same send flow

Pulling the composer out exposed the gap it had been hiding: **the Inbox had
never asked for the note.** The mention and story panels have asked "why this
reply?" in the flow of Send since §-notes; the Inbox — where most replies are
actually typed — sent the moment you pressed Enter. The same act recorded two
different amounts depending on which screen somebody happened to be on.

`replyBox` now opens `sendDialog`, the same last look: who sees it, what goes
out, and the note on this reply. For a direct message there is no destination
to choose, so the dialog says so (`@m.castellano, and nobody else — a direct
message. It is not published anywhere and no one else can see it.`) rather
than offering a choice that does not exist. `inbox.reply` takes `note`,
validates it apart from `body`, and stores it on the message — which is all it
takes for `chatThread` to mark the bubble and `threadTrail` to lift the same
string into the history, because both have read that field all along.

A reply that needs no explanation is still one keystroke away.

**Checks.** 14 probes, 0 fails. `person` 62 ok (up from 42): no tab row, one
marker per work item, verbs on each, a composer that sends end to end through
the dialog, and `@benj_makes` showing one message where three were listed.
`chat` 23 (up from 17): Enter opens the last look rather than sending, the
note is marked on the bubble and is *not* inside what went to the customer.
147 files clean, 61 modules resolve, 2 stylesheets with no orphans.

### 32b. Resolved is our word, not Instagram's

`setStatus` wrote `canReply = status === 'open' && …`, and one fixture
shipped `replyBlockedReason: 'CONVERSATION_RESOLVED'`. Both are the same
mistake and it is the one this product is least allowed to make: our own
bookkeeping, presented on the customer's screen as a refusal from the
platform.

Two clocks, and only one of them is Instagram's. "Resolved" means *we* are
finished with it. The 24-hour reply window is the only thing that can
actually stop a message going out. Tying the composer to our status meant
somebody who marked a thread done and then had one more thing to say — the
replacement shipped, the table is held — had to reopen a finished piece of
work to say it, falsifying the record in order to send a sentence.

The box stays live. A reply does not change the status either: a follow-up
does not un-finish the work it follows up on, and Reopen is a deliberate act
with its own button beside the state it changes.

`person` 66 ok: resolve the newest stretch, the marker flips to Reopen, the
composer is still there and nothing claims the platform refused it.

### 33. The post panel puts the comments first

Opening a post gave you, in order: the picture, then in the right-hand column
a census of what came in, a census of where it stands, a boxed card of eight
filter chips (four of them reading `0`), and a three-button segmented sort —
roughly **380px of apparatus above the first comment**, on a post that
usually has three. One and a half comments were on screen. Meanwhile the left
column, which held the picture, a caption and two links, had **400px of
nothing** under it.

Two problems, one move. The censuses are facts about the **post** — they do
not change when you press a chip — so they belong beside the post, in the
column that had room. The right column is now the comments and the work on
them.

What is left of the controls is one row: `3 comments · [Newest first ▾] ·
[More filters ⌄]`.

- **`filterBar` gained `compact`.** On a short list, chips that can only turn
  three into nought are not controls. The rows start folded and the head row
  is all there is. Nothing is removed — the toggle opens every facet, and
  anything already pressed forces them open, because a filter the reader
  cannot see is the worst bug this bar could have.
- **`filterBar` gained `extra`**, a slot in its head row for a control that
  belongs on the same line but is not a filter. The sort lives there now, as
  a `<select>` — the ordering control this product uses everywhere else —
  instead of 170px of segmented buttons.
- **The comment menu moved to the top right of the comment.** It was a bare
  `⋯` alone on the last row, at a different distance from the handle on every
  comment depending on how much we had written underneath. A control whose
  position is a function of the content above it is a control you hunt for.

All three comments now fit without scrolling.

### 33a. The work items, above the scroll

The markers down the DM thread are in the right place — our bookkeeping, said
where each stretch begins. But they scroll away with it, and the pane opens at
the **newest** message, so the first thing on screen is the last stretch and
"what else is open with this person" is answered by scrolling up through
somebody's messages hunting for seams.

One chip row above the scroller, one chip per work item, each the way down to
its own stretch. This is **not the tab row coming back**: a tab replaced the
thread with one slice of it; these move you within one unbroken thread, and
nothing is ever hidden.

The jump is measured rather than `scrollIntoView`, which also scrolls every
ancestor — including the page — and would throw the reader out of the pane in
order to move them inside it. The marker lights briefly on arrival and fades:
a press deserves an answer, but a marker that stayed lit would be claiming
something about where you are.

**Checks.** 14 probes, 0 fails. `links` 48 ok (was 37): menu level with the
handle and at its right end, censuses beside the post and not over the list,
no segmented sort, a select in its place, chips folded, one row under 70px,
and More filters still opening every facet. `person` 72 ok (was 66): one chip
per work item, the row outside the scroller and above it, and pressing the
first chip scrolling a bottom-scrolled thread back to within 6px of its marker.

### 33b. A warning that stops when it has finished warning

The Needs-you lane carried this:

> 1 thread has passed 24 hours — after that a reply has to be typed in the
> Instagram app rather than here, so nothing is recorded against a name.
> *A public comment can still be answered under the post either way.*

The first sentence is the warning. The second is three mistakes in one clause.

**It answers a question nobody asked.** This lane is direct messages and only
direct messages; comments moved out to the post they sit under long ago. A
reader looking at a list of messages, told what happens to comments, has to
stop and work out whether there are comments in the list — which is the one
thing that separation exists to stop them wondering.

**It is consolation for a constraint.** Somebody whose customer is about to
drop out of reach does not care that a different kind of interaction, from a
different person, on a different screen, is unaffected. "You cannot do X, but
Y still works" reads as an answer and is not one. It is the two-clocks fault
in a softer register: a sentence that exists to make our limitation feel
smaller, written on the customer's screen.

**And it puts a word back into the Inbox's vocabulary** that was taken out of
it on purpose.

What is left says the fact, the consequence, and the one thing anybody can
actually do about it. Nothing else belongs in a warning.

`links` 51 ok: the warning mentions no comment, offers no "either way", and
still says where the reply has to be typed.

### 34. One word for the thing, across the whole product

"Thread" was the Inbox's word for its own rows and it had leaked everywhere:
Today's two hero tiles, Settings' default-owner field, Workload's move
dialogs, the Dashboard's coverage stat, Signals, Moments, Partnerships, the
story panel, the history dialog, the handover confirmation, the marketing
pages. Twenty-odd places, in a product whose own rule is that there are three
things a person can send you — **a mention, a story mention, a direct
message** — and nothing else.

The replacement is **conversation**. It is ordinary English for an exchange
of messages, it is what the data has always called it (`conversationKind`,
`cnv-`), and it is not a fourth *kind* of interaction — it is the container,
which is exactly what these screens were naming. "Thread" is forum and
developer vocabulary; a café owner does not have threads.

Scope is deliberately **what is rendered**. Class names (`.threadlist`,
`.thread-who`) and identifiers (`drawThread`, `threadTrail`,
`data.inbox.thread`) are ours and stay: renaming them would churn the
stylesheet, the probes and the data seam to change nothing anybody reads.

### 34a. The window notice becomes a guide

> ~~1 thread has passed 24 hours — after that a reply **has to be** typed in
> the Instagram app rather than here, so **nothing is recorded** against a
> name.~~

That is written the way a notice on a wall is written: passive, impersonal,
announcing a law. And it never says *whose* law — the 24 hours are
Instagram's, not ours, and a reader who cannot tell will blame the screen in
front of them.

> 1 conversation has passed Instagram's 24-hour reply window. Answering it
> means using the Instagram app, and replies sent from there are not recorded
> here against anybody's name.

Situation, action, cost. Naming the clock's owner is the two-clocks doctrine
done in copy rather than in layout.

It also fixes a sentence that did not parse. With nothing past the window and
three about to be, the old line read *"3 pass **it** within the hour — after
that…"*, where "it" pointed at a clause that was never printed, because the
only mention of 24 hours lived in the branch that had not run. The
closing-only clause is self-contained now.

The story panel's version of the same message got the same treatment.

### 35. The message card sizes itself

`.dmscroll` had `max-height: min(430px, 48vh)` — two guesses in one. 430px of
messages on a tall screen with 900px going spare; 48vh on a laptop, where the
card then ran past the fold and lost the stickiness it exists for.

The card is a column now, capped at `calc(100vh - 24px)`. The heading, the
jump chips, the sending line and the composer take what they need; the
messages take everything left, down to a floor of 150px. On a short
correspondence nothing stretches — a flex item is only as tall as its content
until it has to shrink. The chip row has its own 84px cap, because a dozen
work items with one person is possible and would otherwise push the messages
out of the card entirely.

### 36. Two mention-panel bugs, both of them "the screen asked for something
it never showed"

**Replying to a mention made inside a comment was impossible.** Its one reply
target is "reply to the comment", the comment in question *is* the mention —
and two separate pieces of code conspired to hide it:

- `taggedCommentsFor` excluded the row itself. For a caption mention that
  changes nothing (a caption is not a comment and was never in the list); for
  a mention inside a comment — which is most of them — it removed the only
  answer. The `kind === 'comment'` filter is what keeps a caption out, so the
  self-check had nothing left to do.
- The composer built its comment picker only `if (targets.length > 1)`. But
  the comment row belongs to **one particular target**, and whether that
  target needs a comment has nothing to do with how many targets were offered
  beside it.

So the composer asked for a choice it never rendered, and Send came back
*"Pick the comment to reply to."* Now the comment is listed, preselected
(one candidate is not a choice — the row says "Under this comment" rather
than asking which), and `reply` defaults `commentRefId` to the mention itself
when the mention *is* the comment. The hard refusal survives where it is
genuinely ambiguous: tagged in a caption with three comments underneath,
nobody can guess which.

**A withheld comment on our own post was told it could not be moderated.**
The panel printed "Hiding or deleting it is only possible where it sits on
our own post" under a header reading **On a post of yours**, above a block
already saying "This is our own post, so its comments are held in full" and a
link to open that post. The condition was met, stated twice, and then refused.

Two situations, two sentences. On our own media the act exists and its screen
is one link away, so say that and point at it (*"It sits on your own post, so
it can be hidden or deleted there"* + **Hide or delete it under the post →**).
On somebody else's it genuinely is not available anywhere, and the reason is
Instagram's rather than ours — worth naming, because a limit with no owner
reads as a gap in the product.

**Checks.** 14 probes, 0 fails. `interactions2` 53 ok (was 43): the picker is
on screen and preselected, the panel states rather than asks, and the reply
sends end to end with nothing asking for a pick; the withheld-on-our-own-post
panel names where the act is and links to it. `eye-model` 20: a comment
mention replies without being asked, a caption mention with two comments under
it is still refused. `links` 54: the window notice names Instagram's clock and
no longer reads as a rule. `person` 75: the card never grows past the viewport
and has no fixed ceiling.

### 37. The comment section the tag is actually sitting in

A tag left under one of our own posts opened a panel whose left column ended
with a heading, one sentence, and a link:

> **Comments**
> This is our own post, so its comments are held in full.
> Open the post →

The reasoning behind that was written down and was sound: we hold our own
comments properly — names, readings, owners, replies, moderation — and
drawing a stripped anonymous copy of something we have in full would be the
worse version of our own data.

The conclusion was still wrong, because the premise did not hold. Nothing
forced the copy to be stripped. These are our comments; the component that
draws them on **Our posts** could draw them here unchanged.

And the cost of the link was not one click. Somebody reading a tag left under
their own post is reading one comment out of a conversation, and the rest of
that conversation is the context for every decision they are about to make:
whether the same question was already answered three comments down, whether
the room is piling on, whether this is one person or a pattern. They were
being sent to a different screen to find that out — losing the reply they had
come here to write.

So the section is drawn where they are, by the same function, and the door to
the full screen stays underneath it for the moderating and filtering this
panel does not do: **Open the post to moderate or filter →**.

**What moved, and what deliberately did not.** `commentRow` now lives in the
gallery, because two screens draw it and a second copy is how the mood badge
ends up on one of them and not the other, six weeks apart, with nobody able
to say which one is the design. What differs between the two is what you can
*do* with a row, not what it looks like, so the acts are passed in: Our posts
hands it a menu and a Reply; the panel hands it neither, because there the
reply is already being written in the column beside it and a second composer
would be a second answer to the same question.

**The mark had to be more than a tint.** The opened comment is marked in
place rather than lifted out of the list, because where it sits in the order
is half of what the section is showing. The first version tinted it
`--accent-soft` — which is also what a comment assigned to whoever is reading
wears, and on the very first post tried the two sat directly above each
other. It now takes the accent bar `.igc-row.tagged` uses on somebody else's
post, and says **the one you opened** in words above the handle.

### 37a. Two rows for one sentence, and nothing joining them

A tag under our own post reaches us twice — once down the mentions edge and
once down our own post's comments edge. Both rows are real and each is the
subject of its own screen. Nothing said they were the same sentence.

Three things followed from that, and all three were live:

- **The fixtures had drifted.** `mnt-0004` claimed to be on `pst-0001`; its
  words, its person, its second, its reading and its owner all matched
  `cmt-3002`, which is on `pst-0003`. Nothing could notice, because nothing
  compared them.
- **The panel could not find its own comment.** Without the join there was no
  way to say which row in the section was the one being opened.
- **The two screens could disagree about the same sentence** — answered on
  Mentions, still waiting on Our posts, and no way to tell which was lying.

`commentRefId` on the mention is the join, written there because the mention
is the row that knows it is a duplicate. Replying through either screen now
writes the fact to both.

### 37b. A published reply was kept nowhere

Only the DM branch of `interactions.reply` ever wrote a message. A reply
published **under a comment** set `replied`, flipped the chip to *Answered*,
and left the comment section underneath showing nothing — which on Our posts
reads as a reply that failed to load, and in the mention panel read as a
reply that never left. The words existed in the trail, behind a dialog, and
in no other place on the product.

They now go into the comment's own `comment_thread` conversation, which is
the store the comment section already reads from. That thread is deliberately
not a direct message and is not in the inbox: it is a public reply, and it is
read under the comment, in public, where it was actually published. The
internal note rides beside it in its own field, never concatenated, never
sent.

**Checks.** 15 probes, 0 fails. New `ourcomments` 31 ok — the section renders
and is visible, more than the opened comment is shown, the opened one is
marked in words and told apart by more than its tint, the list does not open
a scroller inside a scroller, the door is under the section rather than
instead of it, and a reply sent from the panel appears under the comment it
answers with its note beside it. `eye-model` 36 (was 20): the room reports
both numbers, runs oldest first, marks exactly one row, and answering the
mention answers the comment row too — with the comment thread still absent
from the DM inbox. `interactions2` 51, `person` 75, `links` 54, `move` 67 all
unchanged.

### 38. One comment section, in the shape the app uses

§37 put the comment section into the mention panel by reusing the row Our
posts already drew. That was the wrong row.

Instagram's anatomy is: round avatar left, **handle** and the comment text
running on in the *same paragraph*, one small grey line underneath carrying
the time, the likes and `Reply`, replies indented under their parent. Nothing
sits above the words.

`igComments` — somebody else's post — already copied that, and said so in its
own header comment. `commentRow` — our own post — did the opposite: avatar,
handle, time and likes on a *head* row, the words on a line of their own
below, then a 64px grey **READ AS** card inside every comment. On a
four-comment post that card was more of the column than the comments were.

Same data, same job, two designs — and the one on **our own** posts was the
one that did not look like a comment section. It read as a ticket queue,
which is what it had been built out of.

**One row now, one section.** `commentRow` and `commentSection` in the
gallery; the data layer hands both posts the same field names, so a row does
not call its words `body` here and `text` there. What differs between the
contexts is only what you can *do*:

| | our own post | somebody else's | mention panel |
|---|---|---|---|
| names | all | only the ones that tagged us | as the post allows |
| acts | ⋯ menu + Reply | Open, on tagged rows | none — the composer is beside it |

**The state became words.** `handledChips` drew *Answered*, *yours*, *→ Sam
Okafor* as chips under the comment. In the app's shape they belong in the
grey line with the time, which is where `igComments` had been putting them
all along: `4h · 7 likes · No reply yet · Sam Okafor has it · Reply`. One
vocabulary — the section used to say *"closed by Sam Okafor"* while every
chip in the product said *"dealt with · Sam Okafor"* for the same fact.

**Our reply became a comment.** It was a labelled box — *"Replied · Jo Mara ·
44m ago"* over the words in quotation marks — which is a receipt for an
action, not the thing sitting under that comment in public. It is now drawn
as what it is: another comment, indented under its parent, published by
`@brewandbloom`, with the employee's name in the grey line beside the time.
The account published it; a person wrote it; attribution is the product, and
dropping the name to look more like the app would throw away the half the app
cannot do. The internal note keeps its mark, because it is the one part that
never went out.

**`.tagged` became `.named`.** The accent bar meant "this one tagged us",
which is only special on somebody else's post. On ours every row is named, so
the unscoped class would have been the whole section shouting.

**Three bugs fell out of the move.**

- **`openReply` was deleted.** Lifting the row into the gallery took the
  local handler with it, so **Reply** on Our posts was a dead click. No
  import check and no parse check can see a missing local function — it is a
  `ReferenceError` on click and nothing else. The probe clicks it now.
- A category with no reading printed `Enquiry —` and stopped, which reads as
  a sentence that failed to load. The dash is conditional.
- `reading` was never copied onto tagged rows on somebody else's post, while
  `category` was — so those rows had a category and nothing after it.

### 39. A story tag is a direct message

Instagram delivers a story tag as a message in the DM thread; the story owner
is the sender; the notification lands in the direct inbox. There is no second
place it exists.

`conversationKind` records how the unit of **work** was opened, not how the
thing **arrived**, so it reads `mention` — and reading that field alone is
how a story tag ends up filed as something other than a message. Three
screens disagreed about the same conversation:

- the **inbox list** held it (correctly) but labelled the row *Mention*, and
  headed its chat *Mention on Instagram*;
- the **person page** used `direct_message` only, so the tag sat on the
  public half of the page and nowhere in the message pane — while the inbox,
  two clicks away, called it a conversation;
- the **thread itself** opened on an empty bubble with a timestamp under it,
  because a story tag's message carries no text. The story *is* the message.

One predicate, `isDirectMessage`, used by both. Every row in the inbox is a
direct message by construction — post mentions are read under the post and
comment threads under the comment — so that is what it says. The story is
drawn **inside** the thread as a story, where the app puts it.

**The counts stayed mutually exclusive.** The breakdown under the person
header reads `N mentions · N story tags · N comments · N direct messages`,
and those four cells only mean anything if they do not overlap. The pane
shows what reaches the direct inbox; the cells count what each thing *is*.
Both are true and only one is obvious, so the pane says which of its
conversations is a story tag.

**And the dead branch went.** The inbox chat pane tested `mentionContext.post`
and drew *"Mentioned under someone's post: …"* above the bubbles. The inbox
has not been able to hold a post mention since tags and comment threads were
taken out of it, so it could not fire — and if it ever had, it would have put
a public tag inside a private thread.

### 39a. The person page could see work it could not do

Every tile under **Everything they have sent you** is a mention, a story tag
or a comment that also appears on a grid where it can be answered, assigned,
noted, closed and read back. Here it was a picture with a caption.

Somebody looking at one person's whole history is in the best position in the
product to decide what to do about any of it, and had to go and find the same
card on another screen to do it. The tiles carry the grids' own split now:
**Open and reply** on the card, everything rare or navigational behind the ⋯.

**Checks.** 15 probes, 0 fails. `ourcomments` 48 (was 31): the app's anatomy
asserted directly — one paragraph, handle inside it, meta line *below* the
words, the reading short and one line, no head row, no boxed card — plus the
Reply button actually opening a composer inside the row and closing on a
second press. `person` 77 (was 75): a story tag is in the pane with its own
marker, a comment on our post is not, and the breakdown still counts one
direct message and one story tag. `interactions2` 51: the section on somebody
else's post is unchanged and says who holds a row in the words every chip
uses.
