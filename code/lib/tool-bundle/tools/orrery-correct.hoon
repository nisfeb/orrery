::  orrery-correct: strike wrong facts, list corrections, or undo one
::
/<  tools  /lib/tools.hoon
/<  orr  /lib/orrery.hoon
/<  om  /lib/orrery-mcp.hoon
^-  tool:tools
|%
++  name  'orrery_correct'
++  description
  'Manage fact corrections: strike a wrong (subject, attr, value) so it is retracted everywhere and never re-written (default action "strike"), list active corrections (action "list"), or undo one by id (action "undo").'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['action' [%string '"strike" (default), "list", or "undo"']]
      ['subject' [%string 'body id to strike on, e.g. "person/alice" (for strike)']]
      ['attr' [%string 'attribute name (for strike)']]
      ['value' [%string 'the wrong value (string or ref id, for strike)']]
      ['why' [%string 'reason it is wrong (at most 500 bytes, for strike)']]
      ['by' [%string 'who is striking (default "mcp")']]
      ['id' [%string 'correction id to undo (for undo)']]
  ==
++  required  *(list @t)
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  ~  bind:m  settle:om
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  ;<  rem=(unit tool-result:tools)  bind:m  (maybe-remote:om %orrery-correct args.st)
  ?^  rem  (pure:m u.rem)
  =/  mode=@t  (fall (arg-nonempty:om args.st 'action') 'strike')
  ?:  =('list' mode)
    ;<  cs=json  bind:m  (read-json:om / %'corrections.json')
    (pure:m (text:om a+(turn (de-corrections:orr cs) en-correction:orr)))
  ?:  =('undo' mode)
    =/  id=(unit @t)  (arg-nonempty:om args.st 'id')
    ?~  id  (pure:m (fail:om 'id: required for undo'))
    ;<  cs=json  bind:m  (read-json:om / %'corrections.json')
    ?:  =(cs (drop-correction:orr cs `@ta`u.id))
      (pure:m (fail:om (cat 3 'no correction ' u.id)))
    ;<  err=(unit tang)  bind:m
      (poke-writer:om (pairs:enjs:format ~[['op' s+'uncorrect'] ['id' s+u.id]]))
    ?^  err  (pure:m (fail:om 'the writer refused the poke'))
    (pure:m (text:om (pairs:enjs:format ~[['id' s+u.id] ['ok' b+&]])))
  ?.  =('strike' mode)
    (pure:m (fail:om 'action: expected "strike", "list", or "undo"'))
  ;<  now=@da  bind:m  get-time:io
  =/  who=@t  (fall (arg-nonempty:om args.st 'by') 'mcp')
  ?:  (gth (met 3 who) max-by:orr)  (pure:m (fail:om 'by: over 64 bytes'))
  =/  jon=json  [%o args.st]
  =/  req  (de-correct:orr jon now)
  ?:  ?=(%| -.req)  (pure:m (fail:om p.req))
  =/  pk  (parse-bid:orr subject.p.req)
  ?~  pk  (pure:m (fail:om 'subject: bad'))
  ;<  ex=(unit ?)  bind:m  (exists:om (body-dir:om kind.u.pk slug.u.pk) %body)
  ?~  ex  (pure:m (fail:om 'orrery: peek refused'))
  ?.  u.ex  (pure:m (fail:om (cat 3 'no such body ' subject.p.req)))
  =/  op=json
    %-  pairs:enjs:format
    :~  ['op' s+'correct']  ['subject' s+subject.p.req]  ['attr' s+attr.p.req]
        ['value' (gj:orr jon 'value')]  ['why' s+why.p.req]  ['by' s+who]
    ==
  ;<  err=(unit tang)  bind:m  (poke-writer:om op)
  ?^  err  (pure:m (fail:om 'the writer refused the poke'))
  (pure:m (text:om (en-correction:orr p.req(by who))))
--
