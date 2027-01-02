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
import {
  el, mount, time, label, badge, compact, count, plural, note, button, toast, confirmDialog, avatar,
  caretTracker, explain, hours, windowChip, money, field, input, select, searchBox, holdBehind,
  blockWhen, openedFrom, heldDown,
} from './ui.js';
import { icon } from './icons.js';
import { draftKey, readDraft, writeDraft, clearDraft } from './drafts.js';
import { EMOJI, EMOJI_FLAT } from './emoji.js';
import { data } from './data/index.js';

/* Exported because Workload shows a mood too, and a second copy of this is
 * how 'happy' ends up green on one screen and grey on the next. The same
 * reason `TONES` in ui.js is one map. */
export const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: null, unclear: null };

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
  /*
   * NEARLY GREY, AND DELIBERATELY SO.
   *
   * This is a stand-in for a photograph. It had 46% saturation, which made a
   * grid of eight of them a wall of mint, lavender and candy pink — the
   * single loudest thing on a screen whose actual subject is what people
   * wrote. Worse, it looked like a decoration somebody chose, rather than
   * like the empty frame it is.
   *
   * At 10% the hue still does its one job — eight cards in a row are
   * distinguishable at a glance, which is why the wash exists — and stops
   * doing the job nobody asked for. The `.gtile-media` rule draws a camera
   * mark over the top, which is what actually says "a picture goes here".
   *
   * Lightness holds steady so the mark on top is readable at every hue, and
   * the two stops are 24° apart rather than 38: a gradient you can name the
   * two colours of is a gradient.
   *
   * AND IT HAS A DARK HALF, because this is the only colour in the product
   * that is computed rather than read from a token, and it was the only one
   * that never learned the theme. Eight 90%-light squares on the dark app
   * background were eight lamps: the brightest thing on Our posts, on
   * Mentions and on every story card, out-shouting the words they frame.
   * Going up from the dark surface rather than down from white keeps the
   * frame reading as an empty frame. `light-dark()` works here for the same
   * reason it works in tokens.css — `color-scheme` is the switch, so a
   * gradient built in a string still follows the theme control.
   */
  const a = (h, l) => `light-dark(hsl(${h} 10% ${l}%), hsl(${h} 14% ${l > 50 ? 20 : 15}%))`;
  return `linear-gradient(150deg, ${a(hue, 90)}, ${a((hue + 24) % 360, 83)})`;
}

export function mediaTile(item, { label: caption = null, onclick = null } = {}) {
  const kind = item.actuallyVideo ? 'video' : (item.mediaKind || item.mediaType || null);
  const node = el('div.gtile-media', { style: `background:${wash(item.refId)}` }, [
    /*
     * A video stored as an image is a known, unfixed shape in the data: the
     * CDN serves video/mp4 while the field says image, and the real front end
     * only copes because it retries a failed image as a <video>. The tile
     * says which it actually is rather than repeating the field, because a
     * screen that trusts a field we know to be wrong teaches people to trust
     * it too.
     *
     * AND WHERE NOTHING SAYS, THE TILE SAYS NOTHING. This chain used to end
     * in `|| 'image'`, so a tile with no media type printed "image" as a
     * fact. A mention gives up the media's id and its owner and not its
     * type, which means every tile in the Mentions grid and every tagged-in
     * tile on a person page was asserting a format nobody had told us —
     * three lines under a comment about not repeating fields we cannot
     * trust, and worse, because there was no field at all. Absent is the
     * honest rendering of "we were never given this", exactly as it is for
     * the follower count below.
     */
    kind ? el('span.gtile-kind', kind) : null,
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
export function authorHead(item, { at = null, likeCount = null } = {}) {
  const initials = (item.handle || '?').replace('@', '').slice(0, 2).toUpperCase();
  /*
   * ONE META LINE, the way the app writes it: who, then how big, then when.
   * These used to be spread between the head and a footer three blocks down,
   * which made the card read as two unrelated halves.
   *
   * BUILT AS NODES, NOT JOINED AS STRINGS. `time()` returns an element — it
   * carries the exact timestamp as a tooltip over the rounded "2h ago" — so
   * putting it through `.join(' · ')` printed "[object HTMLSpanElement]" on
   * every card in the grid. Interleaved instead, which keeps the tooltip.
   */
  const parts = [
    item.displayName && item.displayName !== item.handle ? item.displayName : null,
    item.followerCount ? `${compact(item.followerCount)} ${plural(item.followerCount, 'follower')}` : null,
    likeCount ? `${compact(likeCount)} ${likeCount === 1 ? 'like' : 'likes'}` : null,
  ].filter(Boolean);

  /*
   * THE HANDLE IS A DOOR. It is written on every card, in every comment
   * section and on every thread, and it is the one thing every one of those
   * surfaces knows about the person — so it goes to their page, which is
   * reachable by handle for exactly this reason. A name printed forty times
   * that cannot be clicked is forty dead ends.
   */
  /*
   * TWO LINES, ALWAYS TWO LINES.
   *
   * Everything used to run into one sentence — name, followers, likes, how
   * long ago — which on a card 250px wide wrapped to three lines for some
   * people and two for others. Every tile below the head then started at a
   * different height, so a grid of squares read as a grid of almost-squares,
   * and the eye spent its first moment on the raggedness rather than on the
   * pictures. The second line is held to one line and ellipsised, with the
   * whole of it in the hover, so the head is the same height on every card
   * whoever is on it.
   *
   * WHO on the first line with WHEN; HOW BIG on the second with our reading
   * of their mood. The top line is the person, the bottom line is what we
   * can say about them.
   */
  return el('div.gtile-head', [
    el('span.gtile-av', { style: `background:${wash(item.handle || item.refId)}` }, initials),
    el('span.gtile-who', [
      el('span.gtile-line', [
        item.handle
          ? el('a.wholink', { href: `/app/person.html?h=${encodeURIComponent(item.handle)}` },
              el('strong', item.handle))
          : el('strong', 'somebody'),
        at ? el('span.gtile-when', time(at)) : null,
      ].filter(Boolean)),
      parts.length || (item.mood && MOOD_TONE[item.mood])
        ? el('span.gtile-line.gtile-sub', [
            parts.length ? el('span.hint', { title: parts.join(' · ') }, parts.join(' · ')) : null,
            item.mood && MOOD_TONE[item.mood] ? badge(item.mood, MOOD_TONE[item.mood]) : null,
          ].filter(Boolean))
        : null,
    ].filter(Boolean)),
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

/*
 * ONE WORD PER CATEGORY, AND IT IS THE WORD THE REST OF THE PRODUCT USES.
 *
 * TWO THINGS WERE WRONG HERE, and `tools/badges.mjs` could see neither
 * until it learned to read a table.
 *
 * `enquiry` was drawn as "Enquiry" on the card and as "Questions" in the
 * facet row eighty pixels above it, on the same screen. Today and the
 * dashboard both head a panel "Questions nobody answered". Three surfaces
 * say question and one said enquiry, for one value of one field — the same
 * fault the partnerships board had with "finished" and "completed", and it
 * ends the same way: the product's word wins.
 *
 * And the case, which costs nothing on the badge and something in here:
 * `badge()` sends its word through `label()`, so the chip reads "Praise"
 * either way and the only thing a capital changes is whether
 * `tools/badges.mjs` can see a duplicate. The badge vocabulary is lower
 * case — 52 of 67 strings when this was counted — and this table was
 * Title Case except for `nothing`,
 * which was already lower and made the inconsistency visible inside the
 * table itself. Lower case also reads better in the two places these words
 * are NOT a badge: "The model read it as praise, happy" is a sentence, and
 * "The model read it as Praise, happy" is a sentence with a product name
 * dropped into the middle of it.
 */
const CATEGORY_LABEL = {
  null: 'nothing',
  praise: 'praise',
  complaint: 'complaint',
  abuse: 'abuse',
  enquiry: 'question',
  other: 'nothing for you',
};

const MOOD_WORD = { unhappy: 'unhappy', neutral: 'neutral', happy: 'happy' };

/**
 * A READING A PERSON HAS OVERRULED, drawn so you can see both verdicts.
 *
 * The corrected badge leads, because it is what the product now believes and
 * what every chip on the page counts. The model's answer is kept underneath,
 * attributed to the model in those words — not deleted, because a reading
 * somebody checked is worth more than an unchecked one and nothing else would
 * say which this was.
 *
 * THE SENTENCE IS STILL THE MODEL'S and stays in the model's voice. It is not
 * editable: letting somebody rewrite it would put a human paragraph under a
 * label reading "read as", and that label is the one claim this block exists
 * to make honestly. Where they want to say more, they leave a note.
 */
export function readingBlock(item, { compactLine = false, onCorrect = null } = {}) {
  const change = onCorrect
    ? (() => {
        const node = el('button.reading-edit', { type: 'button' }, 'Change');
        node.onclick = (event) => { event.stopPropagation(); onCorrect(); };
        return node;
      })()
    : null;

  if (!item.category && !item.reading) {
    /* THE SAME SHAPE AS EVERY OTHER READING: the mark and what it came to
     * on the top row, the sentence underneath. Running the sentence along
     * the top row instead squeezed the ten-pixel \u201cREAD AS\u201d until it broke
     * over two lines, so the one block on the card meant to look identical
     * everywhere looked different wherever we had nothing to say. */
    return el('div.reading.reading-none', [
      el('div.reading-top', [
        el('span.reading-mark', 'read as'),
        el('span.hint', 'nothing'),
        change,
      ].filter(Boolean)),
      el('p.reading-what', 'There are no words on it to read.'),
    ]);
  }

  const fixed = item.correction || null;
  return el(`div.reading${fixed ? '.corrected' : ''}`, [
    el('div.reading-top', [
      el('span.reading-mark', fixed ? 'changed to' : 'read as'),
      item.category
        ? badge(CATEGORY_LABEL[item.category] || item.category, CATEGORY_TONE[item.category])
        : el('span.hint', 'no category'),
      fixed ? el('span.hint', [`by ${fixed.by} \u00b7 `, time(fixed.at)]) : null,
      change,
    ].filter(Boolean)),
    item.reading ? el(`p.reading-what${compactLine ? '.clamp' : ''}`, item.reading) : null,
    /* What the model said, kept and attributed. The only free measurement of
     * the model we get: how often people disagree, and which way. */
    fixed ? el('p.reading-was', [
      el('span.hint', 'The model read it as '),
      el('strong', CATEGORY_LABEL[fixed.wasCategory] || 'nothing'),
      el('span.hint', fixed.wasMood ? `, ${MOOD_WORD[fixed.wasMood]}.` : '.'),
    ]) : null,
  ].filter(Boolean));
}

/**
 * THE CORRECTION DIALOG.
 *
 * Both halves are asked at once because they are one judgement: somebody who
 * decides this is a complaint and not praise has almost certainly also
 * decided it is not a happy one, and making them reopen a second dialog to
 * say so is how a half-corrected row happens.
 *
 * The vocabulary comes from the data layer, never from here — the same list
 * validates the write, so this cannot offer an option the write refuses.
 */
/*
 * ONE DIALOG, TWO WRITERS.
 *
 * A mention and a direct message are corrected the same way and written by
 * different methods — a conversation's reading moves its LANE, which no
 * mention has. Parameterising the writer keeps one screen for both rather
 * than a second dialog that drifts from this one the first time either is
 * improved.
 */
export async function correctReadingDialog(item, vocab, after, {
  save = (refId, change) => data.interactions.correctReading(refId, change),
} = {}) {
  let category = item.category ?? null;
  let mood = item.mood ?? null;

  const picks = el('div.targets-row', { role: 'radiogroup', 'aria-label': 'What it is' });
  const drawPicks = () => mount(picks, vocab.categories.map((option) => {
    const on = category === option.key;
    const node = el(`button.targetpick${on ? '.on' : ''}`, {
      type: 'button', role: 'radio', 'aria-checked': on ? 'true' : 'false',
    }, [
      el('span.targetdot'),
      el('strong', option.label),
      option.line ? el('span.hint', option.line) : null,
    ].filter(Boolean));
    node.onclick = () => { category = option.key; drawPicks(); };
    return node;
  }));
  drawPicks();

  const moods = el('div.moodrow', { role: 'radiogroup', 'aria-label': 'How they sound' });
  const drawMoods = () => mount(moods, vocab.moods.map((option) => {
    const on = mood === option.key;
    const node = el(`button.moodpick${on ? '.on' : ''}`, {
      type: 'button', role: 'radio', 'aria-checked': on ? 'true' : 'false',
    }, option.label);
    node.onclick = () => { mood = option.key; drawMoods(); };
    return node;
  }));
  drawMoods();

  const why = noteBox({ placeholder: 'What did it miss? Helps whoever tunes the model.' });
  const ok = await confirmDialog({
    title: 'Change what this was read as',
    body: [
      'The badge and every count follow this. What the model said is kept on the record.',
      el('p.dialog-sub', 'What it is'),
      picks,
      el('p.dialog-sub', 'How they sound'),
      moods,
      why,
    ],
    confirmText: 'Save the change',
    tone: '',
  });
  if (!ok) return;
  try {
    await save(item.refId, { category, mood, note: why.value });
    toast('Changed.');
    await after();
  } catch (error) {
    toast(error.message, 'bad');
  }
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
/**
 * ─── THE STAR ──────────────────────────────────────────────────
 *
 * One control, on every surface that shows an interaction, so that the thing
 * somebody wants to come back to is one press away from wherever they found
 * it. A bookmark that only works on the screen you happened to be standing on
 * is a bookmark nobody learns to trust.
 *
 * IT IS NOT A FIFTH WAY TO MARK WORK. Assigning says whose job it is;
 * handling says it is finished; a note says something to the next person. A
 * star says only "I want this back in front of me", it is PRIVATE, and it
 * moves no number on anybody else's screen. The moment it means anything to a
 * colleague it has become a second assignment system with none of the rules.
 *
 * WHY "STARRED" AND NOT "SAVED". This product already has Saved replies, one
 * line away in the same nav group, and they are unrelated. Two items starting
 * with the same word in the same menu is the collision the vocabulary rules
 * here exist to stop — so the word changed and the icon changed with it. The
 * word and the mark have to agree or neither is readable.
 *
 * THE STAR IS NOT THE ROW. Half of these sit inside something clickable, so
 * the click stops here — starring a conversation must never also open it.
 */
export function starButton(refId, { starred = false, after = null } = {}) {
  let on = Boolean(starred);
  const node = el('button.star', { type: 'button' });
  /* Starring something redraws the grid it is in on most of these screens,
   * so this node is replaced by its own press. The name is what lets the
   * keyboard find the new one — see `mount` in shared/ui.js. */
  node.dataset.keep = `star:${refId}`;

  const paint = () => {
    node.classList.toggle('on', on);
    node.setAttribute('aria-pressed', on ? 'true' : 'false');
    /*
     * A LABEL, BECAUSE THE SHAPE IS NOT A WORD. A filled star and a hollow
     * one differ by a fill, which is nothing at all to a screen reader and
     * very little at the end of a long row.
     */
    node.setAttribute('aria-label', on ? 'Starred. Press to take the star off.' : 'Star this');
    node.replaceChildren(el('span.star-i', { 'aria-hidden': 'true' }, on ? '★' : '☆'));
    explain(node, on
      ? 'Starred. It is on your Starred screen, and only you can see it there.'
      : 'Keep this where you can find it again. Only you see what you star.');
  };
  paint();

  node.onclick = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    /* Two fast clicks would otherwise race and leave the icon disagreeing
     * with what was stored. */
    const release = heldDown(node);
    try {
      const result = await data.starred.toggle(refId);
      on = result.starred;
      paint();
      if (after) await after();
    } catch (error) {
      toast(error.message || 'That did not go through.', 'bad');
    } finally {
      release();
    }
  };

  return node;
}

/**
 * ─── THE HANDSHAKE ─────────────────────────────────────────────
 *
 * The second control on every interaction, and the one that answers a
 * question the star cannot: not "I want this back" but "this is business".
 *
 * WHY IT IS HERE AND NOT ONLY ON THE BOARD. Nobody reads a kanban and
 * realises a deal exists. They read a story mention from an account with
 * two million followers, or a comment asking about wholesale, and recognise
 * it in the half-second before they scroll past — and if the only way to
 * act on that is to remember a handle, open another screen and type it in
 * again, it does not get acted on. The pipeline has to be reachable from
 * where the recognition happens or the pipeline is a screen somebody fills
 * in on Fridays.
 *
 * IT IS NOT A STAR AND IT IS NOT A FIFTH WAY TO MARK WORK. A star is
 * private and means nothing to anybody else. This is the opposite in every
 * respect: it is shared, it has a stage, it carries money, it changes the
 * figure at the top of the Partnerships screen, and it shows up in the
 * activity log with a name against it. The two sit side by side precisely
 * because they are not the same kind of act, and the icons say so — a
 * hollow star against two hands.
 *
 * ONE PRESS OPENS A QUESTION, NEVER A STATE CHANGE. The star toggles,
 * because there is exactly one thing it could mean. This cannot: "in
 * partnerships" is six stages and a figure, and a control that silently
 * picked one of them would be guessing at the only part that matters. So
 * the press opens the dialog, every time, tagged or not — which is also
 * what makes the same button the way back out.
 */
/**
 * @param {object} [options]
 * @param {boolean} [options.label]
 *   AND SOMETIMES IT HAS TO SAY THE WORD.
 *
 *   An icon with no label works on a card, where it sits in a row of other
 *   icons and the whole row reads as "things you can do to this". It fails
 *   completely in the header of an opened interaction, which already holds
 *   History, Mark resolved and Hand to… — three buttons wearing words. Put
 *   an unlabelled handshake next to those and it stops being read as a
 *   control at all: it is a small shape among sentences, and when the
 *   account IS in the pipeline it is a small TINTED shape, which reads as a
 *   status badge. Somebody looking for how to mark a conversation as a
 *   partnership looks straight past it.
 *
 *   Labelled, it also stops hiding the answer. "Partnership · Reviewing" on
 *   the thread you are reading is the stage, on the screen, without
 *   pressing anything — which is the question the tint was being asked to
 *   answer with a colour.
 */
export function partnerButton(refId, { tag = null, after = null, label = false } = {}) {
  let held = tag;
  const node = el(`button.partner${label ? '.worded' : ''}`, { type: 'button' });
  /* THE NAME THE DIALOG FINDS IT BY AGAIN. Tagging an account redraws the
   * list behind the dialog on most of the screens this button appears on,
   * so the node that opened it is gone by the time it shuts and the
   * keyboard would land on <body>. Keyed to the interaction, because that
   * is what makes this button the same button after a redraw. */
  node.dataset.keep = `partner:${refId}`;
  /*
   * EVERY BUTTON FOR THE SAME ACCOUNT MOVES TOGETHER.
   *
   * A partnership belongs to a HANDLE, not to the one mention somebody
   * happened to be looking at — tag a story mention from @slowbrewdaily and
   * the four other things they posted this week are in the pipeline too,
   * because it is one relationship. Without this, those four stay hollow
   * until the next full load, and a card that says "not in Partnerships"
   * about an account that is in Partnerships is a card actively lying.
   *
   * Redrawing the grid would also fix it and would be worse: ninety cards
   * rebuilt, the reader's place lost, and a scroll position thrown away
   * because they pressed a button on one card. This repaints the buttons
   * and nothing else.
   */
  watchers.add({ node, apply: (map) => { held = map.get(refId) || null; paint(); } });

  const paint = () => {
    node.classList.toggle('on', Boolean(held));
    /*
     * THE STAGE IS IN THE LABEL, NOT ONLY IN THE COLOUR. A tinted handshake
     * says "something", and the something is the whole content: an offer at
     * Talking and one that was Declined last month are opposite facts
     * wearing one tint. Anybody on a screen reader gets the stage; anybody
     * else gets it on hover and in the dialog a press away.
     */
    node.setAttribute('aria-label', held
      ? `In Partnerships at ${held.stageLabel}. Press to change or remove.`
      : 'Put this in Partnerships');
    node.replaceChildren(icon('wh-partnership', { size: 15 }));
    /* THE STAGE, NOT JUST THE WORD. "Partnership" on a lit button says only
     * what the tint already said; the stage is the fact somebody opened the
     * thread to find out. */
    if (label) {
      node.append(el('span.partner-t', held ? `Partnership · ${held.stageLabel}` : 'Partnership'));
    }
    explain(node, held
      ? `${held.handle} is in Partnerships at ${held.stageLabel}`
        + `${held.value === null ? '' : `, worth ${held.valueEstimated ? 'about ' : ''}${money(held.value)}`}.`
      : 'Put this in the partnerships pipeline — a stage, an owner and a figure.');
  };
  paint();

  node.onclick = async (event) => {
    /* Half of these sit inside something clickable. Tagging a conversation
     * must never also open it — the same rule as the star. */
    event.preventDefault();
    event.stopPropagation();
    const release = heldDown(node);
    try {
      const result = await partnerDialog(refId);
      if (result) {
        held = result.tag;
        paint();
        await repaintPartners();
        if (after) await after();
      }
    } finally {
      release();
      /*
       * THE DIALOG ALREADY HANDED THE KEYBOARD BACK — and on the screens
       * that pass an `after`, it handed it to a node this very block then
       * destroyed. `after()` redraws the list, so the button that opened
       * the dialog is a new one by now.
       *
       * So the restore happens HERE, after everything has settled, by the
       * name the button gave itself. Only when nothing else has claimed the
       * keyboard in the meantime: a screen that moves focus somewhere
       * deliberate after a tag gets to keep it.
       */
      const live = document.activeElement;
      if (!live || live === document.body || !live.isConnected) {
        document.querySelector(`[data-keep="partner:${refId}"]`)?.focus();
      }
    }
  };

  return node;
}

/**
 * THE QUESTION THE HANDSHAKE ASKS.
 *
 * Resolves `{ tag }` when something changed and `null` when nothing did, so
 * the button repaints only on a real change and a screen that passed an
 * `after` does not redraw ninety cards because somebody pressed Escape.
 *
 * IT ASKS THE SOURCE WHAT THIS IS, rather than being handed the card's own
 * copy of it. The rule that two interactions from one handle join ONE
 * partnership lives in the data layer, with the totals it affects; a dialog
 * assembling a partnership out of whatever the card happened to carry would
 * be a second copy of that rule, in a view, free to disagree.
 */
export async function partnerDialog(refId) {
  let context;
  try {
    context = await data.partnerships.forInteraction(refId);
  } catch (error) {
    toast(error.message || 'That could not be opened.', 'bad');
    return null;
  }

  const existing = context.partnership;
  const stages = context.stages;

  return new Promise((resolve) => {
    /*
     * RADIOS, NOT A DROPDOWN. Six stages each with a sentence explaining
     * what they mean is the entire decision being made here, and a <select>
     * shows one of the six at a time with none of the sentences. The
     * dropdown on the board can stay what it is — there, the column the
     * card is sitting in has already said where it is.
     */
    const chosen = existing?.stage ?? 'new';
    const name = `st${Math.random().toString(36).slice(2, 7)}`;
    const radios = stages.map((stage) => {
      const box = el('input', {
        type: 'radio', name, value: stage.key, checked: stage.key === chosen,
      });
      return el(`label.stagepick${stage.board ? '' : '.off-board'}`, [
        box,
        el('span.stagepick-b', [
          el('span.stagepick-t', stage.label),
          el('span.stagepick-d', stage.line),
        ]),
      ]);
    });

    /*
     * A PLAIN NUMBER BOX, AND THE SYMBOL IS NOT IN IT. Typing "£12,000" into
     * a field that then has to guess what was meant is how a pipeline total
     * ends up off by a factor of a thousand; the symbol sits beside the box
     * as a label, the box takes digits, and the source strips stray spaces
     * and commas rather than rejecting a paste.
     */
    const amount = input('value', {
      type: 'text', inputmode: 'numeric', autocomplete: 'off',
      placeholder: 'no figure',
      value: existing?.value === null || existing?.value === undefined ? '' : String(existing.value),
    });

    /* No variant class: a bare button IS the solid one here, and `.primary`
     * is a name this design system does not have. */
    /*
     * THREE DIFFERENT ACTS WEAR THREE DIFFERENT WORDS.
     *
     * Starting a partnership, linking a second thing to one that exists, and
     * changing the stage of something already linked are not the same, and a
     * button reading "Save" for all three leaves somebody guessing which one
     * they are about to do — particularly in the middle case, where the
     * account is already in the pipeline and this mention is not yet part of
     * why.
     */
    /* `.narrow`, because the default field is set to the prose measure and a
     * 30rem box for six digits invites a sentence the source will refuse. */
    const valueField = field(`What it is worth (${context.currency.symbol})`, amount,
      'Leave it empty if there is no figure. Press coverage and gifting carry no '
      + 'number and are not worth less for it.');
    valueField.classList.add('narrow');

    /*
     * WHOSE NUMBER IS THIS — THE ONLY QUESTION THE FIGURE CANNOT ANSWER
     * BY ITSELF.
     *
     * The board has always drawn the two differently: a tilde, an "our
     * estimate" chip, and a "~" on the open total, because a pipeline
     * forecast taken into a meeting is a different claim from a quote.
     * Until now only seeded rows could be estimates — anything an agent
     * typed was recorded as a figure the sender NAMED, which is false most
     * of the time. "Trade pricing for 40 sites" is worth working out and is
     * not a quote, so the honest agent had the choice of lying or leaving
     * it blank. Leaving it blank is how a pipeline total stops being worth
     * reading.
     *
     * OFF BY DEFAULT. A figure somebody typed with no further thought is
     * more often one they read in the message than one they invented, and
     * the stronger claim should be the one you have to pick.
     */
    const estimateBox = input('estimated', {
      type: 'checkbox',
      checked: Boolean(existing?.valueEstimated),
    });
    const estimateRow = el('label.check.partnermodal-est', [
      estimateBox,
      el('span', [
        'This is our estimate',
        el('span.hint', 'They named no figure — we worked it out from what they described. '
          + 'It shows on the board with a tilde and says so.'),
      ]),
    ]);
    /* The question only exists while there is a figure to ask it about. */
    const syncEstimate = () => {
      const has = amount.value.trim().length > 0;
      estimateRow.hidden = !has;
      if (!has) estimateBox.checked = false;
    };
    amount.addEventListener('input', syncEstimate);
    syncEstimate();

    /*
     * THEIR SIDE, ASKED BEFORE OURS.
     *
     * "What it is worth" is a judgement about an offer, and asking for the
     * judgement before the offer is how the offer stops being recorded at
     * all — which is exactly what happened: eleven partnerships, every one
     * of them carrying a number and not one of them saying what the other
     * side had actually proposed. Most of these are not sales. A joint
     * reel, a review, a crate of stock and a market stall are the normal
     * shapes, and a field that only takes currency quietly tells an agent
     * to invent one.
     */
    const offerKinds = context.offerKinds ?? [];
    const kindPick = select('offerKind',
      [{ value: '', text: 'Not said yet' },
        ...offerKinds.map((k) => ({ value: k.key, text: k.label }))],
      existing?.offerKind ?? '');
    const offerAmount = input('offerAmount', {
      type: 'text', inputmode: 'numeric', autocomplete: 'off',
      value: existing?.offerAmount === null || existing?.offerAmount === undefined
        ? '' : String(existing.offerAmount),
    });
    const offerTerms = input('offerTerms', {
      type: 'text', autocomplete: 'off', maxlength: '240',
      placeholder: 'a joint story and two reels, filmed at theirs',
      value: existing?.offerTerms ?? '',
    });
    const kindLine = el('p.hint.partnermodal-kindline', '');
    const offerAmountField = field('How much, or how many', offerAmount);
    offerAmountField.classList.add('narrow');
    const offerTermsField = field('In their words',
      offerTerms, 'The sentence somebody will read back when this is argued over.');
    let lastAsked = existing?.offerKind ?? '';
    const syncKind = () => {
      /* Same reason as the strip's editor: a count belongs to its kind. */
      if (kindPick.value !== lastAsked) {
        offerAmount.value = '';
        lastAsked = kindPick.value;
      }
      const kind = offerKinds.find((k) => k.key === kindPick.value) ?? null;
      kindLine.textContent = kind ? kind.line : '';
      kindLine.hidden = !kind;
      offerAmountField.hidden = !kind;
      offerTermsField.hidden = !kind;
      if (!kind) return;
      offerAmount.placeholder = kind.money ? `${context.currency.symbol} \u2014 leave empty if unsaid` : 'leave empty if unsaid';
      offerAmountField.querySelector('label, .field-l')?.replaceChildren(
        kind.money ? `How much (${context.currency.symbol})` : `How many ${kind.unit ?? ''}`.trim());
    };
    kindPick.addEventListener('change', syncKind);
    syncKind();

    const saveButton = el('button', {
      type: 'button',
      text: !existing ? 'Add to Partnerships' : (context.linked ? 'Save' : 'Link this one too'),
    });
    const cancelButton = el('button.quiet', { type: 'button', text: 'Cancel' });
    const removeButton = context.removal
      ? el('button.danger.quiet', { type: 'button', text: context.removal.label })
      : null;

    const dialog = el('dialog.modal.partnermodal', [
      el('h2', existing
        ? `${context.handle} in Partnerships`
        : `Put ${context.handle} in Partnerships`),
      el('p.partnermodal-what', [
        `From this ${context.kindWord}`,
        context.what ? el('span.partnermodal-q', `: “${context.what}”`) : null,
      ].filter(Boolean)),
      /*
       * WHY THE HANDSHAKE WAS ALREADY LIT ON SOMETHING NOBODY HAS TAGGED.
       *
       * The tint is about the ACCOUNT — see `interactionsOf` — so a mention
       * from a handle whose DM is in the pipeline draws lit, and somebody
       * opening it would otherwise be looking for a link that is not there
       * and wondering what they did.
       */
      existing && !context.linked
        ? note('info', `${existing.handle} is already in Partnerships at ${stageOf(stages, existing.stage)}. `
            + `This ${context.kindWord} is not part of what put them there — linking it says it is.`)
        : null,
      existing && context.linked && existing.sourceCount > 1
        ? el('p.hint', `${count(existing.sourceCount)} things are linked to this partnership.`)
        : null,

      el('fieldset.stagepicks', [
        el('legend', 'Where it is'),
        ...radios,
      ]),

      el('fieldset.offerask', [
        el('legend', 'What they are offering'),
        field('Kind of thing', kindPick),
        kindLine,
        offerAmountField,
        offerTermsField,
      ]),

      valueField,
      estimateRow,

      context.removal ? el('p.partnermodal-rm', context.removal.line) : null,

      /*
       * THE DESTRUCTIVE ONE IS AT THE OTHER END OF THE ROW.
       *
       * Save and Cancel keep the order and the right-hand end every other
       * dialog in this product puts them at — see `.modal-actions` — so the
       * pointer lands where it always lands. Removal is pushed to the far
       * left, as far from that path as the row allows, for the reason the
       * comment on `.modal-actions` gives: the pointer arrives from above
       * and to the right, and an irreversible act on that path is one people
       * press by accident.
       */
      el('div.row.modal-actions', [
        removeButton,
        removeButton ? el('span.modal-spacer') : null,
        saveButton, cancelButton,
      ].filter(Boolean)),
    ].filter(Boolean));

    /* Read before the dialog opens, used on every way out — see `openedFrom`
     * in shared/ui.js. This one needs it most: tagging an account redraws
     * the list behind the dialog, so the control that opened it is a new
     * node by the time it shuts. */
    const handBack = openedFrom();
    let settled = false;
    /* Every route out goes through one function and none of them waits on
     * `close` — the same trap `confirmDialog` documents, where hanging the
     * promise off the event alone never settled under headless Chrome. */
    const finish = (answer) => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      handBack();
      resolve(answer);
    };

    const busy = (on) => {
      saveButton.disabled = on;
      cancelButton.disabled = on;
      if (removeButton) removeButton.disabled = on;
    };

    saveButton.onclick = async () => {
      const stage = dialog.querySelector(`input[name="${name}"]:checked`)?.value || 'new';
      busy(true);
      try {
        const result = await data.partnerships.tag(refId, {
          stage, value: amount.value.trim(), estimated: estimateBox.checked,
          offer: {
            kind: kindPick.value || null,
            amount: kindPick.value ? offerAmount.value.trim() : null,
            terms: kindPick.value ? offerTerms.value.trim() : null,
          },
        });
        const row = result.partnership;
        const worth = row.value === null || row.value === undefined
          ? ''
          /* Exact: this is reading back a number somebody just typed, and
           * "£5.1k" in answer to 5100 asks them to check it was taken. */
          : ` · ${row.valueEstimated ? '~' : ''}${money(row.value, undefined, { exact: true })}${row.valueEstimated ? ' (our estimate)' : ''}`;
        const theirs = row.offerSaid ? ` · they offer ${row.offerSaid}` : '';
        toast(result.started
          ? `${row.handle} is in Partnerships at ${stageOf(stages, stage)}${theirs}${worth}.`
          : `${row.handle} — ${stageOf(stages, stage)}${theirs}${worth}.`);
        finish({
          tag: {
            refId,
            partnershipRefId: row.refId,
            handle: row.handle,
            stage: row.stage,
            stageLabel: stageOf(stages, row.stage),
            value: row.value ?? null,
            valueEstimated: Boolean(row.valueEstimated),
          },
        });
      } catch (error) {
        toast(error.message || 'That did not go through.', 'bad');
        busy(false);
      }
    };

    if (removeButton) {
      removeButton.onclick = async () => {
        busy(true);
        try {
          const result = await data.partnerships.untag(refId);
          toast(result.removed
            ? `${result.handle} is out of Partnerships.`
            : `Unlinked. ${result.handle} is still in Partnerships.`);
          finish({ tag: null });
        } catch (error) {
          toast(error.message || 'That did not go through.', 'bad');
          busy(false);
        }
      };
    }

    cancelButton.onclick = () => finish(null);
    dialog.onclick = (event) => { if (event.target === dialog) finish(null); };
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); finish(null); });
    dialog.addEventListener('close', () => finish(null));

    document.body.append(dialog);
    dialog.showModal();
    /*
     * THE STAGE IT IS ALREADY AT, not the first one in the list.
     *
     * A radio group is one tab stop and the arrow keys move within it, so
     * focusing an unchecked radio puts the ring on one answer while the dot
     * sits on another — two different things claiming to be the selection,
     * and arrowing from there starts one place further along than anybody
     * expects. Never the destructive button at the other end.
     */
    const here = dialog.querySelector(`input[name="${name}"]:checked`);
    (here || radios[0].querySelector('input') || saveButton).focus();
  });
}

const stageOf = (stages, key) => stages.find((s) => s.key === key)?.label ?? key;

/*
 * The handshakes currently on screen. Pruned by `isConnected` rather than
 * unregistered on teardown: a card is discarded by `mount()` replacing its
 * parent's children, and there is no hook in that for a button to notice it
 * has gone. Asking the document is the one answer that cannot drift.
 */
const watchers = new Set();

async function repaintPartners() {
  for (const watcher of watchers) {
    if (!watcher.node.isConnected) watchers.delete(watcher);
  }
  if (!watchers.size) return;
  try {
    const map = partnerMap(await data.partnerships.tags());
    for (const watcher of watchers) watcher.apply(map);
  } catch {
    /* Swallowed on purpose: this is a consistency pass over buttons that are
     * already correct about themselves. The one that was pressed repainted
     * from the answer it got; failing to refresh its siblings leaves them
     * stale until the next load, which is a worse screen and not a broken
     * one. Putting a red toast on it would report a failure for an act that
     * succeeded. */
  }
}

/** Keyed by the interaction, which is how every card asks the question. */
export const partnerMap = (rows) => new Map((rows || []).map((row) => [row.refId, row]));

/**
 * WHETHER THIS PERSON GETS A HANDSHAKE AT ALL.
 *
 * Partnerships is an entitlement, not a screen every business carries, and
 * a control that puts things on a screen somebody's plan does not include
 * is a control that files work into a drawer they cannot open. Both halves
 * are checked — the business must hold the feature AND the person must be
 * allowed near conversations — because they are different refusals and
 * neither implies the other.
 */
export const canPartner = (me) => Boolean(
  me?.features?.includes('partnerships') && me?.permissions?.includes('partnerships.manage'),
);

/**
 * IS THERE AN ACCOUNT ON THE OTHER END OF THIS ROW AT ALL.
 *
 * `partnerControl`'s `can` has always meant this, and the source has always
 * decided it the same way: `forInteraction` reads `personOf(found).handle`
 * and throws 422 — "Instagram does not name who wrote this, so there is no
 * account to put in the pipeline" — the moment it is null.
 *
 * THE SCREENS WERE ASKING A DIFFERENT QUESTION, in a row shape that cannot
 * answer it. `can: !item.anonymous && !item.us` is how a COMMENT row says
 * it, and comment rows are the only rows that carry those two fields. A
 * mention, a story mention and a conversation carry neither, so both halves
 * read `undefined`, the guard was true on every card ever drawn, and the
 * handshake appeared on cnv-0001 — a customer Instagram will not name —
 * where pressing it could only ever produce the 422.
 *
 * So the question is asked once, here, in the shape the source uses:
 *
 *   - a conversation keeps the person one level down, in `customer`;
 *   - everything else IS the person's own row;
 *   - a comment we published carries OUR handle, so the handle alone would
 *     say yes to a partnership with ourselves — `us` is the one extra fact
 *     no handle can stand in for;
 *   - an anonymous comment carries no handle at all, which is why
 *     `anonymous` needs no separate test: its absence is the whole point.
 */
export const hasAccount = (row) => {
  if (!row || row.us) return false;
  const who = row.customer ?? row;
  return Boolean(who?.handle);
};

/**
 * The whole account's links, as a map, or an empty one when the feature is
 * off — so a screen can ask unconditionally and the gate lives in one place
 * rather than in an `if` on five screens that will not stay in step.
 */
export async function partnerTags(me) {
  if (!canPartner(me)) return new Map();
  try {
    return partnerMap(await data.partnerships.tags());
  } catch {
    /* A screen whose cards cannot say whether they are in the pipeline is
     * still a screen worth showing. The buttons simply draw hollow. */
    return new Map();
  }
}

/**
 * The handshake as a card act: null when it does not apply, so it drops out
 * of the `.filter(Boolean)` every acts row already has.
 */
export function partnerControl(refId, { tags = null, me = null, after = null, can = true, label = false } = {}) {
  /*
   * `can` IS NOT A PERMISSION, it is "is there an account here at all".
   *
   * Two rows in a comment section have nothing to put in a pipeline: one
   * Instagram will not name the author of, and one we wrote ourselves. The
   * source refuses both — see `forInteraction` — and refusing is the right
   * behaviour for an id arriving from anywhere. But a button that is certain
   * to fail is a button that should not be drawn, and the fact that decides
   * it lives on the row, so the row says so.
   */
  if (!can || !canPartner(me)) return null;
  return partnerButton(refId, { tag: tags?.get(refId) || null, after, label });
}

/* ══════════════════════════════════════════════════════════════════════════
   THE PARTNERSHIP, ON THE INTERACTION, WITHOUT PRESSING ANYTHING.
   ══════════════════════════════════════════════════════════════════════════

   A BUTTON THAT OPENS A QUESTION IS NOT THE SAME AS AN ANSWER ON THE PAGE.

   The handshake had already been made findable — given a word, an outline
   and the stage. It was still a button, and everything it holds was still
   one press and one dialog away: the stage you could only CHANGE by opening
   it, the figure you could not see at all, the removal you had to go
   looking for. Asked three times where these were, which is three times
   more than a thing needs to be asked before the answer is that it is in
   the wrong place.

   WHAT A PERSON READING A CONVERSATION ACTUALLY NEEDS is the state and the
   two changes they make most, in front of them: which stage this deal is
   at, what we think it is worth, and the way to move either. Not a door to
   a room containing those things.

   So this is a strip, not a button. It is on every opened interaction, in
   both states, because "is this business?" is a question you ask about a
   conversation BEFORE you know the answer — a control that appears only
   once the answer is yes is a control nobody can use to say yes.

   THE DIALOG SURVIVES AND IS NOT A DUPLICATE. It is where an account is
   put into the pipeline for the first time — a decision with a stage, a
   figure and a link in it — and it is reached from here. What is inline is
   the editing of something that already exists.
   ══════════════════════════════════════════════════════════════════════ */

/**
 * @param {string} refId The interaction this is being read on.
 * @param {object} [options]
 * @param {boolean} [options.can] False where there is no account behind the
 *   row at all — our own comment, or one Instagram will not name.
 */
/* ══════════════════════════════════════════════════════════════════════
   THE DEAL, EDITED IN PLACE — ONE IMPLEMENTATION, TWO SURFACES.

   Their offer and our figure are the two facts a partnership IS, and both
   are read in two places: the strip on a conversation, and the panel that
   opens from the board. They were editable in the first and frozen in the
   second — so the board, the screen whose entire subject is these two
   numbers, was the one place you could not change them.

   The fix is not a second editor. A number with two editors is a number
   with two validation rules, two unit-switching bugs and two places to
   forget the "our estimate" flag; this product already says, about the
   thread, that a second rendering of a thing is a second thing that can
   disagree with the first. So the fields moved out here, and both
   surfaces call them.

   WHAT THE CALLER OWNS: where the nodes go, and what counts as a redraw.
   WHAT THIS OWNS: which field is open, the unit that follows the kind,
   and what is sent.

   @param {function} ctx Returns { currency, offerKinds }. A getter, not a
     value: the strip does not know either until its own load resolves.
   @param {function} saved Awaited after a write goes through.
   @param {function} repaint Redraws whatever is holding these nodes.
   ══════════════════════════════════════════════════════════════════════ */
export function dealFields({ ctx, saved, repaint, layout = 'strip' }) {
  let editing = null;   /* null | 'value' | 'offer' — only ever one at a time */

/*
 * TWO SIDES, AND THE LABELS ARE NOT DECORATION.
 *
 * "~£4,200" on its own is unreadable the moment a partnership can also
 * carry "2 reels": the reader cannot tell whose number they are looking
 * at. The labels are what make the pair mean anything, so they are not
 * dropped at narrow widths — the strip wraps instead.
 */
const side = (label, control, extra) => el('span.parbar-side', [
  el('span.parbar-lab', label), control, extra,
].filter(Boolean));

/* The value IS the control. A figure beside a "Change the figure" button
 * is two things to aim at for one act, and the row has no room for two of
 * those. Dotted underline and a hover state say it can be pressed. */
const openEditor = (which, text, label) => el('button.parbar-edit', {
  type: 'button', 'aria-label': label, 'data-edit': which,
  onclick: () => { editing = which; repaint(); },
}, text);

/*
 * ──────────────────────────────────────────────────────────────────
 * WHERE THE KEYBOARD GOES WHEN THE EDITOR CLOSES.
 *
 * Saving or cancelling replaces the editor with the two values it was
 * editing, so the button that was pressed no longer exists and focus fell
 * to <body> — in the middle of a form, which is the worst place to lose it.
 *
 * It goes back to the value itself, which is both the control that opened
 * the editor and the thing that has just changed: the figure a person
 * saved is the first thing a screen reader then reads.
 *
 * The bar that HOLDS the editor survives the repaint — the strip replaces
 * its children, the panel replaces `dealHost`'s — so it is the honest
 * place to look from. A board can have several of these on screen at once,
 * and searching the document would find another card's figure.
 */
const landBack = (host, which) => {
  const root = host?.isConnected ? host : null;
  root?.querySelector(`.parbar-edit[data-edit="${which}"]`)?.focus();
};

/*
 * ONE PAIR OF EDITORS, TWO PRESENTATIONS, AND THE SPLIT IS DELIBERATE.
 *
 * A strip on a conversation has one line to say both facts in, so it says
 * them small and sideways. The panel is where the figure is READ — it is
 * the number somebody repeats in a meeting — so it keeps the full-size
 * amount and, under it, the sentence saying whose claim it is.
 *
 * What is NOT duplicated is the part that can be wrong: the unit that
 * follows the kind, the estimate flag, what gets sent. Both layouts open
 * the same two editors below. Presentation differing by surface is
 * ordinary; a second set of rules about money is not.
 */
const panel = layout === 'panel';

function worthSide(row) {
  const unset = row.value === null || row.value === undefined;
  const said = unset
    ? 'Put a figure on it'
    : `${row.valueEstimated ? '~' : ''}${money(row.value, ctx().currency, { exact: true })}`;
  const button = openEditor('value', said,
    `Change what ${row.handle} is worth to us`);
  if (unset) button.classList.add('unknown');
  if (panel) {
    button.classList.add('parv-n');
    /* The label carries "Our estimate" here, so the amber chip the strip
     * uses can go: it was the alarm colour spent on a caveat. */
    return el('div.pardeal-half', [
      el('span.parbar-lab', row.valueEstimated ? 'Our estimate' : 'Worth to us'),
      button,
      row.valueNote ? el('p.hint', row.valueNote) : null,
    ].filter(Boolean));
  }
  return side('Worth to us', button,
    row.valueEstimated ? badge('our estimate', 'warn') : null);
}

function offerSide(row) {
  const button = openEditor('offer', row.offerSaid ?? 'Add what they offered',
    `Change what ${row.handle} is offering`);
  if (!row.offerSaid) button.classList.add('unknown');
  if (panel) {
    button.classList.add('parv-n');
    return el('div.pardeal-half', [
      el('span.parbar-lab', 'They offer'),
      button,
      /* Their words, whole. The strip clips them to its row; a panel has
       * the width, and the terms are what a partnership is agreed on. */
      row.offerTerms ? el('p.hint', `\u201c${row.offerTerms}\u201d`) : null,
    ].filter(Boolean));
  }
  /* Their words sit beside the kind, clipped to the row and whole in the
   * title — a partnership is agreed on the terms, not on the category. */
  const terms = row.offerTerms
    ? el('span.parbar-terms', { title: row.offerTerms }, row.offerTerms)
    : null;
  return side('They offer', button, terms);
}

/* ── EDITING THE FIGURE, IN PLACE ────────────────────────────────────── */
function valueEditor(row) {
  const box = input('value', {
    type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: 'no figure',
    value: row.value === null || row.value === undefined ? '' : String(row.value),
  });
  box.classList.add('parbar-in');
  const est = input('estimated', { type: 'checkbox', checked: Boolean(row.valueEstimated) });
  const save = el('button.sm', { type: 'button', text: 'Save' });
  const cancel = el('button.sm.quiet', { type: 'button', text: 'Cancel' });

  save.onclick = async () => {
    /* Read before the write: the repaint that follows destroys this button
     * but not the bar it sits in. */
    const host = save.parentNode;
    save.disabled = true; cancel.disabled = true;
    try {
      await data.partnerships.value(row.refId, {
        /* An empty box is "take the figure off", which is a real answer
         * and the reason this sends '' rather than skipping the call. */
        value: box.value.trim(), estimated: est.checked,
      });
      editing = null;
      toast('Noted.');
      await saved();
      landBack(host, 'value');
    } catch (error) {
      toast(error.message || 'That did not go through.', 'bad');
      save.disabled = false; cancel.disabled = false;
    }
  };
  cancel.onclick = () => {
    const host = cancel.parentNode;
    editing = null; repaint();
    landBack(host, 'value');
  };

  return [
    el('span.parbar-lab', 'Worth to us'),
    el('span.parbar-c', ctx().currency.symbol),
    box,
    el('label.check.parbar-est', [est, el('span', 'our estimate')]),
    save,
    cancel,
  ];
}

/* ── EDITING WHAT THEY OFFERED, IN PLACE ─────────────────────────────── */
function offerEditor(row) {
  const kinds = ctx().offerKinds ?? [];
  const pick = select('kind',
    [{ value: '', text: 'Nothing recorded yet' },
      ...kinds.map((k) => ({ value: k.key, text: k.label }))],
    row.offerKind ?? '');
  pick.classList.add('sm');
  pick.setAttribute('aria-label', 'What kind of thing they are offering');

  const amount = input('offerAmount', {
    type: 'text', inputmode: 'numeric', autocomplete: 'off',
    value: row.offerAmount === null || row.offerAmount === undefined ? '' : String(row.offerAmount),
  });
  amount.classList.add('parbar-in');

  const terms = input('offerTerms', {
    type: 'text', autocomplete: 'off', maxlength: '240',
    placeholder: 'in their words \u2014 "a joint story and two reels"',
    value: row.offerTerms ?? '',
  });
  terms.classList.add('parbar-said');

  /*
   * THE UNIT FOLLOWS THE KIND, AND THE KIND CAN CHANGE WHILE THE BOX IS
   * OPEN. A "£" left standing in front of a box that now counts reels is
   * the mistake this whole pair of fields exists to stop.
   */
  /*
   * A COUNT BELONGS TO ITS KIND. Switching "Something together · 3 posts"
   * to "A swap" and leaving the 3 behind produces "A swap · 3 posts",
   * which is a sentence nobody wrote. The source clears the figure on a
   * kind change for the same reason; the box has to agree with it, or it
   * keeps handing the old number straight back.
   */
  let lastKind = row.offerKind ?? '';
  const unit = el('span.parbar-c', '');
  /* One box for the pair, so the symbol can swap sides with the kind:
   * "£ 2000" reads as money and "2 reels" reads as a count, and `order`
   * moves it without rebuilding the field and losing what was typed. */
  const num = el('span.parbar-num', [unit, amount]);
  const syncUnit = () => {
    if (pick.value !== lastKind) {
      amount.value = '';
      lastKind = pick.value;
    }
    const kind = kinds.find((k) => k.key === pick.value) ?? null;
    const none = !kind;
    num.hidden = none;
    terms.hidden = none;
    if (none) return;
    unit.textContent = kind.money ? ctx().currency.symbol : (kind.unit ?? '');
    unit.style.order = kind.money ? '0' : '2';
    amount.placeholder = kind.money ? 'no figure' : 'how many';
    amount.setAttribute('aria-label',
      kind.money ? 'How much, in pounds' : `How many ${kind.unit ?? 'of them'}`);
  };
  pick.addEventListener('change', syncUnit);
  syncUnit();

  const save = el('button.sm', { type: 'button', text: 'Save' });
  const cancel = el('button.sm.quiet', { type: 'button', text: 'Cancel' });
  save.onclick = async () => {
    /* Read before the write: the repaint that follows destroys this button
     * but not the bar it sits in. */
    const host = save.parentNode;
    save.disabled = true; cancel.disabled = true;
    try {
      await data.partnerships.offer(row.refId, {
        kind: pick.value || null,
        amount: pick.value ? amount.value.trim() : null,
        terms: pick.value ? terms.value.trim() : null,
      });
      editing = null;
      toast('Noted.');
      await saved();
      landBack(host, 'offer');
    } catch (error) {
      toast(error.message || 'That did not go through.', 'bad');
      save.disabled = false; cancel.disabled = false;
    }
  };
  cancel.onclick = () => {
    const host = cancel.parentNode;
    editing = null; repaint();
    landBack(host, 'offer');
  };

  return [el('span.parbar-lab', 'They offer'), pick, num, terms, save, cancel];
}

  return {
    get open() { return editing; },
    close() { editing = null; },
    /* The two sides, or the single editor that has replaced them. */
    render(row) {
      if (editing === 'value') return valueEditor(row);
      if (editing === 'offer') return offerEditor(row);
      /* Their side first. It is the thing that arrived; our figure is the
       * answer to it, and a pipeline that shows only the answer is how
       * somebody forgets a partnership was never about money. */
      return [offerSide(row), worthSide(row)];
    },
  };
}

export function partnerBar(refId, { me = null, after = null, can = true } = {}) {
  if (!can || !canPartner(me)) return null;
  /*
   * IT STARTS WITH NOTHING IN IT, AND DRAWS NOTHING WHILE IT HAS NOTHING.
   *
   * A strip that says the word "Partnership" and no more for the length of
   * a round trip is a box that looks broken, and on a comment Instagram
   * will not name an author for it never fills in — it just sits there.
   * `.wait` keeps it out of the layout until there is an answer to show.
   */
  const node = el('div.parbar.wait');
  let context = null;

  /* The two editable facts, from the one place they are implemented. */
  const deal = dealFields({
    ctx: () => context,
    saved: async () => { await load(); await settle(); },
    repaint: () => paint(),
  });

  const settle = async () => {
    /* Everything else on the page that shows this account's state moves with
     * it — the cards behind the panel, the row in the list underneath. */
    await repaintPartners();
    if (!after) return;
    try {
      await after();
    } catch (error) {
      /*
       * THE WRITE ALREADY SUCCEEDED. Somebody else's redraw failing after
       * it is a stale screen, not a failed save, and reporting it inside
       * the save's own catch told the agent their change had not gone
       * through when it had — with a raw TypeError as the message. Kept
       * out of the toast, kept in the console, where a stale screen is
       * diagnosable.
       */
      console.warn('partnership strip: the page did not redraw after a write', error);
    }
  };

  const load = async () => {
    try {
      context = await data.partnerships.forInteraction(refId);
    } catch {
      /*
       * NO ACCOUNT HERE, OR THE FEATURE SAID NO. Either way there is
       * nothing to show and nothing to apologise for — an empty strip
       * reading "Partnership —" on a comment Instagram will not name an
       * author for is chrome about our own plumbing.
       */
      node.remove();
      return;
    }
    paint();
  };


  /* ── THE STAGE, AS THE BOARD'S OWN LIST ──────────────────────────────── */
  function stagePick(row) {
    const picker = select('stage',
      context.stages.map((st) => ({ value: st.key, text: st.label })), row.stage);
    picker.classList.add('sm');
    picker.setAttribute('aria-label', `Move ${row.handle} to another stage`);
    picker.onchange = async () => {
      const stage = picker.value;
      if (stage === row.stage) return;
      /*
       * THE SAME CONFIRM THE BOARD ASKS. Declining is the one move that
       * reads as a decision about somebody rather than about work, and a
       * guard that exists on one route and not another is not a guard.
       */
      if (stage === 'declined') {
        const ok = await confirmDialog({
          title: `Decline ${row.handle}?`,
          body: [
            'It moves to Declined and stops appearing in the open total.',
            'Nothing is sent. They are not told anything by this.',
          ],
          confirmText: 'Decline it',
          cancelText: 'Keep it open',
        });
        if (!ok) { picker.value = row.stage; return; }
      }
      const release = heldDown(picker);
      try {
        await data.partnerships.move(row.refId, stage);
        toast(`${row.handle} — ${stageOf(context.stages, stage)}.`);
        await load();
        await settle();
      } catch (error) {
        toast(error.message || 'That did not move.', 'bad');
        picker.value = row.stage;
        release();
      }
    };
    return picker;
  }

  function paint() {
    node.classList.remove('wait');
    const row = context.partnership;

    /*
     * NOT IN THE PIPELINE: NOTHING AT ALL.
     *
     * This used to draw a full-width strip reading "Partnership · Not in
     * the pipeline · [Add to Partnerships]" on EVERY conversation, mention
     * and story tag that was not a partnership — which is nearly all of
     * them. A bar announcing an absence, permanently, on the busiest
     * surface in the product.
     *
     * It was built to say so "rather than saying nothing", and that was
     * right while the handshake was nowhere else. It is not right now: the
     * same control sits on the row in the list and in the header beside
     * the star, lit when the account is in the pipeline and quiet when it
     * is not. The strip was a second answer to a question already
     * answered, taking a whole row of a conversation pane to do it.
     *
     * The bar is for a partnership that EXISTS — the stage, their offer,
     * our figure. With none, the icon is the whole interface.
     */
    if (!row) {
      node.replaceChildren();
      node.hidden = true;
      node.classList.remove('on');
      return;
    }
    node.hidden = false;

    const bits = [
      icon('wh-partnership', { size: 15 }),
      el('span.parbar-k', 'Partnership'),
      stagePick(row),
    ];

    bits.push(...deal.render(row));

    bits.push(el('span.parbar-gap'));

    /*
     * LINKED AND IN THE PIPELINE ARE TWO FACTS, and the right-hand control
     * is a different act for each. An account can be in the pipeline from a
     * DM last week while the mention being read is attached to nothing:
     * there is no link to take off, and offering "Remove" would either lie
     * or delete the wrong thing.
     */
    if (context.linked && context.removal) {
      const rm = el('button.sm.danger.quiet', { type: 'button', text: context.removal.label });
      rm.onclick = async () => {
        const ok = await confirmDialog({
          title: context.removal.label + '?',
          body: [context.removal.line, 'Nothing is sent. They are not told anything by this.'],
          confirmText: context.removal.label,
          cancelText: 'Leave it',
        });
        if (!ok) return;
        const release = heldDown(rm);
        try {
          const result = await data.partnerships.untag(refId);
          toast(result.removed
            ? `${result.handle} is out of Partnerships.`
            : `Unlinked. ${result.handle} is still in Partnerships.`);
          await load();
          await settle();
        } catch (error) {
          toast(error.message || 'That did not go through.', 'bad');
          release();
        }
      };
      bits.push(rm);
    } else {
      const link = el('button.sm.quiet', { type: 'button', text: 'Link this one too' });
      link.onclick = async () => {
        const release = heldDown(link);
        try {
          await data.partnerships.tag(refId, { stage: row.stage });
          toast(`Linked to ${row.handle}.`);
          await load();
          await settle();
        } catch (error) {
          toast(error.message || 'That did not go through.', 'bad');
          release();
        }
      };
      bits.push(el('span.parbar-un', 'This one is not part of it'), link);
    }

    node.replaceChildren(...bits);
    node.classList.add('on');
  }

  void load();
  return node;
}

export function cardActions(parts) {
  const kept = parts.filter(Boolean);
  return kept.length ? el('div.gtile-acts', kept) : null;
}

/*
 * ═══ THE TWO GRID CARDS, AND WHY THEY LIVE HERE ═════════════════════════
 *
 * Starred shows the same things Mentions and Story mentions show, and the one
 * thing it must not do is draw them a second way. A collected item that reads
 * differently from the item it collects is a screen somebody has to learn
 * twice, and the two copies drift the first time either is improved.
 *
 * WHAT THE PAGE SUPPLIES is everything that is about the page rather than the
 * item: who is reading, what they may do, where "open" goes, and whatever
 * controls belong beside it. The card itself has no opinion about any of
 * that, which is what makes it the same card on both screens.
 *
 * `onOpen` OR `openHref`, NEVER BOTH. On its own grid, opening is a panel
 * over the list; from a collection it is a navigation to the screen the thing
 * lives on. The difference is a button versus a link, and a link is what a
 * navigation has to be — middle-click, open-in-new-tab and "where does this
 * go" in the status bar are not features a button can fake.
 */
function openControl({ onOpen, openHref, label: text }) {
  if (onOpen) return button(text, onOpen, 'quiet');
  if (openHref) return el('a.actbtn.quiet', { href: openHref }, text);
  return null;
}

/** A tag in somebody's caption or comment, as the Mentions grid draws it. */
export function mentionTile(item, {
  me = null, onOpen = null, openHref = null, canReply = false, acts = [],
  /*
   * THE TICK, WHEN THE SCREEN IS OFFERING ONE. It goes at the head of the
   * acts row rather than floating over the card's corner: every control on
   * this card lives in that one row, and a selection box somewhere else
   * would be the one thing you have to look for. Absent entirely when the
   * screen has nothing to do with a group — Starred draws the same card
   * and has no bulk verbs.
   */
  pick = null,
} = {}) {
  const open = onOpen || (openHref ? () => { location.href = openHref; } : null);
  /* WHICH CARD THIS IS, on the card. Not decoration: the grid pages, and a
   * pager over an order with unstable ties can show the same row twice and
   * another never — which is unfalsifiable from the outside unless the rows
   * say who they are. */
  return el(`div.gtile${pick?.checked ? '.picked' : ''}`, { 'data-ref': item.refId }, [
    /*
     * The time and the reach live in the head with the handle, the way the
     * app puts them, instead of in a footer three blocks down. The card reads
     * top to bottom as one thing said by one person.
     */
    authorHead(item, { at: item.at, likeCount: item.likeCount }),
    /*
     * ONE LABEL FOR WHERE IT HAPPENED, not two. The corner used to say
     * "their post"/"a comment" while a badge in the footer said "on
     * theirs"/"on our post" — the same fact, in two vocabularies, eight
     * centimetres apart.
     */
    mediaTile(item, {
      label: `${item.kind === 'post' ? 'in a caption' : 'in a comment'} · ${item.ours ? 'our post' : 'theirs'}`,
      onclick: open,
    }),
    /*
     * WITHHELD, NOT PRINTED. Same rule as the abuse lane: somebody opened a
     * mentions gallery, which is consent to know it happened, not consent to
     * read it on the way past.
     */
    item.withheld
      ? el('p.gtile-cap', el('span.hint', `Held back — ${item.withheld}.`))
      : (item.caption ? el('p.gtile-cap.said.quoted', `“${item.caption}”`) : null),
    /* Under their words, never above them: the caption is what was said,
     * this is what we made of it, and that order is the claim. */
    readingBlock(item, { compactLine: true }),
    /* What a colleague said about it, without having to open anything. */
    noteStrip(item),
    el('div.gtile-state', handledChips(item, me)),
    /*
     * ONE BUTTON AND ONE MENU. Four buttons in a wrapping row broke at a
     * different word on every card, so the same control sat in four places
     * across one grid. What somebody does forty times a day is on the card;
     * everything rare, destructive or navigational is behind the menu.
     */
    cardActions([
      pick,
      /* Quiet, not primary. Nine filled buttons down a grid is nine things
       * shouting equally, and opening a card commits to nothing. */
      openControl({ onOpen, openHref, label: canReply ? 'Open and reply' : 'Open' }),
      ...acts,
    ]),
  ].filter(Boolean));
}

/** Somebody's story, as the Story mentions grid draws it. */
export function storyTile(item, {
  me = null, onOpen = null, openHref = null, canReply = false, acts = [], pick = null,
} = {}) {
  const open = onOpen || (openHref ? () => { location.href = openHref; } : null);
  return el(`div.gtile${item.expired ? '.gone' : ''}${pick?.checked ? '.picked' : ''}`,
    { 'data-ref': item.refId }, [
    authorHead(item, { at: item.at }),
    /* The corner carries the story's own clock: how long is left, or that it
     * has run out and this is the copy nobody else still has. */
    mediaTile(item, {
      /* `storyLeft` already ends in "left" — adding it again read
       * "23h left left". */
      label: item.expired ? 'gone from Instagram' : storyLeft(item.expiresAt),
      onclick: open,
    }),
    item.caption ? el('p.gtile-cap.said.quoted', `“${item.caption}”`) : null,
    readingBlock(item, { compactLine: true }),
    noteStrip(item),
    el('div.gtile-state', handledChips(item, me)),
    /*
     * EXPIRED IS NOT A FAILURE STATE AND IS NOT TONED LIKE ONE. "Gone from
     * Instagram" is the product working: the account cannot see this any more
     * and we can. It sits on the media corner, where a live story carries its
     * countdown, so the two read as one clock.
     *
     * The corner is also where the kind is said, once. A `cardFoot` reading
     * `video` used to hang under this card, which put a bare lowercase word
     * on its own line directly beneath a chip in the picture above already
     * reading VIDEO — `mediaTile` has resolved `actuallyVideo` into that
     * chip since the day it was written.
     */
    cardActions([
      pick,
      openControl({ onOpen, openHref, label: canReply ? 'Open and reply' : 'Open' }),
      ...acts,
    ]),
  ].filter(Boolean));
}

/*
 * ═══ THE TWO CARDS WITH NOTHING TO SHOW ══════════════════════════
 *
 * A mention and a story mention are pictures with words attached, so their
 * cards are built around the picture. A comment under our own post and a
 * direct message are words with no picture at all — and the first instinct,
 * a grey square where the photo would be, is the worst of the options: it
 * reserves a third of the card for the statement that there is nothing to
 * see, and it makes four cards in one grid look like four cards where one
 * failed to load.
 *
 * So these two drop the media block and keep everything else: the same head,
 * the same quoted words, the same reading, the same state chips, the same
 * acts row. Side by side in one grid they read as the same family of card
 * — one kind simply has a picture in it and the other does not, which is
 * the truth about the two things.
 *
 * WHY THEY EXIST AT ALL. Nowhere else draws a comment or a conversation as
 * a card; both have a list row on their own screen, and the list row is
 * right there, because a queue is read down a column. A collection is not a
 * queue. It is four kinds of thing with no order between them, and a row
 * shape says "work down me" about a list that has no next item.
 * ═══════════════════════════════════════════════════════════════════════════
 */

/** A comment under one of our own posts, as a card. */
export function commentTile(item, {
  me = null, onOpen = null, openHref = null, acts = [],
} = {}) {
  return el(`div.gtile.gtile-words${item.deleted ? '.gone' : ''}`, [
    authorHead(item, { at: item.at, likeCount: item.likeCount }),
    /*
     * THE WORDS GO WHERE THE PICTURE WOULD HAVE BEEN, and they are the
     * reason the card is here, so they are not clamped to one line the way
     * a caption under a photo is.
     */
    item.deleted
      ? el('p.gtile-cap.said.gone', 'Deleted from Instagram. What was said is kept here.')
      : el('p.gtile-cap.said.quoted', `“${item.body}”`),
    readingBlock(item, { compactLine: true }),
    noteStrip(item),
    el('div.gtile-state', [
      /* Hidden is a thing WE did to it and is not in `handledChips`; on a
       * card away from the post it is the fact that explains why nobody can
       * find the comment under the post any more. */
      item.hidden ? badge('hidden on the post', 'warn') : null,
      ...handledChips(item, me),
    ].filter(Boolean)),
    cardActions([openControl({ onOpen, openHref, label: 'Open' }), ...acts]),
  ].filter(Boolean));
}

/** An inbox conversation, as a card. */
export function conversationTile(c, {
  me = null, onOpen = null, openHref = null, acts = [],
  /*
   * A CONVERSATION IS SELECTABLE TOO, and for a while it was the one kind
   * that was not.
   *
   * The mention and story cards took a tick and this one did not, which was
   * invisible until three kinds were put under one selection strip: on the
   * packaging finding the two interactions nobody had picked up were both
   * direct messages, so the filter that found them sat directly above a bar
   * reading "tick a few to hand them to somebody" with nothing tickable
   * under it. `interactions.handleMany` has always worked across kinds —
   * assigning is the same act on all three — so the only thing missing was
   * the box.
   */
  pick = null,
} = {}) {
  const customer = c.customer || {};
  const mine = me && c.assignedTo?.refId === me;
  return el(`div.gtile.gtile-words${pick?.checked ? '.picked' : ''}`,
    { 'data-ref': c.refId }, [
    /*
     * `authorHead` is written for an item that carries its own handle; a
     * conversation keeps the person one level down, so the person is handed
     * to it rather than the conversation. The `refId` is the customer's,
     * because the head's colour wash is a per-person thing and the same
     * person must not change colour between a card and a card.
     */
    authorHead({
      handle: customer.handle,
      displayName: customer.displayName,
      followerCount: customer.followerCount,
      refId: customer.refId,
    }, { at: c.lastMessageAt }),
    /*
     * NOT QUOTED. Everywhere else on these cards the quoted line is what the
     * customer actually typed; a conversation's subject is OUR one-line
     * summary of several messages, and dressing it in quotation marks would
     * attribute our sentence to them.
     */
    el('p.gtile-cap.gsubject', c.topic?.subject || c.subject || '—'),
    el('div.gtile-state', [
      /* Plain. A card already spends its accent on what is happening
       * here; "verified" is true of this person on every card they appear
       * on. See the note in inbox.js's conversation header. */
      customer.isVerified ? badge('verified', null) : null,
      customer.standing === 'champion' ? badge('champion', 'good') : null,
      customer.standing === 'critic' ? badge('critic', 'warn') : null,
      moodChip(c.reading?.mood),
      c.reading?.trajectory === 'escalating' ? badge('escalating', 'bad') : null,
      /*
       * THE WINDOW KEEPS RUNNING WHILE IT SITS HERE. It is the one fact on
       * this card that decides whether the thing can still be answered from
       * this product at all, so it travels with the card wherever the card
       * goes.
       */
      windowChip(c.window),
      /*
       * BEFORE THE OWNER, NOT AFTER. The two are one thought and they are
       * read in this order — how urgent, then whose — because somebody
       * scanning a lane is deciding what to open, and the name only matters
       * once they have decided it is worth opening.
       *
       * On an open row only. A closed conversation's band is history, and a
       * red P0 on finished work reads as a fire nobody has put out.
       */
      c.status === 'open' ? priorityChip(c.priority) : null,
      c.assignedTo
        ? (mine ? badge('yours', 'info') : el('span.hint', `→ ${c.assignedTo.name}`))
        : el('span.hint.unassigned', 'nobody has it'),
    ].filter(Boolean)),
    cardFoot([
      el('span.hint', `${count(c.messageCount || 0)} ${c.messageCount === 1 ? 'message' : 'messages'}`),
      c.waitingSince ? el('span.hint', waited(c.waitingSince)) : null,
    ].filter(Boolean)),
    /* The same clock the inbox row draws, because this is the same
       conversation and the Starred screen is where somebody parks the ones
       they mean to come back to — which is exactly where a wait goes
       unnoticed. See `waitClock` for whose clock it is. */
    c.waitingSince ? el('div.tilewait', waitClock(c.waitingSince)) : null,
    cardActions([
      pick,
      openControl({ onOpen, openHref, label: c.canReply ? 'Open and reply' : 'Open' }),
      ...acts,
    ]),
  ].filter(Boolean));
}

/*
 * THE MOOD, AS A DOT AND A WORD.
 *
 * `MOOD_TONE` above maps neutral and unclear to null, which is right for a
 * badge — there is no colour for "fine" and none for "we could not tell".
 * A dot is not a badge: it has to be SOMETHING, and falling through to the
 * 'unknown' hatch would draw "we could not read this" on a conversation we
 * read perfectly well and found unremarkable. Hence the second, four-way
 * map, which is the one the inbox has always kept.
 */
const MOOD_DOT = { happy: 'good', unhappy: 'bad', neutral: 'flat', unclear: 'unknown' };

export function moodChip(mood) {
  if (!mood) return null;
  return el('span.moodchip', [
    el(`span.meter-dot.${MOOD_DOT[mood] || 'unknown'}`),
    mood === 'unclear' ? 'Could not tell' : label(mood),
  ]);
}

/**
 * How long somebody has been waiting, in the inbox's words.
 *
 * Here rather than in inbox.js because the conversation card says it too,
 * and two copies of this is how one screen rounds to hours and the other to
 * days for the same conversation.
 */
export function waited(from) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(from)) / 60000));
  if (minutes < 60) return `${minutes}m waiting`;
  const hrs = Math.round(minutes / 60);
  if (hrs < 48) return `${hrs}h waiting`;
  return `${Math.round(hrs / 24)}d waiting`;
}

/**
 * THE WAIT, DRAWN.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHOSE CLOCK THIS IS, BECAUSE THE PRODUCT HAS TWO AND ONLY ONE OF THEM
 * BELONGS ON A CUSTOMER'S ROW.
 *
 * Meta's 24-hour window is a limit on what WE may send through the API. It
 * is ours, it is plumbing, and `windowChip` is where it lives — a note about
 * where a reply can be sent from. Putting it on the row as a countdown would
 * be dressing our own constraint as somebody else's emergency, which this
 * product has already caught itself doing once.
 *
 * THIS is the other clock: how long a person has actually been waiting. It
 * owes nothing to an API — somebody who messaged two days ago has been
 * waiting two days whatever any platform permits — and it is the clock the
 * whole product is an argument about. A third of people expect an answer
 * inside the hour; a day of silence is where most of the rest give up.
 *
 * SO THE DAY IS THE TRACK. Full means they have stopped expecting anything.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHY DRAW IT AT ALL, WHEN THE ROW ALREADY SAYS "2h waiting".
 *
 * Because twenty rows of time strings have to be read one at a time, and a
 * queue is scanned, not read. The bar answers "which of these is nearly
 * gone" in one look. The words stay exactly where they were: the colour is
 * the second, redundant signal and never the only one.
 */
export function waitClock(from, { giveUpHours = 24 } = {}) {
  if (!from) return null;
  const hrs = Math.max(0, (Date.now() - new Date(from)) / 3600000);
  const share = Math.min(hrs / giveUpHours, 1);
  /* Past the day, past the point of expecting anything. Half a day is the
     warning, because it is the last moment a reply still looks prompt. */
  const tone = hrs >= giveUpHours ? '.bad' : hrs >= giveUpHours / 2 ? '.warn' : '';
  return el(`span.waitclock${tone}`, { 'aria-hidden': 'true' }, [
    /* A sliver at zero rather than nothing: an empty track and a missing
       track look identical, and one of them means "just arrived". */
    el('i', { style: `width:${Math.max(share * 100, 2)}%` }),
  ]);
}

/** How long a story has left, in the words the grid uses. */
export function storyLeft(at) {
  const minutes = (new Date(at).getTime() - Date.now()) / 60000;
  if (minutes <= 0) return 'expiring';
  return `${hours(minutes / 60)} left`;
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
export function openDetail({
  load, render, bar = null, label = 'Details',
  /*
   * A DRAWER IS THIS PANEL AGAINST AN EDGE, NOT A SECOND COMPONENT.
   *
   * Everything a layer owes the person using it is already solved here and
   * was solved the expensive way: Escape deferring to whatever opened on
   * top, focus going in on open and back to the opener on close, the page
   * behind held still, reload-in-place so a change inside does not blink
   * the layer shut, and a retry that does not strand somebody by reloading
   * the page under them. A right-hand drawer that reimplemented those
   * would get three of them right.
   *
   * So `side` moves the box to the edge and drops the second column. It
   * changes where the panel is, and nothing about what it does.
   */
  side = false,
  /* Run when the panel goes away, however it went: the close button, the
   * backdrop, or Escape. The grids use it to take the open card back out of
   * the URL — three closes, one of which forgets, is how a reload reopens
   * something somebody had already shut. */
  onClose = null,
}) {
  /*
   * WHERE THE KEYBOARD CAME FROM, so it can be put back. Closing a panel
   * used to drop focus onto `<body>`: the next Tab started at the top of
   * the document, so somebody who opened the ninth card with the keyboard
   * and shut it again was returned to the skip link.
   */
  const opener = document.activeElement;
  /*
   * ANNOUNCED AS WHAT IT IS. This is a positioned div, not a `<dialog>`,
   * so nothing about it says "modal" unless it says so — and the label is
   * the only thing a screen reader has to tell one of these panels from
   * another.
   */
  const backdrop = el(`div.postback${side ? '.sideback' : ''}`, {
    role: 'dialog', 'aria-modal': 'true', 'aria-label': label, tabindex: '-1',
  });
  const release = holdBehind(backdrop);
  const close = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onKey);
    release();
    if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus();
    onClose?.();
  };
  const onKey = (event) => {
    if (event.key !== 'Escape') return;
    /*
     * WHATEVER IS OPEN ON TOP OF THIS PANEL OWNS THE ESCAPE.
     *
     * Both things that open over it put their listener on the same
     * document this one is on, and neither stops the event: a
     * `confirmDialog` is a real `<dialog>`, and a `menuButton` is a div
     * that closes itself on Escape. So one press cancelled "Close this
     * mention?" and shut the mention it was about; one press closed the
     * menu and the panel the menu was on. Escape means "undo the last
     * thing that opened", and the last thing is never this.
     */
    if (document.querySelector('dialog[open], .menu.open')) return;
    close();
  };
  document.addEventListener('keydown', onKey);
  backdrop.onclick = (event) => { if (event.target === backdrop) close(); };

  const shell = el(`div.postwrap${side ? '.sidewrap' : ''}`,
    el('div', { style: 'padding:24px' }, 'Opening…'));
  backdrop.append(shell);
  document.body.append(backdrop);
  /*
   * THE KEYBOARD GOES IN AT ONCE, on the panel itself rather than on
   * whatever control happens to be first. Waiting for the content would
   * leave the first keystrokes going somewhere else, and focusing a control
   * makes a screen reader read that control instead of what just opened.
   */
  backdrop.focus({ preventScroll: true });

  /*
   * RELOADS IN PLACE, and never by tearing the modal down and opening a new
   * one. Filtering or closing a comment inside here has to leave the person
   * where they were — a modal that blinks shut and reopens loses the scroll
   * position, the focus, and any sense that the thing they pressed did what
   * it said.
   */
  /*
   * THE BAR SPANS THE PANEL, AND THE WAY UP LIVES IN IT.
   *
   * It was inside the left column, which is where it kept being wrong.
   * Going up a level is navigation for the WHOLE panel — it does not
   * belong to the column holding the picture any more than the close does
   * — and nesting it there meant its bar stopped at the column divider,
   * so the one control that says where you are was fenced inside one half
   * of where you are.
   *
   * THE CLOSE COMES WITH IT. It used to sit at the top right of the
   * right-hand column, which only looked like the top right of the modal
   * because that column happens to reach the edge. Now there is one bar
   * across the top with the way back on the left and the way out on the
   * right, which is the shape of every panel anybody has used.
   */
  const draw = () => Promise.resolve()
    .then(load)
    .then((result) => mount(shell, [
      el('div.postbar', [
        bar ? bar(result, close, draw) : null,
        el('button.x', { type: 'button', text: '\u2715', 'aria-label': 'Close', onclick: close }),
      ].filter(Boolean)),
      /* One column against an edge, two columns in the middle of the
         screen. `.postcols` is a two-track grid and putting one child in
         it would stretch that child across half the panel. */
      el(side ? 'div.postone' : 'div.postcols', render(result, close, draw)),
    ]))
    .catch((error) => {
      /* Same dead end as every other screen had, in the one place where
       * reloading the page is NOT a way out: it would shut the panel and
       * put somebody back on a grid, which is not what they asked for. The
       * panel asks again, in place, and stays open while it does. */
      const failure = note('bad', error?.message || 'That could not be opened.');
      failure.classList.add('failed');
      failure.setAttribute('role', 'alert');
      mount(shell, el('div.retry', { style: 'padding:24px' }, [
        failure,
        el('div.row', [
          button('Try again', () => void draw(), 'quiet.sm'),
          button('Close', close, 'ghost.sm'),
        ]),
      ]));
      console.error(error);
    });

  void draw();

  return close;
}



/**
 * THE WAY UP, from one tag to the post every tag on it shares.
 *
 * DIRECTLY UNDER THE PICTURE, which is the third place this has lived and
 * the first one that is about the thing it points at. It was a pill in the
 * content stack (too quiet, and 214px of dead air inside it), then an
 * inline control in the panel's top bar (level with the close, where it
 * read as a title and the eye went straight past it). The complaint both
 * times was the same: hard to pick out, and not obviously pressable.
 *
 * So it sits where you look next after the picture, it takes the full width
 * of the column, and it is drawn as a list row that leads somewhere — tile,
 * two lines of text, chevron. The counts are still the label, because a
 * button reading "See the post" says nothing about whether pressing it is
 * worth it, and "1 of them still open" does.
 *
 * "THIS POST", not the handle. The bar across the top already says whose
 * post you are in; repeating `@benj_makes` 200px lower spends the row's
 * width on a word the reader has just read.
 */
export function wayUp(onPost, onclick) {
  /*
   * AT ONE TAG THE WHOLE SENTENCE COLLAPSES, not just the noun.
   *
   * "All 1 tags on this post — 1 of them still open" was wrong three
   * separate ways in eleven words, and swapping `tags` for `tag` fixes the
   * least of them. `All` and `of them` both presuppose several; at a count
   * of one they are about a set whose only member you are already reading.
   *
   * And one is not a rare case here. This row is the way up from a tag to
   * the post it is on, so the post always carries at least the tag you came
   * in through — a post tagged once is the ordinary post, not the edge.
   */
  const alone = onPost.tags === 1;
  const what = alone ? 'The only tag on this post' : `All ${onPost.tags} tags on this post`;
  const state = onPost.open
    ? (alone ? 'still open' : `${onPost.open} of them still open`)
    : (alone ? 'handled' : 'all of them handled');
  const node = el('button.wayup', {
    type: 'button',
    'aria-label': `Go up to the post: ${what}, ${state}`,
  }, [
    el('span.wayup-icon', '\u2191'),
    el('span.wayup-text', [
      el('span.wayup-what', what),
      el(`span.wayup-why${onPost.open ? '.warn' : ''}`, state),
    ]),
    /* The chevron is doing a job the arrow cannot. The arrow says WHICH
     * DIRECTION (up a level); a chevron at the far end is the shape every
     * list row that leads somewhere has, and it is what makes a row of text
     * read as a row you can press rather than as a caption. */
    el('span.wayup-go', '\u203a'),
  ]);
  node.onclick = onclick;
  return node;
}

/**
 * The top bar's own content: where you are, said plainly.
 *
 * EVERY PANEL HAS ONE, including the ones with no level above. A bar that
 * appeared for some mentions and not others would move the close button up
 * and down the panel depending on how many other people happened to tag us,
 * which is not a fact the chrome should be reporting.
 */
export function placeHere(text, hint = null) {
  return el('span.upgo-static', [
    el('strong', text),
    hint ? el('span.hint', hint) : null,
  ].filter(Boolean));
}

/**
 * The right-hand column's own header. NOT the panel's.
 *
 * It carried the close, because for as long as the right column was the
 * only thing reaching the panel's top edge, its top right and the panel's
 * top right were the same pixels. They were never the same PLACE, and the
 * moment a bar ran across both columns the difference showed. The close is
 * in that bar now; what stays here is what this column is — "Your reply",
 * "7 comments since you connected" — which is a label on half the panel
 * and belongs on that half.
 *
 * `extra` IS THE SAME OVERFLOW MENU THE CARD CARRIES, passed in rather than
 * built here because the actions belong to the screen's own vocabulary: a
 * story mention can be sent to the inbox, a tag in a post cannot.
 */
export function detailHead(text, extra = null) {
  return el('div.postright-head', [text, extra].filter(Boolean));
}



/* ══════════════════════════════════════════════════════════════════════════
   THE DM THREAD — drawn the way every messaging app draws one.
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * A DM thread as a chat screen, because that is what it is.
 *
 * WHY IT LOOKS LIKE INSTAGRAM. The same argument as the comment section, and
 * it applies harder here: a direct message thread is the single most
 * universally known interface in the product. Everybody who will ever open
 * this screen has read thousands of them. Every departure from that shape —
 * a stacked list of grey boxes each captioned with the sender's name and a
 * timestamp — is a thing to learn in exchange for nothing, and worse, it
 * breaks the one reading that comes for free: WHO SAID WHICH. In a chat you
 * know by the side it is on, before you read a word. The old pane put both
 * sides on the left with a name above each, so you had to read the name.
 *
 * WHAT THE SHAPE CARRIES, each copied because it does a job:
 *
 *   SIDES. Theirs left, ours right. The only thing that has to be instant.
 *
 *   GROUPS. Consecutive messages from one side are one block with one
 *   timestamp under it, square-cornered where they meet. Four bubbles each
 *   with its own name and time is four interruptions for one turn.
 *
 *   DAYS. A centred separator where the date changes. "Two days ago" is the
 *   most important fact in an unanswered thread and a row of relative
 *   timestamps hides it.
 *
 *   THE AVATAR, once per inbound group, as the app does.
 *
 * WHAT IS OURS AND STAYS: delivery status on our own messages, withheld
 * bodies behind the consent click, and the story card — Instagram shows a
 * story mention inside the DM as a thumbnail, so the person reconciling this
 * screen against their phone is looking for exactly that.
 */
/**
 * Scrolls a thread pane to its newest message once it is on the page.
 *
 * A chat that opens at the top is a chat you have to scroll before you can
 * read the thing you are replying to. The node is not in the document when
 * it is built, so the scroll waits one frame — by then it has been mounted
 * and laid out and `scrollHeight` is a real number.
 */
export function atBottom(node) {
  /*
   * A FRAME, AND A LIMIT WORTH KNOWING ABOUT.
   *
   * The node is not in the document when it is built, so the scroll waits
   * one frame — by then it has been mounted and laid out.
   *
   * WHAT THIS HAS NEVER BEEN TESTED AGAINST: the longest thread in the
   * fixtures is THREE messages, and the tallest pane it makes overflows its
   * port by 3px. So every pane this has ever opened was already showing its
   * newest message, and nothing here has had a real scroll to perform.
   * `tools/open.probe.html` measures it and says "too short to tell" rather
   * than passing quietly, because a green check on a pane that cannot
   * scroll is not evidence this works.
   *
   * A rewrite onto a ResizeObserver was tried here and taken out again: it
   * could not be shown to fix anything, for the same reason — there was
   * nothing to fix that this fixture can express. Whoever adds a long
   * thread should re-run that probe FIRST, before trusting this line.
   */
  requestAnimationFrame(() => { node.scrollTop = node.scrollHeight; });
  return node;
}

export function chatThread(messages, { who = null, storyFor = null, onWithheld = null } = {}) {
  const rows = [];
  let lastDay = null;
  let lastSide = null;

  (messages || []).forEach((m, i) => {
    const outbound = m.direction === 'outbound';
    const day = new Date(m.sentAt).toDateString();
    if (day !== lastDay) {
      rows.push(el('div.chat-day', el('span', dayWord(m.sentAt))));
      lastDay = day;
      lastSide = null;
    }
    /* A group ends when the side changes, and that is all — a gap in time
     * inside one person's turn is still one turn. */
    const starts = lastSide !== (outbound ? 'out' : 'in');
    const next = (messages || [])[i + 1];
    const ends = !next
      || (next.direction === 'outbound') !== outbound
      || new Date(next.sentAt).toDateString() !== day;
    lastSide = outbound ? 'out' : 'in';

    const story = storyFor ? storyFor(m) : null;
    const body = m.withheld
      ? withheldBubble(m, onWithheld)
      : (m.body ? el('p.chat-text', m.body) : null);

    rows.push(el(`div.chat-line${outbound ? '.out' : '.in'}${starts ? '.starts' : ''}${ends ? '.ends' : ''}`, [
      /*
       * THE AVATAR IS BOTTOM-ALIGNED WITH THE BUBBLE, not with the group.
       * It lives in a row holding only the face and the bubbles, so the
       * timestamp underneath cannot push it down — which it did, leaving the
       * picture floating beside "55m ago" instead of beside the message.
       * It sits in the gutter on every inbound line so the bubbles keep one
       * left edge, and is drawn only on the first of a group, as the app does.
       */
      el('div.chat-row', [
        outbound ? null : el('span.chat-face', starts && who
          ? avatar(who.handle, who.displayName) : null),
        /* Ours sit on the right, so the mark goes in the gutter to the LEFT
         * of the bubble, and on the far side of theirs. Outside the bubble
         * either way, and never between the words that were published. */
        outbound && m.note ? chatNote(m.note) : null,
        el('div.chat-stack', [
          story
            ? el('div.chat-story', [
                el('span.chat-story-label', 'mentioned you in a story'),
                mediaTile(story, { label: story.expired ? 'gone from Instagram' : null }),
              ])
            : null,
          body ? el('div.chat-bubble', body) : null,
          ...(m.attachments || []).map((a) => el('div.chat-bubble.chat-attach',
            a.describedAs?.summary ? `[${a.kind}] ${a.describedAs.summary}` : `[${a.kind}]`)),
        ].filter(Boolean)),
        !outbound && m.note ? chatNote(m.note) : null,
      ].filter(Boolean)),
      /* ONE TIMESTAMP PER GROUP, under it, quiet — the app's own habit and
       * the reason a long thread reads as a conversation rather than a log. */
      ends
        ? el('div.chat-meta', [
            time(m.sentAt),
            outbound && m.deliveryStatus ? el('span', `\u00b7 ${m.deliveryStatus}`) : null,
            outbound && m.authorName ? el('span', `\u00b7 ${m.authorName}`) : null,
          ].filter(Boolean))
        : null,
    ].filter(Boolean)));
  });

  if (!rows.length) {
    return el('div.chat', el('p.chat-none', 'Nothing has been said in this conversation yet.'));
  }
  return el('div.chat', rows);
}

/*
 * THE NOTE THAT WAS KEPT WITH A REPLY, SHOWN ON THE REPLY.
 *
 * The note already had two homes and neither of them is where the question
 * gets asked. It is on the history trail, which is a dialog somebody has to
 * know to open, and in the account's Activity log, which is read by an owner
 * and by nobody else. The person who actually needs it is the one scrolling
 * this thread tomorrow, looking at a reply a colleague sent and wondering
 * what they knew when they sent it.
 *
 * IT IS MARKED ON THE BUBBLE AND NOT PRINTED IN IT. Printing it inline would
 * drop a sentence we wrote for ourselves into the run of what was actually
 * published to the customer — in the one screen in this product where the
 * difference between those two has to be readable at a glance and without
 * thinking. So the mark sits OUTSIDE the bubble, in the gutter, wearing the
 * same colour every internal note in this product already wears.
 *
 * AND IT CARRIES THE WORD, not a glyph on its own. An unexplained icon on a
 * chat line is a thing to learn, and the one thing it must not be mistaken
 * for is a delivery state.
 *
 * ON HOVER, ON FOCUS AND ON TAP. A tooltip that answers only to a mouse is
 * unreachable for everybody on a phone and everybody on a keyboard. The text
 * is also the button's accessible name, so a screen reader reads it without
 * opening anything at all.
 *
 * IT IS A POPOVER IN THE TOP LAYER, which is not a flourish: the thread
 * scrolls inside `.chatbody` and the whole detail sits inside `.postwrap`,
 * and both of those clip their children. An absolutely positioned panel
 * would have been cut in half on the first bubble on screen.
 */
let openChatNote = null;

function chatNote(text) {
  const pop = el('div.chatnote-pop', { popover: 'manual' }, [
    el('span.chatnote-cap', 'Internal note'),
    el('p.chatnote-said', text),
    el('span.chatnote-foot', 'Kept with this reply, for the account. It was never sent.'),
  ]);
  const mark = el('button.chatnote-mark', {
    type: 'button',
    'aria-expanded': 'false',
    'aria-label': `Internal note on this message: ${text}`,
  }, [el('span.chatnote-glyph', '\u270e'), el('span', 'Note')]);

  /* Where the browser has no top layer the note still has to be readable,
   * and the native tooltip is the one fallback that costs nothing. It is set
   * ONLY there, because showing both at once is two tooltips on one word. */
  const supported = typeof pop.showPopover === 'function';
  if (!supported) mark.setAttribute('title', text);
  const isOpen = () => supported && pop.isConnected && pop.matches(':popover-open');

  /* Measured after it is shown, because a closed popover has no size. Flips
   * under the mark when there is no room above — the first message in a
   * thread sits at the top of the pane. */
  const place = () => {
    const at = mark.getBoundingClientRect();
    const wide = pop.offsetWidth;
    const tall = pop.offsetHeight;
    const left = Math.min(Math.max(8, at.left + at.width / 2 - wide / 2), window.innerWidth - wide - 8);
    const above = at.top - tall - 8;
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(above < 8 ? at.bottom + 8 : above)}px`;
  };

  /*
   * SCROLLING CLOSES IT. The top layer does not scroll with the thread, so a
   * panel left open would float over a message it no longer belongs to —
   * which is worse than no panel, because it would be read as that message's
   * note.
   */
  const hide = () => {
    window.removeEventListener('scroll', hide, true);
    window.removeEventListener('resize', hide);
    if (openChatNote === hide) openChatNote = null;
    mark.setAttribute('aria-expanded', 'false');
    if (isOpen()) pop.hidePopover();
  };

  const show = () => {
    if (!supported || !pop.isConnected) return;
    if (isOpen()) return place();
    if (openChatNote && openChatNote !== hide) openChatNote();
    openChatNote = hide;
    pop.showPopover();
    place();
    mark.setAttribute('aria-expanded', 'true');
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
  };

  /* Either opens it; it closes only once BOTH have let go, so clicking the
   * mark and then moving the mouse off does not shut what the click opened,
   * and hovering a mark that already has focus does not fight with it. */
  const settle = () => {
    if (mark.matches(':hover') || document.activeElement === mark) return;
    hide();
  };
  mark.addEventListener('mouseenter', show);
  mark.addEventListener('mouseleave', settle);
  mark.addEventListener('focus', show);
  mark.addEventListener('blur', settle);
  /*
   * ESCAPE CLOSES THE INNERMOST THING, and the stop is load-bearing.
   *
   * The detail panel listens for Escape on the document in order to shut
   * itself. Without this the key went straight on past the note and up to
   * it, so dismissing a tooltip threw away the whole screen behind it —
   * found by the probe, which pressed Escape and then could not find the
   * panel it had been reading a moment earlier.
   */
  mark.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (isOpen()) event.stopPropagation();
    mark.blur();
    hide();
  });

  return el('span.chatnote', [mark, pop]);
}

/*
 * HELD BACK UNTIL ASKED FOR, inside the bubble rather than in place of it.
 *
 * Somebody opened the abuse lane, which is consent to deal with it — not
 * consent to read it on the way past. The click is the consent and the
 * moderator keeps the decision, in either direction.
 */
function withheldBubble(m, onWithheld) {
  const slot = el('div.chat-withheld');
  const reveal = el('button.chat-reveal', { type: 'button' }, `Show it (${m.withheld})`);
  reveal.onclick = () => {
    mount(slot, el('p.chat-text', m.body ?? 'The platform no longer returns the text of this message.'));
    if (onWithheld) onWithheld(m);
  };
  mount(slot, [el('span.hint', 'Held back until you ask for it.'), reveal]);
  return slot;
}

/** "Today" / "Yesterday" / a date — the separator every chat screen has. */
function dayWord(at) {
  const then = new Date(at);
  const today = new Date();
  const days = Math.round((new Date(today.toDateString()) - new Date(then.toDateString())) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return then.toLocaleDateString(undefined, { weekday: 'long' });
  return then.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
}

/* ══════════════════════════════════════════════════════════════════════════
   THE COMMENT SECTION — the post's own, drawn the way the app draws it.
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * THE COMMENT SECTION — one shape, every post, whoever owns it.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHY IT LOOKS LIKE INSTAGRAM. Deliberately, closely: round avatar, bold
 * handle with the text RUNNING ON from it in the same paragraph, one small
 * grey line underneath carrying the time, the likes and the acts. This is
 * the one surface in the product that is a copy of something the customer
 * already knows by heart, and every departure from that shape is a thing to
 * learn for no gain.
 *
 * The name never sits on its own line above its own sentence. That is the
 * shape of a chat message and this is not one — a comment section is scanned
 * down its left edge, and the handle sitting inline is what makes that work.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THERE USED TO BE TWO OF THESE AND THEY LOOKED NOTHING ALIKE.
 *
 * Somebody else's post got this shape. Our own post got the product's
 * work-item row instead — avatar, handle, time and likes on a head row, the
 * words on a line of their own below it, and a grey READ AS card inside
 * every comment. Same data, same job, two designs, and the one on OUR posts
 * was the one that did not look like a comment section. It read as a ticket
 * queue, which is what it was built out of.
 *
 * One row function now, one section function, and what differs between the
 * two contexts is only what you can DO:
 *
 *   on our own post      the ⋯ menu and Reply, because we hold the comment
 *   on somebody else's   Open, and only on the rows that tagged us, because
 *                        only those are ours to act on
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHAT INSTAGRAM WILL NOT GIVE US on somebody else's post, and how that is
 * handled rather than apologised for (platform-limitations §1.4):
 *
 *   - AUTHORSHIP, for every comment except the ones that tagged us. The
 *     username field comes back absent, not empty. So anonymous rows get a
 *     neutral avatar and are plainly unattributed, said ONCE at the top of
 *     the list instead of on every row.
 *
 *   - A REPLY, to anything that did not tag us. Only the tagged ones get the
 *     action, because only they can have one.
 *
 * OUR LAYER HANGS BELOW THEIR WORDS, never above and never between: the
 * reading on one line, then anything a colleague wrote, then what we said
 * back. Above the meta line is theirs; below it is ours.
 */

/**
 * WHAT TO CALL A CONVERSATION IN THE INBOX.
 *
 * `conversationKind` records how the unit of WORK was opened, not how the
 * thing arrived, and the inbox was printing it raw — so a story tag, which
 * reaches us as a message in a DM thread and exists nowhere else, was
 * labelled "Mention" in the list and "Mention on Instagram" over the chat.
 * The inbox holds direct messages and nothing else by construction: post
 * mentions are read under the post and comment threads under the comment.
 * So every row in it is a direct message and that is what it says.
 *
 * WHICH STORY IT STARTED FROM IS NOT LOST — it is in the thread, as the
 * story, where Instagram puts it, and on the Story mentions screen, which is
 * a second view of the same conversation rather than a different place.
 */
export function conversationWord(conversation) {
  return conversation?.conversationKind === 'comment_thread'
    ? 'Comments'
    : 'Direct message';
}

/**
 * THE STATE OF A COMMENT, AS ONE THING YOU CAN FIND.
 *
 * Moving the chips into the meta line was right — a comment section does not
 * wear a row of pills — but the first version set the state in the same 11px
 * grey as the time and the likes and strung all five through the same
 * middots. Everything was there and nothing was findable: scanning a column
 * of forty for the ones still needing a reply meant READING forty lines.
 *
 * So the state leads the line and is the only coloured thing in it. The word
 * settles it, the position makes it scannable, and the colour is the third,
 * redundant signal. The app's own facts — time, likes — follow in grey
 * where they always were.
 */
function commentStatus(comment) {
  /* Only where there IS a state. An anonymous comment has no owner and no
   * ending, and drawing an empty state against it would imply there is work
   * there that nobody has picked up. */
  if (comment.anonymous) return null;
  /* NOR ON OURS. A comment we published is not work waiting on anybody, and
   * "Needs a reply" against our own words is the product reading its own
   * output back as somebody else's problem. */
  if (comment.us) return null;

  /*
   * GONE, AND THAT OUTRANKS EVERYTHING ELSE ON THE ROW. "Needs a reply" on a
   * comment nobody can read any more is work nobody can do.
   */
  if (comment.deleted) {
    return { tone: 'gone', word: 'Deleted', after: [] };
  }

  const closed = CLOSED.includes(comment.handled);
  const answered = comment.replied ?? comment.answered;
  const after = [];
  if (comment.hidden) after.push(comment.hiddenBy ? `hidden by ${comment.hiddenBy}` : 'hidden');
  if (closed) {
    const how = { done: 'dealt with', no_action: 'nothing needed', not_valid: 'not valid' }[comment.handled];
    after.push(comment.handledBy ? `${how} \u00b7 ${comment.handledBy}` : how);
  }
  /*
   * THE OWNER IS NOT REPEATED WHEN THEY ARE ALSO THE CLOSER. "Dealt with \u00b7
   * Jo Mara \u00b7 Jo Mara has it" is the same fact twice, and the second copy
   * makes it look as though something is still on her.
   */
  if (!(closed && comment.assignedTo?.name === comment.handledBy)) {
    if (comment.assignedTo) after.push(`${comment.assignedTo.name} has it`);
    else if (!closed) after.push('nobody has it');
  }

  /* The leading word is the one decision this row still needs from a person:
   * has it been answered, and is it still open. */
  if (comment.hidden && !answered) return { tone: 'warn', word: 'Hidden', after };
  if (answered) {
    return {
      tone: 'good',
      word: comment.answeredBy ? `Replied by ${comment.answeredBy}` : 'Replied',
      after,
    };
  }
  if (comment.handled === 'reopened') return { tone: 'warn', word: 'Reopened', after };
  if (closed) return { tone: 'done', word: 'Closed', after };
  return { tone: 'todo', word: 'Needs a reply', after };
}

/** One line for what we made of it: the category, then the sentence. */
function readingLine(comment) {
  if (comment.anonymous) return null;
  if (!comment.category && !comment.reading) return null;
  const fixed = comment.correction || null;
  return el('p.igc-read', [
    comment.category
      ? el(`span.igc-cat${comment.reading ? '.leads' : ''}`
          + `${CATEGORY_TONE[comment.category] ? `.is-${CATEGORY_TONE[comment.category]}` : ''}`,
          CATEGORY_LABEL[comment.category] || comment.category)
      : null,
    comment.reading ? el('span', comment.reading) : null,
    /* A reading somebody overruled says so here rather than in a second
     * block. The claim is small and the correction is smaller. */
    fixed ? el('span.hint', ` \u2014 changed by ${fixed.by}`) : null,
  ].filter(Boolean));
}

/**
 * WHAT WE SAID BACK, DRAWN AS WHAT IT IS: another comment, indented under
 * the one it answers, published by the business account.
 *
 * It used to be a labelled box reading "Replied · Jo Mara · 44m ago" above
 * the words in quotation marks — a receipt for an action rather than the
 * thing that is sitting under that comment in public right now. Instagram
 * indents a reply under its parent and nothing about ours is different, so
 * it is drawn the same way, with the account's own handle on it.
 *
 * THE EMPLOYEE'S NAME STAYS, in the grey line where the time is. The account
 * published it; a person wrote it; attribution is the product, and dropping
 * the name to look more like the app would throw away the half the app
 * cannot do.
 */
function replyRow(reply) {
  const who = reply.as || 'Us';
  return el('div.igc-reply', [
    el('span.igc-ava.sm', { style: `background:${wash(who)}` },
      who.replace('@', '').slice(0, 2).toUpperCase()),
    el('div.igc-main', [
      el('p.igc-text', [
        el('span.igc-who', who),
        ' ',
        reply.body || '',
      ]),
      el('div.igc-meta', [
        time(reply.at),
        reply.by ? el('span', reply.by) : null,
      ].filter(Boolean).flatMap((part, i) => (i ? [' \u00b7 ', part] : [part]))),
      /* NEVER PUBLISHED, and it has to look it. Same mark as everywhere else
       * a colleague-only line sits beside something that went out. */
      reply.note ? el('p.trail-note', [el('span.trail-only', 'Internal'), reply.note]) : null,
    ].filter(Boolean)),
  ]);
}

/**
 * ONE COMMENT, in the shape the app draws it.
 *
 * `menu`, `onReply` and `onOpen` are what the surrounding screen is willing
 * to let somebody do with this row. None of them changes how it looks.
 */
export function commentRow(comment, {
  meRefId = null,
  menu = null,
  onReply = null,
  onOpen = null,
  /* Beside Reply and Open rather than inside the menu: it is a one-press
     act somebody does while reading, not a decision behind a disclosure. */
  star = null,
  /* The handshake, on the same terms. A comment under our own post asking
     about wholesale is the commonest way an offer arrives on this account,
     and it is a row in a list — so the row has to be able to take it. */
  partner = null,
} = {}) {
  const named = !comment.anonymous;
  const mine = Boolean(meRefId) && comment.assignedTo?.refId === meRefId;
  /*
   * THE ONE YOU OPENED, MARKED IN PLACE rather than lifted out of the list.
   * Where it sits in the order is half of what the section is showing — a
   * complaint with three more underneath it is a different thing from the
   * same complaint with three apologies above it.
   *
   * It takes a bar as well as a tint, because the tint alone is also what a
   * comment assigned to whoever is reading wears, and on the first post this
   * was tried the two sat directly above each other.
   */
  const here = Boolean(comment.here);
  const initials = named ? (comment.handle || '?').replace('@', '').slice(0, 2).toUpperCase() : '';

  const status = commentStatus(comment);
  const meta = [
    when(comment.at),
    /* THE PERSON BEHIND THE ACCOUNT. The business published it; a colleague
     * composed it, and that second half is what Instagram does not keep and
     * what anybody reading this back in three months will want. */
    comment.us && comment.by ? el('span', comment.by) : null,
    comment.likeCount
      ? el('span', `${compact(comment.likeCount)} ${comment.likeCount === 1 ? 'like' : 'likes'}`)
      : null,
    ...(status?.after || []).map((part) => el('span', part)),
  ].filter(Boolean);

  const acts = [];
  /*
   * NO REPLY BUTTON ON SOMETHING THAT IS GONE. A reply to a deleted comment
   * is published under a parent nobody can see, and offering the button is
   * offering work that cannot land.
   */
  if (onReply && !comment.deleted) {
    const node = el('button.igc-open', { type: 'button' },
      (comment.replied ?? comment.answered) ? 'Reply again' : 'Reply');
    node.onclick = onReply;
    acts.push(node);
  }
  if (onOpen) {
    const node = el('button.igc-open', { type: 'button' }, 'Open');
    node.onclick = onOpen;
    acts.push(node);
  }
  if (star) acts.push(star);
  if (partner) acts.push(partner);

  return el(
    `li.igc-row${named ? '.named' : '.anon'}${mine ? '.mine' : ''}${here ? '.here' : ''}`
      + `${comment.deleted ? '.gone' : ''}${comment.hidden ? '.hushed' : ''}`
      + `${comment.us ? '.us' : ''}`,
    { 'data-comment': comment.refId },
    [
      el(`span.igc-ava${named ? '' : '.anon'}`,
        named ? { style: `background:${wash(comment.handle || comment.refId)}` } : {},
        initials),
      el('div.igc-main', [
        here ? el('span.igc-flag', 'the one you opened') : null,
        /*
         * WHAT HAPPENED TO IT, ABOVE THE WORDS IT HAPPENED TO. A deleted
         * comment is gone from Instagram and kept here — who did it and
         * when is the half the platform does not keep, and the half
         * somebody will want in three months.
         */
        /*
         * AND OURS, SAID IN A WORD. The green bar down the side is the third
         * signal, never the first: somebody who cannot see it still has to
         * be able to tell our own comment from a stranger's in a column of
         * forty, and the handle alone does not do it on an account whose
         * name they joined last week.
         */
        comment.us ? el('span.igc-us', 'you, under their post') : null,
        comment.deleted
          ? el('span.igc-gone', [
              `Deleted from Instagram${comment.deletedBy ? ` by ${comment.deletedBy}` : ''}`,
              comment.deletedAt ? el('span', [' \u00b7 ', time(comment.deletedAt)]) : null,
            ].filter(Boolean))
          : null,
        /*
         * THE TEXT RUNS ON FROM THE NAME, in one paragraph, the way the app
         * sets it.
         */
        el('p.igc-text', [
          /*
           * OUR OWN HANDLE IS NOT A LINK. `person.html` is the history of
           * somebody who has talked TO this business, and pointing our own
           * account at it would promise a page about ourselves that does not
           * and should not exist.
           */
          comment.us
            ? el('span.igc-who', comment.handle)
            : named
              ? el('a.igc-who', { href: `/app/person.html?h=${encodeURIComponent(comment.handle)}` },
                  comment.handle)
              : el('span.igc-anon', 'Instagram hides this name'),
          ' ',
          comment.withheld
            ? el('span.hint', `Held back \u2014 ${comment.withheld}.`)
            : (comment.body || comment.text || ''),
        ]),
        /*
         * THE STATE LEADS THE LINE, and it is the only coloured thing in it.
         * Everything after it is the app's own grey: when, likes, who holds
         * it, and what this screen lets you do.
         */
        el('div.igc-meta', [
          status ? el(`span.igc-state.is-${status.tone}`, status.word) : null,
          /*
           * NO MID\u00b7 AFTER THE STATE. With one, "Deleted \u00b7 2d ago" reads as
           * the time it was deleted, when it is the time the comment was
           * WRITTEN — and on a row deleted an hour after it arrived those
           * are different facts and the wrong one is the alarming one. A gap
           * instead of a dot keeps the chip a chip and leaves the middots
           * joining the facts that actually belong to each other.
           */
          ...[...meta, ...acts].flatMap((part, i) => (i ? [' \u00b7 ', part] : [part])),
        ].filter(Boolean)),
        readingLine(comment),
        noteStrip(comment),
        reopenNote(comment),
        /*
         * AND WHERE WE SAY IT WAS ANSWERED BUT HOLD NOTHING, SAY THAT.
         * Three of the five answered comments in this account were answered
         * in the Instagram app, which is the gap the "comments left
         * unanswered" caveat on Our posts already warns about. Showing
         * "Replied" and then nothing underneath reads as a reply that failed
         * to load.
         */
        /* Never published — the same mark as every other colleague-only
         * line sitting beside something that went out. */
        comment.us && comment.note
          ? el('p.trail-note', [el('span.trail-only', 'Internal'), comment.note])
          : null,
        !comment.replies?.length && (comment.replied ?? comment.answered) && named
          && !comment.us && !comment.repliedAtTopLevel
          ? el('p.creply-none', 'Answered, but not from here \u2014 so we do not hold what was said.')
          : null,
        comment.replies?.length
          ? el('div.igc-replies', comment.replies.map(replyRow))
          : null,
      ].filter(Boolean)),
      /* Where the app puts the heart: top right of the row it acts on, level
         with the handle, which is the one line every comment has. */
      menu ? el('span.igc-menu', menu) : null,
    ].filter(Boolean),
  );
}

/**
 * THE WHOLE SECTION UNDER ONE POST, headed and counted.
 *
 * BOTH NUMBERS, because they are rarely the same and the gap is the caveat.
 * "9 of 18" is honest about a post we have all of; "9 of 221" is the fact
 * somebody needs before reading the mood of a comment section off nine
 * comments. On our own post it is the same caveat in the same words: the
 * account reports 612 and we hold five, because the rest arrived before it
 * was connected.
 *
 * `acts` is asked for each row and returns what that screen will let
 * somebody do with it. Returning nothing is a read-only section, which is
 * what the mention panel wants beside its own composer.
 */
export function commentSection(room, {
  meRefId = null,
  acts = () => ({}),
  postHref = null,
  head = 'Comments',
} = {}) {
  if (!room || !room.comments?.length) return null;
  const anonymous = room.comments.filter((c) => c.anonymous).length;
  const counted = room.total && room.total !== room.shown
    ? `${room.shown} of ${compact(room.total)}`
    : `${room.shown ?? room.comments.length}`;

  return el(`div.igc${room.ours ? '.igc-ours' : ''}`, [
    /* `head: null` where the column already has one. Our posts heads this
       column with the same two numbers and the section's own bar under it
       was the same fact, in a second typeface, twenty pixels down. */
    head ? el('div.igc-head', [
      el('strong', head),
      el('span.hint', counted),
    ]) : null,
    /*
     * SAID ONCE, AT THE TOP. Instagram withholds the author of every comment
     * on somebody else's post except the ones that named us. That is a
     * property of this whole list, so it is a line above the list — not a
     * shrug repeated against each of fifty rows.
     */
    anonymous
      ? el('p.igc-note', room.tagged
          ? `Instagram only tells us who wrote the ${room.tagged === 1 ? 'comment' : 'comments'} that tagged you. The rest of this section is unattributed.`
          : 'Instagram does not tell us who wrote these.')
      : null,
    /*
     * WHY IT IS SHORT. On somebody else's post Instagram hands over the
     * comment that tagged us and, usually, nothing else from under it \u2014 so
     * a two-row section would read as a quiet post, which is a thing we do
     * not know and probably false. Said once, above the rows.
     */
    room.onlyWhatTaggedUs
      ? el('p.igc-note', room.tagged > 1
          ? 'Instagram gives us the comments that tagged you and nothing else from under this post. '
            + 'This is those, and what was said back \u2014 not the whole section.'
          : 'Instagram gives us the comment that tagged you and nothing else from under this post. '
            + 'This is that comment, and what was said back \u2014 not the whole section.')
      : null,
    el('ul.igc-list', room.comments.map((c) => commentRow(c, { meRefId, ...acts(c) }))),
    room.truncated
      ? el('p.igc-note', `Instagram gives us the most recent ${compact(room.kept)}. There are ${compact(room.total)} in total.`)
      : null,
    /*
     * THE WAY TO THE FULL SCREEN, under the section rather than instead of
     * it. Hiding, deleting, assigning a comment that is not this one and
     * filtering four hundred of them are what Our posts is for; reading the
     * room you are replying into is what this is for.
     */
    postHref
      ? el('a.btn-link', { href: postHref }, 'Open the post to moderate or filter \u2192')
      : null,
  ].filter(Boolean));
}

/* ══════════════════════════════════════════════════════════════════════════
   WHAT IS STILL MINE TO DO — the handling layer the grids share.
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * THE FILTER BAR.
 *
 * A grid of ninety cards sorted by time answers one question — what came in —
 * and no version of the question anybody actually has: what is still mine,
 * what has been sitting since this morning, who is complaining. Those are
 * chips, not a search box, because each is a decision somebody makes several
 * times a day and typing it out every time is the tax.
 *
 * WHY IT IS TIERED. The honest version of this bar had twenty chips in six
 * equal facets stacked above a list of nine rows: more controls than content,
 * every facet shouting at the same volume, and the eye getting one long
 * undifferentiated run of pills with no way in. Nothing was wrong with any
 * single chip. The fault was that DECISIONS and DESCRIPTION were drawn
 * identically — who has it and how long it has waited sat at the same weight
 * as which kind of post the tag landed on.
 *
 * So the groups the data layer marks `primary` stay on screen with their
 * counts, and the rest live behind one disclosure that says how many are on.
 * That number is the whole safety of the thing: a filter is never silently
 * applied inside something closed.
 *
 * COUNTS ARE ON THE CHIP, OVER THE WHOLE LIST. A chip reading "Nobody has it
 * · 4" is how somebody decides whether to press it; a chip with no number is
 * a door you have to open to find out whether the room is empty. The counts
 * describe the unfiltered list for exactly that reason — see the data layer.
 *
 * MULTI-SELECT, AND IT SAYS SO. Chips in one facet are OR-ed and chips across
 * facets are AND-ed, which is the right model and is not self-evident from a
 * row of pills, so the bar writes the current selection out in words.
 */
/**
 * THE ORDER A LIST IS READ IN, in one control instead of three.
 *
 * Posts had this and the two tag grids did not, which meant two hundred
 * mentions could only ever be read newest-first — so "what have we not got
 * to yet" lived at the bottom of the list and nobody ever reached it.
 *
 * A <select> rather than a segmented strip: three buttons spent 170px
 * saying what 120px of <select> says, in a head row where every pixel
 * above the first card is paid for by the card. It sits in the filter
 * bar's `extra` slot, on the line with the count, because ordering and
 * narrowing are the same question asked two ways and separating them put
 * one of them where nobody looked.
 *
 * `label` is required and is not decoration: a <select> with no label is
 * announced as its current value and nothing else, so a screen reader
 * hears "Newest first" with no clue that it is a control at all.
 */
export function sortControl(options, value, onChange, { label: described } = {}) {
  const node = select('sort', options.map(({ key, label: text }) => ({ value: key, text })), value);
  node.classList.add('tiny');
  node.setAttribute('aria-label', described);
  node.onchange = () => onChange(node.value);
  return node;
}

export function filterBar(options, groups, active, counts, onChange, {
  only = null, total = null, noun = 'items', open = false, onToggle = null,
  /*
   * `compact` IS FOR A LIST SHORT ENOUGH THAT FILTERING IT IS ABSURD.
   *
   * The comment section under one post is the case: three comments, and the
   * bar above them was a boxed card of eight chips, four of them reading
   * nought, over 380px of apparatus before the first thing anybody came to
   * read. Chips that can only turn three into nought are not controls.
   *
   * So in compact mode the rows start folded and the head row is all there
   * is — one line holding the count, whatever the caller puts beside it,
   * and the way in. Nothing is removed: "More filters" opens every facet,
   * and anything already pressed keeps the rows open, because a filter the
   * reader cannot see is the worst bug this bar could have.
   */
  compact = false,
  /* A slot in the head row, for a control that belongs on the same line but
     is not a filter — the comment sort, for one. */
  extra = null,
  /*
   * SEARCH, BESIDE THE CHIPS AND NOT INSTEAD OF THEM.
   *
   * The note above says the recurring questions are chips because typing
   * them out every day is the tax. That is still true, and it answers a
   * different question from this one. Chips answer "what is still mine";
   * search answers "where is the one from the kettle people". A grid that
   * can only be narrowed by category is a grid you cannot return to a
   * particular row in — and going back to one row somebody half remembers
   * is the second most common thing anybody does with a list.
   *
   * `{ value, placeholder, label, onChange }`. Not submitted, for the same
   * reason the activity log's is not: a box with a button beside it gets
   * pressed once and abandoned, and the useful behaviour is the grid
   * narrowing as somebody types half a handle.
   */
  search = null,
} = {}) {
  const on = new Set(active);
  const shown = options.filter((o) => !o.only || o.only === only);

  const facets = groups
    .map((g) => ({ ...g, items: shown.filter((o) => o.group === g.key) }))
    .filter((g) => g.items.length)
    /*
     * A WHOLE GROUP OF NOUGHTS IS NOT A CONTROL, it is a row of furniture.
     *
     * One dead chip among live ones is information — "no complaints in
     * this" is worth knowing, and it is why a single chip reading nought
     * is disabled rather than hidden. A group where EVERY chip reads
     * nought says nothing the group's own absence would not say, and it
     * costs a label, a row and about 140px. On a finding holding five
     * interactions that was "Waiting: 6h+ 0, 12h+ 0" — two dead chips and
     * a heading to announce that nothing had been waiting.
     *
     * A group with something pressed in it always stays, whatever its
     * counts, or there would be no way back off the filter that emptied it.
     */
    .filter((g) => g.items.some((o) => on.has(o.key)
      || !Number.isFinite(counts?.[o.key])
      || counts[o.key] > 0));

  const primary = facets.filter((f) => f.primary);
  const rest = facets.filter((f) => !f.primary);
  const hiddenOn = rest.reduce((n, f) => n + f.items.filter((o) => on.has(o.key)).length, 0);

  const chip = (option) => {
    const n = counts?.[option.key];
    /*
     * A chip that would show nothing is disabled, not hidden. Hiding makes
     * the row jump about between loads and leaves somebody hunting for a
     * filter that was there a minute ago; leaving it live sends them into
     * an empty list to find out what the chip could have told them. One
     * already pressed stays live, or there is no way back off it.
     */
    const nil = n === 0 && !on.has(option.key);
    /* Tone rides the COUNT and only when there is something to be alarmed
     * about. A chip reading nought is not bad news whatever it is called. */
    const tone = option.tone && n ? `.n-${option.tone}` : '';
    /* `.nil`, never `.empty`: `.empty` is the product's empty-state block
       and the chip inherited its column flex. See the note in styles.css. */
    const node = el(`button.filterchip${on.has(option.key) ? '.on' : ''}${nil ? '.nil' : ''}${option.apart ? '.apart' : ''}`, {
      type: 'button',
      disabled: nil ? 'disabled' : null,
      'aria-pressed': on.has(option.key) ? 'true' : 'false',
    }, [
      el('span', option.label),
      Number.isFinite(n) ? el(`span.filtern${tone}`, String(n)) : null,
    ].filter(Boolean));
    node.onclick = () => {
      if (on.has(option.key)) on.delete(option.key); else on.add(option.key);
      onChange([...on]);
    };
    return node;
  };

  const facetBlock = (facet) => el('div.facet', { role: 'group', 'aria-label': facet.label }, [
    el('span.facet-name', facet.label),
    el('div.facet-chips', facet.items.map(chip)),
  ]);

  /*
   * THE SENTENCE THE CHIPS ADD UP TO, written out.
   *
   * Rather than explain OR-within and AND-across in a help note nobody reads,
   * the bar says what the current selection means in words — "complaints or
   * praise, and nobody has it" — so the behaviour is learned from watching it,
   * once, by anybody who presses a second chip.
   */
  const phrase = () => facets
    .map((f) => f.items.filter((o) => on.has(o.key)).map((o) => o.label.toLowerCase()))
    .filter((names) => names.length)
    .map((names) => (names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(', ')} or ${names.slice(-1)}`))
    .join(', and ');

  const clear = el('button.filterclear', { type: 'button', text: 'Clear all' });
  clear.onclick = () => onChange([]);

  const toggle = (rest.length || compact)
    ? el('button.facets-toggle', {
        type: 'button', 'aria-expanded': open ? 'true' : 'false',
      }, [
        el('span', open ? 'Fewer filters' : 'More filters'),
        /* WHAT IS ON INSIDE SOMETHING CLOSED. Without this the drawer is a
         * place a filter can hide, and a list quietly shorter than it should
         * be with no visible cause is the worst bug this bar could have. */
        hiddenOn ? el('span.filtern.n-accent', String(hiddenOn)) : null,
        el('span.facets-caret', open ? '\u2303' : '\u2304'),
      ].filter(Boolean))
    : null;
  if (toggle) toggle.onclick = () => onToggle?.(!open);

  /*
   * ONE HEADER ROW, not three stacked bands. The bar read as a boxed stack —
   * a tinted header, a chip row, and a full-width disclosure strip along the
   * bottom — which is a lot of furniture around nine chips. The disclosure
   * belongs beside the thing it reveals a continuation of, at the right of
   * the row the eye is already on.
   */
  /* Typing survives the redraw — see searchBox in ui.js for why that needs
     saying. */
  const finder = search ? searchBox({
    value: search.value,
    placeholder: search.placeholder || 'Search\u2026',
    label: search.label,
    onChange: search.onChange,
    className: 'facets-search',
  }) : null;

  const head = el('div.facets-head', [
    /* The one number that is not a chip. The page used to carry a second
     * strip of four big numerals above this bar, three of which were these
     * chips again in a different typeface — two surfaces, one derivation,
     * and a guaranteed disagreement the first time one of them was changed. */
    total === null ? null : el('span.facets-total', [
      el('strong', String(total)), ' ', noun,
    ]),
    el('span.facets-fill', [
      on.size ? el('span.facets-says', `Showing ${phrase()}`) : null,
      on.size ? clear : null,
      finder,
      extra,
      toggle,
    ].filter(Boolean)),
  ].filter(Boolean));

  /* Folded only while nothing is pressed and nothing is open: a selection
     the reader cannot see would quietly shorten the list with no cause on
     screen. */
  const folded = compact && !open && !on.size;
  const body = folded ? null : el('div.facets-rows', primary.map(facetBlock));

  const drawer = rest.length
    ? el('div.facets-more', rest.map(facetBlock))
    : null;

  return el(`div.facets${folded ? '.folded' : ''}`, [
    head.childNodes.length ? head : null,
    body,
    open ? drawer : null,
  ].filter(Boolean));
}

/**
 * THE OVERFLOW MENU.
 *
 * The card grew to four buttons in a wrapping row — Open, Assign…, Close,
 * Reopen… — which wrapped at a different place on every card depending on
 * how long the names were, so the same control sat in four positions across
 * one grid and the eye had to find it again each time.
 *
 * One primary button and one menu. Everything rare, destructive or
 * navigational goes in the menu; what somebody does forty times a day stays
 * on the card.
 */
/*
 * `drop` EXISTS BECAUSE THE LIST OPENS UPWARDS BY DEFAULT, and that is not a
 * preference. On a card the menu is the last thing in the tile, so a list
 * dropping down would hang off the bottom of the grid. In a panel header it
 * is the first thing, and the same list would open through the top of the
 * modal — which clips it — and off the screen. One control, two homes, and
 * the caller knows which one it is in.
 */
export function menuButton(items, { drop = 'up' } = {}) {
  const kept = items.filter(Boolean);
  if (!kept.length) return null;

  const list = el('div.menu-list', { role: 'menu' });
  const node = el(`div.menu${drop === 'down' ? '.down' : ''}`, [
    el('button.menu-open', { type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', text: '\u22EF', title: 'More' }),
    list,
  ]);
  const toggle = node.firstChild;

  const close = () => {
    node.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', away, true);
    document.removeEventListener('keydown', esc, true);
  };
  const away = (event) => { if (!node.contains(event.target)) close(); };
  /*
   * THE MENU EATS THE ESCAPE IT ANSWERS.
   *
   * This listener is on the document with `capture`, so it runs before
   * anything that listens the ordinary way — including the panel a menu is
   * usually drawn inside, which closes itself on Escape. It took the key,
   * removed its own `open` class and let the event carry on; the panel then
   * looked for an open menu, correctly found none, and shut. One press
   * closed the menu and the screen the menu was on.
   *
   * Escape means "undo the last thing that opened". The last thing opened
   * is this, so this is what it undoes, and nothing else hears about it.
   */
  const esc = (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
    toggle.focus();
  };

  mount(list, kept.map((item) => {
    /*
     * A RULE, NOT AN ITEM. What is under it does something to the comment on
     * Instagram; what is above it does something to our record of it. Those
     * are different enough that the menu should not read as one list of
     * eight equivalent things.
     */
    if (item.separator) return el('div.menu-rule', { role: 'separator' });
    if (item.href) {
      return el('a.menu-item', { href: item.href, target: item.external ? '_blank' : null,
        rel: item.external ? 'noreferrer' : null, role: 'menuitem' }, item.label);
    }
    const row = el(`button.menu-item${item.tone ? '.' + item.tone : ''}`, { type: 'button', role: 'menuitem', text: item.label });
    row.onclick = () => {
      close();
      /*
       * THE MENU IS GONE BY THE TIME THE WORK FINISHES, so there is nothing
       * left to mark busy — but a failure still has to land somewhere.
       * `void` on the promise is how "History" became a button that did
       * nothing at all when the fetch behind it failed: no dialog, no
       * message, nothing in the console anybody would see. Nobody reports
       * that as a bug, because it looks like a control they misunderstood.
       */
      Promise.resolve()
        .then(() => item.onclick())
        .catch((error) => {
          toast(error?.message || 'That did not go through.', 'bad');
          console.error(error);
        });
    };
    return row;
  }));

  toggle.onclick = (event) => {
    event.stopPropagation();
    const opening = !node.classList.contains('open');
    if (!opening) return close();
    node.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
    document.addEventListener('click', away, true);
    document.addEventListener('keydown', esc, true);
  };
  return node;
}

/**
 * THE TRAIL. What happened to this one, oldest first.
 *
 * A card can say "closed by Jo Mara" and that answers what it is now. It
 * never answers how it got here — who had it before, whether anybody
 * actually replied, what it was closed as the first time, and what brought it
 * back. That is the question somebody asks at precisely the moment they
 * disagree with the state, which is the moment the product has to be able to
 * show its working.
 *
 * WHAT WAS SAID IS PART OF THE RECORD. "Alex replied" is bookkeeping; the
 * words Alex sent are the thing anybody reading this back actually wants.
 */
const TRAIL_WORDS = {
  arrived: 'Arrived',
  noted: 'Note',
  assigned: 'Given to',
  unassigned: 'Taken off everybody',
  /* The band is the value; the word is what kind of line this is. "Priority
     P0 · was P2" reads as a change, which is what it is — the trail's job
     is the sequence, and a line reading only "P0" would not say whether
     somebody raised it or dropped it. */
  prioritised: 'Priority',
  replied: 'Replied',
  closed: 'Closed',
  reopened: 'Reopened',
  /*
   * A DEAL'S OWN VERBS. Same rows, same dialog, five more things that can
   * happen to a partnership — because a partnership has a past too, and
   * the board was showing only its present.
   *
   * "Worth to us" and "They offer" are the labels the board and the strip
   * already use for these two facts. A history that called them "Valued"
   * and "Offer changed" would be a third vocabulary for figures somebody
   * has been reading all day under two.
   */
  offered: 'They offer',
  valued: 'Worth to us',
  moved: 'Moved to',
  completed: 'Completed',
  linked: 'Linked to',
  /*
   * THE WATCHLIST'S VERBS, in the words the drawer already uses for its
   * three sections. A history that said "Added" and "Removed" over a list
   * headed "Watching" and "Off the list" would be a second vocabulary for
   * the same four events, and the reader would have to hold both.
   */
  watched: 'Watching',
  paused: 'Paused',
  resumed: 'Watching again',
  shelved: 'Off the list',
};

const TRAIL_TONE = {
  closed: 'good', reopened: 'warn', replied: 'accent', noted: 'note',
  /* No tone. A raise and a drop are the same kind of act and share one
     entry, so a single colour would be wrong for half of them — and
     colouring a raise red would say something went wrong, when somebody
     deciding what goes first is the product working. */
  completed: 'good', valued: 'accent', moved: 'accent',
  /* `paused` has no tone on purpose: stopping a count is neither good news
     nor bad, and colouring it warn would make an ordinary housekeeping act
     read as something that went wrong. */
  watched: 'accent', resumed: 'good',
};

/*
 * THE LATEST THING FIRST, ON EVERY HISTORY IN THE PRODUCT.
 *
 * Sorted HERE rather than at the four call sites or in the four data
 * methods behind them, because "newest at the top" is a rule about every
 * history screen and a rule enforced in one place is the only kind the next
 * screen cannot forget. The methods are sorted to agree with it so the API
 * and the renderer never claim different orders, but this is what decides.
 *
 * I had argued the other way for the watchlist — that a sequence read as a
 * story should run oldest-first — and that is wrong about who is reading.
 * Somebody opening a history is almost always asking what happened to this
 * LATELY; starting from the beginning makes them scroll to find out, every
 * time, on every screen.
 *
 * The connector between rows is drawn by `.trail-row::before` running from
 * one dot to the next, so it is a thread and not an arrow and reversing the
 * list does not make it point backwards.
 */
export function historyTrail(items) {
  if (!items?.length) return note('info', 'Nothing has happened to this one yet.');
  /*
   * NEWEST FIRST, AND A TIE IS BROKEN BACKWARDS.
   *
   * Two events at the same instant keep the order they arrived in, because
   * `sort` is stable — and the order they arrive in is the order they
   * happened. So a tie inside a newest-first list comes out forwards, which
   * is the one order this list may not be in: a mention whose arrival,
   * handover and reply all carried one timestamp read "Closed, Arrived,
   * Given to, Replied". The index breaks it the other way, so the worst a
   * tie can do is put the later-recorded event on top.
   */
  const latestFirst = items
    .map((entry, i) => ({ entry, i }))
    .sort((a, b) => (new Date(b.entry.at) - new Date(a.entry.at)) || (b.i - a.i))
    .map((seat) => seat.entry);
  return el('ol.trail', latestFirst.map(trailRow));
}

/*
 * ONE ROW, DRAWN ONE WAY, wherever it appears.
 *
 * The detail used to summarise the same history three times over in three
 * different shapes — a note strip, a row of chips, a reopen paragraph —
 * none of which looked like the history dialog they all came from. Somebody
 * reading the card had to work out for themselves that the paragraph and
 * the strip were two entries in one sequence. They are, so they are now
 * built by this, and the summary is the last few of exactly the same rows.
 */
function trailRow(entry) {
  const outcome = entry.outcome
    ? ({ done: 'dealt with', no_action: 'nothing needed', not_valid: 'not valid' })[entry.outcome]
    : null;
  return el('li.trail-row', [
      el(`span.trail-dot${TRAIL_TONE[entry.what] ? '.' + TRAIL_TONE[entry.what] : ''}`),
      el('div.trail-body', [
        el('div.trail-head', [
          el('strong', TRAIL_WORDS[entry.what] || entry.what),
          entry.to ? el('span', entry.to) : null,
          /* WHERE IT CAME FROM, on the acts that moved between two known
             values. Only the priority does today, and without it the trail
             of a row raised and dropped twice is four lines that each say
             where it landed and none that says it moved. */
          entry.from ? el('span.hint', `\u00b7 was ${entry.from}`) : null,
          outcome ? el('span.hint', `· ${outcome}`) : null,
          /* Who did it, except for "arrived", which nobody here did. */
          entry.by ? el('span.hint', `· ${entry.by}`) : null,
          /* WHAT IT HAPPENED TO, and only where that is not the card the
           * trail is drawn inside. A pooled trail across a person's whole
           * history is three "Arrived" lines without it. */
          entry.on ? el('span.trail-on', entry.on) : null,
          /*
           * INTERLEAVED, NOT INTERPOLATED, and this is the third time.
           * `time()` returns an element carrying the exact timestamp as a
           * tooltip; dropping it into a template literal prints
           * "[object HTMLSpanElement]". It survived here because the trail
           * only ever appeared inside a dialog nobody screenshotted — and
           * then the standing block put it on the main screen, where it was
           * on every row of every open mention. A node is not a string.
           */
          el('span.hint', ['\u00b7 ', time(entry.at)]),
        ].filter(Boolean)),
        /* OURS, NOT THEIRS. A reason is the product explaining itself and
           was wearing the same class as a reply published on Instagram under
           the business's name — the one thing the comment below this swears
           never to do. */
        entry.reason ? el('p.trail-why', entry.reason) : null,
        /*
         * TWO KINDS OF TEXT, NEVER DRAWN THE SAME.
         *
         * `body` was published on Instagram under the business's name;
         * `note` was written for colleagues and has never left this account.
         * Printing them in one style would make the trail a record you have
         * to decode before you can trust it — so the reply is quoted the way
         * a quotation is, and the note is marked internal, every time.
         */
        entry.body ? el('p.trail-said', `\u201c${entry.body}\u201d`) : null,
        entry.note ? el('p.trail-note', [
          el('span.trail-only', 'Internal'), entry.note,
        ]) : null,
      ].filter(Boolean)),
  ]);
}

/**
 * WHERE THIS STANDS — one block, in place of three that said it separately.
 *
 * The detail used to stack a note strip, a row of status chips and a reopen
 * paragraph flush against each other, each with its own layout and none of
 * them labelled. Everything was on screen and nothing could be read: three
 * fragments of one story, in three voices, in the order the code happened
 * to append them. "All dumped together" was the exact complaint and it was
 * right.
 *
 * SO IT IS ONE THING WITH A NAME. A caption that says what you are looking
 * at. Then the state in one line — what it is, and whose it is. Then HOW IT
 * GOT THERE: the last few entries of the history, newest first, each with
 * who did it and what they said, drawn by the same function that draws the
 * full history, so moving between the summary and the whole account never
 * means re-learning the shape.
 *
 * THREE, NOT ALL. Enough to carry the context — the reopen, the note, the
 * close before it — without becoming the history dialog in miniature. The
 * count on the button says what is behind it, so nobody has to guess
 * whether they have seen everything.
 */
/**
 * The whole account of what happened, in a dialog.
 *
 * ONE PLACE, two ways in: the overflow menu on a card and the button under
 * the standing block in the detail. It was written out twice and the copies
 * had already started to differ in title.
 */
export async function showHistory(refId) {
  const trail = await data.interactions.history(refId);
  await confirmDialog({
    title: 'What happened to this',
    body: [historyTrail(trail.items)],
    confirmText: 'Close',
    cancelText: '',
    tone: '',
  });
}

/**
 * The same dialog, for a DM thread.
 *
 * Deliberately the SAME dialog and the same rows. A handover reads
 * identically whether it happened to a tag in a post or to a thread,
 * because it is the same act, and somebody who has learned to read one of
 * these should not have to learn a second shape for the other.
 */
export async function showThreadHistory(refId) {
  const trail = await data.inbox.history(refId);
  await confirmDialog({
    title: 'What happened to this conversation',
    body: [historyTrail(trail.items)],
    confirmText: 'Close',
    cancelText: '',
    tone: '',
  });
}

/**
 * The same dialog again, for a partnership.
 *
 * THE THIRD CALLER, AND DELIBERATELY NOT A THIRD DIALOG. An interaction, a
 * conversation and a deal are different things with the same question asked
 * of them — how did this get to where it is — and somebody who has learned
 * to read one of these trails has learned to read all three. The only thing
 * that differs is the title, because "this conversation" and "this deal"
 * are not the same noun and the title is the one place that matters.
 */
export async function showDealHistory(refId) {
  const trail = await data.partnerships.history(refId);
  await confirmDialog({
    title: 'What happened to this partnership',
    body: [historyTrail(trail.items)],
    confirmText: 'Close',
    cancelText: '',
    tone: '',
  });
}

export function standingBar(item, { meRefId = null, onHistory = null } = {}) {
  /* COUNTED, NOT ORDERED. This copied the trail and reversed it, back when
   * the block printed the last three steps inline; the inline rows went
   * behind a button and only the length is read now. A reversal nobody
   * reads is worse than no reversal: it reads as a second place that
   * decides the order of a trail, and there is exactly one — `historyTrail`. */
  const history = item.history || [];
  const closed = CLOSED.includes(item.handled);

  const state = item.handled === 'reopened' ? { word: 'Reopened', tone: 'warn' }
    : closed ? {
        word: { done: 'Dealt with', no_action: 'Nothing needed', not_valid: 'Not valid' }[item.handled],
        tone: item.handled === 'done' ? 'good' : 'flat',
      }
    : { word: 'Open', tone: 'warn' };

  const isMine = meRefId && item.assignedTo?.refId === meRefId;

  /*
   * THE HISTORY IS BEHIND A BUTTON, with its length on the button.
   *
   * This block used to print the last three steps of the trail inline under
   * a "Where this stands" heading, with a link to the rest. Three rows of
   * bookkeeping \u2014 given to, replied, reopened \u2014 are five lines of vertical
   * space on the one panel where the thing underneath them is the comment
   * section, which is what somebody opened this to read. So the trail pushed
   * the conversation off the bottom of the screen in order to answer a
   * question almost nobody has open: how did this get to the state the line
   * above already names.
   *
   * THE COUNT IS ON THE BUTTON because a button that might be empty is a
   * button nobody presses twice. "History (7)" says there is something
   * behind it and roughly how much.
   *
   * And it is the same dialog the card's overflow menu opens \u2014 one account
   * of what happened, reachable from both places, rather than a short copy
   * here and the real one somewhere else.
   */
  const trail = onHistory && history.length
    ? (() => {
        const seeAll = el('button.standing-more', {
          type: 'button',
          'aria-haspopup': 'dialog',
        }, `History (${history.length})`);
        seeAll.onclick = onHistory;
        return seeAll;
      })()
    : null;

  return el(`div.standing-now.${state.tone}`, [
    el('span.standing-dot'),
    el('strong', state.word),
    /* Open work only, for the reason the tile gives: a band on a closed row
       is a record, not an instruction, and the trail is where records go. */
    closed ? null : priorityChip(item.priority),
    /* WHOSE IT IS, only while that means something. On a closed item the
     * owner is history and printing it reads as work still outstanding. */
    closed && item.assignedTo?.name === item.handledBy
      ? el('span.standing-who', `by ${item.handledBy}`)
      : item.assignedTo
      ? el('span.standing-who', isMine ? 'yours' : `${item.assignedTo.name} has it`)
      : el('span.standing-who.none', closed ? '' : 'nobody has it'),
    /* Answered is a separate fact from closed and both can be absent.
     * Closed-but-never-answered is real and common. */
    (item.replied ?? item.answered)
      ? el('span.standing-tag.good', 'answered')
      : el('span.standing-tag', 'no reply sent'),
    trail,
  ].filter(Boolean));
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
  if (!closed) parts.push(priorityChip(item.priority));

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
/**
 * THE LAST NOTE SOMEBODY LEFT, on the card itself.
 *
 * A note filed only into the history is a note nobody reads: it would take a
 * menu, a dialog and a scroll to find out that the person before you already
 * checked the order and it shipped on time. The whole point of writing one is
 * that the next person sees it WITHOUT going looking, so the most recent one
 * sits on the card, under the reading, with its author.
 *
 * ONE, NOT ALL OF THEM. A card is not a discussion thread; the rest stay in
 * the history where the full account belongs, and the strip says how many
 * more there are so nobody assumes this is the only one.
 */
export function noteStrip(item) {
  const notes = (item.history || []).filter((entry) => entry.note);
  if (!notes.length) return null;
  const last = notes[notes.length - 1];
  const older = notes.length - 1;
  return el('div.lastnote', [
    el('div.lastnote-head', [
      el('span.notelabel', 'Internal note'),
      last.by ? el('span.hint', last.by) : null,
      el('span.hint', time(last.at)),
      older ? el('span.hint', `+${older} more`) : null,
    ].filter(Boolean)),
    el('p.lastnote-said', last.note),
  ]);
}

export function reopenNote(item) {
  if (item.handled !== 'reopened' || !item.reopenReason) return null;
  return el('p.reopened', [
    el('strong', 'Reopened'),
    item.reopenedBy ? el('span.hint', ` by ${item.reopenedBy}`) : null,
    /* INTERLEAVED, NOT INTERPOLATED. `time()` returns an element carrying the
     * exact timestamp as a tooltip; dropping it into a template literal
     * printed "[object HTMLSpanElement]" on every reopened card. Same trap as
     * the one authorHead fell into — a node is not a string. */
    item.reopenedAt ? el('span.hint', [' \u00b7 ', time(item.reopenedAt)]) : null,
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
/*
 * ══════════════════════════════════════════════════════════════════════════
 *  HOW URGENT IT IS — THE CHIP, THE PICKER AND THE ACT
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Here rather than on a screen because five screens hand work to people —
 * mentions, story mentions, comments under a post, the moment detail and
 * the inbox — and the thing that goes wrong with a vocabulary spread over
 * five screens is not that it breaks, it is that four of them get a new
 * value and the fifth keeps offering the old one for a year.
 */

/*
 * P2 DRAWS NOTHING, AND THAT IS THE DESIGN.
 *
 * Every row in the product is P2 until somebody says otherwise, so a chip
 * on P2 would appear on almost every card and distinguish nothing — a line
 * of attention spent on every row to tell the reader that this one is
 * ordinary. P0 and P1 are louder than ordinary, P3 is quieter, and no chip
 * at all is how the card says "neither".
 *
 * The tone is the THIRD signal, after the band and its explanation: `badge`
 * picks the wording up from `CHIP_MEANINGS` by the chip's own text, so P0
 * says what it means on hover wherever it is drawn and nobody has to
 * remember to pass one.
 */
const PRIORITY_TONE = { P0: 'bad', P1: 'warn', P2: null, P3: null };

export function priorityChip(band) {
  if (!band || band === 'P2') return null;
  const chip = badge(band, PRIORITY_TONE[band] ?? null);
  /*
   * `data-band` SO A STYLESHEET CAN TELL THIS CHIP FROM THE ONE BESIDE IT.
   *
   * On an inbox row the band sits in `[data-who]` next to the standing —
   * `Verified`, `Critic`, `Champion` — and both are a plain `.badge`. At
   * phone width there is not room for the handle AND a chip, and which of
   * the two yields is a product decision, not a coin toss: the band is what
   * the list can be ordered by, the standing is something you can read on
   * the conversation. Without a hook the rule could only say "every badge
   * in here", which would take the band with it.
   */
  chip.setAttribute('data-band', band);
  return chip;
}

/*
 * THE VOCABULARY, FETCHED ONCE AND HELD.
 *
 * Served rather than written here for the reason the filter list and the
 * reading's categories are served: the same four values validate the write
 * on the way in, so a picker built from a local copy could offer a band the
 * data layer refuses and leave somebody with an error for answering a
 * question this dialog asked them.
 *
 * HELD, because this is opened from a menu: a round trip between the click
 * and the dialog appearing is a dialog that appears late, and the list it
 * is fetching has not changed since the page loaded.
 */
let bandsHeld = null;
async function priorityBands() {
  if (!bandsHeld) {
    const vocab = await data.interactions.filters();
    bandsHeld = { items: vocab.priorities, fallback: vocab.defaultPriority };
  }
  return bandsHeld;
}

/**
 * PICK ONE OF FOUR, in the shape this product already uses for picking one
 * of three — the same `.targets` control as "how did these end?". Two
 * controls doing one job in two shapes is two things to learn, and the
 * close dialog's version was here first.
 *
 * THE CURRENT BAND STARTS SELECTED, so the dialog opens showing what is
 * true rather than empty. Confirming without touching it therefore changes
 * nothing — and the data layer writes nothing for a no-op, so a handover
 * that leaves the band alone leaves no priority line in the trail.
 */
export function priorityPicker(bands, current) {
  let chosen = current;
  const keys = bands.map((b) => b.key);
  const node = el('div.targets', bands.map((band) => {
    const on = band.key === chosen;
    const one = el(`button.targetpick${on ? '.on' : ''}`, {
      type: 'button', 'aria-pressed': on ? 'true' : 'false',
    }, [
      el('strong', `${band.label} · ${band.short}`),
      el('span.hint', band.line),
    ]);
    one.onclick = () => {
      chosen = band.key;
      [...node.children].forEach((child, i) => {
        const lit = keys[i] === chosen;
        child.classList.toggle('on', lit);
        child.setAttribute('aria-pressed', lit ? 'true' : 'false');
      });
    };
    return one;
  }));
  Object.defineProperty(node, 'value', { get: () => chosen });
  return node;
}

/**
 * CHANGE IT ON ITS OWN, without handing the work to anybody.
 *
 * A SEPARATE ACT FROM ASSIGNING, in the menu as well as in the data layer.
 * Folding it into "Hand to…" would mean the only way to raise something is
 * to re-assign it to whoever already has it, which writes a handover line
 * into the trail for an act that moved nobody — and on a screen whose whole
 * job is to be believed afterwards, a record of a handover that did not
 * happen is worse than no record of the raise.
 */
export function priorityAction(item, { after = () => {}, call = null } = {}) {
  return menuAction('Change the priority\u2026', async () => {
    const { items } = await priorityBands();
    const now = item.priority || 'P2';
    const picker = priorityPicker(items, now);
    const why = noteBox({ placeholder: 'Why now? The next person reads this.' });
    const ok = await confirmDialog({
      title: 'How urgent is this?',
      body: [
        'This is a judgement, not a reading \u2014 it changes the order everybody '
        + 'works in and it is recorded under your name.',
        picker,
        why,
      ],
      confirmText: 'Set it',
      cancelText: 'Leave it',
      tone: '',
    });
    if (!ok) return;
    if (picker.value === now) { toast(`Already ${now}.`); return; }
    try {
      const write = call ?? ((refId, band, options) => data.interactions.setPriority(refId, band, options));
      await write(item.refId, picker.value, { note: why.value });
      toast(`Now ${picker.value}.`);
      await after();
    } catch (error) {
      toast(error.message || 'That did not go through.', 'bad');
    }
  });
}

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

/** A menu entry, in the shape menuButton wants. Exported because the inbox
 *  builds its own one-item menu rather than borrowing `handleActions`,
 *  whose verbs are already worded buttons in that header. */
export const menuAction = (label, onclick, tone = null) => ({ label, onclick, tone });

/**
 * THE INTERNAL NOTE BOX.
 *
 * Attached to the actions rather than offered as a separate chore, because a
 * note somebody has to remember to go and write is a note that does not get
 * written. The moment you know why is the moment you are doing the thing.
 *
 * OPTIONAL EVERYWHERE EXCEPT REOPEN. Forcing a sentence out of somebody
 * closing their fortieth piece of spam would produce forty sentences saying
 * "spam" and teach everybody to ignore the field. Reopening is the exception:
 * it is rare, it contradicts a colleague's decision, and the reason is the
 * entire value of the record.
 *
 * IT SAYS WHO SEES IT, ON THE BOX. The same screen has a composer that
 * publishes to Instagram under the business's name. Two text areas with
 * different destinations and no visible difference between them is how
 * somebody eventually types an internal note into the public one.
 */
export function noteBox({
  placeholder = 'Why? Anyone on the account can read this.',
  value = '',
  label = 'Internal note',
  hint = 'colleagues only \u2014 never sent to Instagram',
  rows = '2',
} = {}) {
  const field = el('textarea.notebox', {
    rows, maxlength: '280', placeholder,
  });
  field.value = value;
  const left = el('span.hint');
  const paint = () => {
    const over = 280 - field.value.length;
    left.textContent = over < 60 ? `${over} left` : '';
  };
  field.oninput = paint;
  paint();
  const node = el('label.notewrap', [
    el('span.notewrap-head', [
      el('span.notelabel', label),
      el('span.hint', hint),
      left,
    ]),
    field,
  ]);
  Object.defineProperty(node, 'value', { get: () => field.value });
  return node;
}

/**
 * THE LAST LOOK BEFORE IT GOES OUT — and where the note is written.
 *
 * The note used to hang off a "＋ Add an internal note" toggle beside Send.
 * That put it in the wrong place twice over.
 *
 *   It read as a SEPARATE FEATURE. Something you could go and use, like a
 *   sticky note drawer, rather than the explanation of the reply you are
 *   about to send. So it was used when somebody remembered it existed,
 *   which is never, and the trail filled with replies nobody could account
 *   for.
 *
 *   And it was NOT LINKED TO ANYTHING in the writer's head. The same box
 *   sitting there before you have decided to send could as easily be a note
 *   about the customer, about the account, about tomorrow. A note written
 *   after pressing Send can only be about this reply, and the data layer
 *   has always stored it that way — attached to the `replied` entry, never
 *   as a free-standing note.
 *
 * So Send opens this. It is one step, it is skippable in one keystroke, and
 * it is the only moment in the flow where the question "why this reply?" is
 * actually answerable.
 *
 * IT IS ALSO THE LAST LOOK AT THE DESTINATION. The picker above chose who
 * reads this — everybody under the post, or one person in a thread — and
 * that choice was made before the reply was written. Repeating it here, in
 * the same words and with the same diagram, costs one line and catches the
 * reply written for one audience and aimed at the other.
 *
 * The note is NEVER REQUIRED. A reply that needs no explanation is the
 * common case and must stay one Enter away.
 */
export function sendDialog({ body, option, comment, diagram }) {
  const why = noteBox({
    label: 'Note on this reply',
    hint: 'colleagues only \u2014 never sent to Instagram',
    placeholder: 'Why this reply? Kept with it, so whoever reads this back knows.',
  });

  const where = el('div.sendto', [
    diagram ? diagram(option?.where || 'top') : null,
    el('div.sendto-said', [
      el('strong', option?.audience || option?.label || 'This reply'),
      el('span.hint', option?.line || ''),
      comment
        ? el('span.hint', `Under ${comment.handle}\u2019s comment.`)
        : null,
    ].filter(Boolean)),
  ].filter(Boolean));

  return confirmDialog({
    title: 'Send this reply',
    body: [
      where,
      /* THE WORDS, ONE LAST TIME. Not a courtesy: the composer is three
       * rows tall and a long reply has been scrolling past its own top for
       * a while by the time anybody presses Send. */
      el('div.sendpreview', [
        el('span.sendpreview-cap', 'What goes out'),
        el('p', body),
      ]),
      why,
    ],
    confirmText: 'Send',
    cancelText: 'Back',
    tone: '',
  }).then((ok) => ({ ok, note: ok ? why.value : null }));
}

/*
 * ══════════════════════════════════════════════════════════════════════════
 * THE SAME TWO VERBS, OVER A GROUP — the grids' half of what the inbox has
 * been able to do since it was written.
 *
 * The inbox's own note on bulk assign says it best: the point of grouping
 * work is that you can act on the group, and making somebody click sixty-one
 * times charges them for our categorisation rather than paying them with it.
 * Ninety mentions under one post is the same shape of day, and the grids
 * could only be worked one card at a time — through a menu, through a
 * dialog, ninety times.
 *
 * TWO VERBS AND NOT FIVE. Assign and close are the acts that are genuinely
 * the same act repeated. Replying is not: forty identical public replies is
 * the reply-guy behaviour this product exists to avoid, and the one place
 * the per-card composer must stay the only way. Hiding and deleting in bulk
 * is a moderation sweep that should be slow and deliberate.
 *
 * THE STRIP IS ALWAYS THERE, with nothing selected, saying what the ticks
 * are for. A control bar that materialises on the first tick teaches nobody
 * that the ticks exist.
 * ══════════════════════════════════════════════════════════════════════════
 */
export function bulkStrip({
  picked, people = [], canAssign = false, canHandle = false, noun = 'items', onDone,
}) {
  const node = el('div.bulkbar');
  const draw = () => mount(node, contents());
  node.redraw = draw;

  function contents() {
    if (!picked.size) {
      return el('span.hint', canAssign
        ? `Tick a few to hand them to somebody, or close them, in one go.`
        : `Tick a few to close them in one go.`);
    }
    const many = picked.size === 1 ? noun.replace(/s$/, '') : noun;
    const row = [el('strong', `${picked.size} selected`)];

    if (canAssign) {
      const who = select('who', [
        { value: '', text: 'Hand them to\u2026' },
        ...people.filter((p) => p.status === 'active').map((p) => ({ value: p.refId, text: p.name })),
      ], '');
      row.push(who, button('Assign', async () => {
        if (!who.value) { toast('Pick somebody first.', 'warn'); return; }
        /* The same optional note as every other handover in the product.
         * Twelve things arriving in somebody's queue with no word about why
         * is the case it is most worth having. */
        const why = noteBox({ placeholder: 'Anything they should know before they pick these up?' });
        /*
         * ONE BAND FOR ALL OF THEM, and the default is "say nothing".
         *
         * Unlike the close dialog beside this one, which demands an ending
         * because "these forty ended the same way" is a claim, this opens
         * on the band that changes nothing. Forty rows selected for one
         * reason do NOT share a priority — a lane holds a P0 and a P3 at
         * the same time — and a bulk control that defaulted to P2 would
         * quietly flatten every judgement already made across the
         * selection, in one click, with nothing on screen saying so.
         */
        const { items: bands, fallback } = await priorityBands();
        const leave = { key: '', label: 'Leave', short: 'as they are',
          line: 'Each keeps the priority it already has. Nothing is recorded.' };
        const bandPick = priorityPicker([leave, ...bands], '');
        const ok = await confirmDialog({
          title: `Hand ${picked.size} ${many} over?`,
          body: [
            'They move into that person\u2019s queue now. Nothing is sent to anybody outside.',
            el('p.hint', 'And where they sit in it:'),
            bandPick,
            why,
          ],
          confirmText: 'Assign them',
          cancelText: 'Not yet',
          tone: '',
        });
        if (!ok) return;
        const band = bandPick.value || null;
        if (band && band === fallback && picked.size > 1) {
          /* SAID OUT LOUD, because this is the one press that can undo work
           * somebody else did. Setting a whole selection to the default is
           * a legitimate act — clearing a day's worth of panic flags — and
           * it is indistinguishable from not meaning to. */
          const sure = await confirmDialog({
            title: `Set all ${picked.size} to ${fallback}?`,
            body: [`Anything in this selection already marked more or less urgent goes back to `
              + `${fallback}. That is recorded against each one, under your name.`],
            confirmText: `Yes, all ${fallback}`,
            cancelText: 'Go back',
            tone: 'danger',
          });
          if (!sure) return;
        }
        await run('assign', { employeeRefId: who.value, note: why.value, priority: band });
      }));
    }

    if (canHandle) {
      row.push(button('Close them\u2026', async () => {
        /*
         * THE SAME THREE ENDINGS AS CLOSING ONE, and for the same reason:
         * a hundred closed is excellent if they were dealt with and alarming
         * if they were all "not valid", and one "Close" writing `done` for
         * every case would make the number meaningless. Over a group the
         * question is sharper, not looser \u2014 these forty all ended the same
         * way, which is a claim.
         */
        let outcome = null;
        const picks = el('div.targets', [
          ['done', 'Dealt with', 'Something was done about every one of these.'],
          ['no_action', 'Nothing needed', 'Read, understood, and correctly left alone.'],
          ['not_valid', 'Not valid', 'Spam, a wrong tag, or not about this business.'],
        ].map(([key, name, line]) => {
          const one = el('button.targetpick', { type: 'button', 'aria-pressed': 'false' },
            [el('strong', name), el('span.hint', line)]);
          one.onclick = () => {
            outcome = key;
            [...picks.children].forEach((child, i) => {
              const on = ['done', 'no_action', 'not_valid'][i] === key;
              child.classList.toggle('on', on);
              child.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
          };
          return one;
        }));
        const why = noteBox({ placeholder: 'Why this ending? Useful if anybody reopens them.' });
        const ok = await confirmDialog({
          title: `How did these ${picked.size} end?`,
          body: [
            'One ending for all of them. Anything that does not fit it should be '
            + 'taken out of the selection and closed on its own.',
            picks,
            why,
          ],
          confirmText: 'Close them',
          cancelText: 'Not yet',
          tone: 'danger',
        });
        if (!ok) return;
        if (!outcome) { toast('Say how they ended.', 'warn'); return; }
        await run('close', { outcome, note: why.value });
      }, 'quiet'));
    }

    row.push(button('Clear', () => { picked.clear(); void onDone(); }, 'quiet'));
    return row;
  }

  /*
   * PARTIAL SUCCESS IS SAID OUT LOUD. Some of a selection is usually
   * already closed, and a bulk call that reported only "done" would leave
   * somebody believing forty moved when thirty-eight did. The data layer
   * counts both halves and keeps the first reason; this says them.
   */
  async function run(verb, options) {
    const refIds = [...picked];
    try {
      const result = await data.interactions.handleMany(refIds, verb, options);
      const word = result.handled === 1 ? noun.replace(/s$/, '') : noun;
      /* THE RAISE IS COUNTED SEPARATELY AND ONLY WHERE IT HAPPENED. The
       * data layer returns how many the band actually MOVED, which is never
       * the selection's size: a lane handed over at P1 usually holds a few
       * that were P1 already. Saying "40 set to P1" when 31 changed is the
       * number nobody can reconcile against the trail. */
      const moved = verb === 'assign' && result.raised
        ? ` ${result.raised} raised or dropped to ${result.priority}.`
        : '';
      const said = verb === 'assign'
        ? `${result.handled} ${word} handed to ${result.to}.${moved}`
        : `${result.handled} ${word} closed.`;
      toast(result.refused
        ? `${said} ${result.refused} were left: ${result.firstRefusal}`
        : said, result.refused ? 'warn' : '');
      picked.clear();
      await onDone();
    } catch (error) {
      toast(error.message || 'That did not go through.', 'bad');
    }
  }

  draw();
  return node;
}

/**
 * The tick on one card, and the only thing that knows a card can be in a
 * selection. Returns null when the screen is not offering one, so the card
 * draws exactly as it did before.
 */
export function bulkTick(item, { picked, onChange, can = true }) {
  if (!can) return null;
  const box = el('input.gtile-pick', {
    type: 'checkbox',
    checked: picked.has(item.refId),
    'aria-label': `Select ${item.handle || item.refId}`,
  });
  box.onchange = () => {
    if (box.checked) picked.add(item.refId); else picked.delete(item.refId);
    /* The card is marked here rather than by redrawing the grid. Repainting
     * ninety cards to show one tick is work nobody asked for, and it would
     * scroll the one the person is pointing at out from under them. */
    box.closest('.gtile')?.classList.toggle('picked', box.checked);
    onChange(box.checked);
  };
  return box;
}

export function handleActions(item, {
  people, canAssign, canHandle = true, after, links = [], vocab = null, moderate = false,
}) {
  const actions = [];

  /*
   * HISTORY IS ALWAYS OFFERED, to everybody, including a reader who may not
   * change anything. Seeing how a decision was reached is not a write, and
   * the person most likely to need it is the one who was not there when it
   * was made.
   */
  actions.push({ label: 'History', onclick: () => showHistory(item.refId) });

  for (const link of links) if (link) actions.push(link);

  /*
   * A NOTE WITHOUT AN ACTION. For the person who looked into something and
   * found what the next person needs — she has already been refunded, this
   * account does this every month — but who is not the one who will act on
   * it. Without this they either take an action they do not mean to take in
   * order to leave the note, or the finding is lost. Gated with the other
   * writes: it changes what the whole account sees.
   */
  /*
   * OVERRULING THE MODEL IS A WRITE, and gated like the rest of them. The
   * category is what the lanes route on and what every chip counts, so a
   * reader with `conversations.view` changing it would move numbers for
   * everybody on the account from a role granted on the promise that it
   * could not.
   */
  if (canHandle && vocab?.categories) {
    actions.push(menuAction('Change what it was read as\u2026',
      () => correctReadingDialog(item, vocab, after)));
  }

  if (canHandle) {
    actions.push(menuAction('Add a note\u2026', async () => {
      const why = noteBox({ placeholder: 'What should the next person know?' });
      const ok = await confirmDialog({
        title: 'Leave a note on this',
        body: ['It goes on the history, under your name.', why],
        confirmText: 'Save the note',
        tone: '',
      });
      if (!ok) return;
      try {
        await data.interactions.note(item.refId, { body: why.value });
        toast('Noted.');
        await after();
      } catch (error) {
        toast(error.message, 'bad');
      }
    }));
  }

  if (canAssign) {
    actions.push(menuAction(item.assignedTo ? 'Hand to…' : 'Assign…', async () => {
      if (!people.some((p) => p.status === 'active')) {
        toast('Nobody on this account can be handed work right now.', 'warn');
        return;
      }
      const picker = peoplePicker(people, item.assignedTo?.refId || '');
      /*
       * THE BAND IS ASKED IN THE SAME BREATH AS THE PERSON.
       *
       * "Do this one first" is the sentence anybody says while handing work
       * over, and a product that takes the handover and makes them go back
       * into a second menu to say the urgent half has split one act in two
       * — which in practice means the second half does not get said.
       *
       * IT OPENS ON WHAT IS TRUE, not on the default: handing over a P0
       * must not quietly demote it because the dialog reset to P2. Leaving
       * it alone writes nothing, so an ordinary handover leaves no priority
       * line in the trail.
       */
      const { items: bands } = await priorityBands();
      const was = item.priority || 'P2';
      const band = priorityPicker(bands, was);
      const why = noteBox({ placeholder: 'Anything they should know before they pick it up?' });
      const ok = await confirmDialog({
        title: item.assignedTo ? `Hand over from ${item.assignedTo.name}` : 'Give this to somebody',
        body: [
          'Whoever holds it sees it under their own name on Workload.',
          picker,
          el('p.hint', 'And where it sits in their queue:'),
          band,
          why,
        ],
        confirmText: 'Hand it over',
        tone: '',
      });
      if (!ok) return;
      try {
        const row = await data.interactions.assign(item.refId, picker.value, {
          note: why.value,
          /* Sent only when it MOVED. Passing the current band on every
           * handover would be a write nobody asked for, and `setPriorityOn`
           * would correctly record nothing — but the call would still be
           * claiming a decision had been made. */
          priority: band.value === was ? null : band.value,
        });
        toast(row.assignedTo
          ? `Handed to ${row.assignedTo.name}${band.value === was ? '' : ` at ${band.value}`}.`
          : 'Nobody has it now.');
        await after();
      } catch (error) {
        toast(error.message, 'bad');
      }
    }));
    actions.push(priorityAction(item, { after }));
  }

  /*
   * CLOSING IS A WRITE AND IS GATED LIKE ONE. Somebody with `conversations.view`
   * alone is here to read; letting them mark a complaint "nothing needed"
   * would change what every other person on the account sees, from a role
   * that was granted on the understanding that it could not.
   */
  if (!canHandle) return actions;

  if (CLOSED.includes(item.handled)) {
    actions.push(menuAction('Reopen…', async () => {
      const why = noteBox({ placeholder: 'What did closing it not settle?' });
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
    }));
  } else {
    actions.push(menuAction('Close', async () => {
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
      const why = noteBox({ placeholder: 'Why this ending? Useful if anybody reopens it.' });
      const ok = await confirmDialog({
        title: 'How did this end?',
        body: [
          (item.replied ?? item.answered)
            ? 'It was answered. Say what closing it records.'
            : 'No reply has gone out on this one. Say what closing it records.',
          picks,
          why,
        ],
        confirmText: 'Close it',
        tone: (item.replied ?? item.answered) ? '' : 'danger',
      });
      if (!ok) return;
      if (!outcome) { toast('Say how it ended.', 'warn'); return; }
      try {
        await data.interactions.close(item.refId, outcome, { note: why.value });
        toast('Closed.');
        await after();
      } catch (error) {
        toast(error.message, 'bad');
      }
    }));
  }

  /*
   * HIDE AND DELETE — LAST, AND ONLY WHERE THEY EXIST.
   *
   * These are the two things we can do to the comment ITSELF rather than to
   * our record of it, and Instagram gives them to an account only on its own
   * media. So the screen that draws a comment section under one of our posts
   * passes `moderate: true`, and the one drawing a tag under somebody else's
   * post does not. There is no endpoint there; a greyed-out Delete would be
   * us telling the customer that something is unavailable when the truth is
   * that it does not exist.
   *
   * THEY SIT AT THE BOTTOM, under a rule, because everything above changes
   * what our staff see and these two change what the public sees.
   */
  if (moderate) {
    actions.push({ separator: true });

    actions.push(menuAction(item.hidden ? 'Unhide it' : 'Hide it\u2026', async () => {
      const why = noteBox({ placeholder: item.hidden ? 'Why is it going back up?' : 'Why is it coming down?' });
      const ok = await confirmDialog({
        title: item.hidden ? 'Show this comment again' : 'Hide this comment',
        body: [
          item.hidden
            ? 'Everybody will be able to see it under the post again.'
            : 'It stays visible to whoever wrote it and to nobody else. They are not told, '
              + 'and you can put it back.',
          why,
        ],
        confirmText: item.hidden ? 'Show it' : 'Hide it',
        tone: item.hidden ? '' : 'danger',
      });
      if (!ok) return;
      try {
        await data.interactions.moderate(item.refId, item.hidden ? 'show' : 'hide', { note: why.value });
        toast(item.hidden ? 'Back up.' : 'Hidden.');
        await after();
      } catch (error) {
        toast(error.message, 'bad');
      }
    }));

    /*
     * DELETE IS NOT OFFERED TWICE. The row stays on screen after it is
     * deleted — that is the point of keeping it — so without this the menu
     * on a deleted comment still reads "Delete it", and pressing it gets a
     * refusal from the data layer that reads like a bug.
     */
    if (!item.deleted) {
      actions.push(menuAction('Delete it\u2026', async () => {
        const why = noteBox({ placeholder: 'Why is it being deleted? This is the record.' });
        const ok = await confirmDialog({
          title: 'Delete this comment',
          body: [
            'It goes from Instagram and does not come back. We keep what it said, who '
            + 'deleted it and when, so this is answerable later.',
            why,
          ],
          confirmText: 'Delete it',
          tone: 'danger',
        });
        if (!ok) return;
        try {
          await data.interactions.moderate(item.refId, 'delete', { note: why.value });
          toast('Deleted from Instagram.');
          await after();
        } catch (error) {
          toast(error.message, 'bad');
        }
      }, 'danger'));
    }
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
export function tallyStrip(stats, keys, caption = null) {
  const parts = keys
    .filter(({ key }) => stats?.[key])
    .map(({ key, label, tone }) => el(`span.tally${tone ? '.' + tone : ''}`, [
      el('strong', String(stats[key])),
      el('span', label),
    ]));
  if (!parts.length) return null;
  /* NAMED WHERE THERE IS ROOM TO NAME IT. Two strips of counts stacked on
   * each other, unlabelled, make a reader work out from the words alone
   * that the first row is what the comments ARE and the second is what has
   * happened to them. On a card 250px wide the caption costs a line it
   * cannot spare, so it is the caller's choice. */
  return el('div.tallies', (caption ? [el('span.tallies-cap', caption)] : []).concat(parts));
}

/*
 * TWO HUES AND INK, NOT FOUR HUES.
 *
 * Every count in both strips used to carry a colour — red, amber, green,
 * blue — which put four hues in a twelve-pixel line, twice over, on every
 * post tile. Nothing was emphasised because everything was, and blue in
 * particular means "you can press this" everywhere else in this product.
 *
 * Mood keeps its two colours, because mood is what this product reads and
 * those two steps were measured for it. Everything else is a census and
 * wears the text ink: the word beside each number already says what it is.
 */
/*
 * TWO CENSUSES, NOT ONE ROW — the same fault as the work strip, one level up.
 *
 * `MOOD_TALLIES` read `complaints · unhappy · asking · praise · happy ·
 * abuse` in one line, and three of those are WHAT A COMMENT WAS while three
 * are HOW IT SOUNDED. Every comment is counted in both, so the row summed to
 * roughly twice the number of comments under the post — 25 against 19
 * states on the strip directly beneath it. Interleaved, so you could not
 * even see that it was two lists: complaint, unhappy, asking, praise,
 * happy, abuse alternates between them.
 *
 * They keep one line, because a card has no room for two, and they are
 * divided inside it. The names are the ones the person page already uses
 * for exactly these two tallies.
 */
/*
 * AND THE FOURTH NAME FOR ONE FIELD VALUE.
 *
 * `enquiry` was drawn four ways, and every one of them is still findable in
 * the history of this file: "Questions" in the facet row, "Enquiry" on the
 * reading badge, "A question" on a conversation, and "asking" here. Three
 * of those sit on the SAME SCREEN — the facet, the badge and this strip
 * are all on a post — so the reader is asked to work out that questions,
 * enquiries and asking are one bucket and not three.
 *
 * It is the partnerships board's finished-versus-completed fault, one
 * vocabulary over, and it ends the same way. Question wins: it is what the
 * facet says, what Today and the dashboard both head a panel with, and the
 * word a person would use. "A question" on a conversation keeps its
 * article — that set is written in articles all the way down — and agrees
 * with the rest anyway.
 */
/*
 * BOTH FORMS ON EVERY ROW, including the two that do not change.
 *
 * The obvious shape is a plural `label` with a singular worked out where
 * it is needed, and it is wrong here twice over: `questions` does not come
 * off `question` by trimming an s, and `praise` and `abuse` are the same
 * word at any count. Written as one field with a rule, those three are all
 * exceptions to it. Written as two fields, there is no rule to except.
 */
export const KIND_TALLIES = [
  { key: 'complaint', one: 'complaint', many: 'complaints', tone: 'bad' },
  { key: 'enquiry', one: 'question', many: 'questions', tone: null },
  { key: 'praise', one: 'praise', many: 'praise', tone: 'good' },
  /* ABUSE IS A CATEGORY, not a mood — it is `category: 'abuse'` in the data
   * and the comments carrying it are read as `mood: 'unhappy'`. Counted as a
   * mood it was counted twice: a post with three comments reported five. */
  { key: 'abuse', one: 'abuse', many: 'abuse', tone: 'bad' },
];

/* Adjectives, so they read the same at one as at ten. */
export const MOOD_TALLIES = [
  { key: 'unhappy', one: 'unhappy', many: 'unhappy', tone: 'bad' },
  { key: 'happy', one: 'happy', many: 'happy', tone: 'good' },
];

/** What came in: what each comment was, then how it sounded. */
export function kindStrip(stats, caption = null) {
  const group = (keys) => keys
    .filter(({ key }) => stats?.[key])
    .map(({ key, one, many, tone }) => el(`span.tally${tone ? '.' + tone : ''}`, [
      /* The figure is its own element so it can be set in the tabular face,
       * which is why the word beside it cannot be chosen by the template
       * that prints the figure. It is chosen here, from the same number. */
      el('strong', String(stats[key])), el('span', plural(stats[key], one, many)),
    ]));
  const was = group(KIND_TALLIES);
  const sounded = group(MOOD_TALLIES);
  if (!was.length && !sounded.length) return null;
  return el('div.tallies', [
    caption ? el('span.tallies-cap', caption) : null,
    ...was,
    /* Only between two groups that are both there — a rule with nothing on
     * one side of it is a rule about nothing. */
    was.length && sounded.length ? el('span.tallies-split') : null,
    ...sounded,
  ].filter(Boolean));
}

/**
 * WHERE THE WORK STANDS, and it stops pretending six counts are siblings.
 *
 * This was a flat strip: `open · mine · nobody · closed · nothing needed ·
 * not valid`, drawn exactly like the mood strip above it. Two faults, and
 * the second is the serious one.
 *
 *   IT DID NOT ADD UP, VISIBLY. Four of those six partition the comments;
 *   `mine` and `nobody` are SUBSETS OF `open`. On the post I checked, the
 *   mood strip summed to 6 and the state strip to 5 — same comments, two
 *   totals, nothing on screen explaining why. A reader who adds up a row of
 *   numbers and gets the wrong answer does not conclude they misread the
 *   row; they conclude the product cannot count.
 *
 *   AND IT WAS INDISTINGUISHABLE FROM THE MOOD STRIP. Two twelve-pixel
 *   rows of number-plus-word, stacked, with the only labels six hundred
 *   pixels away in the page header. Which row is what people SAID and which
 *   is what WE DID had to be worked out from the vocabulary each time.
 *
 * So the partition is the line, the subsets are nested inside the one state
 * they belong to, and the shape itself now says it is a different kind of
 * fact from the row above.
 */
export function workStrip(stats, caption = null) {
  if (!stats) return null;
  const open = stats.open || 0;
  const within = [
    stats.mine ? `${stats.mine} yours` : null,
    stats.unassigned ? `${stats.unassigned} on nobody` : null,
  ].filter(Boolean);

  const parts = [];
  if (open) {
    parts.push(el('span.tally.work-open', [
      el('strong', String(open)), el('span', 'open'),
      /* Nested, because they are inside that number and not beside it. */
      within.length ? el('span.work-within', `(${within.join(', ')})`) : null,
    ].filter(Boolean)));
  }
  for (const [key, word] of [['closed', 'closed'], ['no_action', 'nothing needed'], ['not_valid', 'not valid']]) {
    if (!stats[key]) continue;
    parts.push(el('span.tally', [el('strong', String(stats[key])), el('span', word)]));
  }
  if (!parts.length) return null;
  return el('div.tallies.tallies-work',
    (caption ? [el('span.tallies-cap', caption)] : []).concat(parts));
}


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
export function composer({
  handles = [], targets = [], placeholder = 'Write a reply…', onSend,
  savedFor = null, me = null,
}) {
  let target = targets.length ? targets[0].key : null;
  let commentRefId = null;

  const mirror = el('div.composer-mirror', { 'aria-hidden': 'true' });
  const input = el('textarea.composer-input', { rows: '3', placeholder, maxlength: '2200' });
  const counter = el('span.hint');
  const field = el('div.composer-field', [mirror, input]);

  /*
   * WHAT WAS LEFT UNSENT HERE, PUT BACK — the same seam the direct-message
   * box uses, keyed on the interaction instead of the conversation. A
   * panel somebody closes to go and check something is the commonest way
   * this box used to lose four sentences. See drafts.js.
   *
   * `savedFor` is already the pair of refs the saved-reply library is
   * resolved against, so there is nothing new to thread through the eight
   * callers.
   */
  const key = draftKey(savedFor || {});
  const kept = readDraft(key);
  const mark = el('div.draftmark', { hidden: true });
  let keepTimer = null;
  const keep = () => {
    clearTimeout(keepTimer);
    keepTimer = setTimeout(() => { writeDraft(key, input.value); }, 400);
  };
  const forget = () => {
    clearTimeout(keepTimer);
    clearDraft(key);
    mark.hidden = true;
  };
  /*
   * THE BOX OWNS THE BORDER, so what goes inside it reads as inside it. The
   * tool strip is mounted after `paint` exists, below.
   */
  const writing = el('div.composer-box', [field]);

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

  input.oninput = () => { paint(); keep(); };
  /* FLUSHED THE MOMENT THE BOX LOSES FOCUS, not 400ms later. Leaving is
   * exactly when a draft is about to matter, and the screen that redraws
   * on the way out would otherwise read a store that had not caught up. */
  input.onblur = () => { clearTimeout(keepTimer); writeDraft(key, input.value); };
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

  /*
   * A PLACEMENT DIAGRAM, THREE DIVS WIDE.
   *
   * The two options differ in where the reply physically lands, and that is
   * the one thing a sentence is bad at. Four bars — ours highlighted, at the
   * top level or indented under somebody else's — says it before the words
   * are read, and keeps saying it to anybody who never reads them.
   */
  const diagram = (where) => el(`div.targetdia.is-${where}`, [
    el('span.bar'),
    el(`span.bar.ours${where === 'nested' ? '.in' : ''}`),
    el('span.bar'),
  ]);

  const redrawTargets = () => {
    if (!targetRow) return;
    /*
     * ONE DESTINATION IS STATED, NOT ASKED.
     *
     * A picker with a single option is a decision dressed as a question, so
     * there is no picker — but saying nothing is the other mistake, and it
     * is the worse one. Tagged in the caption of a post with 2.1M readers,
     * the only place a reply can go is a NEW PUBLIC COMMENT under that post,
     * and somebody who thinks they are answering one person is about to make
     * a public statement. The screen owes them that sentence whether or not
     * it has anything to ask them.
     */
    if (targets.length === 1) {
      const only = targets[0];
      mount(targetRow, [
        el('p.targets-one', [
          el('strong', only.audience || only.label),
          /* Never the same sentence twice. A target whose audience and
           * placement are worded alike printed it in bold and again in grey,
           * which reads as a bug rather than as emphasis. */
          only.line && only.line !== (only.audience || only.label)
            ? el('span.hint', only.line)
            : null,
        ].filter(Boolean)),
      ]);
      return;
    }
    mount(targetRow, [
      el('p.targets-ask', 'Who should see this?'),
      el('div.targets-row', { role: 'radiogroup', 'aria-label': 'Who should see this' },
        targets.map((option) => {
          const picked = target === option.key;
          /*
           * A RADIO, NOT A BUTTON. Two bold labels side by side in a composer
           * read as two SEND actions — press one and it goes. They are a
           * choice made before writing, so they carry the dot that says so
           * and the selected one stays visibly selected while you type.
           */
          const node = el(`button.targetpick${picked ? '.on' : ''}`, {
            type: 'button', role: 'radio', 'aria-checked': picked ? 'true' : 'false',
          }, [
            el('span.targetdot'),
            diagram(option.where || 'top'),
            el('strong', option.audience || option.label),
            el('span.hint', option.line),
          ]);
          node.onclick = () => { target = option.key; redrawTargets(); redrawComments(); };
          return node;
        })),
    ]);
  };

  let taggedComments = [];
  const redrawComments = () => {
    if (!commentRow) return;
    const needed = target === 'mention_comment_reply' && taggedComments.length;
    mount(commentRow, needed
      ? [
          el('p.targets-ask', taggedComments.length === 1 ? 'Under this comment' : 'Under which comment?'),
          el('div.targets-row', { role: 'radiogroup', 'aria-label': 'Which comment' },
            taggedComments.map((comment) => {
              const picked = commentRefId === comment.refId;
              const node = el(`button.targetpick.is-comment${picked ? '.on' : ''}`, {
                type: 'button', role: 'radio', 'aria-checked': picked ? 'true' : 'false',
              }, [
                el('span.targetdot'),
                el('strong', comment.handle),
                /*
                 * THE WORDS ARE THE LABEL, AND THEY ARE CLAMPED TO TWO
                 * LINES — so the full text has to be reachable.
                 *
                 * This is a picker whose whole job is telling comments
                 * apart, and `.targetpick.is-comment .hint` cuts them at two
                 * lines to keep the row of choices the same height. Two
                 * comments that open the same way then read identically,
                 * and the one that is cut is the one nobody can check. A
                 * `title` is the second layer under a preview that works,
                 * which is the same answer the saved-reply rows reached.
                 */
                el('span.hint', { title: comment.body || 'No text.' }, comment.body || 'No text.'),
                /* Whether somebody already answered this one, on the control
                 * that chooses it — a second reply under the same comment is
                 * the mistake this picker is best placed to prevent. */
                comment.replied
                  ? el('span.targetstate.done', 'Already replied')
                  : el('span.targetstate', comment.assignedTo
                      ? `${comment.assignedTo.name} has it`
                      : 'No reply yet'),
              ]);
              node.onclick = () => { commentRefId = comment.refId; redrawComments(); };
              return node;
            })),
        ]
      : []);
  };

  /*
   * THE TARGET ROW IS A CHOICE BETWEEN TARGETS, so it appears when there is
   * more than one. THE COMMENT ROW IS NOT: it belongs to one particular
   * target, and whether that target needs a comment has nothing to do with
   * how many targets were offered beside it.
   *
   * Gating both on `targets.length > 1` meant that a mention with exactly one
   * target — "reply to the comment", which is every mention made inside
   * somebody's comment — got no picker at all, and Send failed asking for a
   * choice the screen had never shown.
   */
  if (targets.length) targetRow = el(`div.targets${targets.length === 1 ? '.one' : ''}`);
  commentRow = el('div.targets');

  /*
   * SEND IS A TWO-STEP ACTION, and the second step is the note.
   *
   * Nothing is validated here beyond "there are words" — the data layer
   * refuses an empty reply, a missing target and an unpicked comment with
   * its own messages, and duplicating those rules in the composer is how
   * two sets of them drift apart. What this does catch is the empty press,
   * because opening a confirmation over a blank reply is a worse answer
   * than saying so.
   */
  const send = button('Send', async () => {
    if (!input.value.trim()) { toast('Write something first.', 'bad'); input.focus(); return; }
    const option = targets.find((t) => t.key === target) || targets[0] || null;
    const comment = taggedComments.find((c) => c.refId === commentRefId) || null;
    const { ok, note } = await sendDialog({
      body: input.value.trim(),
      option,
      comment: target === 'mention_comment_reply' ? comment : null,
      diagram,
    });
    if (!ok) return;
    const release = heldDown(send);
    const written = input.value;
    /*
     * THE DRAFT GOES BEFORE THE SEND DOES, and the order is the whole bug.
     *
     * `onSend` reloads the panel on success, which builds a new composer —
     * and a new composer reads the store. Clearing afterwards cleared it
     * behind a box that had already been filled from it, and the next time
     * that box lost focus it wrote the sent reply straight back. A reply
     * that had gone out sat there as an unsent draft, on the row and in the
     * box, waiting to be sent a second time.
     */
    forget();
    try {
      await onSend({ body: written, target, commentRefId, note });
      input.value = '';
      paint();
    } catch (error) {
      /*
       * AND IT COMES BACK IF IT DID NOT GO.
       *
       * This cleared the box after `await onSend(...)` whatever happened
       * inside it, so a refused reply — over the window, no permission, the
       * platform down — took the words with it and left somebody staring at
       * a red toast and an empty box. The screens rethrow now so this can
       * tell the two apart.
       */
      input.value = written;
      writeDraft(key, written);
      paint();
      toast(error?.message || 'It did not go. Your words are still here.', 'bad');
    } finally {
      release();
    }
  });

  /*
   * ⌘ ↩ — AND NOT ↩ ON ITS OWN.
   *
   * The direct-message composer sends on Enter, because a DM is one line
   * typed in a conversation and that is the convention everywhere people
   * type them. This box is not that box. It is three rows, it publishes
   * under the business's name to everybody reading a post, and a reply
   * written here has paragraphs in it — so Enter must keep meaning
   * newline. Taking it would silently publish a half-written sentence the
   * first time somebody reached for a second paragraph.
   *
   * What was missing is any keyboard send at all: an agent working through
   * forty comments typed with both hands and then reached for the mouse,
   * forty times. The modifier is the usual one and does nothing Enter did,
   * so nothing can be sent by surprise — and the press still opens the
   * same last-look dialog as the button, where it can still be stopped.
   */
  input.onkeydown = (event) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    if (!send.disabled) send.click();
  };

  /*
   * NO SECOND TEXTAREA IN THE COMPOSER.
   *
   * One of these boxes publishes under the business's name to everybody
   * reading the post; a note is read by four colleagues and nobody else.
   * Two text areas stacked an inch apart, differing only in tint, is how
   * somebody eventually types an internal note into the public one. The
   * note now lives behind Send, in a dialog of its own, where the public
   * box is not on screen to be typed into by mistake.
   */
  /*
   * THE THINGS THAT GO INTO THE BOX, INSIDE THE BOX.
   *
   * The library used to sit in the footer row beside Send, which is where
   * things you do TO a message live. It is not one of those: it fills the
   * box, like the emoji beside it, and the direct-message composer already
   * had it in the typing bar where that reads correctly. Same control, same
   * place, in every composer now.
   */
  writing.append(...[composerTools({
    box: input,
    context: savedFor,
    me,
    /* Into the box, not through it. Appended rather than replacing, so
     * somebody who has already typed half a reply does not lose it to a
     * mis-click. */
    append: (text) => {
      input.value = input.value.trim() ? `${input.value.trim()}\n\n${text}` : text;
      input.focus();
      paint();
      keep();
    },
    onInsert: () => { paint(); keep(); },
  })].filter(Boolean));

  const node = el('div.composer', [
    targetRow,
    commentRow,
    chipRow,
    mark,
    writing,
    el('div.composer-foot', [
      /* THE SHORTCUT IS WRITTEN DOWN, because a keyboard send nobody is
         told about is a keyboard send nobody uses. Beside the sentence it
         belongs to rather than in a help page. */
      el('span.hint', [
        'Send asks for a note before it goes. ',
        el('kbd', navigator.platform?.startsWith('Mac') ? '⌘↩' : 'Ctrl+↩'),
        ' sends.',
      ]),
      counter,
      send,
    ].filter(Boolean)),
  ].filter(Boolean));

  /** Lets the caller hand in the comments this mention was tagged under. */
  node.setTaggedComments = (list) => {
    taggedComments = list || [];
    /* One candidate is not a choice: it is preselected, and the row above
       says "Under this comment" rather than asking which. */
    if (taggedComments.length === 1) commentRefId = taggedComments[0].refId;
    redrawComments();
  };

  redrawTargets();
  redrawComments();

  /*
   * AND IT SAYS SO. Text in a box nobody typed into is a worse surprise
   * than the loss it prevents: somebody could send last Tuesday's
   * half-sentence to a customer believing they had just written it. One
   * line, with the way out of it beside it.
   */
  if (kept) {
    input.value = kept.body;
    const drop = el('button.draftmark-x', { type: 'button', text: 'Discard it' });
    drop.onclick = () => { input.value = ''; paint(); forget(); input.focus(); };
    mount(mark, [el('span', 'Left unsent '), time(kept.at), el('span', ' \u00b7 '), drop]);
    mark.hidden = false;
  }

  paint();
  return node;
}

/*
 * ──────────────────────────────────────────────────────────────────────────
 * THE SAVED REPLIES BUTTON, WRITTEN ONCE AND MOUNTED IN EVERY COMPOSER.
 *
 * A library on a settings screen that the answering screens do not know
 * about is a library nobody uses. This is the half of the feature that makes
 * the other half worth having: it sits beside the box somebody is already
 * typing in, and what comes out of it is already addressed to the person on
 * the other side of that box.
 *
 * THE FILL HAPPENS IN THE DATA LAYER AND IS SHOWN BEFORE IT IS TAKEN. The
 * picker asks `forContext`, which resolves every template against the actual
 * thread, so the list reads as the sentences that are about to be sent
 * rather than as the templates they came from. Choosing one PUTS IT IN THE
 * BOX; it does not send it. The agent still reads it, still edits it, still
 * presses Send, still gets the same last-look dialog as any other reply.
 *
 * WHERE WE GUESSED, IT SAYS SO. "Hi there" instead of "Hi Priya" is correct
 * behaviour and also the kind of thing that reads as carelessness when the
 * customer's name is two lines further up the thread. The row names what it
 * had to guess so somebody can fix it in the box before it goes.
 * ──────────────────────────────────────────────────────────────────────────
 */
/* How many saved replies it takes before the picker is worth filtering:
   the number that fills the sheet's 320px, above which rows are hidden
   below the fold. */
const SRB_FILTER_FROM = 4;

export function savedReplyButton({ context, into, me = null }) {
  /* A screen whose signed-in user cannot see the library gets no button —
   * not a disabled one. There is nothing behind it for them and nothing
   * they can do about it from here. */
  if (me && !me.permissions?.includes('replies.view')) return null;

  const open = el('button.srb-open', { type: 'button', text: 'Saved replies' });
  const sheet = el('div.srb-sheet', { hidden: true });
  const node = el('div.srb', [open, sheet]);

  const close = () => {
    node.classList.remove('open');
    sheet.hidden = true;
    document.removeEventListener('click', away, true);
    document.removeEventListener('keydown', esc, true);
  };
  const away = (event) => { if (!node.contains(event.target)) close(); };
  const esc = (event) => { if (event.key === 'Escape') close(); };

  /*
   * FILTERED IN THE SHEET, NOT BY THE SERVER, and that is the one place in
   * this product where that is the right answer.
   *
   * Everywhere else a typed term goes to the data layer, because the screen
   * holds a page and the rest of the rows are somewhere else. Here the
   * sheet already holds every template this person may use — it asked for
   * them all a moment ago, resolved against this very thread — and
   * re-resolving forty of them against the same thread on every keystroke
   * would buy nothing and spend a round trip inside a popover.
   *
   * THE BOX TAKES FOCUS ON OPEN. The sheet is opened with a hand already on
   * the keyboard, mid-sentence, by somebody who knows which reply they
   * want. Making them reach for the mouse to point at the filter is the
   * whole cost of the feature back again.
   */
  let loaded = [];
  let picked = '';

  const filter = el('input.srb-find.sm', {
    type: 'search', placeholder: 'Filter\u2026', 'aria-label': 'Filter the saved replies',
  });
  let timer = null;
  filter.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { picked = filter.value.trim().toLowerCase(); drawList(); }, 120);
  };
  /* Escape clears the filter before it closes the sheet: one press to undo
     a mistyped word, a second to leave. */
  filter.onkeydown = (event) => {
    if (event.key === 'Escape' && filter.value) {
      event.stopPropagation();
      filter.value = ''; picked = ''; drawList();
    }
  };

  const listHost = el('div.srb-rows');

  function drawList() {
    const shown = picked
      ? loaded.filter((row) => [row.title, row.filled, row.body]
          .filter(Boolean).some((v) => String(v).toLowerCase().includes(picked)))
      : loaded;
    mount(listHost, shown.length
      ? el('ul.srb-list', shown.map((row) => rowFor(row)))
      : el('p.srb-wait', loaded.length
          ? `None of your ${loaded.length} saved replies says that.`
          : 'Nothing saved yet.'));
  }

  open.onclick = async (event) => {
    event.stopPropagation();
    if (!sheet.hidden) return close();
    node.classList.add('open');
    sheet.hidden = false;
    document.addEventListener('click', away, true);
    document.addEventListener('keydown', esc, true);
    filter.value = ''; picked = ''; loaded = [];
    mount(sheet, el('p.srb-wait', 'Looking\u2026'));
    try {
      const { items } = await data.replies.forContext(context);
      loaded = items;
      /* THE LINE IS WHERE THE SHEET STARTS SCROLLING. Four of these fill
         the 320px the sheet is allowed, so from four up the list has rows
         somebody has to scroll to see, which is the moment a filter is
         worth the line it costs. Below that the whole library is already
         in front of them. */
      const worthIt = items.length >= SRB_FILTER_FROM;
      mount(sheet, [worthIt ? filter : null, listHost].filter(Boolean));
      drawList();
      if (worthIt) filter.focus();
    } catch (error) {
      mount(sheet, el('p.srb-wait', error.message || 'Could not load them.'));
    }
  };

  function rowFor(row) {
    const pick = el('button.srb-item', { type: 'button' }, [
      el('strong', row.title),
      /* THE RESOLVED TEXT, not the template. What is on this button is
       * exactly what lands in the box. */
      el('span.srb-body', row.filled),
      row.guessed?.length
        ? el('span.srb-guess', `we had to guess: ${row.guessed.join(', ').replace(/_/g, ' ')}`)
        : null,
    ].filter(Boolean));
    pick.onclick = async () => {
      close();
      into(row.filled);
      /* Counted on use, because the count is the only thing that tells
       * anybody which phrasings have stopped being used and can go. */
      try { await data.replies.used(row.refId); } catch { /* a count, not the reply */ }
    };
    return el('li', pick);
  }

  return node;
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * EMOJI, BESIDE THE BOX, FOR THE PERSON WHO IS NOT ON A PHONE.
 *
 * The reason to have one has nothing to do with the characters. Every device
 * already offers all of them: a phone has them on the keyboard, a Mac has
 * them on ctrl-cmd-space, Windows has them on win-period. What none of those
 * know is that this box publishes under a business's name \u2014 and the people
 * who answer an Instagram account all day are on a desktop, where reaching
 * them means a system shortcut most people do not know and a search field
 * that offers two thousand characters including the flag of every country.
 *
 * So this is not a keyboard. It is the forty-odd characters this kind of
 * message actually uses, in named groups, with a search over the names \u2014
 * which is what makes it faster than the thing it duplicates rather than a
 * worse copy of it. See `emoji.js` for what is in it and what is left out.
 *
 * IT INSERTS AT THE CARET and leaves the box focused, because somebody is
 * mid-sentence. Appending to the end would make an emoji a thing you can
 * only put at the end.
 * ──────────────────────────────────────────────────────────────────────────
 */
export function emojiButton({ box, onInsert = () => {} } = {}) {
  if (!box) return null;
  const caret = caretTracker(box);

  const open = el('button.emj-open', {
    type: 'button', 'aria-label': 'Emoji', 'aria-expanded': 'false', title: 'Emoji',
  }, '\u{1F642}');
  const sheet = el('div.emj-sheet', { hidden: true });
  const node = el('div.emj', [open, sheet]);

  const close = () => {
    node.classList.remove('open');
    sheet.hidden = true;
    open.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', away, true);
    document.removeEventListener('keydown', esc, true);
  };
  const away = (event) => { if (!node.contains(event.target)) close(); };
  const esc = (event) => { if (event.key === 'Escape') { close(); box.focus(); } };

  /* Put one in, and stay open. Somebody sending "thanks!! \u{1F642}\u2728" should not
   * have to reopen the panel between two characters \u2014 but the box keeps the
   * caret, so typing carries on without a click. */
  function put(entry) {
    caret.insert(entry.char);
    onInsert(entry.char);
  }

  function grid(items) {
    return el('div.emj-grid', items.map((entry) => {
      const pick = el('button.emj-one', {
        type: 'button', title: entry.name, 'aria-label': entry.name,
      }, entry.char);
      pick.onclick = (event) => { event.preventDefault(); put(entry); };
      return pick;
    }));
  }

  function draw(term) {
    const needle = String(term || '').trim().toLowerCase();
    if (needle) {
      const hits = EMOJI_FLAT.filter((e) => e.name.includes(needle));
      return hits.length
        ? [grid(hits)]
        : [el('p.emj-none', 'Nothing by that name. Your keyboard has the rest \u2014 '
            + 'ctrl-cmd-space on a Mac, Windows key and full stop on Windows.')];
    }
    return EMOJI.flatMap((g) => [el('p.emj-ask', g.group), grid(g.items)]);
  }

  open.onclick = (event) => {
    event.stopPropagation();
    if (!sheet.hidden) return close();
    node.classList.add('open');
    sheet.hidden = false;
    open.setAttribute('aria-expanded', 'true');
    const search = el('input.emj-search', {
      type: 'search', placeholder: 'Search \u2014 sorry, thanks, parcel\u2026', 'aria-label': 'Search emoji',
    });
    const results = el('div.emj-results', draw(''));
    search.oninput = () => mount(results, draw(search.value));
    mount(sheet, [search, results]);
    document.addEventListener('click', away, true);
    document.addEventListener('keydown', esc, true);
    search.focus();
    return undefined;
  };

  return node;
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * ONE STRIP, ATTACHED TO THE BOX, IN EVERY COMPOSER.
 *
 * The library and the emoji are the same kind of thing: neither is a verb on
 * the conversation, both put something INTO the box. The direct-message
 * composer already had the library inside the typing bar, where it reads as
 * part of the box; every other composer had it in a footer row beside Send,
 * where it reads as a thing you do TO the message. Same control, two
 * meanings, decided by which screen you happened to be on.
 *
 * One strip now, mounted the same way in all of them. Away from Send on
 * purpose: putting a reply in the box and sending one are not the same act
 * and should not be adjacent.
 * ──────────────────────────────────────────────────────────────────────────
 */
export function composerTools({ box, context = null, me = null, append, onInsert = () => {} } = {}) {
  const tools = [
    context ? savedReplyButton({ context, me, into: append }) : null,
    emojiButton({ box, onInsert }),
  ].filter(Boolean);
  return tools.length ? el('div.ctools', tools) : null;
}

/*
 * ──────────────────────────────────────────────────────────────────────────
 * THE THREE VERBS OF A DIRECT-MESSAGE THREAD, written once.
 *
 * Reply, resolve, hand over. They lived inside the Inbox's page closure,
 * which was the right place while the Inbox was the only screen that could
 * do anything to a thread. It no longer is: the person page reads the whole
 * correspondence, and a screen that shows you a customer waiting and then
 * sends you somewhere else to answer them is a screen that wastes the one
 * thing it knows.
 *
 * The Inbox's own note said a second composer would be "a second set of
 * those rules to keep in step, and the first one to fall behind" — the reply
 * window, the blocked reasons, the Enter-to-send. That objection is correct,
 * and the answer to it is this file, not a link to another screen. There is
 * one composer; both screens mount it.
 *
 * Every one of these takes `onChanged` rather than redrawing anything
 * itself. What needs repainting after a reply is different on each screen —
 * the Inbox has a list to re-sort as well as a thread — and a shared control
 * that assumed either would be wrong on the other.
 * ──────────────────────────────────────────────────────────────────────────
 */

/**
 * The composer, or the reason there isn't one.
 *
 * `canReply` is the server's decision and is honoured rather than re-derived:
 * a box that takes a reply and then answers 409 is worse than a disabled one
 * that says why.
 */
/*
 * THE CAP, ON A LINE BOUNDARY.
 *
 * 120px was a round number and the box is 14px text on a 1.45 line box —
 * 20.3px a line — inside 12px of vertical padding. 120 lands at 5.3 lines,
 * so the sixth line was sliced through its x-height and the box gave no
 * sign it scrolls. Five whole lines and nothing of a sixth.
 */
const COMPOSER_LINES = 5;
const COMPOSER_MAX = Math.round(14 * 1.45 * COMPOSER_LINES) + 12;

export function replyBox(conversation, {
  onSent = () => {}, who = null, placeholder = 'Message\u2026', me = null,
} = {}) {
  if (!conversation.canReply) {
    return note('warn', `You cannot reply here \u2014 ${label(conversation.replyBlockedReason) || 'the platform will not accept it'}.`);
  }

  /*
   * ═══════════════════════════════════════════════════════════════════════
   *  THE WINDOW HAS SHUT, AND THE BOX HAS TO SAY SO.
   * ═══════════════════════════════════════════════════════════════════════
   *
   * `windowFor()` has computed this per thread since the Eye was built, the
   * chat head has shown "Not from here" for as long, and the list counts
   * how many have passed in the strip above it. The composer knew none of
   * it. So on a thread 35 hours old the head said the door was shut and the
   * box underneath offered a placeholder, a live Send and no hint — and
   * somebody writes a paragraph into a box that cannot deliver it.
   *
   * That is the worst shape a block can take. A greyed box costs somebody a
   * second; a live box that silently will not send costs them the reply AND
   * the time they spent on it, and the customer never learns anybody wrote.
   *
   * THE SENTENCE IS ABOUT US, NOT ABOUT THEM. Meta stops accepting an API
   * reply 24 hours after the customer's last message. The ACCOUNT is not
   * restricted — somebody can open the Instagram app and answer at hour
   * thirty. `window.fallback` is written that way already; it is used here
   * verbatim rather than re-worded, so the two places cannot drift.
   *
   * NOT `disabled`. A disabled textarea leaves the keyboard, so the reason
   * beside it is unreachable by the one person most likely to need it read
   * aloud. Readonly plus `aria-disabled` keeps it focusable, keeps any
   * draft selectable, and still takes no new text.
   */
  const win = conversation.window;
  const shut = Boolean(win?.applies && win.state === 'closed');

  const box = el('textarea', {
    rows: 1,
    placeholder: shut ? 'Reply in the Instagram app' : placeholder,
  });
  const send = el('button.chatsend', { type: 'button', text: 'Send', disabled: true });

  /*
   * WHAT WAS LEFT UNSENT HERE, PUT BACK.
   *
   * This pane is remounted by everything that touches the conversation —
   * clicking the next one, tagging this one as a partnership, handing it
   * over — and every one of those used to take a half-written reply with
   * it. See drafts.js.
   */
  const key = draftKey({ conversationRefId: conversation.refId });
  const kept = readDraft(key);
  const mark = el('div.draftmark', { hidden: true });

  /*
   * GROWING MUST NOT SWALLOW THE MESSAGE BEING ANSWERED.
   *
   * The box grows with what is in it, to a cap — a fixed three-row box is a
   * third of the thread gone before anybody types. But the pane above it is
   * a scroll port that was already sitting at its bottom, and taking 88px
   * of height from it does not move its scroll position. Measured on a
   * four-line reply: the composer's top rose from 868 to 781 while the last
   * message's bottom stayed at 868, so the customer's most recent message —
   * the one being answered, the whole reason the box is open — slid behind
   * the composer as the reply was typed. At rest it was already 3px under.
   *
   * So the port is re-pinned after every resize, and ONLY if it was at the
   * bottom to begin with. Somebody who has scrolled up to re-read something
   * from Tuesday is reading it on purpose, and yanking them back to the
   * bottom because they started typing would be the same fault in the
   * opposite direction.
   */
  /* 4px, not 0: a port pinned to the bottom is routinely a fraction of a
     pixel off it after a resize, and an exact test reads that as "they have
     scrolled away" on every single keystroke. */
  const AT_BOTTOM = 4;

  /*
   * THE PORT IS A SIBLING, NOT AN ANCESTOR, and the first version of this
   * walked ancestors and found nothing. The pane is `.chatbody` beside
   * `.chatfoot` inside `.chatpane` — measured: `.chatbody.contains(box)`
   * is false, and every ancestor of the box reports 0 scrollable pixels.
   * The one element that did match an ancestor walk was the TEXTAREA
   * itself, which is scrollable and is not the thing being covered.
   *
   * So: climb, and at each level look at the siblings BEFORE us. That finds
   * the message list in the inbox, in a mention and in a story mention
   * without any of them naming a class to this function.
   */
  /*
   * "CAN THIS SCROLL" IS NOT "IS THERE ANYTHING TO SCROLL RIGHT NOW".
   *
   * The first version asked for more than AT_BOTTOM pixels of overflow
   * before it would call something the port — using one threshold for two
   * different questions. A pane resting 3px from its bottom is a pane that
   * IS at the bottom, which is the exact case this exists to handle, and it
   * was being rejected as "not scrollable" for being tidy. Measured: the
   * message list reported 384 against 381 and was skipped every time.
   *
   * The port is whatever declares itself one. Setting scrollTop on a pane
   * with nothing to scroll costs nothing.
   */
  const scrolls = (node) => Boolean(node)
    && node.nodeType === 1
    && /(auto|scroll)/.test(getComputedStyle(node).overflowY);

  const scrollPort = () => {
    for (let node = box; node && node.parentElement; node = node.parentElement) {
      for (let prev = node.previousElementSibling; prev; prev = prev.previousElementSibling) {
        if (scrolls(prev)) return prev;
        /* One level in, for a port wrapped in a positioning div. */
        for (const inner of prev.children) if (scrolls(inner)) return inner;
      }
    }
    return null;
  };

  const fit = () => {
    const port = scrollPort();
    const wasDown = port
      ? port.scrollHeight - port.scrollTop - port.clientHeight <= AT_BOTTOM
      : false;
    box.style.height = 'auto';
    box.style.height = Math.min(box.scrollHeight, COMPOSER_MAX) + 'px';
    send.disabled = !box.value.trim();
    if (port && wasDown) port.scrollTop = port.scrollHeight;
  };

  /*
   * WRITTEN ON A PAUSE, not on every keystroke. Typing is the one moment
   * this box must not be doing anything else, and a serialise-and-store per
   * character is work nobody asked for in the loop that matters most.
   */
  let timer = null;
  const keep = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { writeDraft(key, box.value); }, 400);
  };

  box.oninput = () => { fit(); keep(); };
  /* Flushed on the way out: clicking the next conversation blurs this box
   * and redraws the list, and the list is where an unsent reply is found.
   * A 400ms debounce would have the row drawn before the draft was kept. */
  box.onblur = () => { clearTimeout(timer); writeDraft(key, box.value); };

  /*
   * AND IT SAYS SO. Text appearing in a box nobody typed into is a worse
   * surprise than the loss it prevents — somebody could send last
   * Tuesday's half-sentence believing they had just written it. One line,
   * with the way out of it beside it.
   */
  const forget = () => {
    clearTimeout(timer);
    clearDraft(key);
    mark.hidden = true;
  };
  if (kept) {
    box.value = kept.body;
    const drop = el('button.draftmark-x', { type: 'button', text: 'Discard it' });
    drop.onclick = () => { box.value = ''; fit(); forget(); box.focus(); };
    mount(mark, [el('span', 'Left unsent '), time(kept.at), el('span', ' \u00b7 '), drop]);
    mark.hidden = false;
  }

  /*
   * SEND OPENS THE SAME LAST LOOK AS EVERY OTHER REPLY IN THIS PRODUCT.
   *
   * It did not, and the gap was in the worst possible place. The mention and
   * story panels have asked "why this reply?" in the flow of Send since the
   * note stopped being a separate drawer nobody opened — while the Inbox,
   * where most replies are actually typed, sent the moment you pressed
   * Enter. Identical acts, one of them explained and one of them not,
   * depending on which screen somebody happened to be on.
   *
   * There is no destination to choose for a direct message: it goes to one
   * person and nobody else, and the dialog says so rather than offering a
   * choice that does not exist.
   */
  const handle = who?.handle || conversation.customer?.handle || null;
  const go = async () => {
    const body = box.value.trim();
    if (!body) return;
    const release = heldDown(send);
    const { ok, note: why } = await sendDialog({
      body,
      option: {
        audience: handle ? `${handle}, and nobody else` : 'This person, and nobody else',
        line: 'A direct message. It is not published anywhere and no one else can see it.',
      },
    });
    /* Cancelled: the box, deliberately — somebody who backed out of sending
     * wants the cursor where the words are, not on the button. */
    if (!ok) { release(); box.focus(); return; }
    try {
      await data.inbox.reply(conversation.refId, { body, note: why });
      box.value = '';
      /* Sent is the one thing that makes a draft wrong to keep. Cleared
       * before the redraw, so nothing puts it back. */
      forget();
      fit();
      await onSent(conversation);
    } catch (error) {
      toast(error.message, 'bad');
      release();
    }
  };
  send.onclick = go;
  box.onkeydown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void go(); }
  };

  /* Nothing under the composer. The thread's verbs sit in its header —
   * except the two that are not verbs on the thread at all but ways of
   * filling this box, and belong beside it. */
  const tools = composerTools({
    box,
    context: { conversationRefId: conversation.refId },
    me,
    append: (text) => {
      box.value = box.value.trim() ? `${box.value.trim()}\n\n${text}` : text;
      box.focus();
      fit();
      keep();
    },
    onInsert: () => { fit(); keep(); },
  });
  /* The box is restored at full height rather than at one row: a draft
     drawn as a single line reads as a placeholder. */
  if (kept) queueMicrotask(fit);

  /* The opening scroll belongs to `atBottom()`, which owns the pane. This
     function owns only what typing does to it. */

  if (shut) {
    box.readOnly = true;
    box.setAttribute('aria-disabled', 'true');
    box.classList.add('inactive');
    box.onkeydown = null;
    blockWhen(send, win.fallback);
    for (const control of tools ? [...tools.querySelectorAll('button')] : []) {
      blockWhen(control, win.fallback);
    }

    /*
     * AND IF THEY ALREADY WROTE ONE, IT IS NOT THROWN AWAY.
     *
     * A draft kept from before the window shut is still the reply somebody
     * wants to send — it just has to be sent somewhere else now. Deleting
     * it to tidy the screen would destroy the only copy, so it stays, and
     * the one thing it needs is a way out of here and into the app where
     * it can be pasted.
     */
    const carry = kept || box.value.trim()
      ? button('Copy what you wrote', async () => {
        try {
          await navigator.clipboard.writeText(box.value);
          toast('Copied. Paste it into the Instagram app.', 'good');
        } catch {
          box.select();
          toast('Press copy now \u2014 the text is selected.', 'warn');
        }
      }, 'quiet.sm')
      : null;

    return el('div.chatwrap.shut', [
      mark,
      /*
       * ABOVE THE BOX, NOT INSIDE IT. A reason printed as placeholder text
       * disappears the moment anything is in the box, which is exactly the
       * case where a draft is sitting there and the reason matters most.
       */
      /*
       * TWO LINES, AND NEITHER IS ABOUT HOW THIS WORKS. The heading is the
       * rule, the line under it is the move. What was here before led with
       * "Instagram will not take a reply to this one from here" and then
       * spent three sentences on the API, on what the app does not record,
       * and on what reopens a thread — a paragraph of our plumbing handed
       * to somebody who only needs to know where to type.
       */
      el('div.chatshut', [
        icon('clock', { size: 15, cls: 'chatshut-i' }),
        el('div.chatshut-t', [
          el('b', 'Replies can\u2019t be sent from here after 24 hours.'),
          el('span', 'Please reply in the Instagram app.'),
        ]),
        carry,
      ].filter(Boolean)),
      el('div.chatbox', [tools, box, send].filter(Boolean)),
    ]);
  }

  return el('div.chatwrap', [mark, el('div.chatbox', [tools, box, send].filter(Boolean))]);
}

/**
 * THE VERB NEXT TO THE STATE IT CHANGES. A state printed with no verb beside
 * it is a complaint, not a control.
 */
export function resolveAction(conversation, { onChanged = () => {} } = {}) {
  const open = conversation.status === 'open';
  return button(open ? 'Mark resolved' : 'Reopen', async () => {
    try {
      await data.inbox.setStatus(conversation.refId, open ? 'resolved' : 'open');
      await onChanged(conversation);
    } catch (error) {
      toast(error.message, 'bad');
    }
  }, open ? 'quiet' : '');
}

/**
 * Hand it to somebody, with the note that says why — the same picker and the
 * same optional note as every other handover in the product.
 */
export function handAction(conversation, { canAssign = true, onChanged = () => {} } = {}) {
  if (!canAssign) return null;
  return button(conversation.assignedTo ? 'Hand to\u2026' : 'Assign\u2026', async () => {
    const people = await data.team.employees({});
    if (!people.items.some((person) => person.status === 'active')) {
      toast('Nobody on this account can be handed work right now.', 'warn');
      return;
    }
    const picker = peoplePicker(people.items, conversation.assignedTo?.refId || '');
    /* The same pair as every other handover in the product — see
     * `handleActions`, where the reasoning for asking both at once is. */
    const { items: bands } = await priorityBands();
    const was = conversation.priority || 'P2';
    const band = priorityPicker(bands, was);
    const why = noteBox({ placeholder: 'Anything they should know before they pick it up?' });
    const ok = await confirmDialog({
      title: conversation.assignedTo
        ? `Hand over from ${conversation.assignedTo.name}`
        : 'Give this conversation to somebody',
      body: [
        'Whoever holds it sees it under their own name on Workload. Nothing is sent to the customer.',
        picker,
        el('p.hint', 'And where it sits in their queue:'),
        band,
        why,
      ],
      confirmText: 'Hand it over',
      cancelText: 'Not yet',
      tone: '',
    });
    if (!ok) return;
    try {
      const next = await data.inbox.assign(conversation.refId, picker.value, {
        note: why.value,
        priority: band.value === was ? null : band.value,
      });
      toast(next.assignedTo
        ? `Handed to ${next.assignedTo.name}${band.value === was ? '' : ` at ${band.value}`}.`
        : 'Nobody has it now.');
      await onChanged(conversation);
    } catch (error) {
      toast(error.message, 'bad');
    }
  }, 'quiet');
}

/**
 * THE SAME ACT ON A THREAD, as a button rather than a menu entry, because
 * the thread header is a row of buttons and has no menu to hang it off.
 *
 * It writes through `interactions.setPriority`, which is the one write path
 * every interaction shares. A DM thread keeps its past in `priorityLog` and
 * a tag keeps its in `history`; which of the two a ref is belongs to the
 * data layer, and a button that had to know would be the second place that
 * decision lived.
 */
export function priorityButton(conversation, { canAssign = true, onChanged = () => {} } = {}) {
  if (!canAssign) return null;
  const now = conversation.priority || 'P2';
  return button(now === 'P2' ? 'Priority\u2026' : `Priority \u00b7 ${now}`, async () => {
    const { items } = await priorityBands();
    const picker = priorityPicker(items, now);
    const why = noteBox({ placeholder: 'Why now? The next person reads this.' });
    const ok = await confirmDialog({
      title: 'How urgent is this conversation?',
      body: [
        'This is a judgement, not a reading \u2014 it changes the order everybody '
        + 'works in and it is recorded under your name. Nothing is sent to the customer.',
        picker,
        why,
      ],
      confirmText: 'Set it',
      cancelText: 'Leave it',
      tone: '',
    });
    if (!ok) return;
    if (picker.value === now) { toast(`Already ${now}.`); return; }
    try {
      await data.interactions.setPriority(conversation.refId, picker.value, { note: why.value });
      toast(`Now ${picker.value}.`);
      await onChanged(conversation);
    } catch (error) {
      toast(error.message, 'bad');
    }
  }, 'quiet');
}
