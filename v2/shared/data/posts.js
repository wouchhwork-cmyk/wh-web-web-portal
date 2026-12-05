/**
 * The blog.
 *
 * POSTS ARE DATA, NOT PAGES. One renderer, one list — so publishing is adding
 * an object rather than copying an HTML file and forgetting to update the
 * index. In a real build these would be pre-rendered to static files for the
 * sake of search engines; in a prototype with no build step, this is the
 * honest version of the same thing.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * WHY EVERY POST CARRIES ITS SOURCES, INCLUDING THE WEAK ONES
 *
 * Every one of these arguments rests on somebody else's number, and this is
 * an industry where almost all of those numbers come from vendors publishing
 * research that happens to favour what they sell. We are a vendor too. The
 * only thing that distinguishes a cited claim from marketing is whether the
 * reader can go and check it and whether we told them where it is weak — so
 * `sources` carries a `caveat` field, it is printed on the page, and the
 * figures we could NOT stand behind are named in the posts rather than
 * quietly dropped.
 *
 * A post that admits its best statistic came from a company selling the cure
 * is more persuasive than one that does not, not less. The reader already
 * suspected it.
 */

const SOURCES = {
  sproutIndex: {
    name: 'Sprout Social Index and benchmark data, 2025',
    note: 'Reply rates and message volume per account.',
    caveat: 'Read via a secondary write-up rather than the original report.',
  },
  emplifi: {
    name: 'Emplifi consumer research, 2025 and 2026',
    note: 'Response-time expectations and purchase intent.',
    caveat: 'Emplifi sells engagement software. Its research favours engagement software.',
  },
  vardast: {
    name: 'Vardast — analysis of 6.7 million Instagram direct messages',
    note: 'Reply times, and what people had asked before they stopped replying.',
    caveat: 'Published by a company selling AI chat. The ranked list of questions is plausible; the framing is not neutral.',
  },
  meta: {
    name: 'Meta Graph API — messaging windows and private replies',
    note: 'The 24-hour messaging window and the one-per-comment private reply rule.',
    caveat: 'Gathered from developer write-ups. The windows agree across every source; the error codes and rate limits do not. Check Meta’s own documentation before you build on them.',
  },
  silab: {
    name: 'The SI Lab — why social listening initiatives fall short',
    note: 'On tools that surface findings and then say nothing further.',
    caveat: 'Written by a consultancy selling an alternative approach.',
  },
  brandInnovators: {
    name: 'Brand Innovators — the deafening of social listening',
    note: 'On reports nobody reads.',
    caveat: 'Industry commentary, not research.',
  },
  mordor: {
    name: 'Mordor Intelligence — social media management software market',
    note: 'Market size and growth rate.',
    caveat: 'Estimates for the same year range from $4.8B to $43.1B across firms. Scope definitions differ.',
  },
  metaRoles: {
    name: 'Meta Business Suite — asset permissions and Page roles',
    note: 'How access to an Instagram account is actually granted, and at what granularity.',
    caveat: 'Assembled from agency setup guides rather than Meta’s own help centre. Permission names change; check before relying on one.',
  },
  rogue: {
    name: 'Reported incidents — Summit Downtown (2025) and RadioShack',
    note: 'What happens when access outlives employment.',
    caveat: 'Press and legal-blog write-ups. The RadioShack case was disputed at the time.',
  },
  vendorRbac: {
    name: 'Vendor comparisons — Sprout Social, Hootsuite, Sprinklr access models',
    note: 'Fixed versus custom roles, approval tiers, and audit-log depth.',
    caveat: 'Affiliate-style comparison blogs that contradict each other in places. Treat the prices and tier names as indicative and confirm with the vendor.',
  },
  finra: {
    name: 'FINRA — Regulatory Notices 10-06 and 11-39, and the communications rules guide',
    note: 'Retention and approval obligations for social media in financial services.',
    caveat: 'Primary sources, but written in 2010–2011. Nothing in them was found to require naming the individual who posted — see the post.',
  },
  canada: {
    name: 'Government of Canada — running social media without ruining your life',
    note: 'On what answering a brand’s messages does to the person doing it.',
    caveat: 'Qualitative, from government communications rather than brand teams.',
  },
};

export const POSTS = [
  {
    slug: 'seven-per-cent',
    title: 'You answer seven per cent of your messages',
    dek: 'And that number is going down, not up — in an industry that has never had more software.',
    publishedAt: '2026-11-18',
    author: 'Wouchh',
    minutes: 4,
    tag: 'The problem',
    body: [
      ['p', 'Here is the number that should have ended this industry’s complacency, and did not. Brands reply to roughly seven per cent of the messages and comments they receive each day. The year before, it was eight.'],
      ['p', 'Meanwhile the volume went the other way: the average brand account went from thirteen inbound Instagram messages a day to eighteen.'],
      ['stat', '7%', 'of what arrives gets an answer', 'Down from 8% the year before, while volume per account rose by nearly 40%.'],
      ['p', 'Put those together and you get the only honest description of the problem. The gap is not holding steady and it is not closing. It widens on its own, every quarter, at every brand, with every one of the major engagement tools already bought and deployed.'],
      ['h2', 'It stopped being a service problem'],
      ['p', 'For years you could treat this as hygiene. Answer when you can, apologise when you cannot, and nobody buys less coffee over it. That is no longer what the evidence says.'],
      ['p', 'Seventy-three per cent of people say that if a brand does not respond to them on social, they will buy from a competitor. And the share who say they are more likely to buy from a brand that IS responsive went from fifty-eight per cent to eighty-six per cent in a single year.'],
      ['quote', 'A twenty-eight point move in twelve months.', 'That is not a trend. That is a change in what people think a brand is for.'],
      ['p', 'Responsiveness crossed over from being a courtesy to being a purchase driver, and it did it inside one year. Most of the software in this category was designed before it happened.'],
      ['h2', 'Why more inbox does not fix it'],
      ['p', 'The instinct is to buy a faster inbox. More seats, better filters, a unified view. It does not work, and the arithmetic says why: if three thousand things arrive and your team can read three hundred, no amount of speed closes that. You are not slow. You are outnumbered.'],
      ['p', 'Which means the only question that matters is not how fast you answer. It is WHICH three hundred you read.'],
      ['p', 'Answered at random — or worse, answered newest-first, which is what every inbox does by default — you will spend your week on the people who happened to message most recently. Some of them have forty followers. One of them had four hundred thousand and a collaboration budget, and they are now eleven screens down.'],
      ['h2', 'What we built instead'],
      ['p', 'The Eye does not try to help you answer three thousand messages. It reads all of them, groups them by what they are actually about, and puts the ones that cost the most to miss at the top — ordered by the reach of the person waiting, not by the clock.'],
      ['p', 'Your team still writes every word. Nothing here replies to anybody on your behalf. The work it removes is the reading, which is the part nobody was ever going to finish.'],
      ['p', 'Seven per cent is not a staffing problem. It is a sorting problem that everybody has been treating as a staffing problem.'],
    ],
    sources: ['sproutIndex', 'emplifi', 'mordor'],
  },

  {
    slug: 'the-reply-window',
    title: 'Instagram closes the door after 24 hours. Nobody tells your team.',
    dek: 'The deadline that is already in your inbox, already costing you conversations, and that no tool puts on the screen.',
    publishedAt: '2026-11-27',
    author: 'Wouchh',
    minutes: 5,
    tag: 'The thing nobody mentions',
    body: [
      ['p', 'Most people who manage a brand’s Instagram do not know this, and it is the single most expensive thing they do not know.'],
      ['p', 'You cannot reply to a direct message whenever you feel like it. Meta gives you twenty-four hours from the customer’s last message. After that the platform stops accepting your reply. Not deprioritises it — refuses it.'],
      ['stat', '24 hours', 'to answer a direct message', 'Measured from their last message, not from when you saw it. A human agent, tagged as one, gets seven days. A private reply to a comment is one per comment, and only within seven days — ever.'],
      ['h2', 'Read that next to the service number'],
      ['p', 'A third of people who message a brand expect an answer within the hour. And past twenty-four hours, the research says, you have probably lost them.'],
      ['p', 'Twenty-four hours is also exactly when the reply box closes.'],
      ['quote', 'The service deadline and the technical deadline are the same deadline.', 'Which is the most useful coincidence in this entire category, and nobody is using it.'],
      ['h2', 'What your dashboard is actually telling you'],
      ['p', 'Open any engagement tool and find the line that says something like “longest wait: 31 hours”. Everyone has that metric. Everyone reads it as a service-quality statistic — we are a bit behind, we should catch up.'],
      ['p', 'It is not. It is a thread that can no longer be answered. The conversation is over, the person was never told, and your tool reported it as a number in a grey box next to four other numbers.'],
      ['p', 'That is not a reporting failure. It is the difference between a queue and a deadline, and it changes what the screen is for.'],
      ['h2', 'A queue produces guilt. A deadline produces a habit.'],
      ['p', 'Being told that four million followers are waiting on you is true, and you will ignore it, because it was true yesterday and it will be true tomorrow and there is nothing in it that says what to do first.'],
      ['p', 'Being told that one-point-two million of them become unreachable by six o’clock is a different sentence entirely. It has an hour in it. You can act on it, and you can finish.'],
      ['p', 'So that is the first thing on our first screen. Not the size of the backlog — the part of it that is about to expire, who it belongs to, and how long is left. The threads already past the window are shown too, separately and honestly, because pretending they are still work is how a queue becomes a graveyard.'],
      ['h2', 'We did not invent any of this'],
      ['p', 'The window is Meta’s. It has been there the whole time, it applies to every tool in this market equally, and the only thing we have done is put it where somebody can see it.'],
      ['p', 'Which rather raises the question of why nobody else has.'],
    ],
    sources: ['meta', 'emplifi', 'sproutIndex'],
  },

  {
    slug: 'one-unanswered-question',
    title: 'Most people who go quiet asked one question first',
    dek: 'Usually about price. Then shipping, then whether it is back in stock. None of them are hard.',
    publishedAt: '2026-12-04',
    author: 'Wouchh',
    minutes: 4,
    tag: 'The finding',
    body: [
      ['p', 'Somebody looked at six point seven million Instagram direct messages to work out what happens just before a conversation dies. The answer is duller and more useful than anybody expected.'],
      ['p', 'Around sixty per cent of the conversations that went quiet went quiet immediately after one unanswered question. Not a complaint. Not an argument. A question.'],
      ['stat', '~60%', 'of drop-offs ended on a single unanswered question', 'Most often: what does it cost. Then product details, then shipping, then availability.'],
      ['h2', 'Look at that list again'],
      ['p', 'Price. Details. Shipping. Stock. There is not one judgement call in it. Every single one is a fact that somebody at the company already knows and has never written down in a form the person answering messages can reach in four seconds.'],
      ['p', 'Which means this is not a hiring problem or a training problem or an AI problem. It is a problem with a twenty-minute solution that nobody has got round to, because nobody has ever been shown the list.'],
      ['h2', 'Every tool counts the wrong half'],
      ['p', 'Open any engagement platform and you will find replies sent, response time, resolution rate, sentiment. All of it describes the conversations you had.'],
      ['p', 'Nothing in this category counts what you were asked and did not answer. That is the half with the money in it, and it is invisible in every product we looked at — including, until recently, ours.'],
      ['quote', 'A product that only reports what you did is a product that can never tell you what you missed.', ''],
      ['h2', 'What it looks like when you do count it'],
      ['p', 'We built the screen. It groups every unanswered question by what was being asked, counts them, and ranks them by the combined following of the people who asked — because two hundred people asking your price is a different problem from two hundred people asking your opening hours, and the follower column tells you which.'],
      ['p', 'The most interesting row is almost always the smallest one. On the account we use for demonstrations, “who handles partnerships” has been asked thirty-one times. It is the lowest count on the list by a distance. Those thirty-one people have three point one million followers between them, and the oldest of them has been waiting two days.'],
      ['p', 'Thirty-one is not an inbox problem. It is a pipeline nobody built.'],
      ['h2', 'Then it tells you the fix'],
      ['p', 'Each row carries the answer, if one has been written, or a link to write it. Once it exists, your team sends it in one click and the row stops growing.'],
      ['p', 'That is the whole feature. It is not clever. It is just the half of the data that everybody throws away.'],
    ],
    sources: ['vardast', 'sproutIndex'],
  },

  {
    slug: 'why-listening-tools-get-cancelled',
    title: 'Why social listening tools get cancelled',
    dek: 'Not because they are wrong. Because after a month they have nothing left to say.',
    publishedAt: '2026-12-06',
    author: 'Wouchh',
    minutes: 5,
    tag: 'The post-mortem',
    body: [
      ['p', 'There is a pattern to how software in this category dies, and it is remarkably consistent. It demos brilliantly. It gets opened every day for a fortnight, weekly for a month, and then never again. At renewal somebody asks what it actually changed, and the room goes quiet.'],
      ['p', 'The industry has written its own post-mortem on this, repeatedly, and the diagnosis is never accuracy or coverage.'],
      ['quote', 'Even when meaningful observations do surface, social listening tools rarely provide guidance on what to do with the information.', 'The SI Lab'],
      ['p', 'Or, more bluntly, on what becomes of the output: reports that land in executive inboxes "unused and unwanted".'],
      ['h2', 'The failure is structural, not technical'],
      ['p', 'A tool that raises its hand and then has nothing further to say teaches people to stop looking at it. That is not a flaw in the detection. The detection can be perfect. It is that detection on its own is only ever half a product, and the industry has been shipping the half that demos.'],
      ['p', 'You can see it in the shape of these tools. Every one has a spike chart. Almost none has a record of what anybody did about a spike, or whether it worked.'],
      ['h2', 'So we built the other half'],
      ['p', 'In The Eye, a spike is not a notification. It is a small case file. You write down what was done about it — one sentence, append-only, nobody can edit it later — and when you close it, you have to say whether it worked.'],
      ['p', 'The payoff is a line nobody else in this market can print: the count when it opened, the count now, and a person’s name against the judgement of whether those two numbers had anything to do with each other.'],
      ['stat', '61 → 13', 'delivery complaints, before and after', 'Chased the courier, wrote one reply and used it on 38 threads, posted a note on the grid. Three actions, recorded as they happened, by the people who did them.'],
      ['p', 'The numbers are measured. The verdict is a person’s. We keep both, because the numbers say what changed and only a person can say whether that was them — and a tool that claims the credit automatically is a tool nobody will trust twice.'],
      ['h2', 'It is also the renewal conversation'],
      ['p', 'When somebody asks at renewal what this changed, the honest answer should not require anybody to go and reconstruct it from memory and a spreadsheet. It should be a screen, with dates on it, written by the people who did the work.'],
      ['p', 'That is a less exciting feature than anything on the front of this website. It is the one we would keep if we had to drop the rest.'],
      ['h2', 'A note on the people doing this job'],
      ['p', 'One thing the research is clear about and the software is silent on: the person answering a brand’s messages absorbs a steady flow of hostility on that brand’s behalf, and cannot switch it off because it is their job.'],
      ['p', 'Abuse in The Eye is its own lane, behind its own door, with the text held back until somebody actually asks to see it — so that nobody is ambushed by it on the way to a collaboration offer. And it comes with the means to end it: hide, delete, block, report. Showing somebody a fire and no extinguisher is not a feature.'],
    ],
    sources: ['silab', 'brandInnovators', 'canada'],
  },

  {
    slug: 'answer-dms-without-posting',
    title: 'Letting somebody answer your DMs should not let them post',
    dek: 'On Instagram it does. Access to a brand account is one switch, and everybody who answers a message has to be given all of it.',
    publishedAt: '2026-12-06',
    author: 'Wouchh',
    minutes: 6,
    tag: 'Access',
    body: [
      ['p', 'A brand’s social team is not one person. There is an agency, two or three community managers, somebody in each region, a support colleague who picks up the hard ones, and whoever is covering the weekend. Nine people is ordinary. Thirty is not unusual.'],
      ['p', 'Now ask how any of them answers a direct message. There is exactly one answer: they are given the account.'],
      ['h2', 'The account is all of it'],
      ['p', 'This is the part that gets waved past. Being signed in to a brand’s Instagram is not a reading seat. Whoever is in can publish a post and delete one. They can read every private message the brand has ever received. They can reply as the brand to anybody. They can rewrite the bio, change the linked website, and remove the person who let them in.'],
      ['p', 'So the weekend cover who was brought in to answer DMs holds, for as long as they hold it, the ability to post to your entire following. Nobody intended that. There was no smaller thing to give them.'],
      ['h2', 'Instagram has no roles of its own'],
      ['p', 'There is no permissions screen inside Instagram. Access flows in from the linked Facebook Page and from Meta Business Suite — anyone granted a role there picks up the corresponding rights on the Instagram account attached to it.'],
      ['p', 'Meta does better than nothing. Permissions are per asset, and the Instagram asset splits into separate tasks for Content and for Messages, which is why a colleague can sometimes post but not answer DMs.'],
      ['p', 'Below that, it stops. Messages is one key. You cannot give somebody the comments and not the private messages. You cannot give the agency the product questions and keep the partnership offers. You cannot say “this contractor handles complaints for three weeks and sees nothing else”.'],
      ['quote', '“DMs only” is not a policy these teams forgot to set. It is a sentence the platform cannot express.', 'Which is why every piece of advice about this is about remembering, rather than about preventing.'],
      ['p', 'And so teams do the only thing left open to them. They share the login, and they hope.'],
      ['h2', 'The day it does not'],
      ['p', 'In 2025 a fired part-time social media manager in New Jersey kept posting from a nonprofit’s TikTok account, because nobody had removed his access. He posted videos mocking the town, locked everyone else out, and the organisation eventually deleted the account outright. RadioShack once had a profane post appear on its Facebook page, attributed at the time to a former employee who still held the business account.'],
      ['p', 'These are not sophisticated attacks. Nobody was hacked. In both cases the access simply outlived the employment, which is the single most ordinary failure in this entire field.'],
      ['h2', 'And then you find out what the remedy is'],
      ['p', 'Here is the part that surprises people. If a former employee keeps control of your brand’s account, the recommended first step is to write to them and ask for it back. Meta expects you to try that before it will step in. If that does not work, the advice is to have a lawyer write to them instead.'],
      ['p', 'That is the recovery procedure for your company’s public voice: ask nicely, then escalate to a solicitor.'],
      ['p', 'If the account was originally created by that person, removing them at the portfolio level is not even enough — the login email and password on the account itself have to be changed too, assuming you can still get in to change them.'],
      ['h2', 'All the good advice is a thing somebody has to remember'],
      ['p', 'Read any guide to doing this properly and you will find the same list. Never have a single admin. Give posting-only staff a lower role. Review who has access every six months. Remove people on their last day. Change the passwords — not just the platform ones, but the scheduling tool as well.'],
      ['p', 'Every item on that list is a manual process that depends on a human remembering, during the week somebody is leaving and everything else is on fire. That is not a security model. It is a hope.'],
      ['h2', 'What the software industry charges to fix it'],
      ['p', 'You would expect the tools to solve this, and at the top of the market they do. Sprinklr is described as offering granular roles and an append-only audit trail; it is also an enterprise product reported at around fifty thousand pounds a year.'],
      ['p', 'Below that it thins out quickly. Sprout Social is reported to have five fixed roles — Owner, Admin, Manager, Member, Reporting Only — with no custom roles at all; you can limit which profiles somebody reaches, but not what they may do once there. Hootsuite gates full approval workflows behind its top tier. Both have their activity history described as basic.'],
      ['stat', '~£50k/year', 'what granular roles and a real audit trail currently cost', 'At the enterprise tier. Below it: five fixed roles, no custom permissions, and a basic activity list.'],
      ['p', 'So the honest summary of the market is that proper access control for your own social accounts exists, and it is priced as a feature for companies with a procurement department.'],
      ['h2', 'We give it away'],
      ['p', 'The Keyring is our permissions and audit layer, and it is free with The Eye. Not a trial and not a tier. Three reasons, in the order they actually matter:'],
      ['list', [
        'It costs us nothing. It is not a module we bolted on, it is how the product is built. Charging for it would be charging you for our own architecture.',
        'It answers the objection that stops the sale. The reason a brand will not connect its account is that there has never been a way to let somebody answer a message without also letting them publish. Answering that for free is cheaper than answering it in a procurement call.',
        'Everyone else charges per seat — roughly $79 to $399 a head, per month. So brands ration logins, and the person who most needs to read a thread is the one without an account. We charge for the reading, not the readers.',
      ]],
      ['h2', 'What it actually does'],
      ['p', 'A key opens one surface. Direct messages, comments and mentions are separate, and so are reading and replying. The weekend cover from the top of this piece gets a key that answers DMs: they cannot publish a post, cannot delete one, cannot see the comment threads, cannot touch the profile. That is the sentence the platform cannot say, said.'],
      ['p', 'Nobody on your team holds your Instagram password, including us. Replies go out on the connection’s own token, so there is no shared login to leak, to rotate, or to walk out of the building in somebody’s password manager — and removing somebody is a key, not a fire drill for everybody else.'],
      ['p', 'And every message carries a name. This is the half that disappears entirely under a shared login: Instagram records that the brand replied, never which of the nine people typed it, so after something goes wrong there is simply nothing to look at. Here the activity log holds who answered which DM, who replied to which comment, who hid one, who blocked an account, and who granted which key. It is append-only \u2014 nothing in it can be edited or deleted, by anybody, including us.'],
      ['p', 'Taking a key back is one click, it takes effect on the next request, and it disturbs nobody else.'],
      ['h2', 'One honest caveat about compliance'],
      ['p', 'If you work somewhere regulated you will have been told that an audit trail is mandatory. It is worth being precise about what the rules actually say, because vendors in this space are not always careful about it.'],
      ['p', 'FINRA’s requirements are about retention and approval: records of business communications kept for three years with the most recent two readily accessible, and a principal signing off static content before it goes up. Interactive content — posts, comments, direct messages — does not need pre-approval, but must be supervised and reviewed.'],
      ['p', 'We did not find a rule requiring you to record which individual sent each message. So we are not going to tell you that regulators demand the activity log.'],
      ['p', 'What we will say is that the first question anybody asks after something goes wrong is who said that, and if the answer is “one of about nine people, and we share the login”, the conversation after that is a long one. The log is for that conversation, not for a compliance checkbox.'],
    ],
    sources: ['metaRoles', 'rogue', 'vendorRbac', 'finra'],
  },
];

/** Resolve a post's source keys to the full entries, in listed order. */
export function sourcesFor(post) {
  return (post.sources || []).map((key) => SOURCES[key]).filter(Boolean);
}

export const ALL_SOURCES = SOURCES;
