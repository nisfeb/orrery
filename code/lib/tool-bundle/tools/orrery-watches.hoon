::  orrery-watches: list, add, or remove background monitors in watches.json
::
/<  tools  /lib/tools.hoon
/<  orr  /lib/orrery.hoon
/<  om  /lib/orrery-mcp.hoon
^-  tool:tools
|%
++  name  'orrery_watches'
++  description
  'Manage background monitors in watches.json (flight, commitment, renewal, url, page): list watches (default action "list"), add/replace one (action "add"), or remove by id (action "remove"). URL watches require public https URLs.'
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['action' [%string '"list" (default), "add", or "remove"']]
      ['id' [%string 'watch id (required for add/remove)']]
      ['type' [%string '"flight", "commitment", "renewal", "url", or "page" (for add)']]
      ['label' [%string 'human-readable label']]
      ['subject' [%string 'body id (for commitment, renewal, or optional url observation)']]
      ['from' [%string 'optional sender/person id for commitment watch']]
      ['since' [%string 'ISO UTC baseline time for commitment watch']]
      ['by' [%string 'ISO UTC deadline for commitment watch']]
      ['renews_on' [%string 'YYYY-MM-DD or ISO UTC renewal date (for renewal watch)']]
      ['lead_days' [%number 'days ahead to warn on renewal (default 14)']]
      ['url' [%string 'HTTPS URL to poll (for url/page watch)']]
      ['json_path' [%string 'dot-separated JSON keys to extract (for url watch)']]
      ['interval_hours' [%number 'poll interval in hours (for url watch)']]
      ['flight' [%string 'flight number (for flight watch)']]
      ['date' [%string 'flight date YYYY-MM-DD (for flight watch)']]
  ==
++  required  *(list @t)
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  ~  bind:m  settle:om
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  ;<  rem=(unit tool-result:tools)  bind:m  (maybe-remote:om %orrery-watches args.st)
  ?^  rem  (pure:m u.rem)
  =/  mode=@t  (fall (arg-nonempty:om args.st 'action') 'list')
  ;<  wj=json  bind:m  (read-json:om / %'watches.json')
  =/  cur=(list json)  (ga:orr wj 'watches')
  ?:  =('list' mode)
    =/  cfg=watch-config:orr  (de-watch-config:orr (gj:orr wj 'flight_api'))
    (pure:m (text:om (pairs:enjs:format ~[['flight_api' (en-watch-config-masked:orr cfg)] ['watches' a+cur]])))
  ?:  =('remove' mode)
    =/  id=(unit @t)  (arg-nonempty:om args.st 'id')
    ?~  id  (pure:m (fail:om 'id: required for remove'))
    =/  kept=(list json)  (skip cur |=(w=json =(u.id (gs:orr w 'id'))))
    ?:  =((lent cur) (lent kept))  (pure:m (fail:om (cat 3 'no watch ' u.id)))
    ;<  err=(unit tang)  bind:m
      (poke-writer:om (pairs:enjs:format ~[['op' s+'set-watches'] ['doc' (pairs:enjs:format ~[['watches' a+kept]])]]))
    ?^  err  (pure:m (fail:om 'the writer refused the poke'))
    (pure:m (text:om (pairs:enjs:format ~[['id' s+u.id] ['ok' b+&]])))
  ?.  =('add' mode)
    (pure:m (fail:om 'action: expected "list", "add", or "remove"'))
  ;<  now=@da  bind:m  get-time:io
  =/  w0=json  [%o (~(del by args.st) 'action')]
  =/  w=json
    ?:  &(=('commitment' (gs:orr w0 'type')) =('' (trim-cord:orr (gs:orr w0 'since'))))
      (set-key:orr w0 'since' s+(en-iso:orr now))
    w0
  =/  v  (validate-watch:orr w)
  ?:  ?=(%| -.v)  (pure:m (fail:om p.v))
  =/  wid=@t  (gs:orr w 'id')
  =/  kept=(list json)  (skip cur |=(x=json =(wid (gs:orr x 'id'))))
  =/  next=(list json)  [w kept]
  ;<  err=(unit tang)  bind:m
    (poke-writer:om (pairs:enjs:format ~[['op' s+'set-watches'] ['doc' (pairs:enjs:format ~[['watches' a+next]])]]))
  ?^  err  (pure:m (fail:om 'the writer refused the poke'))
  (pure:m (text:om w))
--
