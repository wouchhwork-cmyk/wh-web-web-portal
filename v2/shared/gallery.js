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
import { el, time, badge, compact } from './ui.js';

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

/** The line under a card: when, and anything observed about what we did. */
export function cardFoot(parts) {
  return el('div.gtile-foot', parts.filter(Boolean));
}

export function when(at) {
  return time(at);
}
