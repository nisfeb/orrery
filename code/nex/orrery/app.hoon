::  orrery: a model of the user's world. docs/superpowers/specs/2026-09-16-orrery-design.md
::
::  The tree this nexus owns (every persistent path has a row in +on-load):
::    /main.sig                        the writer: every mutation goes through it
::    /web.sig                         binds /apps/orrery; one fiber per request
::    /requests/<id>                   the ephemeral request fibers
::    /bodies/<kind>/<slug>/body       [/orrery %body]
::    /bodies/<kind>/<slug>/obs/<oid>  [/orrery %obs]
::    /actions/<aid>                   [/orrery %action]
::    /schema.json  /policy.json       seeded once; edits survive a reload
::    /beacon/rev                      the change beacon, nested so it streams
::    /tr/last                         the last writer outcome, as json
::    /tr/log                          the audit ring, the last 500 ops
::    /tr/inbox                        ship traffic, its own ring of 500
::    /shares.json                     what we share out, by body id
::    /shares.sig                      the inbox other ships poke
::    /share-offers.json               what was offered to us
::    /ship-remotes.json               what we accepted, a row per share
::    /sync.sig                        the follower: pull, then push
::    /outbox/<id>  /tell.sig          what is to be told another ship, and the fiber that tells it (version 126)
::    /clients.json                    the minted keys, salted hashes only
::    /telegram.sig                    the telegram reader: drains the inbox
::    /telegram-inbox/<update_id>      an update the webhook took, until read
::    /exec.sig                        the executor: approved actions carried out, the todo list kept in step
::    /exec-last.json                  what its last pass did
::    /calendar-seen.json              the calendar occurrences the ship has written
::    /calendar-events-last.json       what the calendar events reader last did
::    /mail.json  /mail-last.json  /mail-seen.json  /mail-recent.json  /mail.sig   the mail reader (version 52)
::    /brief-last.json  /brief.sig       the daily brief (version 52): the last one sent, its tags and text
::    /read.json  /read-last.json  /read-recent.json  /read-inbox/<id>  /read.sig   the read channel (version 59): text a client hands the ship
::    /follows/<name>  /follow.sig      the lattice pages followed (version 66): each page sent, its situation, where it stands
::    /travel.json  /position.json  /geocache.json  /leave-last.json  /leave.sig   time to leave (version 69)
::    /trip.json  /trips.json           the trip the owner is on, and what their arrivals taught (version 73)
::    /health.json  /work.json  /drives.json  /review-last.json  /review.sig   the week (version 74): health and work a day each, the drives, the Sunday review
::    /nudge-last.json  /nudge.sig  /rhythm.json   the day's nudges (version 75): habits in the gaps, a break, family time; the owner's day as they set it
::    /nag-last.json                    when each late high-priority action was last pushed (version 110)
::    /evening-last.json                the day the evening review's push last went, and its counts (version 130)
::    /chat-lists-seen.json             how many DMs and channels the chat reader last held, so emptied lists are flagged (version 111)
::    /model-down.json                  since when the model has not answered, so the owner is told once (version 111)
::    /briefs/<day>  /reviews/<day>     each day's brief and each Sunday's review, kept for a journal (version 116)
::    /world.json                       the world digest an agent reads as a session starts (version 116)
::    /map.json                         the places, their zones and the open situations as GeoJSON, for lattice's map (version 151)
::    /current.noun                     the bodies with only their current rows, for the readers of the present (version 119)
::    /outdoors.json  /weather.json  /weather.sig  /parks-last.json  /parks.sig   the weather and nearby parks (version 76)
::    /location.json  /location.sig   the owner's position shared for a while, and peers' shared with us (version 88)
::    /sphere-shares.json  /sphere-offers.json  /sphere-follows.json   spheres shared out, offered in, and followed (version 90)
::    /feeds/<sphere>/head.json  /feeds/<sphere>/p<n>.json  a shared sphere's feed, a hundred entries a page; /feed-state.json what went in it
::    /feed.sig   the feed writer; /private.json  the rows the owner keeps to themselves (version 90)
::    /armillary.sig   follows this ship's Armillary: its offer laid over every setting the owner did not pick by hand (version 96)
::    /refining/<aid>                  the lock a refine request holds on its action
::    /tools                           the tools nexus call_tool relays to: /code holds lib/tool-bundle, /main.sig and /runs/<id> are the kernel's (version 161)
::    the page and the manifests       laid fresh on every load, not %fall
::
::  ROADS ARE NEXUS-RELATIVE. A desk-installed app cannot learn its own
::  absolute path, so every road is [%| up lane], where up is the number
::  of steps from the calling fiber to the nexus root: 0 for the writer
::  and the binder, 1 for a request fiber at /requests/<id>.
::
::  THE WRITER MUST NOT CRASH. +rise-wait restarts a failed process by
::  consuming the next poke without processing it, so every refusal is a
::  branch that returns cleanly and writes /tr/last.
::
/<  orr   /lib/orrery.hoon
/<  om    /lib/orrery-mcp.hoon
/<  nt    /lib/tools.hoon
/&  bundle  /lib/tool-bundle/
/&  icon  icon.svg
/&  page-html  orrery.html
/&  page-css   orrery.css
/&  page-js    orrery.js
=<  ^-  nexus:nexus
    |%
    ++  on-load
      |=  =ball:tarball
      ^-  bole:tarball
      =/  tile=json
        %-  pairs:enjs:format
        :~  title+s+'Orrery'
            info+s+'What is going on in your world'
            color+s+'#2f855a'
            image+s+'/grubbery/tiles/icon/orrery'
            href+s+'/apps/orrery'
            kind+s+'app'
        ==
      =/  link=json
        (pairs:enjs:format ~[['name' s+'orrery'] ['description' s+'A model of your world']])
      %+  spin:loader  ball
      :~  (manifest:loader 0)
          [%over %& [/ %'tile.json'] [[/ %json] tile]]
          [%over %& [/ %'link.json'] [[/ %json] link]]
          [%over %& [/ %'weir.json'] [[/ %json] weir-json]]
          [%over %& [/ %'icon.svg'] [[/ %mime] icon]]
          ::  the page carries its stylesheet and script: one request
          [%over %& [/ %'orrery.html'] [[/ %mime] [p.page-html (as-octs:mimes:html (inline-page:orr q.q.page-html q.q.page-css q.q.page-js))]]]
          [%over %& [/ %'orrery.css'] [[/ %mime] page-css]]
          [%over %& [/ %'orrery.js'] [[/ %mime] page-js]]
          [%fall %& [/ %'main.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'web.sig'] [[/ %sig] ~]]
          [%fall %| /requests empty-dir:loader]
          [%fall %| /bodies empty-dir:loader]
          [%fall %| /actions empty-dir:loader]
          [%fall %| /tr empty-dir:loader]
          [%fall %| /beacon empty-dir:loader]
          [%fall %& [/ %'schema.json'] [[/ %json] starter-schema:orr]]
          ::  the schema as it was before the ship last added a
          ::  release's keys to it (+upgrade-schema, version 64)
          [%fall %& [/ %'schema-before.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'policy.json'] [[/ %json] starter-policy:orr]]
          [%fall %& [/beacon %rev] [[/ %json] (numb:enjs:format 0)]]
          [%fall %& [/tr %last] [[/ %json] [%o ~]]]
          [%fall %& [/tr %log] [[/ %json] [%a ~]]]
          [%fall %& [/tr %inbox] [[/ %json] [%a ~]]]
          ::  sharing (spec section 11). shares.json: body id to the ships
          ::  it is shared with and the mode. shares.sig: the inbox other
          ::  ships poke offers, revokes and edits into. share-offers.json:
          ::  what was offered to us. ship-remotes.json: what we accepted.
          ::  sync.sig: the follower that pulls and pushes.
          [%fall %& [/ %'shares.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'shares.sig'] [[/ %sig] ~]]
          ::  groups.json: our facts for the shell's usergroups, the
          ::  /public road to shares.sig (version 149) and the /orrery/
          ::  share groups (version 153), laid by groups.sig alone
          ::  (+lay-groups)
          [%stay %& [/ %'groups.json']]
          [%fall %& [/ %'groups.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'share-offers.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'ship-remotes.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'sync.sig'] [[/ %sig] ~]]
          ::  outbox: one grub per message for another ship, which the tell
          ::  fiber sends and culls, so no request or inbox waits on a
          ::  remote poke (version 126)
          [%fall %| /outbox empty-dir:loader]
          [%fall %& [/ %'tell.sig'] [[/ %sig] ~]]
          ::  offer-answers.json: what each ship we offered a sphere or a
          ::  body did with it, <id>|<ship> to taken, why and when
          [%fall %& [/ %'offer-answers.json'] [[/ %json] [%o ~]]]
          ::  clients.json: the minted keys, each a salted hash of its
          ::  secret with a name, an identity and a scope (spec section 11,
          ::  phase 3)
          [%fall %& [/ %'clients.json'] [[/ %json] [%o ~]]]
          ::  the on-ship generator: its settings (the owner's own key
          ::  lives here and is never served; Armillary's is read from its
          ::  offer at each call, never kept here) and what its last pass did
          [%fall %& [/ %'generator.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'generator-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'gen.sig'] [[/ %sig] ~]]
          ::  reconcile: the passes of orrery-utils' reconcile.py on the
          ::  ship, twice a day; what the last run did
          [%fall %& [/ %'reconcile.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'reconcile-last.json'] [[/ %json] [%o ~]]]
          ::  the telegram reader (version 29): settings with the bot token
          ::  and webhook secret, never served; the context window, the
          ::  last update handled, the business connections checked, and
          ::  the inbox the webhook writes into
          [%fall %& [/ %'telegram.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'telegram-recent.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'telegram-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'telegram-connections.json'] [[/ %json] [%o ~]]]
          [%fall %| /telegram-inbox empty-dir:loader]
          [%fall %& [/telegram-inbox %rev] [[/ %json] (numb:enjs:format 0)]]
          [%fall %& [/ %'telegram.sig'] [[/ %sig] ~]]
          ::  the executor (version 34): the fiber that carries out the
          ::  approved actions the ship can serve and keeps the calendar's
          ::  todo list in step, and what its last pass did
          [%fall %& [/ %'exec.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'exec-last.json'] [[/ %json] [%o ~]]]
          ::  the calendar events reader (version 47): what of the
          ::  calendar the ship has already written, and its record
          [%fall %& [/ %'calendar-seen.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'calendar-events-last.json'] [[/ %json] [%o ~]]]
          ::  the chat reader (version 39): its settings, its record, the
          ::  ids it has read, its window, and the fiber that polls
          [%fall %& [/ %'chat.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'chat-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'chat-lists-seen.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'model-down.json'] [[/ %json] [%o ~]]]
          [%fall %| /briefs empty-dir:loader]
          [%fall %| /reviews empty-dir:loader]
          [%fall %& [/ %'world.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'map.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'current.noun'] [[/orrery %current] [%0 ~]]]
          [%fall %& [/ %'chat-seen.json'] [[/ %json] [%a ~]]]
          [%fall %& [/ %'chat-recent.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'chat.sig'] [[/ %sig] ~]]
          ::  the mail reader and the daily brief (version 52)
          [%fall %& [/ %'mail.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'mail-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'mail-seen.json'] [[/ %json] [%a ~]]]
          [%fall %& [/ %'mail-recent.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'mail.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'brief-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'brief-checks.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'brief.sig'] [[/ %sig] ~]]
          ::  the read channel (version 59): what clients hand the ship
          ::  to read, until read; its settings, record and window
          [%fall %& [/ %'read.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'read-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'read-recent.json'] [[/ %json] [%o ~]]]
          [%fall %| /read-inbox empty-dir:loader]
          [%fall %& [/read-inbox %rev] [[/ %json] (numb:enjs:format 0)]]
          [%fall %& [/ %'read.sig'] [[/ %sig] ~]]
          ::  %reins inference settings & pasted text dumps (version 158)
          [%fall %& [/ %'reins.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'reins-active.json'] [[/ %json] [%o ~]]]
          ::  reins work reader (version 160): hourly reader of %reins sessions
          ::  and cleared snapshots into sphere/coding situations
          [%fall %& [/ %'reins-work.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'reins-work-state.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'reins-work-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'reins-work.sig'] [[/ %sig] ~]]
          [%fall %| /dumps empty-dir:loader]
          [%fall %& [/dumps %rev] [[/ %json] (numb:enjs:format 0)]]
          [%fall %& [/ %'dump.sig'] [[/ %sig] ~]]
          ::  the browsing reader (version 98): its settings, record and
          ::  window, what the extension sent waiting to be laid by day,
          ::  the days of visits and pages, and the fiber
          [%fall %& [/ %'browsing.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'browsing-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'browsing-recent.json'] [[/ %json] [%o ~]]]
          ::  what the owner has been into, the week's pass (version 99)
          [%fall %& [/ %'browsing-interests.json'] [[/ %json] [%o ~]]]
          ::  the bodies the owner said a page is not about (version 101)
          [%fall %& [/ %'browsing-not.json'] [[/ %json] [%o ~]]]
          [%fall %| /browsing-inbox empty-dir:loader]
          [%fall %& [/browsing-inbox %rev] [[/ %json] (numb:enjs:format 0)]]
          [%fall %| /browsing empty-dir:loader]
          [%fall %| /browsing/visits empty-dir:loader]
          [%fall %| /browsing/pages empty-dir:loader]
          ::  what each reader did with each run and update, a grub a day
          ::  per reader, forty days (version 102)
          [%fall %| /verdicts empty-dir:loader]
          [%fall %| /verdicts/telegram empty-dir:loader]
          [%fall %| /verdicts/chat empty-dir:loader]
          [%fall %| /verdicts/mail empty-dir:loader]
          [%fall %| /verdicts/web empty-dir:loader]
          [%fall %| /verdicts/browsing empty-dir:loader]
          [%fall %& [/ %'browse.sig'] [[/ %sig] ~]]
          ::  the lattice pages followed (version 66): one grub per page
          ::  sent, and the fiber that looks at them
          [%fall %| /follows empty-dir:loader]
          [%fall %& [/ %'follow.sig'] [[/ %sig] ~]]
          ::  time to leave (version 69): the settings, the owner's
          ::  position (one grub, overwritten, never a history), the
          ::  addresses Mapbox placed, the record, and the fiber
          [%fall %& [/ %'travel.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'position.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'geocache.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'leave-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'trip.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'trips.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'health.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'work.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'drives.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'review-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'review.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'nudge-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'nag-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'evening-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'rhythm.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'outdoors.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'weather.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'parks-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'weather.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'parks.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'location.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'sphere-shares.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'sphere-offers.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'sphere-follows.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'feed-state.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'private.json'] [[/ %json] [%a ~]]]
          [%fall %& [/ %'peer-actions.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'situation-shares.json'] [[/ %json] [%o ~]]]
          [%fall %| /feeds empty-dir:loader]
          [%fall %& [/ %'feed.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'location.sig'] [[/ %sig] ~]]
          ::  following Armillary (version 96): the fiber that looks at
          ::  this ship's Armillary every minute
          [%fall %& [/ %'armillary.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'nudge.sig'] [[/ %sig] ~]]
          [%fall %& [/ %'leave.sig'] [[/ %sig] ~]]
          ::  watches (version NN): the flight API and page watches, and
          ::  the hourly fiber that checks them
          [%fall %& [/ %'watches.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'templates.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'watch.sig'] [[/ %sig] ~]]
          ::  rise.json: per fiber, its crashes in a row and when it tries
          ::  again (+rise-later, version 60)
          [%fall %& [/ %'rise.json'] [[/ %json] [%o ~]]]
          ::  corrections.json: the facts the owner struck, newest first;
          ::  the writer writes no row that says one again (version 60)
          [%fall %& [/ %'corrections.json'] [[/ %json] [%a ~]]]
          ::  refine (version 36): one lock grub per action being refined
          [%fall %| /refining empty-dir:loader]
          ::  version 97: three files written since 87 and 95 that no row
          ::  declared, so every reload dropped them: the place lookups'
          ::  settings (the owner's Brave key) and record, and the sharing
          ::  trust. A row here is what keeps a grub through a load.
          [%fall %& [/ %'search.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'search-last.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'sphere-trust.json'] [[/ %json] [%o ~]]]
          ::  trusted co-owner ships (Phase 1): trust record (main.sig only),
          ::  offers (main.sig only), telemetry (rpc.sig only), replay dedupe
          ::  ring, RPC fiber, ephemeral RPC jobs, and MCP reply rendezvous
          [%fall %& [/ %'owners.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'owner-offers.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'owner-status.json'] [[/ %json] [%o ~]]]
          [%fall %& [/ %'rpc-seen.json'] [[/ %json] [%a ~]]]
          [%fall %& [/ %'rpc.sig'] [[/ %sig] ~]]
          [%fall %| /rpc-jobs empty-dir:loader]
          [%fall %| /mcp-reply empty-dir:loader]
          ::  the tools nexus (version 161): call_tool with
          ::  path=<instance>/tools pokes its main.sig, which runs the
          ::  tool at /tools/runs/<id> (+tools-mount)
          [%over %| /tools (tools-mount ball bundle)]
      ==
    ::
    ++  on-file
      |=  [=rail:tarball =blot:tarball]
      ^-  spool:fiber:nexus
      |=  =prod:fiber:nexus
      =/  m  (fiber:fiber:nexus ,~)
      ^-  process:fiber:nexus
      ?+    rail  stay:m
          ::  the writer. It reaches nothing at rise: a jailed install
          ::  (weir not yet approved) would have every bowl poke vetoed.
          ::  A crashed writer comes back by itself after a minute (more
          ::  if it crashes again), refusing the pokes that come
          ::  meanwhile rather than dropping one (+rise-later). person/me
          ::  is laid by the first request instead.
          [~ %'main.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery writer: failed")
        ;<  ~  bind:m  upgrade-schema
        ;<  ~  bind:m  strip-generator
        |-
        ;<  [=from:fiber:nexus =sage:tarball]  bind:m  take-idle-poke
        ;<  changed=?  bind:m  (apply from sage)
        ::  the beacon is also how the generator hears of the change: the
        ::  writer never pokes it, since a soft poke waits for its
        ::  consumption and the generator pokes the writer back, and the
        ::  two waited on each other for ever (2026-09-19, a pass filing
        ::  two proposals)
        ;<  ~  bind:m  ?.(changed (pure:m ~) bump-beacon)
        $
          ::  the HTTP binder. bind-http-self is veto-tolerant: jailed,
          ::  it logs and waits; the approval reload binds for real.
          [~ %'web.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery web: failed")
        ;<  ~  bind:m  (bind-http-self:io [~ /apps/orrery])
        http-dispatch:io
          ::  the inbox: other ships poke offers, revokes, and observations
          ::  on bodies shared with them in edit mode. The sender is the
          ::  transport's; the payload is data; nothing reaches the writer
          ::  without by and source rewritten here. A local poke carries
          ::  nothing and does nothing.
          [~ %'shares.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery inbox: failed")
        ::  the road any ship pokes is named in groups.json, under
        ::  /public, by /groups.sig
        |-
        ;<  [=from:fiber:nexus =sage:tarball]  bind:m  take-idle-poke
        =/  src=(unit @p)  (get-poke-src:io from)
        ;<  our=@p  bind:m  get-our:io
        ;<  ~  bind:m
          ?:  |(?=(~ src) =(our (fall src our)))  (pure:m ~)
          (take-inbox (fall src our) sage)
        $
          ::  the follower: every five minutes, and whenever prodded (an
          ::  accept, a sync request), pull every body another ship shared
          ::  with us and push our own observations back on the ones shared
          ::  in edit mode.
          [~ %'sync.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery sync: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m
          ?:  del  (pure:m ~)
          ;<  ~  bind:m  sync-pass
          ;<  ~  bind:m  sphere-follow-pass
          situation-pass
        ;<  now=@da  bind:m  get-time:io
        ;<  rm=(map @t json)  bind:m  (read-map (rf 0 / %'ship-remotes.json'))
        ;<  fl=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-follows.json'))
        =/  soon=?  &(!del (sync-soon:orr (weld ~(val by rm) ~(val by fl)) now))
        ;<  ~  bind:m  (set-timer:io /tick (add now ?:(soon ~s5 ~m5)))
        ;<  *  bind:m  take-idle-poke
        ;<  ~  bind:m  (cancel-timer:io /tick)
        ;<  ~  bind:m  take-burst
        $
          ::  the one writer of groups.json (+lay-groups): on its rise, so
          ::  groups the shell dropped come back, and whenever shares.json,
          ::  sphere-shares.json or owners.json changes, so a share, unshare
          ::  or co-owner change reaches its group at once. Nothing else
          ::  writes the file, since a read and a write are two darts and
          ::  two writers lose updates
          [~ %'groups.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery groups: failed")
        ;<  *  bind:m  (keep:io /sh (rf 0 / %'shares.json') ~)
        ;<  *  bind:m  (keep:io /ss (rf 0 / %'sphere-shares.json') ~)
        ;<  *  bind:m  (keep:io /ow (rf 0 / %'owners.json') ~)
        |-
        ;<  ~  bind:m  lay-groups
        ;<  ~  bind:m  take-groups-news
        $
          ::  the co-owner RPC fiber: sole cross-ship sender on 3-lane
          ::  hourly wires, primary beacon fan-out, delegate beacon mirror,
          ::  telemetry writer, and MCP rendezvous dispatcher
          [~ %'rpc.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery rpc: failed")
        ;<  *  bind:m  (keep:io /rpc-rev (rf 0 /beacon %rev) ~)
        rpc-loop
          ::  the generator: woken by the beacon after a change, by a
          ::  cooldown timer, and by POST /api/generate. It settles for
          ::  twenty seconds so a burst of writes is one pass, then runs
          ::  one; a pass is skipped while the prompt it would send is the
          ::  one it sent last. Nothing here writes model state: proposals
          ::  go to the writer as act ops. It is never poked by the writer.
          [~ %'gen.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery generator: failed")
        ;<  *  bind:m  (keep:io /gen (rf 0 /beacon %rev) ~)
        |-
        ;<  in=gen-in  bind:m  (take-gen-in /gen)
        ;<  del=?  bind:m  (is-delegate 0)
        ?:  del  $
        ::  a settle timer that fired after its pass began is not a wake;
        ::  a cooldown timer is one, the pass the limits held back
        ?:  &(?=(%wake -.in) !?=([%cooldown *] path.in))  $
        =/  force=?  ?:(?=(%poke -.in) (force-of sage.in) |)
        =/  urgent=(unit (list @t))  ?:(?=(%poke -.in) (urgent-of sage.in) ~)
        ::  off, and not forced: no settle, so a burst of writes drains
        ::  at once instead of twenty seconds a pair
        ;<  cfg-json=json  bind:m  (read-json (rf 0 / %'generator.json'))
        ?.  |(force enabled:(de-config:orr cfg-json))  $
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (set-timer:io /settle (add now ~s20))
        ::  whatever ends the settle: twenty seconds with no news, two
        ::  minutes in all, or a run-now, which keeps its force. Until
        ::  version 67 the next news ended it, so a busy ship ran a pass,
        ::  every body loaded for the digest, for every two writes
        ;<  second=gen-in  bind:m  (settle-gen now)
        ;<  ~  bind:m  (cancel-timer:io /settle)
        =/  forced=?  |(force ?:(?=(%poke -.second) (force-of sage.second) |))
        =/  urg=(unit (list @t))
          ?^  urgent  urgent
          ?:(?=(%poke -.second) (urgent-of sage.second) ~)
        ;<  again=(unit @da)  bind:m  (gen-pass forced urg)
        ::  held by a limit: wake when it lifts, so the changes made
        ::  meanwhile become one pass then
        ;<  ~  bind:m  ?~(again (pure:m ~) (set-timer:io /cooldown u.again))
        $
          ::  reconcile: at rise, twice a day, and on POST /api/reconcile,
          ::  the passes of orrery-utils' reconcile.py (times, activities,
          ::  participants, people, the approved merges, retire, prune),
          ::  moved on-ship 2026-09-20. Nothing here writes: every change
          ::  goes to the writer as an op. It is never poked by the writer.
          [~ %'reconcile.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery reconcile: failed")
        ;<  *  bind:m  (keep:io /rec (rf 0 /beacon %rev) ~)
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m  ?:(del (pure:m ~) reconcile-pass)
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (set-timer:io /tick (add now ~h12))
        ;<  ~  bind:m  (idle-until-poke /rec)
        ;<  ~  bind:m  (cancel-timer:io /tick)
        $
          ::  the telegram reader (version 29): wakes on the inbox, drains
          ::  it in update order, runs the bot's pipeline for each and
          ::  files the facts through the writer. It is never poked by
          ::  the writer; an urgent message pokes the generator. The
          ::  owner's wake route pokes it, and a retry timer wakes it
          ::  when the model could not read an update.
          [~ %'telegram.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery telegram: failed")
        ;<  *  bind:m  (keep:io /tg (rf 0 /telegram-inbox %rev) ~)
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m  ?:(del (pure:m ~) tg-drain)
        ;<  *  bind:m  (take-gen-in /tg)
        $
          ::  the chat reader (version 39): every poll_minutes, the writs
          ::  and posts changed since the last pass, read through Tlon's
          ::  own JSON, each through the reader's pipeline. Nothing pokes
          ::  it but the owner's wake, which runs a pass at once.
          [~ %'chat.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery chat: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  poll=@ud  bind:m  ?:(del (pure:(fiber:fiber:nexus ,@ud) 5) chat-pass)
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (cancel-timer:io /poll)
        ;<  ~  bind:m  (set-timer:io /poll (add now (mul (max 1 poll) ~m1)))
        ;<  *  bind:m  (take-gen-in /chat)
        $
          ::  the mail reader (version 52): every poll_minutes, auspex's
          ::  mail tree walked and each new message from someone else
          ::  read through the reader's pipeline; the owner's replies to
          ::  the daily brief read as moves and facts
          [~ %'mail.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery mail: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  poll=@ud  bind:m  ?:(del (pure:(fiber:fiber:nexus ,@ud) 5) mail-pass)
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (cancel-timer:io /mail-poll)
        ;<  ~  bind:m  (set-timer:io /mail-poll (add now (mul (max 1 poll) ~m1)))
        ;<  *  bind:m  (take-gen-in /mail)
        $
          ::  the reins work reader (version 160): every interval_minutes
          ::  (default 60), or at once on POST /api/reins/wake, read
          ::  %reins active and cleared sessions into sphere/coding. Wait
          ::  two minutes after load before the first automatic pass so
          ::  reloads do not immediately burst model calls (wake still
          ::  fires at once).
          [~ %'reins-work.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery reins-work: failed")
        ;<  boot=@da  bind:m  get-time:io
        ;<  ~  bind:m  (set-timer:io /reins-work-poll (add boot ~m2))
        ;<  *  bind:m  (take-gen-in /reins-work)
        |-
        ;<  ~  bind:m  (cancel-timer:io /reins-work-poll)
        ::  a co-owner ship reads nothing itself: the primary does
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  poll=@ud  bind:m  ?:(del (pure:(fiber:fiber:nexus ,@ud) 60) reins-work-pass)
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (cancel-timer:io /reins-work-poll)
        ;<  ~  bind:m  (set-timer:io /reins-work-poll (add now (mul (max 1 poll) ~m1)))
        ;<  *  bind:m  (take-gen-in /reins-work)
        $
          ::  the read channel (version 59): wakes on its inbox, reads
          ::  each text a client handed in through the reader's pipeline,
          ::  and files the facts; a text the model could not read waits
          ::  five minutes and is tried again
          [~ %'read.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery read: failed")
        ;<  *  bind:m  (keep:io /rd (rf 0 /read-inbox %rev) ~)
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  again=?  bind:m  ?:(del (pure:(fiber:fiber:nexus ,?) |) read-drain)
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (cancel-timer:io /read-retry)
        ;<  ~  bind:m  ?.(again (pure:(fiber:fiber:nexus ,~) ~) (set-timer:io /read-retry (add now ~m5)))
        ;<  *  bind:m  (take-gen-in /rd)
        $
          ::  the dump fiber: routes and extracts pasted transcripts, chat logs,
          ::  and notes into existing or new situations (or holds for owner input)
          [~ %'dump.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery dump: failed")
        ;<  *  bind:m  (keep:io /dmp (rf 0 /dumps %rev) ~)
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m  ?:(del (pure:m ~) dump-drain)
        ;<  *  bind:m  (take-gen-in /dmp)
        $
          ::  the browsing reader (version 98): what the extension sends
          ::  is laid by day as it comes; each interval, or at once on a
          ::  wake, the pages the matcher ties go to the model, and old
          ::  text is trimmed
          [~ %'browse.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery browse: failed")
        ;<  *  bind:m  (keep:io /bw (rf 0 /browsing-inbox %rev) ~)
        ::  not =|, which starts a flag at yes
        =/  force=?  |
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m
          ?:  del  (pure:m ~)
          ;<  ~  bind:m  browse-drain
          (browse-pass force)
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (cancel-timer:io /browse)
        ;<  ~  bind:m  (set-timer:io /browse (add now ~h1))
        ;<  in=gen-in  bind:m  (take-gen-in /bw)
        $(force ?=(%poke -.in))
          ::  the lattice pages followed (version 66): every five minutes
          ::  each page sent is looked at where lattice keeps it; one
          ::  edited is read again, one moved is followed at its new
          ::  path, one gone is noted, and one whose situation is over is
          ::  left. ponytail: a poll, not a keep per page, so an edit
          ::  reaches the ship within five minutes; a keep per page when
          ::  that is too slow
          [~ %'follow.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery follow: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m  ?:(del (pure:m ~) follow-pass)
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (cancel-timer:io /follow-poll)
        ;<  ~  bind:m  (set-timer:io /follow-poll (add now ~m5))
        ;<  *  bind:m  (take-gen-in /fl)
        $
          ::  time to leave (version 69): an hour's look at what is
          ::  ahead, and a timer at each point a plan needs looking at
          ::  again before its alert; a new position pokes it
          [~ %'tell.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery tell: failed")
        |-
        ;<  ~  bind:m  tell-pass
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (set-timer:io /tell (add now ~h1))
        ;<  ~  bind:m  (idle-until-poke /tell)
        ;<  ~  bind:m  (cancel-timer:io /tell)
        $
          ::  the tell fiber (version 126): each message in the outbox, sent
          ::  once; a poke wakes it, and an hour's timer in case none came
          [~ %'leave.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery leave: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  next=(unit @da)  bind:m
          ?:  del  (pure:(fiber:fiber:nexus ,(unit @da)) ~)
          ;<  on=(unit @da)  bind:(fiber:fiber:nexus ,(unit @da))  trip-step
          ;<  plan=(unit @da)  bind:(fiber:fiber:nexus ,(unit @da))  leave-pass
          (pure:(fiber:fiber:nexus ,(unit @da)) ?~(on plan ?~(plan on `(min u.on u.plan))))
        ;<  now=@da  bind:m  get-time:io
        =/  wake=@da  ?~(next (add now ~h1) (max (add now ~m1) (min u.next (add now ~h1))))
        ;<  ~  bind:m  (set-timer:io /leave wake)
        ;<  ~  bind:m  (idle-until-poke /leave)
        ;<  ~  bind:m  (cancel-timer:io /leave)
        $
          ::  the watch fiber (version NN): an hour's look; each watch
          ::  due is checked and the owner told when it changed. A new
          ::  watch or a set key pokes it
          [~ %'watch.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery watch: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  wake=(unit @da)  bind:m  ?:(del (pure:(fiber:fiber:nexus ,(unit @da)) ~) watch-pass)
        ;<  now=@da  bind:m  get-time:io
        =/  at=@da  ?~(wake (add now ~h1) (max (add now ~m1) (min u.wake (add now ~h1))))
        ;<  ~  bind:m  (set-timer:io /watch at)
        ;<  ~  bind:m  (idle-until-poke /watch)
        ;<  ~  bind:m  (cancel-timer:io /watch)
        $
          ::  the daily brief (version 52): at brief_at on the owner's clock
          ::  (07:00 unless set, version 140), once the owner turned it on
          ::  (version 138), never mailed since version 130; the owner's
          ::  wake makes one now
          [~ %'weather.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery weather: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m  ?:(del (pure:m ~) weather-pass)
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (set-timer:io /weather (add now ~m30))
        ;<  ~  bind:m  (idle-until-poke /weather)
        ;<  ~  bind:m  (cancel-timer:io /weather)
        $
          ::  the weather (version 76): the forecast every two hours and
          ::  the alerts every half hour, for the owner's point
          [~ %'feed.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery feed: failed")
        ;<  *  bind:m  (keep:io /feed (rf 0 /beacon %rev) ~)
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  more=?  bind:m  ?:(del (pure:(fiber:fiber:nexus ,?) |) feed-pass)
        ?:  more  $
        ;<  in=gen-in  bind:m  (take-gen-in /feed)
        ?.  ?=(%news -.in)  $
        ;<  del2=?  bind:m  (is-delegate 0)
        ?:  del2  $
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (set-timer:io /feed-settle (add now ~s20))
        ;<  ~  bind:m  (settle-feed now)
        ;<  ~  bind:m  (cancel-timer:io /feed-settle)
        $
          ::  the sphere feed (version 90): on the beacon, once a burst of
          ::  writes has been still for twenty seconds (two minutes at
          ::  most), each shared sphere's new rows go into its feed and the
          ::  ships that read it are woken; a poke (a share made, a follow
          ::  accepted) runs a pass at once. A pass that hit its cap runs
          ::  again at once.
          [~ %'armillary.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery armillary: failed")
        =|  last=(unit json)
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  got=(unit json)  bind:m  ?:(del (pure:(fiber:fiber:nexus ,(unit json)) last) armillary-offer)
        ;<  ~  bind:m
          ?:  del  (pure:m ~)
          ?~  got  (pure:m ~)
          ?:  =(got last)  (pure:m ~)
          %+  poke-writer  0
          (pairs:enjs:format ~[['op' s+'follow-armillary'] ['offer' u.got]])
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (set-timer:io /armillary (add now ~m1))
        ;<  ~  bind:m  (idle-until-poke /armillary)
        ;<  ~  bind:m  (cancel-timer:io /armillary)
        $(last got)
          ::  following Armillary (version 96): a new offer from this
          ::  ship's Armillary goes to the writer, which lays it over each
          ::  setting that follows; Armillary moves within five minutes of
          ::  its vendor, so a minute here adds little to that
          [~ %'location.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery location: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m  ?:(del (pure:m ~) location-pass)
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (set-timer:io /location (add now ~m10))
        ;<  ~  bind:m  (idle-until-poke /location)
        ;<  ~  bind:m  (cancel-timer:io /location)
        $
          ::  location shared for a while (version 88): each new fix to
          ::  every live grant, on a poke from the position route; every
          ::  ten minutes the grants that ran out are ended
          [~ %'parks.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery parks: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m
          ?:  del  (pure:m ~)
          ;<  ~  bind:m  parks-pass
          ;<  ~  bind:m  geocode-known
          search-pass
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (set-timer:io /parks (add now ~h12))
        ;<  ~  bind:m  (idle-until-poke /parks)
        ;<  ~  bind:m  (cancel-timer:io /parks)
        $
          ::  the parks near the owner (version 76): weekly, or when the
          ::  owner changes the location or the distance; and a point for
          ::  every known address (version 77), twice a day or on a wake
          [~ %'nudge.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery nudge: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m
          ?:  del  (pure:m ~)
          ::  one read of the bodies and the actions for the round's three
          ::  passes (version 118); none of them changes either
          ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
          ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
          ;<  ~  bind:m  (nag-pass acts)
          ;<  ~  bind:m  (world-pass all acts)
          ;<  ~  bind:m  (map-pass all)
          ;<  ~  bind:m  (nudge-pass all)
          ;<  ~  bind:m  (evening-pass acts)
          ;<  ~  bind:m  (brief-ticks-pass all acts)
          (brief-checks-pass all)
        ;<  now=@da  bind:m  get-time:io
        ;<  ~  bind:m  (set-timer:io /nudge (add now ~m5))
        ;<  ~  bind:m  (idle-until-poke /nudge)
        ;<  ~  bind:m  (cancel-timer:io /nudge)
        $
          ::  the day's nudges (version 75): every five minutes, one push
          ::  at most, three a day, none in the quiet hours
          [~ %'review.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery review: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  now=@da  bind:m  get-time:io
        ;<  tz=@t  bind:m  local-tz
        =/  day=@t  (local-day:orr now tz)
        =/  sunday=?  =(0 (dow-of:orr day))
        =/  six=@da  (utc-of:orr (add (fall (day-da:orr day) now) ~h18) tz)
        ;<  ~  bind:m
          ?:  |(del !&(sunday (gte now six) (lth now (add six ~h1))))  (pure:(fiber:fiber:nexus ,~) ~)
          (review-send day |)
        =/  next=@da
          ?:  &(sunday (lth now six))  six
          (utc-of:orr (add (fall (day-da:orr (next-sunday:orr day)) now) ~h18) tz)
        ;<  ~  bind:m  (cancel-timer:io /review)
        ;<  ~  bind:m  (set-timer:io /review (add next ~s1))
        ;<  in=gen-in  bind:m  (take-gen-in /review)
        ;<  del2=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m
          ?:  |(del2 !?=(%poke -.in))  (pure:(fiber:fiber:nexus ,~) ~)
          ;<  now=@da  bind:(fiber:fiber:nexus ,~)  get-time:io
          (review-send (local-day:orr now tz) &)
        $
          ::  the week's review (version 74): at six on Sunday evening on
          ::  the owner's clock, once the owner turned it on (version 138);
          ::  the owner's wake makes one now
          [~ %'brief.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery brief: failed")
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  now=@da  bind:m  get-time:io
        ;<  tz=@t  bind:m  local-tz
        ;<  rhythm-j=json  bind:m  (read-json (rf 0 / %'rhythm.json'))
        =/  mi=@ud  brief-at:(de-rhythm:orr rhythm-j)
        =/  day=@t  (local-day:orr now tz)
        =/  at=@da  (clock-on:orr day tz mi)
        ;<  ~  bind:m
          ?:  |(del !&((gte now at) (lth now (add at ~h1))))  (pure:(fiber:fiber:nexus ,~) ~)
          (brief-send day |)
        ::  a time the owner moves holds from the next look, within half an
        ::  hour, since a look comes at least that often (version 140); the
        ::  hour after the time is the window, so the brief is never missed
        =/  next=@da
          %+  min  (add now ~m30)
          ?:((lth now at) at (clock-on:orr (day-after:orr day) tz mi))
        ;<  ~  bind:m  (cancel-timer:io /brief)
        ;<  ~  bind:m  (set-timer:io /brief (add next ~s1))
        ;<  in=gen-in  bind:m  (take-gen-in /brief)
        ;<  del2=?  bind:m  (is-delegate 0)
        ;<  ~  bind:m
          ?:  |(del2 !?=(%poke -.in))  (pure:(fiber:fiber:nexus ,~) ~)
          ;<  now=@da  bind:(fiber:fiber:nexus ,~)  get-time:io
          (brief-send (local-day:orr now tz) &)
        $
          ::  the executor (version 34): on orrery's beacon it carries out
          ::  the approved actions it can serve; on the calendar's store it
          ::  keeps the todo list and the task actions in step. It pokes
          ::  the writer, the calendar and auspex, and is poked by nothing
          ::  but the owner's wake. The calendar is found through link on
          ::  every pass, so one installed after the rise is kept from the
          ::  pass that first finds it, with no restart. A %fell on /cal is
          ::  not consumed, so a calendar removed and installed again is
          ::  kept again only once the fiber restarts: a wake, the owner's
          ::  wake route included, restarts the loop's wait, not the keep.
          [~ %'exec.sig']
        ;<  ~  bind:m  (rise-later prod "%orrery executor: failed")
        ;<  *  bind:m  (keep:io /exec (rf 0 /beacon %rev) ~)
        =/  kept=?  |
        =/  seen=(unit exec-seen)  ~
        =/  force=?  &
        |-
        ;<  del=?  bind:m  (is-delegate 0)
        ;<  [k=? s=(unit exec-seen) busy=?]  bind:m
          ?:  del  (pure:(fiber:fiber:nexus ,[? (unit exec-seen) ?]) [kept seen |])
          ;<  k1=?  bind:(fiber:fiber:nexus ,[? (unit exec-seen) ?])
            ?:(kept (pure:(fiber:fiber:nexus ,?) &) keep-calendar)
          ;<  [s1=(unit exec-seen) b1=?]  bind:(fiber:fiber:nexus ,[? (unit exec-seen) ?])
            (exec-run seen force)
          (pure:(fiber:fiber:nexus ,[? (unit exec-seen) ?]) [k1 s1 b1])
        ::  a pass that moved something runs again at once: the settles
        ::  inside it took the beacon's news, so an approval made while
        ::  it ran would otherwise wait for the next wake
        ?:  busy  $(kept k, seen s, force &)
        ::  an hour with no news still wakes it: an occurrence crosses
        ::  now on its own, and the events reader must say so
        ;<  now=@da  bind:m  get-time:io
        ::  and the next occurrence's start, half a minute after it, so
        ::  its series moves on then (version 80)
        ;<  rec=json  bind:m  (read-json (rf 0 / %'calendar-events-last.json'))
        =/  due=(unit @da)  (de-iso:orr (gs:orr rec 'due'))
        =/  wake=@da
          ?.  &(?=(^ due) (gth (add u.due ~s30) now))  (add now ~h1)
          (min (add now ~h1) (add u.due ~s30))
        ;<  ~  bind:m  (set-timer:io /exec-hour wake)
        ;<  in=gen-in  bind:m  take-exec-in
        ;<  ~  bind:m  (cancel-timer:io /exec-hour)
        ;<  del2=?  bind:m  (is-delegate 0)
        ?:  del2  $(kept k, seen s, force |)
        ::  news comes in bursts: a sync writing a hundred events, an
        ::  owner approving five actions. One pass once the burst has
        ::  been still for three seconds, not a pass per change, each
        ::  turning the store (version 67). The owner's wake and the
        ::  hour's timer run at once
        ;<  ~  bind:m  ?.(?=(%news -.in) (pure:(fiber:fiber:nexus ,~) ~) settle-exec)
        $(kept k, seen s, force !?=(%news -.in))
          ::  one ephemeral fiber per in-flight request
          [[%requests ~] @]
        ::  a request that crashed ends: nothing would ever poke it
        ::  awake, and a dart here could fail it again at once. The kick
        ::  first, or a late answer queued before it would crash the
        ::  request's first step at a reload
        ;<  ~  bind:m  take-kick
        ?^  prod
          ;<  ~  bind:m  request-crashed
          (pure:m ~)
        (handle-request name.rail)
          ::  one ephemeral fiber per in-flight co-owner RPC job (depth 1)
          [[%rpc-jobs ~] @]
        ;<  ~  bind:m  take-kick
        ?^  prod
          ;<  ~  bind:m  rpc-job-crashed
          (pure:m ~)
        (handle-rpc-job name.rail)
      ==
    --
|%
::  ==  roads
::
++  rf  |=([up=@ud p=path n=@ta] ^-(road:tarball [%| up [%& p n]]))
++  rv  |=([up=@ud p=path] ^-(road:tarball [%| up [%| p]]))
++  body-dir  |=([kind=@tas slug=@ta] ^-(path /bodies/[kind]/[slug]))
++  obs-dir   |=([kind=@tas slug=@ta] ^-(path /bodies/[kind]/[slug]/obs))
::  +tools-mount: the /tools nexus, reseeded on every load the way the
::  kernel's shell reseeds its own: the bundle (lib/tool-bundle: the
::  tools and the three libs they import, kept as source by its name)
::  laid over the live /tools, the bundle winning, so main.sig and /runs
::  live on and a changed tool takes.
::
++  tools-mount
  |=  [=ball:tarball bundle=(axal (map @ta mime))]
  ^-  bole:tarball
  =/  live=bole:tarball
    =/  sub=(unit ball:tarball)  (~(dap ba:tarball ball) /tools)
    ?~(sub *bole:tarball (ball-to-bole:tarball u.sub))
  (merge-boles:nt live (seed-tools:nt bundle))
::  develop's http-res is a core, the dist kernel's a door whose road is
::  unused: taken bare, it builds on both (version 149)
++  srv  http-res:io
::  ==  after a crash (version 60): calendar's +rise-later (da42ed6)
::
::  +rise-later: a fiber that crashed goes on after a while by itself,
::  where +rise-wait:io left it down until some poke came, and took that
::  poke's payload as its restart signal: the writer lost the first op
::  after a crash, and the readers, the brief and the executor, which
::  nothing pokes, stayed down until a reload. A crash that comes again
::  waits longer, 1, 2, 4 and up to 60 minutes (the count starts over
::  two quiet hours after the last), and only the first two print their
::  whole trace. A poke that comes while it waits is refused at once (a
::  nack) rather than held or dropped.
::
::  rise-later itself never fails: grubbery restarts a failed fiber at
::  once, in the same event, so a failure here would spin the ship. Its
::  clock and timer are soft, on fixed wires (a nonce is itself a
::  bowl.sig poke); with either refused it parks until a poke comes.
::
::  ponytail: fibers that crash in the same moment (a refused weir
::  fails them all) each write rise.json back from what they read, so
::  a row can be lost and that fiber's count starts again at 1; it
::  still waits. A grub per fiber would end it.
::
::  What it prints follows docs/logging.md. The kernel already prints
::  %fiber-crash and the trace for every crash, so orrery prints one
::  line at >> with the retry plan and never the trace. A weir that
::  refuses the clock or the timer is one fault across every fiber:
::  rise.json records it once under parked, the fiber that records it
::  prints one line at >>> with the remedy, the rest stay silent, and
::  a clean start clears the record.
::
++  rise-later
  |=  [=prod:fiber:nexus msg=tape]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ~  bind:m  take-kick
  ::  a clean start takes down any wait an earlier run left set: its wake
  ::  would come to a fiber no longer waiting for it
  ?~  prod
    ;<  *  bind:m  (soft-behn /rise/rest [[/ %timer-rest] `wire`/rise])
    ::  the weir answers again: a recorded park is over
    ;<  log=json  bind:m  (read-json (rf 0 / %'rise.json'))
    ?.  (has-key:orr log 'parked')  (pure:m ~)
    ;<  *  bind:m
      (over-as-soft:io (rf 0 / %'rise.json') [[/ %json] (del-key:orr log 'parked')] [/ %json])
    (pure:m ~)
  =/  key=@t  (crip msg)
  ::  what a refused poke fails with; the restart that follows is not a crash
  =/  note=tang  ~[leaf+"{msg}: waiting after a crash; the poke was refused"]
  =/  crash=?  !=(note u.prod)
  ;<  clock=(unit @da)  bind:m  soft-now
  ?~  clock
    ;<  ~  bind:m  (record-park msg "the clock (/sys/bowl.sig)")
    (rise-park note)
  =/  now=@da  u.clock
  ;<  log=json  bind:m  (read-json (rf 0 / %'rise.json'))
  =/  plan  (rise-plan:orr (gj:orr log key) crash now)
  ?.  (gth until.plan now)  (pure:m ~)
  ;<  ~  bind:m
    =/  m  (fiber:fiber:nexus ,~)
    ?.  crash  (pure:m ~)
    =/  mins=tape  (a-co:co (div (sub until.plan now) ~m1))
    ~>  %slog.[2 leaf+?:(=(1 n.plan) "{msg}: crashed; it comes back by itself in {mins} min; the trace is above, file it if it crashes again" "{msg}: crashed again ({(a-co:co n.plan)} times running); next try in {mins} min")]
    ;<  *  bind:m
      %^  over-as-soft:io  (rf 0 / %'rise.json')
        [[/ %json] (set-key:orr log key (rise-row:orr plan now))]
      [/ %json]
    (pure:m ~)
  ;<  set=?  bind:m
    (soft-behn /rise/set [[/ %timer-set] `[wire @da]`[/rise until.plan]])
  ;<  ~  bind:m
    ?:  |(set !crash)  (pure:(fiber:fiber:nexus ,~) ~)
    (record-park msg "the timer (/sys/behn)")
  (rise-park note)
::  +upgrade-schema: the stored schema gains what the releases since
::  it was written added (+schema-upgrade:orr), at the writer's rise,
::  which is every start and so every release. The document as it was
::  is kept beside it first. Nothing when it is already at the newest.
::  Soft, and with no clock: this runs before the writer's first wait,
::  where a failure would start it again in the same event
::
++  upgrade-schema
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cur=json  bind:m  (read-json (rf 0 / %'schema.json'))
  =/  next=json  (schema-upgrade:orr cur)
  ?:  =(cur next)  (pure:m ~)
  ;<  *  bind:m  (over-as-soft:io (rf 0 / %'schema-before.json') [[/ %json] cur] [/ %json])
  ;<  *  bind:m  (over-as-soft:io (rf 0 / %'schema.json') [[/ %json] next] [/ %json])
  (pure:m ~)
::  +strip-generator: generator.json and search.json as +creds-migrate
::  leaves them: no address or key the offer gives, and an own pick from
::  before 106 sorted into the owner's key or a copy of the vendor's.
::  At the writer's rise like +upgrade-schema, before any poke; soft, and
::  with no clock, for the same reason
::
++  strip-generator
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  offer=(unit json)  bind:m  armillary-offer
  =/  todo=(list [name=@t file=@ta])  ~[['generator' %'generator.json'] ['search' %'search.json']]
  |-
  ?~  todo  (pure:m ~)
  ;<  cur=json  bind:m  (read-json (rf 0 / file.i.todo))
  ?.  ?=([%o *] cur)  $(todo t.todo)
  =/  next=(map @t json)  (creds-migrate:orr name.i.todo p.cur offer)
  ?:  =(p.cur next)  $(todo t.todo)
  ;<  *  bind:m  (over-as-soft:io (rf 0 / file.i.todo) [[/ %json] [%o next]] [/ %json])
  $(todo t.todo)
::  +record-park: a weir that refuses a road every fiber needs, kept
::  once in rise.json under parked and said once, at >>>, with the
::  remedy; a park already recorded is not news (docs/logging.md)
::
++  record-park
  |=  [msg=tape why=tape]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  log=json  bind:m  (read-json (rf 0 / %'rise.json'))
  ?:  =((crip why) (gs:orr log 'parked'))  (pure:m ~)
  ;<  *  bind:m
    (over-as-soft:io (rf 0 / %'rise.json') [[/ %json] (set-key:orr log 'parked' s+(crip why))] [/ %json])
  ~>  %slog.[3 leaf+"{msg}: parked, the weir refuses {why}; grant it on /apps/grubbery/permits, then reload"]
  (pure:m ~)
::  +request-crashed: a request fiber that crashed. The kernel printed
::  the trace; here the count goes into rise.json under %orrery request
::  (+rise-plan's count, which starts over after two quiet hours) and
::  one line at >> says so the first time (docs/logging.md)
::
++  request-crashed
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  clock=(unit @da)  bind:m  soft-now
  ?~  clock  (pure:m ~)
  =/  key=@t  '%orrery request'
  ;<  log=json  bind:m  (read-json (rf 1 / %'rise.json'))
  =/  plan  (rise-plan:orr (gj:orr log key) & u.clock)
  ;<  *  bind:m
    (over-as-soft:io (rf 1 / %'rise.json') [[/ %json] (set-key:orr log key (rise-row:orr plan u.clock))] [/ %json])
  ?.  =(1 n.plan)  (pure:m ~)
  ~>  %slog.[2 leaf+"%orrery request: a request crashed; the trace is above, file it; the count is in rise.json under %orrery request"]
  (pure:m ~)
::  +take-kick: the start's kick, taken before anything is sent (rule 9
::  of the crash-loop rules; calendar's +take-kick). A reload or a
::  restart queues a null kick behind the inputs already waiting (a
::  timer's wake, news, a late answer), and a first step that sends
::  asserts it was kicked (%real-input-to-oneshot-step), so a queued
::  input crashed it: every reload counted as a crash, and each one
::  lengthened the wait. Real inputs are held for the steps that wait.
::
++  take-kick
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  |=  input:fiber:nexus
  :+  ~  q.state
  ?~(in [%done ~] [%skip ~])
::  +rise-park: wait for the /rise wake; a poke meanwhile is refused with
::  note (the restart it brings is not a crash, see +rise-later)
::
++  rise-park
  |=  note=tang
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%wait ~]
      [~ %poke * *]
    ?.  =([/ %timer-wake] p.sage.u.in)  [%fail note]
    ?.  ?=([%rise *] !<(path q.sage.u.in))  [%wait ~]
    [%done ~]
  ==
::  +soft-behn: a poke to the timer service, & when it landed. A refusal
::  (a weir without /sys/behn) is | rather than a failure. The wire is
::  fixed: a nonce would ask /sys/bowl.sig for entropy, refusable too.
::
++  soft-behn
  |=  [=wire =bask:tarball]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  ~  bind:m
    (send-dart:io %node wire &+&+[/sys/behn %'main.behn-state'] %poke bask)
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%skip ~]
      ~  [%wait ~]
      [~ %veto %node * * *]
    ?.  =(wire wire.dart.u.in)  [%skip ~]
    [%done |]
      [~ %pack * *]
    ?.  =(wire wire.u.in)  [%skip ~]
    [%done =(~ err.u.in)]
  ==
::  +soft-now: the time, or ~ when /sys/bowl.sig refuses (+get-time:io
::  fails instead). The answer and its ack come in either order.
::
++  soft-now
  =/  m  (fiber:fiber:nexus ,(unit @da))
  ^-  form:m
  ;<  ~  bind:m
    (send-dart:io %node /rise/now &+&+[/sys %'bowl.sig'] %poke [[/ %bowl-req] %now])
  ;<  first=(unit (each @da ~))  bind:m
    =/  mi  (fiber:fiber:nexus ,(unit (each @da ~)))
    ^-  form:mi
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %veto %node * * *]
      ?.  =(/rise/now wire.dart.u.in)  [%skip ~]
      [%done ~]
        [~ %pack * *]
      ?.  =(/rise/now wire.u.in)  [%skip ~]
      ?^(err.u.in [%done ~] [%done `[%| ~]])
        [~ %poke * *]
      ?.  =([/ %time] p.sage.u.in)  [%skip ~]
      [%done `[%& !<(@da q.sage.u.in)]]
    ==
  ?~  first  (pure:m ~)
  ?:  ?=(%| -.u.first)
    ::  acked: now the answer
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %poke * *]
      ?.  =([/ %time] p.sage.u.in)  [%skip ~]
      [%done `!<(@da q.sage.u.in)]
    ==
  ::  the answer first: take its ack
  ;<  ~  bind:m
    =/  md  (fiber:fiber:nexus ,~)
    ^-  form:md
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %pack * *]
      ?.  =(/rise/now wire.u.in)  [%skip ~]
      [%done ~]
    ==
  (pure:m `p.u.first)
::  ==  the ask
::
++  weir-json
  ^-  json
  =/  line  |=([r=@t w=@t] `json`(pairs:enjs:format ~[['road' s+r] ['why' s+w]]))
  %-  pairs:enjs:format
  :~  :-  'poke'
      :-  %a
      :~  (line '/sys/bowl.sig' 'read the current time and our ship')
          (line '/sys/eyre/' 'bind /apps/orrery and answer requests')
          (line '/sys/push/' 'notify you when the assistant proposes or files an action. Refuse this and proposals wait silently in the inbox')
          (line '/sys/gall/' 'tell another ship you shared a body with it, revoke that, send it your observations on a body it shared with you in edit mode, and send an approved message as a Tlon DM. Refuse this and sharing with ships and DMs are unavailable; everything else works')
          (line '/sys/behn/' 'the follower ticks every five minutes to pull what other ships shared with you, and a message to another ship gives up after thirty seconds. Refuse this and sharing with ships is unavailable')
          ::  nothing pokes the registry since 153, but the line stays: the
          ::  kernel's +migrate-approvals reads a grant of it as the owner's
          ::  consent to our usergroups when a ship migrates from an older
          ::  kernel, so dropping it could lose share groups there
          (line '/sys/ames/registry' 'let other ships poke your inbox with an offer, a revoke, or edits on a body you shared with them. Refuse this and sharing with ships is unavailable')
          (line '/sys/iris/' 'ask a model over HTTPS when the state changes, so it can propose actions, and ask Mapbox how long the drive to your next appointment takes from where you are. Refuse this and the on-ship generator is off; orrery-utils can still run it from a computer')
          (line '/sys/scry/' 'read your Tlon messages, the DMs and the group channels you pick, so what people tell you on Urbit becomes facts the ship knows. Refuse this and the ship reads no chat')
          (line '/apps/shell/desks/calendar.desk/' 'put an approved calendar action on your calendar, an approved task in its todo list, and keep the two in step. Refuse this and those actions wait for another executor')
          (line '/apps/shell/desks/auspex.desk/' 'send an approved message by mail. Refuse this and mail actions wait for another executor')
      ==
      :-  'peek'
      :-  %a
      :~  (line '/sys/link/' 'find where this app is installed, so the page can address its own writer and an offer can say where to read')
          (line '/sys/ames/ships/' 'read a body another ship shared with you, and keep it current. Refuse this and bodies shared with you are unavailable')
          (line '/apps/shell/desks/calendar.desk/' 'read your todo list, so a todo you tick or type is a task the ship knows')
          (line '/apps/shell/desks/lattice.desk/' 'read a page you send to orrery from lattice, and read it again when you edit it, so the situation it describes stays current until it is over. Refuse this and a sent page is read once, as sent')
          (line '/apps/shell/desks/armillary.desk/desk/data/armillary.armillary_app/app-inference.json' 'read your Armillary settings: the address, the key, the model for each feature and the search address your Armillary vendor gives you. Approving this lets orrery run on the AI your vendor runs for you, kept current, unless you pick your own for a setting. Refuse this and orrery keeps only the settings you give it')
          (line '/apps/shell/desks/auspex.desk/' 'read your mail, so what people write you becomes facts the ship knows, and read your replies to the daily brief. Refuse this and the ship reads no mail')
      ==
      ::  sharing writes no usergroup: the share groups are named in
      ::  our groups.json under /orrery/ and the shell makes them
      ::  (+lay-groups)
      ['make' a+~]
  ==
::  ==  the writer
::
::  +apply: one op from a poke. Answers whether the tree changed.
::
++  apply
  |=  [=from:fiber:nexus =sage:tarball]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  our=@p  bind:m  get-our:io
  ::  +get-poke-src reads the ship off the transport. ~ is a fiber
  ::  inside this nexus; our own ship arrives named through the
  ::  agent-facing surface. Anything else is refused.
  =/  src=(unit @p)  (get-poke-src:io from)
  ?.  ?|(?=(~ src) =(our u.src))
    (refuse 'poke' 'a foreign ship may not write here')
  ?:  =([/orrery %bundle] p.sage)
    =/  got=(unit bundle:orr)  (mole |.(;;(bundle:orr q.q.sage)))
    ?~  got  (refuse 'import' 'unreadable bundle')
    (do-import u.got)
  ?.  =([/ %json] p.sage)  (pure:m |)
  =/  jon=json  (fall (mole |.(!<(json q.sage))) ~)
  =/  op=@t  (gs:orr jon 'op')
  ::  sync changes nothing (version 120): the writer takes one poke at a
  ::  time and finishes it first, so a fiber that hands over its ops and
  ::  then a sync knows, once the sync is taken, that every op before it
  ::  has landed (+writer-sync)
  ?:  =('sync' op)  (pure:m |)
  ?:  =('ensure-me' op)  ensure-me
  ?:  =('observe' op)  (do-observe jon)
  ?:  =('upsert-body' op)  (do-upsert-body jon)
  ?:  =('delete-body' op)  (do-delete-body jon)
  ?:  =('merge' op)  (do-merge jon)
  ?:  =('retract' op)  (do-retract jon)
  ?:  =('act' op)  (do-act jon)
  ?:  =('acts' op)  (do-acts jon)
  ?:  =('set-action' op)  (do-set-action jon)
  ?:  =('revise-action' op)  (do-revise-action jon)
  ?:  =('mark-action' op)  (do-mark-action jon)
  ?:  =('set-schema' op)  (do-set-doc %'schema.json' 'set-schema' jon)
  ?:  =('set-preferences' op)  (do-set-preferences jon)
  ?:  =('unalias' op)  (do-unalias jon)
  ?:  =('correct' op)  (do-correct jon)
  ?:  =('uncorrect' op)  (do-uncorrect jon)
  ?:  =('add-preference' op)  (do-add-preference jon)
  ?:  =('add-rule' op)  (do-add-rule jon)
  ?:  =('drop-rule' op)  (do-drop-rule jon)
  ?:  =('set-pause' op)  (do-set-pause jon)
  ?:  =('put-template' op)  (do-put-template jon)
  ?:  =('drop-template' op)  (do-drop-template jon)
  ?:  =('set-policy' op)  (do-set-doc %'policy.json' 'set-policy' jon)
  ?:  =('set-generator' op)  (do-set-generator jon)
  ?:  =('set-telegram' op)  (do-set-telegram jon)
  ?:  =('set-chat' op)  (do-set-chat jon)
  ?:  =('set-mail' op)  (do-set-mail jon)
  ?:  =('set-read' op)  (do-set-merged jon %'read.json' 'set-read')
  ?:  =('set-browsing' op)  (do-set-merged jon %'browsing.json' 'set-browsing')
  ?:  =('browse-not' op)  (do-browse-not jon)
  ?:  =('set-rhythm' op)  (do-set-merged jon %'rhythm.json' 'set-rhythm')
  ?:  =('set-outdoors' op)  (do-set-outdoors jon)
  ?:  =('set-search' op)  (do-set-search jon)
  ?:  =('follow-armillary' op)  (do-follow-armillary jon)
  ?:  =('set-travel' op)  (do-set-travel jon)
  ?:  =('set-watches' op)  (do-set-watches jon)
  ?:  =('add-client' op)  (do-add-client jon)
  ?:  =('drop-client' op)  (do-drop-client jon)
  ?:  =('drop-read' op)  (do-drop-read jon)
  ?:  =('set-reins' op)  (do-set-reins jon)
  ?:  =('set-reins-work' op)  (do-set-merged jon %'reins-work.json' 'set-reins-work')
  ?:  =('drop-dump' op)  (do-drop-dump jon)
  ?:  =('assign-dump' op)  (do-assign-dump jon)
  ?:  =('touch-client' op)  (do-touch-client jon)
  ?:  =('owner-add' op)  (do-owner-add jon)
  ?:  =('owner-drop' op)  (do-owner-drop jon)
  ?:  =('owner-offer' op)  (do-owner-offer jon)
  ?:  =('owner-decline' op)  (do-owner-decline jon)
  ?:  =('owner-accept' op)  (do-owner-accept jon)
  ?:  =('owner-accepted' op)  (do-owner-accepted jon)
  ?:  =('owner-leave' op)  (do-owner-leave jon)
  ?:  =('owner-left' op)  (do-owner-left jon)
  ?:  =('owner-revoked' op)  (do-owner-revoked jon)
  ?:  =('watch-upsert' op)  (do-watch-upsert jon)
  ?:  =('watch-drop' op)  (do-watch-drop jon)
  (refuse op 'unknown op')
::  +do-set-preferences: the owner's style and standing preferences laid
::  over the schema as it is now, so a change made to the rest of it
::  meanwhile stands; held to +de-preferences again, since a poke may
::  come from anywhere the writer is reached
::
++  do-set-preferences
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  req  (de-preferences:orr jon)
  ?:  ?=(%| -.req)  (refuse 'set-preferences' p.req)
  ;<  cur=json  bind:m  (read-json (rf 0 / %'schema.json'))
  =/  next=json  (with-preferences:orr cur style.p.req prefs.p.req)
  ?:  =(cur next)  (note-then-no 'set-preferences' 'unchanged')
  ;<  ~  bind:m  (over:io (rf 0 / %'schema.json') [[/ %json] next])
  ;<  ~  bind:m  (note-by 'set-preferences' & '' (gs:orr jon 'by'))
  (pure:m &)
::  +do-correct: strike a fact: every live row that says it is retracted,
::  whatever wrote it, and the correction is kept, so no source writes it
::  again (+strike-obs at the door of every observe)
::
++  do-correct
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  req  (de-correct:orr jon now)
  ?:  ?=(%| -.req)  (refuse 'correct' p.req)
  =/  c=correction:orr  p.req
  =/  pk  (parse-bid:orr subject.c)
  ?~  pk  (refuse 'correct' 'subject: bad')
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (rv 0 (body-dir kind.u.pk slug.u.pk)) ~)
  =/  rows=(list row:orr)  ?.(?=([~ %ball *] vw) ~ (rows-in:om ball.u.vw))
  =/  hit=(list row:orr)  (struck-rows:orr rows c)
  =/  why=@t  ?:(=('' why.c) 'struck by the owner' (cat 3 'struck by the owner: ' why.c))
  ;<  ~  bind:m  (strike-each hit (cut-utf8:orr why 500) by.c)
  ;<  cs=json  bind:m  (read-json (rf 0 / %'corrections.json'))
  ;<  ~  bind:m  (over:io (rf 0 / %'corrections.json') [[/ %json] (add-correction:orr cs c)])
  ;<  ~  bind:m
    %:  note-by  'correct'  &
      (rap 3 subject.c ' ' attr.c ' = ' value.c ', retracted ' (scot %ud (lent hit)) ~)
      by.c
    ==
  (pure:m &)
++  strike-each
  |=  [rows=(list row:orr) why=@t by=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  rows  (pure:m ~)
  ;<  *  bind:m  (do-retract (pairs:enjs:format ~[['id' s+id.i.rows] ['note' s+why] ['by' s+by]]))
  (strike-each t.rows why by)
::  +do-uncorrect: a correction taken back, by its id: the source may
::  write the fact again; what was retracted stays retracted
::
++  do-uncorrect
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  ;<  cs=json  bind:m  (read-json (rf 0 / %'corrections.json'))
  =/  next=json  (drop-correction:orr cs id)
  ?:  =(next cs)  (note-then-no 'uncorrect' (cat 3 'no correction ' id))
  ;<  ~  bind:m  (over:io (rf 0 / %'corrections.json') [[/ %json] next])
  ;<  ~  bind:m  (note 'uncorrect' & id)
  (pure:m &)
::  +do-add-preference: one standing preference added to the owner's,
::  the same words, however cased, only once, thirty at most
::
++  do-add-preference
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  t=@t  (trim-cord:orr (gs:orr jon 'text'))
  ?:  |(=('' t) (gth (met 3 t) 300))  (refuse 'add-preference' 'text: 1 to 300 bytes')
  ;<  cur=json  bind:m  (read-json (rf 0 / %'schema.json'))
  =/  have=(list @t)  (strings:orr (ga:orr cur 'preferences'))
  ?:  (lien have |=(h=@t =((lower:orr h) (lower:orr t))))  (note-then-no 'add-preference' 'already held')
  ?:  (gte (lent have) 30)  (refuse 'add-preference' 'preferences: 30 held already')
  =/  next=json  (with-preferences:orr cur ~ `(snoc have t))
  ;<  ~  bind:m  (over:io (rf 0 / %'schema.json') [[/ %json] next])
  ;<  ~  bind:m  (note-by 'add-preference' & t (gs:orr jon 'by'))
  (pure:m &)
::  +do-unalias: one alias off a body, the body written as it is less
::  that alias; the owner's to do, since an alias is identity
::
++  do-unalias
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  pk  (parse-bid:orr (gs:orr jon 'id'))
  ?~  pk  (refuse 'unalias' 'id: bad')
  =/  road=road:tarball  (rf 0 (body-dir kind.u.pk slug.u.pk) %body)
  ;<  cur=(unit view:nexus)  bind:m  (peek-soft:io road ~)
  ?.  ?=([~ %file *] cur)  (refuse 'unalias' 'no such body')
  =/  old=(unit body:orr)  (read-body:orr (sang-noun:tarball sang.u.cur))
  ?~  old  (refuse 'unalias' 'unreadable body')
  =/  new=body:orr  (without-alias:orr u.old (gs:orr jon 'alias'))
  ?:  =(new u.old)  (note-then-no 'unalias' 'no such alias')
  ;<  ~  bind:m  (over:io road [[/orrery %body] `stored-body:orr`[%2 new]])
  ;<  ~  bind:m  (note 'unalias' & (rap 3 (gs:orr jon 'id') ' less ' (gs:orr jon 'alias') ~))
  (pure:m &)
::  +refuse: a refusal that leaves the writer standing
::
++  refuse
  |=  [op=@t why=@t]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  ~  bind:m  (note op | why)
  (pure:m |)
::  +note-then-no: a no-op that still leaves its reason in /tr/last
::
++  note-then-no
  |=  [op=@t why=@t]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  ~  bind:m  (note op & why)
  (pure:m |)
++  trail-entry  trail-entry:orr
::  +note: the last writer outcome at /tr/last, and the audit ring at
::  /tr/log (the last 500). Fiber prints reach only the raw console; a
::  grub is readable by every tool.
::
++  note
  |=  [op=@t ok=? why=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  (note-by op ok why '')
::  +note-by: the same outcome with the actor who caused it named
::
++  note-by
  |=  [op=@t ok=? why=@t by=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  entry=json  (trail-entry op ok why by now)
  ;<  ~  bind:m  (over:io (rf 0 /tr %last) [[/ %json] entry])
  ;<  log=json  bind:m  (read-json (rf 0 /tr %log))
  (over:io (rf 0 /tr %log) [[/ %json] (ring:orr log entry 500)])
::  +note-inbox: an outcome of ship traffic, in its own ring (500), so a
::  stranger's pokes never evict the owner's audit log or /tr/last
::
++  note-inbox
  |=  [op=@t ok=? why=@t by=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  (note-inbox-at 0 op ok why by)
::  +note-inbox-at: the same ring from a fiber that is not the nexus
::  root, which a request fiber is
::
++  note-inbox-at
  |=  [up=@ud op=@t ok=? why=@t by=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  entry=json  (trail-entry op ok why by now)
  ;<  log=json  bind:m  (read-json (rf up /tr %inbox))
  (over:io (rf up /tr %inbox) [[/ %json] (ring:orr log entry 500)])
::  +note-refusals: one ship-traffic note per refusal, for the rows a
::  ship sent or holds that the decoder would not take
::
++  note-refusals
  |=  [op=@t by=@t bad=(list [oid=@t why=@t])]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  bad  (pure:m ~)
  ::  the oid is a peer's text: keep it to 64 bytes so the ring holds
  ::  notes rather than one ship's essay
  =/  why=@t  (rap 3 (end [3 64] oid.i.bad) ': ' why.i.bad ~)
  ;<  ~  bind:m  (note-inbox op | why by)
  (note-refusals op by t.bad)
::  +bump-beacon: the change beacon moves once per op that changed the
::  tree, never on a refusal or a no-op. Milliseconds since 1970, so a
::  browser keeps it exact.
::
++  bump-beacon
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  cur-j=json  bind:m  (read-json (rf 0 /beacon %rev))
  =/  cur=@ud  ?:(?=([%n *] cur-j) (fall (rush p.cur-j dem) 0) 0)
  =/  nxt=@ud  (max +(cur) (ms-of:orr now))
  (over:io (rf 0 /beacon %rev) [[/ %json] (numb:enjs:format nxt)])
::  +ensure-me: person/me, named "me", aliased me and I, on our ship
::
++  ensure-me
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  ex=?  bind:m  (peek-exists:io (rf 0 (body-dir %person %me) %body))
  ?:  ex  (pure:m |)
  ;<  our=@p  bind:m  get-our:io
  ;<  now=@da  bind:m  get-time:io
  =/  b=body:orr  [%person 'me' (sy `(list @t)`~['me' 'I']) now `our]
  (write-body 0 %person %me b)
::  +ensure-dirs: make each directory along base/segs, in order
::
++  ensure-dirs
  |=  [up=@ud base=path segs=(list @ta)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  segs  (pure:m ~)
  =/  dir=path  (weld base /[i.segs])
  ;<  ex=?  bind:m  (peek-exists:io (rv up dir))
  ;<  ~  bind:m
    ?:  ex  (pure:(fiber:fiber:nexus ,~) ~)
    ;<  *  bind:(fiber:fiber:nexus ,~)  (make-soft:io (rv up dir) &+empty-dir:loader)
    (pure:(fiber:fiber:nexus ,~) ~)
  (ensure-dirs up dir t.segs)
::  +write-body: create a body with retention on, or merge onto the one
::  there: the name and aliases move, the created stamp stays. Answers
::  whether anything changed.
::
++  write-body
  |=  [up=@ud kind=@tas slug=@ta new=body:orr]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  ~  bind:m  (ensure-dirs up / `(list @ta)`~[%bodies kind slug %obs])
  =/  road=road:tarball  (rf up (body-dir kind slug) %body)
  =/  fresh=body:orr  new(name (fresh-name:orr slug name.new))
  ;<  cur=view:nexus  bind:m  (peek:io road ~)
  ?.  ?=([%file *] cur)
    ::  a vetoed make wrote nothing: the beacon must not move for it
    ;<  err=(unit tang)  bind:m
      (make-gained-soft:io road |+[[[/orrery %body] `stored-body:orr`[%2 fresh]] ~])
    (pure:m ?=(~ err))
  =/  old=(unit body:orr)  (read-body:orr (sang-noun:tarball sang.cur))
  ::  a grub this build cannot read is left where it is: overwriting it
  ::  would throw away a body a later shape may still understand
  ?~  old
    ;<  ~  bind:m  (note 'write-body' | 'unreadable body')
    (pure:m |)
  =/  merged=body:orr  (merge-body:orr u.old new)
  ?:  =(merged u.old)  (pure:m |)
  ;<  ~  bind:m  (over:io road [[/orrery %body] `stored-body:orr`[%2 merged]])
  (pure:m &)
::  +do-observe: bodies first, then observations, then compaction of
::  every subject written. Items that failed to decode are skipped
::  here; the caller already reported them.
::
++  do-observe
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  ;<  cs=json  bind:m  (read-json (rf 0 / %'corrections.json'))
  =/  prep  (prep-observe:orr jon now 'writer')
  ::  a row that says what the owner struck is not written, whoever sent it
  =.  obs.prep  (strike-obs:orr obs.prep (de-corrections:orr cs))
  ::  a sphere a model files waits for the owner's tap until they have
  ::  confirmed a few in that sphere; each sphere a row names exists
  ::  (version 84)
  ;<  trust-j=json  bind:m  (read-json (rf 0 / %'sphere-trust.json'))
  =/  trust=(map @t @ud)  (de-trust:orr trust-j)
  =/  split  (sphere-hold:orr obs.prep trust)
  =.  obs.prep  kept.split
  ;<  c0=?  bind:m  (ensure-spheres now kept.split)
  ;<  c1=?  bind:m  (write-bodies bodies.prep |)
  ;<  c2=?  bind:m  (write-obs obs.prep (sensitive-of:orr policy) |)
  ;<  ~  bind:m
    ?:  =(~ confirmed.split)  (pure:(fiber:fiber:nexus ,~) ~)
    =/  more=(map @t @ud)
      (roll confirmed.split |=([s=@t t=_trust] (~(put by t) s +((~(gut by t) s 0)))))
    (over:io (rf 0 / %'sphere-trust.json') [[/ %json] (en-trust:orr more)])
  ;<  c3=?  bind:m  (ask-spheres held.split)
  =/  subjects=(list bid:orr)
    %~  tap  in
    %-  sy
    %+  murn  obs.prep
    |=(e=(each obs:orr @t) ?:(?=(%& -.e) `subject.p.e ~))
  ;<  ~  bind:m  (compact-each subjects)
  ::  a batch carried from a shared peer belongs in the ship-traffic
  ::  ring, not in the owner's audit log
  =/  who=@t
    =/  os=(list json)  (ga:orr jon 'observations')
    ?~(os '' (gs:orr i.os 'by'))
  ;<  ~  bind:m
    ?:  =('ship' (gs:orr jon 'via'))  (note-inbox 'observe' & '' who)
    (note-by 'observe' & '' who)
  (pure:m ?|(c0 c1 c2 c3))
::  +ensure-spheres: a sphere body for each sphere a batch's rows name,
::  named from its slug ("the-llc" is "The llc"), when the ship has none;
::  sphere/home is "Home" (version 84)
::
++  ensure-spheres
  |=  [now=@da rows=(list (each obs:orr @t))]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  ids=(list @t)
    %~  tap  in
    %-  sy
    %+  murn  rows
    |=  e=(each obs:orr @t)
    ?.  &(?=(%& -.e) =('sphere' attr.p.e))  ~
    `(ref-or-text:orr value.p.e)
  =|  changed=?
  |-
  ?~  ids  (pure:m changed)
  =/  pk  (parse-bid:orr i.ids)
  ?~  pk  $(ids t.ids)
  ;<  ex=?  bind:m  (peek-exists:io (rf 0 (body-dir %sphere slug.u.pk) %body))
  ?:  ex  $(ids t.ids)
  =/  words=tape  (turn (trip slug.u.pk) |=(c=@ ?:(=('-' c) ' ' c)))
  =/  name=@t  (crip ?~(words ~ [(sub i.words ?:(&((gte i.words 'a') (lte i.words 'z')) 32 0)) t.words]))
  ;<  c=?  bind:m  (write-body 0 %sphere slug.u.pk [%sphere name ~ now ~])
  $(ids t.ids, changed |(changed c))
::  +ask-spheres: a held sphere row is the owner's to confirm: a fact
::  action, proposed by whoever filed it (version 84)
::
++  ask-spheres
  |=  held=(list obs:orr)
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =|  changed=?
  |-
  ?~  held  (pure:m changed)
  ;<  c=?  bind:m  (do-act (pairs:enjs:format ~[['action' (sphere-ask:orr i.held)]]))
  $(held t.held, changed |(changed c))
::  +write-bodies: one grub per body in a batch. A refused item or an
::  id that will not parse is skipped, so one bad row never stops the
::  rest of the batch.
::
++  write-bodies
  |=  [items=(list (each [id=bid:orr =body:orr] @t)) changed=?]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ?~  items  (pure:m changed)
  ?:  ?=(%| -.i.items)  (write-bodies t.items changed)
  =/  pk  (parse-bid:orr id.p.i.items)
  ?~  pk  (write-bodies t.items changed)
  ;<  c=?  bind:m  (write-body 0 kind.u.pk slug.u.pk body.p.i.items)
  (write-bodies t.items |(changed c))
::  +write-obs: one grub per observation, under its subject. An unknown
::  subject is noted and skipped; an existing id is a no-op. A repeat on
::  an attribute in sens still counts as a change, so the beacon moves
::  for it as it does for a fresh row and rev tells a key that may write
::  a sensitive attribute nothing about whether its claim was held.
::
++  write-obs
  |=  [items=(list (each obs:orr @t)) sens=(set @t) changed=?]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ?~  items  (pure:m changed)
  ?:  ?=(%| -.i.items)  (write-obs t.items sens changed)
  =/  o=obs:orr  p.i.items
  =/  pk  (parse-bid:orr subject.o)
  ?~  pk  (write-obs t.items sens changed)
  ;<  has=?  bind:m  (peek-exists:io (rf 0 (body-dir kind.u.pk slug.u.pk) %body))
  ?.  has
    ;<  ~  bind:m  (note 'observe' | (cat 3 'unknown subject ' subject.o))
    (write-obs t.items sens changed)
  =/  road=road:tarball  (rf 0 (obs-dir kind.u.pk slug.u.pk) (obs-id:orr o))
  ;<  ex=?  bind:m  (peek-exists:io road)
  ?:  ex
    ::  the same claim again is no news; the same claim corrected (its
    ::  until or its confidence changed, which the id leaves out) after
    ::  the owner retracted it is written as the new row
    ;<  vw=view:nexus  bind:m  (peek:io road ~)
    =/  old=(unit obs:orr)  ?.(?=([%file *] vw) ~ (read-obs:orr (sang-noun:tarball sang.vw)))
    ?.  (revives:orr old o)
      (write-obs t.items sens |(changed (~(has in sens) attr.o)))
    ;<  ~  bind:m  (over:io road [[/orrery %obs] `stored-obs:orr`[%1 o]])
    (write-obs t.items sens &)
  ;<  err=(unit tang)  bind:m
    (make-soft:io road |+[[[/orrery %obs] `stored-obs:orr`[%1 o]] ~])
  (write-obs t.items sens |(changed ?=(~ err)))
::  +do-upsert-body: lay or replace one body. The decoder's refusal is
::  the refusal, so the writer and the route agree on what is valid.
::
++  do-upsert-body
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  got  (de-body:orr (gj:orr jon 'body') now)
  ?:  ?=(%| -.got)  (refuse 'upsert-body' p.got)
  =/  pk  (parse-bid:orr id.p.got)
  ?~  pk  (refuse 'upsert-body' 'id: bad')
  ;<  changed=?  bind:m  (write-body 0 kind.u.pk slug.u.pk body.p.got)
  ;<  ~  bind:m  (note 'upsert-body' & '')
  (pure:m changed)
::  ==  reads: walking the tree
::
::  +read-json: a JSON grub in the instance, [%o ~] when absent
::
++  read-json
  |=  road=road:tarball
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io road ~)
  ?.  ?=([%file *] vw)  (pure:m [%o ~])
  (pure:m (fall (mole |.(!<(json (need-vase:tarball sang.vw)))) [%o ~]))
::  +read-map: a JSON object grub as its map, empty when absent or not
::  an object
::
++  read-map
  |=  road=road:tarball
  =/  m  (fiber:fiber:nexus ,(map @t json))
  ^-  form:m
  ;<  j=json  bind:m  (read-json road)
  (pure:m ?:(?=([%o *] j) p.j ~))
::  +load-bodies: every body under /bodies with its observation rows
::
++  load-bodies
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,(list loaded:orr))
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv up /bodies) ~)
  ?.  ?=([%ball *] vw)  (pure:m ~)
  (pure:m (bodies-in:om ball.vw))
::  +load-current: every body with only the rows that can still matter
::  (version 119), for a reader that folds at the present and reads
::  nothing else of the history: instruct, GET /state and the world
::  digest. current.noun keeps them under the fold revision of /bodies,
::  which moves on every write below it and on nothing else, so a
::  shallow read says whether it holds. A reader that finds it stale
::  loads every body, prunes, and writes it afresh: stamped with the
::  revision read before the load, so a write that lands meanwhile
::  only makes the next reader build it again. Nothing these readers
::  fold is struck at read time: a correction is applied by the writer,
::  as a write below /bodies
::
++  load-current
  |=  [up=@ud multi=(set @t)]
  =/  m  (fiber:fiber:nexus ,(list loaded:orr))
  ^-  form:m
  ;<  fv=view:nexus  bind:m  (peek-shallow:io (rv up /bodies) ~)
  ?.  ?=([%ball *] fv)  (load-bodies up)
  ?~  fil.wave.fv  (load-bodies up)
  =/  key=[@ud @da]  fold.u.fil.wave.fv
  =/  road=road:tarball  (rf up / %'current.noun')
  ;<  cv=view:nexus  bind:m  (peek:io road ~)
  =/  got=(unit stored-current:orr)
    ?.  ?=([%file *] cv)  ~
    (read-current:orr (sang-noun:tarball sang.cv))
  ?:  &(?=(^ got) =(key fold.u.got) =(multi multi.u.got))  (pure:m all.u.got)
  ;<  all=(list loaded:orr)  bind:m  (load-bodies up)
  ;<  now=@da  bind:m  get-time:io
  =/  cur=(list loaded:orr)
    (turn all |=(l=loaded:orr l(rows (current-rows:orr rows.l multi now))))
  ;<  ~  bind:m
    ?.  ?=([%file *] cv)  (pure:(fiber:fiber:nexus ,~) ~)
    (over:io road [[/orrery %current] `stored-current:orr`[%1 key multi cur]])
  (pure:m cur)
::  ==  HTTP
::
++  send-raw
  |=  [eyre-id=@ta code=@ud heads=(list [@t @t]) bod=octs bin=?]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  st=vase  bind:m  get-state:io
  =/  job=(unit json)  (mole |.(!<(json st)))
  ?~  job
    (send-simple:srv eyre-id [[code heads] `bod])
  ;<  rev-j=json  bind:m  (read-json (rf 1 /beacon %rev))
  =/  rev=(unit @ud)  ?:(?=([%n *] rev-j) (rush p.rev-j dem) ~)
  =/  body-t=@t  ?:(bin (en:base64:mimes:html bod) q.bod)
  =/  enc=@tas  ?:(bin %b64 %utf8)
  =/  pid=@ta  `@ta`(gs:orr u.job 'pair_id')
  =/  rid=@ta  `@ta`(gs:orr u.job 'id')
  =/  cal=@tas  ?:(=('mcp' (gs:orr u.job 'caller')) %mcp %http)
  =/  rep=json
    (en-rpc-reply:orr [pid rid cal code heads body-t enc rev `version:orr])
  =/  wrap=json
    %-  pairs:enjs:format
    :~  ['op' s+'send-reply']
        ['ship' s+(gs:orr u.job 'ship')]
        ['base' s+(gs:orr u.job 'base')]
        ['lane' s+(gs:orr u.job 'lane')]
        ['reply' rep]
    ==
  (send-dart:io %node /rpc-out (rf 1 / %'rpc.sig') %poke [[/ %json] wrap])
++  send-json
  |=  [eyre-id=@ta code=@ud jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  bod=octs  (as-octs:mimes:html (en:json:html jon))
  ::  no-store: a browser served the previous /telegram answer after a
  ::  save and the card showed the public url blank (2026-09-21)
  (send-raw eyre-id code ~[['content-type' 'application/json'] ['cache-control' 'no-store']] bod |)
++  send-err
  |=  [eyre-id=@ta code=@ud msg=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  (send-json eyre-id code (err-json:orr msg))
::  +write-then: one op to the writer from a request fiber, then the
::  rest of the answer; 500 when the writer refused the poke. The writer
::  acks an op when it takes it, so the answer waits for the write to
::  land: a client that reads next sees all of it, never half
::
++  write-then
  =/  m  (fiber:fiber:nexus ,~)
  |=  [eyre-id=@ta op=json then=form:m]
  ^-  form:m
  ;<  err=(unit tang)  bind:m  (poke-soft:io (rf 1 / %'main.sig') [[/ %json] op])
  ?^  err  (send-err eyre-id 500 'the writer refused the poke')
  ;<  ~  bind:m  (writer-sync 1)
  then
::  +when-arg: ?at=<iso>, or now. ~ when given and unreadable.
::
++  when-arg
  |=  [args=quay:eyre now=@da]
  ^-  (unit @da)
  =/  v=(unit @t)  (get-key:kv:html-utils 'at' args)
  ?~  v  `now
  (de-iso:orr u.v)
::  +ensure-me-from-request: person/me is laid by the writer on the
::  first request after consent, since the writer itself reaches
::  nothing at rise
::
++  ensure-me-from-request
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 (body-dir %person %me) %body))
  ?:  ex  (pure:m ~)
  ;<  *  bind:m
    (poke-soft:io (rf 1 / %'main.sig') [[/ %json] (pairs:enjs:format ~[['op' s+'ensure-me']])])
  (pure:m ~)
::  +handle-request: one HTTP request, on its own ephemeral fiber.
::  Who is asking is settled by +identify: the owner (eyre's
::  authenticated flag and src equal to our) or a minted key. The lib's
::  +route-of names the route and who may take it; the scoped routes
::  take the actor and apply its scope themselves.
::
++  handle-request
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  [src=@p req=inbound-request:eyre]  bind:m
    (get-state-as:io ,[src=@p inbound-request:eyre])
  ;<  our=@p  bind:m  get-our:io
  =/  parsed  (parse-url:http-utils url.request.req)
  =/  suffix=path  (route-path:orr site.parsed)
  =/  meth=@t  method.request.req
  ;<  del=?  bind:m  (is-delegate 1)
  ::  the telegram webhook carries no cookie and no key: the secret header
  ::  is its whole credential, and it is answered before +identify
  ?:  &(=('POST' meth) ?=([%telegram ~] suffix))
    ?:  del  (send-err eyre-id 409 'delegate mode: point the telegram webhook at the primary ship')
    (serve-telegram-hook eyre-id req)
  =/  route  (route-of:orr meth suffix)
  ::  delegate mode: serve static assets and local co-owner management
  ::  routes locally; refuse primary-only routes; proxy everything else
  ::  to the primary ship via /rpc.sig (including forwarded Bearer keys)
  ?:  del
    (handle-delegate-request eyre-id src our req parsed suffix meth route)
  ;<  who=(unit actor)  bind:m  (identify req src our)
  ?~  who  (send-err eyre-id 403 'forbidden')
  =/  act=actor  u.who
  ::  POST /api/import takes a raw jammed bundle, not JSON: check owner
  ::  access and octet-stream CSRF guards without running de:json:html
  ::  over binary bytes.
  ?:  &(?=(^ route) =(%post-import tag.u.route))
    =/  denied=(unit @t)  (access-refusal:orr act access.u.route)
    ?^  denied  (send-err eyre-id 403 u.denied)
    =/  bref=(unit [code=@ud why=@t])
      %:  import-request-refusal:orr
        body.request.req
        (fall (get-header:http 'content-type' header-list.request.req) '')
        (fall (get-header:http 'sec-fetch-site' header-list.request.req) '')
        owner.act
      ==
    ?^  bref  (send-err eyre-id code.u.bref why.u.bref)
    (serve-import eyre-id body.request.req args.parsed)
  =/  refused=(unit [code=@ud why=@t])
    %:  request-refusal:orr
      meth
      body.request.req
      (fall (get-header:http 'content-type' header-list.request.req) '')
      (fall (get-header:http 'sec-fetch-site' header-list.request.req) '')
      owner.act
      (fall (get-header:http 'origin' header-list.request.req) '')
    ==
  ?^  refused  (send-err eyre-id code.u.refused why.u.refused)
  ;<  ~  bind:m  ensure-me-from-request
  =/  jon=json
    (fall (de:json:html ?~(body.request.req '' q.u.body.request.req)) ~)
  ?~  route  (send-err eyre-id 404 'no such route')
  =/  denied=(unit @t)  (access-refusal:orr act access.u.route)
  ?^  denied  (send-err eyre-id 403 u.denied)
  (dispatch-route eyre-id tag.u.route suffix args.parsed jon act)
++  dispatch-route
  |=  [eyre-id=@ta tag=@tas suffix=path args=quay:eyre jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  s2=@ta  ?:(?=([@ @ @ *] suffix) i.t.t.suffix %$)
  =/  s3=@ta  ?:(?=([@ @ @ @ *] suffix) i.t.t.t.suffix %$)
  =/  s4=@ta  ?:(?=([@ @ @ @ @ *] suffix) i.t.t.t.t.suffix %$)
  ?+  tag  (send-err eyre-id 404 'no such route')
    %get-page               (serve-file eyre-id %'orrery.html')
    %get-css                (serve-file eyre-id %'orrery.css')
    %get-js                 (serve-file eyre-id %'orrery.js')
    %get-icon               (serve-file eyre-id %'icon.svg')
    %get-state              (serve-state eyre-id args act)
    %get-body               (serve-body eyre-id s2 s3 args act)
    %get-body-prep          (serve-body-prep eyre-id s2 s3 act)
    %get-radar              (serve-radar eyre-id act)
    %delete-body            (serve-delete-body eyre-id s2 s3)
    %get-query              (serve-query eyre-id args act)
    %get-resolve            (serve-resolve eyre-id args act)
    %post-observe           (serve-observe eyre-id jon act)
    %post-retract           (serve-retract eyre-id jon act)
    %post-bodies            (serve-bodies eyre-id jon act)
    %post-merge             (serve-merge eyre-id jon)
    %post-act               (serve-act eyre-id jon act)
    %get-actions            (serve-actions eyre-id args act)
    %post-actions           (serve-set-action eyre-id s2 jon act)
    %post-actions-refine    (serve-refine eyre-id s2 jon act)
    %get-settings           (serve-settings eyre-id args)
    %get-preferences        (serve-preferences eyre-id)
    %post-unalias           (serve-unalias eyre-id jon)
    %post-correct           (serve-correct eyre-id jon act)
    %get-corrections        (serve-corrections eyre-id act)
    %delete-corrections     (serve-uncorrect eyre-id s2)
    %post-instruct          (serve-instruct eyre-id jon act)
    %put-preferences        (serve-set-preferences eyre-id jon act)
    %get-schema             (serve-doc eyre-id %'schema.json')
    %put-schema             (serve-set-doc eyre-id 'set-schema' jon)
    %get-policy             (serve-doc eyre-id %'policy.json')
    %put-policy             (serve-set-doc eyre-id 'set-policy' jon)
    %get-rules              (serve-rules eyre-id)
    %post-rules             (serve-add-rule eyre-id jon)
    %delete-rules           (serve-drop-rule eyre-id s2)
    %post-pause             (serve-pause eyre-id jon)
    %get-templates          (serve-doc eyre-id %'templates.json')
    %put-template           (serve-put-template eyre-id s2 jon)
    %delete-template        (serve-drop-template eyre-id s2)
    %post-template-apply    (serve-apply-template eyre-id s2 jon)
    %get-reins              (serve-reins eyre-id)
    %put-reins              (serve-set-reins eyre-id jon)
    %post-reins-test        (serve-reins-test eyre-id)
    %post-reins-wake        (serve-prod eyre-id %'reins-work.sig' 'reins-work')
    %get-reins-work         (serve-reins-work eyre-id)
    %put-reins-work         (serve-set-doc eyre-id 'set-reins-work' jon)
    %get-reins-work-last    (serve-doc eyre-id %'reins-work-last.json')
    %get-dumps              (serve-dumps eyre-id)
    %get-dump               (serve-dump-one eyre-id s2)
    %post-dump              (serve-post-dump eyre-id jon)
    %post-dump-assign       (serve-dump-assign eyre-id s2 jon)
    %post-dump-retry        (serve-dump-retry eyre-id s2)
    %delete-dump            (serve-dump-drop eyre-id s2)
    %post-share             (serve-share eyre-id jon)
    %delete-share           (serve-revoke eyre-id s2 s3 s4)
    %get-shares             (serve-shares eyre-id)
    %post-accept            (serve-accept eyre-id jon)
    %post-decline           (serve-decline eyre-id jon)
    %post-sync              (serve-prod eyre-id %'sync.sig' 'follower')
    %post-clients           (serve-mint eyre-id jon (via-of:orr act))
    %get-clients            (serve-clients eyre-id)
    %delete-clients         (serve-drop-client eyre-id s2 (via-of:orr act))
    %get-generator          (serve-generator eyre-id)
    %put-generator          (serve-set-doc eyre-id 'set-generator' jon)
    %get-armillary          (serve-armillary eyre-id)
    %post-armillary-follow  (serve-armillary-follow eyre-id jon)
    %get-generator-last     (serve-doc eyre-id %'generator-last.json')
    %post-generate          (serve-generate eyre-id jon act)
    %post-reconcile         (serve-reconcile eyre-id)
    %get-reconcile-last     (serve-doc eyre-id %'reconcile-last.json')
    %get-telegram           (serve-telegram eyre-id)
    %put-telegram           (serve-set-telegram eyre-id jon)
    %get-telegram-last      (serve-doc eyre-id %'telegram-last.json')
    %post-telegram-webhook  (serve-set-webhook eyre-id)
    %get-telegram-webhook   (serve-webhook-info eyre-id)
    %post-telegram-wake     (serve-prod eyre-id %'telegram.sig' 'telegram')
    %get-chat               (serve-chat eyre-id act)
    ::  which ship is which person is identity, the owner's to assign:
    ::  a key sets the reader's chats, never its people (security audit)
      %put-chat
    ?:  &(?=(^ scope.act) ?=([%o *] jon) (~(has by p.jon) 'people'))
      (send-err eyre-id 403 'not in scope: people')
    (serve-set-chat eyre-id jon act)
    %get-chat-last          (serve-doc eyre-id %'chat-last.json')
    %post-chat-wake         (serve-prod eyre-id %'chat.sig' 'chat')
    %get-chat-peek          (serve-chat-peek eyre-id args)
    %get-version            (send-json eyre-id 200 (pairs:enjs:format ~[['version' (numb:enjs:format version:orr)]]))
    %get-chat-lists         (serve-chat-lists eyre-id)
    %get-chat-dms           (serve-chat-dms eyre-id)
    %get-chat-channels      (serve-chat-channels eyre-id)
    %post-read              (serve-read eyre-id jon act)
    %delete-read            (serve-read-drop eyre-id s2)
    %post-follow            (serve-follow eyre-id jon act)
    %get-follow             (serve-follow-get eyre-id args)
    %post-follow-wake       (serve-prod eyre-id %'follow.sig' 'follow')
    %post-follow-stop       (serve-follow-stop eyre-id jon)
    %get-travel             (serve-travel eyre-id)
    %put-travel             (serve-set-doc eyre-id 'set-travel' jon)
    %get-watches            (serve-watches eyre-id)
    %put-watches            (serve-set-watches eyre-id jon)
    %get-travel-last        (serve-doc eyre-id %'leave-last.json')
    %post-travel-wake       (serve-prod eyre-id %'leave.sig' 'leave')
    %post-position          (serve-position eyre-id jon)
    %get-read-settings      (serve-read-settings eyre-id)
    %put-read-settings      (serve-set-doc eyre-id 'set-read' jon)
    %get-read-last          (serve-doc eyre-id %'read-last.json')
    %post-read-wake         (serve-prod eyre-id %'read.sig' 'read')
    %post-browsing          (serve-browsing eyre-id jon act)
    %get-browsing           (serve-browsing-status eyre-id act)
    %get-browsing-settings  (serve-browsing-settings eyre-id)
    %put-browsing-settings  (serve-set-doc eyre-id 'set-browsing' jon)
    %get-browsing-last      (serve-doc eyre-id %'browsing-last.json')
    %post-browsing-wake     (serve-prod eyre-id %'browse.sig' 'browsing')
    %get-browsing-page      (serve-browsing-page eyre-id args act)
    %get-browsing-recent    (serve-browsing-recent eyre-id act)
    %get-verdicts           (serve-verdicts eyre-id args)
    %get-explore            (serve-explore eyre-id args)
    %get-rows               (serve-rows eyre-id args)
    %post-browsing-file     (serve-browsing-file eyre-id jon act)
    %post-browsing-unrelate  (serve-browsing-unrelate eyre-id jon act)
    %post-browsing-place    (serve-browsing-place eyre-id jon act)
    %get-mail               (serve-mail eyre-id)
    %put-mail               (serve-set-doc eyre-id 'set-mail' jon)
    %get-mail-last          (serve-doc eyre-id %'mail-last.json')
    %post-mail-wake         (serve-prod eyre-id %'mail.sig' 'mail')
    %get-brief-last         (serve-doc eyre-id %'brief-last.json')
    %get-briefs             (serve-journal eyre-id %briefs %$)
    %get-brief-day          (serve-journal eyre-id %briefs s2)
    %get-reviews            (serve-journal eyre-id %reviews %$)
    %get-review-day         (serve-journal eyre-id %reviews s2)
    %get-world              (serve-world eyre-id act)
    %get-brief-map          (serve-brief-map eyre-id)
    %post-health            (serve-day eyre-id jon %'health.json' health-doc:orr)
    %get-health             (serve-doc eyre-id %'health.json')
    %post-work              (serve-day eyre-id jon %'work.json' work-doc:orr)
    %get-work               (serve-doc eyre-id %'work.json')
    %get-review-last        (serve-doc eyre-id %'review-last.json')
    %post-review-wake       (serve-prod eyre-id %'review.sig' 'review')
    %get-nudge-last         (serve-doc eyre-id %'nudge-last.json')
    %get-evening-last       (serve-doc eyre-id %'evening-last.json')
    %get-rhythm             (serve-rhythm eyre-id)
    %put-rhythm             (serve-set-doc eyre-id 'set-rhythm' jon)
    %get-outdoors           (serve-outdoors eyre-id)
    %put-outdoors           (serve-set-doc eyre-id 'set-outdoors' jon)
    %get-weather            (serve-weather eyre-id)
    %post-geocode-wake      (serve-prod eyre-id %'parks.sig' 'geocode')
    %get-search             (serve-search eyre-id)
    %post-sphere-share      (serve-sphere-share eyre-id jon)
    %delete-sphere-share    (serve-sphere-unshare eyre-id s2 s3 s4)
    %post-sphere-accept     (serve-sphere-accept eyre-id jon)
    %post-private           (serve-private eyre-id jon)
    %get-pairing            (serve-pairing eyre-id)
    %get-private            (serve-private-list eyre-id args)
    %get-sphere-preview     (serve-sphere-preview eyre-id args)
    %get-map                (serve-doc eyre-id %'map.json')
    %get-follows            (serve-follows eyre-id)
    %get-log                (serve-log eyre-id)
    %post-sphere-decline    (serve-sphere-decline eyre-id jon)
    %post-sphere-leave      (serve-sphere-leave eyre-id jon)
    %post-leave             (serve-leave eyre-id jon)
    %post-actions-assign    (serve-assign eyre-id s2 jon act)
    %post-actions-priority  (serve-mark eyre-id s2 jon act |)
    %post-actions-snooze    (serve-mark eyre-id s2 jon act &)
    %post-actions-due       (serve-due eyre-id s2 jon act)
    %post-pairing           (serve-pair eyre-id jon)
    %get-location           (serve-location eyre-id)
    %post-location-share    (serve-location-share eyre-id jon)
    %delete-location-share  (serve-location-unshare eyre-id (rear suffix))
    %post-location-accept   (serve-location-accept eyre-id jon)
    %post-location-decline  (serve-location-decline eyre-id jon)
    %put-search             (serve-set-doc eyre-id 'set-search' jon)
    %post-nudge-wake        (serve-prod eyre-id %'nudge.sig' 'nudge')
    %post-brief-wake        (serve-prod eyre-id %'brief.sig' 'brief')
    %get-exec-last          (serve-doc eyre-id %'exec-last.json')
    %get-calendar-last      (serve-doc eyre-id %'calendar-events-last.json')
    %post-exec-wake         (serve-prod eyre-id %'exec.sig' 'executor')
    %get-export             (serve-export eyre-id)
    %get-owners             (serve-owners eyre-id)
    %post-owners            (serve-add-owner eyre-id jon)
    %delete-owners          (serve-drop-owner eyre-id s2)
    %post-owners-accept     (serve-accept-owner eyre-id jon)
    %post-owners-decline    (serve-decline-owner eyre-id jon)
    %post-owners-leave      (serve-leave-owner eyre-id)
    %get-calendar-calendars  (serve-calendar-calendars eyre-id)
    %get-brief              (serve-brief eyre-id args act)
    %post-watches           (serve-add-watch eyre-id jon)
    %delete-watches         (serve-drop-watch eyre-id s2)
  ==
::  +serve-state: every body with its current attributes, the open
::  situations, the open actions and the schema, as of ?at
::
++  serve-state
  |=  [eyre-id=@ta args=quay:eyre act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  when=(unit @da)  (when-arg args now)
  ?~  when  (send-err eyre-id 400 'at: expected an ISO 8601 UTC time')
  =/  kind=@t  (fall (get-key:kv:html-utils 'kind' args) '')
  ;<  rev=json  bind:m  (read-json (rf 1 /beacon %rev))
  ::  the page names the rev it drew: nothing written since, nothing to
  ::  send but that (every fact the ship takes moves the rev, and a
  ::  situation's phase is read off its times by the page)
  ?:  ?&  ?=(~ (get-key:kv:html-utils 'at' args))
          =(`(en:json:html rev) (get-key:kv:html-utils 'rev' args))
      ==
    (send-json eyre-id 200 (pairs:enjs:format ~[['rev' rev] ['same' b+&]]))
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ::  the current view for the present; a state as of another time
  ::  folds every row
  ;<  all0=(list loaded:orr)  bind:m
    ?^  (get-key:kv:html-utils 'at' args)  (load-bodies 1)
    (load-current 1 (multi-of:orr schema))
  ;<  acts0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  =/  seen  (view-of act all0 acts0 (hidden-for act policy))
  =/  all=(list loaded:orr)  all.seen
  =/  acts=(list [id=@ta a=action:orr])  acts.seen
  ::  a key gets the schema trimmed to its scope: GET /schema is the
  ::  owner's, so the state view must not hand the whole document over.
  ::  A key that may write the sensitive attributes is told their names,
  ::  so it knows what it may write; it still reads no value of one.
  =/  shown-schema=json
    ?~  scope.act  schema
    =/  hide=(set @t)  ?:(sensitive.u.scope.act ~ (hidden-for act policy))
    (scope-schema:orr schema u.scope.act hide)
  =/  multi=(set @t)  (multi-of:orr schema)
  ::  brief: the values and what is open, a tenth the size (version 67)
  =/  brief=?  =(`'1' (get-key:kv:html-utils 'brief' args))
  ?:  brief  (send-json eyre-id 200 (brief-json:orr all acts multi u.when kind rev shown-schema))
  (send-json eyre-id 200 (state-json:orr all acts multi u.when kind rev shown-schema))
::  +serve-observe: decode, answer per item, hand the stamped request to
::  the writer. The ids reported here are the ids the writer makes,
::  because at and by are stamped before either side decodes.
::
++  serve-observe
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  =/  obs-j=json  (gj:orr jon 'observations')
  ?.  |(?=(~ obs-j) ?=([%a *] obs-j))
    (send-err eyre-id 400 'observations: expected an array')
  =/  bodies-j=json  (gj:orr jon 'bodies')
  ?.  |(?=(~ bodies-j) ?=([%a *] bodies-j))
    (send-err eyre-id 400 'bodies: expected an array')
  ?:  (gth (lent (ga:orr jon 'bodies')) max-bodies:orr)
    (send-err eyre-id 400 'bodies: over 50')
  ?:  (gth (lent (ga:orr jon 'observations')) max-obs:orr)
    (send-err eyre-id 400 'observations: over 200')
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  =/  denied=(unit @t)  (deny-observe act jon policy)
  ?^  denied  (send-err eyre-id 403 u.denied)
  ;<  now=@da  bind:m  get-time:io
  =/  stamp
    |=  j=json
    ^-  json
    ?:(&(owner.act !(owner-prefix:orr by.act)) (fill-obs:orr j now by.act) (fill-obs-as:orr j now by.act))
  =/  all-obs=(list json)  (turn (ga:orr jon 'observations') stamp)
  ::  a ship source is the inbox's to set, from the transport: a local
  ::  client sending one would be forging another ship's claim, so the
  ::  item is answered refused and never reaches the writer
  =/  stamped=json
    %-  pairs:enjs:format
    :~  ['op' s+'observe']
        ['bodies' a+(ga:orr jon 'bodies')]
        ['observations' a+(skip all-obs ship-source:orr)]
    ==
  =/  shown=json
    %-  pairs:enjs:format
    :~  ['op' s+'observe']
        ['bodies' a+(ga:orr jon 'bodies')]
        ['observations' a+all-obs]
    ==
  =/  prep  (prep-observe:orr shown now by.act)
  =/  items=(list (each obs:orr @t))  (mark-reserved:orr all-obs obs.prep)
  ;<  bodies-res=(list json)  bind:m  (body-results bodies.prep ~ ~)
  =/  known=(set bid:orr)
    %-  sy
    :-  'person/me'
    %+  murn  bodies.prep
    |=(e=(each [id=bid:orr =body:orr] @t) ?:(?=(%& -.e) `id.p.e ~))
  ::  a key's answer on an attribute it may write but never read says
  ::  nothing about whether the row was already there
  =/  hush=(set @t)  (hidden-for act policy)
  ;<  obs-res=(list json)  bind:m  (obs-results items known hush ~ ~)
  %^  write-then  eyre-id  stamped
  %^  send-json  eyre-id  200
  (pairs:enjs:format ~[['bodies' a+bodies-res] ['observations' a+obs-res]])
::  +body-results: one answer per body in a batch: whether it parsed,
::  and whether the id was already there
::
::    seen carries the ids already answered in this batch, so the second
::    copy of one item answers existing rather than claiming a fresh
::    write. +obs-results below keeps the same set for the rows.
::
++  body-results
  |=  [items=(list (each [id=bid:orr =body:orr] @t)) seen=(set bid:orr) acc=(list json)]
  =/  m  (fiber:fiber:nexus ,(list json))
  ^-  form:m
  ?~  items  (pure:m (flop acc))
  ?:  ?=(%| -.i.items)
    %^  body-results  t.items  seen
    [(err-entry:orr p.i.items) acc]
  =/  pk  (parse-bid:orr id.p.i.items)
  ?~  pk
    %^  body-results  t.items  seen
    [(err-entry:orr 'id: bad') acc]
  =/  bd=bid:orr  id.p.i.items
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body))
  =/  entry=json
    (pairs:enjs:format ~[['id' s+bd] ['ok' b+&] ['existing' b+|(ex (~(has in seen) bd))]])
  %^  body-results  t.items  (~(put in seen) bd)  [entry acc]
::  +obs-results: one answer per observation in the same batch. known
::  carries the bodies the batch is laying, so a row about one of them
::  is not an unknown subject. hush names the attributes the actor may
::  not read: their rows answer without existing, since that flag would
::  tell a writing key whether its exact claim was already held.
::
++  obs-results
  |=  $:  items=(list (each obs:orr @t))
          known=(set bid:orr)
          hush=(set @t)
          seen=(set @ta)
          acc=(list json)
      ==
  =/  m  (fiber:fiber:nexus ,(list json))
  ^-  form:m
  ?~  items  (pure:m (flop acc))
  ?:  ?=(%| -.i.items)
    =/  entry=json  (err-entry:orr p.i.items)
    (obs-results t.items known hush seen [entry acc])
  =/  o=obs:orr  p.i.items
  =/  pk  (parse-bid:orr subject.o)
  ?~  pk
    =/  entry=json  (err-entry:orr 'subject: bad')
    (obs-results t.items known hush seen [entry acc])
  ;<  has=?  bind:m
    ?:  (~(has in known) subject.o)  (pure:(fiber:fiber:nexus ,?) &)
    (peek-exists:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body))
  ?.  has
    =/  why=@t  (cat 3 'unknown subject ' subject.o)
    =/  entry=json  (err-entry:orr why)
    (obs-results t.items known hush seen [entry acc])
  =/  id=@ta  (obs-id:orr o)
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 (obs-dir kind.u.pk slug.u.pk) id))
  =/  entry=json
    ?:  (~(has in hush) attr.o)  (pairs:enjs:format ~[['id' s+id] ['ok' b+&]])
    (pairs:enjs:format ~[['id' s+id] ['ok' b+&] ['existing' b+|(ex (~(has in seen) id))]])
  (obs-results t.items known hush (~(put in seen) id) [entry acc])
::  +find-obs: the body holding an observation id, by a sweep
::
++  find-obs
  |=  [up=@ud id=@ta]
  =/  m  (fiber:fiber:nexus ,(unit [kind=@tas slug=@ta r=row:orr]))
  ^-  form:m
  ;<  all=(list loaded:orr)  bind:m  (load-bodies up)
  %-  pure:m
  |-
  ?~  all  ~
  =/  hit=(unit row:orr)  (find-row rows.i.all id)
  ?~  hit  $(all t.all)
  =/  pk  (parse-bid:orr id.i.all)
  ?~  pk  $(all t.all)
  `[kind.u.pk slug.u.pk u.hit]
++  find-row  find-row:orr
::  +do-retract: the retracted flag and its note. The grub stays.
::
++  do-retract
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  =/  why=@t  (gs:orr jon 'note')
  ?:  (gth (met 3 why) max-note:orr)  (refuse 'retract' 'note: over 500 bytes')
  ;<  hit=(unit [kind=@tas slug=@ta r=row:orr])  bind:m  (find-obs 0 `@ta`id)
  ?~  hit  (refuse 'retract' (cat 3 'no observation ' id))
  ?:  retracted.obs.r.u.hit  (note-then-no 'retract' 'already retracted')
  ::  seen moves to now: the retraction is what the ship recorded, so
  ::  the row is kept the retention from today, labelled retracted, and
  ::  reaches a peer, instead of being culled in the same op
  ;<  now=@da  bind:m  get-time:io
  =/  o=obs:orr  obs.r.u.hit(retracted &, note why, seen now)
  ;<  ~  bind:m
    %+  over:io  (rf 0 (obs-dir kind.u.hit slug.u.hit) id.r.u.hit)
    [[/orrery %obs] `stored-obs:orr`[%1 o]]
  ;<  terms=compact-terms  bind:m  read-compact-terms
  ;<  ~  bind:m  (compact kind.u.hit slug.u.hit terms)
  =/  who=@t  (gs:orr jon 'by')
  ;<  ~  bind:m
    ?:  =('ship' (gs:orr jon 'via'))  (note-inbox 'retract' & why who)
    (note-by 'retract' & why who)
  (pure:m &)
::  +do-delete-body: cull a body's whole directory, its observations
::  with it
::
++  do-delete-body
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  =/  pk  (parse-bid:orr id)
  ?~  pk  (refuse 'delete-body' 'id: expected <kind>/<slug>')
  ?:  =('person/me' id)  (refuse 'delete-body' 'person/me cannot be deleted')
  ;<  ex=?  bind:m  (peek-exists:io (rv 0 (body-dir kind.u.pk slug.u.pk)))
  ?.  ex  (refuse 'delete-body' 'no such body')
  ;<  *  bind:m  (cull-soft:io (rv 0 (body-dir kind.u.pk slug.u.pk)))
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  ;<  ~  bind:m  (reabout acts id ~)
  ;<  ~  bind:m  (note 'delete-body' & '')
  (pure:m &)
::  +do-merge: fold one body into another. The rows move, the references
::  to from are re-pointed at into, the aliases union, and from is
::  culled the way delete-body culls it. The share record is the route's
::  to drop: it needs +self-base, which the writer cannot reach.
::
++  do-merge
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  from=@t  (gs:orr jon 'from')
  =/  into=@t  (gs:orr jon 'into')
  ?:  =(from into)  (refuse 'merge' 'from and into are the same body')
  ?:  =('person/me' from)  (refuse 'merge' 'person/me cannot be merged away')
  =/  fk  (parse-bid:orr from)
  ?~  fk  (refuse 'merge' (cat 3 'no such body ' from))
  =/  ik  (parse-bid:orr into)
  ?~  ik  (refuse 'merge' (cat 3 'no such body ' into))
  ;<  now=@da  bind:m  get-time:io
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  src=(unit loaded:orr)  (loaded-of:orr all from)
  ?~  src  (refuse 'merge' (cat 3 'no such body ' from))
  =/  dst=(unit loaded:orr)  (loaded-of:orr all into)
  ?~  dst  (refuse 'merge' (cat 3 'no such body ' into))
  =/  fresh=(list row:orr)  (move-rows:orr rows.u.src rows.u.dst into)
  =/  pointing=(list [id=bid:orr r=row:orr])  (ref-rows:orr all from now)
  ::  a row the owner keeps private stays private under the id the move
  ::  gives it: the mark is keyed by the row's id (security audit 3.7)
  ;<  pv=json  bind:m  (read-json (rf 0 / %'private.json'))
  =/  priv=(set @t)  (silt (strings:orr ?:(?=([%a *] pv) p.pv ~)))
  =/  carried=(list @t)
    %+  weld
      (murn rows.u.src |=(r=row:orr ?.((~(has in priv) id.r) ~ `id:(resubject:orr r into))))
    (murn pointing |=([* r=row:orr] ?.((~(has in priv) id.r) ~ `id:(repoint:orr r into now))))
  ;<  ~  bind:m
    ?~  carried  (pure:(fiber:fiber:nexus ,~) ~)
    %+  over:io  (rf 0 / %'private.json')
    [[/ %json] a+(turn ~(tap in (~(gas in priv) carried)) |=(t=@t `json`s+t))]
  ;<  ~  bind:m  (ensure-dirs 0 / `(list @ta)`~[%bodies kind.u.ik slug.u.ik %obs])
  ;<  ~  bind:m  (write-rows 0 (obs-dir kind.u.ik slug.u.ik) fresh)
  ;<  ~  bind:m  (repoint-each pointing into now)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  ;<  ~  bind:m  (reabout acts from `into)
  ;<  ~  bind:m  (repeople %'telegram.json' from into)
  ;<  ~  bind:m  (repeople %'chat.json' from into)
  =/  merged=body:orr  (absorb:orr body.u.dst body.u.src)
  ;<  ~  bind:m
    ?:  =(merged body.u.dst)  (pure:(fiber:fiber:nexus ,~) ~)
    %+  over:io  (rf 0 (body-dir kind.u.ik slug.u.ik) %body)
    [[/orrery %body] `stored-body:orr`[%2 merged]]
  ;<  *  bind:m  (cull-soft:io (rv 0 (body-dir kind.u.fk slug.u.fk)))
  ;<  ~  bind:m  (drop-share-at 0 kind.u.fk slug.u.fk from)
  ;<  terms=compact-terms  bind:m  read-compact-terms
  ;<  ~  bind:m  (compact kind.u.ik slug.u.ik terms)
  =/  why=@t
    %+  rap  3
    :~  from  ' -> '  into
        ', moved '  (scot %ud (lent fresh))
        ', repointed '  (scot %ud (lent pointing))
    ==
  ;<  ~  bind:m  (note 'merge' & why)
  (pure:m &)
::  +write-rows: one grub per row, under a body's obs directory. A row
::  whose id is already there is left as it is.
::
++  write-rows
  |=  [up=@ud dir=path rows=(list row:orr)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  rows  (pure:m ~)
  =/  cur=row:orr  i.rows
  =/  road=road:tarball  (rf up dir id.cur)
  ;<  ex=?  bind:m  (peek-exists:io road)
  ;<  ~  bind:m
    ?:  ex  (pure:(fiber:fiber:nexus ,~) ~)
    ;<  *  bind:(fiber:fiber:nexus ,~)
      (make-soft:io road |+[[[/orrery %obs] `stored-obs:orr`[%1 obs.cur]] ~])
    (pure:(fiber:fiber:nexus ,~) ~)
  (write-rows up dir t.rows)
::  +repoint-each: a reference to the merged body, rewritten in place:
::  the live row beside it points at into, and the old one is retracted
::  with the merge named
::
++  repoint-each
  |=  [items=(list [id=bid:orr r=row:orr]) into=bid:orr now=@da]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  items  (pure:m ~)
  =/  cur=[id=bid:orr r=row:orr]  i.items
  =/  pk  (parse-bid:orr id.cur)
  ?~  pk  (repoint-each t.items into now)
  =/  dir=path  (obs-dir kind.u.pk slug.u.pk)
  ::  never rewrite a row on into pointing to from into a self-reference
  ;<  ~  bind:m
    ?:  =(id.cur into)  (pure:(fiber:fiber:nexus ,~) ~)
    (write-rows 0 dir ~[(repoint:orr r.cur into now)])
  =/  old=obs:orr  obs.r.cur(retracted &, note (cat 3 'merged into ' into))
  ;<  ~  bind:m
    (over:io (rf 0 dir id.r.cur) [[/orrery %obs] `stored-obs:orr`[%1 old]])
  (repoint-each t.items into now)
::  +reabout: every action whose about names the merged body names the
::  body it was merged into instead. about is a set, so no duplicate.
::
++  reabout
  |=  [acts=(list [id=@ta a=action:orr]) from=bid:orr into=(unit bid:orr)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  acts  (pure:m ~)
  =/  cur=[id=@ta a=action:orr]  i.acts
  =/  next=(unit action:orr)  (reabout-one:orr a.cur from into)
  ?~  next  (reabout t.acts from into)
  ;<  ~  bind:m
    (over:io (rf 0 /actions id.cur) [[/orrery %action] `stored-action:orr`[%2 u.next]])
  (reabout t.acts from into)
::  +repeople: a reader's people map with every entry naming from
::  re-pointed at into, written back only when one did
::
++  repeople
  |=  [file=@ta from=bid:orr into=bid:orr]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 0 / file))
  =/  next=(unit json)  (repoint-people:orr doc from into)
  ?~  next  (pure:m ~)
  (over:io (rf 0 / file) [[/ %json] u.next])
::  +load-actions: every action grub
::
++  load-actions
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,(list [id=@ta a=action:orr]))
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv up /actions) ~)
  ?.  ?=([%ball *] vw)  (pure:m ~)
  ?~  fil.ball.vw  (pure:m ~)
  %-  pure:m
  %+  murn  ~(tap by contents.u.fil.ball.vw)
  |=  [nam=@ta c=[=sang:tarball gain=? bang=(unit tang)]]
  ^-  (unit [id=@ta a=action:orr])
  =/  a=(unit action:orr)  (read-action:orr (sang-noun:tarball sang.c))
  ?~  a  ~
  `[nam u.a]
::  +load-action: one action grub, or why it could not be read: absent,
::  or there but not an action the decoder takes
::
++  load-action
  |=  [up=@ud id=@ta]
  =/  m  (fiber:fiber:nexus ,(each action:orr ?(%absent %unreadable)))
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rf up /actions id) ~)
  ?.  ?=([%file *] vw)  (pure:m [%| %absent])
  =/  a=(unit action:orr)  (read-action:orr (sang-noun:tarball sang.vw))
  (pure:m ?~(a [%| %unreadable] [%& u.a]))
::  +scoped-action: an action a route may move, or the answer when it
::  is absent, outside the key's action kinds (the same 404, so a key
::  never learns the id is taken) or the key is read only
::
++  scoped-action
  |=  [id=@ta act=actor]
  =/  m  (fiber:fiber:nexus ,(each action:orr [code=@ud msg=@t]))
  ^-  form:m
  ;<  a=(each action:orr ?(%absent %unreadable))  bind:m  (load-action 1 id)
  ?:  ?=(%| -.a)
    (pure:m [%| ?:(?=(%absent p.a) [404 'no such action'] [500 'unreadable action'])])
  ?:  &(?=(^ scope.act) !(action-in-scope:orr u.scope.act kind.p.a))
    (pure:m [%| 404 'no such action'])
  ::  nor one its view leaves out, on a hidden attribute (audit 3.8)
  ;<  hide=(set @t)  bind:m  (hide-of act)
  ?:  =(~ acts:(view-of act ~ ~[[id p.a]] hide))  (pure:m [%| 404 'no such action'])
  ?:  &(?=(^ scope.act) !write.u.scope.act)  (pure:m [%| 403 'read only key'])
  (pure:m [%& p.a])
::  +hide-of: what the actor may not see, read from the policy only for
::  a key: the owner's routes take no extra read
::
++  hide-of
  |=  act=actor
  =/  m  (fiber:fiber:nexus ,(set @t))
  ^-  form:m
  ?~  scope.act  (pure:m ~)
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  (pure:m (hidden-for act policy))
::  +key-act-refusal: why a key may not file or approve this action, or
::  ~: +act-refusal's checks, and a close must name an action of the
::  key's own kinds, one it could move itself (security audit 3.1)
::
++  key-act-refusal
  |=  [act=actor a=action:orr policy=json]
  =/  m  (fiber:fiber:nexus ,(unit [code=@ud why=@t]))
  ^-  form:m
  =/  no=(unit [code=@ud why=@t])  (act-refusal:orr act a policy)
  ?^  no  (pure:m no)
  ?:  |(?=(~ scope.act) !=(%close kind.a))  (pure:m ~)
  =/  t=@t  (trim-cord:orr (gs:orr payload.a 'action'))
  ?:  |(=('' t) !((sane %ta) t))  (pure:m ~)
  ;<  got=(each action:orr [code=@ud msg=@t])  bind:m  (scoped-action `@ta`t act)
  (pure:m ?:(?=(%& -.got) ~ `[400 (cat 3 'payload: no such action ' t)]))
::  +first-missing: the first body id in the list that does not exist
::
++  first-missing
  |=  [up=@ud ids=(list bid:orr)]
  =/  m  (fiber:fiber:nexus ,(unit bid:orr))
  ^-  form:m
  ?~  ids  (pure:m ~)
  ::  person/me always exists by the time the writer reads this: the
  ::  request queued +ensure-me ahead of its own poke
  ?:  =('person/me' i.ids)  (first-missing up t.ids)
  =/  pk  (parse-bid:orr i.ids)
  ?~  pk  (pure:m `i.ids)
  ;<  ex=?  bind:m  (peek-exists:io (rf up (body-dir kind.u.pk slug.u.pk) %body))
  ?.  ex  (pure:m `i.ids)
  (first-missing up t.ids)
::  +body-attr: a body's live string attribute, read fresh from the
::  store by its id ("kind/slug"); '' when the id does not parse or
::  the body does not exist.
::
++  body-attr
  |=  [up=@ud id=bid:orr attr=@t]
  =/  m  (fiber:fiber:nexus ,@t)
  ^-  form:m
  =/  pk  (parse-bid:orr id)
  ?~  pk  (pure:m '')
  ;<  vw=view:nexus  bind:m  (peek:io (rv up (body-dir kind.u.pk slug.u.pk)) ~)
  ?.  ?=([%ball *] vw)  (pure:m '')
  =/  bf=(unit body:orr)  (body-in:om ball.vw)
  ?~  bf  (pure:m '')
  ;<  now=@da  bind:m  get-time:io
  (pure:m (attr-text:orr ~[[id u.bf (rows-in:om ball.vw)]] ~ now id attr))
::  +route-to: an action with the channel rule run for its recipient,
::  whose ship is read from the store
::
++  route-to
  |=  [up=@ud a=action:orr]
  =/  m  (fiber:fiber:nexus ,[a=action:orr note=@t])
  ^-  form:m
  ;<  ship=@t  bind:m  (body-ship up (gs:orr payload.a 'to'))
  (pure:m (route-message:orr a ship))
::  +body-ship: a person's ship: the ship attribute, else the one on the
::  body's record, where the page and the readers keep it
::
++  body-ship
  |=  [up=@ud id=bid:orr]
  =/  m  (fiber:fiber:nexus ,@t)
  ^-  form:m
  ;<  a=@t  bind:m  (body-attr up id 'ship')
  ?.  =('' a)  (pure:m a)
  =/  pk  (parse-bid:orr id)
  ?~  pk  (pure:m '')
  ;<  vw=view:nexus  bind:m  (peek:io (rv up (body-dir kind.u.pk slug.u.pk)) ~)
  ?.  ?=([%ball *] vw)  (pure:m '')
  =/  bf=(unit body:orr)  (body-in:om ball.vw)
  ?~  bf  (pure:m '')
  (pure:m ?~(ship.u.bf '' (scot %p u.ship.u.bf)))
++  open-twin  open-twin:orr
::  +do-act: a proposal. Its about bodies must exist; an open twin
::  answers nothing new; policy decides the initial status; a new
::  action is pushed when policy says so.
::
++  do-act
  |=  jon=json
  (file-acts ~[(gj:orr jon 'action')])
::  +do-acts: several proposals as one op (version 120), so a request
::  that files a handful reads what they share once and moves the
::  beacon once
::
++  do-acts
  |=  jon=json
  (file-acts (ga:orr jon 'actions'))
::  +file-acts: proposals in turn, with one read of the policy, the
::  actions and the other ship's open ones between them, and one write
::  of the audit trail. Each must name bodies that exist, and an open
::  action with its kind and title, here, on the other ship or filed
::  earlier in the batch, refuses it. Answers whether any was filed
::
++  file-acts
  |=  items=(list json)
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ?~  items  (pure:m |)
  ;<  now=@da  bind:m  get-time:io
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  bodies=(list loaded:orr)  bind:m  (load-current 0 (multi-of:orr schema))
  ;<  all=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  ;<  peer=(map @t json)  bind:m  (read-map (rf 0 / %'peer-actions.json'))
  =/  todo=(list json)  items
  =/  idx=@ud  0
  =|  filed-ids=(map @ud @ta)
  =|  said=(list json)
  =|  any=?
  |-
  ?~  todo
    ;<  ~  bind:m  (write-trail (flop said))
    (pure:m any)
  =/  pl=json  (gj:orr i.todo 'payload')
  =/  dep-step=(unit @ud)  (gn:orr pl 'depends_on_step')
  =/  resolved=(each json @t)
    ?~  dep-step  [%& i.todo]
    =/  pid=(unit @ta)  (~(get by filed-ids) u.dep-step)
    ?~  pid  [%| 'depends_on_step: prerequisite step was not filed']
    =/  pl2=json  (set-key:orr (del-key:orr pl 'depends_on_step') 'depends_on' s+u.pid)
    [%& (set-key:orr i.todo 'payload' pl2)]
  ?:  ?=(%| -.resolved)
    %=  $
      todo  t.todo
      idx   +(idx)
      said  [(trail-entry 'act' | p.resolved '' now) said]
    ==
  ;<  one=[filed=(unit [id=@ta a=action:orr]) said=(list json)]  bind:m
    (file-one p.resolved now policy schema bodies all peer)
  %=  $
    todo       t.todo
    idx        +(idx)
    filed-ids  ?~(filed.one filed-ids (~(put by filed-ids) idx id.u.filed.one))
    all        ?~(filed.one all [u.filed.one all])
    any        |(any ?=(^ filed.one))
    said       (weld (flop said.one) said)
  ==
::  +file-one: one proposal, and what the trail says of it, in order
::
++  file-one
  |=  [item=json now=@da policy=json schema=json bodies=(list loaded:orr) all=(list [id=@ta a=action:orr]) peer=(map @t json)]
  =/  m  (fiber:fiber:nexus ,[filed=(unit [id=@ta a=action:orr]) said=(list json)])
  ^-  form:m
  =/  say  |=([op=@t ok=? why=@t by=@t] (trail-entry op ok why by now))
  =/  got  (de-action:orr item now 'writer')
  ?:  ?=(%| -.got)  (pure:m [~ ~[(say 'act' | p.got '')]])
  ;<  missing=(unit bid:orr)  bind:m  (first-missing 0 ~(tap in about.p.got))
  ?^  missing  (pure:m [~ ~[(say 'act' | (cat 3 'about: no such body ' u.missing) '')]])
  ?^  (open-twin all kind.p.got title.p.got)
    (pure:m [~ ~[(say 'act' & 'an open action with this kind and title exists' '')]])
  ::  the other ship's open ones count too, but not for the action that is
  ::  one of them crossing (version 92)
  =/  crossing=?  ?=(^ (act-twin:orr p.got))
  ?:  ?&  !crossing
          %+  lien  ~(val by peer)
          |=(v=json &(=(`@t`kind.p.got (gs:orr v 'kind')) =(title.p.got (gs:orr v 'title'))))
      ==
    (pure:m [~ ~[(say 'act' & 'an open action with this kind and title exists on the other ship' '')]])
  ::  a todo the owner typed is approved as it is filed (+own-todo); one
  ::  another ship sent waits for the owner here, whatever the policy, as
  ::  does a todo from a calendar others write (security audit, D2)
  =/  dep-chk  (check-depends-on:orr (act-id:orr p.got) (depends-of:orr p.got) all)
  ?:  ?=(%| -.dep-chk)  (pure:m [~ ~[(say 'act' | p.dep-chk '')]])
  =/  own=?  (own-todo:orr p.got)
  =/  st=@tas
    ?:  p.dep-chk  %waiting
    (resolve-initial-status:orr p.got policy bodies (multi-of:orr schema) now)
  =/  a=action:orr
    ?:  =(%waiting st)  p.got(status %waiting)
    ?.  =(%approved st)  p.got
    ?:  own  (transition:orr p.got %approved 'calendar' 'typed in the calendar' now)
    (transition:orr p.got %approved 'policy' '' now)
  ;<  routed=[a=action:orr note=@t]  bind:m  (route-to 0 a)
  =.  a  a.routed
  =/  pre=(list json)  ?:(=('' note.routed) ~ ~[(say 'act' & note.routed '')])
  =/  id=@ta  (act-id:orr a)
  ;<  ex=?  bind:m  (peek-exists:io (rf 0 /actions id))
  ?:  ex  (pure:m [~ (snoc pre (say 'act' & 'an action with this id exists' ''))])
  ;<  *  bind:m
    (make-gained-soft:io (rf 0 /actions id) |+[[[/orrery %action] `stored-action:orr`[%2 a]] ~])
  ::  a task adopted from a todo the owner typed is the owner's own
  ::  words; quiet-first and waiting actions do not push immediately
  ;<  pushed=(list json)  bind:m
    ?:  ?|(=('calendar' by.a) (is-quiet-action:orr a) =(%waiting status.a))  (pure:(fiber:fiber:nexus ,(list json)) ~)
    ?.  (should-push:orr (push-mode-of:orr policy) status.a)  (pure:(fiber:fiber:nexus ,(list json)) ~)
    ;<  sent=?  bind:(fiber:fiber:nexus ,(list json))  (push-quiet a id)
    (pure:(fiber:fiber:nexus ,(list json)) ~[(say 'push' sent ?:(sent title.a 'push refused') by.a)])
  (pure:m [`[id a] :(weld pre pushed ~[(say 'act' & '' by.a)])])
::  +write-trail: trail entries as +note-by writes one, all at once: the
::  last at /tr/last, every one onto the ring
::
++  write-trail
  |=  entries=(list json)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  entries  (pure:m ~)
  ;<  ~  bind:m  (over:io (rf 0 /tr %last) [[/ %json] (rear entries)])
  ;<  log=json  bind:m  (read-json (rf 0 /tr %log))
  %+  over:io  (rf 0 /tr %log)
  [[/ %json] (roll `(list json)`entries |=([e=json l=_log] (ring:orr l e 500)))]
::  +push-quiet: a notification through /sys/push, answering whether it
::  went. Soft, so a refused road never fails the writer; the caller's
::  trail entry says which it was
::
++  push-quiet
  |=  [a=action:orr id=@ta]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  eny=@uvJ  bind:m  get-entropy:io
  =/  title=@t  ?:(=(%approved status.a) 'Orrery filed' 'Orrery proposes')
  =/  tag=@t  (cat 3 'orrery-' id)
  ;<  err=(unit tang)  bind:m
    %+  poke-soft:io  push-road:io
    [[/ %push-action] `push-action:nexus`[%send [~ ~ ~ [title title.a ~ `'/apps/orrery' `tag]] eny]]
  ;<  ~  bind:m  (trunk-notice tag title title.a)
  (pure:m ?=(~ err))
::  +do-set-action: move one action to a new status, refusing a
::  transition the model does not allow
::
++  do-set-action
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  =/  want=@t  (gs:orr jon 'status')
  =/  why=@t  (gs:orr jon 'note')
  =/  who=@t  =/(b (gs:orr jon 'by') ?:(=('' b) 'owner' b))
  ?:  (gth (met 3 why) max-note:orr)  (refuse 'set-action' 'note: over 500 bytes')
  =/  road=road:tarball  (rf 0 /actions `@ta`id)
  ;<  got=(each action:orr ?(%absent %unreadable))  bind:m  (load-action 0 `@ta`id)
  ?:  ?=(%| -.got)
    (refuse 'set-action' ?:(?=(%absent p.got) (cat 3 'no action ' id) 'unreadable action'))
  =/  a=action:orr  p.got
  ;<  now=@da  bind:m  get-time:io
  =/  no=(unit @t)  (move-refusal:orr a `@tas`want who now)
  ?^  no  (refuse 'set-action' u.no)
  =/  next=action:orr  (transition:orr a `@tas`want who why now)
  ;<  ~  bind:m  (over:io road [[/orrery %action] `stored-action:orr`[%2 next]])
  ;<  ~  bind:m
    ?:  =(%done `@tas`want)  (promote-dependents `@ta`id now)
    ?:  |(=(%failed `@tas`want) =(%dismissed `@tas`want))
      (cancel-dependents `@ta`id `@tas`want now)
    (pure:(fiber:fiber:nexus ,~) ~)
  ;<  ~  bind:m  (note-by 'set-action' & '' who)
  (pure:m &)
::  +promote-dependents: when a prerequisite action hits done, unlock any
::  waiting actions whose depends_on names it into proposed (or approved
::  when a standing rule matches) and push when policy calls for it
::
++  promote-dependents
  |=  [done-id=@ta now=@da]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  all=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  deps=(list [id=@ta a=action:orr])  (dependents-of:orr done-id all)
  ?~  deps  (pure:m ~)
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  bodies=(list loaded:orr)  bind:m  (load-current 0 (multi-of:orr schema))
  =/  xs=(list [id=@ta a=action:orr])  deps
  |-  ^-  form:m
  ?~  xs  (pure:m ~)
  =/  st=@tas  (resolve-initial-status:orr a.i.xs policy bodies (multi-of:orr schema) now)
  =/  upd=action:orr  (transition:orr a.i.xs st 'chain' (cat 3 'unlocked by ' done-id) now)
  ;<  ~  bind:m  (over:io (rf 0 /actions id.i.xs) [[/orrery %action] `stored-action:orr`[%2 upd]])
  ;<  *  bind:m
    ?:  |((is-quiet-action:orr upd) !(should-push:orr (push-mode-of:orr policy) st))
      (pure:(fiber:fiber:nexus ,*) ~)
    (push-quiet upd id.i.xs)
  $(xs t.xs)
::  +cancel-dependents: when a prerequisite fails or is dismissed, dismiss
::  any waiting actions chained downstream of it so they do not linger
::  orphaned forever (M10)
::
++  cancel-dependents
  |=  [root-id=@ta why=@tas now=@da]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  all=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  queue=(list @ta)  ~[root-id]
  =|  seen=(set @ta)
  =/  rounds=@ud  0
  |-  ^-  form:m
  ?:  |(?=(~ queue) (gte rounds 32))  (pure:m ~)
  =/  cur=@ta  i.queue
  ?:  (~(has in seen) cur)  $(queue t.queue)
  =/  deps=(list [id=@ta a=action:orr])  (dependents-of:orr cur all)
  =/  xs=(list [id=@ta a=action:orr])  deps
  ;<  next-ids=(list @ta)  bind:m
    =/  n  (fiber:fiber:nexus ,(list @ta))
    =|  out=(list @ta)
    |-  ^-  form:n
    ?~  xs  (pure:n out)
    =/  upd=action:orr
      (transition:orr a.i.xs %dismissed 'chain' (rap 3 'prerequisite ' cur ' ' why ~) now)
    ;<  ~  bind:n  (over:io (rf 0 /actions id.i.xs) [[/orrery %action] `stored-action:orr`[%2 upd]])
    $(xs t.xs, out [id.i.xs out])
  $(queue (weld t.queue next-ids), seen (~(put in seen) cur), rounds +(rounds))
::  +do-mark-action: an open action's priority or snooze, kept in its
::  payload (version 110): {"id", "priority": "high"} marks it and
::  {"priority": ""} unmarks it; {"id", "snooze_until": "<iso>"} holds
::  its nags until then and {"snooze_until": ""} ends that. Since 130,
::  {"due_ms"} moves its due in place (null for none) and
::  {"todo_due_ms"} keeps the due last seen on its todo (+due-ops). No
::  history step
::
++  do-mark-action
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  =/  who=@t  =/(b (gs:orr jon 'by') ?:(=('' b) 'owner' b))
  =/  road=road:tarball  (rf 0 /actions `@ta`id)
  ;<  got=(each action:orr ?(%absent %unreadable))  bind:m  (load-action 0 `@ta`id)
  ?:  ?=(%| -.got)
    (refuse 'mark-action' ?:(?=(%absent p.got) (cat 3 'no action ' id) 'unreadable action'))
  =/  a=action:orr  p.got
  ?.  ?=(?(%proposed %approved %claimed) status.a)  (refuse 'mark-action' 'only an open action is marked')
  =/  pri=@t  (gs:orr jon 'priority')
  ?.  |(=('' pri) =('high' pri))  (refuse 'mark-action' 'priority: high, or empty')
  =/  sn=@t  (gs:orr jon 'snooze_until')
  =/  until=(unit @da)  (de-iso:orr sn)
  ?:  &(!=('' sn) ?=(~ until))  (refuse 'mark-action' 'snooze_until: an ISO 8601 UTC time, or empty')
  =/  pay=json  ?:(?=([%o *] payload.a) payload.a [%o ~])
  =?  pay  (has-key:orr jon 'priority')
    ?:(=('' pri) (del-key:orr pay 'priority') (set-key:orr pay 'priority' s+'high'))
  =?  pay  (has-key:orr jon 'snooze_until')
    ?~(until (del-key:orr pay 'snooze_until') (set-key:orr pay 'snooze_until' s+(en-iso:orr u.until)))
  ::  the due moved in place, and the due last seen on its todo (version
  ::  130, +due-ops), in milliseconds, null for none
  =/  seen=(unit @ud)  (gn:orr jon 'todo_due_ms')
  =?  pay  (has-key:orr jon 'todo_due_ms')
    (set-key:orr pay 'todo_due_ms' ?~(seen ~ (numb:enjs:format u.seen)))
  =/  due=(unit @da)
    ?.  (has-key:orr jon 'due_ms')  due.a
    (bind (gn:orr jon 'due_ms') da-of-ms:orr)
  ;<  ~  bind:m  (over:io road [[/orrery %action] `stored-action:orr`[%2 a(payload pay, due due)]])
  ;<  ~  bind:m  (note-by 'mark-action' & '' who)
  (pure:m &)
::  +do-revise-action: the owner's rewrite of a proposed action's title,
::  payload, about and due, applied in place with a history step. A
::  channel the revision sets stands as written; a revision that only
::  moves the message to another person runs the channel rule for that
::  person, as the filing did for the first (+reroute-on-revise).
::
++  do-revise-action
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  =/  who=@t  =/(b (gs:orr jon 'by') ?:(=('' b) 'owner' b))
  =/  road=road:tarball  (rf 0 /actions `@ta`id)
  ;<  got=(each action:orr ?(%absent %unreadable))  bind:m  (load-action 0 `@ta`id)
  ?:  ?=(%| -.got)
    (refuse 'revise-action' ?:(?=(%absent p.got) (cat 3 'no action ' id) 'unreadable action'))
  =/  a=action:orr  p.got
  ?.  =(%proposed status.a)
    (refuse 'revise-action' 'only a proposed action can be revised')
  =/  title=@t  (gs:orr jon 'title')
  ?:  |(=('' title) (gth (met 3 title) max-title:orr))
    (refuse 'revise-action' 'title: required')
  =/  payload=json  (gj:orr jon 'payload')
  ?.  |(?=(~ payload) ?=([%o *] payload))
    (refuse 'revise-action' 'payload: an object, or absent')
  ?:  (gth (met 3 (en:json:html payload)) max-payload:orr)
    (refuse 'revise-action' 'payload: over 4000 bytes')
  =/  raw=(list json)  (ga:orr jon 'about')
  =/  about=(set @t)  (sy (strings:orr raw))
  ?:  (gth ~(wyt in about) max-about:orr)  (refuse 'revise-action' 'about: over 20')
  ;<  missing=(unit bid:orr)  bind:m  (first-missing 0 ~(tap in about))
  ?^  missing  (refuse 'revise-action' (cat 3 'about: no such body ' u.missing))
  =/  due-s=@t  (gs:orr jon 'due')
  =/  due=(unit @da)  ?:(=('' due-s) ~ (de-iso-any:orr due-s))
  ?:  &(!=('' due-s) =(~ due))  (refuse 'revise-action' 'due: not a time')
  ;<  now=@da  bind:m  get-time:io
  =/  next=action:orr  (revise:orr a title payload about due who now)
  ;<  ship=@t  bind:m  (body-ship 0 (gs:orr payload 'to'))
  =/  routed  (reroute-on-revise:orr a next ship)
  =.  next  a.routed
  ;<  ~  bind:m  ?:(=('' note.routed) (pure:(fiber:fiber:nexus ,~) ~) (note 'revise-action' & note.routed))
  ;<  ~  bind:m  (over:io road [[/orrery %action] `stored-action:orr`[%2 next]])
  ;<  ~  bind:m  (note-by 'revise-action' & '' who)
  (pure:m &)
::  +do-set-doc: replace schema.json or policy.json whole. An unchanged
::  document is a no-op, not a write, so the beacon does not move.
::
++  do-set-doc
  |=  [name=@ta op=@t jon=json]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  doc=json  (gj:orr jon 'doc')
  ?.  ?=([%o *] doc)  (refuse op 'doc: an object is required')
  ;<  cur=json  bind:m  (read-json (rf 0 / name))
  ?:  =(cur doc)  (note-then-no op 'unchanged')
  ;<  ~  bind:m  (over:io (rf 0 / name) [[/ %json] doc])
  ;<  ~  bind:m  (note op & '')
  (pure:m &)
::  +compact: cull a body's observations that are superseded, expired
::  or retracted and older than the retention. A live one never goes.
::
::    A row ages by the later of when it became true and when the ship
::    recorded it, so a fact learned today about five years ago is kept
::    for the retention from today, not culled the moment it is
::    superseded.
::
++  compact
  |=  [kind=@tas slug=@ta terms=compact-terms]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  horizon=@da  horizon.terms
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 (body-dir kind slug)) ~)
  ?.  ?=([%ball *] vw)  (pure:m ~)
  =/  rows=(list row:orr)  (rows-in:om ball.vw)
  (cull-each 0 (obs-dir kind slug) (dead-rows:orr rows multi.terms horizon now))
++  cull-each
  |=  [up=@ud dir=path names=(list @ta)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  names  (pure:m ~)
  ;<  *  bind:m  (cull-soft:io (rf up dir i.names))
  (cull-each up dir t.names)
::  +compact-terms, +read-compact-terms: the retention horizon and the
::  multi set, read once for every compact an op runs
::
+$  compact-terms  [horizon=@da multi=(set @t)]
++  read-compact-terms
  =/  m  (fiber:fiber:nexus ,compact-terms)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  =/  span=@dr  (mul (retention-of:orr policy) ~d1)
  (pure:m [?:((lth now span) ~1970.1.1 (sub now span)) (multi-of:orr schema)])
++  compact-each
  |=  ids=(list bid:orr)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  terms=compact-terms  bind:m  read-compact-terms
  |-
  ?~  ids  (pure:m ~)
  =/  pk  (parse-bid:orr i.ids)
  ;<  ~  bind:m
    ?~  pk  (pure:(fiber:fiber:nexus ,~) ~)
    (compact kind.u.pk slug.u.pk terms)
  $(ids t.ids)
::  +serve-body: one body with its attributes, its situations, the open
::  actions about it, and its full timeline newest first
::
++  serve-body
  |=  [eyre-id=@ta kind=@ta slug=@ta args=quay:eyre act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  when=(unit @da)  (when-arg args now)
  ?~  when  (send-err eyre-id 400 'at: expected an ISO 8601 UTC time')
  =/  id=bid:orr  (rap 3 kind '/' slug ~)
  ?~  (parse-bid:orr id)  (send-err eyre-id 400 'expected <kind>/<slug>')
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  =/  hide=(set @t)  (hidden-for act policy)
  ;<  all0=(list loaded:orr)  bind:m  (load-bodies 1)
  =/  all=(list loaded:orr)  all:(view-of act all0 ~ hide)
  =/  mine=(unit loaded:orr)  (loaded-of:orr all id)
  ?~  mine  (send-err eyre-id 404 'no such body')
  ;<  acts0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  =/  acts=(list [id=@ta a=action:orr])  acts:(view-of act ~ acts0 hide)
  =/  multi=(set @t)  (multi-of:orr schema)
  (send-json eyre-id 200 (body-json:orr u.mine (situations:orr all multi u.when) acts multi u.when))
::  +serve-delete-body: DELETE one body, and drop whatever share it had
::
++  serve-delete-body
  |=  [eyre-id=@ta kind=@ta slug=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  id=bid:orr  (rap 3 kind '/' slug ~)
  =/  pk  (parse-bid:orr id)
  ?~  pk  (send-err eyre-id 400 'expected <kind>/<slug>')
  ?:  =('person/me' id)  (send-err eyre-id 400 'person/me cannot be deleted')
  ;<  ex=?  bind:m  (peek-exists:io (rv 1 /bodies/[kind]/[slug]))
  ?.  ex  (send-err eyre-id 404 'no such body')
  =/  op=json  (pairs:enjs:format ~[['op' s+'delete-body'] ['id' s+id]])
  %^  write-then  eyre-id  op
  ;<  ~  bind:m  (drop-share kind.u.pk slug.u.pk id)
  (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id] ['ok' b+&]]))
::  +drop-share: a deleted body is shared with nobody. The record goes,
::  and the group with it (/groups.sig lays groups.json from the record),
::  so no peek grant outlives the body. A share accepted onto it ends, so a
::  body made again under its id neither takes the host's rows nor sends
::  it ours. A sphere's share goes too: its record, its feed's group,
::  pages and state, and every follow landing on it (security audit).
::  Each ship on those records is told through the outbox, as an unshare
::  or a leave tells it, so its own follow ends rather than failing on
::  every pass (version 126)
::
++  drop-share
  |=  [kind=@tas slug=@ta id=bid:orr]
  (drop-share-at 1 kind slug id)
++  drop-share-at
  |=  [up=@ud kind=@tas slug=@ta id=bid:orr]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  n  (fiber:fiber:nexus ,~)
  ;<  shares=(map @t json)  bind:m  (read-map (rf up / %'shares.json'))
  ;<  rm=(map @t json)  bind:m  (read-map (rf up / %'ship-remotes.json'))
  ;<  sh=(map @t json)  bind:m  (read-map (rf up / %'sphere-shares.json'))
  ;<  fl=(map @t json)  bind:m  (read-map (rf up / %'sphere-follows.json'))
  ::  who is told what: each ship it was shared with, that it ends; each
  ::  host whose share or sphere landed on it, that we leave
  =/  ships-of
    |=  j=(unit json)
    ^-  (list @p)
    ?.  ?=([~ %o *] j)  ~
    (murn ~(tap in ~(key by p.u.j)) |=(k=@t (slaw %p k)))
  =/  tells=(list [@p path json])
    ;:  weld
      (turn (ships-of (~(get by shares) id)) |=(s=@p [s orrery-instance (pairs:enjs:format ~[['action' s+'revoke'] ['id' s+id]])]))
      %+  murn  ~(val by rm)
      |=  r=json
      ^-  (unit [@p path json])
      =/  h=(unit @p)  (slaw %p (gs:orr r 'host'))
      ?.  &(?=(^ h) =(id (gs:orr r 'target')))  ~
      =/  b=path  (fall (mole |.((stab (gs:orr r 'base')))) orrery-instance)
      `[u.h b (pairs:enjs:format ~[['action' s+'leave'] ['id' s+(gs:orr r 'id')]])]
      ?.  =(%sphere kind)  ~
      (turn (ships-of (~(get by sh) id)) |=(s=@p [s orrery-instance (pairs:enjs:format ~[['action' s+'sphere-revoke'] ['sphere' s+id]])]))
      ?.  =(%sphere kind)  ~
      %+  murn  ~(val by fl)
      |=  r=json
      ^-  (unit [@p path json])
      =/  h=(unit @p)  (slaw %p (gs:orr r 'host'))
      ?.  &(?=(^ h) =(id (gs:orr r 'local')) =('peer' (gs:orr r 'role')))  ~
      =/  b=path  (fall (mole |.((stab (gs:orr r 'base')))) orrery-instance)
      `[u.h b (pairs:enjs:format ~[['action' s+'sphere-leave'] ['sphere' s+(gs:orr r 'sphere')]])]
    ==
  ;<  ~  bind:m
    |-  ^-  form:n
    ?~  tells  (pure:n ~)
    ;<  ~  bind:n  (tell-later up -.i.tells +<.i.tells +>.i.tells)
    $(tells t.tells)
  ;<  ~  bind:m
    ?.  (~(has by shares) id)  (pure:n ~)
    (over:io (rf up / %'shares.json') [[/ %json] [%o (~(del by shares) id)]])
  =/  rm2=(map @t json)  (malt (skip ~(tap by rm) |=([* r=json] =(id (gs:orr r 'target')))))
  ;<  ~  bind:m
    ?:  =(~(wyt by rm) ~(wyt by rm2))  (pure:n ~)
    (over:io (rf up / %'ship-remotes.json') [[/ %json] [%o rm2]])
  ?.  =(%sphere kind)  (pure:m ~)
  ;<  ~  bind:m
    ?.  (~(has by sh) id)  (pure:n ~)
    (over:io (rf up / %'sphere-shares.json') [[/ %json] [%o (~(del by sh) id)]])
  ;<  st=json  bind:m  (read-json (rf up / %'feed-state.json'))
  ;<  ~  bind:m
    ?.  &(?=([%o *] st) (~(has by p.st) id))  (pure:n ~)
    (over:io (rf up / %'feed-state.json') [[/ %json] [%o (~(del by p.st) id)]])
  ;<  *  bind:m  (cull-soft:io (rv up /feeds/[slug]))
  =/  fl2=(map @t json)  (malt (skip ~(tap by fl) |=([* r=json] =(id (gs:orr r 'local')))))
  ?:  =(~(wyt by fl) ~(wyt by fl2))  (pure:m ~)
  (over:io (rf up / %'sphere-follows.json') [[/ %json] [%o fl2]])
::  +drop-share-of, +drop-shares-in: the share of a body reconcile
::  deleted or merged away, so the peer's grant does not outlive it and
::  reach a body a reader makes again under the same id
::
++  drop-share-of
  |=  [up=@ud id=bid:orr]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  pk  (parse-bid:orr id)
  ?~  pk  (pure:m ~)
  (drop-share-at up kind.u.pk slug.u.pk id)
++  drop-shares-in
  |=  ops=(list json)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  ops  (pure:m ~)
  =/  gone=@t  (op-gone:orr i.ops)
  ;<  ~  bind:m  ?:(=('' gone) (pure:(fiber:fiber:nexus ,~) ~) (drop-share-of 0 gone))
  $(ops t.ops)
::  +serve-merge: POST one body folded into another, owner only. The
::  route checks what the writer refuses, so a client hears 400 or 404
::  rather than a silent refusal in the trail, and counts what the write
::  will move from the same tree the writer reads: a write answers
::  before it applies.
::
++  serve-merge
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  from=@t  (gs:orr jon 'from')
  =/  into=@t  (gs:orr jon 'into')
  ?:  =(from into)  (send-err eyre-id 400 'from and into are the same body')
  ?:  =('person/me' from)  (send-err eyre-id 400 'person/me cannot be merged away')
  =/  fk  (parse-bid:orr from)
  ?~  fk  (send-err eyre-id 404 (cat 3 'no such body ' from))
  =/  ik  (parse-bid:orr into)
  ?~  ik  (send-err eyre-id 404 (cat 3 'no such body ' into))
  ;<  now=@da  bind:m  get-time:io
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  =/  src=(unit loaded:orr)  (loaded-of:orr all from)
  ?~  src  (send-err eyre-id 404 (cat 3 'no such body ' from))
  =/  dst=(unit loaded:orr)  (loaded-of:orr all into)
  ?~  dst  (send-err eyre-id 404 (cat 3 'no such body ' into))
  =/  moved=@ud  (lent (move-rows:orr rows.u.src rows.u.dst into))
  =/  repointed=@ud  (lent (ref-rows:orr all from now))
  =/  op=json
    (pairs:enjs:format ~[['op' s+'merge'] ['from' s+from] ['into' s+into]])
  %^  write-then  eyre-id  op
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['from' s+from]
      ['into' s+into]
      ['moved' (numb:enjs:format moved)]
      ['repointed' (numb:enjs:format repointed)]
      ['ok' b+&]
  ==
::  +serve-resolve: a name to the bodies it could mean, best match
::  first, over the bodies this actor may see
::
::    The answer emits id, kind, name and match, never an attribute, but
::    resolve matches on the folded email and phone, so a key that may
::    not see a sensitive attribute must not be able to confirm one by
::    asking for it: the hidden set is the actor's.
::
::  +serve-query: GET /api/query?q=...&kind=&sphere=&since=&limit=:
::  full-text search over bodies and actions in this actor's scope
::
::  +serve-body-prep: GET /api/body/<kind>/<slug>/prep: pre-meeting
::  dossier for a situation or body, scoped to the caller
::
++  serve-body-prep
  |=  [eyre-id=@ta kind=@ta slug=@ta act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  id=bid:orr  (rap 3 kind '/' slug ~)
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ;<  all0=(list loaded:orr)  bind:m  (load-current 1 (multi-of:orr schema))
  ;<  acts0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  =/  seen  (view-of act all0 acts0 (hidden-for act policy))
  =/  got=(unit json)  (prep-json:orr id all.seen acts.seen (multi-of:orr schema) now)
  ?~  got  (send-err eyre-id 404 (cat 3 'no such body ' id))
  (send-json eyre-id 200 u.got)
::  +serve-radar: GET /api/radar: stale waiting-on, stale situations,
::  stale approved tasks, and upcoming renewals, scoped to the caller
::
++  serve-radar
  |=  [eyre-id=@ta act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ;<  all0=(list loaded:orr)  bind:m  (load-current 1 (multi-of:orr schema))
  ;<  acts0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  =/  seen  (view-of act all0 acts0 (hidden-for act policy))
  (send-json eyre-id 200 (radar-json:orr all.seen acts.seen (multi-of:orr schema) now))
++  serve-query
  |=  [eyre-id=@ta args=quay:eyre act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  q=(map @t @t)  (~(gas by *(map @t @t)) args)
  =/  since-s=@t  (~(gut by q) 'since' '')
  ?:  &(!=('' since-s) ?=(~ (de-iso:orr since-s)))
    (send-err eyre-id 400 'since: expected an ISO 8601 UTC time')
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ;<  all0=(list loaded:orr)  bind:m  (load-current 1 (multi-of:orr schema))
  ;<  acts0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  =/  seen  (view-of act all0 acts0 (hidden-for act policy))
  (send-json eyre-id 200 (search-query:orr all.seen acts.seen (multi-of:orr schema) now q))
++  serve-resolve
  |=  [eyre-id=@ta args=quay:eyre act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  q=@t  (fall (get-key:kv:html-utils 'q' args) '')
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ;<  all0=(list loaded:orr)  bind:m  (load-bodies 1)
  =/  all=(list loaded:orr)  all:(view-of act all0 ~ (hidden-for act policy))
  =/  multi=(set @t)  (multi-of:orr schema)
  =/  bodies=(list [id=bid:orr =body:orr winners=(map @t (list row:orr))])
    (turn all |=(l=loaded:orr [id.l body.l (fold:orr rows.l multi now)]))
  %^  send-json  eyre-id  200
  :-  %a
  %+  turn  (resolve:orr q bodies)
  |=  [id=bid:orr =body:orr match=@tas]
  ^-  json
  (pairs:enjs:format ~[['id' s+id] ['kind' s+kind.body] ['name' s+name.body] ['match' s+match]])
::  +serve-retract: mark one observation retracted. A row the actor may
::  not see answers 404, never a refusal that would confirm it exists.
::
++  serve-retract
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  ?:  =('' id)  (send-err eyre-id 400 'id: required')
  =/  why=@t  (gs:orr jon 'note')
  ?:  (gth (met 3 why) max-note:orr)  (send-err eyre-id 400 'note: over 500 bytes')
  ;<  hit=(unit [kind=@tas slug=@ta r=row:orr])  bind:m  (find-obs 1 `@ta`id)
  ?~  hit  (send-err eyre-id 404 'no such observation')
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ::  a row whose value points at a body outside the key's kinds is
  ::  veiled on every view: retracting its real id would confirm the
  ::  hidden body the veil refuses to name
  =/  ref-ok=?
    ?~  scope.act  &
    =/  target=(unit bid:orr)  (ref-of:orr value.obs.r.u.hit)
    ?~  target  &
    =/  tk  (parse-bid:orr u.target)
    ?~  tk  &
    (kind-in-scope:orr u.scope.act kind.u.tk)
  =/  visible=?
    ?~  scope.act  &
    ?&  (kind-in-scope:orr u.scope.act kind.u.hit)
        !(~(has in (hidden-for act policy)) attr.obs.r.u.hit)
        ref-ok
    ==
  ?.  visible  (send-err eyre-id 404 'no such observation')
  ?:  &(?=(^ scope.act) !write.u.scope.act)  (send-err eyre-id 403 'read only key')
  ::  a twin row, address attrs, shared-with, and out-of-scope sphere rows
  ::  may not be retracted by a key that could not write them
  ?:  &(?=(^ scope.act) =('twin' attr.obs.r.u.hit))  (send-err eyre-id 403 'not in scope: twin')
  ?:  &(?=(^ scope.act) (~(has in (key-hide:orr u.scope.act policy)) attr.obs.r.u.hit))
    (send-err eyre-id 403 (cat 3 'not in scope: ' attr.obs.r.u.hit))
  ?:  &(?=(^ scope.act) =('sphere' attr.obs.r.u.hit) !(kind-in-scope:orr u.scope.act %sphere))
    (send-err eyre-id 403 'not in scope: sphere')
  =/  who=@t  (actor-by:orr act (gs:orr jon 'by'))
  =/  op=json
    (pairs:enjs:format ~[['op' s+'retract'] ['id' s+id] ['note' s+why] ['by' s+who]])
  %^  write-then  eyre-id  op
  (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id] ['ok' b+&]]))
::  +serve-bodies: POST one body, laid or replaced. A key never sends a
::  ship: identity is the owner's to assign.
::
++  serve-bodies
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  got  (de-body:orr jon now)
  ?:  ?=(%| -.got)  (send-err eyre-id 400 p.got)
  =/  pk  (parse-bid:orr id.p.got)
  ?~  pk  (send-err eyre-id 400 'id: bad')
  =/  denied=(unit @t)  (deny-write act kind.u.pk)
  ?^  denied  (send-err eyre-id 403 u.denied)
  ::  identity is the owner's to assign: a key never sends a ship
  ?:  &(?=(^ scope.act) ?=(^ (gj:orr jon 'ship')))
    (send-err eyre-id 403 'not in scope: ship')
  ::  nor as a ~ alias, which names a ship too (security audit 3.3)
  ?:  &(?=(^ scope.act) (lien (strings:orr (ga:orr jon 'aliases')) ship-alias:orr))
    (send-err eyre-id 403 'not in scope: aliases')
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body))
  =/  op=json  (pairs:enjs:format ~[['op' s+'upsert-body'] ['body' jon]])
  %^  write-then  eyre-id  op
  (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id.p.got] ['ok' b+&] ['existing' b+ex]]))
::  +serve-act: a proposal. The request stamps proposed and by, decodes
::  once for its answer, and the writer decodes the same JSON, so both
::  compute the same id. An open twin answers the existing action.
::
++  serve-act
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  stamped=json  ?:(&(owner.act !(owner-prefix:orr by.act)) (fill-act:orr jon now by.act) (fill-act-as:orr jon now by.act))
  =/  got  (de-action:orr stamped now by.act)
  ?:  ?=(%| -.got)  (send-err eyre-id 400 p.got)
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ;<  refused=(unit [code=@ud why=@t])  bind:m  (key-act-refusal act p.got policy)
  ?^  refused  (send-err eyre-id code.u.refused why.u.refused)
  ;<  missing=(unit bid:orr)  bind:m  (first-missing 1 ~(tap in about.p.got))
  ?^  missing  (send-err eyre-id 400 (cat 3 'about: no such body ' u.missing))
  ;<  all0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  =/  vis=(list [id=@ta a=action:orr])  acts:(view-of act ~ all0 (hidden-for act policy))
  =/  twin=(unit [id=@ta a=action:orr])  (open-twin vis kind.p.got title.p.got)
  ?^  twin
    %^  send-json  eyre-id  200
    (pairs:enjs:format ~[['id' s+id.u.twin] ['status' s+status.a.u.twin] ['existing' b+&]])
  =/  dep-chk  (check-depends-on:orr (act-id:orr p.got) (depends-of:orr p.got) vis)
  ?:  ?=(%| -.dep-chk)  (send-err eyre-id 400 p.dep-chk)
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  bodies=(list loaded:orr)  bind:m  (load-current 1 (multi-of:orr schema))
  =/  st=@tas
    ?:  p.dep-chk  %waiting
    (resolve-initial-status:orr p.got policy bodies (multi-of:orr schema) now)
  =/  a=action:orr  p.got(status st)
  ::  the writer's own decode of stamped runs the same channel rule on
  ::  the same 'to', so this echoes the id the writer will actually
  ::  store under, ship or no ship
  ;<  r=[a=action:orr note=@t]  bind:m  (route-to 1 a)
  =.  a  a.r
  =/  op=json  (pairs:enjs:format ~[['op' s+'act'] ['action' stamped]])
  %^  write-then  eyre-id  op
  %^  send-json  eyre-id  200
  (pairs:enjs:format ~[['id' s+(act-id:orr a)] ['status' s+status.a] ['existing' b+|]])
::  +serve-actions: ?status=open (the default: proposed, approved and
::  claimed), all, or one status; newest first. ?since=<time> keeps the
::  ones filed, moved or revised after it, and then every status unless
::  one is asked, since a move to done is a change too; ?limit=<n> the
::  newest n (version 112)
::
++  serve-actions
  |=  [eyre-id=@ta args=quay:eyre act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  since-s=(unit @t)  (get-key:kv:html-utils 'since' args)
  =/  since=(unit @da)  (biff since-s de-iso-any:orr)
  ?:  &(?=(^ since-s) ?=(~ since))  (send-err eyre-id 400 'since: an ISO 8601 UTC time')
  =/  limit-s=(unit @t)  (get-key:kv:html-utils 'limit' args)
  =/  limit=(unit @ud)  (biff limit-s (curr rush dem))
  ?:  &(?=(^ limit-s) ?=(~ limit))  (send-err eyre-id 400 'limit: a number')
  =/  want=@t  (fall (get-key:kv:html-utils 'status' args) ?~(since 'open' 'all'))
  ;<  all0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  ;<  hide=(set @t)  bind:m  (hide-of act)
  =/  all=(list [id=@ta a=action:orr])  acts:(view-of act ~ all0 hide)
  =/  keep
    |=  [id=@ta a=action:orr]
    ^-  ?
    ?:  &(?=(^ since) (lte (last-change:orr a) u.since))  |
    ?:  =('all' want)  &
    ?:  =('open' want)  (is-open:orr a)
    =(want `@t`status.a)
  =/  shown=(list [id=@ta a=action:orr])
    %+  sort  (skim all keep)
    |=([x=[id=@ta a=action:orr] y=[id=@ta a=action:orr]] (gth proposed.a.x proposed.a.y))
  =?  shown  ?=(^ limit)  (scag u.limit shown)
  (send-json eyre-id 200 a+(turn shown |=([id=@ta a=action:orr] (en-action:orr id a))))
::  +serve-set-action: POST a new status for one action. The transition
::  is checked here as well as in the writer, so the client gets a 409
::  rather than a silent refusal in the trail.
::
++  serve-set-action
  |=  [eyre-id=@ta id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'expected an object')
  =/  want=@t  (gs:orr jon 'status')
  =/  why=@t  (gs:orr jon 'note')
  ?:  (gth (met 3 why) max-note:orr)  (send-err eyre-id 400 'note: over 500 bytes')
  ;<  got=(each action:orr [code=@ud msg=@t])  bind:m  (scoped-action id act)
  ?:  ?=(%| -.got)  (send-err eyre-id code.p.got msg.p.got)
  ::  a key's approval has the ship carry the action out: held to what
  ::  the key could have filed itself, and one naming a body it may not
  ::  see answers as missing (security audit 3.1)
  ;<  refused=(unit [code=@ud why=@t])  bind:m
    =/  n  (fiber:fiber:nexus ,(unit [code=@ud why=@t]))
    ?.  &(?=(^ scope.act) =('approved' want))  (pure:n ~)
    ;<  policy=json  bind:n  (read-json (rf 1 / %'policy.json'))
    (key-act-refusal act p.got policy)
  ?^  refused
    ?:  =(400 code.u.refused)  (send-err eyre-id 404 'no such action')
    (send-err eyre-id code.u.refused why.u.refused)
  =/  who=@t  (actor-by:orr act (gs:orr jon 'by'))
  ::  a move to the status it already has is done (version 111): a second
  ::  tap while the first was in flight is no error. Not a claim, which
  ::  says whose the action is
  ?:  &(=(want `@t`status.p.got) !=(%claimed status.p.got))
    (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id] ['status' s+want] ['by' s+who] ['ok' b+&] ['unchanged' b+&]]))
  ;<  now=@da  bind:m  get-time:io
  =/  no=(unit @t)  (move-refusal:orr p.got `@tas`want who now)
  ?^  no  (send-err eyre-id 409 u.no)
  =/  op=json  (set-action-op:orr id want why who)
  %^  write-then  eyre-id  op
  %^  send-json  eyre-id  200
  (pairs:enjs:format ~[['id' s+id] ['status' s+want] ['by' s+who] ['ok' b+&]])
::  +serve-refine: POST /api/actions/<id>/refine {"text"}, the owner's
::  note under a proposed action (version 36). The checks are the ones
::  +serve-set-action makes: the owner, or a key whose actions name the
::  kind and whose scope writes. /refining/<id> is the lock, so one
::  refinement runs per action at a time. A lock older than five
::  minutes was left by a crashed route and is dropped rather than
::  obeyed. The work is +refine-run's, so the lock is dropped on every
::  answer.
::
++  serve-refine
  |=  [eyre-id=@ta id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'expected an object')
  =/  text=@t  (trim-cord:orr (gs:orr jon 'text'))
  ?:  =('' text)  (send-err eyre-id 400 'text: required')
  ?:  (gth (met 3 text) 2.000)  (send-err eyre-id 400 'text: over 2000 bytes')
  ;<  got=(each action:orr [code=@ud msg=@t])  bind:m  (scoped-action id act)
  ?:  ?=(%| -.got)  (send-err eyre-id code.p.got msg.p.got)
  =/  a=action:orr  p.got
  ?.  =(%proposed status.a)  (send-err eyre-id 409 'only a proposed action can be refined')
  ;<  now=@da  bind:m  get-time:io
  =/  lock=road:tarball  (rf 1 /refining id)
  ;<  first=(unit @t)  bind:m  (lock-stamp id)
  ::  A lock with no readable stamp counts as older than any bound.
  =/  at=@da  ?~(first *@da (fall (de-iso:orr u.first) *@da))
  ?:  &(?=(^ first) (lth now (add at ~m5)))  (send-err eyre-id 409 'a refinement is running')
  ::  A stale lock is dropped only while it is the one read above. One
  ::  with another stamp by now is a fresh request's, and stands.
  ;<  same=?  bind:m
    ?~  first  (pure:(fiber:fiber:nexus ,?) &)
    ;<  again=(unit @t)  bind:(fiber:fiber:nexus ,?)  (lock-stamp id)
    (pure:(fiber:fiber:nexus ,?) =(first again))
  ?.  same  (send-err eyre-id 409 'a refinement is running')
  ::  the stale lock is dropped only while it still holds the stamp read
  ::  above: another request may have taken it over in between
  ;<  ~  bind:m  ?~(first (pure:(fiber:fiber:nexus ,~) ~) (drop-lock-if id u.first))
  ::  The make is the arbiter: two requests can pass the checks at once,
  ::  and the second make fails on the name, the way a resent telegram
  ::  update's does.
  ;<  err=(unit tang)  bind:m
    (make-soft:io lock |+[[[/ %json] (pairs:enjs:format ~[['at' s+(en-iso:orr now)]])] ~])
  ?^  err  (send-err eyre-id 409 'a refinement is running')
  ;<  got=[code=@ud body=json]  bind:m  (refine-run a id text act now)
  ;<  ~  bind:m  (drop-lock-if id (en-iso:orr now))
  (send-json eyre-id code.got body.got)
::  +lock-stamp: the at of the lock on an action, ~ when there is no
::  lock, '' when the lock has no readable stamp.
::
++  lock-stamp
  |=  id=@ta
  =/  m  (fiber:fiber:nexus ,(unit @t))
  ^-  form:m
  =/  lock=road:tarball  (rf 1 /refining id)
  ;<  held=?  bind:m  (peek-exists:io lock)
  ?.  held  (pure:m ~)
  ;<  jon=json  bind:m  (read-json lock)
  (pure:m `(gs:orr jon 'at'))
++  drop-lock
  |=  id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  *  bind:m  (cull-soft:io (rf 1 /refining id))
  (pure:m ~)
::  +drop-lock-if: the lock dropped only when it holds this stamp
::
++  drop-lock-if
  |=  [id=@ta stamp=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cur=(unit @t)  bind:m  (lock-stamp id)
  ?.  =(cur `stamp)  (pure:m ~)
  (drop-lock id)
::  +count-call: a model call made outside the generator's pass (a
::  refine): one more call today and its cost added to the month's
::
++  count-call
  |=  [up=@ud now=@da usage=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  last=json  bind:m  (read-json (rf up / %'generator-last.json'))
  (over:io (rf up / %'generator-last.json') [[/ %json] (counted-call:orr last now usage)])
::  +refine-run: the model call and the filing, as a status and a body.
::  The prompt carries the action, the schema's kinds and payload
::  shapes, the bodies the note could mean and the owner's clock. The
::  answer is held to the reader's checks by +refine-check, then filed
::  as at most an observe, the revision and one act per extra. A poke
::  to the writer resolves when the writer takes it, not when the write
::  lands, so the fiber syncs with the writer (+writer-sync) before it
::  reads the revision back; and the writer may refuse what it took, so the
::  extras are filed only once the action's last step says the
::  revision landed. A key sees the bodies its kinds allow and no
::  other, in the prompt's action as in its context, files no extra
::  outside its actions, and reads the answer through the same view
::  its action list gives it; the links it could not see stay on the
::  revised action.
::
++  refine-run
  |=  [a=action:orr id=@ta text=@t act=actor now=@da]
  =/  m  (fiber:fiber:nexus ,[code=@ud body=json])
  ^-  form:m
  =/  fail  |=([code=@ud msg=@t] ^-([code=@ud body=json] [code (err-json:orr msg)]))
  ;<  cfg-j=json  bind:m  (gen-doc 1)
  =/  cfg=config:orr  (de-config:orr cfg-j)
  ;<  ready=?  bind:m  (model-ready 1 cfg)
  ?.  ready  (pure:m (fail 503 'no model configured (enable Reins or set an API key)'))
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ;<  all0=(list loaded:orr)  bind:m  (load-bodies 1)
  =/  all=(list loaded:orr)  all:(view-of act all0 ~ (hidden-for act policy))
  ;<  rules=(list @t)  bind:m  lattice-rules
  =/  ctx=reader-ctx:orr  (reader-context:orr all (with-rules:orr schema rules) now)
  ::  The kinds a refinement may touch are the reader's: a merge or a
  ::  home action has no shape the prompt could hold a rewrite to.
  ?.  (lien kinds.ctx |=(k=@t =(k `@t`kind.a)))
    (pure:m (fail 409 'only a task, a calendar event or a message can be refined'))
  =/  tz=@t  (owner-zone:orr all0 (multi-of:orr schema) now timezone.cfg)
  =/  who=@t  by.act
  =/  shown=action:orr  (seen-by act a)
  ::  a refine is a model call like the generator's: under the day's
  ::  cap, counted, and its cost added to the month's
  ;<  gl=json  bind:m  (read-json (rf 1 / %'generator-last.json'))
  =/  calls=@ud  (day-count:orr gl 'calls_today' now)
  ?:  (gte calls max-daily.cfg)  (pure:m (fail 429 'the day\'s model calls are spent'))
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    %:  call-model
      1  cfg  refine-prompt:orr
      ~[(refine-user:orr shown id ctx text now tz)]
      ~m2  %refine
    ==
  ;<  ~  bind:m  (count-call 1 now (gj:orr (fall (de:json:html body.got) ~) 'usage'))
  ?.  =(200 status.got)
    %-  pure:m
    %+  fail  502
    ?:  =(0 status.got)  (cat 3 'no answer from the model: ' body.got)
    (rap 3 'the model answered ' (crip (a-co:co status.got)) ~)
  =/  ans  (answer-of:orr (fall (de:json:html body.got) [%o ~]))
  ?:  ?=(%| -.ans)  (pure:m (fail 502 p.ans))
  =/  parsed=(unit json)  (parse-answer:orr text.p.ans)
  ?~  parsed  (pure:m (fail 502 'the model answered without JSON'))
  =/  checked
    %:  refine-check-in:orr  u.parsed  shown  id  ctx  now
      (sy (turn all0 |=(l=loaded:orr id.l)))
      ?~(scope.act ~ `kinds.u.scope.act)
    ==
  ?:  ?=(%| -.checked)
    (pure:m [200 (pairs:enjs:format ~[['ok' b+|] ['note' s+p.checked]])])
  =/  unseen=(list @t)  (skip ~(tap in about.a) |=(x=@t (~(has in about.shown) x)))
  ::  An extra of a kind outside a key's actions is dropped with a note:
  ::  the key could not have proposed it through /act either.
  =/  scoped=[extras=(list json) notes=(list @t)]
    ?~  scope.act  [extras.p.checked ~]
    =/  s=scope:orr  u.scope.act
    %+  roll  extras.p.checked
    |=  [e=json acc=[extras=(list json) notes=(list @t)]]
    ^-  [extras=(list json) notes=(list @t)]
    ?:  (action-in-scope:orr s `@tas`(gs:orr e 'kind'))  [(snoc extras.acc e) notes.acc]
    [extras.acc (snoc notes.acc (rap 3 'dropped extra ' (gs:orr e 'title') ': not in this key\'s actions' ~))]
  =/  held=refined:orr
    %=  p.checked
      about   (scag 20 (dedupe:orr (weld about.p.checked unseen)))
      extras  extras.scoped
      notes   (weld notes.p.checked notes.scoped)
    ==
  =/  ops=(list json)  (refine-ops:orr held id who now)
  =/  is-act  |=(o=json =('act' (gs:orr o 'op')))
  =/  acts=(list json)  (skim ops is-act)
  ;<  still=?  bind:m  rpc-still-paired
  ?.  still  (pure:m (fail 403 'co-owner access revoked'))
  ;<  ~  bind:m  (poke-each 1 (skip ops is-act))
  ;<  ~  bind:m  (writer-sync 1)
  ;<  found=(each action:orr ?(%absent %unreadable))  bind:m  (load-action 1 id)
  =/  revised=(unit action:orr)  ?:(?=(%& -.found) `p.found ~)
  ?~  revised  (pure:m (fail 500 'the revised action cannot be read back'))
  ::  The writer's refusal leaves the action as it was, so a last step
  ::  that is not this request's revision means the note did not land.
  =/  took=?
    ?~  history.u.revised  |
    =/  last=step:orr  (rear history.u.revised)
    &(=(%revised status.last) (gte at.last now))
  ?.  took
    (pure:m [200 (pairs:enjs:format ~[['ok' b+|] ['note' s+'the action moved while the note was applied']])])
  =/  items=(list json)  (turn acts |=(o=json (gj:orr o 'action')))
  ;<  ~  bind:m  (file-batch 1 items)
  ;<  filed=[views=(list json) notes=(list @t)]  bind:m  (extras-filed items now who act)
  %-  pure:m
  :-  200
  %-  pairs:enjs:format
  :~  ['ok' b+&]
      ['action' (en-action:orr id (seen-by act u.revised))]
      ['extras' a+views.filed]
      ['note' s+(join-cords:orr '\0a' (weld notes.held notes.filed))]
  ==
++  seen-by  seen-by:orr
::  +poke-each: each op to the writer in turn, from a fiber up steps
::  below the root. +file-ops is the generator's and reaches the root
::  directly, so a request fiber needs its own.
::
++  poke-each
  |=  [up=@ud ops=(list json)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  ops  (pure:m ~)
  ;<  ~  bind:m  (poke-writer up i.ops)
  (poke-each up t.ops)
::  +file-batch: the proposals to the writer as one acts op, then a sync,
::  so the writer has filed or refused each by the time it answers
::  (version 120)
::
++  file-batch
  |=  [up=@ud items=(list json)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  items  (pure:m ~)
  ;<  ~  bind:m  (poke-writer up (pairs:enjs:format ~[['op' s+'acts'] ['actions' a+items]]))
  (writer-sync up)
::  +extras-filed: the view of each proposal the writer filed, out of one
::  read of the actions once it has (+file-batch): the one of its kind
::  and title proposed since the second the request began. None means
::  the writer refused it, a twin most often, and becomes a note
::
++  extras-filed
  |=  [items=(list json) now=@da who=@t act=actor]
  =/  m  (fiber:fiber:nexus ,[views=(list json) notes=(list @t)])
  ^-  form:m
  ?~  items  (pure:m [~ ~])
  ;<  all=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  ::  an action keeps its proposed time to the second
  =/  since=@da  (sub now (mod now ~s1))
  =/  todo=(list json)  items
  =|  acc=[views=(list json) notes=(list @t) used=(set @ta)]
  |-
  ?~  todo  (pure:m [(flop views.acc) (flop notes.acc)])
  =/  got  (de-action:orr i.todo now who)
  ?:  ?=(%| -.got)  $(todo t.todo)
  =/  hit=(list [id=@ta a=action:orr])
    %+  skim  all
    |=  [id=@ta a=action:orr]
    ?&  !(~(has in used.acc) id)
        =(kind.a kind.p.got)
        =(title.a title.p.got)
        (gte proposed.a since)
    ==
  ?~  hit
    =/  why=@t  (rap 3 'extra ' title.p.got ' was not filed, the trail says why' ~)
    $(todo t.todo, notes.acc [why notes.acc])
  %=  $
    todo       t.todo
    views.acc  [(en-action:orr id.i.hit (seen-by act a.i.hit)) views.acc]
    used.acc   (~(put in used.acc) id.i.hit)
  ==
::  +serve-doc: schema.json or policy.json, as stored
::
++  serve-doc
  |=  [eyre-id=@ta name=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / name))
  (send-json eyre-id 200 doc)
::  +serve-generate: run a pass now, whatever the digest says
::
++  serve-generate
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ::  run-now is the owner's. A key with write in its scope asks for an
  ::  urgent pass by sending about: the situations to look at first, or
  ::  an empty list. That pass runs past the cooldown, under max_urgent.
  =/  urgent=?  (has-key:orr jon 'about')
  ?:  &(!owner.act !urgent)
    (send-err eyre-id 403 'run-now is the owner\'s; a key asks for an urgent pass with about')
  ?:  &(!owner.act |(?=(~ scope.act) !write.u.scope.act))
    (send-err eyre-id 403 'a key needs write in its scope to ask for an urgent pass')
  =/  about=(list @t)  (scag 5 (strings:orr (ga:orr jon 'about')))
  =/  body=json
    %-  pairs:enjs:format
    %-  zing
    :~  ~[['force' b+&]]
        ?.(urgent ~ ~[['about' a+(turn about |=(a=@t `json`s+a))]])
    ==
  ;<  err=(unit tang)  bind:m
    (poke-soft:io (rf 1 / %'gen.sig') [[/ %json] body])
  ?^  err  (send-err eyre-id 500 'the generator fiber refused the poke')
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['urgent' b+urgent]]))
::  +serve-reconcile: run the reconcile passes now
::
++  serve-reconcile
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  err=(unit tang)  bind:m
    (poke-soft:io (rf 1 / %'reconcile.sig') [[/ %json] [%o ~]])
  ?^  err  (send-err eyre-id 500 'the reconcile fiber refused the poke')
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&]]))
::  +file-ops: each op to the writer in turn, as a soft poke, then a
::  settle: a soft poke resolves when the writer takes it, not when its
::  write lands, so the next read would see the state before the ops
::  (a merge claimed at 23:13:09 and never run, 2026-09-19). The count
::  is what the writer took; a refusal inside the writer is not seen
::  here, it leaves the writer standing.
::
++  file-ops
  |=  ops=(list json)
  =/  m  (fiber:fiber:nexus ,@ud)
  ^-  form:m
  (file-ops-on ops /rec)
::  +file-ops-on: +file-ops for a fiber keeping its news on another wire
::
++  file-ops-on
  |=  [ops=(list json) wire=path]
  =/  m  (fiber:fiber:nexus ,@ud)
  ^-  form:m
  =|  n=@ud
  |-
  ?~  ops
    ;<  ~  bind:m  ?:(=(0 n) (pure:(fiber:fiber:nexus ,~) ~) (settle wire))
    (pure:m n)
  ;<  err=(unit tang)  bind:m
    (poke-soft:io (rf 0 / %'main.sig') [[/ %json] i.ops])
  $(ops t.ops, n ?~(err +(n) n))
::  +settle: wait until the news on the wire has been still for two
::  seconds. The writer bumps the beacon after each change, so a burst
::  of ops is one wait for the fiber keeping it; a run-now poke arriving
::  meanwhile is taken and dropped, the pass is already running.
::
++  settle
  |=  wire=path
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (set-timer:io /quiet (add now ~s2))
  |-
  ;<  in=gen-in  bind:m  (take-gen-in wire)
  ?:  ?=(%wake -.in)  (pure:m ~)
  ?:  ?=(%poke -.in)  $
  ;<  ~  bind:m  (cancel-timer:io /quiet)
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (set-timer:io /quiet (add now ~s2))
  $
::  +settle-gen: the generator's settle: news resets the twenty-second
::  timer, up to two minutes from the first news; the timer's wake, a
::  poke or another timer ends it and is what it answers
::
++  settle-gen
  |=  start=@da
  =/  m  (fiber:fiber:nexus ,gen-in)
  ^-  form:m
  |-
  ;<  in=gen-in  bind:m  (take-gen-in /gen)
  ?.  ?=(%news -.in)  (pure:m in)
  ;<  now=@da  bind:m  get-time:io
  ?:  (gte now (add start ~m2))  (pure:m [%wake /settle])
  ;<  ~  bind:m  (cancel-timer:io /settle)
  ;<  ~  bind:m  (set-timer:io /settle (add now ~s20))
  $
::  +idle-until-poke: wait for a poke or a timer, consuming the news on
::  the wire meanwhile. A fiber that keeps the beacon for its passes
::  and waits between them with +take-poke-from leaves every change it
::  hears parked in its skip queue, and the kernel offers the whole
::  queue to it again at every step it takes after. The reconcile
::  fiber waited twelve hours that way: each pass replayed the day's
::  writes at each of its steps, in one event, and the owner's ship
::  answered nothing for ten minutes (2026-10-03, version 67)
::
++  idle-until-poke
  |=  =wire
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  |-
  ;<  in=gen-in  bind:m  (take-gen-in wire)
  ?:  ?=(%news -.in)  $
  (pure:m ~)
::  +settle-exec: wait until the executor's news, on the beacon and the
::  calendar's store, has been still for three seconds. A poke while
::  waiting (the owner's wake) is taken and dropped: the pass is about
::  to run
::
++  settle-exec
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (set-timer:io /exec-quiet (add now ~s3))
  |-
  ;<  in=gen-in  bind:m  take-exec-in
  ?:  ?=(%wake -.in)  (pure:m ~)
  ?:  ?=(%poke -.in)  $
  ;<  ~  bind:m  (cancel-timer:io /exec-quiet)
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (set-timer:io /exec-quiet (add now ~s3))
  $
::  +run-merges: the approved merge actions, each claimed, merged and
::  reported: done when from is gone and into remains, failed otherwise.
::  A claim another executor holds is left alone. The executor runs it
::  at approval and reconcile on its pass, each on its own wire.
::
++  run-merges
  |=  [todo=(list [id=@ta from=bid:orr into=bid:orr]) =wire by=@t]
  =/  m  (fiber:fiber:nexus ,@ud)
  ^-  form:m
  =/  file  |=(ops=(list json) (file-ops-on ops wire))
  =|  n=@ud
  |-
  ?~  todo  (pure:m n)
  =/  aid=@ta  id.i.todo
  ;<  *  bind:m  (file ~[(set-action-op:orr aid 'claimed' '' by)])
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  mine=?
    %+  lien  acts
    |=([id=@ta a=action:orr] &(=(id aid) =(%claimed status.a) =(by (claimant:orr a))))
  ?.  mine  $(todo t.todo)
  ;<  before=(list loaded:orr)  bind:m  (load-bodies 0)
  ::  from gone before the merge ran (another merge took it) is not a
  ::  merge done
  =/  had=?  ?=(^ (loaded-of:orr before from.i.todo))
  ;<  *  bind:m  ?.(had (pure:(fiber:fiber:nexus ,@ud) 0) (file ~[(merge-op:orr from.i.todo into.i.todo)]))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  ok=?  &(had ?=(~ (loaded-of:orr all from.i.todo)) ?=(^ (loaded-of:orr all into.i.todo)))
  ;<  ~  bind:m  ?.(ok (pure:(fiber:fiber:nexus ,~) ~) (drop-share-of 0 from.i.todo))
  ;<  *  bind:m
    (file ~[(set-action-op:orr aid ?:(ok 'done' 'failed') ?:(ok 'merged' ?:(had 'the merge was refused' 'a body in this pair is gone')) by)])
  $(todo t.todo, n ?:(ok +(n) n))
::  +reload-if: the bodies again when ops were filed, else the ones read
::
++  reload-if
  |=  [n=@ud all=(list loaded:orr)]
  =/  m  (fiber:fiber:nexus ,(list loaded:orr))
  ^-  form:m
  ?:(=(0 n) (pure:m all) (load-bodies 0))
::  +reconcile-pass: the passes in order, the bodies re-read between
::  them when a pass filed something the next one reads; then the record
::
++  reconcile-pass
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  =/  multi=(set @t)  (multi-of:orr schema)
  =/  cfg  (reconcile-of:orr policy)
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  times=(list json)  (plan-times:orr all now)
  ;<  n=@ud  bind:m  (file-ops times)
  ;<  all=(list loaded:orr)  bind:m  (reload-if n all)
  =/  activities  (plan-activities:orr all multi now min.cfg)
  ;<  n=@ud  bind:m  (file-ops ops.activities)
  ;<  ~  bind:m  (drop-shares-in ops.activities)
  ;<  all=(list loaded:orr)  bind:m  (reload-if n all)
  =/  parts  (plan-participants:orr all multi now)
  ;<  n=@ud  bind:m  (file-ops ops.parts)
  ;<  all=(list loaded:orr)  bind:m  (reload-if n all)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  people  (people-pass:orr all acts multi now)
  ;<  np=@ud  bind:m  (file-ops ops.people)
  ;<  ~  bind:m  (drop-shares-in ops.people)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  merges  (approved-merges:orr acts)
  ;<  merged=@ud  bind:m  (run-merges merges /rec 'reconcile')
  ;<  all=(list loaded:orr)  bind:m  (reload-if (add np (lent merges)) all)
  =/  retire  (plan-retire:orr all multi now (mul stale.cfg ~d1))
  ;<  *  bind:m  (file-ops (retire-ops:orr retire))
  =/  expire  (plan-expire:orr all multi now)
  ;<  *  bind:m  (file-ops (expire-ops:orr expire))
  =/  prune=(list bid:orr)  (plan-prune:orr all multi now prune.cfg)
  ;<  *  bind:m  (file-ops (turn prune delete-op:orr))
  ;<  ~  bind:m  (drop-shares-in (turn prune delete-op:orr))
  ::  what was only proposed about a situation now over, whoever closed
  ::  it, is dismissed: a reader's close and the clock's leave their
  ::  reminders standing otherwise
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  quiet=(list json)  (quiets:orr acts (over-situations:orr all multi now) 'reconcile')
  ;<  *  bind:m  (file-ops quiet)
  ::  how the situations closed in the last thirty days ended
  =/  closes  (close-counts:orr all multi now)
  =/  doc=json
    %-  pairs:enjs:format
    :~  ['at' s+(en-iso:orr now)]
        ['bodies' (numb:enjs:format (lent all))]
        ['rows' (numb:enjs:format (roll (turn all |=(l=loaded:orr (lent rows.l))) add))]
        ['resolved' (numb:enjs:format resolved.closes)]
        ['presumed' (numb:enjs:format presumed.closes)]
        ['quieted' (numb:enjs:format (lent quiet))]
        ['times' (numb:enjs:format (lent times))]
        ['activities' a+(turn made.activities |=(b=@t `json`s+b))]
        ['people_made' (numb:enjs:format made.parts)]
        ['participants' (numb:enjs:format rows.parts)]
        ['proposed' (numb:enjs:format proposed.people)]
        ['merged' (numb:enjs:format merged)]
        ['retired' (numb:enjs:format (lent retire))]
        ['expired' (numb:enjs:format (lent expire))]
        ['pruned' (numb:enjs:format (lent prune))]
    ==
  (over:io (rf 0 / %'reconcile-last.json') [[/ %json] doc])
::  +serve-generator: the generator's settings without the key
::
++  serve-generator
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (gen-doc 1)
  (send-json eyre-id 200 (en-config-masked:orr (de-config:orr doc)))
::  +serve-telegram: the reader's settings without the token or secret
::
++  serve-telegram
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / %'telegram.json'))
  (send-json eyre-id 200 (en-tg-config-masked:orr (de-tg-config:orr doc)))
::  +serve-set-telegram: PUT the reader's settings. The route refuses a
::  short webhook secret itself, as +serve-merge checks what the writer
::  refuses, so the client hears 400 rather than a silent no in the
::  trail. A blank or absent secret is not a refusal: it keeps the
::  stored one, and a JSON null clears it.
::
++  serve-set-telegram
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?:  (short-secret:orr jon)  (send-err eyre-id 400 'secret: 16 bytes at least')
  (serve-set-doc eyre-id 'set-telegram' jon)
::  +serve-set-webhook: the ship tells Telegram where to send updates:
::  setWebhook with the public url (a trailing slash trimmed), the
::  secret, the two update kinds the reader handles and one connection
::  at a time, since the hook's update-id check assumes the updates
::  arrive in order. Telegram's ok
::  and description come back as the answer, 502 when its status was
::  not 200; a blank token, secret or public url is a 400 before any
::  call.
::
++  serve-set-webhook
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 1 / %'telegram.json'))
  =/  cfg=tg-config:orr  (de-tg-config:orr cfg-j)
  ?:  |(=('' token.cfg) =('' secret.cfg) =('' public-url.cfg))
    (send-err eyre-id 400 'the token, the secret and the public URL must be set first')
  =/  base=@t
    =/  n=@ud  (met 3 public-url.cfg)
    ?:  &((gth n 0) =('/' (cut 3 [(dec n) 1] public-url.cfg)))
      (end [3 (dec n)] public-url.cfg)
    public-url.cfg
  =/  body=json
    %-  pairs:enjs:format
    :~  ['url' s+(cat 3 base '/apps/orrery/telegram')]
        ['secret_token' s+secret.cfg]
        ['allowed_updates' a+~[s+'message' s+'business_message']]
        ['max_connections' (numb:enjs:format 1)]
    ==
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    (post-json (rap 3 api-url.cfg '/bot' token.cfg '/setWebhook' ~) '' body ~s30 %webhook)
  =/  resp=json  (fall (de:json:html body.got) [%o ~])
  %^  send-json  eyre-id  ?:(=(200 status.got) 200 502)
  (pairs:enjs:format ~[['ok' (gj:orr resp 'ok')] ['description' (gj:orr resp 'description')]])
::  +serve-webhook-info: Telegram's side of the story: the url it holds
::  for this bot, how many updates wait, and its last delivery error,
::  so a registration that did not take is read off the card rather
::  than guessed at (2026-09-21). The token is used and never shown.
::
++  serve-webhook-info
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 1 / %'telegram.json'))
  =/  cfg=tg-config:orr  (de-tg-config:orr cfg-j)
  ?:  =('' token.cfg)  (send-err eyre-id 400 'no token set')
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    (get-json (rap 3 api-url.cfg '/bot' token.cfg '/getWebhookInfo' ~) ~s30 %webhook-info)
  =/  resp=json  (fall (de:json:html body.got) [%o ~])
  =/  r=json  (gj:orr resp 'result')
  %^  send-json  eyre-id  ?:(=(200 status.got) 200 502)
  %-  pairs:enjs:format
  :~  ['ok' (gj:orr resp 'ok')]
      ['description' (gj:orr resp 'description')]
      ['url' (gj:orr r 'url')]
      ['pending_update_count' (gj:orr r 'pending_update_count')]
      ['last_error_date' (gj:orr r 'last_error_date')]
      ['last_error_message' (gj:orr r 'last_error_message')]
      ['max_connections' (gj:orr r 'max_connections')]
      ['allowed_updates' (gj:orr r 'allowed_updates')]
  ==
::  +serve-prod: the owner pokes a fiber's sig: a live reader drains
::  the inbox now (an update the model could not read waits on a five
::  minute timer otherwise), a live executor or follower runs a pass
::  now, and a crashed one restarts on the poke, since nothing else
::  pokes it
::
++  serve-prod
  |=  [eyre-id=@ta sig=@ta what=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  err=(unit tang)  bind:m  (poke-soft:io (rf 1 / sig) [[/ %sig] ~])
  ?^  err  (send-err eyre-id 500 (rap 3 'the ' what ' fiber refused the poke' ~))
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&]]))
::  +serve-telegram-hook: an update from Telegram. The secret header must
::  equal the stored secret; the update goes to the inbox as its own grub
::  and the request answers at once, since Telegram gives up on a slow
::  answer and sends the update again. A disabled reader drops it. An
::  update resent is handled once: update ids are monotonic per bot, so
::  one not past the record's was handled already and is dropped as
::  seen (its inbox file culled), and one still in the inbox fails the
::  make on its name; the rev bump still wakes the reader.
::
++  serve-telegram-hook
  |=  [eyre-id=@ta req=inbound-request:eyre]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 1 / %'telegram.json'))
  =/  cfg=tg-config:orr  (de-tg-config:orr cfg-j)
  =/  given=@t
    (fall (get-header:http 'x-telegram-bot-api-secret-token' header-list.request.req) '')
  ?:  |(=('' secret.cfg) !=(given secret.cfg))  (send-err eyre-id 403 'forbidden')
  ?:  &(?=(^ body.request.req) (gth p.u.body.request.req 65.536))
    (send-err eyre-id 413 'too large')
  ?.  enabled.cfg
    (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['dropped' s+'the reader is off']]))
  =/  jon=json  (fall (de:json:html ?~(body.request.req '' q.u.body.request.req)) ~)
  =/  uid=@ud  (fall (gn:orr jon 'update_id') 0)
  ;<  last=json  bind:m  (read-json (rf 1 / %'telegram-last.json'))
  ?.  (gth uid (fall (gn:orr last 'update_id') 0))
    (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['dropped' s+'seen']]))
  ::  twelve digits, so the inbox lists in update order as text
  =/  name=@ta  `@ta`(crip ((d-co:co 12) uid))
  ;<  *  bind:m  (make-soft:io (rf 1 /telegram-inbox name) |+[[[/ %json] jon] ~])
  ;<  ~  bind:m  (over:io (rf 1 /telegram-inbox %rev) [[/ %json] (numb:enjs:format uid)])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&]]))
::  +serve-set-doc: PUT one of those documents, through the writer
::
::  +serve-set-doc: PUT one of those documents, through the writer. The
::  answer is the document as stored, in the shape its GET gives, read
::  once the write has landed: a poke resolves when the writer takes it,
::  not when the write lands, so a client that read straight back saw
::  the old settings and thought its save was lost (Talon, 2026-09-23).
::  The route computes what the writer will store and waits for it, two
::  seconds at most; an unchanged document answers at once.
::
++  serve-set-doc
  |=  [eyre-id=@ta op=@t jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  =/  bad=(unit @t)  (cred-refusal:orr op p.jon)
  ?^  bad  (send-err eyre-id 400 u.bad)
  =/  name=@ta  (settings-file op)
  ;<  base=(map @t json)  bind:m  (read-map (rf 1 / name))
  ::  the generator and place lookups are stored without the offer's
  ::  address and key, and shown with them
  ;<  offer=(unit json)  bind:m  armillary-offer
  =/  creds=(unit @t)
    ?:  =('set-generator' op)  `'generator'
    ?:  =('set-search' op)  `'search'
    ~
  =/  expected=json
    ?^  creds  (creds-save:orr u.creds [%o base] offer p.jon)
    ?+  op  jon
        $?  %'set-telegram'  %'set-chat'  %'set-mail'  %'set-read'
            %'set-travel'  %'set-rhythm'  %'set-outdoors'  %'set-browsing'
        ==
      [%o (settings-merge:orr op base p.jon)]
    ==
  =/  pk=json  (pairs:enjs:format ~[['op' s+op] ['doc' jon]])
  %^  write-then  eyre-id  pk
  ;<  ~  bind:m  (writer-sync 1)
  ;<  cur=json  bind:m  (read-json (rf 1 / name))
  (send-json eyre-id 200 (settings-view op ?~(creds cur (creds-live:orr u.creds cur offer))))
::  +serve-set-chat: PUT /api/chat, masking people when a key lacks %person
::
++  serve-set-chat
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  =/  bad=(unit @t)  (cred-refusal:orr 'set-chat' p.jon)
  ?^  bad  (send-err eyre-id 400 u.bad)
  =/  pk=json  (pairs:enjs:format ~[['op' s+'set-chat'] ['doc' jon]])
  %^  write-then  eyre-id  pk
  ;<  ~  bind:m  (writer-sync 1)
  ;<  cur=json  bind:m  (read-json (rf 1 / %'chat.json'))
  =/  c=chat-config:orr  (de-chat-config:orr cur)
  =?  people.c  &(?=(^ scope.act) !(kind-in-scope:orr u.scope.act %person))  ~
  (send-json eyre-id 200 (en-chat-config:orr c))
++  settings-file  settings-file:orr
++  settings-view  settings-view:orr
::  ==  sharing: where things are
::
::  +orrery-instance: the desk path a peer's orrery is assumed to sit
::  at. Only the first offer uses it; every later poke follows the base
::  that offer carried, which is why a peer that installed orrery
::  elsewhere answers notified false (docs/sharing.md).
::
++  orrery-instance  `path`/apps/shell/desks/'orrery.desk'/desk/data/'orrery.orrery_app'
::  +self-base: where this instance lives, from the shell's link registry
::  (/sys/link/orrery/dest.lanes: every instance claiming the name, ours
::  among them). ~ when the road is refused or the registry has no row.
::
++  self-base  (find-base %orrery)
::  +find-base: where an app claiming a link name lives: the first lane
::  in /sys/link/<name>/dest.lanes. The executor finds the calendar and
::  auspex this way. ~ when the road is refused or the registry has no
::  row. The lanes are a list, earliest claimant first, on develop's
::  kernel and a set on the dist kernel's; read as either, so orrery
::  runs on both (version 74)
::
++  find-base
  |=  name=@ta
  =/  m  (fiber:fiber:nexus ,(unit path))
  ^-  form:m
  ;<  dirs=(list path)  bind:m  (find-bases name)
  ::  the earliest claimant on develop's kernel; an arbitrary one on the
  ::  dist kernel's, where two instances claiming the name leave nothing
  ::  to tell them apart
  (pure:m ?~(dirs ~ `i.dirs))
::  +armillary-base: Armillary where orrery's weir asks to read it, its
::  own desk, never another app that claims the link name: that one
::  would give the address every prompt goes to (security audit). The
::  desk is at either spelling of the shell: the develop kernel moved it
::  from /apps/shell.shell to /apps/shell, and its registry says so
::
++  armillary-base
  =/  m  (fiber:fiber:nexus ,(unit path))
  ^-  form:m
  =/  wants=(list path)
    :~  ~[%apps 'shell.shell' %desks 'armillary.desk']
        ~[%apps %shell %desks 'armillary.desk']
    ==
  ;<  dirs=(list path)  bind:m  (find-bases %armillary)
  =/  ok=(list path)
    %+  skim  dirs
    |=(d=path (lien wants |=(w=path =(w (scag (lent w) d)))))
  (pure:m ?~(ok ~ `i.ok))
::  +find-bases: every directory claiming a link name, in the order the
::  registry keeps them
::
++  find-bases
  |=  name=@ta
  =/  m  (fiber:fiber:nexus ,(list path))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io [%& %& /sys/link/[name] %'dest.lanes'] ~)
  ?.  ?=([~ %file *] vw)  (pure:m ~)
  =/  vas=(unit vase)  (mole |.((need-vase:tarball sang.u.vw)))
  ?~  vas  (pure:m ~)
  =/  lanes=(list lane:tarball)
    =/  as-list=(unit (list lane:tarball))  (mole |.(!<((list lane:tarball) u.vas)))
    ?^  as-list  u.as-list
    =/  as-set=(unit (set lane:tarball))  (mole |.(!<((set lane:tarball) u.vas)))
    ?~(as-set ~ ~(tap in u.as-set))
  (pure:m (murn lanes |=(=lane:tarball ?:(?=(%| -.lane) `p.lane ~))))
::  +lay-groups: our groups.json, the facts the shell derives our
::  usergroups from. It owns /sys/ames/usergroups and undoes any write an
::  app makes there. /public lets any ship poke our shares.sig; /orrery/
::  holds one group per shared body and per shared sphere, made whole
::  from shares.json and sphere-shares.json (+put-groups:orr). Only
::  /groups.sig calls this, so two writes never cross. Written only when
::  it differs: each write has the shell derive every group again.
::  Soft, so a refusal is a log line rather than a crash.
::
++  lay-groups
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  at=road:tarball  (rf 0 / %'groups.json')
  ;<  cur=json  bind:m  (read-json at)
  ;<  shares=json  bind:m  (read-json (rf 0 / %'shares.json'))
  ;<  sh=json  bind:m  (read-json (rf 0 / %'sphere-shares.json'))
  ;<  owners=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  new=json  (put-groups:orr cur shares sh owners)
  ?:  =(new cur)  (pure:m ~)
  ;<  how=(unit tang)  bind:m  (over-as-soft:io at [[/ %json] new] [/ %json])
  ?~  how  (pure:m ~)
  ~&  >>  "%orrery groups: groups.json was not written"
  (pure:m ~)
::  +take-groups-news: /groups.sig's wait, for a change to either share
::  record, or a poke
::
++  take-groups-news
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%skip ~]
      ~  [%wait ~]
      [~ %poke * *]  [%done ~]
      [~ %news * *]
    ?.  ?|(=(/sh wire.u.in) =(/ss wire.u.in) =(/ow wire.u.in))  [%skip ~]
    [%done ~]
  ==
::  +tell-later: a message for another ship, left in the outbox for the
::  tell fiber, so the caller never waits the thirty seconds a remote
::  poke takes (version 126). base is where the ship keeps its inbox:
::  orrery's own instance for a ship we share with, the record's base
::  for a host we follow
::
++  tell-later
  |=  [up=@ud ship=@p base=path body=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  eny=@uvJ  bind:m  get-entropy:io
  ::  the ship is in the name, so +offer-said can count what waits for it
  =/  id=@ta  (rap 3 (crip ((d-co:co 13) (ms-of:orr now))) '-' (rsh [3 1] (scot %p ship)) '-' (scot %ux (end [3 4] eny)) ~)
  =/  item=json
    %-  pairs:enjs:format
    :~  ['ship' s+(scot %p ship)]  ['base' s+(spat base)]  ['at' s+(en-iso:orr now)]  ['body' body]  ==
  ;<  *  bind:m  (make-soft:io (rf up /outbox id) |+[[[/ %json] item] ~])
  ;<  ~  bind:m  (nudge up %'tell.sig')
  (pure:m ~)
::  +tell-pass: each message in the outbox, oldest first, culled and then
::  sent once: telling is best effort, and a message a day old is dropped
::  unsent. The trail says what went to whom
::
++  tell-pass
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 /outbox) ~)
  ?.  ?=([%ball *] vw)  (pure:m ~)
  ?~  fil.ball.vw  (pure:m ~)
  =/  names=(list @ta)  (sort ~(tap in ~(key by contents.u.fil.ball.vw)) aor)
  ;<  now=@da  bind:m  get-time:io
  |-
  ?~  names  (pure:m ~)
  ;<  item=json  bind:m  (read-json (rf 0 /outbox i.names))
  ;<  *  bind:m  (cull-soft:io (rf 0 /outbox i.names))
  =/  shp=(unit @p)  (slaw %p (gs:orr item 'ship'))
  =/  at=(unit @da)  (de-iso:orr (gs:orr item 'at'))
  ?:  |(?=(~ shp) ?=(~ at) (gth now (add u.at ~d1)))  $(names t.names)
  =/  base=path  (fall (mole |.((stab (gs:orr item 'base')))) orrery-instance)
  =/  body=json  (gj:orr item 'body')
  ;<  told=?  bind:m  (remote-poke-wait u.shp [%& base %'shares.sig'] body)
  ;<  ~  bind:m  (note-inbox 'tell' told (gs:orr body 'action') (scot %p u.shp))
  $(names t.names)
::  +remote-poke-wait: a poke to another ship's grubbery, answered or
::  timed out (a peer that is down must not park the fiber). A timer
::  wake answers yes: grubbery's remote acks are unobservable and the
::  poke usually landed. A veto or a nack answers no. Each call pokes on
::  a wire of its own
::
++  remote-poke-wait
  |=  [target=@p =lane:tarball jon=json]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  w=wire  bind:m  (nonce:io /share-poke)
  ;<  no=(list remote-poke)  bind:m  (remote-pokes-wait ~[[target lane w jon]])
  (pure:m =(~ no))
::  +remote-pokes-wait: pokes to other ships' grubberies, sent at once
::  and waited for together under one thirty second timer (version
::  137), so a peer that is down holds the others no longer than one
::  wait. Answers the pokes refused, by a veto or a nack; one unanswered
::  when the timer wakes counts as taken, as above.
::
::  Each poke names its dart wire, and the kernel's gall wire carries
::  it, so pokes on one wire from one fiber share a gall duct and one
::  ames flow, whose acks come back in order: the first poke waiting on
::  a wire takes the next answer on it. A late answer to a poke on that
::  wire that timed out may so answer a later one. That is harmless:
::  the location pass, the one caller that shares wires, reads no
::  answer, and an ack on an ordered flow says the flow moves. An
::  answer with no poke waiting is skipped, as a late one always was,
::  and the location fiber's idle then takes it as a wake, as before
::
+$  remote-poke  [target=@p =lane:tarball w=wire jon=json]
++  remote-pokes-wait
  |=  pokes=(list remote-poke)
  =/  m  (fiber:fiber:nexus ,(list remote-poke))
  ^-  form:m
  ?~  pokes  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ;<  tw=wire  bind:m  (nonce:io /remote)
  ;<  ~  bind:m
    %-  send-darts:io
    %+  turn  `(list remote-poke)`pokes
    |=  p=remote-poke
    ^-  dart:nexus
    =/  req=load:remo:nexus  [[/share-poke lane.p] %poke [[/ %json] jon.p]]
    [%node w.p &+&+[/sys/gall %'main.sig'] %poke [[/ %gall-poke] [[target.p %grubbery] grubbery-load+req]]]
  ;<  ~  bind:m  (set-timer:io tw (add now ~s30))
  =/  wait=(list remote-poke)  pokes
  =|  no=(list remote-poke)
  |-
  ::  the input's face is in, so the set's test is made out here
  =/  ws=(set wire)  (silt (turn wait |=(p=remote-poke w.p)))
  =/  ours  |=(x=wire (~(has in ws) x))
  ;<  got=(unit [aw=wire ok=?])  bind:m
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %veto %node * * *]
      ?.((ours wire.dart.u.in) [%skip ~] [%done `[wire.dart.u.in %.n]])
        [~ %pack * *]
      ?.  (ours wire.u.in)  [%skip ~]
      ?~(err.u.in [%wait ~] [%done `[wire.u.in %.n]])
        [~ %poke * *]
      ?:  =([/ %timer-wake] p.sage.u.in)
        ?.(=(tw !<(path q.sage.u.in)) [%skip ~] [%done ~])
      ?.  =([/ %poke-ack] p.sage.u.in)  [%skip ~]
      =/  [aw=wire err=(unit tang)]  !<([wire (unit tang)] q.sage.u.in)
      ?.  (ours aw)  [%skip ~]
      [%done `[aw ?=(~ err)]]
    ==
  =/  i=(unit @ud)  ?~(got ~ (find ~[aw.u.got] (turn wait |=(p=remote-poke w.p))))
  ?:  |(?=(~ got) ?=(~ i))
    ;<  ~  bind:m  (cancel-timer:io tw)
    (pure:m (flop no))
  =?  no  !ok.u.got  [(snag u.i wait) no]
  =.  wait  (oust [u.i 1] wait)
  ?~  wait
    ;<  ~  bind:m  (cancel-timer:io tw)
    (pure:m (flop no))
  $
::  +take-idle-poke: the next poke, for a fiber that waits on nothing
::  else. An answer that comes now is late, to a request that timed out
::  or that nobody waits for, so it is dropped. +take-poke-from skips
::  it, and a skipped input stays queued for good and is built again at
::  every later step: four late reads of a shared body made each sync
::  pass take ten seconds and more
::
++  take-idle-poke
  =/  m  (fiber:fiber:nexus ,[=from:fiber:nexus =sage:tarball])
  ^-  form:m
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%wait ~]
    [~ %poke * *]  [%done [from sage]:u.in]
  ==
::  +nudge: wake one of our loops and go on. A soft poke waits until the
::  loop takes it, and a loop can be busy for minutes with a ship that is
::  down, or be waiting for the fiber that wakes it: the inbox stood still
::  for nine minutes that way, and the writer could wait for good. The
::  answer comes to nobody and is dropped by the sender's +take-idle-poke
::
++  nudge
  |=  [up=@ud sig=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  (send-dart:io %node /nudge (rf up / sig) %poke [[/ %sig] ~])
::  +take-burst: the pokes already waiting, taken as one, so ten wakes
::  that came during a pass cost one more pass and not ten: a timer set
::  for now rings behind them
::
++  take-burst
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (set-timer:io /burst now)
  |-
  ;<  [* =sage:tarball]  bind:m  take-idle-poke
  ?:  &(=([/ %timer-wake] p.sage) =(/burst !<(path q.sage)))  (pure:m ~)
  $
::  +peek-remote-wait: a deep peek of another ship's file or directory,
::  ~ on veto, miss or timeout
::
++  peek-remote-wait
  |=  [target=@p road=road:tarball]
  =/  m  (fiber:fiber:nexus ,(unit view:nexus))
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  until=@da  (add now ~s30)
  ;<  tw=wire  bind:m  (nonce:io /remote)
  ;<  pw=wire  bind:m  (nonce:io /peek)
  =/  rr=road:tarball
    ?-  -.road
      %|  road
      %&
        =/  prefix=path  /sys/ames/ships/[(scot %p target)]/root
        ?-  -.p.road
          %&  [%& %& (weld prefix path.p.p.road) name.p.p.road]
          %|  [%& %| (weld prefix p.p.road)]
        ==
    ==
  ;<  ~  bind:m  (send-dart:io %node pw rr %peek ~ ~ %.y)
  ;<  ~  bind:m  (set-timer:io tw until)
  ;<  got=(unit view:nexus)  bind:m
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %veto %node * * *]
      ?.(=(pw wire.dart.u.in) [%skip ~] [%done ~])
        [~ %peek * *]
      ::  not ours: the late answer to a read that timed out, dropped
      ?.(=(pw wire.u.in) [%wait ~] [%done `view.u.in])
        [~ %poke * *]
      ?.  =([/ %timer-wake] p.sage.u.in)  [%skip ~]
      ?.(=(tw !<(path q.sage.u.in)) [%skip ~] [%done ~])
    ==
  ;<  ~  bind:m  (cancel-timer:io tw)
  (pure:m got)
::  ==  the inbox
::
::  +take-inbox: one poke from another ship: an offer, a revoke, or
::  observations on a body we shared with it in edit mode
::
++  take-inbox
  |=  [src=@p =sage:tarball]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  jon=json  (fall (mole |.(!<(json q.sage))) ~)
  =/  act=@t  (gs:orr jon 'action')
  =/  id=@t  (gs:orr jon 'id')
  ?:  =('position' act)  (take-position src jon)
  ?:  =('position-end' act)  (take-position-end src)
  ?:  =('position-late' act)  (take-position-late src jon)
  ?:  =('sphere-offer' act)  (take-sphere-offer src jon)
  ?:  =('sphere-accept' act)  (take-sphere-accept src jon)
  ?:  =('sphere-revoke' act)  (take-sphere-revoke src jon)
  ?:  =('sphere-leave' act)  (take-sphere-leave src jon)
  ?:  =('leave' act)  (take-leave src jon)
  ?:  =('feed-moved' act)  (take-feed-moved src)
  ?:  =('offer-answer' act)  (take-offer-answer src jon)
  ?:  =('owner-offer' act)  (take-owner-offer src jon)
  ?:  =('owner-accept' act)  (take-owner-accept src jon)
  ?:  =('owner-revoke' act)  (take-owner-revoke src jon)
  ?:  =('owner-leave' act)  (take-owner-leave src jon)
  ?:  =(~ (parse-bid:orr id))
    (note-inbox 'inbox' | 'id: expected <kind>/<slug>' (scot %p src))
  =/  key=@t  (share-key:orr src id)
  ?:  =('offer' act)  (take-offer src key id jon)
  ?:  =('revoke' act)  (take-revoke src key)
  ?:  =('observe' act)  (take-edit src id jon)
  (note-inbox 'inbox' | 'unknown action' (scot %p src))
::  +take-offer-answer: what a ship we offered a sphere or a body did
::  with it (version 126), kept only while our own record still offers
::  it to that ship: the latest answer per ship and offer
::
++  take-offer-answer
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  kind=@t  (gs:orr jon 'kind')
  =/  ref=@t  (gs:orr jon 'ref')
  ?.  &(|(=('sphere' kind) =('body' kind)) ?=(^ (parse-bid:orr ref)))
    (note-inbox 'offer-answer' | 'kind, ref: a sphere or a body, and its id' (scot %p src))
  ;<  rec=(map @t json)  bind:m  (read-map (rf 0 / ?:(=('sphere' kind) %'sphere-shares.json' %'shares.json')))
  =/  mine=(unit json)  (~(get by rec) ref)
  ?.  &(?=([~ %o *] mine) (~(has by p.u.mine) (scot %p src)))
    (note-inbox 'offer-answer' | 'not offered to that ship' (scot %p src))
  ;<  now=@da  bind:m  get-time:io
  ;<  ans=(map @t json)  bind:m  (read-map (rf 0 / %'offer-answers.json'))
  =/  row=json  (answer-row:orr (fall (~(get by ans) (answer-key ref src)) ~) jon now)
  ;<  ~  bind:m  (over:io (rf 0 / %'offer-answers.json') [[/ %json] [%o (~(put by ans) (answer-key ref src) row)]])
  (note-inbox 'offer-answer' & ref (scot %p src))
::  +answer-key, +forget-answer: an offer's answer, and its dropping when
::  the offer is made again or taken back, so the page shows no answer
::  until the ship gives its new one
::
++  answer-key  |=([ref=@t s=@p] ^-(@t (rap 3 ref '|' (scot %p s) ~)))
++  forget-answer
  |=  [up=@ud ref=@t s=@p]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ans=(map @t json)  bind:m  (read-map (rf up / %'offer-answers.json'))
  ?.  (~(has by ans) (answer-key ref s))  (pure:m ~)
  (over:io (rf up / %'offer-answers.json') [[/ %json] [%o (~(del by ans) (answer-key ref s))]])
::  +take-position: a ship's owner shares where they are (version 88):
::  kept, the latest only, when a person here carries that ship; any
::  other ship's is an ask, kept for the owner to accept or decline
::  (version 137). The first fix of a share tells the owner's phone who
::  is sharing, and for how long; the first of an ask, who asks
::
++  take-position
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  &((coordinate:orr (gs:orr jon 'lat') 90) (coordinate:orr (gs:orr jon 'lon') 180))
    (note-inbox 'position' | 'lat, lon: expected decimal degrees' (scot %p src))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  who=(list loaded:orr)  (carriers all src)
  ;<  doc=json  bind:m  (read-json (rf 0 / %'location.json'))
  ;<  now=@da  bind:m  get-time:io
  =/  key=@t  (scot %p src)
  =/  asks=(map @t json)  =/(a (gj:orr doc 'asks') ?:(?=([%o *] a) p.a ~))
  =/  verdict  (loc-asking:orr ?=(^ who) (strings:orr (ga:orr doc 'declined')) asks key now)
  ?:  ?=(%declined verdict)  (note-inbox 'position' | 'the owner declined this ship' key)
  ?:  ?=(%full verdict)  (note-inbox 'position' | 'twenty other ships ask already' key)
  ?~  who
    ::  an ask: the latest fix, and when the ship first asked
    =/  asked=@t  ?:(?=(%again verdict) (gs:orr (~(got by asks) key) 'asked') (en-iso:orr now))
    ;<  ~  bind:m  (over:io (rf 0 / %'location.json') [[/ %json] (set-key:orr doc 'asks' [%o (~(put by asks) key (loc-ask-entry:orr jon asked))])])
    ;<  ~  bind:m
      ?.  ?=(%new verdict)  (pure:m ~)
      (notify-owner (cat 3 'orrery-location-ask-' key) 'Location sharing' (rap 3 key ' wants to share where they are' ~))
    (note-inbox 'position' & 'an ask: no person here carries this ship' key)
  =/  in=json  (gj:orr doc 'in')
  ::  a share is new here when no entry for the ship shows: none, or one
  ::  whose time passed that the pass has not dropped yet (version 137)
  =/  was=(unit json)  ?.(?=([%o *] in) ~ (~(get by p.in) (scot %p src)))
  =/  new=?  ?~(was & !(loc-in-live:orr u.was now))
  =/  one=json  (loc-in-entry:orr id.i.who name.body.i.who jon)
  ::  a check-in's lateness stays on the fixes after it (version 142)
  =/  late=json  ?~(was ~ (gj:orr u.was 'late'))
  =?  one  !=(~ late)  (set-key:orr one 'late' late)
  =/  next=json  (set-key:orr doc 'in' (set-key:orr ?:(?=([%o *] in) in [%o ~]) (scot %p src) one))
  ::  an ask from before a person here carried the ship is done with
  =?  next  (~(has by asks) key)  (set-key:orr next 'asks' [%o (~(del by asks) key)])
  ;<  ~  bind:m  (over:io (rf 0 / %'location.json') [[/ %json] next])
  ;<  ~  bind:m
    ?.  new  (pure:m ~)
    %^  notify-owner  (cat 3 'orrery-location-' (scot %p src))  'Location sharing'
    (loc-start-said:orr name.body.i.who (de-iso:orr (gs:orr jon 'until')) ?=([%b %.y] (gj:orr jon 'home')) ?=([%b %.y] (gj:orr jon 'always')) now)
  (note-inbox 'position' & '' (scot %p src))
::  +take-position-late: a ship checking in says its owner is not home
::  by the time they gave (version 142): kept on their fix, so the phone
::  shows it, and the owner told. Only while their share still shows
::
++  take-position-late
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 0 / %'location.json'))
  ;<  now=@da  bind:m  get-time:io
  =/  in=json  (gj:orr doc 'in')
  =/  was=(unit json)  ?.(?=([%o *] in) ~ (~(get by p.in) (scot %p src)))
  ?.  &(?=(^ was) (loc-in-live:orr u.was now))  (note-inbox 'position-late' | 'no share from that ship shows' (scot %p src))
  =/  one=json  (set-key:orr u.was 'late' s+(gs:orr jon 'by'))
  ;<  ~  bind:m  (over:io (rf 0 / %'location.json') [[/ %json] (set-key:orr doc 'in' (set-key:orr in (scot %p src) one))])
  =/  name=@t  (gs:orr u.was 'name')
  ;<  ~  bind:m
    %^  notify-owner  (cat 3 'orrery-location-late-' (scot %p src))  'Check-in'
    (loc-late-said:orr ?:(=('' name) (scot %p src) name))
  (note-inbox 'position-late' & '' (scot %p src))
::  +take-position-end: a ship stops sharing where its owner is. The
::  owner's phone is told when its fix still showed (version 137): a
::  share whose time had passed already went quietly, and so does an ask
::
++  take-position-end
  |=  src=@p
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 0 / %'location.json'))
  ;<  now=@da  bind:m  get-time:io
  =/  in=json  (gj:orr doc 'in')
  =/  was=(unit json)  ?.(?=([%o *] in) ~ (~(get by p.in) (scot %p src)))
  =/  asks=json  (gj:orr doc 'asks')
  =/  next=json  (set-key:orr doc 'in' ?:(?=([%o *] in) (del-key:orr in (scot %p src)) [%o ~]))
  =?  next  ?=([%o *] asks)  (set-key:orr next 'asks' (del-key:orr asks (scot %p src)))
  ;<  ~  bind:m  (over:io (rf 0 / %'location.json') [[/ %json] next])
  ;<  ~  bind:m
    ?.  &(?=(^ was) (loc-in-live:orr u.was now))  (pure:m ~)
    =/  name=@t  (gs:orr u.was 'name')
    %^  notify-owner  (cat 3 'orrery-location-' (scot %p src))  'Location sharing'
    (rap 3 ?:(=('' name) (scot %p src) name) ' stopped sharing where they are' ~)
  (note-inbox 'position-end' & '' (scot %p src))
::  ==  the sphere feed (version 90)
::
::  +take-sphere-offer: a ship offers a sphere: it waits to be accepted
::
++  take-sphere-offer
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  sphere=@t  (gs:orr jon 'sphere')
  =/  pk  (parse-bid:orr sphere)
  ?.  &(?=(^ pk) =(%sphere kind.u.pk))  (offer-said src 'sphere' sphere | 'sphere: expected sphere/<slug>')
  ?:  (gth (met 3 (gs:orr jon 'name')) max-name:orr)  (offer-said src 'sphere' sphere | 'name: over 200 bytes')
  ?:  (gth (met 3 (gs:orr jon 'base')) 200)  (offer-said src 'sphere' sphere | 'base: over 200 bytes')
  ;<  now=@da  bind:m  get-time:io
  ;<  cur=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-offers.json'))
  =/  key=@t  (rap 3 (scot %p src) '|' sphere ~)
  ?:  &(!(~(has by cur) key) (gte ~(wyt by cur) 50))  (offer-said src 'sphere' sphere | 'fifty offers wait already')
  ::  five from one ship, so one ship cannot fill the inbox (security audit)
  =/  pre=@t  (cat 3 (scot %p src) '|')
  =/  theirs=@ud  (lent (skim ~(tap in ~(key by cur)) |=(k=@t =(pre (end [3 (met 3 pre)] k)))))
  ?:  &(!(~(has by cur) key) (gte theirs 5))  (offer-said src 'sphere' sphere | 'five offers from this ship wait already')
  =/  offer=json
    %-  pairs:enjs:format
    :~  ['host' s+(scot %p src)]  ['sphere' s+sphere]  ['name' s+(gs:orr jon 'name')]
        ['mode' s+?:(=('edit' (gs:orr jon 'mode')) 'edit' 'read')]  ['base' s+(gs:orr jon 'base')]  ['at' (en-time:orr now)]
    ==
  ;<  ~  bind:m  (over:io (rf 0 / %'sphere-offers.json') [[/ %json] [%o (~(put by cur) key offer)]])
  ::  a sphere already followed here is accepted, whatever this offer asks
  ;<  fl=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-follows.json'))
  =/  fol=(unit json)  (~(get by fl) key)
  (offer-said-as src 'sphere' sphere & key &(?=(^ fol) =('peer' (gs:orr u.fol 'role'))))
::  +take-sphere-accept: a ship we shared a sphere with in edit mode
::  accepted it and says where its own feed of the sphere is: we read
::  it, while we still share the sphere with it in edit mode
::
++  take-sphere-accept
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  sphere=@t  (gs:orr jon 'sphere')
  =/  feed=@t  (gs:orr jon 'feed')
  =/  spk  (parse-bid:orr sphere)
  =/  fpk  (parse-bid:orr feed)
  ?.  &(?=(^ spk) =(%sphere kind.u.spk) ?=(^ fpk) =(%sphere kind.u.fpk))
    (note-inbox 'sphere-accept' | 'sphere, feed: expected sphere/<slug>' (scot %p src))
  ?:  (gth (met 3 (gs:orr jon 'base')) 200)  (note-inbox 'sphere-accept' | 'base: over 200 bytes' (scot %p src))
  ;<  sh=json  bind:m  (read-json (rf 0 / %'sphere-shares.json'))
  ?.  =('edit' (gs:orr (gj:orr sh sphere) (scot %p src)))  (note-inbox 'sphere-accept' | 'not shared in edit mode' (scot %p src))
  ;<  fl=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-follows.json'))
  =/  key=@t  (rap 3 (scot %p src) '|' feed ~)
  =/  cur=(unit json)  (~(get by fl) key)
  ?:  &(?=(^ cur) =('peer' (gs:orr u.cur 'role')))
    (note-inbox 'sphere-accept' | 'feed collides with an existing peer follow' (scot %p src))
  ;<  now=@da  bind:m  get-time:io
  ::  replace any previous host follow for [src, sphere] so a peer cannot grow sphere-follows.json
  =/  trimmed=(map @t json)
    %-  ~(gas by *(map @t json))
    (skip ~(tap by fl) |=([k=@t r=json] &(=((scot %p src) (gs:orr r 'host')) =(sphere (gs:orr r 'local')) =('host' (gs:orr r 'role')))))
  =/  row=json
    %-  pairs:enjs:format
    :~  ['host' s+(scot %p src)]  ['sphere' s+feed]  ['local' s+sphere]  ['base' s+(gs:orr jon 'base')]
        ['mode' s+'edit']  ['role' s+'host']  ['seq' (numb:enjs:format 0)]  ['last' s+'']  ['error' s+'']
        ['since' (en-time:orr now)]
    ==
  ;<  ~  bind:m  (over:io (rf 0 / %'sphere-follows.json') [[/ %json] [%o (~(put by trimmed) key row)]])
  ;<  ~  bind:m  (nudge 0 %'sync.sig')
  (note-inbox 'sphere-accept' & key (scot %p src))
::  +take-sphere-revoke: a ship stops sharing a sphere with us: its
::  offer and our following of it go; what we hold stays
::
++  take-sphere-revoke
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  key=@t  (rap 3 (scot %p src) '|' (gs:orr jon 'sphere') ~)
  ;<  fl=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-follows.json'))
  ;<  ~  bind:m  (over:io (rf 0 / %'sphere-follows.json') [[/ %json] [%o (~(del by fl) key)]])
  ::  our own feed of the sphere, kept for it in edit mode, closes to it
  =/  local=@t  (gs:orr (fall (~(get by fl) key) ~) 'local')
  =/  lpk  (parse-bid:orr local)
  ;<  ~  bind:m
    ?~  lpk  (pure:(fiber:fiber:nexus ,~) ~)
    ;<  sh=(map @t json)  bind:(fiber:fiber:nexus ,~)  (read-map (rf 0 / %'sphere-shares.json'))
    =/  mine=(map @t json)  =/(j (~(get by sh) local) ?:(?=([~ %o *] j) p.u.j ~))
    ?.  (~(has by mine) (scot %p src))  (pure:(fiber:fiber:nexus ,~) ~)
    =.  mine  (~(del by mine) (scot %p src))
    (over:io (rf 0 / %'sphere-shares.json') [[/ %json] [%o ?~(mine (~(del by sh) local) (~(put by sh) local [%o mine]))]])
  ;<  so=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-offers.json'))
  ;<  ~  bind:m  (over:io (rf 0 / %'sphere-offers.json') [[/ %json] [%o (~(del by so) key)]])
  (note-inbox 'sphere-revoke' & key (scot %p src))
::  +take-sphere-leave: a ship we shared a sphere with stops following it:
::  it leaves the record and the group, and we stop reading its feed
::  (version 95)
::
++  take-sphere-leave
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  sphere=@t  (gs:orr jon 'sphere')
  =/  pk  (parse-bid:orr sphere)
  ?~  pk  (note-inbox 'sphere-leave' | 'sphere: expected sphere/<slug>' (scot %p src))
  ;<  sh=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-shares.json'))
  =/  mine=(map @t json)  =/(j (~(get by sh) sphere) ?:(?=([~ %o *] j) p.u.j ~))
  ?.  (~(has by mine) (scot %p src))  (note-inbox 'sphere-leave' | 'not shared with that ship' (scot %p src))
  =.  mine  (~(del by mine) (scot %p src))
  ;<  ~  bind:m  (over:io (rf 0 / %'sphere-shares.json') [[/ %json] [%o ?~(mine (~(del by sh) sphere) (~(put by sh) sphere [%o mine]))]])
  ;<  fl=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-follows.json'))
  =/  kept=(map @t json)
    %-  ~(gas by *(map @t json))
    (skip ~(tap by fl) |=([k=@t r=json] &(=((scot %p src) (gs:orr r 'host')) =(sphere (gs:orr r 'local')) =('host' (gs:orr r 'role')))))
  ;<  ~  bind:m  (over:io (rf 0 / %'sphere-follows.json') [[/ %json] [%o kept]])
  (note-inbox 'sphere-leave' & sphere (scot %p src))
::  +take-leave: a ship we shared a body with stops following it (version 95)
::
++  take-leave
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  =/  pk  (parse-bid:orr id)
  ?~  pk  (note-inbox 'leave' | 'id: expected <kind>/<slug>' (scot %p src))
  ;<  shares=json  bind:m  (read-json (rf 0 / %'shares.json'))
  =/  all=(map @t json)  ?:(?=([%o *] shares) p.shares ~)
  =/  mine=(map @t json)  =/(j (~(get by all) id) ?:(?=([~ %o *] j) p.u.j ~))
  ?.  (~(has by mine) (scot %p src))  (note-inbox 'leave' | 'not shared with that ship' (scot %p src))
  =.  mine  (~(del by mine) (scot %p src))
  ;<  ~  bind:m  (over:io (rf 0 / %'shares.json') [[/ %json] [%o ?:(=(~ mine) (~(del by all) id) (~(put by all) id [%o mine]))]])
  (note-inbox 'leave' & id (scot %p src))
::  +serve-private-list: the rows the owner keeps to themselves. With
::  rows=1 each row's subject, attribute and value come too, for the
::  rows still there
::
++  serve-private-list
  |=  [eyre-id=@ta args=quay:eyre]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cur=json  bind:m  (read-json (rf 1 / %'private.json'))
  =/  ids=json  ?:(?=([%a *] cur) cur [%a ~])
  ?.  =(`'1' (get-key:kv:html-utils 'rows' args))
    (send-json eyre-id 200 (pairs:enjs:format ~[['ids' ids]]))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  =/  want=(set @t)  (silt (strings:orr ?:(?=([%a *] cur) p.cur ~)))
  =/  rows=(list json)
    %-  zing
    %+  turn  all
    |=  l=loaded:orr
    %+  murn  rows.l
    |=  r=row:orr
    ^-  (unit json)
    ?.  &((~(has in want) id.r) !retracted.obs.r)  ~
    `(pairs:enjs:format ~[['id' s+id.r] ['subject' s+id.l] ['attr' s+attr.obs.r] ['value' value.obs.r]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ids' ids] ['rows' a+rows]]))
::  +serve-sphere-preview: what a sphere would send now, counted by the
::  functions the feed uses, so it cannot disagree with it
::
++  serve-sphere-preview
  |=  [eyre-id=@ta args=quay:eyre]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  sphere=@t  (fall (get-key:kv:html-utils 'sphere' args) '')
  ;<  now=@da  bind:m  get-time:io
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  =/  here=(unit loaded:orr)  (loaded-of:orr all sphere)
  ?.  &(?=(^ here) =(%sphere kind.body.u.here))  (send-err eyre-id 404 'no such sphere')
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ;<  pv=json  bind:m  (read-json (rf 1 / %'private.json'))
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  =/  hide=(set @t)  (sensitive-of:orr policy)
  =/  private=(set @t)  (silt (strings:orr ?:(?=([%a *] pv) p.pv ~)))
  (send-json eyre-id 200 (sphere-preview:orr all sphere acts hide private now))
::  +serve-follows: the pages followed, each as stored with its name,
::  by name; none when there are none
::
++  serve-follows
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv 1 /follows) ~)
  =/  names=(list @ta)
    ?.  ?=([%ball *] vw)  ~
    ?~  fil.ball.vw  ~
    (sort (turn ~(tap by contents.u.fil.ball.vw) head) aor)
  =|  acc=(list json)
  |-
  ?~  names  (send-json eyre-id 200 (pairs:enjs:format ~[['follows' a+(flop acc)]]))
  ;<  doc=json  bind:m  (follow-doc 1 i.names)
  $(names t.names, acc [(set-key:orr doc 'name' s+i.names) acc])
::  +serve-log: the write log as stored, the last 500 writes
::
++  serve-log
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  log=json  bind:m  (read-json (rf 1 /tr %log))
  (send-json eyre-id 200 ?:(?=([%a *] log) log [%a ~]))
::  +serve-sphere-decline: an offered sphere we do not want leaves the
::  inbox; nothing is told to the ship that offered it
::
++  serve-sphere-decline
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  key=@t  (rap 3 (gs:orr jon 'host') '|' (gs:orr jon 'sphere') ~)
  ;<  so=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-offers.json'))
  ?.  (~(has by so) key)  (send-err eyre-id 404 'no such offer')
  ;<  ~  bind:m  (over:io (rf 1 / %'sphere-offers.json') [[/ %json] [%o (~(del by so) key)]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&]]))
::  +serve-sphere-leave: stop following a sphere a ship shares with us:
::  our follow and our own feed of it for that ship go, and the ship is
::  told. What we hold stays (version 95)
::
++  serve-sphere-leave
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  host=(unit @p)  (slaw %p (gs:orr jon 'host'))
  ?~  host  (send-err eyre-id 400 'host: expected an @p')
  =/  sphere=@t  (gs:orr jon 'sphere')
  =/  key=@t  (rap 3 (scot %p u.host) '|' sphere ~)
  ;<  fl=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-follows.json'))
  =/  row=(unit json)  (~(get by fl) key)
  ?~  row  (send-err eyre-id 404 'not following that sphere')
  =/  local=@t  (gs:orr u.row 'local')
  ::  the row goes before anything slow: the rest takes seconds, and a
  ::  write of the map read above would undo what the reader kept since
  ;<  ~  bind:m  (over:io (rf 1 / %'sphere-follows.json') [[/ %json] [%o (~(del by fl) key)]])
  ::  an offer kept since, for a change of access, goes too: the host
  ::  drops us, so nothing else would ever take it away
  ;<  so=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-offers.json'))
  ;<  ~  bind:m  (over:io (rf 1 / %'sphere-offers.json') [[/ %json] [%o (~(del by so) key)]])
  ::  the twin goes too: a twin with no follow says the host stopped
  ::  sharing, and this is the owner's own doing
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  ;<  ~  bind:m  (end-twins all u.host sphere 'the owner left the sphere')
  ;<  ~  bind:m  (writer-sync 1)
  ;<  ~  bind:m
    ?~  (parse-bid:orr local)  (pure:(fiber:fiber:nexus ,~) ~)
    ;<  sh=(map @t json)  bind:(fiber:fiber:nexus ,~)  (read-map (rf 1 / %'sphere-shares.json'))
    =/  mine=(map @t json)  =/(j (~(get by sh) local) ?:(?=([~ %o *] j) p.u.j ~))
    ?.  (~(has by mine) (scot %p u.host))  (pure:(fiber:fiber:nexus ,~) ~)
    =.  mine  (~(del by mine) (scot %p u.host))
    (over:io (rf 1 / %'sphere-shares.json') [[/ %json] [%o ?~(mine (~(del by sh) local) (~(put by sh) local [%o mine]))]])
  =/  peer-base=path  (fall (mole |.((stab (gs:orr u.row 'base')))) orrery-instance)
  ;<  told=?  bind:m
    (remote-poke-wait u.host [%& peer-base %'shares.sig'] (pairs:enjs:format ~[['action' s+'sphere-leave'] ['sphere' s+sphere]]))
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['told' b+told]]))
::  +serve-leave: stop following a body a ship shares with us; the ship
::  is told. What we hold stays (version 95)
::
++  serve-leave
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  host=(unit @p)  (slaw %p (gs:orr jon 'host'))
  ?~  host  (send-err eyre-id 400 'host: expected an @p')
  =/  id=@t  (gs:orr jon 'id')
  =/  key=@t  (share-key:orr u.host id)
  ;<  rm=(map @t json)  bind:m  (read-map (rf 1 / %'ship-remotes.json'))
  =/  rem=(unit json)  (~(get by rm) key)
  ?~  rem  (send-err eyre-id 404 'not following that body')
  =/  peer-base=path  (fall (mole |.((stab (gs:orr u.rem 'base')))) orrery-instance)
  ;<  ~  bind:m  (over:io (rf 1 / %'ship-remotes.json') [[/ %json] [%o (~(del by rm) key)]])
  ::  as does a wider offer kept since, as in +serve-sphere-leave
  ;<  so=(map @t json)  bind:m  (read-map (rf 1 / %'share-offers.json'))
  ;<  ~  bind:m  (over:io (rf 1 / %'share-offers.json') [[/ %json] [%o (~(del by so) key)]])
  ;<  told=?  bind:m
    (remote-poke-wait u.host [%& peer-base %'shares.sig'] (pairs:enjs:format ~[['action' s+'leave'] ['id' s+id]]))
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['told' b+told]]))
::  +serve-assign: who does a proposed action, {"assignee": "person/x"},
::  or no one in particular, {"assignee": ""}; a revision through the
::  writer (version 95)
::
++  serve-assign
  |=  [eyre-id=@ta id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  got=(each action:orr [code=@ud msg=@t])  bind:m  (scoped-action id act)
  ?:  ?=(%| -.got)  (send-err eyre-id code.p.got msg.p.got)
  =/  a=action:orr  p.got
  ?.  =(%proposed status.a)  (send-err eyre-id 409 'only a proposed action is assigned')
  =/  who=@t  (gs:orr jon 'assignee')
  =/  wpk  (parse-bid:orr who)
  ?:  &(!=('' who) |(?=(~ wpk) !=(%person kind.u.wpk)))
    (send-err eyre-id 400 'assignee: a person id, or empty')
  ;<  missing=(unit bid:orr)  bind:m  (first-missing 1 ?:(=('' who) ~ ~[who]))
  ?^  missing  (send-err eyre-id 400 'assignee: no such body')
  =/  pay=json  ?:(?=([%o *] payload.a) payload.a [%o ~])
  =/  next=json
    ?:  =('' who)  (del-key:orr pay 'assignee')
    (set-key:orr pay 'assignee' (pairs:enjs:format ~[['ref' s+who]]))
  =/  op=json  (revise-action-op:orr id title.a next ~(tap in about.a) due.a by.act)
  %^  write-then  eyre-id  op
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['id' s+id] ['assignee' s+who]]))
::  +serve-mark: an open action marked high or not, {"priority": "high"}
::  or {"priority": ""}, or its nags held for a while, {"minutes": 60},
::  where 0 ends a snooze (version 110); the owner, or a key that writes
::  and whose scope holds the kind
::
++  serve-mark
  |=  [eyre-id=@ta id=@ta jon=json act=actor snooze=?]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  got=(each action:orr [code=@ud msg=@t])  bind:m  (scoped-action id act)
  ?:  ?=(%| -.got)  (send-err eyre-id code.p.got msg.p.got)
  ?.  ?=(?(%proposed %approved) status.p.got)  (send-err eyre-id 409 'only an open action is marked')
  =/  pri=@t  (gs:orr jon 'priority')
  ?:  &(!snooze !=('' pri) !=('high' pri))  (send-err eyre-id 400 'priority: "high", or "" for none')
  =/  mins=@ud  (fall (gn:orr jon 'minutes') 10.081)
  ?:  &(snooze (gth mins 10.080))  (send-err eyre-id 400 'minutes: 0 to 10080')
  ;<  now=@da  bind:m  get-time:io
  =/  field=[@t json]
    ?.  snooze  ['priority' s+pri]
    ['snooze_until' s+?:(=(0 mins) '' (en-iso:orr (add now (mul ~m1 mins))))]
  =/  op=json
    (pairs:enjs:format ~[['op' s+'mark-action'] ['id' s+id] field ['by' s+by.act]])
  %^  write-then  eyre-id  op
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['id' s+id] field]))
::  +serve-due: an open action's due moved in place (version 130):
::  {"due": "<iso>"}, {"due": "2026-10-30"} for a day with no time, or
::  {"due": null} for none. A task's todo follows at the mirror's next
::  pass (+due-ops). Unlike a move from a conversation, the action keeps
::  its id. The owner, or a key that writes and whose scope holds the
::  kind
::
++  serve-due
  |=  [eyre-id=@ta id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  got=(each action:orr [code=@ud msg=@t])  bind:m  (scoped-action id act)
  ?:  ?=(%| -.got)  (send-err eyre-id code.p.got msg.p.got)
  ?.  ?=(?(%proposed %approved %claimed) status.p.got)  (send-err eyre-id 409 'only an open action is moved')
  ?.  (has-key:orr jon 'due')  (send-err eyre-id 400 'due: required, null for none')
  =/  due=(each (unit @da) @t)  (due-input:orr (gj:orr jon 'due'))
  ?:  ?=(%| -.due)  (send-err eyre-id 400 p.due)
  =/  ms  |=(d=(unit @da) ^-(json ?~(d ~ (numb:enjs:format (ms-of:orr u.d)))))
  ::  a task the mirror has not marked yet (filed before 130) is marked
  ::  with the due its todo has, the old one, so the move is the ship's
  ::  and the todo follows it, not the other way round
  =/  mark=(list [@t json])
    ?:  |(!=(%task kind.p.got) (has-key:orr payload.p.got 'todo_due_ms'))  ~
    ~[['todo_due_ms' (ms due.p.got)]]
  =/  op=json
    %-  pairs:enjs:format
    %+  weld  mark
    ^-  (list [@t json])
    :~  ['op' s+'mark-action']
        ['id' s+id]
        ['due_ms' (ms p.due)]
        ['by' s+by.act]
    ==
  %^  write-then  eyre-id  op
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['id' s+id] ['due' ?~(p.due ~ s+(en-iso:orr u.p.due))]]))
::  +take-feed-moved: a ship we follow wrote to its feed: read it now.
::  Only a ship we follow wakes the follower, and nothing is taken from
::  what it sent
::
++  take-feed-moved
  |=  src=@p
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  fl=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-follows.json'))
  ?.  (lien ~(val by fl) |=(r=json =((scot %p src) (gs:orr r 'host'))))  (pure:m ~)
  ;<  ~  bind:m  (nudge 0 %'sync.sig')
  (pure:m ~)
::  +serve-sphere-share: share a sphere with a ship: {"sphere", "ship",
::  "mode": "read" or "edit"}. The ship may read the sphere's feed, and
::  is offered it
::
++  serve-sphere-share
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  sphere=@t  (gs:orr jon 'sphere')
  =/  pk  (parse-bid:orr sphere)
  ?.  &(?=(^ pk) =(%sphere kind.u.pk))  (send-err eyre-id 400 'sphere: expected sphere/<slug>')
  =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
  ?~  shp  (send-err eyre-id 400 'ship: expected an @p')
  ;<  our=@p  bind:m  get-our:io
  ?:  =(u.shp our)  (send-err eyre-id 400 'ship: that is this ship')
  ;<  cur=view:nexus  bind:m  (peek:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body) ~)
  ?.  ?=([%file *] cur)  (send-err eyre-id 404 'no such sphere')
  =/  b=(unit body:orr)  (read-body:orr (sang-noun:tarball sang.cur))
  ?~  b  (send-err eyre-id 500 'unreadable body')
  =/  mode=@t  ?:(=('edit' (gs:orr jon 'mode')) 'edit' 'read')
  ;<  base=(unit path)  bind:m  self-base
  ?~  base  (send-err eyre-id 500 'cannot find where this app is installed')
  ;<  sh=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-shares.json'))
  =/  mine=(map @t json)  =/(j (~(get by sh) sphere) ?:(?=([~ %o *] j) p.u.j ~))
  =.  mine  (~(put by mine) (scot %p u.shp) s+mode)
  ::  the feed's directory exists before any group is granted it: the
  ::  record is what /groups.sig lays the group from
  ;<  ~  bind:m  (ensure-dirs 1 / `(list @ta)`~[%feeds slug.u.pk])
  ;<  ~  bind:m  (over:io (rf 1 / %'sphere-shares.json') [[/ %json] [%o (~(put by sh) sphere [%o mine])]])
  ;<  ~  bind:m  (forget-answer 1 sphere u.shp)
  ;<  told=?  bind:m
    %^  remote-poke-wait  u.shp  [%& orrery-instance %'shares.sig']
    %-  pairs:enjs:format
    :~  ['action' s+'sphere-offer']  ['sphere' s+sphere]  ['name' s+name.u.b]
        ['mode' s+mode]  ['base' s+(spat u.base)]
    ==
  ;<  ~  bind:m  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['notified' b+told]]))
  ;<  ~  bind:m  (nudge 1 %'feed.sig')
  (pure:m ~)
::  +serve-sphere-unshare: stop sharing a sphere with a ship: it can no
::  longer read the feed, is told, and we stop reading its own
::
++  serve-sphere-unshare
  |=  [eyre-id=@ta kind=@ta slug=@ta ship=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  sphere=@t  (rap 3 kind '/' slug ~)
  =/  shp=(unit @p)  (slaw %p ship)
  ?~  shp  (send-err eyre-id 400 'ship: expected an @p')
  ;<  sh=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-shares.json'))
  =/  mine=(map @t json)  =/(j (~(get by sh) sphere) ?:(?=([~ %o *] j) p.u.j ~))
  ?.  (~(has by mine) ship)  (send-err eyre-id 404 'not shared with that ship')
  =.  mine  (~(del by mine) ship)
  ;<  ~  bind:m  (over:io (rf 1 / %'sphere-shares.json') [[/ %json] [%o ?~(mine (~(del by sh) sphere) (~(put by sh) sphere [%o mine]))]])
  ;<  fl=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-follows.json'))
  =/  kept=(map @t json)
    %-  ~(gas by *(map @t json))
    %+  skip  ~(tap by fl)
    ::  only what they send back into it: our own follow of a sphere of
    ::  theirs, when this is one, is ended by leaving it
    |=([k=@t r=json] &(=(ship (gs:orr r 'host')) =(sphere (gs:orr r 'local')) =('host' (gs:orr r 'role'))))
  ;<  ~  bind:m  (over:io (rf 1 / %'sphere-follows.json') [[/ %json] [%o kept]])
  ;<  ~  bind:m  (forget-answer 1 sphere u.shp)
  ;<  told=?  bind:m
    (remote-poke-wait u.shp [%& orrery-instance %'shares.sig'] (pairs:enjs:format ~[['action' s+'sphere-revoke'] ['sphere' s+sphere]]))
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['told' b+told]]))
::  +end-twins: retract every live twin of a ship's sphere
::
++  end-twins
  |=  [all=(list loaded:orr) host=@p sphere=@t why=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  stale=(list json)
    %-  zing
    %+  turn  all
    |=  l=loaded:orr
    %+  murn  rows.l
    |=  r=row:orr
    ?.  ?&  =('twin' attr.obs.r)  !retracted.obs.r
            =((scot %p host) (gs:orr value.obs.r 'ship'))  =(sphere (gs:orr value.obs.r 'id'))
        ==
      ~
    `(pairs:enjs:format ~[['op' s+'retract'] ['id' s+id.r] ['note' s+why] ['by' s+'share']])
  |-  ^-  form:m
  ?~  stale  (pure:m ~)
  ;<  ~  bind:m  (poke-writer 1 i.stale)
  $(stale t.stale)
::  +serve-sphere-accept: an offered sphere becomes ours to follow: it
::  lands on a new sphere body of ours, never one we hold, so the host
::  cannot pick which of ours its feed files into or, in edit mode, which
::  of ours goes back to it (security audit). The twin is written, any
::  older twin of the host's sphere retracted so the feed files into the
::  new one, and in edit mode our own rows on it go back through a feed
::  of ours the host is told of
::
++  serve-sphere-accept
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  host=(unit @p)  (slaw %p (gs:orr jon 'host'))
  ?~  host  (send-err eyre-id 400 'host: expected an @p')
  =/  sphere=@t  (gs:orr jon 'sphere')
  =/  key=@t  (rap 3 (scot %p u.host) '|' sphere ~)
  ;<  offers=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-offers.json'))
  =/  offer=(unit json)  (~(get by offers) key)
  ?~  offer  (send-err eyre-id 404 'no such offer')
  ;<  now=@da  bind:m  get-time:io
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  =/  spk  (parse-bid:orr sphere)
  ?.  &(?=(^ spk) =(%sphere kind.u.spk))  (send-err eyre-id 400 'sphere: bad')
  ;<  eny=@uvJ  bind:m  get-entropy:io
  =/  local=bid:orr
    (rap 3 'sphere/' (end [3 (sub max-slug:orr 5)] slug.u.spk) '-' (crip ((x-co:co 4) (end [3 2] eny))) ~)
  =/  lpk  (parse-bid:orr local)
  ?.  &(?=(^ lpk) ?=(~ (loaded-of:orr all local)))  (send-err eyre-id 409 'the new sphere id is taken; accept again')
  ;<  ~  bind:m  (end-twins all u.host sphere 'the sphere was accepted again')
  ;<  ~  bind:m
    %+  poke-writer  1
    %-  pairs:enjs:format
    :~  ['op' s+'upsert-body']
        ['body' (pairs:enjs:format ~[['id' s+local] ['name' s+(gs:orr u.offer 'name')]])]
    ==
  ;<  ~  bind:m
    %+  poke-writer  1
    (pairs:enjs:format ~[['op' s+'observe'] ['bodies' [%a ~]] ['observations' a+~[(twin-row:orr local u.host sphere now)]]])
  =/  mode=@t  (gs:orr u.offer 'mode')
  =/  peer-base=path  (fall (mole |.((stab (gs:orr u.offer 'base')))) orrery-instance)
  ;<  fl=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-follows.json'))
  =/  row=json
    %-  pairs:enjs:format
    :~  ['host' s+(scot %p u.host)]  ['sphere' s+sphere]  ['local' s+local]  ['base' s+(gs:orr u.offer 'base')]
        ['mode' s+mode]  ['role' s+'peer']  ['seq' (numb:enjs:format 0)]  ['last' s+'']  ['error' s+'']
        ['since' (en-time:orr now)]
    ==
  ;<  ~  bind:m  (over:io (rf 1 / %'sphere-follows.json') [[/ %json] [%o (~(put by fl) key row)]])
  ;<  ~  bind:m  (over:io (rf 1 / %'sphere-offers.json') [[/ %json] [%o (~(del by offers) key)]])
  ::  a read-only offer is told it was accepted (an edit one is told by
  ::  the accept below); the host keeps it and says Accepted
  ;<  ~  bind:m
    ?:  =('edit' mode)  (pure:(fiber:fiber:nexus ,~) ~)
    %^  tell-later  1  u.host
    :-  peer-base
    (en-offer-answer:orr 'sphere' sphere & '' &)
  ;<  told=?  bind:m
    ?.  =('edit' mode)  (pure:(fiber:fiber:nexus ,?) |)
    ;<  base=(unit path)  bind:(fiber:fiber:nexus ,?)  self-base
    ?~  base  (pure:(fiber:fiber:nexus ,?) |)
    ;<  sh=(map @t json)  bind:(fiber:fiber:nexus ,?)  (read-map (rf 1 / %'sphere-shares.json'))
    =/  mine=(map @t json)  =/(j (~(get by sh) local) ?:(?=([~ %o *] j) p.u.j ~))
    =.  mine  (~(put by mine) (scot %p u.host) s+'edit')
    ;<  ~  bind:(fiber:fiber:nexus ,?)  (ensure-dirs 1 / `(list @ta)`~[%feeds slug.u.lpk])
    ;<  ~  bind:(fiber:fiber:nexus ,?)  (over:io (rf 1 / %'sphere-shares.json') [[/ %json] [%o (~(put by sh) local [%o mine])]])
    %^  remote-poke-wait  u.host  [%& peer-base %'shares.sig']
    %-  pairs:enjs:format
    :~  ['action' s+'sphere-accept']  ['sphere' s+sphere]  ['feed' s+local]  ['base' s+(spat u.base)]  ==
  ;<  ~  bind:m  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['local' s+local] ['told' b+told]]))
  ;<  ~  bind:m  (nudge 1 %'sync.sig')
  ;<  ~  bind:m  (nudge 1 %'feed.sig')
  (pure:m ~)
::  +serve-private: a row the owner keeps to themselves, or no longer:
::  {"id", "private"}. A private row never enters a sphere's feed
::
++  serve-private
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  ?:  |(=('' id) (gth (met 3 id) 100))  (send-err eyre-id 400 'id: a row id is required')
  ;<  cur=json  bind:m  (read-json (rf 1 / %'private.json'))
  =/  have=(list @t)  (skip (strings:orr ?:(?=([%a *] cur) p.cur ~)) |=(t=@t =(t id)))
  =/  next=(list @t)  ?:(?=([%b %.n] (gj:orr jon 'private')) have [id have])
  ;<  ~  bind:m  (over:io (rf 1 / %'private.json') [[/ %json] a+(turn next |=(t=@t `json`s+t))])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['private' b+(lien next |=(t=@t =(t id)))]]))
::  +settle-feed: wait until the beacon has been still for twenty
::  seconds, two minutes at most, or a poke comes
::
++  settle-feed
  |=  start=@da
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  |-
  ;<  in=gen-in  bind:m  (take-gen-in /feed)
  ?.  ?=(%news -.in)  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ?:  (gte now (add start ~m2))  (pure:m ~)
  ;<  ~  bind:m  (cancel-timer:io /feed-settle)
  ;<  ~  bind:m  (set-timer:io /feed-settle (add now ~s20))
  $
::  +feed-pass: every shared sphere's new rows and corrections into its
::  feed. Answers whether a sphere had more than one pass takes.
::
++  feed-pass
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  shared=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-shares.json'))
  =/  spheres=(list [s=@t ships=(list @p)])
    %+  murn  ~(tap by shared)
    |=  [s=@t v=json]
    ^-  (unit [@t (list @p)])
    =/  ships=(list @p)  ?.(?=([%o *] v) ~ (murn ~(tap in ~(key by p.v)) |=(k=@t (slaw %p k))))
    ?~(ships ~ `[s ships])
  ?~  spheres  (pure:m |)
  ;<  now=@da  bind:m  get-time:io
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  ;<  pv=json  bind:m  (read-json (rf 0 / %'private.json'))
  ;<  cs=json  bind:m  (read-json (rf 0 / %'corrections.json'))
  =/  hide=(set @t)  (sensitive-of:orr policy)
  =/  private=(set @t)  (silt (strings:orr ?:(?=([%a *] pv) p.pv ~)))
  =/  corr=(list correction:orr)  (de-corrections:orr cs)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  ::  a fresh ? is %.y: the flag starts no, or the fiber runs its pass
  ::  again and again inside one event (the hang of 2026-10-08)
  =/  more=?  |
  =/  todo=(list [s=@t ships=(list @p)])  spheres
  |-
  ?~  todo  (pure:m more)
  ;<  m1=?  bind:m  (feed-one s.i.todo ships.i.todo all acts now hide private corr)
  $(todo t.todo, more |(more m1))
::  +feed-one: one sphere: its due rows and corrections as entries, a
::  thousand at most, appended to its pages; the head moved, the state
::  kept, and the ships that read it woken
::
++  feed-one
  |=  $:  sphere=@t  ships=(list @p)  all=(list loaded:orr)  acts=(list [id=@ta a=action:orr])
          now=@da  hide=(set @t)  private=(set @t)  corr=(list correction:orr)
      ==
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  pk  (parse-bid:orr sphere)
  ?~  pk  (pure:m |)
  ;<  st=json  bind:m  (read-json (rf 0 / %'feed-state.json'))
  =/  mine=json  (gj:orr st sphere)
  =/  seq=@ud  (fall (gn:orr mine 'seq') 0)
  =/  fed=(map @t ?)  (de-fed:orr (gj:orr mine 'fed'))
  =/  done=(set @t)  (silt (strings:orr (ga:orr mine 'corrected')))
  =/  fed-acts=(map @t @t)  =/(j (gj:orr mine 'acts') ?.(?=([%o *] j) ~ (~(run by p.j) |=(v=json ?:(?=([%s *] v) p.v '')))))
  =/  members=(set bid:orr)  (sphere-members:orr all sphere now)
  ::  rows and corrections go out only for the members +feed-sent keeps
  =/  sent=(set bid:orr)  (feed-sent:orr all sphere members)
  =/  due=(list [l=loaded:orr r=row:orr])
    %-  zing
    %+  turn  (skim all |=(l=loaded:orr (~(has in sent) id.l)))
    |=  l=loaded:orr
    (turn (feed-due:orr (feed-rows:orr l sphere hide private) fed) |=(r=row:orr [l r]))
  =/  cuts=(list correction:orr)  (feed-corrections:orr corr sent done hide)
  ::  the roster of members, which a reader matches its own bodies to
  ::  before it reads a row (version 91): there from the first pass
  ;<  rostered=?  bind:m  (peek-exists:io (rf 0 /feeds/[slug.u.pk] %'roster.json'))
  =/  roster=json
    a+(turn (skim all |=(l=loaded:orr (~(has in members) id.l))) |=(l=loaded:orr (en-roster-row:orr l now)))
  ;<  ~  bind:m
    ?:  &(rostered =(~ due))  (pure:(fiber:fiber:nexus ,~) ~)
    ;<  ~  bind:(fiber:fiber:nexus ,~)  (ensure-dirs 0 / `(list @ta)`~[%feeds slug.u.pk])
    (over:io (rf 0 /feeds/[slug.u.pk] %'roster.json') [[/ %json] roster])
  ::  the head too, before there is anything to say: a reader that finds
  ::  none tells its owner this ship is down or shares the sphere no more
  ;<  headed=?  bind:m  (peek-exists:io (rf 0 /feeds/[slug.u.pk] %'head.json'))
  ;<  ~  bind:m
    ?:  headed  (pure:(fiber:fiber:nexus ,~) ~)
    (over:io (rf 0 /feeds/[slug.u.pk] %'head.json') [[/ %json] (pairs:enjs:format ~[['seq' (numb:enjs:format seq)]])])
  ::  the actions about the sphere's bodies, whose status moved (version 92)
  ::  an action crossed from another ship still goes back about every
  ::  member, so its end reaches the ship that sent it
  =/  moved=(list [id=@ta a=action:orr])
    %+  weld  (feed-acts:orr acts sent fed-acts hide)
    %+  skim  (feed-acts:orr acts members fed-acts hide)
    |=  [id=@ta a=action:orr]
    &(?=(^ (act-twin:orr a)) !(levy ~(tap in about.a) |=(b=bid:orr (~(has in sent) b))))
  ?:  &(=(~ due) =(~ cuts) =(~ moved))  (pure:m |)
  ::  ponytail: a thousand entries a pass and the fed map rewritten whole;
  ::  a ship whose first fill is tens of thousands wants a lighter state
  =/  take=(list [l=loaded:orr r=row:orr])  (scag 1.000 due)
  =/  es=(list json)
    =|  i=@ud
    =|  acc=(list json)
    |-  ^-  (list json)
    ?~  take  (flop acc)
    =/  e=json  (en-feed-row:orr :(add seq i 1) l.i.take r.i.take (body-twins:orr l.i.take now))
    $(take t.take, i +(i), acc [e acc])
  =/  n0=@ud  (add seq (lent es))
  =/  ces=(list json)
    =|  i=@ud
    =|  acc=(list json)
    =/  cl=(list correction:orr)  cuts
    |-  ^-  (list json)
    ?~  cl  (flop acc)
    =/  as=json  (fall (bind (loaded-of:orr all subject.i.cl) |=(l=loaded:orr (body-twins:orr l now))) [%o ~])
    $(cl t.cl, i +(i), acc [(en-feed-correct:orr :(add n0 i 1) i.cl as) acc])
  =/  n1=@ud  (add n0 (lent ces))
  =/  aes=(list json)
    =|  i=@ud
    =|  acc=(list json)
    =/  ml=(list [id=@ta a=action:orr])  moved
    |-  ^-  (list json)
    ?~  ml  (flop acc)
    $(ml t.ml, i +(i), acc [(en-feed-act:orr :(add n1 i 1) id.i.ml a.i.ml (assignee-ship:orr all ships a.i.ml)) acc])
  =/  last=@ud  (add n1 (lent aes))
  ;<  ~  bind:m  (ensure-dirs 0 / `(list @ta)`~[%feeds slug.u.pk])
  ;<  ~  bind:m  (append-pages slug.u.pk :(weld es ces aes))
  ;<  ~  bind:m  (over:io (rf 0 /feeds/[slug.u.pk] %'head.json') [[/ %json] (pairs:enjs:format ~[['seq' (numb:enjs:format last)]])])
  =/  fed2=(map @t ?)  (roll (scag 1.000 due) |=([[l=loaded:orr r=row:orr] f=_fed] (~(put by f) id.r retracted.obs.r)))
  =/  done2=(set @t)  (~(gas in done) (turn cuts correction-key:orr))
  =/  acts2=(map @t @t)  (roll moved |=([[id=@ta a=action:orr] f=_fed-acts] (~(put by f) id status.a)))
  =/  next=json
    %-  pairs:enjs:format
    :~  ['seq' (numb:enjs:format last)]  ['fed' (en-fed:orr fed2)]
        ['corrected' a+(turn ~(tap in done2) |=(k=@t `json`s+k))]
        ['acts' [%o (~(run by acts2) |=(s=@t `json`s+s))]]
    ==
  ;<  ~  bind:m  (over:io (rf 0 / %'feed-state.json') [[/ %json] (set-key:orr ?:(?=([%o *] st) st [%o ~]) sphere next)])
  ;<  ~  bind:m  (wake-readers ships sphere last)
  (pure:m (gth (lent due) 1.000))
::  +append-pages: entries onto the pages they belong to
::
++  append-pages
  |=  [slug=@ta es=(list json)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  es  (pure:m ~)
  =/  pg=@ta  (feed-page:orr (fall (gn:orr i.es 'seq') 0))
  =/  on  |=(e=json =(pg (feed-page:orr (fall (gn:orr e 'seq') 0))))
  ;<  cur=json  bind:m  (read-json (rf 0 /feeds/[slug] pg))
  =/  old=(list json)  ?:(?=([%a *] cur) p.cur ~)
  ;<  ~  bind:m  (over:io (rf 0 /feeds/[slug] pg) [[/ %json] a+(weld old (skim `(list json)`es on))])
  $(es (skip `(list json)`es on))
::  +wake-readers: each ship that reads a sphere's feed hears it moved
::
++  wake-readers
  |=  [ships=(list @p) sphere=@t seq=@ud]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  ships  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  =/  body=json
    (pairs:enjs:format ~[['action' s+'feed-moved'] ['sphere' s+sphere] ['seq' (numb:enjs:format seq)]])
  ;<  *  bind:m
    %-  remote-pokes-wait
    %+  turn  ships
    |=  s=@p
    ^-  remote-poke
    [s [%& orrery-instance %'shares.sig'] /feed-wake/(scot %p s)/(scot %ud (ms-of:orr now)) body]
  (pure:m ~)
::  +sphere-follow-pass: every sphere we follow, read from where we left off
::
++  sphere-follow-pass
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  fl=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-follows.json'))
  =/  keys=(list @t)  ~(tap in ~(key by fl))
  |-
  ?~  keys  (pure:m ~)
  ;<  ~  bind:m  (follow-one i.keys)
  $(keys t.keys)
::  +follow-one: one followed sphere, a page at a time to its head, the
::  place kept after each page so a long first fill picks up where it
::  stopped. A peer that edits a sphere of ours is read only while we
::  still share the sphere with it in edit mode.
::
++  follow-one
  |=  key=@t
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  budget=@ud  20
  ::  what this run has brought so far, for each mark to say
  =|  sum=[facts=@ud corrections=@ud tasks=@ud]
  |-
  ;<  fl=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-follows.json'))
  =/  row=(unit json)  (~(get by fl) key)
  ?~  row  (pure:m ~)
  =/  host=(unit @p)  (slaw %p (gs:orr u.row 'host'))
  =/  pk  (parse-bid:orr (gs:orr u.row 'sphere'))
  =/  local=@t  (gs:orr u.row 'local')
  ?:  |(?=(~ host) ?=(~ pk) ?=(~ (parse-bid:orr local)))  (pure:m ~)
  =/  base=path  (fall (mole |.((stab (gs:orr u.row 'base')))) orrery-instance)
  =/  seq=@ud  (fall (gn:orr u.row 'seq') 0)
  =/  got=(unit [facts=@ud corrections=@ud tasks=@ud])
    ?:(=(0 :(add facts.sum corrections.sum tasks.sum)) ~ `sum)
  ;<  sh=json  bind:m  (read-json (rf 0 / %'sphere-shares.json'))
  ?:  &(=('host' (gs:orr u.row 'role')) !=('edit' (gs:orr (gj:orr sh local) (scot %p u.host))))
    (follow-mark key seq 'not shared in edit mode any more' got)
  =/  dir=path  (weld base /feeds/[slug.u.pk])
  ::  the other ship's members matched to ours before any row is read,
  ::  so a body both hold is not made twice (version 91)
  ?.  ?=([%b %.y] (gj:orr u.row 'matched'))
    ;<  ros=(unit json)  bind:m  (remote-json u.host dir %'roster.json')
    ?~  ros  (follow-mark key seq 'the roster could not be read; matching waits' got)
    ;<  ok=?  bind:m  (pair-start key u.host [(gs:orr u.row 'sphere') local] u.ros)
    ?.  ok  (follow-mark key seq 'the matched twins were not written in time; matching runs again' got)
    $
  =/  waiting=@ud  (lent (ga:orr u.row 'pending'))
  ?:  (gth waiting 0)
    (follow-mark key seq (rap 3 (crip (a-co:co waiting)) ' matches wait for the owner' ~) got)
  ;<  head=(unit json)  bind:m  (remote-json u.host dir %'head.json')
  ?~  head  (follow-mark key seq 'the feed could not be read (the ship is down, or no longer shares it)' got)
  =/  top=@ud  (fall (gn:orr u.head 'seq') 0)
  ?:  (lte top seq)  (follow-mark key seq '' got)
  ?:  =(0 budget)
    ;<  ~  bind:m  (nudge 0 %'sync.sig')
    (pure:m ~)
  ;<  page=(unit json)  bind:m  (remote-json u.host dir (feed-page:orr +(seq)))
  ?~  page  (follow-mark key seq 'a page of the feed could not be read' got)
  =/  es=(list json)
    (skim ?:(?=([%a *] u.page) p.u.page ~) |=(e=json (gth (fall (gn:orr e 'seq') 0) seq)))
  ?~  es  (follow-mark key seq 'the feed is missing entries' got)
  ;<  done=?  bind:m  (apply-entries u.host local es)
  ?.  done  (follow-mark key seq 'the bodies a page names were not made in time; it is read again' got)
  =/  c=[facts=@ud corrections=@ud tasks=@ud]  (count-entries:orr es)
  =.  sum  [(add facts.sum facts.c) (add corrections.sum corrections.c) (add tasks.sum tasks.c)]
  ;<  ~  bind:m  (follow-mark key (roll (turn `(list json)`es |=(e=json (fall (gn:orr e 'seq') 0))) max) '' ?:(=(0 :(add facts.sum corrections.sum tasks.sum)) ~ `sum))
  $(budget (dec budget), sum sum)
::  +pair-start: another ship's roster matched to this ship's bodies:
::  the sure matches made twins, waited for until written; the matches by
::  name kept on the follow row for the owner (version 91)
::
++  pair-start
  |=  [key=@t src=@p sphere=[there=bid:orr here=bid:orr] ros=json]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  our=@p  bind:m  get-our:io
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ::  the sphere itself was paired by the accept, whose twin may not be
  ::  written yet: it is never a match to ask about
  =/  rr=(list roster-row:orr)  (skip (de-roster:orr ros) |=(r=roster-row:orr =(id.r there.sphere)))
  ::  what this ship gave that ship: the bodies shared with it alone, and
  ::  the members of each sphere shared with it. Its word for one of
  ::  these is sure; for any other body it waits for the owner
  ;<  shares=(map @t json)  bind:m  (read-map (rf 0 / %'shares.json'))
  ;<  sh=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-shares.json'))
  =/  names  |=(j=json &(?=([%o *] j) (~(has by p.j) (scot %p src))))
  =/  vouched=(set bid:orr)
    %-  ~(gas in (silt (murn ~(tap by shares) |=([i=@t j=json] ?.((names j) ~ `i)))))
    %-  zing
    %+  murn  ~(tap by sh)
    |=  [s=@t j=json]
    ?.  (names j)  ~
    `~(tap in (sphere-members:orr all s now))
  =/  found=(list [there=bid:orr here=bid:orr why=@t sure=?])  (match-roster:orr rr all src our now vouched)
  =/  sure  [[there.sphere here.sphere] (turn (skim found |=([* * * s=?] s)) |=([t=bid:orr h=bid:orr * *] [t h]))]
  =/  ask  (skip found |=([* * * s=?] s))
  =/  have  (twin-index:orr all now)
  =/  fresh  (skip `(list [bid:orr bid:orr])`sure |=([t=bid:orr h=bid:orr] =(`h (~(get by have) [src t]))))
  ;<  ~  bind:m
    ?~  fresh  (pure:(fiber:fiber:nexus ,~) ~)
    %+  poke-writer  0
    %-  pairs:enjs:format
    :~  ['op' s+'observe']  ['bodies' [%a ~]]
        ['observations' a+(turn fresh |=([t=bid:orr h=bid:orr] (twin-row:orr h src t now)))]
    ==
  ;<  ok=?  bind:m  (await-twins 0 src sure)
  ?.  ok  (pure:m |)
  =/  name-of  |=(b=bid:orr (fall (bind (loaded-of:orr all b) |=(l=loaded:orr name.body.l)) b))
  =/  there-name  |=(t=bid:orr =/(h (skim rr |=(r=roster-row:orr =(id.r t))) ?~(h t name.i.h)))
  =/  pending=json
    :-  %a
    %+  turn  ask
    |=  [t=bid:orr h=bid:orr why=@t *]
    %-  pairs:enjs:format
    :~  ['there' s+t]  ['there_name' s+(there-name t)]  ['here' s+h]  ['here_name' s+(name-of h)]  ['why' s+why]  ==
  ;<  fl=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-follows.json'))
  =/  row=(unit json)  (~(get by fl) key)
  ?.  ?=([~ %o *] row)  (pure:m &)
  =/  next=json  [%o (~(gas by p.u.row) ~[['matched' b+&] ['pending' pending] ['paired' (numb:enjs:format (lent sure))]])]
  ;<  ~  bind:m  (over:io (rf 0 / %'sphere-follows.json') [[/ %json] [%o (~(put by fl) key next)]])
  (pure:m &)
::  +await-twins: wait, twenty seconds at most, until each pair is a twin
::  here: the writer took the poke, which is not having written it
::
++  await-twins
  |=  [up=@ud src=@p pairs=(list [there=bid:orr here=bid:orr])]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ?~  pairs  (pure:m &)
  =/  tries=@ud  20
  |-
  ;<  now=@da  bind:m  get-time:io
  ;<  all=(list loaded:orr)  bind:m  (load-bodies up)
  =/  tw  (twin-index:orr all now)
  ?:  (levy `(list [bid:orr bid:orr])`pairs |=([t=bid:orr h=bid:orr] =(`h (~(get by tw) [src t]))))  (pure:m &)
  ?:  =(0 tries)  (pure:m |)
  ;<  ~  bind:m  (wait:io (add now ~s1))
  $(tries (dec tries))
::  +serve-pairing: the matches by name waiting for the owner, on every
::  sphere followed (version 91)
::
++  serve-pairing
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  fl=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-follows.json'))
  %^  send-json  eyre-id  200
  :-  %a
  %-  zing
  %+  turn  ~(tap by fl)
  |=  [key=@t r=json]
  %+  turn  (ga:orr r 'pending')
  |=  p=json
  (set-key:orr (set-key:orr (set-key:orr p 'key' s+key) 'host' s+(gs:orr r 'host')) 'sphere' s+(gs:orr r 'local'))
::  +serve-pair: the owner's word on one match: {"key", "there", "same"}.
::  The same: the twin is written and waited for. Not: the other ship's
::  body will come as a body of its own. The last word lets the follower
::  read the sphere
::
++  serve-pair
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  key=@t  (gs:orr jon 'key')
  =/  there=@t  (gs:orr jon 'there')
  ;<  fl=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-follows.json'))
  =/  row=(unit json)  (~(get by fl) key)
  ?.  ?=([~ %o *] row)  (send-err eyre-id 404 'no such sphere followed')
  =/  pend=(list json)  (ga:orr u.row 'pending')
  =/  hit=(list json)  (skim pend |=(p=json =(there (gs:orr p 'there'))))
  ?~  hit  (send-err eyre-id 404 'no such match waiting')
  =/  src=(unit @p)  (slaw %p (gs:orr u.row 'host'))
  ?~  src  (send-err eyre-id 500 'the follow names no ship')
  =/  same=?  ?=([%b %.y] (gj:orr jon 'same'))
  =/  here=@t  (gs:orr i.hit 'here')
  ;<  now=@da  bind:m  get-time:io
  ;<  ok=?  bind:m
    ?.  same  (pure:(fiber:fiber:nexus ,?) &)
    ;<  ~  bind:(fiber:fiber:nexus ,?)
      %+  poke-writer  1
      (pairs:enjs:format ~[['op' s+'observe'] ['bodies' [%a ~]] ['observations' a+~[(twin-row:orr here u.src there now)]]])
    (await-twins 1 u.src ~[[there here]])
  ?.  ok  (send-err eyre-id 500 'the twin was not written in time; try again')
  ::  read again: the wait above is seconds long, and the sphere may have
  ::  been read or left meanwhile
  ;<  fl=(map @t json)  bind:m  (read-map (rf 1 / %'sphere-follows.json'))
  =/  row=(unit json)  (~(get by fl) key)
  ?.  ?=([~ %o *] row)  (send-err eyre-id 404 'no such sphere followed')
  =/  left=(list json)  (skip (ga:orr u.row 'pending') |=(p=json =(there (gs:orr p 'there'))))
  ;<  ~  bind:m  (over:io (rf 1 / %'sphere-follows.json') [[/ %json] [%o (~(put by fl) key [%o (~(put by p.u.row) 'pending' a+left)])]])
  ;<  ~  bind:m  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['waiting' (numb:enjs:format (lent left))]]))
  ?^  left  (pure:m ~)
  ;<  ~  bind:m  (nudge 1 %'sync.sig')
  (pure:m ~)
::  +remote-json: one JSON grub on another ship, or ~. The one road the
::  follower reads by: a file under the feed's directory grant
::
++  remote-json
  |=  [ship=@p dir=path name=@ta]
  =/  m  (fiber:fiber:nexus ,(unit json))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-remote-wait ship [%& %& dir name])
  ?.  ?=([~ %file *] vw)  (pure:m ~)
  =/  v  (mole |.(!<(json (need-vase:tarball sang.u.vw))))
  ?^  v  (pure:m v)
  (pure:m (mole |.(;;(json (sang-noun:tarball sang.u.vw)))))
::  +follow-mark: a followed sphere's place, last read and error, and
::  when it is set, what the run brought so far
::
++  follow-mark
  |=  [key=@t seq=@ud err=@t got=(unit [facts=@ud corrections=@ud tasks=@ud])]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  fl=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-follows.json'))
  =/  row=(unit json)  (~(get by fl) key)
  ?.  ?=([~ %o *] row)  (pure:m ~)
  =/  next=json  [%o (~(gas by p.u.row) ~[['seq' (numb:enjs:format seq)] ['last' (en-time:orr now)] ['error' s+err]])]
  ::  a read that brought nothing leaves the last one that did
  =?  next  ?=(^ got)  (set-key:orr next 'brought' (en-brought:orr u.got now))
  (over:io (rf 0 / %'sphere-follows.json') [[/ %json] [%o (~(put by fl) key next)]])
::  +apply-entries: a page of another ship's feed, here: each entry's
::  body found (or made, with its twin), refused when it is a body here
::  that is not in the sphere, then its rows carried in as that ship's
::  and its corrections made as that ship's
::
++  apply-entries
  |=  [src=@p sphere=@t es=(list json)]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  our=@p  bind:m  get-our:io
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  ;<  shares=(map @t json)  bind:m  (read-map (rf 0 / %'shares.json'))
  ;<  sh=(map @t json)  bind:m  (read-map (rf 0 / %'sphere-shares.json'))
  =/  names-src  |=(j=json &(?=([%o *] j) (~(has by p.j) (scot %p src))))
  =/  vouched=(set bid:orr)
    %-  ~(gas in (silt (murn ~(tap by shares) |=([i=@t j=json] ?.((names-src j) ~ `i)))))
    %-  zing
    %+  murn  ~(tap by sh)
    |=  [s=@t j=json]
    ?.  (names-src j)  ~
    `~(tap in (sphere-members:orr all s now))
  =/  twins  (twin-index:orr all now)
  =/  ships  (ship-index:orr all)
  =/  held=(set bid:orr)  (silt (turn all |=(l=loaded:orr id.l)))
  =/  in-sphere=(set bid:orr)  (sphere-members:orr all sphere now)
  ::  a body this page files under the sphere is in it for the whole page,
  ::  so its rows after the filing are not refused as the filing's are
  ::  not: a body new here, or one held here and twinned with the sender.
  ::  Filing any other body held here asks the owner (security audit, D1)
  =/  filings=(list [b=bid:orr ok=? r=json])
    %+  murn  es
    |=  e=json
    ^-  (unit [bid:orr ? json])
    ?.  =('row' (gs:orr e 'op'))  ~
    =/  r=json  (translate-carried:orr (gj:orr e 'row') src our twins ships)
    ?.  &(=('sphere' (gs:orr r 'attr')) =(sphere (ref-or-text:orr (gj:orr r 'value'))))  ~
    =/  from=@t  (gs:orr (gj:orr e 'row') 'subject')
    =/  b=bid:orr  (land-subject-safe:orr from (gj:orr e 'as') src our twins ships held vouched)
    ?:  (~(has in in-sphere) b)  ~
    `[b |(!(~(has in held) b) =(`b (~(get by twins) [src from]))) (set-key:orr r 'subject' s+b)]
  =/  joining=(list bid:orr)  (murn filings |=([b=bid:orr ok=? *] ?:(ok `b ~)))
  =/  asks=(list json)
    %+  murn  filings
    |=  [b=bid:orr ok=? r=json]
    ^-  (unit json)
    ?:  ok  ~
    =/  d  (de-obs:orr (receive-obs:orr src r) now (scot %p src))
    ?.  ?=(%& -.d)  ~
    =/  ask=json  (sphere-ask:orr p.d)
    =/  why=@t  (rap 3 (scot %p src) ' filed it under the sphere you share; a body of yours joins it only with your yes' ~)
    `(pairs:enjs:format ~[['op' s+'act'] ['action' (set-key:orr ask 'payload' (set-key:orr (gj:orr ask 'payload') 'why' s+why))]])
  =/  members=(set bid:orr)  (~(gas in in-sphere) joining)
  =/  landed=(list [b=bid:orr from=bid:orr e=json])
    %+  murn  es
    |=  e=json
    ^-  (unit [bid:orr bid:orr json])
    =/  row=?  =('row' (gs:orr e 'op'))
    =/  subj=@t  ?:(row (gs:orr (gj:orr e 'row') 'subject') (gs:orr e 'subject'))
    ?~  (parse-bid:orr subj)  ~
    =/  b=bid:orr  (land-subject-safe:orr subj (gj:orr e 'as') src our twins ships held vouched)
    ?.  (feed-takes:orr b (~(has in held) b) members)  ~
    `[b subj e]
  ::  a body new here is made under the sender's name for it, and every
  ::  body an entry lands on knows its twin
  =/  fresh=(list [b=bid:orr from=bid:orr name=@t])
    %~  tap  in
    %-  silt
    %+  murn  landed
    |=  [b=bid:orr from=bid:orr e=json]
    ^-  (unit [bid:orr bid:orr @t])
    ?:  &((~(has in held) b) =(`b (~(get by twins) [src from])))  ~
    `[b from (landed-name:orr src from (gs:orr e 'name'))]
  ;<  ~  bind:m
    ?:  =(~ fresh)  (pure:(fiber:fiber:nexus ,~) ~)
    %+  poke-writer  0
    %-  pairs:enjs:format
    :~  ['op' s+'observe']
        :-  'bodies'
        :-  %a
        %+  murn  fresh
        |=  [b=bid:orr from=bid:orr name=@t]
        ?:  (~(has in held) b)  ~
        `(pairs:enjs:format ~[['id' s+b] ['name' s+?:(=('' name) b name)]])
        :-  'observations'
        a+(turn fresh |=([b=bid:orr from=bid:orr name=@t] (twin-row:orr b src from now)))
    ==
  ::  the writer took the poke, which is not the same as having made the
  ::  bodies: a row applied to a body not there yet is dropped unseen
  ;<  made=?  bind:m
    (await-bodies 0 (murn fresh |=([b=bid:orr *] ?:((~(has in held) b) ~ `b))))
  ?.  made  (pure:m |)
  ;<  ~  bind:m  ?:(=(~ fresh) (pure:(fiber:fiber:nexus ,~) ~) (writer-sync 0))
  ::  past the wait, so a page read again does not ask twice
  ;<  ~  bind:m  (send-ops asks)
  ;<  bodies=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  idx  [our (twin-index:orr bodies now) (ship-index:orr bodies)]
  =/  blocked-correct=(set @t)
    (~(gas in (~(uni in (sensitive-of:orr policy)) address-attrs:orr)) `(list @t)`~['twin' 'sphere' 'shared-with'])
  =/  subjects=(list bid:orr)  ~(tap in (silt (turn landed |=([b=bid:orr *] b))))
  |-
  ::  the page's actions, once its bodies and rows are in (version 92)
  ?~  subjects
    ::  every change pushed, when the owner widened it (version 93)
    ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
    =/  n=@ud  (lent (skim es |=(e=json =('row' (gs:orr e 'op')))))
    ;<  ~  bind:m
      ?.  &(=('all' (peer-push-of:orr policy)) (gth n 0))  (pure:(fiber:fiber:nexus ,~) ~)
      %^  push-text  (peer-name bodies src)
        (rap 3 'changed ' (crip (a-co:co n)) ?:(=(1 n) ' thing' ' things') ' you share' ~)
      (cat 3 'orrery-peer-' (scot %p src))
    (apply-acts src sphere (skim es |=(e=json =('act' (gs:orr e 'op')))))
  =/  mine=(list [b=bid:orr from=bid:orr e=json])  (skim landed |=([b=bid:orr *] =(b i.subjects)))
  =/  rows=(list json)
    %+  murn  mine
    |=  [b=bid:orr from=bid:orr e=json]
    ?.  =('row' (gs:orr e 'op'))  ~
    `(set-key:orr (gj:orr e 'row') 'subject' s+b)
  ;<  got=[pokes=@ud refused=(list [oid=@t why=@t])]  bind:m  (apply-carried-in 0 src rows idx)
  ;<  ~  bind:m  (note-refusals 'feed' (scot %p src) refused.got)
  ::  a leg that is now the owner's is told at once (version 93)
  ;<  ~  bind:m
    =/  legs=(list json)  (skim (turn rows |=(j=json (translate-carried:orr j src our +<.idx +>.idx))) leg-for-me:orr)
    ?~  legs  (pure:(fiber:fiber:nexus ,~) ~)
    =/  what=@t  (fall (bind (loaded-of:orr bodies i.subjects) |=(l=loaded:orr name.body.l)) i.subjects)
    %^  push-text  (rap 3 (peer-name bodies src) ' says' ~)
      (rap 3 'You ' ?:(=('drop-off' (gs:orr i.legs 'attr')) 'drop off' 'pick up') ' for ' what '.' ~)
    (rap 3 'orrery-leg-' i.subjects ~)
  ;<  ~  bind:m
    =/  cuts=(list json)  (skim (turn mine |=([* * e=json] e)) |=(e=json =('correct' (gs:orr e 'op'))))
    =/  n  (fiber:fiber:nexus ,~)
    |-  ^-  form:n
    ?~  cuts  (pure:n ~)
    =/  ca=@t  (trim-cord:orr (gs:orr i.cuts 'attr'))
    ?:  (~(has in blocked-correct) ca)  $(cuts t.cuts)
    =/  v=@t  (gs:orr i.cuts 'value')
    =/  vt=@t  ?~((parse-bid:orr v) v (translate-ref:orr v src our +<.idx +>.idx))
    ;<  ~  bind:n
      %+  poke-writer  0
      %-  pairs:enjs:format
      :~  ['op' s+'correct']  ['subject' s+i.subjects]  ['attr' s+ca]
          ['value' s+vt]  ['why' s+(gs:orr i.cuts 'why')]  ['by' s+(scot %p src)]
      ==
    $(cuts t.cuts)
  $(subjects t.subjects)
::  +apply-acts: another ship's actions on shared bodies. Its own twin of
::  one of ours brings that one's end here; one of its own is kept in
::  peer-actions.json while open, for the generator and against filing
::  it twice. Assigned to this ship's owner and approved there, it is
::  filed here as a proposal from that ship; one of ours twinned to it
::  takes its end. An end moves an action only where the move is legal,
::  so nothing echoes (version 92). Its twin of one of ours ends ours
::  only when ours went out in this sphere's feed, so a peer cannot end
::  any action here by naming its id (security audit)
::
++  apply-acts
  |=  [src=@p sphere=@t es=(list json)]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ?~  es  (pure:m &)
  ;<  now=@da  bind:m  get-time:io
  ;<  our=@p  bind:m  get-our:io
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  ;<  peer=(map @t json)  bind:m  (read-map (rf 0 / %'peer-actions.json'))
  ;<  st=json  bind:m  (read-json (rf 0 / %'feed-state.json'))
  =/  fed=json  (gj:orr (gj:orr st sphere) 'acts')
  =/  twins  (twin-index:orr all now)
  =/  ships  (ship-index:orr all)
  =/  ended  |=(s=@t (lien `(list @t)`~['done' 'failed' 'dismissed'] |=(x=@t =(x s))))
  =/  todo=(list json)  es
  =|  ops=(list json)
  |-
  ?~  todo
    ;<  ~  bind:m  (over:io (rf 0 / %'peer-actions.json') [[/ %json] [%o peer]])
    ;<  ~  bind:m  (send-ops (flop ops))
    (pure:m &)
  =/  e=json  i.todo
  =/  tid=@t  (gs:orr e 'id')
  =/  status=@t  (gs:orr e 'status')
  =/  pay=json  (gj:orr e 'payload')
  =/  key=@t  (rap 3 (scot %p src) '/' tid ~)
  =/  mine=(unit [ship=@p id=@ta])
    =/  t=json  (gj:orr pay 'twin')
    ?.  =((scot %p our) (gs:orr t 'ship'))  ~
    `[our (gs:orr t 'id')]
  ::  the other ship's twin of one of ours: its end is ours
  ?^  mine
    =/  hit=(list [id=@ta a=action:orr])  (skim acts |=([i=@ta *] =(i id.u.mine)))
    =/  ok=?
      ?~  hit  |
      ?.  &(?=([%o *] fed) (~(has by p.fed) id.u.mine))  |
      &((ended status) (is-open:orr a.i.hit) (transition-ok:orr status.a.i.hit `@tas`status))
    $(todo t.todo, ops ?.(ok ops [(set-action-op:orr id.u.mine status (rap 3 'on ' (scot %p src) ~) (scot %p src)) ops]))
  =/  about=(list @t)  (turn (strings:orr (ga:orr e 'about')) |=(b=@t (translate-ref:orr b src our twins ships)))
  ::  a ship that says whose ship it is for settles it, since the two
  ::  sides file the same person under different ids
  =/  who=@t
    ?:  =((scot %p our) (gs:orr e 'to'))  'person/me'
    =/  r=@t  (gs:orr (gj:orr pay 'assignee') 'ref')
    ?:(=('' r) '' (translate-ref:orr r src our twins ships))
  =.  peer
    ?:  (ended status)  (~(del by peer) key)
    %+  ~(put by peer)  key
    %-  pairs:enjs:format
    :~  ['kind' s+(gs:orr e 'kind')]  ['title' s+(gs:orr e 'title')]  ['status' s+status]
        ['about' a+(turn about |=(b=@t `json`s+b))]  ['ship' s+(scot %p src)]  ['assignee' s+who]
    ==
  ::  ours twinned to it: its end is ours too
  =/  ours=(list [id=@ta a=action:orr])
    (skim acts |=([* a=action:orr] =(`[src tid] (act-twin:orr a))))
  ?^  ours
    =/  ok=?  &((ended status) (is-open:orr a.i.ours) (transition-ok:orr status.a.i.ours `@tas`status))
    $(todo t.todo, ops ?.(ok ops [(set-action-op:orr id.i.ours status (rap 3 'on ' (scot %p src) ~) (scot %p src)) ops]))
  ::  assigned to our owner and approved there: a proposal here, from it
  ?.  &(=('person/me' who) |(=('approved' status) =('claimed' status)))  $(todo t.todo)
  =/  p1=json  (set-key:orr ?:(?=([%o *] pay) pay [%o ~]) 'assignee' (pairs:enjs:format ~[['ref' s+'person/me']]))
  =/  p2=json  (set-key:orr p1 'twin' (pairs:enjs:format ~[['ship' s+(scot %p src)] ['id' s+tid]]))
  =/  act=json
    %-  pairs:enjs:format
    :~  ['kind' s+(gs:orr e 'kind')]  ['title' s+(gs:orr e 'title')]  ['payload' p2]
        ['about' a+(turn about |=(b=@t `json`s+b))]  ['due' (gj:orr e 'due')]  ['by' s+(scot %p src)]
    ==
  $(todo t.todo, ops [(pairs:enjs:format ~[['op' s+'act'] ['action' act]]) ops])
::  +peer-name: the name of the person here carrying a ship, else the ship
::
++  peer-name
  |=  [all=(list loaded:orr) s=@p]
  ^-  @t
  =/  b=(unit bid:orr)  (~(get by (ship-index:orr all)) s)
  ?~  b  (scot %p s)
  (fall (bind (loaded-of:orr all u.b) |=(l=loaded:orr name.body.l)) (scot %p s))
::  +push-text: a notification through /sys/push and trunk, soft, of a
::  title and a line (version 93)
::
++  push-text
  |=  [title=@t text=@t tag=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  eny=@uvJ  bind:m  get-entropy:io
  ;<  err=(unit tang)  bind:m
    %+  poke-soft:io  push-road:io
    [[/ %push-action] `push-action:nexus`[%send [~ ~ ~ [title text ~ `'/apps/orrery' `tag]] eny]]
  ;<  ~  bind:m  (trunk-notice tag title text)
  (note-by 'push' ?=(~ err) ?~(err text 'push refused') 'feed')
::  +send-ops: writer ops, one poke each
::
++  send-ops
  |=  ops=(list json)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  ops  (pure:m ~)
  ;<  ~  bind:m  (poke-writer 0 i.ops)
  $(ops t.ops)
::  +situation-pass: each situation shared alone (version 94). A person
::  on its shared-with with a ship gets it as a body share, edit, with
::  the bodies it names, thin; anyone else an invitation, a message
::  action, filed again when its words (the time, the place, what is
::  needed) change. A day after the situation ends, or once a person's
::  row is taken back, their share is revoked; what each side holds stays.
::
++  situation-pass
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  st=(map @t json)  bind:m  (read-map (rf 0 / %'situation-shares.json'))
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  multi=(set @t)  (multi-of:orr schema)
  ;<  gen-j=json  bind:m  (read-json (rf 0 / %'generator.json'))
  =/  tz=@t  (owner-zone:orr all multi now timezone:(de-config:orr gen-j))
  =/  sits=(list loaded:orr)
    %+  skim  all
    |=  l=loaded:orr
    ?&  =(%situation kind.body.l)
        |((~(has by st) id.l) (lien rows.l |=(r=row:orr =('shared-with' attr.obs.r))))
    ==
  ?~  sits  (pure:m ~)
  ;<  base=(unit path)  bind:m  self-base
  ?~  base  (pure:m ~)
  =/  todo=(list loaded:orr)  sits
  |-
  ?~  todo
    (over:io (rf 0 / %'situation-shares.json') [[/ %json] [%o st]])
  =/  l=loaded:orr  i.todo
  =/  over=?  (share-over:orr (situation-end:orr l multi now) now)
  =/  with=(list [who=bid:orr by=@t])  ?:(over ~ (situation-with:orr l multi now))
  =/  had=(map @t json)  =/(j (~(get by st) id.l) ?:(?=([~ %o *] j) p.u.j ~))
  ::  those no longer on it: a ship's share revoked
  =/  gone=(list [who=@t e=json])  (skip ~(tap by had) |=([w=@t *] (lien with |=([x=bid:orr *] =(x w)))))
  ;<  ~  bind:m
    =/  n  (fiber:fiber:nexus ,~)
    |-  ^-  form:n
    ?~  gone  (pure:n ~)
    =/  s=(unit @p)  (slaw %p (gs:orr e.i.gone 'ship'))
    ;<  *  bind:n  ?~(s (pure:(fiber:fiber:nexus ,?) |) (unshare-out 0 u.base id.l u.s))
    $(gone t.gone)
  =.  had  (roll gone |=([[w=@t *] h=_had] (~(del by h) w)))
  ::  those on it: a share, or an invitation when its words are new
  =/  text=@t  (invite-text:orr l all multi now tz)
  =/  dig=@t  (scot %uv (mug text))
  =/  people=(list [who=bid:orr by=@t])  with
  ;<  had=(map @t json)  bind:m
    =/  n  (fiber:fiber:nexus ,(map @t json))
    |-  ^-  form:n
    ?~  people  (pure:n had)
    ?:  =('person/me' who.i.people)  $(people t.people)
    =/  p=(unit loaded:orr)  (loaded-of:orr all who.i.people)
    =/  was=json  (fall (~(get by had) who.i.people) [%o ~])
    ?~  p  $(people t.people)
    ?^  ship.body.u.p
      ?:  =((scot %p u.ship.body.u.p) (gs:orr was 'ship'))  $(people t.people)
      ::  an edit share is the owner's to give: a row only a model, a key
      ::  or a peer wrote asks first, as a fact for the owner to approve,
      ::  once (security audit)
      ?.  (lien with |=([w=bid:orr b=@t] &(=(w who.i.people) (owner-by:orr b))))
        ?:  =([%b &] (gj:orr was 'asked'))  $(people t.people)
        ;<  ~  bind:n
          %+  poke-writer  0
          %-  pairs:enjs:format
          :~  ['op' s+'act']
              :-  'action'
              %-  pairs:enjs:format
              :~  ['kind' s+'fact']  ['title' s+(rap 3 'Share ' name.body.l ' with ' name.body.u.p ~)]
                  ['about' a+~[s+id.l s+who.i.people]]  ['by' s+by.i.people]
                  :-  'payload'
                  %-  pairs:enjs:format
                  ~[['subject' s+id.l] ['attr' s+'shared-with'] ['value' (pairs:enjs:format ~[['ref' s+who.i.people]])]]
              ==
          ==
        $(people t.people, had (~(put by had) who.i.people (pairs:enjs:format ~[['asked' b+&] ['note' s+'waiting for your yes to share']])))
      ;<  *  bind:n  (share-out 0 u.base id.l body.l u.ship.body.u.p 'edit' (thin-of:orr l all multi now))
      $(people t.people, had (~(put by had) who.i.people (pairs:enjs:format ~[['ship' s+(scot %p u.ship.body.u.p)]])))
    ?:  =(dig (gs:orr was 'digest'))  $(people t.people)
    =/  w  (fold:orr rows.u.p multi now)
    =/  via=@t
      ?.  =('' (winner-text:orr w 'telegram'))  'telegram'
      ?.  =('' (winner-text:orr w 'email'))  'mail'
      ''
    ?:  =('' via)
      $(people t.people, had (~(put by had) who.i.people (pairs:enjs:format ~[['digest' s+dig] ['note' s+'no telegram or email to invite them by']])))
    ::  the invitation with the old words, still open, goes first
    =/  title=@t  (rap 3 'Invite ' name.body.u.p ' to ' name.body.l ~)
    =/  stale=(list @ta)
      %+  murn  acts
      |=  [i=@ta a=action:orr]
      ?.  &(=(%message kind.a) =(title title.a) (is-open:orr a))  ~
      `i
    ;<  ~  bind:n  (send-ops (turn stale |=(i=@ta (set-action-op:orr i 'dismissed' 'the details changed; sent again' 'ship'))))
    ;<  ~  bind:n
      %+  poke-writer  0
      %-  pairs:enjs:format
      :~  ['op' s+'act']
          :-  'action'
          %-  pairs:enjs:format
          :~  ['kind' s+'message']  ['title' s+title]
              ['about' a+~[s+id.l s+who.i.people]]  ['by' s+by.i.people]
              ['payload' (pairs:enjs:format ~[['via' s+via] ['to' s+who.i.people] ['text' s+text]])]
          ==
      ==
    $(people t.people, had (~(put by had) who.i.people (pairs:enjs:format ~[['digest' s+dig] ['via' s+via]])))
  =.  st  ?:(=(~ had) (~(del by st) id.l) (~(put by st) id.l [%o had]))
  $(todo t.todo)
::  +await-bodies: wait, twenty seconds at most, until each body exists;
::  answers whether they all do
::
++  await-bodies
  |=  [up=@ud ids=(list bid:orr)]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  tries=@ud  20
  |-
  =/  todo=(list bid:orr)  ids
  =|  missing=(list bid:orr)
  ;<  gone=(list bid:orr)  bind:m
    =/  n  (fiber:fiber:nexus ,(list bid:orr))
    |-  ^-  form:n
    ?~  todo  (pure:n missing)
    =/  pk  (parse-bid:orr i.todo)
    ?~  pk  $(todo t.todo)
    ;<  ex=?  bind:n  (peek-exists:io (rf up (body-dir kind.u.pk slug.u.pk) %body))
    $(todo t.todo, missing ?:(ex missing [i.todo missing]))
  ?~  gone  (pure:m &)
  ?:  =(0 tries)  (pure:m |)
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (wait:io (add now ~s1))
  $(tries (dec tries), ids gone)
::  +location-pass: each live grant gets the phone's newest fix, exact or
::  cut, once; a grant whose time ran out, or one until home whose fix is
::  now home, is ended and its ship told; a peer's entry whose time ran
::  out is dropped (version 88)
::
++  location-pass
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 0 / %'location.json'))
  =/  grants=(list loc-grant:orr)  (de-loc-grants:orr doc)
  ;<  now=@da  bind:m  get-time:io
  ;<  pos=json  bind:m  (read-json (rf 0 / %'position.json'))
  ::  seed the HOME zone once, from the phone, when none is set yet: the
  ::  first device zone the ship can render becomes home. It is never
  ::  overwritten after, so travel does not move home; the owner edits it
  ::  by hand if they move. The brief, nudges and rhythm follow the device
  ::  zone (local-tz); home events stay on this home zone (owner-tz)
  ;<  ~  bind:m
    =/  dz=@t  (gs:orr pos 'zone')
    ?.  (~(has by zones:orr) dz)  (pure:(fiber:fiber:nexus ,~) ~)
    ;<  schema=json  bind:(fiber:fiber:nexus ,~)  (read-json (rf 0 / %'schema.json'))
    ;<  all=(list loaded:orr)  bind:(fiber:fiber:nexus ,~)  (load-bodies 0)
    ?.  =('' (attr-text:orr all (multi-of:orr schema) now 'person/me' 'timezone'))
      (pure:(fiber:fiber:nexus ,~) ~)
    ::  only when the generator config has no zone either: a set home must
    ::  outrank a travel zone, or owner-tz would flip to where the phone is
    ;<  gen-j=json  bind:(fiber:fiber:nexus ,~)  (read-json (rf 0 / %'generator.json'))
    ?.  =('' timezone:(de-config:orr gen-j))  (pure:(fiber:fiber:nexus ,~) ~)
    ;<  *  bind:(fiber:fiber:nexus ,~)
      %+  file-ops-on
        (observe-ops:orr ~ ~[(obs-row:orr 'person/me' 'timezone' s+dz now ~ 100 ['device' 'device-zone'] 'owner')])
      /location
    (pure:(fiber:fiber:nexus ,~) ~)
  ;<  home=(unit [lat=@t lon=@t])  bind:m
    ?.  (lien grants |=(g=loc-grant:orr home.g))  (pure:(fiber:fiber:nexus ,(unit [lat=@t lon=@t])) ~)
    ;<  schema=json  bind:(fiber:fiber:nexus ,(unit [lat=@t lon=@t]))  (read-json (rf 0 / %'schema.json'))
    ;<  all=(list loaded:orr)  bind:(fiber:fiber:nexus ,(unit [lat=@t lon=@t]))  (load-bodies 0)
    ;<  gc=json  bind:(fiber:fiber:nexus ,(unit [lat=@t lon=@t]))  (read-json (rf 0 / %'geocache.json'))
    (pure:(fiber:fiber:nexus ,(unit [lat=@t lon=@t])) (home-point:orr all (multi-of:orr schema) now gc))
  ::  every send decided first, then all sent at once and waited for
  ::  together (version 137): a peer that is down holds the others no
  ::  longer than one wait. The answers are not read
  =/  plan  (loc-plan:orr grants now pos home)
  ;<  *  bind:m
    %-  remote-pokes-wait
    %+  turn  sends.plan
    |=  [s=@p body=json]
    ^-  remote-poke
    [s [%& orrery-instance %'shares.sig'] (loc-wire:orr s now) body]
  ::  read again after the wait, so an ask, accept, decline, new share or
  ::  revoked share made meanwhile stays (never resurrect a revoked grant)
  ;<  cur=json  bind:m  (read-json (rf 0 / %'location.json'))
  =/  cur-grants=(list loc-grant:orr)  (de-loc-grants:orr cur)
  =/  had-key=(set [@p @da])
    (silt (turn grants |=(g=loc-grant:orr [ship.g since.g])))
  =/  kept-map=(map [@p @da] loc-grant:orr)
    (~(gas by *(map [@p @da] loc-grant:orr)) (turn keep.plan |=(g=loc-grant:orr [[ship.g since.g] g])))
  =/  merged-out=(list loc-grant:orr)
    %+  murn  cur-grants
    |=  g=loc-grant:orr
    ?.  (~(has in had-key) [ship.g since.g])  `g
    (~(get by kept-map) [ship.g since.g])
  ::  a peer's entry past its time goes
  =/  in=json  (gj:orr cur 'in')
  =/  live-in=json
    ?.  ?=([%o *] in)  [%o ~]
    :-  %o
    %-  ~(gas by *(map @t json))
    %+  skim  ~(tap by p.in)
    |=([k=@t v=json] (loc-in-live:orr v now))
  ::  and an ask whose fix is a day old (version 137); what else the file
  ::  holds, the ships declined, stays
  =/  asks=json  (gj:orr cur 'asks')
  =/  next=json  (set-key:orr (set-key:orr cur 'out' a+(turn merged-out en-loc-grant:orr)) 'in' live-in)
  =?  next  ?=([%o *] asks)
    %^  set-key:orr  next  'asks'
    [%o (~(gas by *(map @t json)) (skim ~(tap by p.asks) |=([k=@t v=json] (loc-fresh:orr v now))))]
  ?:  =(next cur)  (pure:m ~)
  (over:io (rf 0 / %'location.json') [[/ %json] next])
::  +serve-location: what the owner shares and with whom, and the peers
::  sharing with them, each with how far from home; the people here with
::  a ship, to share with (version 88)
::
++  serve-location
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / %'location.json'))
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  ;<  gc=json  bind:m  (read-json (rf 1 / %'geocache.json'))
  =/  home  (home-point:orr all (multi-of:orr schema) now gc)
  =/  in=json  (gj:orr doc 'in')
  =/  peers=(list json)
    %+  murn  all
    |=  l=loaded:orr
    ?.  &(=(%person kind.body.l) ?=(^ ship.body.l) !=('person/me' id.l))  ~
    `(pairs:enjs:format ~[['id' s+id.l] ['name' s+name.body.l] ['ship' s+(scot %p u.ship.body.l)]])
  =/  ins=(list json)
    ?.  ?=([%o *] in)  ~
    %+  murn  ~(tap by p.in)
    |=  [k=@t v=json]
    ?.  (loc-in-live:orr v now)  ~
    =/  km=(unit @ud)
      ?~  home  ~
      =/  d  (metres-between:orr u.home [(gs:orr v 'lat') (gs:orr v 'lon')])
      ?~(d ~ `(div (add u.d 500) 1.000))
    `(set-key:orr (set-key:orr v 'ship' s+k) 'km_from_home' ?~(km ~ (numb:enjs:format u.km)))
  ::  the ships no person here carries that ask to share (version 137)
  =/  asks=json  (gj:orr doc 'asks')
  =/  ask-list=(list json)
    ?.  ?=([%o *] asks)  ~
    %+  murn  ~(tap by p.asks)
    |=  [k=@t v=json]
    ?.  (loc-fresh:orr v now)  ~
    `(set-key:orr v 'ship' s+k)
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['out' a+(turn (skim (de-loc-grants:orr doc) |=(g=loc-grant:orr (loc-live:orr g now))) en-loc-grant:orr)]
      ['in' a+ins]  ['peers' a+peers]  ['asks' a+ask-list]
  ==
::  +serve-location-share: share the owner's position with a ship for a
::  while: {"ship", "hours" or "until", "home", "precision": "exact" or
::  "area"}; one grant per ship, a new one replacing it (version 88)
::
++  serve-location-share
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
  ?~  shp  (send-err eyre-id 400 'ship: expected an @p')
  ;<  our=@p  bind:m  get-our:io
  ?:  =(our u.shp)  (send-err eyre-id 400 'ship: not this ship')
  ;<  now=@da  bind:m  get-time:io
  ::  always (version 146): no end, and so neither a time nor home
  =/  always=?  ?=([%b %.y] (gj:orr jon 'always'))
  =/  home=?  &(!always ?=([%b %.y] (gj:orr jon 'home')))
  =/  hours=(unit @ud)  (gn:orr jon 'hours')
  =/  until=(unit @da)
    ?:  always  ~
    =/  u=(unit @da)  (de-iso:orr (gs:orr jon 'until'))
    ?^  u  u
    ?^  hours  `(add now (mul ~h1 (max 1 (min 72 u.hours))))
    ?:(home ~ `(add now ~h2))
  ?:  &(?=(^ until) (lte u.until now))  (send-err eyre-id 400 'until: in the past')
  ::  a grant that ends only at home needs a home the ship can see, or it
  ::  never ends (security audit 3.11)
  ;<  hp=(unit [lat=@t lon=@t])  bind:m
    =/  n  (fiber:fiber:nexus ,(unit [lat=@t lon=@t]))
    ?:  |(always &(?=(^ until) !&(home =('auto' (gs:orr jon 'by')))))  (pure:n ~)
    ;<  schema=json  bind:n  (read-json (rf 1 / %'schema.json'))
    ;<  all=(list loaded:orr)  bind:n  (load-bodies 1)
    ;<  gc=json  bind:n  (read-json (rf 1 / %'geocache.json'))
    (pure:n (home-point:orr all (multi-of:orr schema) now gc))
  ?:  &(?=(~ until) !always ?=(~ hp))
    (send-err eyre-id 400 'home: this ship does not know where home is; give hours too')
  ::  a check-in (version 142): home by a time, or the ship is told. "auto"
  ::  works the time out from the drive home with Mapbox (version 143),
  ::  under its own wire and a short timer, so the share still answers
  ::  promptly when Mapbox is slow
  ;<  chk=(each (unit @da) @t)  bind:m
    =/  n  (fiber:fiber:nexus ,(each (unit @da) @t))
    ?.  &(home =('auto' (gs:orr jon 'by')))
      (pure:n [%& ?.(home ~ (de-iso:orr (gs:orr jon 'by')))])
    ;<  tj=json  bind:n  (read-json (rf 1 / %'travel.json'))
    =/  tc=travel-config:orr  (de-travel-config:orr tj)
    ?:  =('' token.tc)  (pure:n [%| 'by: no Mapbox token to work out the drive home'])
    ;<  pos=json  bind:n  (read-json (rf 1 / %'position.json'))
    =/  from  (auto-by-from:orr pos now hp)
    ?:  ?=(%| -.from)  (pure:n [%| p.from])
    =/  route=request:http
      :^  %'POST'  (directions-url:orr api.tc token.tc)
        ~[['content-type' 'application/x-www-form-urlencoded']]
      `(as-octs:mimes:html (directions-body:orr p.from (need hp) ~))
    ;<  got=[status=@ud body=@t secs=@ud]  bind:n  (fetch-json route ~s15 %check-in-route)
    ?.  =(200 status.got)
      (pure:n [%| (rap 3 'by: Mapbox answered ' (scot %ud status.got) ' for the drive home' ~)])
    =/  secs=(unit @ud)  (route-secs:orr (fall (de:json:html body.got) ~))
    ?~  secs  (pure:n [%| 'by: Mapbox found no route home'])
    (pure:n [%& `(auto-by:orr now u.secs buffer.tc)])
  ?:  ?=(%| -.chk)  (send-err eyre-id 400 p.chk)
  =/  by=(unit @da)  p.chk
  ?:  &(?=(^ by) (lte u.by now))  (send-err eyre-id 400 'by: in the past')
  =/  g=loc-grant:orr  [u.shp until home =('exact' (gs:orr jon 'precision')) now ~ | by | always]
  ;<  doc=json  bind:m  (read-json (rf 1 / %'location.json'))
  =/  rest=(list loc-grant:orr)  (skip (de-loc-grants:orr doc) |=(x=loc-grant:orr =(ship.x u.shp)))
  ;<  ~  bind:m  (over:io (rf 1 / %'location.json') [[/ %json] (set-key:orr ?:(?=([%o *] doc) doc [%o ~]) 'out' a+(turn [g rest] en-loc-grant:orr))])
  ;<  ~  bind:m  (nudge 1 %'location.sig')
  (send-json eyre-id 200 (en-loc-grant:orr g))
::  +serve-location-unshare: stop sharing with a ship, and tell it
::
++  serve-location-unshare
  |=  [eyre-id=@ta ship=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  shp=(unit @p)  (slaw %p ship)
  ?~  shp  (send-err eyre-id 400 'ship: expected an @p')
  ;<  doc=json  bind:m  (read-json (rf 1 / %'location.json'))
  =/  grants=(list loc-grant:orr)  (de-loc-grants:orr doc)
  ?.  (lien grants |=(x=loc-grant:orr =(ship.x u.shp)))  (send-err eyre-id 404 'not shared with that ship')
  =/  rest=(list loc-grant:orr)  (skip grants |=(x=loc-grant:orr =(ship.x u.shp)))
  ;<  ~  bind:m  (over:io (rf 1 / %'location.json') [[/ %json] (set-key:orr ?:(?=([%o *] doc) doc [%o ~]) 'out' a+(turn rest en-loc-grant:orr))])
  ::  on the location sends' wire for the hour. A request fiber's gall
  ::  wire names the request, so no other poke's answer reaches this one
  ;<  now=@da  bind:m  get-time:io
  ;<  no=(list remote-poke)  bind:m
    (remote-pokes-wait ~[[u.shp [%& orrery-instance %'shares.sig'] (loc-wire:orr u.shp now) (pairs:enjs:format ~[['action' s+'position-end']])]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['told' [%b =(~ no)]]]))
::  +carriers: the people here who carry a ship, person/me aside
::
++  carriers
  |=  [all=(list loaded:orr) s=@p]
  ^-  (list loaded:orr)
  (skim all |=(l=loaded:orr &(=(%person kind.body.l) =(`s ship.body.l) !=('person/me' id.l))))
::  +serve-location-accept: the owner takes a ship's ask to share where
::  they are (version 137): {"ship"}. A person here carries the ship
::  from now, the one that does already or one made for it, named as the
::  ship, and the ask's fix shows as any peer's
::
++  serve-location-accept
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
  ?~  shp  (send-err eyre-id 400 'ship: expected an @p')
  =/  key=@t  (scot %p u.shp)
  ;<  now=@da  bind:m  get-time:io
  ;<  doc=json  bind:m  (read-json (rf 1 / %'location.json'))
  ?.  (loc-fresh:orr (gj:orr (gj:orr doc 'asks') key) now)  (send-err eyre-id 404 'no ask from that ship')
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  =/  who=(list loaded:orr)  (carriers all u.shp)
  ;<  got=(each [id=@t name=@t] [code=@ud why=@t])  bind:m
    ?^  who  (pure:(fiber:fiber:nexus ,(each [id=@t name=@t] [code=@ud why=@t])) &+[id.i.who name.body.i.who])
    (make-carrier all u.shp)
  ?:  ?=(%| -.got)  (send-err eyre-id code.p.got why.p.got)
  ::  read again: a newer fix may have come while the person was made
  ;<  cur=json  bind:m  (read-json (rf 1 / %'location.json'))
  =/  asks=json  (gj:orr cur 'asks')
  =/  ask=json  (gj:orr asks key)
  =/  in=json  (gj:orr cur 'in')
  =/  next=json  (set-key:orr cur 'asks' ?:(?=([%o *] asks) (del-key:orr asks key) [%o ~]))
  =?  next  ?=([%a *] (gj:orr cur 'declined'))
    (set-key:orr next 'declined' a+(turn (skip (strings:orr (ga:orr cur 'declined')) |=(d=@t =(d key))) |=(d=@t `json`s+d)))
  ::  an ask a stop took away meanwhile leaves nothing to show
  =?  next  (loc-fresh:orr ask now)
    (set-key:orr next 'in' (set-key:orr ?:(?=([%o *] in) in [%o ~]) key (loc-in-entry:orr id.p.got name.p.got ask)))
  ;<  ~  bind:m  (over:io (rf 1 / %'location.json') [[/ %json] next])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['id' s+id.p.got]]))
::  +make-carrier: a person for a ship, named as the ship, at
::  person/<ship> unless another body holds that id, then with four hex
::  digits after it. Answers once the writer has made it
::
++  make-carrier
  |=  [all=(list loaded:orr) s=@p]
  =/  m  (fiber:fiber:nexus ,(each [id=@t name=@t] [code=@ud why=@t]))
  ^-  form:m
  ;<  our=@p  bind:m  get-our:io
  ;<  eny=@uvJ  bind:m  get-entropy:io
  =/  base=bid:orr  (mirror-target:orr our s ~ 'person/me')
  =/  id=bid:orr
    ?~  (loaded-of:orr all base)  base
    (rap 3 base '-' (crip ((x-co:co 4) (end [3 2] eny))) ~)
  ?^  (loaded-of:orr all id)  (pure:m |+[409 'the new person id is taken; accept again'])
  =/  name=@t  (scot %p s)
  ;<  ~  bind:m
    %+  poke-writer  1
    %-  pairs:enjs:format
    :~  ['op' s+'upsert-body']
        ['body' (pairs:enjs:format ~[['id' s+id] ['name' s+name] ['ship' s+name]])]
    ==
  ;<  made=?  bind:m  (await-bodies 1 ~[id])
  ?.  made  (pure:m |+[500 'the person was not written in time; try again'])
  (pure:m &+[id name])
::  +serve-location-decline: the owner turns a ship's ask down (version
::  137): {"ship"}. Its fixes are dropped from now, unasked and
::  unnoticed, until a person here comes to carry it
::
++  serve-location-decline
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
  ?~  shp  (send-err eyre-id 400 'ship: expected an @p')
  =/  key=@t  (scot %p u.shp)
  ;<  now=@da  bind:m  get-time:io
  ;<  doc=json  bind:m  (read-json (rf 1 / %'location.json'))
  =/  asks=json  (gj:orr doc 'asks')
  ?.  (loc-fresh:orr (gj:orr asks key) now)  (send-err eyre-id 404 'no ask from that ship')
  =/  declined=(list @t)  (loc-declined:orr (strings:orr (ga:orr doc 'declined')) key)
  =/  next=json  (set-key:orr doc 'asks' (del-key:orr asks key))
  ;<  ~  bind:m
    (over:io (rf 1 / %'location.json') [[/ %json] (set-key:orr next 'declined' a+(turn declined |=(d=@t `json`s+d)))])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&]]))
::  +take-offer: a host offers a body. An offer for a share already
::  accepted narrows its mode in place; a wider one waits for an accept.
::
::  +offer-said: what an offer came to, in the trail and told to the ship
::  that made it (version 126): taken (it waits for the owner here, or
::  it changed a share already accepted), or refused and why. A decline
::  stays silent: that is the owner's to keep. Ten answers to one ship
::  waiting in the outbox at most, so a ship that floods the inbox with
::  offers cannot fill the outbox
::
++  offer-said
  |=  [src=@p kind=@t ref=@t ok=? note=@t]
  (offer-said-as src kind ref ok note |)
::  +offer-said-as: the same, and when the offer only changes a share
::  this ship accepted already, the answer says so too, since offering
::  again cleared the old answer on the host
::
++  offer-said-as
  |=  [src=@p kind=@t ref=@t ok=? note=@t accepted=?]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ~  bind:m  (note-inbox ?:(=('sphere' kind) 'sphere-offer' 'offer') ok note (scot %p src))
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 /outbox) ~)
  =/  tag=tape  (trip (rap 3 '-' (rsh [3 1] (scot %p src)) '-' ~))
  =/  queued=@ud
    ?.  ?=([%ball *] vw)  0
    ?~  fil.ball.vw  0
    (lent (skim ~(tap in ~(key by contents.u.fil.ball.vw)) |=(n=@ta ?=(^ (find tag (trip n))))))
  ?:  (gte queued 10)  (pure:m ~)
  %^  tell-later  0  src
  :-  orrery-instance
  (en-offer-answer:orr kind ref ok note accepted)
++  take-offer
  |=  [src=@p key=@t id=bid:orr jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  mode=@t  ?:(=('edit' (gs:orr jon 'mode')) 'edit' 'read')
  =/  oship=@t  (gs:orr jon 'ship')
  ?:  &(!=('' oship) ?=(~ (slaw %p oship)))  (offer-said src 'body' id | 'ship: expected an @p')
  ?:  (gth (met 3 (gs:orr jon 'name')) max-name:orr)  (offer-said src 'body' id | 'name: over 200 bytes')
  ?:  (gth (met 3 (gs:orr jon 'base')) 200)  (offer-said src 'body' id | 'base: over 200 bytes')
  ;<  rm=(map @t json)  bind:m  (read-map (rf 0 / %'ship-remotes.json'))
  ?:  (~(has by rm) key)
    =/  row=json  (fall (~(get by rm) key) ~)
    ?.  ?=([%o *] row)  (offer-said src 'body' id | 'accepted row unreadable')
    ::  a share we accepted: a narrower mode applies at once, a wider
    ::  one is a new offer, since it would change what we send the host
    ?:  &(=('edit' mode) !=('edit' (gs:orr row 'mode')))
      (file-offer src key id mode now jon &)
    =/  next=json  [%o (~(put by p.row) 'mode' s+mode)]
    ;<  ~  bind:m  (over:io (rf 0 / %'ship-remotes.json') [[/ %json] [%o (~(put by rm) key next)]])
    ::  a wider offer filed earlier goes with the narrowing, so it can
    ::  no longer be accepted after the host changed its mind
    ;<  cur=(map @t json)  bind:m  (read-map (rf 0 / %'share-offers.json'))
    ;<  ~  bind:m
      ?.  (~(has by cur) key)  (pure:(fiber:fiber:nexus ,~) ~)
      (over:io (rf 0 / %'share-offers.json') [[/ %json] [%o (~(del by cur) key)]])
    (offer-said-as src 'body' id & 'mode updated' &)
  (file-offer src key id mode now jon |)
::  +file-offer: the offer waits in share-offers.json for an accept
::
++  file-offer
  |=  [src=@p key=@t id=bid:orr mode=@t now=@da jon=json accepted=?]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  offers=json  bind:m  (read-json (rf 0 / %'share-offers.json'))
  =/  cur=(map @t json)  ?:(?=([%o *] offers) p.offers ~)
  =/  full=(unit @t)  (offer-refusal:orr cur key src)
  ?^  full  (offer-said src 'body' id | u.full)
  =/  offer=json
    %-  pairs:enjs:format
    :~  ['host' s+(scot %p src)]
        ['id' s+id]
        ['ship' s+(gs:orr jon 'ship')]
        ['name' s+(gs:orr jon 'name')]
        ['mode' s+mode]
        ['base' s+(gs:orr jon 'base')]
        ['uids' a+(turn (scag 20 (skim (strings:orr (ga:orr jon 'uids')) |=(u=@t (lte (met 3 u) 200)))) |=(u=@t `json`s+u))]
        :-  'thin'
        :-  %a
        %+  scag  20
        %+  murn  (ga:orr jon 'thin')
        |=  t=json
        ^-  (unit json)
        =/  tid=@t  (gs:orr t 'id')
        ?:  |(?=(~ (parse-bid:orr tid)) =('person/me' tid) (gth (met 3 (gs:orr t 'name')) 200))  ~
        ?:  |((gth (met 3 (gs:orr t 'address')) 300) (gth (met 3 (gs:orr t 'geo')) 100))  ~
        `(pairs:enjs:format ~[['id' s+tid] ['name' s+(gs:orr t 'name')] ['address' s+(gs:orr t 'address')] ['geo' s+(gs:orr t 'geo')]])
        ['at' (en-time:orr now)]
    ==
  ;<  ~  bind:m  (over:io (rf 0 / %'share-offers.json') [[/ %json] [%o (~(put by cur) key offer)]])
  (offer-said-as src 'body' id & key accepted)
::  +take-revoke: the offer and the accepted row go; the mirrored
::  observations stay, with the host still named as their source
::
++  take-revoke
  |=  [src=@p key=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cur=(map @t json)  bind:m  (read-map (rf 0 / %'share-offers.json'))
  ;<  ~  bind:m  (over:io (rf 0 / %'share-offers.json') [[/ %json] [%o (~(del by cur) key)]])
  ;<  rm=(map @t json)  bind:m  (read-map (rf 0 / %'ship-remotes.json'))
  ;<  ~  bind:m  (over:io (rf 0 / %'ship-remotes.json') [[/ %json] [%o (~(del by rm) key)]])
  (note-inbox 'revoke' & key (scot %p src))
::  +take-edit: a peer's observations on a body we shared with it in
::  edit mode. The share record decides; every row must name the shared
::  body; by and source become the sender before the writer sees them.
::
++  take-edit
  |=  [src=@p id=bid:orr jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  shares=json  bind:m  (read-json (rf 0 / %'shares.json'))
  =/  mode=@t  (gs:orr (gj:orr shares id) (scot %p src))
  ?.  =('edit' mode)  (note-inbox 'edit' | 'not shared in edit mode' (scot %p src))
  ::  the body may have been deleted since the share was recorded
  =/  pk  (parse-bid:orr id)
  ?~  pk  (note-inbox 'edit' | 'no such body here' (scot %p src))
  ;<  here=?  bind:m  (peek-exists:io (rf 0 (body-dir kind.u.pk slug.u.pk) %body))
  ?.  here  (note-inbox 'edit' | 'no such body here' (scot %p src))
  =/  got=(list json)  (ga:orr jon 'observations')
  ?:  (gth (lent got) max-obs:orr)  (note-inbox 'edit' | 'observations: over 200' (scot %p src))
  =/  rows=(list json)
    %+  skim  got
    |=(j=json &(?=([%o *] j) =(id (gs:orr j 'subject'))))
  ?~  rows  (note-inbox 'edit' | 'nothing about the shared body' (scot %p src))
  ;<  r=[pokes=@ud refused=(list [oid=@t why=@t])]  bind:m
    (apply-carried 0 src `(list json)`rows)
  =/  bad=(list [oid=@t why=@t])  refused.r
  =/  head=@t
    (rap 3 (scot %ud (lent rows)) ' rows, ' (scot %ud pokes.r) ' pokes' ~)
  =/  why=@t
    ?~  bad  head
    (rap 3 head ', ' (scot %ud (lent bad)) ' refused: ' why.i.bad ~)
  (note-inbox 'edit' & why (scot %p src))
::  ==  carried rows: what another ship sent, or what we read from it
::
::  +apply-carried: rows from one ship about one of our bodies (the
::  subject is ours already). A row we do not hold becomes an
::  observation from that ship, through the writer; a row we hold that
::  the ship retracted since is retracted here. Every received row is
::  decoded here first, so a row the writer would refuse is answered
::  instead of vanishing. Answers the writer pokes and the refusals.
::  A body share's peer may write about the body, not widen who sees
::  it: its sphere and shared-with rows never land (security audit).
::
++  apply-carried
  |=  [up=@ud src=@p rows=(list json)]
  =/  m  (fiber:fiber:nexus ,[pokes=@ud refused=(list [oid=@t why=@t])])
  ^-  form:m
  =.  rows  (skip rows |=(j=json |(=('sphere' (gs:orr j 'attr')) =('shared-with' (gs:orr j 'attr')))))
  ?~  rows  (pure:m [0 ~])
  ;<  now=@da  bind:m  get-time:io
  ;<  our=@p  bind:m  get-our:io
  ;<  bodies=(list loaded:orr)  bind:m  (load-bodies up)
  (apply-carried-in up src rows [our (twin-index:orr bodies now) (ship-index:orr bodies)])
::  +apply-carried-in: the same, with the ship's twins and the bodies
::  carrying ships read once by the caller (the feed applies a page)
::
++  apply-carried-in
  |=  [up=@ud src=@p rows=(list json) idx=[our=@p twins=(map [@p bid:orr] bid:orr) ships=(map @p bid:orr)]]
  =/  m  (fiber:fiber:nexus ,[pokes=@ud refused=(list [oid=@t why=@t])])
  ^-  form:m
  ?~  rows  (pure:m [0 ~])
  =/  subject=bid:orr  (gs:orr i.rows 'subject')
  =/  pk  (parse-bid:orr subject)
  ?~  pk  (pure:m [0 ~])
  ;<  vw=view:nexus  bind:m  (peek:io (rv up (body-dir kind.u.pk slug.u.pk)) ~)
  ?.  ?=([%ball *] vw)  (pure:m [0 ~])
  =/  pre=@t  (rap 3 (scot %p src) '/' ~)
  ::  what we hold from this ship, by the sender's grub name, a live
  ::  row before a retracted one
  =/  held=(map @t [oid=@ta retracted=? value=json])
    %+  roll  (rows-in:om ball.vw)
    |=  [r=row:orr acc=(map @t [oid=@ta retracted=? value=json])]
    ?.  (from-ship:orr obs.r src)  acc
    =/  k=@t  (rsh [3 (met 3 pre)] id.source.obs.r)
    =/  was  (~(get by acc) k)
    ?:  &(?=(^ was) !retracted.u.was)  acc
    (~(put by acc) k [id.r retracted.obs.r value.obs.r])
  ;<  now=@da  bind:m  get-time:io
  =/  our=@p  our.idx
  =/  twins  twins.idx
  =/  ships  ships.idx
  ::  refs are read the way this ship names its bodies, and a twin fact
  ::  is the sender's own: it never lands here (version 89)
  =/  all=(list json)
    %+  murn  `(list json)`rows
    |=  j=json
    ^-  (unit json)
    ?:  =('twin' (gs:orr j 'attr'))  ~
    ::  nor where a person's messages go (security audit 3.2)
    ?:  (~(has in address-attrs:orr) (gs:orr j 'attr'))  ~
    `(translate-carried:orr j src our twins ships)
  ::  a row held with a ref read before its twin was known goes, and
  ::  comes again as it reads now
  =/  moved=(set @t)
    %-  silt
    %+  murn  all
    |=  j=json
    ^-  (unit @t)
    =/  h  (~(get by held) (gs:orr j 'oid'))
    ?~  h  ~
    ?:  |(retracted.u.h =(`json`b+& (gj:orr j 'retracted')))  ~
    =/  v=json  (gj:orr j 'value')
    ?.  &(?=([%o *] v) (has-key:orr v 'ref') ?=([%o *] value.u.h))  ~
    ?:  =((gs:orr v 'ref') (gs:orr value.u.h 'ref'))  ~
    `(gs:orr j 'oid')
  =/  received=(list [oid=@t j=json])
    %+  murn  all
    |=  j=json
    ^-  (unit [@t json])
    ?.  =(subject (gs:orr j 'subject'))  ~
    ?:  &((~(has by held) (gs:orr j 'oid')) !(~(has in moved) (gs:orr j 'oid')))  ~
    ?:  =(`json`b+& (gj:orr j 'retracted'))  ~
    `[(gs:orr j 'oid') (receive-obs:orr src j)]
  =/  split=[ok=(list json) bad=(list [oid=@t why=@t])]
    %+  roll  received
    |=  [[oid=@t j=json] acc=[ok=(list json) bad=(list [oid=@t why=@t])]]
    =/  d  (de-obs:orr j now (scot %p src))
    ?:  ?=(%& -.d)  acc(ok [j ok.acc])
    acc(bad [[oid p.d] bad.acc])
  =/  fresh=(list json)  (flop ok.split)
  =/  gone=(list @ta)
    %+  murn  all
    |=  j=json
    ^-  (unit @ta)
    ?.  =(subject (gs:orr j 'subject'))  ~
    =/  h=(unit [oid=@ta retracted=? value=json])  (~(get by held) (gs:orr j 'oid'))
    ?~  h  ~
    ?:  (~(has in moved) (gs:orr j 'oid'))  `oid.u.h
    ?.  &(=(`json`b+& (gj:orr j 'retracted')) !retracted.u.h)  ~
    `oid.u.h
  ::  the retract pokes are capped, so the count answers for the cap
  =/  dead=(list @ta)  (scag max-obs:orr gone)
  ;<  ~  bind:m  (observe-fresh up fresh)
  ;<  ~  bind:m  (retract-each up src dead)
  (pure:m [(add ?~(fresh 0 1) (lent dead)) (flop bad.split)])
::  +writer-sync: wait until the writer has carried out every op handed
::  to it before (version 120): a sync poke, taken only once the writer
::  has finished the ops ahead of it. It replaces a two-second wait for
::  the beacon to go still on the routes a person waits on
::
++  writer-sync
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  (poke-writer up (pairs:enjs:format ~[['op' s+'sync']]))
::  +poke-writer: one op to our writer, soft (a refusal is noted there)
::
++  poke-writer
  |=  [up=@ud op=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  *  bind:m  (poke-soft:io (rf up / %'main.sig') [[/ %json] op])
  (pure:m ~)
::  +observe-fresh: the rows we do not hold yet, as one observe op
::
++  observe-fresh
  |=  [up=@ud fresh=(list json)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  fresh  (pure:m ~)
  %+  poke-writer  up
  %-  pairs:enjs:format
  :~  ['op' s+'observe']
      ['via' s+'ship']
      ['bodies' [%a ~]]
      ['observations' a+(scag max-obs:orr `(list json)`fresh)]
  ==
::  +retract-each: retractions carried from a ship, one writer poke each
::
++  retract-each
  |=  [up=@ud src=@p oids=(list @ta)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  oids  (pure:m ~)
  =/  why=@t  (rap 3 'retracted on ' (scot %p src) ~)
  ;<  ~  bind:m
    %+  poke-writer  up
    %-  pairs:enjs:format
    :~  ['op' s+'retract']
        ['via' s+'ship']
        ['id' s+i.oids]
        ['note' s+why]
        ['by' s+(scot %p src)]
    ==
  (retract-each up src t.oids)
::  ==  the share routes, on request fibers
::
::  +serve-share: share a body with a ship: the record, the grant, the
::  offer to the peer's inbox
::
++  serve-share
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  =/  pk  (parse-bid:orr id)
  ?~  pk  (send-err eyre-id 400 'id: expected <kind>/<slug>')
  =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
  ?~  shp  (send-err eyre-id 400 'ship: expected an @p')
  ;<  our=@p  bind:m  get-our:io
  ?:  =(u.shp our)  (send-err eyre-id 400 'ship: that is this ship')
  =/  mode=@t  ?:(=('edit' (gs:orr jon 'mode')) 'edit' 'read')
  ;<  cur=view:nexus  bind:m  (peek:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body) ~)
  ?.  ?=([%file *] cur)  (send-err eyre-id 404 'no such body')
  =/  b=(unit body:orr)  (read-body:orr (sang-noun:tarball sang.cur))
  ?~  b  (send-err eyre-id 500 'unreadable body')
  ;<  base=(unit path)  bind:m  self-base
  ?~  base  (send-err eyre-id 500 'cannot find where this app is installed')
  ;<  told=?  bind:m  (share-out 1 u.base id u.b u.shp mode [%a ~])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['notified' b+told]]))
::  +share-out: a body shared with a ship: the record, the group, and the
::  offer, which names the event's calendar uids (version 89) and, for a
::  situation shared alone, the bodies it names, thin (version 94)
::
++  share-out
  |=  [up=@ud base=path id=bid:orr b=body:orr shp=@p mode=@t thin=json]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  pk  (parse-bid:orr id)
  ?~  pk  (pure:m |)
  ;<  shares=json  bind:m  (read-json (rf up / %'shares.json'))
  =/  all=(map @t json)  ?:(?=([%o *] shares) p.shares ~)
  =/  mine=(map @t json)  =/(j (~(get by all) id) ?:(?=([~ %o *] j) p.u.j ~))
  =.  mine  (~(put by mine) (scot %p shp) s+mode)
  ;<  ~  bind:m  (over:io (rf up / %'shares.json') [[/ %json] [%o (~(put by all) id [%o mine])]])
  ;<  bv=view:nexus  bind:m  (peek:io (rv up (body-dir kind.u.pk slug.u.pk)) ~)
  =/  uids=(list @t)  ?.(?=([%ball *] bv) ~ (cal-uids:orr (rows-in:om ball.bv)))
  ;<  ~  bind:m  (forget-answer up id shp)
  %^  remote-poke-wait  shp  [%& orrery-instance %'shares.sig']
  %-  pairs:enjs:format
  :~  ['action' s+'offer']
      ['id' s+id]
      ['uids' a+(turn uids |=(u=@t `json`s+u))]
      ['ship' `json`?~(ship.b ~ s+(scot %p u.ship.b))]
      ['name' s+name.b]
      ['mode' s+mode]
      ['base' s+(spat base)]
      ['thin' thin]
  ==
::  +serve-revoke: the ship leaves the record and the group, and is told
::
++  serve-revoke
  |=  [eyre-id=@ta kind=@ta slug=@ta ship=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  id=bid:orr  (rap 3 kind '/' slug ~)
  =/  pk  (parse-bid:orr id)
  ?~  pk  (send-err eyre-id 400 'expected <kind>/<slug>')
  =/  shp=(unit @p)  (slaw %p ship)
  ?~  shp  (send-err eyre-id 400 'ship: expected an @p')
  ;<  base=(unit path)  bind:m  self-base
  ?~  base  (send-err eyre-id 500 'cannot find where this app is installed')
  ;<  had=?  bind:m  (unshare-out 1 u.base id u.shp)
  ?.  had  (send-err eyre-id 404 'not shared with that ship')
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&]]))
::  +unshare-out: a ship leaves a body's record and group, and is told;
::  answers whether it was there
::
++  unshare-out
  |=  [up=@ud base=path id=bid:orr shp=@p]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  pk  (parse-bid:orr id)
  ?~  pk  (pure:m |)
  ;<  shares=json  bind:m  (read-json (rf up / %'shares.json'))
  =/  all=(map @t json)  ?:(?=([%o *] shares) p.shares ~)
  =/  mine=(map @t json)  =/(j (~(get by all) id) ?:(?=([~ %o *] j) p.u.j ~))
  ?.  (~(has by mine) (scot %p shp))  (pure:m |)
  =.  mine  (~(del by mine) (scot %p shp))
  ::  the group follows the record: /groups.sig lays it from shares.json
  ;<  ~  bind:m
    (over:io (rf up / %'shares.json') [[/ %json] [%o ?:(=(~ mine) (~(del by all) id) (~(put by all) id [%o mine]))]])
  ;<  ~  bind:m  (forget-answer up id shp)
  ;<  *  bind:m
    %^  remote-poke-wait  shp  [%& orrery-instance %'shares.sig']
    (pairs:enjs:format ~[['action' s+'revoke'] ['id' s+id]])
  (pure:m &)
::  +serve-shares: what we share, what was offered to us, what we accepted
::
++  serve-shares
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  shares=json  bind:m  (read-json (rf 1 / %'shares.json'))
  ;<  offers=json  bind:m  (read-json (rf 1 / %'share-offers.json'))
  ;<  rows=json  bind:m  (read-json (rf 1 / %'ship-remotes.json'))
  ;<  ss=json  bind:m  (read-json (rf 1 / %'sphere-shares.json'))
  ;<  so=json  bind:m  (read-json (rf 1 / %'sphere-offers.json'))
  ;<  sf=json  bind:m  (read-json (rf 1 / %'sphere-follows.json'))
  ;<  sit=json  bind:m  (read-json (rf 1 / %'situation-shares.json'))
  ;<  ans=json  bind:m  (read-json (rf 1 / %'offer-answers.json'))
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['shares' shares]  ['offers' offers]  ['accepted' rows]
      ['sphere_shares' ss]  ['sphere_offers' so]  ['sphere_follows' sf]
      ['situation_shares' sit]  ['offer_answers' ans]
  ==
::  +serve-accept: an offered body becomes ours to follow. The target is
::  a local body that already carries the offered ship, else where
::  +mirror-target puts it; the body is laid through the writer only
::  when the target is absent, so an accept never renames or re-ships a
::  body of ours. The row is written and the follower prodded.
::
++  serve-accept
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  host=(unit @p)  (slaw %p (gs:orr jon 'host'))
  ?~  host  (send-err eyre-id 400 'host: expected an @p')
  =/  id=@t  (gs:orr jon 'id')
  =/  key=@t  (share-key:orr u.host id)
  ;<  cur=(map @t json)  bind:m  (read-map (rf 1 / %'share-offers.json'))
  =/  offer=(unit json)  (~(get by cur) key)
  ?~  offer  (send-err eyre-id 404 'no such offer')
  ;<  our=@p  bind:m  get-our:io
  =/  oship=(unit @p)  (slaw %p (gs:orr u.offer 'ship'))
  ::  a ship is an identity: a local body already carrying the offered
  ::  ship is the body the offer is about, whatever either side calls it
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  =/  same-ship=(unit bid:orr)
    ?~  oship  ~
    =/  hits=(list loaded:orr)  (skim all |=(l=loaded:orr =(oship ship.body.l)))
    ?~(hits ~ `id.i.hits)
  ::  an event the offer names by a calendar uid this ship's body for it
  ::  also carries is that body (version 89)
  =/  same-event=(unit bid:orr)
    =/  idx  (index-events:orr all)
    =/  us=(list @t)  (strings:orr (ga:orr u.offer 'uids'))
    |-  ^-  (unit bid:orr)
    ?~  us  ~
    =/  h  (~(get by uids.idx) i.us)
    ?^  h  `id.u.h
    $(us t.us)
  =/  target=bid:orr  (fall same-ship (fall same-event (mirror-target:orr our u.host oship id)))
  =/  tpk  (parse-bid:orr target)
  ?~  tpk  (send-err eyre-id 400 'id: bad')
  ::  person/me counts as existing the way +first-missing counts it: the
  ::  request queued +ensure-me ahead of this, and an upsert would
  ::  rename our own self to whatever the host calls us
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 (body-dir kind.u.tpk slug.u.tpk) %body))
  ;<  ~  bind:m
    ?:  |(ex =('person/me' target))  (pure:(fiber:fiber:nexus ,~) ~)
    %+  poke-writer  1
    %-  pairs:enjs:format
    :~  ['op' s+'upsert-body']
        :-  'body'
        %-  pairs:enjs:format
        :~  ['id' s+target]
            ['name' s+(landed-name:orr u.host id (gs:orr u.offer 'name'))]
            ['ship' `json`?~(oship ~ s+(scot %p u.oship))]
        ==
    ==
  ::  the landing body is the host's body: its twin, so a ref either
  ::  ship sends about it means it on the other (version 89). A situation
  ::  shared alone brings the bodies it names, thin: a name, a place's
  ::  address and point, as the host's, each made only when missing here
  ::  (version 94)
  ;<  now=@da  bind:m  get-time:io
  =/  held=(set bid:orr)  (silt (turn all |=(l=loaded:orr id.l)))
  =/  thin=(list json)  (skip (ga:orr u.offer 'thin') |=(t=json (~(has in held) (gs:orr t 'id'))))
  =/  src=json  (pairs:enjs:format ~[['kind' s+'ship'] ['id' s+(rap 3 (scot %p u.host) '/thin' ~)]])
  =/  thin-rows=(list json)
    %-  zing
    %+  turn  thin
    |=  t=json
    %+  murn  `(list @t)`~['address' 'geo']
    |=  a=@t
    ?:  =('' (gs:orr t a))  ~
    `(pairs:enjs:format ~[['subject' (gj:orr t 'id')] ['attr' s+a] ['value' (gj:orr t a)] ['at' s+(en-iso:orr now)] ['conf' (numb:enjs:format 90)] ['by' s+(scot %p u.host)] ['source' src]])
  ;<  ~  bind:m
    %+  poke-writer  1
    %-  pairs:enjs:format
    :~  ['op' s+'observe']
        ['bodies' a+(turn thin |=(t=json (pairs:enjs:format ~[['id' (gj:orr t 'id')] ['name' (gj:orr t 'name')]])))]
        ['observations' a+(weld ~[(twin-row:orr target u.host id now)] (weld thin-rows (turn thin |=(t=json (twin-row:orr (gs:orr t 'id') u.host (gs:orr t 'id') now)))))]
    ==
  ;<  rm=(map @t json)  bind:m  (read-map (rf 1 / %'ship-remotes.json'))
  =/  old=json  (fall (~(get by rm) key) [%o ~])
  ::  what we already pushed counts only if we were pushing: a row that
  ::  was read mode until now has sent the host nothing
  =/  kept=json
    ?.  =('edit' (gs:orr old 'mode'))  [%o ~]
    =/(p (gj:orr old 'pushed') ?:(?=([%o *] p) p [%o ~]))
  =/  row=json
    %-  pairs:enjs:format
    :~  ['host' s+(scot %p u.host)]
        ['id' s+id]
        ['target' s+target]
        ['mode' s+(gs:orr u.offer 'mode')]
        ['base' s+(gs:orr u.offer 'base')]
        ['pushed' kept]
        ['last' s+'']
        ['error' s+'']
        ['since' (en-time:orr now)]
    ==
  ;<  ~  bind:m  (over:io (rf 1 / %'ship-remotes.json') [[/ %json] [%o (~(put by rm) key row)]])
  ;<  ~  bind:m  (over:io (rf 1 / %'share-offers.json') [[/ %json] [%o (~(del by cur) key)]])
  ;<  ~  bind:m  (nudge 1 %'sync.sig')
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['target' s+target]]))
::  +serve-decline: an offer we do not want leaves the inbox. Nothing is
::  told to the host: an offer is not a claim on us
::
++  serve-decline
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  host=(unit @p)  (slaw %p (gs:orr jon 'host'))
  ?~  host  (send-err eyre-id 400 'host: expected an @p')
  =/  key=@t  (share-key:orr u.host (gs:orr jon 'id'))
  ;<  cur=(map @t json)  bind:m  (read-map (rf 1 / %'share-offers.json'))
  ;<  ~  bind:m  (over:io (rf 1 / %'share-offers.json') [[/ %json] [%o (~(del by cur) key)]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&]]))
::  ==  the follower: what other ships shared with us
::
::  +sync-pass: every accepted share: mirror the host's rows, push ours
::  back in edit mode, and record the pass on the row
::
++  sync-pass
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  rows-j=json  bind:m  (read-json (rf 0 / %'ship-remotes.json'))
  =/  rows=(list [key=@t row=json])  ?:(?=([%o *] rows-j) ~(tap by p.rows-j) ~)
  (sync-rows rows ~)
::  +sync-rows: one row at a time; the file is re-read before the write
::  so an accept or a revoke that landed during the pass is kept
::
++  sync-rows
  |=  [rows=(list [key=@t row=json]) done=(map @t json)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  rows
    ?:  =(~ done)  (pure:m ~)
    ;<  cur=(map @t json)  bind:m  (read-map (rf 0 / %'ship-remotes.json'))
    =/  merged=(map @t json)
      %+  roll  ~(tap by done)
      |=  [[key=@t row=json] acc=_cur]
      =/  live=(unit json)  (~(get by acc) key)
      ?~  live  acc
      ?.  &(?=([%o *] u.live) ?=([%o *] row))  acc
      =/  keep=(list [@t json])
        :~  ['last' (gj:orr row 'last')]
            ['error' (gj:orr row 'error')]
            ['pushed' (gj:orr row 'pushed')]
            ['refused' (gj:orr row 'refused')]
        ==
      (~(put by acc) key [%o (~(gas by p.u.live) keep)])
    (over:io (rf 0 / %'ship-remotes.json') [[/ %json] [%o merged]])
  ;<  next=json  bind:m  (sync-one row.i.rows)
  (sync-rows t.rows (~(put by done) key.i.rows next))
::  +sync-one: one accepted share, answering the row with last, error,
::  pushed and refused brought up to date. A row the host holds that our
::  decoder will not take is noted in /tr/inbox once, not every pass.
::
++  sync-one
  |=  row=json
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ?.  ?=([%o *] row)  (pure:m row)
  ;<  now=@da  bind:m  get-time:io
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  =/  hide=(set @t)  (sensitive-of:orr policy)
  =/  host=(unit @p)  (slaw %p (gs:orr row 'host'))
  ?~  host  (pure:m [%o (~(put by p.row) 'error' s+'host: expected an @p')])
  =/  id=bid:orr  (gs:orr row 'id')
  =/  target=bid:orr  (gs:orr row 'target')
  =/  base=path  (fall (mole |.((stab (gs:orr row 'base')))) orrery-instance)
  ;<  mir=[err=(unit @t) refused=(list [oid=@t why=@t])]  bind:m
    (mirror-pass u.host id target base)
  =/  err=(unit @t)  err.mir
  =/  bad=(list [oid=@t why=@t])  refused.mir
  ::  a refusal is noted once: the same host row is refused every pass
  ::  the key is a peer's text, capped at 64 bytes the way the notes are
  =/  seen=(map @t json)  =/(p (gj:orr row 'refused') ?:(?=([%o *] p) p.p ~))
  ;<  ~  bind:m
    %^  note-refusals  'mirror'  (scot %p u.host)
    (skim bad |=([o=@t *] !(~(has by seen) (end [3 64] o))))
  =/  all-ref=(map @t json)
    (~(gas by seen) (turn bad |=([o=@t w=@t] [(end [3 64] o) `json`s+w])))
  =/  refused=(map @t json)
    ?:  (lte ~(wyt by all-ref) max-obs:orr)  all-ref
    (~(gas by *(map @t json)) (scag max-obs:orr ~(tap by all-ref)))
  =/  pushed=(map @t json)  =/(p (gj:orr row 'pushed') ?:(?=([%o *] p) p.p ~))
  ::  only an untroubled read earns a push: a transport ack from a host
  ::  that refused the rows must not count them as landed
  =/  run=?  &(?=(~ err) =('edit' (gs:orr row 'mode')))
  ;<  push=[ok=? pushed=(map @t json)]  bind:m
    (push-pass u.host id target base pushed run hide)
  =/  msg=@t
    ?:  ?=(^ err)  u.err
    ?.  ok.push  'the host did not take our observations (down, or the share is read only now)'
    ''
  %-  pure:m
  :-  %o
  %-  ~(gas by p.row)
  :~  ['last' (en-time:orr now)]
      ['error' s+msg]
      ['pushed' [%o pushed.push]]
      ['refused' [%o refused]]
  ==
::  +mirror-pass: the host's body directory, read whole; its own rows
::  (not ones it mirrored from elsewhere: one hop) land here as
::  observations from the host, through +apply-carried. The error for
::  the row, ~ when fine, and the host rows our decoder would not take.
::
++  mirror-pass
  |=  [host=@p id=bid:orr target=bid:orr base=path]
  =/  m  (fiber:fiber:nexus ,[err=(unit @t) refused=(list [oid=@t why=@t])])
  ^-  form:m
  =/  pk  (parse-bid:orr id)
  ?~  pk  (pure:m [[~ 'id: expected <kind>/<slug>'] ~])
  ::  a body deleted here takes its mirror with it: +apply-carried would
  ::  answer no pokes and no refusals, which reads as a clean pass
  =/  tpk  (parse-bid:orr target)
  ?~  tpk  (pure:m [[~ 'target: expected <kind>/<slug>'] ~])
  ;<  here=?  bind:m  (peek-exists:io (rf 0 (body-dir kind.u.tpk slug.u.tpk) %body))
  ?.  here
    (pure:m [[~ 'the shared body does not exist here any more'] ~])
  ;<  vw=(unit view:nexus)  bind:m
    (peek-remote-wait host [%& %| (weld base (body-dir kind.u.pk slug.u.pk))])
  ?~  vw
    (pure:m [[~ 'the host did not answer (down, or the share was revoked)'] ~])
  ?.  ?=([%ball *] u.vw)
    (pure:m [[~ 'the host no longer shares this body'] ~])
  =/  rows=(list row:orr)  (skim (rows-in:om ball.u.vw) |=(r=row:orr (is-local:orr obs.r)))
  ;<  got=[pokes=@ud refused=(list [oid=@t why=@t])]  bind:m
    (apply-carried 0 host (turn rows |=(r=row:orr (carry-obs:orr target r))))
  (pure:m [~ refused.got])
::  +push-pass: in edit mode, our own rows on the target body that the
::  host has not taken yet (or whose retraction it has not), sent to its
::  inbox. pushed maps our grub name to the retracted flag it holds.
::
::    An attribute named in policy.sensitive is never pushed. The read
::    grant cannot filter by attribute, so a body with facts the owner
::    would not share is not a body to share (docs/sharing.md); this
::    stops the one direction that can be filtered.
::
++  push-pass
  |=  $:  host=@p
          id=bid:orr
          target=bid:orr
          base=path
          pushed=(map @t json)
          run=?
          hide=(set @t)
      ==
  =/  m  (fiber:fiber:nexus ,[ok=? pushed=(map @t json)])
  ^-  form:m
  ?.  run  (pure:m [& pushed])
  =/  pk  (parse-bid:orr target)
  ?~  pk  (pure:m [& pushed])
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 (body-dir kind.u.pk slug.u.pk)) ~)
  ?.  ?=([%ball *] vw)  (pure:m [& pushed])
  =/  todo=(list row:orr)
    %+  skim  (rows-in:om ball.vw)
    |=  r=row:orr
    ?.  (is-local:orr obs.r)  |
    ?:  (~(has in hide) attr.obs.r)  |
    ?:  =('twin' attr.obs.r)  |
    =/  was=(unit json)  (~(get by pushed) id.r)
    ?~  was  &
    !=(`json`b+retracted.obs.r u.was)
  ?~  todo  (pure:m [& pushed])
  =/  batch=(list row:orr)  (scag max-obs:orr `(list row:orr)`todo)
  ;<  ok=?  bind:m
    %^  remote-poke-wait  host  [%& base %'shares.sig']
    %-  pairs:enjs:format
    :~  ['action' s+'observe']
        ['id' s+id]
        ['observations' a+(turn batch |=(r=row:orr (carry-obs:orr id r)))]
    ==
  ?.  ok  (pure:m [| pushed])
  =/  next=(map @t json)
    (roll batch |=([r=row:orr acc=_pushed] (~(put by acc) id.r b+retracted.obs.r)))
  (pure:m [& next])
::  ==  the writer: keys
::
::  +force-of: whether a poke to the generator asks for a pass now
::
++  force-of
  |=  =sage:tarball
  ^-  ?
  ?.  =([/ %json] p.sage)  |
  =/  jon=json  (fall (mole |.(!<(json q.sage))) ~)
  ?=([%b %.y] (gj:orr jon 'force'))
::  +urgent-of: the about list of an urgent request, or ~ for any other
::
++  urgent-of
  |=  =sage:tarball
  ^-  (unit (list @t))
  ?.  =([/ %json] p.sage)  ~
  =/  jon=json  (fall (mole |.(!<(json q.sage))) ~)
  ?.  (has-key:orr jon 'about')  ~
  `(strings:orr (ga:orr jon 'about'))
::  +gen-in, +take-gen-in: what wakes the generator: news on the beacon
::  it keeps, a poke (run-now), or a timer. The kernel's own
::  take-news-or-poke, with the timer told apart by its path.
::
+$  gen-in  $%([%news wave:nexus] [%poke =sage:tarball] [%wake =path])
++  take-gen-in
  |=  news-wire=wire
  =/  m  (fiber:fiber:nexus ,gen-in)
  ^-  form:m
  |-  ^-  form:m
  ;<  in=gen-in  bind:m  (take-any-in news-wire)
  ::  a web answer that outlived its timer is dropped: taken as the
  ::  owner's wake it would run the pass again, and a slow server would
  ::  keep that going
  ?:  &(?=(%poke -.in) =([/ %http-response] p.sage.in))  $
  (pure:m in)
++  take-any-in
  |=  news-wire=wire
  =/  m  (fiber:fiber:nexus ,gen-in)
  ^-  form:m
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%skip ~]
      ~  [%wait ~]
      [~ %veto *]  [%fail (veto-error:io dart.u.in)]
      [~ %news * *]
    ?.(=(news-wire wire.u.in) [%skip ~] [%done %news wave.u.in])
      [~ %poke * *]
    ?.  =([/ %timer-wake] p.sage.u.in)  [%done %poke sage.u.in]
    [%done %wake (fall (mole |.(!<(path q.sage.u.in))) /)]
  ==
::  +take-exec-in: +take-gen-in for the executor, which keeps two
::  wires: orrery's beacon on /exec and the calendar's store on /cal.
::  The kernel keys a keep by its target and the watching fiber, so the
::  two need two wires, and either one's news is a wake. A veto is taken
::  as a wake rather than a failure: the executor's own takers consume
::  the vetoes of the roads it asks for, but one that reaches here must
::  not jam the fiber.
::
++  take-exec-in
  =/  m  (fiber:fiber:nexus ,gen-in)
  ^-  form:m
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%skip ~]
      ~  [%wait ~]
      [~ %veto *]  [%done %wake /veto]
      [~ %news * *]
    ?.(|(=(/exec wire.u.in) =(/cal wire.u.in)) [%skip ~] [%done %news wave.u.in])
      [~ %poke * *]
    ?.  =([/ %timer-wake] p.sage.u.in)  [%done %poke sage.u.in]
    [%done %wake (fall (mole |.(!<(path q.sage.u.in))) /)]
  ==
::  +gen-pass: one pass. Read the settings; off means nothing. Read the
::  state the way the state view does, build the prompt, and stop when
::  its digest is the last pass's unless forced. Ask the model under a
::  ten minute timer, validate, file each survivor as an act op under
::  by generator, and record what happened in generator-last.json.
::
++  gen-pass
  |=  [force=? urgent=(unit (list @t))]
  =/  m  (fiber:fiber:nexus ,(unit @da))
  ^-  form:m
  ;<  cfg-json=json  bind:m  (gen-doc 0)
  =/  cfg=config:orr  (de-config:orr cfg-json)
  ?.  enabled.cfg  (pure:m ~)
  ;<  rev=json  bind:m  (read-json (rf 0 /beacon %rev))
  ;<  ready=?  bind:m  (model-ready 0 cfg)
  ?.  ready
    ;<  ~  bind:m  (gen-record ~ 0 0 ~['no model configured (enable Reins or set api_key)'] ~ `'no model configured' 0 | rev)
    (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ;<  rhythm-j=json  bind:m  (read-json (rf 0 / %'rhythm.json'))
  ?:  &(!force ?=(~ urgent) (is-paused:orr rhythm-j now))  (pure:m ~)
  ::  the limits come before anything is read, and they hold a forced
  ::  pass too: run-now is a wish, the bill is a fact
  ;<  last0=json  bind:m  (read-json (rf 0 / %'generator-last.json'))
  ::  an urgent pass goes past the cooldown and the daily cap, under
  ::  its own: the sixth in a day is held like any other
  =/  held=(unit @da)  ?^(urgent ~ (held-until:orr cfg last0 now))
  ?^  held
    =/  why=@t  (rap 3 'held by the limits until ' (en-iso:orr u.held) ~)
    ;<  ~  bind:m  (gen-record ~ 0 0 ~[why] ~ ~ 0 & rev)
    (pure:m held)
  ?:  &(?=(^ urgent) (urgent-held:orr cfg last0 now))
    ;<  ~  bind:m  (gen-record ~ 0 0 ~['held: today\'s urgent passes are spent'] ~ ~ 0 & rev)
    (pure:m ~)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  decided=(list [id=@ta a=action:orr])
    %+  sort  (skim acts |=([* a=action:orr] ?=(?(%done %dismissed %failed) status.a)))
    |=([[* a=action:orr] [* b=action:orr]] (lth proposed.a proposed.b))
  =/  tz=@t  (owner-zone:orr all (multi-of:orr schema) now timezone.cfg)
  ;<  cs-j=json  bind:m  (read-json (rf 0 / %'corrections.json'))
  =/  cs=(list correction:orr)  (de-corrections:orr cs-j)
  ::  the other ship's open actions on shared bodies, so a pass does not
  ::  propose what the other owner has in hand (version 92)
  ;<  peer-j=json  bind:m  (read-json (rf 0 / %'peer-actions.json'))
  ::  the owner's notes on the bodies shown and their rules, from lattice
  ::  (version 117)
  ;<  notes=(list [id=@t text=@t])  bind:m  (body-notes (prompt-shown:orr all (multi-of:orr schema) now))
  ;<  rules=(list @t)  bind:m  lattice-rules
  =.  schema  (with-rules:orr schema rules)
  ::  the conversations the readers keep (version 136)
  ;<  tg-talk=json  bind:m  (read-json (rf 0 / %'telegram-recent.json'))
  ;<  chat-talk=json  bind:m  (read-json (rf 0 / %'chat-recent.json'))
  ;<  mail-talk=json  bind:m  (read-json (rf 0 / %'mail-recent.json'))
  =/  parts=(list @t)  (with-notes:orr (with-peer:orr (build-parts:orr all acts decided schema now tz max-actions.cfg cs) peer-j) notes)
  =.  parts  (with-talk:orr parts ~[['telegram' tg-talk] ['tlon' chat-talk] ['mail' mail-talk]])
  =?  parts  ?=(^ urgent)  (urgent-parts:orr parts u.urgent)
  =/  dg=@ux  (digest:orr parts)
  =/  last=json  last0
  ?:  &(!force =((gs:orr last 'digest') (scot %ux dg)))
    ;<  ~  bind:m  (gen-record `dg 0 0 ~['nothing the model would see has changed: no pass'] ~ ~ 0 & rev)
    (pure:m ~)
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m  (ask-model cfg parts)
  ::  the call counts against the limits whatever it answered
  ;<  ~  bind:m  (gen-count now ?=(^ urgent))
  ::  a failure that may pass (no answer, a timeout, the rate limit, the
  ::  host's error) keeps no digest, so the next wake asks again; one
  ::  that will not (a refused key, a prompt too long) keeps it
  =/  s=@ud  status.got
  =/  passing=?  (transient-status:orr s)
  ?.  =(200 s)
    =/  why=@t  (rap 3 'the model answered ' (scot %ud status.got) ': ' (cut-utf8:orr body.got 200) ~)
    ;<  ~  bind:m  (gen-record ?:(passing ~ `dg) 0 0 ~ ~ `why secs.got | rev)
    ?.  (down-status:orr s)  (pure:m ~)
    (model-health `why)
  =/  resp=json  (fall (de:json:html body.got) [%o ~])
  =/  ans  (answer-of:orr resp)
  ?:  ?=(%| -.ans)
    ::  a failed answer still cost what its usage says
    =/  host-error=?  ?=(^ (gj:orr resp 'error'))
    ;<  ~  bind:m  (gen-record ?:(host-error ~ `dg) 0 0 ~ (gj:orr resp 'usage') `p.ans secs.got | rev)
    (pure:m ~)
  =/  parsed=(unit json)  (parse-answer:orr text.p.ans)
  ?~  parsed
    ;<  ~  bind:m  (gen-record `dg 0 0 ~ usage.p.ans `'the answer was not JSON' secs.got | rev)
    (pure:m ~)
  =/  known=(set @t)  (sy (turn all |=(l=loaded:orr id.l)))
  =/  taken=(list @t)
    %+  weld  (murn acts |=([* a=action:orr] ?.((is-open:orr a) ~ `title.a)))
    (turn decided |=([* a=action:orr] title.a))
  =/  events=(list @t)
    %+  murn  all
    |=(l=loaded:orr ?:(?=(?(%situation %activity) kind.body.l) `name.body.l ~))
  =/  v  (validate:orr u.parsed known taken events schema max-actions.cfg (not-begun:orr all (multi-of:orr schema) now))
  =/  offered=@ud  (lent (ga:orr u.parsed 'actions'))
  =/  todo=(list json)  acts.v
  =/  filed=@ud  0
  =|  sent=(list [id=@ta a=action:orr])
  |-
  ?~  todo
    ::  the filings change the open actions, so the writer wakes this
    ::  fiber again; the digest recorded is of the prompt as it will read
    ::  with them open, so that wake finds nothing new and asks nothing
    =/  after=(list @t)  (with-peer:orr (build-parts:orr all (weld acts (flop sent)) decided schema now tz max-actions.cfg cs) peer-j)
    =/  said=(list @t)
      ?~  urgent  notes.v
      [(cat 3 'urgent pass' ?~(u.urgent '' (cat 3 ': ' (join-cords:orr ', ' u.urgent)))) notes.v]
    ;<  ~  bind:m  (gen-record `(digest:orr after) filed (sub offered (min offered filed)) said usage.p.ans ~ secs.got | rev)
    (model-health ~)
  =/  stamped=json  (fill-act-as:orr i.todo now 'generator')
  ;<  err=(unit tang)  bind:m
    (poke-soft:io (rf 0 / %'main.sig') [[/ %json] (pairs:enjs:format ~[['op' s+'act'] ['action' stamped]])])
  =/  parsed-act  (de-action:orr stamped now 'generator')
  =?  sent  &(?=(~ err) ?=(%& -.parsed-act))  [[(act-id:orr p.parsed-act) p.parsed-act] sent]
  $(todo t.todo, filed ?~(err +(filed) filed))
::  +gen-record: what a pass did, for the page and the next pass. The
::  digest is kept as text so the skip compares strings; a skip keeps
::  the last real pass's digest.
::
++  gen-record
  |=  $:  dg=(unit @ux)  filed=@ud  dropped=@ud  notes=(list @t)
          usage=json  error=(unit @t)  secs=@ud  skipped=?  rev=json
      ==
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  last=json  bind:m  (read-json (rf 0 / %'generator-last.json'))
  %+  over:io  (rf 0 / %'generator-last.json')
  [[/ %json] (gen-record-doc:orr last now dg filed dropped notes usage error secs skipped rev)]
::  +gen-count: one more model call today, at now, for the limits
::
++  gen-count
  |=  [now=@da urgent=?]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  last=json  bind:m  (read-json (rf 0 / %'generator-last.json'))
  (over:io (rf 0 / %'generator-last.json') [[/ %json] (counted-pass:orr last now urgent)])
::  +post-json: one POST through iris, under the app's own timer (iris
::  has none): status 0 with why in the body when the timer wins or the
::  road is refused. Measured in docs/spikes/2026-09-19-iris-probe.md: a
::  259 second answer arrived whole. An empty key sends no authorization
::  header. +ask-model and +ask-decider both use it.
::
++  post-json
  |=  [url=@t key=@t body=json timeout=@dr wire=@ta]
  =/  m  (fiber:fiber:nexus ,[status=@ud body=@t secs=@ud])
  ^-  form:m
  =/  =request:http
    :^  %'POST'  url
      %-  zing
      :~  ~[['content-type' 'application/json']]
          ?:(=('' key) ~ ~[['authorization' (cat 3 'Bearer ' key)]])
      ==
    `(as-octs:mimes:html (en:json:html body))
  (fetch-json request timeout wire)
::  +get-json: one GET through iris, no body and no bearer header (the
::  telegram API takes a GET like a POST), under the same timer
::
++  get-json
  |=  [url=@t timeout=@dr wire=@ta]
  =/  m  (fiber:fiber:nexus ,[status=@ud body=@t secs=@ud])
  ^-  form:m
  (fetch-json [%'GET' url ~ ~] timeout wire)
::  +fetch-json: the request and its answer, what +post-json and
::  +get-json share
::
++  fetch-json
  |=  [=request:http timeout=@dr wire=@ta]
  =/  m  (fiber:fiber:nexus ,[status=@ud body=@t secs=@ud])
  ^-  form:m
  ;<  t0=@da  bind:m  get-time:io
  ;<  ~  bind:m  (send-request:io request)
  ;<  ~  bind:m  (set-timer:io /[wire] (add t0 timeout))
  ::  iris's answer carries nothing that names its request, so a late
  ::  answer to one that timed out would be taken as this one's. An
  ::  answer shaped for another endpoint is skipped as such: the
  ::  decider answers with answers, the model with choices or an error.
  ::  ponytail: two late answers from one endpoint still cross; the
  ::  kernel handing back the request's wire would end it.
  =/  fits
    |=  resp=client-response:iris
    ^-  ?
    ?.  ?=(%finished -.resp)  &
    %^  answer-fits:orr  wire  status-code.response-header.resp
    ?~(full-file.resp '' q.data.u.full-file.resp)
  ;<  res=[why=@t r=(unit client-response:iris)]  bind:m
    =/  mr  (fiber:fiber:nexus ,[why=@t r=(unit client-response:iris)])
    |-  ^-  form:mr
    ;<  step=(each [why=@t r=(unit client-response:iris)] ~)  bind:mr
      |=  input:fiber:nexus
      :+  ~  q.state
      ?+  in  [%skip ~]
          ~  [%wait ~]
          [~ %veto *]  [%done %& 'the iris road is refused: approve it on the permits page' ~]
          [~ %poke * *]
        ?:  =([/ %timer-wake] p.sage.u.in)
          ?.(=(/[wire] !<(path q.sage.u.in)) [%skip ~] [%done %& 'no answer before the timer' ~])
        ?.  =([/ %http-response] p.sage.u.in)  [%skip ~]
        =/  resp=client-response:iris  !<(client-response:iris q.sage.u.in)
        ?:  ?=(%cancel -.resp)  [%done %& 'the request was cancelled' ~]
        ::  consume %progress chunks and mismatched late answers rather than
        ::  aborting early or leaving them in the skip queue
        ?.  ?=(%finished -.resp)  [%done %| ~]
        ?.  (fits resp)  [%done %| ~]
        [%done %& '' `resp]
      ==
    ?:  ?=(%| -.step)  $
    (pure:mr p.step)
  ;<  ~  bind:m  (cancel-timer:io /[wire])
  ;<  t1=@da  bind:m  get-time:io
  =/  secs=@ud  (div (sub t1 t0) ~s1)
  ?~  r.res  (pure:m [0 why.res secs])
  =/  resp=client-response:iris  u.r.res
  ?.  ?=(%finished -.resp)  (pure:m [0 'not finished' secs])
  =/  body=@t  ?~(full-file.resp '' q.data.u.full-file.resp)
  (pure:m [status-code.response-header.resp body secs])
::  +ask-model: one POST to the model, ten minutes at most
::
++  ask-model
  |=  [cfg=config:orr parts=(list @t)]
  =/  m  (fiber:fiber:nexus ,[status=@ud body=@t secs=@ud])
  ^-  form:m
  (call-model 0 cfg system-prompt:orr parts ~m10 %model)
::  +ask-decider: one decisions call at the model host with the
::  generator's key and provider rule; ~ when it fails, so a decider that
::  cannot answer decides nothing
::
++  ask-decider
  |=  [cfg=config:orr body=json]
  =/  m  (fiber:fiber:nexus ,(unit json))
  ^-  form:m
  ?:  =('' api-key.cfg)  (pure:m ~)
  ::  the vendor's decision model when Armillary names one (version 96)
  ;<  gen-j=json  bind:m  (read-json (rf 0 / %'generator.json'))
  =/  model=@t  =/(d=@t (gs:orr gen-j 'decider_model') ?:(=('' d) 'typesafe/jev-1.13' d))
  =/  full=json
    %^  set-key:orr  (set-key:orr body 'model' s+model)
      'provider'
    (pairs:enjs:format ~[['zdr' b+&]])
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    (post-json (decider-url:orr url.cfg) api-key.cfg full ~s30 %decider)
  ?.  =(200 status.got)  (pure:m ~)
  =/  resp=json  (fall (de:json:html body.got) ~)
  =/  answers=json  (gj:orr resp 'answers')
  (pure:m ?.(?=([%o *] answers) ~ `answers))
::  +do-set-generator: merge the owner's generator settings over the
::  stored ones. A blank or missing api_key keeps the stored key, so the
::  page can save every other field without holding the secret; a JSON
::  null clears it. While it follows Armillary, the offer's address and
::  key are not stored (+gen-save). Settings are not model state: the
::  beacon does not move.
::
++  do-set-generator
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  doc=json  (gj:orr jon 'doc')
  ?.  ?=([%o *] doc)  (refuse 'set-generator' 'doc: expected an object')
  ;<  cur=json  bind:m  (read-json (rf 0 / %'generator.json'))
  ;<  offer=(unit json)  bind:m  armillary-offer
  =/  merged=json  (gen-save:orr cur offer p.doc)
  ;<  ~  bind:m  (over:io (rf 0 / %'generator.json') [[/ %json] merged])
  ;<  ~  bind:m  (note-by 'set-generator' & '' 'owner')
  (pure:m |)
::  +armillary-offer: this ship's Armillary's app-inference.json, or ~
::  when Armillary is not installed or the owner refused orrery the file
::
++  armillary-offer
  =/  m  (fiber:fiber:nexus ,(unit json))
  ^-  form:m
  ;<  base=(unit path)  bind:m  armillary-base
  ?~  base  (pure:m ~)
  ;<  vw=(unit view:nexus)  bind:m
    (peek-soft:io [%& %& u.base %'app-inference.json'] ~)
  ?.  ?=([~ %file *] vw)  (pure:m ~)
  =/  jon=(unit json)  (mole |.(!<(json (need-vase:tarball sang.u.vw))))
  ?~  jon  (pure:m ~)
  ?.  ?=([%o *] u.jon)  (pure:m ~)
  ::  a fresh Armillary's file is {}: it offers nothing yet
  ?~  p.u.jon  (pure:m ~)
  (pure:m jon)
::  +gen-doc: generator.json as a model call reads it, the offer's address
::  and key laid in while it follows (+gen-live), so a rotated key is
::  used at once and the vendor's key is never stored
::
++  gen-doc
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf up / %'generator.json'))
  ;<  offer=(unit json)  bind:m  armillary-offer
  (pure:m (gen-live:orr doc offer))
::  +search-doc: search.json as a place lookup reads it, the offer's
::  proxy address and key laid in while it follows (version 106)
::
++  search-doc
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf up / %'search.json'))
  ;<  offer=(unit json)  bind:m  armillary-offer
  (pure:m (creds-live:orr 'search' doc offer))
::  +do-follow-armillary: Armillary's offer laid over each setting that
::  follows, and over those named in .attach, which follow again. Only
::  a setting that changes is written. Settings are not model state:
::  the beacon does not move.
::
++  do-follow-armillary
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  offer=json  (gj:orr jon 'offer')
  ?.  ?=([%o *] offer)  (refuse 'follow-armillary' 'offer: expected an object')
  =/  attach=(set @t)  (sy (strings:orr (ga:orr jon 'attach')))
  =/  todo  armillary-files:orr
  =|  moved=(list @t)
  |-
  ?~  todo
    ?~  moved  (pure:m |)
    ;<  ~  bind:m  (note 'follow-armillary' & (rap 3 (join ', ' (flop moved))))
    (pure:m |)
  ;<  cur=json  bind:m  (read-json (rf 0 / file.i.todo))
  =/  next=json  (armillary-apply:orr name.i.todo cur offer (~(has in attach) name.i.todo))
  ?:  =(next cur)  $(todo t.todo)
  ;<  ~  bind:m  (over:io (rf 0 / file.i.todo) [[/ %json] next])
  $(todo t.todo, moved [name.i.todo moved])
::  +serve-armillary: whether this ship's Armillary offers anything,
::  and per setting whether it follows and the model it runs
::
++  serve-armillary
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  offer=(unit json)  bind:m  armillary-offer
  ;<  docs=(list [name=@t doc=json])  bind:m  (armillary-docs armillary-files:orr)
  (send-json eyre-id 200 (armillary-state:orr offer docs))
++  armillary-docs
  |=  todo=(list [name=@t file=@ta])
  =/  m  (fiber:fiber:nexus ,(list [name=@t doc=json]))
  ^-  form:m
  ?~  todo  (pure:m ~)
  ;<  doc=json  bind:m  (read-json (rf 1 / file.i.todo))
  ;<  rest=(list [name=@t doc=json])  bind:m  (armillary-docs t.todo)
  (pure:m [[name.i.todo doc] rest])
::  +serve-armillary-follow: "Use Armillary AI defaults", from the page
::  or from Talon: every setting follows again, or the one named in
::  .feature. 409 says why there is nothing to follow.
::
++  serve-armillary-follow
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  one=@t  (gs:orr jon 'feature')
  =/  names=(list @t)  (turn armillary-files:orr |=([n=@t f=@ta] n))
  ?.  |(=('' one) (lien names |=(n=@t =(n one))))
    (send-err eyre-id 400 'feature: not a setting that follows armillary')
  ;<  base=(unit path)  bind:m  armillary-base
  ?~  base  (send-err eyre-id 409 'armillary: not installed on this ship')
  ;<  offer=(unit json)  bind:m  armillary-offer
  ?~  offer
    %^  send-err  eyre-id  409
    'armillary: orrery may not read it yet; approve orrery reading armillary on the permits page'
  =/  attach=(list @t)  ?:(=('' one) names ~[one])
  =/  op=json
    %-  pairs:enjs:format
    :~  ['op' s+'follow-armillary']
        ['offer' u.offer]
        ['attach' a+(turn attach |=(n=@t s+n))]
    ==
  %^  write-then  eyre-id  op
  ::  the writer takes the poke before it writes: wait for the files,
  ::  two seconds at most, then answer what they say
  =/  tries=@ud  10
  |-
  ;<  docs=(list [name=@t doc=json])  bind:m  (armillary-docs armillary-files:orr)
  =/  done=?
    %+  levy  docs
    |=  [n=@t d=json]
    |(!(lien attach |=(a=@t =(a n))) !=(b+| (gj:orr d 'follow_armillary')))
  ?:  |(done =(0 tries))  (send-json eyre-id 200 (armillary-state:orr offer docs))
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (send-wait:io (add now ~s0..3333))
  ;<  ~  bind:m  (take-wake:io ~)
  $(tries (dec tries))
::  +do-set-travel: merge the time-to-leave settings over the stored
::  ones; a blank or missing token keeps the stored one, a null clears it
::
++  do-set-travel
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  doc=json  (gj:orr jon 'doc')
  ?.  ?=([%o *] doc)  (refuse 'set-travel' 'doc: expected an object')
  ;<  base=(map @t json)  bind:m  (read-map (rf 0 / %'travel.json'))
  =/  merged=json  [%o (merge-settings:orr base p.doc (sy ~['token']))]
  ;<  ~  bind:m  (over:io (rf 0 / %'travel.json') [[/ %json] merged])
  ;<  ~  bind:m  (note-by 'set-travel' & '' 'owner')
  ;<  ~  bind:m  (nudge 0 %'leave.sig')
  (pure:m |)
::  +do-set-search: the place lookups' settings, merged; a blank key keeps
::  the stored one; the places loop wakes to take them (version 87)
::
++  do-set-search
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  doc=json  (gj:orr jon 'doc')
  ?.  ?=([%o *] doc)  (refuse 'set-search' 'doc: expected an object')
  ;<  cur=json  bind:m  (read-json (rf 0 / %'search.json'))
  ;<  offer=(unit json)  bind:m  armillary-offer
  ;<  ~  bind:m  (over:io (rf 0 / %'search.json') [[/ %json] (creds-save:orr 'search' cur offer p.doc)])
  ;<  ~  bind:m  (note-by 'set-search' & '' 'owner')
  ;<  ~  bind:m  (nudge 0 %'parks.sig')
  (pure:m |)
::  +do-set-outdoors: the weather and parks settings, merged; both
::  loops wake to take them (version 76)
::
++  do-set-outdoors
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  b=?  bind:m  (do-set-merged jon %'outdoors.json' 'set-outdoors')
  ;<  ~  bind:m  (nudge 0 %'weather.sig')
  ;<  ~  bind:m  (nudge 0 %'parks.sig')
  (pure:m b)
::  +do-set-telegram: merge the owner's reader settings over the stored
::  ones. A blank or missing token or webhook secret keeps the stored
::  one, so the page can save every other field without holding either
::  secret; a JSON null clears it. A secret shorter than 16 bytes is
::  refused: that header is all that stands between Telegram's updates
::  and anyone else's. A token that differs from the stored one is a
::  new bot, whose update ids start over: the record's update_id goes
::  to 0 so the hook does not drop them as seen. Settings are not model
::  state: no beacon bump.
::
++  do-set-telegram
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  doc=json  (gj:orr jon 'doc')
  ?.  ?=([%o *] doc)  (refuse 'set-telegram' 'doc: expected an object')
  ?:  (short-secret:orr doc)  (refuse 'set-telegram' 'secret: 16 bytes at least')
  ;<  base=(map @t json)  bind:m  (read-map (rf 0 / %'telegram.json'))
  =/  merged=(map @t json)  (settings-merge:orr 'set-telegram' base p.doc)
  ;<  ~  bind:m  (over:io (rf 0 / %'telegram.json') [[/ %json] [%o merged]])
  =/  token=@t  (gs:orr doc 'token')
  ;<  ~  bind:m
    =/  n  (fiber:fiber:nexus ,~)
    ^-  form:n
    ?:  |(=('' token) =(token (gs:orr [%o base] 'token')))  (pure:n ~)
    ;<  last=json  bind:n  (read-json (rf 0 / %'telegram-last.json'))
    %+  over:io  (rf 0 / %'telegram-last.json')
    [[/ %json] (set-key:orr last 'update_id' (numb:enjs:format 0))]
  ;<  ~  bind:m  (note 'set-telegram' & '')
  (pure:m |)
::  +do-set-chat: merge the owner's chat reader settings over the stored
::  ones. There is no secret: a key given replaces its value whole, a
::  key left out keeps it. Settings are not model state: no beacon bump.
::
++  do-set-chat
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  doc=json  (gj:orr jon 'doc')
  ?.  ?=([%o *] doc)  (refuse 'set-chat' 'doc: expected an object')
  ;<  base=(map @t json)  bind:m  (read-map (rf 0 / %'chat.json'))
  =/  merged=(map @t json)  (settings-merge:orr 'set-chat' base p.doc)
  ;<  ~  bind:m
    (over:io (rf 0 / %'chat.json') [[/ %json] [%o merged]])
  ::  the owner emptying both lists means it: nothing to flag (version 111)
  =/  emptied=?
    ?&  |((~(has by p.doc) 'dms') (~(has by p.doc) 'channels'))
        =(~ dms:(de-chat-config:orr [%o merged]))
        =(~ channels:(de-chat-config:orr [%o merged]))
    ==
  ;<  ~  bind:m
    ?.  emptied  (pure:(fiber:fiber:nexus ,~) ~)
    (over:io (rf 0 / %'chat-lists-seen.json') [[/ %json] [%o ~]])
  ;<  ~  bind:m  (note 'set-chat' & '')
  (pure:m |)
::  +do-set-mail, +do-set-doc: a settings document merged over the
::  stored one, like the chat's
::
++  do-set-mail
  |=  jon=json
  (do-set-merged jon %'mail.json' 'set-mail')
++  do-set-merged
  |=  [jon=json file=@ta op=@t]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  doc=json  (gj:orr jon 'doc')
  ?.  ?=([%o *] doc)  (refuse op 'doc: expected an object')
  ;<  base=(map @t json)  bind:m  (read-map (rf 0 / file))
  ;<  ~  bind:m
    (over:io (rf 0 / file) [[/ %json] [%o (settings-merge:orr op base p.doc)]])
  ;<  ~  bind:m  (note op & '')
  (pure:m |)
::  +serve-read: text a client hands the ship to read (version 59): a
::  web page, a note, anything the owner wants read the way a message
::  is. It is kept in the read inbox as its own grub and the request
::  answers at once with the item's id; the read fiber reads it. The
::  text is what is read; the title heads it; the source is the page
::  (its url) or what the client names; who is the body the text is
::  spoken by (the owner unless said, since the owner chose to hand it
::  in); at is when the text was written, else now.
::
++  serve-read
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  =/  text=@t  (trim-cord:orr (gs:orr jon 'text'))
  ?:  =('' text)  (send-err eyre-id 400 'text: required')
  ?:  (gth (met 3 text) 65.536)  (send-err eyre-id 413 'text: over 64 KB')
  ;<  cfg-j=json  bind:m  (read-json (rf 1 / %'read.json'))
  ?.  enabled:(de-mail-config:orr cfg-j)
    (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['dropped' s+'the read channel is off']]))
  ;<  now=@da  bind:m  get-time:io
  =/  src=json  (gj:orr jon 'source')
  =/  kind=@t  =/(k (gs:orr src 'kind') ?:(=('' k) 'web' k))
  =/  sid=@t  (gs:orr src 'id')
  =/  who=@t  =/(w (gs:orr jon 'who') ?:(=('' w) 'person/me' w))
  =/  at=@da  (fall (de-iso:orr (gs:orr jon 'at')) now)
  =/  id=@t  (rap 3 (crip ((d-co:co 13) (ms-of:orr now))) '-' (scot %ux (end [3 4] (sham text now))) ~)
  =/  item=json
    %-  pairs:enjs:format
    :~  ['id' s+id]
        ['text' s+text]
        ['title' s+(trim-cord:orr (gs:orr jon 'title'))]
        ['source' (pairs:enjs:format ~[['kind' s+kind] ['id' s+?:(=('' sid) id sid)]])]
        ['who' s+who]
        ['at' s+(en-iso:orr at)]
        ['by' s+by.act]
        ['scope' ?~(scope.act ~ (en-scope:orr u.scope.act))]
        ['facts_only' b+=([%b %.y] (gj:orr jon 'facts_only'))]
    ==
  ;<  *  bind:m  (make-soft:io (rf 1 /read-inbox `@ta`id) |+[[[/ %json] item] ~])
  ;<  ~  bind:m  (over:io (rf 1 /read-inbox %rev) [[/ %json] (numb:enjs:format (ms-of:orr now))])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['id' s+id]]))
::  +serve-read-drop: DELETE /api/read/<id>, the owner drops one waiting
::  (or set-aside) item from the read inbox, so a text the model cannot
::  read is not retried for ever
::
++  serve-read-drop
  |=  [eyre-id=@ta id=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?:  |(=('' id) =(%rev id))  (send-err eyre-id 400 'an id is required')
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 /read-inbox id))
  ?.  ex  (send-err eyre-id 404 'no such read item')
  =/  op=json  (pairs:enjs:format ~[['op' s+'drop-read'] ['id' s+id]])
  %^  write-then  eyre-id  op
  (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id] ['ok' b+&]]))
++  serve-read-settings
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / %'read.json'))
  (send-json eyre-id 200 (en-mail-config:orr (de-mail-config:orr doc)))
++  serve-mail
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / %'mail.json'))
  (send-json eyre-id 200 (en-mail-config:orr (de-mail-config:orr doc)))
::  +serve-chat: the chat reader's settings, as stored, normalised
::
++  serve-chat
  |=  [eyre-id=@ta act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / %'chat.json'))
  =/  c=chat-config:orr  (de-chat-config:orr doc)
  ::  the people map names person bodies: a key without the person kind
  ::  sees none of it, as its view shows no person
  =?  people.c  &(?=(^ scope.act) !(kind-in-scope:orr u.scope.act %person))  ~
  (send-json eyre-id 200 (en-chat-config:orr c))
::  +serve-chat-dms, +serve-chat-channels: what the groups desk holds,
::  for the card to offer, each item its id and a name a person would
::  know it by: a DM's ship with the nickname the owner's contact book
::  gives it (tlon-apps desk/lib/contacts/json-1.hoon: the book is a
::  map from ship to [contact mod], a value {type, value}), a channel's
::  nest with its group's title and its own (desk/lib/groups-json.hoon
::  v9 +groups: a map from flag to a group with meta and channels, each
::  channel with meta). An absent desk or a refused road answers an
::  empty list with a note, never an error, since the card renders
::  either way.
::
++  serve-chat-dms
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  live=(unit ?)  bind:m  groups-live
  ?~  live  (send-list eyre-id ~ 'the /sys/scry/ road is refused')
  ?.  u.live  (send-list eyre-id ~ 'groups desk not installed')
  ;<  got=[items=(list [id=@t name=@t]) note=@t]  bind:m  dm-list
  (send-list eyre-id items.got note.got)
++  serve-chat-channels
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  live=(unit ?)  bind:m  groups-live
  ?~  live  (send-list eyre-id ~ 'the /sys/scry/ road is refused')
  ?.  u.live  (send-list eyre-id ~ 'groups desk not installed')
  ;<  got=[items=(list [id=@t name=@t]) note=@t]  bind:m  channel-list
  (send-list eyre-id items.got note.got)
::  +serve-chat-lists: both lists in one pass (version 57), for the
::  page: the groups desk found once, each list under its own key
::
++  serve-chat-lists
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  lists=json  bind:m  chat-lists
  (send-json eyre-id 200 lists)
++  chat-lists
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  =/  both
    |=  [d=[items=(list [id=@t name=@t]) note=@t] c=[items=(list [id=@t name=@t]) note=@t]]
    ^-  json
    (pairs:enjs:format ~[['dms' (list-json d)] ['channels' (list-json c)]])
  ;<  live=(unit ?)  bind:m  groups-live
  ?~  live  (pure:m (both [~ 'the /sys/scry/ road is refused'] [~ 'the /sys/scry/ road is refused']))
  ?.  u.live  (pure:m (both [~ 'groups desk not installed'] [~ 'groups desk not installed']))
  ;<  d=[items=(list [id=@t name=@t]) note=@t]  bind:m  dm-list
  ;<  c=[items=(list [id=@t name=@t]) note=@t]  bind:m  channel-list
  (pure:m (both d c))
::  +serve-correct: POST /api/correct {subject, attr, value, why}: strike
::  a fact everywhere it is said, and keep it struck. The owner, or a key
::  with write that may write the subject's kind.
::
++  serve-correct
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  req  (de-correct:orr jon now)
  ?:  ?=(%| -.req)  (send-err eyre-id 400 p.req)
  =/  pk  (parse-bid:orr subject.p.req)
  ?~  pk  (send-err eyre-id 400 'subject: bad')
  ::  a key strikes only what it could have observed: its kinds, no
  ::  sensitive attribute its scope does not name, no ref out of scope
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  =/  as-obs=json
    %-  pairs:enjs:format
    :~  :-  'observations'
        :-  %a
        :~  %-  pairs:enjs:format
            ~[['subject' s+subject.p.req] ['attr' s+attr.p.req] ['value' (gj:orr jon 'value')]]
    ==  ==
  =/  denied=(unit @t)  (deny-observe act as-obs policy)
  ?^  denied  (send-err eyre-id 403 u.denied)
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body))
  ?.  ex  (send-err eyre-id 404 (cat 3 'no such body ' subject.p.req))
  =/  who=@t  by.act
  =/  op=json
    %-  pairs:enjs:format
    :~  ['op' s+'correct']  ['subject' s+subject.p.req]  ['attr' s+attr.p.req]
        ['value' (gj:orr jon 'value')]  ['why' s+why.p.req]  ['by' s+who]
    ==
  %^  write-then  eyre-id  op
  (send-json eyre-id 200 (en-correction:orr p.req(by who)))
::  +serve-corrections, +serve-uncorrect: the facts the owner struck, and
::  one taken back by its id
::
++  serve-corrections
  |=  [eyre-id=@ta act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cs=json  bind:m  (read-json (rf 1 / %'corrections.json'))
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  (send-json eyre-id 200 a+(turn (corrections-for:orr act (de-corrections:orr cs) (hidden-for act policy)) en-correction:orr))
++  serve-uncorrect
  |=  [eyre-id=@ta id=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cs=json  bind:m  (read-json (rf 1 / %'corrections.json'))
  ?:  =(cs (drop-correction:orr cs id))  (send-err eyre-id 404 (cat 3 'no correction ' id))
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'uncorrect'] ['id' s+id]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id] ['ok' b+&]]))
::  +serve-instruct: POST /api/instruct {text, action, about, apply}: the
::  owner's words turned by the model into actions that do them (strike
::  a fact, state one, merge two bodies, keep a preference, or something
::  to do), filed as proposals, or approved at once with apply. The
::  owner, or a key with write; under the day's model calls, counted.
::
++  serve-instruct
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'expected an object')
  =/  text=@t  (trim-cord:orr (gs:orr jon 'text'))
  ?:  =('' text)  (send-err eyre-id 400 'text: required')
  ?:  (gth (met 3 text) 2.000)  (send-err eyre-id 400 'text: over 2000 bytes')
  ::  apply approves what the model made at once, as the owner's own
  ::  word: a key's actions wait for the owner (security audit)
  ?:  &(?=(^ scope.act) ?=([~ %b %.y] (~(get by p.jon) 'apply')))
    (send-err eyre-id 403 'apply is the owner\'s')
  ;<  now=@da  bind:m  get-time:io
  ;<  cfg-j=json  bind:m  (gen-doc 1)
  =/  cfg=config:orr  (de-config:orr cfg-j)
  ;<  ready=?  bind:m  (model-ready 1 cfg)
  ?.  ready  (send-err eyre-id 503 'no model configured (enable Reins or set an API key)')
  ;<  gl=json  bind:m  (read-json (rf 1 / %'generator-last.json'))
  ?:  (gte (day-count:orr gl 'calls_today' now) max-daily.cfg)  (send-err eyre-id 429 'the day\'s model calls are spent')
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ;<  all0=(list loaded:orr)  bind:m  (load-current 1 (multi-of:orr schema))
  ;<  acts0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  =/  seen  (view-of act all0 acts0 (hidden-for act policy))
  =/  aid=@t  (gs:orr jon 'action')
  =/  answering=(unit [id=@ta a=action:orr])
    ?:  =('' aid)  ~
    (bind (act-of acts.seen aid) |=(a=action:orr [`@ta`aid a]))
  =/  about=(set @t)
    %-  sy
    %+  weld  (strings:orr (ga:orr jon 'about'))
    ?~(answering ~ ~(tap in about.a.u.answering))
  =/  multi=(set @t)  (multi-of:orr schema)
  ;<  rules=(list @t)  bind:m  lattice-rules
  =/  ctx=reader-ctx:orr  (instruct-ctx:orr (reader-context:orr all.seen (with-rules:orr schema rules) now) schema)
  =/  focus=(list loaded:orr)  (instruct-focus:orr all.seen about text)
  =/  tz=@t  (owner-zone:orr all0 multi now timezone.cfg)
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    %:  call-model
      1  cfg  instruct-prompt:orr
      (instruct-user:orr ctx focus multi answering text now tz)
      ~m2  %instruct
    ==
  ;<  ~  bind:m  (count-call 1 now (gj:orr (fall (de:json:html body.got) ~) 'usage'))
  ?.  =(200 status.got)
    %^  send-err  eyre-id  502
    ?:  =(0 status.got)  (cat 3 'no answer from the model: ' body.got)
    (rap 3 'the model answered ' (crip (a-co:co status.got)) ~)
  =/  ans  (answer-of:orr (fall (de:json:html body.got) [%o ~]))
  ?:  ?=(%| -.ans)  (send-err eyre-id 502 p.ans)
  =/  parsed=(unit json)  (parse-answer:orr text.p.ans)
  ?~  parsed  (send-err eyre-id 502 'the model answered without JSON')
  =/  who=@t  by.act
  =/  out  (de-instruct:orr u.parsed (sy (turn all.seen |=(l=loaded:orr id.l))) now who)
  ::  a key files only what it could have filed through /act: the kinds
  ::  its scope names, about and naming what it can see, writing what it
  ::  could write (security audit)
  ;<  kept=(list json)  bind:m
    =/  n  (fiber:fiber:nexus ,(list json))
    ?~  scope.act  (pure:n acts.out)
    =/  todo=(list json)  acts.out
    =|  ok=(list json)
    |-  ^-  form:n
    ?~  todo  (pure:n (flop ok))
    =/  d  (de-action:orr (fill-act-as:orr i.todo now who) now who)
    ?:  ?=(%| -.d)  $(todo t.todo)
    ;<  no=(unit [code=@ud why=@t])  bind:n  (key-act-refusal act p.d policy)
    $(todo t.todo, ok ?~(no [i.todo ok] ok))
  =/  left=@ud  (sub (lent acts.out) (lent kept))
  =?  notes.out  (gth left 0)
    (snoc notes.out (rap 3 (crip (a-co:co left)) ' action(s) left out: beyond this key\'s scope' ~))
  ::  each says why: the words it was made from
  =/  said=@t  (quoted:orr ?:(owner.act 'You said' (cat 3 by.act ' said')) text)
  =/  items=(list json)  (turn kept |=(j=json (with-why:orr j said)))
  ;<  still=?  bind:m  rpc-still-paired
  ?.  still  (send-err eyre-id 403 'co-owner access revoked')
  ;<  ~  bind:m  (file-batch 1 items)
  ;<  filed=[views=(list json) notes=(list @t)]  bind:m  (extras-filed items now who act)
  ::  apply: the owner's own words, so the actions are approved at once
  ;<  ~  bind:m
    ?.  ?=([~ %b %.y] (~(get by p.jon) 'apply'))  (pure:(fiber:fiber:nexus ,~) ~)
    %+  poke-each  1
    %+  turn  views.filed
    |=(v=json (pairs:enjs:format ~[['op' s+'set-action'] ['id' s+(gs:orr v 'id')] ['status' s+'approved'] ['note' s+''] ['by' s+who]]))
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['ok' b+&]
      ['reply' s+reply.out]
      ['actions' a+views.filed]
      ['note' s+(join-cords:orr '\0a' (weld notes.out notes.filed))]
  ==
::  +serve-unalias: POST /api/unalias {id, alias}: one alias off a body,
::  the owner's alone
::
++  serve-unalias
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  =/  alias=@t  (trim-cord:orr (gs:orr jon 'alias'))
  ?:  =('' alias)  (send-err eyre-id 400 'alias: required')
  =/  pk  (parse-bid:orr id)
  ?~  pk  (send-err eyre-id 400 'id: bad')
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body))
  ?.  ex  (send-err eyre-id 404 (cat 3 'no such body ' id))
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'unalias'] ['id' s+id] ['alias' s+alias]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id] ['alias' s+alias] ['ok' b+&]]))
::  +serve-preferences, +serve-set-preferences: the owner's style and
::  standing preferences alone, which a client with write (Talon) may
::  change without being handed the whole schema: GET and PUT
::  /api/preferences. A PUT answers what the schema will hold.
::
++  serve-preferences
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  (send-json eyre-id 200 (preferences-json:orr schema))
++  serve-set-preferences
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  req  (de-preferences:orr jon)
  ?:  ?=(%| -.req)  (send-err eyre-id 400 p.req)
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  =/  op=json
    %-  pairs:enjs:format
    %+  weld
      ^-  (list [@t json])
      ~[['op' s+'set-preferences'] ['by' s+by.act]]
    %+  weld
      ^-  (list [@t json])
      ?~(style.p.req ~ ~[['style' s+u.style.p.req]])
    ^-  (list [@t json])
    ?~(prefs.p.req ~ ~[['preferences' a+(turn u.prefs.p.req |=(t=@t `json`s+t))]])
  %^  write-then  eyre-id  op
  (send-json eyre-id 200 (preferences-json:orr (with-preferences:orr schema style.p.req prefs.p.req)))
::  +serve-settings: everything the settings page shows, in one answer,
::  each document as its own route answers it: one request for the
::  page, where seventeen took forty seconds on the owner's ship. With
::  ?lists=no the chat lists are left out: they are over half its time
::  and one tab shows them (version 161)
::
++  serve-settings
  |=  [eyre-id=@ta args=quay:eyre]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  doc  |=(n=@ta (read-json (rf 1 / n)))
  ;<  schema=json  bind:m  (doc %'schema.json')
  ;<  policy=json  bind:m  (doc %'policy.json')
  ;<  generator=json  bind:m  (doc %'generator.json')
  ;<  generator-last=json  bind:m  (doc %'generator-last.json')
  ;<  home-all=(list loaded:orr)  bind:m  (load-bodies 1)
  ;<  home-now=@da  bind:m  get-time:io
  ;<  reconcile-last=json  bind:m  (doc %'reconcile-last.json')
  ;<  telegram=json  bind:m  (doc %'telegram.json')
  ;<  telegram-last=json  bind:m  (doc %'telegram-last.json')
  ;<  exec-last=json  bind:m  (doc %'exec-last.json')
  ;<  chat=json  bind:m  (doc %'chat.json')
  ;<  chat-last=json  bind:m  (doc %'chat-last.json')
  ;<  chat-seen=json  bind:m  (doc %'chat-lists-seen.json')
  ;<  calendar-last=json  bind:m  (doc %'calendar-events-last.json')
  ;<  mail=json  bind:m  (doc %'mail.json')
  ;<  mail-last=json  bind:m  (doc %'mail-last.json')
  ;<  brief-last=json  bind:m  (doc %'brief-last.json')
  ;<  read=json  bind:m  (doc %'read.json')
  ;<  read-last=json  bind:m  (doc %'read-last.json')
  ;<  corrections=json  bind:m  (doc %'corrections.json')
  ;<  travel=json  bind:m  (doc %'travel.json')
  ;<  leave-last=json  bind:m  (doc %'leave-last.json')
  ;<  pos=json  bind:m  (doc %'position.json')
  ;<  review-last=json  bind:m  (doc %'review-last.json')
  ;<  health=json  bind:m  (doc %'health.json')
  ;<  work=json  bind:m  (doc %'work.json')
  ;<  nudge-last=json  bind:m  (doc %'nudge-last.json')
  ;<  rhythm=json  bind:m  (doc %'rhythm.json')
  ;<  outdoors=json  bind:m  (doc %'outdoors.json')
  ;<  weather=json  bind:m  (doc %'weather.json')
  ;<  parks-last=json  bind:m  (doc %'parks-last.json')
  ;<  search=json  bind:m  (doc %'search.json')
  ;<  search-last=json  bind:m  (doc %'search-last.json')
  ;<  browsing=json  bind:m  (doc %'browsing.json')
  ;<  browsing-last=json  bind:m  (doc %'browsing-last.json')
  ;<  browsing-interests=json  bind:m  (doc %'browsing-interests.json')
  ;<  reins-work=json  bind:m  (doc %'reins-work.json')
  ;<  reins-work-last=json  bind:m  (doc %'reins-work-last.json')
  ;<  offer=(unit json)  bind:m  armillary-offer
  ;<  lists=json  bind:m
    =/  mj  (fiber:fiber:nexus ,json)
    ?:  =(`'no' (get-key:kv:html-utils 'lists' args))  (pure:mj ~)
    chat-lists
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['reasons' a+(turn (scag 30 (reason-counts:orr acts)) |=([r=@t n=@ud l=@da] (pairs:enjs:format ~[['reason' s+r] ['count' (numb:enjs:format n)] ['last' (en-time:orr l)]])))]
      :-  'tally'
      :-  %a
      %+  turn  (proposal-tally:orr acts)
      |=  t=tally-row:orr
      %-  pairs:enjs:format
      :~  ['by' s+by.t]  ['kind' s+kind.t]  ['kept' (numb:enjs:format kept.t)]  ['dismissed' (numb:enjs:format dismissed.t)]
          ['reasoned' (numb:enjs:format reasoned.t)]  ['waiting' (numb:enjs:format waiting.t)]  ['failed' (numb:enjs:format failed.t)]
      ==
      ['schema' schema]
      ['policy' policy]
      ::  the home zone the times are read in, '' when none the ship can
      ::  render is set (then every time is UTC): the card says so
      :-  'generator'
      %^  set-key:orr  (en-config-masked:orr (de-config:orr (gen-live:orr generator offer)))
        'home_zone'
      =/  z=@t  =/(f=@t (attr-text:orr home-all (multi-of:orr schema) home-now 'person/me' 'timezone') ?:(=('' f) timezone:(de-config:orr generator) f))
      s+?:((~(has by zones:orr) z) z '')
      ['generator_last' generator-last]
      ['reconcile_last' reconcile-last]
      ['telegram' (en-tg-config-masked:orr (de-tg-config:orr telegram))]
      ['telegram_last' telegram-last]
      ['exec_last' exec-last]
      ['chat' (en-chat-config:orr (de-chat-config:orr chat))]
      ['chat_last' (set-key:orr chat-last 'lists_seen' chat-seen)]
      ['chat_lists' lists]
      ['calendar_last' calendar-last]
      ['mail' (en-mail-config:orr (de-mail-config:orr mail))]
      ['mail_last' mail-last]
      ['brief_last' brief-last]
      ['read' (en-mail-config:orr (de-mail-config:orr read))]
      ['read_last' read-last]
      ['corrections' a+(turn (de-corrections:orr corrections) en-correction:orr)]
      :-  'travel'
      %^  set-key:orr  (en-travel-config-masked:orr (de-travel-config:orr travel))
        'position_at'
      ?:(=('' (gs:orr pos 'at')) ~ s+(gs:orr pos 'at'))
      ['travel_last' leave-last]
      ['review_last' review-last]
      ['health_days' (numb:enjs:format ?:(?=([%o *] health) ~(wyt by p.health) 0))]
      ['health_last' (newest-day:orr health)]
      ['work_last' (newest-day:orr work)]
      ['nudge_last' nudge-last]
      ['rhythm' (en-rhythm-doc:orr rhythm)]
      ['outdoors' (en-outdoors:orr (de-outdoors:orr outdoors))]
      ['weather_last' (pairs:enjs:format ~[['forecast_at' s+(gs:orr weather 'forecast_at')] ['note' s+(gs:orr weather 'note')] ['alerts' (numb:enjs:format (lent (ga:orr weather 'alerts')))]])]
      ['parks_last' parks-last]
      ['search' (en-search-masked:orr (de-search:orr (creds-live:orr 'search' search offer)))]
      ['search_last' (del-key:orr search-last 'seen')]
      ['browsing' (en-browsing-config:orr (de-browsing-config:orr browsing))]
      ['browsing_last' browsing-last]
      ['browsing_interests' browsing-interests]
      ['reins_work' (en-reins-work-config:orr (de-reins-work-config:orr reins-work))]
      ['reins_work_last' reins-work-last]
      :-  'armillary'
      %+  armillary-state:orr  offer
      :~  ['generator' generator]  ['mail' mail]  ['chat' chat]
          ['telegram' telegram]  ['read' read]  ['search' search]
          ['browsing' browsing]  ['reins_work' reins-work]
      ==
  ==
++  list-json  list-json:orr
::  +contacts-book: the owner's Tlon contact book as JSON, or why not
::
++  contacts-book
  =/  m  (fiber:fiber:nexus ,(each json @t))
  ^-  form:m
  ;<  has-book=(unit ?)  bind:m  (scry-loob /gu/contacts/$)
  ?.  (fall has-book |)  (pure:m [%| 'no contacts agent'])
  (scry-json /gx/contacts/v1/book/json)
++  dm-list
  =/  m  (fiber:fiber:nexus ,[items=(list [id=@t name=@t]) note=@t])
  ^-  form:m
  ;<  dms=(each json @t)  bind:m  (scry-json /gx/chat/dm/json)
  ?:  ?=(%| -.dms)  (pure:m [~ (cat 3 'the DM list: ' p.dms)])
  ;<  book=(each json @t)  bind:m  contacts-book
  =/  nick
    |=  ship=@t
    ^-  @t
    =/  page=json  (gj:orr ?:(?=(%& -.book) p.book ~) ship)
    ?.  ?=([%a * * ~] page)  ''
    =/  mod=@t  (gs:orr (gj:orr i.t.p.page 'nickname') 'value')
    ?:(!=('' mod) mod (gs:orr (gj:orr i.p.page 'nickname') 'value'))
  =/  ships=(list @t)  (sort (strings:orr ?:(?=([%a *] p.dms) p.p.dms ~)) aor)
  (pure:m [(turn ships |=(s=@t [s (nick s)])) ''])
++  channel-list
  =/  m  (fiber:fiber:nexus ,[items=(list [id=@t name=@t]) note=@t])
  ^-  form:m
  ;<  has-groups=(unit ?)  bind:m  (scry-loob /gu/groups/$)
  ?.  (fall has-groups |)  (pure:m [~ 'groups desk not installed'])
  ;<  groups=(each json @t)  bind:m  (scry-json /gx/groups/v2/light/groups/json)
  ?:  ?=(%| -.groups)  (pure:m [~ (cat 3 'the group list: ' p.groups)])
  =/  items=(list [id=@t name=@t])
    ?.  ?=([%o *] p.groups)  ~
    %-  zing
    %+  turn  ~(tap by p.p.groups)
    |=  [flag=@t g=json]
    ^-  (list [id=@t name=@t])
    =/  gt=@t  (gs:orr (gj:orr g 'meta') 'title')
    =/  chans=json  (gj:orr g 'channels')
    ?.  ?=([%o *] chans)  ~
    %+  turn  ~(tap by p.chans)
    |=  [nest=@t c=json]
    ^-  [id=@t name=@t]
    =/  ct=@t  (gs:orr (gj:orr c 'meta') 'title')
    :-  nest
    ?:  &(=('' gt) =('' ct))  ''
    ?:  =('' gt)  ct
    ?:  =('' ct)  gt
    (rap 3 gt ': ' ct ~)
  (pure:m [(sort items |=([a=[@t name=@t] b=[@t name=@t]] (aor name.a name.b))) ''])
::  +serve-chat-peek: what a pass since ?since (an ISO time; a day ago
::  unless given) would find, without reading any of it: per agent,
::  whether it answered, how many conversations changed, how many of
::  those are picked, and how many messages the picked ones hold,
::  the owner's own included. For the owner to tell a quiet day from
::  a reader that sees nothing.
::
++  serve-chat-peek
  |=  [eyre-id=@ta args=quay:eyre]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  given=(unit @t)  (get-key:kv:html-utils 'since' args)
  =/  since=@da
    ?~  given  (sub now ~d1)
    (fall (de-iso:orr u.given) (sub now ~d1))
  ;<  cfg-j=json  bind:m  (read-json (rf 1 / %'chat.json'))
  =/  cfg=chat-config:orr  (de-chat-config:orr cfg-j)
  ;<  live=(unit ?)  bind:m  groups-live
  ?~  live  (send-err eyre-id 502 'the /sys/scry/ road is refused')
  ?.  u.live  (send-err eyre-id 502 'groups desk not installed')
  ;<  our=@p  bind:m  get-our:io
  =/  me=@t  (scot %p our)
  ;<  chat=(each json @t)  bind:m  (scry-json /gx/chat/v4/changes/(scot %da since)/json)
  ;<  chans=(each json @t)  bind:m  (scry-json /gx/channels/v6/changes/(scot %da since)/json)
  =/  side
    |=  [got=(each json @t) picked=(set @t) rows=(list tg-msg:orr)]
    ^-  json
    ?:  ?=(%| -.got)  (pairs:enjs:format ~[['answered' b+|] ['note' s+p.got]])
    =/  names=(list @t)  ?:(?=([%o *] p.got) ~(tap in ~(key by p.p.got)) ~)
    %-  pairs:enjs:format
    :~  ['answered' b+&]
        ['conversations' (numb:enjs:format (lent names))]
        ['picked' (numb:enjs:format (lent (skim names |=(k=@t (~(has in picked) k)))))]
        ['messages' (numb:enjs:format (lent rows))]
        ['changed' a+(turn (scag 20 (sort names aor)) |=(k=@t `json`s+k))]
    ==
  =/  all=chat-config:orr  cfg(read-own &)
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['since' s+(en-iso:orr since)]
      ['chat' (side chat dms.cfg (chat-rows:orr ?:(?=(%& -.chat) p.chat [%o ~]) all *@da me))]
      ['channels' (side chans channels.cfg (channel-rows:orr ?:(?=(%& -.chans) p.chans [%o ~]) all *@da me))]
  ==
++  send-list
  |=  [eyre-id=@ta items=(list [id=@t name=@t]) note=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  :-  'items'
      :-  %a
      %+  turn  items
      |=([id=@t name=@t] (pairs:enjs:format ~[['id' s+id] ['name' s+name]]))
      ['note' s+note]
  ==
::  ==  the scries (version 39): a gall agent's answer through the
::  /sys/scry service, the way fiberio's +typed-scry asks, but soft: a
::  refused road answers ~ instead of failing the fiber, so the chat
::  reader stays alive with a note. The path is what gall sees after
::  our ship and the desk, with the mark it should answer in last.
::
::  A scry that bails inside the service (an agent whose peek crashes,
::  a path a desk version lacks) answers nothing, so the wait ends on
::  a timer too, as no answer, rather than holding the fiber for ever.
::
++  scry-soft
  |=  [mark=@tas pax=path]
  =/  m  (fiber:fiber:nexus ,(unit vase))
  ^-  form:m
  ;<  err=(unit tang)  bind:m
    (poke-soft:io [%& %& /sys/scry %'main.sig'] [[/ %scry-request] [mark pax]])
  ?^  err  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (set-timer:io /scry (add now ~s30))
  ;<  got=(unit vase)  bind:m
    =/  n  (fiber:fiber:nexus ,(unit vase))
    ^-  form:n
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %veto *]  [%done ~]
        [~ %poke * *]
      ?:  &(=([/ mark] p.sage.u.in) =(/sys/scry path.q.from.u.in))
        [%done `q.sage.u.in]
      ?.  =([/ %timer-wake] p.sage.u.in)  [%skip ~]
      ?.  =(/scry (fall (mole |.(!<(path q.sage.u.in))) /))  [%skip ~]
      [%done ~]
    ==
  ;<  ~  bind:m  (cancel-timer:io /scry)
  (pure:m got)
::  +scry-json: the answer as JSON, or why there is none: no answer at
::  all (the road refused, the desk silent), an answer that is not
::  JSON, or a JSON null, which is what a path the agent does not know
::  comes back as (an older groups desk without that scry).
::
++  scry-json
  |=  pax=path
  =/  m  (fiber:fiber:nexus ,(each json @t))
  ^-  form:m
  ;<  v=(unit vase)  bind:m  (scry-soft %json pax)
  ?~  v  (pure:m [%| 'no answer: the road is refused or the desk did not reply'])
  =/  j=(unit json)  (mole |.(!<(json u.v)))
  ?~  j  (pure:m [%| 'the answer is not JSON'])
  ?~  u.j  (pure:m [%| 'a null answer: this groups desk has no such scry'])
  (pure:m [%& u.j])
++  scry-loob
  |=  pax=path
  =/  m  (fiber:fiber:nexus ,(unit ?))
  ^-  form:m
  ;<  v=(unit vase)  bind:m  (scry-soft %loob pax)
  (pure:m ?~(v ~ `(fall (mole |.(!<(? u.v))) |)))
::  +groups-live: whether the chat and channels agents answer at all,
::  asked with %gu first: a %gx at an absent agent bails the event.
::  ~ when the scry road is refused.
::
++  groups-live
  =/  m  (fiber:fiber:nexus ,(unit ?))
  ^-  form:m
  ;<  a=(unit ?)  bind:m  (scry-loob /gu/chat/$)
  ?~  a  (pure:m ~)
  ?.  u.a  (pure:m `|)
  ;<  b=(unit ?)  bind:m  (scry-loob /gu/channels/$)
  ?~  b  (pure:m ~)
  (pure:m `u.b)
::  +chat-pass: one pass of the chat reader. Off means nothing. The
::  groups desk is asked whether it is there, then the two changes
::  scries since the last pass (the first pass looks back backfill
::  hours), and every writ or post they carry becomes a row: the ones
::  already read are skipped by id, a sender not in people (the settings
::  merged over the person bodies' ships) is a stranger and counted,
::  the daily cap holds, and each survivor goes through the pipeline
::  Telegram uses, signed chat. A model that cannot answer stops the
::  pass where it stood: since does not move, the rows read so far are
::  remembered as read, and the record says the model is down.
::
++  chat-pass
  =/  m  (fiber:fiber:nexus ,@ud)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 0 / %'chat.json'))
  =/  cfg=chat-config:orr  (de-chat-config:orr cfg-j)
  ?.  enabled.cfg  (pure:m poll.cfg)
  ;<  now=@da  bind:m  get-time:io
  ::  how many DMs and channels the lists hold, kept while they hold any,
  ::  so lists found empty later are flagged on the card (version 111)
  ;<  seen=json  bind:m  (read-json (rf 0 / %'chat-lists-seen.json'))
  =/  held=[dms=@ud channels=@ud]  [~(wyt in dms.cfg) ~(wyt in channels.cfg)]
  ;<  ~  bind:m
    ?:  =(0 (add dms.held channels.held))  (pure:(fiber:fiber:nexus ,~) ~)
    ?:  &(=(`dms.held (gn:orr seen 'dms')) =(`channels.held (gn:orr seen 'channels')))  (pure:(fiber:fiber:nexus ,~) ~)
    %+  over:io  (rf 0 / %'chat-lists-seen.json')
    [[/ %json] (pairs:enjs:format ~[['dms' (numb:enjs:format dms.held)] ['channels' (numb:enjs:format channels.held)] ['at' s+(en-iso:orr now)]])]
  ;<  last=json  bind:m  (read-json (rf 0 / %'chat-last.json'))
  ::  the first pass looks back backfill hours and reads nothing sent
  ::  before that; a later pass takes whatever the scry says changed,
  ::  however old its sent, since a writ delivered late shows up once
  =/  since=@da  since:(chat-since:orr last backfill.cfg now)
  =/  floor=@da  floor:(chat-since:orr last backfill.cfg now)
  =/  record
    |=  [notes=(list @t)]
    ^-  form:m
    ;<  ~  bind:m  (chat-record last now since *chat-tally notes ~)
    (pure:m poll.cfg)
  ;<  live=(unit ?)  bind:m  groups-live
  ?~  live  (record ~['the /sys/scry/ road is refused: approve it on the permits page'])
  ?.  u.live  (record ~['groups desk not installed'])
  ;<  chat=(each json @t)  bind:m  (scry-json /gx/chat/v4/changes/(scot %da since)/json)
  ;<  chans=(each json @t)  bind:m  (scry-json /gx/channels/v6/changes/(scot %da since)/json)
  ::  an agent that did not answer is said by name; the other's rows are
  ::  read all the same, and both short ends the pass with both reasons
  =/  said=(list @t)
    %+  weld
      ?:(?=(%& -.chat) ~ ~[(cat 3 'chat changes: ' p.chat)])
    ?:(?=(%& -.chans) ~ ~[(cat 3 'channel changes: ' p.chans)])
  ?:  &(?=(%| -.chat) ?=(%| -.chans))  (record said)
  ;<  our=@p  bind:m  get-our:io
  =/  me=@t  (scot %p our)
  =/  rows=(list tg-msg:orr)
    %+  sort
      %+  weld
        (chat-rows:orr ?:(?=(%& -.chat) p.chat [%o ~]) cfg floor me)
      (channel-rows:orr ?:(?=(%& -.chans) p.chans [%o ~]) cfg floor me)
    |=([a=tg-msg:orr b=tg-msg:orr] (lth at.a at.b))
  ;<  seen-j=json  bind:m  (read-json (rf 0 / %'chat-seen.json'))
  =/  seen=(set @t)  (sy (strings:orr ?:(?=([%a *] seen-j) p.seen-j ~)))
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  people=(map @t @t)  (~(uni by (people-of-ships all)) people.cfg)
  =?  people  !(~(has by people) me)  (~(put by people) me 'person/me')
  =/  tg=tg-config:orr  (chat-as-tg:orr cfg)
  =/  today=@ud  (day-count:orr last 'read_today' now)
  =|  tally=chat-tally
  =.  changed.tally  (lent rows)
  =.  notes.tally  said
  ::  what the scries answered and where it went: conversations changed,
  ::  of them the ones the owner did not pick, and the owner's own
  ::  messages left unread while read_own is off
  =/  keys  |=(j=(each json @t) ^-((list @t) ?:(?=([%& %o *] j) ~(tap in ~(key by p.p.j)) ~)))
  =/  dm-ks=(list @t)  (keys chat)
  =/  ch-ks=(list @t)  (keys chans)
  =.  conversations.tally  (add (lent dm-ks) (lent ch-ks))
  =.  unpicked.tally
    %+  add
      ?:  =(~ dms.cfg)  0
      (lent (skip dm-ks |=(k=@t (~(has in dms.cfg) k))))
    (lent (skip ch-ks |=(k=@t (~(has in channels.cfg) k))))
  =.  own.tally
    ?:  read-own.cfg  0
    =/  with=@ud
      %-  lent
      %+  weld
        (chat-rows:orr ?:(?=(%& -.chat) p.chat [%o ~]) cfg(read-own &) floor me)
      (channel-rows:orr ?:(?=(%& -.chans) p.chans [%o ~]) cfg(read-own &) floor me)
    (sub with (lent rows))
  ::  the rows sifted (already read, a stranger, no text, the cap) and
  ::  gathered into runs, one per conversation in the order the first
  ::  of each arrived, so a conversation's new messages are read
  ::  together and a message further down that settles an earlier one
  ::  is seen before anything is proposed from the earlier one alone
  =/  sifted  (sift-rows:orr rows seen people today max-daily.cfg chat-key:orr)
  ::  a sender the ship does not know is kept in the history, one entry
  ::  each, so a reader that took everyone for a stranger shows it
  ::  (ricsul, 2026-10-09: senders arrived quoted)
  ;<  ~  bind:m
    %^  verdict-add  chat-kind:orr  now
    %+  turn
      %+  skim  rows
      |=(r=tg-msg:orr &(!(~(has in seen) (chat-key:orr r)) !(~(has by people) from.r)))
    |=  r=tg-msg:orr
    (verdict-entry:orr now chat-kind:orr ~[[r '']] 'stranger' ~[(rap 3 'sender ' from.r ' is not among the people' ~)] 0)
  =.  strangers.tally  strangers.sifted
  =.  held.tally  held.sifted
  =/  new=(list @t)  new.sifted
  =/  runs  runs.sifted
  |-
  ?~  runs
    ;<  ~  bind:m  (chat-remember seen-j new)
    ::  a message the cap held is neither read nor remembered, so the
    ::  next pass starts at the first one held and finds it again,
    ::  without asking for what came before it a second time
    ::  a pass one scry did not answer asks again from the same since,
    ::  the seen ring keeping what was read from being read twice
    =/  next=@da  (chat-next:orr &(?=(%& -.chat) ?=(%& -.chans)) since held-at.sifted now)
    ;<  ~  bind:m  (chat-record last now next tally ~ ~)
    (pure:m poll.cfg)
  =/  run  i.runs
  ;<  [read=? down=? facts=tg-facts:orr]  bind:m
    (tg-read tg (turn items.run |=([* msg=tg-msg:orr who=@t] [msg who])) now chat-kind:orr schema all)
  ?:  down
    ;<  ~  bind:m  (chat-remember seen-j new)
    ;<  ~  bind:m  (chat-record last now since tally ~ `notes.facts)
    (pure:m poll.cfg)
  ;<  ~  bind:m  (tg-file facts now chat-kind:orr)
  ;<  recent=json  bind:m  (read-json (rf 0 / %'chat-recent.json'))
  =/  window=json
    %+  roll  items.run
    |=([[* msg=tg-msg:orr who=@t] acc=_recent] (tg-remember:orr acc msg who now chat-kind:orr))
  ;<  ~  bind:m  (over:io (rf 0 / %'chat-recent.json') [[/ %json] window])
  =/  n=@ud  :(add (lent obs.facts) (lent bodies.facts) (lent acts.facts))
  ::  the bodies are read again only when this run changed them
  ;<  all=(list loaded:orr)  bind:m  ?:(=(0 n) (pure:(fiber:fiber:nexus ,(list loaded:orr)) all) (load-bodies 0))
  %=  $
    runs  t.runs
    all   all
    new   (weld (turn items.run |=([key=@t *] key)) new)
    read.tally   ?:(read (add read.tally (lent items.run)) read.tally)
    filed.tally  (add filed.tally n)
    notes.tally  (weld notes.tally notes.facts)
  ==
+$  chat-tally  chat-tally:orr
++  people-of-ships  people-of-ships:orr
::  +chat-remember: the ids read, appended to the seen ring (the last
::  5000), so a writ Tlon reports changed again is read once
::
++  chat-remember
  |=  [seen=json new=(list @t)]
  (reader-remember %'chat-seen.json' seen new)
++  reader-remember
  |=  [file=@ta seen=json new=(list @t)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  new  (pure:m ~)
  =/  ring=json  (roll (flop new) |=([k=@t acc=_seen] (ring:orr acc s+k 5.000)))
  (over:io (rf 0 / file) [[/ %json] ring])
::  +chat-record: what the pass did, for the card and the next pass:
::  since is where the next pass starts, read_today the cap's count,
::  and down, when given, says the model could not answer
::
++  chat-record
  |=  [last=json now=@da since=@da t=chat-tally notes=(list @t) down=(unit (list @t))]
  (reader-record %'chat-last.json' last now since t notes down)
++  reader-record
  |=  [file=@ta last=json now=@da since=@da t=chat-tally notes=(list @t) down=(unit (list @t))]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ::  down, or read by a model that answered (version 111)
  ;<  ~  bind:m
    ::  the model's own error is the last note, after the gate's
    ?^  down  (model-health `?~(u.down 'the model is down' (rear u.down)))
    ?:  =(0 read.t)  (pure:(fiber:fiber:nexus ,~) ~)
    (model-health ~)
  =/  day=@t  (end [3 10] (en-iso:orr now))
  =/  today=@ud  (day-count:orr last 'read_today' now)
  =/  said=(list @t)  (scag 20 (weld notes notes.t))
  %+  over:io  (rf 0 / file)
  :-  [/ %json]
  %-  pairs:enjs:format
  :~  ['since' s+(en-iso:orr since)]
      ['at' s+(en-iso:orr now)]
      ['read' (numb:enjs:format read.t)]
      ['filed' (numb:enjs:format filed.t)]
      ['strangers' (numb:enjs:format strangers.t)]
      ['held' (numb:enjs:format held.t)]
      ['changed' (numb:enjs:format changed.t)]
      ['conversations' (numb:enjs:format conversations.t)]
      ['unpicked' (numb:enjs:format unpicked.t)]
      ['own' (numb:enjs:format own.t)]
      ['notes' a+(turn said |=(n=@t `json`s+(cut-utf8:orr n 300)))]
      ['day' s+day]
      ['read_today' (numb:enjs:format (add today read.t))]
      :-  'down'
      ?~  down  ~
      (pairs:enjs:format ~[['at' s+(en-iso:orr now)] ['notes' a+(turn (scag 6 u.down) |=(n=@t `json`s+(cut-utf8:orr n 300)))]])
  ==
::  ==  the mail reader (version 52): auspex's mail as facts, the way
::  the phone client's mail reader read it. One pass walks auspex's
::  mail tree (a deep peek of /mail/thread, the same the desk's own
::  inbox makes), clams each copy by shape, and reads every message
::  from someone else sent since the last pass through the reader's
::  pipeline, one run per thread; the owner's own replies to the daily
::  brief go to +brief-replies. A thread archived in auspex, a forged
::  copy, a blank body and a stranger's message are left alone.
::
++  mail-pass
  =/  m  (fiber:fiber:nexus ,@ud)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 0 / %'mail.json'))
  =/  cfg=mail-config:orr  (de-mail-config:orr cfg-j)
  ?.  enabled.cfg  (pure:m poll.cfg)
  ;<  now=@da  bind:m  get-time:io
  ;<  last=json  bind:m  (read-json (rf 0 / %'mail-last.json'))
  ::  the floor: the backfill on the first pass, then never later than
  ::  a week ago, so mail delivered late, mail the cap held and a reply
  ::  the model could not read are read on a later pass; the seen ring
  ::  keeps what was read from being read twice
  =/  since=@da  (mail-since:orr last backfill.cfg now)
  =/  record
    |=  [notes=(list @t)]
    ^-  form:m
    ;<  ~  bind:m  (reader-record %'mail-last.json' last now since *chat-tally notes ~)
    (pure:m poll.cfg)
  ;<  base=(unit path)  bind:m  (find-base %auspex)
  ?~  base  (record ~['auspex desk not installed'])
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io [%& %| (weld u.base /mail/thread)] ~)
  ?.  ?=([~ %ball *] vw)  (record ~['the auspex road is refused: approve it on the permits page'])
  ;<  our=@p  bind:m  get-our:io
  =/  me=@t  (scot %p our)
  ::  the most recently active threads only, from auspex's inbox order,
  ::  so a pass's cost does not grow with the mailbox (+mail-threads)
  ;<  ix=(unit view:nexus)  bind:m  (peek-soft:io [%& %& [(weld u.base /mail) %idx]] ~)
  =/  idx=(unit (list @uv))
    ?.  ?=([~ %file *] ix)  ~
    (mole |.(inbox:;;([%0 inbox=(list @uv)] (sang-noun:tarball sang.u.ix))))
  =/  walk=(set @ta)  (mail-threads:orr idx (turn ~(tap by dir.ball.u.vw) head))
  =/  msgs=(list mail-msg:orr)  (mail-messages ball.u.vw walk)
  =/  fresh=(list mail-msg:orr)  (mail-fresh:orr msgs since now)
  ;<  seen-j=json  bind:m  (read-json (rf 0 / %'mail-seen.json'))
  =/  seen=(set @t)  (sy (strings:orr ?:(?=([%a *] seen-j) p.seen-j ~)))
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  tz=@t  bind:m  owner-tz
  =/  people=(map @t @t)  (people-of-ships all)
  =?  people  !(~(has by people) me)  (~(put by people) me 'person/me')
  =/  tg=tg-config:orr  (mail-as-tg:orr cfg)
  =/  today=@ud  (day-count:orr last 'read_today' now)
  =|  tally=chat-tally
  =/  rows=(list tg-msg:orr)  (mail-rows:orr fresh our)
  ::  a ship in the owner's contact book that writes mail and has no
  ::  person body is made one, named by its ship (as the phone client's
  ::  reader made them for the book's ships and nobody else), so its
  ::  mail is read; a ship the owner never added stays a stranger
  ;<  book=(each json @t)  bind:m  contacts-book
  =/  known-ships=(set @t)
    ?.  ?=([%& %o *] book)  ~
    (sy (turn ~(tap by p.p.book) |=([k=@t *] (ship-key:orr k))))
  =/  newcomers=(list @t)
    %-  dedupe:orr
    %+  murn  rows
    |=(r=tg-msg:orr ?:(|((~(has by people) from.r) !(~(has in known-ships) from.r)) ~ `from.r))
  ;<  *  bind:m
    ?~  newcomers  (pure:(fiber:fiber:nexus ,@ud) 0)
    %+  file-ops-on
      %+  observe-ops:orr
        %+  turn  `(list @t)`newcomers
        |=(s=@t (pairs:enjs:format ~[['id' s+(cat 3 'person/' (rsh [3 1] s))] ['name' s+s] ['ship' s+s]]))
      ~
    /mail
  =.  people
    %+  roll  newcomers
    |=([s=@t acc=_people] (~(put by acc) s (cat 3 'person/' (rsh [3 1] s))))
  ;<  all=(list loaded:orr)  bind:m
    ?~(newcomers (pure:(fiber:fiber:nexus ,(list loaded:orr)) all) (load-bodies 0))
  =.  changed.tally  (lent rows)
  =/  sifted  (sift-rows:orr rows seen people today max-daily.cfg mail-key:orr)
  =.  strangers.tally  strangers.sifted
  =.  held.tally  held.sifted
  =.  conversations.tally  (lent runs.sifted)
  =/  new=(list @t)  new.sifted
  =/  runs  runs.sifted
  |-
  ?~  runs
    ;<  ~  bind:m  (reader-remember %'mail-seen.json' seen-j new)
    ;<  ~  bind:m  (reader-record %'mail-last.json' last now since tally ~ ~)
    (pure:m poll.cfg)
  =/  run  i.runs
  ;<  [read=? down=? facts=tg-facts:orr]  bind:m
    (tg-read tg (turn items.run |=([* msg=tg-msg:orr who=@t] [msg who])) now mail-kind:orr schema all)
  ?:  down
    ;<  ~  bind:m  (reader-remember %'mail-seen.json' seen-j new)
    ;<  ~  bind:m  (reader-record %'mail-last.json' last now since tally ~ `notes.facts)
    (pure:m poll.cfg)
  ;<  ~  bind:m  (tg-file facts now mail-kind:orr)
  ::  who wrote, when: one last-contact per person per day, as the
  ::  phone client's mail reader kept it
  =/  contacts=(list json)
    %-  dedupe-json
    %+  turn  items.run
    |=  [key=@t msg=tg-msg:orr who=@t]
    =/  d=@t  (end [3 10] (en-iso:orr at.msg))
    (obs-row:orr who 'last-contact' s+d (need (de-iso:orr (cat 3 d 'T00:00:00Z'))) ~ 100 ['mail' chat.run] 'mail')
  ;<  *  bind:m  (file-ops-on (observe-ops:orr ~ contacts) /mail)
  ;<  recent=json  bind:m  (read-json (rf 0 / %'mail-recent.json'))
  =/  window=json
    %+  roll  items.run
    |=([[* msg=tg-msg:orr who=@t] acc=_recent] (tg-remember:orr acc msg who now mail-kind:orr))
  ;<  ~  bind:m  (over:io (rf 0 / %'mail-recent.json') [[/ %json] window])
  =/  n=@ud  :(add (lent obs.facts) (lent bodies.facts) (lent acts.facts))
  ;<  all=(list loaded:orr)  bind:m  ?:(=(0 n) (pure:(fiber:fiber:nexus ,(list loaded:orr)) all) (load-bodies 0))
  %=  $
    runs  t.runs
    all   all
    new   (weld (turn items.run |=([key=@t *] key)) new)
    read.tally   ?:(read (add read.tally (lent items.run)) read.tally)
    filed.tally  (add filed.tally n)
    notes.tally  (weld notes.tally notes.facts)
  ==
++  dedupe-json  dedupe-json:orr
::  +mail-messages: every readable copy in the threads walked, one per
::  message id, archived threads left out. A thread's directory is
::  its id; its meta file says whether it is archived; its msg subtree
::  holds the copies, files under directories that are the reply
::  ancestry (auspex's +collect-node). The meta is clammed by its
::  first three fields only, so a version auspex adds does not turn
::  archived threads back on.
::
++  mail-messages
  |=  [b=ball:tarball walk=(set @ta)]
  ^-  (list mail-msg:orr)
  =|  out=(map @t mail-msg:orr)
  =/  threads=(list [seg=@ta kid=ball:tarball])
    (skim ~(tap by dir.b) |=([seg=@ta *] (~(has in walk) seg)))
  |-
  ?~  threads  ~(val by out)
  =/  kid=ball:tarball  kid.i.threads
  =/  archived=?
    ?~  fil.kid  |
    =/  c=(unit [=sang:tarball gain=? bang=(unit tang)])  (~(get by contents.u.fil.kid) %meta)
    ?~  c  |
    ?:  (is-boom:tarball sang.u.c)  |
    =/  mm=(unit mail-meta:orr)  (mole |.(;;(mail-meta:orr (sang-noun:tarball sang.u.c))))
    ?~(mm | archived.u.mm)
  ?:  archived  $(threads t.threads)
  =/  sub=(unit ball:tarball)  (~(get by dir.kid) %msg)
  ?~  sub  $(threads t.threads)
  =/  found=(list mail-msg:orr)  (mail-node seg.i.threads u.sub)
  %=  $
    threads  t.threads
    out  (roll found |=([x=mail-msg:orr acc=_out] (~(put by acc) id.x x)))
  ==
++  mail-node
  |=  [tid=@t b=ball:tarball]
  ^-  (list mail-msg:orr)
  =/  here=(list mail-msg:orr)
    ?~  fil.b  ~
    %+  murn  ~(tap by contents.u.fil.b)
    |=  [nm=@ta c=[=sang:tarball gain=? bang=(unit tang)]]
    ^-  (unit mail-msg:orr)
    ?:  (is-boom:tarball sang.c)  ~
    =/  st=(unit mail-stored:orr)  (mole |.(;;(mail-stored:orr (sang-noun:tarball sang.c))))
    ?~(st ~ `(mail-msg-of:orr tid u.st))
  =/  kids=(list [seg=@ta kid=ball:tarball])  ~(tap by dir.b)
  |-  ^-  (list mail-msg:orr)
  ?~  kids  here
  $(kids t.kids, here (weld here (mail-node tid kid.i.kids)))
::  +owner-tz: the owner's zone: person/me's timezone, else the
::  generator's, else ''
::
++  owner-tz
  =/  m  (fiber:fiber:nexus ,@t)
  ^-  form:m
  ::  person/me alone, not every body (version 118): the zone is read
  ::  by every pass that wants the owner's clock
  ;<  mine=@t  bind:m  (body-attr 0 'person/me' 'timezone')
  ?.  =('' mine)  (pure:m mine)
  ;<  gen-j=json  bind:m  (read-json (rf 0 / %'generator.json'))
  (pure:m timezone:(de-config:orr gen-j))
::  +local-tz: the owner's CURRENT zone, the phone's last device zone when
::  it is one the ship can render, else the home zone (owner-tz). Things
::  that follow the owner (the brief and review timing, nudges, the
::  rhythm) use this; things anchored at home (events, leave) use owner-tz
::
++  local-tz
  =/  m  (fiber:fiber:nexus ,@t)
  ^-  form:m
  ;<  pos=json  bind:m  (read-json (rf 0 / %'position.json'))
  =/  z=@t  (gs:orr pos 'zone')
  ?:  &(!=('' z) (~(has by zones:orr) z))  (pure:m z)
  owner-tz
::  ==  the read channel (version 59)
::
::  +read-drain: every item in the read inbox, oldest first, each read
::  through the reader's pipeline as one run of one message spoken by
::  its who, filed, remembered in the window and the record, then
::  culled. A model that could not be read stops the drain and answers
::  yes, so the fiber tries again in five minutes; the item stays.
::
++  read-drain
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 0 / %'read.json'))
  =/  cfg=mail-config:orr  (de-mail-config:orr cfg-j)
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 /read-inbox) ~)
  ?.  ?=([%ball *] vw)  (pure:m |)
  ?~  fil.ball.vw  (pure:m |)
  =/  names=(list @ta)
    %+  sort  (skip (turn ~(tap by contents.u.fil.ball.vw) head) |=(n=@ta =(%rev n)))
    aor
  ?~  names  (pure:m |)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  tg=tg-config:orr  (mail-as-tg:orr cfg)
  =/  todo=(list @ta)  names
  |-
  ?~  todo  (pure:m |)
  ;<  item=json  bind:m  (read-json (rf 0 /read-inbox i.todo))
  ;<  now=@da  bind:m  get-time:io
  ;<  last=json  bind:m  (read-json (rf 0 / %'read-last.json'))
  =/  title=@t  (gs:orr item 'title')
  =/  text=@t  (gs:orr item 'text')
  ::  an item set aside after repeated crashes is skipped, not read: the
  ::  owner drops it (DELETE /api/read/<id>). The drain goes on to the
  ::  next, so one item the model cannot read never stalls the rest
  ?:  =([%b %.y] (gj:orr item 'held'))  $(todo t.todo)
  ::  a model call that crashed the ship leaves 'sending' set on the
  ::  item, because the writer re-rises and reads it afresh with the
  ::  mark still there. Count those crashes; at two the item is set
  ::  aside rather than read again, which breaks the crash loop a single
  ::  unreadable text would otherwise hold the ship in
  =/  sending=?  =([%b %.y] (gj:orr item 'sending'))
  =/  crashes=@ud
    =/  c=json  (gj:orr item 'crashes')
    =/  base=@ud  ?.(?=([%n *] c) 0 (fall (rush p.c dem) 0))
    ?:(sending +(base) base)
  ?:  &(sending (gte crashes 2))
    =/  aside=json
      =.  item  (del-key:orr item 'sending')
      =.  item  (set-key:orr item 'held' b+&)
      (set-key:orr item 'held_reason' s+'reading this item crashed the ship twice; set aside')
    ;<  ~  bind:m  (over:io (rf 0 /read-inbox i.todo) [[/ %json] aside])
    =/  nt=@t
      %+  rap  3
      :~  'set aside, reading it crashed the ship twice (drop with DELETE /api/read/'
          (gs:orr item 'id')  '): '  ?:(=('' title) (cut-utf8:orr text 60) title)
      ==
    ;<  ~  bind:m  (reader-record %'read-last.json' last now now *chat-tally ~[nt] ~)
    $(todo t.todo)
  ::  a key's text is read as the key: its rows signed by it, and only
  ::  what the key could have filed itself kept
  =/  it  (read-item:orr item now)
  =/  msg=tg-msg:orr  msg.it
  =/  kind=reader-kind:orr  kind.it
  ::  the daily cap holds what waits until tomorrow, retried every five
  ::  minutes like a text the model is down for
  ?:  (read-held:orr last now max-daily.cfg)
    ;<  ~  bind:m  (reader-record %'read-last.json' last now now *chat-tally ~['held: today\'s texts are spent'] ~)
    (pure:m &)
  ::  mark the item being sent and carry the crash count, committed
  ::  before the model call (the request is the event boundary), so a
  ::  crash during the call is seen as 'sending' still set on the next rise
  =/  marked=json  (set-key:orr (set-key:orr item 'crashes' (numb:enjs:format crashes)) 'sending' b+&)
  ;<  ~  bind:m  (over:io (rf 0 /read-inbox i.todo) [[/ %json] marked])
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  ::  a key's text is read against the key's view, not every body
  =/  as=actor  ?~(sc.it [& 'owner' ~] [| by.kind sc.it])
  =/  hide=(set @t)  (hidden-for as policy)
  ;<  [read=? down=? facts=tg-facts:orr]  bind:m
    %:  tg-read-as  tg  ~[[msg (gs:orr item 'who')]]  now  kind  schema
      ?~(sc.it all all:(view-of as all ~ hide))
      as  hide
    ==
  ::  a text not read for want of a model (down, or no key set) waits;
  ::  one the gate judged not worth reading is done with
  ?:  down
    ::  a model outage, not a crash: clear the send mark so the next
    ::  pass is not read as a crash survivor, and wait (tried again in 5m)
    ;<  ~  bind:m  (over:io (rf 0 /read-inbox i.todo) [[/ %json] (del-key:orr marked 'sending')])
    ;<  ~  bind:m  (reader-record %'read-last.json' last now now *chat-tally ~ `notes.facts)
    (pure:m &)
  =?  facts  ?=(^ sc.it)  (scope-facts:orr facts u.sc.it (key-hide:orr u.sc.it policy))
  ::  facts_only (version 111): a backfill files what the text says and
  ::  proposes nothing
  =?  facts  &(=([%b %.y] (gj:orr item 'facts_only')) ?=(^ acts.facts))
    facts(acts ~, notes (snoc notes.facts (rap 3 'facts only: ' (crip (a-co:co (lent acts.facts))) ' action(s) left out' ~)))
  ;<  ~  bind:m  (tg-file facts now kind)
  ::  a lattice page's read says which situation its follow is of
  ;<  ~  bind:m
    ?.  =('lattice' (gs:orr (gj:orr item 'source') 'kind'))  (pure:(fiber:fiber:nexus ,~) ~)
    (follow-read (gs:orr (gj:orr item 'source') 'id') (facts-situation:orr facts) now)
  =/  n=@ud  :(add (lent obs.facts) (lent bodies.facts) (lent acts.facts))
  =/  tally=chat-tally
    :*  ?:(read 1 0)  n  0  0  1  1  0  0
        [(rap 3 (gs:orr item 'id') ': ' ?:(=('' title) (cut-utf8:orr text 60) title) ~) notes.facts]
    ==
  ;<  ~  bind:m  (reader-record %'read-last.json' last now now tally ~ ~)
  ;<  *  bind:m  (cull-soft:io (rf 0 /read-inbox i.todo))
  ;<  all=(list loaded:orr)  bind:m  ?:(=(0 n) (pure:(fiber:fiber:nexus ,(list loaded:orr)) all) (load-bodies 0))
  $(todo t.todo, all all)
::  ==  the browsing reader (version 98)
::
::  +serve-browsing: POST /api/browsing {visits, pages}: what the
::  extension saw since its last send. The batch is kept in the inbox as
::  its own grub and the request answers at once; the browse fiber alone
::  lays batches into the days, so two never race. 413 past 5000 visits
::  or 200 pages; the extension sends in pieces below that.
::
++  serve-browsing
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  =/  nv=@ud  (lent (ga:orr jon 'visits'))
  =/  np=@ud  (lent (ga:orr jon 'pages'))
  ?:  |((gth nv 5.000) (gth np 200))  (send-err eyre-id 413 'at most 5000 visits and 200 pages a send')
  ;<  cfg-j=json  bind:m  (read-json (rf 1 / %'browsing.json'))
  ?.  enabled:(de-browsing-config:orr cfg-j)
    (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['dropped' s+'the browsing reader is off']]))
  ;<  now=@da  bind:m  get-time:io
  =/  id=@t  (rap 3 (crip ((d-co:co 13) (ms-of:orr now))) '-' (scot %ux (end [3 4] (sham jon now))) ~)
  =/  item=json
    (pairs:enjs:format ~[['visits' a+(ga:orr jon 'visits')] ['pages' a+(ga:orr jon 'pages')] ['by' s+by.act]])
  ;<  *  bind:m  (make-soft:io (rf 1 /browsing-inbox `@ta`id) |+[[[/ %json] item] ~])
  ;<  ~  bind:m  (over:io (rf 1 /browsing-inbox %rev) [[/ %json] (numb:enjs:format (ms-of:orr now))])
  %^  send-json  eyre-id  202
  (pairs:enjs:format ~[['ok' b+&] ['id' s+id] ['visits' (numb:enjs:format nv)] ['pages' (numb:enjs:format np)]])
::  +serve-browsing-status: GET /api/browsing: whether it is on, what is
::  never read (the extension skips the same before it reads a page),
::  the model, the days held, what waits in the inbox, the last pass
::
++  serve-browsing-status
  |=  [eyre-id=@ta act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 1 / %'browsing.json'))
  =/  cfg=browsing-config:orr  (de-browsing-config:orr cfg-j)
  ;<  last0=json  bind:m  (read-json (rf 1 / %'browsing-last.json'))
  =/  last=json  (last-for act last0)
  ;<  days=(list @ta)  bind:m  (page-days 1)
  ;<  waiting=@ud  bind:m  (inbox-count 1)
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['enabled' b+enabled.cfg]
      ['model' s+model.cfg]
      ['skip_hosts' a+(turn browsing-skip-hosts:orr |=(s=@t `json`s+s))]
      ['skip_paths' a+(turn browsing-skip-paths:orr |=(s=@t `json`s+s))]
      ['exclude' a+(turn exclude.cfg |=(s=@t `json`s+s))]
      ['days' (numb:enjs:format (lent (skim days |=(d=@ta =(10 (met 3 d))))))]
      ['inbox' (numb:enjs:format waiting)]
      ['last' last]
  ==
++  serve-browsing-settings
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / %'browsing.json'))
  (send-json eyre-id 200 (en-browsing-config:orr (de-browsing-config:orr doc)))
::  +page-days: the grubs under /browsing/pages, oldest first: a day's
::  (YYYY-MM-DD) or, once folded, a month's (YYYY-MM)
::
++  page-days
  |=  up=@ud
  (grub-days up /browsing/pages)
++  inbox-count
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,@ud)
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv up /browsing-inbox) ~)
  ?.  ?=([%ball *] vw)  (pure:m 0)
  ?~  fil.ball.vw  (pure:m 0)
  (pure:m (lent (skip (turn ~(tap by contents.u.fil.ball.vw) head) |=(n=@ta =(%rev n)))))
::  +put-json: a JSON grub written, made when there is none
::
++  put-json
  |=  [=road:tarball j=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ex=?  bind:m  (peek-exists:io road)
  ?:  ex  (over:io road [[/ %json] j])
  ;<  *  bind:m  (make-soft:io road |+[[[/ %json] j] ~])
  (pure:m ~)
::  +browse-drain: each batch in the inbox, oldest first, read (the skip
::  lists applied again, the owner's exclude list with them), its visits
::  and pages laid into their days' grubs, then culled
::
++  browse-drain
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 /browsing-inbox) ~)
  ?.  ?=([%ball *] vw)  (pure:m ~)
  ?~  fil.ball.vw  (pure:m ~)
  =/  names=(list @ta)
    (sort (skip (turn ~(tap by contents.u.fil.ball.vw) head) |=(n=@ta =(%rev n))) aor)
  ?~  names  (pure:m ~)
  ;<  cfg-j=json  bind:m  (read-json (rf 0 / %'browsing.json'))
  =/  cfg=browsing-config:orr  (de-browsing-config:orr cfg-j)
  =/  todo=(list @ta)  names
  |-
  ?~  todo  (pure:m ~)
  ;<  item=json  bind:m  (read-json (rf 0 /browsing-inbox i.todo))
  ;<  now=@da  bind:m  get-time:io
  =/  got  (de-browsing-batch:orr item now exclude.cfg)
  ;<  ~  bind:m  (lay-visits ~(tap by (visits-by-day:orr visits.got)))
  ;<  ~  bind:m  (lay-pages ~(tap by (pages-by-day:orr pages.got)))
  ;<  *  bind:m  (cull-soft:io (rf 0 /browsing-inbox i.todo))
  $(todo t.todo)
++  lay-visits
  |=  days=(list [p=@ta q=(list bvisit:orr)])
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  days  (pure:m ~)
  =/  road=road:tarball  (rf 0 /browsing/visits p.i.days)
  ;<  j=json  bind:m  (read-json road)
  =/  old=(list json)  ?:(?=([%a *] j) p.j ~)
  ;<  ~  bind:m  (put-json road [%a (weld old (turn (flop q.i.days) en-bvisit:orr))])
  (lay-visits t.days)
++  lay-pages
  |=  days=(list [p=@ta q=(list bpage:orr)])
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  days  (pure:m ~)
  =/  road=road:tarball  (rf 0 /browsing/pages p.i.days)
  ;<  j=json  bind:m  (read-json road)
  ;<  ~  bind:m  (put-json road [%o (merge-pages:orr ?:(?=([%o *] j) p.j ~) q.i.days)])
  (lay-pages t.days)
::  +browse-pass: when due (the interval since the last pass, or a
::  wake): old text trimmed and old days folded; then each unread page
::  of the last three days matched. The tied pages, ten at most and
::  newest first, are read through the reader's pipeline as browsing
::  and filed; the rest are marked read, sent nowhere. With no model in
::  browsing.json, or a model that cannot be reached, the tied pages
::  wait for the next pass.
::
++  browse-pass
  |=  force=?
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 0 / %'browsing.json'))
  =/  cfg=browsing-config:orr  (de-browsing-config:orr cfg-j)
  ;<  now=@da  bind:m  get-time:io
  ;<  last=json  bind:m  (read-json (rf 0 / %'browsing-last.json'))
  =/  prev=(unit @da)  (de-iso:orr (gs:orr last 'pass_at'))
  ?.  |(force ?=(~ prev) (gte now (add (need prev) (mul hours.cfg ~h1))))  (pure:m ~)
  ;<  trimmed=@ud  bind:m  (browse-trim now)
  ;<  ~  bind:m  (browse-fold now)
  ?.  enabled.cfg  (browse-record now 0 0 0 0 trimmed ~['the browsing reader is off'])
  ;<  days=(list @ta)  bind:m  (page-days 0)
  =/  recent=(list @ta)  (scag 3 (flop (skim days |=(d=@ta =(10 (met 3 d))))))
  ;<  held=(list held-day)  bind:m  (load-days recent)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  ;<  nots=(map @t json)  bind:m  (read-map (rf 0 / %'browsing-not.json'))
  =/  idx=bmatch-index:orr  (browse-index:orr all acts (multi-of:orr schema) now)
  =/  names=(map @t @t)
    %-  ~(gas by *(map @t @t))
    (turn (weld words.idx names.idx) |=([i=@t n=@t *] [i n]))
  =/  scored=(list bscored)
    %-  zing
    %+  turn  held
    |=  h=held-day
    %+  murn  ~(tap by pages.h)
    |=  [k=@t v=json]
    ^-  (unit bscored)
    =/  p=bpage:orr  (de-bpage:orr v)
    ?^  read.p  ~
    =/  came=(set @t)  (~(gut by how.h) url.p ~)
    =/  got  (browse-hits:orr p came idx)
    =/  no=(set @t)  (not-about nots url.p)
    `[day.h k p came (skip hits.got |=(b=@t (~(has in no) b))) signals.got]
  ;<  ~  bind:m  (browse-interests cfg now force all acts (multi-of:orr schema))
  ::  a form left on a page tied to a plan, a day on, is asked about once
  ::  (version 99); only a page a pass has read, so the two never meet
  =/  subs=(list [host=@t at=@da])  (zing (turn held |=(h=held-day subs.h)))
  =/  due=(list [day=@ta key=@t p=bpage:orr])
    %-  zing
    %+  turn  held
    |=  h=held-day
    %+  murn  ~(tap by pages.h)
    |=  [k=@t v=json]
    ^-  (unit [day=@ta key=@t p=bpage:orr])
    =/  p=bpage:orr  (de-bpage:orr v)
    ?.  &(?=(^ read.p) (nudge-due:orr p subs now))  ~
    `[day.h k p(nudged &)]
  ;<  *  bind:m
    %+  file-ops-on
      %+  turn  due
      |=([* * p=bpage:orr] (pairs:enjs:format ~[['op' s+'act'] ['action' (fill-act-as:orr (nudge-act:orr p) now 'browsing')]]))
    /tg
  =/  tied=(list bscored)  (skim scored |=(s=bscored |(?=(^ hits.s) ?=(^ sig.s))))
  =/  plain=(list bscored)  (skip scored |=(s=bscored |(?=(^ hits.s) ?=(^ sig.s))))
  =/  take=(list bscored)
    (scag browsing-take:orr (sort tied |=([a=bscored b=bscored] (gth last.p.a last.p.b))))
  =/  plain-marks=(list [day=@ta key=@t p=bpage:orr])
    (turn plain |=(s=bscored [day.s key.s p.s(read `now)]))
  =/  marks=(list [day=@ta key=@t p=bpage:orr])  (weld due plain-marks)
  ?:  =('' model.cfg)
    ;<  ~  bind:m  (mark-pages held marks)
    %:  browse-record  now  (lent scored)  (lent tied)  0  0  trimmed
      ~[(rap 3 'no ZDR model for the browsing reader: ' (crip (a-co:co (lent tied))) ' pages wait' ~)]
    ==
  ?~  take
    ;<  ~  bind:m  (mark-pages held marks)
    (browse-record now (lent scored) 0 0 0 trimmed ~)
  =/  run=(list [msg=tg-msg:orr who=@t])
    %+  turn  `(list bscored)`take
    |=  s=bscored
    [(browse-msg:orr p.s how.s (turn hits.s |=(i=@t [i (~(gut by names) i i)])) sig.s) 'person/me']
  =/  tg=tg-config:orr
    %*  .  *tg-config:orr
      enabled     &
      model       model.cfg
      max-tokens  40.000
      gate        30
      escalate    101
      max-daily   1.000
    ==
  ;<  [read=? down=? facts=tg-facts:orr]  bind:m  (tg-read tg run now browsing-kind:orr schema all)
  ?:  down
    ;<  ~  bind:m  (mark-pages held marks)
    %:  browse-record  now  (lent scored)  (lent tied)  0  0  trimmed
      (snoc notes.facts 'the model could not be reached: the tied pages wait')
    ==
  ;<  ~  bind:m  (tg-file facts now browsing-kind:orr)
  =/  n=@ud  :(add (lent obs.facts) (lent bodies.facts) (lent acts.facts))
  =/  read-too=(list [day=@ta key=@t p=bpage:orr])
    (turn `(list bscored)`take |=(s=bscored [day.s key.s p.s(read `now, hits hits.s)]))
  ;<  ~  bind:m  (mark-pages held (weld marks read-too))
  (browse-record now (lent scored) (lent tied) (lent take) n trimmed notes.facts)
::  +browse-interests: once a week (or on a wake), the week's titles and
::  sites, never a page's text, to the browsing reader's model: what the
::  owner has been into, kept for Monday's brief, and each new topic
::  proposed as one of their likes. With no model, or no answer, it waits
::  for the next pass.
::
++  browse-interests
  |=  [cfg=browsing-config:orr now=@da force=? all=(list loaded:orr) acts=(list [id=@ta a=action:orr]) multi=(set @t)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?:  =('' model.cfg)  (pure:m ~)
  ;<  ij=json  bind:m  (read-json (rf 0 / %'browsing-interests.json'))
  =/  at=(unit @da)  (de-iso:orr (gs:orr ij 'at'))
  ?.  |(force ?=(~ at) (gte now (add (need at) ~d7)))  (pure:m ~)
  ;<  days=(list @ta)  bind:m  (grub-days 0 /browsing/visits)
  =/  edge=@t  (day-of:orr (sub now ~d7))
  ;<  visits=(list json)  bind:m  (load-visits (skim days |=(d=@ta &(=(10 (met 3 d)) (aor edge d)))))
  ?~  visits  (pure:m ~)
  ;<  gen-j=json  bind:m  (gen-doc 0)
  =/  gen=config:orr  (de-config:orr gen-j)
  ;<  ready=?  bind:m  (model-ready 0 gen)
  ?.  ready  (pure:m ~)
  =/  small=config:orr  gen(model model.cfg, max-tokens 10.000, reasoning [%o (my ~[['enabled' b+|]])])
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    %:  call-model
      0  small  interests-prompt:orr
      ~[(interest-lines:orr visits)]
      ~m5  %reader
    ==
  =/  ans  (reader-answer:orr status.got body.got)
  ?:  ?=(%| -.ans)  (pure:m ~)
  =/  ts=(list [topic=@t pages=@ud])  (de-topics:orr p.ans)
  ;<  ~  bind:m  (put-json (rf 0 / %'browsing-interests.json') (en-topics:orr now ts))
  =/  ops=(list json)
    %+  turn  (like-acts:orr ts all acts multi now)
    |=(a=json (pairs:enjs:format ~[['op' s+'act'] ['action' (fill-act-as:orr a now 'browsing')]]))
  ;<  *  bind:m  (file-ops-on ops /tg)
  (pure:m ~)
::  +grub-days: the grubs under a /browsing directory, oldest first;
::  +load-visits: the visits of the days named, in one list
::
++  grub-days
  |=  [up=@ud dir=path]
  =/  m  (fiber:fiber:nexus ,(list @ta))
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv up dir) ~)
  ?.  ?=([%ball *] vw)  (pure:m ~)
  ?~  fil.ball.vw  (pure:m ~)
  (pure:m (sort (turn ~(tap by contents.u.fil.ball.vw) head) aor))
++  load-visits
  |=  days=(list @ta)
  =/  m  (fiber:fiber:nexus ,(list json))
  ^-  form:m
  ?~  days  (pure:m ~)
  ;<  j=json  bind:m  (read-json (rf 0 /browsing/visits i.days))
  ;<  rest=(list json)  bind:m  (load-visits t.days)
  (pure:m (weld ?:(?=([%a *] j) p.j ~) rest))
::  +$  held-day: a day's pages and how each URL was come to that day;
::  +$  bscored: an unread page as the matcher left it
::
+$  held-day  [day=@ta pages=(map @t json) how=(map @t (set @t)) subs=(list [host=@t at=@da])]
+$  bscored  [day=@ta key=@t p=bpage:orr how=(set @t) hits=(list @t) sig=(list @t)]
++  load-days
  |=  days=(list @ta)
  =/  m  (fiber:fiber:nexus ,(list held-day))
  ^-  form:m
  ?~  days  (pure:m ~)
  ;<  pj=json  bind:m  (read-json (rf 0 /browsing/pages i.days))
  ;<  vj=json  bind:m  (read-json (rf 0 /browsing/visits i.days))
  =/  how=(map @t (set @t))
    %+  roll  `(list json)`?:(?=([%a *] vj) p.vj ~)
    |=  [v=json acc=(map @t (set @t))]
    =/  u=@t  (gs:orr v 'url')
    =/  h=@t  (gs:orr v 'how')
    ?:  |(=('' u) =('' h))  acc
    (~(put by acc) u (~(put in (~(gut by acc) u ~)) h))
  =/  subs=(list [host=@t at=@da])
    %+  murn  `(list json)`?:(?=([%a *] vj) p.vj ~)
    |=  v=json
    ^-  (unit [host=@t at=@da])
    ?.  =('form_submit' (gs:orr v 'how'))  ~
    =/  at=(unit @da)  (de-iso:orr (gs:orr v 'at'))
    ?~(at ~ `[(url-host:orr (gs:orr v 'url')) u.at])
  ;<  rest=(list held-day)  bind:m  (load-days t.days)
  (pure:m [[i.days ?:(?=([%o *] pj) p.pj ~) how subs] rest])
::  +mark-pages: the pages a pass took, written back into their days
::
++  mark-pages
  |=  [held=(list held-day) marks=(list [day=@ta key=@t p=bpage:orr])]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  held  (pure:m ~)
  =/  mine=(list [day=@ta key=@t p=bpage:orr])
    (skim marks |=([d=@ta *] =(d day.i.held)))
  ?~  mine  (mark-pages t.held marks)
  =/  next=(map @t json)
    %+  roll  `(list [day=@ta key=@t p=bpage:orr])`mine
    |=  [[* k=@t p=bpage:orr] acc=_pages.i.held]
    (~(put by acc) k (en-bpage:orr p))
  ;<  ~  bind:m  (put-json (rf 0 /browsing/pages day.i.held) [%o next])
  (mark-pages t.held marks)
::  +browse-trim: the text gone from pages read more than seven days
::  ago, on the days of the last month that could hold one
::
++  browse-trim
  |=  now=@da
  =/  m  (fiber:fiber:nexus ,@ud)
  ^-  form:m
  ;<  days=(list @ta)  bind:m  (page-days 0)
  =/  lo=@t  (day-of:orr (sub now ~d40))
  =/  hi=@t  (day-of:orr (sub now ~d7))
  =/  todo=(list @ta)  (skim days |=(d=@ta &(=(10 (met 3 d)) (aor lo d) (aor d hi))))
  =/  n=@ud  0
  |-
  ?~  todo  (pure:m n)
  ;<  j=json  bind:m  (read-json (rf 0 /browsing/pages i.todo))
  =/  got  (trim-pages:orr ?:(?=([%o *] j) p.j ~) now)
  ;<  ~  bind:m
    ?:  =(0 n.got)  (pure:(fiber:fiber:nexus ,~) ~)
    (put-json (rf 0 /browsing/pages i.todo) [%o day.got])
  $(todo t.todo, n (add n n.got))
::  +browse-fold: days more than 45 days back folded into their month's
::  grub, so a directory holds a few dozen grubs, not one a day for good
::  (a directory's children are what a tree walk pays for). Text is long
::  gone by then; a page keeps its day in its key.
::
++  browse-fold
  |=  now=@da
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  edge=@t  (day-of:orr (sub now ~d45))
  ;<  ~  bind:m  (fold-dir /browsing/visits edge)
  (fold-dir /browsing/pages edge)
++  fold-dir
  |=  [dir=path edge=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 dir) ~)
  ?.  ?=([%ball *] vw)  (pure:m ~)
  ?~  fil.ball.vw  (pure:m ~)
  =/  old=(list @ta)
    %+  skim  (sort (turn ~(tap by contents.u.fil.ball.vw) head) aor)
    |=(d=@ta &(=(10 (met 3 d)) (aor d edge) !=(d edge)))
  |-
  ?~  old  (pure:m ~)
  =/  mon=@ta  (end [3 7] i.old)
  ;<  dj=json  bind:m  (read-json (rf 0 dir i.old))
  ;<  mj=json  bind:m  (read-json (rf 0 dir mon))
  =/  next=json
    ?:  ?=([%a *] dj)  [%a (weld ?:(?=([%a *] mj) p.mj ~) p.dj)]
    ?.  ?=([%o *] dj)  mj
    :-  %o
    %-  ~(gas by ?:(?=([%o *] mj) p.mj ~))
    (turn ~(tap by p.dj) |=([k=@t v=json] [(rap 3 i.old '/' k ~) v]))
  ;<  ~  bind:m  (put-json (rf 0 dir mon) next)
  ;<  *  bind:m  (cull-soft:io (rf 0 dir i.old))
  $(old t.old)
::  +browse-record: browsing-last.json after a pass
::
++  browse-record
  |=  [now=@da unread=@ud tied=@ud sent=@ud filed=@ud trimmed=@ud notes=(list @t)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  %+  over:io  (rf 0 / %'browsing-last.json')
  :-  [/ %json]
  %-  pairs:enjs:format
  :~  ['pass_at' s+(en-iso:orr now)]
      ['unread' (numb:enjs:format unread)]
      ['tied' (numb:enjs:format tied)]
      ['sent' (numb:enjs:format sent)]
      ['filed' (numb:enjs:format filed)]
      ['trimmed' (numb:enjs:format trimmed)]
      ['notes' a+(turn (scag 20 notes) |=(t=@t `json`s+t))]
  ==
::  +propose-closes: a page's moves as proposals: each done move on an
::  approved or claimed action becomes a close for the owner to approve,
::  signed by the reader; nothing is moved (the owner's word, 2026-10-09:
::  an order placed closing its todo stays a proposal for now)
::
++  propose-closes
  |=  [moves=(list move:orr) acts=(list [id=@ta a=action:orr]) now=@da by=@t]
  =/  m  (fiber:fiber:nexus ,(list @t))
  ^-  form:m
  =/  ops=(list json)
    %+  murn  moves
    |=  mv=move:orr
    ^-  (unit json)
    ?.  =('done' status.mv)  ~
    =/  cur=(unit action:orr)  (act-by:orr acts id.mv)
    ?~  cur  ~
    ?.  ?=(?(%approved %claimed) status.u.cur)  ~
    =/  fresh=json
      %-  pairs:enjs:format
      :~  ['kind' s+'close']
          ['title' s+(cat 3 'Done? ' title.u.cur)]
          ['payload' (pairs:enjs:format ~[['action' s+id.mv] ['why' s+reason.mv]])]
          ['about' a+(turn ~(tap in about.u.cur) |=(b=@t `json`s+b))]
      ==
    `(pairs:enjs:format ~[['op' s+'act'] ['action' (fill-act-as:orr fresh now by)]])
  ?~  ops  (pure:m ~)
  ;<  *  bind:m  (file-ops-on ops /tg)
  (pure:m (turn ops |=(* `@t`'a close proposed for the owner')))
::  ==  the owner's hand on a page (version 101)
::
::  +not-about: the bodies the owner said a page is not about
::
++  not-about
  |=  [nots=(map @t json) url=@t]
  ^-  (set @t)
  (sy (strings:orr (ga:orr (pairs:enjs:format ~[['x' (~(gut by nots) url [%a ~])]]) 'x')))
::  +do-browse-not: the writer's: a body the page is not about, kept so
::  no pass ties them again
::
++  do-browse-not
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  url=@t  (gs:orr jon 'url')
  =/  body=@t  (gs:orr jon 'body')
  ?:  |(=('' url) =('' body))  (refuse 'browse-not' 'url and body: required')
  ;<  cur=(map @t json)  bind:m  (read-map (rf 0 / %'browsing-not.json'))
  =/  had=(set @t)  (not-about cur url)
  =/  next=(list @t)  ~(tap in (~(put in had) body))
  ;<  ~  bind:m
    (over:io (rf 0 / %'browsing-not.json') [[/ %json] [%o (~(put by cur) url a+(turn next |=(t=@t `json`s+t)))]])
  ;<  ~  bind:m  (note 'browse-not' & '')
  (pure:m |)
::  +hand-by: who a hand route signs as: the owner's cookie as the owner,
::  a key as its own name
::
++  hand-by  |=(act=actor ^-(@t by.act))
::  +visible-ids: what a view holds by the ids a browsing tie names: its
::  bodies, and its actions as action:<id>
::
++  visible-ids
  |=  seen=[all=(list loaded:orr) acts=(list [id=@ta a=action:orr])]
  ^-  (set @t)
  %-  silt
  %+  weld  (turn all.seen |=(l=loaded:orr `@t`id.l))
  (turn acts.seen |=([i=@ta *] (cat 3 'action:' i)))
::  +last-for: the last browsing pass as an actor reads it: a key gets it
::  without its notes, which name bodies of any kind (security audit 3.5)
::
++  last-for
  |=  [act=actor last=json]
  ^-  json
  ?:  owner.act  last
  ?.  ?=([%o *] last)  last
  [%o (~(del by p.last) 'notes')]
::  +find-page: a page's record on the days given, newest first, or ~
::
++  find-page
  |=  [days=(list @ta) url=@t]
  =/  m  (fiber:fiber:nexus ,(unit bpage:orr))
  ^-  form:m
  ?~  days  (pure:m ~)
  ;<  j=json  bind:m  (read-json (rf 1 /browsing/pages i.days))
  =/  v=json  (gj:orr j (url-key:orr url))
  ?:  ?=([%o *] v)  (pure:m `(de-bpage:orr v))
  (find-page t.days url)
::  +serve-browsing-page: GET /api/browsing/page?url=&title=: what the
::  extension's popup shows of the page in hand. Whether the ship would
::  read it at all; the bodies a pass tied it to, or the matcher would
::  now (less those the owner said it is not about); the bodies it is
::  research for; and the open plans to file it under or set it as the
::  place for
::
++  serve-browsing-page
  |=  [eyre-id=@ta args=quay:eyre act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  q=(map @t @t)  (~(gas by *(map @t @t)) args)
  =/  url=@t  (trim-cord:orr (~(gut by q) 'url' ''))
  =/  title=@t  (trim-cord:orr (~(gut by q) 'title' ''))
  ?:  =('' url)  (send-err eyre-id 400 'url: required')
  ;<  cfg-j=json  bind:m  (read-json (rf 1 / %'browsing.json'))
  =/  cfg=browsing-config:orr  (de-browsing-config:orr cfg-j)
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  all0=(list loaded:orr)  bind:m  (load-bodies 1)
  ;<  acts0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  ::  a key sees the page against its own view: the bodies, plans and
  ::  ties of its kinds only (security audit 3.5)
  ;<  hide=(set @t)  bind:m  (hide-of act)
  =/  seen  (view-of act all0 acts0 hide)
  =/  all=(list loaded:orr)  all.seen
  =/  acts=(list [id=@ta a=action:orr])  acts.seen
  ;<  nots=(map @t json)  bind:m  (read-map (rf 1 / %'browsing-not.json'))
  ;<  days=(list @ta)  bind:m  (page-days 1)
  ;<  rec=(unit bpage:orr)  bind:m  (find-page (scag 7 (flop (skim days |=(d=@ta =(10 (met 3 d)))))) url)
  =/  multi=(set @t)  (multi-of:orr schema)
  =/  idx=bmatch-index:orr  (browse-index:orr all acts multi now)
  =/  p=bpage:orr  (fall rec [url title '' now now 1 ~ ~ |])
  =/  no=(set @t)  (not-about nots url)
  ::  a hit an earlier pass stored is shown to a key only when it can see
  ::  it, since the pass that stored it saw every body
  =/  vis=(set @t)  (visible-ids seen)
  =/  tied=(list @t)
    =/  h=(list @t)  ?:(&(?=(^ rec) ?=(^ read.u.rec)) hits.p hits:(browse-hits:orr p ~ idx))
    (skip h |=(b=@t |((~(has in no) b) &(?=(^ scope.act) !(~(has in vis) b)))))
  =/  names=(map @t @t)
    (~(gas by *(map @t @t)) (turn (weld words.idx names.idx) |=([i=@t n=@t *] [i n])))
  =/  plans=(list plan:orr)  (browse-plans:orr all multi now)
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['url' s+url]
      ['skipped' b+(browsing-skip:orr url exclude.cfg)]
      ['kept' b+?=(^ rec)]
      ['read' ?.(&(?=(^ rec) ?=(^ read.u.rec)) ~ s+(en-iso:orr (need read.u.rec)))]
      ['tied' a+(turn tied |=(i=@t (pairs:enjs:format ~[['id' s+i] ['name' s+(~(gut by names) i i)]])))]
      ['filed' a+(turn (filed-for:orr all multi now url) |=([i=@t n=@t] (pairs:enjs:format ~[['id' s+i] ['name' s+n]])))]
      ['plans' a+(turn plans en-plan:orr)]
  ==
::  +serve-browsing-file: POST /api/browsing/file {url, body}: the page
::  filed under a body by the owner's hand, as its research, at once.
::  The owner's cookie signs as the owner (+owner-by), not as http
::
++  serve-browsing-file
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  url=@t  (trim-cord:orr (gs:orr jon 'url'))
  =/  body=@t  (gs:orr jon 'body')
  =/  pk  (parse-bid:orr body)
  ?:  |(=('' url) ?=(~ pk))  (send-err eyre-id 400 'url and body: required, body a body id')
  ::  a body outside a key's kinds reads as missing (security audit 3.5)
  ?:  &(?=(^ scope.act) !(kind-in-scope:orr u.scope.act kind.u.pk))  (send-err eyre-id 404 'no such body')
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body))
  ?.  ex  (send-err eyre-id 404 'no such body')
  ;<  now=@da  bind:m  get-time:io
  %^  write-then  eyre-id  (file-op:orr body url now (hand-by act))
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['body' s+body]]))
::  +serve-browsing-unrelate: POST /api/browsing/unrelate {url, body}:
::  the page is not about that body: no pass ties them again, and any
::  research row tying them is taken back
::
++  serve-browsing-unrelate
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  url=@t  (trim-cord:orr (gs:orr jon 'url'))
  =/  body=@t  (gs:orr jon 'body')
  ?:  |(=('' url) =('' body))  (send-err eyre-id 400 'url and body: required')
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  ::  a key unrelates only what its view holds, a body or an action:<id>
  ::  tie; the owner may send any string (security audit 3.5)
  ;<  ok=?  bind:m
    =/  n  (fiber:fiber:nexus ,?)
    ?~  scope.act  (pure:n &)
    ;<  acts=(list [id=@ta a=action:orr])  bind:n  (load-actions 1)
    ;<  hide=(set @t)  bind:n  (hide-of act)
    (pure:n (~(has in (visible-ids (view-of act all acts hide))) body))
  ?.  ok  (send-err eyre-id 404 'no such body')
  ;<  ~  bind:m  (poke-writer 1 (pairs:enjs:format ~[['op' s+'browse-not'] ['url' s+url] ['body' s+body]]))
  =/  l=(unit loaded:orr)  (loaded-of:orr all body)
  =/  ids=(list @ta)  ?~(l ~ (research-rows:orr u.l url))
  =/  todo=(list @ta)  ids
  |-
  ?^  todo
    ;<  ~  bind:m  (poke-writer 1 (retract-op:orr i.todo 'the owner: this page is not about it' (hand-by act)))
    $(todo t.todo)
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['retracted' (numb:enjs:format (lent ids))]]))
::  +serve-browsing-place: POST /api/browsing/place {url, title, plan}:
::  the page is the place for a plan: the place made or found, the plan's
::  location set to it; place lookups fill its address
::
++  serve-browsing-place
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  url=@t  (trim-cord:orr (gs:orr jon 'url'))
  =/  plan=@t  (gs:orr jon 'plan')
  =/  pk  (parse-bid:orr plan)
  ?:  |(=('' url) ?=(~ pk))  (send-err eyre-id 400 'url and plan: required, plan a body id')
  ?.  ?=(?(%situation %activity) kind.u.pk)  (send-err eyre-id 400 'plan: a situation or an activity')
  ::  a key sets the place of a plan of its kinds, and only when places
  ::  are its kind too, since the place is made or found (audit 3.5)
  ?:  ?&  ?=(^ scope.act)
          |(!(kind-in-scope:orr u.scope.act kind.u.pk) !(kind-in-scope:orr u.scope.act %place))
      ==
    (send-err eyre-id 404 'no such plan')
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  ?~  (loaded-of:orr all plan)  (send-err eyre-id 404 'no such plan')
  ;<  now=@da  bind:m  get-time:io
  =/  got  (place-ops:orr plan url (gs:orr jon 'title') all (multi-of:orr schema) now (hand-by act))
  =/  todo=(list json)  ops.got
  |-
  ?^  todo
    ;<  ~  bind:m  (poke-writer 1 i.todo)
    $(todo t.todo)
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['place' s+place.got] ['plan' s+plan]]))
::  +serve-browsing-recent: GET /api/browsing/recent: the day page's
::  card. What the owner has been into, the pages filed under a plan in
::  the last fortnight, the forms left waiting, and the last pass
::
++  serve-browsing-recent
  |=  [eyre-id=@ta act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ij=json  bind:m  (read-json (rf 1 / %'browsing-interests.json'))
  ;<  last0=json  bind:m  (read-json (rf 1 / %'browsing-last.json'))
  =/  last=json  (last-for act last0)
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  all0=(list loaded:orr)  bind:m  (load-bodies 1)
  ;<  acts0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  ::  the research and the forms of the key's own view (audit 3.5)
  ;<  hide=(set @t)  bind:m  (hide-of act)
  =/  seen  (view-of act all0 acts0 hide)
  =/  all=(list loaded:orr)  all.seen
  =/  acts=(list [id=@ta a=action:orr])  acts.seen
  ;<  now=@da  bind:m  get-time:io
  =/  forms=(list [id=@ta a=action:orr])
    %+  skim  acts
    |=  [* a=action:orr]
    ?&  =('browsing' by.a)  =(%task kind.a)  ?=(?(%proposed %approved) status.a)
        =('Finish ' (end [3 7] title.a))
    ==
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['interests' ij]
      :-  'research'
      :-  %a
      %+  turn  (research-recent:orr all (multi-of:orr schema) now)
      |=([i=@t n=@t u=@t at=@da] (pairs:enjs:format ~[['id' s+i] ['name' s+n] ['url' s+u] ['at' s+(en-iso:orr at)]]))
      ['forms' a+(turn forms |=([i=@ta a=action:orr] (pairs:enjs:format ~[['id' s+i] ['title' s+title.a]])))]
      ['last' last]
  ==
::  ==  a lattice page followed (version 66)
::
::  +serve-follow: POST /api/follow {path, title, text, links}: a page
::  the owner sends from lattice, with the pages it links. The page is
::  handed to the read channel as the owner's own words, with a line
::  saying which situation it is the record of once it has one, and a
::  follow grub is written or renewed, so the fiber looks at the page
::  from now on. Answers 202 at once; the read is the read fiber's.
::  Sending a page followed already reads it again now.
::
++  serve-follow
  |=  [eyre-id=@ta jon=json act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  =/  page=@t  (trim-cord:orr (gs:orr jon 'path'))
  ?:  |(=('' page) ?=(~ (page-segs:orr page)))  (send-err eyre-id 400 'path: a lattice page path is required')
  =/  text=@t  (trim-cord:orr (gs:orr jon 'text'))
  ?:  =('' text)  (send-err eyre-id 400 'text: required')
  ?:  (gth (met 3 text) follow-cap:orr)  (send-err eyre-id 413 'text: over 64 KB')
  =/  title=@t  (trim-cord:orr (gs:orr jon 'title'))
  =/  links=(list @t)  (scag 20 (strings:orr (ga:orr jon 'links')))
  ;<  now=@da  bind:m  get-time:io
  =/  name=@ta  (follow-name:orr page)
  ;<  was=json  bind:m  (follow-doc 1 name)
  ;<  sit=(unit [@t @t])  bind:m  (follow-situation 1 (gs:orr was 'situation'))
  ;<  base=(unit path)  bind:m  (find-base %lattice)
  ;<  linked=(list [@t @t])  bind:m  (linked-pages base links)
  ;<  rev=@t  bind:m  (page-rev base page)
  =/  doc=json
    %-  pairs:enjs:format
    :~  ['path' s+page]
        ['title' s+title]
        ['links' a+(turn links |=(l=@t `json`s+l))]
        ['situation' ?:(=('' (gs:orr was 'situation')) ~ s+(gs:orr was 'situation'))]
        ['status' s+?:(=('following' (gs:orr was 'status')) 'following' 'queued')]
        ['note' s+'']
        ['rev' s+rev]
        ['sent_at' s+(en-iso:orr now)]
        ['read_at' s+(gs:orr was 'read_at')]
    ==
  ::  write /follows/<name> before waking read.sig so fast reads never race it
  ;<  ~  bind:m  (put-follow 1 name doc)
  ;<  ~  bind:m  (follow-hand 1 page title text linked sit act now)
  (send-json eyre-id 202 (pairs:enjs:format ~[['ok' b+&] ['path' s+page] ['status' s+(gs:orr doc 'status')]]))
::  +serve-follow-stop: POST /api/follow/stop {path}: the owner stops
::  following a page. The follow grub goes; the situation and its facts
::  stay, and sending the page again follows it afresh.
::
++  serve-follow-stop
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  =/  page=@t  (trim-cord:orr (gs:orr jon 'path'))
  ?:  |(=('' page) ?=(~ (page-segs:orr page)))  (send-err eyre-id 400 'path: a lattice page path is required')
  =/  name=@ta  (follow-name:orr page)
  ;<  was=json  bind:m  (follow-doc 1 name)
  ?:  =('' (gs:orr was 'path'))  (send-err eyre-id 404 'no such follow')
  ;<  *  bind:m  (cull-soft:io (rf 1 /follows name))
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['path' s+page]]))
::  +serve-follow-get: GET /api/follow?path=: the follow of one page as
::  it stands, its situation read live; status none for a page never sent
::
++  serve-follow-get
  |=  [eyre-id=@ta args=quay:eyre]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  page=@t  (fall (~(get by (~(gas by *(map @t @t)) args)) 'path') '')
  ?:  =('' page)  (send-err eyre-id 400 'path: required')
  ;<  doc=json  bind:m  (follow-doc 1 (follow-name:orr page))
  ?:  =('' (gs:orr doc 'path'))
    (send-json eyre-id 200 (pairs:enjs:format ~[['path' s+page] ['status' s+'none']]))
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  ;<  now=@da  bind:m  get-time:io
  (send-json eyre-id 200 (follow-view:orr doc all (multi-of:orr schema) acts now))
::  +follow-doc: a follow's grub as JSON, {} when there is none
::
++  follow-doc
  |=  [up=@ud name=@ta]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (rf up /follows name) ~)
  ?.  ?=([~ %file *] vw)  (pure:m [%o ~])
  (pure:m (fall (mole |.(;;(json (sang-noun:tarball sang.u.vw)))) [%o ~]))
::  +put-follow: a follow's grub written, made when there is none
::
++  put-follow
  |=  [up=@ud name=@ta doc=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (rf up /follows name) ~)
  ?:  ?=([~ %file *] vw)  (over:io (rf up /follows name) [[/ %json] doc])
  ;<  *  bind:m  (make-soft:io (rf up /follows name) |+[[[/ %json] doc] ~])
  (pure:m ~)
::  +keep-follow: a follow's grub written only while it is there, so a
::  pass that was reading the page never brings a stopped follow back
::
++  keep-follow
  |=  [name=@ta doc=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  still=?  bind:m  (peek-exists:io (rf 0 /follows name))
  ?.  still  (pure:m ~)
  (over:io (rf 0 /follows name) [[/ %json] doc])
::  +follow-situation: a situation's id and name as the ship holds it,
::  for the line the reader is handed; ~ when the follow has none yet
::
++  follow-situation
  |=  [up=@ud sit=@t]
  =/  m  (fiber:fiber:nexus ,(unit [@t @t]))
  ^-  form:m
  ?:  =('' sit)  (pure:m ~)
  ;<  all=(list loaded:orr)  bind:m  (load-bodies up)
  =/  l=(unit loaded:orr)  (loaded-of:orr all sit)
  ?~  l  (pure:m ~)
  (pure:m `[sit name.body.u.l])
::  +page-road: a grub of a page where lattice keeps it: R/page/<segments>/<name>
::  for a page the editor holds, R/pub/vault/<segments>/gmi for one that
::  only exists published (lattice's docs/orrery.md)
::
++  page-road
  |=  [base=path page=@t name=@ta]
  ^-  (unit road:tarball)
  =/  segs=(unit path)  (page-segs:orr page)
  ?~  segs  ~
  ?:  =(%gmi name)  `[%& %& (weld base `path`[%pub %vault u.segs]) %gmi]
  `[%& %& (weld base `path`[%page u.segs]) name]
::  +page-view: a page's text grub where lattice keeps it: its data,
::  else its published body; ~ without lattice, the road or the page
::
++  page-view
  |=  [base=(unit path) page=@t]
  =/  m  (fiber:fiber:nexus ,(unit view:nexus))
  ^-  form:m
  ?~  base  (pure:m ~)
  =/  road=(unit road:tarball)  (page-road u.base page %data)
  =/  pub=(unit road:tarball)  (page-road u.base page %gmi)
  ?:  |(?=(~ road) ?=(~ pub))  (pure:m ~)
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io u.road ~)
  ?:  ?=([~ %file *] vw)  (pure:m vw)
  ;<  pw=(unit view:nexus)  bind:m  (peek-soft:io u.pub ~)
  ?.  ?=([~ %file *] pw)  (pure:m ~)
  (pure:m pw)
::  +page-rev: the revision of a page's data grub as a cord, '' when it
::  cannot be read; the fiber reads the page again when it moves
::
++  page-rev
  |=  [base=(unit path) page=@t]
  =/  m  (fiber:fiber:nexus ,@t)
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (page-view base page)
  ?.  ?=([~ %file *] vw)  (pure:m '')
  (pure:m (scot %uv (sham cass.u.vw)))
::  +lattice-rules: the owner's own memory entries in lattice under
::  orrery/preferences, each one standing preference (version 117), read
::  through the road orrery has into lattice. An entry is a directory of
::  its key holding the grub entry, whose head is the body. None without
::  lattice or the road
::
++  lattice-rules
  =/  m  (fiber:fiber:nexus ,(list @t))
  ^-  form:m
  ;<  base=(unit path)  bind:m  (find-base %lattice)
  ?~  base  (pure:m ~)
  =/  dir=path  (weld u.base /know/vault/orrery/preferences)
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io [%& %| dir] ~)
  ?.  ?=([~ %ball *] vw)  (pure:m ~)
  ::  the directory read is deep, so each entry is read out of it
  ::  rather than once more on its own (version 120)
  %-  pure:m
  %+  murn  (sort (turn ~(tap by dir.ball.u.vw) head) aor)
  |=  name=@ta
  ^-  (unit @t)
  =/  sub=(unit ball:tarball)  (~(get by dir.ball.u.vw) name)
  ?~  sub  ~
  ?~  fil.u.sub  ~
  =/  got  (~(get by contents.u.fil.u.sub) %entry)
  ?~  got  ~
  =/  body=(unit @t)  (mole |.(-:;;([@t @da (set @t) *] (sang-noun:tarball sang.u.got))))
  ?~(body ~ (rule-of-entry:orr u.body))
::  +body-notes: the text of the lattice page whose path is each body's
::  id, for the bodies that have one (version 117): a person's page is
::  person/sarah, a place's place/home. None without lattice or the road
::  into it, which the owner grants for pages sent to orrery
::
++  body-notes
  |=  ls=(list loaded:orr)
  =/  m  (fiber:fiber:nexus ,(list [id=@t text=@t]))
  ^-  form:m
  ;<  base=(unit path)  bind:m  (find-base %lattice)
  ?~  base  (pure:m ~)
  =|  out=(list [id=@t text=@t])
  |-
  ?~  ls  (pure:m (flop out))
  ;<  t=(unit @t)  bind:m  (page-text base id.i.ls)
  =/  txt=@t  ?~(t '' (trim-cord:orr u.t))
  $(ls t.ls, out ?:(=('' txt) out [[id.i.ls txt] out]))
::  +page-text: a page's text where lattice keeps it: its data grub is
::  the text as written for a content page; a computed page (show
::  %noun) and a page that cannot be read give ~
::
++  page-text
  |=  [base=(unit path) page=@t]
  =/  m  (fiber:fiber:nexus ,(unit @t))
  ^-  form:m
  ?~  base  (pure:m ~)
  =/  show=(unit road:tarball)  (page-road u.base page %show)
  ?~  show  (pure:m ~)
  ;<  sv=(unit view:nexus)  bind:m  (peek-soft:io u.show ~)
  ?:  &(?=([~ %file *] sv) =(%noun (fall (mole |.(;;(@tas (sang-noun:tarball sang.u.sv)))) %text)))
    (pure:m ~)
  ;<  vw=(unit view:nexus)  bind:m  (page-view base page)
  ?.  ?=([~ %file *] vw)  (pure:m ~)
  (pure:m (mole |.(;;(@t (sang-noun:tarball sang.u.vw)))))
::  +linked-pages: the text of each page a sent page links, one hop,
::  those that can be read
::
++  linked-pages
  |=  [base=(unit path) links=(list @t)]
  =/  m  (fiber:fiber:nexus ,(list [@t @t]))
  ^-  form:m
  ?~  links  (pure:m ~)
  ;<  t=(unit @t)  bind:m  (page-text base i.links)
  ;<  rest=(list [@t @t])  bind:m  $(links t.links)
  (pure:m ?~(t rest [[i.links u.t] rest]))
::  +follow-hand: a page handed to the read channel as the owner's own
::  words, source lattice/<page>, the way +serve-read hands a text in.
::  up is the caller's depth: 1 from a request fiber, 0 from the follow
::  fiber; a road one level too high leaves the instance and parks it
::
++  follow-hand
  |=  [up=@ud page=@t title=@t text=@t linked=(list [@t @t]) sit=(unit [@t @t]) act=actor now=@da]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  body=@t  (follow-text:orr page title text linked sit)
  =/  id=@t  (rap 3 (crip ((d-co:co 13) (ms-of:orr now))) '-' (scot %ux (end [3 4] (sham body now))) ~)
  =/  item=json
    %-  pairs:enjs:format
    :~  ['id' s+id]
        ['text' s+body]
        ['title' s+?:(=('' title) page title)]
        ['source' (pairs:enjs:format ~[['kind' s+'lattice'] ['id' s+page]])]
        ['who' s+'person/me']
        ['at' s+(en-iso:orr now)]
        ['by' s+by.act]
        ['scope' ~]
    ==
  ;<  *  bind:m  (make-soft:io (rf up /read-inbox `@ta`id) |+[[[/ %json] item] ~])
  (over:io (rf up /read-inbox %rev) [[/ %json] (numb:enjs:format (ms-of:orr now))])
::  +follow-read: the read fiber's word on a page it read: the follow
::  gains the situation the read made or moved on, and stands following;
::  a read that made no situation leaves the follow failed, saying so.
::  The facts land before this does: a situation closed in between was
::  marked resolved by a pass and is marked following again here, so the
::  pass is woken to look once more
::
++  follow-read
  |=  [page=@t sit=(unit @t) now=@da]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  name=@ta  (follow-name:orr page)
  ;<  doc=json  bind:m  (follow-doc 0 name)
  ?:  =('' (gs:orr doc 'path'))  (pure:m ~)
  =/  had=@t  (gs:orr doc 'situation')
  =/  got=@t  ?^(sit u.sit had)
  =.  doc  (set-key:orr doc 'read_at' s+(en-iso:orr now))
  =.  doc  (set-key:orr doc 'situation' ?:(=('' got) ~ s+got))
  =.  doc  (set-key:orr doc 'status' s+?:(=('' got) 'failed' 'following'))
  =.  doc  (set-key:orr doc 'note' s+?:(=('' got) 'the page read made no situation; edit it to say what is going on and send it again' ''))
  ;<  ~  bind:m  (keep-follow name doc)
  ;<  *  bind:m  (poke-soft:io (rf 0 / %'follow.sig') [[/ %sig] ~])
  (pure:m ~)
::  +follow-pass: each follow looked at: a page edited since it was last
::  read is handed in again; one gone is looked for in lattice's
::  moves.json and followed at its new path, or left failed when
::  deleted; one whose situation is over is left resolved. Without
::  lattice or its road, each follow says so and nothing else happens
::
++  follow-pass
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 /follows) ~)
  ?.  ?=([%ball *] vw)  (pure:m ~)
  ?~  fil.ball.vw  (pure:m ~)
  =/  names=(list @ta)  (turn ~(tap by contents.u.fil.ball.vw) head)
  ?~  names  (pure:m ~)
  ;<  base=(unit path)  bind:m  (find-base %lattice)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  now=@da  bind:m  get-time:io
  =/  multi=(set @t)  (multi-of:orr schema)
  =/  todo=(list @ta)  names
  |-
  ?~  todo  (pure:m ~)
  ;<  doc=json  bind:m  (follow-doc 0 i.todo)
  =/  page=@t  (gs:orr doc 'path')
  =/  status=@t  (gs:orr doc 'status')
  ?.  &(!=('' page) |(=('following' status) =('queued' status)))  $(todo t.todo)
  ::  over: the situation closed or cancelled, by whoever
  ?:  &(=('following' status) (follow-over:orr doc all multi now))
    =/  l=(unit loaded:orr)  (loaded-of:orr all (gs:orr doc 'situation'))
    =/  outcome=@t  ?~(l '' (winner-text:orr (fold:orr rows.u.l multi now) 'outcome'))
    =.  doc  (set-key:orr doc 'status' s+'resolved')
    =.  doc  (set-key:orr doc 'note' s+?:(=('' outcome) 'the situation is over' (cat 3 'resolved: ' outcome)))
    ;<  ~  bind:m  (keep-follow i.todo doc)
    $(todo t.todo)
  ?~  base
    ;<  ~  bind:m  (keep-follow i.todo (set-key:orr doc 'note' s+'lattice is not installed, so the page is not followed'))
    $(todo t.todo)
  ;<  rev=@t  bind:m  (page-rev base page)
  ?:  =('' rev)
    ::  gone, or the road refused: moves.json says which, when it answers
    ;<  mv=(unit view:nexus)  bind:m  (peek-soft:io [%& %& u.base %'moves.json'] ~)
    ?.  ?=([~ %file *] mv)
      =/  said=@t  'the page could not be read: lattice\'s road is refused, or the page is gone'
      ;<  ~  bind:m  ?:(=(said (gs:orr doc 'note')) (pure:(fiber:fiber:nexus ,~) ~) (keep-follow i.todo (set-key:orr doc 'note' s+said)))
      $(todo t.todo)
    =/  moves=json  (fall (mole |.(;;(json (sang-noun:tarball sang.u.mv)))) [%o ~])
    =/  to=(unit @t)  (moved-to:orr page moves)
    ?~  to
      =.  doc  (set-key:orr doc 'status' s+'failed')
      =.  doc  (set-key:orr doc 'note' s+'the page was deleted')
      ;<  ~  bind:m  (keep-follow i.todo doc)
      $(todo t.todo)
    ::  moved: the follow goes under its new path's name, the old grub goes
    =/  neo=@ta  (follow-name:orr u.to)
    =.  doc  (set-key:orr doc 'path' s+u.to)
    ;<  still=?  bind:m  (peek-exists:io (rf 0 /follows i.todo))
    ?.  still  $(todo t.todo)
    ;<  ~  bind:m  (put-follow 0 neo doc)
    ;<  *  bind:m  ?:(=(neo i.todo) (pure:(fiber:fiber:nexus ,(unit tang)) ~) (cull-soft:io (rf 0 /follows i.todo)))
    $(todo t.todo)
  ?:  =(rev (gs:orr doc 'rev'))  $(todo t.todo)
  ::  edited: read again, the situation named so the facts land on it
  ;<  text=(unit @t)  bind:m  (page-text base page)
  ?~  text
    =.  doc  (set-key:orr doc 'rev' s+rev)
    ;<  ~  bind:m  (keep-follow i.todo (set-key:orr doc 'note' s+'the page is not text, so it is not read'))
    $(todo t.todo)
  =/  sit=@t  (gs:orr doc 'situation')
  =/  l=(unit loaded:orr)  ?:(=('' sit) ~ (loaded-of:orr all sit))
  =/  named=(unit [@t @t])  ?~(l ~ `[sit name.body.u.l])
  ;<  linked=(list [@t @t])  bind:m  (linked-pages base (strings:orr (ga:orr doc 'links')))
  ;<  ~  bind:m  (follow-hand 0 page (gs:orr doc 'title') u.text linked named [| 'owner' ~] now)
  =.  doc  (set-key:orr doc 'rev' s+rev)
  =.  doc  (set-key:orr doc 'note' s+'')
  ;<  ~  bind:m  (keep-follow i.todo doc)
  $(todo t.todo)
::  ==  time to leave (version 69)
::
::  +serve-travel: the settings without the token, and when the ship
::  last heard where the owner is (when, never where)
::
++  serve-travel
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / %'travel.json'))
  ;<  pos=json  bind:m  (read-json (rf 1 / %'position.json'))
  =/  view=json  (en-travel-config-masked:orr (de-travel-config:orr doc))
  (send-json eyre-id 200 (set-key:orr view 'position_at' ?:(=('' (gs:orr pos 'at')) ~ s+(gs:orr pos 'at'))))
::  +serve-position: POST /api/position {lat, lon, acc?, at?}: where the
::  owner is now, from their phone. One grub, overwritten: never an
::  observation, so never a history and never in a body shared with
::  another ship. Left is the time of the newest fix forty kilometres or
::  more from home, so coming home ends a stretch away (version 103).
::  The leave fiber is poked to look again
::
++  serve-position
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  =/  num  |=(k=@t =/(v (gj:orr jon k) ?:(?=([%n *] v) p.v ?:(?=([%s *] v) p.v ''))))
  =/  lat=@t  (num 'lat')
  =/  lon=@t  (num 'lon')
  ?.  &((coordinate:orr lat 90) (coordinate:orr lon 180))
    (send-err eyre-id 400 'lat, lon: decimal degrees are required')
  ;<  now=@da  bind:m  get-time:io
  =/  at=@da  (min now (fall (de-iso:orr (gs:orr jon 'at')) now))
  ;<  old=json  bind:m  (read-json (rf 1 / %'position.json'))
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  ;<  gc=json  bind:m  (read-json (rf 1 / %'geocache.json'))
  =/  off=(unit @ud)
    (fix-off:orr (pairs:enjs:format ~[['lat' s+lat] ['lon' s+lon]]) (home-point:orr all (multi-of:orr schema) now gc))
  =/  left=@t  ?:(&(?=(^ off) (gte u.off 40.000)) (en-iso:orr at) (gs:orr old 'left'))
  ::  the phone's current device zone (version NN): kept as the local
  ::  zone, which the brief, nudges and rhythm follow. Stored only when
  ::  the ship can render it, else the old one; events stay on the home
  ::  zone (owner-tz), which this never changes
  =/  dz=@t  (gs:orr jon 'zone')
  =/  zone=@t  ?:((~(has by zones:orr) dz) dz (gs:orr old 'zone'))
  =/  doc=json
    %-  pairs:enjs:format
    :~  ['lat' s+lat]
        ['lon' s+lon]
        ['acc' s+(num 'acc')]
        ['at' s+(en-iso:orr at)]
        ['left' ?:(=('' left) ~ s+left)]
        ['zone' ?:(=('' zone) ~ s+zone)]
    ==
  ;<  ~  bind:m  (over:io (rf 1 / %'position.json') [[/ %json] doc])
  ::  the phone is answered first: a poke waits until its loop takes it,
  ::  and the location loop can be waiting on a peer that is down
  ;<  ~  bind:m  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&]]))
  ;<  ~  bind:m  (nudge 1 %'leave.sig')
  ;<  ~  bind:m  (nudge 1 %'location.sig')
  (pure:m ~)
::  +serve-day: a day of health or of work, checked and kept in its
::  store, the newest sixty days, replacing a day sent before (version 74)
::
++  serve-day
  |=  [eyre-id=@ta jon=json name=@ta check=$-(json (each json @t))]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  got=(each json @t)  (check jon)
  ?:  ?=(%| -.got)  (send-err eyre-id 400 p.got)
  ;<  store=json  bind:m  (read-json (rf 1 / name))
  =/  day=@t  (gs:orr p.got 'day')
  ;<  ~  bind:m  (over:io (rf 1 / name) [[/ %json] (keep-days:orr store day p.got)])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['day' s+day]]))
::  +leave-record: what the leave fiber did, in leave-last.json: when,
::  the notes, the plan for the next appointment, and the keys of the
::  occurrences already alerted (the last fifty). No coordinate, no
::  token: the record is read by the page and kept with the rest
::
++  leave-record
  |=  [last=json now=@da notes=(list @t) plan=json alerted=(list @t) quiet=(list @t)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  doc=json
    %-  pairs:enjs:format
    :~  ['at' s+(en-iso:orr now)]
        ['notes' a+(turn notes |=(n=@t `json`s+n))]
        ['next' plan]
        ['alerted' a+(turn (scag 50 alerted) |=(k=@t `json`s+k))]
        ['quiet' a+(turn (scag 50 quiet) |=(k=@t `json`s+k))]
    ==
  ?:  =(doc last)  (pure:m ~)
  (over:io (rf 0 / %'leave-last.json') [[/ %json] doc])
::  +geocode: an address's point, from the cache or from Mapbox, which
::  is asked for a permanent result so it may be kept
::
++  geocode
  |=  [cfg=travel-config:orr addr=@t]
  =/  m  (fiber:fiber:nexus ,[pt=(unit [lat=@t lon=@t]) why=@t])
  ^-  form:m
  =/  key=@t  (addr-key:orr addr)
  ?:  =('' key)  (pure:m [~ 'it has no address'])
  ;<  cache=json  bind:m  (read-json (rf 0 / %'geocache.json'))
  =/  hit=(unit [@t @t])  (geo-of:orr (gj:orr cache key))
  ?^  hit  (pure:m [hit ''])
  ::  a miss is kept too, so it is not paid for again (version 77)
  ?:  =(s+'none' (gj:orr cache key))  (pure:m [~ 'Mapbox found no such address'])
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m  (post-json (geocode-url:orr api.cfg token.cfg) '' (geocode-body:orr addr) ~s30 %geocode)
  ?.  =(200 status.got)
    (pure:m [~ ?:(=(0 status.got) (cat 3 'Mapbox was not reached: ' (end [3 120] body.got)) (cat 3 'Mapbox answered ' (scot %ud status.got)))])
  =/  pt=(unit [lat=@t lon=@t])  (geocode-point:orr (fall (de:json:html body.got) ~))
  ?~  pt
    ;<  ~  bind:m  (over:io (rf 0 / %'geocache.json') [[/ %json] (set-key:orr cache key s+'none')])
    (pure:m [~ 'Mapbox found no such address'])
  ;<  ~  bind:m  (over:io (rf 0 / %'geocache.json') [[/ %json] (set-key:orr cache key s+(rap 3 lat.u.pt ',' lon.u.pt ~))])
  (pure:m [pt ''])
::  +serve-search: the place lookups' settings, the key masked
::
++  serve-search
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (search-doc 1)
  (send-json eyre-id 200 (en-search-masked:orr (de-search:orr doc)))
::  +search-pass: Brave Search fills in thin places (version 87): ten at
::  most a pass, a second apart, each looked up once a month, the
::  month's lookups under the cap; only what a place lacks is filed, by
::  the search, the owner's facts never touched. Nothing without the
::  owner's key and switch, and nothing but a place's name and home's
::  point is sent. A 401 or a 429 stops the pass and is noted
::
++  search-pass
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (search-doc 0)
  =/  cfg=search-config:orr  (de-search:orr cfg-j)
  ?.  &(enabled.cfg !=('' key.cfg))  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ;<  last=json  bind:m  (read-json (rf 0 / %'search-last.json'))
  =/  month=@t  (end [3 7] (en-iso:orr now))
  =/  used=@ud  ?:(=(month (gs:orr last 'month')) (fall (gn:orr last 'used') 0) 0)
  =/  seen=(map @t @da)
    =/  sj=json  (gj:orr last 'seen')
    ?.  ?=([%o *] sj)  ~
    %-  ~(gas by *(map @t @da))
    (murn ~(tap by p.sj) |=([k=@t v=json] =/(d (de-iso:orr ?:(?=([%s *] v) p.v '')) ?~(d ~ `[k u.d]))))
  =/  record
    |=  [note=@t used=@ud seen=(map @t @da) looked=@ud filled=@ud]
    %+  over:io  (rf 0 / %'search-last.json')
    :-  [/ %json]
    %-  pairs:enjs:format
    :~  ['at' s+(en-iso:orr now)]  ['month' s+month]  ['used' (numb:enjs:format used)]
        ['looked' (numb:enjs:format looked)]  ['filled' (numb:enjs:format filled)]  ['note' s+note]
        ['seen' [%o (~(run by seen) |=(d=@da `json`s+(en-iso:orr d)))]]
    ==
  ?:  (gte used cap.cfg)  (record 'the month\'s lookups are used up' used seen 0 0)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  gc=json  bind:m  (read-json (rf 0 / %'geocache.json'))
  =/  multi=(set @t)  (multi-of:orr schema)
  =/  home  (home-point:orr all multi now gc)
  ?~  home  (record 'no point for home: the lookups search near home' used seen 0 0)
  =/  todo=(list [id=@t name=@t])  (scag (min 10 (sub cap.cfg used)) (thin-places:orr all multi now seen))
  =|  rows=(list json)
  =|  looked=@ud
  =|  note=@t
  |-
  ?~  todo
    ;<  *  bind:m  ?~(rows (pure:(fiber:fiber:nexus ,@ud) 0) (file-ops-on (observe-ops:orr ~ rows) /search))
    (record note (add used looked) seen looked (lent rows))
  =/  hdrs=(list [key=@t value=@t])  ~[['x-subscription-token' key.cfg] ['accept' 'application/json']]
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    (fetch-json [%'GET' (place-search-url:orr api.cfg name.i.todo u.home) hdrs ~] ~s30 %search)
  ?:  |(=(401 status.got) =(403 status.got) =(429 status.got))
    $(todo ~, note (cat 3 'Brave Search answered ' (crip (a-co:co status.got))), looked +(looked))
  =/  w=(map @t (list row:orr))
    =/  l=(unit loaded:orr)  (loaded-of:orr all id.i.todo)
    ?~(l ~ (fold:orr rows.u.l multi now))
  =/  found=(unit found-place:orr)
    ?.  =(200 status.got)  ~
    (found-of:orr (fall (de:json:html body.got) ~) name.i.todo)
  =/  more=(list json)  ?~(found ~ (place-facts:orr id.i.todo w u.found now))
  ;<  now2=@da  bind:m  get-time:io
  ;<  ~  bind:m  ?~(t.todo (pure:(fiber:fiber:nexus ,~) ~) (wait:io (add now2 ~s1)))
  $(todo t.todo, rows (weld rows more), looked +(looked), seen (~(put by seen) id.i.todo now2))
::  +geocode-known: a point for every address the ship knows (version
::  77): a place's address becomes its geo, the ship's, and a location
::  written as text goes into the geocache, where the leave fiber and the
::  brief find it. Fifty a pass at most, each address paid for once; none
::  without time to leave's Mapbox token
::
++  geocode-known
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 0 / %'travel.json'))
  =/  cfg=travel-config:orr  (de-travel-config:orr cfg-j)
  ?:  =('' token.cfg)  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  known  (known-addresses:orr all (multi-of:orr schema) now)
  ;<  cache=json  bind:m  (read-json (rf 0 / %'geocache.json'))
  =/  texts=(list @t)
    (scag 50 (skip texts.known |=(t=@t !=(~ (gj:orr cache (addr-key:orr t))))))
  =/  places=(list [id=@t addr=@t])  (scag (sub 50 (lent texts)) places.known)
  ;<  ~  bind:m
    =/  n  (fiber:fiber:nexus ,~)
    |-
    ?~  texts  (pure:n ~)
    ;<  *  bind:n  (geocode cfg i.texts)
    $(texts t.texts)
  =|  rows=(list json)
  |-
  ?~  places
    ?:  =(~ rows)  (pure:m ~)
    ;<  *  bind:m  (file-ops-on (observe-ops:orr ~ rows) /geocode)
    (pure:m ~)
  ;<  got=[pt=(unit [lat=@t lon=@t]) why=@t]  bind:m  (geocode cfg addr.i.places)
  =?  rows  ?=(^ pt.got)
    [(obs-row:orr id.i.places 'geo' s+(rap 3 lat.u.pt.got ',' lon.u.pt.got ~) now ~ 90 ['mapbox' 'geocode'] 'ship') rows]
  $(places t.places)
::  +point-of: where an appointment is: the place it names, by its geo,
::  else its address; else the address as written
::
++  point-of
  |=  [cfg=travel-config:orr all=(list loaded:orr) multi=(set @t) now=@da a=appointment:orr]
  =/  m  (fiber:fiber:nexus ,[pt=(unit [lat=@t lon=@t]) why=@t])
  ^-  form:m
  ?~  place.a  (geocode cfg where.a)
  =/  l=(unit loaded:orr)  (loaded-of:orr all u.place.a)
  ?~  l  (geocode cfg where.a)
  =/  w=(map @t (list row:orr))  (fold:orr rows.u.l multi now)
  =/  g=(list row:orr)  (fall (~(get by w) 'geo') ~)
  =/  pt=(unit [@t @t])  ?~(g ~ (geo-of:orr value.obs.i.g))
  ?^  pt  (pure:m [pt ''])
  =/  addr=@t  (winner-text:orr w 'address')
  (geocode cfg ?:(=('' addr) where.a addr))
::  +origin-of: where the owner will leave from: their phone's position
::  when it is under twelve hours old (the phone reports a move, not a
::  stay, so an old position is where they still are); else an
::  appointment they are at
::  now that ends before this one starts; else home, when it has a
::  point or an address; else nowhere, said so, never guessed
::
++  origin-of
  |=  [cfg=travel-config:orr all=(list loaded:orr) multi=(set @t) now=@da a=appointment:orr]
  =/  m  (fiber:fiber:nexus ,(unit [kind=@t lat=@t lon=@t]))
  ^-  form:m
  ;<  pos=json  bind:m  (read-json (rf 0 / %'position.json'))
  =/  at=(unit @da)  (de-iso:orr (gs:orr pos 'at'))
  ?:  &(?=(^ at) (lte u.at now) (lth (sub now u.at) ~h12) (coordinate:orr (gs:orr pos 'lat') 90) (coordinate:orr (gs:orr pos 'lon') 180))
    (pure:m `['position' (gs:orr pos 'lat') (gs:orr pos 'lon')])
  ::  a fix far from home holds however old: coming home is a move, and
  ::  the phone would say (version 83)
  ;<  gc=json  bind:m  (read-json (rf 0 / %'geocache.json'))
  ?:  &(?=(^ at) (lte u.at now) ?=(^ (far-from-home:orr pos (home-point:orr all multi now gc))))
    (pure:m `['position' (gs:orr pos 'lat') (gs:orr pos 'lon')])
  =/  here=(list appointment:orr)
    %+  skim  (appointments-ahead:orr all multi (sub now ~h12) ~h12)
    |=  b=appointment:orr
    ?&  !=(id.b id.a)  !=(%no verdict.b)  (lte starts.b now)
        ?=(^ ends.b)  (gte u.ends.b now)  (lte u.ends.b starts.a)
    ==
  ;<  prev=[pt=(unit [@t @t]) why=@t]  bind:m
    ?~  here  (pure:(fiber:fiber:nexus ,[pt=(unit [@t @t]) why=@t]) [~ ''])
    (point-of cfg all multi now i.here)
  ?^  pt.prev  (pure:m `['previous' -.u.pt.prev +.u.pt.prev])
  =/  home=(unit loaded:orr)  (loaded-of:orr all 'place/home')
  ?~  home  (pure:m ~)
  =/  w=(map @t (list row:orr))  (fold:orr rows.u.home multi now)
  =/  g=(list row:orr)  (fall (~(get by w) 'geo') ~)
  =/  pt=(unit [@t @t])  ?~(g ~ (geo-of:orr value.obs.i.g))
  ?^  pt  (pure:m `['home' -.u.pt +.u.pt])
  =/  addr=@t  (winner-text:orr w 'address')
  ?:  =('' addr)  (pure:m ~)
  ;<  hp=[pt=(unit [@t @t]) why=@t]  bind:m  (geocode cfg addr)
  (pure:m ?~(pt.hp ~ `['home' -.u.pt.hp +.u.pt.hp]))
::  +leave-pass: the next appointment the owner goes to, routed from
::  where they are with traffic, its leave-by written, and the alert
::  pushed once its time has come; answers when to look again: the
::  refresh points 30, 15 and 5 minutes before the alert, the alert,
::  and after an alert the appointment's start, when the next one is
::  up. Unsure ones are routed and alerted like sure ones: the brief
::  has asked about them
::
++  leave-pass
  =/  m  (fiber:fiber:nexus ,(unit @da))
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 0 / %'travel.json'))
  =/  cfg=travel-config:orr  (de-travel-config:orr cfg-j)
  ;<  now=@da  bind:m  get-time:io
  ;<  last=json  bind:m  (read-json (rf 0 / %'leave-last.json'))
  =/  alerted=(list @t)  (strings:orr (ga:orr last 'alerted'))
  ::  the occurrences the phone showed needed no alert (version 72)
  =/  quiet=(list @t)  (strings:orr (ga:orr last 'quiet'))
  ::  off, no plan stands: the phone's alarm and the nudges stand down
  ::  (version 76)
  ?.  enabled.cfg
    ?:  =(~ (gj:orr last 'next'))  (pure:m ~)
    ;<  ~  bind:m  (leave-record last now ~['time to leave is off'] ~ alerted quiet)
    (pure:m ~)
  ?:  =('' token.cfg)
    ;<  ~  bind:m  (leave-record last now ~['no Mapbox token is set'] ~ alerted quiet)
    (pure:m ~)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  multi=(set @t)  (multi-of:orr schema)
  ::  every appointment ahead, kept for the pin check (a quieted pick-up
  ::  the owner is already at still counts there), and one left quiet is
  ::  passed over for the plan, so the one after it is planned
  =/  ahead=(list appointment:orr)  (appointments-ahead:orr all multi now horizon.cfg)
  =/  mine=(list appointment:orr)
    %+  skip  ahead
    |=(a=appointment:orr |(=(%no verdict.a) (lien quiet |=(k=@t =(k (appt-key:orr a))))))
  ::  away: home's appointments are others' to go to (version 83)
  ;<  away=away-view  bind:m  (away-state all multi now)
  =/  gone  |=(a=appointment:orr (away-skips:orr a spans.away far.away home.away all multi now cache.away phone.away))
  =/  passed=@ud  (lent (skim mine gone))
  =.  mine  (skip mine gone)
  ?~  mine
    =/  why=(unit @t)  (away-now away now)
    =/  note=@t
      ?:  =(0 passed)  'nothing ahead to leave for'
      (rap 3 'away' ?~(why '' (cat 3 ': ' u.why)) '; ' (crip (a-co:co passed)) ' at home left to others' ~)
    ;<  ~  bind:m  (leave-record last now ~[note] ~ alerted quiet)
    (pure:m ~)
  =/  a=appointment:orr  i.mine
  =/  key=@t  (appt-key:orr a)
  ::  alerted already: one more look three minutes before the leave-by
  ::  (version 76), else nothing until it starts
  =/  sent=?  (lien alerted |=(k=@t =(k key)))
  =/  nx=json  (gj:orr last 'next')
  =/  wait=(unit @da)
    ?.  sent  ~
    %:  after-alert:orr  now  starts.a
      ?.(=(key (gs:orr nx 'key')) ~ (de-iso:orr (gs:orr nx 'leave_by')))
      ?=([%b %.y] (gj:orr nx 'rechecked'))
    ==
  ?^  wait  (pure:m wait)
  ;<  got-dest=[pt=(unit [lat=@t lon=@t]) why=@t]  bind:m  (point-of cfg all multi now a)
  =/  dest  pt.got-dest
  ?~  dest
    ;<  ~  bind:m  (leave-record last now ~[(rap 3 'no point for ' name.a ': ' why.got-dest ~)] ~ alerted quiet)
    (pure:m `(add now ~m15))
  ;<  from=(unit [kind=@t lat=@t lon=@t])  bind:m  (origin-of cfg all multi now a)
  ?~  from
    ;<  ~  bind:m  (leave-record last now ~[(rap 3 'nowhere to leave from for ' name.a ': no recent position, no appointment now, no home' ~)] ~ alerted quiet)
    (pure:m `(add now ~m15))
  ::  depart at the leave time last worked out for this occurrence, so
  ::  the traffic is the traffic then; now when that is behind
  =/  was=(unit @da)
    ?.  =(key (gs:orr (gj:orr last 'next') 'key'))  ~
    (de-iso:orr (gs:orr (gj:orr last 'next') 'leave_by'))
  =/  depart=(unit @da)  ?~(was ~ ?:((gth u.was (add now ~m1)) was ~))
  =/  route=request:http
    :^  %'POST'  (directions-url:orr api.cfg token.cfg)
      ~[['content-type' 'application/x-www-form-urlencoded']]
    `(as-octs:mimes:html (directions-body:orr [lat.u.from lon.u.from] u.dest depart))
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m  (fetch-json route ~s30 %route)
  ?.  =(200 status.got)
    ;<  ~  bind:m  (leave-record last now ~[(rap 3 'Mapbox answered ' (scot %ud status.got) ' for the drive to ' name.a ~)] ~ alerted quiet)
    (pure:m `(add now ~m10))
  =/  dj=json  (fall (de:json:html body.got) ~)
  =/  secs=(unit @ud)  (route-secs:orr dj)
  ?~  secs
    ;<  ~  bind:m  (leave-record last now ~[(rap 3 'no route to ' name.a ~)] ~ alerted quiet)
    (pure:m ~)
  ::  why the drive is what it is: usual traffic, the roads, an
  ::  incident that matters (version 73)
  =/  why=[typical=(unit @ud) via=@t incident=@t]  (route-why:orr dj)
  ::  the longest drive seen for this occurrence, what a set-off is
  ::  measured from: each move the phone reports plans it again
  =/  longest=@ud
    =/  nx=json  (gj:orr last 'next')
    ?.  =(key (gs:orr nx 'key'))  u.secs
    (max u.secs (fall (gn:orr nx 'longest_secs') 0))
  ::  the minutes to park, and what the owner's arrivals at this place
  ::  have added to them (version 73)
  ;<  trips=json  bind:m  (read-json (rf 0 / %'trips.json'))
  =/  spot=@t  (spot-key:orr a)
  =/  extra=@dr  (learned-extra:orr (murn (ga:orr trips spot) whole:orr))
  ::  and what the weather at the leaving hour adds (version 76)
  ;<  wx=json  bind:m  (read-json (rf 0 / %'weather.json'))
  =/  wet=[extra=@dr why=@t]
    (weather-extra:orr (de-periods:orr (ga:orr wx 'hourly')) (max now (sub starts.a (min starts.a (mul ~s1 u.secs)))))
  =/  buffer=@dr  :(add buffer.cfg extra extra.wet)
  =/  [leave=@da alert=@da]  (leave-times:orr starts.a u.secs buffer lead.cfg)
  ;<  tz=@t  bind:m  owner-tz
  =/  minutes=@ud  (div (add u.secs 30) 60)
  ::  the leave-by the page and the brief show, lasting until the start
  =/  l=(unit loaded:orr)  (loaded-of:orr all id.a)
  =/  shown=@t  ?~(l '' (winner-text:orr (fold:orr rows.u.l multi now) 'leave-by'))
  ;<  *  bind:m
    ?:  =(shown (en-iso:orr leave))  (pure:(fiber:fiber:nexus ,@ud) 0)
    %+  file-ops-on
      (observe-ops:orr ~ ~[(obs-row:orr id.a 'leave-by' s+(en-iso:orr leave) now `starts.a 90 ['ship' (cat 3 'leave/' key)] 'ship')])
    /leave
  =/  plan=json
    %-  pairs:enjs:format
    :~  ['key' s+key]
        ['id' s+id.a]
        ['name' s+name.a]
        ['starts' s+(en-iso:orr starts.a)]
        ['leave_by' s+(en-iso:orr leave)]
        ['alert_at' s+(en-iso:orr alert)]
        ['minutes' (numb:enjs:format minutes)]
        ['longest_secs' (numb:enjs:format longest)]
        ['from' s+kind.u.from]
        ['verdict' s+verdict.a]
        ['trip' s+leg.a]
        ['typical_minutes' ?~(typical.why ~ (numb:enjs:format (div (add u.typical.why 30) 60)))]
        ['via' s+via.why]
        ['incident' s+incident.why]
        ['learned_min' (numb:enjs:format (div extra ~m1))]
        ['weather_min' (numb:enjs:format (div extra.wet ~m1))]
        ['weather' s+why.wet]
    ==
  ::  the children the trip is for, so the week counts it as time with
  ::  them (version 74)
  =/  kids=(list @t)
    =/  mine=(set @t)  (silt (turn (children:orr all multi now ~) |=([id=@t *] id)))
    ?~  l  ~
    %+  murn  (fall (~(get by (fold:orr rows.u.l multi now)) 'participants') ~)
    |=(r=row:orr =/(k (ref-or-text:orr value.obs.r) ?:((~(has in mine) k) `k ~)))
  =/  trip=json  (trip-doc a key leave u.dest spot kids now)
  =/  left=@ud  ?:((gte now leave) 0 (div (sub leave now) ~m1))
  =/  for=@t
    ?-  leg.a
      %go    (cat 3 'for ' name.a)
      %drop  (cat 3 'to drop off at ' name.a)
      %pick  (cat 3 'to pick up at ' name.a)
    ==
  ::  pinned: an earlier pick-up keeps the owner collecting one child when
  ::  they would have to set off for this one, two places at once. No nag
  ::  to leave, and no phone alarm: a trip toward it begins when they are
  ::  free of the pick-up, so a running-late push goes out as they set
  ::  off. The key goes quiet, like a hush
  =/  pin=(unit @da)  (pinned-until:orr a ahead leave now)
  ?^  pin
    =/  pinned-trip=json  (trip-doc a key u.pin u.dest spot kids now)
    ;<  ~  bind:m  (over:io (rf 0 / %'trip.json') [[/ %json] pinned-trip])
    =/  note=@t  (rap 3 'no nag ' for ': collecting elsewhere until ' (hhmm:orr u.pin tz) ~)
    ;<  ~  bind:m  (leave-record last now ~[note] ~ alerted [key quiet])
    (pure:m `(add starts.a ~m1))
  ::  the look after the alert (version 76): a second push only when the
  ::  leave-by came five minutes or more sooner and the phone does not
  ::  show the owner gone already; the same tag, so it replaces the first
  ?:  sent
    ;<  pos=json  bind:m  (read-json (rf 0 / %'position.json'))
    =/  hush=(unit @t)
      (leave-quiet:orr u.secs longest kind.u.from (gs:orr pos 'acc') (de-iso:orr (gs:orr pos 'at')) now verdict.a)
    =/  kept=json  (set-key:orr (set-key:orr plan 'alert_at' (gj:orr nx 'alert_at')) 'rechecked' b+&)
    ?.  &(?=(~ hush) ?=(^ was) (lte (add leave ~m5) u.was))
      ;<  ~  bind:m  (leave-record last now ~[(rap 3 'looked again before leaving ' for ': no worse' ~)] kept alerted quiet)
      (pure:m `(add starts.a ~m1))
    =/  title=@t
      %+  rap  3
      :~  ?:(=(0 left) 'Leave now' (rap 3 'Leave in ' (scot %ud left) ' min' ~))
          ': traffic got worse, '  (scot %ud minutes)  ' min'
      ==
    =/  body=@t
      %+  rap  3
      :~  (drive-line:orr u.secs typical.why via.why)
          '; leave by '  (hhmm:orr leave tz)
          ?:(=('' incident.why) '' (cat 3 '. ' incident.why))
      ==
    ;<  eny=@uvJ  bind:m  get-entropy:io
    ;<  err=(unit tang)  bind:m
      %+  poke-soft:io  push-road:io
      [[/ %push-action] `push-action:nexus`[%send [~ ~ ~ [title body ~ `'/apps/orrery' `(cat 3 'orrery-leave-' key)]] eny]]
    ;<  ~  bind:m  (trunk-notice (cat 3 'orrery-leave-' key) title body)
    =/  note=@t  ?~(err (rap 3 'told the owner traffic got worse ' for ~) 'the push road is refused')
    ;<  ~  bind:m  (leave-record last now ~[note] kept alerted quiet)
    (pure:m `(add starts.a ~m1))
  ?.  (lte alert (add now ~s30))
    ;<  ~  bind:m  (leave-record last now ~ plan alerted quiet)
    (pure:m `(next-look:orr now leave alert u.secs))
  ::  none where the phone shows none is needed: the record's next goes
  ::  empty, so the phone's alarm stands down, and the key goes in
  ::  quiet, not alerted, since no push went
  ;<  pos=json  bind:m  (read-json (rf 0 / %'position.json'))
  =/  hush=(unit @t)
    (leave-quiet:orr u.secs longest kind.u.from (gs:orr pos 'acc') (de-iso:orr (gs:orr pos 'at')) now verdict.a)
  ?^  hush
    ::  already on the way is still a trip: watched for lateness and
    ::  for the arrival (version 73)
    ;<  ~  bind:m
      ?.  =('on the way already' u.hush)  (pure:(fiber:fiber:nexus ,~) ~)
      (over:io (rf 0 / %'trip.json') [[/ %json] trip])
    ;<  ~  bind:m  (leave-record last now ~[(rap 3 'no alert for ' name.a ': ' u.hush ~)] ~ alerted [key quiet])
    (pure:m `(add now ~s5))
  ::  the alert: once per occurrence; its tag lets the phone cancel the
  ::  alarm it set in case this push did not come
  =/  title=@t
    ?:  =(0 left)  (rap 3 'Leave now ' for ~)
    (rap 3 'Leave in ' (scot %ud left) ' min ' for ~)
  =/  body=@t
    %+  rap  3
    :~  (drive-line:orr u.secs typical.why via.why)
        '; leave by '  (hhmm:orr leave tz)
        ?:(=('' incident.why) '' (cat 3 '. ' incident.why))
        ?:(=('' why.wet) '' (rap 3 '. ' (scot %ud (div extra.wet ~m1)) ' min more for ' why.wet ~))
    ==
  ;<  ~  bind:m  (over:io (rf 0 / %'trip.json') [[/ %json] trip])
  ;<  eny=@uvJ  bind:m  get-entropy:io
  ;<  err=(unit tang)  bind:m
    %+  poke-soft:io  push-road:io
    [[/ %push-action] `push-action:nexus`[%send [~ ~ ~ [title body ~ `'/apps/orrery' `(cat 3 'orrery-leave-' key)]] eny]]
  ;<  ~  bind:m  (trunk-notice (cat 3 'orrery-leave-' key) title body)
  =/  note=@t  ?~(err (rap 3 'told the owner to leave ' for ~) 'the push road is refused')
  ;<  ~  bind:m  (leave-record last now ~[note] plan [key alerted] quiet)
  =/  look=@da  (sub leave (min leave ~m3))
  (pure:m ?:((gth look now) `look `(add starts.a ~m1)))
::  ==  on the way (version 73)
::
::  ==  watches (version NN): orrery checks a flight or a page on a
::  schedule and alerts the owner on Talon when what it found changes
::
::  +notify-owner: alert the owner on Talon (and web push), the same push
::  the leave alerts use. The owner is never telegrammed
::
++  notify-owner
  |=  [tag=@t title=@t body=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  eny=@uvJ  bind:m  get-entropy:io
  ;<  *  bind:m
    %+  poke-soft:io  push-road:io
    [[/ %push-action] `push-action:nexus`[%send [~ ~ ~ [title body ~ `'/apps/orrery' `tag]] eny]]
  (trunk-notice tag title body)
::  +watch-pass: the hour's look. Each watch whose next is past is
::  checked and its next pushed a cadence on; a changed flight or a page
::  the phrase appeared on alerts the owner. Answers the soonest next
::
++  watch-pass
  =/  m  (fiber:fiber:nexus ,(unit @da))
  ^-  form:m
  ;<  wj=json  bind:m  (read-json (rf 0 / %'watches.json'))
  =/  all=(list json)  (ga:orr wj 'watches')
  ?~  all  (pure:m ~)
  =/  cfg=watch-config:orr  (de-watch-config:orr (gj:orr wj 'flight_api'))
  ;<  now=@da  bind:m  get-time:io
  =/  done=(list json)  ~
  =/  nexts=(list @da)  ~
  =/  rest=(list json)  all
  |-  ^-  form:m
  ?~  rest
    ::  re-read watches.json after HTTP waits and merge only status fields
    ::  by id so concurrent PUT /api/watches edits and flight_api keys survive
    ;<  cur-wj=json  bind:m  (read-json (rf 0 / %'watches.json'))
    =/  upd=(map @t json)
      %-  ~(gas by *(map @t json))
      (murn (flop done) |=(w=json =/(id (gs:orr w 'id') ?:(=('' id) ~ `[id w]))))
    =/  merged-ws=(list json)
      %+  turn  (ga:orr cur-wj 'watches')
      |=  w=json
      =/  u=(unit json)  (~(get by upd) (gs:orr w 'id'))
      ?~  u  w
      =/  out=json  w
      =.  out  (set-key:orr out 'next' (gj:orr u.u 'next'))
      =.  out  (set-key:orr out 'note' (gj:orr u.u 'note'))
      =?  out  (has-key:orr u.u 'last')  (set-key:orr out 'last' (gj:orr u.u 'last'))
      =?  out  (has-key:orr u.u 'done')  (set-key:orr out 'done' (gj:orr u.u 'done'))
      =?  out  (has-key:orr u.u 'found')  (set-key:orr out 'found' (gj:orr u.u 'found'))
      =?  out  (has-key:orr u.u 'triggered_at')  (set-key:orr out 'triggered_at' (gj:orr u.u 'triggered_at'))
      =?  out  (has-key:orr u.u 'last_hash')  (set-key:orr out 'last_hash' (gj:orr u.u 'last_hash'))
      =?  out  (has-key:orr u.u 'last_val')  (set-key:orr out 'last_val' (gj:orr u.u 'last_val'))
      out
    ;<  ~  bind:m  (over:io (rf 0 / %'watches.json') [[/ %json] (set-key:orr cur-wj 'watches' a+merged-ws)])
    =/  sorted=(list @da)  (sort `(list @da)`nexts lth)
    (pure:m ?~(sorted ~ `i.sorted))
  =/  w=json  i.rest
  ::  a flight that has landed is done: kept, never asked for again
  ?:  =([%b %.y] (gj:orr w 'done'))  $(rest t.rest, done [w done])
  =/  nx=(unit @da)  (de-iso:orr (gs:orr w 'next'))
  ?:  &(?=(^ nx) (gth u.nx now))
    $(rest t.rest, done [w done], nexts [u.nx nexts])
  ;<  w2=json  bind:m  (check-watch cfg w now)
  =/  nx2=(unit @da)  (de-iso:orr (gs:orr w2 'next'))
  $(rest t.rest, done [w2 done], nexts ?~(nx2 nexts [u.nx2 nexts]))
::  +check-watch: run one watch now, its next pushed a cadence on first
::  (a floor of fifteen minutes, a default of three hours). A flight's
::  next then follows its departure (+flight-every), and a flight that
::  has landed is done
::
++  check-watch
  |=  [cfg=watch-config:orr w=json now=@da]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  =/  cadence=@dr
    =/  ih=(unit @ud)  (gn:orr w 'interval_hours')
    ?^  ih  (mul ~h1 (max 1 (min 168 u.ih)))
    (mul ~m1 (max 15 (fall (gn:orr w 'cadence_min') 180)))
  =/  w1=json  (set-key:orr w 'next' s+(en-iso:orr (add now cadence)))
  =/  kind=@t  (watch-kind:orr w)
  ?:  =('flight' kind)
    ;<  w2=json  bind:m  (check-flight cfg w1 now)
    =/  v=(unit flight-view:orr)  (de-flight-view:orr (gj:orr w2 'last'))
    ?~  v  (pure:m w2)
    =/  every=(unit @dr)  (flight-every:orr u.v now cadence)
    ?~  every  (pure:m (set-key:orr w2 'done' b+&))
    (pure:m (set-key:orr w2 'next' s+(en-iso:orr (add now u.every))))
  ?:  =('page' kind)  (check-page w1 now)
  ?:  =('commitment' kind)  (check-commitment w1 now)
  ?:  =('renewal' kind)  (check-renewal w1 now)
  ?:  =('url' kind)  (check-url w1 now)
  (pure:m w1)
++  check-commitment
  |=  [w=json now=@da]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-current 0 (multi-of:orr schema))
  =/  res  (eval-commitment-watch:orr w all (multi-of:orr schema) now)
  =/  w1=json  (set-key:orr w 'note' s+note.res)
  ?.  triggered.res  (pure:m w1)
  ?~  action.res  (pure:m (set-key:orr (set-key:orr w1 'triggered_at' s+(en-iso:orr now)) 'done' b+&))
  =/  stamped=json  (fill-act-as:orr u.action.res now 'watch')
  =/  op=json  (pairs:enjs:format ~[['op' s+'act'] ['action' stamped]])
  ;<  err=(unit tang)  bind:m  (poke-soft:io (rf 0 / %'main.sig') [[/ %json] op])
  ?^  err  (pure:m (set-key:orr w1 'note' s+'writer refused follow-up action'))
  ;<  ~  bind:m  (writer-sync 0)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  ?~  (open-twin:orr acts %message (gs:orr stamped 'title'))
    (pure:m (set-key:orr w1 'note' s+'follow-up action did not land; will retry'))
  (pure:m (set-key:orr (set-key:orr w1 'triggered_at' s+(en-iso:orr now)) 'done' b+&))
++  check-renewal
  |=  [w=json now=@da]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  =/  res  (eval-renewal-watch:orr w now)
  =/  w1=json  (set-key:orr w 'note' s+note.res)
  ?.  triggered.res  (pure:m w1)
  ?~  action.res  (pure:m (set-key:orr (set-key:orr w1 'triggered_at' s+(en-iso:orr now)) 'done' b+&))
  =/  stamped=json  (fill-act-as:orr u.action.res now 'watch')
  =/  op=json  (pairs:enjs:format ~[['op' s+'act'] ['action' stamped]])
  ;<  err=(unit tang)  bind:m  (poke-soft:io (rf 0 / %'main.sig') [[/ %json] op])
  ?^  err  (pure:m (set-key:orr w1 'note' s+'writer refused renewal task'))
  ;<  ~  bind:m  (writer-sync 0)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  ?~  (open-twin:orr acts %task (gs:orr stamped 'title'))
    (pure:m (set-key:orr w1 'note' s+'renewal task did not land; will retry'))
  (pure:m (set-key:orr (set-key:orr w1 'triggered_at' s+(en-iso:orr now)) 'done' b+&))
++  check-url
  |=  [w=json now=@da]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  =/  url=@t  (trim-cord:orr (gs:orr w 'url'))
  ?:  =('' url)  (pure:m (set-key:orr w 'note' s+'no url set'))
  ?.  (watch-url-ok:orr url)  (pure:m (set-key:orr w 'note' s+'url refused: public https only'))
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m  (fetch-json [%'GET' url ~ ~] ~s30 %watch-url)
  ?.  =(200 status.got)
    (pure:m (set-key:orr w 'note' s+(rap 3 'url answered ' (crip (a-co:co status.got)) ~)))
  =/  diff  (eval-url-diff:orr body.got (gs:orr w 'json_path') (gs:orr w 'last_hash'))
  ?:  ?=(%| -.diff)
    (pure:m (set-key:orr w 'note' s+p.diff))
  =/  d=[changed=? hash=@t val=@t]  p.diff
  =/  w1=json
    (set-key:orr (set-key:orr (set-key:orr w 'last_hash' s+hash.d) 'last_val' s+val.d) 'note' s+?:(changed.d 'changed' 'unchanged'))
  ?.  changed.d  (pure:m w1)
  =/  subj=@t  (trim-cord:orr (gs:orr w 'subject'))
  =/  label=@t  =/(lb (gs:orr w 'label') ?:(=('' lb) url lb))
  =/  ops=(list json)
    =/  note-act=json
      %-  pairs:enjs:format
      :~  ['op' s+'act']
          :-  'action'
          %+  fill-act-as:orr
            %-  pairs:enjs:format
            :~  ['kind' s+'note']
                ['title' s+(rap 3 'Watch changed: ' label ~)]
                ['about' ?:(=('' subj) [%a ~] a+~[s+subj])]
                ['payload' (pairs:enjs:format ~[['why' s+(cut-utf8:orr val.d 400)] ['watch_id' s+(gs:orr w 'id')] ['quiet' b+&]])]
            ==
          [now 'watch']
      ==
    ?:  |(=('' subj) ?=(~ (parse-bid:orr subj)))  ~[note-act]
    =/  attr=@t  =/(a (gs:orr w 'attr') ?:(=('' a) 'note' a))
    =/  obs=json  (obs-row:orr subj attr s+val.d now ~ 90 ['watch' (gs:orr w 'id')] 'watch')
    ~[(pairs:enjs:format ~[['op' s+'observe'] ['bodies' [%a ~]] ['observations' a+~[obs]]]) note-act]
  ;<  ~  bind:m
    =/  n  (fiber:fiber:nexus ,~)
    =/  todo=(list json)  ops
    |-  ^-  form:n
    ?~  todo  (writer-sync 0)
    ;<  *  bind:n  (poke-soft:io (rf 0 / %'main.sig') [[/ %json] i.todo])
    $(todo t.todo)
  (pure:m w1)
::  +check-flight: ask the flight API for the flight on its date and tell
::  the owner when the status, a revised time or the gate moved. The key
::  is the owner's (RapidAPI's or API.market's, +flight-headers); no key,
::  nothing to ask. API.market answers a key once a second and the pass
::  asks for each flight in turn, so each ask waits two seconds first
::
++  check-flight
  |=  [cfg=watch-config:orr w=json now=@da]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ?:  =('' key.cfg)  (pure:m (set-key:orr w 'note' s+'no flight API key set'))
  =/  url=@t  (rap 3 url.cfg '/flights/number/' (gs:orr w 'flight') '/' (gs:orr w 'date') ~)
  =/  req=request:http  [%'GET' url (flight-headers:orr cfg) ~]
  ;<  t=@da  bind:m  get-time:io
  ;<  ~  bind:m  (wait:io (add t ~s2))
  ::  its own wire, so a page's late answer is not read as the flight's
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m  (fetch-json req ~s30 %flight)
  ?.  =(200 status.got)
    (pure:m (set-key:orr w 'note' s+(rap 3 'flight API answered ' (crip (a-co:co status.got)) ~)))
  =/  new=(unit flight-view:orr)  (flight-status:orr (fall (de:json:html body.got) ~) (gs:orr w 'date') (gs:orr w 'from'))
  ?~  new  (pure:m (set-key:orr w 'note' s+'no flight in the answer'))
  =/  old=(unit flight-view:orr)  (de-flight-view:orr (gj:orr w 'last'))
  =/  msg=(unit @t)  ?~(old ~ (flight-change:orr u.old u.new))
  =/  w1=json  (set-key:orr (set-key:orr w 'last' (en-flight-view:orr u.new)) 'note' s+'')
  ?~  msg  (pure:m w1)
  ;<  ~  bind:m  (notify-owner (cat 3 'orrery-watch-' (gs:orr w 'id')) (gs:orr w 'label') u.msg)
  (pure:m w1)
::  +check-page: fetch a page and tell the owner the first time a phrase
::  appears on it (has ETIAS gone live?)
::
++  check-page
  |=  [w=json now=@da]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  =/  url=@t  (gs:orr w 'url')
  ?:  =('' url)  (pure:m (set-key:orr w 'note' s+'no url set'))
  ?.  (watch-url-ok:orr url)  (pure:m (set-key:orr w 'note' s+'url refused: public https only'))
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m  (fetch-json [%'GET' url ~ ~] ~s30 %watch)
  ?.  =(200 status.got)
    (pure:m (set-key:orr w 'note' s+(rap 3 'page answered ' (crip (a-co:co status.got)) ~)))
  =/  found=?  (has-phrase:orr body.got (gs:orr w 'look'))
  =/  was=?  =([%b %.y] (gj:orr w 'found'))
  =/  w1=json  (set-key:orr (set-key:orr w 'found' b+found) 'note' s+'')
  ?.  &(found !was)  (pure:m w1)
  ;<  ~  bind:m  (notify-owner (cat 3 'orrery-watch-' (gs:orr w 'id')) (gs:orr w 'label') (rap 3 'now on the page: ' (gs:orr w 'look') ~))
  (pure:m w1)
::  +serve-watches: the watches and the flight API config, the key never
::  read back (owner only)
::
++  serve-watches
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  wj=json  bind:m  (read-json (rf 1 / %'watches.json'))
  =/  cfg=watch-config:orr  (de-watch-config:orr (gj:orr wj 'flight_api'))
  =/  ws=json  (gj:orr wj 'watches')
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['flight_api' (en-watch-config-masked:orr cfg)]
      ['watches' ?:(?=([%a *] ws) ws [%a ~])]
  ==
::  +serve-set-watches: the owner sets the flight API key and the watch
::  list. The writer merges (+do-set-watches); the masked config answers
::
++  serve-set-watches
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  ?.  (cred-url-ok:orr (gs:orr (gj:orr jon 'flight_api') 'url'))
    (send-err eyre-id 400 'flight_api.url: https only, or http to this machine')
  ;<  now=@da  bind:m  get-time:io
  ;<  prev=json  bind:m  (read-json (rf 1 / %'watches.json'))
  =/  prev-map=(map @t json)
    %-  ~(gas by *(map @t json))
    (murn (ga:orr prev 'watches') |=(w=json =/(id (gs:orr w 'id') ?:(=('' id) ~ `[id w]))))
  =/  norm=(each (list json) @t)
    =/  ws=(list json)  (ga:orr jon 'watches')
    =|  out=(list json)
    |-  ^-  (each (list json) @t)
    ?~  ws  [%& (flop out)]
    =/  old=(unit json)  (~(get by prev-map) (gs:orr i.ws 'id'))
    ?:  &(?=(^ old) =(u.old i.ws))
      $(ws t.ws, out [i.ws out])
    =/  w=json
      ?:  &(=('commitment' (gs:orr i.ws 'type')) =('' (trim-cord:orr (gs:orr i.ws 'since'))))
        (set-key:orr i.ws 'since' s+(en-iso:orr now))
      i.ws
    =/  v  (validate-watch:orr w)
    ?:  ?=(%| -.v)  [%| p.v]
    $(ws t.ws, out [w out])
  ?:  ?=(%| -.norm)  (send-err eyre-id 400 p.norm)
  =/  doc=json
    ?:  ?=([%a *] (gj:orr jon 'watches'))  (set-key:orr jon 'watches' a+p.norm)
    jon
  =/  pk=json  (pairs:enjs:format ~[['op' s+'set-watches'] ['doc' doc]])
  %^  write-then  eyre-id  pk
  ;<  ~  bind:m  (writer-sync 1)
  ;<  cur=json  bind:m  (read-json (rf 1 / %'watches.json'))
  =/  cfg=watch-config:orr  (de-watch-config:orr (gj:orr cur 'flight_api'))
  =/  ws=json  (gj:orr cur 'watches')
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['flight_api' (en-watch-config-masked:orr cfg)]
      ['watches' ?:(?=([%a *] ws) ws [%a ~])]
  ==
::  +do-set-watches: merge the owner's watches settings over the stored
::  ones; a blank flight API key keeps the stored one (null clears it);
::  the watch fiber wakes to take them
::
++  do-set-watches
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  doc=json  (gj:orr jon 'doc')
  ?.  ?=([%o *] doc)  (refuse 'set-watches' 'doc: expected an object')
  ?.  (cred-url-ok:orr (gs:orr (gj:orr doc 'flight_api') 'url'))
    (refuse 'set-watches' 'flight_api.url: https only, or http to this machine')
  ;<  now=@da  bind:m  get-time:io
  ;<  cur=json  bind:m  (read-json (rf 0 / %'watches.json'))
  =/  prev-map=(map @t json)
    %-  ~(gas by *(map @t json))
    (murn (ga:orr cur 'watches') |=(w=json =/(id (gs:orr w 'id') ?:(=('' id) ~ `[id w]))))
  =/  norm=(each (list json) @t)
    =/  ws=(list json)  (ga:orr doc 'watches')
    =|  out=(list json)
    |-  ^-  (each (list json) @t)
    ?~  ws  [%& (flop out)]
    =/  old=(unit json)  (~(get by prev-map) (gs:orr i.ws 'id'))
    ?:  &(?=(^ old) =(u.old i.ws))
      $(ws t.ws, out [i.ws out])
    =/  w=json
      ?:  &(=('commitment' (gs:orr i.ws 'type')) =('' (trim-cord:orr (gs:orr i.ws 'since'))))
        (set-key:orr i.ws 'since' s+(en-iso:orr now))
      i.ws
    =/  v  (validate-watch:orr w)
    ?:  ?=(%| -.v)  [%| p.v]
    $(ws t.ws, out [w out])
  ?:  ?=(%| -.norm)  (refuse 'set-watches' p.norm)
  =/  cur-api=json  (gj:orr cur 'flight_api')
  =/  new-api=json  (gj:orr doc 'flight_api')
  ::  a blank key keeps the stored one, unless null (explicit clear) or
  ::  the address it goes to changed: then it goes too (security audit)
  =/  addr  |=(j=json url:(de-watch-config:orr j))
  =/  api=json
    ?.  ?=([%o *] new-api)  cur-api
    ?:  &((has-key:orr new-api 'key') ?=(~ (gj:orr new-api 'key')))
      (set-key:orr new-api 'key' s+'')
    ?.  =('' (gs:orr new-api 'key'))  new-api
    ?.  =((addr cur-api) (addr new-api))  new-api
    (set-key:orr new-api 'key' (gj:orr cur-api 'key'))
  =/  dw=json  (gj:orr doc 'watches')
  =/  cw=json  (gj:orr cur 'watches')
  =/  watches=json  ?:(?=([%a *] dw) a+p.norm ?:(?=([%a *] cw) cw [%a ~]))
  =/  merged=json  (set-key:orr (set-key:orr cur 'flight_api' api) 'watches' watches)
  ;<  ~  bind:m  (over:io (rf 0 / %'watches.json') [[/ %json] merged])
  ;<  ~  bind:m  (note-by 'set-watches' & '' 'owner')
  ;<  ~  bind:m  (nudge 0 %'watch.sig')
  (pure:m |)
::  +trip-doc: the trip the owner is on, in trip.json, never served: the
::  occurrence, the time to be there and to have left, where it is, and
::  what its learning is kept under
::
++  trip-doc
  |=  [a=appointment:orr key=@t leave=@da dest=[lat=@t lon=@t] spot=@t kids=(list @t) now=@da]
  ^-  json
  %-  pairs:enjs:format
  :~  ['key' s+key]
      ['kids' a+(turn kids |=(k=@t `json`s+k))]
      ['id' s+id.a]
      ['name' s+name.a]
      ['where' s+where.a]
      ['starts' s+(en-iso:orr starts.a)]
      ['leave_by' s+(en-iso:orr leave)]
      ['leg' s+leg.a]
      ['spot' s+spot]
      ['lat' s+lat.dest]
      ['lon' s+lon.dest]
      ['at' s+(en-iso:orr now)]
  ==
::  +trip-step: the trip the owner is on, from the alert, or from when
::  the phone showed them already on the way, until they are there or
::  half an hour past the time to be there. It looks at each new fix
::  from the phone, and every five minutes from five after the time to
::  have left until they are told or the time to be there has passed:
::  the drive from where they are. At the place the trip ends, and an
::  arrival seen from fixes that came close together teaches the place
::  its minutes to park. Late by five minutes or more: one push saying
::  so. Answers when to look again
::
++  trip-step
  =/  m  (fiber:fiber:nexus ,(unit @da))
  ^-  form:m
  ;<  t=json  bind:m  (read-json (rf 0 / %'trip.json'))
  =/  key=@t  (gs:orr t 'key')
  ?:  =('' key)  (pure:m ~)
  ;<  cfg-j=json  bind:m  (read-json (rf 0 / %'travel.json'))
  =/  cfg=travel-config:orr  (de-travel-config:orr cfg-j)
  ;<  now=@da  bind:m  get-time:io
  =/  starts=@da  (fall (de-iso:orr (gs:orr t 'starts')) now)
  =/  leave=@da  (fall (de-iso:orr (gs:orr t 'leave_by')) starts)
  ?:  |(!enabled.cfg =('' token.cfg) (gth now (add starts ~m30)))
    ;<  ~  bind:m  ?.((gth now (add starts ~m30)) (pure:(fiber:fiber:nexus ,~) ~) (log-drive t))
    ;<  ~  bind:m  (over:io (rf 0 / %'trip.json') [[/ %json] [%o ~]])
    (pure:m ~)
  =/  told=?  =([%b &] (gj:orr t 'told'))
  ;<  pos=json  bind:m  (read-json (rf 0 / %'position.json'))
  =/  fix=(unit @da)  (de-iso:orr (gs:orr pos 'at'))
  =/  seen=(unit @da)  (de-iso:orr (gs:orr t 'fix_at'))
  =/  looked=(unit @da)  (de-iso:orr (gs:orr t 'looked_at'))
  ::  a fix is news when it came after the last one looked at, and after
  ::  the trip began: the one the alert was planned from is not
  =/  began=@da  (fall (de-iso:orr (gs:orr t 'at')) now)
  =/  fresh=?  &(?=(^ fix) (gth u.fix (max began (fall seen began))))
  ::  the clock's look: from five after the time to have left, every
  ::  five minutes, until told or the time to be there has passed
  =/  due=?
    ?&  !told  (lth now starts)  (gte now (add leave ~m5))
        |(?=(~ looked) (gte now (add u.looked ~m5)))
    ==
  =/  again=@da
    ?:  (lth now (add leave ~m5))  (add leave ~m5)
    ?:  &(!told (lth now starts))  (add now ~m5)
    (add starts ~m30)
  ?.  |(fresh due)  (pure:m `again)
  ?.  ?&  ?=(^ fix)  (lte u.fix now)  (lth (sub now u.fix) ~h12)
          (coordinate:orr (gs:orr pos 'lat') 90)  (coordinate:orr (gs:orr pos 'lon') 180)
      ==
    (pure:m `again)
  =/  dest=[lat=@t lon=@t]  [(gs:orr t 'lat') (gs:orr t 'lon')]
  =/  route=request:http
    :^  %'POST'  (directions-url:orr api.cfg token.cfg)
      ~[['content-type' 'application/x-www-form-urlencoded']]
    `(as-octs:mimes:html (directions-body:orr [(gs:orr pos 'lat') (gs:orr pos 'lon')] dest ~))
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m  (fetch-json route ~s30 %route)
  =/  secs=(unit @ud)  ?.(=(200 status.got) ~ (route-secs:orr (fall (de:json:html body.got) ~)))
  ::  the look is kept whatever Mapbox said, so a failing route is asked
  ::  again at the next fix or in five minutes, not at once
  =/  t1=json
    =/  with-fix=json  (set-key:orr t 'fix_at' s+(en-iso:orr u.fix))
    ?.(due with-fix (set-key:orr with-fix 'looked_at' s+(en-iso:orr now)))
  ?~  secs
    ;<  ~  bind:m  (over:io (rf 0 / %'trip.json') [[/ %json] t1])
    (pure:m `again)
  =/  close=?  (close-fix:orr (gs:orr pos 'acc'))
  ::  there: the trip ends. The arrival is learned when this fix came
  ::  within three minutes of the one before, so its time is when they
  ::  got there and not a fix taken minutes after
  ?:  &(close (lte u.secs 120))
    =/  eta=(unit @da)  (de-iso:orr (gs:orr t 'eta'))
    =/  dense=?  &(fresh ?=(^ seen) (lte (sub u.fix (min u.fix u.seen)) ~m3))
    ;<  ~  bind:m
      ?.  &(dense ?=(^ eta))  (pure:(fiber:fiber:nexus ,~) ~)
      (learn-arrival (gs:orr t 'spot') (div (sub u.fix (min u.fix u.eta)) ~s1))
    ;<  ~  bind:m  (log-drive t)
    ;<  ~  bind:m  (over:io (rf 0 / %'trip.json') [[/ %json] [%o ~]])
    (pure:m ~)
  ::  the first estimate from the road: a close fix since the trip began
  =/  t2=json
    ?.  &(=('' (gs:orr t1 'eta')) fresh close (gth u.fix began))  t1
    (set-key:orr t1 'eta' s+(en-iso:orr (add u.fix (mul u.secs ~s1))))
  =/  late=@ud  (late-by:orr now u.secs starts)
  ?:  |(told (lth late 5))
    ;<  ~  bind:m  (over:io (rf 0 / %'trip.json') [[/ %json] t2])
    (pure:m `again)
  ;<  ~  bind:m  (over:io (rf 0 / %'trip.json') [[/ %json] (set-key:orr t2 'told' b+&)])
  ;<  ~  bind:m  (tell-late t2 now u.secs late cfg)
  (pure:m `(add starts ~m30))
::  +log-drive: a trip of the owner's that ended, kept for the week's
::  time with the children: when, what, the leg, the children; the last
::  two hundred (version 74)
::
++  log-drive
  |=  t=json
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  d=json  bind:m  (read-json (rf 0 / %'drives.json'))
  =/  one=json
    %-  pairs:enjs:format
    :~  ['at' s+(gs:orr t 'starts')]
        ['id' s+(gs:orr t 'id')]
        ['name' s+(gs:orr t 'name')]
        ['leg' s+(gs:orr t 'leg')]
        ['kids' (gj:orr t 'kids')]
    ==
  (over:io (rf 0 / %'drives.json') [[/ %json] (pairs:enjs:format ~[['drives' a+(scag 200 `(list json)`[one (ga:orr d 'drives')])]])])
::  +learn-arrival: one more arrival at a place, the last eight kept
::
++  learn-arrival
  |=  [spot=@t late=@ud]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?:  =('' spot)  (pure:m ~)
  ;<  trips=json  bind:m  (read-json (rf 0 / %'trips.json'))
  =/  kept=(list json)  (scag 8 `(list json)`[(numb:enjs:format late) (ga:orr trips spot)])
  (over:io (rf 0 / %'trips.json') [[/ %json] (set-key:orr trips spot a+kept)])
::  +tell-late: the owner will be late: a push saying by how much and
::  when they will be there, with the place's phone as Mapbox has it
::  now. Nothing is proposed for anyone else: whom to tell was a guess,
::  most often the spouse, and the owner never wanted it. Its tag is not
::  the alert's, so the phone's alarm is left
::
++  tell-late
  |=  [t=json now=@da secs=@ud late=@ud cfg=travel-config:orr]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  tz=@t  bind:m  owner-tz
  =/  name=@t  (gs:orr t 'name')
  =/  there=@t  (hhmm:orr (add now (mul secs ~s1)) tz)
  ;<  info=(unit [name=@t phone=@t hours=@t])  bind:m
    (place-now cfg (gs:orr t 'where') [(gs:orr t 'lat') (gs:orr t 'lon')] now tz)
  =/  call=@t
    ?~  info  ''
    ?:  =('' phone.u.info)  ''
    (rap 3 '. ' name.u.info ': ' phone.u.info ~)
  =/  title=@t  (rap 3 'Running about ' (crip (a-co:co late)) ' min late for ' name ~)
  =/  body=@t  (rap 3 'There about ' there ' with traffic' call ~)
  ;<  eny=@uvJ  bind:m  get-entropy:io
  ;<  *  bind:m
    %+  poke-soft:io  push-road:io
    [[/ %push-action] `push-action:nexus`[%send [~ ~ ~ [title body ~ `'/apps/orrery' `(cat 3 'orrery-late-' (gs:orr t 'key'))]] eny]]
  (trunk-notice (cat 3 'orrery-late-' (gs:orr t 'key')) title body)
::  +place-now: what Mapbox says of a place now, for one use and never
::  kept: its name, phone and that day's hours, when the search finds a
::  business within 300 m of the point; ~ otherwise or on any failure
::
++  place-now
  |=  [cfg=travel-config:orr where=@t at=[lat=@t lon=@t] when=@da tz=@t]
  =/  m  (fiber:fiber:nexus ,(unit [name=@t phone=@t hours=@t]))
  ^-  form:m
  ?:  |(=('' where) =('' token.cfg))  (pure:m ~)
  =/  req=request:http  [%'GET' (searchbox-url:orr api.cfg token.cfg where at) ~ ~]
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m  (fetch-json req ~s20 %place)
  ?.  =(200 status.got)  (pure:m ~)
  =/  d=(unit @da)  (de-iso:orr (cat 3 (local-day:orr when tz) 'T00:00:00Z'))
  ?~  d  (pure:m ~)
  =/  [[* y=@ud] mo=@ud [dd=@ud *]]  (yore u.d)
  (pure:m (place-info:orr (fall (de:json:html body.got) ~) at (dow:orr y mo dd)))
::  +brief-places: today's stops for the brief: each the owner goes to
::  that has a point is a numbered pin, nine at most, and a business at
::  its point gives that day's hours, looked up now and never kept.
::  Answers the stops in order with their pins and hours, and the pins
::
++  brief-places
  |=  [cfg=travel-config:orr all=(list loaded:orr) multi=(set @t) now=@da tz=@t ahead=(list appointment:orr)]
  =/  m  (fiber:fiber:nexus ,[(list [a=appointment:orr pin=@t hours=@t]) (list [lat=@t lon=@t])])
  ^-  form:m
  =|  out=(list [a=appointment:orr pin=@t hours=@t])
  =|  pins=(list [lat=@t lon=@t])
  |-
  ?~  ahead  (pure:m [(flop out) (flop pins)])
  =/  a=appointment:orr  i.ahead
  ?:  |(=(%no verdict.a) (gte (lent pins) 9))
    $(ahead t.ahead, out [[a '' ''] out])
  ;<  got=[pt=(unit [lat=@t lon=@t]) why=@t]  bind:m  (point-of cfg all multi now a)
  ?~  pt.got  $(ahead t.ahead, out [[a '' ''] out])
  ;<  info=(unit [name=@t phone=@t hours=@t])  bind:m  (place-now cfg where.a u.pt.got starts.a tz)
  =/  pin=@t  (crip (a-co:co +((lent pins))))
  $(ahead t.ahead, out [[a pin ?~(info '' hours.u.info)] out], pins [u.pt.got pins])
::  +serve-brief-map: the last brief's stops on Mapbox's still map,
::  fetched now with the token and answered as it comes, never kept
::
++  serve-brief-map
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  last=json  bind:m  (read-json (rf 1 / %'brief-last.json'))
  ;<  cfg-j=json  bind:m  (read-json (rf 1 / %'travel.json'))
  =/  cfg=travel-config:orr  (de-travel-config:orr cfg-j)
  =/  overlay=@t  (gs:orr last 'map')
  ?:  |(=('' overlay) =('' token.cfg))  (send-err eyre-id 404 'no map for the last brief')
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    (fetch-json [%'GET' (static-url:orr api.cfg token.cfg overlay) ~ ~] ~s20 %map)
  ?.  =(200 status.got)  (send-err eyre-id 502 (cat 3 'Mapbox answered ' (crip (a-co:co status.got))))
  %^  send-raw  eyre-id  200
  :+  ~[['content-type' 'image/png'] ['cache-control' 'private, max-age=3600']]
    (as-octs:mimes:html body.got)
  &
::  ==  the daily brief (version 52)
::
::  +brief-send: today's brief, unless one was made today already
::  (forced by the owner's wake, another is). The calendar's day from
::  its store and order, the proposed actions under tags, the analyst's
::  few lines through the generator's model (Nothing to add without a
::  key), and the record: the day, the tags, the text, what was said.
::  It is read where the owner reads it, the phone's assistant or the
::  journal, and never mailed (version 130)
::
::  +brief-news: the news section's lines, from the owner's feed and
::  topics, and why there are none when something failed. The feed is
::  an outside page: it reaches a model with no tools, and its lines go
::  only under News, never into the brief's own prompt
::
++  brief-news
  |=  [gen=config:orr r=rhythm:orr now=@da]
  =/  m  (fiber:fiber:nexus ,[lines=(list @t) note=@t])
  ^-  form:m
  =/  feed=@t  news-feed.r
  ?:  |(=('' feed) =('' news-topics.r))  (pure:m [~ ''])
  ?.  (watch-url-ok:orr feed)
    (pure:m [~ 'news: feed refused: public https only'])
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    (fetch-json [%'GET' feed ~ ~] ~s30 %news)
  ?.  =(200 status.got)
    (pure:m [~ (rap 3 'news: feed answered ' (crip (a-co:co status.got)) ~)])
  ?:  (gth (met 3 body.got) 2.000.000)  (pure:m [~ 'news: feed too large'])
  =/  j=(unit json)  (de:json:html body.got)
  ?~  j  (pure:m [~ 'news: feed is not JSON'])
  =/  items=(list news-item:orr)  (news-items:orr u.j now)
  ?~  items  (pure:m [~ ''])
  ;<  ready=?  bind:m  (model-ready 0 gen)
  ?.  ready  (pure:m [~ 'news: no model configured'])
  ;<  said=[status=@ud body=@t secs=@ud]  bind:m
    %:  call-model
      0  gen  news-prompt:orr
      ~[(news-user:orr news-topics.r items)]
      ~m3  %brief
    ==
  ?.  =(200 status.said)
    =/  why=@t  (cut-utf8:orr body.said 200)
    (pure:m [~ (rap 3 'news: model: ' (crip (a-co:co status.said)) ' ' why ~)])
  =/  ans  (answer-of:orr (fall (de:json:html body.said) [%o ~]))
  ?:  ?=(%| -.ans)  (pure:m [~ (cat 3 'news: model: ' p.ans)])
  =/  lines=(unit (list @t))  (news-lines:orr text.p.ans items)
  ?~  lines  (pure:m [~ 'news: unreadable answer'])
  (pure:m [u.lines ''])
++  brief-send
  |=  [day=@t forced=?]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  last=json  bind:m  (read-json (rf 0 / %'brief-last.json'))
  ?:  &(!forced =(day (gs:orr last 'day')))  (pure:m ~)
  ;<  now-b=@da  bind:m  get-time:io
  ;<  rh-b=json  bind:m  (read-json (rf 0 / %'rhythm.json'))
  ?:  &(!forced (is-paused:orr rh-b now-b))  (pure:m ~)
  ::  off unless the owner turned it on, since each brief lands in
  ::  lattice's journal; the owner's own wake makes one (version 138)
  ;<  rhythm-j=json  bind:m  (read-json (rf 0 / %'rhythm.json'))
  ?:  &(!forced !brief:(de-rhythm:orr rhythm-j))  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ::  tz is home (events, leave times); local is where the phone is, which
  ::  the owner's own rhythm follows (version NN). They are equal at home
  ;<  tz=@t  bind:m  owner-tz
  ;<  local=@t  bind:m  local-tz
  ;<  our=@p  bind:m  get-our:io
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  multi=(set @t)  (multi-of:orr schema)
  =/  [from=@da to=@da]  (day-bounds:orr day tz)
  ;<  cal=exec-cal  bind:m  (read-calendar ~)
  ;<  cache=(unit cal-cache:orr)  bind:m  (calendar-cache base.cal)
  =/  store=json  (fall store.cal [%o ~])
  ::  the habits behind this week, in the day's free time (version 75);
  ::  joined under a type first, since zing straight into weld loops the
  ::  compiler (fuse-loop)
  =/  habit-lines=(list @t)
    =/  r=rhythm:orr  (de-rhythm:orr rhythm-j)
    =/  hs=(list habit:orr)  (habits:orr all multi now local)
    =/  busy=(list [@da @da])  (weld (day-busy:orr all multi now from (add to ~h6)) (family-busy:orr day local r))
    =/  per=(list (list @t))
      %+  turn  (habit-windows:orr day local r)
      |=  [f=@da t=@da]
      ^-  (list @t)
      ?.  (gth t now)  ~
      (turn (plan-habits:orr hs busy (max f now) t per-window.r) |=([h=habit:orr s=@da e=@da] (habit-line:orr h s local)))
    (zing per)
  ;<  wx=json  bind:m  (read-json (rf 0 / %'weather.json'))
  ;<  gc=json  bind:m  (read-json (rf 0 / %'geocache.json'))
  ;<  interests=json  bind:m  (read-json (rf 0 / %'browsing-interests.json'))
  =/  outdoor=(list @t)  (outdoor-lines:orr wx gc all multi now to tz)
  =/  today=(list @t)
    ;:  weld
      %:  brief-today:orr
        (events-in:orr store &)  ?~(cache *cal-order:orr order.u.cache)  (todos-of:orr store)
        all  multi  from  to  tz
      ==
      habit-lines
      outdoor
      ::  what the other ship changed over the day (version 93)
      (peer-change-lines:orr all now)
      ::  on Mondays, what the owner has been into (version 99)
      (interest-line:orr interests day now)
    ==
  =/  waiting  (brief-waiting:orr acts all tz)
  =/  decided=(list [id=@ta a=action:orr])
    %+  sort  (skim acts |=([* a=action:orr] ?=(?(%done %dismissed %failed) status.a)))
    |=([[* a=action:orr] [* b=action:orr]] (lth proposed.a proposed.b))
  ;<  gen-j=json  bind:m  (gen-doc 0)
  =/  gen=config:orr  (de-config:orr gen-j)
  ;<  [suggestions=@t said-note=@t]  bind:m
    =/  n  (fiber:fiber:nexus ,[@t @t])
    ;<  ready=?  bind:n  (model-ready 0 gen)
    ?.  ready  (pure:n ['Nothing to add.' 'no model configured'])
    =/  user=@t
      (brief-user:orr all schema decided today lines.waiting (gs:orr last 'said') now tz)
    ;<  got=[status=@ud body=@t secs=@ud]  bind:n
      %:  call-model
        0  gen  brief-prompt:orr
        ~[user]
        ~m5  %brief
      ==
    ?.  =(200 status.got)
      (pure:n ['Nothing to add.' (rap 3 'model: ' (crip (a-co:co status.got)) ' ' (cut-utf8:orr body.got 200) ~)])
    =/  ans  (answer-of:orr (fall (de:json:html body.got) [%o ~]))
    ?:  ?=(%| -.ans)  (pure:n ['Nothing to add.' p.ans])
    =/  t=@t  (trim-cord:orr text.p.ans)
    (pure:n [?:(=('' t) 'Nothing to add.' t) ''])
  ;<  travel-j=json  bind:m  (read-json (rf 0 / %'travel.json'))
  =/  travel=travel-config:orr  (de-travel-config:orr travel-j)
  ::  the stops with their pins and hours, and the map of them (version 73)
  ::  away, home's trips are not the owner's (version 83)
  ;<  away=away-view  bind:m  (away-state all multi now)
  =/  gone  |=(a=appointment:orr (away-skips:orr a spans.away far.away home.away all multi now cache.away phone.away))
  ;<  [stops=(list [a=appointment:orr pin=@t hours=@t]) pins=(list [lat=@t lon=@t])]  bind:m
    ?.  &(enabled.travel (gth to now))  (pure:(fiber:fiber:nexus ,[(list [a=appointment:orr pin=@t hours=@t]) (list [lat=@t lon=@t])]) [~ ~])
    (brief-places travel all multi now tz (skip (appointments-ahead:orr all multi now (sub to now)) gone))
  =/  overlay=@t  (static-overlay:orr pins)
  ;<  tg-j=json  bind:m  (read-json (rf 0 / %'telegram.json'))
  =/  public=@t  public-url:(de-tg-config:orr tg-j)
  =/  away-line=(list @t)
    =/  on=(list away-span:orr)  (skim spans.away |=(s=away-span:orr &((lth from.s to) (gth to.s from))))
    =/  tail=@t  '. Home\'s trips are left to others, and the nudges wait.'
    ?^  on  ~[(rap 3 'Away: ' name.i.on ' until ' (cut 3 [0 10] (local-iso:orr (en-iso:orr to.i.on) tz)) tail ~)]
    ?~  far.away  ~
    ~[(rap 3 'Away: your phone is ' (crip (a-co:co u.far.away)) ' km from home' tail ~)]
  =/  leaving=(list @t)
    %+  weld  away-line
    %+  weld  (brief-leaving:orr stops tz)
    ?:  |(=('' overlay) =('' public))  ~
    ~[(rap 3 'Map of the stops: ' public ?:(=('/' (cut 3 [(dec (max 1 (met 3 public))) 1] public)) '' '/') 'apps/orrery/api/brief/map' ~)]
  =/  base-text=@t  (brief-render:orr day today leaving lines.waiting suggestions)
  ::  active coding workstreams under sphere/coding (version 160)
  =/  aw=[block=@t tags=(list [tag=@t id=@t])]
    (active-work-render:orr (coding-items:orr all multi day local now))
  ;<  [news=(list @t) news-note=@t]  bind:m
    (brief-news gen (de-rhythm:orr rhythm-j) now)
  ::  after the Active Work refresh, so that never cuts the news off
  =/  text=@t
    (news-append:orr (replace-active-work:orr base-text block.aw) news)
  =/  sits-j=json  [%o (~(gas by *(map @t json)) (turn tags.aw |=([tag=@t id=@t] [tag `json`s+id])))]
  =/  tags-j=json  [%o (~(gas by *(map @t json)) (turn tags.waiting |=([tag=@t id=@ta] [tag `json`s+id])))]
  ::  the day's checklist: each boxed todo's tag, its calendar todo and
  ::  its task, for +brief-checks-pass to find (version 141)
  =/  todos-j=json
    =/  ts  (todo-tags:orr shown:(brief-todos:orr (todos-of:orr store) from to tz))
    :-  %o
    %-  ~(gas by *(map @t json))
    (turn ts |=([tag=@t todo=@t action=@t] [tag (pairs:enjs:format ~[['todo' s+todo] ['action' s+action]])]))
  =/  rec=json
    %-  pairs:enjs:format
    :~  ['day' s+day]
        ['at' s+(en-iso:orr now)]
        ::  never mailed since version 130; kept for the readers
        ['sent' b+|]
        ['tags' tags-j]
        ['todos' todos-j]
        ['situations' sits-j]
        ['text' s+text]
        :-  'today'
        :-  %a
        %+  snoc  ?:(=(day (gs:orr last 'day')) (ga:orr last 'today') *(list json))
        (pairs:enjs:format ~[['text' s+text] ['tags' tags-j]])
        ['said' s+suggestions]
        ['map' s+overlay]
        ['notes' a+(turn (skip `(list @t)`~[said-note news-note] |=(t=@t =('' t))) |=(t=@t `json`s+t))]
    ==
  ::  each day's brief is kept as well, for a journal (version 116)
  ::  ponytail: a couple of KB a day kept for good; prune by age if it shows
  ;<  ~  bind:m  (put-json (rf 0 /briefs `@ta`day) rec)
  (over:io (rf 0 / %'brief-last.json') [[/ %json] rec])
::  +brief-checks-pass: the day's checklist (version 141, extended in
::  160 for [S-<4hex>] coding situations). While today's brief stands,
::  its page in lattice's journal is read each round. A [T<n>] todo
::  checked off there sets its task done, signed journal, and the
::  calendar mirror ticks the todo. An [S-xxxx] coding situation checked
::  off there closes the matching situation in orrery without touching
::  calendar todos. Once the day is over the page is left alone.
::
++  brief-checks-pass
  |=  all=(list loaded:orr)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  last=json  bind:m  (read-json (rf 0 / %'brief-last.json'))
  =/  day=@t  (gs:orr last 'day')
  =/  todos=json  (gj:orr last 'todos')
  =/  sits=json  (gj:orr last 'situations')
  ?.  |(?=([%o ^] todos) ?=([%o ^] sits))  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ;<  tz=@t  bind:m  local-tz
  ?.  =(day (local-day:orr now tz))  (pure:m ~)
  ;<  base=(unit path)  bind:m  (find-base %lattice)
  ?~  base  (pure:m ~)
  ;<  text=(unit @t)  bind:m  (first-page base (journal-pages:orr day))
  ?~  text  (pure:m ~)
  ;<  had=json  bind:m  (read-json (rf 0 / %'brief-checks.json'))
  =/  taken=(set @t)  ?.(=(day (gs:orr had 'day')) ~ (sy (strings:orr (ga:orr had 'done'))))
  =/  fresh=(list @t)
    ?.  ?=([%o ^] todos)  ~
    (sort (skip ~(tap in (checked-tags:orr u.text)) |=(t=@t |((~(has in taken) t) =('' (gs:orr (gj:orr todos t) 'action'))))) aor)
  =/  fresh-sits=(list @t)
    ?.  ?=([%o ^] sits)  ~
    (sort (skip ~(tap in (checked-sit-tags:orr u.text)) |=(t=@t |((~(has in taken) t) =('' (gs:orr sits t))))) aor)
  ?:  &(?=(~ fresh) ?=(~ fresh-sits))  (pure:m ~)
  ;<  todo-pairs=(list [tag=@t op=(unit json)])  bind:m
    ?~  fresh  (pure:(fiber:fiber:nexus ,(list [tag=@t op=(unit json)])) ~)
    ;<  acts=(list [id=@ta a=action:orr])  bind:(fiber:fiber:nexus ,(list [tag=@t op=(unit json)]))  (load-actions 0)
    =/  live=(set @t)
      (sy (murn acts |=([id=@ta a=action:orr] ?.(?=(?(%approved %claimed) status.a) ~ `id))))
    %-  pure:(fiber:fiber:nexus ,(list [tag=@t op=(unit json)]))
    %+  turn  `(list @t)`fresh
    |=  tag=@t
    =/  act=@t  (gs:orr (gj:orr todos tag) 'action')
    ?.  (~(has in live) act)  [tag ~]
    [tag `(set-action-op:orr `@ta`act 'done' 'checked off in the day\'s journal' 'journal')]
  ;<  sit-pairs=(list [tag=@t op=(unit json)])  bind:m
    ?~  fresh-sits  (pure:(fiber:fiber:nexus ,(list [tag=@t op=(unit json)])) ~)
    ;<  schema=json  bind:(fiber:fiber:nexus ,(list [tag=@t op=(unit json)]))  (read-json (rf 0 / %'schema.json'))
    =/  multi=(set @t)  (multi-of:orr schema)
    =/  over=(map @t @t)  (over-situations:orr all multi now)
    %-  pure:(fiber:fiber:nexus ,(list [tag=@t op=(unit json)]))
    %+  turn  `(list @t)`fresh-sits
    |=  tag=@t
    =/  sid=@t  (gs:orr sits tag)
    =/  hit=(unit loaded:orr)  (loaded-of:orr all sid)
    ?~  hit  [tag ~]
    ?.  =(%situation kind.body.u.hit)  [tag ~]
    ?:  (~(has by over) sid)  [tag ~]
    =/  rows=(list json)
      :~  (obs-row:orr sid 'status' s+'closed' now ~ 100 ['journal' day] 'journal')
          (obs-row:orr sid 'outcome' s+'checked off in the day\'s journal' now ~ 100 ['journal' day] 'journal')
          (obs-row:orr sid 'ended' s+(en-iso:orr now) now ~ 100 ['journal' day] 'journal')
      ==
    =/  ops=(list json)  (observe-ops:orr ~ rows)
    [tag ?~(ops ~ `i.ops)]
  =/  pairs=(list [tag=@t op=(unit json)])  (weld todo-pairs sit-pairs)
  =|  acked=(list @t)
  |-
  ?^  pairs
    ?~  op.i.pairs  $(pairs t.pairs, acked [tag.i.pairs acked])
    ;<  err=(unit tang)  bind:m  (poke-soft:io (rf 0 / %'main.sig') [[/ %json] u.op.i.pairs])
    $(pairs t.pairs, acked ?^(err acked [tag.i.pairs acked]))
  ?~  acked  (pure:m ~)
  %+  over:io  (rf 0 / %'brief-checks.json')
  :-  [/ %json]
  %-  pairs:enjs:format
  :~  ['day' s+day]
      ['done' a+(turn (sort ~(tap in (~(gas in taken) acked)) aor) |=(t=@t `json`s+t))]
  ==
::  +brief-ticks-pass: the checklist the other way (version 145, extended
::  in 160 for [S-xxxx] coding situations). A boxed todo whose task is
::  done, or a boxed [S-xxxx] coding situation that is closed, has its
::  box ticked in today's brief and the record's time moved on so
::  lattice mirrors the tick into today's journal.
::
++  brief-ticks-pass
  |=  [all=(list loaded:orr) acts=(list [id=@ta a=action:orr])]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  tz=@t  bind:m  local-tz
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  =/  today=@t  (local-day:orr now tz)
  =/  done=(set @t)
    (sy (murn acts |=([id=@ta a=action:orr] ?.(?=(%done status.a) ~ `(unit @t)`[~ id]))))
  =/  over=(map @t @t)  (over-situations:orr all (multi-of:orr schema) now)
  ::  read brief-last.json with no async yields before writing back so
  ::  concurrent brief updates cannot clobber each other
  ;<  last=json  bind:m  (read-json (rf 0 / %'brief-last.json'))
  =/  day=@t  (gs:orr last 'day')
  ?.  =(day today)  (pure:m ~)
  =/  todos=json  (gj:orr last 'todos')
  =/  sits=json  (gj:orr last 'situations')
  ?.  |(?=([%o *] todos) ?=([%o *] sits))  (pure:m ~)
  =/  tags=(set @t)
    ?.  ?=([%o *] todos)  ~
    %-  sy
    %+  murn  ~(tap by p.todos)
    |=([tag=@t j=json] ?.((~(has in done) (gs:orr j 'action')) ~ `(unit @t)`[~ tag]))
  =/  sit-tags=(set @t)
    ?.  ?=([%o *] sits)  ~
    ?:  =(~ p.sits)  ~
    %-  sy
    %+  murn  ~(tap by p.sits)
    |=([tag=@t j=json] ?.(&(?=([%s *] j) (~(has by over) p.j)) ~ `(unit @t)`[~ tag]))
  =/  text=@t  (gs:orr last 'text')
  =/  new=@t  (tick-sit-tags:orr (tick-tags:orr text tags) sit-tags)
  ?:  =(text new)  (pure:m ~)
  =/  rec=json  (set-key:orr (set-key:orr last 'text' s+new) 'at' s+(en-iso:orr now))
  ;<  ~  bind:m  (over:io (rf 0 / %'brief-last.json') [[/ %json] rec])
  (put-json (rf 0 /briefs `@ta`day) rec)
::  +refresh-brief-active-work: rewrite the managed "## Active Work"
::  section in today's brief and advance its `at` timestamp whenever
::  coding situations change (version 160)
::
++  refresh-brief-active-work
  |=  all=(list loaded:orr)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  tz=@t  bind:m  local-tz
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  =/  today=@t  (local-day:orr now tz)
  =/  multi=(set @t)  (multi-of:orr schema)
  =/  aw=[block=@t tags=(list [tag=@t id=@t])]
    (active-work-render:orr (coding-items:orr all multi today tz now))
  =/  new-sits=json
    [%o (~(gas by *(map @t json)) (turn tags.aw |=([tag=@t id=@t] [tag `json`s+id])))]
  ::  read brief-last.json right before writing back (no async yields
  ::  in between) so tick updates from nudge.sig are never clobbered
  ;<  last=json  bind:m  (read-json (rf 0 / %'brief-last.json'))
  =/  day=@t  (gs:orr last 'day')
  ?.  =(day today)  (pure:m ~)
  =/  old-text=@t  (gs:orr last 'text')
  =/  new-text=@t  (replace-active-work:orr old-text block.aw)
  ?:  &(=(old-text new-text) =(new-sits (gj:orr last 'situations')))
    (pure:m ~)
  =/  rec=json
    %^  set-key:orr
      (set-key:orr (set-key:orr last 'text' s+new-text) 'situations' new-sits)
    'at'  s+(en-iso:orr now)
  ;<  ~  bind:m  (over:io (rf 0 / %'brief-last.json') [[/ %json] rec])
  (put-json (rf 0 /briefs `@ta`day) rec)
::  ==  the reins work reader (version 160)
::
++  serve-reins-work
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / %'reins-work.json'))
  (send-json eyre-id 200 (en-reins-work-config:orr (de-reins-work-config:orr doc)))
++  reins-work-record
  |=  $:  now=@da  read=@ud  created=@ud  updated=@ud  closed=@ud  ignored=@ud
          calls-today=@ud  notes=(list @t)  down=(unit @t)
      ==
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ::  keep reins-work health in reins-work-last.json rather than
  ::  touching global model-down.json so reins-work never flaps the
  ::  generator's outage push alerts
  %+  over:io  (rf 0 / %'reins-work-last.json')
  :-  [/ %json]
  %-  pairs:enjs:format
  :~  ['at' s+(en-iso:orr now)]
      ['read' (numb:enjs:format read)]
      ['created' (numb:enjs:format created)]
      ['updated' (numb:enjs:format updated)]
      ['closed' (numb:enjs:format closed)]
      ['ignored' (numb:enjs:format ignored)]
      ['calls_today' (numb:enjs:format calls-today)]
      ['notes' a+(turn (scag 20 notes) |=(n=@t `json`s+(cut-utf8:orr n 300)))]
      ['down' ?~(down ~ (pairs:enjs:format ~[['at' s+(en-iso:orr now)] ['note' s+(cut-utf8:orr u.down 300)]]))]
  ==
::  +reins-work-pass: one pass of the reins coding work reader (version
::  160). Reads %reins live sessions, incremental logs, and cleared-
::  session snapshots; distills deltas into sphere/coding situations
::  directly (no proposal gate); refreshes today's brief "## Active Work"
::  block whenever coding situations change.
::
++  reins-work-pass
  =/  m  (fiber:fiber:nexus ,@ud)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 0 / %'reins-work.json'))
  =/  cfg=reins-work-config:orr  (de-reins-work-config:orr cfg-j)
  ?.  enabled.cfg  (pure:m interval.cfg)
  ;<  now=@da  bind:m  get-time:io
  =/  today=@t  (local-day:orr now 'UTC')
  ;<  st-j=json  bind:m  (read-json (rf 0 / %'reins-work-state.json'))
  =/  st=reins-state:orr  (de-reins-state:orr st-j)
  =?  st  !=(today calls-day.st)  st(calls-day today, calls-today 0)
  ;<  live=(unit ?)  bind:m  reins-live
  ?~  live
    ;<  ~  bind:m  (reins-work-record now 0 0 0 0 0 calls-today.st ~['the /sys/scry/ road is refused: approve it on the permits page'] ~)
    (pure:m interval.cfg)
  ?.  u.live
    ;<  ~  bind:m  (reins-work-record now 0 0 0 0 0 calls-today.st ~['reins desk not installed'] ~)
    (pure:m interval.cfg)
  ;<  gen-j=json  bind:m  (gen-doc 0)
  =/  gen=config:orr  (de-config:orr gen-j)
  ;<  ready=?  bind:m  (model-ready 0 gen)
  ?.  ready
    ;<  ~  bind:m  (reins-work-record now 0 0 0 0 0 calls-today.st ~['no model configured (set api_key or enable %reins inference)'] ~)
    (pure:m interval.cfg)
  =/  mcfg=config:orr
    gen(model ?:(=('' model.cfg) model.gen model.cfg), max-tokens 4.000, reasoning [%o (my ~[['enabled' b+|]])])
  ;<  sess-r=(each json @t)  bind:m  (scry-json /gx/reins/sessions/json)
  ?:  ?=(%| -.sess-r)
    ;<  ~  bind:m  (reins-work-record now 0 0 0 0 0 calls-today.st ~[(cat 3 'reins sessions: ' p.sess-r)] ~)
    (pure:m interval.cfg)
  ::  always fetch the full bounded cleared buffer (max 50 in %reins)
  ::  and dedupe via per-sid cleared-seen cursors so entries dropped by
  ::  per-pass caps or mid-pass aborts are never permanently skipped
  ;<  clr-r=(each json @t)  bind:m  (scry-json /gx/reins/cleared/json)
  ;<  sch-r=(each json @t)  bind:m  (scry-json /gx/reins/schedules/json)
  =/  clr-ok=?  ?=(%& -.clr-r)
  =/  init-notes=(list @t)
    ?:(?=(%& -.clr-r) ~ ~[(cat 3 'reins cleared: ' p.clr-r)])
  =/  live-list=(list reins-sess:orr)  (de-reins-sessions:orr p.sess-r)
  =/  live-sids=(set @t)  (sy (turn live-list |=(s=reins-sess:orr sid.s)))
  =/  clr-list=(list reins-sess:orr)
    ?:(?=(%& -.clr-r) (de-reins-sessions:orr p.clr-r) ~)
  =/  clr-sids=(set @t)  (sy (turn clr-list |=(s=reins-sess:orr sid.s)))
  =/  sched-skip=(set @t)
    ?:(?=(%& -.sch-r) (reins-sched-skip:orr p.sch-r) ~)
  =/  live-todo=(list reins-sess:orr)
    %+  skim  live-list
    |=  s=reins-sess:orr
    ?:  (reins-skip-sess:orr s sched-skip)  |
    =/  cur=reins-cursor:orr  (~(gut by cursors.st) sid.s [0 | 0])
    (gth events.s last-seq.cur)
  =/  clr-todo=(list reins-sess:orr)
    %+  skim  clr-list
    |=  s=reins-sess:orr
    ?:  (reins-skip-sess:orr s sched-skip)  |
    ?:  (~(has in live-sids) sid.s)  |
    =/  cur=reins-cursor:orr  (~(gut by cursors.st) sid.s [0 | 0])
    !cleared-seen.cur
  ::  process expiring cleared snapshots first, then newest active live
  ::  sessions, capped at 10 per pass
  =/  todo=(list reins-sess:orr)
    %+  scag  10
    %+  sort  (weld clr-todo live-todo)
    |=  [a=reins-sess:orr b=reins-sess:orr]
    ?.  =(?=(^ cleared.a) ?=(^ cleared.b))  ?=(^ cleared.a)
    ?.  =(active.a active.b)  (gth active.a active.b)
    (aor sid.a sid.b)
  ?~  todo
    ;<  ~  bind:m  (over:io (rf 0 / %'reins-work-state.json') [[/ %json] (en-reins-state:orr st live-sids clr-sids clr-ok)])
    ;<  ~  bind:m  (reins-work-record now 0 0 0 0 0 calls-today.st init-notes ~)
    (pure:m interval.cfg)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  =/  multi=(set @t)  (multi-of:orr schema)
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  rem=(list reins-sess:orr)  todo
  =|  read=@ud
  =|  created=@ud
  =|  updated=@ud
  =|  closed=@ud
  =|  ignored=@ud
  =/  mutated=?  |
  =/  notes=(list @t)  init-notes
  =/  down=(unit @t)  ~
  |-
  ?~  rem
    ;<  ~  bind:m  (over:io (rf 0 / %'reins-work-state.json') [[/ %json] (en-reins-state:orr st live-sids clr-sids clr-ok)])
    ;<  ~  bind:m  ?.(mutated (pure:(fiber:fiber:nexus ,~) ~) (refresh-brief-active-work all))
    ;<  ~  bind:m  (reins-work-record now read created updated closed ignored calls-today.st notes down)
    (pure:m interval.cfg)
  =/  s=reins-sess:orr  i.rem
  =/  cur=reins-cursor:orr  (~(gut by cursors.st) sid.s [0 | 0])
  ;<  turns-r=(each (list reins-turn:orr) @t)  bind:m
    ?^  cleared.s
      =/  delta=(list reins-turn:orr)  (reins-cleared-delta:orr turns.s last-seq.cur)
      ?:  ?=(^ delta)  (pure:(fiber:fiber:nexus ,(each (list reins-turn:orr) @t)) [%& delta])
      ::  if the owner already closed this session's coding situation
      ::  (and none remain open), do not re-send old turns on clear
      ?:  &((reins-sid-closed:orr all multi sid.s now) !(reins-sid-open:orr all multi sid.s now))
        (pure:(fiber:fiber:nexus ,(each (list reins-turn:orr) @t)) [%& ~])
      ::  previously seen live, now cleared with no new turns: pass up
      ::  to 4 recent turns so the model can mark session_state cleared
      ::  or auto-close it
      ?:  =(0 last-seq.cur)  (pure:(fiber:fiber:nexus ,(each (list reins-turn:orr) @t)) [%& ~])
      =/  n=@ud  (lent turns.s)
      (pure:(fiber:fiber:nexus ,(each (list reins-turn:orr) @t)) [%& ?:((lte n 4) turns.s (slag (sub n 4) turns.s))])
    =/  pw=(unit @p)  (slaw %p who.s)
    =/  pk=(unit @uv)  (slaw %uv key.s)
    ?:  |(?=(~ pw) ?=(~ pk))  (pure:(fiber:fiber:nexus ,(each (list reins-turn:orr) @t)) [%| 'invalid session id'])
    ::  on first sight, read only the recent tail (up to 250 events)
    ::  instead of pulling a 5000-event log in one scry
    =/  from-seq=@ud
      ?.  =(0 last-seq.cur)  last-seq.cur
      ?:((gth events.s 250) (sub events.s 250) 0)
    =/  log-pax=path
      /gx/reins/session/[(scot %p u.pw)]/[(scot %uv u.pk)]/log/[`@ta`(crip (a-co:co from-seq))]/json
    ;<  lg=(each json @t)  bind:(fiber:fiber:nexus ,(each (list reins-turn:orr) @t))  (scry-json log-pax)
    ?:  ?=(%| -.lg)  (pure:(fiber:fiber:nexus ,(each (list reins-turn:orr) @t)) [%| p.lg])
    (pure:(fiber:fiber:nexus ,(each (list reins-turn:orr) @t)) [%& (reins-log-turns:orr p.lg)])
  ::  on a failed log scry, leave cursor untouched so this slice is retried
  ?:  ?=(%| -.turns-r)
    $(rem t.rem, notes [(rap 3 'log scry failed for ' sid.s ': ' p.turns-r ~) notes])
  =/  turns=(list reins-turn:orr)  p.turns-r
  ?:  &(?=(~ turns) ?=(~ cleared.s))
    =.  cursors.st  (~(put by cursors.st) sid.s [(max events.s last-seq.cur) | 0])
    $(rem t.rem)
  ?:  &(?=(~ turns) ?=(^ cleared.s))
    =.  cursors.st  (~(put by cursors.st) sid.s [(max events.s last-seq.cur) & 0])
    =.  last-cleared.st  (max u.cleared.s last-cleared.st)
    $(rem t.rem)
  ::  enforce reins-work's own daily budget before calling the model
  ::  (never consumes the generator's shared daily cap)
  ?:  (gte calls-today.st max-daily.cfg)
    $(rem ~, notes ['reins-work daily model call limit reached' notes])
  =/  open=(list coding-item:orr)  (reins-open-coding:orr all multi project.s sid.s now)
  =/  closed-ctx=(list coding-item:orr)  (reins-closed-coding:orr all multi project.s sid.s now)
  =/  user=@t  (reins-user:orr s turns open closed-ctx auto-close.cfg now)
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    (call-model 0 mcfg reins-prompt:orr ~[user] ~m3 %reins-work)
  =.  calls-today.st  +(calls-today.st)
  ?.  =(200 status.got)
    =/  why=@t
      ?:  =(0 status.got)  (cat 3 'no answer from the model: ' body.got)
      (rap 3 'model: ' (crip (a-co:co status.got)) ' ' (cut-utf8:orr body.got 200) ~)
    =/  fc  (reins-fail-cursor:orr cur s status.got)
    ?:  abort.fc
      $(rem ~, down `why, notes [why notes])
    =.  cursors.st  (~(put by cursors.st) sid.s next.fc)
    =?  last-cleared.st  &(dropped.fc ?=(^ cleared.s))
      (max u.cleared.s last-cleared.st)
    =/  n1=(list @t)
      ?:  dropped.fc  [(rap 3 'skipped ' sid.s ' after 3 failures: ' why ~) notes]
      [why notes]
    $(rem t.rem, notes n1)
  =/  resp=json  (fall (de:json:html body.got) [%o ~])
  =/  ans  (answer-of:orr resp)
  ?:  ?=(%| -.ans)
    ?:  ?=(^ (gj:orr resp 'error'))
      $(rem ~, down `p.ans, notes [p.ans notes])
    =/  fc  (reins-fail-cursor:orr cur s 422)
    =.  cursors.st  (~(put by cursors.st) sid.s next.fc)
    =?  last-cleared.st  &(dropped.fc ?=(^ cleared.s))
      (max u.cleared.s last-cleared.st)
    =/  n1=(list @t)
      ?:  dropped.fc  [(rap 3 'skipped ' sid.s ' after 3 failures: ' p.ans ~) notes]
      [p.ans notes]
    $(rem t.rem, notes n1)
  =/  parsed=(unit json)  (parse-answer:orr text.p.ans)
  ?~  parsed
    =/  fc  (reins-fail-cursor:orr cur s 422)
    =.  cursors.st  (~(put by cursors.st) sid.s next.fc)
    =?  last-cleared.st  &(dropped.fc ?=(^ cleared.s))
      (max u.cleared.s last-cleared.st)
    =/  why=@t  (cat 3 'model answered without JSON for ' sid.s)
    =/  n1=(list @t)
      ?:  dropped.fc  [(rap 3 'skipped ' sid.s ' after 3 failures: ' why ~) notes]
      [why notes]
    $(rem t.rem, notes n1)
  =/  plan=reins-plan:orr  (reins-plan-reply:orr u.parsed s all multi auto-close.cfg now)
  =/  ops=(list json)  (observe-ops:orr bodies.plan rows.plan)
  ;<  ~  bind:m
    ?~  ops  (pure:(fiber:fiber:nexus ,~) ~)
    ;<  ~  bind:(fiber:fiber:nexus ,~)  (poke-each 0 ops)
    (writer-sync 0)
  =/  did=?  ?=(^ ops)
  ;<  all=(list loaded:orr)  bind:m
    ?.  did  (pure:(fiber:fiber:nexus ,(list loaded:orr)) all)
    (load-bodies 0)
  =.  cursors.st  (~(put by cursors.st) sid.s [(max events.s last-seq.cur) ?=(^ cleared.s) 0])
  =.  last-cleared.st  ?~(cleared.s last-cleared.st (max u.cleared.s last-cleared.st))
  %=  $
    rem      t.rem
    all      all
    read     +(read)
    created  (add created created.plan)
    updated  (add updated updated.plan)
    closed   (add closed closed.plan)
    ignored  (add ignored ignored.plan)
    mutated  |(mutated did)
    notes    (weld notes.plan notes)
  ==
::  +first-page: the text of the first of these lattice pages that can be
::  read, ~ when none can
::
++  first-page
  |=  [base=(unit path) names=(list @t)]
  =/  m  (fiber:fiber:nexus ,(unit @t))
  ^-  form:m
  ?~  names  (pure:m ~)
  ;<  t=(unit @t)  bind:m  (page-text base i.names)
  ?^  t  (pure:m t)
  $(names t.names)
::  +model-health: one push when the model stops answering and one when
::  it answers again (version 111), the outage kept in model-down.json.
::  While it is down, texts handed in wait and are read once it is back,
::  and the generator tries again at its next pass. Under one tag, so
::  the second push takes the first one's place
::
++  model-health
  |=  why=(unit @t)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cur=json  bind:m  (read-json (rf 0 / %'model-down.json'))
  =/  since=(unit @da)  (de-iso:orr (gs:orr cur 'since'))
  ?~  why
    ?~  since  (pure:m ~)
    ;<  ~  bind:m  (over:io (rf 0 / %'model-down.json') [[/ %json] [%o ~]])
    ;<  tz=@t  bind:m  local-tz
    (notify-owner 'orrery-model' 'Orrery\'s model answers again' (rap 3 'It stopped at ' (hhmm:orr u.since tz) '. What waited is being read now.' ~))
  ?^  since  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m
    %+  over:io  (rf 0 / %'model-down.json')
    [[/ %json] (pairs:enjs:format ~[['since' s+(en-iso:orr now)] ['why' s+(end [3 300] u.why)]])]
  (notify-owner 'orrery-model' 'Orrery\'s model is not answering' (rap 3 (end [3 160] u.why) '. Texts wait, and are read once it answers again.' ~))
::  +serve-journal: the briefs or the Sunday reviews kept by day (version
::  116): with no day, the days held, newest first; with one, its record
::
++  serve-journal
  |=  [eyre-id=@ta dir=@ta day=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  =(%$ day)
    ;<  ex=?  bind:m  (peek-exists:io (rf 1 /[dir] day))
    ?.  ex  (send-err eyre-id 404 'nothing kept for that day')
    ;<  j=json  bind:m  (read-json (rf 1 /[dir] day))
    (send-json eyre-id 200 j)
  ;<  vw=view:nexus  bind:m  (peek:io (rv 1 /[dir]) ~)
  =/  days=(list @ta)
    ?.  ?=([%ball *] vw)  ~
    ?~  fil.ball.vw  ~
    (sort (turn ~(tap by contents.u.fil.ball.vw) head) |=([a=@ta b=@ta] (aor b a)))
  (send-json eyre-id 200 (pairs:enjs:format ~[['days' a+(turn days |=(d=@ta `json`s+d))]]))
::  +world-now: the world digest as an actor sees it (version 116): the
::  owner's whole; a key's only the kinds its scope holds, with nothing
::  the policy marks sensitive, and why the owner is away only when it
::  may see situations. up is the level the ship's state is read at: 0
::  from a fiber, 1 from a request, so the zone and the away state are
::  read here at that level rather than through +local-tz and +away-state.
::  The bodies and the actions come in loaded (version 118), so the nudge
::  round shares its one read
::
++  world-now
  |=  [up=@ud act=actor all0=(list loaded:orr) acts0=(list [id=@ta a=action:orr])]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf up / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf up / %'policy.json'))
  ;<  gen-j=json  bind:m  (read-json (rf up / %'generator.json'))
  ;<  pos=json  bind:m  (read-json (rf up / %'position.json'))
  ;<  gc=json  bind:m  (read-json (rf up / %'geocache.json'))
  =/  multi=(set @t)  (multi-of:orr schema)
  =/  seen  (view-of act all0 acts0 (hidden-for act policy))
  ::  the phone's zone says where the owner is, as the away line does:
  ::  only those who may see situations get either (security audit 3.10)
  =/  sees-away=?  ?~(scope.act & (kind-in-scope:orr u.scope.act %situation))
  ::  the zone the owner is in: the phone's, else home's (+local-tz), as
  ::  the actor's view holds it
  =/  tz=@t
    =/  z=@t  (gs:orr pos 'zone')
    ?:  &(sees-away !=('' z) (~(has by zones:orr) z))  z
    =/  mine=@t  (attr-text:orr all.seen multi now 'person/me' 'timezone')
    ?.(=('' mine) mine timezone:(de-config:orr gen-j))
  =/  home  (home-point:orr all0 multi now gc)
  =/  away=away-view  [(home-again:orr (away-spans:orr all0 multi now home gc) pos home) (far-from-home:orr pos home) home gc (fix-away:orr pos home)]
  =/  why=(unit @t)  ?.(sees-away ~ (away-now away now))
  (pure:m (world-of:orr all.seen multi acts.seen now tz why))
::  +serve-world: GET /world, the digest for an agent's session start
::
++  serve-world
  |=  [eyre-id=@ta act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-current 1 (multi-of:orr schema))
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  ;<  w=json  bind:m  (world-now 1 act all acts)
  (send-json eyre-id 200 w)
::  +world-pass: the owner's digest kept in world.json for lattice to read
::  (version 116), written only when something but the clock moved
::
++  world-pass
  |=  [all=(list loaded:orr) acts=(list [id=@ta a=action:orr])]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  w=json  bind:m  (world-now 0 ^-(actor [& 'owner' ~]) all acts)
  ;<  cur=json  bind:m  (read-json (rf 0 / %'world.json'))
  =/  bare  |=(j=json (del-key:orr (del-key:orr j 'at') 'time'))
  ?:  =((bare w) (bare cur))  (pure:m ~)
  (over:io (rf 0 / %'world.json') [[/ %json] w])
::  +map-pass: the map kept in map.json for lattice to read (version
::  151), from the round's loaded bodies and the points the geocache
::  already holds, written only when a feature moved
::
++  map-pass
  |=  all=(list loaded:orr)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  gc=json  bind:m  (read-json (rf 0 / %'geocache.json'))
  ;<  cur=json  bind:m  (read-json (rf 0 / %'map.json'))
  =/  doc=json  (map-doc:orr all (multi-of:orr schema) now gc)
  ?:  =(doc cur)  (pure:m ~)
  (over:io (rf 0 / %'map.json') [[/ %json] doc])
::  +nag-pass: each late high-priority action pushed again every fifteen
::  minutes until it is done, dismissed, snoozed or moved (version 110),
::  under its own tag so the phone shows one per action. Only the quiet
::  hours hold it, on the owner's local clock: not the nudges' three a
::  day and not being away, since a trip is when a missed one costs most
::  ponytail: every action read each five minutes; an index of the high
::  ones if that shows
::
++  nag-pass
  |=  acts=(list [id=@ta a=action:orr])
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  tz=@t  bind:m  local-tz
  ;<  rhythm-j=json  bind:m  (read-json (rf 0 / %'rhythm.json'))
  ?:  (is-paused:orr rhythm-j now)  (pure:m ~)
  ?:  (quiet-hour:orr now tz (de-rhythm:orr rhythm-j))  (pure:m ~)
  =/  late=(list [id=@ta a=action:orr late=@dr])  (late-high:orr acts now)
  ;<  last=json  bind:m  (read-json (rf 0 / %'nag-last.json'))
  ::  only the late ones are kept, so a snoozed or finished one starts
  ::  afresh if it is late again
  =/  kept=json
    %-  pairs:enjs:format
    (murn late |=([id=@ta *] =/(at=json (gj:orr last id) ?~(at ~ `[`@t`id at]))))
  =/  due=(list [id=@ta a=action:orr late=@dr])  (nag-now:orr late last now)
  ?:  &(?=(~ due) =(kept last))  (pure:m ~)
  |-
  ?~  due  (over:io (rf 0 / %'nag-last.json') [[/ %json] kept])
  =/  say  (nag-text:orr a.i.due late.i.due tz)
  ;<  ~  bind:m  (notify-owner (cat 3 'orrery-overdue-' id.i.due) title.say body.say)
  $(due t.due, kept (set-key:orr kept id.i.due s+(en-iso:orr now)))
::  +evening-pass: the evening review's push (version 130), once a day
::  at the owner's review_at (rhythm.json), over trunk alone: how many
::  open tasks are overdue, due today and with no date, under the tag
::  orrery-evening, which the phone opens on its review. A day with
::  none of them sends nothing. Not one of the day's three nudges, and
::  sent away from home too: the review is done on the phone
::
++  evening-pass
  |=  acts=(list [id=@ta a=action:orr])
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  tz=@t  bind:m  local-tz
  ;<  rhythm-j=json  bind:m  (read-json (rf 0 / %'rhythm.json'))
  ?:  (is-paused:orr rhythm-j now)  (pure:m ~)
  ;<  last=json  bind:m  (read-json (rf 0 / %'evening-last.json'))
  ?.  (evening-due:orr (de-rhythm:orr rhythm-j) now tz last)  (pure:m ~)
  =/  n  (evening-counts:orr acts now tz)
  =/  line=@t  (evening-line:orr n)
  ;<  ~  bind:m
    ?:  =('' line)  (pure:(fiber:fiber:nexus ,~) ~)
    (trunk-notice 'orrery-evening' 'Evening review' line)
  %+  over:io  (rf 0 / %'evening-last.json')
  :-  [/ %json]
  %-  pairs:enjs:format
  :~  ['day' s+(local-day:orr now tz)]
      ['at' s+(en-iso:orr now)]
      ['overdue' (numb:enjs:format late.n)]
      ['today' (numb:enjs:format today.n)]
      ['undated' (numb:enjs:format none.n)]
      ['line' s+line]
  ==
::  +nudge-pass: one nudge, when one is due (version 75). Never in the
::  owner's quiet hours, never past three a day on their clock, never in
::  the half hour before a leave alert. In order: a habit whose slot in
::  one of the owner's windows begins now; at the computer ten minutes
::  into the owner's family time, a word to step away; ninety minutes or
::  more at the desk, a walk; and, once the owner has a steps target or
::  a baseline, from three in the afternoon until family time or seven,
::  a walk while free when the steps are under half of it. Each once a
::  day, the desk once a stretch. The times are the owner's rhythm.json
::
++  nudge-pass
  |=  all=(list loaded:orr)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ::  the nudges follow the owner to local time (version NN): they are
  ::  about the owner's own rhythm and free time, not any home event
  ;<  tz=@t  bind:m  local-tz
  ;<  rhythm-j=json  bind:m  (read-json (rf 0 / %'rhythm.json'))
  ?:  (is-paused:orr rhythm-j now)  (pure:m ~)
  =/  r=rhythm:orr  (de-rhythm:orr rhythm-j)
  ?:  (quiet-hour:orr now tz r)  (pure:m ~)
  =/  day=@t  (local-day:orr now tz)
  ;<  last=json  bind:m  (read-json (rf 0 / %'nudge-last.json'))
  =/  sent=(list json)  (sent-today:orr last day)
  ?:  (gte (lent sent) 3)  (pure:m ~)
  =/  keys=(set @t)  (silt (turn sent |=(j=json (gs:orr j 'key'))))
  ;<  ll=json  bind:m  (read-json (rf 0 / %'leave-last.json'))
  =/  lb=(unit @da)  (de-iso:orr (gs:orr (gj:orr ll 'next') 'leave_by'))
  ?:  &(?=(^ lb) (gth u.lb now) (lth u.lb (add now ~m30)))  (pure:m ~)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  =/  multi=(set @t)  (multi-of:orr schema)
  ::  away, no nudges: they are for the owner's days at home (version 83)
  ;<  away=away-view  bind:m  (away-state all multi now)
  ?^  (away-now away now)  (pure:m ~)
  ;<  work-j=json  bind:m  (read-json (rf 0 / %'work.json'))
  ;<  health-j=json  bind:m  (read-json (rf 0 / %'health.json'))
  =/  mins=@ud  (clock-minutes:orr now tz)
  ::  the phone a kilometre or more from home: the owner is not at the
  ::  desk, whatever the computer reports, so neither the desk nor the
  ::  family-time nudge is theirs (version 128)
  ;<  pos=json  bind:m  (read-json (rf 0 / %'position.json'))
  =/  blocks
    ?:  (phone-out:orr pos home.away now)  ~
    (spans:orr (ga:orr (gj:orr work-j day) 'blocks'))
  =/  busy=(list [@da @da])  (weld (day-busy:orr all multi now (at-clock:orr day 0 tz) (at-clock:orr day 1.440 tz)) (family-busy:orr day tz r))
  ::  a habit whose slot begins now, in whichever of the owner's windows
  ::  holds it
  =/  hs=(list habit:orr)  (habits:orr all multi now tz)
  =/  soon=@da  (sub now (min now ~m5))
  =/  planned=(list (list [h=habit:orr start=@da end=@da]))
    %+  turn  (habit-windows:orr day tz r)
    |=  [f=@da t=@da]
    ^-  (list [h=habit:orr start=@da end=@da])
    ?.  (gth t soon)  ~
    (plan-habits:orr hs busy (max f soon) t per-window.r)
  =/  flat=(list [h=habit:orr start=@da end=@da])  (zing planned)
  =/  slot=(list [h=habit:orr start=@da end=@da])
    %+  skim  flat
    |=  [h=habit:orr start=@da end=@da]
    &((lte start now) (lth now (add start ~m10)) !(~(has in keys) (cat 3 'habit/' id.h)))
  ::  at the computer in the owner's family time, ten minutes or more of
  ::  it: the owner's own word for working late
  =/  in-family=?  ?~(family.r | (in-span:orr mins from.u.family.r to.u.family.r))
  =/  family-desk=?
    ?.  in-family  |
    ?~  family.r  |
    =/  begun=@da  (at-clock:orr day from.u.family.r tz)
    %+  lien  blocks
    |=  [s=@da e=@da *]
    &((gte e (sub now (min now ~m7))) (gte (sub e (min e (max s begun))) ~m10))
  =/  stretch=(unit [start=@da mins=@ud])  (desk-stretch:orr blocks now)
  ::  the steps aim: the owner's target, else a notch above the baseline
  =/  me=(unit loaded:orr)  (loaded-of:orr all 'person/me')
  =/  aim=(unit @ud)
    =/  said=(unit @ud)
      ?~  me  ~
      =/  r=(list row:orr)  (fall (~(get by (fold:orr rows.u.me multi now)) 'steps-target') ~)
      ?~(r ~ (rush (ref-or-text:orr value.obs.i.r) dem))
    ?^  said  said
    =/  base  (baseline:orr health-j day tz)
    ?~(base ~ `steps:(targets-of:orr u.base))
  =/  steps=(unit @ud)  (gn:orr (gj:orr health-j day) 'steps')
  =/  free=(unit [start=@da end=@da])  (free-slot:orr busy now (add now ~m40) ~m30)
  =/  pick=(unit [kind=@t key=@t title=@t body=@t])
    ?^  slot
      =/  h=habit:orr  h.i.slot
      :-  ~
      :^  'habit'  (cat 3 'habit/' id.h)  (rap 3 'Free now: ' name.h '?' ~)
      (rap 3 (hours:orr minutes.h) ' until ' (hhmm:orr end.i.slot tz) '. ' (crip (a-co:co done.h)) ' of ' (crip (a-co:co per-week.h)) ' this week.' ~)
    ?:  &(family-desk !(~(has in keys) 'family'))
      `['family' 'family' 'Family time' 'You are still at the computer. Step away?']
    ?:  &(?=(^ stretch) !(~(has in keys) (cat 3 'desk/' (crip (a-co:co (ms-of:orr start.u.stretch))))))
      `['desk' (cat 3 'desk/' (crip (a-co:co (ms-of:orr start.u.stretch)))) (rap 3 (hours:orr mins.u.stretch) ' at the desk' ~) 'Walk for ten?']
    ?:  ?&  (gte mins 900)  (lth mins ?~(family.r 1.140 (min 1.140 from.u.family.r)))
            ?=(^ aim)  ?=(^ steps)  ?=(^ free)
            (lth (mul 2 u.steps) u.aim)  !(~(has in keys) 'move')
        ==
      `['move' 'move' (rap 3 'Free till ' (hhmm:orr end.u.free tz) ': walk twenty?' ~) (rap 3 (crip (a-co:co u.steps)) ' steps so far today.' ~)]
    ~
  ?~  pick  (pure:m ~)
  ;<  eny=@uvJ  bind:m  get-entropy:io
  ;<  err=(unit tang)  bind:m
    %+  poke-soft:io  push-road:io
    [[/ %push-action] `push-action:nexus`[%send [~ ~ ~ [title.u.pick body.u.pick ~ `'/apps/orrery' `(cat 3 'orrery-nudge-' kind.u.pick)]] eny]]
  ;<  ~  bind:m  (trunk-notice (cat 3 'orrery-nudge-' kind.u.pick) title.u.pick body.u.pick)
  =/  one=json
    %-  pairs:enjs:format
    :~  ['at' s+(en-iso:orr now)]  ['kind' s+kind.u.pick]  ['key' s+key.u.pick]
        ['title' s+title.u.pick]  ['body' s+body.u.pick]  ['pushed' b+?=(~ err)]
    ==
  %+  over:io  (rf 0 / %'nudge-last.json')
  [[/ %json] (pairs:enjs:format ~[['day' s+day] ['sent' a+(snoc sent one)]])]
::  +serve-outdoors: the weather and parks settings, defaults filled in
::
++  serve-outdoors
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / %'outdoors.json'))
  (send-json eyre-id 200 (en-outdoors:orr (de-outdoors:orr doc)))
::  +serve-weather: the forecast and the alerts the ship holds, without
::  the point they are for
::
++  serve-weather
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  w=json  bind:m  (read-json (rf 1 / %'weather.json'))
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['forecast_at' s+(gs:orr w 'forecast_at')]  ['alerts_at' s+(gs:orr w 'alerts_at')]
      ['periods' (gj:orr w 'periods')]  ['alerts' (gj:orr w 'alerts')]  ['note' s+(gs:orr w 'note')]
  ==
::  +weather-point: where the owner's weather is: home's point, else
::  their phone's last; ~ when the ship knows neither
::
++  weather-point
  =/  m  (fiber:fiber:nexus ,(unit [lat=@t lon=@t]))
  ^-  form:m
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  now=@da  bind:m  get-time:io
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  away=away-view  bind:m  (away-state all (multi-of:orr schema) now)
  ;<  pos=json  bind:m  (read-json (rf 0 / %'position.json'))
  =/  phone=(unit [lat=@t lon=@t])
    ?.  &((coordinate:orr (gs:orr pos 'lat') 90) (coordinate:orr (gs:orr pos 'lon') 180))  ~
    `[(gs:orr pos 'lat') (gs:orr pos 'lon')]
  ::  away, the weather where the owner is (version 83)
  ?:  &(?=(^ phone) ?=(^ far.away))  (pure:m phone)
  ?^  home.away  (pure:m home.away)
  (pure:m phone)
::  +away-state: the owner away from home (version 83): the stretches
::  away, how far the phone is when it is far, home's point, and the
::  geocache they were read with
::
+$  away-view  [spans=(list away-span:orr) far=(unit @ud) home=(unit [lat=@t lon=@t]) cache=json phone=(unit [lat=@t lon=@t])]
++  away-state
  |=  [all=(list loaded:orr) multi=(set @t) now=@da]
  =/  m  (fiber:fiber:nexus ,away-view)
  ^-  form:m
  ;<  gc=json  bind:m  (read-json (rf 0 / %'geocache.json'))
  ;<  pos=json  bind:m  (read-json (rf 0 / %'position.json'))
  =/  home  (home-point:orr all multi now gc)
  (pure:m [(home-again:orr (away-spans:orr all multi now home gc) pos home) (far-from-home:orr pos home) home gc (fix-away:orr pos home)])
::  +away-now: why the owner is away now, or ~
::
++  away-now
  |=  [a=away-view now=@da]
  ^-  (unit @t)
  =/  s=(unit away-span:orr)  (away-at:orr spans.a now)
  ?^  s  `(rap 3 name.u.s ' (' why.u.s ')' ~)
  ?~  far.a  ~
  `(rap 3 'the phone is ' (crip (a-co:co u.far.a)) ' km from home' ~)
::  +weather-pass: the weather for the owner's point, kept in weather.json
::  (version 76): the grid once per point, the daily and hourly forecasts
::  every two hours (the hourly cut to the next two days), the alerts in
::  force every pass. A failed call keeps what was held
::
++  weather-pass
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  o-j=json  bind:m  (read-json (rf 0 / %'outdoors.json'))
  =/  o=outdoors:orr  (de-outdoors:orr o-j)
  ::  off, nothing held: the leave times and the brief read none
  ?.  weather.o  (over:io (rf 0 / %'weather.json') [[/ %json] [%o ~]])
  ;<  now=@da  bind:m  get-time:io
  ;<  pt=(unit [lat=@t lon=@t])  bind:m  weather-point
  ;<  w=json  bind:m  (read-json (rf 0 / %'weather.json'))
  ?~  pt
    (over:io (rf 0 / %'weather.json') [[/ %json] (set-key:orr w 'note' s+'no point: no home with a geo and no position from the phone')])
  =/  key=@t  (rap 3 (coarse:orr lat.u.pt) ',' (coarse:orr lon.u.pt) ~)
  =/  hdrs=(list [key=@t value=@t])  ~[['user-agent' weather-agent:orr] ['accept' 'application/geo+json']]
  =/  same=?  &(=(key (gs:orr w 'point')) =(nws.o (gs:orr w 'api')))
  ;<  grid=[fc=@t hr=@t]  bind:m
    =/  n  (fiber:fiber:nexus ,[@t @t])
    ?:  &(same !=('' (gs:orr w 'forecast_url')))  (pure:n [(gs:orr w 'forecast_url') (gs:orr w 'hourly_url')])
    ;<  got=[status=@ud body=@t secs=@ud]  bind:n  (fetch-json [%'GET' (rap 3 nws.o '/points/' key ~) hdrs ~] ~s30 %nws)
    ?.  =(200 status.got)  (pure:n ['' ''])
    =/  pp=json  (gj:orr (fall (de:json:html body.got) ~) 'properties')
    (pure:n [(gs:orr pp 'forecast') (gs:orr pp 'forecastHourly')])
  ?:  =('' fc.grid)
    (over:io (rf 0 / %'weather.json') [[/ %json] (set-key:orr w 'note' s+'the weather service gave no forecast for this point')])
  =/  stale=?  |(!same (gte now (add (fall (de-iso:orr (gs:orr w 'forecast_at')) *@da) ~h2)))
  ;<  fresh=[days=json hours=json at=@t]  bind:m
    =/  n  (fiber:fiber:nexus ,[json json @t])
    ?.  stale  (pure:n [(gj:orr w 'periods') (gj:orr w 'hourly') (gs:orr w 'forecast_at')])
    ;<  f=[status=@ud body=@t secs=@ud]  bind:n  (fetch-json [%'GET' fc.grid hdrs ~] ~s30 %nws)
    ;<  h=[status=@ud body=@t secs=@ud]  bind:n  (fetch-json [%'GET' hr.grid hdrs ~] ~m1 %nws)
    =/  dps=(list period:orr)
      ?.  =(200 status.f)  ?:(same (de-periods:orr (ga:orr w 'periods')) ~)
      (nws-periods:orr (fall (de:json:html body.f) ~))
    =/  hps=(list period:orr)
      ?.  =(200 status.h)  ?:(same (de-periods:orr (ga:orr w 'hourly')) ~)
      (scag 48 (skim (nws-periods:orr (fall (de:json:html body.h) ~)) |=(p=period:orr (gth end.p now))))
    =/  both-ok=?  &(=(200 status.f) =(200 status.h))
    (pure:n [a+(turn dps en-period:orr) a+(turn hps en-period:orr) ?:(both-ok (en-iso:orr now) ?:(same (gs:orr w 'forecast_at') ''))])
  ;<  a=[status=@ud body=@t secs=@ud]  bind:m
    (fetch-json [%'GET' (rap 3 nws.o '/alerts/active?point=' key ~) hdrs ~] ~s30 %nws)
  =/  alerts=json
    ?.  =(200 status.a)  ?:(same (gj:orr w 'alerts') [%a ~])
    a+(turn (nws-alerts:orr (fall (de:json:html body.a) ~)) en-alert:orr)
  %+  over:io  (rf 0 / %'weather.json')
  :-  [/ %json]
  %-  pairs:enjs:format
  :~  ['point' s+key]  ['api' s+nws.o]  ['forecast_url' s+fc.grid]  ['hourly_url' s+hr.grid]
      ['forecast_at' s+at.fresh]  ['periods' days.fresh]  ['hourly' hours.fresh]
      ['alerts' alerts]  ['alerts_at' s+(en-iso:orr now)]  ['note' s+'']
  ==
::  +parks-pass: the POTA parks within the owner's distance of their
::  point, each a place (version 76): weekly, or when the owner changes
::  the location or the distance; a park the ship holds already is left
::  as it is, so the owner's own facts on it stay
::
++  parks-pass
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  o-j=json  bind:m  (read-json (rf 0 / %'outdoors.json'))
  =/  o=outdoors:orr  (de-outdoors:orr o-j)
  ?.  &(pota.o !=('' location.o))  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ;<  last=json  bind:m  (read-json (rf 0 / %'parks-last.json'))
  =/  same=?  &(=(location.o (gs:orr last 'location')) =(`radius.o (gn:orr last 'radius_km')))
  ?:  &(same (lth now (add (fall (de-iso:orr (gs:orr last 'at')) *@da) ~d7)))  (pure:m ~)
  =/  record
    |=  [note=@t near=@ud added=@ud]
    %+  over:io  (rf 0 / %'parks-last.json')
    :-  [/ %json]
    %-  pairs:enjs:format
    :~  ['at' s+(en-iso:orr now)]  ['location' s+location.o]  ['radius_km' (numb:enjs:format radius.o)]
        ['near' (numb:enjs:format near)]  ['added' (numb:enjs:format added)]  ['note' s+note]
    ==
  ;<  pt=(unit [lat=@t lon=@t])  bind:m  weather-point
  ?~  pt  (record 'no point: no home with a geo and no position from the phone' 0 0)
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    (fetch-json [%'GET' (rap 3 pota-api.o '/locations/' location.o ~) ~[['accept' 'application/json']] ~] ~m1 %pota)
  ?.  =(200 status.got)  (record (cat 3 'the POTA service answered ' (crip (a-co:co status.got))) 0 0)
  =/  near  (parks-within:orr (pota-parks:orr (fall (de:json:html body.got) ~)) u.pt (mul radius.o 1.000))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  have=(set @t)  (silt (turn all |=(l=loaded:orr id.l)))
  =/  new=(list [p=pota-park:orr m=@ud])  (skip near |=([p=pota-park:orr *] (~(has in have) (park-id:orr ref.p))))
  =/  bodies=(list json)
    (turn new |=([p=pota-park:orr *] (pairs:enjs:format ~[['id' s+(park-id:orr ref.p)] ['name' s+name.p]])))
  =/  rows=(list json)
    %-  zing
    %+  turn  new
    |=  [p=pota-park:orr *]
    =/  id=@t  (park-id:orr ref.p)
    =/  src=[@t @t]  ['pota' ref.p]
    :~  (obs-row:orr id 'type' s+'POTA park' now ~ 100 src 'ship')
        (obs-row:orr id 'pota' s+ref.p now ~ 100 src 'ship')
        (obs-row:orr id 'geo' s+(rap 3 lat.p ',' lon.p ~) now ~ 100 src 'ship')
    ==
  ;<  *  bind:m  (file-ops-on (observe-ops:orr bodies rows) /parks)
  (record '' (lent near) (lent new))
::  +serve-rhythm: the owner's day as set, every field with its default
::  filled in (version 75)
::
::  +do-add-rule, +do-drop-rule, +do-set-pause: standing rules & pause mode
::
++  do-add-rule
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  got  (de-rule:orr (gj:orr jon 'rule') now)
  ?:  ?=(%| -.got)  (refuse 'add-rule' p.got)
  ;<  ok-sit=?  bind:m
    ?~  when-closed.p.got  (pure:(fiber:fiber:nexus ,?) &)
    ;<  schema=json  bind:(fiber:fiber:nexus ,?)  (read-json (rf 0 / %'schema.json'))
    ;<  all=(list loaded:orr)  bind:(fiber:fiber:nexus ,?)  (load-current 0 (multi-of:orr schema))
    =/  sl=(unit loaded:orr)  (loaded-of:orr all u.when-closed.p.got)
    ?~  sl  (pure:(fiber:fiber:nexus ,?) |)
    ?:  |(!=(%situation kind.body.u.sl) (is-closed:orr (fold:orr rows.u.sl (multi-of:orr schema) now)))
      (pure:(fiber:fiber:nexus ,?) |)
    (pure:(fiber:fiber:nexus ,?) &)
  ?.  ok-sit  (refuse 'add-rule' 'situation: must name an existing open situation')
  ;<  pol=json  bind:m  (read-json (rf 0 / %'policy.json'))
  =/  next=json  (add-rule:orr pol p.got)
  ;<  ~  bind:m  (over:io (rf 0 / %'policy.json') [[/ %json] next])
  ;<  ~  bind:m  (note 'add-rule' & id.p.got)
  (pure:m &)
++  do-drop-rule
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@ta  `@ta`(gs:orr jon 'id')
  ;<  pol=json  bind:m  (read-json (rf 0 / %'policy.json'))
  =/  next=json  (drop-rule:orr pol id)
  ?:  =(pol next)  (note-then-no 'drop-rule' 'no such rule')
  ;<  ~  bind:m  (over:io (rf 0 / %'policy.json') [[/ %json] next])
  ;<  ~  bind:m  (note 'drop-rule' & id)
  (pure:m &)
++  do-set-pause
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  cur=json  bind:m  (read-json (rf 0 / %'rhythm.json'))
  =/  p=?  ?=([%b %.y] (gj:orr jon 'paused'))
  =/  pu=@t  (gs:orr jon 'paused_until')
  =/  next=json  (set-key:orr (set-key:orr ?:(?=([%o *] cur) cur [%o ~]) 'paused' b+p) 'paused_until' ?:(=('' pu) ~ s+pu))
  ;<  ~  bind:m  (over:io (rf 0 / %'rhythm.json') [[/ %json] next])
  ;<  ~  bind:m  (note 'set-pause' & ?:(p 'paused' ?:(=('' pu) 'resumed' pu)))
  (pure:m &)
++  serve-rules
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  pol=json  bind:m  (read-json (rf 1 / %'policy.json'))
  (send-json eyre-id 200 a+(turn (rules-of:orr pol) en-rule:orr))
++  serve-add-rule
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  got  (de-rule:orr jon now)
  ?:  ?=(%| -.got)  (send-err eyre-id 400 p.got)
  ;<  ok-sit=?  bind:m
    ?~  when-closed.p.got  (pure:(fiber:fiber:nexus ,?) &)
    ;<  schema=json  bind:(fiber:fiber:nexus ,?)  (read-json (rf 1 / %'schema.json'))
    ;<  all=(list loaded:orr)  bind:(fiber:fiber:nexus ,?)  (load-current 1 (multi-of:orr schema))
    =/  sl=(unit loaded:orr)  (loaded-of:orr all u.when-closed.p.got)
    ?~  sl  (pure:(fiber:fiber:nexus ,?) |)
    ?:  |(!=(%situation kind.body.u.sl) (is-closed:orr (fold:orr rows.u.sl (multi-of:orr schema) now)))
      (pure:(fiber:fiber:nexus ,?) |)
    (pure:(fiber:fiber:nexus ,?) &)
  ?.  ok-sit  (send-err eyre-id 400 'situation: must name an existing open situation')
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'add-rule'] ['rule' (en-rule:orr p.got)]])
  (send-json eyre-id 200 (en-rule:orr p.got))
++  serve-drop-rule
  |=  [eyre-id=@ta id=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  pol=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ?:  =(pol (drop-rule:orr pol id))  (send-err eyre-id 404 (cat 3 'no rule ' id))
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'drop-rule'] ['id' s+id]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id] ['ok' b+&]]))
++  serve-pause
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'expected an object')
  ;<  now=@da  bind:m  get-time:io
  =/  uj=json  (gj:orr jon 'until')
  =/  hj=json  (gj:orr jon 'hours')
  =/  has-u=?  &((has-key:orr jon 'until') ?=(^ uj) !=([%s ''] uj))
  =/  has-h=?  &((has-key:orr jon 'hours') ?=(^ hj))
  =/  res=(each [p=? pu=@t] @t)
    ?:  has-u
      ?.  ?=([%s *] uj)  [%| 'until: expected an ISO 8601 UTC time']
      =/  us=@t  (trim-cord:orr p.uj)
      ?~  (de-iso:orr us)  [%| 'until: expected an ISO 8601 UTC time']
      [%& | us]
    ?:  has-h
      =/  hrs=(unit @ud)  (gn:orr jon 'hours')
      ?~  hrs  [%| 'hours: expected a positive integer']
      ?:  =(0 u.hrs)  [%| 'hours: expected a positive integer']
      [%& | (en-iso:orr (add now (mul ~h1 (min 720 u.hrs))))]
    [%& ?=([%b %.y] (gj:orr jon 'paused')) '']
  ?:  ?=(%| -.res)  (send-err eyre-id 400 p.res)
  =/  op=json  (pairs:enjs:format ~[['op' s+'set-pause'] ['paused' b+p.p.res] ['paused_until' s+pu.p.res]])
  %^  write-then  eyre-id  op
  (send-json eyre-id 200 (pairs:enjs:format ~[['paused' b+p.p.res] ['paused_until' ?:(=('' pu.p.res) ~ s+pu.p.res)] ['ok' b+&]]))
++  do-put-template
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@ta  `@ta`(gs:orr jon 'id')
  =/  v  (validate-template:orr (gj:orr jon 'template'))
  ?:  ?=(%| -.v)  (refuse 'put-template' p.v)
  ;<  cur=json  bind:m  (read-json (rf 0 / %'templates.json'))
  =/  next=json  (set-key:orr ?:(?=([%o *] cur) cur [%o ~]) id p.v)
  ;<  ~  bind:m  (over:io (rf 0 / %'templates.json') [[/ %json] next])
  ;<  ~  bind:m  (note 'put-template' & id)
  (pure:m &)
++  do-drop-template
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@ta  `@ta`(gs:orr jon 'id')
  ;<  cur=json  bind:m  (read-json (rf 0 / %'templates.json'))
  ?.  &(?=([%o *] cur) (~(has by p.cur) id))  (note-then-no 'drop-template' 'no such template')
  ;<  ~  bind:m  (over:io (rf 0 / %'templates.json') [[/ %json] (del-key:orr cur id)])
  ;<  ~  bind:m  (note 'drop-template' & id)
  (pure:m &)
++  serve-put-template
  |=  [eyre-id=@ta id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?:  |(=('' id) !((sane %ta) id))  (send-err eyre-id 400 'id: bad template id')
  =/  v  (validate-template:orr jon)
  ?:  ?=(%| -.v)  (send-err eyre-id 400 p.v)
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'put-template'] ['id' s+id] ['template' p.v]])
  (send-json eyre-id 200 (set-key:orr p.v 'id' s+id))
++  serve-drop-template
  |=  [eyre-id=@ta id=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cur=json  bind:m  (read-json (rf 1 / %'templates.json'))
  ?.  &(?=([%o *] cur) (~(has by p.cur) id))  (send-err eyre-id 404 (cat 3 'no template ' id))
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'drop-template'] ['id' s+id]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id] ['ok' b+&]]))
++  serve-apply-template
  |=  [eyre-id=@ta id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cur=json  bind:m  (read-json (rf 1 / %'templates.json'))
  =/  tmpl=json  (gj:orr cur id)
  ?.  ?=([%o *] tmpl)  (send-err eyre-id 404 (cat 3 'no template ' id))
  ;<  now=@da  bind:m  get-time:io
  =/  plan  (apply-template-ops:orr tmpl jon now)
  ?:  ?=(%| -.plan)  (send-err eyre-id 400 p.plan)
  =/  pk  (parse-bid:orr id.p.plan)
  ?~  pk  (send-err eyre-id 400 'bad situation id')
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body))
  ?:  ex  (send-err eyre-id 409 (cat 3 'situation already exists: ' id.p.plan))
  =/  obs-op=json
    (pairs:enjs:format ~[['op' s+'observe'] ['bodies' a+~[body.p.plan]] ['observations' a+obs.p.plan]])
  ;<  err1=(unit tang)  bind:m  (poke-writer 1 obs-op)
  ?^  err1  (send-err eyre-id 500 'the writer refused the body')
  ;<  err2=(unit tang)  bind:m
    ?~  acts.p.plan  (pure:(fiber:fiber:nexus ,(unit tang)) ~)
    (poke-writer 1 (pairs:enjs:format ~[['op' s+'acts'] ['actions' a+acts.p.plan]]))
  ?^  err2  (send-err eyre-id 500 'the writer refused the actions')
  ;<  ~  bind:m  (writer-sync 1)
  %^  send-json  eyre-id  200
  (pairs:enjs:format ~[['id' s+id.p.plan] ['steps' (numb:enjs:format (lent acts.p.plan))] ['ok' b+&]])
++  serve-rhythm
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  doc=json  bind:m  (read-json (rf 1 / %'rhythm.json'))
  (send-json eyre-id 200 (en-rhythm-doc:orr doc))
::  +review-send: the week's review (version 74), unless one went today
::  already (the owner's wake sends another): the last seven days' work
::  and health as the computer and the phone reported them, how many of
::  the last fourteen days the phone has reported (the baseline), the
::  time with each child, the owner's trips in the week ahead, kept in
::  review-last.json and by day for the journal. It is read there, and
::  neither mailed nor pushed (version 130)
::
++  review-send
  |=  [day=@t forced=?]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  last=json  bind:m  (read-json (rf 0 / %'review-last.json'))
  ?:  &(!forced =(day (gs:orr last 'day')))  (pure:m ~)
  ::  off unless the owner turned it on, as the brief is (version 138)
  ;<  rhythm-j=json  bind:m  (read-json (rf 0 / %'rhythm.json'))
  ;<  now-r=@da  bind:m  get-time:io
  ?:  &(!forced |(!week:(de-rhythm:orr rhythm-j) (is-paused:orr rhythm-j now-r)))  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ::  tz is home (the week's events); local is where the phone is, which
  ::  the habits and baseline follow (version NN). Equal at home
  ;<  tz=@t  bind:m  owner-tz
  ;<  local=@t  bind:m  local-tz
  ;<  our=@p  bind:m  get-our:io
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  =/  multi=(set @t)  (multi-of:orr schema)
  ;<  health-j=json  bind:m  (read-json (rf 0 / %'health.json'))
  ;<  work-j=json  bind:m  (read-json (rf 0 / %'work.json'))
  ;<  drives-j=json  bind:m  (read-json (rf 0 / %'drives.json'))
  ::  the seven days ending today, oldest first
  =/  midnight=@da  (fall (day-da:orr day) now)
  =/  week=(list @t)  (flop (turn (gulf 0 6) |=(n=@ud (end [3 10] (en-iso:orr (sub midnight (mul n ~d1)))))))
  =/  work
    %+  turn  week
    |=  d=@t
    ^-  [day=@t mins=@ud last=(unit @da)]
    =/  doc=json  (gj:orr work-j d)
    =/  ends=(list @da)  (turn (spans:orr (ga:orr doc 'blocks')) |=([s=@da e=@da *] e))
    [d (fall (gn:orr doc 'active_minutes') 0) ?:(=(~ ends) ~ `(roll ends max))]
  =/  health
    %+  turn  week
    |=  d=@t
    ^-  [day=@t steps=(unit @ud) active=(unit @ud) workouts=@ud night=(unit [start=@da end=@da])]
    =/  doc=json  (gj:orr health-j d)
    [d (gn:orr doc 'steps') (gn:orr doc 'active_minutes') (lent (ga:orr doc 'workouts')) (night-of:orr (spans:orr (ga:orr doc 'sleep')))]
  ::  the baseline: of the last fourteen days, those the phone reported in full
  =/  seen=@ud
    %+  roll  (gulf 1 14)
    |=  [n=@ud c=@ud]
    =/  doc=json  (gj:orr health-j (end [3 10] (en-iso:orr (sub midnight (mul n ~d1)))))
    ?:  |(=(~ doc) =([%b &] (gj:orr doc 'partial')))  c
    +(c)
  =/  kids  (children:orr all multi now young:(de-rhythm:orr rhythm-j))
  =/  kidset=(set @t)  (silt (turn kids |=([id=@t *] id)))
  =/  drives=(list [at=@da kids=(list @t)])
    %+  murn  (ga:orr drives-j 'drives')
    |=  j=json
    =/  at=(unit @da)  (de-iso:orr (gs:orr j 'at'))
    ?~(at ~ `[u.at (strings:orr (ga:orr j 'kids'))])
  =/  times  (kid-times:orr all multi now (sub now ~d7) now kidset)
  =/  tally  (kid-tally:orr kids drives ones.times shared.times (sub now ~d7) now)
  =/  behind=(unit @t)  (kid-behind:orr tally)
  =/  ahead=(list @t)  (week-ahead:orr (appointments-ahead:orr all multi now ~d7) tz)
  ::  habits this week, and the targets: the owner's, or a notch above
  ::  the baseline proposed once, when it is in (version 75)
  =/  hs=(list habit:orr)  (habits:orr all multi now local)
  =/  me=(unit loaded:orr)  (loaded-of:orr all 'person/me')
  =/  mine
    |=  a=@t
    ^-  @t
    ?~  me  ''
    =/  r=(list row:orr)  (fall (~(get by (fold:orr rows.u.me multi now)) a) ~)
    ?~(r '' (ref-or-text:orr value.obs.i.r))
  =/  set-targets=?  |(!=('' (mine 'steps-target')) !=('' (mine 'sleep-target')) !=('' (mine 'bedtime-target')))
  =/  base  (baseline:orr health-j day local)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  proposed-before=?
    %+  lien  acts
    |=([* a=action:orr] &(=(%fact kind.a) =('steps-target' (gs:orr payload.a 'attr'))))
  =/  propose=(list json)
    ?:  |(set-targets proposed-before ?=(~ base))  ~
    =/  t  (targets-of:orr u.base)
    =/  fact
      |=  [attr=@t value=json title=@t]
      ^-  json
      %-  pairs:enjs:format
      :~  ['kind' s+'fact']
          ['title' s+title]
          ['about' a+~[s+'person/me']]
          ['payload' (pairs:enjs:format ~[['subject' s+'person/me'] ['attr' s+attr] ['value' value]])]
      ==
    :~  (fact 'steps-target' (numb:enjs:format steps.t) (rap 3 'Aim for ' (crip (a-co:co steps.t)) ' steps a day (your normal is ' (crip (a-co:co steps.u.base)) ')' ~))
        (fact 'sleep-target' (numb:enjs:format sleep.t) (rap 3 'Aim for ' (hours:orr sleep.t) ' of sleep (your normal is ' (hours:orr sleep.u.base) ')' ~))
        (fact 'bedtime-target' s+bed.t (rap 3 'Aim to be in bed by ' bed.t ~))
    ==
  ;<  *  bind:m
    %+  file-ops-on
      (turn propose |=(a=json (pairs:enjs:format ~[['op' s+'act'] ['action' (fill-act-as:orr a now 'ship')]])))
    /review
  =/  extra=(list [head=@t lines=(list @t)])
    :~  :-  'Habits'
        (turn hs |=(h=habit:orr (rap 3 name.h ': ' (crip (a-co:co done.h)) ' of ' (crip (a-co:co per-week.h)) ' this week' ~)))
        :-  'Targets'
        ?:  set-targets
          %+  murn
            ^-  (list [@t @t])
            ~[['steps a day' (mine 'steps-target')] ['minutes of sleep' (mine 'sleep-target')] ['in bed by' (mine 'bedtime-target')]]
          |=([what=@t v=@t] ?:(=('' v) ~ `(rap 3 what ': ' v ~)))
        ?~  propose  ~
        ~['Your baseline is in: three targets a notch above it wait on you, on the page or in tomorrow\'s brief.']
    ==
  =/  text=@t  (review-render:orr day tz work health seen tally behind ahead extra)
  ::  the week in a line, kept with the text
  =/  total=@ud  (roll work |=([w=[day=@t mins=@ud last=(unit @da)] n=@ud] (add n mins.w)))
  =/  outs=@ud  (roll health |=([h=[day=@t steps=(unit @ud) active=(unit @ud) workouts=@ud night=(unit [start=@da end=@da])] n=@ud] (add n workouts.h)))
  =/  line=@t
    %+  join-cords:orr  ', '
    %+  skip
      ^-  (list @t)
      :~  ?:(=(0 total) '' (cat 3 (hours:orr total) ' of work'))
          (rap 3 (crip (a-co:co outs)) ' workout' ?:(=(1 outs) '' 's') ~)
          ?~(behind '' (cat 3 u.behind ' is most behind'))
      ==
    |=(t=@t =('' t))
  =/  rec=json
    %-  pairs:enjs:format
    :~  ['day' s+day]
        ['at' s+(en-iso:orr now)]
        ::  never mailed or pushed since version 130; kept for the readers
        ['sent' b+|]
        ['text' s+text]
        ['line' s+line]
        ['notes' a+~]
    ==
  ::  each Sunday's review is kept as well, for a journal (version 116)
  ;<  ~  bind:m  (put-json (rf 0 /reviews `@ta`day) rec)
  (over:io (rf 0 / %'review-last.json') [[/ %json] rec])
::  +calendar-cache: the calendar's order index, ~ without the desk or
::  the road
::
++  calendar-cache
  |=  base=(unit path)
  =/  m  (fiber:fiber:nexus ,(unit cal-cache:orr))
  ^-  form:m
  ?~  base  (pure:m ~)
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io [%& %& u.base %'order.calendar-cache'] ~)
  ?.  ?=([~ %file *] vw)  (pure:m ~)
  (pure:m (mole |.(;;(cal-cache:orr (sang-noun:tarball sang.u.vw)))))
::  +apply-moves: each move on its action, through the writer: the
::  status steps; a new due or subject on an action still open
::  dismisses it and proposes it again as changed, then moves the new
::  one to the wanted status (approved when none was said, unless the
::  old one was only proposed)
::
++  apply-moves
  |=  [moves=(list move:orr) acts=(list [id=@ta a=action:orr]) now=@da road=path by=@t]
  =/  m  (fiber:fiber:nexus ,(list @t))
  ^-  form:m
  =|  said=(list @t)
  |-
  ?~  moves  (pure:m (flop said))
  =/  mv=move:orr  i.moves
  =/  cur=(unit action:orr)  (act-by:orr acts id.mv)
  ?~  cur  $(moves t.moves)
  ?.  ?=(?(%proposed %approved %claimed) status.u.cur)
    $(moves t.moves, said [(rap 3 tag.mv ': already ' status.u.cur ~) said])
  =/  closing=?  ?=(?(%dismissed %done) status.mv)
  ?:  |(closing &(?=(~ due.mv) ?=(~ about.mv)))
    =/  steps=(list @t)  (brief-steps:orr status.u.cur status.mv)
    ;<  *  bind:m
      (file-ops-on (turn steps |=(st=@t (set-action-op:orr id.mv st reason.mv by))) road)
    $(moves t.moves, said [(rap 3 tag.mv ': ' ?~(steps 'unchanged' (rear steps)) ~) said])
  ::  changed: the old one dismissed, a new one proposed as changed
  =/  fresh=json
    %-  pairs:enjs:format
    :~  ['kind' s+kind.u.cur]
        ['title' s+title.u.cur]
        ['payload' payload.u.cur]
        ['about' a+(turn ?~(about.mv ~(tap in about.u.cur) about.mv) |=(b=@t `json`s+b))]
        ['due' ?~(due.mv ?~(due.u.cur ~ s+(en-iso:orr u.due.u.cur)) s+(en-iso:orr u.due.mv))]
    ==
  ;<  *  bind:m  (file-ops-on ~[(set-action-op:orr id.mv 'dismissed' 'replaced from the brief' by)] road)
  ;<  *  bind:m
    (file-ops-on ~[(pairs:enjs:format ~[['op' s+'act'] ['action' (fill-act-as:orr fresh now by)]])] road)
  ;<  after=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  made=(unit @ta)  (replacement:orr after id.mv title.u.cur now)
  ?~  made  $(moves t.moves, said [(rap 3 tag.mv ': the changed action was not filed' ~) said])
  =/  want=@t  ?:(!=('' status.mv) status.mv ?:(=(%proposed status.u.cur) '' 'approved'))
  =/  steps=(list @t)  (brief-steps:orr 'proposed' want)
  ;<  *  bind:m
    (file-ops-on (turn steps |=(st=@t (set-action-op:orr u.made st reason.mv by))) road)
  $(moves t.moves, said [(rap 3 tag.mv ': changed, now ' u.made ~) said])
::  +send-dm: an approved message as a Tlon DM, poked at the %chat
::  agent through the kernel's gall road (the kernel checks the noun
::  with its own marc for chat-dm-action-2, so the noun is the agent's
::  own shape: a ship, an id of the author and now, and an add of an
::  essay whose story is one inline verse per paragraph). ~ when the
::  agent acked; the reason when the road is refused, the agent
::  nacked, or nothing answered in thirty seconds.
::
++  send-dm
  |=  [to=@p text=@t]
  =/  m  (fiber:fiber:nexus ,(unit @t))
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  our=@p  bind:m  get-our:io
  =/  action=*  [to [[our now] [%add (essay-of text our now) ~]]]
  (gall-poke-wait our %chat %chat-dm-action-2 action)
::  +send-post: a post in a group channel, the nest chat/~host/name,
::  through the %channels agent (channel-action-2, a-channels: the
::  nest, then a post's add of an essay); the kernel's typed marc for
::  it is beside the DM's
::
++  send-post
  |=  [nest=@t text=@t]
  =/  m  (fiber:fiber:nexus ,(unit @t))
  ^-  form:m
  =/  parts=(list @t)  (turn (split-char:orr '/' (trip nest)) crip)
  ?.  ?=([@ @ @ ~] parts)  (pure:m `(cat 3 'not a channel: ' nest))
  =/  kind=@tas  (fall ((soft @tas) i.parts) %chat)
  =/  host=(unit @p)  (slaw %p i.t.parts)
  =/  name=(unit @tas)  ((soft @tas) i.t.t.parts)
  ?:  |(?=(~ host) ?=(~ name) !?=(?(%chat %diary %heap) kind))  (pure:m `(cat 3 'not a channel: ' nest))
  ;<  now=@da  bind:m  get-time:io
  ;<  our=@p  bind:m  get-our:io
  =/  action=*  [%channel [kind u.host u.name] [%post [%add (essay-of text our now)]]]
  (gall-poke-wait our %channels %channel-action-2 action)
++  essay-of  essay-of:orr
::  +trunk-notice: the same push to the owner's phones through %trunk
::  (version 79), which reaches Talon on an iPhone and on an Android
::  with no UnifiedPush endpoint on grubbery, where grubbery's web push
::  does not; the web push still goes, for browsers, and the same tag
::  lets a phone that gets both show one. Only when %trunk answers wire
::  12 or later; under 4 KiB, cut; a nack or silence is no notice. Named
::  as orrery on wire 14. A kernel with no trunk-action mark answers the
::  poke with a nack, so the mark is not looked for first: reading the
::  kernel's /code/mar is outside orrery's ask, and the refused read
::  sent no notice on any ship (version 150)
::
++  trunk-notice
  |=  [tag=@t title=@t body=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  live=(unit ?)  bind:m  (scry-loob /gu/trunk/$)
  ?.  =(`& live)  (pure:m ~)
  ;<  v=(each json @t)  bind:m  (scry-json /gx/trunk/version/json)
  =/  wire=@ud  ?:(?=(%& -.v) (fall (gn:orr p.v 'wire') 0) 0)
  ?.  (gte wire 12)  (pure:m ~)
  ;<  our=@p  bind:m  get-our:io
  =/  [t=@t h=@t b=@t]  [(end [3 200] tag) (end [3 400] title) (end [3 3.000] body)]
  ::  wire 14 names the sender (version 81): grubbery's apps all poke
  ::  from %grubbery, and unnamed they share one switch, one five-second
  ::  batch and one hourly cap with the calendar. A kernel whose mark
  ::  types only the unnamed notice nacks the named one: then unnamed
  ;<  err=(unit @t)  bind:m
    ?.  (gte wire 14)  (pure:(fiber:fiber:nexus ,(unit @t)) `'wire under 14')
    (gall-poke-wait our %trunk %trunk-action [%push-notice-as 'orrery' t h b ~])
  ?~  err  (pure:m ~)
  ;<  *  bind:m  (gall-poke-wait our %trunk %trunk-action [%push-notice t h b ~])
  (pure:m ~)
::  +gall-poke-wait: a poke at a local agent through the kernel's gall
::  road, waited for: ~ on the agent's ack; the reason on a veto, a
::  nack, or thirty seconds of silence
::
++  gall-poke-wait
  |=  [our=@p agent=@tas mark=@tas noun=*]
  =/  m  (fiber:fiber:nexus ,(unit @t))
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  w=wire  bind:m  (nonce:io /dm)
  ;<  tw=wire  bind:m  (nonce:io /dm-timer)
  ;<  ~  bind:m
    %-  send-dart:io
    [%node w &+&+[/sys/gall %'main.sig'] %poke [[/ %gall-poke] [[our agent] [mark noun]]]]
  ;<  ~  bind:m  (set-timer:io tw (add now ~s30))
  ;<  err=(unit @t)  bind:m
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %veto %node * * *]
      ?.(=(w wire.dart.u.in) [%skip ~] [%done `'the /sys/gall/ road is refused'])
        [~ %pack * *]
      ?.  =(w wire.u.in)  [%skip ~]
      ?~(err.u.in [%wait ~] [%done `(tang-head u.err.u.in)])
        [~ %poke * *]
      ?:  =([/ %timer-wake] p.sage.u.in)
        ?.(=(tw !<(path q.sage.u.in)) [%skip ~] [%done `(cat 3 'no answer from the agent %' agent)])
      ?.  =([/ %poke-ack] p.sage.u.in)  [%skip ~]
      =/  [aw=wire e=(unit tang)]  !<([wire (unit tang)] q.sage.u.in)
      ?.  =(w aw)  [%skip ~]
      [%done ?~(e ~ `(tang-head u.e))]
    ==
  ;<  ~  bind:m  (cancel-timer:io tw)
  (pure:m err)
::  ==  the telegram reader (version 29): the bot's pipeline on the ship
::
::  +tg-drain: every update in the inbox, in order, each handled then
::  culled, so a crash mid-way leaves the rest for the next wake; then
::  the inbox again, since an update that arrived while these were
::  handled woke nothing the settle did not take. An update the model
::  could not read stops the drain: it is neither recorded nor culled,
::  and a retry timer wakes the reader in five minutes (the owner's
::  wake route sooner).
::
++  tg-drain
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 /telegram-inbox) ~)
  ?.  ?=([%ball *] vw)  (pure:m ~)
  ?~  fil.ball.vw  (pure:m ~)
  =/  names=(list @ta)
    %+  sort  (skip (turn ~(tap by contents.u.fil.ball.vw) head) |=(n=@ta =(%rev n)))
    aor
  ?~  names  (pure:m ~)
  ;<  culled=?  bind:m  (tg-drain-each names)
  ::  a file the cull left is not read again until the next wake
  ?.(culled (pure:m ~) tg-drain)
::  +tg-drain-each: the named updates, sifted first, then read as one
::  run per chat in arrival order, so a chat's new messages reach the
::  analyst together and a message further down that settles an earlier
::  one is seen before anything is proposed. Whether every update was
::  culled. A run the model was down for sets the retry timer (a pending
::  one cancelled first, so wakes do not stack) and ends the drain.
::
++  tg-drain-each
  |=  names=(list @ta)
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  cfg-j=json  bind:m  (read-json (rf 0 / %'telegram.json'))
  =/  cfg=tg-config:orr  (de-tg-config:orr cfg-j)
  ;<  [runs=(list tg-run) culled=?]  bind:m  (tg-sift cfg names)
  |-
  ?~  runs  (pure:m culled)
  ;<  down=?  bind:m  (tg-run-read cfg i.runs)
  ?:  down
    ;<  now=@da  bind:m  get-time:io
    ;<  ~  bind:m  (cancel-timer:io /retry)
    ;<  ~  bind:m  (set-timer:io /retry (add now ~m5))
    (pure:m |)
  ;<  ~  bind:m  tg-yield
  ;<  c=?  bind:m  (tg-cull (turn items.i.runs |=([name=@ta *] name)))
  $(runs t.runs, culled &(culled c))
+$  tg-item  tg-item:orr
+$  tg-run  tg-run:orr
::  +tg-sift: the filters on each update: not a message, a chat not in
::  chats, a sender not in people, a business connection of a stranger,
::  no text. Each of those is recorded as ignored and culled now; the
::  rest are gathered into runs, one per chat, in arrival order.
::
++  tg-sift
  |=  [cfg=tg-config:orr names=(list @ta)]
  =/  m  (fiber:fiber:nexus ,[runs=(list tg-run) culled=?])
  ^-  form:m
  =|  runs=(list tg-run)
  =/  culled=?  &
  |-
  ?~  names  (pure:m [(flop (turn runs |=(r=tg-run r(items (flop items.r))))) culled])
  ;<  update=json  bind:m  (read-json (rf 0 /telegram-inbox i.names))
  ;<  now=@da  bind:m  get-time:io
  =/  uid=@ud  (fall (gn:orr update 'update_id') 0)
  =/  mu=(unit tg-msg:orr)  (tg-message:orr update)
  ;<  why=(each (unit [chat=@t from=@t note=@t]) @t)  bind:m
    =/  n  (fiber:fiber:nexus ,(each (unit [chat=@t from=@t note=@t]) @t))
    =/  early=(unit [chat=@t from=@t note=@t])  (tg-why:orr cfg mu)
    ?^  early  (pure:n [%& early])
    =/  msg=tg-msg:orr  (need mu)
    ;<  st=(each ? @t)  bind:n  (tg-stranger cfg business.msg)
    ?:  ?=(%| -.st)  (pure:n [%| p.st])
    ?:  p.st  (pure:n [%& `[chat.msg from.msg 'business connection of an account not in people']])
    ?:  =('' text.msg)  (pure:n [%& `[chat.msg from.msg 'no text']])
    (pure:n [%& ~])
  ::  transient Telegram API error checking business connection: leave in inbox for retry
  ?:  ?=(%| -.why)
    $(names t.names)
  ?^  p.why
    ;<  last=json  bind:m  (read-json (rf 0 / %'telegram-last.json'))
    ;<  ~  bind:m  (tg-record last now uid chat.u.p.why from.u.p.why 'ignored' ~[note.u.p.why] 0 token.cfg)
    =/  one=(list [msg=tg-msg:orr who=@t])  ?~(mu ~ ~[[u.mu '']])
    ;<  ~  bind:m  (verdict-add telegram-kind:orr now ~[(verdict-entry:orr now telegram-kind:orr one 'ignored' ~[note.u.p.why] 0)])
    ;<  ~  bind:m  tg-yield
    ;<  c=?  bind:m  (tg-cull ~[i.names])
    $(names t.names, culled &(culled c))
  =/  msg=tg-msg:orr  (need mu)
  =/  who=@t  (fall (~(get by people.cfg) from.msg) '')
  =/  item=tg-item  [i.names uid msg who]
  =/  hit=(unit tg-run)  (find-run runs chat.msg)
  =.  runs
    ?~  hit  [[chat.msg ~[item]] runs]
    (turn runs |=(r=tg-run ?:(=(chat.r chat.msg) r(items [item items.r]) r)))
  $(names t.names)
++  find-run  find-run:orr
::  +tg-cull: the named inbox files, culled; whether every cull took
::
++  tg-cull
  |=  names=(list @ta)
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  ok=?  &
  |-
  ?~  names  (pure:m ok)
  ;<  err=(unit tang)  bind:m  (cull-soft:io (rf 0 /telegram-inbox i.names))
  $(names t.names, ok &(ok ?=(~ err)))
::  +tg-run-read: one chat's run through the model, the filing, the
::  window and the record. The daily cap holds the whole run as one:
::  held messages are recorded and dropped, as the bot dropped them.
::  Yields whether the run is kept for a retry: the model was down, so
::  nothing was filed and nothing recorded.
::
++  tg-run-read
  |=  [cfg=tg-config:orr run=tg-run]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ?~  items.run  (pure:m |)
  ;<  now=@da  bind:m  get-time:io
  ;<  last=json  bind:m  (read-json (rf 0 / %'telegram-last.json'))
  =/  tail=tg-item  (rear items.run)
  =/  today=@ud  (day-count:orr last 'read_today' now)
  ?:  (gte today max-daily.cfg)
    ;<  ~  bind:m  (tg-record last now uid.tail chat.run from.msg.tail 'held' ~['today\'s messages are spent'] 0 token.cfg)
    =/  held=(list [msg=tg-msg:orr who=@t])  (turn `(list tg-item)`items.run |=(i=tg-item [msg.i who.i]))
    ;<  ~  bind:m  (verdict-add telegram-kind:orr now ~[(verdict-entry:orr now telegram-kind:orr held 'held' ~['today\'s messages are spent'] 0)])
    (pure:m |)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  [read=? down=? facts=tg-facts:orr]  bind:m
    (tg-read cfg (turn `(list tg-item)`items.run |=(i=tg-item [msg.i who.i])) now telegram-kind:orr schema all)
  ::  kept for the retry, and said so: the record's update_id stays, a
  ::  down key names the update, the moment and the model's answer, so
  ::  a model the ship cannot reach reads off the card instead of
  ::  looking like a reader that never ran (ricsul, 2026-09-21)
  ?:  down
    ;<  ~  bind:m  (tg-record-down now uid.tail notes.facts)
    (pure:m &)
  ;<  ~  bind:m  (tg-file facts now telegram-kind:orr)
  ;<  recent=json  bind:m  (read-json (rf 0 / %'telegram-recent.json'))
  ::  a chat taken out of the settings loses its window
  =/  window=json
    =/  r=json
      %+  roll  `(list tg-item)`items.run
      |=([i=tg-item acc=_recent] (tg-remember:orr acc msg.i who.i now telegram-kind:orr))
    ?.  ?=([%o *] r)  r
    [%o (~(gas by *(map @t json)) (skim ~(tap by p.r) |=([k=@t *] (~(has in chats.cfg) k))))]
  ;<  ~  bind:m  (over:io (rf 0 / %'telegram-recent.json') [[/ %json] window])
  =/  outcome=@t  ?:(&(=(~ obs.facts) =(~ bodies.facts) =(~ acts.facts)) 'nothing' 'facts')
  ;<  ~  bind:m  (tg-record last now uid.tail chat.run from.msg.tail outcome notes.facts ?:(read (lent `(list tg-item)`items.run) 0) token.cfg)
  (pure:m |)
::  +tg-yield: the next event. The webhook's request fiber is answered
::  after its rev write is acked, and a cull in the event of that write
::  held the ack until another event came along (wex, 2026-09-20: an
::  update with no model call answered only when the next request hit
::  the ship), so the cull waits for a timer that fires at once. News
::  taken meanwhile is nothing lost: +tg-drain lists the inbox again.
::
++  tg-yield
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (set-timer:io /yield now)
  |-
  ;<  in=gen-in  bind:m  (take-gen-in /tg)
  ?:  ?=([%wake [%yield ~]] in)  (pure:m ~)
  $
::  +tg-read: the gate, the analyst, validation, grounding, the status
::  check and the escalate question, with the window as context. A
::  decider that cannot answer reads the message, escalates nothing and
::  keeps every status, each said in the notes. The flag says whether
::  the analyst was asked (the request sent, whatever it answered): a
::  question, a missing key and a gate refusal ask nothing. The down
::  flag says the analyst could not answer (unreachable or timed out,
::  401 to 404, 408, 429, 5xx, the bot's own list), so the update is
::  worth asking about again.
::
++  tg-read
  |=  [cfg=tg-config:orr run=(list [msg=tg-msg:orr who=@t]) now=@da kind=reader-kind:orr schema=json all=(list loaded:orr)]
  (tg-read-as cfg run now kind schema all [& 'owner' ~] ~)
::  +tg-read-as: +tg-read for a reader seeing as act: a key's text is
::  read against what the key may see, its view of the bodies (the
::  caller's all) and of the corrections, so nothing beyond its scope
::  can be copied into what it files (security audit)
::
++  tg-read-as
  |=  [cfg=tg-config:orr run=(list [msg=tg-msg:orr who=@t]) now=@da kind=reader-kind:orr schema=json all=(list loaded:orr) act=actor hide=(set @t)]
  =/  m  (fiber:fiber:nexus ,[read=? down=? facts=tg-facts:orr])
  ^-  form:m
  ;<  got=[read=? down=? facts=tg-facts:orr]  bind:m  (tg-read-run cfg run now kind schema all act hide)
  =/  n=@ud  :(add (lent obs.facts.got) (lent bodies.facts.got) (lent acts.facts.got))
  =/  outcome=@t  ?:(down.got 'down' ?.(read.got 'not read' ?:(=(0 n) 'nothing' 'facts')))
  ;<  ~  bind:m  (verdict-add kind now ~[(verdict-entry:orr now kind run outcome notes.facts.got n)])
  (pure:m got)
::  +tg-read-run: +tg-read's work, every way out of it kept by +tg-read
::  in the reader's history
::
++  tg-read-run
  |=  [cfg=tg-config:orr run=(list [msg=tg-msg:orr who=@t]) now=@da kind=reader-kind:orr schema=json all=(list loaded:orr) act=actor hide=(set @t)]
  =/  m  (fiber:fiber:nexus ,[read=? down=? facts=tg-facts:orr])
  ^-  form:m
  ::  an empty text is left out of the run; a run of nothing else is not
  ::  read. The run is one conversation's new messages, oldest first,
  ::  read together so a message further down that resolves an earlier
  ::  one is seen before anything is proposed from the earlier one alone.
  =/  fresh=(list [msg=tg-msg:orr who=@t])  (run-fresh:orr run kind)
  ?~  fresh  (pure:m [| | ~ ~ ~ ~['nothing to read'] ~])
  ;<  gen-j=json  bind:m  (gen-doc 0)
  =/  gen=config:orr  (de-config:orr gen-j)
  ::  no key is a model that cannot be reached: the run waits, as for
  ::  one that is down, rather than being taken as read
  ;<  ready=?  bind:m  (model-ready 0 gen)
  ?.  ready
    (pure:m [| & ~ ~ ~ ~['no model configured: enable Reins or set api_key on the generator'] ~])
  ;<  recent=json  bind:m  (read-json (rf 0 / recent.kind))
  ;<  cs-j=json  bind:m  (read-json (rf 0 / %'corrections.json'))
  ;<  own-acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  ;<  rules=(list @t)  bind:m  lattice-rules
  =/  ctx=reader-ctx:orr  (reader-context:orr all (with-rules:orr schema rules) now)
  ::  what the owner struck, and this reader's proposals they dismissed
  =.  lessons.ctx  (lesson-lines:orr (corrections-for:orr act (de-corrections:orr cs-j) hide) own-acts by.kind)
  ::  the open actions the conversation may close ("done", "fixed",
  ::  "never mind"); a handed-in page closes nothing
  =/  tags=(list [tag=@t id=@ta])  ?:(=('web' channel.kind) ~ (open-tags:orr own-acts))
  =/  rows=(list window-row:orr)  (run-rows:orr recent fresh kind)
  ;<  gate=(unit json)  bind:m  (ask-decider gen (gate-body:orr rows ctx (tag-titles:orr tags own-acts)))
  =/  verdict  (gate-verdict:orr gate gate.cfg)
  =/  gate-note=@t  note.verdict
  ?.  read.verdict  (pure:m [| | ~ ~ ~ ~[gate-note] ~])
  =/  tz=@t  (owner-zone:orr all (multi-of:orr schema) now timezone.gen)
  =/  small=config:orr
    gen(model model.cfg, max-tokens max-tokens.cfg, reasoning [%o (my ~[['enabled' b+|]])])
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    %:  call-model
      0  small
      ?~(tags analyst-prompt:orr (rap 3 analyst-prompt:orr nl:orr nl:orr reader-move-rules:orr ~))
      :_  ~
      %:  reader-prompt-with:orr  rows  ctx  tz  kind
        %+  weld  ?:(=('browsing' channel.kind) browsing-rules:orr ~)
        ?~(tags ~ (tag-lines:orr tags own-acts 'The ship\'s open actions, by tag (tag | kind | title | about | due | status):'))
      ==
      ~m5  %reader
    ==
  =/  answer  (reader-answer:orr status.got body.got)
  ?:  ?=(%| -.answer)  (pure:m [& down.p.answer ~ ~ ~ ~[gate-note why.p.answer] ~])
  ::  what the conversation closed, signed by the reader, said in the record
  =/  known=(set @t)  (sy (turn all |=(l=loaded:orr id.l)))
  ::  a page closes nothing itself: the browsing reader proposes the
  ::  close, for the owner to approve (version 98)
  ;<  moved=(list @t)  bind:m
    =/  mv=(list move:orr)  (reader-moves:orr p.answer tags known)
    ?.  =('browsing' channel.kind)  (apply-moves mv own-acts now /tg by.kind)
    (propose-closes mv own-acts now by.kind)
  ::  where a person's messages go is the owner's to set: a third party's
  ::  claim is dropped, the owner's own text on the read channel proposes
  ::  it (security audit 3.2)
  =/  own=?  &(owner.act =('web' channel.kind))
  =/  facts=tg-facts:orr  (drop-stale:orr (hold-addresses:orr (ground:orr (validate-reader:orr p.answer rows ctx) rows ctx) own) rows now)
  =.  notes.facts  (weld [gate-note moved] notes.facts)
  ;<  facts=tg-facts:orr  bind:m  (tg-status-check gen rows facts)
  ;<  esc=(unit json)  bind:m
    ?:  =(~ obs.facts)  (pure:(fiber:fiber:nexus ,(unit json)) ~)
    (ask-decider gen (escalate-body:orr rows ctx obs.facts))
  =/  e=@ud  ?~(esc 0 (noul-of:orr u.esc 'needs_help_now'))
  =?  notes.facts  ?=(^ esc)  (snoc notes.facts (rap 3 'escalate: ' (crip (a-co:co e)) ~))
  =?  escalate.facts  &(?=(^ esc) (gte e escalate.cfg))  `(urgent-ids:orr facts)
  (pure:m [& | facts])
::  +verdict-add: entries appended to the reader's day under /verdicts
::  (version 102). A reader's runs are one fiber's, one at a time, so a
::  day's grub has one writer. A day's first entry drops the days past
::  forty.
::
++  verdict-add
  |=  [kind=reader-kind:orr now=@da entries=(list json)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  entries  (pure:m ~)
  =/  dir=path  ~[%verdicts `@ta`channel.kind]
  =/  day=@ta  (end [3 10] (en-iso:orr now))
  ;<  ex=?  bind:m  (peek-exists:io (rf 0 dir day))
  ;<  had=json  bind:m  ?.(ex (pure:(fiber:fiber:nexus ,json) [%a ~]) (read-json (rf 0 dir day)))
  ;<  ~  bind:m  (put-json (rf 0 dir day) a+(weld ?:(?=([%a *] had) p.had ~) `(list json)`entries))
  ?:  ex  (pure:m ~)
  ;<  days=(list @ta)  bind:m  (grub-days 0 dir)
  =/  edge=@ta  (end [3 10] (en-iso:orr (sub now verdict-keep:orr)))
  =/  old=(list @ta)  (skim days |=(d=@ta &((aor d edge) !=(d edge))))
  |-
  ?~  old  (pure:m ~)
  ;<  *  bind:m  (cull-soft:io (rf 0 dir i.old))
  $(old t.old)
::  +serve-verdicts: GET /api/verdicts?reader=&day=: a reader's history
::  for a day (today, UTC, by default), and the days it holds; owner only
::
++  serve-verdicts
  |=  [eyre-id=@ta args=quay:eyre]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  q=(map @t @t)  (~(gas by *(map @t @t)) args)
  =/  reader=@t  (~(gut by q) 'reader' 'telegram')
  ?.  (~(has in (sy `(list @t)`~['telegram' 'chat' 'mail' 'web' 'browsing'])) reader)
    (send-err eyre-id 400 'reader: one of telegram, chat, mail, web, browsing')
  ;<  now=@da  bind:m  get-time:io
  =/  day=@t  (~(gut by q) 'day' (end [3 10] (en-iso:orr now)))
  =/  dir=path  ~[%verdicts `@ta`reader]
  ;<  days=(list @ta)  bind:m  (grub-days 1 dir)
  =/  has=?  (lien days |=(d=@ta =(d day)))
  ;<  got=json  bind:m  ?.(has (pure:(fiber:fiber:nexus ,json) [%a ~]) (read-json (rf 1 dir `@ta`day)))
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['reader' s+reader]
      ['day' s+day]
      ['days' a+(turn days |=(d=@ta `json`s+d))]
      ['entries' got]
  ==
::  +serve-explore: GET /api/explore?days=: what the page's explorer
::  reads beside the state and the actions, in one request since each
::  costs the ship seconds (version 133): the parts' records; each
::  reader's verdicts counted by outcome for the last days (seven unless
::  given, forty at most), with the items of the last two; and the
::  writer's trail counted by op, with what it refused in the last day.
::  Owner only
::
++  serve-explore
  |=  [eyre-id=@ta args=quay:eyre]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  q=(map @t @t)  (~(gas by *(map @t @t)) args)
  =/  days=@ud  (max 1 (min 40 (fall (rush (~(gut by q) 'days' '') dem) 7)))
  =/  doc  |=(n=@ta (read-json (rf 1 / n)))
  ;<  now=@da  bind:m  get-time:io
  ;<  generator-last=json  bind:m  (doc %'generator-last.json')
  ;<  reconcile-last=json  bind:m  (doc %'reconcile-last.json')
  ;<  exec-last=json  bind:m  (doc %'exec-last.json')
  ;<  calendar-last=json  bind:m  (doc %'calendar-events-last.json')
  ;<  telegram-last=json  bind:m  (doc %'telegram-last.json')
  ;<  chat-last=json  bind:m  (doc %'chat-last.json')
  ;<  mail-last=json  bind:m  (doc %'mail-last.json')
  ;<  read-last=json  bind:m  (doc %'read-last.json')
  ;<  browsing-last=json  bind:m  (doc %'browsing-last.json')
  ;<  log=json  bind:m  (read-json (rf 1 /tr %log))
  =/  want=(list @ta)
    (turn (gulf 0 (dec days)) |=(i=@ud `@ta`(end [3 10] (en-iso:orr (sub now (mul i ~d1))))))
  ;<  verdicts=json  bind:m  (verdict-days want)
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  :-  'records'
      %-  pairs:enjs:format
      :~  ['generator_last' generator-last]
          ['reconcile_last' reconcile-last]
          ['exec_last' exec-last]
          ['calendar_last' calendar-last]
          ['telegram_last' telegram-last]
          ['chat_last' chat-last]
          ['mail_last' mail-last]
          ['read_last' read-last]
          ['browsing_last' browsing-last]
      ==
      ['verdicts' verdicts]
      ['trail' (trail-summary:orr log (sub now ~d1))]
  ==
::  +verdict-days: each reader's verdicts on the days asked that it
::  holds, newest first as asked, each counted, the first two with their
::  items
::
++  verdict-days
  |=  want=(list @ta)
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  =/  readers=(list @t)  ~['telegram' 'chat' 'mail' 'web' 'browsing']
  =|  out=(list [@t json])
  |-
  ?~  readers  (pure:m [%o (malt out)])
  ;<  j=json  bind:m  (reader-days i.readers want)
  $(readers t.readers, out [[i.readers j] out])
++  reader-days
  |=  [reader=@t want=(list @ta)]
  =/  m  (fiber:fiber:nexus ,json)
  ^-  form:m
  =/  dir=path  ~[%verdicts `@ta`reader]
  ;<  held=(list @ta)  bind:m  (grub-days 1 dir)
  =/  recent=(set @ta)  (sy (scag 2 want))
  =|  out=(list [@t json])
  |-
  ?~  want  (pure:m [%o (malt out)])
  ?.  (lien held |=(h=@ta =(h i.want)))  $(want t.want)
  ;<  es=json  bind:m  (read-json (rf 1 dir i.want))
  =/  c=json  (verdict-count:orr es)
  =?  c  (~(has in recent) i.want)  (set-key:orr c 'items' es)
  $(want t.want, out [[`@t`i.want c] out])
::  +serve-rows: GET /api/rows: every body's observations, the history
::  with the live, filtered, newest recorded first, a page at a time,
::  with counts by source and status and by writer (version 133,
::  +rows-query). Owner only: it is every fact with where it came from,
::  the sensitive ones too
::
++  serve-rows
  |=  [eyre-id=@ta args=quay:eyre]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  q=(map @t @t)  (~(gas by *(map @t @t)) args)
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 1)
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  now=@da  bind:m  get-time:io
  (send-json eyre-id 200 (rows-query:orr all (multi-of:orr schema) now q))
::  +tg-status-check: analyze.status_check: each status proposed for a
::  person put to the decider; one it calls a feeling with 60 or more is
::  dropped with a note
::
++  tg-status-check
  |=  [gen=config:orr rows=(list window-row:orr) facts=tg-facts:orr]
  =/  m  (fiber:fiber:nexus ,tg-facts:orr)
  ^-  form:m
  =/  asked=(list @ud)  (turn (status-asked:orr obs.facts) |=([i=@ud *] i))
  ?~  asked  (pure:m facts)
  ;<  ans=(unit json)  bind:m  (ask-decider gen (status-body:orr rows obs.facts))
  ?~  ans  (pure:m facts(notes (snoc notes.facts 'status check unavailable, kept')))
  =/  drop=(set @ud)
    %-  sy
    %+  skim  `(list @ud)`asked
    |=  i=@ud
    =/  c  (choice-of:orr u.ans (crip "status_{(a-co:co i)}"))
    &(!=('' choice.c) (gte p.c 60) !=('circumstance' choice.c))
  =/  kept=(list json)
    =/  n=@ud  0
    |-  ^-  (list json)
    ?~  obs.facts  ~
    =/  rest  $(obs.facts t.obs.facts, n +(n))
    ?:((~(has in drop) n) rest [i.obs.facts rest])
  =/  said=(list @t)
    %+  turn  (sort ~(tap in drop) lth)
    |=  i=@ud
    (rap 3 'status "' (ref-or-text:orr (gj:orr (snag i obs.facts) 'value')) '": dropped as a feeling' ~)
  (pure:m facts(obs kept, notes (weld notes.facts said)))
::  +tg-file: the facts through the writer, then the urgent pass: the
::  poke serve-generate sends, force with the ids to look at first
::
++  tg-file
  |=  [facts=tg-facts:orr now=@da kind=reader-kind:orr]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  src=@t  ?:(=('web' channel.kind) 'web' ?:(=('browsing' channel.kind) 'browsing' 'chat'))
  =/  obs=(list json)  (turn obs.facts |=(o=json (tg-final-row o by.kind src)))
  ;<  *  bind:m  (file-ops-on (observe-ops:orr bodies.facts obs) /tg)
  =/  act-ops=(list json)
    %+  turn  acts.facts
    |=(a=json (pairs:enjs:format ~[['op' s+'act'] ['action' (fill-act-as:orr a now by.kind)]]))
  ;<  *  bind:m  (file-ops-on act-ops /tg)
  ?~  escalate.facts  (pure:m ~)
  ;<  *  bind:m
    %+  poke-soft:io  (rf 0 / %'gen.sig')
    :-  [/ %json]
    (pairs:enjs:format ~[['force' b+&] ['about' a+(turn u.escalate.facts |=(x=@t `json`s+x))]])
  (pure:m ~)
++  tg-final-row  tg-final-row:orr
::  +tg-stranger: whether a business message comes through a connection
::  of an account not in people. The connection's owner is read from
::  telegram-connections.json, or asked of the telegram API once and
::  remembered there; one the API will not name is a stranger's.
::
++  tg-stranger
  |=  [cfg=tg-config:orr conn=@t]
  =/  m  (fiber:fiber:nexus ,(each ? @t))
  ^-  form:m
  ?:  =('' conn)  (pure:m [%& |])
  ;<  known=json  bind:m  (read-json (rf 0 / %'telegram-connections.json'))
  =/  owner=@t  (gs:orr known conn)
  ?.  =('' owner)  (pure:m [%& !(~(has by people.cfg) owner)])
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    %^    get-json
        (rap 3 api-url.cfg '/bot' token.cfg '/getBusinessConnection?business_connection_id=' conn ~)
      ~s30
    %telegram
  ?.  =(200 status.got)
    ?:  |(=(0 status.got) =(429 status.got) (gte status.got 500))
      (pure:m [%| 'telegram getBusinessConnection unavailable'])
    (pure:m [%& &])
  =/  id=json  (gj:orr (gj:orr (gj:orr (fall (de:json:html body.got) ~) 'result') 'user') 'id')
  =/  found=@t  (num-cord:orr id)
  ?:  =('' found)  (pure:m [%& &])
  ;<  ~  bind:m
    (over:io (rf 0 / %'telegram-connections.json') [[/ %json] (set-key:orr known conn s+found)])
  (pure:m [%& !(~(has by people.cfg) found)])
::  +tg-record: what the reader did with the last update, for the page;
::  read_today counts the messages the analyst was asked about (read),
::  since the daily cap is about the model: a question, a gate refusal,
::  a held message and an ignored update do not move it
::
++  tg-record-down
  |=  [now=@da uid=@ud notes=(list @t)]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ~  bind:m  (model-health `?~(notes 'the model is down' (rear notes)))
  ::  read again here: the model call took minutes, and a token saved
  ::  meanwhile reset update_id in this file
  ;<  last=json  bind:m  (read-json (rf 0 / %'telegram-last.json'))
  =/  down=json
    %-  pairs:enjs:format
    :~  ['at' s+(en-iso:orr now)]
        ['update_id' (numb:enjs:format uid)]
        ['notes' a+(turn (scag 6 notes) |=(n=@t `json`s+(cut-utf8:orr n 300)))]
    ==
  (over:io (rf 0 / %'telegram-last.json') [[/ %json] (set-key:orr last 'down' down)])
++  tg-record
  |=  [last=json now=@da uid=@ud chat=@t from=@t outcome=@t notes=(list @t) read=@ud tok=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ~  bind:m  ?:(=(0 read) (pure:(fiber:fiber:nexus ,~) ~) (model-health ~))
  ::  re-read telegram-last and telegram.json: keep update_id monotonic
  ::  across multi-chat drains, and never overwrite a token-change reset
  ;<  cur-last=json  bind:m  (read-json (rf 0 / %'telegram-last.json'))
  ;<  cur-cfg=json  bind:m  (read-json (rf 0 / %'telegram.json'))
  =/  same-tok=?  =(tok token:(de-tg-config:orr cur-cfg))
  =/  cur-uid=@ud  (fall (gn:orr cur-last 'update_id') 0)
  =/  next-uid=@ud  ?:(same-tok (max cur-uid uid) cur-uid)
  =/  day=@t  (end [3 10] (en-iso:orr now))
  =/  today=@ud  (day-count:orr cur-last 'read_today' now)
  %+  over:io  (rf 0 / %'telegram-last.json')
  :-  [/ %json]
  %-  pairs:enjs:format
  :~  ['at' s+(en-iso:orr now)]
      ['update_id' (numb:enjs:format next-uid)]
      ['chat' s+chat]
      ['from' s+from]
      ['outcome' s+outcome]
      ['notes' a+(turn (scag 20 notes) |=(n=@t `json`s+(cut-utf8:orr n 300)))]
      ['day' s+day]
      ['read_today' (numb:enjs:format (add today read))]
  ==
::  +do-add-client: one minted key, refused when the id is taken or the
::  table is full. The row arrives hashed; the writer never sees a
::  secret. Keys are not model state, so no beacon bump.
::
++  do-add-client
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  c=(unit client:orr)  (de-client:orr (gj:orr jon 'client'))
  ?~  c  (refuse 'add-client' 'client: bad')
  ;<  clients=json  bind:m  (read-json (rf 0 / %'clients.json'))
  =/  cm=(map @t json)  ?:(?=([%o *] clients) p.clients ~)
  ?:  (~(has by cm) id.u.c)  (refuse 'add-client' 'id: taken')
  ?:  (gte ~(wyt by cm) max-clients:orr)  (refuse 'add-client' 'clients: over 50')
  ;<  ow=json  bind:m
    ?:  =('' via.u.c)  (pure:(fiber:fiber:nexus ,json) ~)
    (read-json (rf 0 / %'owners.json'))
  ?.  (via-trusted:orr via.u.c ow)  (refuse 'add-client' 'via: not a co-owner ship')
  ;<  ~  bind:m
    (over:io (rf 0 / %'clients.json') [[/ %json] [%o (~(put by cm) id.u.c (en-client-row:orr u.c))]])
  ;<  ~  bind:m  (note 'add-client' & name.u.c)
  (pure:m |)
::  +do-drop-client: a revoked key is gone, and so is what it handed the
::  read channel and the browsing reader that they have not read yet,
::  which would be filed under its name and scope (security audit). An
::  item names the key only by the name it writes as, so when another
::  key writes under that name nothing is dropped, and the trail says so
::
++  do-drop-client
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  ;<  clients=json  bind:m  (read-json (rf 0 / %'clients.json'))
  =/  cm=(map @t json)  ?:(?=([%o *] clients) p.clients ~)
  ?.  (~(has by cm) id)  (refuse 'drop-client' 'no such client')
  =/  who=@t  (gs:orr (~(got by cm) id) 'by')
  =/  left=(map @t json)  (~(del by cm) id)
  ;<  ~  bind:m  (over:io (rf 0 / %'clients.json') [[/ %json] [%o left]])
  =/  shared=?  (lien ~(val by left) |=(j=json =(who (gs:orr j 'by'))))
  ?:  |(=('' who) (~(has in reserved-by:orr) who) shared)
    ;<  ~  bind:m  (note 'drop-client' & (rap 3 id ?:(shared ': its queued items stay, another key writes as ' ': ') who ~))
    (pure:m |)
  ;<  r=@ud  bind:m  (drop-queued /read-inbox who)
  ;<  b=@ud  bind:m  (drop-queued /browsing-inbox who)
  ;<  ~  bind:m  (note 'drop-client' & (rap 3 id ', ' (crip (a-co:co (add r b))) ' queued items dropped' ~))
  (pure:m |)
::  +drop-queued: the items in an inbox one key name handed in, culled,
::  the rev bumped so the reader looks again. Answers how many
::
++  drop-queued
  |=  [dir=path who=@t]
  =/  m  (fiber:fiber:nexus ,@ud)
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 dir) ~)
  ?.  ?=([%ball *] vw)  (pure:m 0)
  ?~  fil.ball.vw  (pure:m 0)
  =/  names=(list @ta)  (skip ~(tap in ~(key by contents.u.fil.ball.vw)) |=(n=@ta =(%rev n)))
  =|  n=@ud
  |-
  ?~  names
    ?:  =(0 n)  (pure:m 0)
    ;<  now=@da  bind:m  get-time:io
    ;<  ~  bind:m  (over:io (rf 0 dir %rev) [[/ %json] (numb:enjs:format (ms-of:orr now))])
    (pure:m n)
  ;<  item=json  bind:m  (read-json (rf 0 dir i.names))
  ?.  =(who (gs:orr item 'by'))  $(names t.names)
  ;<  *  bind:m  (cull-soft:io (rf 0 dir i.names))
  $(names t.names, n +(n))
::  +do-drop-read: cull one item from the read inbox and bump its rev,
::  so the owner's DELETE /api/read/<id> removes a text the model could
::  not read (set aside, or still waiting)
::
++  do-drop-read
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  ?:  |(=('' id) =('rev' id))  (refuse 'drop-read' 'bad read item id')
  ;<  now=@da  bind:m  get-time:io
  ;<  ex=?  bind:m  (peek-exists:io (rf 0 /read-inbox `@ta`id))
  ?.  ex  (refuse 'drop-read' 'no such read item')
  ;<  *  bind:m  (cull-soft:io (rf 0 /read-inbox `@ta`id))
  ;<  ~  bind:m  (over:io (rf 0 /read-inbox %rev) [[/ %json] (numb:enjs:format (ms-of:orr now))])
  ;<  ~  bind:m  (note 'drop-read' & id)
  (pure:m |)
::  +do-touch-client: last use, stamped by the writer's clock. No note:
::  one an hour per key would only fill the ring.
::
++  do-touch-client
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  ;<  clients=json  bind:m  (read-json (rf 0 / %'clients.json'))
  =/  cm=(map @t json)  ?:(?=([%o *] clients) p.clients ~)
  =/  row=json  (fall (~(get by cm) id) ~)
  ?.  ?=([%o *] row)  (pure:m |)
  ;<  now=@da  bind:m  get-time:io
  =/  next=json  [%o (~(put by p.row) 'used' (en-time:orr now))]
  ;<  ~  bind:m  (over:io (rf 0 / %'clients.json') [[/ %json] [%o (~(put by cm) id next)]])
  (pure:m |)
+$  exec-tally  exec-tally:orr
::  what the todo list was last read against: the actions as a hash,
::  the store's version, and the todos read then. The store, a few
::  megabytes turned into JSON, is re-read only when one of the two
::  moved; the beacon moves on every fact the ship takes, and most of
::  those are neither the executor's nor the mirror's.
::
+$  exec-seen  [acts=@uvH store=cass:clay todos=(list todo:orr) events=@da]
::  the calendar as one pass sees it: where it is (~ when link does not
::  know it), its todos (~ when the store could not be read this time),
::  what they were read against, whether anything moved since the last
::  pass, which is when the mirror has work, and the store's JSON when
::  it was turned this pass, which is when the events reader has work
::
+$  exec-cal
  $:  base=(unit path)
      todos=(unit (list todo:orr))
      seen=(unit exec-seen)
      moved=?
      store=(unit json)
  ==
::  +exec-run: one pass: the calendar read once, the approved actions,
::  the mirror, then the record; and whether the pass moved anything,
::  which is when another pass should follow at once. A wake that
::  neither the actions nor the store moved for (a fact written) plans
::  nothing: what it could carry out it carried out last pass, and the
::  bodies are not read for it (version 67). The owner's wake and the
::  hour run the pass whole
::
++  exec-run
  |=  [seen=(unit exec-seen) force=?]
  =/  m  (fiber:fiber:nexus ,[(unit exec-seen) busy=?])
  ^-  form:m
  ;<  cal=exec-cal  bind:m  (read-calendar seen)
  ?:  &(!force !moved.cal)  (pure:m [seen.cal |])
  ;<  tally=exec-tally  bind:m  (exec-pass cal)
  ;<  tally=exec-tally  bind:m  (todo-pass cal tally)
  ;<  wrote=?  bind:m  (events-pass cal)
  ;<  ~  bind:m  (exec-record tally)
  (pure:m [seen.cal |(wrote !(tally-idle tally))])
++  tally-idle  tally-idle:orr
::  +read-calendar: the todo list, through the store's JSON, unless
::  neither the actions nor the store moved since it was last read, in
::  which case the todos read then still hold. The store is turned
::  again an hour after the events reader last saw it even when
::  nothing moved, since an occurrence crosses now on its own.
::
::  Turning the store is the dear step: its JSON is a few megabytes on
::  a ship with a year of events, and the mark takes seconds to make
::  it, during which the ship answers nothing. So it is made only when
::  the store itself moved or the hour is up. When only the actions
::  moved, the todos read last time still hold and the mirror runs on
::  them (version 67); until then every approval turned the store again
::
++  read-calendar
  |=  seen=(unit exec-seen)
  =/  m  (fiber:fiber:nexus ,exec-cal)
  ^-  form:m
  ;<  base=(unit path)  bind:m  (find-base %calendar)
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  acts-hash=@uvH  (sham acts)
  =/  acts-changed=?  |(?=(~ seen) !=(acts.u.seen acts-hash))
  ::  no calendar: the actions alone say a pass is due, so an approval is
  ::  carried out at once and not at the hour (version 73)
  ?~  base
    ?.  acts-changed  (pure:m [~ ~ seen | ~])
    ;<  now=@da  bind:m  get-time:io
    (pure:m [~ ~ ?~(seen `[acts-hash *cass:clay ~ now] `u.seen(acts acts-hash)) & ~])
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io [%& %& u.base %'calendar.calendar'] ~)
  ?.  ?=([~ %file *] vw)
    ?.  acts-changed  (pure:m [base ~ seen | ~])
    ;<  now=@da  bind:m  get-time:io
    (pure:m [base ~ ?~(seen `[acts-hash *cass:clay ~ now] `u.seen(acts acts-hash)) & ~])
  ;<  now=@da  bind:m  get-time:io
  ?~  seen
    ;<  store=(unit json)  bind:m  (calendar-json u.base (sang-noun:tarball sang.u.vw))
    ?~  store  (pure:m [base ~ `[acts-hash *cass:clay ~ now] & ~])
    =/  todos=(list todo:orr)  (todos-of:orr u.store)
    (pure:m [base `todos `[acts-hash cass.u.vw todos now] & store])
  =/  store-moved=?  !=(store.u.seen cass.u.vw)
  =/  acts-moved=?  !=(acts.u.seen acts-hash)
  ::  the hour, or an occurrence started since the store was last turned
  ::  (version 80)
  ;<  rec=json  bind:m  (read-json (rf 0 / %'calendar-events-last.json'))
  =/  due=(unit @da)  (de-iso:orr (gs:orr rec 'due'))
  =/  hour-up=?
    |((gte now (add events.u.seen ~h1)) &(?=(^ due) (gte now u.due) (lth events.u.seen u.due)))
  ?:  &(!store-moved !acts-moved !hour-up)
    (pure:m [base `todos.u.seen seen | ~])
  ?:  &(!store-moved !hour-up)
    (pure:m [base `todos.u.seen `u.seen(acts acts-hash) & ~])
  ;<  store=(unit json)  bind:m  (calendar-json u.base (sang-noun:tarball sang.u.vw))
  ?~  store
    (pure:m [base ~ ?:(!acts-moved seen `u.seen(acts acts-hash)) acts-moved ~])
  =/  todos=(list todo:orr)  (todos-of:orr u.store)
  (pure:m [base `todos `[acts-hash cass.u.vw todos now] & store])
::  +keep-calendar: subscribe to the calendar's store on /cal, & when
::  the keep took. Its own taker, since +keep waits for ever on a veto
::  and +keep-soft leaves the veto in the queue for the next hard taker
::  to fail on; a refused road must leave the executor running for the
::  actions it can still serve. News is only a wake signal, so no blot.
::
++  keep-calendar
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  base=(unit path)  bind:m  (find-base %calendar)
  ?~  base  (pure:m |)
  ;<  ~  bind:m  (send-dart:io %node /cal [%& %& u.base %'calendar.calendar'] %keep ~)
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%skip ~]
      ~  [%wait ~]
      [~ %veto %node * * *]
    ?.(=(/cal wire.dart.u.in) [%skip ~] [%done |])
      [~ %news * *]
    ?.(=(/cal wire.u.in) [%skip ~] [%done &])
  ==
::  +ship-set-action: the writer's set-action by the ship
::
++  ship-set-action
  |=  [id=@t status=@t why=@t]
  ^-  json
  (set-action-op:orr `@ta`id status why 'ship')
++  tang-head  tang-head:orr
++  note-missing  note-missing:orr
::  +exec-pass: the approved actions the ship can serve. A message or
::  a calendar event is claimed through the writer and the claim read
::  back, since another executor may hold it (the claim protocol's job,
::  and it already works); then carried out and moved to done or failed
::  with the note. A desk link does not know, or a road the owner has
::  refused, claims nothing and fails nothing: the plan is left
::  approved for another executor, the desk noted once in missing (the
::  spec's discovery rule) or the refusal once in notes. The road is
::  proved before any claim with a poke each writer ignores, since a
::  veto is the only way a refusal shows and a claimed action cannot
::  go back to approved; and only when a plan will poke it this pass,
::  so a pass with nothing new sends nothing. A message with no address
::  (no telegram attribute and not in the reader's people map, no ship
::  attribute) or no bot token to send it with is left approved the
::  same way, noted once, since another executor may know the way and
::  a claim the ship cannot serve would only fail it. A task is
::  different: the todo list IS the
::  task list (the model's own words: approved tasks not yet done), so
::  its action stays approved once its todo is placed, and done means
::  the task was done, ticked in the calendar or on the page. The todo
::  carrying the action id is what stops a second placing, as Talon's
::  mirror did, so a task is placed only when the list was read this
::  pass. A task the calendar itself filed (an adopted todo, by
::  calendar) has its todo already and is never placed.
::
++  exec-pass
  |=  cal=exec-cal
  =/  m  (fiber:fiber:nexus ,exec-tally)
  ^-  form:m
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  ;<  now=@da  bind:m  get-time:io
  ::  a claim the ship never finished, its lease out, is planned again as
  ::  if approved: a change to the ship's own facts is carried out, and
  ::  anything that leaves the ship is failed below with why, since it
  ::  may have gone (version 86)
  =/  stale=(set @ta)
    (silt (murn acts |=([id=@ta a=action:orr] ?.((stale-claim:orr a now) ~ `id))))
  =.  acts
    (turn acts |=([id=@ta a=action:orr] ?.((~(has in stale) id) [id a] [id a(status %approved)])))
  ::  nothing approved plans nothing, and the tree is not read for it
  ?.  (lien acts |=([* a=action:orr] =(%approved status.a)))  (pure:m *exec-tally)
  ::  an approved merge goes at once, not at reconcile's next pass
  ;<  merged=@ud  bind:m  (run-merges (approved-merges:orr acts) /exec 'ship')
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  tg-json=json  bind:m  (read-json (rf 0 / %'telegram.json'))
  =/  tg=tg-config:orr  (de-tg-config:orr tg-json)
  ;<  tz=@t  bind:m  owner-tz
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  ::  a chat that came in through a business connection is answered
  ::  through it (version 136)
  ;<  tg-recent=json  bind:m  (read-json (rf 0 / %'telegram-recent.json'))
  =/  plans=(list exec-plan:orr)
    (with-vias:orr (plan-exec:orr acts all (multi-of:orr schema) people.tg now tz (exec-cals:orr policy)) tg-recent)
  ;<  chat-j=json  bind:m  (read-json (rf 0 / %'chat.json'))
  =/  chat=chat-config:orr  (de-chat-config:orr chat-j)
  ::  the desks the plans need, found and their roads proved, once, and
  ::  only for a plan that will poke this pass: a calendar event, a
  ::  todo not yet placed (and not the calendar's own), a mail with an
  ::  address
  =/  need-cal=?
    %+  lien  plans
    |=  p=exec-plan:orr
    ?:  ?=(?(%calendar %uncalendar) target.p)  &
    ?.  =(%todo target.p)  |
    ?~  todos.cal  |
    =/  was=(unit action:orr)  (act-of acts id.p)
    ?~  was  |
    ::  nor one filed for another's todo, which stays in its own calendar
    ?:  |(=('calendar' by.u.was) =(foreign-todo-by:orr by.u.was))  |
    !(lien u.todos.cal |=(t=todo:orr =(orrery.t id.p)))
  =/  need-mail=?  (lien plans |=(p=exec-plan:orr &(=(%mail target.p) =('' note.p))))
  ;<  cal-shut=(unit @t)  bind:m
    ?.  &(need-cal ?=(^ base.cal))  (pure:(fiber:fiber:nexus ,(unit @t)) ~)
    %+  road-shut  [%& %& u.base.cal %'calendar.calendar']
    [[/ %json] (pairs:enjs:format ~[['action' s+'noop']])]
  ;<  aus=(unit path)  bind:m
    ?.(need-mail (pure:(fiber:fiber:nexus ,(unit path)) ~) (find-base %auspex))
  ;<  aus-shut=(unit @t)  bind:m
    ?~  aus  (pure:(fiber:fiber:nexus ,(unit @t)) ~)
    (road-shut [%& %& u.aus %'main.sig'] [[/ %json] ~])
  =|  tally=exec-tally
  =.  claimed.tally  merged
  |-
  ?~  plans  (pure:m tally)
  =/  p=exec-plan:orr  i.plans
  =/  was=(unit action:orr)  (act-of acts id.p)
  ?~  was  $(plans t.plans)
  ?:  &((~(has in stale) id.p) !=(%writer target.p))
    ;<  *  bind:m
      (file-ops-on ~[(ship-set-action id.p 'failed' 'interrupted after the ship claimed it: it may have gone; check, and file it again if it did not')] /exec)
    $(plans t.plans)
  =/  title=@t  title.u.was
  ::  a message with no way out is left approved and noted, before any
  ::  desk is asked for it
  ?.  =('' note.p)
    $(plans t.plans, tally (note-once tally (cat 3 ?:(=(%writer target.p) 'an action waits: ' 'a message waits: ') note.p)))
  ?:  &(=(%telegram target.p) =('' token.tg))
    $(plans t.plans, tally (note-once tally 'a message waits: no bot token'))
  ::  a DM goes only when the owner switched it on, since a kernel
  ::  without the typed marc for chat-dm-action-2 crashes on the poke
  ::  and the fiber stands at it until the instance reloads
  ?:  &(=(%chat target.p) !send-dms.chat)
    $(plans t.plans, tally (note-once tally 'a message via chat waits for the client: DMs are off on the Chat card'))
  ::  the desk the plan needs, or why it is left approved. An uncalendar
  ::  plan needs the calendar, the same road a calendar action needs.
  =/  desk=(each path exec-tally)
    ?-    target.p
        ?(%telegram %chat %writer)  [%& /]
        %mail
      ?~  aus  [%| (note-missing tally 'auspex')]
      ?~  aus-shut  [%& u.aus]
      [%| (note-once tally (cat 3 'a message waits: the auspex road is refused: ' u.aus-shut))]
        ?(%calendar %todo %uncalendar)
      ?~  base.cal  [%| (note-missing tally 'calendar')]
      ?~  cal-shut  [%& u.base.cal]
      [%| (note-once tally (cat 3 'an action waits: the calendar road is refused: ' u.cal-shut))]
    ==
  ?:  ?=(%| -.desk)  $(plans t.plans, tally p.desk)
  ?:  =(%todo target.p)
    ?:  |(=('calendar' by.u.was) =(foreign-todo-by:orr by.u.was))  $(plans t.plans)
    ?~  todos.cal  $(plans t.plans, tally (note-once tally 'a task waits: the todo list could not be read'))
    ?:  (lien u.todos.cal |=(t=todo:orr =(orrery.t id.p)))  $(plans t.plans)
    ;<  err=(unit tang)  bind:m  (poke-calendar p.desk body.p)
    ?^  err
      $(plans t.plans, tally (note-once tally (cat 3 'the calendar refused a todo: ' (tang-head u.err))))
    $(plans t.plans, tally tally(placed +(placed.tally)))
  ;<  *  bind:m  (file-ops-on ~[(ship-set-action id.p 'claimed' '')] /exec)
  ;<  after=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  mine=?
    %+  lien  after
    |=([id=@ta a=action:orr] &(=(id id.p) =(%claimed status.a) =('ship' (claimant:orr a))))
  ?.  mine  $(plans t.plans)
  =.  claimed.tally  +(claimed.tally)
  ;<  [ok=? note=@t]  bind:m  (exec-one p tg p.desk)
  ;<  *  bind:m  (file-ops-on ~[(ship-set-action id.p ?:(ok 'done' 'failed') (end [3 500] note))] /exec)
  ::  a situation resolved needs its reminders no more: what was only
  ::  proposed about it is dismissed, by the ship, with the outcome
  ;<  *  bind:m
    ?.  &(ok =(%resolve kind.p))  (pure:(fiber:fiber:nexus ,@ud) 0)
    =/  over=(map @t @t)
      %+  ~(put by (over-situations:orr all (multi-of:orr schema) now))
        (gs:orr payload.u.was 'situation')
      (cat 3 'resolved: ' (trim-cord:orr (gs:orr payload.u.was 'outcome')))
    (file-ops-on (quiets:orr after over 'ship') /exec)
  =?  tally  !ok
    =/  f=(list [id=@t title=@t note=@t])  [[id.p title note] failed.tally]
    tally(failed (scag 20 f))
  =?  tally  &(ok ?=(?(%telegram %mail %chat) target.p))  tally(sent +(sent.tally))
  =?  tally  &(ok ?=(?(%calendar %uncalendar) target.p))  tally(placed +(placed.tally))
  $(plans t.plans)
::  +road-shut: why a poke road is refused, or ~ when it is open. The
::  proof is a poke the target ignores: the calendar drops an action
::  it does not know, and auspex's writer drops a blot it does not
::  know. A veto (or a nack) is the road's answer before any claim.
::
++  road-shut
  |=  [road=road:tarball =bask:tarball]
  =/  m  (fiber:fiber:nexus ,(unit @t))
  ^-  form:m
  ;<  err=(unit tang)  bind:m  (poke-soft:io road bask)
  (pure:m (bind err tang-head))
::  +act-of: one action by id
::
++  act-of
  |=  [acts=(list [id=@ta a=action:orr]) id=@t]
  ^-  (unit action:orr)
  ?~  acts  ~
  ?:(=(id id.i.acts) `a.i.acts $(acts t.acts))
::  +note-once: a note in the tally, once however many times it comes
::
++  note-once
  |=  [t=exec-tally why=@t]
  ^-  exec-tally
  ?:  (lien notes.t |=(x=@t =(x why)))  t
  t(notes [why notes.t])
::  +exec-one: one claimed plan carried out at the desk found for it:
::  whether it went and the note. A plan with no address, or a telegram
::  one with no token, is never claimed (exec-pass leaves it approved),
::  so the plan here has its way out. A task is placed without a claim
::  and never comes here.
::
++  exec-one
  |=  [p=exec-plan:orr tg=tg-config:orr base=path]
  =/  m  (fiber:fiber:nexus ,[ok=? note=@t])
  ^-  form:m
  ?+    target.p  (pure:m [| 'a task is placed without a claim'])
      %writer
    ;<  ~  bind:m  (poke-writer 0 body.p)
    (pure:m [& 'carried out'])
      %telegram
    ;<  [ok=? why=@t]  bind:m
      %+  send-telegram  tg
      %-  pairs:enjs:format
      ::  a business chat's connection rides along (+with-vias, version 136)
      =/  via=@t  (gs:orr body.p 'business_connection_id')
      %+  weld
        :~  ['chat_id' s+(gs:orr body.p 'chat_id')]
            ['text' s+(clean-text:orr (gs:orr body.p 'text'))]
        ==
      ?:(=('' via) ~ ~[['business_connection_id' s+via]])
    (pure:m [ok ?:(ok (rap 3 'sent to ' (gs:orr body.p 'who') ' by telegram' ~) why)])
  ::
      %mail
    =/  who=(unit @p)  (slaw %p to.p)
    ?~  who  (pure:m [| (cat 3 to.p ' is not a ship name')])
    ;<  err=(unit tang)  bind:m
      %+  poke-auspex  base
      [u.who (gs:orr body.p 'subject') (clean-text:orr (gs:orr body.p 'text'))]
    ?^  err  (pure:m [| (tang-head u.err)])
    (pure:m [& (rap 3 'sent to ' (gs:orr body.p 'who') ' by mail' ~)])
  ::
      %chat
    =/  nest=@t  (gs:orr body.p 'channel')
    ?.  =('' nest)
      ;<  err=(unit @t)  bind:m  (send-post nest (clean-text:orr (gs:orr body.p 'text')))
      ?^  err  (pure:m [| u.err])
      (pure:m [& (cat 3 'posted in ' nest)])
    =/  who=(unit @p)  (slaw %p to.p)
    ?~  who  (pure:m [| (cat 3 to.p ' is not a ship name')])
    ;<  err=(unit @t)  bind:m  (send-dm u.who (clean-text:orr (gs:orr body.p 'text')))
    ?^  err  (pure:m [| u.err])
    (pure:m [& (rap 3 'sent to ' (gs:orr body.p 'who') ' on Urbit' ~)])
  ::
      %calendar
    ;<  err=(unit tang)  bind:m  (poke-calendar base body.p)
    ?^  err  (pure:m [| (tang-head u.err)])
    (pure:m [& 'on the calendar'])
  ::
      %uncalendar
    ::  a cancel takes the event off the calendar, or skips the one
    ::  occurrence the plan names. The store says which it is: a timed
    ::  or allday row whose kind is once happens once and is deleted,
    ::  anything else repeats and needs the occurrence, since the
    ::  calendar skips by the moment an occurrence starts.
    ;<  row=(each json @t)  bind:m  (event-row base to.p)
    ?:  ?=(%| -.row)  (pure:m [| p.row])
    =/  cat=@t  (gs:orr p.row 'cat')
    ?:  |(=('todo' cat) =('date' cat))
      (pure:m [| 'a task or a date is not something a cancel takes off the calendar'])
    =/  once=?  =('once' (gs:orr p.row 'kind'))
    =/  start=(unit @ud)  (gn:orr body.p 'start_ms')
    ?:  once
      ;<  err=(unit tang)  bind:m
        %+  poke-calendar  base
        (pairs:enjs:format ~[['action' s+'del-event'] ['id' s+to.p]])
      ?^  err  (pure:m [| (tang-head u.err)])
      ::  the poke is acked, not answered, so the proof that the event
      ::  is gone is that the store no longer has it.
      ;<  after=(each json @t)  bind:m  (event-row base to.p)
      ?:  ?=(%| -.after)  (pure:m [& 'off the calendar'])
      (pure:m [| 'the calendar kept the event'])
    ?~  start  (pure:m [| 'that event repeats, so the occurrence is needed'])
    =/  before=@ud  (lent (ga:orr p.row 'except'))
    ;<  err=(unit tang)  bind:m
      %+  poke-calendar  base
      %-  pairs:enjs:format
      :~  ['action' s+'skip-at']
          ['id' s+to.p]
          ['start_ms' (numb:enjs:format u.start)]
      ==
    ?^  err  (pure:m [| (tang-head u.err)])
    ::  the calendar drops a skip it cannot place (no occurrence starts
    ::  at that moment, or it is already skipped) without saying so, so
    ::  the proof is the event's own list of dropped occurrences: one
    ::  longer means this skip took.
    ;<  after=(each json @t)  bind:m  (event-row base to.p)
    ?:  ?=(%| -.after)  (pure:m [| p.after])
    ?:  (gth (lent (ga:orr p.after 'except')) before)
      (pure:m [& 'that occurrence skipped'])
    (pure:m [| 'the calendar skipped nothing: no occurrence starts then, or it is skipped already'])
  ==
::  +event-row: one event as the store's JSON gives it, or why not. The
::  store is read fresh each time, since a cancel acts on what the
::  calendar holds now, not on what the mirror last saw.
::
++  event-row
  |=  [base=path id=@t]
  =/  m  (fiber:fiber:nexus ,(each json @t))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io [%& %& base %'calendar.calendar'] ~)
  ?.  ?=([~ %file *] vw)  (pure:m [%| 'the calendar\'s store could not be read'])
  ;<  store=(unit json)  bind:m  (calendar-json base (sang-noun:tarball sang.u.vw))
  ?~  store  (pure:m [%| 'the calendar\'s store could not be read'])
  =/  rows=(list json)
    %+  skim  (ga:orr u.store 'events')
    |=(e=json =(id (gs:orr e 'id')))
  ?~  rows  (pure:m [%| 'the calendar does not have that event'])
  (pure:m [%& i.rows])
::  +send-telegram: one sendMessage through the reader's token, the
::  body the planner made (chat_id and text). Telegram answers ok false
::  with a description, which is the failure note; no answer at all
::  (the timer, a refused road) fails with +post-json's reason.
::
++  send-telegram
  |=  [cfg=tg-config:orr body=json]
  =/  m  (fiber:fiber:nexus ,[ok=? why=@t])
  ^-  form:m
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    (post-json (rap 3 api-url.cfg '/bot' token.cfg '/sendMessage' ~) '' body ~s30 %send)
  =/  resp=json  (fall (de:json:html body.got) [%o ~])
  ?:  &(=(200 status.got) ?=([%b %.y] (gj:orr resp 'ok')))  (pure:m [& ''])
  =/  why=@t  (gs:orr resp 'description')
  ?.  =('' why)  (pure:m [| why])
  ?:  =(0 status.got)  (pure:m [| body.got])
  (pure:m [| (cat 3 'telegram answered ' (crip (a-co:co status.got)))])
::  +poke-auspex: a send to auspex's writer. The marc is a noun
::  passthrough and the writer clams the action, so the layout here
::  must match auspex's (version 14 on: to, subject, body, prev,
::  refs), and one that does not is rejected INSIDE the writer as a
::  malformed action, unseen here (only the road's veto and a nack
::  are): check auspex's tr/last when a mail does not land.
::
++  poke-auspex
  |=  [base=path to=@p subject=@t body=@t]
  =/  m  (fiber:fiber:nexus ,(unit tang))
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  send=*  [%send (sy ~[to]) subject body ~ ~]
  ;<  err=(unit tang)  bind:m  (poke-soft:io [%& %& base %'main.sig'] [[/ %auspex-action] send])
  ?^  err  (pure:m err)
  ::  the writer's word (version 57): its trail's last entry, once it
  ::  is this send's, says whether the mail went; a reject is a
  ::  failure with the writer's reason. Four looks half a second
  ::  apart, then the send is taken as gone.
  =/  since=@ud  (ms-of:orr now)
  =/  tries=@ud  4
  |-
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io [%& %& (weld base /tr) %last] ~)
  =/  last=json
    ?.  ?=([~ %file *] vw)  ~
    (fall (mole |.(!<(json (need-vase:tarball sang.u.vw)))) ~)
  =/  at=@ud  (fall (gn:orr last 'at') 0)
  =/  stage=@t  (gs:orr last 'stage')
  ?:  &((gte at since) |(=('send' stage) =('reject' stage)))
    =/  ok=json  (gj:orr last 'ok')
    ?:  =([%b |] ok)  (pure:m `~[leaf+(trip (cat 3 'auspex: ' (gs:orr last 'why')))])
    (pure:m ~)
  ?:  =(0 tries)  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (send-wait:io (add now ~s0..8000))
  ;<  ~  bind:m  (take-wake:io ~)
  $(tries (dec tries))
::  +poke-calendar: one action to the calendar's store, which is the
::  fiber that takes its JSON pokes (add-event, edit-event, done-event,
::  del-event). A bad body is dropped inside the calendar, not refused.
::
++  poke-calendar
  |=  [base=path jon=json]
  =/  m  (fiber:fiber:nexus ,(unit tang))
  ^-  form:m
  (poke-soft:io [%& %& base %'calendar.calendar'] [[/ %json] jon])
::  +todo-pass: the calendar's todo list against the task actions,
::  both ways. Nothing when the calendar is not installed or its store
::  could not be read, and nothing again while neither the actions nor
::  the store have moved since the list was last read. The actions are
::  read afresh, since +exec-pass just moved some.
::
++  todo-pass
  |=  [cal=exec-cal tally=exec-tally]
  =/  m  (fiber:fiber:nexus ,exec-tally)
  ^-  form:m
  ?~  base.cal  (pure:m (note-missing tally 'calendar'))
  ?~  todos.cal  (pure:m (note-once tally 'the todo list could not be read'))
  ?.  moved.cal  (pure:m tally)
  ;<  now=@da  bind:m  get-time:io
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  ops=(list mirror-op:orr)  (plan-mirror:orr u.todos.cal acts now)
  (run-mirror-ops u.base.cal ops tally)
::  +events-pass: the calendar events reader (version 47): the store's
::  events as situations and activities, the way the phone client's
::  calendar pipe wrote them, so that pipe can be switched off. When
::  each happens is read from the calendar's own order index (its
::  cache grub, clammed here by shape), so every rule kind the
::  calendar knows is covered by its own code. The lib plans
::  (+plan-events) against what the ship already wrote
::  (calendar-seen.json); the ops go through the writer; the record is
::  calendar-events-last.json. Nothing when the store was not turned
::  this pass, or the index cannot be read. The seen map only grows, a
::  key per occurrence written; ponytail: a busy calendar adds a few
::  thousand keys a year, prune by the ms in the key when it shows.
::
++  events-pass
  |=  cal=exec-cal
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ?~  store.cal  (pure:m |)
  ?~  base.cal  (pure:m |)
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io [%& %& u.base.cal %'order.calendar-cache'] ~)
  =/  cache=(unit cal-cache:orr)
    ?.  ?=([~ %file *] vw)  ~
    (mole |.(;;(cal-cache:orr (sang-noun:tarball sang.u.vw))))
  ;<  now=@da  bind:m  get-time:io
  ?~  cache
    ::  silence must be true: the record says the index was not read
    ;<  last=json  bind:m  (read-json (rf 0 / %'calendar-events-last.json'))
    =/  said=@t  'the calendar\'s order index could not be read: the peek was refused or its shape is not the one orrery clams'
    ?:  =(said (gs:orr last 'note'))  (pure:m |)
    ;<  ~  bind:m
      (over:io (rf 0 / %'calendar-events-last.json') [[/ %json] (set-key:orr (set-key:orr last 'at' (en-time:orr now)) 'note' s+said)])
    (pure:m |)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-bodies 0)
  ;<  seen-json=json  bind:m  (read-json (rf 0 / %'calendar-seen.json'))
  ;<  tz=@t  bind:m  owner-tz
  ::  no home zone yet: the calendar's own, laid once on person/me
  =/  seed=(unit @t)  (cal-zone-seed:orr tz u.store.cal)
  ;<  *  bind:m
    ?~  seed  (pure:(fiber:fiber:nexus ,@ud) 0)
    (file-ops-on (observe-ops:orr ~ ~[(obs-row:orr 'person/me' 'timezone' s+u.seed now ~ 100 ['calendar' 'zone'] 'calendar')]) /exec)
  =?  tz  ?=(^ seed)  u.seed
  =/  multi=(set @t)  (multi-of:orr schema)
  =/  seen=(map @t @t)
    %-  ~(gas by *(map @t @t))
    %+  murn  ?:(?=([%o *] seen-json) ~(tap by p.seen-json) ~)
    |=([k=@t v=json] ?:(?=([%s *] v) `[k p.v] ~))
  =/  events=(list cal-event:orr)  (events-of:orr u.store.cal)
  =/  plan=event-plan:orr  (plan-events:orr events order.u.cache all multi now seen tz)
  ::  the executor's own events that double another: a cancel proposed
  ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
  =/  strays=(list json)  (plan-strays:orr (events-in:orr u.store.cal &) order.u.cache acts all now)
  =/  stray-ops=(list json)
    %+  turn  strays
    |=(a=json (pairs:enjs:format ~[['op' s+'act'] ['action' (fill-act-as:orr a now 'calendar')]]))
  ;<  n=@ud  bind:m  (file-ops-on (weld ops.plan stray-ops) /exec)
  ;<  ~  bind:m
    ?:  =(seen seen.plan)  (pure:(fiber:fiber:nexus ,~) ~)
    (over:io (rf 0 / %'calendar-seen.json') [[/ %json] [%o (~(run by (prune-seen:orr seen.plan now)) |=(v=@t `json`s+v))]])
  ;<  last=json  bind:m  (read-json (rf 0 / %'calendar-events-last.json'))
  =.  last  (del-key:orr last 'note')
  =/  active=?  |(!=(0 rows.plan) !=(0 made.plan) ?=(^ strays))
  =/  due=(unit @da)  (soonest-start:orr events order.u.cache now)
  =/  saw=(list [@t json])
    :~  ['at' (en-time:orr now)]
        ['events' (numb:enjs:format (lent events))]
        ['due' ?~(due ~ s+(en-iso:orr u.due))]
    ==
  ?:  &(!active ?=([%o *] last) !=(~ p.last))
    ;<  ~  bind:m  (over:io (rf 0 / %'calendar-events-last.json') [[/ %json] [%o (~(gas by p.last) saw)]])
    (pure:m |)
  ;<  ~  bind:m
    %+  over:io  (rf 0 / %'calendar-events-last.json')
    :-  [/ %json]
    %-  pairs:enjs:format
    %+  weld  saw
    ^-  (list [@t json])
    :~  ['acted_at' ?:(active (en-time:orr now) ~)]
        ['made' (numb:enjs:format made.plan)]
        ['rows' (numb:enjs:format rows.plan)]
        ['cancelled' (numb:enjs:format cancelled.plan)]
        ['strays' (numb:enjs:format (lent strays))]
        ['ops' (numb:enjs:format n)]
    ==
  ::  what it wrote is work: the settle inside the filing took the
  ::  beacon's news, so another pass must follow at once
  (pure:m !=(0 n))
::  +calendar-json: the calendar's store as JSON. The store's noun is
::  the calendar's own type, which orrery cannot clam, and a peek with
::  a JSON blot converts in the PEEKING fiber's code namespace (the
::  kernel's +hydrate validates and finds the tube from the peeker's
::  rail), where no calendar marc lives. So the conversion the ball's
::  own JSON route makes is made here by hand: the calendar's compiled
::  marc, fetched from the code namespace that governs the store (found
::  by +code-for, then a %code dart, both read operations under the peek
::  grant), validates the raw noun and grows it to JSON. ~ when any
::  step refuses or crashes.
::
++  calendar-json
  |=  [base=path raw=*]
  =/  m  (fiber:fiber:nexus ,(unit json))
  ^-  form:m
  ;<  ns=(unit path)  bind:m  (code-for base [/mar 'calendar.hoon'])
  ?~  ns  (pure:m ~)
  ;<  mv=(unit vase)  bind:m  (code-soft [%& %& (weld u.ns /mar) %calendar])
  ?~  mv  (pure:m ~)
  =/  mc=(unit marc:tarball)  (mole |.(!<(marc:tarball u.mv)))
  ?~  mc  (pure:m ~)
  (pure:m (mole |.(!<(json ((grow:u.mc [/ %json]) (vale:u.mc raw))))))
::  +code-for: the code namespace that governs a directory and holds a
::  source, found the way the kernel finds it: the directory's sibling
::  /code, then each ancestor's, root /code last, the first that has
::  the source. A %font load did this until develop's kernel dropped
::  it; this builds on both kernels (version 74). A candidate the weir
::  refuses is passed over.
::
++  code-for
  |=  [dir=path src=rail:tarball]
  =/  m  (fiber:fiber:nexus ,(unit path))
  ^-  form:m
  =/  cands=(list path)
    =|  acc=(list path)
    =/  pax=path  dir
    |-
    ?:  (lth (lent pax) 2)  (flop `(list path)`[/code acc])
    $(pax (snip pax), acc [`path`(snoc (snip pax) %code) acc])
  |-
  ?~  cands  (pure:m ~)
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io [%& %& (weld i.cands path.src) name.src] ~)
  ?:  ?=([~ %file *] vw)  (pure:m `i.cands)
  $(cands t.cands)
::  +code-soft: +get-code that answers ~ on a veto instead of failing
::
++  code-soft
  |=  road=road:tarball
  =/  m  (fiber:fiber:nexus ,(unit vase))
  ^-  form:m
  ;<  w=wire  bind:m  (nonce:io /code)
  ;<  ~  bind:m  (send-dart:io %node w road %code ~)
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%skip ~]
      ~  [%wait ~]
      [~ %veto %node * * *]
    ?.(=(w wire.dart.u.in) [%skip ~] [%done ~])
      [~ %code * *]
    ?.  =(w wire.u.in)  [%skip ~]
    ?.  ?=(%| -.res.u.in)  [%done ~]
    ?.(?=(%vase -.p.res.u.in) [%done ~] [%done `vase.p.res.u.in])
  ==
::  +run-mirror-ops: the mirror's ops in order, each writer op filed
::  and settled on its own and each calendar op poked. An adoption is
::  three ops: the act, the approval of the id the act will get, and
::  the todo's mark. The writer refuses an act whose open twin exists,
::  and then the approval names an id that does not exist and the mark
::  would give the todo an id naming no action, so that it is never
::  adopted: after an act the actions are re-read, and when the id is
::  not there the two ops that follow are dropped. An approval refused
::  because policy approved the act already is harmless trail noise.
::
++  run-mirror-ops
  |=  [base=path ops=(list mirror-op:orr) tally=exec-tally]
  =/  m  (fiber:fiber:nexus ,exec-tally)
  ^-  form:m
  ::  how many of the ops ahead belong to the adoption under way
  =/  adopting=@ud  0
  |-
  ?~  ops  (pure:m tally)
  =/  rest=@ud  ?:(=(0 adopting) 0 (dec adopting))
  ?-    -.i.ops
      %writer
    ;<  *  bind:m  (file-ops-on ~[+.i.ops] /exec)
    ?.  =('act' (gs:orr +.i.ops 'op'))
      ?.  =(0 adopting)  $(ops t.ops, adopting rest)
      ::  a status the calendar set closes; a due taken from it does not
      ?.  =('set-action' (gs:orr +.i.ops 'op'))  $(ops t.ops)
      $(ops t.ops, closed.tally +(closed.tally))
    ::  foreign todo adoption emits 1 op; owned todo adoption emits 3 ops
    ::  [act, set-action(approved), calendar(edit-event)]
    =/  rem=(list mirror-op:orr)  t.ops
    ?~  rem
      $(ops t.ops, adopted.tally +(adopted.tally))
    ?.  ?&  ?=(%writer -.i.rem)
            =('set-action' (gs:orr +.i.rem 'op'))
            =('approved' (gs:orr +.i.rem 'status'))
        ==
      $(ops t.ops, adopted.tally +(adopted.tally))
    =/  want=@t  (gs:orr +.i.rem 'id')
    ;<  acts=(list [id=@ta a=action:orr])  bind:m  (load-actions 0)
    ?.  ?=(^ (act-of acts want))  $(ops (slag 2 `(list mirror-op:orr)`rem))
    $(ops t.ops, adopting 2, adopted.tally +(adopted.tally))
  ::
      %calendar
    ;<  err=(unit tang)  bind:m  (poke-calendar base +.i.ops)
    ?^  err
      =/  why=@t  (cat 3 'the calendar refused a poke: ' (tang-head u.err))
      $(ops t.ops, adopting rest, tally (note-once tally why))
    =/  act=@t  (gs:orr +.i.ops 'action')
    ::  the ship's tick is an edit carrying the done (+tick-todo-op)
    =/  tick=?  &(=('edit-event' act) ?=(^ (gn:orr +.i.ops 'done_ms')))
    %=  $
      ops  t.ops
      adopting  rest
      ticked.tally  ?:(tick +(ticked.tally) ticked.tally)
      deleted.tally  ?:(=('del-event' act) +(deleted.tally) deleted.tally)
      moved.tally  ?:(&(=('edit-event' act) !tick =(0 adopting)) +(moved.tally) moved.tally)
    ==
  ==
::  +exec-record: what the pass did, for the page and the owner's eye.
::  A pass that moved nothing (most of them: the beacon moves on every
::  fact, and the wake after a placing is one) keeps the last pass that
::  did, with its acted_at, and moves only the time and what it saw
::  missing or refused, so the card reads as the last thing done, when
::  the executor last looked, and what stands in its way now. The
::  failed list reads newest first.
::
++  exec-record
  |=  t=exec-tally
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  last=json  bind:m  (read-json (rf 0 / %'exec-last.json'))
  =/  active=?  !(tally-idle t)
  =/  saw=(list [@t json])
    :~  ['at' (en-time:orr now)]
        ['missing' a+(turn missing.t |=(x=@t `json`s+x))]
        ['notes' a+(turn (flop notes.t) |=(x=@t `json`s+x))]
    ==
  ?:  &(!active ?=([%o *] last) !=(~ p.last))
    =/  kept=(map @t json)  p.last
    (over:io (rf 0 / %'exec-last.json') [[/ %json] [%o (~(gas by kept) saw)]])
  =/  doc=json
    %-  pairs:enjs:format
    %+  weld  saw
    ^-  (list [@t json])
    :~  ['acted_at' ?:(active (en-time:orr now) ~)]
        ['claimed' (numb:enjs:format claimed.t)]
        ['sent' (numb:enjs:format sent.t)]
        ['placed' (numb:enjs:format placed.t)]
        :-  'failed'
        :-  %a
        %+  turn  failed.t
        |=  [id=@t title=@t note=@t]
        (pairs:enjs:format ~[['id' s+id] ['title' s+title] ['note' s+note]])
        ['ticked' (numb:enjs:format ticked.t)]
        ['deleted' (numb:enjs:format deleted.t)]
        ['moved' (numb:enjs:format moved.t)]
        ['closed' (numb:enjs:format closed.t)]
        ['adopted' (numb:enjs:format adopted.t)]
    ==
  (over:io (rf 0 / %'exec-last.json') [[/ %json] doc])
+$  actor  actor:orr
::  +identify: the owner cookie, else a valid bearer token, else ~. A
::  key's last use is stamped through the writer at most hourly.
::
++  identify
  |=  [req=inbound-request:eyre src=@p our=@p]
  =/  m  (fiber:fiber:nexus ,(unit actor))
  ^-  form:m
  ::  the owner signs as owner (version 114); until then http, and the
  ::  writer's default user, both still read as the owner (+owner-by)
  ?:  &(authenticated.req =(src our))  (pure:m `[& 'owner' ~])
  =/  au=(unit @t)  (get-header:http 'authorization' header-list.request.req)
  ?~  au  (pure:m ~)
  =/  tok=(unit [id=@t secret=@t])  (parse-bearer:orr u.au)
  ?~  tok  (pure:m ~)
  ;<  clients=json  bind:m  (read-json (rf 1 / %'clients.json'))
  =/  c=(unit client:orr)  (de-client:orr (gj:orr clients id.u.tok))
  ?~  c  (pure:m ~)
  ?.  (client-ok:orr u.c secret.u.tok)  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ?.  (client-live:orr u.c now)  (pure:m ~)
  ;<  ow=json  bind:m
    ?:  =('' via.u.c)  (pure:(fiber:fiber:nexus ,json) ~)
    (read-json (rf 1 / %'owners.json'))
  ?.  (via-trusted:orr via.u.c ow)  (pure:m ~)
  ;<  ~  bind:m
    ?.  (touch-due:orr used.u.c now)  (pure:(fiber:fiber:nexus ,~) ~)
    (poke-writer 1 (pairs:enjs:format ~[['op' s+'touch-client'] ['id' s+id.u.c]]))
  (pure:m `[| by.u.c `scope.u.c])
::  ==  keys: the client routes, owner only
::
::  +serve-mint: a new key. The secret is answered once and stored only
::  as a salted hash; the row goes through the writer. The id and the
::  cap are checked here too, so the answer is honest without a read
::  back.
::
++  serve-mint
  |=  [eyre-id=@ta jon=json via=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  req  (de-mint:orr jon)
  ?:  ?=(%| -.req)  (send-err eyre-id 400 p.req)
  =/  name=@t  name.p.req
  =/  who=@t  by.p.req
  =/  sc=scope:orr  sc.p.req
  ;<  clients=json  bind:m  (read-json (rf 1 / %'clients.json'))
  =/  cm=(map @t json)  ?:(?=([%o *] clients) p.clients ~)
  ?:  (gte ~(wyt by cm) max-clients:orr)  (send-err eyre-id 409 'clients: over 50')
  ;<  eny=@uvJ  bind:m  get-entropy:io
  ;<  now=@da  bind:m  get-time:io
  =/  id=@t  (id-of:orr eny)
  ?:  (~(has by cm) id)  (send-err eyre-id 409 'id: taken, try again')
  =/  salt=@t  (scot %uv (end [3 10] (rsh [3 5] eny)))
  =/  secret=@t  (secret-of:orr (rsh [3 15] eny))
  =/  expires=(unit @da)  (bind days.p.req |=(d=@ud (add now (mul d ~d1))))
  =/  c=client:orr  [id name who sc salt (hash-token:orr salt secret) now ~ expires via]
  =/  op=json  (pairs:enjs:format ~[['op' s+'add-client'] ['client' (en-client-row:orr c)]])
  %^  write-then  eyre-id  op
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['id' s+id]
      ['name' s+name]
      ['by' s+who]
      ['scope' (en-scope:orr sc)]
      ['token' s+(rap 3 id '.' secret ~)]
      ['made' (en-time:orr now)]
      ['expires' (en-maybe-time:orr expires)]
  ==
::  +serve-clients: the keys as the owner sees them: no salt, no hash
::
++  serve-clients
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cm=(map @t json)  bind:m  (read-map (rf 1 / %'clients.json'))
  =/  rows=(list json)
    %+  murn  ~(tap by cm)
    |=  [id=@t j=json]
    ^-  (unit json)
    =/  c=(unit client:orr)  (de-client:orr j)
    ?~(c ~ `(en-client-view:orr u.c))
  (send-json eyre-id 200 a+rows)
::  +serve-drop-client: a key revoked by id. A co-owner ship revokes
::  only the keys made through it (version 162)
::
++  serve-drop-client
  |=  [eyre-id=@ta id=@ta via=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  clients=json  bind:m  (read-json (rf 1 / %'clients.json'))
  ?~  (gj:orr clients id)  (send-err eyre-id 404 'no such client')
  ?:  &(!=('' via) !=(via (gs:orr (gj:orr clients id) 'via')))
    (send-err eyre-id 403 'a co-owner ship revokes only the keys made through it')
  =/  op=json  (pairs:enjs:format ~[['op' s+'drop-client'] ['id' s+id]])
  %^  write-then  eyre-id  op
  (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id] ['ok' b+&]]))
++  hidden-for  hidden-for:orr
++  view-of  view-of:orr
++  deny-observe  deny-observe:orr
++  deny-write  deny-write:orr
::  ==  the page
::
::  +serve-file: one of the page's grubs, no-cache so an updated desk
::  shows at the next load
::
++  serve-file
  |=  [eyre-id=@ta name=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  ct=(unit @t)
    ?+  name  ~
      %'orrery.html'  `'text/html; charset=utf-8'
      %'orrery.css'   `'text/css; charset=utf-8'
      %'orrery.js'    `'text/javascript; charset=utf-8'
      %'icon.svg'     `'image/svg+xml'
    ==
  ?~  ct  (send-err eyre-id 404 'no such file')
  ;<  vw=view:nexus  bind:m  (peek:io (rf 1 / name) `[/ %mime])
  ?.  ?=([%file *] vw)  (send-err eyre-id 404 'no such file')
  =/  got=(unit mime)  (mole |.(!<(mime (need-vase:tarball sang.vw))))
  ?~  got  (send-err eyre-id 500 'unreadable file')
  ::  nosniff: each of these files is served with its own type, and
  ::  a browser must not guess a different one out of the bytes. The
  ::  page's script policy is in the page itself (+script-policy), since
  ::  its script is inlined at load: a header could not name its hash
  =/  heads=(list [@t @t])
    :~  ['content-type' u.ct]
        ['cache-control' 'no-cache']
        ['x-content-type-options' 'nosniff']
    ==
  (send-simple:srv eyre-id [[200 heads] `q.u.got])
::  ==  export and import
::
++  json-in
  |=  b=ball:tarball
  ^-  (map @ta json)
  ?~  fil.b  ~
  %-  ~(gas by *(map @ta json))
  %+  murn  ~(tap by contents.u.fil.b)
  |=  [nam=@ta c=[=sang:tarball gain=? bang=(unit tang)]]
  ^-  (unit [@ta json])
  =/  r=(each json tang)  (mule |.(!<(json (need-vase:tarball sang.c))))
  ?.  ?=(%& -.r)  ~
  `[nam p.r]
++  read-json-dir
  |=  [up=@ud dir=path]
  =/  m  (fiber:fiber:nexus ,(map @ta json))
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (rv up dir) ~)
  ?.  ?=([~ %ball *] vw)  (pure:m ~)
  (pure:m (json-in ball.u.vw))
++  read-sub-dirs
  |=  [up=@ud base=path keys=(list @ta)]
  =/  m  (fiber:fiber:nexus ,(map @ta (map @ta json)))
  ^-  form:m
  =|  out=(map @ta (map @ta json))
  |-
  ?~  keys  (pure:m out)
  ;<  sub=(map @ta json)  bind:m  (read-json-dir up (snoc base i.keys))
  $(keys t.keys, out (~(put by out) i.keys sub))
++  read-export-docs
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,(map @ta json))
  ^-  form:m
  =/  todo=(list [@ta json])  export-docs:orr
  =|  out=(map @ta json)
  |-
  ?~  todo  (pure:m out)
  =/  [nam=@ta def=json]  i.todo
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (rf up / nam) ~)
  =/  val=json
    ?.  ?=([~ %file *] vw)  def
    (fall (mole |.(!<(json (need-vase:tarball sang.u.vw)))) def)
  $(todo t.todo, out (~(put by out) nam val))
::  +serve-export: GET /apps/orrery/api/export — owner-only lossless
::  jammed snapshot of the entire instance except active peer shares.
::
++  serve-export
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  our=@p  bind:m  get-our:io
  ;<  now=@da  bind:m  get-time:io
  ;<  bodies=(list loaded:orr)  bind:m  (load-bodies 1)
  ;<  actions=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  ;<  docs=(map @ta json)  bind:m  (read-export-docs 1)
  ;<  dirs=(map @ta (map @ta json))  bind:m  (read-sub-dirs 1 / export-dirs:orr)
  ;<  verdicts=(map @ta (map @ta json))  bind:m  (read-sub-dirs 1 /verdicts verdict-readers:orr)
  ;<  browsing=(map @ta (map @ta json))  bind:m  (read-sub-dirs 1 /browsing browsing-dirs:orr)
  ;<  log-j=json  bind:m  (read-json (rf 1 /tr %log))
  =/  log=json  ?:(?=([%a *] log-j) log-j [%a ~])
  =/  b=bundle:orr
    [%1 our now version:orr bodies actions docs dirs verdicts browsing log]
  =/  raw=@  (jam-bundle:orr b)
  =/  ship-t=@t  (crip (slag 1 (trip (scot %p our))))
  =/  day=@t  (end [3 10] (en-iso:orr now))
  =/  disp=@t  (rap 3 'attachment; filename="orrery-' ship-t '-' day '.jam"' ~)
  =/  heads=(list [@t @t])
    :~  ['content-type' 'application/octet-stream']
        ['content-disposition' disp]
        ['cache-control' 'no-store']
    ==
  (send-simple:srv eyre-id [[200 heads] `[(met 3 raw) raw]])
::  +serve-import: POST /apps/orrery/api/import — owner-only full
::  restore from a jammed export bundle. Pass ?dry=1 to inspect and
::  receive a confirm token, then POST again with ?confirm=<token>.
::
++  serve-import
  |=  [eyre-id=@ta body=(unit octs) args=quay:eyre]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  body  (send-err eyre-id 400 'empty body')
  =/  got=(each bundle:orr @t)  (cue-bundle:orr q.u.body)
  ?:  ?=(%| -.got)  (send-err eyre-id 400 p.got)
  =/  b=bundle:orr  p.got
  ;<  our=@p  bind:m  get-our:io
  ;<  now=@da  bind:m  get-time:io
  ;<  cur-bodies=(list loaded:orr)  bind:m  (load-bodies 1)
  ;<  cur-actions=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  =/  have-b=@ud  (lent cur-bodies)
  =/  have-a=@ud  (lent cur-actions)
  =/  confirm=@t  (bundle-confirm:orr b our have-b have-a)
  =/  dry=?  =('1' (fall (get-key:kv:html-utils 'dry' args) ''))
  ?:  dry
    (send-json eyre-id 200 (en-bundle-summary:orr b have-b have-a confirm))
  =/  said=@t  (fall (get-key:kv:html-utils 'confirm' args) '')
  ?.  =(said confirm)
    (send-err eyre-id 400 'confirm: the dry run token is missing or stale')
  =/  rb=bundle:orr  (rewrite-bundle:orr b our now)
  ;<  err=(unit tang)  bind:m
    (poke-soft:io (rf 1 / %'main.sig') [[/orrery %bundle] rb])
  ?^  err  (send-err eyre-id 500 'the writer refused the poke')
  ::  wait for main.sig to finish do-import before answering HTTP 200
  ;<  serr=(unit tang)  bind:m
    (poke-soft:io (rf 1 / %'main.sig') [[/ %json] (pairs:enjs:format ~[['op' s+'sync']])])
  ?^  serr  (send-err eyre-id 500 'the writer failed during import')
  ;<  last=json  bind:m  (read-json (rf 1 /tr %last))
  ?.  &(=('import' (gs:orr last 'op')) =([%b &] (gj:orr last 'ok')))
    (send-err eyre-id 500 ?:(=('' (gs:orr last 'why')) 'import did not complete' (gs:orr last 'why')))
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['ok' b+&]
      ['from_ship' s+(scot %p from.rb)]
      ['to_ship' s+(scot %p our)]
      ['bodies' (numb:enjs:format (lent bodies.rb))]
      ['observations' (numb:enjs:format (bundle-obs-count:orr bodies.rb))]
      ['actions' (numb:enjs:format (lent actions.rb))]
      ['docs' (numb:enjs:format ~(wyt by docs.rb))]
  ==
++  bodies-bole
  |=  all=(list loaded:orr)
  ^-  bole:tarball
  =|  kinds=(map @ta (map @ta bole:tarball))
  |-
  ?~  all
    =/  kdir=(map @ta bole:tarball)
      (~(run by kinds) |=(sm=(map @ta bole:tarball) ^-(bole:tarball [`[~ ~ %.n ~] sm])))
    [`[~ ~ %.n ~] kdir]
  =/  pk  (parse-bid:orr id.i.all)
  ?~  pk  $(all t.all)
  =/  obs-files=(map @ta [=bask:tarball gain=?])
    %-  ~(gas by *(map @ta [=bask:tarball gain=?]))
    %+  turn  rows.i.all
    |=  r=row:orr
    ^-  [@ta [=bask:tarball gain=?]]
    [id.r [[[/orrery %obs] `stored-obs:orr`[%1 obs.r]] %.n]]
  =/  obs-b=bole:tarball  [`[~ ~ %.n obs-files] ~]
  =/  bf=(map @ta [=bask:tarball gain=?])
    (malt ~[[%body [[[/orrery %body] `stored-body:orr`[%2 body.i.all]] %.y]]])
  =/  slug-b=bole:tarball  [`[~ ~ %.n bf] (malt ~[[%obs obs-b]])]
  =/  sm=(map @ta bole:tarball)  (fall (~(get by kinds) kind.u.pk) ~)
  $(all t.all, kinds (~(put by kinds) kind.u.pk (~(put by sm) slug.u.pk slug-b)))
++  actions-bole
  |=  acts=(list [id=@ta a=action:orr])
  ^-  bole:tarball
  =/  files=(map @ta [=bask:tarball gain=?])
    %-  ~(gas by *(map @ta [=bask:tarball gain=?]))
    %+  turn  acts
    |=  [id=@ta a=action:orr]
    ^-  [@ta [=bask:tarball gain=?]]
    [id [[[/orrery %action] `stored-action:orr`[%2 a]] %.y]]
  [`[~ ~ %.n files] ~]
++  json-bole
  |=  m=(map @ta json)
  ^-  bole:tarball
  =/  files=(map @ta [=bask:tarball gain=?])
    (~(run by m) |=(j=json ^-([=bask:tarball gain=?] [[[/ %json] j] %.n])))
  [`[~ ~ %.n files] ~]
++  nested-json-bole
  |=  [keys=(list @ta) m=(map @ta (map @ta json))]
  ^-  bole:tarball
  =/  sub=(map @ta bole:tarball)
    %-  ~(gas by *(map @ta bole:tarball))
    %+  turn  keys
    |=  k=@ta
    ^-  [@ta bole:tarball]
    [k (json-bole (fall (~(get by m) k) ~))]
  [`[~ ~ %.n ~] sub]
++  replace-dir
  |=  [dir=path b=bole:tarball]
  =/  m  (fiber:fiber:nexus ,(unit tang))
  ^-  form:m
  ;<  *  bind:m  (cull-soft:io (rv 0 dir))
  (make-soft:io (rv 0 dir) &+b)
++  clear-inbox-dir
  |=  dir=path
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io (rv 0 dir) ~)
  ?.  ?=([~ %ball *] vw)  (pure:m ~)
  ?~  fil.ball.u.vw  (pure:m ~)
  =/  names=(list @ta)  (skip ~(tap in ~(key by contents.u.fil.ball.u.vw)) |=(n=@ta =(%rev n)))
  |-
  ?~  names  (pure:m ~)
  ;<  *  bind:m  (cull-soft:io (rf 0 dir i.names))
  $(names t.names)
++  put-export-docs
  |=  docs=(map @ta json)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  todo=(list [@ta json])  export-docs:orr
  |-
  ?~  todo  (pure:m ~)
  =/  [nam=@ta def=json]  i.todo
  ;<  ~  bind:m  (over:io (rf 0 / nam) [[/ %json] (fall (~(get by docs) nam) def)])
  $(todo t.todo)
++  clear-share-docs
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  todo=(list @ta)  share-docs:orr
  |-
  ?~  todo  (pure:m ~)
  ;<  ~  bind:m  (over:io (rf 0 / i.todo) [[/ %json] [%o ~]])
  $(todo t.todo)
++  replace-export-dirs
  |=  dirs=(map @ta (map @ta json))
  =/  m  (fiber:fiber:nexus ,(unit tang))
  ^-  form:m
  =/  todo=(list @ta)  export-dirs:orr
  |-
  ?~  todo  (pure:m ~)
  ::  M2: preserve /dumps/%rev so dump.sig stays subscribed across import
  ?:  =(%dumps i.todo)
    ;<  ~  bind:m  (clear-inbox-dir /dumps)
    =/  items=(list [@ta json])  ~(tap by (fall (~(get by dirs) %dumps) ~))
    ;<  err=(unit tang)  bind:m
      =/  n  (fiber:fiber:nexus ,(unit tang))
      |-  ^-  form:n
      ?~  items  (pure:n ~)
      ?:  =(%rev -.i.items)  $(items t.items)
      ;<  e=(unit tang)  bind:n  (make-soft:io (rf 0 /dumps -.i.items) |+[[[/ %json] +.i.items] ~])
      ?^  e  (pure:n e)
      $(items t.items)
    ?^  err  (pure:m err)
    ;<  now=@da  bind:m  get-time:io
    ;<  ~  bind:m  (over:io (rf 0 /dumps %rev) [[/ %json] (numb:enjs:format (ms-of:orr now))])
    $(todo t.todo)
  ;<  err=(unit tang)  bind:m  (replace-dir /[i.todo] (json-bole (fall (~(get by dirs) i.todo) ~)))
  ?^  err  (pure:m err)
  $(todo t.todo)
++  do-import
  |=  b=bundle:orr
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  e1=(unit tang)  bind:m  (replace-dir /bodies (bodies-bole bodies.b))
  ?^  e1  (refuse 'import' (cat 3 'bodies write failed: ' (tang-head u.e1)))
  ;<  e2=(unit tang)  bind:m  (replace-dir /actions (actions-bole actions.b))
  ?^  e2  (refuse 'import' (cat 3 'actions write failed: ' (tang-head u.e2)))
  ;<  e3=(unit tang)  bind:m  (replace-export-dirs dirs.b)
  ?^  e3  (refuse 'import' (cat 3 'dirs write failed: ' (tang-head u.e3)))
  ;<  e4=(unit tang)  bind:m  (replace-dir /verdicts (nested-json-bole verdict-readers:orr verdicts.b))
  ?^  e4  (refuse 'import' (cat 3 'verdicts write failed: ' (tang-head u.e4)))
  ;<  e5=(unit tang)  bind:m  (replace-dir /browsing (nested-json-bole browsing-dirs:orr browsing.b))
  ?^  e5  (refuse 'import' (cat 3 'browsing write failed: ' (tang-head u.e5)))
  ;<  *  bind:m  (replace-dir /feeds empty-dir:loader)
  ;<  *  bind:m  (replace-dir /outbox empty-dir:loader)
  ;<  *  bind:m  (replace-dir /refining empty-dir:loader)
  ;<  ~  bind:m  (clear-inbox-dir /telegram-inbox)
  ;<  ~  bind:m  (clear-inbox-dir /read-inbox)
  ;<  ~  bind:m  (clear-inbox-dir /browsing-inbox)
  ;<  ~  bind:m  (put-export-docs docs.b)
  ;<  ~  bind:m  clear-share-docs
  ;<  ~  bind:m  upgrade-schema
  ;<  ~  bind:m  strip-generator
  ;<  ~  bind:m  (over:io (rf 0 / %'current.noun') [[/orrery %current] [%0 ~]])
  ;<  ~  bind:m  (over:io (rf 0 / %'rise.json') [[/ %json] [%o ~]])
  ;<  ~  bind:m  (over:io (rf 0 / %'model-down.json') [[/ %json] [%o ~]])
  ;<  ~  bind:m  (over:io (rf 0 /tr %inbox) [[/ %json] [%a ~]])
  ;<  ~  bind:m  (over:io (rf 0 /tr %log) [[/ %json] log.b])
  =/  msg=@t
    %:  rap  3
      'from '  (scot %p from.b)  ': '
      (scot %ud (lent bodies.b))  ' bodies, '
      (scot %ud (bundle-obs-count:orr bodies.b))  ' obs, '
      (scot %ud (lent actions.b))  ' actions'
      ~
    ==
  ;<  ~  bind:m  (note 'import' & msg)
  (pure:m &)
::  ==  %reins inference backend (subscription-first AI routing)
::
++  model-ready
  |=  [up=@ud cfg=config:orr]
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ?.  =('' api-key.cfg)  (pure:m &)
  ;<  rj=json  bind:m  (read-json (rf up / %'reins.json'))
  (pure:m enabled:(de-reins-config:orr rj))
++  call-model
  |=  [up=@ud cfg=config:orr sys=@t parts=(list @t) dur=@dr wire=@tas]
  =/  m  (fiber:fiber:nexus ,[status=@ud body=@t secs=@ud])
  ^-  form:m
  ;<  rj=json  bind:m  (read-json (rf up / %'reins.json'))
  =/  rc=reins-config:orr  (de-reins-config:orr rj)
  ?.  enabled.rc
    (post-json (cat 3 url.cfg '/chat/completions') api-key.cfg (chat-body-with:orr cfg sys parts) dur wire)
  ::  M9: cap interactive web-request turns more tightly than background passes
  =/  cap=@dr  ?:(?=(?(%instruct %refine) wire) ~s90 ~m4)
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m  (reins-complete up rc sys parts (min dur cap))
  ::  H1: for structured JSON callers, verify the Reins answer parses as JSON
  ::  before treating 200 as success so error prose falls back to OpenRouter
  =/  need-json=?  ?=(?(%model %reader %dump %instruct %refine %reins-work) wire)
  =/  ok-reins=?
    ?.  =(200 status.got)  |
    =/  ans  (answer-of:orr (fall (de:json:html body.got) [%o ~]))
    ?:  ?=(%| -.ans)  |
    ?.  need-json  &
    ?=(^ (parse-answer:orr text.p.ans))
  ?:  ok-reins  (pure:m got)
  =/  err-got=[status=@ud body=@t secs=@ud]
    ::  422 distinguishes prompt-specific non-JSON output from transient
    ::  transport/outage errors (status 0)
    ?:  =(200 status.got)  [422 'reins returned non-JSON output' secs.got]
    got
  ?:  &(fallback-openrouter.rc !=('' api-key.cfg))
    (post-json (cat 3 url.cfg '/chat/completions') api-key.cfg (chat-body-with:orr cfg sys parts) dur wire)
  (pure:m err-got)
++  reins-poke
  |=  [our=@p host=@p cmd=json]
  =/  m  (fiber:fiber:nexus ,(unit @t))
  ^-  form:m
  ::  C1: poke %reins with %json (builtin /mar/clay/base/json.hoon marc)
  (gall-poke-wait our %reins %json (reins-do-json:orr host cmd))
++  reins-teardown
  |=  [up=@ud our=@p host=@p key=@uv]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  sid-j=json  (reins-sid-json:orr our key)
  ;<  *  bind:m  (reins-poke our host (pairs:enjs:format ~[['action' s+'end-session'] ['sid' sid-j]]))
  ;<  t0=@da  bind:m  get-time:io
  ;<  ~  bind:m  (wait:io (add t0 ~s2))
  ;<  e1=(unit @t)  bind:m  (reins-poke our host (pairs:enjs:format ~[['action' s+'forget-session'] ['sid' sid-j]]))
  ::  M3: retry forget once if the session was still winding down after 2s
  ;<  ~  bind:m
    =/  p  (fiber:fiber:nexus ,~)
    ?~  e1  (pure:p ~)
    ;<  t1=@da  bind:p  get-time:io
    ;<  ~  bind:p  (wait:io (add t1 ~s3))
    ;<  *  bind:p  (reins-poke our host (pairs:enjs:format ~[['action' s+'forget-session'] ['sid' sid-j]]))
    (pure:p ~)
  ;<  act=json  bind:m  (read-json (rf up / %'reins-active.json'))
  ;<  *  bind:m  (over-as-soft:io (rf up / %'reins-active.json') [[/ %json] (reins-active-del:orr act key)] [/ %json])
  (pure:m ~)
++  reins-reap-stale
  |=  [up=@ud our=@p]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  ;<  act=json  bind:m  (read-json (rf up / %'reins-active.json'))
  =/  stale=(list reins-active-entry:orr)  (reins-active-stale:orr act now ~m6)
  |-  ^-  form:m
  ?~  stale  (pure:m ~)
  ;<  ~  bind:m  (reins-teardown up our host.i.stale key.i.stale)
  $(stale t.stale)
++  reins-live
  =/  m  (fiber:fiber:nexus ,(unit ?))
  ^-  form:m
  (scry-loob /gu/reins/$)
++  reins-resolve
  |=  cfg=reins-config:orr
  =/  m  (fiber:fiber:nexus ,(each [host=@p agent=@ta] @t))
  ^-  form:m
  ;<  live=(unit ?)  bind:m  reins-live
  ?~  live  (pure:m [%| 'the /sys/scry/ road is refused'])
  ?.  u.live  (pure:m [%| '%reins is not installed on this ship'])
  ;<  disp=(each json @t)  bind:m  (scry-json /gx/reins/dispatch/json)
  ;<  devs=(each json @t)  bind:m  (scry-json /gx/reins/devices/json)
  =/  dj=json  ?:(?=(%& -.disp) p.disp [%o ~])
  =/  dv=json  ?:(?=(%& -.devs) p.devs [%o ~])
  =/  cands=(list @p)  (reins-candidate-hosts:orr cfg dj dv)
  ?:  =(~ cands)  (pure:m [%| 'no online %reins host available'])
  |-  ^-  form:m
  ?~  cands  (pure:m [%| 'no online %reins host with a running harness'])
  ;<  inv=(each json @t)  bind:m  (scry-json /gx/reins/inventory/(scot %p i.cands)/json)
  ?:  ?=(%| -.inv)  $(cands t.cands)
  =/  ag=(unit @ta)  (reins-pick-agent:orr agent.cfg p.inv)
  ?~  ag  $(cands t.cands)
  (pure:m [%& i.cands u.ag])
++  reins-complete
  |=  [up=@ud cfg=reins-config:orr sys=@t parts=(list @t) dur=@dr]
  =/  m  (fiber:fiber:nexus ,[status=@ud body=@t secs=@ud])
  ^-  form:m
  ;<  t0=@da  bind:m  get-time:io
  ;<  our=@p  bind:m  get-our:io
  ;<  tgt=(each [host=@p agent=@ta] @t)  bind:m  (reins-resolve cfg)
  ?:  ?=(%| -.tgt)  (pure:m [0 (cat 3 'reins: ' p.tgt) 0])
  ::  M3: reap any leaked ephemeral session from a previous interrupted run
  ;<  ~  bind:m  (reins-reap-stale up our)
  =/  host=@p  host.p.tgt
  =/  agent=@ta  agent.p.tgt
  ;<  eny=@uvJ  bind:m  get-entropy:io
  =/  raw-k=@  (end [3 8] eny)
  =/  key=@uv  ?:(=(0 raw-k) 0v1 `@uv`raw-k)
  =/  sid-j=json  (reins-sid-json:orr our key)
  =/  opts=@t  (reins-start-opts:orr cfg)
  ;<  act=json  bind:m  (read-json (rf up / %'reins-active.json'))
  ;<  *  bind:m
    %:  over-as-soft:io  (rf up / %'reins-active.json')
      [[/ %json] (reins-active-put:orr act key host t0)]
      [/ %json]
    ==
  =/  start-cmd=json
    %-  pairs:enjs:format
    :~  ['action' s+'start-session']
        ['sid' sid-j]
        ['agentId' s+agent]
        ['cwd' s+'']
        ['opts' s+opts]
    ==
  ;<  e1=(unit @t)  bind:m  (reins-poke our host start-cmd)
  ?^  e1
    ::  M3: always tear down even when start-session timed out
    ;<  ~  bind:m  (reins-teardown up our host key)
    ;<  t1=@da  bind:m  get-time:io
    (pure:m [0 (cat 3 'reins start-session failed: ' u.e1) (div (sub t1 t0) ~s1)])
  =/  prompt=@t  (reins-prompt-text:orr sys parts)
  =/  turn-cmd=json
    %-  pairs:enjs:format
    :~  ['action' s+'send-turn']
        ['sid' sid-j]
        ['text' s+prompt]
    ==
  ;<  e2=(unit @t)  bind:m  (reins-poke our host turn-cmd)
  ?^  e2
    ;<  ~  bind:m  (reins-teardown up our host key)
    ;<  t1=@da  bind:m  get-time:io
    (pure:m [0 (cat 3 'reins send-turn failed: ' u.e2) (div (sub t1 t0) ~s1)])
  =/  deadline=@da  (add t0 (max ~s30 dur))
  =/  seq=@ud  0
  =/  txt=@t  ''
  =/  work=?  |
  =/  usg=(unit json)  ~
  ;<  res=[txt=@t usg=(unit json) err=(unit @t)]  bind:m
    =/  n  (fiber:fiber:nexus ,[txt=@t usg=(unit json) err=(unit @t)])
    |-  ^-  form:n
    ;<  now=@da  bind:n  get-time:io
    ?:  (gte now deadline)
      (pure:n [txt usg `'reins turn timed out'])
    ;<  ~  bind:n  (wait:io (add now ~s2))
    ;<  lg=(each json @t)  bind:n
      (scry-json /gx/reins/session/(scot %p our)/(scot %uv key)/log/(scot %ud seq)/json)
    ?.  ?=(%& -.lg)  $
    =/  f  (reins-fold-log:orr p.lg seq txt work usg)
    ;<  ~  bind:n
      =/  p  (fiber:fiber:nexus ,~)
      =/  ps=(list @t)  perm-ids.f
      |-  ^-  form:p
      ?~  ps  (pure:p ~)
      =/  deny-cmd=json
        %-  pairs:enjs:format
        :~  ['action' s+'answer-permission']
            ['sid' sid-j]
            ['reqId' s+i.ps]
            ['verdict' s+'deny']
        ==
      ;<  *  bind:p  (reins-poke our host deny-cmd)
      $(ps t.ps)
    ?^  failed.f  (pure:n [text.f usage.f failed.f])
    ?:  done.f    (pure:n [text.f usage.f ~])
    $(seq next-seq.f, txt text.f, work saw-work.f, usg usage.f)
  ::  always tear down the ephemeral session cleanly so Reins stays tidy
  ;<  ~  bind:m  (reins-teardown up our host key)
  ;<  t1=@da  bind:m  get-time:io
  =/  secs=@ud  (div (sub t1 t0) ~s1)
  ::  map only allowlisted prompt-specific turn failures to 422 via
  ::  reins-err-status; every other error stays status 0
  ?^  err.res  (pure:m [(reins-err-status:orr u.err.res) (cat 3 'reins: ' u.err.res) secs])
  ?:  =('' (trim-cord:orr txt.res))  (pure:m [422 'reins returned an empty answer' secs])
  (pure:m [200 (reins-wrap-chat-resp:orr txt.res usg.res) secs])
++  do-set-reins
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  doc=json  (gj:orr jon 'doc')
  ?.  ?=([%o *] doc)  (refuse 'set-reins' 'doc: expected an object')
  =/  cfg=reins-config:orr  (de-reins-config:orr doc)
  ?:  &(!=('' host.cfg) ?=(~ (slaw %p host.cfg)))
    (refuse 'set-reins' 'host: expected a @p ship name or blank')
  ;<  ~  bind:m  (over:io (rf 0 / %'reins.json') [[/ %json] (en-reins-config:orr cfg)])
  ;<  ~  bind:m  (note 'set-reins' & ?:(enabled.cfg 'enabled' 'disabled'))
  (pure:m |)
++  serve-reins
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  rj=json  bind:m  (read-json (rf 1 / %'reins.json'))
  =/  cfg=reins-config:orr  (de-reins-config:orr rj)
  ;<  live=(unit ?)  bind:m  reins-live
  =/  avail=?  =(`& live)
  ;<  [hosts=(list json) active=json note=@t]  bind:m
    =/  n  (fiber:fiber:nexus ,[(list json) json @t])
    ?~  live  (pure:n [~ ~ 'the /sys/scry/ road is refused'])
    ?.  u.live  (pure:n [~ ~ '%reins is not installed on this ship'])
    ;<  disp=(each json @t)  bind:n  (scry-json /gx/reins/dispatch/json)
    ;<  devs=(each json @t)  bind:n  (scry-json /gx/reins/devices/json)
    =/  dj=json  ?:(?=(%& -.disp) p.disp [%o ~])
    =/  dv=json  ?:(?=(%& -.devs) p.devs [%o ~])
    =/  cands=(list @p)  (reins-candidate-hosts:orr cfg(host '') dj dv)
    ;<  rows=(list json)  bind:n
      =/  rn  (fiber:fiber:nexus ,(list json))
      =/  xs=(list @p)  cands
      =|  out=(list json)
      |-  ^-  form:rn
      ?~  xs  (pure:rn (flop out))
      ;<  inv=(each json @t)  bind:rn  (scry-json /gx/reins/inventory/(scot %p i.xs)/json)
      =/  ij=json  ?:(?=(%& -.inv) p.inv [%o ~])
      =/  ags=(list json)  (murn (ga:orr ij 'agents') |=(a=json =/(id (gs:orr a 'id') ?:(=('' id) ~ `s+id))))
      =/  row=json
        %-  pairs:enjs:format
        :~  ['ship' s+(scot %p i.xs)]
            ['harness' s+(gs:orr ij 'harness')]
            ['agents' a+ags]
        ==
      $(xs t.xs, out [row out])
    ;<  tgt=(each [host=@p agent=@ta] @t)  bind:n  (reins-resolve cfg)
    =/  act-j=json
      ?:  ?=(%| -.tgt)  ~
      (pairs:enjs:format ~[['host' s+(scot %p host.p.tgt)] ['agent' s+agent.p.tgt]])
    (pure:n [rows act-j ?:(?=(%| -.tgt) p.tgt '')])
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['config' (en-reins-config:orr cfg)]
      ['available' b+avail]
      ['hosts' a+hosts]
      ['active_target' active]
      ['note' s+note]
  ==
++  serve-set-reins
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  =/  cfg=reins-config:orr  (de-reins-config:orr jon)
  ?:  &(!=('' host.cfg) ?=(~ (slaw %p host.cfg)))
    (send-err eyre-id 400 'host: expected a @p ship name or blank')
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'set-reins'] ['doc' (en-reins-config:orr cfg)]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['config' (en-reins-config:orr cfg)]]))
++  serve-reins-test
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  rj=json  bind:m  (read-json (rf 1 / %'reins.json'))
  =/  cfg=reins-config:orr  (de-reins-config:orr rj)
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    (reins-complete 1 cfg 'You are testing connectivity.' ~['Reply with exactly: OK'] ~s60)
  ?.  =(200 status.got)
    %^  send-json  eyre-id  200
    (pairs:enjs:format ~[['ok' b+|] ['error' s+body.got] ['secs' (numb:enjs:format secs.got)]])
  =/  ans  (answer-of:orr (fall (de:json:html body.got) [%o ~]))
  =/  txt=@t  ?:(?=(%& -.ans) text.p.ans '')
  %^  send-json  eyre-id  200
  (pairs:enjs:format ~[['ok' b+&] ['text' s+(cut-utf8:orr txt 200)] ['secs' (numb:enjs:format secs.got)]])
::  ==  text dump auto-routing & clarification pipeline
::
++  do-drop-dump
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  ?:  |(=('' id) =('rev' id) !((sane %ta) id))  (refuse 'drop-dump' 'bad dump id')
  ;<  ex=?  bind:m  (peek-exists:io (rf 0 /dumps `@ta`id))
  ?.  ex  (refuse 'drop-dump' 'no such dump')
  ;<  *  bind:m  (cull-soft:io (rf 0 /dumps `@ta`id))
  ;<  ~  bind:m  (note 'drop-dump' & id)
  (pure:m |)
++  serve-dumps
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  docs=(map @ta json)  bind:m  (read-json-dir 1 /dumps)
  =/  names=(list @ta)
    (sort (skip ~(tap in ~(key by docs)) |=(n=@ta =(%rev n))) |=([a=@ta b=@ta] (aor b a)))
  =/  items=(list json)
    %+  murn  (scag 50 names)
    |=  n=@ta
    ^-  (unit json)
    =/  j=(unit json)  (~(get by docs) n)
    ?~  j  ~
    `(dump-list-item:orr u.j)
  (send-json eyre-id 200 a+items)
++  serve-dump-one
  |=  [eyre-id=@ta id=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?:  |(=('' id) =(%rev id))  (send-err eyre-id 400 'bad dump id')
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 /dumps id))
  ?.  ex  (send-err eyre-id 404 'no such dump')
  ;<  doc=json  bind:m  (read-json (rf 1 /dumps id))
  (send-json eyre-id 200 doc)
++  serve-post-dump
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  =/  text=@t  (trim-cord:orr (gs:orr jon 'text'))
  ?:  =('' text)  (send-err eyre-id 400 'text: required')
  ?:  (gth (met 3 text) 262.144)  (send-err eyre-id 413 'text: over 256 KB')
  =/  title=@t  (cut-utf8:orr (trim-cord:orr (gs:orr jon 'title')) 140)
  =/  kind=@t
    =/  k=@t  (trim-cord:orr (gs:orr jon 'kind'))
    ?:(|(=('transcript' k) =('chat-log' k) =('notes' k) =('email' k)) k 'notes')
  =/  target=@t  (trim-cord:orr (gs:orr jon 'target'))
  =/  speaker=@t  (cut-utf8:orr (trim-cord:orr (gs:orr jon 'speaker')) 140)
  =/  said-at=@t  (cut-utf8:orr (trim-cord:orr (gs:orr jon 'said_at')) 40)
  =/  source=@t  (cut-utf8:orr (trim-cord:orr (gs:orr jon 'source')) 300)
  =/  facts-only=?  ?=([%b %.y] (gj:orr jon 'facts_only'))
  ;<  tok=?  bind:m
    ?:  =('' target)  (pure:(fiber:fiber:nexus ,?) &)
    =/  pk  (parse-bid:orr target)
    ?~  pk  (pure:(fiber:fiber:nexus ,?) |)
    (peek-exists:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body))
  ?.  tok  (send-err eyre-id 404 (cat 3 'no such target body ' target))
  ;<  now=@da  bind:m  get-time:io
  =/  id=@ta  `@ta`(rap 3 (crip ((d-co:co 13) (ms-of:orr now))) '-' (scot %ux (end [3 4] (sham text now))) ~)
  =/  tlen=@ud  (met 3 text)
  =/  doc=json
    %-  pairs:enjs:format
    :~  ['id' s+id]
        ['created' s+(en-iso:orr now)]
        ['updated' s+(en-iso:orr now)]
        ['title' s+title]
        ['kind' s+kind]
        ['text' s+text]
        ['target_hint' s+target]
        ['speaker' s+speaker]
        ['said_at' s+said-at]
        ['source' s+source]
        ['facts_only' b+facts-only]
        ['status' s+'processing']
        ['target' s+'']
        ['created_situation' b+|]
        ['summary' s+'']
        ['question' s+'']
        ['candidates' [%a ~]]
        ['suggested_new' [%o ~]]
        ['pending_obs' [%a ~]]
        ['pending_acts' [%a ~]]
        ['filed_obs' (numb:enjs:format 0)]
        ['filed_acts' (numb:enjs:format 0)]
        ['truncated' b+(gth tlen 28.000)]
        ['truncated_bytes' (numb:enjs:format tlen)]
        ['sending' b+|]
        ['crashes' (numb:enjs:format 0)]
        ['error' s+'']
    ==
  ::  Low 8: report 500 if writing the dump grub fails
  ;<  err=(unit tang)  bind:m  (make-soft:io (rf 1 /dumps id) |+[[[/ %json] doc] ~])
  ?^  err  (send-err eyre-id 500 'failed to save dump')
  ;<  ~  bind:m  (over:io (rf 1 /dumps %rev) [[/ %json] (numb:enjs:format (ms-of:orr now))])
  (send-json eyre-id 202 (pairs:enjs:format ~[['ok' b+&] ['id' s+id] ['status' s+'processing'] ['truncated' b+(gth tlen 28.000)]]))
++  dump-commit
  |=  $:  up=@ud
          target=bid:orr
          dump-id=@ta
          kind=@t
          title=@t
          summary=@t
          new-body=(unit [body=json obs=(list json)])
          obs=(list json)
          acts=(list json)
          known=(set @t)
          policy=json
          facts-only=?
          now=@da
      ==
  =/  m  (fiber:fiber:nexus ,[ok=? n-obs=@ud n-acts=@ud])
  ^-  form:m
  =/  re  (rebind-dump-ops:orr target dump-id kind title summary obs acts known policy facts-only now)
  =/  bs=(list json)  ?~(new-body ~ ~[body.u.new-body])
  =/  all-obs=(list json)  ?~(new-body obs.re (weld obs.u.new-body obs.re))
  =/  op1=json  (pairs:enjs:format ~[['op' s+'observe'] ['bodies' a+bs] ['observations' a+all-obs]])
  ;<  e1=(unit tang)  bind:m  (poke-soft:io (rf up / %'main.sig') [[/ %json] op1])
  ?^  e1  (pure:m [| 0 0])
  ;<  e2=(unit tang)  bind:m
    =/  p  (fiber:fiber:nexus ,(unit tang))
    ?~  acts.re  (pure:p ~)
    (poke-soft:io (rf up / %'main.sig') [[/ %json] (pairs:enjs:format ~[['op' s+'acts'] ['actions' a+acts.re]])])
  ?^  e2  (pure:m [| (lent all-obs) 0])
  ;<  ~  bind:m  (writer-sync up)
  (pure:m [& (lent all-obs) (lent acts.re)])
::  H2: atomic dump assignment inside the writer so double-clicks can never double-file
++  do-assign-dump
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  id=@t  (gs:orr jon 'id')
  ?:  |(=('' id) =('rev' id) !((sane %ta) id))  (refuse 'assign-dump' 'bad dump id')
  =/  did=@ta  `@ta`id
  ;<  ex=?  bind:m  (peek-exists:io (rf 0 /dumps did))
  ?.  ex  (refuse 'assign-dump' 'no such dump')
  ;<  doc=json  bind:m  (read-json (rf 0 /dumps did))
  ?.  =('needs_target' (gs:orr doc 'status'))
    (refuse 'assign-dump' 'dump is not waiting for a target')
  ;<  now=@da  bind:m  get-time:io
  =/  nonce=@t  (gs:orr jon 'nonce')
  =/  create-new=?  ?=([%b %.y] (gj:orr jon 'create_new'))
  =/  kind=@t  (gs:orr doc 'kind')
  =/  title=@t  (gs:orr doc 'title')
  =/  summary=@t  (gs:orr doc 'summary')
  =/  p-obs=(list json)  (ga:orr doc 'pending_obs')
  =/  p-acts=(list json)  (ga:orr doc 'pending_acts')
  ;<  resolved=(each [target=bid:orr new-body=(unit [body=json obs=(list json)])] @t)  bind:m
    =/  n  (fiber:fiber:nexus ,(each [target=bid:orr new-body=(unit [body=json obs=(list json)])] @t))
    ?.  create-new
      =/  tgt=@t  (trim-cord:orr (gs:orr jon 'target'))
      =/  pk  (parse-bid:orr tgt)
      ?~  pk  (pure:n [%| 'target: expected a valid body id'])
      ;<  bex=?  bind:n  (peek-exists:io (rf 0 (body-dir kind.u.pk slug.u.pk) %body))
      ?.  bex  (pure:n [%| (cat 3 'no such body ' tgt)])
      (pure:n [%& tgt ~])
    =/  nm=@t  (cut-utf8:orr (trim-cord:orr (gs:orr jon 'name')) 120)
    ?:  =('' nm)  (pure:n [%| 'name: required to create a new situation'])
    =/  sp-in=@t  (trim-cord:orr (gs:orr jon 'sphere'))
    =/  sp=(unit @t)  ?:(=('' sp-in) ~ (sphere-of:orr s+sp-in))
    ?:  &(!=('' sp-in) ?=(~ sp))  (pure:n [%| 'sphere: bad sphere'])
    =/  base=@t  (slug:orr nm)
    =/  slg0=@t  ?:(&(!=('' base) (ok-slug:orr base)) base (cat 3 'dump-' (crip (hex8:orr [nm now]))))
    ;<  col=?  bind:n  (peek-exists:io (rf 0 (body-dir %situation `@ta`slg0) %body))
    =/  slg=@t  ?.(col slg0 (rap 3 slg0 '-' (crip (scag 4 (hex8:orr [nm now]))) ~))
    =/  sid=bid:orr  (cat 3 'situation/' slg)
    =/  bjson=json  (pairs:enjs:format ~[['id' s+sid] ['name' s+nm]])
    =/  bobs=(list json)  ~[(obs-row:orr sid 'status' s+'open' now ~ 100 ['dump' did] 'owner')]
    =?  bobs  ?=(^ sp)  (snoc bobs (obs-row:orr sid 'sphere' (pairs:enjs:format ~[['ref' s+u.sp]]) now ~ 100 ['dump' did] 'owner'))
    (pure:n [%& sid `[bjson bobs]])
  ?:  ?=(%| -.resolved)  (refuse 'assign-dump' p.resolved)
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-current 0 (multi-of:orr schema))
  =/  known=(set @t)  (sy (turn all |=(l=loaded:orr id.l)))
  =/  re
    %:  rebind-dump-ops:orr
      target.p.resolved  did  kind  title  summary
      p-obs  p-acts  known  policy  ?=([%b %.y] (gj:orr doc 'facts_only'))  now
    ==
  =/  bs=(list json)  ?~(new-body.p.resolved ~ ~[body.u.new-body.p.resolved])
  =/  all-obs=(list json)  ?~(new-body.p.resolved obs.re (weld obs.u.new-body.p.resolved obs.re))
  =/  op1=json  (pairs:enjs:format ~[['op' s+'observe'] ['bodies' a+bs] ['observations' a+all-obs]])
  ;<  ch1=?  bind:m  (do-observe op1)
  ;<  ch2=?  bind:m
    =/  p  (fiber:fiber:nexus ,?)
    ?~  acts.re  (pure:p |)
    (file-acts acts.re)
  =/  upd=json
    =.  doc  (set-key:orr doc 'status' s+'filed')
    =.  doc  (set-key:orr doc 'target' s+target.p.resolved)
    =.  doc  (set-key:orr doc 'created_situation' b+?=(^ new-body.p.resolved))
    =.  doc  (set-key:orr doc 'updated' s+(en-iso:orr now))
    =.  doc  (set-key:orr doc 'filed_obs' (numb:enjs:format (lent all-obs)))
    =.  doc  (set-key:orr doc 'filed_acts' (numb:enjs:format (lent acts.re)))
    =.  doc  (set-key:orr doc 'pending_obs' [%a ~])
    =.  doc  (set-key:orr doc 'pending_acts' [%a ~])
    =.  doc  (set-key:orr doc 'assign_nonce' s+nonce)
    (set-key:orr doc 'error' s+'')
  ;<  ~  bind:m  (over:io (rf 0 /dumps did) [[/ %json] upd])
  ;<  ~  bind:m  (note 'assign-dump' & target.p.resolved)
  (pure:m |(ch1 ch2))
++  serve-dump-assign
  |=  [eyre-id=@ta id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  ?:  |(=('' id) =(%rev id))  (send-err eyre-id 400 'bad dump id')
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 /dumps id))
  ?.  ex  (send-err eyre-id 404 'no such dump')
  ;<  doc0=json  bind:m  (read-json (rf 1 /dumps id))
  ?.  =('needs_target' (gs:orr doc0 'status'))
    (send-err eyre-id 409 'dump is not waiting for a target')
  =/  create-new=?  ?=([%b %.y] (gj:orr jon 'create_new'))
  ?.  create-new
    =/  tgt=@t  (trim-cord:orr (gs:orr jon 'target'))
    =/  pk  (parse-bid:orr tgt)
    ?~  pk  (send-err eyre-id 400 'target: expected a valid body id')
    ;<  bex=?  bind:m  (peek-exists:io (rf 1 (body-dir kind.u.pk slug.u.pk) %body))
    ?.  bex  (send-err eyre-id 400 (cat 3 'no such body ' tgt))
    ;<  now=@da  bind:m  get-time:io
    =/  nonce=@t  (rap 3 (scot %ud (ms-of:orr now)) '-' eyre-id ~)
    =/  op=json
      %-  pairs:enjs:format
      :~  ['op' s+'assign-dump']
          ['id' s+id]
          ['nonce' s+nonce]
          ['create_new' b+|]
          ['target' s+tgt]
      ==
    ;<  perr=(unit tang)  bind:m  (poke-soft:io (rf 1 / %'main.sig') [[/ %json] op])
    ?^  perr  (send-err eyre-id 500 'writer refused assign-dump')
    ;<  ~  bind:m  (writer-sync 1)
    ;<  doc1=json  bind:m  (read-json (rf 1 /dumps id))
    ?.  &(=(s+'filed' (gj:orr doc1 'status')) =(nonce (gs:orr doc1 'assign_nonce')))
      (send-err eyre-id 409 'dump was already assigned')
    %^  send-json  eyre-id  200
    %-  pairs:enjs:format
    :~  ['ok' b+&]
        ['id' s+id]
        ['target' (gj:orr doc1 'target')]
        ['created_situation' (gj:orr doc1 'created_situation')]
        ['filed_obs' (gj:orr doc1 'filed_obs')]
        ['filed_acts' (gj:orr doc1 'filed_acts')]
    ==
  =/  nm=@t  (cut-utf8:orr (trim-cord:orr (gs:orr jon 'name')) 120)
  ?:  =('' nm)  (send-err eyre-id 400 'name: required to create a new situation')
  =/  sp-in=@t  (trim-cord:orr (gs:orr jon 'sphere'))
  =/  sp=(unit @t)  ?:(=('' sp-in) ~ (sphere-of:orr s+sp-in))
  ?:  &(!=('' sp-in) ?=(~ sp))  (send-err eyre-id 400 'sphere: bad sphere')
  ;<  now=@da  bind:m  get-time:io
  =/  nonce=@t  (rap 3 (scot %ud (ms-of:orr now)) '-' eyre-id ~)
  =/  op=json
    %-  pairs:enjs:format
    :~  ['op' s+'assign-dump']
        ['id' s+id]
        ['nonce' s+nonce]
        ['create_new' b+&]
        ['name' s+nm]
        ['sphere' s+sp-in]
    ==
  ;<  perr=(unit tang)  bind:m  (poke-soft:io (rf 1 / %'main.sig') [[/ %json] op])
  ?^  perr  (send-err eyre-id 500 'writer refused assign-dump')
  ;<  ~  bind:m  (writer-sync 1)
  ;<  doc1=json  bind:m  (read-json (rf 1 /dumps id))
  ?.  &(=(s+'filed' (gj:orr doc1 'status')) =(nonce (gs:orr doc1 'assign_nonce')))
    (send-err eyre-id 409 'dump was already assigned')
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['ok' b+&]
      ['id' s+id]
      ['target' (gj:orr doc1 'target')]
      ['created_situation' (gj:orr doc1 'created_situation')]
      ['filed_obs' (gj:orr doc1 'filed_obs')]
      ['filed_acts' (gj:orr doc1 'filed_acts')]
  ==
++  serve-dump-retry
  |=  [eyre-id=@ta id=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?:  |(=('' id) =(%rev id))  (send-err eyre-id 400 'bad dump id')
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 /dumps id))
  ?.  ex  (send-err eyre-id 404 'no such dump')
  ;<  doc=json  bind:m  (read-json (rf 1 /dumps id))
  ?.  =('error' (gs:orr doc 'status'))
    (send-err eyre-id 409 'only errored dumps can be retried')
  ;<  now=@da  bind:m  get-time:io
  =/  upd=json
    =.  doc  (set-key:orr doc 'status' s+'processing')
    =.  doc  (set-key:orr doc 'error' s+'')
    =.  doc  (set-key:orr doc 'sending' b+|)
    =.  doc  (set-key:orr doc 'crashes' (numb:enjs:format 0))
    (set-key:orr doc 'updated' s+(en-iso:orr now))
  ;<  ~  bind:m  (over:io (rf 1 /dumps id) [[/ %json] upd])
  ;<  ~  bind:m  (over:io (rf 1 /dumps %rev) [[/ %json] (numb:enjs:format (ms-of:orr now))])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['id' s+id] ['status' s+'processing']]))
++  serve-dump-drop
  |=  [eyre-id=@ta id=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?:  |(=('' id) =(%rev id))  (send-err eyre-id 400 'bad dump id')
  ;<  ex=?  bind:m  (peek-exists:io (rf 1 /dumps id))
  ?.  ex  (send-err eyre-id 404 'no such dump')
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'drop-dump'] ['id' s+id]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['id' s+id]]))
++  dump-drain
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 /dumps) ~)
  ?.  ?=([%ball *] vw)  (pure:m ~)
  ?~  fil.ball.vw  (pure:m ~)
  =/  names=(list @ta)
    (sort (skip (turn ~(tap by contents.u.fil.ball.vw) head) |=(n=@ta =(%rev n))) aor)
  ?:  =(~ names)  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  =/  todo=(list @ta)  names
  |-  ^-  form:m
  ?~  todo  (pure:m ~)
  ;<  ex=?  bind:m  (peek-exists:io (rf 0 /dumps i.todo))
  ?.  ex  $(todo t.todo)
  ;<  doc=json  bind:m  (read-json (rf 0 /dumps i.todo))
  =/  st=@t  (gs:orr doc 'status')
  ::  Low 6: prune filed, errored, or unresolved dumps older than 30 days
  =/  cr=(unit @da)  (de-iso:orr (gs:orr doc 'created'))
  ?:  &(|(=('filed' st) =('error' st) =('needs_target' st)) ?=(^ cr) (gth now (add u.cr ~d30)))
    ;<  *  bind:m  (cull-soft:io (rf 0 /dumps i.todo))
    $(todo t.todo)
  ?.  =('processing' st)  $(todo t.todo)
  ::  H5: crash-loop guard mirrored from read-drain so one failing dump never blocks newer dumps
  =/  sending=?  =([%b %.y] (gj:orr doc 'sending'))
  =/  crashes=@ud
    =/  base=@ud  (fall (gn:orr doc 'crashes') 0)
    ?:(sending +(base) base)
  ?:  &(sending (gte crashes 2))
    =/  aside=json
      =.  doc  (set-key:orr doc 'status' s+'error')
      =.  doc  (set-key:orr doc 'sending' b+|)
      =.  doc  (set-key:orr doc 'crashes' (numb:enjs:format crashes))
      =.  doc  (set-key:orr doc 'error' s+'processing this dump crashed twice; click Retry or Delete')
      (set-key:orr doc 'updated' s+(en-iso:orr now))
    ;<  ~  bind:m  (over:io (rf 0 /dumps i.todo) [[/ %json] aside])
    $(todo t.todo)
  =/  marked=json  (set-key:orr (set-key:orr doc 'sending' b+&) 'crashes' (numb:enjs:format crashes))
  ;<  ~  bind:m  (over:io (rf 0 /dumps i.todo) [[/ %json] marked])
  ;<  ~  bind:m  (dump-one i.todo marked)
  $(todo t.todo)
++  dump-one
  |=  [id=@ta doc=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  save-if-present
    |=  upd=json
    =/  p  (fiber:fiber:nexus ,~)
    ^-  form:p
    ::  M5: never overwrite if the user deleted the dump mid-run
    ;<  still=?  bind:p  (peek-exists:io (rf 0 /dumps id))
    ?.  still  (pure:p ~)
    (over:io (rf 0 /dumps id) [[/ %json] (set-key:orr upd 'sending' b+|)])
  =/  fail-dump
    |=  why=@t
    =/  upd=json
      (set-key:orr (set-key:orr (set-key:orr doc 'status' s+'error') 'error' s+why) 'updated' s+(en-iso:orr now))
    (save-if-present upd)
  ;<  cfg-j=json  bind:m  (gen-doc 0)
  =/  cfg=config:orr  (de-config:orr cfg-j)
  ;<  ready=?  bind:m  (model-ready 0 cfg)
  ?.  ready  (fail-dump 'no model configured (enable Reins or set api_key)')
  ::  H4: enforce daily model call cap on dumps
  ;<  gl=json  bind:m  (read-json (rf 0 / %'generator-last.json'))
  =/  calls=@ud  (day-count:orr gl 'calls_today' now)
  ?:  (gte calls max-daily.cfg)  (fail-dump 'daily model call limit reached')
  ;<  schema=json  bind:m  (read-json (rf 0 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 0 / %'policy.json'))
  ;<  all=(list loaded:orr)  bind:m  (load-current 0 (multi-of:orr schema))
  ;<  rules=(list @t)  bind:m  lattice-rules
  =/  ctx=reader-ctx:orr  (reader-context:orr all (with-rules:orr schema rules) now)
  =/  tz=@t  (owner-zone:orr all (multi-of:orr schema) now timezone.cfg)
  =/  title=@t  (gs:orr doc 'title')
  =/  kind=@t  (gs:orr doc 'kind')
  =/  hint=@t  (gs:orr doc 'target_hint')
  =/  text=@t  (gs:orr doc 'text')
  =/  facts-only=?  ?=([%b %.y] (gj:orr doc 'facts_only'))
  =/  about=(list @t)
    :~  ?:(=('' (gs:orr doc 'speaker')) '' (cat 3 'Speaker: ' (gs:orr doc 'speaker')))
        ?:(=('' (gs:orr doc 'said_at')) '' (cat 3 'Said at: ' (gs:orr doc 'said_at')))
        ?:(=('' (gs:orr doc 'source')) '' (cat 3 'Came from: ' (gs:orr doc 'source')))
        ?:(facts-only 'Facts only: file facts and propose no actions.' '')
    ==
  =/  extra=@t  (join-cords:orr '\0a' (skip about |=(t=@t =('' t))))
  =/  user=@t  (dump-user:orr ctx id title kind hint extra text now tz)
  ::  M7: retry once after a brief backoff on transient 429/5xx model outages
  ;<  got=[status=@ud body=@t secs=@ud]  bind:m
    =/  p  (fiber:fiber:nexus ,[status=@ud body=@t secs=@ud])
    ;<  g1=[status=@ud body=@t secs=@ud]  bind:p
      (call-model 0 cfg dump-prompt:orr ~[user] ~m4 %dump)
    ?.  |(=(429 status.g1) (gte status.g1 500))  (pure:p g1)
    ;<  t1=@da  bind:p  get-time:io
    ;<  ~  bind:p  (wait:io (add t1 ~s10))
    (call-model 0 cfg dump-prompt:orr ~[user] ~m4 %dump)
  ::  H4: count every dump model call toward today's cap and monthly spend
  ;<  now2=@da  bind:m  get-time:io
  ;<  ~  bind:m  (count-call 0 now2 (gj:orr (fall (de:json:html body.got) ~) 'usage'))
  ::  M5: abort cleanly if user deleted the dump while waiting on the model
  ;<  still=?  bind:m  (peek-exists:io (rf 0 /dumps id))
  ?.  still  (pure:m ~)
  ?.  =(200 status.got)
    (fail-dump ?:(=(0 status.got) (cat 3 'model error: ' (cut-utf8:orr body.got 240)) (rap 3 'model answered ' (crip (a-co:co status.got)) ~)))
  =/  ans  (answer-of:orr (fall (de:json:html body.got) [%o ~]))
  ?:  ?=(%| -.ans)  (fail-dump p.ans)
  =/  parsed=(unit json)  (parse-answer:orr text.p.ans)
  ?~  parsed  (fail-dump 'model answered without valid JSON')
  =/  plan0=dump-plan:orr  (de-dump-answer:orr u.parsed)
  =/  plan=dump-plan:orr  ?:(facts-only plan0(acts ~) plan0)
  ::  M6: reject mismatched dump_id echoes from late cross-wired answers
  ?:  &(!=('' dump-id.plan) !=(`@t`id dump-id.plan))
    (fail-dump 'mismatched dump_id in model response')
  =/  known=(set @t)  (sy (turn all |=(l=loaded:orr id.l)))
  ::  case 1: explicit target hint, or confident match to existing situation/activity (M10)
  =/  auto-existing=(unit bid:orr)
    ?:  &(!=('' hint) (~(has in known) hint))  `hint
    ?.  &(?=(%existing decision.plan) (gte conf.plan 75) (~(has in known) target.plan))  ~
    =/  pk  (parse-bid:orr target.plan)
    ?~  pk  ~
    ?:  ?=(?(%situation %activity) kind.u.pk)  `target.plan
    ~
  ?^  auto-existing
    ;<  cnt=[ok=? n-obs=@ud n-acts=@ud]  bind:m
      (dump-commit 0 u.auto-existing id kind title summary.plan ~ obs.plan acts.plan known policy facts-only now2)
    ?.  ok.cnt  (fail-dump 'writer refused to file dump observations or actions')
    =/  upd=json
      =.  doc  (set-key:orr doc 'status' s+'filed')
      =.  doc  (set-key:orr doc 'target' s+u.auto-existing)
      =.  doc  (set-key:orr doc 'created_situation' b+|)
      =.  doc  (set-key:orr doc 'summary' s+summary.plan)
      =.  doc  (set-key:orr doc 'updated' s+(en-iso:orr now2))
      =.  doc  (set-key:orr doc 'filed_obs' (numb:enjs:format n-obs.cnt))
      (set-key:orr doc 'filed_acts' (numb:enjs:format n-acts.cnt))
    (save-if-present upd)
  ::  case 2: confident new situation creation
  ?:  &(?=(%new decision.plan) (gte conf.plan 75) !=('' new-name.plan))
    =/  base=@t  (slug:orr new-name.plan)
    =/  slg0=@t  ?:(&(!=('' base) (ok-slug:orr base)) base (cat 3 'dump-' (crip (hex8:orr [new-name.plan now2]))))
    =/  sid0=bid:orr  (cat 3 'situation/' slg0)
    =/  sid=bid:orr
      ?.  (~(has in known) sid0)  sid0
      (rap 3 'situation/' slg0 '-' (crip (scag 4 (hex8:orr [new-name.plan now2]))) ~)
    =/  bjson=json  (pairs:enjs:format ~[['id' s+sid] ['name' s+new-name.plan]])
    =/  sp=(unit @t)  ?:(=('' new-sphere.plan) ~ (sphere-of:orr s+new-sphere.plan))
    =/  bobs=(list json)  ~[(obs-row:orr sid 'status' s+'open' now2 ~ 90 ['dump' id] 'dump')]
    =?  bobs  ?=(^ sp)  (snoc bobs (obs-row:orr sid 'sphere' (pairs:enjs:format ~[['ref' s+u.sp]]) now2 ~ 90 ['dump' id] 'dump'))
    =?  bobs  !=('' new-starts.plan)  (snoc bobs (obs-row:orr sid 'starts' s+new-starts.plan now2 ~ 85 ['dump' id] 'dump'))
    ::  Low 2: only link participants that exist in known bodies
    =.  bobs
      %+  roll  (skim new-parts.plan |=(p=@t (~(has in known) p)))
      |=  [p=@t acc=_bobs]
      (snoc acc (obs-row:orr sid 'participants' (pairs:enjs:format ~[['ref' s+p]]) now2 ~ 85 ['dump' id] 'dump'))
    ;<  cnt=[ok=? n-obs=@ud n-acts=@ud]  bind:m
      (dump-commit 0 sid id kind title summary.plan `[bjson bobs] obs.plan acts.plan known policy facts-only now2)
    ?.  ok.cnt  (fail-dump 'writer refused to create situation or file dump')
    =/  upd=json
      =.  doc  (set-key:orr doc 'status' s+'filed')
      =.  doc  (set-key:orr doc 'target' s+sid)
      =.  doc  (set-key:orr doc 'created_situation' b+&)
      =.  doc  (set-key:orr doc 'summary' s+summary.plan)
      =.  doc  (set-key:orr doc 'updated' s+(en-iso:orr now2))
      =.  doc  (set-key:orr doc 'filed_obs' (numb:enjs:format n-obs.cnt))
      (set-key:orr doc 'filed_acts' (numb:enjs:format n-acts.cnt))
    (save-if-present upd)
  ::  case 3: ambiguous or low confidence -> ask the owner in the UI
  =/  sug=json
    %-  pairs:enjs:format
    :~  ['name' s+?:(=('' new-name.plan) ?:(=('' title) 'New situation' title) new-name.plan)]
        ['sphere' s+new-sphere.plan]
        ['starts' s+new-starts.plan]
    ==
  =/  q=@t  ?:(=('' question.plan) 'Where should Orrery file this text?' question.plan)
  =/  upd=json
    =.  doc  (set-key:orr doc 'status' s+'needs_target')
    =.  doc  (set-key:orr doc 'summary' s+summary.plan)
    =.  doc  (set-key:orr doc 'question' s+q)
    =.  doc  (set-key:orr doc 'candidates' a+candidates.plan)
    =.  doc  (set-key:orr doc 'suggested_new' sug)
    =.  doc  (set-key:orr doc 'pending_obs' a+obs.plan)
    =.  doc  (set-key:orr doc 'pending_acts' a+acts.plan)
    (set-key:orr doc 'updated' s+(en-iso:orr now2))
  ;<  ~  bind:m  (save-if-present upd)
  (notify-owner (cat 3 'orrery-dump-' id) 'Orrery needs a target' (cut-utf8:orr q 140))
::  ==  trusted co-owner ships (Phase 1: primary + delegates)
::
++  is-delegate
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  ow=json  bind:m  (read-json (rf up / %'owners.json'))
  (pure:m (is-delegate-doc:orr ow))
++  wake-idle-fibers
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  sigs=(list @ta)
    :~  %'sync.sig'  %'gen.sig'  %'reconcile.sig'  %'telegram.sig'
        %'chat.sig'  %'mail.sig'  %'read.sig'  %'dump.sig'
        %'browse.sig'  %'follow.sig'  %'leave.sig'  %'watch.sig'
        %'weather.sig'  %'feed.sig'  %'armillary.sig'  %'location.sig'
        %'parks.sig'  %'nudge.sig'  %'review.sig'  %'brief.sig'  %'exec.sig'
        %'reins-work.sig'
    ==
  |-
  ?~  sigs  (pure:m ~)
  ;<  ~  bind:m  (send-dart:io %node /wake (rf up / i.sigs) %poke [[/ %sig] ~])
  $(sigs t.sigs)
::  +rpc-still-paired: for a slow job running under /rpc-jobs, re-verify
::  the co-owner ship is still paired before committing writes; %.y for
::  normal local /requests fibers
::
++  rpc-still-paired
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  st=vase  bind:m  get-state:io
  =/  job=(unit json)  (mole |.(!<(json st)))
  ?~  job  (pure:m &)
  =/  shp=(unit @p)  (slaw %p (gs:orr u.job 'ship'))
  =/  pid=@t  (gs:orr u.job 'pair_id')
  ?~  shp  (pure:m |)
  ;<  ow=json  bind:m  (read-json (rf 1 / %'owners.json'))
  =/  hit=(unit co-owner-entry:orr)  (co-owner-of:orr ow u.shp)
  (pure:m &(?=(^ hit) =(`@t`pair.u.hit pid)))
::  ==  writer ops for co-owner trust & atomic watches (main.sig only)
::
++  do-owner-add
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  our=@p  bind:m  get-our:io
  ;<  now=@da  bind:m  get-time:io
  =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
  =/  pid=@t  (trim-cord:orr (gs:orr jon 'pair_id'))
  ?~  shp  (refuse 'owner-add' 'ship: expected a @p')
  ?:  |(=('' pid) !((sane %ta) pid))  (refuse 'owner-add' 'pair_id: bad')
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  base=@t  (gs:orr jon 'base')
  =?  base  =('' base)  (spat orrery-instance)
  =/  res  (add-co-owner:orr ow our u.shp `@ta`pid (gs:orr jon 'label') base now)
  ?:  ?=(%| -.res)  (refuse 'owner-add' p.res)
  =/  was=(unit co-owner-entry:orr)  (co-owner-of:orr ow u.shp)
  ;<  ~  bind:m  (over:io (rf 0 / %'owners.json') [[/ %json] p.res])
  ;<  ~  bind:m  (note 'owner-add' & (scot %p u.shp))
  ::  invited again under a new pairing: the old pairing's keys go
  ;<  ~  bind:m
    ?.  &(?=(^ was) !=(pair.u.was `@ta`pid))  (pure:(fiber:fiber:nexus ,~) ~)
    (drop-keys-via u.shp)
  (pure:m |)
++  do-owner-drop
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
  ?~  shp  (refuse 'owner-drop' 'ship: expected a @p')
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  got  (drop-co-owner:orr ow u.shp ~)
  ?.  changed.got  (note-then-no 'owner-drop' 'not paired')
  ;<  ~  bind:m  (over:io (rf 0 / %'owners.json') [[/ %json] next.got])
  ;<  ~  bind:m  (note 'owner-drop' & (scot %p u.shp))
  ;<  ~  bind:m  (drop-keys-via u.shp)
  (pure:m |)
::  +drop-keys-via: the keys made through a co-owner ship, revoked as it
::  stops being one, so a key never outlasts the trust that made it. A
::  decline reaches the primary as a leave (version 162)
::
++  drop-keys-via
  |=  shp=@p
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  cm=(map @t json)  bind:m  (read-map (rf 0 / %'clients.json'))
  %-  drop-keys
  %+  murn  ~(tap by cm)
  |=([id=@t j=json] ^-((unit @t) ?.(=((scot %p shp) (gs:orr j 'via')) ~ `id)))
++  drop-keys
  |=  ids=(list @t)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?~  ids  (pure:m ~)
  ;<  *  bind:m  (do-drop-client (pairs:enjs:format ~[['id' s+i.ids]]))
  (drop-keys t.ids)
++  do-owner-offer
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  host=(unit @p)  (slaw %p (gs:orr jon 'host'))
  =/  pid=@t  (trim-cord:orr (gs:orr jon 'pair_id'))
  ?~  host  (pure:m |)
  ?:  |(=('' pid) !((sane %ta) pid))  (pure:m |)
  ;<  off=json  bind:m  (read-json (rf 0 / %'owner-offers.json'))
  =/  base=@t  (gs:orr jon 'base')
  =?  base  =('' base)  (spat orrery-instance)
  =/  res  (put-owner-offer:orr off u.host `@ta`pid base (gs:orr jon 'label') now)
  ?:  ?=(%| -.res)  (pure:m |)
  ;<  ~  bind:m  (over:io (rf 0 / %'owner-offers.json') [[/ %json] p.res])
  (pure:m |)
++  do-owner-decline
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  host=(unit @p)  (slaw %p (gs:orr jon 'host'))
  ?~  host  (refuse 'owner-decline' 'host: expected a @p')
  ;<  off=json  bind:m  (read-json (rf 0 / %'owner-offers.json'))
  =/  got  (drop-owner-offer:orr off u.host ~)
  ?.  dropped.got  (note-then-no 'owner-decline' 'no offer')
  ;<  ~  bind:m  (over:io (rf 0 / %'owner-offers.json') [[/ %json] next.got])
  ;<  ~  bind:m  (note 'owner-decline' & (scot %p u.host))
  (pure:m |)
++  do-owner-accept
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  our=@p  bind:m  get-our:io
  ;<  now=@da  bind:m  get-time:io
  =/  host=(unit @p)  (slaw %p (gs:orr jon 'host'))
  =/  pid=@t  (trim-cord:orr (gs:orr jon 'pair_id'))
  ?~  host  (refuse 'owner-accept' 'host: expected a @p')
  ?:  |(=('' pid) !((sane %ta) pid))  (refuse 'owner-accept' 'pair_id: bad')
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  base=@t  (gs:orr jon 'base')
  =?  base  =('' base)  (spat orrery-instance)
  =/  res  (set-primary:orr ow our u.host `@ta`pid base now)
  ?:  ?=(%| -.res)  (refuse 'owner-accept' p.res)
  ;<  off=json  bind:m  (read-json (rf 0 / %'owner-offers.json'))
  =/  dr  (drop-owner-offer:orr off u.host ~)
  ;<  ~  bind:m  (over:io (rf 0 / %'owners.json') [[/ %json] p.res])
  ;<  ~  bind:m  (over:io (rf 0 / %'owner-offers.json') [[/ %json] next.dr])
  ;<  ~  bind:m  (note 'owner-accept' & (scot %p u.host))
  ::  bump beacon on mode switch so open tabs clear cached local rev
  (pure:m &)
++  do-owner-accepted
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
  =/  pid=@t  (trim-cord:orr (gs:orr jon 'pair_id'))
  ?~  shp  (pure:m |)
  ?:  |(=('' pid) !((sane %ta) pid))  (pure:m |)
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  upd  (update-co-owner-base:orr ow u.shp `@ta`pid (gs:orr jon 'base'))
  ?.  changed.upd  (pure:m |)
  ;<  ~  bind:m  (over:io (rf 0 / %'owners.json') [[/ %json] next.upd])
  (pure:m |)
++  do-owner-leave
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  got  (clear-primary:orr ow ~)
  ?.  cleared.got  (note-then-no 'owner-leave' 'not connected')
  ;<  ~  bind:m  (over:io (rf 0 / %'owners.json') [[/ %json] next.got])
  ;<  ~  bind:m  (note 'owner-leave' & host.got)
  (pure:m &)
++  do-owner-left
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
  =/  pid=@t  (trim-cord:orr (gs:orr jon 'pair_id'))
  ?~  shp  (pure:m |)
  =/  wp=(unit @ta)  ?:(|(=('' pid) !((sane %ta) pid)) ~ ``@ta`pid)
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  got  (drop-co-owner:orr ow u.shp wp)
  ?.  changed.got  (pure:m |)
  ;<  ~  bind:m  (over:io (rf 0 / %'owners.json') [[/ %json] next.got])
  ;<  ~  bind:m  (drop-keys-via u.shp)
  (pure:m |)
++  do-owner-revoked
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  host=(unit @p)  (slaw %p (gs:orr jon 'host'))
  =/  pid=@t  (trim-cord:orr (gs:orr jon 'pair_id'))
  ?~  host  (pure:m |)
  ?:  |(=('' pid) !((sane %ta) pid))  (pure:m |)
  ;<  off=json  bind:m  (read-json (rf 0 / %'owner-offers.json'))
  =/  dr  (drop-owner-offer:orr off u.host ``@ta`pid)
  ;<  ~  bind:m  ?.(dropped.dr (pure:(fiber:fiber:nexus ,~) ~) (over:io (rf 0 / %'owner-offers.json') [[/ %json] next.dr]))
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  cl  (clear-primary:orr ow `[u.host `@ta`pid])
  ?.  cleared.cl  (pure:m |)
  ;<  ~  bind:m  (over:io (rf 0 / %'owners.json') [[/ %json] next.cl])
  (pure:m &)
++  do-watch-upsert
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  w=json  (gj:orr jon 'watch')
  =/  v  (validate-watch:orr w)
  ?:  ?=(%| -.v)  (refuse 'watch-upsert' p.v)
  ;<  wj=json  bind:m  (read-json (rf 0 / %'watches.json'))
  =/  cur=(list json)  (ga:orr wj 'watches')
  =/  wid=@t  (gs:orr w 'id')
  =/  next=(list json)  [w (skip cur |=(x=json =(wid (gs:orr x 'id'))))]
  =/  doc=json  (set-key:orr ?:(?=([%o *] wj) wj [%o ~]) 'watches' a+next)
  ;<  ~  bind:m  (over:io (rf 0 / %'watches.json') [[/ %json] doc])
  ;<  ~  bind:m  (note 'watch-upsert' & wid)
  (pure:m |)
++  do-watch-drop
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,?)
  ^-  form:m
  =/  wid=@t  (trim-cord:orr (gs:orr jon 'id'))
  ?:  =('' wid)  (refuse 'watch-drop' 'id: required')
  ;<  wj=json  bind:m  (read-json (rf 0 / %'watches.json'))
  =/  cur=(list json)  (ga:orr wj 'watches')
  =/  kept=(list json)  (skip cur |=(x=json =(wid (gs:orr x 'id'))))
  ?:  =((lent cur) (lent kept))  (refuse 'watch-drop' (cat 3 'no watch ' wid))
  =/  doc=json  (set-key:orr ?:(?=([%o *] wj) wj [%o ~]) 'watches' a+kept)
  ;<  ~  bind:m  (over:io (rf 0 / %'watches.json') [[/ %json] doc])
  ;<  ~  bind:m  (note 'watch-drop' & wid)
  (pure:m |)
::  ==  inbox handlers for co-owner pairing (shares.sig)
::
++  take-owner-offer
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  pid=@t  (trim-cord:orr (gs:orr jon 'pair_id'))
  ?:  |(=('' pid) !((sane %ta) pid))
    (note-inbox 'owner-offer' | 'missing pair_id' (scot %p src))
  ;<  ~  bind:m
    %+  poke-writer  0
    %-  pairs:enjs:format
    :~  ['op' s+'owner-offer']  ['host' s+(scot %p src)]  ['pair_id' s+pid]
        ['base' s+(gs:orr jon 'base')]  ['label' s+(gs:orr jon 'label')]
    ==
  (note-inbox 'owner-offer' & pid (scot %p src))
++  take-owner-accept
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  pid=@t  (trim-cord:orr (gs:orr jon 'pair_id'))
  ?:  |(=('' pid) !((sane %ta) pid))
    (note-inbox 'owner-accept' | 'missing pair_id' (scot %p src))
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  hit=(unit co-owner-entry:orr)  (co-owner-of:orr ow src)
  ?.  &(?=(^ hit) =(`@t`pair.u.hit pid))
    (note-inbox 'owner-accept' | 'not offered or stale pair_id' (scot %p src))
  ;<  ~  bind:m
    %+  poke-writer  0
    (pairs:enjs:format ~[['op' s+'owner-accepted'] ['ship' s+(scot %p src)] ['pair_id' s+pid] ['base' s+(gs:orr jon 'base')]])
  ;<  ~  bind:m
    (send-dart:io %node /bcn-kick (rf 0 / %'rpc.sig') %poke [[/ %json] (pairs:enjs:format ~[['op' s+'beacon-now'] ['ship' s+(scot %p src)]])])
  (note-inbox 'owner-accept' & pid (scot %p src))
++  take-owner-revoke
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  pid=@t  (trim-cord:orr (gs:orr jon 'pair_id'))
  ?:  |(=('' pid) !((sane %ta) pid))
    (note-inbox 'owner-revoke' | 'missing pair_id' (scot %p src))
  ;<  ~  bind:m
    %+  poke-writer  0
    (pairs:enjs:format ~[['op' s+'owner-revoked'] ['host' s+(scot %p src)] ['pair_id' s+pid]])
  ;<  ~  bind:m  (wake-idle-fibers 0)
  (note-inbox 'owner-revoke' & pid (scot %p src))
++  take-owner-leave
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  pid=@t  (trim-cord:orr (gs:orr jon 'pair_id'))
  ;<  ~  bind:m
    %+  poke-writer  0
    (pairs:enjs:format ~[['op' s+'owner-left'] ['ship' s+(scot %p src)] ['pair_id' s+pid]])
  (note-inbox 'owner-leave' & pid (scot %p src))
::  ==  HTTP handlers for co-owners, calendar picker, brief, and atomic watches
::
++  serve-owners
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ow=json  bind:m  (read-json (rf 1 / %'owners.json'))
  ;<  off=json  bind:m  (read-json (rf 1 / %'owner-offers.json'))
  ;<  st=json  bind:m  (read-json (rf 1 / %'owner-status.json'))
  =/  offers=(list json)  ?:(?=([%o *] off) ~(val by p.off) ~)
  =/  pri=(unit @p)  (primary-of:orr ow)
  ?^  pri
    %^  send-json  eyre-id  200
    %-  pairs:enjs:format
    :~  ['mode' s+'delegate']
        ['primary' s+(scot %p u.pri)]
        ['pair_id' s+(pair-id-of-primary:orr ow)]
        ['base' s+(owner-base-of:orr ow)]
        ['connected' s+(gs:orr ow 'connected')]
        ['last_seen' s+(gs:orr st 'last_seen')]
        ['error' s+(gs:orr st 'error')]
        ['permission_wait' b+?=([%b %.y] (gj:orr st 'permission_wait'))]
        ['local_version' (numb:enjs:format version:orr)]
        ['primary_version' (gj:orr st 'primary_version')]
        ['offers' a+offers]
    ==
  =/  ships=(list json)
    %+  turn
      (sort ~(tap by (co-owner-ships:orr ow)) |=([[a=@p *] [b=@p *]] (aor (scot %p a) (scot %p b))))
    |=  [s=@p e=co-owner-entry:orr]
    ^-  json
    =/  sk=@t  (scot %p s)
    =/  sm=json  (gj:orr (gj:orr st 'ships') sk)
    %-  pairs:enjs:format
    :~  ['ship' s+sk]
        ['pair_id' s+pair.e]
        ['label' s+label.e]
        ['added' s+added.e]
        ['base' s+base.e]
        ['last_seen' s+(gs:orr sm 'last_seen')]
    ==
  %^  send-json  eyre-id  200
  %-  pairs:enjs:format
  :~  ['mode' s+'primary']
      ['ships' a+ships]
      ['offers' a+offers]
      ['local_version' (numb:enjs:format version:orr)]
  ==
++  serve-add-owner
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  ;<  our=@p  bind:m  get-our:io
  ;<  now=@da  bind:m  get-time:io
  ;<  eny=@uvJ  bind:m  get-entropy:io
  =/  shp=(unit @p)  (slaw %p (trim-cord:orr (gs:orr jon 'ship')))
  ?~  shp  (send-err eyre-id 400 'ship: expected a @p ship name')
  ?:  =(our u.shp)  (send-err eyre-id 400 'cannot add our own ship as a co-owner')
  ;<  ow=json  bind:m  (read-json (rf 1 / %'owners.json'))
  ?:  (is-delegate-doc:orr ow)
    (send-err eyre-id 403 'co-owners can only be managed on the primary ship')
  ;<  sh=json  bind:m  (read-json (rf 1 / %'shares.json'))
  ;<  rm=json  bind:m  (read-json (rf 1 / %'ship-remotes.json'))
  ;<  ss=json  bind:m  (read-json (rf 1 / %'sphere-shares.json'))
  ;<  sf=json  bind:m  (read-json (rf 1 / %'sphere-follows.json'))
  ?:  (has-pair-shares:orr u.shp sh rm ss sf)
    (send-err eyre-id 409 (rap 3 'end existing body/sphere shares with ' (scot %p u.shp) ' before pairing as co-owners' ~))
  =/  pid=@ta  (rap 3 'p-' (scot %ux (end [3 5] eny)) ~)
  =/  lbl=@t  (trim-cord:orr (gs:orr jon 'label'))
  =/  chk  (add-co-owner:orr ow our u.shp pid lbl (spat orrery-instance) now)
  ?:  ?=(%| -.chk)  (send-err eyre-id 409 p.chk)
  =/  op=json
    %-  pairs:enjs:format
    :~  ['op' s+'owner-add']  ['ship' s+(scot %p u.shp)]  ['pair_id' s+pid]
        ['label' s+lbl]  ['base' s+(spat orrery-instance)]
    ==
  %^  write-then  eyre-id  op
  ;<  my-base=path  bind:m  (fall-my-base 1)
  =/  offer=json
    %-  pairs:enjs:format
    :~  ['action' s+'owner-offer']  ['pair_id' s+pid]
        ['base' s+(spat my-base)]  ['label' s+lbl]
    ==
  ;<  ~  bind:m  (tell-later 1 u.shp orrery-instance offer)
  %^  send-json  eyre-id  200
  (pairs:enjs:format ~[['ok' b+&] ['ship' s+(scot %p u.shp)] ['pair_id' s+pid] ['label' s+lbl]])
++  serve-drop-owner
  |=  [eyre-id=@ta ship-t=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  shp=(unit @p)  (slaw %p ship-t)
  ?~  shp  (send-err eyre-id 400 'ship: expected a @p')
  ;<  ow=json  bind:m  (read-json (rf 1 / %'owners.json'))
  =/  hit=(unit co-owner-entry:orr)  (co-owner-of:orr ow u.shp)
  ?~  hit  (send-err eyre-id 404 'no such co-owner ship')
  =/  base=path  (fall (mole |.((stab base.u.hit))) orrery-instance)
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'owner-drop'] ['ship' s+(scot %p u.shp)]])
  ;<  ~  bind:m  (tell-later 1 u.shp base (pairs:enjs:format ~[['action' s+'owner-revoke'] ['pair_id' s+pair.u.hit]]))
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['ship' s+(scot %p u.shp)]]))
++  serve-accept-owner
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  ;<  our=@p  bind:m  get-our:io
  =/  host=(unit @p)  (slaw %p (trim-cord:orr (gs:orr jon 'host')))
  ?~  host  (send-err eyre-id 400 'host: expected a @p')
  ;<  off=json  bind:m  (read-json (rf 1 / %'owner-offers.json'))
  =/  row=json  (gj:orr off (scot %p u.host))
  ?.  ?=([%o *] row)  (send-err eyre-id 404 'no co-owner offer from that ship')
  =/  pid=@t  (trim-cord:orr (gs:orr row 'pair_id'))
  ?:  |(=('' pid) !((sane %ta) pid))  (send-err eyre-id 400 'offer has bad pair_id')
  ;<  ow=json  bind:m  (read-json (rf 1 / %'owners.json'))
  ?:  (has-co-owners:orr ow)
    (send-err eyre-id 409 'remove your co-owners before connecting to another primary')
  ;<  sh=json  bind:m  (read-json (rf 1 / %'shares.json'))
  ;<  rm=json  bind:m  (read-json (rf 1 / %'ship-remotes.json'))
  ;<  ss=json  bind:m  (read-json (rf 1 / %'sphere-shares.json'))
  ;<  sf=json  bind:m  (read-json (rf 1 / %'sphere-follows.json'))
  ?:  (has-pair-shares:orr u.host sh rm ss sf)
    (send-err eyre-id 409 (rap 3 'end existing body/sphere shares with ' (scot %p u.host) ' before pairing as co-owners' ~))
  =/  base-t=@t  (gs:orr row 'base')
  =?  base-t  =('' base-t)  (spat orrery-instance)
  =/  op=json
    (pairs:enjs:format ~[['op' s+'owner-accept'] ['host' s+(scot %p u.host)] ['pair_id' s+pid] ['base' s+base-t]])
  %^  write-then  eyre-id  op
  ;<  ~  bind:m
    (send-dart:io %node /st-pw (rf 1 / %'rpc.sig') %poke [[/ %json] (pairs:enjs:format ~[['op' s+'status-perm-wait']])])
  ;<  my-base=path  bind:m  (fall-my-base 1)
  =/  host-base=path  (fall (mole |.((stab base-t))) orrery-instance)
  ;<  ~  bind:m
    (tell-later 1 u.host host-base (pairs:enjs:format ~[['action' s+'owner-accept'] ['pair_id' s+pid] ['base' s+(spat my-base)]]))
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['primary' s+(scot %p u.host)] ['pair_id' s+pid]]))
++  serve-decline-owner
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  host=(unit @p)  (slaw %p (trim-cord:orr (gs:orr jon 'host')))
  ?~  host  (send-err eyre-id 400 'host: expected a @p')
  ::  the host counts us a co-owner from the moment it offers, so it is
  ::  told, and drops the pair the offer named
  ;<  off=json  bind:m  (read-json (rf 1 / %'owner-offers.json'))
  =/  row=json  (gj:orr off (scot %p u.host))
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'owner-decline'] ['host' s+(scot %p u.host)]])
  ;<  ~  bind:m
    ?.  ?=([%o *] row)  (pure:(fiber:fiber:nexus ,~) ~)
    =/  base=path  (fall (mole |.((stab (gs:orr row 'base')))) orrery-instance)
    (tell-later 1 u.host base (pairs:enjs:format ~[['action' s+'owner-leave'] ['pair_id' s+(gs:orr row 'pair_id')]]))
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['host' s+(scot %p u.host)]]))
++  serve-leave-owner
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ow=json  bind:m  (read-json (rf 1 / %'owners.json'))
  =/  pri=(unit @p)  (primary-of:orr ow)
  ?~  pri  (send-err eyre-id 409 'not connected to a primary ship')
  =/  pid=@t  (pair-id-of-primary:orr ow)
  =/  base=path  (fall (mole |.((stab (owner-base-of:orr ow)))) orrery-instance)
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'owner-leave']])
  ;<  ~  bind:m  (tell-later 1 u.pri base (pairs:enjs:format ~[['action' s+'owner-leave'] ['pair_id' s+pid]]))
  ;<  ~  bind:m  (wake-idle-fibers 1)
  (send-json eyre-id 200 (pairs:enjs:format ~[['ok' b+&] ['left' s+(scot %p u.pri)]]))
++  fall-my-base
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,path)
  ^-  form:m
  ;<  b=(unit path)  bind:m  (find-base %orrery)
  (pure:m (fall b orrery-instance))
++  serve-calendar-calendars
  |=  eyre-id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  base=(unit path)  bind:m  (find-base %calendar)
  ?~  base  (send-json eyre-id 200 [%a ~])
  ;<  vw=(unit view:nexus)  bind:m  (peek-soft:io [%& %& u.base %'calendar.calendar'] ~)
  ?.  ?=([~ %file *] vw)  (send-json eyre-id 200 [%a ~])
  ;<  store=(unit json)  bind:m  (calendar-json u.base (sang-noun:tarball sang.u.vw))
  ?~  store  (send-json eyre-id 200 [%a ~])
  (send-json eyre-id 200 a+(ga:orr u.store 'calendars'))
++  serve-brief
  |=  [eyre-id=@ta args=quay:eyre act=actor]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  when=(unit @da)  (when-arg args now)
  ?~  when  (send-err eyre-id 400 'at: expected an ISO 8601 UTC time')
  =/  kind=@t  (fall (get-key:kv:html-utils 'kind' args) '')
  ;<  schema=json  bind:m  (read-json (rf 1 / %'schema.json'))
  ;<  policy=json  bind:m  (read-json (rf 1 / %'policy.json'))
  ;<  rev=json  bind:m  (read-json (rf 1 /beacon %rev))
  ;<  last=json  bind:m  (read-json (rf 1 / %'brief-last.json'))
  ;<  all0=(list loaded:orr)  bind:m
    ?^  (get-key:kv:html-utils 'at' args)  (load-bodies 1)
    (load-current 1 (multi-of:orr schema))
  ;<  acts0=(list [id=@ta a=action:orr])  bind:m  (load-actions 1)
  =/  seen  (view-of act all0 acts0 (hidden-for act policy))
  =/  shown-schema=json
    ?~  scope.act  schema
    =/  hide=(set @t)  ?:(sensitive.u.scope.act ~ (hidden-for act policy))
    (scope-schema:orr schema u.scope.act hide)
  =/  bj=json  (brief-json:orr all.seen acts.seen (multi-of:orr schema) u.when kind rev shown-schema)
  =?  bj  &(?=([%o *] bj) ?=([%o *] last) !=(~ p.last) owner.act)
    (set-key:orr bj 'last_brief' last)
  (send-json eyre-id 200 bj)
++  serve-add-watch
  |=  [eyre-id=@ta jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ?.  ?=([%o *] jon)  (send-err eyre-id 400 'a JSON object is required')
  ;<  now=@da  bind:m  get-time:io
  =/  w=json
    ?:  &(=('commitment' (gs:orr jon 'type')) =('' (trim-cord:orr (gs:orr jon 'since'))))
      (set-key:orr jon 'since' s+(en-iso:orr now))
    jon
  =/  v  (validate-watch:orr w)
  ?:  ?=(%| -.v)  (send-err eyre-id 400 p.v)
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'watch-upsert'] ['watch' w]])
  ;<  ~  bind:m  (send-dart:io %node /w-kick (rf 1 / %'watch.sig') %poke [[/ %sig] ~])
  (send-json eyre-id 200 w)
++  serve-drop-watch
  |=  [eyre-id=@ta id=@ta]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  wj=json  bind:m  (read-json (rf 1 / %'watches.json'))
  =/  cur=(list json)  (ga:orr wj 'watches')
  =/  kept=(list json)  (skip cur |=(x=json =(id (gs:orr x 'id'))))
  ?:  =((lent cur) (lent kept))  (send-err eyre-id 404 (cat 3 'no watch ' id))
  %^  write-then  eyre-id  (pairs:enjs:format ~[['op' s+'watch-drop'] ['id' s+id]])
  (send-json eyre-id 200 (pairs:enjs:format ~[['id' s+id] ['ok' b+&]]))
::  ==  delegate HTTP proxy & bearer token verification
::
++  identify-bearer
  |=  au=@t
  =/  m  (fiber:fiber:nexus ,(unit actor))
  ^-  form:m
  =/  tok=(unit [id=@t secret=@t])  (parse-bearer:orr au)
  ?~  tok  (pure:m ~)
  ;<  clients=json  bind:m  (read-json (rf 1 / %'clients.json'))
  =/  c=(unit client:orr)  (de-client:orr (gj:orr clients id.u.tok))
  ?~  c  (pure:m ~)
  ?.  (client-ok:orr u.c secret.u.tok)  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ?.  (client-live:orr u.c now)  (pure:m ~)
  ;<  ow=json  bind:m
    ?:  =('' via.u.c)  (pure:(fiber:fiber:nexus ,json) ~)
    (read-json (rf 1 / %'owners.json'))
  ?.  (via-trusted:orr via.u.c ow)  (pure:m ~)
  ;<  ~  bind:m
    ?.  (touch-due:orr used.u.c now)  (pure:(fiber:fiber:nexus ,~) ~)
    (poke-writer 1 (pairs:enjs:format ~[['op' s+'touch-client'] ['id' s+id.u.c]]))
  (pure:m `[| by.u.c `scope.u.c])
++  handle-delegate-request
  |=  $:  eyre-id=@ta  src=@p  our=@p  req=inbound-request:eyre
          parsed=[site=path args=quay:eyre]  suffix=path  meth=@t
          route=(unit [tag=@tas =access:orr])
      ==
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  is-own=?  &(authenticated.req =(src our))
  =/  au=(unit @t)  (get-header:http 'authorization' header-list.request.req)
  =/  has-bearer=?  &(!is-own ?=(^ au) ?=(^ (parse-bearer:orr u.au)))
  ?.  |(is-own has-bearer)  (send-err eyre-id 403 'forbidden')
  ::  static assets always served locally from delegate's desk
  ?:  &(?=(^ route) is-own ?|(=(%get-page tag.u.route) =(%get-css tag.u.route) =(%get-js tag.u.route) =(%get-icon tag.u.route)))
    ?+  tag.u.route  (send-err eyre-id 404 'no such route')
      %get-page  (serve-file eyre-id %'orrery.html')
      %get-css   (serve-file eyre-id %'orrery.css')
      %get-js    (serve-file eyre-id %'orrery.js')
      %get-icon  (serve-file eyre-id %'icon.svg')
    ==
  =/  refused=(unit [code=@ud why=@t])
    %:  request-refusal:orr
      meth
      body.request.req
      (fall (get-header:http 'content-type' header-list.request.req) '')
      (fall (get-header:http 'sec-fetch-site' header-list.request.req) '')
      is-own
      (fall (get-header:http 'origin' header-list.request.req) '')
    ==
  ?^  refused  (send-err eyre-id code.u.refused why.u.refused)
  ?~  route  (send-err eyre-id 404 'no such route')
  ::  local co-owner status/accept/decline/leave stay local (owner cookie only)
  ?:  (is-delegate-local-route:orr tag.u.route)
    ?.  is-own  (send-err eyre-id 403 'owner only')
    =/  jon=json  (fall (de:json:html ?~(body.request.req '' q.u.body.request.req)) ~)
    ?+  tag.u.route  (send-err eyre-id 404 'no such route')
      %get-owners           (serve-owners eyre-id)
      %post-owners-accept   (serve-accept-owner eyre-id jon)
      %post-owners-decline  (serve-decline-owner eyre-id jon)
      %post-owners-leave    (serve-leave-owner eyre-id)
    ==
  ::  primary-only routes refused immediately with 403
  ?:  (is-primary-only-route:orr tag.u.route)
    =/  msg=@t
      ?:  |(=(%get-export tag.u.route) =(%post-import tag.u.route))
        'export and import must be run on the primary ship'
      'co-owners can only be managed on the primary ship'
    (send-err eyre-id 403 msg)
  ;<  ow=json  bind:m  (read-json (rf 1 / %'owners.json'))
  =/  pri=(unit @p)  (primary-of:orr ow)
  ?~  pri  (send-err eyre-id 500 'delegate has no primary')
  =/  pid=@t  (pair-id-of-primary:orr ow)
  ?:  |(=('' pid) !((sane %ta) pid))  (send-err eyre-id 500 'delegate has bad pair_id')
  ;<  now=@da  bind:m  get-time:io
  =/  lane=@tas  (rpc-lane-of:orr tag.u.route)
  =/  dur=@dr    (rpc-timeout-of:orr tag.u.route)
  =/  auth=@tas  ?:(is-own %owner %bearer)
  =/  tok=@t     ?:(is-own '' (fall au ''))
  =/  r=rpc-req:orr
    :*  `@ta`pid
        eyre-id
        %http
        auth
        tok
        meth
        suffix
        args.parsed
        ?~(body.request.req '' q.u.body.request.req)
        `(add now dur)
    ==
  =/  wrap=json
    %-  pairs:enjs:format
    :~  ['op' s+'send-req']
        ['ship' s+(scot %p u.pri)]
        ['base' s+(owner-base-of:orr ow)]
        ['lane' s+lane]
        ['req' (en-rpc-req:orr r)]
    ==
  ;<  ~  bind:m  (send-dart:io %node /rpc-go (rf 1 / %'rpc.sig') %poke [[/ %json] wrap])
  ;<  tw=wire  bind:m  (nonce:io /rpc-to)
  ;<  ~  bind:m  (set-timer:io tw (add now dur))
  ;<  got=(unit rpc-reply:orr)  bind:m
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %pack * *]  [%skip ~]
        [~ %veto *]  [%skip ~]
        [~ %poke * *]
      ?:  =([/ %timer-wake] p.sage.u.in)
        ?.(=(tw !<(path q.sage.u.in)) [%skip ~] [%done ~])
      ?.  =([/ %json] p.sage.u.in)  [%skip ~]
      =/  j=json  (fall (mole |.(!<(json q.sage.u.in))) ~)
      =/  rep=(unit rpc-reply:orr)  (de-rpc-reply:orr j)
      ?~  rep  [%skip ~]
      ?.  =(eyre-id id.u.rep)  [%skip ~]
      [%done rep]
    ==
  ;<  ~  bind:m  (cancel-timer:io tw)
  ?~  got
    =/  err=@t
      ?:  (is-mutating-meth:orr meth)
        (rap 3 'primary ship ' (scot %p u.pri) ' did not answer in time; check whether the change landed before trying again' ~)
      (rap 3 'primary ship ' (scot %p u.pri) ' did not answer in time' ~)
    ;<  ~  bind:m
      (send-dart:io %node /rpc-err (rf 1 / %'rpc.sig') %poke [[/ %json] (pairs:enjs:format ~[['op' s+'status-err'] ['error' s+err]])])
    (send-err eyre-id 504 err)
  =/  bod=octs
    ?:  =(%b64 encoding.u.got)
      (fall (de:base64:mimes:html body.u.got) [0 ''])
    (as-octs:mimes:html body.u.got)
  (send-simple:srv eyre-id [[code.u.got headers.u.got] `bod])
::  ==  /rpc.sig fiber & /rpc-jobs execution (non-blocking, flow-safe)
::
+$  rpc-in
  $%  [%poke from=from:fiber:nexus sage=sage:tarball]
      [%news =wire]
      [%wake =path]
  ==
++  take-rpc-in
  =/  m  (fiber:fiber:nexus ,rpc-in)
  ^-  form:m
  |=  input:fiber:nexus
  :+  ~  q.state
  ::  the answers to what this fiber sends and does not wait for are
  ::  dropped, as in +take-idle-poke: skipped, they piled up for good
  ?+  in  [%wait ~]
      [~ %news * *]  [%done [%news wire.u.in]]
      [~ %poke * *]
    ?:  =([/ %timer-wake] p.sage.u.in)
      [%done [%wake !<(path q.sage.u.in)]]
    [%done [%poke from.u.in sage.u.in]]
  ==
++  rpc-over
  |=  [road=road:tarball j=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  (send-dart:io %node /rpc-ov road %make %.y %.n |+[[[/ %json] j] ~])
++  rpc-send-ames
  |=  [target=@p base-t=@t lane=@tas jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  now=@da  bind:m  get-time:io
  =/  base=path  (fall (mole |.((stab base-t))) orrery-instance)
  =/  w=wire  (rpc-wire:orr target now lane)
  =/  req=load:remo:nexus  [[/rpc-poke [%& base %'rpc.sig']] %poke [[/ %json] jon]]
  (send-dart:io %node w &+&+[/sys/gall %'main.sig'] %poke [[/ %gall-poke] [[target %grubbery] grubbery-load+req]])
++  rpc-loop
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ::  starts no: a bunted flag is yes, and no beacon would ever be armed
  =/  bcn-armed=?  |
  |-
  ;<  ev=rpc-in  bind:m  take-rpc-in
  ?-    -.ev
      %news
    ?.  =(/rpc-rev wire.ev)  $
    ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
    ?.  (has-co-owners:orr ow)  $
    ?:  bcn-armed  $
    ;<  now=@da  bind:m  get-time:io
    ;<  ~  bind:m  (set-timer:io /rpc-bcn (add now ~s1))
    $(bcn-armed &)
      %wake
    ?:  =(/rpc-bcn path.ev)
      ;<  ~  bind:m  (rpc-fanout-beacon ~)
      $(bcn-armed |)
    $
      %poke
    ;<  our=@p  bind:m  get-our:io
    =/  src=(unit @p)  (get-poke-src:io from.ev)
    ?.  =([/ %json] p.sage.ev)  $
    =/  jon=json  (fall (mole |.(!<(json q.sage.ev))) ~)
    ?:  |(?=(~ src) =(our u.src))
      ;<  ~  bind:m  (rpc-handle-local jon)
      $
    ;<  ~  bind:m  (rpc-handle-remote u.src jon)
    $
  ==
++  rpc-fanout-beacon
  |=  only=(unit @p)
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  ships=(list [@p co-owner-entry:orr])  ~(tap by (co-owner-ships:orr ow))
  =?  ships  ?=(^ only)  (skim ships |=([s=@p *] =(s u.only)))
  ;<  rev-j=json  bind:m  (read-json (rf 0 /beacon %rev))
  =/  rev=@ud  ?:(?=([%n *] rev-j) (fall (rush p.rev-j dem) 0) 0)
  |-
  ?~  ships  (pure:m ~)
  =/  [s=@p e=co-owner-entry:orr]  i.ships
  =/  msg=json
    %-  pairs:enjs:format
    :~  ['action' s+'beacon']  ['pair_id' s+pair.e]
        ['rev' (numb:enjs:format rev)]  ['version' (numb:enjs:format version:orr)]
    ==
  ;<  ~  bind:m  (rpc-send-ames s base.e %beacon msg)
  $(ships t.ships)
++  rpc-handle-local
  |=  jon=json
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  op=@t  (gs:orr jon 'op')
  ?:  =('send-req' op)
    =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
    ?~  shp  (pure:m ~)
    =/  lane=@tas  ?:(=('slow' (gs:orr jon 'lane')) %slow %fast)
    (rpc-send-ames u.shp (gs:orr jon 'base') lane (gj:orr jon 'req'))
  ?:  =('send-reply' op)
    =/  shp=(unit @p)  (slaw %p (gs:orr jon 'ship'))
    ?~  shp  (pure:m ~)
    =/  lane=@tas  ?:(=('slow' (gs:orr jon 'lane')) %slow %fast)
    (rpc-send-ames u.shp (gs:orr jon 'base') lane (gj:orr jon 'reply'))
  ?:  =('beacon-now' op)
    (rpc-fanout-beacon (slaw %p (gs:orr jon 'ship')))
  ?:  =('mcp-call' op)
    ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
    =/  pri=(unit @p)  (primary-of:orr ow)
    ?~  pri  (pure:m ~)
    (rpc-send-ames u.pri (owner-base-of:orr ow) %fast (gj:orr jon 'req'))
  ?:  =('mcp-cull' op)
    =/  id=@t  (trim-cord:orr (gs:orr jon 'id'))
    ?:  |(=('' id) !((sane %ta) id))  (pure:m ~)
    (send-dart:io %node /mcp-del (rf 0 /mcp-reply `@ta`id) %cull ~)
  ?:  =('status-err' op)
    ;<  st=json  bind:m  (read-json (rf 0 / %'owner-status.json'))
    =/  upd=json  (set-key:orr ?:(?=([%o *] st) st [%o ~]) 'error' s+(gs:orr jon 'error'))
    (rpc-over (rf 0 / %'owner-status.json') upd)
  ?:  =('status-perm-wait' op)
    ;<  st=json  bind:m  (read-json (rf 0 / %'owner-status.json'))
    =/  upd=json  (set-key:orr ?:(?=([%o *] st) st [%o ~]) 'permission_wait' b+&)
    (rpc-over (rf 0 / %'owner-status.json') upd)
  (pure:m ~)
++  rpc-handle-remote
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  act=@t  (gs:orr jon 'action')
  ?:  =('rpc-req' act)    (rpc-take-req src jon)
  ?:  =('rpc-reply' act)  (rpc-take-reply src jon)
  ?:  =('beacon' act)     (rpc-take-beacon src jon)
  (pure:m ~)
++  rpc-take-req
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  =/  req=(unit rpc-req:orr)  (de-rpc-req:orr jon)
  ?~  req  (pure:m ~)
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  =/  hit=(unit co-owner-entry:orr)  (co-owner-of:orr ow src)
  ?.  &(?=(^ hit) =(pair.u.hit pair.u.req))
    =/  rep=json
      %-  en-rpc-reply:orr
      [pair.u.req id.u.req caller.u.req 403 ~[['content-type' 'application/json']] (en:json:html (err-json:orr 'co-owner access revoked')) %utf8 ~ `version:orr]
    (rpc-send-ames src (spat orrery-instance) %fast rep)
  ;<  now=@da  bind:m  get-time:io
  =/  route  (route-of:orr meth.u.req suffix.u.req)
  =/  lane=@tas  ?~(route %fast (rpc-lane-of:orr tag.u.route))
  ?:  (rpc-expired:orr expires.u.req now)
    =/  rep=json
      %-  en-rpc-reply:orr
      [pair.u.req id.u.req caller.u.req 408 ~[['content-type' 'application/json']] (en:json:html (err-json:orr 'request expired in transit')) %utf8 ~ `version:orr]
    (rpc-send-ames src base.u.hit lane rep)
  ::  mutating request dedupe ring: drop replayed (src, id)
  ;<  dup=?  bind:m
    ?.  (is-mutating-meth:orr meth.u.req)  (pure:(fiber:fiber:nexus ,?) |)
    ;<  seen=json  bind:(fiber:fiber:nexus ,?)  (read-json (rf 0 / %'rpc-seen.json'))
    ?:  (rpc-seen-has:orr seen src id.u.req)  (pure:(fiber:fiber:nexus ,?) &)
    ;<  ~  bind:(fiber:fiber:nexus ,?)  (rpc-over (rf 0 / %'rpc-seen.json') (rpc-seen-put:orr seen src id.u.req))
    (pure:(fiber:fiber:nexus ,?) |)
  ?:  dup  (pure:m ~)
  ::  cap live jobs per ship
  =/  pref=@t  (cat 3 (rsh [3 1] (scot %p src)) '-')
  ;<  vw=view:nexus  bind:m  (peek:io (rv 0 /rpc-jobs) ~)
  =/  live=@ud
    ?.  ?=([%ball *] vw)  0
    ?~  fil.ball.vw  0
    (lent (skim ~(tap in ~(key by contents.u.fil.ball.vw)) |=(n=@ta =(pref (end [3 (met 3 pref)] n)))))
  ?:  (gte live max-rpc-jobs-per-ship:orr)
    =/  rep=json
      %-  en-rpc-reply:orr
      [pair.u.req id.u.req caller.u.req 429 ~[['content-type' 'application/json']] (en:json:html (err-json:orr 'too many concurrent co-owner requests')) %utf8 ~ `version:orr]
    (rpc-send-ames src base.u.hit lane rep)
  ::  record telemetry last_seen on primary (rpc.sig is sole writer)
  ;<  st=json  bind:m  (read-json (rf 0 / %'owner-status.json'))
  =/  sh0=json  =/(x (gj:orr st 'ships') ?:(?=([%o *] x) x [%o ~]))
  =/  sh1=json  (set-key:orr sh0 (scot %p src) (pairs:enjs:format ~[['last_seen' s+(en-iso:orr now)]]))
  ;<  ~  bind:m  (rpc-over (rf 0 / %'owner-status.json') (set-key:orr ?:(?=([%o *] st) st [%o ~]) 'ships' sh1))
  ::  spawn non-blocking ephemeral job under /rpc-jobs/<ship>-<id>
  =/  jid=@ta  (rap 3 pref id.u.req ~)
  =/  job=json
    %-  pairs:enjs:format
    :~  ['ship' s+(scot %p src)]
        ['pair_id' s+pair.u.req]
        ['base' s+base.u.hit]
        ['id' s+id.u.req]
        ['caller' s+caller.u.req]
        ['lane' s+lane]
        ['req' jon]
    ==
  (send-dart:io %node /rpc-mk (rf 0 /rpc-jobs jid) %make %.n %.n |+[[[/ %json] job] ~])
++  rpc-take-reply
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  ?.  =(`src (primary-of:orr ow))  (pure:m ~)
  =/  rep=(unit rpc-reply:orr)  (de-rpc-reply:orr jon)
  ?~  rep  (pure:m ~)
  ?.  =(`@t`pair.u.rep (pair-id-of-primary:orr ow))  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  ::  update delegate telemetry (single writer: rpc.sig)
  ;<  st=json  bind:m  (read-json (rf 0 / %'owner-status.json'))
  =/  s0=json  ?:(?=([%o *] st) st [%o ~])
  =/  s1=json
    =.  s0  (set-key:orr s0 'last_seen' s+(en-iso:orr now))
    =.  s0  (set-key:orr s0 'error' s+'')
    =.  s0  (set-key:orr s0 'permission_wait' b+|)
    ?~(ver.u.rep s0 (set-key:orr s0 'primary_version' (numb:enjs:format u.ver.u.rep)))
  ;<  ~  bind:m  (rpc-over (rf 0 / %'owner-status.json') s1)
  ::  mirror higher primary rev onto local /beacon/rev
  ;<  ~  bind:m
    ?~  rev.u.rep  (pure:(fiber:fiber:nexus ,~) ~)
    ;<  cur-j=json  bind:(fiber:fiber:nexus ,~)  (read-json (rf 0 /beacon %rev))
    =/  cur=@ud  ?:(?=([%n *] cur-j) (fall (rush p.cur-j dem) 0) 0)
    ?.  (gth u.rev.u.rep cur)  (pure:(fiber:fiber:nexus ,~) ~)
    (rpc-over (rf 0 /beacon %rev) (numb:enjs:format u.rev.u.rep))
  ::  deliver reply to waiting HTTP fiber or MCP reply file (non-blocking)
  ?:  =(%mcp caller.u.rep)
    (send-dart:io %node /mcp-wr (rf 0 /mcp-reply id.u.rep) %make %.y %.n |+[[[/ %json] jon] ~])
  (send-dart:io %node /rpc-dlv (rf 0 /requests id.u.rep) %poke [[/ %json] jon])
++  rpc-take-beacon
  |=  [src=@p jon=json]
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  ow=json  bind:m  (read-json (rf 0 / %'owners.json'))
  ?.  =(`src (primary-of:orr ow))  (pure:m ~)
  ?.  =((trim-cord:orr (gs:orr jon 'pair_id')) (pair-id-of-primary:orr ow))  (pure:m ~)
  ;<  now=@da  bind:m  get-time:io
  =/  rev=(unit @ud)  (gn:orr jon 'rev')
  =/  ver=(unit @ud)  (gn:orr jon 'version')
  ;<  st=json  bind:m  (read-json (rf 0 / %'owner-status.json'))
  =/  s0=json  ?:(?=([%o *] st) st [%o ~])
  =/  s1=json
    =.  s0  (set-key:orr s0 'last_seen' s+(en-iso:orr now))
    =.  s0  (set-key:orr s0 'error' s+'')
    =.  s0  (set-key:orr s0 'permission_wait' b+|)
    ?~(ver s0 (set-key:orr s0 'primary_version' (numb:enjs:format u.ver)))
  ;<  ~  bind:m  (rpc-over (rf 0 / %'owner-status.json') s1)
  ?~  rev  (pure:m ~)
  ;<  cur-j=json  bind:m  (read-json (rf 0 /beacon %rev))
  =/  cur=@ud  ?:(?=([%n *] cur-j) (fall (rush p.cur-j dem) 0) 0)
  ?:  =(u.rev cur)  (pure:m ~)
  (rpc-over (rf 0 /beacon %rev) (numb:enjs:format u.rev))
++  rpc-job-crashed
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  st=vase  bind:m  get-state:io
  =/  job=(unit json)  (mole |.(!<(json st)))
  ?~  job  (pure:m ~)
  =/  rid=@ta  `@ta`(fall (mole |.(`@ta`(gs:orr u.job 'id'))) %err)
  (send-err rid 500 'primary job crashed or restarted')
++  handle-rpc-job
  |=  jid=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ^-  form:m
  ;<  job=json  bind:m  (get-state-as:io ,json)
  =/  shp=(unit @p)  (slaw %p (gs:orr job 'ship'))
  =/  req=(unit rpc-req:orr)  (de-rpc-req:orr (gj:orr job 'req'))
  ?:  |(?=(~ shp) ?=(~ req))  (pure:m ~)
  =/  rid=@ta  id.u.req
  ;<  ow=json  bind:m  (read-json (rf 1 / %'owners.json'))
  =/  hit=(unit co-owner-entry:orr)  (co-owner-of:orr ow u.shp)
  ?.  &(?=(^ hit) =(pair.u.hit pair.u.req))
    (send-err rid 403 'co-owner access revoked')
  =/  route  (route-of:orr meth.u.req suffix.u.req)
  ?~  route  (send-err rid 404 'no such route')
  ?:  (is-primary-only-route:orr tag.u.route)
    =/  msg=@t
      ?:  |(=(%get-export tag.u.route) =(%post-import tag.u.route))
        'export and import must be run on the primary ship'
      'co-owners can only be managed on the primary ship'
    (send-err rid 403 msg)
  ?:  &(=(%mcp caller.u.req) !(is-mcp-allowed-route:orr tag.u.route))
    (send-err rid 403 'route not allowed over MCP')
  ;<  who=(unit actor)  bind:m
    ?:  =(%bearer auth.u.req)
      (identify-bearer token.u.req)
    ?:  =(%mcp caller.u.req)
      (pure:(fiber:fiber:nexus ,(unit actor)) `[& 'mcp' ~])
    (pure:(fiber:fiber:nexus ,(unit actor)) `[& (cat 3 'owner/' (scot %p u.shp)) ~])
  ?~  who  (send-err rid 403 'forbidden')
  =/  act=actor  u.who
  =/  denied=(unit @t)  (access-refusal:orr act access.u.route)
  ?^  denied  (send-err rid 403 u.denied)
  ;<  ~  bind:m  ensure-me-from-request
  =/  jon=json  (fall (de:json:html body.u.req) ~)
  ::  for delegated MCP writes, block owner/ or ~ spoofing in payload.by
  ?:  ?&  =(%mcp caller.u.req)
          ?=([%o *] jon)
          !=('' (gs:orr jon 'by'))
          ?|  (owner-by:orr (gs:orr jon 'by'))
              (owner-prefix:orr (gs:orr jon 'by'))
              (ship-alias:orr (gs:orr jon 'by'))
          ==
      ==
    (send-err rid 403 'by: reserved name not allowed over MCP')
  (dispatch-route rid tag.u.route suffix.u.req args.u.req jon act)
--
