# orrery

Orrery is a model of one person's world, kept on their own Urbit ship. It holds the bodies around them (people, places, things, orgs, situations, activities), a dated and sourced observation for every fact learned about each one, folded into what is currently true now or at any past time, the situations and activities each body is part of, and the actions an assistant proposes: held under a policy that approves the routine ones and waits for a tap on the rest, with a claim step so two executors never act twice, and a history on every action that says who proposed, approved and carried it out. The writer keeps an audit trail of every write. A body can be shared with another ship, a client that runs no ship gets a scoped key, an analyst on the ship's MCP server gets tools, and the owner gets a page.

The ship stores the facts and their history. Models do the thinking, and none runs on the ship: a small one turns messages, mail and calendar events into facts, on a phone or laptop client or through the ship's own readers, and a larger one reads the picture back and proposes actions. You approve them, or let a policy approve the routine ones for you.

The name is the instrument: a mechanical model of bodies in motion, read to know where everything is now and where it was.

## A day with orrery

At 10pm you text Sarah: "car died on route 9, stranded waiting for a tow". Your triager reads that message and records a few facts on the ship: you are stranded and waiting for a tow, you are on Route 9, the Subaru is broken down on Route 9, and there is a new situation, the breakdown, with you, Sarah and the car as its participants.

At 11:40pm: "tow guy is here, taking it to john's machine shop". The triager looks the shop up, finds nothing, creates it, and records that the car is being towed there and that you are riding along.

At 2:10am: "home. left the car at john's overnight, they'll look at it in the morning". Now the car is at the shop awaiting diagnosis, you are home, and your status is cleared. Not stranded, not anything.

In the morning your assistant reads the state: an open situation, a car at a shop, and nothing being done about it. It proposes a task, "Call the shop about the Subaru", due at 9am. Your policy says tasks are approved the moment they are proposed, so it lands on your todo list with no question asked. A proposed text message to Sarah would wait for your approval instead.

Ask the ship what was true at 11pm and it still puts the car on Route 9. Ask it why it thinks the car is at the shop and it points at the 2:10am message. None of the messages themselves were stored, only the facts, each with a pointer back to where it came from.

## Try it

Everything below talks to the HTTP API with the ship's owner cookie. Log in once and keep the cookie jar. A body is sent as `application/json`. The owner's cookie on a request another site sent is refused, and since a browser says so only to https and localhost, an owner `POST` or `PUT` that carries an `Origin` header must be `application/json` even with no body. curl and other native clients send no `Origin`.

```bash
SHIP=https://your-ship.example      # your ship's web address
curl -s -c jar -X POST -d "password=$CODE" $SHIP/~/login    # $CODE is what +code prints in the dojo
API=$SHIP/apps/orrery/api
post() { curl -s -b jar -H 'content-type: application/json' -X POST "$API/$1" -d "$2"; echo; }
```

### Record a fact

A fact is an observation: one claim about one body, with where it came from. This one creates Sarah and says where she is.

```bash
post observe '{
  "bodies": [{"id": "person/sarah", "name": "Sarah", "aliases": ["wife"]}],
  "observations": [
    {"subject": "person/sarah", "attr": "location", "value": "Lisbon",
     "source": {"kind": "user", "id": "readme"}}
  ]
}'
```

The answer has one line per item, so a client can fix the one it got wrong.

```json
{"bodies": [{"id": "person/sarah", "ok": true, "existing": false}],
 "observations": [{"id": "1758110400-3b9ac1f0", "ok": true, "existing": false}]}
```

### Read it back

```bash
curl -s -b jar $API/body/person/sarah          # one body: attributes, situations, actions, timeline
curl -s -b jar "$API/resolve?q=wife"           # find bodies by identity, name or alias
curl -s -b jar $API/state                      # everything at once: the view an assistant reads
```

The body view shows the current attributes and, below them, every observation ever made about her, newest first, each labelled live, future, superseded, expired or retracted.

```json
{"id": "person/sarah", "kind": "person", "name": "Sarah", "aliases": ["wife"], "created": "2026-09-17T12:00:00Z", "ship": null,
 "attrs": {"location": {"value": "Lisbon", "at": "2026-09-17T12:00:00Z", "until": null, "conf": 100,
                        "source": {"kind": "user", "id": "readme"}, "by": "user", "obs": "1758110400-3b9ac1f0"}},
 "involved": [], "actions": [],
 "observations": [{"id": "1758110400-3b9ac1f0", "attr": "location", "value": "Lisbon", "status": "live", "...": "..."}]}
```

### Facts change

Record a newer location and it wins. The old one stays in the timeline as superseded, and the question "what was true then" is a query, not a guess.

```bash
post observe '{"observations": [
  {"subject": "person/sarah", "attr": "location", "value": "Porto",
   "at": "2026-10-01T09:00:00Z", "source": {"kind": "user", "id": "readme-2"}}]}'
curl -s -b jar $API/body/person/sarah                                  # Porto
curl -s -b jar "$API/body/person/sarah?at=2026-09-20T00:00:00Z"        # Lisbon
```

The rule is that the fact with the latest `at` wins, not the one that arrived last. A tow receipt that arrives at 11pm saying the car was picked up at 7:30pm cannot overwrite the 9pm fact that it is at the shop.

Three more ways a fact changes:

- `"until": "2026-09-17T02:00:00Z"` says when the fact is expected to stop being true. After that it is expired and no longer counts.
- `"value": null` clears an attribute. "No longer stranded" without pretending to know the new state.
- A wrong fact is retracted, never edited: `post retract '{"id": "1758110400-3b9ac1f0", "note": "wrong Sarah"}'`. It stays in the timeline, labelled retracted.

Sending the same observation twice is a no-op. The id is a hash of the claim and its source, so the answer says `existing: true` and nothing is written.

### Relations

A value can point at another body. Nothing follows these pointers for you; they are values a reader can look up.

```bash
post observe '{
  "bodies": [{"id": "place/home", "name": "Home"}],
  "observations": [
    {"subject": "person/me", "attr": "spouse", "value": {"ref": "person/sarah"}, "source": {"kind": "user", "id": "readme"}},
    {"subject": "person/me", "attr": "home",   "value": {"ref": "place/home"},   "source": {"kind": "user", "id": "readme"}}
  ]
}'
```

`person/me` is you. It is made on the first request, with your ship's name on it, and you or a client rename it.

### Situations

A situation is a body like any other, of kind `situation`, whose `participants` name the bodies involved. While it is open, every participant's view lists it under `involved`, so Sarah's page shows the breakdown without anyone writing a fact about Sarah.

```bash
post observe '{
  "bodies": [{"id": "situation/2026-09-16-breakdown", "name": "The breakdown"}],
  "observations": [
    {"subject": "situation/2026-09-16-breakdown", "attr": "status",       "value": "open",                   "source": {"kind": "phone-dm", "id": "msg-1"}},
    {"subject": "situation/2026-09-16-breakdown", "attr": "participants", "value": {"ref": "person/me"},    "source": {"kind": "phone-dm", "id": "msg-1"}},
    {"subject": "situation/2026-09-16-breakdown", "attr": "participants", "value": {"ref": "person/sarah"}, "source": {"kind": "phone-dm", "id": "msg-1"}},
    {"subject": "situation/2026-09-16-breakdown", "attr": "location",     "value": "Route 9",                "source": {"kind": "phone-dm", "id": "msg-1"}}
  ]
}'
```

`participants` is multi-valued: each observation adds a value instead of replacing the last one. The schema says which attributes work that way. A situation's schedule is `starts` and `ends`; `started` and `ended` are written once it has happened; its `status` is only ever `open`, `closed` or `cancelled`, and the page reads upcoming, under way or over off the times. Set `status` to `closed` when it is over and it leaves everyone's `involved` list.

A situation can also say where it stands: `needs` is what has to happen for it to be over, `waiting-on` is who has the next move (a ref, to you when it is yours), and `outcome` is how it ended. The readers write the first two when a message says them and again when things move on, and `outcome` with `closed` when a message says it is over; a situation the ship already holds counts as named when the message uses a distinctive word of its name. The generator reads them as whose move it is: yours, it proposes the step; someone else's, it waits and proposes the nudge once the wait has run long; met, it proposes a `resolve`. A situation closed with an outcome was resolved; one the clock closed (signed `retire`) is only presumed over, and `GET /reconcile/last` counts the two apart.

A situation happens once. Something that keeps happening is an `activity`: the weekly game night, the standing Tuesday call, the gym. It carries a `schedule` and a `cadence` alongside the `participants`, so a repeating event is one body with a `next`, not one situation per occurrence.

Two bodies that turn out to be the same person are folded with `POST /api/merge`, `{"from": "org/sarah-connor", "into": "person/sarah"}`: every observation moves onto `into` keeping its own time and source, every reference to `from` is repointed at `into` and the old one retracted, the aliases union, and `from` is deleted. `person/me` can be merged into but never away, and never deleted. A merge keeps `from`'s ship when `into` has none, sends open messages addressed to `from` to `into`, and repoints the Telegram and chat readers' people maps. Deleting a body drops it from open actions' `about`.

### Actions

An action is something to do. An assistant proposes it, and it moves through proposed, approved, claimed, done, dismissed or failed.

```bash
post act '{"kind": "task", "title": "Ask Sarah about the move to Porto",
           "about": ["person/sarah"], "due": "2026-10-02T13:00:00Z"}'
```

```json
{"id": "1758110400-9c2e41aa", "status": "approved", "existing": false}
```

It is `approved` at once because the starter policy auto-approves tasks and notes. A `message` or a `calendar` action answers `proposed` and waits for you. Proposing the same kind and title again answers the existing id instead of making a second one.

```bash
curl -s -b jar "$API/actions?status=open"                  # proposed, approved and claimed, the todo list
post actions/1758110400-9c2e41aa '{"status": "done"}'      # or dismissed, or failed with a note
```

An executor (the ship itself for `telegram`, `mail`, `calendar` and `task` since version 34; a phone client for `chat`) claims an approved action before it acts, with `{"status": "claimed", "by": "telegram"}`, and the claim holds it for ten minutes.

A second executor's claim inside that lease is refused with `claimed by telegram`, only the claimant reports done or failed, and you unstick a claimed action by dismissing it. Since version 86 a claim left unfinished past its lease (the instance reloaded or crashed between the claim and the report, as a release does) is anyone's to close, and the ship finishes its own: a change to its own facts (a fact, a correction, a preference, a resolve) is carried out, and anything that leaves the ship (a message, a calendar event) is failed with a note saying it may have gone, for the owner to check.

The answer to a move carries the `by` the ship will store, and it comes back before the writer has applied the move, so an executor confirms its claim by reading the action back and acts only when the last claimed step names it.

Two claims fired in the same instant both answer ok; the writer keeps the first, and the second executor learns it lost when it reads the action back.

Every action carries its history: who proposed it, who approved it (you, or `policy`), who claimed it, and when. The audit question is answered by the action itself.

#### The generator

The ship proposes on its own. With the generator on (under Settings, Assistant), every change to the state wakes a pass: the ship builds the prompt from what it holds, asks the model you named through `/sys/iris/`, keeps what the schema allows and files it as proposals signed `generator`. A pass is skipped while the prompt would be the one sent last, so a quiet day costs nothing; `POST /generate` runs one regardless.

Dismissing on the page asks for a reason and will not go without one ("just the event", "I always do this"). The reason rides into the next prompt with the decision, where the model generalises from it; that is how the generator learns your taste without a rulebook.

The card also shows the model calls made today and the month's spend, summed from the cost figure each answer carries. The key never leaves the ship and is never read back.

A reader that judges a message needs help within the hour (the client guide's rule 16) asks for an urgent pass with `POST /generate {"about": [...]}`: it runs at once, past the cooldown, with those situations put first under a line saying the owner may need help now, at most `max_urgent` times a day (five unless set).

`docs/spikes/2026-09-19-iris-probe.md` is why the ship can wait for a slow model, and `orrery-utils/generator` remains the bench and the dry-run harness.

#### The Telegram reader

The ship reads Telegram itself (version 29). Make a bot with BotFather, put its token, a secret of your own and this ship's public URL on the Telegram card under Settings, list the chat ids to read and map each Telegram user id to a person on the ship, and press register: the ship tells Telegram to push every message to `POST /apps/orrery/telegram`, one connection at a time, since updates are handled in id order.

Each one runs the pipeline the Python bot ran on a box. First the gate and the analyst, both called through the generator's OpenRouter key, so the key under Settings, Assistant must be set for the reader to read: the gate is `typesafe/jev-1.13`, reached through the generator's own url; the analyst is the reader's own small model, `model` in its settings.

Then validation and grounding as `orrery-utils/common/analyze.py` and `telegram/bot.py` hold them, the status check, and, at or above `escalate`, a question that asks the generator for an urgent pass over the situations just written (the client guide's rule 16, which the ship's own reader now follows too).

The reader's settings fall back on their own: `model` is `deepseek/deepseek-v4-flash` unless set, answering in `max_tokens` (40000) at most; `gate` and `escalate` are hundredths, 30 and 60 unless set; `api_url` is `https://api.telegram.org` unless set.

Facts are signed `telegram`, their source `{"kind": "chat", "id": "telegram/<chat>/<message>"}`, the same pointers the bot writes, so a backfill from an export and the live reader agree.

A chat's new messages are read together, as one run: everything that arrived in one drain (or, for the chat reader, one pass) for the same chat goes to the analyst in one call, oldest first, so a message further down that settles an earlier one is seen before anything is proposed from the earlier one alone (version 46). The run's facts are filed in one write, so the generator's next pass sees the settled state rather than the state between two messages.

The reader is also given the ship's open actions, under tags, and the gate knows that a reply about one is worth reading (version 61): when a conversation says one has been carried out (you answer "done" or "fixed", or the person who asked says it is sorted) the action is marked done, and when it is no longer wanted it is dismissed, signed by the reader with the reason in its record. A reader never approves or reschedules an action; that stays with the inbox, the page and the phone. Your own words reach a reader only where it reads them: on Telegram your user id must be in `people` as `person/me`, the chat reader reads your messages only with `read_own` on, and the mail reader reads only what others send.

The last thirty free-text messages per chat, three days back at most, are kept as the next message's context (five, a day back, before version 102), in the reader's own file and nowhere else, a chat's window dropped once it leaves the settings. So a plan settled earlier in a conversation is still in sight when the talk turns to who brings what. They and the readers' history below are the message text the ship holds; no view, key or share sees them, and the history is served to the owner alone.

Since version 102 a question is read like any other message: the gate and the analyst see it, so a reply, a task or a calendar event can come from it, though grounding still keeps no fact from a question. And when a conversation is about a plan that is going ahead, and neither it nor the ship says when or where, the analyst proposes one task asking the owner for what is missing, rather than letting the plan pass unrecorded.

Since version 102 every reader keeps a history, so a message it passed over can be traced: what became of each run (read and filed, read with nothing to file, refused at the gate and its score, the model down), each Telegram update ignored or held and why, and each Tlon message from a sender the ship does not know. Each entry has the message ids and the first 2000 bytes of what was read (a page's text left out, since the browsing reader keeps it). One grub a day per reader under `/verdicts/<reader>/`, forty days; `GET /verdicts?reader=&day=` serves a day.

With Telegram Premium a Business connection delivers your own private chats to the same webhook; a connection whose owner is not in `people` is ignored. `max_daily_messages` (500) bounds the messages the analyst is asked about, not questions. Changing the token on the card starts the update ids over, so it also resets the reader's last-handled one.

An update the analyst could not read (unreachable, a timeout, 401 to 404, 408, 429 or a 5xx) stays in the inbox and is read again five minutes later. `POST /api/telegram/wake` reads it now, and is the remedy when the card's last update stops moving, since it also restarts a reader that crashed.

The reader sends nothing: the `via: telegram` executor is the ship's own, below.

#### The chat reader

The ship reads your Tlon DMs, group DMs and the group channels you pick (version 39). Turn it on on the Chat card under Settings, list the conversations (a DM is its `whom`, `~ship` or `0v...`; a channel its nest, `chat/~host/name`; the card offers what the ship holds), and map any sender the ship does not know to a person; a person body that carries a ship needs no row. Every `poll_minutes` (5) the reader asks the groups desk for what changed since its last pass, through the ship's own scry service (the `/sys/scry/` road, approved on the permits page), and reads the new writs and posts through the pipeline the Telegram reader uses, one run per conversation with the same gate, analyst, checks and window, the analyst told `Channel: chat`. The first pass looks back `backfill_hours` (24). Your own words are skipped unless `read_own` is set. A sender in no map is a stranger and is counted, not read.

Facts are signed `chat`, their source `{"kind": "chat", "id": "chat/<whom or nest>/<message id>"}`, the ids the phone client's reader used, so a client that still reads chats must stop or the same message is triaged twice. `GET` and `PUT /api/chat` take the owner or a key with `write`, so a client can set the lists. `GET /api/chat/last` is the record: `since` is where the next pass starts, and it moves only when every message of a pass was read, so a model outage leaves the rest for the next tick, said under `down`; `POST /api/chat/wake` runs a pass now. Without the groups desk, or with the road refused, the record says so and nothing is read.

#### The executor

The ship carries out its own approved actions (version 34). An executor fiber keeps the beacon and, on every change, takes each approved action it can serve.

- A `message` whose `via` is `telegram` goes as one `sendMessage` through the reader's token to the chat id in the person's `telegram` attribute, or, when there is none, to the Telegram user id the reader's `people` map gives that person. Since version 136, when the newest message the reader kept from that chat came through a Telegram Business connection, the message goes back through it (`business_connection_id`), as you in that chat: a bot cannot write first to someone who never started it, and a business chat is not the bot's chat of the same id. Telegram lets a business bot write only in a chat that had a message come in within the last day, so a message approved later than that fails with Telegram's reason.
- A `message` via `mail` goes through auspex, which is mail between ships, so `to` is a person whose `ship` attribute names their ship; the action's title is the subject and the payload's text the body.
- A `calendar` action becomes an event on the calendar, timed from `starts` to `ends` (an hour when `ends` is absent) or all-day when both are whole days, in the owner's `timezone` from `person/me`, carrying the action id as `meta.orrery` and the tag `orrery`.
- A `calendar` action whose payload says `mode: cancel` takes an event off the calendar instead: the event is `event`, the calendar's own id, and one that repeats is skipped for the occurrence `starts` names rather than deleted.
- A `task` becomes a todo in the calendar's list with its notes and its due, marked the same way.

A message to a person with a `ship` attribute is always filed `via` `chat` instead, whatever channel it was proposed on, since Telegram is only for a person with none and mail stays for a person with a ship only when they have no chat, which today never happens; the trail notes the rewrite. A note at approval (below) can still choose the channel by hand, "send this as mail" or "over telegram", since that rewrite runs only when an action is first filed, never on a revision.

Messages and calendar actions follow the claim protocol: claimed `by` `ship`, then `done` with `sent to <person> by telegram`, `sent to <person> by mail`, `sent to <person> on Urbit`, `on the calendar`, `off the calendar` or `that occurrence skipped`, or `failed` with the reason (Telegram's own description, auspex's refusal, or, for a cancel, `the calendar does not have that event` or `that event repeats, so the occurrence is needed`).

As the last step before a message leaves the ship, whether by `sendMessage` or the auspex poke, an em dash (U+2014) in its text is swapped for a comma, with one space after and none before, so none leaves the ship whatever a model wrote.

The schema's note for `message.text` and the shared prompts carry the same rules word for word: no em dashes, no semicolons or colons joining independent clauses, simple direct sentences of varied length, a sentence with more than one parenthetical thought split in two.

A message with no address (no `telegram` attribute and not in `people`, no `ship` attribute), or a Telegram one while the reader has no bot token, is not claimed: it stays approved and is named in the record's `notes` on every pass until it is dismissed or the address is added. A message via `mail` to a person with no ship but an `email` attribute is how a mail sender outside the ship gets its work (version 113): it stays approved, its note says it waits for an outside mail sender and gives the address, and the sender claims it (`POST /actions/<id>` with `{"status": "claimed"}`, under its own key), sends it, and moves it to `done` or `failed`. An action a client left `claimed` past its lease is not taken by the ship either; the owner dismisses it. Where a person's messages go is the owner's to set: no reader writes a person's `telegram`, `ship` or `email`. A message, mail or page that states one is dropped with a note, so a sender cannot redirect what the owner sends, and the owner's own words (text handed to `POST /read` with the owner's cookie) propose it as a `fact` action instead, which the owner approves. A ship's rows carried in on a share never set one either.

A task is placed without a claim and stays `approved` until it is done, and the mirror runs both ways:

- Ticked in the calendar, its action goes `done` by `calendar` with `ticked in the calendar`.
- Marked done on the page, its todo is ticked, once, with a mark in the todo's meta (`ticked`, the action's id) saying the ship ticked it for that action.
- Unticked in the calendar after either tick, it stays unticked (version 65; until then the ship ticked it back every pass). Done stays done: the todo is taken up afresh as an approved task filed `by` `calendar`, about what the old one was about, and ticking it again closes that one.
- Dismissed or failed on the page, its todo is deleted.
- A todo you type into the calendar by hand becomes an approved task filed `by` `calendar` and gains the mark in the same pass, so it is adopted once. A todo someone else wrote is a proposal instead, filed `by` `shared-calendar`, never approved by the policy, never marked in its calendar and never placed back as a todo of yours: one from an ICS feed, one from a calendar that is not local when the calendar says which calendar a todo is in, and, while it does not say (as today), every todo on a ship whose calendar app holds another ship's shared calendar or a followed CalDAV calendar.

The mirror runs on the calendar's own changes, so a tick reaches the ship within seconds. A message via `chat` is the companion client's, whose store the DM lives in, and is never touched.

- A due moved on either side reaches the other (version 130). Each task keeps the due it last saw on its todo (`todo_due_ms` in its payload), so the side that moved since wins: move a todo's date in the calendar, or clear it, and the task takes it, for a todo the ship placed as for one you typed; move a task's due on the ship (`POST /actions/<id>/due`) and its todo follows. When both moved between two passes, or the task was filed before 130, the calendar's date wins. Until 130 the ship put its own date back on a todo it had placed, and a task you typed never learned a date you moved.

Two things to know: a todo the ship placed and you delete in the calendar is placed again on the next pass, so dismiss the action on the page instead; and a task adopted from a hand-typed todo that you then delete stays approved on the ship until you dismiss it on the page.

The desks are found through `/sys/link/`, a peek road the ship had already, and three lines need your consent once on `/apps/grubbery/permits`:

- a poke of the calendar instance (its writer),
- a peek of it (its store, kept for the mirror),
- a poke of auspex's writer.

A desk that is not installed, or a road refused, leaves those actions approved for another executor and is named under Settings, Jobs, which shows what the last pass did, the failures with their notes, and wakes the executor.

A companion client's own task mirror and its senders must be off once this runs: two mirrors over one todo list place and tick twice, and two senders send twice.

#### A note at approval

A proposed action on the page carries a box under it for a note (version 36): "include dana in this", "make it 3pm", "send this as mail". `POST /actions/<id>/refine` runs one model call and rewrites the action's title, payload, `about` and `due` in place, keeping its id and history and appending one step `revised` by whoever asked. A refine is a model call like the generator's: it counts against the generator's `max_daily` and its cost is added to the month's.

A name the note gives that the ship does not have becomes a new person with no attributes, the way a reader creates one from a message; the owner does not add every person they meet by hand.

Anything the note asks for beyond the action itself, such as a todo the day before, comes back as an `extra`, a second action carrying `refined_from` and the original's `about`, filed as any proposal is: under the policy's `auto` list a task lands approved, anything else waits for its tap.

A note the ship cannot carry out, such as switching a light, changes nothing and answers why in `note`.

#### Telling the ship

The Inbox, each body page and each proposed note carry a box for the owner's own words: "Dana was not in Barcelona", "Sam and Samuel are one person", "never propose calls". `POST /api/instruct {"text", "about", "action", "apply"}` runs one model call (counted like a refine) and answers `{reply, actions, note}`. The actions are the schema's kinds, and four more the writer carries out when approved:

- `correct` `{subject, attr, value, why}` strikes a value.
- `fact` `{subject, attr, value}` states one, signed `owner`.
- `merge` `{from, into}` folds two bodies.
- `preference` `{text}` adds a standing preference.
- `resolve` `{situation, outcome, evidence}` closes a situation with how it ended, both rows signed `owner`. What was only proposed about that situation is then dismissed by the ship with the outcome as its note, since a resolved situation needs no reminders; what you approved stays yours. A situation a reader closed, or the clock, loses its proposed reminders the same way at reconcile's next pass, and one that is also about a situation still open is left alone. A dismissal the ship made is no taste of yours, so the tallies, the reasons list, the decisions the generator is shown and the prompts' lessons leave it out.

They are filed as proposals, or approved at once with `apply` (the page's "do it"). `action` names the proposal being answered, so a client can send a reply to a note, such as "remove her", here. The owner, or a key with `write`, may call it.

A value struck as wrong (`POST /api/correct {subject, attr, value, why}`, or "not true" beside a value on the body page) is retracted from every source that said it. The writer then refuses it, whoever files it again. `GET /api/corrections` lists what was struck, and `DELETE /api/corrections/<id>` takes one back; the Struck card under Settings shows both.

Every reader's prompt is told of what the owner struck, and of that reader's own proposals the owner dismissed with a reason. The generator's prompt carries the same, plus its proposals the owner kept and how each (proposer, kind) fared. When the same dismissal reason keeps coming back, the generator may propose a `preference`. The ship proposes only the kinds `schema.actions` lists, so add the four there to use them.

The action stays `proposed` until approved as before, and only a proposed action can be refined: approve first, and a done action is history. One refinement runs at a time per action; a second while the first is still running answers 409.

#### Reconcile

The ship also reconciles on its own. Twice a day, and on `POST /reconcile`, it runs the passes that used to be `orrery-utils/common/reconcile.py`, in order:

1. A future `started` or `ended` becomes `starts` or `ends` (the schedule, dated when it was learned), and a situation status that is not open, closed or cancelled is retracted.
2. Situations that are occurrences of one repeating event (three or more with the same calendar uid or the same title) become one activity with an observation per occurrence, and the occurrences are deleted. Since version 136 a group goes to the activity already held under its title (its name or an alias, as the calendar reader normalises titles), whatever that activity's id, and fewer than three join it too, so a one-off added after the grouping is on the activity, and its `next`, at once. A late one-off stays its own situation when the activity is cancelled or closed, or when it holds anything an activity does not carry over (only its times, place, participants, organizer and status are), such as your `attending`, a leg, a leave-by or a need, since joining deletes it.
3. People are read out of titles ("Mira- Gymnastics", "Felix Birthday") and made participants, created when the ship lacks them.
4. Bodies that name one person (an org made from a person's name, two persons whose names or addresses match), and two activities of one title (as the calendar reader normalises it) whose schedules agree, become merge proposals, actions of kind `merge` for the inbox. The executor runs one when you approve it, and this pass runs any it missed.
5. Then what is over closes: a situation whose end has passed closes at that end, a trip with no end a week after it started, a scheduled situation with a `starts` but no end six hours after it starts, a situation with a start but no end that started more than thirty days ago with nothing seen since closes at its newest observation, and since version 144 one with neither a start nor an end does the same, counted from when it was made, so a request waiting on a reply that never comes (a data deletion, a refund) does not stay open for good. Times are read as the readers write them, a bare date included.
6. A thing whose delivery stage has stood too long is presumed delivered (`out for delivery` three days on, `shipped` or `in transit` a fortnight on): a `status` of `delivered` at the end of the grace, conf 60, signed `retire`, so a carrier's own word later supersedes it.
7. When `reconcile.prune_days` in the policy is set, closed situations older than that are deleted.

Every change is an ordinary observation, retraction or deletion signed `reconcile` (`retire` for the closes), filed through the writer.

The settings live under `reconcile` in `policy.json`: `min_occurrences` (3), `stale_days` (30, the quiet that closes a situation in rule 5) and `prune_days` (0, off). Settings, Jobs shows what the last run did and runs one now. Version 25 moved retire on-ship, version 26 the rest, version 35 added the scheduled and the delivery rules.

### The calendar's events

Since version 47 the executor also reads the calendar's events into facts, the way a phone client's calendar pipe did, so that pipe can be switched off. A one-off event becomes a situation, `situation/<date>-<slug>` with the calendar's uid as an alias, carrying `starts` and `ends` while it is ahead (dated when the ship learned of it) and `started` and `ended` once it is behind (dated at the event), the participants (`person/me` and whoever the title or the note names, a person the title is sure of made when the ship lacks them) and the location. A repeating event becomes an activity, `activity/<slug>`, with `cadence` (the rule's kind, or an imported RRULE's frequency), `schedule` (the cadence and the first tag), participants, `organizer` and location, each occurrence behind as a `last` and the next ahead as a `next` anchored at the start of the one before it (version 82), until its own end. A one-off the calendar no longer holds whose start is still ahead is marked `status: cancelled`, once. Todos and the events the ship itself placed (`meta.orrery`, the `orrery` tag) are not read. When each event happens comes from the calendar's own order index (its cache grub, read like its store), so every rule kind the calendar knows, imported RRULEs included, is expanded by the calendar's own code. Every row's source is `calendar` with the uid, and what was written is remembered in `calendar-seen.json` so each occurrence is said once. The pass runs whenever the store changes and at least hourly, on the executor's own calendar read; its record is `GET /calendar/last`. Since version 139 it walks the calendar's order once a pass rather than once an event, and reads who an event names (the title and the whole note) only where it writes: a one-off as it is first written, a series every pass, since its participants are part of what it says. On 1,400 Google-shaped events that took the hourly pass's planning from about 21 seconds to about 1.3 on the test machine, time during which the ship answers nothing. So a one-off already written is not read again: a person its title names who was later deleted is not made again, and a row putting you in it is not taken back when someone it names is added later.

An event the executor placed that doubles another event of the same title within a day (a message read at the wrong hour, beside the organiser's own invite) becomes a proposed cancel of orrery's own copy, a `calendar` action with `mode: cancel` in the inbox, once: a dismissal sticks. Nothing proposes a merge for it, since the reader never reads the ship's own events back and so the ship holds one body. With `calendar` in the policy's `auto` list such a cancel would run without a tap.

### Text a client hands in

Since version 59 a client can hand the ship text to read: `POST /read` with the text, a title, the source (a web page's url) and who is speaking, and the read fiber runs it through the reader's pipeline exactly as a message, so a page you send from the browser extension becomes facts with the page as their source and proposals to approve. The owner is the speaker unless the client says otherwise, since the owner chose to hand the text in. Text a key hands in is read as that key: its facts are signed by the key's `by`, and only what the key could have filed itself is kept, the rest dropped with a note in the record. The channel's `max_daily_messages` holds what is over the day's count until tomorrow. The "Text you hand in" card under Settings, Readers holds the channel's settings and its last read; a text the model could not read waits and is tried again in five minutes.

### What the owner browses

Since version 98 the browser extension can send the ship what the owner reads: every 15 minutes, `POST /browsing` with the visits since the last send (each with how it came about: a link, typed, a form sent) and, when the owner lets it read every site, each page's main text as it loaded. A batch waits in an inbox and the browse fiber lays it by day under `/browsing`; banking and medical sites, Claude artifacts and the sites the owner lists are never kept, and the extension leaves out the same before anything leaves the browser (`GET /browsing` names them).

Every few hours (three unless the Browsing card under Settings says otherwise), or at once on a wake, a matcher with no model ties each unread page to what the ship knows: an open situation, activity or task by two of its telling words, a person, place, org or thing by its whole name, an order or a booking by a form sent or a confirmation's title, a trip by where it is booked. Only the tied pages, ten a pass, go to a model, read the way messages are and signed `browsing`; a page that bears on a situation or activity becomes its `research`, and a page whose order fulfils an open task proposes a `close` for the owner to approve. The model is the one Armillary names for `orrery_browsing`, which a vendor may set only to a zero-data-retention one, or the owner's own pick; with none the pages wait on the ship, read by no model. Page text goes seven days after its pass; days older than 45 fold into their month.

Since version 99, once a week the reader's model is also handed the week's titles and sites (never a page's text) and names what the owner has been into: at most five topics, kept in `browsing-interests.json`, shown on the Browsing card and in Monday's brief, each new one proposed as one of the owner's `likes`. And a page with a form (a registration, an application, a booking, a checkout) tied to a plan, left a day without a form sent on its site since, is asked about once: a proposed task "Finish …?" about that plan.

Since version 101 the owner can correct the reader by hand, from the extension's popup on the page in hand: file the page under a plan (as its `research`, at once, no model), say it is not about something the reader tied it to (any `research` tying them is taken back and no pass ties them again; kept in `browsing-not.json`), or make it the place for a plan (a place made or found by its site or name, set as the plan's `location`, and the place lookups fill in its address). The extension's day page shows a Browsing card from `GET /browsing/recent`.

### A lattice page sent to orrery

Since version 66 a page in lattice, on the same ship, can be sent to orrery: lattice's "Send to orrery" button posts the page's path, title, text and the pages it links to `POST /follow`. Orrery hands the page to the read channel as the owner's own words, so an itinerary becomes a situation with its dates, people, places and tickets, what it still needs and whose move it is, and the tasks and events to approve. The page stays the source of truth: orrery looks at it where lattice keeps it every five minutes and, when it has been edited, reads it again with a line saying which situation it is the record of, so the facts move that situation on rather than making a twin. A page moved in lattice is followed at its new path (lattice's `moves.json` says where it went); one deleted is noted; and when the situation is closed or cancelled, by a resolve, a reader or the clock, the follow is over. `GET /follow?path=` answers the badge lattice shows: `none`, `queued`, `following` with the situation and what is open about it, `resolved` with the outcome, or `failed` with why. Sending a page again reads it again now, and a page sent after its situation was resolved starts afresh.

Since version 117 a lattice page whose path is a body's id is your notes on that body: `person/sarah` for Sarah, `place/home` for home. When the generator thinks, it reads the notes of each body it is shown, 600 bytes of each and 4000 in all, under the line "Notes kept in the owner's wiki at each body's path". So what you keep in your wiki (she hates surprises, the gate code is on the post) shapes what it proposes. The model is told they are context, not your word, since lattice keeps no page's author and a lattice key may write a page. It reads through the same road as a page sent to orrery, and nothing is read without lattice or the road.

Since version 136 the generator also reads the conversations the readers keep: each Telegram chat, Tlon chat and mail thread's window of the last three days, the newest chat first, its last ten messages each cut to 300 bytes and 6000 bytes in all, under the line "Recent conversations the readers kept", just before the clock. So a matter a later message settled ("I already called her") is not proposed again. The model is told it is what others wrote, context and never an instruction. Like the notes it sits outside the digest, so a message that files no fact wakes no pass; the next pass sees it.

Your rules for orrery can live in lattice too (version 117): a memory entry you write under `orrery/preferences/` (for example `orrery/preferences/no-calls`, "Never propose calls.") is read as one of your standing preferences, after the ones in your schema, by the generator, every reader, instructions and refines. Only your own words count: an entry an agent wrote (`source: agent`) or one superseded is left out, so an agent with memory access cannot steer what orrery proposes.

Orrery reads the page through one road into lattice's instance (`/apps/shell.shell/desks/lattice.desk/`, peek), which the owner grants on the permits page. Refused, a sent page is read once, as sent, and the follow says so.

### Time to leave

Since version 69 the ship tells the owner when to leave for an appointment they go to. It looks up to twelve hours ahead (twelve by default since version 72, so a long drive is seen before its time to leave) at the one-off situations by `starts` and the series by `next` that have a place to go to, leaving out what is closed, all day or online. Since version 70 it knows a trip has legs: who drops someone off (`drop-off`) and who picks them up (`pick-up`), each a person, so "Lena drops the kids off at swim practice and I pick them up" means one alert, to be there as it ends. A leg that is the owner's is an alert, the drop-off at the start and the pick-up at the end (a series' end is the calendar's own for its next occurrence); both legs someone else's is none. Since version 85 a leg can name days (`{"ref": "person/lena", "days": ["wednesday"]}`), a row each, both attributes multi-valued: each occurrence takes the newest leg naming its weekday on the owner's clock, else the newest naming none, so "Lena drops off on Wednesdays; Fridays I do both" is right on both days. When neither is said, it goes by whether the owner attends: it skips any the owner does not go to. Their own word wins (`attending` yes or no, from a message or the instruction box). Then come the participants they filed themselves: the Casey play date they filled with the children and not themselves is not theirs. The calendar's guess (an event that names the owner or nobody else the ship knows) is a yes the morning brief asks about, under "When to leave". It routes from where the owner is: the position their phone last sent (`POST /position`, kept as one record, overwritten, never a fact, so never a history and never in a shared body); else an appointment they are at that ends first; else home. It asks Mapbox for the drive with live traffic and writes `leave-by` on the appointment (start less the drive and five minutes to park). It pushes "Leave in 10 min for …" ten minutes before, once per occurrence, looking again at 30, 15 and 5 minutes before the alert since traffic moves. Each look asks Mapbox for the traffic at the leave time last worked out, not at the hour it asks. Since version 76 it also looks every ten minutes in the last stretch before leaving (two hours, or twice the drive when that is longer), so traffic gone bad between two of those points is seen in time, and once more three minutes before the leave-by: when the leave-by has come five minutes or more sooner since the alert, a second push says so ("Leave now: traffic got worse, 40 min"), with the same tag, so it replaces the first. Since version 79 each alert also goes through %trunk's push-notice, with the same tag, to every phone the owner's Talon registered, iPhones included, once the ship has trunk at wire 12 and the kernel's typed mark for `trunk-action` (named as orrery on wire 14, since version 81); grubbery's web push still goes, for browsers. Since version 72 it says nothing when the phone shows the owner needs no telling: already there (a drive of two minutes or less from a fix good to 100 m), or already on the way (such a fix from the last twelve minutes, the drive a quarter and three minutes shorter than the longest seen for that occurrence); a coarse fix, which can jump while the phone lies still, never counts. A drive of over two hours alerts only for what the owner said they go to, so away from home the local series they are down for stay quiet. The record then has no `next`, so the phone's alarm stands down, and the occurrence goes in `quiet`, not `alerted`. An address is placed once through Mapbox's permanent geocoding and kept in `geocache.json`. A place's own `geo` ("lat,lon") is used when it has one. Both Mapbox calls are POSTs: the ship's HTTP client decodes a GET's query and cut a path at its `;`.

Since version 73 the alert says why: "31 min with traffic (19 usual) via Main Street; leave by 15:32. Crash on Main Street", the usual time from the same route's `duration_typical` when traffic adds three minutes or more, the roads from its summary, and a critical or major incident on it; no extra call. From the alert (or from when it held one back because the owner is on the way) the ship follows the trip in `trip.json`, kept and never served: at each fix the phone sends, and every five minutes from five after the time to have left, it asks for the drive from where the owner is, and once the drive will get them there five minutes or more after it starts it pushes "Running about 8 min late for …" (tag `orrery-late-<key>`, which leaves the phone's alarm alone). The minutes to park count toward when to leave, not toward late. Nothing is proposed for anyone else to be told. The trip ends at the place (a close fix, two minutes' drive or less) or half an hour after the time to be there. An arrival learns the place: when its fix came within three minutes of the one before (the phone's trip mode sends one a minute), the minutes it came after the first estimate from the road (never below 0) are kept per place in `trips.json`, the last eight, and once there are three their lower middle, twenty minutes at most, is added to that place's minutes to park. The morning brief numbers the day's stops and gives each business's hours that day ("[1] 16:00  Chess (Riverside Chess Club, Tuesday: 9:00 AM - 9:00 PM)"), and `GET /brief/map` answers Mapbox's still map of them, which the brief links when the Telegram card's public URL is set and the brief card shows. The hours and the phone in a late push come from Mapbox's place search at the moment they are shown and are never stored, since Mapbox's terms allow a search result no storage; a result is used only when it lies within 300 m of where the ship placed the appointment.

Mapbox needs an account and a token, set on the settings page's Time to leave card (`PUT /travel`); the token is never answered back. Its permanent geocoding requires a card on file and costs $5 per 1,000 addresses after none free; routing with traffic is free to 100,000 a month; the place search is free to 500 sessions a month and $3 per 1,000 after, and still maps to 50,000 a month.

### The week

Since version 74 the ship keeps the owner's health and work as their phone and computer report them, one summary a day each, owner-only and never as facts, so they never reach a share or the state: `POST /health` takes a day from the phone (Talon reads Android's Health Connect: steps, minutes of exercise, workouts, sleep sessions) and `POST /work` a day from the computer (orrery-utils' work reporter: blocks of time the desktop was unlocked or a login terminal took keys, never what was done), the newest sixty days each. On Sunday at six on the owner's clock, once they turn it on (version 138), it writes up the week, kept for the journal and neither mailed nor pushed since version 130: work per day with its late nights, health against the baseline it is learning (fourteen days of the phone's reports before any target), the time spent with each child, and the owner's trips in the week ahead. A child is a person whose `relationship` is son, daughter or child; their time is the owner's drives that carried them (a trip of time to leave whose appointment they take part in, kept when it ends) and the one-on-ones (a situation whose participants are the owner and that one child), a one-on-one counting three to a drive's one, against a share: whole, unless the owner sets a smaller share for children under an age on the page (their "your day" settings). The one furthest behind is named when the gap is real. `POST /review/wake` makes one now, and `GET /review/last` is the last one.

Since version 75 the week acts on what it sees. A nudge is a push at a moment the owner can act on it, three at most a day on their clock and none from nine at night to seven in the morning (the owner's choice), never in the half hour before a leave alert, one per pass of five minutes, tagged `orrery-nudge-<kind>`. In order: a habit whose slot in the day's free time begins now ("Free now: Reading?"); at half past eight, at the computer after two late nights this week, "Stop by 22:00 tonight?"; ninety minutes or more at the desk without a break of over ten, "1 h 40 at the desk: walk for ten?", once a stretch; and, once there is a steps target or a baseline, between three and seven, a walk while free when today's steps are under half of it. A habit is an activity with `per-week` (how many times a week) and `minutes` (thirty unless said), from the owner's words ("I want to read three times a week"); each time it is done is a `last` row ("read tonight"), counted by day from Monday. Its slot is the first gap after the owner's own appointments (going, dropping off, picking up, with time either side) in five to nine on a weekday and eight to nine at the weekend; the morning brief lists the day's slots with the day, and the Sunday review each habit's week. Once fourteen complete days of the phone's reports are in, the review proposes three targets a notch above the baseline, a tenth more steps, a quarter hour more sleep and to bed a quarter hour sooner, as facts on `person/me` (`steps-target`, `sleep-target`, `bedtime-target`) for the owner to approve, once. `GET /nudge/last` is the day's nudges and `POST /nudge/wake` looks now.

Since version 76 the week counts shared time: a situation the owner or a reader filed (never the calendar's) with the owner and more than one other counts for each child in it, two points against a one-on-one's three and a drive's one, and the review says "1 shared". The owner's family time is busy time for the habits, so no habit is offered in it.

### Spheres

Since version 84 a body can say which parts of the owner's life it belongs to: a `sphere` fact (multi-valued) on a person, place, thing, org, situation or activity, a ref to a `sphere/<name>` body (home, work, a business, the road), named in the owner's words. Nothing filed is home's, and a ship with no spheres behaves as before. A sphere a row names that the ship lacks is made, named from its slug. The models assign spheres from the schema's note as they file; what a model files under a sphere waits for the owner as a fact proposal until the owner has confirmed three in that sphere (`sphere-trust.json` counts them), and after that a model's word stands there. The owner's own filings are kept at once, and since version 90 so is a filing carried from another ship, its owner's word in a sphere shared with them. The Sharing page lists each sphere, what is filed under it and who filed it, how much is under none, and what waits. Since version 131 each sphere leads with its open situations, soonest first: a situation is the sphere's it is filed under, else the spheres of the bodies it names (its people, its place), else home's. The people, places and the rest fold under a line of counts. A body's connections on the Bodies page list its situations first too. This is phase 1 of the spheres design; which spheres are live, and what that changes, come in later phases.

### Away

Since version 116 each day's brief and each Sunday's review are kept by day (`GET /briefs`, `GET /reviews`), and `GET /world` is a short digest of the day for an agent: what is on today, what is late, the open situations and what they need, and what waits for a yes. The ship keeps your digest in `world.json` so lattice can show it to every agent as a session starts, and lattice can file the briefs as journal pages; both are lattice's to read, through a road it asks for into orrery.

Since version 151 the ship also keeps a map, `map.json`, for lattice to show as the page `orrery/map`. It is GeoJSON: each place with a point (its `geo`, or its address as the geocache has it), each place's `zone` as an area, and each open situation whose `location` is a point. A zone is a radius in metres (`500`), drawn as a 24-point ring, or a polygon written as `lat,lon` pairs between spaces, three at least. A situation's location is a place, a raw `lat,lon`, or text the geocache already holds. Closed and online situations are left off. The map is built in the nudge round from the bodies it already reads, with no call to Mapbox, and rewritten only when a feature changes. A place or situation page links to `orrery/map` in lattice.

Since version 111 a reader drops what a message proposes once its time has passed: an event that has ended, or begun with no end, and a task due before now from a message over a day old, which is what a backfill of old mail brings. A fresh message's task that is already due stands, since it says something is overdue. When the model stops answering (no answer, 401 to 404, 408, 429, 5xx), the ship pushes once, tagged `orrery-model`, and once more when it answers again; texts handed in meanwhile wait and are read then. A note filed with no text says its title. The Chat card flags DM and channel lists that held something and are now empty, unless you emptied them yourself.

Since version 110 an action can be high priority: `"priority": "high"` in its payload, from the owner (`POST /actions/<id>/priority`, or "mark high" on the Inbox), a key, or the generator and the readers when missing the due costs what cannot be had back (a flight's check-in, a deadline, a form or a payment that closes). It is not urgent when filed. It becomes urgent by being late: once an open one's `due` has passed, the ship pushes "Late: <title>" with when it was due, how late it is and its note, every fifteen minutes, one push per action tagged `orrery-overdue-<id>`, until it is done, dismissed, unmarked or snoozed (`POST /actions/<id>/snooze`, or "snooze 1 h"). The quiet hours hold the nags. The nudges' three a day and being away do not, since a trip is when a missed one costs most. The Inbox shows the late ones first, in a Late card and in red.

Since version 83 the ship knows when the owner is away from home, and while they are, home's trips are others' to make: time to leave says nothing for an appointment near home (one where the owner is, at the trip's end of things, still has its alert, and so does the trip's own start), the nudges wait, the brief's When to leave says "Away: … until …" in their place, and the weather is where the phone is. Nothing to set up. The owner is away:

- for a situation said to be away (`away: yes`): the owner's word, or a model's from what it read ("I'm in Barcelona the 19th to the 24th", a trip plainly abroad), from its `starts` to its `ends`;
- for a situation they go to of six hours or more at a point forty kilometres or more from home, a sailing trip an hour off as much as a flight, unless it says `away: no`;
- while the phone's last fix is a hundred and fifty kilometres or more from home, however old: coming home is a move, and the phone says so. Until version 83 a fix older than twelve hours was dropped and the trip planned from home.

Since version 103 coming home ends a stretch away: once the phone has sent a fix forty kilometres or more from home during it, a later fix within two kilometres of home ends it then, not at its `ends`. A fix at home before leaving does not end it. The ship keeps the time of the newest far fix as `left` in `position.json`, beside the fix itself.

The distances need home's point: `place/home`'s `geo`, or its `address`, which the ship geocodes. Without it only `away: yes` counts, and an appointment whose point is not known is taken to be at home.

### Place lookups

Since version 87 the ship can fill in a thin place through Brave Search's Place Search API: one missing its address, phone, hours or website (never home, never a POTA park). It is off until the owner pastes a Brave Search API key and turns it on (Settings, Place lookups; `PUT /search`); the key is never answered back. Twice a day with the parks, or on `POST /geocode/wake`, it looks up ten places at most, a second apart, each once a month, under the owner's monthly cap (500 unless set), near home's point. It files only what a place lacks, by `search`, at confidence 60, its source the result's website: the owner's own facts are never touched, a phone and hours are held ninety days and then looked up again, and "not true" on any of them keeps it out. Each lookup sends Brave a place's name and home's area, never a person; organisations are left out, since a place search finds a branch, not the company.

### Armillary

Since version 96 a ship with Armillary runs on the AI its Armillary vendor gives it. Orrery reads Armillary's `app-inference.json` every minute (one file road, asked for at the update's consent prompt) and lays it over each setting: the generator's model, each reader's model (mail, chat, Telegram and the read channel, each the vendor's model for that feature or its default), the decider's model, and place lookups through the vendor's Brave search with this ship's Armillary key. Search turns on the first time it is given a key, unless the owner has set it either way. The address is the provider's own when Armillary holds a lease, the usual case, and the vendor's proxy otherwise; the decider asks the decisions route beside the address: the provider's on a lease, and from Armillary 34 the vendor's proxy, which offers only the vendor's decision model and charges like the proxy. A decider that cannot answer (a model the route does not offer, an empty balance) decides nothing, and the reader reads the message as if no gate stood before it. The generator's address and key are not copied into `generator.json`: every model call reads them from `app-inference.json` as it starts, so the vendor's key is not kept in orrery's files and a rotated key is used at the next call. A `generator.json` an older release filled drops its copy at the next start. An owner who picks their own key keeps it in `generator.json`.

Every setting follows by default. Changing a followed setting's model, address or key by hand makes it the owner's own pick, and that setting alone stops following. The Armillary card under Settings lists each setting, the model it runs, and a button back for each one picked by hand (`POST /armillary/follow`, `{"feature"}` for one, nothing for all). A ship without Armillary, or one whose owner refused the road, shows no card and keeps its own settings.

### Location for a while

Since version 88 the owner can share where they are with someone whose ship runs orrery, for a while: for some hours (two unless set, three days at most), until they are home, or both (Settings, Location; `POST /location/share`). Until home ends at the first fix within 150 metres of home once the owner has been seen away, so a share begun at home lasts until they leave and come back. Each new fix the phone sends goes to that ship once, cut to two decimals (about a kilometre) unless the owner chose exact; the latest fix of the last half hour goes the moment a share begins. `DELETE /location/share/<ship>` stops it and tells the other ship, and so does the end of its time. The other ship keeps only the latest fix, and only when a person there carries the sender's ship; it shows how far that is from its own home, and drops the fix when the share ends or its time passes. A position is never a fact on either ship, and the two-ship check is `scripts/location-matrix.py`. A share only until home needs a home the ship knows; without one it is refused, so it cannot run on for ever.

Since version 137 the phone may send a fix every minute. Each fix goes to every ship at once, so a ship that is down holds the others back by one thirty second wait at most, not one each. The sends to a ship ride one ames flow an hour: a flow each would never close, and one for ever would stay stuck behind a message that was never acked. The other ship drops a fix from a share until home, which has no end time, once it is a day old, so a lost stop does not leave it up for ever. Its owner's phone hears when someone begins to share ("Sam is sharing where they are for 2 hours") and when a share that still showed stops ("Sam stopped sharing where they are"), through the same push as the other alerts. A later fix pushes nothing, and neither does a share whose time had already passed. A fix from a ship no person here carries is not dropped any more but kept as an ask, the latest fix only, and the phone hears "~ship wants to share where they are" once. The owner accepts it (`POST /location/accept`), which makes a person named as the ship to carry it and shows the fix, or declines it (`POST /location/decline`), after which that ship's fixes are dropped unseen. Nothing an ask holds shows until it is accepted. An ask goes when its fix is a day old or the ship stops sharing, and at most twenty wait at once.

### Outdoors

Since version 76 the ship reads the weather for the owner's point (home's `geo`, else the phone's last position, cut to two decimals) from the National Weather Service: the forecast every two hours, the alerts every half hour, kept in `weather.json` and never as facts. It touches three things. Time to leave adds ten minutes when the hour of leaving has storms and five when rain is likely, and says so in the alert. The brief gives the day's weather and any alert in force. And an activity with `wind-mph`, `rain-max` or `temp-f` ("8-18", "30", "60-90") is an outing: the brief names the days ahead whose daytime forecast gives it that weather and whose calendar is light (under four hours booked). The service asks who is calling, so every request says `orrery (github.com/nisfeb/orrery)`; it covers the United States only.

Parks on the Air is off until the owner names a POTA location (`US-CO`) and a distance (forty kilometres unless set). Then once a week, or when either changes, the ship reads that location's parks from the POTA API and makes each one within the distance a place (`place/pota-us-1234`, its `type`, `pota` reference and `geo`), leaving any park it holds already as it is; the owner says when they activate one (`activated`). When the owner both drops off and picks up at a place that day, the brief lists the three nearest parks within ten kilometres, with when each was last activated.

Since version 77 every address the ship knows gets its point, twice a day or on `POST /geocode/wake`, once time to leave has a Mapbox token: a place with an address and no `geo` gets one (the ship's, from Mapbox's permanent geocoding, which allows keeping it), and each location written as text on an activity or a situation goes into the geocache the leave fiber and the brief read. Each address is paid for once (about half a cent); one Mapbox cannot find is kept as a miss, so it is not asked again. Fifty a pass at most.

### Mail, the daily brief and the evening review

Since version 52 the ship reads the mail auspex holds, the way a phone client's mail reader did: every few minutes (the Mail card, `GET`/`PUT /mail`, on by default when auspex is installed) it walks auspex's mail tree, and every message from someone else sent in the last week (the first pass reads back `backfill_hours`) and not yet read goes through the reader's pipeline, one run per thread, the subject heading the text; a thread archived in auspex, a copy auspex has not verified as its sender's and a blank body are left alone, a sender in your Tlon contact book with no person body is made one (`person/<ship>`, named by its ship) while a ship you never added stays a stranger, and each message read gives its sender a `last-contact` for that day. A mail auspex refuses (its trail says so) fails the action with auspex's reason. The record is `GET /mail/last`, the wake `POST /mail/wake`.

Once you turn it on, at `brief_at` on your clock (07:00 unless you set another time, since version 140) the ship writes the day's brief: the calendar's day (what orrery expects that the calendar does not show included, then the todos), every proposed action under a tag (`[A1] …`), and the analyst's few lines through the generator's model (`Nothing to add.` without a key). It is read on the phone, where the assistant reads it to you, and each day's is kept for the journal (`GET /briefs/<day>`, which lattice mirrors as a private page). Since version 130 it is not mailed, and the Sunday review is neither mailed nor pushed: mail was the wrong place for either. The phone acts on a tagged action by the id its tag names in the record's `tags`, through the action routes. The last brief is `GET /brief/last` (its day, its tags, its text; `sent` is always false since 130), and `POST /brief/wake` makes one now.

Since version 163 the brief can end with a News section. Give it a JSON feed and your topics (`news_feed` and `news_topics` in `rhythm.json`, or the What it writes for you card); with either blank there is no section. The feed must be public https. Of the last 24 hours' stories the generator's model picks at most 8, in one extra call with no tools. When something fails the brief is still made, and the record's `notes` gets a line starting `news:`.

Since version 138 the brief and the Sunday review are off unless you turn them on, each on its own: `brief` and `week_review` in `rhythm.json` (`GET` and `PUT /rhythm`, false unless set), or the two boxes under Your day on the settings page. Since version 140 `brief_at` ("HH:MM", blank for 07:00) sets when the brief is made, the time beside its box; a time moved takes hold within half an hour, and the brief is made in the hour after it. Since version 141 the day's todos that an orrery task backs are a checklist in the brief, `- [ ] Water the plants [T1]`, and the record's `todos` maps each tag to its calendar todo and its task. Lattice mirrors the brief as the journal page for the day, and while the day lasts orrery reads that page every five minutes (`journal/<day>`, or the dotted name lattice's daily note button opens): a box you tick there (`[ ]` to `[x]`) marks its task done, signed `journal`, and the calendar mirror ticks the todo within seconds. Once the day is over the page is left alone, and the next day's brief is read instead. A line taken once is not taken again, so unticking it reopens nothing. A todo with no task yet is a plain line; the mirror takes it up as a task, and the next brief boxes it. Lattice keeps no page's author, so whoever may write the page may tick a task done. Since version 145 it runs the other way too: a boxed task done anywhere else, on the phone, in the calendar or on the page here, has its box ticked in the day's brief within five minutes and the record's `at` moved on, so lattice's mirror ticks it on the journal page at its next pass and keeps your own text and ticks. A box is only ever ticked, so a task taken up again keeps its ticked box until the next brief. Each one made lands in lattice's journal folder, which many owners did not want filling up. `POST /brief/wake` and `POST /review/wake` make one either way, since that is your own ask.

The evening review is the phone's: you summon it, and it lays out every open task with no due date, every one overdue, and every one due today, for you to set dates, tick and drop. Once a day the ship reminds you, since version 130: at `review_at` in `rhythm.json` (20:00 unless you set it, none when you set it blank, the Your day card on the settings page), once your family time is over and before your quiet hours begin, it pushes "Evening review" over %trunk alone, under the tag `orrery-evening`, with the counts ("2 overdue, 1 due today, 12 with no date"). A day with none of those sends nothing, and a time the quiet hours cover sends nothing that day. It is not one of the day's three nudges, and it comes away from home too, since the review is done on the phone. The counts are the open tasks (approved or claimed) by their due on your clock: a date before today or a time already past is overdue. `GET /evening/last` is the day it last went, its counts and its line.

An approved `message` whose `via` is `chat` is sent by the ship as a Tlon DM to the person's `ship`, or, when its payload names a `channel` (a nest such as `chat/~host/general`), posted in that channel, through the kernel's gall road, when `send_dms` is on in the chat reader's settings (the Chat card). It needs the kernel to carry the typed marc for `chat-dm-action-2` (grubbery `gub/mar/clay/groups/chat/dm/action-2.hoon`): a kernel without it crashes on the poke and the executor stands at it until the instance reloads, so with the switch off the message is left approved for the client that sends chat, noted in the executor's record. The switch is on by default.

### Where facts come from

Every observation names its `source`, a kind and an opaque id such as the message it was read from, and its `by`, who asserted it. The text is never stored. Confidence (`conf`, 0 to 100) says how sure the asserter was.

The writer keeps a trail of its last 500 outcomes: the op, whether it applied, why not, when, and who asked. Settings, Advanced shows it, and so does `GET /log`. The raw file is in the ball browser at `GET /grubbery/ball/apps/shell.shell/desks/orrery.desk/desk/data/orrery.orrery_app/tr/log?raw=1`, with the last outcome alone at `tr/last`.

### The page

`/apps/orrery` on your ship, owner only. Since version 161 it has seven areas, in a bar along the top on a computer and a bar along the bottom on a phone. It refreshes itself whenever the ship's state changes, and it follows your light or dark setting.

- **Today** is where it opens: what needs you, the day with its leave-by times, the open situations, what is overdue or renewing, the last brief, and how the ship's jobs are doing.
- **Inbox** holds every action: what waits for an answer, what is late, snoozed, quiet or given to someone, and the history. Each has its payload, a box to change it in words, and approve, dismiss with a reason, done and failed.
- **World** is what the ship knows. *Situations* sorts the open ones by whose move it is. *People and things* is a table a kind at a time with filters for phase, sphere, source, writer, confidence and age, and it can show an earlier day. *Watches* lists flights, pages and prices it keeps an eye on. *Map* draws the places and the situations that have a point. *Graph* draws every body and the lines between them in three dimensions. *Facts* lists each fact with its history, by source and writer. *Needs a look* says what the ship's own records think deserves a glance. *Tidy* offers likely duplicates and unconnected bodies.
- **Capture** takes text you paste, and shows what was read, what the browser extension sent and the lattice pages it follows.
- **Journal** keeps each day's brief, each Sunday's review, your health and desk days, and the digest agents read.
- **Sharing** holds the spheres, single shares, matches, location, co-owner ships, keys, what reaches your phone, and the facts you keep to yourself. See [docs/sharing.md](docs/sharing.md).
- **Settings** is in groups: Assistant, Rules, Readers, Your day, Getting around, Jobs, Backup and Advanced. Jobs lists everything that runs on its own, with its last run and a button to run it now. Advanced has the schema and the policy as editable JSON, and the log of what was written.

Every body has its own page: its attributes, timeline, situations, actions, prep, pages, notes and sharing. A search box on every screen finds a body or an action, asks a question, or tells the ship something.

Needs a look and Facts cost the ship seconds, so they are asked for when you open them and never on a refresh. A fact you struck counts apart from one the ship retired in its own housekeeping (version 134), so the share struck by you is each source's error rate. The old addresses (`#explore`, `#bodies`, `#spheres`, `#dump`, `#keys`) still open the right screen.

### The vocabulary

A release that adds to that vocabulary reaches a ship that already has a schema by itself (version 64): at its first start on the version the ship adds the new action kinds, shapes, attributes and notes to its stored schema, replaces nothing the owner has, keeps the document as it was in `schema-before.json`, and marks how far it has come under `schema_version`. `GET` and `PUT /schema` hold the vocabulary the models are advised to use: the kinds, the attributes each kind commonly has, notes saying what an attribute means where the name alone misleads, the action kinds with the payload shape each takes (`payloads`: a message's `via` is one of the channels listed there, `to` a body id; a calendar event's `starts`), and the one thing the ship enforces, which attributes are multi-valued. Unknown kinds and attributes are accepted; adding a new kind of fact never changes a type.

A person's family ties are refs, written on both people: `spouse`, `children`, `parents` and `siblings` (the last three multi-valued). `relationship` stays the text of how someone relates to the owner ("son"), and the graph draws it as a line too.

The graph under World is a relationship diagram with a box for each kind of body, in its colour, to show or hide it: a hidden situation or activity folds into a count on the line between those who shared it ("son · 25 events"), a hidden kind of any other sort is left off with its lines. Every kind shows but activities until the owner says otherwise (version 68; from 58 to 67 situations were hidden too), and "past situations" adds the closed ones. The Tidy tab lists likely duplicates (two bodies of one kind that share a ship, or a name; a situation's name only on the same day), each with a merge into the surer of the two, and the bodies nothing links to, each with a delete.

Two keys in the schema are the owner's own words to the models. `style` is a string: how text written in the owner's voice should read (a message, a refined title), for example "No em dashes. Simple, direct sentences." Without it the models write short and plain. `preferences` is a list of strings: standing things the owner does or does not want proposed, for example "Never a todo for attending an event" or "Amounts from my kids' sports club are refunds to me, never bills". The generator, the readers, the refiner and the brief all read the preferences; all but the brief read the style. Each reason the owner gives when dismissing an action is kept too, past the sixty decisions the generator and the brief see, but a preference written here is the surer way to say it once.

Two notes are worth reading before a client writes a cancellation. An activity's `status` is the series, `active` until it folds and `cancelled` when it has, while `skipped` is multi-valued and holds the start of one occurrence that is off, so one practice called off never cancels the class. A `calendar` payload's `mode` is `add`, the default and everything before version 37, or `cancel`, which takes `event`, the calendar's own id for the event to remove, and `starts` when it repeats.

`GET` and `PUT /policy` hold the rules: `auto`, the action kinds approved on proposal; `push`, when to send a notification (`proposed`, `all` or `none`); `retention_days`, how long superseded, expired and retracted rows are kept; `sensitive`, the attribute names a client key never sees, `health` and `income` from the start; and `todo_calendar` and `event_calendar`, the calendars the executor files a task's todo and a calendar event in, by the calendar's own id (blank, or absent, is the calendar's default). The executor card on the settings page picks them from the calendar's lists. A todo stays on the ship whichever list it is in: Google Calendar and most CalDAV servers (iCloud among them) do not show tasks.

## Sharing a body with another ship

Sarah runs her own ship. Share her body with her and her ship mirrors what you know about her. In edit mode, what she records about herself comes back to yours.

```bash
post observe '{"bodies": [{"id": "person/sarah", "ship": "~sampel-palnet"}]}'
post share '{"id": "person/sarah", "ship": "~sampel-palnet", "mode": "edit"}'
```

Since version 95 all of this is on the page, and since version 161 each sphere has a page of its own. **Sharing** opens on the spheres, with what needs you on top: offers to look at, matches to answer, a feed that failed.

- **Your own sphere** has tabs for the people in it and what each may do, what is in it and why, what stays here, their changes, tasks given to them, and stopping or deleting it.
- **A sphere shared with you** shows what it holds, the matches it waits on, what goes back to its host, and how to leave.
- **Sharing a sphere** takes three steps: who and how, a count of exactly what they will see, and the send, which can be taken back.
- **The other tabs** hold single shares, every match in one list, location sharing, co-owner ships, keys, pushes and private facts.

Each body page has a **Sharing** card: share the body (a sphere shares whole), share a situation with a person, and in a shared sphere keep any of your rows to yourself. The **Inbox** says who a task is for, or which ship it came from, and a proposed task or note can be assigned to someone.

Since version 94 one situation can be shared alone: say who (`shared-with`, a person per row, "share the party with Gran"). Someone whose ship runs orrery is offered it with the places it names; anyone else gets an invitation by Telegram or mail, sent again when the time, place or what is needed changes. It closes a day after the situation ends.

Since version 93 a sphere shared both ways is quiet unless it asks something of you: a leg that is now yours (a drop-off or pick-up naming you) is pushed to your phone, the morning brief says who changed how many things, and the page names the other person on each row they sent. Set `"peer_push": "all"` in policy.json to be told of every change.

Since version 92 a task can name who does it (`"assignee": {"ref": "person/sarah"}` in its payload). When Sarah runs orrery and shares the sphere, approving it here sends it to her Inbox as a proposal from your ship; it stays open here, not carried out, until she marks it done (or you dismiss it, which dismisses hers). Neither ship proposes what the other already has open on a shared body.

Since version 91 the ship that accepts a sphere first matches what the other ship holds to its own: the other owner's body for you is your `person/me`, an event both read from one calendar is one, and a person or place by the same name waits under Sharing, Matches for you to say whether it is the same. Nothing comes in until you have.

Since version 90 a whole sphere can be shared: `post sphere-share '{"sphere": "sphere/home", "ship": "~sampel-palnet", "mode": "edit"}'`, accepted on her ship with `post sphere-accept '{"host": "~your-ship", "sphere": "sphere/home"}'`. Every body in it, and every row on them, then replicates both ways, each row keeping its author; sensitive attributes, rows you keep private (`post private '{"id": "<row id>", "private": true}'`) and other spheres stay home. docs/sharing.md has how the feed works.

Since version 89 a reference crosses the way each ship names its bodies: share `person/sarah` with her ship and it lands on her `person/me` with a `twin` fact, so a leg you write as `drop-off: person/sarah` on a shared activity reads `drop-off: person/me` on hers, and her `person/me` comes back to you as `person/sarah`. An event both ships read from one calendar lands on her own body for it. docs/sharing.md has the rules.

On her ship (point `API` and the cookie jar at it first), `GET /api/shares` lists the offer and `post accept '{"host": "~your-ship", "id": "person/sarah"}'` takes it. Because the body carries her ship's name it lands on her own `person/me`. Her ship reads the body every five minutes and on demand (`POST /api/sync`), and every mirrored fact names its origin: `by` is your ship, and `source` is `{"kind": "ship", "id": "~your-ship/<observation id>"}`.

The unit of sharing is one body. Nothing else on your ship is visible to her. `DELETE /api/share/person/sarah/~sampel-palnet` ends it. A share carries the body whole, every attribute on it, so a body holding facts you would not share is not a body to share; the one filter is on the way back, where attributes named in her ship's `policy.sensitive` are never sent to yours. The whole protocol is in `docs/sharing.md`.

## Clients and keys

A phone app, a triager or a bot that does not run a ship gets a key instead of your cookie. A key has a name, an identity it writes as (its name when left blank, since version 104), and a scope.

```bash
post clients '{"name": "The phone client", "by": "phone",
               "scope": {"kinds": ["person", "place", "thing", "situation"], "actions": ["task"], "write": true}}'
```

The answer carries the `token` once; the ship keeps only a salted hash. The client sends it as `Authorization: Bearer <token>` with no cookie.

```bash
curl -s -H "Authorization: Bearer $TOKEN" $API/state
```

What you write yourself, through the page or with the owner's cookie, is signed `owner` since version 114: facts, actions, moves and settings changes alike, unless the request names another `by`. Rows from before carry `http` (the cookie's old signature) or `user` (an approval's), and the ship reads both as yours, so a client that trusts "the owner filed this" checks for `owner`, `user` or `http`. A key signs as its own `by`, and the MCP tools as `mcp`.

What a key sees is bounded by its scope: only the kinds it was given, never the attributes named in `policy.sensitive`, never a body outside its kinds, not even through a relation pointing at one. Everything it writes is signed `by` its own identity, whatever the request said. `write: false` makes it read-only, though it may still propose actions of its kinds for you to approve. A key minted with `"sensitive": "write"` may observe the attributes `policy.sensitive` names without ever reading one back, which is how a messenger files a medical fact it overheard. The address attributes `ship` and `telegram` take the same grant, since a key that could change them would redirect your approved messages; a key may not propose a merge. `GET /api/clients` lists the keys; `DELETE /api/clients/<id>` revokes one. The page's Keys view does all three: mint with a form, read the token once, revoke with a button. The rules are in `docs/keys.md`, and the contract a client follows is the client guide, [writing-a-client.md](https://github.com/nisfeb/orrery-utils/blob/main/docs/writing-a-client.md) in orrery-utils.

## Tools for an AI analyst

If your analyst runs on the ship's MCP server, orrery ships sixteen tools with the owner's views and writes, apart from the routes under What stays on HTTP in `docs/mcp.md`: `orrery_state`, `orrery_body`, `orrery_resolve`, `orrery_search`, `orrery_brief`, `orrery_rows`, `orrery_observe`, `orrery_retract`, `orrery_correct`, `orrery_merge`, `orrery_act`, `orrery_actions`, `orrery_rules`, `orrery_watches`, `orrery_schema` and `orrery_preferences`. They are called through `call_tool`, with `tool_name` the tool's name (`orrery_state`) and `path` orrery's tools nexus, `/apps/shell/desks/orrery.desk/desk/data/orrery.orrery_app/tools` (`/apps/shell.shell/...` on an older kernel). Before version 161 `path` was the desk, which the current kernel no longer answers. `docs/mcp.md` has the parameters and what an analyst on the ship can reach.

## How orrery stores data

Orrery is a desk in the grubbery shell, and everything it keeps is a grub: a file in the ship's content-addressed namespace, under the app's instance. Bodies, observations and actions are typed nouns stored under their own marks; everything else is JSON or a directory. One fiber, the writer at `main.sig`, is the only thing that mutates the tree: every route and every tool pokes it, and it applies the op or refuses it, leaving the outcome in `tr/last`. Current state is never stored; it is the fold over the live observations, computed on every read. The beacon at `beacon/rev` moves once per op that changed something, and is what a client keeps, over grubbery's keep-SSE, to learn that there is something new to fetch.

```
/apps/shell.shell/desks/orrery.desk/desk/data/orrery.orrery_app/   the app's instance
  main.sig                    the writer: every mutation is a poke here
  web.sig                     binds /apps/orrery; one request fiber per call under requests/<id>
  requests/<id>               the request fibers, ephemeral
  bodies/
    person/sarah/
      body                    kind, name, aliases, created, ship   [/orrery %body]
      obs/
        1758110400-3b9ac1f0   one observation: subject, attr, value, at, until, conf, source, by, seen, retracted, note   [/orrery %obs]
        ...
    situation/2026-09-16-breakdown/...
    thing/subaru/...
  actions/
    1758110400-9c2e41aa       one action: kind, title, payload, about, due, by, proposed, status, note, history   [/orrery %action]
  schema.json  policy.json    the vocabulary and the policy, seeded once, editable on the page
  beacon/rev                  the change beacon clients keep
  tr/last  tr/log  tr/inbox   the writer's last outcome, the audit ring (500), ship traffic (its own ring of 500)
  shares.json                 what this ship shares out, by body id
  shares.sig                  the inbox other ships poke offers, revokes and edits into
  share-offers.json           what was offered to this ship
  ship-remotes.json           what it accepted, a row per share
  sync.sig                    the follower: pull, then push
  clients.json                the minted keys, salted hashes only
  generator.json              the generator's settings; the model key lives here and is never served
  generator-last.json         what the generator's last pass did
  gen.sig                     the generator fiber, woken by the beacon
  reconcile.sig               the reconcile fiber, twice a day and on demand
  reconcile-last.json         what its last run did
  telegram.json               the reader's settings; the bot token and webhook secret live here and are never served
  telegram-recent.json        the last thirty messages per chat, three days at most, as context
  verdicts/<reader>/<day>     what each reader did with each run and update, forty days (version 102)
  telegram-last.json          the last update handled
  telegram-connections.json   the Business connections checked
  telegram-inbox/<update_id>  an update the webhook took, until the reader has read it
  telegram-inbox/rev          the inbox's own beacon, which wakes the reader
  telegram.sig                the reader: drains the inbox in id order
  exec.sig                    the executor: approved actions carried out, the todo list kept in step, the calendar's events read
  exec-last.json              what its last pass did
  calendar-seen.json          the calendar occurrences the ship has written, so each is written once
  calendar-events-last.json   what the calendar events reader last did
  mail.json                   the mail reader's settings
  mail-last.json  mail-seen.json  mail-recent.json  mail.sig   its record, the ids read, its window, and the fiber that polls
  brief-last.json  brief.sig   the last daily brief made (its day, tags and text) and the fiber that makes it at brief_at
  refining/<aid>              the lock a refine request holds on its action
  tile.json  link.json  weir.json  icon.svg  orrery.html  orrery.css  orrery.js   the manifests and the page, laid fresh on every load
```

Every path is laid by `+on-load` in `code/nex/orrery/app.hoon` as a fall, so a reload never overwrites what is there, and a stored noun carries a version head (`%2` for bodies and actions, `%1` for observations) so a later shape is told apart by the reader instead of by luck. The three marks are in `code/mar/orrery`.

## Install

Orrery installs on any ship running grubbery. Run grubbery from the publishing ship, then add the desk through the shell by name and code path; it syncs within a few minutes.

```dojo
|install ~ricsul-bilwyt %grubbery
```

```bash
curl -s -b jar -H 'content-type: application/json' -X POST $SHIP/apps/grubbery/desks/add \
  -d '{"name": "orrery", "code": "~ricsul-bilwyt/apps/shell.shell/desks/orrery.desk/desk/code"}'
```

When the desk lands, a consent prompt on `/apps/grubbery/permits` asks you to approve the roads it reaches outside its own tree: the time and your ship, the web binding, notifications, the link registry, `/sys/iris/` for the model calls, `/sys/scry/` for the chat reader, the calendar and auspex desks for the executor, and the sharing roads (the poke that reaches the other ship, behn timers and ames peeks), and the `/orrery/` key of its `groups.json`, the groups that let a ship read what you share with it. Refuse the sharing roads and everything else keeps working with sharing off; refuse the calendar or auspex roads and those actions are left for another executor. Then open `/apps/orrery`.

A part of orrery that crashes, or that loses a road it needs because a permit is refused or unticked, never takes the ship down with it (version 60). Each long-running part (the writer, the readers, the brief, the executor, the generator, reconcile, sync) waits and then goes on by itself: a minute after the first crash, then 2, 4 and up to 60 minutes if it crashes again, the count starting over after two quiet hours. Only the first two crashes print their whole trace. While a part waits, anything sent to it is refused at once, so a write to a crashed writer fails where you can see it instead of vanishing. With the clock or the timer refused it waits for a poke instead, and approving the permits (which reloads the app) brings it back. `rise.json` in the instance holds each part's crashes in a row and when it next tries. A request that crashes ends at once.

First settings, all under Settings on the page: rename `person/me` and give it a `timezone` (until it has one, orrery takes the calendar's zone, and with neither it reads every time as UTC and Settings says so); under Assistant set the model and the key and turn it on if you want the ship to propose; under Readers, on the Telegram card, set the bot token, a secret and the ship's public URL, list the chats and map the people, and press register if you want the ship to read Telegram. A later release that adds a road raises the consent prompt again; anything else lands on its own whenever the publisher republishes `code/version.json`. `docs/releasing.md` is the maintainer's side of that.

## Under the hood

### The three shapes

Everything orrery stores is one of three shapes; everything else is a directory or a JSON file.

- A **body** is something that exists: a person, a place, a thing, an org, a situation or a note. Its id is `<kind>/<slug>`, and it carries a name, aliases, when it was created and, when it has one, its @p.
- An **observation** is one immutable claim about one body: `subject.attr = value`, with `at` (when it became true), `until`, `conf`, `source`, `by` and `seen` (when the ship recorded it). Its only mutable parts are the retracted flag and its note.
- An **action** is something to do: a task or a note the ship holds, or a client-executed kind such as a message, claimed by its executor before it acts. It carries `kind`, `title`, `payload`, `about`, `due`, `by`, `proposed`, `status`, `note` and its `history`.

Body kinds, attribute names, action kinds and source kinds are all open strings and values are JSON, so a new kind of fact never needs a migration.

### How current state is computed

State is never stored. It is a fold over the live observations, computed on every read.

- A single-valued attribute takes the observation with the latest `at`, ties broken by the latest `seen`.
- An activity's `next` is the exception (version 134): it takes the soonest claim still ahead, whoever said it and whenever. The calendar reader writes each series' next, reconcile each occurrence it grouped, and a model or you your own, so the latest said was often the series begun last or an occurrence that had just passed. A time already past never wins; a claim that is no time (words, or `null`) is taken only when no time is ahead; a cancelled activity has none.
- A multi-valued attribute collects the distinct values of its live observations. Reasserting a value refreshes it; removing one is retracting its observations.
- An observation whose `until` has passed is expired. One whose `at` is still ahead of the read time is future and does not win its slot. One that lost the fold is superseded. None of these is stored as such; all are labels in the timeline.
- A `null` value wins its slot and clears it.
- `?at=<time>` folds only observations with `at` at or before that time.

An observation's id is the unix seconds of `at`, a hyphen, and eight hex digits of a hash over subject, attribute, value, time and source, so the same claim from the same source is one row however often it is sent. Retraction keeps the row, and the ship records it as seen when it was retracted. On each write to a body, its superseded, expired and retracted rows older than `retention_days`, by the later of when they were true and when the ship recorded them, are culled; a live row never is, nor the row each attribute would fall back to if its winner were retracted or expired.

### The HTTP API

Under `/apps/orrery/api`, JSON in and out, times as ISO 8601 UTC. The owner cookie or a key within its scope; anything else is 403.

| method and path | does |
|---|---|
| `GET /state?at=&kind=&rev=` | every body with its attributes and involvements, the open situations, the open actions, the beacon, the time it was folded at, `me` and the schema. With `rev` (and no `at`) equal to the beacon, nothing changed since the caller's copy, and the answer is only `{"rev", "same": true}` |
| `GET /body/<kind>/<slug>?at=` | one body with its timeline |
| `GET /resolve?q=` | bodies a phrase could mean: an exact hit on a ship, an email address, a phone number, a name or an alias, then bodies sharing every word of it, then prefixes; at most 20 |
| `POST /observe` | `{"bodies": [...], "observations": [...]}`: bodies upserted first, then observations; a result per item; at most 50 bodies and 200 observations; an observation naming no `source` is filed as `{"kind": "user", "id": by}` |
| `POST /retract` | `{"id", "note"}` |
| `POST /bodies` | upsert one body |
| `DELETE /body/<kind>/<slug>` | remove the body and its observations; owner only |
| `GET /generator` | the generator's settings, the key masked as `api_key_set`; owner only |
| `PUT /generator` | merge settings: a key given replaces its value, one left out keeps it, a JSON `null` clears it so the default stands; an empty or absent `api_key` keeps the stored one. Answers the settings as stored, in the shape `GET` gives, once the write has landed; owner only |
| `GET /armillary` | what follows this ship's Armillary: `{"offered", "mode", "rev", "settings"}`, each setting `{"following", "applied", "model"}`; owner only (version 96) |
| `POST /armillary/follow` | `{"feature"}` follows that setting again, `{}` every setting; 409 when there is no Armillary to read, 400 for a setting that cannot follow; owner only |
| `GET /generator/last` | what the last pass did: filed, dropped, notes, usage, error, seconds |
| `POST /generate` | run a pass now, whether or not anything changed; owner only. With `{"about": ["situation/..."]}`, from the owner or a key with `write`, an urgent pass: past the cooldown, the named situations first, counted against `max_urgent` |
| `POST /apps/orrery/telegram` | Telegram's webhook, outside `/api`; the secret header is its whole credential, 403 on a wrong or missing one; 413 on a body over 64 KB, answered before the parse; a disabled reader, or an update whose id is not past the last one handled, answers 200 and drops |
| `GET` and `PUT /telegram` | the reader's settings, the token and secret masked as `token_set` and `secret_set`; a blank token or secret on PUT keeps the stored one, a JSON `null` clears any key, a secret under 16 bytes is refused; `PUT` answers the settings as stored once the write has landed; owner only |
| `GET /telegram/last` | the last update handled: outcome, notes, messages read today |
| `GET /explore?days=` | what the page's explorer reads beside the state and the actions, in one request (version 133): `records` (the generator's, reconcile's, the executor's, the calendar events reader's and each reader's last record), `verdicts` (each reader's days, seven unless `days` says, forty at most: `{n, outcomes}`, the last two with their `items`), and `trail` (the writer's last 500 ops counted by op as `ok` and `refused`, and `refused`, what it refused in the last day, newest first, fifty at most); owner only |
| `GET /rows?source=&source_id=&by=&attr=&kind=&subject=&status=&since=&until=&offset=&limit=` | every body's observations, the history with the live, each as the timeline gives it plus its body's `kind` and `name` (version 133): filtered by those, `since` and `until` on when the ship recorded it, newest recorded first, `limit` 100 (500 at most) from `offset`; with `total`, `by_source` (source kind to status to count) and `by` (writer to count) over everything the filters keep; owner only, since it carries every fact with its source, the sensitive ones too |
| `GET /verdicts?reader=&day=` | a reader's history for a day (UTC, today unless given) and the days held: each entry's `at`, `reader` (`telegram`, `chat`, `mail`, `web`, `browsing`), `chat`, `ids`, `outcome` (`facts`, `nothing`, `not read`, `down`, `ignored`, `held`, `stranger`), `facts`, `notes` (the gate's score among them) and `text`; owner only |
| `POST /telegram/webhook` | register this ship's webhook with Telegram, from the token, secret and public URL on the card, asking for one connection at a time; the owner or a key with `write` (version 38), so a client walking the owner through the setup can finish it |
| `GET /telegram/webhook` | what Telegram holds for the bot: the url, updates waiting, its last delivery error; the owner or a key with `write` |
| `POST /telegram/wake` | wake the reader: drain the inbox now, an update kept through a model outage included, or restart a reader that crashed; owner only |
| `GET` and `PUT /chat` | the chat reader's settings (`enabled`, `dms`, `channels`, `people`, `read_own`, `poll_minutes`, `backfill_hours`, `gate`, `escalate`, `max_daily_messages`, `model`); a key given replaces its value whole, one left out keeps it, a JSON `null` clears it so the default stands; `PUT` answers the settings as stored once the write has landed; the owner or a key with `write` |
| `GET /chat/last` | the last pass: `since`, `at`, `conversations` and `changed` (what the scries answered), `unpicked` (conversations changed that the owner did not pick) and `own` (the owner's own messages left unread while `read_own` is off), `read`, `filed`, `strangers`, `held`, `notes`, `read_today`, `down`; owner only |
| `POST /chat/wake` | run a pass now, or restart a reader that crashed; owner only |
| `GET /chat/dms`, `GET /chat/channels` | what the groups desk holds, for a picker: `items`, each `{"id", "name"}`, the name a DM's nickname from the contact book or a channel's group and channel titles, empty when there is none; and a `note` when the list could not be read; owner only |
| `GET /chat/peek?since=<iso>` | what a pass since then would find, without reading it: per agent, whether it answered, the conversations changed, how many of them are picked, the messages the picked ones hold (the owner's own included), and the first twenty names; a day ago unless given; owner only |
| `GET /exec/last` | what the executor's last pass did: `claimed`, `sent`, `placed`, `failed` (id, title and note, newest first, twenty at most), todos `ticked`, `deleted` and `moved`, tasks `closed` from the calendar, todos `adopted`, the desks link could not find in `missing`, and `notes`; `at` is when it last looked, `acted_at` when those counts happened, since a pass that did nothing keeps the last one that did; owner only |
| `POST /exec/wake` | run an executor pass now, or restart an executor that crashed; owner only |
| `GET /version` | `{"version"}`, the desk's; owner or any key |
| `GET /chat/lists` | both chat lists in one pass: `{"dms": {"items", "note"}, "channels": {"items", "note"}}`; owner only |
| `GET /preferences` | the owner's `style` and `preferences`, which every prompt reads; any key |
| `PUT /preferences` | change either or both, and nothing else in the schema: `{"style": "...", "preferences": ["..."]}`, the style at most 1000 bytes, at most 30 preferences of at most 300 bytes each; a field left out is left as it is. The owner or a key with write, so a client like Talon can keep them without holding the whole schema |
| `GET /settings` | everything the settings page shows, in one answer, each document as its own route answers it (keys and secrets left out): `schema`, `policy`, `generator`, `generator_last`, `reconcile_last`, `telegram`, `telegram_last`, `exec_last`, `chat`, `chat_last`, `chat_lists`, `calendar_last`, `mail`, `mail_last`, `brief_last`, `read`, `read_last`. The page reads this, not the seventeen routes, since each request costs the ship seconds. `?lists=no` leaves `chat_lists` null, which more than halves the time; owner only |
| `POST /read` | `{"text", "title"?, "source": {"kind", "id"}?, "who"?, "at"?, "facts_only"?}`: with `facts_only` true (version 111) the text's facts are filed and no action is proposed, for a backfill of old mail; text the ship should read the way it reads a message (a web page from the browser extension, a note); answers `{"ok", "id"}` at once and the read fiber files what it finds, every fact's source the page (`kind` `web`, `id` the url) or what `source` names, spoken by `who` (`person/me` unless said) at `at` (now unless said); text over 64 KB is 413, and with the channel off the text is dropped and the answer says so; owner or a key with `write` |
| `POST /dump` | `{"text", "title"?, "kind"?, "target"?, "speaker"?, "said_at"?, "source"?, "facts_only"?}`: pasted text the model files under the situation it belongs to; `kind` is `transcript`, `chat-log`, `email` or `notes`, `target` a body id when you already know where it goes; who spoke, when and where it came from are told to the model (at most 140, 40 and 300 bytes); with `facts_only` true nothing is proposed, and a protected fact such as an email address is left out since it would need a yes; answers 202 `{"ok", "id", "status", "truncated"}` at once; text over 256 KB is 413, an unknown `target` 404; owner only |
| `GET /dumps`, `GET /dumps/<id>` | the pasted texts and one in full: `status` (`processing`, `needs_target`, `filed`, `error`), `target`, `summary`, `question`, `candidates`, `filed_obs`, `filed_acts`, `error`; owner only |
| `POST /dumps/<id>/assign` | answer a text that asks where it belongs: `{"target"}`, or `{"create_new": true, "name", "sphere"?}`; owner only |
| `POST /dumps/<id>/retry` | send a text that failed to the model again; owner only |
| `DELETE /dumps/<id>` | drop the pasted text; the facts it filed stay; owner only |
| `POST /follow` | `{"path", "title"?, "text", "links"?}`: a lattice page the owner sends, with the pages it links; read as the owner's own words through the read channel, and followed where lattice keeps it until its situation is over; answers 202 `{"ok", "path", "status": "queued"}`; owner only |
| `GET /follow?path=` | the follow of one page as it stands: `status` (`none`, `queued`, `following`, `resolved`, `failed`), `situation`, `title`, `open`, `needs`, `waiting_on`, `outcome`, `note`, `read_at`; owner only |
| `POST /follow/wake` | the follow fiber looks at every followed page now; owner only |
| `POST /follow/stop` | `{"path"}`: stop following a page; the follow is removed, its situation and facts stay, and sending the page again follows it afresh; answers `{"ok", "path"}`, 404 for a page not followed; owner only |
| `GET`, `PUT /read/settings` | the read channel's settings, the mail reader's shape (`enabled`, `gate`, `escalate`, `max_daily_messages`, `model`); owner or a key with `write` |
| `GET /read/last` | the last text read: the reader's record shape, `notes` naming each text; owner only |
| `POST /read/wake` | read what waits now; owner only |
| `POST /browsing` | `{"visits": [{"url", "title", "at", "how"}], "pages": [{"url", "title", "text", "at"}]}`: what the browser extension saw since its last send, `at` in epoch ms or ISO, `how` the browser's transition; answers `{"ok", "id", "visits", "pages"}` with 202 at once, and the browse fiber lays it by day; more than 5000 visits or 200 pages is 413, and with the reader off the batch is dropped and the answer says so; owner or a key with `write` (version 98) |
| `GET /browsing` | whether the reader is on, its model, what it never reads (`skip_hosts`, words in a host; `skip_paths`, where a page starts; `exclude`, the owner's sites), the days held, what waits in the inbox, and the last pass; owner or a key with `write` |
| `GET`, `PUT /browsing/settings` | `enabled`, `model` (ZDR only; '' leaves pages waiting), `exclude`, `interval_hours`; owner only |
| `GET /browsing/last` | the last pass: `pass_at`, `unread`, `tied`, `sent`, `filed`, `trimmed`, `notes`; owner only |
| `POST /browsing/wake` | a pass now; owner only |
| `GET /browsing/page?url=&title=` | the page in hand, for the extension's popup: `skipped` (never read), `kept`, `read`, `tied` (`[{id, name}]`, what a pass tied it to or the matcher would now, less what the owner said it is not about), `filed` (the bodies it is research for), `plans` (`[{id, name, kind, starts, placed}]`, the open plans to file it under) |
| `POST /browsing/file` | `{"url", "body"}`: the page filed under that body as its `research`, signed by whoever sent it |
| `POST /browsing/unrelate` | `{"url", "body"}`: the page is not about that body; answers `retracted`, the research rows taken back |
| `POST /browsing/place` | `{"url", "title", "plan"}`: the page's place (found by its site or its name, else made with the page as its `website`) set as a situation's or activity's `location`; answers `place` |
| `GET /browsing/recent` | the extension's day card: `interests`, `research` (`[{id, name, url, at}]`, the pages filed under a plan in the last fortnight, newest first), `forms` (the "Finish …?" tasks open), `last` |
| `GET`, `PUT /mail` | the mail reader's settings: `enabled`, `poll_minutes` (1 to 1440), `backfill_hours` (up to 720), `gate`, `escalate`, `max_daily_messages`, `model`; a `PUT` answers the settings as stored; owner or a key with `write` |
| `GET /mail/last` | the mail reader's last pass: the chat reader's record shape (`since`, `at`, `read`, `filed`, `strangers`, `held`, `changed`, `conversations` are threads, `notes`, `read_today`, `down`); owner only |
| `POST /mail/wake` | run a mail pass now; owner only |
| `GET /brief/last` | the last daily brief: `day`, `at`, `sent`, `tags` (tag to action id), `text`, `said`, `notes`; owner only |
| `GET /briefs`, `GET /briefs/<day>` | each day's brief, kept by day (version 116): the days held, newest first, or one day's record in the shape of `GET /brief/last`; 404 for a day with none; owner only |
| `GET /reviews`, `GET /reviews/<day>` | each Sunday's review, kept the same way (version 116); owner only |
| `GET /map` | the map kept in `map.json`, as GeoJSON, for the page's own map (version 161); owner only |
| `GET /follows` | the lattice pages the ship follows, each with its path, title, situation and last read (version 161); owner only |
| `GET /log` | the writer's last 500 outcomes, the audit trail of `tr/log` (version 161); owner only |
| `GET /world` | the digest an agent reads as a session starts (version 116): `day`, `time`, `zone`, `away`, `today` (what starts later today), `late` (high-priority actions past due), `situations` (open, with `needs` and `waiting_on`), `proposed` (how many wait for a yes) and `text`, the same in a few lines for a prompt. A key sees only the kinds its scope holds and nothing the policy marks sensitive. The ship keeps the owner's in `world.json`, rewritten when anything but the clock moves, for lattice to read |
| `POST /brief/wake` | send a brief now, whatever the hour; owner only |
| `GET /calendar/last` | what the calendar events reader last did: `events` read, bodies `made`, `rows` written, situations `cancelled`, `ops` the writer took; `at` is when it last looked, `acted_at` when those counts happened; `due` the next occurrence to start, when it looks again so a series' `next` moves on as that occurrence starts (version 80); owner only |
| `POST /reconcile` | run the reconcile passes now, without waiting for the twice-daily run; owner only |
| `GET /reconcile/last` | what the last run did: of the situations closed in the last thirty days how many were `resolved` (they carry an outcome) and how many only `presumed` over (the clock closed them), and how many proposals about situations now over it `quieted`; then time rows fixed, activities made, people made, participants added, merges proposed and run, retired, expired (presumed delivered), pruned |
| `POST /merge` | `{"from", "into"}`: fold one body into another and delete it; answers `{"from", "into", "moved", "repointed", "ok"}`; owner only |
| `POST /act` | propose; answers `{"id", "status", "existing"}` |
| `GET /actions?status=` | `open` by default (proposed, approved and claimed), `all`, or one status; `since=<time>` keeps those filed, moved or revised after it and then lists every status unless one is asked, and `limit=<n>` the newest n (version 112). Neither makes the ship read fewer actions, only send fewer |
| `POST /actions/<id>` | `{"status", "note"}`: a transition; a move to the status the action already has answers 200 with `"unchanged": true` (version 111), except a claim |
| `POST /actions/<id>/refine` | `{"text"}`: a note at approval revises a `proposed` action, owner or a key whose `actions` names the kind, with `write`; answers `{"ok", "action", "extras", "note"}`; 409 unless the action is `proposed` and a task, a calendar event or a message |
| `GET /state?brief=1` | the state view for a reader that wants to know, not to audit: every body as id, kind, name, aliases, current values and the situations it is in; the open situations with what each needs and whose move it is; the open actions as id, kind, title, status, about and due; the kinds with their attribute names. A tenth the size of the full view |
| `GET`, `PUT /travel` | time to leave: `enabled`, the Mapbox `token` (answered as `token_set`), `api_url`, `lead_min` (10), `buffer_min` (5), `horizon_hours` (12); `GET` adds `position_at`, when the phone last spoke, never where. `GET` is the owner's or a key with `write`, so the phone can set its fallback alarm; `PUT` is the owner's |
| `GET /travel/last` | what the leave fiber last did: its notes, the next plan (`name`, `starts`, `leave_by`, `alert_at`, `minutes`, `longest_secs`, `from`: position, previous or home; since version 73 `typical_minutes`, `via`, `incident` and `learned_min`) and the occurrences alerted, and those left quiet since version 72; owner only |
| `POST /health` | `{"day", "steps"?, "active_minutes"?, "sleep": [{"start", "end"}], "workouts": [{"type", "start", "end"}], "partial"?}`: a day of health from the phone, replacing one sent before; the newest sixty days kept (version 74); owner or a key with `write` |
| `GET /health` | the days of health kept, by day; owner only |
| `POST /work` | `{"day", "blocks": [{"start", "end"}]}`: a day at the computer, its minutes counted from the blocks (version 74); owner or a key with `write` |
| `GET /work` | the days of work kept; owner only |
| `GET` and `PUT /outdoors` | `{"weather", "pota", "pota_location", "pota_radius_km", "nws_api", "pota_api"}`: the weather on (the default) or off, the parks off until a location is set; a save wakes both (version 76); owner only |
| `POST /geocode/wake` | a point for every known address now: places' `geo`, text locations into the geocache (version 77); owner only |
| `POST /sphere-share` | `{"sphere", "ship", "mode"}`: share a sphere with a ship, read or edit, which is offered it (version 90) |
| `DELETE /sphere-share/<kind>/<slug>/<ship>` | stop sharing a sphere with a ship and tell it |
| `POST /sphere-accept` | `{"host", "sphere"}`: follow a sphere a ship offered; in edit mode our own rows on it go back |
| `GET /private` | `{"ids"}`: the rows kept to yourself (version 95) |
| `POST /sphere-decline` | `{"host", "sphere"}`: an offered sphere you do not want |
| `POST /sphere-leave` | `{"host", "sphere"}`: stop following a sphere shared with you; the other ship drops you, and what you hold stays |
| `POST /leave` | `{"host", "id"}`: the same for a body shared with you alone |
| `POST /actions/<id>/assign` | `{"assignee": "person/x"}`, or `""` for no one: who does a proposed action |
| `POST /actions/<id>/priority` | `{"priority": "high"}`, or `""` for none: an open action nagged about once it is late (version 110); the owner or a key that writes and whose scope holds the kind; 409 unless proposed or approved |
| `POST /actions/<id>/snooze` | `{"minutes": 60}`, 0 to 10080, 0 ending a snooze: no nags until then (version 110); who may mark it may snooze it |
| `POST /actions/<id>/due` | `{"due": "2026-10-30T14:00:00Z"}`, `{"due": "2026-10-30"}` for a day with no time, or `{"due": null}` for none: an open action's due moved in place, keeping its id; a task's todo follows at the mirror's next pass (version 130); who may mark it may move it; 409 unless proposed, approved or claimed |
| `GET` and `POST /pairing` | the matches by name a followed sphere waits on, and the owner's word on one: `{"key", "there", "same"}` (version 91) |
| `POST /private` | `{"id", "private"}`: a row kept to yourself never enters a sphere's feed |
| `GET /location` | `{"out", "in", "peers", "asks"}`: who the owner shares their position with and until when, the positions shared with them (each with `km_from_home`), the people here with a ship (version 88), and the ships no person here carries that ask to share, each with its latest fix and when it first `asked` (version 137) |
| `POST /location/share` | `{"ship", "hours", "until", "home", "precision"}`: share the owner's position with a ship for a while, about a kilometre unless `precision` is `exact`; a new share replaces that ship's last |
| `DELETE /location/share/<ship>` | stop sharing with a ship and tell it; 404 when nothing is shared |
| `POST /location/accept` | `{"ship"}`: take a ship's ask to share where they are; a person here carries the ship from then, the one that does already or one made for it, named as the ship, and its fix shows in `in`; answers `{"ok", "id"}` with the person's id, 404 when that ship does not ask (version 137); owner only |
| `POST /location/decline` | `{"ship"}`: turn a ship's ask down; its fixes are dropped from then, with no ask and no notice, until a person here carries it; 404 when that ship does not ask (version 137); owner only |
| `GET` and `PUT /search` | `{"enabled", "api_key", "monthly_cap", "api_url"}`: the place lookups through Brave Search, off until a key is set; the key answered only as `api_key_set`, a blank one keeping the stored (version 87); owner only |
| `GET /weather` | the forecast held (`periods`: start, end, day, temp in F, wind_lo and wind_hi in mph, rain in percent, short), the alerts in force, when each was read, and a note when there is none; never the point (version 76); owner only |
| `GET /nudge/last`, `POST /nudge/wake` | the day's nudges (its day, each one's time, kind, key, title, and whether the push went), and a look now (version 75); owner only |
| `GET /review/last`, `POST /review/wake` | the last Sunday review (its day, text and its line; never mailed or pushed since version 130, so `sent` is false), and one made now (version 74); owner only |
| `GET /evening/last` | the day the evening review's push last went, its counts (`overdue`, `today`, `undated`) and its line, `""` on a day with nothing to organize (version 130); owner only |
| `GET /brief/map` | the last brief's stops on Mapbox's still map, numbered as in the brief, fetched with the token as it is asked for and never kept (version 73); owner only |
| `POST /travel/wake` | the leave fiber looks now; owner only |
| `POST /position` | `{"lat", "lon", "acc"?, "at"?}`, decimal degrees: where the owner is now, from their phone; one record, overwritten, never an observation; owner or a key with `write` |
| `GET` and `PUT /schema`, `/policy` | the whole document; `PUT` answers it as stored once the write has landed; owner only |
| `POST /share`, `GET /shares`, `POST /accept`, `POST /decline`, `DELETE /share/<id>/<ship>`, `POST /sync` | sharing; owner only. `/sync` prods the follower and answers 500 when that fiber refused the poke, as the telegram and executor wakes do |
| `POST /clients`, `GET /clients`, `DELETE /clients/<id>` | keys; owner only |
| `GET /export`, `POST /import` | lossless jammed snapshot of the whole instance except active peer shares (`application/octet-stream`, owner only). `POST /import?dry=1` inspects a bundle and returns counts plus a `confirm` token; `POST /import?confirm=<token>` replaces state, rewrites `person/me`'s ship to the target ship, updates `chat.json`'s `people` map for the new ship, and clears all share records/feeds |

Live updates come from the instance's change beacon, streamed through grubbery's keep-SSE at `/grubbery/api/keep/apps/shell.shell/desks/orrery.desk/desk/data/orrery.orrery_app/beacon/rev`. It moves once per write that changed something, and a client that sees it move refetches what it shows. A write answers before the writer applies it, so read the state view for the new `rev`.

### The repository

- `code/` is the desk: the nexus at `code/nex/orrery/app.hoon` with the page beside it, the model in `code/lib/orrery.hoon` (pure, import-free, unit-tested; since version 60 it also holds the nexus's rules, such as the route table and who may take each route, the request and key checks, the readers' verdicts and the writer's choices, while the nexus keeps the reads and writes and a one-line alias per moved arm), the MCP tools under `code/lib/tool-bundle/tools` (the seed of the instance's tools nexus, with copies of the three libs they import, kept equal by `scripts/tool-bundle.py`), the marcs under `code/mar`. `code/version.json` is what replicates. The telegram reader's fibers live in the nexus beside the webhook route; its own settings, window and connections are kept in the instance's `telegram.json`, `telegram-recent.json`, `telegram-last.json` and `telegram-connections.json`, none of them in git. The executor is the fiber `exec.sig` in the nexus, its planners `plan-exec` and `plan-mirror` in the lib, and its record the instance's `exec-last.json`; `code/mar/auspex-action.hoon` is a copy of auspex's marc, since a guest distributes every marc it names. The lib's `system-prompt`, `analyst-prompt` and `refine-prompt` cords are `orrery-utils/common/generator-prompt.md`, `analyst-prompt.md` and `refine-prompt.md`, word for word, held to them by `scripts/prompt-drift.py`.
- `tests/lib/orrery.hoon`, `tests/lib/generator.hoon` and `tests/lib/nexus.hoon` are the unit suites, the last for the nexus's rules, run on a test desk by the vendored [hoon-test-kit](https://github.com/nisfeb/hoon-test-kit) in `scripts/hoon-test-kit/`, as `hoon-test.conf` says; `docs/hoon-testing.md` has the setup and what the mutation runs found.
- `scripts/` holds the gates, all against a dev ship: `api-matrix.py` (the story above, over HTTP), `key-matrix.py`, `mcp-matrix.py`, `page-smoke.py` with `page-test.js`, and `ship-share-matrix.py` across two ships.
- `docs/`: the design at `docs/superpowers/specs/2026-09-16-orrery-design.md` and the plans under `docs/superpowers/plans`; `docs/sharing.md`, `docs/keys.md`, `docs/mcp.md`; `docs/logging.md` for what the ship prints, what it records instead, and the quiet gate; `docs/releasing.md` for how a release propagates from the publisher to its subscribers; `docs/kernel` for the MCP discovery patch; `docs/spikes` for what was measured before a design was settled.

## Development

Development happens against a dev ship running grubbery, with the desk's code tree written to directly (`write-text` through the ball browser compiles at once, with no commit) and the owner cookie in a jar. Below, `$SHIP` is that ship's web address, `$JAR` its cookie jar from `POST /~/login`, and `$SHIP2` and `$JAR2` a second ship for the sharing gate. Nothing is released until every gate is green:

| gate | what it proves |
|---|---|
| `python3 scripts/code-closure.py code` | the code directory is closed under every marc and import a guest resolves; `--fill <grubbery desk>` vendors what is missing |
| `cmp code/lib/tools.hoon <grubbery checkout>/desk/gub/lib/tools.hoon` | the vendored tool types equal the kernel's, or every tool call breaks |
| `python3 scripts/prompt-drift.py <orrery-utils checkout>/common` | the prompt cords in the lib equal the shared prompt files word for word |
| `scripts/hoon-test-kit/hoon-test.sh <pier>` on a fake ship with the `%orrery-test` desk (`docs/hoon-testing.md`) | the unit suites, in about 17 s with no dojo |
| `scripts/hoon-test-kit/hoon-mutate.py <pier> --since <last release>` | every break a mutant makes in the arms changed since then is caught, or triaged in `docs/hoon-testing.md` |
| `node scripts/page-test.js` | the page's render tests, no ship needed |
| `python3 scripts/api-matrix.py $SHIP $JAR` | the HTTP API, the story above end to end, twice in a row; run it first, since it deletes the bodies the sharing gate shares |
| `python3 scripts/key-matrix.py $SHIP $JAR` | what a scoped key can and cannot see and do |
| `python3 scripts/mcp-matrix.py $SHIP $JAR` | the tools, checked against the HTTP API's answers |
| `python3 scripts/page-smoke.py $SHIP $JAR` | the page and its assets are served |
| `python3 scripts/ship-share-matrix.py $SHIP $JAR $SHIP2 $JAR2` | sharing across two ships, read mode and edit mode |

Each prints `ALL OK` or names the first check that failed.

A release that changes start-up, crash handling or anything read from stored state is also tested as an upgrade and against a refusing weir, on a fake ship with the stock grubbery kernel (the rules are in the shared note on grubbery crash loops). For the upgrade, put the previous release's code on the ship and feed it odd data through its own routes with `scripts/upgrade-seed.py $SHIP $JAR`. Then write the new code over it and run `scripts/ship-watch.py <worker pid> $SHIP $JAR 5`: for five minutes the worker's CPU stays idle between probes, the instance's bang stays null and the version route answers. For the weir, take `/sys/behn/`, then `/sys/bowl.sig`, out of the instance's poke weir (the explorer's `del-weir-road`, then `reload-nexus`) and watch the same way: orrery must park, not spin. Put each road back and reload after. A by-hand pass on `/apps/orrery` with the owner cookie closes a release: the views render, a retract and a move take effect, a settings save round-trips, and a write from a second client refreshes the page through the beacon. The release itself is a bump of `code/version.json`; `docs/releasing.md` says why that number is the whole mechanism and how to tell a release that landed from one that did not.

## Family

[lattice](https://github.com/nisfeb/lattice), [auspex](https://github.com/nisfeb/auspex) and [calendar](https://github.com/nisfeb/calendar) are desks in the same shell, installed the same way; orrery's executor sends mail through auspex and keeps its tasks and events in the calendar. [orrery-utils](https://github.com/nisfeb/orrery-utils) holds the shared prompts, the generator bench, the Telegram bot the ship's reader replaced, and the client guide.
