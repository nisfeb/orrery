# Releasing orrery: what makes the publisher update, and what makes its subscribers update

Orrery is a **stock desk app**: the source of truth is this git repo, one ship publishes it, and every other ship gets it from that publisher. Two separate mechanisms move a change along that path, and they fail in different ways. This file is the same in nisfeb/lattice, nisfeb/auspex and nisfeb/calendar, because the mechanism is identical for all four and the thing that costs hours is not knowing which half you are looking at.

Written 2026-09-15 from the grubbery kernel source (`gub/nex/desk.hoon`) and from failures measured that day on a publisher, a subscriber and a dev ship. Line references are to grubbery's `desk/gub/nex/desk.hoon`.

## The short version

```
you: git push  (ref main)
  |
  |  the publisher's forge polls the remote every 15 min  (config.json "poll": 15)
  v
the publisher's forge repo    /apps/forge.git_forge/repos/orrery.git_repo/data/tree/code
  |
  |  the publisher's orrery.desk watches that tree's code/version.json
  |  and pulls when it DIFFERS from its own root version.json
  v
the publisher's desk          /apps/shell.shell/desks/orrery.desk/desk/code
  |
  |  the publisher REPUBLISHES the version file; subscribers watch that
  v
every subscriber's desk       source.json -> <publisher>/apps/shell.shell/desks/orrery.desk/desk/code
```

**The single thing that makes anything update is `code/version.json` changing.** Not a new commit, not changed code: the version number. Everything below is detail on that one fact.

## 1. What makes the publisher update

The publisher's forge repo tracks this repo. Its config:

```json
{"token":"","ref":"main","repo":"nisfeb/orrery","poll":15}
```

So a `git push` to `main` reaches the publisher **on its own within about 15 minutes**. There is no staging state for a desk app: pushing is deploying, on a timer.

To make it immediate instead of waiting for the poll, with the publisher's owner cookie:

```sh
POST $SHIP/grubbery/forge/api/run
     {"repo":"orrery.git_repo","command":"pull"}
```

It answers `ok`, which means the forge accepted the command, **not** that the desk has rebuilt. The pull checks the repo out into the forge tree; the desk then has to notice.

The publisher's orrery desk points at that tree:

```json
{"code":"/apps/forge.git_forge/repos/orrery.git_repo/data/tree/code"}
```

A local path, not a ship. The publisher reads its own forge. (Subscribers point at the publisher over ames instead; see section 2.)

## 2. What makes the subscribers update

Every subscriber's orrery desk has a `source.json` naming the publisher:

```json
{"code":"<publisher>/apps/shell.shell/desks/orrery.desk/desk/code"}
```

The desk nexus keeps a subscription on the source's `code/version.json` (desk.hoon:163-186). On a `%news` for that file it runs `do-snapshot` then `sync-release`. **No user action is required**: nobody has to press Fetch Latest, and no consent prompt appears unless the release adds a road to `ask.json`.

The gate is exactly this (`+source-behind`):

```hoon
(pure:m !=(src-ver own))
```

An inequality between the source's `code/version.json` and the desk's own root `version.json`. Nothing else is compared: not file hashes, not commit ids, not timestamps.

`sync-release` then mirrors the code tree and **republishes the version file locally**, with the kernel's own comment explaining why:

> mirror the source's version file locally, under its own name, so followers of THIS desk watch our republished version

That is the relay hop. It is why a subscriber can itself be a publisher.

## 3. Therefore: bump `code/version.json` on every release

| what you did | what happens |
|---|---|
| changed code, bumped version | the publisher syncs, subscribers sync. Correct. |
| changed code, **forgot** the bump | **nothing propagates.** The publisher's forge has your commit; no desk ever pulls it. Everything looks fine and nothing shipped. |
| bumped version, no code change | the version file syncs and nothing else does. `sync-dir` is content-addressed: only real changes write, so no nexus rebuilds. |

The second row is the common mistake and it is silent. The third row matters when you are trying to force a rebuild: a version-only bump will not do it.

## 4. Verifying a release actually landed

Check all four, in this order, on the ship in question (`$SHIP`, with its owner cookie). Each separates a different failure.

```sh
# 1. did the forge fetch? (the publisher only)
GET $SHIP/grubbery/ball/apps/forge.git_forge/repos/orrery.git_repo/data/tree/code/version.json?raw=1

# 2. did the desk mirror it?
GET $SHIP/grubbery/ball/apps/shell.shell/desks/orrery.desk/desk/code/version.json?raw=1
GET $SHIP/grubbery/ball/apps/shell.shell/desks/orrery.desk/version.json?raw=1

# 3. did the instance rebuild, or is it BANGed?
GET $SHIP/grubbery/ball/apps/shell.shell/desks/orrery.desk/desk/data/orrery.orrery_app?info=1
#    bang: null  = healthy.  bang: "no built nexus %orrery--app ..." = dead.

# 4. does the route answer?
GET $SHIP/apps/orrery        # fast 200/403 = alive.  hang = dead instance holding the route.
```

A version number is not proof. **The instance's `bang` is the proof**, and the route is the proof a user cares about.

## 5. The failure modes, all measured

### 5a. Version matches, code tree empty: wedged for ever

Measured on a subscriber, 2026-09-15. Its calendar desk read `{"version": 15}` at the root, the publisher published 15, and `code/` was **empty**: zero children. `source-behind` compared 15 to 15, answered "not behind", and never synced again. The desk page reported itself up to date. `/apps/orrery` hung for 30 seconds on every request.

The version gate is the trap: it suppresses the only thing that would refill the tree. The escape is the unconditional pull, which has no version gate:

```sh
POST $SHIP/grubbery/desk/orrery/fetch-latest
```

(`+do-fetch`, desk.hoon: *"pull the source's current code now, unconditionally (no version gate)"*. The same thing runs from a `{"action":"fetch"}` poke at the desk's `main.sig`.)

### 5b. A BANGed instance is not healed by a successful sync

Same ship, same incident. After `fetch-latest` refilled the tree, `/nex/orrery/app.hoon` compiled cleanly in 11.8s, and the instance stayed BANGed. `reload-changed-nexuses` ran for 28ms and never visited it, because a nexus that never built has no recorded refs for a changed-refs walk to follow.

It came back only when the instance was reloaded explicitly. Over HTTP, that is a form-encoded POST to the instance's own explorer URL:

```sh
POST $SHIP/grubbery/ball/apps/shell.shell/desks/orrery.desk/desk/data/orrery.orrery_app
     action=reload-nexus
```

So: **a clean compile does not imply a live app.** Check the bang.

### 5c. A neck-less `/desk/code` never compiles anything

A `/desk/code` that was created as a plain directory, by an older kernel, or by hand, has no `[/ %code]` neck, and a dir without that neck is not a code namespace, so grubbery never runs `build-code` over it. Files land with the right marks and nothing compiles them. The desk page says "nothing to pull" while the app is dead.

`+ensure-code-nexus` repairs it. It used to run only when the desk nexus rose, which a subscriber does not do by itself; since 2026-09-15 it also runs from `sync-release`, so an arriving release repairs it. Check the neck with:

```sh
GET $SHIP/grubbery/ball/apps/shell.shell/desks/orrery.desk/desk?info=1
#    "code" child should have  neck: "/code"
```

### 5d. Symptom shapes

| symptom | usual cause |
|---|---|
| route **hangs** (no response, times out) | dead instance still holding the eyre binding |
| route **404s** | no instance bound at all |
| route **403s fast** | healthy; that is just unauthenticated |
| desk says up to date, app dead | 5a (empty tree) or 5c (neck-less dir) |

### 5z. main moved to a commit the forge already has: "already up to date"

Measured on ricsul, 2026-11-01 (version 137). The release branch was pushed to GitHub first, and the forge's poll fetched it with all its objects. Then main was fast-forwarded to that same commit. Every pull after that, by the poll and by `forge/api/run`, answered "already up to date" and left `refs/remotes/origin/main` on the old commit, because there were no new objects to fetch, so the forge never updated the ref. The desk stayed on the old version.

The way out is a commit on main that the forge does not have yet, such as this note. To avoid the trap, don't push a release branch to GitHub before main, or push one more commit to main after it.

## 6. Desk apps and the kernel are delivered differently

Do not mix these up. Calendar, lattice, auspex and orrery are **desk apps**. Grubbery itself is the **kernel**.

| | desk app (calendar / lattice / auspex / orrery) | kernel (grubbery) |
|---|---|---|
| source of truth | this git repo | nisfeb/grubbery branch |
| how it reaches the publisher | `git push`, then forge poll or forge pull | copy into the publisher's clay mount, then `\|commit %grubbery` in the dojo |
| how it reaches subscribers | version bump, automatically | kiln desk sync, automatically |
| release unit | `code/version.json` | a clay commit |

Two notes on the kernel side, both learned the hard way:

- Touching `lib/*.hoon` or `app/grubbery.hoon` bumps the **gall agent**: the ship stops answering HTTP for minutes. Touching `gub/nex/*.hoon` only rebuilds a nexus, which is seconds.
- A `\|commit` that prints only `>=` with no rebuild means clay saw no change. That usually means it was already committed, not that the commit failed.

## 7. Testing before you ship

Test on a dev ship, a fake one if you have it, never on the publisher. Writing into a desk's code tree there compiles **immediately**, with no commit, which is the fast loop:

```sh
POST $SHIP/grubbery/ball/apps/shell.shell/desks/orrery.desk/desk/code/nex/orrery/app.hoon
     action=write-text  content=<the file>
```

Then read the instance's `?info=1`: `bang: null` means it compiled, and a non-null bang **carries the compile error with line and column**. That is about a minute per iteration. A file that does not exist yet needs `action=create-file&filename=<name>` first. `write-text` 404s on a missing file.

A `write-text` edit is not put back by a forge pull, because the version gate sees the same number on both sides and syncs nothing; the restore is another `write-text` of the committed file, or `fetch-latest`.

Fake ships derive every keypair from the `@p`, so anything key-dependent behaves differently there than on a real ship. Verify crypto paths on a real ship, not only on a fake one.

## 8. Orrery's release checklist

`$SHIP` and `$JAR` are the dev ship's web address and its owner cookie jar; `$SHIP2` and `$JAR2` a second ship for the sharing gate.

The gate is two tiers. The **release gate** (steps 1 to 7) runs before every release and takes a few minutes: nothing in it waits on the ship longer than a build. The **full gate** (steps 8 to 13) takes the better part of an hour; it runs unattended, after a release or overnight, not while a release waits, and a failure in it is fixed in the next release. Run the full gate before a release only when the release changes what every section leans on: the fiber plumbing, the writer, the weir, sharing, or the gate itself.

1. `code/version.json` bumped, the number one higher than the last release, and `++  version` in `code/lib/orrery.hoon` to the same number: it is what `GET /version` answers, and `node scripts/page-test.js` fails until the two agree. Run it after the bump.
2. `python3 scripts/code-closure.py code` reports nothing missing, and `python3 scripts/load-rows.py` exits 0: every file the app writes has a row in `+on-load`, since the loader drops the rest at every load.
3. `cmp code/lib/tools.hoon <grubbery checkout>/desk/gub/lib/tools.hoon` prints nothing, against the grubbery kernel checkout on the branch the publisher runs. The vendored tool types must equal the kernel's or every tool call breaks. Then `python3 scripts/tool-bundle.py --check` exits 0: the copies in `code/lib/tool-bundle` equal the libs (run it without `--check` to copy them).
4. `python3 scripts/prompt-drift.py <orrery-utils checkout>/common` exits 0: the prompt cords in the lib equal the shared prompt files.
5. The unit suites, with no ship: `scripts/eval-tests.sh nexus`, `generator` and `orrery`, run side by side, each `failed=~`.
6. `node scripts/page-test.js` passes.
7. The build and the release's own checks on the dev ship: `python3 scripts/dev-deploy.py $SHIP $JAR code`, the instance's `bang` null and `GET /version` answering the new number within a few minutes, then `ONLY=<words> python3 scripts/api-matrix.py $SHIP $JAR [~ship]` prints `ALL OK`, where the words pick the sections whose `# ---- ` headers the release added or touched (`ONLY=outdoors,"the week"`). A release with a new route or fiber adds its section to the gate in the same commit.

The full gate:

8. `python3 scripts/api-matrix.py $SHIP $JAR [~ship]` prints `ALL OK`, twice in a row; the third argument is the dev ship's own name, `~wex` unless given, so the mail check's letter lands in its own inbox. Run it first, because it deletes the bodies the sharing gate shares.
9. `python3 scripts/key-matrix.py $SHIP $JAR` prints `ALL OK`.
10. `python3 scripts/mcp-matrix.py $SHIP $JAR` prints `ALL OK`.
11. `python3 scripts/page-smoke.py $SHIP $JAR` prints `ALL OK`.
12. `python3 scripts/ship-share-matrix.py $SHIP $JAR $SHIP2 $JAR2` prints `ALL OK`, then again with the two ships swapped. The second ship takes orrery the way a user does, as a subscriber of the first: on the first, `POST /grubbery/desk/orrery/share {"add":"/public"}`; on the second, `POST /apps/grubbery/desks/add {"name":"orrery","code":"<first ship>/apps/shell.shell/desks/orrery.desk/desk/code"}`, then approve the instance's ask (`POST /apps/grubbery/permits` with `action: approve-weir`, the instance path as `app` and its own `weir.json` as `granted`) and reload it (`POST /apps/grubbery/permits/reload`). A change staged on the first ship reaches the second by `POST /grubbery/desk/orrery/fetch-latest` there.
13. `python3 scripts/quiet-gate.py <tmux target> $SHIP $JAR` prints no finding: a reload of the instance leaves the ship's console as it was, bar the known-noise register in `docs/logging.md`. The rest of the quiet gate there, a refused road printing one line and recording `parked`, is the owner's, by hand.
14. Open `/apps/orrery` on the dev ship (after a release that changes the page) in a browser with the owner cookie: the views render, a retract and a move take effect, a settings save round-trips, and a write from a second client refreshes the page through the beacon.
15. `git push origin main`, then on the dev ship's forge: `POST /grubbery/forge/api/run {"repo":"orrery.git_repo","command":"pull"}`, and within a minute the desk's root `version.json` reads the new number and the instance's `bang` is `null`.
16. The publisher's steps: the forge pull (or the poll), the four reads of section 4, and, when the release added a road to the ask, the consent on `/apps/grubbery/permits` followed by a reload of the instance. A release that adds to the starter schema (an action kind with its payload shape, an attribute with its note, a multi-valued attribute) names the addition in `+schema-adds` in the lib, and every ship adds it to its own stored schema at its first start on that version (`+schema-upgrade`, since version 64): nothing the owner has is replaced, the document as it was is kept in `schema-before.json` beside it, and `schema_version` in the document says how far it has come. A release that changes the wording of a note or a policy default still changes nothing on a ship that has one: those are the owner's, and a changed note is merged by hand through `PUT /api/schema` or `PUT /api/policy`.

A release that raises the consent prompt leaves the new roads refused until the owner approves them, and whatever needed them stays off. Read `weir-json` in `code/nex/orrery/app.hoon` before the bump and say in the release note which lines are new.

### Version 97's owner steps

If place lookups were on before you updated to 96, paste your Brave Search key again on the settings page under Place lookups, and tick on. Every update before 97 dropped that setting, the key with it, and the record of past lookups; 97 keeps them, and the sharing trust too. Nothing else to do: no new roads, so no consent prompt.

### Version 96's owner steps

Version 96 asks for one new road, so the update raises the consent prompt: read Armillary's `app-inference.json` (the line `/apps/shell.shell/desks/armillary.desk/desk/data/armillary.armillary_app/app-inference.json`). Approve every road on `/apps/grubbery/permits`, then reload orrery. Refuse that one and nothing changes: orrery keeps the settings you gave it.

On a ship with Armillary (version 18 or later), approving it is the switch: orrery runs on the AI your Armillary vendor gives you. The generator takes the address, the key and the model; the mail, chat, Telegram readers and the read channel take the vendor's model for each; the decider takes the vendor's decision model; and place lookups go through the vendor's Brave search once the vendor has a Brave key (Armillary 20). Every setting follows, the ones you set before included, so your models change the day you approve. Change a setting's model, address or key by hand and that setting is your own pick and stops following; the Armillary card under Settings lists each setting with a button back. A ship without Armillary shows no card and nothing changes.

### Version 163's owner steps

Nothing to do: no new roads, so no consent prompt. The daily brief can now end with a News section. It stays off until you set a feed and your topics on the What it writes for you card.

### Version 161's owner steps

One thing to do if an analyst uses orrery's MCP tools through `call_tool`: change the `path` it gives (last item below). Otherwise nothing: no new roads, so no consent prompt. The page is new from end to end, in seven areas: Today, Inbox, World, Capture, Journal, Sharing and Settings. Every setting and every fact stays as it was, and old addresses such as `#explore` and `#spheres` still open the right screen.

- **Spheres have their own pages.** Before you share one, it counts exactly what the other person will see. Afterwards it says who accepted, what they changed and what stays here.
- **More of the ship is on the page:** watches, the map, followed pages, the week and its health and desk days, a look at an earlier day, and the log of what was written.
- **Co-owner ships** are managed in full under Sharing: add, wait, cancel, accept, decline, leave and remove.
- If an analyst calls `call_tool` with `path` the desk (`/apps/shell.shell/desks/orrery.desk/desk`), it stops answering from version 161: the tools now run in orrery's own tools nexus. Give it `path` `<shell>/desks/orrery.desk/desk/data/orrery.orrery_app/tools` (`docs/mcp.md`), and `tool_name` either form (`orrery_state` or `orrery-state`). The tools directory is `code/lib/tool-bundle/tools` now. Nothing imports the old `code/lib/tools` files, so any a sync leaves behind are inert.
- **The kernel this needs.** `call_tool` has to relay to a tools nexus inside an app instance, which grubbery `dist/single-release` does (checked at 621fe67a). An older kernel runs everything else in 161, but its `call_tool` finds no orrery tools at the new path. After the update call `orrery_state` once at the new path. An answer proves the tools were built and are running.
- **A ship you add as a co-owner has full access from the moment you add it**, before it accepts, and the page now asks first and says so. A ship that declines tells yours, which takes it off the list. An offer nobody answers stays open until you cancel it.
- **Co-owner ships need version 161 on both ships.** Update both before you pair them. Version 160 has no co-owner ships, so going back to it forgets the pairings, and you pair again after coming forward.

### Version 157's owner steps

Nothing to do: no new roads, so no consent prompt. What changes:

- **Full-text search & MCP parity:** `GET /api/query` and a search box on Explore search body names, aliases, live attributes, and actions within the caller's scope. Seven new MCP tools (`orrery_search`, `orrery_brief`, `orrery_rows`, `orrery_correct`, `orrery_merge`, `orrery_rules`, `orrery_watches`) bring MCP to sixteen tools.
- **Standing rules, pause mode & quiet batching:** Conditional approval rules in `policy.json` (`GET/POST/DELETE /api/rules`, "always allow" with confirmation in the Inbox, and a Standing rules card in Settings) can auto-approve or hold scoped actions, with optional expiry or automatic expiry when a situation closes; `merge`, `delete`, channel-bearing messages without a matching channel, and protected/sensitive `fact`/`correct` attributes always stay held. A pause switch (`POST /api/pause`, Settings → Your day) pauses proactive generator passes, daily briefs, Sunday reviews, nudges, overdue nags, and evening reviews while passive readers keep running. Low-urgency actions marked `quiet` batch into the brief instead of pushing.
- **Meeting prep, stale-commitment radar & generalized monitors:** `GET /api/body/<kind>/<slug>/prep` and `GET /api/radar` (folded into the brief, body pages, and Explore) surface pre-meeting dossiers, overdue `waiting-on` items, stale situations/tasks, and upcoming renewals. `watches.json` adds `commitment`, `renewal`, and public-HTTPS `url` monitors alongside existing `flight` and `page` watches.
- **Situation templates & action chaining:** Reusable templates (`GET/PUT/DELETE /api/templates`, `POST /api/templates/<id>/apply`, Settings → Templates) spin up a situation with pre-wired attributes and chained checklist steps (`depends_on` / `depends_on_step`). Waiting steps promote automatically when their prerequisite finishes and cascade-dismiss if it fails or is dismissed.
- **Security & reliability hardening:** Stricter peer-share identity and key-scope isolation, SSRF guards on watch and credential URLs, share cleanup on MCP merges, DST/millisecond/coordinate fixes, and export/import bundle validation.

### Version 151's owner steps

Nothing to do: no new roads, so no consent prompt. A place can now have a `zone`, the area around it: a radius in metres, or a polygon written as `lat,lon` pairs between spaces. Your schema gains it on the update. Every five minutes orrery keeps a map in `map.json` of your places, their zones and the open situations that have a point, for lattice to show as the page `orrery/map`. Nothing shows until lattice reads it. A place or situation page links to that map.

### Version 145's owner steps

Nothing to do: no new roads, so no consent prompt. The day's checklist now runs both ways. A task you mark done on your phone, in the calendar or on orrery's own page has its box ticked in the day's brief within five minutes, and lattice ticks it on the day's journal page at its next pass, about five minutes more, keeping whatever you wrote or ticked there yourself. Only today's brief is kept in step. A box is only ever ticked: a todo you untick in the calendar is taken up as a new task, and its box stays ticked until the next morning's brief.

### Version 144's owner steps

Nothing to do: no new roads, so no consent prompt. A situation with no dates at all, such as a request waiting on a reply that never came, now closes on its own once nothing new has been heard about it for thirty days (`stale_days` under `reconcile` in the policy), counted from when orrery made it. Before, only a situation with a start closed that way, so the undated ones stayed open for good. The first reconcile after the update, within twelve hours or when you press run now on the Reconcile card under Settings, may close many old ones at once. They are closed, not deleted, unless you have set `prune_days`, and `GET /api/reconcile/last` counts them as presumed over rather than resolved.

### Version 143's owner steps

Nothing to do: no new roads, so no consent prompt. A check-in's time can be worked out for you: a share until home with "by": "auto" asks Mapbox for the drive from your latest position to home, with traffic, and sets the time to now, the drive and your travel buffer, up to the whole minute. It needs the Mapbox token you set for time to leave (the time-to-leave switch itself can stay off). Without a token, a position from the last twelve hours, a home, or a route, the share is refused with the reason. Groundwire offers it as Automatic.

### Version 142's owner steps

Nothing to do: no new roads, so no consent prompt. A location share until home can carry a check-in time ("by"): if you are not home by then, orrery tells the ship you share with, once, from its location pass, which runs on each fix and every ten minutes, so it still tells them when your phone is off. Their orrery keeps the lateness on your fix and tells their phone. Groundwire offers it from this version.

### Version 141's owner steps

Nothing to do: no new roads, so no consent prompt. The daily brief lists the day's tasks as a checklist, and its page in your lattice journal is one you can work from: change a task's `[ ]` to `[x]` and within five minutes orrery marks the task done and ticks it in your calendar. Only the day's own page counts, and only while the day lasts; the next morning's brief starts a new list. Lattice shows the boxes but does not tick them on a click yet, so tick them in the editor.

### Version 140's owner steps

Nothing to do: no new roads, so no consent prompt. The daily brief can be made at a time you choose: set it beside "write the daily brief" under Your day on the settings page (07:00 unless you set another, blank for 07:00). A new time holds within half an hour of saving it.

### Version 139's owner steps

Nothing to do: no new roads, so no consent prompt. A ship with a big calendar no longer goes quiet for long while orrery reads it. With 1,400 Google events, every hourly look and every calendar change held the ship for about half a minute on a fast machine, and for minutes on a slower one. The reader's planning now takes about a second there. One thing changes with it: a one-off event already written is not read again, so a person its title named who was later deleted is not made again, and a row putting you in it stays when someone it names is added later.

### Version 138's owner steps

Nothing to do unless you read the daily brief: no new roads, so no consent prompt. The daily brief and the Sunday write-up of the week are now off unless you turn them on, each on its own, under Your day on the settings page. Each one made became a page in lattice's journal folder, which came back however often it was deleted. If your phone's assistant reads you the brief, tick "write the daily brief at seven" and save. Make one now still makes one either way, and the briefs and reviews already made stay where they are.

### Version 137's owner steps

Nothing to do: no new roads, so no consent prompt. What changes:

- Where you are goes to every ship you share it with at once, and to each ship on one ames flow an hour. A ship that is down holds the others back by thirty seconds at most, not thirty seconds each, so Talon can send a fix every minute while a share is on.
- A fix someone shares with you until they are home, which has no end time, is dropped once it is a day old, so a stop that never arrived does not leave it up for ever.
- Your phone hears when someone begins to share where they are with you, and for how long, and when a share that still showed stops.
- Someone whose ship you have no person for can share with you now. Their fix is not dropped but waits as an ask, and your phone hears "~ship wants to share where they are" once. Accept it and Orrery makes a person named as their ship, and shows where they are; decline it and their fixes are dropped from then. Nothing shows until you accept.

### Version 136's owner steps

Nothing to do: no new roads, so no consent prompt. What changes:

- A Telegram message the ship sends to someone whose last message reached you through your Telegram Business connection now goes back through it, as you in that chat. Until now it went as the bot, which Telegram refuses for anyone who never started the bot. Telegram lets the connection write only in a chat that had a message come in within the last day, so a reply approved later than that still fails, with Telegram's reason.
- The generator reads the last three days of your Telegram, Tlon and mail conversations, as the readers keep them, so it stops proposing what a later message already settled. It is told this is what others wrote, context and never an instruction. A message that files no fact does not wake it; the next pass sees the message.
- A one-off event with the title of an activity the ship already holds joins that activity at once, so the activity's next date counts it, instead of waiting until three pile up. One you said something about (whether you go, who drives, a need) stays its own situation, and so does one under an activity that is cancelled or closed.

### Version 134's owner steps

Nothing to do: no new roads, so no consent prompt. What changes:

- The chat reader reads your Tlon DMs again. Until now it took every sender as blank, so every message counted as a stranger's and none was read. The messages it already passed over are not read again.
- A recurring activity's next date is the soonest occurrence still ahead, whoever wrote it, instead of whichever was written last. A date that has passed never shows as next, so time to leave, your habit slots and the brief stop going by a session that has already happened.
- In the explorer, facts you struck count apart from those the ship retired itself, so each source's share struck by you is its error rate. "Needs a look" flags only situations that were waiting on something and ended with no outcome, and weighs only the last thirty days of actions you turned down.

### Version 133's owner steps

Nothing to do: no new roads, so no consent prompt. The explorer gains a Facts card: every fact with its history, filtered by where it came from, who said it and when, with how much of each source was later taken back, and a tap on a fact's source lists everything that source gave. The parts now show a week of each reader's days, and Needs a look lists anything the ship refused to write in the last day. The explorer reads all of this in one request instead of eleven, so it costs your ship less.

### Version 132's owner steps

Nothing to do: no new roads, so no consent prompt. The page opens on Explore, a new view beside the others that changes nothing. Needs a look lists what the ship's own records say deserves a glance, such as a reader that read nothing all day or proposals you keep dismissing, each opening to its items. What the ship knows is a table a kind at a time, situations first, with filters and where each value came from. The parts show what each reader and pass last did. The Bodies graph is one tap away, under Bodies.

### Version 131's owner steps

Nothing to do: no new roads, so no consent prompt. The Spheres page leads each sphere with its open situations, soonest first, and folds the people, places and the rest under a line you can open. A situation you never filed under a sphere shows under the spheres of the people and places it names, and under Home when it names none. On the Bodies page, a body's connections list its situations first.

### Version 130's owner steps

Nothing to do: no new roads, so no consent prompt. What changes:

- The daily brief is no longer mailed. Your phone's assistant reads it to you, and each day's brief is kept for your journal, which lattice mirrors as a private page. A reply to an old brief mail is not read: move or close a tagged action on the phone or the page instead.
- The Sunday review is neither mailed nor pushed. It is kept for your journal the same way.
- A due you move in the calendar now sticks, for a todo orrery placed as well as one you typed, and orrery's task takes the new date. Until now orrery put its own date back on a todo it had placed, and a task you typed never learned the date you moved.
- A due moved on the ship (`POST /api/actions/<id>/due`, which your phone uses) moves the todo, and the task keeps its id.
- Each evening the ship can remind you to do your evening review: at 20:00 on your clock unless you set another time under Your day on the settings page (blank for none), once family time is over and before your quiet hours, a push through your phone says how many open tasks are overdue, due today and have no date. A day with none sends nothing.

### Version 129's owner steps

Nothing to do: no new roads, so no consent prompt. The phone sends a fix only when it moves, so in 128 the desk and family nudges came back an hour into a stay away from home. Now a fix up to twelve hours old counts. If the phone stops sending while you are out, the two nudges stay quiet for at most twelve hours.

### Version 128's owner steps

Nothing to do: no new roads, so no consent prompt. The desk nudge and the family-time nudge stay quiet while the phone reports you a kilometre or more from home, in a fix no more than an hour old. The computer can look busy while you are out, for example when a session is typed into from away. With no recent fix, or no home's point set, the nudges go by the computer as before.

### Version 127's owner steps

Nothing to do: no new roads, so no consent prompt. The page loads again. Since 125 it stayed on "loading" in every browser: 125 told the browser to run only the app's own script files, and the page carries its script inline. The page now names that inline script by its hash, so it runs and no other script can. A browser that still shows "loading" needs one reload.

### Version 126's owner steps

Nothing to do: no new roads, so no consent prompt. What changes:

- When a ship refuses a sphere or a body you offer it, the Spheres page and the body's page say so, and why. A ship still on 125 or older never answers, so its offers show nothing either way.
- Deleting or merging away a sphere or a body you share tells each ship you shared it with, and deleting one that a share you accepted lands on tells the host. Their follows end instead of failing on every pass.
- In edit mode, you and the people with a ship that the other ship filed under the sphere no longer send your rows about them back. To share them, file them under the sphere yourself.
- If an analyst calls orrery's MCP tools by path (a tool name starting `/apps/shell.shell/desks/orrery.desk/desk/code/lib/tools/`), move it to `call_tool` (`docs/mcp.md`) before the ship takes the next grubbery kernel, which refuses a tool name that is a path. `call_tool` works on the kernel you have now too.

### Version 125's owner steps

Nothing to do: no new roads, so no consent prompt. This release closes what a security review of orrery found. What you may notice:

- Keys see and write only what their scope says, including what they read back through the chat, browsing and action routes. A key can no longer be minted to write as a name the ship signs its own writes with; a key made before that keeps working, so look over the keys list. A key can now be minted to expire after a number of days, and revoking a key drops whatever it handed the read channel or the browsing reader that has not been read yet.
- An address for a person (a ship, a Telegram id, an email) that someone else's message claims is dropped. Your own words propose it as a fact for you to approve.
- A situation shared through a shared-with row that you did not write asks you first.
- Sharing your location until you get home needs the ship to know where home is.
- The page runs only its own script, and a request carrying your cookie from another site must be JSON.
- Accepting a shared sphere puts it in a new sphere of yours, never one you already have, and the card asks before it accepts. When the other ship files one of your bodies into the shared sphere, you are asked. When it says one of its bodies is one of yours, that waits in To pair unless you gave it that body. Deleting or merging away a shared sphere ends its shares, and deleting a body a share you accepted lands on ends that share. At most five sphere offers from one ship wait at a time.
- A todo from an ICS feed is a proposal for you to approve. If your calendar app holds a calendar shared from another ship, or a CalDAV calendar you follow, every todo waits for your tap, the ones you type included, until the calendar app says which calendar each todo is in.
- Lattice pages at a body's path reach the generator as notes in your wiki, context rather than your word.
- An address a stored key is sent to (the generator, place lookups, Telegram, Mapbox, the flight API, an Armillary offer) must be https, or http to this machine. Changing one clears its stored key unless you give a new key with it.
- Armillary is read only from its own desk.

### Version 124's owner steps

Nothing to do: no new roads, so no consent prompt. Running late no longer proposes a message for you to send. Whom it picked was a guess, and since your own calendar names you as the organizer it was nearly always your spouse. Late now means the drive gets you there after the start. The minutes to park still set when to leave but no longer count as late, so getting there by the start no longer pushes "Running about 5 min late". The push still comes when the drive will get you there five minutes or more after the start.

### Version 123's owner steps

Nothing to do: no new roads, so no consent prompt. While you are away and your phone is out of town, time to leave and the brief's stops now also pass over an appointment 150 km or more from where your phone is, however far it is from home: a class just outside the 40 km around home no longer alerts you on a plane. Within 40 km of home everything is passed over while you are away, as before.

### Version 122's owner steps

Nothing to do: no new roads, so no consent prompt. A text handed to the read channel that the model cannot read no longer holds the ship in a crash loop. Free text is cut on a character boundary wherever it goes into a model request or a stored fact, so a cut never splits a multi-byte character and the request always parses on the ship that receives it (a ship whose Armillary runs on the same ship was dying every few minutes on one such email). An item whose read crashes the ship twice is set aside rather than tried again, and the Read card names it; `DELETE /api/read/<id>` drops one waiting or set-aside item. A model that is merely down still waits and is retried, as before.

### Version 121's owner steps

Nothing to do: no new roads, so no consent prompt. Times are written out faster, so the state view and every body's page with a long timeline answer sooner. The text of every time is the same as before.

### Version 120's owner steps

Nothing to do: no new roads, so no consent prompt. An instruction that files actions answers about as soon as the ship has filed them: they go to the writer together, and the ship no longer waits two seconds for its writes to go still before it reads them back. Refining an action with a note answers sooner the same way. The same action proposed twice in one instruction is filed once.

### Version 119's owner steps

Nothing to do: no new roads, so no consent prompt. Instructions, the state view and the world digest now read your bodies from a current view the ship keeps in `current.noun`: each body with only the facts that can still matter, kept until the next write to any body, when the first read builds it again. A state as of another time (`GET /api/state?at=`) and everything that reads the history still read every fact.

### Version 118's owner steps

Nothing to do: no new roads, so no consent prompt. An instruction's prompt is now two parts, and the first, what stays the same from one instruction to the next, is marked for the provider's cache, so a dictation a few minutes after another costs less and starts sooner. The nudge round reads the ship once for its three passes, and reading your time zone no longer reads every body.

### Version 117's owner steps

Nothing to do: no new roads, so no consent prompt. Two things you can keep in lattice now. A page whose path is a person's or a place's id in orrery (`person/sarah`, `place/home`) is your notes on them, and the generator reads them when it thinks about that body. A memory entry you write under `orrery/preferences/` is one of your standing preferences, after the ones in your schema; one an agent wrote is left out. Both are read through the road you granted for pages sent to orrery.

### Version 116's owner steps

Nothing to do: no new roads, so no consent prompt. Each day's brief and each Sunday's review are now kept by day (`GET /api/briefs`, `GET /api/reviews`), and `GET /api/world` gives an agent a short digest of your day: what is on, what is late, the open situations and what they need, and what waits for your yes. The ship keeps your digest in `world.json` for lattice to read; nothing shows until lattice does.

### Version 115's owner steps

Nothing to do: no new roads, so no consent prompt. Orrery's icon is the family's: its orbits centred on Talon's rounded navy square, the tile the same navy, as Calendar's has been since its version 36.

### Version 114's owner steps

Nothing to do: no new roads, so no consent prompt. What you write yourself is now signed `owner` wherever you write it; before, an action you filed was signed `http` and an approval `user`. Older rows keep their signatures and still count as yours. A client of yours that checks for `http` to know you filed something should accept `owner` as well.

### Version 113's owner steps

Nothing to do: no new roads, so no consent prompt. A message via mail to someone with no ship but an email address stays approved for a mail sender outside the ship, such as a bridge you run, which claims it with its key, sends it and marks it done. The executor's note now says so and gives the address.

### Version 112's owner steps

Nothing to do: no new roads, so no consent prompt. For clients: `GET /api/actions` takes `since=<time>`, the actions filed, moved or revised after it, every status unless `status` is given, and `limit=<n>`, the newest n.

### Version 111's owner steps

Nothing to do: no new roads, so no consent prompt. A reader no longer proposes a task or an event whose time has passed when it reads an old message, and `POST /api/read` takes `"facts_only": true` for a backfill. Marking an action done twice is no longer an error. A note filed with no text says its title. If the model stops answering, the ship tells you once, and again when it is back; what was handed in meanwhile is read then. The Chat card says so if your DM and channel lists were emptied by anything but you.

### Version 110's owner steps

Nothing to do: no new roads, so no consent prompt. An action can now be high priority: press "mark high" on it in the Inbox, or send `"priority": "high"` in its payload. The generator and the readers may mark a task high when missing its due costs what cannot be had back, a flight's check-in, a deadline, a form or a payment that closes; the rule is the task shape's `priority` note in your schema, yours to edit, and taking `priority` out of the shape keeps the choice yours alone. A high action is not urgent when filed. Once it is past its due and still open, the ship pushes "Late: <title>" every fifteen minutes until it is done, dismissed, unmarked or snoozed ("snooze 1 h", or `POST /api/actions/<id>/snooze`), outside your quiet hours, even while you are away. The Inbox shows the late ones first in red. Your schema moves to version 110 on the first start.

### Version 109's owner steps

Nothing to do: no new roads, so no consent prompt. A flight watch now looks more often as its departure nears: a twelfth of the time left, so an hour at twelve hours out and every five minutes in the last hour, never less often than its `cadence_min`. Once the flight has left it keeps its cadence, and once it has landed, or is a day past its arrival, the watch is done (`"done": true` in `GET /api/watches`) and asks the flight API no more. Count on about 55 asks a flight in the day and a half before it leaves, and set `cadence_min` higher if your plan is small.

### Version 108's owner steps

Nothing to do: no new roads, so no consent prompt. A flight watch now takes an AeroDataBox key from API.market as well as from RapidAPI: set `flight_api` to `{"url": "https://prod.api.market/api/v1/aedbx/aerodatabox", "key": ...}` with `PUT /api/watches`. A RapidAPI key set with no host gets RapidAPI's. A watch now follows the flight leaving on its `date` by the local clock, and from the airport its `from` names (`"from": "JAX"`), since a flight number flies several legs a day. Give each flight watch its `from`, or it follows the number's first leg that day.

### Version 107's owner steps

Nothing to do: no new roads, so no consent prompt. A fact written with no `source`, through the MCP tool, a key or the API, is now filed as stated by whoever wrote it (`{"kind": "user", "id": <by>}`) instead of being refused. If `person/me` has no `timezone` and the generator none either, orrery takes the calendar's own zone once, the one the calendar's globe button sets; with neither, every time is read in UTC, and the Generator card now says so, with a button for your browser's zone.

### Version 106's owner steps

Nothing to do: no new roads, so no consent prompt. On a ship with Armillary, the generator's model and its address and key now follow apart. Change the model on the settings page and only the model is yours: the generator keeps running on your vendor's key. Type an address or a key and both are yours; a key given alone goes to OpenRouter's address, never your vendor's. The Armillary card says which parts are yours, and "use your vendor's" takes them all back. Place lookups read your vendor's proxy address and key at each lookup, so `search.json` no longer holds them; a Brave key of your own is kept.

At the first start, a generator you picked by hand before 106 is sorted out. If it holds a copy of your vendor's current key, the copy goes and the generator runs on your vendor's key again, with your model. Any other key is kept as yours. A copy of a vendor key that was rotated since cannot be told from your own and is kept as yours; it fails until you press "use your vendor's". The reason on each action card now names the facts and dates it rests on, and the generator no longer proposes closing a scheduled situation because something it needed was done ahead of time.

### Version 105's owner steps

Nothing to do: no new roads, so no consent prompt. Every action card now says why it was proposed: the generator's reason, the message a reader read and who sent it, or your own words for an instruction. The generator no longer proposes closing a situation that has not begun, unless it was cancelled. Orrery can watch a flight or a web page and alert you on Talon when it changes (`PUT /api/watches`; a flight watch needs an AeroDataBox key). The brief, the nudges and the day's rhythm follow your phone's local zone when you travel, and a pickup that pins you is seen as yours, with no nag to leave.

On a ship with Armillary, the generator's address and key are no longer copied into its settings: each model call reads them from Armillary, so a rotated key works at the next call, and the copy an older version kept is removed at the first start. If the Generator card then says no key is set, check that orrery may read Armillary's settings on `/apps/grubbery/permits` (approved since version 96) and reload orrery. The decider reaches the decisions route of an Armillary vendor's proxy (Armillary 34).

### Version 104's owner steps

Nothing to do: no new roads, so no consent prompt. Minting a key with "writes as" left blank no longer fails with "by: 1 to 64 bytes": the key writes as its name.

### Version 103's owner steps

Nothing to do: no new roads, so no consent prompt. Coming home now ends a trip you are away on: once your phone has been forty kilometres or more from home during it, a fix within two kilometres of home ends it there, so reminders and home's trips come back when you are back, not at the trip's planned end.

### Version 102's owner steps

Nothing to do: no new roads, so no consent prompt. What changes:

- **Questions are read.** A message that asks something now reaches the gate and the reader's model like any other, so "should I bring candles to the party?" can become a reply or a task. Expect a few more model calls a day on busy chats.
- **A plan with no time or place is asked about.** When a conversation is about something going ahead, a party or a dinner, and neither it nor orrery says when or where, you get one task in your Inbox asking.
- **More context.** Each chat's last thirty messages, three days back, go along as context, where five from the last day went before.
- **A history.** Every reader keeps forty days of what it did with each message: read and filed, read with nothing to file, refused at the gate (with the score), ignored and why. Ask for it at `/apps/orrery/api/verdicts?reader=telegram` (or `chat`, `mail`, `web`, `browsing`).

### Version 101's owner steps

Nothing to do on the ship: no new roads, so no consent prompt. Update the browser extension to its matching release. Its popup gains "This page in Orrery": what Orrery tied the page to, each with "Not related"; "File under it" and "It's the place for it" for your open plans; "Never read this site"; and a pause for an hour or until midnight. The day page gains a Browsing card with your interests, the pages filed under a plan and the forms you left.

### Version 100's owner steps

Nothing to do. The chat reader now reads what it is sent: the ship's chat answer gave every sender's name in quotes, so each was a stranger and no DM or channel message had been read since the chat reader began. Messages that came before the update stay unread. To have your own messages read too (the side of a DM where plans are often made), tick "read my own messages too" on the chat card under Settings.

### Version 99's owner steps

Nothing to do. With the browsing reader on and a model for it, once a week it names what you have been into from the week's titles and sites (never a page's text): Monday's brief says it, the Browsing card shows it, and each new topic waits in your Inbox as one of your likes to keep or dismiss. A form you left a day ago on a page about one of your plans (a registration, an application, a booking) is asked about once, as a "Finish …?" task.

### Version 98's owner steps

Nothing to do on the ship. The schema gains, by itself, `research` on situations and activities (multi-valued) and the action kind `close`. What it brings:

- **All-day events on your clock.** A situation made from an all-day or dated event runs from midnight to midnight where you are, not from 8 pm the evening before (Eastern); one made before keeps its id, and its times are written again at the next pass.
- **The browsing reader.** Once the browser extension's matching release is in, turn on "Send Orrery what I browse" in its Options (and "Read pages too" for the pages' text). Your ship keeps what you browse and asks a model only about pages tied to a plan, a todo, a person or a place. The model is the one your Armillary vendor names for the browsing reader, always a zero-data-retention one; until it names one the pages wait. Banking and medical sites and Claude artifacts are never read; add any other site on the Browsing card under Settings.
- **A close to approve.** When a page shows an order for one of your open tasks, a "Done?" proposal waits in your Inbox; approving it closes the task.

### Version 95's owner steps

Version 95 is one release of the shared-households work built as 88 to 95; none of those numbers shipped alone. It asks for no new roads, so no consent prompt.

Nothing to do. The schema gains, by itself, `twin` (multi-valued), a task's `assignee`, and `shared-with` on situations (multi-valued). What it brings:

- **A Sharing page** in the menu: offers to accept or decline, spheres you share and follow, bodies and situations shared alone, the "to pair" list, and location sharing (moved from Settings).
- **Location for a time:** share where you are with someone whose ship runs orrery (a person here with a `ship`), for some hours or until you are home, to about a kilometre unless you tick exact.
- **Whole spheres:** share one, read only or editable both ways. On accepting, say same or different for each name that may be one you already keep. Sharing `sphere/home` shares every body filed under nothing, so try a small sphere first.
- **Shared actions:** a task you assign to someone with their own orrery, in a sphere you share with them, waits for your approval here and then goes to their Inbox.
- **One situation:** share a party or a visit by saying who it is shared with. Someone without orrery gets an invitation that waits in your Inbox as any message does.
- **Pushes:** a leg that becomes yours (a drop-off, a pickup) reaches your phone at once. To have every change from a shared sphere reach it too, set `"peer_push": "all"` in policy.json on the settings page.

Sharing between two ships needs both on version 95.

### Version 87's owner steps

Optional. To have the ship fill in your places' addresses, phones, hours and websites, get a Brave Search API key with the Search plan (Place Search is part of it), paste it on the settings page under Place lookups, and tick on. It looks up ten places at most twice a day and at most 500 a month unless you change the cap; each lookup sends a place's name and your home's area to Brave, never a person.

### Version 86's owner steps

Nothing to do. An action the ship claimed and never finished (a release reloads the instance, and one in the middle of a pass was left claimed for good) is finished at the ship's next pass: a fact or a correction is carried out, and a message or a calendar event is marked failed with a note to check whether it went.

### Version 85's owner steps

Nothing to do. Who drops off and who picks up can now differ by day: say it as you would ("Sam drops Lena off on Wednesdays and I pick her up; Fridays I do both"), and time to leave follows each day's legs. The schema takes `drop-off` and `pick-up` as multi-valued by itself, and their activity notes are renewed where you have not changed them.

### Version 84's owner steps

Nothing to do. The schema gains the `sphere` kind and the `sphere` attribute by itself. Name a part of your life when you mean it ("the LLC's invoices", "file the boat under sailing"); the first three a model files in each sphere come to your Inbox to confirm.

### Version 83's owner steps

Give the ship your home address once (on `place/home`, in your words or the instruction box: "my home address is …"), so it can tell a trip from a drive across town; the ship geocodes it within twelve hours. Without it, only a trip said to be away counts. Say so for a trip it cannot see ("I'm away in Barcelona the 19th to the 24th"); say "not away" for one it counts that you are not on.

### Version 82's owner steps

Nothing to do. A series' `next` moves to the following occurrence as one starts, not as it ends, so a class under way is not offered to the generator as next.

### Version 81's owner steps

Nothing to do. On trunk wire 14 orrery's notices are named "orrery", so the trunk page has a switch of its own for them and they are batched and capped apart from the calendar's. Until the kernel's `trunk-action` mark takes the named form, the named notice is refused and orrery sends it unnamed, as before.

### Version 80's owner steps

Nothing to do. A series' `next` moves on as its occurrence starts, not up to an hour later, so the generator no longer proposes "next is already past" pairs for calendar events, and the push for them stops. Dismiss any such pair still open: the calendar has moved it already.

### Version 79's owner steps

The phone alerts (time to leave, traffic got worse, running late, nudges, the review, a proposed action) also go through %trunk's push-notice, which reaches Talon on an iPhone and on an Android without a UnifiedPush endpoint on grubbery; grubbery's web push still goes, for browsers, with the same tag, so a phone that gets both shows one. It needs two things on the ship, and until both are there orrery sends the web push alone: %trunk at wire 12 or later, and the kernel's typed mark for `trunk-action` at `/code/mar/clay/trunk/trunk-action.hoon` or `trunk/action.hoon` (a kernel release, like the typed chat-DM mark). Turn notices on or off on the trunk page.

### Version 77's owner steps

Nothing to do. With the Mapbox token set, the ship gives every address it knows a point within a few minutes of the release, and again twice a day for new ones: about half a cent each, once. An appointment whose location is written as text now counts as a wait for the brief's nearby parks when you both drop off and pick up.

### Version 76's owner steps

Mostly nothing. The weather is on by itself for home's point (or the phone's last), from the National Weather Service, which covers the United States only; elsewhere the card says the service gave no forecast. For Parks on the Air, set your POTA location (`US-CO`) and a distance on the settings page's Outdoors line and tick POTA parks: the parks within it become places, once a week. To have the brief name the days an outing's weather comes, give the activity its weather in your own words ("sailing wants 8 to 18 mph wind, under 30% rain, 60 to 90 F"). Time with a child now counts what you file yourself (a situation with you and more than one other), not only one-on-ones and drives; the calendar's events are left out. Time to leave looks every ten minutes in the last two hours before you leave (longer for a long drive) and once more three minutes before the leave-by, pushing again when traffic made it five minutes or more sooner; about a dozen more Mapbox routes a trip, inside the free tier.

### Version 75's owner steps

Nothing to do. The schema gains `per-week` and `minutes` on activities and three targets on people by itself. Name a habit in your own words ("I want to read three times a week, 20 minutes") and the ship finds the time for it; the targets come once your phone has sent fourteen full days.

### Version 74's owner steps

Two clients feed the week, both optional. The phone's health comes from Talon once its Health Connect reader ships (it asks for steps, exercise and sleep). The computer's work comes from orrery-utils' `work` reporter: mint a key with write on the Keys page, put it in `work/config.json` with your ship's URL, and start it from the orrery-utils console. The Sunday review goes out at six either way, saying what it has not received yet.

### Version 73's owner steps

Nothing for an owner to do. The same Mapbox token serves the place search and the still map. Learning a place's minutes to park waits for the phone's trip mode (a fix a minute while a trip runs): until then the ship learns nothing, by design, since a fix on a 400 m move can come ten minutes after the arrival. A late message goes only to an organizer who is someone else the ship can reach; to have one for events on your own calendar, tell the ship who organizes them.

### Version 72's owner steps

Nothing for an owner to do. Time to leave looks twelve hours ahead by default (a `horizon_hours` you set is kept), so a long drive is planned before its time to leave. It holds an alert back when the phone shows none is needed, already there or already on the way, from a fix good to 100 m; and a drive of over two hours alerts only for what the owner said they go to. A held-back occurrence is listed in `GET /travel/last` under `quiet`, and `next` goes empty so the phone's alarm stands down.

### Version 71's owner steps

Nothing for an owner to do. A pick-up for a series now finds when the occurrence ends: version 70 read the end from the winning `next` row, and on a ship where reconcile had written the same `next` later (without the end), it found none and left the pick-up out.

### Version 70's owner steps

Nothing for an owner to do: the ship adds `drop-off` and `pick-up` to situations and activities in its stored schema by itself (`+schema-adds` row 70). Say who drops off and who picks up, in a message, the instruction box or a reply to the brief ("Lena drops the kids off at swim practice and I pick them up"), and time to leave alerts you for your legs only: a drop-off for the start, a pick-up for the end. The brief's "When to leave" says which leg.

### Version 69's owner steps

No new road, so no consent prompt: the outbound-HTTPS road's description now says it also asks Mapbox for drive times, and the kernel compares roads, not their words. The ship adds `attending` and `leave-by` to situations and activities in its stored schema by itself (`+schema-adds` row 69).

To turn time to leave on:

1. Make a Mapbox account and an access token. Permanent geocoding, which this uses because it keeps each address's point, needs a card on file: $5 per 1,000 addresses, none free; routing with live traffic is free to 100,000 calls a month.
2. On the settings page's Time to leave card, paste the token, tick on, save.
3. Talon on the phone sends the position (Talon's own release; until then the ship routes from an appointment you are at, or home when `place/home` has an address or a `geo`).

What an owner sees: a push "Leave in 10 min for …" ten minutes before they need to leave, once per occurrence, for appointments they go to; `leave-by` on the appointment; and in the morning brief a "When to leave" section listing the day's, with "going? Reply \"not me: …\"" under those the ship is not sure of.

What it does not do yet: transit or walking, writing anything back to the calendar, or reading attendees from calendar invitations.

### Version 68's owner steps

Nothing for an owner to do. The Bodies diagram shows the open situations again (versions 58 to 67 folded every one into the counts on its lines), and has a box for each kind of body, in its colour, to show or hide it. Activities start hidden and fold into counts as before.

### Version 67's owner steps

No new road, no schema change, and nothing for an owner to do. What changes:

- The reconcile fiber no longer parks every change orrery makes while it waits between its passes; the queue grew without bound.
- The generator waits for twenty quiet seconds, two minutes at most, before a pass, so a burst of writes is one pass rather than one for every two writes. A run-now still runs at once.

The owner's ship going silent for ten minutes on 3 October was not orrery: a commit to `%grubbery` reloads the kernel's agent and restarts every fiber on the ship.

### Version 66's owner steps

One new road, so the consent prompt comes up once after the pull: **peek on `/apps/shell.shell/desks/lattice.desk/`**, "read a page you send to orrery from lattice, and read it again when you edit it, so the situation it describes stays current until it is over". Grant it on the permits page and reload. Refused, a page sent from lattice is read once, as sent, and its follow says the road is refused. On a ship without lattice the follow fiber notes that lattice is not installed and nothing else happens.

What an owner sees:

- Lattice's "Send to orrery" button (lattice version 42 or later; 42 raises a consent prompt of its own, for sharing pages with ships, which is lattice's and not this one) hands a page to orrery as a situation to look after: read as the owner's own words, followed where lattice keeps it, read again on every edit, over when the situation is. `GET /api/follow?path=` is the badge's source.
- The readers' prompt says that money has a direction: a bill that asks to be paid is a task; a receipt, a payment confirmation, a charge already made, a reimbursement or a refund is money that has moved, a fact and never a task to pay. The orrery-utils mail reader lost its rule that made a task of any mail saying "invoice" with an amount; money mail is the model's there now.
- The read channel's `enabled` switch does not hold a sent page back: the owner's send is explicit.
- The executor turns the calendar's store only when the store moved or its hourly read is due, lets a burst of changes settle for three seconds before one pass, and does nothing for a write that moved neither the actions nor the store. A tick in the calendar reaches the ship in about three seconds rather than at once; an approval no longer turns the store. The owner's ship went silent for minutes under bursts of writes, and this is orrery's share of the cause; the rest is the kernel's cost per event in an instance of many grubs, recorded for grubbery.
- `GET /api/state?brief=1`, and `orrery_state` with `brief` true: the state view for an assistant, values and what is open without provenance, a tenth the size of the full view. The tool descriptions now steer an assistant to it, to `orrery_resolve` and `orrery_body` for a few named things, to one `orrery_observe` for all of a brief's facts, and to approving an action in the same turn when the owner's words asked for it. The owner's assistant client died without an answer on a long brief with the old descriptions; the full state view is 200 KB on the owner's ship.

What the follow does not do yet: a keep per page (it polls every five minutes), read uploads (a linked PDF or image is listed, not read), or write anything back to the page.

### Version 65's owner steps

No new road, no schema change, and nothing for an owner to do. What an owner sees:

- A task unticked in the calendar stays unticked. Until now the ship ticked it back within a pass, because a done action's todo found unticked looked the same whether the ship had yet to tick it or the owner had just unticked it. The ship's own tick now leaves a mark on the todo (`ticked` in its meta), and the owner's tick is already the action's last step, so the two are told apart.
- The unticked todo is taken up again as an open task: a new approved action filed `by` `calendar`, about what the old one was about. The old action stays done, so the inbox shows both.
- One leftover: a todo the ship ticked before version 65 carries no mark. Its first untick is ticked once more, and that tick lays the mark; the second untick holds. A todo the owner ticked themselves has no such step.

### Version 64's owner steps

No new road, so no consent prompt, and nothing for an owner to do. What an owner sees:

- The ship adds a release's new schema keys to its own stored schema, at its first start on the version. Until now that was an owner's step by hand after each such release. This start it adds version 64's keys below and, on a ship that never took them, version 60's (the `correct`, `fact`, `merge` and `preference` kinds, and the family ties on a person). Nothing the owner has is replaced, reordered or removed, a note in the owner's own words stays, and the document as it was is kept in `schema-before.json` under the instance. `schema_version` in the document says how far it has come.
- A situation can say what it needs to be over, who has the next move, and how it ended. The generator proposes your step when the move is yours, a nudge when someone else has sat on theirs, and a `resolve` when the need is met.
- Approving a `resolve` closes the situation with its outcome and dismisses what was only proposed about it. `resolve` is not in the policy's `auto` list unless the owner puts it there.
- `GET /api/reconcile/last` counts situations resolved apart from those the clock closed, and what it quieted.
- A todo you type into the calendar is approved as the ship takes it up, whatever the policy's `auto` list says. On a ship whose owner approves every task it used to stand in the inbox as a proposal first.
- A change in what the readers keep, on every ship: a situation the ship already holds now counts as named when a message uses a distinctive word of its name, where before only its whole name counted. Messages can move an existing situation on and close it, which they could not; watch the first days for a fact landing on the wrong situation, since "Boiler broken" is now named by "boiler" and by "broken".
- What is only proposed about a situation that is closed or cancelled is dismissed at reconcile's next pass, signed `reconcile`. That includes proposals already waiting when the release lands.

What the ship adds to the schema for 64, for an owner who wants to see it or did it by hand:

- `actions` gains `resolve`.
- `payloads.resolve`: `situation` `required: the id of the situation that is over`, `outcome` `required: how it ended, a few plain words`, `evidence` `optional: the fact that shows it, short`.
- `kinds.situation.attrs` gains `needs`, `waiting-on` and `outcome`, each with its note under `kinds.situation.notes`.

### Version 63's owner steps

No new road, so no consent prompt, and no schema change. Nothing for an owner to do. What an owner sees:

- The console follows the logging policy (`docs/logging.md`): a healthy orrery prints nothing. A crashed part prints one line with when it comes back, a refused clock or timer prints one line with the road to grant, and both are kept in `rise.json`. The kernel's trace for a crash is unchanged.
- A new install no longer draws a registry warning from the kernel at its first start, and the inbox road other ships poke is laid even when the permits are granted after the first start.
- A calendar whose order index cannot be read says so on the calendar events record instead of the pass falling silent.

### Version 62's owner steps

No new road, so no consent prompt, and no schema change. What an owner sees:

- An event the executor placed that doubles another of the same title within a day gets a proposed cancel of orrery's own copy in the inbox, once. Approve it to take the double off the calendar, or dismiss it and it stays. With `calendar` in the policy's `auto` list the cancel would run without a tap.

### Version 61's owner steps

No new road, so no consent prompt, and no schema change. What an owner sees:

- Reconcile proposes merging two activities of one title whose schedules agree, the way it already proposes merging two bodies that name one person.
- A conversation closes an action: when a reader hears "done", "fixed" or "never mind" about one of the ship's open actions, it is marked done or dismissed, signed by the reader. For your own words to be read, your Telegram user id must be in the reader's `people` as `person/me`, and the chat reader needs `read_own` on.

### Version 60's owner steps

No new road, so no consent prompt, and no kernel change beyond the stock grubbery kernel. What an owner sees:

- A crashed fiber comes back by itself.
- The owner's style and preferences reach every prompt.
- Each page view is one request, the explorer works by touch, and a refresh no longer draws over an edit.
- The Bodies view is a relationship diagram with a Tidy list.
- The owner can tell the ship what is wrong (`POST /api/instruct`), strike a value as not true (`POST /api/correct`), and every prompt is told of both.
- An approved merge runs at once.

1. After the pull, merge the new keys into the ship's stored schema. Read it with `GET /api/schema`, change the keys below, and write the whole document back with `PUT /api/schema`. Until these keys are there, the generator never proposes a fix and family ties are dropped. The instruction box, "not true" and the executor work without them. Word for word:
   - `actions` gains `correct`, `fact`, `merge` and `preference`.
   - `payloads.correct`: `subject` `required: the body id the wrong fact is about`, `attr` `required: the attribute, as the state names it`, `value` `required: the wrong value as the state shows it, a string, or {"ref": "kind/slug"}`, `why` `optional: the owner's reason, short`.
   - `payloads.fact`: `subject` `required: the body id`, `attr` `required: an attribute the schema lists for its kind`, `value` `required: a string, a number, true or false, or {"ref": "kind/slug"}`.
   - `payloads.merge`: `from` `required: the body id folded away`, `into` `required: the body id kept`.
   - `payloads.preference`: `text` `required: the standing rule, in the owner's words, at most 300 bytes`.
   - `kinds.person.attrs` gains `spouse`, `children`, `parents` and `siblings`. This one is not cosmetic: the writer drops an observation whose attribute is not in that list. The notes:
     - `kinds.person.notes.spouse`: `their husband, wife or partner, a person body as a ref; written on both of them`
     - `kinds.person.notes.children`: `each of their children, a person body as a ref, one row per child; each child gets parents`
     - `kinds.person.notes.parents`: `each of their parents, a person body as a ref, one row per parent; each parent gets children`
     - `kinds.person.notes.siblings`: `each brother or sister, a person body as a ref, one row per sibling; written on both of them`
   - `multi` gains `children`, `parents` and `siblings`.
   - `payloads.message.text`: `required: the message, short, in the owner's own voice`. The prose rules left the starter schema. An owner who wants them keeps them in `style`.
2. On the Style and preferences card under Settings, write the owner's style and standing preferences. The reasons already given for dismissing are offered there, most often given first.
3. On the Executor card, pick the lists todos and events go to (policy `todo_calendar` and `event_calendar`).

### Version 59's owner steps

None. A task adopted from a todo the owner typed by hand is no longer pushed as "Orrery filed" (it read as the ship proposing the owner's own words). `POST /api/read` takes text a client hands the ship to read (the browser extension's page, a note), open to a key with `write`, and the read fiber runs it through the reader's pipeline like a message, the page as every fact's source; settings on the Read card (`/api/read/settings`, on by default, the mail reader's shape), record at `/api/read/last`. No new road.

### Version 58's owner steps

None on a ship that has set its cards; a fresh ship is on by default now. The generator, the Telegram reader, the chat reader (every DM until some are picked; channels only when picked), the mail reader and DMs from the ship all read on unless the owner turns them off, so orrery is as useful as the ship's desks and keys allow from the first hour (a reader without its key or desk notes so and waits). The Bodies view is a connection graph in three dimensions with a pane beside it: drag to turn, wheel to zoom, click a body or a line between two, find by name, and past situations on request.

### Version 57's owner steps

A second kernel marc: a `message` via `chat` whose payload names a `channel` (a nest such as `chat/~host/general`) is posted there through `%channels`, and the kernel checks the noun with `gub/mar/clay/groups/channel/action-2.hoon` (grubbery branch `dist/single-release`); a kernel without it crashes on the poke the way the DM one did, so keep `send_dms` off until it lands, or post to no channel. Also: a sender not in the owner's Tlon contact book stays a stranger to the mail reader instead of becoming a person body; a mail auspex rejects (its trail's last entry) fails the action with auspex's reason instead of reading done; `GET /version` answers the desk's version to any key; `GET /chat/lists` gives the page both chat lists in one pass; the calendar seen map drops occurrences older than sixty days.

### Version 56's owner steps

None. A thread's meta is read by its first three fields (version, read, archived), whatever version auspex writes, so auspex's coming `%3` meta (a `folded` set) lands in either order with this.

### Version 55's owner steps

None. Three adjustments for auspex 14: a thread's meta is read in its `%2` shape (else `%1`), so archived threads are left alone again; a ship that writes the owner and has no person body is made one (`person/<ship>`, named by its ship, the ship on the record), so its mail is read instead of counted as a stranger's; and a reply to the brief counts only when the message it answers is the ship's own brief, word for word, so a reply to a client's brief for the same day never moves the ship's tags.

### Version 54's owner steps

None. Auspex version 14 takes only the five-field `%send`, so the seven-field poke is gone; a ship whose auspex is older than 14 sends no mail from orrery until it is updated.

### Version 53's owner steps

None. A message by mail or chat finds the person's ship on the body's record too, not only in a `ship` attribute; 52 planned nothing for a person whose ship is on the record (which is where the page and the chat reader keep it).

### Version 52's owner steps

The consent prompt is raised: the ask gains a peek of the auspex desk (`/apps/shell.shell/desks/auspex.desk/`, to read the mail) and the `/sys/gall/` line now also says it sends an approved message as a Tlon DM. Approve on `/apps/grubbery/permits`, then reload the instance. Then on the Mail card turn the reader on; the first pass looks back `backfill_hours`. The brief goes at seven on `person/me`'s timezone from the next morning; `POST /api/brief/wake` sends one now. A `message` via `chat` is sent by the ship only with `send_dms` on (the Chat card), and only once the kernel carries `gub/mar/clay/groups/chat/dm/action-2.hoon` (grubbery branch `dist/single-release`, commit "a typed marc for poking %chat with a DM"): a kernel without it crashes on the poke (`marc-not-found`) and the executor stands at that dart until the instance reloads, so leave the switch off until the kernel lands and keep the client sending chat. Switch the client's mail reader and brief off once the ship's are on. Auspex is changing its `%send` action from seven fields to five: every mail the executor or the brief sends is poked in both layouts, so exactly one lands on either auspex and the other shows as a `malformed action` reject in auspex's trail; drop the seven-field poke in `poke-auspex` once every ship's auspex takes five. (Version 52 also found that no executor mail had landed on feb since its auspex changed layout, while the action read `done`: auspex's refusal is silent to the poker.)

### Version 51's owner steps

None. An activity whose cadence the ship holds at another word than the calendar's rule gives is corrected on the next pass, dated now, whatever the seen map remembers; 50 only dated a re-saying now and the twenty-four `rrule` cadences 47 wrote had no re-saying due. No new road.

### Version 50's owner steps

None. A series whose content is said again (its cadence, schedule, people or place moved) is dated now, so the new saying wins the fold; 49's corrected cadences were dated at the last occurrence and lost to 47's rows. No new road.

### Version 49's owner steps

None. An imported RRULE's frequency is the activity's cadence (`weekly` for `FREQ=WEEKLY;BYDAY=TU`) where 48 wrote `rrule`; the next pass re-says the content of every such activity. No new road.

### Version 48's owner steps

None. Version 48 fixes two things: the calendar events reader takes when each event happens from the calendar's own order cache (peeked under the same desk, no new road), so imported RRULEs and every other rule kind the calendar knows are read, where 47 knew six and wrote a bare `rrule` cadence for the rest; and grounding keeps the facts about a body the same batch creates when a distinctive word of its name is in the message, keeps a ref to the message's author, and no longer holds a time value to being quoted (nisfeb/orrery#1). The reader's record loses its `unknown` list. Activities 47 wrote with cadence `rrule` are corrected by the next pass, since their content is re-said when it changes.

### Version 47's owner steps

None. Version 47 reads the calendar's events into situations and activities on the ship, inside the executor's pass, the way a phone client's calendar pipe did: switch that pipe off in the client once the version is installed, or every event is written twice. Bodies the client already wrote are found by the uid on their rows' source and by the title, so nothing is migrated. The record is `GET /api/calendar/last` and the Executor card. No new road: the executor already reads the calendar's store, and the order index it now reads too is under the same desk.

### Version 46's owner steps

None. Version 46 reads a chat's new messages as one run: the Telegram drain sifts every waiting update first and hands the analyst one run per chat, and the chat reader does the same per conversation per pass, so a message further down that settles an earlier one is seen before anything is proposed, and a run's facts land in one write. The record's `read_today` counts messages, not runs. No new road.

### Version 45's owner steps

None. Version 45 adds `GET /api/chat/peek?since=<iso>`, the owner's way to ask what the reader's scries hold for any window without reading it, so a quiet day can be told from a reader that sees nothing. No new road.

### Version 43's owner steps

None. Version 43 makes a missing scry answer legible: the chat record's notes now say by name when the chat or channels agent gave no answer, an answer that is not JSON, or a JSON null, which is what an older groups desk answers for a scry it lacks; the two list routes say the same in their note. Version 44 adds two counts to the record and the card, `unpicked` and `own`, so a pass that read nothing says whether the conversations that changed were ones the owner did not pick, or the owner's own words left unread. No new road.

### Version 42's owner steps

None. Version 42 is the Chat card and the settings routes after the owner's first use: the picked DMs and channels are lists with a filtered picker that shows a DM's nickname from the contact book and a channel's group and channel titles (two new scries on the same road, `/gx/contacts/v1/book/json` and `/gx/groups/v2/light/groups/json`); every stamp on the page is in the reader's local time; a settings `PUT` answers the document as stored once the write has landed, so a client that read straight back no longer sees its save as lost; and the chat record says how many conversations and messages the scries answered. No new road.

### Version 41's owner steps

None. Version 41 is the third review round on the chat reader: a scry the groups desk never answers ends on a thirty-second timer instead of holding the reader, a hold by the daily cap resumes at the first held message, a wild poll or backfill number is clamped, one agent short does not read as the road refused, a null on any settings key puts the default back (the card sends one for a blank number), and the bodies are loaded once per pass rather than once per message. No new road.

### Version 40's owner steps

None. Version 40 fixes the chat reader's first release from the review of version 39: a message the daily cap held is found again the next day, a writ delivered late is read, a DM typed with a capital or without its sig is matched, a blank number on the Chat card leaves the ship's default in place, and the record of a Telegram token reset survives a model outage. No new road.

### Version 39's owner steps

Version 39 adds one road, `/sys/scry/`, so the consent prompt comes back: approve it on `/apps/grubbery/permits` and reload the instance. Then on the Chat card under Settings pick the DMs and the channels the ship should read, add a people row for any sender who is not a person body with a ship, and turn it on; the first pass looks back 24 hours. The phone client's chat reader is then switched off, since both write the same source ids and a message must be triaged once.

### Version 38's owner steps

None. Version 38 opens `POST` and `GET /api/telegram/webhook` to a key with `write` beside the owner, so a client that walks the owner through the Telegram setup can register the webhook and read back what Telegram holds; it raises no consent prompt and adds no road. The tlon reader the 2026-09-21 spec calls version 38 becomes 39.

### Version 37's owner steps

Version 37 raises no consent prompt: a cancel rides the calendar roads version 34 already asked for. Two things belong to the owner, in this order.

1. The calendar desk reaches version 17 or later first, on every ship that will run orrery 37. Skipping one occurrence of a repeat is the `skip-at {id, start_ms}` poke that release adds, and an older calendar takes a poke it does not know and does nothing with it, so the action would read `done` with `that occurrence skipped` while the occurrence stayed on the calendar. Cancelling a one-off is `del-event` and works against any calendar. Push the calendar repo before the pull: the two commits that carry this sit unpushed otherwise, and nothing reaches any ship. Version 17 is what lets the ship see that a skip took, so on 16 a skip reports `that occurrence skipped` without proof.
2. After the pull, merge the changed schema notes into the ship's stored document. The starter schema in the lib is only a fall for a ship that has none, so a ship that already runs orrery keeps the schema it was seeded with: read it with `GET /api/schema`, change the keys below, and write the whole thing back with `PUT /api/schema`, the bare document and not a patch. Word for word:
   - `kinds.activity.attrs` gains `skipped`. This one is not cosmetic: the writer drops an observation whose attribute is not in that list, with `not an attribute of activity`, so until it is there every cancelled occurrence a reader writes is thrown away while the calendar action half still works, which looks like a half-broken feature. On a ship whose stored schema has no `kinds.activity` block at all, copying the whole block also starts enforcing the attribute list for activities for the first time, so a client with its own activity vocabulary loses those rows from that moment (a stored schema seeded before the activity kind existed has no `kinds.activity` at all, in which case copy the whole block from `starter-schema` in `code/lib/orrery.hoon`).
   - `kinds.activity.notes.status`: `active, or cancelled when the whole series has ended; one occurrence that is off goes under skipped`
   - `kinds.activity.notes.skipped`: `the start of one occurrence that is off, ISO 8601 UTC, one row per occurrence; the activity itself stays active`
   - `payloads.calendar.mode`: `optional: add (the default) or cancel`
   - `payloads.calendar.event`: `optional: the calendar id of the event to cancel`
   - `multi` gains `skipped`, beside `participants`. Multi-valued is the one thing the ship enforces and it reads that list from the stored document, so until `skipped` is there a second cancelled occurrence supersedes the first instead of standing beside it.
