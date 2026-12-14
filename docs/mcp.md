# The MCP tools

Orrery's sixteen tools give an analyst on the ship's MCP server the owner's views and writes over the HTTP API, apart from the routes under What stays on HTTP below. They live in `code/lib/tools` and run on the mcp nexus's tools child, reading the instance by absolute peek and writing through the one poke road to the writer.

## Calling them

- Through `call_tool`, on every kernel: `tools/call` with the name `call_tool` and the arguments `{"tool_name": "orrery-state", "tool_args": {...}, "path": "/apps/shell.shell/desks/orrery.desk/desk"}` (and the file names `orrery-body`, `orrery-resolve`, `orrery-search`, `orrery-brief`, `orrery-rows`, `orrery-observe`, `orrery-retract`, `orrery-correct`, `orrery-merge`, `orrery-act`, `orrery-actions`, `orrery-rules`, `orrery-watches`, `orrery-schema`, `orrery-preferences`). The answer is the tool's own, errors included.
- Not by path: a `tools/call` name that is a path (`/apps/shell.shell/desks/orrery.desk/desk/code/lib/tools/orrery-state`) worked on older kernels, and a newer kernel refuses it, since such a name ran any source it named.
- By name, once the kernel discovery patch in `docs/kernel` is released: `list_tools` and the tools tree advertise them under `apps/orrery.desk`, and `call_tool` takes `orrery_state` and its siblings. `tools/list` itself stays the kernel's three-tool protocol allowlist by design.
- `scripts/mcp-matrix.py` is the gate: the section 8 scenario through the tools, checked against the HTTP API.

## The tools

| tool | parameters | answers |
|---|---|---|
| `orrery_state` | `at`, `kind`, `brief` | the state view: bodies with attributes and involvements, open situations, open actions, the beacon, the schema. With `brief` true, the view an assistant should read first: values without provenance, the open situations with what each needs, the open actions small, the kinds' attribute names; a tenth the size |
| `orrery_body` | `id`, `at` | one body: record, attributes, involved, open actions about it, the timeline |
| `orrery_resolve` | `q` | bodies whose name or alias matches, exact first |
| `orrery_search` | `q`, `kind`, `sphere`, `since`, `limit` | full-text substring/token search across body names, aliases, live attributes, and actions |
| `orrery_brief` | `kind`, `at` | the current brief JSON (situations, prep dossiers for upcoming situations, stale-commitment radar, quiet drafts, and open actions) |
| `orrery_rows` | `subject`, `attr`, `by`, `source_kind`, `source_id`, `since`, `until`, `live`, `limit` | filtered provenance observation rows matching `GET /api/rows` |
| `orrery_observe` | `bodies`, `observations`, `by` | one result per item, with the observation id and whether it existed |
| `orrery_retract` | `id`, `note`, `by` | ok |
| `orrery_correct` | `action`, `id`, `subject`, `attr`, `value`, `note`, `by` | strike a wrong fact and record a standing correction, list corrections (`action: "list"`), or undo one (`action: "delete"`) |
| `orrery_merge` | `from`, `into` | merge duplicate body `from` into `into`, moving rows, repointing references, and cleaning up shares (`person/me` cannot be merged away) |
| `orrery_act` | `kind`, `title`, `payload`, `about`, `due`, `proposed`, `by` | the action id and its status, or the open twin (supports `payload.depends_on` chaining and `payload.quiet`) |
| `orrery_actions` | `status`; or `id`, `status`, `note`, `by` | the list, or the transition, whose answer carries the `by` the ship stores for the step; a `claimed` move holds the action for ten minutes under the actor in `by`, `mcp` by default |
| `orrery_rules` | `action`, `id`, `effect`, `kind`, `sphere`, `about`, `to`, `channel`, `by`, `until`, `situation` | list, add, or delete conditional standing approval rules in `policy.json` (`merge`, `delete`, and protected fact attrs always stay held) |
| `orrery_watches` | `action`, `id`, `type`, `label`, `subject`, `from`, `since`, `by`, `renews_on`, `lead_days`, `url`, `json_path`, `interval_hours`, `flight`, `date` | list, add/replace, or remove background monitors (`flight`, `commitment`, `renewal`, `url`, `page`) in `watches.json` |
| `orrery_schema` | `schema` | the schema, or ok after replacing it |
| `orrery_preferences` | `style`, `preferences`, `by` | the style and preferences, or what they will be after changing either; the rest of the schema is left alone |

`by` defaults to `mcp`. In an observe batch it is per item: an observation's own `by` wins over the batch's, and either is refused over 64 bytes.

A refusal is an MCP error carrying the text the HTTP route would answer, with four deltas. `orrery_body` says `id: expected <kind>/<slug>` where the route says `expected <kind>/<slug>`; `orrery_actions` with no status to move says `status: required to move an action`; `orrery_observe` refuses a non-array `bodies` or `observations` where the route reads an absent one as empty; `orrery_retract` and `orrery_actions` refuse a `by` over 64 bytes, where the owner's own routes take any length. Everything else refuses with the route's text.

One refusal has no route counterpart. `orrery: peek refused` means the mcp tools child was not granted a peek into the instance, so a missing body could not be told from a vetoed read. On a dev ship whose mcp instance holds the whole ball it never appears.

## What stays on HTTP

Some routes have no tool and stay the owner's over the cookie: `DELETE /body/<kind>/<slug>`, `POST /bodies`, `GET` and `PUT /policy`, `POST /pause`, `GET/PUT/DELETE /templates`, `POST /templates/<id>/apply`, and the sharing and client key routes (`docs/sharing.md`, `docs/keys.md`).

`POST /instruct` has no tool either (open to the owner and to a key with `write`).

The writer's trail is not a tool either. `/tr/last`, the last writer outcome, is read through the ball browser at `GET /grubbery/ball/apps/shell.shell/desks/orrery.desk/desk/data/orrery.orrery_app/tr/last?raw=1`, and `/tr/log` beside it holds the last 500 ops.

## What the analyst can see

Over MCP the analyst is the owner: every body, every attribute, sensitive ones included. Orrery ships no tool for sharing or for minting a key, but that bounds the tools, not the analyst. What an MCP analyst can reach is the mcp server's weir, today the whole ball, so an analyst on this ship can do anything the owner can, the writer included. Scoping an analyst means a key or a share on another ship, which is what spec section 6 says.
