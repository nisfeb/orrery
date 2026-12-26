::  orrery-rows: query raw observation provenance across all bodies
::
/<  tools  /lib/tools.hoon
/<  orr  /lib/orrery.hoon
/<  om  /lib/orrery-mcp.hoon
^-  tool:tools
|%
++  name  'orrery_rows'
++  description
  'Query observation rows across all bodies with provenance filters (source, source_id, by, attr, kind, subject, status, since, until, limit, offset), matching GET /api/rows.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['source' [%string 'source kind, e.g. "mail", "chat", "user"']]
      ['source_id' [%string 'exact source id']]
      ['by' [%string 'writer/actor name']]
      ['attr' [%string 'attribute name']]
      ['kind' [%string 'body kind']]
      ['subject' [%string 'exact body id, e.g. "person/alice"']]
      ['status' [%string '"live", "superseded", "expired", "retracted", or "struck"']]
      ['since' [%string 'ISO 8601 UTC lower bound on seen time']]
      ['until' [%string 'ISO 8601 UTC upper bound on seen time']]
      ['limit' [%number 'max rows (default 100, max 500)']]
      ['offset' [%number 'pagination offset (default 0)']]
  ==
++  required  *(list @t)
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  ~  bind:m  settle:om
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  ;<  rem=(unit tool-result:tools)  bind:m  (maybe-remote:om %orrery-rows args.st)
  ?^  rem  (pure:m u.rem)
  ;<  ok=?  bind:m  ensure-me:om
  ?.  ok  (pure:m (fail:om 'orrery: peek refused'))
  =/  q=(map @t @t)
    %-  ~(gas by *(map @t @t))
    ;:  weld
      ?~(v=(arg-nonempty:om args.st 'source') ~ ~[['source' u.v]])
      ?~(v=(arg-nonempty:om args.st 'source_id') ~ ~[['source_id' u.v]])
      ?~(v=(arg-nonempty:om args.st 'by') ~ ~[['by' u.v]])
      ?~(v=(arg-nonempty:om args.st 'attr') ~ ~[['attr' u.v]])
      ?~(v=(arg-nonempty:om args.st 'kind') ~ ~[['kind' u.v]])
      ?~(v=(arg-nonempty:om args.st 'subject') ~ ~[['subject' u.v]])
      ?~(v=(arg-nonempty:om args.st 'status') ~ ~[['status' u.v]])
      ?~(v=(arg-nonempty:om args.st 'since') ~ ~[['since' u.v]])
      ?~(v=(arg-nonempty:om args.st 'until') ~ ~[['until' u.v]])
      ?~(n=(gn:orr [%o args.st] 'limit') ~ ~[['limit' (crip (a-co:co u.n))]])
      ?~(n=(gn:orr [%o args.st] 'offset') ~ ~[['offset' (crip (a-co:co u.n))]])
    ==
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json:om / %'schema.json')
  ;<  all=(list loaded:orr)  bind:m  load-bodies:om
  (pure:m (text:om (rows-query:orr all (multi-of:orr schema) now q)))
--
