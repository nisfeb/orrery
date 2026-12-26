# Orrery page overhaul

Status: approved 2026-12-24, with one release at the end instead of five.

The two mockups are part of this design. Where words here and a mockup disagree, this document wins.

- Whole page: lattice page `designs/2026-12-24-orrery-ui-overhaul`
- Shared spheres: lattice page `designs/2026-12-24-orrery-shared-spheres` (this replaces the Spheres part of the first mockup's Sharing screen)

## Why

The Grubbery shell and Armillary were redesigned and orrery was not. Its page grew one card at a time. Several things the ship does have no control on the page, and others sit on a page where nobody would look for them. Sharing is the clearest case: who can see a sphere, what they see, what is on hold and what was refused are spread over three pages.

The owner asked for a page that looks like the shell and Armillary, that exposes more of orrery's features if not all of them, and that gives sharing and shared spheres real attention.

## Goals

- Every feature the ship offers its owner has a place on the page, or a written reason why it does not.
- The first screen answers "what needs me now?".
- One page per sphere: its people, contents, what stays private, changes, tasks and controls. The owner can see what would cross before sharing.
- The same look as the shell and Armillary, in light and dark, at desktop and phone width.
- It works the same on a co-owner ship, except for the things only the main ship may do.

## Not goals

- New readers, new kinds of facts or new model behaviour.
- A change to what sharing sends or withholds.
- A change to the lattice, Talon or MCP interfaces.

## What would make it a failure

- Text the owner typed is lost to a refresh.
- The page claims something the ship did not say, such as "accepted" for an offer that was only delivered.
- A wait with no sign of life.
- A slower page. Each request costs the ship seconds, so a prettier page that asks more often is worse.
- An old bookmark or push link that opens nothing.

## Limits to build within

- The co-owner work on `feat/co-owner-ships` is not committed and changes the same files. This work starts from the `main` that holds it, on a new branch, and not before.
- A push to `main` with a new `code/version.json` is a release. The release needs the owner's yes.
- The page is plain JavaScript with no build step and no outside code. `+inline-page` puts the script and stylesheet inside the page and `+script-policy` allows that script by its hash. So no inline event handlers, no second script and no outside fonts or tiles.
- On a co-owner ship, requests travel to the main ship. A new route must go through `+route-of` and `+dispatch-route` and answer with `send-json` or `send-raw`, or it will not work there.
- Secrets and the exact position are never sent back to the page. It only says that they are set.

## Approaches

1. **Rework the current page in place, one area at a time.** It keeps the tested drawing functions, the refresh logic and the protection for typed text. New and old screens sit side by side on the branch until the last stage, and nobody but the test ship sees that. **Chosen.**
2. **Build a second page beside the old one and switch at the end.** There is no mixed period. Every fix in the meantime is made twice, and nothing is used for real until the last day.
3. **Move to a framework.** Forms and state would be easier to write. It adds a build step, a dependency and a much larger file to a desk that has none, and it throws away the page tests.

## The page

Seven areas. A bar along the top shows them at desktop width, as in the approved mockup. At phone width they become a bottom bar with Today, Inbox, World, Sharing and More.

| Area | What is there |
|---|---|
| Today | Find, tell or do bar. What is late or waiting. The day's stops and when to leave. Open situations, weather, habits, what changed. |
| Inbox | Proposals, with the reason and what a yes will do. Filters for late, snoozed, quiet drafts, assigned and history. Write one by hand, refine, snooze, move the due date, set priority, dismiss with a reason. |
| World | Situations, everything, map, graph, facts search, tidy and watches. Each thing has its facts, timeline, prep, filed pages, notes and sharing. Look back to an earlier day. |
| Capture | Text dumps and half-finished questions. What each reader did by day. Peek at a chat. Browsing days and corrections. Followed pages. |
| Journal | Briefs, reviews, the evening review, health and work days, the digest an agent reads. |
| Sharing | Spheres, single shares, matches, location, co-owner ships, keys, pushes, private facts. |
| Settings | Assistant, Rules, Readers, Your day, Getting around, Jobs, Backup, Advanced. |

The Coverage screen in the mockup was for review. It is not built.

### Behaviour every screen shares

- **Addresses.** Each screen, tab and thing has its own `#` address, so Back and bookmarks work. Every address the page uses today still opens the matching new screen: `explore`, `bodies`, `body/<id>`, `inbox`, `dump`, `spheres`, `sharing`, `keys` and `settings`. Links the ship writes into pushes and briefs are checked against that list in stage 1.
- **Requests.** A screen makes the fewest requests it can and draws from the last answer first, as today. A tab fetches only when opened. The present `rev` check stays, so an unchanged state is not sent again.
- **Waits.** A press shows what is happening at once, with the stage and seconds passed. A stage is named only when the page knows it. Otherwise it shows the one step and the seconds.
- **Typed text.** A refresh never replaces a form with unsaved text. The current `dirty` and `editing` handling covers every new form.
- **Errors.** The message sits beside the thing that failed. It says what happened, what still works and what to press. The ship's own words are shown when it refuses.
- **Anything that ends or deletes** asks first and says what stays. Turning a sphere share off says that the other person keeps what they already have.
- **Access.** Everything works by keyboard. Dialogs hold focus and close on Escape. Colour is never the only sign of a state.

### The find, tell or do bar

It uses what the ship already has. The owner picks Find, Tell or Do, so the page never guesses. Find searches what orrery knows with `GET /api/query`, which needs no model, and lists matching things and tasks. It does not write an answer in prose. Tell sends a text dump with `POST /api/dump`. Do sends an instruction with `POST /api/instruct`, and what comes back waits in the Inbox like any proposal. When the ship says that no model is set up or the day's calls are spent, the bar says so and links to Settings.

### Shared spheres

**The list** starts with what needs the owner: offers, matches that hold up reading, and things another ship filed that wait for a yes. Then comes one card per sphere, and a table with one row per person across spheres and single shares.

**A sphere of yours** has six tabs.

1. People: each ship's access, whether it accepted, when its changes were last read, and any error. Add, change access, offer again, stop.
2. What is in it: why each thing is there, and whether others see all, some or only its name. Things that are in Home only because they are filed nowhere are listed apart.
3. What stays here: private facts, sensitive facts, facts from other ships, other spheres.
4. Changes: what each person filed, from the facts search.
5. Tasks: open tasks about its members, and who has them.
6. Manage: rename, share settings, stop sharing with everyone.

**A sphere shared with you** has Now, Matches, What goes back (only when you can add) and Leave.

**Sharing takes three steps:** who and how, check what they will see, sent. **Accepting takes three:** the offer, matches, arrived. The match step may stay empty for some seconds while the first read runs, so it shows that wait and can be left and returned to.

The words "Reads only" and "Reads and adds" replace "read" and "edit" on screen. The stored values do not change.

A person with no ship cannot be given a sphere. The page says so and offers a single situation by mail or Telegram.

## Ship work

Everything else on the page uses routes that exist.

| Addition | What it does |
|---|---|
| `GET /api/sphere-preview?sphere=<id>` | Counts what a sphere sends now: members, facts, open tasks, and facts held back as private, sensitive or from another ship. Built from the functions `+feed-one` uses (`+sphere-members`, `+feed-sent`, `+feed-rows`, `+feed-acts`), so it cannot disagree with the feed. A held-back fact is counted once, in that order. Asked for only in the share steps and on "What stays here". |
| What the last read brought | `+follow-one` knows the entries it applied. It keeps the time and the number of facts, corrections and tasks from the last read that brought any, on the follow row. `GET /api/shares` already returns that row. |
| A read-only ship says it accepted | A ship already answers an offer with taken or refused, where taken means only that the offer is waiting there. When a read-only offer is accepted, `+serve-sphere-accept` sends that same answer again with `accepted` added. `+take-offer-answer` keeps it in `offer-answers.json`, which `GET /api/shares` returns. It already ignores a ship the sphere is not shared with. Nothing is opened or read because of it. |
| `GET /api/map` | Returns `/map.json`, the places, zones and open situations the ship already keeps for lattice's map. |
| `GET /api/log` | Returns the last 500 writes from `/tr/log`. |
| `GET /api/follows` | Lists the followed pages from `/follows`. Today one can be asked for only by name. |
| `GET /api/private?rows=1` | Returns each private row's subject, attribute and value as well as the `ids`. Without `rows` the answer stays as it is. |

The new reads are for the owner only. A client key is refused, whatever its scope. A co-owner ship may use them.

**What the page says about an offer.** It never says more than the ship knows.

| The ship holds | The page says |
|---|---|
| No answer | "No answer yet", the date, and Offer again |
| Refused, with a reason | "Refused", the reason, and Offer again |
| Taken | "Waiting on their ship" for a read-and-add offer. For a read-only one, "Offered. Their ship has it.", with a note that an older orrery does not say when it is accepted |
| Accepted, or their feed is followed here | "Accepted" and the date when known |

Offering again clears the old answer, as today. An older host ignores the added word, so nothing breaks in either direction.

**Who the preview is for.** The feed sends the same thing to every ship a sphere is shared with, in either mode. So the preview needs no ship or mode.

**Changed from the mockups after reading the code:**

- Monthly spend, snoozed items and quiet drafts need no ship work. The answers already carry them.
- "Used 6 times" on a standing rule is dropped. The ship does not keep that count, and it does not earn new state.
- Filing many things at once uses the existing batch `POST /api/observe`. The page sends at most 50 at a time and shows its progress.
- Looking back in time is a date and time field with a button, not a live slider. Each position would cost the ship a full read.

## Co-owner ships

The bar at the top says which ship is the main one. Adding or removing co-owner ships, making or ending keys, and backup and restore are shown but turned off, with a link to the main ship. When the main ship does not answer, the page keeps the last answer on screen, says how old it is and turns off buttons that write.

## Order of work

All five stages are built on one branch and go out as one release when the last is done. Each stage leaves the page working on ~wyl, so a fault is found in the stage that made it. Screens not yet redone keep their contents inside the new frame.

1. **Frame, Today and Inbox.** New look, navigation, old addresses, the bar.
2. **Sharing.** The sphere pages and all the sphere ship work. It is second because the owner asked for it by name.
3. **World.** With the map route.
4. **Capture and Journal.** With the followed pages route.
5. **Settings.** With the write log route. Old screens and unused styles are deleted.

The private list details go with stage 2.

## Checks

- `scripts/page-test.js` covers each new drawing function: empty, normal, error, hostile text and a co-owner ship.
- A new check in the same file compares the ship's route list with the paths the page uses. A route the page does not use must be on a short list with a reason. This is what keeps "every feature has a place" true later.
- Hoon tests cover the preview against a real feed pass on the same data, the last-read counts, and the accepted answer from a ship with and without a share.
- `sphere-matrix.py` runs the new accept notice and preview between two test ships, both on the new version. Hoon tests cover an answer without `accepted`, which is what an older ship sends. `api-matrix.py`, `key-matrix.py` and `co-owner-matrix.py` cover the new routes for the owner, a key and a co-owner ship.
- At the end of each stage its screens, and before the release every screen, are opened in a real browser on ~wyl, at desktop and phone width, light and dark, with no console errors. The other gates do not enforce the script policy.
- The offline tests and the matrices a stage touches run at the end of that stage. The full gate runs once, before the release. Opening an area makes no more requests than the page it replaces makes today. A tab may add one request when first opened, and the preview is a request of its own. An opened tab is drawn from its last answer until the state's `rev` changes.

## Left out on purpose

- Showing tokens or the exact position.
- Posting health, desk time or position from the page. Those come from devices.
- Outside map tiles. They would tell a map company where the owner looks.

## Left to the builder

- Names, order and split of functions inside `orrery.js`. It stays one file, since the page inlines one script.
- Exact spacing and icons, within the mockups and the shell's look.
- The order of cards on a screen when the mockup's order reads badly with real data.
- Paging sizes for long lists.
