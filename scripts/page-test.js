#!/usr/bin/env node
// The page's render functions against fixtures: what the owner sees for
// a state view, a body view, the inbox and the settings. Run: node
// scripts/page-test.js. Exits 1 on the first failed assertion.
'use strict';
process.env.TZ = 'UTC'; // the fixed stamps below are what a reader in UTC sees
const assert = require('assert');
const path = require('path');
const render = require(path.join(__dirname, '..', 'code', 'nex', 'orrery', 'orrery.js'));

const state = {
  rev: 1789600000000, at: '2026-09-17T00:00:00Z', me: 'person/me',
  bodies: [
    { id: 'person/me', kind: 'person', name: 'me', aliases: [], ship: '~wex', attrs: { status: { value: 'home', at: '2026-09-16T22:00:00Z', by: 'talon', source: { kind: 'talon-dm', id: 'm1' }, obs: '1-a' } }, involved: ['situation/2026-09-16-breakdown'] },
    { id: 'thing/subaru', kind: 'thing', name: 'the <b>Subaru</b>', aliases: ['the car'], ship: null, attrs: {}, involved: [] },
    { id: 'situation/2026-09-16-breakdown', kind: 'situation', name: 'breakdown', aliases: [], ship: null, attrs: {}, involved: [] },
    { id: 'situation/2026-09-20-dinner', kind: 'situation', name: 'Dinner at eight', aliases: [], ship: null, attrs: { started: { value: '2099-09-20T23:00:00Z', at: '2026-09-17T00:00:00Z', by: 'talon', source: { kind: 'talon-dm', id: 'm9' }, obs: '3-c' } }, involved: [] },
    { id: 'situation/2026-09-01-preop', kind: 'situation', name: 'PreOp appointment', aliases: [], ship: null, attrs: { status: { value: 'closed', at: '2026-09-01T14:00:00Z', by: 'reconcile', source: { kind: 'reconcile', id: 'r' }, obs: '2-b' } }, involved: [] },
  ],
  situations: ['situation/2026-09-16-breakdown', 'situation/2026-09-20-dinner'],
  actions: [{ id: 'a1', kind: 'task', title: 'Call the shop', status: 'approved', proposed: '2026-09-17T02:10:00Z', by: 'mcp', about: ['thing/subaru'], history: [] }],
  schema: { kinds: {} },
};
const view = {
  id: 'thing/subaru', kind: 'thing', name: 'the Subaru', aliases: ['the car'], ship: null,
  attrs: { location: { value: { ref: 'place/johns-machine-shop' }, at: '2026-09-17T02:10:00Z', until: null, conf: 90, source: { kind: 'talon-dm', id: 'm3' }, by: 'talon', obs: '3-c' } },
  involved: ['situation/2026-09-16-breakdown'],
  actions: [{ id: 'a1', kind: 'task', title: 'Call the shop', status: 'approved', proposed: '2026-09-17T02:10:00Z', by: 'mcp', about: ['thing/subaru'], history: [] }],
  observations: [
    { id: '3-c', attr: 'location', value: { ref: 'place/johns-machine-shop' }, at: '2026-09-17T02:10:00Z', until: null, conf: 90, source: { kind: 'talon-dm', id: 'm3' }, by: 'talon', seen: '2026-09-17T02:10:05Z', status: 'live', retracted: false, note: '' },
    { id: '2-b', attr: 'location', value: 'Route 9', at: '2026-09-16T22:00:00Z', until: null, conf: 90, source: { kind: 'talon-dm', id: 'm1' }, by: 'talon', seen: '2026-09-16T22:00:05Z', status: 'superseded', retracted: false, note: '' },
    { id: '1-a', attr: 'status', value: 'broken down', at: '2026-09-16T22:00:00Z', until: null, conf: 90, source: { kind: 'talon-dm', id: 'm1' }, by: 'talon', seen: '2026-09-16T22:00:05Z', status: 'retracted', retracted: true, note: 'wrong car' },
  ],
};
const inbox = [
  { id: 'p1', kind: 'message', title: 'Tell Sarah the car is at the shop', status: 'proposed', proposed: '2026-09-17T02:11:00Z', by: 'mcp', about: ['person/sarah'], history: [] },
  { id: 'a1', kind: 'task', title: 'Call the shop', status: 'approved', proposed: '2026-09-17T02:10:00Z', by: 'mcp', about: ['thing/subaru'], history: [] },
  { id: 'c1', kind: 'message', title: 'Tell John the car is ready', status: 'claimed', proposed: '2026-09-17T02:12:00Z', by: 'mcp', about: [], history: [
    { at: '2026-09-17T02:12:00Z', status: 'proposed', by: 'mcp' },
    { at: '2026-09-17T02:13:00Z', status: 'approved', by: 'user' },
    { at: '2026-09-17T02:14:00Z', status: 'claimed', by: 'telegram' },
  ] },
];

let n = 0;
const T = render.fmtTime;
const TW = render.when;
function ok(label, cond, detail) { n += 1; assert.ok(cond, label + (detail === undefined ? '' : '   ' + JSON.stringify(detail))); console.log('  ok   ' + label); }
// every Settings tab in one string, from the parts the route answers with
const settingsHtml = (schema, policy, generator, generator_last, reconcile_last, telegram, telegram_last, exec_last, chat, chat_last, dms, channels, calendar_last, mail, mail_last, brief_last, read, read_last, reasons, tally, corrections, travel, travel_last, w) => {
  w = w || {};
  const d = { schema, policy, generator, generator_last, reconcile_last, telegram, telegram_last, exec_last, chat, chat_last, chat_lists: { dms, channels }, calendar_last, mail, mail_last, brief_last, read, read_last, reasons, tally, corrections, travel, travel_last,
    review_last: w.review, health_days: w.healthDays, health_last: w.health, work_last: w.work, nudge_last: w.nudge, rhythm: w.rhythm, outdoors: w.outdoors, weather_last: w.weather, parks_last: w.parks, search: w.search, search_last: w.searchLast,
    armillary: w.armillary, browsing: w.browsing, browsing_last: w.browsingLast, browsing_interests: w.browsingInterests };
  return ['assistant', 'rules', 'readers', 'day', 'around', 'jobs', 'backup', 'advanced'].map((t) => render.settingsTab(t, d, w.owners)).join('');
};
const SETT = (d, owners) => ['assistant', 'rules', 'readers', 'day', 'around', 'jobs', 'backup', 'advanced'].map((t) => render.settingsTab(t, d, owners || null)).join('');
const bodyHtml = (v, st) => render.thingPage('', v, st);
const sharingHtml = (state, shares, loc, clients, policy, priv) => ['spheres', 'single', 'matches', 'location', 'ships', 'keys', 'pushes', 'private'].map((t) => render.sharingTab(t, { state, shares, loc, clients, policy, priv })).join('')
  + ['home', 'sail'].map((x) => ['people', 'now', 'leave'].map((t) => render.spherePage('sphere/' + x, t, state, shares, {})).join('')).join('');

const bodies = render.worldTab('graph', { state: state });
ok('the bodies view is a graph with a pane and a finder, the pane naming the colours', bodies.includes('<canvas id="graph"') && bodies.includes('id="graph-pane"') && bodies.includes('id="graph-find"') && bodies.includes('id="graph-past"') && bodies.includes('data-kind="situation"')
  && bodies.includes('class="legend"'));
const g = render.graphOf(state, false), gp = render.graphOf(state, true);
const tiny = render.graphOf({ bodies: [{ id: 'thing/x', kind: 'thing', name: 'x', attrs: { location: { value: { ref: 'place/y' } }, owners: [{ value: { ref: 'person/me' } }, { value: { ref: 'place/y' } }] }, involved: [] }, { id: 'place/y', kind: 'place', name: 'y', attrs: { things: [{ value: { ref: 'thing/x' } }] }, involved: [] }, { id: 'person/me', kind: 'person', name: 'me', attrs: {}, involved: [] }] }, false);
ok('every body is a node, each ref attribute an edge, an involvement an edge, and a pair with one attribute one edge',
  g.nodes.some(function (n) { return n.id === 'person/me'; }) && g.edges.some(function (e) { return e.attr === 'involved' && e.from === 'person/me' && e.to === 'situation/2026-09-16-breakdown'; })
  && tiny.edges.length === 4 && tiny.byId['thing/x'].degree === 4 && tiny.edges.filter(function (e) { return e.attr === 'location'; }).length === 1);
const fam = render.graphOf({ me: 'person/me', bodies: [
  { id: 'person/me', kind: 'person', name: 'me', attrs: {}, involved: [] },
  { id: 'person/lin', kind: 'person', name: 'Lin', attrs: { relationship: { value: 'son', at: '2026-09-01T00:00:00Z' } }, involved: [] },
  { id: 'thing/lamp', kind: 'thing', name: 'lamp', attrs: {}, involved: [] }] }, false);
ok('a person\'s relationship to the owner is a line labelled with it, from the owner',
  fam.edges.length === 1 && fam.edges[0].from === 'person/me' && fam.edges[0].to === 'person/lin' && fam.edges[0].attr === 'son');
ok('a body with no line is off the diagram but found by name', !fam.nodes.some(function (n) { return n.id === 'thing/lamp'; })
  && fam.all.some(function (n) { return n.id === 'thing/lamp'; }) && !!fam.byId['thing/lamp'] && fam.nodes.length === 2);
ok('a closed situation is off the graph until past is asked for', !g.byId['situation/2026-09-01-preop'] && !!gp.byId['situation/2026-09-01-preop']);
const me = g.byId['person/me'];
ok('the pane names a body, its attributes and its connections, escaped', me && render.nodePane(me, g).includes('href="#body/person/me"') && render.nodePane(g.byId['thing/subaru'], g).includes('&lt;b&gt;Subaru&lt;/b&gt;') && !render.nodePane(g.byId['thing/subaru'], g).includes('<b>Subaru</b>'));
ok('an edge pane names both ends and the attribute', g.edges.length > 0 && render.edgePane(g.edges[0], g).includes('data-pick="' + g.edges[0].from + '"') && render.edgePane(g.edges[0], g).includes(g.edges[0].attr));
ok('a situation phase comes from its times, not a stored guess', render.phase({ attrs: { status: { value: 'under way' }, starts: { value: '2026-12-05T19:00:00Z' }, ends: { value: '2026-12-05T20:00:00Z' } } }, '2026-09-18T12:00:00Z') === 'upcoming'
  && render.phase({ attrs: { starts: { value: '2026-09-18T11:00:00Z' }, ends: { value: '2026-09-18T13:00:00Z' } } }, '2026-09-18T12:00:00Z') === 'under way'
  && render.phase({ attrs: { starts: { value: '2026-09-18T11:00:00Z' }, ends: { value: '2026-09-18T11:30:00Z' } } }, '2026-09-18T12:00:00Z') === 'over'
  && render.phase({ attrs: { status: { value: 'closed' }, ends: { value: '2099-01-01T00:00:00Z' } } }, '2026-09-18T12:00:00Z') === 'closed'
  && render.phase({ attrs: {} }, '2026-09-18T12:00:00Z') === 'open');

const body = bodyHtml(view);
ok('the body view names the body', body.includes('the Subaru') && body.includes('thing/subaru'));
ok('a ref value is a link to that body', body.includes('href="#body/place/johns-machine-shop"'));
ok('the timeline shows every row with its status', body.includes('superseded') && body.includes('retracted') && body.includes('Route 9'));
ok('only a live row gets a retract button', (body.match(/data-retract="/g) || []).length === 1 && body.includes('data-retract="3-c"'));
ok('a source pointer is shown', body.includes('talon-dm') && body.includes('m3'));
ok('the retraction note is shown', body.includes('wrong car'));
ok('involved and actions are listed', body.includes('situation/2026-09-16-breakdown') && body.includes('Call the shop'));
const bodyWithState = bodyHtml(Object.assign({}, view, { involved: ['situation/2026-09-16-breakdown', 'situation/2026-09-20-dinner'] }), state);
ok('involved situations are named, with phase and start, soonest first',
  bodyWithState.includes('<b>Dinner at eight</b><div>Involved in, upcoming 20 Sep 2099 23:00</div>') && bodyWithState.includes('<b>breakdown</b><div>Involved in, open</div>')
  && bodyWithState.indexOf('<b>Dinner at eight</b>') < bodyWithState.indexOf('<b>breakdown</b>') && !bodyWithState.includes('</a>, <a'));
ok('without the state an involved situation is named by its id', body.includes('href="#body/situation/2026-09-16-breakdown"') && body.includes('<b>situation/2026-09-16-breakdown</b><div>Involved in</div>') && !body.includes('</a>, <a'));
const sitView = bodyHtml({ id: 'situation/2026-12-05-meeting', kind: 'situation', name: 'Parent meeting', aliases: [], ship: null, attrs: { starts: { value: '2099-12-05T19:00:00Z', at: '2026-09-18T00:00:00Z', by: 'talon', source: { kind: 'talon-dm', id: 'm1' }, obs: '9-a' }, ends: { value: '2099-12-05T20:00:00Z', at: '2026-09-18T00:00:00Z', by: 'talon', source: { kind: 'talon-dm', id: 'm1' }, obs: '9-b' } }, involved: [], actions: [], observations: [] });
ok('a situation view says upcoming with its schedule', sitView.includes('<span class="pill">Upcoming</span>') && sitView.includes('>starts</td>') && sitView.includes('>ends</td>') && !sitView.includes('ended '));

const inboxHtml = render.inbox(inbox) + render.inbox(inbox, null, undefined, "approved");
ok('a proposed action offers approve and dismiss', inboxHtml.includes('data-move="p1:approved"') && inboxHtml.includes('data-move="p1:dismissed"') && !inboxHtml.includes('data-move="p1:done"'));
ok('an approved action offers done, failed and dismiss', inboxHtml.includes('data-move="a1:done"') && inboxHtml.includes('data-move="a1:failed"') && inboxHtml.includes('data-move="a1:dismissed"') && !inboxHtml.includes('data-move="a1:approved"'));
ok('a claimed action names its claimant and offers only dismiss', inboxHtml.includes('claimed by telegram') && inboxHtml.includes('data-move="c1:dismissed"') && !inboxHtml.includes('data-move="c1:done"') && !inboxHtml.includes('data-move="c1:claimed"'));
ok('about ids link to bodies', inboxHtml.includes('href="#body/person/sarah"'));
ok('about names the body when the state is at hand, with the id on hover, and falls back to the id',
  render.inbox(inbox, state, undefined, 'approved').includes('<dt>About</dt><dd><a href="#body/thing/subaru" title="thing/subaru">the &lt;b&gt;Subaru&lt;/b&gt;</a>')
  && render.inbox(inbox, state).includes('<a href="#body/person/sarah" title="person/sarah">person/sarah</a>'));
ok('an empty inbox says so', render.inbox([]).includes('Nothing waiting'));
// late (version 110): a high one past its due is shown first and in red,
// with how late and a snooze; a normal one past its due, or a snoozed one,
// is not; only an open action with a due can be marked high
const NOW = Date.parse('2026-10-18T21:00:00Z');
const hiLate = { id: 'h1', kind: 'task', status: 'approved', title: 'Check in for DL 2627', proposed: '2026-10-13T18:21:33Z', by: 'http', due: '2026-10-17T23:05:00Z', about: [], payload: { priority: 'high', notes: 'Seats 31C' } };
const plainLate = Object.assign({}, hiLate, { id: 'n1', title: 'Plain late', payload: { notes: 'x' } });
const snoozed = Object.assign({}, hiLate, { id: 's1', title: 'Snoozed one', payload: { priority: 'high', snooze_until: '2026-10-18T22:00:00Z' } });
const undue = Object.assign({}, hiLate, { id: 'u1', title: 'No due', due: null, payload: {} });
const lateHtml = render.inbox([plainLate, hiLate, snoozed, undue], null, NOW, 'approved');
ok('a late high action leads the inbox in a Late card, with how late and a snooze',
  lateHtml.indexOf('<section class="card late amb"><header>') >= 0 && lateHtml.includes('<h2>Late</h2>') && lateHtml.indexOf('<h2>Late</h2>') < lateHtml.indexOf('<ul class="acts">')
  && lateHtml.includes('21 h 55 min ago') && lateHtml.includes('data-snooze="h1"'), lateHtml.slice(0, 600));
ok('its own row is red and says late by', /<li class="act late( off)?"/.test(lateHtml) && lateHtml.includes('late by 21 h 55 min'));
ok('a plain late action and a snoozed one are not late', !/data-snooze="(n1|s1)"/.test(lateHtml) && (lateHtml.match(/<li class="act late( off)?"/g) || []).length === 1);
ok('high is a badge, and the toggle unmarks it or marks a plain one', lateHtml.includes('<span class="pill r">high</span>')
  && lateHtml.includes('data-priority="h1" data-level="">Not high') && lateHtml.includes('data-priority="n1" data-level="high">Make high'));
ok('no due, no high toggle', !lateHtml.includes('data-priority="u1"'));
ok('priority and snooze are not shown again among the payload fields', !/<span class="muted">(priority|snooze_until)<\/span>/.test(lateHtml));
ok('nothing late, no Late card', !render.inbox([plainLate, snoozed], null, NOW, 'approved').includes('<h2>Late</h2>'));
// chat lists the reader held that are now empty are flagged (version 111)
const chatAt = (chat, seen) => settingsHtml({ kinds: {} }, {}, {}, {}, {}, {}, {}, {}, chat, { lists_seen: seen }, [], []);
ok('emptied chat lists are flagged with what they held', chatAt({ dms: [], channels: [] }, { dms: 2, channels: 1, at: '2026-10-10T00:00:00Z' })
  .includes('Your DM and channel lists are empty, but the read of '), chatAt({ dms: [], channels: [] }, { dms: 2, channels: 1, at: '2026-10-10T00:00:00Z' }).slice(0, 300));
ok('lists that hold something, or were never kept, are not flagged', !chatAt({ dms: ['~zod'], channels: [] }, { dms: 2, channels: 1 }).includes('lists are empty')
  && !chatAt({ dms: [], channels: [] }, {}).includes('lists are empty'));
// why it was proposed, in the proposer's words, ids named; not again among the payload's fields
const whyHtml = render.inbox([{ id: 'w1', kind: 'resolve', title: 'The massage is over', status: 'proposed', proposed: '2026-10-16T22:10:00Z', by: 'generator', about: ['thing/subaru'],
  payload: { situation: 'thing/subaru', outcome: 'done', why: 'thing/subaru ended at 21:00 on the calendar' }, history: [] }], state);
ok('an action says why it was proposed', whyHtml.includes('<dt>Why</dt><dd>the &lt;b&gt;Subaru&lt;/b&gt; ended at 21:00 on the calendar</dd>') && (whyHtml.split('<ul class="acts">')[1].match(/ended at 21:00/g) || []).length === 1);
ok('an action with no why has no why line', !inboxHtml.includes('<dt>Why</dt>'));
ok('a proposed action has a refine box and a button with its id', inboxHtml.includes('data-refine-text="p1" placeholder="Say what should be different">') && inboxHtml.includes('data-refine="p1">Rewrite</button>'));
ok('an approved or claimed action has no refine box', !inboxHtml.includes('data-refine="a1"') && !inboxHtml.includes('data-refine-text="a1"') && !inboxHtml.includes('data-refine="c1"'));
ok('the refine note is empty on render', inboxHtml.includes('<span class="hint" data-refine-note="p1"></span>'));
const kindsHtml = render.inbox([
  { id: 'n1', kind: 'note', title: 'A note', status: 'proposed', proposed: '2026-09-17T02:11:00Z', by: 'mcp', about: [], history: [] },
  { id: 'm1', kind: 'merge', title: 'Merge two', status: 'proposed', proposed: '2026-09-17T02:11:00Z', by: 'mcp', about: [], history: [] },
  { id: 't1', kind: 'task', title: 'A task', status: 'proposed', proposed: '2026-09-17T02:11:00Z', by: 'mcp', about: [], history: [] },
  { id: 'e1', kind: 'calendar', title: 'An event', status: 'proposed', proposed: '2026-09-17T02:11:00Z', by: 'mcp', about: [], history: [] },
]);
ok('only a proposed task, calendar event or message gets a refine box', kindsHtml.includes('data-refine="t1"') && kindsHtml.includes('data-refine="e1"') && !kindsHtml.includes('data-refine="n1"') && !kindsHtml.includes('data-refine="m1"') && kindsHtml.includes('data-move="n1:approved"'));

const settings = settingsHtml({ kinds: { person: { attrs: ['status'] } } }, { auto: ['task'], push: 'proposed', retention_days: 365, sensitive: ['health'] });
ok('the schema is editable JSON', settings.includes('id="schema"') && settings.includes('&quot;person&quot;'));
ok('the policy is editable JSON', settings.includes('id="policy"') && settings.includes('&quot;health&quot;'));

const keyRows = [
  { id: '2q2i2cl8', name: 'action generator', by: 'generator', scope: { kinds: ['person', 'situation'], actions: ['task', 'note'], write: false, sensitive: 'none' }, made: '2026-09-18T15:00:00Z', used: '2026-09-18T16:00:00Z' },
  { id: 'abc123', name: 'mail <b>reader</b>', by: 'mail', scope: { kinds: ['person'], actions: [], write: true, sensitive: 'write' }, made: '2026-09-17T10:00:00Z', used: null },
];
const keysHtml = render.keys(keyRows, { kinds: { person: {}, thing: {} }, actions: ['task', 'home'] });
ok('keys are a table of Name, Writes as, May, Last used, Ends, newest first, each with its id and when it was made', keysHtml.indexOf('action generator') < keysHtml.indexOf('mail &lt;b&gt;reader&lt;/b&gt;')
  && ['Name', 'Writes as', 'May', 'Last used', 'Ends'].every((c) => keysHtml.includes('<th scope="col">' + c + '</th>')) && keysHtml.includes('<span class="mono">generator</span>')
  && keysHtml.includes('Sees person, situation. Proposes task, note. Read only.') && keysHtml.includes('<td data-label="Last used">' + TW('2026-09-18T16:00:00Z') + '</td>')
  && keysHtml.includes('2q2i2cl8, made ' + T('2026-09-18T15:00:00Z')) && keysHtml.includes('<td data-label="Ends">Never</td>'));
ok('a key never used says never, a sensitive writer says so, a key that ends says when', keysHtml.includes('<span class="muted">never</span>') && keysHtml.includes('Sees person. Proposes nothing. Writes facts. Files sensitive facts.')
  && render.keys([{ id: 'k', name: 'n', by: 'b', scope: {}, expires: '2027-03-01T00:00:00Z' }], {}).includes('<td data-label="Ends">' + T('2027-03-01T00:00:00Z') + '</td>'));
ok('every key has a revoke button by id, named for the confirm', keysHtml.includes('data-revoke="2q2i2cl8" data-name="action generator"') && keysHtml.includes('data-revoke="abc123"'));
ok('the mint form offers the schema kinds, checked, and its action kinds, unchecked', keysHtml.includes('name="kinds" value="person" checked') && keysHtml.includes('name="kinds" value="thing" checked')
  && keysHtml.includes('name="actions" value="home">') && !keysHtml.includes('name="actions" value="message"'));
ok('the new key form has labelled fields, chips for what it may see and propose, and two switches', (() => { const h = keysHtml.slice(keysHtml.indexOf('id="mint"'));
  return ['name', 'by', 'expires_days'].every((n) => new RegExp('<label class="f">[^<]*<input class="i" name="' + n + '"').test(h)) && h.includes('What it may see') && h.includes('What it may propose')
    && h.includes('<label class="chip pick"><input type="checkbox" name="kinds" value="person" checked> People</label>') && h.includes('<label class="chip pick"><input type="checkbox" name="actions" value="task"> Tasks</label>')
    && /<input type="checkbox" role="switch" name="write">/.test(h) && /<input type="checkbox" role="switch" name="sensitive">/.test(h) && h.includes('data-mint="1"') && h.includes('Make the key'); })());
ok('the keys screen reads only the keys and the schema, as before', render.needs('sharing', 'keys').join() === '/clients,/schema');
ok('no token is shown unless one was just minted', !keysHtml.includes('id="token"'));
const mintedHtml = render.keys(keyRows, { kinds: {} }, { id: 'n3w', name: 'phone', by: 'talon', token: 'n3w.s3cr3t<x>' });
ok('a minted token is shown once, escaped, with copy and dismiss', mintedHtml.includes('<code id="token">n3w.s3cr3t&lt;x&gt;</code>') && mintedHtml.includes('data-copy="token"') && mintedHtml.includes('data-dismiss-token'));
ok('a minted token card sits above the table and is shown once', mintedHtml.indexOf('id="token"') < mintedHtml.indexOf('<th scope="col">Name</th>') && !render.keys(keyRows, { kinds: {} }, null).includes('n3w.s3cr3t'));
ok('every table has a head row and labels each cell with its column, for the stacked phone layout',
  body.includes('<table><thead><tr><th scope="col">Attribute</th>') && body.includes('<td data-label="Value"><a href="#body/place/johns-machine-shop"')
  && body.includes('<td data-label="From"><span class="sec"') && body.includes('data-retract="3-c"')
  && (body.match(/<td(?![^>]*data-label=)/g) || []).length === 0 && (keysHtml.match(/<td(?![^>]*data-label=)/g) || []).length === 0);
ok('an empty key list says so and the form falls back to the five action kinds', render.keys([], { kinds: {} }).includes('No keys yet') && render.keys([], {}).includes('name="actions" value="calendar"'));
const hostile = render.inbox([{ id: 'h1', kind: 'task', title: 'Call <b>the</b> shop', status: 'proposed', proposed: '2026-09-17T02:10:00Z', by: '<i>who</i>', about: [], history: [] }]);
ok('titles and actors are escaped in the inbox', !hostile.includes('<b>the</b>') && hostile.includes('&lt;b&gt;the&lt;/b&gt;') && hostile.includes('&lt;i&gt;who&lt;/i&gt;'));
const hostileBody = bodyHtml(Object.assign({}, view, { observations: [Object.assign({}, view.observations[2], { note: 'wrong <script>car</script>', by: '<x>' })] }));
ok('notes and actors are escaped on the timeline', !hostileBody.includes('<script>') && hostileBody.includes('&lt;script&gt;car&lt;/script&gt;') && hostileBody.includes('&lt;x&gt;'));
ok('esc handles the five characters', render.esc('<&>"\'') === '&lt;&amp;&gt;&quot;&#39;');
ok('fmtValue renders strings, refs and objects', render.fmtValue('x') === 'x' && render.fmtValue({ ref: 'a/b' }).includes('#body/a/b') && render.fmtValue({ n: 1 }) === '{&quot;n&quot;:1}');

const first = render.sseEvent('event: old /rev\ndata: 1789600000000');
ok('sseEvent reads the initial "old /rev" name and its data', first.name === 'old /rev' && first.data === '1789600000000' && render.sseEvent(': comment\n').name === '');
ok('route reads a body hash, and an empty hash is Today', render.route('#body/person/me').name === 'body' && render.route('#body/person/me').id === 'person/me' && render.route('').name === 'today' && render.route('#explore').name === 'explore' && render.route('#bodies').name === 'bodies' && render.route('#inbox').name === 'inbox');
// the explorer (version 132): what needs a look, a table a kind at a time, the parts
const XNOW = '2026-10-30T12:00:00Z';
const xr = function (value, more) { return Object.assign({ value: value, at: '2026-10-29T10:00:00Z', by: 'owner', conf: 100, source: { kind: 'user', id: 'u1' } }, more || {}); };
const xState = { me: 'person/me', bodies: [
  { id: 'person/me', kind: 'person', name: 'me', attrs: {} },
  { id: 'person/kid', kind: 'person', name: 'Kid', attrs: { relationship: xr('son', { conf: 70, by: 'mail', source: { kind: 'mail', id: 'm9' } }) } },
  { id: 'place/gym', kind: 'place', name: 'Gym', attrs: {} },
  { id: 'situation/meet', kind: 'situation', name: 'Swim meet', attrs: { starts: xr('2026-11-02T14:00:00Z'), participants: [xr({ ref: 'person/kid' })], location: xr({ ref: 'place/gym' }, { by: 'mail', source: { kind: 'mail', id: 'm1' } }) } },
  { id: 'situation/fair', kind: 'situation', name: 'Book fair', attrs: { starts: xr('2026-11-01T09:00:00Z'), status: xr('open') } },
  { id: 'situation/recital', kind: 'situation', name: 'Recital', attrs: { starts: xr('2026-10-24T18:00:00Z'), ends: xr('2026-10-24T20:00:00Z'), participants: [xr({ ref: 'person/kid' })], needs: xr('a ride home') } },
  { id: 'situation/concert', kind: 'situation', name: 'Concert', attrs: { starts: xr('2026-10-25T18:00:00Z'), ends: xr('2026-10-25T20:00:00Z'), status: xr('closed') } }] };
const xActs = [].concat(
  [1, 2, 3, 4, 5, 6].map(function (i) { return { id: 'm' + i, kind: 'message', by: 'generator', status: 'dismissed', title: 'Tell person/kid ' + i, note: 'not needed', proposed: '2026-10-2' + i + 'T00:00:00Z' }; }),
  [1, 2].map(function (i) { return { id: 'd' + i, kind: 'message', by: 'generator', status: 'done', title: 'done ' + i }; }),
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (i) { return { id: 't' + i, kind: 'task', by: 'generator', status: 'done', title: 'task ' + i }; }),
  [1, 2].map(function (i) { return { id: 'x' + i, kind: 'task', by: 'generator', status: 'dismissed', title: 'no ' + i }; }),
  [1, 2, 3, 4, 5, 6].map(function (i) { return { id: 'o' + i, kind: 'message', by: 'ship', status: 'dismissed', title: 'old ' + i, proposed: '2026-09-01T00:00:00Z' }; }));
const strangers = Array.from({ length: 12 }, function (_, i) { return { at: '2026-10-29T0' + (i % 10) + ':00:00Z', outcome: 'stranger', chat: 'dm/~zod', notes: ['not in people'] }; });
// GET /explore's shape (version 133): each reader's days counted, the last two with their items
const xVerdicts = { chat: { '2026-10-29': { n: 12, outcomes: { stranger: 12 }, items: strangers }, '2026-10-24': { n: 30, outcomes: { stranger: 30 } } },
  telegram: { '2026-10-29': { n: 12, outcomes: { stranger: 11, facts: 1 } } } };
const xRec = { generator_last: { at: '2026-10-30T11:00:00Z', filed: 3, dropped: 1, error: 'the model answered 504', notes: ['one dropped'] }, exec_last: { at: '2026-10-30T11:00:00Z', failed: [{ id: 'm7', title: 'Mail the school', note: 'no email attribute' }] },
  trail: { ops: { act: { ok: 5, refused: 1 } }, refused: [{ op: 'act', at: '2026-10-30T10:00:00Z', by: 'mail', why: 'an open twin stands' }] } };
const look = render.needsLook(xState, xActs, xRec, xVerdicts, XNOW);
ok('needs a look: a reader\'s day that went all one way, counted for a week and listed for the last two, and not one that went two ways (version 133)',
  look.includes('chat on 2026-10-29: 12 items, every one <strong>stranger</strong>') && look.includes('chat on 2026-10-24: 30 items') && look.includes('not in people') && !look.includes('telegram on'));
ok('needs a look: what the writer refused in the last day, with why', look.includes('1 write the ship refused in the last day') && look.includes('an open twin stands'));
ok('needs a look: an action kind turned down more than done, by who filed it, with the reasons, and not one done more',
  look.includes('message actions from generator: 6 dismissed, 2 done') && look.includes('not needed') && !look.includes('task actions from') && !look.includes('from ship'));
ok('needs a look: a situation ended with no outcome, a value under 80 confidence with its source, the generator\'s error, the executor\'s failures',
  look.includes('1 situation that waited on something ended in the last thirty days with no outcome') && look.includes('href="#body/situation/recital"') && !look.includes('situation/concert')
  && look.includes('1 value under 80 confidence') && look.includes('mail m9') && look.includes('the model answered 504') && look.includes('Mail the school'));
ok('needs a look says so when nothing does', render.needsLook({ bodies: [] }, [], {}, {}, XNOW) === '<p class="muted">Nothing needs a look.</p>');
const xt = function (f) { return render.exploreRows(xState, Object.assign({}, render.exploreFilter, { kind: 'situation' }, f || {}), XNOW); };
const open0 = xt();
ok('the table opens on open situations, soonest first, with the phase and the attributes most of them carry',
  open0.includes('2 of 4 situations') && open0.indexOf('Book fair') < open0.indexOf('Swim meet') && !open0.includes('Recital')
  && open0.includes('data-explore-sort="phase"') && open0.includes('data-explore-sort="starts"'));
ok('a value says where it came from, and a ref is named and linked', open0.includes('title="mail m1 \u00b7 by mail \u00b7 conf 100') && open0.includes('<a href="#body/place/gym">Gym</a>'));
ok('the filters: past situations, a source, a name, and a sort by name backwards',
  xt({ phase: 'past' }).includes('Recital') && !xt({ phase: 'past' }).includes('Book fair')
  && xt({ source: 'mail' }).includes('1 of 4') && xt({ find: 'fair' }).includes('Book fair') && !xt({ find: 'fair' }).includes('Swim meet')
  && xt({ sort: '@name', desc: true }).indexOf('Swim meet') < xt({ sort: '@name', desc: true }).indexOf('Book fair'));
ok('another kind, its low-confidence value marked', xt({ kind: 'person' }).includes('2 of 2 people') && xt({ kind: 'person' }).includes('class="v low"'));
const parts = render.partsCard(xRec, xVerdicts);
ok('the parts: each one\'s last record in numbers and notes, and a reader\'s days by outcome',
  parts.includes('<strong>generator</strong>') && parts.includes('filed 3') && parts.includes('1 note') && parts.includes('2026-10-29: 12 items (12 stranger)'));
const xHtml = render.worldTab('everything', { state: xState }) + render.worldTab('facts', { state: xState }) + render.worldTab('look', { state: xState, acts: xActs, ex: { records: xRec, verdicts: xVerdicts } }, XNOW);
ok('each part of the old explorer has its tab', xHtml.includes('Recently changed') && xHtml.includes('data-facts-show="1"') && xHtml.includes('<h2>Gone quiet</h2>') && xHtml.includes('<summary>The parts</summary>')
  && xHtml.includes('data-explore-kind="situation"') && xHtml.includes('data-explore="find"') && xHtml.includes('id="parts"'));
const fAns = { total: 150, offset: 0, limit: 100, by_source: { mail: { live: 2, retracted: 1, struck: 1 }, user: { live: 6 } }, by: { mail: 4, owner: 6 },
  rows: [{ id: 'r1', subject: 'person/kid', name: 'Kid', kind: 'person', attr: 'school', value: 'Elm', status: 'retracted', source: { kind: 'mail', id: 'm1' }, by: 'mail', conf: 90, seen: '2026-10-29T10:00:00Z' }] };
const fHtml = render.factsRows(fAns, xState);
ok('the facts: counts by source and status with the share you struck apart from what the ship retired, by writer, each row with its source to follow, and a next page (versions 133, 134)',
  fHtml.includes('25%') && fHtml.includes('struck by you') && fHtml.includes('retired by the ship') && fHtml.includes('by owner 6') && fHtml.includes('data-facts-source="mail|m1"') && fHtml.includes('1 to 1 of 150 facts') && fHtml.includes('data-facts-page="1"') && !fHtml.includes('data-facts-page="-1"'));
ok('the facts are asked for with the filters set, the time as an instant, and the page',
  render.factsQuery({ source: 'mail', source_id: '', since: '7', offset: 100 }, XNOW) === 'source=mail&since=2026-10-23T12%3A00%3A00.000Z&offset=100&limit=100');
ok('before any is asked for, the card says how', render.factsRows(null, xState).includes('press Search') && render.factsCard(xState, null).includes('data-facts-show="1"'));
ok('seg encodes each segment and keeps the slash', render.seg('situation/2026-09-16 breakdown') === 'situation/2026-09-16%20breakdown');
const gen = { enabled: true, url: 'https://openrouter.ai/api/v1', model: 'moonshotai/kimi-k3', api_key_set: true, reasoning: { effort: 'high' }, max_tokens: 32000, max_actions: 5, timezone: '', cooldown_minutes: 60, max_daily: 24, max_urgent: 5 };
const genLast = { at: '2026-09-19T01:07:41Z', filed: 3, dropped: 1, skipped: false, notes: ['model note: the trip is stale'], usage: { cost: 0.0229, prompt_tokens: 6621, completion_tokens: 1404 }, seconds: 17, error: null, calls_today: 4, urgent_today: 1, month: '2026-09', spend_month_micro: 1234567 };
const genSettings = settingsHtml({ kinds: {} }, { auto: [] }, gen, genLast);
ok('the generator card shows the settings and says a key is set', genSettings.includes('id="generator"') && genSettings.includes('name="model" value="moonshotai/kimi-k3"') && genSettings.includes('A key is set. Leave blank to keep it'));
ok('the generator card offers a run and a save', genSettings.includes('data-generate="1"') && genSettings.includes('data-save-generator="1"'));
ok('the last pass is summarised', genSettings.includes('3 filed, 1 dropped') && genSettings.includes('$0.0229') && genSettings.includes('the trip is stale') && genSettings.includes('<span class="n">4 / 24</span>Passes today (1 urgent)') && genSettings.includes('<span class="n">$1.23</span>This month'));
ok('the limits are on the card', genSettings.includes('name="cooldown_minutes" value="60"') && genSettings.includes('name="max_daily" value="24"') && genSettings.includes('name="max_urgent" value="5"'));
const travelSettings = settingsHtml({ kinds: {} }, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], { enabled: true, token_set: true, lead_min: 10, buffer_min: 5, position_at: '2026-10-04T20:00:00Z' }, { next: { name: 'Parent meeting', starts: '2026-10-04T21:00:00Z', minutes: 32, leave_by: '2026-10-04T20:23:00Z' }, notes: ['told the owner to leave for Parent meeting'] });
ok('the time-to-leave card offers the token without showing one, says when the phone last spoke, and the next plan',
  travelSettings.includes('<h2>Time to leave</h2>') && /name="token" type="password" placeholder="A token is set[^"]*"/.test(travelSettings)
  && travelSettings.includes('Your phone last said where you are') && travelSettings.includes('Next: Parent meeting') && travelSettings.includes('32 min with traffic')
  && travelSettings.includes('data-save-travel="1"'));
const whySettings = settingsHtml({ kinds: {} }, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], { enabled: true, token_set: true },
  { next: { name: 'Chess', starts: '2026-10-05T21:00:00Z', leave_by: '2026-10-05T20:20:00Z', minutes: 31, typical_minutes: 19, via: 'I 95 South', incident: 'Crash on I-95 S', learned_min: 4 } });
ok('the next plan says why: the usual time, the roads, an incident, and what arrivals there taught (version 73)',
  whySettings.includes('31 min with traffic (19 usual) via I 95 South') && whySettings.includes('On the way: Crash on I-95 S') && whySettings.includes('Your arrivals there add 4 min to park.'));
const calmSettings = settingsHtml({ kinds: {} }, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], { enabled: true },
  { next: { name: 'Chess', starts: '2026-10-05T21:00:00Z', leave_by: '2026-10-05T20:20:00Z', minutes: 20, typical_minutes: 19, via: '', incident: '', learned_min: 0 } });
ok('a drive near its usual time says no usual, no roads, no incident and nothing learned', calmSettings.includes('20 min with traffic, leave by') && !calmSettings.includes('usual') && !calmSettings.includes('On the way') && !calmSettings.includes('arrivals there'));
ok('the brief shows its stops on a map when it had any', render.journalTab('day', { brief_last: { day: '2026-10-06', at: '2026-10-06T11:00:00Z', sent: true, tags: {}, notes: [], map: 'pin-l-1+d9534f(-89.5,39.6)' } }).includes('/apps/orrery/api/brief/map?at=2026-10-06T11%3A00%3A00Z') && !whySettings.includes('brief-map'));
const weekSettings = settingsHtml({ kinds: {} }, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], {}, {},
  { review: { at: '2026-10-11T22:00:00Z', sent: true, text: 'Your week, Sunday 2026-10-11\n\nWork\nMon 9 h' }, healthDays: 9, health: { day: '2026-10-10', steps: 4210, workouts: [{}] }, work: { day: '2026-10-11', active_minutes: 545 },
    nudge: { day: '2026-10-11', sent: [{ at: '2026-10-11T19:05:00Z', kind: 'desk', title: '1 h 35 min at the desk' }] },
    rhythm: { quiet_from: '22:00', quiet_to: '07:00', family_from: '', family_to: '', evening_from: '18:00', evening_to: '21:00', weekend_from: '09:00', weekend_to: '12:00', per_window: 2, young_age: 0, young_share: 100, review_at: '20:00', brief: true, brief_at: '06:30', week_review: false } });
ok('the week card says what came in, how far the baseline is, and the nudges (version 74)',
  weekSettings.includes('9 days kept. The baseline needs 14.') && weekSettings.includes('4210 steps, 1 workout')
  && weekSettings.includes('9 h 5 min at the computer') && weekSettings.includes('data-review-wake="1"')
  && weekSettings.includes('On 2026-10-11: 1 of 3. Last: 1 h 35 min at the desk')
  && weekSettings.includes('name="quiet_from" value="22:00"') && weekSettings.includes('name="family_from" value=""') && weekSettings.includes('data-save-rhythm="1"') && weekSettings.includes('name="review_at" value="20:00"')
  // the brief's own time beside its switch (version 140)
  && weekSettings.includes('name="brief" checked') && weekSettings.includes('name="brief_at" value="06:30"') && !weekSettings.includes('name="week_review" checked')
  // the news section's two settings (version 163)
  && weekSettings.includes('name="news_feed"') && weekSettings.includes('name="news_topics"'));
const outSettings = settingsHtml({ kinds: {} }, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], {}, {},
  { outdoors: { weather: true, pota: true, pota_location: 'US-GT', pota_radius_km: 30 }, weather: { forecast_at: '2026-10-06T18:00:00Z', alerts: 1, note: '' }, parks: { at: '2026-10-06T18:01:00Z', near: 4, added: 2, note: '' } });
ok('the outdoors form shows the settings, the forecast and the parks (version 76)',
  outSettings.includes('name="weather" checked') && outSettings.includes('name="pota" checked') && outSettings.includes('name="pota_location" value="US-GT"') && outSettings.includes('name="pota_radius_km" value="30"')
  && outSettings.includes(', 1 alert.') && outSettings.includes(': 4 near, 2 new.') && outSettings.includes('data-save-outdoors="1"'));
ok('outdoors off by default but the weather, which no forecast yet says', weekSettings.includes('name="weather" checked') && !weekSettings.includes('name="pota" checked') && weekSettings.includes('No forecast yet.'));
const sphState = { bodies: [
    { id: 'sphere/the-llc', kind: 'sphere', name: 'The llc', attrs: { summary: { value: 'client work' } } },
    { id: 'situation/client-dinner', kind: 'situation', name: 'Client dinner', attrs: { sphere: [{ value: { ref: 'sphere/the-llc' }, by: 'owner' }] } },
    { id: 'activity/ballet', kind: 'activity', name: 'Ballet', attrs: { sphere: { value: { ref: 'sphere/home' }, by: 'owner' } } },
    { id: 'thing/car', kind: 'thing', name: 'Car', attrs: {} }],
  actions: [{ id: 'a1', kind: 'fact', status: 'proposed', title: 'File invoice under the-llc', payload: { attr: 'sphere', value: { ref: 'sphere/the-llc' } } }] };
const sph = render.sphereList(sphState, {}, Date.now()) + render.spherePage('sphere/home', 'contents', sphState, {}, {}) + render.spherePage('sphere/the-llc', 'contents', sphState, {}, {});
ok('the spheres page lists home first (made when the ship has none), what each holds and who filed it, and what waits (version 84)',
  sph.indexOf('<h2>Home</h2>') < sph.indexOf('<h2>The llc</h2>') && sph.includes('>Ballet</a>') && /Ballet<\/a>.*?Here because">[^<]*[Yy]ou/.test(sph)
  && sph.includes('Filed nowhere: 1 thing') && sph.includes('client work') && sph.includes('href="#body/situation/client-dinner">Client dinner')
  && sph.includes('File invoice under the-llc'));
const future = new Date(Date.now() + 86400000).toISOString(), past = new Date(Date.now() - 86400000).toISOString();
const sph2 = { bodies: [
    { id: 'sphere/llc', kind: 'sphere', name: 'LLC', attrs: {} },
    { id: 'person/kid', kind: 'person', name: 'Kid', attrs: { sphere: { value: { ref: 'sphere/llc' }, by: 'owner' } } },
    { id: 'place/office', kind: 'place', name: 'Office', attrs: { sphere: { value: { ref: 'sphere/llc' }, by: 'owner' } } },
    { id: 'situation/recital', kind: 'situation', name: 'Recital', attrs: { participants: [{ value: { ref: 'person/kid' } }], starts: { value: future } } },
    { id: 'situation/old-play', kind: 'situation', name: 'Old play', attrs: { participants: [{ value: { ref: 'person/kid' } }], ends: { value: past } } },
    { id: 'situation/chores', kind: 'situation', name: 'Chores', attrs: {} }], actions: [] };
const card = function (html, name) { return html.split('<section class="card').filter(function (c) { return c.includes('<h2>' + name + '</h2>'); })[0] || ''; };
const list2 = render.sphereList(sph2, {}, Date.now()), llc = render.spherePage('sphere/llc', 'contents', sph2, {}, {}), home2 = render.spherePage('sphere/home', 'contents', sph2, {}, {});
ok('a sphere counts its open situations, one filed nowhere taken from the person it names (version 131)',
  card(list2, 'LLC').includes('1 open situation') && card(list2, 'Home').includes('1 open situation')
  && llc.includes('Open situations about what is here') && llc.includes('>Recital</a>') && llc.includes('shared with Home, not with this sphere') && !llc.includes('Old play')
  && home2.includes('>Chores</a>') && !home2.includes('Open situations about what is here'));
const pg = render.graphOf({ me: 'person/me', bodies: [
  { id: 'person/kid', kind: 'person', name: 'Kid', attrs: { school: { value: { ref: 'place/school' } } } },
  { id: 'place/school', kind: 'place', name: 'School', attrs: {} },
  { id: 'situation/recital', kind: 'situation', name: 'Recital', attrs: { participants: [{ value: { ref: 'person/kid' } }] } }] }, false);
const kidPane = render.nodePane(pg.byId['person/kid'], pg);
ok('a body\'s connections list its situations first (version 131)', kidPane.indexOf('Recital') > 0 && kidPane.indexOf('Recital') < kidPane.indexOf('School'));
ok('a route to the spheres page is its own view', render.route('#spheres').name === 'spheres');
ok('a twin reads as the body on the other ship (version 89)', render.fmtValue({ ship: '~zod', id: 'person/lena' }) === 'person/lena on ~zod');
const pairHtml = render.pairingCard([{ key: '~zod|sphere/home', host: '~zod', sphere: 'sphere/home', there: 'person/rowan', there_name: 'Rowan', here: 'person/kid', here_name: 'Rowan', why: 'name' }]);
ok('the pairing card asks whether a name match is the same, with both answers (version 91)',
  pairHtml.includes('To pair') && pairHtml.includes('Rowan <span class="muted">on ~zod</span>') && pairHtml.includes('href="#body/person/kid"')
  && pairHtml.includes('data-pair-key="~zod|sphere/home" data-pair-there="person/rowan" data-pair-same="1"') && pairHtml.includes('data-pair-same="0"'));
ok('with nothing to pair, the card is empty', render.pairingCard([]) === '<div id="pairing-card"></div>');
ok('a row from another ship names the person carrying it, marked as theirs (version 93)',
  render.byWho('~zod', { bodies: [{ id: 'person/sam', name: 'Sam', ship: '~zod' }] }) === '<span class="peer" title="from ~zod">Sam</span>'
  && render.byWho('~nec', { bodies: [] }) === '<span class="peer" title="from ~nec">~nec</span>' && render.byWho('owner', {}) === 'owner');
// the sharing page and card (version 95)
const shState = { bodies: [
  { id: 'person/sam', kind: 'person', name: 'Sam', ship: '~zod' }, { id: 'person/gran', kind: 'person', name: 'Gran' },
  { id: 'sphere/home', kind: 'sphere', name: 'Home' }, { id: 'sphere/sail', kind: 'sphere', name: 'Sailing' },
  { id: 'thing/boat', kind: 'thing', name: 'Boat' }, { id: 'situation/party', kind: 'situation', name: 'Party' }] };
const shShares = {
  sphere_shares: { 'sphere/home': { '~zod': 'edit' }, 'sphere/sail': { '~nec': 'edit' } },
  sphere_follows: { '~zod|sphere/home': { role: 'host', host: '~zod', sphere: 'sphere/home', local: 'sphere/home', last: '2026-10-08T12:00:00Z', error: '' },
    '~nec|sphere/sail': { role: 'peer', host: '~nec', sphere: 'sphere/sail', local: 'sphere/sail', mode: 'edit', last: '2026-10-08T12:00:00Z', error: 'the feed could not be read', pending: [{}] } },
  sphere_offers: { '~nec|sphere/garden': { host: '~nec', sphere: 'sphere/garden', name: 'Garden', mode: 'read' } },
  offers: { '~zod/thing/kayak': { host: '~zod', id: 'thing/kayak', name: 'Kayak', mode: 'edit' } },
  shares: { 'thing/boat': { '~zod': 'read' } },
  accepted: { '~nec/person/me': { host: '~nec', id: 'person/me', target: 'person/nec', mode: 'read', last: '', error: '' } },
  situation_shares: { 'situation/party': { 'person/gran': { digest: 'x', via: 'mail' }, 'person/sam': { ship: '~zod' } } } };
const shareOne = render.shareStep(1, {}, null, null, shState);
const shHtml = sharingHtml(shState, shShares, {}, [], { peer_push: 'all' }, { ids: ['r1', 'r2'] });
ok('the sharing page offers what waits: a sphere and a body, each to accept or decline',
  shHtml.includes('<b>~nec offers you Garden</b>') && shHtml.includes('data-sh-look="1" data-host="~nec" data-sphere="sphere/garden"')
  && shHtml.includes('data-decline-sphere="1"') && shHtml.includes('<b>Kayak</b>') && shHtml.includes('data-accept-body="1" data-host="~zod" data-id="thing/kayak"'));
ok('spheres you share, with whom, their edits read, a stop; the feed kept back for a host is not listed as yours',
  shHtml.includes('data-unshare-sphere="sphere/home" data-ship="~zod"') && shHtml.includes('Reads and adds') && !shHtml.includes('data-unshare-sphere="sphere/sail"')
  && shHtml.includes('data-sh-share-for=""') && shareOne.includes('class="picker"') && shareOne.includes('<input type="hidden" name="ship" value="">'));
ok('spheres shared with you: from whom, the error, what waits to pair, read now and leave',
  shHtml.includes('the feed could not be read') && shHtml.includes('until you answer 1 match') && shHtml.includes('data-sphere-leave="1" data-host="~nec" data-sphere="sphere/sail"') && shHtml.includes('data-sync="1"'));
ok('bodies shared alone, both ways, situations by how each person is reached, the pushes and the count kept back',
  shHtml.includes('data-unshare-body="thing/boat" data-ship="~zod"') && shHtml.includes('data-leave-body="1" data-host="~nec" data-id="person/me"')
  && shHtml.includes('by mail') && shHtml.includes('on their orrery') && shHtml.includes('value="all" checked') && shHtml.includes('2 facts are kept to yourself'));
const viaSit = sharingHtml(shState, Object.assign({}, shShares, { shares: { 'situation/party': { '~zod': 'edit' } } }), {}, [], {}, {});
ok("a situation's own share is not stopped from the bodies list: the next pass would share it again",
  viaSit.includes('Through the situation. Remove them on its page.') && !viaSit.includes('data-unshare-body="situation/party"'));
const refused = ['spherePage', 'sharingTab'].map((fn) => { const sh = Object.assign({}, shShares, { offer_answers: {
  'sphere/home|~zod': { taken: false, why: 'five offers from this ship wait already' }, 'thing/boat|~zod': { taken: true, why: '' } } });
  return fn === 'spherePage' ? render.spherePage('sphere/home', 'people', shState, sh, {}) : render.sharingTab('single', { state: shState, shares: sh, loc: {}, clients: [], policy: {}, priv: {} }); });
ok('an offer the other ship refused says why; one it took says nothing (version 126)',
  refused[0].includes('Their ship refused the offer: five offers from this ship wait already') && (refused[0].match(/refused the offer/g) || []).length === 1 && !refused[1].includes('refused the offer'));
ok('the sphere form chooses nothing by itself, and says what home shares', shareOne.includes('<option value="">Choose a sphere</option>') && !shareOne.includes(' selected') && shareOne.includes('Home (everything filed nowhere else)'));
const sphCard = render.bodySharingCard({ id: 'sphere/home', kind: 'sphere', attrs: {} }, shState, shShares, {});
ok("a sphere's card shares the whole sphere", sphCard.includes('This sphere is shared with Sam') && sphCard.includes('<input type="hidden" name="sphere" value="sphere/home">'));
const boatCard = render.bodySharingCard({ id: 'thing/boat', kind: 'thing', attrs: { likes: { value: 'wax', by: 'owner', obs: 'r1' }, note: { value: 'x', by: '~zod', obs: 'r9' } } }, shState, shShares, { ids: ['r1'] });
ok("a body's card: who it is shared with alone, the form, and in a shared sphere its own rows to keep back (another ship's not)",
  boatCard.includes('Shared alone with Sam') && boatCard.includes('data-share-body="thing/boat"') && boatCard.includes('data-private="r1" data-keep="0"') && boatCard.includes('share it') && !boatCard.includes('r9'));
ok('your own body says why nothing is under Sharing', render.bodySharingCard({ id: 'person/me', kind: 'person', attrs: {} }, shState, shShares, {}).includes('not shared on its own'));
const partyCard = render.bodySharingCard({ id: 'situation/party', kind: 'situation', attrs: { 'shared-with': [{ value: { ref: 'person/gran' }, obs: 'w1' }] } }, shState, shShares, {});
ok("a situation's card: who it is shared with alone and how, remove, and add anyone",
  partyCard.includes('Shared with, just this situation') && partyCard.includes('invited by email') && partyCard.includes('data-unshare-situation="w1"') && partyCard.includes('data-share-situation="situation/party"'));
const notShared = render.bodySharingCard({ id: 'thing/boat', kind: 'thing', attrs: { sphere: { value: { ref: 'sphere/work' } }, likes: { value: 'wax', by: 'owner', obs: 'r1' } } }, shState, shShares, {});
ok('a body filed only in a sphere not shared offers nothing to keep back', !notShared.includes('data-private'));
ok('the Inbox says whose an action is: for someone, or from another ship for you',
  render.forWhom({ status: 'approved', payload: { assignee: { ref: 'person/sam' } } }, shState).includes('for Sam') && render.forWhom({ status: 'approved', payload: { assignee: { ref: 'person/sam' } } }, shState).includes('open here until they finish it')
  && render.forWhom({ payload: { twin: { ship: '~zod', id: 'a1' }, assignee: { ref: 'person/me' } } }, shState).includes('from Sam, for you') && render.forWhom({ payload: {} }, shState) === '');
ok('a proposed task can be assigned to anyone, those with orrery marked, the one assigned shown',
  render.assignBox({ id: 'a1', payload: { assignee: { ref: 'person/sam' } } }, shState).includes('value="Sam (their orrery)"') && render.assignBox({ id: 'a1', payload: { assignee: { ref: 'person/sam' } } }, shState).includes('name="assign-who" value="person/sam"'));
// the person picker: found as typed, by name, nickname, ship or id, close first
const pk = [{ v: 'person/sam', t: 'Samantha Lee', s: '~zod', a: ['Sam', 'mom'], id: 'person/sam' }, { v: 'person/gran', t: 'Granny Rose', s: '', a: ['nana'], id: 'person/gran' },
  { v: 'person/simon', t: 'Simon', s: '~nec', a: [], id: 'person/simon' }];
const names = q => render.pickMatches(pk, q).map(d => d.t);
ok('the picker finds by name, a word\'s start, a nickname, a ship, and letters in order, close matches first',
  names('sam')[0] === 'Samantha Lee' && names('rose')[0] === 'Granny Rose' && names('nana')[0] === 'Granny Rose' && names('~nec')[0] === 'Simon'
  && names('zod')[0] === 'Samantha Lee' && names('smn').indexOf('Simon') >= 0 && names('xyz').length === 0, [names('sam'), names('smn')]);
ok('an empty box lists everyone, by name, the blank choice first', render.pickMatches([{ v: '', t: 'me', s: '', a: [], id: '' }].concat(pk), '').map(d => d.t).join('|') === 'me|Granny Rose|Samantha Lee|Simon');
ok('the list says how each was found, and no one when no one is', render.pickList(pk, 'mom').includes('data-pick="person/sam"') && render.pickList(pk, 'mom').includes('~zod &middot; Sam &middot; mom') && render.pickList(pk, 'qqq').includes('no one by that'));
ok('a picker carries its people and the field it fills, in phrasing markup a <p> keeps whole', render.personPicker('who', [{ id: 'person/sam', name: 'Sam', ship: '~zod', aliases: ['Sammy'] }]).includes('name="who"')
  && !/<(ul|li|div|p)\b/.test(render.personPicker('who', [{ id: 'person/sam', name: 'Sam' }]) + render.pickList(pk, 'sam') + render.pickList(pk, 'qqq'))
  && render.personPicker('ship', [{ id: 'person/sam', name: 'Sam', ship: '~zod' }], { ships: true }).includes('&quot;v&quot;:&quot;~zod&quot;'));
// the inbox: names for what an action names, the id when there is none
const byIdSh = { 'person/sam': { id: 'person/sam', name: 'Sam' }, 'thing/boat': { id: 'thing/boat', name: 'The boat' } };
const pl = render.payloadLine({ assignee: { ref: 'person/sam' }, subject: 'thing/boat', value: 'sphere/unknown-x', text: 'wax it', twin: { ship: '~zod', id: 'a1' } }, byIdSh);
ok('the inbox names the bodies an action names, links them, keeps an unknown id, and leaves the twin to the from label',
  pl.includes('>Sam</a>') && pl.includes('>The boat</a>') && pl.includes('sphere/unknown-x') && pl.includes('wax it') && !pl.includes('twin'), pl);
const tt = render.namedText('Merge person/sam into person/sam-2 <b>', byIdSh);
ok('a title reads by name, keeps an id it has no name for, and stays escaped', tt === 'Merge Sam into person/sam-2 &lt;b&gt;', tt);
const locHtml = render.locationCard({ out: [{ ship: '~sampel', until: '2026-10-08T22:00:00Z', home: true, exact: false }], in: [{ ship: '~zod', name: 'Lena', km_from_home: 3, at: '2026-10-08T20:00:00Z' }],
  peers: [{ id: 'person/lena', name: 'Lena', ship: '~zod' }, { id: 'person/sam', name: 'Sam', ship: '~sampel' }] });
ok('the location card says who you share with and until when, who shares with you and how far, and offers the people with a ship (version 88)',
  locHtml.includes('<h2>Who can see you</h2>') && locHtml.includes('<b>Sam</b><div>Until ' + T('2026-10-08T22:00:00Z') + ' or you are home. About a kilometre.') && locHtml.includes('data-loc-stop="~sampel"')
  && locHtml.includes('<h2>Who you can see</h2>') && locHtml.includes('<b>Lena</b><div>3 km from home, ') && locHtml.includes('<option value="~zod">Lena</option>') && locHtml.includes('data-loc-share="1">Start sharing'));
ok('the location form is the mockup\'s: With, For, How close and a Stop when I am home switch', locHtml.includes('<h2>Share where you are</h2>') && locHtml.includes('<option value="2" selected>2 hours</option>') && locHtml.includes('<select class="i" name="precision">') && locHtml.includes('name="home" checked><span>Stop when I am home')
  && render.locationCard({ asks: [{ ship: '~fip', asked: '2026-10-08T20:00:00Z' }] }).includes('<h2>Asking to share with you</h2>') && render.locationCard({ asks: [{ ship: '~fip' }] }).includes('data-loc-accept="~fip"') && !render.locationCard({}).includes('Asking to share'));
ok('with no one to share with, the card says so', render.locationCard({}).includes('No one here has a ship to share with yet.'));
const weekEmpty = settingsHtml({ kinds: {} }, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], {}, {}, {});
ok('an empty week card says nothing has come in', weekEmpty.includes('Nothing from your phone yet') && weekEmpty.includes('Nothing from your computer yet') && weekEmpty.includes('Today: none yet'));
const genOff = settingsHtml({ kinds: {} }, {}, { enabled: false, api_key_set: false, reasoning: { enabled: false } }, {});
ok('an untouched generator renders off, with no key and reasoning off', genOff.includes('name="enabled">') && genOff.includes('No key is set') && genOff.includes('name="effort" value="off"'));
const recSettings = settingsHtml({ kinds: {} }, {}, gen, genLast, { at: '2026-09-20T01:00:00Z', times: 2, activities: ['activity/ballet'], people_made: 1, participants: 3, proposed: 1, merged: 0, retired: 20, pruned: 0 });
ok('the clean-up job has a run button and says what the last run did', recSettings.includes('data-reconcile="1"') && recSettings.includes('activities made: activity/ballet, 1 people made, 3 participants added') && recSettings.includes('20 retired'));
ok('a clean-up that never ran shows no last run', !settingsHtml({ kinds: {} }, {}, gen, genLast, {}).includes('Last run'));
const tg = { enabled: true, token_set: true, secret_set: false, api_url: 'https://api.telegram.org', public_url: 'https://ship.example', model: 'deepseek/deepseek-v4-flash', max_tokens: 4000, chats: ['1001'], people: { '1001': 'person/me' }, gate: 30, escalate: 60, max_daily_messages: 500 };
const tgLast = { at: '2026-09-20T13:00:00Z', update_id: 7, chat: '1001', from: '1001', outcome: 'facts', notes: ['gate: 90, read', 'escalate: 12'], day: '2026-09-20', read_today: 3 };
const tgSettings = settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, tgLast);
const chat = { enabled: true, dms: ['~sampel-palnet'], channels: [], people: { '~sampel-palnet': 'person/sam' }, read_own: false, poll_minutes: 5, backfill_hours: 24, gate: 30, escalate: 60, max_daily_messages: 500, model: 'deepseek/deepseek-v4-flash' };
const chatLast = { since: '2026-09-21T22:00:00Z', at: '2026-09-22T22:07:08Z', read: 2, filed: 3, strangers: 1, held: 0, read_today: 2, day: '2026-09-22', notes: ['chat changes: null'], down: null };
const chatSettings = settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, tgLast, {}, chat, chatLast, { items: [{ id: '~sampel-palnet', name: 'Sam' }, { id: '~zod', name: '' }], note: '' }, { items: [], note: 'groups desk not installed' });
ok('the chat card follows telegram with the picked DM listed by its nickname and a picker for more', chatSettings.indexOf('<h2>Telegram</h2>') < chatSettings.indexOf('<h2>Chat</h2>') && chatSettings.includes('<ul class="picked" data-picked="dms"><li data-id="~sampel-palnet">Sam <small class="muted">~sampel-palnet</small>') && chatSettings.includes('name="dms-find"') && chatSettings.includes('data-picked="channels"><li class="muted" data-empty="1">none picked</li>') && chatSettings.includes('groups desk not installed'));
ok('the chat card carries the people map, the switches and the buttons', chatSettings.includes('person/sam') && chatSettings.includes('name="read_own"') && chatSettings.includes('data-save-chat="1"') && chatSettings.includes('data-chat-wake="1"'));
ok('the chat card shows the last pass and its note, and the channel note when there are none', chatSettings.includes('Read 2, filed 3, strangers 1') && chatSettings.includes('chat changes: null') && chatSettings.includes('groups desk not installed') && chatSettings.includes('Read today: 2'));
ok('a chat reader that never ran shows the card without a last line', !settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, tgLast, {}, {}, {}, {}, {}).includes('strangers '));
const chatDown = settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, tgLast, {}, chat, { at: '2026-09-22T22:07:08Z', since: '2026-09-22T21:00:00Z', down: { at: '2026-09-22T22:07:08Z', notes: ['model: 502'] } }, {}, {});
ok('a model down on the chat card is said in red with its note', chatDown.includes('The model could not be read') && chatDown.includes('model: 502'));
ok('the telegram card says a token is set and no secret', tgSettings.includes('A token is set. Leave blank to keep it') && tgSettings.includes('No secret is set'));
ok('the card holds chats, people, thresholds and the cap', tgSettings.includes('name="chats" value="1001"') && tgSettings.includes('name="people" value="{&quot;1001&quot;:&quot;person/me&quot;}"') && tgSettings.includes('name="gate" value="30"') && tgSettings.includes('name="max_daily_messages" value="500"'));
ok('the card asks Telegram what it holds', tgSettings.includes('data-webhook-info="1"') && tgSettings.includes('id="webhook-info"'));
ok('the card offers save and register', tgSettings.includes('data-save-telegram="1"') && tgSettings.includes('data-webhook="1"'));
ok('the card offers to make a secret', tgSettings.includes('data-make-secret="1"'));
ok('the last update is summarised', tgSettings.includes('Last update 7') && tgSettings.includes('facts') && tgSettings.includes('Read today: 3') && tgSettings.includes('gate: 90, read'));
ok('a kept update is shown with its notes and a wake button', settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, { update_id: 5, at: '2026-09-21T01:00:00Z', outcome: 'facts', down: { update_id: 9, at: '2026-09-21T02:00:00Z', notes: ['model: 404 no endpoints'] } }).includes('Update 9 has waited since') && settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, { update_id: 5, at: '2026-09-21T01:00:00Z', outcome: 'facts', down: { update_id: 9, at: '2026-09-21T02:00:00Z', notes: ['model: 404 no endpoints'] } }).includes('model: 404 no endpoints') && settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, { down: { update_id: 9, at: '2026-09-21T02:00:00Z', notes: ['model: 404 no endpoints'] } }).includes('data-wake="1"'));
ok('a reader that never ran shows the card without a last line', !settingsHtml({ kinds: {} }, {}, gen, genLast, {}, { enabled: false }, {}).includes('Last update'));
const execLast = { at: '2026-09-21T06:31:59Z', acted_at: '2026-09-21T06:29:33Z', claimed: 2, sent: 1, placed: 1, failed: [{ id: '1789968868-c90fc464', title: 'Tell <b>Sarah</b> the tow is booked', note: 'person/sarah has no telegram attribute' }], ticked: 0, deleted: 1, moved: 0, closed: 1, adopted: 1, missing: ['auspex'], notes: ['an action waits: the calendar road is refused: veto'] };
const execSettings = settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, tgLast, execLast);
ok('carrying out is a job with a run button', execSettings.includes('data-exec-wake="1"'));
ok('the last pass is summarised with its counts, its failures with their notes, the missing desk and the notes', execSettings.includes('<td data-label="Last ran">' + TW('2026-09-21T06:31:59Z') + '</td>') && execSettings.includes('2 claimed, 1 sent, 1 placed, 0 todos ticked, 1 deleted, 0 moved, 1 tasks closed from the calendar, 1 todos adopted')
  && execSettings.includes('Failed: Tell &lt;b&gt;Sarah&lt;/b&gt; the tow is booked <span class="muted">person/sarah has no telegram attribute</span>') && !execSettings.includes('<b>Sarah</b>')
  && execSettings.includes('The auspex desk is not installed') && execSettings.includes('the calendar road is refused: veto'));
ok('carrying out that only looked says nothing was done', String(
  settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, tgLast, { at: '2026-09-21T06:31:59Z', acted_at: null, missing: [], notes: [] })).includes('Carrying out</b></td><td data-label="Last ran">' + TW('2026-09-21T06:31:59Z') + '</td><td data-label="What it did"><span>Nothing done yet'));
const calLast = { at: '2026-09-23T14:10:35Z', acted_at: '2026-09-23T14:10:35Z', events: 12, made: 1, rows: 5, cancelled: 0 };
const calSettings = settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, tgLast, execLast, {}, {}, {}, {}, calLast);
ok('the calendar job says what it read and wrote', calSettings.includes('12 events on the calendar, 1 bodies made, 5 facts, 0 cancelled'));
const mailSettings = settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, tgLast, execLast, {}, {}, {}, {}, calLast, { enabled: true, poll_minutes: 10, model: 'x/y' },
  { at: '2026-09-23T14:10:35Z', since: '2026-09-23T13:10:35Z', conversations: 2, changed: 3, read: 2, filed: 4, strangers: 1, held: 0, read_today: 2, notes: ['A1: approved'] },
  { day: '2026-09-23', at: '2026-09-23T11:00:05Z', sent: true, tags: { A1: 'x', A2: 'y' }, notes: [] });
ok('the mail card carries the reader\'s settings and its last pass, and the brief card the last brief made, never mailed (version 130)',
  mailSettings.includes('<h2>Mail</h2>') && mailSettings.includes('name="enabled" checked') && mailSettings.includes('value="x/y"') && mailSettings.includes('2 threads, 3 messages. Read 2, filed 4, strangers 1, held 0. Read today: 2.')
  && mailSettings.includes('A1: approved') && mailSettings.includes('data-mail-wake="1"') && mailSettings.includes('<b>Daily brief</b></td><td data-label="Last ran">' + TW('2026-09-23T11:00:05Z') + '</td>') && mailSettings.includes('For 2026-09-23, 2 actions tagged') && mailSettings.includes('data-brief-wake="1"') && !mailSettings.includes('Reply with') && !mailSettings.includes('mails you'));
const readSettings = settingsHtml({ kinds: {} }, {}, gen, genLast, {}, tg, tgLast, execLast, {}, {}, {}, {}, calLast, {}, {}, {}, { enabled: true, model: 'x/y' }, { at: '2026-09-24T20:00:00Z', read: 1, filed: 4, read_today: 3, notes: ['1790000000000-0xab: The tow'] });
ok('the read card carries its settings and last read', readSettings.includes('data-save-read="1"') && readSettings.includes('Last read ' + T('2026-09-24T20:00:00Z') + ': read 1, filed 4. Read today: 3.') && readSettings.includes('1790000000000-0xab: The tow'));
const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'code', 'nex', 'orrery', 'orrery.js'), 'utf8');
const payloadHtml = render.inbox([{ id: 'a1', kind: 'message', title: 'Wish Sarah happy birthday', status: 'proposed', proposed: '2026-09-20T10:00:00Z', by: 'generator', about: [], payload: { via: 'chat', to: 'person/sarah', text: 'Happy <b>birthday</b>', why: 'it is today' } }], state);
ok('the inbox shows what an action will do, escaped, the recipient linked, the why on its own line and not among the payload', payloadHtml.includes('class="payload"') && payloadHtml.includes('>via</span> chat') && payloadHtml.includes('Happy &lt;b&gt;birthday&lt;/b&gt;') && !payloadHtml.includes('<b>birthday</b>') && payloadHtml.includes('href="#body/person/sarah"') && (payloadHtml.split('<ul class="acts">')[1].match(/it is today/g) || []).length === 1 && payloadHtml.includes('<dt>Why</dt><dd>it is today</dd>') && !/class="payload">.*?<\/div>/.exec(payloadHtml)[0].includes('it is today'));
// the home zone every time is read in: said when set; when not, a warning and the browser's zone offered
const zonedGen = settingsHtml({ kinds: {} }, {}, { home_zone: 'America/New_York' }, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], {}, {}, {});
const unzonedGen = settingsHtml({ kinds: {} }, {}, { home_zone: '' }, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], {}, {}, {});
ok('Your day has a time zone field, set to the home zone', zonedGen.includes('<select class="i" name="timezone" data-now="America/New_York">') && zonedGen.includes('<option value="America/New_York" selected>') && !zonedGen.includes('No home time zone'));
ok('with none, it warns that every time is UTC, offers the browser\'s zone, and the field says not set', unzonedGen.includes('No home time zone is set, so every time is read and shown in UTC') && unzonedGen.includes('data-home-zone="')
  && unzonedGen.includes('<option value="" selected>Not set, so UTC</option>') && !render.settingsTab('assistant', { generator: { home_zone: '' } }, null).includes('No home time zone'));
const libVersion = parseInt((require('fs').readFileSync(require('path').join(__dirname, '..', 'code', 'lib', 'orrery.hoon'), 'utf8').match(/\n\+\+  version  (\d+)\n/) || [])[1], 10);
const jsonVersion = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'code', 'version.json'), 'utf8')).version;
ok('the lib\'s version is the desk\'s', libVersion === jsonVersion, [libVersion, jsonVersion]);
ok('each view is one request: the settings page reads /settings, the chat lists in it; the inbox reads the state',
  render.needs('settings', 'readers').join() === '/settings' && render.needs('settings', 'assistant').join() === '/settings?lists=no' && src.includes("var l = obj(doc.chat_lists);")
  && render.needs('inbox', '').join() === '/state' && src.includes("DRAW.inbox = function (v, d, show) {") && !src.includes("api('/actions?status=open')")
  && !src.includes("api('/chat/lists')"));
ok('a view seen before draws at once, even while another answer is out, except the two whose forms save whole documents',
  src.includes("cached: name !== 'settings' && name !== 'keys'") && src.includes("if (v.here === drawn || !v.cached || !seen[v.here]) return;")
  && src.includes("if (refreshing) { again = true; drawSeen(v); openArea(v); markBusy(v.here); return; }"));
ok('an answer that lands after the owner moved to another view is kept, not drawn over it',
  src.includes("seen[v.here] = d;") && src.indexOf("if (!isCurrent(v.token, viewNow().token) || again) { if (!held) { say(pending); pending = ''; } return; }") > src.indexOf("seen[v.here] = d;"));
ok('the state is asked for only if it moved: the page names its rev, and "same" keeps what it holds, drawn once',
  src.includes("var rev = had && typeof had.rev === 'number' ? '?rev=' + had.rev : '';") && src.includes("return api('/state' + rev).then(function (s) { return s && s.same ? had : s; });")
  && src.includes('var again = seen[v.here] === d && drawn === v.here;')
  && src.indexOf('var again = seen[v.here] === d && drawn === v.here;') < src.indexOf("      keepState(s);\n"));
const tidyState = { me: 'person/me', bodies: [
  { id: 'person/me', kind: 'person', name: 'jackson', ship: '~zod', aliases: ['~bus'], attrs: { home: { value: { ref: 'place/home' } } } },
  { id: 'person/lena', kind: 'person', name: 'Lena', ship: '~wet', aliases: [], attrs: { relationship: { value: 'wife' } } },
  { id: 'person/martyr', kind: 'person', name: 'jackson wife', aliases: ['~wet', '~bus'], attrs: {} },
  { id: 'place/home', kind: 'place', name: 'Home', aliases: [], attrs: {} },
  { id: 'org/lone', kind: 'org', name: 'Lone <Co>', aliases: [], attrs: { phone: { value: '1' } } }] };
const dupes = render.dupesOf(tidyState);
const sits = render.dupesOf({ bodies: [
  { id: 'situation/a', kind: 'situation', name: 'Ballet', attrs: { starts: { value: '2026-10-01T18:00:00Z' } } },
  { id: 'situation/b', kind: 'situation', name: 'Ballet', attrs: { starts: { value: '2026-10-08T18:00:00Z' } } },
  { id: 'situation/c', kind: 'situation', name: 'ballet', attrs: { starts: { value: '2026-10-08T19:00:00Z' } } }] });
ok('likely duplicates: a shared own ship, the surer body as into, no weaker match beside a sure one, the owner never merged away; a situation by name only on the same day',
  dupes.length === 1 && dupes[0].from.id === 'person/martyr' && dupes[0].into.id === 'person/lena' && dupes[0].strong
  && !dupes.some(function (d) { return d.from.id === 'person/me' || d.into.id === 'person/me'; })
  && sits.length === 1 && sits.every(function (d) { return d.from.id !== 'situation/a' && d.into.id !== 'situation/a'; }));
const merged = render.dupesOf({ me: 'person/me', bodies: [
  { id: 'person/me', kind: 'person', name: 'jackson', ship: '~zod', aliases: ['~bus'], attrs: {} },
  { id: 'person/lena', kind: 'person', name: 'Lena', ship: '~wet', aliases: ['~bus', 'jackson'], attrs: {} }] });
ok('the owner is offered as into only on a ship the other holds as its own, not on an alias a merge brought', merged.length === 0);
const tidy = render.tidyCard(tidyState, false);
ok('the tidy section offers each duplicate a merge and each body with no connection a delete, names escaped',
  tidy.includes('data-merge="person/martyr" data-into="person/lena"') && tidy.includes('data-delete-body="org/lone"') && tidy.includes('Lone &lt;Co&gt;')
  && !tidy.includes('data-delete-body="person/me"') && !tidy.includes('data-delete-body="place/home"') && tidy.includes('<h2>Probably the same</h2>') && tidy.includes('<h2>Connected to nothing</h2>'));
const prefs = render.settingsTab('assistant', { schema: { style: 'No em dashes.', preferences: ['Never a todo for attending'] }, reasons: [{ reason: 'never a todo for attending', count: 3 }, { reason: 'a refund, not a bill', count: 2 }] }, null);
ok('the preferences card holds the style and one preference a line, and offers each reason not kept already',
  prefs.includes('No em dashes.</textarea>') && prefs.includes('Never a todo for attending</textarea>') && prefs.includes('data-prefer="a refund, not a bill"')
  && !prefs.includes('data-prefer="never a todo for attending"') && prefs.includes('2 times'));
// later itself, run: .then(later) hands it the ship's answer, which once
// became the bodies to wait for and threw in every refresh after
const laterSrc = (src.match(/function later\(gone\) \{[^\n]*\}/) || [''])[0];
const lat = new Function('typedNote', 'refresh', 'setTimeout',
  'var dirty, awaitMove, awaitGone, awaitHere; ' + laterSrc + '; later({ ok: true, id: "a1" }); var r = [awaitMove, awaitGone]; later(["person/x"]); return r.concat([awaitMove, awaitGone]);')(
  function () { return false; }, function () {}, function () {});
ok('an answer handed in by .then is not taken for bodies to wait for; a list is', lat[0] === 10 && lat[1] === null && lat[2] === 20 && lat[3][0] === 'person/x');
const aliased = bodyHtml({ id: 'person/lena', kind: 'person', name: 'Lena', aliases: ['jack<son>'], attrs: {}, observations: [] }, { bodies: [], actions: [] });
ok('a body page gives each alias its own remove button, escaped', aliased.includes('data-unalias="jack&lt;son&gt;" data-id="person/lena"') && !aliased.includes('<son>'));
ok('after the owner\'s own move the refresh looks again each second until the rev moves, ten times at most',
  src.includes("function later(gone) { dirty = typedNote(); awaitGone = Array.isArray(gone) ? gone : null; awaitHere = ''; awaitMove = awaitGone ? 20 : 10; setTimeout(function () { refresh(!dirty); }, 300); }")
  && src.includes("var still = stillWaits(s, before, awaitGone, awaitHere);")
  && src.includes("tidyGone[b.dataset.merge] = true; settled(b, 'merged'); later([b.dataset.merge]);"));
const tidyMore = { me: 'person/me', bodies: [
  { id: 'sphere/home', kind: 'sphere', name: 'Home', attrs: {} }, { id: 'sphere/garden', kind: 'sphere', name: 'Garden', attrs: {} }, { id: 'org/alone', kind: 'org', name: 'Alone', attrs: {} },
  { id: 'person/sam', kind: 'person', name: 'Sam', ship: '~zod', attrs: {} }, { id: 'person/sam-2', kind: 'person', name: 'Sam', ship: '~bus', attrs: {} }] };
ok('tidy never offers to delete a sphere, which would end its shares', render.tidyCard(tidyMore, false).includes('data-delete-body="org/alone"') && !render.tidyCard(tidyMore, false).includes('data-delete-body="sphere/'));
ok('two people of one name on two ships are not called the same', render.dupesOf(tidyMore).length === 0
  && render.dupesOf({ bodies: tidyMore.bodies.map((b) => Object.assign({}, b, { ship: b.id === 'person/sam' ? '~zod' : undefined })) }).length === 1);
const goneTidy = render.tidyCard(tidyState, false, { 'person/martyr': true, 'org/lone': true });
ok('what the owner merged or deleted from the page stays out of the tidy list, whatever a refresh brings back',
  !goneTidy.includes('data-merge="person/martyr"') && !goneTidy.includes('data-delete-body="org/lone"'));
ok('a tidy move shows at once: the button says what is under way, and the row is struck through once the ship takes it',
  src.includes("working(b, 'merging');") && src.includes("settled(b, 'merged'); later([b.dataset.merge]);") && src.includes("function settled(b, what) {"));
const oneMail = render.dupesOf({ bodies: [{ id: 'person/sam', kind: 'person', name: 'Sam Okafor', attrs: { email: { value: 'Sam@okafor.example' }, phone: { value: '1' } } }, { id: 'person/s-okafor', kind: 'person', name: 'S. Okafor', attrs: { email: [{ value: 'sam@okafor.example' }] } }, { id: 'org/okafor', kind: 'org', name: 'Okafor', attrs: { email: { value: 'sam@okafor.example' } } }] });
ok('two people with one email address are offered as the same, and an org with it is not', oneMail.length === 1 && oneMail[0].from.id === 'person/s-okafor' && oneMail[0].into.id === 'person/sam' && /one email address/.test(oneMail[0].why));
ok('emails that are not text match nobody', render.dupesOf({ bodies: ['a', 'b'].map((x) => ({ id: 'person/' + x, kind: 'person', name: 'P ' + x, attrs: { email: { value: { at: x } } } })) }).length === 0);
{ const T = Date.parse('2026-12-25T12:00:00Z'), per = (from, to, temp, rain) => ({ start: new Date(T + from * 36e5).toISOString(), end: new Date(T + to * 36e5).toISOString(), temp, rain });
  ok('weather that has passed is not said to be now', render.skyNow([per(-20, -8, 40, 90)], T) === '' && render.skyNow([per(-20, -8, 40, 90), per(-8, 4, 51, 10)], T) === '51\u00b0' && /rain now/.test(render.skyNow([per(-8, 4, 51, 80)], T))); }
ok('an action that was open already is not said to be added', /open already/.test(render.addedSays({ id: 1, existing: true, status: 'proposed' })) && /under Approved/.test(render.addedSays({ status: 'proposed' })) && !/under Approved/.test(render.addedSays({ status: 'done' })));
{ const st = { rev: 5, bodies: [{ id: 'sphere/new' }] };
  ok('a new sphere is looked for until the state has it, whatever else moves the rev', render.stillWaits(st, 4, null, 'sphere/other') && !render.stillWaits(st, 5, null, 'sphere/new') && render.stillWaits(st, 4, ['sphere/new'], '') && !render.stillWaits(st, 5, ['sphere/x'], '') && render.stillWaits(st, 5, null, '') && !render.stillWaits(st, 4, null, '')); }
ok('making and deleting a sphere wait for the state to show it', src.includes("shDone('Made ' + name + '.', id)") && src.includes("'.', [a.shGoneDel])"));
const quality = SETT({ tally: [{ by: 'mail', kind: 'task', kept: 3, dismissed: 1, reasoned: 1, waiting: 0, failed: 0 }] });
ok('the quality card says what each proposer kept of what was decided', quality.includes('>Mail<') && quality.includes('>Task<') && quality.includes('75%') && quality.includes('(1 with a reason)') && !SETT({}).includes('>75%<'));
const struck = SETT({ corrections: [{ id: '42', subject: 'person/lena', attr: 'participants', value: 'situation/barcelona', why: 'she was not there', at: '2026-09-27T00:00:00Z', by: 'owner' }] });
ok('the corrections card lists what was struck, with the reason and an undo by id',
  struck.includes('href="#body/person/lena"') && struck.includes('she was not there') && struck.includes('data-uncorrect="42"') && !SETT({}).includes('data-uncorrect'));
ok('a string or a ref value may be struck as not true; a number or a list may not',
  render.notTrue('person/lena', 'city', 'Paris').includes('data-correct="person/lena" data-attr="city" data-value="Paris"')
  && render.notTrue('person/lena', 'spouse', { ref: 'person/sam' }).includes('data-value="person/sam"')
  && render.notTrue('person/lena', 'age', 40) === '' && render.notTrue('person/lena', 'kids', ['a']) === '');
const box = render.instructBox('person/lena', '', 'Tell the ship');
ok('an instruction box carries its body and action in one key, with a do-it and a propose button',
  box.includes('data-instruct-text="person/lena|"') && box.includes('data-instruct="person/lena|">Do it') && box.includes('data-propose="1">Propose'));
ok('the body page offers an instruction box and marks each string value not true',
  body.includes('data-instruct-text="' + view.id + '|"') && body.includes('data-correct="'));
ok('the free box for words is folded at the end, and every proposed action has Answer in words, which opens its own box',
  inboxHtml.indexOf('<details class="fold"><summary>Tell the ship in words</summary>') > inboxHtml.indexOf('<ul class="acts">') && inboxHtml.indexOf('data-instruct-text="|"') > inboxHtml.indexOf('<details class="fold">')
  && render.inbox([{ id: 'n9', kind: 'note', title: 'Lena in Barcelona?', status: 'proposed', proposed: '', by: 'generator', about: [], history: [] }]).includes('data-instruct-text="|n9"')
  && inboxHtml.includes('data-answer-open="p1">Answer in words</button><button type="button" class="btn d" data-move="p1:dismissed">Dismiss</button>') && inboxHtml.includes('<div class="answer" data-answer-box="p1" hidden>') && inboxHtml.includes('data-instruct-text="|p1"')
  && !inboxHtml.includes('data-answer-open="a1"'));
ok('a half-typed instruction holds the refresh like a half-typed refine note',
  src.includes("querySelectorAll('[data-refine-text], [data-instruct-text]')"));
const withCals = settingsHtml({ kinds: {} }, { todo_calendar: 'c-lists' }, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], []);
ok('the settings page shows what was struck',
  settingsHtml({ kinds: {} }, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], [{ id: '1', subject: 'person/a', attr: 'x', value: 'y', why: '', at: '', by: 'owner' }]).includes('What you struck as wrong'));
ok('the executor card lets the owner pick the lists, and says todos stay on the ship',
  withCals.includes('id="todo-cal" data-now="c-lists"') && withCals.includes('id="event-cal" data-now=""') && withCals.includes('Todos stay on your ship'));
ok('the graph takes mouse, pen and touch as pointers: a pinch zooms and moves it, and nothing is left on window',
  src.includes('canvas.onpointerdown = function (ev) {') && src.includes('zoomAbout(pinch.zoom * spread(t) / pinch.d, pinch.mid.x, pinch.mid.y, pinch.zoom, pinch.px, pinch.py);')
  && !src.includes('window.onmouse') && !src.includes('window.ontouch') && src.includes("bd = touchy ? 24 : 12"));
ok('a refresh that brings no new body does not settle the layout again',
  src.includes('var hot = 220, steps = added ? 0 : hot,'));
ok('the graph is drawn only while something moves, and fitted to its canvas',
  src.includes('if (settling || graphView.touching || frames > 0) graphTimer = requestAnimationFrame(loop);')
  && src.includes('return graphView.zoom * Math.min(s.w, s.h) * 0.45 / R;') && !src.includes('g.nodes.indexOf('));
ok('the diagram is flat and centred on a body: no turning, no spin, a tap centres on what it picks, and an empty pane keeps the legend',
  src.includes('if (!what) pane.innerHTML = emptyPane();') && !src.includes('graphView.ry') && !src.includes('spin') && src.includes('graphView.focus = what.id;')
  && src.includes('if (fp) { fp.x *= 0.7; fp.y *= 0.7; fp.vx = 0; fp.vy = 0; }'));
const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'code', 'nex', 'orrery', 'orrery.css'), 'utf8');
ok('the page has its own dark palette, and the diagram draws in the page\'s colours, labels haloed',
  css.includes('@media (prefers-color-scheme: dark)') && css.includes('color-scheme: dark;') && css.includes('[data-theme=dark]')
  && src.includes("return { ink: v('--ink', '#101541'), muted: v('--muted', '#6b6f80'), card: v('--card', '#ffffff') };")
  && !src.includes("ctx.fillStyle = '#101541'") && !src.includes("ctx.strokeStyle = '#101541'") && src.includes('ctx.strokeText(text, at[0], at[1]);'));
ok('a label goes where no label before it lies and inside the canvas, or is left out unless it must be drawn',
  src.includes('free = x >= 2 && x + w <= room.w - 2 && y - h >= 0 && y + 3 <= room.h;') && src.includes("if (!at) { if (!must) return; at = spots[0]; }"));
const people = render.graphOf({ me: 'person/me', bodies: [
  { id: 'person/me', kind: 'person', name: 'me', attrs: {}, involved: [] },
  { id: 'person/lin', kind: 'person', name: 'Lin', attrs: { relationship: { value: 'son' } }, involved: [] },
  { id: 'person/ann', kind: 'person', name: 'Ann', attrs: {}, involved: [] },
  { id: 'activity/sail', kind: 'activity', name: 'Sail', attrs: { participants: [{ value: { ref: 'person/me' } }, { value: { ref: 'person/lin' } }, { value: { ref: 'person/ann' } }] }, involved: [] },
  { id: 'situation/fair', kind: 'situation', name: 'Fair', attrs: { participants: [{ value: { ref: 'person/me' } }, { value: { ref: 'person/lin' } }] }, involved: [] }] }, false, false);
const inv = render.graphOf({ me: 'person/me', bodies: [
  { id: 'person/me', kind: 'person', name: 'me', attrs: {}, involved: ['situation/fair'] },
  { id: 'situation/fair', kind: 'situation', name: 'Fair', attrs: { participants: [{ value: { ref: 'person/me' } }] }, involved: [] }] }, false, false);
const said = function (a, b) { var e = people.edges.filter(function (e) { return (e.from === a && e.to === b) || (e.from === b && e.to === a); })[0]; return e && e.attr; };
ok('the relationship diagram folds activities: two bodies that share them are one line saying how many, beside what else relates them',
  !people.nodes.some(function (n) { return n.kind === 'activity'; }) && said('person/me', 'person/lin') === 'son \u00b7 1 event'
  && said('person/me', 'person/ann') === '1 event' && said('person/lin', 'person/ann') === '1 event');
ok('an open situation is a node in the relationship diagram, with a line to each participant',
  !!people.byId['situation/fair'] && people.nodes.some(function (n) { return n.id === 'situation/fair'; })
  && said('person/me', 'situation/fair') === 'participants' && said('person/lin', 'situation/fair') === 'participants' && people.edges.length === 5);
ok('a participant\'s line to a situation says participants once, not involved beside it', inv.edges.length === 1 && inv.edges[0].attr === 'participants');
const bar = render.worldTab('graph', { state: { bodies: [], actions: [] } });
ok('each kind has a box in its colour, every one on but activities',
  ['person', 'place', 'thing', 'org', 'situation', 'note'].every(function (k) { return bar.includes('data-kind="' + k + '" checked>'); })
  && bar.includes('data-kind="activity">') && !bar.includes('data-kind="activity" checked') && bar.includes('<i class="dot" style="background:#ef4444"></i>situation'));
const hidePeople = render.graphOf({ me: 'person/me', bodies: [
  { id: 'person/me', kind: 'person', name: 'me', attrs: {}, involved: [] },
  { id: 'thing/car', kind: 'thing', name: 'car', attrs: { owners: [{ value: { ref: 'person/me' } }], location: { value: { ref: 'place/shop' } } }, involved: [] },
  { id: 'place/shop', kind: 'place', name: 'shop', attrs: {}, involved: [] }] }, false, { person: true });
ok('a hidden kind that is not an event is off the diagram with its lines',
  !hidePeople.byId['person/me'] && hidePeople.edges.length === 1 && hidePeople.edges[0].attr === 'location');
const foldSits = render.graphOf({ me: 'person/me', bodies: [
  { id: 'person/me', kind: 'person', name: 'me', attrs: {}, involved: [] },
  { id: 'person/lin', kind: 'person', name: 'Lin', attrs: {}, involved: [] },
  { id: 'situation/fair', kind: 'situation', name: 'Fair', attrs: { participants: [{ value: { ref: 'person/me' } }, { value: { ref: 'person/lin' } }] }, involved: [] }] }, false, { situation: true });
ok('hidden situations fold into a count on the line between those they shared', !foldSits.nodes.some(function (n) { return n.kind === 'situation'; })
  && foldSits.edges.length === 1 && foldSits.edges[0].attr === '1 event');
ok('nothing hidden shows every kind as a node', render.graphOf({ bodies: [{ id: 'activity/a', kind: 'activity', name: 'a', attrs: { participants: [{ value: { ref: 'person/me' } }] }, involved: [] }, { id: 'person/me', kind: 'person', name: 'me', attrs: {}, involved: [] }] }, false, {}).nodes.length === 2);
ok('a refresh holds while a form is dirty or focused, and only the owner\'s own moves force one',
  src.includes("if (keepForm(dirty, fieldFocused(), v.here === drawn) && !force) { say('not refreshed: a form holds unsaved changes'); return; }")
  && src.includes('if (graphView.touching) return true;')
  && src.includes('function later(gone) { dirty = typedNote(); awaitGone = Array.isArray(gone) ? gone : null; awaitHere = \'\'; awaitMove = awaitGone ? 20 : 10; setTimeout(function () { refresh(!dirty); }, 300); }')
  && src.includes("window.addEventListener('hashchange', function () { dirty = false; refresh(true); });"));
ok('a refine holds the row\'s move buttons while it runs and frees them on a refusal or an error',
  src.indexOf("holdMoves(true);") > src.indexOf("b.dataset.refine) {") && src.indexOf("holdMoves(true);") < src.indexOf("post('/actions/' + seg(rid) + '/refine'")
  && src.includes("view.querySelectorAll('[data-move^=\"' + rid + ':\"]')")
  && src.indexOf("holdMoves(false);", src.indexOf("} else if (el) el.textContent = (d && d.note) || 'not refined';")) > 0
  && src.slice(src.indexOf(".catch(function (e) { var el = noteOf();")).split('\n')[0].includes('holdMoves(false);'));
ok('a refresh whose fetches were out while the owner typed on the same view does not draw over it',
  src.includes("if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) { dirty = true; edits += 1; }")
  && src.includes("if ((edits !== mark || graphView.touching) && v.here === drawn) { held = true; say('not refreshed: a form holds unsaved changes'); return false; }")
  && (src.match(/view\.innerHTML = /g) || []).length === 1
  && src.includes("drawView(v, held === undefined ? seen[v.here] : held, function (html) { paint(html, v); return true; });")
  && src.includes("show(settingsTab(") && src.includes("if (!held) { say(pending); pending = ''; }"));
ok('a refine keeps the page-wide dirty flag on submit and fetches the revised row on success',
  src.indexOf("dirty = Array.prototype.some.call(view.querySelectorAll('[data-refine-text]')") > src.indexOf("post('/actions/' + seg(rid) + '/refine'")
  && src.indexOf("refresh(true);", src.indexOf("post('/actions/' + seg(rid) + '/refine'")) < src.indexOf("} else if (el) el.textContent = (d && d.note) || 'not refined';")
  && !src.slice(src.indexOf("b.dataset.refine) {"), src.indexOf("post('/actions/' + seg(rid) + '/refine'")).includes('dirty = false'));
// following Armillary (version 96): the card lists each setting, offers
// a way back for one picked by hand, and is absent without Armillary
const armWeek = (a) => settingsHtml({ kinds: {} }, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], {}, {}, { armillary: a });
const armOn = armWeek({ offered: true, rev: 3, mode: 'lease', settings: {
  generator: { following: true, applied: true, model: 'g/1' }, mail: { following: false, applied: true, model: 'mine/1' } } });
ok('the Armillary card names the vendor\'s model and offers the way back for a hand pick',
  armOn.includes('<h2>Where the thinking runs</h2>') && armOn.includes('<code>g/1</code>')
  && armOn.includes('data-follow-armillary="mail"') && armOn.includes('data-follow-armillary=""'));
// the generator's model and its address and key follow apart (version 106)
const armSplit = armWeek({ offered: true, mode: 'lease', rev: 1, settings: { generator: { following: false, own_key: false, applied: true, model: 'm/own' }, mail: { following: true, applied: true, model: 'z/1' } } });
ok('the job table says the generator runs your model on your vendor\'s key', armSplit.includes('<td data-label="Job">Proposals</td><td data-label="Model"><code>m/own</code></td><td data-label="From">Picked by hand, on your vendor\'s address and key</td>') && armSplit.includes('data-follow-armillary="generator"'));
ok('a job followed is Armillary\'s and is picked by hand where its model is typed', armSplit.includes('<td data-label="Job">Mail reader</td><td data-label="Model"><code>z/1</code></td><td data-label="From">Armillary</td><td data-label="">' + '<a class="btn s q" href="#settings/readers">Pick by hand</a>')
  && armSplit.includes('<td data-label="Job">Place lookups</td><td data-label="Model"><code>Brave Search</code>'));
ok('a ship whose Armillary offers nothing has no way back to follow, and says its jobs are its own',
  !armWeek({ offered: false }).includes('data-follow-armillary') && !armWeek(undefined).includes('data-follow-armillary') && armWeek(undefined).includes('<td data-label="From">Your own</td>') && armWeek(undefined).includes('No Armillary vendor is offering models'));
// the browsing reader (version 98)
const brNone = SETT({ browsing: { enabled: true, model: '', exclude: ['news.example'], interval_hours: 3 } });
const brSet = SETT({ browsing: { enabled: true, model: 'zdr/one', exclude: [], interval_hours: 3 },
  browsing_last: { pass_at: '2026-10-09T12:00:00Z', unread: 12, tied: 3, sent: 3, filed: 2, trimmed: 4, notes: ['gate: worth reading'] } });
ok('with no model the browsing card says pages wait, and lists the sites the owner left out',
  brNone.includes('No zero-retention model yet') && brNone.includes('news.example') && brNone.includes('data-save-browsing="1"') && brNone.includes('data-browsing-wake="1"'));
ok('with a model the card says what the last pass did',
  !brSet.includes('No zero-retention model yet') && brSet.includes('12 new pages, 3 tied to something, 3 read by the model, 2 filed, 4 old texts trimmed') && brSet.includes('gate: worth reading'));
ok('the card says what the owner has been into lately', SETT({ browsing: { model: 'zdr/one' }, browsing_interests: { at: '2026-10-12T00:00:00Z', topics: [{ topic: 'woodworking', pages: 9 }, { topic: 'a <b>trip</b>', pages: 2 }] } })
  .includes('Lately you have been into woodworking, a &lt;b&gt;trip&lt;/b&gt;') && !SETT({ browsing: { model: 'zdr/one' } }).includes('Lately'));
ok('the settings view carries the browsing card', settingsHtml({}, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], {}, {},
  { browsing: { enabled: true, model: '' }, browsingLast: {} }).includes('<h2>Browsing</h2>'));
// backup & transfer (export/import)
const trSettings = settingsHtml({}, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], {}, {}, {});
ok('the settings view carries the backup & transfer card with export and import controls',
  trSettings.includes('id="transfer"') && trSettings.includes('data-export="1"')
  && trSettings.includes('type="file" name="bundle"') && trSettings.includes('data-import-check="1"'));
const trPrev = render.importPreview({
  from_ship: '~ricsul-bilwyt', exported_at: '2026-12-09T21:00:00Z', version: 154,
  bodies: 42, observations: 510, actions: 19, docs: 58,
  existing_bodies: 3, existing_actions: 2, confirm: 'deadbeef'
}, 'backup<1>.jam');
ok('import preview shows counts, escaped filename, overwrite warning and confirm/cancel buttons',
  trPrev.includes('backup&lt;1&gt;.jam') && trPrev.includes('<code>~ricsul-bilwyt</code>')
  && trPrev.includes('42 bodies, 510 observations, 19 actions, 58 docs.')
  && trPrev.includes('replace 3 existing bodies and 2 existing actions')
  && trPrev.includes('data-import-apply="1"') && trPrev.includes('data-import-cancel="1"'));
const trEmpty = render.importPreview({
  from_ship: '~ricsul-bilwyt', bodies: 10, observations: 20, actions: 1, docs: 58,
  existing_bodies: 0, existing_actions: 0, confirm: '12345678'
}, 'fresh.jam');
ok('import preview omits overwrite warning when target ship is empty',
  !trEmpty.includes('existing bodies') && trEmpty.includes('Active shares will be cleared on import.'));
// hardening regressions
const crlfEv = render.sseEvent('event: new /rev\r\ndata: 123\r\ndata: 456\r\n');
ok('sseEvent handles CRLF and multi-line data', crlfEv.name === 'new /rev' && crlfEv.data === '123\n456');
const locAlwaysAndAsk = render.locationCard({
  out: [{ ship: '~sampel', always: true, exact: true }],
  asks: [{ ship: '~bus', asked: '2026-10-08T20:00:00Z' }],
  peers: [{ ship: '~sampel', name: 'Sampel' }],
});
ok('locationCard renders always grants and incoming asks with accept/decline',
  locAlwaysAndAsk.includes('Until stopped')
  && locAlwaysAndAsk.includes('data-loc-accept="~bus"')
  && locAlwaysAndAsk.includes('data-loc-decline="~bus"'));
ok('KIND_COLORS includes sphere and settings wake timers respect editing()',
  src.includes("sphere: '#0f766e'")
  && !src.includes('setTimeout(function () { refresh(true); }, 15000)')
  && src.includes("post('/preferences', { style: style.trim(), preferences: lines }, 'PUT')")
  && src.includes('isFilterControl(el)'));
const srHtml = render.searchCard({
  query: 'acme', total_bodies: 1, total_actions: 1,
  bodies: [{ id: 'person/alice', kind: 'person', name: 'Alice', match_in: ['employer'] }],
  actions: [{ id: 'a1', kind: 'task', title: 'Call Acme', status: 'proposed' }],
}, 'acme');
ok('searchCard renders body and action matches and explorer includes search box',
  srHtml.includes('#body/person/alice') && srHtml.includes('(employer)')
  && srHtml.includes('Call Acme') && xHtml.includes('id="explore-search"'));
const rulesHtml = render.setRules({ rules: [{ id: 'r-1', effect: 'approve', kind: 'calendar', sphere: 'sphere/work', until: 'when-closed', situation: 'situation/trip' }] });
ok('a rule and a struck fact show names once the state is held, and the state fills both when it comes late',
  render.setRules({ rules: [{ id: 'r-2', effect: 'propose', kind: 'message', about: 'person/alice' }] }, { bodies: [{ id: 'person/alice', name: 'Alice' }] }).includes('about Alice')
  && render.settingsTab('rules', { policy: {}, corrections: [{ id: 'c1', subject: 'person/alice', attr: 'a', value: 'b' }] }, null).includes('data-state-slot="struck" style="display:contents"><section')
  && /var struck = cold && [^}]*if \(struck\) fillRules\(\);[^}]*setStruck\(doc\.corrections, lastState\)/.test(src) && src.includes('fillStateSlots(cold);'));
ok('a row in Settings goes when its button is done with it, and stays gone', !/closest\('li'\); if \(li\) li\.remove/.test(src) && src.includes("held.corrections = held.corrections.filter("));
ok('the proposals switch names what it does, not a state it may not be in', !src.includes('Proposals are on'));
ok('rulesCard renders standing rules, inbox offers always allow, and settings offers pause toggle',
  rulesHtml.includes('Calendar events in sphere/work') && rulesHtml.includes('Until situation/trip closes') && rulesHtml.includes('data-drop-rule="r-1"')
  && inboxHtml.includes('data-approve-rule="')
  && settingsHtml({}, {}, {}, {}, {}, {}, {}, {}, {}, {}, [], [], {}, {}, {}, {}, {}, {}, [], [], [], {}, {}, { rhythm: { paused: true } }).includes('data-pause-toggle="0">Resume</button>'));
const prepHtml = render.prepCard({
  participants: [{ id: 'person/alice', name: 'Alice', relationship: 'colleague' }],
  owe_them: [{ title: 'review deck' }],
  waiting_on_them: [{ value: { ref: 'person/alice' }, since: '2026-10-01T10:00:00Z' }],
});
{ const me = { id: 'person/me', kind: 'person', name: 'Robin' }, sit = { id: 'situation/trip', kind: 'situation', name: 'Trip', attrs: { status: { value: 'open' }, 'waiting-on': { value: { ref: 'person/me' } }, needs: { value: 'A car' } }, observations: [{ id: 'o1', attr: 'needs', status: 'live', value: 'A car', at: '2026-12-25T10:00:00Z', source: { kind: 'dump', id: '1798237293240-0xedb5' } }] };
  const st = { me: 'person/me', bodies: [me, sit], actions: [] }, h = render.thingBody ? render.thingBody(sit, st) : '';
  ok('waiting on the owner is their own move, in Prep, on the page and in the list', !/Waiting on/.test(render.prepCard({ participants: [{ id: 'person/a', name: 'A' }], waiting_on_them: [{ value: { ref: 'person/me' }, since: '2026-12-25T10:00:00Z' }] }, 'situation/trip', st))
    && />Alice<\/a>/.test(render.prepCard({ waiting_on_them: [{ value: { ref: 'person/alice' }, since: '2026-12-25T10:00:00Z' }] }, 'x', { bodies: [{ id: 'person/alice', name: 'Alice' }] }))
    && render.thingStanding(sit, st).includes('Yours') && !render.thingStanding(sit, st).includes('Waiting on') && render.knownFor(sit, { 'person/me': me }, 'person/me') === 'Needs a car');
  const tl = render.thingTimeline(sit, st); ok('the timeline names where a fact came from, with the id on hover', tl.includes('title="1798237293240-0xedb5"') && !tl.includes('> 1798237293240'));
  ok('what a brief could not do is said once, in words', render.briefLines({ text: 'Suggestions\nNothing to add.', said: 'Nothing to add.', notes: ['no model configured'] }).join('|') === 'No model is set up, so it suggests nothing. Set one up in Settings.'); }
ok('a note that is only part of a line in the brief is kept', render.briefLines({ text: 'Reviewed 12 items\n- Two are late', notes: ['2 items', 'Two are late'] }).join('|') === '2 items');
{ const t = (preview) => render.dumpLists([{ id: 'x', status: 'filed', preview, target: 7 }], { bodies: [] });
  const a = t('WEBVTT\nKind: captions\nLanguage: en\n\n1\n00:01.000 --> 00:02.000 align:start\nHi there'), b = t('WEBVTT\r\nKind: captions\r\n\r\n00:01.000 --> 00:02.000 align:start\r\nHi there');
  ok('a subtitle file is named by its first spoken line, not its header', [a, b].every((h) => h.includes('<b>Hi there</b>'))); }
const radarHtml = render.radarCard({
  stale_waiting: [{ id: 'situation/s1', name: 'Roof', waiting_on: 'person/bob', since: '2026-10-01T10:00:00Z' }],
  upcoming_renewals: [{ id: 'org/cloud', name: 'Cloud', renews_on: '2026-12-20', amount: '$99' }],
});
ok('prepCard and radarCard render dossier and radar alerts',
  prepHtml.includes('<h2>Prep</h2>') && prepHtml.includes('review deck')
  && radarHtml.includes('Roof') && radarHtml.includes('Cloud') && radarHtml.includes('data-chase="situation/s1"'));
const tmplHtml = render.setTemplates({ trip: { name: 'Trip', steps: [{ title: 'Book' }, { title: 'Pack' }] } });
const waitInbox = render.inbox([{ id: 'w1', kind: 'task', title: 'Pack bags', status: 'waiting', proposed: '', by: 'owner', about: [], payload: { depends_on: 'step-1' }, history: [] }], null, undefined, 'approved');
ok('templatesCard renders templates and inbox shows waiting prerequisite',
  tmplHtml.includes('Trip') && tmplHtml.includes('2 steps') && tmplHtml.includes('data-apply-template="trip"')
  && waitInbox.includes('waiting on step-1'));
const msgInbox = render.inbox([{ id: 'm1', kind: 'message', title: 'Ping', status: 'proposed', proposed: '', by: 'agent', about: ['person/alice'], payload: { to: 'person/alice', channel: 'telegram' }, history: [] }]);
ok('always-allow includes message channel, confirms before saving, and settings rule/pause updates avoid refresh(true)',
  msgInbox.includes('&quot;channel&quot;:&quot;telegram&quot;')
  && src.includes("confirm('Approve this action and automatically approve future actions matching:")
  && src.includes('function fillRules()')
  && src.includes("api('/rules/' + seg(b.dataset.dropRule), { method: 'DELETE' }).then(function () { say('rule removed'); fillRules(); })")
  && src.includes("prompt('Start date or time (YYYY-MM-DD, optional):')")
  && !src.slice(src.indexOf('b.dataset.pauseToggle !== undefined'), src.indexOf('b.dataset.move')).includes('refresh(true)'));
const reinsHtml = render.setReins({
  available: true,
  config: { enabled: true, fallback_openrouter: true, host: '~nec', agent: 'claude-code', model: 'claude-sonnet-5-5', account: '' },
  hosts: [{ ship: '~nec', harness: 'up', agents: ['claude-code', 'hermes'] }],
  active_target: { host: '~nec', agent: 'claude-code' },
});
ok('reinsCard renders host status, active target, config inputs, save and test controls',
  reinsHtml.includes('Reins (subscriptions)') && reinsHtml.includes('~nec [up] (claude-code, hermes)')
  && reinsHtml.includes('data-save-reins="1"') && reinsHtml.includes('data-test-reins="1"'));
const dumpHtml = render.captureTab('dump', { dumps: [
  {
    id: 'd-ask', status: 'needs_target', kind: 'transcript', title: 'Q4 <Sync>', created: '2026-12-14T15:00:00Z',
    text_len: 1200, preview: 'Alice: we need the deck', summary: 'Discussed Q4 deck.',
    question: 'Which situation does this belong to?',
    candidates: [{ id: 'situation/launch', name: 'Q4 Launch', reason: 'Same project' }],
    suggested_new: { name: 'Q4 Deck Review', sphere: 'sphere/work' },
  },
  {
    id: 'd-done', status: 'filed', kind: 'chat-log', title: 'Chat', created: '2026-12-14T14:00:00Z',
    target: 'situation/launch', created_situation: true, filed_obs: 3, filed_acts: 1, summary: 'Filed cleanly.',
    truncated: true,
  },
  {
    id: 'd-err', status: 'error', kind: 'notes', title: 'Failed Dump', created: '2026-12-14T13:00:00Z',
    error: 'model answered 503',
  },
], state: { bodies: [{ id: 'situation/launch', kind: 'situation', name: 'Q4 Launch' }, { id: 'sphere/work', kind: 'sphere', name: 'Work' }] } });
ok('dumpView renders paste box, clarification candidates, create-new form, and recent filed dumps',
  dumpHtml.includes('id="dump-text"') && dumpHtml.includes('data-dump-send="1"')
  && dumpHtml.includes('<h2>Needs a word from you</h2>') && dumpHtml.includes('Q4 &lt;Sync&gt;')
  && dumpHtml.includes('<optgroup label="Suggested"><option value="situation/launch" title="Same project">Q4 Launch</option></optgroup>') && dumpHtml.includes('data-dump-create-id="d-ask"')
  && dumpHtml.includes('(new situation)') && /3 facts, 1 action(?!s)/.test(dumpHtml));
{ const h = render.dumpLists([{ id: 'x', status: 'error', kind: 'notes', preview: 'The cover is <in> the shed\nmore' }, { id: 'y', status: 'filed', kind: 'notes', target: 'situation/roof-meeting' }], { bodies: [] });
  ok('text with no title is listed by how it begins, and a thing that is gone by plain words', h.includes('<b>The cover is &lt;in&gt; the shed</b>') && h.includes('<b>Notes</b>') && h.includes('>Roof meeting</a>') && !h.includes('>situation/roof')); }
{ const h = render.dumpLists([{ id: 'x', status: 'filed', title: '  ', preview: 'WEBVTT\n\n1\n00:01 --> 00:02\nHello all', target: 7 }, { id: 'y', status: 'filed', preview: 'a'.repeat(58) + '\u{1F600}\u{1F600}\u{1F600}' }], { bodies: [] });
  ok('a blank title, subtitles, a long line with a face in it and an odd target still read well', h.includes('<b>Hello all</b>') && h.includes('a\u{1F600}…</b>')); }
const dumpUnmatched = render.captureTab('dump', { dumps: [
  {
    id: 'd-sp', status: 'needs_target', kind: 'notes', title: 'Hobby', created: '2026-12-14T15:00:00Z',
    text_len: 500, preview: 'notes', summary: 's', question: 'Where?',
    suggested_new: { name: 'Boat', sphere: 'sphere/boating' },
  },
], state: { bodies: [{ id: 'situation/launch', kind: 'situation', name: 'Q4 Launch' }] } });
ok('dumpView guards picker placeholder, unmatched sphere, truncation notice, retry button, poll focus, and byte clipping',
  dumpHtml.includes('<option value="">Pick a body\u2026</option>')
  && dumpHtml.includes('Clipped to 28 KB for extraction')
  && dumpHtml.includes('data-dump-retry="d-err"')
  && dumpUnmatched.includes('Choose sphere (suggested: sphere/boating)')
  && src.includes('!dumpListsEditing() && !dirty')
  && src.includes('function clipUtf8Bytes(')
  && src.includes("dirty = false; say('Reins settings saved'); fillReins(true)"));

// co-owner ships (Phase 1)
const coPrimary = {
  mode: 'primary',
  ships: [{ ship: '~nec', label: 'work', added: '2026-12-15T16:00:00Z', last_seen: '2026-12-15T16:25:00Z' }],
  offers: [],
  local_version: 160,
};
const coOffers = {
  mode: 'primary',
  ships: [],
  offers: [{ host: '~zod', label: 'work', pair_id: 'p-1', at: '2026-12-15T16:00:00Z' }],
  local_version: 160,
};
const coDelegate = {
  mode: 'delegate',
  primary: '~zod',
  connected: '2026-12-15T16:00:05Z',
  last_seen: '2026-12-15T16:25:00Z',
  primary_version: 161,
  local_version: 160,
  permission_wait: false,
  error: '',
};
const coErr = Object.assign({}, coDelegate, { error: 'primary ship ~zod did not answer in time' });
const coPerm = Object.assign({}, coDelegate, { permission_wait: true });
ok('byWho formats owner/~ship cleanly with label fallback',
  render.byWho('owner/~nec', state, coPrimary).includes('you (work)')
  && render.byWho('owner/~nec', state, coPrimary).includes('title="from ~nec"')
  && render.byWho('owner/~bud', state, coPrimary).includes('you (~bud)'));
const cardP = render.ownersCard(coPrimary, state);
const cardO = render.ownersCard(coOffers, state);
// a ship paired once before keeps its old last seen, and a new invite still waits for its answer
const cardAgain = render.ownersCard({ mode: 'primary', offers: [], ships: [{ ship: '~nec', added: '2026-12-15T17:00:00Z', last_seen: '2026-12-15T16:25:00Z' }] }, state);
ok('an invite to a ship paired before waits until the ship answers it',
  cardAgain.includes('Not answered yet') && cardAgain.includes('data-waiting="1"') && !cardAgain.includes('Connected') && cardP.includes('Connected'));
const cardD = render.ownersCard(coDelegate, state);
ok('ownersCard renders primary list, incoming offers, and delegate status',
  cardP.includes('data-owner-drop="~nec"') && cardP.includes('data-owner-add="1"')
  && cardO.includes('data-owner-accept="~zod"') && cardO.includes('data-owner-decline="~zod"')
  && cardD.includes('Connected as co-owner to <code>~zod</code>') && cardD.includes('data-owner-leave="1"')
  && !cardD.includes('data-owner-add="1"'));
ok('ownerBanner distinguishes permission wait, unreachable error, and version mismatch',
  render.ownerBanner(coPerm).warn && render.ownerBanner(coPerm).html.includes('/orrery/')
  && render.ownerBanner(coErr).warn && render.ownerBanner(coErr).html.includes('data-owner-retry="1"')
  && !render.ownerBanner(coDelegate).warn && render.ownerBanner(coDelegate).html.includes('v161'));
const delKeys = render.keys([{ id: 'k1', name: 'Talon', by: 'talon', scope: { kinds: ['person'], actions: [], write: true }, made: '2026-12-15T00:00:00Z' }], { kinds: { person: {} } }, null, coDelegate);
ok('delegate mode disables key mint/revoke and backup export/import in UI',
  !delKeys.includes('data-mint="1"') && !delKeys.includes('data-revoke="k1"') && delKeys.includes('~zod')
  && !SETT({}, coDelegate).includes('data-export="1"') && SETT({}, coDelegate).includes('run only on the main ship, <code>~zod</code>'));
ok('calendar picker uses proxied /calendar/calendars route instead of local calendar desk',
  src.includes("fetch(API + '/calendar/calendars'"));

// ======================================================================
// The new page frame (lane A). Shared checks first, then one block per
// area, so the lanes that fill an area add to their own block only.
// ======================================================================
const fs = require('fs');
const html = fs.readFileSync(path.join(__dirname, '..', 'code', 'nex', 'orrery', 'orrery.html'), 'utf8');
const lib = fs.readFileSync(path.join(__dirname, '..', 'code', 'lib', 'orrery.hoon'), 'utf8');
const appHoon = fs.readFileSync(path.join(__dirname, '..', 'code', 'nex', 'orrery', 'app.hoon'), 'utf8');
// the sorted --name list of the first css block whose selector ends in sel
const tokens = (sel) => {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1].trim().endsWith(sel)) return [...m[2].matchAll(/(--[\w-]+)\s*:/g)].map((t) => t[1]).sort();
  }
  return [];
};

// ---- frame: addresses, areas, shared pieces ----
const at = (h) => { const r = render.route(h); return [r.area, r.tab, r.id].join('|'); };
ok('new addresses', at('') === 'today||' && at('#today') === 'today||' && at('#world/graph') === 'world|graph|'
  && at('#settings/rules') === 'settings|rules|' && at('#sharing/sphere/sphere/home/people') === 'sharing|people|sphere/home');
ok('every old address opens its new screen', at('#explore') === 'world|everything|' && at('#bodies') === 'world|everything|'
  && at('#body/thing/subaru') === 'world|thing|thing/subaru' && at('#inbox') === 'inbox||' && at('#dump') === 'capture|dump|'
  && at('#spheres') === 'sharing|spheres|' && at('#sharing') === 'sharing|spheres|' && at('#keys') === 'sharing|keys|'
  && at('#settings') === 'settings|assistant|');
ok('an unknown address opens Today', at('#nonsense/x') === 'today||');
ok('an old address keeps the old screen name', render.route('#bodies').name === 'bodies' && render.route('#explore').name === 'explore'
  && render.route('#spheres').name === 'spheres' && render.route('#sharing').name === 'sharing' && render.route('#keys').name === 'keys'
  && render.route('#body/thing/subaru').name === 'body' && render.route('#dump').name === 'dump' && render.route('#today').name === 'today');
ok('a tab can be asked for by address', at('#inbox/late') === 'inbox|late|' && at('#capture/pages') === 'capture|pages|' && at('#journal') === 'journal|day|');
ok('an address named like an Object property opens Today and needs only the state', ['#constructor', '#toString', '#__proto__', '#hasOwnProperty', '#today/constructor'].every((h) => { const r = render.route(h); return r.area === 'today' && r.name === 'today' && render.needs(r.area, r.tab, r.id, r.name).length > 0; }));
ok('a tab named like an Object property does not throw', ['#world/constructor', '#sharing/__proto__'].every((h) => { const r = render.route(h); return !!r.area && Array.isArray(render.needs(r.area, r.tab, r.id, r.name)); }));
ok('#bodies and #explore have different tokens', render.tokenOf(render.route('#bodies')) !== render.tokenOf(render.route('#explore')) && render.tokenOf(render.route('#world/graph')) === render.tokenOf(render.route('#world/graph')));
ok('a view is drawn from the tab cache while the rev holds, and the old card rule is gone', /tabCache\.get\(v\.token, lastRev\)/.test(src) && !/^\.card \{ background: var\(--card\)/m.test(css));
ok('seven areas in order', render.AREAS.map((a) => a.id).join() === 'today,inbox,world,capture,journal,sharing,settings');
ok('every area has a label and an icon', render.AREAS.every((a) => a.label && render.icon(a.icon).includes('<svg')));
ok('typed text survives a refresh', render.keepForm(true, false, true) && render.keepForm(false, true, true) && !render.keepForm(true, true, false));
ok('a wait shows stage and seconds', render.waitLine('Reading', 12).includes('Reading') && render.waitLine('Reading', 12).includes('12 s'));
ok('a wait with no stage still shows the seconds', render.waitLine('', 3).includes('3 s'));
ok('icons take the text colour and are hidden from readers', /aria-hidden="true"/.test(render.icon('inbox')) && render.icon('inbox').includes('currentColor'));
ok('no inline handlers', !/\son(click|input|change|submit)=/.test(src) && !/\son\w+=/.test(html));
ok('both themes have the same tokens', tokens(':root').length > 0 && tokens(':root').join() === tokens('[data-theme=dark]').join());
ok('the page keeps the strings the ship swaps in', html.includes('<link rel="stylesheet" href="/apps/orrery/orrery.css">') && html.includes('<script src="/apps/orrery/orrery.js"></script>'));
ok('the frame keeps its ids', ['status', 'owner-banner', 'inbox-count', 'dump-count', 'view'].every((i) => html.includes('id="' + i + '"')) && html.includes('<dialog'));
ok('one dialog element, no second script', (html.match(/<dialog/g) || []).length === 1 && (html.match(/<script/g) || []).length === 1);
ok('the bottom bar has Today, Inbox, World, Sharing and More', ['today', 'inbox', 'world', 'sharing'].every((a) => html.includes('data-bar="' + a + '"')) && html.includes('data-more'));
ok('links the ship writes need no address', !/\/apps\/orrery[^'"\s]*#/.test(appHoon + lib) && at('') === 'today||');
const tabsHtml = render.tabs('sharing', [['spheres', 'Spheres', 2], ['keys', 'Keys', 0]], 'keys');
ok('tabs mark the current one and link by address', tabsHtml.includes('href="#sharing/spheres"') && /href="#sharing\/keys"[^>]*aria-current="page"/.test(tabsHtml) && !/href="#sharing\/spheres"[^>]*aria-current/.test(tabsHtml));
ok('a page about one thing or one sphere stands without the tab bar', src.includes('tabsEl.hidden = !list.length || !!r.id;'));
const AT = Date.parse('2026-12-25T15:00:00Z'), told = (t) => render.fmtTime(t, AT), ago = (t) => render.when(t, AT);
ok('a stamp is told in plain words, with the year only when it is another one', told('2026-12-25T14:05:09Z') === 'today 14:05' && told('2026-12-24T09:10:00Z') === 'yesterday 09:10' && told('2026-12-26T08:00:00Z') === 'tomorrow 08:00'
  && told('2026-12-21T14:05:00Z') === '21 Dec 14:05' && told('2027-01-02T14:05:00Z') === '2 Jan 2027 14:05' && told('2026-12-21') === '21 Dec' && told('') === '' && told('<b>') === '&lt;b&gt;');
ok('when something happened is told by how long ago', ago('2026-12-25T14:59:40Z') === 'Just now' && ago('2026-12-25T14:48:00Z') === '12 min ago' && ago('2026-12-25T12:30:00Z') === '2 h ago' && ago('2026-12-24T09:00:00Z') === 'Yesterday'
  && ago('2026-12-21T09:00:00Z') === '21 Dec' && ago('2026-12-26T09:00:00Z') === 'Tomorrow' && ago('2026-12-25') === 'Today' && ago('') === '');
ok('tabs show a count only when there is one', tabsHtml.includes('>2<') && !tabsHtml.includes('>0<'));
ok('tabs escape their labels', !render.tabs('x', [['a', '<i>', 0]], 'a').includes('<i>'));
const cardHtml = render.card('Late <b>', '<p>x</p>', { icon: 'inbox', right: '<button>go</button>', cls: 'late' });
ok('a card has a heading, a body and the extras', cardHtml.includes('<h2>') && cardHtml.includes('<p>x</p>') && cardHtml.includes('<button>go</button>') && cardHtml.includes('late') && cardHtml.includes('<svg') && !cardHtml.includes('Late <b>'));
const dlgHtml = render.dialog('Stop sharing', '<p>They keep what they have.</p>', [{ label: 'Stop', attr: 'data-confirm', danger: true }, { label: 'Cancel', attr: 'data-close' }]);
ok('a dialog has a title, a body and buttons that carry data attributes', dlgHtml.includes('Stop sharing') && dlgHtml.includes('They keep what they have.') && dlgHtml.includes('data-confirm') && dlgHtml.includes('data-close') && !/\son\w+=/.test(dlgHtml));

// ---- frame: requests per screen, late answers, the cache ----
const OLD_REQUESTS = { explore: 3, bodies: 1, inbox: 1, spheres: 1, body: 2, dump: 2, settings: 1, keys: 2, sharing: 7 };
ok('Today loads no more than the old first screen', render.needs('today', '').length <= OLD_REQUESTS.explore);
ok('every old screen loads no more than it did', Object.keys(OLD_REQUESTS).every((k) => {
  const r = render.route({ explore: '#explore', bodies: '#bodies', inbox: '#inbox', spheres: '#spheres', body: '#body/thing/x', dump: '#dump', settings: '#settings', keys: '#keys', sharing: '#sharing' }[k]);
  return render.needs(r.area, r.tab, r.id, r.name).length <= OLD_REQUESTS[k];
}), Object.keys(OLD_REQUESTS).map((k) => k));
ok('a body asks for itself by id', render.needs('world', 'thing', 'thing/x', 'body')[0] === '/body/thing/x');
ok('an unknown screen needs only the state', render.needs('world', 'x', '', 'nosuch').join() === '/state');
ok('a late answer for another tab is dropped', !render.isCurrent('world/graph', 'world/map') && render.isCurrent('world/map', 'world/map'));
ok('an opened tab is drawn from its last answer until rev moves', (() => { const c = render.tabCache; c.put('a', 5, 'x');
  const same = c.get('a', 5) === 'x', moved = c.get('a', 6) === undefined; c.put('b', 1, 'y'); c.drop('b'); return same && moved && c.get('b', 1) === undefined; })());
ok('a silent main ship turns writes off', !render.mayWrite(coErr) && render.mayWrite(coDelegate) && !render.mayWrite(coPerm) && render.mayWrite(null) && render.mayWrite(coPrimary));

// ---- frame: every ship route has a place on the page ----
const shipRoutes = [...lib.matchAll(/&\(=\('(\w+)' meth\)\s+\?=\(\[%api ([^\]]*?)\s*~\] suffix\)\)/g)]
  .map((m) => m[1] + ' /' + m[2].trim().split(/\s+/).map((s) => s === '@' ? '@' : s.replace(/^%/, '')).join('/'));
// one row per route: text the script must hold, or { skip: why }.
// One block per area, so a lane edits only its own rows.
const COVER = {};
// ---- COVER: today and inbox ----
Object.assign(COVER, {
  'POST /act': "'/act'",
  'GET /actions': "'/actions?",
  'POST /actions/@': "'/actions/' +",
  'POST /actions/@/refine': "'/refine'",
  'POST /instruct': "'/instruct'",
  'POST /generate': "'/generate'",
  'POST /actions/@/assign': "'/assign'",
  'POST /actions/@/priority': "'/priority'",
  'POST /actions/@/snooze': "'/snooze'",
  'POST /actions/@/due': "'/due'",
});
// ---- COVER: sharing ----
Object.assign(COVER, {
  'GET /sphere-preview': "'/sphere-preview?sphere='",
  'POST /share': "'/share'",
  'DELETE /share/@/@/@': "'/share/' +",
  'GET /shares': "'/shares'",
  'POST /accept': "'/accept'",
  'POST /decline': "'/decline'",
  'POST /sync': "'/sync'",
  'POST /clients': "'/clients'",
  'GET /clients': "'/clients'",
  'DELETE /clients/@': "'/clients/' +",
  'GET /location': "'/location'",
  'POST /sphere-share': "'/sphere-share'",
  'DELETE /sphere-share/@/@/@': "'/sphere-share/' +",
  'POST /sphere-accept': "'/sphere-accept'",
  'POST /private': "'/private'",
  'GET /pairing': "'/pairing'",
  'GET /private': "'/private?rows=1'",
  'POST /sphere-decline': "'/sphere-decline'",
  'POST /sphere-leave': "'/sphere-leave'",
  'POST /leave': "'/leave'",
  'POST /pairing': "'/pairing'",
  'POST /location/share': "'/location/share'",
  'DELETE /location/share/@': "'/location/share/' +",
  'POST /location/accept': "'/location/accept'",
  'POST /location/decline': "'/location/decline'",
  'GET /owners': "'/owners'",
  'POST /owners': "'/owners'",
  'DELETE /owners/@': "'/owners/' +",
  'POST /owners/accept': "'/owners/accept'",
  'POST /owners/decline': "'/owners/decline'",
  'POST /owners/leave': "'/owners/leave'",
});
// ---- COVER: world ----
Object.assign(COVER, {
  'GET /map': "'/map'",
  'GET /state': "'/state'",
  'GET /body/@/@': "'/body/' +",
  'GET /body/@/@/prep': "'/prep'",
  'GET /radar': "'/radar'",
  'DELETE /body/@/@': "'/body/' +",
  'GET /query': "'/query?",
  'GET /resolve': { skip: "for agents and keys, a name to an id" },
  'POST /observe': "'/observe'",
  'POST /retract': "'/retract'",
  'POST /bodies': { skip: "for agents and keys" },
  'POST /merge': "'/merge'",
  'POST /correct': "'/correct'",
  'GET /corrections': "'/corrections/'",
  'DELETE /corrections/@': "'/corrections/' +",
  'GET /watches': "'/watches'",
  'PUT /watches': "'/watches'",
  'GET /verdicts': { skip: "its answer comes inside GET /explore" },
  'GET /explore': "'/explore'",
  'GET /rows': "'/rows?",
  'GET /world': "'/world'",
  'POST /watches': "'/watches'",
  'DELETE /watches/@': "'/watches/' +",
});
// ---- COVER: capture and journal ----
Object.assign(COVER, {
  'GET /follows': "'/follows'",
  'POST /follow': { skip: "asked by name from a device" },
  'GET /follow': { skip: 'its row is in GET /follows and the situation is read from the state' },
  'POST /position': { skip: "comes from a device" },
  'POST /follow/wake': "'/follow/wake'",
  'POST /follow/stop': "'/follow/stop'",
  'POST /browsing': { skip: 'the browser extension sends its visits here' },
  'GET /browsing': "'/browsing'",
  'GET /browsing/settings': "'/browsing/settings'",
  'PUT /browsing/settings': "'/browsing/settings'",
  'GET /browsing/last': { skip: 'its answer comes inside GET /settings' },
  'POST /browsing/wake': "'/browsing/wake'",
  'GET /browsing/page': "'/browsing/page?",
  'GET /browsing/recent': "'/browsing/recent'",
  'POST /browsing/file': "'/browsing/file'",
  'POST /browsing/unrelate': "'/browsing/unrelate'",
  'POST /browsing/place': "'/browsing/place'",
  'GET /brief/last': { skip: 'its answer comes inside GET /settings' },
  'GET /briefs': "'/briefs'",
  'GET /briefs/@': "'/briefs/'",
  'GET /reviews': "'/reviews'",
  'GET /reviews/@': "'/reviews/'",
  'GET /brief/map': "'/brief/map?",
  'POST /health': { skip: 'comes from the phone' },
  'GET /health': "'/health'",
  'POST /work': { skip: 'comes from the computer' },
  'GET /work': "'/work'",
  'GET /review/last': { skip: 'its answer comes inside GET /settings' },
  'POST /review/wake': "'/review/wake'",
  'GET /evening/last': "'/evening/last'",
  'GET /weather': "'/weather'",
  'POST /brief/wake': "'/brief/wake'",
  'GET /dumps': "'/dumps'",
  'GET /dumps/@': "'/dumps/' +",
  'POST /dump': "'/dump'",
  'POST /dumps/@/assign': "'/assign'",
  'POST /dumps/@/retry': "'/retry'",
  'DELETE /dumps/@': "'/dumps/' +",
  'GET /brief': { skip: "for agents and keys" },
});
// ---- COVER: settings ----
Object.assign(COVER, {
  'GET /log': "'/log'",
  'GET /settings': "'/settings'",
  'GET /preferences': "'/preferences'",
  'POST /unalias': "'/unalias'",
  'PUT /preferences': "'/preferences'",
  'GET /schema': "'/schema'",
  'PUT /schema': "'/schema'",
  'GET /policy': "'/policy'",
  'PUT /policy': "'/policy'",
  'GET /rules': "'/rules'",
  'POST /rules': "'/rules'",
  'DELETE /rules/@': "'/rules/' +",
  'POST /pause': "'/pause'",
  'GET /templates': "'/templates'",
  'PUT /templates/@': "'/templates/' +",
  'DELETE /templates/@': "'/templates/' +",
  'POST /templates/@/apply': "'/apply'",
  'GET /generator': "'/generator'",
  'PUT /generator': "'/generator'",
  'GET /armillary': { skip: "its answer comes inside GET /settings" },
  'POST /armillary/follow': "'/armillary/follow'",
  'GET /generator/last': { skip: 'its answer comes inside GET /settings' },
  'POST /reconcile': "'/reconcile'",
  'GET /reconcile/last': { skip: 'its answer comes inside GET /settings' },
  'GET /telegram': "'/telegram'",
  'PUT /telegram': "'/telegram'",
  'GET /telegram/last': { skip: 'its answer comes inside GET /settings' },
  'POST /telegram/webhook': "'/telegram/webhook'",
  'GET /telegram/webhook': "'/telegram/webhook'",
  'POST /telegram/wake': "'/telegram/wake'",
  'GET /chat': "'/chat'",
  'PUT /chat': "'/chat'",
  'GET /chat/last': { skip: 'its answer comes inside GET /settings' },
  'POST /chat/wake': "'/chat/wake'",
  'GET /chat/peek': "'/chat/peek'",
  'GET /version': { skip: "checked by deploy scripts" },
  'GET /chat/lists': { skip: 'its answer comes inside GET /settings' },
  'GET /chat/dms': { skip: 'its answer comes inside GET /settings' },
  'GET /chat/channels': { skip: 'its answer comes inside GET /settings' },
  'POST /read': { skip: "a reader pushes here" },
  'DELETE /read/@': { skip: 'a sender takes back its own text; the ship offers no list of them' },
  'GET /travel': "'/travel'",
  'PUT /travel': "'/travel'",
  'GET /travel/last': { skip: 'its answer comes inside GET /settings' },
  'POST /travel/wake': "'/travel/wake'",
  'GET /read/settings': "'/read/settings'",
  'PUT /read/settings': "'/read/settings'",
  'GET /read/last': { skip: 'its answer comes inside GET /settings' },
  'POST /read/wake': "'/read/wake'",
  'GET /mail': "'/mail'",
  'PUT /mail': "'/mail'",
  'GET /mail/last': { skip: 'its answer comes inside GET /settings' },
  'POST /mail/wake': "'/mail/wake'",
  'GET /nudge/last': { skip: 'its answer comes inside GET /settings' },
  'GET /rhythm': "'/rhythm'",
  'GET /outdoors': "'/outdoors'",
  'PUT /outdoors': "'/outdoors'",
  'POST /geocode/wake': { skip: "a job, woken by the ship" },
  'GET /search': "'/search'",
  'PUT /search': "'/search'",
  'PUT /rhythm': "'/rhythm'",
  'POST /nudge/wake': "'/nudge/wake'",
  'GET /exec/last': { skip: 'its answer comes inside GET /settings' },
  'GET /calendar/last': { skip: 'its answer comes inside GET /settings' },
  'POST /exec/wake': "'/exec/wake'",
  'GET /export': "'/export'",
  'POST /import': "'/import?",
  'GET /reins': "'/reins'",
  'PUT /reins': "'/reins'",
  'POST /reins/test': "'/reins/test'",
  'POST /reins/wake': "'/reins/wake'",
  'GET /reins/work': { skip: 'its answer comes inside GET /settings' },
  'PUT /reins/work': "'/reins/work'",
  'GET /reins/work/last': { skip: 'its answer comes inside GET /settings' },
  'GET /calendar/calendars': "'/calendar/calendars'",
});
const classes = (sheet) => [...new Set([...sheet.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}').matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((m) => m[1]))];
const unusedCss = classes(css).filter((c) => !new RegExp('(?<![\\w-])' + c + '(?![\\w-])').test(src + html));
ok('no unused styles', unusedCss.length === 0, unusedCss);
ok('the route list was read', shipRoutes.length === 178, shipRoutes.length);
ok('every ship route has a row', shipRoutes.filter((r) => !COVER[r]).length === 0, shipRoutes.filter((r) => !COVER[r]));
ok('no row for a route that is gone', Object.keys(COVER).filter((r) => !shipRoutes.includes(r)).length === 0, Object.keys(COVER).filter((r) => !shipRoutes.includes(r)));
ok('each covered route is used', Object.entries(COVER).filter(([, v]) => typeof v === 'string' && !src.includes(v)).length === 0, Object.entries(COVER).filter(([, v]) => typeof v === 'string' && !src.includes(v)).map(([k]) => k));
ok('no route is left for later', Object.values(COVER).every((v) => typeof v === 'string' || (v && typeof v.skip === 'string')));
ok('every skipped route has a reason', Object.values(COVER).every((v) => typeof v === 'string' || v.skip.length > 10));

// ---- checks: today and inbox ----
const snz = { ...inbox[0], id: 's1', payload: { snooze_until: '2099-01-01T00:00:00Z' } };
const qui = { ...inbox[0], id: 'q1', payload: { quiet: true } };
ok('snoozed leaves Waiting until its time', !render.inFilter(snz, 'waiting', NOW) && render.inFilter(snz, 'snoozed', NOW)
  && render.inFilter({ ...snz, payload: { snooze_until: '2000-01-01T00:00:00Z' } }, 'waiting', NOW));
ok('quiet drafts have their own filter', render.inFilter(qui, 'quiet', NOW) && !render.inFilter(qui, 'waiting', NOW));
ok('an action given to someone else is With others, not Waiting', (() => { const w = { ...inbox[1], payload: { assignee: { ref: 'person/sam' } } };
  return render.inFilter(w, 'assigned', NOW) && !render.inFilter(w, 'approved', NOW) && render.inFilter({ ...inbox[1], payload: { assignee: { ref: 'person/me' } } }, 'approved', NOW); })());
ok('a finished action is History only', render.inFilter({ ...inbox[0], status: 'done' }, 'history', NOW) && !render.inFilter({ ...inbox[0], status: 'done' }, 'waiting', NOW) && !render.inFilter(inbox[0], 'history', NOW));
ok('late is its own filter, and a late action is still under its own status', render.inFilter(hiLate, 'late', NOW) && render.inFilter(hiLate, 'approved', NOW) && !render.inFilter(hiLate, 'waiting', NOW) && !render.inFilter(plainLate, 'late', NOW));
ok('a message says it will be sent', /send/i.test(render.yesDoes(inbox[0])));
ok('a task says nothing is sent', /nothing is sent/i.test(render.yesDoes({ ...inbox[1], status: 'proposed' })));
ok('a yes names the person it sends to', render.yesDoes({ kind: 'message', status: 'proposed', payload: { to: 'person/sam', channel: 'telegram' } }, byIdSh).includes('to Sam by telegram'));
ok('every action kind has its own sentence, and an unknown kind is named', ['task', 'note', 'message', 'calendar', 'resolve', 'merge', 'delete', 'fact', 'correct', 'preference']
  .every((k) => !render.yesDoes({ kind: k, status: 'proposed', payload: {} }).includes('"' + k + '"')) && render.yesDoes({ kind: 'zap', status: 'proposed' }).includes('"zap"'));
ok('an approved action says it waits to be carried out', /carry it out/.test(render.yesDoes({ kind: 'task', status: 'approved' })));
ok('each filter has an empty line', ['waiting', 'approved', 'late', 'snoozed', 'quiet', 'assigned', 'done', 'dismissed', 'failed', 'history'].every((f) => render.inboxList([], state, f, NOW).includes('Nothing')));
const listHtml = render.inboxList([inbox[0], snz, qui], state, 'waiting', NOW, { open: { p1: true } });
ok('the list shows what a yes does under the title, and leaves out the snoozed', listHtml.includes('<p class="sec">Sends this message') && !listHtml.includes('data-id="s1"') && !listHtml.includes('<details data-act'));
ok('every control the old Inbox had is still there', ['data-move="p1:approved"', 'data-move="p1:dismissed"', 'data-refine="p1"', 'data-refine-text="p1"', 'data-approve-rule="p1"', 'data-assign="'].every((x) => render.inboxList([{ ...inbox[0], kind: 'task', due: '2026-10-19T10:00:00Z' }], state, 'waiting', NOW).includes(x)), 'p1')
ok('a task keeps its assign and priority controls', true
  && render.inboxList([{ ...inbox[1], status: 'proposed', due: '2026-10-19T10:00:00Z' }], state, 'waiting', NOW).includes('data-assign="a1"')
  && render.inboxList([{ ...inbox[1], status: 'proposed', due: '2026-10-19T10:00:00Z' }], state, 'waiting', NOW).includes('data-priority="a1"')
  && render.inboxList([{ ...inbox[1], status: 'proposed', due: '2026-10-19T10:00:00Z' }], state, 'waiting', NOW).includes('data-snooze-set="a1"')
  && render.inboxList([{ ...inbox[1], status: 'proposed', due: '2026-10-19T10:00:00Z' }], state, 'waiting', NOW).includes('data-due-open="a1"')
  && render.inboxList([{ ...inbox[1], status: 'proposed' }], state, 'waiting', NOW).includes('data-instruct-text="|a1"') === true);
ok('a snoozed action can be woken', render.inboxList([snz], state, 'snoozed', NOW).includes('data-snooze-clear="s1"') && !render.inboxList([inbox[0]], state, 'waiting', NOW).includes('data-snooze-clear'));
const inboxScreen = render.inbox([inbox[0], snz, qui], state, NOW, 'quiet');
ok('the Inbox has filters as links, the current one marked, with counts, a catch-up and a new action', inboxScreen.includes('href="#inbox/quiet" aria-current="page"') && inboxScreen.includes('href="#inbox"') && !/href="#inbox" aria-current/.test(inboxScreen)
  && inboxScreen.includes('href="#inbox/failed"') && /Snoozed <span class="count">1<\/span>/.test(inboxScreen) && inboxScreen.includes('data-catch-up="1"') && inboxScreen.includes('data-new-action="1"'));
ok('the History filter has its own address, screen and request', render.route('#inbox/history').name === 'inbox:history' && render.route('#inbox/late').name === 'inbox:late' && render.route('#inbox').name === 'inbox'
  && render.needs('inbox', 'history', '', 'inbox:history').join() === '/state,/actions?status=all&limit=200' && render.needs('inbox', '').join() === '/state');
ok('Today reads the state and the settings', render.needs('today', '', '', 'today').join() === '/state,/settings');
const todaySet = { generator_last: { at: '2026-10-18T20:48:00Z' }, weather_last: { note: 'Rain after 3 PM', alerts: 1, forecast_at: '2026-10-18T20:00:00Z' },
  travel_last: { next: { name: 'Swim <b>practice</b>', starts: '2026-10-18T22:45:00Z', leave_by: '2026-10-18T22:12:00Z', minutes: 31, typical_minutes: 19, via: 'Main Street', incident: 'Crash on Main Street' } },
  nudge_last: { day: '2026-10-18', sent: [{ title: 'Free now: Reading?', at: '2026-10-18T11:40:00Z', pushed: true }] }, brief_last: { day: '2026-10-18', at: '2026-10-18T11:00:00Z', text: 'Swim moved to 15:45 <i>today</i>' } };
const tState = { ...state, actions: [inbox[0], hiLate] };
const todayHtml = render.today(tState, [inbox[0], hiLate], todaySet, NOW);
ok('Today counts what needs you', todayHtml.includes('Waiting for your yes') && todayHtml.includes('Late') && todayHtml.includes('Open situations') && /<span class="n">1<\/span><span class="lbl">Waiting for your yes/.test(todayHtml));
ok('Today greets by the hour, and says the day', todayHtml.includes('Good evening') && todayHtml.includes('Sunday 18 October, 21:00'));
ok('Today shows the late card, the situations, a yes to give, the brief, time to leave, weather and nudges', ['<h2>Late</h2>', '<h2>Situations</h2>', 'Dinner at eight', '<h2>Waiting for your yes</h2>', 'The latest brief', 'Time to leave', '22:12', 'Weather', 'Rain after 3 PM', 'Nudges, 1 of 3 today', 'Thought ']
  .every((x) => todayHtml.includes(x)), todayHtml.length);
ok('Today leaves out a part with nothing in it', (() => { const h = render.today({ ...state, situations: [], actions: [] }, [], {}, NOW);
  return !h.includes('<h2>Late</h2>') && !h.includes('Time to leave') && !h.includes('<h2>Weather</h2>') && !h.includes('Nudges,') && !h.includes('The latest brief') && !h.includes('<h2>Situations</h2>') && !h.includes('<h2>Waiting for your yes</h2>'); })());
ok('Today has the bar and the four tiles linking to their screens', todayHtml.includes('data-bar-mode="find"') && todayHtml.includes('data-bar-go="1"') && todayHtml.includes('Ctrl K') && ['#inbox', '#inbox/late', '#world', '#world/look'].every((h) => todayHtml.includes('class="tile" href="' + h + '"')));
ok('an empty Today says so', render.today({ bodies: [], situations: [], actions: [] }, [], {}, NOW).includes('Nothing needs you'));
ok('Today escapes names, the brief and the time to leave', !todayHtml.includes('<b>Subaru</b>') && !todayHtml.includes('<b>practice</b>') && !todayHtml.includes('<i>today</i>') && todayHtml.includes('Swim &lt;b&gt;practice&lt;/b&gt;') && todayHtml.includes('&lt;i&gt;today&lt;/i&gt;'));
ok('Today lists the stops that start today', (() => { const st = { bodies: [{ id: 'situation/swim', kind: 'situation', name: 'Swim', attrs: { starts: { value: '2026-10-18T22:45:00Z' } } }, { id: 'situation/later', kind: 'situation', name: 'Later', attrs: { starts: { value: '2026-10-20T22:45:00Z' } } }], situations: ['situation/swim', 'situation/later'], actions: [] };
  const h = render.today(st, [], {}, NOW); return h.includes('<h2>Today</h2>') && h.includes('22:45 Swim') && !h.includes('22:45 Later'); })());
ok('Today shows what changed last, newest first', (() => { const st = { bodies: [{ id: 'person/lena', kind: 'person', name: 'Lena', attrs: { phone: { value: '1', at: '2026-10-17T10:00:00Z' } } }, { id: 'person/sam', kind: 'person', name: 'Sam', attrs: { phone: [{ value: '2', at: '2026-10-18T10:00:00Z' }] } }], situations: [], actions: [] };
  const h = render.today(st, [], {}, NOW); return h.includes('Recently changed') && h.indexOf('#body/person/sam') < h.indexOf('#body/person/lena'); })());
ok('Find asks the query route', render.barRequest('find', 'car keys').path === '/query?q=car%20keys' && render.barRequest('find', 'x').method === 'GET');
ok('Tell sends a dump', render.barRequest('tell', 'I sold the boat').path === '/dump' && render.barRequest('tell', 'I sold the boat').body.text === 'I sold the boat');
ok('Do sends an instruction, and never applies it from the bar', render.barRequest('do', 'book the dentist').path === '/instruct' && render.barRequest('do', 'book the dentist').body.apply === false);
ok('Do refuses more than 2000 bytes before sending', /2000/.test(render.barRequest('do', 'é'.repeat(1001)).error) && !render.barRequest('do', 'é'.repeat(1000)).error);
ok('empty text sends nothing', !!render.barRequest('tell', '  ').error && !!render.barRequest('find', '').error);
ok('no model links to Settings', render.askBar('do', null, { status: 503 }).includes('#settings/assistant'));
ok('a spent day is said', /calls/.test(render.askBar('do', null, { status: 429 })));
ok('a busy bar shows the stage and the seconds, and holds Go', (() => { const h = render.askBar('do', { stage: 'Waiting for the model', seconds: 7 }, null); return h.includes('Waiting for the model') && h.includes('7 s') && /data-bar-go="1" disabled/.test(h); })());
ok('the bar marks its mode and escapes what the ship found', (() => { const h = render.askBar('find', null, { query: 'x', total_bodies: 1, total_actions: 0, bodies: [{ id: 'thing/x', kind: 'thing', name: '<img src=x>', match_in: ['name'] }], actions: [] });
  return /data-bar-mode="find"[^>]*aria-pressed="true"/.test(h) && /data-bar-mode="do"[^>]*aria-pressed="false"/.test(h) && !h.includes('<img') && h.includes('href="#body/thing/x"'); })());
ok('Find says when nothing matches, and Do links its proposals to the Inbox', render.askBar('find', null, { query: 'zzz', bodies: [], actions: [] }).includes('Nothing matches zzz')
  && render.askBar('do', null, { reply: 'Done <b>', actions: [{ id: 'a' }, { id: 'b' }] }).includes('<a href="#inbox">2 proposals wait in the Inbox</a>') && !render.askBar('do', null, { reply: 'Done <b>', actions: [] }).includes('<b>'));
ok('a refusal from the ship is shown beside the bar, escaped', render.askBar('tell', null, { status: 400, error: 'text: <required>' }).includes('text: &lt;required&gt;'));
ok('the bar and Inbox controls are wired in the page', ['[data-bar-go]', '[data-bar-mode]', 'data-due-save', 'data-new-save', 'data-snooze-set', 'data-snooze-clear', 'data-catch-up', 'data-look-leave', 'data-look-nudge', 'data-make-brief'].every((x) => src.includes(x))
  && /e\.key\.toLowerCase\(\) === 'k'/.test(src) && src.includes("'/actions/' + seg(") && src.includes("'/due'") && src.includes("post('/act'"));
ok('nudges from another day are not called today\'s', (() => { const h = render.today(tState, [], { nudge_last: { day: '2026-10-17', sent: [{ title: 'Old', at: '2026-10-17T11:40:00Z' }] } }, NOW);
  return !/of 3 today/.test(h) && h.includes('2026-10-17') && h.includes('data-look-nudge'); })());
ok('a nudge that was not pushed says so', render.today(tState, [], { nudge_last: { day: '2026-10-18', sent: [{ title: 'Quiet', at: '2026-10-18T11:40:00Z', pushed: false }] } }, NOW).includes('Not pushed'));
ok('Time to leave goes once the thing has started', !render.today(tState, [], { travel_last: { next: { name: 'Swim', starts: '2026-10-18T20:45:00Z', leave_by: '2026-10-18T20:12:00Z', minutes: 31 } } }, NOW).includes('Time to leave'));
ok('See all carries no number, since the Inbox can hold more', todayHtml.includes('>See all</a>'));
ok('Tell and Do are refused while writes are off, and Find is not', ['tell', 'do'].every((m) => /turned off/.test(render.barRequest(m, 'x', false).error || '')) && !render.barRequest('find', 'x', false).error);
ok('what is typed in the bar is kept as it is typed', /'input'[\s\S]{0,160}bar-text[\s\S]{0,60}barText = /.test(src));
const twoPane = render.inboxList([inbox[0], { ...inbox[0], id: 'p2', title: 'Second' }], state, 'waiting', NOW, { pick: 'p2' });
ok('the Inbox lists every action on the left and marks the picked one', twoPane.includes('data-inbox-pick="p1" aria-pressed="false"') && twoPane.includes('data-inbox-pick="p2" aria-pressed="true"'));
ok('only the picked action is shown at desktop width, and the rest stay in the page', /class="act off" data-id="p1"/.test(twoPane) && /class="act" data-id="p2"/.test(twoPane) && twoPane.includes('data-refine-text="p1"'));
ok('with nothing picked, or a pick that is gone, the first is shown', [undefined, 'gone'].every((p) => /class="act" data-id="p1"/.test(render.inboxList([inbox[0], { ...inbox[0], id: 'p2' }], state, 'waiting', NOW, { pick: p }))));
ok('the Inbox narrows by kind, about and who proposed it', ['kind', 'about', 'by'].every((k) => twoPane.includes('data-inbox-sel="' + k + '"')));
ok('hidden hides whatever display a class sets', /\[hidden\] \{ display: none !important; \}/.test(css));
// ---- checks: sharing ----
// fixtures in the shape GET /api/shares and GET /api/state give
const NOWS = '2026-12-24T12:00:00Z';
const shS = { bodies: [
  { id: 'person/me', kind: 'person', name: 'me', ship: '~wex', attrs: {} },
  { id: 'person/sam', kind: 'person', name: 'Sam <i>Okafor</i>', ship: '~zod', attrs: { sphere: { value: { ref: 'sphere/work' }, by: 'owner', obs: 'o1' } } },
  { id: 'person/lena', kind: 'person', name: 'Lena', ship: '~nec', attrs: {} },
  { id: 'person/theo', kind: 'person', name: 'Theo', ship: '~bud', attrs: {} },
  { id: 'person/gran', kind: 'person', name: 'Gran', attrs: {} },
  { id: 'sphere/home', kind: 'sphere', name: 'Home', attrs: {} },
  { id: 'sphere/work', kind: 'sphere', name: 'Work', attrs: { summary: { value: 'the llc' } } },
  { id: 'sphere/money', kind: 'sphere', name: 'Money', attrs: {} },
  { id: 'sphere/theirs', kind: 'sphere', name: 'Garden club', attrs: {} },
  { id: 'situation/tax', kind: 'situation', name: 'Tax documents', attrs: { sphere: { value: { ref: 'sphere/work' }, by: 'owner', obs: 'o2' } } },
  { id: 'thing/van', kind: 'thing', name: 'The van', attrs: { colour: { value: 'white', by: 'owner', obs: 'v1' } } },
  { id: 'note/gift', kind: 'note', name: 'Gift for Lena', attrs: { text: { value: 'bracelet', by: 'owner', obs: 'g1' } } },
  { id: 'person/okafor', kind: 'person', name: 'S. Okafor', ship: '~dev', attrs: { sphere: { value: { ref: 'sphere/work' }, by: '~dev', obs: 'x1' } } },
  { id: 'place/plot', kind: 'place', name: 'Community plot', attrs: { sphere: { value: { ref: 'sphere/theirs' }, by: '~pri', obs: 'p1' } } },
], actions: [
  { id: 'f1', kind: 'fact', status: 'proposed', title: 'File Dr. Shah under Home', payload: { attr: 'sphere', value: { ref: 'sphere/home' } }, by: '~nec', about: [] },
  { id: 't1', kind: 'task', status: 'approved', title: 'Send the tax papers', payload: { assignee: { ref: 'person/sam' } }, about: ['situation/tax'], by: 'owner' },
  { id: 't2', kind: 'task', status: 'approved', title: 'Pick up the cake', payload: { twin: { ship: '~nec', id: 'a9' }, assignee: { ref: 'person/me' } }, about: ['thing/van'], by: '~nec' },
  { id: 't3', kind: 'task', status: 'done', title: 'Done thing', payload: {}, about: ['situation/tax'], by: 'owner' },
] };
const shAll = {
  sphere_shares: { 'sphere/home': { '~nec': 'edit', '~bud': 'read' }, 'sphere/work': { '~zod': 'read' }, 'sphere/theirs': { '~pri': 'edit' } },
  sphere_follows: {
    '~nec|sphere/home': { role: 'host', host: '~nec', sphere: 'sphere/feed', local: 'sphere/home', mode: 'edit', last: '2026-12-24T08:40:00Z', error: '', brought: { at: '2026-12-24T08:40:00Z', facts: 2, corrections: 0, tasks: 1 } },
    '~pri|sphere/garden': { role: 'peer', host: '~pri', sphere: 'sphere/garden', local: 'sphere/theirs', mode: 'edit', last: '2026-12-24T07:55:00Z', error: '',
      pending: [{ there: 'person/s-okafor', there_name: 'S. Okafor', here: 'person/sam', here_name: 'Sam', host: '~pri' }], brought: { at: '2026-12-24T07:50:00Z', facts: 5, corrections: 1, tasks: 0 } } },
  sphere_offers: { '~sam|sphere/ski': { host: '~sam', sphere: 'sphere/ski', name: 'Ski <b>house</b>', mode: 'edit' } },
  offer_answers: { 'sphere/home|~bud': { taken: true, at: '2026-12-20T10:00:00Z' }, 'sphere/work|~zod': { taken: false, why: 'fifty offers wait already' } },
  offers: { '~zod/thing/kayak': { host: '~zod', id: 'thing/kayak', name: 'Kayak', mode: 'read' } },
  shares: { 'thing/van': { '~bud': 'read' } },
  accepted: {}, situation_shares: { 'situation/tax': { 'person/gran': { via: 'mail' } } },
};
const shPeer = (mode, extra) => ({ sphere_shares: { 'sphere/theirs': { '~pri': 'edit' } }, sphere_offers: {}, offer_answers: {}, situation_shares: {}, shares: {}, offers: {}, accepted: {},
  sphere_follows: { '~pri|sphere/garden': Object.assign({ role: 'peer', host: '~pri', sphere: 'sphere/garden', local: 'sphere/theirs', mode: mode, last: '2026-12-24T07:55:00Z', error: '', pending: [] }, extra || {}) } });
const shEdit = shPeer('edit'), shRead = shPeer('read');
const shErr = shPeer('edit', { error: 'the feed could not be read' });
const ow = render.offerWords;
ok('no answer yet', ow({ mode: 'read' }, null, false).state === 'No answer yet' && ow({ mode: 'read' }, null, false).again === true);
ok('refused, with their reason, and offer again', ow({ mode: 'read' }, { taken: false, why: 'five wait' }, false).state === 'Refused' && ow({ mode: 'read' }, { taken: false, why: 'five wait' }, false).note.includes('five wait') && ow({ mode: 'read' }, { taken: false, why: 'x' }, false).again);
ok('their reason is escaped', !ow({ mode: 'read' }, { taken: false, why: '<b>x</b>' }, false).note.includes('<b>'));
ok('taken, reads and adds, waits on their ship', ow({ mode: 'edit' }, { taken: true }, false).state === 'Waiting on their ship');
ok('taken, reads only, never says accepted', ow({ mode: 'read' }, { taken: true }, false).state === 'Offered. Their ship has it.' && /older/.test(ow({ mode: 'read' }, { taken: true }, false).note) && !ow({ mode: 'read' }, { taken: true }, false).again);
ok('accepted, from the word or from their feed read here', ow({ mode: 'read' }, { taken: true, accepted: true }, false).state === 'Accepted' && ow({ mode: 'edit' }, null, true).state === 'Accepted');
ok('reads and adds is not accepted on the strength of an access change the peer has not answered', (() => {
  const w = ow({ mode: 'edit' }, { taken: true, accepted: true }, false);
  return w.state === 'Waiting on their ship' && /change of access/.test(w.note); })());
ok('the downgrade is not claimed either', ow({ mode: 'read' }, { taken: true, accepted: true }, true).state === 'Waiting on their ship');
ok('less access says it holds already, and what their ship still shows',
  /no longer read here/.test(ow({ mode: 'read' }, { taken: true, accepted: true }, true).note) && /no longer read here/.test(ow({ mode: 'read' }, null, true).note) && !/no longer/.test(ow({ mode: 'edit' }, { taken: true, accepted: true }, false).note));
ok('access words', render.accessWords('read') === 'Reads only' && render.accessWords('edit') === 'Reads and adds');
const listH = render.sphereList(shS, shAll, NOWS);
ok('what needs you comes first', listH.indexOf('Needs you') > -1 && listH.indexOf('Needs you') < listH.indexOf('Your spheres'));
ok('needs you holds the offer, the held matches and the filing that waits', listH.includes('Ski &lt;b&gt;house&lt;/b&gt;') && listH.includes('data-sh-look="1"') && listH.includes('on hold until you answer 1 match')
  && listH.includes('File Dr. Shah under Home') && listH.includes('data-move="f1:approved"') && listH.includes('Kayak') && listH.includes('data-accept-body="1"'));
ok('one card per sphere, yours and followed, with their people', listH.includes('Home') && listH.includes('Money') && listH.includes('Garden club') && listH.includes('Shared with you') && listH.includes('Lena') && listH.includes('Theo'));
ok('a sphere shared with no one says nobody is told it exists', listH.includes('Only you') && /No one you share with is told/.test(listH));
ok('the people say how far each offer got', listH.includes('Offered. Their ship has it.') && listH.includes('Refused') && listH.includes('fifty offers wait already') && listH.includes('Accepted'));
ok('a sphere the feed back is not listed as yours', !listH.includes('data-sh-share-for="sphere/theirs"'));
ok('hostile names and offers come out escaped', !listH.includes('<i>Okafor') && !listH.includes('<b>house') && !render.peopleTable(shS, shAll).includes('<i>'));
ok('the list shows its share error rather than saying nothing is shared', render.sphereList(shS, {}, NOWS).includes('did not answer') && !render.sphereList(shS, {}, NOWS).includes('Only you'));
ok('an empty ship has a list', render.sphereList({ bodies: [] }, shPeer('read', {}), NOWS).includes('Home') && render.sphereList({ bodies: [] }, null, NOWS).includes('Your spheres'));
ok('an offer for a sphere already followed says a change of access waits for the answer', (() => {
  const h = render.sphereList(shS, Object.assign({}, shAll, { sphere_offers: { '~pri|sphere/garden': { host: '~pri', sphere: 'sphere/garden', name: 'Garden club', mode: 'read' } } }), NOWS);
  return /change of access waits for your answer/.test(h) && h.includes('Reads only'); })());
const pt = render.peopleTable(shS, shAll);
ok('the table has one row per person across spheres and single shares', pt.includes('<th scope="col">Person</th>') && pt.includes('data-label="Can see"') && pt.includes('Home') && pt.includes('Garden club') && pt.includes('The van') && pt.includes('Tax documents') && pt.includes('Gran'));
const ph = (tab, st, sh, ex) => render.spherePage(st || 'sphere/home', tab, shS, sh || shAll, ex || {});
ok('a sphere page has its six tabs and a way back', ['People', 'What is in it', 'What stays here', 'Changes', 'Tasks', 'Manage'].every((t) => ph('people').includes(t)) && ph('people').includes('href="#sharing/spheres"') && ph('people').includes('href="#sharing/sphere/sphere/home/contents"'));
ok('people: each person with access, answer and the buttons that fit', (() => { const h = ph('people');
  return h.includes('Owner') && h.includes('Lena') && h.includes('Reads and adds') && h.includes('data-unshare-sphere="sphere/home" data-ship="~nec"') && h.includes('data-sh-access="1"') && h.includes('Their changes read ') && h.includes('data-sh-share-for="sphere/home"'); })());
ok('people: a refused offer can be offered again', ph('people', 'sphere/work').includes('data-sh-again="1" data-sphere="sphere/work" data-ship="~zod"') && !ph('people').includes('data-sh-again'));
ok('people: take back is named for an offer that is not accepted', ph('people').includes('Take it back') && ph('people').includes('Stop'));
ok('what is in it lists why each thing is there and what others see', (() => { const h = ph('contents', 'sphere/work');
  return h.includes('Tax documents') && h.includes('You filed it') && h.includes('S. Okafor') && h.includes('Its name only') && h.includes('S. Okafor filed it'); })());
ok('things in Home only because they are filed nowhere are listed apart', ph('contents').includes('Filed nowhere') && ph('contents').includes('The van') && !ph('contents', 'sphere/work').includes('Filed nowhere'));
ok('whyThere says who filed it', render.whyThere(shS.bodies[10], 'sphere/home', shS) === 'Filed nowhere else' && render.whyThere(shS.bodies[9], 'sphere/work', shS) === 'You filed it' && render.whyThere(shS.bodies[12], 'sphere/work', shS) === 'S. Okafor filed it');
ok('things filed under the sphere by a proposal that waits show a decision', ph('contents').includes('Needs a decision') && ph('contents').includes('data-move="f1:approved"'));
const stays = (ex) => ph('stays', 'sphere/work', shAll, ex);
ok('what stays here waits for the preview with a sign of life, and counts when it comes', stays({}).includes('role="status"') && (() => { const h = stays({ preview: { members: 4, names_only: 1, facts: 31, tasks: 2, held: { private: 3, sensitive: 2, ship: 5 } } });
  return h.includes('31') && h.includes('3 private') && h.includes('2 sensitive') && h.includes('5 from other ships') && h.includes('Work'); })());
ok('a preview that failed says so in the ship\'s words', stays({ previewError: 'no such sphere' }).includes('no such sphere'));
ok('private rows of the sphere can be shared again from here', stays({ priv: { ids: ['v1'], rows: [{ id: 'v1', subject: 'situation/tax', attr: 'colour', value: 'white' }, { id: 'v9', subject: 'person/me', attr: 'health', value: 'flu' }] } }).includes('data-private="v1" data-keep="0"')
  && !stays({ priv: { ids: ['v9'], rows: [{ id: 'v9', subject: 'person/me', attr: 'health', value: 'flu' }] } }).includes('flu'));
const ch = (ex) => ph('changes', 'sphere/work', shAll, ex);
ok('changes come from the facts search, each person a chip', ch({}).includes('role="status"') && (() => { const h = ch({ found: { rows: [
  { id: 'c1', subject: 'situation/tax', name: 'Tax documents', attr: 'status', value: 'open', seen: '2026-12-24T09:00:00Z', by: '~zod' },
  { id: 'c2', subject: 'thing/van', name: 'The van', attr: 'colour', value: 'white', seen: '2026-12-24T09:30:00Z', by: 'owner' }] } });
  return h.includes('Tax documents') && h.includes('status') && !h.includes('The van') && h.includes('data-sh-who="~zod"') && h.includes('Everyone'); })());
ok('changes name what they point at, say who was put in the sphere, and leave out map points and twins', (() => { const f = (id, attr, value) => ({ id, subject: 'situation/tax', name: 'Tax', attr, value, seen: '2026-12-24T09:00:00Z', by: 'owner' });
  const h = ch({ found: { rows: [f('1', 'geo', '39.1,-104.2'), f('2', 'twin', { ship: '~zod', id: 'situation/x' }), f('3', 'sphere', { ref: 'sphere/work' }), f('4', 'waiting-on', 'Dana')] } }); return !h.includes('39.1') && !h.includes('Twin') && h.includes('put in') && !h.includes('>sphere/work<') && h.includes('Waiting on: Dana'); })());
ok('the keys screen has its own title', src.split("shTop('Keys')").length === 3);
ok('the facts of other ships can be struck as not true', ch({ found: { rows: [{ id: 'c1', subject: 'situation/tax', name: 'Tax', attr: 'status', value: 'open', seen: '2026-12-24T09:00:00Z', by: '~zod' }] } }).includes('data-correct="situation/tax"'));
ok('tasks about its people, for you and for others', (() => { const h = ph('tasks', 'sphere/work'); return h.includes('Send the tax papers') && h.includes('Sam') && !h.includes('Done thing'); })() && ph('tasks', 'sphere/home').includes('Pick up the cake'));
ok('stopping says what they keep, and deleting says what ends', (() => { const h = ph('manage', 'sphere/work'); return h.includes('keep what they already have') && h.includes('data-sh-stop-all="sphere/work"') && h.includes('data-sh-about="sphere/work"') && h.includes('data-sh-del="sphere/work"'); })());
ok('Home cannot be deleted, and a sphere shared with no one has nothing to stop', !ph('manage', 'sphere/home').includes('data-sh-del') && ph('manage', 'sphere/money').includes('disabled'));
ok('an unknown sphere says so and links back', render.spherePage('sphere/nope', 'people', shS, shAll, {}).includes('No such sphere') && render.spherePage('sphere/nope', 'people', shS, shAll, {}).includes('#sharing/spheres'));
ok('a followed sphere has now, matches, what goes back and leave', (() => { const h = render.spherePage('sphere/theirs', 'now', shS, shEdit, {});
  return ['Now', 'Matches', 'What goes back', 'Leave'].every((t) => h.includes(t)) && h.includes('Shared with you by'); })());
ok('What goes back only when you can add', render.spherePage('sphere/theirs', 'now', shS, shEdit, {}).includes('What goes back') && !render.spherePage('sphere/theirs', 'now', shS, shRead, {}).includes('What goes back'));
ok('a feed error is shown in the ship\'s words with a way to try again', render.spherePage('sphere/theirs', 'now', shS, shErr, {}).includes('the feed could not be read') && render.spherePage('sphere/theirs', 'now', shS, shErr, {}).includes('data-sync="1"'));
ok('what the last read brought is told', render.spherePage('sphere/theirs', 'now', shS, shAll, {}).includes('5 facts') && render.spherePage('sphere/theirs', 'now', shS, shAll, {}).includes('1 correction'));
ok('held matches show, with same and different, and say reading waits', (() => { const h = render.spherePage('sphere/theirs', 'matches', shS, shAll, {});
  return h.includes('S. Okafor') && h.includes('data-pair-same="1"') && h.includes('data-pair-same="0"') && h.includes('Reading waits'); })());
ok('leaving says what stays', (() => { const h = render.spherePage('sphere/theirs', 'leave', shS, shAll, {}); return h.includes('data-sphere-leave="1" data-host="~pri" data-sphere="sphere/garden"') && /stays/.test(h); })());
ok('a first read still out shows the wait, the seconds and that you can come back', (() => { const h = render.spherePage('sphere/theirs', 'now', shS, shPeer('read', { last: '', seq: 0 }), { seconds: 7 }); return h.includes('7 s') && h.includes('come back'); })());
ok('a sphere page escapes hostile names', !render.spherePage('sphere/work', 'people', shS, shAll, {}).includes('<i>Okafor') && !render.spherePage('sphere/work', 'contents', shS, shAll, {}).includes('<i>'));
ok('a co-owner ship may share and stop sharing', render.sphereList(shS, shAll, NOWS).includes('data-sh-new="1"'));
// ---- sharing: share and accept, step by step ----
const pv = { members: 4, names_only: 1, facts: 31, tasks: 2, held: { private: 3, sensitive: 2, ship: 5 } };
const f1 = { sphere: 'sphere/work', ship: '~zod', mode: 'read' };
ok('step one chooses the sphere, the person and the access, and asks for the check', (() => { const h = render.shareStep(1, f1, null, null, shS);
  return h.includes('Step 1 of 3') && h.includes('name="sphere"') && h.includes('value="sphere/work" selected') && h.includes('class="picker"') && h.includes('name="mode" value="read" checked') && h.includes('name="mode" value="edit"')
    && h.includes('Reads only') && h.includes('Reads and adds') && h.includes('data-sh-check="1"') && h.includes('Home (everything filed nowhere else)'); })());
ok('step one lists the people with a ship first and names those without', (() => { const h = render.shareStep(1, {}, null, null, shS); return h.includes('Gran') && h.includes('no ship'); })());
ok('no ship, no sphere', !render.canGiveSphere({ ship: null }) && !render.canGiveSphere(null) && render.canGiveSphere({ ship: '~zod' }) && /mail or Telegram/.test(render.shareStep(1, { person: { name: 'Sam', ship: null } })));
ok('step two shows what crosses and what stays', ['31', '3 private', '2 sensitive', '5 from other ships'].every((t) => render.shareStep(2, f1, pv).includes(t)));
ok('step two says which ship, and what it may do', /~zod<\/code> may read it\./.test(render.shareStep(2, f1, pv)) && /~zod<\/code> may read it and add to it\./.test(render.shareStep(2, Object.assign({}, f1, { mode: 'edit' }), null)));
ok('step two says older values cross', /older values/i.test(render.shareStep(2, f1, pv)));
ok('step two names the sphere and the person, and the offer button', (() => { const h = render.shareStep(2, Object.assign({ sphereName: 'Work', who: 'Sam <b>' }, f1), pv); return h.includes('Offer Work to Sam &lt;b&gt;') && h.includes('data-sh-send="1"') && h.includes('data-sh-back="1"'); })());
ok('an empty sphere can still be shared', (() => { const h = render.shareStep(2, f1, { members: 0, names_only: 0, facts: 0, tasks: 0, held: { private: 0, sensitive: 0, ship: 0 } }); return h.includes('Nothing will cross yet') && h.includes('data-sh-send'); })());
ok('everything private says nothing crosses and still shares', (() => { const h = render.shareStep(2, f1, { members: 2, names_only: 0, facts: 0, tasks: 0, held: { private: 9, sensitive: 0, ship: 0 } }); return h.includes('Nothing will cross yet') && h.includes('9 private') && h.includes('data-sh-send'); })());
ok('the preview shows a wait with seconds, and offering is not held back', (() => { const h = render.shareStep(2, Object.assign({ seconds: 6 }, f1), null); return h.includes('6 s') && h.includes('role="status"') && h.includes('data-sh-send'); })());
ok('a preview that failed does not block or pretend', (() => { const h = render.shareStep(2, f1, { error: 'timed out' }); return h.includes('timed out') && h.includes('data-sh-send') && !h.includes('Nothing will cross'); })());
ok('sent is not accepted', !/accepted/i.test(render.shareStep(3, f1, pv, { ok: true, notified: true })) && /to accept/.test(render.shareStep(3, f1, pv, { ok: true, notified: true })));
ok('a send that did not reach their ship says so', (() => { const h = render.shareStep(3, f1, pv, { ok: true, notified: false }); return h.includes('did not answer') && !/Arrived on their ship/.test(h); })());
ok('a send their ship refused says so, with the reason escaped, and does not say it waits', (() => { const h = render.shareStep(3, f1, pv, { ok: true, notified: true, refused: 'five <b>wait</b>' }); return h.includes('refused the offer') && h.includes('five &lt;b&gt;') && !h.includes('Waiting for them') && !h.includes('It waits there'); })());
ok('a send waits with seconds, then can be taken back', render.shareStep(3, Object.assign({ seconds: 3 }, f1), pv, null).includes('3 s') && render.shareStep(3, f1, pv, { ok: true, notified: true }).includes('data-unshare-sphere="sphere/work" data-ship="~zod"'));
ok('a send that failed says why and tries again', (() => { const h = render.shareStep(3, f1, pv, { error: 'ship: that is this ship' }); return h.includes('that is this ship') && h.includes('data-sh-send'); })());
ok('a ship that has added nothing yet is not called down', (() => { const h = render.shTheirsLine({ mode: 'edit', theirs: { last: '2026-12-25T04:30:44Z', seq: 0, error: 'the feed could not be read (the ship is down, or no longer shares it)' } }); return h.includes('Nothing has come from them yet') && !h.includes('bad'); })());
ok('a ship whose changes stopped coming is', render.shTheirsLine({ mode: 'edit', theirs: { last: '2026-12-25T04:30:44Z', seq: 4, error: 'the feed could not be read' } }).includes('class="bad"'));
ok('one other sphere is, two are', render.shOthersLine([{ name: 'Home' }]) === 'Home is not named to anyone here.' && render.shOthersLine([{ name: 'Home' }, { id: 'sphere/x' }]) === 'Home, sphere/x are not named to anyone here.' && render.shOthersLine([]) === 'None.');
ok('an offer from a ship with no name does not say it twice', render.acceptStep(1, { host: '~dep', hostName: '~dep', sphere: 'sphere/x' }, {}, 0).split('>~dep<').length === 1);
const shOffer = { host: '~sam', hostName: 'Sam', sphere: 'sphere/ski', name: 'Ski <b>house</b>', mode: 'edit' };
ok('the offer step says what lands and what stays, and has accept and decline', (() => { const h = render.acceptStep(1, shOffer, {}, 0);
  return h.includes('data-accept-sphere="1" data-host="~sam" data-sphere="sphere/ski"') && h.includes('data-decline-sphere="1"') && h.includes('new sphere of yours') && h.includes('private and sensitive facts stay here') && h.includes('add to it') && !h.includes('<b>house'); })());
ok('a change of access is told as one', render.acceptStep(1, Object.assign({ followed: true, currentName: 'Garden' }, shOffer), {}, 0).includes('change of access'));
ok('matches wait with seconds and can be left', (() => { const h = render.acceptStep(2, shOffer, { matched: false }, 8); return h.includes('8 s') && h.includes('come back'); })());
ok('no matches goes on', /No matches/.test(render.acceptStep(2, shOffer, { matched: true, pending: [] }, 8)));
ok('arrived says what came in and opens it', (() => { const h = render.acceptStep(3, shOffer, { local: 'sphere/ski-1a2b', brought: { facts: 96, corrections: 0, tasks: 2 } }, 0); return h.includes('96 facts') && h.includes('href="#sharing/sphere/sphere/ski-1a2b/now"'); })());
ok('the steps say which one it is', render.acceptStep(2, shOffer, { matched: false }, 1).includes('aria-current="step"') && render.shareStep(3, f1, pv, null).includes('Step 3 of 3'));
// ---- sharing: the rest of the tabs ----
const shData = { state: shS, shares: shAll, loc: { out: [{ ship: '~nec', until: '2026-12-24T22:00:00Z', exact: false }], in: [], peers: [{ ship: '~nec', name: 'Lena' }], asks: [{ ship: '~bud', asked: '2026-12-24T10:00:00Z' }], lat: 41.12345, lon: -71.12345 },
  policy: { peer_push: 'all' }, priv: { ids: ['r1'], rows: [{ id: 'r1', subject: 'person/me', attr: 'health', value: 'flu' }] }, owners: coPrimary,
  clients: [{ id: 'k1', name: 'Talon', by: 'talon', scope: { kinds: ['person'], actions: [], write: true }, made: '2026-12-15T00:00:00Z' }], schema: { kinds: { person: {} } } };
const tabH = (tab, over) => render.sharingTab(tab, Object.assign({}, shData, over || {}));
ok('private rows show what they are, and share again', render.privateList([{ id: 'r1', subject: 'person/me', attr: 'health', value: 'flu' }], shS).includes('flu') && tabH('private').includes('data-private="r1" data-keep="0"'));
ok('a private row about something deleted still shows', render.privateList([{ id: 'r2', subject: 'thing/gone', attr: 'x', value: 1 }], shS).includes('thing/gone'));
ok('no private row says so', render.privateList([], shS).includes('No fact is kept'));
ok('an observe the ship refused in part is an error, so nothing after it runs', (() => { const bad = (d) => { try { render.allTaken(d); return ''; } catch (e) { return e.message; } };
  return /unknown subject/.test(bad({ bodies: [], observations: [{ error: 'unknown subject' }] })) && /bad id/.test(bad({ bodies: [{ id: 'x', ok: false, error: 'bad id' }], observations: [] })) && bad({ bodies: [{ id: 'x', ok: true }], observations: [{ id: 'o1' }] }) === '' && bad(null) === ''; })());
ok('that check is run on a move, a new sphere, its name and its summary, and no local hides it', (src.match(/\.then\(allTaken\)/g) || []).length === 4 && (src.match(/\ballTaken\b/g) || []).length === 7);
ok('adding a co-owner ship asks first and says it gets everything at once', /a\.ownerAdd[\s\S]{0,900}shAsk\('Give ' \+ [\s\S]{0,400}at once/.test(src));
ok('declining a co-owner offer says the other ship is told', /ownerDecline\) \{[\s\S]{0,400}is told/.test(src));
ok('a co-owner ship cannot make or end keys, or add ships', (() => { const h = tabH('keys', { owners: coDelegate }) + tabH('ships', { owners: coDelegate }); return !/data-mint="1"|data-revoke=|data-owner-add="1"/.test(h) && h.includes('~zod'); })());
ok('the main ship can add and revoke co-owner ships', tabH('ships').includes('data-owner-add="1"') && tabH('ships').includes('data-owner-drop="~nec"') && tabH('ships').includes('Revoke') && tabH('keys').includes('data-mint="1"') && tabH('keys').includes('data-revoke="k1"'));
const waitShip = { mode: 'primary', ships: [{ ship: '~bud', label: '', added: '2026-12-24T10:00:00Z' }], offers: [], local_version: 160 };
ok('a ship that has not answered says so and can be cancelled', (() => { const h = tabH('ships', { owners: waitShip }); return /not answered yet/i.test(h) && />Cancel</.test(h) && h.includes('data-owner-drop="~bud"') && !/>Revoke</.test(h); })());
ok('an offer can be accepted or declined', tabH('ships', { owners: coOffers }).includes('data-owner-accept="~zod"') && tabH('ships', { owners: coOffers }).includes('data-owner-decline="~zod"'));
ok('a co-owner ship can leave its main ship, and says which it is', tabH('ships', { owners: coDelegate }).includes('data-owner-leave="1"') && tabH('ships', { owners: coDelegate }).includes('~zod') && tabH('ships', { owners: coDelegate }).includes('Connected as co-owner to <code>~zod</code>'));
ok('a silent main ship is told on the ships tab', tabH('ships', { owners: coErr }).includes('did not answer in time') && tabH('ships', { owners: coPerm }).includes('/orrery/'));
ok('location never shows coordinates', !/\d{2}\.\d{4,}/.test(tabH('location')) && tabH('location').includes('data-loc-stop="~nec"') && tabH('location').includes('data-loc-accept="~bud"'));
ok('pushes keep the radio and the save button, set to what is chosen', tabH('pushes').includes('value="all" checked') && tabH('pushes').includes('data-save-peer-push="1"'));
ok('single shares list bodies and situations shared alone, each with a way to end it', (() => { const h = tabH('single'); return h.includes('data-unshare-body="thing/van" data-ship="~bud"') && h.includes('Tax documents') && h.includes('by mail') && h.includes('data-accept-body'); })());
ok('single shares you hold can be left', tabH('single', { shares: Object.assign({}, shAll, { accepted: { '~nec/person/me': { host: '~nec', id: 'person/me', target: 'person/lena', mode: 'read', last: '', error: '' } } }) }).includes('data-leave-body="1" data-host="~nec" data-id="person/me"'));
ok('matches across spheres, each with same and different', tabH('matches').includes('S. Okafor') && tabH('matches').includes('data-pair-same="1"') && tabH('matches').includes('Garden club') && /No matches/.test(tabH('matches', { shares: shEdit })));
ok('the spheres tab is the list', tabH('spheres').includes('Needs you') && tabH('spheres').includes('Your spheres'));
ok('every tab escapes hostile names', ['spheres', 'single', 'matches', 'location', 'ships', 'keys', 'pushes', 'private'].every((t) => !/<i>Okafor|<b>house/.test(tabH(t))));
const keptN = (n) => tabH('private', { priv: { ids: Array(n).fill('x'), rows: [] } });
ok('private facts are counted in good words, and none is said once', keptN(1).includes('never enters a sphere') && keptN(2).includes('never enter a sphere')
  && keptN(0).split('No fact is kept to yourself.').length === 2);
ok('an unknown tab is the list, and nothing throws with no data', render.sharingTab('nope', shData).includes('Your spheres') && ['spheres', 'single', 'matches', 'location', 'ships', 'keys', 'pushes', 'private'].every((t) => typeof render.sharingTab(t, {}) === 'string'));
ok('a body in a shared sphere says how far each offer got, with the same words', (() => { const h = render.bodySharingCard({ id: 'sphere/home', kind: 'sphere', attrs: {} }, shS, shAll, {}); return h.includes('Offered. Their ship has it.') && h.includes('Accepted') && h.includes('Reads and adds') && h.includes('data-unshare-sphere="sphere/home" data-ship="~nec"'); })());
ok('a refused offer on a sphere\'s own card can be offered again', render.bodySharingCard({ id: 'sphere/work', kind: 'sphere', attrs: {} }, shS, shAll, {}).includes('fifty offers wait already') && render.bodySharingCard({ id: 'sphere/work', kind: 'sphere', attrs: {} }, shS, shAll, {}).includes('Offer again'));
ok('the body card keeps its buttons for the old handlers', (() => { const h = render.bodySharingCard({ id: 'thing/van', kind: 'thing', attrs: { colour: { value: 'white', by: 'owner', obs: 'v1' } } }, shS, shAll, { ids: [] }); return h.includes('data-share-body="thing/van"') && h.includes('data-unshare-body="thing/van"') && h.includes('class="btn'); })());
ok('the sharing tabs carry their counts from the last answers', (() => { const h = render.tabList('sharing', shS); return Array.isArray(h) && h.length === 8 && h[0][0] === 'spheres'; })());
// ---- sharing: filing, sorting, keeping back and giving a task ----
ok('a change of access says what happens at once and what waits', (() => { const h = ph('people'); return /Less access applies at once/.test(h) && /More access is a new offer/.test(h) && !/until then they keep what they have now/.test(h); })());
ok('each thing in a sphere can be moved, and more can be added', (() => { const h = ph('contents', 'sphere/work'); return h.includes('data-sh-file="situation/tax" data-sphere="sphere/work"') && h.includes('data-sh-add="sphere/work"'); })());
ok('you are not a thing to move', !ph('contents').includes('data-sh-file="person/me"'));
ok('things filed nowhere can be gone through', ph('contents').includes('data-sh-sort="1"') && !ph('contents', 'sphere/work').includes('data-sh-sort'));
ok('a thing can go to your spheres and to one you may add to, not one you only read', (() => {
  const t = (sh) => render.shTargets(shS, sh, 'sphere/work').map((x) => x[0]);
  return t(shEdit).includes('sphere/theirs') && !t(shRead).includes('sphere/theirs') && t(shEdit).includes('sphere/home') && !t(shEdit).includes('sphere/work'); })());
ok('a move adds the new sphere before it takes out the old one, and no other', (() => {
  const b = { id: 'thing/x', attrs: { sphere: [{ value: { ref: 'sphere/work' }, obs: 'a1' }, { value: { ref: 'sphere/money' }, obs: 'a2' }] } };
  const m = render.shMovePlan(b, 'sphere/home', 'sphere/work'), again = render.shMovePlan(b, 'sphere/money', 'sphere/work'), add = render.shMovePlan(b, 'sphere/home', '');
  return m.add === 'sphere/home' && String(m.drop) === 'a1' && again.add === '' && String(again.drop) === 'a1' && add.add === 'sphere/home' && !add.drop.length; })());
ok('adding finds what is not in the sphere yet, and says when it would leave Home', (() => { const h = render.shAddRows(shS, 'sphere/work', 'van', {});
  return h.includes('The van') && h.includes('data-sh-put="thing/van"') && /leaves Home/.test(h) && !render.shAddRows(shS, 'sphere/work', 'tax', {}).includes('data-sh-put') && !render.shAddRows(shS, 'sphere/work', 'okafor', {}).includes('<i>'); })());
ok('adding says when nothing matches, and marks what went in', /Nothing/.test(render.shAddRows(shS, 'sphere/work', 'zzzz', {})) && render.shAddRows(shS, 'sphere/work', 'van', { 'thing/van': true }).includes('Added'));
ok('sorting shows one thing at a time with its place in the line', (() => { const h = render.shSortStep(shS, shEdit, 'thing/van'); return h.includes('The van') && h.includes('1 fact') && h.includes('data-sh-sort-to="sphere/home"') && h.includes('Keep in Home') && h.includes('data-sh-sort-to="sphere/work"') && h.includes('data-sh-sort-to=""'); })());
const fnd = (q, priv) => render.shFindRows(shS, 'sphere/home', q, priv || { ids: [] });
ok('a fact in the sphere can be found and kept private', fnd('brace').includes('data-private="g1" data-keep="1"') && fnd('gift lena').includes('bracelet') && fnd('white van').includes('data-private="v1"'));
ok('a fact kept private already, or in another sphere, is not offered', !fnd('brace', { ids: ['g1'] }).includes('data-private') && !fnd('tax').includes('data-private') && fnd('') === '');
ok('what stays here has the search, and keeps what was typed', stays({ find: 'colour "x"', priv: { ids: [], rows: [] } }).includes('data-sh-find="sphere/work"') && stays({ find: 'a "x"', priv: { ids: [], rows: [] } }).includes('value="a &quot;x&quot;"'));
ok('a private list that failed says so', stays({ privError: 'timed out' }).includes('timed out') && !stays({ privError: 'timed out' }).includes('Reading the private list'));
ok('a task can be given from a sphere, even one with none', ['sphere/work', 'sphere/money'].every((s) => ph('tasks', s).includes('Give a task to someone')) && (() => { const h = ph('tasks', 'sphere/work'); return h.includes('name="sh-task"') && h.includes('name="sh-who"') && h.includes('name="sh-about"') && h.includes('<option value="situation/tax"') && h.includes('data-sh-give="sphere/work"'); })());
ok('an empty sphere has nothing for a task to be about, and says so', !ph('tasks', 'sphere/money').includes('data-sh-give') && /Add something to it first/.test(ph('tasks', 'sphere/money')));
ok('a long name without a space wraps', /\.sh h1[^}]*overflow-wrap: anywhere/.test(require('fs').readFileSync(__dirname + '/../code/nex/orrery/orrery.css', 'utf8')));
// ---- checks: world ----
{
  const pt = (n, lon, lat, kind) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { name: n, kind: kind || 'place', orrery: 'place/x' } });
  const zone = (n) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[-71, 41], [-70.9, 41], [-70.9, 41.1], [-71, 41]]] }, properties: { name: n, kind: 'area', orrery: 'place/z' } });
  ok('one place draws in the middle, not at NaN', !/NaN|Infinity/.test(render.mapSvg({ features: [pt('Home', -71, 41)] })));
  ok('no places says so', /No places/.test(render.mapSvg({ features: [] })) && /No places/.test(render.mapSvg({})) && /No places/.test(render.mapSvg(null)));
  ok('map names are escaped', !render.mapSvg({ features: [pt('<img>', 1, 1)] }).includes('<img>'));
  ok('the map asks nobody outside', !/https?:\/\/(?!www\.w3\.org)/.test(render.mapSvg({ features: [pt('Home', -71, 41)] })));
  const mapAll = render.mapSvg({ features: [pt('Home', -71, 41), pt('Dinner', -70.95, 41.05, 'situation'), zone('Yard')] });
  ok('a place, a situation and an area each have their own mark, none at NaN', /<circle/.test(mapAll) && /<path[^>]*class="mk-sit"/.test(mapAll) && /<path[^>]*class="mk-area"/.test(mapAll) && !/NaN|Infinity/.test(mapAll));
  ok('a point with no numbers is left off, not drawn at NaN', !/NaN/.test(render.mapSvg({ features: [pt('Home', -71, 41), { type: 'Feature', geometry: { type: 'Point', coordinates: ['x', null] }, properties: { name: 'Bad' } }] })));
  const mapTexts = (h) => [...h.matchAll(/<text x="([\d.]+)" y="([\d.]+)" dy="(-?[\d.]+)em"( text-anchor="end")?>([^<]*)</g)].map((m) => ({ x: +m[1], y: +m[2], dy: +m[3], end: !!m[4], name: m[5] }));
  const mapTwo = mapTexts(render.mapSvg({ features: [pt('Yard', -71, 41), pt('Harbour House', -70, 41.2), pt('Mend the roof', -70, 41.2, 'situation')] }));
  ok('two names at one point sit on their own lines', mapTwo.length === 3 && mapTwo[1].y === mapTwo[2].y && Math.abs(mapTwo[1].dy - mapTwo[2].dy) >= 1);
  ok('a name at the right edge is written to its left', mapTwo[0].end === false && mapTwo[1].end && mapTwo[1].x < 840 && mapTwo[2].end);
  // names as boxes, at both text sizes the stylesheet uses
  const nameBoxes = (h, f) => mapTexts(h).map((t) => { const w = t.name.length * f * .58, x = t.end ? t.x - w : t.x, y = t.y + t.dy * f; return [x, y - f * .85, x + w, y + f * .25]; });
  const apart = (bs) => bs.every((a, i) => bs.slice(i + 1).every((b) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]));
  const crowd = render.mapSvg({ features: ['Home', "Gran's house", 'Town pool', 'Hill Park', 'Harbour House', 'Dinner', 'Yard', 'School', 'Library', 'Clinic', 'Station', 'Bakery'].map((n, i) => pt(n, -105 + (i % 4) * .002, 39.7 + (i % 3) * .001)).concat([pt('Far off', -104, 40.2)]) });
  ok('no two names on a crowded map overlap, on a desk or a phone, and each marker still says its name', apart(nameBoxes(crowd, 12)) && apart(nameBoxes(crowd, 26)) && (crowd.match(/<title>/g) || []).length === 13 && mapTexts(crowd).length > 1);
  ok('a phone shows the whole map, with names it can read', (() => { const c = require('fs').readFileSync(__dirname + '/../code/nex/orrery/orrery.css', 'utf8'); return !/\.canvas svg \{ min-width/.test(c) && /max-width: 600px\) \{[^\n]*\.wc \.canvas text \{ font-size: 2\dpx/.test(c); })());
  ok('filing goes fifty at a time', render.batches([...Array(120).keys()], 50).map((b) => b.length).join() === '50,50,20' && render.batches([], 50).length === 0);
  ok('filing that stops says how far it got', (() => { const h = render.filingWords(50, 120, 'timed out'); return h.includes('50 of 120') && h.includes('File the other 70') && h.includes('timed out') && h.includes('data-file-rest'); })());
  ok('filing under way and done say so, and escape the ship\'s words', /Filing/.test(render.filingWords(0, 120, '')) && /Filed all 120/.test(render.filingWords(120, 120, '')) && !render.filingWords(1, 3, '<b>x</b>').includes('<b>x</b>'));
  const sitBody = (id, name, a) => ({ id, kind: 'situation', name, aliases: [], ship: null, involved: [], attrs: Object.assign({ status: { value: 'open', at: '2026-10-01T00:00:00Z', by: 'user', source: { kind: 'user' } } }, a || {}) });
  const rowV = (v) => ({ value: v, at: '2026-10-17T00:00:00Z', by: 'mail', conf: 80, source: { kind: 'mail', id: 'm1' } });
  const wState = Object.assign({}, state, { bodies: state.bodies.concat([
    sitBody('situation/2026-10-10-denver', 'Denver <i>trip</i>', { needs: rowV('a rental car') }),
    sitBody('situation/2026-10-11-kitchen', 'Kitchen repair', { 'waiting-on': rowV('Harbor Plumbing'), needs: rowV('a part number') }),
    sitBody('situation/2026-12-30-dinner', 'Christmas dinner', { starts: rowV('2099-12-30T17:00:00Z') }),
    { id: 'thing/van', kind: 'thing', name: 'The van', aliases: [], ship: null, involved: [], attrs: {} },
    sitBody('situation/2026-10-01-washer', 'Washer replaced', { status: { value: 'closed', at: '2026-10-15T00:00:00Z', by: 'user', source: { kind: 'user' } }, outcome: rowV('new washer in'), ended: rowV('2026-10-15T00:00:00Z') }),
  ]) });
  const wt = (tab, d) => render.worldTab(tab, Object.assign({ state: wState }, d || {}), NOW);
  ok('every world tab draws from the state', ['situations', 'everything', 'watches', 'map', 'graph', 'facts', 'look', 'tidy'].every((t) => { const h = wt(t); return typeof h === 'string' && h.length > 100 && h.includes('<h1>World</h1>'); }));
  ok('an unknown tab draws Everything', wt('nonsense') === wt('everything'));
  const sit = wt('situations');
  ok('situations sort by whose move: yours, theirs, coming up, and what is over', /Your move[\s\S]*Denver/.test(sit) && /Waiting on someone[\s\S]*Kitchen repair/.test(sit) && /Coming up[\s\S]*Christmas dinner/.test(sit) && /Over[\s\S]*Washer replaced/.test(sit));
  ok('a situation links to its page and its name is escaped', sit.includes('href="#body/situation/2026-10-10-denver"') && !sit.includes('<i>trip</i>'));
  ok('situations with none open say so', /Nothing is open/.test(wt('situations', { state: { bodies: [], actions: [] } })));
  ok('the header offers a fact and a new thing', wt('everything').includes('data-new-fact') && wt('everything').includes('data-new-body'));
  ok('looking back is said on screen and writes are off', (() => { const h = wt('everything', { asOf: '2026-09-16T00:00' }); return h.includes('As of') && !h.includes('data-new-body') && !h.includes('data-new-fact') && h.includes('data-asof-now'); })());
  ok('the as-of bar has a date and time field and a button', wt('everything').includes('type="datetime-local"') && wt('everything').includes('data-asof-go'));
  const ev = wt('everything');
  ok('Everything keeps the explorer filters and the search box', ev.includes('data-explore-kind') && ev.includes('data-explore="find"') && ev.includes('data-search="q"') && ev.includes('id="explore-table"'));
  const fx = wt('facts');
  ok('Facts keeps its filters, its show button and its rows slot', fx.includes('data-facts="source"') && fx.includes('data-facts-show') && fx.includes('id="facts-rows"'));
  const gr = wt('graph');
  ok('the graph tab holds the canvas, the finder, the kinds and the pane', gr.includes('<canvas id="graph"') && gr.includes('id="graph-find"') && gr.includes('data-kind="person"') && gr.includes('id="graph-pane"'));
  const td = wt('tidy', { gone: {} });
  ok('Tidy keeps merge, delete and run-now', td.includes('id="tidy"') && td.includes('data-reconcile'));
  const tidyDupes = render.worldTab('tidy', { state: { me: 'person/me', bodies: [
    { id: 'person/sam-okafor', kind: 'person', name: 'Sam Okafor', aliases: [], ship: null, attrs: { a: {}, b: {} }, involved: [] },
    { id: 'person/sam-okafor-2', kind: 'person', name: 'Sam Okafor', aliases: [], ship: null, attrs: {}, involved: [] },
    { id: 'thing/blue-suitcase', kind: 'thing', name: 'Blue <u>suitcase</u>', aliases: [], ship: null, attrs: { color: rowV('blue') }, involved: [] }] }, gone: {} }, NOW);
  ok('Tidy offers each duplicate a merge and each loose body a delete, and says what is gone', tidyDupes.includes('data-merge="person/sam-okafor-2"') && tidyDupes.includes('data-into="person/sam-okafor"') && tidyDupes.includes('data-delete-body="thing/blue-suitcase"') && !tidyDupes.includes('<u>suitcase</u>'));
  ok('Tidy with nothing to tidy still offers the clean-up', render.worldTab('tidy', { state: { bodies: [] }, gone: {} }, NOW).includes('data-reconcile'));
  const lk = wt('look', { acts: [], ex: { records: {}, verdicts: {}, trail: {} } });
  ok('Needs a look holds the radar slot and the parts, and says when nothing needs one', lk.includes('id="radar-slot"') && lk.includes('id="parts"') && lk.includes('id="look"'));
  const wch = { flight_api: { url: 'https://flights.example/api', host: 'flights.example', key_set: true }, watches: [
    { id: 'w1', type: 'flight', label: 'UA <b>1482</b>', flight: 'UA1482', date: '2026-12-25', note: '', last: { status: 'On time', dep_gate: 'B22' } },
    { id: 'w2', type: 'page', label: 'School closures', url: 'https://school.example/closures', look: 'closed', note: 'page answered 500' },
    { id: 'w3', type: 'renewal', label: 'Van registration', subject: 'thing/van', renews_on: '2027-02-14', lead_days: 21 },
    { id: 'w4', type: 'commitment', label: 'Slides from Sam', subject: 'person/sam', from: 'Sam', by: '2026-12-28T00:00:00Z' },
    { id: 'w5', type: 'url', label: 'Ski lift price', url: 'https://ski.example/p', json_path: '$.price', interval_hours: 6, done: true }] };
  const wa = wt('watches', { watches: wch });
  ok('watches list each one with its kind, a Stop, and the ship\'s note', ['w1', 'w2', 'w3', 'w4', 'w5'].every((i) => wa.includes('data-watch-drop="' + i + '"')) && wa.includes('page answered 500') && wa.includes('On time') && !wa.includes('<b>1482</b>'));
  ok('the add form offers every kind the ship knows', ['flight', 'commitment', 'renewal', 'url', 'page'].every((k) => wa.includes('value="' + k + '"')) && wa.includes('data-watch-add'));
  ok('the flight service shows that a key is set and never the key', wa.includes('data-flight-save') && /key is set/.test(wa) && !/name="key"[^>]*value="[^"]/.test(wa));
  ok('no watches says so', /Nothing is being watched/.test(wt('watches', { watches: { watches: [], flight_api: {} } })) && /Nothing is being watched/.test(wt('watches', {})));
  const wm = wt('map', { map: { type: 'FeatureCollection', features: [pt('Home', -71, 41), pt('Dinner <b>x</b>', -70.9, 41.1, 'situation')] } });
  ok('the map tab draws the svg, lists the same places and filters by kind', wm.includes('<svg') && wm.includes('data-map-kind') && wm.includes('Home') && !wm.includes('<b>x</b>'));
  ok('the map tab with no answer says so', /No places/.test(wt('map', {})));
  const tp = (tab, v, extra) => render.thingPage(tab, v, wState, extra || {});
  const thing = tp('', view);
  ok('a thing shows what is known now with a not-true button, its timeline with a retract, and its sharing slot', thing.includes('data-retract="3-c"') && thing.includes('data-correct=') && thing.includes('id="body-sharing"') && thing.includes('data-id="thing/subaru"'));
  ok('a thing keeps its aliases with a remove, its open actions and what it is involved in', thing.includes('data-unalias="the car"') && thing.includes('Call the shop') && thing.includes('href="#body/situation/2026-09-16-breakdown"'));
  ok('a thing offers a fact, a merge and a delete, and links back to World', thing.includes('data-new-fact') && thing.includes('data-delete-body="thing/subaru"') && thing.includes('data-merge-this') && thing.includes('href="#world"'));
  ok('a thing keeps the tell box', thing.includes('data-instruct-text'));
  ok('a thing asks for nothing hostile unescaped', !render.thingPage('', Object.assign({}, view, { name: '<script>x</script>' }), wState).includes('<script>x'));
  ok('an open situation holds the prep slot, a closed one does not', tp('', { id: 'situation/2026-10-10-denver', kind: 'situation', name: 'Denver', aliases: [], attrs: {}, involved: [], actions: [], observations: [] }).includes('id="body-prep"') && !tp('', { id: 'situation/x', kind: 'situation', name: 'Done', aliases: [], attrs: { status: { value: 'closed' } }, involved: [], actions: [], observations: [] }).includes('id="body-prep"'));
  ok('a thing page can show one section alone', ['facts', 'timeline', 'prep', 'pages', 'notes', 'sharing'].every((s) => tp(s, view).length > 20) && !tp('timeline', view).includes('id="body-sharing"') && tp('sharing', view).includes('id="body-sharing"'));
  ok('a thing with no facts and no observations says so', /No current facts/.test(tp('', { id: 'thing/x', kind: 'thing', name: 'x', aliases: [], attrs: {}, involved: [], actions: [], observations: [] })) && /Nothing recorded/.test(tp('', { id: 'thing/x', kind: 'thing', name: 'x', aliases: [], attrs: {}, involved: [], actions: [], observations: [] })));
  ok('filed pages come from the research rows', tp('pages', Object.assign({}, view, { attrs: { research: [{ value: 'https://hotel.example/parking', at: '2026-10-17T00:00:00Z', by: 'browsing', source: { kind: 'browsing', id: 'p' } }] } })).includes('https://hotel.example/parking'));
  ok('the tab shown and the screen agree for every address, old and new', ['#bodies', '#explore', '#world', '#world/graph', '#world/map', '#world/watches', '#world/nonsense', '#world/constructor'].every((h) => { const r = render.route(h); const t = render.worldTabFor(r); return (render.tabList('world', state).some((x) => x[0] === t)) && (r.tab === t || !render.tabList('world', state).some((x) => x[0] === r.tab)); }));
  ok('the old addresses open Everything, drawn as Everything', render.worldTabFor(render.route('#bodies')) === 'everything' && render.worldTabFor(render.route('#explore')) === 'everything' && render.route('#bodies').tab === 'everything');
  ok('World opens on Situations and lists its tabs', render.route('#world').tab === 'situations' && render.tabList('world', state).map((x) => x[0]).join() === 'situations,everything,watches,map,graph,facts,look,tidy');
  ok('the old graph address bug is gone: World draws the tab the route names', /DRAW\.world = drawWorld;/.test(src) && /function drawWorld[\s\S]*?worldTabFor\(v\.r\)/.test(src) && !/show\(bodies\(d, tidyGone\)\)/.test(src));
  ok('each world tab asks for what it shows and no more', render.needs('world', 'map', '').join() === '/map,/state' && render.needs('world', 'watches', '').join() === '/watches,/state' && render.needs('world', 'situations', '').join() === '/state' && render.needs('world', 'look', '').length <= 3 && render.needs('world', 'graph', '').join() === '/state' && render.needs('world', 'thing', 'thing/x', 'body')[0] === '/body/thing/x');
  ok('a thing page leaves a deleted body, and Not about this works from it', /ds\.deleteBody && viewNow\(\)\.name === 'body'/.test(src) && /else if \(ds\.browsingUnrelate\)/.test(src));
  ok('the held map and the look-back state are declared', /var worldAsOf = null, mapKind = 'all', mapHeld = null;/.test(src) && /hashchange', function \(\) \{ if \(worldAsOf/.test(src));
  ok('a look back stays on the tabs that say so', /if \(!WASOF\[tab\]\) worldAsOf = null;/.test(src));
  // ---- round 2: World as the approved mockups draw it ----
  const evAll = wt('everything');
  ok('People and things opens on everyone and everything, with a chip for each kind', render.exploreFilter.kind === '' && /data-explore-kind="" aria-pressed="true">Everyone and everything \d+</.test(evAll) && evAll.includes('data-explore-kind="person"') && evAll.includes('data-explore-kind="situation"'));
  ok('it is a Recently changed table of Name, Kind, Known for, Sphere and Last heard', evAll.includes('<h2>Recently changed</h2>') && ['Name', 'Kind', 'Known for', 'Sphere', 'Last heard'].every((h) => evAll.includes('>' + h + '</button></th>')) && evAll.includes('The van') && evAll.includes('Denver &lt;i&gt;trip&lt;/i&gt;'));
  ok('one search field, which also asks the ship for facts and actions', (evAll.match(/placeholder="Name, alias, email, phone or any fact"/g) || []).length === 1 && /<input[^>]*data-explore="find"[^>]*data-search="q"/.test(evAll) && evAll.includes('data-search-go'));
  ok('the powerful filters stay, folded under More filters', /<details[^>]*>\s*<summary>More filters<\/summary>[\s\S]*data-explore="source"[\s\S]*data-explore="by"[\s\S]*data-explore="conf"[\s\S]*data-explore="since"[\s\S]*data-explore="attr"/.test(evAll));
  const evRows = (f) => render.exploreRows(wState, Object.assign({}, render.exploreFilter, f), NOW);
  ok('every kind is in the table until one is picked, with what each is known for', evRows({}).includes('data-label="Kind">Thing</td>') && evRows({}).includes('data-label="Kind">Situation</td>') && evRows({}).includes('Needs a rental car') && render.needsLine('A rental car') === 'Needs a rental car' && render.needsLine('Dana to sign') === 'Needs Dana to sign' && render.needsLine('Ana to sign') === 'Needs Ana to sign' && evRows({}).includes('Waiting on Harbor Plumbing') && evRows({}).includes('data-label="Name"><a class="who" href="#body/thing/van">'));
  ok('one kind picked still sorts by its own attribute columns', evRows({ kind: 'situation' }).includes('data-explore-sort="needs"') && !evRows({ kind: 'situation' }).includes('The van'));
  const sphState = Object.assign({}, wState, { bodies: wState.bodies.concat([
    { id: 'sphere/work', kind: 'sphere', name: 'Work', aliases: [], attrs: {}, involved: [] },
    { id: 'place/office', kind: 'place', name: 'The Office', aliases: [], attrs: { sphere: rowV({ ref: 'sphere/work' }), geo: rowV('1,2') }, involved: [] },
    { id: 'place/lake', kind: 'place', name: 'The lake house', aliases: [], attrs: { address: rowV('9 Shore Rd') }, involved: [] },
    { id: 'place/cafe', kind: 'place', name: 'Cedar Cafe', aliases: [], attrs: {}, involved: [] },
    sitBody('situation/2026-10-12-audit', 'Audit', { sphere: rowV({ ref: 'sphere/work' }) })]) });
  const ws = (tab, d) => render.worldTab(tab, Object.assign({ state: sphState }, d || {}), NOW);
  ok('All spheres sits beside As of where the date works', ['situations', 'everything', 'graph'].every((t) => ws(t).includes('data-world-sphere="1"') && ws(t).includes('data-asof="1"') && ws(t).includes('<option value="">All spheres</option>') && ws(t).includes('<option value="sphere/work">Work</option>')));
  ok('Map and Facts get the sphere choice with no date, since the ship answers them for now only', ['map', 'facts'].every((t) => ws(t).includes('data-world-sphere="1"') && !ws(t).includes('data-asof=')) && ['watches', 'look', 'tidy'].every((t) => !ws(t).includes('data-world-sphere')));
  ok('the chosen sphere is kept on screen', ws('situations', { sphere: 'sphere/work' }).includes('<option value="sphere/work" selected>Work</option>'));
  ok('a sphere narrows situations and People and things in the page', ws('situations', { sphere: 'sphere/work' }).includes('Audit') && !ws('situations', { sphere: 'sphere/work' }).includes('Kitchen repair') && ws('everything', { sphere: 'sphere/work' }).includes('Audit') && !ws('everything', { sphere: 'sphere/work' }).includes('The van') && ws('everything', { sphere: 'sphere/work' }).includes('The Office'));
  ok('the Over card shows once something ended in the last month', /<h2>Over<\/h2>[\s\S]*Washer replaced/.test(wt('situations')) && /\d+ in 30 days/.test(wt('situations')));
  const wf = (name, lon, lat, orrery, kind) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { name, kind: kind || 'place', orrery } });
  const mapAns = { type: 'FeatureCollection', features: [wf('The Office', -71, 41, 'place/office'), wf('Elsewhere', -70.9, 41.1, 'place/elsewhere')] };
  ok('a sphere narrows the map to its own bodies', ws('map', { map: mapAns, sphere: 'sphere/work' }).includes('The Office') && !ws('map', { map: mapAns, sphere: 'sphere/work' }).includes('Elsewhere'));
  const miss = ws('map', { map: mapAns });
  ok('a place missing from the map can be looked up, and one with an address can have it fixed', miss.includes('Missing from the map') && /data-map-lookup="place\/cafe"/.test(miss) && miss.includes('No address yet') && /data-new-fact="1" data-about="place\/lake" data-attr="address"[^>]*>Fix the address/.test(miss) && miss.includes('9 Shore Rd'));
  ok('Look it up says on screen that the ship looks up every place at once, not one', /one place/.test(miss) === false && /every place/.test(miss) && /not just one/.test(miss));
  // facts
  const fx2 = ws('facts');
  ok('Facts is a labelled grid: About, Attribute, Filed by, Source, From, To, Show and a Search button', ['About', 'Attribute', 'Filed by', 'Source', 'From', 'To', 'Show'].every((l) => fx2.includes('<label class="f">' + l + '<')) && /data-facts-show="1"[^>]*>Search<\/button>/.test(fx2) && fx2.includes('data-facts="about"') && fx2.includes('type="date" data-facts="from"') && fx2.includes('data-facts="status"'));
  ok('the other facts filters are folded under More filters', /<summary>More filters<\/summary>[\s\S]*data-facts="source_id"[\s\S]*data-facts="kind"/.test(fx2));
  ok('Show offers live and history first, then each status', /<select[^>]*data-facts="status"><option value=""( selected)?>Live and history<\/option><option value="live">Live only<\/option>/.test(fx2) && fx2.includes('<option value="struck">Struck by you</option>'));
  ok('About is a name or an id the page turns into the subject, and From and To into since and until',
    render.factsQuery({ about: 'kid', from: '2026-12-01', to: '2026-12-24' }, XNOW, xState).includes('subject=person%2Fkid') && render.factsQuery({ about: 'kid', from: '2026-12-01', to: '2026-12-24' }, XNOW, xState).includes('since=2026-12-01T00%3A00%3A00Z') && render.factsQuery({ to: '2026-12-24' }, XNOW, xState).includes('until=2026-12-24T23%3A59%3A59Z')
    && render.factsQuery({ about: 'person/kid' }, XNOW, xState).includes('subject=person%2Fkid') && !render.factsQuery({ about: 'person/kid' }, XNOW, xState).includes('about='));
  const fRes = render.factsRows(Object.assign({}, fAns, { rows: [Object.assign({}, fAns.rows[0], { status: 'live', class: 'live' })] }), xState);
  ok('the results are a card headed N facts, with Fact, From, Sure, When and the two buttons', fRes.includes('<h2>150 facts</h2>') && ['Fact', 'From', 'Sure', 'When'].every((h) => fRes.includes('<th scope="col">' + h + '</th>')) && fRes.includes('90%') && fRes.includes('data-private="r1" data-keep="1"') && fRes.includes('>Keep private<') && fRes.includes('data-correct="person/kid" data-attr="school" data-value="Elm"') && fRes.includes('>Not true<'));
  ok('the facts of other spheres are left off the rows in the page, and it says how many it hid', (() => { const h = render.factsRows(Object.assign({}, fAns, { rows: [Object.assign({}, fAns.rows[0], { status: 'live', class: 'live' })] }), sphState, 'sphere/work'); return !h.includes('data-private="r1"') && /hid 1/.test(h); })());
  // needs a look
  const rad = { stale_waiting: [{ id: 'situation/s1', name: 'Roof', waiting_on: 'the builder', since: '2026-10-01T10:00:00Z' }], stale_situations: [{ id: 'situation/s2', name: 'Garage <i>shelves</i>', last_activity: '2026-09-01T00:00:00Z' }],
    stale_tasks: [{ id: 'a9', title: 'Order printer ink', last_change: '2026-10-01T00:00:00Z' }], upcoming_renewals: [{ id: 'thing/van', name: 'Van registration', renews_on: '2026-12-20', amount: '$99' }] };
  const rc = render.radarCard(rad, wState);
  ok('Needs a look is four cards in two columns', rc.includes('class="g2"') && ['Waiting too long', 'Gone quiet', 'Approved and forgotten', 'Renewing soon'].every((t) => rc.includes('<h2>' + t + '</h2>')));
  ok('each card carries its button: a chaser, how it ended, done or drop, watch', rc.includes('data-chase="situation/s1"') && rc.includes('>Draft a chaser<') && rc.includes('data-outcome="situation/s2"') && rc.includes('>Say how it ended<') && rc.includes('data-move="a9:done"') && rc.includes('data-move="a9:dismissed"') && rc.includes('>Drop<') && rc.includes('href="#world/watches"') && rc.includes('>Watch<'));
  ok('ship text is escaped in those cards', !rc.includes('<i>shelves</i>') && rc.includes('Garage &lt;i&gt;shelves'));
  ok('each card with nothing says so in a short line', ['Nothing has waited too long.', 'Nothing has gone quiet.', 'Nothing approved is forgotten.', 'Nothing renews soon.'].every((t) => render.radarCard({}, wState).includes(t)));
  ok('before the ship answers the cards say they are reading', render.radarCard(null, wState).includes('Reading') && render.radarCard(null, wState).includes('<h2>Waiting too long</h2>'));
  ok('the tallies and the parts are folded below the cards', /<details[^>]*>\s*<summary>[^<]*<\/summary>\s*<div id="look">/.test(lk) && /<details[^>]*>\s*<summary>The parts<\/summary>\s*<div id="parts">/.test(lk) && lk.indexOf('id="radar-slot"') < lk.indexOf('id="look"'));
  // tidy
  const td2 = render.worldTab('tidy', { state: { me: 'person/me', bodies: [
    { id: 'person/sam-okafor', kind: 'person', name: 'Sam Okafor', aliases: [], ship: null, attrs: { a: {}, b: {} }, involved: [] },
    { id: 'person/sam-okafor-2', kind: 'person', name: 'Sam Okafor', aliases: [], ship: null, attrs: {}, involved: [] },
    { id: 'thing/blue-suitcase', kind: 'thing', name: 'Blue <u>suitcase</u>', aliases: [], ship: null, attrs: { color: rowV('blue') }, involved: [] }] }, gone: {},
    clean: { at: '2026-10-18T06:00:00Z', times: 2, people_made: 3, proposed: 1, merged: 0, activities: ['Swim'] } }, NOW);
  ok('Tidy is two cards side by side: probably the same, and connected to nothing', td2.includes('<div id="tidy" class="g2">') && td2.includes('<h2>Probably the same</h2>') && td2.includes('<h2>Connected to nothing</h2>'));
  ok('a likely pair gets Merge, and no Different since the ship has nowhere to remember it', td2.includes('data-merge="person/sam-okafor-2" data-into="person/sam-okafor"') && />Merge</.test(td2) && !/Different/.test(td2));
  ok('a body with no connection gets Open and Delete', td2.includes('href="#body/thing/blue-suitcase"') && />Open</.test(td2) && td2.includes('data-delete-body="thing/blue-suitcase"') && />Delete</.test(td2) && !td2.includes('<u>suitcase</u>'));
  ok('the clean-up card says what the last run did, from the record the page holds', /Last ran/.test(td2) && td2.includes('3 people made') && td2.includes('2 time rows fixed') && td2.includes('Swim') && !td2.includes('0 merged') && td2.includes('data-reconcile'));
  ok('with no record held the clean-up card says so and still runs', /no record of the last run/.test(render.worldTab('tidy', { state: { bodies: [] }, gone: {} }, NOW)));
  // one item
  const full = { id: 'situation/2026-10-10-denver', kind: 'situation', name: 'Denver', aliases: ['the trip'], ship: null, involved: [], actions: [], attrs: { status: rowV('open'), needs: Object.assign({ obs: 'o1' }, rowV('rental car')) },
    observations: [
      { id: 'o1', attr: 'needs', value: 'rental car', at: '2026-12-24T07:12:00Z', until: null, conf: 90, source: { kind: 'mail', id: 'm1' }, by: 'mail', seen: '2026-12-24T07:12:05Z', status: 'live', retracted: false, note: '' },
      { id: 'o2', attr: 'lodging', value: 'Hotel <b>Pine</b>', at: '2026-12-11T00:00:00Z', until: null, conf: 90, source: { kind: 'browsing', id: 'b1' }, by: 'browsing', seen: '2026-12-11T00:00:05Z', status: 'retracted', retracted: true, note: 'struck by the owner: wrong' },
      { id: 'o3', attr: 'needs', value: 'hotel', at: '2026-12-12T00:00:00Z', until: null, conf: 90, source: { kind: 'user', id: 'page' }, by: 'owner', seen: '2026-12-12T00:00:05Z', status: 'superseded', retracted: false, note: '' }] };
  const fp = tp('', full), head = fp.slice(0, fp.indexOf('<div class="cols">'));
  ok('the header has Prep me, Tell it something and Close it at the right', /<span class="grow"><\/span>[\s\S]*data-prep-me="situation\/2026-10-10-denver"[^>]*>Prep me<[\s\S]*data-tell="situation\/2026-10-10-denver"[^>]*>Tell it something<[\s\S]*data-outcome="situation\/2026-10-10-denver"[^>]*>Close it</.test(head));
  ok('a closed one offers Reopen, and a thing has no Prep me or Close it', tp('', Object.assign({}, full, { attrs: { status: { value: 'closed' } } })).includes('data-reopen=') && !tp('', view).includes('data-prep-me') && !tp('', view).includes('>Close it<') && tp('', view).includes('data-tell='));
  const kn = tp('facts', full);
  ok('What is known now is Attribute, Value, From with Not true and Edit', ['Attribute', 'Value', 'From'].every((h) => kn.includes('<th scope="col">' + h + '</th>')) && kn.includes('mail, 80%') && kn.includes('data-correct="situation/2026-10-10-denver" data-attr="needs" data-value="rental car"') && kn.includes('data-new-fact="1" data-about="situation/2026-10-10-denver" data-attr="needs" data-value="rental car"') && />Edit</.test(kn) && />Not true</.test(kn));
  const tl = tp('timeline', full);
  ok('the timeline is a vertical dotted list, not a table', tl.includes('<div class="tl">') && !tl.includes('<table') && tl.includes('class="old"') && tl.includes('<span class="v">rental car</span>'));
  ok('a live row can be taken back or kept private; a struck one says so and can be undone', tl.includes('data-retract="o1"') && />Take back</.test(tl) && tl.includes('data-private="o1" data-keep="1"') && />Keep private</.test(tl) && tl.includes('You struck this') && tl.includes('data-undo-strike="1" data-subject="situation/2026-10-10-denver" data-attr="lodging"') && />Undo</.test(tl) && !tl.includes('data-retract="o2"') && !tl.includes('data-retract="o3"'));
  ok('the timeline escapes what the ship said', !tl.includes('<b>Pine</b>') && tl.includes('&lt;b&gt;Pine&lt;/b&gt;'));
  const mo = tp('', full);
  ok('More has Merge into another, Names and aliases, Download and Delete, the panels folded', />Merge into another</.test(mo) && />Names and aliases</.test(mo) && />Download</.test(mo) && />Delete</.test(mo) && mo.includes('data-open-panel="merge"') && /data-more-panel="merge" hidden/.test(mo) && /data-more-panel="alias" hidden/.test(mo) && mo.includes('data-unalias="the trip"') && mo.includes('data-merge-this="situation/2026-10-10-denver"'));
  const sc = render.bodySharingCard({ id: 'thing/boat', kind: 'thing', attrs: {} }, shState, shShares, {});
  ok('the sharing card is compact, with a Share with someone button that opens the full controls', /Share with someone/.test(sc) && /<details[^>]*class="[^"]*share-more[^"]*"[\s\S]*data-share-body="thing\/boat"/.test(sc));
  ok('Prep is a card with its parts as lead-ins, and says so when the ship has nothing to prepare', (() => { const h = render.prepCard({ participants: [{ id: 'person/alice', name: 'Alice', relationship: 'colleague' }], owe_them: [{ title: 'review deck' }] }, 'situation/x'); return h.includes('<h2>Prep</h2>') && h.includes('id="body-prep" data-id="situation/x"') && h.includes('<b>People.</b>') && h.includes('review deck'); })()
    && /Nothing to prepare/.test(render.prepCard({}, 'situation/x')) && render.prepCard({}, 'situation/x').includes('data-id="situation/x"'));
  ok('the page wires the new World controls to routes the ship has', /worldSphere = el\.value/.test(src) && src.includes("post('/geocode/wake', {})") && src.includes("text: 'Draft a short message chasing '") && src.includes("api('/corrections/' + seg(c.id), { method: 'DELETE' })")
    && /ds\.graphKinds/.test(src) && /ds\.tell\b/.test(src) && /ds\.prepMe/.test(src) && /ds\.openPanel/.test(src) && src.includes('factDialog(ds.about, ds.attr, ds.value)') && !src.includes('data-more="merge"'));
  ok('the sphere choice ends when World is left, and the quick graph chips follow what is hidden', /worldSphere && route\(location\.hash\)\.area !== 'world'/.test(src) && render.worldTab('graph', { state: wState, hidden: { person: true } }, NOW).includes('data-graph-kinds="all" aria-pressed="false"'));
  // graph
  const gq = wt('graph');
  ok('the graph has quick chips for kinds and folds the long checkbox row', ['all', 'person', 'place', 'situation'].every((k) => gq.includes('data-graph-kinds="' + k + '"')) && />All kinds</.test(gq) && />People</.test(gq) && /<details[^>]*>\s*<summary>More kinds<\/summary>[\s\S]*data-kind="person"[\s\S]*id="graph-past"/.test(gq) && gq.includes('<canvas id="graph"') && gq.includes('id="graph-pane"'));
  ok('the explorer redraws from the screen that is drawn', !/seen\['explore '\]/.test(src) && /function drawnState\(/.test(src));
  ok('the graph has a view name of its own', render.route('#world/graph').name === 'wgraph' && render.route('#bodies').name !== 'wgraph' && render.needs('world', 'graph', '').join() === '/state');
  ok('the map chips, the map and its list redraw together', wm.startsWith('<div class="wc">') && /<div id="map-all" class="stack">[\s\S]*data-map-kind[\s\S]*On the map[\s\S]*<\/div>/.test(wm));
  ok('a closed situation can be opened again and one with no outcome can be given one', sit.includes('data-reopen="situation/2026-10-01-washer"') && !sit.includes('data-outcome="situation/2026-10-01-washer"')
    && wt('situations', { state: { bodies: [sitBody('situation/book', 'Book return', { ends: rowV('2026-10-15T00:00:00Z') })], actions: [] } }).includes('data-outcome="situation/book"')
    && !wt('situations', { state: { bodies: [sitBody('situation/book', 'Book return', { ends: rowV('2026-10-15T00:00:00Z') })], actions: [] } }).includes('data-reopen'));
  ok('looking back leaves out what had no facts by then, and says so', render.knownThen({ me: 'person/me', bodies: [sitBody('situation/then', 'Then', { status: rowV('open') }), { id: 'situation/later', attrs: {} }, { id: 'situation/empty', attrs: { needs: [] } }] }).bodies.map((b) => b.id).join() === 'situation/then'
    && /state: knownThen\(s\)/.test(src) && wt('situations', { asOf: '2026-10-16T00:00' }).includes('Things with no facts by then are left out'));
  ok('looking back offers no reopen', !wt('situations', { asOf: '2026-10-16T00:00' }).includes('data-reopen'));
  const one = (st) => ({ id: 'situation/x', kind: 'situation', name: 'X', aliases: [], attrs: st ? { status: { value: st } } : {}, involved: [], actions: [], observations: [] });
  ok('a dialog button carries a bare name, its subject travels in the form', !/attr: '[^']*="/.test(src) && /name="subject" value="' \+ esc\(ds\.outcome\)/.test(src));
  ok('a situation page closes an open one and reopens a closed one', tp('', one('')).includes('data-outcome="situation/x"') && !tp('', one('')).includes('data-reopen') && tp('', one('closed')).includes('data-reopen="situation/x"') && !tp('', view).includes('data-outcome'));
  const under = render.pagePlans([{ id: 'situation/x', kind: 'situation', name: 'X' }, { id: 'thing/van', kind: 'thing', name: 'The van' }], 'thing/van');
  ok('a page can be filed under the thing it was opened from', under.opts[0][0] === 'thing/van' && under.cur === 'thing/van' && under.opts.length === 2 && render.pagePlans([{ id: 'situation/x', kind: 'situation', name: 'X' }], '').opts.length === 1);
  const wTone = (note) => { const h = wt('watches', { watches: { watches: [{ id: 'w1', type: 'renewal', label: 'Van plate', note: note }] } }); return h.includes('class="dot r"'); };
  ok('a watch that is only waiting is not shown as a fault, and one that could not look is', !['not due yet', 'waiting', 'update received', 'already triggered', 'renewal window reached', 'overdue: follow-up proposed', 'unchanged'].some(wTone) && ['no url set', 'url answered 404', 'writer refused renewal task'].every(wTone));
  const due1 = render.payloadLine({ todo_due_ms: Date.parse('2026-10-15T00:00:00Z') }, {});
  ok('a time in a payload is told as a time', !due1.includes('1791') && !due1.includes('_ms') && due1.includes('todo due') && /1[45] Oct( \d{4})? \d\d:\d\d/.test(due1));
  ok('a closed situation has no next move', !tp('', one('closed')).includes('Yours') && tp('', one('')).includes('Yours'));
  const owned = Object.assign({}, one(''), { attrs: { keeper: rowV({ ref: wState.bodies[0].id }) }, observations: [{ id: 'o1', attr: 'keeper', value: { ref: wState.bodies[0].id }, at: '2026-10-01T00:00:00Z', status: 'live' }] });
  ok('a fact that names a thing shows its name', ['facts', 'timeline'].every((t) => tp(t, owned).includes('>' + wState.bodies[0].name + '</a>')));
  ok('a screen still on its way is marked, and the mark goes when it is drawn', /function markBusy\(here\)/.test(src) && (src.match(/markBusy\(v\.here\)/g) || []).length === 3 && /#view\[aria-busy=true\]/.test(css));
  ok('World opens with no more requests than the explorer did', render.needs('world', 'everything', '').length <= 3);
}
// ---- checks: capture and journal ----
{
  const cState = { bodies: [
    { id: 'situation/2026-10-10-denver', kind: 'situation', name: 'Denver trip', attrs: {}, involved: [] },
    { id: 'sphere/work', kind: 'sphere', name: 'Work', attrs: {}, involved: [] }] };
  const need = { id: 'd1', status: 'needs_target', title: 'Call with the <b>contractor</b>', created: '2026-10-17T10:00:00Z', text_len: 900, question: 'Who is "Speaker 2"?', candidates: [{ id: 'situation/2026-10-10-denver', name: 'Denver trip', reason: 'same week' }], suggested_new: { name: 'Kitchen', sphere: 'sphere/work' } };
  const cd = (tab, d) => render.captureTab(tab, d, NOW);
  const failed = cd('dump', { state, dumps: [{ id: 'd1', status: 'error', kind: 'notes', created: NOW, preview: 'The boat cover is in the shed', error: 'no model configured (enable Reins or set api_key)' }] });
  ok('a text that could not be read says which text it was, and where to set up a model',
    failed.includes('The boat cover is in the shed') && failed.includes('#settings/assistant') && failed.includes('Not read') && !failed.includes('api_key'));
  ok('a dump with a question asks it', cd('dump', { dumps: [need], state: cState }).includes('data-dump-pick-id') && cd('dump', { dumps: [need], state: cState }).includes('Speaker 2'));
  ok('a failed dump can be tried again and says why', (() => { const h = cd('dump', { dumps: [{ id: 'd2', status: 'error', error: 'no model', text_len: 3, created: '2026-10-17T10:00:00Z', title: 'Notes' }], state: cState }); return h.includes('no model') && h.includes('data-dump-retry="d2"'); })());
  ok('the dump form keeps its fields and its file drop', ['data-dump-send', 'name="kind"', 'name="title"', 'name="target"', 'id="dump-text"', 'data-dump-file', 'id="dump-lists"'].every((s) => cd('dump', { dumps: [], state: cState }).includes(s)));
  ok('a dump keeps its view, delete, create and pick buttons', (() => { const h = cd('dump', { dumps: [need, { id: 'd3', status: 'filed', title: 'Newsletter', filed_obs: 4, filed_acts: 1, created: '2026-10-17T10:00:00Z' }], state: cState }); return ['data-dump-pick-id', 'data-dump-create-id', 'data-dump-drop="d1"', 'data-dump-view="d3"', 'data-dump-drop="d3"'].every((s) => h.includes(s)); })());
  ok('a dump escapes the text it was given', !cd('dump', { dumps: [need], state: cState }).includes('<b>contractor</b>'));
  ok('Capture links to Settings for the reader switches', cd('read', {}).includes('href="#settings') && cd('browsing', {}).includes('href="#settings'));
  const verdicts = { chat: { '2026-10-17': { n: 3, outcomes: { facts: 1, stranger: 1, ignored: 1 }, items: [
    { at: '2026-10-17T08:12:00Z', chat: 'Lena <b>Hale</b>', outcome: 'facts', facts: 2, notes: ['practice moved'] },
    { at: '2026-10-17T07:05:00Z', chat: '~sampel-palnet', outcome: 'stranger', facts: 0, notes: ['a stranger'] },
    { at: '2026-10-17T07:00:00Z', chat: 'x', outcome: 'ignored', facts: 0, notes: [] }] } },
    mail: { '2026-10-17': { n: 1, outcomes: { facts: 1 }, items: [{ at: '2026-10-17T08:31:00Z', chat: 'Airline', outcome: 'facts', facts: 2, notes: [] }] } } };
  const rd = cd('read', { ex: { records: { chat_last: { at: '2026-10-17T08:12:00Z', down: { at: '2026-10-17T08:00:00Z', notes: ['model: 502'] } }, mail_last: { at: '2026-10-17T08:31:00Z' } }, verdicts } });
  ok('What was read counts the day and lists each message with what it came to', rd.includes('Gave facts') && rd.includes('Lena') && rd.includes('stranger') && rd.includes('Airline') && !rd.includes('<b>Hale</b>'));
  ok('What was read can be narrowed to a reader and a day', cd('read', { ex: { verdicts }, reader: 'mail' }).includes('Airline') && !cd('read', { ex: { verdicts }, reader: 'mail' }).includes('Lena') && /data-read-reader="chat"/.test(rd) && /data-read-day/.test(rd));
  ok('What was read says when the model was down, and offers a peek and a read now', rd.includes('model: 502') && rd.includes('data-chat-peek') && rd.includes('data-wake-reader'));
  ok('nothing read says so', /Nothing was read/.test(cd('read', { ex: { verdicts: {} } })) && /Nothing was read/.test(cd('read', {})));
  const tiles = (o, n) => cd('read', { ex: { verdicts: { chat: { '2026-10-17': { n: n, outcomes: o, items: [{ at: '2026-10-17T07:00:00Z', chat: 'x', outcome: 'down', notes: [] }, { at: '2026-10-17T07:00:00Z', chat: 'x', outcome: 'not read', notes: [] }] } } } } });
  const tl = (h, l) => (h.match(new RegExp('<span class="n">(\\d+)</span><span class="sm sec">' + l)) || [])[1];
  const t1 = tiles({ down: 3, facts: 1, nothing: 2, 'not read': 1, ignored: 1 }, 8);
  ok('what the model never read is not counted as empty', tl(t1, 'Seen') === '8' && tl(t1, 'Gave facts') === '1' && tl(t1, 'Nothing in them') === '2' && tl(t1, 'Not read') === '5');
  ok('a message left when the model was down says so', t1.includes('Model down') && t1.includes('<span class="pill w">Not read'));
  ok('the evening review says when nothing was sent', render.eveningCard({ day: '2026-10-17', line: '' }).includes('nothing was sent') && !render.eveningCard({ day: '2026-10-17', line: '' }).includes('Sent for') && render.eveningCard({ day: '2026-10-17', line: '2 due today' }).includes('Sent for 2026-10-17'));
  ok('reader links open the readers group', cd('read', {}).includes('href="#settings/readers"') && !cd('browsing', {}).includes('href="#settings"'));
  const peek = render.peekWords({ since: '2026-10-17T00:00:00Z', chat: { answered: true, conversations: 3, picked: 2, messages: 7, changed: ['a'] }, channels: { answered: false, note: 'groups desk not installed <x>' } });
  ok('a chat peek says what a pass would find and why one side could not answer', peek.includes('3 conversations') && peek.includes('7 messages') && peek.includes('groups desk not installed') && !peek.includes('<x>'));
  const recent = { interests: { at: '2026-10-17T00:00:00Z', topics: [{ topic: 'Heat <b>pumps</b>' }, { topic: 'Trail maps' }] }, research: [{ id: 'situation/2026-10-10-denver', name: 'Denver trip', url: 'https://hotel.example/parking', at: '2026-10-16T00:00:00Z' }], forms: [{ id: 'f1', title: 'Finish the ski rental booking' }], last: { pass_at: '2026-10-17T08:00:00Z', unread: 64, tied: 5, sent: 5, filed: 3, notes: ['one note'] } };
  const br = cd('browsing', { status: { enabled: true, model: 'zdr-model', days: 7, inbox: 64, last: recent.last }, recent, state: cState });
  ok('Browsing shows pages tied to plans with not-about and make-place buttons', br.includes('https://hotel.example/parking') && br.includes('data-browsing-unrelate') && br.includes('data-browsing-place') && br.includes('data-url="https://hotel.example/parking"'));
  ok('Browsing shows the forms left half done with make-a-task and drop', br.includes('data-form-task="f1"') && br.includes('data-form-drop="f1"') && br.includes('Finish the ski rental booking'));
  ok('Browsing shows what you have been into, the last pass and a run-now', br.includes('Trail maps') && !br.includes('<b>pumps</b>') && br.includes('64') && br.includes('data-browsing-wake') && br.includes('data-file-page'));
  ok('Browsing says when it is off or has no model', /No zero-retention model yet/.test(cd('browsing', { status: { enabled: true, model: '' }, recent: {} })) && /is off/.test(cd('browsing', { status: { enabled: false }, recent: {} })));
  const fl = { follows: [{ name: 'notes-denver', path: 'notes/denver-trip', title: 'Denver <b>notes</b>', status: 'following', situation: 'situation/2026-10-10-denver', read_at: '2026-10-17T08:40:00Z', note: '' }, { name: 'notes-reunion', path: 'notes/reunion', status: 'failed', note: 'the page was deleted' }, { name: 'q', path: 'notes/q', status: 'queued' }, { name: 'r', path: 'notes/r', status: 'resolved', note: 'resolved: fixed' }], state: cState };
  const pg = cd('pages', fl);
  ok('Followed pages list each page with its situation, state and note', pg.includes('notes/denver-trip') && pg.includes('href="#body/situation/2026-10-10-denver"') && pg.includes('Denver trip') && pg.includes('the page was deleted') && pg.includes('Following') && pg.includes('Could not be read') && !pg.includes('<b>notes</b>'));
  ok('every followed page has a Stop, and a page asks for what its situation still needs', ['notes/denver-trip', 'notes/reunion', 'notes/q', 'notes/r'].every((x) => pg.includes('data-follow-stop="' + x + '"')) && pg.includes('<th scope="col">Still needs</th>')
    && cd('pages', { follows: [fl.follows[0]], state: { bodies: [{ id: 'situation/2026-10-10-denver', kind: 'situation', name: 'Denver trip', attrs: { needs: { value: 'a <i>rental</i> car' } } }] } }).includes('data-label="Still needs">a &lt;i&gt;rental&lt;/i&gt; car'));
  ok('Stop posts to the ship and refreshes', src.includes("post('/follow/stop', { path: ds.followStop })"));
  ok('Followed pages offers a look at every page now and how to follow one', pg.includes('data-follow-wake') && /Send to orrery/.test(pg));
  ok('no followed pages says how to add one', /Follow a page/.test(cd('pages', { follows: [] })) && /Follow a page/.test(cd('pages', {})));
  ok('a dump is not deleted without asking', /dumpDrop\) \{\s*if \(!confirm\(/.test(src));
  ok('Capture opens on the dump form', render.route('#capture').tab === 'dump' && render.tabList('capture', state).map((x) => x[0]).join() === 'dump,read,browsing,pages');
  ok('each Capture tab asks only for what it shows', render.needs('capture', 'dump', '').join() === '/dumps,/state' && render.needs('capture', 'read', '').join() === '/explore' && render.needs('capture', 'browsing', '').join() === '/browsing,/browsing/recent' && render.needs('capture', 'pages', '').join() === '/follows,/state');
  ok('the dump tab keeps the view name the poll and the form guard know', render.route('#capture/dump').name === 'dump' && render.route('#dump').name === 'dump');
  ok('the old Capture address opens the dump form', render.route('#capture').area === 'capture' && render.route('#capture').name === 'dump');

  const jr = (tab, d) => render.journalTab(tab, d, NOW);
  ok('a day with no brief says so', /No brief/.test(jr('day', { brief_last: null })) && /No brief/.test(jr('day', {})));
  const brief = { day: '2026-10-18', at: '2026-10-18T11:00:00Z', text: 'Today. 09:30 <b>Standup</b>\nWhen to leave. [1] 11:40', tags: { A1: { action: 'a1' } }, notes: ['said once'], map: 'pin-s(1,2)' };
  const dy = jr('day', { brief_last: brief, briefs: { days: ['2026-10-18', '2026-10-17', '2026-10-16'] }, nudge: { day: '2026-10-18', sent: [{ title: 'Free now: Reading?', at: '2026-10-18T07:40:00Z' }] } });
  ok('the day shows the brief text escaped, its map, a make-again button and its notes', dy.includes('09:30') && !dy.includes('<b>Standup</b>') && dy.includes('brief-map') && dy.includes('data-brief-wake') && dy.includes('said once'));
  ok('earlier days are listed and open on a press, the date field too', dy.includes('data-journal-day="2026-10-17"') && dy.includes('data-journal-day="2026-10-16"') && !dy.includes('data-journal-day="2026-10-18"') && dy.includes('data-journal-date'));
  ok('the day shows the nudges pushed and holds slots for the evening review and the weather', dy.includes('Free now: Reading?') && dy.includes('id="evening-slot"') && dy.includes('id="weather-slot"'));
  ok('a chosen earlier day is drawn in place of the latest', jr('day', { brief_last: brief, picked: { day: '2026-10-17', at: '2026-10-17T11:00:00Z', text: 'Older words' } }).includes('Older words') && !jr('day', { brief_last: brief, picked: { day: '2026-10-17', text: 'Older words' } }).includes('09:30'));
  const wk = jr('week', { review_last: { day: '2026-10-18', at: '2026-10-18T22:00:00Z', text: 'You slept <b>well</b>', line: '3 h of work, 2 workouts' }, reviews: { days: ['2026-10-18', '2026-10-11'] } });
  ok('the week shows the review escaped, a make-now button and the earlier weeks', wk.includes('You slept') && !wk.includes('<b>well</b>') && wk.includes('data-review-wake') && wk.includes('data-journal-week="2026-10-11"') && !wk.includes('data-journal-week="2026-10-18"'));
  ok('no review says so', /No review/.test(jr('week', {})));
  const hs = {}, ws = {};
  for (let i = 0; i < 6; i++) { const day = '2026-10-' + String(12 + i); hs[day] = { day, steps: 5000 + i * 1000, active_minutes: 30, sleep: [{ start: day + 'T03:00:00Z', end: day + 'T10:00:00Z' }], workouts: i === 5 ? [{ start: day + 'T06:00:00Z', end: day + 'T06:30:00Z', type: 'Run' }] : [], partial: false }; ws[day] = { day, active_minutes: 240 + i, blocks: [] }; }
  const bd = jr('body', { health_days: hs, work_days: ws });
  ok('Body and desk draws steps, sleep and desk time as bars with a table beneath', bd.includes('Steps') && bd.includes('Sleep') && bd.includes('At the desk') && /class="bars"/.test(bd) && bd.includes('<table') && bd.includes('Run') && /never facts/.test(bd));
  ok('Body and desk with no device says where it comes from', /device/.test(jr('body', { health_days: {} })) && /device/.test(jr('body', {})));
  ok('a day with no sleep or steps is a gap, not NaN', !/NaN|Infinity/.test(jr('body', { health_days: { '2026-10-17': { day: '2026-10-17' } }, work_days: {} })));
  const ag = jr('agents', { world: { day: '2026-10-18', text: 'Today is Sunday.\nLate: <i>x</i>' } });
  ok('What agents see shows the digest escaped with a copy button', ag.includes('Today is Sunday.') && !ag.includes('<i>x</i>') && ag.includes('data-copy-digest') && /<pre/.test(ag));
  ok('no digest says so', /digest/.test(jr('agents', {})));
  ok('Journal opens on the day and lists its tabs', render.route('#journal').tab === 'day' && render.tabList('journal', state).map((x) => x[0]).join() === 'day,week,body,agents');
  ok('each Journal tab asks only for what it shows', render.needs('journal', 'day', '').join() === '/settings?lists=no,/briefs' && render.needs('journal', 'week', '').join() === '/settings?lists=no,/reviews' && render.needs('journal', 'body', '').join() === '/health,/work' && render.needs('journal', 'agents', '').join() === '/world');
}
// ---- checks: settings ----
// the ship's /settings answer, full: every card has something to say
const setDoc = {
  schema: { kinds: { person: { attrs: ['status'] } }, style: 'Short and plain', preferences: ['Never propose calls before ten'] },
  policy: { auto: ['task'], push: 'proposed', retention_days: 365, sensitive: ['health'], todo_calendar: 'c1', event_calendar: 'c2',
    rules: [{ id: 'r1', kind: 'calendar', by: 'mail', effect: 'approve' }] },
  generator: Object.assign({}, gen, { home_zone: '' }), generator_last: genLast,
  reconcile_last: { at: '2026-09-20T01:00:00Z', times: 2, activities: ['activity/ballet'], people_made: 1, participants: 3, proposed: 1, merged: 0, retired: 20, pruned: 0 },
  telegram: tg, telegram_last: Object.assign({}, tgLast, { down: { update_id: 9, at: '2026-09-21T02:00:00Z', notes: ['model: 404'] } }),
  exec_last: execLast,
  chat: chat, chat_last: Object.assign({}, chatLast, { lists_seen: { dms: 2, channels: 1, at: '2026-10-10T00:00:00Z' }, down: { at: '2026-09-22T22:07:08Z', notes: ['model: 502'] } }),
  chat_lists: { dms: { items: [{ id: '~sampel-palnet', name: 'Sam' }, { id: '~zod', name: '' }], note: '' }, channels: { items: [], note: 'groups desk not installed' } },
  calendar_last: calLast,
  mail: { enabled: true, poll_minutes: 10, model: 'x/y' }, mail_last: { at: '2026-09-23T11:00:00Z', since: '2026-09-23T10:00:00Z', conversations: 2, changed: 3, read: 2, filed: 4, strangers: 1, held: 0, read_today: 2, notes: ['A1: approved'] },
  brief_last: { day: '2026-09-23', at: '2026-09-23T11:00:05Z', tags: { a: 1 }, notes: [], map: 'pin-l-1+d9534f(-89.5,39.6)' },
  read: { enabled: true, model: 'x/y' }, read_last: { at: '2026-09-24T20:00:00Z', read: 1, filed: 4, read_today: 3, notes: ['n'] },
  reasons: [{ reason: 'Already done', count: 11 }, { reason: 'Never propose calls before ten', count: 2 }],
  tally: [{ by: 'generator', kind: 'task', kept: 41, dismissed: 9, reasoned: 3, waiting: 1, failed: 0 }],
  corrections: [{ id: '1', subject: 'person/a', attr: 'x', value: 'y', why: 'we changed it', at: '2026-09-17T00:00:00Z', by: 'owner' }],
  travel: { enabled: true, token_set: true, lead_min: 10, buffer_min: 5, position_at: '2026-10-04T20:00:00Z' },
  travel_last: { next: { name: 'Parent meeting', starts: '2026-10-04T21:00:00Z', minutes: 32, leave_by: '2026-10-04T20:23:00Z' }, notes: ['told the owner'] },
  review_last: { at: '2026-10-11T22:00:00Z', text: 'Your week' },
  health_days: 9, health_last: { day: '2026-10-11', steps: 4210, workouts: [{}] }, work_last: { day: '2026-10-11', active_minutes: 545 },
  nudge_last: { day: '2026-10-11', sent: [{ title: 'Desk time', at: '2026-10-11T15:00:00Z' }] },
  rhythm: { quiet_from: '22:00', quiet_to: '07:00', family_from: '', family_to: '', evening_from: '18:00', evening_to: '21:00', weekend_from: '09:00', weekend_to: '12:00', per_window: 2, young_age: 0, young_share: 100, review_at: '20:00', brief: true, brief_at: '06:30', week_review: false, paused: false },
  outdoors: { weather: true, pota: true, pota_location: 'US-GT', pota_radius_km: 30 }, weather_last: { forecast_at: '2026-10-11T08:00:00Z', alerts: 1, note: '' }, parks_last: { at: '2026-10-11T08:00:00Z', near: 4, added: 2 },
  search: { enabled: true, api_key_set: true, monthly_cap: 500 }, search_last: { at: '2026-10-11T06:00:00Z', looked: 3, filled: 5, used: 61 },
  browsing: { enabled: true, interval_hours: 3, model: 'z/zdr', exclude: ['news.example'] }, browsing_last: { pass_at: '2026-10-11T08:00:00Z', unread: 5, tied: 2, sent: 1, filed: 1 },
  browsing_interests: { at: '2026-10-11T00:00:00Z', topics: [{ topic: 'canoes' }] },
  armillary: { offered: true, rev: 3, mode: 'follow', settings: { generator: { following: false, model: 'm/own', applied: true }, mail: { following: true, applied: true, model: 'm/mail' }, search: { following: true, applied: true } } },
};
const setTabs = ['assistant', 'rules', 'readers', 'day', 'around', 'jobs', 'backup', 'advanced'];
ok('Settings has its eight groups, in order, behind tabs', render.tabList('settings').map((t) => t[0]).join() === setTabs.join()
  && render.route('#settings/rules').tab === 'rules' && render.route('#settings').tab === 'assistant');
ok('each group draws from an empty ship', setTabs.every((t) => render.settingsTab(t, {}, null).length > 0));
ok('an unknown group draws the first', render.settingsTab('nosuch', {}, null) === render.settingsTab('assistant', {}, null));
ok('a saved key is only said to be set', (() => { const h = render.settingsTab('assistant', { generator: { api_key_set: true } }, null); return h.includes('A key is set') && !/value="[^"]*sk-/.test(h); })());
ok('no key says so', render.settingsTab('assistant', { generator: { api_key_set: false } }, null).includes('No key is set'));
ok('spend is shown as money', render.settingsTab('assistant', { generator_last: { month: '2026-12', spend_month_micro: 1230000, calls_today: 4 } }, null).includes('$1.23'));
ok('a pass that failed or skipped is said so', render.settingsTab('assistant', { generator_last: { at: '2026-09-19T01:07:41Z', error: 'http 402 <b>' } }, null).includes('failed: http 402 &lt;b&gt;')
  && render.settingsTab('assistant', { generator_last: { at: '2026-09-19T01:07:41Z', skipped: true } }, null).includes('skipped'));
ok('backup is off on a co-owner ship', (() => { const h = render.settingsTab('backup', {}, coDelegate); return !h.includes('data-export="1"') && h.includes('~zod'); })());
ok('backup on the main ship saves a copy and inspects one', (() => { const h = render.settingsTab('backup', {}, null); return h.includes('data-export="1"') && h.includes('data-import-check="1"') && h.includes('id="import-preview"') && h.includes('name="bundle"'); })());
ok('the log is escaped and may be empty', /Nothing written/.test(render.logTable([], '')) && !render.logTable([{ op: '<i>' }], '').includes('<i>'));
const logRows = [
  { op: 'observe', ok: true, why: '', by: 'talon', at: '2026-12-24T08:41:00Z' },
  { op: 'act', ok: false, why: 'about: no such body <b>x</b>', by: 'mail', at: '2026-12-24T09:00:00Z' },
  { op: 'merge', ok: true, why: '', by: 'owner', at: '2026-12-23T09:00:00Z' },
];
ok('the log shows newest first, what came of each, and why a refusal', (() => { const h = render.logTable(logRows, '');
  return h.indexOf('act') < h.indexOf('observe') && h.indexOf('observe') < h.indexOf('merge') && h.includes('Applied') && h.includes('Refused') && h.includes('about: no such body &lt;b&gt;x&lt;/b&gt;') && h.includes('data-label="When"'); })());
ok('the log can be narrowed by a word, and says when nothing matches', (() => { const h = render.logTable(logRows, 'MAIL');
  return h.includes('about: no such') && !h.includes('talon') && /Nothing written matches/.test(render.logTable(logRows, 'zzz')); })());
ok('a long log shows the newest hundred and says how many more', (() => { const many = Array.from({ length: 130 }, (_, i) => ({ op: 'op' + i, ok: true, why: '', by: 'x', at: '2026-12-24T08:41:00Z' }));
  const h = render.logTable(many, ''); return h.includes('op129') && !h.includes('>op0<') && h.includes('30 more'); })());
ok('Advanced holds the schema, the policy and the log, and the page reads the log', (() => { const h = render.settingsTab('advanced', setDoc, null);
  return h.includes('id="schema"') && h.includes('id="policy"') && h.includes('data-save="schema"') && h.includes('data-save="policy"') && h.includes('id="log-rows"') && h.includes('data-search="log"'); })()
  && render.needs('settings', 'advanced').join() === '/settings?lists=no' && src.includes("api('/log')"));

// every name and data attribute the old screen drew is still drawn, in one of the groups
const setTmpls = { trip: { name: 'Trip', steps: [{ title: 'Book' }, { title: 'Pack' }] } };
const setReins = { available: true, config: { enabled: true, fallback_openrouter: true, host: '~zod', agent: 'claude', model: 'm', account: 'a' }, hosts: [{ ship: '~zod', harness: 'claude', agents: ['claude'] }], active_target: { host: '~zod', agent: 'claude' } };
const importSample = { bodies: 3, observations: 4, actions: 1, docs: 2, existing_bodies: 5, existing_actions: 1, from_ship: '~zod', version: 160 };
// what the old settings screen drew for this fixture, kept from the last page that had it
const OLD = {'a': ['data-apply-template', 'data-brief-wake', 'data-browsing-wake', 'data-chat-wake', 'data-drop-rule', 'data-drop-template', 'data-empty', 'data-exec-wake', 'data-export', 'data-follow-armillary', 'data-generate', 'data-home-zone', 'data-id', 'data-import-apply', 'data-import-cancel', 'data-import-check', 'data-label', 'data-mail-wake', 'data-make-secret', 'data-matches', 'data-now', 'data-pause-toggle', 'data-picked', 'data-prefer', 'data-read-wake', 'data-reconcile', 'data-review-wake', 'data-save', 'data-save-browsing', 'data-save-cals', 'data-save-chat', 'data-save-generator', 'data-save-mail', 'data-save-outdoors', 'data-save-prefs', 'data-save-read', 'data-save-reins', 'data-save-rhythm', 'data-save-search', 'data-save-telegram', 'data-save-travel', 'data-test-reins', 'data-travel-wake', 'data-uncorrect', 'data-unpick', 'data-wake', 'data-webhook', 'data-webhook-info', 'id=browsing', 'id=chat', 'id=event-cal', 'id=generator', 'id=import-preview', 'id=mail', 'id=outdoors', 'id=pause-status', 'id=policy', 'id=pref-list', 'id=pref-style', 'id=prefs', 'id=read', 'id=reins-card', 'id=reins-slot', 'id=reins-test-out', 'id=rhythm', 'id=rules-card', 'id=rules-slot', 'id=schema', 'id=search', 'id=telegram', 'id=templates-card', 'id=templates-slot', 'id=todo-cal', 'id=transfer', 'id=travel', 'id=webhook-info', 'name=account', 'name=agent', 'name=api_key', 'name=backfill_hours', 'name=brief', 'name=brief_at', 'name=buffer_min', 'name=bundle', 'name=chats', 'name=cooldown_minutes', 'name=dms-find', 'name=effort', 'name=enabled', 'name=escalate', 'name=evening_from', 'name=evening_to', 'name=exclude', 'name=fallback_openrouter', 'name=family_from', 'name=family_to', 'name=gate', 'name=host', 'name=interval_hours', 'name=lead_min', 'name=max_actions', 'name=max_daily', 'name=max_daily_messages', 'name=max_tokens', 'name=max_urgent', 'name=model', 'name=monthly_cap', 'name=people', 'name=per_window', 'name=poll_minutes', 'name=pota', 'name=pota_location', 'name=pota_radius_km', 'name=public_url', 'name=quiet_from', 'name=quiet_to', 'name=read_own', 'name=review_at', 'name=secret', 'name=send_dms', 'name=token', 'name=url', 'name=weather', 'name=week_review', 'name=weekend_from', 'name=weekend_to', 'name=young_age', 'name=young_share'], 'n': {'reins-card': ['enabled', 'fallback_openrouter', 'host', 'agent', 'model', 'account'], 'generator': ['enabled', 'url', 'model', 'api_key', 'effort', 'max_tokens', 'max_actions', 'cooldown_minutes', 'max_daily', 'max_urgent'], 'travel': ['enabled', 'token', 'lead_min', 'buffer_min'], 'rhythm': ['quiet_from', 'quiet_to', 'family_from', 'family_to', 'evening_from', 'evening_to', 'weekend_from', 'weekend_to', 'per_window', 'young_age', 'young_share', 'review_at', 'brief', 'brief_at', 'week_review'], 'outdoors': ['weather', 'pota', 'pota_location', 'pota_radius_km'], 'search': ['enabled', 'api_key', 'monthly_cap'], 'telegram': ['enabled', 'token', 'secret', 'public_url', 'model', 'chats', 'people', 'gate', 'escalate', 'max_daily_messages'], 'chat': ['enabled', 'dms-find', 'people', 'read_own', 'send_dms', 'poll_minutes', 'backfill_hours', 'gate', 'escalate', 'max_daily_messages', 'model'], 'mail': ['enabled', 'poll_minutes', 'backfill_hours', 'gate', 'escalate', 'max_daily_messages', 'model'], 'read': ['enabled', 'gate', 'escalate', 'max_daily_messages', 'model'], 'browsing': ['enabled', 'interval_hours', 'model', 'exclude'], 'transfer': ['bundle']}};
const newAll = setTabs.map((t) => render.settingsTab(t, setDoc, null)).join('') + render.setTemplates(setTmpls) + render.setReins(setReins) + render.setRules(setDoc.policy) + render.importPreview(importSample, 'a.jam');
const attrsOf = (h) => [...new Set([...h.matchAll(/\s(name|data-[a-z-]+|id)="?([^"\s>]*)/g)].map((m) => m[1] === 'name' || m[1] === 'id' ? m[1] + '=' + m[2] : m[1]))].sort();
// each of these is named and has a reason; nothing else may go missing
const SET_GONE = {};
const lostAttrs = OLD.a.filter((a) => !attrsOf(newAll).includes(a) && !SET_GONE[a]);
ok('every name and data attribute of the old settings screen is drawn in the groups', lostAttrs.length === 0, lostAttrs);
ok('every name on the skip list has a reason', Object.values(SET_GONE).every((r) => r.length > 10));
// inside each form, every field the old one held is still there, so a save never loses one
const FORMS_IN = ['generator', 'telegram', 'chat', 'mail', 'read', 'browsing', 'travel', 'rhythm', 'outdoors', 'search', 'reins-card', 'transfer'];
const namesBy = (h) => { const out = {}; const marks = [...h.matchAll(new RegExp('\\sid="(' + FORMS_IN.join('|') + ')"', 'g'))];
  marks.forEach((m, i) => { const seg = h.slice(m.index, i + 1 < marks.length ? marks[i + 1].index : h.length); out[m[1]] = out[m[1]] || new Set(); [...seg.matchAll(/\sname="([^"]+)"/g)].forEach((x) => out[m[1]].add(x[1])); }); return out; };
const oldNames = OLD.n, newNames = namesBy(newAll);
const lostNames = Object.keys(oldNames).flatMap((f) => [...oldNames[f]].filter((n) => !(newNames[f] && newNames[f].has(n))).map((n) => f + '/' + n));
ok('each form keeps every field it had', lostNames.length === 0 && Object.keys(oldNames).length === FORMS_IN.length, lostNames);
// every button the groups draw has a handler on the page
const ownData = [...new Set([...newAll.matchAll(/\s(data-[a-z-]+)=/g)].map((m) => m[1]))].filter((a) => !['data-settings-tab', 'data-label', 'data-was-dms', 'data-was-channels', 'data-id', 'data-empty', 'data-picked', 'data-matches', 'data-search', 'data-now', 'data-model-panel', 'data-schema-panel', 'data-chat-panel', 'data-edit-view', 'data-edit-box', 'data-people-rows', 'data-state-slot'].includes(a));
const camel = (a) => a.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
ok('every data attribute the groups draw is read by the page', ownData.every((a) => src.includes('dataset.' + camel(a))), ownData.filter((a) => !src.includes('dataset.' + camel(a))));
ok('the old screen drew a lot, so the check means something', OLD.a.length > 120, OLD.a.length);

// one form to a group: a save only ever sends what is on the screen
const idsIn = (h) => [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
// the reins form comes into its slot in the Assistant once the ship has answered, so its slot is what the group draws
const FORMS = ['generator', 'telegram', 'chat', 'mail', 'read', 'browsing', 'travel', 'rhythm', 'outdoors', 'search', 'prefs', 'schema', 'policy', 'transfer'];
ok('the reins form fills a slot in the Assistant, bare, with its id', render.settingsTab('assistant', setDoc, null).includes('id="reins-slot"') && !render.settingsTab('assistant', setDoc, null).includes('id="reins-card"')
  && render.setReins(setReins, true).startsWith('<div id="reins-card">') && !render.setReins(setReins, true).includes('<section') && render.setReins(setReins).includes('<section class="card" id="reins-card">'));
ok('each form is in exactly one group', FORMS.every((id) => setTabs.filter((t) => idsIn(render.settingsTab(t, setDoc, null)).includes(id)).length === 1), FORMS.filter((id) => setTabs.filter((t) => idsIn(render.settingsTab(t, setDoc, null)).includes(id)).length !== 1));
ok('a form is whole inside its group: your day holds every rhythm field', (() => { const h = render.settingsTab('day', setDoc, null);
  return ['quiet_from', 'quiet_to', 'family_from', 'family_to', 'evening_from', 'evening_to', 'weekend_from', 'weekend_to', 'per_window', 'young_age', 'young_share', 'review_at', 'brief', 'brief_at', 'news_feed', 'news_topics', 'week_review'].every((n) => h.includes('name="' + n + '"')) && h.includes('data-save-rhythm="1"'); })());
ok('the day shows its saved values and ticks', (() => { const h = render.settingsTab('day', setDoc, null);
  return h.includes('name="quiet_from" value="22:00"') && h.includes('name="family_from" value=""') && /name="brief"[^>]* checked/.test(h) && !/name="week_review"[^>]* checked/.test(h) && h.includes('name="brief_at" value="06:30"'); })());
ok('the calendar choices sit with a save of their own', (() => { const h = render.settingsTab('day', setDoc, null); return h.includes('id="todo-cal" data-now="c1"') && h.includes('id="event-cal" data-now="c2"') && h.includes('data-save-cals="1"'); })());
ok('readers keep their forms and last lines', (() => { const h = render.settingsTab('readers', setDoc, null);
  return ['telegram', 'chat', 'mail', 'read', 'browsing'].every((id) => h.includes('id="' + id + '"')) && h.includes('A token is set. Leave blank to keep it') && h.includes('No secret is set')
    && h.includes('data-picked="dms"><li data-id="~sampel-palnet">Sam') && h.includes('groups desk not installed')
    && h.includes('Update 9 has waited since') && h.includes('canoes') && h.includes('news.example'); })());
ok('emptied chat lists are flagged in the readers group', render.settingsTab('readers', Object.assign({}, setDoc, { chat: { dms: [], channels: [] } }), null).includes('Your DM and channel lists are empty, but the read of '));
ok('the coding work reader has its card and its job', (() => { const d = { reins_work: { enabled: true, interval_minutes: 60, auto_close: false, max_daily: 48, model: '' }, reins_work_last: { at: '2026-10-18T20:48:00Z', read: 3, created: 2, notes: ['<b>'], down: { at: '2026-10-18T20:48:00Z', note: '<i>' } } };
  const h = render.settingsTab('readers', d, null), k = h.slice(h.indexOf('id="reins-work"')), j = render.settingsTab('jobs', d, null);
  return k.includes('name="interval_minutes" value="60"') && k.includes('name="max_daily" value="48"') && /name="enabled" checked/.test(k) && !/name="auto_close" checked/.test(k) && k.includes('data-save-reins-work="1"') && k.includes('opened 2') && !k.includes('<b><') && !k.includes('<i>') && j.includes('data-reins-work-wake="1"'); })());
ok('chat can be picked from in the readers group', render.settingsTab('readers', setDoc, null).includes('name="dms-find"'));
ok('the jobs table runs each job and shows when it last ran', (() => { const h = render.settingsTab('jobs', setDoc, null);
  return ['data-generate', 'data-reconcile', 'data-exec-wake', 'data-wake', 'data-chat-wake', 'data-mail-wake', 'data-read-wake', 'data-browsing-wake', 'data-travel-wake', 'data-brief-wake', 'data-review-wake'].every((a) => h.includes(a + '="1"'))
    && h.includes('3 filed, 1 dropped') && h.includes('data-label="Last ran"') && !/on(click)=/.test(h); })());
ok('a job that is down says so beside its time', render.settingsTab('jobs', setDoc, null).includes('class="pill r"'));
ok('the assistant group holds the pause, the model, the limits and the style', (() => { const h = render.settingsTab('assistant', setDoc, null);
  return h.includes('data-pause-toggle="1"') && h.includes('data-save-generator="1"') && h.includes('name="max_daily" value="24"') && h.includes('data-follow-armillary="generator"') && h.includes('id="reins-slot"') && h.includes('id="pref-style"') && h.includes('data-prefer="Already done"') && !h.includes('data-prefer="Never propose'); })());
ok('a pause that is on offers to resume', render.settingsTab('assistant', { rhythm: { paused: true } }, null).includes('data-pause-toggle="0"') && render.settingsTab('assistant', { rhythm: { paused_until: '2099-01-01T18:00:00Z' } }, null).includes('Paused until 1 Jan 2099 18:00'));
ok('the rules group holds the rules, templates, corrections', (() => { const h = render.settingsTab('rules', setDoc, null);
  return h.includes('id="rules-slot"') && h.includes('data-drop-rule="r1"') && h.includes('id="templates-slot"') && h.includes('data-uncorrect="1"') && h.includes('person/a'); })());
ok('the rules and templates come into their slots and may be empty', render.setRules({}).includes('No standing rules') && render.setTemplates({}).includes('No templates')
  && render.setTemplates(setTmpls).includes('data-apply-template="trip"') && render.setTemplates(setTmpls).includes('2 steps') && render.setReins(null).includes('Checking'));
ok('getting around holds the drive, the weather and the lookups', (() => { const h = render.settingsTab('around', setDoc, null);
  return ['travel', 'outdoors', 'search'].every((id) => h.includes('id="' + id + '"')) && h.includes('data-save-travel="1"') && h.includes('data-save-outdoors="1"') && h.includes('data-save-search="1"') && h.includes('A key is set. Leave blank to keep it') && h.includes('Next: Parent meeting'); })());
ok('ship text is escaped in every group', setTabs.every((t) => { const h = render.settingsTab(t, { generator_last: { at: '2026-09-19T01:07:41Z', notes: ['<img src=x>'] }, telegram_last: { at: '2026-09-19T01:07:41Z', outcome: '<u>' }, corrections: [{ id: '1', subject: '<s>', attr: 'a', value: 'v' }] }, null); return !h.includes('<img src=x>') && !h.includes('<u>') && !h.includes('<s>'); }));

// text typed in one group survives opening another, and a refresh
const drew1 = [{ key: '#generator/model', now: 'b', was: 'a' }, { key: '#generator/url', now: 'u', was: 'u' }, { key: '#telegram/enabled', now: true, was: false }];
ok('a draft is only what differs from what was drawn', JSON.stringify(render.draftsOf(drew1)) === JSON.stringify({ '#generator/model': 'b', '#telegram/enabled': true }));
ok('a draft comes back where the field is drawn again and holds something else', JSON.stringify(render.draftsApply({ '#generator/model': 'b', '#chat/model': 'q', '#mail/model': 'same' }, [{ key: '#generator/model', was: 'a' }, { key: '#mail/model', was: 'same' }])) === JSON.stringify([{ key: '#generator/model', value: 'b' }]));
ok('a form that was just saved is not restored, the others are', JSON.stringify(render.draftsDrop({ '#generator/api_key': 'sk-x', '#telegram/model': 'm' }, { '#generator/api_key': 'sk-x' })) === JSON.stringify({ '#telegram/model': 'm' }));
ok('what was typed after the save is kept', JSON.stringify(render.draftsDrop({ '#rhythm/brief_at': '08:00', '#rhythm/per_window': '3' }, { '#rhythm/brief_at': '07:00', '#rhythm/per_window': '3' })) === JSON.stringify({ '#rhythm/brief_at': '08:00' })
  && JSON.stringify(render.draftsDrop(undefined, null)) === '{}');
ok('a list picked and not saved is a draft too', JSON.stringify(render.draftsOf([{ key: '#chat/picked-dms', now: '~a,~b', was: '~a' }])) === JSON.stringify({ '#chat/picked-dms': '~a,~b' }));
ok('the page keeps drafts for each group, takes them as the person types, and puts them back', src.includes('draftsApply(') && src.includes("addEventListener('input', noteDrafts") && src.includes('data-settings-tab'));
ok('a save sends only the fields that are on the screen', src.includes("var el = view.querySelector('#rhythm [name=\"' + k + '\"]')") && !src.includes("rf[k] = rv(k)"));
ok('the pause may be for a time', src.includes("{ hours: ") && src.includes('pause_hours'));

// the review's findings
ok('a job says when it ran, not when the next drive starts', (() => { const at = '2026-10-04T19:55:00Z', starts = '2026-10-09T21:00:00Z';
  const h = render.settingsTab('jobs', { travel_last: { at, next: { name: 'Dinner', starts, leave_by: starts } } }, null), row = h.slice(h.indexOf('Time to leave')).split('</tr>')[0];
  const last = row.split('data-label="Last ran"')[1].split('</td>')[0]; return last.includes(TW(at)) && !last.includes(TW(starts)); })());
ok('a document that could not be read is not offered to be saved over', (() => { const h = render.settingsTab('advanced', {}, null);
  return !h.includes('undefined') && !h.includes('data-save="schema"') && !h.includes('data-save="policy"') && (h.match(/could not be read/g) || []).length === 2; })());
ok('the log is asked for when Advanced opens, and drawn from what is held otherwise', src.includes('fillLog(wasTab !== tab)') && src.includes('if (logHeld) drawLog();'));
ok('Settings has its own rail, on a wide screen only', src.includes("classList.toggle('railed', v.r.area === 'settings')") && /@media \(min-width: 801px\) \{\s*main\.railed/.test(css));

// the rules group
const kindsOn = (h) => [...h.matchAll(/data-auto-kind="([^"]+)"([^>]*)/g)].filter((m) => m[2].includes('checked')).map((m) => m[1]);
ok('each kind can be approved without asking, but not a merge or a delete', (() => { const h = render.settingsTab('rules', { policy: { auto: ['task', 'merge', 'odd<b>'], push: 'none', retention_days: 90, sensitive: ['health', 'income'] } }, null);
  return kindsOn(h).join() === 'task,odd&lt;b&gt;' && ['note', 'message', 'calendar', 'home'].every((k) => h.includes('data-auto-kind="' + k + '"')) && !h.includes('data-auto-kind="merge"') && !h.includes('data-auto-kind="delete"')
    && h.includes('<option value="none" selected>') && h.includes('name="retention_days" value="90"') && h.includes('value="health, income"'); })());
ok('saving the rules changes only what the forms show', (() => { const pol = { auto: ['task', 'merge', 'fact'], rules: [{ id: 'r1' }], push: 'all', peer_push: 'asks', retention_days: 30 };
  const a = render.policyWith(pol, { shown: ['task', 'note', 'fact'], on: ['note', 'fact'] }), b = render.policyWith(pol, { push: 'none', retention_days: '400', sensitive: ' Health, ,income' });
  return JSON.stringify(a) === JSON.stringify({ auto: ['merge', 'note', 'fact'], rules: [{ id: 'r1' }], push: 'all', peer_push: 'asks', retention_days: 30 })
    && JSON.stringify(b.auto) === JSON.stringify(pol.auto) && b.push === 'none' && b.retention_days === 400 && JSON.stringify(b.sensitive) === '["health","income"]' && b.rules.length === 1 && pol.push === 'all'; })());
ok('a policy that could not be read shows no rules forms', (() => { const h = render.settingsTab('rules', {}, null); return !h.includes('data-save-auto') && !h.includes('data-save-push') && /could not be read/.test(h); })());
ok('a rule names what it is about, not its id', (() => { const h = render.setRules({ rules: [{ id: 'r2', effect: 'propose', kind: 'message', about: 'person/gran' }] }, { bodies: [{ id: 'person/gran', kind: 'person', name: 'Gran <b>' }] }); return h.includes('about Gran &lt;b&gt;') && !h.includes('person/gran'); })());
ok('a rule is told in words, and one that asks is not shown as an approval', (() => { const h = render.setRules({ rules: [{ id: 'r2', effect: 'propose', kind: 'message', about: 'person/gran', channel: 'x<i>' }] });
  return h.includes('Messages about person/gran') && h.includes('x&lt;i&gt;') && h.includes('Asks you') && !h.includes('Approves') && h.includes('data-new-rule="1"'); })());
const ruleBodies = [{ id: 'person/gran', name: 'Gran' }, { id: 'sphere/home', name: 'Home', kind: 'sphere' }, { id: 'person/sam', name: 'Sam' }, { id: 'person/sam-2', name: 'Sam' }, { id: 'situation/trip', name: 'Trip' }];
const rf = (o) => render.ruleFrom(Object.assign({ effect: 'approve', kind: '', about: '', until: '', closes: false }, o), ruleBodies);
ok('a new rule names its kind, its subject or its sphere, and when it stops', JSON.stringify(rf({ kind: 'calendar', about: 'gran' })) === JSON.stringify({ rule: { effect: 'approve', kind: 'calendar', about: 'person/gran' } })
  && JSON.stringify(rf({ effect: 'propose', about: 'sphere/home' })) === JSON.stringify({ rule: { effect: 'propose', sphere: 'sphere/home' } })
  && JSON.stringify(rf({ about: 'Trip', closes: true })) === JSON.stringify({ rule: { effect: 'approve', about: 'situation/trip', until: 'when-closed', situation: 'situation/trip' } })
  && /^2099-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(rf({ kind: 'task', until: '2099-03-02' }).rule.until));
ok('a rule that would match everything, nobody, or two people is not sent', !!rf({}).error && !!rf({ about: 'Nobody' }).error && /two/i.test(rf({ about: 'Sam' }).error) && !!rf({ about: 'gran', closes: true }).error);
ok('a template can be made and edited', render.setTemplates({}).includes('data-edit-template=""') && !render.setTemplates({}).includes('PUT /api') && render.setTemplates(setTmpls).includes('data-edit-template="trip"'));
const tdoc = { name: 'Trip', sphere: 'sphere/home', attrs: { needs: 'x' }, steps: [{ title: 'Book', kind: 'task', payload: { a: 1 } }, { title: 'Sitter', depends_on_step: 0 }, { title: 'Pack', depends_on_step: 1 }] };
ok('an edited template keeps what the form does not show', JSON.stringify(render.templateFrom(tdoc, ' Trip 2 ', render.templateRows(tdoc))) === JSON.stringify(Object.assign({}, tdoc, { name: 'Trip 2' })));
ok('taking a step out moves what waited on the others and frees what waited on it', (() => { const rows = render.templateRows(tdoc);
  const a = render.templateFrom(tdoc, 'T', render.stepOut(rows, 0)), b = render.templateFrom(tdoc, 'T', rows.map((r, i) => i === 1 ? Object.assign({}, r, { title: '  ' }) : r));
  return JSON.stringify(a.steps) === JSON.stringify([{ title: 'Sitter' }, { title: 'Pack', depends_on_step: 0 }]) && b.steps.length === 2 && b.steps[1].title === 'Pack' && !('depends_on_step' in b.steps[1]) && tdoc.steps[1].depends_on_step === 0; })());
ok('a step may only wait for one before it, and its words are escaped', (() => { const h = render.templateForm('A<b>', render.templateRows({ steps: [{ title: '<i>' }, { title: 'two', depends_on_step: 0 }] }));
  const sel = h.split('name="step_after"'); return !h.includes('<i>') && !h.includes('A<b>') && !sel[1].split('</select>')[0].includes('value="0"') && sel[2].includes('<option value="0" selected>'); })());
ok('a new template gets a free id the ship takes', render.templateId('Weekend Trip!', {}) === 'weekend-trip' && render.templateId('Weekend trip', { 'weekend-trip': {}, 'weekend-trip-2': {} }) === 'weekend-trip-3' && /^[a-z0-9-]+$/.test(render.templateId('\u65c5', {})));

// what the pictures of the pages showed
const noPoint = 'no point: no home with a geo and no position from the phone';
ok('the ship\'s own note on missing weather is told in plain words', ['today', 'journal', 'settings'].every((w) => {
  const h = w === 'today' ? render.today({ bodies: [], actions: [], situations: [] }, [], { weather_last: { note: noPoint } }, Date.parse('2026-10-18T21:00:00Z'))
    : w === 'journal' ? render.weatherCard({ note: noPoint }) : render.settingsTab('around', { weather_last: { note: noPoint } });
  return !h.includes('no point') && h.includes('No weather yet') && !(w === 'today' && h.includes('<span class="pill">')); }));
ok('a stamp held as a fact reads as the reader\'s own time', render.fmtValue('2026-12-26T22:03:49Z') === T('2026-12-26T22:03:49Z') && render.fmtValue('2026-12-26') === '2026-12-26'
  && !render.exploreRows({ bodies: [{ id: 'activity/swim', kind: 'activity', name: 'Swim', attrs: { starts: { value: '2026-12-26T22:03:49Z', at: '2026-12-01T00:00:00Z' } } }] }, { kind: 'activity' }).includes('T22:03:49Z'));
ok('the menu counts what Today says is waiting for a yes', render.yesCount({ actions: [{ status: 'proposed', kind: 'task' }, { status: 'approved', kind: 'task' }, { status: 'proposed', kind: 'task', payload: { quiet: true } }] }) === 1
  && render.yesCount(null) === 0);

ok('a stamp with parts of a second is told on the reader\'s clock too', !render.fmtValue('2026-12-26T22:03:49.385Z').includes('T'));
ok('a screen whose first answer fails says so, and does not keep the last screen under its name',
  src.includes("if (drawn !== v.here && isCurrent(v.token, viewNow().token)) show('<p class=\"bad\">This page could not be read. Open it again to try once more.</p>');"));

ok('Capture asks for the world as it is now, so what a text just made has its name',
  src.includes("if (v.name === 'body') return lastState ? Promise.resolve(lastState) : api('/state');"));
{
  const filed = (o, a) => render.captureTab('dump', { dumps: [{ id: 'd', status: 'filed', title: 'T', target: 'situation/x', filed_obs: o, filed_acts: a }], state: { bodies: [] } });
  ok('one fact and one action are counted as one', filed(1, 1).includes('1 fact, 1 action.') && filed(4, 0).includes('4 facts, 0 actions.'));
}

// what a slow ship does to the page
render.dumpOpen.d3 = 'the <b>whole</b> text';
ok('an opened text is drawn by the list, so a redraw keeps it', render.captureTab('dump', { dumps: [{ id: 'd3', status: 'filed', title: 'Newsletter', created: '2026-10-17T10:00:00Z' }], state: state }, '2026-10-17T10:00:00Z').includes('<pre class="dump-preview">the &lt;b&gt;whole&lt;/b&gt; text</pre>'));
delete render.dumpOpen.d3;
ok('the live stream is let go when the page is left', /addEventListener\('pagehide', function \(\) \{ if \(streamStop\) streamStop\.abort\(\); \}\)/.test(src) && /fetch\(KEEP, \{[^\n]*signal: streamStop\.signal \}\)/.test(src));
// a second function or var of one name silently replaces the first
const named = {};
src.split('\n').forEach((line) => {
  const one = /^  (?:function|var) ([\w$]+)/.exec(line);
  if (!one) return;
  const all = [one[1]].concat(line.startsWith('  var ') ? [...line.matchAll(/, ([A-Za-z_$][\w$]*) = /g)].map((x) => x[1]) : []);
  all.forEach((x) => { named[x] = (Object.hasOwn(named, x) ? named[x] : 0) + 1; });
});
const twice = Object.keys(named).filter((x) => named[x] > 1);
ok('no name is declared twice in the page' + (twice.length ? ': ' + twice.join(', ') : ''), twice.length === 0);

const twin = new Function((src.match(/function twinOf\(el, all\) \{[^\n]*\}/) || [''])[0] + ' return twinOf;')();
const btn = (id) => ({ tagName: 'BUTTON', dataset: { shLook: '1', sphere: id } }), redrawn = [btn('a'), { tagName: 'A', dataset: btn('b').dataset }, btn('b')];
ok('a dialog gives focus back to the same button in a new drawing, or to none', twin(btn('b'), redrawn) === redrawn[2] && twin(btn('c'), redrawn) === undefined
  && twin({ tagName: 'BUTTON', dataset: {} }, [{ tagName: 'BUTTON', dataset: {} }]) === undefined && src.includes("dlgEl.addEventListener('close'") && src.includes('paint(html, v); focusTwin(at);'));

const soon = (held) => { let drew = 0; const f = new Function('todayHeld', 'todaySettings', 'viewNow', 'refresh', src.slice(src.indexOf('function todaySoon()'), src.indexOf("// the bar: its mode, what was typed")) + ' return todaySoon();');
  const out = f(held, () => ({ then: (g) => { g(); return 'waits'; } }), () => ({ name: 'today' }), () => { drew += 1; }); return [out, drew]; };
ok('Today does not wait for the settings the first time, and waits for nothing it holds', soon(null)[0] instanceof Promise && soon({ a: 1 })[0].then && soon({ a: 1 })[1] === 0
  && src.includes("v.name === 'today') return todaySoon();"));
ok('Capture reads the state once', /STATE_VIEWS = \{[^}]*dump: 1/.test(src));


// ---- round 2: Settings and Keys as the approved mockups draw them
const fsx = require('fs'), pth = require('path');
const stateWho = { bodies: [{ id: 'person/lena', kind: 'person', name: 'Lena <b>Hale</b>', ship: '~lena', attrs: {}, involved: [] }, { id: 'person/me', kind: 'person', name: 'me', attrs: {}, involved: [] },
  { id: 'activity/reading', kind: 'activity', name: 'Reading', attrs: { 'per-week': [{ value: 3 }], minutes: [{ value: 30 }] }, involved: [] }, { id: 'activity/ballet', kind: 'activity', name: 'Ballet', attrs: { schedule: [{ value: 'Mon' }] }, involved: [] }] };
// Advanced
const advH = render.settingsTab('advanced', Object.assign({}, setDoc, { schema: { kinds: { situation: { attrs: ['needs', 'waiting-on'], notes: { needs: 'What it is <i>missing</i>' } }, person: { attrs: ['likes'] } }, multi: ['likes'],
  payloads: { task: { priority: 'optional: high only', title: 'required' } } } }), { mode: 'primary', local_version: 159 });
ok('the schema is a chip for each kind and a table of attribute, what it holds and notes for the readers', advH.includes('data-schema-kind="situation" aria-pressed="true">Situation<') && advH.includes('data-schema-kind="person" aria-pressed="false">Person<')
  && advH.includes('data-schema-kind="actions"') && ['Attribute', 'Holds', 'Notes for the readers'].every((c) => advH.includes('<th scope="col">' + c + '</th>'))
  && advH.includes('<td data-label="Attribute">needs</td><td data-label="Holds">One</td>') && advH.includes('<td data-label="Attribute">likes</td><td data-label="Holds">Several</td>')
  && advH.includes('What it is &lt;i&gt;missing&lt;/i&gt;') && !advH.includes('<i>missing</i>') && advH.includes('<td data-label="Attribute">task: priority</td><td data-label="Holds">optional</td>')
  && /data-schema-panel="person" hidden/.test(advH) && !/data-schema-panel="situation" hidden/.test(advH));
ok('the schema and the policy each have Edit as text, and the editor stays hidden with its save', ['schema', 'policy'].every((id) => advH.includes('data-edit-text="' + id + '"') && new RegExp('data-edit-box="' + id + '" hidden><textarea class="i json" id="' + id + '"').test(advH) && advH.includes('data-save="' + id + '"'))
  && advH.includes('<pre>{&quot;auto&quot;:[&quot;task&quot;],&quot;push&quot;:&quot;proposed&quot;') && src.includes("b.dataset.editText"));
ok('For agents says how many tools, their names, the address and how to get a key', advH.includes('Sixteen tools: state, body, search') && advH.includes('<code id="agent-address">/apps/shell/desks/orrery.desk/desk/data/orrery.orrery_app/tools</code>')
  && advH.includes('data-copy-address="1"') && advH.includes('href="#sharing/keys">Make a key') && src.includes('b.dataset.copyAddress') && render.agentPath === '/apps/shell/desks/orrery.desk/desk/data/orrery.orrery_app/tools');
ok('the tool count is the tools in the repo, in either directory', (() => { const root = pth.join(__dirname, '..', 'code', 'lib');
  const dir = ['tool-bundle/tools', 'tools'].map((d) => pth.join(root, d)).filter((d) => fsx.existsSync(d))[0];
  const files = fsx.readdirSync(dir).filter((f) => /^orrery-.*\.hoon$/.test(f)).map((f) => f.slice(7, -5)).sort();
  return files.length > 0 && files.join() === [...render.agentTools].sort().join() && advH.includes(render.agentTools.length === 16 ? 'Sixteen tools' : render.agentTools.length + ' tools'); })());
ok('the log and the version line close the page, and the version is the ship\'s', advH.indexOf('What was written') > advH.indexOf('For agents') && advH.trim().endsWith('<p class="hint">Orrery version 159</p></div>') && !render.settingsTab('advanced', setDoc, null).includes('Orrery version'));
// Readers
const rdH = render.settingsTab('readers', { telegram: { enabled: true, chats: ['1001', '1002'], people: { '1001': 'person/lena' }, max_daily_messages: 200 }, telegram_last: { read_today: 12 },
  chat: { enabled: true, dms: ['~lena', '~sam'], channels: ['chat/~host/general'], people: { '~sam': 'person/lena' } }, chat_last: { read_today: 9 }, mail: { enabled: false } }, null, stateWho);
ok('Telegram is a row for each account: who it is and Change, or Who is this? for an unknown one, escaped, and a way to add one', (() => { const t = rdH.slice(rdH.indexOf('id="telegram"'), rdH.indexOf('id="chat"'));
  return t.includes('<code>1001</code>') && t.includes('<a href="#body/person/lena">Lena &lt;b&gt;Hale&lt;/b&gt;</a>') && t.includes('data-person-edit="1001">Change') && t.includes('<span class="muted">Nobody yet</span>')
    && t.includes('data-person-edit="1002">Who is this?') && t.includes('name="people_add"') && t.includes('data-person-new="telegram"') && !t.includes('<textarea') && !t.includes('<b>Hale</b>'); })());
ok('the people map keeps its shape in a hidden box the save reads', rdH.includes('<input type="hidden" name="people" value="{&quot;1001&quot;:&quot;person/lena&quot;}" data-was="{&quot;1001&quot;:&quot;person/lena&quot;}">') && rdH.includes('<input type="hidden" name="people" value="{&quot;~sam&quot;:&quot;person/lena&quot;}" data-was="{&quot;~sam&quot;:&quot;person/lena&quot;}">')
  && src.includes("JSON.parse(val('people') || '{}')") && src.includes('function paintPeople()'));
ok('a reader is Up or Off, and says how many it read today, and of how many', rdH.includes('<span class="pill g">Up</span>') && rdH.includes('<span class="pill">Off</span>') && rdH.includes('12 read today of 200.') && rdH.includes('9 read today.'));
ok('Chat has chips that open its DMs, channels and people, and a DM with a person with that ship needs no row', (() => { const c = rdH.slice(rdH.indexOf('id="chat"'), rdH.indexOf('id="mail"'));
  return c.includes('data-chat-open="dms" aria-pressed="false">DMs: 2 picked<') && c.includes('data-chat-open="channels" aria-pressed="false">Channels: 1 picked<') && c.includes('data-chat-open="people" aria-pressed="false">People: 2<')
    && /data-chat-panel="dms" hidden/.test(c) && /data-chat-panel="people" hidden/.test(c) && c.includes('<code>~lena</code>') && c.includes('data-person-edit="~lena">Change') && c.includes('data-person-edit="~sam">Change'); })());
ok('each reader links to what it read, and its limits fold away', rdH.includes('href="#capture/read">What it read') && /<details class="fold"><summary>Limits<\/summary>/.test(rdH));
ok('the page draws the rows again from the box, with the people it holds, and a person picker for Who is this?', src.includes("personPicker('person_pick', personPeople()") && src.includes('data-person-set=') && src.includes('fillStateSlots(cold);')
  && src.includes("el.closest('.picker')"));
// Assistant
const asH = render.settingsTab('assistant', Object.assign({}, setDoc, { generator: Object.assign({}, setDoc.generator, { max_daily: 40 }), generator_last: { at: '2026-12-24T08:00:00Z', filed: 1, dropped: 0, calls_today: 9, urgent_today: 2, notes: ['n <u>1</u>', 'n2'] },
  schema: { style: 'Short.', preferences: ['Never propose calls before 10:00', 'Keep Sundays free'] } }), null);
ok('the Assistant runs Pause, Where the thinking runs, Limits and spend, How it writes, How well it does, in that order', (() => { const at = ['<h2>Pause</h2>', '<h2>Where the thinking runs</h2>', '<h2>Limits and spend</h2>', '<h2>How it writes and what you prefer</h2>', '<h2>How well it does</h2>'].map((h) => asH.indexOf(h));
  return at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])); })());
ok('where the thinking runs is a table of jobs with model and source, and the three ways as tabs', ['Job', 'Model', 'From'].every((c) => asH.includes('<th scope="col">' + c + '</th>')) && ['Proposals', 'Mail reader', 'Chat reader', 'Telegram reader', 'Text you hand in', 'Browsing reader', 'Place lookups'].every((j) => asH.includes('data-label="Job">' + j + '<'))
  && ['armillary', 'own', 'reins'].every((w) => asH.includes('data-model-tab="' + w + '" aria-pressed=')) && asH.includes('A model of my own</button>') && asH.includes('Reins on my computer</button>') && src.includes('b.dataset.modelTab'));
ok('only the tab that is open shows, and the model of my own tab holds the generator\'s fields', (() => { const own = asH.slice(asH.indexOf('data-model-panel="own"')); return /data-model-panel="armillary" hidden/.test(asH) === false && /data-model-panel="own" hidden/.test(asH) && /data-model-panel="reins" hidden/.test(asH)
  || (own.includes('name="url"') && own.includes('name="effort"')); })());
ok('it claims no pick by hand a job cannot store: Pick by hand is a way to the form that holds the model', !asH.includes('data-pick-job') && (asH.match(/Pick by hand/g) || []).length >= 1 && asH.includes('href="#settings/readers">Pick by hand'));
ok('the limits card has the spend, passes against the day\'s limit, the limits and a save', asH.includes('<span class="n">9 / 40</span>Passes today (2 urgent)') && ['Passes a day', 'Urgent passes', 'Minutes between passes'].every((l) => asH.includes(l)) && asH.includes('name="max_daily" value="40"'));
ok('the notes of the last pass fold away', asH.includes('<details class="fold"><summary>Notes from the last pass (2)</summary>') && asH.includes('n &lt;u&gt;1&lt;/u&gt;') && !asH.includes('<u>1</u>'));
ok('each preference is a row with Remove, over the box the save reads, and Add one', asH.includes('data-pref-drop="0"') && asH.includes('data-pref-drop="1"') && asH.includes('Never propose calls before 10:00') && /<textarea class="i" id="pref-list"[^>]* hidden>Never propose calls before 10:00\nKeep Sundays free<\/textarea>/.test(asH)
  && asH.includes('name="pref_add"') && src.includes("el.name === 'pref_add'"));
ok('the generator\'s fields and the reins form do not collide', src.includes(":not(#reins-card *)") && src.includes("setReins(r, true)"));
ok('How well it does is You kept and You dismissed', asH.includes('<th scope="col">You kept</th>') && asH.includes('<th scope="col">You dismissed</th>'));
// Rules
const ruH = render.settingsTab('rules', setDoc, null, stateWho), tmH = render.setTemplates({ trip: { name: 'Trip', steps: [{ title: 'Book' }, { title: 'Pack <b>' }] } });
ok('Why you say no lists each reason and how many times, and points to where it becomes a preference', ruH.includes('<h2>Why you say no</h2>') && ruH.includes('Already done') && ruH.includes('11 times') && ruH.includes('href="#settings/assistant">Assistant</a>') && !render.settingsTab('rules', { policy: {} }, null).includes('Why you say no'));
ok('a template says its steps, and offers Start one and Edit', tmH.includes('2 steps: Book, Pack &lt;b&gt;') && !tmH.includes('Pack <b>') && tmH.includes('data-apply-template="trip"') && tmH.includes('data-edit-template="trip"'));
ok('what you struck as wrong names the body and quotes the reason', ruH.includes('data-uncorrect="1"') && render.settingsTab('rules', { policy: {}, corrections: [{ id: '2', subject: 'person/lena', attr: 'phone', value: '1', why: 'we <b>changed</b> it', at: '2026-09-17T00:00:00Z' }] }, null, stateWho).includes('>Lena &lt;b&gt;Hale&lt;/b&gt;</a>: phone = 1')
  && render.settingsTab('rules', { policy: {}, corrections: [{ id: '2', subject: 'person/lena', attr: 'phone', value: '1', why: 'we <b>changed</b> it', at: '2026-09-17T00:00:00Z' }] }, null).includes('\u201cwe &lt;b&gt;changed&lt;/b&gt; it\u201d'));
// Your day
const dyH = render.settingsTab('day', setDoc, null, stateWho);
ok('Your day has the hours as ranges, and the habits the ship looks for room for, from the state', ['Quiet', 'Family time', 'Evening free time', 'Weekend free time'].every((l) => dyH.includes('<span class="lbl">' + l + '</span>')) && dyH.includes('aria-label="Quiet from"')
  && dyH.includes('<h2>Habits it looks for room for</h2>') && dyH.includes('Reading</a>') && dyH.includes('3 a week, 30 min.') && !dyH.includes('Ballet') && /data-state-slot="habits"><\/div>/.test(render.settingsTab('day', setDoc, null)));
ok('the calendars say what was last read', render.settingsTab('day', { calendar_last: { at: '2026-12-24T08:40:00Z', events: 3 } }, null).includes('Events from every calendar are read. Last read ' + T('2026-12-24T08:40:00Z') + ', 3 on the calendar.'));
ok('a save of Your day also sends a changed time zone', src.includes("zoneNew ? post('/generator', { timezone: zoneNew }, 'PUT')"));
// Getting around, Jobs
ok('Getting around points to where the flight service is set', render.settingsTab('around', setDoc, null).includes('<h2>Flights</h2>') && render.settingsTab('around', setDoc, null).includes('href="#world/watches"'));
const jbH = render.settingsTab('jobs', setDoc, null);
ok('each job has a status dot, red when it is down, green when it ran, grey when it never has', /<td data-label="Job"><span class="dot r"><\/span><b>Telegram<\/b>/.test(jbH) && /<td data-label="Job"><span class="dot g"><\/span><b>Proposals<\/b>/.test(jbH) && /<td data-label="Job"><span class="dot "><\/span><b>Daily brief<\/b>/.test(render.settingsTab('jobs', {}, null)) === true);
ok('the notes of a job fold away under its line', /<details class="fold"><summary>Notes from the last pass \(\d+\)<\/summary>/.test(jbH) && jbH.includes('gate: 90, read') && !jbH.replace(/<details class="fold">[\s\S]*?<\/details>/g, '').includes('gate: 90, read'));
// Phone width: nothing in these screens sets a width a phone cannot hold
ok('the new pieces give a phone no fixed width', !/\.(pair|chip\.pick|panels|fold)[^{]*\{[^}]*\bwidth: ?\d+px/.test(css) && /\.pair \{[^}]*minmax\(0, 1fr\)/.test(css));
// ---- round 2: Today ----
const ex2 = { ...state, me: 'person/me', bodies: state.bodies.map((b) => (b.id === 'person/me' ? { ...b, name: 'Robin' } : b)) };
const lookSet = { exec_last: { failed: [{ id: 'x', title: 'Post it', note: 'no channel' }] }, generator_last: { at: '2026-10-18T20:48:00Z', error: 'model said no' } };
const clean2 = { bodies: [{ id: 'person/me', kind: 'person', name: 'Robin', attrs: {} }], situations: [], actions: [] };
const t2 = render.today(clean2, [], lookSet, NOW);
ok('Today greets the owner by the name the ship knows', t2.includes('Good evening, Robin') && !render.today(state, [], {}, NOW).includes('Good evening,'));
ok('the fourth tile is Need a look, counted by the same rules as that tab, and links to it', /<a class="tile" href="#world\/look"><span class="n">2<\/span><span class="lbl">Need a look/.test(t2) && !t2.includes('href="#inbox/snoozed"')
  && render.needsLookCount(clean2, [], lookSet, '2026-10-18T21:00:00Z') === 2 && /<span class="n">0<\/span><span class="lbl">Need a look/.test(render.today({ bodies: [], situations: [], actions: [] }, [], {}, NOW)));
ok('the counted lines are the lines of the tab', (render.needsLook(clean2, [], lookSet, {}, '2026-10-18T21:00:00Z').match(/<details class="look">/g) || []).length === 2);
const locDoc = { peers: [{ ship: '~lena', name: 'Lena <i>H</i>' }], in: [{ ship: '~lena', name: 'Lena', km_from_home: 4, at: '2026-10-18T20:40:00Z', until: '2099-10-18T18:00:00Z' }], out: [{ ship: '~sam', home: true }] };
const near = render.today(ex2, [], { location_doc: locDoc }, NOW);
ok('Near you says who shares where they are, and offers Stop on what you share', near.includes('<h2>Near you</h2>') && near.includes('is sharing where they are') && near.includes('About 4 km from home') && near.includes('You share with ~sam') && near.includes('Until you are home') && near.includes('data-loc-stop="~sam"') && !render.today(ex2, [], {}, NOW).includes('Near you'));
const wxDoc = { periods: [{ start: '2026-10-18T20:00:00Z', temp: 41, rain: 10, short: 'Rain' }, { start: '2026-10-19T00:00:00Z', temp: 44, rain: 30 }, { start: '2026-10-19T03:00:00Z', temp: 42, rain: 80 }, { start: '2026-10-19T06:00:00Z', temp: 39, rain: 60 }], alerts: [{ headline: 'Wind <b>advisory</b>' }] };
const wxHtml = render.today(ex2, [], { weather_last: { note: 'x' }, weather_doc: wxDoc }, NOW);
ok('Today shows the forecast in four columns with its alert, escaped', wxHtml.includes('class="g4" style="text-align:center"') && wxHtml.includes('>Now<') && wxHtml.includes('41\u00b0') && wxHtml.includes('60% rain') && wxHtml.includes('Wind &lt;b&gt;advisory') && !wxHtml.includes('<b>advisory'));
ok('the page reads the forecast and the shares only when the settings point to them, and keeps them five minutes', src.includes("(d.weather_last || {}).forecast_at ? soft('/weather')") && src.includes("(d.travel || {}).position_at ? soft('/location')") && src.includes('weather_doc: x[0], location_doc: x[1]'));
ok('the weather chip says now and when rain comes, and a fault is no chip', wxHtml.includes('41\u00b0, rain after ' + T('2026-10-19T03:00:00Z').slice(-5)) && !render.today(ex2, [], { weather_last: { note: 'the weather service gave no forecast for this point' } }, NOW).split('class="chips">')[1].split('</div>')[0].includes('forecast')
  && render.today(ex2, [], { weather_last: { note: 'the weather service gave no forecast for this point' } }, NOW).includes('<p>The weather service gave no forecast for this point.</p>'));
const longB = 'Today\n\n' + 'Swim practice moved. '.repeat(60);
ok('the brief keeps its lines and is cut at the end of a sentence', (() => { const h = render.today(ex2, [], { brief_last: { text: longB, day: '2026-10-18' } }, NOW); return h.includes('<p class="brief-text">Today\n\nSwim') && h.includes('moved.\u2026</p>'); })());
const sitT = (o) => render.today({ me: 'person/me', bodies: [{ id: 'situation/a', kind: 'situation', name: 'A', attrs: o }], situations: ['situation/a'] }, [], {}, NOW);
ok('a situation that waits on you is your move, on Today and on the board', sitT({ 'waiting-on': { value: { ref: 'person/me' } } }).includes('<span class="pill w">Your move</span>') && sitT({ 'waiting-on': { value: { ref: 'person/sam' } } }).includes('<span class="pill w">Waiting</span>') && sitT({ starts: { value: '2099-01-01T00:00:00Z' } }).includes('<span class="pill">Upcoming</span>'));
ok('the late card leads with Mark done and leaves failing and dismissing to the action itself', /<section class="card late[\s\S]*?<\/section>/.exec(lateHtml)[0].includes('btn s p" data-move="h1:done"') && !/<section class="card late[\s\S]*?<\/section>/.exec(lateHtml)[0].includes('h1:failed'));
ok('the heading chips sit at the end of the bar', /\.grow \{ flex: 1; \}/.test(css) && todayHtml.includes('<span class="grow"></span><div class="chips">'));

// ---- round 2: Inbox ----
const i2 = (o) => ({ id: 'x', kind: 'task', title: 'T', status: 'proposed', proposed: '2026-10-18T10:00:00Z', by: 'generator', about: [], history: [], ...o });
const rowOf = (o) => /data-inbox-pick[\s\S]*?<\/button>/.exec(render.inboxList([i2(o)], ex2, 'waiting', NOW))[0];
ok('an Inbox row says why it was proposed, or its due time, and only then when', rowOf({ payload: { why: 'School <b>form</b>' } }).includes('<div>School &lt;b&gt;form&lt;/b&gt;</div>') && rowOf({ due: '2099-01-01T10:00:00Z', about: ['person/me'] }).includes('. Robin.</div>') && rowOf({}).includes('Proposed '));
const i2set = [i2({ id: 'w1' }), i2({ id: 'w2' }), i2({ id: 'ap1', status: 'approved' }), i2({ id: 'sn', payload: { snooze_until: '2099-01-01T00:00:00Z' } }), i2({ id: 'wo', payload: { assignee: { ref: 'person/sam' } } }), i2({ id: 'qd', kind: 'message', payload: { quiet: true } })];
const chipsHtml = render.inboxChips(i2set, 'waiting', NOW);
ok('the chips are the mockup\'s, in its order, with the counts the page holds', ['Waiting', 'Approved', 'Late', 'Snoozed', 'With others', 'Quiet drafts', 'Done', 'Dismissed', 'Failed']
  .map((w) => chipsHtml.indexOf('>' + w)).every((x, i, a) => x >= 0 && (i === 0 || x > a[i - 1])) && /Waiting <span class="count">2<\/span>/.test(chipsHtml) && /Approved <span class="count">1<\/span>/.test(chipsHtml)
  && /With others <span class="count">1<\/span>/.test(chipsHtml) && /Quiet drafts <span class="count">1<\/span>/.test(chipsHtml) && !/Done <span class="count">/.test(chipsHtml) && !chipsHtml.includes('History'));
const closed2 = [i2({ id: 'd1', status: 'done' }), i2({ id: 'd2', status: 'done' }), i2({ id: 'x1', status: 'dismissed' }), i2({ id: 'f1', status: 'failed' })];
ok('the closed chips count when the whole list is held, and each lists its own status', /Done <span class="count">2<\/span>/.test(render.inboxChips(i2set, 'done', NOW, closed2)) && /Failed <span class="count">1<\/span>/.test(render.inboxChips(i2set, 'done', NOW, closed2))
  && render.inFilter(closed2[2], 'dismissed', NOW) && !render.inFilter(closed2[2], 'done', NOW) && render.inFilter(closed2[3], 'history', NOW) && !render.inFilter(closed2[3], 'waiting', NOW));
ok('waiting is what needs a yes, approved is the rest still open, and each open action sits under one', i2set.every((a) => ['waiting', 'approved', 'snoozed', 'assigned', 'quiet'].filter((f) => render.inFilter(a, f, NOW)).length === 1));
ok('the old addresses still open something: the closed tabs share one screen and one request', ['history', 'done', 'dismissed', 'failed'].every((t) => render.route('#inbox/' + t).name === 'inbox:history' && render.needs('inbox', t, '', 'inbox:history').join() === '/state,/actions?status=all&limit=200')
  && ['late', 'snoozed', 'quiet', 'assigned'].every((t) => render.route('#inbox/' + t).tab === t && render.needs('inbox', t, '', 'inbox:' + t).join() === '/state'));
const detail2 = render.inboxList([i2({ id: 'p9', kind: 'message', title: 'Tell Lena', due: '2026-10-19T10:00:00Z', payload: { to: 'person/sam', why: 'Lena has not seen it', priority: 'high', depends_on: 'step-1' }, about: ['thing/subaru'],
  history: [{ at: '2026-10-18T07:12:00Z', status: 'proposed', by: 'generator' }, { at: '2026-10-18T07:40:00Z', status: 'proposed', by: 'owner', note: 'compact <b>please</b>' }] }),
  i2({ id: 'p10', title: 'After it', payload: { depends_on: 'p9' } })], state, 'waiting', NOW);
const at2 = (...xs) => xs.map((x) => detail2.indexOf(x));
ok('the detail card runs title, text, main button, Answer in words, Dismiss; then the fields; then About, Why, Comes after, Then, Asked by; then Change it in your words; then History', (() => { const a = at2('<h3 class="t">Tell Lena', '<p class="sec">Sends this message', 'data-move="p9:approved">Send it', 'data-answer-open="p9"', 'data-move="p9:dismissed">Dismiss',
    '<span>Due</span>', '<span>Priority</span>', '<span>Snooze</span>', '<dt>About</dt>', '<dt>Why</dt>', '<dt>Comes after</dt>', '<dt>Then</dt>', '<dt>Asked by</dt>', 'Change it in your words', 'data-refine="p9">Rewrite', 'Always allow ones like this</button>', '<h2>History</h2>');
  return a.every((x, i) => x >= 0 && (i === 0 || x > a[i - 1])); })(), at2('<span>Due</span>', '<dt>Then</dt>', '<h2>History</h2>'));
ok('what follows it is named under Then, and the history is told newest first and escaped', detail2.includes('<dt>Then</dt><dd>After it</dd>') && detail2.indexOf('compact &lt;b&gt;please') < detail2.indexOf('Proposed</b> <span class="mut xs">' + T('2026-10-18T07:12:00Z')) && !detail2.includes('<b>please'));
ok('Who does it is a field with its own button for a task, and the header says kind and status', render.inboxList([i2({ id: 't1' })], state, 'waiting', NOW).includes('<div class="f assign"><span>Who does it</span>') && detail2.includes('<h2>message, waiting</h2>'));
ok('the main button is named for the kind', [['task', 'Approve'], ['message', 'Send it'], ['calendar', 'Put it on the calendar'], ['resolve', 'Close it'], ['merge', 'Merge them'], ['fact', 'It is true'], ['preference', 'Keep it']]
  .every(([k, l]) => render.inboxList([i2({ id: 'k1', kind: k })], state, 'waiting', NOW).includes('data-move="k1:approved">' + l + '</button>')));
ok('an approved action offers Mark done as its main button, and Carrying things out runs the executor with what it last did', render.inboxList([i2({ id: 'a7', status: 'approved' })], state, 'approved', NOW, { exec: { at: '2026-10-18T08:40:00Z', sent: 1, placed: 2, ticked: 1, failed: [{ id: 'f' }] } }).includes('class="btn p" data-move="a7:done">Mark done')
  && render.inboxList([i2({ id: 'a7', status: 'approved' })], state, 'approved', NOW, { exec: { at: '2026-10-18T08:40:00Z', sent: 1, placed: 2, ticked: 1, failed: [{ id: 'f' }] } }).includes('Last pass ' + T('2026-10-18T08:40:00Z') + '. Sent 1, placed 2, ticked 1, failed 1.')
  && render.inboxList([i2({ id: 'a7', status: 'approved' })], state, 'approved', NOW).includes('data-exec-wake="1">Run now') && !render.inboxList([i2({ id: 'a7', status: 'approved' })], state, 'approved', NOW).includes('Last pass'));

// ---- round 2: Capture, Dump text ----
const dst = { me: 'person/me', bodies: [{ id: 'person/me', kind: 'person', name: 'Robin' }, { id: 'person/lena', kind: 'person', name: 'Lena <i>H</i>' }, { id: 'situation/denver', kind: 'situation', name: 'Denver trip' }] };
const dform = render.captureTab('dump', { dumps: [], state: dst });
ok('the dump form has What it is, Who is speaking, When it was said, Where it came from, and the Facts only switch', ['>What it is<', '>Who is speaking<', '>When it was said<', '>Where it came from<'].every((x) => dform.includes(x)) && dform.includes('name="speaker"')
  && dform.includes('<option value="Lena &lt;i&gt;H&lt;/i&gt;">') && !dform.includes('Robin</option>') && dform.includes('name="said_at"') && dform.includes('type="datetime-local"') && dform.includes('name="source"') && dform.includes('placeholder="A link, if any"')
  && dform.includes('<input type="checkbox" role="switch" name="facts_only"><span>Facts only, propose nothing<small>Good for old mail or an archive.</small>') && dform.includes('name="title"') && dform.includes('name="target"'));
ok('the page sends those fields to the dump route as the ship reads them', ['speaker: spkEl', "said_at: said && !isNaN(said.getTime()) ? said.toISOString() : ''", 'source: srcEl', 'facts_only: !!(factsEl && factsEl.checked)'].every((x) => src.includes(x))
  && ['speaker', 'said_at', 'source', 'facts_only'].every((k) => appHoon.includes("'" + k + "'")));
const needH = render.captureTab('dump', { dumps: [{ id: 'q1', status: 'needs_target', title: 'Call <b>x</b>', question: 'Who is Speaker 2?', created: '2026-10-17T10:00:00Z', text_len: 10, preview: 'raw <i>text</i>', candidates: [], suggested_new: {} }], state: dst });
ok('a text that needs a word is an amber card with a picker and Go on, and the rest folded', needH.includes('class="card amb"') && needH.includes('<h2>Needs a word from you</h2>') && needH.includes('data-dump-pick-id="q1">Go on</button>') && needH.includes('<details class="dump-more">') && needH.includes('raw &lt;i&gt;text&lt;/i&gt;') && !needH.includes('<b>x</b>'));
const recH = render.captureTab('dump', { dumps: [{ id: 'r1', status: 'error', title: 'Meeting notes', created: '2026-10-17T10:00:00Z', error: 'model answered 503', preview: 'the text' }, { id: 'r2', status: 'filed', title: 'Newsletter', filed_obs: 4, filed_acts: 1, created: '2026-10-17T10:00:00Z' }], state: dst });
ok('Recent is compact rows, the text and errors folded, with Try again on a failure', recH.includes('<h2>Recent</h2>') && recH.includes('<details class="dump-more"><summary>Text and errors</summary><p>the text</p><p class="bad">model answered 503</p>') && recH.includes('data-dump-retry="r1">Try again</button>') && recH.includes('data-dump-view="r2">See</button>')
  && /<div>Not read\. Your text is kept\./.test(recH));

// ---- round 2: Capture, What was read and Browsing ----
const rd2 = render.captureTab('read', { ex: { verdicts: { chat: { '2026-10-17': { n: 2, outcomes: { held: 1, facts: 1 }, items: [{ at: '2026-10-17T07:05:00Z', chat: '~sampel-palnet', outcome: 'held', notes: ['A stranger. Read only if you say so. ' + 'x'.repeat(250)] }, { at: '2026-10-17T07:06:00Z', chat: 'Lena', outcome: 'facts', notes: ['y'.repeat(250)] }] } } } } });
ok('the reader chips list every reader, with or without a pass, and Read now sits beside the peek', ['Telegram', 'Chat', 'Mail', 'Web', 'Browsing'].every((n) => rd2.includes('aria-pressed="false">' + n + '</button>')) && rd2.includes('data-chat-peek="1">Peek without reading</button> <button type="button" class="btn s p" data-wake-reader="chat">Read now'));
ok('a held item shows its whole reason, a fact line is clipped as before', rd2.includes('x'.repeat(250)) && !rd2.includes('y'.repeat(250)));
const br2 = render.captureTab('browsing', { status: { enabled: true, model: 'm', inbox: 64 }, recent: { last: { pass_at: '2026-10-17T08:00:00Z', unread: 5, tied: 5, sent: 5, filed: 3 }, research: [{ id: 'situation/d', name: 'Denver trip', url: 'https://h.example/p', at: '2026-10-16T00:00:00Z' }] }, state: { bodies: [] } });
ok('Browsing tells the last pass as one line, and gives each page its plan after a stop', br2.includes('64 pages waiting, 5 new, 5 tied to something, 5 read by the model, 3 facts filed.') && br2.includes('Denver trip</a>. ' + T('2026-10-16')));

// ---- round 2: Sharing ----
const deadSt = { bodies: [{ id: 'sphere/garden-1a2b', kind: 'sphere', name: 'Garden <i>club</i>', attrs: { twin: { value: { ship: '~pri', id: 'sphere/garden' }, obs: '9-z', at: '2026-12-01T00:00:00Z' } } },
  { id: 'person/priya', kind: 'person', name: 'Priya', ship: '~pri', attrs: { sphere: { value: { ref: 'sphere/garden-1a2b' }, obs: '1-a', by: '~pri' } } }, { id: 'thing/pot', kind: 'thing', name: 'Pot', attrs: { sphere: { value: { ref: 'sphere/garden-1a2b' }, obs: '1-b', by: '~pri' }, geo: { value: '1,2', by: 'ship' } } }] };
const gRow = (by, ref) => ({ value: { ref: ref || 'sphere/garden-1a2b' }, by: by });
const cameSt = { bodies: deadSt.bodies.concat([
  { id: 'person/me', kind: 'person', attrs: { sphere: gRow('~pri') } },
  { id: 'person/ann', kind: 'person', attrs: { sphere: gRow('~pri'), phone: { value: '1', by: 'owner' } } },
  { id: 'person/bo', kind: 'person', attrs: { sphere: gRow('~pri'), mood: { value: 'x', by: 'reconcile' } } },
  { id: 'thing/car', kind: 'thing', attrs: { sphere: [gRow('~pri'), gRow('~pri', 'sphere/home')] } },
  { id: 'thing/mine', kind: 'thing', attrs: { sphere: gRow('owner') } }]) };
const deadSh = { sphere_shares: {}, sphere_offers: {}, offer_answers: {}, situation_shares: {}, shares: {}, offers: {}, accepted: {}, sphere_follows: {} };
const deadH = render.sphereList(deadSt, deadSh, NOWS);
ok('a sphere whose host stopped sharing is offered Keep or Delete under Needs you, with what came from it counted', deadH.includes('Priya stopped sharing Garden &lt;i&gt;club&lt;/i&gt;') && deadH.includes('What you already hold stays. Nothing new will come. 2 things came from it.')
  && deadH.includes('data-sh-gone-keep="sphere/garden-1a2b" data-obs="9-z">Keep it as mine') && deadH.includes('data-sh-gone-del="sphere/garden-1a2b">Delete it') && deadH.includes('class="card acc" id="sh-needs"'));
const liveSh = { ...deadSh, sphere_follows: { '~pri|sphere/garden': { role: 'peer', host: '~pri', sphere: 'sphere/garden', local: 'sphere/garden-1a2b', mode: 'read', last: '', error: '', pending: [] } } };
ok('a followed sphere, or one with no answer from the ship, is not called stopped', !render.sphereList(deadSt, liveSh, NOWS).includes('stopped sharing') && !render.sphereList(deadSt, {}, NOWS).includes('stopped sharing') && !render.sphereList(shS, shAll, NOWS).includes('stopped sharing'));
ok('Keep takes the twin row back and Delete asks first, naming the sphere, its things by kind, and that there is no undo', src.includes("post('/retract', { id: a.obs") && /shAsk\('Delete ' \+ gone \+ ' and what came from it\?', shGoneWords\(gone, kids, stay\.length\)/.test(src)
  && src.includes("!(full.observations || []).every(") && src.includes('This deletes the sphere ') && src.includes('There is no undo.'));
ok('Needs you is empty and plain with nothing to do, and accented when it has something', !render.sphereList({ bodies: [] }, deadSh, NOWS).includes('class="card acc"') && render.sphereList({ bodies: [] }, deadSh, NOWS).includes('Nothing waits for you.') && listH.includes('class="card acc" id="sh-needs"'));
ok('your own shared sphere, which holds a twin row for a peer\'s copy, is not called stopped', !render.sphereList({ bodies: [{ id: 'sphere/home', kind: 'sphere', name: 'Home', attrs: { twin: { value: { ship: '~pri', id: 'sphere/home-909d' }, obs: '3-c' } } }, { id: 'sphere/book-beef', kind: 'sphere', name: 'Book', attrs: { twin: { value: { ship: '~pri', id: 'sphere/book-beef-12ab' }, obs: '3-d' } } }] }, deadSh, NOWS).includes('stopped sharing'));
const mg = render.spherePage('sphere/work', 'manage', { bodies: [{ id: 'sphere/work', kind: 'sphere', name: 'Work <b>x</b>', attrs: { summary: { value: 'Taxes and the "office"', obs: '2-b' } } }] }, shAll, { policy: { peer_push: 'all' } });
ok('Manage shows Name and What it is for as fields with Save, escaped, and the change-push switch as the policy says', mg.includes('<label class="f">Name<input class="i" name="sh-name" maxlength="60" value="Work &lt;b&gt;x&lt;/b&gt;">') && mg.includes('name="sh-summary" maxlength="200" value="Taxes and the &quot;office&quot;"')
  && mg.includes('data-sh-about="sphere/work">Save') && mg.includes('data-sh-push="1" checked><span>Every change someone makes') && !mg.includes('Rename')
  && !render.spherePage('sphere/work', 'manage', shS, shAll, { policy: { peer_push: 'asks' } }).includes('data-sh-push="1" checked') && render.spherePage('sphere/work', 'manage', shS, shAll, {}).includes('href="#sharing/pushes"') && !render.spherePage('sphere/work', 'manage', shS, shAll, {}).includes('data-sh-push'));
ok('Home keeps its name, and Manage asks for the policy once', ph('manage', 'sphere/home').includes('name="sh-name" maxlength="60" value="Home" readonly') && render.needs('sharing', 'manage', 'sphere/work', 'sharing').join() === '/state,/shares,/policy' && render.needs('sharing', 'people', 'sphere/work', 'sharing').join() === '/state,/shares');
const own2 = render.sharingTab('ships', { state: shS, owners: { mode: 'primary', ships: [{ ship: '~sampel-dozzod-palnet', label: 'Robin (work)', added: '2026-12-01T00:00:00Z', last_seen: '2026-12-24T08:41:00Z' }, { ship: '~littel-wolfur', added: '2026-12-24T00:00:00Z' }], offers: [] } });
ok('the co-owner tab has Ships that run as you, with the primary row, and What a co-owner ship may do beside it', own2.includes('<h2>Ships that run as you</h2>') && own2.includes('Primary. This one holds everything.') && own2.includes('data-owner-drop="~sampel-dozzod-palnet"') && own2.includes('data-owner-drop="~littel-wolfur" data-waiting="1"') && own2.includes('data-owner-add="1">Add a ship')
  && own2.includes('<h2>What a co-owner ship may do</h2>') && own2.includes('It cannot add ships, mint keys, export or restore.') && !own2.includes('mockup'));

// ---- round 2: Journal ----
const jbr = { day: '2026-12-24', at: '2026-12-24T07:00:00Z', text: 'Today.' };
const jday = render.journalTab('day', { brief_last: jbr, briefs: { days: ['2026-12-24', '2026-12-23'] } }, NOW);
ok('the brief and the earlier days are headed by the day in words, and the date field shows the day on screen', jday.includes('<h2>Brief for Thursday 24 December</h2>') && jday.includes('data-journal-day="2026-12-23"><span class="dot"></span><span class="m"><b>Wednesday 23 December</b>') && jday.includes('value="2026-12-24"'));
const jwk = render.journalTab('week', { review_last: { day: '2026-12-20', at: '2026-12-20T22:00:00Z', text: 'x' }, reviews: { days: ['2026-12-20', '2026-12-13'] } }, NOW);
ok('the week and the earlier weeks are headed in words', jwk.includes('<h2>Week to Sunday 20 December</h2>') && jwk.includes('<b>To 13 December</b>'));
const jhs = {}, jws = {}; const todayIso = new Date().toISOString().slice(0, 10);
['2026-12-11', todayIso].forEach((d) => { jhs[d] = { day: d, steps: 8000, sleep: [{ start: d + 'T00:00:00Z', end: d + 'T06:00:00Z' }], workouts: [{ start: d + 'T06:40:00Z', end: d + 'T07:12:00Z', type: 'Run' }] }; jws[d] = { day: d, active_minutes: 60 }; });
const jbd = render.journalTab('body', { health_days: jhs, work_days: jws }, NOW);
ok('the charts run from the first day, as 11 Dec, to Today, and the table says so far for today', jbd.includes('<span>11 Dec</span><span>Today</span>') && jbd.includes('aria-label="11 Dec: 8,000 steps"') && jbd.includes('so far</td>') && /Run, 32 min<\/b><div>[A-Z][a-z]+day 06:40/.test(jbd));
ok('the bars are the mockup\'s: a baseline, 22 px at most, no fade', /\.wc \.bars \{[^}]*gap: 2px[^}]*border-bottom/.test(css) && /\.wc \.bar-i i \{[^}]*min\(22px, 100%\)/.test(css) && !/\.wc \.bar-i i \{[^}]*opacity/.test(css));

// ---- the page review ----
ok('Delete takes only what the other ship alone filed: never me, nor a body with a fact of yours or in another sphere', render.shCame(cameSt, 'sphere/garden-1a2b').map((b) => b.id).join() === 'person/priya,thing/pot');
const cameWith = (more, acts) => render.shCame({ ...cameSt, bodies: cameSt.bodies.concat(more), actions: acts || [] }, 'sphere/garden-1a2b').map((b) => b.id).join();
const inGarden = { value: { ref: 'sphere/garden-1a2b' }, by: '~pri', obs: 'g' };
ok('a thing a third ship wrote on is not the host\'s alone', cameWith([{ id: 'thing/dave', kind: 'thing', name: 'D', attrs: { sphere: [inGarden], colour: { value: 'red', by: '~dave', obs: 'd' } } }]) === 'person/priya,thing/pot'
  && cameWith([{ id: 'thing/two', kind: 'thing', name: 'T', attrs: { sphere: [inGarden], twin: [{ value: { ship: '~pri', id: 'thing/t' }, by: 'share', obs: 'e' }, { value: { ship: '~dave', id: 'thing/t' }, by: 'share', obs: 'f' }] } }]) === 'person/priya,thing/pot');
ok('a thing with an open action, or that something staying names, stays', cameWith([], [{ id: 'a', kind: 'task', status: 'approved', about: ['thing/pot'] }]) === 'person/priya'
  && cameWith([{ id: 'situation/mine', kind: 'situation', name: 'M', attrs: { participants: [{ value: { ref: 'person/priya' }, by: 'owner', obs: 'h' }] } }]) === 'thing/pot');
const gw = render.shGoneWords('Garden', render.shCame(cameSt, 'sphere/garden-1a2b'), 5);
ok('the Delete question counts what goes and what stays', gw.includes('the 2 things that came from the other ship alone (1 person, 1 thing)') && gw.includes('5 things in it stay and only leave this sphere') && gw.includes(render.shCame(cameSt, 'sphere/garden-1a2b').map((b) => b.name).join(', ')));
const locDay = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const sitOn = (attrs) => ({ id: 'situation/s', kind: 'situation', name: 'Fair', attrs: Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, { value: v }])) });
ok('a bare date is a whole local day: under way today, over the day after it ends', render.phase(sitOn({ starts: locDay(0) })) === 'under way' && render.phase(sitOn({ starts: locDay(1) })) === 'upcoming'
  && render.phase(sitOn({ starts: locDay(-1), ends: locDay(0) })) === 'under way' && render.phase(sitOn({ ends: locDay(-1) })) === 'over' && render.phase(sitOn({ ended: locDay(0) })) === 'over');
ok('a bare date matches its own local day and has no clock time', render.sameDay(locDay(0), new Date()) && !render.sameDay(locDay(1), new Date()) && !render.sameDay(locDay(-1), new Date()) && render.clock(locDay(0)) === '' && render.clock(new Date().toISOString()) !== '');
const midn = (off) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + off).toISOString(); };
ok('an event from midnight to midnight here lasts all day, and one with a time or no end does not', render.dayClock(sitOn({ starts: midn(0), ends: midn(1) })) === 'All day' && render.dayClock(sitOn({ starts: midn(0) })) === '00:00' && render.dayClock(sitOn({ starts: locDay(0) })) === 'All day' && render.dayClock(sitOn({ starts: midn(0), ends: locDay(2) })) === 'All day' && render.dayClock(sitOn({ starts: midn(0), ends: new Date(Date.parse(midn(0)) + 5400000).toISOString() })) === '00:00');
ok('what came with a sphere is worked out again when Delete is pressed', src.includes('shCame(st, a.shGoneDel)') && src.includes('if (!now[x.id] ||'));
ok('the people map keeps what was drawn beside its value, so a draft of it is noticed', /name="people" value="[^>]*data-was="/.test(src) && src.includes('el.dataset.was !== undefined'));
ok('the text box has a name, and removing a rule asks first', src.includes('aria-label="Text to read"') && src.includes("if (!confirm('Remove this rule?"));
ok('a long id wraps in the explorer table', /\.wc table\.explore td \.pill \{[^}]*overflow-wrap: anywhere/.test(css));
const jgap = render.journalTab('body', { health_days: { '2026-12-11': { day: '2026-12-11', steps: 8000 }, '2026-12-12': { day: '2026-12-12' } }, work_days: {} }, NOW);
ok('an average says how many days had a number when some had none', jgap.includes('Average of the 1 day with a number, last 2 days') && jbd.includes('Average a day, last 2 days'));
console.log('ALL OK (' + n + ' checks)');
