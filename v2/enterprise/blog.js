/**
 * The blog index.
 *
 * Reverse chronological and nothing else — no categories, no search, no
 * pagination. Five posts do not need a taxonomy, and a filter bar over five
 * items is a confession that there is nothing worth reading in particular.
 */
import { el, mount } from '/shared/ui.js';
import { siteTopBar, siteFooter } from '/shared/site.js';
import { POSTS } from '/shared/data/posts.js';
import { usingFixtures } from '/shared/data/index.js';

document.documentElement.dataset.portal = 'enterprise';
document.title = 'Writing · Wouchh';

const byNewest = [...POSTS].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
const [lead, ...rest] = byNewest;

mount(document.body, [
  siteTopBar(),

  el('section.plainband', [
    el('div.wrap', [
      el('p.eyebrow', 'Writing'),
      el('h1', { style: 'font-size:38px;margin:0 0 10px;letter-spacing:-0.02em' },
        'What we found out, and where we got it'),
      el('p', { style: 'max-width:62ch;margin:0;line-height:1.7;color:var(--ink-soft)' },
        'Most numbers in this industry come from companies selling something, and we are one of '
        + 'them. So every post here lists its sources, including the ones we think are weak. '
        + 'Where we could not stand a figure up, we say so instead of using it.'),
    ]),
  ]),

  el('section.band', [
    el('div.wrap', [
      /* The newest post gets the large card. Not because it is better, but
       * because an index of five identical cards gives the eye nowhere to
       * start and everybody reads the first one anyway. */
      el('a.postlead', { href: `/blog-post.html?p=${lead.slug}` }, [
        el('p.eyebrow', lead.tag),
        el('h2', lead.title),
        el('p.postlead-dek', lead.dek),
        el('p.postmeta', `${day(lead.publishedAt)} · ${lead.minutes} min read`),
      ]),

      el('div.postlist', rest.map((post) =>
        el('a.postcard', { href: `/blog-post.html?p=${post.slug}` }, [
          el('p.eyebrow', post.tag),
          el('h3', post.title),
          el('p', post.dek),
          el('p.postmeta', `${day(post.publishedAt)} · ${post.minutes} min read`),
        ]))),
    ]),
  ]),

  siteFooter(),
]);

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));

function day(iso) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}
