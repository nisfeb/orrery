::  orrery-act: propose an action, as POST /apps/orrery/api/act
::
/<  tools  /lib/tools.hoon
/<  orr  /lib/orrery.hoon
/<  om  /lib/orrery-mcp.hoon
^-  tool:tools
|%
++  name  'orrery_act'
++  description
  'Propose an action about the state: a task, a note, a message, a calendar event, or another kind the schema lists; one call per action, about the bodies it concerns. Policy decides whether it is approved at once or waits in the inbox; when the owner\'s own words asked for it, approve it through orrery_actions in the same turn. An open action with the same kind and title answers the existing one.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['kind' [%string 'the action kind, e.g. "task"']]
      ['title' [%string 'what to do, at most 200 bytes']]
      ['payload' [%object 'anything the action needs, at most 4000 bytes serialized']]
      ['about' [%array 'body ids this action is about, at most 20']]
      ['due' [%string 'ISO 8601 UTC time the action is due']]
      ['proposed' [%string 'ISO 8601 UTC time the action was proposed (default: now)']]
      ['by' [%string 'who is proposing (default "mcp")']]
  ==
++  required  ~['kind' 'title']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  ~  bind:m  settle:om
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  ;<  rem=(unit tool-result:tools)  bind:m  (maybe-remote:om %orrery-act args.st)
  ?^  rem  (pure:m u.rem)
  ::  an action about person/me on a fresh instance needs it laid first
  ;<  ok=?  bind:m  ensure-me:om
  ?.  ok  (pure:m (fail:om 'orrery: peek refused'))
  =/  who=@t  (fall (arg-nonempty:om args.st 'by') 'mcp')
  ::  the by is the caller's word: it may not be a name the ship signs its
  ::  own writes with, or a todo filed as 'calendar' would be approved as
  ::  the owner's own
  ?:  (by-reserved:orr who)
    (pure:m (fail:om 'by: that name is one the ship signs its own writes with'))
  =/  jon=json
    :-  %o
    %-  ~(gas by *(map @t json))
    %+  murn  ~['kind' 'title' 'payload' 'about' 'due' 'proposed']
    |=  k=@t
    ^-  (unit [@t json])
    =/  v=json  (arg-json:om args.st k)
    ?~(v ~ `[k v])
  ;<  now=@da  bind:m  get-time:io
  =/  stamped=json  (fill-act:orr jon now who)
  =/  got  (de-action:orr stamped now who)
  ?:  ?=(%| -.got)  (pure:m (fail:om p.got))
  ;<  missing=(each (unit bid:orr) @t)  bind:m  (first-missing:om ~(tap in about.p.got))
  ?:  ?=(%| -.missing)  (pure:m (fail:om p.missing))
  ?^  p.missing  (pure:m (fail:om (cat 3 'about: no such body ' u.p.missing)))
  ;<  policy=json  bind:m  (read-json:om / %'policy.json')
  ;<  peer-j=json  bind:m  (read-json:om / %'peer-actions.json')
  =/  peer=(map @t json)  ?:(?=([%o *] peer-j) p.peer-j ~)
  ;<  all=(list [id=@ta a=action:orr])  bind:m  load-actions:om
  =/  twin=(unit [id=@ta a=action:orr])  (open-twin:om all kind.p.got title.p.got)
  ?^  twin
    %-  pure:m
    %-  text:om
    (pairs:enjs:format ~[['id' s+id.u.twin] ['status' s+status.a.u.twin] ['existing' b+&]])
  =/  crossing=?  ?=(^ (act-twin:orr p.got))
  ?:  ?&  !crossing
          %+  lien  ~(val by peer)
          |=(v=json &(=(`@t`kind.p.got (gs:orr v 'kind')) =(title.p.got (gs:orr v 'title'))))
      ==
    (pure:m (fail:om 'an open action with this kind and title exists on the other ship'))
  =/  dep-chk  (check-depends-on:orr (act-id:orr p.got) (depends-of:orr p.got) all)
  ?:  ?=(%| -.dep-chk)  (pure:m (fail:om p.dep-chk))
  ;<  schema=json  bind:m  (read-json:om / %'schema.json')
  ;<  bodies=(list loaded:orr)  bind:m  load-bodies:om
  ::  the writer runs the channel rule before it stores the action, and
  ::  a rewritten via changes the id: the answer names the one it stores.
  ::  The status is read off the routed action, as the writer reads it
  =/  routed=action:orr  a:(route-message:orr p.got (ship-of:orr bodies (gs:orr payload.p.got 'to') now))
  =/  st=@tas
    ?:  p.dep-chk  %waiting
    (resolve-initial-status:orr routed policy bodies (multi-of:orr schema) now)
  =/  a=action:orr  routed(status st)
  ;<  err=(unit tang)  bind:m
    (poke-writer:om (pairs:enjs:format ~[['op' s+'act'] ['action' stamped]]))
  ?^  err  (pure:m (fail:om 'the writer refused the poke'))
  %-  pure:m
  %-  text:om
  (pairs:enjs:format ~[['id' s+(act-id:orr a)] ['status' s+status.a] ['existing' b+|]])
--
