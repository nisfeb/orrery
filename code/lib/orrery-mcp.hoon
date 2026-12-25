::  orrery-mcp: what the MCP tools share. Every road is relative to the
::  instance, and every write is one soft poke to the writer, the shape
::  lattice's tools use. This core names kernel types, so it
::  compiles in the desk's code namespace only, unlike the pure library.
::
/<  orr  /lib/orrery.hoon
/<  tools  /lib/tools.hoon
|%
::  +at-file, +at-dir: a road into the instance. A tool runs in its own
::  tools nexus, as the run grub <instance>/tools/runs/<id> (call_tool
::  relays there, version 154), so the instance is two steps up from the
::  run's directory, wherever the instance is installed and however the
::  kernel spells the shell (/apps/shell or /apps/shell.shell).
::
++  hops  2
::  +settle: every tool waits on a timer before it starts, so its run
::  finishes in a later event than the one that made it. The kernel's
::  call_tool relay (lib/tool-bundle/tools/call-tool.hoon, +relay) stops
::  at the first change notice that finds the run done; a run done in
::  the event that made it leaves the second notice queued, the relay's
::  finished run bangs on it ("inert: no handler for input"), and the
::  MCP request is never answered. Remove once the relay drains it.
::
++  settle
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  (sleep:io ~s0)
++  at-file  |=([p=path n=@ta] ^-(road:tarball [%| hops [%& p n]]))
++  at-dir   |=(p=path ^-(road:tarball [%| hops [%| p]]))
++  body-dir  |=([kind=@tas slug=@ta] ^-(path /bodies/[kind]/[slug]))
++  obs-dir   |=([kind=@tas slug=@ta] ^-(path /bodies/[kind]/[slug]/obs))
::  +arg, +arg-json: a string argument (~ when absent or not a string),
::  any argument (~ when absent)
::
++  arg
  |=  [args=(map @t json) key=@t]
  ^-  (unit @t)
  =/  v=(unit json)  (~(get by args) key)
  ?~  v  ~
  ?.  ?=([%s *] u.v)  ~
  `p.u.v
++  arg-nonempty
  |=  [args=(map @t json) key=@t]
  ^-  (unit @t)
  =/  v=(unit @t)  (arg args key)
  ?~  v  ~
  ?:(=('' u.v) ~ v)
++  arg-json
  |=  [args=(map @t json) key=@t]
  ^-  json
  (fall (~(get by args) key) ~)
::  +text, +fail: a tool's two answers
::
++  text  |=(j=json ^-(tool-result:tools [%text (en:json:html j)]))
++  fail  |=(msg=@t ^-(tool-result:tools [%error msg]))
::  +when-arg: at, or now; ~ when given and unreadable
::
++  when-arg
  |=  [args=(map @t json) now=@da]
  ^-  (unit @da)
  =/  v=(unit @t)  (arg args 'at')
  ?~  v  `now
  (de-iso:orr u.v)
::  +read-json: a JSON grub in the instance, [%o ~] when absent
::
++  read-json
  |=  [p=path n=@ta]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (at-file p n) ~)
  ?.  ?=([~ %file *] vw)  (pure:m [%o ~])
  (pure:m (fall (mole |.(!<(json (need-vase:tarball sang.u.vw)))) [%o ~]))
::  +exists: a file grub in the instance; ~ when the peek was refused,
::  so a grant that narrowed does not read as an absent body
::
++  exists
  |=  [p=path n=@ta]
  =/  m  (fiber:fiber:nexus ,(unit ?))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (at-file p n) ~)
  ?~  vw  (pure:m ~)
  (pure:m `?=([%file *] u.vw))
::  +poke-writer: one op to orrery's writer; the error when refused
::
++  poke-writer
  |=  op=json
  =/  m  (fiber:fiber:nexus ,(unit tang))
  ^-  form:m
  (poke-soft:io (at-file / %'main.sig') [[/ %json] op])
::  +ensure-me: person/me is laid by the writer on first use; | when the
::  peek was refused, so a caller that needs a read can say so
::
++  ensure-me
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  ex=(unit ?)  bind:m  (exists (body-dir %person %me) %body)
  ?~  ex  (pure:m |)
  ?:  u.ex  (pure:m &)
  ;<  err=(unit tang)  bind:m  (poke-writer (pairs:enjs:format ~[['op' s+'ensure-me']]))
  (pure:m ?=(~ err))
::  ==  the walkers, the same shapes the nexus reads
::
++  load-bodies
  =/  m  (fiber:fiber:nexus ,(list loaded:orr))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (at-dir /bodies) ~)
  ?.  ?=([~ %ball *] vw)  (pure:m ~)
  (pure:m (bodies-in ball.u.vw))
++  bodies-in
  |=  b=ball:tarball
  ^-  (list loaded:orr)
  %-  zing
  %+  turn  ~(tap by dir.b)
  |=  [kind=@ta kb=ball:tarball]
  ^-  (list loaded:orr)
  %+  murn  ~(tap by dir.kb)
  |=  [slug=@ta sb=ball:tarball]
  ^-  (unit loaded:orr)
  =/  bf=(unit body:orr)  (body-in sb)
  ?~  bf  ~
  `[(rap 3 kind '/' slug ~) u.bf (rows-in sb)]
++  body-in
  |=  sb=ball:tarball
  ^-  (unit body:orr)
  ?~  fil.sb  ~
  =/  got  (~(get by contents.u.fil.sb) %body)
  ?~  got  ~
  (read-body:orr (sang-noun:tarball sang.u.got))
++  rows-in
  |=  sb=ball:tarball
  ^-  (list row:orr)
  =/  ob=(unit ball:tarball)  (~(get by dir.sb) %obs)
  ?~  ob  ~
  ?~  fil.u.ob  ~
  %+  murn  ~(tap by contents.u.fil.u.ob)
  |=  [nam=@ta c=[=sang:tarball gain=? bang=(unit tang)]]
  ^-  (unit row:orr)
  =/  o=(unit obs:orr)  (read-obs:orr (sang-noun:tarball sang.c))
  ?~  o  ~
  `[nam u.o]
++  load-actions
  =/  m  (fiber:fiber:nexus ,(list [id=@ta a=action:orr]))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (at-dir /actions) ~)
  ?.  ?=([~ %ball *] vw)  (pure:m ~)
  ?~  fil.ball.u.vw  (pure:m ~)
  %-  pure:m
  %+  murn  ~(tap by contents.u.fil.ball.u.vw)
  |=  [nam=@ta c=[=sang:tarball gain=? bang=(unit tang)]]
  ^-  (unit [id=@ta a=action:orr])
  =/  a=(unit action:orr)  (read-action:orr (sang-noun:tarball sang.c))
  ?~(a ~ `[nam u.a])
++  read-action-at
  |=  id=@ta
  =/  m  (fiber:fiber:nexus ,(unit action:orr))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (at-file /actions id) ~)
  ?.  ?=([~ %file *] vw)  (pure:m ~)
  (pure:m (read-action:orr (sang-noun:tarball sang.u.vw)))
::  ==  lookups
::
::  +find-obs: the body holding an observation id, by a sweep
::
++  find-obs
  |=  [all=(list loaded:orr) id=@ta]
  ^-  (unit [=bid:orr r=row:orr])
  ?~  all  ~
  =/  hit=(list row:orr)  (skim rows.i.all |=(r=row:orr =(id.r id)))
  ?^  hit  `[id.i.all i.hit]
  $(all t.all)
::  +first-missing: the first id with no body, or the refusal that
::  stopped the walk
::
++  first-missing
  |=  ids=(list bid:orr)
  =/  m  (fiber:fiber:nexus ,(each (unit bid:orr) @t))
  ^-  form:m
  ?~  ids  (pure:m [%& ~])
  ?:  =('person/me' i.ids)  (first-missing t.ids)
  =/  pk  (parse-bid:orr i.ids)
  ?~  pk  (pure:m [%& `i.ids])
  ;<  ex=(unit ?)  bind:m  (exists (body-dir kind.u.pk slug.u.pk) %body)
  ?~  ex  (pure:m [%| 'orrery: peek refused'])
  ?.  u.ex  (pure:m [%& `i.ids])
  (first-missing t.ids)
++  open-twin  open-twin:orr
::  ==  per-item answers for an observe batch, as the HTTP route gives them
::
::  seen carries the ids already answered in this batch, so the second
::  copy of one item answers existing rather than claiming a fresh write
::
++  body-results
  |=  [items=(list (each [id=bid:orr =body:orr] @t)) seen=(set bid:orr) acc=(list json)]
  =/  m  (fiber:fiber:nexus ,(list json))
  ^-  form:m
  ?~  items  (pure:m (flop acc))
  ?:  ?=(%| -.i.items)
    =/  entry=json  (err-entry:orr p.i.items)
    (body-results t.items seen [entry acc])
  =/  pk  (parse-bid:orr id.p.i.items)
  ?~  pk
    =/  entry=json  (err-entry:orr 'id: bad')
    (body-results t.items seen [entry acc])
  =/  bd=bid:orr  id.p.i.items
  ;<  ex=(unit ?)  bind:m  (exists (body-dir kind.u.pk slug.u.pk) %body)
  ?~  ex
    =/  entry=json  (err-entry:orr 'orrery: peek refused')
    (body-results t.items seen [entry acc])
  =/  entry=json
    (pairs:enjs:format ~[['id' s+bd] ['ok' b+&] ['existing' b+|(u.ex (~(has in seen) bd))]])
  (body-results t.items (~(put in seen) bd) [entry acc])
++  obs-results
  |=  $:  items=(list (each obs:orr @t))
          known=(set bid:orr)
          seen=(set @ta)
          acc=(list json)
      ==
  =/  m  (fiber:fiber:nexus ,(list json))
  ^-  form:m
  ?~  items  (pure:m (flop acc))
  ?:  ?=(%| -.i.items)
    =/  entry=json  (err-entry:orr p.i.items)
    (obs-results t.items known seen [entry acc])
  =/  o=obs:orr  p.i.items
  =/  pk  (parse-bid:orr subject.o)
  ?~  pk
    =/  entry=json  (err-entry:orr 'subject: bad')
    (obs-results t.items known seen [entry acc])
  ;<  has=(unit ?)  bind:m
    ?:  (~(has in known) subject.o)  (pure:(fiber:fiber:nexus ,(unit ?)) `&)
    (exists (body-dir kind.u.pk slug.u.pk) %body)
  ?~  has
    =/  entry=json  (err-entry:orr 'orrery: peek refused')
    (obs-results t.items known seen [entry acc])
  ?.  u.has
    =/  why=@t  (cat 3 'unknown subject ' subject.o)
    =/  entry=json  (err-entry:orr why)
    (obs-results t.items known seen [entry acc])
  =/  id=@ta  (obs-id:orr o)
  ;<  ex=(unit ?)  bind:m  (exists (obs-dir kind.u.pk slug.u.pk) id)
  ?~  ex
    =/  entry=json  (err-entry:orr 'orrery: peek refused')
    (obs-results t.items known seen [entry acc])
  =/  entry=json
    (pairs:enjs:format ~[['id' s+id] ['ok' b+&] ['existing' b+|(u.ex (~(has in seen) id))]])
  (obs-results t.items known (~(put in seen) id) [entry acc])
::  ==  co-owner delegate forwarding (Slice 1b)
::
++  remote-primary
  =/  m  (fiber:fiber:nexus ,(unit [pri=@p pid=@ta]))
  ^-  form:m
  ;<  ow=json  bind:m  (read-json / %'owners.json')
  =/  pri=(unit @p)  (primary-of:orr ow)
  ?~  pri  (pure:m ~)
  =/  pid=@t  (pair-id-of-primary:orr ow)
  ?:  |(=('' pid) !((sane %ta) pid))  (pure:m ~)
  (pure:m `[u.pri `@ta`pid])
++  q-pairs
  |=  [args=(map @t json) keys=(list @t)]
  ^-  (list [@t @t])
  %+  murn  keys
  |=  k=@t
  ^-  (unit [@t @t])
  =/  v=(unit json)  (~(get by args) k)
  ?~  v  ~
  ?-  -.u.v
    %s  ?:(=('' p.u.v) ~ `[k p.u.v])
    %n  `[k p.u.v]
    %b  `[k ?:(p.u.v '1' '0')]
    *   ~
  ==
::  +remote-call: subscribe-before-poke rendezvous on /mcp-reply via
::  local /rpc.sig, so the mcp nexus never needs remote Ames permissions
::
++  remote-call
  |=  [pri=@p pid=@ta meth=@t suffix=path q=(list [@t @t]) body=json]
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  eny=@uvJ  bind:m  get-entropy:io
  =/  id=@ta  (rap 3 'mcp-' (scot %ud (ms-of:orr now)) '-' (scot %ux (end [3 4] eny)) ~)
  =/  dir-road=road:tarball  (at-dir /mcp-reply)
  ::  1. keep /mcp-reply directory and consume initial bond BEFORE poking
  ;<  kw=wire  bind:m  (nonce:io /mcp-k)
  ;<  *  bind:m  (keep:io kw dir-road ~)
  ::  2. poke local /rpc.sig to forward mcp-call to primary
  =/  body-t=@t  ?~(body '' (en:json:html body))
  =/  req=rpc-req:orr  [pid id %mcp %owner '' meth suffix q body-t `(add now ~s30)]
  =/  wrap=json  (pairs:enjs:format ~[['op' s+'mcp-call'] ['id' s+id] ['req' (en-rpc-req:orr req)]])
  ;<  ~  bind:m  (send-dart:io %node /mcp-go (at-file / %'rpc.sig') %poke [[/ %json] wrap])
  ;<  tw=wire  bind:m  (nonce:io /mcp-to)
  ;<  ~  bind:m  (set-timer:io tw (add now ~s30))
  ::  3. wait for our /mcp-reply/<id> file to appear (ignoring other replies)
  =/  got=?  |
  |-
  ;<  ev=?(%news %done-no)  bind:m
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %pack * *]  [%skip ~]
        [~ %veto *]    [%done %done-no]
        [~ %news * *]
      ?.(=(kw wire.u.in) [%skip ~] [%done %news])
        [~ %poke * *]
      ?.  =([/ %timer-wake] p.sage.u.in)  [%skip ~]
      ?.(=(tw !<(path q.sage.u.in)) [%skip ~] [%done %done-no])
    ==
  ?:  =(%done-no ev)
    ;<  ~  bind:m  (cancel-timer:io tw)
    ;<  ~  bind:m  (send-dart:io %node kw dir-road %drop ~)
    (pure:m (fail (rap 3 'primary ship ' (scot %p pri) ' did not answer in time' ~)))
  ;<  ex=(unit ?)  bind:m  (exists /mcp-reply id)
  ?.  =(`& ex)  $
  ;<  ~  bind:m  (cancel-timer:io tw)
  ;<  ~  bind:m  (send-dart:io %node kw dir-road %drop ~)
  ;<  rj=json  bind:m  (read-json /mcp-reply id)
  ;<  ~  bind:m
    (send-dart:io %node /mcp-cl (at-file / %'rpc.sig') %poke [[/ %json] (pairs:enjs:format ~[['op' s+'mcp-cull'] ['id' s+id]])])
  =/  rep=(unit rpc-reply:orr)  (de-rpc-reply:orr rj)
  ?~  rep  (pure:m (fail 'unreadable reply from primary ship'))
  ?:  &((gte code.u.rep 200) (lth code.u.rep 300))
    (pure:m [%text body.u.rep])
  =/  ej=json  (fall (de:json:html body.u.rep) ~)
  =/  msg=@t  (gs:orr ej 'error')
  (pure:m (fail ?:(=(msg '') (rap 3 'primary answered ' (crip (a-co:co code.u.rep)) ~) msg)))
::  +maybe-remote: if this ship is a co-owner delegate, dispatch one of
::  the 16 MCP tools to the primary via +remote-call; ~ if local
::
++  maybe-remote
  |=  [tool=@tas args=(map @t json)]
  =/  m  (fiber:fiber:nexus ,(unit tool-result:tools))
  ^-  form:m
  ;<  rp=(unit [pri=@p pid=@ta])  bind:m  remote-primary
  ?~  rp  (pure:m ~)
  =/  go
    |=  [meth=@t suf=path q=(list [@t @t]) bod=json]
    =/  n  (fiber:fiber:nexus ,(unit tool-result:tools))
    ;<  r=tool-result:tools  bind:n  (remote-call pri.u.rp pid.u.rp meth suf q bod)
    (pure:n `r)
  ?+  tool  (pure:m ~)
      %orrery-state
    (go 'GET' /api/state (q-pairs args ~['at' 'kind' 'brief']) ~)
      %orrery-brief
    (go 'GET' /api/brief (q-pairs args ~['at' 'kind']) ~)
      %orrery-body
    =/  id=(unit @t)  (arg args 'id')
    ?~  id  (pure:m `(fail 'id: required'))
    =/  pk  (parse-bid:orr u.id)
    ?~  pk  (pure:m `(fail 'id: expected <kind>/<slug>'))
    (go 'GET' /api/body/[kind.u.pk]/[slug.u.pk] (q-pairs args ~['at']) ~)
      %orrery-resolve
    (go 'GET' /api/resolve (q-pairs args ~['q']) ~)
      %orrery-search
    (go 'GET' /api/query (q-pairs args ~['q' 'kind' 'sphere' 'since' 'limit']) ~)
      %orrery-rows
    (go 'GET' /api/rows (q-pairs args ~['source' 'source_id' 'by' 'attr' 'kind' 'subject' 'status' 'since' 'until' 'limit' 'offset']) ~)
      %orrery-observe
    =/  who=@t  (fall (arg-nonempty args 'by') 'mcp')
    =/  bodies=json  (arg-json args 'bodies')
    =/  obs=json     (arg-json args 'observations')
    ?.  |(?=(~ bodies) ?=([%a *] bodies))  (pure:m `(fail 'bodies: expected an array'))
    ?.  ?=([%a *] obs)  (pure:m `(fail 'observations: expected an array'))
    =/  obs2=(list json)
      %+  turn  p.obs
      |=  o=json
      ?.  ?=([%o *] o)  o
      ?:  !=('' (gs:orr o 'by'))  o
      (set-key:orr o 'by' s+who)
    (go 'POST' /api/observe ~ (pairs:enjs:format ~[['bodies' ?~(bodies [%a ~] bodies)] ['observations' a+obs2]]))
      %orrery-retract
    =/  who=@t  (fall (arg-nonempty args 'by') 'mcp')
    (go 'POST' /api/retract ~ (set-key:orr [%o args] 'by' s+who))
      %orrery-correct
    =/  mode=@t  (fall (arg-nonempty args 'action') 'strike')
    ?:  =('list' mode)  (go 'GET' /api/corrections ~ ~)
    ?:  =('undo' mode)
      =/  id=(unit @t)  (arg-nonempty args 'id')
      ?~  id  (pure:m `(fail 'id: required for undo'))
      ?.  ((sane %ta) u.id)  (pure:m `(fail (cat 3 'no correction ' u.id)))
      (go 'DELETE' /api/corrections/[`@ta`u.id] ~ ~)
    ?.  =('strike' mode)  (pure:m `(fail 'action: expected "strike", "list", or "undo"'))
    =/  who=@t  (fall (arg-nonempty args 'by') 'mcp')
    (go 'POST' /api/correct ~ (set-key:orr [%o (~(del by args) 'action')] 'by' s+who))
      %orrery-merge
    (go 'POST' /api/merge ~ [%o args])
      %orrery-act
    =/  who=@t  (fall (arg-nonempty args 'by') 'mcp')
    (go 'POST' /api/act ~ (set-key:orr [%o args] 'by' s+who))
      %orrery-actions
    =/  id=(unit @t)  (arg-nonempty args 'id')
    ?^  id
      ?.  ((sane %ta) u.id)  (pure:m `(fail 'no such action'))
      =/  st=(unit @t)  (arg-nonempty args 'status')
      ?~  st  (pure:m `(fail 'status: required to move an action'))
      =/  who=@t  (fall (arg-nonempty args 'by') 'mcp')
      (go 'POST' /api/actions/[`@ta`u.id] ~ (set-key:orr [%o (~(del by args) 'id')] 'by' s+who))
    (go 'GET' /api/actions (q-pairs args ~['status' 'since' 'limit']) ~)
      %orrery-rules
    =/  mode=@t  (fall (arg-nonempty args 'action') 'list')
    ?:  =('list' mode)  (go 'GET' /api/rules ~ ~)
    ?:  =('delete' mode)
      =/  id=(unit @t)  (arg-nonempty args 'id')
      ?~  id  (pure:m `(fail 'id: required for delete'))
      ?.  ((sane %ta) u.id)  (pure:m `(fail (cat 3 'no rule ' u.id)))
      (go 'DELETE' /api/rules/[`@ta`u.id] ~ ~)
    ?.  =('add' mode)  (pure:m `(fail 'action: expected "list", "add", or "delete"'))
    (go 'POST' /api/rules ~ [%o (~(del by args) 'action')])
      %orrery-watches
    =/  mode=@t  (fall (arg-nonempty args 'action') 'list')
    ?:  =('list' mode)  (go 'GET' /api/watches ~ ~)
    ?:  =('remove' mode)
      =/  id=(unit @t)  (arg-nonempty args 'id')
      ?~  id  (pure:m `(fail 'id: required for remove'))
      ?.  ((sane %ta) u.id)  (pure:m `(fail (cat 3 'no watch ' u.id)))
      (go 'DELETE' /api/watches/[`@ta`u.id] ~ ~)
    ?.  =('add' mode)  (pure:m `(fail 'action: expected "list", "add", or "remove"'))
    (go 'POST' /api/watches ~ [%o (~(del by args) 'action')])
      %orrery-schema
    =/  has=(unit json)  (~(get by args) 'schema')
    ?:  ?=(?(~ [~ ~]) has)  (go 'GET' /api/schema ~ ~)
    (go 'PUT' /api/schema ~ (need has))
      %orrery-preferences
    =/  has-s=?  (~(has by args) 'style')
    =/  has-p=?  (~(has by args) 'preferences')
    ?.  |(has-s has-p)  (go 'GET' /api/preferences ~ ~)
    =/  who=@t  (fall (arg-nonempty args 'by') 'mcp')
    (go 'PUT' /api/preferences ~ (set-key:orr [%o args] 'by' s+who))
  ==
--
