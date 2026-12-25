#!/usr/bin/env python3
"""ship-share-matrix.py HOST HJAR PEER PJAR
The sharing gate for orrery (spec section 11) against two fake ships:
HOST shares person/sarah with PEER, whose person/me it is; each ship's
name is read from its own /~/host.
Read mode mirrors the host's observations and retractions; edit mode
carries the peer's back; revoke keeps the data; a re-share works.
HOST and PEER like http://localhost:8080; the jars from POST /~/login.
Exits 1 on any failure. Safe to rerun: it revokes, declines and retracts
what an earlier run left."""
import sys, time
from gate import fails, count, check, wait, dictish, listish, iso
import gate
from datetime import datetime, timedelta, timezone

HOST, HJAR, PEER, PJAR = sys.argv[1:5]
HOSTNAME, PEERNAME = (str(gate.curl('GET', b + '/~/host')[1]).strip() for b in (HOST, PEER))
#  the shell makes the group from the /orrery/ key of our groups.json
GROUP = '/sys/ames/usergroups/orrery/orrery-person.sarah.grp/'
STARTER = {'auto': ['task', 'note'], 'push': 'proposed', 'retention_days': 365}
PEER_POLICY = [None]
def curl(base, jar, method, path, body=None, timeout=60):
    return gate.curl(method, base + '/apps/orrery/api' + path, body, jar=jar, timeout=timeout)


def host(method, path, body=None):
    return curl(HOST, HJAR, method, path, body)


def peer(method, path, body=None):
    return curl(PEER, PJAR, method, path, body)


def group_ships():
    """how many ships the share group holds, or None when the read
    failed. A group with no ship in it is 0, and so is no group: the
    shell drops a group that groups.json no longer names."""
    code, d = gate.peek(HOST, GROUP, HJAR)
    if code == 404:
        return 0
    if code != 200:
        return None
    code, who = gate.peek(HOST, GROUP + 'who.ships', HJAR)
    if code != 200:
        return None
    return len(str(who or '').split())


def attrs_of(side, bid):
    """the body's attribute map, or None when the read itself failed"""
    code, d = side('GET', '/body/' + bid)
    if code != 200:
        return None
    return dictish(dictish(d).get('attrs'))


def attr(side, bid, name):
    """the current row of one attribute, or None"""
    a = attrs_of(side, bid)
    return None if a is None else a.get(name)


def absent(side, bid, name):
    """True only when the body was read and holds no such attribute;
    a failed read never counts as an absence"""
    a = attrs_of(side, bid)
    return a is not None and name not in a


def source_id(row):
    return str(dictish(dictish(row).get('source')).get('id'))


def observe(side, subject, name, value, at, sid):
    return side('POST', '/observe', {'bodies': [], 'observations': [
        {'subject': subject, 'attr': name, 'value': value, 'at': iso(at),
         'source': {'kind': 'matrix', 'id': sid}, 'by': 'ship-share-matrix'}]})


def retract(side, row):
    return side('POST', '/retract', {'id': dictish(row).get('obs', ''), 'note': 'gate'})


def shares(side):
    """the shares answer, or None when the read itself failed"""
    code, d = side('GET', '/shares')
    return dictish(d) if code == 200 else None


def gone_from(side, section, key):
    """True only when the shares were read and the section lacks the key"""
    s = shares(side)
    return s is not None and key not in dictish(s.get(section))


def clean():
    for bid in ('person/sarah', 'person/me', 'person/john'):
        host('DELETE', '/share/' + bid + '/' + PEERNAME)
    for key in list(dictish(dictish(shares(peer)).get('offers'))):
        h, _, i = key.partition('/')
        peer('POST', '/decline', {'host': h, 'id': i})
    for side, bid in ((host, 'person/sarah'), (peer, 'person/me'),
                      (host, 'person/me'), (peer, 'person/' + HOSTNAME[1:])):
        for n in ('location', 'mood', 'plan', 'health'):
            #  taking back the newest row shows the one under it, which
            #  another gate may have left there
            for _ in range(9):
                row = attr(side, bid, n)
                if not row:
                    break
                retract(side, row)
    host('DELETE', '/body/person/john')
    peer('DELETE', '/body/person/john')
    host('DELETE', '/body/thing/gate-del')
    peer('DELETE', '/body/thing/gate-del')
    #  a run with the ships the other way round leaves the peer a
    #  person/sarah that carries the host's ship, and an accept of the
    #  host's own self would land there instead of on person/<host>
    peer('DELETE', '/body/person/sarah')
    if PEER_POLICY[0] is not None:
        peer('PUT', '/policy', PEER_POLICY[0])


T0 = datetime.now(timezone.utc) - timedelta(hours=1)
KEY = HOSTNAME + '/person/sarah'
print('== setup')
clean()
code, d = peer('POST', '/bodies', {'id': 'person/me', 'ship': PEERNAME})
check('peer person/me carries its ship', code == 200, d)
code, d = peer('GET', '/policy')
found = dictish(d) if code == 200 and isinstance(d, dict) else dict(STARTER)
#  an aborted run leaves the gate's own sensitive list behind: it is not
#  the peer's, so it never becomes the baseline
if found.get('sensitive') == ['health']:
    found = {k: v for k, v in found.items() if k != 'sensitive'}
PEER_POLICY[0] = found
code, d = peer('PUT', '/policy', dict(dictish(PEER_POLICY[0]), sensitive=['health']))
check('the peer marks health sensitive', code == 200, d)
code, d = host('POST', '/bodies', {'id': 'person/sarah', 'name': 'Sarah', 'ship': PEERNAME})
check('host person/sarah carries the peer ship', code == 200, d)
code, d = observe(host, 'person/sarah', 'location', 'at the lake house', T0, 'share-1')
check('host observes location', code == 200 and all(dictish(r).get('ok') for r in dictish(d).get('observations', [])) and len(dictish(d).get('observations', [])) == 1, d)

print('== share in read mode')
code, d = host('POST', '/share', {'id': 'person/sarah', 'ship': PEERNAME, 'mode': 'read'})
check('share answers ok', code == 200 and dictish(d).get('ok') is True, d)
offer = dictish(wait('the offer reaches the peer', lambda: dictish(dictish(shares(peer)).get('offers')).get(KEY), 30))
check('the offer names the body, its ship and the mode', offer.get('ship') == PEERNAME and offer.get('name') == 'Sarah' and offer.get('mode') == 'read', offer)
#  the read grant lands a moment after the share answers; an accept inside
#  two seconds can be refused and waits for the five-minute round, so accept
#  the way a person does
time.sleep(5)
code, d = peer('POST', '/accept', {'host': HOSTNAME, 'id': 'person/sarah'})
check('accept lands on person/me', code == 200 and dictish(d).get('target') == 'person/me', d)
s = dictish(shares(peer))
check('the offer is gone and the row is kept', KEY in dictish(s.get('accepted')) and KEY not in dictish(s.get('offers')), s)
row = dictish(wait('the location mirrors onto person/me', lambda: attr(peer, 'person/me', 'location'), 90))
check('the mirrored row is the host claim', row.get('by') == HOSTNAME and dictish(row.get('source')).get('kind') == 'ship' and source_id(row).startswith(HOSTNAME + '/') and row.get('value') == 'at the lake house', row)
hrow = dictish(attr(host, 'person/sarah', 'location'))
check('the source names the host grub', source_id(row) == HOSTNAME + '/' + str(hrow.get('obs')), (row, hrow))
srow = dictish(dictish(dictish(shares(peer)).get('accepted')).get(KEY))
check('the row records the pass', srow.get('last') and srow.get('error') == '', srow)

print('== a retraction on the host follows')
code, d = retract(host, hrow)
check('host retracts', code == 200, d)
peer('POST', '/sync')
wait('the mirrored location goes', lambda: absent(peer, 'person/me', 'location'), 90)

print('== read mode carries nothing back')
code, d = observe(peer, 'person/me', 'mood', 'tired', T0, 'share-2')
check('peer observes mood', code == 200, d)
peer('POST', '/sync')
time.sleep(10)
check('the host does not see the peer mood in read mode', absent(host, 'person/sarah', 'mood'), attr(host, 'person/sarah', 'mood'))

print('== edit mode needs a fresh accept')
code, d = host('POST', '/share', {'id': 'person/sarah', 'ship': PEERNAME, 'mode': 'edit'})
check('re-share in edit mode answers ok', code == 200 and dictish(d).get('ok') is True, d)
offer = dictish(wait('an edit offer reaches the peer', lambda: dictish(dictish(shares(peer)).get('offers')).get(KEY), 30))
check('the offer asks for edit', offer.get('mode') == 'edit', offer)
check('the row stays read until accepted', dictish(dictish(dictish(shares(peer)).get('accepted')).get(KEY)).get('mode') == 'read', shares(peer))
peer('POST', '/sync')
time.sleep(10)
check('nothing is pushed before the accept', absent(host, 'person/sarah', 'mood'), attr(host, 'person/sarah', 'mood'))
time.sleep(5)
code, d = peer('POST', '/accept', {'host': HOSTNAME, 'id': 'person/sarah'})
check('accept the edit share', code == 200 and dictish(d).get('target') == 'person/me', d)
s = dictish(shares(peer))
check('the row turns to edit and the offer is gone', dictish(dictish(s.get('accepted')).get(KEY)).get('mode') == 'edit' and KEY not in dictish(s.get('offers')), s)
#  the first push carries the body's whole own history, oldest first,
#  two hundred rows a pass: on a peer that has run many gates the new
#  row is in a later pass, so each look prods another one
PRODDED = [time.time()]


def mood_on_host():
    if time.time() - PRODDED[0] > 20:
        PRODDED[0] = time.time()
        peer('POST', '/sync')
    return attr(host, 'person/sarah', 'mood')


hrow = dictish(wait('the mood reaches the host', mood_on_host, 300))
check('the host row is the peer claim', hrow.get('by') == PEERNAME and dictish(hrow.get('source')).get('kind') == 'ship' and source_id(hrow).startswith(PEERNAME + '/') and hrow.get('value') == 'tired', hrow)
prow = dictish(attr(peer, 'person/me', 'mood'))
check('the host source names the peer grub', source_id(hrow) == PEERNAME + '/' + str(prow.get('obs')), (hrow, prow))
peer('POST', '/sync')
time.sleep(10)
check('nothing echoes back onto the peer', dictish(attr(peer, 'person/me', 'mood')).get('by') == 'ship-share-matrix', attr(peer, 'person/me', 'mood'))

print('== a sensitive attribute stays home')
code, d = observe(peer, 'person/me', 'health', 'flu', T0, 'share-4')
check('peer observes a sensitive attribute', code == 200, d)
peer('POST', '/sync')
time.sleep(10)
check('the sensitive attribute is not pushed', absent(host, 'person/sarah', 'health'), attr(host, 'person/sarah', 'health'))
check('the attribute it may push is still there', dictish(attr(host, 'person/sarah', 'mood')).get('value') == 'tired', attr(host, 'person/sarah', 'mood'))
print('== the peer writes about the body, it does not widen who sees it')
def by_peer(name):
    v = attr(host, 'person/sarah', name)
    #  this run's rows only: a sphere feed may have carried others here
    return [r for r in (v if isinstance(v, list) else [v] if v else []) if dictish(r).get('by') == PEERNAME and dictish(r).get('at') == iso(T0)]
for name, value, sid in (('sphere', {'ref': 'sphere/home'}, 'share-5'), ('shared-with', {'ref': 'person/me'}, 'share-6')):
    code, d = peer('POST', '/observe', {'bodies': [], 'observations': [
        {'subject': 'person/me', 'attr': name, 'value': value, 'at': iso(T0), 'source': {'kind': 'matrix', 'id': sid}, 'by': 'owner'}]})
    check('peer files a ' + name + ' row on the shared body', code == 200, d)
#  a plain row filed after them: once it is on the host, they went too
code, d = observe(peer, 'person/me', 'errand', 'post office', T0, 'share-7')
PRODDED[0] = 0
def errand_on_host():
    if time.time() - PRODDED[0] > 20:
        PRODDED[0] = time.time()
        peer('POST', '/sync')
    return attr(host, 'person/sarah', 'errand')
check('a plain row pushed after them reaches the host', bool(wait('the errand reaches the host', errand_on_host, 300)), attr(host, 'person/sarah', 'errand'))
check("the peer's sphere row never lands on the host (security audit)", not by_peer('sphere'), by_peer('sphere'))
check("nor its shared-with row", not by_peer('shared-with'), by_peer('shared-with'))
for name in ('sphere', 'shared-with', 'errand'):
    v = attr(peer, 'person/me', name)
    for r in (v if isinstance(v, list) else [v] if v else []):
        if source_id(r) in ('share-5', 'share-6', 'share-7'):
            retract(peer, r)
code, d = retract(peer, dictish(attr(peer, 'person/me', 'health')))
check('peer retracts the sensitive attribute', code == 200, d)
code, d = retract(peer, prow)
check('peer retracts mood', code == 200, d)
peer('POST', '/sync')
wait('the retraction reaches the host', lambda: absent(host, 'person/sarah', 'mood'), 90)

print('== a narrower share applies at once')
code, d = host('POST', '/share', {'id': 'person/sarah', 'ship': PEERNAME, 'mode': 'read'})
check('re-share in read mode answers ok', code == 200, d)
wait('the row turns to read without an offer', lambda: dictish(dictish(dictish(shares(peer)).get('accepted')).get(KEY)).get('mode') == 'read' and KEY not in dictish(dictish(shares(peer)).get('offers')), 30)

print('== revoke keeps the data')
code, d = observe(host, 'person/sarah', 'plan', 'dinner at seven', T0, 'share-3')
check('host observes plan', code == 200, d)
peer('POST', '/sync')
wait('the plan mirrors', lambda: attr(peer, 'person/me', 'plan'), 90)
check('the share group is not empty while the share is live', (group_ships() or 0) > 0, group_ships())
code, d = host('DELETE', '/share/person/sarah/' + PEERNAME)
check('revoke answers ok', code == 200, d)
wait('the peer row goes', lambda: gone_from(peer, 'accepted', KEY), 30)
check('the mirrored plan stays', dictish(attr(peer, 'person/me', 'plan')).get('value') == 'dinner at seven', attr(peer, 'person/me', 'plan'))
s = shares(host)
check('the host no longer lists the share', s is not None and PEERNAME not in dictish(dictish(s.get('shares')).get('person/sarah')), s)
wait('the share group empties on revoke', lambda: group_ships() == 0, 30)

print('== a re-share works')
code, d = host('POST', '/share', {'id': 'person/sarah', 'ship': PEERNAME, 'mode': 'read'})
check('share again', code == 200, d)
wait('a fresh offer', lambda: dictish(dictish(shares(peer)).get('offers')).get(KEY), 30)
time.sleep(5)
code, d = peer('POST', '/accept', {'host': HOSTNAME, 'id': 'person/sarah'})
check('accept again', code == 200, d)

print('== deleting a body drops its share')
code, d = host('DELETE', '/body/person/sarah')
check('the shared body goes', code == 200, d)
s = shares(host)
check('the host no longer lists the share of a deleted body',
      s is not None and 'person/sarah' not in dictish(s.get('shares')), s)
wait('the share group empties with the body', lambda: group_ships() == 0, 30)
code, d = host('POST', '/bodies', {'id': 'person/sarah', 'name': 'Sarah', 'ship': PEERNAME})
check('the body comes back for the rest of the gate', code == 200, d)
code, d = host('POST', '/share', {'id': 'person/sarah', 'ship': PEERNAME, 'mode': 'read'})
check('and is shared again, so the next run can revoke it', code == 200, d)

print("== the host's own self lands on person/<host>")
SELF = 'person/' + HOSTNAME[1:]
SELFKEY = HOSTNAME + '/person/me'
code, d = host('POST', '/share', {'id': 'person/me', 'ship': PEERNAME, 'mode': 'read'})
check('share the host self', code == 200 and dictish(d).get('ok') is True, d)
wait('the self offer reaches the peer', lambda: dictish(dictish(shares(peer)).get('offers')).get(SELFKEY), 30)
#  made fresh, so the accept names it
peer('DELETE', '/body/' + SELF)
time.sleep(5)
code, d = peer('POST', '/accept', {'host': HOSTNAME, 'id': 'person/me'})
check('accept lands on ' + SELF, code == 200 and dictish(d).get('target') == SELF, d)
name = wait('the self body is made', lambda: dictish(peer('GET', '/body/' + SELF)[1]).get('name'), 30)
check('named by its ship, not "me"', name == HOSTNAME, name)
code, d = observe(host, 'person/me', 'location', 'in the workshop', T0, 'self-1')
check('host observes its own location', code == 200, d)
peer('POST', '/sync')
#  the host's person/me may carry an older location from another gate, which mirrors first
row = dictish(wait('the host self row mirrors onto ' + SELF, lambda: (lambda r: r if dictish(r).get('value') == 'in the workshop' else None)(attr(peer, SELF, 'location')), 90))
check('the mirrored self row is the host claim', row.get('by') == HOSTNAME and source_id(row).startswith(HOSTNAME + '/') and row.get('value') == 'in the workshop', row)
code, d = retract(host, dictish(attr(host, 'person/me', 'location')))
check('the host self location is retracted', code == 200, d)
code, d = host('DELETE', '/share/person/me/' + PEERNAME)
check('revoke the self share', code == 200, d)
wait('the self row goes', lambda: gone_from(peer, 'accepted', SELFKEY), 30)

print('== an existing body keeps its name')
JOHNKEY = HOSTNAME + '/person/john'
code, d = host('POST', '/bodies', {'id': 'person/john', 'name': 'John', 'ship': '~zod'})
check('host person/john carries a third ship', code == 200, d)
code, d = peer('POST', '/bodies', {'id': 'person/john', 'name': 'Johnny'})
check('peer person/john is its own, with no ship', code == 200, d)
code, d = host('POST', '/share', {'id': 'person/john', 'ship': PEERNAME, 'mode': 'read'})
check('share person/john', code == 200 and dictish(d).get('ok') is True, d)
wait('the john offer reaches the peer', lambda: dictish(dictish(shares(peer)).get('offers')).get(JOHNKEY), 30)
code, d = peer('POST', '/accept', {'host': HOSTNAME, 'id': 'person/john'})
check('accept keeps the local id', code == 200 and dictish(d).get('target') == 'person/john', d)
code, d = peer('GET', '/body/person/john')
check('the peer body keeps its own name', code == 200 and dictish(d).get('name') == 'Johnny', d)
check('the peer body keeps its own ship', code == 200 and not dictish(d).get('ship'), d)
code, d = host('DELETE', '/share/person/john/' + PEERNAME)
check('revoke the john share', code == 200, d)
wait('the john row goes', lambda: gone_from(peer, 'accepted', JOHNKEY), 30)
code, d = host('DELETE', '/body/person/john')
check('the host john goes', code == 200, d)
code, d = peer('DELETE', '/body/person/john')
check('the peer john goes', code == 200, d)

print('== a deleted body tells the ship it was shared with (version 126)')
DELKEY = HOSTNAME + '/thing/gate-del'
code, d = host('POST', '/bodies', {'id': 'thing/gate-del', 'name': 'Gate delete'})
check('host makes a body to share', code == 200, d)
code, d = host('POST', '/share', {'id': 'thing/gate-del', 'ship': PEERNAME, 'mode': 'read'})
check('share it', code == 200, d)
wait('the delete offer reaches the peer', lambda: dictish(dictish(shares(peer)).get('offers')).get(DELKEY), 30)
ans = dictish(wait('the answer reaches the host', lambda: dictish(dictish(shares(host)).get('offer_answers')).get('thing/gate-del|' + PEERNAME), 90))
check('the host hears the offer was taken', ans.get('taken') is True, ans)
code, d = peer('POST', '/accept', {'host': HOSTNAME, 'id': 'thing/gate-del'})
check('the peer accepts', code == 200, d)
wait('the accepted row', lambda: dictish(dictish(shares(peer)).get('accepted')).get(DELKEY), 30)
code, d = host('DELETE', '/body/thing/gate-del')
check('the host deletes the shared body', code == 200, d)
check('the peer is told, and its accepted row goes', bool(wait('the revoke reaches the peer', lambda: gone_from(peer, 'accepted', DELKEY) or None, 120)),
      dictish(shares(peer)).get('accepted'))
peer('DELETE', '/body/thing/gate-del')

print('== refusals')
code, d = host('POST', '/share', {'id': 'nope', 'ship': PEERNAME})
check('share refuses a bad id', code == 400, d)
code, d = host('POST', '/share', {'id': 'person/sarah', 'ship': 'sarah'})
check('share refuses a bad ship', code == 400, d)
code, d = host('POST', '/share', {'id': 'person/sarah', 'ship': HOSTNAME})
check('share refuses this ship', code == 400, d)
code, d = host('POST', '/share', {'id': 'person/nobody', 'ship': PEERNAME})
check('share refuses an unknown body', code == 404, d)
code, d = host('DELETE', '/share/person/sarah/~zod')
check('revoke refuses a ship not shared with', code == 404, d)
code, d = peer('POST', '/accept', {'host': HOSTNAME, 'id': 'person/nobody'})
check('accept refuses an unknown offer', code == 404, d)
code, d = peer('POST', '/accept', {'host': 'nobody', 'id': 'person/sarah'})
check('accept refuses a bad host', code == 400, d)

print('== cleanup')
clean()
if fails:
    print('FAILED: ' + ', '.join(fails))
    sys.exit(1)
print('ALL OK (%d checks)' % count[0])
