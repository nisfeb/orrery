#!/usr/bin/env python3
"""sphere-matrix.py HOST HJAR PEER PJAR
The sphere feed gate (version 90) against two fake ships. HOST shares a
test sphere with PEER in edit mode and PEER accepts. PEER takes the
sphere's bodies and rows from HOST's feed, but nothing kept back: a
sensitive attribute, a private row, another sphere's filing, a body in
no shared sphere. An edit, a retraction and a correction on HOST reach
PEER without a sync; PEER's own edits and a body it files under the
sphere come back. A body filed out on HOST takes nothing more either way.
Never sphere/home: home is every unfiled body. Each ship's name is read
from its own /~/host. Safe to rerun: every run's ids are its own, and it
unshares, deletes, and puts the host's policy back."""
import secrets, sys, time
from gate import fails, check, wait, dictish, listish, iso
import gate
from datetime import datetime, timezone

HOST, HJAR, PEER, PJAR = sys.argv[1:5]
HOSTNAME, PEERNAME = (str(gate.curl('GET', b + '/~/host')[1]).strip() for b in (HOST, PEER))
RUN = secrets.token_hex(3)
NOW = datetime.now(timezone.utc)


def api(base, jar, method, path, body=None):
    return gate.curl(method, base + '/apps/orrery/api' + path, body, jar=jar)


def host(method, path, body=None): return api(HOST, HJAR, method, path, body)
def peer(method, path, body=None): return api(PEER, PJAR, method, path, body)


def rows(side, bid, name):
    """the live rows of one attribute, a list whether it is multi or not"""
    code, d = side('GET', '/body/' + bid)
    v = dictish(dictish(d).get('attrs')).get(name) if code == 200 else None
    return [dictish(r) for r in (v if isinstance(v, list) else [v] if v else [])]


def values(side, bid, name, by=None):
    return sorted(str(r.get('value') if not isinstance(r.get('value'), dict) else r['value'].get('ref', r['value']))
                  for r in rows(side, bid, name) if by is None or r.get('by') == by)


def has_body(side, bid):
    return side('GET', '/body/' + bid)[0] == 200


def observe(side, subject, name, value, bodies=()):
    code, d = side('POST', '/observe', {'bodies': list(bodies), 'observations': [
        {'subject': subject, 'attr': name, 'value': value, 'at': iso(NOW), 'conf': 100,
         'source': {'kind': 'matrix', 'id': 'sphere-' + RUN}, 'by': 'owner'}]})
    return code, (dictish(d).get('observations') or [{}])[0].get('id')


SPH, OTHER = 'sphere/gate-sp-' + RUN, 'sphere/gate-ot-' + RUN
A, B, C = 'person/gate-sp-a-' + RUN, 'place/gate-sp-b-' + RUN, 'thing/gate-sp-c-' + RUN
D = 'thing/gate-sp-d-' + RUN
ref = lambda b: {'ref': b}
KEY = HOSTNAME + '|' + SPH

print('== the sphere feed between', HOSTNAME, 'and', PEERNAME)
#  an offer an aborted run left would count against this run's cap
for k in [k for k in dictish(dictish(peer('GET', '/shares')[1]).get('sphere_offers')) if k.startswith(HOSTNAME + '|')]:
    peer('POST', '/sphere-decline', {'host': HOSTNAME, 'sphere': k.split('|', 1)[1]})
_, pol = host('GET', '/policy')
pol = dictish(pol)
host('PUT', '/policy', dict(pol, sensitive=sorted(set(listish(pol.get('sensitive'))) | {'health'})))
observe(host, SPH, 'summary', 'the gate sphere', bodies=[{'id': SPH, 'name': 'Gate sphere ' + RUN}, {'id': OTHER, 'name': 'Gate other ' + RUN}])
observe(host, A, 'sphere', ref(SPH), bodies=[{'id': A, 'name': 'Gate A ' + RUN}, {'id': B, 'name': 'Gate B ' + RUN}, {'id': C, 'name': 'Gate C ' + RUN}])
observe(host, A, 'likes', 'sailing')
observe(host, A, 'health', 'a cold')
_, secret = observe(host, A, 'status', 'a secret')
code, d = host('POST', '/private', {'id': secret, 'private': True})
check('a row is kept private', code == 200 and dictish(d).get('private') is True, (code, d))
observe(host, B, 'sphere', ref(SPH))
observe(host, B, 'sphere', ref(OTHER))
observe(host, B, 'address', '1 Gate Street')
observe(host, C, 'sphere', ref(OTHER))
observe(host, C, 'status', 'elsewhere')

code, d = host('POST', '/sphere-share', {'sphere': SPH, 'ship': PEERNAME, 'mode': 'edit'})
check('share the sphere in edit mode', code == 200 and dictish(d).get('notified') is True, (code, d))
wait('the offer reaches the peer', lambda: dictish(dictish(peer('GET', '/shares')[1]).get('sphere_offers')).get(KEY), 60)
def answer(ref):
    return dictish(dictish(dictish(host('GET', '/shares')[1]).get('offer_answers')).get(ref + '|' + PEERNAME))
got = wait("the peer's answer reaches the host", lambda: answer(SPH) or None, 90) or {}
check('the host hears the offer was taken (version 126)', got.get('taken') is True, got)
#  the read grant lands a moment after the share answers; an accept inside
#  two seconds can be refused and waits for the five-minute round, so accept
#  the way a person does
time.sleep(5)
code, d = peer('POST', '/sphere-accept', {'host': HOSTNAME, 'sphere': SPH})
LOCAL = str(dictish(d).get('local'))
check('the peer accepts it onto a new sphere of its own, never the id the host chose (security audit)',
      code == 200 and LOCAL.startswith(SPH + '-') and dictish(d).get('told') is True, (code, d))
peer('POST', '/sync')
got = wait('the sphere arrives', lambda: values(peer, A, 'likes', HOSTNAME) or None, 120) or []
check("a member's row arrives as the host's", got == ['sailing'], got)
#  what stays home is only checked once the rest has come: an empty peer keeps everything home
arrived = got == ['sailing']
check('the sensitive attribute stays home', arrived and not rows(peer, A, 'health'), rows(peer, A, 'health'))
check('the private row stays home', arrived and 'a secret' not in values(peer, A, 'status'), values(peer, A, 'status'))
check("a member filed under another sphere too says only this one", values(peer, B, 'sphere') == [LOCAL] and values(peer, B, 'address') == ['1 Gate Street'], (values(peer, B, 'sphere'), values(peer, B, 'address')))
check('a body in no shared sphere stays home', arrived and not has_body(peer, C), C)
check('nor does the other sphere', arrived and not has_body(peer, OTHER), OTHER)
tw = [dictish(r.get('value')) for r in rows(peer, A, 'twin')]
check('a body made on the peer knows its twin', {'ship': HOSTNAME, 'id': A} in tw, tw)

# the peer may edit and has written nothing yet: its feed is empty, which is no fault to show the host's owner
def back():
    host('POST', '/sync')
    r = [f for f in dictish(dictish(host('GET', '/shares')[1]).get('sphere_follows')).values() if dictish(f).get('local') == SPH]
    return r[0] if r and dictish(r[0]).get('matched') and dictish(r[0]).get('error') == '' and dictish(r[0]).get('last') else None
got = wait("the host reads the peer's empty feed", back, 60)
check('a peer that has written nothing is not called down', bool(got), dictish(host('GET', '/shares')[1]).get('sphere_follows'))

# the host's edits reach the peer on the wake, with no sync asked for
observe(host, A, 'location', 'the harbour')
got = wait('an edit crosses on the wake', lambda: values(peer, A, 'location', HOSTNAME) or None, 120) or []
check('an edit crosses by itself', got == ['the harbour'], got)
check('the row to retract is on the peer first', bool(rows(peer, A, 'likes')), rows(peer, A, 'likes'))
code, d = host('POST', '/retract', {'id': dictish((rows(host, A, 'likes') or [{}])[0]).get('obs', ''), 'note': 'gate'})
check('a retraction crosses', bool(wait('the retraction crosses', lambda: (not rows(peer, A, 'likes')) or None, 120)), rows(peer, A, 'likes'))
wait('the address is on the peer first', lambda: rows(peer, B, 'address') or None, 120)
code, d = host('POST', '/correct', {'subject': B, 'attr': 'address', 'value': '1 Gate Street', 'why': 'gate'})
check('the owner strikes a value', code == 200, (code, d))
check('a correction strikes it on the peer too', bool(wait('the correction crosses', lambda: (not rows(peer, B, 'address')) or None, 120)), rows(peer, B, 'address'))
cs = [c for c in listish(dictish(peer('GET', '/corrections')[1]).get('corrections', peer('GET', '/corrections')[1])) if dictish(c).get('subject') == B]
check("the peer's correction names the host", any(dictish(c).get('by') == HOSTNAME for c in cs), cs)

# the peer's edits, and a body it files under the sphere, come back
observe(peer, A, 'mood', 'cheerful')
observe(peer, D, 'sphere', ref(LOCAL), bodies=[{'id': D, 'name': 'Gate D ' + RUN}])
got = wait("the peer's edit comes back", lambda: values(host, A, 'mood', PEERNAME) or None, 120) or []
check("the peer's edit lands as the peer's", got == ['cheerful'], got)
got = wait('the new body comes back', lambda: values(host, D, 'sphere', PEERNAME) or None, 120) or []
check('a body the peer files under the sphere comes to the host, in it', got == [SPH], got)
tw = [dictish(r.get('value')) for r in rows(host, D, 'twin')]
check('and knows its twin there', {'ship': PEERNAME, 'id': D} in tw, tw)
check("the peer's twin facts never crossed", not [r for r in rows(host, A, 'twin') if r.get('by') == PEERNAME], rows(host, A, 'twin'))

# D1: the host files a body the peer holds outside the sphere: the peer's
# owner is asked, and nothing about it lands meanwhile (security audit)
E = 'thing/gate-sp-e-' + RUN
observe(peer, E, 'colour', 'green', bodies=[{'id': E, 'name': 'Peer E ' + RUN}])
observe(host, E, 'sphere', ref(SPH), bodies=[{'id': E, 'name': 'Host E ' + RUN}])
observe(host, E, 'colour', 'red')
def filing_ask():
    return [a for a in listish(peer('GET', '/actions?status=all')[1]) if dictish(dictish(a).get('payload')).get('subject') == E
            and dictish(dictish(a).get('payload')).get('attr') == 'sphere']
ask = wait("the host's filing waits for the peer's owner", lambda: filing_ask() or None, 120) or [{}]
check("a peer's filing of a body held outside the sphere is a proposal", dictish(ask[0]).get('status') == 'proposed' and dictish(ask[0]).get('by') == HOSTNAME, ask)
check('the body is not filed meanwhile', not values(peer, E, 'sphere'), values(peer, E, 'sphere'))
check('nor do its rows land', not values(peer, E, 'colour', HOSTNAME), values(peer, E, 'colour'))
for a in filing_ask():
    peer('POST', '/actions/' + dictish(a).get('id', ''), {'status': 'dismissed', 'note': 'sphere gate'})

# filed out on the host: nothing more about it either way
for r in rows(host, A, 'sphere'):
    host('POST', '/retract', {'id': r.get('obs', ''), 'note': 'gate'})
observe(host, A, 'sphere', ref(OTHER))
observe(host, A, 'location', 'inland')
observe(peer, A, 'mood', 'gloomy')
observe(host, B, 'location', 'the shore')
wait('a later edit on a member still crosses', lambda: values(peer, B, 'location', HOSTNAME) or None, 120)
peer('POST', '/sync')
time.sleep(30)
check('a body filed out sends nothing more', values(peer, A, 'location', HOSTNAME) == ['the harbour'], values(peer, A, 'location'))
check('and takes nothing more', 'gloomy' not in values(host, A, 'mood'), values(host, A, 'mood'))
check('the other sphere was never told', not has_body(peer, OTHER), OTHER)

# put back what this run made
code, d = host('DELETE', '/sphere-share/' + SPH + '/' + PEERNAME)
check('the sphere is unshared, and the peer told', code == 200 and dictish(d).get('told') is True, (code, d))
check('the peer follows it no more', bool(wait('the follow goes', lambda: KEY not in dictish(dictish(peer('GET', '/shares')[1]).get('sphere_follows')) or None, 60)), KEY)

# accepted again after the share ended: a new sphere, the old twin retracted,
# so the feed files into the new one
code, d = host('POST', '/sphere-share', {'sphere': SPH, 'ship': PEERNAME, 'mode': 'edit'})
wait('the second offer reaches the peer', lambda: dictish(dictish(peer('GET', '/shares')[1]).get('sphere_offers')).get(KEY), 60)
time.sleep(5)
code, d = peer('POST', '/sphere-accept', {'host': HOSTNAME, 'sphere': SPH})
LOCAL2 = str(dictish(d).get('local'))
check('accepted again, it lands on another new sphere', code == 200 and LOCAL2.startswith(SPH + '-') and LOCAL2 != LOCAL, (code, d))
#  the host names D by the peer's own id for it, which the peer gave the
#  host through a feed it has since closed: that claim waits for the owner
peer('POST', '/sync')
KEY2 = HOSTNAME + '|' + SPH
asked = wait("the host's word for D waits for the peer's owner", lambda: [p for p in listish(peer('GET', '/pairing')[1])
              if dictish(p).get('key') == KEY2 and dictish(p).get('there') == D] or None, 90) or []
check("a claim the peer cannot vouch for asks (security audit)", bool(asked) and dictish(asked[0]).get('why') == 'twin', asked)
for p in asked:
    peer('POST', '/pairing', {'key': KEY2, 'there': D, 'same': True})
F = 'thing/gate-sp-f-' + RUN
observe(host, F, 'sphere', ref(SPH), bodies=[{'id': F, 'name': 'Gate F ' + RUN}])
peer('POST', '/sync')
got = wait('a new member comes in', lambda: values(peer, F, 'sphere') or None, 120) or []
check('it is filed under the new sphere, not the old one', got == [LOCAL2], got)

# deleting a shared sphere ends its shares, on both sides (security audit),
# and the other side is told (version 126)
code, d = peer('DELETE', '/body/' + LOCAL2)
check('the peer deletes the sphere it accepted', code == 200, (code, d))
ps = dictish(peer('GET', '/shares')[1])
check('its follow goes', not [f for f in dictish(ps.get('sphere_follows')).values() if dictish(f).get('local') == LOCAL2], ps.get('sphere_follows'))
check('and its own feed back to the host', LOCAL2 not in dictish(ps.get('sphere_shares')), ps.get('sphere_shares'))
def host_shares_peer():
    return PEERNAME in dictish(dictish(dictish(host('GET', '/shares')[1]).get('sphere_shares')).get(SPH))
check('the host is told: the peer leaves its record', bool(wait('the leave reaches the host', lambda: (not host_shares_peer()) or None, 120)),
      dictish(dictish(host('GET', '/shares')[1]).get('sphere_shares')).get(SPH))
#  shared once more, then the host deletes it while the peer follows
code, d = host('POST', '/sphere-share', {'sphere': SPH, 'ship': PEERNAME, 'mode': 'edit'})
wait('the third offer reaches the peer', lambda: dictish(dictish(peer('GET', '/shares')[1]).get('sphere_offers')).get(KEY), 60)
time.sleep(5)
code, d = peer('POST', '/sphere-accept', {'host': HOSTNAME, 'sphere': SPH})
LOCAL3 = str(dictish(d).get('local'))
check('accepted a third time', code == 200 and LOCAL3.startswith(SPH + '-'), (code, d))
code, d = host('DELETE', '/body/' + SPH)
check('the host deletes the shared sphere', code == 200, (code, d))
hs = dictish(host('GET', '/shares')[1])
check('its share record goes', SPH not in dictish(hs.get('sphere_shares')), hs.get('sphere_shares'))
check("and the host's follow of the peer's feed", not [f for f in dictish(hs.get('sphere_follows')).values() if dictish(f).get('local') == SPH], hs.get('sphere_follows'))
def peer_follows():
    ps = dictish(peer('GET', '/shares')[1])
    return KEY in dictish(ps.get('sphere_follows')) or LOCAL3 in dictish(ps.get('sphere_shares'))
check('the peer is told: its follow and its feed back end', bool(wait('the revoke reaches the peer', lambda: (not peer_follows()) or None, 120)),
      dictish(peer('GET', '/shares')[1]).get('sphere_follows'))

# a read-only share: what the preview says before it, the accepted word after it, what each read brought
RO, ROA = 'sphere/gate-ro-' + RUN, 'thing/gate-ro-a-' + RUN
ROKEY = HOSTNAME + '|' + RO
observe(host, RO, 'summary', 'the read-only gate sphere', bodies=[{'id': RO, 'name': 'Gate ro ' + RUN}])
observe(host, ROA, 'sphere', ref(RO), bodies=[{'id': ROA, 'name': 'Gate RO A ' + RUN}])
observe(host, ROA, 'likes', 'rowing')
observe(host, ROA, 'health', 'a cold')
def preview():
    return dictish(host('GET', '/sphere-preview?sphere=' + RO)[1])
pre = wait('the preview sees the sphere and its member', lambda: (lambda d: d if d.get('members') == 2 and d.get('facts') == 3 and dictish(d.get('held')).get('sensitive') == 1 else None)(preview()), 60) or preview()
check('before the share, the preview counts the rows that would cross and the sensitive one held back',
      pre.get('members') == 2 and pre.get('facts') == 3 and dictish(pre.get('held')).get('sensitive') == 1, pre)
code, d = host('POST', '/sphere-share', {'sphere': RO, 'ship': PEERNAME, 'mode': 'read'})
check('share the sphere read-only', code == 200, (code, d))
wait('the read-only offer reaches the peer', lambda: dictish(dictish(peer('GET', '/shares')[1]).get('sphere_offers')).get(ROKEY), 60)
got = wait("the peer's answer to the read-only offer reaches the host", lambda: answer(RO) or None, 90) or {}
check('a read-only offer is taken, and not said to be accepted', got.get('taken') is True and 'accepted' not in got, got)
time.sleep(5)
code, d = peer('POST', '/sphere-accept', {'host': HOSTNAME, 'sphere': RO})
LOCALRO = str(dictish(d).get('local'))
check('the peer accepts the read-only offer', code == 200 and LOCALRO.startswith(RO + '-'), (code, d))
got = wait('the host hears it was accepted', lambda: (lambda a: a if a.get('accepted') else None)(answer(RO)), 90) or {}
check('the host holds the answer as accepted, with when', got.get('taken') is True and got.get('accepted') is True and isinstance(got.get('accepted_at'), str), got)
peer('POST', '/sync')
def ro_follow():
    return dictish(dictish(dictish(peer('GET', '/shares')[1]).get('sphere_follows')).get(ROKEY))
fol = wait('the first read brings the facts', lambda: (lambda f: f if dictish(f.get('brought')).get('facts') else None)(ro_follow()), 120) or ro_follow()
check("the preview's facts are what the first fill brought", dictish(fol.get('brought')).get('facts') == pre.get('facts')
      and dictish(fol.get('brought')).get('corrections') == 0 and isinstance(dictish(fol.get('brought')).get('at'), str), (pre, fol))
observe(host, ROA, 'mood', 'calm')
fol = wait('a fact filed after is what the next read brings', lambda: (lambda f: f if dictish(f.get('brought')).get('facts') == 1 else None)(ro_follow()), 120) or ro_follow()
check('the follow row says the last read brought one fact', dictish(fol.get('brought')).get('facts') == 1, fol)
code, d = host('POST', '/sphere-share', {'sphere': RO, 'ship': PEERNAME, 'mode': 'edit'})
check('the access is changed to read and add', code == 200, (code, d))
got = wait('the answer comes back after the change', lambda: (lambda a: a if a.get('accepted') else None)(answer(RO)), 90) or answer(RO)
check('a share accepted before is still accepted after its access changed', got.get('taken') is True and got.get('accepted') is True, got)
peer('POST', '/sphere-decline', {'host': HOSTNAME, 'sphere': RO})
code, d = host('DELETE', '/sphere-share/' + RO + '/' + PEERNAME)
check('the read-only share is ended', code == 200, (code, d))
host('DELETE', '/body/' + ROA)
host('DELETE', '/body/' + RO)
peer('DELETE', '/body/' + ROA)
peer('DELETE', '/body/' + LOCALRO)

# one ship may have five offers waiting, no more (security audit)
CAPS = ['sphere/gate-cap-%d-%s' % (i, RUN) for i in range(6)]
for c in CAPS:
    observe(host, c, 'summary', 'cap gate', bodies=[{'id': c, 'name': 'Cap ' + c[-8:]}])
    wait('the cap sphere is made', lambda: has_body(host, c) or None, 30)
    host('POST', '/sphere-share', {'sphere': c, 'ship': PEERNAME, 'mode': 'read'})
time.sleep(10)
waiting = [k for k in dictish(dictish(peer('GET', '/shares')[1]).get('sphere_offers')) if k.startswith(HOSTNAME + '|')]
check('five offers from one ship wait, the sixth is refused', len(waiting) == 5, waiting)
got = wait('the refusal reaches the host', lambda: (lambda a: a if 'taken' in a else None)(answer(CAPS[5])), 120) or {}
check('the host hears the sixth was refused, and why (version 126)', got.get('taken') is False and 'five offers' in str(got.get('why')), got)
for k in waiting:
    peer('POST', '/sphere-decline', {'host': HOSTNAME, 'sphere': k.split('|', 1)[1]})
for c in CAPS:
    host('DELETE', '/body/' + c)

for b in (A, B, C, D, E, F, SPH, OTHER):
    host('DELETE', '/body/' + b)
for b in (A, B, D, E, F, LOCAL, LOCAL2, LOCAL3):
    peer('DELETE', '/body/' + b)
host('PUT', '/policy', pol)
print()
print('FAILED: ' + ', '.join(fails) if fails else 'ALL OK')
sys.exit(1 if fails else 0)
