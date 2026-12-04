/* Empty on purpose. The link works and the content has somewhere to go. */
import { el } from '/shared/ui.js';
import { renderStubPage } from '/shared/site.js';
import { usingFixtures } from '/shared/data/index.js';

renderStubPage({
  title: 'Contact',
  lead: 'How to reach us.',
});

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
