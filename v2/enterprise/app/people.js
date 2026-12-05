/**
 * People — who is talking about you, ordered by how far their voice carries.
 *
 * NOT A CUSTOMER DIRECTORY. A directory answers "do we have a record of this
 * person", which nobody with half a million followers has ever needed. This
 * answers two questions an inbox cannot: WHO SHOULD WE ANSWER FIRST, and
 * WHAT HAVE WE BEEN TO THIS PERSON OVER TIME.
 *
 * `standing` is the second one, and it is the whole screen. Somebody who has
 * praised you four times and is now unhappy is a different problem from a
 * stranger who is unhappy, and they should not be answered by the same
 * person in the same tone. An inbox shows you the last message and hides
 * everything that gives it meaning.
 *
 * REACH IS THE DEFAULT ORDER and the first column, because the whole point
 * of a ranked audience is that the ranking means something. Sorting people
 * alphabetically would be a filing cabinet.
 */
import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import {
  el, mount, card, loading, button, badge, time, compact, count, avatar, input, note,
} from '/shared/ui.js';

/*
 * The four standings, in the order they should be read. Hostile is last and
 * is not a customer segment — it is a moderation state, kept in the same
 * vocabulary so somebody scanning the column never has to hold two.
 */
const STANDINGS = [
  { key: null, label: 'Everyone' },
  { key: 'champion', label: 'Champions', tone: 'good', line: 'They keep saying good things.' },
  { key: 'critic', label: 'Critics', tone: 'warn', line: 'They keep running into problems.' },
  { key: 'neutral', label: 'Neutral', tone: null, line: 'Nothing strong either way yet.' },
  { key: 'hostile', label: 'Hostile', tone: 'bad', line: 'Abuse, not feedback.' },
];

const SORTS = [
  { value: 'reach', text: 'Furthest reach first' },
  { value: 'unanswered', text: 'Most unanswered first' },
  { value: 'conversations', text: 'Most often in touch' },
  { value: 'recent', text: 'Most recently seen' },
];

const MOOD_TONE = { happy: 'good', unhappy: 'bad', neutral: 'flat', unclear: 'unknown' };

page({ portal: 'enterprise', title: 'People', subtitle: 'Who is talking about you, and what you have been to them.' },
  async ({ host }) => {
    const view = { standing: null, sort: 'reach', query: '' };

    const filters = el('div.row.listcontrols');
    const listHost = el('div');
    mount(host, card(null, null, [filters, listHost]));
    drawFilters();
    await drawList();

    function drawFilters() {
      const search = input('query', { placeholder: 'Search a handle or a name', 'aria-label': 'Search people' });
      /* Debounced, so a search is one request per pause rather than one per
       * keystroke — the same courtesy the real endpoint will want. */
      let timer = null;
      search.oninput = () => {
        clearTimeout(timer);
        timer = setTimeout(() => { view.query = search.value; void drawList(); }, 220);
      };

      const sort = el('select', { name: 'sort', 'aria-label': 'Order' },
        SORTS.map((s) => el('option', { value: s.value, text: s.text, selected: s.value === view.sort })));
      sort.onchange = () => { view.sort = sort.value; void drawList(); };

      mount(filters, [
        el('div.standings', STANDINGS.map((standing) => {
          const here = view.standing === standing.key;
          const tab = el(`button.chip${here ? '.on' : ''}${standing.tone ? '.' + standing.tone : ''}`, {
            type: 'button',
            text: standing.label,
            title: standing.line || 'Everybody we have heard from.',
            'aria-pressed': here ? 'true' : 'false',
          });
          tab.onclick = () => { view.standing = standing.key; drawFilters(); void drawList(); };
          return tab;
        })),
        search,
        sort,
      ]);
    }

    async function drawList() {
      await loading(listHost, () => data.people.list(view), (result) => {
        if (result.items.length === 0) {
          mount(listHost, el('p.empty', 'Nobody matches that.'));
          return;
        }

        const reach = result.items.reduce((sum, p) => sum + (p.followerCount ?? 0), 0);
        const waiting = result.items.filter((p) => p.unanswered > 0);

        mount(listHost, [
          el('p.hint', { style: 'margin:0 0 12px' },
            `${count(result.items.length)} people · reaching ${compact(reach)} followers between them`),

          waiting.length
            ? note('warn', `${waiting.length} of them are waiting on an answer, reaching ${compact(
                waiting.reduce((sum, p) => sum + (p.followerCount ?? 0), 0))} followers between them.`)
            : null,

          el('ul.people', result.items.map(personRow)),
        ].filter(Boolean));
      });
    }

    function personRow(person) {
      return el('li', el('a.person', { href: `/app/person.html?p=${person.refId}` }, [
        avatar(person.handle, person.displayName),
        el('div.person-main', [
          el('div.person-who', [
            el('strong', person.handle),
            person.isVerified ? badge('verified', 'info') : null,
            person.followsUs ? badge('follows you', null) : null,
            standingBadge(person.standing),
          ].filter(Boolean)),
          el('p.person-topics', person.topics.length
            ? person.topics.join(' · ')
            : 'Nothing recorded yet.'),
          el('div.person-meta', [
            el('span.moodchip', [
              el(`span.meter-dot.${MOOD_TONE[person.mood] || 'unknown'}`),
              `Usually ${person.mood}`,
            ]),
            el('span.hint', `${person.conversationCount} threads`),
            el('span.hint', ['last seen ', time(person.lastSeenAt)]),
          ]),
        ]),
        el('div.person-right', [
          el('span.person-reach', compact(person.followerCount)),
          el('span.hint', 'followers'),
          person.unanswered > 0
            ? el('span.person-waiting', `${person.unanswered} unanswered`)
            : null,
        ].filter(Boolean)),
      ]));
    }
  });

/* A word as well as a colour, every time: a column read by hue alone is a
 * column some people cannot read. */
export function standingBadge(standing) {
  const found = STANDINGS.find((s) => s.key === standing);
  if (!found || !found.key) return null;
  return badge(found.label.replace(/s$/, ''), found.tone);
}
