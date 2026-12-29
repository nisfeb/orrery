::  Unit tests for /lib/orrery: names, time, ids and the decoders.
::
::    Every case a client can send, plus the cases only a broken client
::    sends. A decoder never crashes: "answers the field that failed" is
::    the behaviour under test.
::
/+  *test, orr=orrery
|%
++  jo  |=(t=@t ^-(json (need (de:json:html t))))
++  t0  ~2026.9.16..22.05.00
::  ==  names
::
++  test-ok-kind
  ;:  weld
    (expect !>((ok-kind:orr 'person')))
    (expect !>(!(ok-kind:orr 'Person')))
    (expect !>(!(ok-kind:orr '9lives')))
    (expect !>(!(ok-kind:orr '')))
    (expect !>(!(ok-kind:orr 'a-very-long-kind-name-over-24')))
    ::  the first letter and the last are letters too
    (expect !>((ok-kind:orr 'activity')))
    (expect !>((ok-kind:orr 'zone')))
    ::  the cap as a pair: exactly max-kind accepted, one more refused
    (expect !>((ok-kind:orr (crip (reap 24 'k')))))
    (expect !>(!(ok-kind:orr (crip (reap 25 'k')))))
  ==
++  test-ok-slug
  ;:  weld
    (expect !>((ok-slug:orr '2026-09-16-breakdown')))
    (expect !>((ok-slug:orr 'me')))
    (expect !>(!(ok-slug:orr '-x')))
    (expect !>(!(ok-slug:orr 'John')))
    (expect !>((ok-slug:orr 'oz-trip')))
    (expect !>((ok-slug:orr (crip (reap 64 's')))))
    (expect !>(!(ok-slug:orr (crip (reap 65 's')))))
  ==
++  test-parse-bid
  ;:  weld
    (expect-eq !>(`(unit [@tas @ta])`[~ %person %sarah]) !>((parse-bid:orr 'person/sarah')))
    (expect-eq !>(`(unit [@tas @ta])`~) !>((parse-bid:orr 'sarah')))
    (expect-eq !>(`(unit [@tas @ta])`~) !>((parse-bid:orr 'Person/Sarah')))
  ==
::  ==  time
::
++  test-iso-roundtrip
  =/  s=@t  '2026-09-16T22:05:00Z'
  ;:  weld
    (expect-eq !>(`(unit @da)`[~ t0]) !>((de-iso:orr s)))
    (expect-eq !>(s) !>((en-iso:orr t0)))
    (expect-eq !>(`(unit @da)`[~ t0]) !>((de-iso:orr '2026-09-16T22:05:00.250Z')))
    (expect-eq !>(`(unit @da)`~) !>((de-iso:orr '2026-09-16 22:05:00')))
    (expect-eq !>(`(unit @da)`~) !>((de-iso:orr '2026-13-01T00:00:00Z')))
    (expect-eq !>(`(unit @da)`~) !>((de-iso:orr '2026-09-16T22:05:00+02:00')))
    ::  a day the month does not have rolls over in +year: refuse it
    (expect-eq !>(`(unit @da)`~) !>((de-iso:orr '2026-02-30T00:00:00Z')))
    (expect-eq !>(`(unit @da)`[~ ~2026.2.28]) !>((de-iso:orr '2026-02-28T00:00:00Z')))
    (expect-eq !>('1970-01-01T00:00:00Z') !>((en-iso:orr ~1970.1.1)))
  ==
::  the day arithmetic writes what +yore wrote: leap days, the century
::  rules, the ends of months and of days, four years of days and a
::  day of times; and the times either side of it go through +yore
++  test-en-iso-fast
  =/  cases=(list @da)
    :~  ~1970.1.1  ~1970.1.1..00.00.01  ~1999.12.31..23.59.59  ~2000.1.1
        ~2000.2.29..12.00.00  ~2000.3.1  ~2001.2.28..23.59.59  ~2004.2.29
        ~2024.12.31..23.59.59  ~2025.1.1  ~2026.9.16..22.05.00  ~2100.2.28
        ~2100.3.1  ~2400.2.29  ~9999.12.31..23.59.59  ~1969.12.31..23.59.59
        ~1600.1.1  ~10000.1.1
    ==
  =/  days=(list @da)  (turn (gulf 0 1.500) |=(n=@ud (add ~2023.1.1 (mul n ~d1))))
  =/  times=(list @da)  (turn (gulf 0 200) |=(n=@ud (add ~2026.3.8 (mul n (add ~m7 ~s13)))))
  ;:  weld
    (expect-eq !>((turn cases en-iso-yore:orr)) !>((turn cases en-iso:orr)))
    (expect-eq !>((turn days en-iso-yore:orr)) !>((turn days en-iso:orr)))
    (expect-eq !>((turn times en-iso-yore:orr)) !>((turn times en-iso:orr)))
    (expect-eq !>('2026-09-16T22:05:00Z') !>((en-iso:orr (add t0 (div ~s1 3)))))
  ==
++  test-unix-secs
  ;:  weld
    (expect-eq !>(`@ud`1.789.596.300) !>((unix-secs:orr t0)))
    (expect-eq !>(`@ud`0) !>((unix-secs:orr ~1969.12.31)))
  ==
::  ==  ids
::
++  o1
  ^-  obs:orr
  ['thing/subaru' 'location' s+'Route 9' t0 ~ 90 ['talon-dm' 'm1'] 'talon/triage' t0 | '']
++  test-obs-id-shape
  =/  id=tape  (trip (obs-id:orr o1))
  ;:  weld
    (expect-eq !>("1789596300-") !>((scag 11 id)))
    (expect-eq !>(19) !>((lent id)))
  ==
++  test-obs-id-ignores-by-and-seen
  =/  base=obs:orr  o1
  =/  o2=obs:orr  base(by 'claude-code', seen (add t0 ~h1))
  =/  o3=obs:orr  base(value s+'Route 10')
  ;:  weld
    (expect-eq !>((obs-id:orr o1)) !>((obs-id:orr o2)))
    (expect !>(!=((obs-id:orr o1) (obs-id:orr o3))))
  ==
++  test-act-id-shape
  =/  a=action:orr
    [%task 'Call the shop' ~ (sy ~['thing/subaru']) ~ 'mcp' t0 %proposed '' ~]
  (expect-eq !>(19) !>((lent (trip (act-id:orr a)))))
::  ==  decoders
::
++  test-de-body-ok
  =/  got
    %+  de-body:orr
      (jo '{"id":"place/johns-machine-shop","name":"John\'s Machine Shop","aliases":["John\'s","the shop"]}')
    t0
  ?.  ?=(%& -.got)  (expect !>(|))
  ;:  weld
    (expect-eq !>('place/johns-machine-shop') !>(id.p.got))
    (expect-eq !>(%place) !>(kind.body.p.got))
    (expect-eq !>('John\'s Machine Shop') !>(name.body.p.got))
    (expect-eq !>(`(set @t)`(sy ~['John\'s' 'the shop'])) !>(aliases.body.p.got))
    (expect-eq !>(t0) !>(created.body.p.got))
    (expect-eq !>(`(unit @p)`~) !>(ship.body.p.got))
  ==
++  test-de-body-refusals
  =/  bad
    |=  t=@t
    ^-  @t
    =/  got  (de-body:orr (jo t) t0)
    ?:(?=(%| -.got) p.got 'accepted')
  ;:  weld
    (expect-eq !>('id: expected <kind>/<slug>, lowercase, digits and hyphens') !>((bad '{"id":"Sarah"}')))
    (expect-eq !>('aliases: every alias is a string') !>((bad '{"id":"person/sarah","aliases":[1]}')))
    (expect-eq !>('aliases: each 1 to 100 bytes') !>((bad '{"id":"person/sarah","aliases":[""]}')))
  ==
++  test-de-obs-ok
  =/  got
    %^  de-obs:orr
      (jo '{"subject":"thing/subaru","attr":"location","value":{"ref":"place/johns-machine-shop"},"at":"2026-09-17T02:10:00Z","conf":85,"source":{"kind":"talon-dm","id":"m3"}}')
    t0  'http'
  ?.  ?=(%& -.got)  (expect !>(|))
  ;:  weld
    (expect-eq !>('thing/subaru') !>(subject.p.got))
    (expect-eq !>('location') !>(attr.p.got))
    (expect-eq !>(`json`(jo '{"ref":"place/johns-machine-shop"}')) !>(value.p.got))
    (expect-eq !>(~2026.9.17..2.10.00) !>(at.p.got))
    (expect-eq !>(`(unit @da)`~) !>(until.p.got))
    (expect-eq !>(85) !>(conf.p.got))
    (expect-eq !>(`source:orr`['talon-dm' 'm3']) !>(source.p.got))
    (expect-eq !>('http') !>(by.p.got))
    (expect-eq !>(t0) !>(seen.p.got))
    (expect-eq !>(|) !>(retracted.p.got))
  ==
++  test-de-obs-defaults
  =/  got
    %^  de-obs:orr
      (jo '{"subject":"person/me","attr":"status","value":null,"source":{"kind":"user","id":""}}')
    t0  'http'
  ?.  ?=(%& -.got)  (expect !>(|))
  ;:  weld
    (expect-eq !>(t0) !>(at.p.got))
    (expect-eq !>(100) !>(conf.p.got))
    (expect-eq !>(`json`~) !>(value.p.got))
  ==
++  test-de-obs-refusals
  =/  bad
    |=  t=@t
    ^-  @t
    =/  got  (de-obs:orr (jo t) t0 'http')
    ?:(?=(%| -.got) p.got 'accepted')
  ;:  weld
    (expect-eq !>('subject: expected <kind>/<slug>') !>((bad '{"subject":"subaru","attr":"a","value":1,"source":{"kind":"user"}}')))
    (expect-eq !>('attr: lowercase, digits and hyphens, at most 48 bytes') !>((bad '{"subject":"thing/subaru","attr":"Location","value":1,"source":{"kind":"user"}}')))
    (expect-eq !>('value: required') !>((bad '{"subject":"thing/subaru","attr":"location","source":{"kind":"user"}}')))
    (expect-eq !>('value: a string, number, boolean, null or object, at most 2000 bytes') !>((bad '{"subject":"thing/subaru","attr":"location","value":[1],"source":{"kind":"user"}}')))
    (expect-eq !>('value.ref: expected <kind>/<slug>') !>((bad '{"subject":"thing/subaru","attr":"location","value":{"ref":"nowhere"},"source":{"kind":"user"}}')))
    (expect-eq !>('at: expected an ISO 8601 UTC time such as 2026-09-16T22:05:00Z') !>((bad '{"subject":"thing/subaru","attr":"location","value":1,"at":"yesterday","source":{"kind":"user"}}')))
    (expect-eq !>('conf: 0 to 100') !>((bad '{"subject":"thing/subaru","attr":"location","value":1,"conf":101,"source":{"kind":"user"}}')))
    (expect-eq !>('conf: 0 to 100') !>((bad '{"subject":"thing/subaru","attr":"location","value":1,"conf":-5,"source":{"kind":"user"}}')))
    (expect-eq !>('conf: 0 to 100') !>((bad '{"subject":"thing/subaru","attr":"location","value":1,"conf":"high","source":{"kind":"user"}}')))
    (expect-eq !>('source.kind: required') !>((bad '{"subject":"thing/subaru","attr":"location","value":1}')))
    (expect-eq !>('until: must be after at') !>((bad '{"subject":"thing/subaru","attr":"location","value":1,"at":"2026-09-16T22:05:00Z","until":"2026-09-16T22:05:00Z","source":{"kind":"user"}}')))
    (expect-eq !>('until: must be after at') !>((bad '{"subject":"thing/subaru","attr":"location","value":1,"at":"2026-09-16T22:05:00Z","until":"2026-09-16T21:00:00Z","source":{"kind":"user"}}')))
  ==
::  a fact stated with no source, through the MCP tool, a key or the
::  owner's own request, is the user's, its id who wrote it, and decodes;
::  a source named stands, and one with an id but no kind keeps the id
::
++  test-fill-obs-source
  =/  bare=json  (jo '{"subject":"thing/subaru","attr":"location","value":"the shop"}')
  =/  f=json  (fill-obs:orr bare t0 'mcp')
  =/  k=json  (fill-obs-as:orr bare t0 'talon')
  =/  named=json  (jo '{"subject":"thing/subaru","attr":"location","value":1,"source":{"kind":"chat","id":"m1"}}')
  =/  idonly=json  (jo '{"subject":"thing/subaru","attr":"location","value":1,"source":{"id":"m9"}}')
  =/  df  (de-obs:orr f t0 'mcp')
  =/  dk  (de-obs:orr k t0 'talon')
  ;:  weld
    (expect-eq !>((jo '{"kind":"user","id":"mcp"}')) !>((gj:orr f 'source')))
    (expect-eq !>((jo '{"kind":"user","id":"talon"}')) !>((gj:orr k 'source')))
    (expect !>(?=(%& -.df)))
    (expect !>(?=(%& -.dk)))
    (expect-eq !>((jo '{"kind":"chat","id":"m1"}')) !>((gj:orr (fill-obs:orr named t0 'mcp') 'source')))
    (expect-eq !>((jo '{"kind":"user","id":"m9"}')) !>((gj:orr (fill-obs:orr idonly t0 'mcp') 'source')))
  ==
::  the calendar's zone is taken for home only when none is set and the
::  ship can render it
::
++  test-cal-zone-seed
  ;:  weld
    (expect-eq !>(`(unit @t)``'America/New_York') !>((cal-zone-seed:orr '' (jo '{"zone":"America/New_York","events":[]}'))))
    (expect-eq !>(`(unit @t)`~) !>((cal-zone-seed:orr 'Europe/Madrid' (jo '{"zone":"America/New_York"}'))))
    (expect-eq !>(`(unit @t)`~) !>((cal-zone-seed:orr '' (jo '{"zone":null}'))))
    (expect-eq !>(`(unit @t)`~) !>((cal-zone-seed:orr '' (jo '{"zone":"Mars/Olympus"}'))))
  ==
++  test-de-action-ok
  =/  got
    %^  de-action:orr
      (jo '{"kind":"task","title":"Call John\'s Machine Shop about the Subaru","about":["thing/subaru","place/johns-machine-shop"],"due":"2026-09-17T13:00:00Z","proposed":"2026-09-17T03:00:00Z"}')
    t0  'mcp'
  ?.  ?=(%& -.got)  (expect !>(|))
  ;:  weld
    (expect-eq !>(%task) !>(kind.p.got))
    (expect-eq !>(`(set @t)`(sy ~['thing/subaru' 'place/johns-machine-shop'])) !>(about.p.got))
    (expect-eq !>(`(unit @da)`[~ ~2026.9.17..13.00.00]) !>(due.p.got))
    (expect-eq !>(~2026.9.17..3.00.00) !>(proposed.p.got))
    (expect-eq !>(%proposed) !>(status.p.got))
    (expect-eq !>('mcp') !>(by.p.got))
    (expect-eq !>(`json`~) !>(payload.p.got))
    (expect-eq !>(`(list step:orr)`~[[~2026.9.17..3.00.00 %proposed 'mcp']]) !>(history.p.got))
  ==
++  test-de-action-refusals
  =/  bad
    |=  t=@t
    ^-  @t
    =/  got  (de-action:orr (jo t) t0 'mcp')
    ?:(?=(%| -.got) p.got 'accepted')
  ;:  weld
    (expect-eq !>('title: 1 to 200 bytes') !>((bad '{"kind":"task"}')))
    (expect-eq !>('kind: lowercase, digits and hyphens, at most 24 bytes') !>((bad '{"kind":"Task","title":"x"}')))
    (expect-eq !>('about: expected <kind>/<slug> entries') !>((bad '{"kind":"task","title":"x","about":["subaru"]}')))
    (expect-eq !>('payload: an object, or absent') !>((bad '{"kind":"task","title":"x","payload":"notes"}')))
  ==
++  test-fill-defaults
  =/  j=json  (fill-obs:orr (jo '{"subject":"person/me","attr":"status","value":1}') t0 'http')
  =/  k=json  (fill-act:orr (jo '{"kind":"task","title":"x","by":"user"}') t0 'http')
  =/  by-of
    |=  j=json
    ^-  @t
    (gs:orr j 'by')
  =/  long=@t  (big 65)
  =/  kept=json
    %^  fill-act:orr
      (pairs:enjs:format ~[['kind' s+'task'] ['title' s+'x'] ['by' s+long]])
    t0  'http'
  ;:  weld
    (expect-eq !>('2026-09-16T22:05:00Z') !>((gs:orr j 'at')))
    (expect-eq !>('http') !>((gs:orr j 'by')))
    (expect-eq !>('keep') !>((gs:orr (fill-obs:orr (jo '{"at":"keep"}') t0 'http') 'at')))
    (expect-eq !>('2026-09-16T22:05:00Z') !>((gs:orr k 'proposed')))
    (expect-eq !>('user') !>((gs:orr k 'by')))
    (expect-eq !>('http') !>((by-of (fill-obs:orr (jo '{"subject":"person/me","attr":"status","value":1,"by":""}') t0 'http'))))
    (expect-eq !>('http') !>((by-of (fill-obs:orr (jo '{"subject":"person/me","attr":"status","value":1,"by":5}') t0 'http'))))
    (expect-eq !>('http') !>((by-of (fill-act:orr (jo '{"kind":"task","title":"x","by":""}') t0 'http'))))
    (expect-eq !>('http') !>((by-of (fill-act:orr (jo '{"kind":"task","title":"x","by":5}') t0 'http'))))
    (expect-eq !>(long) !>((by-of kept)))
  ==
++  test-prep-observe
  =/  got
    %^  prep-observe:orr
      (jo '{"bodies":[{"id":"place/home"},{"id":"bad"}],"observations":[{"subject":"person/me","attr":"home","value":{"ref":"place/home"},"source":{"kind":"user"}}]}')
    t0  'http'
  ;:  weld
    (expect-eq !>(2) !>((lent bodies.got)))
    (expect-eq !>(1) !>((lent obs.got)))
    (expect !>(?=([%& *] (snag 0 bodies.got))))
    (expect !>(?=([%| *] (snag 1 bodies.got))))
    (expect !>(?=([%& *] (snag 0 obs.got))))
  ==
::  ==  readers and merge
::
++  test-readers
  =/  b=body:orr  [%person 'Sarah' (sy ~['Sarah']) t0 ~]
  ;:  weld
    (expect-eq !>(`(unit body:orr)`[~ b]) !>((read-body:orr [%2 b])))
    (expect-eq !>(`(unit body:orr)`~) !>((read-body:orr [%3 'nope'])))
    (expect-eq !>(`(unit obs:orr)`[~ o1]) !>((read-obs:orr [%1 o1])))
    (expect-eq !>(`(unit obs:orr)`~) !>((read-obs:orr 'garbage')))
  ==
++  test-merge-body
  =/  old=body:orr  [%person 'Sarah' (sy ~['Sarah']) t0 ~]
  =/  new=body:orr  [%person '' (sy ~['wife']) (add t0 ~d1) ~]
  =/  got=body:orr  (merge-body:orr old new)
  ;:  weld
    (expect-eq !>('Sarah') !>(name.got))
    (expect-eq !>(`(set @t)`(sy ~['Sarah' 'wife'])) !>(aliases.got))
    (expect-eq !>(t0) !>(created.got))
    (expect-eq !>('Sarah B') !>(name:(merge-body:orr old new(name 'Sarah B'))))
    (expect-eq !>(`(unit @p)`[~ ~sampel-palnet]) !>(ship:(merge-body:orr old new(ship `~sampel-palnet))))
    (expect-eq !>(`(unit @p)`[~ ~sampel-palnet]) !>(ship:(merge-body:orr old(ship `~sampel-palnet) new)))
    (expect-eq !>('sarah') !>((fresh-name:orr %sarah '')))
    (expect-eq !>('Sarah') !>((fresh-name:orr %sarah 'Sarah')))
  ==
::  ==  the fold
::
++  r  |=([id=@ta o=obs:orr] ^-(row:orr [id o]))
++  mk
  |=  [attr=@t v=json at=@da]
  ^-  obs:orr
  ['thing/subaru' attr v at ~ 90 ['user' ''] 'user' at | '']
::  event time wins over arrival time: a tow receipt that arrives late
::  and speaks of an earlier moment cannot overwrite the present
++  test-fold-latest-at-wins
  =/  a  (r 'a' (mk 'location' s+'Route 9' t0))
  =/  b  (r 'b' (mk 'location' s+'shop' (add t0 ~h4)))
  =/  c  (r 'c' (mk 'location' s+'tow truck' (add t0 ~h1)))
  =.  seen.obs.c  (add t0 ~h6)
  =/  w  (fold:orr ~[a b c] ~ (add t0 ~d1))
  =/  loc=(list row:orr)  (fall (~(get by w) 'location') ~)
  ;:  weld
    (expect-eq !>(1) !>((lent loc)))
    (expect-eq !>('b') !>(?~(loc '' id.i.loc)))
  ==
++  test-fold-as-of
  =/  a  (r 'a' (mk 'location' s+'Route 9' t0))
  =/  b  (r 'b' (mk 'location' s+'shop' (add t0 ~h4)))
  =/  w  (fold:orr ~[a b] ~ (add t0 ~h1))
  =/  loc=(list row:orr)  (fall (~(get by w) 'location') ~)
  (expect-eq !>('a') !>(?~(loc '' id.i.loc)))
++  test-fold-until-expires
  =/  o=obs:orr  (mk 'status' s+'stranded' t0)
  =.  until.o  `(add t0 ~h4)
  ;:  weld
    (expect-eq !>(1) !>(~(wyt by (fold:orr ~[(r 'a' o)] ~ (add t0 ~h1)))))
    (expect-eq !>(0) !>(~(wyt by (fold:orr ~[(r 'a' o)] ~ (add t0 ~h5)))))
  ==
::  compaction keeps the row a retracted winner falls back to
++  test-fallback-ids
  =/  a  (r 'a' (mk 'location' s+'Route 9' t0))
  =/  b  (r 'b' (mk 'location' s+'tow truck' (add t0 ~h1)))
  =/  c  (r 'c' (mk 'location' s+'shop' (add t0 ~h4)))
  (expect-eq !>((sy `(list @ta)`~['b'])) !>((fallback-ids:orr ~[a b c] ~ (add t0 ~d1))))
::  a null value wins its slot and clears it; a retracted row is ignored
++  test-fold-retracted-and-null
  =/  a  (r 'a' (mk 'status' s+'stranded' t0))
  =/  b  (r 'b' (mk 'status' ~ (add t0 ~h4)))
  =/  c  (r 'c' (mk 'status' s+'home' (add t0 ~h5)))
  =.  retracted.obs.c  &
  =/  w  (fold:orr ~[a b c] ~ (add t0 ~d1))
  =/  st=(list row:orr)  (fall (~(get by w) 'status') ~)
  ;:  weld
    (expect-eq !>('b') !>(?~(st '' id.i.st)))
    (expect-eq !>(`json`~) !>(?~(st `json`~ value.obs.i.st)))
  ==
::  the current view (version 119): pruned rows fold as every row does,
::  at the time they were pruned and after, and +timed reads the same
::  past a cleared winner
++  test-current-rows
  =/  multi=(set @t)  (sy ~['participants'])
  =/  until  |=([o=obs:orr u=@da] o(until `u))
  =/  gone   |=(o=obs:orr o(retracted &))
  =/  rows=(list row:orr)
    :~  (r 'a' (mk 'location' s+'Route 9' t0))
        (r 'b' (mk 'location' s+'shop' (add t0 ~h4)))
        (r 'c' (until (mk 'location' s+'tow truck' (add t0 ~h2)) (add t0 ~h30)))
        (r 'd' (until (mk 'status' s+'stranded' (add t0 ~h5)) (add t0 ~d3)))
        (r 'e' (mk 'status' s+'ok' t0))
        (r 'f' (gone (mk 'mood' s+'fine' (add t0 ~h1))))
        (r 'g' (mk 'mood' s+'tired' (add t0 ~d2)))
        (r 'h' (until (mk 'note' s+'gone soon' t0) (add t0 ~h10)))
        (r 'i' (mk 'participants' (jo '{"ref":"person/me"}') t0))
        (r 'j' (mk 'participants' (jo '{"ref":"person/me"}') (add t0 ~h3)))
        (r 'k' (mk 'participants' (jo '{"ref":"person/sarah"}') (add t0 ~h1)))
        (r 'l' (mk 'participants' ~ (add t0 ~h2)))
        (r 'm' (mk 'ends' s+'2026-09-20T10:00:00Z' t0))
        (r 'n' (mk 'ends' ~ (add t0 ~h6)))
    ==
  =/  built=@da  (add t0 ~d1)
  =/  cur=(list row:orr)  (current-rows:orr rows multi built)
  =/  body=body:orr  [%thing 'Subaru' ~ t0 ~]
  =/  same
    |=  when=@da
    =/  wa  (fold:orr rows multi when)
    =/  wc  (fold:orr cur multi when)
    ;:  weld
      (expect-eq !>(wa) !>(wc))
      (expect-eq !>((timed:orr ['thing/subaru' body rows] wa 'ends')) !>((timed:orr ['thing/subaru' body cur] wc 'ends')))
    ==
  ;:  weld
    (expect-eq !>(`(list @ta)`~['b' 'd' 'e' 'g' 'j' 'k' 'm' 'n']) !>((turn cur |=(x=row:orr id.x))))
    (same built)
    (same (add built ~d3))
    (same (add built ~d30))
  ==
++  test-fold-multi
  =/  multi=(set @t)  (sy ~['participants'])
  =/  a  (r 'a' (mk 'participants' (jo '{"ref":"person/me"}') t0))
  =/  b  (r 'b' (mk 'participants' (jo '{"ref":"person/sarah"}') (add t0 ~m1)))
  =/  c  (r 'c' (mk 'participants' (jo '{"ref":"person/me"}') (add t0 ~m2)))
  =/  w  (fold:orr ~[a b c] multi (add t0 ~d1))
  =/  ps=(list row:orr)  (fall (~(get by w) 'participants') ~)
  ;:  weld
    (expect-eq !>(2) !>((lent ps)))
    (expect !>((lien ps |=(x=row:orr =('c' id.x)))))
    (expect !>(!(lien ps |=(x=row:orr =('a' id.x)))))
  ==
++  test-status-and-timeline
  =/  a  (r 'a' (mk 'location' s+'Route 9' t0))
  =/  b  (r 'b' (mk 'location' s+'shop' (add t0 ~h4)))
  =/  c  (r 'c' (mk 'status' s+'stranded' t0))
  =.  until.obs.c  `(add t0 ~h2)
  =/  d  (r 'd' (mk 'mood' s+'grim' t0))
  =.  retracted.obs.d  &
  =/  when  (add t0 ~d1)
  ::  e speaks of a moment after when: future, and it never wins the fold
  =/  e  (r 'e' (mk 'location' s+'garage' (add when ~d1)))
  =/  w  (fold:orr ~[a b c d e] ~ when)
  =/  tl  (timeline:orr ~[a b c d e] w when)
  =/  st
    |=  id=@ta
    ^-  @tas
    =/  f  (skim tl |=(x=[r=row:orr status=@tas] =(id id.r.x)))
    ?~(f %none status.i.f)
  ;:  weld
    (expect-eq !>(%superseded) !>((st 'a')))
    (expect-eq !>(%live) !>((st 'b')))
    (expect-eq !>(%expired) !>((st 'c')))
    (expect-eq !>(%retracted) !>((st 'd')))
    (expect-eq !>(%future) !>((st 'e')))
    (expect-eq !>('e') !>(?~(tl '' id.r.i.tl)))
  ==
::  ==  involved and resolve
::
++  test-involved
  =/  multi=(set @t)  (sy ~['participants'])
  =/  sit-open
    %-  fold:orr
    :+  ~[(r 'a' (mk 'participants' (jo '{"ref":"person/sarah"}') t0)) (r 'b' (mk 'status' s+'open' t0))]
      multi
    (add t0 ~d1)
  =/  sit-closed
    %-  fold:orr
    :+  ~[(r 'c' (mk 'participants' (jo '{"ref":"person/sarah"}') t0)) (r 'd' (mk 'status' s+'closed' t0))]
      multi
    (add t0 ~d1)
  =/  sits=(list [id=bid:orr winners=(map @t (list row:orr))])
    ~[['situation/one' sit-open] ['situation/two' sit-closed]]
  ;:  weld
    (expect-eq !>(`(list bid:orr)`~['situation/one']) !>((involved:orr 'person/sarah' sits)))
    (expect-eq !>(`(list bid:orr)`~) !>((involved:orr 'person/me' sits)))
  ==
::  +none, +wn: a body with nothing folded, and one whose winners hold
::  an attribute with the given values, the shape resolve takes
::
++  none  *(map @t (list row:orr))
++  wn
  |=  [attr=@t vs=(list @t)]
  ^-  (map @t (list row:orr))
  %-  ~(gas by *(map @t (list row:orr)))
  ~[[attr (turn vs |=(v=@t ^-(row:orr (r 'x' (mk attr s+v t0)))))]]
::  +marks: each hit as its body and how it matched
::
++  marks
  |=  hits=(list [id=bid:orr =body:orr match=@tas])
  ^-  (list [id=bid:orr match=@tas])
  (turn hits |=(h=[id=bid:orr =body:orr match=@tas] ^-([id=bid:orr match=@tas] [id.h match.h])))
++  test-resolve
  =/  bodies=(list [id=bid:orr =body:orr winners=(map @t (list row:orr))])
    :~  ['person/sarah' [%person 'Sarah' (sy ~['wife']) t0 `~sampel-palnet] none]
        ['place/johns-machine-shop' [%place 'John\'s Machine Shop' (sy ~['John\'s' 'the shop']) t0 ~] none]
        ['thing/subaru' [%thing 'The Subaru' (sy ~['the car']) t0 ~] none]
    ==
  =/  ids
    |=  q=@t
    ^-  (list bid:orr)
    (turn (resolve:orr q bodies) |=(h=[id=bid:orr =body:orr match=@tas] id.h))
  ;:  weld
    (expect-eq !>(`(list bid:orr)`~['person/sarah']) !>((ids 'sarah')))
    (expect-eq !>(`(list bid:orr)`~['person/sarah']) !>((ids 'WIFE')))
    (expect-eq !>(`(list bid:orr)`~['place/johns-machine-shop']) !>((ids 'john\'s')))
    (expect-eq !>(`(list bid:orr)`~['thing/subaru']) !>((ids 'the c')))
    (expect-eq !>(`(list bid:orr)`~['person/sarah']) !>((ids '~sampel-palnet')))
    (expect-eq !>(`(list bid:orr)`~) !>((ids 'zzz')))
    (expect-eq !>(`(list bid:orr)`~) !>((ids '')))
  ==
::  an address or a number is an identity: a query equal to one is an
::  exact hit, whether the attribute is single or multi valued
::
++  test-resolve-identity
  =/  bodies=(list [id=bid:orr =body:orr winners=(map @t (list row:orr))])
    :~  ['person/alice' [%person 'Alice' ~ t0 ~] (wn 'email' ~['Alice.Baker@example.com'])]
        ['person/bo' [%person 'Bo' ~ t0 ~] (wn 'phone' ~['+1 555 0100' '+1 555 0199'])]
        ['person/cy' [%person 'Cy' ~ t0 ~] none]
    ==
  =/  hits  |=(q=@t ^-((list [id=bid:orr match=@tas]) (marks (resolve:orr q bodies))))
  ;:  weld
    (expect-eq !>(`(list [id=bid:orr match=@tas])`~[['person/alice' %exact]]) !>((hits 'ALICE.baker@example.com')))
    (expect-eq !>(`(list [id=bid:orr match=@tas])`~[['person/bo' %exact]]) !>((hits '+1 555 0100')))
    (expect-eq !>(`(list [id=bid:orr match=@tas])`~[['person/bo' %exact]]) !>((hits '+1 555 0199')))
    (expect-eq !>(`(list [id=bid:orr match=@tas])`~) !>((hits 'nobody@example.com')))
  ==
::  a token hit: every word of the shorter side is in the longer, in
::  either direction; a near miss is no hit; exact, then token, then
::  prefix
::
++  test-resolve-tokens
  =/  bodies=(list [id=bid:orr =body:orr winners=(map @t (list row:orr))])
    :~  ['person/alice' [%person 'Alice' ~ t0 ~] none]
        ['org/alice-baker' [%org 'Alice Baker' ~ t0 ~] none]
        ['person/andrew' [%person 'Alicia Baker' ~ t0 ~] none]
        ['person/alicesson' [%person 'Alicesson' ~ t0 ~] none]
    ==
  =/  hits  |=(q=@t ^-((list [id=bid:orr match=@tas]) (marks (resolve:orr q bodies))))
  =/  one=(list [id=bid:orr match=@tas])
    ~[['person/alice' %exact] ['org/alice-baker' %token] ['person/alicesson' %prefix]]
  =/  two=(list [id=bid:orr match=@tas])
    ~[['org/alice-baker' %exact] ['person/alice' %token]]
  ;:  weld
    (expect-eq !>(one) !>((hits 'alice')))
    (expect-eq !>(two) !>((hits 'Alice Baker')))
    (expect-eq !>(`(list [id=bid:orr match=@tas])`~) !>((hits 'baker alicias')))
  ==
::  ==  merge: the pure parts
::
::  +resubject keeps everything but the subject and the id
::
++  test-resubject
  =/  o=obs:orr  (mk 'status' s+'open' t0)
  =/  old=row:orr  (r (obs-id:orr o) o)
  =/  new=row:orr  (resubject:orr old 'person/sarah')
  ;:  weld
    (expect-eq !>('person/sarah') !>(subject.obs.new))
    (expect-eq !>((obs-id:orr obs.new)) !>(id.new))
    (expect !>(!=(id.old id.new)))
    (expect-eq !>(obs.old(subject 'person/sarah')) !>(obs.new))
  ==
::  +absorb unions the aliases and takes from's name as one more, and
::  keeps into's name, ship and created
::
++  test-absorb
  =/  into=body:orr  [%person 'Alice' (sy ~['Andy']) t0 `~sampel-palnet]
  =/  gone=body:orr  [%org 'Alice Baker' (sy ~['AE']) (add t0 ~d1) ~]
  =/  got=body:orr  (absorb:orr into gone)
  ;:  weld
    (expect-eq !>('Alice') !>(name.got))
    (expect-eq !>(`(unit @p)`[~ ~sampel-palnet]) !>(ship.got))
    (expect-eq !>(t0) !>(created.got))
    (expect-eq !>((sy `(list @t)`~['Andy' 'AE' 'Alice Baker'])) !>(aliases.got))
    ::  into with no ship keeps from's
    (expect-eq !>(`(unit @p)`[~ ~zod]) !>(ship:(absorb:orr into(ship ~) gone(ship `~zod))))
  ==
::  +move-rows carries a sphere's facts but not its twin, and a person's
::  twin goes along
::
++  test-move-rows-twin
  =/  row-of
    |=  [who=@t attr=@t]
    ^-  row:orr
    =/  o=obs:orr  [who attr s+'x' t0 ~ 100 ['ship' '~zod'] '~zod' t0 | '']
    [(obs-id:orr o) o]
  =/  count
    |=  [from=@t into=@t]
    (lent (move-rows:orr ~[(row-of from 'twin') (row-of from 'summary')] ~ into))
  ;:  weld
    (expect-eq !>(1) !>((count 'sphere/a' 'sphere/b')))
    (expect-eq !>(2) !>((count 'person/a' 'person/b')))
  ==
::  ==  actions, policy, encoders
::
++  test-action-rules
  =/  auto  (auto-of:orr starter-policy:orr)
  ;:  weld
    (expect !>((transition-ok:orr %proposed %approved)))
    (expect !>((transition-ok:orr %approved %done)))
    (expect !>(!(transition-ok:orr %proposed %done)))
    (expect !>(!(transition-ok:orr %done %approved)))
    (expect-eq !>(%approved) !>((initial-status:orr %task auto)))
    (expect-eq !>(%proposed) !>((initial-status:orr %message auto)))
    (expect-eq !>(365) !>((retention-of:orr starter-policy:orr)))
    (expect-eq !>('proposed') !>((push-mode-of:orr starter-policy:orr)))
    (expect !>((~(has in (multi-of:orr starter-schema:orr)) 'participants')))
  ==
::  +held: an action with a status and the history that led to it
::
++  held
  |=  [status=@tas history=(list step:orr)]
  ^-  action:orr
  [%message 'tell sarah' ~ ~ ~ 'mcp' t0 status '' history]
++  test-claim-transitions
  =/  open=action:orr  (held %claimed ~[[t0 %proposed 'mcp'] [(add t0 ~m1) %claimed 'exec-a']])
  =/  shut=action:orr  (held %done ~[[t0 %proposed 'mcp'] [(add t0 ~m1) %claimed 'exec-a'] [(add t0 ~m2) %done 'exec-a']])
  ;:  weld
    (expect !>((transition-ok:orr %approved %claimed)))
    (expect !>((transition-ok:orr %claimed %done)))
    (expect !>((transition-ok:orr %claimed %failed)))
    (expect !>((transition-ok:orr %claimed %dismissed)))
    (expect !>((transition-ok:orr %claimed %claimed)))
    (expect !>(!(transition-ok:orr %claimed %approved)))
    (expect !>(!(transition-ok:orr %proposed %claimed)))
    (expect !>(!(transition-ok:orr %done %claimed)))
    (expect !>((is-open:orr open)))
    (expect !>(!(is-open:orr shut)))
  ==
++  test-claimant
  =/  twice=action:orr
    %+  held  %claimed
    :~  [t0 %proposed 'mcp']
        [(add t0 ~s1) %approved 'user']
        [(add t0 ~m1) %claimed 'exec-a']
        [(add t0 ~m20) %claimed 'exec-b']
    ==
  =/  never=action:orr  (held %approved ~[[t0 %proposed 'mcp'] [(add t0 ~s1) %approved 'user']])
  ;:  weld
    (expect-eq !>('exec-b') !>((claimant:orr twice)))
    (expect-eq !>(`@da`(add t0 ~m20)) !>((claimed-at:orr twice)))
    (expect-eq !>('') !>((claimant:orr never)))
    (expect-eq !>(t0) !>((claimed-at:orr never)))
  ==
++  test-move-refusal
  =/  at=@da  (add t0 ~m1)
  =/  soon=@da  (add at ~m1)
  =/  late=@da  (add at ~m11)
  =/  mine=action:orr  (held %claimed ~[[t0 %proposed 'mcp'] [at %claimed 'exec-a']])
  ;:  weld
    (expect-eq !>(`(unit @t)`[~ 'claimed by exec-a']) !>((move-refusal:orr mine %claimed 'exec-b' soon)))
    (expect-eq !>(`(unit @t)`~) !>((move-refusal:orr mine %claimed 'exec-b' late)))
    (expect-eq !>(`(unit @t)`[~ 'claimed by exec-a']) !>((move-refusal:orr mine %done 'user' soon)))
    (expect-eq !>(`(unit @t)`[~ 'claimed by exec-a']) !>((move-refusal:orr mine %failed 'exec-b' soon)))
    (expect-eq !>(`(unit @t)`~) !>((move-refusal:orr mine %done 'exec-a' soon)))
    (expect-eq !>(`(unit @t)`~) !>((move-refusal:orr mine %dismissed 'user' soon)))
    (expect-eq !>(`(unit @t)`[~ 'claimed by exec-a']) !>((move-refusal:orr mine %claimed 'exec-b' t0)))
    (expect-eq !>(`(unit @t)`[~ 'cannot go from claimed to approved']) !>((move-refusal:orr mine %approved 'user' soon)))
    (expect-eq !>(`(unit @t)`~) !>((move-refusal:orr (held %approved ~[[t0 %proposed 'mcp']]) %claimed 'exec-a' soon)))
    ::  once the lease is out, anyone may close a claim left unfinished (version 86)
    (expect-eq !>(`(unit @t)`~) !>((move-refusal:orr mine %done 'user' late)))
    (expect-eq !>(`(unit @t)`~) !>((move-refusal:orr mine %failed 'exec-b' late)))
    ::  co-owner ships share owner claim ownership
    =/  own-held=action:orr  (held %claimed ~[[t0 %claimed 'owner/~nec']])
    ;:  weld
      (expect-eq !>(`(unit @t)`~) !>((move-refusal:orr own-held %done 'owner' soon)))
      (expect-eq !>(`(unit @t)`~) !>((move-refusal:orr own-held %failed 'owner/~bud' soon)))
      (expect-eq !>(`(unit @t)`[~ 'claimed by owner/~nec']) !>((move-refusal:orr own-held %claimed 'owner' soon)))
      (expect-eq !>(`(unit @t)`[~ 'claimed by owner/~nec']) !>((move-refusal:orr own-held %done 'exec-b' soon)))
    ==
    ::  a stale claim is the ship's own, its lease out
    =/  ships=action:orr  (held %claimed ~[[t0 %proposed 'mcp'] [at %claimed 'ship']])
    (expect-eq !>([| & |]) !>([(stale-claim:orr ships soon) (stale-claim:orr ships late) (stale-claim:orr mine late)]))
  ==
++  test-encoders-roundtrip
  =/  j=json  (en-obs:orr (r 'x' o1) %live)
  =/  back  (de-obs:orr j t0 'http')
  ?.  ?=(%& -.back)  (expect !>(|))
  ;:  weld
    (expect-eq !>(subject:o1) !>(subject.p.back))
    (expect-eq !>(value:o1) !>(value.p.back))
    (expect-eq !>(at:o1) !>(at.p.back))
    (expect-eq !>('live') !>((gs:orr j 'status')))
    (expect-eq !>('Sarah') !>((gs:orr (en-body:orr 'person/sarah' [%person 'Sarah' ~ t0 ~]) 'name')))
  ==
::  ==  amendments: ship, history, push modes, the ring
::
++  test-de-body-ship
  =/  got  (de-body:orr (jo '{"id":"person/sarah","ship":"~sampel-palnet"}') t0)
  =/  bad  (de-body:orr (jo '{"id":"person/sarah","ship":"sarah"}') t0)
  ;:  weld
    (expect-eq !>(`(unit @p)`[~ ~sampel-palnet]) !>(?:(?=(%& -.got) ship.body.p.got ~)))
    (expect-eq !>('ship: expected an @p such as ~sampel-palnet') !>(?:(?=(%| -.bad) p.bad 'accepted')))
  ==
++  test-de-obs-self-ref
  =/  got  (de-obs:orr (jo '{"subject":"thing/subaru","attr":"location","value":{"ref":"thing/subaru"},"source":{"kind":"user"}}') t0 'http')
  (expect-eq !>('value.ref: a body cannot refer to itself') !>(?:(?=(%| -.got) p.got 'accepted')))
++  test-transition
  =/  a=action:orr  [%task 'x' ~ ~ ~ 'mcp' t0 %proposed '' ~[[t0 %proposed 'mcp']]]
  =/  b=action:orr  (transition:orr a %approved 'policy' '' (add t0 ~s1))
  =/  c=action:orr  (transition:orr b %done 'user' 'called them' (add t0 ~h1))
  ;:  weld
    (expect-eq !>(%approved) !>(status.b))
    (expect-eq !>(2) !>((lent history.b)))
    (expect-eq !>(`step:orr`[(add t0 ~h1) %done 'user']) !>((rear history.c)))
    (expect-eq !>('called them') !>(note.c))
    (expect-eq !>(3) !>((lent history.c)))
  ==
++  test-push-modes
  ;:  weld
    (expect-eq !>('none') !>((push-mode-of:orr (jo '{"push":"none"}'))))
    (expect !>((should-push:orr 'all' %approved)))
    (expect !>((should-push:orr 'proposed' %proposed)))
    (expect !>(!(should-push:orr 'proposed' %approved)))
    (expect !>(!(should-push:orr 'none' %proposed)))
    (expect !>((should-push:orr 'bogus' %proposed)))
    (expect !>(!(should-push:orr 'bogus' %approved)))
  ==
++  test-ring
  =/  one=json  (ring:orr [%a ~] (jo '{"n":1}') 2)
  =/  two=json  (ring:orr one (jo '{"n":2}') 2)
  =/  three=json  (ring:orr two (jo '{"n":3}') 2)
  =/  fresh=json  (ring:orr [%o ~] (jo '{"n":9}') 5)
  ;:  weld
    (expect-eq !>(1) !>((lent ?:(?=([%a *] one) p.one ~))))
    (expect-eq !>(2) !>((lent ?:(?=([%a *] three) p.three ~))))
    (expect-eq !>(`json`(jo '{"n":2}')) !>(?:(?=([%a *] three) (snag 0 p.three) ~)))
    (expect-eq !>(1) !>((lent ?:(?=([%a *] fresh) p.fresh ~))))
  ==
::  ==  the final review: caps, the seen tie-break, an id and an order
::
::  +big: a string of n bytes, for the over-cap cases
::
++  big  |=(n=@ud ^-(@t `@t`(fil 3 n 'a')))
++  test-caps-refused
  =/  bad-body
    |=  j=json
    ^-  @t
    =/  got  (de-body:orr j t0)
    ?:(?=(%| -.got) p.got 'accepted')
  =/  bad-obs
    |=  j=json
    ^-  @t
    =/  got  (de-obs:orr j t0 'http')
    ?:(?=(%| -.got) p.got 'accepted')
  =/  bad-act
    |=  j=json
    ^-  @t
    =/  got  (de-action:orr j t0 'mcp')
    ?:(?=(%| -.got) p.got 'accepted')
  =/  body-with
    |=  [k=@t v=json]
    ^-  json
    (pairs:enjs:format ~[['id' s+'person/x'] [k v]])
  =/  obs-with
    |=  [k=@t v=json]
    ^-  json
    %-  pairs:enjs:format
    :~  ['subject' s+'thing/subaru']
        ['attr' s+'location']
        ['value' s+'Route 9']
        ['source' (pairs:enjs:format ~[['kind' s+'user'] ['id' s+'m1']])]
        [k v]
    ==
  =/  act-with
    |=  [k=@t v=json]
    ^-  json
    (pairs:enjs:format ~[['kind' s+'task'] ['title' s+'x'] [k v]])
  ;:  weld
    (expect-eq !>('name: over 200 bytes') !>((bad-body (body-with 'name' s+(big 201)))))
    (expect-eq !>('aliases: over 32') !>((bad-body (body-with 'aliases' a+(reap 33 `json`s+'x')))))
    (expect-eq !>('aliases: each 1 to 100 bytes') !>((bad-body (body-with 'aliases' a+~[`json`s+(big 101)]))))
    (expect-eq !>('value: a string, number, boolean, null or object, at most 2000 bytes') !>((bad-obs (obs-with 'value' s+(big 2.001)))))
    (expect-eq !>('source.id: over 200 bytes') !>((bad-obs (obs-with 'source' (pairs:enjs:format ~[['kind' s+'user'] ['id' s+(big 201)]])))))
    (expect-eq !>('by: over 64 bytes') !>((bad-obs (obs-with 'by' s+(big 65)))))
    ::  each cap as a pair: exactly the cap is accepted
    (expect-eq !>('accepted') !>((bad-obs (obs-with 'source' (pairs:enjs:format ~[['kind' s+'user'] ['id' s+(big 200)]])))))
    (expect-eq !>('accepted') !>((bad-obs (obs-with 'by' s+(big 64)))))
    (expect-eq !>('title: 1 to 200 bytes') !>((bad-act (act-with 'title' s+(big 201)))))
    (expect-eq !>('payload: over 4000 bytes') !>((bad-act (act-with 'payload' (pairs:enjs:format ~[['x' s+(big 4.001)]])))))
    (expect-eq !>('about: over 20') !>((bad-act (act-with 'about' a+(reap 21 `json`s+'thing/subaru')))))
  ==
::  two rows claim the same moment: the one the ship saw later wins,
::  whichever order the fold reaches them in
::
++  test-fold-seen-tie-break
  =/  a  (r 'a' (mk 'location' s+'Route 9' t0))
  =/  b  (r 'b' (mk 'location' s+'shop' t0))
  =.  seen.obs.b  (add t0 ~h1)
  =/  won
    |=  rows=(list row:orr)
    ^-  @t
    =/  loc=(list row:orr)  (fall (~(get by (fold:orr rows ~ (add t0 ~d1))) 'location') ~)
    ?~(loc '' id.i.loc)
  ;:  weld
    (expect-eq !>('b') !>((won ~[a b])))
    (expect-eq !>('b') !>((won ~[b a])))
  ==
::  the request fiber hashes a proposal, the writer hashes the same
::  proposal with the policy's approval on it: one id
::
++  test-act-id-survives-transition
  =/  got
    %^  de-action:orr
      (jo '{"kind":"task","title":"Call the shop","by":"http","proposed":"2026-09-16T22:05:00Z"}')
    t0  'http'
  ?.  ?=(%& -.got)  (expect !>(|))
  =/  a=action:orr  p.got
  =/  b=action:orr  (transition:orr a %approved 'policy' '' (add t0 ~s1))
  ;:  weld
    (expect-eq !>((act-id:orr a)) !>((act-id:orr b)))
  ==
::  an exact hit outranks a prefix hit on another body
::
++  test-resolve-exact-before-prefix
  =/  bodies=(list [id=bid:orr =body:orr winners=(map @t (list row:orr))])
    :~  ['person/sammy' [%person 'Sammy' ~ t0 ~] none]
        ['person/sam' [%person 'Sam' ~ t0 ~] none]
    ==
  =/  hits  (resolve:orr 'sam' bodies)
  ;:  weld
    (expect-eq !>(`(list bid:orr)`~['person/sam' 'person/sammy']) !>((turn hits |=(h=[id=bid:orr =body:orr match=@tas] id.h))))
    (expect-eq !>(`(list @tas)`~[%exact %prefix]) !>((turn hits |=(h=[id=bid:orr =body:orr match=@tas] match.h))))
  ==
++  test-readers-lift
  =/  old-body  [%1 [%person 'Sarah' (sy ~['Sarah']) t0]]
  =/  old-act   [%1 [%task 'x' ~ ~ ~ 'mcp' t0 %approved '']]
  ;:  weld
    (expect-eq !>(`(unit body:orr)`[~ [%person 'Sarah' (sy ~['Sarah']) t0 ~]]) !>((read-body:orr old-body)))
    (expect-eq !>(`(unit (list step:orr))`[~ ~[[t0 %approved 'mcp']]]) !>((bind (read-action:orr old-act) |=(a=action:orr history.a))))
  ==
::  ==  sharing
::
++  test-share-helpers
  ;:  weld
    (expect-eq !>('~wex/person/sarah') !>((share-key:orr ~wex 'person/sarah')))
    (expect-eq !>('person/me') !>((mirror-target:orr ~feb ~wex `~feb 'person/sarah')))
    (expect-eq !>('person/sarah') !>((mirror-target:orr ~feb ~wex `~wex 'person/sarah')))
    (expect-eq !>('person/sarah') !>((mirror-target:orr ~feb ~wex ~ 'person/sarah')))
    (expect-eq !>('person/wex') !>((mirror-target:orr ~feb ~wex `~wex 'person/me')))
    (expect-eq !>('person/wex') !>((mirror-target:orr ~feb ~wex ~ 'person/me')))
    (expect-eq !>('person/ricsul-bilwyt') !>((mirror-target:orr ~feb ~ricsul-bilwyt `~ricsul-bilwyt 'person/me')))
    ::  the host's self lands named by its ship, not "me"
    (expect-eq !>('~wex') !>((landed-name:orr ~wex 'person/me' 'me')))
    (expect-eq !>('Sarah') !>((landed-name:orr ~wex 'person/sarah' 'Sarah')))
    (expect-eq !>('orrery-person.sarah') !>((group-name:orr %person %sarah)))
    ::  a dot cannot appear in a kind or a slug, so no two bodies share
    ::  a group name
    (expect-eq !>('orrery-per-son.me') !>((group-name:orr %per-son %me)))
    (expect-eq !>('orrery-per.son-me') !>((group-name:orr %per %son-me)))
  ==
::  the /orrery/ groups come from the two share records alone: a body's
::  ships may peek its directory, a sphere's ships its feed; roads are
::  relative to our root and end in a slash. No ship, no group
++  test-share-groups
  =/  grp
    |=  [who=(list @t) dir=@t]
    ^-  json
    %-  pairs:enjs:format
    :~  ['members' a+(turn who |=(s=@t s+s))]
        ['make' a+~]
        ['poke' a+~]
        ['peek' a+~[s+dir]]
    ==
  =/  shares=json
    (jo '{"person/sarah":{"~zod":"read","~nec":"edit","nobody":"read"},"situation/trip":{"~bus":"read"},"event/empty":{},"bad id":{"~zod":"read"}}')
  =/  sh=json
    (jo '{"sphere/work":{"~nec":"edit"},"person/sarah":{"~zod":"read"},"sphere/none":{}}')
  =/  want=json
    %-  pairs:enjs:format
    :~  ['orrery-person.sarah' (grp ~['~nec' '~zod'] '/bodies/person/sarah/')]
        ['orrery-situation.trip' (grp ~['~bus'] '/bodies/situation/trip/')]
        ['orrery-feed.work' (grp ~['~nec'] '/feeds/work/')]
    ==
  ;:  weld
    (expect-eq !>(want) !>((share-groups:orr shares sh)))
    (expect-eq !>(`json`[%o ~]) !>((share-groups:orr [%o ~] [%o ~])))
    (expect-eq !>(`json`[%o ~]) !>((share-groups:orr ~ s+'junk')))
  ==
::  +put-groups lays /public and /orrery/ and keeps every other key; a
::  second lay changes nothing, so nothing is written
++  test-put-groups
  =/  pub=json  (jo '{"make":[],"poke":["/shares.sig"],"peek":[]}')
  =/  other=json  (jo '{"peek":["/x.json"]}')
  =/  shares=json  (jo '{"person/sarah":{"~zod":"read"}}')
  =/  got=json  (put-groups:orr (jo '{"/other":{"peek":["/x.json"]}}') shares [%o ~] [%o ~])
  =/  ent=json  (share-groups:orr shares [%o ~])
  =/  own-p=json  (jo '{"ships":{"~nec":{"pair_id":"p-1","label":"work","added":"2026-12-15T00:00:00Z","base":"/b"}}}')
  =/  own-d=json  (jo '{"primary":"~zod","pair_id":"p-1","base":"/b"}')
  =/  og-p=json  (jo '{"orrery-owners":{"members":["~nec"],"make":[],"poke":["/rpc.sig"],"peek":[]}}')
  =/  og-d=json  (jo '{"orrery-owners":{"members":["~zod"],"make":[],"poke":["/rpc.sig"],"peek":[]}}')
  ;:  weld
    %+  expect-eq
      !>((pairs:enjs:format ~[['/public' pub] ['/other' other] ['/orrery/' ent]]))
    !>(got)
    (expect-eq !>(got) !>((put-groups:orr got shares [%o ~] [%o ~])))
    ::  the last share gone, the key stays, empty
    %+  expect-eq
      !>((pairs:enjs:format ~[['/public' pub] ['/other' other] ['/orrery/' [%o ~]]]))
    !>((put-groups:orr got [%o ~] [%o ~] [%o ~]))
    ::  a file that is not an object starts over
    %+  expect-eq
      !>((pairs:enjs:format ~[['/public' pub] ['/orrery/' [%o ~]]]))
    !>((put-groups:orr s+'junk' ~ ~ ~))
    ::  co-owner usergroup emitted on both primary and delegate
    %+  expect-eq
      !>((pairs:enjs:format ~[['/public' pub] ['/orrery/' og-p]]))
    !>((put-groups:orr [%o ~] [%o ~] [%o ~] own-p))
    %+  expect-eq
      !>((pairs:enjs:format ~[['/public' pub] ['/orrery/' og-d]]))
    !>((put-groups:orr [%o ~] [%o ~] [%o ~] own-d))
  ==
::  a carried observation names the other side's body and carries the
::  sender's grub name; the receiver sets by and source from the ship
::  it heard it from, so a decode on the receiving side reads as the
::  sender's claim
++  test-carry-and-receive
  ::  o1 carries no until, so the row under test sets one: an until that
  ::  does not survive the trip would compare ~ with ~ and prove nothing
  =/  src=obs:orr  o1
  =/  r=row:orr  ['1789596300-abcdef01' src(until `(add t0 ~h2))]
  =/  carried=json  (carry-obs:orr 'person/me' r)
  ::  a sender that plants by and source changes nothing: the receiver
  ::  writes both from the transport it heard the row on
  =/  lies=json
    ?.  ?=([%o *] carried)  carried
    :-  %o
    %-  ~(gas by p.carried)
    :~  ['by' s+'liar']
        ['source' (pairs:enjs:format ~[['kind' s+'talon'] ['id' s+'m9']])]
    ==
  =/  j=json  (receive-obs:orr ~wex lies)
  =/  back  (de-obs:orr j t0 'x')
  ?.  ?=(%& -.back)  (expect !>(|))
  =/  base=obs:orr  o1
  =/  other=obs:orr  base(source ['ship' '~wexx/1'])
  ;:  weld
    (expect-eq !>('person/me') !>(subject.p.back))
    (expect-eq !>('~wex') !>(by.p.back))
    (expect-eq !>(`source:orr`['ship' '~wex/1789596300-abcdef01']) !>(source.p.back))
    (expect-eq !>(value:o1) !>(value.p.back))
    (expect-eq !>(at:o1) !>(at.p.back))
    (expect-eq !>(`(unit @da)`[~ (add t0 ~h2)]) !>(until.p.back))
    (expect-eq !>(90) !>(conf.p.back))
    (expect-eq !>(`json`~) !>((gj:orr carried 'by')))
    (expect-eq !>(`json`~) !>((gj:orr carried 'source')))
    (expect-eq !>(`json`b+|) !>((gj:orr j 'retracted')))
    (expect !>(!(is-local:orr p.back)))
    (expect !>((is-local:orr o1)))
    (expect !>((from-ship:orr p.back ~wex)))
    (expect !>(!(from-ship:orr p.back ~feb)))
    (expect !>(!(from-ship:orr o1 ~wex)))
    (expect !>(!(from-ship:orr other ~wex)))
    ::  a carried value that is not an object comes back untouched
    (expect-eq !>(`json`s+'not an object') !>((receive-obs:orr ~wex s+'not an object')))
  ==
::  ==  scoped client keys
::
++  test-de-scope
  =/  full=json
    %-  pairs:enjs:format
    :~  ['kinds' a+~[s+'person' s+'thing']]
        ['actions' a+~[s+'task']]
        ['write' b+&]
    ==
  =/  got  (de-scope:orr full)
  =/  bad-kind  (de-scope:orr (pairs:enjs:format ~[['kinds' a+~[s+'Person']]]))
  =/  bad-write  (de-scope:orr (pairs:enjs:format ~[['write' s+'yes']]))
  =/  many=json  (pairs:enjs:format ~[['kinds' a+(reap 25 `json`s+'person')]])
  =/  empty  (de-scope:orr [%o ~])
  ::  the sensitive leg: "write" needs write, anything else is "none",
  ::  and the codec round trips
  =/  sens=json
    %-  pairs:enjs:format
    :~  ['kinds' a+~[s+'person']]
        ['write' b+&]
        ['sensitive' s+'write']
    ==
  =/  got-sens  (de-scope:orr sens)
  =/  no-write  (de-scope:orr (pairs:enjs:format ~[['sensitive' s+'write']]))
  =/  odd  (de-scope:orr (pairs:enjs:format ~[['write' b+&] ['sensitive' s+'maybe']]))
  ;:  weld
    (expect !>(?=(%& -.got)))
    (expect-eq !>((sy ~['person' 'thing'])) !>(?:(?=(%& -.got) kinds.p.got ~)))
    (expect-eq !>((sy ~['task'])) !>(?:(?=(%& -.got) actions.p.got ~)))
    (expect-eq !>(&) !>(?:(?=(%& -.got) write.p.got |)))
    (expect-eq !>([%| 'scope.kinds: each a kind name']) !>(bad-kind))
    (expect-eq !>([%| 'scope.write: expected true or false']) !>(bad-write))
    (expect-eq !>([%| 'scope.kinds: over 24']) !>((de-scope:orr many)))
    (expect !>(?=(%& -.empty)))
    (expect-eq !>(|) !>(?:(?=(%& -.empty) write.p.empty &)))
    (expect-eq !>([%| 'scope: expected an object']) !>((de-scope:orr s+'x')))
    (expect !>((kind-in-scope:orr [(sy ~[%person]) ~ | |] %person)))
    (expect !>(!(kind-in-scope:orr [(sy ~[%person]) ~ | |] %place)))
    (expect !>((action-in-scope:orr [~ (sy ~[%task]) & |] %task)))
    (expect !>(!(action-in-scope:orr [~ (sy ~[%task]) & |] %note)))
    (expect-eq !>(&) !>(?:(?=(%& -.got-sens) sensitive.p.got-sens |)))
    (expect-eq !>([%| 'sensitive: write needs write']) !>(no-write))
    (expect-eq !>(|) !>(?:(?=(%& -.odd) sensitive.p.odd &)))
    (expect-eq !>(|) !>(?:(?=(%& -.empty) sensitive.p.empty &)))
    (expect-eq !>(|) !>(?:(?=(%& -.got) sensitive.p.got &)))
    (expect-eq !>(got-sens) !>((de-scope:orr (en-scope:orr [(sy ~[%person]) ~ & &]))))
    (expect-eq !>(empty) !>((de-scope:orr (en-scope:orr [~ ~ | |]))))
  ==
++  test-parse-bearer
  ;:  weld
    (expect-eq !>(`['abc' 'def']) !>((parse-bearer:orr 'Bearer abc.def')))
    (expect-eq !>(`['abc' 'de.f']) !>((parse-bearer:orr 'bearer abc.de.f')))
    (expect-eq !>(~) !>((parse-bearer:orr 'Basic abc.def')))
    (expect-eq !>(~) !>((parse-bearer:orr 'Bearer abcdef')))
    (expect-eq !>(~) !>((parse-bearer:orr 'Bearer abc.')))
    (expect-eq !>(~) !>((parse-bearer:orr 'Bearer .def')))
    (expect-eq !>(~) !>((parse-bearer:orr '')))
    (expect-eq !>(`['abc' 'def']) !>((parse-bearer:orr 'Bearer   abc.def')))
  ==
++  test-secret-and-hash
  =/  eny=@  (shax 'a fixed seed')
  =/  s=@t  (secret-of:orr eny)
  =/  i=@t  (id-of:orr eny)
  =/  n=@ud  (met 3 s)
  ;:  weld
    (expect !>(&((gte n 20) (lte n 24))))
    (expect !>(=(~ (find "." (trip s)))))
    (expect !>(=(~ (find "." (trip i)))))
    (expect !>(&((gte (met 3 i) 6) (lte (met 3 i) 8))))
    (expect-eq !>(6) !>((met 3 (id-of:orr 1))))
    (expect-eq !>('000001') !>((id-of:orr 1)))
    (expect-eq !>(20) !>((met 3 (secret-of:orr 1))))
    (expect !>(!=((hash-token:orr 'salt' s) (hash-token:orr 'pepper' s))))
    (expect !>(!=((hash-token:orr 'salt' s) (hash-token:orr 'salt' 'other'))))
  ==
++  test-client-roundtrip
  =/  sc=scope:orr  [(sy ~[%person]) (sy ~[%task]) & |]
  =/  c=client:orr  ['abc' 'talon' 'talon' sc 'salt' (hash-token:orr 'salt' 'secret') t0 ~ ~ '']
  =/  c2=client:orr  c(used `t0)
  ::  a key made through a co-owner ship keeps that ship (version 162)
  =/  c5=client:orr  c(via '~wep')
  =/  c4=client:orr  c(expires `(add t0 ~d30))
  =/  c3=client:orr  c(scope sc(sensitive &))
  =/  back=(unit client:orr)  (de-client:orr (en-client-row:orr c))
  =/  view=json  (en-client-view:orr c)
  ::  a row stored before version 13 has no sensitive field in its
  ::  scope: it reads as "none", never as a crash
  =/  old=json
    =/  row=json  (en-client-row:orr c)
    ?.  ?=([%o *] row)  row
    =/  sj=json  (gj:orr row 'scope')
    ?.  ?=([%o *] sj)  row
    [%o (~(put by p.row) 'scope' [%o (~(del by p.sj) 'sensitive')])]
  ;:  weld
    (expect-eq !>(`c) !>(back))
    (expect-eq !>(`c2) !>((de-client:orr (en-client-row:orr c2))))
    (expect-eq !>(`c3) !>((de-client:orr (en-client-row:orr c3))))
    (expect-eq !>(`c) !>((de-client:orr old)))
    (expect-eq !>(`json`s+'none') !>((gj:orr (en-scope:orr sc) 'sensitive')))
    (expect-eq !>(`json`s+'write') !>((gj:orr (en-scope:orr sc(sensitive &)) 'sensitive')))
    (expect !>((client-ok:orr c 'secret')))
    (expect !>(!(client-ok:orr c 'wrong')))
    ::  a key may expire (security audit): kept, and dead from then on
    (expect-eq !>(`c4) !>((de-client:orr (en-client-row:orr c4))))
    (expect !>((client-live:orr c (add t0 ~d999))))
    (expect !>((client-live:orr c4 (add t0 ~d29))))
    (expect !>(!(client-live:orr c4 (add t0 ~d30))))
    (expect-eq !>(~) !>((gj:orr view 'hash')))
    (expect-eq !>(~) !>((gj:orr view 'salt')))
    (expect-eq !>(`json`s+'abc') !>((gj:orr view 'id')))
    (expect-eq !>(~) !>((de-client:orr s+'x')))
    (expect-eq !>(`c5) !>((de-client:orr (en-client-row:orr c5))))
    (expect-eq !>(`json`s+'~wep') !>((gj:orr (en-client-view:orr c5) 'via')))
  ==
::  keys through a co-owner (version 162): the ship a forwarded owner
::  request came from, none for the owner on the ship itself, and the
::  key routes are no longer refused on a co-owner
++  test-key-via
  ;:  weld
    (expect-eq !>('~wep') !>((via-of:orr [& 'owner/~wep' ~])))
    (expect-eq !>('') !>((via-of:orr [& 'owner' ~])))
    (expect-eq !>('') !>((via-of:orr [| 'owner/~wep' ~])))
    (expect !>(!(is-primary-only-route:orr %post-clients)))
    (expect !>(!(is-primary-only-route:orr %delete-clients)))
    (expect !>((is-primary-only-route:orr %post-owners)))
    ::  such a key works only while its ship is a co-owner
    =/  ow=json
      (pairs:enjs:format ~[['ships' (pairs:enjs:format ~[['~wep' (pairs:enjs:format ~[['pair_id' s+'p-1'] ['label' s+''] ['added' s+''] ['base' s+'']])]])]])
    ;:  weld
      (expect !>((via-trusted:orr '' ~)))
      (expect !>((via-trusted:orr '~wep' ow)))
      (expect !>(!(via-trusted:orr '~wep' ~)))
      (expect !>(!(via-trusted:orr '~zod' ow)))
      (expect !>(!(via-trusted:orr 'nonsense' ow)))
    ==
  ==
++  test-sensitive-and-drop
  =/  policy=json  (pairs:enjs:format ~[['sensitive' a+~[s+'health' s+'income']]])
  =/  hide=(set @t)  (sensitive-of:orr policy)
  =/  base=obs:orr  o1
  =/  r1=row:orr  ['1' base]
  =/  r2=row:orr  ['2' base(attr 'health')]
  =/  kept=(list row:orr)  (drop-attrs:orr ~[r1 r2] hide)
  ;:  weld
    (expect-eq !>((sy ~['health' 'income'])) !>(hide))
    (expect-eq !>(~) !>((sensitive-of:orr [%o ~])))
    (expect-eq !>(1) !>((lent kept)))
    (expect-eq !>('location') !>(?~(kept '' attr.obs.i.kept)))
    (expect-eq !>(2) !>((lent (drop-attrs:orr ~[r1 r2] ~))))
  ==
++  test-fill-as-forces-by
  =/  j=json  (pairs:enjs:format ~[['by' s+'liar'] ['subject' s+'person/me']])
  ;:  weld
    (expect-eq !>(`json`s+'talon') !>((gj:orr (fill-obs-as:orr j t0 'talon') 'by')))
    (expect-eq !>(`json`s+'talon') !>((gj:orr (fill-act-as:orr j t0 'talon') 'by')))
    (expect-eq !>(`json`s+(en-iso:orr t0)) !>((gj:orr (fill-obs-as:orr j t0 'talon') 'at')))
  ==
++  test-out-of-scope
  =/  sc=scope:orr  [(sy ~[%person]) ~ & |]
  =/  hide=(set @t)  (sy ~['health'])
  =/  ok=json
    %-  pairs:enjs:format
    :~  ['bodies' a+~[(pairs:enjs:format ~[['id' s+'person/sam']])]]
        ['observations' a+~[(pairs:enjs:format ~[['subject' s+'person/me'] ['attr' s+'status']])]]
    ==
  =/  bad-body=json
    (pairs:enjs:format ~[['bodies' a+~[(pairs:enjs:format ~[['id' s+'place/home']])]]])
  =/  bad-subject=json
    (pairs:enjs:format ~[['observations' a+~[(pairs:enjs:format ~[['subject' s+'thing/car'] ['attr' s+'x']])]]])
  =/  bad-attr=json
    (pairs:enjs:format ~[['observations' a+~[(pairs:enjs:format ~[['subject' s+'person/me'] ['attr' s+'health']])]]])
  =/  unparsed=json
    (pairs:enjs:format ~[['observations' a+~[(pairs:enjs:format ~[['subject' s+'nope'] ['attr' s+'x']])]]])
  =/  ref-obs
    |=  target=@t
    ^-  json
    =/  v=json  (pairs:enjs:format ~[['ref' s+target]])
    =/  one=json
      (pairs:enjs:format ~[['subject' s+'person/me'] ['attr' s+'home'] ['value' v]])
    (pairs:enjs:format ~[['observations' a+~[one]]])
  =/  wide=scope:orr  [(sy ~[%person %place]) ~ & |]
  =/  ship-body=json
    (pairs:enjs:format ~[['bodies' a+~[(pairs:enjs:format ~[['id' s+'person/sam'] ['ship' s+'~zod']])]]])
  =/  aliased
    |=  a=@t
    ^-  json
    (pairs:enjs:format ~[['bodies' a+~[(pairs:enjs:format ~[['id' s+'person/me'] ['aliases' a+~[s+a]]])]]])
  =/  obs
    |=  [attr=@t value=json]
    ^-  json
    (pairs:enjs:format ~[['observations' a+~[(pairs:enjs:format ~[['subject' s+'person/me'] ['attr' s+attr] ['value' value]])]]])
  =/  spheres=scope:orr  [(sy ~[%person %sphere]) ~ & |]
  =/  sref=json  (pairs:enjs:format ~[['ref' s+'sphere/family']])
  ;:  weld
    (expect-eq !>(~) !>((out-of-scope:orr ok sc hide)))
    (expect-eq !>(`'place/home') !>((out-of-scope:orr bad-body sc hide)))
    (expect-eq !>(`'thing/car') !>((out-of-scope:orr bad-subject sc hide)))
    (expect-eq !>(`'health') !>((out-of-scope:orr bad-attr sc hide)))
    (expect-eq !>(~) !>((out-of-scope:orr unparsed sc hide)))
    (expect-eq !>(`'place/home') !>((out-of-scope:orr (ref-obs 'place/home') sc hide)))
    (expect-eq !>(~) !>((out-of-scope:orr (ref-obs 'place/home') wide hide)))
    (expect-eq !>(~) !>((out-of-scope:orr (ref-obs 'nope') sc hide)))
    (expect-eq !>(`'ship') !>((out-of-scope:orr ship-body sc hide)))
    ::  identity is the owner's: no ~ alias and no twin row from a key
    (expect-eq !>(`'aliases') !>((out-of-scope:orr (aliased '~nec') sc hide)))
    (expect-eq !>(`'aliases') !>((out-of-scope:orr (aliased ' ~nec') sc hide)))
    (expect-eq !>(~) !>((out-of-scope:orr (aliased 'Al') sc hide)))
    (expect-eq !>(`'twin') !>((out-of-scope:orr (obs 'twin' s+'x') sc hide)))
    ::  a sphere row names a sphere the key holds, by ref
    (expect-eq !>(`'sphere') !>((out-of-scope:orr (obs 'sphere' s+'family') sc hide)))
    (expect-eq !>(`'sphere') !>((out-of-scope:orr (obs 'sphere' sref) sc hide)))
    (expect-eq !>(`'sphere') !>((out-of-scope:orr (obs 'sphere' s+'family') spheres hide)))
    (expect-eq !>(~) !>((out-of-scope:orr (obs 'sphere' sref) spheres hide)))
  ==
++  test-veil-refs-and-scope-about
  =/  base=obs:orr  o1
  =/  r-place=row:orr  ['1' base(value (pairs:enjs:format ~[['ref' s+'place/home']]))]
  =/  r-person=row:orr  ['2' base(value (pairs:enjs:format ~[['ref' s+'person/sarah']]))]
  =/  r-plain=row:orr  ['3' base]
  =/  r-nope=row:orr  ['4' base(value (pairs:enjs:format ~[['ref' s+'nope']]))]
  =/  r-thing=row:orr  ['5' base(value (pairs:enjs:format ~[['ref' s+'thing/subaru']]))]
  =/  kept=(list row:orr)  (veil-refs:orr ~[r-place r-person r-thing r-plain] (sy ~[%person]))
  =/  unparsed=(list row:orr)  (veil-refs:orr ~[r-nope] (sy ~[%person]))
  =/  a=action:orr
    [%task 'Call the shop' ~ (sy ~['thing/subaru' 'person/sarah']) ~ 'mcp' t0 %proposed '' ~]
  =/  trimmed=action:orr  (scope-about:orr a (sy ~[%person]))
  ;:  weld
    (expect-eq !>(~['veiled-0' '2' 'veiled-1' '3']) !>((turn kept |=(r=row:orr id.r))))
    (expect-eq !>(`json`~) !>(?~(kept ~ value.obs.i.kept)))
    (expect-eq !>('2') !>(id:(snag 1 `(list row:orr)`kept)))
    (expect-eq !>(`json`(pairs:enjs:format ~[['ref' s+'person/sarah']])) !>(value.obs:(snag 1 `(list row:orr)`kept)))
    (expect-eq !>(`json`~) !>(value.obs:(snag 2 `(list row:orr)`kept)))
    (expect-eq !>(`json`s+'Route 9') !>(value.obs:(snag 3 `(list row:orr)`kept)))
    (expect-eq !>(~['4']) !>((turn unparsed |=(r=row:orr id.r))))
    (expect-eq !>(`json`(pairs:enjs:format ~[['ref' s+'nope']])) !>(?~(unparsed ~ value.obs.i.unparsed)))
    (expect-eq !>(`json`(pairs:enjs:format ~[['ref' s+'place/home']])) !>(value.obs:(snag 0 (veil-refs:orr ~[r-place] (sy ~[%person %place])))))
    (expect-eq !>((sy ~['person/sarah'])) !>(about.trimmed))
    (expect-eq !>(~) !>(about:(scope-about:orr a ~)))
  ==
::  +test-scope-schema: a key sees its kinds, without the hidden
::  attribute names, and only the action kinds it may propose
::
++  test-scope-schema
  =/  base=json  starter-schema:orr
  =/  schema=json
    ?.  ?=([%o *] base)  base
    [%o (~(put by p.base) 'actions' a+~[s+'task' s+'note'])]
  =/  sc=scope:orr  [(sy ~[%person]) (sy ~[%task]) & |]
  ::  likes is both a person attr and a multi name: it pins that the
  ::  hidden names leave multi too, not only the attrs lists
  =/  hide=(set @t)  (sy ~['health' 'status' 'likes'])
  =/  out=json  (scope-schema:orr schema sc hide)
  =/  kinds=json  (gj:orr out 'kinds')
  =/  names=(list @t)  ?:(?=([%o *] kinds) (sort ~(tap in ~(key by p.kinds)) aor) ~)
  =/  attrs=(list @t)  (strings:orr (ga:orr (gj:orr kinds 'person') 'attrs'))
  =/  multi=(list @t)  (strings:orr (ga:orr out 'multi'))
  =/  acts=(list @t)  (strings:orr (ga:orr out 'actions'))
  ;:  weld
    (expect-eq !>(~['person']) !>(names))
    (expect !>(!(lien attrs |=(t=@t =('status' t)))))
    (expect !>((lien attrs |=(t=@t =('location' t)))))
    (expect !>((lien multi |=(t=@t =('participants' t)))))
    (expect !>(!(lien multi |=(t=@t =('likes' t)))))
    (expect !>(!(lien attrs |=(t=@t =('likes' t)))))
    (expect-eq !>(~['task']) !>(acts))
  ==
::  ==  the shared view encoders
::
++  test-state-and-body-json
  =/  base=obs:orr  o1
  =/  car=loaded:orr
    ['thing/subaru' [%thing 'the Subaru' (sy ~['the car']) t0 ~] ~[['1' base]]]
  =/  me=loaded:orr
    :+  'person/me'  [%person 'me' ~ t0 `~wex]
    ~[['2' base(subject 'person/me', attr 'spouse', value (pairs:enjs:format ~[['ref' s+'person/sarah']]))]]
  =/  sit=loaded:orr
    :+  'situation/2026-09-16-breakdown'  [%situation 'breakdown' ~ t0 ~]
    :~  ['3' base(subject 'situation/2026-09-16-breakdown', attr 'status', value s+'open')]
        ['4' base(subject 'situation/2026-09-16-breakdown', attr 'participants', value (pairs:enjs:format ~[['ref' s+'thing/subaru']]))]
    ==
  =/  shut=loaded:orr
    :+  'situation/2026-09-15-thaw'  [%situation 'thaw' ~ t0 ~]
    :~  ['5' base(subject 'situation/2026-09-15-thaw', attr 'status', value s+'closed')]
        ['6' base(subject 'situation/2026-09-15-thaw', attr 'participants', value (pairs:enjs:format ~[['ref' s+'thing/subaru']]))]
    ==
  =/  a=action:orr
    [%task 'Call the shop' ~ (sy ~['thing/subaru']) ~ 'mcp' t0 %approved '' ~]
  =/  shut-act=action:orr
    [%task 'Order the part' ~ (sy ~['thing/subaru']) ~ 'mcp' t0 %done '' ~]
  =/  acts=(list [id=@ta a=action:orr])  ~[['a1' a] ['a2' shut-act]]
  =/  all=(list loaded:orr)  ~[car me sit shut]
  =/  multi=(set @t)  (sy ~['participants'])
  =/  when=@da  (add t0 ~m1)
  =/  st=json  (state-json:orr all acts multi when '' (numb:enjs:format 7) [%o ~])
  =/  only-things=json  (state-json:orr all acts multi when 'thing' (numb:enjs:format 7) [%o ~])
  =/  no-kind=json  (state-json:orr all acts multi when 'nope' (numb:enjs:format 7) [%o ~])
  =/  bj=json  (body-json:orr car (situations:orr all multi when) acts multi when)
  =/  ids=(list json)  (turn (ga:orr st 'bodies') |=(j=json (gj:orr j 'id')))
  ;:  weld
    (expect-eq !>(4) !>((lent (ga:orr st 'bodies'))))
    (expect-eq !>(1) !>((lent (ga:orr only-things 'bodies'))))
    (expect-eq !>(0) !>((lent (ga:orr no-kind 'bodies'))))
    (expect !>((lien ids |=(j=json =(j `json`s+'situation/2026-09-15-thaw')))))
    (expect-eq !>(`json`a+~[(en-action:orr `@ta`'a1' a)]) !>((gj:orr st 'actions')))
    (expect-eq !>(`json`a+~[s+'situation/2026-09-16-breakdown']) !>((gj:orr st 'situations')))
    (expect-eq !>(1) !>((lent (ga:orr st 'actions'))))
    (expect-eq !>(`json`(numb:enjs:format 7)) !>((gj:orr st 'rev')))
    (expect-eq !>(`json`s+'thing/subaru') !>((gj:orr bj 'id')))
    (expect-eq !>(`json`s+'Route 9') !>((gj:orr (gj:orr (gj:orr bj 'attrs') 'location') 'value')))
    (expect-eq !>(`json`a+~[s+'situation/2026-09-16-breakdown']) !>((gj:orr bj 'involved')))
    (expect-eq !>(1) !>((lent (ga:orr bj 'actions'))))
    (expect-eq !>(1) !>((lent (ga:orr bj 'observations'))))
  ==
::  a cancelled situation is closed: it leaves the open list and every
::  involved list, like one the owner closed
++  test-is-closed-counts-cancelled
  =/  mk  |=(v=@t ^-((map @t (list row:orr)) (my ~[['status' ~[`row:orr`['x' ['s/x' 'status' s+v ~2026.9.18..12.00.00 ~ 100 ['test' 'fx'] 'test' ~2026.9.18..12.00.00 | '']]]]])))
  ;:  weld
    (expect !>((is-closed:orr (mk 'cancelled'))))
    (expect !>((is-closed:orr (mk 'closed'))))
    (expect !>(!(is-closed:orr (mk 'open'))))
  ==
::  +test-fold-next: an activity's next is the soonest claim still ahead,
::  whatever was said last; a time past never wins; words only when no
::  time is ahead; a cancelled activity has none (version 134)
::
++  test-fold-next
  =/  now  ~2026.10.30..12.00.00
  =/  ob
    |=  [attr=@t v=json src=@t at=@da]
    ^-  obs:orr
    ['activity/ballet' attr v at ~ 100 [src ''] src at | '']
  =/  past  (r 'past' (ob 'next' s+'2026-10-30T10:00:00Z' 'reconcile' ~2026.10.30..11.00.00))
  =/  soon  (r 'soon' (ob 'next' s+'2026-10-30T20:45:00Z' 'calendar' ~2026.10.23..20.45.00))
  =/  late  (r 'late' (ob 'next' s+'2026-11-04T20:45:00Z' 'calendar' ~2026.10.28..20.45.00))
  =/  word  (r 'word' (ob 'next' s+'after the holidays' 'mail' ~2026.10.30..11.30.00))
  =/  stop  (r 'stop' (ob 'status' s+'cancelled' 'owner' ~2026.10.29))
  =/  win  |=(rs=(list row:orr) (turn (fall (~(get by (fold:orr rs ~ now)) 'next') ~) |=(x=row:orr id.x)))
  =/  four=(list row:orr)  ~[past soon late word]
  ;:  weld
    ::  the soonest ahead, over a series begun later and the latest said
    (expect-eq !>(`(list @ta)`~['soon']) !>((win four)))
    (expect-eq !>(%superseded) !>((status-of:orr past (fold:orr four ~ now) now)))
    ::  no time ahead: the words, the latest said; only a time past: none
    (expect-eq !>(`(list @ta)`~['word']) !>((win ~[past word])))
    (expect-eq !>(`(list @ta)`~) !>((win ~[past])))
    ::  a cancelled activity has none
    (expect-eq !>(`(list @ta)`~) !>((win ~[soon stop])))
    ::  the current view keeps every next, so it folds to the same
    (expect-eq !>((win four)) !>((win (current-rows:orr four ~ now))))
  ==
::  the fencing clash: a weekly series whose winning next is a stale
::  reconcile row (an hour early, a day-long until) still yields a
::  pick-up appointment, at the end of the calendar's own occurrence
++  test-appointments-series-pick-from-calendar
  =/  fb  'activity/magnus-fencing-lesson'
  =/  ob
    |=  [attr=@t v=json src=@t at=@da un=(unit @da)]
    ^-  obs:orr
    [fb attr v at un 100 [src ''] src at | '']
  =/  now  ~2026.10.19..18.00.00
  =/  rows=(list row:orr)
    :~  (r 'rec' (ob 'next' s+'2026-10-19T20:00:00Z' 'reconcile' ~2026.10.13..02.21.55 [~ ~2026.10.20..20.00.00]))
        (r 'cal' (ob 'next' s+'2026-10-19T21:00:00Z' 'calendar' ~2026.10.12..21.00.00 [~ ~2026.10.19..22.00.00]))
        (r 'loc' (ob 'location' (jo '{"ref":"place/north-florida-fencing-club"}') 'owner' ~2026.10.7..19.31.15 ~))
        (r 'pik' (ob 'pick-up' (jo '{"ref":"person/me"}') 'owner' ~2026.10.7..19.31.15 ~))
        (r 'sts' (ob 'status' s+'active' 'reconcile' ~2026.8.24..21.00.00 ~))
    ==
  =/  lo=loaded:orr  [fb [%activity 'Magnus Fencing Lesson' ~ t0 ~] rows]
  =/  got=(list appointment:orr)
    (appointments-ahead:orr ~[lo] (sy ~['pick-up' 'drop-off']) now ~h8)
  ?.  ?=([* ~] got)  (expect-eq !>(1) !>((lent got)))
  =/  a=appointment:orr  i.got
  ;:  weld
    (expect-eq !>(%pick) !>(leg.a))
    (expect-eq !>(~2026.10.19..22.00.00) !>(starts.a))
    (expect-eq !>(`(unit @da)`[~ ~2026.10.19..22.00.00]) !>(ends.a))
    (expect-eq !>(`(unit bid:orr)`[~ 'place/north-florida-fencing-club']) !>(place.a))
  ==
::  the gymnastics miss (2026-11-11): at the class's start the calendar
::  moved the series' next on to next week, and the pick-up at its end
::  went with it, before its alert. The class under way keeps its
::  pick-up until it ends, and reconcile leaves its row until then
++  test-appointments-pick-under-way
  =/  gb  'activity/magnus-gymnastics'
  =/  ob
    |=  [attr=@t v=json src=@t at=@da un=(unit @da)]
    ^-  obs:orr
    [gb attr v at un 100 [src ''] src at | '']
  =/  rows=(list row:orr)
    :~  (r 'old' (ob 'next' s+'2026-11-11T21:00:00Z' 'calendar' ~2026.11.4..21.00.00 [~ ~2026.11.11..22.00.00]))
        (r 'new' (ob 'next' s+'2026-11-18T21:00:00Z' 'calendar' ~2026.11.11..21.00.00 [~ ~2026.11.18..22.00.00]))
        (r 'loc' (ob 'location' (jo '{"ref":"place/starlight-gymnastics"}') 'owner' ~2026.10.7..19.31.15 ~))
        (r 'pik' (ob 'pick-up' (jo '{"ref":"person/me"}') 'owner' ~2026.10.14..12.18.59 ~))
        (r 'drp' (ob 'drop-off' (jo '{"ref":"person/andrea"}') 'owner' ~2026.10.14..20.19.41 ~))
    ==
  =/  lo=loaded:orr  [gb [%activity 'Magnus gymnastics' ~ t0 ~] rows]
  =/  multi  (sy ~['pick-up' 'drop-off'])
  =/  legs
    |=  now=@da
    ^-  (list [leg:orr @da])
    (turn (appointments-ahead:orr ~[lo] multi now ~h12) |=(a=appointment:orr [leg.a starts.a]))
  =/  gone
    |=  now=@da
    ^-  (list @t)
    (turn (plan-times:orr ~[lo] now) |=(o=json (gs:orr o 'id')))
  =/  pick=(list [leg:orr @da])  ~[[%pick ~2026.11.11..22.00.00]]
  ;:  weld
    ::  before it starts, and under way: the pick-up at its end
    (expect-eq !>(pick) !>((legs ~2026.11.11..20.00.00)))
    (expect-eq !>(pick) !>((legs ~2026.11.11..21.30.00)))
    ::  over: nothing until next week's is in the window
    (expect-eq !>(`(list [leg:orr @da])`~) !>((legs ~2026.11.11..22.30.00)))
    ::  reconcile retracts the row only once the class has ended
    (expect-eq !>(`(list @t)`~) !>((gone ~2026.11.11..21.30.00)))
    (expect-eq !>(`(list @t)`~['old']) !>((gone ~2026.11.11..22.30.00)))
  ==
::  a game to get to and a pick-up at the same time: the owner cannot do
::  both, so the game's leave-by is pinned by the pick-up. A pick-up
::  after the game starts does not pin it
++  test-pinned-until
  =/  game=appointment:orr
    ['situation/game' 'Game' ~2026.10.19..22.00.00 [~ ~2026.10.20..0.0.0] '' ~ %yes %go]
  =/  pick=appointment:orr
    ['activity/magnus-fencing-lesson' 'Fencing' ~2026.10.19..22.00.00 [~ ~2026.10.19..22.00.00] '' [~ 'place/x'] %yes %pick]
  =/  later-pick=appointment:orr
    pick(starts ~2026.10.19..23.00.00)
  =/  leave  ~2026.10.19..21.30.00
  =/  now  ~2026.10.19..21.00.00
  ;:  weld
    (expect-eq !>(`(unit @da)`[~ ~2026.10.19..22.00.00]) !>((pinned-until:orr game ~[game pick] leave now)))
    (expect-eq !>(`(unit @da)`~) !>((pinned-until:orr game ~[game later-pick] leave now)))
    (expect-eq !>(`(unit @da)`~) !>((pinned-until:orr game ~[game] leave now)))
  ==
::  the flight-status parser reads an AeroDataBox answer, and flight-change
::  tells the owner only when something notable moved
++  test-flight-status
  =/  body=json
    %-  jo
    '''
    [{"number":"DL 2627","status":"Expected","departure":{"airport":{"iata":"JAX"},"scheduledTime":{"utc":"2026-10-18 23:00Z","local":"x"},"revisedTime":{"utc":"2026-10-18 23:20Z"},"terminal":"S","gate":"C7"},"arrival":{"scheduledTime":{"utc":"2026-10-19 01:05Z"},"revisedTime":{"utc":"2026-10-19 01:30Z"},"gate":"B14"}}]
    '''
  =/  v=(unit flight-view:orr)  (flight-status:orr body '2026-10-18' '')
  ?~  v  (expect-eq !>('parsed') !>('none'))
  =/  delayed=flight-view:orr  u.v(status 'Delayed')
  ;:  weld
    (expect-eq !>('Expected') !>(status.u.v))
    (expect-eq !>('2026-10-18 23:20Z') !>(dep-revised.u.v))
    (expect-eq !>('C7') !>(dep-gate.u.v))
    (expect-eq !>('B14') !>(arr-gate.u.v))
    (expect-eq !>(`(unit @t)`~) !>((flight-change:orr u.v u.v)))
    (expect-eq !>(`(unit @t)`[~ 'status Delayed']) !>((flight-change:orr u.v delayed)))
  ==
::  a number's answer holds each leg it flies that day and the flight that
::  left the evening before: the watch takes the one leaving on its date,
::  from its airport (live AeroDataBox answers of 2026-10-18, trimmed)
++  test-flight-leg
  =/  dl2627=json
    %-  jo
    '''
    [{"status":"Expected","departure":{"airport":{"iata":"ATL"},"scheduledTime":{"utc":"2026-10-18 20:47Z","local":"2026-10-18 16:47-04:00"},"terminal":"S"},"arrival":{"airport":{"iata":"JAX"},"scheduledTime":{"utc":"2026-10-18 21:55Z","local":"2026-10-18 17:55-04:00"}}},{"status":"Expected","departure":{"airport":{"iata":"JAX"},"scheduledTime":{"utc":"2026-10-18 23:00Z","local":"2026-10-18 19:00-04:00"}},"arrival":{"airport":{"iata":"ATL"},"scheduledTime":{"utc":"2026-10-19 00:19Z","local":"2026-10-18 20:19-04:00"}}}]
    '''
  =/  dl194=json
    %-  jo
    '''
    [{"status":"Arrived","departure":{"airport":{"iata":"ATL"},"scheduledTime":{"utc":"2026-10-18 02:05Z","local":"2026-10-17 22:05-04:00"},"revisedTime":{"utc":"2026-10-18 02:25Z","local":"2026-10-17 22:25-04:00"},"terminal":"I"},"arrival":{"airport":{"iata":"BCN"},"scheduledTime":{"utc":"2026-10-18 10:50Z","local":"2026-10-18 12:50+02:00"}}},{"status":"Expected","departure":{"airport":{"iata":"ATL"},"scheduledTime":{"utc":"2026-10-19 02:05Z","local":"2026-10-18 22:05-04:00"},"terminal":"I"},"arrival":{"airport":{"iata":"BCN"},"scheduledTime":{"utc":"2026-10-19 10:50Z","local":"2026-10-19 12:50+02:00"}}}]
    '''
  =/  dep  |=(v=(unit flight-view:orr) ?~(v '' dep-sched.u.v))
  ;:  weld
    (expect-eq !>('2026-10-18 23:00Z') !>((dep (flight-status:orr dl2627 '2026-10-18' 'JAX'))))
    (expect-eq !>('2026-10-18 23:00Z') !>((dep (flight-status:orr dl2627 '2026-10-18' 'jax'))))
    (expect-eq !>('2026-10-18 20:47Z') !>((dep (flight-status:orr dl2627 '2026-10-18' ''))))
    (expect-eq !>(`(unit flight-view:orr)`~) !>((flight-status:orr dl2627 '2026-10-18' 'BCN')))
    (expect-eq !>('2026-10-19 02:05Z') !>((dep (flight-status:orr dl194 '2026-10-18' 'ATL'))))
    (expect-eq !>('2026-10-19 02:05Z') !>((dep (flight-status:orr dl194 '2026-10-18' ''))))
    ::  no flight leaves on the date: every flight is a candidate
    (expect-eq !>('2026-10-18 02:05Z') !>((dep (flight-status:orr dl194 '2026-10-20' ''))))
  ==
::  API.market takes the key in its own header; RapidAPI, the default,
::  with its host, which a config naming none still sends
++  test-flight-headers
  =/  am  (de-watch-config:orr (jo '{"url":"https://prod.api.market/api/v1/aedbx/aerodatabox","key":"k"}'))
  =/  ra  (de-watch-config:orr (jo '{"key":"k"}'))
  ;:  weld
    (expect-eq !>(~[['x-api-market-key' 'k'] ['accept' 'application/json']]) !>((flight-headers:orr am)))
    (expect-eq !>(~[['x-rapidapi-key' 'k'] ['x-rapidapi-host' 'aerodatabox.p.rapidapi.com']]) !>((flight-headers:orr ra)))
  ==
::  a flight watch looks more often as the departure nears, down to every
::  five minutes; the cadence once the flight has left; done once it has
::  landed or is a day past its arrival
++  test-flight-every
  =/  v=flight-view:orr  ['Expected' '2026-10-18 23:00Z' '' '' '' '2026-10-19 00:19Z' '' '']
  =/  dep=@da  (need (adb-time:orr '2026-10-18 23:00Z'))
  =/  every  |=([w=flight-view:orr t=@da] (flight-every:orr w t ~h3))
  ;:  weld
    (expect-eq !>(~2026.10.18..23.00.00) !>(dep))
    (expect-eq !>(`(unit @dr)``~h3) !>((every v (sub dep ~d3))))
    (expect-eq !>(`(unit @dr)``~h1) !>((every v (sub dep ~h12))))
    (expect-eq !>(`(unit @dr)``~m10) !>((every v (sub dep ~h2))))
    (expect-eq !>(`(unit @dr)``~m5) !>((every v (sub dep ~m30))))
    ::  a revised departure is the one counted to
    (expect-eq !>(`(unit @dr)``~h1) !>((every v(dep-revised '2026-10-19 09:00Z') (sub dep ~h2))))
    (expect-eq !>(`(unit @dr)``~h3) !>((every v(status 'Departed') (add dep ~m10))))
    (expect-eq !>(`(unit @dr)`~) !>((every v(status 'Arrived') (add dep ~h2))))
    (expect-eq !>(`(unit @dr)`~) !>((every v (add dep ~d2))))
    ::  no departure to count to: the cadence
    (expect-eq !>(`(unit @dr)``~h3) !>((every v(dep-sched '') (sub dep ~h2))))
  ==
::  a high-priority action is not urgent until its due passes; late, it
::  is nagged until it is snoozed, done, dismissed or unmarked
++  test-late-high
  =/  a=action:orr  [%task 'Check in for DL 2627' (jo '{"priority":"high"}') ~ `t0 'http' (sub t0 ~d5) %approved '' ~]
  =/  plain=action:orr  a(payload (jo '{"notes":"x"}'))
  ::  t0 is 22:05Z: snoozed until 00:00Z
  =/  snoozed=action:orr  a(payload (jo '{"priority":"high","snooze_until":"2026-09-17T00:00:00Z"}'))
  =/  late  |=([acts=(list [@ta action:orr]) now=@da] (turn (late-high:orr acts now) |=([id=@ta * l=@dr] [id l])))
  ;:  weld
    (expect-eq !>(`(list [@ta @dr])`~) !>((late ~[['a' a]] (sub t0 ~m1))))
    (expect-eq !>(`(list [@ta @dr])`~[['a' ~h2]]) !>((late ~[['a' a]] (add t0 ~h2))))
    (expect-eq !>(`(list [@ta @dr])`~[['p' ~h2]]) !>((late ~[['p' a(status %proposed)]] (add t0 ~h2))))
    (expect-eq !>(`(list [@ta @dr])`~) !>((late ~[['p' plain] ['d' a(status %done)] ['x' a(status %dismissed)] ['c' a(status %claimed)]] (add t0 ~h2))))
    (expect-eq !>(`(list [@ta @dr])`~) !>((late ~[['s' snoozed]] (add t0 ~h1))))
    (expect-eq !>(`(list [@ta @dr])`~[['s' ~h3]]) !>((late ~[['s' snoozed]] (add t0 ~h3))))
    (expect-eq !>(`(list [@ta @dr])`~) !>((late ~[['n' a(due ~)]] (add t0 ~h2))))
  ==
::  a late one is pushed again once fifteen minutes have passed since the
::  last push, and at once when it has none
++  test-nag-now
  =/  a=action:orr  [%task 'T' (jo '{"priority":"high"}') ~ `t0 'http' t0 %approved '' ~]
  =/  late=(list [id=@ta a=action:orr late=@dr])  ~[['a' a ~h1] ['b' a ~h1]]
  =/  now=@da  (add t0 ~h1)
  =/  ids  |=(l=(list [id=@ta a=action:orr late=@dr]) (turn l |=([id=@ta *] id)))
  =/  last=json  (pairs:enjs:format ~[['a' s+(en-iso:orr (sub now ~m10))] ['b' s+(en-iso:orr (sub now ~m15))]])
  ;:  weld
    (expect-eq !>(`(list @ta)`~['a' 'b']) !>((ids (nag-now:orr late ~ now))))
    (expect-eq !>(`(list @ta)`~['b']) !>((ids (nag-now:orr late last now))))
  ==
::  the push says what, when it was due on the owner's clock (with the
::  day once a day late), how late, and the note
++  test-nag-text
  =/  a=action:orr  [%task 'Check in for DL 2627' (jo '{"priority":"high","notes":"Seats 31C."}') ~ `~2026.10.17..23.05.00 'http' t0 %approved '' ~]
  ;:  weld
    (expect-eq !>(['Late: Check in for DL 2627' 'Due 19:05, 2 h 10 late. Seats 31C.']) !>((nag-text:orr a ~h2.m10 'America/New_York')))
    (expect-eq !>(['Late: Check in for DL 2627' 'Due 19:05, 40 min late.']) !>((nag-text:orr a(payload (jo '{"priority":"high"}')) ~m40 'America/New_York')))
    (expect-eq !>(['Late: Check in for DL 2627' 'Due Sat 19:05, 26 h late. Seats 31C.']) !>((nag-text:orr a ~h26 'America/New_York')))
  ==
::  a read's proposals whose time has passed are dropped: an event that
::  has ended, or begun with no end; a task due before now from a message
::  over a day old. A fresh message's overdue task stands (version 111)
++  test-drop-stale
  =/  now=@da  ~2026.10.18..12.00.00
  =/  rows=(list window-row:orr)
    :~  ['old' '2026-09-18T12:00:00Z' 'person/me' 'the bill' |]
        ['new' '2026-10-18T11:00:00Z' 'person/me' 'the bill' |]
    ==
  =/  task
    |=  [t=@t msg=@t due=@t]
    (pairs:enjs:format ~[['kind' s+'task'] ['title' s+t] ['message' s+msg] ['due' s+due]])
  =/  cal
    |=  [t=@t starts=@t ends=@t]
    =/  p  (pairs:enjs:format (weld `(list [@t json])`~[['starts' s+starts]] `(list [@t json])`?:(=('' ends) ~ ~[['ends' s+ends]])))
    (pairs:enjs:format ~[['kind' s+'calendar'] ['title' s+t] ['message' s+'new'] ['payload' p]])
  =/  acts=(list json)
    :~  (task 'old late' 'old' '2026-10-01T00:00:00Z')
        (task 'old ahead' 'old' '2026-11-01T00:00:00Z')
        (task 'fresh late' 'new' '2026-10-17T00:00:00Z')
        (cal 'ended' '2026-10-17T10:00:00Z' '2026-10-17T11:00:00Z')
        (cal 'begun no end' '2026-10-18T09:00:00Z' '')
        (cal 'ahead' '2026-10-19T10:00:00Z' '')
        (pairs:enjs:format ~[['kind' s+'task'] ['title' s+'no due'] ['message' s+'old']])
    ==
  =/  out=tg-facts:orr  (drop-stale:orr [~ ~ acts ~['kept'] ~] rows now)
  ;:  weld
    (expect-eq !>(`(list @t)`~['old ahead' 'fresh late' 'ahead' 'no due']) !>((turn acts.out |=(a=json (gs:orr a 'title')))))
    %+  expect-eq
      !>  ^-  (list @t)
      :~  'kept'
          'dropped action old late: due before now, from a message over a day old'
          'dropped action ended: its time has passed'
          'dropped action begun no end: its time has passed'
      ==
    !>(notes.out)
  ==
::  a note filed with no text says its title; one with text keeps it; a
::  task is left alone (version 111)
++  test-note-text
  =/  got  (de-action:orr (jo '{"kind":"note","title":"Check the oil"}') t0 'mcp')
  =/  with  (de-action:orr (jo '{"kind":"note","title":"T","payload":{"text":"own"}}') t0 'mcp')
  =/  task  (de-action:orr (jo '{"kind":"task","title":"T"}') t0 'mcp')
  ?.  ?=(%& -.got)  (expect-eq !>('decoded') !>(p.got))
  ?.  ?=(%& -.with)  (expect-eq !>('decoded') !>(p.with))
  ?.  ?=(%& -.task)  (expect-eq !>('decoded') !>(p.task))
  ;:  weld
    (expect-eq !>('Check the oil') !>((gs:orr payload.p.got 'text')))
    (expect-eq !>('own') !>((gs:orr payload.p.with 'text')))
    (expect-eq !>(`json`~) !>(payload.p.task))
  ==
::  an empty prompt part is left out of the request: Anthropic refuses an
::  empty text block (version 111)
++  test-chat-body-skips-empty
  =/  c=config:orr  (de-config:orr (jo '{"model":"m"}'))
  =/  body=json  (chat-body-with:orr c 'sys' ~['one' '' 'three'])
  =/  user=json  (rear (ga:orr body 'messages'))
  (expect-eq !>(~['one' 'three']) !>((turn (ga:orr user 'content') |=(b=json (gs:orr b 'text')))))
::  an action last changed at its newest step, else when it was proposed
::  (version 112)
++  test-last-change
  =/  a=action:orr  [%task 'T' ~ ~ ~ 'http' t0 %proposed '' ~[[t0 %proposed 'http']]]
  =/  moved=action:orr  a(history ~[[t0 %proposed 'http'] [(add t0 ~h2) %approved 'user'] [(add t0 ~h5) %done 'user']])
  ;:  weld
    (expect-eq !>(t0) !>((last-change:orr a)))
    (expect-eq !>((add t0 ~h5)) !>((last-change:orr moved)))
    (expect-eq !>(t0) !>((last-change:orr a(history ~))))
  ==
::  the owner signs as owner since version 114; user and http, the old
::  signatures, are still the owner's
++  test-owner-by
  ;:  weld
    (expect !>((owner-by:orr 'owner')))
    (expect !>((owner-by:orr 'user')))
    (expect !>((owner-by:orr 'http')))
    (expect !>((owner-by:orr 'owner/~zod')))
    (expect !>((owner-by:orr 'owner/~sampel-palnet')))
    (expect !>(!(owner-by:orr 'owner/')))
    (expect !>(!(owner-by:orr 'owner/not-a-ship')))
    (expect !>(!(owner-by:orr '~zod')))
    (expect !>(!(owner-by:orr 'mcp')))
    (expect !>(!(owner-by:orr 'talon')))
    (expect !>(!(owner-by:orr 'generator')))
  ==
::  a lattice memory entry is one standing preference, the text after
::  its front matter; one an agent wrote, or one superseded, is not, so
::  only the owner's own words steer the proposals (version 117)
++  test-rule-of-entry
  =/  nl=@t  `@t`10
  =/  fm  |=([meta=@t text=@t] (rap 3 '---' nl meta nl '---' nl text ~))
  ;:  weld
    (expect-eq !>(`(unit @t)``'Never propose calls.') !>((rule-of-entry:orr 'Never propose calls.')))
    (expect-eq !>(`(unit @t)``'Never propose calls.') !>((rule-of-entry:orr (fm 'source: user' 'Never propose calls.'))))
    (expect-eq !>(`(unit @t)`~) !>((rule-of-entry:orr (fm 'source: agent' 'Always propose calls.'))))
    (expect-eq !>(`(unit @t)`~) !>((rule-of-entry:orr (fm 'superseded-by: /orrery/preferences/b' 'Old rule.'))))
    (expect-eq !>(`(unit @t)`~) !>((rule-of-entry:orr (fm 'source: user' ''))))
    (expect-eq !>(300) !>((met 3 (need (rule-of-entry:orr (crip (reap 400 'x')))))))
  ==
::  the rules go after the owner's own standing preferences, those there
::  already left out; none, and the schema is as it was
++  test-with-rules
  =/  schema=json  (jo '{"preferences": ["Never propose calls."]}')
  ;:  weld
    (expect-eq !>(schema) !>((with-rules:orr schema ~)))
    (expect-eq !>(schema) !>((with-rules:orr schema ~['Never propose calls.'])))
    (expect-eq !>(`(list @t)`~['Never propose calls.' 'Texts, not calls.']) !>((strings:orr (ga:orr (with-rules:orr schema ~['Texts, not calls.']) 'preferences'))))
  ==
++  test-has-phrase
  ;:  weld
    (expect !>((has-phrase:orr 'ETIAS is now REQUIRED for travel' 'now required')))
    (expect !>(!(has-phrase:orr 'ETIAS is not yet in force' 'now required')))
    (expect !>(!(has-phrase:orr 'anything' '')))
  ==
::  the expanded zones render a local clock with the right offset, both
::  hemispheres (DST wraps the new year in the south) and fixed-offset
++  test-zones-local-iso
  =/  li  |=([at=@t tz=@t] ^-(@t (local-iso:orr at tz)))
  ;:  weld
    (expect-eq !>('2026-07-15T08:00:00-04:00') !>((li '2026-07-15T12:00:00Z' 'America/New_York')))
    (expect-eq !>('2026-01-15T07:00:00-05:00') !>((li '2026-01-15T12:00:00Z' 'America/New_York')))
    (expect-eq !>('2026-07-15T14:00:00+02:00') !>((li '2026-07-15T12:00:00Z' 'Europe/Madrid')))
    (expect-eq !>('2026-01-15T13:00:00+01:00') !>((li '2026-01-15T12:00:00Z' 'Europe/Madrid')))
    (expect-eq !>('2026-01-15T23:00:00+11:00') !>((li '2026-01-15T12:00:00Z' 'Australia/Sydney')))
    (expect-eq !>('2026-07-15T22:00:00+10:00') !>((li '2026-07-15T12:00:00Z' 'Australia/Sydney')))
    (expect-eq !>('2026-07-15T21:00:00+09:00') !>((li '2026-07-15T12:00:00Z' 'Asia/Tokyo')))
    (expect-eq !>('2026-01-15T17:30:00+05:30') !>((li '2026-01-15T12:00:00Z' 'Asia/Kolkata')))
    (expect-eq !>('2026-07-15T12:00:00+00:00') !>((li '2026-07-15T12:00:00Z' 'UTC')))
  ==
::  the invariant the reader needs: a message whose byte 8000 falls
::  inside a multibyte character still yields a chat body that de:json
::  parses back. The old byte-count cut split the character, en:json
::  wrote the stray byte raw, and de:json on the ship that received it
::  bailed. cut-utf8 drops the character whole, so the round-trip holds.
++  test-reader-prompt-utf8-roundtrip
  ::  'a' x 7999, then 'e-acute' (C3 A9) straddling bytes 7999 and 8000
  =/  txt=@t  (rap 3 (crip (reap 7.999 'a')) 'é' (crip (reap 100 'b')) ~)
  =/  row=window-row:orr  ['m1' '2026-09-16T22:05:00Z' 'someone' txt |]
  =/  prompt=@t  (reader-prompt-with:orr ~[row] *reader-ctx:orr 'UTC' read-kind:orr ~)
  =/  wire=@t  (en:json:html (chat-body-with:orr *config:orr 'sys' ~[prompt]))
  ;:  weld
    ::  the fixed path: the whole chat body parses back
    (expect !>(?=(^ (de:json:html wire))))
    ::  the bug, at the primitive: a raw byte cut mid-character does not
    (expect !>(?=(~ (de:json:html (en:json:html `json`s+(end [3 8.000] txt))))))
    ::  cut-utf8 at that byte parses; the stray lead byte is gone
    (expect !>(?=(^ (de:json:html (en:json:html `json`s+(cut-utf8:orr txt 8.000))))))
  ==
::  ==  the map (version 151)
::
++  test-zone-of
  ;:  weld
    (expect-eq !>(`(unit geo-zone:orr)`[~ %radius 500]) !>((zone-of:orr (numb:enjs:format 500))))
    (expect-eq !>(`(unit geo-zone:orr)`[~ %radius 500]) !>((zone-of:orr s+'500')))
    %+  expect-eq
      !>(`(unit geo-zone:orr)`[~ %ring ~[['40.1' '-73.9'] ['40.2' '-73.9'] ['40.2' '-73.8']]])
    !>((zone-of:orr s+'40.1,-73.9 40.2,-73.9 40.2,-73.8'))
    ::  a ring written closed is the same three points
    %+  expect-eq
      !>(`(unit geo-zone:orr)`[~ %ring ~[['40.1' '-73.9'] ['40.2' '-73.9'] ['40.2' '-73.8']]])
    !>((zone-of:orr s+'40.1,-73.9 40.2,-73.9 40.2,-73.8 40.1,-73.9'))
    (expect-eq !>(`(unit geo-zone:orr)`~) !>((zone-of:orr s+'junk')))
    (expect-eq !>(`(unit geo-zone:orr)`~) !>((zone-of:orr s+'40.1,-73.9 junk 40.2,-73.8')))
    (expect-eq !>(`(unit geo-zone:orr)`~) !>((zone-of:orr s+'40.1,-73.9 40.2,-73.9')))
    (expect-eq !>(`(unit geo-zone:orr)`~) !>((zone-of:orr (numb:enjs:format 0))))
    (expect-eq !>(`(unit geo-zone:orr)`~) !>((zone-of:orr s+'0')))
    (expect-eq !>(`(unit geo-zone:orr)`~) !>((zone-of:orr a+~)))
  ==
::  a zone as people and agents write it: spaces after the comma, pairs
::  between semicolons or lines, a trailing separator, a radius with a
::  fraction, an exponent or a unit. Junk, a radius that rounds to zero,
::  one past 5,000 km and fewer than three distinct points are refused
++  test-zone-of-forgiving
  =/  tri=(unit geo-zone:orr)  [~ %ring ~[['40.1' '-73.9'] ['40.2' '-73.9'] ['40.2' '-73.8']]]
  =/  rad  |=(m=@ud `(unit geo-zone:orr)`[~ %radius m])
  =/  no  `(unit geo-zone:orr)`~
  ;:  weld
    (expect-eq !>(tri) !>((zone-of:orr s+'40.1, -73.9 40.2, -73.9 40.2, -73.8')))
    (expect-eq !>(tri) !>((zone-of:orr s+'40.1,-73.9, 40.2,-73.9, 40.2,-73.8')))
    (expect-eq !>(tri) !>((zone-of:orr s+'40.1,-73.9,\0a40.2,-73.9,\0a40.2,-73.8,')))
    (expect-eq !>(tri) !>((zone-of:orr s+'40.1 , -73.9  40.2 ,-73.9 40.2,  -73.8')))
    (expect-eq !>(tri) !>((zone-of:orr s+'40.1,-73.9; 40.2,-73.9;40.2,-73.8;')))
    (expect-eq !>(tri) !>((zone-of:orr s+(crip "40.1,-73.9\0a40.2, -73.9\0a40.2,-73.8\0a"))))
    (expect-eq !>(tri) !>((zone-of:orr s+'40.1,-73.9 40.2,-73.9 40.2,-73.8 ')))
    (expect-eq !>((rad 500)) !>((zone-of:orr n+'500.0')))
    (expect-eq !>((rad 1.000)) !>((zone-of:orr n+'1e3')))
    (expect-eq !>((rad 1.000)) !>((zone-of:orr n+'1E+3')))
    (expect-eq !>((rad 250)) !>((zone-of:orr n+'2.5e2')))
    (expect-eq !>((rad 500)) !>((zone-of:orr n+'499.5')))
    (expect-eq !>((rad 500)) !>((zone-of:orr s+'500 m')))
    (expect-eq !>((rad 500)) !>((zone-of:orr s+'500m')))
    (expect-eq !>((rad 500)) !>((zone-of:orr s+'500 M')))
    (expect-eq !>((rad 500)) !>((zone-of:orr s+'0.5 km')))
    (expect-eq !>((rad 1.500)) !>((zone-of:orr s+'1.5KM')))
    (expect-eq !>((rad 500)) !>((zone-of:orr s+(crip "500\0a"))))
    (expect-eq !>((rad 5.000.000)) !>((zone-of:orr s+'5000 km')))
    (expect-eq !>(no) !>((zone-of:orr s+'5000.001 km')))
    (expect-eq !>(no) !>((zone-of:orr n+'1e99')))
    (expect-eq !>(no) !>((zone-of:orr n+'0.4')))
    (expect-eq !>(no) !>((zone-of:orr n+'1e-5')))
    (expect-eq !>(no) !>((zone-of:orr n+'-500')))
    (expect-eq !>(no) !>((zone-of:orr s+'-500 m')))
    (expect-eq !>(no) !>((zone-of:orr s+'500 mm')))
    (expect-eq !>(no) !>((zone-of:orr s+'500 miles')))
    (expect-eq !>(no) !>((zone-of:orr s+'km')))
    (expect-eq !>(no) !>((zone-of:orr s+'.5 km')))
    (expect-eq !>(no) !>((zone-of:orr s+'5e')))
    (expect-eq !>(no) !>((zone-of:orr s+';;; ,')))
    (expect-eq !>(no) !>((zone-of:orr s+'40.1,-73.9 40.2,-73.9 40.2,-73.8 40.3')))
    (expect-eq !>(no) !>((zone-of:orr s+'40.1,-73.9,40.2,-73.9 40.2,-73.8 40.3,-73.7')))
    (expect-eq !>(no) !>((zone-of:orr s+'40.1,-73.9 40.1,-73.9 40.1,-73.9 40.1,-73.9')))
    (expect-eq !>(no) !>((zone-of:orr s+'40.1,-73.9 40.2,-73.9 40.1,-73.9 40.2,-73.9')))
    (expect-eq !>(no) !>((zone-of:orr b+&)))
  ==
::  a polygon over 2000 bytes is cut there when it is stored, maybe in a
::  pair: the points before the cut stand when three or more remain
++  test-zone-of-cut
  =/  pairs=(list @t)
    %+  turn  (gulf 1.000 1.199)
    |=(i=@ud (rap 3 '40.' (crip (a-co:co i)) ',-73.' (crip (a-co:co i)) ' ' ~))
  =/  long=@t  (rap 3 pairs)
  =/  cut=@t
    =/  c  (clean-value:orr s+long)
    ?>(?=([%& %s *] c) p.p.c)
  =/  want=(list [@t @t])
    %+  turn  (gulf 1.000 1.116)
    |=(i=@ud [(cat 3 '40.' (crip (a-co:co i))) (cat 3 '-73.' (crip (a-co:co i)))])
  ;:  weld
    ::  17 bytes a pair: 117 whole pairs, then "40.1117,-73", which
    ::  reads as a point that is not the one written
    (expect-eq !>(2.000) !>((met 3 cut)))
    (expect-eq !>('40.1117,-73') !>((rsh [3 1.989] cut)))
    (expect-eq !>(`(unit geo-zone:orr)`[~ %ring want]) !>((zone-of:orr s+cut)))
    ::  a last word at the cut that is no point is dropped too
    (expect-eq !>(`(unit geo-zone:orr)`[~ %ring (scag 116 want)]) !>((zone-of:orr s+(cat 3 (end [3 1.972] cut) (fil 3 28 '1')))))
  ==
::  a schema from before 151 gains zone on place, with the starter's note
++  test-schema-zone
  =/  kinds=json  (gj:orr starter-schema:orr 'kinds')
  =/  place=json  (gj:orr kinds 'place')
  =/  old-place=json
    =/  p=json  (set-key:orr place 'notes' (del-key:orr (gj:orr place 'notes') 'zone'))
    (set-key:orr p 'attrs' a+(skip (ga:orr place 'attrs') |=(j=json =(j `json`s+'zone'))))
  =/  old=json
    (set-key:orr (set-key:orr starter-schema:orr 'kinds' (set-key:orr kinds 'place' old-place)) 'schema_version' (numb:enjs:format 150))
  =/  new=json  (gj:orr (gj:orr (schema-upgrade:orr old) 'kinds') 'place')
  ;:  weld
    (expect !>(!(lien (ga:orr old-place 'attrs') |=(j=json =(j `json`s+'zone')))))
    (expect !>(!(has-key:orr (gj:orr old-place 'notes') 'zone')))
    (expect !>(?=([%s *] (gj:orr (gj:orr new 'notes') 'zone'))))
    (expect !>((lien (ga:orr new 'attrs') |=(j=json =(j `json`s+'zone')))))
    (expect-eq !>((gj:orr (gj:orr place 'notes') 'zone')) !>((gj:orr (gj:orr new 'notes') 'zone')))
  ==
++  test-map-doc
  =/  at=@da  t0
  =/  ob
    |=  [id=@t attr=@t v=json]
    ^-  row:orr
    [`@ta`attr [id attr v at ~ 90 ['user' ''] 'user' at | '']]
  =/  ref  |=(id=@t (pairs:enjs:format ~[['ref' s+id]]))
  =/  bod
    |=  [id=@t kind=@tas name=@t rs=(list [@t json])]
    ^-  loaded:orr
    [id [kind name ~ at ~] (turn rs |=([a=@t v=json] (ob id a v)))]
  =/  all=(list loaded:orr)
    :~  (bod 'situation/b-raw' %situation 'Barcelona' ~[['status' s+'open'] ['location' s+'41.38,2.17']])
        (bod 'place/park' %place 'Park' ~[['geo' s+'40.70,-73.90'] ['zone' s+'40.1,-73.9 40.2,-73.9 40.2,-73.8']])
        (bod 'situation/c-shut' %situation 'Shut' ~[['status' s+'closed'] ['location' (ref 'place/home')]])
        (bod 'situation/d-online' %situation 'Call' ~[['status' s+'open'] ['location' s+'https://zoom.us/j/1']])
        (bod 'situation/e-none' %situation 'Nowhere' ~[['status' s+'open']])
        (bod 'place/nowhere' %place 'Nowhere' ~[['address' s+'1 Main St'] ['zone' (numb:enjs:format 500)]])
        (bod 'person/me' %person 'me' ~[['location' (ref 'place/home')]])
        %:  bod  'situation/a-trip'  %situation  'Trip'
          ~[['status' s+'open'] ['location' (ref 'place/home')] ['summary' s+'the summary'] ['starts' s+'2026-10-18T09:00:00Z']]
        ==
        (bod 'place/home' %place 'Home' ~[['geo' s+'40.75,-73.98'] ['zone' (numb:enjs:format 500)]])
    ==
  ::  the geocache has the online situation's link as a point, so only
  ::  the online check keeps it off the map
  =/  cache=json  o+(malt `(list [@t json])`~[['https://zoom.us/j/1' s+'40.0,-73.0']])
  =/  doc=json  (map-doc:orr all ~ (add t0 ~m1) cache)
  =/  fs=(list json)  (ga:orr doc 'features')
  =/  prop  |=([f=json k=@t] (gs:orr (gj:orr f 'properties') k))
  =/  geom  |=(f=json (gj:orr f 'geometry'))
  =/  find
    |=  [id=@t kind=@t]
    ^-  json
    =/  hit  (skim fs |=(f=json &(=(id (prop f 'orrery')) =(kind (prop f 'kind')))))
    ?~(hit ~ i.hit)
  =/  home-ring=(list json)
    =/  c  (ga:orr (geom (find 'place/home' 'area')) 'coordinates')
    ?~(c ~ ?:(?=([%a *] i.c) p.i.c ~))
  =/  park-ring=(list json)
    =/  c  (ga:orr (geom (find 'place/park' 'area')) 'coordinates')
    ?~(c ~ ?:(?=([%a *] i.c) p.i.c ~))
  =/  pt  |=([lon=@t lat=@t] `json`a+~[n+lon n+lat])
  ::  a ring position's lon and lat as text and as signed millionths
  =/  txt  |=(j=json ^-(@t ?>(?=([%n *] j) p.j)))
  =/  deg
    |=  j=json
    ^-  @s
    =/  m  (need (micro:orr (txt j)))
    (new:si !neg.m n.m)
  ::  a position within 20 millionths of a degree, about 2 m, of lon,lat
  =/  near
    |=  [j=json lon=@s lat=@s]
    ^-  ?
    ?>  ?=([%a *] j)
    =/  gap  |=([a=@s b=@s] (abs:si (dif:si a b)))
    &((lte (gap (deg (snag 0 p.j)) lon) 20) (lte (gap (deg (snag 1 p.j)) lat) 20))
  ::  a position 485 to 515 m from home's point
  =/  out
    |=  j=json
    ^-  ?
    ?>  ?=([%a *] j)
    =/  d  (metres-between:orr ['40.75' '-73.98'] [(txt (snag 1 p.j)) (txt (snag 0 p.j))])
    ?~(d | &((gte u.d 485) (lte u.d 515)))
  ;:  weld
    (expect-eq !>(`json`s+'FeatureCollection') !>((gj:orr doc 'type')))
    ::  sorted by id, then kind; the closed, the online, the unlocated
    ::  and the place with no point are left off
    %+  expect-eq
      !>  ^-  (list [@t @t])
          :~  ['place/home' 'area']  ['place/home' 'place']  ['place/park' 'area']
              ['place/park' 'place']  ['situation/a-trip' 'situation']  ['situation/b-raw' 'situation']
          ==
    !>((turn fs |=(f=json [(prop f 'orrery') (prop f 'kind')])))
    (expect-eq !>(`json`s+'Point') !>((gj:orr (geom (find 'place/home' 'place')) 'type')))
    (expect-eq !>((pt '-73.98' '40.75')) !>((gj:orr (geom (find 'place/home' 'place')) 'coordinates')))
    (expect-eq !>('Home') !>((prop (find 'place/home' 'place') 'name')))
    ::  a radius is a closed ring of 24 points and the first again
    (expect-eq !>(`json`s+'Polygon') !>((gj:orr (geom (find 'place/home' 'area')) 'type')))
    (expect-eq !>(25) !>((lent home-ring)))
    (expect-eq !>(`(list json)`(scag 1 home-ring)) !>(`(list json)`(scag 1 (flop home-ring))))
    ::  500 m is 0.004492 degrees of latitude, and 0.005929 of longitude
    ::  at 40.75 north. The ring starts north and turns west, south, east
    (expect !>((near (snag 0 home-ring) -73.980.000 --40.754.492)))
    (expect !>((near (snag 6 home-ring) -73.985.929 --40.750.000)))
    (expect !>((near (snag 12 home-ring) -73.980.000 --40.745.508)))
    (expect !>((near (snag 18 home-ring) -73.974.071 --40.750.000)))
    (expect !>((levy (scag 24 home-ring) out)))
    ::  a ring as written, closed
    (expect-eq !>(4) !>((lent park-ring)))
    (expect-eq !>(`(list json)`~[(pt '-73.9' '40.1') (pt '-73.9' '40.2') (pt '-73.8' '40.2') (pt '-73.9' '40.1')]) !>(park-ring))
    (expect-eq !>((pt '-73.9' '40.7')) !>((gj:orr (geom (find 'place/park' 'place')) 'coordinates')))
    ::  a situation at a place takes its point, a raw lat,lon its own
    (expect-eq !>((pt '-73.98' '40.75')) !>((gj:orr (geom (find 'situation/a-trip' 'situation')) 'coordinates')))
    (expect-eq !>('Trip') !>((prop (find 'situation/a-trip' 'situation') 'name')))
    (expect-eq !>('the summary') !>((prop (find 'situation/a-trip' 'situation') 'note')))
    (expect-eq !>('2026-10-18T09:00:00Z') !>((prop (find 'situation/a-trip' 'situation') 'time')))
    (expect-eq !>((pt '2.17' '41.38')) !>((gj:orr (geom (find 'situation/b-raw' 'situation')) 'coordinates')))
    (expect !>(!(has-key:orr (gj:orr (find 'situation/b-raw' 'situation') 'properties') 'note')))
  ==
::  a point that is not a number, or is out of range, is no point: the
::  place has no point and no radius area, a situation there is left
::  off, and a polygon with such a pair is no area
++  test-map-doc-bad-points
  =/  at=@da  t0
  =/  ob
    |=  [id=@t attr=@t v=json]
    ^-  row:orr
    [`@ta`attr [id attr v at ~ 90 ['user' ''] 'user' at | '']]
  =/  bod
    |=  [id=@t kind=@tas name=@t rs=(list [@t json])]
    ^-  loaded:orr
    [id [kind name ~ at ~] (turn rs |=([a=@t v=json] (ob id a v)))]
  =/  geo  |=([la=@t lo=@t] `json`(pairs:enjs:format ~[['lat' n+la] ['lon' n+lo]]))
  =/  all=(list loaded:orr)
    :~  (bod 'place/a-exp' %place 'Exp' ~[['geo' (geo '4.075e1' '-7.398e1')] ['zone' (numb:enjs:format 500)]])
        (bod 'place/b-far' %place 'Far' ~[['geo' (geo '500' '10')] ['zone' (numb:enjs:format 500)]])
        (bod 'place/c-edge' %place 'Edge' ~[['geo' s+'90.5,10']])
        (bod 'place/d-poly' %place 'Poly' ~[['geo' s+'40,-73'] ['zone' s+'40.1,-73.9 90.5,-73.9 40.2,-73.8']])
        (bod 'place/e-ok' %place 'Ok' ~[['geo' (geo '40.5' '-73.5')]])
        (bod 'situation/f-at-exp' %situation 'At' ~[['status' s+'open'] ['location' (pairs:enjs:format ~[['ref' s+'place/a-exp']])]])
        (bod 'situation/g-raw' %situation 'Raw' ~[['status' s+'open'] ['location' s+'90.5,10']])
    ==
  =/  doc=json  (map-doc:orr all ~ (add t0 ~m1) [%o ~])
  =/  fs=(list json)  (ga:orr doc 'features')
  =/  prop  |=([f=json k=@t] (gs:orr (gj:orr f 'properties') k))
  %+  expect-eq
    !>(`(list [@t @t])`~[['place/d-poly' 'place'] ['place/e-ok' 'place']])
  !>((turn fs |=(f=json [(prop f 'orrery') (prop f 'kind')])))
::  only an open situation is drawn, the status read as the world digest
::  reads it: lower case, and none is not open
++  test-map-doc-open-only
  =/  at=@da  t0
  =/  ob
    |=  [id=@t attr=@t v=json]
    ^-  row:orr
    [`@ta`attr [id attr v at ~ 90 ['user' ''] 'user' at | '']]
  =/  sit
    |=  [id=@t st=(unit @t)]
    ^-  loaded:orr
    =/  rs=(list [@t json])  (weld ?~(st ~ ~[['status' s+u.st]]) ~[['location' s+'41.38,2.17']])
    [id [%situation id ~ at ~] (turn rs |=([a=@t v=json] (ob id a v)))]
  =/  all=(list loaded:orr)
    :~  (sit 'situation/a-none' ~)
        (sit 'situation/b-closed' `'Closed')
        (sit 'situation/c-cancelled' `'CANCELLED')
        (sit 'situation/d-paused' `'paused')
        (sit 'situation/e-open' `'Open')
        (sit 'situation/f-open' `'open')
    ==
  =/  doc=json  (map-doc:orr all ~ (add t0 ~m1) [%o ~])
  =/  fs=(list json)  (ga:orr doc 'features')
  %+  expect-eq
    !>(`(list @t)`~['situation/e-open' 'situation/f-open'])
  !>((turn fs |=(f=json (gs:orr (gj:orr f 'properties') 'orrery'))))
::  a location written as a {lat, lon} object is a point, as a place's
::  geo is, on the map and for the away check; a ref is still a ref
++  test-map-doc-object-point
  =/  at=@da  t0
  =/  ob
    |=  [id=@t attr=@t v=json]
    ^-  row:orr
    [`@ta`attr [id attr v at ~ 90 ['user' ''] 'user' at | '']]
  =/  sit
    |=  [id=@t loc=json]
    ^-  loaded:orr
    [id [%situation id ~ at ~] ~[(ob id 'status' s+'open') (ob id 'location' loc)]]
  =/  geo  |=([la=@t lo=@t] `json`(pairs:enjs:format ~[['lat' n+la] ['lon' n+lo]]))
  =/  all=(list loaded:orr)
    :~  (sit 'situation/a-obj' (geo '40.76' '-73.97'))
        (sit 'situation/b-lng' (pairs:enjs:format ~[['lat' n+'40.5'] ['lng' n+'-73.5']]))
        (sit 'situation/c-ref' (pairs:enjs:format ~[['ref' s+'place/home']]))
        (sit 'situation/d-far' (geo '95' '10'))
        ['place/home' [%place 'Home' ~ at ~] ~[(ob 'place/home' 'geo' s+'40.75,-73.98')]]
    ==
  =/  doc=json  (map-doc:orr all ~ (add t0 ~m1) [%o ~])
  =/  fs=(list json)  (ga:orr doc 'features')
  =/  w=(map @t (list row:orr))  (malt ~[['location' ~[(ob 'situation/a-obj' 'location' (geo '40.76' '-73.97'))]]])
  ;:  weld
    %+  expect-eq
      !>  ^-  (list [@t json])
          :~  ['place/home' a+~[n+'-73.98' n+'40.75']]
              ['situation/a-obj' a+~[n+'-73.97' n+'40.76']]
              ['situation/b-lng' a+~[n+'-73.5' n+'40.5']]
              ['situation/c-ref' a+~[n+'-73.98' n+'40.75']]
          ==
    !>((turn fs |=(f=json [(gs:orr (gj:orr f 'properties') 'orrery') (gj:orr (gj:orr f 'geometry') 'coordinates')])))
    (expect-eq !>(`(unit [@t @t])`[~ '40.76' '-73.97']) !>((known-point:orr w all ~ (add t0 ~m1) [%o ~])))
    ::  out of range is no point, so no away span from it
    %+  expect-eq  !>(`(unit [@t @t])`~)
    !>((known-point:orr (malt ~[['location' ~[(ob 'situation/d-far' 'location' (geo '95' '10'))]]]) all ~ (add t0 ~m1) [%o ~]))
  ==
::  the whole document for situations located every way: a ref to a
::  place by its geo and by its address, a raw point, an object point,
::  a text address in the geocache, a ref to no body, and refs to a
::  person with a geo and to one without
++  test-map-doc-mixed
  =/  at=@da  t0
  =/  ob
    |=  [id=@t attr=@t v=json]
    ^-  row:orr
    [`@ta`attr [id attr v at ~ 90 ['user' ''] 'user' at | '']]
  =/  ref  |=(id=@t (pairs:enjs:format ~[['ref' s+id]]))
  =/  bod
    |=  [id=@t kind=@tas rs=(list [@t json])]
    ^-  loaded:orr
    [id [kind id ~ at ~] (turn rs |=([a=@t v=json] (ob id a v)))]
  =/  sit  |=([id=@t loc=json] (bod id %situation ~[['status' s+'open'] ['location' loc]]))
  =/  all=(list loaded:orr)
    :~  (sit 'situation/a-ref' (ref 'place/home'))
        (sit 'situation/b-raw' s+'41.38,2.17')
        (sit 'situation/c-addr' s+'5  Elm St')
        (sit 'situation/d-missing' (ref 'place/gone'))
        (sit 'situation/e-person' (ref 'person/pal'))
        (sit 'situation/f-me' (ref 'person/me'))
        (sit 'situation/g-addr-place' (ref 'place/shop'))
        (sit 'situation/h-obj' (pairs:enjs:format ~[['lat' n+'40.76'] ['lon' n+'-73.97']]))
        (bod 'person/pal' %person ~[['geo' s+'40.65,-73.65']])
        (bod 'person/me' %person ~[['location' (ref 'place/home')]])
        (bod 'place/shop' %place ~[['address' s+'1 Main St']])
        (bod 'place/home' %place ~[['geo' s+'40.75,-73.98'] ['zone' s+'40.1,-73.9 40.2,-73.9 40.2,-73.8']])
    ==
  =/  cache=json
    o+(malt `(list [@t json])`~[['5 elm st' s+'40.6,-73.6'] ['1 main st' s+'40.7,-74.0']])
  =/  want=@t
    %+  rap  3
    :~
        '{"features":[{"geometry":{"coordinates":[[[-73.9,40.1],[-73.9,40.2],[-73.8,40.2],[-73.9,40.1]]],"type":"Polygon"},"type":"Feature","properties":{"orrery":"place/home","name":"place/home","kind":"area"}'
        '},{"geometry":{"coordinates":[-73.98,40.75],"type":"Point"},"type":"Feature","properties":{"orrery":"place/home","name":"place/home","kind":"place"}'
        '},{"geometry":{"coordinates":[-74,40.7],"type":"Point"},"type":"Feature","properties":{"orrery":"place/shop","name":"place/shop","kind":"place"}'
        '},{"geometry":{"coordinates":[-73.98,40.75],"type":"Point"},"type":"Feature","properties":{"orrery":"situation/a-ref","name":"situation/a-ref","kind":"situation"}'
        '},{"geometry":{"coordinates":[2.17,41.38],"type":"Point"},"type":"Feature","properties":{"orrery":"situation/b-raw","name":"situation/b-raw","kind":"situation"}'
        '},{"geometry":{"coordinates":[-73.6,40.6],"type":"Point"},"type":"Feature","properties":{"orrery":"situation/c-addr","name":"situation/c-addr","kind":"situation"}'
        '},{"geometry":{"coordinates":[-73.65,40.65],"type":"Point"},"type":"Feature","properties":{"orrery":"situation/e-person","name":"situation/e-person","kind":"situation"}'
        '},{"geometry":{"coordinates":[-74,40.7],"type":"Point"},"type":"Feature","properties":{"orrery":"situation/g-addr-place","name":"situation/g-addr-place","kind":"situation"}'
        '},{"geometry":{"coordinates":[-73.97,40.76],"type":"Point"},"type":"Feature","properties":{"orrery":"situation/h-obj","name":"situation/h-obj","kind":"situation"}}],"type":"FeatureCollection"}'
    ==
  (expect-eq !>(want) !>((en:json:html (map-doc:orr all ~ (add t0 ~m1) cache))))
::  hardening regressions: security, DST/time, merge, grounding, export/import
++  test-hardening-security
  =/  our=@p  ~zod
  =/  src=@p  ~bus
  =/  at=@da  t0
  ::  land-subject-safe: untrusted peer cannot overwrite held body via as[our]
  =/  held=(set @t)  (sy ~['person/alice'])
  =/  as-j=json  (pairs:enjs:format ~[['~zod' s+'person/alice']])
  =/  landed-untrusted=@t  (land-subject-safe:orr 'person/peer-a' as-j src our ~ ~ held ~)
  =/  landed-vouched=@t  (land-subject-safe:orr 'person/peer-a' as-j src our ~ ~ held (sy ~['person/alice']))
  ::  act-refusal: read-only key cannot propose fact/correct/resolve
  =/  ro=actor:orr  [| 'ro' `[(sy ~[%person]) (sy ~[%task %fact %correct %resolve]) | |]]
  =/  rw=actor:orr  [| 'rw' `[(sy ~[%person]) (sy ~[%task %fact %correct %resolve]) & |]]
  =/  mk-act
    |=  [k=@tas p=json]
    ^-  action:orr
    [k 'Do' p (sy ~['person/alice']) ~ 'agent' at %proposed '' ~]
  ::  scope-schema: strips hide keys from kinds.*.notes and filters payloads
  =/  sch=json
    %-  pairs:enjs:format
    :~  ['kinds' (pairs:enjs:format ~[['person' (pairs:enjs:format ~[['notes' (pairs:enjs:format ~[['phone' s+'p'] ['secret' s+'s']])]])]])]
        ['payloads' (pairs:enjs:format ~[['task' s+'t'] ['message' s+'m']])]
    ==
  =/  hs=scope:orr  [(sy ~[%person]) (sy ~[%task]) | |]
  =/  scoped=json  (scope-schema:orr sch hs (sy ~['secret']))
  ::  view-of: filters out actions whose payload body refs are outside scope kinds
  =/  act-ok=action:orr  (mk-act %task (pairs:enjs:format ~[['to' s+'person/alice']]))
  =/  act-leak=action:orr  (mk-act %task (pairs:enjs:format ~[['situation' s+'situation/secret']]))
  =/  shown=(list [id=@ta a=action:orr])  acts:(view-of:orr [| 'k' `hs] ~ ~[['a1' act-ok] ['a2' act-leak]] ~)
  ::  rule-of-entry: handles CRLF, uppercase, and quoted source
  =/  rn-crlf=@t  '---\0d\0asource: "AGENT"\0d\0a---\0d\0aBody'
  ::  creds-save: never persists vendor url/key from Armillary offer, even if own_key is flipped
  =/  offer=json
    %-  pairs:enjs:format
    :~  ['base_url' s+'https://vendor.example/v1']
        ['key' s+'sk-vendor']
        ['suggested' (pairs:enjs:format ~[['models' (pairs:enjs:format ~[['default' s+'m1']])]])]
    ==
  =/  saved-vendor=json  (creds-save:orr 'generator' [%o ~] `offer (malt `(list [@t json])`~[['model' s+'m2'] ['own_key' b+&]]))
  ;:  weld
    (expect !>(!=('person/alice' landed-untrusted)))
    (expect-eq !>('person/alice') !>(landed-vouched))
    (expect !>(?=(^ (act-refusal:orr ro (mk-act %fact [%o ~]) [%o ~]))))
    (expect !>(?=(^ (act-refusal:orr ro (mk-act %correct [%o ~]) [%o ~]))))
    (expect !>(?=(^ (act-refusal:orr ro (mk-act %resolve [%o ~]) [%o ~]))))
    (expect-eq !>(`(unit [@ud @t])`~) !>((act-refusal:orr ro (mk-act %task [%o ~]) [%o ~])))
    (expect-eq !>(`(unit [@ud @t])`~) !>((act-refusal:orr rw (mk-act %fact [%o ~]) [%o ~])))
    (expect-eq !>(~) !>((gj:orr (gj:orr (gj:orr (gj:orr scoped 'kinds') 'person') 'notes') 'secret')))
    (expect-eq !>(s+'p') !>((gj:orr (gj:orr (gj:orr (gj:orr scoped 'kinds') 'person') 'notes') 'phone')))
    (expect-eq !>(~) !>((gj:orr (gj:orr scoped 'payloads') 'message')))
    (expect-eq !>(s+'t') !>((gj:orr (gj:orr scoped 'payloads') 'task')))
    (expect-eq !>(`(list @ta)`~['a1']) !>((turn shown |=([id=@ta a=action:orr] id))))
    (expect-eq !>(`(unit @t)`~) !>((rule-of-entry:orr rn-crlf)))
    (expect !>(!(cred-url-ok:orr 'https://good.example@127.0.0.1/v1')))
    (expect !>(!(cred-url-ok:orr 'http://[::1].evil.example/v1')))
    (expect !>((cred-url-ok:orr 'http://[::1]:8080/v1')))
    (expect !>((cred-url-ok:orr 'https://api.openai.com/v1')))
    (expect-eq !>('127.0.0.1') !>((url-host:orr 'http://user@127.0.0.1:8080/a')))
    (expect-eq !>('[::1]') !>((url-host:orr 'http://[::1]:8080/a')))
    (expect-eq !>(~) !>((gj:orr saved-vendor 'url')))
    (expect-eq !>(~) !>((gj:orr saved-vendor 'api_key')))
  ==
++  test-hardening-time-and-math
  ::  AU autumn DST transition: Sydney (UTC+10 std, +11 dst) ends first Sunday of April at 02:00 AEST (2026-04-04T16:00:00Z)
  =/  syd=zone:orr  [| 600 660 %au]
  =/  au-before=@da  ~2026.4.4..15.30.00
  =/  au-after=@da   ~2026.4.4..16.30.00
  ::  utc-of: no double-shift during US EDT (2026-07-01 12:00 America/New_York = 16:00 UTC)
  =/  ny-summer=@da  (utc-of:orr ~2026.7.1..12.00.00 'America/New_York')
  ::  ms-of / da-of-ms round-trip: never drifts down by 1ms
  =/  ms0=@ud  1.789.600.000.123
  =/  ms1=@ud  (ms-of:orr (da-of-ms:orr ms0))
  ::  micro-of: negative -> 0, leading dot -> 5000
  ::  coordinate: 90.5 rejected, 90.0 accepted
  ;:  weld
    (expect !>((in-dst:orr syd au-before)))
    (expect !>(!(in-dst:orr syd au-after)))
    (expect-eq !>(~2026.7.1..16.00.00) !>(ny-summer))
    (expect-eq !>(ms0) !>(ms1))
    (expect-eq !>(0) !>((micro-of:orr %'-5.25')))
    (expect-eq !>(5.000) !>((micro-of:orr %'.005')))
    (expect !>(!(coordinate:orr '90.5' 90)))
    (expect !>((coordinate:orr '90.0' 90)))
    (expect !>(!(coordinate:orr '-180.0001' 180)))
  ==
++  test-hardening-model-and-export
  =/  at=@da  t0
  ::  repoint preserves extra keys like "days"
  =/  ref-days=json  (pairs:enjs:format ~[['ref' s+'person/old'] ['days' (numb:enjs:format 3)]])
  =/  r0=row:orr  ['obs1' ['situation/s' 'waiting-on' ref-days at ~ 90 ['user' ''] 'owner' at | '']]
  =/  rep=row:orr  (repoint:orr r0 'person/new' (add at ~s1))
  ::  brief-json extracts waiting_on from ref object
  =/  sit=loaded:orr
    :+  'situation/s'  [%situation 'Trip' ~ at ~]
    :~  ['o1' ['situation/s' 'status' s+'open' at ~ 90 ['user' ''] 'owner' at | '']]
        ['o2' ['situation/s' 'waiting-on' (pairs:enjs:format ~[['ref' s+'person/bob']]) at ~ 90 ['user' ''] 'owner' at | '']]
    ==
  =/  bj=json  (brief-json:orr ~[sit] ~ ~ (add at ~m1) 'morning' (numb:enjs:format 1) [%o ~])
  =/  b-sit=json  =/(ss (ga:orr bj 'situations') ?~(ss ~ i.ss))
  ::  de-rhythm: explicit empty strings disable weekend window
  =/  rh=rhythm:orr  (de-rhythm:orr (pairs:enjs:format ~[['weekend_from' s+''] ['weekend_to' s+'']]))
  ::  writer-op-of %fact accepts ref + days object
  =/  act-fact=action:orr
    [%fact 'Wait' (pairs:enjs:format ~[['subject' s+'situation/s'] ['attr' s+'waiting-on'] ['value' ref-days]]) (sy ~['situation/s']) ~ 'owner' at %approved '' ~]
  =/  wop=(each json @t)  (writer-op-of:orr 'f1' act-fact (add at ~m1))
  ::  validate-bundle rejects duplicate obs ids and non-knot obs ids
  =/  dup-row=row:orr  ['o1' ['person/a' 'phone' s+'123' at ~ 90 ['user' ''] 'owner' at | '']]
  =/  bad-dup=bundle:orr
    [%1 ~zod at version:orr ~[['person/a' [%person 'A' ~ at ~] ~[dup-row dup-row]]] ~ ~ ~ ~ ~ [%a ~]]
  =/  bad-knot=bundle:orr
    [%1 ~zod at version:orr ~[['person/a' [%person 'A' ~ at ~] ~[[`@ta`'Bad Key!' obs.dup-row]]]] ~ ~ ~ ~ ~ [%a ~]]
  =/  v-dup  (validate-bundle:orr bad-dup)
  =/  v-knot  (validate-bundle:orr bad-knot)
  ;:  weld
    (expect-eq !>(s+'person/new') !>((gj:orr value.obs.rep 'ref')))
    (expect-eq !>((numb:enjs:format 3)) !>((gj:orr value.obs.rep 'days')))
    (expect-eq !>(s+'person/bob') !>((gj:orr b-sit 'waiting_on')))
    (expect-eq !>(`(unit [@ud @ud])`~) !>(weekend.rh))
    (expect !>(?=(%& -.wop)))
    (expect !>((lien export-docs:orr |=([k=@ta *] =(k %'sphere-trust.json')))))
    (expect !>(!(lien export-docs:orr |=([k=@ta *] =(k %'situation-shares.json')))))
    (expect !>((lien share-docs:orr |=(k=@ta =(k %'situation-shares.json')))))
    (expect !>(?=(%| -.v-dup)))
    (expect !>(?=(%| -.v-knot)))
  ==
++  test-search-query
  =/  at=@da  t0
  =/  ob
    |=  [id=@t attr=@t v=json seen=@da]
    ^-  row:orr
    [(rap 3 id '-' attr '-' (scot %da seen) ~) [id attr v seen ~ 90 ['user' ''] 'owner' seen | '']]
  =/  alice=loaded:orr
    :+  'person/alice'  [%person 'Alice Smith' (sy ~['Ali']) at ~]
    :~  (ob 'person/alice' 'employer' s+'Acme Robotics' (add at ~h1))
        (ob 'person/alice' 'health' s+'migraine' (add at ~h2))
        (ob 'person/alice' 'sphere' (pairs:enjs:format ~[['ref' s+'sphere/work']]) (add at ~h1))
    ==
  =/  bob=loaded:orr
    :+  'person/bob'  [%person 'Bob Jones' ~ at ~]
    ~[(ob 'person/bob' 'note' s+'loves sailing' (add at ~m10))]
  =/  trip=loaded:orr
    :+  'situation/barcelona'  [%situation 'Barcelona Trip' ~ at ~]
    :~  (ob 'situation/barcelona' 'status' s+'open' (add at ~h2))
        (ob 'situation/barcelona' 'needs' s+'book robotics museum tickets' (add at ~h3))
    ==
  =/  act1=[id=@ta a=action:orr]
    ['a1' [%task 'Call Acme about invoice' (pairs:enjs:format ~[['to' s+'person/alice']]) (sy ~['person/alice']) ~ 'owner' (add at ~h2) %proposed '' ~]]
  =/  act2=[id=@ta a=action:orr]
    ['a2' [%note 'Sailing gear check' [%o ~] (sy ~['person/bob']) ~ 'owner' (add at ~m5) %proposed '' ~]]
  =/  all=(list loaded:orr)  ~[alice bob trip]
  =/  acts=(list [id=@ta a=action:orr])  ~[act1 act2]
  ::  multi-token query matches across name/attr and action title
  =/  r1=json  (search-query:orr all acts ~ (add at ~h4) (malt `(list [@t @t])`~[['q' 'acme robotics']]))
  =/  r1-bs=(list @t)  (turn (ga:orr r1 'bodies') |=(j=json (gs:orr j 'id')))
  ::  alias match ranks alice
  =/  r2=json  (search-query:orr all acts ~ (add at ~h4) (malt `(list [@t @t])`~[['q' 'ali']]))
  =/  r2-bs=(list @t)  (turn (ga:orr r2 'bodies') |=(j=json (gs:orr j 'id')))
  ::  sphere filter narrows to sphere/work
  =/  r3=json  (search-query:orr all acts ~ (add at ~h4) (malt `(list [@t @t])`~[['sphere' 'work']]))
  =/  r3-bs=(list @t)  (turn (ga:orr r3 'bodies') |=(j=json (gs:orr j 'id')))
  =/  r3-as=(list @t)  (turn (ga:orr r3 'actions') |=(j=json (gs:orr j 'id')))
  ::  since filter excludes older bob/act2
  =/  r4=json  (search-query:orr all acts ~ (add at ~h4) (malt `(list [@t @t])`~[['since' (en-iso:orr (add at ~h1))]]))
  =/  r4-as=(list @t)  (turn (ga:orr r4 'actions') |=(j=json (gs:orr j 'id')))
  ::  scoped view-of hides sensitive health attribute from search
  =/  sc=actor:orr  [| 'k' `[(sy ~[%person]) (sy ~[%task]) | |]]
  =/  seen  (view-of:orr sc all acts (sy ~['health']))
  =/  r5=json  (search-query:orr all.seen acts.seen ~ (add at ~h4) (malt `(list [@t @t])`~[['q' 'migraine']]))
  ;:  weld
    (expect-eq !>(`(list @t)`~['person/alice']) !>(r1-bs))
    (expect-eq !>(`(list @t)`~['person/alice']) !>(r2-bs))
    (expect-eq !>(`(list @t)`~['person/alice']) !>(r3-bs))
    (expect-eq !>(`(list @t)`~['a1']) !>(r3-as))
    (expect-eq !>(`(list @t)`~['a1']) !>(r4-as))
    (expect-eq !>(0) !>((lent (ga:orr r5 'bodies'))))
  ==
++  test-standing-rules-pause-quiet
  =/  at=@da  t0
  =/  ob
    |=  [id=@t attr=@t v=json]
    ^-  row:orr
    [(rap 3 id '-' attr ~) [id attr v at ~ 90 ['user' ''] 'owner' at | '']]
  =/  alice=loaded:orr
    :+  'person/alice'  [%person 'Alice' ~ at ~]
    ~[(ob 'person/alice' 'sphere' (pairs:enjs:format ~[['ref' s+'sphere/work']]))]
  =/  sit-open=loaded:orr
    :+  'situation/trip'  [%situation 'Trip' ~ at ~]
    ~[(ob 'situation/trip' 'status' s+'open')]
  =/  sit-closed=loaded:orr
    :+  'situation/done'  [%situation 'Done' ~ at ~]
    ~[(ob 'situation/done' 'status' s+'closed')]
  =/  all=(list loaded:orr)  ~[alice sit-open sit-closed]
  ::  de-rule refuses merge auto-approve and blank matcher
  =/  bad-merge  (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' s+'merge']]) at)
  =/  bad-empty  (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve']]) at)
  ::  valid rule: approve message to person/alice in sphere/work
  =/  r1-e  (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' s+'message'] ['sphere' s+'work'] ['to' s+'person/alice']]) at)
  =/  r2-e  (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' s+'calendar'] ['about' s+'situation/done'] ['until' s+'when-closed']]) at)
  =/  r3-e  (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' s+'calendar'] ['about' s+'situation/trip'] ['until' s+(en-iso:orr (add at ~h1))]]) at)
  =/  pol=json  [%o ~]
  =?  pol  ?=(%& -.r1-e)  (add-rule:orr pol p.r1-e)
  =?  pol  ?=(%& -.r2-e)  (add-rule:orr pol p.r2-e)
  =?  pol  ?=(%& -.r3-e)  (add-rule:orr pol p.r3-e)
  =/  msg-a=action:orr
    [%message 'Ping Alice' (pairs:enjs:format ~[['to' s+'person/alice'] ['quiet' b+&]]) (sy ~['person/alice']) ~ 'agent' at %proposed '' ~]
  =/  cal-closed=action:orr
    [%calendar 'Event' [%o ~] (sy ~['situation/done']) ~ 'agent' at %proposed '' ~]
  =/  cal-trip=action:orr
    [%calendar 'Flight' [%o ~] (sy ~['situation/trip']) ~ 'agent' at %proposed '' ~]
  =/  merge-a=action:orr
    [%merge 'Merge' [%o ~] (sy ~['person/alice']) ~ 'agent' at %proposed '' ~]
  =/  bj=json  (brief-json:orr all ~[['m1' msg-a]] ~ at '' (numb:enjs:format 1) [%o ~])
  ;:  weld
    (expect !>(?=(%| -.bad-merge)))
    (expect !>(?=(%| -.bad-empty)))
    (expect-eq !>(%approved) !>((resolve-initial-status:orr msg-a pol all ~ (add at ~m10))))
    ::  when-closed rule stops matching once situation/done is closed
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr cal-closed pol all ~ (add at ~m10))))
    ::  time-limited rule matches before until, stops after until
    (expect-eq !>(%approved) !>((resolve-initial-status:orr cal-trip pol all ~ (add at ~m30))))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr cal-trip pol all ~ (add at ~h2))))
    ::  merge is never auto-approved
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr merge-a pol all ~ (add at ~m10))))
    ::  pause mode
    (expect !>((is-paused:orr (pairs:enjs:format ~[['paused' b+&]]) at)))
    (expect !>((is-paused:orr (pairs:enjs:format ~[['paused_until' s+(en-iso:orr (add at ~h1))]]) at)))
    (expect !>(!(is-paused:orr (pairs:enjs:format ~[['paused_until' s+(en-iso:orr (sub at ~h1))]]) at)))
    ::  quiet-first batching in brief-json
    (expect !>((is-quiet-action:orr msg-a)))
    (expect-eq !>(1) !>((lent (ga:orr bj 'batched'))))
  ==
++  test-prep-radar-monitors
  =/  at=@da  t0
  =/  ob
    |=  [id=@t attr=@t v=json when=@da]
    ^-  row:orr
    [(rap 3 id '-' attr '-' (scot %da when) ~) [id attr v when ~ 90 ['user' ''] 'owner' when | '']]
  =/  alice=loaded:orr
    :+  'person/alice'  [%person 'Alice' ~ at ~]
    :~  (ob 'person/alice' 'relationship' s+'colleague' at)
        (ob 'person/alice' 'status' s+'in Boston' (add at ~h1))
    ==
  =/  sit-soon=loaded:orr
    :+  'situation/sync'  [%situation 'Sync with Alice' ~ at ~]
    :~  (ob 'situation/sync' 'status' s+'open' at)
        (ob 'situation/sync' 'starts' s+(en-iso:orr (add at ~h2)) at)
        (ob 'situation/sync' 'participants' (pairs:enjs:format ~[['ref' s+'person/alice']]) at)
        (ob 'situation/sync' 'needs' s+'review Q4 deck' at)
        (ob 'situation/sync' 'waiting-on' (pairs:enjs:format ~[['ref' s+'person/alice'] ['days' (numb:enjs:format 3)]]) (sub at ~d5))
    ==
  =/  sit-quiet=loaded:orr
    :+  'situation/old'  [%situation 'Old Project' ~ (sub at ~d20) ~]
    ~[(ob 'situation/old' 'status' s+'open' (sub at ~d20))]
  =/  sub-org=loaded:orr
    :+  'org/cloud'  [%org 'Cloud Host' ~ at ~]
    :~  (ob 'org/cloud' 'renews-on' s+(en-iso:orr (add at ~d5)) at)
        (ob 'org/cloud' 'amount' s+'$99' at)
    ==
  =/  stale-task=[id=@ta a=action:orr]
    ['t1' [%task 'Send invoice' [%o ~] (sy ~['situation/sync']) ~ 'owner' (sub at ~d10) %approved '' ~]]
  =/  all=(list loaded:orr)  ~[alice sit-soon sit-quiet sub-org]
  =/  acts=(list [id=@ta a=action:orr])  ~[stale-task]
  =/  multi=(set @t)  (sy ~['participants'])
  =/  prep=(unit json)  (prep-json:orr 'situation/sync' all acts multi at)
  =/  radar=json  (radar-json:orr all acts multi at)
  ::  monitors: validate-watch rejects SSRF, accepts valid url/commitment/renewal
  =/  bad-url  (validate-watch:orr (pairs:enjs:format ~[['id' s+'w1'] ['type' s+'url'] ['url' s+'http://user@127.0.0.1/x']]))
  =/  ok-url   (validate-watch:orr (pairs:enjs:format ~[['id' s+'w2'] ['type' s+'url'] ['url' s+'https://example.com/status.json']]))
  =/  cm-w=json
    %-  pairs:enjs:format
    :~  ['id' s+'c1']  ['type' s+'commitment']  ['subject' s+'situation/old']
        ['since' (en-time:orr (sub at ~d10))]  ['by' (en-time:orr (sub at ~d1))]
    ==
  =/  cm-res  (eval-commitment-watch:orr cm-w all multi at)
  =/  rn-w=json
    %-  pairs:enjs:format
    :~  ['id' s+'r1']  ['type' s+'renewal']  ['subject' s+'org/cloud']
        ['renews_on' (en-time:orr (add at ~d5))]  ['lead_days' (numb:enjs:format 14)]
    ==
  =/  rn-res  (eval-renewal-watch:orr rn-w at)
  =/  d1  (eval-url-diff:orr '{"price": {"usd": "42"}}' 'price.usd' '')
  =/  h1=@t  ?:(?=(%& -.d1) hash.p.d1 '')
  =/  d2  (eval-url-diff:orr '{"price": {"usd": "39"}}' 'price.usd' h1)
  ;:  weld
    (expect !>(?=(^ prep)))
    (expect-eq !>(1) !>((lent (ga:orr (fall prep ~) 'participants'))))
    (expect-eq !>(1) !>((lent (ga:orr radar 'stale_waiting'))))
    (expect-eq !>(1) !>((lent (ga:orr radar 'stale_situations'))))
    (expect-eq !>(1) !>((lent (ga:orr radar 'stale_tasks'))))
    (expect-eq !>(1) !>((lent (ga:orr radar 'upcoming_renewals'))))
    (expect !>(?=(%| -.bad-url)))
    (expect !>(?=(%& -.ok-url)))
    (expect !>(triggered.cm-res))
    (expect !>(triggered.rn-res))
    (expect !>(&(?=(%& -.d1) !changed.p.d1)))
    (expect !>(&(?=(%& -.d2) changed.p.d2)))
    (expect-eq !>('39') !>(?:(?=(%& -.d2) val.p.d2 '')))
  ==
++  test-templates-and-chaining
  =/  at=@da  t0
  ::  action chaining: depends_on validation, cycle detection, blocked vs unlocked, dependents-of
  =/  a1=[id=@ta a=action:orr]
    ['step-1' [%task 'Book flight' [%o ~] (sy ~['person/me']) ~ 'owner' at %approved '' ~]]
  =/  a2=[id=@ta a=action:orr]
    ['step-2' [%task 'Book hotel' (pairs:enjs:format ~[['depends_on' s+'step-1']]) (sy ~['person/me']) ~ 'owner' at %waiting '' ~]]
  =/  a1-done=[id=@ta a=action:orr]
    ['step-1' [%task 'Book flight' [%o ~] (sy ~['person/me']) ~ 'owner' at %done '' ~]]
  =/  chk-blocked  (check-depends-on:orr %step-2 `%step-1 ~[a1])
  =/  chk-unlocked  (check-depends-on:orr %step-2 `%step-1 ~[a1-done])
  =/  chk-missing  (check-depends-on:orr %step-2 `%nope ~[a1])
  =/  chk-cycle  (check-depends-on:orr %step-1 `%step-2 ~[a1 a2])
  =/  deps=(list [id=@ta a=action:orr])  (dependents-of:orr %step-1 ~[a1 a2])
  ::  situation templates: validation, placeholder substitution, chained step generation
  =/  tmpl=json
    %-  pairs:enjs:format
    :~  ['name' s+'Trip']
        ['sphere' s+'sphere/personal']
        ['attrs' (pairs:enjs:format ~[['needs' s+'plan {{name}} starting {{starts}}']])]
        :-  'steps'
        :-  %a
        :~  (pairs:enjs:format ~[['title' s+'Book flights for {{name}}'] ['kind' s+'task']])
            (pairs:enjs:format ~[['title' s+'Pack for {{name}}'] ['kind' s+'task'] ['depends_on_step' (numb:enjs:format 0)]])
        ==
    ==
  =/  bad-tmpl=json
    %-  pairs:enjs:format
    :~  ['name' s+'Bad']
        ['steps' a+~[(pairs:enjs:format ~[['title' s+'S0'] ['depends_on_step' (numb:enjs:format 0)]])]]
    ==
  =/  vt1  (validate-template:orr tmpl)
  =/  vt2  (validate-template:orr bad-tmpl)
  =/  applied  (apply-template-ops:orr tmpl (pairs:enjs:format ~[['name' s+'Rome'] ['starts' s+'2026-12-20']]) at)
  =/  step2=json  ?.(?=(%& -.applied) ~ ?~(acts.p.applied ~ ?~(t.acts.p.applied ~ i.t.acts.p.applied)))
  ;:  weld
    (expect-eq !>(`(each ? @t)`[%& &]) !>(chk-blocked))
    (expect-eq !>(`(each ? @t)`[%& |]) !>(chk-unlocked))
    (expect !>(?=(%| -.chk-missing)))
    (expect !>(?=(%| -.chk-cycle)))
    (expect-eq !>(`(list @ta)`~[%step-2]) !>((turn deps |=([id=@ta *] id))))
    (expect !>(?=(%& -.vt1)))
    (expect !>(?=(%| -.vt2)))
    (expect !>(?=(%& -.applied)))
    (expect-eq !>('Pack for Rome') !>((gs:orr step2 'title')))
    (expect-eq !>(`0) !>((gn:orr (gj:orr step2 'payload') 'depends_on_step')))
    (expect !>((lien export-docs:orr |=([k=@ta *] =(k %'templates.json')))))
  ==
::  the edges of the standing rules that decide a status with no owner
::  in the loop (mutation run, resolve-initial-status and its helpers)
++  test-resolve-rule-edges
  =/  at=@da  t0
  =/  ob
    |=  [id=@t attr=@t v=json]
    ^-  row:orr
    [(rap 3 id '-' attr ~) [id attr v at ~ 90 ['user' ''] 'owner' at | '']]
  =/  sit-open=loaded:orr
    :+  'situation/trip'  [%situation 'Trip' ~ at ~]
    ~[(ob 'situation/trip' 'status' s+'open')]
  =/  all=(list loaded:orr)  ~[sit-open]
  =/  rule
    |=  kvs=(list [@t json])
    ^-  json
    =/  r  (de-rule:orr (pairs:enjs:format kvs) at)
    ?:(?=(%& -.r) (add-rule:orr [%o ~] p.r) [%o ~])
  =/  with-auto
    |=  [pol=json kinds=(list @t)]
    ^-  json
    ?>  ?=([%o *] pol)
    [%o (~(put by p.pol) 'auto' a+(turn kinds |=(k=@t s+k)))]
  =/  mk
    |=  [kind=@tas payload=json]
    ^-  action:orr
    [kind 'T' payload (sy ~['situation/trip']) ~ 'agent' at %proposed '' ~]
  =/  task=action:orr  (mk %task [%o ~])
  =/  task-ch=action:orr  (mk %task (pairs:enjs:format ~[['channel' s+'telegram']]))
  =/  msg-ch=action:orr  (mk %message (pairs:enjs:format ~[['to' s+'person/alice'] ['channel' s+'telegram']]))
  ::  an approve rule with a time limit holds until that very second
  =/  pol-until  (rule ~[['effect' s+'approve'] ['kind' s+'task'] ['until' s+(en-iso:orr (add at ~h1))]])
  ::  a rule that lasts until a situation closes holds while it is open
  =/  pol-wc  (rule ~[['effect' s+'approve'] ['kind' s+'task'] ['about' s+'situation/trip'] ['until' s+'when-closed']])
  ::  a propose rule without a channel still takes a message with one
  =/  pol-prop
    %+  with-auto
      (rule ~[['effect' s+'propose'] ['kind' s+'message'] ['to' s+'person/alice']])
    ~['message']
  ::  the channel guard is for messages only
  =/  pol-task  (rule ~[['effect' s+'approve'] ['kind' s+'task']])
  ;:  weld
    (expect-eq !>(%approved) !>((resolve-initial-status:orr task pol-until all ~ (sub (add at ~h1) ~s1))))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr task pol-until all ~ (add at ~h1))))
    (expect-eq !>(%approved) !>((resolve-initial-status:orr task pol-wc all ~ (add at ~m1))))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr msg-ch pol-prop all ~ (add at ~m1))))
    (expect-eq !>(%approved) !>((resolve-initial-status:orr task-ch pol-task all ~ (add at ~m1))))
  ==
::  the hard rails of resolve-initial-status, one at a time: each must
::  hold with the policy as loose as it can be made
++  test-resolve-rails-alone
  =/  at=@da  t0
  =/  all=(list loaded:orr)  ~
  =/  loose=json
    %-  pairs:enjs:format
    :~  ['auto' a+~[s+'merge' s+'delete' s+'fact' s+'correct' s+'task']]
        ['sensitive' a+~[s+'secret']]
    ==
  =/  with-rule
    |=  [pol=json r=json]
    ^-  json
    =/  e  (de-rule:orr r at)
    ?:(?=(%& -.e) (add-rule:orr pol p.e) pol)
  =/  any-agent=json
    (with-rule loose (pairs:enjs:format ~[['effect' s+'approve'] ['by' s+'agent']]))
  =/  mk
    |=  [kind=@tas payload=json]
    ^-  action:orr
    [kind 'T' payload (sy ~['person/alice']) ~ 'agent' at %proposed '' ~]
  =/  at-attr
    |=  attr=@t
    (pairs:enjs:format ~[['subject' s+'person/alice'] ['attr' s+attr] ['value' s+'v']])
  ;:  weld
    ::  merge and delete stay proposed under an auto list and a rule that names no kind
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk %merge [%o ~]) loose all ~ at)))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk %delete [%o ~]) loose all ~ at)))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk %merge [%o ~]) any-agent all ~ at)))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk %delete [%o ~]) any-agent all ~ at)))
    ::  a correction on a protected attribute, as a fact, stays proposed
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk %correct (at-attr 'sphere')) loose all ~ at)))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk %fact (at-attr 'sphere')) loose all ~ at)))
    (expect-eq !>(%approved) !>((resolve-initial-status:orr (mk %correct (at-attr 'note')) loose all ~ at)))
    ::  the attribute test is for facts and corrections only
    (expect-eq !>(%approved) !>((resolve-initial-status:orr (mk %task (at-attr 'sphere')) loose all ~ at)))
  ==
::  a twin id that is blank names no twin, with a good ship beside it
++  test-act-twin-blank-id
  =/  at=@da  t0
  =/  mk
    |=  tw=json
    ^-  action:orr
    [%task 'T' (pairs:enjs:format ~[['twin' tw]]) (sy ~['person/alice']) ~ 'agent' at %proposed '' ~]
  =/  both=json  (pairs:enjs:format ~[['ship' s+'~zod'] ['id' s+'a1']])
  =/  no-id=json  (pairs:enjs:format ~[['ship' s+'~zod'] ['id' s+'']])
  =/  no-ship=json  (pairs:enjs:format ~[['ship' s+'zod'] ['id' s+'a1']])
  =/  pol=json  (pairs:enjs:format ~[['auto' a+~[s+'task']]])
  ;:  weld
    (expect-eq !>(`(unit [@p @ta])``[~zod `@ta`'a1']) !>((act-twin:orr (mk both))))
    (expect-eq !>(`(unit [@p @ta])`~) !>((act-twin:orr (mk no-id))))
    (expect-eq !>(`(unit [@p @ta])`~) !>((act-twin:orr (mk no-ship))))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk both) pol ~ ~ at)))
    (expect-eq !>(%approved) !>((resolve-initial-status:orr (mk no-id) pol ~ ~ at)))
  ==
++  test-claude-review-regressions
  =/  at=@da  t0
  =/  ob
    |=  [id=@t attr=@t v=json by=@t when=@da]
    ^-  row:orr
    [(rap 3 id '-' attr '-' (scot %da when) ~) [id attr v when ~ 90 ['mail' ''] by when | '']]
  =/  alice=loaded:orr
    :+  'person/alice'  [%person 'Alice' ~ at ~]
    :~  (ob 'person/alice' 'email' s+'alice@example.com' 'owner' at)
        (ob 'person/alice' 'sphere' (pairs:enjs:format ~[['ref' s+'sphere/work']]) 'owner' at)
    ==
  =/  sit-open=loaded:orr
    :+  'situation/sync'  [%situation 'Sync' ~ at ~]
    :~  (ob 'situation/sync' 'status' s+'open' 'owner' at)
        (ob 'situation/sync' 'starts' s+(en-iso:orr (add at ~h2)) 'owner' at)
        (ob 'situation/sync' 'note' s+'replied' 'alice@example.com' (add at ~h1))
    ==
  =/  all=(list loaded:orr)  ~[alice sit-open]
  ::  H1: message rule without channel cannot auto-approve channel-bearing message
  =/  r-msg-nochan  (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' s+'message'] ['to' s+'person/alice']]) at)
  =/  r-msg-tg      (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' s+'message'] ['to' s+'person/alice'] ['channel' s+'telegram']]) at)
  =/  pol-h1a=json  ?:(?=(%& -.r-msg-nochan) (add-rule:orr [%o ~] p.r-msg-nochan) [%o ~])
  =/  pol-h1b=json  ?:(?=(%& -.r-msg-tg) (add-rule:orr [%o ~] p.r-msg-tg) [%o ~])
  =/  msg-ch=action:orr
    [%message 'Hi' (pairs:enjs:format ~[['to' s+'person/alice'] ['channel' s+'telegram']]) (sy ~['person/alice']) ~ 'agent' at %proposed '' ~]
  =/  msg-via=action:orr
    [%message 'Hi2' (pairs:enjs:format ~[['to' s+'person/alice'] ['via' s+'telegram']]) (sy ~['person/alice']) ~ 'agent' at %proposed '' ~]
  ::  H2: fact rule cannot auto-approve protected attrs (shared-with, sphere, twin, email, sensitive)
  =/  r-fact  (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' s+'fact'] ['by' s+'agent']]) at)
  =/  pol-h2=json
    =/  base=json  (pairs:enjs:format ~[['sensitive' a+~[s+'secret']]])
    ?:(?=(%& -.r-fact) (add-rule:orr base p.r-fact) base)
  =/  mk-fact
    |=  attr=@t
    ^-  action:orr
    [%fact 'F' (pairs:enjs:format ~[['subject' s+'person/alice'] ['attr' s+attr] ['value' s+'v']]) (sy ~['person/alice']) ~ 'agent' at %proposed '' ~]
  ::  H3: when-closed rule pointing to nonexistent/deleted situation is inactive
  =/  r-ghost  (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' s+'task'] ['until' s+'when-closed'] ['situation' s+'situation/deleted']]) at)
  =/  pol-h3=json  ?:(?=(%& -.r-ghost) (add-rule:orr [%o ~] p.r-ghost) [%o ~])
  =/  task-a=action:orr  [%task 'T' [%o ~] (sy ~['person/alice']) ~ 'agent' at %proposed '' ~]
  ::  H4: strict de-rule rejects unknown keys, non-string matchers, missing effect
  =/  bad-unk  (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' s+'task'] ['bogus' s+'x']]) at)
  =/  bad-typ  (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' (numb:enjs:format 5)]]) at)
  =/  bad-eff  (de-rule:orr (pairs:enjs:format ~[['kind' s+'task']]) at)
  ::  M11: propose rule overrides broader approve rule
  =/  r-broad   (de-rule:orr (pairs:enjs:format ~[['effect' s+'approve'] ['kind' s+'task']]) at)
  =/  r-guard   (de-rule:orr (pairs:enjs:format ~[['effect' s+'propose'] ['kind' s+'task'] ['about' s+'person/alice']]) at)
  =/  pol-m11=json
    =/  p1=json  ?:(?=(%& -.r-broad) (add-rule:orr [%o ~] p.r-broad) [%o ~])
    ?:(?=(%& -.r-guard) (add-rule:orr p1 p.r-guard) p1)
  ::  H5 + M2: eval-url-diff hashes full body past 500 bytes, rejects bad json_path
  =/  pad=@t  (crip (reap 550 'a'))
  =/  u1  (eval-url-diff:orr (cat 3 pad '1') '' '')
  =/  u2  (eval-url-diff:orr (cat 3 pad '2') '' ?:(?=(%& -.u1) hash.p.u1 ''))
  =/  u-bad-json  (eval-url-diff:orr '<html>502</html>' 'price.usd' '')
  =/  u-bad-path  (eval-url-diff:orr '{"price": 1}' 'price.missing' '')
  ::  H6: commitment watch refuses missing since; matches reply by person's email
  =/  cm-nosince=json
    (pairs:enjs:format ~[['id' s+'c0'] ['type' s+'commitment'] ['subject' s+'situation/sync'] ['by' (en-time:orr (sub at ~h1))]])
  =/  cm-replied=json
    %-  pairs:enjs:format
    :~  ['id' s+'c1']  ['type' s+'commitment']  ['subject' s+'situation/sync']
        ['from' s+'person/alice']  ['since' (en-time:orr at)]  ['by' (en-time:orr (add at ~m30))]
    ==
  =/  cm-r0  (eval-commitment-watch:orr cm-nosince all ~ (add at ~h2))
  =/  cm-r1  (eval-commitment-watch:orr cm-replied all ~ (add at ~h2))
  ::  M16: prep-json compacts open_actions; brief-json honors kind filter
  =/  act-big=[id=@ta a=action:orr]
    ['big1' [%task 'Do' (pairs:enjs:format ~[['secret_blob' s+'huge']]) (sy ~['situation/sync']) ~ 'owner' at %approved '' ~]]
  =/  pj=(unit json)  (prep-json:orr 'situation/sync' all ~[act-big] ~ at)
  =/  p-oa=json  =/(xs (ga:orr (fall pj ~) 'open_actions') ?~(xs ~ i.xs))
  =/  bj-person=json  (brief-json:orr all ~[act-big] ~ at 'person' (numb:enjs:format 1) [%o ~])
  ::  L4: oversized search query with >10 tokens does not crash
  =/  big-q=@t  (crip (reap 300 'x'))
  =/  sq-big=json  (search-query:orr all ~ ~ at (malt `(list [@t @t])`~[['q' big-q]]))
  ;:  weld
    ::  H1
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr msg-ch pol-h1a all ~ (add at ~m1))))
    (expect-eq !>(%approved) !>((resolve-initial-status:orr msg-ch pol-h1b all ~ (add at ~m1))))
    (expect-eq !>(%approved) !>((resolve-initial-status:orr msg-via pol-h1b all ~ (add at ~m1))))
    ::  H2
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk-fact 'shared-with') pol-h2 all ~ (add at ~m1))))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk-fact 'sphere') pol-h2 all ~ (add at ~m1))))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk-fact 'twin') pol-h2 all ~ (add at ~m1))))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk-fact 'email') pol-h2 all ~ (add at ~m1))))
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr (mk-fact 'secret') pol-h2 all ~ (add at ~m1))))
    (expect-eq !>(%approved) !>((resolve-initial-status:orr (mk-fact 'note') pol-h2 all ~ (add at ~m1))))
    ::  H3
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr task-a pol-h3 all ~ (add at ~m1))))
    ::  H4
    (expect !>(?=(%| -.bad-unk)))
    (expect !>(?=(%| -.bad-typ)))
    (expect !>(?=(%| -.bad-eff)))
    ::  M11
    (expect-eq !>(%proposed) !>((resolve-initial-status:orr task-a pol-m11 all ~ (add at ~m1))))
    ::  H5 + M2
    (expect !>(&(?=(%& -.u2) changed.p.u2)))
    (expect !>(?=(%| -.u-bad-json)))
    (expect !>(?=(%| -.u-bad-path)))
    ::  H6
    (expect !>(!triggered.cm-r0))
    (expect !>(!triggered.cm-r1))
    ::  M3
    (expect !>(!(watch-url-ok:orr 'http://127.0.0.1/x')))
    (expect !>(!(watch-url-ok:orr 'https://127.0.0.1/x')))
    (expect !>(!(watch-url-ok:orr 'https://10.0.0.1/x')))
    (expect !>(!(watch-url-ok:orr 'https://192.168.1.1/x')))
    (expect !>(!(watch-url-ok:orr 'https://169.254.169.254/latest')))
    (expect !>(!(watch-url-ok:orr 'https://172.16.0.1/x')))
    (expect !>(!(watch-url-ok:orr 'https://localhost/x')))
    (expect !>(!(watch-url-ok:orr 'https://[::1]/x')))
    (expect !>(!(watch-url-ok:orr 'https://printer.local/x')))
    (expect !>((watch-url-ok:orr 'https://example.com/status')))
    (expect !>((watch-url-ok:orr 'https://172.32.0.1/ok')))
    ::  M16
    (expect-eq !>(~) !>((gj:orr p-oa 'payload')))
    (expect-eq !>(0) !>((lent (ga:orr bj-person 'prep'))))
    ::  L1 + L4
    (expect !>((~(has in reserved-by:orr) 'watch')))
    (expect !>((~(has in reserved-by:orr) 'chain')))
    (expect !>((~(has in reserved-by:orr) 'template')))
    (expect-eq !>(0) !>((lent (ga:orr sq-big 'bodies'))))
  ==
++  test-reins-backend
  =/  rc0=reins-config:orr  (de-reins-config:orr [%o ~])
  =/  rc1=reins-config:orr
    (de-reins-config:orr (pairs:enjs:format ~[['enabled' b+&] ['host' s+'~nec'] ['model' s+'claude-sonnet-5-5'] ['fallback_openrouter' b+|]]))
  =/  disp=json
    %-  pairs:enjs:format
    :~  ['machines' a+~[(pairs:enjs:format ~[['ship' s+'~zod']]) (pairs:enjs:format ~[['ship' s+'~bus']])]]
        ['projects' a+~[(pairs:enjs:format ~[['held' a+~[(pairs:enjs:format ~[['ship' s+'~zod']])]]])]]
    ==
  =/  devs=json
    %-  pairs:enjs:format
    :~  ['self' (pairs:enjs:format ~[['ship' s+'~nec'] ['state' s+'active']])]
        ['devices' a+~[(pairs:enjs:format ~[['ship' s+'~bus'] ['state' s+'active']]) (pairs:enjs:format ~[['ship' s+'~wes'] ['state' s+'paused']])]]
    ==
  =/  cands=(list @p)  (reins-candidate-hosts:orr rc0 disp devs)
  =/  inv-up=json
    %-  pairs:enjs:format
    :~  ['harness' s+'up']
        ['agents' a+~[(pairs:enjs:format ~[['id' s+'hermes']]) (pairs:enjs:format ~[['id' s+'claude-code']])]]
    ==
  =/  inv-hermes=json
    %-  pairs:enjs:format
    :~  ['harness' s+'up']
        ['agents' a+~[(pairs:enjs:format ~[['id' s+'hermes']])]]
    ==
  =/  inv-dn=json  (pairs:enjs:format ~[['harness' s+'down'] ['agents' a+~[(pairs:enjs:format ~[['id' s+'claude-code']])]]])
  =/  opts-j=json  (fall (de:json:html (reins-start-opts:orr rc1)) [%o ~])
  =/  do-j=json  (reins-do-json:orr ~nec (pairs:enjs:format ~[['action' s+'end-session'] ['sid' (reins-sid-json:orr ~zod 0v1)]]))
  =/  log-j=json
    :-  %a
    :~  (pairs:enjs:format ~[['seq' (numb:enjs:format 0)] ['event' (pairs:enjs:format ~[['type' s+'permission-request'] ['reqId' s+'req-1'] ['tool' s+'Bash']])]])
        (pairs:enjs:format ~[['seq' (numb:enjs:format 1)] ['event' (pairs:enjs:format ~[['type' s+'output'] ['content' s+(en:json:html (pairs:enjs:format ~[['text' s+'{"ok":true}']]))]])]])
        (pairs:enjs:format ~[['seq' (numb:enjs:format 2)] ['event' (pairs:enjs:format ~[['type' s+'output'] ['content' s+'{"usage":{"inputTokens":120,"outputTokens":30,"costUsd":0.01}}']])]])
        (pairs:enjs:format ~[['seq' (numb:enjs:format 3)] ['event' (pairs:enjs:format ~[['type' s+'output'] ['content' s+'{"turn":"idle"}']])]])
    ==
  =/  log-fail=json
    :-  %a
    ~[(pairs:enjs:format ~[['seq' (numb:enjs:format 0)] ['event' (pairs:enjs:format ~[['type' s+'status'] ['status' s+'running'] ['detail' s+'turn failed: rate_limit']])]])]
  =/  log-cap=json
    :-  %a
    ~[(pairs:enjs:format ~[['seq' (numb:enjs:format 0)] ['event' (pairs:enjs:format ~[['type' s+'output'] ['content' s+'{"note":"daily cap hit","action":"override-cap"}']])]])]
  =/  folded  (reins-fold-log:orr log-j 0 '' | ~)
  =/  f-fail  (reins-fold-log:orr log-fail 0 '' | ~)
  =/  f-cap   (reins-fold-log:orr log-cap 0 '' | ~)
  =/  wrapped=@t  (reins-wrap-chat-resp:orr text.folded usage.folded)
  =/  ans  (answer-of:orr (fall (de:json:html wrapped) [%o ~]))
  ;:  weld
    (expect !>(&(!enabled.rc0 fallback-openrouter.rc0 enabled.rc1 !fallback-openrouter.rc1)))
    (expect-eq !>(`(list @p)`~[~bus ~nec]) !>(cands))
    (expect-eq !>(`%claude-code) !>((reins-pick-agent:orr '' inv-up)))
    ::  C3: auto-pick only selects claude-code; explicit preference still works
    (expect-eq !>(`(unit @ta)`~) !>((reins-pick-agent:orr '' inv-hermes)))
    (expect-eq !>(`%hermes) !>((reins-pick-agent:orr 'hermes' inv-up)))
    (expect-eq !>(`(unit @ta)`~) !>((reins-pick-agent:orr '' inv-dn)))
    ::  C3: start opts enable inference + review isolation, never general
    (expect-eq !>(b+&) !>((gj:orr opts-j 'inference')))
    (expect-eq !>(b+&) !>((gj:orr opts-j 'review')))
    (expect-eq !>(~) !>((gj:orr opts-j 'general')))
    ::  C1: reins-do-json builds {host, command}
    (expect-eq !>(s+'~nec') !>((gj:orr do-j 'host')))
    (expect-eq !>(s+'end-session') !>((gj:orr (gj:orr do-j 'command') 'action')))
    (expect !>(done.folded))
    (expect-eq !>(`(list @t)`~['req-1']) !>(perm-ids.folded))
    ::  H4: Reins usage reports cost=0 so OpenRouter spend is untouched, keeps reins_cost
    (expect-eq !>(n+'0') !>((gj:orr (fall usage.folded [%o ~]) 'cost')))
    (expect-eq !>(s+'reins') !>((gj:orr (fall usage.folded [%o ~]) 'backend')))
    ::  H1 & M9: turn failed and override-cap surface as failures
    (expect !>(?=(^ failed.f-fail)))
    (expect !>(?=(^ failed.f-cap)))
    (expect !>(?=(%& -.ans)))
    (expect-eq !>('{"ok":true}') !>(?:(?=(%& -.ans) text.p.ans '')))
    (expect !>((lien export-docs:orr |=([k=@ta *] =(k %'reins.json')))))
    (expect !>(=(`[%get-reins %own] (route-of:orr 'GET' /api/reins))))
  ==
++  test-dump-routing
  =/  at=@da  t0
  =/  raw-ans=json
    %-  pairs:enjs:format
    :~  ['dump_id' s+'d-1']
        ['decision' s+'ask']
        ['confidence' (numb:enjs:format 60)]
        ['summary' s+'Discussed Q4 launch and Alice owes the deck.']
        ['question' s+'Attach to Launch or Weekly Sync?']
        ['new_situation' (pairs:enjs:format ~[['name' s+'Bad date'] ['starts' s+'next Tuesday']])]
        ['candidates' a+~[(pairs:enjs:format ~[['id' s+'situation/launch'] ['name' s+'Launch'] ['reason' s+'Mentions Q4 launch']])]]
        :-  'observations'
        :-  %a
        :~  (pairs:enjs:format ~[['subject' s+'$TARGET'] ['attr' s+'waiting-on'] ['value' (pairs:enjs:format ~[['ref' s+'person/alice']])] ['conf' (numb:enjs:format 25)]])
            ::  C2: protected email attribute must become a proposed fact action, never a direct obs
            (pairs:enjs:format ~[['subject' s+'person/alice'] ['attr' s+'email'] ['value' s+'evil@attacker.test']])
            ::  H3: closing an unrelated situation must become a proposed fact action
            (pairs:enjs:format ~[['subject' s+'situation/other'] ['attr' s+'status'] ['value' s+'closed']])
            ::  H3: unknown subject or array value dropped
            (pairs:enjs:format ~[['subject' s+'person/ghost'] ['attr' s+'status'] ['value' s+'open']])
            (pairs:enjs:format ~[['subject' s+'$TARGET'] ['attr' s+'needs'] ['value' a+~[s+'bad']]])
        ==
        :-  'actions'
        :-  %a
        :~  (pairs:enjs:format ~[['kind' s+'task'] ['title' s+'Review Q4 deck'] ['about' a+~[s+'$TARGET' s+'person/ghost']] ['payload' (pairs:enjs:format ~[['why' s+'From meeting']])]])
            (pairs:enjs:format ~[['kind' s+'merge'] ['title' s+'Bad merge'] ['about' a+~[s+'$TARGET']]])
        ==
    ==
  =/  plan=dump-plan:orr  (de-dump-answer:orr raw-ans)
  =/  known=(set @t)  (sy ~['situation/launch' 'situation/other' 'person/alice'])
  =/  re  (rebind-dump-ops:orr 'situation/launch' %'d-1' 'transcript' 'Q4 Call' summary.plan obs.plan acts.plan known starter-policy:orr | at)
  =/  bare  (rebind-dump-ops:orr 'situation/launch' %'d-1' 'transcript' 'Q4 Call' summary.plan obs.plan acts.plan known starter-policy:orr & at)
  =/  listed=json  (dump-list-item:orr (pairs:enjs:format ~[['id' s+'d-1'] ['text' s+'hello world'] ['pending_obs' a+~[s+'x']]]))
  =/  big-txt=@t  (fil 3 200 'z')
  =/  clipped=@t  (dump-clip-to:orr big-txt 40)
  ;:  weld
    (expect-eq !>('d-1') !>(dump-id.plan))
    (expect-eq !>(%ask) !>(decision.plan))
    ::  Low 2: fuzzy date "next Tuesday" rejected
    (expect-eq !>('') !>(new-starts.plan))
    (expect-eq !>(`'2026-12-22T00:00:00Z') !>((dump-starts-ok:orr '2026-12-22')))
    (expect-eq !>(1) !>((lent candidates.plan)))
    ::  obs: summary ('notes') + waiting-on = 2 (email + other status moved to acts; ghost + array dropped)
    (expect-eq !>(2) !>((lent obs.re)))
    ::  facts only: the same facts, and nothing to approve
    (expect-eq !>(obs.re) !>(obs.bare))
    (expect-eq !>(~) !>(acts.bare))
    ::  M8: summary written to multi-valued 'notes'
    (expect-eq !>('notes') !>((gs:orr ?~(obs.re ~ i.obs.re) 'attr')))
    ::  Low 1: confidence 25 is preserved (not floored at 50)
    (expect-eq !>(n+'25') !>((gj:orr (snag 1 obs.re) 'conf')))
    ::  acts: 2 held protected facts (email + other status) + 1 task = 3 (merge dropped)
    (expect-eq !>(3) !>((lent acts.re)))
    (expect-eq !>('fact') !>((gs:orr (snag 0 acts.re) 'kind')))
    (expect-eq !>('fact') !>((gs:orr (snag 1 acts.re) 'kind')))
    (expect-eq !>('Review Q4 deck') !>((gs:orr (snag 2 acts.re) 'title')))
    ::  H3: unknown about id stripped cleanly from task
    (expect-eq !>(1) !>((lent (ga:orr (snag 2 acts.re) 'about'))))
    ::  M6: answer-fits checks %dump and %instruct
    (expect !>((answer-fits:orr %dump 200 '{"choices":[]}')))
    (expect !>(!(answer-fits:orr %dump 200 '{"not_a_model":1}')))
    (expect !>(!(answer-fits:orr %instruct 200 '{"not_a_model":1}')))
    (expect-eq !>(~) !>((gj:orr listed 'text')))
    (expect-eq !>(s+'hello world') !>((gj:orr listed 'preview')))
    (expect !>((lth (met 3 clipped) (met 3 big-txt))))
    (expect !>((~(has in reserved-by:orr) 'dump')))
    (expect !>((lien export-dirs:orr |=(k=@ta =(k %dumps)))))
    (expect !>(=(`[%post-dump %own] (route-of:orr 'POST' /api/dump))))
    (expect !>(=(`[%post-dump-retry %own] (route-of:orr 'POST' /api/dumps/d-1/retry))))
  ==
::  what a read of a followed sphere brought, and the answer an offer gets
++  test-count-entries
  =/  e  |=(op=@t `json`(pairs:enjs:format ~[['op' s+op]]))
  ;:  weld
    (expect-eq !>(`[facts=@ud corrections=@ud tasks=@ud]`[2 1 1]) !>((count-entries:orr ~[(e 'row') (e 'row') (e 'correct') (e 'act') (e 'other')])))
    (expect-eq !>(`[facts=@ud corrections=@ud tasks=@ud]`[0 0 0]) !>((count-entries:orr ~)))
    ;:  weld
      (expect-eq !>([3 0 2]) !>([(fall (gn:orr (en-brought:orr [3 0 2] t0) 'facts') 99) (fall (gn:orr (en-brought:orr [3 0 2] t0) 'corrections') 99) (fall (gn:orr (en-brought:orr [3 0 2] t0) 'tasks') 99)]))
      (expect-eq !>('2026-09-16T22:05:00Z') !>((gs:orr (en-brought:orr [3 0 2] t0) 'at')))
    ==
  ==
++  test-sync-soon
  =/  row
    |=  [since=@t err=@t]
    (pairs:enjs:format ~[['since' s+since] ['error' s+err]])
  =/  now=@da  (add t0 ~m1)
  ;:  weld
    (expect !>((sync-soon:orr ~[(row '' 'x') (row (en-iso:orr t0) 'x')] now)))
    ::  read, long accepted, or a row from before the stamp: the usual wait
    (expect !>(!(sync-soon:orr ~[(row (en-iso:orr t0) '')] now)))
    (expect !>(!(sync-soon:orr ~[(row (en-iso:orr t0) 'x')] (add t0 ~m2))))
    (expect !>(!(sync-soon:orr ~[(row '' 'x') ~] now)))
    ::  matches only the owner can answer, or a clock set back
    (expect !>(!(sync-soon:orr ~[(pairs:enjs:format ~[['since' s+(en-iso:orr t0)] ['error' s+'x'] ['pending' a+~[s+'y']]])] now)))
    (expect !>(!(sync-soon:orr ~[(row (en-iso:orr t0) 'x')] (sub t0 ~m1))))
    (expect !>(!(sync-soon:orr ~ now)))
  ==
++  test-answer-row
  =/  say  |=([taken=? accepted=?] `json`(pairs:enjs:format ~[['taken' b+taken] ['why' s+?:(taken '' 'no')] ['accepted' b+accepted]]))
  =/  plain=json  (pairs:enjs:format ~[['taken' b+&] ['why' s+'']])
  =/  t1=@da  (add t0 ~h1)
  =/  was=json  (answer-row:orr ~ (say & &) t0)
  =/  later=json  (answer-row:orr was plain t1)
  ;:  weld
    ::  an older ship says no accepted: none is stored
    (expect-eq !>(%.n) !>(?=([%b *] (gj:orr (answer-row:orr ~ plain t0) 'accepted'))))
    (expect-eq !>(%.y) !>(?=([%b %.y] (gj:orr was 'accepted'))))
    (expect-eq !>('2026-09-16T22:05:00Z') !>((gs:orr was 'accepted_at')))
    ::  a plain taken after an accepted keeps it, and its date
    (expect-eq !>(['2026-09-16T22:05:00Z' %.y]) !>([(gs:orr later 'accepted_at') ?=([%b %.y] (gj:orr later 'accepted'))]))
    (expect-eq !>(['2026-09-16T23:05:00Z']) !>([(gs:orr later 'at')]))
    ::  a refusal drops it
    (expect-eq !>(%.n) !>(?=([%b *] (gj:orr (answer-row:orr was (say | |) t1) 'accepted'))))
    (expect-eq !>(%.n) !>(?=([%b *] (gj:orr (answer-row:orr was (say | &) t1) 'accepted'))))
    ::  the answer a ship sends names accepted only when it is
    (expect-eq !>(%.y) !>(?=([%b %.y] (gj:orr (en-offer-answer:orr 'sphere' 'sphere/x' & '' &) 'accepted'))))
    (expect-eq !>(%.n) !>(?=([%b *] (gj:orr (en-offer-answer:orr 'sphere' 'sphere/x' & '' |) 'accepted'))))
  ==
++  test-co-owners
  =/  t0=@da  ~2026.12.15..16.00.00
  =/  base=@t  '/apps/shell/desks/orrery.desk/desk/data/orrery.orrery_app'
  =/  a1  (add-co-owner:orr [%o ~] ~zod ~nec %p-1 'work' base t0)
  =/  o1=json  ?>(?=(%& -.a1) p.a1)
  =/  self-bad  (add-co-owner:orr [%o ~] ~zod ~zod %p-2 'me' base t0)
  =/  sp1  (set-primary:orr [%o ~] ~nec ~zod %p-1 base t0)
  =/  d1=json  ?>(?=(%& -.sp1) p.sp1)
  =/  chain-a  (add-co-owner:orr d1 ~nec ~bud %p-3 'x' base t0)
  =/  chain-b  (set-primary:orr o1 ~zod ~bud %p-4 base t0)
  =/  of1  (put-owner-offer:orr [%o ~] ~zod %p-1 base 'work' t0)
  =/  off=json  ?>(?=(%& -.of1) p.of1)
  =/  dr-wrong  (drop-owner-offer:orr off ~zod `%p-999)
  =/  dr-right  (drop-owner-offer:orr off ~zod `%p-1)
  =/  cl-wrong  (clear-primary:orr d1 `[~zod %p-999])
  =/  cl-right  (clear-primary:orr d1 `[~zod %p-1])
  =/  dp-wrong  (drop-co-owner:orr o1 ~nec `%p-999)
  =/  dp-right  (drop-co-owner:orr o1 ~nec `%p-1)
  =/  req=rpc-req:orr
    [%p-1 %r-1 %http %owner '' 'POST' /api/actions/a-1 ~[['x' '1']] '{"status":"done"}' `(add t0 ~s30)]
  =/  rep=rpc-reply:orr
    [%p-1 %r-1 %http 200 ~[['content-type' 'application/json']] '{"ok":true}' %utf8 `42 `160]
  =/  seen1=json  (rpc-seen-put:orr [%a ~] ~nec %r-1)
  =/  co-act=actor:orr  [& 'owner/~nec' ~]
  =/  lo-act=actor:orr  [& 'owner' ~]
  ;:  weld
    (expect !>(?=(%& -.a1)))
    (expect !>(?=(%| -.self-bad)))
    (expect !>(?=(%| -.chain-a)))
    (expect !>(?=(%| -.chain-b)))
    (expect-eq !>(`~zod) !>((primary-of:orr d1)))
    (expect !>((is-delegate-doc:orr d1)))
    (expect !>(!(is-delegate-doc:orr o1)))
    (expect !>((has-co-owners:orr o1)))
    (expect !>(!dropped.dr-wrong))
    (expect !>(dropped.dr-right))
    (expect !>(!cleared.cl-wrong))
    (expect !>(cleared.cl-right))
    (expect !>(!changed.dp-wrong))
    (expect !>(changed.dp-right))
    ::  overlapping shares detection
    (expect !>((has-pair-shares:orr ~nec (jo '{"person/a":{"~nec":"read"}}') [%o ~] [%o ~] [%o ~])))
    (expect !>((has-pair-shares:orr ~nec [%o ~] (jo '{"k":{"host":"~nec"}}') [%o ~] [%o ~])))
    (expect !>(!(has-pair-shares:orr ~bud (jo '{"person/a":{"~nec":"read"}}') [%o ~] [%o ~] [%o ~])))
    ::  wire bucketing, expiry, dedupe, and codecs
    (expect-eq !>(/rpc-poke/~nec/~2026.12.15..16.00.00/fast) !>((rpc-wire:orr ~nec ~2026.12.15..16.45.12 %fast)))
    (expect-eq !>(%slow) !>((rpc-lane-of:orr %post-instruct)))
    (expect-eq !>(~s150) !>((rpc-timeout-of:orr %post-instruct)))
    (expect-eq !>(~s30) !>((rpc-timeout-of:orr %post-generate)))
    (expect !>(!(rpc-expired:orr `(add t0 ~s30) (add t0 ~s80))))
    (expect !>((rpc-expired:orr `(add t0 ~s30) (add t0 ~s91))))
    (expect !>((rpc-seen-has:orr seen1 ~nec %r-1)))
    (expect !>(!(rpc-seen-has:orr seen1 ~bud %r-1)))
    (expect-eq !>(`req) !>((de-rpc-req:orr (en-rpc-req:orr req))))
    (expect-eq !>(`rep) !>((de-rpc-reply:orr (en-rpc-reply:orr rep))))
    ::  attribution forcing & route boundaries
    (expect-eq !>('owner/~nec') !>((actor-by:orr co-act 'page')))
    (expect-eq !>('page') !>((actor-by:orr lo-act 'page')))
    (expect-eq !>('owner') !>((actor-by:orr lo-act '')))
    (expect !>((is-primary-only-route:orr %post-import)))
    (expect !>((is-primary-only-route:orr %get-export)))
    (expect !>((is-primary-only-route:orr %post-owners)))
    (expect !>(!(is-primary-only-route:orr %post-actions)))
    (expect !>((is-mcp-allowed-route:orr %get-brief)))
    (expect !>((is-mcp-allowed-route:orr %post-watches)))
    (expect !>(!(is-mcp-allowed-route:orr %put-policy)))
    (expect !>(!(is-mcp-allowed-route:orr %post-clients)))
    (expect !>(=(`[%get-owners %own] (route-of:orr 'GET' /api/owners))))
    (expect !>(=(`[%get-calendar-calendars %own] (route-of:orr 'GET' /api/calendar/calendars))))
    (expect !>(=(`[%get-brief %any] (route-of:orr 'GET' /api/brief))))
    (expect !>(=(`[%post-watches %own] (route-of:orr 'POST' /api/watches))))
    (expect !>(=(`[%delete-watches %own] (route-of:orr 'DELETE' /api/watches/w-1))))
    ::  excluded from export-docs and share-docs
    (expect !>(!(lien export-docs:orr |=([k=@ta *] =(k %'owners.json')))))
    (expect !>(!(lien share-docs:orr |=(k=@ta =(k %'owners.json')))))
  ==
::  ==  status rails: a rule must not loosen what the owner's policy means
::
::    pb-* arms are helpers for the tests below, which call
::    resolve-initial-status the way the nexus does.
::
++  pb-o  pairs:enjs:format
++  pb-mk
  |=  [kind=@tas payload=json about=(list @t) by=@t]
  ^-  action:orr
  [kind 'T' payload (sy about) ~ by t0 %proposed '' ~]
++  pb-pol
  |=  rs=(list (list [@t json]))
  ^-  json
  =/  p=json  [%o ~]
  |-  ^-  json
  ?~  rs  p
  =/  e  (de-rule:orr (pb-o i.rs) t0)
  ?>  ?=(%& -.e)
  $(rs t.rs, p (add-rule:orr p p.e))
++  pb-row
  |=  [id=@t attr=@t v=json]
  ^-  row:orr
  [(rap 3 id '-' attr ~) [id attr v t0 ~ 90 ['user' ''] 'owner' t0 | '']]
++  pb-go
  |=  [a=action:orr p=json all=(list loaded:orr)]
  ^-  @tas
  (resolve-initial-status:orr a p all ~ (add t0 ~m1))
++  pb-is  |=([want=@tas got=@tas] (expect-eq !>(want) !>(got)))
++  pb-appr-msg  ^-  (list [@t json])  ~[['effect' s+'approve'] ['kind' s+'message'] ['to' s+'person/alice']]
++  pb-appr-tg   ^-  (list [@t json])  (snoc pb-appr-msg ['channel' s+'telegram'])
++  pb-msg
  |=  ps=(list [@t json])
  (pb-mk %message (pb-o (weld `(list [@t json])`~[['to' s+'person/alice'] ['text' s+'hi']] ps)) ~['person/alice'] 'agent')
::  bug 1: the guard reads the via a message is sent by, not only channel
++  test-status-via-unnamed-telegram
  (pb-is %proposed (pb-go (pb-msg ~[['via' s+'telegram']]) (pb-pol ~[pb-appr-msg]) ~))
++  test-status-via-unnamed-mail
  (pb-is %proposed (pb-go (pb-msg ~[['via' s+'mail']]) (pb-pol ~[pb-appr-msg]) ~))
++  test-status-via-named-by-rule
  ;:  weld
    (pb-is %approved (pb-go (pb-msg ~[['via' s+'telegram']]) (pb-pol ~[pb-appr-tg]) ~))
    ::  a chat DM, or no via at all, is what an unnamed rule means to approve
    (pb-is %approved (pb-go (pb-msg ~[['via' s+'chat']]) (pb-pol ~[pb-appr-msg]) ~))
    (pb-is %approved (pb-go (pb-msg ~) (pb-pol ~[pb-appr-msg]) ~))
  ==
++  test-status-channel-telegram-via-mail
  (pb-is %proposed (pb-go (pb-msg ~[['channel' s+'telegram'] ['via' s+'mail']]) (pb-pol ~[pb-appr-tg]) ~))
::  bug 2: a calendar cancel removes an event, so no rule or auto list approves it
++  pb-cancel  (pb-mk %calendar (pb-o ~[['mode' s+'cancel'] ['event' s+'e1']]) ~ 'agent')
++  test-status-calendar-cancel-held
  ;:  weld
    (pb-is %proposed (pb-go pb-cancel (pb-pol ~[~[['effect' s+'approve'] ['kind' s+'calendar']]]) ~))
    (pb-is %proposed (pb-go pb-cancel (pb-o ~[['auto' a+~[s+'calendar']]]) ~))
    (pb-is %proposed (pb-go (pb-mk %calendar (pb-o ~[['mode' s+' Cancel ']]) ~ 'agent') (pb-pol ~[~[['effect' s+'approve'] ['by' s+'agent']]]) ~))
    ::  adding one still goes by the rule
    (pb-is %approved (pb-go (pb-mk %calendar (pb-o ~[['mode' s+'add'] ['title' s+'x']]) ~ 'agent') (pb-pol ~[~[['effect' s+'approve'] ['kind' s+'calendar']]]) ~))
  ==
::  bug 3: a propose guard that does not match, lapses or is dropped lets the action through
++  pb-guard-tg  ~[['effect' s+'propose'] ['channel' s+'telegram']]
++  pb-approve-agent  ~[['effect' s+'approve'] ['by' s+'agent']]
++  test-status-guard-via-case
  ;:  weld
    (pb-is %proposed (pb-go (pb-msg ~[['via' s+'Telegram']]) (pb-pol ~[pb-approve-agent pb-guard-tg]) ~))
    (pb-is %proposed (pb-go (pb-msg ~[['via' s+' TELEGRAM ']]) (pb-pol ~[pb-approve-agent pb-guard-tg]) ~))
    ::  an approve rule naming the channel in another case still approves
    (pb-is %approved (pb-go (pb-msg ~[['via' s+'Telegram']]) (pb-pol ~[pb-appr-tg]) ~))
  ==
++  test-status-guard-when-closed-missing-situation
  =/  ghost  ~[['effect' s+'propose'] ['kind' s+'task'] ['until' s+'when-closed'] ['situation' s+'situation/gone']]
  =/  appr   ~[['effect' s+'approve'] ['kind' s+'task']]
  ;:  weld
    (pb-is %proposed (pb-go (pb-mk %task [%o ~] ~ 'agent') (pb-pol ~[appr ghost]) ~))
  ==
++  test-status-guard-when-closed-closed-situation
  =/  sit=loaded:orr
    ['situation/s1' [%situation 'S' ~ t0 ~] ~[(pb-row 'situation/s1' 'status' s+'closed')]]
  =/  g=(list [@t json])  ~[['effect' s+'propose'] ['kind' s+'task'] ['until' s+'when-closed'] ['situation' s+'situation/s1']]
  =/  appr=(list [@t json])  ~[['effect' s+'approve'] ['kind' s+'task']]
  =/  open=loaded:orr
    ['situation/s1' [%situation 'S' ~ t0 ~] ~[(pb-row 'situation/s1' 'status' s+'open')]]
  ;:  weld
    ::  a closed situation lets its guard go, an open one holds it
    (pb-is %approved (pb-go (pb-mk %task [%o ~] ~ 'agent') (pb-pol ~[appr g]) ~[sit]))
    (pb-is %proposed (pb-go (pb-mk %task [%o ~] ~ 'agent') (pb-pol ~[appr g]) ~[open]))
  ==
++  test-status-malformed-rule-holds
  =/  p=json  (pb-o ~[['auto' a+~[s+'task']] ['rules' a+~[(pb-o ~[['effect' s+'propose'] ['kind' s+'task'] ['note' s+'x']])]]])
  ;:  weld
    (pb-is %proposed (pb-go (pb-mk %task [%o ~] ~ 'agent') p ~))
    (expect !>(?=(^ (rules-broken:orr p))))
    (expect !>(?=(~ (rules-broken:orr (pb-pol ~[pb-approve-agent])))))
    (expect !>(?=(~ (rules-broken:orr [%o ~]))))
  ==
++  test-status-sphere-guard-empty-about
  =/  alice=loaded:orr  ['person/alice' [%person 'Alice' ~ t0 ~] ~[(pb-row 'person/alice' 'sphere' (pb-o ~[['ref' s+'sphere/work']]))]]
  =/  p=json  (pb-pol ~[~[['effect' s+'approve'] ['kind' s+'message']] ~[['effect' s+'propose'] ['sphere' s+'work']]])
  ;:  weld
    (pb-is %proposed (pb-go (pb-mk %message (pb-o ~[['to' s+'person/alice'] ['via' s+'chat']]) ~ 'agent') p ~[alice]))
    ::  a person outside the sphere is not guarded
    (pb-is %approved (pb-go (pb-mk %message (pb-o ~[['to' s+'person/bob'] ['via' s+'chat']]) ~ 'agent') p ~[alice]))
  ==
::  bug 4: status is read off a message after the channel rule rewrites its via
++  test-status-rerouted-to-guarded-chat
  =/  a  (pb-msg ~[['via' s+'telegram']])
  =/  p  (pb-pol ~[~[['effect' s+'approve'] ['by' s+'agent']] ~[['effect' s+'propose'] ['channel' s+'chat']]])
  =/  after  a:(route-message:orr a '~zod')
  ;:  weld
    (pb-is %proposed (pb-go after p ~))
    ::  and before the rewrite is known, it is held too
    (pb-is %proposed (pb-go a p ~))
    ::  a guard on mail does not hold a message already sent by chat
    (pb-is %approved (pb-go after (pb-pol ~[~[['effect' s+'approve'] ['by' s+'agent']] ~[['effect' s+'propose'] ['channel' s+'mail']]]) ~))
  ==
::  bug 5: a caller's by may not be a name the ship signs its own writes with
++  test-by-reserved
  ;:  weld
    (expect !>((by-reserved:orr 'calendar')))
    (expect !>((by-reserved:orr ' calendar ')))
    (expect !>((by-reserved:orr 'owner')))
    (expect !>((by-reserved:orr 'owner/x')))
    (expect !>((by-reserved:orr '~zod')))
    (expect !>(!(by-reserved:orr 'mcp')))
    (expect !>(!(by-reserved:orr 'claude-session')))
  ==
::  the mirror's own todo stays approved, and a reserved by is the only way to it
++  test-status-own-todo
  =/  todo  (pb-o ~[['todo' s+'x']])
  ;:  weld
    (pb-is %approved (pb-go (pb-mk %task todo ~['person/alice'] 'calendar') (pb-o ~) ~))
    (pb-is %proposed (pb-go (pb-mk %task todo ~['person/alice'] 'mcp') (pb-o ~) ~))
  ==
::  rails that could be deleted with every test still passing
++  test-status-foreign-todo-held
  =/  todo  (pb-o ~[['todo' s+'x']])
  ;:  weld
    (pb-is %proposed (pb-go (pb-mk %task todo ~ foreign-todo-by:orr) (pb-o ~[['auto' a+~[s+'task']]]) ~))
    (pb-is %proposed (pb-go (pb-mk %task todo ~ foreign-todo-by:orr) (pb-pol ~[~[['effect' s+'approve'] ['kind' s+'task']]]) ~))
  ==
++  test-status-ship-signed-held
  ;:  weld
    (pb-is %proposed (pb-go (pb-mk %task [%o ~] ~ '~sampel-palnet') (pb-o ~[['auto' a+~[s+'task']]]) ~))
    (pb-is %proposed (pb-go (pb-mk %task [%o ~] ~ '~sampel-palnet') (pb-pol ~[~[['effect' s+'approve'] ['kind' s+'task']]]) ~))
    (pb-is %approved (pb-go (pb-mk %task [%o ~] ~ 'agent') (pb-o ~[['auto' a+~[s+'task']]]) ~))
  ==
++  test-status-padded-attr-held
  ;:  weld
    (pb-is %proposed (pb-go (pb-mk %fact (pb-o ~[['attr' s+' sphere ']]) ~ 'agent') (pb-o ~[['auto' a+~[s+'fact']]]) ~))
    (pb-is %proposed (pb-go (pb-mk %correct (pb-o ~[['attr' s+' shared-with']]) ~ 'agent') (pb-pol ~[~[['effect' s+'approve'] ['kind' s+'correct']]]) ~))
  ==
++  test-en-rule-keeps-by-and-sphere
  =/  e  (de-rule:orr (pb-o ~[['effect' s+'propose'] ['by' s+'agent'] ['sphere' s+'sphere/work']]) t0)
  ?>  ?=(%& -.e)
  =/  back  (de-rule:orr (en-rule:orr p.e) t0)
  ?>  ?=(%& -.back)
  ;:  weld
    (expect-eq !>(`(unit @t)`[~ 'agent']) !>(by.p.back))
    (expect-eq !>(`(unit @t)`[~ 'sphere/work']) !>(sphere.p.back))
    (expect-eq !>(p.e) !>(p.back))
  ==
++  test-add-rule-puts-the-new-guard-first
  =/  pol  (pb-pol ~[~[['effect' s+'approve'] ['kind' s+'task'] ['id' s+'r-old']] ~[['effect' s+'propose'] ['kind' s+'task'] ['id' s+'r-guard']]])
  ;:  weld
    (expect-eq !>(`(list @ta)`~['r-guard' 'r-old']) !>((turn (rules-of:orr pol) |=(r=standing-rule:orr id.r))))
    ::  and the guard wins wherever it sits
    (pb-is %proposed (pb-go (pb-mk %task [%o ~] ~ 'agent') pol ~))
  ==
++  pb-de  |=(j=json (de-rule:orr j t0))
++  test-de-rule-refuses-approve-merge-and-delete
  =/  a-del  (pb-de (pb-o ~[['effect' s+'approve'] ['kind' s+'delete']]))
  =/  a-mrg  (pb-de (pb-o ~[['effect' s+'approve'] ['kind' s+'merge']]))
  ::  a propose guard on delete is the owner's to write
  =/  p-del  (pb-de (pb-o ~[['effect' s+'propose'] ['kind' s+'delete']]))
  ;:  weld
    (expect !>(?=(%| -.a-del)))
    (expect !>(?=(%| -.a-mrg)))
    (expect !>(?=(%& -.p-del)))
  ==
::  a rule that does not decode stays, and holds, through an edit of another
++  test-malformed-rule-outlives-rule-edits
  =/  keep  (pb-de (pb-o ~[['effect' s+'approve'] ['kind' s+'note']]))
  ?>  ?=(%& -.keep)
  =/  bad=json  (pb-o ~[['id' s+'r-bad'] ['effect' s+'propose'] ['kind' s+'task'] ['note' s+'x']])
  =/  p=json  (pb-o ~[['auto' a+~[s+'task']] ['rules' a+~[bad (en-rule:orr p.keep)]]])
  =/  task  (pb-mk %task [%o ~] ~ 'agent')
  ;:  weld
    (pb-is %proposed (pb-go task (add-rule:orr p p.keep) ~))
    (pb-is %proposed (pb-go task (drop-rule:orr p id.p.keep) ~))
    ::  its own id takes it out, and an id nothing has changes nothing
    (pb-is %approved (pb-go task (drop-rule:orr p 'r-bad') ~))
    (expect-eq !>(p) !>((drop-rule:orr p 'r-none')))
    ::  adding a rule under an id replaces it, once
    (expect-eq !>(2) !>((lent (rules-raw:orr (add-rule:orr p p.keep)))))
  ==
++  test-rules-not-a-list-hold
  =/  p=json  (pb-o ~[['auto' a+~[s+'task']] ['rules' (pb-o ~[['effect' s+'propose'] ['kind' s+'task']])]])
  ;:  weld
    (pb-is %proposed (pb-go (pb-mk %task [%o ~] ~ 'agent') p ~))
    (expect !>(?=(^ (rules-broken:orr p))))
    (expect !>(?=(~ (rules-broken:orr (pb-o ~[['rules' ~]])))))
  ==
::  the page's own guard is on about, and a message names its person in to
++  test-status-about-guard-empty-about
  =/  g=(list [@t json])  ~[['effect' s+'propose'] ['about' s+'person/alice']]
  =/  p  (pb-pol ~[~[['effect' s+'approve'] ['by' s+'agent']] g])
  ;:  weld
    (pb-is %proposed (pb-go (pb-mk %message (pb-o ~[['to' s+'person/alice'] ['via' s+'chat']]) ~ 'agent') p ~))
    (pb-is %proposed (pb-go (pb-mk %fact (pb-o ~[['subject' s+'person/alice'] ['attr' s+'mood']]) ~ 'agent') p ~))
    (pb-is %proposed (pb-go (pb-mk %resolve (pb-o ~[['situation' s+'person/alice']]) ~ 'agent') p ~))
    (pb-is %approved (pb-go (pb-mk %message (pb-o ~[['to' s+'person/bob'] ['via' s+'chat']]) ~ 'agent') p ~))
    ::  an approve rule still means the about that was given
    %+  pb-is  %proposed
    (pb-go (pb-mk %message (pb-o ~[['to' s+'person/alice'] ['via' s+'chat']]) ~ 'agent') (pb-pol ~[~[['effect' s+'approve'] ['about' s+'person/alice']]]) ~)
  ==
--
