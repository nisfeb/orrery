::  orrery-merge: merge one duplicate body into another
::
/<  tools  /lib/tools.hoon
/<  orr  /lib/orrery.hoon
/<  om  /lib/orrery-mcp.hoon
^-  tool:tools
|%
++  name  'orrery_merge'
++  description
  'Merge a duplicate body (from) into another body (into): moves observations and aliases, repoints references across all bodies, and removes from. person/me cannot be merged away.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['from' [%string 'body id to merge away, e.g. "person/bob-2"']]
      ['into' [%string 'target body id to keep, e.g. "person/bob"']]
  ==
++  required  ~['from' 'into']
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  ~  bind:m  settle:om
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  ;<  rem=(unit tool-result:tools)  bind:m  (maybe-remote:om %orrery-merge args.st)
  ?^  rem  (pure:m u.rem)
  =/  from=(unit @t)  (arg-nonempty:om args.st 'from')
  =/  into=(unit @t)  (arg-nonempty:om args.st 'into')
  ?~  from  (pure:m (fail:om 'from: required'))
  ?~  into  (pure:m (fail:om 'into: required'))
  ?:  =(u.from u.into)  (pure:m (fail:om 'from and into are the same body'))
  ?:  =('person/me' u.from)  (pure:m (fail:om 'person/me cannot be merged away'))
  ?~  (parse-bid:orr u.from)  (pure:m (fail:om (cat 3 'no such body ' u.from)))
  ?~  (parse-bid:orr u.into)  (pure:m (fail:om (cat 3 'no such body ' u.into)))
  ;<  now=@da  bind:m  get-time:io
  ;<  all=(list loaded:orr)  bind:m  load-bodies:om
  =/  src=(unit loaded:orr)  (loaded-of:orr all u.from)
  ?~  src  (pure:m (fail:om (cat 3 'no such body ' u.from)))
  =/  dst=(unit loaded:orr)  (loaded-of:orr all u.into)
  ?~  dst  (pure:m (fail:om (cat 3 'no such body ' u.into)))
  =/  moved=@ud  (lent (move-rows:orr rows.u.src rows.u.dst u.into))
  =/  repointed=@ud  (lent (ref-rows:orr all u.from now))
  =/  op=json  (pairs:enjs:format ~[['op' s+'merge'] ['from' s+u.from] ['into' s+u.into]])
  ;<  err=(unit tang)  bind:m  (poke-writer:om op)
  ?^  err  (pure:m (fail:om 'the writer refused the poke'))
  %-  pure:m
  %-  text:om
  %-  pairs:enjs:format
  :~  ['from' s+u.from]  ['into' s+u.into]
      ['moved' (numb:enjs:format moved)]  ['repointed' (numb:enjs:format repointed)]
      ['ok' b+&]
  ==
--
