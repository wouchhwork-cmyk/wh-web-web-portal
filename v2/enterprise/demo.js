/* Empty on purpose. The link works and the booking form has somewhere to go. */
import { el } from '/shared/ui.js';
import { renderStubPage } from '/shared/site.js';
import { usingFixtures } from '/shared/data/index.js';

renderStubPage({
  title: 'Book a free demo',
  lead: 'A walkthrough of the product with somebody who built it.',
});

if (usingFixtures) document.body.append(el('div.fixture-flag', 'Dummy data'));
