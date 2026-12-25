#!/usr/bin/env python3
"""key-matrix.py HOST JAR
The key gate for orrery (spec section 11, phase 3) against a fake ship.
The owner (JAR, from POST /~/login) marks health sensitive, mints a
triage key, a key that writes the sensitive attributes, a todo key, a
narrow key and two read-only keys, and the keys then see and write
exactly their scope and read nothing sensitive.
Exits 1 on any failure. Safe to rerun: it revokes what it minted,
retracts what it observed, deletes the bodies it made and restores the
starter policy and the schema it found."""
import json, sys, time
from gate import fails, count, check, dictish, listish, iso, all_ok
import gate
from datetime import datetime, timedelta, timezone

HOST, JAR = sys.argv[1:3]
API = HOST + '/apps/orrery/api'
#  a deleted body cannot be made again under its old id, so the bodies
#  this gate deletes carry the run's own suffix
RUN = '-' + str(int(time.time()))
STARTER = {'auto': ['task', 'note'], 'push': 'proposed', 'retention_days': 365}
STARTER_SCHEMA = [None]
def curl(method, path, body=None, jar=None, token=None, timeout=60):
    code, d = gate.curl(method, API + path, body, jar=jar, token=token, timeout=timeout)
    #  the ship answers /act before the row is in its list, by up to two
    #  seconds, so wait for the row: the next check acts on it
    if (method, path, code) == ('POST', '/act', 200) and dictish(d).get('id'):
        for _ in range(20):
            if d['id'] in json.dumps(gate.curl('GET', API + '/actions', jar=JAR, timeout=timeout)[1]):
                break
            time.sleep(0.5)
    return code, d


def owner(method, path, body=None):
    return curl(method, path, body, jar=JAR)


def as_key(token):
    return lambda method, path, body=None: curl(method, path, body, token=token)


def obs(subject, attr, value, at, sid):
    """every payload lies about by, so a forced by is visible"""
    return {'subject': subject, 'attr': attr, 'value': value, 'at': iso(at),
            'source': {'kind': 'matrix', 'id': sid}, 'by': 'liar'}


def attrs_of(side, bid):
    """(code, the attrs map) with the map None when the read failed"""
    code, d = side('GET', '/body/' + bid)
    return code, (dictish(dictish(d).get('attrs')) if code == 200 else None)


def state_ids(side):
    code, d = side('GET', '/state')
    if code != 200:
        return None
    return {b.get('id'): b for b in listish(dictish(d).get('bodies')) if isinstance(b, dict)}


def retract_all(bid, names):
    #  a retracted winner hands the attribute to the row under it, which
    #  may be this gate's too (a status the reader wrote from a page), so
    #  each name is retracted until nothing is live, or five times
    for _ in range(5):
        code, a = attrs_of(owner, bid)
        rows = [dictish(dictish(a).get(n)) for n in names]
        live = [r['obs'] for r in rows if r.get('obs')]
        if not live:
            return
        for o in live:
            owner('POST', '/retract', {'id': o, 'note': 'key gate'})


def clean():
    code, d = owner('GET', '/clients')
    for c in listish(d):
        if isinstance(c, dict) and str(c.get('name', '')).startswith('key-gate '):
            owner('DELETE', '/clients/' + str(c.get('id')))
    retract_all('person/me', ('health', 'status', 'mood', 'spouse', 'home'))
    retract_all('thing/subaru', ('status',))
    owner('PUT', '/policy', STARTER)
    if STARTER_SCHEMA[0] is not None:
        owner('PUT', '/schema', STARTER_SCHEMA[0])
    for a in listish(owner('GET', '/actions?status=open')[1]):
        if isinstance(a, dict) and str(a.get('title', '')).startswith('key gate'):
            owner('POST', '/actions/' + str(a.get('id')), {'status': 'dismissed', 'note': 'key gate'})
    owner('DELETE', '/body/place/lake-house' + RUN)
    owner('DELETE', '/body/situation/key-gate' + RUN)


T0 = datetime.now(timezone.utc) - timedelta(hours=1)
T1 = T0 + timedelta(minutes=30)  # later than T0, so the key's row wins over the owner's
print('== setup')
clean()
code, d = owner('POST', '/bodies', {'id': 'thing/subaru', 'name': 'the Subaru'})
check('owner reaches thing/subaru', code == 200, d)
code, d = owner('PUT', '/policy', dict(STARTER, sensitive=['health']))
check('policy marks health sensitive', code == 200, d)
code, d = owner('GET', '/schema')
check('the owner reads the schema', code == 200 and isinstance(dictish(d).get('kinds'), dict), d)
base = json.loads(json.dumps(d)) if code == 200 else {'kinds': {}}
STARTER_SCHEMA[0] = json.loads(json.dumps(base))  # the schema as found
base_person = dictish(dictish(base.get('kinds')).get('person'))
base_person['attrs'] = [a for a in listish(base_person.get('attrs')) if a != 'health']
run_schema = json.loads(json.dumps(base))
dictish(dictish(run_schema.get('kinds')).get('person'))['attrs'] = base_person['attrs'] + ['health']
code, d = owner('PUT', '/schema', run_schema)
check('the schema names health among the person attributes', code == 200, d)
code, d = owner('POST', '/observe', {'bodies': [], 'observations': [
    obs('person/me', 'health', 'flu', T0, 'kg-1'), obs('person/me', 'status', 'working from bed', T0, 'kg-2')]})
check('owner observes health and status', code == 200 and all_ok(d, 'observations', 2), d)

print('== minting')
code, d = owner('POST', '/clients', {'name': 'key-gate triage', 'by': 'talon',
                                     'scope': {'kinds': ['person', 'thing', 'place', 'situation'], 'actions': [], 'write': True}})
check('mint the triage key', code == 200 and '.' in str(dictish(d).get('token', '')), d)
triage_id, triage_tok = dictish(d).get('id'), str(dictish(d).get('token', ''))
triage = as_key(triage_tok)
code, d = owner('POST', '/clients', {'name': 'key-gate todo', 'by': 'todo-app',
                                     'scope': {'kinds': [], 'actions': ['task'], 'write': True}})
check('mint the todo key', code == 200 and '.' in str(dictish(d).get('token', '')), d)
todo_id, todo_tok = dictish(d).get('id'), str(dictish(d).get('token', ''))
todo = as_key(todo_tok)
code, d = owner('POST', '/clients', {'name': 'key-gate reader', 'by': 'reader',
                                     'scope': {'kinds': ['person'], 'actions': [], 'write': False}})
check('mint the read-only key', code == 200 and '.' in str(dictish(d).get('token', '')), d)
reader_id, reader_tok = dictish(d).get('id'), str(dictish(d).get('token', ''))
reader = as_key(reader_tok)
code, d = owner('GET', '/clients')
rows = {c.get('id'): c for c in listish(d) if isinstance(c, dict)}
check('the owner lists the keys without secrets', code == 200 and triage_id in rows
      and not any(k in rows[triage_id] for k in ('hash', 'salt', 'token')), d)
check('a fresh key has no last use', triage_id in rows and rows[triage_id].get('used') is None, rows.get(triage_id))
code, d = owner('POST', '/clients', {'name': 'key-gate bad', 'by': 'x', 'scope': {'kinds': ['Nope']}})
check('a bad scope is 400', code == 400, d)
code, d = owner('POST', '/clients', {'name': '', 'by': 'x', 'scope': {}})
check('a missing name is 400', code == 400, d)

print('== the triage key sees its kinds and never the sensitive attribute')
ids = state_ids(triage)
check('the triage key reads the state', ids is not None and 'person/me' in ids, ids)
me = dictish(dictish(ids).get('person/me'))
check('the state hides health and shows status', 'health' not in dictish(me.get('attrs'))
      and dictish(dictish(me.get('attrs')).get('status')).get('value') == 'working from bed', me)
code, a = attrs_of(triage, 'person/me')
check('the body view hides health', code == 200 and a is not None and 'health' not in a and 'status' in a, a)
code, d = triage('GET', '/body/person/me')
tl = [o.get('attr') for o in listish(dictish(d).get('observations')) if isinstance(o, dict)]
check('the timeline hides health', code == 200 and 'health' not in tl and 'status' in tl, tl)
code, a = attrs_of(owner, 'person/me')
check('the owner still sees health', code == 200 and a is not None and 'health' in a, a)
code, d = triage('GET', '/resolve?q=subaru')
check('resolve answers a body in scope', code == 200 and any(dictish(r).get('id') == 'thing/subaru' for r in listish(d)), d)
ids = state_ids(todo)
check('the todo key sees no bodies', ids is not None and ids == {}, ids)
code, d = todo('GET', '/body/person/me')
check('a body outside the scope is 404 for the todo key', code == 404, d)
code, d = todo('GET', '/resolve?q=subaru')
check('resolve answers nothing to the todo key', code == 200 and d == [], d)

print('== writes carry the key identity and stay in scope')
code, d = triage('POST', '/observe', {'bodies': [], 'observations': [obs('thing/subaru', 'status', 'in the shop', T0, 'kg-3')]})
check('the triage key observes in scope', code == 200 and all_ok(d, 'observations', 1), d)
code, a = attrs_of(owner, 'thing/subaru')
check('by is the key identity, not the payload', dictish(dictish(a).get('status')).get('by') == 'talon', a)
code, d = triage('POST', '/observe', {'bodies': [], 'observations': [obs('person/me', 'health', 'better', T0, 'kg-4')]})
check('a sensitive attribute is 403 for a key', code == 403, d)
forged = dict(obs('person/me', 'mood', 'forged', T0, 'kg-15'), source={'kind': 'ship', 'id': '~zod/x'})
code, d = owner('POST', '/observe', {'bodies': [], 'observations': [forged]})
o = listish(dictish(d).get('observations'))
check('a ship source is refused per item', code == 200 and len(o) == 1 and dictish(o[0]).get('ok') is False
      and dictish(o[0]).get('error') == 'source.kind: reserved for the inbox', d)
code, a = attrs_of(owner, 'person/me')
check('the forged ship claim was not written', dictish(dictish(a).get('mood')).get('value') != 'forged', a)
code, d = triage('POST', '/observe', {'bodies': [], 'observations': [obs('person/me', 'telegram', '999', T0, 'kg-16')]})
check('an address attribute is 403 for a key without sensitive write', code == 403, d)
code, d = triage('POST', '/observe', {'bodies': [{'id': 'org/acme', 'name': 'Acme'}], 'observations': []})
check('a body outside the kinds is 403', code == 403, d)
code, d = triage('POST', '/observe', {'bodies': [], 'observations': [obs('org/acme', 'status', 'x', T0, 'kg-5')]})
check('a subject outside the kinds is 403', code == 403, d)
code, d = triage('POST', '/observe', {'bodies': [], 'observations': [
    obs('person/me', 'status', 'mixed batch', T0, 'kg-10'), obs('org/acme', 'status', 'x', T0, 'kg-11')]})
check('a mixed batch is 403', code == 403, d)
code, a = attrs_of(owner, 'person/me')
check('the in-scope half of a refused batch was not written',
      code == 200 and dictish(dictish(a).get('status')).get('value') == 'working from bed', a)
code, d = triage('POST', '/bodies', {'id': 'person/sam', 'name': 'Sam', 'ship': '~zod'})
check('a key may not set a body ship', code == 403 and dictish(d).get('error') == 'not in scope: ship', (code, d))
code, d = triage('POST', '/observe', {'bodies': [{'id': 'person/sam', 'name': 'Sam', 'ship': '~zod'}], 'observations': []})
check('a key may not set a ship in an observe batch',
      code == 403 and dictish(d).get('error') == 'not in scope: ship', (code, d))
code, d = triage('POST', '/bodies', {'id': 'place/lake-house' + RUN, 'name': 'the lake house'})
check('the triage key creates a body in scope', code == 200, d)
code, d = triage('POST', '/bodies', {'id': 'org/acme', 'name': 'Acme'})
check('a body outside the kinds is 403 on bodies too', code == 403, d)
code, d = reader('POST', '/observe', {'bodies': [], 'observations': [obs('person/me', 'mood', 'fine', T0, 'kg-6')]})
check('a read-only key cannot observe', code == 403, d)
code, a = attrs_of(reader, 'person/me')
check('the read-only key still reads its kinds', code == 200 and a is not None and 'status' in a and 'health' not in a, a)
code, d = owner('POST', '/observe', {'bodies': [], 'observations': [
    obs('person/me', 'spouse', {'ref': 'person/sarah'}, T0, 'kg-8'), obs('person/me', 'home', {'ref': 'place/home'}, T0, 'kg-9')]})
check('owner observes two refs', code == 200 and all_ok(d, 'observations', 2), d)
code, a = attrs_of(reader, 'person/me')
check('a ref inside the kinds shows and one outside does not', code == 200 and a is not None and 'spouse' in a and 'home' not in a, a)
code, d = reader('GET', '/body/person/me')
tl = [o.get('attr') for o in listish(dictish(d).get('observations')) if isinstance(o, dict)]
home_rows = [o for o in listish(dictish(d).get('observations')) if isinstance(o, dict) and o.get('attr') == 'home']
check('the timeline veils the outside ref as a cleared value', code == 200 and 'spouse' in tl and home_rows and all(o.get('value') is None for o in home_rows), home_rows)
code, d = triage('POST', '/observe', {'bodies': [], 'observations': [obs('person/me', 'mood', 'fine', T0, 'kg-7')]})
check('the triage key observes mood', code == 200 and all_ok(d, 'observations', 1), d)
code, a = attrs_of(owner, 'person/me')
mood_obs = str(dictish(dictish(a).get('mood')).get('obs', ''))
health_obs = str(dictish(dictish(a).get('health')).get('obs', ''))
check('the owner sees both rows to retract', bool(mood_obs) and bool(health_obs), a)
code, d = reader('POST', '/retract', {'id': mood_obs, 'note': 'key gate'})
check('a read-only key cannot retract', code == 403, d)
code, d = todo('POST', '/retract', {'id': mood_obs, 'note': 'key gate'})
check('a retract outside the kinds reads as no such observation', code == 404, d)
code, d = triage('POST', '/retract', {'id': health_obs, 'note': 'key gate'})
check('a sensitive observation reads as no such observation', code == 404, d)
code, d = triage('POST', '/retract', {'id': mood_obs, 'note': 'key gate'})
check('the triage key retracts its own observation', code == 200, d)

print('== a key that writes what it can never read')
code, d = owner('POST', '/clients', {'name': 'key-gate writer', 'by': 'writer',
                                     'scope': {'kinds': ['person', 'thing', 'place', 'situation'], 'actions': [],
                                               'write': True, 'sensitive': 'write'}})
check('mint a key that may write the sensitive attributes', code == 200 and '.' in str(dictish(d).get('token', '')), d)
writer_id = dictish(d).get('id')
writer = as_key(str(dictish(d).get('token', '')))
code, d = owner('POST', '/clients', {'name': 'key-gate no-write', 'by': 'x',
                                     'scope': {'kinds': ['person'], 'actions': [], 'write': False, 'sensitive': 'write'}})
check('a sensitive write without write is 400',
      code == 400 and dictish(d).get('error') == 'sensitive: write needs write', (code, d))
code, d = owner('GET', '/clients')
rows = {c.get('id'): c for c in listish(d) if isinstance(c, dict)}
check('the owner lists the field, write for the one key and none for the other',
      code == 200 and dictish(dictish(rows.get(writer_id)).get('scope')).get('sensitive') == 'write'
      and dictish(dictish(rows.get(triage_id)).get('scope')).get('sensitive') == 'none', rows.get(writer_id))
code, d = writer('POST', '/observe', {'bodies': [], 'observations': [obs('person/me', 'health', 'better', T1, 'kg-16')]})
first = dictish((listish(dictish(d).get('observations')) or [{}])[0])
check('the writing key observes a sensitive attribute', code == 200 and first.get('ok') is True, d)
check('the answer on a sensitive row has an id and no existing', bool(first.get('id')) and 'existing' not in first, first)
time.sleep(1)
code, d = writer('GET', '/state')
me = dictish({b.get('id'): b for b in listish(dictish(d).get('bodies')) if isinstance(b, dict)}.get('person/me'))
check('the state still hides health from the key that wrote it', code == 200 and 'health' not in dictish(me.get('attrs'))
      and 'status' in dictish(me.get('attrs')), me)
wsch = listish(dictish(dictish(dictish(dictish(d).get('schema')).get('kinds')).get('person')).get('attrs'))
check('the state schema names health, so the key knows it may write it', 'health' in wsch, wsch)
code, d = triage('GET', '/state')
tsch = listish(dictish(dictish(dictish(dictish(d).get('schema')).get('kinds')).get('person')).get('attrs'))
check('the state schema still drops health for a key without the field', code == 200 and 'health' not in tsch, tsch)
code, a = attrs_of(writer, 'person/me')
check('the body view still hides health', code == 200 and a is not None and 'health' not in a and 'status' in a, a)
code, d = writer('GET', '/body/person/me')
tl = [o.get('attr') for o in listish(dictish(d).get('observations')) if isinstance(o, dict)]
check('the timeline omits the sensitive row', code == 200 and 'health' not in tl and 'status' in tl, tl)
code, a = attrs_of(owner, 'person/me')
health = dictish(dictish(a).get('health'))
check('the owner reads the row, under the key identity',
      code == 200 and health.get('value') == 'better' and health.get('by') == 'writer', health)
written = str(health.get('obs', ''))
code, d = writer('POST', '/retract', {'id': written, 'note': 'key gate'})
check('the key cannot retract the row it wrote',
      code == 404 and dictish(d).get('error') == 'no such observation', (code, d))
code, d = writer('GET', '/state')
rev0 = dictish(d).get('rev')
code, d = writer('POST', '/observe', {'bodies': [], 'observations': [obs('person/me', 'health', 'better', T1, 'kg-16')]})
check('the same sensitive row again is ok', code == 200 and all_ok(d, 'observations', 1), d)
time.sleep(1)
code, d = writer('GET', '/state')
check('rev moves for a repeat of a sensitive row, as it does for a new one',
      code == 200 and bool(rev0) and dictish(d).get('rev') != rev0, (rev0, dictish(d).get('rev')))

print('== a key relates only what it can see')
code, d = owner('POST', '/clients', {'name': 'key-gate narrow', 'by': 'narrow',
                                     'scope': {'kinds': ['person'], 'actions': [], 'write': True}})
check('mint the narrow key', code == 200 and '.' in str(dictish(d).get('token', '')), d)
narrow = as_key(str(dictish(d).get('token', '')))
code, d = narrow('POST', '/observe', {'bodies': [], 'observations': [
    obs('person/me', 'home', {'ref': 'place/lake-house' + RUN}, T0, 'kg-12')]})
check('a ref at a body outside the kinds is 403',
      code == 403 and 'place/lake-house' + RUN in str(dictish(d).get('error', '')), (code, d))
code, d = narrow('POST', '/observe', {'bodies': [], 'observations': [
    obs('person/me', 'home', {'ref': 'place/home'}, T0, 'kg-9')]})
check('resubmitting the owner ref row is 403, never existing',
      code == 403 and 'place/home' in str(dictish(d).get('error', '')), (code, d))
code, d = narrow('GET', '/body/person/me')
home_rows = [o for o in listish(dictish(d).get('observations')) if isinstance(o, dict) and o.get('attr') == 'home']
veiled = str(dictish(home_rows[0] if home_rows else {}).get('id', ''))
check('a veiled row carries a synthetic id', veiled.startswith('veiled-'), home_rows)
code, d = narrow('POST', '/retract', {'id': veiled, 'note': 'key gate'})
check('a veiled row cannot be retracted', code == 404, d)
code, a = attrs_of(owner, 'person/me')
home_obs = str(dictish(dictish(a).get('home')).get('obs', ''))
check('the owner holds the real id behind the veil', bool(home_obs), a)
code, d = narrow('POST', '/retract', {'id': home_obs, 'note': 'key gate'})
check('the real id of a veiled row cannot be retracted either', code == 404, d)
code, a = attrs_of(owner, 'person/me')
check('the veiled row is still live for the owner', a is not None and 'home' in a, a)
code, d = narrow('GET', '/state')
sch = dictish(dictish(d).get('schema'))
kinds = dictish(sch.get('kinds'))
check('the state schema keeps only the kinds of the key', code == 200 and sorted(kinds) == ['person'], sch)
person_attrs = listish(dictish(kinds.get('person')).get('attrs'))
check('the state schema drops the sensitive attribute name',
      'health' not in person_attrs and 'location' in person_attrs, person_attrs)
code, d = owner('POST', '/bodies', {'id': 'situation/key-gate' + RUN, 'name': 'the key gate situation'})
check('the owner creates a situation the key may not see', code == 200, d)
time.sleep(1)
code, d = owner('POST', '/observe', {'bodies': [], 'observations': [
    obs('situation/key-gate' + RUN, 'participants', {'ref': 'person/me'}, T0, 'kg-13'),
    obs('situation/key-gate' + RUN, 'status', 'open', T0, 'kg-14')]})
check('the owner opens the situation with person/me in it', code == 200 and all_ok(d, 'observations', 2), d)
time.sleep(1)
code, d = owner('GET', '/body/person/me')
check('the owner sees the situation in involved',
      code == 200 and 'situation/key-gate' + RUN in listish(dictish(d).get('involved')), d)
code, d = narrow('GET', '/body/person/me')
check('involved is empty for a key that cannot see the situation',
      code == 200 and listish(dictish(d).get('involved')) == [], dictish(d).get('involved'))

print('== actions by kind')
code, d = todo('POST', '/act', {'kind': 'task', 'title': 'key gate: call the shop', 'about': ['thing/subaru']})
check('an about outside the kinds reads as no such body', code == 400 and str(dictish(d).get('error', '')).startswith('about: no such body'), d)
code, d = todo('POST', '/act', {'kind': 'task', 'title': 'key gate: call the shop', 'by': 'liar'})
check('the todo key proposes a task', code == 200 and dictish(d).get('status') == 'approved', d)
task_id = str(dictish(d).get('id', ''))
code, d = todo('GET', '/actions')
mine = [x for x in listish(d) if isinstance(x, dict) and x.get('id') == task_id]
check('the todo key lists its task with its identity as by', len(mine) == 1 and mine[0].get('by') == 'todo-app', mine)
code, d = todo('POST', '/act', {'kind': 'note', 'title': 'key gate: a note'})
check('an action kind outside the scope is 403', code == 403, d)
code, d = triage('POST', '/act', {'kind': 'task', 'title': 'key gate: another task'})
check('a key with no action kinds cannot propose', code == 403, d)
code, d = triage('GET', '/actions')
check('a key with no action kinds lists none', code == 200 and d == [], d)
code, d = owner('POST', '/clients', {'name': 'key-gate watcher', 'by': 'watcher',
                                     'scope': {'kinds': [], 'actions': ['task'], 'write': False}})
check('mint a read-only key that may see tasks', code == 200 and '.' in str(dictish(d).get('token', '')), d)
watcher = as_key(str(dictish(d).get('token', '')))
code, d = watcher('GET', '/actions')
check('the read-only key lists the task', code == 200 and any(isinstance(x, dict) and x.get('id') == task_id for x in listish(d)), d)
code, d = watcher('POST', '/act', {'kind': 'task', 'title': 'key gate: watcher task'})
check('a read-only key with action kinds still proposes',
      code == 200 and dictish(d).get('status') == 'approved', d)
code, d = watcher('POST', '/actions/' + task_id, {'status': 'done'})
check('a read-only key cannot transition', code == 403, d)
code, d = todo('POST', '/actions/' + task_id, {'status': 'claimed', 'by': 'liar'})
check('the todo key claims a task of its kind', code == 200 and dictish(d).get('status') == 'claimed', d)
code, d = watcher('POST', '/actions/' + task_id, {'status': 'claimed'})
check('a read-only key cannot claim', code == 403, d)
code, d = owner('POST', '/clients', {'name': 'key-gate second', 'by': 'second-app',
                                     'scope': {'kinds': [], 'actions': ['task'], 'write': True}})
check('mint a second writing key for tasks', code == 200 and '.' in str(dictish(d).get('token', '')), d)
second = as_key(str(dictish(d).get('token', '')))
code, d = second('POST', '/actions/' + task_id, {'status': 'done'})
check('another writing key cannot complete a claimed task',
      code == 409 and dictish(d).get('error') == 'claimed by todo-app', (code, d))
code, d = todo('POST', '/actions/' + task_id, {'status': 'done', 'by': 'liar'})
check('the todo key completes its task', code == 200, d)
code, d = owner('GET', '/actions?status=done')
done = [x for x in listish(d) if isinstance(x, dict) and x.get('id') == task_id]
hist = listish(dictish(done[0] if done else {}).get('history'))
check('the transition carries the key identity', any(dictish(h).get('by') == 'todo-app' and dictish(h).get('status') == 'done' for h in hist)
      and any(dictish(h).get('by') == 'todo-app' and dictish(h).get('status') == 'claimed' for h in hist), hist)
code, d = owner('POST', '/act', {'kind': 'note', 'title': 'key gate: owner note'})
note_id = str(dictish(d).get('id', ''))
code, d = todo('POST', '/actions/' + note_id, {'status': 'dismissed'})
check('an action outside the kinds reads as no such action', code == 404, d)
code, d = owner('POST', '/act', {'kind': 'task', 'title': 'key gate: owner task about the car', 'about': ['thing/subaru']})
about_id = str(dictish(d).get('id', ''))
code, d = todo('GET', '/actions')
about_rows = [x for x in listish(d) if isinstance(x, dict) and x.get('id') == about_id]
check('an about outside the kinds is trimmed from what the todo key lists', len(about_rows) == 1 and about_rows[0].get('about') == [], about_rows)
check('the todo key does not list an action of another kind', len(about_rows) == 1 and not any(isinstance(x, dict) and x.get('id') == note_id for x in listish(d)), d)
code, d = owner('GET', '/actions')
owner_rows = [x for x in listish(d) if isinstance(x, dict) and x.get('id') == about_id]
check('the owner still sees the about', len(owner_rows) == 1 and owner_rows[0].get('about') == ['thing/subaru'], owner_rows)

print('== a key is held to its write scope everywhere the ship writes for it (security audit)')
code, d = owner('POST', '/clients', {'name': 'key-gate', 'by': 'owner', 'scope': {'kinds': ['person'], 'actions': [], 'write': True}})
check('a key may not write as a name the ship signs its own writes with', code == 400 and 'signs its own writes' in str(dictish(d).get('error')), (code, d))
code, d = owner('POST', '/clients', {'name': 'key-gate', 'by': '~zod', 'scope': {'kinds': ['person'], 'actions': [], 'write': True}})
check('nor as a ship', code == 400, (code, d))
code, d = owner('POST', '/clients', {'name': 'key-gate facts', 'by': 'key-gate-facts',
                                     'scope': {'kinds': ['person'], 'actions': ['fact', 'correct', 'resolve', 'close'], 'write': True}})
check('mint a key that proposes facts', code == 200 and '.' in str(dictish(d).get('token', '')), d)
facts_id = dictish(d).get('id')
facts = as_key(str(dictish(d).get('token', '')))
def fact(subject, attr, value):
    return {'kind': 'fact', 'title': 'key gate: %s of %s' % (attr, subject), 'payload': {'subject': subject, 'attr': attr, 'value': value}}
code, d = facts('POST', '/act', fact('person/me', 'telegram', '999000111'))
check('a fact action on an address attribute is refused as /observe would refuse it', code == 403 and dictish(d).get('error') == 'not in scope: telegram', (code, d))
code, d = facts('POST', '/act', fact('person/me', 'health', 'fine'))
check('so is one on a sensitive attribute', code == 403 and dictish(d).get('error') == 'not in scope: health', (code, d))
code, d = facts('POST', '/act', fact('thing/subaru', 'color', 'red'))
check('and one on a body outside its kinds reads as no such body', code == 400 and dictish(d).get('error') == 'payload: no such body thing/subaru', (code, d))
code, d = facts('POST', '/act', {'kind': 'close', 'title': 'key gate: close a note', 'payload': {'action': note_id}})
check('a close naming an action of another kind reads as no such action', code == 400 and str(dictish(d).get('error', '')).startswith('payload: no such action'), (code, d))
code, d = facts('POST', '/act', fact('person/me', 'status', 'key gate testing'))
check('a fact in its scope is filed', code == 200, (code, d))
fact_ok = str(dictish(d).get('id', ''))
code, d = owner('POST', '/act', fact('thing/subaru', 'color', 'blue'))
out_id = str(dictish(d).get('id', ''))
code, d = facts('POST', '/actions/' + out_id, {'status': 'approved'})
check('a key approving a fact on a body outside its kinds reads as no such action', code == 404, (code, d))
code, d = owner('POST', '/act', fact('person/me', 'telegram', '999000111'))
addr_id = str(dictish(d).get('id', ''))
code, d = facts('POST', '/actions/' + addr_id, {'status': 'approved'})
check('nor approves one on an address attribute', code == 403 and dictish(d).get('error') == 'not in scope: telegram', (code, d))
code, d = facts('POST', '/instruct', {'text': 'key gate: Dana is one person', 'apply': True})
check('apply on /instruct is the owner\'s', code == 403 and dictish(d).get('error') == "apply is the owner's", (code, d))
for i in (fact_ok, out_id, addr_id):
    if i:
        owner('POST', '/actions/' + i, {'status': 'dismissed', 'note': 'key gate'})
code, d = triage('POST', '/bodies', {'id': 'person/key-gate-alias' + RUN, 'name': 'Key Gate Alias', 'aliases': ['~nec']})
check('a key may not give a body a ~ship alias', code == 403 and dictish(d).get('error') == 'not in scope: aliases', (code, d))
code, d = triage('POST', '/bodies', {'id': 'person/key-gate-alias' + RUN, 'name': 'Key Gate Alias', 'aliases': ['KG']})
check('an alias that names no ship is still the key\'s to give', code == 200, (code, d))
code, d = triage('POST', '/observe', {'bodies': [], 'observations': [obs('person/key-gate-alias' + RUN, 'twin', {'ship': '~nec', 'id': 'person/x'}, T0, 'kg-twin')]})
check('a key may not file a twin row', code == 403 and dictish(d).get('error') == 'not in scope: twin', (code, d))
code, d = triage('POST', '/observe', {'bodies': [], 'observations': [obs('person/key-gate-alias' + RUN, 'sphere', 'family', T0, 'kg-sphere')]})
check('nor file a body into a sphere by its name', code == 403 and dictish(d).get('error') == 'not in scope: sphere', (code, d))
code, d = owner('POST', '/observe', {'bodies': [], 'observations': [obs('person/key-gate-alias' + RUN, 'twin', {'ship': '~nec', 'id': 'person/x'}, T0, 'kg-twin')]})
check('the owner files a twin row', code == 200 and all_ok(d, 'observations', 1), (code, d))
twin_ids = [dictish(r).get('id') for r in listish(dictish(d).get('observations'))]
code, d = triage('POST', '/retract', {'id': twin_ids[0] if twin_ids else '', 'note': 'key gate'})
check('a key may not retract a twin row', code == 403 and dictish(d).get('error') == 'not in scope: twin', (code, d))
owner('DELETE', '/body/person/key-gate-alias' + RUN)
owner('DELETE', '/clients/' + str(facts_id))

print('== a key reads only its own view on every route (security audit, batch 2)')
code, d = owner('POST', '/clients', {'name': 'key-gate things', 'by': 'key-gate-things',
                                     'scope': {'kinds': ['thing'], 'actions': ['fact'], 'write': True}})
check('mint a key for things alone', code == 200 and '.' in str(dictish(d).get('token', '')), d)
things_id = dictish(d).get('id')
things = as_key(str(dictish(d).get('token', '')))
code, d = owner('POST', '/act', {'kind': 'fact', 'title': 'key gate: health of the car', 'payload': {'subject': 'thing/subaru', 'attr': 'health', 'value': 'failing'}})
hidden_act = str(dictish(d).get('id', ''))
code, d = owner('POST', '/act', {'kind': 'fact', 'title': 'key gate: color of the car', 'payload': {'subject': 'thing/subaru', 'attr': 'color', 'value': 'green'}})
shown_act = str(dictish(d).get('id', ''))
code, d = things('GET', '/actions')
ids = [dictish(x).get('id') for x in listish(d)]
check('a key does not list an action on a hidden attribute', code == 200 and hidden_act not in ids and shown_act in ids, (code, ids))
code, d = things('POST', '/actions/' + hidden_act + '/refine', {'text': 'key gate'})
check('nor reach it by id', code == 404, (code, d))
code, d = owner('GET', '/actions')
check('the owner lists both', hidden_act in [dictish(x).get('id') for x in listish(d)], d)
for i in (hidden_act, shown_act):
    owner('POST', '/actions/' + i, {'status': 'dismissed', 'note': 'key gate'})
# the far zone is put back after: a device zone the ship has none of becomes person/me's home zone, and the
# position keeps its zone, so left behind it would move every later gate onto Tokyo's clock
POS = gate.app(HOST, JAR) + '/position.json'
pos_before = gate.peek(HOST, POS, JAR)[1]
tz_rows = lambda: {dictish(o).get('id') for o in listish(dictish(owner('GET', '/body/person/me')[1]).get('observations'))
                   if dictish(o).get('attr') == 'timezone' and not dictish(o).get('retracted')}
tz_before = tz_rows()
code, d = owner('POST', '/position', {'lat': 39.6588, 'lon': -89.7112, 'acc': 12, 'zone': 'Asia/Tokyo'})
check('the phone reports a far zone', code == 200, (code, d))
code, w_owner = owner('GET', '/world')
code, w_key = things('GET', '/world')
check('the owner\'s digest is on the phone\'s zone, a key without situations is not',
      dictish(w_owner).get('zone') == 'Asia/Tokyo' and code == 200 and dictish(w_key).get('zone') != 'Asia/Tokyo', (dictish(w_owner).get('zone'), dictish(w_key).get('zone')))
for i in tz_rows() - tz_before:
    owner('POST', '/retract', {'id': i, 'note': 'key-matrix: the far zone put back'})
if isinstance(pos_before, dict):
    gate.lay(HOST, POS, pos_before, JAR)
code, d = things('GET', '/chat')
check('a key without the person kind reads no people in the chat settings', code == 200 and dictish(d).get('people') == {}, (code, dictish(d).get('people')))
code, d = triage('PUT', '/chat', {'people': {'~nec': 'person/me'}})
check('a key may not map a ship to a person in the chat settings', code == 403 and dictish(d).get('error') == 'not in scope: people', (code, d))
URL = 'https://key-gate.example/page'
code, d = things('GET', '/browsing/page?url=' + URL)
named = [dictish(x).get('id', '') for k in ('tied', 'filed', 'plans') for x in listish(dictish(d).get(k))]
check('the browsing page names only bodies of the key\'s kinds', code == 200 and all(str(i).startswith('thing/') for i in named), (code, named))
code, d = things('POST', '/browsing/file', {'url': URL, 'body': 'person/me'})
check('a key may not file a page under a body outside its kinds', code == 404 and dictish(d).get('error') == 'no such body', (code, d))
code, d = things('POST', '/browsing/unrelate', {'url': URL, 'body': 'person/me'})
check('nor unrelate one', code == 404, (code, d))
code, d = things('POST', '/browsing/place', {'url': URL, 'title': 'Key Gate', 'plan': 'situation/key-gate' + RUN})
check('nor set the place of a plan outside its kinds', code == 404 and dictish(d).get('error') == 'no such plan', (code, d))
code, d = things('GET', '/browsing/recent')
check('the last browsing pass reaches a key without its notes', code == 200 and 'notes' not in dictish(dictish(d).get('last')), (code, dictish(d).get('last')))
code, d = things('GET', '/browsing')
check('on the status too', code == 200 and 'notes' not in dictish(dictish(d).get('last')), (code, dictish(d).get('last')))
owner('DELETE', '/clients/' + str(things_id))

print('== where messages go and whom a situation is shared with are the owner\'s (security audit, batch 3)')
KG = str(int(time.time()))
KSIT = 'situation/key-gate-sit-' + KG
owner('POST', '/bodies', {'id': 'person/key-gate-peer' + RUN, 'name': 'Key Gate Peer', 'ship': '~nec'})
owner('POST', '/bodies', {'id': KSIT, 'name': 'Key Gate Sit ' + KG})
SW = {'ref': 'person/key-gate-peer' + RUN}
code, d = triage('POST', '/observe', {'bodies': [], 'observations': [obs(KSIT, 'shared-with', SW, T0, 'kg-sw')]})
check('a key may not say whom a situation is shared with', code == 403 and dictish(d).get('error') == 'not in scope: shared-with', (code, d))
code, d = triage('POST', '/observe', {'bodies': [], 'observations': [obs('person/key-gate-peer' + RUN, 'email', 'kg@key-gate.example', T0, 'kg-em')]})
check('nor where a person\'s mail goes', code == 403 and dictish(d).get('error') == 'not in scope: email', (code, d))
code, d = owner('POST', '/clients', {'name': 'key-gate wide', 'by': 'key-gate-wide',
                                     'scope': {'kinds': ['person', 'situation'], 'actions': [], 'write': True, 'sensitive': 'write'}})
wide_id = dictish(d).get('id')
wide = as_key(str(dictish(d).get('token', '')))
code, d = wide('POST', '/observe', {'bodies': [], 'observations': [obs(KSIT, 'shared-with', SW, T0, 'kg-sw')]})
check('a key whose scope says sensitive: write may still write one', code == 200 and all_ok(d, 'observations', 1), (code, d))
owner('POST', '/sync', {})
asked = []
for _ in range(30):
    asked = [x for x in listish(owner('GET', '/actions')[1]) if isinstance(x, dict) and x.get('title') == 'Share Key Gate Sit ' + KG + ' with Key Gate Peer']
    if asked:
        break
    time.sleep(2)
check('a share on a row only a key wrote waits for the owner, as a fact to approve',
      len(asked) == 1 and asked[0].get('kind') == 'fact' and asked[0].get('by') == 'key-gate-wide' and asked[0].get('status') == 'proposed', asked)
code, d = owner('GET', '/shares')
sit_with = dictish(dictish(dictish(d).get('situation_shares')).get(KSIT))
check('and nothing is shared until then', code == 200 and KSIT not in json.dumps(dictish(d).get('shares'))
      and not dictish(sit_with.get('person/key-gate-peer' + RUN)).get('ship'), (code, d))
for a in asked:
    owner('POST', '/actions/' + a['id'], {'status': 'dismissed', 'note': 'key gate'})
owner('DELETE', '/body/' + KSIT)
owner('DELETE', '/body/person/key-gate-peer' + RUN)
owner('DELETE', '/clients/' + str(wide_id))

print('== owner only')
for label, fn in (('clients', lambda: triage('GET', '/clients')),
                  ('policy', lambda: triage('GET', '/policy')),
                  ('schema', lambda: triage('GET', '/schema')),
                  ('shares', lambda: triage('GET', '/shares')),
                  ('delete body', lambda: triage('DELETE', '/body/place/lake-house' + RUN)),
                  ('merge', lambda: triage('POST', '/merge', {'from': 'place/lake-house' + RUN, 'into': 'person/me'})),
                  ('share', lambda: triage('POST', '/share', {'id': 'person/me', 'ship': '~feb'}))):
    code, d = fn()
    check('a key may not reach ' + label, code == 403 and dictish(d).get('error') == 'owner only', (code, d))

#  the page's new owner reads: a key is refused on each, whatever its scope, the widest too
for path in ('/sphere-preview?sphere=sphere/home', '/private?rows=1', '/map', '/follows', '/log'):
    for who, fn in (('a key', triage), ('a writing key with sensitive write', writer)):
        code, d = fn('GET', path)
        check(who + ' may not read ' + path.split('?')[0], code == 403 and dictish(d).get('error') == 'owner only', (code, d))

print('== the telegram webhook: a key with write, never a read-only one')
# What is held is that a writing key gets past the key gate and a
# read-only one does not; Telegram itself may still answer anything
# (the dev ship's token points at a stub that is usually down).
GATE_ERRORS = ('forbidden', 'owner only', 'read only key')
code, d = triage('POST', '/telegram/webhook')
check('a key with write gets past the gate to register the webhook', dictish(d).get('error') not in GATE_ERRORS, (code, d))
code, d = triage('GET', '/telegram/webhook')
check('a key with write gets past the gate to read what telegram holds', dictish(d).get('error') not in GATE_ERRORS, (code, d))
code, d = reader('POST', '/telegram/webhook')
check('a read-only key may not register the webhook', code == 403 and dictish(d).get('error') == 'read only key', (code, d))
code, d = reader('GET', '/telegram/webhook')
check('a read-only key may not read what telegram holds', code == 403 and dictish(d).get('error') == 'read only key', (code, d))
code, d = triage('GET', '/telegram')
check('the telegram settings stay the owner\'s', code == 403 and dictish(d).get('error') == 'owner only', (code, d))

print('== last use, revocation, bad tokens')
code, d = owner('GET', '/clients')
rows = {c.get('id'): c for c in listish(d) if isinstance(c, dict)}
check('a used key records its last use', code == 200 and isinstance(rows.get(triage_id, {}).get('used'), str)
      and rows[triage_id]['used'] != '', rows.get(triage_id))
code, d = curl('GET', '/state', token=triage_tok + 'x')
check('a wrong secret is 403', code == 403, d)
code, d = curl('GET', '/state', token='nope.' + triage_tok.split('.', 1)[1])
check('a wrong id is 403', code == 403, d)
code, d = curl('GET', '/state')
check('no credentials is 403', code == 403, d)
code, d = owner('DELETE', '/clients/' + str(todo_id))
check('the owner revokes the todo key', code == 200, d)
time.sleep(1)
code, d = todo('GET', '/state')
check('a revoked key is 403', code == 403, d)
code, d = owner('DELETE', '/clients/' + str(todo_id))
check('revoking twice is 404', code == 404, d)

print('== preferences')
code, before = owner('GET', '/schema')
before = dictish(before)
code, d = writer('PUT', '/preferences', {'preferences': ['key gate preference']})
check('a key with write may set the preferences, and hears what they will be', code == 200 and dictish(d).get('preferences') == ['key gate preference'], (code, d))
time.sleep(1)
code, d = reader('GET', '/preferences')
check('any key reads the style and preferences', code == 200 and dictish(d).get('preferences') == ['key gate preference'], (code, d))
code, d = reader('PUT', '/preferences', {'style': 'x'})
check('a read-only key may not set them', code == 403, (code, d))
code, d = writer('PUT', '/preferences', {'preferences': [5]})
check('a preference that is not a string is 400, the field named', code == 400 and 'preferences' in str(dictish(d).get('error')), (code, d))
code, after = owner('GET', '/schema')
check('the rest of the schema is untouched', {k: v for k, v in dictish(after).items() if k not in ('style', 'preferences')} == {k: v for k, v in before.items() if k not in ('style', 'preferences')}, None)
code, d = writer('GET', '/schema')
check('a key still may not read the whole schema', code == 403, (code, d))
owner('PUT', '/preferences', {'preferences': before.get('preferences') or [], 'style': before.get('style') or ''})

print('== corrections')
owner('POST', '/observe', {'bodies': [{'id': 'org/key-gate-struck' + RUN, 'name': 'Key Gate Org'}, {'id': 'person/key-gate-struck' + RUN, 'name': 'Key Gate Person'}], 'observations': []})
time.sleep(2)
code, d = triage('POST', '/correct', {'subject': 'org/key-gate-struck' + RUN, 'attr': 'city', 'value': 'Key Gate Town'})
check('a key may not strike a value on a kind outside its scope', code == 403 and 'not in scope' in str(dictish(d).get('error')), (code, d))
code, d = triage('POST', '/correct', {'subject': 'person/key-gate-struck' + RUN, 'attr': 'employer', 'value': {'ref': 'org/key-gate-struck' + RUN}})
check('nor a ref to a body it may not know of', code == 403, (code, d))
code, d = triage('POST', '/correct', {'subject': 'person/me', 'attr': 'health', 'value': 'flu'})
check('nor a sensitive attribute its scope does not name', code == 403 and 'health' in str(dictish(d).get('error')), (code, d))
code, d = reader('POST', '/correct', {'subject': 'person/key-gate-struck' + RUN, 'attr': 'city', 'value': 'Key Gate Town'})
check('a read-only key may not strike a value', code == 403, (code, d))
code, d = triage('POST', '/correct', {'subject': 'person/key-gate-struck' + RUN, 'attr': 'city', 'value': 'Key Gate Town'})
check('a key with write strikes a value in its scope, signed by its by', code == 200 and dictish(d).get('by') == 'talon', (code, d))
owner('POST', '/correct', {'subject': 'org/key-gate-struck' + RUN, 'attr': 'city', 'value': 'Key Gate Town'})
subs = []
for _ in range(20):
    code, d = owner('GET', '/corrections')
    if {'person/key-gate-struck' + RUN, 'org/key-gate-struck' + RUN} <= {dictish(c).get('subject') for c in listish(d)}:
        break
    time.sleep(1)
code, d = reader('GET', '/corrections')
subs = [dictish(c).get('subject') for c in listish(d)]
check('a key reads only the corrections its view would show', code == 200 and 'person/key-gate-struck' + RUN in subs and 'org/key-gate-struck' + RUN not in subs, (code, subs))
for c in listish(owner('GET', '/corrections')[1]):
    if str(dictish(c).get('subject', '')).endswith('/key-gate-struck' + RUN):
        owner('DELETE', '/corrections/' + str(dictish(c).get('id')))
owner('DELETE', '/body/org/key-gate-struck' + RUN)
owner('DELETE', '/body/person/key-gate-struck' + RUN)

print('== cleanup')
clean()
if fails:
    print('FAILED: ' + ', '.join(fails))
    sys.exit(1)
print('ALL OK (%d checks)' % count[0])
