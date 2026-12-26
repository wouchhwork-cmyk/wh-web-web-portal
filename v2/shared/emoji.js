/**
 * ──────────────────────────────────────────────────────────────────────────
 * THE EMOJI A BUSINESS ACTUALLY SENDS, AND NOT THE OTHER TWO THOUSAND.
 *
 * Every keyboard on earth offers the full set, so a picker that only
 * reproduced it would be a worse copy of something already on the device.
 * What it can do that the device's keyboard cannot is know where it is: this
 * is a brand answering a customer, where roughly forty characters do all the
 * work and the rest are a way to send a loudly-crying face to somebody
 * complaining about a late delivery.
 *
 * So the list is short and chosen. It costs nothing to scan, which is the
 * only reason to have a picker at all.
 *
 * NOT CURATED AWAY: the negative ones. A brand that can only send smiles
 * reads as a brand that is not listening, and "sorry about this 😞" is a
 * sentence somebody genuinely needs at eight in the morning.
 *
 * NO SKIN-TONE MODIFIERS, and that is a decision rather than an omission.
 * A tone chosen once by whoever set the account up, then sent by six
 * different people under one name, says something about a person that none
 * of them agreed to say. The yellow default is the only one that belongs to
 * the business rather than to a body.
 *
 * `name` is what the search matches and what a screen reader says. It is
 * never shown as a label — the character is the label.
 * ──────────────────────────────────────────────────────────────────────────
 */
export const EMOJI = [
  {
    group: 'Warm',
    items: [
      { char: '\u{1F642}', name: 'slight smile' },
      { char: '\u{1F603}', name: 'smile happy' },
      { char: '\u{1F60A}', name: 'blush pleased' },
      { char: '\u{1F60D}', name: 'love heart eyes' },
      { char: '\u{1F929}', name: 'star struck amazed' },
      { char: '\u{1F917}', name: 'hug thanks' },
      { char: '\u{1F60E}', name: 'cool sunglasses' },
      { char: '\u{1F604}', name: 'grin laugh' },
      { char: '\u{1F609}', name: 'wink' },
      { char: '\u{1F970}', name: 'touched lovely' },
    ],
  },
  {
    group: 'Sorry',
    items: [
      { char: '\u{1F622}', name: 'crying sad' },
      { char: '\u{1F61E}', name: 'disappointed sorry' },
      { char: '\u{1F615}', name: 'confused unsure' },
      { char: '\u{1F611}', name: 'expressionless flat' },
      { char: '\u{1F62C}', name: 'grimace awkward' },
      { char: '\u{1F64F}', name: 'please thank you apology' },
      { char: '\u{1F914}', name: 'thinking' },
      { char: '\u{1F605}', name: 'sweat nervous laugh' },
    ],
  },
  {
    group: 'Saying yes',
    items: [
      { char: '\u{1F44D}', name: 'thumbs up yes' },
      { char: '\u{1F44C}', name: 'ok perfect' },
      { char: '\u{1F44F}', name: 'clap well done' },
      { char: '\u{1F64C}', name: 'celebrate hooray' },
      { char: '\u{1F44B}', name: 'wave hello bye' },
      { char: '\u2705', name: 'tick done check' },
      { char: '\u2764\uFE0F', name: 'heart love red' },
      { char: '\u{1F49B}', name: 'yellow heart' },
      { char: '\u2728', name: 'sparkles new' },
      { char: '\u{1F389}', name: 'party launch' },
      { char: '\u{1F525}', name: 'fire popular' },
      { char: '\u2B50', name: 'star rating' },
    ],
  },
  {
    group: 'What we sell',
    items: [
      { char: '\u2615', name: 'coffee tea hot drink' },
      { char: '\u{1F375}', name: 'green tea matcha' },
      { char: '\u{1F370}', name: 'cake slice' },
      { char: '\u{1F9C1}', name: 'cupcake' },
      { char: '\u{1F950}', name: 'croissant pastry' },
      { char: '\u{1F956}', name: 'bread baguette' },
      { char: '\u{1F36A}', name: 'biscuit cookie' },
      { char: '\u{1F33F}', name: 'plant herb vegan' },
      { char: '\u{1F331}', name: 'seedling sustainable' },
      { char: '\u{1F966}', name: 'greens broccoli' },
    ],
  },
  {
    group: 'Where and when',
    items: [
      { char: '\u{1F4E6}', name: 'parcel box delivery' },
      { char: '\u{1F69A}', name: 'van courier shipping' },
      { char: '\u{1F4CD}', name: 'pin location shop' },
      { char: '\u{1F55B}', name: 'clock time hours' },
      { char: '\u{1F4C5}', name: 'calendar date' },
      { char: '\u{1F4F7}', name: 'camera photo' },
      { char: '\u{1F517}', name: 'link url' },
      { char: '\u{1F4E9}', name: 'message dm envelope' },
      { char: '\u{1F4DE}', name: 'phone call' },
      { char: '\u26A0\uFE0F', name: 'warning careful' },
    ],
  },
];

/** Flat, for searching. The group is kept so a hit can say where it lives. */
export const EMOJI_FLAT = EMOJI.flatMap((g) => g.items.map((e) => ({ ...e, group: g.group })));
