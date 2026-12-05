/**
 * One post.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE SOURCE LIST IS THE POINT, NOT A FOOTER.
 *
 * Every argument on this blog rests on a number somebody else published, and
 * in this industry almost all of those numbers come from vendors whose
 * research happens to favour what they sell. We are a vendor too.
 *
 * So the sources are rendered as a proper section with a CAVEAT on each entry
 * — "this was published by a company selling AI chat", "these are comparison
 * blogs that contradict each other" — rather than as a row of links nobody
 * clicks. A reader who already suspected the figures were self-serving is
 * disarmed by being told first, and one who did not now knows how much weight
 * to put on each claim. Either way they trust the next post more.
 *
 * It is also the only honest way to cite this evidence base, which is thin.
 */
import { el, mount } from '/shared/ui.js';
import { siteTopBar, siteFooter } from '/shared/site.js';
import { POSTS, sourcesFor } from '/shared/data/posts.js';
import { usingFixtures } from '/shared/data/index.js';

document.documentElement.dataset.portal = 'enterprise';

const slug = new URL(location.href).searchParams.get('p');
const post = POSTS.find((p) => p.slug === slug);

if (!post) {
  document.title = 'Not found · Wouchh';
  mount(document.body, [
    siteTopBar(),
    el('article.legal', el('div.wrap', [
      el('h1', 'No such post'),
      el('p.lead', 'That link does not point at anything we have written.'),
      el('p', { style: 'margin-top:20px' },
        el('a.btn.line', { href: '/blog.html', text: '← Everything we have written' })),
    ])),
    siteFooter(),
  ]);
} else {
  document.title = `${post.title} · Wouchh`;
  const sources = sourcesFor(post);
  const others = POSTS.filter((p) => p.slug !== post.slug)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 2);

  mount(document.body, [
    siteTopBar(),

    el('article.legal.post', el('div.wrap', [
      el('p.backlink', el('a', { href: '/blog.html' }, '← Writing')),
      el('p.eyebrow', post.tag),
      el('h1', post.title),
      el('p.lead', post.dek),
      el('p.postmeta', `${day(post.publishedAt)} · ${post.minutes} min read · ${post.author}`),

      ...post.body.map(block),

      sources.length
        ? el('section.sources', [
            el('h2', 'Where this came from'),
            el('p.hint', 'Including what is weak about each one. This industry has very little '
              + 'independent research, and most of what exists was published by somebody selling a '
              + 'remedy — ourselves included.'),
            el('ol', sources.map((s) => el('li', [
              el('strong', s.name),
              el('span.source-note', s.note),
              /* The caveat is not small print. It is set apart and in the
               * same size as the claim it qualifies, because a caveat
               * rendered as a whisper is a caveat written for the lawyers
               * rather than for the reader. */
              s.caveat ? el('span.source-caveat', s.caveat) : null,
            ].filter(Boolean)))),
          ])
        : null,

      others.length
        ? el('section.morereading', [
            el('h2', 'More'),
            el('div.postlist', others.map((p) =>
              el('a.postcard', { href: `/blog-post.html?p=${p.slug}` }, [
                el('p.eyebrow', p.tag),
                el('h3', p.title),
                el('p', p.dek),
              ]))),
          ])
        : null,

      el('section.postcta', [
        el('h2', 'See it on your own account'),
        el('p', 'The Eye reads everything that arrives, sorts it by what it costs to miss, and '
          + 'leaves the writing to your team. The Keyring — permissions and the activity log — '
          + 'is free with it.'),
        el('div.row', { style: 'gap:10px' }, [
          el('a.btn.solid', { href: '/demo.html', text: 'Book a free demo' }),
          el('a.btn.line', { href: '/products.html', text: 'What it does' }),
        ]),
      ]),
    ].filter(Boolean))),

    siteFooter(),
  ]);
}

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));

/**
 * One body block. The vocabulary is deliberately tiny — five shapes, and no
 * raw HTML anywhere, so a post can never carry markup that breaks the page
 * or styling that drifts from the rest of the site.
 */
function block(parts) {
  const [kind, a, b, c] = parts;
  if (kind === 'h2') return el('h2', a);
  if (kind === 'quote') {
    return el('blockquote.pull', [el('p', a), b ? el('cite', b) : null].filter(Boolean));
  }
  if (kind === 'stat') {
    return el('div.postfigure', [
      el('strong', a),
      el('span.postfigure-k', b),
      c ? el('span.postfigure-why', c) : null,
    ].filter(Boolean));
  }
  if (kind === 'list') return el('ul.postlist-plain', a.map((item) => el('li', item)));
  return el('p', a);
}

function day(iso) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}
