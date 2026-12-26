::  orrery-search: full-text search across bodies and actions
::
/<  tools  /lib/tools.hoon
/<  orr  /lib/orrery.hoon
/<  om  /lib/orrery-mcp.hoon
^-  tool:tools
|%
++  name  'orrery_search'
++  description
  'Search across orrery bodies (name, aliases, id, live attribute values) and actions (title, kind, note, payload) by keywords, with optional kind, sphere, since (ISO UTC), and limit filters.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['q' [%string 'keywords to match (all space-separated tokens must appear, case-insensitive)']]
      ['kind' [%string 'filter by body or action kind, e.g. "person", "situation", "task"']]
      ['sphere' [%string 'filter to a sphere id or slug, e.g. "sphere/work" or "work"']]
      ['since' [%string 'ISO 8601 UTC time; only bodies/actions updated at or after this time']]
      ['limit' [%number 'max results per section (default 50, max 200)']]
  ==
++  required  *(list @t)
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  ~  bind:m  settle:om
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  ;<  rem=(unit tool-result:tools)  bind:m  (maybe-remote:om %orrery-search args.st)
  ?^  rem  (pure:m u.rem)
  ;<  ok=?  bind:m  ensure-me:om
  ?.  ok  (pure:m (fail:om 'orrery: peek refused'))
  =/  since-s=(unit @t)  (arg-nonempty:om args.st 'since')
  ?:  &(?=(^ since-s) ?=(~ (de-iso:orr u.since-s)))
    (pure:m (fail:om 'since: expected an ISO 8601 UTC time'))
  =/  q=(map @t @t)
    %-  ~(gas by *(map @t @t))
    ;:  weld
      ?~(v=(arg-nonempty:om args.st 'q') ~ ~[['q' u.v]])
      ?~(v=(arg-nonempty:om args.st 'kind') ~ ~[['kind' u.v]])
      ?~(v=(arg-nonempty:om args.st 'sphere') ~ ~[['sphere' u.v]])
      ?~(since-s ~ ~[['since' u.since-s]])
      ?~(n=(gn:orr [%o args.st] 'limit') ~ ~[['limit' (crip (a-co:co u.n))]])
    ==
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json:om / %'schema.json')
  ;<  all=(list loaded:orr)  bind:m  load-bodies:om
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  load-actions:om
  (pure:m (text:om (search-query:orr all acts (multi-of:orr schema) now q)))
--
