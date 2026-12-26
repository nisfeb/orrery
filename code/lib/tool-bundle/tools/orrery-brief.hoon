::  orrery-brief: the concise brief view plus the latest daily brief text
::
/<  tools  /lib/tools.hoon
/<  orr  /lib/orrery.hoon
/<  om  /lib/orrery-mcp.hoon
^-  tool:tools
|%
++  name  'orrery_brief'
++  description
  'Read orrery\'s current brief: open situations (with needs and waiting_on), open actions, compact body values, and the latest generated daily brief summary if available.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['at' [%string 'ISO 8601 UTC time; the brief as of then (default: now)']]
      ['kind' [%string 'optional kind filter, e.g. "situation"']]
  ==
++  required  *(list @t)
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  ~  bind:m  settle:om
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  ;<  rem=(unit tool-result:tools)  bind:m  (maybe-remote:om %orrery-brief args.st)
  ?^  rem  (pure:m u.rem)
  ;<  ok=?  bind:m  ensure-me:om
  ?.  ok  (pure:m (fail:om 'orrery: peek refused'))
  ;<  now=@da  bind:m  get-time:io
  =/  when=(unit @da)  (when-arg:om args.st now)
  ?~  when  (pure:m (fail:om 'at: expected an ISO 8601 UTC time'))
  =/  kind=@t  (fall (arg-nonempty:om args.st 'kind') '')
  ;<  schema=json  bind:m  (read-json:om / %'schema.json')
  ;<  rev=json  bind:m  (read-json:om /beacon %rev)
  ;<  last=json  bind:m  (read-json:om / %'brief-last.json')
  ;<  all=(list loaded:orr)  bind:m  load-bodies:om
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  load-actions:om
  =/  bj=json  (brief-json:orr all acts (multi-of:orr schema) u.when kind rev schema)
  =?  bj  &(?=([%o *] bj) ?=([%o *] last) !=(~ p.last))
    (set-key:orr bj 'last_brief' last)
  (pure:m (text:om bj))
--
