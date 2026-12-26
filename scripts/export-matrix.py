#!/usr/bin/env python3
"""Live gate for GET /api/export and POST /api/import.

  python3 -u scripts/export-matrix.py <base-url> <cookie-jar>

Saves the ship's current state via /api/export first, exercises auth,
CSRF, dry-run, confirm guard, full lossless restore (bodies, live and
retracted observations, actions, settings/secrets, minted keys, share
exclusion), and restores the original snapshot at the end.
"""
import json, os, subprocess, sys, tempfile, time
from gate import fails, count, check, dictish, listish
import gate

URL = sys.argv[1].rstrip('/')
JAR = sys.argv[2]
API = URL + '/apps/orrery/api'
SHIP = str(gate.curl('GET', URL + '/~/host')[1]).strip()


def req(method, path, body=None, token=None, headers=(), raw=None):
    return gate.curl(method, API + path, body=body, jar=None if token else JAR,
                     token=token, headers=headers, raw=raw)


def fetch_raw(path, token=None):
    cmd = ['curl', '-s', '-D', '-', '-X', 'GET', API + path]
    if token:
        cmd += ['-H', 'Authorization: Bearer ' + token]
    else:
        cmd += ['-b', JAR]
    r = subprocess.run(cmd, capture_output=True)
    head, _, body = r.stdout.partition(b'\r\n\r\n')
    lines = head.decode('latin-1').splitlines()
    code = int(lines[0].split()[1]) if lines else 0
    hdrs = {}
    for ln in lines[1:]:
        if ':' in ln:
            k, v = ln.split(':', 1)
            hdrs[k.strip().lower()] = v.strip()
    return code, hdrs, body


def post_raw(path, data, content_type='application/octet-stream', token=None, headers=()):
    with tempfile.NamedTemporaryFile(delete=False) as tf:
        tf.write(data)
        tmp = tf.name
    try:
        cmd = ['curl', '-s', '-X', 'POST', '-w', '\n%{http_code}', API + path]
        if token:
            cmd += ['-H', 'Authorization: Bearer ' + token]
        elif token is not False:
            cmd += ['-b', JAR]
        if content_type is not None:
            cmd += ['-H', 'content-type: ' + content_type]
        for h in headers:
            cmd += ['-H', h]
        cmd += ['--data-binary', '@' + tmp]
        out = subprocess.run(cmd, capture_output=True, text=True).stdout
        text, _, code = out.rpartition('\n')
        try:
            parsed = json.loads(text) if text else None
        except json.JSONDecodeError:
            parsed = text
        return int(code or 0), parsed
    finally:
        os.unlink(tmp)


print('== export/import gate against %s ==' % URL)

#  0. Baseline backup of whatever the ship holds right now
code, hdrs, baseline_jam = fetch_raw('/export')
check('GET /api/export answers 200 octet-stream with attachment header',
      code == 200 and hdrs.get('content-type') == 'application/octet-stream'
      and 'attachment; filename="orrery-' in hdrs.get('content-disposition', '')
      and hdrs.get('cache-control') == 'no-store' and len(baseline_jam) > 10,
      (code, hdrs, len(baseline_jam)))

#  1. Auth and CSRF guards
code, _ = gate.curl('GET', API + '/export')
check('unauthenticated GET /api/export is 403', code == 403, code)
code, _ = post_raw('/import?dry=1', baseline_jam, token=False)
check('unauthenticated POST /api/import is 403', code == 403, code)

#  Mint a read+write key and verify it cannot export or import
code, minted = req('POST', '/clients', {
    'name': 'export-gate-key',
    'scope': {'read': ['person', 'place'], 'write': True, 'actions': ['task']}
})
key_id = dictish(minted).get('id', '')
key_tok = dictish(minted).get('token', '')
check('minted test key', code == 200 and bool(key_tok), (code, minted))

code, _, _ = fetch_raw('/export', token=key_tok)
check('API key cannot GET /api/export (403)', code == 403, code)
code, d = post_raw('/import?dry=1', baseline_jam, token=key_tok)
check('API key cannot POST /api/import (403)', code == 403, (code, d))

code, d = post_raw('/import?dry=1', b'{}', content_type='application/json')
check('POST /api/import rejects application/json (415)', code == 415, (code, d))
code, d = post_raw('/import?dry=1', b'')
check('POST /api/import rejects empty body (400)', code == 400, (code, d))
code, d = post_raw('/import?dry=1', baseline_jam, headers=('sec-fetch-site: cross-site',))
check('POST /api/import rejects cross-site (403)', code == 403, (code, d))
code, d = post_raw('/import?dry=1', b'not-a-valid-jam-payload')
check('POST /api/import rejects garbage bytes (400)', code == 400, (code, d))

#  2. Seed rich state: body, live + retracted obs, action, rhythm, correction, telegram secret, share
TAG = 'exp%d' % int(time.time())
BID = 'person/' + TAG
code, obs_res = req('POST', '/observe', {
    'bodies': [{'id': BID, 'name': 'Export Subject', 'aliases': ['expsub']}],
    'observations': [
        {'subject': BID, 'attr': 'location', 'value': 'Lisbon', 'source': {'kind': 'user', 'id': TAG + '-1'}},
        {'subject': BID, 'attr': 'note', 'value': 'retract-me', 'source': {'kind': 'user', 'id': TAG + '-2'}},
    ]
})
obs_list = listish(dictish(obs_res).get('observations'))
check('seeded body and two observations', code == 200 and len(obs_list) == 2, (code, obs_res))
oid_retract = dictish(obs_list[1]).get('id', '')
code, _ = req('POST', '/retract', {'id': oid_retract, 'note': 'retracted before export'})
check('retracted second observation', code == 200, code)

code, act_res = req('POST', '/act', {
    'kind': 'task', 'title': 'Export Task ' + TAG, 'about': [BID]
})
aid = dictish(act_res).get('id', '')
check('seeded action', code == 200 and bool(aid), (code, act_res))
code, _ = req('POST', '/actions/' + aid, {'status': 'done', 'note': 'finished before export'})
check('marked seeded action done', code == 200, code)

code, _ = req('PUT', '/rhythm', {'brief_at': '06:45', 'quiet_from': '22:15'})
check('set custom rhythm', code == 200, code)

code, _ = req('POST', '/correct', {'subject': BID, 'attr': 'role', 'value': 'wrong-role', 'why': 'export gate'})
check('added correction', code == 200, code)

code, _ = req('PUT', '/telegram', {'token': '999:export-secret', 'secret': 'wh-secret-' + TAG, 'enabled': False})
check('set telegram secret', code == 200, code)

BID2 = 'person/sh-' + TAG
code, _ = req('POST', '/observe', {
    'bodies': [{'id': BID2, 'name': 'Shared Subject'}],
    'observations': [{'subject': BID2, 'attr': 'location', 'value': 'Porto', 'source': {'kind': 'user', 'id': TAG + '-s'}}]
})
check('seeded second body for share exclusion test', code == 200, code)
code, _ = req('POST', '/share', {'id': BID2, 'ship': '~zod', 'mode': 'read'})
check('created share that must be excluded on import', code == 200, code)
code, sh_pre = req('GET', '/shares')
check('share is active before export', BID2 in dictish(dictish(sh_pre).get('shares')), (code, sh_pre))

#  3. Export seeded state
code, hdrs, seeded_jam = fetch_raw('/export')
check('exported seeded bundle', code == 200 and len(seeded_jam) > len(baseline_jam), (code, len(seeded_jam)))

#  4. Mutate state AFTER export (delete body, add junk body, add junk action, change rhythm)
code, _ = req('DELETE', '/body/' + BID)
check('deleted seeded body after export', code == 200, code)

JUNK = 'person/junk-' + TAG
code, _ = req('POST', '/observe', {
    'bodies': [{'id': JUNK, 'name': 'Post Export Junk'}],
    'observations': [{'subject': JUNK, 'attr': 'location', 'value': 'Nowhere', 'source': {'kind': 'user', 'id': TAG + '-j'}}]
})
check('created post-export junk body', code == 200, code)

code, junk_act = req('POST', '/act', {'kind': 'task', 'title': 'Post Export Action ' + TAG})
junk_aid = dictish(junk_act).get('id', '')
check('created post-export junk action', code == 200 and bool(junk_aid), (code, junk_act))

code, _ = req('PUT', '/rhythm', {'brief_at': '09:30'})
check('changed rhythm after export', code == 200, code)

#  5. Dry-run import
code, dry = post_raw('/import?dry=1', seeded_jam)
token = dictish(dry).get('confirm', '')
check('dry-run returns summary and confirm token',
      code == 200 and bool(token) and dictish(dry).get('from_ship') == SHIP
      and dictish(dry).get('bodies', 0) >= 2 and dictish(dry).get('actions', 0) >= 1,
      (code, dry))

code, still_junk = req('GET', '/body/' + JUNK)
check('dry-run did not modify ship state', code == 200 and dictish(still_junk).get('id') == JUNK, (code, still_junk))

#  6. Confirm guard
code, d = post_raw('/import', seeded_jam)
check('POST /api/import without confirm is 400', code == 400, (code, d))
code, d = post_raw('/import?confirm=00000000', seeded_jam)
check('POST /api/import with wrong confirm is 400', code == 400, (code, d))

#  7. Apply import
code, applied = post_raw('/import?confirm=' + token, seeded_jam)
check('POST /api/import with confirm succeeds',
      code == 200 and dictish(applied).get('ok') is True and dictish(applied).get('to_ship') == SHIP,
      (code, applied))

#  Verify full restore
code, body = req('GET', '/body/' + BID)
obs_back = listish(dictish(body).get('observations'))
retracted_back = [o for o in obs_back if dictish(o).get('id') == oid_retract and dictish(o).get('status') == 'retracted']
check('deleted body restored with live attr and retracted observation',
      code == 200 and dictish(dictish(body).get('attrs')).get('location', {}).get('value') == 'Lisbon'
      and len(retracted_back) == 1 and retracted_back[0].get('note') == 'retracted before export',
      (code, body))

code, _ = req('GET', '/body/' + JUNK)
check('post-export junk body removed by import', code == 404, code)

code, acts = req('GET', '/actions?status=all')
act_map = {dictish(a).get('id'): dictish(a) for a in listish(acts)}
check('seeded done action restored with history and junk action gone',
      code == 200 and aid in act_map and act_map[aid].get('status') == 'done'
      and act_map[aid].get('note') == 'finished before export'
      and len(listish(act_map[aid].get('history'))) >= 2 and junk_aid not in act_map,
      (code, aid, list(act_map.keys())[:10]))

code, b2 = req('GET', '/body/' + BID2)
check('shared body itself restored while its share was excluded',
      code == 200 and dictish(dictish(b2).get('attrs')).get('location', {}).get('value') == 'Porto',
      (code, b2))

code, rhy = req('GET', '/rhythm')
check('rhythm restored', code == 200 and dictish(rhy).get('brief_at') == '06:45' and dictish(rhy).get('quiet_from') == '22:15', (code, rhy))

code, corrs = req('GET', '/corrections')
check('corrections restored', code == 200 and any(dictish(c).get('subject') == BID for c in listish(corrs)), (code, corrs))

code, tg = req('GET', '/telegram')
check('telegram secrets restored (still masked)',
      code == 200 and dictish(tg).get('token_set') is True and dictish(tg).get('secret_set') is True
      and '999:export-secret' not in json.dumps(tg), (code, tg))

code, key_state = req('GET', '/state', token=key_tok)
check('minted client key still works after import', code == 200, (code, str(key_state)[:200]))

code, sh = req('GET', '/shares')
check('shares excluded and cleared on import',
      code == 200 and dictish(sh).get('shares') == {} and dictish(sh).get('offers') == {}
      and dictish(sh).get('accepted') == {}, (code, sh))

code, st = req('GET', '/state')
check('GET /api/state works after import (current.noun rebuilt)', code == 200 and isinstance(st, dict), code)

#  8. Restore original baseline snapshot so the ship is left clean
code, dry_base = post_raw('/import?dry=1', baseline_jam)
base_tok = dictish(dry_base).get('confirm', '')
check('baseline dry-run succeeds', code == 200 and bool(base_tok), (code, dry_base))
code, res_base = post_raw('/import?confirm=' + base_tok, baseline_jam)
check('baseline restore succeeds', code == 200 and dictish(res_base).get('ok') is True, (code, res_base))

print()
if fails:
    print('FAILED %d of %d: %s' % (len(fails), count[0], ', '.join(fails)))
    sys.exit(1)
print('ALL OK (%d checks)' % count[0])
