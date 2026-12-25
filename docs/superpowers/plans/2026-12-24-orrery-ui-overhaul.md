# Orrery page overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rework orrery's page to the look of the Grubbery shell and Armillary, give every owner feature a place on it, and make shared spheres easy to see and manage.

**Architecture:** The current page is reworked in place, one area at a time, on one branch. Drawing stays in pure functions that take data and return HTML, exported for the node tests, and the app half of `orrery.js` keeps fetching, refresh and click handling. The ship gains five owner-only reads, a count on each followed sphere, and one added word in an existing answer between ships.

**Tech Stack:** Plain JavaScript and CSS with no build step, Hoon on Grubbery, node for page tests, Python for the matrices.

**Spec:** `docs/superpowers/specs/2026-12-24-orrery-ui-overhaul-design.md`. The approved mockups are `docs/superpowers/specs/2026-12-24-ui-mockups/page.html` and `spheres.html`. They fix layout, wording and colours. Where they disagree with the spec, the spec wins.

## Global Constraints

- Work starts from the `main` that holds the co-owner work, on a new branch, and not before.
- One release at the end. A push to `main` with a new `code/version.json` is a release and needs the owner's yes. Commits on the branch are local and are not pushed.
- Commits are by `nisfeb <business@nisfeb.com>`, with no AI attribution. The commit-msg hook is never bypassed: a plain type (`feat`, `fix`, `test`, `refactor`), no scope, a subject of at most 72 characters, body lines of at most 72.
- Test only on throwaway copies made with `fleet clone`, never on ~wyl while another session holds its claim (`fleet claim` replaces a claim without asking, so read `fleet ls` first). Never write to ~ricsul-bilwyt.
- ~wyl's `compiled` snapshot has a kernel too old for `dev-deploy.py`. Clone `dep` from `gate` and `wep` from `lattice-k35`, then `dev-deploy.py ... --add`, wait for `GET /version`, then `--approve`. These two are "the host" and "the peer" below.
- Clones cannot reach each other. For a two-ship test, stop both and start both in one `unshare -rn` namespace, without `-p`, with a socat bridge for each HTTP port.
- The MCP gate fails 37 checks on the `gate` kernel, on plain version 160 too. Run it on a ship with a current kernel before the release.
- A build is proved only by `GET /version` answering the version. `bang` says 0 for an app that did not compile.
- No inline event handlers, no second script, no outside fonts, tiles or code. `orrery.js` stays one file.
- A new route goes through `+route-of` and `+dispatch-route`, has the `%own` tag, and answers with `send-json` or `send-raw`. A client key is refused, whatever its scope. A co-owner ship may use it.
- Secrets and the exact position are never sent back to the page. It only says that they are set.
- Opening an area makes no more requests than the page it replaces makes today. A tab may add one request when first opened. The sphere preview is a request of its own. An opened tab is drawn from its last answer until the state's `rev` changes.
- A press shows what is happening at once, with the stage and seconds passed. A stage is named only when the page knows it.
- A refresh never replaces a form with unsaved text.
- Anything that ends or deletes asks first and says what stays.
- Everything works by keyboard. Dialogs hold focus and close on Escape. Colour is never the only sign of a state. Icons are flat, one colour, inline SVG.
- On screen, sphere access is "Reads only" and "Reads and adds". The stored values stay `read` and `edit`.
- All text from the ship goes through `esc`.

## Review Focus

1. A person is half way through a share, a fact or a rule when another device changes the ship. Their text must survive the refresh. (Task 1)
2. A tab is changed while the last tab's answer is still on its way. The late answer must not draw over the new tab. (Task 2)
3. A sphere is empty, or everything in it is private. The preview says that nothing will cross, and sharing is still possible. (Task 5)
4. An offer that was accepted is changed from one access to the other. It must not fall back to "Offered". (Task 6)
5. Filing fifty things stops part way. The page says how many were filed and offers to go on with the rest, without filing any twice. (Task 10)

## Files

| File | Responsibility |
|---|---|
| `code/nex/orrery/orrery.html` | The frame: top bar, phone bar, banner, status, `main#view`, one dialog element |
| `code/nex/orrery/orrery.css` | Tokens, light and dark, and the shared pieces |
| `code/nex/orrery/orrery.js` | Drawing functions, then the app |
| `code/lib/orrery.hoon` | `+route-of` and the pure ship functions |
| `code/nex/orrery/app.hoon` | Serving the routes, `+follow-one`, the offer answer |
| `scripts/page-test.js` | Page drawing, addresses, route coverage |
| `tests/lib/orrery.hoon`, `tests/lib/nexus.hoon` | Ship functions |
| `scripts/api-matrix.py`, `key-matrix.py`, `co-owner-matrix.py`, `sphere-matrix.py` | The routes on real ships |
| `docs/sharing.md` | The added word, the preview, the counts |

Drawing functions named in this plan are pure, return an HTML string, and are added to the `render` export. A task that replaces a card may reuse, move or restyle the old function. It updates the old checks in `page-test.js` that look for removed wording and keeps every check on behaviour.

**Page test command:** `node scripts/page-test.js`. Pass is a last line of `ALL OK (n checks)`. **Ship test command:** `scripts/offline-tests.sh orrery nexus` (about 75 seconds). **Deploy to the test ship:** `scripts/dev-deploy.py http://localhost:<host port> <jar> code --approve`.

---

## Stage 1: Frame, Today and Inbox

### Task 1: Branch, frame and addresses

**Files:** Modify `orrery.html`, `orrery.css`, `orrery.js` (`route`, `viewNow`, `drawView`). Test `scripts/page-test.js`.

**Interfaces:**
- Produces: `route(hash) -> { area, tab, name, id }`. `area` is one of `today inbox world capture journal sharing settings`. `tab` is a slug or `''`. `name` is the old view name still used by screens not yet redone. `id` is a body or sphere id, or `''`.
- Produces: `AREAS`, an ordered array of `{ id, label, icon }`. `icon(name) -> string`, an inline SVG. `tabs(area, list, current) -> string`, where `list` is `[[slug, label, count]]`. `card(title, body, opts) -> string`. `dialog(title, body, buttons) -> string`. `waitLine(stage, seconds) -> string`.
- Produces: `keepForm(dirty, editing, sameAddress) -> boolean`, the one test a refresh asks before it draws.

- [ ] **Step 1: Make the branch.** Check first that the co-owner work is on `main`: `git status --short` lists none of its files and `git log main --oneline -5` shows it. If not, stop and tell the owner. Then set the repo's local identity to nisfeb, run `git switch -c feat/ui-overhaul main`, and run both test commands and record the counts as the baseline.

- [ ] **Step 2: Write the failing tests**

```js
const at = (h) => { const r = render.route(h); return [r.area, r.tab, r.id].join('|'); };
ok('new addresses', at('') === 'today||' && at('#today') === 'today||' && at('#world/graph') === 'world|graph|'
  && at('#settings/rules') === 'settings|rules|' && at('#sharing/sphere/sphere/home/people') === 'sharing|people|sphere/home');
ok('every old address opens its new screen', at('#explore') === 'world|everything|' && at('#bodies') === 'world|everything|'
  && at('#body/thing/subaru') === 'world|thing|thing/subaru' && at('#inbox') === 'inbox||' && at('#dump') === 'capture|dump|'
  && at('#spheres') === 'sharing|spheres|' && at('#sharing') === 'sharing|spheres|' && at('#keys') === 'sharing|keys|'
  && at('#settings') === 'settings|assistant|');
ok('an unknown address opens Today', at('#nonsense/x') === 'today||');
ok('seven areas in order', render.AREAS.map((a) => a.id).join() === 'today,inbox,world,capture,journal,sharing,settings');
ok('typed text survives a refresh', render.keepForm(true, false, true) && render.keepForm(false, true, true) && !render.keepForm(true, true, false));
ok('a wait shows stage and seconds', render.waitLine('Reading', 12).includes('Reading') && render.waitLine('Reading', 12).includes('12 s'));
ok('icons take the text colour and are hidden from readers', /aria-hidden="true"/.test(render.icon('inbox')) && render.icon('inbox').includes('currentColor'));
ok('no inline handlers', !/\son(click|input|change|submit)=/.test(src) && !/\son\w+=/.test(html));
ok('both themes have the same tokens', tokens(':root').length > 0 && tokens(':root').join() === tokens('[data-theme=dark]').join());
```

`html` and `css` are read from disk like `src`. Put the new checks after the line that defines `src`, and add `const fs = require('fs')`. `tokens(sel)` is a local test helper that returns the sorted `--name` list of the first block whose selector ends in `sel`.

- [ ] **Step 3: Run the page tests.** Expected: fail on `new addresses`.

- [ ] **Step 4: Build the frame.** Copy the token blocks and the shapes of top bar, card, table, button, field, pill, tab and dialog from `page.html`. The theme follows `prefers-color-scheme` until the person picks one, which is kept in `localStorage`. At phone width the bottom bar shows Today, Inbox, World, Sharing and More, and More opens the rest. `drawView` maps `area` and `tab` to the existing view functions, so each old screen appears inside the new frame. Use one native `<dialog>` with `showModal()`, which holds focus and closes on Escape. Keep the ids `status`, `owner-banner`, `inbox-count` and `dump-count`.

- [ ] **Step 5: Run the page tests.** Expected: `ALL OK`.

- [ ] **Step 6: Check links the ship writes.** Run `grep -n "apps/orrery" code/nex/orrery/app.hoon code/lib/*.hoon`. Today every push points at plain `/apps/orrery`, which opens Today. Add a test for any address with a `#` that appears.

- [ ] **Step 7: Commit** as `feat: add the new page frame and addresses`.

### Task 2: Route coverage, tab loading and co-owner state

**Files:** Modify `orrery.js` (`refresh`, `fetchView`, `ownerBanner`). Test `scripts/page-test.js`.

**Interfaces:**
- Produces: `needs(area, tab) -> string[]`, the GET paths that screen loads. `fetchView` uses only this list.
- Produces: `tabCache` with `get(key, rev)`, `put(key, rev, value)` and `drop(key)`. `isCurrent(token, now) -> boolean` for late answers.
- Produces: `mayWrite(owners) -> boolean` and `mainOnly(owners, html) -> string`, which turns off a control and links to the main ship.
- Produces: the test table `COVER`, one row per ship route: `'GET /query': "'/query"` (text that must be in the script) or `{ skip: 'reason' }` or `{ stage: n }`.

- [ ] **Step 1: Write the failing tests**

```js
const lib = fs.readFileSync(path.join(__dirname, '..', 'code', 'lib', 'orrery.hoon'), 'utf8');
const shipRoutes = [...lib.matchAll(/&\(=\('(\w+)' meth\)\s+\?=\(\[%api ([^\]]*?)\s*~\] suffix\)\)/g)]
  .map((m) => m[1] + ' /' + m[2].trim().split(/\s+/).map((s) => s === '@' ? '@' : s.replace(/^%/, '')).join('/'));
ok('the route list was read', shipRoutes.length === 173, shipRoutes.length);
ok('every ship route has a row', shipRoutes.filter((r) => !COVER[r]).length === 0, shipRoutes.filter((r) => !COVER[r]));
ok('no row for a route that is gone', Object.keys(COVER).filter((r) => !shipRoutes.includes(r)).length === 0);
ok('each covered route is used', Object.entries(COVER).filter(([, v]) => typeof v === 'string' && !src.includes(v)).length === 0);
ok('Today loads no more than the old first screen', render.needs('today', '').length <= OLD_REQUESTS.explore);
ok('a late answer for another tab is dropped', !render.isCurrent('world/graph', 'world/map') && render.isCurrent('world/map', 'world/map'));
ok('an opened tab is drawn from its last answer until rev moves', (() => { const c = render.tabCache; c.put('a', 5, 'x');
  return c.get('a', 5) === 'x' && c.get('a', 6) === undefined; })());
ok('a silent main ship turns writes off', !render.mayWrite(coErr) && render.mayWrite(coDelegate));
```

`OLD_REQUESTS` is a constant in the test file with the number of requests each old view makes, counted from `fetchView` and `exploreExtras` at the baseline commit.

- [ ] **Step 2: Run.** Expected: fail on `every ship route has a row`. The pattern found 173 routes on `main` at f9344e4 (version 160 with co-owner ships), all but the page, its script and its stylesheet. If the co-owner work changed that, count the lines by hand once and put in the right number. Each later task that adds a route raises it by one.

- [ ] **Step 3: Implement and fill `COVER`.** Device routes such as `POST /position` get `{ skip: 'comes from a device' }`. Routes for screens built later get their stage number. When the main ship is silent the last answer stays on screen with its age, and buttons that write are off.

- [ ] **Step 4: Run.** Expected: `ALL OK`. **Step 5: Commit** as `test: check that every ship route has a place`.

### Task 3: Today

**Files:** Modify `orrery.js`. Test `scripts/page-test.js`. Mockup: `page.html`, Today.

**Interfaces:**
- Consumes: `card`, `needs`, `waitLine`, `mainOnly`, and the existing `lateCard`, `situationCards`, `travelCard`, `prepCard`.
- Produces: `today(state, actions, settings, now) -> string`. `askBar(mode, busy, result) -> string` with `mode` one of `find tell do`. `barRequest(mode, text) -> { method, path, body } | { error }`.

- [ ] **Step 1: Write the failing tests**

```js
ok('Find asks the query route', render.barRequest('find', 'car keys').path === '/query?q=car%20keys' && render.barRequest('find', 'x').method === 'GET');
ok('Tell sends a dump', render.barRequest('tell', 'I sold the boat').path === '/dump');
ok('Do sends an instruction', render.barRequest('do', 'book the dentist').path === '/instruct');
ok('Do refuses more than 2000 bytes before sending', /2000/.test(render.barRequest('do', 'é'.repeat(1001)).error));
ok('empty text sends nothing', !!render.barRequest('tell', '  ').error);
ok('no model links to Settings', render.askBar('do', null, { status: 503 }).includes('#settings/assistant'));
ok('a spent day is said', /calls/.test(render.askBar('do', null, { status: 429 })));
ok('Today counts what needs you', render.today(state, inbox, settings, NOW).includes('Waiting for your yes'));
ok('an empty Today says so', render.today({ bodies: [], situations: [], actions: [] }, [], {}, NOW).includes('Nothing needs you'));
ok('Today escapes names', !render.today(state, inbox, settings, NOW).includes('<b>Subaru</b>'));
```

The ship reads `q` on `/query`, and `text` in the body of both `/dump` and `/instruct`.

- [ ] **Step 2: Run, expect fail on `Find asks the query route`. Step 3: Implement** the greeting, bar, four tiles, late, situations, waiting, stops, time to leave, weather, nudges and recently changed. A part with nothing in it is left out, except when all are empty. A proposal from Do links to the Inbox and is never applied from the bar.
- [ ] **Step 4: Run, expect `ALL OK`. Step 5: Commit** as `feat: add the Today screen`.

### Task 4: Inbox, and the end of stage 1

**Files:** Modify `orrery.js` (`inbox`, `moveButtons`, `lateCard`). Test `scripts/page-test.js`. Mockup: `page.html`, Inbox.

**Interfaces:**
- Produces: `inboxList(actions, state, filter, now) -> string`, with `filter` one of `waiting late snoozed quiet assigned history`. `inFilter(action, filter, now) -> boolean`. `yesDoes(action) -> string`, the plain sentence for what a yes will do.

- [ ] **Step 1: Write the failing tests**

```js
const snz = { ...inbox[0], id: 's1', payload: { snooze_until: '2099-01-01T00:00:00Z' } };
const qui = { ...inbox[0], id: 'q1', payload: { quiet: true } };
ok('snoozed leaves Waiting until its time', !render.inFilter(snz, 'waiting', NOW) && render.inFilter(snz, 'snoozed', NOW)
  && render.inFilter({ ...snz, payload: { snooze_until: '2000-01-01T00:00:00Z' } }, 'waiting', NOW));
ok('quiet drafts have their own filter', render.inFilter(qui, 'quiet', NOW) && !render.inFilter(qui, 'waiting', NOW));
ok('a message says it will be sent', /send/i.test(render.yesDoes(inbox[0])));
ok('a task says nothing is sent', /nothing is sent/i.test(render.yesDoes({ ...inbox[1], status: 'proposed' })));
ok('each filter has an empty line', ['waiting','late','snoozed','quiet','assigned','history'].every((f) => render.inboxList([], state, f, NOW).includes('Nothing')));
```

- [ ] **Step 2: Run, expect fail. Step 3: Implement,** with write by hand, refine, snooze, due date, priority and dismiss with a reason. `yesDoes` covers every action kind in the schema and falls back to naming the kind.
- [ ] **Step 4: Run, expect `ALL OK`. Step 5: Commit** as `feat: rework the inbox`.
- [ ] **Step 6: Stage check.** Deploy to the host. Open each screen in headless Brave over CDP at 1280 and 390 wide, light and dark. Look at every picture. Expected: no console errors, no sideways scroll, and every old address opens. Press Find, Tell and Do once each. Run `scripts/page-smoke.py`. Fix faults before stage 2.

---

## Stage 2: Sharing

### Task 5: Sphere preview and private rows

**Files:** Modify `code/lib/orrery.hoon`, `code/nex/orrery/app.hoon` (`+dispatch-route`, `+serve-private-list`). Test `tests/lib/orrery.hoon`, `tests/lib/nexus.hoon`, `scripts/api-matrix.py`, `scripts/key-matrix.py`.

**Interfaces:**
- Produces, in the lib:

```hoon
++  sphere-preview
  |=  $:  all=(list loaded)  sphere=bid  acts=(list [id=@ta a=action])
          hide=(set @t)  private=(set @t)  now=@da
      ==
  ^-  json
```

- Produces: `GET /api/sphere-preview?sphere=<id>` returning `{"sphere", "members", "names_only", "facts", "tasks", "held": {"private", "sensitive", "ship"}}`. An id that is not a sphere held here is a 404.
- Produces: `GET /api/private?rows=1` returning `{"ids": [...], "rows": [{"id", "subject", "attr", "value"}]}`. Without `rows` the answer is unchanged.

The numbers follow `+feed-one`:
- `members` is the size of `+feed-sent`. `names_only` is the size of `+sphere-members` less that, because the roster still carries those names.
- `facts` counts the unretracted rows `+feed-rows` returns for the sent members. Older values that are not retracted do cross, so they count.
- `tasks` counts `+feed-acts` with an empty `fed`, less the finished ones.
- `held` counts the sent members' unretracted rows that `+feed-rows` leaves out, once each. The order is private, then sensitive, then from another ship. Twin rows and filings in other spheres are bookkeeping and are not counted.

- [ ] **Step 1: Write the failing tests** beside `test-feed-sent`, using its `mk` helper and `all` list.
  - `test-sphere-preview-matches-feed`: for each of `sphere/sail`, `sphere/work` and `sphere/home`, `members` and `facts` equal the count from calling `+feed-sent`, `+feed-rows` and `+feed-due` with an empty `fed`.
  - `test-sphere-preview-held`: for `sphere/sail` with `hide` of `health` and `boat`'s location row private, `held` is private 1, sensitive 1, ship 1. With the `health` row also private, it is private 2, sensitive 0, ship 1.
  - `test-sphere-preview-empty`: a sphere with no members but itself gives `facts` 0, `tasks` 0 and does not crash.
  - `test-route-owner-only`: `+route-of` gives `%own` for the preview route.
- [ ] **Step 2: Run the ship tests.** Expected: fail to build, `sphere-preview` not found.
- [ ] **Step 3: Implement** the arm, the route `%get-sphere-preview` and the `rows` flag. Load `policy` and `private.json` the way `+feed-one`'s caller does (app.hoon near line 4817).
- [ ] **Step 4: Run the ship tests.** Expected: all pass.
- [ ] **Step 5: Add matrix checks.** Use `owner_only` in `api-matrix.py` for the preview and `private?rows=1`. In `key-matrix.py`, a key with the widest scope is refused on both. Run both files' new sections on the host. Expected: pass.
- [ ] **Step 6: Commit** as `feat: say what a sphere would send before sharing`.

### Task 6: Accepted, and what the last read brought

**Files:** Modify `app.hoon` (`+follow-one`, `+follow-mark`, `+serve-sphere-accept`, `+offer-said`, `+take-offer-answer`), `code/lib/orrery.hoon`, `docs/sharing.md`. Test `tests/lib/orrery.hoon`, `scripts/sphere-matrix.py`.

**Interfaces:**
- Produces, in the lib: `++  count-entries  |=(es=(list json) ^-([facts=@ud corrections=@ud tasks=@ud] ...))`, by each entry's `op` of `row`, `correct` or `act`.
- Produces, in the lib: `++  answer-row  |=([old=json jon=json now=@da] ^-(json ...))`, the row `+take-offer-answer` stores.
- Changes: `+follow-mark` takes `[key=@t seq=@ud err=@t got=(unit [facts=@ud corrections=@ud tasks=@ud])]`. When `got` is set it writes `"brought": {"at", "facts", "corrections", "tasks"}` on the follow row. When it is `~` the old `brought` stays.
- Produces: `offer_answers` rows gain `accepted` (true) and `accepted_at`. Absent means not known.

- [ ] **Step 1: Write the failing tests**
  - `test-count-entries`: two `row`, one `correct`, one `act` and one unknown op give `[2 1 1]`. An empty list gives `[0 0 0]`.
  - `test-answer-row`: an answer without `accepted` stores no `accepted`, as an older ship sends. With `accepted` true it stores `accepted` and `accepted_at`. A later plain `taken` keeps an earlier `accepted`, since pokes can arrive out of order. A refusal drops it.
- [ ] **Step 2: Run the ship tests.** Expected: fail to build.
- [ ] **Step 3: Implement.** In `+follow-one`, add up the counts over the pages of one run and pass them at each mark, so a run that stops part way still tells the truth. `+serve-sphere-accept` sends the offer answer with `accepted` for a read-only offer. When an offer only changes a share this ship already accepted, its answer also carries `accepted`, because offering again clears the old answer on the host. `+take-offer-answer` keeps its present check that the sphere is shared with that ship.
- [ ] **Step 4: Run the ship tests.** Expected: pass.
- [ ] **Step 5: Add to `sphere-matrix.py`,** with ~dep as host and ~wep as peer: a read-only offer shows taken without accepted, then accepted within its wait after the peer accepts. Changing the access of that share still ends as accepted. An accepted answer from a ship the sphere is not shared with stores nothing. After a fact is filed, the peer's follow row has `brought.facts` of 1. The preview's `facts` equals the rows the peer received on a first fill. Deploy to both ships and run it. Expected: pass.
- [ ] **Step 6: Describe the added word, the counts and the preview in `docs/sharing.md`. Commit** as `feat: tell the host when a read-only sphere is accepted`.

### Task 7: Sphere list and sphere pages

**Files:** Modify `orrery.js` (`spheres`, `sphereRefs`, `situationSpheres`). Test `scripts/page-test.js`. Mockup: `spheres.html`.

**Interfaces:**
- Consumes: the answer of `GET /api/shares` as changed in Task 6, and the preview from Task 5.
- Produces: `sphereList(state, shares, now) -> string`. `spherePage(id, tab, state, shares, extra) -> string`, with tabs `people contents stays changes tasks manage` for the owner's own and `now matches back leave` for a followed one. `peopleTable(state, shares) -> string`. `offerWords(share, answer, followed) -> { state, note, again }`. `accessWords(mode) -> string`. `whyThere(body, sphere, state) -> string`.

- [ ] **Step 1: Write the failing tests**

```js
const w = render.offerWords;
ok('no answer yet', w({ mode: 'read' }, null, false).state === 'No answer yet' && w({ mode: 'read' }, null, false).again);
ok('refused, with their reason', w({ mode: 'read' }, { taken: false, why: 'five wait' }, false).state === 'Refused' && w({ mode: 'read' }, { taken: false, why: 'five wait' }, false).note.includes('five wait'));
ok('taken, reads and adds', w({ mode: 'edit' }, { taken: true }, false).state === 'Waiting on their ship');
ok('taken, reads only, never says accepted', w({ mode: 'read' }, { taken: true }, false).state === 'Offered. Their ship has it.' && /older/.test(w({ mode: 'read' }, { taken: true }, false).note));
ok('accepted', w({ mode: 'read' }, { taken: true, accepted: true }, false).state === 'Accepted' && w({ mode: 'edit' }, null, true).state === 'Accepted');
ok('access words', render.accessWords('read') === 'Reads only' && render.accessWords('edit') === 'Reads and adds');
ok('what needs you comes first', (() => { const h = render.sphereList(shState, shAll, NOW); return h.indexOf('Needs you') < h.indexOf('Your spheres'); })());
ok('What goes back only when you can add', render.spherePage('sphere/theirs', 'now', shState, shEdit, {}).includes('What goes back') && !render.spherePage('sphere/theirs', 'now', shState, shRead, {}).includes('What goes back'));
ok('things in Home only because unfiled are apart', render.spherePage('sphere/home', 'contents', shState, shAll, {}).includes('Filed nowhere'));
ok('stopping says what they keep', render.spherePage('sphere/work', 'manage', shState, shAll, {}).includes('keep what they already have'));
ok('a feed error is shown in the ship\'s words', render.spherePage('sphere/theirs', 'now', shState, shErr, {}).includes('the feed could not be read'));
```

Add the `shState`, `shAll`, `shEdit`, `shRead` and `shErr` fixtures in the shape `GET /api/shares` gives, including one hostile name that must come out escaped.

- [ ] **Step 2: Run, expect fail on `no answer yet`. Step 3: Implement.** Changes uses the facts search. "What stays here" asks for the preview and `private?rows=1` when opened. Rename asks first, because the other ship sees the name.
- [ ] **Step 4: Run, expect `ALL OK`. Step 5: Commit** as `feat: give each sphere its own page`.

### Task 8: Share and accept, step by step

**Files:** Modify `orrery.js`. Test `scripts/page-test.js`. Mockup: `spheres.html`, share and join.

**Interfaces:**
- Consumes: `dialog`, `waitLine`, `offerWords`, the preview.
- Produces: `shareStep(n, form, preview, result) -> string` and `acceptStep(n, offer, follow, seconds) -> string`, with `n` of 1 to 3. `canGiveSphere(person) -> boolean`.

- [ ] **Step 1: Write the failing tests**

```js
const pv = { members: 4, names_only: 1, facts: 31, tasks: 2, held: { private: 3, sensitive: 2, ship: 5 } };
ok('step two shows what crosses and what stays', ['31', '3 private', '2 sensitive', '5 from other ships'].every((t) => render.shareStep(2, { ship: '~zod', mode: 'read' }, pv).includes(t)));
ok('step two says older values cross', /older values/i.test(render.shareStep(2, { ship: '~zod', mode: 'read' }, pv)));
ok('an empty sphere can still be shared', (() => { const h = render.shareStep(2, { ship: '~zod', mode: 'read' }, { members: 0, names_only: 0, facts: 0, tasks: 0, held: { private: 0, sensitive: 0, ship: 0 } }); return h.includes('Nothing will cross yet') && h.includes('data-share-send'); })());
ok('a preview that failed does not block or pretend', (() => { const h = render.shareStep(2, { ship: '~zod', mode: 'read' }, { error: 'timed out' }); return h.includes('timed out') && h.includes('data-share-send') && !h.includes('Nothing will cross'); })());
ok('sent is not accepted', !/accepted/i.test(render.shareStep(3, { ship: '~zod', mode: 'read' }, pv, { ok: true })));
ok('no ship, no sphere', !render.canGiveSphere({ ship: null }) && /mail or Telegram/.test(render.shareStep(1, { person: { name: 'Sam', ship: null } })));
ok('matches wait with seconds and can be left', (() => { const h = render.acceptStep(2, shOffer, { matched: false }, 8); return h.includes('8 s') && h.includes('come back'); })());
ok('no matches goes on', /No matches/.test(render.acceptStep(2, shOffer, { matched: true, pending: [] }, 8)));
```

- [ ] **Step 2: Run, expect fail. Step 3: Implement.** The accept steps use the existing matches routes. Leaving and coming back opens at the step the follow row shows.
- [ ] **Step 4: Run, expect `ALL OK`. Step 5: Commit** as `feat: add guided sharing and accepting`.

### Task 9: The rest of Sharing, and the end of stage 2

**Files:** Modify `orrery.js` (`sharing`, `bodySharingCard`, `keys`, `ownersCard`). Test `scripts/page-test.js`. Mockup: `page.html`, Sharing.

**Interfaces:**
- Produces: `sharingTab(tab, data) -> string` for `spheres single matches location ships keys pushes private`. `privateList(rows, state) -> string`.

- [ ] **Step 1: Write the failing tests**

```js
ok('private rows show what they are', render.privateList([{ id: 'r1', subject: 'person/me', attr: 'health', value: 'flu' }], state).includes('flu'));
ok('a private row about something deleted still shows', render.privateList([{ id: 'r2', subject: 'thing/gone', attr: 'x', value: 1 }], state).includes('thing/gone'));
ok('a co-owner ship cannot make or end keys, or add ships', (() => { const h = render.sharingTab('keys', { ...sh, owners: coDelegate }) + render.sharingTab('ships', { ...sh, owners: coDelegate }); return !/data-mint="1"|data-revoke=|data-owner-add="1"/.test(h) && h.includes('~zod'); })());
const ships = (ow) => render.sharingTab('ships', { ...sh, owners: ow });
ok('the main ship can add and revoke co-owner ships', ships(coPrimary).includes('data-owner-add="1"') && ships(coPrimary).includes('data-owner-drop="~nec"'));
ok('a ship that has not answered says so and can be cancelled', (() => { const h = ships({ ...coPrimary, ships: [{ ship: '~bud', label: '', added: '2026-12-24T10:00:00Z' }] }); return /not answered yet/i.test(h) && />Cancel</.test(h) && h.includes('data-owner-drop="~bud"'); })());
ok('an offer can be accepted or declined', ships(coOffers).includes('data-owner-accept="~zod"') && ships(coOffers).includes('data-owner-decline="~zod"'));
ok('a co-owner ship can leave its main ship', ships(coDelegate).includes('data-owner-leave="1"') && ships(coDelegate).includes('~zod'));
ok('location never shows coordinates', !/\d{2}\.\d{4,}/.test(render.sharingTab('location', { ...sh, location: { lat: 41.12345, lon: -71.12345, shared: [] } })));
```

- [ ] **Step 2: Run, expect fail. Step 3: Implement,** and set every stage 2 row in `COVER` to the text it uses.
- [ ] **Step 4: Run, expect `ALL OK`. Step 5: Commit** as `feat: gather the rest of sharing in one place`.
- [ ] **Step 6: Stage check.** Deploy to both ships and do the browser check from Task 4 on every Sharing screen. Share a sphere from ~dep to ~wep and accept it, using only the page. Then manage a co-owner ship using only the page: add ~wep on ~dep and see it waiting, decline on ~wep, add it again and accept, leave from ~wep, pair once more, and revoke from ~dep. After each step both pages show the new state. Then run the sphere, sharing, ship-share, pairing, location, twins, key and co-owner matrices, one at a time, with a line to the owner between each.

---

## Stage 3: World

### Task 10: Map route, World tabs and one thing

**Files:** Modify `code/lib/orrery.hoon`, `app.hoon`, `orrery.js` (`explore`, `bodies`, `body`, `graphOf`, `tidyCard`, `factsCard`). Test `scripts/page-test.js`, `tests/lib/orrery.hoon`, `scripts/api-matrix.py`, `scripts/key-matrix.py`. Mockup: `page.html`, World.

**Interfaces:**
- Produces: `GET /api/map`, answered by `serve-doc eyre-id %'map.json'`.
- Produces: `worldTab(tab, data, now) -> string` for `situations everything map graph facts tidy watches`. `thingPage(tab, view, state, extra) -> string` for `facts timeline prep pages notes sharing`. `mapSvg(geojson) -> string`. `batches(list, n) -> array`. `filingWords(done, total, error) -> string`.

- [ ] **Step 1: Write the failing tests**

```js
const pt = (n, lon, lat) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { name: n } });
ok('one place draws in the middle, not at NaN', !/NaN|Infinity/.test(render.mapSvg({ features: [pt('Home', -71, 41)] })));
ok('no places says so', /No places/.test(render.mapSvg({ features: [] })) && /No places/.test(render.mapSvg({})));
ok('map names are escaped', !render.mapSvg({ features: [pt('<img>', 1, 1)] }).includes('<img>'));
ok('the map asks nobody outside', !/https?:\/\/(?!www\.w3\.org)/.test(render.mapSvg({ features: [pt('Home', -71, 41)] })));
ok('filing goes fifty at a time', render.batches([...Array(120).keys()], 50).map((b) => b.length).join() === '50,50,20');
ok('filing that stops says how far it got', (() => { const h = render.filingWords(50, 120, 'timed out'); return h.includes('50 of 120') && h.includes('File the other 70'); })());
ok('looking back is said on screen and writes are off', (() => { const h = render.worldTab('everything', { state, asOf: '2026-09-16T00:00' }, NOW); return h.includes('As of') && !h.includes('data-new-body'); })());
```

  Add `%get-map` to `test-route-owner-only`, and both matrices as in Task 5.
- [ ] **Step 2: Run both test commands. Expected:** page fails on `one place`, ship fails on the route.
- [ ] **Step 3: Implement.** The map is a plain SVG scaled to its points, with a list of the same places beside it. Longitude is scaled by the cosine of the middle latitude. "File the rest" sends only the batches with no answer or a refusal, and first reads the state again so that anything already filed is left out. Looking back is a `datetime-local` field and a button that asks `/state?at=`.
- [ ] **Step 4: Run both. Expected:** pass. **Step 5: Commit** as `feat: rework World and add the map`.
- [ ] **Step 6: Stage check** as in Task 4 for World, then `situation-matrix.py` and the new sections of the API and key matrices.

---

## Stage 4: Capture and Journal

### Task 11: Followed pages route, Capture and Journal

**Files:** Modify `code/lib/orrery.hoon`, `app.hoon`, `orrery.js` (`dumpView`, `readCard`, `browsingCard`, `briefCard`, `weekCard`). Test `scripts/page-test.js`, `tests/lib/orrery.hoon`, `scripts/api-matrix.py`, `scripts/key-matrix.py`. Mockup: `page.html`, Capture and Journal.

**Interfaces:**
- Produces: `GET /api/follows` returning `{"follows": [{"name", ...the stored row}]}`, sorted by name, and an empty list when `/follows` does not exist.
- Produces: `captureTab(tab, data, now) -> string` for `dump read browsing pages`. `journalTab(tab, data, now) -> string` for `day week body agents`.

- [ ] **Step 1: Write the failing tests**

```js
ok('a dump with a question asks it', render.captureTab('dump', { dumps: [{ id: 'd1', status: 'needs_target', text: 'fixed it' }], state }, NOW).includes('data-dump-assign'));
ok('a failed dump can be tried again', render.captureTab('dump', { dumps: [{ id: 'd2', status: 'failed', error: 'no model', text: 'x' }], state }, NOW).includes('no model'));
ok('no followed pages says how to add one', /Follow a page/.test(render.captureTab('pages', { follows: [] }, NOW)));
ok('a day with no brief says so', /No brief/.test(render.journalTab('day', { brief_last: null }, NOW)));
ok('Body and desk with no device says where it comes from', /device/.test(render.journalTab('body', { health_days: {} }, NOW)));
```

  Match the attribute and status names to those `dumpLists` uses today. Add the route to `test-route-owner-only` and to both matrices. In `api-matrix.py`, check that a ship with no followed pages answers 200 with an empty list.
- [ ] **Step 2: Run both, expect fail. Step 3: Implement.** Keep `dumpListsEditing` and the 3 second poll only while a dump is being read.
- [ ] **Step 4: Run both, expect pass. Step 5: Commit** as `feat: add Capture and Journal`.
- [ ] **Step 6: Stage check** as in Task 4, with one real dump from the page through to its proposal.

---

## Stage 5: Settings, and the release

### Task 12: Write log route and Settings

**Files:** Modify `code/lib/orrery.hoon`, `app.hoon`, `orrery.js` (`settings` and its cards). Test `scripts/page-test.js`, `tests/lib/orrery.hoon`, `scripts/api-matrix.py`, `scripts/key-matrix.py`. Mockup: `page.html`, Settings.

**Interfaces:**
- Produces: `GET /api/log`, the `/tr/log` document as stored (at most 500 entries).
- Produces: `settingsTab(tab, doc, owners) -> string` for `assistant rules readers day around jobs backup advanced`. `logTable(entries, filter) -> string`.

- [ ] **Step 1: Write the failing tests**

```js
const all = ['assistant','rules','readers','day','around','jobs','backup','advanced'];
ok('each group draws from an empty ship', all.every((t) => render.settingsTab(t, {}, null).length > 0));
ok('a saved key is only said to be set', (() => { const h = render.settingsTab('assistant', { generator: { api_key_set: true } }, null); return h.includes('A key is set') && !/value="[^"]*sk-/.test(h); })());
ok('spend is shown as money', render.settingsTab('assistant', { generator_last: { month: '2026-12', spend_month_micro: 1230000, calls_today: 4 } }, null).includes('$1.23'));
ok('backup is off on a co-owner ship', (() => { const h = render.settingsTab('backup', {}, coDelegate); return !h.includes('data-export="1"') && h.includes('~zod'); })());
ok('the log is escaped and may be empty', /Nothing written/.test(render.logTable([], '')) && !render.logTable([{ op: '<i>' }], '').includes('<i>'));
```

  Match `api_key_set` to the flag `+serve-settings` really sends. Add the route to `test-route-owner-only` and to both matrices.
- [ ] **Step 2: Run both, expect fail. Step 3: Implement.** Every field on today's settings screen keeps a place. Before moving anything, list the `name=` and `data-` attributes in the old `settings` output on a full fixture, and add a check that each is present in the eight groups together or named in a short list with a reason.
- [ ] **Step 4: Run both, expect pass. Step 5: Commit** as `feat: group the settings and show the write log`.

### Task 13: Remove the old screens

**Files:** Modify `orrery.js`, `orrery.css`, `scripts/page-test.js`.

- [ ] **Step 1: Write the failing tests**

```js
ok('no route is left for later', Object.values(COVER).filter((v) => v.stage).length === 0);
ok('every skipped route has a reason', Object.values(COVER).every((v) => typeof v === 'string' || (v.skip && v.skip.length > 10)));
ok('no unused styles', classes(css).filter((c) => !src.includes(c) && !html.includes(c)).length === 0, classes(css).filter((c) => !src.includes(c) && !html.includes(c)));
```

  `classes(css)` returns the class names in the selectors.
- [ ] **Step 2: Run, expect fail. Step 3: Delete** drawing functions no screen calls, their exports, their styles, and the `name` field of `route` if nothing reads it.
- [ ] **Step 4: Run, expect `ALL OK`. Step 5: Commit** as `refactor: remove the old screens`.

### Task 14: Full check and release

**Files:** Modify `code/version.json`, and `docs/keys.md` or `README.md` where they describe the old page.

- [ ] **Step 1: Browser check of every screen and tab** on the host, at 1280 and 390 wide, light and dark, with real pictures looked at one by one. Expected: no console errors and no sideways scroll. Use the keyboard alone to share a sphere, answer a proposal and close each dialog. Repeat Sharing and Settings on a co-owner ship, and once with the main ship not answering. Ask the owner before stopping a ship for that.
- [ ] **Step 2: Compare speed.** Count the requests and time each area on the host against the baseline commit's page. Expected: no more requests, and no area slower.
- [ ] **Step 3: Update the docs. Set the next number in `code/version.json` and in `++version` in `code/lib/orrery.hoon`** above the one on `main`, and commit as `release: version <n>`.
- [ ] **Step 4: Run the full gate** in `docs/releasing.md`, about 90 minutes. Send the owner a line as each part ends. Any failure is fixed and that part is run again.
- [ ] **Step 5: Stop and ask the owner** to look at the page on the host and to say yes to the release. Merge and push to `main` only after that yes. The ship picks it up within 15 minutes. Then check the version and open the page once.
