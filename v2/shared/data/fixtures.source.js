/**
 * The repository, answered from fixtures.
 *
 * Every method returns what the API returns — a `{ data, meta }` envelope's
 * `data` for a single thing, and `{ items, pagination }` for a list — after a
 * small delay, because a screen that never sees a pending state is a screen
 * whose loading and empty cases are untested until the day they are real.
 *
 * Writes mutate the in-memory copy so a flow can be walked end to end
 * (change a setting, see it on the next screen). Nothing persists past a
 * reload, which is correct: a prototype that remembers is a prototype people
 * start to trust.
 */

import * as F from './fixtures.js';
import { CONFIG } from '../config.js';
import { narrow } from '../asrole.js';

const LATENCY_MS = 180;
const PAGE = 20;
const OFFBOARD_WINDOW_MS = CONFIG.channelOffboardHours * 60 * 60 * 1000;
const MIN_PASSWORD = CONFIG.minPasswordLength;
/* Past a dozen rules nobody reads any of them, which is the failure mode
 * every alerting product dies of. Bounded here rather than in the UI so the
 * API tells the same story. */
const ALERT_RULE_LIMIT = 12;
const MAX_ADDRESS_LINES = 6;
const MAX_TERM = 60;
/* Three ways to read the same typed words, narrowest first. A watched term
 * carries one of them; the screen makes the business pick when the words are
 * ambiguous and never asks when they are not. */
const MATCHES = ['phrase', 'all', 'any'];
/* How a term matches, in the words the screen uses for it — the log says
 * what somebody chose, not the key it was stored under. */
const MATCH_WORD = {
  phrase: 'as a phrase',
  all: 'all of these words',
  any: 'any of these words',
};
const MAX_TERM_WORDS = 6;
const MAX_BULK = 200;

/*
 * HOW MUCH OF ONE PERSON'S HISTORY AN ANSWER CARRIES.
 *
 * `people.profile` handed back every tag, every comment, every story, every
 * post of theirs we were named on, and every line of the pooled trail — and
 * the page drew all of it. On this account's fixtures that is a dozen rows.
 * On a listings account two years in it is hundreds of cards and a thousand
 * trail lines, built into the DOM before anything is on screen, and the
 * person page is the one surface somebody opens FROM something urgent.
 *
 * Twelve is the first answer and more is asked for. `_MAX` is the ceiling
 * on what one request may ask for, enforced here rather than in the view,
 * because a bound a caller can lift is not a bound.
 */
const PERSON_LIST = 12;
const PERSON_LIST_MAX = 240;

/* --- watched terms -------------------------------------------------------- */

/** One shape for the word-splitting, so preview and watch can never disagree. */
function termWords(term) {
  return String(term ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * Put a paused term back to work.
 *
 * NOTHING WAS COUNTED WHILE IT SLEPT, so the live count goes back to null and
 * the row reads "watching from today" — the same honest state a brand-new term
 * is in. What it reached last time is kept, dated, beside it.
 */
function restart(row) {
  if (row.count !== null) {
    row.lastCount = row.count;
    row.lastCountedAt = row.pausedAt ?? row.removedAt ?? new Date().toISOString();
  }
  row.state = 'watching';
  row.count = null;
  row.previous = null;
  row.pausedAt = null;
  row.pausedBy = null;
  /* Cleared too, so a term that comes back from the removed list does not
   * keep saying who took it off. */
  row.removedAt = null;
  row.removedBy = null;
}

/** The signed-in person's name, for the "who did this" fields. */
function meRefName() {
  return F.ME.enterprise.person.name;
}

/* ═══════════════════════════════════════════════════════════════════════════
   THE WATCHLIST CHART — ranges, windows, and a curve that does not reshuffle
   ═══════════════════════════════════════════════════════════════════════════ */

/* The ranges the screen offers, in days. `custom` is not here because its
   span comes from the two dates rather than from a name. */
const WATCH_RANGES = {
  week: { days: 7, label: 'Week' },
  month: { days: 30, label: 'Month' },
  year: { days: 365, label: 'Year' },
};
/* A ceiling on a custom range, so a typo in a year field cannot ask for
   forty thousand buckets and hang the screen drawing them. */
const MAX_RANGE_DAYS = 1100;

/*
 * ONE TIMEZONE, ALL THE WAY THROUGH, AND IT IS THE READER'S.
 *
 * `new Date('2026-11-01')` is parsed as UTC midnight and `toISOString()`
 * prints UTC, while `setHours(0,0,0,0)` and `getDate()` are local. Mixing
 * them moves a date by a day in every timezone west of Greenwich — and it
 * does it silently, so the chart asked for November and drew from the 31st
 * of October, every bucket landed one day off the window it was supposed to
 * be inside, and a week that should have summed to 140 summed to 111.
 *
 * So a day here is a LOCAL day from end to end: parsed local, formatted
 * local. A business reads "this week" as its own week.
 */
const startOfDay = (at) => {
  const d = typeof at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(at)
    ? new Date(Number(at.slice(0, 4)), Number(at.slice(5, 7)) - 1, Number(at.slice(8, 10)))
    : new Date(at);
  d.setHours(0, 0, 0, 0);
  return d;
};
const addDays = (at, n) => {
  const d = startOfDay(at);
  d.setDate(d.getDate() + n);
  return d;
};
const iso = (at) => {
  const d = startOfDay(at);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/**
 * WHEN A WORD WAS ACTUALLY BEING COUNTED.
 *
 * `from` is when it was added; `to` is null while it is still running and
 * the moment it stopped otherwise. A word that came back from the paused
 * list has had its `pausedAt` cleared by `restart`, which is correct for the
 * row and means this cannot see the gap — the fixture draws one unbroken
 * stretch where a real backend would draw two. The history dialog is where
 * the gap is honest, and it says so there.
 */
function liveWindow(row) {
  const stopped = row.state === 'paused' ? row.pausedAt
    : row.state === 'removed' ? (row.removedAt ?? row.pausedAt)
    : null;
  return { from: startOfDay(row.addedAt), to: stopped ? startOfDay(stopped) : null };
}

/**
 * A SMALL DETERMINISTIC HASH, so a term draws the same curve forever.
 *
 * `Math.random` would reshuffle every line on every reload, which teaches
 * somebody that the shape carries no information — and the shape is the only
 * reason to draw a chart rather than print the totals.
 */
function wiggle(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  /* 0..1, and the shift keeps the sign bit out of it. */
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * SEVEN DAYS THAT SUM TO THE WEEK, WITHOUT A SPIKE ON THE LAST ONE.
 *
 * The first cut gave six days their share and handed the seventh whatever
 * rounding was left. It summed correctly and drew a lie: the leftover is
 * biggest on the biggest term, so every line on the chart jumped on its
 * most recent day and the screen said everything was rising today.
 *
 * So the shares are scaled to the total and the leftover UNITS are handed
 * out by largest fractional part — the standard apportionment, which puts
 * each spare mention on the day that came closest to earning it. The sum is
 * still exact to the unit; nothing lands anywhere the shape did not already
 * point.
 *
 * DAYS THE WORD WAS NOT BEING COUNTED ARE NOT IN THE DIVISION. A term added
 * on Thursday reached its number across four days, not seven, so its four
 * days carry all of it. Spreading it over seven would draw three days of
 * counting that never happened, and leave the chart summing to less than
 * the row prints — which is the chart and the list disagreeing in public.
 */
function weekShape(row, back, weekly, anchorAt, live) {
  const out = new Array(7).fill(null);
  /*
   * A RECORDED WEEK IS NOT APPORTIONED.
   *
   * Everything below this is how a week is SHAPED when nothing wrote the
   * days down — a deterministic spread that sums to the right total. A
   * topic did write them down: `spark` in eye.js is the seven real daily
   * counts, and `moments.series` and the moment page's own chart already
   * draw them. Letting the apportioner invent a different shape for the
   * same seven days would put two different weeks on two screens one click
   * apart, both summing to 140 and neither matching the other.
   *
   * So where the row carries the week, the week wins. `spark` is oldest
   * first across WEEK; `out` is indexed by days BACK from the anchor, so
   * the two run in opposite directions and the flip is the whole mapping.
   */
  if (back === 0 && Array.isArray(row.spark) && row.spark.length === 7) {
    for (let i = 0; i < 7; i += 1) {
      const day = addDays(anchorAt, -i);
      if (day < live.from) continue;
      if (live.to && day > live.to) continue;
      out[i] = row.spark[6 - i];
    }
    return out;
  }
  const raw = [];
  for (let i = 0; i < 7; i += 1) {
    const day = addDays(anchorAt, -i);
    if (day < live.from) continue;
    if (live.to && day > live.to) continue;
    raw.push([i, 0.6 + wiggle(`${row.key}:${back}:${i}`) * 0.8]);
  }
  if (!raw.length) return out;
  const weight = raw.reduce((sum, [, k]) => sum + k, 0);
  let given = 0;
  const parts = raw.map(([i, k]) => {
    const exact = (weekly * k) / weight;
    const whole = Math.floor(exact);
    given += whole;
    out[i] = whole;
    return { i, frac: exact - whole };
  });
  /* The leftover units, to the days that came closest to earning them. A
     stable tiebreak on the index keeps the curve identical across reloads. */
  parts.sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let n = 0; n < weekly - given; n += 1) out[parts[n % parts.length].i] += 1;
  return out;
}

/**
 * ONE BUCKET OF ONE TERM.
 *
 * The two windows the list already prints are exact and everything older is
 * a drift around the term's own rate — see `watchSeries` for why that split
 * is the whole design rather than a shortcut.
 */
function bucketCount(row, bucket, live, grain) {
  const at = startOfDay(bucket.at);
  const until = startOfDay(bucket.to);
  /* Not being counted yet, or not any more. A bucket that straddles the
     start or the stop still counts: a word running three days of a week was
     running that week. */
  if (until < live.from) return null;
  if (live.to && at > live.to) return null;

  const today = startOfDay(new Date());
  const anchorAt = live.to ?? today;
  /* Which seven-day window back from the last counted day this bucket falls
     in: 0 is "the week the row's `count` is about", 1 is `previous`. */
  const back = Math.floor((anchorAt - until) / 86400000 / 7);
  const thisWeek = row.count ?? row.lastCount;
  const weekly = back === 0 ? thisWeek
    : back === 1 ? (row.previous ?? thisWeek)
    : null;

  const days = grain === 'week'
    ? Math.round((until - at) / 86400000) + 1
    : 1;

  if (weekly !== null && weekly !== undefined) {
    if (grain === 'week') return weekly;
    const offset = Math.round((anchorAt - until) / 86400000) % 7;
    return weekShape(row, back, weekly, anchorAt, live)[offset];
  }

  /* Older than both recorded windows: a drift around the term's rate, which
     is shape and not record. */
  const base = (thisWeek ?? 7) / 7;
  const drift = 0.45 + wiggle(`${row.key}:${bucket.at}`) * 1.1;
  return Math.max(0, Math.round(base * drift * days));
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  ONE WINDOW, ONE SET OF BUCKETS, EVERY COUNTABLE THING ON THE SCREEN.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * This was inside `watchSeries` and served one list. Signals now draws ONE
 * list holding two kinds of row — the topics the Eye found and the words
 * somebody typed in — over a range the reader picks, and the chart above it
 * draws the same rows over the same range. Three surfaces, one window: the
 * chart, the list and the sort can no longer be computed from three
 * different sets of days, which is the only way they can disagree.
 */
function rangeWindow({ from = null, to = null, range = 'week' } = {}) {
  const span = WATCH_RANGES[range];
  if (!span && range !== 'custom') {
    throw new FixtureError('VALIDATION_FAILED', 'Pick a range this screen offers.', 422);
  }
  const end = startOfDay(to ?? new Date());
  const start = range === 'custom'
    ? startOfDay(from ?? addDays(end, -29))
    : addDays(end, -(span.days - 1));
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new FixtureError('VALIDATION_FAILED', 'That is not a date range.', 422);
  }
  if (start > end) {
    throw new FixtureError('VALIDATION_FAILED', 'The range starts after it ends.', 422);
  }
  const days = Math.round((end - start) / 86400000) + 1;
  if (days > MAX_RANGE_DAYS) {
    throw new FixtureError('VALIDATION_FAILED',
      `A range can be at most ${MAX_RANGE_DAYS} days.`, 422);
  }
  /*
   * THE BUCKET FOLLOWS THE RANGE, because 365 points across 900px is four
   * pixels a point and eleven lines of noise. A year is read in weeks and a
   * week is read in days, and the axis says which.
   */
  const grain = days > 92 ? 'week' : 'day';
  const buckets = [];
  for (let at = new Date(start); at <= end; at = addDays(at, grain === 'week' ? 7 : 1)) {
    const last = grain === 'week' ? addDays(at, 6) : at;
    buckets.push({ at: iso(at), to: iso(last > end ? end : last) });
  }
  return { range, grain, start, end, days, buckets };
}

/** One countable row across one window. `days` is how many buckets it was
 *  actually being counted in, which is what says whether it belongs here. */
function countedLine(row, win) {
  const live = liveWindow(row);
  const points = win.buckets.map((bucket) => bucketCount(row, bucket, live, win.grain));
  const counted = points.filter((n) => n !== null);
  return {
    live,
    points,
    total: counted.reduce((sum, n) => sum + n, 0),
    days: counted.length,
  };
}

/**
 * A COMPOSITION, RESCALED TO A DIFFERENT WINDOW, WITHOUT LOSING A UNIT.
 *
 * `mood` and `made` are recorded for ONE week. A reader asking for a year
 * gets a year's count, and printing that week's four mood numbers under it
 * would be a breakdown that does not add up to the number above it. So the
 * parts are scaled to the window's own total and the leftover UNITS are
 * handed out by largest fractional part — the same apportionment `weekShape`
 * uses, and for the same reason: the sum stays exact and nothing lands
 * anywhere the proportions did not already point.
 *
 * IT IS A PROPORTION, NOT A RECORD, and the screen says so. A real backend
 * keeps the split per day and never has to do this.
 */
function apportion(parts, wanted) {
  const keys = Object.keys(parts);
  const from = keys.reduce((sum, k) => sum + (parts[k] || 0), 0);
  const out = {};
  if (!from || !wanted) {
    for (const k of keys) out[k] = 0;
    return out;
  }
  let given = 0;
  const fracs = keys.map((k) => {
    const exact = ((parts[k] || 0) * wanted) / from;
    const whole = Math.floor(exact);
    out[k] = whole;
    given += whole;
    return { k, frac: exact - whole };
  });
  fracs.sort((a, b) => b.frac - a.frac || a.k.localeCompare(b.k));
  for (let n = 0; n < wanted - given; n += 1) out[fracs[n % fracs.length].k] += 1;
  return out;
}

/**
 * ══════════════════════════════════════════════════════════════════════════
 *  ONE BAR PER BUCKET, SPLIT THE WAY THE WHOLE IS SPLIT.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * A finding's page used to draw its window as plain columns in one colour.
 * That answers "how much" and nothing else, and on these two pages "how
 * much" is the question the reader arrived already knowing the answer to —
 * the list they came from printed it. What the page is for is the shape
 * UNDERNEATH it: a week that doubled because people are delighted and a
 * week that doubled because people are furious are the same seven columns
 * in one colour, and they are not the same week.
 *
 * THE SPLIT IS THE WHOLE'S SPLIT, NOT A PER-DAY READING. These fixtures
 * hold one mood breakdown per finding and one count per day; a real backend
 * reads every interaction and knows which day each landed on. Until it
 * does, apportioning each bucket by the overall proportions is the only
 * thing that is not an invention — it says "this is what the mix looks
 * like", which is true, rather than putting a Tuesday spike of anger on a
 * day nothing was recorded about.
 *
 * `apportion` is largest-remainder, so every bar's segments add up to the
 * bar EXACTLY. A stack whose parts sum to something other than the column
 * it is drawn in is a chart that cannot be read against the figure above
 * it, and that is the whole point of putting them on one page.
 *
 * A NULL BUCKET STAYS NULL. Nobody was counting; there is no mix to split.
 */
function moodBuckets(mood, points, days) {
  return points.map((value, i) => {
    if (value === null || value === undefined) return null;
    return { day: days[i] ?? null, ...apportion({ ...mood }, value) };
  });
}

/**
 * REACH DOES NOT SCALE WITH VOLUME, because it counts accounts and not
 * interactions. Twice as long a window is not twice as many people: it is
 * mostly the SAME people saying more. A linear scale would have a year's
 * reach at fifty-two times a week's, which for this business is more
 * followers than Instagram has.
 *
 * So it grows sub-linearly. The exponent is a modelling choice and nothing
 * else — it is here, named, with this comment on it, rather than inlined as
 * a bare `** 0.72` somebody would later read as a measurement. A real
 * backend counts distinct accounts and deletes this.
 */
const REACH_OVERLAP = 0.72;

/**
 * WHAT WAS DONE TO THE WATCHLIST, AND BY WHOM.
 *
 * The rows already recorded who added a term and who stopped it; what they
 * could not record is the SEQUENCE — "we watched this, paused it in January,
 * started again in November" is three facts and a row has one slot for each
 * kind. A business arguing about why a word stopped being counted is asking
 * about the sequence, and the audit log has it mixed in with everything else
 * the product ever did.
 *
 * NO TIMESTAMP IS INVENTED. Every seeded entry is filed at a time the row
 * already carries — `addedAt`, `pausedAt`, `removedAt` — and a term that was
 * paused and resumed before this existed has no entry for it, because
 * nothing wrote one down. A plausible date would be a lie that reads
 * exactly like a record.
 */
function seedWatchHistory(rows) {
  const trail = [];
  for (const row of rows) {
    const on = `\u201c${row.term}\u201d`;
    /* THE KEY, NOT THE WORD, because the word is what people change. An
       entry found by matching its printed `on` would come apart the first
       time a term is retyped with different punctuation, and quietly: the
       trail would simply be short. */
    const key = row.key;
    trail.push({
      at: row.addedAt, by: row.addedBy, what: 'watched', on, key,
      to: MATCH_WORD[row.match] ?? row.match,
    });
    if (row.pausedAt) trail.push({ at: row.pausedAt, by: row.pausedBy ?? 'somebody', what: 'paused', on, key });
    if (row.removedAt) trail.push({ at: row.removedAt, by: row.removedBy ?? 'somebody', what: 'shelved', on, key });
  }
  return trail.sort((a, b) => new Date(a.at) - new Date(b.at));
}

/**
 * One entry, written at the moment the change is made.
 *
 * The audit log keeps its own line for these and keeps it: that is the
 * record of what the PRODUCT did, read by somebody asking what happened on
 * this account. This is the record of what the LIST did, read by somebody
 * asking why a word is or is not being counted. Same events, two questions,
 * and merging them is how the second one becomes unanswerable.
 */
function rememberWatch(row, what, extra = {}) {
  state.watchHistory.push({
    at: new Date().toISOString(),
    by: meRefName(),
    what,
    on: `\u201c${row.term}\u201d`,
    key: row.key,
    ...extra,
  });
}

/**
 * How many this would have caught in the last seven days.
 *
 * THE REAL ONE COUNTS THE INDEX. This stands in for it, and has two jobs a
 * random number could not do. It has to be STABLE — the same word gives the
 * same answer on every keystroke, or the preview flickers while you type —
 * and it has to sit in the SAME SCALE as the counts already on this screen,
 * so a preview reading 3 never appears above a row reading 140.
 */
function termWeight(word) {
  let hash = 0;
  for (const ch of word) hash = (hash * 31 + ch.charCodeAt(0)) % 9973;
  return 6 + (hash % 170);
}

/**
 * The three counts, and they are MONOTONIC BY CONSTRUCTION: an exact phrase
 * can never catch more than all-the-words, which can never catch more than
 * any-of-them. A preview where "exact phrase" outnumbers "any word" is a
 * preview nobody can reason about, so the shape is built rather than hoped
 * for.
 */
function estimateTerm(words, anchor) {
  if (!words.length) return { phrase: 0, all: 0, any: 0 };
  const each = words.map(termWeight);
  if (words.length === 1) {
    const only = anchor ?? each[0];
    return { phrase: only, all: only, any: only };
  }
  const phrase = anchor ?? Math.max(1, Math.round(Math.min(...each) * 0.45));
  const all = Math.max(phrase + 1, Math.round(phrase / 0.45));
  /* STRICTLY WIDER, not merely not-narrower. Clamping `any` to `all` let the
   * two read the same number, and a chooser whose options carry identical
   * counts tells the business the choice does not matter \u2014 which is the one
   * thing it is there to deny. */
  const any = Math.max(all + 1, Math.round(all * 1.6), each.reduce((sum, n) => sum + n, 0));
  return { phrase, all, any };
}

/**
 * ONE LIST OF LINKS, NOT A FIELD AND A LIST.
 *
 * A partnership used to carry `conversationRefId`: the single thread it came
 * out of. Now that an agent can tag a mention, a story mention, a comment or
 * a DM into the pipeline from wherever they are standing, there is a second
 * way for a partnership to be attached to something — and two places
 * recording the same relationship is two places that can disagree about it.
 *
 * So the seed keeps writing `conversationRefId`, because it is the readable
 * way to say it in a fixture, and this folds it into `sources` the moment
 * state is built. `list()` hands the field back DERIVED from the first
 * conversation in that list, so the screen's "Read the conversation" link
 * cannot outlive the link it is drawn from.
 *
 * `createdFrom` is what makes removal honest later: a partnership that
 * exists ONLY because somebody tagged a mention can be taken away again by
 * untagging it, and one that arrived as an offer cannot — there is a value
 * and an owner on it that the untag was never asking to throw away.
 */
function seedPartnership(row) {
  const { conversationRefId, ...rest } = row;
  return {
    ...rest,
    /* Both sides of the deal, always present so no screen has to tell a
     * partnership recorded before this existed from one nobody has asked
     * about yet. See OFFER_KINDS for why the worth is not the offer. */
    offerKind: rest.offerKind ?? null,
    offerAmount: rest.offerAmount ?? null,
    offerTerms: rest.offerTerms ?? null,
    createdFrom: 'inbound',
    completedAt: rest.completedAt ?? null,
    completedBy: rest.completedBy ?? null,
    completedFrom: rest.completedFrom ?? null,
    sources: conversationRefId
      ? [{ kind: 'conversation', refId: conversationRefId, at: rest.receivedAt, by: null }]
      : [],
    history: seedDealHistory(rest, conversationRefId),
  };
}

/**
 * THE TRAIL FOR A PARTNERSHIP — how this deal got to where it is.
 *
 * The board answers "what stage is it in" and the card answers "what is it
 * worth". Neither answers the question somebody asks when they disagree
 * with either: who put that figure on it, was it their number or ours, who
 * moved it to Agreed, and when did anybody last touch it. On a screen whose
 * whole subject is money somebody will be held to, that is the question.
 *
 * SEEDED FROM THE ROW, for the reason `seedHistory` gives at length: one
 * past, not two. The fields on the row are a cache of this list's last
 * entry, and a trail computed from anywhere else is a second source of
 * truth that can contradict the first.
 *
 * NO TIMES ARE INVENTED. A fixture row records when the offer arrived and
 * when it completed, and nothing else — not when somebody took it, not when
 * the figure was put on. Those entries are filed at `receivedAt` and say
 * who, not when, because a plausible-looking timestamp nobody recorded is
 * worse than an honest absence on a record people are meant to trust.
 */
function seedDealHistory(row, conversationRefId) {
  const at = row.receivedAt;
  const trail = [{ at, what: 'arrived', by: null }];

  if (conversationRefId) {
    trail.push({ at, what: 'linked', by: null, to: 'the conversation it came in on' });
  }
  if (row.offerKind) {
    trail.push({ at, what: 'offered', by: null, to: offerLine(row), reason: row.offerTerms || null });
  }
  if (row.value !== null && row.value !== undefined) {
    trail.push({
      at,
      what: 'valued',
      by: null,
      to: `${row.valueEstimated ? 'our estimate ~' : ''}${logMoney(row.value)}`,
      reason: row.valueNote || null,
    });
  }
  if (row.owner) trail.push({ at, what: 'assigned', by: null, to: row.owner.name });
  if (row.completedAt) {
    trail.push({
      at: row.completedAt,
      what: 'completed',
      by: row.completedBy ?? null,
      to: stageLabel(row.stage),
      reason: row.completedFrom ? `from ${stageLabel(row.completedFrom)}` : null,
    });
  }
  return trail;
}

/**
 * ONE WRITE, ONE ENTRY, ONE AUDIT LINE.
 *
 * The partnership mutators each called `recordAudit` by hand, which put the
 * act in the activity log and nowhere else — so the log knew the figure had
 * changed and the partnership itself did not. This does both from one call,
 * the way `remember` does for an interaction, so the two cannot disagree
 * about what happened or go out of step when a sixth mutator is added.
 */
function rememberDeal(row, entry, audit) {
  (row.history ||= []).push({
    at: new Date().toISOString(),
    by: F.ME.enterprise.person.name,
    ...entry,
  });
  recordAudit(audit.title, row.handle, {
    kind: 'pipeline',
    detail: audit.detail ?? null,
    note: entry.note ?? null,
    link: '/app/partnerships.html',
  });
}

/**
 * ANYTHING A PIN CAN POINT AT, found by its id alone.
 *
 * The id carries the kind, which is why one argument is enough: a pin does
 * not have to record what it pinned, so it cannot record it WRONGLY and
 * cannot go stale when something is reclassified. What comes back is the
 * live row, so a pinned list shows what the thing says NOW \u2014 not what it
 * said the day somebody flagged it.
 */
/*
 * THE KINDS A STAR CAN BE ON, as keys and nothing else.
 *
 * Keys here, labels on the screen. “Stories” and “Direct messages” are copy
 * — they already exist once, as the heading of the section they name — and a
 * second copy in the data layer is two places to change a word and one of
 * them to forget. What the layer owns is which keys are real, so a `?of=`
 * somebody typed is refused rather than quietly returning nothing.
 *
 * `gone` is in the list because it is a section of this screen like any
 * other: a star whose target has been deleted is still a star, and “show me
 * only the ones that broke” is a question somebody clearing up will ask.
 */
const STAR_KINDS = ['story mention', 'mention', 'comment', 'conversation', 'gone'];

function findStarrable(refId) {
  const conversation = state.conversations.find((c) => c.refId === refId)
    ?? state.eyeConversations.find((c) => c.refId === refId);
  if (conversation) {
    return {
      of: 'conversation', item: conversation,
      handle: conversation.customer?.handle ?? null,
      what: conversation.topic?.subject ?? conversation.subject ?? null,
      at: conversation.lastMessageAt ?? conversation.at ?? null,
      href: `/app/inbox.html?c=${refId}`,
    };
  }

  const mention = state.mentions.find((m) => m.refId === refId);
  if (mention) {
    return {
      of: 'mention', item: mention, handle: mention.handle,
      what: mention.caption ?? null, at: mention.at,
      href: `/app/mentions.html?i=${refId}`,
    };
  }

  const story = state.storyMentions.find((m) => m.refId === refId);
  if (story) {
    return {
      of: 'story mention', item: story, handle: story.handle,
      what: story.caption ?? null, at: story.at,
      href: `/app/story-mentions.html?i=${refId}`,
    };
  }

  for (const [postRefId, comments] of Object.entries(state.postComments)) {
    const comment = comments.find((c) => c.refId === refId);
    if (comment) {
      return {
        of: 'comment', item: comment, handle: comment.handle,
        what: comment.body ?? null, at: comment.at,
        /* Both halves: the comment is only readable inside the section it
         * sits in, and the section is only reachable through its post. */
        href: `/app/posts.html?p=${postRefId}&c=${refId}`,
      };
    }
  }

  return null;
}

/** One conversation, from whichever list holds it. */
const findConversation = (refId) =>
  state.conversations.find((c) => c.refId === refId)
  ?? state.eyeConversations.find((c) => c.refId === refId)
  ?? null;

/*
 * Inbox sorts. `waiting` is oldest-first on purpose — the only list where
 * ascending is the useful direction, because the thing that has waited
 * longest is the thing most likely to have been forgotten.
 */
const INBOX_SORTS = {
  reach: (a, b) => (b.customer?.followerCount ?? 0) - (a.customer?.followerCount ?? 0),
  /*
   * SOONEST TO BE UNANSWERABLE FIRST, and the ones already past it last
   * rather than first — a closed window is a loss to review, not work to do,
   * and putting it at the top of a queue wastes the hour somebody has.
   */
  window: (a, b) => {
    const rank = (c) => (c.window?.state === 'closed' ? 2 : c.window?.applies ? 0 : 1);
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    return (a.window?.hoursLeft ?? Infinity) - (b.window?.hoursLeft ?? Infinity);
  },
  newest: (a, b) => new Date(b.lastMessageAt ?? 0) - new Date(a.lastMessageAt ?? 0),
  waiting: (a, b) => new Date(a.waitingSince ?? a.lastMessageAt ?? 0) - new Date(b.waitingSince ?? b.lastMessageAt ?? 0),
  /*
   * P0 FIRST, THEN THE LONGEST WAIT INSIDE EACH BAND.
   *
   * Not reach inside the band, even though reach is this screen's default
   * and its argument. Reach answers "which of these matters most", and
   * somebody who has already sorted by priority has ANSWERED that question
   * by hand — re-asking it inside each band overrules them with the
   * machine's opinion. Within a band the only remaining question is which
   * has been left longest, which is the one this list can answer.
   */
  urgent: (a, b) => (PRIORITY_RANK[priorityOf(a)] - PRIORITY_RANK[priorityOf(b)])
    || (new Date(a.waitingSince ?? a.lastMessageAt ?? 0) - new Date(b.waitingSince ?? b.lastMessageAt ?? 0)),
};

/** How far above its own baseline a signal is running. */
const lift = (signal) => (signal.previous > 0 ? signal.count / signal.previous : signal.count);

/** The week's moods added up, for the brief's one bar. */
const totalMood = () =>
  F.MOOD_BY_DAY.reduce(
    (sum, day) => ({
      happy: sum.happy + day.happy,
      neutral: sum.neutral + day.neutral,
      unhappy: sum.unhappy + day.unhappy,
      unclear: sum.unclear + day.unclear,
    }),
    { happy: 0, neutral: 0, unhappy: 0, unclear: 0 },
  );

/*
 * The sorts a list offers, in one place. `reach` leads because it is the
 * product's argument: a sample ordered by time buries the account whose
 * opinion travels furthest under forty people saying good morning.
 */
/**
 * The combined following of the PEOPLE in a set of conversations, counted
 * once each.
 *
 * A FOLLOWER COUNT BELONGS TO A PERSON, NOT TO A CONVERSATION. Summing it per
 * conversation adds somebody's whole following again every time they write,
 * so one customer with three open mentions contributed her 184,000 three
 * times and the tile said 3.6M where the people behind it reach 3.1M. Over by
 * 17% here, and over by more the busier the week is — which is exactly
 * backwards, because the figure inflates fastest when the queue is worst and
 * somebody is actually leaning on it.
 *
 * Nothing on these screens ever wanted the other sum. Every sentence that
 * prints one of these numbers says "between them" or "behind the people
 * waiting", and the inbox header goes as far as promising "counted once
 * each" in the copy while the arithmetic underneath it did not.
 *
 * IDENTITY IS refId, FALLING BACK TO handle. refId is null for everyone we
 * hold no record of, and four of the thirty open conversations are strangers
 * with a handle and nothing else. A row with NEITHER is its own person: we
 * cannot show it is anybody already counted, and quietly merging strangers
 * would understate in the same breath as the old bug overstated.
 *
 * The handle half of that is DEFENSIVE AND CURRENTLY UNEXERCISED, and
 * `reachonce.probe.html` says so on every run rather than letting a green
 * tick imply otherwise. It only changes an answer when one stranger writes
 * twice; none does today, so dropping it leaves every assertion green. It
 * stays because two open mentions from the same handle are one person
 * however little we know about them, and the fixtures are a sample of a
 * world where strangers do write twice.
 *
 * Unknown reach still sums as nought, as everywhere else, and the screens
 * that print it still have to say the figure is a floor (see
 * `peopleSummary`). This changes who is counted, not what unknown means.
 */
function reachOfPeople(rows, personOf = (row) => row.customer) {
  const seen = new Set();
  let total = 0;
  for (const row of rows) {
    const who = personOf(row);
    const id = who?.refId ?? who?.handle ?? null;
    if (id !== null) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    total += who?.followerCount ?? 0;
  }
  return total;
}

/**
 * The window, summarised.
 *
 * Recomputed on every call rather than read off a stored field, because the
 * only thing that changes it is the clock. A cached "closing soon" is wrong
 * within the hour and wrong in the direction that loses somebody a reply.
 */
function windowSummary() {
  const rows = state.eyeConversations.map((c) => ({ c, w: F.windowFor(c) }));
  const closing = rows.filter((r) => r.w.state === 'closing');
  const closed = rows.filter((r) => r.w.state === 'closed');
  const reach = (list) => reachOfPeople(list, (row) => row.c.customer);
  return {
    closingCount: closing.length,
    closingReach: reach(closing),
    /* The soonest one, because "2 closing" is a fact and "2.2M, soonest in
     * two hours" is a decision. */
    soonestHours: closing.length ? Math.min(...closing.map((r) => r.w.hoursLeft)) : null,
    closedCount: closed.length,
    closedReach: reach(closed),
    dmHours: F.WINDOW.dmHours,
  };
}

/**
 * Who is actually waiting on us, and for how long.
 *
 * THIS IS THE SERVICE CLOCK, AND IT IS NOT META'S CLOCK. The 24-hour API
 * window is a limit on what WE may send; it is ours, not the customer's, and
 * a product that leads with it is showing somebody our plumbing and calling
 * it their deadline. A person who messaged a brand two days ago has been
 * waiting two days whatever any API permits, and that is the fact worth the
 * top of a screen.
 *
 * `overdue` is a day without an answer. Not a platform rule — the point most
 * people stop expecting one.
 */
function waitingSummary() {
  const rows = state.eyeConversations.filter(
    (c) => c.status === 'open' && (c.waitingSince || c.lastMessageAt));
  const hoursWaiting = (c) =>
    (Date.now() - new Date(c.waitingSince ?? c.lastMessageAt).getTime()) / 3600000;
  const reach = (list) => reachOfPeople(list);
  const overdue = rows.filter((c) => hoursWaiting(c) >= CONFIG.service.overdueHours);
  return {
    count: rows.length,
    reach: reach(rows),
    longestHours: rows.length ? Math.max(...rows.map(hoursWaiting)) : null,
    overdueCount: overdue.length,
    overdueReach: reach(overdue),
    overdueHours: CONFIG.service.overdueHours,
    expectWithinHour: CONFIG.service.expectWithinHourShare,
  };
}

/** Threads with nobody's name on them — not unanswered, UNOWNED. */
function unowned() {
  const rows = state.eyeConversations.filter(
    (c) => !c.assignedTo && c.status === 'open' && c.lane !== 'praise' && c.lane !== 'abuse');
  return {
    count: rows.length,
    reach: reachOfPeople(rows),
  };
}

/**
 * Write a line to the audit log.
 *
 * `asBrand` defaults to false and must be asked for, because the rows where
 * somebody spoke to the outside world in the brand's voice are a different
 * class of event from somebody reading a page, and conflating them makes the
 * log useless to the only people who ever need it.
 */
/*
 * The browser and the platform, in the words a person would use, from what
 * `navigator` will tell anybody. No fingerprinting, no version numbers: the
 * question this answers is "was that me, on my laptop?" and a build number
 * does not help answer it. Anything unrecognised comes back null rather
 * than "Unknown browser on Unknown" — an empty origin reads as "we do not
 * know", which is true, and a row of Unknowns reads as a broken feature.
 */
function thisDevice() {
  const ua = globalThis.navigator?.userAgent ?? '';
  if (!ua) return null;
  const browser =
    /\bEdg\//.test(ua) ? 'Edge'
    : /\bOPR\//.test(ua) ? 'Opera'
    : /\bFirefox\//.test(ua) ? 'Firefox'
    : /\bChrome\//.test(ua) ? 'Chrome'
    : /\bSafari\//.test(ua) ? 'Safari'
    : null;
  const platform =
    /\b(iPhone|iPad)\b/.test(ua) ? 'an iPhone'
    : /\bMac OS X\b/.test(ua) ? 'a Mac'
    : /\bAndroid\b/.test(ua) ? 'an Android phone'
    : /\bWindows\b/.test(ua) ? 'a PC'
    : /\b(Linux|X11)\b/.test(ua) ? 'Linux'
    : null;
  if (!browser && !platform) return null;
  if (!platform) return browser;
  if (!browser) return `On ${platform}`;
  return `${browser} on ${platform}`;
}

function recordAudit(what, target, {
  asBrand = false, detail = null, kind = 'other', body = null, note = null, link = null,
  shows = null,
  /*
   * WHO, WHEN IT WAS NOT ONE OF THEM.
   *
   * Every entry in this log was written under the signed-in employee's name
   * because every entry had been written by one. Platform staff reaching
   * into a business can act on these screens, and an entry reading "Alex
   * Mehta" for something Wouch support did is not an omission, it is the
   * log naming the wrong person — in the one record that exists so that
   * "who did this?" has an answer.
   */
  who = null, role = null,
} = {}) {
  state.audit.unshift({
    refId: `aud-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    who: who ?? F.ME.enterprise.person.name,
    /*
     * WHAT THEY WERE ALLOWED TO DO AT THE TIME, not what they are allowed to
     * do now. Those are different facts and the second one is useless: every
     * "how did that happen" conversation is about somebody whose access has
     * since changed, and a log that re-reads the role at display time quietly
     * rewrites history every time an owner tidies up the team.
     */
    role: role ?? F.ME.enterprise.roles?.[0] ?? null,
    what, target: target ?? null, asBrand, detail,
    /*
     * WHERE IT WAS DONE, AND ONLY WHAT WE ACTUALLY KNOW.
     *
     * This was `null` on every entry the running product wrote, so the
     * origin column was populated for the seeded rows and empty for
     * everything anybody did — the log's own answer to "was that you?"
     * was missing on exactly the entries somebody would be asking about.
     *
     * The seeded rows read "London · Chrome on a Mac". We can derive the
     * second half from the browser and we cannot derive the first half
     * from anything, so we write the second half and stop. A plausible
     * city is worse than no city: it is a fact-shaped guess in the one
     * record that exists to be trusted, and the first time somebody checks
     * it against where they actually were, the whole log is suspect.
     */
    kind, body, note, link, where: thisDevice(),
    /*
     * WHAT MOVED, BY REFERENCE AND NOT BY COPY.
     *
     * A handover entry carries the refIds of the threads it moved, never
     * their handles or subjects. Those are resolved when the entry is
     * opened, so a thread renamed, closed or handed on since cannot read one
     * way in the log and another way in the inbox \u2014 and a log that
     * disagrees with the screen it points at is worth less than no log.
     */
    shows,
  });
  saveAudit();
}

/**
 * THE EXACT THING, NOT THE SCREEN IT IS ON.
 *
 * Every link in this log used to name a screen. "Go and look at it" landed
 * somebody on the default inbox lane or the grid of every post, and left
 * them to find by eye the thing the entry had just described \u2014 which is
 * not a record of an act, it is a hint about where one might be.
 *
 * Returns null where there is genuinely nothing left to open, because an
 * honest dead end reads better than a link to a page the thing is not on.
 */
function postOfComment(commentRefId) {
  for (const [postRefId, rows] of Object.entries(state.postComments)) {
    if (rows.some((c) => c.refId === commentRefId)) return postRefId;
  }
  return null;
}

/**
 * ONE LINE ABOUT ONE THING, FOR A LIST INSIDE A LOG ENTRY.
 *
 * Deliberately thin: a handle, what it was about, and the way in. A handover
 * list that reprinted mood, lane, waiting time and who holds it now would be
 * a second inbox inside a dialog, and the question being asked is only
 * "which ones" \u2014 everything beyond that belongs on the screen the link
 * opens.
 */
function describeRef(refId) {
  if (typeof refId !== 'string') return null;
  if (refId.startsWith('cnv-')) {
    const conversation = findConversation(refId);
    /* STILL LISTED WHEN IT IS GONE. A handover of three that shows two is a
     * quiet edit to an append-only record; saying the third cannot be opened
     * any more is the honest version of the same line. */
    if (!conversation) return { refId, text: 'A conversation that is no longer here', hint: null, link: null, gone: true };
    return {
      refId,
      text: conversation.customer?.handle || conversation.customer?.displayName || refId,
      hint: conversation.subject || null,
      link: whereToSee(conversation),
      gone: false,
    };
  }
  if (refId.startsWith('cmt-')) {
    const post = postOfComment(refId);
    const row = post ? state.postComments[post].find((c) => c.refId === refId) : null;
    if (!row) return { refId, text: 'A comment that is no longer here', hint: null, link: null, gone: true };
    return {
      refId, text: row.handle || refId, hint: row.body || row.reading || null,
      link: whereToSee(row), gone: false,
    };
  }
  const mention = state.mentions.find((m) => m.refId === refId);
  if (mention) {
    return {
      refId, text: mention.handle || refId, hint: mention.body || mention.reading || null,
      link: whereToSee(mention), gone: false,
    };
  }
  /*
   * AND A STORY TAG, which this did not know about. Nothing had ever
   * handed it one: every `shows` in the file named conversations, and the
   * two acts that could name a story — closing a group of them, assigning
   * a group of them — did not exist until the grids learned to work on a
   * group. A ref it cannot describe falls through to the last line and the
   * log prints "stm-0003", which is the one thing a log must never do:
   * answer "which ones" with an internal id.
   */
  const story = state.storyMentions.find((m) => m.refId === refId);
  if (story) {
    return {
      refId, text: story.handle || refId, hint: story.caption || story.reading || null,
      link: whereToSee(story), gone: false,
    };
  }
  return { refId, text: refId, hint: null, link: null, gone: true };
}

function resolveShows(shows) {
  if (!shows?.refIds?.length) return null;
  return { of: shows.of ?? 'conversation', rows: shows.refIds.map(describeRef).filter(Boolean) };
}

function whereToSee(row) {
  if (!row?.refId) return null;
  if (row.refId.startsWith('cmt-')) {
    const post = postOfComment(row.refId);
    return post ? `/app/posts.html?p=${post}&c=${row.refId}` : null;
  }
  if (row.refId.startsWith('stm-')) return `/app/story-mentions.html?i=${row.refId}`;
  if (row.refId.startsWith('mnt-')) return `/app/mentions.html?i=${row.refId}`;
  /* `lane=all` rather than the thread's own lane: a closed thread is not in
   * the lane it was closed out of, and a link that opens an empty list
   * beside the right thread is the same confusion in a smaller font. */
  if (row.refId.startsWith('cnv-')) return `/app/inbox.html?lane=all&c=${row.refId}`;
  return null;
}

/**
 * ONE DEFINITION OF OPEN, in one place.
 *
 * The rule itself is unchanged — a deal is open until it is agreed or
 * declined — but it used to be written out longhand everywhere it was
 * needed, including once in a screen. The number it produces is the one the
 * Today tile puts in front of an owner and the one somebody takes into a
 * meeting; a definition spelled out in four files eventually disagrees with
 * itself in one of them, and the pipeline total goes quietly wrong.
 */
/*
 * COMPLETED IS NOT OPEN EITHER. It was added as a sixth stage and this line
 * was the one place that would have gone quietly wrong without it: a
 * delivered deal would have kept its money in "still open" forever, which is
 * the number somebody carries into a meeting.
 */
const isOpen = (p) => p.stage !== 'agreed' && p.stage !== 'declined' && p.stage !== 'completed';

function pipelineTotals() {
  const open = state.partnerships.filter(isOpen);
  const value = (rows) => rows.reduce((sum, p) => sum + (p.value ?? 0), 0);
  return {
    stages: F.PIPELINE.map((stage) => ({
      ...stage,
      count: state.partnerships.filter((p) => p.stage === stage.key).length,
      value: value(state.partnerships.filter((p) => p.stage === stage.key)),
    })),
    openCount: open.length,
    openValue: value(open),
    /* How much of the open total we inferred rather than were told. The
     * screen used to work this out itself, which meant the rule for "open"
     * lived in a view as well as here. */
    openEstimatedCount: open.filter((p) => p.valueEstimated).length,
    agreedValue: value(state.partnerships.filter((p) => p.stage === 'agreed')),
    /*
     * WHAT IS FINISHED, COUNTED EVEN THOUGH IT IS NOT ON THE BOARD. The
     * disclosure that reveals it needs a number on its own face — a button
     * reading "Completed" with nothing to say how many is a button nobody
     * presses, and a board whose finished work is invisible AND uncounted
     * quietly tells a business it has never finished anything.
     */
    completedCount: state.partnerships.filter((p) => p.stage === 'completed').length,
    completedValue: value(state.partnerships.filter((p) => p.stage === 'completed')),
    /* An offer nobody took is the offer that goes cold — but only while it
     * is still live. A closed one needs no owner. */
    unowned: state.partnerships.filter((p) => !p.owner && isOpen(p)).length,
    currency: CONFIG.currency,
  };
}

/* ─── THE PIPELINE, REACHED FROM AN INTERACTION ──────────────────────────────
 *
 * Everything below supports one idea: a collaboration offer is recognised
 * while somebody is READING something, not while they are looking at a board.
 * The helpers live here, beside `pipelineTotals`, because they are the
 * pipeline's own rules and not the screen's — which handle counts as which
 * account, what a removal actually removes, and what a typed figure means.
 * ──────────────────────────────────────────────────────────────────────── */

const KIND_WORD = {
  conversation: 'direct message',
  mention: 'mention',
  'story mention': 'story mention',
  comment: 'comment',
};

const stageLabel = (key) => F.PIPELINE.find((p) => p.key === key)?.label ?? key;

/**
 * A figure for a log line.
 *
 * NOT `money()`. That lives in the view layer, and a repository importing a
 * formatter out of `ui.js` points the arrow backwards — the data layer would
 * then depend on the thing that depends on it. Full precision rather than
 * `£7.4k`, because a log is read when somebody is arguing about a number.
 */
const logMoney = (amount) => `${CONFIG.currency.symbol}${Number(amount).toLocaleString('en-GB')}`;

/**
 * Where to read something, reached FROM the pipeline.
 *
 * A conversation opened from here lands in the lane the pipeline feeds, not
 * in whatever lane that inbox last showed — otherwise the press that was
 * meant to answer "what did they actually ask?" arrives on a list of
 * complaints with the thread nowhere in it.
 */
const readHref = (found) =>
  (found.of === 'conversation' ? `${found.href}&lane=opportunities` : found.href);

/**
 * `conversationRefId`, DERIVED AND NEVER STORED. See `seedPartnership`: the
 * links live in one list, and this is the convenience the screen reads so
 * that its "Read the conversation" link cannot outlive the link behind it.
 */
function withLinks(row) {
  /*
   * EACH LINK RESOLVED TO THE THING IT POINTS AT, not merely counted.
   *
   * The board used to know one route out of a card — "read the conversation"
   * — and only when the offer had arrived as a DM. Seven of eleven had not,
   * so most of the pipeline was a dead end: a summary somebody wrote, with
   * no way back to the words it was written from.
   *
   * `findStarrable` is the one place that knows which screen reads which
   * kind of thing. A second copy of that map living in the pipeline would be
   * a second copy to get wrong the next time a surface moves.
   */
  const links = row.sources.map((link) => {
    const found = findStarrable(link.refId);
    return {
      refId: link.refId,
      kind: found?.of ?? link.kind,
      kindWord: KIND_WORD[found?.of ?? link.kind] ?? 'interaction',
      at: link.at ?? found?.at ?? null,
      by: link.by ?? null,
      what: found?.what ?? null,
      href: found ? readHref(found) : null,
      /* Linked, and no longer there. Said rather than silently dropped: a
       * source that has gone is a fact about this partnership. */
      gone: !found,
    };
  });
  const here = links.filter((link) => !link.gone);
  return {
    ...row,
    links,
    conversationRefId: row.sources.find((link) => link.kind === 'conversation')?.refId ?? null,
    sourceCount: row.sources.length,
    /* Their side, already readable. Four screens show it and none of them
     * should be deciding on its own whether 2 means £2 or two reels. */
    offerSaid: offerLine(row),
    /* The same two facts apart, for the panel: a heading that wraps at the
     * middot reads as two broken halves of one phrase. On a card there is
     * no room for two lines and `offerSaid` is the right shape; in a panel
     * there is, and the kind is the headline. */
    offerKindLabel: offerKind(row.offerKind)?.label ?? null,
    offerCount: offerCountLine(row),
    offerIsMoney: Boolean(offerKind(row.offerKind)?.money),
    readableCount: here.length,
    /* THE ONE A PRESS ON THE CARD OPENS. The conversation when there is one,
     * because a thread holds both sides and a comment holds half. */
    href: (here.find((link) => link.kind === 'conversation') ?? here[0])?.href ?? null,
  };
}

/**
 * WHEN IT WAS FINISHED, AND WHERE IT CAME FROM, kept together.
 *
 * Called on every move rather than only on the move INTO completed, because
 * the fields have to be cleared on the way out as well. A partnership
 * dragged back onto the board still carrying `completedAt` would show as
 * finished in the one place anybody checks — the disclosure's count — while
 * sitting in a live column, and a number that disagrees with the board is
 * worse than no number.
 */
function markCompletion(row, from) {
  if (row.stage === 'completed') {
    if (from !== 'completed') row.completedFrom = from;
    row.completedAt = new Date().toISOString();
    row.completedBy = F.ME.enterprise.person.name;
    return;
  }
  row.completedAt = null;
  row.completedBy = null;
  row.completedFrom = null;
}

/** The account behind an interaction, wherever that interaction keeps it. */
function personOf(found) {
  const item = found.item || {};
  /* A conversation keeps the person one level down; everything else IS the
   * person's own row. */
  const who = found.of === 'conversation' ? (item.customer || {}) : item;
  return {
    handle: who.handle ?? null,
    displayName: who.displayName ?? null,
    followerCount: who.followerCount ?? null,
    isVerified: Boolean(who.isVerified),
    standing: who.standing ?? 'neutral',
  };
}

/**
 * THE PARTNERSHIP THIS INTERACTION BELONGS TO — by its own link first, then
 * by the account.
 *
 * The second half is the rule that makes the feature work. Somebody tags a
 * DM from @thecoffeearchive on Monday and a story mention from the same
 * account on Thursday; if the handle were not checked, Thursday would open a
 * second partnership beside the first, each with half the history and a
 * value that double-counts in the total at the top of the screen.
 */
function partnershipFor(refId, handle) {
  return state.partnerships.find((p) => p.sources.some((link) => link.refId === refId))
    ?? state.partnerships.find((p) => p.handle === handle)
    ?? null;
}

/**
 * EVERY INTERACTION THIS ACCOUNT HAS HAD WITH US, by id.
 *
 * THE HANDSHAKE IS ABOUT THE ACCOUNT, NOT ABOUT THE ONE CARD SOMEBODY
 * HAPPENED TO PRESS IT ON. A partnership with @thecoffeearchive is a
 * relationship with @thecoffeearchive, and a grid that lights one of their
 * four mentions and leaves the other three hollow is telling somebody
 * scanning it that three of those accounts are not in the pipeline. They
 * are. The link records WHERE it was recognised; the tint answers "is this
 * business".
 *
 * The alternative was threading the handle through five screens and a dozen
 * card renderers so the view could work it out. That is the same rule
 * written in thirteen places, and the first one to be missed goes wrong
 * quietly.
 */
function interactionsOf(handle) {
  const ids = [];
  for (const row of state.mentions) if (row.handle === handle) ids.push(row.refId);
  for (const row of state.storyMentions) if (row.handle === handle) ids.push(row.refId);
  for (const comments of Object.values(state.postComments)) {
    for (const row of comments) if (row.handle === handle) ids.push(row.refId);
  }
  for (const row of [...state.conversations, ...state.eyeConversations]) {
    if (row.customer?.handle === handle) ids.push(row.refId);
  }
  return ids;
}

/**
 * WHAT TAKING THE LINK OFF WILL ACTUALLY DO, decided here and said on the
 * button.
 *
 * Two different acts wear the same words in a person's head. Untagging the
 * only mention behind a partnership that exists because of that mention
 * removes the partnership, and nothing is lost that was not that one act.
 * Untagging one of four things attached to an offer that arrived in the
 * inbox three weeks ago, with a figure and an owner on it, must not — and a
 * control that sometimes deletes a deal and sometimes does not, under one
 * label, is a control nobody can press confidently twice.
 */
function removalFor(row, refId, kind) {
  const others = row.sources.filter((link) => link.refId !== refId).length;
  if (row.createdFrom === 'tag' && others === 0) {
    return {
      verb: 'remove',
      label: `Remove ${row.handle} from Partnerships`,
      line: 'This is the only thing linked to it, and the partnership exists because '
        + 'somebody linked it. Taking the link off takes the partnership with it.',
    };
  }
  return {
    verb: 'unlink',
    label: 'Unlink this one',
    /*
     * THREE SENTENCES, NOT ONE WITH A NUMBER IN IT. The first draft always
     * read "with N other things against it", which rendered "with 0 other
     * things against it" for the commonest case of all — an offer that
     * arrived in the inbox and is linked to the one thread it arrived in.
     * A clause that goes to nought is a clause that should not have been
     * written, and on a destructive control it reads as a bug the moment
     * somebody notices.
     */
    line: others > 0
      ? `${row.handle} stays in Partnerships at ${stageLabel(row.stage)}, with `
        + `${others === 1 ? 'one other thing' : `${others} other things`} against it. `
        + `Only the link from this ${KIND_WORD[kind] ?? 'interaction'} goes.`
      : `${row.handle} stays in Partnerships at ${stageLabel(row.stage)} — the offer `
        + `stands on its own. Only the link from this ${KIND_WORD[kind] ?? 'interaction'} goes.`,
  };
}

/**
 * A FIGURE SOMEBODY TYPED, CHECKED BEFORE IT BECOMES A TOTAL.
 *
 * `undefined` is "I am not saying" and leaves whatever was there. `null` and
 * an empty box are "take the number off", which is a real thing to want when
 * the figure turns out to be wrong. Everything else has to be a finite,
 * non-negative number, because this one lands in the headline figure at the
 * top of the screen and in a meeting after that.
 */
function readValue(value) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[\s,]/g, ''));
  if (!Number.isFinite(n)) {
    throw new FixtureError('VALIDATION_FAILED', 'A value has to be a number, or nothing at all.', 422);
  }
  if (n < 0) {
    throw new FixtureError('VALIDATION_FAILED', 'A value cannot be less than nothing.', 422);
  }
  /* An upper bound, because a mistyped figure is the one that goes into a
   * board report unchallenged. Nothing this business does is worth a
   * billion, and if it ever is, somebody can raise this line. */
  if (n > 1_000_000_000) {
    throw new FixtureError('VALIDATION_FAILED', 'That is larger than this pipeline allows.', 422);
  }
  return Math.round(n);
}

/**
 * THEIR SIDE OF IT, SAID IN ONE LINE.
 *
 * The kind carries the meaning and the number only qualifies it, so the
 * order is kind first and figure second: "Product or stock · 40 items", not
 * "40" with a word somewhere else. A kind marked `money: true` prints its
 * figure as currency; every other kind counts things, and a count with no
 * unit is a number nobody can read, which is why OFFER_KINDS carries one.
 */
const offerKind = (key) => F.OFFER_KINDS.find((k) => k.key === key) ?? null;

function offerCountLine(row) {
  const kind = offerKind(row.offerKind);
  if (!kind || row.offerAmount === null || row.offerAmount === undefined) return null;
  if (kind.money) return logMoney(row.offerAmount);
  const n = Number(row.offerAmount);
  const unit = kind.unit ?? 'of them';
  return `${n.toLocaleString('en-GB')} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
}

function offerLine(row) {
  const kind = offerKind(row.offerKind);
  if (!kind) return null;
  const count = offerCountLine(row);
  return count ? `${kind.label} \u00b7 ${count}` : kind.label;
}

/**
 * A COUNT IS NOT A PRICE, so this is not readValue.
 *
 * Their side can be "2 reels" or "40 cases" as easily as a fee, and a
 * whole-number count has a much smaller honest range than a currency
 * figure. Fractions are refused outright rather than rounded: half a reel
 * is a typo every time.
 */
function readOfferAmount(value) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[\s,]/g, ''));
  if (!Number.isFinite(n)) {
    throw new FixtureError('VALIDATION_FAILED', 'That has to be a number, or nothing at all.', 422);
  }
  if (n < 0) {
    throw new FixtureError('VALIDATION_FAILED', 'An offer cannot be less than nothing.', 422);
  }
  if (n > 1_000_000_000) {
    throw new FixtureError('VALIDATION_FAILED', 'That is larger than this pipeline allows.', 422);
  }
  return Math.round(n);
}

function readOfferTerms(terms) {
  if (terms === undefined) return undefined;
  if (terms === null) return null;
  const text = String(terms).trim();
  if (!text) return null;
  if (text.length > 240) {
    throw new FixtureError('VALIDATION_FAILED',
      'Keep what they offered to a line \u2014 the conversation holds the rest.', 422);
  }
  return text;
}

/**
 * The four numbers at the top of Today.
 *
 * EVERY ONE OF THEM IS A DECISION, NOT A WORKLOAD. "28 threads need a person"
 * was the first draft and it was dead weight: it restates what the inbox
 * already says and asks nobody for anything. A number earns the top of this
 * screen only if somebody would do something different for having read it —
 * a deadline, an owner missing, money sitting still, or a question going
 * unanswered at scale.
 */
function headline() {
  const windows = windowSummary();
  const waiting = waitingSummary();
  const own = unowned();
  const pipeline = pipelineTotals();
  /*
   * MAY BE NOTHING, AND NOTHING IS A REAL ANSWER.
   *
   * This read `[0]` straight into a property access, so an enterprise with
   * no repeated unanswered question threw a TypeError before the brief was
   * built — which is to say the first screen of the product crashed for
   * every brand-new account, the one population guaranteed to have no
   * history. The four tiles are fixed, so the tile stays; what varies is
   * whether it has a question to name.
   */
  const topQuestion = [...F.UNANSWERED].sort((a, b) => b.count - a.count)[0] ?? null;
  return {
    waiting,
    /*
     * PEOPLE, NOT ITEMS — the one count on this screen that is about who is
     * on the other side rather than how much is in a queue.
     *
     * This used to be the headline of a People directory, and the directory
     * is gone: this product does not offer a browsable list of everybody who
     * has ever spoken to the business. The stat was the good part of that
     * page and it survives on its own, because "ten PEOPLE are waiting,
     * reaching 2.4M between them" is a different fact from "ten threads are
     * waiting" and the two are routinely far apart — one person with four
     * open items is four threads and one disappointment.
     *
     * NAMED POPULATION, as everywhere else on this screen: three tiles here
     * say "waiting" about three different populations, and each has to say
     * which or the screen cannot be read at all.
     */
    people: peopleSummary(),
    /*
     * Still returned, and still used — but on the thread, as an operational
     * note about where a reply can be sent from. It is not a headline.
     */
    windows,
    unowned: own,
    pipelineValue: pipeline.openValue,
    pipelineCount: pipeline.openCount,
    currency: CONFIG.currency,
    topQuestion: topQuestion
      ? { key: topQuestion.key, label: topQuestion.label, count: topQuestion.count, reach: topQuestion.reach }
      : { key: null, label: null, count: 0, reach: 0 },
    reachAtStake: F.VOLUME.reachAtStake,
    longestWaitHours: F.VOLUME.longestWaitHours,
    rising: F.SIGNALS.filter((signal) => signal.count > signal.previous * 1.5).length,
    handled: F.VOLUME.handled,
  };
}

/**
 * How many people are on the other side of all this, and how far they reach.
 *
 * REACH IS NULLABLE AND NULL IS NOT NOUGHT. Most of these people have never
 * messaged us, so Instagram tells us nothing about them — including their
 * follower count. Summing `?? 0` is the only arithmetic available, so the
 * figure is a FLOOR and the screen has to say so rather than print it as a
 * total. Treating unknown as zero silently is how a 2.4M number becomes
 * trusted and then becomes wrong.
 */
function peopleSummary() {
  const rows = state.audience ?? F.AUDIENCE;
  const reach = (list) => list.reduce((sum, p) => sum + (p.followerCount ?? 0), 0);
  const waiting = rows.filter((p) => (p.unanswered ?? 0) > 0);
  return {
    count: rows.length,
    reach: reach(rows),
    waitingCount: waiting.length,
    waitingReach: reach(waiting),
    /* How many of them we cannot size, so the sentence can admit it. */
    unknownReach: rows.filter((p) => p.followerCount === null || p.followerCount === undefined).length,
  };
}

const SORTS = {
  reach: (a, b) => (b.followerCount ?? 0) - (a.followerCount ?? 0),
  recent: (a, b) => new Date(b.lastSeenAt ?? 0) - new Date(a.lastSeenAt ?? 0),
  unanswered: (a, b) => (b.unanswered ?? 0) - (a.unanswered ?? 0),
  conversations: (a, b) => (b.conversationCount ?? 0) - (a.conversationCount ?? 0),
};

const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
const clone = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

/*
 * ══════════════════════════════════════════════════════════════════════════
 * SEARCH, AND WHY IT IS A SEAM AND NOT A SCREEN'S BUSINESS.
 *
 * Every list in this product was built for the arrival case — what came in,
 * sorted by what it costs to miss — and that is the right default. It is
 * also the wrong tool for the second most common thing anybody does with a
 * list, which is go back to one particular row they half remember: the
 * account with the kettle in the name, the complaint that said "ninth day",
 * the post about the spring series. Chips cannot answer that. Nothing in the
 * product could, outside the activity log, and the way somebody found a
 * conversation was to page through the lane reading handles.
 *
 * TWO RULES, both the same ones the activity log's search has kept:
 *
 *   BOUNDED. A free-text term is a scan, and an unbounded one is a scan
 *   nobody asked for over a table that only grows. Sixty characters is more
 *   than any remembered fragment and short enough to be cheap.
 *
 *   THE WORDS THEMSELVES ARE SEARCHABLE, not only the summaries. Somebody
 *   arrives holding a phrase a customer used. Searching only our own
 *   categorisation of what they said would answer every question except the
 *   one they have.
 * ══════════════════════════════════════════════════════════════════════════
 */
const needleOf = (term) => String(term ?? '').trim().slice(0, MAX_TERM).toLowerCase();

/** True when any of `values` contains the needle. An empty needle matches. */
const saysAny = (needle, values) => !needle || values
  .filter(Boolean)
  .some((value) => String(value).toLowerCase().includes(needle));

/**
 * Paginates in memory the way the API paginates in SQL: an opaque cursor, a
 * bounded page, and `hasMore` decided by the server rather than inferred by the
 * client from a short page.
 */
function page(items, cursor, limit = PAGE) {
  const start = cursor ? Number.parseInt(cursor, 10) || 0 : 0;
  const slice = items.slice(start, start + limit);
  const next = start + limit;
  return {
    items: clone(slice),
    pagination: {
      limit,
      /*
       * WHERE YOU ARE, not only whether there is more.
       *
       * A pager that can say "show older" and not "21\u201340 of 143" leaves
       * somebody walking a list with no idea how deep they are or how far is
       * left, and on an append-only log that is the difference between
       * reading it and scrolling it.
       *
       * `matched` is how many rows passed the FILTERS \u2014 which is not the
       * size of the page and not the size of the table. Screens had only the
       * page length to print and it read as the match count, which is true
       * right up until the first list long enough to need paging.
       */
      start,
      matched: items.length,
      nextCursor: next < items.length ? String(next) : null,
      hasMore: next < items.length,
    },
  };
}

/** Mirrors the API's error envelope closely enough that screens handle both. */
class FixtureError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const notFound = (what) => new FixtureError(`${what}_NOT_FOUND`, `No ${what.toLowerCase().replace(/_/g, ' ')} with that reference.`, 404);

/* Challenges and selection tokens the server would be holding. */
const pending = new Map();
let signedInAsStaff = false;

const isEmail = (value) => typeof value === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim());

const slugify = (name) =>
  name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);

/** Masked the way the API masks it: enough to recognise, useless to harvest. */
function mask(destination) {
  const value = String(destination || '');
  if (value.includes('@')) {
    const [name, domain] = value.split('@');
    return `${name.slice(0, 1)}${'*'.repeat(Math.max(1, name.length - 1))}@${domain}`;
  }
  return `${'*'.repeat(Math.max(0, value.length - 3))}${value.slice(-3)}`;
}

function employmentsOf(account) {
  return account.enterpriseRefIds.map((refId) => {
    const enterprise = F.ENTERPRISES.find((e) => e.refId === refId);
    return {
      enterpriseRefId: refId,
      name: enterprise.name,
      slug: enterprise.slug,
      employeeKind: 'owner',
    };
  });
}

/*
 * ══════════════════════════════════════════════════════════════════════════
 *  THE HANDOFF TOKEN'S CLAIMS, IN THE TOKEN.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Base64url over JSON, and nothing more: no signature, because there is no
 * key and a fixture pretending to verify one would be the worst kind of
 * reassuring. `atob`/`btoa` are Latin-1 only, so the JSON goes through
 * percent-encoding first or a business whose name carries an accent mints a
 * token that cannot be decoded.
 *
 * THE CLAIMS ARE NOT SECRET AND THE REAL ONES ARE NOT EITHER. A JWT's
 * payload is readable by anyone holding it; what makes it a credential is
 * the signature. Anybody decoding this learns a refId and a sentence
 * somebody typed about why they were looking — and since the business is
 * shown both in their own log, that is not a disclosure.
 */
function encodeClaims(claims) {
  const json = JSON.stringify(claims);
  return btoa(Array.from(new TextEncoder().encode(json), (b) => String.fromCharCode(b)).join(''))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeClaims(token) {
  const raw = String(token || '').replace(/-/g, '+').replace(/_/g, '/');
  if (!raw) return null;
  try {
    const bin = atob(raw + '='.repeat((4 - (raw.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    if (!claims || typeof claims !== 'object') return null;
    if (typeof claims.e !== 'string' || typeof claims.r !== 'string'
        || typeof claims.x !== 'string') return null;
    return claims;
  } catch {
    return null;
  }
}

/**
 * The `authenticated` outcome, plus the actor a client would then read from
 * /auth/me. Returned together here only to save the prototype a round trip —
 * the HTTP source will make the second call for real.
 */
/**
 * THE ENTITLEMENTS THIS BUSINESS HOLDS, derived once and read in two places.
 *
 * Switching a feature off in the catalogue has to switch it off everywhere,
 * so this is never stored a second time.
 */
const entitlements = () => state.features.filter((f) => f.enabled).map((f) => f.key);

function authenticated(account, enterpriseRefId) {
  signedInAsStaff = Boolean(account.staff);
  const enterprise = F.ENTERPRISES.find((e) => e.refId === enterpriseRefId) ?? null;
  const me = clone(
    account.staff ? (enterprise ? F.ME.staffInEnterprise : F.ME.staff) : F.ME.enterprise,
  );
  me.enterprise = clone(enterprise);
  /*
   * AND THE ENTITLEMENTS GO IN THE SESSION, not only in `/auth/me`.
   *
   * `me()` below fixed the entitlements for the one screen that calls it.
   * Almost none do: every page takes `me` from the session, which is this
   * object, and this object had no `features` on it at all. So the fix was
   * half a fix — the nav's `me?.features &&` still fell through to "show
   * it", and the first control to gate itself honestly on the field found
   * it missing and hid itself from everybody.
   *
   * Nothing disappears from turning this on: every feature in the catalogue
   * is enabled. What changes is that switching one OFF now does something,
   * which is what the flag was always for.
   */
  if (!account.staff) me.features = entitlements();
  return {
    outcome: 'authenticated',
    accessToken: 'fixture-access-token',
    expiresInSeconds: 900,
    enterprise: enterprise
      ? { enterpriseRefId: enterprise.refId, name: enterprise.name, slug: enterprise.slug, employeeKind: 'owner' }
      : null,
    me,
  };
}

/* Mutable copies, so writes in one screen are visible in the next. */
/*
 * THE MODERATION SHAPE, DECLARED ON EVERY ROW THAT CAN CARRY IT.
 *
 * Hiding and deleting are written by an action and by nothing else, so for a
 * long time no fixture carried either field and the screens read them off
 * rows that had never heard of them. That works — `undefined` is falsy — and
 * it is still wrong: a field the UI BRANCHES ON must not be sometimes-absent,
 * because absent and false stop being distinguishable and a typo in the name
 * reads exactly like "nobody has hidden this one".
 *
 * So the shape is stated once, here, and the fixtures override it where
 * something actually happened. The spread order matters: a fixture's own
 * value wins.
 */
const moderatable = (row) => ({
  hidden: false, hiddenAt: null, hiddenBy: null,
  deleted: false, deletedAt: null, deletedBy: null,
  ...row,
});

const state = {
  conversations: clone(F.CONVERSATIONS),
  employees: clone(F.EMPLOYEES),
  roles: clone(F.ROLES),
  features: clone(F.FEATURES),
  channels: clone(F.CHANNELS),
  credentials: clone(F.AI_CREDENTIALS),
  aiSettings: clone(F.AI_SETTINGS),
  platformEnterprises: clone(F.PLATFORM_ENTERPRISES),
  messages: clone({ ...F.MESSAGES, ...F.EYE_MESSAGES }),
  onboardingRequests: clone(F.ONBOARDING_REQUESTS),
  enquiries: clone(F.ENQUIRIES),
  demoRequests: clone(F.DEMO_REQUESTS),
  invoices: clone(F.INVOICES),
  watchlist: clone(F.WATCHLIST),
  watchHistory: seedWatchHistory(F.WATCHLIST),
  /*
   * WHAT ONE PERSON STARRED. Keyed by the employee who starred it, so a
   * star is theirs and nobody else's \u2014 see the `pinned` block below for why
   * that is the whole design rather than a detail of it.
   */
  stars: clone(F.STARS),
  eyeConversations: clone(F.EYE_CONVERSATIONS),
  audience: clone(F.AUDIENCE),
  billing: clone(F.BILLING),
  responses: clone(F.RESPONSES),
  partnerships: clone(F.PARTNERSHIPS).map(seedPartnership),
  savedReplies: clone(F.SAVED_REPLIES),
  /* Deleted saved replies, with the index each came out of, so the undo on
   * the toast can put one back where it was. Nothing lists this and nothing
   * ever should — see `replies.remove`. */
  deletedReplies: [],
  audit: clone(F.AUDIT),
  moderationLog: clone(F.MODERATION_LOG),
  storyMentions: clone(F.STORY_MENTIONS),
  mentions: clone(F.MENTIONS).map(moderatable),
  postComments: Object.fromEntries(
    Object.entries(clone(F.POST_COMMENTS)).map(([k, v]) => [k, v.map(moderatable)]),
  ),
  /*
   * WHAT COLLEAGUES HAVE SAID ABOUT A PERSON, keyed by handle.
   *
   * BY HANDLE AND NOT BY refId, because half the people with a page here
   * have no row of their own — somebody known only from a tag, or the owner
   * of a post we were named under, exists as a username and nothing else.
   * Keying on the id would have given a note-taking box to the subset of
   * people the platform happens to have told us about, which is not the
   * subset anybody needs to leave a note on.
   *
   * MANY NOTES, MANY AUTHORS, NEVER OVERWRITTEN. This is a thread, not a
   * field: the fourth person to pick up a customer needs the three readings
   * before theirs, not the last one to have saved.
   */
  personNotes: clone(F.PERSON_NOTES),
  /* Seeded below, once state exists — see seedHistory. */
  settings: clone(F.BUSINESS_SETTINGS),
};

/* --- the one thing that outlives a page load ------------------------------ */

/*
 * ───────────────────────────────────────────────────────────
 * STARS SURVIVE A NAVIGATION. EVERYTHING ELSE HERE DOES NOT, DELIBERATELY.
 *
 * Every other write in this file is invented business data, and it reseeds on
 * each page load so that a prototype can be clicked through without drifting
 * into a state nobody designed. A star is a different kind of thing: it is one
 * person's own mark, and the whole feature is "put it here, find it there" —
 * two screens with a navigation between them. In memory it would be a control
 * that visibly does nothing, which is worse than not shipping it.
 *
 * SAME SCOPE AS THE REST OF WHAT IS THEIRS. The sign-in, the dismissed
 * notices and the as-role control already live in `sessionStorage` for
 * exactly this reason: it is the honest lifetime for something that belongs
 * to the person rather than to the account. This joins them rather than
 * inventing a fifth place to keep things.
 * ───────────────────────────────────────────────────────────
 */
const STARS_KEY = 'v2.stars';

function saveStars() {
  try {
    globalThis.sessionStorage?.setItem(STARS_KEY, JSON.stringify(state.stars));
  } catch {
    /* Swallowed on purpose: storage throws in private browsing and when the
     * quota is full, and a star that fails to persist is a star that lasts
     * one page instead of one session. That is a worse screen, not a broken
     * one, and taking the page down over it would be the broken one. */
  }
}

try {
  const held = globalThis.sessionStorage?.getItem(STARS_KEY);
  if (held) state.stars = JSON.parse(held);
} catch {
  /* Same reason, and the seeded stars are a correct fallback. */
}

/*
 * ───────────────────────────────────────────────────────────
 * AND SO DOES THE PIPELINE, FOR THE SAME REASON THE STARS DO.
 *
 * Everything else in this file reseeds on every page load, deliberately, so
 * that a prototype can be clicked through without drifting into a state
 * nobody designed. Two things cannot live under that rule, and both are the
 * same shape: PUT IT HERE, FIND IT THERE. A star is pressed on Mentions and
 * looked for on Starred. A partnership is recognised in a DM and looked for
 * on the board. In both cases the navigation between the two screens IS the
 * feature, and a write that does not survive it makes the control look
 * broken rather than unfinished.
 *
 * THE KEY CARRIES A SHAPE NUMBER, which the stars' key does not and should.
 * A seed that gains a field while a tab is holding the old array gives you a
 * screen built from rows that predate the change, and the bug reads as data
 * loss rather than as a stale cache. Bump it whenever PARTNERSHIPS or
 * `seedPartnership` changes shape.
 * ───────────────────────────────────────────────────────────
 */
const PIPELINE_KEY = 'v2.partnerships.3';

function savePartnerships() {
  try {
    globalThis.sessionStorage?.setItem(PIPELINE_KEY, JSON.stringify(state.partnerships));
  } catch {
    /* Swallowed for the reason `saveStars` documents: storage throws in
     * private browsing and on a full quota, and a pipeline that lasts one
     * page instead of one session is a worse screen, not a broken one. */
  }
}

/*
 * ─── AND THE LOG OF WHAT WAS DONE TO IT ──────────────────────────────────
 *
 * The third thing under the "put it here, find it there" rule, and the one
 * that was missed. Every partnership write already recorded an entry — and
 * every entry was thrown away by the navigation to the screen you would go
 * to read it on. Tag a DM, walk to the Activity log, and the log says
 * nothing happened. A record that does not survive the walk to the page it
 * is displayed on is not a record.
 *
 * ONLY WHAT THIS SESSION DID. The seeded history is in the fixture and is
 * re-read on every load; writing it back would double it on the first
 * action and double it again on the next. The count is capped for the same
 * reason the toast region is: session storage is small, and the end of a
 * long session is not worth losing the start of it over.
 * ────────────────────────────────────────────────────────────────────────
 */
const AUDIT_KEY = 'v2.audit.1';
const AUDIT_KEPT = 60;
const seededAudit = new Set(clone(F.AUDIT).map((entry) => entry.refId));

function saveAudit() {
  try {
    const mine = state.audit.filter((entry) => !seededAudit.has(entry.refId)).slice(0, AUDIT_KEPT);
    globalThis.sessionStorage?.setItem(AUDIT_KEY, JSON.stringify(mine));
  } catch {
    /* Swallowed for the reason `savePartnerships` documents. */
  }
}

try {
  const held = globalThis.sessionStorage?.getItem(AUDIT_KEY);
  const rows = held ? JSON.parse(held) : null;
  if (Array.isArray(rows) && rows.length && rows.every((r) => r && r.refId && r.at && r.what)) {
    /* In front of the seed and in the order they happened, which is how the
     * log reads everywhere else: newest first. */
    state.audit = [...rows, ...state.audit];
  }
} catch {
  /* The seed is a correct fallback. */
}

/*
 * ─── AND A READING SOMEBODY OVERRULED ───────────────────────────────────
 *
 * The fourth under the same rule, and it failed in the worst possible way
 * while it was missing: the correction wrote an audit entry, the audit
 * entry SURVIVED the navigation, and the conversation did not. So the log
 * said "moved to Opportunities" and the inbox showed it still sitting in
 * Complaints — a product disagreeing with its own record, which is worse
 * than having neither.
 *
 * ONLY THE FIELDS A PERSON CHANGED, keyed by conversation. Storing whole
 * conversations would freeze the seed's clocks, so a thread that should
 * read "waiting 20 minutes" would still say "waiting 20 minutes" an hour
 * later. The reading is the only thing a person can set here, so the
 * reading is the only thing kept.
 * ────────────────────────────────────────────────────────────────────────
 */
const READING_KEY = 'v2.readings.1';

function saveReadings() {
  try {
    const mine = {};
    for (const row of [...state.conversations, ...state.eyeConversations]) {
      if (!row.readingLog?.length) continue;
      mine[row.refId] = {
        category: row.category ?? null,
        mood: row.mood ?? null,
        lane: row.lane ?? null,
        readAs: row.readAs ?? null,
        readingLog: row.readingLog,
      };
    }
    globalThis.sessionStorage?.setItem(READING_KEY, JSON.stringify(mine));
  } catch {
    /* Swallowed for the reason `savePartnerships` documents. */
  }
}

try {
  const held = globalThis.sessionStorage?.getItem(READING_KEY);
  const kept = held ? JSON.parse(held) : null;
  if (kept && typeof kept === 'object') {
    for (const row of [...state.conversations, ...state.eyeConversations]) {
      const mine = kept[row.refId];
      if (!mine) continue;
      Object.assign(row, mine);
    }
  }
} catch {
  /* The seed is a correct fallback. */
}

try {
  const held = globalThis.sessionStorage?.getItem(PIPELINE_KEY);
  const rows = held ? JSON.parse(held) : null;
  /* Checked, not trusted. Anything can be in session storage — an older
   * shape, a truncated write, a tab somebody edited — and a board built out
   * of rows with no stage on them renders as five empty columns, which is
   * indistinguishable from a business with no offers. */
  if (Array.isArray(rows) && rows.length && rows.every((r) => r && r.refId && r.stage && Array.isArray(r.sources))) {
    state.partnerships = rows;
  }
} catch {
  /* The seed is a correct fallback. */
}

/**
 * ══════════════════════════════════════════════════════════════════════════
 *  HOW URGENT IT IS — FOUR VALUES, AND THE MIDDLE ONE IS FREE
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Handing work to somebody answers WHO. It has never answered WHEN, and the
 * two are not the same question: a person opening a queue of eleven things
 * that are all equally theirs has been given a list, not a plan. The whole
 * point of this field is the first sentence somebody says when they are
 * handed work — "do this one first".
 *
 * ─── P2 IS THE DEFAULT AND IS NEVER A BADGE ──────────────────────────────
 *
 * Every row reads as P2 until somebody says otherwise, so the spread starts
 * honest: nothing is marked urgent because nobody has looked at it yet. And
 * because P2 is the default, P2 SHOWS NO CHIP. A label printed on every row
 * in the product is a label that distinguishes nothing — it costs a line of
 * attention on every card and pays back only on the rows that are ordinary.
 * P0 and P1 are louder than ordinary, P3 is quieter, and the absence of a
 * chip is the statement that it is neither. The facet still offers P2 as a
 * chip, because "show me only the normal ones" is a real question even
 * though "this one is normal" is not worth saying on a card.
 *
 * ─── THE DEFAULT IS A READ, NOT A WRITE ──────────────────────────────────
 *
 * `priorityOf()` resolves a missing field to P2; nothing backfills the rows.
 * A stored "P2" and an unset field would otherwise be two states that look
 * identical everywhere except in a history, where one of them is a decision
 * somebody made and the other is the absence of one. Keeping it unset until
 * somebody sets it means the trail only ever records real judgements.
 *
 * ─── IT OUTLIVES THE ASSIGNMENT ──────────────────────────────────────────
 *
 * Taking somebody off a piece of work does not make it less urgent, so
 * un-assigning does not clear this. The combination that used to be
 * unreachable — P0 AND NOBODY HAS IT — is the single most important row in
 * the product, and it only exists because the two fields are independent.
 */
export const PRIORITIES = [
  {
    key: 'P0',
    label: 'P0',
    short: 'Now',
    line: 'Drop what you are holding. Somebody is waiting and it is costing us.',
  },
  {
    key: 'P1',
    label: 'P1',
    short: 'Today',
    line: 'Before anything ordinary, and before the day ends.',
  },
  {
    key: 'P2',
    label: 'P2',
    short: 'Normal',
    line: 'The ordinary queue, in the order it arrived. Everything starts here.',
  },
  {
    key: 'P3',
    label: 'P3',
    short: 'When there is room',
    line: 'Worth doing, and nothing goes wrong if it waits.',
  },
];

/** The one nobody has to choose. Written once; nothing else may spell it. */
export const DEFAULT_PRIORITY = 'P2';

const PRIORITY_KEYS = new Set(PRIORITIES.map((p) => p.key));

/** Rank for sorting: P0 is 0, so "lower is sooner" matches how it reads. */
const PRIORITY_RANK = Object.fromEntries(PRIORITIES.map((p, i) => [p.key, i]));

/**
 * WHAT A ROW'S PRIORITY IS, whether or not it has one.
 *
 * Every read goes through here. A screen doing `row.priority` gets
 * `undefined` on the rows nobody has touched, which is most of them, and
 * then prints "undefined" or silently sorts them all to one end.
 */
export function priorityOf(row) {
  return PRIORITY_KEYS.has(row?.priority) ? row.priority : DEFAULT_PRIORITY;
}

/**
 * EVERY ROW A LIST SERVES CARRIES A BAND, resolved on the way out.
 *
 * `priorityOf` is the rule, and every read in this file goes through it —
 * but a row handed to a SCREEN is read by code that cannot call into here,
 * so `row.priority` has to be a real value by the time it leaves. It was
 * not: the field is unset until somebody sets it, so the first list this
 * shipped on drew `undefined` on every row nobody had touched, which is
 * most of them. The sort was right and the label was wrong, which is the
 * pairing that takes longest to notice.
 */
const withBand = (rows) => rows.map((row) => ({ ...row, priority: priorityOf(row) }));

/**
 * Refuses a value nobody defined, in the one place that writes it. `null`
 * is not "no priority" here and is not accepted: there is no such state —
 * see the default above — and a caller passing null means it has nothing to
 * say, which is what leaving the argument out says.
 */
function cleanPriority(value) {
  if (!PRIORITY_KEYS.has(value)) {
    throw new FixtureError(
      'VALIDATION_FAILED',
      `Not a priority: ${value}. Use one of ${PRIORITIES.map((p) => p.key).join(', ')}.`,
      422,
    );
  }
  return value;
}

/**
 * ONE FILTER VOCABULARY FOR EVERYTHING IN A GRID.
 *
 * Story mentions and plain mentions are different objects on different
 * screens, and a person moving between them is asking the same question both
 * times: what is still mine to do. If "unassigned" meant one thing here and
 * another there, every count downstream would be arguing with itself.
 *
 * THE FILTERS ARE AND-ed, NOT OR-ed. `complaint` + `waiting12` means
 * complaints that have been waiting twelve hours, which is the question
 * somebody actually has. Two chips that widened the list each time they were
 * pressed would make the narrow case — the only case worth a chip — unreachable.
 *
 * UNKNOWN KEYS ARE REFUSED rather than ignored. A filter the server quietly
 * drops shows a longer list than the chip promises, and the person reads that
 * list believing it is narrower than it is.
 */
export const INTERACTION_FILTERS = [
  /* WHERE IT HAPPENED. The sharpest split on the mentions screen and until
   * now the only one you could not filter by: whether it sits on our own post
   * decides whether it can be moderated at all and which reply endpoint
   * applies. It was a badge on a card, which is a label, not a tool. */
  { key: 'on_ours', label: 'On our posts', group: 'where', only: 'mention' },
  { key: 'on_theirs', label: 'On theirs', group: 'where', only: 'mention' },

  /* The mention kind, folded in from what used to be a separate segmented
   * control above the chips. Two filtering mechanisms on one screen, in two
   * shapes with two different logics, is two things to learn for one job. */
  { key: 'in_caption', label: 'In a caption', group: 'where', only: 'mention' },
  { key: 'in_comment', label: 'In a comment', group: 'where', only: 'mention' },

  /* THE STORY'S OWN CLOCK. The page led with "2 gone from Instagram" and gave
   * no way to see them — the one thing this screen uniquely offers was
   * countable and unreachable. */
  { key: 'live', label: 'Still up', group: 'where', only: 'story' },
  { key: 'expired', label: 'Gone from Instagram', group: 'where', only: 'story' },

  { key: 'complaint', label: 'Complaints', group: 'read' },
  { key: 'enquiry', label: 'Questions', group: 'read' },
  { key: 'praise', label: 'Praise', group: 'read' },
  { key: 'abuse', label: 'Abuse', group: 'read' },
  /*
   * THE ROWS THE AI DID NOT CATEGORISE, which had no chip at all.
   *
   * Four chips for five values: anything the reading came back as `other`, or
   * with no category on it, was unreachable through this facet. On the story
   * fixture that is half the list. The facet silently described the confident
   * cases and left the uncertain ones with no door, which is backwards —
   * where a machine abstained is where a person is most needed.
   */
  { key: 'uncategorised', label: 'Not categorised', group: 'read' },

  /*
   * MOOD IS A SCALE AND IT IS NOW COMPLETE.
   *
   * It shipped as two chips, Unhappy and Happy, over four stored values. Three
   * of nine mentions — the neutral one and the two the AI could not read — sat
   * outside every chip in the facet, so "no mood filter matches this" was a
   * state three rows could be in and nobody could ask for.
   *
   * Written in order, worst to best, because it IS an order and a row of pills
   * that scrambles it makes the reader reconstruct one. `unclear` is last and
   * is not a fifth point on the scale: it is the absence of a reading, and it
   * is the most useful chip of the five, because a tag nobody could read the
   * tone of is a tag somebody should read themselves.
   */
  { key: 'unhappy', label: 'Unhappy', group: 'mood' },
  { key: 'neutral', label: 'Neutral', group: 'mood' },
  { key: 'happy', label: 'Happy', group: 'mood' },
  { key: 'unclear', label: 'Tone unclear', group: 'mood', apart: true },

  { key: 'mine', label: 'Mine', group: 'who' },
  { key: 'unassigned', label: 'Nobody has it', group: 'who' },

  /*
   * HOW URGENT IT IS. A facet rather than a sort, because the two answer
   * different questions and a person working a queue asks both: "show me
   * only the P0s" is a filter, "P0 first, then the rest" is an order, and
   * offering only the order makes the first question take four scrolls.
   *
   * IN ORDER, WORST FIRST, for the same reason the mood chips are: these
   * ARE an order, and a row of pills that scrambles one makes the reader
   * rebuild it every time they look.
   *
   * P2 IS HERE EVEN THOUGH IT IS NEVER DRAWN ON A CARD. "Only the ordinary
   * ones" is a question somebody has — it is what is left after the fires
   * are out — and a facet with a hole where the default sits would be the
   * one filter combination nobody could express.
   */
  { key: 'p0', label: 'P0', group: 'priority' },
  { key: 'p1', label: 'P1', group: 'priority' },
  { key: 'p2', label: 'P2', group: 'priority' },
  { key: 'p3', label: 'P3', group: 'priority' },

  /*
   * WHERE IT GOT TO. "Closed" here means somebody answered and finished it;
   * the other two endings are their own chips because they are their own
   * claims — see the three endings below.
   */
  { key: 'open', label: 'Still open', group: 'state' },
  { key: 'reopened', label: 'Reopened', group: 'state' },
  { key: 'closed', label: 'Answered and closed', group: 'state' },
  { key: 'no_action', label: 'Nothing needed', group: 'state' },
  { key: 'not_valid', label: 'Not valid', group: 'state' },

  /*
   * ANSWERED IS NOT A STATE, which is why it is no longer filed under one.
   *
   * It sat in `state` beside open/closed and broke the facet's promise: the
   * chips in one facet are meant to be alternatives, and "No reply sent" is
   * not an alternative to "Still open" — a card can be both, and most are.
   * On the mentions fixture the chip read 9 of 9, so pressing it selected the
   * entire list while sitting in a row of chips that each cut it down.
   *
   * On its own axis it is a real question with two real answers, and the one
   * worth asking is the one it could not express before: what did we actually
   * reply to? `replied` is observed — a reply left through this product — so
   * a card closed without an answer counts as unanswered, which is exactly
   * the case worth finding.
   */
  { key: 'unanswered', label: 'No reply sent', group: 'reply' },
  { key: 'answered', label: 'We replied', group: 'reply' },

  { key: 'waiting6', label: '6h+', group: 'age' },
  { key: 'waiting12', label: '12h+', group: 'age' },
];

/**
 * THE READING'S OWN VOCABULARY — the values a person may correct it to.
 *
 * Served rather than typed into the dialog, for the same reason the filter
 * list is: it is a contract, not decoration. The same list validates the
 * write on the way in, so a screen cannot offer a category the data layer
 * will refuse and leave somebody with an error for answering a question the
 * screen itself asked.
 *
 * `null` is a real answer in both. A person saying "this has no category" or
 * "I cannot tell the tone either" is a judgement, and it is not the same
 * event as the model never producing one — the correction record is what
 * keeps those two apart.
 */
export const READING_CATEGORIES = [
  { key: 'complaint', label: 'Complaint', line: 'Something went wrong and they are saying so.' },
  { key: 'enquiry', label: 'Question', line: 'They want an answer from us.' },
  { key: 'praise', label: 'Praise', line: 'Favourable, and nothing is being asked.' },
  { key: 'abuse', label: 'Abuse', line: 'Aimed at us or at somebody, and not worth printing.' },
  { key: 'other', label: 'Nothing for us', line: 'Real, but not about this business.' },
  { key: null, label: 'Cannot say', line: 'Not enough here to put it in any of them.' },
];

export const READING_MOODS = [
  { key: 'unhappy', label: 'Unhappy' },
  { key: 'neutral', label: 'Neutral' },
  { key: 'happy', label: 'Happy' },
  { key: null, label: 'Cannot tell' },
];

/**
 * What each facet is called, and whether it is a decision or a description.
 *
 * TWENTY CHIPS FOR NINE ROWS was the state of this bar: six facets, every one
 * of them open, stacked above a list shorter than the controls filtering it.
 * Nothing was wrong with any single chip and the whole was unreadable, because
 * every facet claimed the same prominence and the eye got one undifferentiated
 * run of pills.
 *
 * `primary` splits them by what somebody is actually doing. Who has it, how
 * long it has waited and what it is are DECISIONS — pressed many times a day,
 * so they stay on screen with their counts showing. Where the tag landed, the
 * mood, how it ended and whether we replied are DESCRIPTION — reached for when
 * investigating one thing, so they live behind a disclosure that says how many
 * are on, which is what stops a filter hiding inside a closed drawer.
 */
export const FILTER_GROUPS = [
  { key: 'who', label: 'Who has it', primary: true },
  /* PRIMARY, beside "who has it". Somebody opening their own queue presses
     this before they press anything, which is the test for the front row:
     not how interesting the facet is, but how many times a day it is used.
     It sits immediately after `who` because the pair is one thought —
     mine, and of those, the ones on fire. */
  { key: 'priority', label: 'Priority', primary: true },
  { key: 'age', label: 'Waiting', primary: true },
  { key: 'read', label: 'What it is', primary: true },
  { key: 'where', label: 'Where' },
  { key: 'mood', label: 'Mood' },
  { key: 'state', label: 'How it ended' },
  { key: 'reply', label: 'Replied' },
];

/*
 * THE CHIPS WHOSE COUNT IS BAD NEWS WHEN IT IS NOT ZERO.
 *
 * Tone goes on the COUNT only, never the whole chip: six red pills in a row
 * is a wall that says nothing, whereas six grey chips with two red numbers
 * answers "is anything wrong?" before a single label has been read. The
 * colour sits on top of a label that already says it, so it never carries the
 * meaning on its own — and at zero it is dropped entirely, because there is
 * no bad news in a chip reading nought.
 */
for (const [key, tone] of Object.entries({
  unassigned: 'warn', waiting6: 'warn', waiting12: 'bad',
  complaint: 'bad', abuse: 'bad', unhappy: 'warn', reopened: 'warn',
  /* P0 and P1 only. A count on P2 would be coloured on nearly every row in
     the product, and a warning that is always on is wallpaper. P3 is good
     news by definition and still gets no tone: there is nothing to
     celebrate in work somebody has decided can wait. */
  p0: 'bad', p1: 'warn',
})) {
  const filter = INTERACTION_FILTERS.find((f) => f.key === key);
  if (filter) filter.tone = tone;
}

const FILTER_KEYS = new Set(INTERACTION_FILTERS.map((f) => f.key));

/**
 * CLOSING HAS THREE ENDINGS AND THEY ARE NOT THE SAME FACT.
 *
 *   done       — somebody dealt with it.
 *   no_action  — read, understood, and correctly left alone.
 *   not_valid  — spam, a wrong tag, or not about this business at all.
 *
 * One "closed" state covering all three would destroy the only number on
 * these screens worth acting on. A hundred closed comments is excellent if
 * they are `done` and alarming if they are `not_valid` — same count, opposite
 * meaning — and a team deciding whether anybody is keeping up cannot tell
 * those apart from a total.
 *
 * `no_action` IS A REAL OUTCOME, not a polite nothing. Most of what arrives
 * wants nothing from the business, and a product with no way to say so
 * teaches people to answer things that did not need answering just to clear
 * the count.
 */
export const CLOSED_STATES = ['done', 'no_action', 'not_valid'];

export const OUTCOME_LABEL = {
  done: 'Dealt with',
  no_action: 'Nothing needed',
  not_valid: 'Not valid',
};

/*
 * AND A DELETED COMMENT IS NOT OPEN WORK. It is gone from Instagram, nobody
 * can read it and nobody is waiting on a reply to it — leaving it in the
 * open count would put a row nobody can act on at the top of somebody's
 * lane every morning. The row itself stays: we hold what was said, and who
 * deleted it, which is the half Instagram does not keep.
 */
/*
 * A RESOLVED THREAD IS CLOSED WORK, and for a while this did not know it.
 *
 * `handled` is how a mention, a story and a comment record their ending;
 * `status` is how a DM thread records its own, because a thread has two
 * endings and not four — open or resolved — and the three-way "dealt with
 * / nothing needed / not valid" vocabulary was never true of one.
 *
 * Reading only `handled` meant every conversation counted as open forever.
 * Nothing showed it while conversations were filtered by their own screen,
 * and it surfaced the moment three kinds came under one filter bar: a
 * finding's "still open" chip counted threads that had been finished days
 * ago, and "nobody has it" offered work that was already done.
 */
const isClosedInteraction = (row) => CLOSED_STATES.includes(row.handled)
  || row.status === 'resolved'
  || Boolean(row.deleted);

/** Open means not closed. A reopened thing is open again — that is the word. */
const isOpenInteraction = (row) => !isClosedInteraction(row);

function waitedHours(row) {
  return (Date.now() - new Date(row.at).getTime()) / 3_600_000;
}

/**
 * OR INSIDE A FACET, AND ACROSS FACETS. The rule that makes chips usable.
 *
 * Every chip used to be AND-ed with every other, which meant the first thing
 * anybody tries — "show me complaints AND praise" — returned nothing, because
 * no single card is both. Multi-select that punishes multi-selecting teaches
 * people to use one chip at a time, and then the whole row is a dropdown
 * wearing a costume.
 *
 * Within a facet the chips are alternatives, so pressing two widens:
 * complaints OR praise. Across facets they narrow: (complaints OR praise) AND
 * mine AND waiting 12h+. That is the question somebody actually has, and it
 * is the only combination rule where both gestures do what they look like.
 */
function matchesFacet(row, keys, meRefId) {
  return keys.some((key) => matchesFilter(row, key, meRefId));
}

function matchesFilter(row, key, meRefId) {
  switch (key) {
    case 'on_ours': return row.ours === true;
    case 'on_theirs': return row.ours === false;
    case 'in_caption': return row.kind === 'post';
    case 'in_comment': return row.kind === 'comment';
    case 'live': return !row.expired;
    case 'expired': return row.expired === true;
    case 'complaint': case 'enquiry': case 'praise': case 'abuse':
      return row.category === key;
    /* Everything the reading did not put in one of the four named boxes —
     * `other`, and rows that carry no category at all. One chip, because the
     * distinction between "the AI said other" and "the AI said nothing" is
     * ours and not a difference anybody filtering is looking for. */
    case 'uncategorised':
      return !['complaint', 'enquiry', 'praise', 'abuse'].includes(row.category);
    case 'unhappy': case 'neutral': case 'happy':
      return row.mood === key;
    /* The absence of a reading, which includes a row that was never given
     * one — not only the rows explicitly marked unclear. */
    case 'unclear':
      return !['unhappy', 'neutral', 'happy'].includes(row.mood);
    /*
     * "MINE" AND "NOBODY HAS IT" BOTH MEAN OPEN WORK. They sit in one facet
     * and answer one question — what is still waiting on a person — so if one
     * counted finished work and the other did not, two chips side by side
     * would measure different things under labels promising they do not.
     */
    case 'mine': return row.assignedTo?.refId === meRefId && isOpenInteraction(row);
    case 'unassigned': return !row.assignedTo && isOpenInteraction(row);
    /*
     * PRIORITY IS NOT FILTERED DOWN TO OPEN WORK, unlike the two chips
     * above it. Those two are halves of one question — what is still
     * waiting on a person — so they have to measure the same set. This one
     * is a property of the row itself, and "what did we treat as P0 last
     * month, and was any of it?" is a question asked of finished work.
     * Through `priorityOf`, so the rows nobody has touched answer P2.
     */
    case 'p0': case 'p1': case 'p2': case 'p3':
      return priorityOf(row) === key.toUpperCase();
    case 'open': return isOpenInteraction(row);
    case 'reopened': return row.handled === 'reopened';
    case 'closed': return isClosedInteraction(row);
    case 'no_action': return row.handled === 'no_action';
    case 'not_valid': return row.handled === 'not_valid';
    /*
     * OBSERVED, NOT STATED. `replied` is true only because a reply actually
     * left through this product; closing is somebody saying they are
     * finished. Different claims, so a card closed without an answer still
     * matches this — which is exactly the case worth finding.
     */
    case 'unanswered': return !(row.replied ?? row.answered);
    case 'answered': return Boolean(row.replied ?? row.answered);
    case 'waiting6': return isOpenInteraction(row) && waitedHours(row) >= 6;
    case 'waiting12': return isOpenInteraction(row) && waitedHours(row) >= 12;
    default: return false;
  }
}

function applyInteractionFilters(rows, filters, meRefId) {
  const wanted = Array.isArray(filters) ? filters.filter(Boolean) : [];
  const unknown = wanted.filter((key) => !FILTER_KEYS.has(key));
  if (unknown.length) {
    throw new FixtureError('VALIDATION_FAILED', `Not a filter: ${unknown.join(', ')}.`, 422);
  }
  const byGroup = new Map();
  for (const key of wanted) {
    const group = INTERACTION_FILTERS.find((f) => f.key === key).group;
    byGroup.set(group, [...(byGroup.get(group) || []), key]);
  }
  return rows.filter((row) => [...byGroup.values()]
    .every((keys) => matchesFacet(row, keys, meRefId)));
}


/**
 * THE NUMBER ON A CHIP IS THE NUMBER OF ROWS THAT CHIP WILL SHOW.
 *
 * Not approximately, and not by a second hand-written rule that has to be
 * kept in step: every count here is produced by running that chip's own
 * filter. A chip reading 4 that opens onto 3 rows is the sort of fault
 * nobody reports and everybody quietly stops trusting, and the only way to
 * make it impossible is to have one derivation rather than two.
 *
 * It also means a filter added to INTERACTION_FILTERS gets its count for
 * free, and cannot be added without one.
 */
function interactionCounts(rows, meRefId) {
  const out = { total: rows.length };
  for (const filter of INTERACTION_FILTERS) {
    out[filter.key] = applyInteractionFilters(rows, [filter.key], meRefId).length;
  }
  return out;
}

/**
 * ONE WRITE PATH FOR EVERYTHING THAT CAN BE ASSIGNED OR CLOSED, keyed off the
 * ref's own prefix. A story, a mention and a comment under our own post are
 * three different objects, but "give it to Sam" and "close it, nothing was
 * needed" mean exactly the same thing on all three, and three copies of that
 * logic is three chances for them to drift apart.
 */
/**
 * THE TRAIL — what happened to this one, in order.
 *
 * The cards could say an item was closed and by whom, and nothing else. That
 * answers "what is it now" and never "how did it get here", which is the
 * question somebody asks when they disagree with the state: who closed this,
 * what was it before, did anybody actually reply, and when did it come back.
 *
 * SEEDED FROM THE ROW ITSELF so the trail and the state cannot contradict
 * each other on first load, then appended to by every write. There is no
 * second source of truth about an item's past: this list IS the past, and
 * the fields on the row are a cache of its last entry.
 */
/** The last thing we sent in a thread, or nothing if we never did. */
function lastOutbound(conversationRefId) {
  if (!conversationRefId) return null;
  const sent = (state.messages[conversationRefId] || []).filter((m) => m.direction === 'outbound');
  return sent.length ? sent[sent.length - 1] : null;
}

/*
 * NOTHING HAPPENS AT THE SAME MILLISECOND, AND A TRAIL THAT SAYS IT DOES
 * COMES OUT IN WHATEVER ORDER IT WAS WRITTEN IN.
 *
 * Every seeded event fell back to `row.at` when it had no time of its own,
 * so a mention that arrived, was handed over, was answered and was closed
 * carried THREE identical timestamps. Sorted newest-first — which is the
 * rule everywhere in this portal — the tie keeps the order the array was
 * built in, and the dialog read "Closed, Arrived, Given to, Replied": the
 * ending at the top, correctly, and then the whole story forwards beneath
 * it, which is the one order it must never be in.
 *
 * So a seeded event that has no time of its own is placed AFTER the one
 * before it rather than on top of it. A minute is enough to break the tie
 * and small enough that no relative stamp on any screen changes.
 */
const STEP = 60 * 1000;

function seedHistory(row, { repliedInDm = false } = {}) {
  const arrivedAt = new Date(row.at).getTime();
  let last = arrivedAt;
  /* Its own timestamp when it has one and that timestamp is not before
   * what already happened; otherwise a minute after the previous event. */
  const after = (stamp) => {
    const want = stamp ? new Date(stamp).getTime() : NaN;
    last = Number.isFinite(want) && want > last ? want : last + STEP;
    return new Date(last).toISOString();
  };

  const trail = [{ at: row.at, what: 'arrived', by: null }];
  if (row.assignedTo) {
    trail.push({ at: after(null), what: 'assigned', by: null, to: row.assignedTo.name });
  }
  if (row.replied ?? row.answered) {
    /*
     * WHAT WAS SAID, TAKEN FROM THE ONE PLACE IT ACTUALLY EXISTS.
     *
     * A reply sent through the product records its own words and its own
     * note, because `remember` is handed both. A seeded one recorded
     * neither, so a fixture thread could show a note on the bubble and an
     * empty "Replied" line in the history of the same event — which is the
     * precise failure deriving the trail from the row was meant to make
     * impossible.
     *
     * WHO AND WHEN COME FROM THE MESSAGE TOO. `handledBy` is whoever closed
     * the row, which is not always whoever answered it, and `handledAt` is
     * when it was closed, which is never when it was sent.
     *
     * ONLY FOR A STORY MENTION, and the limit is the honest part of this: a
     * story mention IS a direct message, so the last thing we sent in its
     * thread is the reply to it. A tag in a post is answered with a comment
     * and may ALSO have a DM thread with the same person about something
     * else entirely; quoting one as the other would file a private message
     * as a public reply, under somebody's name.
     */
    const said = repliedInDm ? lastOutbound(row.conversationRefId) : null;
    trail.push({
      at: after(said?.sentAt ?? row.handledAt ?? null),
      what: 'replied',
      by: said?.authorName ?? row.answeredBy ?? row.handledBy ?? null,
      body: said?.body ?? null,
      note: said?.note ?? null,
    });
  }
  if (CLOSED_STATES.includes(row.handled) || row.handled === 'reopened') {
    trail.push({
      at: after(row.handledAt ?? null),
      what: 'closed',
      by: row.handledBy ?? null,
      /* A reopened row kept its old ending in `closedAs` once it had one; on
       * a seeded row the ending it had is not recorded anywhere else, so it
       * is left unsaid rather than guessed at. */
      outcome: CLOSED_STATES.includes(row.handled) ? row.handled : (row.closedAs ?? null),
    });
  }
  if (row.handled === 'reopened') {
    trail.push({
      at: after(row.reopenedAt ?? null),
      what: 'reopened',
      by: row.reopenedBy ?? null,
      reason: row.reopenReason ?? null,
    });
  }
  /* Notes a colleague left before today. Sorted in with everything else by
   * the history endpoint, so a note lands where it was written rather than
   * at the end of the list. */
  for (const seeded of row.notes || []) {
    trail.push({ at: seeded.at, what: 'noted', by: seeded.by, note: seeded.body });
  }
  return trail;
}

/**
 * WHICH FACET AN ACT BELONGS IN. Kept beside the words rather than guessed
 * from them: a facet derived by matching on a human sentence breaks the day
 * somebody improves the sentence, and it breaks silently \u2014 the row simply
 * stops appearing under the filter somebody is relying on.
 */
const AUDIT_KIND_OF = {
  replied: 'said',
  hidden: 'moderated',
  shown: 'moderated',
  deleted: 'moderated',
  assigned: 'assigned',
  unassigned: 'assigned',
  /*
   * FILED WITH THE HANDOVERS, not under "decided". Both acts answer the
   * same audit question — who decided what this person should be doing —
   * and splitting them means the owner asking it has to know in advance
   * that "Sam got it" and "and it is a P0" were recorded apart.
   */
  prioritised: 'assigned',
  closed: 'decided',
  reopened: 'decided',
  noted: 'noted',
  corrected: 'classified',
};

/**
 * ONE CALL WRITES BOTH RECORDS, because there are two and they answer
 * different questions.
 *
 * The trail on the row answers "how did this one get here" and is read by
 * somebody looking at that card. The account's Activity log answers "what has
 * anybody been doing" and is read by an owner who is not looking at any card
 * in particular. Writing only the first left the Activity log claiming to be
 * the account's record while silently missing every mention and story anybody
 * closed.
 */
const AUDIT_WORDS = {
  corrected: 'Corrected a reading',
  noted: 'Left a note on a mention',
  assigned: 'Handed over a mention',
  unassigned: 'Took a mention off somebody',
  prioritised: 'Changed how urgent a mention is',
  replied: 'Replied to a mention',
  closed: 'Closed a mention',
  reopened: 'Reopened a mention',
  hidden: 'Hid a comment',
  shown: 'Unhid a comment',
  deleted: 'Deleted a comment',
};

/**
 * AN INTERNAL NOTE — why somebody did what they did, for the next person.
 *
 * The audit trail records WHAT happened: handed to Sam, closed as not valid,
 * replied. It has never been able to record WHY, and why is the part that
 * does not survive in anybody's head until Monday. "Closed as not valid" with
 * no note is a decision the next person can only either trust blindly or redo
 * from scratch.
 *
 * ONE VALIDATOR, because a note can be attached to four different actions and
 * four copies of "trim it, cap it, reject the empty one" would eventually
 * disagree about the cap. 280 matches the reopen reason, which was the first
 * note this product took and is the precedent the rest should match.
 *
 * NEVER SENT ANYWHERE. These are visible to colleagues on the account and to
 * nobody else — not to Instagram, not to the customer. The screens that draw
 * them say so, because a box next to a reply composer that quietly published
 * would be the worst mistake this feature could make.
 */
/** "Complaint, unhappy" — one phrasing, used by the trail and the audit. */
function labelReading(category, mood) {
  const named = READING_CATEGORIES.find((entry) => entry.key === (category ?? null));
  const feel = READING_MOODS.find((entry) => entry.key === (mood ?? null));
  return [named?.label ?? 'Cannot say', (feel?.label ?? 'Cannot tell').toLowerCase()].join(', ');
}

/**
 * An unanswered question, with the answer we already wrote attached.
 *
 * ONE DEFINITION, THREE CALLERS. `questions.list()` did this inline and the
 * two briefs returned `F.UNANSWERED` raw, so `q.savedReply` on the Dashboard
 * was `undefined` on every row, always. The row has two states and only one
 * of them could ever be drawn: every question invited somebody to "write one
 * answer" including the ones that already had one written.
 *
 * Nothing caught it because `undefined` is also what a question with no saved
 * reply yields, so the broken case and the ordinary case rendered the same.
 */
function withSavedReplies(rows) {
  return rows.map((q) => ({
    ...q,
    /* The fix, named on the row. A screen of problems with no verb on any of
     * them is the thing this whole category is criticised for. */
    savedReply: state.savedReplies.find((r) => r.answers === q.key) ?? null,
  }));
}

/*
 * ONE RECORD FOR ONE ACT, wherever the act is performed.
 *
 * Moving a thread from Workload wrote a handover entry on the conversation
 * and a line in the account's Activity log. Handing the SAME thread to the
 * SAME person from the Inbox wrote neither: the name on the row changed and
 * nothing anywhere said who changed it, when, or why. Same act, two code
 * paths, one of them keeping no record — which is the shape of an audit log
 * that cannot be trusted, because the gap is invisible from inside it.
 *
 * Returns who had it before, which is the only thing the callers still need
 * to say and the one fact that is gone the moment the field is overwritten.
 */
function handOver(conversation, to, { note = null, at = new Date().toISOString() } = {}) {
  const from = conversation.assignedTo?.name ?? null;
  conversation.assignedTo = to ? { refId: to.refId, name: to.name } : null;
  (conversation.handover ||= []).push({
    at,
    by: F.ME.enterprise.person.name,
    from,
    to: to ? to.name : null,
    note,
  });
  return from;
}

/*
 * THE OTHER HALF OF AN ASSIGNMENT, WRITTEN ONCE.
 *
 * `handOver` above answers WHO; this answers WHEN. They are written by the
 * same acts from five different screens, so the pair lives side by side
 * here for the reason `handOver` was pulled out in the first place: the
 * same act performed from two places, one of which keeps no record, is the
 * shape of an audit log that cannot be trusted, because the gap in it is
 * invisible from inside it.
 *
 * A NO-OP WRITES NOTHING. Re-selecting P2 on a P2 is not an event, and a
 * trail that records it teaches people to stop reading the trail. Returns
 * the previous band when something changed and `null` when nothing did, so
 * a caller can tell "set it" from "it was already".
 *
 * A THREAD AND A TAG KEEP THEIR PAST IN DIFFERENT PLACES — `priorityLog`
 * and `history`, the same split `handOver` works around — but both end up
 * in the account's Activity log, which is the record that has to be whole.
 */
function setPriorityOn(row, to, { note = null, thread = false, at = new Date().toISOString() } = {}) {
  const from = priorityOf(row);
  if (from === to) return null;
  row.priority = to;
  if (!thread) {
    remember(row, { at, what: 'prioritised', from, to, detail: `${from} \u2192 ${to}`, note });
    return from;
  }
  (row.priorityLog ||= []).push({ at, by: F.ME.enterprise.person.name, from, to, note });
  recordAudit('Changed how urgent a conversation is', row.subject || row.refId, {
    kind: 'assigned',
    detail: `${from} \u2192 ${to}` + (note ? ` \u2014 ${note}` : ''),
    note,
    link: whereToSee(row),
  });
  return from;
}

/*
 * WHAT HAPPENED TO A THREAD, DERIVED AND NOT STORED.
 *
 * Every interaction in this product has had a trail for a while — arrived,
 * assigned, replied, closed, reopened, noted — and a DM thread, which is the
 * one object people spend all day in, had none. You could hand a thread to
 * somebody and resolve it and the only trace was the name in the header and
 * the word in the badge: two fields, each showing the LAST value, with
 * nothing saying who set it or when.
 *
 * Built the way `seedHistory` builds an interaction's: from the state the
 * thread already carries, so a trail and the thread it describes cannot
 * drift apart. The one thing nothing recorded is a status change — that now
 * has `statusLog`, and it is the only new field here.
 */
function threadTrail(conversation) {
  const said = (state.messages[conversation.refId] || []);
  const trail = [];
  const first = said[0];
  if (first) trail.push({ at: first.sentAt, what: 'arrived', by: null });
  for (const hand of conversation.handover || []) {
    trail.push({ at: hand.at, what: 'assigned', by: hand.by, to: hand.to, note: hand.note || null });
  }
  /* Only what WE sent. An inbound message is the thread, not an act on it. */
  for (const message of said) {
    if (message.direction !== 'outbound') continue;
    trail.push({
      at: message.sentAt, what: 'replied',
      by: message.authorName || null,
      body: message.body || null,
      note: message.note || null,
    });
  }
  for (const entry of conversation.statusLog || []) {
    trail.push({
      at: entry.at,
      what: entry.to === 'open' ? 'reopened' : 'closed',
      by: entry.by || null,
    });
  }
  /* WHEN SOMEBODY SAID IT GOES FIRST. Without this a thread could be raised
     to P0 and dropped back and the trail would show the handover with no
     sign that the urgency had moved twice in between — which is the half a
     person reading it back is usually arguing about. */
  for (const entry of conversation.priorityLog || []) {
    trail.push({
      at: entry.at, what: 'prioritised',
      by: entry.by || null, from: entry.from, to: entry.to, note: entry.note || null,
    });
  }
  return trail.sort((a, b) => new Date(a.at) - new Date(b.at));
}

/* One spelling of a handle, so a note left from a comment and a note left
 * from a thread land on the same person. Instagram usernames are
 * case-insensitive and the fixtures write them both ways. */
/* What one row of `touches` actually is, in the fewest words that tell the
 * three kinds apart. A story mention, a tag in a post and a comment under
 * one of ours are answered in three different places. */
function whatItWas(row) {
  const ref = String(row.refId || '');
  if (ref.startsWith('stm-')) return 'their story';
  if (ref.startsWith('cmt-')) return 'a comment on our post';
  return row.kind === 'post' ? 'their caption' : 'their comment';
}

function personKey(handle) {
  const value = String(handle ?? '').trim().toLowerCase();
  return value || null;
}

function cleanNote(text, { required = false, what = 'note' } = {}) {
  const value = String(text ?? '').trim();
  if (!value) {
    if (!required) return null;
    throw new FixtureError('VALIDATION_FAILED', `Say why before you ${what}.`, 422);
  }
  if (value.length > 280) {
    throw new FixtureError('VALIDATION_FAILED', 'Keep the note under 280 characters.', 422);
  }
  return value;
}

function remember(row, entry) {
  (row.history ||= []).push({
    at: new Date().toISOString(),
    by: F.ME.enterprise.person.name,
    ...entry,
  });
  const what = AUDIT_WORDS[entry.what];
  if (!what) return;
  recordAudit(what, row.handle || row.refId, {
    /*
     * WHAT THE OUTSIDE WORLD SAW. A reply goes out under the business's
     * name; so does a comment disappearing from under a post. Hiding and
     * deleting were marked internal here, which was wrong in the one place
     * it costs most: those are the rows somebody comes to this screen to
     * find, and "only what the public saw" was hiding them.
     */
    asBrand: ['replied', 'hidden', 'shown', 'deleted'].includes(entry.what),
    kind: AUDIT_KIND_OF[entry.what] ?? 'other',
    /* `detail` first, for the acts whose one-line summary is not a name:
       a priority change reads "P2 → P0", and putting only the new value in
       the log would make a raise and a drop indistinguishable in the one
       place somebody audits them. */
    detail: entry.detail || entry.to || entry.outcome || entry.reason || entry.note || null,
    /* The words that went out, where words went out. "Sam replied" is
     * bookkeeping; what Sam said is what a complaint is about. */
    body: entry.body ?? null,
    note: entry.note ?? entry.reason ?? null,
    /* The row this happened to, by reference. Everything this function is
     * called with is one \u2014 a comment, a mention, a story tag, a thread \u2014
     * and every one of them has a screen that opens it. */
    link: whereToSee(row),
  });
}

/**
 * WHAT ARRIVES AS A DIRECT MESSAGE.
 *
 * A story mention IS one. The story owner tags us, Instagram delivers that
 * tag as a message in the DM thread with them, and the notification lands in
 * the direct inbox beside everything else they have sent. There is no second
 * place it exists. `conversationKind` records how the work was opened, not
 * how it arrived, so it says `mention` — and reading that field alone is how
 * a story tag ends up filed as something other than a message.
 *
 * A COMMENT THREAD IS NOT ONE, and that is the line this draws. A comment on
 * our post is public, readable under that post and nowhere else, and putting
 * it in a direct-message list is the exact conflation taking comment threads
 * out of the inbox was meant to end.
 *
 * The inbox has used this rule since comment threads left it. The person
 * page used a narrower one — `direct_message` only — so a story tag showed
 * on the public half of that page and nowhere in the message pane, while the
 * inbox listed it. Same person, same event, two answers. One predicate now.
 */
function isDirectMessage(conversation) {
  return conversation.conversationKind === 'direct_message'
    || (conversation.conversationKind === 'mention'
      && conversation.mentionContext?.kind === 'story');
}

function findInteraction(refId) {
  const ref = String(refId);
  if (ref.startsWith('stm-')) {
    return { row: state.storyMentions.find((r) => r.refId === ref) || null };
  }
  if (ref.startsWith('mnt-')) {
    return { row: state.mentions.find((r) => r.refId === ref) || null };
  }
  if (ref.startsWith('cmt-')) {
    for (const list of Object.values(state.postComments)) {
      const row = list.find((r) => r.refId === ref);
      if (row) return { row };
    }
  }
  /*
   * A DIRECT MESSAGE IS AN INTERACTION TOO.
   *
   * It was the one kind this could not find, which was invisible for as
   * long as each kind was only ever handled from its own screen. Put three
   * kinds under one selection strip and it becomes the whole feature
   * failing: on the packaging finding, both of the interactions nobody had
   * picked up were DMs, so the filter that found them sat above a bar that
   * refused every one of them with "we no longer hold that one".
   *
   * `thread` comes back with it because a thread records the same acts in
   * different fields — `handover` rather than `history`, `status` rather
   * than `handled` — and those fields are what the inbox's own trail
   * reads. A caller that wrote the interaction shape onto a conversation
   * would hand work over in a way the screen people live in cannot see.
   */
  if (ref.startsWith('cnv-')) {
    const row = findConversation(ref);
    if (row) return { row, thread: true };
  }
  return { row: null };
}

/**
 * WHAT IS UNDER A POST, counted by the two things a person wants to know
 * before opening it: how the room feels, and how much of it is still ours to
 * answer. Derived from the comment rows every time rather than stored on the
 * post, so a comment closed in the modal changes the number on the grid
 * behind it — two numbers that must agree are never both typed.
 */
function commentStats(rows) {
  /*
   * EVERY TALLY A CHIP ALSO SHOWS COMES FROM `interactionCounts`, which
   * derives it by running that chip's own filter. This adds only what no
   * chip covers.
   *
   * It used to define `open`, `unassigned`, `mine` and the rest alongside the
   * spread, and those quietly won — so the number on the chip and the number
   * in the strip were two definitions of one word. `mine` had already
   * drifted: the strip counted my open ones and the chip counted everything
   * of mine, closed included, and the two were never going to be noticed
   * disagreeing by one.
   */
  const by = (key, value) => rows.filter((r) => r[key] === value).length;
  return {
    ...interactionCounts(rows, F.ME.enterprise.employeeRefId),
    neutral: by('mood', 'neutral'),
    assigned: rows.filter((r) => r.assignedTo && isOpenInteraction(r)).length,
  };
}

/**
 * THE ORDER COMMENTS ARE READ IN IS A DECISION, so it is a control.
 *
 * Newest first is the platform's order and the one that matches what somebody
 * half-remembers scrolling past, which is why it is the default. It is also
 * the worst possible order for clearing a backlog: the oldest unanswered
 * question is the one that has cost the most, and it is at the bottom.
 */
const COMMENT_SORTS = {
  newest: (a, b) => new Date(b.at) - new Date(a.at),
  oldest: (a, b) => new Date(a.at) - new Date(b.at),
  unanswered: (a, b) => (a.answered === b.answered)
    ? new Date(a.at) - new Date(b.at)
    : (a.answered ? 1 : -1),
};

/**
 * THE ORDER TAGS ARE READ IN, for the same reason comments have one.
 *
 * Mentions and story mentions came back newest first and only newest first,
 * over a list that runs to two hundred rows on this fixture alone. Newest is
 * the right default — it is the platform's own order, and it matches what
 * somebody half-remembers scrolling past — but it is the wrong order for
 * every other question anybody brings to this screen:
 *
 *   "What have we not got to yet?" is at the BOTTOM of newest-first, which
 *   is how a backlog becomes permanent: the oldest unanswered tag is the one
 *   that has cost the most and the one nobody ever scrolls to.
 *
 *   "Which of these matters?" is reach, and reach is scattered through a
 *   list ordered by time. A 184k-follower tag and a 40-follower tag are the
 *   same size on this grid and in this order.
 *
 * EVERY COMPARATOR ENDS THE SAME WAY, and that is not tidiness. These lists
 * are paged. A comparator that leaves ties in an arbitrary order lets the
 * same row appear on page two and page three while another never appears at
 * all — and ties are the common case here, not the edge: `followerCount` is
 * null for anybody we cannot size, and `handled` has five values across two
 * hundred rows. So each one falls through to the timestamp and then to the
 * ref, which is unique.
 */
const tieBreak = (a, b) => (new Date(b.at) - new Date(a.at))
  || String(a.refId).localeCompare(String(b.refId));

export const TAG_SORTS = {
  newest: tieBreak,
  oldest: (a, b) => (new Date(a.at) - new Date(b.at))
    || String(a.refId).localeCompare(String(b.refId)),
  /* Unknown reach sorts as zero rather than being dropped or floated: a
   * person we cannot size is not a person with no audience, but they are
   * also not evidence that this tag is the one to read first. The screens
   * that print the number already say "unknown" where it is unknown. */
  reach: (a, b) => ((b.followerCount ?? 0) - (a.followerCount ?? 0)) || tieBreak(a, b),
  /* Still open first, oldest of those first — the backlog order. Within the
   * answered half, newest first, because that half is being scanned rather
   * than worked through. */
  open: (a, b) => {
    const aOpen = isOpenInteraction(a);
    const bOpen = isOpenInteraction(b);
    if (aOpen !== bOpen) return aOpen ? -1 : 1;
    if (aOpen) {
      return (new Date(a.at) - new Date(b.at))
        || String(a.refId).localeCompare(String(b.refId));
    }
    return tieBreak(a, b);
  },
  /*
   * P0 FIRST, AND WITHIN A BAND THE OLDEST FIRST.
   *
   *   "so i can targer P0 1st and then others"
   *
   * NEWEST-FIRST INSIDE A BAND WOULD BE WRONG AND IT WOULD BE INVISIBLE.
   * Every other order on this screen is newest-first, so copying it here
   * reads as consistent — and it would quietly bury the oldest P0, which is
   * the single row this order exists to surface. Somebody working a band is
   * working through it, not scanning it, and the one that has waited
   * longest is the one that goes next.
   *
   * CLOSED WORK DOES NOT JUMP THE QUEUE. A finished P0 is not work, and
   * sorting purely on the band would put a pile of dealt-with fires above
   * every open thing on the screen. Open first, then the band, then age.
   */
  urgent: (a, b) => {
    const aOpen = isOpenInteraction(a);
    const bOpen = isOpenInteraction(b);
    if (aOpen !== bOpen) return aOpen ? -1 : 1;
    const band = PRIORITY_RANK[priorityOf(a)] - PRIORITY_RANK[priorityOf(b)];
    if (band) return band;
    if (aOpen) {
      return (new Date(a.at) - new Date(b.at))
        || String(a.refId).localeCompare(String(b.refId));
    }
    return tieBreak(a, b);
  },
};

/** The order a screen may ask for, and what it is called on screen. */
export const TAG_SORT_OPTIONS = [
  { key: 'newest', label: 'Newest first' },
  { key: 'oldest', label: 'Oldest first' },
  { key: 'reach', label: 'Furthest reach first' },
  { key: 'open', label: 'Still open first' },
  { key: 'urgent', label: 'Most urgent first' },
];

/**
 * Refuses an order nobody defined rather than silently serving another one:
 * a screen that asks for `?sort=reach` and gets newest back looks like a
 * product that ignores its own controls.
 */
function tagSort(sort) {
  const pick = TAG_SORTS[sort ?? 'newest'];
  if (!pick) {
    throw new FixtureError('VALIDATION_FAILED', 'That is not an order these can be read in.', 422);
  }
  return pick;
}

/**
 * WHICH OF THE THREE REPLY ACTS APPLIES, derived from the object itself.
 *
 * Everything here maps onto something the backend can actually perform. A
 * fourth option — "reply to a post we were tagged in by DM", say — would be
 * a button that cannot work, and a prototype that offers one teaches the
 * wrong shape to everybody who builds against it.
 */
function replyTargets(row) {
  const ref = String(row.refId);
  if (ref.startsWith('stm-')) {
    return [{
      key: 'dm', where: 'dm',
      label: 'Reply in the DM',
      audience: 'Only them',
      line: 'Goes to them as a direct message, in the conversation the story arrived in.',
    }];
  }
  if (ref.startsWith('cmt-')) {
    return [{
      key: 'comment_reply', where: 'nested',
      label: 'Reply to the comment',
      /*
       * WHO READS IT, then WHERE IT LANDS. These two fields held the same
       * sentence, and the composer prints both \u2014 so the one target that
       * cannot be chosen said the same thing to somebody twice, in bold and
       * then in grey, which reads as a rendering fault rather than emphasis.
       * They are different facts and the first one is the stake.
       */
      audience: 'Them, and anybody who opens that comment',
      line: 'Published under their comment, on your own post.',
    }];
  }
  if (ref.startsWith('mnt-')) {
    if (row.kind === 'comment') {
      /* WHOSE POST IT LANDS ON IS NOT ALWAYS THEIRS. This said "on their
       * post" for every comment mention, including the ones left under our
       * own — on a panel headed "On a post of yours", above a comment
       * section of ours. Where it goes is the one thing this line is for. */
      const where = row.ours ? 'on your own post' : 'on their post';
      return [{
        key: 'mention_comment_reply', where: 'nested',
        label: 'Reply to the comment',
        audience: 'Them, and anybody who opens that comment',
        line: `Published under their comment, ${where}.`,
      }];
    }
    /*
     * TWO TARGETS, AND THE DIFFERENCE IS WHO READS IT.
     *
     * These were written as two actions — "Comment on their post" and "Reply
     * to a comment that tagged you" — which names the mechanism and buries
     * the stake. The mechanism is nearly identical; the AUDIENCE is not, and
     * it is the whole decision. A top-level comment is addressed to the
     * post's entire readership, which on a 2.1M-follower round-up is a public
     * statement. A reply reaches one person in a thread most readers never
     * open. Choosing wrong is not a formatting mistake.
     *
     * So the audience leads and the mechanism explains it, rather than the
     * other way round.
     */
    const targets = [{
      key: 'mention_media_comment', where: 'top',
      label: 'Everybody reading the post',
      audience: 'Everybody reading the post',
      line: 'A new comment of our own, at the top level, in public under their post.',
    }];
    const tagged = taggedCommentsFor(row);
    if (tagged.length) {
      const who = tagged.length === 1 ? tagged[0].handle : `${tagged.length} people who tagged you`;
      targets.push({
        key: 'mention_comment_reply', where: 'nested',
        label: tagged.length === 1 ? `Mainly ${who}` : `One of the ${who}`,
        audience: tagged.length === 1 ? `Mainly ${who}` : `One of the ${who}`,
        line: 'Sits under their comment, where most readers never expand the replies.',
      });
    }
    return targets;
  }
  return [];
}

/**
 * THE SAME EVENT'S OTHER ROW.
 *
 * A tag left under our own post arrives twice — once down the mentions edge
 * and once down our own post's comments edge — and both rows are real, both
 * are shown, and each is the subject of its own screen. `commentRefId` is the
 * join, written on the mention because the mention is the row that knows it
 * is a duplicate.
 *
 * Everything that observes a fact about the event has to write it to both or
 * the two screens disagree about the same sentence: answered on Mentions,
 * still waiting on Our posts, and nobody able to say which is lying.
 */
function twinOf(row) {
  if (!row) return null;
  if (row.commentRefId) return findInteraction(row.commentRefId).row;
  const mention = state.mentions.find((m) => m.commentRefId === row.refId);
  return mention ?? null;
}

/** The comment thread a published reply belongs in, down either row. */
function commentThreadOf(row) {
  if (!row) return null;
  if (row.conversationRefId) return row.conversationRefId;
  return twinOf(row)?.conversationRefId ?? null;
}

/**
 * EVERY COMMENT ON ONE POST, WITH WHAT WE SAID BACK UNDER EACH.
 *
 * The replies are read out of the comment's own thread — a `comment_thread`
 * conversation, which is NOT a direct message and is deliberately not in the
 * inbox — and come back on the row rather than beside it, because a reply
 * read anywhere other than under the comment it answers is a reply somebody
 * has to match up by hand.
 */
/** The Instagram account our replies go out as. Never a literal. */
function ourHandle() {
  return F.CHANNELS.find((c) => c.platform === 'instagram')?.handle ?? null;
}

function commentsWithReplies(postRefId) {
  return (state.postComments[postRefId] || []).map((row) => ({
    ...row,
    replies: (state.messages[row.conversationRefId] || [])
      .filter((m) => m.direction === 'outbound')
      .map((m) => ({
        refId: m.refId, at: m.sentAt, by: m.authorName || null,
        body: m.body || null, note: m.note || null,
        /* WHO IT WENT OUT AS. The section draws a reply as what it is —
         * another comment, published by the business account — and the
         * employee's name stays in the grey line beside the time. The
         * account published it; a person wrote it; both are true and the
         * second is the half Instagram cannot show. */
        as: ourHandle(),
      })),
  }));
}

/**
 * THE COMMENT SECTION THE MENTION SITS IN — ours in full, theirs as given.
 *
 * Returns null only where there is nothing honest to show, which is a mention
 * on somebody else's post for which the platform kept us nothing.
 *
 * ON OUR OWN POST we hold the real thing: names, readings, owners, replies.
 * This used to return an empty list and a pointer at the Our posts screen,
 * on the reasoning that a stripped copy of our own data is worse than a link
 * to the real one. That reasoning was sound and the conclusion was still
 * wrong, because the premise did not hold: nothing forces the copy to be
 * stripped. Somebody who opens a tag that was left under their own post is
 * reading one comment out of a conversation, and the rest of that conversation
 * is the context for every decision they are about to make — whether the same
 * question was already answered three comments down, whether the room is
 * piling on, whether this is one person or a pattern. Sending them to another
 * screen to find that out spends a click and loses the reply they came to
 * write. So the section is drawn where they are, in the same shape and by the
 * same component as the Our posts screen, and the link to the full screen
 * stays underneath it for the moderation this panel does not do.
 *
 * ON SOMEBODY ELSE'S POST most of it is anonymous, because Instagram only
 * names the comments that tagged us. `shown` and `total` are both reported
 * because they are rarely equal and the difference is the whole caveat.
 * `withoutText` counts the comments the platform returned with no text at
 * all — they are dropped rather than drawn as empty bubbles, and counted
 * rather than silently lost, since "fifty kept, forty-eight readable" is a
 * fact about the room.
 */
function mentionRoom(mention, { here = mention.refId } = {}) {
  if (mention.ours) {
    const postRefId = mention.mediaRefId ?? null;
    const post = postRefId ? F.POSTS.find((p) => p.refId === postRefId) ?? null : null;
    /*
     * WHICH COMMENT IS THE ONE THEY OPENED. A mention on our own post has a
     * comment row of its own — same person, same words, same second, down a
     * different edge — and `commentRefId` is the join. Without it the
     * section would draw the opened comment as just another row and leave
     * somebody hunting their own tag in their own comment section.
     */
    const marked = here === null ? null : (mention.commentRefId ?? null);
    /*
     * NEWEST FIRST AT THE TOP LEVEL, the same way round as every other list
     * in this product and the same way round as the grid somebody arrived
     * from.
     *
     * This read oldest-first on the argument that a comment section is a
     * conversation rather than a queue. The argument holds for a reply under
     * a comment \u2014 two people talking, where backwards is nonsense \u2014 and
     * those are still oldest-first below. It does not hold for the top
     * level, which is not one conversation: it is N people each saying one
     * thing, and the only one that can still be acted on is the newest. Read
     * oldest-first, the thing somebody opened this section to find is at the
     * bottom of it, under however many comments arrived before it.
     *
     * It also made our own reply, which is always the newest thing here,
     * the last row on the screen \u2014 on the screen whose whole point is that
     * what we published is a comment and is drawn as one.
     */
    const comments = commentsWithReplies(postRefId)
      .map((row) => ({
        ...row,
        here: marked !== null && row.refId === marked,
        /* The tag's own row, so the section can step to a sibling tag
         * without anybody closing anything. Derived, never stored twice. */
        mentionRefId: state.mentions.find((m) => m.commentRefId === row.refId)?.refId ?? null,
      }))
      .sort((a, b) => new Date(b.at) - new Date(a.at));
    return {
      ours: true,
      postRefId,
      postCaption: post?.caption ?? null,
      comments,
      here: marked,
      shown: comments.length,
      /* What Instagram says the post has, against what arrived since the
       * account was connected. The gap is the same caveat Our posts makes
       * in words, and it is not ours to hide on a smaller screen. */
      total: post?.commentCount ?? comments.length,
    };
  }
  /*
   * ──────────────────────────────────────────────────────────────────────
   * THE SECTION EXISTS EVEN WHEN INSTAGRAM GIVES US NOTHING AROUND IT.
   *
   * This used to be `if (!held) return null`, and `held` is the bundle of
   * OTHER PEOPLE'S comments the comment edge happened to hand over for this
   * post. Five of the six tags on somebody else's post have no such bundle
   * \u2014 so five of six opened with no comment section at all, and the reply
   * somebody had just published appeared only as a grey line of prose on
   * the right, in a product whose whole claim is that a public reply is a
   * comment and is drawn as one.
   *
   * What we hold is never nothing. The comment that tagged us is a comment:
   * we have its words, its author, its time, what we made of it. The reply
   * we sent is a comment: we published it. Two rows is a comment section,
   * and it is the only one that was ever being asked for here \u2014 what was
   * said to us, and what we said back, in the shape the app would show it.
   *
   * `held` now only decides how much CONTEXT surrounds those rows, which is
   * what it always was. Where there is none, the section says so rather
   * than implying the post had two comments on it.
   * ──────────────────────────────────────────────────────────────────────
   */
  const held = F.MENTION_POST_COMMENTS[mention.refId] ?? null;

  /*
   * ONE COMMENT SECTION, NOT A ROOM AND A SIBLING LIST BESIDE IT.
   *
   * The anonymous comments and the mentions are the same post's comments —
   * splitting them into two blocks would make somebody reconstruct the order
   * themselves to answer the only question the section is here to settle:
   * what was the mood of the thread around the thing we were tagged in. So
   * every mention on this post is spliced in where its timestamp puts it, and
   * carries what the anonymous ones cannot — a name, a state, an owner and a
   * reply.
   */
  const anonymous = (held?.comments ?? [])
    /* Text is optional on this edge and no field combination recovers it.
     * Dropped rather than drawn as an empty bubble, and counted. */
    .filter((c) => typeof c.text === 'string' && c.text.trim())
    .map((c) => ({ ...c, body: c.text, anonymous: true, mine: false }));

  /*
   * AND WHAT WE PUBLISHED UNDER THIS POST, DRAWN AS WHAT IT IS.
   *
   * Replying to a tag on somebody else's post does not send a message and
   * does not open a thread. It publishes A COMMENT — either a new one at the
   * top level, addressed to everybody reading the post, or one sitting under
   * the comment that tagged us. Two different places in the same section,
   * and until now neither of them was drawn there.
   *
   * What was drawn instead came from reading `lastReply` off the row that
   * sent it and indenting it under that row, whatever had actually been
   * chosen. So a top-level comment — a public statement under a post with
   * 2.1M readers — appeared as a private-looking indent under somebody
   * else's words, and a tag in a CAPTION, which has no row in this section
   * at all, had its reply appear nowhere.
   *
   * These two lists put each reply where it really is. The target chosen in
   * the composer is the only thing that decides, because it is the only
   * thing that decided on Instagram.
   */
  const published = state.mentions
    .filter((m) => m.mediaRefId === mention.mediaRefId)
    .filter((m) => m.lastReply?.body && m.lastReply.target !== 'dm')
    .map((m) => ({ ...m.lastReply, from: m.refId }));

  /* Under the comment it answers, wherever it was sent from. A caption tag
   * and a comment tag on the same post can both reply under the same
   * comment, and the thread is the thread.
   *
   * OLDEST FIRST HERE, and newest first above it. These are not the same
   * list read two ways: the top level is N people each saying one thing, so
   * the newest is the one still worth acting on; a reply chain is two people
   * talking, and talk read backwards is not talk. Every app that has both
   * does both, which is why neither needs explaining to anybody. */
  const nestedUnder = (commentRefId) => published
    .filter((r) => r.target === 'mention_comment_reply' && r.commentRefId === commentRefId)
    .map((r) => ({
      refId: `${r.from}-reply`,
      at: r.at,
      by: r.by ?? null,
      body: r.body,
      note: r.note ?? null,
      as: ourHandle(),
    }))
    .sort((a, b) => new Date(a.at) - new Date(b.at));

  /*
   * AND IN THE STREAM, LEVEL WITH EVERYBODY ELSE'S. A comment of ours under
   * their post is a comment: same width, same place in the order, our own
   * handle on it. The person who wrote it is named in the grey line, because
   * the account published it and a colleague composed it, and that second
   * half is the half Instagram does not keep.
   *
   * No like count. We have one for the comments the platform handed us and
   * none for one we just sent, and a confident `0` is a claim rather than a
   * gap.
   */
  const said = published
    .filter((r) => r.target === 'mention_media_comment')
    .map((r) => ({
      refId: `${r.from}-comment`,
      body: r.body,
      at: r.at,
      handle: ourHandle(),
      displayName: F.ME.enterprise.enterprise?.name ?? null,
      anonymous: false,
      us: true,
      by: r.by ?? null,
      note: r.note ?? null,
      likeCount: null,
    }));

  const ours = state.mentions
    /*
     * COMMENTS ONLY. A caption mention is the POST, not a comment under it —
     * splicing it into its own comment section would put the thing you are
     * looking at inside the list of reactions to it. It sits above, where
     * Instagram puts it and where this screen already draws it.
     */
    .filter((m) => m.mediaRefId === mention.mediaRefId && m.kind === 'comment')
    /*
     * THE SAME FIELD NAMES AS A COMMENT ON OUR OWN POST, because one
     * component draws both and a row that calls its words `text` here and
     * `body` there is a row that needs two renderers. The two sections
     * differ in what the platform GIVES us, never in what a row is called.
     */
    .map((m) => ({
      refId: m.refId,
      body: m.withheld ? null : m.caption,
      withheld: m.withheld ?? null,
      at: m.at,
      likeCount: m.likeCount,
      handle: m.handle,
      displayName: m.displayName,
      anonymous: false,
      /* The one that was opened. It is in the stream like everything else,
       * marked rather than lifted out of it — its place in the order is part
       * of what the section is showing. Null at post level, where none of
       * them is "the one you came in through". */
      here: here !== null && m.refId === here,
      /* It is a tag in its own right, so the section can step to it. */
      mentionRefId: m.refId,
      kind: m.kind,
      mood: m.mood,
      category: m.category,
      /* What we made of it, which the section draws on one line. It was left
       * off this map while `category` was copied across, so a tagged row on
       * somebody else's post showed the category with nothing after it. */
      reading: m.reading ?? null,
      correction: m.correction ?? null,
      answered: Boolean(m.replied),
      answeredBy: m.lastReply?.by ?? null,
      handled: m.handled,
      handledBy: m.handledBy,
      assignedTo: m.assignedTo ?? null,
      /* Copied beside the owner, because these two are one fact on screen:
         a row that knows who has it and not how urgent it is draws the
         chip off a field it was never given and prints the default for
         everything, including the fires. */
      priority: priorityOf(m),
      /*
       * WHAT WE SAID BACK, HERE TOO. A tag on somebody else's post has no
       * comment thread of ours to read replies out of — the reply is
       * published on their media and all we hold is the record of sending
       * it. That record is enough to draw it under the comment, which is
       * where it is, and leaving it off would have made the one section
       * that CAN show what we said and the one that cannot look like two
       * different designs again.
       */
      replies: nestedUnder(m.refId),
      /*
       * WHERE OUR REPLY WENT, when it did not go under this comment. A
       * top-level comment is in the stream below rather than indented here,
       * so this row must not also print "answered, but we hold nothing" —
       * we hold it, a few rows down, which is where it is.
       */
      repliedAtTopLevel: m.lastReply?.target === 'mention_media_comment',
    }));

  /*
   * NEWEST FIRST, the same as the section on our own post and the same as
   * the grid somebody came from. One order for one component: this section
   * and that one are drawn by the same code, and sorting them opposite ways
   * would mean the same screen taught two habits depending on whose post
   * the tag was on.
   *
   * What it buys here specifically: the tag that was opened is usually among
   * the newest things on the post, and the reply we published is always the
   * newest. Both were at the bottom, under every anonymous comment the
   * platform happened to hand over.
   */
  const comments = [...anonymous, ...ours, ...said]
    .sort((a, b) => new Date(b.at) - new Date(a.at));

  /* Genuinely nothing: a caption tag on somebody else's post that we have
   * not answered. There is no section to draw and no sentence worth saying
   * about its absence. */
  if (!comments.length) return null;

  return {
    ours: false,
    comments,
    /* Both numbers, because they are rarely equal and the gap is the whole
     * caveat. `kept` counts what the platform handed over for this mention;
     * `total` is what it says the post has. */
    shown: comments.length,
    withoutText: held ? held.comments.length - anonymous.length : 0,
    kept: (held?.comments.length ?? 0) + ours.length,
    /*
     * NULL IS NOT ZERO. With no bundle we do not know how many comments the
     * post has, and `0` would be a claim. The section prints what it is
     * showing and says nothing about a total it was never told.
     */
    total: held?.total ?? null,
    tagged: ours.length,
    /* True when Instagram holds more than we were given — not when we merely
     * dropped a textless one, which is a different loss and already counted. */
    truncated: held ? held.total > held.comments.length + ours.length : false,
    /*
     * AND WHY THE SECTION IS SHORT. Two rows under a post with four hundred
     * comments reads as a quiet post unless something says otherwise, and
     * what it would be saying is false.
     */
    onlyWhatTaggedUs: !held,
  };
}

/**
 * WHERE THIS MENTION SITS, so the detail can go up a level.
 *
 * Somebody opens one complaint and reads a comment section full of people
 * saying the same thing. The next question is never about that comment — it
 * is "how many of these are there and who has them", and from inside one
 * mention there was no way to ask it. This is the handful of facts the crumb
 * needs; the post view itself is `mentionPost`.
 *
 * ONLY WHEN THERE IS SOMETHING TO GO UP TO. A post where we were tagged once
 * has no second level: offering one would promise a screen that says exactly
 * what the one behind it already said.
 */
function postContext(mention) {
  if (!mention.mediaRefId) return null;
  const rows = state.mentions.filter((m) => m.mediaRefId === mention.mediaRefId);
  if (rows.length < 2) return null;
  return {
    mediaRefId: mention.mediaRefId,
    ours: Boolean(mention.ours),
    ownerHandle: mention.ours ? null : mention.mediaOwnerHandle ?? null,
    tags: rows.length,
    open: rows.filter((m) => isOpenInteraction(m)).length,
    unanswered: rows.filter((m) => !m.replied).length,
  };
}

/**
 * The comments that tagged us under the same post, as reply targets.
 *
 * Derived rather than stored: these are mention rows in their own right, and
 * a second hand-written copy of them on the parent was how the two could fall
 * out of step. A caption mention can be answered by replying under any of
 * them, so all of them are offered — except itself, which is not a comment.
 */
function taggedCommentsFor(row) {
  if (!row.mediaRefId) return [];
  /*
   * THE COMMENT WE WERE TAGGED IN IS ONE OF THE COMMENTS WE CAN REPLY UNDER
   * — usually the only one anybody means.
   *
   * This excluded `row` itself. For a caption mention that changes nothing,
   * because a caption is not a comment and was never in the list. For a
   * mention INSIDE a comment — which is most of them — it removed the one
   * answer: the reply target for those is "reply to the comment", the comment
   * is the mention, and the picker that was supposed to choose it was handed
   * an empty list. The composer then asked for a choice it could not offer,
   * and Send came back "Pick the comment to reply to."
   *
   * The `kind === 'comment'` filter is what keeps a caption mention out, so
   * there is nothing left for a self-check to do.
   */
  return state.mentions
    .filter((m) => m.mediaRefId === row.mediaRefId && m.kind === 'comment')
    .sort((a, b) => new Date(a.at) - new Date(b.at))
    .map((m) => ({
      refId: m.refId, handle: m.handle, at: m.at,
      body: m.withheld ? null : m.caption,
      replied: Boolean(m.replied),
      assignedTo: m.assignedTo ?? null,
      /* Copied beside the owner, because these two are one fact on screen:
         a row that knows who has it and not how urgent it is draws the
         chip off a field it was never given and prints the default for
         everything, including the fires. */
      priority: priorityOf(m),
    }));
}

/**
 * THE HANDLES ALREADY IN THE ROOM.
 *
 * Offered as chips so nobody retypes a username they are looking straight at.
 * Getting one character wrong in an @mention does not fail loudly — it
 * silently tags nobody, or tags a stranger — and the people most likely to be
 * mistyped are exactly the ones on screen.
 */
function replyHandles(row) {
  const out = [];
  const add = (handle, why) => {
    if (!handle || out.some((h) => h.handle === handle)) return;
    out.push({ handle, why });
  };
  add(row.handle, row.refId.startsWith('cmt-') ? 'wrote this comment' : 'mentioned you');
  for (const comment of taggedCommentsFor(row)) add(comment.handle, 'tagged you under it');
  if (row.conversationRefId) {
    const conversation = findConversation(row.conversationRefId);
    add(conversation?.customer?.handle, 'in this conversation');
  }
  return out;
}


/*
 * EVERY ITEM GETS ITS TRAIL AT STARTUP, derived from the state the fixture
 * declares. Doing it here rather than writing the arrays out by hand in
 * eye.js means a fixture row and its history can never be edited out of step
 * with each other — there is one place that decides what "closed by Jo Mara
 * at 04:00" implies about the past.
 */
for (const row of state.storyMentions) {
  row.history = seedHistory(row, { repliedInDm: true });
}
for (const row of [...state.mentions, ...Object.values(state.postComments).flat()]) {
  row.history = seedHistory(row);
}
/* Placed below CLOSED_STATES and seedHistory rather than beside `state`:
 * both are `const`, so seeding up there ran inside their dead zone. */

/*
 * ══════════════════════════════════════════════════════════════════════════
 *  A SPREAD OF PRIORITIES, AND WHAT IT IS AND IS NOT
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Every row would otherwise read P2, which is correct for a product on its
 * first day and useless for looking at one: a facet where one chip holds
 * everything and three hold nothing cannot be judged, and neither can an
 * order that never reorders anything.
 *
 * THIS IS A STAND-IN FOR JUDGEMENTS PEOPLE MADE, NOT A RULE THE PRODUCT
 * APPLIES. Nothing in the running product derives a priority from a
 * category or a mood, and nothing should: the whole argument for the field
 * is that a person knows something the reading does not — that this
 * complaint is about a refund, that this question is from a journalist. It
 * is shaped off the reading here only so the spread looks like one a team
 * would produce rather than a shuffle, and so the rows carrying P0 are ones
 * a reader would agree deserve it.
 *
 * NO HISTORY IS WRITTEN FOR IT, deliberately. A seeded trail entry would
 * claim somebody made this decision at a time they did not, on the one
 * screen whose entire job is to be believed. These rows look exactly like
 * work nobody has re-prioritised yet, which is what they are.
 *
 * DETERMINISTIC. Derived from the row's own fields, so it is the same on
 * every load — a prototype where the urgent rows move between reloads is
 * one nobody can screenshot, compare or test.
 */
function seededBand(row) {
  const waiting = !isClosedInteraction(row);
  if (!waiting) return null;
  /* Abuse aimed at the business, and angry complaints, are the two a team
     pulls forward first. */
  if (row.category === 'abuse') return 'P0';
  if (row.category === 'complaint' && row.mood === 'unhappy') return 'P0';
  if (row.category === 'complaint') return 'P1';
  if (row.category === 'enquiry' && (row.followerCount ?? 0) >= 50000) return 'P1';
  /* Praise needs answering and nothing breaks if it waits a day. */
  if (row.category === 'praise') return 'P3';
  return null;
}
for (const row of [
  ...state.storyMentions, ...state.mentions,
  ...Object.values(state.postComments).flat(),
]) {
  const band = seededBand(row);
  if (band) row.priority = band;
}
for (const row of [...state.conversations, ...state.eyeConversations]) {
  if (row.status !== 'open') continue;
  /*
   * OFF THE READING, NOT OFF THE LANE, and the difference showed up the
   * moment it was drawn. Seeding by lane put every band inside the three
   * lanes nobody opens first and left `needs_you` — the lane this screen
   * opens on — entirely P2, so the default view of the default screen
   * showed the feature as having changed nothing.
   *
   * `complaints`, plural: the lane keys are in `LANES`, and the singular
   * spelled here first matched nothing at all.
   */
  const reading = row.reading || {};
  if (row.lane === 'abuse' || reading.trajectory === 'escalating') row.priority = 'P0';
  else if (reading.mood === 'unhappy') row.priority = 'P0';
  else if (row.lane === 'complaints' || row.lane === 'opportunities') row.priority = 'P1';
  else if (row.lane === 'praise' || reading.trajectory === 'closing') row.priority = 'P3';
}

/**
 * WHAT A SAVED REPLY IS ALLOWED TO CARRY, CHECKED ON THE WAY IN.
 *
 * The important rule is the last one: a body may only name variables that
 * exist. Refusing `{{order_id}}` at save time is the only place this can be
 * caught — by the time it is in the library somebody is reading it to a
 * customer, and an unknown variable fills as nothing, so "your order
 * {{order_id}} is on its way" would quietly go out as "your order is on its
 * way" with the number silently dropped. That is worse than a brace: it
 * reads as correct and is not.
 */
function validatedScope(scope) {
  if (scope === undefined || scope === null) return null;
  if (!REPLY_SCOPES.includes(scope)) {
    throw new FixtureError('VALIDATION_FAILED', 'Say whether this is yours alone or the team\u2019s.', 422);
  }
  return scope;
}

function validatedReply({ title, body, answers = null }, { refId = null } = {}) {
  const cleanTitle = String(title ?? '').trim();
  const cleanBody = String(body ?? '').trim();
  if (!cleanTitle) {
    throw new FixtureError('VALIDATION_FAILED', 'Give it a name you will recognise in a list.', 422);
  }
  if (cleanTitle.length > 80) {
    throw new FixtureError('VALIDATION_FAILED', 'Keep the name under 80 characters.', 422);
  }
  if (cleanBody.length < 10) {
    throw new FixtureError('VALIDATION_FAILED', 'The reply itself is too short to be useful.', 422);
  }
  if (cleanBody.length > 900) {
    throw new FixtureError('VALIDATION_FAILED', 'Keep a saved reply under 900 characters.', 422);
  }
  const known = new Set(F.REPLY_VARIABLES.map((v) => v.key));
  const unknown = F.replyVariablesIn(cleanBody).filter((key) => !known.has(key));
  if (unknown.length) {
    throw new FixtureError(
      'UNKNOWN_VARIABLE',
      `There is nothing to fill {{${unknown[0]}}} with, so it would go out empty. `
      + `Use one of: ${[...known].map((k) => `{{${k}}}`).join(', ')}.`,
      422,
    );
  }
  /*
   * WHICH QUESTION THIS ANSWERS, CHECKED \u2014 because nothing downstream does.
   *
   * `answers` is matched by string against the question keys on the
   * Dashboard, and an unrecognised one does not fail: it simply never
   * matches, so the question goes on showing "write one answer" beside a
   * library that already holds the answer. A field whose only failure mode
   * is silence has to be refused at the door.
   */
  const question = answers === null || answers === '' ? null : String(answers);
  if (question && !F.UNANSWERED.some((q) => q.key === question)) {
    throw new FixtureError('VALIDATION_FAILED', 'That is not a question we have counted.', 422);
  }
  /*
   * AND ONLY ONE REPLY CAN BE THE ANSWER. The Dashboard resolves a question
   * to a reply with `find`, so a second one claiming the same question is
   * not a second answer \u2014 it is an answer nobody will ever be shown, chosen
   * by array order. Refused here, naming the one that already holds it, so
   * the fix is obvious rather than mysterious.
   */
  if (question) {
    const taken = state.savedReplies.find((r) => r.answers === question && r.refId !== refId);
    if (taken) {
      throw new FixtureError(
        'VALIDATION_FAILED',
        `\u201c${taken.title}\u201d already answers that question. Change that one, or pick another question.`,
        422,
      );
    }
  }
  return { title: cleanTitle, body: cleanBody, answers: question };
}

/** The variables a row uses, derived rather than stored — the body is the
 * only copy, and a stored list would drift the first time one is edited. */
const withVariables = (row) => ({ ...row, variables: F.replyVariablesIn(row.body) });

/* ──────────────────────────────────────────────────────────────────────────
 * WHOSE SAVED REPLY IT IS.
 *
 * Who is signed in, as an employee reference. A saved reply's owner is this
 * and never the name printed on it: two people called Sam, or one person who
 * changes theirs, and ownership would silently move.
 * ────────────────────────────────────────────────────────────────────────── */
const meRefId = () => F.ME.enterprise.employeeRefId ?? null;

/** Written by whoever is asking. Decided here, never by the screen. */
const isMine = (row) => Boolean(meRefId()) && row.authorRefId === meRefId();

/**
 * WHAT THIS PERSON MAY SEE: everything shared with the team, plus their own.
 *
 * Applied in every method that hands a reply out — the library AND the
 * composer — because a filter on one of them is not a rule, it is a
 * decoration on the screen that happens to have it.
 */
const visibleReplies = () => state.savedReplies.filter((r) => r.scope !== 'private' || isMine(r));

/**
 * ONLY THE AUTHOR MAY CHANGE OR DELETE ONE, WHATEVER THEY HOLD.
 *
 * This is not a permission check and must not be written as one.
 * `replies.manage` answers "may this person keep saved replies at all"; it
 * does not make anybody the editor of everybody else's words. An Owner with
 * every permission in the product still cannot rewrite what Jo wrote under
 * Jo's name — because the thing this product sells is that a form of words
 * has one person's name against it, and a library an owner can silently
 * rewrite is that claim withdrawn.
 *
 * The consequence is real and deliberate: a shared reply written by somebody
 * who has since left cannot be edited by anyone. See the note in the API
 * repo's future-implementations — handing an orphan on is a decision about
 * authorship, not a bug to patch here.
 */
function mustOwn(row) {
  if (!isMine(row)) {
    throw new FixtureError(
      'NOT_YOURS',
      `\u201c${row.title}\u201d was written by ${row.author}. Only they can change or delete it.`,
      403,
    );
  }
  return row;
}

const REPLY_SCOPES = ['team', 'private'];

/**
 * EVERYTHING WE KNOW ABOUT WHOEVER IS BEING ANSWERED.
 *
 * Two of these are about them, two are about us, and the asymmetry is the
 * point: we always know who is sending and which business it is sent as, and
 * we frequently do not know the name of the person receiving it. Instagram
 * does not attribute an ordinary comment at all, and a display name is
 * optional on the accounts it does attribute.
 *
 * `first_name` is only ever the first word. "Hi Priya" is a greeting; "Hi
 * Priya Raman" is a letter from a bank.
 */
function replyContext({ conversationRefId = null, interactionRefId = null } = {}) {
  let displayName = null;
  let handle = null;

  if (conversationRefId) {
    const conversation = findConversation(conversationRefId);
    displayName = conversation?.customer?.displayName ?? null;
    handle = conversation?.customer?.handle ?? null;
  } else if (interactionRefId) {
    const { row } = findInteraction(interactionRefId);
    displayName = row?.displayName ?? null;
    handle = row?.handle ?? null;
    /* A comment row carries the handle and nothing else; the person page
     * behind it may hold a name. Same person, two edges. */
    if (!displayName && handle) {
      displayName = state.mentions.find((m) => m.handle === handle)?.displayName ?? null;
    }
  }

  return {
    first_name: displayName ? String(displayName).trim().split(/\s+/)[0] : null,
    name: displayName,
    handle,
    me: String(F.ME.enterprise.person.name).trim().split(/\s+/)[0],
  };
}

/**
 * ══════════════════════════════════════════════════════════════════════════
 *  THE LOOP, AND IT BELONGS TO EITHER KIND OF FINDING.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * The half of this category that is missing everywhere, and the half that
 * gets a tool renewed: somebody says what was done, in a sentence,
 * append-only, and the before-and-after count is measured beside it.
 *
 * IT USED TO BE THE MOMENT PAGE'S ALONE, which made the product say that a
 * topic the Eye found is worth recording a decision against and a word
 * somebody here asked to be counted is not. That is exactly backwards: a
 * word gets watched BECAUSE somebody expects to act on it.
 *
 * ONE STORE, KEYED BY THE FINDING. `findingKey` is a moment's refId or a
 * watched word's key. `momentRefId` survives on the moment rows because
 * Today and the Dashboard join through it, and those two screens are about
 * the Eye's own findings rather than about somebody's word list — they
 * filter the rest out rather than printing a case file with no moment
 * behind it.
 */
function caseFileFor(findingKey) {
  return state.responses.find((r) => (r.findingKey ?? r.momentRefId) === findingKey) ?? null;
}

function recordOnFinding(findingKey, what, { countNow, title, link }) {
  const text = String(what ?? '').trim();
  if (!text) throw new FixtureError('VALIDATION_FAILED', 'Say what was done.', 422);
  if (text.length > 280) {
    throw new FixtureError('VALIDATION_FAILED', 'Keep it to 280 characters — it gets read back weeks later.', 422);
  }

  let response = caseFileFor(findingKey);
  if (!response) {
    response = {
      findingKey,
      /* Only a moment has one of these. A word's case file joins on
         `findingKey` and leaves this null on purpose. */
      momentRefId: findingKey.startsWith('mom-') ? findingKey : null,
      state: 'acting',
      openedAt: new Date().toISOString(),
      closedAt: null,
      actions: [],
      countAtOpen: countNow,
      countNow,
      verdict: 'untouched',
      verdictLine: null,
    };
    state.responses.push(response);
  }
  /* `noted`, always. Anything typed into a box is testimony — the only
   * `recorded` lines are the ones this product performed itself. */
  response.actions.push({
    at: new Date().toISOString(), by: F.ME.enterprise.person.name, kind: 'noted', what: text,
  });
  /* Doing something is what moves it out of `open`. The state is derived
   * from the record rather than set by a dropdown nobody updates. */
  if (response.state === 'open') response.state = 'acting';
  /*
   * AND THE VERDICT MOVES WITH IT. Leaving it on `untouched` meant a finding
   * somebody had just acted on still carried the badge "Nothing done yet"
   * and the line "nothing has been done with this" — the screen
   * contradicting the record directly underneath it, which is the one thing
   * a loop like this cannot afford to do.
   */
  if (response.verdict === 'untouched') {
    response.verdict = 'moving';
    /* The old line described the untouched state. A stale sentence is worse
     * than none; the counts underneath still say what is true. */
    response.verdictLine = null;
  }
  recordAudit('Recorded an action on a finding', title,
    { kind: 'decided', detail: text.slice(0, 60), link });
  return clone(response);
}

function closeFinding(findingKey, worked, { title, link }) {
  const response = caseFileFor(findingKey);
  if (!response) throw new FixtureError('NOTHING_TO_CLOSE', 'Record what was done before closing this.', 409);
  if (!response.actions.length) {
    throw new FixtureError('NOTHING_TO_CLOSE', 'Nothing was recorded against this, so there is nothing to close.', 409);
  }
  if (!['worked', 'did_not', 'unclear'].includes(worked)) {
    throw new FixtureError('VALIDATION_FAILED', 'Say whether it worked: worked, did_not or unclear.', 422);
  }
  response.state = 'closed';
  response.closedAt = new Date().toISOString();
  response.verdict = worked;
  recordAudit('Closed a finding', title, { kind: 'decided', detail: worked, link });
  return clone(response);
}

/**
 * ONE FINDING'S INTERACTIONS, SPLIT BY KIND — because three different
 * components draw them and three different sets of things can be done to
 * them. You can reply to a mention under your own post and you cannot reply
 * to a tag in somebody else's story, and that is a fact about the kind, not
 * about the layout. Splitting here rather than on the screen also keeps a
 * page from re-deriving the split out of refId prefixes, which is the data
 * layer's job.
 *
 * THE ROWS ARE THE SAME OBJECTS THE GRIDS DRAW, not a reduced summary of
 * them — so a card built from this has the reading, the owner, the notes
 * and the handled state it needs, and a star pressed here is the same star
 * as on the Mentions screen.
 */
/**
 * ORDERED BY FOLLOWING, BECAUSE THE TABLE SAYS IT IS.
 *
 * The line over the driver table reads "Ordered by following" and for a
 * while it was not: the fixtures held four hand-written accounts followed
 * by a tail appended in whatever order it was typed, and the page printed
 * them in file order. 96k sat above 140k under a sentence promising it
 * could not. Sorting here rather than in the renderer means every reader
 * of `drivers` gets the same order — the table, the note that says one
 * account is more than half of it, and the six that stand on the page.
 */
function byFollowing(drivers) {
  return [...(drivers ?? [])].sort((a, b) => (b.followerCount ?? 0) - (a.followerCount ?? 0)
    /* A stable tiebreak, so two accounts of the same size do not swap
       places between one load and the next. */
    || (b.posts ?? 0) - (a.posts ?? 0)
    || String(a.handle).localeCompare(String(b.handle)));
}

/**
 * ══════════════════════════════════════════════════════════════════════════
 *  WHERE A FINDING IS PILING UP
 * ══════════════════════════════════════════════════════════════════════════
 *
 * A finding says a thing is happening and how big it is. It does not say
 * WHERE, and where is the whole of what somebody does next: a hundred and
 * forty comments spread evenly over three posts is a campaign going well,
 * and the same hundred and forty with two thirds of them under one post
 * nobody has answered is a fire. The numbers are identical. Only the
 * distribution tells them apart, and reading a distribution by eye off a
 * list of interactions is exactly the manual work this screen exists to
 * remove.
 *
 * TWO KINDS OF PLACE, AND THEY ARE NOT ONE LIST.
 *
 *   our posts — measured in comments, which is a number the business can
 *               see in the Instagram app and recognise.
 *   accounts  — measured in how many times that account said it.
 *
 * Six hundred comments and nine posts are both "interactions" and are not
 * the same unit; ranking them against each other would put every post above
 * every account forever and teach nobody anything. One baseline each, one
 * list each, side by side.
 *
 * DERIVED HERE AND NOT ON THE PAGE. The share, the multiple and the flag
 * are a business rule — what counts as carrying more than its share — and a
 * rule computed in a renderer is a rule that exists once per renderer.
 */
function concentration(rows, value) {
  const whole = rows.reduce((sum, row, i) => sum + (value(row, i) ?? 0), 0);
  const expected = rows.length ? whole / rows.length : 0;
  const { hotTimes, hotFloor } = CONFIG.concentration;
  return {
    whole,
    expected,
    rows: rows
      .map((row, i) => {
        const count = value(row, i) ?? 0;
        /* One decimal. "2.4×" is a claim this number can support; "2.43×"
           is not, and a third digit invites somebody to act on the gap
           between two places that are the same place. */
        const times = expected > 0 ? Math.round((count / expected) * 10) / 10 : null;
        return {
          ...row,
          count,
          times,
          share: whole > 0 ? count / whole : 0,
          hot: times !== null && times >= hotTimes && count >= hotFloor,
        };
      })
      /* Biggest first, and the tiebreak is reach — among two accounts that
         both said it three times, the one more people heard is the one to
         open. Never by the multiple: a place with three of a hundred at 4×
         above a place with forty at 1.6× is the "big or just loud" mistake
         this product spends its copy warning about. */
      .sort((a, b) => b.count - a.count
        || (b.followerCount ?? b.likeCount ?? 0) - (a.followerCount ?? a.likeCount ?? 0)),
  };
}

/**
 * THE PLACES ONE FINDING LANDED ON.
 *
 * TWO LISTS, AND THE SECOND ONE IS NOT THE DRIVER TABLE AGAIN.
 *
 * It was. `accounts` came out of `drivers`, counted by `driver.posts` and
 * sorted by that instead of by following, which made "Who drove it" and
 * "Accounts" the same eighteen handles under two headings. The second one
 * taught nobody anything and quietly cost the first one its credibility:
 * a reader who notices that two sections are one table stops believing
 * either of them.
 *
 * So the off-our-posts half now comes from `ELSEWHERE`, which is a table of
 * PLACES — somebody else's post, or somebody's whole account when it is
 * spread over several of their things. It carries `voices`, how many
 * different accounts did the landing, which is the number that can never be
 * confused with a driver row.
 *
 *   ours      — our own media, joined by `momentRefId` for a spotted topic
 *               and by `watchKeys` for a watched word, because that is
 *               where the relationship lives. Measured in comments, which
 *               is a figure the business can see in the Instagram app.
 *   elsewhere — media and accounts we do not own, joined the same two ways.
 *               Measured in how many of this landed there.
 *
 * ONE BASELINE EACH, NEVER A MERGED RANKING. Six hundred comments under our
 * post and twenty-two mentions under somebody else's are both real and are
 * not the same unit; ranking them against each other would put every one of
 * our posts above every outside place forever.
 */
function placesFor({ momentRefId = null, watchKey = null } = {}) {
  const mine = (row) => (momentRefId && row.momentRefId === momentRefId)
    || (watchKey && (row.watchKeys ?? []).includes(watchKey));

  const posts = concentration(F.POSTS.filter(mine).map((post) => ({
    refId: post.refId,
    mediaType: post.mediaType,
    caption: post.caption,
    permalink: post.permalink,
    publishedAt: post.publishedAt,
    likeCount: post.likeCount,
    commentCount: post.commentCount,
    /* THE NUMBER THAT MAKES THIS ACTIONABLE. A busy post is not a problem;
       a busy post nobody has answered is. */
    unanswered: post.unanswered ?? 0,
    mood: post.mood ?? null,
  })), (post) => post.commentCount);

  const elsewhere = concentration(F.ELSEWHERE.filter(mine).map((place) => ({
    refId: place.refId,
    kind: place.kind,
    handle: place.ownerHandle,
    name: place.ownerName,
    /* Named `followerCount` because `concentration` breaks ties on it, and
       a place on somebody else's account is broken by how big they are. */
    followerCount: place.ownerFollowerCount,
    isVerified: place.ownerVerified === true,
    caption: place.caption,
    publishedAt: place.publishedAt,
    across: place.across,
    voices: place.voices,
    unanswered: place.unanswered ?? 0,
    landed: place.landed ?? 0,
  })), (place) => place.landed);

  return {
    posts: posts.rows,
    elsewhere: elsewhere.rows,
    expected: { posts: posts.expected, elsewhere: elsewhere.expected },
    /* What arrived with no place behind it at all: a direct message has no
       post to go and read, and on some findings it is most of the count.
       Said as a sentence under the lists rather than faked as a card. */
    landed: elsewhere.whole,
    hot: posts.rows.filter((row) => row.hot).length
      + elsewhere.rows.filter((row) => row.hot).length,
  };
}

/**
 * THE INTERACTIONS BEHIND A FINDING, SPLIT BY KIND AND NARROWED HERE.
 *
 * NARROWED HERE AND NOT ON THE PAGE, for the reason written over
 * `interactionCounts`: the number on a chip has to be the number of rows
 * that chip opens onto, and the only way to guarantee that is one
 * derivation rather than two. A finding page that filtered its own copy of
 * the rows would be the second implementation of `matchesFilter`, and the
 * first time a filter was added it would have it and the grids would not.
 *
 * THE COUNTS ARE OVER ALL OF THEM, never over what is left after the
 * filter. A chip whose number changes when you press a different chip
 * cannot be read as "this is what I would get", which is the one thing it
 * is for. Same rule as `mentions.list`.
 */
function splitSample(refIds, filters = []) {
  const ids = refIds ?? [];
  const me = F.ME.enterprise.employeeRefId;
  const all = {
    mentions: ids.map((id) => state.mentions.find((m) => m.refId === id)).filter(Boolean),
    stories: ids.map((id) => state.storyMentions.find((m) => m.refId === id)).filter(Boolean),
    sample: ids
      .map((id) => state.eyeConversations.find((c) => c.refId === id))
      .filter(Boolean)
      .map((c) => ({ ...c, window: F.windowFor(c) })),
  };
  const every = [...all.mentions, ...all.stories, ...all.sample];
  const narrow = (rows) => applyInteractionFilters(rows, filters, me);
  const kept = {
    mentions: narrow(all.mentions),
    stories: narrow(all.stories),
    sample: narrow(all.sample),
  };
  return {
    ...kept,
    interactionCounts: interactionCounts(every, me),
    held: every.length,
    matched: kept.mentions.length + kept.stories.length + kept.sample.length,
  };
}

export const source = {
  kind: 'fixtures',

  /* --- auth ------------------------------------------------------------- */

  auth: {
    /**
     * /auth/login: email OR mobile, plus a password. Three outcomes, returned
     * as a discriminated union — the caller branches on `outcome` and can
     * never misread one shape for another.
     *
     * The failure is deliberately identical for an unknown address and a wrong
     * password. Telling them apart is an account-enumeration oracle, and the
     * API gives one answer for both.
     */
    async login({ email, mobile, password }) {
      await wait();
      if (!email && !mobile) {
        throw new FixtureError('VALIDATION_FAILED', 'Send exactly one of email or mobile.', 422);
      }
      if (email && mobile) {
        throw new FixtureError('VALIDATION_FAILED', 'Send exactly one of email or mobile, not both.', 422);
      }
      if (!password) throw new FixtureError('VALIDATION_FAILED', 'A password is required.', 422);

      const account = F.ACCOUNTS.find((a) => a.email === String(email || '').toLowerCase());
      if (!account || account.password !== password) {
        throw new FixtureError('AUTH_INVALID_CREDENTIALS', 'That email and password do not match.', 401);
      }

      if (account.outcome === 'verification_required') {
        pending.set('ver-0001', account);
        return {
          outcome: 'verification_required',
          verificationRefId: 'ver-0001',
          deliveryChannel: 'email',
          maskedDestination: mask(account.email),
          expiresInSeconds: 600,
        };
      }

      if (account.outcome === 'enterprise_selection_required') {
        pending.set('sel-0001', account);
        return {
          outcome: 'enterprise_selection_required',
          selectionToken: 'sel-0001',
          enterprises: employmentsOf(account),
        };
      }

      return authenticated(account, account.enterpriseRefIds[0] ?? null);
    },

    /** /auth/verify — a spent challenge, then whichever outcome follows it. */
    async verify({ verificationRefId, code }) {
      await wait();
      const account = pending.get(verificationRefId);
      if (!account) throw new FixtureError('VERIFICATION_NOT_FOUND', 'That challenge has expired. Start again.', 404);
      if (code !== F.OTP) {
        throw new FixtureError('AUTH_CODE_INVALID', `That code is not right. The prototype accepts ${F.OTP}.`, 401);
      }
      pending.delete(verificationRefId);
      if (account.enterpriseRefIds.length > 1) {
        pending.set('sel-0001', account);
        return { outcome: 'enterprise_selection_required', selectionToken: 'sel-0001', enterprises: employmentsOf(account) };
      }
      return authenticated(account, account.enterpriseRefIds[0] ?? null);
    },

    async resend({ email, purpose }) {
      await wait();
      return { maskedDestination: mask(email), purpose, expiresInSeconds: 600 };
    },

    /**
     * /auth/select-enterprise. One business is still a choice the SERVER makes:
     * this is what scopes the token, and a session that skipped it holds an
     * unscoped one that 403s on every tenant route.
     */
    async selectEnterprise({ selectionToken, enterpriseRefId }) {
      await wait();
      const account = pending.get(selectionToken);
      if (!account) throw new FixtureError('AUTH_SESSION_REVOKED', 'That selection has expired. Sign in again.', 401);
      if (!account.enterpriseRefIds.includes(enterpriseRefId)) {
        throw new FixtureError('PERMISSION_DENIED', 'You are not employed by that business.', 403);
      }
      pending.delete(selectionToken);
      return authenticated(account, enterpriseRefId);
    },

    /** /auth/switch-enterprise — exists in the API, had no screen until now. */
    async switchEnterprise(enterpriseRefId) {
      await wait();
      const enterprise = F.ENTERPRISES.find((e) => e.refId === enterpriseRefId);
      if (!enterprise) throw notFound('ENTERPRISE');
      return authenticated({ staff: signedInAsStaff, enterpriseRefIds: [enterpriseRefId] }, enterpriseRefId);
    },

    /**
     * ══════════════════════════════════════════════════════════════════════
     *  SPEND A HANDOFF TOKEN — the other half of `platform.reachIn`.
     * ══════════════════════════════════════════════════════════════════════
     *
     * Called on the BUSINESS's origin, by the one page that exists to be
     * arrived at from the staff console. It is the front door the staff
     * reading band in `shared/reading.js` has been waiting for: that band is
     * gated on `actorKind === 'staff'`, and until this existed no staff
     * actor could be inside an enterprise portal at all, so the band was
     * visible to nobody and its probe had to forge a session to test it.
     *
     * IT WRITES THE BUSINESS'S LOG BEFORE IT HANDS ANYTHING BACK. The entry
     * is not a courtesy — it is the thing that makes the reach-in answerable
     * to the person whose customers' messages are about to be read. Written
     * here rather than by the screen, because a screen that forgets leaves
     * no trace at all, and the one time that matters is the time somebody
     * wanted there to be none.
     */
    async reachIn(token) {
      await wait();
      const claims = decodeClaims(token);
      if (!claims) {
        throw new FixtureError('REACH_TOKEN_INVALID',
          'That is not a way into this account.', 400);
      }
      if (!(Date.parse(claims.x) > Date.now())) {
        throw new FixtureError('REACH_TOKEN_EXPIRED',
          'That link has expired. Start again from the staff console.', 401);
      }
      const enterprise = F.ENTERPRISES.find((e) => e.refId === claims.e);
      if (!enterprise) throw notFound('ENTERPRISE');

      const result = authenticated({ staff: true, enterpriseRefIds: [claims.e] }, claims.e);
      /*
       * THE REASON TRAVELS WITH THE ACTOR, because the band across the top
       * of every screen prints it. A support person who has forgotten why
       * they are in somebody's inbox is the case this is for.
       */
      result.me.reach = { reason: claims.r, by: claims.w, startedAt: new Date().toISOString() };
      recordAudit('Wouch support reached into this account', null, {
        who: `${claims.w} (Wouch)`,
        role: 'Platform staff',
        detail: claims.r,
        kind: 'other',
      });
      return result;
    },

    /**
     * LEAVING, AND SAYING SO.
     *
     * A reach-in that is never closed reads in the log as support still
     * being in there — which after a week is either alarming or ignored,
     * and both are worse than a line saying when they left.
     */
    async stopReaching() {
      await wait();
      recordAudit('Wouch support left this account', null, {
        who: 'Wouch support',
        role: 'Platform staff',
        kind: 'other',
      });
      signedInAsStaff = false;
      return { outcome: 'ended' };
    },

    /** The businesses the current session may switch to. */
    async switchableEnterprises() {
      await wait();
      return clone(F.ENTERPRISES);
    },

    async me(portal) {
      await wait();
      if (portal === 'staff') return clone(F.ME.staff);
      /*
       * THE ENTITLEMENTS, WHICH WERE NEVER SENT.
       *
       * `shell.js` has always gated nav items on `me.features`, and `me` has
       * never carried the field — so the check read `me?.features &&` and
       * fell through to "show it" every single time. The `inbox` flag has
       * been inert since it was written, and anything added after it would
       * have been inert too, silently, with no error anywhere.
       *
       * Derived from the feature catalogue rather than stored twice, so
       * switching one off in one place switches it off everywhere.
       */
      return clone({
        ...F.ME.enterprise,
        /*
         * NARROWED BY THE "VIEW AS" CONTROL, which can only ever subtract —
         * see shared/asrole.js. Applied here rather than in the chrome so
         * that every screen, every guard and every nav item answers the
         * question the same way a smaller account would, instead of the
         * handful of places somebody remembered to check.
         */
        permissions: narrow(F.ME.enterprise.permissions),
        features: entitlements(),
      });
    },

    /**
     * /enterprises/signup. One transaction creates the business, the owner
     * identity and the employment — and issues NO session. Signup always ends
     * in a verification challenge, so the screen must not pretend otherwise.
     */
    async signup({ business, owner }) {
      await wait();
      const problems = [];
      if (!business?.name || business.name.trim().length < 2) problems.push({ field: 'business.name', issue: 'at least two characters' });
      if (!isEmail(business?.email)) problems.push({ field: 'business.email', issue: 'expected an email address' });
      if (!owner?.firstName) problems.push({ field: 'owner.firstName', issue: 'required' });
      /* The schema's own refine: an owner needs a way to be reached. */
      if (!owner?.email && !owner?.mobile) problems.push({ field: 'owner.email', issue: 'the owner needs an email address, a mobile number, or both' });
      if (owner?.email && !isEmail(owner.email)) problems.push({ field: 'owner.email', issue: 'expected an email address' });
      if (!owner?.password || owner.password.length < 10) problems.push({ field: 'owner.password', issue: 'a password must be at least 10 characters' });
      if (business?.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(business.slug)) {
        problems.push({ field: 'business.slug', issue: 'lower-case letters, digits and single hyphens only' });
      }
      if (problems.length) {
        const error = new FixtureError('VALIDATION_FAILED', 'Some details need fixing.', 422);
        error.details = problems;
        throw error;
      }
      if (F.ENTERPRISES.some((e) => e.slug === (business.slug || slugify(business.name)))) {
        throw new FixtureError('ENTERPRISE_SLUG_TAKEN', 'A business already uses that address.', 409);
      }

      const destination = owner.email || owner.mobile?.number;
      pending.set('ver-signup', {
        email: owner.email || '',
        enterpriseRefIds: [F.ENTERPRISES[0].refId],
        staff: false,
      });
      return {
        enterpriseRefId: 'ent-new-0000',
        slug: business.slug || slugify(business.name),
        identityRefId: 'idn-new-0000',
        employeeRefId: 'emp-new-0000',
        verificationRefId: 'ver-signup',
        maskedDestination: mask(destination),
      };
    },

    /**
     * /auth/accept-invite. Proving the address and choosing a password happen
     * TOGETHER: a spent code with no password set would leave an account
     * nobody can ever enter.
     */
    async acceptInvite({ email, code, password }) {
      await wait();
      if (!isEmail(email)) throw new FixtureError('VALIDATION_FAILED', 'Enter the address the invitation was sent to.', 422);
      if (code !== F.OTP) throw new FixtureError('AUTH_CODE_INVALID', `That code is not right. The prototype accepts ${F.OTP}.`, 401);
      if (!password || password.length < 10) {
        throw new FixtureError('VALIDATION_FAILED', 'A password must be at least 10 characters.', 422);
      }
      return authenticated({ email, enterpriseRefIds: [F.ENTERPRISES[0].refId], staff: false }, F.ENTERPRISES[0].refId);
    },

    async countries() {
      await wait();
      return clone(F.COUNTRIES);
    },

    async logout() {
      await wait();
      signedInAsStaff = false;
      return { ok: true };
    },
  },

  /* --- onboarding ------------------------------------------------------- */

  /**
   * Asking to be onboarded. NOT signing up.
   *
   * NO ACCOUNT IS CREATED HERE and nothing about this is a session. The
   * self-serve path — `/enterprises/signup`, which built the business, the
   * owner identity and the employment in one transaction — is off while we
   * onboard people ourselves, so this takes the four things a person can
   * answer before any of that exists and leaves the rest to us.
   *
   * THERE IS NO API FOR THIS YET. When `http.source.js` is written it will
   * need a real endpoint behind it; the shape below is what that endpoint has
   * to return for the screen to keep working:
   *   { referenceId, alreadyKnown }
   */
  onboarding: {
    /**
     * IDEMPOTENT BY EMAIL, and that is the whole point of `alreadyKnown`.
     *
     * Somebody who is not sure the form went through fills it in again. Two
     * rows for one business is a real cost — two people chase the same lead,
     * or one of them is working from the stale copy — so a repeat is not an
     * error and not a second request. It returns the FIRST request's reference
     * and says so, and the screen tells them we already have them.
     *
     * Matching is on the lower-cased email only. The number is not a second
     * key: one person reaching us from two addresses is two conversations to
     * have, and a shared office line would otherwise silently swallow the
     * second business's request.
     */
    async request({ businessName, email, mobile, websiteUrl }) {
      await wait();

      const problems = [];
      const name = String(businessName || '').trim();
      const address = String(email || '').trim().toLowerCase();
      const number = String(mobile?.number || '').trim();
      const country = String(mobile?.countryCode || '').trim().toUpperCase();
      const site = String(websiteUrl || '').trim();

      if (name.length < 2) problems.push({ field: 'businessName', issue: 'at least two characters' });
      if (!isEmail(address)) problems.push({ field: 'email', issue: 'expected an email address' });
      if (!number) problems.push({ field: 'mobile', issue: 'a phone number is required' });
      else if (!/^[0-9]{6,15}$/.test(number.replace(/[\s-]/g, ''))) {
        problems.push({ field: 'mobile', issue: 'digits only, six to fifteen of them — the country comes from the picker' });
      }
      if (!country) problems.push({ field: 'mobile', issue: 'pick the country the number belongs to' });
      /*
       * The optional field is only checked when it was FILLED IN. An empty
       * optional is absent, not invalid — the mistake the signup form made
       * by sending '' for fields nobody touched.
       */
      if (site && !/^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(site)) {
        problems.push({ field: 'websiteUrl', issue: 'a full address, starting http:// or https://' });
      }

      if (problems.length) {
        const error = new FixtureError('VALIDATION_FAILED', 'Some details need fixing.', 422);
        error.details = problems;
        throw error;
      }

      const existing = state.onboardingRequests.find((r) => r.email === address);
      if (existing) return { referenceId: existing.referenceId, alreadyKnown: true };

      const record = {
        referenceId: `onb-${String(state.onboardingRequests.length + 1).padStart(4, '0')}`,
        businessName: name,
        email: address,
        mobile: { countryCode: country, number },
        websiteUrl: site || null,
        requestedAt: new Date().toISOString(),
      };
      state.onboardingRequests.push(record);
      return { referenceId: record.referenceId, alreadyKnown: false };
    },
  },

  /* --- notifications ------------------------------------------------------ */

  /**
   * What the chrome puts at the top of every screen.
   *
   * SCOPED BY PORTAL at the source, not filtered in the view. The staff
   * console and a business's portal have nothing to say to each other, and a
   * list that held both and relied on a screen to filter it is one bug away
   * from showing a business our internal alerts.
   *
   * Dismissal lives in the browser here. Against the real API it has to be
   * per identity and server-side, or a notice cleared on a laptop reappears
   * on a phone — see the notes in v2/docs.
   */
  notifications: {
    async list(portal) {
      await wait();
      return clone(F.NOTIFICATIONS[portal] || []);
    },
  },

  /* --- demo requests ----------------------------------------------------- */

  /**
   * Asking to be shown the product.
   *
   * ITS OWN LIST, NOT AN ENQUIRY AND NOT AN ONBOARDING REQUEST. An enquiry is
   * a question somebody answers in writing; this is a calendar commitment for
   * somebody who has to prepare. And a demo is not an onboarding request:
   * plenty of people want to see it before they decide, plenty more decide
   * without seeing it, and folding the two together loses which of those
   * happened — which is the only thing the list is for.
   *
   * THERE IS NO API FOR THIS YET. The contract the screen depends on:
   *   request  { name, email, businessName?, mobile: { countryCode, number }, note? }
   *   response { referenceId, alreadyKnown }
   */
  demos: {
    /**
     * IDEMPOTENT BY EMAIL, the same rule as `onboarding.request`.
     *
     * A second booking from one address is two people preparing the same
     * walkthrough, or the same person wondering whether the first one landed.
     * Neither wants a second slot; both want to be told we have them.
     */
    async request({ name, email, businessName, mobile, note }) {
      await wait();

      const problems = [];
      const trimmed = {
        name: String(name || '').trim(),
        email: String(email || '').trim().toLowerCase(),
        businessName: String(businessName || '').trim(),
        note: String(note || '').trim(),
      };
      const number = String(mobile?.number || '').trim();
      const country = String(mobile?.countryCode || '').trim().toUpperCase();

      if (trimmed.name.length < 2) problems.push({ field: 'name', issue: 'at least two characters' });
      if (!isEmail(trimmed.email)) problems.push({ field: 'email', issue: 'expected an email address' });
      if (!number) problems.push({ field: 'mobile', issue: 'a phone number is required' });
      else if (!/^[0-9]{6,15}$/.test(number.replace(/[\s-]/g, ''))) {
        problems.push({ field: 'mobile', issue: 'digits only, six to fifteen of them — the country comes from the picker' });
      }
      if (!country) problems.push({ field: 'mobile', issue: 'pick the country the number belongs to' });
      if (trimmed.note.length > 2000) problems.push({ field: 'note', issue: 'two thousand characters at most' });

      if (problems.length) {
        const error = new FixtureError('VALIDATION_FAILED', 'Some details need fixing.', 422);
        error.details = problems;
        throw error;
      }

      const existing = state.demoRequests.find((r) => r.email === trimmed.email);
      if (existing) return { referenceId: existing.referenceId, alreadyKnown: true };

      const record = {
        referenceId: `dem-${String(state.demoRequests.length + 1).padStart(4, '0')}`,
        ...trimmed,
        mobile: { countryCode: country, number },
        requestedAt: new Date().toISOString(),
      };
      state.demoRequests.push(record);
      return { referenceId: record.referenceId, alreadyKnown: false };
    },
  },

  /* --- public enquiries -------------------------------------------------- */

  /**
   * Contact, Help and Careers, which are one thing with a label on it.
   *
   * THERE IS NO API FOR THIS YET. When `http.source.js` is written it needs a
   * public, unauthenticated, rate-limited endpoint behind it. The shape below
   * is the contract the three screens already depend on:
   *   request  { kind, name, email, message, businessName?, role?, link? }
   *   response { referenceId }
   *
   * NOT DEDUPLICATED, unlike an onboarding request. Somebody writing in twice
   * usually has a second thing to say; collapsing those loses the second one.
   * The onboarding form collapses repeats because a duplicate there is a
   * duplicate LEAD, which is a different kind of mistake.
   */
  enquiries: {
    async submit({ kind, name, email, message, businessName, role, link }) {
      await wait();

      const problems = [];
      if (!F.ENQUIRY_KINDS.includes(kind)) {
        /* A bug in the caller, not in what somebody typed. It gets a 400 and
         * no field, because no field on the form produced it. */
        throw new FixtureError('VALIDATION_FAILED', `Unknown enquiry kind: ${kind}.`, 400);
      }

      const trimmed = {
        name: String(name || '').trim(),
        email: String(email || '').trim().toLowerCase(),
        message: String(message || '').trim(),
        businessName: String(businessName || '').trim(),
        role: String(role || '').trim(),
        link: String(link || '').trim(),
      };

      if (trimmed.name.length < 2) problems.push({ field: 'name', issue: 'at least two characters' });
      if (!isEmail(trimmed.email)) problems.push({ field: 'email', issue: 'expected an email address' });
      if (trimmed.message.length < 10) problems.push({ field: 'message', issue: 'tell us a little more — at least ten characters' });
      /*
       * BOUNDED, because an unbounded text column reachable without a session
       * is somewhere to put a megabyte. The server will enforce its own limit;
       * this is so the person finds out before losing what they typed.
       */
      if (trimmed.message.length > 4000) problems.push({ field: 'message', issue: 'four thousand characters at most' });
      if (kind === 'careers' && trimmed.role.length < 2) {
        problems.push({ field: 'role', issue: 'tell us what you want to do' });
      }
      if (trimmed.link && !/^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(trimmed.link)) {
        problems.push({ field: 'link', issue: 'a full address, starting http:// or https://' });
      }

      if (problems.length) {
        const error = new FixtureError('VALIDATION_FAILED', 'Some details need fixing.', 422);
        error.details = problems;
        throw error;
      }

      const record = {
        referenceId: `enq-${String(state.enquiries.length + 1).padStart(4, '0')}`,
        kind,
        ...trimmed,
        status: 'open',
        answer: null,
        receivedAt: new Date().toISOString(),
        answeredAt: null,
      };
      state.enquiries.push(record);
      return { referenceId: record.referenceId, kind };
    },

    /**
     * What this person has sent before, newest first.
     *
     * SCOPED BY EMAIL AT THE SOURCE, not filtered in the view. Against the
     * real API this must come from the TOKEN rather than from an address the
     * caller supplies, or it is an endpoint that reads anybody's support
     * history for the price of guessing their email. The argument here is a
     * stand-in for that claim, and the note is in v2/docs so it does not get
     * implemented literally.
     */
    async mine({ email, kind = null }) {
      await wait();
      const address = String(email || '').trim().toLowerCase();
      if (!address) return [];
      return clone(
        state.enquiries
          .filter((e) => e.email === address && (kind === null || e.kind === kind))
          .sort((left, right) => (left.receivedAt < right.receivedAt ? 1 : -1)),
      );
    },
  },

  /* --- the Eye ---------------------------------------------------------- */

  /**
   * THE BRIEF. One call, because it is one screen and one thought.
   *
   * The findings are returned ranked and the client does not re-sort them:
   * ranking is the product. A client that reordered by recency would undo
   * the only thing separating this from a list of everything.
   */
  brief: {
    async today() {
      await wait();
      const lanes = F.VOLUME.lanes;
      const previous = F.VOLUME.previous;
      return clone({
        window: F.VOLUME.window,
        findings: F.BRIEF,
        headline: headline(),
        lanes: F.LANES.filter((lane) => lane.key !== 'all').map((lane) => ({
          ...lane,
          count: lanes[lane.key] ?? 0,
          previous: previous[lane.key] ?? 0,
        })),
        mood: totalMood(),
        team: F.TEAM_LOAD,
        /* The loop, on the first screen: what was done last week and
         * whether it moved. A brief that only ever raises new alarms
         * trains people to stop reading briefs. */
        /* MOMENTS ONLY, and the filter is the point. The case-file store
           holds watched words too now; this brief is about what the Eye
           found on its own, and a row whose moment is null would print a
           case file with nothing behind it. */
        responses: state.responses
          .filter((r) => r.state !== 'open')
          .map((r) => ({ ...r, moment: F.MOMENTS.find((m) => m.refId === r.momentRefId) ?? null }))
          .filter((r) => r.moment),
        questions: withSavedReplies([...F.UNANSWERED].sort((a, b) => b.reach - a.reach).slice(0, 3)),
        windows: windowSummary(),
      });
    },

    /**
     * The Monday page. A period, its own previous period, and nothing that
     * needs a person to act on it today.
     */
    async dashboard({ period = '7d' } = {}) {
      await wait();
      if (!F.PERIODS.some((p) => p.key === period)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a period we keep.', 422);
      }
      const d = F.DASHBOARD[period];
      return clone({
        period,
        periods: F.PERIODS,
        totals: d,
        /*
         * MISSES ARE DERIVED, NOT STORED.
         *
         * `breaches` was a hand-written number beside a hand-written
         * percentage, and four of the five happened to agree with the lane's
         * volume while praise claimed 88% within target and 14 missed out of
         * 1,840 messages. The arithmetic says 221. Nobody would have caught
         * it by reading the row, because the row looks exactly like the four
         * that are right.
         *
         * Two numbers that must agree should never both be typed. The share
         * is the judgement; the count follows from it and the lane volume.
         */
        sla: {
          ...F.SLA,
          lanes: F.SLA.lanes.map((lane) => ({
            ...lane,
            breaches: Math.round((1 - lane.within) * (F.VOLUME.lanes[lane.key] ?? 0)),
          })),
        },
        lanes: F.LANES.filter((l) => l.key !== 'all').map((lane) => ({
          ...lane,
          count: F.VOLUME.lanes[lane.key] ?? 0,
          previous: F.VOLUME.previous[lane.key] ?? 0,
          sla: (() => {
            const row = F.SLA.lanes.find((l) => l.key === lane.key);
            return row
              ? { ...row, breaches: Math.round((1 - row.within) * (F.VOLUME.lanes[lane.key] ?? 0)) }
              : null;
          })(),
        })),
        coverage: { ...F.COVERAGE, hoursSaved: F.COVERAGE.hoursSaved },
        questions: withSavedReplies([...F.UNANSWERED].sort((a, b) => b.count - a.count)),
        signals: [...F.SIGNALS].sort((a, b) => lift(b) - lift(a)).slice(0, 5),
        team: F.TEAM_LOAD,
        moodByDay: F.MOOD_BY_DAY,
        pipeline: pipelineTotals(),
        /*
         * MOMENTS ONLY, as in the brief above and for the same reason: the
         * case-file store holds watched words too, and a row whose moment is
         * null would print a case file with nothing behind it.
         *
         * BUT NOT THE SAME SET, AND THE DIFFERENCE IS DELIBERATE. The brief
         * above also drops anything still open, because Today asks "what you
         * did, and did it move" — a question a thing nobody has finished
         * cannot answer. This screen asks "EVERY MOMENT OPENED in this
         * period, and what came of it", which its own heading says out loud,
         * and the one still sitting open is the row on it most worth seeing.
         *
         * The comment here used to read "same filter, same reason as the
         * brief above". It was not the same filter, and a comment that
         * claims two pieces of code agree is an instruction to the next
         * person to make them agree — which here would quietly delete the
         * untouched row from the only screen that promises to show it.
         */
        responses: state.responses.map((r) => ({
          ...r, moment: F.MOMENTS.find((m) => m.refId === r.momentRefId) ?? null,
        })).filter((r) => r.moment),
      });
    },
  },

  /**
   * PINS \u2014 one person's own flag on anything they want to find again.
   *
   * THIS IS NOT A SECOND ASSIGNMENT SYSTEM, and keeping it from becoming one
   * is the entire design. Assigning says whose job it is; handling says it is
   * finished; a pin says nothing about the work at all. It is "I want this
   * back in front of me", and it is PRIVATE \u2014 a colleague cannot see it, so
   * nobody can pin something at somebody, and nobody has to wonder whether an
   * unexplained flag on their conversation was a request.
   *
   * A product with four ways to mark a thing has no ways to mark a thing. The
   * line held here is that this one is personal, carries no state, changes no
   * count on any other screen, and appears in no audit entry.
   *
   * ONE ID, NO KIND. The refId says what it is, so a pin cannot disagree with
   * the thing it points at, and a pinned list is resolved live rather than
   * copied at the moment somebody pressed the button.
   */
  starred: {
    /**
     * Just the ids, for a screen that is about to draw forty rows and needs
     * to know which of them wear a filled star. One call, not forty.
     */
    async keys() {
      await wait();
      return state.stars
        .filter((star) => star.by === meRefId())
        .map((star) => star.refId);
    },

    /**
     * NEWEST STAR FIRST, not newest conversation. The order is the order they
     * were set aside in, because that is the order the person put them in and
     * the only one they can predict.
     *
     * A STAR WHOSE TARGET IS GONE IS STILL SHOWN. Dropping it silently would
     * leave somebody looking for a row they remember starring and finding
     * nothing, with no way to tell a deleted thing from a bug in the list.
     */
    async list({ term = null, of = null } = {}) {
      await wait();
      if (of && !STAR_KINDS.includes(of)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a kind of starred thing.', 422);
      }
      const needle = needleOf(term);
      const mine = state.stars
        .filter((star) => star.by === meRefId())
        .sort((a, b) => new Date(b.at) - new Date(a.at));

      const all = mine.map((star) => {
        const found = findStarrable(star.refId);
        if (!found) {
          /*
           * `of: 'gone'` RATHER THAN `of: null`. It was null, which made a
           * broken star the one row on the screen with no kind — unfilterable
           * by a control that filters on kind, and a special case in every
           * caller that wanted to count the sections. It is a kind: the kind
           * where the thing it pointed at is not there any more.
           */
          return {
            refId: star.refId, starredAt: star.at, gone: true,
            of: 'gone', href: null, item: null, words: [],
          };
        }
        return {
          refId: star.refId, starredAt: star.at, gone: false,
          of: found.of, href: found.href,
          /*
           * WHAT A SEARCH READS, picked here rather than in the screen:
           * `findStarrable` already resolves the handle and the one line
           * that identifies the thing, for all four kinds, and a screen
           * reaching into four different item shapes to rebuild them is
           * four chances to miss one.
           */
          words: [found.handle, found.what, found.item?.displayName],
          /*
           * THE WHOLE ROW, NOT A SUMMARY OF IT.
           *
           * This used to hand back five flattened fields \u2014 handle, text,
           * mood, category \u2014 which was enough for a list and nothing like
           * enough for the card the thing wears on its own screen. A
           * collected item drawn a second, thinner way is a screen somebody
           * has to learn twice, and the two drift the first time either is
           * improved. The screens share one renderer now, so this shares one
           * shape with what that renderer reads everywhere else.
           *
           * Resolved live, so a starred row says what the thing says NOW
           * rather than what it said the day somebody flagged it.
           */
          item: found.of === 'conversation' ? { ...found.item, window: F.windowFor(found.item) } : found.item,
        };
      });

      let rows = all;
      if (of) rows = rows.filter((row) => row.of === of);
      /*
       * A GONE STAR MATCHES NOTHING, and that is the honest answer. There is
       * no handle and no words left to search — the thing is deleted — so a
       * typed term hides it, and the kind filter is the way to find it.
       */
      rows = rows.filter((row) => saysAny(needle, row.words));

      return clone({
        items: rows.map(({ words, ...rest }) => rest),
        term: needle || null,
        of: of ?? null,
        matched: rows.length,
        total: all.length,
        /*
         * HOW MANY OF EACH, OVER THE WHOLE COLLECTION and not over what
         * survived the narrowing — a list of kinds derived from the narrowed
         * rows loses the option that undoes the narrowing, which leaves
         * somebody who picked Comments with Comments as the only thing left
         * to pick.
         */
        kinds: STAR_KINDS
          .map((key) => ({ key, count: all.filter((row) => row.of === key).length }))
          .filter((kind) => kind.count),
      });
    },

    /** Idempotent, and returns the state it left things in. */
    async star(refId) {
      await wait();
      if (!findStarrable(refId)) throw notFound('STARRABLE');
      const me = meRefId();
      const already = state.stars.find((p) => p.refId === refId && p.by === me);
      if (already) return clone({ ...already, starred: true, added: false });
      const row = { refId, by: me, at: new Date().toISOString() };
      state.stars.push(row);
      saveStars();
      return clone({ ...row, starred: true, added: true });
    },

    /** Also idempotent: unstarring what was never starred is not an error. */
    async unstar(refId) {
      await wait();
      const me = meRefId();
      const before = state.stars.length;
      state.stars = state.stars.filter((p) => !(p.refId === refId && p.by === me));
      saveStars();
      return { refId, starred: false, removed: state.stars.length !== before };
    },

    /**
     * What the button actually does. One round trip rather than a read and a
     * write, so two fast clicks cannot cross and leave the star on when the
     * icon says off.
     */
    async toggle(refId) {
      const me = meRefId();
      const on = state.stars.some((p) => p.refId === refId && p.by === me);
      return on ? this.unstar(refId) : this.star(refId);
    },
  },

  /**
   * SIGNALS. Everything carries its own baseline, because "up" is the claim
   * and a count on its own cannot make it.
   */
  signals: {
    /**
     * ═════════════════════════════════════════════════════════════════════
     *  ONE LIST, TWO KINDS OF ROW, ONE WINDOW, AND ONE ORDER.
     * ═════════════════════════════════════════════════════════════════════
     *
     * This used to return three things that did not agree with each other:
     * seven topics over a fixed week, three moments over the same week, and
     * the live watched words — while the chart above them fetched its own
     * range separately. Four surfaces, three windows, two lists saying the
     * same thing in different shapes.
     *
     * A TOPIC AND A WATCHED WORD ARE THE SAME OBJECT MEASURED THE SAME WAY.
     * Both are a thing said over a window, against the window before, with
     * a mood breakdown, a split by kind and a reach. The only difference is
     * WHO ASKED FOR IT — the Eye found the topic on its own, somebody here
     * typed the word in — and that difference is a tag on the row, not a
     * reason for two lists. So there is one list, and every row in it
     * carries `kind` so the screen can say which it is looking at.
     *
     * THE RANGE GOVERNS EVERYTHING, which is the point of the range.
     * It decides the buckets, therefore the totals, therefore the
     * composition, therefore the reach, therefore the ORDER. A control that
     * changed the chart and left the list underneath it on a different week
     * is two readings of one question on one screen.
     *
     * WHAT IS IN THE LIST IS WHAT WAS BEING COUNTED IN THE RANGE. A word
     * paused three weeks ago is absent from the week and present in the
     * month, where it really was running for part of the time. Topics are
     * always counted, so they are always here.
     *
     * ─── THE ORDER IS VOLUME × REACH, AND IT REPLACED DISTANCE FROM NORMAL.
     *
     * The old order was lift — how far from this business's own normal —
     * which is the right answer to "what is unusual" and the wrong one to
     * "what matters today". A term that went from 2 to 19 outranked one
     * that went from 3,000 to 4,000. The screen now ranks by HOW LOUD
     * something was: how many there were, multiplied by how far those
     * voices carry. Distance from normal did not leave the screen — it is
     * the delta on every row, where it is one fact among several rather
     * than the spine of the page.
     *
     * It is a deliberate trade and it has a cost worth knowing: the
     * brigading row, twenty-three comments from accounts with nine hundred
     * followers between them, ranks LAST. That is the sort working, not
     * failing — it is the same finding the moment's own drivers list makes
     * — but "loudest" is not "most urgent" and the panel's hint says so.
     */
    async list({ range = 'week', from = null, to = null } = {}) {
      await wait();
      const win = rangeWindow({ range, from, to });
      /*
       * THE WINDOW IMMEDIATELY BEFORE, THE SAME LENGTH, EVERY TIME.
       *
       * The rows carry one recorded comparison — last week against the week
       * before — and a reader looking at a year needs a year to compare it
       * with, or the arrow on the row is answering a question nobody asked.
       */
      const before = rangeWindow({
        range: 'custom',
        from: iso(addDays(win.start, -win.days)),
        to: iso(addDays(win.start, -1)),
      });

      /*
       * A TOPIC, IN THE SHAPE THE BUCKET MACHINERY READS.
       *
       * `bucketCount` wants a key, a last-counted week, the week before it
       * and a window it was live in. A topic has the first three and is
       * always live — nobody turned it on, so `addedAt` is further back
       * than the longest range this screen can ask for. `slot` is its place
       * in the fixture and never moves, because the mark a line wears on
       * the chart must not change when a date does.
       */
      const since = iso(addDays(new Date(), -(MAX_RANGE_DAYS + 30)));
      const rows = [
        ...F.SIGNALS.map((topic, at) => {
          const moment = F.MOMENTS.find((m) => m.refId === topic.momentRefId) ?? null;
          return {
            kind: 'spotted',
            key: topic.key,
            slot: at,
            /* The row is named for the page it opens. */
            label: moment?.title ?? topic.label,
            line: moment?.line ?? null,
            status: moment?.status ?? 'settled',
            href: moment ? `/app/moment.html?m=${moment.refId}` : null,
            momentRefId: moment?.refId ?? null,
            /* What `bucketCount` and `liveWindow` read. */
            term: topic.label,
            state: 'watching',
            count: topic.count,
            previous: topic.previous,
            lastCount: null,
            spark: topic.spark,
            addedAt: since,
            pausedAt: null,
            removedAt: null,
            /* What the card prints. */
            mood: topic.mood,
            made: topic.made,
            reach: topic.reach,
          };
        }),
        ...state.watchlist.map((row, at) => ({
          ...row,
          kind: 'watched',
          slot: F.SIGNALS.length + at,
          label: row.term,
          line: `Counted because ${row.addedBy} asked for it.`,
          status: null,
          href: `/app/word.html?w=${encodeURIComponent(row.key)}`,
          momentRefId: null,
        })),
      ];

      const movers = rows
        .map((row) => {
          const now = countedLine(row, win);
          const then = countedLine(row, before);
          const weekly = row.count ?? row.lastCount ?? 0;
          const ratio = weekly > 0 ? now.total / weekly : 0;
          return {
            kind: row.kind,
            key: row.key,
            slot: row.slot,
            label: row.label,
            line: row.line,
            href: row.href,
            momentRefId: row.momentRefId,
            status: row.status,
            /* Watched rows only — the reading, and whether it is still on. */
            match: row.kind === 'watched' ? row.match : null,
            state: row.kind === 'watched' ? row.state : null,
            addedBy: row.kind === 'watched' ? row.addedBy : null,
            startedAt: row.kind === 'watched' ? row.addedAt : null,
            stoppedAt: now.live.to ? iso(now.live.to) : null,
            points: now.points,
            count: now.total,
            /*
             * THE RECORDED WEEK IS RECORDED, AND THE REST IS COMPUTED.
             *
             * Every row carries one exact comparison — the last counted
             * week against the seven days before it — and on the default
             * week view that is the window being asked for, so the number
             * the row already holds is the answer. Computing it instead
             * quietly disagreed with it: a word added nine days ago was
             * only live for three days of the week before, so the
             * apportioner returned 11 against a row that has always said
             * 26, and the word's own page would have gone on saying 26.
             * Two screens, one click apart, two baselines.
             *
             * For every other window there is nothing recorded to use and
             * the same length of time immediately before is computed.
             *
             * `null` AND NOT ZERO where the row was not being counted then
             * at all. A word added last month has no October, and "0 the
             * month before" would read as a month in which nobody said it.
             */
            previous: win.range === 'week'
              ? (row.previous ?? null)
              : (then.days > 0 ? then.total : null),
            mood: apportion(row.mood, now.total),
            made: apportion(row.made, now.total),
            reach: Math.round(row.reach * Math.pow(ratio, REACH_OVERLAP)),
            /* Days of the window this row was actually counted in — what
               decides whether it belongs in the list at all. */
            counted: now.days,
          };
        })
        .filter((row) => row.counted > 0)
        .map((row) => ({ ...row, score: row.count * row.reach }))
        /* Loudest first. The tiebreak is the label, so two rows that score
           the same never swap places between two reloads. */
        .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));

      return clone({
        window: F.VOLUME.window,
        range: win.range,
        grain: win.grain,
        from: iso(win.start),
        to: iso(win.end),
        /* One array of dates, read by the chart as its buckets and by every
           card's sparkline as its axis. They cannot come apart. */
        days: win.buckets.map((b) => b.at),
        movers,
        moodByDay: F.MOOD_BY_DAY,
      });
    },

    /**
     * ALL THREE LISTS IN ONE ANSWER. A paused term is still the business's
     * term and so is a removed one, and a screen that has to ask three times
     * to draw one card is a screen that can draw a third of it.
     */
    async watchlist() {
      await wait();
      const of = (name, at) => state.watchlist
        .filter((row) => row.state === name)
        /* Most recently changed first, in both archives: the one you stopped
         * yesterday is the one you are most likely to want back. */
        .sort((a, b) => new Date(b[at]) - new Date(a[at]));
      return clone({
        watching: state.watchlist.filter((row) => row.state === 'watching'),
        paused: of('paused', 'pausedAt'),
        removed: of('removed', 'removedAt'),
      });
    },

    /**
     * What the typed words would catch, before anything is saved.
     *
     * TWO WORDS ARE A QUESTION, NOT A TERM. "new packaging" can mean the
     * phrase, or both words anywhere in the same message, or either word on
     * its own, and those are three different watches with wildly different
     * volumes. Guessing is how a business ends up with a term that catches
     * every message they receive and a screen they stop opening. So the
     * counts are shown and the choice is theirs.
     *
     * ONE WORD IS NOT A QUESTION. There is nothing to choose, so the three
     * readings collapse to one and the screen asks nothing \u2014 asking anyway
     * would be a question whose only honest answer is already selected.
     *
     * THIS NEVER THROWS. It runs on every keystroke, and half a typed word is
     * not an error. Anything wrong with the input comes back as `problem`,
     * for the screen to say quietly; `watch` is where it is refused.
     */
    async preview(term) {
      await wait();
      const raw = String(term ?? '').trim();
      const words = termWords(raw);
      const clean = words.join(' ');
      const problem = !clean ? null
        : raw.length > MAX_TERM ? `A watched term can be at most ${MAX_TERM} characters.`
        : words.length > MAX_TERM_WORDS ? `Watch at most ${MAX_TERM_WORDS} words at a time.`
        : null;

      /* Anchored to what this screen already says where we know it, so the
       * preview for "oat milk" and the row for "oat milk" agree. */
      const known = state.watchlist.find((row) => row.term === clean && row.count !== null);
      const counts = estimateTerm(words, known?.count ?? null);

      return clone({
        term: clean,
        words,
        problem,
        /* Narrowest first, and the narrowest is the default: a term that
         * over-matches floods the list, and a flooded list is abandoned. */
        options: MATCHES.map((match) => ({ match, count: counts[match] })),
        /* So the screen can say "you already watch this" instead of letting
         * them pick a reading and then refusing it. */
        watching: clone(state.watchlist.filter((row) => row.term === clean)),
      });
    },

    /**
     * Watching a term is idempotent by the normalised term AND its match, so
     * adding one twice does not give the business two rows counting the same
     * thing \u2014 while still letting them watch "new packaging" as a phrase and
     * as either word, which are two different questions.
     *
     * AND TYPING A PAUSED TERM RESUMES IT. Somebody who pauses "black friday"
     * in January and types it again in November wants the row they had, with
     * the record of what it did last time \u2014 not a second row counting the
     * same word while the first sits in the paused list counting nothing.
     */
    async watch(term, { match = 'phrase' } = {}) {
      await wait();
      const raw = String(term ?? '').trim();
      const words = termWords(raw);
      const clean = words.join(' ');
      if (!clean) throw new FixtureError('VALIDATION_FAILED', 'Type something to watch.', 422);
      if (raw.length > MAX_TERM) {
        throw new FixtureError('VALIDATION_FAILED', `A watched term can be at most ${MAX_TERM} characters.`, 422);
      }
      if (words.length > MAX_TERM_WORDS) {
        throw new FixtureError('VALIDATION_FAILED', `Watch at most ${MAX_TERM_WORDS} words at a time.`, 422);
      }
      /* A reading the screen never offered is a bug in the screen, not a
       * thing to quietly coerce into the widest one. */
      if (!MATCHES.includes(match)) {
        throw new FixtureError('VALIDATION_FAILED', 'Pick how the words should match.', 422);
      }
      /* One word reads the same all three ways, so it is stored as the one
       * that says so rather than as whichever the screen happened to send. */
      const stored = words.length === 1 ? 'phrase' : match;

      const already = state.watchlist.find((row) => row.term === clean && row.match === stored);
      if (already && already.state === 'watching') return clone({ ...already, alreadyWatched: true });
      if (already) {
        restart(already);
        recordAudit('Started watching a word again', clean,
          { kind: 'settings', detail: MATCH_WORD[stored] ?? stored, link: '/app/signals.html' });
        rememberWatch(already, 'resumed', { to: MATCH_WORD[stored] ?? stored });
        return clone({ ...already, alreadyWatched: false, resumed: true });
      }

      const row = {
        key: `wat-${Math.random().toString(36).slice(2, 7)}`,
        term: clean,
        match: stored,
        state: 'watching',
        /* A new term has no history yet, and saying 0 would read as "nobody
         * has ever said this" rather than "we started looking today". */
        count: null,
        previous: null,
        addedBy: F.ME.enterprise.person.name,
        addedAt: new Date().toISOString(),
        pausedAt: null,
        pausedBy: null,
        lastCount: null,
        lastCountedAt: null,
      };
      state.watchlist.unshift(row);
      recordAudit('Started watching a word', clean,
        { kind: 'settings', detail: MATCH_WORD[stored] ?? stored, link: '/app/signals.html' });
      rememberWatch(row, 'watched', { to: MATCH_WORD[stored] ?? stored });
      return clone({ ...row, alreadyWatched: false, resumed: false });
    },

    /**
     * Stop counting, keep everything. The counts freeze where they are and
     * get dated, because "212" with no date on a row that stopped counting
     * three weeks ago is the screen asserting something it cannot know.
     */
    async pause(key) {
      await wait();
      const row = state.watchlist.find((r) => r.key === key);
      if (!row) throw notFound('WATCHED_TERM');
      if (row.state === 'paused') {
        throw new FixtureError('ALREADY_PAUSED', 'That term is already paused.', 409);
      }
      row.state = 'paused';
      recordAudit('Paused a watched word', row.term, { kind: 'settings', link: '/app/signals.html' });
      rememberWatch(row, 'paused');
      row.pausedAt = new Date().toISOString();
      row.pausedBy = meRefName();
      row.lastCount = row.count;
      row.lastCountedAt = row.pausedAt;
      return clone(row);
    },

    /**
     * Start counting again, from either archive. A term taken off the list in
     * March and wanted again in June is the same term, with the record of
     * what it found last time \u2014 not a new row that knows nothing.
     */
    async resume(key) {
      await wait();
      const row = state.watchlist.find((r) => r.key === key);
      if (!row) throw notFound('WATCHED_TERM');
      if (row.state === 'watching') return clone({ ...row, resumed: false });
      const was = row.state;
      restart(row);
      recordAudit('Started watching a word again', row.term, {
        kind: 'settings',
        detail: was === 'removed' ? 'back from the removed list' : 'un-paused',
        link: '/app/signals.html',
      });
      rememberWatch(row, 'resumed', { to: was === 'removed' ? 'from off the list' : 'from paused' });
      return clone({ ...row, resumed: true });
    },

    /**
     * Take it off the list \u2014 AND NOTHING IS DESTROYED BY IT.
     *
     * This used to delete the row, which is the same mistake pausing used to
     * make, one state further along: the business ends up unable to answer
     * "did we ever watch this, and what did it find" about the terms it
     * cared about most, because caring about one is what eventually gets it
     * taken off a list. Removed is a third state, not an absence. It is off
     * the live list, out of the paused list \u2014 where everything is waiting to
     * come back and this is not \u2014 and still readable.
     *
     * ONLY FROM PAUSED, so a term is never one press from leaving the screen.
     */
    async remove(key) {
      await wait();
      const row = state.watchlist.find((r) => r.key === key);
      if (!row) throw notFound('WATCHED_TERM');
      if (row.state === 'removed') {
        throw new FixtureError('ALREADY_REMOVED', 'That term is already off the list.', 409);
      }
      if (row.state !== 'paused') {
        throw new FixtureError('STILL_WATCHING', 'Pause a term before taking it off the list.', 409);
      }
      row.state = 'removed';
      recordAudit('Took a watched word off the list', row.term,
        { kind: 'settings', detail: 'The counts it already made are kept.', link: '/app/signals.html' });
      rememberWatch(row, 'shelved');
      row.removedAt = new Date().toISOString();
      row.removedBy = meRefName();
      return clone(row);
    },

    /**
     * EVERY WATCHED WORD, DAY BY DAY, ACROSS A RANGE THE PERSON CHOOSES.
     *
     * ─── WHAT IS REAL HERE AND WHAT IS SHAPE ──────────────────────────────
     *
     * The list rows carry two true numbers each: what a word reached in the
     * last counted week and what it reached the week before. Nothing in this
     * product has ever stored a per-day count per term, so a year of daily
     * points cannot be looked up — it has to be produced.
     *
     * So it is produced under two rules, and both matter.
     *
     * FIRST: THE WINDOWS THE LIST ALREADY PRINTS ARE EXACT. The last seven
     * buckets sum to `count` and the seven before them to `previous`, to the
     * unit. A chart that drew "about 140" over a row that says 140 is two
     * surfaces disagreeing about one fact, and the reader has no way to tell
     * which one to believe.
     *
     * SECOND: IT IS DETERMINISTIC, seeded on the term and the date, so the
     * same word draws the same curve on every reload, on every machine and
     * in every screenshot. A chart that reshuffles on refresh teaches people
     * that its shape means nothing.
     *
     * Everything outside those two windows is SHAPE, not record: a drift
     * around the term's own rate. It is there so the range control has
     * something to range over, and a real backend replaces it with the
     * counts it actually kept.
     *
     * ─── A WORD IS ONLY ON THE CHART WHERE IT WAS BEING COUNTED ───────────
     *
     * A term added in October has no line in September, and a term paused in
     * March stops in March rather than running flat to today. Those are
     * `null` points, which the chart breaks the line on. Drawing zero there
     * would say "nobody said this that week", and the truth is "nobody was
     * listening" — the two look identical on a chart and mean opposite
     * things. It is also what lets a paused or retired word appear at all:
     * the request is for everything that was live during the range, not for
     * everything that is live now.
     */
    async watchSeries({ from = null, to = null, range = 'week' } = {}) {
      await wait();
      /*
       * THE WINDOW AND THE BUCKETS COME FROM ONE PLACE NOW.
       *
       * Two hundred lines of range validation, bucket building and
       * per-bucket counting lived here and were about to be copied into the
       * combined list above — the half that drifts first between two copies
       * being the off-by-one at the edges of a custom range, which is also
       * the half nobody re-tests. `signals.list` and this draw the same
       * days from `rangeWindow` and count them with the same `countedLine`.
       *
       * THIS ONE IS STILL WORDS-ONLY, and deliberately. A word's own page
       * reads it to draw that word against the other words; the topics the
       * Eye found are not the business's list and do not belong on it.
       */
      const win = rangeWindow({ from, to, range });

      const series = state.watchlist.map((row, at) => {
        const line = countedLine(row, win);
        return {
          key: row.key,
          term: row.term,
          match: row.match,
          state: row.state,
          /*
           * THE WORD'S OWN MARK, AND IT COMES FROM THE LIST, NOT THE CHART.
           *
           * COLOUR FOLLOWS THE ENTITY, NEVER ITS RANK. The lines below are
           * sorted biggest-first so the legend reads in the order they
           * finish, and if the mark came from that position then changing
           * the range — or one quiet week — would repaint every surviving
           * word and tell somebody a change happened that did not. The slot
           * is this word's place in the watchlist, which only moves when
           * the watchlist does.
           */
          slot: at,
          /* So the legend can say why a line stops halfway across. */
          startedAt: row.addedAt,
          stoppedAt: line.live.to ? iso(line.live.to) : null,
          points: line.points,
          /* The word's own window, split the way the word's whole count is
             split — the same call the moment page's chart reads. */
          mood: moodBuckets(row.mood, line.points, win.buckets.map((b) => b.at)),
          total: line.total,
          days: line.days,
        };
      })
        /* Live during the range, whatever it is now. */
        .filter((line) => line.days > 0)
        /* Biggest first, so the legend's order is the order of the lines at
           the right-hand edge and the eye does not have to match them up. */
        .sort((a, b) => b.total - a.total || a.term.localeCompare(b.term));

      return clone({
        range: win.range,
        grain: win.grain,
        from: iso(win.start),
        to: iso(win.end),
        buckets: win.buckets.map((b) => b.at),
        series,
      });
    },

    /**
     * EVERY CHANGE TO THE LIST, LATEST FIRST.
     *
     * The first cut of this sorted the other way, on the argument that a
     * sequence read as a story should start at the beginning. That is
     * wrong about who is reading: somebody opening a history is asking
     * what happened to this LATELY, and oldest-first makes them scroll to
     * find out every time. Latest first is the rule on every history
     * screen in this product; `historyTrail` enforces it for the renderer
     * and this agrees with it so the two never claim different orders.
     */
    /**
     * What was done to the watchlist — the whole list, or one word of it.
     *
     * Newest first, which is the house rule for every trail in the portal:
     * the thing somebody is looking for is nearly always the last thing
     * that happened.
     */
    /**
     * ═════════════════════════════════════════════════════════════════════
     *  ONE WATCHED WORD, AS A PAGE.
     * ═════════════════════════════════════════════════════════════════════
     *
     * A moment and a watched word are different objects and this endpoint
     * is deliberately NOT `moments.get` with a different row behind it.
     * A moment is a spike the product found and then explained: it knows
     * who drove it, what they said, the post it hangs off and what was
     * done about it. A word is a string somebody typed in, and the only
     * things it honestly knows are how often it was said, when we were
     * listening, and who changed that.
     *
     * SO THIS RETURNS FIVE FIELDS AND NOT TWELVE. Everything the moment
     * page draws that a word cannot answer — drivers, quotes, mood, the
     * related post, the case file — is absent here rather than empty, so
     * the page that reads it cannot accidentally draw a heading over
     * nothing. A word's page is shorter than a moment's because a word is
     * a smaller thing, and that is the honest shape for it.
     *
     * `baseline` IS THE WEEK BEFORE, NOT AN ALL-TIME AVERAGE. The moment
     * page divides by its baseline to get the multiple that makes a spike
     * a spike; the watchlist has only ever recorded two windows exactly
     * (`count` and `previous` — see `watchSeries`), so the only multiple
     * this can state without inventing a third is this week against last.
     */
    async word(key, { filters = [] } = {}) {
      await wait();
      const row = state.watchlist.find((w) => w.key === key);
      if (!row) throw notFound('WATCHED_WORD');

      const live = liveWindow(row);
      /*
       * SEVEN DAYS ENDING WHERE THE COUNTING ENDED, not seven days ending
       * today.
       *
       * For a live word those are the same week and this matches the chart
       * it was opened from, so the two cannot disagree about a day. For a
       * paused or retired one they are not: anchored on today, every one of
       * its seven buckets is `null` — correct, because nobody was listening,
       * and useless, because the page would draw an empty chart under a
       * heading promising a shape. Anchored on the stop, the same seven
       * buckets are the last week the word was actually counted, which is a
       * record rather than an absence. `window` says which of the two this
       * is so the page can label it instead of letting somebody read a
       * stopped word's last week as this one.
       */
      const end = live.to ? startOfDay(live.to) : startOfDay(new Date());
      const days = [];
      const curve = [];
      for (let i = 6; i >= 0; i -= 1) {
        const at = addDays(end, -i);
        days.push(iso(at));
        curve.push(bucketCount(row, { at: iso(at), to: iso(at) }, live, 'day'));
      }

      const counted = row.count ?? row.lastCount;
      const baseline = row.previous ?? null;

      return clone({
        key: row.key,
        term: row.term,
        match: row.match,
        state: row.state,
        /* Frozen at the stop for a word that is no longer counted, which is
           why the page dates it rather than calling it "this week". */
        count: counted,
        baseline,
        live: row.state === 'watching',
        startedAt: row.addedAt,
        stoppedAt: live.to ? iso(live.to) : null,
        addedBy: row.addedBy,
        stoppedBy: row.state === 'paused' ? row.pausedBy
          : row.state === 'removed' ? (row.removedBy ?? row.pausedBy)
          : null,
        lastCountedAt: row.lastCountedAt,
        days,
        curve,
        /* 'current' — the seven days up to today, the same week the chart
           on Signals opens on. 'final' — the last seven days this word was
           counted, which ended when somebody stopped it. */
        window: live.to ? 'final' : 'current',
        /*
         * ═══════════════════════════════════════════════════════════════
         *  EVERYTHING A MOMENT ANSWERS, BECAUSE THIS IS THE SAME PAGE.
         * ═══════════════════════════════════════════════════════════════
         *
         * A watched word is measured exactly as a spotted topic is. These
         * seven fields are the ones `moments.get` returns, and they are
         * here for the reason the two pages exist at all: one list on
         * Signals sends people to both, and a reader who followed a
         * Watched row used to land on a page with a count and a button
         * where the Spotted row's page had a mood breakdown, a case file,
         * a driver table, a sample of what was said and the interactions
         * themselves. Same measurement, same page, one chip different.
         */
        kind: 'watched',
        mood: row.mood,
        made: row.made,
        reach: row.reach,
        drivers: byFollowing(row.drivers),
        /* Where it is piling up. A watched word joins to our posts
           through `watchKeys`; a spotted topic through `momentRefId`.
           Same section, same derivation, two ways in. */
        places: placesFor({ watchKey: row.key }),
        /* The same loop the moment page runs, against the same store. */
        response: caseFileFor(row.key),
        ...splitSample(row.sample, filters),
        /* Newest first, like every other trail in the product. */
        history: state.watchHistory
          .filter((entry) => entry.key === key)
          .sort((a, b) => new Date(b.at) - new Date(a.at)),
      });
    },

    /**
     * RECORD WHAT WAS DONE ABOUT A WORD, exactly as a moment records it.
     * Same store, same validation, same append-only rule — see
     * `recordOnFinding`.
     */
    async wordAct(key, what) {
      await wait();
      const row = state.watchlist.find((w) => w.key === key);
      if (!row) throw notFound('WATCHED_WORD');
      return recordOnFinding(row.key, what, {
        countNow: row.count ?? row.lastCount ?? 0,
        title: `\u201c${row.term}\u201d`,
        link: `/app/word.html?w=${encodeURIComponent(row.key)}`,
      });
    },

    /** And close it, with the same three endings. */
    async wordClose(key, { worked = null } = {}) {
      await wait();
      const row = state.watchlist.find((w) => w.key === key);
      if (!row) throw notFound('WATCHED_WORD');
      return closeFinding(row.key, worked, {
        title: `\u201c${row.term}\u201d`,
        link: `/app/word.html?w=${encodeURIComponent(row.key)}`,
      });
    },

    async history({ key = null } = {}) {
      await wait();
      const items = key === null
        ? [...state.watchHistory]
        : state.watchHistory.filter((entry) => entry.key === key);
      return clone({
        items: items.sort((a, b) => new Date(b.at) - new Date(a.at)),
      });
    },

    async moment(refId) {
      await wait();
      const moment = F.MOMENTS.find((m) => m.refId === refId);
      if (!moment) throw notFound('MOMENT');
      return clone({
        ...moment,
        days: F.WEEK,
        sample: state.eyeConversations.filter((c) => moment.sample.includes(c.refId)),
      });
    },
  },

  /**
   * THE AUDIENCE. Ordered by reach by default — the one sort an inbox never
   * offered, and the only one that makes a sample worth reading.
   */
  /**
   * MOMENTS, AND THE LOOP THAT CLOSES THEM.
   *
   * A moment is a small case file, not a notification. You can say what you
   * did about it and you can close it, and closing requires an answer to "did
   * it work" that is measured rather than asserted. This is the half of the
   * category that is missing everywhere, and it is the half that gets a tool
   * renewed: a product that only ever raises its hand teaches people to stop
   * looking at it.
   */
  moments: {
    /**
     * ═══════════════════════════════════════════════════════════════════
     *  HOW IT BUILT, OVER ANY STRETCH — not only the seven days it began in.
     * ═══════════════════════════════════════════════════════════════════
     *
     * The page shipped with one hard-coded week, which is the window a
     * moment is BORN in and almost never the window somebody reads it in:
     * by the time a spike has a case file against it, the question has
     * moved on from "what did it do on Tuesday" to "is it actually over".
     * A chart that can only answer the first cannot be used to close the
     * second, and closing it is the whole point of the screen.
     *
     * THE RECORDED WEEK IS EXACT AND EVERYTHING ELSE IS SHAPE, which is
     * the same split `watchSeries` draws and for the same reason. The seven
     * days in `curve` are the moment's own record and are returned
     * unchanged wherever they fall inside the asked-for range. Outside
     * them it is a deterministic drift around the moment's baseline —
     * seeded on the refId and the date, so the same moment draws the same
     * chart on every reload and in every screenshot.
     *
     * AND THERE ARE NO NULLS IN IT, which took getting wrong to see. The
     * first cut returned `null` for every day before `startedAt`, by
     * analogy with a watched word — where null means "nobody was
     * listening" and is the whole design. The analogy does not hold. A
     * word has a day it was added and genuinely no reading before it; a
     * moment is a SPIKE IN A TOPIC THAT WAS ALREADY THERE, and
     * `startedAt` is when we noticed the spike, not when the subject came
     * into existence. Gating on it drew mom-0003's own recorded week as
     * four nulls and a stub, and a year as 363 days of nothing — which
     * would have hidden the one thing a long range is for: what this
     * looked like BEFORE it moved. `baseline` is exactly that number, so
     * outside the recorded week the line drifts around it.
     */
    async series(refId, { from = null, to = null, range = 'week' } = {}) {
      await wait();
      const moment = F.MOMENTS.find((m) => m.refId === refId);
      if (!moment) throw notFound('MOMENT');

      const span = WATCH_RANGES[range];
      if (!span && range !== 'custom') {
        throw new FixtureError('VALIDATION_FAILED', 'Pick a range this screen offers.', 422);
      }
      const end = startOfDay(to ?? new Date());
      const start = range === 'custom'
        ? startOfDay(from ?? addDays(end, -29))
        : addDays(end, -(span.days - 1));
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a date range.', 422);
      }
      if (start > end) {
        throw new FixtureError('VALIDATION_FAILED', 'The range starts after it ends.', 422);
      }
      const dayCount = Math.round((end - start) / 86400000) + 1;
      if (dayCount > MAX_RANGE_DAYS) {
        throw new FixtureError('VALIDATION_FAILED',
          `A range can be at most ${MAX_RANGE_DAYS} days.`, 422);
      }

      /* The bucket follows the range, exactly as the watchlist chart does:
         365 points across 900px is four pixels a point, which is a texture
         and not a reading. */
      const grain = dayCount > 92 ? 'week' : 'day';
      /* The recorded week, by day, so a bucket can look itself up. */
      const recorded = new Map(F.WEEK.map((day, at) => [day, moment.curve[at] ?? 0]));
      const perDay = moment.baseline > 0 ? moment.baseline / 7 : 0.5;

      const dayValue = (at) => {
        const key = iso(at);
        /* The record wins wherever it reaches, whatever else is true of
           that day. */
        if (recorded.has(key)) return recorded.get(key);
        /* Shape, not record: the topic at its own normal rate. A real
           backend replaces this with the counts it actually kept. */
        const drift = 0.4 + wiggle(`${moment.refId}:${key}`) * 1.2;
        return Math.max(0, Math.round(perDay * drift));
      };

      const days = [];
      const curve = [];
      for (let at = new Date(start); at <= end; at = addDays(at, grain === 'week' ? 7 : 1)) {
        days.push(iso(at));
        if (grain === 'day') {
          curve.push(dayValue(at));
          continue;
        }
        /* A week's bucket is the sum of the days in it, and it is null only
           when every day in it is — a week the moment started midway through
           is a week it was running. */
        let sum = 0;
        for (let d = 0; d < 7; d += 1) {
          const one = addDays(at, d);
          if (one > end) break;
          sum += dayValue(one);
        }
        curve.push(sum);
      }

      return clone({
        refId,
        days,
        curve,
        /* The same seven (or fifty-two) buckets, split by how they sounded.
           See `moodBuckets` for what the split is and is not. */
        mood: moodBuckets(moment.mood, curve, days),
        grain,
        from: iso(start),
        to: iso(end),
        startedAt: moment.startedAt,
        tone: moment.tone,
        /* WHICH DAYS ARE RECORD AND WHICH ARE SHAPE, so the page can say so
           rather than presenting a year of drift as measurement. */
        recordedFrom: F.WEEK[0],
        recordedTo: F.WEEK.at(-1),
        baseline: moment.baseline,
      });
    },

    async get(refId, { filters = [] } = {}) {
      await wait();
      const moment = F.MOMENTS.find((m) => m.refId === refId);
      if (!moment) throw notFound('MOMENT');
      /*
       * THE TOPIC BEHIND THE MOMENT, so this page can print the figures the
       * list it was opened from printed. It showed the sum of its own driver
       * table as "reach" while Signals showed the topic's recorded reach —
       * 2.8M here against 3.4M one click away, the same label, the same
       * week, two numbers. One source now.
       */
      const topic = F.SIGNALS.find((t) => t.momentRefId === refId) ?? null;
      return clone({
        ...moment,
        kind: 'spotted',
        /* The week the curve is plotted against. `signals.moment` sent it and
         * this one did not, so the moment page drew seven bars with no dates
         * under them and a hover that said "Day 4". */
        days: F.WEEK,
        response: caseFileFor(refId),
        /* The same two the row on Signals carries, from the same row. */
        made: topic?.made ?? null,
        reach: topic?.reach ?? null,
        signalKey: topic?.key ?? null,
        /* WHO IS SAYING IT, ordered by how far each one carries. `placesFor`
           no longer reads this list — it used to, and printing the same
           eighteen handles under a second heading sorted differently is
           what made two sections read as one. Where it is landing is its
           own table now. */
        drivers: byFollowing(moment.drivers),
        /*
         * WHERE IT IS PILING UP, LOOKED UP RATHER THAN COPIED.
         *
         * Each moment carried its own `related` block: one post's caption,
         * its like count and its comment count, written out a second time
         * beside the moment. Two copies of one post, and no reference id in
         * either — so the screen printed a post it could name and could not
         * open, and the day somebody edited a caption there were two
         * versions of it in the fixtures.
         *
         * `POSTS` already points the other way with `momentRefId`, so the
         * join exists; this reads it — and reads ALL of them, because a
         * campaign is three posts and the one worth opening is not always
         * the one the moment was filed against.
         */
        places: placesFor({ momentRefId: refId }),
        ...splitSample(moment.sample, filters),
      });
    },

    /** Record something a person did. Append-only: nothing here is editable. */
    async act(refId, what) {
      await wait();
      const moment = F.MOMENTS.find((m) => m.refId === refId);
      if (!moment) throw notFound('MOMENT');
      return recordOnFinding(refId, what, {
        countNow: moment.count,
        title: moment.title,
        link: `/app/moment.html?m=${moment.refId}`,
      });
    },

    /**
     * Close it. `worked` is the customer's own verdict, kept beside the
     * measured before-and-after rather than instead of it — the numbers say
     * what changed, the person says whether that was them.
     */
    async close(refId, { worked = null } = {}) {
      await wait();
      const moment = F.MOMENTS.find((m) => m.refId === refId);
      if (!moment) throw notFound('MOMENT');
      return closeFinding(refId, worked, {
        title: moment.title,
        link: `/app/moment.html?m=${moment.refId}`,
      });
    },
  },

  /**
   * THE QUESTIONS NOBODY ANSWERED.
   *
   * Sorted by reach by default rather than count, for the usual reason, and
   * because the most valuable row on this list — "who handles partnerships" —
   * is the smallest count on it.
   */
  questions: {
    async list({ sort = 'reach' } = {}) {
      await wait();
      const rows = [...F.UNANSWERED];
      rows.sort(sort === 'count' ? (a, b) => b.count - a.count
        : sort === 'oldest' ? (a, b) => b.medianAgeHours - a.medianAgeHours
        : (a, b) => b.reach - a.reach);
      return clone({
        items: withSavedReplies(rows),
        sort,
        total: rows.reduce((sum, q) => sum + q.count, 0),
        /*
         * THIS SUM DOUBLE-COUNTS AND NOTHING READS IT. BOTH HALVES MATTER.
         *
         * A row here is a TOPIC, not a person, and `q.reach` is the reach of
         * whoever asked about that topic. One customer asking about delivery
         * and about allergens is in two rows, so adding the rows adds them
         * twice — the same fault `reachOfPeople()` exists to prevent, and the
         * same one that was fixed on the mentions and inbox headers. A topic
         * list cannot be de-duplicated from here: these rows carry counts,
         * not the handles the counts came from.
         *
         * It is left in place because this method mirrors an API shape and
         * deleting a served field is a contract change, not a cleanup. It is
         * marked because `questions.list()` has NO CALLER today: the first
         * screen to print `reach` off it would print a number that is too
         * big, and would have no reason to suspect it. Print `total`, or give
         * the rows handles first and sum them through `reachOfPeople()`.
         */
        reach: rows.reduce((sum, q) => sum + q.reach, 0),
        benchmark: F.SLA.benchmark,
      });
    },
  },

  /**
   * PARTNERSHIPS — a pipeline, because an offer is a lead with a stage, not
   * a message to answer. Sorted by value, never by date.
   */
  partnerships: {
    /**
     * THE BOARD, AND THE TWO WAYS TO CUT IT DOWN.
     *
     * A pipeline of five cards needs neither; a pipeline of fifty is five
     * columns nobody can read, and the board had no way to narrow at all —
     * so "where did the Kettle & Co one get to" meant reading every column.
     *
     * THE TOTALS ARE NOT NARROWED, and that is the point of computing them
     * from `state` rather than from `rows`. The three figures at the top are
     * the business's position, not a description of what is on screen: a
     * board that quietly reported £48,000 still open because somebody had
     * a search typed is a board nobody can take into a meeting. The view
     * says how many of how many it is showing instead.
     */
    async list({ stage = null, term = null, owner = null } = {}) {
      await wait();
      if (stage && !F.PIPELINE.some((p) => p.key === stage)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a stage.', 422);
      }
      /* `nobody` is a real answer and not the absence of one — "which of
       * these has no one on it" is the question this board was built to
       * answer, and it is the one an employee id cannot express. */
      if (owner && owner !== 'nobody' && !state.employees.some((e) => e.refId === owner)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not somebody here.', 422);
      }
      const needle = needleOf(term);
      let rows = [...state.partnerships];
      if (stage) rows = rows.filter((p) => p.stage === stage);
      if (owner === 'nobody') rows = rows.filter((p) => !p.owner);
      else if (owner) rows = rows.filter((p) => p.owner?.refId === owner);
      /* WHAT THEY SAID, WHAT WE MADE OF IT, AND WHOSE IT IS. The last one
       * matters more here than on any grid: half of what is said out loud
       * about this board is "the one Sam picked up". */
      rows = rows.filter((p) => saysAny(needle, [
        p.handle, p.displayName, p.summary, p.offerTerms, p.valueNote, p.owner?.name,
      ]));
      rows.sort((a, b) => (b.value ?? 0) - (a.value ?? 0) || (b.followerCount - a.followerCount));
      return clone({
        items: rows.map(withLinks),
        stages: F.PIPELINE,
        totals: pipelineTotals(),
        stage: stage ?? null,
        term: needle || null,
        owner: owner ?? null,
        /* How many are on the board at all, so the view can say "9 of 47"
         * rather than leaving somebody to wonder what the search ate. */
        matched: rows.length,
        total: state.partnerships.length,
        /*
         * WHO IS ACTUALLY HOLDING SOMETHING, taken over the whole pipeline
         * and not over what is on screen.
         *
         * Not the staff list: a dropdown of eleven colleagues, nine of whom
         * have never touched this board, is a control that makes the useful
         * two harder to find. Over the WHOLE pipeline because a list derived
         * from the narrowed rows would lose the option that undoes the
         * narrowing — pick Sam, and Sam is the only name left to pick.
         */
        owners: [...new Map(state.partnerships
          .filter((p) => p.owner)
          .map((p) => [p.owner.refId, p.owner])).values()]
          .sort((a, b) => a.name.localeCompare(b.name)),
      });
    },

    /**
     * ONE PARTNERSHIP, WITH THE WORDS IT WAS BUILT FROM.
     *
     * A card on the board is a SUMMARY — twelve words somebody wrote about a
     * thing somebody else said. For every decision that matters on this
     * screen the summary is the wrong source: nobody declines a £48,000
     * enquiry on a sentence, and nobody should have to leave the board,
     * find the right lane of the inbox and hunt for a thread to read the
     * one message the decision rests on.
     *
     * So this returns the thread as well as the record. The board shows what
     * we think; this shows what they actually asked.
     *
     * AND WHAT IS NOT LINKED IS STILL OFFERED. An account can have said
     * things to us that nobody thought to put against the partnership —
     * a comment under a post, a story tag — and on a screen whose whole
     * purpose is "is this business worth having", those are evidence. They
     * come back separately from the linked ones, because the difference
     * between "somebody filed this here" and "this is the same account"
     * is exactly the difference the agent is being asked to judge.
     */
    async get(refId) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');
      const full = withLinks(row);
      const linked = new Set(row.sources.map((link) => link.refId));
      const conversationRefId = full.links.find((l) => l.kind === 'conversation' && !l.gone)?.refId ?? null;
      const conversation = conversationRefId ? findConversation(conversationRefId) : null;
      return clone({
        partnership: full,
        stages: F.PIPELINE,
        offerKinds: F.OFFER_KINDS,
        currency: CONFIG.currency,
        conversation,
        messages: conversation ? state.messages[conversationRefId] || [] : [],
        alsoFrom: interactionsOf(row.handle)
          .filter((id) => !linked.has(id))
          .map((id) => {
            const found = findStarrable(id);
            return found && {
              refId: id,
              kind: found.of,
              kindWord: KIND_WORD[found.of] ?? 'interaction',
              what: found.what,
              at: found.at,
              href: readHref(found),
            };
          })
          .filter(Boolean),
      });
    },

    /**
     * WHAT THEY OFFERED \u2014 THE OTHER HALF OF THE DEAL.
     *
     * Addressed to the PARTNERSHIP, for the reason `value()` gives: an edit
     * made from a mention must not quietly file that mention against the
     * deal.
     *
     * KIND AND FIGURE ARE NOT INDEPENDENT. Moving from "Money \u00b7 2,000" to
     * "A swap" and leaving 2,000 behind leaves a row claiming a swap worth
     * two thousand pounds, which is three readings of one number. So a
     * change of kind that nobody gave a new figure for clears the figure
     * rather than reinterpreting it.
     *
     * AND IT NEVER TOUCHES `value`. What they put in and what it is worth to
     * us are two claims by two parties; the board totals the second one, and
     * a partnership where those two disagree is the normal case, not an
     * inconsistency to be reconciled here.
     */
    async offer(refId, { kind, amount, terms } = {}) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');

      let nextKind = row.offerKind;
      if (kind !== undefined) {
        if (kind === null || kind === '') {
          nextKind = null;
        } else if (!offerKind(kind)) {
          throw new FixtureError('VALIDATION_FAILED', 'That is not a kind of offer this pipeline knows.', 422);
        } else {
          nextKind = kind;
        }
      }
      const nextAmount = readOfferAmount(amount);
      const nextTerms = readOfferTerms(terms);
      const kindChanged = nextKind !== row.offerKind;

      const was = offerLine(row);
      const wasTerms = row.offerTerms;
      row.offerKind = nextKind;
      row.offerAmount = nextKind === null
        ? null
        : nextAmount !== undefined ? nextAmount : (kindChanged ? null : row.offerAmount);
      row.offerTerms = nextKind === null
        ? null
        : nextTerms !== undefined ? nextTerms : row.offerTerms;

      const now = offerLine(row);
      if (now === was && row.offerTerms === wasTerms) return clone(withLinks(row));
      savePartnerships();
      rememberDeal(row,
        { what: 'offered', to: now ?? 'nothing recorded', reason: row.offerTerms || null },
        { title: 'Recorded what the other side is offering',
          detail: `${was ?? 'nothing recorded'} to ${now ?? 'nothing recorded'}` });
      return clone(withLinks(row));
    },

    /**
     * WHAT IT IS WORTH, CHANGED WITHOUT TOUCHING ANYTHING ELSE.
     *
     * `tag()` can set a figure too, and must not be used for this: it is
     * addressed to an INTERACTION and links that interaction to the
     * partnership as part of doing its job. Editing the revenue from a
     * mention that nobody filed against the deal would quietly file it,
     * which is a different act from the one being asked for and the kind of
     * side effect nobody finds until the counts are wrong.
     *
     * So this is addressed to the PARTNERSHIP, and does one thing.
     */
    async value(refId, { value, estimated = false } = {}) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');
      const amount = readValue(value);
      /* `undefined` is "I am not saying", which is not the same as "none"
       * and must not be recorded as a change. */
      if (amount === undefined) return clone(withLinks(row));

      const was = row.value;
      const wasEstimated = Boolean(row.valueEstimated);
      row.value = amount;
      row.valueEstimated = amount === null ? false : Boolean(estimated);
      row.valueNote = amount === null
        ? 'The figure was taken off.'
        : estimated
          ? `Worked out by ${F.ME.enterprise.person.name} — they named no figure.`
          : `Named by them, entered by ${F.ME.enterprise.person.name}.`;
      savePartnerships();

      const say = (v, est) => (v === null || v === undefined
        ? 'not valued'
        : `${est ? 'our estimate ~' : ''}${logMoney(v)}`);
      rememberDeal(row,
        { what: 'valued', to: say(row.value, row.valueEstimated), reason: row.valueNote || null },
        { title: 'Changed what a partnership is worth',
          detail: `${say(was, wasEstimated)} to ${say(row.value, row.valueEstimated)}` });
      return clone(withLinks(row));
    },

    async move(refId, stage) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');
      if (!F.PIPELINE.some((p) => p.key === stage)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a stage.', 422);
      }
      const from = row.stage;
      row.stage = stage;
      markCompletion(row, from);
      savePartnerships();
      rememberDeal(row,
        { what: 'moved', to: stageLabel(stage), reason: `from ${stageLabel(from)}` },
        { title: 'Moved a partnership',
          detail: `${stageLabel(from)} to ${stageLabel(stage)}` });
      return clone(withLinks(row));
    },

    /**
     * BACK ONTO THE BOARD, AT THE STAGE IT LEFT FROM.
     *
     * Not at the top of it. A deal that ran in December and is being picked
     * up again for spring is not a cold lead nobody has looked at; dropping
     * it into New would throw away the fact that somebody already agreed
     * terms with these people once, which is the single most useful thing
     * anybody knows about them.
     *
     * `completedFrom` is cleared on the way out, so a second completion
     * records where it came from the second time rather than replaying the
     * first.
     */
    async reopen(refId) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');
      if (row.stage !== 'completed') {
        throw new FixtureError('VALIDATION_FAILED', 'That one is not completed.', 422);
      }
      const back = F.PIPELINE.some((p) => p.key === row.completedFrom && p.board)
        ? row.completedFrom
        : 'talking';
      row.stage = back;
      row.completedAt = null;
      row.completedBy = null;
      row.completedFrom = null;
      savePartnerships();
      rememberDeal(row,
        { what: 'reopened', to: stageLabel(back) },
        { title: 'Reopened a partnership', detail: `back to ${stageLabel(back)}` });
      return clone(withLinks(row));
    },

    /** Taking it is the point: an unowned offer is the one that goes cold. */
    async claim(refId) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');
      row.owner = { refId: F.ME.enterprise.person.refId ?? 'emp-0001-aaaa', name: F.ME.enterprise.person.name };
      /* Taking an unowned offer also starts it moving, and the trail says
       * so. A stage that changed with no entry explaining it is the kind of
       * gap that makes somebody distrust the whole record. */
      const from = row.stage;
      if (row.stage === 'new') row.stage = 'reviewing';
      savePartnerships();
      rememberDeal(row,
        { what: 'assigned', to: F.ME.enterprise.person.name },
        { title: 'Took a partnership' });
      if (row.stage !== from) {
        rememberDeal(row,
          { what: 'moved', to: stageLabel(row.stage), reason: `from ${stageLabel(from)}` },
          { title: 'Moved a partnership',
            detail: `${stageLabel(from)} to ${stageLabel(row.stage)}` });
      }
      return clone(withLinks(row));
    },

    /*
     * ─── THE OTHER DIRECTION ────────────────────────────────────────────
     *
     * Everything above is the board acting on itself. What follows is the
     * pipeline reached FROM an interaction — a mention, a story mention, a
     * comment under our own post, a direct message — because that is where
     * an offer is actually recognised. Nobody reads a kanban and realises a
     * deal exists; they read a message and realise it.
     *
     * ONE CALL FOR A WHOLE SCREEN. `tags()` is the sibling of
     * `starred.keys()` and exists for the same reason: a grid is about to
     * draw ninety cards and each one needs to know whether it is already in
     * the pipeline. Ninety questions is a screen that stutters; one is a
     * map the screen reads from.
     * ──────────────────────────────────────────────────────────────────── */

    /**
     * AN INTERNAL NOTE ON THE DEAL ITSELF.
     *
     * Partnerships already carried notes in two places that are not this
     * one: `valueNote` explains a figure, and a note on a linked
     * interaction explains a message. Neither is where somebody writes
     * "their legal team is slow, chase on Friday" — a fact about the deal
     * that belongs to no figure and no message, and which today lives in
     * somebody's head or in a chat the product cannot see.
     *
     * INTERNAL MEANS INTERNAL. It goes in the trail and the activity log,
     * both of which are ours. Nothing here is ever sent anywhere, and the
     * UI says so on the box rather than leaving it to be assumed.
     */
    async note(refId, { body } = {}) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');
      /* `cleanNote` and not a second rule written out here: the length cap,
       * the trimming and the wording of the refusal are decisions somebody
       * made once, and a note on a deal is a note. */
      const text = cleanNote(body, { required: true, what: 'leave a note' });
      rememberDeal(row, { what: 'noted', note: text }, { title: 'Left a note on a partnership' });
      savePartnerships();
      return clone(withLinks(row));
    },

    /**
     * THE WHOLE ACCOUNT, LATEST FIRST.
     *
     * Sorted here rather than at the point of writing, so a seeded entry
     * filed at `receivedAt` and a note written this afternoon land in the
     * order they happened rather than the order they were appended — and
     * then latest first, which is the rule on every history in the product.
     */
    async history(refId) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');
      const items = [...(row.history || [])]
        .sort((a, b) => new Date(b.at) - new Date(a.at));
      return clone({ refId, items });
    },

    async tags() {
      await wait();
      const rows = [];
      for (const p of state.partnerships) {
        const linked = new Set(p.sources.map((link) => link.refId));
        /* The union: everything this account has sent us, plus anything
         * linked that somehow is not in that list — a link to a row since
         * deleted still has to keep its card lit, or the card silently
         * claims the account left the pipeline. */
        for (const refId of new Set([...interactionsOf(p.handle), ...linked])) {
          rows.push({
            refId,
            partnershipRefId: p.refId,
            handle: p.handle,
            stage: p.stage,
            stageLabel: stageLabel(p.stage),
            value: p.value ?? null,
            valueEstimated: Boolean(p.valueEstimated),
            linked: linked.has(refId),
          });
        }
      }
      return clone(rows);
    },

    /**
     * EVERYTHING THE DIALOG NEEDS, RESOLVED ONCE, HERE.
     *
     * The alternative was handing the card's own copy of the person to the
     * button and letting the dialog assemble a partnership out of it. That
     * puts the rule for "what counts as the same account" in a view, and
     * the rule is the whole feature: tagging a second mention from a handle
     * that is already in the pipeline must join the partnership that exists,
     * not open a second one beside it.
     */
    async forInteraction(refId) {
      await wait();
      const found = findStarrable(refId);
      if (!found) throw notFound('INTERACTION');
      const who = personOf(found);
      if (!who.handle) {
        /*
         * INSTAGRAM WILL NOT NAME EVERYBODY. A comment from an account with
         * a restricted profile arrives with no handle at all, and a
         * partnership is a relationship with an account — there is nothing
         * here to have one with. Said plainly rather than silently refused.
         */
        throw new FixtureError(
          'VALIDATION_FAILED',
          'Instagram does not name who wrote this, so there is no account to put in the pipeline.',
          422,
        );
      }
      const row = partnershipFor(refId, who.handle);
      /*
       * IN THE PIPELINE AND LINKED TO IT ARE TWO DIFFERENT FACTS, and the
       * dialog has to be able to tell them apart. An account can be in the
       * pipeline because of a DM last week while the mention somebody is
       * looking at now is attached to nothing — there is a partnership to
       * change, and there is no link to take off.
       */
      const linked = Boolean(row?.sources.some((link) => link.refId === refId));
      return clone({
        refId,
        of: found.of,
        kindWord: KIND_WORD[found.of] ?? 'interaction',
        what: found.what,
        handle: who.handle,
        displayName: who.displayName,
        href: found.href,
        currency: CONFIG.currency,
        stages: F.PIPELINE,
        offerKinds: F.OFFER_KINDS,
        linked,
        partnership: row ? withLinks(row) : null,
        removal: linked ? removalFor(row, refId, found.of) : null,
      });
    },

    /**
     * UPSERT, AND THE WORD IS EXACT.
     *
     * One call does all four of: start a partnership that does not exist,
     * join one that does, move it to another stage, and put a figure on it.
     * They are one act from where somebody is standing — they have just read
     * something and decided what it is worth — and splitting them into four
     * endpoints would mean the screen deciding which to call, which is the
     * screen holding the rule again.
     *
     * A VALUE LEFT BLANK IS NOT A VALUE OF ZERO. `undefined` means "I am not
     * saying", and whatever was there stays. `null` means "take the number
     * off", which is a thing somebody genuinely wants when the figure turned
     * out to be wrong. Nought is nought.
     */
    async tag(refId, { stage = 'new', value, estimated = false, offer } = {}) {
      await wait();
      if (!F.PIPELINE.some((p) => p.key === stage)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a stage.', 422);
      }
      const amount = readValue(value);
      /*
       * BOTH SIDES READ BEFORE ANYTHING IS WRITTEN, so a bad figure on
       * their side cannot leave a half-made partnership behind.
       */
      const offerAsked = offer !== undefined && offer !== null;
      if (offerAsked && offer.kind !== undefined && offer.kind !== null && offer.kind !== ''
        && !offerKind(offer.kind)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a kind of offer this pipeline knows.', 422);
      }
      const offerAmount = offerAsked ? readOfferAmount(offer.amount) : undefined;
      const offerTerms = offerAsked ? readOfferTerms(offer.terms) : undefined;
      const found = findStarrable(refId);
      if (!found) throw notFound('INTERACTION');
      const who = personOf(found);
      if (!who.handle) {
        throw new FixtureError(
          'VALIDATION_FAILED',
          'Instagram does not name who wrote this, so there is no account to put in the pipeline.',
          422,
        );
      }

      let row = partnershipFor(refId, who.handle);
      let started = false;
      if (!row) {
        row = {
          refId: `par-${Math.random().toString(36).slice(2, 8)}`,
          handle: who.handle,
          displayName: who.displayName ?? who.handle.replace('@', ''),
          followerCount: who.followerCount ?? 0,
          isVerified: Boolean(who.isVerified),
          stage,
          value: null,
          valueEstimated: false,
          valueNote: 'Nobody has put a figure on this yet.',
          receivedAt: found.at ?? new Date().toISOString(),
          /* Whoever recognised it owns it. An offer nobody took is the
           * offer that goes cold, and the person tagging it has just read
           * it — making them claim it in a second step is a step that
           * quietly does not happen. */
          owner: { refId: meRefId() ?? 'emp-0001-aaaa', name: F.ME.enterprise.person.name },
          standing: who.standing ?? 'neutral',
          summary: found.what || 'Recognised from an interaction.',
          firstAskedAt: found.at ?? new Date().toISOString(),
          createdFrom: 'tag',
          completedAt: null,
          completedBy: null,
          completedFrom: null,
          sources: [],
        };
        state.partnerships.push(row);
        started = true;
      }

      const from = row.stage;
      row.stage = stage;
      markCompletion(row, from);
      if (!row.sources.some((link) => link.refId === refId)) {
        row.sources.push({
          kind: found.of, refId, at: new Date().toISOString(), by: F.ME.enterprise.person.name,
        });
      }
      if (amount !== undefined) {
        row.value = amount;
        /*
         * WHOSE NUMBER IT IS, ANSWERED BY THE PERSON WHO TYPED IT.
         *
         * This used to be decided here, and decided wrongly: a figure typed
         * by hand was recorded as a figure the sender NAMED. But the
         * commonest reason an agent types one is that the sender named
         * nothing — "trade pricing for 40 sites" is worth working out and
         * is not a quote. Forcing every hand-entered figure to be a quote
         * meant the honest ones had to be left blank, which is how a
         * pipeline total becomes a number nobody will stand behind.
         *
         * The tilde, the chip and the open total's "~" all read this one
         * flag, so it is the difference between a forecast and a claim.
         */
        row.valueEstimated = amount === null ? false : Boolean(estimated);
        row.valueNote = amount === null
          ? 'The figure was taken off.'
          : estimated
            ? `Worked out by ${F.ME.enterprise.person.name} from a ${KIND_WORD[found.of] ?? 'interaction'}`
              + ' — they named no figure.'
            : `Named by them, entered by ${F.ME.enterprise.person.name}`
              + ` from a ${KIND_WORD[found.of] ?? 'interaction'}.`;
      }

      if (offerAsked) {
        const kindChanged = offer.kind !== undefined && offer.kind !== row.offerKind;
        row.offerKind = offer.kind === undefined ? row.offerKind : (offer.kind || null);
        row.offerAmount = row.offerKind === null
          ? null
          : offerAmount !== undefined ? offerAmount : (kindChanged ? null : row.offerAmount);
        row.offerTerms = row.offerKind === null
          ? null
          : offerTerms !== undefined ? offerTerms : row.offerTerms;
      }

      savePartnerships();
      /*
       * WHAT CHANGED, NOT THAT SOMETHING DID.
       *
       * An activity log reading "Linked something to a partnership" four
       * times is a log that records that work happened and refuses to say
       * what — which is the one thing anybody opens it for. The stage, the
       * move if there was one, and the figure with whose number it is all
       * go in the line.
       */
      recordAudit(started ? 'Started a partnership' : 'Linked something to a partnership', row.handle, {
        kind: 'pipeline',
        detail: [
          from === stage ? stageLabel(stage) : `${stageLabel(from)} to ${stageLabel(stage)}`,
          amount === undefined ? null
            : amount === null ? 'figure taken off'
              : `${estimated ? 'our estimate ~' : ''}${logMoney(amount)}`,
          offerAsked && offerLine(row) ? `they offer ${offerLine(row)}` : null,
        ].filter(Boolean).join(' · '),
        link: '/app/partnerships.html',
      });
      return clone({ partnership: withLinks(row), started });
    },

    /**
     * REMOVING A LINK IS NOT ALWAYS REMOVING A PARTNERSHIP, and the
     * difference is not the caller's to guess. See `removalFor`: a
     * partnership that exists only because somebody tagged this one thing
     * goes with it; one that arrived as an offer, or that has other things
     * against it, keeps its stage, its owner and its figure and loses only
     * the link.
     */
    /**
     * OFF THE BOARD ENTIRELY, asked from the partnership itself.
     *
     * `untag` is the other removal and answers a different question: it is
     * asked from an INTERACTION, and most of the time what it means is
     * "this mention is not part of that deal" — the partnership survives.
     * This one is asked while looking at the partnership, where there is no
     * ambiguity about what is being removed.
     *
     * THE INTERACTIONS SURVIVE. Nothing is deleted but the pipeline record:
     * the mention, the comment and the thread it was recognised from are
     * still where they were, still starrable, still readable. What goes is
     * our claim that this is business — which is exactly what somebody
     * means when they say it should not be on the board.
     */
    async remove(refId) {
      await wait();
      const row = state.partnerships.find((p) => p.refId === refId);
      if (!row) throw notFound('PARTNERSHIP');
      state.partnerships = state.partnerships.filter((p) => p.refId !== refId);
      savePartnerships();
      recordAudit('Removed a partnership', row.handle, {
        kind: 'pipeline',
        detail: [
          stageLabel(row.stage),
          row.value === null || row.value === undefined
            ? null
            : `${row.valueEstimated ? '~' : ''}${logMoney(row.value)}`,
          row.sources.length
            ? `${row.sources.length} link${row.sources.length === 1 ? '' : 's'} released`
            : null,
        ].filter(Boolean).join(' · '),
        link: '/app/partnerships.html',
      });
      return clone({ removed: true, handle: row.handle, released: row.sources.length });
    },

    async untag(refId) {
      await wait();
      const row = state.partnerships.find((p) => p.sources.some((link) => link.refId === refId));
      if (!row) throw notFound('PARTNERSHIP_LINK');
      const plan = removalFor(row, refId, row.sources.find((l) => l.refId === refId)?.kind);
      row.sources = row.sources.filter((link) => link.refId !== refId);
      if (plan.verb === 'remove') {
        state.partnerships = state.partnerships.filter((p) => p.refId !== row.refId);
        savePartnerships();
        recordAudit('Removed a partnership', row.handle, {
          kind: 'pipeline', link: '/app/partnerships.html' });
        return clone({ removed: true, handle: row.handle, partnership: null });
      }
      savePartnerships();
      recordAudit('Unlinked something from a partnership', row.handle,
        {
        kind: 'pipeline', detail: stageLabel(row.stage), link: '/app/partnerships.html' });
      return clone({ removed: false, handle: row.handle, partnership: withLinks(row) });
    },
  },

  /**
   * ALERTS — the correction to the whole dashboard genre. A product you have
   * to remember to open is a product you stop opening.
   */
  /**
   * The settings a business owns.
   *
   * Read and written through one shape, so the screen never has to know
   * which fields it is allowed to send. Both are validated against closed
   * lists — a free-text time zone is a time zone that silently does nothing.
   */
  settings: {
    async get() {
      await wait();
      return clone({
        ...state.settings,
        timezones: F.TIMEZONES,
        /* Only people who could actually pick the work up. An invited or
         * disabled colleague as the default owner is a queue going nowhere. */
        assignable: state.employees
          .filter((e) => e.status === 'active')
          .map((e) => ({ refId: e.refId, name: e.name })),
      });
    },

    async save({ timezone, defaultOwnerRefId = null }) {
      await wait();
      if (!F.TIMEZONES.includes(timezone)) {
        throw new FixtureError('VALIDATION_FAILED', 'Choose one of the listed time zones.', 422);
      }
      if (defaultOwnerRefId) {
        const owner = state.employees.find((e) => e.refId === defaultOwnerRefId);
        if (!owner) throw notFound('EMPLOYEE');
        if (owner.status !== 'active') {
          throw new FixtureError('VALIDATION_FAILED', 'That person cannot pick up conversations yet.', 422);
        }
      }
      const before = { ...state.settings };
      state.settings = { timezone, defaultOwnerRefId: defaultOwnerRefId || null };
      if (before.timezone !== timezone) {
        recordAudit('Changed the time zone', timezone, {
          kind: 'settings', link: '/app/settings.html' });
      }
      if (before.defaultOwnerRefId !== state.settings.defaultOwnerRefId) {
        const owner = state.employees.find((e) => e.refId === state.settings.defaultOwnerRefId);
        recordAudit('Changed who unowned conversations go to', owner ? owner.name : 'nobody',
          {
          kind: 'settings', link: '/app/settings.html' });
      }
      return clone(state.settings);
    },
  },

  /**
   * INTERACTIONS — what was said ABOUT us, as opposed to TO us.
   *
   * Three reads and no writes. Everything actionable on these screens hands
   * off to the inbox, because a reply belongs on a thread with a name against
   * it and not in a gallery.
   */
  interactions: {
    /**
     * Story mentions.
     *
     * Default is the last 24 hours — the window a story actually lives in —
     * but expired ones are kept and can be asked for, because our copy
     * outlives the story and that is the whole point of holding them.
     */
    async storyMentions({
      includeExpired = false, filters = [], term = null, sort = 'newest', cursor = null,
    } = {}) {
      await wait();
      const order = tagSort(sort);
      const needle = needleOf(term);
      /*
       * THE SEARCH NARROWS THE UNIVERSE; THE CHIPS NARROW WITHIN IT.
       *
       * Order matters here and it is not arbitrary. The chip counts are
       * deliberately taken over the unfiltered list, so a chip reading "4"
       * tells somebody what pressing it would yield. A typed term is not a
       * chip: it is somebody saying which rows they are talking about at
       * all. Counting the chips over everything while showing two search
       * hits would put "Nobody has it · 9" above a list of two.
       */
      const inWindow = state.storyMentions
        .filter((m) => (includeExpired ? true : !m.expired))
        .filter((m) => saysAny(needle, [m.handle, m.displayName, m.caption, m.reading, m.handledBy]));
      const rows = withBand(applyInteractionFilters(inWindow, filters, F.ME.enterprise.employeeRefId))
        .sort(order);
      return clone({
        ...page(rows, cursor),
        term: needle || null,
        sort,
        matched: rows.length,
        /* Counted over the window, not over the filtered rows: the chips are
         * how somebody decides what to press, and a count that only described
         * what is already on screen would read zero for every chip they have
         * not pressed yet. */
        counts: interactionCounts(inWindow, F.ME.enterprise.employeeRefId),
        liveCount: state.storyMentions.filter((m) => !m.expired).length,
        expiredCount: state.storyMentions.filter((m) => m.expired).length,
        /*
         * Hours a story survives on Instagram. The comment here used to claim
         * this was config and "the same number the inbox window note and the
         * service clock both read" — it was a literal, and the claim was the
         * worse half: tying a story's lifetime to our DM window would be
         * exactly the coupling the two-clocks rule exists to prevent. It is
         * its own config value now, and deliberately not that one.
         */
        windowHours: CONFIG.story.lifetimeHours,
      });
    },

    async mentions({
      kind = null, filters = [], term = null, sort = 'newest', cursor = null,
    } = {}) {
      await wait();
      if (kind && !['post', 'comment'].includes(kind)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a kind of mention.', 422);
      }
      const order = tagSort(sort);
      const needle = needleOf(term);
      /* The search narrows the universe the chips are counted over — see
       * the note in storyMentions. */
      const ofKind = state.mentions
        .filter((m) => (kind ? m.kind === kind : true))
        /* WHOSE POST IT IS, SEARCHABLE TOO. Half of these sit under somebody
         * else's post, and "the one under Ben's" is how people refer to
         * them — more often than by the handle that did the tagging. */
        .filter((m) => saysAny(needle, [
          m.handle, m.displayName, m.caption, m.reading,
          m.mediaOwnerHandle, m.mediaOwnerName, m.handledBy,
          ...(m.notes || []).map((n) => n.body),
        ]));
      const rows = withBand(applyInteractionFilters(ofKind, filters, F.ME.enterprise.employeeRefId))
        .sort(order);
      return clone({
        ...page(rows, cursor),
        term: needle || null,
        sort,
        matched: rows.length,
        counts: interactionCounts(ofKind, F.ME.enterprise.employeeRefId),
        /* Being talked about is not being talked to, and the split is worth
         * stating: half of these sit under somebody else's post where no
         * reply from us would make any sense. */
        onOurs: state.mentions.filter((m) => m.ours).length,
        onTheirs: state.mentions.filter((m) => !m.ours).length,
      });
    },

    /**
     * REPLYING, AND THE FOUR PLACES A REPLY CAN GO.
     *
     * The backend can perform exactly five outbound acts, and three of them
     * are replies. Which one applies is decided by what was replied to, not
     * by a dropdown somebody could get wrong:
     *
     *   a story mention          → a direct message, in the thread it arrived in
     *   a comment on our post    → a reply under that comment
     *   a comment mentioning us  → a reply under that comment, on their post
     *   a caption mentioning us  → EITHER a comment on their post, OR a reply
     *                              to one of the comments that tagged us
     *
     * ONLY THE LAST ONE IS A CHOICE, and it is a real one: a top-level
     * comment addresses their whole audience, and a reply addresses the
     * person who tagged us. They reach different people and the screen must
     * not pick for them.
     *
     * A STORY REPLY IS A DM AND OBEYS THE DM CLOCK. The story expiring is
     * irrelevant — the thread outlives it — but the reply window does not,
     * and this refuses exactly where the platform would.
     */
    async reply(refId, { body, target = null, commentRefId = null, note = null } = {}) {
      await wait();
      const { row } = findInteraction(refId);
      if (!row) throw notFound('INTERACTION');

      /*
       * TWO PIECES OF TEXT WITH VERY DIFFERENT DESTINATIONS. `body` is
       * published on Instagram under the business's name. `note` goes to
       * colleagues and nowhere else. They are validated apart and never
       * concatenated, and the composer that collects them keeps them visibly
       * apart for the same reason.
       */
      const why = cleanNote(note);
      const text = String(body ?? '').trim();
      if (!text) throw new FixtureError('VALIDATION_FAILED', 'Write something first.', 422);
      if (text.length > 2200) {
        throw new FixtureError('VALIDATION_FAILED', 'Instagram will not take more than 2,200 characters.', 422);
      }

      const allowed = replyTargets(row);
      const chosen = target || (allowed.length === 1 ? allowed[0].key : null);
      if (!chosen) {
        throw new FixtureError('VALIDATION_FAILED', 'Say where the reply should go.', 422);
      }
      if (!allowed.some((t) => t.key === chosen)) {
        throw new FixtureError('VALIDATION_FAILED', 'That reply cannot be sent from here.', 422);
      }
      /*
       * ONE CANDIDATE IS NOT A CHOICE. When the mention IS the comment, the
       * comment to reply under is that comment, and refusing to send until
       * somebody confirms the only possibility is a question with one answer.
       * It stays a hard refusal where it is genuinely ambiguous: tagged in a
       * caption with three comments under it, nobody can guess which.
       */
      const underComment = chosen === 'mention_comment_reply'
        ? (commentRefId || (row.kind === 'comment' ? row.refId : null))
        : commentRefId;
      if (chosen === 'mention_comment_reply' && !underComment) {
        throw new FixtureError('VALIDATION_FAILED', 'Pick the comment to reply to.', 422);
      }

      if (chosen === 'dm') {
        const conversation = row.conversationRefId
          ? findConversation(row.conversationRefId)
          : null;
        if (!conversation) throw notFound('CONVERSATION');
        if (!conversation.canReply) {
          throw new FixtureError(
            conversation.replyBlockedReason || 'REPLY_NOT_ALLOWED',
            'The window on this conversation has closed, so a direct message cannot be sent.',
            409,
          );
        }
        const message = {
          refId: `msg-${Math.random().toString(36).slice(2, 8)}`,
          direction: 'outbound',
          body: text,
          sentAt: new Date().toISOString(),
          authorName: F.ME.enterprise.person.name,
          deliveryStatus: 'sent',
          attachments: [],
          /*
           * KEPT ON THE MESSAGE AS WELL AS IN THE HISTORY, and the second
           * copy is not redundant. The history answers "how did this one get
           * here" to somebody who opened a dialog to ask. The thread answers
           * "why did we say that" to somebody scrolling it next week, who
           * will never think to ask. Same string, one source, two readers.
           *
           * It is never sent. `body` goes to Instagram; this does not, and
           * the two are kept in separate fields for exactly that reason.
           */
          note: why,
        };
        (state.messages[row.conversationRefId] ||= []).push(message);
        conversation.messageCount += 1;
        conversation.lastMessageAt = message.sentAt;
        conversation.unreadCount = 0;
      }

      /*
       * OBSERVED, AND ONLY NOW. `replied`/`answered` turn true because a
       * reply actually left through this product — never because somebody
       * closed the card. That is the whole basis of the "no reply sent"
       * filter and of the conservative unanswered counts on Our posts.
       */
      if ('replied' in row) row.replied = true;
      if ('answered' in row) { row.answered = true; row.answeredBy = F.ME.enterprise.person.name; }
      row.lastReply = {
        at: new Date().toISOString(),
        by: F.ME.enterprise.person.name,
        target: chosen,
        commentRefId: underComment || null,
        body: text,
        /* Kept here as well as in the trail. On somebody else's post this is
         * the only record there is, and the section draws the note beside
         * the words it explains. Never published — separate field, never
         * concatenated with `body`. */
        note: why,
      };
      /* The words are kept with the entry. "Alex replied" is a fact; what
       * Alex actually said is the thing anybody reading this back wants. */
      remember(row, { what: 'replied', target: chosen, body: text, note: why });

      /*
       * A PUBLISHED REPLY IS KEPT WHERE THE COMMENT IS, and until now it was
       * kept nowhere.
       *
       * Only the DM branch above wrote a message. A reply published under a
       * comment set `replied`, flipped the chip to "Answered", and left the
       * comment section underneath showing nothing — which on Our posts
       * reads as a reply that failed to load, and on the mention panel read
       * as a reply that never left. The words were in the trail behind a
       * dialog and in no other place on the product.
       *
       * They go in the comment's own thread, which is a `comment_thread`
       * conversation and deliberately not a direct message: it is not in the
       * inbox, and the one screen that reads it draws it under the comment,
       * in public, where it was actually published.
       */
      if (chosen !== 'dm') {
        const under = underComment ? findInteraction(underComment).row : null;
        const threadRefId = commentThreadOf(under ?? row);
        const thread = threadRefId ? findConversation(threadRefId) : null;
        if (thread) {
          const published = {
            refId: `msg-${Math.random().toString(36).slice(2, 8)}`,
            direction: 'outbound',
            body: text,
            sentAt: row.lastReply.at,
            authorName: F.ME.enterprise.person.name,
            deliveryStatus: 'sent',
            attachments: [],
            /* Never published. `body` goes to Instagram; this is for the
             * colleague who reads the reply back next week and asks why. */
            note: why,
          };
          (state.messages[threadRefId] ||= []).push(published);
          thread.messageCount += 1;
          thread.lastMessageAt = published.sentAt;
        }
      }

      /*
       * AND THE SAME EVENT'S OTHER ROW LEARNS IT TOO. A tag under our own
       * post is a mention row and a comment row; answering it from either
       * screen answers it, and leaving the other one reading "no reply sent"
       * would put a real question back in somebody's queue.
       */
      const twin = twinOf(row);
      if (twin) {
        if ('replied' in twin) twin.replied = true;
        if ('answered' in twin) {
          twin.answered = true;
          twin.answeredBy = F.ME.enterprise.person.name;
        }
        twin.lastReply = { ...row.lastReply };
      }
      return clone({ row, target: chosen });
    },

    /**
     * HIDE AND DELETE — the two verbs Instagram gives us, and only where it
     * gives them.
     *
     * An account can moderate the comments on ITS OWN media and nothing
     * else. That is the platform's rule, not ours, and it is the whole
     * reason this is refused on a tag under somebody else's post: there is
     * no endpoint, and a fixture that accepted the verb anyway would hide
     * the one case the screen has to handle.
     *
     * HIDE IS REVERSIBLE AND SAYS SO. The comment stays readable to us — we
     * hold it — and Instagram shows it to nobody but its author, who is not
     * told. `show` is the undo, which is why it is accepted here and is not
     * one of the two advertised actions.
     *
     * DELETE IS NOT REVERSIBLE, and what is kept afterwards matters. The
     * comment goes from Instagram; the row does not go from here. Who
     * deleted it, when, why, and what it said are exactly what somebody will
     * need in three months when the account that wrote it complains, and
     * they are the half the platform does not keep for us. A deleted
     * comment that simply vanished would also move every count on the post
     * with nothing on screen to explain it.
     */
    async moderate(refId, action, { note = null } = {}) {
      await wait();
      if (!['hide', 'show', 'delete'].includes(action)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a moderation action.', 422);
      }
      const { row } = findInteraction(refId);
      if (!row) throw notFound('INTERACTION');

      /*
       * OURS TO MODERATE? A `cmt-` row is a comment on our own post by
       * construction — it is in that post's list. A `mnt-` row is a tag,
       * and only the ones on our own media can be touched.
       */
      const onOurPost = String(row.refId).startsWith('cmt-') || Boolean(row.ours);
      if (!onOurPost) {
        throw new FixtureError(
          'NOT_OUR_MEDIA',
          'Instagram only lets an account moderate comments on its own posts, and this '
          + 'one is not yours.',
          409,
        );
      }
      if (row.deleted) {
        throw new FixtureError('ALREADY_DELETED', 'That comment has already been deleted.', 409);
      }

      const why = cleanNote(note);
      const now = new Date().toISOString();
      const by = F.ME.enterprise.person.name;

      if (action === 'delete') {
        row.deleted = true;
        row.deletedAt = now;
        row.deletedBy = by;
        /* Hidden and deleted at once is a state nobody can read. Deleting
         * supersedes it, so the row does not claim both. */
        row.hidden = false;
        remember(row, { what: 'deleted', reason: why });
      } else {
        row.hidden = action === 'hide';
        row.hiddenAt = row.hidden ? now : null;
        row.hiddenBy = row.hidden ? by : null;
        remember(row, { what: row.hidden ? 'hidden' : 'shown', reason: why });
      }

      /*
       * AND THE SAME EVENT'S OTHER ROW. A tag under our own post is a
       * mention row and a comment row; hiding it from one screen and leaving
       * the other showing it as live is the same disagreement replying
       * already had to fix.
       */
      const twin = twinOf(row);
      if (twin) {
        twin.deleted = row.deleted ?? false;
        twin.deletedAt = row.deletedAt ?? null;
        twin.deletedBy = row.deletedBy ?? null;
        twin.hidden = row.hidden ?? false;
        twin.hiddenAt = row.hiddenAt ?? null;
        twin.hiddenBy = row.hiddenBy ?? null;
      }
      return clone(row);
    },

    /** Everything that has happened to one item, latest first. */
    /**
     * A NOTE WITH NO ACTION ATTACHED.
     *
     * Most notes ride along with the thing they explain, which is where they
     * belong. This is for the other case: somebody who has looked into a
     * mention and found something the next person needs — she has already
     * been refunded, this account does this every month, legal are aware —
     * but who is not the person who will act on it. Without this they either
     * take an action they do not want to take in order to leave the note, or
     * the finding is lost.
     */
    /**
     * A PERSON OVERRULING THE MODEL.
     *
     * The reading is a claim, it is labelled as one on every card, and until
     * now nobody could act on disagreeing with it. That is the wrong way
     * round: the category is what the lanes route on, what every chip counts
     * and what the filters select, so a reading the model got wrong filed the
     * row wrong permanently and quietly taught the counts to be wrong too.
     *
     * THE CORRECTED VALUE BECOMES THE ROW'S VALUE, because it is what the
     * product now believes and every surface should say the same thing. What
     * the model said is NOT discarded — it moves into the correction record
     * as `wasCategory` / `wasMood`. Two reasons, and both matter:
     *
     *   1. It is the only measurement of the model we will ever get for free.
     *      How often people correct it, and in which direction, is the signal
     *      that says whether a prompt change helped. Overwriting in place
     *      destroys the before, and the before is the whole experiment.
     *   2. A row a person has checked is worth more than an unreviewed one,
     *      and nothing would say which was which.
     *
     * NOT A FREE-TEXT EDIT. The sentence under the badge stays the model's
     * own words. Letting somebody rewrite it would produce a card where a
     * human paragraph sits under a label reading "read as", which is the one
     * claim this block exists to make honestly.
     */
    async correctReading(refId, { category, mood, note = null } = {}) {
      await wait();
      const { row } = findInteraction(refId);
      if (!row) throw notFound('INTERACTION');

      const known = (list, value) => list.some((entry) => entry.key === (value ?? null));
      if (category !== undefined && !known(READING_CATEGORIES, category)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a category we keep.', 422);
      }
      if (mood !== undefined && !known(READING_MOODS, mood)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a mood we keep.', 422);
      }
      const why = cleanNote(note);

      const nextCategory = category === undefined ? (row.category ?? null) : (category ?? null);
      const nextMood = mood === undefined ? (row.mood ?? null) : (mood ?? null);
      const sameCategory = (row.category ?? null) === nextCategory;
      const sameMood = (row.mood ?? null) === nextMood;
      /* Refused rather than written as a no-op: an empty correction in the
       * trail is a person appearing to have overruled the model while
       * changing nothing, which is worse than no record at all. */
      if (sameCategory && sameMood) {
        throw new FixtureError('VALIDATION_FAILED', 'That is what it already says.', 422);
      }

      /* THE FIRST correction keeps the MODEL's values. A second correction
       * must not overwrite them with the first person's answer, or two edits
       * erase what the model actually said. */
      const original = row.correction
        ? { wasCategory: row.correction.wasCategory, wasMood: row.correction.wasMood }
        : { wasCategory: row.category ?? null, wasMood: row.mood ?? null };

      row.category = nextCategory;
      row.mood = nextMood;
      row.correction = {
        ...original,
        by: F.ME.enterprise.person.name,
        at: new Date().toISOString(),
        note: why,
      };
      remember(row, {
        what: 'corrected',
        from: labelReading(original.wasCategory, original.wasMood),
        to: labelReading(nextCategory, nextMood),
        note: why,
      });
      return clone(row);
    },

    async note(refId, { body } = {}) {
      await wait();
      const { row } = findInteraction(refId);
      if (!row) throw notFound('INTERACTION');
      const text = cleanNote(body, { required: true, what: 'leave a note' });
      remember(row, { what: 'noted', note: text });
      return clone(row);
    },

    async history(refId) {
      await wait();
      const { row } = findInteraction(refId);
      if (!row) throw notFound('INTERACTION');
      return clone({ items: [...(row.history || [])].sort((a, b) => new Date(b.at) - new Date(a.at)) });
    },

    /** Where a reply to this thing is allowed to go, and what to call it. */
    async replyTargets(refId) {
      await wait();
      const { row } = findInteraction(refId);
      if (!row) throw notFound('INTERACTION');
      /* The comments it could go under travel WITH the targets, because they
       * are the second half of the same choice. The screen used to read them
       * off the mention row and hand them to the composer separately, which
       * worked only as long as two places agreed about what a tagged comment
       * was. */
      return clone({
        targets: replyTargets(row),
        handles: replyHandles(row),
        taggedComments: taggedCommentsFor(row),
      });
    },

    /**
     * HOW THE READER UNDERSTOOD ONE INTERACTION, whatever kind it is.
     *
     * `inbox.topics` and `inbox.goals` already served this for a thread and
     * for nothing else, which is why the two panels existed on one screen.
     * They are the same question about a mention or a story mention — what
     * subjects did this raise, what was the assistant trying to achieve —
     * and the fixtures are keyed by interaction ref, so one endpoint covers
     * all of them.
     *
     * ONE CALL RETURNING BOTH, not two. They are always drawn together,
     * always by the same gate, and two awaits for two tables that share a
     * heading is a round trip spent on nothing.
     *
     * AN EMPTY ANSWER IS AN ANSWER. A ref we hold nothing for returns two
     * empty arrays rather than a 404: "the reader recorded nothing here" is
     * a fact the panel prints, and is not the same as "that interaction
     * does not exist".
     */
    async reading(refId) {
      await wait();
      return clone({
        topics: F.TOPICS[refId] || [],
        goals: F.GOALS[refId] || [],
      });
    },

    /**
     * THE FILTER VOCABULARY, SERVED RATHER THAN TYPED INTO EACH SCREEN.
     *
     * It comes through the seam like everything else because it is a contract
     * and not decoration: the same list validates the query on the way in. A
     * screen holding its own copy would eventually offer a chip the server
     * refuses, and the person pressing it would get an error for asking a
     * question the screen itself suggested.
     */
    async filters() {
      await wait();
      return clone({
        items: INTERACTION_FILTERS, groups: FILTER_GROUPS, outcomes: OUTCOME_LABEL,
        categories: READING_CATEGORIES, moods: READING_MOODS,
        /* SERVED, NOT TYPED INTO THE DIALOG, for the third time and the same
         * reason: these four validate the write on the way in, so a picker
         * built from anything else could offer a band this layer refuses.
         * The default comes with them, so no screen spells "P2" itself and
         * changing the default is one edit rather than a search. */
        priorities: PRIORITIES, defaultPriority: DEFAULT_PRIORITY,
        /* SERVED, for the same reason the filter list is: the orders a list
         * can be read in are a contract, and a screen that offers one this
         * layer will refuse leaves somebody with an error for answering a
         * question the screen itself asked. */
        sorts: TAG_SORT_OPTIONS,
      });
    },

    /**
     * HAND ONE TO SOMEBODY.
     *
     * Refused for a person who cannot sign in. Workload exists partly to find
     * work stranded on a disabled account, and letting this call create that
     * state would be building the fault the other screen reports. A null
     * employee un-assigns, which is a different act and allowed.
     */
    async assign(refId, employeeRefId, { note = null, priority = null } = {}) {
      await wait();
      const { row, thread } = findInteraction(refId);
      if (!row) throw notFound('INTERACTION');
      /* Validated BEFORE anything is written, so a note over the cap cannot
       * leave the row handed over with the reason thrown away. */
      const why = cleanNote(note);
      /*
       * SAME RULE, AND THE SAME REASON, FOR THE PRIORITY. Both are validated
       * before a field moves, so a rejected value cannot leave the work
       * handed over and the urgency it was handed over WITH thrown away —
       * which is the half somebody would act on.
       *
       * `null` means the caller is not saying anything about urgency, which
       * is not the same as saying P2: handing a P0 to somebody else must not
       * quietly demote it just because the dialog that did it had no picker.
       */
      const band = priority === null ? null : cleanPriority(priority);
      /*
       * ONE INSTANT FOR ONE ACT.
       *
       * Raising something and handing it over in the same dialog is one
       * press, so both entries carry one timestamp rather than two a
       * millisecond apart. That is not tidiness: `historyTrail` draws
       * newest first and breaks a TIE BACKWARDS, so a shared timestamp is
       * what puts "Given to Sam" above "Priority P0" in the trail — the
       * order the reader needs. Two timestamps leave it to whichever
       * millisecond the clock happened to roll over in, which is how one
       * act reads two different ways on two different days.
       */
      const at = new Date().toISOString();
      if (band) setPriorityOn(row, band, { note: why, thread: Boolean(thread), at });
      if (employeeRefId === null) {
        /* A thread keeps its handovers in `handover`, which is what the
           inbox's own trail reads \u2014 see `findInteraction`. */
        if (thread) { handOver(row, null, { note: why, at }); return clone(row); }
        row.assignedTo = null;
        remember(row, { at, what: 'unassigned', note: why });
        return clone(row);
      }
      const employee = state.employees.find((e) => e.refId === employeeRefId);
      if (!employee) throw notFound('EMPLOYEE');
      if (employee.status !== 'active') {
        throw new FixtureError(
          'EMPLOYEE_INACTIVE',
          `${employee.name} cannot sign in, so work handed over would sit untouched.`,
          422,
        );
      }
      if (thread) { handOver(row, employee, { note: why, at }); return clone(row); }
      row.assignedTo = { refId: employee.refId, name: employee.name };
      remember(row, { at, what: 'assigned', to: employee.name, note: why });
      return clone(row);
    },

    /**
     * SAY WHAT GOES FIRST — on its own, without handing anything to anybody.
     *
     * A SEPARATE CALL, not a flag on `assign`, because raising something is
     * not a handover and must not look like one. Routing the two through one
     * endpoint would mean every priority change either re-asserted the
     * current owner (an "assigned" line in the trail for an act that moved
     * nobody) or passed `null` and took the work off them. Both are wrong in
     * the record, and the record is the point.
     *
     * NOT GATED ON OWNERSHIP. Urgency is a judgement about the business, not
     * about whoever happens to be holding the row — the person who knows a
     * complaint has turned into a refund is usually not the person it was
     * handed to. The trail names who changed it, which is the control that
     * actually answers for this.
     */
    async setPriority(refId, priority, { note = null } = {}) {
      await wait();
      const { row, thread } = findInteraction(refId);
      if (!row) throw notFound('INTERACTION');
      /* Both validated before anything moves, for the reason `assign` gives
       * above: a rejected note must not leave the band already changed. */
      const why = cleanNote(note);
      const band = cleanPriority(priority);
      setPriorityOn(row, band, { note: why, thread: Boolean(thread) });
      return clone(row);
    },

    /**
     * CLOSE IT. Records who said so and when, and nothing else — closing is a
     * statement by a person, not evidence that anything was sent. `replied`
     * is the observed half and this call must never touch it, or the one
     * filter that finds things closed without an answer stops working.
     */
    async close(refId, outcome = 'done', { note = null } = {}) {
      await wait();
      const { row, thread } = findInteraction(refId);
      if (!row) throw notFound('INTERACTION');
      /*
       * A THREAD HAS TWO ENDINGS AND NOT FOUR, so it is not closed here.
       *
       * "Dealt with / nothing needed / not valid" is a claim about one
       * arriving thing. A conversation is a back-and-forth that is either
       * still going or finished, which is what `status` records and what
       * the inbox's Resolve button writes, with its own trail. Writing
       * `handled` onto one would give it an ending two screens disagree
       * about, so this refuses and names the act that does work.
       */
      if (thread) {
        throw new FixtureError('NOT_CLOSEABLE_HERE',
          'A direct message is finished by resolving the thread, in the inbox.', 422);
      }
      const why = cleanNote(note);
      if (!CLOSED_STATES.includes(outcome)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a way to close something.', 422);
      }
      if (isClosedInteraction(row)) {
        throw new FixtureError('ALREADY_CLOSED', 'This is already closed.', 409);
      }
      row.handled = outcome;
      row.handledBy = F.ME.enterprise.person.name;
      row.handledAt = new Date().toISOString();
      remember(row, { what: 'closed', outcome, note: why });
      return clone(row);
    },

    /**
     * ══════════════════════════════════════════════════════════════════════
     * THE SAME TWO VERBS, OVER A GROUP.
     *
     * The inbox has been able to hand sixty-one complaints to one person in
     * one act since it was written, on the argument that the point of
     * grouping work is that you can act on the group — and that making
     * somebody click sixty-one times charges them for our categorisation
     * rather than paying them with it. Every word of that is as true of
     * ninety mentions arriving under one post, and the grids could only do
     * them one at a time.
     *
     * TWO VERBS AND NOT FIVE. Assign and close are the ones that are the
     * same act repeated; replying is not — forty identical public replies
     * is the reply-guy behaviour this product exists to avoid — and hiding
     * or deleting in bulk is a moderation sweep that should be slow. The
     * one-at-a-time menu still holds everything.
     *
     * PARTIAL SUCCESS IS REPORTED, NOT HIDDEN. Some of a selection will
     * already be closed, or belong to a story that expired, and a bulk call
     * that threw on the first of those would strand the other thirty-nine
     * in an unknown state. Each is tried, the failures are counted and the
     * first reason is kept, so the screen can say "38 closed, 2 were
     * already" rather than "it did not go through".
     * ══════════════════════════════════════════════════════════════════════
     */
    async handleMany(refIds, verb, { employeeRefId = null, outcome = 'done', note = null, priority = null } = {}) {
      await wait();
      if (!Array.isArray(refIds) || refIds.length === 0) {
        throw new FixtureError('VALIDATION_FAILED', 'Pick at least one of them.', 422);
      }
      if (refIds.length > MAX_BULK) {
        throw new FixtureError('VALIDATION_FAILED', `At most ${MAX_BULK} at a time.`, 422);
      }
      if (!['assign', 'close'].includes(verb)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not something to do to a group.', 422);
      }

      /*
       * EVERYTHING THAT CAN BE REFUSED IS REFUSED BEFORE ANYTHING IS
       * WRITTEN. A note over the cap, an unknown person, somebody who
       * cannot sign in: each of those is a reason to do nothing at all,
       * and finding out half way through leaves a selection split between
       * two states with no record of where the line fell.
       */
      const why = cleanNote(note);
      const band = priority === null ? null : cleanPriority(priority);
      let employee = null;
      if (verb === 'assign') {
        employee = state.employees.find((e) => e.refId === employeeRefId);
        if (!employee) throw notFound('EMPLOYEE');
        if (employee.status !== 'active') {
          throw new FixtureError(
            'EMPLOYEE_INACTIVE',
            `${employee.name} cannot sign in, so work handed over would sit untouched.`,
            422,
          );
        }
      } else if (!CLOSED_STATES.includes(outcome)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a way to close something.', 422);
      }

      const at = new Date().toISOString();
      const done = [];
      const refused = [];
      /* How many the band actually MOVED, which is not how many were
         selected — see `assignMany`, where the same distinction is the
         difference between a toast somebody can check and one they cannot. */
      let raised = 0;
      for (const refId of refIds) {
        const { row, thread } = findInteraction(refId);
        if (!row) { refused.push({ refId, why: 'We no longer hold that one.' }); continue; }
        if (verb === 'assign') {
          /* BEFORE THE HANDOVER, so the trail reads in the order the acts
             happened: somebody raised it, then gave it to Sam. Reversed, it
             reads as Sam being handed ordinary work and then somebody
             raising it behind their back, which is a different story. */
          if (band && setPriorityOn(row, band, { note: why, thread: Boolean(thread), at })) raised += 1;
          /* One act, two records. See `findInteraction`. */
          if (thread) handOver(row, employee, { note: why, at });
          else {
            row.assignedTo = { refId: employee.refId, name: employee.name };
            (row.history ||= []).push({ at, by: F.ME.enterprise.person.name, what: 'assigned', to: employee.name, note: why });
          }
          done.push(refId);
          continue;
        }
        /* Refused with the reason, not silently skipped \u2014 somebody who
           ticked nine things and closed six is owed the other three. */
        if (thread) {
          refused.push({ refId, why: 'A direct message is finished by resolving the thread.' });
          continue;
        }
        if (isClosedInteraction(row)) {
          refused.push({ refId, why: 'It was already closed.' });
          continue;
        }
        row.handled = outcome;
        row.handledBy = F.ME.enterprise.person.name;
        row.handledAt = at;
        (row.history ||= []).push({ at, by: F.ME.enterprise.person.name, what: 'closed', outcome, note: why });
        done.push(refId);
      }

      /*
       * ONE ENTRY IN THE LOG, NOT FORTY. Forty rows saying the same thing
       * at the same second from the same person is the log describing our
       * loop rather than their act — and it buries everything else that
       * happened that minute. `shows` carries WHICH ones, because the
       * count is the half of a bulk act nobody can check afterwards.
       *
       * The per-row history still gets its own entry: that is the record
       * of what happened to THAT one, and it is read from the row.
       */
      if (done.length) {
        recordAudit(
          verb === 'assign' ? 'Handed several to somebody' : 'Closed several at once',
          verb === 'assign' ? employee.name : `${done.length} item${done.length === 1 ? '' : 's'}`,
          {
            kind: verb === 'assign' ? 'assigned' : 'closed',
            detail: `${done.length} item${done.length === 1 ? '' : 's'}`
              /* The raw key, as the one-at-a-time close records it. Putting
               * words on it is the view layer's job and this file does not
               * do the view layer's job — two spellings of one outcome in
               * one log is how a filter stops matching half its rows. */
              + (verb === 'close' ? ` \u2014 ${outcome}` : '')
              + (why ? ` \u2014 ${why}` : ''),
            note: why,
            shows: { of: 'interaction', refIds: done },
            link: verb === 'assign' ? `/app/workload.html?p=${employee.refId}` : null,
          },
        );
      }

      return clone({
        handled: done.length,
        refused: refused.length,
        /* The first reason, in words, so the screen says what went wrong
         * rather than how many times something did. */
        firstRefusal: refused[0]?.why ?? null,
        to: employee?.name ?? null,
        outcome: verb === 'close' ? outcome : null,
        priority: band,
        raised: band ? raised : null,
      });
    },

    /**
     * OPEN IT AGAIN, with a reason.
     *
     * The reason is required rather than optional. A reopen with no reason is
     * indistinguishable from a misclick to everybody who reads it afterwards,
     * and the whole value of the state is that somebody later can see what
     * "done" failed to settle.
     *
     * WHO CLOSED IT IS NOT ERASED. The record keeps handledBy and handledAt
     * so the history reads as a sequence rather than as a correction.
     */
    async reopen(refId, reason) {
      await wait();
      const { row } = findInteraction(refId);
      if (!row) throw notFound('INTERACTION');
      if (!isClosedInteraction(row)) {
        throw new FixtureError('NOT_CLOSED', 'Only something closed can be reopened.', 409);
      }
      /* The ending it had is kept, so "reopened from not valid" and
       * "reopened from dealt with" stay different stories. */
      row.closedAs = row.handled;
      /* The first note this product ever took, and now one of four that go
       * through the same validator — see cleanNote. Required here because a
       * reopen with no reason is the one that most needs one. */
      const text = cleanNote(reason, { required: true, what: 'reopen it' });
      row.handled = 'reopened';
      row.reopenedAt = new Date().toISOString();
      row.reopenedBy = F.ME.enterprise.person.name;
      row.reopenReason = text;
      remember(row, { what: 'reopened', reason: text, outcome: row.closedAs ?? null });
      return clone(row);
    },

    /** Our own posts, newest first, each carrying its latest comment. */
    async ourPosts({ term = null, cursor = null } = {}) {
      await wait();
      const needle = needleOf(term);
      const rows = [...F.POSTS]
        /* The caption and the topic the Eye read off the comments — the two
         * things anybody would have in mind when they say "the packaging
         * one". The comments themselves are searched on the post's own
         * screen, where they are the content rather than a count. */
        .filter((post) => saysAny(needle, [post.caption, post.topTopic]))
        .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
        .map((post) => {
          const comments = state.postComments[post.refId] || [];
          return {
            ...post,
            latestComment: comments.length ? clone(comments[0]) : null,
            /* What we read underneath, which is the half the platform does
             * not give you. Counted here so two screens cannot disagree. */
            unansweredComments: comments.filter((c) => !c.answered).length,
            stats: commentStats(comments),
          };
        });
      /*
       * THE SAME TALLY ACROSS EVERY POST, summed from the per-post ones and
       * never counted separately. The grid header and the card it sits above
       * disagreeing by one is the kind of fault nobody reports and everybody
       * stops trusting.
       */
      const everything = F.POSTS.flatMap((post) => state.postComments[post.refId] || []);
      return clone({
        ...page(rows, cursor),
        term: needle || null,
        matched: rows.length,
        /*
         * THE HEADLINE FIGURES DESCRIBE THE ACCOUNT, NOT THE PAGE.
         *
         * "Everything published on the account" over a count of the twenty
         * posts on screen is the fault this product keeps catching itself
         * at: a number that is checkable right up until the list is long
         * enough to page, and then quietly wrong. The grid below pages and
         * searches; these two do neither.
         */
        postCount: F.POSTS.length,
        unansweredComments: everything.filter((c) => !c.answered).length,
        stats: commentStats(everything),
      });
    },

    /**
     * One story mention, with the DM thread it arrived in.
     *
     * The thread is the point rather than a nicety. A story mention IS a
     * direct message — the story owner is the sender — so opening one should
     * land somebody in the same conversation they would find in the inbox,
     * with the story sitting in it where the platform puts it.
     */
    async storyMention(refId) {
      await wait();
      const story = state.storyMentions.find((m) => m.refId === refId);
      if (!story) throw notFound('STORY_MENTION');
      const conversation = story.conversationRefId
        ? state.eyeConversations.find((c) => c.refId === story.conversationRefId)
        : null;
      return clone({
        story,
        conversation: conversation ?? null,
        messages: story.conversationRefId ? (state.messages[story.conversationRefId] || []) : [],
      });
    },

    /**
     * One mention, opened — AND NEVER A DM THREAD.
     *
     * This used to return `conversation` and `messages`, and the screen drew
     * them down the right-hand column. It was wrong on the platform and the
     * fixtures were built to match the mistake, which is the worst way to be
     * wrong: two layers agreeing with each other about something neither
     * checked.
     *
     * A TAG IN A POST IS NOT A MESSAGE. It arrives as a mention notification
     * and is readable only where it was written — under that post. It is not
     * in the page's DM inbox, it has no thread, and there is no field we can
     * ask for that would give it one. Drawing it as a thread invented both a
     * sender and a conversation.
     *
     * A STORY MENTION IS THE OPPOSITE and keeps its thread; `storyMention`
     * still returns one. The story owner really did send a message, we
     * really can answer in that thread, and the inbox really does list it.
     * One of these two things is a DM and the product has to stop treating
     * them as variants of each other.
     */
    async mention(refId) {
      await wait();
      const mention = state.mentions.find((m) => m.refId === refId);
      if (!mention) throw notFound('MENTION');
      return clone({ mention, room: mentionRoom(mention), onPost: postContext(mention) });
    },

    /**
     * EVERYTHING THAT HAPPENED TO US ON ONE POST, as one place.
     *
     * A mention is one comment. A post is where four of them are arguing, and
     * the question somebody actually has — is this a bad batch or one unlucky
     * customer — cannot be answered from inside any single one of them. The
     * detail view can go up to this and back down to any of them.
     *
     * KEYED ON THE MEDIA, not on a mention, because the post outlives any one
     * tag on it and because a second tag arriving must land in the same place
     * rather than opening a second copy of it.
     */
    async mentionPost(mediaRefId) {
      await wait();
      const rows = state.mentions.filter((m) => m.mediaRefId === mediaRefId);
      if (!rows.length) throw notFound('MENTION_POST');

      /*
       * The caption mention is the post itself where we have one. Where we do
       * not — somebody tagged us in a comment and nobody tagged us in the
       * caption — the post is still real and we hold what the comment edge
       * told us about it, so the oldest row stands in for its media.
       */
      const ordered = [...rows].sort((a, b) => new Date(a.at) - new Date(b.at));
      const caption = ordered.find((m) => m.kind === 'post') ?? null;
      const subject = caption ?? ordered[0];

      return clone({
        mediaRefId,
        ours: Boolean(subject.ours),
        owner: {
          handle: subject.ours ? null : subject.mediaOwnerHandle ?? null,
          name: subject.ours ? null : subject.mediaOwnerName ?? null,
        },
        /* The post as a card, only when a tag in the caption gave us one. */
        caption,
        subject,
        mentions: ordered,
        room: mentionRoom(subject, { here: null }),
        counts: {
          tags: rows.length,
          open: rows.filter((m) => isOpenInteraction(m)).length,
          unanswered: rows.filter((m) => !m.replied).length,
        },
      });
    },

    /** One post with everything said under it, newest first. */
    async post(refId, { filters = [], sort = 'newest', here = null } = {}) {
      await wait();
      const post = F.POSTS.find((p) => p.refId === refId);
      if (!post) throw notFound('POST');
      if (!COMMENT_SORTS[sort]) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not an order we keep.', 422);
      }
      const all = state.postComments[refId] || [];
      /*
       * WHAT WE SAID BACK, UNDER THE COMMENT WE SAID IT TO.
       *
       * The row carried a link reading "Open the thread →" that went to
       * `/app/inbox.html?c=…` — and the inbox has held direct messages and
       * story mentions only since comment threads were taken out of it. The
       * list would not contain the thread; the reading pane beside it would
       * open it anyway, which is the exact conflation of a public reply and
       * a private one that removing them was meant to end. The comment three
       * lines above that link in the screen says so, and the link had gone
       * on doing the opposite.
       *
       * The replies belong where the comment is, so they come with it.
       */
      const withReplies = commentsWithReplies(refId);
      const comments = withBand(applyInteractionFilters(withReplies, filters, F.ME.enterprise.employeeRefId))
        .sort(COMMENT_SORTS[sort]);

      /*
       * THE ONE SOMEBODY CAME FOR, MARKED IN PLACE.
       *
       * The activity log and the person page both link at a COMMENT, and
       * this screen could only be told which POST. Landing somebody in a
       * column of forty and leaving them to find the line the entry was
       * about is the same miss as linking at the grid of every post, one
       * level down, and it is worse here because the column looks right.
       *
       * Marked rather than filtered to, because where it sits in the order
       * is half of what a comment means \u2014 a complaint with three apologies
       * above it is a different thing from the same complaint alone.
       */
      const found = here ? comments.find((c) => c.refId === here) : null;
      if (found) found.here = true;

      return clone({
        post,
        comments,
        sort,
        /* Asked for and not there: hidden by the chips, or gone from the
         * post entirely. The screen says which rather than silently showing
         * a list that does not contain what the link named. */
        here: found ? here : null,
        hereMissing: Boolean(here && !found),
        /* Over every comment on the post, not over the filtered ones — the
         * chips are how somebody chooses, so they have to describe the whole. */
        stats: commentStats(all),
        hiddenByFilter: all.length - comments.length,
      });
    },
  },

  /**
   * SAVED REPLIES. The cheapest fix for the biggest finding in this portal:
   * price, shipping, hours and allergens are not hard questions, they are
   * facts nobody wrote down, asked six hundred times a week.
   */
  /**
   * ──────────────────────────────────────────────────────────────────────
   * SAVED REPLIES — written once, filled per person, sent by a human.
   *
   * The library itself is the cheapest fix for the biggest finding on this
   * portal: price, shipping, hours, allergens, asked 608 times this week,
   * every one of them a fact somebody already knows and nobody wrote down.
   *
   * WHAT MAKES IT MORE THAN A CLIPBOARD is that the hole in the template
   * gets filled HERE, against the actual person being answered, before the
   * text ever reaches a screen. The page does not do the substitution: the
   * page does not know the customer's name, the template vocabulary, or the
   * fallbacks, and three screens each doing it slightly differently is how
   * one of them eventually publishes "Hi {{first_name}}" to a customer.
   *
   * NOTHING HERE SENDS ANYTHING. `forContext` hands back resolved text and
   * the agent presses Send, with the same last-look dialog as any other
   * reply. A saved reply that posted itself would be an assistant, and the
   * assistant is a separate product with a separate budget and a separate
   * set of restraints.
   * ──────────────────────────────────────────────────────────────────────
   */
  replies: {
    async list({ term = null } = {}) {
      await wait();
      const needle = needleOf(term);
      return clone({
        /* Shared with the team, plus this person's own. Filtered here and
         * not on the screen, because a page can only hide what it was given
         * and a private reply handed to the wrong browser is already out. */
        items: visibleReplies()
          /* THE WORDING, NOT ONLY THE TITLE. A library is searched by the
           * sentence somebody half remembers writing — "the one about the
           * courier" — and the title is our name for it, which is often
           * not the words in it. */
          .filter((row) => saysAny(needle, [row.title, row.body, row.scope]))
          .sort((a, b) => b.usedCount - a.usedCount)
          .map((row) => ({ ...withVariables(row), mine: isMine(row) })),
        term: needle || null,
        /* The library's real size, so the screen can say how many of them
         * the search is hiding rather than how many it found. */
        total: visibleReplies().length,
        /* The vocabulary travels with the list, for the same reason the
         * filter vocabulary does: it is a contract, and the same list
         * validates what comes back the other way. A screen holding its own
         * copy would eventually offer a variable the server refuses. */
        vocabulary: F.REPLY_VARIABLES,
        /*
         * NO QUESTION LIST ON THIS RESPONSE ANY MORE. It was here for one
         * reader \u2014 the chip that said which counted question a reply was
         * the designated answer to \u2014 and that chip is gone, because nothing
         * on this screen could set it and nothing on this screen acts on it.
         * `answers` still travels on the row and the Dashboard still reads
         * it; when the control is built, the list comes back with it rather
         * than sitting here unread in the meantime.
         */
      });
    },

    /**
     * THE LIBRARY, RESOLVED FOR ONE PERSON.
     *
     * Either a direct-message thread or an interaction — a comment, a tag, a
     * story mention. Both end in the same two facts we actually hold about
     * whoever is being answered, so both produce the same context and the
     * caller does not have to care which it has.
     */
    async forContext({ conversationRefId = null, interactionRefId = null } = {}) {
      await wait();
      const context = replyContext({ conversationRefId, interactionRefId });
      return clone({
        /* The same rule as the library. A composer offering somebody else's
         * private wording is the rule not existing. */
        items: visibleReplies()
          .sort((a, b) => b.usedCount - a.usedCount)
          .map((row) => {
            const filled = F.fillReply(row.body, context);
            return {
              ...withVariables(row),
              mine: isMine(row),
              /* What this agent will actually send to this person. */
              filled: filled.text,
              /* And which parts of it were guessed, so the screen can say so
               * rather than letting somebody send "Hi there" to a customer
               * whose name is on the thread two lines above. */
              guessed: filled.missing,
            };
          }),
        context,
        vocabulary: F.REPLY_VARIABLES,
      });
    },

    /*
     * `scope` DEFAULTS TO THE TEAM, and that is the safe default rather than
     * the loose one. A library is the point of the feature; one that starts
     * private by default stays empty, because nobody promotes anything
     * twice. Private is a deliberate act and the editor asks for it in
     * words, so nothing lands shared by surprise.
     */
    async create({ title, body, answers = null, scope = 'team' }) {
      await wait();
      const row = {
        refId: `rep-${Math.random().toString(36).slice(2, 7)}`,
        ...validatedReply({ title, body, answers }),
        scope: validatedScope(scope) ?? 'team',
        tags: [], usedCount: 0, lastUsed: null,
        author: F.ME.enterprise.person.name,
        /* The owner, as a reference. The name beside it is for printing. */
        authorRefId: meRefId(),
      };
      state.savedReplies.unshift(row);
      recordAudit('Added a saved reply', row.title, {
        kind: 'settings',
        detail: row.scope === 'private' ? 'Kept to themselves' : 'Shared with the team',
        link: `/app/replies.html?r=${row.refId}`,
      });
      return clone({ ...withVariables(row), mine: true });
    },

    /**
     * CHANGING ONE IS NOT THE SAME ACT AS WRITING ONE, and the audit says
     * which. A library everybody uses and nobody can correct goes stale and
     * then goes unused; a library anybody can silently rewrite is a way to
     * change what the whole team says under the business's name without
     * leaving a trace. Editable, and recorded.
     */
    /*
     * `answers` LEFT OUT IS NOT `answers` CLEARED, and conflating them cost
     * this field its only job. The editor sent title and body, the parameter
     * defaulted to null, and every edit to \u201cDelivery is running late\u201d
     * quietly unhooked it from the shipping question \u2014 so the Dashboard went
     * back to asking somebody to write an answer that was sitting in the
     * library, and nothing anywhere said why. Omitted keeps it; null clears
     * it; a key sets it.
     */
    async update(refId, { title, body, answers, scope } = {}) {
      await wait();
      const row = state.savedReplies.find((r) => r.refId === refId);
      if (!row) throw notFound('SAVED_REPLY');
      mustOwn(row);
      const keep = answers === undefined ? row.answers ?? null : answers;
      Object.assign(row, validatedReply({ title, body, answers: keep }, { refId }), {
        scope: validatedScope(scope) ?? row.scope ?? 'team',
      });
      recordAudit('Changed a saved reply', row.title, {
        kind: 'settings', link: `/app/replies.html?r=${row.refId}` });
      return clone({ ...withVariables(row), mine: true });
    },

    /**
     * USED. Counted when an agent actually puts one into a composer, not
     * when they scroll past it — `usedCount` is the only thing that tells
     * anybody which phrasings to delete, and a number that counts glances
     * tells them nothing.
     *
     * NOT AUDITED. The audit log answers "who said that as us", and the
     * answer to that is the reply itself, which is already recorded when it
     * is sent. One row per template opened would bury it.
     */
    async used(refId) {
      await wait();
      /* Found among what this person may see, so a reference guessed from
       * somewhere else cannot confirm that a private reply exists. */
      const row = visibleReplies().find((r) => r.refId === refId);
      if (!row) throw notFound('SAVED_REPLY');
      row.usedCount += 1;
      row.lastUsed = new Date().toISOString();
      return clone(withVariables(row));
    },

    /**
     * ──────────────────────────────────────────────────────────────────────
     * DELETING KEEPS THE ROW, SO THE SCREEN CAN OFFER IT BACK.
     *
     * A saved reply is somebody's writing. The dialog that asks about it is
     * right — this is a destructive act on authored work — but a dialog is
     * a question asked BEFORE, and the mistake people actually make is
     * answering it correctly about the wrong row. The product's own answer
     * to that is an undo on the toast, which the platform console already
     * uses and which never times out.
     *
     * So the row comes out of the list and goes into `state.deletedReplies`
     * with where it was, and `restore` puts it back at that index rather
     * than at the end — the library is sorted by use, but a row reappearing
     * somewhere other than where it vanished from is a second surprise after
     * the first.
     *
     * NOT A BIN, AND NO SCREEN FOR IT. Nothing lists what is in here and
     * nothing ever will: that would be a feature, with its own emptying
     * rules and its own permission. This is the width of one toast.
     * ──────────────────────────────────────────────────────────────────────
     */
    async remove(refId) {
      await wait();
      const i = state.savedReplies.findIndex((r) => r.refId === refId);
      if (i === -1) throw notFound('SAVED_REPLY');
      mustOwn(state.savedReplies[i]);
      const [gone] = state.savedReplies.splice(i, 1);
      state.deletedReplies.push({ at: i, row: gone });
      /* No `?r=` on a delete: the row is gone, and a link that opens the
       * library with nothing highlighted is the honest end of that trail. */
      recordAudit('Deleted a saved reply', gone.title, {
        kind: 'settings', link: '/app/replies.html' });
      return clone({ removed: true, title: gone.title });
    },

    /**
     * The other half. Idempotent in the sense that matters: pressing Undo on
     * a toast whose row is already back is not an error, because the person
     * pressing it cannot tell the difference and does not need to.
     */
    async restore(refId) {
      await wait();
      if (state.savedReplies.some((r) => r.refId === refId)) {
        return clone({ restored: true, title: state.savedReplies.find((r) => r.refId === refId).title });
      }
      const i = state.deletedReplies.findIndex((d) => d.row.refId === refId);
      if (i === -1) throw notFound('SAVED_REPLY');
      const [{ at, row }] = state.deletedReplies.splice(i, 1);
      mustOwn(row);
      state.savedReplies.splice(Math.min(at, state.savedReplies.length), 0, row);
      recordAudit('Restored a saved reply', row.title, {
        kind: 'settings', link: `/app/replies.html?r=${row.refId}` });
      return clone({ restored: true, title: row.title });
    },
  },


  /**
   * THE AUDIT LOG — what actually sells the permissions. A matrix is not
   * what makes a brand hand over its account; being able to answer "who said
   * that as us" afterwards is.
   */
  audit: {
    /**
     * ──────────────────────────────────────────────────────────────────────
     * A LOG YOU CANNOT SEARCH IS A LOG NOBODY READS.
     *
     * The screen had one facet \u2014 everything, or only what the public saw \u2014
     * and the list it filtered is append-only and grows forever. Every real
     * question put to this screen is narrow: what did Jo do that Tuesday,
     * who touched that account, who was let in last month. Nine rows let
     * that go unnoticed; nine hundred will not.
     *
     * EVERY FILTER IS APPLIED HERE RATHER THAN IN THE PAGE, and the reason
     * is not tidiness. A page that filters what it was given can only ever
     * search the page it has, so a search over a paged list silently means
     * "search page one" \u2014 and nothing on screen says so. Somebody concludes
     * an event never happened because it was on page three.
     *
     * UNKNOWN VALUES ARE REFUSED, NOT IGNORED. A facet the server quietly
     * drops shows a longer list than the control promises, and on this
     * screen in particular somebody reads that list believing it is
     * narrower than it is.
     * ──────────────────────────────────────────────────────────────────────
     */
    async list({
      asBrandOnly = false, who = null, kind = null, term = null,
      since = null, until = null, cursor = null,
    } = {}) {
      await wait();

      if (kind && !F.AUDIT_KINDS.some((k) => k.key === kind)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a kind of activity.', 422);
      }
      /*
       * ─────────────────────────────────────────────────────────────────────
       * “WHAT DID JO DO THAT TUESDAY”, which this screen could not be asked.
       *
       * The block above this one has said since it was written that every
       * real question put to a log is narrow, and named two of them by
       * example: what somebody did on a day, and who was let in last month.
       * Both are dates, and there was no date control — so the only way to
       * reach last month was to walk back through the pager a page at a
       * time, reading dates, on an append-only list that grows forever.
       *
       * A WHOLE DAY AT EACH END. Somebody typing 21 December in a box
       * labelled “to” means the end of the 21st, not its first instant, and
       * a range that quietly excluded the day they asked for would be worse
       * than no control — they would conclude nothing happened.
       *
       * READ IN THIS BROWSER'S OWN CALENDAR, which is a simplification and
       * is written down rather than hidden: the business's time zone is a
       * setting, and when this list is served by the API the range has to
       * be resolved against that and not against whoever is looking. It
       * matters at exactly one boundary — something done late on the 21st
       * in London, read by somebody in Sydney — and it is in the API
       * repo's testing backlog as the thing to settle before this is live.
       * ─────────────────────────────────────────────────────────────────────
       */
      const dayStart = (value, endOfDay) => {
        if (!value) return null;
        const text = String(value).trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
          throw new FixtureError('VALIDATION_FAILED', 'That is not a date.', 422);
        }
        const at = new Date(`${text}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`);
        if (Number.isNaN(+at)) {
          throw new FixtureError('VALIDATION_FAILED', 'That is not a date.', 422);
        }
        return at;
      };
      const from = dayStart(since, false);
      const to = dayStart(until, true);
      if (from && to && from > to) {
        throw new FixtureError('VALIDATION_FAILED', 'That range ends before it starts.', 422);
      }
      const everyone = [...new Set(state.audit.map((r) => r.who))];
      if (who && !everyone.includes(who)) {
        throw new FixtureError('VALIDATION_FAILED', 'Nobody by that name has done anything here.', 422);
      }
      const needle = needleOf(term);

      const matches = (row) => {
        if (asBrandOnly && !row.asBrand) return false;
        if (who && row.who !== who) return false;
        if (kind && row.kind !== kind) return false;
        if (from || to) {
          const at = new Date(row.at);
          if (Number.isNaN(+at)) return false;
          if (from && at < from) return false;
          if (to && at > to) return false;
        }
        if (!needle) return true;
        /*
         * THE WORDS THAT WENT OUT ARE SEARCHABLE, and that is the point of
         * searching at all. Somebody arrives here holding a screenshot of
         * something a customer was sent and wants to know who sent it \u2014
         * searching only the summaries would answer every question except
         * that one.
         */
        return saysAny(needle, [row.who, row.what, row.target, row.detail, row.body, row.note, row.role]);
      };

      const all = [...state.audit].sort((a, b) => new Date(b.at) - new Date(a.at));
      const rows = all.filter(matches);

      return clone({
        ...page(rows, cursor),
        asBrandOnly, who, kind, term: needle || null,
        since: since || null,
        until: until || null,
        /*
         * THE DAY THE LOG STARTS AND THE DAY IT ENDS, over everything, so
         * the two boxes can refuse a date there was never anything on
         * rather than letting somebody walk off the end of the record and
         * read the emptiness as a clean month.
         */
        range: all.length
          ? { first: all[all.length - 1].at, last: all[0].at }
          : { first: null, last: null },
        /*
         * THE FACETS ARE COUNTED AGAINST EVERYTHING, not against what is
         * currently shown. A menu whose options all read "0" once you have
         * chosen one of them is a menu that cannot be used to change your
         * mind, and changing your mind is most of what a filter is for.
         */
        people: everyone.map((name) => ({
          name, count: all.filter((r) => r.who === name).length,
        })).sort((a, b) => b.count - a.count),
        kinds: F.AUDIT_KINDS
          .map((k) => ({ ...k, count: all.filter((r) => r.kind === k.key).length }))
          .filter((k) => k.count > 0),
        /* What the whole log holds, so the page can say "12 of 143" rather
         * than leaving somebody to wonder what they filtered out. */
        total: all.length,
        publicTotal: all.filter((r) => r.asBrand).length,
      });
    },

    /** One entry, in full. The table shows what fits; this is the rest. */
    async entry(refId) {
      await wait();
      const row = state.audit.find((r) => r.refId === refId);
      if (!row) throw notFound('AUDIT_ENTRY');
      return clone({
        ...row,
        kindLabel: F.AUDIT_KINDS.find((k) => k.key === row.kind)?.label ?? null,
        /*
         * WHICH ONES. "Handed conversations to somebody \u00b7 3 conversations" is a
         * count,
         * and the only question anybody asks on reading it is which three \u2014
         * which is the whole of what a handover is. A count is the half of
         * a handover that cannot be checked.
         *
         * Resolved here, against the live rows, rather than stored on the
         * entry: the log is append-only and a handle copied into it at the
         * time would go on asserting a name the customer has since changed.
         */
        shows: resolveShows(row.shows),
      });
    },
  },

  /**
   * MODERATION. Surfacing abuse without the verbs is showing somebody a fire
   * and no extinguisher.
   *
   * THE VERBS ARE HIDE AND DELETE, AND THAT IS ALL. This comment used to say
   * "Meta's API takes hide, delete, block and report, so none of this is a
   * promise we cannot keep", which was simply wrong — there is no endpoint
   * for either, and the outbound ledger carries five event types, none of
   * them a block or a report. A fixture that accepts a verb the server
   * cannot perform hides the one case the screen must handle.
   */
  moderation: {
    async actions() {
      await wait();
      return clone({ items: F.MODERATION_ACTIONS, log: state.moderationLog });
    },

    async act(refIds, action) {
      await wait();
      const ids = Array.isArray(refIds) ? refIds : [refIds];
      if (!ids.length) throw new FixtureError('VALIDATION_FAILED', 'Nothing was selected.', 422);
      if (ids.length > MAX_BULK) {
        throw new FixtureError('VALIDATION_FAILED', `At most ${MAX_BULK} at a time.`, 422);
      }
      const verb = F.MODERATION_ACTIONS.find((a) => a.key === action);
      if (!verb) throw new FixtureError('VALIDATION_FAILED', 'That is not a moderation action.', 422);

      const rows = ids.map((id) => findConversation(id)).filter(Boolean);
      if (rows.length !== ids.length) throw notFound('CONVERSATION');
      for (const row of rows) {
        row.moderated = { action, at: new Date().toISOString(), by: F.ME.enterprise.person.name };
        if (action === 'delete') row.status = 'closed';
      }
      state.moderationLog.unshift({
        at: new Date().toISOString(), action, count: rows.length,
        by: F.ME.enterprise.person.name, where: 'Inbox selection',
      });
      recordAudit(verb.did ?? verb.label, `${rows.length} ${rows.length === 1 ? 'conversation' : 'conversations'}`,
        {
          kind: 'moderated',
          asBrand: true,
          shows: { of: 'conversation', refIds: rows.map((r) => r.refId) },
        });
      return clone({ changed: rows.length, action });
    },
  },

  /**
   * THE BUSINESS'S OWN ACCOUNT.
   *
   * Only what we measure. Reach, impressions and demographics are absent
   * rather than listed-as-absent: a product does not put its own unfinished
   * work on the customer's screen, and a page that never prints an unmeasured
   * number needs no disclaimer to be trusted.
   */
  account: {
    async get() {
      await wait();
      return clone({
        ...F.ACCOUNT,
        posts: [...F.POSTS].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)),
        /* Engagement rate is computable from what we hold, and is the one
         * derived number worth printing: likes and comments over followers. */
        engagement: F.POSTS.length
          ? F.POSTS.reduce((sum, p) => sum + p.likeCount + p.commentCount, 0)
            / F.POSTS.length / F.ACCOUNT.followerCount
          : null,
        totalUnanswered: F.POSTS.reduce((sum, p) => sum + p.unanswered, 0),
      });
    },
  },

  people: {
    async list({ standing = null, sort = 'reach', query = '', cursor = null } = {}) {
      await wait();
      const term = query.trim().toLowerCase();
      let rows = state.audience ?? F.AUDIENCE;
      if (standing) rows = rows.filter((row) => row.standing === standing);
      if (term) {
        rows = rows.filter((row) =>
          row.handle.toLowerCase().includes(term)
          || (row.displayName || '').toLowerCase().includes(term));
      }
      rows = [...rows].sort(SORTS[sort] ?? SORTS.reach);
      return page(rows, cursor);
    },

    /**
     * ONE PERSON, EVERYWHERE THEY HAVE TOUCHED US.
     *
     * Resolvable BY HANDLE as well as by ref, because every place a handle is
     * written — a mention card, a comment in somebody else's comment section,
     * a thread — is somewhere a person will click it, and the handle is all
     * those surfaces have.
     *
     * TWO SHAPES, AND THE DIFFERENCE IS NOT COSMETIC.
     *
     * Somebody who has MESSAGED us leaves a scoped id, and that id is the key
     * `getInstagramUserProfile` is built on — the only source of the picture,
     * the follower count, the verified flag, and whether each of us follows
     * the other. Somebody who has only ever TAGGED us leaves no such id, and
     * `business_discovery` — which would answer it anyway — is refused with
     * `(#10)` until App Review.
     *
     * So the page says which of the two it is looking at, and the platform
     * fields are `null` rather than defaulted. "We do not know their follower
     * count" and "they have no followers" are different claims and only one
     * of them is ours to make.
     *
     * EVERYTHING ELSE IS OBSERVED, and is available for both: every mention,
     * story mention and comment they have left us is ours, counted by us,
     * and needs nobody's permission.
     */
    async profile({ refId = null, handle = null, show = null } = {}) {
      await wait();
      /*
       * CLAMPED, NOT REFUSED. How much of a list to return is a view's
       * preference with an obvious default — the same class of thing as a
       * sort order, and refused the same way a sort order is: silently
       * corrected. A `?of=` naming a kind that does not exist is a claim
       * about content and is said out loud; “give me a million rows” is
       * not a claim about anything.
       */
      const want = (key) => {
        const asked = show?.[key];
        /*
         * NOT `Number(asked)` ON ITS OWN. `Number(null)` is 0 and 0 is
         * finite, so a view holding `{ touches: null }` for “whatever you
         * give me first” asked for none and got the floor — one card under
         * a heading promising everything they ever sent. Absent is checked
         * before the value is read as a number.
         */
        if (asked === null || asked === undefined || asked === '') return PERSON_LIST;
        const n = Number(asked);
        if (!Number.isFinite(n)) return PERSON_LIST;
        /* Floor of one, not of twelve: twelve is what an answer carries when
         * nobody said, and a caller that wants three is a caller that wants
         * three. The ceiling is the bound that matters. */
        return Math.min(Math.max(Math.trunc(n), 1), PERSON_LIST_MAX);
      };
      const people = state.audience ?? F.AUDIENCE;
      const wanted = handle ? String(handle).trim().toLowerCase() : null;
      let person = refId
        ? people.find((row) => row.refId === refId)
        : people.find((row) => String(row.handle).toLowerCase() === wanted);

      /*
       * A HANDLE WE HAVE NEVER HEARD FROM STILL GETS A PAGE.
       *
       * Somebody tags us in a comment under a listings account's round-up.
       * Two accounts are now on our screen: the person who named us, and the
       * account whose post they named us on. The second has never said a
       * word to us and never will — but their handle is on our screen, it is
       * a link like every other handle, and a link that 404s because we have
       * no row for them is us showing our own storage model to somebody who
       * only wanted to know who that is.
       *
       * The Graph API gives us the media owner's username and nothing else
       * (`media{username}`; business_discovery is refused until App Review),
       * so the page is built from exactly that plus what we have watched
       * happen on their posts.
       *
       * NOT A HANDLE ORACLE. This only answers for a handle that genuinely
       * appears in our own data — as somebody who named us, commented, or
       * owns a post we were tagged on. Any other string is still a 404,
       * because inventing a page for a handle we have never seen would be
       * inventing the person.
       */
      if (!person && wanted) {
        const owner = state.mentions.find(
          (m) => String(m.mediaOwnerHandle || '').toLowerCase() === wanted,
        );
        if (owner) {
          person = {
            refId: null,
            handle: owner.mediaOwnerHandle,
            displayName: owner.mediaOwnerName ?? null,
            platform: 'instagram',
            followerCount: null, isVerified: null, followsUs: null,
            standing: 'neutral', conversationCount: 0, unanswered: 0,
            mood: null, topics: [], firstSeenAt: null, lastSeenAt: null,
          };
        }
      }
      if (!person) throw notFound('PERSON');

      const mine = (row) => row.handle === person.handle;
      const mentions = state.mentions.filter(mine);
      const stories = state.storyMentions.filter(mine);
      const comments = Object.entries(state.postComments)
        .flatMap(([postRefId, rows]) => rows.filter(mine).map((row) => ({ ...row, postRefId })));
      /*
       * THE MESSAGES COME WITH THEM.
       *
       * The person page used to list the threads and link away to the
       * Inbox to read any of them — which is the one screen a person page
       * should never need, because "what have they actually said to us" is
       * the question the page exists to answer.
       */
      const everyThread = (person.refId
        ? state.eyeConversations.filter((c) => c.customer.refId === person.refId)
        : []).map((c) => ({
          ...c,
          messages: state.messages[c.refId] || [],
          /* The story a story tag arrived as. Its message carries no text —
           * the story is the message — so without this the pane drew an
           * empty bubble with a timestamp under it. */
          story: c.mentionContext?.storyMentionRefId
            ? state.storyMentions.find((m) => m.refId === c.mentionContext.storyMentionRefId) ?? null
            : null,
        }));
      /*
       * AND ONLY THE ONES THAT REALLY ARE MESSAGES.
       *
       * A conversation record is a unit of WORK, and we open one for a
       * mention and for a comment under our own post as readily as for a
       * DM. The person page was handing all three to a card headed "Direct
       * messages" and counting them in the breakdown cell that says
       * "direct messages" — so @benj_makes, who has sent exactly one
       * message in his life, read as three.
       *
       * Two of those three already have a home: a mention is on the left of
       * this page with the rest of the public half, and a comment on our
       * post is under that post, which is the product's own rule. Naming
       * them again here, under the one heading they are not, is the kind of
       * mistake that makes somebody doubt the rest of the page.
       *
       * `everyThread` keeps all of them, because the pooled history below
       * is about everything we did and must not lose two thirds of it.
       */
      /*
       * WHAT THE MESSAGE PANE SHOWS: everything that reaches this person's
       * direct inbox, which is DMs and the story tags delivered into them.
       * This used to be `direct_message` only, so a story tag sat on the
       * public half of the page and nowhere in the pane — while the inbox,
       * two clicks away, listed it as a conversation. See `isDirectMessage`.
       */
      const conversations = everyThread.filter(isDirectMessage);
      /*
       * WHAT THE BREAKDOWN COUNTS, which is not the same list and must not
       * be. A story tag is already a row in `everything`, and the cells
       * under the header read "N mentions · N story tags · N comments · N
       * direct messages" — four cells that only mean anything if they do not
       * overlap. Counting the story tag twice would make the figures on this
       * page disagree with the rows underneath them.
       */
      const messageThreads = everyThread.filter((c) => c.conversationKind === 'direct_message');

      /*
       * THEIR POSTS WE WERE NAMED ON, BY SOMEBODY ELSE.
       *
       * The other half of a person. Everything above is what THEY did to us;
       * this is what happened to us on THEIR ground — the round-up whose
       * comments our customers are arguing in, the review post that keeps
       * producing complaints. For a media owner who has never spoken to us
       * it is the entire page, and it is still worth having: it answers "who
       * is this account and why do they keep appearing".
       *
       * Their own tags are excluded, because those are already counted above
       * as something they did. A caption mention would otherwise appear
       * twice on one page under two headings.
       */
      const taggedIn = state.mentions.filter(
        (row) => row.mediaOwnerHandle === person.handle && row.handle !== person.handle,
      );

      const everything = [...mentions, ...stories, ...comments];
      const tally = (field) => everything.reduce((acc, row) => {
        const key = row[field] ?? 'unknown';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {});

      /*
       * TOPICS ARE SHORT LABELS, NOT SENTENCES. Pooling the readings in here
       * put two four-word chips beside two full sentences in the same row —
       * and the sentences are already on the cards below, where they belong.
       * A thread's subject is a topic; a reading is a description of one
       * thing that happened.
       */
      /* A thread subject is "Delivery and tracking · third time this year";
       * the topic is the part before the separator. Pooling the whole string
       * produced three chips for one topic, each a near-copy of the last. */
      const topicOf = (text) => String(text).split('\u00b7')[0].trim();
      const topics = [...new Set([
        ...(person.topics || []),
        ...conversations.map((c) => c.topic?.subject || c.subject)
          .filter(Boolean).map(topicOf),
      ])].filter(Boolean);

      /*
       * ONE TOTAL, AND THE BREAKDOWN UNDER IT ADDS UP TO IT.
       *
       * This counted mentions, stories and comments and called it "times
       * they have touched us" while the breakdown beside it also listed
       * threads — so the headline read 2 over four cells summing to 4. Same
       * fault as the summary strip that used to sit above the filter bar:
       * two numbers that must agree, derived twice.
       */
      /* Every thread, not only the messages: "when did we last hear from
         them" is a question about contact, not about one surface. */
      const times = [
        ...everything.map((row) => row.at),
        ...everyThread.map((c) => c.lastMessageAt),
      ].map((at) => new Date(at)).filter((d) => !Number.isNaN(+d));
      const open = everything.filter((row) => isOpenInteraction(row));
      const openThreads = messageThreads.filter((c) => c.status === 'open');

      /*
       * THE WHOLE LISTS, SORTED ONCE. The response carries a page of each
       * and the size of each; the counts above — how many times they have
       * come to us, how many are open — are over everything and are NOT
       * narrowed by what one answer happens to carry. A page that said
       * “48 times they have come to you” over twelve cards and no
       * explanation would be a page disagreeing with itself.
       */
      const touchesAll = [...everything].sort((a, b) => new Date(b.at) - new Date(a.at));
      const taggedInAll = [...taggedIn].sort((a, b) => new Date(b.at) - new Date(a.at));
      const trailAll = [
        ...everything.flatMap((row) => (row.history || []).map((entry) => ({
          ...entry, on: whatItWas(row),
        }))),
        ...everyThread.flatMap((c) => threadTrail(c).map((entry) => ({
          ...entry, on: c.topic?.subject || c.subject || 'a conversation',
        }))),
      ].sort((a, b) => new Date(a.at) - new Date(b.at));

      return clone({
        ...person,
        /*
         * A CUSTOMER IS SOMEBODY WHO HAS COME TO US, by any route they have:
         * a message, a tag, a comment under one of our posts, a story. All
         * four are them choosing to address this business, and treating a DM
         * as the only one that counts was wrong — most of the people this
         * product exists for never open a DM.
         *
         * WHAT IS NOT A CUSTOMER is the account whose post somebody ELSE
         * tagged us under. They have not spoken to us, may not know we
         * exist, and the only reason their handle is on our screen is that
         * Instagram names the owner of the media. Calling them a customer
         * would be the product asserting a relationship nobody has — and the
         * page would then go looking for a history that cannot exist and
         * render the emptiness as neglect.
         */
        isCustomer: everything.length > 0 || everyThread.length > 0
          || person.conversationCount > 0,
        /*
         * Whether the platform will tell us anything about them at all, and
         * it turns on ONE thing: a DM. `getInstagramUserProfile` is keyed on
         * the scoped id the conversations edge hands over, so somebody who
         * has only ever tagged us is a handle and nothing more — no follower
         * count, no verification, no follow relationship. Being a customer
         * and being knowable are different questions and the page answers
         * them separately.
         */
        platformProfile: person.conversationCount > 0 ? 'full' : 'observed-only',
        conversations,
        interactions: {
          total: everything.length + messageThreads.length,
          mentions: mentions.length,
          stories: stories.length,
          comments: comments.length,
          threads: messageThreads.length,
          open: open.length + openThreads.length,
          /* Observed, as everywhere else: a reply that went out through this
           * product. A thread we have never sent into counts, which is the
           * case worth finding. */
          unanswered: everything.filter((row) => !(row.replied ?? row.answered)).length
            + (person.unanswered || 0),
          firstAt: times.length ? new Date(Math.min(...times)).toISOString() : null,
          lastAt: times.length ? new Date(Math.max(...times)).toISOString() : null,
        },
        /* Oldest first: a note thread is read in the order it was written,
         * the way the trail on an interaction is. */
        notes: [...(state.personNotes[personKey(person.handle)] || [])]
          .sort((a, b) => new Date(a.at) - new Date(b.at)),
        /*
         * EVERY TRAIL, POOLED. Each tag, comment and story already carries
         * its own; a thread's is derived. Handed over as one list so the
         * person page does not have to know that two of the objects it
         * holds keep their history in different shapes.
         */
        /*
         * EVERY ENTRY SAYS WHAT IT HAPPENED TO.
         *
         * Pooled without that, the list reads "Arrived · 1d ago / Arrived ·
         * 5h ago / Arrived · 4h ago" — three identical lines about three
         * different things, which is worse than no list. Inside one card
         * the subject is the card; in a pooled sequence it has to be said.
         */
        trail: trailAll.slice(Math.max(0, trailAll.length - want('trail'))),
        moods: tally('mood'),
        categories: tally('category'),
        topics,
        /* Newest first: on a person page the question is "what now", not
         * "how did this start". */
        touches: touchesAll.slice(0, want('touches')),
        /* Their ground, not their doing — kept apart from `touches` for the
         * same reason the headline and the breakdown are derived once: two
         * lists that mean different things must not be summed by accident. */
        taggedIn: taggedInAll.slice(0, want('taggedIn')),
        /*
         * WHAT WAS CUT, AND FROM WHICH END.
         *
         * The two grids are newest-first, so their first page IS the recent
         * half and the rest is older. The trail is BUILT oldest-first — so
         * taking its FIRST twelve would hand back the twelve oldest lines
         * and hide everything that has happened since, which is the
         * opposite of useful. It is cut from the front: the most recent
         * twelve, which `historyTrail` then turns latest-first to draw,
         * with the earlier ones behind a press.
         */
        lists: {
          touches: { shown: Math.min(want('touches'), touchesAll.length), total: touchesAll.length },
          taggedIn: { shown: Math.min(want('taggedIn'), taggedInAll.length), total: taggedInAll.length },
          trail: { shown: Math.min(want('trail'), trailAll.length), total: trailAll.length },
          step: PERSON_LIST,
        },
      });
    },

    /**
     * LEAVE A NOTE ON A PERSON, and leave it where the next person looks.
     *
     * Notes already existed on a single interaction — "checked with ops, we
     * do not sell the liners separately" — and that is the right place for
     * something about that comment. What had nowhere to go is the thing
     * about the PERSON: they run a wholesale account, they are a journalist,
     * they have been promised a refund twice, do not offer them a discount
     * code. It belongs to them and it has to survive the thread it was
     * learned in, because the next contact will be somewhere else entirely.
     *
     * APPEND ONLY, AND SIGNED. Many notes by many people, in order. A single
     * editable field would have let the fourth person to open this page
     * quietly delete what the first three learned, and nothing would say it
     * had happened.
     *
     * NEVER SHOWN TO THE CUSTOMER. Same rule as every other internal note in
     * this product: it has one audience and it is us.
     */
    async note(handle, body) {
      await wait();
      const key = personKey(handle);
      if (!key) throw new FixtureError('VALIDATION_FAILED', 'Say who the note is about.', 422);
      const text = cleanNote(body, { required: true, what: 'leave a note' });
      const entry = {
        refId: `pnt-${Math.random().toString(36).slice(2, 8)}`,
        at: new Date().toISOString(),
        by: F.ME.enterprise.person.name,
        body: text,
      };
      (state.personNotes[key] ||= []).push(entry);
      recordAudit('Left a note on somebody', handle,
        {
        kind: 'noted', detail: text.slice(0, 60), link: `/app/person.html?h=${encodeURIComponent(handle)}` });
      return clone(entry);
    },

    async get(refId) {
      await wait();
      const person = (state.audience ?? F.AUDIENCE).find((row) => row.refId === refId);
      if (!person) throw notFound('PERSON');
      return clone({
        ...person,
        /* Their threads, so a person page can answer "and what did we say"
         * without a second round trip. */
        conversations: withBand(state.eyeConversations.filter((c) => c.customer.refId === refId)),
      });
    },
  },

  /* --- inbox ------------------------------------------------------------ */

  inbox: {
    /**
     * THE LIST IS A SAMPLE AND THE COUNT IS NOT, which is the whole shape of
     * this endpoint.
     *
     * `total` is what the lane really holds this week; `items` is the handful
     * worth looking at, in the order that makes them worth looking at.
     * Returning only the rows would force the screen to count them, and a
     * header that says 12 over a lane holding 61 is a lie the customer finds
     * out about later.
     *
     * Sorting is SERVER-SIDE for the same reason it is in the real API: the
     * client only ever holds the sample, so a client-side sort reorders the
     * wrong twelve rows and silently answers a different question.
     */
    async list({
      status = null, kind = null, assignedToMe = false, cursor = null,
      lane = null, sort = 'reach', mood = null, unansweredOnly = false,
      assigned = null, windowState = null, signal = null, term = null,
      priority = null,
    } = {}) {
      await wait();
      const needle = needleOf(term);
      /*
       * THE INBOX IS THE PAGE'S REAL DM INBOX AND NOTHING ELSE.
       *
       * It used to hold everything that had ever been said at us — comment
       * threads under our posts, tags in somebody's caption, the lot — on the
       * reasoning that they all need an answer. They do, but they do not need
       * one HERE, and conflating them cost three separate things:
       *
       *   A reply to a comment and a reply to a DM are different acts with
       *   different rules, different audiences and different platform limits.
       *   One is published under a post where everybody can read it; the
       *   other is private. A single list invites somebody to answer a public
       *   complaint as though it were a private one.
       *
       *   It made the inbox impossible to reconcile against the thing it is
       *   named after. Somebody comparing this screen to the Instagram app's
       *   own inbox found rows here that are not there, which makes every
       *   other count on the screen suspect.
       *
       *   And it left Interactions with nothing to be. Comments and tags have
       *   their own screens now, in the shape they actually arrived in.
       *
       * A STORY MENTION STAYS, and that is not an exception to the rule — it
       * IS the rule. A story mention is delivered as a message in the DM
       * thread; the story owner is the message sender. It is in the page's
       * real DM inbox, so it is here, and Story mentions is a second view of
       * the same thing rather than a different place.
       */
      let rows = [...state.eyeConversations, ...state.conversations].filter(isDirectMessage);

      /*
       * THE THREADS BEHIND ONE SIGNAL, which Signals and the Dashboard have
       * both been linking to since they were written. Neither link did
       * anything: the inbox read the lane, the sort, the mood and four other
       * parameters and silently ignored this one, so "Read them →" under a
       * topic opened the default lane. Two screens promising to show you the
       * threads behind a number, and showing you something else.
       *
       * A NAMED SET, NOT A LANE, and that is why the abuse exclusion below
       * does not apply to it. Dropping abuse from an unasked-for browse is
       * protection; dropping it from a cohort somebody asked for BY NAME
       * — the signal is labelled "Abuse on the sustainability post" on both
       * screens that link here — would silently return an empty list and
       * teach them the signal was wrong. The text of an abusive message is
       * still held back until asked for; that is the gate that matters and
       * it is per-message, where it belongs.
       */
      const topic = signal ? F.SIGNALS.find((t) => t.key === signal) : null;
      if (signal && !topic) {
        throw new FixtureError('VALIDATION_FAILED', `There is no signal called ${signal}.`, 422);
      }
      if (topic) {
        const behind = new Set(topic.sample || []);
        rows = rows.filter((c) => behind.has(c.refId));
      } else if (lane && lane !== 'all') {
        const known = F.LANES.find((l) => l.key === lane);
        if (!known) throw new FixtureError('VALIDATION_FAILED', `There is no lane called ${lane}.`, 422);
        rows = rows.filter((c) => c.lane === lane);
      } else {
        /* Everything except abuse, which nobody opted into seeing. It has its
         * own lane and that is the only place it appears. */
        rows = rows.filter((c) => c.lane !== 'abuse');
      }

      if (status) rows = rows.filter((c) => c.status === status);
      if (kind) rows = rows.filter((c) => c.conversationKind === kind);
      if (mood) rows = rows.filter((c) => c.reading?.mood === mood);
      if (unansweredOnly) rows = rows.filter((c) => Boolean(c.waitingSince));
      if (assignedToMe) rows = rows.filter((c) => c.assignedTo?.refId === F.ME.enterprise.employeeRefId);

      /* UNOWNED, which is not the same question as unanswered. A thread
       * somebody is working on is fine; a thread with nobody's name on it is
       * the one that falls through. */
      if (assigned === 'none') rows = rows.filter((c) => !c.assignedTo);
      else if (assigned === 'any') rows = rows.filter((c) => Boolean(c.assignedTo));

      /*
       * THE WORDS, AND NOT ONLY OUR WORDS ABOUT THEM.
       *
       * Somebody comes back to this screen holding half a sentence a
       * customer wrote — "nine days", "the spring series", the handle with
       * the kettle in it. The row carries the model's subject line, which
       * is ours; the message bodies are theirs. A search that read only the
       * first would miss every thread whose subject we summarised in
       * different words from the ones they used, which is most of them.
       *
       * The customer's name is in here for the same reason it is on the
       * row: handle and display name are both how a person is remembered,
       * and which one somebody types is not predictable.
       */
      /*
       * AND EVERYTHING THE ROW SAYS IT IS FINDABLE BY.
       *
       * The row carries `data-keywords` — the category the model filed it
       * under, its reading, the customer's own subject where ours replaced
       * it, the reason it was flagged, who holds it — as a promise that
       * typing any of those finds it. Five of the seven were a promise the
       * search did not keep: the list reads this filter, not the attribute,
       * so a search for "escalating" or for the colleague holding it came
       * back empty on rows that were advertising both.
       */
      if (needle) {
        rows = rows.filter((c) => saysAny(needle, [
          c.customer?.handle, c.customer?.displayName,
          c.subject, c.topic?.subject, c.mentionContext,
          c.topic?.category, c.reading?.mood, c.reading?.trajectory,
          c.customer?.flagged?.reason, c.assignedTo?.name,
          /* The band, so typing "p0" finds the fires. The row advertises it
             as a chip, and this list is what decides — a `data-keywords`
             the filter does not read is a promise the screen breaks. */
          priorityOf(c),
          ...(state.messages[c.refId] || []).map((m) => m.body),
        ]));
      }

      /*
       * HOW URGENT, WHICH IS THE FILTER SOMEBODY REACHES FOR FIRST.
       *
       * Refused rather than ignored, like every other value this endpoint
       * takes: a band the list quietly drops shows a longer queue than the
       * control promises, and the person reading it believes it is narrower
       * than it is.
       *
       * THE COUNTS ARE TAKEN BEFORE THIS FILTER RUNS, which is the same rule
       * the chip counts on the grid screens follow: a control saying "P0 ·
       * 3" has to mean "pressing this gives you 3", and counting after the
       * filter would make every band read zero except the one already
       * selected — leaving somebody inside P0 with no way to see that two
       * P1s had arrived behind them.
       */
      const perBand = Object.fromEntries(
        PRIORITIES.map((p) => [p.key, rows.filter((c) => priorityOf(c) === p.key).length]),
      );
      if (priority !== null) {
        const band = cleanPriority(priority);
        rows = rows.filter((c) => priorityOf(c) === band);
      }

      /* The window is recomputed per row on every call, never stored: the
       * only thing that changes it is the clock. */
      /* `priority` is resolved here rather than left off, so every row the
       * screen draws carries a band — see `priorityOf`: the field is unset
       * until somebody sets it, and a row map that passed it through raw
       * would hand the chip `undefined` on almost every conversation. */
      rows = rows.map((c) => ({ ...c, window: F.windowFor(c), priority: priorityOf(c) }));
      if (windowState) {
        const wanted = [].concat(windowState);
        rows = rows.filter((c) => wanted.includes(c.window.state));
      }

      rows = [...rows].sort(INBOX_SORTS[sort] ?? INBOX_SORTS.reach);

      const result = page(rows, cursor);
      return {
        ...result,
        lane: lane ?? 'all',
        /*
         * WHAT WE HOLD AND WHAT WE COUNTED, never conflated. The signal says
         * 140 mentions this week and the inbox holds two of the threads
         * behind it; printing 140 over a list of two is the one number on
         * the screen nobody can check being the one that is wrong.
         */
        signal: topic
          ? { key: topic.key, label: topic.label, counted: topic.count, holding: rows.length }
          : null,
        sort,
        term: needle || null,
        /* The lane's real size for the window, not the sample's length. */
        /* DM-ONLY TOTALS, because this list is DM-only. See VOLUME.dmLanes. */
        /* A SEARCH MAKES THE WEEK'S FIGURE A LIE. The lane total is the real
         * seven-day volume, of which this list holds a sample; printing it
         * over four search hits claims we searched 282 conversations and
         * found four. We searched the sample. Say the sample's size. */
        total: topic || needle ? rows.length
          : lane && lane !== 'all' ? (F.VOLUME.dmLanes[lane] ?? rows.length) : F.VOLUME.dmLanes.all,
        sampled: rows.length,
        /* Summed over the whole lane's sample: what is at stake if nobody
         * answers. */
        reachAtStake: reachOfPeople(rows.filter((c) => c.waitingSince)),
        assigned: assigned ?? null,
        priority: priority ?? null,
        /* Counted in the data layer rather than on the screen, for the
         * reason every other count here is: a number worked out twice is a
         * number that will eventually disagree with itself, and the half
         * that is wrong is always the half somebody is reading. */
        priorityCounts: perBand,
        closing: rows.filter((c) => c.window.state === 'closing').length,
        closed: rows.filter((c) => c.window.state === 'closed').length,
      };
    },

    /** The lanes with their counts, for the tab strip. */
    async lanes() {
      await wait();
      return clone(F.LANES.map((lane) => ({
        ...lane,
        count: F.VOLUME.dmLanes[lane.key] ?? F.VOLUME.dmLanes.all,
        previous: F.VOLUME.dmPrevious[lane.key] ?? null,
      })));
    },

    /**
     * Assign a whole cohort at once.
     *
     * THE POINT OF GROUPING IS THAT YOU CAN ACT ON THE GROUP. Sixty-one
     * delivery complaints are one problem; making somebody click sixty-one
     * times to hand that problem to one person is making them pay for our
     * categorisation rather than be paid by it.
     */
    async assignMany(refIds, employeeRefId, { note = null, priority = null } = {}) {
      await wait();
      if (!Array.isArray(refIds) || refIds.length === 0) {
        throw new FixtureError('VALIDATION_FAILED', 'Pick at least one conversation.', 422);
      }
      if (refIds.length > MAX_BULK) {
        throw new FixtureError('VALIDATION_FAILED', `At most ${MAX_BULK} at a time.`, 422);
      }
      const employee = state.employees.find((e) => e.refId === employeeRefId);
      if (!employee) throw notFound('EMPLOYEE');

      const why = cleanNote(note);
      const band = priority === null ? null : cleanPriority(priority);
      const wanted = new Set(refIds);
      const at = new Date().toISOString();
      const moved = [];
      /* HOW MANY THIS ACTUALLY RAISED, not how many were selected. Handing
       * sixty-one threads to somebody at P1 when nine of them were already
       * P1 is eight-and-fifty raises, and a toast claiming sixty-one would
       * be the count nobody can reconcile against the trail. */
      let raised = 0;
      for (const list of [state.eyeConversations, state.conversations]) {
        for (const conversation of list) {
          if (!wanted.has(conversation.refId)) continue;
          if (band && setPriorityOn(conversation, band, { note: why, thread: true, at })) raised += 1;
          handOver(conversation, employee, { note: why, at });
          moved.push(conversation.refId);
        }
      }
      if (moved.length === 0) throw notFound('CONVERSATION');
      recordAudit('Handed conversations to somebody', employee.name, {
        kind: 'assigned',
        detail: `${moved.length} thread${moved.length === 1 ? '' : 's'}` + (why ? ` — ${why}` : ''),
        /* WHICH ONES, not how many. The count is the half of a handover
         * that cannot be checked, and it is the half this used to keep. */
        shows: { of: 'conversation', refIds: moved },
        link: `/app/workload.html?p=${employee.refId}`,
      });
      return { assigned: moved.length, to: employee.name, raised: band ? raised : null, priority: band };
    },
    async thread(refId, { cursor = null } = {}) {
      await wait();
      const conversation = state.conversations.find((c) => c.refId === refId)
        ?? state.eyeConversations.find((c) => c.refId === refId);
      if (!conversation) throw notFound('CONVERSATION');
      const messages = state.messages[refId] || [];
      /*
       * THE STORY, WHERE THE THREAD STARTED WITH ONE.
       *
       * A story tag is delivered as a message in this thread — and the
       * message the platform sends carries no text, because the story IS the
       * message. Without the story itself the thread opened on an empty
       * bubble with a timestamp under it, which reads as a message that
       * failed to load. Instagram shows the story thumbnail in the DM; so
       * does this, and the thread stays a thread.
       */
      const story = conversation.mentionContext?.storyMentionRefId
        ? state.storyMentions.find((m) => m.refId === conversation.mentionContext.storyMentionRefId) ?? null
        : null;
      return {
        /* The band resolved on the way out, like every other list here —
         * see `withBand`. The thread header draws a control off this, and
         * an unset field would have it offering to change a priority it
         * could not name. */
        conversation: clone({ ...conversation, priority: priorityOf(conversation) }),
        messages: clone(messages),
        story: clone(story),
        pagination: { limit: PAGE, nextCursor: null, hasMore: false },
      };
    },
    async topics(refId) {
      await wait();
      return clone(F.TOPICS[refId] || []);
    },
    async goals(refId) {
      await wait();
      return clone(F.GOALS[refId] || []);
    },
    /**
     * Reply to a thread — WITH THE NOTE THAT EXPLAINS IT, like every other
     * reply path in this product.
     *
     * This one took `body` alone. The mention and story panels have asked
     * for the note in the flow of Send for a while, and the result was that
     * the SAME act recorded two different amounts depending on which screen
     * it was done from: a reply typed under a tag carried the reason it was
     * sent, and the identical reply typed in the Inbox — the screen where
     * most replies are actually typed — carried nothing.
     *
     * `body` is published under the business's name. `note` goes to
     * colleagues and nowhere else. Validated apart, stored apart, never
     * concatenated.
     */
    async reply(refId, { body, note = null } = {}) {
      await wait();
      const conversation = findConversation(refId);
      if (!conversation) throw notFound('CONVERSATION');
      /*
       * The same refusal the API gives. A fixture that accepts a reply the
       * server would reject hides exactly the case the screen must handle.
       */
      if (!conversation.canReply) {
        throw new FixtureError(
          conversation.replyBlockedReason || 'REPLY_NOT_ALLOWED',
          'This conversation cannot be replied to.',
          409,
        );
      }
      if (!body) throw new FixtureError('VALIDATION_FAILED', 'Write something first.', 422);
      const why = cleanNote(note);
      const message = {
        refId: `msg-${Math.random().toString(36).slice(2, 8)}`,
        direction: 'outbound',
        body,
        sentAt: new Date().toISOString(),
        /*
         * THE SAME NAME AS EVERY OTHER PATH. This said 'You', so one thread
         * could carry two names for one person: "You" under a reply typed in
         * the inbox and "Alex Mehta" under the same person's reply typed in
         * the story-mention panel, a few lines apart. A colleague reading it
         * back has no way to know those are the same hand.
         */
        authorName: F.ME.enterprise.person.name,
        deliveryStatus: 'sent',
        attachments: [],
        /*
         * KEPT ON THE MESSAGE, which is what makes it readable by the person
         * who never thinks to open a history dialog: `chatThread` marks the
         * bubble, and `threadTrail` lifts the same string into the trail.
         * One source, two readers. It is never sent.
         */
        note: why,
      };
      (state.messages[refId] ||= []).push(message);
      conversation.messageCount += 1;
      conversation.lastMessageAt = message.sentAt;
      conversation.unreadCount = 0;

      /*
       * THE ACT THE ACTIVITY LOG EXISTS FOR, AND IT WAS THE ONE ACT MISSING.
       *
       * `setStatus` below carries a comment about this exact gap — resolving
       * a thread used to leave no trace while handing one over left two —
       * and it names "one of the two most common acts in the product". This
       * is the OTHER one, and it was still writing nothing.
       *
       * It matters more than any of them. The screen's headline question is
       * "what went out under this business's name", `asBrand` is the only
       * control on that row that shows both its states at once, and the
       * largest source of brand-voice messages in the product was invisible
       * to it. A comment reply recorded here and a DM reply not recorded
       * reads, to anybody auditing an incident, as a business that never
       * sent the message.
       *
       * The words go in. `body` on an audit row is what the outside world
       * received, and a log of sends that cannot show what was sent answers
       * the first follow-up question with a shrug.
       */
      recordAudit('Replied in a conversation', conversation.customer?.handle ?? null, {
        kind: 'said',
        asBrand: true,
        /* Said here rather than imported: `conversationWord` is in the view
         * layer, and the repository does not reach into it — the same line
         * `logMoney` exists on the other side of. */
        detail: `${conversation.conversationKind === 'comment_thread' ? 'Comments' : 'Direct message'} \u00b7 sent`,
        body,
        note: why,
        link: `/app/inbox.html?c=${refId}`,
      });
      return clone(message);
    },
    /**
     * THE VOCABULARY A PERSON CAN PUT A CONVERSATION INTO.
     *
     * Served rather than imported by the screen, so the inbox cannot drift
     * from what the writer below will accept.
     */
    async readings() {
      await wait();
      return clone({ categories: F.CONVERSATION_READINGS, moods: READING_MOODS });
    },

    /**
     * OVERRULING THE ASSISTANT ON A CONVERSATION.
     *
     * `interactions.correctReading` has done this for mentions, story tags
     * and comments for a long time. The inbox had no equivalent, which left
     * the one screen people live in as the one screen where the model could
     * not be corrected — and it is the screen whose LANES are routed by
     * precisely this field, so a conversation read wrongly sat in the wrong
     * lane permanently and moved somebody's counts with it.
     *
     * THE LANE FOLLOWS THE CATEGORY. They are one fact. Setting a category
     * and leaving the lane where it was is how a conversation ends up
     * reading "An offer" inside Complaints.
     */
    async correctReading(refId, { category, mood, note = null } = {}) {
      await wait();
      const conversation = findConversation(refId);
      if (!conversation) throw notFound('CONVERSATION');
      const known = (list, value) => list.some((entry) => entry.key === (value ?? null));
      if (category !== undefined && !known(F.CONVERSATION_READINGS, category)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a reading we keep.', 422);
      }
      if (mood !== undefined && !known(READING_MOODS, mood)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a mood we keep.', 422);
      }
      const why = cleanNote(note);

      const nextCategory = category === undefined ? (conversation.category ?? null) : (category ?? null);
      const nextMood = mood === undefined ? (conversation.mood ?? null) : (mood ?? null);
      const sameCategory = (conversation.category ?? null) === nextCategory;
      const sameMood = (conversation.mood ?? null) === nextMood;
      /* Nothing changed, so nothing is written. A log that fills with
       * "read as a complaint" on something already read as a complaint
       * buries the corrections that meant something. */
      if (sameCategory && sameMood) return clone(conversation);

      const reading = (key) => F.CONVERSATION_READINGS.find((entry) => entry.key === key) ?? null;
      const wasWord = reading(conversation.category)?.label ?? 'nothing in particular';
      const nowWord = reading(nextCategory)?.label ?? 'nothing in particular';

      /*
       * WHAT THE MODEL SAID IS KEPT. The dialog promises it on the way in,
       * and it is the only way to answer "was the assistant wrong, or did
       * somebody move this" six weeks later.
       */
      if (!conversation.readAs) {
        conversation.readAs = {
          category: conversation.category ?? null,
          mood: conversation.mood ?? null,
          by: 'the assistant',
        };
      }
      conversation.category = nextCategory;
      conversation.mood = nextMood;
      if (!sameCategory) conversation.lane = reading(nextCategory)?.lane ?? 'all';
      (conversation.readingLog ||= []).push({
        at: new Date().toISOString(),
        by: F.ME.enterprise.person.name,
        from: conversation.readAs.category ?? null,
        to: nextCategory,
        mood: nextMood,
        note: why,
      });
      saveReadings();

      recordAudit('Changed what a conversation was read as',
        conversation.customer?.handle ?? conversation.refId, {
          kind: 'classified',
          detail: sameCategory
            ? `mood to ${READING_MOODS.find((m) => m.key === nextMood)?.label ?? 'cannot tell'}`
            : `${wasWord} to ${nowWord} \u00b7 now in ${conversation.lane.replace('_', ' ')}`,
          note: why,
          link: `/app/inbox.html?c=${refId}`,
        });
      return clone(conversation);
    },

    /**
     * Resolve or reopen a thread — AND SAY SO SOMEWHERE.
     *
     * This wrote the new word into one field and recorded nothing: no trail
     * entry, no line in the Activity log. Handing the same thread over wrote
     * both. One of the two most common acts in the product was the only one
     * leaving no trace, which is the same gap, in the same screen, as the
     * handover that used to be recorded from Workload and not from here.
     */
    async setStatus(refId, status) {
      await wait();
      const conversation = findConversation(refId);
      if (!conversation) throw notFound('CONVERSATION');
      if (status !== 'open' && status !== 'resolved') {
        throw new FixtureError('VALIDATION_FAILED', 'A conversation is either open or resolved.', 422);
      }
      const from = conversation.status;
      conversation.status = status;
      /*
       * RESOLVING DOES NOT CLOSE THE DOOR, and this line used to say it did:
       * `status === 'open' && ...`. Two clocks, and only one of them is
       * Instagram's. "Resolved" is OUR word for "we are finished with this";
       * the 24-hour reply window is the platform's, and it is the only thing
       * that can actually stop a message going out. Tying the composer to
       * our own bookkeeping meant somebody who marked a thread done and then
       * had one more thing to say — the replacement shipped, the table is
       * held — had to reopen a finished piece of work to say it, which
       * falsifies the record to send a sentence.
       *
       * So the box stays live, and the status is left alone by a reply: a
       * follow-up does not un-finish the work it follows up on. Reopening is
       * a deliberate act with its own button beside the state it changes.
       */
      conversation.canReply = conversation.replyBlockedReason !== 'REPLY_WINDOW_EXPIRED';
      /* Nothing happened, so nothing is recorded. A log that fills with
       * "set to resolved" on an already-resolved thread buries the moves
       * that meant something. */
      if (from !== status) {
        (conversation.statusLog ||= []).push({
          at: new Date().toISOString(),
          by: F.ME.enterprise.person.name,
          from, to: status,
        });
        recordAudit(status === 'open' ? 'Reopened a conversation' : 'Resolved a conversation',
          conversation.customer?.handle || conversation.refId,
          {
          kind: 'decided',
            detail: conversation.topic?.subject || conversation.subject || null,
            link: whereToSee(conversation),
          });
      }
      return clone(conversation);
    },

    /** The whole account of what happened to one thread. */
    async history(refId) {
      await wait();
      const conversation = findConversation(refId);
      if (!conversation) throw notFound('CONVERSATION');
      return clone({ items: threadTrail(conversation) });
    },
    /**
     * One thread, handed to one person — and recorded like every other
     * handover, because it is one. Passing no employee puts it back in the
     * open queue, which is a decision somebody made and so is also recorded.
     */
    async assign(refId, employeeRefId, { note = null, priority = null } = {}) {
      await wait();
      const conversation = findConversation(refId);
      if (!conversation) throw notFound('CONVERSATION');
      const why = cleanNote(note);
      /* Both values checked before either field moves — see the same pair in
       * `interactions.assign`: a rejected band must not leave the thread
       * already handed over, and a rejected note must not leave it raised. */
      const band = priority === null ? null : cleanPriority(priority);
      const employee = employeeRefId
        ? state.employees.find((e) => e.refId === employeeRefId)
        : null;
      if (employeeRefId && !employee) throw notFound('EMPLOYEE');
      if (band) setPriorityOn(conversation, band, { note: why, thread: true });
      const from = handOver(conversation, employee, { note: why });
      recordAudit('Handed conversations to somebody', employee ? employee.name : 'nobody', {
        kind: 'assigned',
        detail: (from ? `from ${from}` : 'was unassigned') + (why ? ` — ${why}` : ''),
        shows: { of: 'conversation', refIds: [conversation.refId] },
        link: whereToSee(conversation),
      });
      return clone(conversation);
    },
    async calls({ cursor = null } = {}) {
      await wait();
      return page(F.AI_CALLS, cursor);
    },
  },

  /* --- billing ---------------------------------------------------------- */

  billing: {
    /**
     * One call, because the screen asks one question: what am I paying for,
     * and what happens next. Three round trips for a page nobody scrolls is
     * three chances to render half a bill.
     *
     * THE LINES ARE JOINED TO PRODUCTS, NOT COPIED FROM THEM. A line whose
     * product is not live is still shown and still charged — that is exactly
     * the state worth seeing, and silently hiding it would make the total
     * disagree with the invoice.
     */
    async summary() {
      await wait();
      const on = new Set(state.features.filter((f) => f.enabled).map((f) => f.key));
      const live = (product) => product.features && product.features.every((key) => on.has(key));

      const lines = state.billing.lines.map((line) => {
        const product = F.PRODUCTS.find((p) => p.key === line.productKey) || null;
        return {
          ...line,
          name: product ? product.name : line.productKey,
          line: product ? product.line : null,
          active: product ? live(product) : false,
          since: product ? product.since : null,
          /*
           * FREE BY POLICY IS NOT THE SAME FACT AS ZERO THIS MONTH, and the
           * screen was reading the second and printing the first. A line
           * billed at nought because of a credit, a waived cycle or a
           * discount would have rendered "Free — Everyone, always", which
           * is a promise on an invoice that somebody can hold us to next
           * year. The product says whether it is free; the amount says what
           * it costs this cycle; they are different questions and the page
           * needs both.
           */
          free: product ? Boolean(product.free) : false,
          total: line.amount * line.quantity,
        };
      });

      const total = lines.reduce((sum, l) => sum + l.total, 0)
        + state.billing.extras.reduce((sum, e) => sum + e.amount, 0);

      return clone({
        currency: state.billing.currency,
        cycle: state.billing.cycle,
        startedOn: state.billing.startedOn,
        nextInvoiceOn: state.billing.nextInvoiceOn,
        lines,
        extras: state.billing.extras,
        total,
        paymentMethod: state.billing.paymentMethod,
        contact: state.billing.contact,
      });
    },

    /* No screen calls this yet — see INVOICES. */
    async invoices({ cursor = null } = {}) {
      await wait();
      return page(state.invoices, cursor);
    },

    /**
     * Where the invoice goes — changed by the business itself.
     *
     * VALIDATED HERE AS WELL AS IN THE FORM. The browser's `required` is a
     * courtesy to somebody typing, not a control: it is gone the moment
     * anything but that form calls this. The real endpoint repeats every one
     * of these checks, which is the point of writing them in the shape the
     * API answers in.
     *
     * The address is a list of lines rather than one blob, because an invoice
     * template renders it line by line and a textarea that round-trips
     * through a single string loses that the first time somebody pastes.
     */
    async updateContact({ company, name, email, address, taxId }) {
      await wait();
      const clean = (value) => String(value ?? '').trim();
      const lines = (Array.isArray(address) ? address : String(address ?? '').split('\n'))
        .map(clean)
        .filter(Boolean);

      if (!clean(company)) throw new FixtureError('VALIDATION_FAILED', 'A business name is required.', 422);
      if (!clean(name)) throw new FixtureError('VALIDATION_FAILED', 'A contact name is required.', 422);
      if (!isEmail(clean(email))) throw new FixtureError('VALIDATION_FAILED', 'That does not look like an email address.', 422);
      if (lines.length === 0) throw new FixtureError('VALIDATION_FAILED', 'An address is required — it goes on the invoice.', 422);
      if (lines.length > MAX_ADDRESS_LINES) {
        throw new FixtureError('VALIDATION_FAILED', `An address can be at most ${MAX_ADDRESS_LINES} lines.`, 422);
      }

      state.billing.contact = {
        company: clean(company),
        name: clean(name),
        /* Lower-cased, like every other address this service stores, so the
         * same mailbox typed two ways is one value. */
        email: clean(email).toLowerCase(),
        address: lines,
        /* Optional: plenty of businesses have no tax number, and a required
         * field here would be answered with "n/a" and then printed. */
        taxId: clean(taxId) || null,
      };
      /*
       * WHO THE INVOICES GO TO IS A CHANGE SOMEBODY HAS TO BE ABLE TO TRACE.
       *
       * The email on this record is where the business's bills land. It is
       * the one field in the product where a quiet edit redirects money, and
       * it was the only settings write in the product leaving no line.
       * The address is deliberately NOT in the detail: a log is read by
       * people who do not need the business's postal address repeated
       * through it, and the record itself is one click away on the link.
       */
      recordAudit('Changed the billing contact', state.billing.contact.company || state.billing.contact.name, {
        kind: 'settings',
        detail: `invoices go to ${state.billing.contact.email}`,
        link: '/app/billing.html',
      });
      return clone(state.billing.contact);
    },
  },

  /* --- team ------------------------------------------------------------- */

  team: {
    async employees({ cursor = null } = {}) {
      await wait();
      return page(state.employees, cursor);
    },
    /**
     * The password is validated and then DROPPED. Nothing here keeps it, and
     * nothing returns it: the one copy that exists is the one the inviter
     * typed, on the screen they typed it into. The real endpoint hashes it on
     * arrival and the response says only that the account exists.
     *
     * `mustChangePassword` is what keeps a password one person chose for
     * another from becoming that person's standing credential.
     */
    /**
     * Invite by link and code. NOBODY ELSE EVER KNOWS THIS PERSON'S PASSWORD.
     *
     * This used to take a `password` the inviter typed and then read out, and
     * it was the one place in the product that contradicted the product. Two
     * reasons it had to go, and the second is the one that matters:
     *
     *   1. A password one person picks for another is a shared secret
     *      travelling by whatever channel they happened to pick — Slack, SMS,
     *      spoken across a desk. We sell the opposite of that.
     *   2. It made ATTRIBUTION UNPROVABLE. The whole Pass claim is that
     *      every reply carries the name of the person who sent it. If an
     *      owner knows a colleague's first password, "Jo sent this" is a
     *      guess, and the audit log is decoration.
     *
     * The replacement needed no new concepts: `accept-invite.html` already
     * proves the address and sets a password IN ONE STEP, which is what makes
     * the code safe to email on its own. The invitee chooses their password;
     * nobody else ever sees it.
     */
    async invite({ name, email, roleRefId }) {
      await wait();
      if (!isEmail(email)) throw new FixtureError('VALIDATION_FAILED', 'Enter a valid email address.', 422);
      if (!roleRefId) throw new FixtureError('VALIDATION_FAILED', 'Choose a role for them.', 422);
      const taken = state.employees.some((e) => e.email.toLowerCase() === email.toLowerCase());
      if (taken) throw new FixtureError('EMPLOYEE_EXISTS', 'Somebody with that email is already on the team.', 409);

      const role = state.roles.find((r) => r.refId === roleRefId);
      if (!role) throw notFound('ROLE');
      const employee = {
        refId: `emp-${Math.random().toString(36).slice(2, 8)}`,
        name: name || email,
        email,
        status: 'invited',
        roles: [role.name],
        lastActiveAt: null,
        invitedAt: new Date().toISOString(),
        /* A bounded life, because a live invitation is a live credential.
         * Seven days is long enough to survive a holiday and short enough
         * that a forwarded email stops working. */
        inviteExpiresAt: new Date(Date.now() + CONFIG.invite.expiryDays * 86400000).toISOString(),
      };
      state.employees.push(employee);
      /*
       * LETTING SOMEBODY IN IS AN ACCESS EVENT, and it was the only one of
       * the four that left no line. Changing what somebody may do was
       * recorded; creating the somebody was not, so the log could show a
       * permission being granted to a person who, as far as it was
       * concerned, had never arrived.
       *
       * THE NAME, NOT THE ADDRESS. "Who was let in, by whom, as what" is
       * the question; the mailbox is on the Team screen one click away and
       * repeating it down a log nobody needs it in is how an audit trail
       * turns into a place personal data accumulates. The billing contact
       * is the deliberate exception — there the address IS the change.
       */
      recordAudit('Invited somebody to the team', employee.name, {
        kind: 'access',
        detail: `as ${(employee.roles || []).join(', ') || 'no role'}`,
        link: `/app/team.html?e=${employee.refId}`,
      });
      return clone({
        employee,
        /* The link is returned so it can be copied by hand when mail is
         * slow or filtered — it carries the address only. The CODE is what
         * proves anything, and it only ever goes to the address itself. */
        acceptUrl: `${location.origin}/accept-invite.html?email=${encodeURIComponent(email)}`,
        expiresAt: employee.inviteExpiresAt,
      });
    },

    /** Withdrawing an invitation that was never taken up. */
    async revokeInvite(refId) {
      await wait();
      const employee = state.employees.find((e) => e.refId === refId);
      if (!employee) throw notFound('EMPLOYEE');
      if (employee.status !== 'invited') {
        throw new FixtureError('NOT_INVITED', 'That person has already joined. Disable them instead.', 409);
      }
      state.employees = state.employees.filter((e) => e.refId !== refId);
      recordAudit('Withdrew an invitation', employee.name,
        { kind: 'access', detail: 'the link and code stop working', link: '/app/team.html' });
      return { ok: true };
    },
    async setStatus(refId, status) {
      await wait();
      const employee = state.employees.find((e) => e.refId === refId);
      if (!employee) throw notFound('EMPLOYEE');
      /*
       * THE ENUM IS CHECKED HERE, NOT ONLY IN THE BUTTON THAT CALLS IT.
       *
       * The screen only ever sends 'active' or 'disabled' because it only
       * has two buttons. That is a fact about today's caller, not about the
       * endpoint — and the one beside it, `conversations.setStatus`, has
       * checked its own pair since the day it was written. Anything else
       * would have been stored verbatim: an employee in a status no screen
       * knows how to draw and no list filters on.
       *
       * It also matters that 'invited' cannot be written here. Invitations
       * are withdrawn, not disabled, and they have no account behind them;
       * reaching that state through this door would make a row that offers
       * Revoke for something that has already been accepted.
       */
      if (status !== 'active' && status !== 'disabled') {
        throw new FixtureError('VALIDATION_FAILED',
          'Somebody\u2019s access is either on or off. Invitations are revoked, not disabled.', 422);
      }
      const was = employee.status;
      employee.status = status;
      /* Turning somebody's access off is the event an incident review opens
       * this screen to find, and it read exactly like nothing happening. */
      recordAudit(status === 'active' ? 'Turned somebody\u2019s access back on' : 'Turned off somebody\u2019s access',
        employee.name,
        { kind: 'access', detail: `${was} to ${status}`, link: `/app/team.html?e=${employee.refId}` });
      return clone(employee);
    },

    /**
     * What each colleague is carrying, and what came of it.
     *
     * OPEN AND OLDEST ARE DERIVED FROM THE THREADS THEMSELVES; everything
     * else is the period's record. That split is not tidiness — it is what
     * makes the reassign button on this screen tell the truth. A stored
     * `open` count would sit there unchanged after work had been moved, and
     * the one action the screen offers would appear to do nothing.
     */
    async workload({ period = '7d' } = {}) {
      await wait();
      if (!F.WORKLOAD_PERIODS.some((p) => p.key === period)) {
        throw new FixtureError('VALIDATION_FAILED', 'That is not a period we keep.', 422);
      }
      const openOf = (refId) => state.eyeConversations.filter(
        (c) => c.status === 'open' && c.assignedTo?.refId === refId);
      const hoursSince = (at) => (Date.now() - new Date(at).getTime()) / 3600000;

      /*
       * HOW MANY OF EACH PERSON'S OPEN THREADS ARE ACTUALLY WRITTEN OUT.
       *
       * The period figures describe a real inbox; the twenty-four threads in
       * the fixtures are a sample of one. Captured once, so that moving work
       * in this session moves the number on the screen by exactly what was
       * moved, instead of either doing nothing visible or dropping the count
       * to the handful of threads that happen to exist here.
       */
      state.workloadBaseline ??= Object.fromEntries(
        state.employees.map((e) => [e.refId, openOf(e.refId).length]));

      /*
       * STORIES AND MENTIONS COUNT AS WORK, because they are work: somebody
       * reads them, decides, answers or closes them. Leaving them out of the
       * only screen that says who is carrying what would make a person whose
       * whole morning went on the mention grid look idle.
       *
       * COUNTED LIVE RATHER THAN WRITTEN INTO THE PERIOD ROWS, so assigning
       * one on the grid moves this number immediately. They stay in their own
       * columns and are never folded into `open`: a thread and a tagged story
       * are not the same unit of work and adding them would invent a total
       * nobody could act on.
       */
      const interactionsOf = (refId) => {
        const rows = [...state.storyMentions, ...state.mentions]
          .filter((r) => r.assignedTo?.refId === refId);
        return {
          stories: rows.filter((r) => r.refId.startsWith('stm-')).length,
          mentions: rows.filter((r) => r.refId.startsWith('mnt-')).length,
          open: rows.filter(isOpenInteraction).length,
          reopened: rows.filter((r) => r.handled === 'reopened').length,
          closed: rows.filter(isClosedInteraction).length,
          /*
           * AND WHICH ONES, not only how many.
           *
           * The panel under this table is headed "somebody's open work" and
           * listed direct chats alone, so a person carrying three tags and
           * two stories had them counted in the row above and absent from
           * the list of what they are carrying. A count with no list is the
           * dashboard fault this product spends its time avoiding: a number
           * you cannot act on or check.
           *
           * They stay a separate list and are never folded into the threads.
           * A direct chat is a conversation that runs for days and a tagged
           * story is usually a glance \u2014 one list of both would invent a
           * queue nobody works that way.
           */
          items: rows.filter(isOpenInteraction).map((r) => ({
            refId: r.refId,
            story: r.refId.startsWith('stm-'),
            handle: r.handle ?? null,
            /* A story has no words of its own; a tag is the comment. */
            subject: r.refId.startsWith('stm-') ? null : (r.caption ?? null),
            mood: r.mood ?? null,
            priority: priorityOf(r),
            at: r.at,
            reopened: r.handled === 'reopened',
            link: r.refId.startsWith('stm-')
              ? `/app/story-mentions.html?i=${r.refId}`
              : `/app/mentions.html?i=${r.refId}`,
          })),
        };
      };

      const people = F.WORKLOAD[period].map((row) => {
        const employee = state.employees.find((e) => e.refId === row.employeeRefId);
        const mine = openOf(row.employeeRefId);
        const moved = mine.length - (state.workloadBaseline[row.employeeRefId] ?? 0);
        const open = Math.max(row.open + moved, 0);
        return {
          ...row,
          name: employee?.name ?? 'Somebody who has left',
          email: employee?.email ?? null,
          status: employee?.status ?? 'unknown',
          roles: employee?.roles ?? [],
          open,
          openThreads: clone(mine.map((c) => ({
            refId: c.refId,
            subject: c.subject,
            lane: c.lane,
            handle: c.customer?.handle ?? null,
            /* How it sounds, so the person deciding what to hand on can see
             * which of these is somebody angry. The lane says what kind of
             * thing it is; the mood says how it is going. */
            mood: c.reading?.mood ?? null,
            priority: priorityOf(c),
            waitingSince: c.waitingSince ?? c.lastMessageAt,
          }))),
          /*
           * HOW MUCH OF WHAT THEY ARE CARRYING IS ON FIRE.
           *
           * Counted over BOTH lists, which is the one figure on this screen
           * that has to cross them. Everywhere else threads and tags are
           * kept apart on purpose — a conversation that runs for days and a
           * tagged story somebody glances at are not the same unit, and a
           * total of the two is a number nobody can act on. "Four of Sam's
           * things are P0" is not that kind of total: it is a count of
           * decisions people made about urgency, and a decision is the same
           * size whatever it was made about.
           *
           * OPEN WORK ONLY. A finished P0 is not a load on anybody.
           */
          bands: Object.fromEntries(PRIORITIES.map((band) => [band.key,
            mine.filter((c) => priorityOf(c) === band.key).length
            + [...state.storyMentions, ...state.mentions]
              .filter((r) => r.assignedTo?.refId === row.employeeRefId
                && isOpenInteraction(r) && priorityOf(r) === band.key).length,
          ])),
          oldestOpenHours: mine.length
            ? Math.round(Math.max(...mine.map((c) => hoursSince(c.waitingSince ?? c.lastMessageAt))))
            : row.oldestOpenHours,
          interactions: interactionsOf(row.employeeRefId),
        };
      });

      return clone({
        period,
        periods: F.WORKLOAD_PERIODS,
        lanes: F.LANES.filter((l) => l.key !== 'all'),
        people,
        totals: {
          open: people.reduce((sum, p) => sum + p.open, 0),
          /* The account's whole fire, on one number. Nobody can read a
             column of bands across nine rows and tell whether today is
             bad. */
          p0: people.reduce((sum, p) => sum + (p.bands?.P0 ?? 0), 0),
          resolved: people.reduce((sum, p) => sum + p.resolved, 0),
          /* Work against somebody who can no longer sign in. The number this
           * screen exists to surface, and the one nothing else would. */
          strandedOpen: people.filter((p) => p.status !== 'active')
            .reduce((sum, p) => sum + p.open, 0),
          strandedPeople: people.filter((p) => p.status !== 'active' && p.open > 0).length,
        },
      });
    },

    /**
     * Change which roles somebody holds.
     *
     * AN ENTERPRISE CANNOT BE LEFT WITH NO OWNER. The check is here rather
     * than on the screen because it is an invariant of the business, not a
     * nicety of one form — and a business whose last owner demoted themselves
     * is a business only we can rescue, by hand, on a support call.
     */
    async setRoles(refId, roles) {
      await wait();
      const employee = state.employees.find((e) => e.refId === refId);
      if (!employee) throw notFound('EMPLOYEE');
      const names = new Set(state.roles.map((r) => r.name));
      const wanted = [...new Set(roles || [])];
      const unknown = wanted.filter((name) => !names.has(name));
      if (unknown.length) {
        throw new FixtureError('VALIDATION_FAILED', `No such role: ${unknown.join(', ')}.`, 422);
      }
      const owners = state.employees.filter(
        (e) => e.refId !== refId && e.status === 'active' && (e.roles || []).includes('Owner'));
      if ((employee.roles || []).includes('Owner') && !wanted.includes('Owner') && !owners.length) {
        throw new FixtureError('LAST_OWNER', 'Somebody has to be the owner. Give the role to somebody else first.', 409);
      }
      const from = (employee.roles || []).join(', ') || 'no role';
      employee.roles = wanted;
      recordAudit('Changed what somebody may do', employee.name,
        {
        kind: 'access', detail: `${from} to ${wanted.join(', ') || 'no role'}`, link: `/app/team.html?e=${employee.refId}` });
      return clone(employee);
    },

    /**
     * Move open threads from one person to another, or to nobody — the
     * ones that were picked, or everything they hold.
     *
     * TWO SHAPES OF ONE MOVE, because they are not the same job. A colleague
     * leaves and everything they are carrying has to go at once; a colleague
     * is drowning and three particular threads should go to whoever has room.
     * Doing the first by hand means it never gets done, and the second
     * wholesale means work lands on somebody who did not need it.
     *
     * `refIds` omitted means every open thread they hold. A thread that is
     * not open, or not theirs, is refused rather than quietly skipped: a
     * partial success reported as a success is how people stop trusting bulk
     * actions. Returning the count matters for the same reason — "moved 3"
     * is checkable against the number the screen showed a second earlier.
     *
     * THE NOTE IS WHY, AND IT GOES ON THE THREAD, NOT ONLY IN THE LOG. The
     * account's Activity log answers "what has anybody been doing" and is
     * read by somebody not looking at any one thread. The person who picks
     * this thread up next is looking at exactly one thread and will never
     * open that log. A reason recorded only there is a reason they never see.
     *
     * The move itself is recorded whether or not anybody explains it, so the
     * thread can answer "how did I end up with this" on its own.
     */
    async reassign(fromRefId, toRefId, { refIds = null, note = null } = {}) {
      await wait();
      const from = state.employees.find((e) => e.refId === fromRefId);
      if (!from) throw notFound('EMPLOYEE');
      const to = toRefId ? state.employees.find((e) => e.refId === toRefId) : null;
      if (toRefId && !to) throw notFound('EMPLOYEE');
      if (to && to.status !== 'active') {
        throw new FixtureError('VALIDATION_FAILED', 'That colleague cannot sign in, so work given to them goes nowhere.', 422);
      }
      if (fromRefId === toRefId) {
        throw new FixtureError('VALIDATION_FAILED', 'That is the same person.', 422);
      }
      /* Checked before a single thread moves. A note over the cap must not be
       * able to leave the work handed over with the reason thrown away. */
      const why = cleanNote(note);
      const theirs = state.eyeConversations.filter(
        (c) => c.status === 'open' && c.assignedTo?.refId === fromRefId);

      let moving = theirs;
      if (refIds !== null) {
        const picked = [...new Set(refIds)];
        if (!picked.length) {
          throw new FixtureError('VALIDATION_FAILED', 'Pick at least one conversation to move.', 422);
        }
        if (picked.length > MAX_BULK) {
          throw new FixtureError('VALIDATION_FAILED', `At most ${MAX_BULK} at a time.`, 422);
        }
        const mine = new Map(theirs.map((c) => [c.refId, c]));
        const stray = picked.filter((refId) => !mine.has(refId));
        /* Somebody else moved or closed one while this screen sat open.
         * Refusing the whole move is the kinder answer: moving the rest
         * silently leaves them believing they moved something they did not. */
        if (stray.length) {
          throw new FixtureError('STALE_SELECTION',
            'Some of those are no longer open, or no longer theirs. Reload and pick again.', 409);
        }
        moving = picked.map((refId) => mine.get(refId));
      }

      const at = new Date().toISOString();
      for (const conversation of moving) handOver(conversation, to, { note: why, at });
      recordAudit('Moved somebody\u2019s open work', from.name, {
        kind: 'assigned',
        detail: `${moving.length} to ${to ? to.name : 'nobody'}`
          + (why ? ` — ${why}` : ''),
        shows: { of: 'conversation', refIds: moving.map((c) => c.refId) },
        link: `/app/workload.html?p=${to ? to.refId : from.refId}`,
      });
      return clone({ moved: moving.length, to: to ? { refId: to.refId, name: to.name } : null });
    },
    async roles() {
      await wait();
      return clone(state.roles);
    },

    /**
     * WHICH OF MY ROLES GRANTS WHAT.
     *
     * Separate from `team.roles()` on purpose: that one is the management
     * view and is gated on `roles.view`, while this answers a question about
     * yourself that nobody should need a permission to ask. An Agent who
     * cannot open the Team screen still has to be able to find out which
     * role to ask for.
     *
     * Returns only the roles the caller actually holds, so it is not the
     * catalogue by another name.
     */
    async myRoles() {
      await wait();
      const mine = new Set(F.ME.enterprise.roles ?? []);
      return clone(state.roles
        .filter((r) => mine.has(r.name))
        .map((r) => ({ name: r.name, description: r.description, permissions: r.permissions })));
    },
    async permissions() {
      await wait();
      return clone(F.PERMISSIONS);
    },
    async saveRole({ refId, name, description, permissions }) {
      await wait();
      if (refId) {
        const role = state.roles.find((r) => r.refId === refId);
        if (!role) throw notFound('ROLE');
        if (role.isSystem) throw new FixtureError('ROLE_IS_SYSTEM', 'A built-in role cannot be changed.', 409);
        const was = (role.permissions || []).length;
        Object.assign(role, { name, description, permissions });
        /*
         * A ROLE IS WHAT A PERSON MAY DO, ONE LEVEL UP. Moving one person
         * between roles was recorded; widening the role itself — which
         * moves everybody holding it at once — was not, so the larger act
         * was the invisible one.
         */
        recordAudit('Changed what a role may do', role.name, {
          kind: 'access',
          /* `count()` is in the view layer; the repository says it plainly. */
          detail: `${was} to ${(permissions || []).length} permissions, `
            + `${role.employeeCount} ${role.employeeCount === 1 ? 'person holds' : 'people hold'} it`,
          link: '/app/permissions.html',
        });
        return clone(role);
      }
      const role = { refId: `rol-${Math.random().toString(36).slice(2, 8)}`, name, description, isSystem: false, employeeCount: 0, permissions };
      state.roles.push(role);
      recordAudit('Made a new role', role.name, {
        kind: 'access',
        detail: `${(permissions || []).length} permissions`,
        link: '/app/permissions.html',
      });
      return clone(role);
    },
  },

  /* --- the business ----------------------------------------------------- */

  enterprise: {
    /**
     * What the business has BOUGHT, derived from what it holds.
     *
     * Derived and not stored, so the two can never disagree: a product is
     * live when every feature it needs is on, `partial` when some are, and
     * `coming_soon` when it is not sold yet. A stored status plus a feature
     * list is two sources for one fact, and the stale one always wins the
     * argument in front of a customer.
     */
    async products() {
      await wait();
      const on = new Set(state.features.filter((f) => f.enabled).map((f) => f.key));
      return F.PRODUCTS.map((product) => {
        if (!product.features) return { ...product, status: 'coming_soon', missing: [] };
        const missing = product.features.filter((key) => !on.has(key));
        return {
          ...product,
          status: missing.length === 0 ? 'live' : missing.length === product.features.length ? 'off' : 'partial',
          missing,
        };
      });
    },

    async features() {
      await wait();
      return clone(state.features);
    },
    async requestFeature(key) {
      await wait();
      const feature = state.features.find((f) => f.key === key);
      if (!feature) throw notFound('FEATURE');
      feature.requested = true;
      return clone(feature);
    },
    async channels() {
      await wait();
      return clone(state.channels);
    },
    async providers() {
      await wait();
      return clone(F.PROVIDERS);
    },
    /**
     * ASKING TO DISCONNECT IS NOT DISCONNECTING.
     *
     * The channel keeps working for the whole window — messages still arrive,
     * replies still send — and only then is it torn down. Two reasons it is
     * not immediate: a disconnect is the one action here that cannot be
     * undone from this portal (reconnecting means Meta's OAuth flow and
     * whoever owns that page), and it is silent, so the business that did it
     * by accident finds out when somebody complains they were ignored.
     *
     * The window is a request, not a scheduled job, so the real backend keeps
     * the decision: staff can see it, cancel it, or refuse it.
     */
    async requestDisconnect(refId) {
      await wait();
      const channel = state.channels.find((c) => c.refId === refId);
      if (!channel) throw notFound('CHANNEL');
      if (channel.status !== 'connected') {
        throw new FixtureError('CHANNEL_NOT_CONNECTED', 'That channel is not connected.', 409);
      }
      /* Idempotent: asking twice does not move the deadline, or a double
       * click would buy a second day. */
      if (channel.disconnectRequestedAt) return clone(channel);
      channel.disconnectRequestedAt = new Date().toISOString();
      channel.offboardsAt = new Date(Date.now() + OFFBOARD_WINDOW_MS).toISOString();
      return clone(channel);
    },

    /**
     * ──────────────────────────────────────────────────────────────────────
     * THE REVERSIBLE WAY TO STOP A CHANNEL, which is the sibling the row
     * above was shipping without.
     *
     * Disconnect surrenders the Meta permission: it is reversible only
     * through somebody with the Instagram login and Meta's OAuth page, which
     * is not a path this portal can offer. Pause is the same goal reached a
     * way back — we stop pulling and replying, the permission stays valid,
     * and Resume is one press by the person who paused it.
     *
     * THE CLOCK KEEPS RUNNING WHILE IT IS PAUSED, and that is deliberate
     * rather than an oversight: `tokenExpiresAt` belongs to Meta and nothing
     * we do on this side extends it. A paused channel whose permission
     * lapses is still a channel that has to be renewed, so Connected
     * accounts keeps warning about it.
     *
     * Idempotent, because this is a button somebody double-clicks: pausing a
     * paused channel is not an error, it is the state they asked for.
     * ──────────────────────────────────────────────────────────────────────
     */
    async pauseChannel(refId) {
      await wait();
      const channel = state.channels.find((c) => c.refId === refId);
      if (!channel) throw notFound('CHANNEL');
      if (channel.status === 'paused') return clone(channel);
      if (channel.status !== 'connected') {
        throw new FixtureError('CHANNEL_NOT_CONNECTED', 'That channel is not connected.', 409);
      }
      /* A channel already on its way out has a 24-hour clock of its own, and
       * two countdowns on one row is a state nobody can reason about. Call
       * the disconnection off first, then pause it. */
      if (channel.disconnectRequestedAt) {
        throw new FixtureError('CHANNEL_DISCONNECTING',
          'That channel is already scheduled to be disconnected. Call that off first.', 409);
      }
      channel.pausedAt = new Date().toISOString();
      channel.status = 'paused';
      return clone(channel);
    },

    /** And back. Idempotent for the same reason. */
    async resumeChannel(refId) {
      await wait();
      const channel = state.channels.find((c) => c.refId === refId);
      if (!channel) throw notFound('CHANNEL');
      if (channel.status === 'connected') return clone(channel);
      if (channel.status !== 'paused') {
        throw new FixtureError('CHANNEL_NOT_PAUSED', 'That channel is not paused.', 409);
      }
      channel.pausedAt = null;
      channel.status = 'connected';
      return clone(channel);
    },

    /** The point of the window. */
    async cancelDisconnect(refId) {
      await wait();
      const channel = state.channels.find((c) => c.refId === refId);
      if (!channel) throw notFound('CHANNEL');
      if (!channel.disconnectRequestedAt) {
        throw new FixtureError('NO_DISCONNECT_PENDING', 'Nothing is scheduled for that channel.', 409);
      }
      channel.disconnectRequestedAt = null;
      channel.offboardsAt = null;
      return clone(channel);
    },
    /**
     * What the business sees of its own AI configuration: names and providers,
     * never hints. A business must not be able to enumerate the platform's
     * keys from its own settings screen.
     */
  },

  /* --- the platform console --------------------------------------------- */

  platform: {
    /*
     * DERIVED WHERE THERE IS SOMETHING TO DERIVE IT FROM.
     *
     * Two of these figures had a second source and the second source won:
     * `enterprises` was a stored {total, active, suspended} beside a list of
     * businesses whose status this console can CHANGE, so suspending one on
     * the Businesses screen left the Overview saying the old number until a
     * reload of a process that never reloads it. `failedCalls` was a stored
     * 2 beside a model-health table that adds up to 2 — right until one of
     * them is edited.
     *
     * Same call, same reason, as `products()` three hundred lines up: a
     * stored status plus the thing it describes is two sources for one fact,
     * and the stale one always wins the argument in front of somebody.
     *
     * The three that stay stored — conversations, replies, drafts — have no
     * other source here. They are a figure this fixture asserts, not a
     * summary of something it also holds.
     */
    async overview() {
      await wait();
      const businesses = state.platformEnterprises;
      const suspended = businesses.filter((e) => e.status === 'suspended').length;
      return clone({
        ...F.PLATFORM_OVERVIEW,
        enterprises: {
          total: businesses.length,
          active: businesses.length - suspended,
          suspended,
        },
        failedCalls: F.MODEL_HEALTH.reduce((sum, m) => sum + m.failures, 0),
      });
    },
    async enterprises({ cursor = null, status = null } = {}) {
      await wait();
      const rows = status ? state.platformEnterprises.filter((e) => e.status === status) : state.platformEnterprises;
      return page(rows, cursor);
    },
    async enterprise(refId) {
      await wait();
      const row = state.platformEnterprises.find((e) => e.refId === refId);
      if (!row) throw notFound('ENTERPRISE');
      return clone(row);
    },
    /**
     * ══════════════════════════════════════════════════════════════════════
     *  REACH INTO A BUSINESS'S PORTAL — mint the handoff.
     * ══════════════════════════════════════════════════════════════════════
     *
     * The staff console and a business's portal are two origins, and that is
     * the whole security model: a session for one is not a session for the
     * other, and the browser will not hand either over. So platform staff
     * cannot simply "be" inside a customer's portal. They have to be sent
     * through a front door carrying something that can be refused.
     *
     * THE REASON IS REQUIRED, AND IT IS NOT A FORMALITY. Everything a
     * support tool can see here is somebody's customers writing to them:
     * complaints, addresses, order numbers, arguments. "Support looked at
     * your account" with no reason attached is indistinguishable from
     * somebody having a browse, and the business has no way to tell them
     * apart afterwards either. The reason is written into THEIR activity
     * log, under the name of the person who typed it, where their owner
     * reads it — which is the only thing that makes this accountable rather
     * than merely logged.
     *
     * ──────────────────────────────────────────────────────────────────────
     * WHAT THIS FIXTURE CANNOT MODEL, SAID PLAINLY.
     *
     * The real token is signed by the API and spent server-side: single use,
     * and a replay is refused. This one carries its claims in the token
     * because the two origins share no store — the receiving fixture is a
     * different module instance in a different origin and cannot look
     * anything up. So it is verified by shape and expiry and nothing else,
     * and a token inside its minute could be exchanged twice.
     *
     * That is a property of the prototype and must not become a property of
     * the product: the shape here is the one the API implements, so when
     * `http.source.js` arrives this method becomes a POST and the single-use
     * guarantee arrives with it.
     */
    async reachIn({ enterpriseRefId, reason }) {
      await wait();
      const row = state.platformEnterprises.find((e) => e.refId === enterpriseRefId);
      if (!row) throw notFound('ENTERPRISE');
      const why = String(reason ?? '').trim();
      /* Not a length the screen also knows: the screen asks for it, this
         refuses without it, and a refusal a screen can provoke is the only
         kind worth having. */
      if (why.length < 8) {
        throw new FixtureError('VALIDATION_FAILED',
          'Say why you are reaching in. The business reads this.', 422);
      }
      /*
       * SUSPENDED IS NOT A REASON TO LOCK SUPPORT OUT. A suspended business
       * is usually exactly the one somebody needs to look at, and their
       * people are the ones who cannot get in. Allowed, and recorded the
       * same way.
       */
      const claims = {
        e: enterpriseRefId,
        r: why,
        w: F.ME.staff.person.name,
        x: new Date(Date.now() + CONFIG.reachTokenSeconds * 1000).toISOString(),
        n: Math.random().toString(36).slice(2, 10),
      };
      return clone({
        token: encodeClaims(claims),
        expiresInSeconds: CONFIG.reachTokenSeconds,
        enterprise: { refId: row.refId, name: row.name, slug: row.slug },
      });
    },

    async setEnterpriseStatus(refId, status) {
      await wait();
      const row = state.platformEnterprises.find((e) => e.refId === refId);
      if (!row) throw notFound('ENTERPRISE');
      row.status = status;
      return clone(row);
    },
    async setFeature(refId, key, enabled) {
      await wait();
      const row = state.platformEnterprises.find((e) => e.refId === refId);
      if (!row) throw notFound('ENTERPRISE');
      row.features = enabled
        ? [...new Set([...row.features, key])]
        : row.features.filter((f) => f !== key);
      return clone(row);
    },
    async featureCatalogue() {
      await wait();
      return clone(F.FEATURES.map(({ key, name, description }) => ({ key, name, description })));
    },
    async staff() {
      await wait();
      return clone(F.STAFF);
    },
    async staffRoles() {
      await wait();
      return clone(F.STAFF_ROLES);
    },

    /* AI credentials. The secret goes in and never comes back out. */
    async credentials() {
      await wait();
      return clone(state.credentials);
    },
    /**
     * The providers we can hold a key for, with the names their vendors spell.
     *
     * ITS OWN METHOD BECAUSE IT BELONGS TO NO BUSINESS. The list was only
     * reachable through `aiSettings(enterpriseRefId)`, so the AI keys screen
     * — which is about the platform's keys and has no business in hand —
     * fetched it by passing a hardcoded tenant id, and the Assistant defaults
     * screen could not reach it at all and fell back to title-casing the id.
     * That is how a console run by the people who integrate with OpenAI came
     * to print "Openai" on two screens.
     */
    async aiProviders() {
      await wait();
      return clone(F.AI_PROVIDERS);
    },
    async createCredential({ name, provider, model, secret }) {
      await wait();
      if (!name || !provider || !secret) {
        throw new FixtureError('VALIDATION_FAILED', 'A name, a provider and a key are all required.', 422);
      }
      if (state.credentials.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        throw new FixtureError('AI_CREDENTIAL_NAME_TAKEN', 'A key with that name already exists.', 409);
      }
      const created = {
        refId: `aic-${Math.random().toString(36).slice(2, 8)}`,
        name,
        provider,
        model: model || null,
        hint: secret.slice(-4),
        status: 'active',
        inUseBy: 0,
        createdAt: new Date().toISOString(),
      };
      state.credentials.push(created);
      return clone(created);
    },
    async updateCredential(refId, { name, model, status }) {
      await wait();
      const credential = state.credentials.find((c) => c.refId === refId);
      if (!credential) throw notFound('AI_CREDENTIAL');
      if (name !== undefined) credential.name = name;
      if (model !== undefined) credential.model = model || null;
      if (status !== undefined) credential.status = status;
      return clone(credential);
    },
    /** In place, keeping the id: every business points at this row. */
    async rotateCredential(refId, { secret }) {
      await wait();
      const credential = state.credentials.find((c) => c.refId === refId);
      if (!credential) throw notFound('AI_CREDENTIAL');
      if (!secret) throw new FixtureError('VALIDATION_FAILED', 'Paste the new key.', 422);
      credential.hint = secret.slice(-4);
      return clone(credential);
    },
    async aiSettings(enterpriseRefId) {
      await wait();
      return clone({
        chosen: state.aiSettings[enterpriseRefId] || null,
        /* Staff see the hint; the business does not. */
        options: state.credentials.map((c) => ({ refId: c.refId, name: c.name, provider: c.provider, hint: c.hint, status: c.status })),
        providers: F.AI_PROVIDERS,
      });
    },
    /**
     * ONLY STAFF CHOOSE A BUSINESS'S KEY, so the logic lives here now.
     *
     * It used to delegate to an `enterprise.chooseAi` that the business's own
     * settings screen called. That screen is gone: which provider and which
     * model satisfy the product is ours to change without asking, and a
     * customer who can read "gemini-2.5-flash" starts having opinions about
     * it. One writer left, one place it is written.
     */
    async assignAiSettings(enterpriseRefId, { credentialRefId, model }) {
      await wait();
      if (credentialRefId === null) {
        delete state.aiSettings[enterpriseRefId];
        return { chosen: null };
      }
      const credential = state.credentials.find((c) => c.refId === credentialRefId && c.status === 'active');
      if (!credential) throw notFound('AI_CREDENTIAL');
      state.aiSettings[enterpriseRefId] = {
        credentialRefId,
        credentialName: credential.name,
        provider: credential.provider,
        model: model || null,
        effectiveModel: model || credential.model,
        chosenKeyUnavailable: false,
        updatedAt: new Date().toISOString(),
        updatedBy: 'Platform Admin (staff)',
      };
      return clone({ chosen: state.aiSettings[enterpriseRefId] });
    },
    async chatSettings() {
      await wait();
      return clone(F.CHAT_SETTINGS);
    },
    async modelHealth() {
      await wait();
      return clone(F.MODEL_HEALTH);
    },
    async rateLimits() {
      await wait();
      return clone(F.RATE_LIMITS);
    },
  },
};
