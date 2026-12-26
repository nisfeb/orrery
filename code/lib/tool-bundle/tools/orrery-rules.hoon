::  orrery-rules: manage conditional standing rules in policy.json
::
/<  tools  /lib/tools.hoon
/<  orr  /lib/orrery.hoon
/<  om  /lib/orrery-mcp.hoon
^-  tool:tools
|%
++  name  'orrery_rules'
++  description
  'Manage conditional standing rules that govern automatic approval of proposed actions: list rules (default action "list"), add a scoped rule (action "add"), or delete one by id (action "delete"). merge and delete actions can never be auto-approved.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['action' [%string '"list" (default), "add", or "delete"']]
      ['id' [%string 'rule id (required for delete, optional for add)']]
      ['effect' [%string '"approve" or "propose" (required for add)']]
      ['kind' [%string 'match action kind, e.g. "calendar", "fact", "message"']]
      ['sphere' [%string 'match sphere id or slug, e.g. "sphere/work"']]
      ['about' [%string 'match body id in action.about']]
      ['to' [%string 'match recipient body id in payload.to']]
      ['channel' [%string 'match message channel in payload.via']]
      ['by' [%string 'match proposer identity']]
      ['until' [%string 'optional ISO UTC expiry time, or "when-closed"']]
      ['situation' [%string 'situation body id when until is "when-closed"']]
  ==
++  required  *(list @t)
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  ~  bind:m  settle:om
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  ;<  rem=(unit tool-result:tools)  bind:m  (maybe-remote:om %orrery-rules args.st)
  ?^  rem  (pure:m u.rem)
  =/  mode=@t  (fall (arg-nonempty:om args.st 'action') 'list')
  ?:  =('list' mode)
    ;<  pol=json  bind:m  (read-json:om / %'policy.json')
    (pure:m (text:om a+(turn (rules-of:orr pol) en-rule:orr)))
  ?:  =('delete' mode)
    =/  id=(unit @t)  (arg-nonempty:om args.st 'id')
    ?~  id  (pure:m (fail:om 'id: required for delete'))
    ;<  pol=json  bind:m  (read-json:om / %'policy.json')
    ?:  =(pol (drop-rule:orr pol `@ta`u.id))
      (pure:m (fail:om (cat 3 'no rule ' u.id)))
    ;<  err=(unit tang)  bind:m
      (poke-writer:om (pairs:enjs:format ~[['op' s+'drop-rule'] ['id' s+u.id]]))
    ?^  err  (pure:m (fail:om 'the writer refused the poke'))
    (pure:m (text:om (pairs:enjs:format ~[['id' s+u.id] ['ok' b+&]])))
  ?.  =('add' mode)
    (pure:m (fail:om 'action: expected "list", "add", or "delete"'))
  ;<  now=@da  bind:m  get-time:io
  =/  clean=json  [%o (~(del by args.st) 'action')]
  =/  got  (de-rule:orr clean now)
  ?:  ?=(%| -.got)  (pure:m (fail:om p.got))
  ;<  ok-sit=?  bind:m
    ?~  when-closed.p.got  (pure:(fiber:fiber:nexus ,?) &)
    ;<  schema=json  bind:(fiber:fiber:nexus ,?)  (read-json:om / %'schema.json')
    ;<  all=(list loaded:orr)  bind:(fiber:fiber:nexus ,?)  load-bodies:om
    =/  sl=(unit loaded:orr)  (loaded-of:orr all u.when-closed.p.got)
    ?~  sl  (pure:(fiber:fiber:nexus ,?) |)
    ?:  |(!=(%situation kind.body.u.sl) (is-closed:orr (fold:orr rows.u.sl (multi-of:orr schema) now)))
      (pure:(fiber:fiber:nexus ,?) |)
    (pure:(fiber:fiber:nexus ,?) &)
  ?.  ok-sit  (pure:m (fail:om 'situation: must name an existing open situation'))
  ;<  err=(unit tang)  bind:m
    (poke-writer:om (pairs:enjs:format ~[['op' s+'add-rule'] ['rule' (en-rule:orr p.got)]]))
  ?^  err  (pure:m (fail:om 'the writer refused the poke'))
  (pure:m (text:om (en-rule:orr p.got)))
--
