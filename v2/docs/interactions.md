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

Filter chips are AND-ed, so the row narrows as it fills. Counts describe the
**whole** list, not the filtered one — a chip is how somebody decides whether
to press it.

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

## 7. Things that caught us

- **`endsWith` on a path.** `"app/story-mentions.html".endsWith("mentions.html")`
  is true, so two nav items lit up as current. Compare whole paths.
- **`me` comes from two places.** `data.me()` applied the view-as narrowing;
  most screens take `me` from the page context, which did not. The harness was
  narrowing the copy nobody read. Narrowed centrally in `requireSignIn` now.
- **`label()` capitalises**, so badges read "Answered". Probe assertions on
  badge text must be case-insensitive.
- **Chrome `--screenshot` hangs on this machine** but still writes the file;
  `--dump-dom` is reliable. Drive the screens with a probe, and run shots in
  the background.
