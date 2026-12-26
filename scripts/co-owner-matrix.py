#!/usr/bin/env python3
"""co-owner-matrix.py HOST HJAR PEER PJAR
Two-ship gate for Trusted Co-Owner Ships (Phase 1: Slice 1a + Slice 1b).
HOST is the primary ship; PEER connects as a co-owner delegate.

Verifies:
  - Pairing handshake (POST /api/owners -> offer -> POST /api/owners/accept)
  - Overlapping-share precondition (refuses pairing while body/sphere shares link the pair)
  - Full owner read & write parity from PEER (sensitive attrs, private rows,
    observe/retract/correct/merge/delete, propose/approve/claim/done)
  - Attribution forcing: payload by:'page' from PEER is recorded as owner/<PEER>
  - Cross-ship owner claim handoff: claim on PEER, complete on HOST
  - Talon / bearer key forwarding through PEER (respecting key scope)
  - Primary-only 403 boundaries on PEER (co-owner add/drop, export, import)
  - Keys made through PEER: kept on HOST marked with PEER, they send a
    position through PEER, PEER revokes only its own, and they go when
    PEER leaves
  - Proxied calendar list route (GET /api/calendar/calendars)
  - Live beacon fan-out (write on HOST advances PEER's /beacon/rev)
  - Atomic watches (POST /api/watches, DELETE /api/watches/<id>) & GET /api/brief
  - MCP tool parity on PEER (if MCP server is enabled on PEER)
  - Disconnect & revoke lifecycle, beacon bump on mode change, preserved local store
Safe to rerun: cleans up all created test bodies, actions, keys, watches, and pairing."""
import secrets, sys, time
from datetime import datetime, timedelta, timezone
from gate import fails, check, wait, dictish, listish, iso
import gate

HOST, HJAR, PEER, PJAR = sys.argv[1:5]
HOSTNAME, PEERNAME = (str(gate.curl('GET', b + '/~/host')[1]).strip() for b in (HOST, PEER))
RUN = secrets.token_hex(3)
NOW = datetime.now(timezone.utc)


def api(base, jar, method, path, body=None, headers=None):
    return gate.curl(method, base + '/apps/orrery/api' + path, body, jar=jar, headers=headers or ())


def host(method, path, body=None, headers=None): return api(HOST, HJAR, method, path, body, headers)
def peer(method, path, body=None, headers=None): return api(PEER, PJAR, method, path, body, headers)


def peer_beacon():
    c, d = gate.curl('GET', PEER + '/grubbery/api/peek/apps/shell/desks/orrery.desk/desk/data/orrery.orrery_app/beacon/rev', jar=PJAR)
    try:
        return int(d)
    except Exception:
        return 0


def mcp(base, jar, tool_name, tool_args):
    body = {
        'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call',
        'params': {
            'name': 'call_tool',
            'arguments': {
                'tool_name': tool_name,
                'tool_args': tool_args,
                'path': gate.app(base, jar) + '/tools',
            },
        },
    }
    return gate.curl('POST', base + '/mcp', body, jar=jar)


LOCAL_BODY = 'thing/co-local-' + RUN
SENS_BODY = 'person/co-sens-' + RUN
WORK_BODY = 'thing/co-work-' + RUN
SPH_BODY = 'sphere/co-sp-' + RUN
MERGE_FROM = 'thing/co-mfrom-' + RUN
MERGE_INTO = 'thing/co-minto-' + RUN
WATCH_ID = 'co-watch-' + RUN
MINTED_KEY_ID = DKEY = LEFT_KEY = DROP_KEY = None

print('== co-owner ships gate between primary', HOSTNAME, 'and delegate', PEERNAME)

# Clean any leftover pairing from an aborted run
peer('POST', '/owners/leave', {})
host('DELETE', '/owners/' + PEERNAME)
peer('POST', '/owners/decline', {'host': HOSTNAME})

# Seed a local body on PEER to verify local data is preserved across delegate mode
c, _ = peer('POST', '/observe', {
    'bodies': [{'id': LOCAL_BODY, 'name': 'Local Before Pairing'}],
    'observations': [{'subject': LOCAL_BODY, 'attr': 'status', 'value': 'local-only', 'at': iso(NOW), 'conf': 100,
                      'source': {'kind': 'matrix', 'id': 'co-' + RUN}}],
})
check('peer seeds local body before pairing', c == 200, c)

# Seed a sensitive attribute on HOST
c, _ = host('POST', '/observe', {
    'bodies': [{'id': SENS_BODY, 'name': 'Sensitive Subject'}],
    'observations': [{'subject': SENS_BODY, 'attr': 'health', 'value': 'bp-normal-' + RUN, 'at': iso(NOW), 'conf': 100,
                      'source': {'kind': 'matrix', 'id': 'co-' + RUN}}],
})
check('host seeds sensitive attribute', c == 200, c)

# an observe answers before the body is filed, and a share of a body the
# ship has not filed yet is a 404
wait('the new body is filed on the host', lambda: host('GET', '/body/' + SENS_BODY)[0] == 200, 60)

# Precondition: overlapping body share blocks co-owner pairing
c, _ = host('POST', '/share', {'id': SENS_BODY, 'ship': PEERNAME, 'mode': 'read'})
check('host temporarily shares a body with peer', c == 200, c)
c, d = host('POST', '/owners', {'ship': PEERNAME, 'label': 'work'})
check('co-owner add refused while body share exists', c == 409, (c, d))
host('DELETE', '/share/' + SENS_BODY + '/' + PEERNAME)

# Mint a scoped key on HOST to verify Talon / Bearer forwarding through PEER
c, kd = host('POST', '/clients', {
    'name': 'co-owner-talon-' + RUN,
    'by': 'co-talon-' + RUN,
    'scope': {'kinds': ['thing'], 'actions': ['task'], 'write': True},
})
check('host mints scoped bearer key', c == 200 and bool(dictish(kd).get('token')), (c, kd))
MINTED_KEY_ID = dictish(kd).get('id')
TOKEN = dictish(kd).get('token', '')

def has_offer():
    rc, rd = peer('GET', '/owners')
    return rc == 200 and any(dictish(o).get('host') == HOSTNAME for o in listish(dictish(rd).get('offers')))


def host_lists_peer():
    rc, rd = host('GET', '/owners')
    return rc != 200 or PEERNAME in str(rd)


try:
    # 0. A declined offer ends on both ships: an add authorises the ship at
    # once, so a decline has to reach the primary
    c, d = host('POST', '/owners', {'ship': PEERNAME, 'label': 'work'})
    check('primary invites a delegate that will decline', c == 200, (c, d))
    wait('delegate receives the offer to decline', has_offer, 30)
    check('primary lists the ship while it waits', host_lists_peer())
    c, d = peer('POST', '/owners/decline', {'host': HOSTNAME})
    check('delegate declines', c == 200, (c, d))
    wait('a decline takes the ship off the primary', lambda: not host_lists_peer(), 45)
    if host_lists_peer():
        host('DELETE', '/owners/' + PEERNAME)

    # 1. Pairing handshake
    c, d = host('POST', '/owners', {'ship': PEERNAME, 'label': 'work'})
    check('primary invites delegate', c == 200 and dictish(d).get('ok') is True, (c, d))

    wait('delegate receives co-owner offer', has_offer, 30)

    c, d = peer('POST', '/owners/accept', {'host': HOSTNAME})
    check('delegate accepts co-owner offer', c == 200 and dictish(d).get('primary') == HOSTNAME, (c, d))

    # Wait for shell to apply /orrery/orrery-owners usergroup and first RPC to succeed
    def rpc_ready():
        rc, rd = peer('GET', '/body/' + SENS_BODY)
        return rc == 200 and dictish(dictish(dictish(rd).get('attrs')).get('health')).get('value') == 'bp-normal-' + RUN

    wait('delegate reads primary sensitive attribute over RPC', rpc_ready, 45)

    # 2. Primary-only 403 boundaries on delegate
    for label, meth, path, body in [
        ('add co-owner', 'POST', '/owners', {'ship': '~zod'}),
        ('drop co-owner', 'DELETE', '/owners/' + HOSTNAME, None),
        ('export', 'GET', '/export', None),
        ('import', 'POST', '/import', {}),
    ]:
        rc, rd = peer(meth, path, body)
        check('delegate refuses primary-only ' + label + ' with 403', rc == 403, (rc, rd))

    # 2b. A key made through the delegate, as Talon makes one when the
    # delegate is the ship it is signed in to: it lives on the primary,
    # marked with the delegate, and sends where the owner is through it
    def key_row(kid):
        rc, rd = host('GET', '/clients')
        return next((dictish(r) for r in listish(rd) if dictish(r).get('id') == kid), None) if rc == 200 else 'unread'
    DSCOPE = {'kinds': ['person'], 'actions': [], 'write': True}
    c, dk = peer('POST', '/clients', {'name': 'co-dtalon-' + RUN, 'by': 'co-dtalon-' + RUN, 'scope': DSCOPE})
    check('delegate makes a key, on the primary', c == 200 and bool(dictish(dk).get('token')), (c, dk))
    DKEY, DTOKEN = dictish(dk).get('id'), dictish(dk).get('token', '')
    wait('the key is on the primary, marked as made through the delegate', lambda: dictish(key_row(DKEY)).get('via') == PEERNAME, 15)
    at = iso(datetime.now(timezone.utc) - timedelta(seconds=5))
    c, d = gate.curl('POST', PEER + '/apps/orrery/api/position', {'lat': 39.62, 'lon': -104.97, 'acc': 12, 'at': at}, token=DTOKEN)
    check('the key sends a position through the delegate', c == 200, (c, d))
    wait('the primary holds that position', lambda: dictish(host('GET', '/travel')[1]).get('position_at') == at, 15)
    c, d = peer('DELETE', '/clients/' + str(MINTED_KEY_ID))
    check('delegate cannot revoke a key the primary made', c == 403, (c, d))
    check('that key is still on the primary', bool(key_row(MINTED_KEY_ID)), key_row(MINTED_KEY_ID))
    c, d = gate.curl('POST', PEER + '/apps/orrery/api/clients', {'name': 'bad', 'scope': DSCOPE}, token=TOKEN)
    check('a bearer key through the delegate cannot make keys', c == 403, (c, d))
    c, d = peer('DELETE', '/clients/' + str(DKEY))
    check('delegate revokes a key it made', c == 200, (c, d))
    wait('that key is gone from the primary', lambda: key_row(DKEY) is None, 15)
    c, dk = peer('POST', '/clients', {'name': 'co-dleft-' + RUN, 'by': 'co-dleft-' + RUN, 'scope': DSCOPE})
    check('delegate makes a key to outlast it', c == 200, (c, dk))
    LEFT_KEY = dictish(dk).get('id')
    wait('it is on the primary', lambda: bool(key_row(LEFT_KEY)), 15)

    # 3. Attribution forcing: payload by:'page' becomes owner/<PEERNAME>
    c, d = peer('POST', '/observe', {
        'bodies': [{'id': WORK_BODY, 'name': 'Work Item'}],
        'observations': [{'subject': WORK_BODY, 'attr': 'status', 'value': 'from-delegate', 'at': iso(NOW),
                          'conf': 100, 'by': 'page', 'source': {'kind': 'web', 'id': 'co-' + RUN}}],
    })
    check('delegate observes body on primary', c == 200, (c, d))
    def stored_by():
        return dictish(dictish(dictish(host('GET', '/body/' + WORK_BODY)[1]).get('attrs')).get('status')).get('by')
    wait('primary stores delegate write as owner/' + PEERNAME + ' (not page)', lambda: stored_by() == 'owner/' + PEERNAME, 15)

    # 4. Cross-ship owner claim handoff
    c, ad = peer('POST', '/act', {'kind': 'task', 'title': 'Cross-ship claim ' + RUN, 'about': [WORK_BODY], 'by': 'page'})
    check('delegate proposes action on primary', c == 200, (c, ad))
    aid = dictish(ad).get('id')
    if dictish(ad).get('status') == 'proposed':
        c, _ = peer('POST', '/actions/' + aid, {'status': 'approved', 'by': 'page'})
        check('delegate approves action on primary', c == 200, c)
    c, _ = peer('POST', '/actions/' + aid, {'status': 'claimed', 'by': 'page'})
    check('delegate claims action on primary', c == 200, c)
    c, _ = host('POST', '/actions/' + aid, {'status': 'done', 'note': 'finished on primary'})
    check('primary completes action claimed by delegate owner', c == 200, c)

    # 5. Merge + Delete parity from delegate
    peer('POST', '/observe', {
        'bodies': [{'id': MERGE_FROM, 'name': 'MFrom'}, {'id': MERGE_INTO, 'name': 'MInto'}],
        'observations': [{'subject': MERGE_FROM, 'attr': 'status', 'value': 'm1', 'at': iso(NOW), 'conf': 100,
                          'source': {'kind': 'web', 'id': 'co-m-' + RUN}}],
    })
    #  the writer answers before it applies: let both bodies land first
    wait('both bodies to merge have landed', lambda: all(host('GET', '/body/' + b)[0] == 200 for b in (MERGE_FROM, MERGE_INTO)), 15)
    c, d = peer('POST', '/merge', {'from': MERGE_FROM, 'into': MERGE_INTO})
    check('delegate merges bodies on primary', c == 200, (c, d))
    c, _ = peer('DELETE', '/body/' + MERGE_INTO)
    check('delegate deletes body on primary', c == 200, c)

    # 6. Talon / Bearer key forwarding through delegate
    bh = ['Authorization: Bearer ' + TOKEN]
    c, d = gate.curl('GET', PEER + '/apps/orrery/api/body/' + WORK_BODY, headers=bh)
    check('bearer key reads in-scope thing via delegate', c == 200, (c, d))
    c, d = gate.curl('GET', PEER + '/apps/orrery/api/body/' + SENS_BODY, headers=bh)
    check('bearer key blocked from out-of-scope person via delegate', c in (403, 404), (c, d))

    # 7. Calendar list proxy, GET /api/brief, and atomic watches
    c, d = peer('GET', '/calendar/calendars')
    check('delegate proxies /calendar/calendars', c == 200 and isinstance(d, list), (c, d))
    c, d = peer('GET', '/brief')
    check('delegate proxies /brief', c == 200 and 'bodies' in dictish(d), (c, d))
    #  the page's owner reads pass through like the old ones: asked of the delegate, answered by the primary
    #  a sphere body the primary holds, since the preview is a 404 for one it does not
    host('POST', '/observe', {
        'bodies': [{'id': SPH_BODY, 'name': 'Co sphere ' + RUN}],
        'observations': [{'subject': SPH_BODY, 'attr': 'summary', 'value': 'the co-owner preview sphere', 'at': iso(NOW),
                          'conf': 100, 'source': {'kind': 'web', 'id': 'co-sp-' + RUN}}],
    })
    wait('the sphere body has landed on the primary', lambda: host('GET', '/body/' + SPH_BODY)[0] == 200, 15)
    c, d = peer('GET', '/sphere-preview?sphere=' + SPH_BODY)
    check('delegate proxies /sphere-preview, answered by the primary', c == 200 and 'members' in dictish(d) and 'held' in dictish(d), (c, d))
    c, d = peer('GET', '/private?rows=1')
    check('delegate proxies /private?rows=1', c == 200 and isinstance(dictish(d).get('rows'), list), (c, d))
    c, d = peer('GET', '/log')
    check('delegate proxies /log', c == 200 and isinstance(d, list), (c, d))
    c, d = gate.curl('GET', PEER + '/apps/orrery/api/sphere-preview?sphere=' + SPH_BODY, headers=['Authorization: Bearer ' + TOKEN])
    check('a bearer key through the delegate is refused /sphere-preview', c == 403 and dictish(d).get('error') == 'owner only', (c, d))
    c, d = peer('POST', '/watches', {'id': WATCH_ID, 'type': 'renewal', 'label': 'Test', 'subject': WORK_BODY, 'renews_on': '2027-01-01'})
    check('delegate adds watch atomically via POST /watches', c == 200, (c, d))
    c, d = peer('DELETE', '/watches/' + WATCH_ID)
    check('delegate drops watch atomically via DELETE /watches/<id>', c == 200, (c, d))

    # 8. Live beacon fan-out
    rev0 = peer_beacon()
    host('POST', '/observe', {
        'bodies': [],
        'observations': [{'subject': WORK_BODY, 'attr': 'notes', 'value': 'beacon-ping-' + RUN, 'at': iso(NOW),
                          'conf': 100, 'source': {'kind': 'matrix', 'id': 'co-bcn-' + RUN}}],
    })
    wait('write on primary advances delegate /beacon/rev', lambda: peer_beacon() > rev0, 15)

    # 9. Slice 1b: MCP parity on delegate (when /mcp responds)
    mc, md = mcp(PEER, PJAR, 'orrery_brief', {})
    if mc == 200:
        check('MCP orrery_brief on delegate returns primary data', WORK_BODY in str(md), md)
    else:
        print('  skip MCP checks on delegate (/mcp answered %s)' % mc)

    # 10. Disconnect & local store restoration
    rev_before_leave = peer_beacon()
    c, d = peer('POST', '/owners/leave', {})
    check('delegate disconnects cleanly', c == 200 and dictish(d).get('left') == HOSTNAME, (c, d))
    wait('local /beacon/rev bumped on leave', lambda: peer_beacon() != rev_before_leave, 15)
    c, d = peer('GET', '/body/' + LOCAL_BODY)
    check('delegate local store restored intact after leave', c == 200, (c, d))
    c, d = peer('GET', '/body/' + SENS_BODY)
    check('primary sensitive body no longer visible on delegate after leave', c == 404, (c, d))
    wait('a key made through the delegate goes when it leaves', lambda: key_row(LEFT_KEY) is None, 30)

    # 11. Paired again, then dropped by the primary: a key made through
    # the delegate goes with it and opens nothing on the primary
    c, d = host('POST', '/owners', {'ship': PEERNAME, 'label': 'work'})
    check('primary invites the delegate again', c == 200, (c, d))
    wait('delegate receives the second offer', has_offer, 30)
    c, d = peer('POST', '/owners/accept', {'host': HOSTNAME})
    check('delegate accepts again', c == 200, (c, d))
    wait('delegate reads the primary again', rpc_ready, 45)
    c, dk = peer('POST', '/clients', {'name': 'co-ddrop-' + RUN, 'by': 'co-ddrop-' + RUN, 'scope': DSCOPE})
    check('delegate makes a key before it is dropped', c == 200, (c, dk))
    DROP_KEY, DROP_TOKEN = dictish(dk).get('id'), dictish(dk).get('token', '')
    wait('it is on the primary', lambda: bool(key_row(DROP_KEY)), 15)
    c, d = host('DELETE', '/owners/' + PEERNAME)
    check('primary drops the delegate', c == 200, (c, d))
    wait('a key made through the delegate goes when the primary drops it', lambda: key_row(DROP_KEY) is None, 30)
    c, d = gate.curl('GET', HOST + '/apps/orrery/api/travel', token=DROP_TOKEN)
    check('that key opens nothing on the primary', c == 403, (c, d))
finally:
    peer('POST', '/owners/leave', {})
    host('DELETE', '/owners/' + PEERNAME)
    for kid in (MINTED_KEY_ID, DKEY, LEFT_KEY, DROP_KEY):
        if kid:
            host('DELETE', '/clients/' + str(kid))
    for bid in (SENS_BODY, WORK_BODY, MERGE_FROM, MERGE_INTO):
        host('DELETE', '/body/' + bid)
    peer('DELETE', '/body/' + LOCAL_BODY)

if fails:
    print('FAILED:', len(fails))
    sys.exit(1)
print('ALL OK')
