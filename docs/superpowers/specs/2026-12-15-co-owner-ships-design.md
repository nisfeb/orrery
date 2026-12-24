# Trusted Co-Owner Ships (Phase 1: Primary + Delegates)

One person may run several Urbit ships—for example, a personal ship, a work ship, and a social ship—and switch between them throughout the day. Orrery's existing body and sphere sharing (`docs/sharing.md`) models **two different people** (each with their own `person/me`, filtered sensitive attributes, separate corrections, and re-approval of actions). It cannot give a second ship equal owner control.

This spec adds **co-owner ships** to Orrery: one ship stays the **primary** (single canonical store, single generator/executor/readers), and any other ship you control can be paired as a **delegate** that acts on the primary's Orrery with full owner visibility and control over the Web UI, Talon, HTTP API, live beacon, and MCP tools.

Implementation is split into two clean slices:
- **Slice 1a:** Trust/pairing, Ames RPC proxy, HTTP API, Web UI, Talon bearer-key forwarding, and live beacon fan-out.
- **Slice 1b:** All 16 `orrery_*` MCP tools on delegate ships.

## Goals & Non-Goals

**Goals (Phase 1):**
- Full owner access from any paired delegate ship: read everything (including `policy.sensitive` and private rows), observe, retract, correct, merge, delete, propose/approve/claim/dismiss/move actions, refine drafts, run `/instruct`, submit dumps, and manage settings/policy/schema/rules/watches/templates/sharing.
- Seamless Talon and bearer-key support on delegate ships: bearer tokens are forwarded to the primary's `+identify` so Talon works against any of your ships with its exact key scope preserved.
- Live updates on delegate ships: the existing `/beacon/rev` SSE stream (`orrery.js`) updates within a few seconds (~3–4s end-to-end) of any change on the primary ship, regardless of which ship originated it.
- Full MCP support (Slice 1b): all 16 `orrery_*` MCP tools work transparently when an assistant connects to a delegate ship's MCP server, without altering standing approval rule matching.
- Zero split-brain and zero double-execution: background fibers (generator, executor, readers, calendar mirror, brief, nudges, watches, feeds) run only on the primary ship.
- Clear owner attribution: HTTP owner writes from a delegate ship are forced to `owner/<~ship>` in observations, action histories, and the audit log, while still counting everywhere as the owner (`+owner-by`) and sharing action-claim ownership across your own ships. MCP writes keep `by: "mcp"` (or caller's explicit non-owner `by`) so standing rules keep matching identically, while noting the delegate ship in the audit log.
- Primary-authoritative trust boundary: only the primary ship (with its local owner cookie) can add/revoke co-owner ships, mint/revoke client keys (`POST/DELETE /api/clients`), or export/import full backups (`GET /api/export`, `POST /api/import`). A delegate can disconnect itself locally, but cannot widen trust, create persistent backdoor keys, or replace the primary's store.
- Zero new `weir.json` roads (no new Permits consent prompt beyond the existing `/orrery/` usergroup key).

**Non-Goals (deferred to Phase 2 if ever needed):**
- Active-active multi-master replication or offline write queueing on delegate ships.
- Forwarding local inputs from delegate ships (a delegate ship's own Tlon chats, Auspex mail, Calendar, or Lattice pages) into the primary ship.
- Routing outbound executor actions (e.g., sending a Tlon DM or Auspex mail *from* the work ship rather than the primary).
- Fanning out `/sys/push` notifications to delegate ships.

---

## State Layout & On-Load Rows

Trust state and telemetry are strictly separated so concurrent status updates can never clobber a revoke or disconnect.

### Files & Directories (all registered in `on-load` so reloads never drop them)
| Path | Type | Writer | Purpose |
|---|---|---|---|
| `/owners.json` | `[%fall %& [/ %'owners.json'] [[/ %json] [%o ~]]]` | `main.sig` **only** | Authoritative trust record (role + paired ships + `pair_id`). |
| `/owner-offers.json` | `[%fall %& [/ %'owner-offers.json'] [[/ %json] [%o ~]]]` | `main.sig` **only** | Pending incoming co-owner offers (max 5). |
| `/owner-status.json` | `[%fall %& [/ %'owner-status.json'] [[/ %json] [%o ~]]]` | `rpc.sig` **only** | Telemetry (`last_seen`, `primary_version`, `error`, `permission_wait`). Never read by any access check. |
| `/rpc-seen.json` | `[%fall %& [/ %'rpc-seen.json'] [[/ %json] [%a ~]]]` | `rpc.sig` **only** | Bounded ring of recent mutating `(src, id)` pairs (last 500) for replay/restart dedupe. |
| `/rpc.sig` | `[%fall %& [/ %'rpc.sig'] [[/ %sig] ~]]` | Fiber | Sole cross-ship RPC sender/receiver + primary beacon fan-out + delegate beacon mirror. |
| `/rpc-jobs` | `[%fall %\| /rpc-jobs empty-dir:loader]` | Ephemeral fibers | Per-request execution jobs on primary (depth 1, matching `/requests`). |
| `/mcp-reply` | `[%fall %\| /mcp-reply empty-dir:loader]` | `rpc.sig` **only** | Short-lived MCP reply files on delegate (Slice 1b), swept after read / >2 min. |

**Export / Import exclusion:** `owners.json`, `owner-offers.json`, `owner-status.json`, and `rpc-seen.json` are excluded from **both** `export-docs` and `share-docs` (`code/lib/orrery.hoon:15323-15406`), so:
- Exporting a primary backup and restoring it on another ship never leaks co-owner trust.
- Importing a backup onto a primary ship does not silently wipe its active co-owner pairings.

### `owners.json` Schema (Single Trust File, Mutually Exclusive Roles)
- **Standalone / Primary mode** (`primary` absent):
  ```json
  {
    "ships": {
      "~work-ship": {
        "pair_id": "p-7a9c2f",
        "label": "work",
        "added": "2026-12-15T16:00:00Z",
        "base": "/apps/shell/desks/orrery.desk/desk/data/orrery.orrery_app"
      }
    }
  }
  ```
- **Delegate mode** (`primary` present; `ships` empty):
  ```json
  {
    "primary": "~personal-ship",
    "pair_id": "p-7a9c2f",
    "base": "/apps/shell/desks/orrery.desk/desk/data/orrery.orrery_app",
    "connected": "2026-12-15T16:00:05Z"
  }
  ```
- **`owner-offers.json`** (keyed by host `@p`, max 5):
  ```json
  {
    "~personal-ship": {
      "host": "~personal-ship",
      "pair_id": "p-7a9c2f",
      "base": "/apps/shell/desks/orrery.desk/desk/data/orrery.orrery_app",
      "label": "work",
      "at": "2026-12-15T16:00:00Z"
    }
  }
  ```

### Topology & Precondition Invariants
- **No self-pairing:** A ship cannot add itself (`400`).
- **No chaining / cycles:**
  - A delegate cannot add co-owners (`403 co-owners can only be managed on the primary ship`—consistent locally and via RPC).
  - A primary with one or more co-owners (`ships` non-empty) cannot accept an offer to become a delegate (`409 remove your co-owners before connecting to another primary`).
- **No overlapping person-to-person shares between the paired ships:**
  - Both `POST /api/owners` (on primary) and `POST /api/owners/accept` (on delegate) refuse with `409 end existing body/sphere shares with ~<ship> before pairing as co-owners` if `shares.json`, `ship-remotes.json`, `sphere-shares.json`, or `sphere-follows.json` currently link the two ships. Otherwise the primary would treat the delegate simultaneously as another person and as `owner`.
  - If the delegate has active shares with *other* ships (third parties), the UI accept prompt warns that those shares/feeds will pause while connected to the primary.
- **Local data preserved:** Entering delegate mode never deletes local bodies, actions, or settings; disconnecting restores the local view intact.
- **Cap:** At most 16 co-owner ships per primary.

---

## Pairing Handshake & Lifecycle

Every pairing message carries a unique `pair_id` (minted on `POST /api/owners`) so out-of-order Ames deliveries can never undo a newer pairing. All trust mutations go through `main.sig`.

1. **Primary invites** (`POST /api/owners`, primary local owner cookie only):
   - Body: `{"ship": "~work-ship", "label": "work"}` (`label` optional, 0–64 bytes).
   - Validates `@p`, not `our`, not a delegate (`403`), no existing body/sphere shares with target (`409`), under cap (`409`).
   - Pokes `main.sig` (`op: "owner-add"`) to mint `pair_id` and record `~work-ship` in `owners.json`.
   - `groups.sig` watches `owners.json` (new `keep:io /ow (rf 0 / %'owners.json') ~` alongside `/sh` and `/ss`, with `take-groups-news` updated and `put-groups` taking `owners` as a 4th argument) and emits `/orrery/orrery-owners` into `groups.json`:
     - `members`: every ship in `owners.json`'s `ships` map
     - `poke`: `["/rpc.sig"]`
     - `peek`: `[]`, `make`: `[]`
   - Queues `{"action": "owner-offer", "pair_id", "base": "<primary install path>", "label": "work"}` in `/outbox` to `~work-ship`'s `/shares.sig` (already `/public`).

2. **Delegate receives offer**:
   - `shares.sig` validates transport `src`, pokes `main.sig` (`op: "owner-offer"`) to store it in `owner-offers.json` (overwriting any older offer from `src` with the newer `pair_id`), and logs in `/tr/inbox`.
   - Declining (`POST /api/owners/decline`, `{"host": "~personal-ship"}`) drops the offer via `main.sig`.

3. **Delegate accepts** (`POST /api/owners/accept`, delegate local owner cookie only):
   - Body: `{"host": "~personal-ship"}`.
   - Checks offer exists (`404`), no co-owners of its own (`409`), no existing shares with `host` (`409`).
   - Pokes `main.sig` (`op: "owner-accept"`) to write `owners.json` (`primary`, `pair_id`, `base`, `connected`), remove the offer from `owner-offers.json`, and bump local `/beacon/rev` (forcing UI cache invalidation).
   - `groups.sig` writes `/orrery/orrery-owners` into `groups.json` with `members: ["~personal-ship"]`, `poke: ["/rpc.sig"]`.
   - **Permits note:** The shell derives usergroups under `/orrery/` only once `/orrery/` is approved on `/apps/grubbery/permits` on both ships. While waiting for the shell to apply `/orrery/orrery-owners` (or for the owner to approve `/orrery/` on Permits), `owner-status.json` marks `permission_wait: true` so the UI shows `"waiting for /orrery/ permission on Permits"` instead of a generic `"unreachable"` error.
   - Queues `{"action": "owner-accept", "pair_id", "base": "<delegate install path>"}` in `/outbox` to primary's `/shares.sig`.
   - Primary receives `owner-accept` from `src`: if `src` is in `owners.json` with matching `pair_id`, updates `base` via `main.sig`, and pokes `rpc.sig` to send an initial `{action: "beacon", pair_id, rev, version}` (retried briefly—e.g. 5s, 15s, 30s—until acknowledged or next write, handling the shell group-derivation race).

4. **Primary revokes** (`DELETE /api/owners/<ship>`, primary local owner cookie only):
   - Pokes `main.sig` (`op: "owner-drop"`) to remove `<ship>` from `owners.json`. `groups.sig` immediately removes `<ship>` from `/orrery/orrery-owners`.
   - Queues `{"action": "owner-revoke", "pair_id"}` in `/outbox` to `<ship>`'s `/shares.sig`.
   - On receiving `owner-revoke` from `src`: delegate pokes `main.sig` (`op: "owner-revoked"`) which:
     - Drops any matching offer in `owner-offers.json` (preventing a stranded offer if revoked before accept).
     - If currently connected to `src` with matching `pair_id`, clears `primary` in `owners.json`, bumps local `/beacon/rev`, and wakes sleeping background fibers.
     - Ignores `owner-revoke` with a stale `pair_id`.
   - If the delegate was offline >24h and the outbox dropped `owner-revoke`, the next `rpc-req` from the delegate receives a `403` / `rpc-unpaired` reply (or Ames veto), surfacing a clear `"revoked by primary"` state in `owner-status.json` with a one-click Disconnect button.

5. **Delegate leaves** (`POST /api/owners/leave`, delegate local owner cookie only):
   - Pokes `main.sig` (`op: "owner-leave"`) to clear `primary` in `owners.json` and bump local `/beacon/rev`.
   - `groups.sig` removes `/orrery/orrery-owners`.
   - Wakes sleeping local background fibers (`sync.sig`, `reconcile.sig`, `parks.sig`, `exec.sig`, `gen.sig`, `brief.sig`, `nudge.sig`, `watch.sig`) so none stay asleep on 12-hour timers.
   - Queues `{"action": "owner-leave", "pair_id"}` in `/outbox` to primary's `/shares.sig`.
   - Primary removes `src` from `owners.json` only if `pair_id` matches (ignoring stale leaves).

---

## Ames RPC Protocol (`/rpc.sig` + `/rpc-jobs/<ship>-<id>`)

All cross-ship traffic flows through the single long-lived `/rpc.sig` fiber on each ship, using `[/ %json]` for cross-version resilience during desk upgrades (base64 is needed for only one small binary route: `GET /api/brief/map`).

### Flow-Leak Prevention & Non-Blocking `/rpc.sig`
- **No ephemeral Ames sends:** Ephemeral `/requests/*` and `/rpc-jobs/*` fibers **never** poke `/sys/gall/` directly (which would bake their unique fiber path into the gall wire and leak thousands of unclosed Ames flows/day). Instead, they send a local poke to `/rpc.sig`, and **only `/rpc.sig`** sends cross-ship pokes.
- **Hour-bucketed 3-lane wires:** Modeled on `+loc-wire` (`code/lib/orrery.hoon:10472-10482`), `/rpc.sig` sends on rotating hourly wires split into 3 fixed lanes per peer:
  - `/rpc-poke/<ship>/<hour>/fast` — standard GET/POST/PUT/DELETE requests & replies
  - `/rpc-poke/<ship>/<hour>/slow` — slow LLM/network routes (`/instruct`, `/refine`, `/reins/test`)
  - `/rpc-poke/<ship>/<hour>/beacon` — primary-to-delegate beacon rev wakes
  This caps Ames flows at **3 per hour per peer (~72/day)** while preventing slow/large responses from head-of-line blocking quick approvals or beacon wakes.
- **Crash-proof `/rpc.sig` loop:**
  - Never blocks on `remote-poke-wait` or unbounded `poke-soft`. All remote pokes and local `/requests/<id>` reply deliveries use non-blocking `send-dart:io`.
  - Uses a custom `take` loop that silently drops `%pack` and `%veto` events (never calling `take-poke-from:io`, which crashes on a stray `%veto` and would trigger `rise-later` 1–60 min backoff for all co-owners).
  - Spawns `/rpc-jobs/<ship>-<id>` using `make-soft:io` (never `make:io`), validates `id` is a sane `@ta` knot (<=64 bytes), and caps concurrent live jobs per ship at **16** (answering `429` if over cap).

### Preventing Offline Write Queueing & Duplicate Execution
Ames persistently retries pokes while a target ship is unreachable; timing out an HTTP request on a delegate does **not** recall the Ames poke. To prevent stale writes from firing hours later or running twice:
1. **Request expiry:** Every `rpc-req` carries `expires_at` (delegate `now + 30s` for standard routes, `now + 150s` for slow routes). On arrival, the primary rejects any request where `now > expires_at + ~s60` (60s clock-skew grace) with `408 'request expired in transit'` without running it.
2. **Idempotency / dedupe ring:** For mutating requests (`POST`, `PUT`, `DELETE`), `/rpc.sig` checks `(src, id)` against `/rpc-seen.json` (last 500 entries) before spawning a job. A duplicate `(src, id)` (from Ames replay or a job restarted on reload) is dropped instead of re-executed.
3. **Reload safety on `/rpc-jobs`:** On rise, if `prod` is non-empty (crashed or restarted mid-job), `/rpc-jobs/<ship>-<id>` immediately sends a `500 'primary job crashed or restarted'` reply via `/rpc.sig` and exits without re-running the handler.
4. **Honest 504 & GET-only Retry:** If a mutating request times out on the delegate (`504`), the error message states `"primary ship ~<ship> did not answer in time; check whether the change landed before trying again"`, and the UI banner's Retry button only retries idempotent `GET` requests.

### Wire Format (`[/ %json]`)

**Request (`delegate:/rpc.sig -> primary:/rpc.sig`):**
```json
{
  "action": "rpc-req",
  "pair_id": "p-7a9c2f",
  "id": "<unique @ta: eyre-id or mcp nonce>",
  "caller": "http" | "mcp",
  "auth": "owner" | "bearer",
  "token": "<bearer token, only when auth == bearer>",
  "meth": "GET" | "POST" | "PUT" | "DELETE",
  "suffix": ["api", "actions", "act-123"],
  "args": [["status", "proposed"]],
  "body": "<raw utf-8 json text>",
  "expires_at": "2026-12-15T16:25:30Z"
}
```

**Reply (`primary:/rpc.sig -> delegate:/rpc.sig`):**
```json
{
  "action": "rpc-reply",
  "pair_id": "p-7a9c2f",
  "id": "<same id>",
  "caller": "http" | "mcp",
  "code": 200,
  "headers": [["content-type", "application/json"], ["cache-control", "no-store"]],
  "body": "<utf-8 text, or base64 if encoding == b64>",
  "encoding": "utf8" | "b64",
  "rev": 412,
  "version": 160
}
```

### Zero Handler Duplication (`sink` Abstraction)
Every HTTP API handler in `code/nex/orrery/app.hoon` currently sends via one of three API senders (`send-json`/`send-err`, `serve-brief-map`, `serve-export`; `serve-file` is static and always local, and `serve-export` is primary-only). Two dump handlers (`app.hoon:13490`, `13520`) also use `eyre-id` as a nonce.

Replace `eyre-id=@ta` in the API dispatcher with:
```hoon
+$  sink
  $%  [%eyre id=@ta]
      [%rpc ship=@p pair=@ta base=path id=@ta caller=@tas lane=@tas]
  ==
```
with a helper `++sink-id |=(s=sink id.s)` for the dump nonce sites, and run `/rpc-jobs/<ship>-<id>` at **depth 1** (matching `/requests/<eyre-id>`):
- Every `(rf 1 ...)` and `(rv 1 ...)` path resolves identically with zero path-depth refactoring.
- For `%eyre`, `send-raw` calls `send-simple:srv` identically to today.
- For `%rpc`, `send-raw` packages `rpc-reply` (base64-encoding only `image/png` from `serve-brief-map`), attaches current `rev` and `version:orr`, and pokes local `/rpc.sig` (`op: "send-reply"`) which transmits it on `lane` without blocking.

### Delegate HTTP Flow (`/requests/<eyre-id>`)
1. **Static assets** (`%get-page`, `%get-css`, `%get-js`) are served locally from the delegate's desk—fast, and ensures the UI loads even when the primary is offline.
2. **Webhook:** `POST /apps/orrery/telegram` is not proxied (`409 delegate mode; point webhook at primary ship`).
3. **Local auth & CSRF:**
   - Check local Eyre owner cookie (`authenticated.req && src == our`).
   - If absent, check `Authorization: Bearer <token>`. If present, forward as `auth: "bearer", token` to the primary (so Talon and scoped clients work seamlessly against any of your ships!). If neither cookie nor bearer header is present, answer `403 forbidden` locally.
   - Run `request-refusal` (CSRF headers, content-type, body size) locally before sending anything over Ames.
4. **Local-only routes (never proxied):**
   - `GET /api/owners` — returns local delegate status (merging `owners.json`, `owner-offers.json`, `owner-status.json`, and `local_version`).
   - `POST /api/owners/accept`, `POST /api/owners/decline`, `POST /api/owners/leave`.
   - `POST /api/owners`, `DELETE /api/owners/<ship>` — refused locally with `403 co-owners can only be managed on the primary ship`.
   - `GET /api/export`, `POST /api/import` — refused locally with `403 export and import must be run on the primary ship`.
   - `POST /api/clients`, `DELETE /api/clients/<id>` — refused locally with `403 client keys can only be minted or revoked on the primary ship`.
5. **Proxied routes (every other `/api/*` route):**
   - Pick lane & timeout:
     - **Standard (`fast` lane, 30s timeout):** all reads and fast writes, including `%post-generate` and `%post-dump` (which enqueue work and return immediately).
     - **Slow (`slow` lane, 150s timeout):** `%post-instruct` (whose internal model timeout is 120s), `%post-actions-refine`, `%post-reins-test`.
   - Poke local `/rpc.sig` (`op: "send-req"`) with `id = eyre-id` and wait for local reply poke from `/rpc.sig` or timeout timer.
   - On reply: cancel timer, decode body (utf8 or b64), send via `send-simple:srv`.
   - On timeout: answer `504` (with the write-warning text for non-GETs) and poke `/rpc.sig` to record the timeout in `owner-status.json`.

### Primary RPC Guardrails (`/rpc-jobs/<ship>-<id>`)
1. Confirm `src` is in `owners.json`'s `ships` with matching `pair_id` (else reply `403 'co-owner access revoked'`).
2. **Primary-only route blocklist (refused with `403`):** `%post-owners`, `%delete-owners`, `%post-owners-accept`, `%post-owners-decline`, `%post-owners-leave`, `%get-export`, `%post-import`, `%post-clients`, `%delete-clients`.
3. **Caller-specific auth & allowlist:**
   - If `auth == "bearer"`: run primary's normal `+identify` on `token` against primary's `clients.json`. Scope enforcement, sensitive-attribute veiling, and `by` stamping apply identically to calling the primary directly.
   - If `auth == "owner"` and `caller == "http"`: construct `act = [owner=%.y by=(cat 3 'owner/' (scot %p src)) scope=~]`.
   - If `auth == "owner"` and `caller == "mcp"` (Slice 1b): enforce the MCP route allowlist (excluding policy, pause, sharing, keys, templates, co-owners, export/import per `docs/mcp.md`), and construct `act` with MCP attribution rules below.
4. For slow routes (`%post-instruct`, `%post-actions-refine`), re-verify `src` is still in `owners.json` right before committing any writer poke, so a mid-flight revoke stops the write.

---

## Owner Attribution, Claims & Standing Rules

- **HTTP owner writes (`caller: "http"`, `auth: "owner"`):**
  - Primary **always forces** `by` to `'owner/~<ship>'`—overriding `'page'`, `'owner'`, or blank `by` sent by `orrery.js` (`orrery.js:2633, 2642, 2670, 2820`)—across `serve-observe`, `serve-act`, `serve-set-action`, `serve-retract`, `serve-correct`, `serve-assign`, `serve-mark`, `serve-due`, `serve-instruct`, `serve-set-preferences`, `serve-dump`, and `hand-by`.
  - Local owner requests on primary keep existing behavior (`'owner'` / `'page'`).
- **`+owner-by` in `code/lib/orrery.hoon`:**
  ```hoon
  ++  owner-by
    |=  by=@t
    ^-  ?
    ?|  =('owner' by)
        =('user' by)
        =('http' by)
        &(=('owner/' (end [3 6] by)) ?=(^ (slaw %p (rsh [3 6] by))))
    ==
  ```
- **Reserved key names:** `de-mint` in `code/lib/orrery.hoon` adds a prefix check rejecting any key whose `by` starts with `'owner/'` (in addition to exact matches in `reserved-by` and `'~'`).
- **Cross-ship action claims (`+move-refusal`, `code/lib/orrery.hoon:1602-1618`):**
  - When checking `?:(|(=(who hold) !live) ~ \`no)`, treat any two actors where **both** `(owner-by who)` and `(owner-by hold)` are true as the same claimant, so an action claimed from `~work-ship` can be completed or failed from `~personal-ship` (and vice versa).
- **MCP attribution & standing rules (Slice 1b):**
  - Delegated MCP writes default `by` to `'mcp'` (or preserve the caller's explicit `by`, rejecting any `owner` / `owner/...` / `~...` value), and record the originating delegate ship in the writer audit log (`via: ~work-ship`).
  - Because `by` stays `'mcp'` (not `'mcp/~work-ship'`), existing standing approval/propose rules (`orrery.hoon:1761`, exact `by` match) continue firing with zero change in security posture.
- **UI display (`byWho` in `orrery.js:336-341`):**
  - Format `owner/~work-ship` cleanly as `you (~work-ship)` (or `you (work)` when a label is set) instead of raw `owner/~work-ship`.
- **Sphere & situation sharing:**
  - Because `owner/~<ship>` passes `+owner-by` and uses a local source (not `source.kind == "ship"`), facts and `shared-with` rows written from any of your delegate ships flow out to spheres/situations shared with other people exactly as if written on the primary.

---

## Live Beacon Fan-Out (Integrated into `/rpc.sig`)

No separate beacon fiber is needed—`/rpc.sig` handles both directions as the single owner of cross-ship traffic and delegate beacon mirroring:

1. **On primary (`/rpc.sig`):**
   - `keep`s `/beacon/rev` locally.
   - When `/beacon/rev` moves and `owners.json` has one or more co-owners, settles for **1 second** (coalescing write bursts), then sends `{action: "beacon", pair_id, rev, version}` non-blocking on each co-owner's `/beacon` hourly wire.
2. **On delegate (`/rpc.sig` — sole writer of mirrored `/beacon/rev`):**
   - When receiving `beacon` from `src == primary` (matching `pair_id`), or an `rpc-reply` carrying a higher `rev`, writes `rev` to local `/beacon/rev` and updates `owner-status.json` (`last_seen`, `primary_version`, clears `error`/`permission_wait`).
   - Open browser tabs and Talon sessions receive the local SSE event and refresh (~3–4s end-to-end: 1s settle + Ames hop + ~2s state fetch).
   - On mode switches (`accept`, `leave`, `revoke`), `main.sig` bumps local `/beacon/rev` and `orrery.js` resets `lastRev = null` and clears cached view state so `GET /api/state?rev=` never falsely returns `same: true` with stale primary data.

---

## Mixed-Ship Routes & Background Fiber Gating

### Mixed-Ship Route Fixes
- **Calendar picker (`orrery.js:2477`):** Currently fetches `/apps/calendar/calendars.json` directly from whichever ship serves the page, which on a delegate would list the *delegate's* calendars while saving the chosen ID to the *primary*. Add `GET /api/calendar/calendars` to Orrery (peeking the local calendar desk's calendars list on the primary, proxied like every other `/api/*` route) and switch `fillCalendars()` to call `API + '/calendar/calendars'`.
- **Lattice integration (`POST /api/follow`):** Continues reading the primary ship's Lattice (noted in the UI/docs as a Phase 1 boundary; Lattice on a delegate ship stays local until Phase 2).

### Background Fiber Gating on Delegate Ships
While `owners.json` has a non-empty `primary`:
- **Active fibers (6):** `main.sig`, `web.sig`, `shares.sig`, `groups.sig`, `tell.sig`, `rpc.sig` (plus ephemeral `/requests/*`).
- **Idle fibers (21):** `sync.sig`, `gen.sig`, `reconcile.sig`, `telegram.sig`, `chat.sig`, `mail.sig`, `read.sig`, `dump.sig`, `browse.sig`, `follow.sig`, `leave.sig`, `watch.sig`, `weather.sig`, `feed.sig`, `armillary.sig`, `location.sig`, `parks.sig`, `nudge.sig`, `review.sig`, `brief.sig`, `exec.sig`.
- Every idle fiber checks `is-delegate` (1 cheap local peek of `owners.json`) as the first step of its pass—including the four fibers watching `/beacon/rev` (`gen`, `reconcile`, `feed`, `exec`)—and skips immediately.
- On `leave` or `revoke`, those fibers are poked awake so long-interval fibers (`reconcile`, `parks`) resume without waiting up to 12 hours.

---

## Slice 1b: MCP Tools on Delegate Ships

All 16 tools in `code/lib/tools/orrery-*.hoon` share `code/lib/orrery-mcp.hoon` (`om`). Slice 1b routes them through the same `/rpc.sig` pipeline so the `mcp` nexus never needs `/sys/ames/ships/` or `/sys/gall/` in its weir:

1. **HTTP parity additions on primary:**
   - `GET /api/state?brief=1` already exists (`code/nex/orrery/app.hoon:1875-1877`).
   - Add `GET /api/brief` (returning `brief-json:orr` + `last_brief`, matching `orrery_brief`).
   - Add `POST /api/watches` (upsert one watch atomically) and `DELETE /api/watches/<id>` (remove one watch atomically) so `orrery_watches` is 1 round-trip and race-free instead of GET+PUT of the full list.
   - Map `orrery_search` to `GET /api/query` (not `/api/search`, which is Brave Search settings).
2. **Subscribe-before-poke rendezvous in `orrery-mcp.hoon`:**
   - Each tool checks `owners.json` locally (1 peek, <1ms). If `primary` is empty, runs locally unchanged.
   - If `primary` is set:
     1. Generate unique nonce `id`.
     2. **First**, call `keep:io` on `/mcp-reply/<id>` (preventing the fast-reply race where a reply lands before subscription).
     3. **Second**, poke local `/rpc.sig` with `{op: "mcp-call", id, req}` and start a 30s timeout timer.
     4. `/rpc.sig` forwards `rpc-req` (`caller: "mcp"`, `auth: "owner"`) to primary on the `fast` hourly lane.
     5. Primary enforces the MCP route allowlist (matching `docs/mcp.md`: state, brief, body, resolve, query, rows, observe, retract, correct/corrections, merge, act, actions, rules, watches, schema, preferences; blocking policy, pause, sharing, keys, templates, co-owners, export/import) and sends `rpc-reply` back.
     6. Delegate's `/rpc.sig` writes `/mcp-reply/<id>`, waking the tool's `keep`. The tool reads the reply, pokes `/rpc.sig` to cull `/mcp-reply/<id>`, and returns `[%text body]` or `[%error msg]`.
   - **Weir note:** Works out-of-the-box when the `mcp` tools child holds the whole ball (`docs/mcp.md:49`); a scoped tools child needs peek on `owners.json` and `/mcp-reply/*` plus poke on `/rpc.sig`.

---

## UI & UX Changes (`orrery.js`, `orrery.css`)

1. **Co-owner Ships card** (on `#sharing` and linked from `#settings`):
   - **Primary / standalone:** lists paired co-owner ships (`~ship`, label, added date, last seen from `owner-status.json`) with **Revoke**; add form (`~ship` + optional label); incoming offers (when standalone with no co-owners) with **Accept** / **Decline** and warnings if local data or third-party shares exist.
   - **Delegate:** shows `Connected as co-owner to ~primary-ship`, `last_seen`, version match status, `permission_wait` or error status, and **Disconnect** (`POST /api/owners/leave`). Disables/hides primary-only controls (add/revoke co-owners, mint/revoke keys, export/import) with a clear note linking to `~primary-ship`.
2. **Top-bar delegate indicator:**
   - Compact badge `via ~personal-ship` linking to the Co-owner card.
   - Clear status banners for:
     - `Waiting for /orrery/ permission on Permits` (when `permission_wait` is true).
     - `Primary ship ~personal-ship is unreachable` (with **Retry** for GETs only, and **Disconnect**).
     - `Primary ship ~personal-ship revoked co-owner access` (with **Disconnect**).
     - Subtle version-mismatch notice when `local_version !== primary_version`.

---

## Verification & Test Plan

1. **Offline Hoon unit tests (`tests/lib/orrery.hoon`):**
   - `+owner-by` accepts `'owner'`, `'user'`, `'http'`, `'owner/~zod'`, `'owner/~sampel-palnet'`; rejects `'owner/'`, `'owner/not-a-ship'`, `'~zod'`, `'mcp'`.
   - `move-refusal` allows `'owner'` and `'owner/~zod'` to complete/fail each other's live claims, while still blocking non-owner actors.
   - `de-mint` rejects `by` starting with `'owner/'`.
   - `put-groups` emits `/orrery/orrery-owners` for primary (`ships`) and delegate (`primary`), omits when empty, preserves `/public` and share groups.
   - `owners.json` / `owner-offers.json` / `pair_id` codecs, topology invariants (self-add, chaining, cap of 16, overlapping shares refusal), `export-docs` and `share-docs` exclusion.
   - `rpc-req` expiry check and `(src, id)` dedupe ring behavior.
2. **Two-ship integration gate (`scripts/co-owner-matrix.py`):**
   - **Slice 1a:**
     - Pair Ship A (primary) and Ship B (delegate); verify overlapping-share precondition blocks pairing until shares are ended.
     - Verify full owner read & write parity from Ship B (sensitive attrs, private rows, observe/retract/correct/merge/delete, actions/approve/claim/done); assert `by` is forced to `'owner/~<shipB>'` even when payload sends `by: 'page'`, and passes `+owner-by`.
     - Verify cross-ship owner claim handoff (claim on Ship B, complete on Ship A and vice versa).
     - Verify Talon/bearer key forwarding: mint scoped key on Ship A -> call Ship B with `Authorization: Bearer` -> succeeds within scope, refuses out-of-scope with 403/404.
     - Verify primary-only boundary: `POST/DELETE /api/owners`, `POST/DELETE /api/clients`, `GET /api/export`, `POST /api/import` return `403` on Ship B.
     - Verify `GET /api/calendar/calendars` on Ship B returns Ship A's calendars.
     - Verify live beacon: write on Ship A -> Ship B's `/beacon/rev` advances; verify no Ames flow explosion across repeated calls.
     - Verify expiry & dedupe: expired `rpc-req` returns `408`; replayed mutating `(src, id)` does not run twice; malformed/duplicate job id does not crash `/rpc.sig`.
     - Verify out-of-order `pair_id`: stale revoke/leave does not break a newer pairing; revoke before accept clears the pending offer.
     - Verify disconnect & revoke: local `/beacon/rev` bumps so `GET /api/state?rev=` does not return stale `same: true`; Ship B's preserved local store returns cleanly; background fibers stay idle while connected and wake on leave.
     - Verify zero new `weir.json` roads and `scripts/quiet-gate.py` passes on both ships.
   - **Slice 1b:**
     - Verify all 16 `orrery_*` MCP tools on Ship B read/write Ship A's store, `orrery_watches` adds/removes atomically, standing `propose` rule on `by: "mcp"` still fires, and disallowed routes are blocked on `caller: "mcp"`.
