::  Unit tests for the nexus's rules, moved into /lib/orrery (version
::  60): the routes and who may take them, the request and key checks,
::  the readers' verdicts and choices, the generator's records and the
::  writer's choices. Nothing here touches a ship.
::
/+  *test, orr=orrery
|%
++  jo   |=(t=@t ^-(json (need (de:json:html t))))
++  now  ~2026.9.18..12.00.00
++  owner  ^-(actor:orr [& 'http' ~])
++  key
  |=  [kinds=(list @tas) acts=(list @tas) write=? sens=?]
  ^-  actor:orr
  [| 'k' `[(sy kinds) (sy acts) write sens]]
++  act
  |=  [kind=@tas title=@t payload=json about=(list @t) status=@tas]
  ^-  action:orr
  [kind title payload (sy about) ~ 'test' now status '' ~]
++  msg
  |=  [chat=@t from=@t text=@t at=@da mid=@t]
  ^-  tg-msg:orr
  [chat from text at mid '']
++  ob
  |=  [subject=@t attr=@t value=json at=@da]
  ^-  obs:orr
  [subject attr value at ~ 100 ['user' 'x'] 'test' at | '']
++  r  |=([id=@ta o=obs:orr] ^-(row:orr [id o]))
::  ==  the routes
::
++  test-route-path
  ;:  weld
    (expect-eq !>(`path`/api/state) !>((route-path:orr /apps/orrery/api/state)))
    (expect-eq !>(`path`/api/state) !>((route-path:orr `path`~[%apps %orrery %api %state %$])))
    (expect-eq !>(`path`~) !>((route-path:orr /apps/orrery)))
  ==
::  every route and who may take it: a route turned open, or an
::  owner-only one given to keys, fails here
::
++  test-route-table
  =/  table=(list [meth=@t pax=path tag=@tas =access:orr])
    :~
    ['GET' `path`~ %get-page %own]
    ['GET' `path`~['orrery.css'] %get-css %own]
    ['GET' `path`~['orrery.js'] %get-js %own]
    ['GET' `path`~['icon.svg'] %get-icon %own]
    ['GET' `path`~[%api %state] %get-state %any]
    ['GET' `path`~[%api %body 'x0' 'x1'] %get-body %any]
    ['GET' `path`~[%api %body 'x0' 'x1' %prep] %get-body-prep %any]
    ['GET' `path`~[%api %radar] %get-radar %any]
    ['DELETE' `path`~[%api %body 'x0' 'x1'] %delete-body %own]
    ['GET' `path`~[%api %query] %get-query %any]
    ['GET' `path`~[%api %resolve] %get-resolve %any]
    ['POST' `path`~[%api %observe] %post-observe %any]
    ['POST' `path`~[%api %retract] %post-retract %any]
    ['POST' `path`~[%api %bodies] %post-bodies %any]
    ['POST' `path`~[%api %merge] %post-merge %own]
    ['POST' `path`~[%api %act] %post-act %any]
    ['GET' `path`~[%api %actions] %get-actions %any]
    ['POST' `path`~[%api %actions 'x0'] %post-actions %any]
    ['POST' `path`~[%api %actions 'x0' %refine] %post-actions-refine %any]
    ['GET' `path`~[%api %settings] %get-settings %own]
    ['GET' `path`~[%api %preferences] %get-preferences %any]
    ['PUT' `path`~[%api %preferences] %put-preferences %writes]
    ['POST' `path`~[%api %unalias] %post-unalias %own]
    ['POST' `path`~[%api %correct] %post-correct %writes]
    ['GET' `path`~[%api %corrections] %get-corrections %any]
    ['DELETE' `path`~[%api %corrections %x] %delete-corrections %own]
    ['POST' `path`~[%api %instruct] %post-instruct %writes]
    ['GET' `path`~[%api %schema] %get-schema %own]
    ['PUT' `path`~[%api %schema] %put-schema %own]
    ['GET' `path`~[%api %policy] %get-policy %own]
    ['PUT' `path`~[%api %policy] %put-policy %own]
    ['GET' `path`~[%api %rules] %get-rules %own]
    ['POST' `path`~[%api %rules] %post-rules %own]
    ['DELETE' `path`~[%api %rules 'x0'] %delete-rules %own]
    ['POST' `path`~[%api %pause] %post-pause %own]
    ['GET' `path`~[%api %templates] %get-templates %own]
    ['PUT' `path`~[%api %templates 'x0'] %put-template %own]
    ['DELETE' `path`~[%api %templates 'x0'] %delete-template %own]
    ['POST' `path`~[%api %templates 'x0' %apply] %post-template-apply %own]
    ['POST' `path`~[%api %share] %post-share %own]
    ['DELETE' `path`~[%api %share 'x0' 'x1' 'x2'] %delete-share %own]
    ['GET' `path`~[%api %shares] %get-shares %own]
    ['POST' `path`~[%api %accept] %post-accept %own]
    ['POST' `path`~[%api %decline] %post-decline %own]
    ['POST' `path`~[%api %sync] %post-sync %own]
    ['POST' `path`~[%api %clients] %post-clients %own]
    ['GET' `path`~[%api %clients] %get-clients %own]
    ['DELETE' `path`~[%api %clients 'x0'] %delete-clients %own]
    ['GET' `path`~[%api %generator] %get-generator %own]
    ['PUT' `path`~[%api %generator] %put-generator %own]
    ['GET' `path`~[%api %generator %last] %get-generator-last %own]
    ['GET' `path`~[%api %armillary] %get-armillary %own]
    ['POST' `path`~[%api %armillary %follow] %post-armillary-follow %own]
    ['POST' `path`~[%api %generate] %post-generate %any]
    ['POST' `path`~[%api %reconcile] %post-reconcile %own]
    ['GET' `path`~[%api %reconcile %last] %get-reconcile-last %own]
    ['GET' `path`~[%api %telegram] %get-telegram %own]
    ['PUT' `path`~[%api %telegram] %put-telegram %own]
    ['GET' `path`~[%api %telegram %last] %get-telegram-last %own]
    ['POST' `path`~[%api %telegram %webhook] %post-telegram-webhook %writes]
    ['GET' `path`~[%api %telegram %webhook] %get-telegram-webhook %writes]
    ['POST' `path`~[%api %telegram %wake] %post-telegram-wake %own]
    ['GET' `path`~[%api %chat] %get-chat %writes]
    ['PUT' `path`~[%api %chat] %put-chat %writes]
    ['GET' `path`~[%api %chat %last] %get-chat-last %own]
    ['POST' `path`~[%api %chat %wake] %post-chat-wake %own]
    ['GET' `path`~[%api %chat %peek] %get-chat-peek %own]
    ['GET' `path`~[%api %version] %get-version %any]
    ['GET' `path`~[%api %chat %lists] %get-chat-lists %own]
    ['GET' `path`~[%api %chat %dms] %get-chat-dms %own]
    ['GET' `path`~[%api %chat %channels] %get-chat-channels %own]
    ['POST' `path`~[%api %read] %post-read %writes]
    ['GET' `path`~[%api %read %settings] %get-read-settings %writes]
    ['PUT' `path`~[%api %read %settings] %put-read-settings %writes]
    ['GET' `path`~[%api %read %last] %get-read-last %own]
    ['POST' `path`~[%api %read %wake] %post-read-wake %own]
    ['GET' `path`~[%api %mail] %get-mail %writes]
    ['PUT' `path`~[%api %mail] %put-mail %writes]
    ['GET' `path`~[%api %mail %last] %get-mail-last %own]
    ['POST' `path`~[%api %mail %wake] %post-mail-wake %own]
    ['GET' `path`~[%api %brief %last] %get-brief-last %own]
    ['POST' `path`~[%api %brief %wake] %post-brief-wake %own]
    ['GET' `path`~[%api %exec %last] %get-exec-last %own]
    ['GET' `path`~[%api %calendar %last] %get-calendar-last %own]
    ['POST' `path`~[%api %exec %wake] %post-exec-wake %own]
    ['GET' `path`~[%api %location] %get-location %own]
    ['POST' `path`~[%api %location %accept] %post-location-accept %own]
    ['POST' `path`~[%api %location %decline] %post-location-decline %own]
    ==
  ;:  weld
    %+  expect-eq
      !>  (turn table |=([m=@t p=path t=@tas a=access:orr] `(unit [@tas access:orr])``[t a]))
      !>  (turn table |=([m=@t p=path *] (route-of:orr m p)))
    (expect-eq !>(~) !>((route-of:orr 'PATCH' /api/state)))
    (expect-eq !>(~) !>((route-of:orr 'GET' /api/nope)))
    (expect-eq !>(~) !>((route-of:orr 'POST' /api/state)))
  ==
::  a correction: held at the door, kept newest first and once per fact,
::  taken back by its id, and matched however the value is cased
++  test-corrections
  =/  ref-me  (pairs:enjs:format ~[['ref' s+'person/lena']])
  =/  c1  (de-correct:orr (pairs:enjs:format ~[['subject' s+'situation/trip'] ['attr' s+'participants'] ['value' ref-me] ['why' s+'  she stays home ']]) now)
  =/  c2  (de-correct:orr (jo '{"subject": "person/lin", "attr": "school", "value": "Oak Hill"}') now)
  ?>  ?=(%& -.c1)
  ?>  ?=(%& -.c2)
  =/  stored=json  (add-correction:orr (add-correction:orr [%a ~] p.c1) p.c2)
  =/  again=json  (add-correction:orr stored p.c1(why 'twice'))
  =/  cs=(list correction:orr)  (de-corrections:orr again)
  =/  row
    |=  [id=@t sub=@t attr=@t v=json gone=?]
    ^-  row:orr
    [id [sub attr v now ~ 100 ['calendar' 'u1'] 'calendar' now gone '']]
  =/  rows=(list row:orr)
    :~  (row 'r1' 'situation/trip' 'participants' ref-me |)
        (row 'r2' 'situation/trip' 'participants' (pairs:enjs:format ~[['ref' s+'person/me']]) |)
        (row 'r3' 'situation/trip' 'participants' ref-me &)
        (row 'r4' 'situation/trip' 'organizer' ref-me |)
    ==
  =/  batch=(list (each obs:orr @t))
    :~  [%& obs:(row 'x' 'situation/trip' 'participants' ref-me |)]
        [%& obs:(row 'y' 'person/lin' 'school' s+'OAK HILL' |)]
        [%& obs:(row 'z' 'person/lin' 'school' s+'Elm' |)]
        [%| 'already bad']
    ==
  =/  struck  (strike-obs:orr batch cs)
  ;:  weld
    (expect-eq !>(['situation/trip' 'participants' 'person/lena' 'she stays home' now 'owner']) !>(p.c1))
    (expect-eq !>(`(list @t)`~['person/lena' 'person/lin']) !>((turn cs |=(c=correction:orr ?:(=('person/lin' subject.c) subject.c value.c)))))
    (expect-eq !>('twice') !>(why:(snag 0 cs)))
    (expect-eq !>(1) !>((lent (de-corrections:orr (drop-correction:orr again (correction-id:orr p.c1(why 'twice')))))))
    (expect-eq !>(again) !>((drop-correction:orr again 'nope')))
    (expect-eq !>(`(list @t)`~['r1']) !>((turn (struck-rows:orr rows p.c1) |=(r=row:orr id.r))))
    (expect-eq !>(`(list ?)`~[| | & |]) !>((turn struck |=(e=(each obs:orr @t) ?=(%& -.e)))))
    (expect-eq !>(`(each correction:orr @t)`[%| 'subject: expected <kind>/<slug>']) !>((de-correct:orr (jo '{"subject": "nope", "attr": "a", "value": "b"}') now)))
    (expect-eq !>(`(each correction:orr @t)`[%| 'value: a string or a ref, 1 to 300 bytes']) !>((de-correct:orr (jo '{"subject": "person/a", "attr": "a", "value": {"x": 1}}') now)))
    (expect-eq !>(`(each correction:orr @t)`[%| 'attr: 1 to 48 bytes']) !>((de-correct:orr (jo '{"subject": "person/a", "attr": "", "value": "b"}') now)))
  ==
::  the edges the mutation run found untested: a correction strikes its
::  own subject and attribute only, the caps hold at their bounds, a key
::  sees a ref in its scope, and each list keeps to its own proposer
++  test-learning-edges
  =/  row
    |=  [id=@t sub=@t attr=@t v=json]
    ^-  row:orr
    [id [sub attr v now ~ 100 ['calendar' 'u1'] 'calendar' now | '']]
  =/  c=correction:orr  ['situation/trip' 'venue' 'Oak Hall' '' now 'owner']
  =/  act
    |=  [n=@ud by=@t kind=@tas status=@tas note=@t]
    ^-  [@ta action:orr]
    [(crip "e{(a-co:co n)}") [kind (crip "E{(a-co:co n)}") [%o ~] ~ ~ by (add now (mul n ~s1)) status note ~]]
  =/  mk
    |=  [kind=@tas p=(list [@t json])]
    ^-  action:orr
    [kind 'x' (pairs:enjs:format p) ~ ~ 'generator' now %approved '' ~]
  =/  ok-op
    |=  a=action:orr
    ^-  ?
    =(%& -:(writer-op-of:orr 'a1' a now))
  =/  fact
    |=  [attr=@t v=json]
    ^-  ?
    (ok-op (mk %fact ~[['subject' s+'person/a'] ['attr' s+attr] ['value' v]]))
  =/  corr
    |=  [attr=@t value=@t why=@t]
    ^-  ?
    =(%& -:(de-correct:orr (pairs:enjs:format ~[['subject' s+'person/a'] ['attr' s+attr] ['value' s+value] ['why' s+why]]) now))
  =/  sc  (de-scope:orr (jo '{"kinds": ["situation"], "write": true}'))
  ?>  ?=(%& -.sc)
  =/  key=actor:orr  [| 'k' `p.sc]
  =/  b
    |=  [id=@t name=@t]
    ^-  loaded:orr
    [id [%person name ~ now ~] ~]
  ;:  weld
    %+  expect-eq  !>(`(list @t)`~['r1'])
    !>  %+  turn
          (struck-rows:orr ~[(row 'r1' 'situation/trip' 'venue' s+'oak hall') (row 'r2' 'situation/gala' 'venue' s+'Oak Hall') (row 'r3' 'situation/trip' 'host' s+'Oak Hall')] c)
        |=(r=row:orr id.r)
    %+  expect-eq  !>(`(list ?)`~[| & &])
    !>  %+  turn
          (strike-obs:orr ~[[%& obs:(row 'x' 'situation/trip' 'venue' s+'Oak Hall')] [%& obs:(row 'y' 'situation/gala' 'venue' s+'Oak Hall')] [%& obs:(row 'z' 'situation/trip' 'host' s+'Oak Hall')]] ~[c])
        |=(e=(each obs:orr @t) ?=(%& -.e))
    ::  an approved action's note is not a dismissal; another proposer's
    ::  kept action is not the generator's example
    %+  expect-eq  !>(`(list @t)`~['The owner dismissed these of your proposals, with the reason; do not propose their like:' '  task | E2 | no'])
    !>((lesson-lines:orr ~ ~[(act 1 'mail' %task %approved 'keep it') (act 2 'mail' %task %dismissed 'no')] 'mail'))
    %+  expect-eq  !>(`(list @t)`~['Proposals the owner kept lately (approved or done): what helps. Propose more like these:' '  task | E4'])
    !>((kept-lines:orr ~[(act 3 'mail' %task %done '') (act 4 'generator' %task %done '')]))
    ::  three decided is enough to tell
    (expect-eq !>(2) !>((lent (fared-lines:orr ~[(act 5 'generator' %task %done '') (act 6 'generator' %task %done '') (act 7 'generator' %task %dismissed 'x')]))))
    (expect-eq !>(1) !>((lent (corrections-for:orr key ~[['situation/trip' 'follows' 'situation/gala' '' now 'owner']] ~))))
    ::  an about body comes once, and a three-letter name is said
    (expect-eq !>(`(list @t)`~['person/an']) !>((turn (instruct-focus:orr ~[(b 'person/an' 'Ann')] (sy ~['person/an']) 'ann is home') |=(l=loaded:orr id.l))))
    (expect-eq !>(`(list @t)`~['person/bo']) !>((turn (instruct-focus:orr ~[(b 'person/bo' 'Bob')] ~ 'bob is here') |=(l=loaded:orr id.l))))
    %+  expect-eq  !>(`(list ?)`~[& | & | & |])
    !>  ^-  (list ?)
        :~  (corr (fil 3 48 'a') 'v' '')  (corr (fil 3 49 'a') 'v' '')
            (corr 'a' (fil 3 300 'v') '')  (corr 'a' (fil 3 301 'v') '')
            (corr 'a' 'v' (fil 3 500 'w'))  (corr 'a' 'v' (fil 3 501 'w'))
        ==
    %+  expect-eq  !>(`(list ?)`~[& | | | &])
    !>  ^-  (list ?)
        :~  (fact (fil 3 48 'a') s+'v')  (fact (fil 3 49 'a') s+'v')  (fact 'a' ~)
            (fact 'a' a+~[s+'v'])  (fact 'a' (pairs:enjs:format ~[['ref' s+'person/b']]))
        ==
    %+  expect-eq  !>(`(list ?)`~[| | & |])
    !>  ^-  (list ?)
        :~  (ok-op (mk %merge ~[['from' s+'nope'] ['into' s+'person/b']]))
            (ok-op (mk %merge ~[['from' s+'person/a'] ['into' s+'nope']]))
            (ok-op (mk %preference ~[['text' s+(fil 3 300 'p')]]))
            (ok-op (mk %preference ~[['text' s+(fil 3 301 'p')]]))
        ==
  ==
::  a key sees the corrections its view would show, the owner all
++  test-corrections-for
  =/  sc  (de-scope:orr (jo '{"kinds": ["situation"], "write": true}'))
  ?>  ?=(%& -.sc)
  =/  cs=(list correction:orr)
    :~  ['situation/trip' 'participants' 'person/lena' '' now 'owner']
        ['situation/trip' 'venue' 'Oak Hall' '' now 'owner']
        ['situation/trip' 'health' 'flu' '' now 'owner']
        ['person/lin' 'school' 'Oak Hill' '' now 'owner']
    ==
  =/  key=actor:orr  [| 'k' `p.sc]
  ;:  weld
    (expect-eq !>(4) !>((lent (corrections-for:orr [& 'http' ~] cs (sy ~['health'])))))
    (expect-eq !>(`(list @t)`~['venue']) !>((turn (corrections-for:orr key cs (sy ~['health'])) |=(c=correction:orr attr.c))))
  ==
::  what the readers and the generator are told of the owner's feedback
++  test-lessons
  =/  act
    |=  [n=@ud by=@t kind=@tas status=@tas note=@t]
    ^-  [@ta action:orr]
    :-  (crip "a{(a-co:co n)}")
    [kind (crip "T{(a-co:co n)}") (pairs:enjs:format ~[['notes' s+'bring the forms']]) ~ ~ by (add now (mul n ~s1)) status note ~]
  =/  acts=(list [@ta action:orr])
    :~  (act 1 'mail' %task %dismissed 'a refund')
        (act 2 'mail' %task %dismissed '')
        (act 3 'chat' %message %dismissed 'not ours')
        (act 4 'generator' %task %done '')
        (act 5 'generator' %task %approved '')
        (act 6 'generator' %task %dismissed 'no')
        (act 7 'generator' %task %dismissed 'no')
    ==
  =/  c=correction:orr  ['situation/trip' 'participants' 'person/lena' 'she stays home' now 'owner']
  ;:  weld
    %+  expect-eq
      !>  ^-  (list @t)
      :~  'The owner struck these facts as wrong; never write them again:'
          '  situation/trip participants = person/lena (she stays home)'
          'The owner dismissed these of your proposals, with the reason; do not propose their like:'
          '  task | T1 | a refund'
      ==
    !>((lesson-lines:orr ~[c] acts 'mail'))
    (expect-eq !>(`(list @t)`~) !>((lesson-lines:orr ~ acts 'telegram')))
    %+  expect-eq
      !>(`(list @t)`~['Proposals the owner kept lately (approved or done): what helps. Propose more like these:' '  task | T5 | bring the forms' '  task | T4 | bring the forms'])
    !>((kept-lines:orr acts))
    %+  expect-eq
      !>(`(list @t)`~['How proposals fared (kept of decided, by who proposed them and kind):' '  generator task: kept 2 of 4'])
    !>((fared-lines:orr acts))
  ==
::  what each kind the ship carries out itself asks of its writer, and
::  the executor's plan for it
++  test-writer-kinds
  =/  mk
    |=  [kind=@tas p=@t]
    ^-  action:orr
    [kind 'x' (jo p) ~ ~ 'generator' now %approved '' ~]
  =/  op
    |=  a=action:orr
    ^-  json
    =/  w  (writer-op-of:orr 'a1' a now)
    ?>(?=(%& -.w) p.w)
  =/  bad
    |=  a=action:orr
    ^-  @t
    =/  w  (writer-op-of:orr 'a1' a now)
    ?>(?=(%| -.w) p.w)
  =/  fact=json  (op (mk %fact '{"subject": "person/lin", "attr": "school", "value": "Oak Hill"}'))
  ::  a merge is left to run-merges, which checks it took
  =/  plans  (plan-exec:orr ~[['c1' (mk %correct '{"subject": "situation/trip", "attr": "participants", "value": {"ref": "person/lena"}}')] ['m1' (mk %merge '{"from": "person/a", "into": "person/b"}')] ['p1' (mk %preference '{"text": ""}')]] ~ ~ ~ now '' ['' ''])
  ;:  weld
    (expect-eq !>('correct') !>((gs:orr (op (mk %correct '{"subject": "situation/trip", "attr": "participants", "value": {"ref": "person/lena"}, "why": "home"}')) 'op')))
    (expect-eq !>('observe') !>((gs:orr fact 'op')))
    (expect-eq !>('owner') !>((gs:orr (gj:orr (snag 0 (ga:orr fact 'observations')) 'source') 'kind')))
    (expect-eq !>('Oak Hill') !>((gs:orr (snag 0 (ga:orr fact 'observations')) 'value')))
    (expect-eq !>((merge-op:orr 'person/a' 'person/b')) !>((op (mk %merge '{"from": "person/a", "into": "person/b"}'))))
    (expect-eq !>('add-preference') !>((gs:orr (op (mk %preference '{"text": " Never a todo for attending "}')) 'op')))
    (expect-eq !>('person/me cannot be merged away') !>((bad (mk %merge '{"from": "person/me", "into": "person/b"}'))))
    (expect-eq !>('value: a string, a number, true or false, or a ref') !>((bad (mk %fact '{"subject": "person/lin", "attr": "school", "value": {"x": 1}}'))))
    (expect-eq !>('text: 1 to 300 bytes') !>((bad (mk %preference '{"text": ""}'))))
    (expect-eq !>(`(list @t)`~['c1' 'p1']) !>((turn plans |=(p=exec-plan:orr `@t`id.p))))
    (expect-eq !>(`(list ?)`~[& &]) !>((turn plans |=(p=exec-plan:orr =(%writer target.p)))))
    (expect-eq !>(`(list @t)`~['' 'text: 1 to 300 bytes']) !>((turn plans |=(p=exec-plan:orr note.p))))
  ==
::  the model's answer to an instruction, held: kinds it may propose,
::  bodies the ship knows, a writer's kind whole, a default title
++  test-de-instruct
  =/  known=(set @t)  (sy ~['situation/trip' 'person/lena' 'person/me'])
  =/  ans=json
    %-  jo
    '''
    {"reply": "  Takes Lena off the trip. ",
     "actions": [
      {"kind": "correct", "title": "Lena is not on the trip", "about": ["situation/trip", "person/nobody"],
       "payload": {"subject": "situation/trip", "attr": "participants", "value": {"ref": "person/lena"}, "why": "she stays home"}},
      {"kind": "correct", "payload": {"subject": "situation/trip", "attr": "participants", "value": {"ref": "person/lena"}}},
      {"kind": "home", "title": "lights", "payload": {}},
      {"kind": "merge", "title": "one", "payload": {"from": "person/ghost", "into": "person/me"}},
      {"kind": "fact", "title": "bad", "payload": {"subject": "person/lena", "attr": "", "value": "x"}},
      {"kind": "preference", "title": "rule", "payload": {"text": "Lena stays home when I travel for work"}}]}
    '''
  =/  out  (de-instruct:orr ans known now 'owner')
  ;:  weld
    (expect-eq !>('Takes Lena off the trip.') !>(reply.out))
    (expect-eq !>(`(list @t)`~['correct' 'correct' 'preference']) !>((turn acts.out |=(j=json (gs:orr j 'kind')))))
    (expect-eq !>(`(list @t)`~['situation/trip']) !>((strings:orr (ga:orr (snag 0 acts.out) 'about'))))
    (expect-eq !>('correct') !>((gs:orr (snag 1 acts.out) 'title')))
    (expect-eq !>('owner') !>((gs:orr (snag 0 acts.out) 'by')))
    (expect-eq !>(3) !>((lent notes.out)))
  ==
::  the bodies an instruction is likely about: the answered action's
::  first, then the ones it names
++  test-instruct-focus
  =/  b
    |=  [id=@t name=@t als=(list @t)]
    ^-  loaded:orr
    [id [%person name (sy als) now ~] ~]
  =/  all=(list loaded:orr)
    :~  (b 'person/lena' 'Lena' ~['wife'])
        (b 'person/lin' 'Lin' ~)
        (b 'situation/trip' 'Barcelona trip' ~)
        (b 'person/al' 'Al' ~)
    ==
  ;:  weld
    (expect-eq !>(`(list @t)`~['situation/trip' 'person/lena']) !>((turn (instruct-focus:orr all (sy ~['situation/trip']) 'my Wife stays home') |=(l=loaded:orr id.l))))
    (expect-eq !>(`(list @t)`~) !>((turn (instruct-focus:orr all ~ 'al is here') |=(l=loaded:orr id.l))))
  ==
::  an alias comes off however it is cased or spaced, and the rest stay
++  test-without-alias
  =/  b=body:orr  [%person 'Lena' (sy ~['jackson' '~ricsul-bilwyt-dozzod-nisfeb' 'wife']) now `~wet]
  ;:  weld
    (expect-eq !>((sy ~['jackson' 'wife'])) !>(aliases:(without-alias:orr b ' ~Ricsul-Bilwyt-Dozzod-Nisfeb ')))
    (expect-eq !>(b) !>((without-alias:orr b 'nobody')))
  ==
::  a preferences request: the fields given are checked and trimmed, a
::  field left out is left as it is, and the rest of the schema stands
++  test-preferences
  =/  schema=json  (jo '{"kinds": {"person": {}}, "style": "old", "preferences": ["a"]}')
  =/  both  (de-preferences:orr (jo '{"style": "  Short.  ", "preferences": [" one ", "", "two"]}'))
  =/  only  (de-preferences:orr (jo '{"preferences": []}'))
  ;:  weld
    (expect-eq !>(`(each [(unit @t) (unit (list @t))] @t)`[%& `'Short.' `~['one' 'two']]) !>(both))
    (expect-eq !>(`(each [(unit @t) (unit (list @t))] @t)`[%& ~ `~]) !>(only))
    (expect-eq !>(`(each [(unit @t) (unit (list @t))] @t)`[%| 'style or preferences: required']) !>((de-preferences:orr (jo '{"other": 1}'))))
    (expect-eq !>(`(each [(unit @t) (unit (list @t))] @t)`[%| 'style: a string is required']) !>((de-preferences:orr (jo '{"style": 5}'))))
    (expect-eq !>(`(each [(unit @t) (unit (list @t))] @t)`[%| 'preferences: a list of strings is required']) !>((de-preferences:orr (jo '{"preferences": ["a", 5]}'))))
    (expect-eq !>(`(each [(unit @t) (unit (list @t))] @t)`[%| 'style: over 1000 bytes']) !>((de-preferences:orr (pairs:enjs:format ~[['style' s+(crip (reap 1.001 'x'))]]))))
    (expect-eq !>(`(each [(unit @t) (unit (list @t))] @t)`[%| 'preferences: over 30']) !>((de-preferences:orr (pairs:enjs:format ~[['preferences' a+(reap 31 `json`s+'x')]]))))
    (expect-eq !>(`(each [(unit @t) (unit (list @t))] @t)`[%| 'preferences: one is over 300 bytes']) !>((de-preferences:orr (pairs:enjs:format ~[['preferences' a+~[s+(crip (reap 301 'x'))]]]))))
    (expect-eq !>(`(each [(unit @t) (unit (list @t))] @t)`[%| 'a JSON object is required']) !>((de-preferences:orr (jo '[1]'))))
    ::  each cap itself is allowed
    (expect !>(=(& -:(de-preferences:orr (pairs:enjs:format ~[['style' s+(crip (reap 1.000 'x'))]])))))
    (expect !>(=(& -:(de-preferences:orr (pairs:enjs:format ~[['preferences' a+(reap 30 `json`s+'x')]])))))
    (expect !>(=(& -:(de-preferences:orr (pairs:enjs:format ~[['preferences' a+~[s+(crip (reap 300 'x'))]]])))))
    %+  expect-eq
      !>((jo '{"kinds": {"person": {}}, "style": "old", "preferences": ["one"]}'))
    !>((with-preferences:orr schema ~ `~['one']))
    (expect-eq !>((jo '{"style": "old", "preferences": ["a"]}')) !>((preferences-json:orr schema)))
    (expect-eq !>((jo '{"style": "", "preferences": []}')) !>((preferences-json:orr (jo '{}'))))
  ==
::  the page carries its stylesheet and script, each in place of its tag;
::  a page without them is served as it is
++  test-inline-page
  =/  html=@t
    %+  rap  3
    :~  '<head><link rel="stylesheet" href="/apps/orrery/orrery.css"></head>'
        '<body><script src="/apps/orrery/orrery.js"></script></body>'
    ==
  ;:  weld
    ::  the page names its inline script by its sha-256 (127), the hash a
    ::  browser computes: base64 of sha-256 of go(), as Python has it
    %+  expect-eq
      !>('<head><meta http-equiv="Content-Security-Policy" content="script-src \'self\' \'sha256-5KYv+PUboo5h+0+YAtGRPbwv5d/QxzHslP4YGnUaxRw=\'"><style>b{}</style></head><body><script>go()</script></body>')
    !>((inline-page:orr html 'b{}' 'go()'))
    (expect-eq !>('<p>x</p>') !>((inline-page:orr '<p>x</p>' 'b{}' 'go()')))
    (expect-eq !>('abXd') !>((swap-once:orr 'abcd' 'c' 'X')))
    (expect-eq !>('abcd') !>((swap-once:orr 'abcd' 'z' 'X')))
  ==
++  test-access-refusal
  ;:  weld
    (expect-eq !>(~) !>((access-refusal:orr owner %own)))
    (expect-eq !>(~) !>((access-refusal:orr owner %writes)))
    (expect-eq !>(`'owner only') !>((access-refusal:orr (key ~[%person] ~ & &) %own)))
    (expect-eq !>(~) !>((access-refusal:orr (key ~[%person] ~ & |) %writes)))
    (expect-eq !>(`'read only key') !>((access-refusal:orr (key ~[%person] ~ | |) %writes)))
    (expect-eq !>(~) !>((access-refusal:orr (key ~[%person] ~ | |) %any)))
  ==
::  ==  the request and the key
::
++  test-request-refusal
  =/  body=(unit octs)  `[2 '{}']
  =/  bad=(unit [@ud @t])  `[415 'content-type: application/json required']
  =/  far=(unit [@ud @t])  `[403 'a request from another site is refused']
  ;:  weld
    (expect-eq !>(bad) !>((request-refusal:orr 'POST' body 'text/plain' '' & '')))
    (expect-eq !>(bad) !>((request-refusal:orr 'PUT' body '' '' | '')))
    (expect-eq !>(~) !>((request-refusal:orr 'POST' body 'Application/JSON; charset=utf-8' '' & '')))
    (expect-eq !>(~) !>((request-refusal:orr 'POST' ~ 'text/plain' '' | '')))
    (expect-eq !>(~) !>((request-refusal:orr 'POST' `[0 ''] 'text/plain' '' | '')))
    (expect-eq !>(~) !>((request-refusal:orr 'GET' body 'text/plain' '' | '')))
    (expect-eq !>(~) !>((request-refusal:orr 'DELETE' body 'text/plain' '' | '')))
    (expect-eq !>(far) !>((request-refusal:orr 'POST' ~ '' 'cross-site' & '')))
    (expect-eq !>(far) !>((request-refusal:orr 'DELETE' ~ '' 'same-site' & '')))
    (expect-eq !>(~) !>((request-refusal:orr 'GET' ~ '' 'cross-site' & '')))
    (expect-eq !>(~) !>((request-refusal:orr 'POST' ~ '' 'cross-site' | '')))
    (expect-eq !>(~) !>((request-refusal:orr 'POST' ~ '' 'same-origin' & '')))
    ::  a body with the wrong type from another site is the 415
    (expect-eq !>(bad) !>((request-refusal:orr 'POST' body 'text/plain' 'cross-site' & '')))
    ::  no Fetch Metadata (plain http): an owner POST or PUT carrying an
    ::  Origin must be JSON, body or not; one with none, as Talon's
    ::  body-less register, is free (security audit)
    (expect-eq !>(bad) !>((request-refusal:orr 'POST' ~ '' '' & 'http://evil.example')))
    (expect-eq !>(bad) !>((request-refusal:orr 'PUT' `[0 ''] 'text/plain' '' & 'null')))
    (expect-eq !>(~) !>((request-refusal:orr 'POST' ~ 'application/json' '' & 'http://evil.example')))
    (expect-eq !>(~) !>((request-refusal:orr 'POST' ~ '' '' & '')))
    (expect-eq !>(~) !>((request-refusal:orr 'POST' ~ '' '' | 'http://evil.example')))
    (expect-eq !>(~) !>((request-refusal:orr 'DELETE' ~ '' '' & 'http://evil.example')))
  ==
++  test-act-refusal
  =/  k  (key ~[%person] ~[%task %message] & |)
  =/  policy=json  (jo '{"sensitive": ["health"]}')
  =/  w  (key ~[%person] ~[%fact %correct %resolve] & |)
  =/  fact
    |=  [subject=@t attr=@t value=json]
    (act %fact 'f' (pairs:enjs:format ~[['subject' s+subject] ['attr' s+attr] ['value' value]]) ~ %proposed)
  ;:  weld
    (expect-eq !>(~) !>((act-refusal:orr owner (act %merge 'm' ~ ~['org/acme'] %proposed) policy)))
    (expect-eq !>(`[403 'not in scope: note']) !>((act-refusal:orr k (act %note 'n' ~ ~ %proposed) policy)))
    (expect-eq !>(`[400 'about: no such body org/acme']) !>((act-refusal:orr k (act %task 't' ~ ~['person/me' 'org/acme'] %proposed) policy)))
    (expect-eq !>(~) !>((act-refusal:orr k (act %task 't' ~ ~['person/me' 'not an id'] %proposed) policy)))
    (expect-eq !>(`[400 'payload: no such body org/acme']) !>((act-refusal:orr k (act %message 'm' (jo '{"to": "org/acme"}') ~ %proposed) policy)))
    (expect-eq !>(`[400 'payload: no such body place/home']) !>((act-refusal:orr k (act %message 'm' (jo '{"to": "person/dana", "into": "place/home"}') ~ %proposed) policy)))
    (expect-eq !>(~) !>((act-refusal:orr k (act %message 'm' (jo '{"to": "person/dana"}') ~ %proposed) policy)))
    %+  expect-eq  !>(`[403 'a key may not propose a merge'])
    !>((act-refusal:orr (key ~[%person] ~[%merge] & |) (act %merge 'm' (jo '{"from": "person/a", "into": "person/b"}') ~ %proposed) policy))
    ::  a fact, correct or resolve the writer carries out holds the
    ::  key to what /observe would let it write (security audit 3.1)
    (expect-eq !>(~) !>((act-refusal:orr w (fact 'person/dana' 'status' s+'ok') policy)))
    (expect-eq !>(`[403 'not in scope: telegram']) !>((act-refusal:orr w (fact 'person/dana' 'telegram' s+'999') policy)))
    (expect-eq !>(`[403 'not in scope: ship']) !>((act-refusal:orr w (fact 'person/dana' 'ship' s+'~nec') policy)))
    (expect-eq !>(`[403 'not in scope: health']) !>((act-refusal:orr w (fact 'person/dana' ' health ' s+'x') policy)))
    (expect-eq !>(`[400 'payload: no such body org/acme']) !>((act-refusal:orr w (fact 'org/acme' 'website' s+'x') policy)))
    (expect-eq !>(`[400 'payload: no such body place/home']) !>((act-refusal:orr w (fact 'person/dana' 'home' (pairs:enjs:format ~[['ref' s+'place/home']])) policy)))
    (expect-eq !>(`[403 'not in scope: twin']) !>((act-refusal:orr w (fact 'person/dana' 'twin' s+'x') policy)))
    (expect-eq !>(`[403 'not in scope: sphere']) !>((act-refusal:orr w (fact 'person/dana' 'sphere' s+'family') policy)))
    (expect-eq !>(`[403 'not in scope: health']) !>((act-refusal:orr w (act %correct 'c' (jo '{"subject": "person/dana", "attr": "health", "value": "x"}') ~ %proposed) policy)))
    (expect-eq !>(`[400 'payload: no such body situation/flood']) !>((act-refusal:orr w (act %resolve 'r' (jo '{"situation": "situation/flood", "outcome": "dry"}') ~ %proposed) policy)))
    (expect-eq !>(~) !>((act-refusal:orr (key ~[%person %situation] ~[%resolve] & |) (act %resolve 'r' (jo '{"situation": "situation/flood", "outcome": "dry"}') ~ %proposed) policy)))
    ::  the owner, and a key whose scope says sensitive: write, as before
    (expect-eq !>(~) !>((act-refusal:orr owner (fact 'person/dana' 'telegram' s+'999') policy)))
    (expect-eq !>(~) !>((act-refusal:orr (key ~[%person] ~[%fact] & &) (fact 'person/dana' 'telegram' s+'999') policy)))
  ==
++  test-de-mint
  =/  sc=json  (jo '{"kinds": ["person"], "actions": [], "write": false}')
  =/  why
    |=  [name=@t by=@t s=json]
    ^-  @t
    =/  g  (de-mint:orr (pairs:enjs:format ~[['name' s+name] ['by' s+by] ['scope' s]]))
    ?:(?=(%| -.g) p.g 'ok')
  =/  good  (de-mint:orr (pairs:enjs:format ~[['name' s+'n'] ['by' s+'b'] ['scope' sc]]))
  ;:  weld
    (expect-eq !>([%| 'a JSON object is required']) !>((de-mint:orr s+'x')))
    (expect-eq !>('name: 1 to 200 bytes') !>((why '' 'b' sc)))
    (expect-eq !>('name: 1 to 200 bytes') !>((why (crip (reap 201 'n')) 'b' sc)))
    (expect-eq !>('ok') !>((why (crip (reap 200 'n')) 'b' sc)))
    ::  writes as left blank: the name
    (expect-eq !>(['n' 'n']) !>(=/(g (de-mint:orr (pairs:enjs:format ~[['name' s+'n'] ['by' s+''] ['scope' sc]])) ?>(?=(%& -.g) [name.p.g by.p.g]))))
    (expect-eq !>('writes as (by): 64 bytes at most, and the name stands in when it is blank') !>((why (crip (reap 65 'n')) '' sc)))
    (expect-eq !>('writes as (by): 64 bytes at most, and the name stands in when it is blank') !>((why 'n' (crip (reap 65 'b')) sc)))
    (expect-eq !>('ok') !>((why 'n' (crip (reap 64 'b')) sc)))
    ::  a name the ship signs its own writes with, or a ship's, is refused
    (expect-eq !>('writes as (by): that name is one the ship signs its own writes with') !>((why 'n' 'owner' sc)))
    (expect-eq !>('writes as (by): that name is one the ship signs its own writes with') !>((why 'n' 'owner/~zod' sc)))
    (expect-eq !>('writes as (by): that name is one the ship signs its own writes with') !>((why 'n' 'owner/anything' sc)))
    (expect-eq !>('writes as (by): that name is one the ship signs its own writes with') !>((why 'n' '~zod' sc)))
    (expect-eq !>('writes as (by): that name is one the ship signs its own writes with') !>((why 'calendar' '' sc)))
    (expect-eq !>('scope: expected an object') !>((why 'n' 'b' s+'x')))
    (expect !>(?=(%& -.good)))
    ::  how many days the key works, if the owner says (security audit)
    (expect-eq !>(`(unit @ud)`~) !>(?>(?=(%& -.good) days.p.good)))
    =/  days  |=(d=json (de-mint:orr (pairs:enjs:format ~[['name' s+'n'] ['scope' sc] ['expires_days' d]])))
    ;:  weld
      (expect-eq !>(`(unit @ud)`[~ 30]) !>(=/(g (days (numb:enjs:format 30)) ?>(?=(%& -.g) days.p.g))))
      (expect-eq !>([%| 'expires_days: a whole number of days, 1 to 3650']) !>((days (numb:enjs:format 0))))
      (expect-eq !>([%| 'expires_days: a whole number of days, 1 to 3650']) !>((days (numb:enjs:format 3.651))))
      (expect-eq !>([%| 'expires_days: a whole number of days, 1 to 3650']) !>((days s+'soon')))
    ==
    (expect-eq !>(['n' 'b']) !>(?>(?=(%& -.good) [name.p.good by.p.good])))
  ==
++  test-touch-due
  ;:  weld
    (expect !>((touch-due:orr ~ now)))
    (expect !>(!(touch-due:orr `(sub now ~m59) now)))
    (expect !>((touch-due:orr `(sub now ~h1) now)))
  ==
::  ==  what a key sees and writes
::
++  test-key-hide
  =/  policy=json  (jo '{"sensitive": ["health"]}')
  ;:  weld
    (expect-eq !>((sy `(list @t)`~['health' 'ship' 'telegram' 'email' 'shared-with'])) !>((key-hide:orr [(sy ~[%person]) ~ & |] policy)))
    (expect-eq !>(*(set @t)) !>((key-hide:orr [(sy ~[%person]) ~ & &] policy)))
    (expect-eq !>(*(set @t)) !>((hidden-for:orr owner policy)))
    (expect-eq !>((sy `(list @t)`~['health'])) !>((hidden-for:orr (key ~[%person] ~ & |) policy)))
  ==
++  test-deny
  =/  policy=json  (jo '{"sensitive": ["health"]}')
  =/  batch
    |=  [s=@t a=@t]
    ^-  json
    %-  pairs:enjs:format
    :~  ['bodies' a+~]
        ['observations' a+~[(pairs:enjs:format ~[['subject' s+s] ['attr' s+a] ['value' s+'x']])]]
    ==
  =/  w  (key ~[%person] ~ & |)
  ;:  weld
    (expect-eq !>(~) !>((deny-observe:orr owner (batch 'org/x' 'health') policy)))
    (expect-eq !>(`'read only key') !>((deny-observe:orr (key ~[%person] ~ | |) (batch 'person/me' 'status') policy)))
    (expect-eq !>(~) !>((deny-observe:orr w (batch 'person/me' 'status') policy)))
    (expect-eq !>(`'not in scope: health') !>((deny-observe:orr w (batch 'person/me' 'health') policy)))
    (expect-eq !>(`'not in scope: telegram') !>((deny-observe:orr w (batch 'person/me' 'telegram') policy)))
    (expect-eq !>(`'not in scope: org/x') !>((deny-observe:orr w (batch 'org/x' 'status') policy)))
    (expect-eq !>(~) !>((deny-observe:orr (key ~[%person] ~ & &) (batch 'person/me' 'ship') policy)))
    (expect-eq !>(~) !>((deny-write:orr owner %org)))
    (expect-eq !>(`'read only key') !>((deny-write:orr (key ~[%person] ~ | |) %person)))
    (expect-eq !>(`'not in scope: org') !>((deny-write:orr w %org)))
    (expect-eq !>(~) !>((deny-write:orr w %person)))
  ==
++  test-view-of
  =/  all=(list loaded:orr)
    :~  :+  'person/me'  [%person 'me' ~ now ~]
        ~[(r 'a' (ob 'person/me' 'health' s+'ok' now)) (r 'b' (ob 'person/me' 'status' s+'home' now))]
        ['org/acme' [%org 'Acme' ~ now ~] ~]
    ==
  =/  acts=(list [id=@ta a=action:orr])
    ~[['a1' (act %task 't' ~ ~['person/me' 'org/acme'] %proposed)] ['a2' (act %note 'n' ~ ~ %proposed)]]
  =/  k  (key ~[%person] ~[%task] & |)
  =/  v  (view-of:orr k all acts (sy ~['health']))
  ;:  weld
    (expect-eq !>([all acts]) !>((view-of:orr owner all acts (sy ~['health']))))
    (expect-eq !>(`(list @t)`~['person/me']) !>((turn all.v |=(l=loaded:orr id.l))))
    (expect-eq !>(`(list @t)`~['status']) !>((turn rows:(snag 0 all.v) |=(x=row:orr attr.obs.x))))
    (expect-eq !>(`(list @t)`~['a1']) !>((turn acts.v |=([id=@ta *] id))))
    (expect-eq !>((sy `(list @t)`~['person/me'])) !>(about.a:(snag 0 acts.v)))
    (expect-eq !>((sy `(list @t)`~['person/me'])) !>(about:(seen-by:orr k +:(snag 0 acts))))
    (expect-eq !>(+:(snag 0 acts)) !>((seen-by:orr owner +:(snag 0 acts))))
    ::  an action on a hidden attribute is left out of a key's view whole,
    ::  padded or not (security audit 3.8)
    =/  facts=(list [id=@ta a=action:orr])
      :~  ['f1' (act %fact 'f' (jo '{"subject": "person/me", "attr": "health", "value": "x"}') ~ %proposed)]
          ['f2' (act %fact 'g' (jo '{"subject": "person/me", "attr": " health", "value": "x"}') ~ %proposed)]
          ['f3' (act %fact 'h' (jo '{"subject": "person/me", "attr": "status", "value": "x"}') ~ %proposed)]
      ==
    =/  kf  (key ~[%person] ~[%fact] & |)
    ;:  weld
      (expect-eq !>(`(list @ta)`~['f3']) !>((turn acts:(view-of:orr kf all facts (sy ~['health'])) |=([id=@ta *] id))))
      (expect-eq !>(3) !>((lent acts:(view-of:orr owner all facts (sy ~['health'])))))
    ==
  ==
::  ==  the readers
::
++  test-run-fresh
  =/  rn=(list [msg=tg-msg:orr who=@t])
    :~  [(msg 'c' 'f' 'car broke down' now '1') 'person/me']
        [(msg 'c' 'f' 'where are you?' now '2') 'person/me']
        [(msg 'c' 'f' '' now '3') 'person/me']
    ==
  =/  mids  |=(l=(list [msg=tg-msg:orr who=@t]) (turn l |=([m=tg-msg:orr *] mid.m)))
  ;:  weld
    ::  a question is read too (version 102); an empty text never
    (expect-eq !>(`(list @t)`~['1' '2']) !>((mids (run-fresh:orr rn telegram-kind:orr))))
    (expect-eq !>(`(list @t)`~['1' '2']) !>((mids (run-fresh:orr rn read-kind:orr))))
  ==
++  test-run-rows
  =/  recent=json  (jo '{"c": [{"id": "telegram/c/0", "at": "2026-09-18T11:00:00Z", "who": "person/me", "text": "earlier"}]}')
  =/  rows  (run-rows:orr recent ~[[(msg 'c' 'f' 'now' now '1') 'person/me']] telegram-kind:orr)
  ;:  weld
    %+  expect-eq
      !>  `(list window-row:orr)`~[['telegram/c/0' '2026-09-18T11:00:00Z' 'person/me' 'earlier' &] ['telegram/c/1' '2026-09-18T12:00:00Z' 'person/me' 'now' |]]
      !>  rows
    (expect-eq !>(`(list window-row:orr)`~) !>((run-rows:orr recent ~ telegram-kind:orr)))
  ==
++  test-gate-verdict
  =/  ans  |=(n=@t (jo (rap 3 '{"worth_reading": {"type": "noul", "noul": ' n '}}' ~)))
  ;:  weld
    (expect-eq !>([& 'gate unavailable, analyst asked']) !>((gate-verdict:orr ~ 30)))
    (expect-eq !>([& 'gate unavailable, analyst asked']) !>((gate-verdict:orr `(jo '{"worth_reading": {}}') 30)))
    (expect-eq !>([& 'gate: 90, read']) !>((gate-verdict:orr `(ans '0.9') 30)))
    (expect-eq !>([| 'gate: 20, not read']) !>((gate-verdict:orr `(ans '0.2') 30)))
    (expect-eq !>([& 'gate: 30, read']) !>((gate-verdict:orr `(ans '0.3') 30)))
    (expect-eq !>([| 'gate: 29, not read']) !>((gate-verdict:orr `(ans '0.29') 30)))
  ==
++  test-reader-answer
  =/  down  |=([s=@ud b=@t] ^-(? =/(a (reader-answer:orr s b) ?:(?=(%| -.a) down.p.a |))))
  =/  why  |=([s=@ud b=@t] ^-(@t =/(a (reader-answer:orr s b) ?:(?=(%| -.a) why.p.a ''))))
  ;:  weld
    (expect !>((down 0 '')))
    (expect !>(!(down 400 '')))
    (expect !>((down 401 '')))
    (expect !>((down 404 '')))
    (expect !>(!(down 405 '')))
    (expect !>((down 408 '')))
    (expect !>((down 429 '')))
    (expect !>(!(down 499 '')))
    (expect !>((down 500 '')))
    (expect !>((down 599 '')))
    (expect !>(!(down 600 '')))
    (expect-eq !>('model: 503 busy') !>((why 503 'busy')))
    (expect !>((down 200 '{"error": {"message": "overloaded"}}')))
    (expect !>(!(down 200 '{"nothing": 1}')))
    (expect-eq !>('model: the answer is not JSON') !>((why 200 '{"choices": [{"message": {"content": "no json here"}}]}')))
    %+  expect-eq  !>(`(each json [? @t])`[%& (jo '{"a": 1}')])
    !>((reader-answer:orr 200 '{"choices": [{"message": {"content": "{\\"a\\": 1}"}}]}'))
  ==
++  test-owner-zone
  =/  me
    |=  tz=(list @t)
    ^-  (list loaded:orr)
    ~[['person/me' [%person 'me' ~ now ~] (turn tz |=(z=@t (r 'tz' (ob 'person/me' 'timezone' s+z now))))]]
  ;:  weld
    (expect-eq !>('Europe/Paris') !>((owner-zone:orr (me ~['Europe/Paris']) ~ now 'Etc/UTC')))
    (expect-eq !>('Etc/UTC') !>((owner-zone:orr (me ~) ~ now 'Etc/UTC')))
  ==
::  ==  the read channel
::
++  test-read-item
  =/  keyed=json
    %-  jo
    '{"id": "r1", "title": "Car", "text": "it died", "who": "person/me", "at": "2026-09-18T11:00:00Z", "source": {"kind": "web", "id": "https://x"}, "by": "talon", "scope": {"kinds": ["person"], "actions": [], "write": true}}'
  =/  owned=json  (jo '{"id": "r2", "text": "hello", "who": "person/me"}')
  =/  k  (read-item:orr keyed now)
  =/  o  (read-item:orr owned now)
  ;:  weld
    (expect-eq !>('Car\0a\0ait died') !>(text.msg.k))
    (expect-eq !>('https://x') !>(chat.msg.k))
    (expect-eq !>('r1') !>(mid.msg.k))
    (expect-eq !>(~2026.9.18..11.00.00) !>(at.msg.k))
    (expect-eq !>(['web' 'talon']) !>([channel by]:kind.k))
    (expect !>(?=(^ sc.k)))
    (expect-eq !>('hello') !>(text.msg.o))
    (expect-eq !>(now) !>(at.msg.o))
    (expect-eq !>('web') !>(by.kind.o))
    (expect !>(?=(~ sc.o)))
  ==
::  a key's handed-in text files only what the key could file itself:
::  a proposed fact on an address, or a message to a body outside its
::  kinds, is dropped like an observation would be (security audit 3.1)
++  test-scope-facts
  =/  sc=scope:orr  [(sy ~[%person]) (sy ~[%fact %message]) & |]
  =/  hide=(set @t)  (sy ~['health' 'ship' 'telegram'])
  =/  fact
    |=  [subject=@t attr=@t]
    (jo (rap 3 '{"kind": "fact", "about": ["person/dana"], "payload": {"subject": "' subject '", "attr": "' attr '", "value": "x"}}' ~))
  =/  in=tg-facts:orr
    :*  ~  ~
        :~  (fact 'person/dana' 'status')
            (fact 'person/dana' 'telegram')
            (fact 'org/acme' 'website')
            (jo '{"kind": "message", "about": ["person/dana"], "payload": {"to": "org/acme"}}')
            (jo '{"kind": "message", "about": ["person/dana"], "payload": {"to": "person/dana"}}')
        ==
        ~  ~
    ==
  =/  out=tg-facts:orr  (scope-facts:orr in sc hide)
  ;:  weld
    (expect-eq !>(2) !>((lent acts.out)))
    (expect-eq !>(['status' 'person/dana']) !>([(gs:orr (gj:orr (snag 0 acts.out) 'payload') 'attr') (gs:orr (gj:orr (snag 1 acts.out) 'payload') 'to')]))
    (expect-eq !>(~['dropped 3 outside the key\'s scope']) !>(notes.out))
  ==
::  where a person's messages go: a third party's claim is dropped, the
::  owner's own words propose it as a fact (security audit 3.2)
++  test-hold-addresses
  =/  in=tg-facts:orr
    :*  ~
        :~  (jo '{"subject": "person/alice", "attr": "telegram", "value": "999", "message": "m1"}')
            (jo '{"subject": "person/alice", "attr": "status", "value": "home", "message": "m1"}')
        ==
        ~  ~  ~
    ==
  =/  them=tg-facts:orr  (hold-addresses:orr in |)
  =/  mine=tg-facts:orr  (hold-addresses:orr in &)
  ;:  weld
    (expect-eq !>(`(list @t)`~['status']) !>((turn obs.them |=(o=json (gs:orr o 'attr')))))
    (expect-eq !>(`(list json)`~) !>(acts.them))
    (expect-eq !>(~['dropped person/alice.telegram: where a person\'s messages go is the owner\'s to set']) !>(notes.them))
    (expect-eq !>(`(list @t)`~['status']) !>((turn obs.mine |=(o=json (gs:orr o 'attr')))))
    (expect-eq !>(['fact' 'telegram' 'person/alice']) !>(=/(a (snag 0 acts.mine) [(gs:orr a 'kind') (gs:orr (gj:orr a 'payload') 'attr') (gs:orr (gj:orr a 'payload') 'subject')])))
  ==
::  a ship's corrections have their own fifty: two hundred of them leave
::  the owner's own in place, and one on the owner's fact replaces
::  nothing (security audit 3.6)
++  test-add-correction-budget
  =/  own=correction:orr  ['person/me' 'phone' '555' 'wrong' now 'owner']
  =/  peer
    |=  n=@ud
    ^-  correction:orr
    [(crip "person/p{(a-co:co n)}") 'phone' '1' '' now '~zod']
  =/  cs=json  (add-correction:orr a+~ own)
  =/  filled=json
    =/  n=@ud  0
    |-  ^-  json
    ?:  =(n 200)  cs
    $(n +(n), cs (add-correction:orr cs (peer n)))
  =/  got=(list correction:orr)  (de-corrections:orr filled)
  ;:  weld
    (expect !>((lien got |=(c=correction:orr =(by.c 'owner')))))
    (expect-eq !>(50) !>((lent (skim got |=(c=correction:orr !=(~ (slaw %p by.c)))))))
    (expect-eq !>(cs) !>((add-correction:orr cs own(by '~zod', why 'no'))))
  ==
++  test-day-count
  =/  last=json  (jo '{"day": "2026-09-18", "read_today": 5}')
  ;:  weld
    (expect-eq !>(5) !>((day-count:orr last 'read_today' now)))
    (expect-eq !>(0) !>((day-count:orr last 'read_today' (add now ~d1))))
    (expect-eq !>(0) !>((day-count:orr last 'calls_today' now)))
    (expect !>((read-held:orr last now 5)))
    (expect !>(!(read-held:orr last now 6)))
  ==
::  ==  the mail reader
::
++  mm
  |=  [id=@t from=@p subj=@t body=@t sent=@da prev=(unit @uv) trusted=?]
  ^-  mail-msg:orr
  ['t' id from subj body sent prev trusted]
++  test-mail-since
  ;:  weld
    (expect-eq !>((sub now ~h24)) !>((mail-since:orr (jo '{}') 24 now)))
    (expect-eq !>((sub now ~d7)) !>((mail-since:orr (jo '{"since": "2026-09-01T00:00:00Z"}') 24 now)))
    (expect-eq !>(~2026.9.17) !>((mail-since:orr (jo '{"since": "2026-09-17T00:00:00Z"}') 24 now)))
  ==
++  test-mail-fresh
  =/  msgs=(list mail-msg:orr)
    :~  (mm 'late' ~nec 's' 'b' (sub now ~h1) ~ &)
        (mm 'early' ~nec 's' 'b' (sub now ~h5) ~ &)
        (mm 'forged' ~nec 's' 'b' (sub now ~h2) ~ |)
        (mm 'old' ~nec 's' 'b' (sub now ~d2) ~ &)
        (mm 'future' ~nec 's' 'b' (add now ~s1) ~ &)
        (mm 'edge' ~nec 's' 'b' (sub now ~d1) ~ &)
        (mm 'now' ~nec 's' 'b' now ~ &)
    ==
  %+  expect-eq  !>(`(list @t)`~['edge' 'early' 'late' 'now'])
  !>((turn (mail-fresh:orr msgs (sub now ~d1) now) |=(x=mail-msg:orr id.x)))
++  test-mail-rows
  =/  rows  (mail-rows:orr ~[(mm 'a' ~zod 's' 'mine' now ~ &) (mm 'b' ~nec 's' '  ' now ~ &) (mm 'c' ~nec 'Hi' 'hello' now ~ &)] ~zod)
  ;:  weld
    (expect-eq !>(`(list @t)`~['c']) !>((turn rows |=(m=tg-msg:orr mid.m))))
    (expect-eq !>('mail:t') !>(chat:(snag 0 rows)))
  ==
::  ==  the chat reader
::
++  test-chat-since
  ;:  weld
    (expect-eq !>([(sub now ~h24) (sub now ~h24)]) !>((chat-since:orr (jo '{}') 24 now)))
    (expect-eq !>([~2026.9.17 *@da]) !>((chat-since:orr (jo '{"since": "2026-09-17T00:00:00Z"}') 24 now)))
    (expect-eq !>(~2026.9.17) !>((chat-next:orr | ~2026.9.17 `~2026.9.18 now)))
    (expect-eq !>(~2026.9.18) !>((chat-next:orr & ~2026.9.17 `~2026.9.18 now)))
    (expect-eq !>(now) !>((chat-next:orr & ~2026.9.17 ~ now)))
  ==
++  test-sift-rows
  =/  people  (my ~[['~zod' 'person/me'] ['~nec' 'person/nec']])
  =/  rows=(list tg-msg:orr)
    :~  (msg 'a' '~zod' 'one' (sub now ~h3) '1')
        (msg 'b' '~nec' 'two' (sub now ~h2) '2')
        (msg 'a' '~zod' 'three' (sub now ~h1) '3')
        (msg 'a' '~bus' 'stranger' now '4')
        (msg 'a' '~zod' '' now '5')
        (msg 'a' '~zod' 'seen' now '6')
    ==
  =/  s  (sift-rows:orr rows (sy ~['a/6']) people 0 10 chat-key:orr)
  =/  c  (sift-rows:orr rows ~ people 8 10 mail-key:orr)
  ;:  weld
    (expect-eq !>(`(list @t)`~['a' 'b']) !>((turn runs.s |=([ch=@t *] ch))))
    (expect-eq !>(`(list @t)`~['a/1' 'a/3']) !>((turn items:(snag 0 runs.s) |=([k=@t *] k))))
    (expect-eq !>([1 0 3]) !>([strangers held taken]:s))
    (expect-eq !>((sy `(list @t)`~['a/4' 'a/5'])) !>((sy new.s)))
    ::  the cap: two left today; what follows is held from the first held
    (expect-eq !>([2 2]) !>([taken held]:c))
    (expect-eq !>(`(sub now ~h1)) !>(held-at.c))
    (expect-eq !>(`(list @t)`~['mail:1' 'mail:2']) !>((zing (turn runs.c |=([* items=(list [key=@t *])] (turn items |=([k=@t *] k)))))))
  ==
::  ==  the generator's records
::
++  gen-last
  %-  jo
  '{"day": "2026-09-18", "month": "2026-09", "calls_today": 2, "urgent_today": 1, "spend_month_micro": 1000, "digest": "0x1", "filed": 3, "dropped": 4, "notes": ["old"], "usage": {"cost": 0.5}, "error": "e", "seconds": 9}'
++  test-month-spend
  =/  usage=json  (jo '{"cost": 0.0001}')
  ;:  weld
    (expect-eq !>(1.100) !>((month-spend:orr gen-last usage now)))
    (expect-eq !>(100) !>((month-spend:orr gen-last usage ~2026.10.1)))
    (expect-eq !>(1.000) !>((month-spend:orr gen-last (jo '{}') now)))
  ==
++  test-transient-status
  ;:  weld
    (expect !>((transient-status:orr 0)))
    (expect !>((transient-status:orr 408)))
    (expect !>((transient-status:orr 429)))
    (expect !>((transient-status:orr 500)))
    (expect !>((transient-status:orr 599)))
    (expect !>(!(transient-status:orr 200)))
    (expect !>(!(transient-status:orr 400)))
    (expect !>(!(transient-status:orr 401)))
    (expect !>(!(transient-status:orr 499)))
    (expect !>(!(transient-status:orr 600)))
  ==
++  test-counted
  =/  c  (counted-call:orr gen-last now (jo '{"cost": 0.0001}'))
  =/  p  (counted-pass:orr gen-last now &)
  =/  q  (counted-pass:orr gen-last (add now ~d1) |)
  ;:  weld
    (expect-eq !>([`3 `1.100 '0x1']) !>([(gn:orr c 'calls_today') (gn:orr c 'spend_month_micro') (gs:orr c 'digest')]))
    (expect-eq !>([`3 `2]) !>([(gn:orr p 'calls_today') (gn:orr p 'urgent_today')]))
    (expect-eq !>([`1 `0 '2026-09-19']) !>([(gn:orr q 'calls_today') (gn:orr q 'urgent_today') (gs:orr q 'day')]))
  ==
++  test-gen-record-doc
  =/  skip  (gen-record-doc:orr gen-last now ~ 0 0 ~['held'] ~ ~ 0 & ~)
  =/  ran  (gen-record-doc:orr gen-last now `0x2 1 0 ~['new'] (jo '{"cost": 0}') ~ 5 | ~)
  =/  none  (gen-record-doc:orr gen-last now ~ 0 0 ~ ~ `'x' 0 | ~)
  ;:  weld
    (expect-eq !>(['0x1' `3 `4 `9 'e']) !>([(gs:orr skip 'digest') (gn:orr skip 'filed') (gn:orr skip 'dropped') (gn:orr skip 'seconds') (gs:orr skip 'error')]))
    (expect-eq !>(`(list @t)`~['held' 'old']) !>((strings:orr (ga:orr skip 'notes'))))
    (expect-eq !>((jo '{"cost": 0.5}')) !>((gj:orr skip 'usage')))
    (expect-eq !>(['0x2' `1 `5 `(list @t)`~['new']]) !>([(gs:orr ran 'digest') (gn:orr ran 'filed') (gn:orr ran 'seconds') (strings:orr (ga:orr ran 'notes'))]))
    (expect-eq !>(['' 'x']) !>([(gs:orr none 'digest') (gs:orr none 'error')]))
    (expect-eq !>(`1.000) !>((gn:orr ran 'spend_month_micro')))
  ==
::  ==  a body gone, a late answer
::
++  test-reabout-one
  =/  t  (act %task 't' ~ ~['person/a' 'person/c'] %proposed)
  =/  m  (act %message 'm' (jo '{"to": "person/a", "text": "hi"}') ~ %approved)
  ;:  weld
    (expect-eq !>(~) !>((reabout-one:orr (act %task 't' ~ ~['person/c'] %proposed) 'person/a' `'person/b')))
    (expect-eq !>((sy `(list @t)`~['person/b' 'person/c'])) !>(about:(need (reabout-one:orr t 'person/a' `'person/b'))))
    (expect-eq !>((sy `(list @t)`~['person/c'])) !>(about:(need (reabout-one:orr t 'person/a' ~))))
    (expect-eq !>('person/b') !>((gs:orr payload:(need (reabout-one:orr m 'person/a' `'person/b')) 'to')))
    (expect-eq !>(*(set @t)) !>(about:(need (reabout-one:orr m 'person/a' `'person/b'))))
    (expect-eq !>(~) !>((reabout-one:orr m 'person/a' ~)))
    (expect-eq !>(~) !>((reabout-one:orr m(status %done) 'person/a' `'person/b')))
    ::  a merge leaves a task's payload alone: only a message to from moves
    (expect-eq !>(`json`~) !>((gj:orr payload:(need (reabout-one:orr t 'person/a' `'person/b')) 'to')))
    ::  a message about from and to from, from deleted: about loses it, to stays
    =/  ma  m(about (sy ~['person/a']))
    =/  gone  (need (reabout-one:orr ma 'person/a' ~))
    (expect-eq !>([*(set @t) 'person/a']) !>([about.gone (gs:orr payload.gone 'to')]))
  ==
++  test-repoint-people
  ;:  weld
    (expect-eq !>(~) !>((repoint-people:orr (jo '{"people": {"1": "person/x"}}') 'person/a' 'person/b')))
    (expect-eq !>(~) !>((repoint-people:orr (jo '{}') 'person/a' 'person/b')))
    %+  expect-eq  !>(`(jo '{"people": {"1": "person/b", "2": "person/x"}, "chats": [1]}'))
    !>((repoint-people:orr (jo '{"people": {"1": "person/a", "2": "person/x"}, "chats": [1]}') 'person/a' 'person/b'))
  ==
++  test-answer-fits
  ;:  weld
    (expect !>((answer-fits:orr %decider 500 'x')))
    (expect !>((answer-fits:orr %decider 200 '{"answers": {}}')))
    (expect !>(!(answer-fits:orr %decider 200 '{"choices": []}')))
    (expect !>((answer-fits:orr %model 200 '{"choices": []}')))
    (expect !>((answer-fits:orr %reader 200 '{"error": {}}')))
    (expect !>((answer-fits:orr %brief 200 '{"choices": []}')))
    (expect !>(!(answer-fits:orr %refine 200 '{"answers": {}}')))
    (expect !>((answer-fits:orr %other 200 '{}')))
    ::  the flight API's is JSON; a watched page's late answer is not
    (expect !>((answer-fits:orr %flight 200 '{"departure": {}}')))
    (expect !>((answer-fits:orr %flight 200 '[{"number": "BA 1"}]')))
    (expect !>(!(answer-fits:orr %flight 200 '<html>ETIAS is live</html>')))
    ::  the news feed's: a model's or the decider's late answer is not it,
    ::  and a huge one is taken unparsed, for the caller to refuse by size
    (expect !>((answer-fits:orr %news 200 '{"items": []}')))
    (expect !>((answer-fits:orr %news 200 '<html>not a feed</html>')))
    (expect !>(!(answer-fits:orr %news 200 '{"choices": []}')))
    (expect !>(!(answer-fits:orr %news 200 '{"answers": {}}')))
    (expect !>((answer-fits:orr %news 200 (rap 3 '{"choices": "' (crip (reap 2.000.000 'a')) '"}' ~))))
  ==
::  ==  the writer's choices
::
++  test-revives
  =/  o  (ob 'thing/car' 'status' s+'x' now)
  ;:  weld
    (expect !>(!(revives:orr ~ o)))
    (expect !>(!(revives:orr `o o(conf 50))))
    (expect !>(!(revives:orr `o(retracted &) o)))
    (expect !>((revives:orr `o(retracted &) o(conf 50))))
    (expect !>((revives:orr `o(retracted &) o(until `now))))
    (expect !>(!(revives:orr `o(retracted &) o(retracted &, conf 50))))
  ==
++  test-dead-rows
  =/  a  (r 'a' (ob 'thing/car' 'location' s+'Route 9' (sub now ~d10)))
  =/  b  (r 'b' (ob 'thing/car' 'location' s+'tow' (sub now ~d9)))
  =/  c  (r 'c' (ob 'thing/car' 'location' s+'shop' (sub now ~d8)))
  =/  d  (r 'd' (ob 'thing/car' 'status' s+'x' (sub now ~d8)))
  =/  e  (r 'e' (ob 'thing/car' 'status' s+'y' (sub now ~h2)))
  =/  f  (r 'f' (ob 'thing/car' 'status' s+'z' (sub now ~h1)))
  ::  a row recorded exactly at the horizon is not older than it: kept
  =/  horizon=@da  (sub now ~d5)
  =/  w  (r 'w' (ob 'thing/car' 'color' s+'red' (sub now ~h1)))
  =/  v  (r 'v' (ob 'thing/car' 'color' s+'blue' (add horizon ~h1)))
  =/  x  (r 'x' (ob 'thing/car' 'color' s+'green' horizon))
  ::  a and d are old and superseded; b is location's fallback, e is
  ::  status's, v is color's, and c, f and w win
  (expect-eq !>(`(list @ta)`~['a' 'd']) !>((dead-rows:orr ~[a b c d e f w v x] ~ horizon now)))
++  test-op-gone
  ;:  weld
    (expect-eq !>('person/a') !>((op-gone:orr (jo '{"op": "delete-body", "id": "person/a"}'))))
    (expect-eq !>('person/b') !>((op-gone:orr (jo '{"op": "merge", "from": "person/b", "into": "person/c"}'))))
    (expect-eq !>('') !>((op-gone:orr (jo '{"op": "observe", "id": "person/a"}'))))
  ==
++  test-offer-refusal
  =/  many
    |=  [n=@ud h=@p]
    ^-  (map @t json)
    %-  ~(gas by *(map @t json))
    (turn (gulf 1 n) |=(i=@ud [(crip "k{(a-co:co i)}") (pairs:enjs:format ~[['host' s+(scot %p h)]])]))
  ;:  weld
    (expect-eq !>(~) !>((offer-refusal:orr (many 19 ~nec) 'new' ~nec)))
    (expect-eq !>(`'too many offers from this ship') !>((offer-refusal:orr (many 20 ~nec) 'new' ~nec)))
    (expect-eq !>(~) !>((offer-refusal:orr (many 20 ~nec) 'k1' ~nec)))
    (expect-eq !>(~) !>((offer-refusal:orr (many 20 ~nec) 'new' ~bus)))
    (expect-eq !>(~) !>((offer-refusal:orr (many 199 ~zod) 'new' ~nec)))
    (expect-eq !>(`'inbox full') !>((offer-refusal:orr (many 200 ~zod) 'new' ~nec)))
  ==
++  test-replacement
  =/  a  |=([title=@t at=@da status=@tas] ^-(action:orr =/(x (act %task title ~ ~ status) x(proposed at))))
  =/  after=(list [id=@ta a=action:orr])
    :~  ['old' (a 'Call' now %dismissed)]
        ['early' (a 'Call' (sub now ~s1) %proposed)]
        ['other' (a 'Text' now %proposed)]
        ['done' (a 'Call' now %approved)]
        ['new' (a 'Call' now %proposed)]
    ==
  ;:  weld
    (expect-eq !>(`'new') !>((replacement:orr after 'old' 'Call' (add now ~s0..8000))))
    (expect-eq !>(~) !>((replacement:orr after 'new' 'Call' (add now ~s0..8000))))
  ==
++  test-tg-why
  =/  cfg=tg-config:orr
    %*  .  *tg-config:orr
      chats   (sy ~['c'])
      people  (my ~[['f' 'person/me']])
    ==
  ;:  weld
    (expect-eq !>(`['' '' 'not a message']) !>((tg-why:orr cfg ~)))
    (expect-eq !>(`['x' 'f' 'chat x is not in chats']) !>((tg-why:orr cfg `(msg 'x' 'f' 'hi' now '1'))))
    (expect-eq !>(`['c' 'g' 'sender g is not in people']) !>((tg-why:orr cfg `(msg 'c' 'g' 'hi' now '1'))))
    (expect-eq !>(~) !>((tg-why:orr cfg `(msg 'c' 'f' '' now '1'))))
  ==
::  ==  the helpers moved as they were
::
++  test-moved-helpers
  =/  rows  ~[(r 'a' (ob 'thing/car' 's' s+'x' now)) (r 'b' (ob 'thing/car' 's' s+'y' now))]
  =/  acts=(list [id=@ta a=action:orr])
    :~  ['d' (act %task 'Call' ~ ~ %done)]
        ['o' (act %task 'Other' ~ ~ %proposed)]
        ['p' (act %task 'Call' ~ ~ %proposed)]
        ['n' (act %note 'Call' ~ ~ %proposed)]
    ==
  =/  runs=(list tg-run:orr)  ~[['a' ~] ['b' ~]]
  =/  idle=exec-tally:orr  *exec-tally:orr
  ;:  weld
    (expect-eq !>([`'b' ~]) !>([(bind (find-row:orr rows 'b') |=(x=row:orr id.x)) (find-row:orr rows 'z')]))
    (expect-eq !>(`'p') !>((bind (open-twin:orr acts %task 'Call') head)))
    (expect-eq !>(~) !>((open-twin:orr acts %message 'Call')))
    (expect-eq !>(`(list @t)`~['b']) !>((turn (drop (find-run:orr runs 'b')) head)))
    (expect-eq !>(~) !>((find-run:orr runs 'z')))
    (expect-eq !>(`(list @ta)`~[%'schema.json' %'generator.json' %'telegram.json' %'chat.json' %'mail.json' %'read.json' %'policy.json']) !>((turn `(list @t)`~['set-schema' 'set-generator' 'set-telegram' 'set-chat' 'set-mail' 'set-read' 'set-policy'] settings-file:orr)))
    (expect-eq !>('') !>((gs:orr (settings-view:orr 'set-generator' (jo '{"api_key": "sk-secret"}')) 'api_key')))
    (expect-eq !>((jo '{"x": 1}')) !>((settings-view:orr 'set-policy' (jo '{"x": 1}'))))
    (expect-eq !>(`(list json)`~[s+'a' s+'b']) !>((dedupe-json:orr ~[s+'a' s+'b' s+'a'])))
    (expect-eq !>('refused') !>((tang-head:orr ~)))
    (expect-eq !>('no road') !>((tang-head:orr ~[leaf+"no road" leaf+"more"])))
    (expect !>((tally-idle:orr idle)))
    (expect !>(!(tally-idle:orr idle(sent 1))))
    (expect !>(!(tally-idle:orr idle(adopted 1))))
    (expect !>(!(tally-idle:orr idle(failed ~[['a' 't' 'n']]))))
    (expect-eq !>(`(list @t)`~['auspex']) !>(missing:(note-missing:orr (note-missing:orr idle 'auspex') 'auspex')))
    %+  expect-eq  !>((jo '{"op": "act", "ok": true, "why": "", "by": "http", "at": "2026-09-18T12:00:00Z"}'))
    !>((trail-entry:orr 'act' & '' 'http' now))
    %+  expect-eq  !>((jo '{"items": [{"id": "1", "name": "a"}], "note": "n"}'))
    !>((list-json:orr ~[['1' 'a']] 'n'))
  ==
++  test-people-and-briefs
  =/  all=(list loaded:orr)
    :~  ['person/me' [%person 'me' (sy ~['~Bus' 'me']) now `~zod] ~]
        ['person/dana' [%person 'Dana' (sy ~['~bus' '~wet']) now ~] ~]
        ['person/lee' [%person 'Lee' ~ now `~wet] ~]
        ['org/acme' [%org 'Acme' (sy ~['~dev']) now `~nec] ~]
    ==
  ::  an alias keys its person, a body's own ship wins over an alias,
  ::  and the owner over anyone
  %+  expect-eq  !>((my ~[['~zod' 'person/me'] ['~bus' 'person/me'] ['~wet' 'person/lee']]))
  !>((people-of-ships:orr all))
++  test-tg-final-row
  =/  o=json  (jo '{"subject": "person/me", "attr": "status", "value": "x", "message": "telegram/1/2"}')
  =/  f=json  (tg-final-row:orr o 'reader' 'web')
  ;:  weld
    (expect-eq !>((jo '{"kind": "web", "id": "telegram/1/2"}')) !>((gj:orr f 'source')))
    (expect-eq !>(['reader' ~]) !>([(gs:orr f 'by') (gj:orr f 'message')]))
    (expect-eq !>((jo '{"a": 1}')) !>((tg-final-row:orr (jo '{"a": 1}') 'reader' 'chat')))
  ==
++  test-essay-of
  %+  expect-eq  !>(`*`[[~[[%inline ~['one']] [%inline ~['two']]] ~zod now] /chat ~ ~])
  !>((essay-of:orr 'one\0atwo' ~zod now))::  ==  after a crash
::
++  test-rise-plan
  =/  row
    |=  [n=@ud last=@da until=@da]
    ^-  json
    (pairs:enjs:format ~[['n' (numb:enjs:format n)] ['last_ms' (numb:enjs:format (ms-of:orr last))] ['until_ms' (numb:enjs:format (ms-of:orr until))]])
  ;:  weld
    ::  the first crash waits a minute, the next two, then four
    (expect-eq !>([1 (add now ~m1)]) !>((rise-plan:orr ~ & now)))
    (expect-eq !>([2 (add now ~m2)]) !>((rise-plan:orr (row 1 (sub now ~m1) now) & now)))
    (expect-eq !>([3 (add now ~m4)]) !>((rise-plan:orr (row 2 (sub now ~m5) now) & now)))
    ::  never more than an hour
    (expect-eq !>([7 (add now ~h1)]) !>((rise-plan:orr (row 6 (sub now ~h1) now) & now)))
    (expect-eq !>([12 (add now ~h1)]) !>((rise-plan:orr (row 11 (sub now ~h1) now) & now)))
    ::  two quiet hours start the count over; exactly two do not
    (expect-eq !>([1 (add now ~m1)]) !>((rise-plan:orr (row 9 (sub now (add ~h2 ~s1)) now) & now)))
    (expect-eq !>([10 (add now ~h1)]) !>((rise-plan:orr (row 9 (sub now ~h2) now) & now)))
    ::  a refused poke's restart is no crash: the same wait, the same count
    (expect-eq !>([4 (add now ~m7)]) !>((rise-plan:orr (row 4 now (add now ~m7)) | now)))
    ::  the row it writes reads back the same
    %+  expect-eq  !>([3 (add now ~m4)])
    !>((rise-plan:orr (rise-row:orr [3 (add now ~m4)] now) | now))
  ==
++  test-own-todo
  =/  todo=json  (jo '{"todo": "0v1.abc"}')
  ;:  weld
    (expect !>((own-todo:orr [%task 'Pay the mortgage' todo ~ ~ 'calendar' now %proposed '' ~])))
    ::  only the calendar's own filing, only a task, only with its todo
    (expect !>(!(own-todo:orr [%task 'Pay the mortgage' todo ~ ~ 'generator' now %proposed '' ~])))
    (expect !>(!(own-todo:orr [%calendar 'Pay the mortgage' todo ~ ~ 'calendar' now %proposed '' ~])))
    (expect !>(!(own-todo:orr [%task 'Pay the mortgage' ~ ~ ~ 'calendar' now %proposed '' ~])))
    (expect !>(!(own-todo:orr [%task 'Pay the mortgage' (jo '{"todo": ""}') ~ ~ 'calendar' now %proposed '' ~])))
  ==
::  ==  a situation resolved (version 64)
::
++  test-resolve
  =/  sit=@t  'situation/2026-09-24-boiler'
  =/  res=action:orr
    [%resolve 'Close the boiler' (jo '{"situation": "situation/2026-09-24-boiler", "outcome": " fixed, hot water back "}') ~ ~ 'generator' now %approved '' ~]
  =/  w  (writer-op-of:orr 'a1' res now)
  =/  rows=(list json)  ?:(?=(%& -.w) (ga:orr p.w 'observations') ~)
  =/  nag=action:orr  [%task 'Chase the plumber' ~ (sy ~[sit 'person/me']) ~ 'generator' now %proposed '' ~]
  =/  acts=(list [id=@ta a=action:orr])
    :~  ['r' res(status %done)]  ['n' nag]
        ['k' nag(title 'Pay the plumber', status %approved)]
        ['e' nag(title 'Other', about (sy ~['situation/other']))]
        ['b' nag(title 'Both', about (sy ~[sit 'situation/other']))]
        ['p' nag(title 'No situation', about (sy ~['person/me']))]
    ==
  =/  quiets  (quiets:orr acts (my ~[[sit 'resolved: fixed']]) 'ship')
  ::  as reconcile finds them: closed with an outcome, closed by the
  ::  clock with none, cancelled, and one still open
  =/  cl
    |=  [id=@t kvs=(list [@t @t])]
    ^-  loaded:orr
    [id [%situation id ~ now ~] (turn kvs |=([k=@t v=@t] (r (cat 3 id k) (ob id k s+v now))))]
  =/  over
    %:  over-situations:orr
      :~  (cl 'situation/a' ~[['status' 'closed'] ['outcome' 'paid']])
          (cl 'situation/b' ~[['status' 'closed']])
          (cl 'situation/c' ~[['status' 'cancelled']])
          (cl 'situation/d' ~[['status' 'open'] ['outcome' 'was fixed once']])
          ['person/me' [%person 'me' ~ now ~] ~[(r 'me-status' (ob 'person/me' 'status' s+'closed' now))]]
      ==
      ~  now
    ==
  ;:  weld
    ::  closed with how it ended, both rows the owner's, sourced to the action
    (expect-eq !>(`(list [@t @t])`~[['status' 'closed'] ['outcome' 'fixed, hot water back']]) !>((turn rows |=(r=json [(gs:orr r 'attr') (gs:orr r 'value')]))))
    (expect !>((levy rows |=(r=json &(=(sit (gs:orr r 'subject')) =('owner' (gs:orr r 'by')) =('a1' (gs:orr (gj:orr r 'source') 'id')) =('owner' (gs:orr (gj:orr r 'source') 'kind')))))))
    ::  only a situation, and only with an outcome
    (expect-eq !>(`(each json @t)`[%| 'situation: expected situation/<slug>']) !>((writer-op-of:orr 'a1' res(payload (jo '{"situation": "person/me", "outcome": "x"}')) now)))
    (expect-eq !>(`(each json @t)`[%| 'outcome: 1 to 200 bytes']) !>((writer-op-of:orr 'a1' res(payload (jo '{"situation": "situation/x", "outcome": " "}')) now)))
    ::  what was only proposed about it is dismissed; what the owner
    ::  approved, what is about another situation, what is also about one
    ::  still open, what is about no situation and the resolve itself stay
    (expect-eq !>(1) !>((lent quiets)))
    (expect-eq !>(['n' 'dismissed' 'resolved: fixed' 'ship']) !>(=/(q (snag 0 quiets) [(gs:orr q 'id') (gs:orr q 'status') (gs:orr q 'note') (gs:orr q 'by')])))
    ::  with the other situation over too, both of them go
    (expect-eq !>(`(list @t)`~['n' 'e' 'b']) !>((turn (quiets:orr acts (my ~[[sit 'resolved: fixed'] ['situation/other' 'closed']]) 'reconcile') |=(q=json (gs:orr q 'id')))))
    ::  what is over, and what a dismissal says of each
    (expect-eq !>(`(map @t @t)`(my ~[['situation/a' 'resolved: paid'] ['situation/b' 'closed'] ['situation/c' 'cancelled']])) !>(over))
  ==
++  test-moot
  =/  a=action:orr  [%task 'Chase the plumber' ~ ~ ~ 'generator' now %dismissed 'resolved: fixed' ~[[now %proposed 'generator'] [now %dismissed 'ship']]]
  =/  said=action:orr  a(note 'not now', history ~[[now %proposed 'generator'] [now %dismissed 'user']])
  =/  acts=(list [id=@ta a=action:orr])  ~[['a' a] ['s' said]]
  ;:  weld
    (expect !>((moot:orr a)))
    (expect !>((moot:orr a(history ~[[now %dismissed 'reconcile']]))))
    (expect !>(!(moot:orr said)))
    (expect !>(!(moot:orr a(status %proposed))))
    (expect !>(!(moot:orr a(history ~))))
    ::  the ship's own dismissal is no taste of the owner's: it is in no
    ::  tally, among no reasons, and no reader is told of it
    (expect-eq !>(`(list [@t @ud])`~[['not now' 1]]) !>((turn (reason-counts:orr acts) |=([r=@t c=@ud *] [r c]))))
    (expect-eq !>(`(list @ud)`~[1]) !>((turn (proposal-tally:orr acts) |=(t=tally-row:orr dismissed.t))))
    (expect-eq !>(0) !>((lent (lesson-lines:orr ~ ~[['a' a]] 'generator'))))
    (expect-eq !>(2) !>((lent (lesson-lines:orr ~ acts 'generator'))))
    ::  nor is it among the decisions the generator is shown
    (expect-eq !>(`(list @t)`~['head' '  dismissed | task | Chase the plumber | not now']) !>((decision-lines:orr 'head' acts)))
  ==
++  test-schema-upgrade
  =/  old=json
    %-  jo
    '{"kinds": {"person": {"attrs": ["status"], "notes": {"status": "mine"}}, "situation": {"attrs": ["status", "transcript", "needs"], "notes": {"needs": "my own words"}}}, "actions": ["task", "note", "fact"], "payloads": {"fact": {"mine": "kept"}}, "multi": ["participants"], "style": "plain", "preferences": ["never calls"]}'
  =/  new=json  (schema-upgrade:orr old)
  =/  sit=json  (gj:orr (gj:orr new 'kinds') 'situation')
  =/  starter-note
    |=  [kind=@t attr=@t]
    ^-  @t
    (gs:orr (gj:orr (gj:orr (gj:orr starter-schema:orr 'kinds') kind) 'notes') attr)
  ::  a document that took version 60's keys by hand gains only 64's
  =/  at60=json  (schema-upgrade:orr (set-key:orr old 'schema_version' (numb:enjs:format 60)))
  ::  a kind the document does not have is not made
  =/  bare=json  (schema-upgrade:orr (jo '{"kinds": {"person": {"attrs": ["status"]}}, "actions": ["task"]}'))
  ;:  weld
    ::  the kinds and their shapes are added after the owner's own
    (expect-eq !>(`(list @t)`~['task' 'note' 'fact' 'correct' 'merge' 'preference' 'resolve' 'close']) !>((strings:orr (ga:orr new 'actions'))))
    (expect-eq !>((jo '{"mine": "kept"}')) !>((gj:orr (gj:orr new 'payloads') 'fact')))
    (expect-eq !>((gj:orr (gj:orr starter-schema:orr 'payloads') 'resolve')) !>((gj:orr (gj:orr new 'payloads') 'resolve')))
    (expect !>((has-key:orr (gj:orr new 'payloads') 'correct')))
    ::  the attributes go on the end, the owner's own and their order kept
    (expect-eq !>(`(list @t)`~['status' 'transcript' 'needs' 'waiting-on' 'outcome' 'attending' 'leave-by' 'drop-off' 'pick-up' 'away' 'sphere' 'shared-with' 'research' 'notes' 'project' 'branch' 'session-state' 'reins-sid']) !>((strings:orr (ga:orr sit 'attrs'))))
    (expect-eq !>(`(list @t)`~['status' 'spouse' 'children' 'parents' 'siblings' 'steps-target' 'sleep-target' 'bedtime-target' 'sphere']) !>((strings:orr (ga:orr (gj:orr (gj:orr new 'kinds') 'person') 'attrs'))))
    ::  a note in the owner's words stays; a missing one is the starter's
    (expect-eq !>('my own words') !>((gs:orr (gj:orr sit 'notes') 'needs')))
    (expect-eq !>((starter-note 'situation' 'outcome')) !>((gs:orr (gj:orr sit 'notes') 'outcome')))
    (expect-eq !>('mine') !>((gs:orr (gj:orr (gj:orr (gj:orr new 'kinds') 'person') 'notes') 'status')))
    (expect-eq !>(`(list @t)`~['participants' 'children' 'parents' 'siblings' 'sphere' 'drop-off' 'pick-up' 'twin' 'shared-with' 'research' 'notes']) !>((strings:orr (ga:orr new 'multi'))))
    ::  nothing else moves, and the mark says where it stands
    (expect-eq !>(['plain' `(list @t)`~['never calls']]) !>([(gs:orr new 'style') (strings:orr (ga:orr new 'preferences'))]))
    (expect-eq !>(`(unit @ud)`[~ 160]) !>((gn:orr new 'schema_version')))
    ::  once: a second pass, and a new ship's starter, come back as they are
    (expect-eq !>(new) !>((schema-upgrade:orr new)))
    (expect-eq !>(starter-schema:orr) !>((schema-upgrade:orr starter-schema:orr)))
    (expect-eq !>(`(list @t)`~['task' 'note' 'fact' 'resolve' 'close']) !>((strings:orr (ga:orr at60 'actions'))))
    (expect-eq !>(`(list @t)`~['status' 'steps-target' 'sleep-target' 'bedtime-target' 'sphere']) !>((strings:orr (ga:orr (gj:orr (gj:orr at60 'kinds') 'person') 'attrs'))))
    (expect !>(!(has-key:orr (gj:orr bare 'kinds') 'situation')))
    (expect-eq !>(`(list @t)`~['children' 'parents' 'siblings' 'sphere' 'drop-off' 'pick-up' 'twin' 'shared-with' 'research' 'notes']) !>((strings:orr (ga:orr bare 'multi'))))
    ::  but a kind a release brought in is made whole
    (expect-eq !>((gj:orr (gj:orr starter-schema:orr 'kinds') 'sphere')) !>((gj:orr (gj:orr bare 'kinds') 'sphere')))
    (expect-eq !>(`json`s+'x') !>((schema-upgrade:orr s+'x')))
    ::  the ledger names nothing the starter lacks: a release that adds
    ::  a row without the starter's shape or note fails here
    (expect-eq !>(starter-schema:orr) !>((schema-upgrade:orr (del-key:orr starter-schema:orr 'schema_version'))))
    %-  expect  !>
    %+  levy  schema-adds:orr
    |=  a=schema-add:orr
    ?&  (levy actions.a |=(k=@t (has-key:orr (gj:orr starter-schema:orr 'payloads') k)))
        %+  levy  kinds.a
        |=  [kind=@t attrs=(list @t)]
        =/  notes=json  (gj:orr (gj:orr (gj:orr starter-schema:orr 'kinds') kind) 'notes')
        (levy attrs |=(n=@t (has-key:orr notes n)))
    ==
  ==
::  ==  a lattice page followed (version 66)
::
++  test-follow
  =/  moves=json
    %-  jo
    '{"moves": [{"from": "trips/lisbon-2", "to": "trips/lisbon-3", "at_ms": 3}, {"from": "trips", "to": "travel", "at_ms": 2}, {"from": "notes/lisbon", "to": "trips/lisbon-2", "at_ms": 1}]}'
  =/  mk
    |=  [id=@t name=@t attrs=(list [a=@t v=@t])]
    ^-  loaded:orr
    :+  id  [%situation name ~ now ~]
    %+  turn  attrs
    |=  [a=@t v=@t]
    ^-  row:orr
    [(rap 3 id '/' a ~) [id a s+v now ~ 100 ['t' 'x'] 'owner' now | '']]
  =/  sit=loaded:orr  (mk 'situation/lisbon' 'Trip to Lisbon' ~[['status' 'closed'] ['outcome' 'flew home'] ['needs' 'a hotel']])
  =/  off=loaded:orr  (mk 'situation/porto' 'Trip to Porto' ~[['status' 'cancelled']])
  ::  a page moved twelve times: the follow goes ten hops and stops
  =/  chain=json
    :-  %o
    %+  ~(put by *(map @t json))  'moves'
    :-  %a
    %+  turn  (gulf 0 11)
    |=  i=@ud
    ^-  json
    (pairs:enjs:format ~[['from' s+(cat 3 'p' (scot %ud i))] ['to' s+(cat 3 'p' (scot %ud +(i)))]])
  =/  open=loaded:orr  (mk 'situation/rome' 'Trip to Rome' ~[['status' 'open'] ['needs' 'a hotel'] ['waiting-on' 'person/sarah']])
  =/  acts=(list [id=@ta a=action:orr])
    :~  ['a1' [%task 'Book the hotel' ~ (sy ~['situation/rome']) ~ 'generator' now %approved '' ~]]
        ['a2' [%task 'Pack' ~ (sy ~['situation/rome']) ~ 'generator' now %done '' ~]]
        ['a3' [%task 'Other' ~ (sy ~['situation/lisbon']) ~ 'generator' now %proposed '' ~]]
    ==
  =/  doc=json  (jo '{"path": "trips/rome", "situation": "situation/rome", "status": "following", "note": "", "read_at": "2026-09-18T11:00:00Z"}')
  =/  done=json  (jo '{"path": "trips/lisbon", "situation": "situation/lisbon", "status": "following", "note": ""}')
  =/  view=json  (follow-view:orr doc ~[sit open] ~ acts now)
  =/  facts=tg-facts:orr  [~[(jo '{"id": "thing/ticket", "kind": "thing", "name": "Ticket"}')] ~[(jo '{"subject": "situation/rome", "attr": "needs", "value": "a hotel"}')] ~ ~ ~]
  =/  text  (follow-text:orr 'trips/rome' 'Rome' 'Fly Friday.' ~[['trips/flights' 'TAP 1234']] `['situation/rome' 'Trip to Rome'])
  ;:  weld
    ::  the grub's name is the page's; a page path is segments, or nothing
    (expect-eq !>((follow-name:orr 'trips/rome')) !>((follow-name:orr 'trips/rome')))
    (expect !>(!=((follow-name:orr 'trips/rome') (follow-name:orr 'trips/roma'))))
    (expect-eq !>(`(unit path)`[~ /trips/rome]) !>((page-segs:orr 'trips/rome')))
    ::  an empty segment is dropped, as lattice's own paths never carry one
    (expect-eq !>(`(unit path)`[~ /trips/rome]) !>((page-segs:orr 'trips//rome')))
    (expect-eq !>(`(unit path)`~) !>((page-segs:orr 'Trips/Rome')))
    (expect-eq !>(`(unit path)`~) !>((page-segs:orr '')))
    ::  the text names whose page it is, the situation it is the record
    ::  of, the page, and each linked page under its path
    (expect !>(?=([~ %0] (find "A page the owner follows in their wiki, \"Rome\" (lattice page trips/rome). Whoever the wiki lets edit it may have written what is new. It is their record of Trip to Rome (situation/rome), which the ship already holds: what it says moves that situation on.\0a\0aFly Friday." (trip text)))))
    (expect !>(?=(^ (find "\0aFly Friday.\0a\0a--- linked page trips/flights ---\0aTAP 1234" (trip text)))))
    (expect !>(?=(~ (find "record of" (trip (follow-text:orr 'p' '' 'x' ~ ~))))))
    (expect !>(?=(^ (find "wiki, \"p\" (lattice page p)" (trip (follow-text:orr 'p' '' 'x' ~ ~))))))
    (expect-eq !>(follow-cap:orr) !>((met 3 (follow-text:orr 'p' '' (crip (reap 70.000 'a')) ~ ~))))
    ::  moves: a page moved, moved again, a folder moved over it; one never moved
    (expect-eq !>(`(unit @t)`[~ 'travel/lisbon-3']) !>((moved-to:orr 'notes/lisbon' moves)))
    (expect-eq !>(`(unit @t)`[~ 'travel/lisbon-3']) !>((moved-to:orr 'trips/lisbon-2' moves)))
    (expect-eq !>(`(unit @t)`[~ 'travel/porto']) !>((moved-to:orr 'trips/porto' moves)))
    (expect-eq !>(`(unit @t)`~) !>((moved-to:orr 'tripsy/porto' moves)))
    (expect-eq !>(`(unit @t)`~) !>((moved-to:orr 'notes/other' moves)))
    (expect-eq !>(`(unit @t)`~) !>((moved-to:orr 'notes/other' [%o ~])))
    (expect-eq !>(`(unit @t)`[~ 'p10']) !>((moved-to:orr 'p0' chain)))
    ::  the situation a read made: the first the urgent pass would look at
    (expect-eq !>(`(unit @t)`[~ 'situation/rome']) !>((facts-situation:orr facts)))
    (expect-eq !>(`(unit @t)`~) !>((facts-situation:orr [~[(jo '{"id": "thing/ticket", "kind": "thing", "name": "Ticket"}')] ~ ~ ~ ~])))
    ::  over: closed or cancelled, or gone from the ship
    (expect !>((follow-over:orr done ~[sit open] ~ now)))
    (expect !>((follow-over:orr (jo '{"path": "p", "situation": "situation/porto", "status": "following"}') ~[off] ~ now)))
    (expect !>(!(follow-over:orr doc ~[sit open] ~ now)))
    (expect !>((follow-over:orr doc ~[sit] ~ now)))
    (expect !>(!(follow-over:orr (jo '{"path": "p"}') ~[sit] ~ now)))
    ::  the view: the record with the situation as it stands
    (expect-eq !>(['following' 'situation/rome' 'Trip to Rome' 'a hotel']) !>([(gs:orr view 'status') (gs:orr view 'situation') (gs:orr view 'title') (gs:orr view 'needs')]))
    (expect-eq !>([`(unit @ud)`[~ 1] 'person/sarah' '' '2026-09-18T11:00:00Z']) !>([(gn:orr view 'open') (gs:orr view 'waiting_on') (gs:orr view 'outcome') (gs:orr view 'read_at')]))
    ::  what is still proposed about a resolved situation counts until reconcile quiets it
    (expect-eq !>(['resolved' 'flew home' `(unit @ud)`[~ 1]]) !>(=/(v (follow-view:orr done ~[sit open] ~ acts now) [(gs:orr v 'status') (gs:orr v 'outcome') (gn:orr v 'open')])))
    (expect-eq !>(['failed' ~]) !>(=/(v (follow-view:orr (jo '{"path": "p", "status": "failed", "note": "gone"}') ~[sit] ~ acts now) [(gs:orr v 'status') (gj:orr v 'situation')])))
    ::  only a follow that stands reads resolved when its situation is over: one failed or queued stays so
    (expect-eq !>(['failed' 'queued']) !>([(gs:orr (follow-view:orr (jo '{"path": "p", "situation": "situation/lisbon", "status": "failed"}') ~[sit] ~ acts now) 'status') (gs:orr (follow-view:orr (jo '{"path": "p", "situation": "situation/lisbon", "status": "queued"}') ~[sit] ~ acts now) 'status')]))
  ==
::  ==  the brief state view (version 67)
::
++  test-brief
  =/  mk
    |=  [id=@t kind=@tas name=@t attrs=(list [a=@t v=json])]
    ^-  loaded:orr
    :+  id  [kind name ~ now ~]
    %+  turn  attrs
    |=  [a=@t v=json]
    ^-  row:orr
    [(rap 3 id '/' a ~) [id a v now ~ 90 ['t' 'x'] 'owner' now | '']]
  =/  all=(list loaded:orr)
    :~  (mk 'person/wren' %person 'Wren' ~[['relationship' s+'daughter'] ['likes' s+'ballet'] ['likes' s+'swimming']])
        (mk 'situation/trip' %situation 'Trip to Lisbon' ~[['status' s+'open'] ['needs' s+'a hotel'] ['waiting-on' s+'person/wren'] ['participants' o+(~(put by *(map @t json)) 'ref' s+'person/wren')] ['starts' s+'2026-12-12T17:00:00Z']])
        (mk 'situation/done' %situation 'Over' ~[['status' s+'closed'] ['outcome' s+'fine']])
    ==
  =/  acts=(list [id=@ta a=action:orr])
    :~  ['a1' [%task 'Book the hotel' (jo '{"notes": "near Alfama"}') (sy ~['situation/trip']) `~2026.12.11 'generator' now %approved '' ~[[now %approved 'policy']]]]
        ['a2' [%task 'Old' ~ ~ ~ 'generator' now %done '' ~]]
    ==
  =/  multi=(set @t)  (sy ~['likes' 'participants'])
  =/  schema=json  (jo '{"kinds": {"person": {"attrs": ["status", "likes"], "notes": {"likes": "x"}}, "situation": {"attrs": ["status", "needs"]}}, "multi": ["likes", "participants"], "style": "s"}')
  =/  v=json  (brief-json:orr all acts multi now '' (numb:enjs:format 7) schema)
  =/  wren=json  (snag 0 (ga:orr v 'bodies'))
  =/  lisbon=json  (snag 1 (ga:orr v 'bodies'))
  =/  text=@t  (en:json:html v)
  ;:  weld
    (expect !>(?=([%b %.y] (gj:orr v 'brief'))))
    ::  values only: a single value as it is, a multi as the list, a ref as a ref
    (expect-eq !>('daughter') !>((gs:orr (gj:orr wren 'attrs') 'relationship')))
    (expect-eq !>(`(list @t)`~['ballet' 'swimming']) !>((sort (strings:orr (ga:orr (gj:orr wren 'attrs') 'likes')) aor)))
    (expect-eq !>(`(list @t)`~['situation/trip']) !>((strings:orr (ga:orr wren 'involved'))))
    (expect-eq !>((jo '{"ref": "person/wren"}')) !>((snag 0 (ga:orr (gj:orr lisbon 'attrs') 'participants'))))
    ::  no provenance anywhere
    (expect !>(?=(~ (find "\"source\"" (trip text)))))
    (expect !>(?=(~ (find "\"conf\"" (trip text)))))
    (expect !>(?=(~ (find "\"history\"" (trip text)))))
    ::  the open situations with what they need; the closed one is not among them
    (expect-eq !>(1) !>((lent (ga:orr v 'situations'))))
    (expect-eq !>(['situation/trip' 'Trip to Lisbon' 'open' 'a hotel' 'person/wren' '2026-12-12T17:00:00Z']) !>(=/(s (snag 0 (ga:orr v 'situations')) [(gs:orr s 'id') (gs:orr s 'name') (gs:orr s 'status') (gs:orr s 'needs') (gs:orr s 'waiting_on') (gs:orr s 'starts')])))
    ::  the open actions, small; the done one left out
    (expect-eq !>(1) !>((lent (ga:orr v 'actions'))))
    (expect-eq !>(['a1' 'task' 'Book the hotel' 'approved' '2026-12-11T00:00:00Z']) !>(=/(a (snag 0 (ga:orr v 'actions')) [(gs:orr a 'id') (gs:orr a 'kind') (gs:orr a 'title') (gs:orr a 'status') (gs:orr a 'due')])))
    (expect !>(!(has-key:orr (snag 0 (ga:orr v 'actions')) 'payload')))
    ::  the kinds with their attribute names, nothing else of the schema
    (expect-eq !>((jo '{"person": ["status", "likes"], "situation": ["status", "needs"]}')) !>((gj:orr v 'kinds')))
    (expect !>(!(has-key:orr v 'schema')))
    ::  one kind
    (expect-eq !>(1) !>((lent (ga:orr (brief-json:orr all acts multi now 'person' (numb:enjs:format 7) schema) 'bodies'))))
  ==
::  ==  time to leave (version 69)
::
++  test-schema-renote
  ::  a stored schema that still holds a retired note word for word gets the
  ::  starter's; one the owner rewrote keeps theirs
  =/  at74=json  (set-key:orr starter-schema:orr 'schema_version' (numb:enjs:format 74))
  =/  with
    |=  [d=json t=@t]
    ^-  json
    =/  ks=json  (gj:orr d 'kinds')
    =/  sit=json  (gj:orr ks 'situation')
    (set-key:orr d 'kinds' (set-key:orr ks 'situation' (set-key:orr sit 'notes' (set-key:orr (gj:orr sit 'notes') 'drop-off' s+t))))
  =/  note  |=(d=json (gs:orr (gj:orr (gj:orr (gj:orr d 'kinds') 'situation') 'notes') 'drop-off'))
  =/  [* * old=@t]  (snag 0 schema-renotes:orr)
  ;:  weld
    (expect-eq !>((note starter-schema:orr)) !>((note (schema-upgrade:orr (with at74 old)))))
    (expect-eq !>('my own words') !>((note (schema-upgrade:orr (with at74 'my own words')))))
    (expect !>(!=(old (note starter-schema:orr))))
  ==
++  test-leave-looks
  =/  t=@da  ~2026.10.6..12.00.00
  =/  leave=@da  ~2026.10.6..16.30.00
  =/  alert=@da  ~2026.10.6..16.20.00
  ;:  weld
    ::  far off: the window opens two hours before leaving
    (expect-eq !>(~2026.10.6..14.30.00) !>((next-look:orr t leave alert 1.500)))
    ::  a long drive opens it at twice the drive: 1 h 30 each way, three hours
    (expect-eq !>(~2026.10.6..13.30.00) !>((next-look:orr t leave alert 5.400)))
    ::  inside it, every ten minutes
    (expect-eq !>(~2026.10.6..15.10.00) !>((next-look:orr ~2026.10.6..15.00.00 leave alert 1.500)))
    ::  but never past a point: 16:05 is fifteen before the alert
    (expect-eq !>(~2026.10.6..16.05.00) !>((next-look:orr ~2026.10.6..16.00.00 leave alert 1.500)))
    (expect-eq !>(alert) !>((next-look:orr ~2026.10.6..16.16.00 leave alert 1.500)))
    ::  after the alert: one look three minutes before the leave-by, then the start
    (expect-eq !>(`(unit @da)``~2026.10.6..16.27.00) !>((after-alert:orr ~2026.10.6..16.20.00 ~2026.10.6..17.00.00 `leave |)))
    (expect-eq !>(`(unit @da)`~) !>((after-alert:orr ~2026.10.6..16.27.10 ~2026.10.6..17.00.00 `leave |)))
    (expect-eq !>(`(unit @da)``~2026.10.6..17.01.00) !>((after-alert:orr ~2026.10.6..16.27.10 ~2026.10.6..17.00.00 `leave &)))
    (expect-eq !>(`(unit @da)``~2026.10.6..17.01.00) !>((after-alert:orr ~2026.10.6..16.31.00 ~2026.10.6..17.00.00 `leave |)))
    (expect-eq !>(`(unit @da)``~2026.10.6..17.01.00) !>((after-alert:orr ~2026.10.6..16.20.00 ~2026.10.6..17.00.00 ~ |)))
  ==
++  test-share-situation
  =/  mk
    |=  [id=@t kind=@tas name=@t attrs=(list [a=@t v=json by=@t])]
    ^-  loaded:orr
    :+  id  [kind name ~ now ~]
    (turn attrs |=([a=@t v=json by=@t] ^-(row:orr [(rap 3 id a (en:json:html v) ~) [id a v now ~ 100 ['t' 'x'] by now | '']])))
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  =/  park  (mk 'place/park' %place 'The Park' ~[['address' s+'1 Park Rd' 'owner'] ['geo' s+'39.78,-89.65' 'owner']])
  =/  party
    %:  mk  'situation/party'  %situation  'Party'
      :~  ['starts' s+'2026-10-10T15:00:00Z' 'owner']  ['location' (ref 'place/park') 'owner']
          ['needs' s+'a cake' 'owner']  ['participants' (ref 'person/me') 'owner']
          ['shared-with' (ref 'person/gran') 'owner']  ['shared-with' (ref 'person/pop') 'generator']
          ['ends' s+'2026-10-10T18:00:00Z' 'owner']
      ==
    ==
  =/  all=(list loaded:orr)  ~[party park (mk 'person/gran' %person 'Gran' ~)]
  ;:  weld
    ::  who, and who said so
    (expect-eq !>(`(list [@t @t])`~[['person/gran' 'owner'] ['person/pop' 'generator']]) !>((sort (situation-with:orr party ~ now) aor)))
    ::  it ends with the situation, a day after
    (expect-eq !>([& | |]) !>([(share-over:orr (de-iso:orr '2026-10-10T18:00:00Z') ~2026.10.11..18.00.01) (share-over:orr (de-iso:orr '2026-10-10T18:00:00Z') ~2026.10.11..17.00.00) (share-over:orr ~ now)]))
    (expect-eq !>(`(unit @da)`[~ ~2026.10.10..18.00.00]) !>((situation-end:orr party ~ now)))
    ::  the invitation: the key facts in plain words
    (expect-eq !>('Party, 2026-10-10 at 15:00, at The Park, 1 Park Rd. What is needed: a cake.') !>((invite-text:orr party all ~ now 'UTC')))
    ::  the thin copies: the park with its address and point, gran by name, never our self
    %+  expect-eq
      !>(`json`a+~[(pairs:enjs:format ~[['id' s+'place/park'] ['name' s+'The Park'] ['address' s+'1 Park Rd'] ['geo' s+'39.78,-89.65']]) (pairs:enjs:format ~[['id' s+'person/gran'] ['name' s+'Gran'] ['address' s+''] ['geo' s+'']])])
    !>(=/(t (thin-of:orr party all ~ now) ?.(?=([%a *] t) t a+(sort p.t |=([a=json b=json] (aor (gs:orr b 'id') (gs:orr a 'id')))))))
  ==
++  test-peer-changes
  =/  mk
    |=  [id=@t ship=(unit @p) rows=(list [a=@t by=@t k=@t seen=@da])]
    ^-  loaded:orr
    :+  id  [%person id ~ now ship]
    (turn rows |=([a=@t by=@t k=@t seen=@da] ^-(row:orr [(rap 3 id a by ~) [id a s+'x' now ~ 100 [k 'x'] by seen | '']])))
  =/  all=(list loaded:orr)
    :~  (mk 'person/sam' `~zod ~)
        (mk 'thing/boat' ~ ~[['a' '~zod' 'ship' now] ['b' '~zod' 'ship' now] ['twin' 'share' 'ship' now] ['c' '~nec' 'ship' now] ['d' '~zod' 'ship' (sub now ~d2)] ['e' 'owner' 'user' now]])
    ==
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  ;:  weld
    ::  by the name of the person carrying the ship, most first; a twin and an old row do not count
    %+  expect-eq
      !>(`(list @t)`~['person/sam changed 2 things in the last day, shown on the page by name' '~nec changed 1 thing in the last day, shown on the page by name'])
    !>((peer-change-lines:orr all now))
    (expect-eq !>(['asks' 'all' 'asks']) !>([(peer-push-of:orr ~) (peer-push-of:orr (pairs:enjs:format ~[['peer_push' s+'all']])) (peer-push-of:orr (pairs:enjs:format ~[['peer_push' s+'x']]))]))
    ::  a leg named for the owner, live; not someone else's, not retracted, not another attribute
    =/  r  |=([a=@t v=json x=?] `json`(pairs:enjs:format ~[['attr' s+a] ['value' v] ['retracted' b+x]]))
    (expect-eq !>([& & | | |]) !>([(leg-for-me:orr (r 'drop-off' (ref 'person/me') |)) (leg-for-me:orr (r 'pick-up' (ref 'person/me') |)) (leg-for-me:orr (r 'drop-off' (ref 'person/sam') |)) (leg-for-me:orr (r 'drop-off' (ref 'person/me') &)) (leg-for-me:orr (r 'likes' (ref 'person/me') |))]))
  ==
++  test-shared-actions
  =/  mk
    |=  [title=@t about=(list @t) status=@tas payload=json]
    ^-  action:orr
    [%note title payload (silt about) ~ 'generator' now status '' ~]
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  =/  for  |=(b=@t `json`(pairs:enjs:format ~[['assignee' (ref b)]]))
  =/  members=(set @t)  (silt ~['thing/boat' 'person/kid'])
  =/  acts=(list [id=@ta a=action:orr])
    :~  ['a1' (mk 'Wax the boat' ~['thing/boat'] %approved (for 'person/partner'))]
        ['a2' (mk 'Call the bank' ~['org/bank'] %proposed ~)]
        ['a3' (mk 'Pack' ~ %proposed ~)]
        ['a4' (mk 'Bath' ~['person/kid' 'thing/boat'] %proposed ~)]
    ==
  ;:  weld
    ::  whose hand: no assignee, or person/me, is the owner's
    (expect-eq !>([& & |]) !>([(own-hand:orr +:(snag 2 acts)) (own-hand:orr (mk 'x' ~ %approved (for 'person/me'))) (own-hand:orr +:(snag 0 acts))]))
    (expect-eq !>('person/partner') !>((assignee-of:orr +:(snag 0 acts))))
    ::  an assigned action is not carried out here
    (expect-eq !>(~) !>((plan-exec:orr ~[['a1' (mk 'x' ~ %approved (for 'person/partner'))]] ~ ~ ~ now '' ['' ''])))
    ::  the feed carries what is about members only, and again only when its status moved
    (expect-eq !>(`(list @ta)`~['a1' 'a4']) !>((turn (feed-acts:orr acts members ~ ~) |=([i=@ta *] i))))
    (expect-eq !>(`(list @ta)`~['a4']) !>((turn (feed-acts:orr acts members (malt ~[['a1' 'approved'] ['a4' 'approved']]) ~) |=([i=@ta *] i))))
    ::  a fact on a sensitive attribute stays home, padded or not (audit 3.4)
    =/  facts=(list [id=@ta a=action:orr])
      :~  ['f1' (act %fact 'f' (jo '{"subject": "thing/boat", "attr": " health", "value": "x"}') ~['thing/boat'] %proposed)]
          ['f2' (act %fact 'g' (jo '{"subject": "thing/boat", "attr": "color", "value": "red"}') ~['thing/boat'] %proposed)]
      ==
    (expect-eq !>(`(list @ta)`~['f2']) !>((turn (feed-acts:orr facts members ~ (silt ~['health'])) |=([i=@ta *] i))))
    ::  the twin a crossed action names
    (expect-eq !>(`(unit [@p @ta])`[~ ~zod 'a9']) !>((act-twin:orr (mk 'x' ~ %proposed (pairs:enjs:format ~[['twin' (pairs:enjs:format ~[['ship' s+'~zod'] ['id' s+'a9']])]])))))
    ::  the other ship's open actions, for the generator, untagged; closed ones left out
    =/  peer=json
      %-  pairs:enjs:format
      :~  ['~zod/a1' (pairs:enjs:format ~[['kind' s+'task'] ['title' s+'Wax the boat'] ['status' s+'approved'] ['about' a+~[s+'thing/boat']] ['ship' s+'~zod'] ['assignee' s+'person/me']])]
          ['~zod/a2' (pairs:enjs:format ~[['kind' s+'task'] ['title' s+'Done one'] ['status' s+'done'] ['about' a+~] ['ship' s+'~zod'] ['assignee' s+'']])]
      ==
    =/  part=@t  (rap 3 'Open on the other ship you share with (theirs, not yours to move or propose again):' nl:orr '  task | Wax the boat | about thing/boat | on ~zod, for person/me' ~)
    ;:  weld
      %+  expect-eq
        !>(`(list @t)`~['Open on the other ship you share with (theirs, not yours to move or propose again):' '  task | Wax the boat | about thing/boat | on ~zod, for person/me'])
      !>((peer-lines:orr peer))
      (expect-eq !>(`(list @t)`~) !>((peer-lines:orr [%o ~])))
      ::  their part goes before the clock; with none, the parts are as they were
      (expect-eq !>(`(list @t)`~['p0' 'p1' part 'now']) !>((with-peer:orr ~['p0' 'p1' 'now'] peer)))
      (expect-eq !>(`(list @t)`~['p0' 'now']) !>((with-peer:orr ~['p0' 'now'] [%o ~])))
    ==
    ::  the task shape a release adds the priority to (version 110)
    (expect-eq !>(s+priority-note:orr) !>((gj:orr (gj:orr (gj:orr (schema-upgrade:orr (set-key:orr (set-key:orr starter-schema:orr 'schema_version' (numb:enjs:format 109)) 'payloads' (set-key:orr (gj:orr starter-schema:orr 'payloads') 'task' (pairs:enjs:format ~[['notes' s+'mine']])))) 'payloads') 'task') 'priority')))
    ::  the task shape a release adds the assignee to
    (expect-eq !>(s+assignee-note:orr) !>((gj:orr (gj:orr (gj:orr (schema-upgrade:orr (set-key:orr (set-key:orr starter-schema:orr 'schema_version' (numb:enjs:format 91)) 'payloads' (set-key:orr (gj:orr starter-schema:orr 'payloads') 'task' (pairs:enjs:format ~[['notes' s+'mine']])))) 'payloads') 'task') 'assignee')))
  ==
++  test-pairing
  =/  mk
    |=  [id=@t kind=@tas name=@t ship=(unit @p) attrs=(list [a=@t v=json k=@t s=@t])]
    ^-  loaded:orr
    :+  id  [kind name (silt ~[(lower:orr name)]) now ship]
    %+  turn  attrs
    |=  [a=@t v=json k=@t s=@t]
    ^-  row:orr
    [(rap 3 id '/' a (en:json:html v) ~) [id a v now ~ 100 [k s] 'owner' now | '']]
  =/  twin  |=([s=@t i=@t] `json`(pairs:enjs:format ~[['ship' s+s] ['id' s+i]]))
  ::  here: our self, the host's owner by their ship, a child under our own
  ::  slug, two of one name, an event from the calendar, one already paired
  =/  all=(list loaded:orr)
    :~  (mk 'person/me' %person 'Me' `~wet ~)
        (mk 'person/sam' %person 'Sam' `~zod ~)
        (mk 'person/kid-r' %person 'Rowan' ~ ~)
        (mk 'person/ash-1' %person 'Ash' ~ ~)
        (mk 'person/ash-2' %person 'Ash' ~ ~)
        (mk 'situation/party' %situation 'Party' ~ ~[['starts' s+'x' 'calendar' 'family/0vparty@~zod']])
        (mk 'place/pool' %place 'Pool' ~ ~[['twin' (twin '~zod' 'place/the-pool') 'share' 'x']])
    ==
  =/  row
    |=  [id=@t name=@t ship=(unit @p) uids=(list @t) as=(list [@p @t])]
    ^-  roster-row:orr
    [id kind:(need (parse-bid:orr id)) name ship ~ uids (malt as)]
  =/  ros=(list roster-row:orr)
    :~  (row 'person/partner' 'Partner' `~wet ~ ~)
        (row 'person/partner-2' 'P2' `~wet ~ ~)
        (row 'person/me' 'Sam' `~zod ~ ~)
        (row 'person/rowan' 'Rowan' ~ ~ ~)
        (row 'person/ash' 'Ash' ~ ~ ~)
        (row 'situation/bday' 'Birthday' ~ ~['0vparty@~zod'] ~)
        (row 'place/the-pool' 'Pool' ~ ~ ~)
        (row 'thing/boat' 'Boat' ~ ~ ~[[~wet 'thing/skiff']])
        (row 'thing/oar' 'Oar' ~ ~ ~[[~wet 'person/ash-1']])
        (row 'thing/rope' 'Rope' ~ ~ ~[[~wet 'person/ash-2']])
        (row 'thing/new' 'New' ~ ~ ~)
    ==
  ;:  weld
    ::  our ship is our self; theirs is the body carrying it; the event by
    ::  its uid; the name waits; two of a name match none; the paired and the
    ::  unknown are left out; a twin they name here is taken only if it
    ::  exists, and waits for the owner unless this ship gave that ship
    ::  the body (security audit, D1)
    %+  expect-eq
      !>(`(list [@t @t @t ?])`~[['person/partner' 'person/me' 'ship' &] ['person/partner-2' 'person/me' 'ship' &] ['person/me' 'person/sam' 'ship' &] ['person/rowan' 'person/kid-r' 'name' |] ['situation/bday' 'situation/party' 'event' &] ['thing/oar' 'person/ash-1' 'twin' |] ['thing/rope' 'person/ash-2' 'twin' &]])
    !>((match-roster:orr ros all ~zod ~wet now (silt ~['person/ash-2'])))
    ::  the roster round trips
    =/  l  (mk 'person/sam' %person 'Sam' `~zod ~[['twin' (twin '~wet' 'person/s') 'share' 'x'] ['starts' s+'x' 'calendar' '0vx']])
    %+  expect-eq
      !>(`(list roster-row:orr)`~[['person/sam' %person 'Sam' `~zod ~['sam'] ~['0vx'] (malt ~[[~wet 'person/s']])]])
    !>((de-roster:orr a+~[(en-roster-row:orr l now)]))
  ==
::  what an edit-mode feed sends back (version 126): an identity only
::  another ship filed under the sphere stays home; filed by the owner
::  too, or no identity, or a member by being unfiled, it goes
++  test-feed-sent
  =/  mk
    |=  [id=@t ship=(unit @p) filed=(list [kind=@t by=@t])]
    ^-  loaded:orr
    :+  id  [?:(=('person/me' id) %person %person) id ~ now ship]
    %+  turn  filed
    |=  [kind=@t by=@t]
    ^-  row:orr
    [(rap 3 id '/sphere/' kind ~) [id 'sphere' (pairs:enjs:format ~[['ref' s+'sphere/fam']]) now ~ 100 [kind 'x'] by now | '']]
  =/  me    (mk 'person/me' ~ ~[['ship' '~zod']])
  =/  pal   (mk 'person/pal' `~nec ~[['ship' '~zod']])
  =/  pal2  (mk 'person/pal2' `~bud ~[['ship' '~zod'] ['owner' 'owner']])
  =/  kid   (mk 'person/kid' ~ ~[['ship' '~zod']])
  =/  all=(list loaded:orr)  ~[me pal pal2 kid]
  =/  members=(set @t)  (silt ~['person/me' 'person/pal' 'person/pal2' 'person/kid'])
  ;:  weld
    (expect-eq !>((silt `(list @t)`~['person/pal2' 'person/kid'])) !>((feed-sent:orr all 'sphere/fam' members)))
    ::  the owner's self in a home share, a member by being filed nowhere
    (expect-eq !>((silt `(list @t)`~['person/me'])) !>((feed-sent:orr ~[(mk 'person/me' ~ ~)] 'sphere/home' (silt ~['person/me']))))
  ==
++  test-sphere-feed
  =/  mk
    |=  [id=@t kind=@tas attrs=(list [a=@t v=json by=@t src=@t])]
    ^-  loaded:orr
    :+  id  [kind id ~ now ~]
    %+  turn  attrs
    |=  [a=@t v=json by=@t src=@t]
    ^-  row:orr
    [(rap 3 id '/' a (en:json:html v) ~) [id a v now ~ 100 [src 'x'] by now | '']]
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  =/  boat  (mk 'thing/boat' %thing ~[['sphere' (ref 'sphere/sail') 'owner' 'user'] ['sphere' (ref 'sphere/work') 'owner' 'user'] ['location' s+'dock' 'owner' 'user'] ['health' s+'x' 'owner' 'user'] ['status' s+'afloat' '~zod' 'ship'] ['twin' (pairs:enjs:format ~[['ship' s+'~zod'] ['id' s+'thing/skiff']]) 'share' 'share']])
  =/  kid  (mk 'person/kid' %person ~[['likes' s+'swim' 'owner' 'user']])
  =/  desk  (mk 'thing/desk' %thing ~[['sphere' (ref 'sphere/work') 'owner' 'user']])
  =/  all=(list loaded:orr)  ~[boat kid desk (mk 'sphere/sail' %sphere ~) (mk 'sphere/work' %sphere ~) (mk 'sphere/home' %sphere ~)]
  ;:  weld
    ::  filed under a sphere; home takes the unfiled and its own body, never another sphere's
    (expect-eq !>((silt `(list @t)`~['thing/boat' 'sphere/sail'])) !>((sphere-members:orr all 'sphere/sail' now)))
    (expect-eq !>((silt `(list @t)`~['person/kid' 'sphere/home'])) !>((sphere-members:orr all 'sphere/home' now)))
    ::  the feed takes the owner's rows, no twin, nothing kept back or private, and only this sphere's filing
    (expect-eq !>(`(list @t)`~['sphere' 'location']) !>((turn (feed-rows:orr boat 'sphere/sail' (silt ~['health']) ~) |=(r=row:orr attr.obs.r))))
    (expect-eq !>(`(list @t)`~['sphere']) !>((turn (feed-rows:orr boat 'sphere/sail' (silt ~['health']) (silt ~[id:(snag 2 rows.boat)])) |=(r=row:orr attr.obs.r))))
    ::  due: not fed yet, or retracted since; never fed and retracted already is nothing
    =/  rs=(list row:orr)  (feed-rows:orr boat 'sphere/sail' ~ ~)
    =/  gone=row:orr  =/(r (snag 0 rs) r(retracted.obs &))
    ;:  weld
      (expect-eq !>(`(list @t)`~['location' 'health']) !>((turn (feed-due:orr rs (malt ~[[id:(snag 0 rs) |]])) |=(r=row:orr attr.obs.r))))
      (expect-eq !>(`(list @t)`~['sphere']) !>((turn (feed-due:orr ~[gone] (malt ~[[id.gone |]])) |=(r=row:orr attr.obs.r))))
      (expect-eq !>(~) !>((feed-due:orr ~[gone] ~)))
    ==
    ::  the owner's corrections on members, once; never a ship's
    =/  c1=correction:orr  ['thing/boat' 'location' 'pier' '' now 'owner']
    =/  c2=correction:orr  ['thing/boat' 'status' 'sunk' '' now '~zod']
    =/  c3=correction:orr  ['thing/desk' 'location' 'office' '' now 'owner']
    ;:  weld
      (expect-eq !>(~[c1]) !>((feed-corrections:orr ~[c1 c2 c3] (silt ~['thing/boat']) ~ ~)))
      (expect-eq !>(~) !>((feed-corrections:orr ~[c1] (silt ~['thing/boat']) (silt ~[(correction-key:orr c1)]) ~)))
      ::  nor one on a sensitive attribute or a twin (security audit 3.4)
      (expect-eq !>(~) !>((feed-corrections:orr ~[['thing/boat' 'health' 'early dementia' 'that was his brother' now 'owner']] (silt ~['thing/boat']) ~ (silt ~['health']))))
      (expect-eq !>(~) !>((feed-corrections:orr ~[['thing/boat' 'twin' 'x' '' now 'owner']] (silt ~['thing/boat']) ~ ~)))
    ==
    ::  twinned twice to one ship, the entry names the newest twin (126)
    =/  tw  |=([i=@t at=@da] ^-(row:orr [(cat 3 'tw-' i) ['thing/boat' 'twin' (pairs:enjs:format ~[['ship' s+'~zod'] ['id' s+i]]) at ~ 100 ['share' 'x'] 'share' at | '']]))
    =/  twice  boat(rows ~[(tw 'thing/new' (sub now ~h1)) (tw 'thing/old' (sub now ~d1))])
    (expect-eq !>('thing/new') !>((gs:orr (body-twins:orr twice now) '~zod')))
    ::  an entry carries the body's twins, its name and the row as carried
    =/  e=json  (en-feed-row:orr 7 boat (snag 2 rows.boat) (body-twins:orr boat now))
    (expect-eq !>(['row' 'thing/boat' 'location' 'thing/skiff' 7]) !>([(gs:orr e 'op') (gs:orr e 'name') (gs:orr (gj:orr e 'row') 'attr') (gs:orr (gj:orr e 'as') '~zod') (fall (gn:orr e 'seq') 0)]))
    ::  a hundred to a page
    (expect-eq !>(`(list @ta)`~['p0.json' 'p0.json' 'p1.json' 'p0.json']) !>((turn `(list @ud)`~[1 100 101 0] feed-page:orr)))
    ::  landing: what the sender says it is here, else its id read as a ref
    (expect-eq !>(['thing/skiff' 'person/zod' 'thing/kayak']) !>([(land-subject:orr 'thing/boat' (pairs:enjs:format ~[['~wet' s+'thing/skiff']]) ~zod ~wet ~ ~) (land-subject:orr 'person/me' [%o ~] ~zod ~wet ~ ~) (land-subject:orr 'thing/kayak' [%o ~] ~zod ~wet ~ ~)]))
    ::  a new body lands; a held one only in the sphere here (its members
    ::  count a held body the page files there only when twinned with the
    ::  sender: security audit, D1)
    (expect-eq !>([& & |]) !>([(feed-takes:orr 'thing/x' | ~) (feed-takes:orr 'thing/x' & (silt ~['thing/x'])) (feed-takes:orr 'thing/x' & ~)]))
    (expect-eq !>((malt ~[['a' &] ['b' |]])) !>((de-fed:orr (en-fed:orr (malt ~[['a' &] ['b' |]])))))
  ==
::  what a sphere would send now (the page's preview): the same members,
::  rows and tasks the feed takes, and what it holds back, counted once
++  test-sphere-preview
  =/  mk
    |=  [id=@t kind=@tas attrs=(list [a=@t v=json by=@t src=@t])]
    ^-  loaded:orr
    :+  id  [kind id ~ now ~]
    %+  turn  attrs
    |=  [a=@t v=json by=@t src=@t]
    ^-  row:orr
    [(rap 3 id '/' a (en:json:html v) ~) [id a v now ~ 100 [src 'x'] by now | '']]
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  =/  boat  (mk 'thing/boat' %thing ~[['sphere' (ref 'sphere/sail') 'owner' 'user'] ['sphere' (ref 'sphere/work') 'owner' 'user'] ['location' s+'dock' 'owner' 'user'] ['health' s+'x' 'owner' 'user'] ['status' s+'afloat' '~zod' 'ship'] ['twin' (pairs:enjs:format ~[['ship' s+'~zod'] ['id' s+'thing/skiff']]) 'share' 'share']])
  =/  kid  (mk 'person/kid' %person ~[['likes' s+'swim' 'owner' 'user']])
  =/  desk  (mk 'thing/desk' %thing ~[['sphere' (ref 'sphere/work') 'owner' 'user']])
  =/  all=(list loaded:orr)  ~[boat kid desk (mk 'sphere/sail' %sphere ~) (mk 'sphere/work' %sphere ~) (mk 'sphere/home' %sphere ~) (mk 'sphere/empty' %sphere ~)]
  =/  t1=action:orr  (act %task 'caulk' [%o ~] ~['thing/boat'] %proposed)
  =/  t2=action:orr  (act %task 'paint' [%o ~] ~['thing/boat'] %done)
  =/  t3=action:orr  (act %task 'desk' [%o ~] ~['thing/desk'] %proposed)
  =/  acts=(list [id=@ta a=action:orr])  ~[['a1' t1] ['a2' t2] ['a3' t3]]
  ::  members, names_only, facts, tasks, then held: private, sensitive, ship
  =/  ct
    |=  [sphere=@t hide=(set @t) private=(set @t)]
    ^-  (list @ud)
    =/  j=json  (sphere-preview:orr all sphere acts hide private now)
    =/  h=json  (gj:orr j 'held')
    %+  turn  `(list [json @t])`~[[j 'members'] [j 'names_only'] [j 'facts'] [j 'tasks'] [h 'private'] [h 'sensitive'] [h 'ship']]
    |=([o=json k=@t] (fall (gn:orr o k) 99))
  =/  loc=@t  id:(snag 2 rows.boat)
  =/  hea=@t  id:(snag 3 rows.boat)
  ;:  weld
    ::  the numbers are the feed's own, sphere by sphere
    %+  expect-eq
      !>  %+  turn  `(list @t)`~['sphere/sail' 'sphere/work' 'sphere/home']
          |=  s=@t
          =/  sent=(set bid:orr)  (feed-sent:orr all s (sphere-members:orr all s now))
          =/  rows=@ud
            %-  lent  %-  zing
            %+  turn  (skim all |=(l=loaded:orr (~(has in sent) id.l)))
            |=(l=loaded:orr (feed-due:orr (feed-rows:orr l s ~ ~) ~))
          [~(wyt in sent) rows]
      !>  %+  turn  `(list @t)`~['sphere/sail' 'sphere/work' 'sphere/home']
          |=  s=@t
          =/  c=(list @ud)  (ct s ~ ~)
          [(snag 0 c) (snag 2 c)]
    ::  held back, once each: private, then sensitive, then from a ship
    (expect-eq !>(`(list @ud)`~[1 1 1]) !>((slag 4 (ct 'sphere/sail' (silt ~['health']) (silt ~[loc])))))
    (expect-eq !>(`(list @ud)`~[2 0 1]) !>((slag 4 (ct 'sphere/sail' (silt ~['health']) (silt ~[loc hea])))))
    ::  open tasks only, about the sphere's members
    (expect-eq !>(1) !>((snag 3 (ct 'sphere/sail' ~ ~))))
    ::  a sphere with nothing in it but itself
    (expect-eq !>(`(list @ud)`~[1 0 0 0 0 0 0]) !>((ct 'sphere/empty' ~ ~)))
  ==
::  a task's feed entry says whose ship it is for, when that ship reads
::  the feed; a ship that does not is never named to the ones that do
++  test-feed-act-to
  =/  mk  |=([id=@t ship=(unit @p)] `loaded:orr`[id [%person id ~ now ship] ~])
  =/  all=(list loaded:orr)  ~[(mk 'person/wren' `~wep) (mk 'person/finn' `~nus) (mk 'person/ada' ~)]
  =/  to  |=(b=@t (act %task 'oil' (pairs:enjs:format ~[['assignee' (pairs:enjs:format ~[['ref' s+b]])]]) ~ %approved))
  =/  got  |=(b=@t (assignee-ship:orr all ~[~wep ~zod] (to b)))
  ;:  weld
    (expect-eq !>('~wep') !>((got 'person/wren')))
    (expect-eq !>('') !>((got 'person/finn')))
    (expect-eq !>('') !>((got 'person/ada')))
    (expect-eq !>('') !>((got 'person/gone')))
    (expect-eq !>('') !>((assignee-ship:orr all ~[~wep] (act %task 'oil' [%o ~] ~ %approved))))
    (expect-eq !>('~wep') !>((gs:orr (en-feed-act:orr 1 'a1' (to 'person/wren') '~wep') 'to')))
    (expect-eq !>(~) !>((gj:orr (en-feed-act:orr 1 'a1' (to 'person/ada') '') 'to')))
  ==
::  the new owner reads are the owner's, never a key's
++  test-route-owner-only
  ;:  weld
    (expect-eq !>(`[%get-sphere-preview %own]) !>((route-of:orr 'GET' /api/sphere-preview)))
    (expect-eq !>(`[%get-map %own]) !>((route-of:orr 'GET' /api/map)))
    (expect-eq !>(`[%get-follows %own]) !>((route-of:orr 'GET' /api/follows)))
    (expect-eq !>(`[%get-log %own]) !>((route-of:orr 'GET' /api/log)))
    (expect-eq !>(`[%get-private %own]) !>((route-of:orr 'GET' /api/private)))
  ==
++  test-twins
  =/  mk
    |=  [id=@t kind=@tas ship=(unit @p) attrs=(list [a=@t v=json])]
    ^-  loaded:orr
    :+  id  [kind id ~ now ship]
    %+  turn  attrs
    |=  [a=@t v=json]
    ^-  row:orr
    [(rap 3 id '/' a (en:json:html v) ~) [id a v now ~ 100 ['share' 'x'] 'share' now | '']]
  =/  twin  |=([s=@t i=@t] `json`(pairs:enjs:format ~[['ship' s+s] ['id' s+i]]))
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  ::  the peer's own self is here person/sam, which carries its ship; a
  ::  child the two name differently is a twin; a twin with no ship is
  ::  left out
  =/  all=(list loaded:orr)
    :~  (mk 'person/me' %person `~wet ~[['twin' (twin '~zod' 'person/lena')]])
        (mk 'person/sam' %person `~zod ~)
        (mk 'person/kid' %person ~ ~[['twin' (twin '~zod' 'person/rowan')] ['twin' (twin 'zod' 'person/x')]])
        (mk 'activity/swim' %activity ~ ~[['drop-off' (ref 'person/me')]])
    ==
  =/  tw  (twin-index:orr all now)
  =/  sh  (ship-index:orr all)
  =/  tr  |=(r=@t (translate-ref:orr r ~zod ~wet tw sh))
  =/  row  |=(v=json `json`(pairs:enjs:format ~[['subject' s+'activity/swim'] ['attr' s+'drop-off'] ['value' v]]))
  ;:  weld
    (expect-eq !>(`(list [[@p @t] @t])`~[[[~zod 'person/lena'] 'person/me'] [[~zod 'person/rowan'] 'person/kid']]) !>((sort ~(tap by tw) aor)))
    ::  a twin, the sender's self, us under the sender's name for us, and the rest as written
    (expect-eq !>(`(list @t)`~['person/me' 'person/kid' 'person/sam' 'person/me' 'place/pool']) !>((turn `(list @t)`~['person/lena' 'person/rowan' 'person/me' 'person/wet' 'place/pool'] tr)))
    ::  the sender's self with no body here carrying its ship is where an accept lands it
    (expect-eq !>('person/zod') !>((translate-ref:orr 'person/me' ~zod ~wet tw ~)))
    ::  a row's ref is translated, the rest of its value kept; a value with no ref is left alone
    (expect-eq !>((row (pairs:enjs:format ~[['ref' s+'person/me'] ['days' a+~[s+'wed']]]))) !>((translate-carried:orr (row (pairs:enjs:format ~[['ref' s+'person/lena'] ['days' a+~[s+'wed']]])) ~zod ~wet tw sh)))
    (expect-eq !>((row s+'Lena')) !>((translate-carried:orr (row s+'Lena') ~zod ~wet tw sh)))
    (expect-eq !>((row (twin '~zod' 'person/me'))) !>((translate-carried:orr (row (twin '~zod' 'person/me')) ~zod ~wet tw sh)))
    ::  the twin fact, and the uids an offer carries
    (expect-eq !>((twin '~zod' 'person/lena')) !>((gj:orr (twin-row:orr 'person/me' ~zod 'person/lena' now) 'value')))
    (expect-eq !>(['twin' 'share' 'share']) !>([(gs:orr (twin-row:orr 'person/me' ~zod 'person/lena' now) 'attr') (gs:orr (twin-row:orr 'person/me' ~zod 'person/lena' now) 'by') (gs:orr (gj:orr (twin-row:orr 'person/me' ~zod 'person/lena' now) 'source') 'kind')]))
    (expect-eq !>(`(list @t)`~['0vabc@~zod']) !>((cal-uids:orr ~[[*@ta ['situation/x' 'starts' s+'x' now ~ 100 ['calendar' 'family/0vabc@~zod'] 'calendar' now | '']] [*@ta ['situation/x' 'note' s+'x' now ~ 100 ['user' 'u'] 'owner' now | '']]])))
  ==
++  test-location-share
  =/  g=loc-grant:orr  [~zod `(add now ~h2) | | now ~ | ~ | |]
  =/  home=(unit [@t @t])  `['39.7817' '-89.6501']
  =/  old=json  (pairs:enjs:format ~[['ship' s+'~zod'] ['until' ~] ['home' b+&] ['exact' b+|] ['since' s+(en-iso:orr now)] ['sent' ~] ['left' b+|]])
  ;:  weld
    ::  live before its time; until home lives on with no time; none at all is not a grant
    (expect-eq !>([& |]) !>([(loc-live:orr g (add now ~h1)) (loc-live:orr g (add now ~h3))]))
    (expect-eq !>([& |]) !>([(loc-live:orr g(until ~, home &) (add now ~d9)) (loc-live:orr g(until ~) now)]))
    ::  always (version 146): no end at all, kept in the file and read back
    (expect !>((loc-live:orr g(until ~, always &) (add now ~d400))))
    (expect-eq !>(`(list loc-grant:orr)`~[g(until ~, always &)]) !>((de-loc-grants:orr (pairs:enjs:format ~[['out' a+~[(en-loc-grant:orr g(until ~, always &))]]]))))
    ::  exact as given, or to two decimals
    (expect-eq !>([['39.781734' '-89.650123'] ['39.78' '-89.65']]) !>([(loc-fix:orr '39.781734' '-89.650123' &) (loc-fix:orr '39.781734' '-89.650123' |)]))
    ::  home within 150 m; 300 m off is not home; no home point, never
    (expect-eq !>([& | |]) !>([(home-reached:orr ['39.7820' '-89.6501'] home) (home-reached:orr ['39.7844' '-89.6501'] home) (home-reached:orr ['39.7817' '-89.6501'] ~)]))
    ::  the record round trips
    (expect-eq !>(`(list loc-grant:orr)`~[g(sent `now, left &)]) !>((de-loc-grants:orr (pairs:enjs:format ~[['out' a+~[(en-loc-grant:orr g(sent `now, left &))]]]))))
    ::  a check-in's time and whether it was told round trip too (version 142)
    (expect-eq !>(`(list loc-grant:orr)`~[g(by `(add now ~h1), told &)]) !>((de-loc-grants:orr (pairs:enjs:format ~[['out' a+~[(en-loc-grant:orr g(by `(add now ~h1), told &))]]]))))
    ::  a grant from before version 142 reads as no check-in
    (expect-eq !>(`(list loc-grant:orr)`~[g(until ~, home &)]) !>((de-loc-grants:orr (pairs:enjs:format ~[['out' a+~[old]]]))))
  ==
::  a pass's sends and the grants it keeps (version 137)
++  test-location-plan
  =/  at=@da  (sub now ~m10)
  =/  pos=json  (pairs:enjs:format ~[['lat' s+'39.781734'] ['lon' s+'-89.650123'] ['acc' s+'12'] ['at' s+(en-iso:orr at)]])
  =/  old=json  (pairs:enjs:format ~[['lat' s+'39.781734'] ['lon' s+'-89.650123'] ['acc' s+'12'] ['at' s+(en-iso:orr (sub now ~h1))]])
  =/  home=(unit [lat=@t lon=@t])  `['39.7817' '-89.6501']
  =/  away=(unit [lat=@t lon=@t])  `['40.7817' '-89.6501']
  ::  two hours, begun five minutes ago, nothing sent yet
  =/  g=loc-grant:orr  [~zod `(add now ~h2) | | (sub now ~m5) ~ | ~ | |]
  =/  end=json  (pairs:enjs:format ~[['action' s+'position-end']])
  =/  fix
    |=  [lat=@t lon=@t acc=@t g=loc-grant:orr]
    ^-  json
    %-  pairs:enjs:format
    :~  ['action' s+'position']  ['lat' s+lat]  ['lon' s+lon]  ['acc' s+acc]
        ['at' s+(en-iso:orr at)]  ['until' ?~(until.g ~ s+(en-iso:orr u.until.g))]  ['home' b+home.g]
    ==
  =/  plan  |=(p=[(list [@p json]) (list loc-grant:orr)] p)
  ::  a check-in, until home by a minute ago (version 142)
  =/  ci=loc-grant:orr  g(until ~, home &, by `(sub now ~m1))
  =/  late=json  (pairs:enjs:format ~[['action' s+'position-late'] ['by' s+(en-iso:orr (sub now ~m1))]])
  ;:  weld
    ::  the first send takes a fix of the last half hour, cut to about a
    ::  kilometre; the grant is kept marked sent, and seen away
    (expect-eq !>((plan ~[[~zod (fix '39.78' '-89.65' '1000' g)]] ~[g(sent `at, left &)])) !>((loc-plan:orr ~[g] now pos away)))
    ::  exact sends the fix and its accuracy as the phone gave them
    (expect-eq !>((plan ~[[~zod (fix '39.781734' '-89.650123' '12' g(exact &))]] ~[g(exact &, sent `at, left &)])) !>((loc-plan:orr ~[g(exact &)] now pos away)))
    ::  a fix already sent is not sent again; nor, at first, one older
    ::  than half an hour before the share began. Both kept as they were
    (expect-eq !>((plan ~ ~[g(sent `at)])) !>((loc-plan:orr ~[g(sent `at)] now pos away)))
    (expect-eq !>((plan ~ ~[g])) !>((loc-plan:orr ~[g] now old away)))
    ::  a time run out, or until home with no home, ends: told, not kept
    (expect-eq !>((plan ~[[~zod end]] ~)) !>((loc-plan:orr ~[g(until `(sub now ~s1))] now pos away)))
    (expect-eq !>((plan ~[[~zod end]] ~)) !>((loc-plan:orr ~[g(until ~, home &)] now pos ~)))
    ::  always (version 146) is not ended for want of a home, and its fix says so
    (expect-eq !>((plan ~[[~zod (set-key:orr (fix '39.78' '-89.65' '1000' g(until ~)) 'always' b+&)]] ~[g(until ~, always &, sent `at, left &)])) !>((loc-plan:orr ~[g(until ~, always &)] now pos ~)))
    ::  until home at home: begun there, it goes on; once seen away, it ends
    (expect-eq !>((plan ~[[~zod (fix '39.78' '-89.65' '1000' g(until ~, home &))]] ~[g(until ~, home &, sent `at)])) !>((loc-plan:orr ~[g(until ~, home &)] now pos home)))
    (expect-eq !>((plan ~[[~zod end]] ~)) !>((loc-plan:orr ~[g(until ~, home &, left &)] now pos home)))
    ::  no fix the ship can read sends nothing and keeps the grant
    (expect-eq !>((plan ~ ~[g])) !>((loc-plan:orr ~[g] now (pairs:enjs:format ~[['at' s+(en-iso:orr at)]]) away)))
    ::  a check-in past its time, not home: told once, before the fix,
    ::  and kept marked told; the next pass tells nothing more
    (expect-eq !>((plan ~[[~zod late] [~zod (fix '39.78' '-89.65' '1000' ci)]] ~[ci(told &, sent `at, left &)])) !>((loc-plan:orr ~[ci] now pos away)))
    (expect-eq !>((plan ~ ~[ci(told &, sent `at)])) !>((loc-plan:orr ~[ci(told &, sent `at)] now pos away)))
    ::  at its time exactly it is late
    =/  at-by=json  (pairs:enjs:format ~[['action' s+'position-late'] ['by' s+(en-iso:orr now)]])
    (expect-eq !>((plan ~[[~zod at-by]] ~[ci(by `now, told &, sent `at)])) !>((loc-plan:orr ~[ci(by `now, sent `at)] now pos away)))
    ::  told with no fresh fix: a phone gone quiet is still told about
    (expect-eq !>((plan ~[[~zod late]] ~[ci(told &, sent `at)])) !>((loc-plan:orr ~[ci(sent `at)] now pos away)))
    ::  before its time, nothing; home before the pass, it ends and tells no lateness
    (expect-eq !>((plan ~ ~[ci(by `(add now ~h1), sent `at)])) !>((loc-plan:orr ~[ci(by `(add now ~h1), sent `at)] now pos away)))
    (expect-eq !>((plan ~[[~zod end]] ~)) !>((loc-plan:orr ~[ci(left &)] now pos home)))
    ::  the sends and the keeps go in the grants' order
    %+  expect-eq
      !>((plan ~[[~nec end] [~zod (fix '39.78' '-89.65' '1000' g)]] ~[g(sent `at, left &) g(ship ~bud, sent `at)]))
    !>((loc-plan:orr ~[g(ship ~nec, until `(sub now ~s1)) g g(ship ~bud, sent `at)] now pos away))
  ==
::  a fix from a ship no person here carries is an ask (version 137)
++  test-location-asking
  =/  fix  |=(at=@da `json`(pairs:enjs:format ~[['lat' s+'39.78'] ['lon' s+'-89.65'] ['at' s+(en-iso:orr at)]]))
  =/  fresh=json  (fix (sub now ~h1))
  =/  stale=json  (fix (sub now ~h25))
  =/  twenty=(map @t json)  (malt (turn (gulf 1 20) |=(n=@ud [(scot %ud n) fresh])))
  ;:  weld
    ::  a ship a person carries is kept, declined or not, however many ask
    (expect-eq !>(%keep) !>((loc-asking:orr & ~['~bus'] twenty '~bus' now)))
    ::  from any other: new, or again while its ask shows
    (expect-eq !>(%new) !>((loc-asking:orr | ~ ~ '~bus' now)))
    (expect-eq !>(%again) !>((loc-asking:orr | ~ (malt ~[['~bus' fresh]]) '~bus' now)))
    ::  an ask a day old counts as none, for the ship and for the cap
    (expect-eq !>(%new) !>((loc-asking:orr | ~ (malt ~[['~bus' stale]]) '~bus' now)))
    (expect-eq !>(%new) !>((loc-asking:orr | ~ (~(run by twenty) |=(* stale)) '~bus' now)))
    ::  declined: dropped, before anything else
    (expect-eq !>(%declined) !>((loc-asking:orr | ~['~nec' '~bus'] (malt ~[['~bus' fresh]]) '~bus' now)))
    ::  twenty others ask: the twenty-first is dropped; one of the twenty asks again
    (expect-eq !>(%full) !>((loc-asking:orr | ~ twenty '~bus' now)))
    (expect-eq !>(%again) !>((loc-asking:orr | ~ twenty '7' now)))
    (expect-eq !>(%new) !>((loc-asking:orr | ~ (~(del by twenty) '7') '~bus' now)))
  ==
::  an ask's age: its fix under a day old (version 137)
++  test-location-fresh
  =/  at  |=(d=@da `json`(pairs:enjs:format ~[['at' s+(en-iso:orr d)]]))
  ;:  weld
    (expect !>((loc-fresh:orr (at (sub now ~h23)) now)))
    (expect !>(!(loc-fresh:orr (at (sub now ~h25)) now)))
    (expect !>(!(loc-fresh:orr (pairs:enjs:format ~[['at' s+'soon']]) now)))
    (expect !>(!(loc-fresh:orr ~ now)))
  ==
::  an ask kept, and the accept's move of it into in (version 137)
++  test-location-ask-entry
  =/  jon=json
    %-  pairs:enjs:format
    :~  ['action' s+'position']  ['lat' s+'39.78']  ['lon' s+'-89.65']  ['acc' s+'1000']
        ['at' s+'2026-09-18T11:50:00Z']  ['until' ~]  ['home' b+&]
    ==
  =/  ask=json  (loc-ask-entry:orr jon '2026-09-18T11:00:00Z')
  ;:  weld
    %+  expect-eq
      !>  %-  pairs:enjs:format
          :~  ['lat' s+'39.78']  ['lon' s+'-89.65']  ['acc' s+'1000']  ['at' s+'2026-09-18T11:50:00Z']
              ['until' ~]  ['home' b+&]  ['asked' s+'2026-09-18T11:00:00Z']
          ==
    !>(ask)
    ::  what the inbox keeps for a person here, from the poke or from its ask
    %+  expect-eq
      !>  %-  pairs:enjs:format
          :~  ['id' s+'person/bus']  ['name' s+'~bus']  ['lat' s+'39.78']  ['lon' s+'-89.65']  ['acc' s+'1000']
              ['at' s+'2026-09-18T11:50:00Z']  ['until' ~]  ['home' b+&]
          ==
    !>((loc-in-entry:orr 'person/bus' '~bus' jon))
    (expect-eq !>((loc-in-entry:orr 'person/bus' '~bus' jon)) !>((loc-in-entry:orr 'person/bus' '~bus' ask)))
  ==
::  the ships declined: newest first, once each, two hundred at most
++  test-location-declined
  =/  full=(list @t)  (turn (gulf 1 200) |=(n=@ud (scot %ud n)))
  ;:  weld
    (expect-eq !>(`(list @t)`~['~bus' '~nec']) !>((loc-declined:orr ~['~nec'] '~bus')))
    (expect-eq !>(`(list @t)`~['~bus' '~nec']) !>((loc-declined:orr ~['~nec' '~bus'] '~bus')))
    (expect-eq !>(200) !>((lent (loc-declined:orr full '~bus'))))
    (expect-eq !>(['~bus' '199']) !>([(snag 0 (loc-declined:orr full '~bus')) (snag 199 (loc-declined:orr full '~bus'))]))
  ==
::  the owner's notice that a peer began to share (version 137)
++  test-location-start-said
  ;:  weld
    (expect-eq !>('Sam is sharing where they are until they\'re home') !>((loc-start-said:orr 'Sam' `(add now ~h2) & | now)))
    ::  the hours left, to the nearest; under half an hour, none said
    (expect-eq !>('Sam is sharing where they are for 2 hours') !>((loc-start-said:orr 'Sam' `(sub (add now ~h2) ~s1) | | now)))
    (expect-eq !>('Sam is sharing where they are for an hour') !>((loc-start-said:orr 'Sam' `(add now ~m40) | | now)))
    (expect-eq !>('Sam is sharing where they are') !>((loc-start-said:orr 'Sam' `(add now ~m20) | | now)))
    (expect-eq !>('Sam is sharing where they are') !>((loc-start-said:orr 'Sam' `(sub now ~h1) | | now)))
    (expect-eq !>('Sam is sharing where they are') !>((loc-start-said:orr 'Sam' ~ | | now)))
    ::  always (version 146)
    (expect-eq !>('Sam is sharing where they are until they stop') !>((loc-start-said:orr 'Sam' ~ | & now)))
    (expect-eq !>('Sam isn\'t home yet, and meant to be by now') !>((loc-late-said:orr 'Sam')))
  ==
::  a check-in worked out from the drive home (version 143)
++  test-location-auto-by
  =/  home=(unit [lat=@t lon=@t])  `['39.7817' '-89.6501']
  =/  fix  |=([lat=@t at=@da] `json`(pairs:enjs:format ~[['lat' s+lat] ['lon' s+'-89.6501'] ['at' s+(en-iso:orr at)]]))
  =/  m0=@da  (sub now (mod now ~m1))
  ;:  weld
    ::  now, the drive and the buffer, up to the next whole minute; a whole minute stays
    (expect-eq !>((add m0 ~m21)) !>((auto-by:orr (add m0 ~s10) 900 ~m5)))
    (expect-eq !>((add m0 ~m20)) !>((auto-by:orr m0 900 ~m5)))
    (expect-eq !>((add m0 ~m1)) !>((auto-by:orr (add m0 ~s59) 0 ~s0)))
    ::  a fix away from home, under twelve hours old, is where the drive starts
    (expect-eq !>(`(each [lat=@t lon=@t] @t)`[%& ['39.6012' '-89.6501']]) !>((auto-by-from:orr (fix '39.6012' (sub now ~h11)) now home)))
    ::  no home, no fix, an old fix, a fix to come, or at home already: why not
    (expect-eq !>(`(each [lat=@t lon=@t] @t)`[%| 'by: this ship does not know where home is']) !>((auto-by-from:orr (fix '39.6012' now) now ~)))
    (expect-eq !>(`(each [lat=@t lon=@t] @t)`[%| 'by: no position to work out the drive home from']) !>((auto-by-from:orr ~ now home)))
    (expect-eq !>(`(each [lat=@t lon=@t] @t)`[%| 'by: no position in the last twelve hours to work out the drive home from']) !>((auto-by-from:orr (fix '39.6012' (sub now ~h12)) now home)))
    (expect-eq !>(`(each [lat=@t lon=@t] @t)`[%| 'by: no position in the last twelve hours to work out the drive home from']) !>((auto-by-from:orr (fix '39.6012' (add now ~m1)) now home)))
    (expect-eq !>(`(each [lat=@t lon=@t] @t)`[%| 'by: already home, so give a time']) !>((auto-by-from:orr (fix '39.7820' now) now home)))
  ==
::  a location send's wire: one per ship per hour (version 137)
++  test-location-wire
  ;:  weld
    (expect-eq !>(`path`~['share-poke' '~zod' '~2026.9.18..12.00.00']) !>((loc-wire:orr ~zod ~2026.9.18..12.34.56)))
    (expect-eq !>((loc-wire:orr ~zod ~2026.9.18..12.00.00)) !>((loc-wire:orr ~zod ~2026.9.18..12.59.59)))
    (expect !>(!=((loc-wire:orr ~zod ~2026.9.18..12.59.59) (loc-wire:orr ~zod ~2026.9.18..13.00.00))))
    (expect !>(!=((loc-wire:orr ~zod now) (loc-wire:orr ~nec now))))
  ==
::  a peer's share kept here shows until its end, or with none (until
::  home) while its fix is under a day old (version 137)
++  test-location-in-live
  =/  v
    |=  [until=json at=json]
    ^-  json
    (pairs:enjs:format ~[['lat' s+'39.78'] ['lon' s+'-89.65'] ['until' until] ['at' at]])
  =/  iso  |=(d=@da `json`s+(en-iso:orr d))
  ;:  weld
    ::  an end ahead shows, one passed does not, however fresh the fix
    (expect !>((loc-in-live:orr (v (iso (add now ~h1)) (iso now)) now)))
    (expect !>(!(loc-in-live:orr (v (iso (sub now ~s1)) (iso now)) now)))
    ::  no end: a fix 23 hours old shows, 25 hours old does not
    (expect !>((loc-in-live:orr (v ~ (iso (sub now ~h23))) now)))
    (expect !>(!(loc-in-live:orr (v ~ (iso (sub now ~h25))) now)))
    ::  one shared always (version 146) shows however old its fix
    (expect !>((loc-in-live:orr (set-key:orr (v ~ (iso (sub now ~d30))) 'always' b+&) now)))
    ::  no end and no fix time, or one the ship cannot read: gone
    (expect !>(!(loc-in-live:orr (pairs:enjs:format ~[['lat' s+'39.78'] ['until' ~]]) now)))
    (expect !>(!(loc-in-live:orr (v ~ s+'yesterday') now)))
    ::  an end the ship cannot read counts as none
    (expect !>((loc-in-live:orr (v s+'soon' (iso (sub now ~h1))) now)))
    (expect !>(!(loc-in-live:orr (v s+'soon' (iso (sub now ~h25))) now)))
  ==
++  test-place-search
  =/  res=json
    %-  jo
    '{"type": "locations", "results": [{"title": "Lakeside Diner", "url": "https://search.brave.com/x"}, {"title": "The Gate Ballet School", "url": "https://gateballet.example", "coordinates": [39.79, -89.65], "postal_address": {"displayAddress": "100 Main St, Riverton, IL 62701"}, "contact": {"telephone": "+12175550100"}, "opening_hours": {"days": [[{"abbr_name": "Mon", "opens": "09:00", "closes": "17:00"}], [{"abbr_name": "Tue", "opens": "09:00", "closes": "12:00"}, {"abbr_name": "Tue", "opens": "13:00", "closes": "17:00"}]]}}]}'
  =/  f  (found-of:orr res 'Gate Ballet')
  =/  mk
    |=  [id=@t name=@t attrs=(list [a=@t v=json])]
    ^-  loaded:orr
    :+  id  [%place name ~ now ~]
    (turn attrs |=([a=@t v=json] ^-(row:orr [(rap 3 id '/' a ~) [id a v now ~ 90 ['t' 'x'] 'owner' now | '']])))
  =/  studio  (mk 'place/gate-ballet' 'Gate Ballet' ~[['phone' s+'+12175550199']])
  =/  w  (fold:orr rows.studio (sy ~['participants']) now)
  =/  rows  ?~(f ~ (place-facts:orr 'place/gate-ballet' w u.f now))
  ;:  weld
    ::  the first result whose title holds the name's words, never a search page as a website
    (expect-eq !>(`(unit [@t @t @t @t @t @t @t])``['The Gate Ballet School' '100 Main St, Riverton, IL 62701' '+12175550100' 'Mon 09:00-17:00, Tue 09:00-12:00, Tue 13:00-17:00' 'https://gateballet.example' '39.79' '-89.65']) !>(f))
    (expect-eq !>(~) !>((found-of:orr res 'Nowhere Cafe')))
    ::  only what the place lacks: its own phone stands; hours held ninety days
    (expect-eq !>(`(list @t)`~['address' 'hours' 'website' 'geo']) !>((turn rows |=(r=json (gs:orr r 'attr')))))
    (expect-eq !>(['search' 'search' 60]) !>(=/(r (snag 0 rows) [(gs:orr r 'by') (gs:orr (gj:orr r 'source') 'kind') (fall (gn:orr r 'conf') 0)])))
    ::  thin places: never home, never a POTA park, never one looked up this month
    =/  full  (mk 'place/full' 'Full' ~[['address' s+'a'] ['phone' s+'p'] ['hours' s+'h'] ['website' s+'w']])
    =/  park  (mk 'place/pota-us-0001' 'Park' ~)
    =/  home  (mk 'place/home' 'Home' ~)
    (expect-eq !>(`(list @t)`~['place/gate-ballet']) !>((turn (thin-places:orr ~[studio full park home] (sy ~['participants']) now ~) |=([i=@t *] i))))
    (expect-eq !>(`(list @t)`~) !>((turn (thin-places:orr ~[studio] (sy ~['participants']) now (my ~[['place/gate-ballet' (sub now ~d3)]])) |=([i=@t *] i))))
    ::  off by default, the key never answered
    (expect-eq !>([| 'https://api.search.brave.com' 500]) !>(=/(c (de-search:orr ~) [enabled.c api.c cap.c])))
    (expect-eq !>(|) !>(?=(^ (gj:orr (en-search-masked:orr (de-search:orr (jo '{"api_key": "k"}'))) 'api_key'))))
  ==
++  test-legs-by-day
  =/  mkr
    |=  [a=@t v=json at=@da]
    ^-  row:orr
    [(rap 3 'activity/ballet/' a (en:json:html v) ~) ['activity/ballet' a v at ~ 90 ['t' 'x'] 'owner' at | '']]
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  =/  on  |=([b=@t d=@t] `json`(pairs:enjs:format ~[['ref' s+b] ['days' a+~[s+d]]]))
  ::  a Wednesday and a Friday at 4:45 PM in New York, a week out
  =/  wed=@da  ~2026.10.14..20.45.00
  =/  fri=@da  ~2026.10.16..20.45.00
  =/  drops=(list row:orr)
    :~  (mkr 'drop-off' (ref 'person/lena') ~2026.9.1)
        (mkr 'drop-off' (on 'person/andrea' 'Wednesday') ~2026.10.7)
        (mkr 'drop-off' (on 'person/me' 'fri') ~2026.10.7)
    ==
  =/  body
    |=  next=@da
    ^-  loaded:orr
    :+  'activity/ballet'  ['activity' 'Ballet' ~ ~2026.9.1 ~]
    %+  weld  drops
    :~  (mkr 'pick-up' (ref 'person/me') ~2026.10.7)
        ['activity/ballet/next' ['activity/ballet' 'next' s+(en-iso:orr next) ~2026.10.7 `(add next ~h1) 100 ['calendar' 'u-ballet'] 'calendar' ~2026.10.7 | '']]
        (mkr 'location' s+'1 Studio Rd' ~2026.10.7)
    ==
  =/  me=loaded:orr  ['person/me' ['person' 'me' ~ ~2026.9.1 ~] ~[['person/me/tz' ['person/me' 'timezone' s+'America/New_York' ~2026.9.1 ~ 100 ['t' 'x'] 'owner' ~2026.9.1 | '']]]]
  =/  multi=(set @t)  (sy ~['participants' 'drop-off' 'pick-up'])
  =/  legs
    |=  b=loaded:orr
    (turn (appointments-ahead:orr ~[me b] multi ~2026.10.8 ~d30) |=(a=appointment:orr leg.a))
  ;:  weld
    (expect-eq !>(`(list @ud)`~[3]) !>((leg-days:orr (on 'person/andrea' 'Wednesday'))))
    (expect-eq !>(`(list @ud)`~) !>((leg-days:orr (ref 'person/lena'))))
    ::  the day's own row, else the newest with no day
    (expect-eq !>('person/andrea') !>((leg-for:orr drops 3)))
    (expect-eq !>('person/me') !>((leg-for:orr drops 5)))
    (expect-eq !>('person/lena') !>((leg-for:orr drops 1)))
    (expect-eq !>(3) !>((day-in:orr wed 'America/New_York')))
    ::  Wednesdays the owner only picks up; Fridays both legs
    (expect-eq !>(`(list leg:orr)`~[%pick]) !>((legs (body wed))))
    (expect-eq !>(`(list leg:orr)`~[%drop %pick]) !>((legs (body fri))))
  ==
++  test-spheres
  =/  row
    |=  [sub=@t v=json by=@t]
    ^-  (each obs:orr @t)
    [%& [sub 'sphere' v now ~ 90 ['t' 'x'] by now | '']]
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  =/  other=(each obs:orr @t)  [%& ['situation/a' 'starts' s+'2026-10-09' now ~ 90 ['t' 'x'] 'mail' now | '']]
  =/  rows=(list (each obs:orr @t))
    :~  (row 'situation/a' (ref 'sphere/home') 'owner')
        (row 'situation/b' s+'The LLC' 'mail')
        (row 'situation/c' (ref 'sphere/road') 'generator')
        other
        (row 'situation/d' s+'' 'mail')
    ==
  =/  got  (sphere-hold:orr rows (my ~[['sphere/road' 3]]))
  ;:  weld
    ::  a ref, a name made one, nothing for nothing
    (expect-eq !>(`(unit @t)``'sphere/home') !>((sphere-of:orr (ref 'sphere/home'))))
    (expect-eq !>(`(unit @t)``'sphere/the-llc') !>((sphere-of:orr s+'The LLC')))
    (expect-eq !>(`(unit @t)`~) !>((sphere-of:orr s+'')))
    (expect-eq !>(`(unit @t)`~) !>((sphere-of:orr (ref 'person/me'))))
    ::  the owner's row kept and counted; a model's held while the sphere is new, kept once it is trusted; the rest as it came
    (expect-eq !>(`(list @t)`~['sphere/home']) !>(confirmed.got))
    (expect-eq !>(`(list [@t json])`~[['situation/b' (ref 'sphere/the-llc')]]) !>((turn held.got |=(o=obs:orr [subject.o value.o]))))
    (expect-eq !>(4) !>((lent kept.got)))
    (expect-eq !>(`(list @t)`~['situation/a' 'situation/c' 'situation/a']) !>((murn kept.got |=(e=(each obs:orr @t) ?:(?=(%& -.e) `subject.p.e ~)))))
    (expect-eq !>(`(list @t)`~['not a sphere: ']) !>((murn kept.got |=(e=(each obs:orr @t) ?:(?=(%| -.e) `p.e ~)))))
    ::  a row carried from a ship is kept, the sphere new or not, and not counted
    =/  carried=(each obs:orr @t)  [%& ['situation/e' 'sphere' (ref 'sphere/new') now ~ 90 ['ship' '~zod/1'] '~zod' now | '']]
    (expect-eq !>([1 0 ~]) !>(=/(g (sphere-hold:orr ~[carried] ~) [(lent kept.g) (lent held.g) confirmed.g])))
    ::  the proposal a held row becomes
    =/  ask=json  (sphere-ask:orr (snag 0 held.got))
    (expect-eq !>(['fact' 'File b under the-llc' 'mail']) !>([(gs:orr ask 'kind') (gs:orr ask 'title') (gs:orr ask 'by')]))
    (expect-eq !>(`(map @t @ud)`(my ~[['sphere/home' 2]])) !>((de-trust:orr (en-trust:orr (my ~[['sphere/home' 2]])))))
    ::  an old schema gains the sphere kind whole, and the sphere attribute
    =/  old=json  (set-key:orr (del-key:orr starter-schema:orr 'schema_version') 'kinds' (del-key:orr (gj:orr starter-schema:orr 'kinds') 'sphere'))
    =/  new=json  (schema-upgrade:orr (set-key:orr old 'schema_version' (numb:enjs:format 83)))
    (expect-eq !>((gj:orr (gj:orr starter-schema:orr 'kinds') 'sphere')) !>((gj:orr (gj:orr new 'kinds') 'sphere')))
  ==
++  test-away
  =/  mk
    |=  [id=@t kind=@tas name=@t attrs=(list [a=@t v=json by=@t])]
    ^-  loaded:orr
    :+  id  [kind name ~ now ~]
    %+  turn  attrs
    |=  [a=@t v=json by=@t]
    ^-  row:orr
    [(rap 3 id '/' a '/' by (en:json:html v) ~) [id a v now ~ 90 ['t' 'x'] by now | '']]
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  =/  iso  |=(d=@dr `json`s+(en-iso:orr (add now d)))
  =/  multi=(set @t)  (sy ~['participants'])
  =/  home  (mk 'place/home' %place 'Home' ~[['address' s+'1 Home Rd' 'owner']])
  =/  cache=json  (pairs:enjs:format ~[['1 home rd' s+'39.78,-89.65'] ['dock 9, lakeside' s+'40.25,-89.65'] ['school, home town' s+'39.79,-89.65']])
  ::  said to be away, with no place: the trip from the calendar
  =/  trip  (mk 'situation/trip' %situation 'Team offsite' ~[['starts' (iso ~d1) 'calendar'] ['ends' (iso ~d6) 'calendar'] ['participants' (ref 'person/me') 'calendar'] ['away' s+'yes' 'generator']])
  ::  a two-day sail 52 km off, the owner on it: away by itself
  =/  sail  (mk 'situation/sail' %situation 'Sail weekend' ~[['starts' (iso ~d10) 'owner'] ['ends' (iso ~d12) 'owner'] ['participants' (ref 'person/me') 'owner'] ['location' s+'Dock 9, Lakeside' 'owner']])
  ::  the same sail, said not to be away: not
  =/  nope  (mk 'situation/nope' %situation 'Day sail' ~[['starts' (iso ~d20) 'owner'] ['ends' (iso ~d21) 'owner'] ['participants' (ref 'person/me') 'owner'] ['location' s+'Dock 9, Lakeside' 'owner'] ['away' s+'no' 'owner']])
  ::  long, near home: not
  =/  near  (mk 'situation/near' %situation 'School fair' ~[['starts' (iso ~d2) 'owner'] ['ends' (iso ~d3) 'owner'] ['participants' (ref 'person/me') 'owner'] ['location' s+'School, home town' 'owner']])
  =/  all=(list loaded:orr)  ~[home trip sail nope near]
  =/  hp  (home-point:orr all multi now cache)
  =/  spans  (away-spans:orr all multi now hp cache)
  =/  game=appointment:orr  ['situation/game' 'Game' (add now ~d2) ~ 'School, home town' ~ %yes %go]
  =/  there=appointment:orr  ['situation/dinner' 'Dinner' (add now ~d2) ~ 'Dock 9, Lakeside' ~ %yes %go]
  =/  later=appointment:orr  ['situation/game' 'Game' (add now ~d8) ~ 'School, home town' ~ %yes %go]
  =/  itself=appointment:orr  ['situation/sail' 'Sail weekend' (add now ~d10) ~ 'Dock 9, Lakeside' ~ %yes %go]
  =/  fix
    |=  [lat=@t left=@dr at=@dr]
    ^-  json
    (pairs:enjs:format ~[['lat' s+lat] ['lon' s+'-89.65'] ['left' s+(en-iso:orr (add now left))] ['at' s+(en-iso:orr (add now at))]])
  ;:  weld
    ::  home again: a fix about a kilometre from home, after one away in
    ::  the trip, ends the trip there; the sail ahead keeps its end
    (expect-eq !>(`(list @da)`~[(add now ~d3) (add now ~d12)]) !>((turn (home-again:orr spans (fix '39.79' ~d2 ~d3) hp) |=(s=away-span:orr to.s))))
    ::  at home before leaving, still away, or near but not home: not
    (expect-eq !>(spans) !>((home-again:orr spans (fix '39.79' ~h12 ~d1.h12) hp)))
    (expect-eq !>(spans) !>((home-again:orr spans (fix '39.79' ~d3 ~d3) hp)))
    (expect-eq !>(spans) !>((home-again:orr spans (fix '39.83' ~d2 ~d3) hp)))
    (expect-eq !>(`(unit [@t @t])``['39.78' '-89.65']) !>(hp))
    (expect-eq !>(`(list [@t @t])`~[['situation/trip' 'said to be away'] ['situation/sail' '52 km from home']]) !>((turn spans |=(s=away-span:orr [id.s why.s]))))
    (expect-eq !>(`(unit @t)``'situation/trip') !>(=/(s (away-at:orr spans (add now ~d3)) ?~(s ~ `id.u.s))))
    (expect-eq !>(`(unit @t)`~) !>(=/(s (away-at:orr spans (add now ~d8)) ?~(s ~ `id.u.s))))
    ::  away: a home game is passed over, a dinner where the owner is is not
    (expect !>((away-skips:orr game spans ~ hp all multi now cache ~)))
    (expect !>(!(away-skips:orr there spans ~ hp all multi now cache ~)))
    (expect !>(!(away-skips:orr later spans ~ hp all multi now cache ~)))
    ::  the trip's own start still has its alert
    (expect !>(!(away-skips:orr itself spans ~ hp all multi now cache ~)))
    ::  the phone far from home: home's games are passed over whenever they are
    (expect !>((away-skips:orr later spans `7.500 hp all multi now cache ~)))
    ::  the phone out of town (version 122): the dinner 52 km from home is
    ::  passed over with the phone 470 km off, and kept with the phone at
    ::  the dock; home's game is passed over either way; a fix near home
    ::  says nothing of where the owner went
    (expect !>((away-skips:orr there spans `470 hp all multi now cache (fix-away:orr (pairs:enjs:format ~[['lat' s+'44.00'] ['lon' s+'-89.65']]) hp))))
    (expect !>(!(away-skips:orr there spans ~ hp all multi now cache (fix-away:orr (pairs:enjs:format ~[['lat' s+'40.25'] ['lon' s+'-89.65']]) hp))))
    (expect !>((away-skips:orr game spans ~ hp all multi now cache (fix-away:orr (pairs:enjs:format ~[['lat' s+'40.25'] ['lon' s+'-89.65']]) hp))))
    (expect-eq !>(`(unit [@t @t])`~) !>((fix-away:orr (pairs:enjs:format ~[['lat' s+'39.80'] ['lon' s+'-89.65']]) hp)))
    (expect-eq !>(`(unit @ud)`~) !>((far-from-home:orr (pairs:enjs:format ~[['lat' n+'39.80'] ['lon' n+'-89.60']]) hp)))
    ::  not at the desk (version 128): a fresh fix a kilometre or more from
    ::  home; a fix at home, an old one, none, or no home's point says nothing
    =/  fixed  |=([la=@t at=@da] (pairs:enjs:format ~[['lat' s+la] ['lon' s+'-89.65'] ['at' s+(en-iso:orr at)]]))
    %+  expect-eq  !>([& & | | | |])
    !>  :*  (phone-out:orr (fixed '39.89' (sub now ~m10)) hp now)
            (phone-out:orr (fixed '39.89' (sub now ~h5)) hp now)
            (phone-out:orr (fixed '39.78' (sub now ~m10)) hp now)
            (phone-out:orr (fixed '39.89' (sub now ~h13)) hp now)
            (phone-out:orr [%o ~] hp now)
            (phone-out:orr (fixed '39.89' (sub now ~m10)) ~ now)
        ==
    ::  ponytail: flat over long distances, so far is only far, past 150 km
    (expect !>(=/(k (far-from-home:orr (pairs:enjs:format ~[['lat' s+'41.38'] ['lon' s+'2.17']]) hp) &(?=(^ k) (gth u.k 7.000)))))
    (expect-eq !>(`(unit @ud)`~) !>((far-from-home:orr (pairs:enjs:format ~[['lat' s+'41.38'] ['lon' s+'2.17']]) ~)))
  ==
++  test-family-busy
  =/  r=rhythm:orr  (de-rhythm:orr (jo '{"family_from": "17:30", "family_to": "20:30"}'))
  =/  late=rhythm:orr  (de-rhythm:orr (jo '{"family_from": "22:00", "family_to": "01:00"}'))
  ;:  weld
    (expect-eq !>(`(list [@da @da])`~[[~2026.10.6..17.30.00 ~2026.10.6..20.30.00]]) !>((family-busy:orr '2026-10-06' 'UTC' r)))
    (expect-eq !>(`(list [@da @da])`~[[~2026.10.6..22.00.00 ~2026.10.7]]) !>((family-busy:orr '2026-10-06' 'UTC' late)))
    (expect-eq !>(`(list [@da @da])`~) !>((family-busy:orr '2026-10-06' 'UTC' (de-rhythm:orr ~))))
  ==
::  +test-evening: what the evening review's push counts, says, and when
::  it goes (version 130)
::
++  test-evening
  =/  at=@da  ~2026.10.28..12.00.00
  =/  t  |=([k=?(%task %message) due=(unit @da) st=?(%proposed %approved %claimed %done)] ^-(action:orr [k 'x' ~ ~ due 'owner' at st '' ~]))
  =/  acts=(list [id=@ta a=action:orr])
    :~  ['a1' (t %task `~2026.10.28..11.00.00 %approved)]
        ['a2' (t %task `~2026.10.27 %approved)]
        ['a3' (t %task `~2026.10.28 %approved)]
        ['a4' (t %task `~2026.10.28..18.00.00 %claimed)]
        ['a5' (t %task `~2026.10.29..09.00.00 %approved)]
        ['a6' (t %task ~ %approved)]
        ['a7' (t %task ~ %claimed)]
        ['a8' (t %task ~ %proposed)]
        ['a9' (t %task ~ %done)]
        ['b1' (t %message ~ %approved)]
    ==
  =/  r=rhythm:orr  (de-rhythm:orr (jo '{"family_from": "17:30", "family_to": "20:30"}'))
  =/  off=rhythm:orr  (de-rhythm:orr (jo '{"review_at": ""}'))
  =/  last=json  (jo '{"day": "2026-10-28"}')
  ;:  weld
    ::  a time past and a day before are overdue, a date and a time today
    ::  are due today; the open tasks alone count
    (expect-eq !>([2 2 2]) !>((evening-counts:orr acts at 'UTC')))
    (expect-eq !>('2 overdue, 5 with no date') !>((evening-line:orr [2 0 5])))
    (expect-eq !>('') !>((evening-line:orr [0 0 0])))
    ::  20:00 unless set, after family time, before the quiet hours, once
    (expect-eq !>(`(unit @ud)`[~ 1.200]) !>(review.r))
    (expect-eq !>(`(unit @ud)`~) !>(review.off))
    (expect-eq !>(`(unit @ud)`[~ 450]) !>(review:(de-rhythm:orr (jo '{"review_at": "07:30"}'))))
    (expect-eq !>('20:00') !>((gs:orr (en-rhythm:orr r) 'review_at')))
    (expect-eq !>('') !>((gs:orr (en-rhythm:orr off) 'review_at')))
    (expect-eq !>(|) !>((evening-due:orr r ~2026.10.28..19.00.00 'UTC' ~)))
    (expect-eq !>(|) !>((evening-due:orr r ~2026.10.28..20.15.00 'UTC' ~)))
    (expect-eq !>(&) !>((evening-due:orr r ~2026.10.28..20.35.00 'UTC' ~)))
    (expect-eq !>(|) !>((evening-due:orr r ~2026.10.28..20.35.00 'UTC' last)))
    (expect-eq !>(|) !>((evening-due:orr r ~2026.10.28..21.30.00 'UTC' ~)))
    (expect-eq !>(|) !>((evening-due:orr off ~2026.10.28..20.35.00 'UTC' ~)))
  ==
::  +test-explore-reads: what the explorer reads beside the state: every
::  body's rows with their status, filtered, paged and counted; a
::  reader's day counted; the writer's trail counted (version 133)
::
++  test-explore-reads
  =/  r
    |=  [id=@ta s=@t a=@t v=json at=@da src=@t who=@t seen=@da ret=?]
    ^-  row:orr
    [id [s a v at ~ 90 [src 'x'] who seen ret ?:(ret 'struck by the owner: not a gym' '')]]
  =/  all=(list loaded:orr)
    :~  :+  'person/kid'  [%person 'Kid' ~ now ~]
        :~  (r 'r1' 'person/kid' 'school' s+'Elm' (sub now ~d2) 'mail' 'mail' (sub now ~d2) |)
            (r 'r2' 'person/kid' 'school' s+'Oak' (sub now ~d1) 'user' 'owner' (sub now ~d1) |)
        ==
        :+  'place/gym'  [%place 'Gym' ~ now ~]
        ~[(r 'r3' 'place/gym' 'type' s+'gym' (sub now ~h1) 'mail' 'mail' (sub now ~h1) &)]
    ==
  =/  q  |=(kv=(list [@t @t]) (rows-query:orr all ~ now (~(gas by *(map @t @t)) kv)))
  =/  ids  |=(j=json (turn (ga:orr j 'rows') |=(x=json (gs:orr x 'id'))))
  =/  every  (q ~)
  =/  log=json
    %-  jo
    '[{"op": "act", "ok": true, "at": "2026-09-18T10:00:00Z"}, {"op": "act", "ok": false, "at": "2026-09-18T11:00:00Z", "why": "a twin"}, {"op": "observe", "ok": false, "at": "2026-09-10T00:00:00Z"}]'
  =/  trail  (trail-summary:orr log (sub now ~d1))
  =/  day  (verdict-count:orr (jo '[{"outcome": "stranger"}, {"outcome": "stranger"}, {"outcome": "facts"}]'))
  ;:  weld
    ::  every row, newest recorded first, each with its status and its body
    (expect-eq !>(`(list @t)`~['r3' 'r2' 'r1']) !>((ids every)))
    (expect-eq !>(`(list @t)`~['retracted' 'live' 'superseded']) !>((turn (ga:orr every 'rows') |=(x=json (gs:orr x 'status')))))
    (expect-eq !>(['place' 'Gym']) !>(=/(x (snag 0 (ga:orr every 'rows')) [(gs:orr x 'kind') (gs:orr x 'name')])))
    ::  the counts: by source kind and status, and by writer
    ::  a retraction the owner struck is counted as struck (version 134)
    (expect-eq !>([`(unit @ud)`[~ 3] `(unit @ud)`[~ 1] `(unit @ud)`~ `(unit @ud)`[~ 1] `(unit @ud)`[~ 1] `(unit @ud)`[~ 2]]) !>([(gn:orr every 'total') (gn:orr (gj:orr (gj:orr every 'by_source') 'mail') 'struck') (gn:orr (gj:orr (gj:orr every 'by_source') 'mail') 'retracted') (gn:orr (gj:orr (gj:orr every 'by_source') 'mail') 'superseded') (gn:orr (gj:orr (gj:orr every 'by_source') 'user') 'live') (gn:orr (gj:orr every 'by') 'mail')]))
    (expect-eq !>(['retracted' 'struck']) !>(=/(x (snag 0 (ga:orr every 'rows')) [(gs:orr x 'status') (gs:orr x 'class')])))
    (expect-eq !>(`(list @t)`~['r3']) !>((ids (q ~[['status' 'struck']]))))
    (expect-eq !>(`(list @t)`~['r3']) !>((ids (q ~[['status' 'retracted']]))))
    ::  the filters, alone and together, and a page
    (expect-eq !>(`(list @t)`~['r3' 'r1']) !>((ids (q ~[['source' 'mail']]))))
    (expect-eq !>(`(list @t)`~['r2']) !>((ids (q ~[['status' 'live']]))))
    (expect-eq !>(`(list @t)`~['r3']) !>((ids (q ~[['kind' 'place']]))))
    (expect-eq !>(`(list @t)`~['r1']) !>((ids (q ~[['subject' 'person/kid'] ['by' 'mail']]))))
    (expect-eq !>(`(list @t)`~['r3' 'r2']) !>((ids (q ~[['since' '2026-09-16T13:00:00Z']]))))
    (expect-eq !>(`(list @t)`~['r1']) !>((ids (q ~[['until' '2026-09-16T12:00:00Z']]))))
    (expect-eq !>(`(list @t)`~['r2']) !>((ids (q ~[['limit' '1'] ['offset' '1']]))))
    (expect-eq !>(`(list @t)`~) !>((ids (q ~[['source_id' 'nope']]))))
    ::  a reader's day counted, and the trail by op with the day's refusals
    (expect-eq !>([`(unit @ud)`[~ 3] `(unit @ud)`[~ 2]]) !>([(gn:orr day 'n') (gn:orr (gj:orr day 'outcomes') 'stranger')]))
    (expect-eq !>([`(unit @ud)`[~ 1] `(unit @ud)`[~ 1] `(unit @ud)`[~ 1]]) !>([(gn:orr (gj:orr (gj:orr trail 'ops') 'act') 'ok') (gn:orr (gj:orr (gj:orr trail 'ops') 'act') 'refused') (gn:orr (gj:orr (gj:orr trail 'ops') 'observe') 'refused')]))
    (expect-eq !>(`(list @t)`~['a twin']) !>((turn (ga:orr trail 'refused') |=(x=json (gs:orr x 'why')))))
  ==
++  test-outdoors
  =/  fc=json  (jo '{"properties": {"periods": [{"startTime": "2026-09-18T06:00:00-05:00", "endTime": "2026-09-18T18:00:00-05:00", "isDaytime": true, "temperature": 78, "windSpeed": "10 to 15 mph", "probabilityOfPrecipitation": {"value": 20}, "shortForecast": "Mostly Sunny"}, {"startTime": "2026-09-18T18:00:00-05:00", "endTime": "2026-09-19T06:00:00-05:00", "isDaytime": false, "temperature": 60, "windSpeed": "5 mph", "probabilityOfPrecipitation": {"value": null}, "shortForecast": "Clear"}, {"startTime": "2026-09-19T06:00:00-05:00", "endTime": "2026-09-19T18:00:00-05:00", "isDaytime": true, "temperature": 84, "windSpeed": "20 to 25 mph", "probabilityOfPrecipitation": {"value": 60}, "shortForecast": "Chance Showers And Thunderstorms"}]}}')
  =/  ps  (nws-periods:orr fc)
  =/  mk
    |=  [id=@t kind=@tas name=@t attrs=(list [a=@t v=json by=@t])]
    ^-  loaded:orr
    :+  id  [kind name ~ now ~]
    %+  turn  attrs
    |=  [a=@t v=json by=@t]
    ^-  row:orr
    [(rap 3 id '/' a '/' by (en:json:html v) ~) [id a v now ~ 90 ['t' 'x'] by now | '']]
  =/  boat  (mk 'activity/sailing' %activity 'Sailing' ~[['wind-mph' s+'8-18' 'owner'] ['rain-max' n+'30' 'owner'] ['temp-f' s+'60 to 90' 'owner']])
  =/  chess  (mk 'activity/chess' %activity 'Chess Club' ~[['schedule' s+'Thursdays' 'owner']])
  =/  park  (mk 'place/pota-us-0001' %place 'Lakeside Park' ~[['pota' s+'US-0001' 'ship'] ['geo' s+'39.7817,-89.6501' 'ship'] ['activated' s+'2026-09-10' 'owner']])
  =/  parks  (pota-parks:orr (jo '[{"reference": "US-0001", "name": "Lakeside Park", "latitude": 39.7817, "longitude": -89.6501}, {"reference": "US-0002", "name": "Far Woods", "latitude": 40.5, "longitude": -89.0}, {"reference": "", "name": "No ref", "latitude": 39.8, "longitude": -89.6}]'))
  =/  rule=weather-rule:orr  rule:(snag 0 (outings:orr ~[boat chess] (sy ~['participants']) now))
  =/  m=@ud  (need (metres-between:orr ['39.78' '-89.70'] ['39.78' '-89.60']))
  ;:  weld
    ::  the forecast as the weather service answers it, wind as a range
    (expect-eq !>(3) !>((lent ps)))
    (expect-eq !>([& 78 10 15 20 'Mostly Sunny']) !>(=/(p (snag 0 ps) [day.p temp.p wind-lo.p wind-hi.p rain.p short.p])))
    (expect-eq !>([| 5 5 0]) !>(=/(p (snag 1 ps) [day.p wind-lo.p wind-hi.p rain.p])))
    (expect-eq !>(~2026.9.18..11.00.00) !>(start:(snag 0 ps)))
    (expect-eq !>(ps) !>((de-periods:orr (turn ps en-period:orr))))
    (expect-eq !>([0 0]) !>((wind-range:orr '')))
    (expect-eq !>(`(list @ud)`~[10 15]) !>((numbers:orr 'from 10 to 15 mph')))
    ::  leaving in a storm adds ten minutes, likely rain five, a dry hour none
    (expect-eq !>([~m10 'storms']) !>((weather-extra:orr ps ~2026.9.19..15.00.00)))
    (expect-eq !>([`@dr`0 '']) !>((weather-extra:orr ps ~2026.9.18..15.00.00)))
    (expect-eq !>([~m5 'rain']) !>((weather-extra:orr ~[[now (add now ~h1) & 70 5 5 60 'Showers']] (add now ~m30))))
    ::  an outing's rule, and the days that suit it: daytime only, every bound held
    (expect-eq !>(`(list [@t @t])`~[['activity/sailing' 'Sailing']]) !>((turn (outings:orr ~[boat chess] (sy ~['participants']) now) |=([id=@t n=@t *] [id n]))))
    (expect-eq !>(`weather-rule:orr`[`[8 18] `30 `[60 90]]) !>(rule))
    (expect-eq !>(`(list @da)`~[~2026.9.18..11.00.00]) !>((turn (skim ps |=(p=period:orr (suits:orr rule p))) |=(p=period:orr start.p))))
    (expect-eq !>('78F, Mostly Sunny, wind 10 to 15 mph, rain 20%') !>((period-line:orr (snag 0 ps))))
    ::  alerts in force
    (expect-eq !>(`(list [@t (unit @da) @t])`~[['Heat Advisory' `~2026.9.18..23.00.00 'Heat Advisory until 7 PM']]) !>((nws-alerts:orr (jo '{"features": [{"properties": {"event": "Heat Advisory", "ends": "2026-09-18T19:00:00-04:00", "headline": "Heat Advisory until 7 PM"}}]}'))))
    ::  distance without trigonometry: a tenth of a degree of longitude near 40N is about 8.55 km
    (expect !>(&((gth m 8.530) (lth m 8.580))))
    (expect-eq !>(`(unit @ud)`[~ 11.132]) !>((metres-between:orr ['39.70' '-89.65'] ['39.80' '-89.65'])))
    (expect-eq !>(1.000.000) !>((cos-of:orr 0)))
    ::  POTA: the parks with a reference, the near ones, the nearest first
    (expect-eq !>(2) !>((lent parks)))
    (expect-eq !>(`(list @t)`~['US-0001']) !>((turn (parks-within:orr parks ['39.79' '-89.65'] 40.000) |=([p=pota-park:orr *] ref.p))))
    (expect-eq !>('place/pota-us-0001') !>((park-id:orr 'US-0001')))
    (expect-eq !>(`(list [@t @t (unit @da)])`~[['place/pota-us-0001' 'US-0001' `~2026.9.10]]) !>((turn (pota-places:orr ~[park boat] (sy ~['participants']) now) |=([id=@t n=@t ref=@t * a=(unit @da)] [id ref a]))))
    ::  the brief: the day's weather, alerts, an outing's good days (light calendar), parks near a wait
    =/  wx=json  (pairs:enjs:format ~[['periods' a+(turn ps en-period:orr)] ['alerts' a+~[(en-alert:orr 'Heat Advisory' ~ 'Heat Advisory until 7 PM')]]])
    =/  out  (outdoor-lines:orr wx ~ ~[boat chess park] (sy ~['participants']) ~2026.9.18..12.00.00 ~2026.9.19..05.00.00 'America/Chicago')
    (expect-eq !>(`(list @t)`~['Weather: 78F, Mostly Sunny, wind 10 to 15 mph, rain 20%' 'Alert: Heat Advisory until 7 PM' 'Sailing weather: Fri']) !>(out))
    =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
    =/  studio  (mk 'place/studio' %place 'The Studio' ~[['geo' s+'39.80,-89.65' 'owner']])
    =/  ballet  (mk 'situation/ballet' %situation 'Ballet' ~[['starts' s+(en-iso:orr (add now ~h1)) 'calendar'] ['ends' s+(en-iso:orr (add now ~h2)) 'calendar'] ['location' (ref 'place/studio') 'calendar'] ['drop-off' (ref 'person/me') 'owner'] ['pick-up' (ref 'person/me') 'owner']])
    =/  quick  (mk 'situation/quick' %situation 'Quick' ~[['starts' s+(en-iso:orr (add now ~h1)) 'calendar'] ['location' (ref 'place/studio') 'calendar'] ['drop-off' (ref 'person/me') 'owner']])
    (expect-eq !>(`(list @t)`~['Parks near Ballet: Lakeside Park US-0001 (2 km, done 2026-09-10)']) !>((outdoor-lines:orr [%o ~] ~ ~[studio ballet quick park] (sy ~['participants']) now (add now ~h12) 'UTC')))
    ::  a wait written as text finds its point in the geocache (version 77)
    =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
    =/  hall  (mk 'situation/hall' %situation 'Hall' ~[['starts' s+(en-iso:orr (add now ~h1)) 'calendar'] ['ends' s+(en-iso:orr (add now ~h2)) 'calendar'] ['location' s+'1 Gate  Hall,  Riverton' 'calendar'] ['drop-off' (ref 'person/me') 'owner'] ['pick-up' (ref 'person/me') 'owner']])
    =/  cache=json  (pairs:enjs:format ~[['1 gate hall, riverton' s+'39.80,-89.65']])
    (expect-eq !>(`(list @t)`~['Parks near Hall: Lakeside Park US-0001 (2 km, done 2026-09-10)']) !>((outdoor-lines:orr [%o ~] cache ~[hall park] (sy ~['participants']) now (add now ~h12) 'UTC')))
    =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
    =/  hall  (mk 'situation/hall' %situation 'Hall' ~[['starts' s+(en-iso:orr (add now ~h1)) 'calendar'] ['ends' s+(en-iso:orr (add now ~h2)) 'calendar'] ['location' s+'1 Gate  Hall,  Riverton' 'calendar'] ['drop-off' (ref 'person/me') 'owner'] ['pick-up' (ref 'person/me') 'owner']])
    (expect-eq !>(`(list @t)`~) !>((outdoor-lines:orr [%o ~] ~ ~[hall park] (sy ~['participants']) now (add now ~h12) 'UTC')))
    ::  the addresses with no point: a place with an address and no geo, each text location once; a park and a ref are not
    =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
    =/  shop  (mk 'place/shop' %place 'Shop' ~[['address' s+'9 Gate St' 'owner']])
    =/  hall  (mk 'situation/hall' %situation 'Hall' ~[['location' s+'1 Gate  Hall,  Riverton' 'calendar']])
    =/  again  (mk 'situation/again' %situation 'Again' ~[['location' s+'1 gate hall,   Riverton' 'calendar']])
    =/  to-place  (mk 'situation/to-place' %situation 'To place' ~[['location' (ref 'place/shop') 'calendar']])
    (expect-eq !>([`(list [@t @t])`~[['place/shop' '9 Gate St']] `(list @t)`~['1 Gate  Hall,  Riverton']]) !>((known-addresses:orr ~[shop park hall again to-place] (sy ~['participants']) now)))
    ::  settings: weather on and parks off by default, nobody's location
    (expect-eq !>([%'rhythm.json' %'outdoors.json']) !>([(settings-file:orr 'set-rhythm') (settings-file:orr 'set-outdoors')]))
    (expect-eq !>([& 'https://api.weather.gov' | 'https://api.pota.app' '' 40]) !>((de-outdoors:orr ~)))
    (expect-eq !>((de-outdoors:orr (jo '{"pota": true, "pota_location": "US-IL", "pota_radius_km": 30}'))) !>((de-outdoors:orr (en-outdoors:orr (de-outdoors:orr (jo '{"pota": true, "pota_location": "US-IL", "pota_radius_km": 30}'))))))
  ==
++  test-nudges
  ::  now is 2026-09-18 (a Friday) in the tests' clock; UTC as the owner's zone
  =/  blk  |=([a=@da b=@da] [a b ''])
  =/  mk
    |=  [id=@t kind=@tas name=@t attrs=(list [a=@t v=json by=@t])]
    ^-  loaded:orr
    :+  id  [kind name ~ now ~]
    %+  turn  attrs
    |=  [a=@t v=json by=@t]
    ^-  row:orr
    [(rap 3 id '/' a '/' by (en:json:html v) ~) [id a v now ~ 90 ['t' 'x'] by now | '']]
  =/  read  (mk 'activity/reading' %activity 'Reading' ~[['per-week' n+'3' 'owner'] ['minutes' s+'30' 'owner'] ['last' s+'2026-09-15' 'owner'] ['last' s+'2026-09-17T20:00:00Z' 'mail'] ['last' s+'2026-09-13' 'owner']])
  =/  guitar  (mk 'activity/guitar' %activity 'Guitar' ~[['per-week' s+'2' 'owner']])
  =/  chess  (mk 'activity/chess' %activity 'Chess' ~[['cadence' s+'weekly' 'calendar']])
  =/  hs  (habits:orr ~[read guitar chess] (sy ~['participants']) now 'UTC')
  =/  d17  |=(n=@ud (end [3 10] (en-iso:orr (sub now (mul n ~d1)))))
  =/  wd  |=([d=@t e=@da] (pairs:enjs:format ~[['day' s+d] ['blocks' a+~[(pairs:enjs:format ~[['start' s+(en-iso:orr (sub e ~h2))] ['end' s+(en-iso:orr e)]])]]]))
  =/  hd  |=([n=@ud steps=@ud] (pairs:enjs:format ~[['steps' (numb:enjs:format steps)] ['sleep' a+~[(pairs:enjs:format ~[['start' s+(en-iso:orr (sub (sub now (mul n ~d1)) ~h8))] ['end' s+(en-iso:orr (sub (sub now (mul n ~d1)) ~h1))]])]] ['partial' b+|]]))
  =/  store=json  [%o (~(gas by *(map @t json)) (turn (gulf 1 15) |=(n=@ud [(d17 n) (hd n (mul n 1.000))])))]
  =/  thin=json  [%o (~(gas by *(map @t json)) (turn (gulf 1 13) |=(n=@ud [(d17 n) (hd n 4.000)])))]
  =/  plain=rhythm:orr  (de-rhythm:orr ~)
  =/  own=rhythm:orr  (de-rhythm:orr (jo '{"quiet_from": "23:00", "quiet_to": "07:00", "family_from": "17:00", "family_to": "19:30", "evening_from": "19:30", "evening_to": "23:00", "weekend_from": "08:00", "weekend_to": "11:00", "per_window": 1, "young_age": 6, "young_share": 50, "brief": true, "brief_at": "06:15"}'))
  ;:  weld
    ::  the clock: quiet from nine at night to seven in the morning
    ::  the defaults, for anyone: quiet nine at night to seven, evenings six to nine, weekend mornings
    (expect !>((quiet-hour:orr ~2026.9.18..21.00.00 'UTC' plain)))
    (expect !>((quiet-hour:orr ~2026.9.18..06.59.00 'UTC' plain)))
    (expect !>(!(quiet-hour:orr ~2026.9.18..20.59.00 'UTC' plain)))
    ::  an owner's own: quiet from eleven, family time, evenings past it, one habit a window
    (expect !>(!(quiet-hour:orr ~2026.9.18..22.30.00 'UTC' own)))
    (expect !>((quiet-hour:orr ~2026.9.18..23.30.00 'UTC' own)))
    (expect-eq !>(`(unit [@ud @ud])`[~ 1.020 1.170]) !>(family.own))
    (expect-eq !>(`(unit [@ud @ud])`[~ 6 50]) !>(young.own))
    (expect-eq !>(`(unit [@ud @ud])`~) !>(young.plain))
    (expect-eq !>('23:00') !>((gs:orr (en-rhythm:orr own) 'quiet_from')))
    (expect-eq !>(own) !>((de-rhythm:orr (en-rhythm:orr own))))
    ::  the brief and the week's write-up are off unless turned on, each on
    ::  its own, since each lands in lattice's journal (version 138)
    (expect-eq !>([| |]) !>([brief.plain week.plain]))
    (expect-eq !>([& |]) !>([brief.own week.own]))
    (expect-eq !>(`json`[%b |]) !>((gj:orr (en-rhythm:orr plain) 'week_review')))
    (expect-eq !>(&) !>(week:(de-rhythm:orr (jo '{"week_review": true}'))))
    (expect-eq !>(|) !>(brief:(de-rhythm:orr (jo '{"brief": "yes"}'))))
    ::  the brief's time: 07:00 unless set, blank or nonsense the same
    ::  (version 140)
    (expect-eq !>([420 375]) !>([brief-at.plain brief-at.own]))
    (expect-eq !>('06:15') !>((gs:orr (en-rhythm:orr own) 'brief_at')))
    (expect-eq !>(420) !>(brief-at:(de-rhythm:orr (jo '{"brief_at": ""}'))))
    (expect-eq !>(420) !>(brief-at:(de-rhythm:orr (jo '{"brief_at": "25:00"}'))))
    ::  the news section's feed and topics: blank unless set (version 163)
    (expect-eq !>(['' '']) !>([news-feed.plain news-topics.plain]))
    (expect-eq !>('https://x.test/feed.json') !>(news-feed:(de-rhythm:orr (jo '{"news_feed": " https://x.test/feed.json "}'))))
    (expect-eq !>('chips') !>((gs:orr (en-rhythm:orr (de-rhythm:orr (jo '{"news_topics": "chips"}'))) 'news_topics')))
    ::  a time on the owner's clock: 06:15 in New York is 11:15 UTC in
    ::  November and 10:15 in October, either side of the clocks moving
    (expect-eq !>(~2026.11.4..11.15.00) !>((clock-on:orr '2026-11-04' 'America/New_York' 375)))
    (expect-eq !>(~2026.10.30..10.15.00) !>((clock-on:orr '2026-10-30' 'America/New_York' 375)))
    (expect !>((in-span:orr 30 1.380 420)))
    (expect !>(!(in-span:orr 600 1.380 420)))
    ::  a stretch: the latest block, ninety minutes or more, ending within seven of now
    (expect-eq !>(`(unit [@da @ud])`[~ (sub now ~m100) 95]) !>((desk-stretch:orr ~[(blk (sub now ~h5) (sub now ~h4)) (blk (sub now ~m100) (sub now ~m5))] now)))
    (expect-eq !>(`(unit [@da @ud])`~) !>((desk-stretch:orr ~[(blk (sub now ~m100) (sub now ~m10))] now)))
    (expect-eq !>(`(unit [@da @ud])`~) !>((desk-stretch:orr ~[(blk (sub now ~m80) now)] now)))
    ::  late nights: work that ran past eleven, until five
    (expect-eq !>(2) !>((late-nights:orr ~[(wd '2026-09-15' ~2026.9.16..00.30.00) (wd '2026-09-16' ~2026.9.16..22.30.00) (wd '2026-09-17' ~2026.9.17..23.10.00) ~] 'UTC')))
    ::  the week begins on Monday
    (expect-eq !>('2026-09-14') !>((monday-of:orr '2026-09-18')))
    (expect-eq !>('2026-09-14') !>((monday-of:orr '2026-09-14')))
    (expect-eq !>('2026-09-14') !>((monday-of:orr '2026-09-20')))
    ::  habits: those with a weekly count; this week's distinct days done; thirty minutes unless said
    (expect-eq !>(`(list habit:orr)`~[['activity/reading' 'Reading' 3 30 2] ['activity/guitar' 'Guitar' 2 30 0]]) !>(hs))
    ::  a free slot: the first gap long enough, the busy spans in any order
    (expect-eq !>(`(unit [@da @da])`[~ (add now ~h2) (add now ~h3)]) !>((free-slot:orr ~[[(add now ~h3) (add now ~h4)] [now (add now ~h2)]] now (add now ~h6) ~h1)))
    (expect-eq !>(`(unit [@da @da])`~) !>((free-slot:orr ~[[now (add now ~h6)]] now (add now ~h6) ~h1)))
    ::  the window: five to nine on a weekday, eight to nine at the weekend
    (expect-eq !>(`(list [@da @da])`~[[~2026.9.18..18.00.00 ~2026.9.18..21.00.00]]) !>((habit-windows:orr '2026-09-18' 'UTC' plain)))
    (expect-eq !>(`(list [@da @da])`~[[~2026.9.19..09.00.00 ~2026.9.19..12.00.00] [~2026.9.19..18.00.00 ~2026.9.19..21.00.00]]) !>((habit-windows:orr '2026-09-19' 'UTC' plain)))
    (expect-eq !>(`(list [@da @da])`~[[~2026.9.18..19.30.00 ~2026.9.18..23.00.00]]) !>((habit-windows:orr '2026-09-18' 'UTC' own)))
    ::  the plan: the furthest behind first, each slot taken from the next one's time
    =/  plan  (plan-habits:orr hs ~[[~2026.9.18..17.00.00 ~2026.9.18..18.00.00]] ~2026.9.18..17.00.00 ~2026.9.18..21.00.00 2)
    (expect-eq !>(`(list [@t @da @da])`~[['activity/guitar' ~2026.9.18..18.00.00 ~2026.9.18..18.30.00] ['activity/reading' ~2026.9.18..18.40.00 ~2026.9.18..19.10.00]]) !>((turn plan |=([h=habit:orr s=@da e=@da] [id.h s e]))))
    ::  one a window holds only the furthest behind
    (expect-eq !>(1) !>((lent (plan-habits:orr hs ~ ~2026.9.18..17.00.00 ~2026.9.18..21.00.00 1))))
    (expect-eq !>('18:40  Reading, 30 min (2 of 3 this week)') !>((habit-line:orr ['activity/reading' 'Reading' 3 30 2] ~2026.9.18..18.40.00 'UTC')))
    ::  the baseline needs fourteen complete days; the targets a notch above it
    (expect-eq !>(`(unit [@ud @ud @ud])`~) !>((baseline:orr thin (d17 0) 'UTC')))
    (expect-eq !>(`(unit [@ud @ud @ud])`[~ 8.000 420 (bed-minutes:orr (sub now ~h8) 'UTC')]) !>((baseline:orr store (d17 0) 'UTC')))
    (expect-eq !>([4.700 435 '00:45']) !>((targets-of:orr [4.210 420 (bed-minutes:orr ~2026.9.18..01.00.00 'UTC')])))
    ::  busy: the owner's own appointments only, around start and end
    =/  mk2
      |=  [id=@t kind=@tas attrs=(list [a=@t v=json by=@t])]
      ^-  loaded:orr
      :+  id  [kind id ~ now ~]
      %+  turn  attrs
      |=  [a=@t v=json by=@t]
      ^-  row:orr
      [(rap 3 id '/' a '/' by (en:json:html v) ~) [id a v now ~ 90 ['t' 'x'] by now | '']]
    =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
    =/  go  (mk2 'situation/go' %situation ~[['starts' s+(en-iso:orr (add now ~h2)) 'owner'] ['ends' s+(en-iso:orr (add now ~h3)) 'owner'] ['attending' s+'yes' 'owner']])
    =/  nope  (mk2 'situation/nope' %situation ~[['starts' s+(en-iso:orr (add now ~h2)) 'owner'] ['attending' s+'no' 'owner']])
    =/  pick  (mk2 'situation/pick' %situation ~[['starts' s+(en-iso:orr (add now ~h4)) 'owner'] ['ends' s+(en-iso:orr (add now ~h5)) 'owner'] ['pick-up' (ref 'person/me') 'owner'] ['drop-off' (ref 'person/lena') 'owner']])
    (expect-eq !>(`(list [@da @da])`~[[(add now ~m100) (add now ~m195)] [(add now ~m270) (add now ~m315)]]) !>((day-busy:orr ~[go nope pick] (sy ~['participants']) now now (add now ~h12))))
    ::  the day's nudges
    (expect-eq !>(1) !>((lent (sent-today:orr (jo '{"day": "2026-09-18", "sent": [{"kind": "desk"}]}') '2026-09-18'))))
    (expect-eq !>(0) !>((lent (sent-today:orr (jo '{"day": "2026-09-17", "sent": [{"kind": "desk"}]}') '2026-09-18'))))
  ==
++  test-review
  =/  has  |=([t=@t n=tape] ^-(? ?=(^ (find n (trip t)))))
  ::  a Thursday till half past one, a Friday short; three nights' sleep; two kids
  =/  work=(list [@t @ud (unit @da)])
    :~  ['2026-09-17' 570 `~2026.9.18..01.30.00]
        ['2026-09-18' 45 `~2026.9.18..17.00.00]
        ['2026-09-19' 0 ~]
    ==
  =/  health=(list [@t (unit @ud) (unit @ud) @ud (unit [@da @da])])
    :~  ['2026-09-17' `3.000 `20 1 `[~2026.9.17..00.30.00 ~2026.9.17..06.30.00]]
        ['2026-09-18' `5.000 ~ 0 `[~2026.9.18..01.30.00 ~2026.9.18..07.00.00]]
        ['2026-09-19' ~ ~ 0 ~]
    ==
  =/  tally=(list kid-row:orr)  ~[['person/wren' 'Wren' 100 2 1 1 7] ['person/abe' 'Abe' 50 0 0 0 0]]
  =/  t=@t  (review-render:orr '2026-09-20' 'UTC' work health 9 tally `'Abe' ~['Tue  19:30 pick up: Swim Team'] ~[['Habits' ~['Reading: 2 of 3 this week']]])
  =/  none=@t  (review-render:orr '2026-09-20' 'UTC' ~ ~ 0 ~ ~ ~ ~)
  ;:  weld
    (expect !>((has t "Your week, Sunday 2026-09-20")))
    (expect !>((has t "Thu 9 h 30 until 01:30, Fri 45 min")))
    (expect !>((has t "In all 10 h 15, 1 late night.")))
    (expect !>((has t "Learning your baseline: 9 of 14 days so far.")))
    (expect !>((has t "Steps: 4000 a day.")))
    (expect !>((has t "Active: 20 min in all, 1 workout.")))
    (expect !>((has t "Sleep: 5 h 45 a night, to bed around 01:30.")))
    (expect !>((has t "Wren: 2 drives, 1 one-on-one, 1 shared")))
    (expect !>((has t "Abe: 0 drives, 0 one-on-ones (50% share)")))
    (expect !>((has t "Most behind: Abe.")))
    (expect !>((has t "The week ahead\0aTue  19:30 pick up: Swim Team")))
    (expect !>((has t "Habits\0aReading: 2 of 3 this week\0a\0aThe week ahead")))
    ::  nothing yet: says where it comes from, no kids, no week ahead
    (expect !>((has none "Nothing reported yet")))
    (expect !>((has none "Nothing from your phone yet")))
    (expect !>(!(has none "Time with the kids")))
  ==
++  test-the-week
  =/  mk
    |=  [id=@t kind=@tas name=@t attrs=(list [a=@t v=json by=@t])]
    ^-  loaded:orr
    :+  id  [kind name ~ now ~]
    %+  turn  attrs
    |=  [a=@t v=json by=@t]
    ^-  row:orr
    [(rap 3 id '/' a '/' by (en:json:html v) ~) [id a v now ~ 90 ['t' 'x'] by now | '']]
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  =/  multi=(set @t)  (sy ~['participants'])
  ::  now is 2026-09-18: a ten-year-old by age, a girl turning four next month, a baby
  =/  wren  (mk 'person/wren' %person 'Wren' ~[['relationship' s+'daughter' 'owner'] ['age' s+'10' 'owner']])
  =/  addie  (mk 'person/nora' %person 'Nora' ~[['relationship' s+'daughter' 'owner'] ['birthday' s+'2022-10-19' 'owner']])
  =/  baby  (mk 'person/abe' %person 'Abe' ~[['relationship' s+'son' 'owner'] ['birthday' s+'2025-11-03' 'owner']])
  =/  lena  (mk 'person/lena' %person 'Lena' ~[['relationship' s+'wife' 'owner']])
  =/  lunch  (mk 'situation/lunch' %situation 'Lunch with Wren' ~[['starts' s+(en-iso:orr (sub now ~d2)) 'owner'] ['participants' (ref 'person/me') 'owner'] ['participants' (ref 'person/wren') 'owner']])
  =/  party  (mk 'situation/party' %situation 'Party' ~[['starts' s+(en-iso:orr (sub now ~d1)) 'owner'] ['participants' (ref 'person/me') 'owner'] ['participants' (ref 'person/wren') 'owner'] ['participants' (ref 'person/lena') 'owner']])
  =/  old  (mk 'situation/old' %situation 'Lunch with Wren before' ~[['starts' s+(en-iso:orr (sub now ~d9)) 'owner'] ['participants' (ref 'person/me') 'owner'] ['participants' (ref 'person/wren') 'owner']])
  =/  all=(list loaded:orr)  ~[wren addie baby lena lunch party old]
  =/  kids  (children:orr all multi now `[5 50])
  =/  kidset=(set @t)  (silt (turn kids |=([id=@t *] id)))
  =/  times  (kid-times:orr all multi now (sub now ~d7) now kidset)
  =/  ones  ones.times
  =/  drives=(list [at=@da kids=(list @t)])  ~[[(sub now ~d3) ~['person/wren' 'person/nora']] [(sub now ~d8) ~['person/nora']]]
  =/  tally  (kid-tally:orr kids drives ones shared.times (sub now ~d7) now)
  =/  hd  (health-doc:orr (jo '{"day": "2026-09-17", "steps": 4210.0, "sleep": [{"start": "2026-09-17T04:55:00Z", "end": "2026-09-17T11:20:00Z"}, {"start": "2026-09-17T19:00:00Z", "end": "2026-09-17T18:00:00Z"}], "workouts": [{"type": "running", "start": "2026-09-17T22:00:00Z", "end": "2026-09-17T22:30:00Z"}, {"start": "2026-09-17T23:00:00Z", "end": "2026-09-17T23:20:00Z"}], "partial": true}'))
  =/  wd  (work-doc:orr (jo '{"day": "2026-09-17", "active_minutes": 999, "blocks": [{"start": "2026-09-17T13:00:00Z", "end": "2026-09-17T15:30:00Z"}, {"start": "2026-09-18T03:00:00Z", "end": "2026-09-18T05:20:00Z"}]}'))
  ;:  weld
    ::  the children, oldest first, half a share under five; Lena is not one
    (expect-eq !>(`(list [@t @t (unit @ud) @ud])`~[['person/wren' 'Wren' `10 100] ['person/nora' 'Nora' `3 50] ['person/abe' 'Abe' `0 50]]) !>(kids))
    ::  one-on-ones: the owner and one child, in the window; a party with Lena is not one
    (expect-eq !>(`(list [@da @t])`~[[(sub now ~d2) 'person/wren']]) !>(ones))
    ::  the tally: a drive counts for each child in it, a one-on-one three points, over the share
    (expect-eq !>(`(list kid-row:orr)`~[['person/wren' 'Wren' 100 1 1 1 6] ['person/nora' 'Nora' 50 1 0 0 2] ['person/abe' 'Abe' 50 0 0 0 0]]) !>(tally))
    ::  shared time: the owner with more than one other, each child in it, not from the calendar
    (expect-eq !>(`(list [@da (list @t)])`~[[(sub now ~d1) ~['person/wren']]]) !>(shared.times))
    (expect-eq !>(`(unit @t)`[~ 'Abe']) !>((kid-behind:orr tally)))
    (expect-eq !>(`(unit @t)`~) !>((kid-behind:orr (kid-tally:orr kids ~ ~ ~ (sub now ~d7) now))))
    ::  a health day kept: steps whole, no active minutes, a backward session dropped, workouts typed or other
    (expect !>(?=(%& -.hd)))
    (expect-eq !>((jo '{"active_minutes":null,"day":"2026-09-17","partial":true,"sleep":[{"end":"2026-09-17T11:20:00Z","start":"2026-09-17T04:55:00Z"}],"steps":4210,"workouts":[{"end":"2026-09-17T22:30:00Z","start":"2026-09-17T22:00:00Z","type":"running"},{"end":"2026-09-17T23:20:00Z","start":"2026-09-17T23:00:00Z","type":"other"}]}')) !>(?:(?=(%& -.hd) p.hd ~)))
    (expect-eq !>(`(each json @t)`|+'day: a local date, YYYY-MM-DD, is required') !>((health-doc:orr (jo '{"day": "yesterday"}'))))
    ::  a work day counts its own minutes from the blocks
    (expect-eq !>(`json`(numb:enjs:format 290)) !>(?:(?=(%& -.wd) (gj:orr p.wd 'active_minutes') ~)))
    ::  the store keeps the newest sixty days
    (expect-eq !>(60) !>(=/(st=json [%o ~] =/(n=@ud 0 |-(?:((gte n 70) (lent ~(tap by ?>(?=([%o *] st) p.st))) $(n +(n), st (keep-days:orr st (day-plus:orr '2026-01-01' n) b+&))))))))
    (expect !>(=/(st (keep-days:orr [%o ~] '2026-01-01' b+&) ?=([%o *] st))))
    ::  dates: the day of the week, the next Sunday
    (expect-eq !>(5) !>((dow-of:orr '2026-09-18')))
    (expect-eq !>('2026-09-20') !>((next-sunday:orr '2026-09-18')))
    (expect-eq !>('2026-09-27') !>((next-sunday:orr '2026-09-20')))
    ::  the night: the longest session
    (expect-eq !>(`(unit [@da @da])`[~ (sub now ~h9) (sub now ~h2)]) !>((night-of:orr ~[[(sub now ~h12) (sub now ~h11) ''] [(sub now ~h9) (sub now ~h2) ''] [(sub now ~h1) now '']])))
    ::  minutes in words
    (expect-eq !>(['40 min' '11 h' '9 h 05']) !>([(hours:orr 40) (hours:orr 660) (hours:orr 545)]))
    ::  a bedtime past midnight sorts after one before it
    (expect !>((gth (bed-minutes:orr ~2026.9.18..01.10.00 'UTC') (bed-minutes:orr ~2026.9.17..23.30.00 'UTC'))))
  ==
++  test-on-the-way
  =/  dir=json  (jo '{"routes": [{"duration": 1860.2, "duration_typical": 1140.4, "legs": [{"summary": "I 95 South, Elm Road", "incidents": [{"impact": "minor", "description": "Independent Dr: no through traffic"}, {"impact": "major", "description": "Crash on I-95 S at Elm"}]}]}]}')
  =/  calm=json  (jo '{"routes": [{"duration": 1200, "legs": [{"summary": "Main Hwy", "incidents": [{"impact": "low", "description": "Lane closed"}]}]}]}')
  =/  shop=json  (jo '{"features": [{"geometry": {"coordinates": [-89.6518, 39.7826]}, "properties": {"name": "Walgreens", "metadata": {"phone": "+19049249019", "open_hours": {"weekday_text": ["Monday: 8:00 AM - 10:00 PM", "Tuesday: 8:00 AM - 9:00 PM", "Sunday: Closed"]}}}}]}')
  =/  club=json  (jo '{"features": [{"geometry": {"coordinates": [-89.6508, 39.7821]}, "properties": {"name": "Club", "metadata": {"open_hours": {"weekday_text": ["Tuesday: Open 24 hours"]}}}}]}')
  =/  far=json  (jo '{"features": [{"geometry": {"coordinates": [-89.5912, 39.5682]}, "properties": {"name": "Elsewhere", "metadata": {}}}]}')
  =/  at=[@t @t]  ['39.7817' '-89.6501']
  ;:  weld
    ::  why the drive is what it is: usual seconds, the roads, the worst that matters
    (expect-eq !>([`(unit @ud)`[~ 1.140] 'I 95 South, Elm Road' 'Crash on I-95 S at Elm']) !>((route-why:orr dir)))
    (expect-eq !>([`(unit @ud)`~ 'Main Hwy' '']) !>((route-why:orr calm)))
    (expect-eq !>(`(unit @ud)`[~ 1.860]) !>((route-secs:orr dir)))
    ::  the usual time only when traffic adds three minutes or more
    (expect-eq !>('31 min with traffic (19 usual) via I 95 South') !>((drive-line:orr 1.860 `1.140 'I 95 South')))
    (expect-eq !>('20 min with traffic') !>((drive-line:orr 1.200 `1.140 '')))
    ::  late by the drive past the time to be there; there at the start is on time
    (expect-eq !>(5) !>((late-by:orr now 2.100 (add now ~m30))))
    (expect-eq !>(0) !>((late-by:orr now 1.800 (add now ~m30))))
    ::  learned: nothing under three arrivals, the lower middle, twenty minutes at most
    (expect-eq !>(`@dr`0) !>((learned-extra:orr ~[300 60])))
    (expect-eq !>(~s120) !>((learned-extra:orr ~[300 60 120])))
    (expect-eq !>(~m20) !>((learned-extra:orr ~[3.000 2.000 2.500 9.000])))
    ::  points: millionths, near within about 300 m, across the sign apart
    (expect-eq !>(`(unit [? @ud])`[~ & 89.650.100]) !>((micro:orr '-89.6501')))
    (expect !>((near:orr at ['39.7826' '-89.6518'])))
    (expect !>(!(near:orr at ['39.5682' '-89.5912'])))
    (expect !>(!(near:orr ['0.001' '1.0'] ['-0.003' '1.0'])))
    ::  a place now: near, its phone, its hours that day; open all day says nothing
    (expect-eq !>(`(unit [@t @t @t])`[~ 'Walgreens' '+19049249019' 'Tuesday: 8:00 AM - 9:00 PM']) !>((place-info:orr shop at 2)))
    (expect-eq !>(`(unit [@t @t @t])`[~ 'Walgreens' '+19049249019' 'Sunday: Closed']) !>((place-info:orr shop at 0)))
    (expect-eq !>(`(unit [@t @t @t])`[~ 'Club' '' '']) !>((place-info:orr club at 2)))
    (expect-eq !>(`(unit [@t @t @t])`~) !>((place-info:orr far at 2)))
    ::  the search: encoded twice, near the point, businesses only
    (expect-eq !>('https://api.mapbox.com/search/searchbox/v1/forward?q=Smile%2520Dental%252C%25201%2520Main%2520St&proximity=-89.6501,39.7817&types=poi&limit=1&access_token=tk') !>((searchbox-url:orr 'https://api.mapbox.com' 'tk' 'Smile Dental\0a1 Main St' at)))
    ::  the map: numbered pins, lon before lat, fit to them
    (expect-eq !>('pin-l-1+d9534f(-89.5,39.6),pin-l-2+d9534f(-89.6,39.7)') !>((static-overlay:orr ~[['39.6' '-89.5'] ['39.7' '-89.6']])))
    (expect-eq !>('https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-l-1+d9534f(-89.5,39.6)/auto/600x360@2x?padding=40&access_token=tk') !>((static-url:orr 'https://api.mapbox.com' 'tk' 'pin-l-1+d9534f(-89.5,39.6)')))
  ==
++  test-leave
  =/  mk
    |=  [id=@t kind=@tas name=@t attrs=(list [a=@t v=json by=@t])]
    ^-  loaded:orr
    :+  id  [kind name ~ now ~]
    %+  turn  attrs
    |=  [a=@t v=json by=@t]
    ^-  row:orr
    [(rap 3 id '/' a '/' by (en:json:html v) ~) [id a v now ~ 90 ['t' 'x'] by now | '']]
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  =/  iso  |=(d=@dr `json`s+(en-iso:orr (add now d)))
  =/  multi=(set @t)  (sy ~['participants'])
  ::  the dentist names nobody the ship knows: the calendar's guess
  =/  dentist  (mk 'situation/dentist' %situation 'Dentist' ~[['starts' (iso ~h2) 'calendar'] ['ends' (iso ~h3) 'calendar'] ['location' s+'Smile Dental\0a1 Main St, Riverton' 'calendar'] ['participants' (ref 'person/me') 'calendar']])
  ::  the play date: the owner filed the children and not themselves
  =/  play  (mk 'situation/play' %situation 'Bea play date' ~[['starts' (iso ~h1) 'calendar'] ['location' s+'Alberts Field' 'calendar'] ['participants' (ref 'person/me') 'calendar'] ['participants' (ref 'person/wren') 'owner']])
  ::  the meeting: the owner said they go; a place they named
  =/  meet  (mk 'situation/meet' %situation 'Parent meeting' ~[['starts' (iso ~m90) 'calendar'] ['location' (ref 'place/ballet') 'calendar'] ['attending' s+'yes' 'owner']])
  ::  the practice, a series, next in four hours: out of a three-hour window
  =/  practice  (mk 'activity/practice' %activity 'Practice' ~[['next' (iso ~h4) 'calendar'] ['location' s+'Alberts Field' 'calendar'] ['participants' (ref 'person/me') 'owner']])
  ::  online, all day, closed, and said no to
  =/  call  (mk 'situation/call' %situation 'Call' ~[['starts' (iso ~h1) 'calendar'] ['location' s+'https://zoom.us/j/1' 'calendar']])
  =/  fair  (mk 'situation/fair' %situation 'Fair' ~[['starts' (iso ~h1) 'calendar'] ['ends' (iso ~h30) 'calendar'] ['location' s+'Fairground' 'calendar']])
  =/  over  (mk 'situation/over' %situation 'Over' ~[['starts' (iso ~h1) 'calendar'] ['location' s+'Somewhere' 'calendar'] ['status' s+'closed' 'owner']])
  =/  nope  (mk 'situation/nope' %situation 'Nope' ~[['starts' (iso ~h2) 'calendar'] ['location' s+'Elsewhere' 'calendar'] ['participants' (ref 'person/me') 'calendar'] ['attending' s+'no' 'owner']])
  =/  all=(list loaded:orr)  ~[dentist play meet practice call fair over nope]
  =/  ahead=(list appointment:orr)  (appointments-ahead:orr all multi now ~h3)
  =/  ids=(list @t)  (turn ahead |=(a=appointment:orr id.a))
  =/  dir=json  (jo '{"routes": [{"duration": 1834.7, "distance": 20000}], "code": "Ok"}')
  =/  geo=json  (jo '{"type": "FeatureCollection", "features": [{"geometry": {"type": "Point", "coordinates": [-89.6501, 39.7817]}, "properties": {}}]}')
  ;:  weld
    ::  the verdicts
    (expect-eq !>(%unsure) !>((attends:orr dentist multi now)))
    (expect-eq !>(%no) !>((attends:orr play multi now)))
    (expect-eq !>(%yes) !>((attends:orr meet multi now)))
    (expect-eq !>(%yes) !>((attends:orr practice multi now)))
    (expect-eq !>(%no) !>((attends:orr nope multi now)))
    (expect-eq !>(%no) !>((attends:orr call multi now)))
    ::  what is ahead, soonest first: what the owner does not go to,
    ::  online, all day, closed and beyond the window left out
    (expect-eq !>(`(list @t)`~['situation/meet' 'situation/dentist']) !>(ids))
    (expect-eq !>([`(unit @t)`[~ 'place/ballet'] '']) !>(=/(m (snag 0 ahead) [place.m where.m])))
    (expect-eq !>('Smile Dental\0a1 Main St, Riverton') !>(where:(snag 1 ahead)))
    ::  a series is ahead by its next once the window reaches it
    (expect !>((lien (turn (appointments-ahead:orr all multi now ~h5) |=(a=appointment:orr id.a)) |=(t=@t =('activity/practice' t)))))
    ::  one alert per occurrence
    =/  first=appointment:orr  (snag 0 ahead)
    (expect !>(!=((appt-key:orr first) (appt-key:orr first(starts (add now ~d7))))))
    ::  leave and alert: the start less the drive and the buffer, less the lead
    (expect-eq !>([(sub (add now ~h2) (add ~s1834 ~m5)) (sub (add now ~h2) (add ~s1834 ~m15))]) !>((leave-times:orr (add now ~h2) 1.834 ~m5 ~m10)))
    ::  no telling needed: at the place already, from a close fix of any age
    (expect-eq !>(`(unit @t)`[~ 'already there']) !>((leave-quiet:orr 90 1.500 'position' '12' `(sub now ~h2) now %yes)))
    ::  set off: a close fix minutes old and the drive far shorter
    (expect-eq !>(`(unit @t)`[~ 'on the way already']) !>((leave-quiet:orr 700 1.500 'position' '8.5' `(sub now ~m3) now %yes)))
    ::  a coarse fix is never evidence, near or moving
    (expect-eq !>(`(unit @t)`~) !>((leave-quiet:orr 90 1.500 'position' '2000' `now now %yes)))
    (expect-eq !>(`(unit @t)`~) !>((leave-quiet:orr 700 1.500 'position' '2000' `(sub now ~m3) now %yes)))
    ::  an old fix with the drive shorter is the traffic, not a set-off
    (expect-eq !>(`(unit @t)`~) !>((leave-quiet:orr 700 1.500 'position' '8' `(sub now ~m30) now %yes)))
    ::  a little shorter is not a set-off
    (expect-eq !>(`(unit @t)`~) !>((leave-quiet:orr 1.300 1.500 'position' '8' `(sub now ~m3) now %yes)))
    ::  leaving from home, not the phone's fix, or a fix with no accuracy: no evidence
    (expect-eq !>(`(unit @t)`~) !>((leave-quiet:orr 60 1.500 'home' '8' `now now %yes)))
    (expect-eq !>(`(unit @t)`~) !>((leave-quiet:orr 60 1.500 'position' '' `now now %yes)))
    ::  over two hours away: only for what the owner said they go to
    (expect-eq !>(`(unit @t)`[~ 'over two hours away, and not said to be going']) !>((leave-quiet:orr 8.000 8.000 'home' '' ~ now %unsure)))
    (expect-eq !>(`(unit @t)`~) !>((leave-quiet:orr 8.000 8.000 'home' '' ~ now %yes)))
    (expect-eq !>(`(unit @t)`~) !>((leave-quiet:orr 7.200 7.200 'home' '' ~ now %unsure)))
    ::  addresses and coordinates
    (expect-eq !>('smile dental 1 main st, riverton') !>((addr-key:orr 'Smile  Dental\0a1 Main St,  Riverton ')))
    (expect-eq !>(`(unit [@t @t])`[~ '39.7817' '-89.6501']) !>((geo-of:orr s+'39.7817, -89.6501')))
    (expect-eq !>(`(unit [@t @t])`[~ '39.7817' '-89.6501']) !>((geo-of:orr (jo '{"lat": 39.7817, "lon": -89.6501}'))))
    (expect-eq !>(`(unit [@t @t])`~) !>((geo-of:orr s+'95.1,-89.6')))
    (expect-eq !>(`(unit [@t @t])`~) !>((geo-of:orr s+'home')))
    ::  Mapbox: lon before lat, no geometry, departing when ahead; a permanent lookup
    (expect-eq !>('https://api.mapbox.com/directions/v5/mapbox/driving-traffic?access_token=tk') !>((directions-url:orr 'https://api.mapbox.com' 'tk')))
    (expect-eq !>('coordinates=-89.7,39.7;-89.6501,39.7817&overview=false&steps=false&depart_at=2026-09-18T13:00:00Z') !>((directions-body:orr ['39.7' '-89.7'] ['39.7817' '-89.6501'] `(add now ~h1))))
    (expect-eq !>('coordinates=-89.7,39.7;-89.6501,39.7817&overview=false&steps=false') !>((directions-body:orr ['39.7' '-89.7'] ['39.7817' '-89.6501'] ~)))
    (expect-eq !>('https://api.mapbox.com/search/geocode/v6/batch?permanent=true&access_token=tk') !>((geocode-url:orr 'https://api.mapbox.com' 'tk')))
    ::  the address in the body, its lines one line
    (expect-eq !>((jo '[{"q": "The City Ballet, 100 Main St, Ste #2571, Riverton", "limit": 1}]')) !>((geocode-body:orr 'The City Ballet\0a100 Main St, Ste #2571, Riverton \0a')))
    (expect-eq !>(`(unit [@t @t])`[~ '39.7817' '-89.6501']) !>((geocode-point:orr (jo '{"batch": [{"type": "FeatureCollection", "features": [{"geometry": {"type": "Point", "coordinates": [-89.6501, 39.7817]}}]}]}'))))
    (expect-eq !>(`(unit [@t @t])`~) !>((geocode-point:orr (jo '{"batch": [{"type": "FeatureCollection", "features": []}]}'))))
    (expect-eq !>(`(unit @ud)`[~ 1.834]) !>((route-secs:orr dir)))
    (expect-eq !>(`(unit @ud)`~) !>((route-secs:orr (jo '{"routes": [], "code": "NoRoute"}'))))
    (expect-eq !>(`(unit [@t @t])`[~ '39.7817' '-89.6501']) !>((geocode-point:orr geo)))
    (expect-eq !>(`(unit [@t @t])`~) !>((geocode-point:orr (jo '{"features": []}'))))
    ::  the brief's lines: the sure ones say so, the unsure ones ask, a no is left out
    (expect-eq !>(`(list @t)`~['13:30  Parent meeting: I\'ll say when to leave' '14:00  Dentist (Smile Dental): going? Reply "not me: Dentist" if not']) !>((brief-leaving:orr (turn ahead |=(a=appointment:orr [a '' ''])) 'UTC')))
    ::  a stop with its pin on the map and that day's hours (version 73)
    (expect-eq !>(`(list @t)`~['[1] 13:30  Parent meeting (Tuesday: 9:00 AM - 5:00 PM): I\'ll say when to leave']) !>((brief-leaving:orr (scag 1 (turn ahead |=(a=appointment:orr [a '1' 'Tuesday: 9:00 AM - 5:00 PM']))) 'UTC')))
  ==
++  test-trips
  =/  mk
    |=  [id=@t kind=@tas name=@t attrs=(list [a=@t v=json by=@t])]
    ^-  loaded:orr
    :+  id  [kind name ~ now ~]
    %+  turn  attrs
    |=  [a=@t v=json by=@t]
    ^-  row:orr
    [(rap 3 id '/' a '/' by (en:json:html v) ~) [id a v now ~ 90 ['t' 'x'] by now | '']]
  =/  ref  |=(b=@t `json`(pairs:enjs:format ~[['ref' s+b]]))
  =/  iso  |=(d=@dr `json`s+(en-iso:orr (add now d)))
  =/  multi=(set @t)  (sy ~['participants'])
  =/  where  ['location' s+'Lakeside Pool' 'calendar']
  ::  swimming today: Lena drops off, the owner picks up; 4 to 6
  =/  sail  (mk 'situation/sail' %situation 'Sail' ~[['starts' (iso ~h1) 'calendar'] ['ends' (iso ~h3) 'calendar'] where ['drop-off' (ref 'person/lena') 'owner'] ['pick-up' (ref 'person/me') 'owner']])
  ::  the owner does both legs
  =/  both  (mk 'situation/both' %situation 'Both' ~[['starts' (iso ~h1) 'calendar'] ['ends' (iso ~h2) 'calendar'] where ['drop-off' (ref 'person/me') 'owner'] ['pick-up' (ref 'person/me') 'owner']])
  ::  Lena does both, though the calendar lists the owner: no trip
  =/  hers  (mk 'situation/hers' %situation 'Hers' ~[['starts' (iso ~h1) 'calendar'] ['ends' (iso ~h2) 'calendar'] where ['participants' (ref 'person/me') 'calendar'] ['drop-off' (ref 'person/lena') 'owner'] ['pick-up' (ref 'person/lena') 'owner']])
  ::  a pick-up with no end known: left out
  =/  open-end  (mk 'situation/open' %situation 'Open' ~[['starts' (iso ~h1) 'calendar'] where ['pick-up' (ref 'person/me') 'owner']])
  ::  a series: the end is the calendar's next row's until, though
  ::  reconcile's later row for the same occurrence, a day's until, wins
  =/  series=loaded:orr
    :+  'activity/swim'  [%activity 'Swim' ~ now ~]
    :~  ['activity/swim/next' ['activity/swim' 'next' s+(en-iso:orr (add now ~h1)) (sub now ~h1) `(add now ~h3) 100 ['calendar' 'E9'] 'calendar' now | '']]
        ['activity/swim/rnext' ['activity/swim' 'next' s+(en-iso:orr (add now ~h1)) now `(add now ~d1) 90 ['reconcile' 'times/x'] 'reconcile' now | '']]
        ['activity/swim/loc' ['activity/swim' 'location' s+'Lakeside Pool' now ~ 100 ['calendar' 'E9'] 'calendar' now | '']]
        ['activity/swim/pick' ['activity/swim' 'pick-up' (ref 'person/me') now ~ 100 ['owner' 'x'] 'owner' now | '']]
    ==
  =/  ahead  |=(ls=(list loaded:orr) (appointments-ahead:orr ls multi now ~h4))
  =/  legs  |=(as=(list appointment:orr) (turn as |=(a=appointment:orr [id.a leg.a starts.a])))
  ;:  weld
    (expect-eq !>(`(list [@t leg:orr @da])`~[['situation/sail' %pick (add now ~h3)]]) !>((legs (ahead ~[sail]))))
    (expect-eq !>(`(list [@t leg:orr @da])`~[['situation/both' %drop (add now ~h1)] ['situation/both' %pick (add now ~h2)]]) !>((legs (ahead ~[both]))))
    (expect-eq !>(`(list [@t leg:orr @da])`~) !>((legs (ahead ~[hers]))))
    (expect-eq !>(`(list [@t leg:orr @da])`~) !>((legs (ahead ~[open-end]))))
    (expect-eq !>(`(list [@t leg:orr @da])`~[['activity/swim' %pick (add now ~h3)]]) !>((legs (ahead ~[series]))))
    ::  a drop-off and a pick-up of one occurrence are two alerts
    =/  bs=(list appointment:orr)  (ahead ~[both])
    (expect !>(!=((appt-key:orr (snag 0 bs)) (appt-key:orr (snag 1 bs)))))
    ::  the brief says which leg
    (expect-eq !>(`(list @t)`~['13:00  Drop off: Both (Lakeside Pool): I\'ll say when to leave' '14:00  Pick up: Both (Lakeside Pool): I\'ll say when to leave']) !>((brief-leaving:orr (turn (ahead ~[both]) |=(a=appointment:orr [a '' ''])) 'UTC')))
  ==
++  test-del-key
  =/  o=json  (jo '{"a": 1, "parked": "x"}')
  ;:  weld
    (expect-eq !>((jo '{"a": 1}')) !>((del-key:orr o 'parked')))
    (expect-eq !>(o) !>((del-key:orr o 'nope')))
    (expect-eq !>(`json`s+'t') !>((del-key:orr s+'t' 'a')))
  ==
++  test-mail-threads
  =/  segs=(list @ta)  ~[(scot %uv 0v1) (scot %uv 0v2) (scot %uv 0v3)]
  =/  many=(list @uv)  (turn (gulf 1 250) |=(i=@ud `@uv`i))
  =/  big=(list @ta)  (turn many |=(t=@uv ^-(@ta (scot %uv t))))
  ;:  weld
    ::  the index's order, only threads the tree holds
    (expect-eq !>((sy ~[(scot %uv 0v2) (scot %uv 0v1)])) !>((mail-threads:orr `~[0v2 0v9 0v1] segs)))
    ::  the most recent two hundred, by the index
    (expect-eq !>(200) !>(~(wyt in (mail-threads:orr `many big))))
    (expect !>((~(has in (mail-threads:orr `many big)) (scot %uv 0v1))))
    (expect !>(!(~(has in (mail-threads:orr `many big)) (scot %uv `@uv`201))))
    ::  no index: two hundred in the tree's order
    (expect-eq !>(3) !>(~(wyt in (mail-threads:orr ~ segs))))
    (expect-eq !>(200) !>(~(wyt in (mail-threads:orr ~ big))))
  ==
++  test-export-import
  =/  o1=obs:orr
    ['person/me' 'location' s+'Home' now ~ 100 ['user' 'u1'] 'owner' now | '']
  =/  o2=obs:orr
    ['person/me' 'location' s+'Old' (sub now ~h1) ~ 80 ['ship' '~zod/x'] '~zod' (sub now ~h1) & 'wrong']
  =/  me=loaded:orr
    ['person/me' [%person 'Me' (sy ~['me' 'I']) now `~zod] ~[['o1' o1] ['o2' o2]]]
  =/  pal=loaded:orr
    ['person/pal' [%person 'Pal' ~ now `~wyl] ~]
  =/  act=action:orr
    [%task 'Call shop' [%o ~] (sy ~['person/me']) ~ 'owner' now %approved '' ~[[now %approved 'owner']]]
  =/  chat=json  (jo '{"enabled": true, "people": {"~zod": "person/me", "~nec": "person/nec"}}')
  =/  b=bundle:orr
    :*  %1
        ~zod
        now
        version:orr
        ~[me pal]
        ~[['a1' act]]
        (malt `(list [@ta json])`~[[%'chat.json' chat] [%'shares.json' (jo '{"person/pal": {}}')] [%'rhythm.json' (jo '{"wake": "07:00"}')]])
        (malt `(list [@ta (map @ta json)])`~[[%briefs (malt `(list [@ta json])`~[[%'2026-12-09' (jo '{"text": "hi"}')]])] [%bogus (malt `(list [@ta json])`~[[%x [%o ~]]])]])
        (malt `(list [@ta (map @ta json)])`~[[%telegram (malt `(list [@ta json])`~[[%'2026-12-09' [%a ~]]])]])
        (malt `(list [@ta (map @ta json)])`~[[%visits (malt `(list [@ta json])`~[[%'2026-12-09' [%a ~]]])]])
        (jo '[{"op": "observe"}]')
    ==
  =/  raw=@  (jam-bundle:orr b)
  =/  cued=(each bundle:orr @t)  (cue-bundle:orr raw)
  =/  rw=bundle:orr  (rewrite-bundle:orr b ~wyl now)
  =/  me-rw=(unit loaded:orr)  (loaded-of:orr bodies.rw 'person/me')
  =/  pal-rw=(unit loaded:orr)  (loaded-of:orr bodies.rw 'person/pal')
  =/  chat-rw=json  (fall (~(get by docs.rw) %'chat.json') [%o ~])
  =/  no-me=bundle:orr  (rewrite-bundle:orr b(bodies ~[pal]) ~wyl now)
  =/  tok=@t  (bundle-confirm:orr b ~wyl 1 0)
  =/  sum=json  (en-bundle-summary:orr b 1 0 tok)
  ;:  weld
    ::  routes are owner-only
    (expect-eq !>(`[%get-export %own]) !>((route-of:orr 'GET' /api/export)))
    (expect-eq !>(`[%post-import %own]) !>((route-of:orr 'POST' /api/import)))
    ::  import-request-refusal enforces octet-stream, non-empty body, same-origin
    (expect-eq !>(~) !>((import-request-refusal:orr `[4 'abcd'] 'application/octet-stream' 'same-origin' &)))
    (expect-eq !>(`[415 'content-type: application/octet-stream required']) !>((import-request-refusal:orr `[4 'abcd'] 'application/json' '' &)))
    (expect-eq !>(`[400 'empty body']) !>((import-request-refusal:orr ~ 'application/octet-stream' '' &)))
    (expect-eq !>(`[403 'a request from another site is refused']) !>((import-request-refusal:orr `[4 'abcd'] 'application/octet-stream' 'cross-site' &)))
    ::  jam/cue round-trips losslessly, including retracted rows and exact stamps
    (expect-eq !>([%& b]) !>(cued))
    ::  invalid jam or wrong noun shape is refused cleanly
    =/  bad-shape=(each bundle:orr @t)  (cue-bundle:orr (jam [%not-a-bundle 123]))
    =/  bad-jam=(each bundle:orr @t)  (cue-bundle:orr 123.456.789)
    =/  bad-id=(each bundle:orr @t)  (validate-bundle:orr b(bodies ~[['bad-id' body.me ~]]))
    =/  dup-id=(each bundle:orr @t)  (validate-bundle:orr b(bodies ~[me me]))
    ;:  weld
      (expect !>(?=(%| -.bad-shape)))
      (expect !>(?=(%| -.bad-jam)))
      ::  bad body id and duplicate body are refused
      (expect !>(?=(%| -.bad-id)))
      (expect !>(?=(%| -.dup-id)))
    ==
    ::  rewrite-bundle rewrites person/me ship to target ship and clears conflicting ship on other bodies
    (expect-eq !>(`~wyl) !>(?~(me-rw ~ ship.body.u.me-rw)))
    (expect-eq !>(~) !>(?~(pal-rw `~zod ship.body.u.pal-rw)))
    ::  rewrite-bundle strips non-allowlisted docs (shares.json) and dirs (%bogus)
    (expect !>(!(~(has by docs.rw) %'shares.json')))
    (expect !>((~(has by docs.rw) %'rhythm.json')))
    (expect !>(!(~(has by dirs.rw) %bogus)))
    (expect !>((~(has by dirs.rw) %briefs)))
    ::  rewrite-bundle adds target ship to chat.json people when old ship mapped to person/me
    (expect-eq !>('person/me') !>((gs:orr (gj:orr chat-rw 'people') '~wyl')))
    (expect-eq !>('person/me') !>((gs:orr (gj:orr chat-rw 'people') '~zod')))
    ::  rewrite-bundle synthesizes person/me when absent from bundle
    (expect !>(?=(^ (loaded-of:orr bodies.no-me 'person/me'))))
    ::  confirm token changes when target counts or ship change
    (expect !>(!=(tok (bundle-confirm:orr b ~wyl 2 0))))
    (expect !>(!=(tok (bundle-confirm:orr b ~nec 1 0))))
    ::  summary reports exact counts
    (expect-eq !>('~zod') !>((gs:orr sum 'from_ship')))
    (expect-eq !>(`2) !>((gn:orr sum 'bodies')))
    (expect-eq !>(`2) !>((gn:orr sum 'observations')))
    (expect-eq !>(`1) !>((gn:orr sum 'actions')))
    (expect-eq !>(tok) !>((gs:orr sum 'confirm')))
  ==
::  the brief's news section (version 163): a feed to headlines, the
::  model's picks to lines, and nothing from the feed that can pose as a
::  checklist box
++  test-news
  =/  now=@da  ~2027.1.1..12.00.00
  =/  item
    |=  [at=@t url=@t title=@t body=@t]
    ^-  json
    (pairs:enjs:format ~[['date_published' s+at] ['url' s+url] ['title' s+title] ['content_text' s+body]])
  =/  feed-of  |=(l=(list json) ^-(json (pairs:enjs:format ~[['items' a+l]])))
  =/  new=@t  '2027-01-01T03:00:14.000Z'
  =/  feed=json
    %-  feed-of
    :~  (item new 'https://a.test/1' 'MAIN WIRE (03:00 UTC): Alpha (+1)' 'GOLD $1\0a\0a1. Alpha ships\0aWords about it.\0a\0a2. Bravo [T1] [x]\0aMore words.')
        (item new 'https://a.test/2' 'EDITOR WIRE: Charlie signs order' 'EDITOR WIRE | 2027-01-01\0a\0aCharlie signs order\0a\0aWords.')
        (item new 'https://a.test/3' 'MAIN WIRE (02:00 UTC): again' '1. ALPHA SHIPS\0aAgain.')
        (item '2026-12-30T03:00:14.000Z' 'https://a.test/4' 'Old story' '')
        (item new 'https://a.test/5' 'DAILY WIRE: the day' '1. Echo digest')
        (item '' 'https://a.test/6' 'No date' '')
        (item new '' 'No url' '')
        (item new 'http://a.test/7' 'Plain http' '')
        (item new 'https://a.test/8 [T1]' 'Url with a box' '')
        s+'not an item'
        (item new 'https://a.test/9' '[ ]' '')
    ==
  =/  got=(list news-item:orr)  (news-items:orr feed now)
  =/  two=(list news-item:orr)  ~[['Alpha' 'https://a.test/1'] ['Bravo' 'https://a.test/2']]
  =/  many=(list news-item:orr)
    (turn (gulf 1 20) |=(n=@ud ['Story' 'https://a.test/s']))
  =/  picks=@t
    (rap 3 '{"picks":[' (join-cords:orr ',' (turn (gulf 1 20) |=(n=@ud (rap 3 '{"n":' (crip (a-co:co n)) '}' ~)))) ']}' ~)
  =/  lines=(list @t)  ~['Security' '- Bravo  https://a.test/2']
  =/  text=@t  (news-append:orr 'brief' lines)
  =/  once=@t  (replace-active-work:orr text '## Active Work\0a- one')
  =/  again=@t  (replace-active-work:orr once '## Active Work\0a- two')
  ;:  weld
    (expect-eq !>(`(list @t)`~['Alpha ships' 'Bravo T1 x' 'Charlie signs order']) !>((turn got |=(i=news-item:orr title.i))))
    (expect-eq !>(`(list @t)`~['https://a.test/1' 'https://a.test/1' 'https://a.test/2']) !>((turn got |=(i=news-item:orr url.i))))
    (expect-eq !>(`(list news-item:orr)`~) !>((news-items:orr (jo '{"items": "no"}') now)))
    (expect-eq !>(`(list news-item:orr)`~) !>((news-items:orr ~ now)))
    (expect-eq !>('Topics: chips\0a\0a1. Alpha\0a2. Bravo') !>((news-user:orr 'chips' two)))
    %+  expect-eq
      !>(`(unit (list @t))`[~ ~['Security' '- Bravo  https://a.test/2' '- Alpha  https://a.test/1']])
    !>((news-lines:orr '{"picks":[{"n":2,"group":"[Security]"},{"n":9,"group":"x"},{"n":"1"},{"n":0},{"n":2,"group":"y"},{"n":1,"group":"Security"}]}' two))
    (expect-eq !>(`(unit (list @t))`[~ ~['Other' '- Alpha  https://a.test/1']]) !>((news-lines:orr 'Here: {"picks":[{"n":1}]}' two)))
    (expect-eq !>(`(unit (list @t))`[~ ~]) !>((news-lines:orr '{"picks":[]}' two)))
    (expect-eq !>(`(unit (list @t))`~) !>((news-lines:orr 'sorry, no' two)))
    (expect-eq !>(`(unit (list @t))`~) !>((news-lines:orr '{"other": 1}' two)))
    ::  eight at most, under the one group
    (expect-eq !>(9) !>((lent (need (news-lines:orr picks many)))))
    (expect-eq !>('brief') !>((news-append:orr 'brief' ~)))
    (expect-eq !>('brief\0a\0a## News\0aSecurity\0a- Bravo  https://a.test/2') !>(text))
    ::  the Active Work refresh leaves the news where it was
    (expect-eq !>(`(list @t)`~['brief' '' '## News' 'Security' '- Bravo  https://a.test/2' '' '## Active Work' '- two']) !>((lines-preserve:orr again)))
  ==
--
