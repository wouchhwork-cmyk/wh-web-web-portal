/**
 * The gallery card — the shape every Interactions screen is built from.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHY IT LOOKS LIKE INSTAGRAM, WHICH IS A DECISION AND NOT A DEFAULT.
 *
 * Everywhere else this product deliberately does NOT look like the platform:
 * a thread is a row with a lane and a clock on it, because the thing being
 * answered is "what does this cost me to miss" and Instagram's own chrome is
 * no help with that.
 *
 * Interactions is the one place where the platform's shape is the right one.
 * These screens show the thing as it was posted — a square of media with a
 * handle above it — and the reason is recognition: somebody checking what was
 * said about them this morning is matching what they see here against what
 * they half-remember seeing in the app. A table of captions would make them
 * do that matching in their head.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE MEDIA BLOCK IS A PLACEHOLDER AND LOOKS LIKE ONE.
 *
 * No fixture ships a photograph. The tile draws a deterministic wash keyed
 * off the ref, so a grid has the texture of a grid and the same card is the
 * same colour every time you load it — but nobody will mistake it for the
 * real image, which is the point. A prototype that fakes customer photographs
 * is a prototype somebody screenshots into a deck.
 */
import { el, mount, time, badge, compact, note, button, toast, confirmDialog } from './ui.js';
import { data } from './data/index.js';

const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: null, unclear: null };

/**
 * A stable colour per ref, so the grid is not a wall of identical grey and a
 * card does not change colour between loads. Hashed rather than random for
 * exactly that second reason.
 */
function wash(seed) {
  /*
   * Hashed across the full 32-bit range and reduced to a hue only at the
   * end. The first version took `% 360` on every character, which collapsed
   * the spread — every ref in the fixtures landed within a few degrees of
   * the same lavender and a grid of eight cards looked like one card
   * repeated, which is the opposite of what the wash is for.
   */
  const text = String(seed);
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  }
  /*
   * Stepped by 137 — near the golden angle — because the refs in any one
   * list differ only in their last character, and djb2 adds that character
   * last. Hashing alone therefore puts `stm-0001` and `stm-0002` one degree
   * apart, which is the same clustering as before wearing a better hash.
   * Multiplying by a step coprime with 360 turns adjacent hashes into widely
   * separated hues, which is exactly what a sequence of ids needs.
   */
  const hue = (Math.abs(hash) * 137) % 360;
  return `linear-gradient(140deg, hsl(${hue} 46% 87%), hsl(${(hue + 38) % 360} 42% 74%))`;
}

export function mediaTile(item, { label: caption = null, onclick = null } = {}) {
  const node = el('div.gtile-media', { style: `background:${wash(item.refId)}` }, [
    /*
     * A video stored as an image is a known, unfixed shape in the data: the
     * CDN serves video/mp4 while the field says image, and the real front end
     * only copes because it retries a failed image as a <video>. The tile
     * says which it actually is rather than repeating the field, because a
     * screen that trusts a field we know to be wrong teaches people to trust
     * it too.
     */
    el('span.gtile-kind', item.actuallyVideo ? 'video' : (item.mediaKind || item.mediaType || 'image')),
    caption ? el('span.gtile-badge', caption) : null,
  ].filter(Boolean));
  if (onclick) {
    node.setAttribute('role', 'button');
    node.setAttribute('tabindex', '0');
    node.onclick = onclick;
    node.onkeydown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onclick(); }
    };
  }
  return node;
}

/**
 * The header strip: avatar, handle, and what we know about them.
 *
 * FOLLOWER COUNT APPEARS ONLY WHERE WE HAVE IT, and is absent rather than
 * blank where we do not. An arbitrary account that tags us gives up its id,
 * username and picture and nothing else — follower count, following count and
 * whether the account is private all come from `business_discovery`, which
 * the Graph API refuses with `(#10)` until App Review grants it.
 *
 * A dash in that slot would be a promise that the number exists and we
 * mislaid it. The honest rendering of "we were never given this" is a card
 * that does not have the line.
 */
export function authorHead(item) {
  const initials = (item.handle || '?').replace('@', '').slice(0, 2).toUpperCase();
  return el('div.gtile-head', [
    el('span.gtile-av', { style: `background:${wash(item.handle || item.refId)}` }, initials),
    el('span.gtile-who', [
      el('strong', item.handle || 'somebody'),
      item.displayName && item.displayName !== item.handle
        ? el('span.hint', item.displayName)
        : null,
      item.followerCount
        ? el('span.hint', `${compact(item.followerCount)} followers`)
        : null,
    ].filter(Boolean)),
    item.mood && MOOD_TONE[item.mood] ? badge(item.mood, MOOD_TONE[item.mood]) : null,
  ].filter(Boolean));
}

/**
 * WHAT THE MODEL MADE OF IT — the reason this screen is not the Instagram app.
 *
 * Instagram will show anybody the same grid of stories and tags. The only
 * thing this product adds to that grid is a reading: what kind of thing each
 * one is, and what it actually says. Without it the screen is a worse version
 * of an app the customer already has open on their phone.
 *
 * TWO PARTS, AND THEY ARE DIFFERENT CLAIMS. The category is the one the rest
 * of the product routes on — it is the same vocabulary as the lanes, so a
 * complaint found here and a complaint found in the inbox mean the same word.
 * The sentence under it is the model's own description, and is the part a
 * person reads to decide whether the category is right.
 *
 * IT IS LABELLED AS A READING, every time, in the same two words. A sentence
 * printed bare next to a customer's own caption reads as something the
 * customer wrote. Everything after "read as" is ours, and is wrong sometimes.
 *
 * NO WORDS, NO READING. A story with no caption gets no category and no
 * sentence rather than a confident guess off an image we cannot see. The
 * absent reading is itself the honest answer, and the card says so.
 */
const CATEGORY_TONE = {
  praise: 'good',
  complaint: 'warn',
  abuse: 'bad',
  enquiry: 'info',
  other: null,
};

const CATEGORY_LABEL = {
  praise: 'Praise',
  complaint: 'Complaint',
  abuse: 'Abuse',
  enquiry: 'Enquiry',
  other: 'Nothing for you',
};

export function readingBlock(item, { compactLine = false } = {}) {
  if (!item.category && !item.reading) {
    return el('div.reading.reading-none', [
      el('span.reading-mark', 'read as'),
      el('span.hint', 'nothing \u2014 there are no words on it'),
    ]);
  }
  return el('div.reading', [
    el('div.reading-top', [
      el('span.reading-mark', 'read as'),
      item.category
        ? badge(CATEGORY_LABEL[item.category] || item.category, CATEGORY_TONE[item.category])
        : null,
    ].filter(Boolean)),
    item.reading ? el(`p.reading-what${compactLine ? '.clamp' : ''}`, item.reading) : null,
  ].filter(Boolean));
}

/** The line under a card: when, and anything observed about what we did. */
export function cardFoot(parts) {
  return el('div.gtile-foot', parts.filter(Boolean));
}

/**
 * THE BUTTONS GET THEIR OWN ROW, under the facts rather than mixed into them.
 *
 * They were in the footer with the likes and the links, and because the
 * footer wraps, "Open" landed on a different line on every card — so the
 * same control sat in four different places across one grid and the eye had
 * to find it again each time. Facts wrap; controls do not.
 */
export function cardActions(parts) {
  const kept = parts.filter(Boolean);
  return kept.length ? el('div.gtile-acts', kept) : null;
}

export function when(at) {
  return time(at);
}

/**
 * The opened view, shared by Our posts and Mentions.
 *
 * ONE SHELL, TWO SCREENS, because they answer the same question in the same
 * shape: here is the thing as it was published, and here is everything said
 * underneath it. The first version of this lived inside posts.js, and
 * building the second copy for mentions is exactly the moment to lift it —
 * two divergent modals is how a product ends up with a close button in a
 * different corner on each one.
 *
 * It loads AFTER opening rather than before, so a click is answered
 * instantly and the wait happens where the reader is already looking. A
 * failure lands in the same frame rather than as a toast over a screen that
 * never changed.
 */
export function openDetail({ load, render }) {
  const backdrop = el('div.postback');
  const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (event) => { if (event.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  backdrop.onclick = (event) => { if (event.target === backdrop) close(); };

  const shell = el('div.postwrap', el('div', { style: 'padding:24px' }, 'Opening…'));
  backdrop.append(shell);
  document.body.append(backdrop);

  /*
   * RELOADS IN PLACE, and never by tearing the modal down and opening a new
   * one. Filtering or closing a comment inside here has to leave the person
   * where they were — a modal that blinks shut and reopens loses the scroll
   * position, the focus, and any sense that the thing they pressed did what
   * it said.
   */
  const draw = () => Promise.resolve()
    .then(load)
    .then((result) => mount(shell, render(result, close, draw)))
    .catch((error) => mount(shell, el('div', { style: 'padding:24px' },
      note('bad', error?.message || 'That could not be opened.'))));

  void draw();

  return close;
}

/** The right-hand column's header, with the close control. */
export function detailHead(text, close) {
  return el('div.postright-head', [
    text,
    el('button.x', { type: 'button', text: '\u2715', 'aria-label': 'Close', onclick: close }),
  ]);
}

/**
 * A message in a DM thread, rendered as the platform renders it.
 *
 * THE STORY CARD IS NOT DECORATION. Instagram shows a story mention inside
 * the DM as a thumbnail with "mentioned you in your story" above it, and a
 * person reconciling this screen against their phone is looking for exactly
 * that shape. Printing it as a line of text saying "[story mention]" makes
 * them do the matching in their head, which is the thing these screens exist
 * to stop.
 */
export function threadMessage(message, { story = null } = {}) {
  const outbound = message.direction === 'outbound';
  return el(`div.msg${outbound ? '.out' : ''}`, [
    el('div.msg-head', [
      el('strong', message.authorName || (outbound ? 'Your team' : 'Them')),
      time(message.sentAt),
      message.deliveryStatus ? badge(message.deliveryStatus) : null,
    ].filter(Boolean)),
    story
      ? el('div.msg-story', [
          el('span.msg-story-label', 'mentioned you in a story'),
          mediaTile(story, { label: story.expired ? 'our copy' : null }),
        ])
      : null,
    message.withheld
      ? el('p.msg-body', el('span.hint', `Held back \u2014 ${message.withheld}.`))
      : (message.body ? el('p.msg-body', message.body) : null),
  ].filter(Boolean));
}


/* ══════════════════════════════════════════════════════════════════════════
   WHAT IS STILL MINE TO DO — the handling layer the grids share.
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * THE CHIP ROW.
 *
 * A grid of ninety cards sorted by time answers one question — what came in —
 * and no version of the question anybody actually has: what is still mine,
 * what has been sitting since this morning, who is complaining. Those are
 * chips, not a search box, because each is a decision somebody makes several
 * times a day and typing it out every time is the tax.
 *
 * COUNTS ARE ON THE CHIP, OVER THE WHOLE LIST. A chip reading "Nobody has it
 * · 4" is how somebody decides whether to press it; a chip with no number is
 * a door you have to open to find out whether the room is empty. The counts
 * describe the unfiltered list for exactly that reason — see the data layer.
 *
 * MULTI-SELECT, AND IT SAYS SO. Pressed chips are AND-ed, so the row narrows
 * as it fills. "Clear" appears only once something is on, because a control
 * that undoes nothing is noise.
 */
export function filterBar(options, active, counts, onChange) {
  const on = new Set(active);
  const groups = [];
  for (const option of options) {
    const last = groups[groups.length - 1];
    if (last && last.key === option.group) last.items.push(option);
    else groups.push({ key: option.group, items: [option] });
  }

  const row = el('div.filterbar', groups.map((group, index) => el('div.filtergroup', [
    index ? el('span.filtersep') : null,
    ...group.items.map((option) => {
      const n = counts?.[option.key];
      /*
       * A CHIP THAT WOULD SHOW NOTHING IS DISABLED, NOT HIDDEN. Hiding it
       * makes the row jump about between loads and leaves somebody hunting
       * for a filter that was there a minute ago; leaving it live sends them
       * into an empty list to find out what they could have read off the
       * chip. Shown, greyed, with its nought still on it, answers the
       * question without the trip. One already pressed stays live, or there
       * would be no way back off it.
       */
      const empty = n === 0 && !on.has(option.key);
      const node = el(`button.filterchip${on.has(option.key) ? '.on' : ''}${empty ? '.empty' : ''}`, {
        type: 'button',
        disabled: empty ? 'disabled' : null,
        'aria-pressed': on.has(option.key) ? 'true' : 'false',
      }, [
        el('span', option.label),
        Number.isFinite(n) ? el('span.filtern', String(n)) : null,
      ].filter(Boolean));
      node.onclick = () => {
        if (on.has(option.key)) on.delete(option.key); else on.add(option.key);
        onChange([...on]);
      };
      return node;
    }),
  ].filter(Boolean))));

  if (on.size) {
    const clear = el('button.filterclear', { type: 'button', text: `Clear ${on.size}` });
    clear.onclick = () => onChange([]);
    row.append(clear);
  }
  return row;
}

/**
 * WHERE A CARD STANDS, in words rather than a colour.
 *
 * CLOSED NAMES THE PERSON. "Closed" alone makes somebody go and find out who
 * decided that; the name is the thing they were going to ask for anyway, and
 * it is the difference between a status and an account of what happened.
 *
 * REOPENED CARRIES ITS REASON. A card that went closed → open again with no
 * explanation reads as a mistake, and the reason is the only part of the
 * record anybody learns from.
 *
 * ANSWERED IS SEPARATE FROM CLOSED and both can be absent, present, or
 * present without the other. Closed-but-never-answered is a real and common
 * state, and collapsing the two would hide it.
 */
export function handledChips(item, meRefId = null) {
  const parts = [];
  const closed = CLOSED.includes(item.handled);
  if (closed) {
    const how = { done: 'dealt with', no_action: 'nothing needed', not_valid: 'not valid' }[item.handled];
    parts.push(badge(item.handledBy ? `${how} · ${item.handledBy}` : how,
      item.handled === 'done' ? 'good' : null));
  } else if (item.handled === 'reopened') {
    parts.push(badge('reopened', 'warn'));
  }

  /*
   * THE OWNER IS NOT REPEATED WHEN THEY ARE ALSO THE CLOSER. "Dealt with ·
   * Jo Mara  → Jo Mara" is the same fact twice, and the second copy makes it
   * look as though something is still on her. Who it is still on only means
   * anything while it is open.
   */
  const ownerSaidAlready = closed && item.assignedTo?.name === item.handledBy;
  if (!ownerSaidAlready) {
    /* Named as yours rather than by your own name: somebody scanning a grid
     * of forty cards for their own work should not have to read each one. */
    const isMine = meRefId && item.assignedTo?.refId === meRefId;
    parts.push(item.assignedTo
      ? (isMine ? badge('yours', 'info') : el('span.hint', `→ ${item.assignedTo.name}`))
      : (closed ? null : el('span.hint.unassigned', 'nobody has it')));
  }

  if (item.replied ?? item.answered) parts.push(badge('answered', 'good'));
  return parts.filter(Boolean);
}

/** The reopen note, shown in full where there is room for it. */
export function reopenNote(item) {
  if (item.handled !== 'reopened' || !item.reopenReason) return null;
  return el('p.reopened', [
    el('strong', 'Reopened'),
    item.reopenedBy ? el('span.hint', ` by ${item.reopenedBy}`) : null,
    item.reopenedAt ? el('span.hint', ` · ${time(item.reopenedAt)}`) : null,
    el('span', ` — ${item.reopenReason}`),
    item.handledBy ? el('span.hint', ` Closed before that by ${item.handledBy}.`) : null,
  ].filter(Boolean));
}

/**
 * THE THREE ACTIONS, and only the ones that can be taken from here.
 *
 * Reopen is absent on something that is not closed rather than present and
 * disabled: the 409 the data layer would raise is correct, but a button whose
 * only outcome is an error is a question the screen already knows the answer
 * to.
 *
 * ASSIGNING OFFERS ONLY PEOPLE WHO CAN SIGN IN. The data layer refuses the
 * rest with a message, and this list means nobody has to read it.
 */
/**
 * PICKING A PERSON, when there are more people than a dropdown is good for.
 *
 * A `<select>` is correct for four names and wrong for forty: it hides every
 * option until opened, cannot be typed into on most platforms, and shows no
 * more than a name — so the person choosing cannot see who is already
 * carrying too much, or that the name they are about to pick cannot sign in.
 *
 * SEARCH FILTERS ON NAME AND EMAIL, because a team of any size has two people
 * called Sam and the email is what tells them apart.
 *
 * PEOPLE WHO CANNOT SIGN IN ARE LISTED AND NOT SELECTABLE. Hiding them would
 * leave somebody searching for a colleague, finding nothing, and assuming the
 * search is broken. Shown with the reason, the list answers the question.
 *
 * "NOBODY" IS THE FIRST ROW, not a cleared field — taking work off somebody is
 * an act with a result, and it should be as easy to express as handing it on.
 */
export function peoplePicker(people, currentRefId) {
  let chosen = currentRefId || '';
  const search = el('input.pickersearch', {
    type: 'search', placeholder: 'Search people', 'aria-label': 'Search people',
  });
  const list = el('div.pickerlist');

  const node = el('div.picker', [search, list]);
  Object.defineProperty(node, 'value', { get: () => chosen || null });

  function row(person) {
    const inactive = person && person.status !== 'active';
    const active = person ? chosen === person.refId : chosen === '';
    const item = el(`div.pickerrow${active ? '.on' : ''}${inactive ? '.off' : ''}`, {
      role: 'button', tabindex: inactive ? '-1' : '0',
      'aria-pressed': active ? 'true' : 'false',
    }, [
      el('span.pickerav', person ? (person.name || '?').slice(0, 2).toUpperCase() : '—'),
      el('span.pickerwho', [
        el('strong', person ? person.name : 'Nobody'),
        el('span.hint', person
          ? (inactive ? `${person.email || ''} · cannot sign in` : (person.email || ''))
          : 'Take it off whoever has it'),
      ]),
      person && person.refId === currentRefId ? badge('has it now', 'info') : null,
    ].filter(Boolean));
    if (!inactive) {
      const pick = () => { chosen = person ? person.refId : ''; draw(); };
      item.onclick = pick;
      item.onkeydown = (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(); }
      };
    }
    return item;
  }

  function draw() {
    const term = search.value.trim().toLowerCase();
    const matches = people.filter((person) => !term
      || (person.name || '').toLowerCase().includes(term)
      || (person.email || '').toLowerCase().includes(term));
    mount(list, [
      term ? null : row(null),
      ...matches.map((person) => row(person)),
      matches.length ? null : el('p.hint', { style: 'padding:10px 12px' }, `Nobody matches “${search.value}”.`),
    ].filter(Boolean));
  }

  search.oninput = draw;
  draw();
  return node;
}

export function handleActions(item, { people, canAssign, canHandle = true, after }) {
  const actions = [];

  if (canAssign) {
    actions.push(button(item.assignedTo ? 'Hand to…' : 'Assign…', async () => {
      if (!people.some((p) => p.status === 'active')) {
        toast('Nobody on this account can be handed work right now.', 'warn');
        return;
      }
      const picker = peoplePicker(people, item.assignedTo?.refId || '');
      const ok = await confirmDialog({
        title: item.assignedTo ? `Hand over from ${item.assignedTo.name}` : 'Give this to somebody',
        body: [
          'Whoever holds it sees it under their own name on Workload.',
          picker,
        ],
        confirmText: 'Hand it over',
        tone: '',
      });
      if (!ok) return;
      try {
        const row = await data.interactions.assign(item.refId, picker.value);
        toast(row.assignedTo ? `Handed to ${row.assignedTo.name}.` : 'Nobody has it now.');
        await after();
      } catch (error) {
        toast(error.message, 'bad');
      }
    }, 'quiet'));
  }

  /*
   * CLOSING IS A WRITE AND IS GATED LIKE ONE. Somebody with `conversations.view`
   * alone is here to read; letting them mark a complaint "nothing needed"
   * would change what every other person on the account sees, from a role
   * that was granted on the understanding that it could not.
   */
  if (!canHandle) return actions;

  if (CLOSED.includes(item.handled)) {
    actions.push(button('Reopen…', async () => {
      const why = el('textarea.reopenwhy', {
        rows: '3', maxlength: '280',
        placeholder: 'What did closing it not settle?',
      });
      const ok = await confirmDialog({
        title: 'Open this again',
        body: [
          item.handledBy ? `${item.handledBy} closed this. Say what brought it back.` : 'Say what brought it back.',
          why,
        ],
        confirmText: 'Reopen it',
        tone: '',
      });
      if (!ok) return;
      try {
        await data.interactions.reopen(item.refId, why.value);
        toast('Open again.');
        await after();
      } catch (error) {
        toast(error.message, 'bad');
      }
    }, 'quiet'));
  } else {
    actions.push(button('Close', async () => {
      /*
       * HOW IT ENDED IS ASKED, NOT ASSUMED.
       *
       *   dealt with     — we did something about it
       *   nothing needed — read, and correctly left alone
       *   not valid      — spam, a wrong tag, not about us
       *
       * One "Close" writing `done` for all three would make the closed count
       * meaningless: a hundred closed is excellent if it is the first and
       * alarming if it is the third, and nobody could tell them apart.
       */
      let outcome = (item.replied ?? item.answered) ? 'done' : null;
      const picks = el('div.targets', [
        ['done', 'Dealt with', 'We did something about it, or no more is owed.'],
        ['no_action', 'Nothing needed', 'Read, understood, and correctly left alone.'],
        ['not_valid', 'Not valid', 'Spam, a wrong tag, or not about this business.'],
      ].map(([key, label, line]) => {
        const node = el(`button.targetpick${outcome === key ? '.on' : ''}`, {
          type: 'button', 'aria-pressed': outcome === key ? 'true' : 'false',
        }, [el('strong', label), el('span.hint', line)]);
        node.onclick = () => {
          outcome = key;
          [...picks.children].forEach((child, i) => {
            const on = ['done', 'no_action', 'not_valid'][i] === outcome;
            child.classList.toggle('on', on);
            child.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
        };
        return node;
      }));

      /*
       * THE WARNING IS ONLY SHOWN WHEN IT IS TRUE. Closing something already
       * answered is routine and needs no ceremony; closing something nobody
       * replied to is a decision, and the dialog says which one this is.
       */
      const ok = await confirmDialog({
        title: 'How did this end?',
        body: [
          (item.replied ?? item.answered)
            ? 'It was answered. Say what closing it records.'
            : 'No reply has gone out on this one. Say what closing it records.',
          picks,
        ],
        confirmText: 'Close it',
        tone: (item.replied ?? item.answered) ? '' : 'danger',
      });
      if (!ok) return;
      if (!outcome) { toast('Say how it ended.', 'warn'); return; }
      try {
        await data.interactions.close(item.refId, outcome);
        toast('Closed.');
        await after();
      } catch (error) {
        toast(error.message, 'bad');
      }
    }, 'quiet'));
  }

  return actions;
}


/**
 * THE TALLY STRIP — what is underneath, before you open it.
 *
 * Two different questions, and they are kept as two strips rather than one
 * long one: how the room feels (happy, unhappy, complaints, questions) and
 * how much of it is still ours (open, nobody, mine, closed). Interleaving
 * them produces a row where "4 unhappy · 4 unassigned" reads as one fact
 * about four comments, and it is two facts about two different fours.
 *
 * ZEROS ARE DROPPED. "0 complaints" on every quiet post makes the strip
 * ignorable, and the strip's whole job is to be scannable. The good news is
 * carried by a badge instead, which is a claim rather than an absence.
 */
export function tallyStrip(stats, keys) {
  const parts = keys
    .filter(({ key }) => stats?.[key])
    .map(({ key, label, tone }) => el(`span.tally${tone ? '.' + tone : ''}`, [
      el('strong', String(stats[key])),
      el('span', label),
    ]));
  return parts.length ? el('div.tallies', parts) : null;
}

export const MOOD_TALLIES = [
  { key: 'complaint', label: 'complaints', tone: 'bad' },
  { key: 'unhappy', label: 'unhappy', tone: 'bad' },
  { key: 'enquiry', label: 'asking', tone: 'warn' },
  { key: 'praise', label: 'praise', tone: 'good' },
  { key: 'happy', label: 'happy', tone: 'good' },
  { key: 'abuse', label: 'abuse', tone: 'bad' },
];

export const WORK_TALLIES = [
  { key: 'open', label: 'open', tone: null },
  { key: 'mine', label: 'mine', tone: 'accent' },
  { key: 'unassigned', label: 'nobody', tone: 'warn' },
  { key: 'closed', label: 'closed', tone: 'good' },
  { key: 'no_action', label: 'nothing needed', tone: null },
  { key: 'not_valid', label: 'not valid', tone: null },
];


/* ══════════════════════════════════════════════════════════════════════════
   THE COMPOSER
   ══════════════════════════════════════════════════════════════════════════ */

/** The one place an @handle is recognised, so the chips and the highlight
 *  can never disagree about what counts as a tag. */
const HANDLE = /@[A-Za-z0-9._]+/g;

/** Kept in step with the data layer's CLOSED_STATES. */
const CLOSED = ['done', 'no_action', 'not_valid'];

/**
 * LIVE HIGHLIGHTING WITHOUT A RICH TEXT EDITOR.
 *
 * A textarea cannot render anything. So the field is a transparent textarea
 * over a div that mirrors its text with the handles wrapped — same font, same
 * padding, same wrapping, scrolled in step. The person types into a plain
 * textarea and sees their tags light up, and we never take on a
 * contenteditable, which breaks paste, undo, spellcheck and every assistive
 * technology in a different way.
 *
 * THE HIGHLIGHT IS A PROMISE AND IT HAS TO BE AN HONEST ONE. It says "this
 * will be read as a tag", which is true of the syntax and says nothing about
 * whether the account exists — Instagram resolves that when it is published,
 * and no API we have will tell us beforehand. So it is a soft wash and not a
 * solid chip with a tick: it must not look like confirmation of something
 * nobody has confirmed.
 */
export function composer({ handles = [], targets = [], placeholder = 'Write a reply…', onSend }) {
  let target = targets.length ? targets[0].key : null;
  let commentRefId = null;

  const mirror = el('div.composer-mirror', { 'aria-hidden': 'true' });
  const input = el('textarea.composer-input', { rows: '3', placeholder, maxlength: '2200' });
  const counter = el('span.hint');
  const field = el('div.composer-field', [mirror, input]);

  function paint() {
    const text = input.value;
    mirror.textContent = '';
    let at = 0;
    for (const match of text.matchAll(HANDLE)) {
      if (match.index > at) mirror.append(text.slice(at, match.index));
      mirror.append(el('span.tagwash', match[0]));
      at = match.index + match[0].length;
    }
    /* The trailing newline has to survive or the mirror scrolls out of step
     * with the textarea on the last line. */
    mirror.append(text.slice(at) + '\n');
    mirror.scrollTop = input.scrollTop;
    const left = 2200 - text.length;
    counter.textContent = left < 200 ? `${left} left` : '';
  }

  input.oninput = paint;
  input.onscroll = () => { mirror.scrollTop = input.scrollTop; };

  /**
   * Inserting at the caret rather than appending at the end, because a
   * person who has written "thanks " and wants the name next should not have
   * it land after the full stop they have not typed yet.
   */
  function insert(text) {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const before = input.value.slice(0, start);
    const needsSpace = before.length && !/\s$/.test(before);
    const piece = `${needsSpace ? ' ' : ''}${text} `;
    input.value = before + piece + input.value.slice(end);
    const caret = start + piece.length;
    input.setSelectionRange(caret, caret);
    input.focus();
    paint();
  }

  const chipRow = handles.length
    ? el('div.composer-chips', [
        el('span.hint', 'Tag:'),
        ...handles.map((person) => {
          const chip = el('button.handlechip', {
            type: 'button', title: person.why ? `${person.handle} — ${person.why}` : person.handle,
          }, person.handle);
          chip.onclick = () => insert(person.handle);
          return chip;
        }),
        /* Said once, because the chips imply the opposite: that these are the
         * only people who can be tagged. */
        el('span.hint', '…or type @ and any other username.'),
      ])
    : null;

  /*
   * THE TARGET PICKER APPEARS ONLY WHERE THERE IS A CHOICE. One option
   * rendered as a selected radio is a decision dressed up as a question.
   */
  let targetRow = null;
  let commentRow = null;
  const redrawTargets = () => {
    if (!targetRow) return;
    mount(targetRow, targets.map((option) => {
      const node = el(`button.targetpick${target === option.key ? '.on' : ''}`, {
        type: 'button', 'aria-pressed': target === option.key ? 'true' : 'false',
      }, [el('strong', option.label), el('span.hint', option.line)]);
      node.onclick = () => { target = option.key; redrawTargets(); redrawComments(); };
      return node;
    }));
  };

  let taggedComments = [];
  const redrawComments = () => {
    if (!commentRow) return;
    const needed = target === 'mention_comment_reply' && taggedComments.length;
    mount(commentRow, needed
      ? [
          el('p.hint', { style: 'margin:0 0 6px' }, 'Which comment?'),
          ...taggedComments.map((comment) => {
            const node = el(`button.targetpick${commentRefId === comment.refId ? '.on' : ''}`, {
              type: 'button', 'aria-pressed': commentRefId === comment.refId ? 'true' : 'false',
            }, [el('strong', comment.handle), el('span.hint', comment.body)]);
            node.onclick = () => { commentRefId = comment.refId; redrawComments(); };
            return node;
          }),
        ]
      : []);
  };

  if (targets.length > 1) {
    targetRow = el('div.targets');
    commentRow = el('div.targets');
  }

  const send = button('Send', async () => {
    send.disabled = true;
    try {
      await onSend({ body: input.value, target, commentRefId });
      input.value = '';
      paint();
    } finally {
      send.disabled = false;
    }
  });

  const node = el('div.composer', [
    targetRow,
    commentRow,
    chipRow,
    field,
    el('div.composer-foot', [counter, send]),
  ].filter(Boolean));

  /** Lets the caller hand in the comments this mention was tagged under. */
  node.setTaggedComments = (list) => { taggedComments = list || []; redrawComments(); };

  redrawTargets();
  redrawComments();
  paint();
  return node;
}
