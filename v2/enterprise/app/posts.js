import { page } from '/shared/page.js';
import { data } from '/shared/data/index.js';
import { el, mount, card, table, badge, time, loading, count } from '/shared/ui.js';

page({ portal: 'enterprise', title: 'Posts', subtitle: 'What you have published, and what it attracted.' }, async ({ host }) => {
  await loading(host, () => data.posts.list({}), (result) => {
    mount(host, card(null, null, table(
      [
        { head: 'Caption', cell: (p) => p.caption || el('span', { text: 'No caption', style: 'color:var(--ink-faint)' }) },
        { head: 'Platform', cell: (p) => badge(p.platform) },
        /* Null, not 0: the platform sometimes refuses a count, and claiming
           zero likes when we simply were not told is a lie a screen can avoid. */
        { head: 'Comments', class: 'num', cell: (p) => count(p.commentCount) },
        { head: 'Likes', class: 'num', cell: (p) => count(p.likeCount) },
        { head: 'Published', cell: (p) => time(p.publishedAt) },
        { head: '', cell: (p) => (p.permalink ? el('a', { href: p.permalink, target: '_blank', rel: 'noopener', text: 'Open' }) : '—') },
      ],
      result.items,
      { empty: 'Nothing published yet.' },
    )));
  });
});
